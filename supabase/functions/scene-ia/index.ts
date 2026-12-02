/* index.ts — fonction Edge « scene-ia » : d'une description en langage naturel (et de plans ou de photos joints), une scène BPO
 * composée par Claude avec les objets du vocabulaire de BPO, renvoyée en flux au navigateur.
 *
 * Le navigateur (bpo-scene-ia.js) envoie la description — ou, pour une correction, la scène actuelle et le rapport de son contrôle ;
 * pour une modification, la scène actuelle et la demande — avec le jeton de session de l'utilisateur. Ici : contrôle de session,
 * des anonymes (ANONYMES_ADMIS), d'abonnement ou d'essai, de quota (scènes sur 30 jours glissants ; une ligne en erreur sans rien de
 * livré n'y compte pas), des gardes (appels par scène, appels par 30 jours selon la catégorie, comptes élargis) et des plafonds
 * globaux sur 24 h (appels de tous les utilisateurs, pour toute requête ; scènes créées, à la création), puis l'appel au modèle en
 * flux ; la réponse est un text/event-stream (debut, delta…, fin | erreur), et la ligne scenes_ia tient la comptabilité (appels,
 * tours, jetons, statut, dernière scène). Contrat : PROTOCOLE.md §3 (dossier de travail, hors dépôt).
 *
 * Toute la logique est dans traitement.ts (fonctions pures, testées sous Node) ; ce fichier ne fait que le câblage Deno : les
 * secrets, le client service Supabase, le SDK Anthropic, et Deno.serve. Copie adaptée de la fonction objet-ia, en service.
 *
 * SECRETS, posés dans Edge Functions → Secrets, jamais dans le dépôt (public) :
 *   · SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY — fournis par la plateforme ;
 *   · ANTHROPIC_API_KEY_SCENE_IA si elle est posée (non vide), sinon ANTHROPIC_API_KEY_OBJET_IA, la clé dédiée d'objet-ia (même
 *     espace de travail Anthropic, même limite de dépense mensuelle, PARTAGÉE alors avec « Décrire un objet ») ; aucune autre clé
 *     n'est lue. Sans l'une ni l'autre, la fonction répond 503 cle_absente : échec fermé.
 *   · OBJET_IA_COMPTES_ETENDUS — facultatif, le secret existant d'objet-ia : les comptes à quota élargi (identifiants UUID v4 séparés
 *     par des virgules ; le reste ignoré ; absente ou vide, personne). Lu au chargement, jamais écrit au journal.
 *
 * CE QUI SORT DU PROJET, vers Anthropic : la description de l'utilisateur ; les images qu'il a jointes (3 au plus, JPEG ou PNG réduits
 * par le navigateur — photo, plan, ou page de PDF rendue en image —, à chaque appel de la session) ; pour une correction ou une
 * modification, la scène affichée (types, réglages, positions, noms des objets, encombrement des objets fixes) ; en correction, le
 * rapport du contrôle que le navigateur a tiré de cette scène ; en modification, la demande. Rien d'autre : ni courriel, ni
 * identifiant (le jeton ne quitte pas Supabase), rien de Ma bibliothèque. Les images ne sont conservées nulle part (ni en base, ni au
 * journal, qui n'en dit que le nombre et la taille) ; la table garde la description et la dernière scène rendue.
 *
 * JOURNAL : console.error, toujours préfixé « scene-ia: » : {"statut":…,"duree_ms":…} par réponse autre que 200/204 ; « flux du
 * modèle : … » (erreur du modèle pendant le flux ; « refus avant le début : … », rien n'est alors compté ; flux arrêté sans
 * événement de fin ; « arrêt max_tokens » sans scène, « (scène livrée) » ou « (scène refusée : scene_refusee | trop_long) ») ; « mise
 * à jour de la ligne ratée : … » ; « erreur interne: … » (réponse 500) ; « boucle du flux : … » (ne devrait jamais apparaître) ;
 * « arrêt du worker annoncé (…) pendant un appel …, ligne <id> » ; « images jointes : <n>, <taille> caractères de base64, ligne
 * <id> ». Jamais le texte d'une description, d'une demande ni d'une scène ; une erreur tient sur une ligne bornée (classe).
 *
 * MODÈLE : claude-opus-5-5, réflexion toujours active (pas de paramètre thinking), profondeur par output_config.effort, pas de
 * temperature ni de préremplissage. Repli serveur sur refus des classificateurs : fallbacks 'default' sous le beta
 * server-side-fallback-2026-07-01 (AVEC_REPLI). Le prompt système (règles + vocabulaire, ≈ 58 000 caractères) est mis en cache
 * (cache_control ephemeral) : identique d'un appel à l'autre, il est relu au prix du cache.
 */

