/* bpo-sync.js — L'ATELIER SUIT LE COMPTE (2026-08-06).
   Chargé par bpo-auth.js (import dynamique, une fois la session connue).

   PRINCIPE. Tout le travail de l'app vit en localStorage (aucune donnée
   d'atelier n'était côté serveur). Ce module fait le pont : au démarrage il
   TIRE l'atelier du compte (table Supabase `workspaces`, une ligne par
   utilisateur) et le FUSIONNE avec le local ; ensuite chaque écriture d'une
   clé suivie est POUSSÉE (débonce 3 s + vidage à la mise en arrière-plan).

   FUSION. Par clé, dernier écrit gagne (horodatages tenus dans
   BPO_SYNC_META_v1 — le localStorage n'en fournit pas). Pour les listes à
   `id` (configs, scènes, gabarits), UNION par id : deux appareils qui
   ajoutent chacun des éléments ne s'écrasent pas ; à id égal, fusion à trois
   voies élément par élément (28/09, voir plus bas). JAMAIS de perte muette : une valeur locale
   jamais synchronisée que le serveur remplacerait est d'abord copiée dans
   BPO_SYNC_RESCUE_v1 (et dit en console), puis rangée dans IndexedDB
   (30/12/2026, voir rangeSauvetage).

   SANS TABLE (SQL pas encore exécuté) : une ligne en console, et le site
   fonctionne exactement comme avant — la synchro se désactive seule.

   L'ESSAI ANONYME synchronise aussi (rôle authenticated) : à la conversion
   en compte, l'id auth est conservé -> l'atelier suit, comme promis.

   GROSSES CLÉS (26/09/2026, AL : « Corriger la synchro ») — une clé de plus
   de MAX_VAL caractères (planches à images embarquées, bibliothèque) ne va
   plus dans `data` : elle est rangée dans la colonne `gros` de la MÊME ligne
   ({clé:{v,t,n,h,d,a}}), écrite dans le même upsert — une seule requête, donc
   jamais un mélange de deux versions ; longueur n et empreinte h sont
   vérifiées à la lecture. `data` garde la dernière version COURTE de la clé :
   les clients anciens (onglets pas rechargés, futur build figé) ne voient
   jamais de grosse valeur et ne touchent pas à `gros` (un upsert n'écrit que
   les colonnes envoyées). Ce qu'un client ancien écrit ensuite dans `data`
   est repris (union pour les listes à id) ou mis en copie de sauvetage
   (dernier-écrit-gagne), jamais perdu. Sans la colonne (SQL
   supabase/2026-09-26-workspaces-gros.sql pas encore passé), la grosse clé
   reste écartée comme avant, mais n'est plus jamais réécrite ici.
   Grosse clé « dernier écrit gagne » (planches) : BPO_SYNC_BASE_v1 retient la
   dernière version commune à l'appareil et au compte ; si les deux côtés ont
   changé, le perdant part D'ABORD en copie de sauvetage. Une clé « dernier
   écrit gagne » reçue sans rechargement (planches, cartouche) n'est jamais
   écrasée par l'ancienne version que l'app gardait en mémoire.
   RETOUR ARRIÈRE : GROS_ACTIF = false — JAMAIS l'ancien fichier (LISEZMOI).

   LISTES À ID, ÉLÉMENT PAR ÉLÉMENT (28/09/2026). Constat (simulation, vrai
   module) : à id égal, l'union donnait l'élément au côté dont la CLÉ ENTIÈRE
   était la plus récente — un appareil ouvert avant, qui enregistrait une AUTRE
   config, remettait l'ancienne version de toutes celles qu'il n'avait pas
   touchées, sans conflit ni copie. Désormais chaque élément est comparé à sa
   version de BASE (dernière version commune, BPO_SYNC_BASE_v1) : changé d'un
   seul côté -> ce côté ; des deux (ou base inconnue) -> la plus récente, et
   l'autre part D'ABORD en copie de sauvetage (« clé #id »), annoncée à
   l'écran. Pierres tombales inchangées ; une version modifiée qu'une
   suppression retire part aussi en copie. Voir fusionIds. */

const KEYS = {
  /* clé localStorage            fusion   quoi                               */
  "BPO_CONFIGS_v1":              "ids",   /* configurations enregistrées      */
  "BPO_SCENES_v1":               "ids",   /* scènes                           */
  "BPO_TEMPLATES_v1":            "ids",   /* gabarits                         */
  "BPO_DECORS_v1":               "ids",   /* décors sculptés (bpo-decor.js)   */
  "BPO_CFG_FOLDERS_v1":          "lww",   /* dossiers de configs              */
  "BPO_SCN_FOLDERS_v1":          "lww",   /* dossiers de scènes               */
  "BPO_PRIX_v1":                 "lww",   /* lignes de prix personnalisées    */
  "BPO_PLOT_v1":                 "lww",   /* parcelle / cadastre              */
  "BPO_BORD_v1":                 "lww",   /* bordereau                        */
  "BPO_BIND_v1":                 "lww",   /* liaisons bibliothèque            */
  "BPO_CART_v2":                 "lww",   /* cartouche (identité agence)      */
  "BPO_CATGRP_ORDER_v1":         "lww",   /* ordre des groupes du catalogue   */
  "BPO_PREFS_v1":                "lww",   /* préférences d'atelier            */
  "BPO_ANNOT_v1":                "lww",   /* annotations                      */
  "BPO_TEXADJ_v1":               "lww",   /* réglages de textures             */
  "BPO_SYNC_TOMB_v1":            "tomb"   /* identifiants supprimés (voir plus bas) */
};
/* PIERRES TOMBALES (08/08/2026) — une fusion par UNION ne peut pas voir une
   suppression : l'élément absent d'un côté est repris de l'autre, et ce qu'on
   supprimait revenait à la synchro suivante (constat utilisateur). On transporte
   donc les identifiants supprimés avec leur date, et l'union les écarte.
   Écrire un élément lève sa pierre (côté app) : un identifiant présent dans une
   liste ne peut pas être un identifiant supprimé. Les pierres de plus de six
   mois sont oubliées — passé ce délai, l'appareil qui n'a pas synchronisé a de
   toute façon divergé bien au-delà de cette question. */
const TOMB_KEY = "BPO_SYNC_TOMB_v1";
const TOMB_TTL = 180*24*3600*1000;
/* Volontairement HORS synchro : bpo_lang, BPO_PANEL_HID, BPO_INTRO_VOL
   (propres à l'appareil), BPO_AIKEY_v1 / bpoClaudeKey (secrets — ne montent
   jamais), bpoRef / bpoInterne (attribution / interne), sb-* (session). */

const META_KEY   = "BPO_SYNC_META_v1";     /* { clé: iso du dernier écrit local } */
const RESCUE_KEY = "BPO_SYNC_RESCUE_v1";   /* copies de sauvetage avant écrasement, le temps de passer au coffre */
const COFFRE     = "BPO_SAUVETAGE";        /* (30/12) IndexedDB : les copies de sauvetage, hors de la place comptée (voir rangeSauvetage) */
const BOOT_FLAG  = "BPO_SYNC_BOOT";        /* garde anti-boucle du rechargement    */
const MAX_VAL    = 700000;                 /* ~0,7 Mo par clé : au-delà, écartée   */
const PUSH_DELAY = 3000;
/* GROSSES CLÉS (26/09, AL : « Corriger la synchro ») : MAX_VAL reste le plafond
   de `data`, celui que connaissent les clients anciens (ils ne doivent JAMAIS y
   lire plus grand) ; au-delà, la clé va dans la colonne `gros`. */
const GROS_COL    = "gros";
const GROS_ACTIF  = true;                  /* (26/09) false = RETOUR ARRIÈRE SÛR (« étape 0 ») : `gros` ni lu ni écrit, grosses clés écartées mais jamais réécrites. Ne JAMAIS republier l'ancien bpo-sync.js à la place. */
const BASE_KEY    = "BPO_SYNC_BASE_v1";    /* { u: uid, k: {clé: empreinte de la dernière version commune}, e: {clé: [empreintes envoyées d'ici]}, l: délai de lecture complète,
                                              (28/09) i: {clé: {h: k[clé], m: {id: empreinte de l'élément}}}, j: {clé: {id: [empreintes d'éléments envoyées d'ici]}} } */
const PROPRIO_KEY = "BPO_SYNC_PROPRIO_v1"; /* (02/01/2027) { u: uid, a: session anonyme } : à qui est l'atelier de ce navigateur (voir rattache) */
const AVIS_KEY    = "BPO_SYNC_AVIS";       /* (28/09) sessionStorage : conflits annoncés juste avant un rechargement, réannoncés après */
const DATA_MAX    = 4000000;               /* octets ~UTF-8 de `data`  (CHECK workspaces_data_size < 4 194 304) */
const GROS_MAX    = 15000000;              /* octets ~UTF-8 de `gros`  (CHECK workspaces_gros_size < 16 777 216) */
const PUSH_RETRY  = 30000;                 /* nouvel essai d'une poussée différée ou restée sans réponse (puis 60, 120, 240 s) */
const RETRY_MAX   = 10;
const LIGNEE      = 256;                   /* versions du compte retenues dans la lignée `a` d'une grosse clé */
const QUOTA_LOCAL = 5242880;               /* car. (clés + valeurs) : localStorage de Chromium, Firefox, Safari */
const MARGE_LOCALE = 1000000;              /* car. laissés libres à l'app quand la synchro dépose une grosse valeur */
/* (28/12/2026) UN ATELIER PLUS LOURD QUE LA PLACE — Safari (et tout navigateur d'iPhone, même moteur) borne
   localStorage à 5 Mio en OCTETS, 2 par caractère dès qu'un texte sort de Latin-1 (« — », « ’ ») : moitié moins que
   Chrome. Le compte rend ses clés par longueur de nom : les planches entraient d'abord et prenaient la place des
   scènes et des configurations, qui restaient « au compte, pas ici » sans que rien ne le dise à l'écran. */
const NAV      = (typeof navigator === "object" && navigator) || {};
const APPLE    = NAV.vendor === "Apple Computer, Inc.";
const TEL      = /iPhone|iPad|iPod|Android|Mobile/.test(NAV.userAgent || "") || (APPLE && NAV.maxTouchPoints > 1);
const D_ABORD  = ["BPO_TEMPLATES_v1", "BPO_SCENES_v1", "BPO_CONFIGS_v1"];   /* servies les premières, dans cet ordre */
const PLANCHES = "BPO_PLOT_v1";            /* servies les dernières ; sur téléphone, elles cèdent leur place */
const MARGE_MIN = 200000;                  /* place laissée à l'app par une clé de D_ABORD */
const MARGE     = APPLE ? 500000 : MARGE_LOCALE;   /* par une autre grosse valeur */

const BRUT = {
  get:    localStorage.getItem.bind(localStorage),
  set:    localStorage.setItem.bind(localStorage),
  remove: localStorage.removeItem.bind(localStorage)
};
/* (29/12/2026) TEXTES SERRÉS — chez Apple, un seul « — » fait compter 2 octets à CHAQUE caractère du texte : 33 d'entre
   eux coûtaient 1 Mo sur 5. Ils s'écrivent donc \\uXXXX, que JSON.parse relit à l'identique (l'app n'a rien à savoir).
   La synchro, elle, compare des textes : SERRE (des blancs, permis devant du JSON) dit qu'il faut rendre l'original.
   Le résultat se bâtit par String.fromCharCode : WebKit compte d'après la fabrication du texte, et replace() ou un texte
   reçu du réseau restent à 2 octets même sans aucun caractère spécial. */
