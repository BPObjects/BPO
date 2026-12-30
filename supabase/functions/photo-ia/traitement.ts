/* traitement.ts — logique de la fonction « photo-ia », sans rien de Deno : testée sous Node (dossier de travail, hors dépôt).
 * Un rendu BPO entre, une version photo sort. Ordre : méthode, origine, clé, session, corps, place réservée en base, appel payant. */

export const ORIGINES: readonly string[] = ["https://bpo.archi", "https://www.bpo.archi"];
export const FORMATS: readonly string[] = ["1:1", "3:2", "2:3", "4:3", "3:4", "5:4", "4:5", "16:9", "9:16", "21:9"];
/** Taille du corps, en octets : l'image en base64 et les réglages. */
export const CORPS_MAX = 12_000_000;

export type Demande = { mime: string; b64: string; format: string; mode: string; lumiere: string; gens: boolean };
export type Place = { ok: boolean; id?: string; reste?: number; motif?: string };
export type ReponseModele = { statut: number; image?: { mime: string; b64: string } };
export type Deps = {
  cle: boolean;
  utilisateur: (jeton: string) => Promise<{ id: string } | null>;
  /** Réserve une place (compte admis, plafonds) en une seule transaction ; écrit la ligne avant l'appel payant. */
  reserver: (uid: string) => Promise<Place>;
  /** statut : ok | vide | erreur (comptés) ; non_facture (la place est rendue). */
  noter: (id: string, statut: string, secondes: number) => Promise<void>;
  modele: (d: Demande, consigne: string) => Promise<ReponseModele>;
  journal: (texte: string) => void;
};

const LUMIERES: Record<string, string> = {
  telle: "Keep the time of day, sun direction and shadow positions of image 1, with natural photographic light.",
  soir: "Warm late-afternoon light, soft long shadows, clear natural sky.",
  crepuscule: "Dusk, just after sunset: deep blue sky, interior lights on behind the existing glass, soft ambient light.",
  couvert: "Bright overcast sky, soft diffuse light, almost no shadows.",
};

export function consigne(o: { mode: string; lumiere: string; gens: boolean }): string {
  return "Image 1 is a 3D computer rendering of an architecture project. Remake it as a real photograph by a professional architectural photographer, full-frame camera. It must no longer look computer-made: real materials with fine texture, believable glass and reflections, real water, real vegetation instead of the computer-made plants, natural depth and sky. " +
    LUMIERES[o.lumiere] + " " +
    (o.gens
      ? "Replace any mannequin by a realistic person and ADD three or four more realistic people, clearly visible, at correct scale, in natural places for the scene. "
      : "Replace any mannequin by a realistic person in the same place; add nobody else. ") +
    "STRICT, this is a real project: same camera, framing and perspective; exact outline, position, size and number of every wall, roof, opening, window frame, post, beam, stair, terrace edge, pool and piece of furniture. " +
    (o.mode !== "libre"
      ? "Keep the COLOUR and MATERIAL of every building element and piece of furniture exactly as in image 1 (white stays clean white, black edges stay black, light wood stays light wood, same tile size and tile rows, same roof colour); new and clean, no ageing, no stains. Each window, door and cabinet frame keeps its own colour from image 1: white frames stay white, dark frames stay dark. A thin dark slab edge under a terrace stays dark. A plain smooth surface stays plain: no added boards, planks, joints, bolts or panels. A white or grey object never becomes wood. Railings keep exactly the posts and wires visible in image 1, add none. A blue cast in shaded areas is only sky light: correct it as a camera white balance would, without changing the material. Do NOT add anything to the building: no wall lights, no lamps, no curtains, no gutters, no cornice, no shutters, no signs, no pots, no objects on tables. Keep the same plants at the same place, height and width; do not add trees or shrubs. "
      : "Materials may be interpreted freely within the same colour family. ") +
    "No text, no watermark, no border.";
}