import { createClient } from "npm:@supabase/supabase-js@2";
import Anthropic from "npm:@anthropic-ai/sdk@1.3.0";   /* épinglé, comme objet-ia */
import { classe, compterLignes, enTetes, estAnonyme, lireComptesEtendus, signalerArret, sommerAppels, traiter } from "./traitement.ts";
import type { Deps, EvenementFlux, Ligne, LigneComptee, MessageModele } from "./traitement.ts";
import { PROMPT_SYSTEME } from "./prompt.ts";

/* ---- Réglages (PROTOCOLE.md §3.4, dossier de travail, hors dépôt) ---- */
const MODELE = "claude-opus-5-5";
/** Essais de l'étude (effort par défaut des agents) : 14 500 à 31 200 jetons de sortie, 141 à 298 s par scène. « low » a divisé par
 *  deux la sortie de « Décrire un objet » ; pour la scène, à mesurer au premier essai réel. */
const EFFORT: "low" | "medium" | "high" | "xhigh" | "max" = "low";
/** 32 000 aurait coupé la plus longue scène de l'étude (31 169 jetons de sortie, réflexion comprise). */
const MAX_TOKENS = 48000;
/** Sessions anonymes : false = 403 anonyme (« créez votre compte gratuit »), avant tout quota. */
const ANONYMES_ADMIS = false;
/** Scènes par utilisateur et par fenêtre glissante, selon sa catégorie (anonyme 0 : aucune scène même si ANONYMES_ADMIS). */
const QUOTAS = { anonyme: 0, essai: 1, actif: 5 };
const FENETRE_JOURS = 30;
/** Gardes : appels au modèle par scène (création + 3 corrections ou modifications), et par utilisateur sur la fenêtre, selon sa
 *  catégorie ; une ligne sans rien de livré ne compte pas au quota de scènes : cette garde est la seule borne des échecs par
 *  utilisateur. Appel maximal ESTIMÉ ≈ 1,35 $ (sortie pleine 48 000 × 20 $/M = 0,96 $ ; prompt écrit en cache ≈ 34 000 jetons,
 *  0,17 $ ; scène actuelle au plafond ≈ 35 000 jetons, 0,14 $ ; trois images ≈ 0,06 $) : essai 4 × 1,35 ≈ 5,4 $, actif 20 × 1,35 ≈
 *  27 $ par fenêtre, au pire. anonyme : la valeur de l'essai s'il était ouvert. */
const MAX_APPELS_SESSION = 4;
const MAX_APPELS_30J = { anonyme: 4, essai: 4, actif: 20 };
/** Pour les comptes nommés dans OBJET_IA_COMPTES_ETENDUS, scènes et appels sur la fenêtre, quelle que soit la catégorie, session
 *  anonyme exclue ; MAX_APPELS_SESSION et les plafonds globaux ne changent pas. Au pire 300 × 1,35 ≈ 405 $ par compte et par fenêtre :
 *  la limite de dépense de la clé et MAX_APPELS_GLOBAL_24H restent les bornes. */
const QUOTA_ETENDU = 100;
const APPELS_30J_ETENDU = 300;
/** Plafond des créations de scènes de tous les utilisateurs sur 24 h ; au-delà 503 sature + Retry-After 3600 (aucune ligne, aucun
 *  appel). La borne de dépense d'une journée est MAX_APPELS_GLOBAL_24H. */
const MAX_SCENES_GLOBAL_24H = 30;
/** Plafond global d'APPELS au modèle sur 24 h, tous utilisateurs, pour toute requête (création ou session connue), sommés sur les
 *  lignes touchées dans les 24 h ; au-delà 503 sature + Retry-After 3600, avant toute écriture. Borne de dépense ≈ 100 × 1,35 $ =
 *  135 $/jour, ordre de grandeur au pire, hors requêtes simultanées, EN PLUS de celle d'objet-ia si la clé est partagée. */