const SERRE = "\t \t\n";
function hors(s){ let n = 0; for(let i = 0; i < s.length; i++) if(s.charCodeAt(i) > 255) n++; return n; }
function serrable(s){ const c = s.charCodeAt(0); return APPLE && s.length > 999 && (c === 91 || c === 123); }
function serre(s){
  if(typeof s !== "string" || !serrable(s)) return s;
  const n = hors(s), morceaux = [];
  if(n && 5 * n + SERRE.length >= s.length) return s;         /* japonais, arabe… : 6 car. pour un, plus lourd que 2 octets */
  let t = [];
  for(let i = 0; i < s.length; i++){
    const c = s.charCodeAt(i);
    if(c < 256) t.push(c);
    else { const h = ("000" + c.toString(16).toUpperCase()).slice(-4); t.push(92, 117, h.charCodeAt(0), h.charCodeAt(1), h.charCodeAt(2), h.charCodeAt(3)); }
    if(t.length > 8000){ morceaux.push(String.fromCharCode.apply(null, t)); t = []; }
  }
  if(t.length) morceaux.push(String.fromCharCode.apply(null, t));
  const r = (n ? SERRE : "") + morceaux.join("");
  return desserre(r) === s ? r : s;                            /* au moindre doute, le texte tel quel */
}
function desserre(s){
  if(typeof s !== "string" || s.charCodeAt(0) !== 9 || s.slice(0, SERRE.length) !== SERRE) return s;
  return s.slice(SERRE.length).replace(/\\\\|\\u([0-9A-F]{4})/g, (m, h) => (h && h > "00FF") ? String.fromCharCode(parseInt(h, 16)) : m);
}
const RAW = {
  get:    k => desserre(BRUT.get(k)),
  set:    (k, v) => BRUT.set(k, ((k in KEYS) || k === RESCUE_KEY) ? serre(desserre(v)) : v),
  remove: BRUT.remove
};
/* ce qui est déjà ici se resserre une fois, sans toucher aux dates */
function resserre(){
  if(!APPLE) return;
  for(const k of Object.keys(KEYS).concat([RESCUE_KEY])){
    try{ const v = BRUT.get(k); if(v && serrable(v) && hors(v)){ const s = serre(v); if(s !== v) BRUT.set(k, s); } }catch(e){}
  }
}

function now(){ return new Date().toISOString(); }
/* Fenêtre SketchUp (CEF 2021) : un appel Supabase peut PENDRE indéfiniment
   (verrou/réseau) — chaque appel est borné ; au délai, l'atelier reste local
   pour la session et on le dit, jamais de blocage muet. */
function withTimeout(p, ms){
  return Promise.race([ p, new Promise(res => setTimeout(() => res({ __timeout: true }), ms)) ]);
}
function log(m){ try{ console.log("BPO sync : " + m); }catch(e){} }
function warn(m){ try{ console.warn("BPO sync : " + m); }catch(e){} }

function readMeta(){ try{ return JSON.parse(RAW.get(META_KEY)) || {}; }catch(e){ return {}; } }
function writeMeta(m){ try{ RAW.set(META_KEY, JSON.stringify(m)); }catch(e){} }

/* (28/09) propriété PROPRE d'un objet lu en JSON (un id « constructor » n'est pas Object.prototype.constructor) */
function propre(o, k){ return (o && Object.prototype.hasOwnProperty.call(o, k)) ? o[k] : undefined; }
/* (28/09/2026) Empreintes des éléments d'une liste à id : { id: empreinte } (le
   PREMIER élément de chaque id, comme la fusion), null si la forme ne s'y prête
   pas (pas un tableau d'objets à id). Empreinte de JSON.stringify de l'élément :
   l'app écrit ses listes par JSON.stringify, l'ordre des clés est donc stable.
   `arr` : la liste déjà lue, pour ne pas la relire. */
const EC = new Map();                      /* petit cache : empreinte de la liste -> empreintes de ses éléments */
function empreintesElems(v, arr){
  if(typeof v !== "string") return null;
  const hv = empreinte(v), c = EC.get(hv);
  if(c) return c;
  let a = arr;
  if(!a){ try{ a = JSON.parse(v); }catch(e){ return null; } }
  if(!Array.isArray(a)) return null;
  const out = {};
  for(const x of a){
    if(!x || typeof x !== "object" || !("id" in x)) return null;
    const id = String(x.id);
    if(propre(out, id) === undefined) out[id] = empreinte(JSON.stringify(x), true);
  }
  EC.set(hv, out); if(EC.size > 8) EC.delete(EC.keys().next().value);
  return out;
}
/* (28/09/2026) FUSION À TROIS VOIES, ÉLÉMENT PAR ÉLÉMENT, de deux listes à id
   (chaînes JSON L et R, horodatées t). Remplace l'union du 06/08, qui donnait
   chaque collision d'id au côté dont la CLÉ ENTIÈRE était la plus récente (voir
   l'en-tête). Pour chaque id présent des deux côtés, comparé à o.base (son
   empreinte dans la dernière version commune) :
     identiques, ou changé seulement au compte  -> l'élément de R ;
     changé seulement ici                       -> l'élément de L ;
     changé des deux côtés, ou base inconnue    -> CONFLIT : le plus récent
       gagne (date de la clé de chaque côté ; o.departage "compte" : R gagne
       toujours), l'autre est rendu dans `pertes` — l'appelant le met D'ABORD
       en copie de sauvetage et l'annonce.
   Une version envoyée d'ici et retrouvée en R (o.envoyes : réponse perdue, envoi
   arrivé en retard) est la nôtre : celle d'ici, plus récente, la remplace, sans
   conflit. Élément reçu ici sans rechargement (o.nv[id] = {a:
   version appliquée, p: [versions qu'il a remplacées]}) : l'app peut garder
   l'ancienne en mémoire (config ouverte) et la réécrire — ce n'est pas une
   modification ; toute autre écriture part de ce que l'app montrait, donc
   conflit si le compte a changé depuis. Présent d'un seul côté : gardé (union,
   comme avant). Sous pierre tombale (o.morts) : retiré, comme avant — mais une
   version modifiée depuis la base part dans `pertes` (suppression contre
   modification). Ordre : celui du côté le plus récent, comme avant ; un doublon
   d'id est gardé tel quel, comme avant. Aucun effet de bord.
   Rend { v, pertes, gagnes (ids où L l'emporte) }, ou null si la forme ne s'y
   prête pas (repli dernier-écrit-gagne, comme avant). */
function fusionIds(k, L, R, o){
  let a, b;
  try{ a = JSON.parse(L.v); b = JSON.parse(R.v); }catch(e){ return null; }
  if(!Array.isArray(a) || !Array.isArray(b)) return null;
  const hA = empreintesElems(L.v, a), hB = empreintesElems(R.v, b);
  if(!hA || !hB) return null;
  const mort = id => !!propre(o.morts, id);
  const lt = L.t ? Date.parse(L.t) : 0, rt = R.t ? Date.parse(R.t) : 0;
  const ici = o.departage !== "compte" && lt > rt;   /* L gagne les conflits et donne l'ordre */
  const premier = l => { const m = new Map(); for(const x of l){ const id = String(x.id); if(!m.has(id)) m.set(id, x); } return m; };
  const ml = premier(a), mr = premier(b);
  const pris = new Map(), pertes = [], gagnes = [];
  const perte = (id, x, h, cote, quoi) => pertes.push({ cle: k, id: id, nom: String(x.name || x.label || id).slice(0, 80), quoi: quoi, cote: cote,
    perdu: o.noms[cote], garde: o.noms[cote === "l" ? "r" : "l"], h: h, s: JSON.stringify(x) });
  for(const id of new Set([...ml.keys(), ...mr.keys()])){
    const xl = ml.get(id), xr = mr.get(id);
    const hl = xl ? hA[id] : null, hr = xr ? hB[id] : null;
    const b0 = propre(o.base, id), n = propre(o.nv, id), env = propre(o.envoyes, id);
    const notre = !!xr && Array.isArray(env) && env.indexOf(hr) >= 0;   /* R porte une version partie d'ici */
    const lm = !!xl && !(n ? (hl === n.a || n.p.indexOf(hl) >= 0) : hl === b0);
    const rm = !!xr && !notre && !(n ? n.p.indexOf(hr) >= 0 : hr === b0);
    if(mort(id)){
      if(lm) perte(id, xl, hl, "l", "suppr");
      if(rm && !(lm && hl === hr)) perte(id, xr, hr, "r", "suppr");
      continue;
    }
    if(!xl || !xr || hl === hr) continue;
    if(notre){ pris.set(id, xl); gagnes.push(id); continue; }        /* notre version d'aujourd'hui remplace celle d'hier */
    if(!lm){ pris.set(id, xr); continue; }
    if(!rm){ pris.set(id, xl); gagnes.push(id); continue; }
    pris.set(id, ici ? xl : xr);
    if(ici){ gagnes.push(id); perte(id, xr, hr, "r", "conflit"); }
    else perte(id, xl, hl, "l", "conflit");
  }
  const ordre = ici ? a : b, autre = ici ? b : a, vus = new Set(), out = [];
  for(const x of ordre){
    const id = String(x.id);
    if(mort(id)) continue;
    if(vus.has(id)){ out.push(x); continue; }
    vus.add(id);
    out.push(pris.has(id) ? pris.get(id) : x);
  }
  for(const x of autre){ const id = String(x.id); if(!vus.has(id) && !mort(id)) out.push(x); }
  const meme = l => l.length === out.length && l.every((x, i) => x === out[i]);
  return { v: meme(b) ? R.v : (meme(a) ? L.v : JSON.stringify(out)), pertes: pertes, gagnes: gagnes };
}
/* Retire d'une liste JSON les éléments dont l'identifiant est sous pierre.
   Rend la valeur inchangée s'il n'y a rien à retirer, null si la forme ne s'y
   prête pas. */
function filtreMorts(v, morts){
  let a;
  try{ a = JSON.parse(v); }catch(e){ return null; }
  if(!Array.isArray(a)) return null;
  const out = a.filter(x => !(x && typeof x === "object" && ("id" in x) && morts[String(x.id)]));
  return (out.length === a.length) ? v : JSON.stringify(out);
}
/* Deux jeux de pierres tombales : on garde pour chaque identifiant la date la
   PLUS RÉCENTE, et on oublie les plus vieilles que TOMB_TTL. */
function mergeTomb(av, bv){
  let a, b;
  try{ a = av ? JSON.parse(av) : {}; }catch(e){ a = {}; }
  try{ b = bv ? JSON.parse(bv) : {}; }catch(e){ b = {}; }
  const out = {}, limite = Date.now() - TOMB_TTL;
  for(const src of [a, b]){
    if(!src || typeof src !== "object") continue;
    for(const k in src){
      const m = src[k]; if(!m || typeof m !== "object") continue;
      const dst = out[k] = out[k] || {};
      for(const id in m){
        const d = Date.parse(m[id]); if(!(d > limite)) continue;
        if(!dst[id] || Date.parse(dst[id]) < d) dst[id] = m[id];
      }
      if(!Object.keys(dst).length) delete out[k];
    }
  }
  return JSON.stringify(out);
}

