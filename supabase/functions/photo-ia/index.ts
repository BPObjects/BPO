/* index.ts — fonction Edge « photo-ia » : le bouton « Version photo » du Rendu photo (bpo-photo-ia.js).
 * Câblage seul ; la logique est dans traitement.ts.
 *
 * SECRETS (Edge Functions → Secrets, jamais dans le dépôt, public) :
 *   · SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY : fournis par la plateforme ;
 *   · GEMINI_API_KEY_PHOTO_IA : la clé Google de cette fonction. Absente : 503, rien ne part et rien n'est dépensé.
 *
 * CE QUI SORT DU PROJET : l'image du rendu et la consigne, vers Google. Ni courriel ni identifiant. L'image n'est gardée ni en base
 * ni au journal. Accès : les comptes de la table photos_ia_comptes seulement (2026-12-30-photos-ia.sql). */
import { createClient } from "npm:@supabase/supabase-js@2";
import { enTetes, traiter } from "./traitement.ts";
import type { Deps } from "./traitement.ts";

const MODELE = "gemini-nano-banana-3";
/** La plateforme coupe une requête sans réponse à 150 s ; un appel dure 16 à 46 s aux essais du 30/12/2026. */
const DELAI_MS = 130_000;
const CLE = Deno.env.get("GEMINI_API_KEY_PHOTO_IA") ?? "";
const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
  auth: { persistSession: false, autoRefreshToken: false },
});

const deps: Deps = {
  cle: !!CLE,
  utilisateur: async (jeton) => {
    const { data, error } = await admin.auth.getUser(jeton);
    return error || !data.user || data.user.is_anonymous ? null : { id: data.user.id };
  },
  reserver: async (uid) => {
    const { data, error } = await admin.rpc("photo_ia_reserver", { p_user: uid });
    if (error) throw error;
    return data;
  },
  noter: async (id, statut, secondes) => {
    const { error } = await admin.from("photos_ia").update({ statut, secondes }).eq("id", id);
    if (error) throw error;
  },
  modele: async (d, texte) => {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELE}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": CLE },
      signal: AbortSignal.timeout(DELAI_MS),
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ inlineData: { mimeType: d.mime, data: d.b64 } }, { text: texte }] }],
        generationConfig: { responseModalities: ["TEXT", "IMAGE"], imageConfig: { imageSize: "2K", aspectRatio: d.format } },
      }),
    });
    if (!r.ok) { await r.body?.cancel(); return { statut: r.status }; }
    const z = await r.json();
    const p = (z?.candidates?.[0]?.content?.parts ?? []).find((x: any) => x?.inlineData?.data);
    return { statut: 200, image: p ? { mime: p.inlineData.mimeType, b64: p.inlineData.data } : undefined };
  },
  journal: (t) => console.error("photo-ia:", t),
};

Deno.serve(async (req: Request) => {
  try { return await traiter(req, deps); }
  catch (e) {
    console.error("photo-ia: erreur interne:", (e as any)?.code ?? (e as any)?.name ?? "?");
    return new Response(JSON.stringify({ code: "interne" }), { status: 500, headers: { ...enTetes(req.headers.get("origin")), "Content-Type": "application/json" } });
  }
});