const MAX_APPELS_GLOBAL_24H = 100;
/** Repli serveur sur refus (fallbacks: 'default'). false = appel sans repli, sans en-tête beta. */
const AVEC_REPLI = true;
/** Garde murale d'un appel au modèle : au-delà, le flux est coupé. Avant le premier événement de l'API, rien n'est compté ; après,
 *  l'appel reste compté (erreur/delai). Les 400 s de la plateforme sont la vie du WORKER, partagée entre ses requêtes : cette garde
 *  ne protège à coup sûr qu'un appel servi par un worker neuf (voir beforeunload, plus bas). */
const GARDE_MURALE_MS = 370_000;

const URL_SUPABASE = Deno.env.get("SUPABASE_URL") ?? "";
const CLE_SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
/* La clé de scene-ia si elle est posée, sinon la clé dédiée d'objet-ia ; aucune autre, aucune ligne de journal ; vide : 503. */
const CLE_ANTHROPIC = Deno.env.get("ANTHROPIC_API_KEY_SCENE_IA") || Deno.env.get("ANTHROPIC_API_KEY_OBJET_IA") || "";
/* Absente, vide ou sans identifiant valable : personne. Rien n'en est écrit au journal. */
const COMPTES_ETENDUS = lireComptesEtendus(Deno.env.get("OBJET_IA_COMPTES_ETENDUS"));

const admin = createClient(URL_SUPABASE, CLE_SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
const anthropic = CLE_ANTHROPIC ? new Anthropic({ apiKey: CLE_ANTHROPIC, maxRetries: 0, timeout: GARDE_MURALE_MS }) : null;

/** L'appel au modèle, en flux : 'parti' au premier événement reçu de l'API, deltas de texte, puis l'événement de fin (usage,
 *  stop_reason, modèle qui a répondu). */
async function* flux(messages: MessageModele[], _lang: string, signal: AbortSignal): AsyncGenerator<EvenementFlux> {
  if (!anthropic) throw new Error("clé absente");
  /* Le client parti (req.signal) ou la garde murale : l'un ou l'autre annule le flux. */
  const garde = AbortSignal.timeout(GARDE_MURALE_MS);
  const combine = AbortSignal.any([signal, garde]);
  /* Les messages passent tels quels : un seul message utilisateur, chaîne ou blocs (images PUIS texte), de la forme
     BetaContentBlockParam du SDK ; l'annotation fait vérifier par tsc que BlocContenu de traitement.ts y est assignable. Ni outil ni
     bloc document : un PDF est rendu en image par le navigateur. */
  const contenu: Anthropic.Beta.BetaMessageParam[] = messages;
  const base = {
    model: MODELE,
    max_tokens: MAX_TOKENS,
    output_config: { effort: EFFORT },
    system: [{ type: "text" as const, text: PROMPT_SYSTEME, cache_control: { type: "ephemeral" as const } }],
    messages: contenu,
  };
  const repli = AVEC_REPLI
    ? { betas: ["server-side-fallback-2026-07-01" as const], fallbacks: "default" as const }
    : {};
  const stream = anthropic.beta.messages.stream({ ...base, ...repli }, { signal: combine });
  let premier = true;
  for await (const ev of stream) {
    /* Le premier événement reçu dit que l'API a pris l'appel ; une erreur levée avant lui ne consomme rien (traitement.ts rend la
       ligne). */
    if (premier) { premier = false; yield { type: "parti" }; }
    if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
      yield { type: "delta", t: ev.delta.text };
    }
  }
  const fin = await stream.finalMessage();
  yield {
    type: "fin",
    usage: {
      entree: fin.usage.input_tokens,
      sortie: fin.usage.output_tokens,
      cache_lu: fin.usage.cache_read_input_tokens ?? 0,
      cache_ecrit: fin.usage.cache_creation_input_tokens ?? 0,
    },
    stop_reason: fin.stop_reason,
    modele: fin.model,
  };
}