/* (26/09) rend true si la copie est faite (ou déjà là), false si ce navigateur
   la refuse (place) : l'appelant n'écrase alors RIEN. Une copie précédente
   différente de la même clé est gardée (« clé @ date »), plus écrasée. Une
   copie de grosse valeur n'est faite que s'il reste ensuite MARGE_LOCALE à l'app. */
function rescue(key, value, quoi){
  if(value === null || value === undefined) return true;          /* une suppression : rien à sauver */
  try{
    const r = JSON.parse(RAW.get(RESCUE_KEY) || "{}");
    for(const c in r) if((c === key || c.indexOf(key + " @ ") === 0) && r[c] && r[c].v === value) return true;
    if(r[key]){ let a = key + " @ " + r[key].t; while(r[a]) a += "'"; r[a] = r[key]; }
    r[key] = { v: value, t: now() };
    const s = JSON.stringify(r);
    if(estGros(value) && !placePour(RESCUE_KEY, s)) return false;
    RAW.set(RESCUE_KEY, s);
    warn((quoi || ("valeur locale « " + key + " » remplacée par celle du compte")) + " — copie de sauvetage dans " + RESCUE_KEY + ".");
    setTimeout(rangeSauvetage, 1500);
    return true;
  }catch(e){ return false; }
}
/* (30/12/2026) LE COFFRE — les copies de sauvetage s'ajoutaient à la place comptée sans jamais en sortir : 1,5 Mo sur les 5
   de l'iPhone d'AL, et les planches du compte n'entraient plus. rescue() les écrit toujours ici d'abord (synchrone, avant
   l'écrasement) ; elles passent ensuite dans IndexedDB, sous « clé @ date ». Elles ne partent d'ici qu'une fois relues
   là-bas à l'identique, et si aucune ne s'est ajoutée entre-temps. IndexedDB absente ou refusée : rien ne bouge. */