export function enTetes(origine: string | null): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origine && ORIGINES.includes(origine) ? origine : ORIGINES[0],
    "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

export function lireDemande(texte: string): Demande | null {
  let o: any;
  try { o = JSON.parse(texte); } catch { return null; }
  if (!o || typeof o !== "object" || typeof o.image !== "string") return null;
  const m = /^data:(image\/(?:png|jpeg));base64,/.exec(o.image);
  if (!m) return null;
  const b64 = o.image.slice(m[0].length);
  /* signature du fichier : PNG ou JPEG, et rien d'autre que du base64 */
  if (!b64.startsWith(m[1] === "image/png" ? "iVBORw0KGgo" : "/9j/") || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return null;
  if (!FORMATS.includes(o.format) || !["fidele", "libre"].includes(o.mode)) return null;
  if (typeof o.lumiere !== "string" || !Object.hasOwn(LUMIERES, o.lumiere)) return null;
  return { mime: m[1], b64, format: o.format, mode: o.mode, lumiere: o.lumiere, gens: o.gens === true };
}

/** Lit au plus `max` octets, quoi que dise Content-Length. null : trop lourd. */
async function lireCorps(req: Request, max: number): Promise<string | null> {
  if (Number(req.headers.get("content-length") ?? 0) > max) return null;
  if (!req.body) return "";
  const lecteur = req.body.getReader(), dec = new TextDecoder();
  let n = 0, t = "";
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) return t + dec.decode();
    n += value.byteLength;
    if (n > max) { await lecteur.cancel(); return null; }
    t += dec.decode(value, { stream: true });
  }
}

export async function traiter(req: Request, d: Deps): Promise<Response> {
  const origine = req.headers.get("origin");
  const dit = (statut: number, corps: unknown) =>
    new Response(JSON.stringify(corps), { status: statut, headers: { ...enTetes(origine), "Content-Type": "application/json; charset=utf-8" } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: enTetes(origine) });
  if (req.method !== "POST") return dit(405, { code: "methode" });
  if (!origine || !ORIGINES.includes(origine)) return dit(403, { code: "origine" });
  if (!d.cle) return dit(503, { code: "cle_absente" });
  const jeton = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? "")?.[1];
  const qui = jeton ? await d.utilisateur(jeton) : null;
  if (!qui) return dit(401, { code: "session" });
  const texte = await lireCorps(req, CORPS_MAX);
  if (texte === null) return dit(413, { code: "lourde" });
  const dem = lireDemande(texte);
  if (!dem) return dit(400, { code: "demande" });

  const place = await d.reserver(qui.id);
  if (!place.ok || !place.id) return dit(place.motif === "plafond" ? 429 : 403, { code: place.motif === "plafond" ? "plafond" : "reserve" });
  const t0 = Date.now(), sec = () => Math.round((Date.now() - t0) / 1000);
  /* une comptabilité ratée ne doit pas faire perdre une image déjà payée : la ligne reste « en_cours », donc comptée */
  const note = async (s: string) => { try { await d.noter(place.id!, s, sec()); } catch { d.journal("ligne non mise à jour"); } };
  let r: ReponseModele;
  try { r = await d.modele(dem, consigne(dem)); }
  catch (e) {
    await note("erreur");   /* délai ou coupure : peut-être facturée, donc comptée */
    d.journal("appel interrompu : " + (e instanceof Error ? e.name : "?"));
    return dit(504, { code: "delai" });
  }
  if (r.statut !== 200) {
    await note(r.statut < 500 ? "non_facture" : "erreur");
    d.journal("Google a répondu " + r.statut);
    return dit(502, { code: r.statut === 429 ? "google_plein" : "google" });
  }
  if (!r.image) { await note("vide"); return dit(502, { code: "vide" }); }
  await note("ok");
  return dit(200, { image: `data:${r.image.mime};base64,${r.image.b64}`, s: sec(), reste: place.reste ?? 0 });
}