const deps: Deps = {
  getUser: async (token) => {
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data.user) return null;
    /* Anonyme si le champ GoTrue le dit OU si le compte n'a pas de courriel. */
    return { id: data.user.id, is_anonymous: estAnonyme(data.user) };
  },
  lireProfil: async (uid) => {
    const { data, error } = await admin.from("profiles").select("plan,trial_ends_at").eq("id", uid).maybeSingle();
    if (error) throw error;
    return data ? { plan: data.plan ?? null, trial_ends_at: data.trial_ends_at ?? null } : null;
  },
  compterScenes: async (uid, depuis) => {
    /* Les lignes créées OU reprises dans la fenêtre (updated_at ≥ depuis) ; compterLignes en tire scenes, appels et les dates. */
    const { data, error } = await admin.from("scenes_ia").select("appels,created_at,updated_at,statut,tours")
      .eq("user_id", uid).gte("updated_at", depuis.toISOString()).order("updated_at", { ascending: true });
    if (error) throw error;
    return compterLignes((data ?? []) as LigneComptee[], depuis);
  },
  compterScenesGlobal: async (depuis) => {
    /* count exact sans lignes (head), tous utilisateurs (la clé service ignore la RLS). */
    const { count, error } = await admin.from("scenes_ia").select("id", { count: "exact", head: true })
      .gte("created_at", depuis.toISOString());
    if (error) throw error;
    return count ?? 0;
  },
  compterAppelsGlobal: async (depuis) => {
    /* Somme faite ici, sans agrégat PostgREST : quelques dizaines de lignes au plus sur 24 h. */
    const { data, error } = await admin.from("scenes_ia").select("appels").gte("updated_at", depuis.toISOString());
    if (error) throw error;
    return sommerAppels((data ?? []) as { appels: number }[]);
  },
  lireScene: async (session) => {
    const { data, error } = await admin.from("scenes_ia").select("*").eq("id", session).maybeSingle();
    if (error) throw error;
    return (data as Ligne | null) ?? null;
  },
  insererScene: async (ligne) => {
    const { error } = await admin.from("scenes_ia").insert(ligne);
    if (error) throw error;
  },
  majScene: async (session, champs) => {
    const { error } = await admin.from("scenes_ia").update(champs).eq("id", session);
    if (error) throw error;
  },
  supprimerScene: async (id) => {
    /* La ligne qu'une création vient d'insérer, quand l'appel échoue avant le premier événement du flux. */
    const { error } = await admin.from("scenes_ia").delete().eq("id", id);
    if (error) throw error;
  },
  flux,
  maintenant: () => new Date(),
  cleAnthropique: !!CLE_ANTHROPIC,
  limites: {
    quotas: QUOTAS, fenetreJours: FENETRE_JOURS, maxAppelsSession: MAX_APPELS_SESSION, maxAppels30j: MAX_APPELS_30J,
    anonymesAdmis: ANONYMES_ADMIS, maxScenesGlobal24h: MAX_SCENES_GLOBAL_24H, maxAppelsGlobal24h: MAX_APPELS_GLOBAL_24H,
    comptesEtendus: COMPTES_ETENDUS, quotaEtendu: QUOTA_ETENDU, appels30jEtendu: APPELS_30J_ETENDU,
  },
  journal: (message) => console.error("scene-ia:", message),
};

/* La plateforme annonce l'arrêt d'un worker par l'événement beforeunload : abonné une fois par worker, sans rien écrire au chargement ;
   signalerArret n'écrit qu'une ligne de journal par appel en cours et n'annule rien. La garde de type laisse l'import possible hors
   Deno. */
if (typeof globalThis.addEventListener === "function") {
  globalThis.addEventListener("beforeunload", (ev) => signalerArret(String((ev as any)?.detail?.reason ?? "inconnue")));
}

/* Jamais un 500 sans en-têtes CORS. */
Deno.serve(async (req: Request) => {
  const origine = req.headers.get("origin");
  const t0 = Date.now();
  try {
    const reponse = await traiter(req, deps);
    if (reponse.status !== 200 && reponse.status !== 204) {
      console.error("scene-ia:", JSON.stringify({ statut: reponse.status, duree_ms: Date.now() - t0 }));
    }
    return reponse;
  } catch (e) {
    /* classe de traitement.ts : « <nom>: <message> » pour une Error, « ErreurBase: <code> <message> » pour une erreur de base. */
    console.error("scene-ia: erreur interne:", classe(e));
    return new Response(JSON.stringify({ error: "erreur interne, réessayez dans un instant", code: "interne" }), {
      status: 500,
      headers: { ...enTetes(origine), "Content-Type": "application/json; charset=utf-8" },
    });
  }
});