function coffre(mode, f){
  return new Promise((ok, ko) => {
    const rq = indexedDB.open(COFFRE, 1);
    rq.onupgradeneeded = () => { rq.result.createObjectStore("copies"); };
    rq.onerror = () => ko(rq.error);
    rq.onsuccess = () => {
      const db = rq.result;
      try{
        const tx = db.transaction("copies", mode);
        tx.oncomplete = () => { db.close(); ok(); };
        tx.onerror = tx.onabort = () => { db.close(); ko(tx.error); };
        f(tx.objectStore("copies"));
      }catch(e){ db.close(); ko(e); }
    };
  });
}
function lisCoffre(){
  const out = {};
  return coffre("readonly", s => { s.openCursor().onsuccess = e => { const c = e.target.result; if(c){ out[c.key] = c.value; c.continue(); } }; }).then(() => out);
}
const sansDate = c => c.replace(/ @ \d{4}-\d\d-\d\dT[\d:.]+Z'*$/, "");
let rangement = null;                      /* un seul à la fois */
function rangeSauvetage(){
  if(rangement) return rangement;
  if(BRUT.get(RESCUE_KEY) === null) return Promise.resolve(true);
  rangement = (async () => {
    for(let essai = 0; essai < 3; essai++){
      const brut = BRUT.get(RESCUE_KEY);
      if(brut === null) return true;
      const r = JSON.parse(desserre(brut)), la = await lisCoffre(), neufs = {};
      for(const c in r){
        const nom = sansDate(c), e = r[c];
        if(Object.keys(la).some(x => sansDate(x) === nom && la[x].v === e.v)) continue;      /* déjà au coffre */
        let n = nom + " @ " + e.t; while(la[n]) n += "'";
        la[n] = neufs[n] = e;
      }
      await coffre("readwrite", s => { for(const n in neufs) s.put(neufs[n], n); });
      const relu = await lisCoffre();
      for(const n in neufs) if(!relu[n] || relu[n].v !== neufs[n].v) throw new Error("relecture différente");
      if(BRUT.get(RESCUE_KEY) !== brut) continue;                                              /* une copie s'est ajoutée : on refait */
      BRUT.remove(RESCUE_KEY);
      log(Object.keys(relu).length + " copie(s) de sauvetage au coffre (IndexedDB « " + COFFRE + " »), " + kcar(brut.length) + " rendus à l'app.");
      return true;
    }
    return false;
  })().catch(e => { warn("copies de sauvetage laissées en place (" + (e && e.message) + ")."); return false; })
      .then(v => { rangement = null; return v; });
  return rangement;
}
/* toutes les copies, d'ici et du coffre : { nom: {v,t} } — l'export de l'app les emporte */
async function sauvetages(){
  return Object.assign(await lisCoffre(), JSON.parse(RAW.get(RESCUE_KEY) || "{}"));
}
/* (26/09) la valeur v tiendrait-elle sous la clé k en laissant MARGE_LOCALE car. à
   l'app ? Sans ce garde, une planche reçue ou une copie de sauvetage prenait la
   place du prochain enregistrement (« Sauvegarde impossible », fenêtre SketchUp). */
function placePour(k, v, marge, sans){          /* (28/12) marge : MARGE par défaut ; sans : clé comptée comme retirée */
  let n = pese(k) + cout(String(v));
  try{
    for(let i = 0; i < localStorage.length; i++){
      const c = localStorage.key(i);
      if(c !== null && c !== k && c !== sans) n += pese(c) + pese(BRUT.get(c) || "");
    }
  }catch(e){ return true; }
  return n + (marge === undefined ? MARGE : marge) <= QUOTA_LOCAL;
}
/* (28/12) ce que pèse un texte dans localStorage, dans l'unité du quota : octets pour WebKit, caractères ailleurs */
function pese(s){ return (APPLE && /[^\u0000-\u00ff]/.test(s)) ? 2 * s.length : s.length; }
function cout(s){                              /* (29/12) ce qu'il pèsera une fois écrit ici, donc serré */
  const p = pese(s);
  return (p > s.length && serrable(s)) ? Math.min(p, s.length + SERRE.length + 5 * hors(s)) : p;
}

/* ---- GROSSES CLÉS (26/09, AL : « Corriger la synchro ») ---- */
/* Empreinte d'une valeur (longueur + deux hachages 32 bits) : intégrité d'une
   grosse valeur, identité d'une version. "null" pour une suppression. */
const HC = new Map();                      /* petit cache : les grosses chaînes reviennent souvent identiques */
const imul = Math.imul;
function empreinte(s, sansCache){             /* (28/09) sansCache : empreintes d'éléments, qui chasseraient celles des valeurs entières */
  if(s === null || s === undefined) return "null";
  s = String(s);
  const c = (s.length > 4096 && !sansCache) ? HC.get(s.length) : null;
  if(c && c.s === s) return c.h;
  let a = 0x811c9dc5, b = 0x9747b28c;
  for(let i = 0; i < s.length; i++){
    const x = s.charCodeAt(i);
    a = imul(a ^ x, 16777619);
    b = imul(b ^ x, 0x5bd1e995); b ^= b >>> 15;
  }
  const h = s.length.toString(36) + "-" + ("0000000" + (a >>> 0).toString(16)).slice(-8) + ("0000000" + (b >>> 0).toString(16)).slice(-8);
  if(s.length > 4096 && !sansCache){ HC.set(s.length, { s: s, h: h }); if(HC.size > 16) HC.delete(HC.keys().next().value); }
  return h;
}
function estGros(v){ return typeof v === "string" && v.length > MAX_VAL; }
/* octets ~UTF-8 (ce que compte pg_column_size avant compression) */
function octets(s){
  let n = s.length;
  for(let i = 0; i < s.length; i++){ const c = s.charCodeAt(i); if(c > 0x7f) n += (c > 0x7ff && (c < 0xd800 || c > 0xdfff)) ? 2 : 1; }
  return n;
}
function poids(doc){
  let n = 2;
  for(const k in doc){ const e = doc[k]; n += k.length + 80 + ((e && typeof e.v === "string") ? octets(e.v) : 4); }
  return n;
}
/* "ok" | "abimee" (longueur ou empreinte fausse : jamais appliquée) | "inconnue"
   (autre format — version future du site — : jamais touchée) */
function grosEtat(e){
  if(!e || typeof e !== "object" || typeof e.v !== "string" || (e.f !== undefined && e.f !== 1)) return "inconnue";
  return (e.n === e.v.length && e.h === empreinte(e.v)) ? "ok" : "abimee";
}
function memeDoc(a, b){
  const ka = Object.keys(a);
  if(ka.length !== Object.keys(b).length) return false;
  for(const k of ka){
    const x = a[k], y = b[k];
    if(x === y) continue;
    if(!x || !y || x.v !== y.v) return false;
    if(k !== TOMB_KEY && (x.t !== y.t || x.h !== y.h || x.d !== y.d)) return false;   /* pierres : le contenu seul */
  }
  return true;
}
function sansColonneGros(err){
  return /42703|PGRST204/.test(String(err && err.code || "")) || /\bgros\b/.test(String(err && err.message || ""));
}
/* (26/09) le serveur a répondu NON (colonne, contrainte, requête invalide) : inutile
   de réessayer. Le reste — délai fixe des shims figés (« sans reponse »), coupure
   (« Failed to fetch », « reseau »), HTTP 5xx, jeton expiré — est une panne
   passagère : l'écriture a pu passer ; on réessaie et la relecture le verra. */
function refusDefinitif(err){
  const c = String(err && err.code || ""), m = String(err && err.message || "");
  return sansColonneGros(err) || /^(22|23|42)/.test(c) || /^PGRST[12]/.test(c) || /\bHTTP 4(00|13)\b/.test(m);
}
function kcar(n){ return n > 99999 ? (Math.round(n / 1000) + " k car.") : (n + " car."); }

export function startSync(sb){
  if(window.__BPO_SYNC__) return window.__BPO_SYNC__;

  const S = {
    uid: null,
    disabled: false,          /* table absente ou erreur bloquante            */
    server: {},               /* dernier état serveur connu { clé:{v,t} }     */
    serverStamp: null,        /* updated_at de la ligne au dernier pull       */
    dirty: new Set(),
    timer: null,
    pushing: false,
    gros: {},                 /* (26/09) colonne `gros` au dernier état connu { clé:{v,t,n,h,d,a} } */
    avecGros: GROS_ACTIF ? null : false,   /* (26/09) colonne `gros` suivie ? null = pas encore su */
    pourquoi: GROS_ACTIF ? "" : "désactivée (retour arrière)",   /* (26/09) sinon, pourquoi */
    lu: false,                /* (26/09) le compte a été lu dans cette session : sinon, jamais de poussée */
    encore: false,            /* (26/09) une poussée demandée pendant une autre : refaite après, plus perdue */
    essais: 0,
    nonVus: {},               /* (26/09) clés « dernier écrit gagne » appliquées ici SANS rechargement {clé: empreinte} : l'app garde l'ancienne en mémoire */
    nonVusIds: {},            /* (28/09) éléments de listes à id remplacés ici SANS rechargement {clé: {id: {a, p:[…]}}} (voir fusionIds) */
    conflits: [],             /* (28/09) conflits annoncés dans cette session (BPO_SYNC.status().conflits) */
    dataDouteuse: false,      /* (26/09) notre dernière écriture est partie sans `data` : un client ancien a pu l'écrire juste avant */
    lecture: null,            /* (26/09) lecture de démarrage en cours (uid) : pas de seconde lecture complète en parallèle */
    dits: {},                 /* (26/09) avertissements déjà donnés (une fois par session) */
    pasIci: {},               /* (28/12) clés du compte que ce navigateur n'a pas pu ranger { clé: 1 } (voir avisPlace) */
    ecartees: [],
    mesures: {}
  };
  window.__BPO_SYNC__ = S;
  resserre();
  if(!GROS_ACTIF) log("colonne `gros` désactivée (retour arrière) — clés de plus de " + MAX_VAL + " car. laissées de côté, jamais réécrites ici.");
  function uneFois(cle, m){ if(!S.dits[cle]){ S.dits[cle] = 1; warn(m); } }

  /* ---- interception des écritures locales (stamp + débonce du push) ---- */
  localStorage.setItem = function(k, v){
    RAW.set(k, v);
    if(k in KEYS){ const m = readMeta(); m[k] = now(); writeMeta(m); schedule(); }
  };
  localStorage.removeItem = function(k){
    RAW.remove(k);
    if(k in KEYS){ const m = readMeta(); m[k] = now(); writeMeta(m); schedule(); }
  };

  function schedule(){
    if(S.disabled || !S.uid) return;
    if(!S.lu && S.essais > 0 && S.essais <= RETRY_MAX) return;   /* (26/09) compte jamais lu : la relance espacée prévue suffit, pas une lecture complète par écriture locale */
    S.essais = 0;
    clearTimeout(S.timer);
    S.timer = setTimeout(() => { push(); }, PUSH_DELAY);
  }
  /* (26/09) poussée différée (compte illisible) ou sans réponse : nouvel essai
     dans 30 s, puis 60, 120, 240 s, dix fois au plus d'affilée ; une écriture
     locale relance (tout de suite si le compte a déjà été lu). */
  function relance(){
    if(S.disabled || !S.uid || ++S.essais > RETRY_MAX) return;
    clearTimeout(S.timer);
    S.timer = setTimeout(() => { push(); }, PUSH_RETRY * Math.pow(2, Math.min(S.essais - 1, 3)));
  }

  /* (26/09) BASE, propre au compte connecté : k = empreinte de la dernière
     version de chaque clé commune à cet appareil et au compte — dit, entre deux
     versions différentes, QUI a changé depuis (voir arbitre) ; e = empreintes
     des dernières versions ENVOYÉES d'ici ; l = délai de la lecture complète. */
  function lireBase(){
    let b = null;
    try{ b = JSON.parse(RAW.get(BASE_KEY)); }catch(e){}
    const ok = !!(b && typeof b === "object"), moi = ok && b.u === S.uid;
    return { u: S.uid, k: (moi && b.k) || {}, e: (moi && b.e) || {}, l: (ok && b.l) || 0, i: (moi && b.i) || {}, j: (moi && b.j) || {},
             a: (moi && b.a) || {},                /* (30/12) planches trop lourdes, version plus ancienne ici : déjà dit à l'écran { clé: 1 } */
             p: (moi && b.p) || {} };              /* (28/12) clés absentes d'ici faute de place { clé: 1, ou 2 une fois dit à l'écran } */
  }
  function ecrireBase(B){ try{ RAW.set(BASE_KEY, JSON.stringify(B)); }catch(e){} }
  /* ce que vaut une clé au compte, tel que cette session le connaît */
  function valeurCompte(k){
    const g = S.gros && S.gros[k], d = S.server && S.server[k];
    if(S.avecGros && g && grosEtat(g) === "ok") return g.v;
    return d ? d.v : null;
  }
  /* La base avance sur ce qui était commun AU MOMENT de la fusion (une retouche
     pendant l'envoi n'en fait pas partie) ET que le compte porte vraiment (pas une
     clé que `data`, trop lourd, n'a pas emportée) ; jamais sur une clé appliquée
     sans rechargement (l'app ne l'a pas vue). Vue complète du compte seulement. */
  function noteBase(m){
    if(S.avecGros !== true) return;
    const B = lireBase();
    for(const k in m.communs){
      if(m.trop[k] || S.nonVus[k] !== undefined) continue;
      if(empreinte(valeurCompte(k)) === m.communs[k]){
        B.k[k] = m.communs[k];
        /* (28/09) la même base, élément par élément (voir baseElems) */
        if(KEYS[k] === "ids"){ const bi = empreintesElems(m.merged[k].v); if(bi) B.i[k] = { h: m.communs[k], m: bi }; else delete B.i[k]; }
      }
    }
    ecrireBase(B);
  }
  /* Avant d'écrire : ce qui part d'ici. Si le compte porte ensuite une de ces
     versions (réponse perdue, délai fixe d'un shim, envoi lent arrivé en retard,
     retouche pendant l'envoi), c'est la nôtre : pas un conflit. */
  function noteEnvoi(m){
    if(S.avecGros !== true) return;
    const B = lireBase();
    let n = 0;
    for(const k in m.communs){
      if(m.trop[k] || S.nonVus[k] !== undefined) continue;
      const h = m.communs[k], l = Array.isArray(B.e[k]) ? B.e[k] : [];
      if(empreinte(valeurCompte(k)) !== h && l.indexOf(h) < 0){ B.e[k] = [h].concat(l).slice(0, 8); n++; }
      /* (28/09) élément par élément : les versions d'ici qui partent (quatre par élément), pour les
         ids encore présents — un envoi arrivé en retard n'est pas un changement du compte (fusionIds) */
      if(KEYS[k] === "ids"){
        const pe = empreintesElems(m.merged[k].v), pc = empreintesElems(valeurCompte(k)) || {};
        if(!pe) continue;
        const j0 = B.j[k] || {}, j1 = {};
        for(const id in pe){
          const l0 = Array.isArray(propre(j0, id)) ? j0[id] : [];
          const l1 = (propre(pc, id) !== pe[id] && l0.indexOf(pe[id]) < 0) ? [pe[id]].concat(l0).slice(0, 4) : l0;
          if(l1.length) j1[id] = l1;
          if(l1 !== l0) n++;
        }
        if(Object.keys(j1).length !== Object.keys(j0).length) n++;
        if(Object.keys(j1).length) B.j[k] = j1; else delete B.j[k];
      }
    }
    if(n) ecrireBase(B);
  }
  /* (28/09) Base élément par élément d'une liste à id : B.i, écrite avec B.k ; sinon (base
     d'avant le 28/09, ou réécrite par un onglet pas rechargé) celle que dit B.k quand un
     côté EST la dernière version commune ; le compte porte une version envoyée d'ici (B.e) :
     ses éléments sont les nôtres. Sinon inconnue (null) : tout écart est un conflit. */
  function baseElems(k, L, R, B){
    const hr = empreinte(R.v);
    if(Array.isArray(B.e[k]) && B.e[k].indexOf(hr) >= 0) return empreintesElems(R.v);
    const bk = B.k[k], bi = B.i[k];
    if(bk === undefined) return null;
    if(bi && bi.h === bk && bi.m && typeof bi.m === "object") return bi.m;
    if(bk === empreinte(L.v)) return empreintesElems(L.v);
    if(bk === hr) return empreintesElems(R.v);
    return null;
  }

  /* ---- lecture de l'état local des clés suivies ---- */
  function localMap(){
    const meta = readMeta(), out = {};
    for(const k in KEYS){
      const v = RAW.get(k);
      if(v === null && !meta[k]) continue;          /* jamais vue ici */
      out[k] = { v: v, t: meta[k] || null };        /* t null = jamais synchronisée */
    }
    return out;
  }

  /* (26/09) La valeur « du compte » d'une clé rangée dans `gros` : la grosse
     version, plus ce qu'un client ANCIEN a écrit depuis dans `data` (il n'y voit
     que la dernière version courte). g.d = empreinte de la version courte que la
     grosse a déjà intégrée : tant que `data` n'a pas bougé, il ne compte pas
     (sinon ses éléments supprimés reviendraient, pierres oubliées). */
  function fondGros(k, D, g, mk, conflits){
    const R = { v: g.v, t: g.t };
    if(!D || empreinte(D.v) === g.d) return R;
    if(KEYS[k] === "ids" && D.v !== null){
      /* (28/09) élément par élément (fusionIds) : la base est la version courte que la grosse avait
         intégrée (g.di, empreintes de ses éléments, posées par range) ; sans elle (grosse écrite par
         un module d'avant le 28/09), la grosse gagne chaque collision — la courte vient d'un appareil
         qui ne la voyait pas — et l'élément du client ancien part en copie de sauvetage, annoncé. */
      const di = (g.di && typeof g.di === "object") ? g.di : null;
      const f = fusionIds(k, D, R, { base: di, morts: mk, departage: di ? "date" : "compte",
                                     noms: { l: "la version d'un onglet pas rechargé (ancien module)", r: "la version du compte" } });
      if(f){
        if(!sauve(k, f.pertes, false)){
          uneFois("att " + k, "« " + k + " » écrite au compte par un client ancien, en conflit : copie de sauvetage impossible ici (place) — rien n'est intégré ni écrasé, clé en attente sur cet appareil.");
          return null;
        }
        for(const c of f.pertes) conflits.push(c);
        const dt = D.t ? Date.parse(D.t) : 0, gt = g.t ? Date.parse(g.t) : 0;
        return { v: f.v, t: (dt > gt) ? D.t : g.t };
      }
    }
    /* (26/09) copie refusée (place) : rien n'est intégré, la clé attend (null) */
    if(!rescue(k, D.v, "« " + k + " » écrite au compte par un client ancien après la grosse version (qui est gardée)")){
      uneFois("att " + k, "« " + k + " » écrite au compte par un client ancien : copie de sauvetage impossible ici (place) — rien n'est intégré ni écrasé, clé en attente sur cet appareil.");
      return null;
    }
    return R;
  }
  /* (26/09) Local L contre compte R quand une grosse valeur est en jeu : jamais
     d'écrasement à l'aveugle. Si un seul côté a changé depuis la BASE, il gagne
     (succession normale). Si les deux, ou base inconnue (première synchro avec
     ce code) : CONFLIT — la grosse version l'emporte sur une courte (la courte
     vient d'un appareil qui ne voyait pas la grosse), sinon la plus récente ; le
     perdant part D'ABORD en copie de sauvetage ; si ce navigateur la refuse,
     rien n'est écrasé (« attente »). g.a = empreintes des versions dont la
     grosse du compte descend : si NOTRE base n'y est pas, deux écritures se
     sont croisées pendant un envoi (la nôtre a été recouverte sans être vue)
     -> conflit aussi, jamais d'abandon muet. */
  function arbitre(k, L, R, B, D, g){
    const hl = empreinte(L.v), hr = empreinte(R.v), nv = S.nonVus[k];
    let b = B.k[k];
    /* reçue ici sans rechargement : le local vaut ce qu'on a appliqué, ou l'ancienne
       version que l'app avait en mémoire et vient de réécrire -> rien de neuf ici */
    if(nv !== undefined && (hl === nv || hl === b)) return "compte";
    if(b === undefined && D && empreinte(D.v) === hl) b = hl;   /* le local EST la version courte du compte */
    if(Array.isArray(B.e[k]) && B.e[k].indexOf(hr) >= 0) b = hr;   /* le compte porte une version envoyée D'ICI : pas un conflit */
    const lm = (b === undefined) || hl !== b, rm = (b === undefined) || hr !== b;
    if(lm && !rm) return "local";
    if(rm && !lm && (!g || (Array.isArray(g.a) ? g.a : []).indexOf(b) >= 0)) return "compte";
    const gl = estGros(L.v), gr = estGros(R.v);
    const lt = L.t ? Date.parse(L.t) : 0, rt = R.t ? Date.parse(R.t) : 0;
    const local = (gl !== gr) ? gl : (lt > rt);
    const perdant = local ? R : L;
    if(!rescue(k, perdant.v, "conflit sur « " + k + " » : " + (local ? "version du compte" : "version locale") + " (" + kcar(String(perdant.v).length) + ") non retenue")){
      warn("conflit sur « " + k + " » : copie de sauvetage impossible ici (place) — rien n'est écrasé, clé en attente sur cet appareil.");
      return "attente";
    }
    return local ? "local" : "compte";
  }
  /* (28/09) Copies de sauvetage des éléments écartés par fusionIds, sous « clé #id », AVANT
     que la fusion ne les remplace. toutL : la valeur locale entière vient d'être copiée (jamais
     synchronisée) — ses éléments y sont déjà. Rend false si ce navigateur refuse une copie
     (place) : l'appelant n'écrase alors rien. */
  function sauve(k, pertes, toutL){
    for(const p of pertes){
      if(toutL && p.cote === "l") continue;
      const quoi = (p.quoi === "suppr" ? "« " + p.nom + " » (" + k + ", " + p.id + ") supprimée d'un côté, modifiée de l'autre : "
                                       : "conflit sur « " + p.nom + " » (" + k + ", " + p.id + ") : ") + p.perdu + " non retenue";
      if(!rescue(k + " #" + p.id, p.s, quoi)) return false;
    }
    return true;
  }

  /* ---- fusion locale/serveur -> { merged, applied[], dirty[], trop{} } ---- */
  function merge(loc, srv, gros){
    const merged = {}, applied = [], dirty = [];
    const trop = {};   /* (26/09, AL : « Corriger la synchro ») clés tenues à l'écart ici : ni appliquées, ni poussées, ni filtrées */
    const conflits = [];   /* (28/09) éléments écartés (copie de sauvetage faite) : annoncés par fusion() */
    const G = S.avecGros ? (gros || {}) : {};
    const B = lireBase();
    const keys = new Set([...Object.keys(loc), ...Object.keys(srv), ...Object.keys(G)]);
    /* Les pierres tombales D'ABORD : l'union des listes doit connaître TOUTES les
       suppressions, celles d'ici comme celles d'une autre machine. */
    let morts = {};
    {
      const L = loc[TOMB_KEY], R = srv[TOMB_KEY];
      const u = mergeTomb(L ? L.v : null, R ? R.v : null);
      try{ morts = JSON.parse(u) || {}; }catch(e){ morts = {}; }
      if(L || R){
        merged[TOMB_KEY] = { v: u, t: now() };
        if(!R || u !== R.v) dirty.push(TOMB_KEY);
        if(!L || u !== L.v) applied.push(TOMB_KEY);
      }
      keys.delete(TOMB_KEY);
    }
    for(const k of keys){
      if(!(k in KEYS)) continue;                    /* le serveur peut porter des clés d'une version future */
      const L = loc[k];
      let R = srv[k], gk = false;
      if(G[k]){                                     /* (26/09) grosse version au compte */
        const etat = grosEtat(G[k]);
        if(etat === "inconnue"){
          warn("clé « " + k + " » : format inconnu dans `gros` (version plus récente du site ?) — laissée telle quelle, non synchronisée ici.");
          if(R) merged[k] = R;
          trop[k] = 1;
          continue;
        }
        let g = G[k];
        if(etat === "abimee"){
          /* (26/09) jamais appliquée, jamais retirée : seul l'appareil qui a la version
             annoncée (n, h), ou qui en descend (sa base), la répare ; les autres attendent */
          const h0 = (L && typeof L.v === "string") ? empreinte(L.v) : "";
          if(!h0 || (h0 !== g.h && B.k[k] !== g.h)){
            uneFois("abi " + k, "clé « " + k + " » : copie du compte abîmée (longueur ou empreinte) — ni appliquée ni retirée ; l'appareil qui a cette version la réparera.");
            if(R) merged[k] = R;
            trop[k] = 1;
            continue;
          }
          warn("clé « " + k + " » : copie du compte abîmée (longueur ou empreinte) — réparée depuis cet appareil.");
          g = { v: L.v, t: (h0 === g.h) ? g.t : (L.t || now()), d: g.d };
        }
        const F = fondGros(k, R, g, morts[k] || null, conflits);
        if(!F){ if(R) merged[k] = R; trop[k] = 1; continue; }
        R = F; gk = true;
      }
      if(!S.avecGros && L && (L.v !== null) && String(L.v).length > MAX_VAL){
        uneFois("lourd " + k, "clé « " + k + " » trop lourde (" + String(L.v).length + " car.) — non synchronisée" + (S.avecGros === false ? " (colonne `gros` : " + (S.pourquoi || "absente au compte") + ")." : "."));
        if(srv[k]) merged[k] = srv[k];
        trop[k] = 1;
        continue;
      }
      if(!R){ if(L){ merged[k] = { v: L.v, t: L.t || now() }; dirty.push(k); } continue; }
      if(!L){ merged[k] = R; applied.push(k); continue; }
      if(L.v === R.v){ merged[k] = { v: R.v, t: R.t }; continue; }
      /* (28/12) la version du compte n'a jamais tenu ici : ce que l'app a écrit sous ce nom (planche vierge) n'en
         descend pas. Il reste ici, sans partir ; s'il y a enfin la place, le compte revient et lui part en copie. */
      if(KEYS[k] === "lww" && B.p[k]){
        if(L.v === null || (placePour(k, R.v) && rescue(k, L.v))){ merged[k] = R; applied.push(k); }
        else { merged[k] = srv[k] || R; trop[k] = 1; }
        continue;
      }
      const lt = L.t ? Date.parse(L.t) : 0;
      const rt = R.t ? Date.parse(R.t) : 0;
      /* listes à id : UNION ; à id égal, fusion à trois voies élément par élément (28/09, fusionIds) —
         plus « le côté le plus récent gagne toutes les collisions » */
      if(KEYS[k] === "ids" && L.v !== null && R.v !== null){
        const nv = S.nonVusIds[k] || null;
        const f = fusionIds(k, L, R, { base: baseElems(k, L, R, B), envoyes: B.j[k] || null, morts: morts[k] || null, nv: nv,
                                       departage: "date", noms: { l: "la version d'ici", r: "la version du compte (autre appareil)" } });
        if(f){
          const u = f.v;
          const toutL = (u !== L.v && !L.t) ? rescue(k, L.v) : false;     /* jamais synchronisée -> sauvetage, comme avant */
          if(!sauve(k, f.pertes, toutL)){
            uneFois("att " + k, "conflit sur « " + k + " » : copie de sauvetage impossible ici (place) — rien n'est écrasé, clé en attente sur cet appareil.");
            merged[k] = srv[k] || R; trop[k] = 1;
            continue;
          }
          for(const c of f.pertes) conflits.push(c);
          if(nv) for(const id of f.gagnes) delete nv[id];                  /* l'app a gagné : le compte porte ce qu'elle montre */
          merged[k] = { v: u, t: now() };
          if(u !== R.v) dirty.push(k);
          if(u !== L.v) applied.push(k);
          continue;
        }
      }
      if(S.avecGros && (gk || estGros(L.v) || estGros(R.v))){   /* (26/09) une grosse valeur en jeu */
        const c = arbitre(k, L, R, B, srv[k], gk ? G[k] : null);
        if(c === "local"){ merged[k] = { v: L.v, t: L.t || now() }; dirty.push(k); delete S.nonVus[k]; }
        else if(c === "compte"){ merged[k] = R; applied.push(k); }
        else { merged[k] = srv[k] || R; trop[k] = 1; }
        continue;
      }
      /* (26/09) petite clé « dernier écrit gagne » reçue ici sans rechargement : l'app
         la réécrit depuis sa mémoire (l'ancienne) -> le compte gagne ; si elle y a
         retouché, c'est un conflit : la plus récente gagne comme avant, mais l'autre
         part D'ABORD en copie de sauvetage (sinon rien n'est écrasé). */
      const nv = (KEYS[k] === "lww") ? S.nonVus[k] : undefined;
      if(nv !== undefined){
        const hl = empreinte(L.v);
        if(hl === nv || hl === B.k[k]){ merged[k] = R; applied.push(k); continue; }
        const perdant = (lt > rt) ? R : L;
        if(!rescue(k, perdant.v, "conflit sur « " + k + " » (reçue ici sans rechargement, puis réécrite) : " + (lt > rt ? "version du compte" : "version locale") + " non retenue")){ merged[k] = R; trop[k] = 1; continue; }
      }
      if(rt >= lt){                                  /* le serveur gagne */
        if(!L.t && L.v !== null) rescue(k, L.v);     /* jamais synchronisée -> sauvetage */
        merged[k] = R; applied.push(k);
      } else {                                       /* le local gagne */
        merged[k] = { v: L.v, t: L.t }; dirty.push(k); delete S.nonVus[k];
      }
    }
    /* FILET — quelle que soit la branche empruntée (union, serveur gagne, local
       gagne, ou un seul côté présent), aucune liste ne doit ressortir avec un
       identifiant supprimé. Sans lui, un appareil qui découvre la liste du
       serveur ressusciterait les éléments effacés ailleurs, et plus rien ne les
       filtrerait ensuite puisque les deux côtés seraient devenus identiques. */
    for(const k in merged){
      if(KEYS[k] !== "ids" || trop[k]) continue;   /* (26/09) jamais le filet sur une clé écartée : il y écrivait la copie périmée du compte */
      const e = merged[k]; if(!e || e.v == null) continue;
      const mk = morts[k]; if(!mk || !Object.keys(mk).length) continue;
      const f = filtreMorts(e.v, mk);
      if(f !== null && f !== e.v){
        merged[k] = { v: f, t: now() };
        if(dirty.indexOf(k) < 0) dirty.push(k);
        if(applied.indexOf(k) < 0) applied.push(k);
      }
    }
    return { merged, applied, dirty, trop, conflits };
  }

  /* (26/09) Découpe le résultat de la fusion entre `data` — clés ≤ MAX_VAL, au
     format d'avant, ce que lisent les clients anciens — et `gros`. Une clé
     rangée dans `gros` laisse dans `data` sa dernière version courte, INTACTE.
     Rien de ce qu'on ne connaît pas n'est retiré (clés d'une version future). */
  function range(merged, trop){
    const srvD = S.server || {}, srvG = S.gros || {};
    const data = {}, gros = {};
    for(const k in srvD) if(!(k in KEYS)) data[k] = srvD[k];
    if(S.avecGros) for(const k in srvG) gros[k] = srvG[k];
    const sortent = [];   /* (26/09) clés qui quittent `gros` pour `data` */
    for(const k in merged){
      const e = merged[k], D = srvD[k];
      if(trop[k]){ if(D) data[k] = D; continue; }
      if(S.avecGros && k !== TOMB_KEY && estGros(e.v)){
        const d = D ? empreinte(D.v) : "", g0 = srvG[k], h = empreinte(e.v);
        const connu = grosEtat(g0) !== "inconnue", ok0 = grosEtat(g0) === "ok", a0 = (connu && Array.isArray(g0.a)) ? g0.a : [];
        /* a : lignée (LIGNEE dernières versions du compte dont celle-ci descend ; une
           entrée abîmée qu'on répare garde la sienne) */
        const a = !connu ? (D ? [d] : []) : (g0.h === h ? a0 : [g0.h].concat(a0).slice(0, LIGNEE));
        gros[k] = (ok0 && g0.v === e.v && g0.t === e.t && g0.d === d) ? g0
                : { v: e.v, t: e.t, n: e.v.length, h: h, d: d, a: a };
        /* (28/09) liste à id : di = empreintes des éléments de cette version courte, base de fondGros
           si un client ancien la réécrit (champ ignoré par les modules d'avant, qui le perdent) */
        if(gros[k] !== g0 && KEYS[k] === "ids" && D){ const di = empreintesElems(D.v); if(di) gros[k].di = di; }
        if(D) data[k] = D;
      } else {
        data[k] = e;
        if(gros[k]){ sortent.push(k); delete gros[k]; }
      }
    }
    /* garde des totaux : un upsert qui dépasse un CHECK est refusé EN ENTIER */
    let pg = S.avecGros ? poids(gros) : 0;
    if(pg > GROS_MAX){
      const neufs = Object.keys(gros).filter(k => gros[k] !== srvG[k] && typeof gros[k].v === "string")
                          .sort((a, b) => gros[b].v.length - gros[a].v.length);
      for(const k of neufs){
        if(pg <= GROS_MAX) break;
        warn("`gros` au-delà de " + GROS_MAX + " octets : « " + k + " » (" + kcar(gros[k].v.length) + ") n'est pas poussée, le compte garde sa version.");
        if(srvG[k]) gros[k] = srvG[k]; else delete gros[k];
        trop[k] = 1;
        pg = poids(gros);
      }
    }
    let pd = poids(data);
    /* (26/09) `data` trop lourd pour partir : une clé qui redescend sous le plafond
       ne quitte pas `gros` (sinon sa vieille version courte de `data` redeviendrait
       « la version du compte ») ; elle reste ici jusqu'à ce que `data` s'allège. */
    if(pd >= DATA_MAX && sortent.length){
      for(const k of sortent){
        gros[k] = srvG[k];
        if(srvD[k]) data[k] = srvD[k]; else delete data[k];
        trop[k] = 1;
        uneFois("sort " + k, "« " + k + " » allégée sous " + MAX_VAL + " car. mais `data` trop lourd (" + pd + " octets) — gardée ici, le compte garde sa grosse version ; alléger l'atelier.");
      }
      pd = poids(data);
    }
    return { data, gros, pd, pg,
             dataChange: !memeDoc(srvD, data),
             grosChange: !!S.avecGros && !memeDoc(srvG, gros) };
  }

  /* (28/12) Téléphone et tablette, au démarrage (l'app recharge ensuite) : les planches d'ici laissent leur place à la
     clé k, si le compte les a — mêmes octets, ou version du compte déjà retenue par la fusion — et si cela suffit. */
  function cede(k, v, merged, applied, meta){
    const ici = RAW.get(PLANCHES), p = merged[PLANCHES], cpt = valeurCompte(PLANCHES);
    if(!TEL || ici === null || cpt === null) return false;
    if(ici !== cpt && !(applied.indexOf(PLANCHES) >= 0 && p && p.v === cpt)) return false;
    if(!placePour(k, v, MARGE_MIN, PLANCHES)) return false;
    RAW.remove(PLANCHES); delete meta[PLANCHES];
    absente(PLANCHES);
    warn("planches retirées de cet appareil pour laisser la place à « " + k + " » — elles restent au compte.");
    return true;
  }
  /* (28/12) la version du compte n'est pas ici : on oublie la base, sinon une planche vierge passerait pour une retouche */
  function absente(k){
    S.pasIci[k] = 1;
    if(RAW.get(k) !== null) return;                /* une version plus ancienne est ici : la base la suit, comme avant */
    const B = lireBase();
    delete B.k[k]; delete B.e[k];
    B.p[k] = B.p[k] || 1;
    ecrireBase(B);
  }
  function applyLocally(merged, applied, enPoussee){
    const meta = readMeta(), ok = [];
    /* (28/12) gabarits, scènes, configurations d'abord ; les planches en dernier */
    const rang = k => { const i = D_ABORD.indexOf(k); return i >= 0 ? i : (k === PLANCHES ? 99 : 50); };
    for(const k of applied.slice().sort((a, b) => rang(a) - rang(b))){
      const e = merged[k], dabord = D_ABORD.indexOf(k) >= 0;
      /* (26/09) place refusée par ce navigateur (quota) : la clé reste au compte,
         pas ici — sans ce garde l'exception arrêtait TOUTE la synchro de l'appareil.
         Une grosse valeur n'entre que si l'app garde ensuite MARGE_LOCALE de place. */
      if(dabord){ if(e.v !== null && !enPoussee && !placePour(k, e.v, MARGE_MIN)) cede(k, e.v, merged, applied, meta); }
      else if(e.v !== null && (estGros(e.v) || k === PLANCHES) && !placePour(k, e.v)){
        uneFois("place " + k, "clé « " + k + " » : place insuffisante dans ce navigateur (" + kcar(e.v.length) + ", il faut laisser " + kcar(MARGE) + " à l'app) — gardée au compte, pas ici.");
        absente(k);
        continue;
      }
      try{ if(e.v === null) RAW.remove(k); else RAW.set(k, e.v); }
      catch(err){ warn("clé « " + k + " » : place insuffisante dans ce navigateur (" + String(e.v).length + " car.) — gardée au compte, pas ici."); absente(k); continue; }
      if(S.pasIci[k] || lireBase().p[k] || lireBase().a[k]){ delete S.pasIci[k]; const B = lireBase(); delete B.p[k]; delete B.a[k]; ecrireBase(B); }
      meta[k] = e.t || now();
      ok.push(k);
    }
    writeMeta(meta);
    return ok;
  }

  /* (26/09) fusion + découpage + application locale : tout ce qu'une poussée envoie.
     enPoussee : appliquée SANS rechargement (poussée, ou lecture de démarrage après
     un rechargement déjà fait) — l'app ne voit pas ce qui arrive. */
  function fusion(enPoussee){
    const loc = localMap();
    const m = merge(loc, S.server, S.gros);
    const r = range(m.merged, m.trop);
    m.appliedOk = m.applied.length ? applyLocally(m.merged, m.applied, enPoussee) : [];
    m.data = r.data; m.gros = r.gros; m.pd = r.pd; m.pg = r.pg;
    m.dataChange = r.dataChange; m.grosChange = r.grosChange;
    /* versions communes à cet appareil et au compte À CET INSTANT (voir noteBase) */
    m.communs = {};
    for(const k in m.merged){
      if(m.trop[k] || !(k in KEYS) || k === TOMB_KEY) continue;
      const e = m.merged[k], v = RAW.get(k);
      if(v === e.v || (v === null && e.v === null)) m.communs[k] = empreinte(e.v);
    }
    /* clé « dernier écrit gagne » reçue sans rechargement : l'app garde l'ancienne en
       mémoire (planches, cartouche) et la réécrira ; on retient ce qu'on a appliqué */
    if(enPoussee) for(const k of m.appliedOk){
      if(KEYS[k] === "lww") S.nonVus[k] = empreinte(m.merged[k].v);
      else if(KEYS[k] === "ids" && loc[k]) nonVuesIds(k, loc[k].v, m.merged[k].v);   /* (28/09) */
    }
    S.ecartees = Object.keys(m.trop);
    if(m.conflits.length) annonce(m.conflits);
    return m;
  }
  /* (28/09) liste à id appliquée sans rechargement : chaque élément qu'elle remplace ici peut
     rester dans la mémoire de l'app (config ou scène ouverte) et être réécrit ; on retient la
     version appliquée (a) et celles remplacées (p) — voir fusionIds */
  function nonVuesIds(k, avant, apres){
    const pa = empreintesElems(avant), pb = empreintesElems(apres);
    if(!pa || !pb) return;
    const t = S.nonVusIds[k] = S.nonVusIds[k] || {};
    for(const id in pb){
      const p = propre(pa, id);
      if(p === undefined || p === pb[id]) continue;
      const e = propre(t, id), l = (e && Array.isArray(e.p)) ? e.p : [];
      t[id] = { a: pb[id], p: (l.indexOf(p) < 0 ? l.concat([p]) : l).slice(-4) };
    }
  }
  /* (30/12) les deux avis sur téléphone (html.tel, bpo-mobile.js) : au-dessus de la barre du bas et de l'œil, à droite des boutons
     ronds ; --pile : hauteur de l'avis de conflit, sous celui de la place */
  function styleTel(){
    if(document.getElementById("bpo-sync-tel")) return;
    const st = document.createElement("style"), q = ":is(#bpo-sync-avis,#bpo-sync-place)"; st.id = "bpo-sync-tel";
    st.textContent = "html.tel " + q + "{left:60px!important;margin-left:auto;bottom:calc(var(--ong,0px) + var(--occ,0px) + 26px + var(--pile,0px))!important}" +
      "html.tel.dem " + q + "{bottom:calc(var(--ong,0px) + var(--occ,0px) + 66px + var(--pile,0px))!important}html.tel #bpo-sync-avis{max-height:38vh!important}" +
      "@media(orientation:landscape){html.tel " + q + "{left:auto!important;max-width:min(440px,calc(100vw - 140px))!important;bottom:calc(92px + var(--pile,0px))!important}html.tel.dem " + q + "{bottom:calc(124px + var(--pile,0px))!important}}";
    (document.head || document.documentElement).appendChild(st);
  }
  /* (28/09) CONFLIT ANNONCÉ À L'ÉCRAN — une copie de sauvetage ne sert que si l'on sait qu'elle
     existe : bandeau en bas de page (fenêtre SketchUp comprise) jusqu'à ce qu'on le ferme,
     évènement « bpo-sync-conflit » pour l'app, BPO_SYNC.status().conflits. Une fois par
     conflit (clé, élément, version écartée). Aucune alerte modale. */
  function annonce(liste){
    const neufs = liste.filter(c => { const d = "cf " + c.cle + " " + c.id + " " + c.h; if(S.dits[d]) return false; S.dits[d] = 1; return true; });
    if(!neufs.length) return;
    const quoi = { BPO_CONFIGS_v1: ["Config", "e"], BPO_SCENES_v1: ["Scène", "e"], BPO_TEMPLATES_v1: ["Gabarit", ""], BPO_DECORS_v1: ["Décor", ""] };
    const lignes = neufs.map(c => { const q = quoi[c.cle] || [c.cle, ""], e = q[1];
      return q[0] + " « " + c.nom + " » : " +
        (c.quoi === "suppr" ? "supprimé" + e + " d'un côté, modifié" + e + " de l'autre — la suppression est gardée ; "
                            : "modifié" + e + " des deux côtés — " + c.garde + " est gardée ; ") + c.perdu + " est en copie de sauvetage."; });
    S.conflits = S.conflits.concat(neufs.map(c => ({ cle: c.cle, id: c.id, nom: c.nom, quoi: c.quoi, perdu: c.perdu, t: now() }))).slice(-50);
    warn("CONFLIT — " + lignes.join(" | "));
    try{ window.dispatchEvent(new CustomEvent("bpo-sync-conflit", { detail: { lignes: lignes.slice(), conflits: S.conflits.slice(-neufs.length) } })); }catch(e){}
    const montre = () => {
      try{
        let el = document.getElementById("bpo-sync-avis"), l = document.getElementById("bpo-sync-avis-l");
        if(!el || !l){
          styleTel();
          el = document.createElement("div"); el.id = "bpo-sync-avis"; el.setAttribute("role", "alert");
          el.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:2147483000;max-width:440px;max-height:60vh;overflow:auto;box-sizing:border-box;" +
            "font:12px/1.4 system-ui,sans-serif;color:#f4e7d0;background:rgba(30,23,14,.97);border:1px solid #d08a2c;border-radius:10px;padding:10px 30px 10px 12px;box-shadow:0 6px 22px rgba(0,0,0,.5);";
          const x = document.createElement("button"); x.textContent = "×"; x.title = "Fermer";
          x.style.cssText = "position:absolute;top:3px;right:6px;border:0;background:none;color:#f4e7d0;font:18px/1 system-ui,sans-serif;cursor:pointer;padding:2px 4px;";
          x.onclick = () => { if(el.parentNode) el.parentNode.removeChild(el); };
          const t = document.createElement("div"); t.textContent = "Synchro de l'atelier : conflit"; t.style.cssText = "font-weight:700;margin-bottom:4px;color:#ffb44d;";
          l = document.createElement("div"); l.id = "bpo-sync-avis-l";
          const p = document.createElement("div"); p.style.cssText = "margin-top:6px;opacity:.75;font-size:11px;";
          p.textContent = "Copies de sauvetage sur CET appareil : Préférences (⚙) › Sauvegarde des données › ⬇ Exporter les contient.";
          el.appendChild(x); el.appendChild(t); el.appendChild(l); el.appendChild(p);
          (document.body || document.documentElement).appendChild(el);
        }
        for(const s of lignes){ const d = document.createElement("div"); d.style.cssText = "margin:3px 0;"; d.textContent = s; l.appendChild(d); }
      }catch(e){}
    };
    try{ if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", montre); else montre(); }catch(e){}
  }
  /* (28/12) CE QUI N'A PAS TENU ICI, DIT À L'ÉCRAN — jamais juste avant un rechargement. Scènes, configurations,
     gabarits : à chaque ouverture tant que cela dure ; le reste : une fois par appareil. */
  function avisPlace(){
    const B = lireBase(), lignes = [];
    let n = 0;
    for(const k in S.pasIci){
      if(S.dits["avis " + k]) continue;
      S.dits["avis " + k] = 1;
      if(k === PLANCHES){
        if(B.p[k] === 2 || B.a[k]) continue;
        if(B.p[k]) B.p[k] = 2; else B.a[k] = 1;    /* (30/12) sans ce repère, l'avis revenait à chaque ouverture */
        n++;
        lignes.push("Les planches sont trop lourdes pour cet appareil : elles restent sur le compte, à ouvrir sur l'ordinateur. Une planche créée ici ne quittera pas cet appareil.");
      } else if(D_ABORD.indexOf(k) >= 0){
        lignes.push(({ BPO_SCENES_v1: "Les scènes", BPO_CONFIGS_v1: "Les configurations" }[k] || "Les gabarits") +
                    " du compte ne tiennent pas dans ce navigateur : cet appareil n'en montre pas la dernière version. Rien n'est perdu, elles restent sur le compte.");
      }
    }
    if(n) ecrireBase(B);
    if(!lignes.length) return;
    const montre = () => {
      try{
        const autre = document.getElementById("bpo-sync-avis"), el = document.createElement("div"), x = document.createElement("button"), t = document.createElement("div");
        el.id = "bpo-sync-place"; el.setAttribute("role", "status");
        styleTel();
        const pile = autre ? (autre.offsetHeight || 0) + 8 : 0;
        el.style.cssText = "--pile:" + pile + "px;position:fixed;right:12px;bottom:" + (12 + pile) + "px;z-index:2147483000;max-width:min(440px,calc(100vw - 24px));box-sizing:border-box;" +
          "font:13px/1.45 system-ui,sans-serif;color:#f4e7d0;background:rgba(30,23,14,.97);border:1px solid #d08a2c;border-radius:10px;padding:10px 46px 10px 12px;box-shadow:0 6px 22px rgba(0,0,0,.5);";
        x.textContent = "×"; x.title = "Fermer"; x.setAttribute("aria-label", "Fermer");
        x.style.cssText = "position:absolute;top:0;right:0;width:44px;height:44px;border:0;background:none;color:#f4e7d0;font:22px/1 system-ui,sans-serif;cursor:pointer;";
        x.onclick = () => { if(el.parentNode) el.parentNode.removeChild(el); };
        t.textContent = "Place insuffisante sur cet appareil"; t.style.cssText = "font-weight:700;margin-bottom:4px;color:#ffb44d;";
        el.appendChild(x); el.appendChild(t);
        for(const s of lignes){ const d = document.createElement("div"); d.style.cssText = "margin:3px 0;"; d.textContent = s; el.appendChild(d); }
        (document.body || document.documentElement).appendChild(el);
      }catch(e){}
    };
    try{ if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", montre); else montre(); }catch(e){}
  }
  /* (26/09) appliqué sans rechargement : on le dit, et un évènement permet à l'app
     de relire (plotLoad, cartLoad…) le jour où elle l'écoutera */
  function signale(cles){
    cles = cles.filter(k => k !== TOMB_KEY);
    if(!cles.length) return;
    warn("atelier du compte appliqué sans rechargement (" + cles.join(", ") + ") — recharger la page pour le voir.");
    try{ window.dispatchEvent(new CustomEvent("bpo-sync-applique", { detail: { cles: cles.slice() } })); }catch(e){}
  }

  /* (26/09) une lecture bornée ; au délai, supabase-js ANNULE la requête (les octets
     cessent de descendre) ; les shims figés (SketchUp, ?es5) ont leur délai de 8 s. */
  function borne(q, ms){
    let ac = null;
    try{ if(typeof AbortController === "function" && typeof q.abortSignal === "function"){ ac = new AbortController(); q = q.abortSignal(ac.signal); } }catch(e){ ac = null; }
    return withTimeout(q.maybeSingle(), ms).then(r => { if(r && r.__timeout && ac){ try{ ac.abort(); }catch(e){} } return r; });
  }
  /* (26/09) délai d'une lecture : 8 s + 1 s par 64 Ko attendus (d'après l'atelier
     local : ~0,5 Mbit/s), allongé après un échec (l) ; le code d'avant donnait 8 s. */
  function delaiLecture(complet){
    let n = 0;
    for(const k in KEYS){ const v = RAW.get(k); if(v && (complet || v.length <= MAX_VAL)) n += v.length; }
    const d = 8000 + Math.floor(n / 65536) * 1000;
    return complet ? Math.max(d, lireBase().l || 0) : d;
  }
  /* (26/09) lecture de la ligne. Sans la colonne `gros` (SQL pas encore passé) : on
     le dit une fois et on relit comme avant. Première lecture complète de la session
     sans réponse ou coupée (lien lent, délai fixe des shims) : relue SANS `gros`, les
     grosses clés restent de côté pour la session, les petites se synchronisent
     comme avant ; le délai de la lecture complète est allongé pour la prochaine fois. */
  async function lireLigne(){
    const uid = S.uid, complet = S.avecGros !== false;
    const lis = (cols, ms) => borne(sb.from("workspaces").select(cols).eq("id", uid), ms);
    const r = await lis(complet ? "data," + GROS_COL + ",updated_at" : "data,updated_at", delaiLecture(complet));
    if(!complet || S.uid !== uid) return r;
    if(!r.__timeout && r.error && sansColonneGros(r.error)){
      S.avecGros = false; S.pourquoi = "absente au compte";
      log("colonne `gros` absente au compte — les clés de plus de " + MAX_VAL + " car. restent écartées (exécuter supabase/2026-09-26-workspaces-gros.sql).");
      return lis("data,updated_at", delaiLecture(false));
    }
    if(r.__timeout || (r.error && !refusDefinitif(r.error))){
      const B = lireBase(); B.l = Math.min(Math.max(B.l || 0, delaiLecture(true)) * 2, 120000); ecrireBase(B);
      if(S.avecGros !== null) return r;
      const r2 = await lis("data,updated_at", delaiLecture(false));
      if(S.uid === uid && !r2.__timeout && !r2.error){
        S.avecGros = false; S.pourquoi = "lecture complète trop lente, pour cette session";
        warn("lecture complète du compte sans réponse ou coupée — clés de plus de " + MAX_VAL + " car. laissées de côté pour cette session (les autres se synchronisent) ; nouvel essai à la prochaine ouverture.");
      }
      return r2;
    }
    if(!r.error && S.avecGros === null) S.avecGros = true;
    return r;
  }
  function adopte(row){
    S.server = (row && row.data) || {};
    S.gros = (row && row[GROS_COL]) || {};
    S.serverStamp = row ? row.updated_at : null;
    S.lu = true;
    S.dataDouteuse = false;
  }
  function grossesAuCompte(){
    const l = Object.keys(S.gros || {}).map(k => k + " " + kcar((S.gros[k] && S.gros[k].n) || 0));
    return l.length ? ", grosses : " + l.join(", ") : "";
  }

  /* ---- tirer + fusionner (+ pousser si besoin, + recharger si le local a changé) ---- */
  async function pull(){
    if(S.disabled) return;
    const uid = S.uid;                               /* (26/09) changement de compte pendant la lecture : celle du nouveau est partie */
    let row = null;
    const t0 = Date.now();
    S.lecture = uid;
    const place = withTimeout(rangeSauvetage(), 5000);   /* (30/12) les copies de sauvetage libèrent leur place AVANT la fusion */
    try{
      const r = await lireLigne();
      await place;
      if(S.uid !== uid) return;
      if(r.__timeout){ warn("lecture du compte sans réponse — rien ne part tant qu'il n'est pas lu ; nouvel essai à la prochaine modification (puis espacé)."); return; }
      if(r.error){
        const msg = (r.error.message || "") + " " + (r.error.code || "");
        if(/PGRST205|42P01|Could not find the table/i.test(msg)){
          S.disabled = true;
          log("table `workspaces` absente — synchronisation inactive (exécuter supabase/2026-08-06-workspaces-sync.sql).");
          return;
        }
        warn("lecture impossible (" + msg.trim() + ") — rien ne part tant que le compte n'est pas lu ; nouvel essai à la prochaine modification.");
        return;
      }
      row = r.data;
    }catch(e){ warn("réseau indisponible — rien ne part tant que le compte n'est pas lu ; nouvel essai à la prochaine modification."); return; }
    finally{ if(S.lecture === uid) S.lecture = null; }

    adopte(row);
    S.mesures.lecture = { ms: Date.now() - t0, octets: poids(S.server) + poids(S.gros) };
    /* (26/09) rechargement déjà fait dans cet onglet : ce qui arrive maintenant ne
       sera pas vu par l'app (voir fusion) */
    let boot = null; try{ boot = sessionStorage.getItem(BOOT_FLAG); }catch(e){}
    const m = fusion(!!boot);
    const applied = m.appliedOk;
    for(const k of m.dirty) S.dirty.add(k);
    if(S.dirty.size || m.dataChange || m.grosChange) await push(m);
    else noteBase(m);
    if(S.uid !== uid) return;

    if(applied.length){
      /* l'app a déjà construit son UI sur l'ancien local : un rechargement
         (UNE fois — garde sessionStorage) fait apparaître l'atelier du compte. */
      if(boot){ signale(applied); }
      else{
        try{ sessionStorage.setItem(BOOT_FLAG, "1"); }catch(e){}
        /* (28/09) le bandeau d'un conflit tranché ici disparaîtrait avec la page : réannoncé après */
        if(m.conflits.length) try{ sessionStorage.setItem(AVIS_KEY, JSON.stringify(m.conflits.slice(-20).map(c => Object.assign({}, c, { s: "" })))); }catch(e){}
        log("atelier du compte appliqué (" + applied.join(", ") + ") — rechargement.");
        location.reload();
        return;
      }
    } else {
      try{ sessionStorage.removeItem(BOOT_FLAG); }catch(e){}
    }
    avisPlace();
    log("prêt (" + Object.keys(S.server).length + " clé(s) au compte" + grossesAuCompte() + " ; lu " + Math.round(S.mesures.lecture.octets / 1024) + " Ko en " + S.mesures.lecture.ms + " ms).");
  }

  /* ---- pousser (upsert de l'atelier fusionné entier) ---- */
  async function push(pre){
    if(S.disabled || !S.uid) return;
    if(S.pushing){ S.encore = true; return; }        /* (26/09) plus perdue : refaite à la fin de celle en cours */
    if(!pre && !S.lu && S.lecture === S.uid){ relance(); return; }   /* (26/09) la lecture de démarrage court encore (lien lent) : elle fusionnera ce qui est écrit d'ici là */
    S.pushing = true;
    const uid = S.uid;                               /* (26/09) le compte de CETTE poussée : s'il change en route, elle est abandonnée */
    try{
      /* un autre appareil a-t-il écrit depuis notre dernier pull ? -> re-fusion */
      let m = pre;
      if(!m){
        /* (26/09, AL : « Corriger la synchro ») l'horodatage seul d'abord : le
           document entier ne descend que s'il a changé. Et JAMAIS de poussée sur
           un état du compte périmé ou jamais lu : elle écraserait ce qu'un autre
           appareil vient d'écrire (ou toute la ligne, par le seul état local). */
        let frais = false;
        try{
          const r0 = await withTimeout(sb.from("workspaces").select("updated_at").eq("id", uid).maybeSingle(), 4000);
          if(S.uid !== uid) return;
          if(!r0.__timeout && !r0.error){
            let complet = true;
            if(!r0.data){ if(!S.lu || S.serverStamp !== null) adopte(null); frais = true; complet = false; }
            else if(S.lu && r0.data.updated_at === S.serverStamp){
              complet = false;
              if(!S.dataDouteuse) frais = true;
              else{
                /* notre dernière écriture est partie sans `data` : un client ancien a pu
                   l'écrire juste avant, et l'horodatage rendu couvre la sienne -> on relit `data` */
                const r1 = await borne(sb.from("workspaces").select("data,updated_at").eq("id", uid), delaiLecture(false));
                if(S.uid !== uid) return;
                if(!r1.__timeout && !r1.error && r1.data && r1.data.updated_at === S.serverStamp){ S.server = r1.data.data || {}; S.dataDouteuse = false; frais = true; }
                else if(!r1.__timeout && !r1.error) complet = true;     /* écrit entre-temps : lecture complète */
              }
            }
            if(complet){
              const r = await lireLigne();
              if(S.uid !== uid) return;
              if(!r.__timeout && !r.error && r.data && ("data" in r.data)){ adopte(r.data); frais = true; }
            }
          }
        }catch(e){}
        if(!frais){
          warn((S.lu ? "compte illisible juste avant l'écriture" : "compte pas encore lu") + " — poussée différée, rien n'est écrasé ; nouvel essai espacé (30 s, 60 s…) ou à la prochaine modification.");
          relance();
          return;
        }
        m = fusion(true);
        signale(m.appliedOk);
        avisPlace();
      }
      const envoiData = m.dataChange && m.pd < DATA_MAX, envoiGros = m.grosChange;
      if(m.dataChange && !envoiData) uneFois("data lourd", "`data` trop lourd pour le compte (" + m.pd + " octets, CHECK 4 194 304) — petites clés non poussées ; alléger l'atelier (vignettes, planches).");
      if(!envoiData && !envoiGros){
        if(!m.dataChange) S.dirty.clear();
        noteBase(m);
        S.essais = 0;
        return;
      }
      const rec = { id: uid };
      if(envoiData) rec.data = m.data;
      if(envoiGros) rec[GROS_COL] = m.gros;
      const taille = (envoiData ? m.pd : 0) + (envoiGros ? m.pg : 0);
      noteEnvoi(m);
      const t0 = Date.now();
      const r2 = await withTimeout(sb.from("workspaces")
        .upsert(rec, { onConflict: "id" })
        .select("updated_at").maybeSingle(), 8000 + Math.floor(taille / 131072) * 1000);
      if(S.uid !== uid) return;
      if(r2 && r2.__timeout){ warn("écriture sans réponse (" + Math.round(taille / 1024) + " Ko) — nouvel essai dans 30 s ou à la prochaine modification ; si elle est passée, la relecture le verra."); relance(); }
      else if(r2 && r2.error){
        const msg = ((r2.error.message || "") + " " + (r2.error.code || "")).trim();
        if(!refusDefinitif(r2.error)){
          /* (26/09) délai fixe des shims, coupure : l'écriture a pu passer — pas de repli */
          warn("écriture sans réponse ou coupée (" + msg + ") — nouvel essai dans 30 s ou à la prochaine modification ; si elle est passée, la relecture le verra.");
          relance();
        }
        else if(envoiGros){
          /* (26/09) refus du serveur (CHECK, requête) : repli sur le fonctionnement
             d'avant pour la session, les petites clés continuent. */
          S.avecGros = false; S.pourquoi = "écriture refusée par le serveur, pour cette session";
          warn("écriture de la colonne `gros` refusée par le serveur (" + msg + ") — clés de plus de " + MAX_VAL + " car. laissées de côté pour cette session, les autres continuent.");
          relance();
        }
        else warn("écriture impossible (" + msg + ") — nouvel essai à la prochaine modification.");
      }
      else{
        if(envoiData) S.server = m.data;
        if(envoiGros) S.gros = m.gros;
        if(r2 && r2.data) S.serverStamp = r2.data.updated_at;
        S.dataDouteuse = !envoiData;                 /* (26/09) voir plus haut */
        if(envoiData || !m.dataChange) S.dirty.clear();
        S.essais = 0;
        noteBase(m);
        S.mesures.poussee = { ms: Date.now() - t0, octets: taille, data: envoiData, gros: envoiGros };
        log("atelier poussé au compte (" + Object.keys(m.merged).length + " clé(s)" + (envoiGros ? grossesAuCompte() : "") +
            " ; " + Math.round(taille / 1024) + " Ko en " + S.mesures.poussee.ms + " ms).");
      }
    } finally {
      S.pushing = false;
      if(S.encore){ S.encore = false; schedule(); }
    }
  }

  /* ---- vidage best-effort quand la page part en arrière-plan ---- */
  function flushOnHide(){
    if(S.disabled || !S.uid || !S.dirty.size) return;
    clearTimeout(S.timer);
    push();                                          /* fetch keepalive géré par supabase-js/navigateur */
  }
  document.addEventListener("visibilitychange", () => { if(document.visibilityState === "hidden") flushOnHide(); });
  window.addEventListener("pagehide", flushOnHide);

  /* (28/09) conflits annoncés juste avant le rechargement de démarrage : réannoncés ici */
  try{
    const av = JSON.parse(sessionStorage.getItem(AVIS_KEY) || "null");
    sessionStorage.removeItem(AVIS_KEY);
    if(Array.isArray(av) && av.length) annonce(av);
  }catch(e){}

  /* (02/01/2027, revue de code) L'atelier local n'était rattaché à aucun compte : A se déconnectait, B (ou la session
     d'essai ouverte ensuite) se connectait sur le même navigateur, et la fusion versait l'atelier de A dans le compte
     de B. On note donc à qui est l'atelier. Un AUTRE utilisateur après un compte réel : l'atelier local part en copie de
     sauvetage (« clé #compte-xxxxxxxx »), puis la page est rechargée sur un atelier vide que le compte remplit. Après une
     session d'essai anonyme, rien ne change : son travail entre dans le compte qui se connecte, comme avant. Sans note
     (navigateur d'avant ce correctif), l'atelier est adopté par la session en cours. Copie refusée faute de place : rien
     n'est retiré et la synchronisation s'arrête pour cette session. Rend false si le tirage ne doit pas partir. */
  function rattache(user){
    const uid = user.id, anon = !!user.is_anonymous;
    let p = null; try{ p = JSON.parse(RAW.get(PROPRIO_KEY)); }catch(e){}
    const autre = !!(p && typeof p === "object" && p.u && p.u !== uid && !p.a);
    if(autre){
      const nom = " #compte-" + String(p.u).slice(0, 8);
      for(const k in KEYS){
        const v = RAW.get(k);
        if(v !== null && !rescue(k + nom, v, "atelier d'un autre compte (« " + k + " ») mis de côté")){
          S.disabled = true;
          warn("atelier d'un autre compte sur ce navigateur, et pas la place de le mettre de côté — synchronisation arrêtée pour cette session.");
          return false;
        }
      }
      for(const k in KEYS) RAW.remove(k);
      RAW.remove(META_KEY); RAW.remove(BASE_KEY);
    }
    try{ RAW.set(PROPRIO_KEY, JSON.stringify({ u: uid, a: anon })); }catch(e){}
    if(autre){ log("atelier d'un autre compte mis en copie de sauvetage — rechargement."); location.reload(); return false; }
    return true;
  }

  /* ---- démarrage + suivi de session (conversion anonyme, changement de compte) ---- */
  (async () => {
    try{
      const { data:{ session } } = await sb.auth.getSession();
      if(!session){ log("pas de session — synchronisation en attente."); return; }
      S.uid = session.user.id;
      if(!rattache(session.user)) return;
      await pull();
    }catch(e){ warn("démarrage impossible (" + (e && e.message) + ")."); }
  })();
  sb.auth.onAuthStateChange((_e, s) => {
    const uid = s && s.user ? s.user.id : null;
    if(uid && uid !== S.uid){ S.uid = uid; S.dirty.clear(); S.lu = false; S.server = {}; S.gros = {}; S.serverStamp = null; S.dataDouteuse = false; S.essais = 0; if(rattache(s.user)) pull(); }
  });

  /* diagnostic console : BPO_SYNC.pull() / .flush() / .status() */
  window.BPO_SYNC = {
    pull: () => pull(),
    flush: () => push(),
    sauvetages: sauvetages,
    status: () => ({ uid: S.uid, disabled: S.disabled, dirty: [...S.dirty], serveur: Object.keys(S.server), ecartees: S.ecartees || [], pasIci: Object.keys(Object.assign({}, lireBase().p, S.pasIci)),
                     gros: (S.avecGros === null) ? "?" : (S.avecGros ? Object.keys(S.gros).map(k => k + " " + ((S.gros[k] && S.gros[k].n) || "?")) : ("colonne `gros` : " + (S.pourquoi || "absente au compte"))),
                     aRecharger: Object.keys(S.nonVus).concat(Object.keys(S.nonVusIds).filter(k => Object.keys(S.nonVusIds[k]).length)),
                     conflits: S.conflits.map(c => c.cle + " #" + c.id + " « " + c.nom + " » (" + c.quoi + ", " + c.t + ")"),
                     sauvetage: (RAW.get(RESCUE_KEY) || "").length, mesures: S.mesures })
  };
  return S;
}
