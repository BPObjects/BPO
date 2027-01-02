/* ============================================================================
   BPO — Moteur de rendu par lancer de rayons (path tracing) WebGPU
   ----------------------------------------------------------------------------
   Module autonome. API :
     BPO_RT.available()                      -> WebGPU dispo ?
     const r = await BPO_RT.create(canvas)   -> crée un moteur sur un <canvas>
     r.setScene({triangles, materials})      -> géométrie + matériaux
     r.setCamera({origin,target,up,fovY,aspect})
     r.setEnv({sunDir,sunColor,sunIntensity,sunAngle,skyTop,skyHor,skyGround,skyInt,expo,warm})
     r.setOpts({bounces})
     r.reset()      -> vide l'accumulateur (à appeler si la vue change)
     r.start()/r.stop()                      -> boucle progressive
     r.onProgress(fn)                         -> fn(nbEchantillons)
     r.toPNG()      -> dataURL PNG de l'image courante

   triangles : Array de { a:[x,y,z], b:[x,y,z], c:[x,y,z], mat:index }
   materials : Array de { albedo:[r,g,b] (0..1 linéaire), metal, rough,
                          alpha (1=opaque, <1=verre), ior, emissive:[r,g,b] }
   ============================================================================ */
(function () {
  'use strict';
  const RT = {};
  RT.VERSION = '20261224a';   /* marqueur : vérifier avec BPO_RT.VERSION dans la console */
  RT.available = function () { return !!(typeof navigator !== 'undefined' && navigator.gpu); };

  /* ---------- petits utilitaires vectoriels (CPU) ---------- */
  const V = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    min: (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2])],
    max: (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2])]
  };

  /* ---------- BVH (découpe médiane sur l'axe le plus large) ----------
     P = Float32Array, 9 flottants par triangle. Sortie : nodes = 8 flottants/nœud
       [minx,miny,minz, leftFirst, maxx,maxy,maxz, count]   (count>0 : feuille)
     order = triangles réordonnés ; rightIdx = enfant droit (le gauche suit son père).
     24/12/2026 : tableaux plats et sélection du médian au lieu d'un tri par nœud,
     le décor de la scène amène plus d'un million de triangles. */
  function buildBVH(P, n) {
    const LEAF = 4, cen = new Float32Array(n * 3), order = new Uint32Array(n);
    for (let i = 0; i < n; i++) { order[i] = i; const o = i * 9;
      for (let k = 0; k < 3; k++) cen[i * 3 + k] = (Math.min(P[o + k], P[o + 3 + k], P[o + 6 + k]) + Math.max(P[o + k], P[o + 3 + k], P[o + 6 + k])) * 0.5; }
    let cap = Math.max(4, n), nodes = new Float32Array(cap * 8), rightIdx = new Int32Array(cap), nc = 0;
    function make(start, count) {
      const self = nc++;
      if (nc > cap) { cap *= 2; const a = new Float32Array(cap * 8); a.set(nodes); nodes = a; const b = new Int32Array(cap); b.set(rightIdx); rightIdx = b; }
      let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
      for (let i = start; i < start + count; i++) { const o = order[i] * 9;
        for (let q = o; q < o + 9; q += 3) { const x = P[q], y = P[q + 1], z = P[q + 2];
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; } }
      const w = self * 8; nodes[w] = x0; nodes[w + 1] = y0; nodes[w + 2] = z0; nodes[w + 4] = x1; nodes[w + 5] = y1; nodes[w + 6] = z1;
      rightIdx[self] = -1;
      if (count <= LEAF) { nodes[w + 3] = start; nodes[w + 7] = count; return self; }
      const ex = x1 - x0, ey = y1 - y0, ez = z1 - z0; let ax = 0; if (ey > ex) ax = 1; if (ez > (ax ? ey : ex)) ax = 2;
      const mid = start + (count >> 1); let lo = start, hi = start + count - 1;      // médian en place
      while (lo < hi) { const pv = cen[order[(lo + hi) >> 1] * 3 + ax]; let i = lo, j = hi;
        while (i <= j) { while (cen[order[i] * 3 + ax] < pv) i++; while (cen[order[j] * 3 + ax] > pv) j--; if (i <= j) { const t = order[i]; order[i] = order[j]; order[j] = t; i++; j--; } }
        if (mid <= j) hi = j; else if (mid >= i) lo = i; else break; }
      const li = make(start, count >> 1), ri = make(mid, count - (count >> 1));
      nodes[w + 3] = li; nodes[w + 7] = 0; rightIdx[self] = ri; return self;
    }
    if (n > 0) make(0, n);
    return { nodes: nodes.slice(0, Math.max(1, nc) * 8), order: order, rightIdx: rightIdx.slice(0, Math.max(1, nc)), nodeCount: nc };
  }

  /* ---------- empaquetage GPU des buffers de scène ----------
     scene.triangles : objets { a, b, c, mat, uv?, vn? }
     scene.bulk      : lots compacts { n, p:9/tri, vn?:9/tri, uv?:6/tri, col?:3/tri (linéaire), mat:indice } */
  function packScene(scene) {
    const tris = scene.triangles, mats = scene.materials, bulk = scene.bulk || [];
    const n0 = tris.length; let nT = n0; for (const b of bulk) nT += b.n;
    const P = new Float32Array(nT * 9);
    for (let i = 0; i < n0; i++) { const t = tris[i], o = i * 9; for (let k = 0; k < 3; k++) { P[o + k] = t.a[k]; P[o + 3 + k] = t.b[k]; P[o + 6 + k] = t.c[k]; } }
    { let o = n0 * 9; for (const b of bulk) { P.set(b.p.subarray(0, b.n * 9), o); o += b.n * 9; } }
    const bvh = buildBVH(P, nT);
    const lotDe = new Uint8Array(nT), rang0 = []; { let o = n0; bulk.forEach((b, k) => { rang0.push(o); lotDe.fill(k + 1, o, o + b.n); o += b.n; }); }
    // triangles réordonnés : 3 vec4 chacun (xyz + matIndex dans .w du 1er)
    // + buffer d'UV PARALLÈLE (3 vec2 par triangle, même ordre BVH) pour les feuillages
    const triBuf = new Float32Array(nT * 12);
    const uvBuf = new Float32Array(nT * 6);
    /* NORMALES DE SOMMET : 3 vec4 par triangle, meme ordre BVH que triBuf.
       vec4 et non vec3 : en WGSL un array<vec3f> a un pas de 16 octets, pas 12
       — lire 9 flottants par triangle en vec3f decalerait tout en silence.
       Les trois .w portent la COULEUR propre du triangle (lots compacts). */
    const nrmBuf = new Float32Array(nT * 12);
    for (let i = 0; i < nT; i++) {
      const src = bvh.order[i], o = i * 12, r = src * 9, q = i * 6;
      for (let k = 0; k < 3; k++) { triBuf[o + k] = P[r + k]; triBuf[o + 4 + k] = P[r + 3 + k]; triBuf[o + 8 + k] = P[r + 6 + k]; }
      const l = lotDe[src];
      if (l) { const b = bulk[l - 1], e = src - rang0[l - 1];
        triBuf[o + 3] = b.mat + 0.5;
        if (b.vn) for (let v = 0; v < 3; v++) for (let k = 0; k < 3; k++) nrmBuf[o + v * 4 + k] = b.vn[e * 9 + v * 3 + k];
        if (b.col) for (let k = 0; k < 3; k++) nrmBuf[o + k * 4 + 3] = b.col[e * 3 + k];
        if (b.uv) for (let k = 0; k < 6; k++) uvBuf[q + k] = b.uv[e * 6 + k];
        continue; }
      const t = tris[src]; triBuf[o + 3] = t.mat + 0.5;
      if (t.voie) for (let v = 0; v < 3; v++) nrmBuf[o + v * 4 + 3] = t.voie[v];   /* route : voir voirieA */
      if (t.vn) for (let v = 0; v < 3; v++) { const w = t.vn[v] || [0, 0, 0]; for (let k = 0; k < 3; k++) nrmBuf[o + v * 4 + k] = w[k]; }
      if (t.uv) for (let v = 0; v < 3; v++) { uvBuf[q + v * 2] = t.uv[v][0]; uvBuf[q + v * 2 + 1] = t.uv[v][1]; }
    }
    // matériaux : 3 vec4 chacun
    const nM = mats.length;
    const matBuf = new Float32Array(Math.max(1, nM) * 12);
    for (let i = 0; i < nM; i++) {
      const m = mats[i], o = i * 12, e = m.emissive || [0, 0, 0];
      matBuf[o] = m.albedo[0]; matBuf[o + 1] = m.albedo[1]; matBuf[o + 2] = m.albedo[2]; matBuf[o + 3] = m.metal || 0;
      matBuf[o + 4] = (m.rough == null ? 0.5 : m.rough); matBuf[o + 5] = (m.alpha == null ? 1 : m.alpha);
      /* mode surface : 0 aplat, 1 herbe procédurale, 2 béton, 3 gazon mappé, 4 feuillage */
      matBuf[o + 6] = m.ior || 1.5; matBuf[o + 7] = (m.mode != null) ? m.mode : (m.leaf === 2) ? 5 : (m.leaf ? 4 : (m.grass || 0));
      matBuf[o + 8] = e[0]; matBuf[o + 9] = e[1]; matBuf[o + 10] = e[2];
      matBuf[o + 11] = m.leafLayer || 0;   /* mode 4 : couche de la tuile de feuilles + 1 (0 = sans tuile) */
    }
    // nœuds BVH : 2 vec4 chacun (min+left, max+count) + enfant droit dans buffer u32 séparé
    const nN = bvh.nodeCount;
    const nodeBuf = bvh.nodes;                 // déjà 8 floats/nœud
    const rightBuf = new Int32Array(Math.max(1, nN));
    for (let i = 0; i < nN; i++) rightBuf[i] = bvh.rightIdx[i];
    return { triBuf, matBuf, nodeBuf, rightBuf, uvBuf, nrmBuf, nT, nM, nN };
  }

  /* ---------- Shader WGSL (compute path tracer + présentation) ---------- */
  const WGSL_TRACE = /* wgsl */`
struct Uniforms {
  camPos : vec4f,          // xyz + tanHalfFovY
  camRight : vec4f,        // xyz + aspect
  camUp : vec4f,
  camFwd : vec4f,
  dims : vec4f,            // W, H, frame, bounces
  sun : vec4f,             // sunDir.xyz + angularRadius
  sunCol : vec4f,          // rgb + intensity
  skyTop : vec4f,
  skyHor : vec4f,
  skyGround : vec4f,       // rgb + skyIntensity
  lightN : vec4f,          // x = nombre de lampes ponctuelles, y = décor de la scène, z = éclairage du soir, w = sol percé
  glow : vec4f,            // décor : halo du soleil + temps du vent
  eau : vec4f,             // décor : temps de l'eau, agitation, rayon plat, numéro du décor
  cen : vec4f,             // décor : centre de la scène (x, z), z = 1 si des bâtiments s'effacent devant la caméra
  trou : vec4f,            // décor : emprise du masque des percements (x, z, largeur, profondeur)
  herbe : vec4f,           // décor : genre d'herbe détaillée (hauteur, vert, garniture, tonte) de bpo-prairie.js ; hauteur nulle : ancien sol
};
@group(0) @binding(0) var<uniform> U : Uniforms;
@group(0) @binding(1) var<storage, read> tris : array<vec4f>;
@group(0) @binding(2) var<storage, read> mats : array<vec4f>;
@group(0) @binding(3) var<storage, read> nodes : array<vec4f>;   // 2 vec4 par nœud
@group(0) @binding(4) var<storage, read> rights : array<i32>;
@group(0) @binding(5) var<storage, read_write> accum : array<vec4f>;
@group(0) @binding(6) var<storage, read> lights : array<vec4f>;  // 2 vec4 / lampe : (pos.xyz, rayon) (col.rgb, intensité)
/* Gazon MAPPÉ (16/08) : la tuile photo du viewer, répétée en coordonnées monde.
   Toujours liée (1 px vert par défaut) — layout auto oblige. */
@group(0) @binding(7) var gsamp : sampler;
@group(0) @binding(8) var gtex : texture_2d<f32>;
/* FEUILLAGES (16/08 soir) : UV par triangle (3 vec2, ordre BVH) + tuiles de
   feuilles en tableau de textures — la découpe se fait à l'ALPHA DU TEXEL
   (silhouette réelle des feuilles, comme au viewer), y compris pour les
   rayons d'ombre (lumière tachetée sous les arbres). */
@group(0) @binding(9) var<storage, read> uvs : array<vec2f>;
@group(0) @binding(10) var vtex : texture_2d_array<f32>;
/* CIEL PHOTO (23/08) : voute equirectangulaire, echantillonnee par la direction
   du rayon. 1x1 par defaut — le layout auto exige une liaison permanente. */
@group(0) @binding(11) var skytex : texture_2d<f32>;
/* Normales de sommet, 3 vec4 par triangle, meme ordre que tris. Voir l'en-tete
   de Standalone/patch-normales-lissees.py pour le choix de vec4. */
@group(0) @binding(12) var<storage, read> nrms : array<vec4f>;

fn uvAt(tri : u32, b : vec2f) -> vec2f {
  let u0 = uvs[tri * 3u]; let u1 = uvs[tri * 3u + 1u]; let u2 = uvs[tri * 3u + 2u];
  return u0 * (1.0 - b.x - b.y) + u1 * b.x + u2 * b.y;
}
/* NIVEAU DE DETAIL calcule A LA MAIN : un compute shader n'a pas de derivees
   automatiques, donc pas de textureSample implicite. On compare l'empreinte du
   pixel au point d'impact a la densite de texels du triangle :
     - densite  = S * sqrt(aireUV / aireMonde)   texels par metre ;
     - empreinte = distance * (2 tan(fovY/2) / hauteur) / cos(incidence) ;
     - niveau   = log2(texels couverts par le pixel).
   Sans ca, une texture repetee est lue au niveau 0 et donne un moire que
   l'accumulation n'efface PAS : il est stable, pas aleatoire. Mesure au banc
   CODE/vehicules/outils/banc-lod (deux quads identiques, UV x1 et UV x117,
   600 echantillons) — sur le quad repete, ecart-type 15,1 -> 8,2 et variation
   entre pixels voisins 17,6 -> 9,4 ; sur le quad non repete, rien ne bouge
   (41,9 / 6,6 avant comme apres).
   Le residu vient d'une limite de principe : a ce grossissement le niveau
   pertinent est le 7, ou la tuile ne fait plus que 2x2 texels, et 117 repetitions
   d'un motif 2x2 battent encore. Un biais global le supprimerait, au prix d'un
   flou sur TOUTES les textures a leur taille normale — on ne le prend pas. */
fn lodAt(tri : u32, p : vec3f, n : vec3f, rd : vec3f, taille : f32) -> f32 {
  let a = tris[tri * 3u].xyz; let b = tris[tri * 3u + 1u].xyz; let c = tris[tri * 3u + 2u].xyz;
  let e1 = b - a; let e2 = c - a;
  let aireM = 0.5 * length(cross(e1, e2));
  if (aireM < 1e-12) { return 0.0; }
  let q0 = uvs[tri * 3u]; let q1 = uvs[tri * 3u + 1u]; let q2 = uvs[tri * 3u + 2u];
  let d1 = q1 - q0; let d2 = q2 - q0;
  let aireUV = 0.5 * abs(d1.x * d2.y - d1.y * d2.x);
  if (aireUV < 1e-14) { return 0.0; }
  let dens = taille * sqrt(aireUV / aireM);            // texels / metre
  let dist = length(p - U.camPos.xyz);
  let pxMonde = dist * (2.0 * U.camPos.w / max(1.0, U.dims.y));
  let cosi = max(0.15, abs(dot(normalize(n), rd)));    // incidence rasante -> empreinte etiree
  /* TEXTURE NON REPETEE (carte du site drapee sur le relief, < 8 texels/m) : l'empreinte
     n'est etiree que dans UNE direction par l'incidence — la diviser par cos dans les
     deux revient a flouter ; on prend la moyenne geometrique des deux axes (sqrt).
     Les tuiles repetees (carrelage, bardage : ~230 texels/m) gardent 1/cos, la regle
     anti-moire mesuree au banc. (12/09/2026, AL : « plus flou » que WebGL) */
  let aniso = select(cosi, sqrt(cosi), dens < 8.0);
  let texels = max(1.0, pxMonde * dens / aniso);
  return clamp(log2(texels), 0.0, 12.0);
}
/* Normale LISSEE au point d'impact. Renvoie le vecteur nul quand le triangle
   n'a pas de normales de sommet (sol, touffes d'herbe, cartes de staffage) :
   l'appelant retombe alors sur la geometrique. */
fn nrmAt(tri : u32, b : vec2f) -> vec3f {
  let n0 = nrms[tri * 3u].xyz; let n1 = nrms[tri * 3u + 1u].xyz; let n2 = nrms[tri * 3u + 2u].xyz;
  let s = n0 * (1.0 - b.x - b.y) + n1 * b.x + n2 * b.y;
  if (dot(s, s) < 1e-6) { return vec3f(0.0); }
  return normalize(s);
}

/*PLUS:BOSSE*/
const PI = 3.14159265;
const INF = 1e30;

// --- RNG (PCG) ---
var<private> rngState : u32;
fn pcg() -> u32 { var s = rngState * 747796405u + 2891336453u; rngState = s;
  var w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
fn rnd() -> f32 { return f32(pcg()) * (1.0 / 4294967296.0); }

fn hash12(p : vec2f) -> f32 {
  var p3 = fract(vec3f(p.x, p.y, p.x) * 0.1031);
  p3 = p3 + dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
fn vnoise(p : vec2f) -> f32 {
  let i = floor(p); let f = fract(p);
  let a = hash12(i); let b = hash12(i + vec2f(1.0, 0.0));
  let c = hash12(i + vec2f(0.0, 1.0)); let d = hash12(i + vec2f(1.0, 1.0));
  let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
fn fbm2(pp : vec2f) -> f32 {
  var s = 0.0; var a = 0.5; var q = pp;
  for (var i = 0; i < 5; i = i + 1) { s = s + a * vnoise(q); q = q * 2.03 + vec2f(11.7, 3.1); a = a * 0.5; }
  return s;
}
/* Herbe procédurale REALISTE. (NE PAS mettre de backtick ici : ce commentaire est
   dans un littéral de gabarit JS, un backtick fermerait la chaîne.)
   - base  : mottling fractal (grande/moyenne échelle), toujours présent ;
   - clump : teinte aléatoire par touffe (~18 cm) qui casse les aplats lisses ;
   - grain : moucheture haute fréquence, texture des brins ;
   - taches seches jaunatres eparses.
   Le détail FIN (touffe + grain) s'estompe avec la distance à la caméra : au loin
   il fourmillerait et convergerait lentement ; de près il donne le relief. */
fn grassColor(pp : vec3f) -> vec3f {
  let p = pp.xz;
  // TOUT est du bruit CONTINU (fbm / vnoise interpolés). Pas de hash12(floor(..)) :
  // une valeur constante par cellule ferait un damier de carrés durs.
  // Échelles resserrées : l'énergie visible est portée par le détail FIN (brins de
  // quelques cm), pas par de grands aplats — sinon le sol paraît « en gros patchs ».
  let base = fbm2(p * 1.3);                                // mottling large discret (~0,75 m)
  let med  = vnoise(p * 6.0);                              // ~17 cm
  let fine = vnoise(p * 18.0) * 0.6 + vnoise(p * 45.0) * 0.4;    // texture des brins (~5 / 2 cm)
  let micro = vnoise(p * 150.0);                           // grain très fin
  let dcam = length(pp - U.camPos.xyz);
  let fade = clamp(1.0 - dcam * 0.028, 0.0, 1.0);          // détail fin net < ~12 m

  let dark = vec3f(0.030, 0.066, 0.018);
  let mid  = vec3f(0.072, 0.150, 0.046);
  let dry  = vec3f(0.130, 0.140, 0.058);
  var col = mix(dark, mid, clamp(base * 0.55 + med * 0.40 + 0.12, 0.0, 1.0));
  // taches sèches éparses : seuil DOUX sur un bruit basse fréquence (bords fondus)
  let dpatch = smoothstep(0.62, 0.84, vnoise(p * 1.1 + vec2f(5.0, 9.0)));
  col = mix(col, dry, dpatch * 0.34);
  // valeur : brins (dominant, près) + micro-grain, tous continus → pas de damier
  col = col * (0.86 + 0.10 * (med - 0.5) + fade * (0.34 * (fine - 0.5) + 0.16 * (micro - 0.5)));
  return max(col, vec3f(0.0));
}
/* Béton procédural : gris moucheté multi-échelle (dalles + granulat fin), continu. */
fn concreteColor(pp : vec3f) -> vec3f {
  let p = pp.xz;
  let base = vec3f(0.52, 0.52, 0.51);
  let n1 = vnoise(p * 0.32);
  let n2 = vnoise(p * 1.7 + vec2f(11.0, 3.0));
  let n3 = vnoise(p * 6.5 + vec2f(2.0, 7.0));
  var c = base * (0.86 + 0.16 * n1);
  c = mix(c, base * 0.76, smoothstep(0.55, 0.86, n2) * 0.5);   // nuances / coulures
  c = c * (0.93 + 0.13 * (n3 - 0.5));                          // grain fin (granulat)
  return max(c, vec3f(0.0));
}
/* Ciel : dégradé horizon->zénith + halo chaud autour du soleil (comme le viewer). */
fn skyColor(d : vec3f) -> vec3f {
  var c : vec3f;
  /* CIEL PHOTO : skyTop.w = drapeau, skyHor.w = azimut du soleil du moteur.
     La voute TOURNE pour aligner la lueur peinte (azimut 0 dans l'image) sur le
     vrai soleil — un seul soleil a l'ecran. textureSampleLevel (niveau
     explicite) est legal sous controle de flux non uniforme, contrairement a
     textureSample. Conversion sRGB -> lineaire, puis skyInt comme le degrade. */
  if (decor()) { let dc = normalize(d); return ambBase(normalize(vec3f(dc.x, max(dc.y, 0.0005), dc.z))); }
  if (U.skyTop.w > 0.5) {
    let dn = normalize(d);
    let uS = fract((atan2(dn.x, dn.z) - U.skyHor.w) / 6.2831853 + 0.5);
    let vS = clamp(acos(clamp(dn.y, -1.0, 1.0)) / 3.14159265, 0.0, 1.0);
    let tx = textureSampleLevel(skytex, gsamp, vec2f(uS, vS), 0.0).rgb;
    return pow(tx, vec3f(2.2)) * U.skyGround.w;
  }
  if (d.y >= 0.0) {
    c = mix(U.skyHor.rgb, U.skyTop.rgb, pow(clamp(d.y, 0.0, 1.0), 0.42));
    let sd = normalize(U.sun.xyz);
    let m = max(dot(normalize(d), sd), 0.0);
    c = c + U.sunCol.rgb * (pow(m, 6.0) * 0.35 + pow(m, 48.0) * 0.5);   // halo
  } else {
    c = mix(U.skyHor.rgb, U.skyGround.rgb, clamp(-d.y * 2.5, 0.0, 1.0));
  }
  return c * U.skyGround.w;
}

/* ==== DECOR DE LA SCENE (24/12/2026) : memes formules que bpo-ambiance.js, pour
   que le rendu photo montre le ciel, le sol, l'eau et la vegetation de la vue.
   Modes de matiere : 6 feuillage teinte, 7 brin d'herbe, 8 terrain, 9 ecorce,
   10 facade, 11 toit, 12 uni, 13 eau du bassin, 14 mer. (PAS DE BACKTICK ICI.) */
fn decor() -> bool { return U.lightN.y > 0.5; }
fn fbm4(pp : vec2f) -> f32 { var a = 0.5; var s = 0.0; var p = pp; for (var i = 0; i < 4; i = i + 1) { s = s + a * vnoise(p); p = mat2x2f(1.6, 1.2, -1.2, 1.6) * p; a = a * 0.5; } return s; }
/* STUDIO : cyclo blanc, memes formules que bpo-ambiance.js */
const BLANC : vec3f = vec3f(2.7, 2.7, 2.715);
fn studio() -> bool { return U.eau.w > 8.5; }
fn cyG(w : vec3f) -> vec2f { let F = U.eau.z; let q = w.xz - U.cen.xy; let a = abs(q); let g = sign(q); let e = a - (F - 6.0); let co = e.x > 0.0 && e.y > 0.0; var s = F - max(a.x, a.y); if (co) { s = 6.0 - length(e); } if (s >= 3.0) { return w.xz; }
  var v = F - 3.0 + 4.712 + w.y - 3.0; if (w.y < 3.0) { v = F - 3.0 + 3.0 * atan2(3.0 - s, 3.0 - w.y); } if (co) { return vec2f(v, F - 6.0 + 6.3662 * atan2(e.y, e.x)) + U.cen.xy; } if (a.x > a.y) { return vec2f(g.x * v + U.cen.x, w.z); } return vec2f(w.x, g.y * v + U.cen.y); }
fn trait9(g : vec2f, px : f32, pas : f32, l : f32) -> f32 { let d = abs(fract(g / pas + 0.5) - 0.5) * pas; let k = max(l, px * 0.55); let t = (1.0 - smoothstep(vec2f(k - px * 0.5), vec2f(k + px * 0.5), d)) * clamp(l / k * 2.2, 0.0, 1.0) * (1.0 - smoothstep(0.12, 0.45, px / pas)); return max(t.x, t.y); }
fn ambBase(dd : vec3f) -> vec3f {
  if (studio()) { return BLANC; }
  let d = dd; let y = max(d.y, 0.0); let sd = U.sun.xyz; let mu = max(dot(d, sd), 0.0);
  let az = dot(normalize(d.xz + 1e-5), normalize(sd.xz + 1e-5)) * 0.5 + 0.5;
  var c = mix(U.skyHor.rgb * mix(vec3f(0.62, 0.84, 1.28), vec3f(1.0), az), U.skyTop.rgb, 1.0 - exp(-y * 3.9));
  c = c + U.glow.rgb * (exp(-y * 6.0) * az * az * az * 0.62 + pow(mu, 7.0) * 0.26 + pow(mu, 48.0) * 0.45);
  return c;
}
fn ambSky(dd : vec3f) -> vec3f {
  if (studio()) { return BLANC; }
  let d = normalize(vec3f(dd.x, max(dd.y, 0.0005), dd.z)); var c = ambBase(d); let mu = max(dot(d, U.sun.xyz), 0.0);
  let sc = U.sunCol.rgb * U.sunCol.w;
  if (d.y > 0.01/*PLUS:CIEL*/) {
    let p = d.xz / (d.y + 0.16);
    let n = fbm4(p * vec2f(0.55, 1.5) + vec2f(U.glow.w * 0.011, 2.0)); let m = fbm4(p * vec2f(2.2, 5.0) + 7.0);
    let k = smoothstep(0.50, 0.84, n * 0.78 + m * 0.26) * smoothstep(0.01, 0.16, d.y);
    let lit = U.skyHor.rgb * 0.55 + sc * 0.055 * smoothstep(0.2, 0.6, U.sun.y) + U.glow.rgb * (0.30 + 1.2 * pow(mu, 4.0)) * vec3f(1.0, 0.86, 0.72) + sc * 0.02;
    c = mix(c, lit, k * 0.55);
  }
  c = c + U.glow.rgb * pow(mu, 700.0) * 5.0 + sc * smoothstep(0.99988, 0.99996, mu) * 26.0 * smoothstep(-0.01, 0.01, d.y);
  /*PLUS:NUAGES*/
  return c;
}
fn mont5() -> bool { return U.eau.w > 5.1 && U.eau.w < 5.4; }   // decor MONTAGNE a relief sculpte
/* decor sculpte par l'utilisateur (bpo-decor.js) : 5.32 a 5.38 ; de haut, la brume s'eclaircit comme dans la vue */
fn perso() -> bool { return U.eau.w > 5.3 && U.eau.w < 5.4; }
fn hautB() -> f32 { return select(1.0, 1.0 + 4.0 * clamp((U.eau.w - 5.32) / 0.06, 0.0, 1.0), perso()); }
fn lac(p : vec2f) -> bool { return perso() && length(p - U.cen.xy) > U.eau.z; }
var<private> mP : vec4f;                                          // au point touche : ombre du relief, foret, talus, rive
/* chaque sommet du terrain porte ces quatre valeurs, six bits chacune, dans un seul nombre entier exact : pas d'arrondi, + 0.5 deborderait au-dela de 2^23 */
fn demele(c : vec3f, b : vec2f) -> vec4f { let u = vec3u(c); let k = vec3f(1.0 - b.x - b.y, b.x, b.y) / 63.0;
  return vec4f(dot(vec3f(u & vec3u(63u)), k), dot(vec3f((u >> vec3u(6u)) & vec3u(63u)), k), dot(vec3f((u >> vec3u(12u)) & vec3u(63u)), k), dot(vec3f((u >> vec3u(18u)) & vec3u(63u)), k)); }
fn brumeF(w : vec3f, d : vec3f, t : f32) -> f32 {
  let mu = max(dot(d, U.sun.xyz), 0.0);
  return max(1.0 - exp(-t * select(0.0017, 0.00105, mont5()) / hautB() * exp(-max(w.y, 0.0) * 0.004)), (1.0 - exp(-t * 0.011)) * pow(mu, 6.0) * 0.20);
}
fn ambHaut() -> vec3f { return U.skyTop.rgb * 0.95 + U.skyHor.rgb * 0.35 + (U.skyHor.rgb * 0.22 + U.glow.rgb * 0.30) * 0.47; }
fn ambSol(n : vec3f) -> vec3f {                 // ambient(n) de la vue
  let s = normalize(vec3f(U.sun.x, 0.12, U.sun.z)); let sc = U.sunCol.rgb * U.sunCol.w;
  let up = U.skyTop.rgb * 0.95 + U.skyHor.rgb * 0.35; let dn = U.skyHor.rgb * 0.16 + sc * max(U.sun.y, 0.0) * vec3f(0.09, 0.08, 0.05);
  return mix(dn, up, n.y * 0.5 + 0.5) + (U.skyHor.rgb * 0.22 + U.glow.rgb * 0.30) * max(dot(n, s) * 0.6 + 0.4, 0.0); }
/* decor BORD DE MER : crique et caps, memes formules que bpo-ambiance.js */
fn capK(q : vec2f) -> f32 { return abs(dot(q, vec2f(0.6, -0.8))) - U.eau.z; }
fn cote(q : vec2f) -> f32 { let u = dot(q, vec2f(0.6, -0.8)); let c = smoothstep(95.0, 330.0, abs(u) - U.eau.z);
  return dot(q, vec2f(-0.80, -0.60)) - (U.eau.z - 4.0) + (vnoise(q * 0.045 + 3.0) - 0.5) * 9.0 - c * (150.0 + 130.0 * vnoise(vec2f(u * 0.006 + 11.0, 3.0))) - (vnoise(q * 0.021 + 7.0) - 0.5) * 52.0 * c; }
fn pinede(q : vec2f) -> f32 { return smoothstep(0.40, 0.52, fbm4(q * 0.0095 + 4.0)); }
fn cre(x : f32) -> f32 { return max(1.0 - abs(2.0 * x - 1.0), 0.0); }
fn percee(p : vec3f) -> bool {
  if (U.lightN.w < 0.5) { return false; }
  let h = (p.xz - U.trou.xy) / U.trou.zw;
  if (h.x <= 0.0 || h.y <= 0.0 || h.x >= 1.0 || h.y >= 1.0) { return false; }
  return textureSampleLevel(gtex, gsamp, h, 0.0).r > 0.5;
}
fn pixel(p : vec3f) -> f32 { return length(p - U.camPos.xyz) * 2.0 * U.camPos.w / max(1.0, U.dims.y); }
fn vnoise3(p : vec3f) -> f32 { let i = floor(p.y); var f = p.y - i; f = f * f * (3.0 - 2.0 * f); return mix(vnoise(p.xz + i * vec2f(17.3, 9.7)), vnoise(p.xz + (i + 1.0) * vec2f(17.3, 9.7)), f); }
/* ecorces et roches photographiees : memes couches et meme calcul que dans bpo-ambiance.js (v retourne : les tuiles sont rangees de haut en bas) */
struct Nat { c : vec4f, g : vec3f };
fn natPlan(u : vec2f, ld : f32, k : i32, w : f32, X : vec3f, Y : vec3f, s : ptr<function, Nat>) { let v = vec2f(u.x, -u.y); let r = textureSampleLevel(vtex, gsamp, v, k + 1, ld).rgb;
  (*s).c = (*s).c + w * vec4f(pow(textureSampleLevel(vtex, gsamp, v, k, ld).rgb, vec3f(2.2)) * 4.545, r.z); (*s).g = (*s).g + w * ((r.x * 2.0 - 1.0) * X + (r.y * 2.0 - 1.0) * Y); }
fn natLit(qq : vec3f, px : f32, n : vec3f, k : i32, t : f32) -> Nat { var w = pow(abs(n) + 1e-5, vec3f(5.0)); w = w / (w.x + w.y + w.z); w = max(w - 0.06, vec3f(0.0)); w = w / (w.x + w.y + w.z); let q = qq / t; let ld = max(log2(px / t * f32(textureDimensions(vtex).x)), 0.0); var s = Nat(vec4f(0.0), vec3f(0.0));
  if (w.x > 0.0) { natPlan(q.zy, ld, k, w.x, vec3f(0.0, 0.0, 1.0), vec3f(0.0, 1.0, 0.0), &s); } if (w.y > 0.0) { natPlan(q.xz, ld, k, w.y, vec3f(1.0, 0.0, 0.0), vec3f(0.0, 0.0, 1.0), &s); } if (w.z > 0.0) { natPlan(q.xy, ld, k, w.z, vec3f(1.0, 0.0, 0.0), vec3f(0.0, 1.0, 0.0), &s); } return s; }
fn ecorce(m : f32, q : vec3f, px : f32, N : ptr<function, vec3f>, a0 : vec3f, L : i32, ro : ptr<function, f32>) -> vec3f { var X = vec3f(1.0, 0.0, 0.0); var Y = vec3f(0.0, 1.0, 0.0); var Z = vec3f(0.0, 0.0, 1.0); var k = i32(floor((m - 9.0) * 10.0 + 0.5)); var a = a0; let n = *N;
  if (m > 9.395) { let h = (m - 9.4) * 39.27; Y = vec3f(cos(h), 0.0, sin(h)); X = vec3f(-sin(h), 0.0, cos(h)); Z = vec3f(0.0, 1.0, 0.0); k = 0; }
  let t = select(select(1.3, 1.55, k == 1), 1.25, k == 0); let f = select(select(select(0.55, 0.8, k == 2), 1.35, k == 1), 1.5, k == 0); let s = natLit(vec3f(dot(q, X), dot(q, Y), dot(q, Z)), px, vec3f(dot(n, X), dot(n, Y), dot(n, Z)), L + select(select(8, 6, k == 1), 4, k == 0), t); let g = s.g.x * X + s.g.y * Y + s.g.z * Z; *ro = s.c.a; var c = s.c.rgb;
  if (k > 2) { let b = smoothstep(0.70, 0.80, vnoise3(vec3f(q.x * 5.0, q.y * 46.0, q.z * 5.0))) * (1.0 - smoothstep(0.003, 0.015, px)) + 0.10 * smoothstep(0.003, 0.015, px); let e = smoothstep(0.66, 0.76, vnoise3(vec3f(q.x * 3.0 + 9.0, q.y * 4.6, q.z * 3.0))) * (1.0 - smoothstep(0.2, 3.2, q.y)); c = mix(c, vec3f(1.0), 0.45); a = mix(a, vec3f(0.050, 0.042, 0.036), max(b * 0.80, e * 0.88)); }
  *N = normalize(n + (g - n * dot(g, n)) * f); return a * c * (0.80 + 0.36 * vnoise3(q * 1.1)); }
fn pierre(q : vec3f, px : f32, N : ptr<function, vec3f>, a : vec3f, L : i32, ro : ptr<function, f32>) -> vec3f { let n = *N; let vc = pow(a, vec3f(0.4545)); let s = natLit(q, px, n, L + 2, 2.3); let d = natLit(q.zxy + 3.7, px, n.zxy, L, 0.95); let cc = s.c.rgb * mix(vec3f(1.0), d.c.rgb, 0.75); let l = dot(cc, vec3f(0.333));
  let mo = smoothstep(0.012, 0.055, vc.g - vc.r); let n1 = vnoise3(q * 4.3); let m = smoothstep(0.38, 0.62, mo + (n1 - 0.5) * 0.85 + (0.9 - min(l, 1.6)) * 0.30 - 0.08) * step(0.02, mo); let r = mix(a, vec3f(dot(a, vec3f(0.36))) * vec3f(1.04, 1.0, 0.93), mo) * cc * (0.82 + 0.36 * vnoise3(q * 0.8));
  let v = mix(0.5, vnoise3(q * 31.0) * 0.55 + vnoise3(q * 83.0) * 0.45, 1.0 - smoothstep(0.002, 0.015, px)); let u = a * vec3f(1.02, 1.0, 0.80) * (0.45 + 1.10 * v) * (0.75 + 0.5 * n1); *ro = mix(s.c.a * 0.55 + d.c.a * 0.45, 0.97, m); let b = s.g * 1.25 + d.g.yzx * 0.9; *N = normalize(n + (b - n * dot(b, n)) * mix(1.0, 0.35, m)); return mix(r, u, m); }
fn roche(pp : vec3f, px : f32) -> f32 { let p = pp * vec3f(1.0, 1.55, 1.0); var s = 0.0; var a = 0.5; var l = 19.0;
  for (var i = 0; i < 5; i = i + 1) { let v = vnoise3(p / l + f32(i) * 7.3); s = s + a * (0.5 - abs(2.0 * v - 1.0)) * (1.0 - smoothstep(0.22, 0.6, px / l)); a = a * 0.56; l = l * 0.46; } return s; }
fn foretM(q : vec2f, h : f32, ny : f32) -> f32 { let n = fbm4(q * 0.0125 + 4.0); return smoothstep(0.33, 0.47, n + 0.10 * (1.0 - smoothstep(20.0, 110.0, h))) * (1.0 - smoothstep(96.0, 150.0, h + (n - 0.5) * 150.0)) * smoothstep(0.58, 0.70, ny); }
/* versants : memes matieres que montagne() dans bpo-ambiance.js ; rend la normale fracturee par Np */
fn montagne(w : vec3f, M : vec3f, Np : ptr<function, vec3f>) -> vec3f {
  let px = pixel(w); let q = w.xz - U.cen.xy; let r = length(q) - U.eau.z; let loin = select(smoothstep(15.0, 90.0, r), 1.0, perso()); let h = w.y;
  let g1 = fbm4(w.xz * 0.021); let g2 = fbm4(w.xz * 0.13); let d = roche(w, px); let pe = 1.0 - smoothstep(0.60, 0.73, M.y + d * 0.30 + (g1 - 0.5) * 0.10);
  let e = max(0.30, px * 0.8); var g = (vec3f(roche(w + vec3f(e, 0.0, 0.0), px), roche(w + vec3f(0.0, e, 0.0), px), roche(w + vec3f(0.0, 0.0, e), px)) - d) / e;
  g = g - M * dot(M, g); g = g * min(1.0, 0.42 / max(length(g), 1e-4)); var N = normalize(M - g * (0.35 + 4.2 * pe) * loin);
  var roc = mix(vec3f(0.175, 0.170, 0.172), vec3f(0.335, 0.300, 0.262), smoothstep(0.34, 0.66, fbm4(w.xz * 0.0085 + h * 0.004))) * (0.80 + 0.95 * d) * (0.80 + 0.34 * vnoise(vec2f(h * 0.115 + 5.0 * g1, 2.0)));
  roc = mix(roc, vec3f(0.105, 0.115, 0.070), 0.45 * smoothstep(0.50, 0.62, g2) * (1.0 - smoothstep(120.0, 230.0, h)));
  let her = mix(vec3f(0.062, 0.098, 0.026), vec3f(0.150, 0.138, 0.052), smoothstep(10.0, 190.0, h + (g1 - 0.5) * 150.0)) * (0.62 + 0.75 * g2); let ebo = vec3f(0.300, 0.285, 0.262) * (0.62 + 0.72 * g2 + 0.35 * d);
  var a = mix(her, ebo, smoothstep(140.0, 225.0, h + (g1 - 0.5) * 140.0 + (g2 - 0.5) * 70.0)); a = mix(a, roc, pe);
  let fo = select(foretM(q, h, M.y) * smoothstep(20.0, 60.0, r), mP.y, perso()); let ca = vnoise(w.xz * 0.34) * 0.6 + vnoise(w.xz * 0.9) * 0.4;
  a = mix(a, mix(vec3f(0.013, 0.022, 0.009), vec3f(0.040, 0.062, 0.024), mix(ca, 0.45, smoothstep(0.5, 2.0, px))), fo * 0.92);
  let pn = 1.0 - smoothstep(0.42, 0.70, N.y); let sn = smoothstep(-16.0, 20.0, h - 262.0 + (g1 - 0.5) * 130.0 + (g2 - 0.5) * 60.0 - d * 70.0 - pn * 165.0 - M.z * 36.0 + 12.0);
  a = mix(a, vec3f(0.80, 0.84, 0.90) * (0.93 + 0.10 * g2), sn); *Np = normalize(mix(N, M, sn * 0.62));
  return a; }
/* decor FORÊT : litiere de feuilles mortes, jumelle de litiere() dans bpo-ambiance.js ; rend couleur et couverture */
fn litiere(w : vec2f, cv : f32, px : f32) -> vec4f {
  let lo = 1.0 - smoothstep(0.010, 0.045, px); let moy = vec3f(0.092, 0.062, 0.033); if (lo <= 0.0) { return vec4f(moy, smoothstep(0.0, 1.0, cv)); }
  var c = moy; var top = 0.0;
  for (var l = 0; l < 2; l = l + 1) { let p = w / select(0.068, 0.095, l == 0) + f32(l) * 13.7; let g = floor(p);
    for (var y = -1; y <= 1; y = y + 1) { for (var x = -1; x <= 1; x = x + 1) { let id = g + vec2f(f32(x), f32(y)); let h1 = hash12(id + 0.5); let h2 = hash12(id + 17.0); let z = hash12(id + 41.0) + f32(l) * 0.0007; if (z < 1.0 - cv || z <= top) { continue; }
      let d0 = p - id - 0.5 - (vec2f(h1, h2) - 0.5) * 0.9; let k = cos(h1 * 6.2832); let q = sin(h1 * 6.2832); let d = vec2f(k * d0.x + q * d0.y, -q * d0.x + k * d0.y); let e = length(d * vec2f(1.0, 1.75 + 0.8 * d.x));
      if (e < 0.66) { top = z; c = mix(mix(vec3f(0.085, 0.048, 0.025), vec3f(0.205, 0.120, 0.056), h2), vec3f(0.150, 0.130, 0.055), step(0.9, h1)) * (0.62 + 0.55 * z) * (1.0 - 0.32 * (1.0 - smoothstep(0.0, 0.05, abs(d.y)))) * (1.0 - 0.35 * smoothstep(0.45, 0.66, e)); } } } }
  let vu = step(0.0001, top); return vec4f(mix(moy, c, lo * vu), mix(smoothstep(0.0, 1.0, cv), vu, lo)); }
fn bosseMer(p : vec2f) -> f32 { return vnoise(p * 0.85) * 0.17 + vnoise(p * 2.1 + 4.0) * 0.060 + vnoise(p * 5.3) * 0.018; }
/* decor BORD DE MER : g = pelouse deja calculee ; rend l'albedo, la normale par Np, la part mouillee par Mp */
fn solMer(w : vec3f, N0 : vec3f, g : vec3f, r : f32, n1 : f32, n2 : f32, n3 : f32, Np : ptr<function, vec3f>, Mp : ptr<function, f32>) -> vec3f {
  let q = w.xz - U.cen.xy; let s = cote(q); let px = pixel(w); let cp = smoothstep(50.0, 130.0, capK(q)); let ile = smoothstep(8.0, 14.0, s) * smoothstep(-0.9, -0.5, w.y); var N = N0; var mo = 0.0; let te = U.eau.x; let ea = U.eau.y;
  let ter = mix(vec3f(0.170, 0.122, 0.072), vec3f(0.275, 0.225, 0.150), n2) * (0.70 + 0.5 * n1); let mq = mix(vec3f(0.026, 0.038, 0.016), vec3f(0.088, 0.098, 0.040), n2);
  let ma = smoothstep(0.36, 0.52, fbm4(w.xz * 0.15 + 2.0) * 0.62 + n1 * 0.38 + 0.12 * smoothstep(80.0, 200.0, r)); var gar = mix(ter, mq, ma * 0.92);
  gar = mix(gar, mix(vec3f(0.016, 0.026, 0.010), vec3f(0.050, 0.066, 0.024), vnoise(w.xz * 0.30) * 0.6 + vnoise(w.xz * 0.8) * 0.4), pinede(q) * smoothstep(55.0, 110.0, r) * 0.9);
  var a = mix(mix(g, vec3f(0.185, 0.158, 0.066) * (0.6 + 0.75 * n2), 0.34 + 0.46 * smoothstep(0.40, 0.62, n1)), gar, smoothstep(12.0, 34.0, r + n1 * 18.0));
  let sa = smoothstep(-9.0, -3.0, s + n1 * 5.0) * (1.0 - cp) * (1.0 - ile);
  if (sa > 0.0) { var sb = mix(vec3f(0.475, 0.375, 0.245), vec3f(0.585, 0.480, 0.335), n2) * (0.90 + 0.16 * n1); let de = 1.0 - smoothstep(0.006, 0.030, px);
    if (de > 0.0) { sb = sb * mix(1.0, 0.80 + 0.40 * vnoise(w.xz * 85.0), de); let cl = floor(w.xz / 0.13); let cd = fract(w.xz / 0.13) - 0.5 - (vec2f(hash12(cl), hash12(cl + 5.0)) - 0.5) * 0.6; let co = step(0.955, hash12(cl + 9.0)) * step(length(cd * vec2f(1.0, 1.6)), 0.10 + 0.12 * hash12(cl + 3.0)); sb = mix(sb, mix(vec3f(0.72, 0.68, 0.60), vec3f(0.26, 0.22, 0.18), step(0.6, hash12(cl + 2.0))), co * de); }
    let se = 1.0 - smoothstep(-1.2, 0.6, s); let mv = 1.0 - smoothstep(0.05, 0.30, px); let b0 = bosseMer(w.xz);
    N = normalize(N + vec3f(b0 - bosseMer(w.xz + vec2f(0.12, 0.0)), 0.0, b0 - bosseMer(w.xz + vec2f(0.0, 0.12))) / 0.12 * se * mv * sa);
    let rp = dot(w.xz, vec2f(0.93, 0.37)) * 42.0 + vnoise(w.xz * 1.1) * 7.0 + vnoise(w.xz * 3.7) * 1.6; N = normalize(N + vec3f(0.93, 0.0, 0.37) * cos(rp) * 0.12 * se * sa * (1.0 - smoothstep(0.008, 0.035, px)) * smoothstep(0.35, 0.6, vnoise(w.xz * 0.4 + 3.0))); sb = sb * (1.0 + 0.07 * sin(rp) * se * (1.0 - smoothstep(0.01, 0.04, px)));
    let lm = s + 1.9 + (vnoise(q * 0.30) - 0.5) * 2.4 + (vnoise(q * 1.3) - 0.5) * 0.7; sb = mix(sb, vec3f(0.055, 0.040, 0.026) * (0.6 + 0.9 * n2), 0.88 * exp(-lm * lm * 2.6) * smoothstep(0.40, 0.56, fbm4(w.xz * 4.5)));
    let hu = smoothstep(-1.1, 0.5, s + (n1 - 0.5) * 1.2); sb = sb * mix(1.0, 0.44, hu); a = mix(a, sb, sa);
    let W = 0.7 + 1.6 * (0.5 - 0.5 * sin(te * 0.42 + vnoise(q * 0.06) * 5.0)) * (0.6 + 0.6 * ea); let fi = smoothstep(W - 0.05, W + 0.35, s); let el = fbm4(w.xz * 3.2 + vec2f(te * 0.10, 0.0));
    let ec = max((1.0 - smoothstep(0.02, 0.30, abs(s - W - 0.12 + (el - 0.5) * 0.7))) * smoothstep(0.30, 0.50, el + 0.12), fi * 0.55 * smoothstep(0.80, 0.96, cre(vnoise(w.xz * 2.6 + el * 2.0))));
    a = mix(a, vec3f(0.33, 0.40, 0.36), fi * smoothstep(0.3, 2.6, s) * 0.42 * sa); a = mix(a, vec3f(0.80, 0.84, 0.85), clamp(ec, 0.0, 1.0) * 0.85 * sa); mo = sa * (hu * 0.45 + fi * 0.55) * (1.0 - clamp(ec, 0.0, 1.0)); N = normalize(mix(N, vec3f(0.0, 1.0, 0.0), mo * 0.8)); }
  let pe = 1.0 - smoothstep(0.74, 0.90, N0.y); let ro = clamp(max(max(cp * smoothstep(-13.0, -5.0, s + (n1 - 0.5) * 9.0), cp * pe), max(ile * (0.45 + pe), smoothstep(70.0, 140.0, r) * pe)), 0.0, 1.0);
  if (ro > 0.01) { let d = roche(w, px); let e = max(0.25, px * 0.8); var g4 = (vec3f(roche(w + vec3f(e, 0.0, 0.0), px), roche(w + vec3f(0.0, e, 0.0), px), roche(w + vec3f(0.0, 0.0, e), px)) - d) / e; g4 = g4 - N0 * dot(N0, g4); g4 = g4 * min(1.0, 0.45 / max(length(g4), 1e-4)); N = normalize(N - g4 * 5.2 * ro);
    let bc = vnoise(vec2f(w.y * 0.42 + n1 * 1.6 + vnoise(w.xz * 0.03) * 4.0, 7.0)); let fi4 = vnoise(vec2f((w.x - w.z) * 0.16 + n1 * 1.5, w.y * 0.045));
    var ca = mix(vec3f(0.265, 0.240, 0.200), vec3f(0.455, 0.420, 0.355), smoothstep(0.30, 0.70, fbm4(w.xz * 0.05 + w.y * 0.06))) * (0.74 + 1.35 * d) * (0.66 + 0.52 * bc) * (1.0 - 0.45 * (1.0 - smoothstep(0.12, 0.30, fi4)) * (1.0 - N.y));
    ca = mix(ca, vec3f(0.42, 0.27, 0.15) * (0.8 + 0.8 * d), 0.45 * smoothstep(0.52, 0.66, fbm4(vec2f(w.x + w.z, w.y * 0.35) * 0.11)));
    let bv = (n1 - 0.5) * 1.6; ca = mix(ca, vec3f(0.125, 0.115, 0.100) * (0.7 + d), 1.0 - smoothstep(-0.1, 1.7, w.y + bv)); ca = mix(ca, vec3f(0.050, 0.052, 0.030), 1.0 - smoothstep(-0.9, 0.0, w.y + bv * 0.4)); a = mix(a, ca, ro);
    let vg = smoothstep(0.62, 0.84, N0.y + d * 0.25) * smoothstep(0.36, 0.50, n1 * 0.55 + fbm4(w.xz * 0.09) * 0.45) * smoothstep(3.0, 8.0, w.y); a = mix(a, mq * (0.8 + 0.5 * n1), vg * 0.92 * ro); mo = max(mo, ro * (1.0 - smoothstep(-0.9, 0.1, w.y)) * 0.35); }
  *Np = N; *Mp = mo; return max(a, vec3f(0.0)); }
var<private> solN : vec3f; var<private> solM : f32;
/* HERBE ET GOUDRON DETAILLES (30/12/2026) : memes formules que bpo-prairie.js, sans ses images de matiere. (PAS DE BACKTICK ICI.) */
fn amorce() -> bool { return U.herbe.x != 0.0; }
var<private> tonH : f32; var<private> fraH : f32;
fn champH(w : vec2f) -> vec4f { let G = U.herbe; let g = vnoise(w * 0.071 + 3.0); let m = vnoise(w * 0.29 + 17.0); let p = vnoise(w * 1.13 + 5.0); let t = vnoise(w * 3.3 + 9.0); let v = vnoise(w * 0.113 + 41.0) * 0.62 + vnoise(w * 0.47 + 23.0) * 0.38;
  let h = mix(0.10, 0.43, smoothstep(0.22, 0.80, g * 0.56 + m * 0.44)) * (0.62 + 0.76 * p);
  let c = vec4f(h * G.x, min(smoothstep(0.36, 0.66, v) + G.y, 1.0 + 0.20 * smoothstep(0.4, 0.9, G.y)), clamp(smoothstep(0.14, 0.40, p * 0.44 + t * 0.34 + vnoise(w * 7.9 + 27.0) * 0.22) + G.z, 0.0, 1.0), smoothstep(0.55, 0.80, vnoise(w * 0.21 + 71.0) * 0.6 + t * 0.4) * (1.0 - min(G.y, 1.0)));
  tonH = G.w; if (tonH > 0.0 && U.eau.w < 1.5) { tonH = tonH * (1.0 - smoothstep(20.0, 54.0, length(w - U.cen.xy) - U.eau.z + 16.0 + m * 14.0)); }
  fraH = max(tonH, smoothstep(0.3, 1.1, G.y)); return mix(c, vec4f(0.050 + 0.020 * g + 0.014 * p, 1.32 + 0.12 * (v - 0.5), 0.97, 0.0), tonH); }
fn zoneHe(w : vec2f) -> f32 { let D = i32(U.eau.w + 0.5); if (D < 2) { return 1.0; } let q = w - U.cen.xy; let l = length(q); let r = max(l - U.eau.z + 16.0, 0.0); let n = vnoise(w * 0.35) * 0.6 + vnoise(w * 1.3) * 0.4;
  if (D == 2) { let k = max(abs(q.x), abs(q.y)) - (U.eau.z - 14.0); let kr = k - 34.0 * floor((k - 5.0) / 34.0); return max(1.0 - smoothstep(5.3, 5.7, k), select(select(0.0, smoothstep(15.95, 16.05, kr), k > 5.0), 1.0, k >= 175.0)); } if (D == 3) { return 0.0; }
  if (D == 4) { return (1.0 - smoothstep(-13.0, -5.5, cote(q) + (n - 0.5) * 7.0)) * (1.0 - 0.78 * smoothstep(12.0, 34.0, r + n * 18.0)); }
  if (D == 5) { return 1.0 - smoothstep(12.0, 60.0, r + n * 20.0); } if (D == 6) { return 1.0 - smoothstep(5.0, 24.0, r + n * 16.0); } return 1.0 - smoothstep(U.eau.z - 10.0, U.eau.z - 7.6, l); }
fn vertHe(r : f32) -> vec3f { return mix(vec3f(0.056, 0.090, 0.021), vec3f(0.132, 0.162, 0.046), r) * mix(vec3f(1.0), mix(vec3f(0.84, 1.10, 0.74), vec3f(1.0, 1.26, 0.84), tonH), fraH); }
fn moyHe(c : vec4f) -> vec3f { return mix(vertHe(0.62), mix(vec3f(0.3425, 0.274, 0.1515), vec3f(0.180, 0.112, 0.061), 0.08 + 0.22 * c.w), mix(0.84, 0.24, c.y) * 0.92); }
/* cailloux jetes a plat : teinte (rgb) et part de caillou (a) */
fn gravier(p : vec2f) -> vec4f { let c = floor(p); var a = 9.0; var b = 9.0; var k = vec2f(0.0); for (var y = -1; y <= 1; y = y + 1) { for (var x = -1; x <= 1; x = x + 1) { let g = c + vec2f(f32(x), f32(y)); let e = g + vec2f(hash12(g + 5.0), hash12(g + 19.0)) - p; let d = dot(e, e); if (d < a) { b = a; a = d; k = g; } else { b = min(b, d); } } }
  let q = hash12(k + 31.0); let s = smoothstep(0.03, 0.22, sqrt(b) - sqrt(a)); return vec4f(mix(mix(vec3f(0.170, 0.158, 0.142), vec3f(0.430, 0.405, 0.360), q * q), vec3f(0.300, 0.215, 0.140) * (0.6 + 0.7 * q), step(0.74, hash12(k + 47.0))) * mix(0.42, 1.0, s), s); }
/* brins couches : trois directions de fibres, 0 a 1 */
fn fibres(z : vec2f) -> f32 { let a = mat2x2f(0.94, 0.34, -0.34, 0.94) * z; let b = mat2x2f(0.50, 0.87, -0.87, 0.50) * z; let c = mat2x2f(-0.42, 0.91, -0.91, -0.42) * z; let e = (vnoise(z * 9.0) - 0.5) * 0.10; return max(vnoise((a + e) * vec2f(13.0, 210.0)), max(vnoise((b - e) * vec2f(11.0, 180.0) + 9.0), vnoise((c + e) * vec2f(15.0, 240.0) + 31.0))); }
fn accot(z : vec2f) -> f32 { if (U.lightN.w < 0.5) { return 0.0; } let h = (z - U.trou.xy) / U.trou.zw; if (h.x <= 0.0 || h.y <= 0.0 || h.x >= 1.0 || h.y >= 1.0) { return 0.0; } return textureSampleLevel(gtex, gsamp, h, 0.0).g; }
fn prairieSol(w : vec3f) -> vec3f { let z = w.xz; let c = champH(z); let n = vnoise(z * 0.63 + 11.0); let n2 = vnoise(z * 2.4 + 31.0); let v = U.camPos.xyz - w; let d = length(v); let px = pixel(w); let vy = v.y / max(d, 1e-3); let mer = U.eau.w > 3.5 && U.eau.w < 4.5;
  let ac = accot(z); let acc = smoothstep(0.16, 0.46, ac + ((n2 - 0.5) * 0.18 + (n - 0.5) * 0.10) * step(0.004, ac));
  let fi = 1.0 - smoothstep(0.004, 0.020, px); let f = mix(0.62, fibres(z), fi); let m1 = vnoise(z * 27.0); let nu = 1.0 - c.z;
  let te = mix(vec3f(0.088, 0.062, 0.040), vec3f(0.215, 0.165, 0.112), 0.55 * m1 + 0.45 * vnoise(z * 83.0));
  let pa = mix(te, mix(vec3f(0.150, 0.110, 0.062), vec3f(0.400, 0.322, 0.190), f * f), smoothstep(0.42, 0.70, f)); let ve = mix(te * 0.55, mix(vec3f(0.040, 0.066, 0.016), vec3f(0.122, 0.155, 0.045), f * f), smoothstep(0.36, 0.60, f));
  var s = mix(pa, ve, smoothstep(-0.10, 0.14, (c.y - 0.52) * 0.8 + (m1 - 0.5) * 0.3 + (n2 - 0.5) * 0.35 - nu * 0.5)) * mix(vec3f(1.0), mix(vec3f(0.88, 1.10, 0.72), vec3f(1.22, 1.30, 0.90), tonH), fraH);
  if (mer) { s = mix(s, vec3f(0.400, 0.325, 0.215) * (0.75 + 0.35 * m1) * (0.8 + 0.4 * n2), nu * 0.78); } else { s = mix(s, mix(s, te, 0.6), nu * 0.55); }
  s = s * mix(1.0, 0.62 + 0.76 * (0.55 * m1 + 0.45 * vnoise(z * 61.0 + 9.0)), tonH);
  s = s * mix(1.0, 0.42 + 0.58 * exp(-c.x * c.z * 2.9), 1.0 - acc);   // pied de l'herbe : le rendu n'en trace qu'une partie
  if (acc > 0.01) { let g1 = gravier(z * 46.0); let g2 = gravier(z * 118.0 + 7.0); s = mix(s, mix(g2.rgb, g1.rgb, g1.a * step(0.45, vnoise(floor(z * 46.0) * 0.7))) * 0.86, smoothstep(-0.12, 0.10, acc - 0.52 + (g1.a - 0.5) * 0.3)); }
  let pz = px / pow(max(vy, 0.02), 0.6); var to = 0.5 + (vnoise(z * 2.1 + 7.0) - 0.5) * 0.40 * (1.0 - smoothstep(0.10, 0.55, pz)) + (vnoise(z * 5.7 + 3.0) - 0.5) * 0.55 * (1.0 - smoothstep(0.04, 0.20, pz)) + (vnoise(z * 13.0 + 1.0) - 0.5) * 0.55 * (1.0 - smoothstep(0.018, 0.09, pz)) + (vnoise(z * 31.0 + 5.0) - 0.5) * 0.50 * (1.0 - smoothstep(0.008, 0.04, pz));
  to = 0.5 + (to - 0.5) * mix(1.0, 0.42, smoothstep(0.15, 0.75, vy)); let m = moyHe(c) * mix(0.48, 1.12, smoothstep(0.22, 0.80, to)) * mix(0.80, 1.0, c.z);
  return mix(s, m, (1.0 - acc) * smoothstep(5.0, 24.0, d) * mix(1.0, 0.80, smoothstep(0.35, 0.95, vy))); }
fn traitV(d : f32, l : f32, px : f32) -> f32 { return clamp((l - abs(d)) / px + 0.5, 0.0, 1.0) * min(1.0, 2.0 * l / px); }
fn creveV(p : vec2f) -> f32 { let c = floor(p); var a = 9.0; var b = 9.0; for (var y = -1; y <= 1; y = y + 1) { for (var x = -1; x <= 1; x = x + 1) { let g = c + vec2f(f32(x), f32(y)); let e = g + vec2f(hash12(g + 3.0), hash12(g + 11.0)) - p; let d = dot(e, e); if (d < a) { b = a; a = d; } else { b = min(b, d); } } } return sqrt(b) - sqrt(a); }
fn caillouV(p : vec2f) -> f32 { let c = floor(p); var a = 9.0; var b = 9.0; var k = 0.0; for (var y = -1; y <= 1; y = y + 1) { for (var x = -1; x <= 1; x = x + 1) { let g = c + vec2f(f32(x), f32(y)); let e = g + vec2f(hash12(g + 5.0), hash12(g + 19.0)) - p; let d = dot(e, e); if (d < a) { b = a; a = d; k = hash12(g + 31.0); } else { b = min(b, d); } } } return (0.62 + 0.95 * k * k) * mix(0.42, 1.0, smoothstep(0.04, 0.26, sqrt(b) - sqrt(a))); }
fn usureV(w : vec2f, px : f32) -> f32 { return smoothstep(0.16, 0.43, vnoise(w * 3.3) * 0.26 + vnoise(w * 11.0) * 0.30 + vnoise(w * 37.0) * 0.26 + vnoise(w * 97.0) * 0.18 * (1.0 - smoothstep(0.003, 0.012, px)) + 0.05); }
/* enrobe (1), beton (2) ou marquage (3) d'une route ; q3 : ecart a l'axe, distance le long, 1 en pleine voie ; R : genre, largeur de voie, demi-chaussee, bord franc. Rend couleur et rugosite. */
fn voirieA(a0 : vec3f, w : vec3f, q3 : vec3f, R : vec4f, px : f32) -> vec4f { let q = q3.xy; let fr = q3.z; let n1 = vnoise(vec2f(q.y * 0.083, q.x * 0.55) + 3.0); let n2 = vnoise(vec2f(q.y * 0.41, q.x * 1.9) + 17.0); var n3 = vnoise(w.xz * 3.3); var n4 = vnoise(w.xz * 11.0);
  if (R.x > 2.5) { let us = usureV(w.xz, px); return vec4f(mix(vec3f(0.128, 0.118, 0.102) * (0.8 + 0.4 * n4), a0 * 0.78 * (0.86 + 0.2 * n3), max(us, smoothstep(0.01, 0.05, px) * 0.86)), 0.72); }
  if (R.x > 1.5) { let m = vec2f(q.y, q.x + w.y); n3 = vnoise(m * 3.3); n4 = vnoise(m * 11.0); let j = max(traitV((fract(q.y / 2.0) - 0.5) * 2.0, 0.006, px), 0.0) * 0.55; let id = hash12(vec2f(floor(q.y / 2.0 + 0.5), sign(q.x)));
    var a = a0 * vec3f(0.70, 0.685, 0.65) * (0.80 + 0.16 * id + 0.13 * (n3 - 0.5) + 0.12 * (n4 - 0.5) + 0.14 * (vnoise(m * 53.0) - 0.5) * (1.0 - smoothstep(0.003, 0.012, px))); a = a * (1.0 - 0.65 * j) * (1.0 - 0.22 * smoothstep(0.55, 0.80, n1 * 0.5 + n2 * 0.5));
    let bo = abs(q.x) - R.z; return vec4f(mix(a, vec3f(0.150, 0.128, 0.098) * (0.7 + 0.6 * n4), 0.62 * (1.0 - smoothstep(0.02, 0.34, bo + 0.18 * (n3 - 0.5)))), 0.88); }
  let t = (q.x + R.z) / R.y; let l = (fract(t) - 0.5) * R.y; let bo = R.z - abs(q.x); let de = smoothstep(-0.02, 0.05, bo); let e0 = (abs(l) - 0.80 + 0.12 * (n1 - 0.5)) / 0.31; var tr = exp(-e0 * e0) * (0.72 + 0.40 * n1) * de * fr; let hu = exp(-(l / 0.26) * (l / 0.26)) * (0.4 + 0.8 * n2) * de * fr;
  let an = mix(0.5, hash12(vec2f(floor(q.y / 37.0 + 0.31 * sign(q.x)), sign(q.x) + 4.0)), smoothstep(0.0, 0.4, fr)); var b = vec3f(0.176, 0.162, 0.139) * (0.84 + 0.26 * an) * (1.0 + 0.34 * (n1 - 0.5) + 0.26 * (n2 - 0.5) + 0.12 * (n3 - 0.5)); b = b * (1.0 - 0.34 * tr - 0.10 * (1.0 - fr)) * (1.0 - 0.16 * hu);
  var gr = 1.0; let fc = 1.0 - smoothstep(0.0018, 0.0075, px); if (fc > 0.0) { gr = mix(1.0, caillouV(w.xz * 92.0), fc * 0.80); } gr = mix(gr, 1.0, 0.30 * tr); var ro = mix(0.86, 0.72, tr);
  let ce = floor(q.y / 14.0); let k = hash12(vec2f(ce, 3.7)); let fp = smoothstep(0.45, 1.0, fr); if (k < 0.42 && fp > 0.0) { let s = select(-1.0, 1.0, hash12(vec2f(ce, 8.1)) > 0.5); let c0 = vec2f(s * R.z * 0.5, (ce + 0.3 + 0.4 * hash12(vec2f(ce, 5.5))) * 14.0); let d2 = vec2f(0.45 + 0.35 * hash12(vec2f(ce, 1.9)), 0.7 + 2.1 * hash12(vec2f(ce, 9.2))); let e = abs(q - c0 + vec2f(0.02, 0.03) * (n3 - 0.5)) - d2; let f = max(e.x, e.y); let i = clamp(-f / px + 0.5, 0.0, 1.0) * fp;
    b = mix(b, vec3f(0.108, 0.101, 0.090) * (1.0 + 0.5 * k) * (0.9 + 0.2 * n2), i * 0.88); b = mix(b, vec3f(0.022), traitV(f, 0.022, px) * 0.85 * fp * (0.5 + 0.6 * n3)); tr = tr * (1.0 - i); }
  let fx = 0.9 * sin(q.y * 0.13 + 1.0) + 0.35 * sin(q.y * 0.47) + 0.10 * (vnoise(vec2f(q.y * 2.7, 1.0)) - 0.5) + 0.05 * (vnoise(vec2f(q.y * 9.0, 5.0)) - 0.5); let on = smoothstep(0.46, 0.58, vnoise(vec2f(q.y * 0.06, 9.0))) * smoothstep(0.5, 1.0, fr);
  var fi = traitV(q.x - fx * 0.7 - R.z * 0.18, 0.0045 + 0.006 * n3, px) * on; let jt = (fract(q.y / 11.3 + 0.012 * (vnoise(vec2f(q.x * 1.3, floor(q.y / 11.3))) - 0.5) + 0.0018 * (vnoise(vec2f(q.x * 13.0, 2.0)) - 0.5)) - 0.5) * 11.3; fi = max(fi, traitV(jt, 0.004 + 0.005 * n2, px) * smoothstep(0.35, 0.6, n1 + 0.25 * sin(q.y)) * step(0.5, fr));
  if (px < 0.012) { let fz = smoothstep(0.62, 0.74, vnoise(vec2f(q.y * 0.23, q.x * 0.5) + 51.0) * 0.75 + 0.25 * tr); if (fz > 0.0) { fi = max(fi, (1.0 - smoothstep(0.012, 0.035 + px * 4.0, creveV(w.xz * 6.5 + 0.35 * vec2f(n3, n4)))) * fz * (1.0 - smoothstep(0.005, 0.012, px)) * 0.8); } }
  b = mix(b, vec3f(0.020), fi * 0.86); var a = b * gr; let po = 1.0 - smoothstep(0.02, select(0.95, 0.55, R.w > 0.5), bo + 0.35 * (n2 - 0.5) + 0.2 * (n3 - 0.5)); a = mix(a, vec3f(0.205, 0.180, 0.142) * (0.65 + 0.7 * n4) * mix(1.0, gr, 0.6), po * 0.55);
  if (R.w < 0.5) { let x = 0.13 - bo + 0.34 * (n3 - 0.5) + 0.16 * (n4 - 0.5); if (x > -0.2) { let g1 = gravier(w.xz * 46.0); let g2 = gravier(w.xz * 118.0 + 7.0); let e = smoothstep(-0.05, 0.05, x + (g1.a - 0.5) * 0.16); a = a * (1.0 - 0.5 * (1.0 - smoothstep(0.0, 0.10, abs(x))) * (1.0 - e)); a = mix(a, mix(g2.rgb, g1.rgb, g1.a * step(0.45, vnoise(floor(w.xz * 46.0) * 0.7))) * 0.86, e); ro = mix(ro, 0.92, e); } }
  return vec4f(a, ro); }
fn solDecor(w : vec3f, N : vec3f) -> vec3f {
  let q = w.xz - U.cen.xy; let R0 = U.eau.z; let D = i32(U.eau.w + 0.5);
  let r = max(length(q) - R0 + 16.0, 0.0); let n1 = fbm4(w.xz * 0.35); let n2 = fbm4(w.xz * 3.1); let n3 = fbm4(w.xz * 0.021);
  var g = mix(vec3f(0.050, 0.085, 0.018), vec3f(0.13, 0.15, 0.040), n1); g = g * (0.55 + 0.8 * n2);
  let dry = mix(vec3f(0.27, 0.20, 0.085), vec3f(0.15, 0.14, 0.05), n3);
  let sec = select(1.0, 0.0, D == 5 || D == 6);
  var a = mix(g, dry * (0.7 + 0.6 * n2), smoothstep(24.0, 60.0, r + n1 * 14.0) * sec);
  a = mix(a, vec3f(0.035, 0.050, 0.022) * (0.7 + 0.6 * n1), smoothstep(0.47, 0.56, n3 + 0.10 * n1) * smoothstep(55.0, 120.0, r) * (1.0 - 0.75 * smoothstep(250.0, 600.0, r)));
  let gr = 0.92 + 0.16 * n2;
  if (D == 2 || D == 3) {
    let aq = abs(q); let k = max(aq.x, aq.y) - (R0 - 14.0); let lon = select(q.x, q.y, aq.x > aq.y); let px = pixel(w); let ww = px + 0.01; let fi = 1.0 - smoothstep(0.004, 0.03, px); let mo = 1.0 - smoothstep(0.02, 0.14, px); let R9 = R0 - 14.0; let ur = D == 3;
    let r0 = select(8.0, 9.0, ur); let r1 = select(14.0, 18.0, ur); let kr = select(k, k - 34.0 * floor((k - 5.0) / 34.0), !ur && k > 5.0 && k < 175.0); let ex = !ur && k >= 175.0;
    var asph = vec3f(0.066, 0.067, 0.069) * (0.74 + 0.52 * n2) * (1.0 + (vnoise(w.xz * 47.0) - 0.5) * 0.50 * fi); asph = asph * (1.0 - 0.20 * step(0.84, hash12(floor(vec2f(lon / 6.5, k / 2.6)) + 3.0))); asph = asph * (1.0 + 0.16 * cos((kr - r0) / (r1 - r0) * 12.566)); asph = asph * (1.0 - 0.30 * (1.0 - smoothstep(0.0, 0.010, abs(vnoise(w.xz * 0.55) * 0.55 + vnoise(w.xz * 2.9) * 0.30 + vnoise(w.xz * 9.0) * 0.15 - 0.5))) * mo * smoothstep(0.52, 0.62, vnoise(w.xz * 0.12 + 4.0)));
    if (amorce()) { let lo = ur && k > r1 + 3.0; let x = select(kr - (r0 + r1) * 0.5, fract(k / 46.0) * 46.0 - 8.0, lo); let hw = select((r1 - r0) * 0.5, 8.0, lo); if (abs(x) < hw + 0.3) { asph = voirieA(vec3f(0.15), w, vec3f(x, lon + 57.0 * floor(k / 34.0) + select(131.0, 0.0, aq.x > aq.y), smoothstep(hw + 2.0, hw + 9.0, abs(abs(lon) - R9 - (r0 + r1) * 0.5))), vec4f(1.0, select(hw, 4.0, lo), hw, 1.0), max(px, 0.0004)).rgb; } }
    let dl = vec2f(select(0.60, 0.90, ur), 0.60); var tq = w.xz / dl; let rg = floor(tq.y); tq.x = tq.x + 0.5 * (rg - 2.0 * floor(rg * 0.5)); let tf = (0.5 - abs(fract(tq) - 0.5)) * dl; let jo = 1.0 - smoothstep(0.006, 0.016 + px, min(tf.x, tf.y)); let id = hash12(floor(tq)); let trot = vec3f(0.335, 0.318, 0.290) * gr * (0.86 + 0.22 * n1) * (1.0 + (id - 0.5) * 0.20 * mo) * (1.0 - 0.30 * jo * mo) * (1.0 + (vnoise(w.xz * 31.0) - 0.5) * 0.14 * fi);
    if (ur) { a = mix(vec3f(0.385, 0.360, 0.320) / vec3f(0.335, 0.318, 0.290) * trot, trot, smoothstep(0.0, 0.2, k)); }
    if (kr > r0 - 2.2 && !ex) { a = trot; } if (kr > r0 && !ex) { a = asph; }
    let mid = abs(kr - (r0 + r1) * 0.5); let us = select(0.55 + 0.45 * smoothstep(0.30, 0.55, vnoise(w.xz * 3.7)), 0.25 + 0.75 * usureV(w.xz, px), amorce()); let pp = abs(abs(lon) - (R9 - 3.0)); let pas = k < r1 && pp < 1.7;
    if (kr > r0 && kr < r1 && !ex) { if (pas && kr > r0 + 0.5 && kr < r1 - 0.5 && fract(kr - r0 + 0.25) < 0.5) { a = mix(a, vec3f(0.60, 0.59, 0.56), 0.80 * us); } else if (!pas && pp > 4.0 && mid < 0.06 + ww * 0.5 && fract(lon / 6.0) < 0.5) { a = mix(a, vec3f(0.60, 0.59, 0.56), 0.72 * us); }
      let eg = vec2f(fract(lon / 31.0) * 31.0 - 9.0, kr - (r0 + r1) * 0.5 - 1.6); let le = length(eg); if (le < 0.36) { a = mix(vec3f(0.075), vec3f(0.13), step(0.5, fract(eg.x * 9.0)) * step(0.5, fract(eg.y * 9.0))) * select(1.0, 0.5, le > 0.31); } }
    if (kr > r1 && !ex) { a = trot; } if (kr > r1 + select(2.0, 200.0, ur)) { a = g; }
    if (ur && k > r1 + 3.0 && k < r1 + 200.0) { let kb = fract(k / 46.0) * 46.0; a = select(trot, asph, kb < 16.0); if (abs(kb - 8.0) < 0.07 + ww * 0.5 && fract(lon / 6.0) < 0.5 && k > r1 + 20.0) { a = mix(a, vec3f(0.6), 0.7 * us); } if (abs(kb - 16.0) < 0.10 || kb < 0.10) { a = vec3f(0.36, 0.35, 0.33); } }
    if (!ex) { let b0 = min(abs(kr - r0 + 0.09), abs(kr - r1 - 0.09)); if (b0 < 0.09) { a = vec3f(0.40, 0.39, 0.365) * (0.85 + 0.3 * n2) * (1.0 - 0.4 * step(0.985, fract(lon))); } else if (kr > r0 && kr < r1) { a = a * (1.0 - 0.42 * (1.0 - smoothstep(0.02, 0.35, min(kr - r0, r1 - kr)))); } }
  } else if (D == 4) {
    var nm = N; var mm = 0.0; a = solMer(w, N, g, r, n1, n2, n3, &nm, &mm); solN = nm; solM = mm;
  } else if (mont5()) {                          // clairiere ; les versants sont poses par montagne()
    a = mix(g, vec3f(0.135, 0.122, 0.046) * (0.6 + 0.75 * n2), 0.16 + 0.42 * smoothstep(0.42, 0.66, n3 * 0.6 + n1 * 0.4));
  } else if (D == 5) {
    let al = smoothstep(60.0, 240.0, w.y + n3 * 90.0); let pe = 1.0 - smoothstep(0.62, 0.86, N.y);
    let roc = vec3f(0.21, 0.20, 0.20) * (0.6 + 0.8 * fbm4(w.xz * 0.03 + w.y * 0.02));
    let alp = mix(vec3f(0.06, 0.10, 0.028), vec3f(0.030, 0.052, 0.026), smoothstep(40.0, 110.0, r) * smoothstep(0.40, 0.55, n3 + 0.2 * n1));
    a = mix(a, alp * (0.7 + 0.6 * n2), smoothstep(20.0, 50.0, r)); a = mix(a, roc, max(al, pe * smoothstep(120.0, 260.0, r)));
    a = mix(a, vec3f(0.86, 0.89, 0.95), smoothstep(185.0, 275.0, w.y + n3 * 120.0 - pe * 110.0));
  } else if (D == 6) {
    let px = pixel(w); let bo = smoothstep(5.0, 24.0, r + n1 * 16.0); let hu = mix(vec3f(0.052, 0.036, 0.021), vec3f(0.030, 0.024, 0.014), n1) * (0.7 + 0.6 * n2);
    a = mix(mix(g, vec3f(0.115, 0.105, 0.040) * (0.6 + 0.75 * n2), 0.15 + 0.35 * smoothstep(0.45, 0.62, n1)), hu, bo); let li = litiere(w.xz, mix(0.05, 0.93, bo) * (0.62 + 0.55 * smoothstep(0.30, 0.62, n1)), px); a = mix(a, li.rgb * (0.72 + 0.5 * n1), li.a);
    a = mix(a, mix(vec3f(0.030, 0.052, 0.012), vec3f(0.072, 0.100, 0.024), n2) * (0.75 + 0.5 * vnoise(w.xz * 23.0) * (1.0 - smoothstep(0.01, 0.05, px))), bo * smoothstep(0.53, 0.61, fbm4(w.xz * 0.19 + 9.0) + 0.10 * (n2 - 0.5)) * 0.92);
    a = mix(a, vec3f(0.030, 0.044, 0.017) * (0.6 + 0.8 * n1), smoothstep(90.0, 220.0, r));
  } else if (D == 7) {
    let v = smoothstep(R0 - 10.0, R0 - 7.0, length(q)); let te = vec3f(0.235, 0.150, 0.090) * (0.7 + 0.6 * n2);
    a = mix(a, mix(te, g, 0.35 * smoothstep(0.45, 0.6, n1)), v * (1.0 - smoothstep(120.0, 190.0, r)));
  }
  if (U.herbe.x > 0.0) { let zh = zoneHe(w.xz); if (zh > 0.003) { let bu = select(0.0, smoothstep(0.47, 0.56, n3 + 0.10 * n1) * smoothstep(55.0, 120.0, r) * (1.0 - 0.75 * smoothstep(250.0, 600.0, r)), D < 2);
    a = mix(a, mix(prairieSol(w), vec3f(0.035, 0.050, 0.022) * (0.7 + 0.6 * n1), bu), zh); if (D == 4) { solN = normalize(mix(solN, N, zh)); solM = solM * (1.0 - zh); } } }
  return max(a, vec3f(0.0));
}
/* batiments : memes matieres que murs(), toits() et piece() dans bpo-ambiance.js. (PAS DE BACKTICK ICI.) */
fn murs(s : i32, a0 : vec3f, w : vec3f, n : vec3f, px : f32) -> vec3f { var a = a0; var T = vec3f(1.0, 0.0, 0.0); if (abs(n.y) <= 0.9) { T = normalize(vec3f(n.z, 0.0, -n.x)); } let h = dot(w, T); let y = w.y; let fi = 1.0 - smoothstep(0.004, 0.03, px); let mo = 1.0 - smoothstep(0.015, 0.09, px);
  if (s < 9 && s != 5 && s != 8) { a = a * (0.88 + 0.20 * fbm4(vec2f(h, y) * 0.5 + w.xz * 0.05)); a = a * (1.0 - 0.13 * smoothstep(0.45, 0.80, vnoise(vec2f(h * 2.1, y * 0.13))) * smoothstep(0.3, 0.6, vnoise(vec2f(h * 0.3, y * 0.2) + 7.0))); a = a * (1.0 - 0.26 * exp(-y * 1.5) * (0.4 + vnoise(vec2f(h * 1.3, 2.0)))); }
  if (s == 1) { a = a * (1.0 + (vnoise(vec2f(h, y) * 38.0) - 0.5) * 0.12 * fi); }
  else if (s == 2) { let r = floor(y / 0.42); let u = h / 1.05 + 0.5 * (r - 2.0 * floor(r * 0.5)); let f = vec2f(fract(u) * 1.05, fract(y / 0.42) * 0.42); let id = hash12(vec2f(floor(u), r)); let j = min(min(f.x, 1.05 - f.x), min(f.y, 0.42 - f.y)); a = a * (1.0 + (id - 0.5) * 0.16 * mo); a = a * (1.0 - 0.42 * (1.0 - smoothstep(0.006, 0.014 + px, j)) * mo); a = a * (1.0 + (vnoise(vec2f(h, y) * 21.0) - 0.5) * 0.14 * fi); }
  else if (s == 3) { let r = floor(y / 0.075); let u = h / 0.23 + 0.5 * (r - 2.0 * floor(r * 0.5)); let f = vec2f(fract(u) * 0.23, fract(y / 0.075) * 0.075); let id = hash12(vec2f(floor(u), r)); let j = min(min(f.x, 0.23 - f.x), min(f.y, 0.075 - f.y)); let m2 = 1.0 - smoothstep(0.012, 0.05, px); a = a * (1.0 + (id - 0.5) * 0.46 * m2); a = mix(a, vec3f(0.42, 0.38, 0.33), 0.75 * (1.0 - smoothstep(0.004, 0.008 + px, j)) * m2 + 0.10 * (1.0 - m2)); }
  else if (s == 5) { let f = abs(fract(y / 0.062) - 0.5) * 2.0; a = a * mix(0.80, 0.52 + 0.56 * f, 1.0 - smoothstep(0.012, 0.04, px)); }
  else if (s == 8) { let u = h / 0.135; let f = min(fract(u), 1.0 - fract(u)) * 0.135; a = a * (1.0 + (hash12(vec2f(floor(u), 3.0)) - 0.5) * 0.34 * mo); a = a * (0.86 + 0.28 * vnoise(vec2f(h * 40.0, y * 1.6))); a = a * (1.0 - 0.6 * (1.0 - smoothstep(0.004, 0.009 + px, f)) * mo); }
  else if (s == 9) { var q = w.xz / vec2f(0.42, 0.28); let r = floor(q.y); q.x = q.x + 0.5 * (r - 2.0 * floor(r * 0.5)); let f = abs(fract(q) - 0.5); a = a * (1.0 + (hash12(floor(q)) - 0.5) * 0.30 * mo); a = a * (1.0 - 0.35 * smoothstep(0.45, 0.49, max(f.x, f.y)) * mo); a = a * (0.86 + 0.28 * fbm4(w.xz * 1.3)); }
  return a; }
fn toits(s : i32, a0 : vec3f, w : vec3f, N : ptr<function, vec3f>, px : f32) -> vec3f { var a = a0; let n = *N; let T = normalize(vec3f(n.z + 1e-5, 0.0, -n.x)); let S = normalize(cross(n, T)); let h = dot(w, T); let l = dot(w, S); let mo = 1.0 - smoothstep(0.02, 0.11, px); a = a * (0.84 + 0.30 * fbm4(vec2f(h, l) * 0.45));
  if (s == 1) { let u = h / 0.215; let r = l / 0.34; let id = floor(vec2f(u, r)); let f = fract(u) - 0.5; let g = fract(r); a = a * (1.0 + (hash12(id) - 0.5) * 0.50 * mo); a = mix(a, vec3f(0.27, 0.22, 0.16), 0.42 * smoothstep(0.35, 0.85, fbm4(vec2f(h, l) * 1.7))); a = a * mix(0.86, (0.50 + 0.62 * cos(f * 3.1)) * (0.72 + 0.28 * smoothstep(0.0, 0.22, min(g, 1.0 - g))), mo); *N = normalize(n + T * f * 1.15 * mo); }
  else if (s == 2) { let r = floor(l / 0.17); let u = h / 0.23 + 0.5 * (r - 2.0 * floor(r * 0.5)); let g = fract(l / 0.17); let f = min(fract(u), 1.0 - fract(u)); a = a * (1.0 + (hash12(vec2f(floor(u), r)) - 0.5) * 0.42 * mo); a = a * (1.0 - 0.40 * (1.0 - smoothstep(0.02, 0.10, min(g, f))) * mo); }
  else { let f = abs(fract(h / 0.62) - 0.5) * 0.62; a = a * (0.92 + 0.16 * vnoise(vec2f(h * 3.0, l * 0.35))); a = a * (1.0 + 0.35 * (1.0 - smoothstep(0.012, 0.025 + px, f)) * mo - 0.35 * smoothstep(0.02, 0.03, f) * (1.0 - smoothstep(0.04, 0.06 + px, f)) * mo); }
  return a; }
fn halo1(lon : f32, k : f32, R : f32) -> f32 { let u = U.eau.w > 2.5; let p = 9.0 * max(1.0, R / 45.0); let pe = select(22.0, 2.0 * p, u); let x = lon + R - select(-6.0, 1.5 * p - 7.9, u); let n = clamp(floor(x / pe + 0.5), 0.0, floor((2.0 * R + select(13.0, 15.8 - 1.5 * p, u)) / pe)); let dx = x - n * pe; let dk = k - select(8.65, 9.6, u); let c = 6.1 / sqrt(dx * dx + dk * dk + 37.0); return c * c * c * c; }
fn halo(q : vec2f) -> f32 { let R = U.eau.z - 14.0; if (R > 140.0) { return 0.0; } return halo1(q.x, abs(q.y) - R, R) + halo1(q.y, abs(q.x) - R, R); }
fn piece(s : i32, uv : vec2f, se : f32, n : vec3f, V : vec3f) -> vec3f { let a1 = fract(se * 17.3); let a2 = fract(se * 61.7); let a3 = fract(se * 139.1); let bo = s == 7; let di = select(vec2f(1.2, 2.0), vec2f(3.4, 2.5), bo); let T = vec3f(n.z, 0.0, -n.x); let r = vec3f(-dot(V, T) + 1e-4, -V.y + 1e-4, max(dot(V, n), 0.06));
  let p = vec3f(uv * di, 0.0); let hi = vec3f(di.x + 0.7 + a2, di.y + 0.35, select(2.4 + 2.4 * a3, 3.4, bo)); let lo = vec3f(-0.7 - a1, select(-0.75, -0.42, bo), -9.0); let t3 = max((lo - p) / r, (hi - p) / r); let t = min(t3.x, min(t3.y, t3.z)); let q = p + r * t; let mu = mix(vec3f(0.62, 0.57, 0.49), vec3f(0.46, 0.50, 0.50), step(0.6, a1));
  var c = mu * 0.82; if (t3.y <= t) { c = select(vec3f(0.27, 0.17, 0.095), vec3f(0.74, 0.73, 0.70), r.y > 0.0); } else if (t3.z <= t) { c = mu;
    if (bo && a1 > 0.35) { let k = q.xy * vec2f(5.5 + 3.0 * a3, 2.1); let id = floor(k); let f = fract(k); let e1 = hash12(id + a1 * 50.0); let e2 = hash12(id + 9.0); let pr = mix(mix(vec3f(0.50, 0.36, 0.22), vec3f(0.22, 0.27, 0.30), step(0.55, e1)), mix(vec3f(0.62, 0.57, 0.47), vec3f(0.42, 0.13, 0.09), step(0.72, e2)), step(0.5, e2)) * (0.55 + 0.6 * hash12(id + 4.0)); c = mix(vec3f(0.30, 0.215, 0.14) * (0.75 + 0.3 * f.y), pr, step(0.10, f.x) * step(f.x, 0.90) * step(0.07, f.y) * step(f.y, 0.30 + 0.55 * hash12(id + 17.0)) * step(0.16, hash12(id + 31.0))); c = mix(c, vec3f(0.46, 0.34, 0.22), step(f.y, 0.07)); }
    else if (bo) { let e = abs(fract(q.xy * vec2f(0.8, 0.55) + vec2f(a2, 0.2)) - 0.5); c = mix(c, vec3f(0.16, 0.15, 0.15) + 0.35 * vec3f(a3, a2, a1 * 2.0) * 0.7, step(e.x, 0.26) * step(e.y, 0.27)); }
    else { let g = q.xy - vec2f(di.x * (0.2 + 0.5 * a2), 0.35); c = mix(c, mix(vec3f(0.20, 0.13, 0.08), vec3f(0.17, 0.20, 0.24), a3), step(abs(g.x), 0.75) * step(g.y, 0.15 + 0.3 * a1)); let e = abs(g - vec2f(0.1, 1.0)); c = mix(c, vec3f(0.12 + 0.4 * a3, 0.22, 0.28), step(e.x, 0.32) * step(e.y, 0.24)); } }
  let ja = ambSol(n); let la = U.lightN.z; let nu = vec3f(1.0, 0.63, 0.33) * la; let al = step(0.46, a2); let bl = vec3f(0.10, 0.085, 0.065) * (1.0 - la) * 3.0 + nu * 1.15;
  c = c * (ja * select(0.42, 0.62, bo) * exp(-q.z * 0.50) + select(nu * al * (0.45 + 0.75 * a3), bl, bo) * (0.65 + 0.35 * clamp(q.y / di.y, 0.0, 1.0)));
  let lv = ja * 0.42 + U.sunCol.rgb * U.sunCol.w * max(dot(n, U.sun.xyz), 0.0) * 0.10 + nu * al * 0.42;
  if (!bo) { let wv = 0.10 + 0.24 * a3; let m = step(0.34, a1) * max(1.0 - smoothstep(wv - 0.01, wv + 0.01, uv.x), smoothstep(1.0 - wv - 0.01, 1.0 - wv + 0.01, uv.x)); c = mix(c, vec3f(0.78, 0.75, 0.69) * (0.76 + 0.20 * sin(uv.x * 88.0 + sin(uv.y * 3.0) * 1.2)) * lv, m * 0.94); let dr = step(0.70, a2) * (0.12 + 0.55 * a1); c = mix(c, vec3f(0.74, 0.72, 0.66) * (0.90 + 0.10 * sin(uv.y * 170.0)) * lv, smoothstep(1.0 - dr, 1.0 - dr + 0.006, uv.y)); }
  return c; }
fn caus(p : vec2f) -> f32 {
  let te = U.eau.x; var r = 0.0;
  for (var i = 0; i < 2; i = i + 1) {
    let fi = f32(i); var q = p * (2.3 + fi * 0.9) + vec2f(te * 0.22, -te * 0.17) * (fi * 1.6 - 0.6);
    q = q + 0.55 * vec2f(vnoise(q * 0.9 + te * 0.25), vnoise(q * 0.9 + 4.0 - te * 0.2));
    let c = floor(q); var m = 9.0;
    for (var y = -1; y <= 1; y = y + 1) { for (var x = -1; x <= 1; x = x + 1) {
      let g = c + vec2f(f32(x), f32(y)); let e = g + vec2f(hash12(g), hash12(g + 7.0)) * 0.8 + 0.1 - q; m = min(m, dot(e, e)); } }
    r = r + pow(m, 1.7) * 1.9;
  }
  return r;
}
fn ridesBassin(p : vec2f) -> vec2f {
  let te = U.eau.x; let ea = U.eau.y; var g = vec2f(0.0);
  for (var i = 0; i < 5; i = i + 1) { let f = f32(i); let a = f * 2.1 + 0.6; let k = 2.1 * pow(1.62, f); let d = vec2f(cos(a), sin(a));
    let q = p + 0.25 * vec2f(vnoise(p * 1.3 + f), vnoise(p * 1.3 + f + 8.0)); g = g + d * cos(dot(q, d) * k + te * (0.7 + 0.32 * f)) * 0.012; }
  g = g + vec2f(0.8, 0.6) * cos(dot(p, vec2f(0.8, 0.6)) * 1.15 + te * 0.95) * 0.011 + vec2f(-0.5, 0.86) * cos(dot(p, vec2f(-0.5, 0.86)) * 0.8 - te * 0.7) * 0.009;
  return (g + (vec2f(vnoise(p * 9.0 + te * 0.9), vnoise(p * 9.0 + 5.0 - te * 0.8)) - 0.5) * 0.022) * (0.12 + ea * (1.6 + 2.6 * ea));
}
fn lampesEn(p : vec3f, n : vec3f) -> vec3f {
  var c = vec3f(0.0); let nL = u32(U.lightN.x + 0.5);
  for (var li = 0u; li < nL; li = li + 1u) {
    let La = lights[li * 2u]; let Lb = lights[li * 2u + 1u]; let toL = La.xyz - p; let dist = length(toL);
    if (dist > 1e-4) { let l2 = toL / dist; let nd = dot(n, l2);
      if (nd > 0.0) { let sh = traverse(p, l2, dist - 1e-2, true); if (!sh.hit) { c = c + nd * Lb.rgb * Lb.w / (dist * dist + La.w * La.w) / PI; } } }
  }
  return c;
}

struct Hit { t : f32, p : vec3f, n : vec3f, mat : i32, hit : bool, bary : vec2f, tri : i32 };

fn triHit(ro : vec3f, rd : vec3f, i : u32, tmax : f32) -> vec4f {
  // renvoie (t, matIndexAsF32, u, v) ; t<0 si pas de hit — u/v = barycentriques (poids de b et c)
  let a = tris[i * 3u].xyz;
  let b = tris[i * 3u + 1u].xyz;
  let c = tris[i * 3u + 2u].xyz;
  let e1 = b - a; let e2 = c - a;
  let pv = cross(rd, e2); let det = dot(e1, pv);
  if (abs(det) < 1e-9) { return vec4f(-1.0, 0.0, 0.0, 0.0); }
  let inv = 1.0 / det; let tv = ro - a;
  let u = dot(tv, pv) * inv; if (u < 0.0 || u > 1.0) { return vec4f(-1.0, 0.0, 0.0, 0.0); }
  let qv = cross(tv, e1); let v = dot(rd, qv) * inv; if (v < 0.0 || u + v > 1.0) { return vec4f(-1.0, 0.0, 0.0, 0.0); }
  let t = dot(e2, qv) * inv;
  if (t < 1e-4 || t > tmax) { return vec4f(-1.0, 0.0, 0.0, 0.0); }
  return vec4f(t, tris[i * 3u].w, u, v);
}

fn slab(ro : vec3f, invD : vec3f, lo : vec3f, hi : vec3f, tmax : f32) -> f32 {
  let t0 = (lo - ro) * invD; let t1 = (hi - ro) * invD;
  let tsm = min(t0, t1); let tbg = max(t0, t1);
  let tn = max(max(tsm.x, tsm.y), tsm.z);
  let tf = min(min(tbg.x, tbg.y), tbg.z);
  if (tf >= max(tn, 0.0) && tn < tmax) { return tn; } return INF;
}

var<private> coupe : f32 = 0.0;   // 1 = rayon de caméra ou lumière du ciel : les bâtiments effacés devant l'œil sont ignorés
fn traverse(ro : vec3f, rd : vec3f, tmax : f32, occ : bool) -> Hit {
  var h : Hit; h.hit = false; h.t = tmax;
  let invD = 1.0 / rd;
  var stack : array<i32, 40>; var sp = 0; stack[0] = 0; sp = 1;
  loop {
    if (sp <= 0) { break; }
    sp = sp - 1; let ni = stack[sp];
    let n0 = nodes[u32(ni) * 2u]; let n1 = nodes[u32(ni) * 2u + 1u];
    if (slab(ro, invD, n0.xyz, n1.xyz, h.t) >= INF) { continue; }
    let count = i32(n1.w + 0.5);
    if (count > 0) {
      let first = i32(n0.w + 0.5);
      for (var k = 0; k < count; k = k + 1) {
        let r = triHit(ro, rd, u32(first + k), h.t);
        if (r.x > 0.0) {
          let mi = i32(r.y);
          /* FEUILLAGE (mode 4) : la carte n'existe qu'aux texels opaques de sa
             tuile — testé à l'alpha du point d'impact, pour la CAMÉRA comme
             pour les OMBRES (rnd stochastique : converge en douceur). */
          var trou = false;
          let mdT = mats[u32(mi) * 3u + 1u].w;
          if (mdT > 7.5 && mdT < 8.5) { trou = percee(ro + rd * r.x); }                          // terrain percé (bassins)
          else if (mdT > 13.5) { trou = cote((ro + rd * r.x).xz - U.cen.xy) < 1.0; }             // mer : rien sur la terre ferme
          else if (mdT > 9.5 && mdT < 12.5) { trou = coupe > 0.5 && mats[u32(mi) * 3u + 2u].w < -8.0; }   // bâtiment devant la caméra, effacé comme dans la vue
          else if (mdT > 3.5 && mdT < 8.5) {
            let layer = i32(mats[u32(mi) * 3u + 2u].w + 0.5) - 1;
            if (layer >= 0/*MASQUES:OU*/) {
              let uvh = uvAt(u32(first + k), r.zw);
              /*MASQUES:TUILE*/
              /* la DECOUPE reste au niveau 0 : moyenner l'alpha d'une meche
                 de cheveux ou d'une grille de calandre dissoudrait la
                 silhouette au lieu de l'adoucir. */
              let aH = textureSampleLevel(vtex, gsamp, uvh/*MASQUES:UV*/, layer/*MASQUES:COUCHE*/, 0.0).a;
              trou = (rnd()/*MASQUES:SEUIL*/ > aH);
            }
          }
          if (occ && decor() && mats[u32(mi) * 3u + 1u].y < 0.999) { trou = true; }              // vitrages et eau laissent passer le soleil, comme dans la vue
          if (!trou) {
            h.hit = true; h.t = r.x; h.mat = mi;
            if (occ) { return h; }
            let ii = u32(first + k);
            let a = tris[ii * 3u].xyz; let b = tris[ii * 3u + 1u].xyz; let c = tris[ii * 3u + 2u].xyz;
            h.n = normalize(cross(b - a, c - a));
            h.p = ro + rd * r.x;
            h.bary = r.zw; h.tri = i32(ii);
          }
        }
      }
    } else {
      let li = i32(n0.w + 0.5); let ri = rights[ni];
      if (sp < 38) { stack[sp] = li; sp = sp + 1; stack[sp] = ri; sp = sp + 1; }
    }
  }
  return h;
}

fn onb(n : vec3f) -> mat3x3f {
  let s = select(-1.0, 1.0, n.z >= 0.0);
  let a = -1.0 / (s + n.z); let b = n.x * n.y * a;
  let t = vec3f(1.0 + s * n.x * n.x * a, s * b, -s * n.x);
  let bt = vec3f(b, s + n.y * n.y * a, -n.y);
  return mat3x3f(t, bt, n);
}
fn cosineDir(n : vec3f) -> vec3f {
  let r1 = rnd(); let r2 = rnd(); let r = sqrt(r1); let phi = 2.0 * PI * r2;
  let d = vec3f(r * cos(phi), r * sin(phi), sqrt(1.0 - r1));
  return onb(n) * d;
}
fn fresnel(cosT : f32, F0 : vec3f) -> vec3f { return F0 + (vec3f(1.0) - F0) * pow(1.0 - cosT, 5.0); }

fn sampleSun() -> vec3f {
  // direction dans un petit cône autour du soleil
  let sd = normalize(U.sun.xyz);
  let ct = 1.0 - rnd() * (1.0 - cos(U.sun.w));
  let st = sqrt(1.0 - ct * ct); let phi = 2.0 * PI * rnd();
  let l = vec3f(cos(phi) * st, sin(phi) * st, ct);
  return onb(sd) * l;
}

fn sunDisk(d : vec3f) -> vec3f {
  /* RAYON VISIBLE != RAYON D'ECHANTILLONNAGE (23/08). U.sun.w pilote le cone
     d'ombre : l'elargir adoucit les ombres, ce qu'on veut d'un ciel couvert.
     Mais le MEME angle dessinait le disque, qui atteignait 19 deg de diametre
     sur un crepuscule — signale par AL. Le vrai soleil en fait 0,53.
       · ciel PHOTO (skyTop.w) : aucun disque synthetique. L'image contient deja
         son soleil, photographie, et a la bonne place puisque chaque panorama
         est roule pour l'aligner sur celui du moteur ;
       · degrade procedural : disque plafonne a 0,010 rad de rayon. Plus petit,
         il s'aliase a faible nombre d'echantillons.
     AUCUN EFFET SUR L'ECLAIRAGE : sunDisk n'est ajoute que pour les rayons
     speculaires (voir le drapeau spec), l'eclairage direct passe par sampleSun,
     qui garde U.sun.w entier. Ombres et intensite inchangees.
     (PIEGE MAISON : PAS DE BACKTICK ici — ce commentaire vit dans un template
     literal JS, un backtick le fermerait et casserait tout le fichier.) */
  if (U.skyTop.w > 0.5) { return vec3f(0.0); }
  let rv = min(U.sun.w, 0.010);
  if (dot(normalize(d), normalize(U.sun.xyz)) > cos(rv)) {
    return U.sunCol.rgb * U.sunCol.w * 3.0;
  }
  return vec3f(0.0);
}
fn radiance(roIn : vec3f, rdIn : vec3f) -> vec3f {
  var ro = roIn; var rd = rdIn;
  var thr = vec3f(1.0); var L = vec3f(0.0);
  var spec = true;                              // le rayon précédent était-il spéculaire ?
  let bounces = i32(U.dims.w + 0.5);
  let amb = decor(); var sousEau = false; var yEau = 0.0; var gain = 1.0;   // gain : ambiance de la vue (plus claire a l'ombre qu'un ciel strict)
  for (var b = 0; b < bounces; b = b + 1) {
    coupe = select(0.0, U.cen.z, amb && (b == 0 || !spec));   // et la lumiere du ciel : le sol degage ne reste pas noir
    let h = traverse(ro, rd, INF, false);
    coupe = 0.0;
    /*PLUS:FILETS*/
    if (!h.hit) {
      var sky = skyColor(rd);
      if (amb) { if (spec) { sky = ambSky(rd); if (b > 0) { sky = min(sky, vec3f(14.0)); } } else { sky = mix(sky, vec3f(dot(sky, vec3f(0.3, 0.59, 0.11))), 0.25 * step(1.05, gain)) * gain; } }
      else if (spec) { sky = sky + sunDisk(rd); }    // soleil visible seulement pour les rayons spéculaires (évite le double comptage du NEE)
      L = L + thr * sky; break;
    }
    let ng = h.n;
    /* NORMALE LISSEE pour l'ombrage, GEOMETRIQUE pour les decalages de rayon.
       Trois precautions, chacune pour un defaut connu (voir l'en-tete du patch
       Standalone/patch-normales-lissees.py) : repli si le triangle n'a pas de
       normales de sommet ; alignement sur la geometrique, car un maillage a
       faces retournees fournit des normales opposees ; et ng conserve plus bas
       pour decider ou un rayon repart, sinon on obtient des points noirs pres
       des aretes. */
    var ns = nrmAt(u32(h.tri), h.bary);
    if (dot(ns, ns) < 0.5) { ns = ng; }
    else if (dot(ns, ng) < 0.0) { ns = -ns; }
    var n = ns; if (dot(n, rd) > 0.0) { n = -n; }
    let m0 = mats[u32(h.mat) * 3u]; let m1 = mats[u32(h.mat) * 3u + 1u]; let m2 = mats[u32(h.mat) * 3u + 2u];
    var albedo = m0.rgb; let metal = m0.w; var rough = m1.x; let alpha = m1.y; let ior = m1.z;
    if (amb) {
      if (sousEau) {                                   // trajet dans l'eau : absorption
        let la = lac(h.p.xz); let ab = exp(-h.t * select(vec3f(0.34, 0.075, 0.045), vec3f(0.42, 0.165, 0.150), la)); L = L + thr * (1.0 - ab) * ambHaut() * select(vec3f(0.02, 0.075, 0.085), vec3f(0.012, 0.045, 0.043), la); thr = thr * ab;
      } else if (spec) {                               // brume
        let f = brumeF(h.p, rd, h.t); L = L + thr * f * ambBase(normalize(vec3f(rd.x, max(rd.y, 0.015), rd.z))) * 0.92; thr = thr * (1.0 - f);
      }
      let sc = U.sunCol.rgb * U.sunCol.w; let sol = U.sun.xyz; let jour = (sc.r + sc.g + sc.b) > 1e-4;
      let md = m1.w; let vc = vec3f(nrms[u32(h.tri) * 3u].w, nrms[u32(h.tri) * 3u + 1u].w, nrms[u32(h.tri) * 3u + 2u].w);
      if (md > 5.5 && md < 7.5) {                      // FEUILLAGE teinté (6) et BRINS d'herbe (7)
        let brin = md > 6.5; var nR = nrmAt(u32(h.tri), h.bary); if (brin && dot(nR, rd) > 0.0) { nR = -nR; } var al = vc; let ly = i32(m2.w + 0.5) - 1; let coni = !brin && rough < 0.7; var tv = 1.0; var br = 0.0;
        if (ly >= 0) { let t3 = u32(h.tri) * 3u; let ld = lodAt(u32(h.tri), h.p, ng, rd, f32(textureDimensions(vtex).x)); let tf = textureSampleLevel(vtex, gsamp, uvAt(u32(h.tri), h.bary), ly, ld).rgb; let gg = tf.r;
          /* mêmes feuilles que la vue (FS_VEG) : nuance, bois du rameau, pente du limbe dans le repère de la carte */
          let ty = round((rough - select(0.9, 0.5, coni)) * 1000.0); let fleur = ty == 5.0; let aig = ty == 0.0 || ty == 3.0 || ty == 6.0 || ty == 7.0 || ty == 12.0; let bois = 1.0 - smoothstep(0.10, 0.155, gg);
          al = al * (0.34 + gg) * select(select(mix(vec3f(0.80, 0.92, 1.18), vec3f(1.05, 1.0, 0.80), gg), mix(vec3f(0.80, 0.92, 1.10), vec3f(1.02, 1.0, 0.86), gg), aig), vec3f(0.80), fleur); al = mix(al, select(vec3f(0.088, 0.064, 0.046), vec3f(0.60, 0.38, 0.05), fleur), bois);
          let e1 = tris[t3 + 1u].xyz - tris[t3].xyz; let e2 = tris[t3 + 2u].xyz - tris[t3].xyz; let d1 = uvs[t3 + 1u] - uvs[t3]; let d2 = uvs[t3 + 2u] - uvs[t3]; let de = d1.x * d2.y - d2.x * d1.y; let sg = select(-1.0, 1.0, de > 0.0);
          let p = tf.gb * 2.0 - 1.0; nR = normalize(nR + 0.95 * (normalize((e1 * d2.y - e2 * d1.y) * sg) * p.x + normalize((e2 * d1.x - e1 * d2.x) * sg) * p.y));
          tv = (0.45 + gg) * (1.0 - bois); br = select(select(select(0.25, 0.12, fleur), 0.62, ty == 1.0 || ty == 2.0 || (ty > 7.5 && ty < 13.5)), 1.0, ty == 11.0) * (1.0 - bois) / (1.0 + ld * ld * 0.35); }
        let ecart = select(0.12, 0.015, brin); let po = h.p + nR * ecart;
        if (jour) {
          let ld = sampleSun(); let mu = max(dot(rd, sol), 0.0); var k = vec3f(0.0);
          if (brin) { let nl = dot(nR, sol); k = vec3f(max(nl, 0.0) / PI) + vec3f(1.12, 1.02, 0.62) * (max(-nl, 0.0) * 0.32 + 0.044 + pow(mu, 5.0) * 0.24); }   // la lumiere traverse le brin, comme dans la vue
          else if (coni) { k = vec3f(max(dot(nR, sol) * 0.7 + 0.3, 0.0) / PI * 1.15) + vec3f(0.80, 0.85, 0.35) * (pow(mu, 5.0) * 0.16 + 0.025) * 0.7 * tv; }   // coniferes : peu translucides
          else { k = vec3f(max(dot(nR, sol) * 0.7 + 0.3, 0.0) / PI * 1.15) + vec3f(1.1, 0.95, 0.35) * (pow(mu, 5.0) * 0.55 + 0.07 + 0.10 * max(-dot(nR, sol), 0.0)) * 0.7 * tv; }
          var bri = 0.0; if (br > 0.02 && dot(nR, sol) > 0.0) { let e = mix(12.0, 30.0, br); bri = pow(max(dot(nR, normalize(sol - rd)), 0.0), e) * (e + 2.0) * 0.0042 * br; }   // cuticule
          let sh = traverse(select(po, h.p, brin) + ld * 0.01, ld, INF, true); if (!sh.hit) { L = L + thr * sc * (al * k + bri); }
        }
        L = L + thr * al * lampesEn(po, nR); let mince = ly >= 0 && !coni; let tra = mince && rnd() < 0.23;   // une feuille laisse aussi passer la lumière du ciel
        thr = thr * al * select(1.0, 1.3, mince) * select(vec3f(1.0), vec3f(1.0, 1.07, 0.67), tra); rd = cosineDir(select(select(nR, -nR, tra), normalize(nR + vec3f(0.0, 0.8, 0.0)), brin)); ro = select(po, h.p - nR * ecart, tra); spec = false; if (gain < 1.05) { gain = 1.5; }
        if (b > 2) { let q = clamp(max(thr.x, max(thr.y, thr.z)), 0.05, 0.95); if (rnd() > q) { break; } thr = thr / q; }
        continue;
      }
      if (md > 12.5 && md < 13.5) {                    // EAU du bassin
        if (rd.y > 0.0) { sousEau = false; ro = h.p + rd * 1e-3; spec = false; continue; }
        let far = length(U.camPos.xyz - h.p); let gE = ridesBassin(h.p.xz) / (1.0 + far * 0.016); let nE = normalize(vec3f(-gE.x, 1.0, -gE.y));
        let F = 0.02 + 0.98 * pow(1.0 - max(dot(nE, -rd), 0.0), 5.0);
        if (rnd() < F) { var rr = reflect(rd, nE); rr.y = abs(rr.y); rd = normalize(rr); ro = h.p + vec3f(0.0, 1e-3, 0.0); }
        else { rd = normalize(refract(rd, nE, 0.75)); ro = h.p - vec3f(0.0, 1e-3, 0.0); sousEau = true; yEau = h.p.y; }
        spec = true; continue;
      }
      if (md > 13.5) {                                 // MER
        let te = U.eau.x; let ea = U.eau.y; let p = h.p.xz; let q = p - U.cen.xy; let s = cote(q); let V = -rd; let far = length(U.camPos.xyz - h.p); let pf = pixel(h.p) / max(sqrt(max(V.y, 0.0)), 0.08); let cp = smoothstep(40.0, 120.0, capK(q));
        let vent = fbm4(q * 0.0075 + te * 0.004); let A = (0.35 + ea * 1.5) * (0.62 + 0.80 * vent) * (0.45 + 0.55 * smoothstep(4.0, 45.0, s)); let mer = vec2f(-0.80, -0.60);
        if (s < 10.5 && rnd() >= smoothstep(3.4, 5.0, s) * smoothstep(3.6, 8.6, s + (fbm4(p * 1.6 + te * 0.12) - 0.5) * 3.0)) { ro = h.p; continue; }   // la lame se fond dans la nappe du rivage
        var g = vec2f(0.0); var w = p + 3.4 * vec2f(vnoise(p * 0.037), vnoise(p * 0.037 + 17.0)); var va = 0.0; var ht = 0.0;
        for (var i = 0; i < 26; i = i + 1) { let f = f32(i); let k = 0.131 * pow(1.232, f); let x = pf * k * 0.42; let fa = 1.0 / (1.0 + x * x * x); let st = (0.0165 + 0.0165 * smoothstep(2.0, 12.0, f)) * (1.0 + 0.7 * (1.0 - smoothstep(0.35, 1.1, k)));
          if (fa > 0.02) { let an = (fract(f * 0.618034 + 0.13) - 0.5) * (1.5 + 0.055 * f) + 0.22 * sin(f * 2.3); let d = mat2x2f(cos(an), sin(an), -sin(an), cos(an)) * (-mer);
            let pq = 0.35 + 1.3 * vnoise(w * k * 0.085 * vec2f(1.0, 1.27) + vec2f(f * 7.3, f * 3.1 - te * 0.05)); let ph = dot(w, d) * k - te * sqrt(9.8 * k) * 0.62 + f * f * 1.93 + f * 4.1 + pq * 4.2; let e = exp(sin(ph) - 1.0); let c0 = cos(ph) * e;
            g = g + d * c0 * pq * st * 1.7 * fa; w = w - d * c0 * pq * 0.16 / k; ht = ht + e * pq * fa * step(k, 0.75) * 0.15; }
          va = va + st * st * 0.62 * (1.0 - fa * fa); }
        g = g + (vec2f(vnoise(p * 2.9 + te * 0.9), vnoise(p * 2.9 + 9.0 - te * 0.8)) - 0.5) * 0.13 * exp(-far * 0.03);
        let al = dot(q, vec2f(0.6, -0.8)); let ph = s / 10.5 + te * 0.105 + (vnoise(q * 0.030) - 0.5) * 1.5 + (fbm4(p * 0.55 + te * 0.05) - 0.5) * 0.24 + (vnoise(p * 3.1) - 0.5) * 0.035; let id = floor(ph); let f = ph - id; let zo = smoothstep(2.4, 5.0, s) * (1.0 - smoothstep(15.0, 31.0, s)) * (1.0 - 0.6 * cp); let sg = smoothstep(0.30, 0.55, vnoise(vec2f(al * 0.040 + id * 5.7, id * 7.3))) * zo * (0.55 + 0.55 * ea); let sf = smoothstep(0.30, 0.55, vnoise(vec2f(al * 0.040 + (id + 1.0) * 5.7, (id + 1.0) * 7.3))) * zo * (0.55 + 0.55 * ea);
        g = g + mer * (0.42 * exp(-(1.0 - f) * 8.0) * sf - 0.12 * exp(-f * 6.0) * sg) / max(A, 0.25); g = g * A;
        let nM = normalize(vec3f(-g.x, 1.0, -g.y)); let sig = 0.0016 + va * A * A + 0.0012 * vent; let NV = max(dot(nM, V), 0.0); let fr = min(0.02 + 0.98 * pow(1.0 - min(1.0, NV + sqrt(sig) * 0.55), 5.0), 0.80);
        let am = ambHaut() + sc * max(sol.y, 0.0) * 0.28; let Vy = max(V.y, 0.0);
        let dep = clamp(pow(max(s + 6.0, 0.0), 1.15) * 0.085 - 1.05, 0.0, 5.9) + max(0.0, s - 36.0) * 0.055; let cr = sqrt(1.0 - (1.0 - Vy * Vy) * 0.565); let fo = p - V.xz / max(Vy, 0.12) * min(dep, 3.0) * 0.35; let tr = exp(-dep * (1.0 + 1.0 / cr) * vec3f(0.40, 0.082, 0.062));
        let cau = pow(max(cre(vnoise(fo * 1.5 + te * 0.35) * 0.5 + vnoise(fo * 2.3 - te * 0.28) * 0.5), 0.0), 5.0) * exp(-dep * 0.45) * exp(-far * 0.02);
        let fd = mix(vec3f(0.50, 0.43, 0.30) * (0.80 + 0.30 * vnoise(fo * 0.5)) * (1.0 + 0.9 * cau * max(sol.y, 0.0)), vec3f(0.030, 0.044, 0.026), max(smoothstep(0.47, 0.57, fbm4(q * 0.040 + 20.0)) * smoothstep(1.6, 3.2, dep), cp * 0.8 * smoothstep(0.40, 0.55, fbm4(q * 0.09))));
        var bd = fd * tr + vec3f(0.0065, 0.050, 0.082) * (1.0 - tr); bd = (bd + vec3f(0.010, 0.105, 0.088) * (ht * 0.10 * A * smoothstep(0.0, 0.5, 1.0 - Vy) + sf * exp(-(1.0 - f) * 6.0) * 0.9)) * am * clamp(1.0 + 1.25 * dot(g, normalize(sol.xz + 1e-4)) + 0.55 * (ht - 0.42), 0.5, 1.7);
        let H = normalize(sol + V); let nh = clamp(dot(nM, H), 0.05, 1.0); let t2 = (1.0 - nh * nh) / (nh * nh); let hv = 0.02 + 0.98 * pow(1.0 - clamp(dot(H, V), 0.0, 1.0), 5.0); let gl = sc * min(exp(-t2 / (2.0 * sig)) / (25.0 * sig * nh * nh * nh * nh) * hv / max(Vy, 0.06) * max(sol.y + 0.05, 0.0), 2.6);
        let pe = p + vec2f(vnoise(p * 0.7 + te * 0.10), vnoise(p * 0.7 + 5.0 - te * 0.08)) * 0.6; let la = mix(smoothstep(0.70, 0.97, max(cre(vnoise(pe * 2.9)), cre(vnoise(pe * 6.3 + 3.0)) * 0.95)), 0.34, smoothstep(0.04, 0.24, pf)) * (0.18 + 1.05 * smoothstep(0.36, 0.62, fbm4(p * 0.42 - te * 0.03))); let nE = fbm4(p * 1.6 + te * 0.12);
        var ec = sg * (1.15 * exp(-f * 12.0) * smoothstep(0.28, 0.50, nE + 0.12) + 0.80 * exp(-f * 2.4) * la) + sf * exp(-(1.0 - f) * 30.0) * (0.30 + 0.70 * smoothstep(0.34, 0.58, nE + 0.06)) * (0.45 + 0.75 * la) + (1.0 - smoothstep(3.0, 9.0, s)) * la * 0.60 * (1.0 - cp);
        ec = ec + cp * (1.0 - smoothstep(1.5, 7.0 + 3.0 * sin(te * 0.5 + al * 0.05), s)) * smoothstep(0.34, 0.60, nE + 0.10) + smoothstep(0.70, 0.80, fbm4(vec2f(dot(p, mer), dot(p, vec2f(0.6, -0.8)) * 0.45) * 0.11 + te * vec2f(0.05, 0.01)) * 0.75 + nE * 0.30) * smoothstep(60.0, 140.0, s) * smoothstep(0.25, 0.9, ea) * 0.8; ec = ec + smoothstep(0.62, 1.05, ht * (0.55 + 0.9 * vent) + (nE - 0.5) * 0.5) * smoothstep(0.35, 0.95, ea) * smoothstep(26.0, 60.0, s) * (0.35 + 0.65 * la); ec = clamp(ec, 0.0, 1.0) * 0.90;
        L = L + thr * (mix(bd * (1.0 - fr), vec3f(0.80, 0.84, 0.86) * am, ec) + (1.0 - ec) * gl);
        thr = thr * fr * (1.0 - ec); let jr = sqrt(-2.0 * min(sig, 0.03) * log(max(rnd(), 1e-4))); let ja = 6.2831853 * rnd(); var rm = reflect(rd, normalize(vec3f(-g.x + jr * cos(ja), 1.0, -g.y + jr * sin(ja)))); rm.y = abs(rm.y) + 0.015 + sqrt(sig) * 0.8; rd = normalize(rm); ro = h.p + vec3f(0.0, 0.01, 0.0); spec = false; continue;
      }
      if (md > 7.5 || sousEau) {                       // TERRAIN, ECORCE, BATI, et tout ce qui est sous l'eau : diffus
        var al = albedo; var em = vec3f(0.0); var ombreV = 1.0; var roN = 0.0; let ly9 = i32(m2.w + 0.5) - 1; let pxN = pixel(h.p) / max(0.25, abs(dot(n, rd)));
        if (studio() && md < 8.5 && md > 7.5) {        // cyclo : blanc de plateau, ombre portee et ombre de contact
          let po9 = h.p + n * 3e-3; var s9 = 1.0; if (n.y > 0.5 && traverse(po9, sampleSun(), INF, true).hit) { s9 = 0.0; } var a9 = 1.0; if (traverse(po9, cosineDir(n), 1.6, true).hit) { a9 = 0.62; }
          var c9 = BLANC * (0.42 + 0.58 * s9) * a9; if (U.eau.w > 9.5) { let g9 = cyG(h.p); c9 = c9 * (1.0 - max(trait9(g9, pxN, 1.0, 0.007) * 0.50, trait9(g9, pxN, 5.0, 0.015) * 0.72)); }
          L = L + thr * (c9 + lampesEn(po9, n) * 0.8); break; }
        if (md < 5.5) {                                // objet immergé : couleur de sa tuile s'il en a une
          let ly = i32(m2.w + 0.5) - 1; if (md > 3.5 && ly >= 0) { let ld = lodAt(u32(h.tri), h.p, ng, rd, f32(textureDimensions(vtex).x)); al = pow(textureSampleLevel(vtex, gsamp, uvAt(u32(h.tri), h.bary), ly, ld).rgb, vec3f(2.2)); }
        }
        else if (md < 8.5) { if (i32(U.eau.w + 0.5) == 4 && n.y < 0.0) { n = -n; } solM = 0.0; al = solDecor(h.p, n); { let Dh = i32(U.eau.w + 0.5); if (Dh == 2 || Dh == 3) { em = al * vec3f(1.0, 0.66, 0.34) * U.lightN.z * halo(h.p.xz - U.cen.xy) * 1.7; } }
          if (i32(U.eau.w + 0.5) == 4) { n = solN; if (solM > 0.004) { var r4 = reflect(rd, n); r4.y = abs(r4.y) + 0.02; let f4 = (0.02 + 0.75 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0)) * solM; al = al * (1.0 - f4); em = ambBase(normalize(r4)) * f4; } }
          if (perso()) { mP = demele(vc, h.bary); ombreV = mP.x; if (n.y < 0.0) { n = -n; } let q5 = length(h.p.xz - U.cen.xy) - U.eau.z; let n1 = fbm4(h.p.xz * 0.35); let n2 = fbm4(h.p.xz * 3.1);
            var nv = n; let b5 = montagne(h.p, n, &nv); let kv = max(smoothstep(0.0, 36.0, q5 + n1 * 16.0), (1.0 - smoothstep(0.76, 0.90, n.y)) * smoothstep(-2.0, 4.0, q5)); al = mix(al, b5, kv); n = normalize(mix(n, nv, kv));
            let nu = smoothstep(0.25, 0.75, mP.z + (n1 - 0.5) * 0.35); let ri = smoothstep(0.12, 0.62, mP.w + (n1 - 0.5) * 0.30); al = mix(al, mix(vec3f(0.150, 0.112, 0.074), vec3f(0.245, 0.215, 0.172), n2) * (0.75 + 0.5 * n1), nu * 0.80);
            let gv = mix(vec3f(0.190, 0.165, 0.125), vec3f(0.335, 0.300, 0.240), n2) * (0.70 + 0.55 * vnoise(h.p.xz * 7.0)); al = mix(al, mix(gv, vec3f(0.085, 0.080, 0.058) * (0.7 + 0.6 * n1), smoothstep(0.93, 1.0, mP.w) * 0.55), ri * 0.92); }
          else if (mont5()) { ombreV = vc.r; if (n.y < 0.0) { n = -n; } let rm5 = max(length(h.p.xz - U.cen.xy) - U.eau.z + 16.0, 0.0); let kv = smoothstep(12.0, 60.0, rm5 + fbm4(h.p.xz * 0.35) * 20.0); if (kv > 0.001) { var nv = n; al = mix(al, montagne(h.p, n, &nv), kv); n = nv; } } }
        else if (ly9 >= 0 && md > 12.42 && md < 12.48) { var nr = n; al = pierre(h.p, pxN, &nr, vc, ly9, &roN); n = nr; }
        else if (md < 9.5) { var re = 0.0; if (ly9 >= 0) { var ne = n; al = ecorce(md, h.p, pxN, &ne, vc, ly9, &roN) * 1.05; n = ne; re = 0.62 * (al.x + al.y + al.z) / max(vc.x + vc.y + vc.z, 0.001); } else { re = fbm4(vec2f(atan2(n.z, n.x) * 5.0, h.p.y * 2.6)) + 0.3 * vnoise(h.p.xy * 17.0); al = vc * (0.45 + 0.95 * re); } if (i32(U.eau.w + 0.5) == 6) { al = mix(al, vec3f(0.040, 0.060, 0.016) * (0.6 + 0.9 * re), 0.75 * smoothstep(0.40, 0.62, fbm4(h.p.xz * 1.7 + h.p.y * 0.55) + 0.22 * n.y - 0.16 * n.z - 0.012 * max(h.p.y, 0.0))); } }
        else if (md > 9.55 && md < 9.75) { al = vc; if (rnd() < 0.28) { n = -n; al = al * vec3f(1.15, 1.05, 0.60); } }   // palme, lame, petale (bpo-flore.js) : une part de la lumiere traverse
        else if (md < 10.5) {
          let hh = select(h.p.x, h.p.z, abs(n.x) > abs(n.z)); let gf = vec2f(hh / 2.7, (h.p.y - 0.25) / 3.05); let id = floor(gf); let f = fract(gf); let w = clamp(pixel(h.p), 0.0, 0.4);
          al = vc * (0.90 + 0.14 * fbm4(vec2f(hh, h.p.y) * 0.7));
          let e = smoothstep(vec2f(0.24 - w * 0.4, 0.20 - w * 0.3), vec2f(0.26 + w * 0.4, 0.22 + w * 0.3), f) * smoothstep(vec2f(0.24 - w * 0.4, 0.17 - w * 0.3), vec2f(0.26 + w * 0.4, 0.19 + w * 0.3), 1.0 - f);
          let ou = e.x * e.y; al = al * (1.0 - 0.22 * smoothstep(0.94, 0.97, f.y));
          var rf = reflect(rd, n); rf.y = abs(rf.y) + 0.05; let fr = 0.12 + 0.8 * pow(1.0 - max(dot(n, -rd), 0.0), 4.0);
          em = ou * (ambBase(normalize(rf)) * fr + vec3f(0.010, 0.012, 0.016) + vec3f(1.0, 0.60, 0.28) * step(0.52, hash12(id + floor(pow(vc.rg, vec2f(0.4545)) * 97.0))) * U.lightN.z * (0.55 + 0.7 * hash12(id + 3.0)));
          al = al * (1.0 - ou);
        }
        else if (md > 11.02 && md < 11.5) { var nt = n; if (md > 11.18) { al = vc; em = vec3f(1.0, 0.70, 0.38) * U.lightN.z * 5.0; } else { al = toits(i32((md - 11.0) * 20.0 + 0.5), vc, h.p, &nt, pixel(h.p) / max(0.25, abs(dot(n, rd)))); } n = nt; }
        else if (md < 11.5) { let u = select(h.p.x, h.p.z, abs(n.x) > abs(n.z)); al = vc * ((0.72 + 0.42 * vnoise(vec2f(u * 5.0, h.p.y * 7.0))) * (0.80 + 0.20 * smoothstep(0.1, 0.5, abs(fract(u * 4.5) - 0.5)))); }
        else if (md > 12.02) { let s = i32((md - 12.0) * 20.0 + 0.5); let px = pixel(h.p) / max(0.25, abs(dot(n, rd)));
          if (s == 4 || s == 6 || s == 7) {            // vitrage : place dans la fenetre lue sur le rectangle du triangle, reflet trace
            let q0 = tris[u32(h.tri) * 3u].xyz; let q1 = tris[u32(h.tri) * 3u + 1u].xyz; let q2 = tris[u32(h.tri) * 3u + 2u].xyz; let T = vec3f(n.z, 0.0, -n.x); let hs = vec3f(dot(q0, T), dot(q1, T), dot(q2, T)); let h0 = min(hs.x, min(hs.y, hs.z)); let h1 = max(hs.x, max(hs.y, hs.z)); let y0 = min(q0.y, min(q1.y, q2.y)); let y1 = max(q0.y, max(q1.y, q2.y));
            let uv = clamp(vec2f((dot(h.p, T) - h0) / max(h1 - h0, 1e-3), (h.p.y - y0) / max(y1 - y0, 1e-3)), vec2f(0.0), vec2f(1.0)); let bd = min(uv, 1.0 - uv);
            if (s == 6 && (bd.x < 0.07 || bd.y < 0.045 || abs(uv.x - 0.5) < 0.028)) { al = vec3f(0.70, 0.69, 0.66); }
            else { let F = 0.10 + 0.86 * pow(1.0 - max(dot(n, -rd), 0.0), 4.5); if (rnd() < F) { rd = reflect(rd, n); ro = h.p + n * 2e-3; spec = true; continue; } al = vec3f(0.0); em = piece(s, uv, pow(vc.b, 0.4545), n, -rd); } }
          else { al = murs(s, vc, h.p, n, px); } }
        else { al = vc; }
        /*PLUS:SOLMOUILLE*/
        let po = h.p + n * 2e-3; L = L + thr * em;
        if (sousEau) {                                 // caustiques, éclairage du bassin le soir
          let dep = max(yEau - h.p.y, 0.0); let la = lac(h.p.xz); let cs = select(caus(h.p.xz + h.p.y * 0.2), 0.16, la); let el = max(sol.y, 0.0);
          if (jour && el > 0.0) { let Ls = refract(-sol, vec3f(0.0, 1.0, 0.0), 0.75); let up = h.p - Ls * (dep / max(-Ls.y, 0.05)); let sh = traverse(vec3f(up.x, yEau + 0.02, up.z), sampleSun(), INF, true);
            if (!sh.hit) { L = L + thr * al * sc * max(dot(n, -Ls), 0.0) * (1.0 - pow(1.0 - el, 5.0) * 0.9) * sqrt(el) * (0.35 + 1.5 * cs) * 0.42; } }
          L = L + thr * al * U.lightN.z * vec3f(0.70, 0.95, 1.0) * (0.55 + 0.5 * cs) * 0.34;
          thr = thr * exp(-dep * select(0.6 * vec3f(0.34, 0.075, 0.045), vec3f(0.42, 0.165, 0.150), la)); L = L + thr * al * ambHaut() * 0.85 * exp(-dep * 0.16); break;   // fond du bassin : meme formule que la vue
        } else if (jour) {
          let ld = sampleSun(); let nd = dot(n, ld); if (nd > 0.0) { let sh = traverse(po, ld, INF, true); if (!sh.hit) { L = L + thr * al * sc * nd * ombreV / PI;
            if (roN > 0.0) { let r2 = roN * roN; let H = normalize(ld - rd); let nh = max(dot(n, H), 0.0); let lh = max(dot(ld, H), 0.1); let dd = nh * nh * (r2 * r2 - 1.0) + 1.0; L = L + thr * sc * nd * min(0.04 * r2 * r2 / (12.566 * dd * dd * lh * lh * (roN + 0.5)), 1.0); } } }
        }
        L = L + thr * al * lampesEn(po, n);
        thr = thr * al; rd = cosineDir(n); ro = po; spec = false; if (gain < 1.05) { if (md > 8.5) { L = L + thr * ambSol(n) * 0.35; } gain = select(1.2, 1.35, md > 8.5 || md < 5.5); }
        if (b > 2) { let q = clamp(max(thr.x, max(thr.y, thr.z)), 0.05, 0.95); if (rnd() > q) { break; } thr = thr / q; }
        continue;
      }
    }
    if (m1.w > 3.5) {                    // DECOUPE ALPHA : couleur lue dans la tuile
      // (la decoupe aux trous de la tuile est deja faite dans traverse, dont le
      //  test porte sur > 3.5 : les modes 4 et 5 en heritent tous les deux)
      let layerL = i32(m2.w + 0.5) - 1;
      if (m1.w > 4.55 && m1.w < 4.95) {   // route : par sommet, .w des normales = demi-chaussee, largeur de voie (cm) et bord franc, chacun plus une demi-part de pleine voie
        let t3 = u32(h.tri) * 3u; let v3 = vec3f(nrms[t3].w, nrms[t3 + 1u].w, nrms[t3 + 2u].w); let fr = clamp(2.0 * dot(fract(v3), vec3f(1.0 - h.bary.x - h.bary.y, h.bary.x, h.bary.y)), 0.0, 1.0);
        let rv = voirieA(albedo, h.p, vec3f(uvAt(u32(h.tri), h.bary), fr), vec4f(floor((m1.w - 4.5) * 10.0 + 0.5), floor(v3.y) * 0.01, floor(v3.x) * 0.01, floor(v3.z)), max(pixel(h.p), 0.0004)); albedo = rv.rgb; rough = rv.a; }
      else if (layerL >= 0) {
        let lodL = lodAt(u32(h.tri), h.p, ng, rd, f32(textureDimensions(vtex).x));
        let txL = textureSampleLevel(vtex, gsamp, uvAt(u32(h.tri), h.bary), layerL, lodL);
        albedo = pow(txL.rgb, vec3f(2.2));
        /*PLUS:RELIEF*/
      }
      /* MODE 4 = FEUILLAGE : 30 % des rayons TRAVERSENT, teintes — c'est le
         contre-jour d'un houppier. MODE 5 = STAFFAGE PHOTOGRAPHIQUE (personnages,
         arbres photographies) : la silhouette est OPAQUE. Sans cette distinction
         un personnage devenait un fantome translucide : un etre humain n'est pas
         une feuille. Tout le reste est partage. */
      if (m1.w < 4.5 && rnd() < 0.30) {
        thr = thr * albedo * 0.9; ro = h.p + rd * 1e-3; spec = true; continue;
      }
      // sinon : surface pleine -> diffuse standard ci-dessous
    }
    else if (m1.w > 2.5) {                                   // gazon MAPPÉ : tuile photo répétée (monde)
      var tg = textureSampleLevel(gtex, gsamp, h.p.xz / 2.2, 0.0).rgb;   // ~2,2 m : même échelle que le viewer (gScale 0.45)
      tg = pow(tg, vec3f(2.2));                              // sRGB -> linéaire
      tg = tg * (0.93 + 0.14 * fbm2(h.p.xz * 0.07));         // modelé TRÈS discret (le ±36 % faisait un marbre)
      /* le ciel bleuté + le tonemapping DÉLAVENT l'albédo : on rend au gazon la
         vivacité qu'il a au viewer (saturation +35 %, luminance +15 %) et un
         grain de brins près de la caméra (comme l'herbe procédurale). */
      let lumG = dot(tg, vec3f(0.30, 0.59, 0.11));
      tg = clamp((tg - vec3f(lumG)) * 1.35 + vec3f(lumG * 1.15), vec3f(0.0), vec3f(1.0));
      let dcamG = length(h.p - U.camPos.xyz);
      let fadeG = clamp(1.0 - dcamG * 0.035, 0.0, 1.0);
      if (fadeG > 0.01) {
        let brins = vnoise(h.p.xz * 42.0) * 0.6 + vnoise(h.p.xz * 130.0) * 0.4;
        tg = tg * (1.0 + fadeG * 0.30 * (brins - 0.5));
      }
      albedo = tg;
    }
    else if (m1.w > 1.5) { albedo = concreteColor(h.p); }    // sol béton procédural
    else if (m1.w > 0.5) { albedo = grassColor(h.p); }       // sol herbe procédurale
    L = L + thr * m2.rgb;                        // émissif
    let p = h.p + n * 1e-3;

    // --- VERRE ARCHITECTURAL (mince) : reflet de Fresnel + transmission DROITE
    //     légèrement teintée. Pas de réfraction "lentille" (panneaux plats). ---
    if (alpha < 0.999) {
      let nl = select(-ng, ng, dot(rd, ng) < 0.0);
      let cosI = clamp(dot(-rd, nl), 0.0, 1.0);
      let F = 0.08 + 0.92 * pow(1.0 - cosI, 5.0);   // reflet un peu plus présent (verre archi)
      if (rnd() < F) {
        rd = reflect(rd, nl); ro = h.p + nl * 1e-3;      // reflet du ciel / environnement
      } else {
        ro = h.p + rd * 1e-3;                            // on traverse tout droit
        thr = thr * mix(vec3f(1.0), albedo, 0.35);       // légère teinte du vitrage
      }
      spec = true; continue;
    }

    /*PLUS:MOUILLE*/
    // --- matiere POLIE (marbre, carrelage...) : Fresnel entier, comme la vue en qualite Maximale ; ce qui se reflete n'est plus diffuse ---
    let poli = select(0.0, 1.0 - smoothstep(0.12, 0.5, rough), amb && metal < 0.1);
    let F0p = max(vec3f(0.10 * poli), mix(vec3f(0.04), albedo, metal));
    let Frp = (F0p + (vec3f(1.0) - F0p) * pow(1.0 - clamp(dot(-rd, n), 0.0, 1.0), 5.0) * mix(0.5, 1.0, poli)) * (1.0 - rough * 0.75);
    if (poli > 0.0) { albedo = albedo * (vec3f(1.0) - Frp * poli); }
    // --- éclairage direct du soleil (NEE, source directionnelle) ---
    let ldir = sampleSun();
    let ndl = dot(n, ldir);
    if (ndl > 0.0 && U.sunCol.w > 0.0) {
      let sh = traverse(p, ldir, INF, true);
      if (!sh.hit) {
        L = L + thr * albedo * (1.0 - metal) * ndl * U.sunCol.rgb * U.sunCol.w * (1.0 / PI);
      }
    }
    // --- éclairage direct des LAMPES ponctuelles (NEE, atténuation quadratique) ---
    let nL = u32(U.lightN.x + 0.5);
    for (var li = 0u; li < nL; li = li + 1u) {
      let La = lights[li * 2u]; let Lb = lights[li * 2u + 1u];
      let toL = La.xyz - p;
      let dist = length(toL);
      if (dist > 1e-4) {
        let ldir2 = toL / dist;
        let ndl2 = dot(n, ldir2);
        if (ndl2 > 0.0) {
          let sh2 = traverse(p, ldir2, dist - 1e-2, true);
          if (!sh2.hit) {
            let atten = 1.0 / (dist * dist + La.w * La.w);
            L = L + thr * albedo * (1.0 - metal) * ndl2 * Lb.rgb * Lb.w * atten * (1.0 / PI);
          }
        }
      }
    }

    // --- rebond (spéculaire Fresnel / diffus) ---
    let F0v = mix(vec3f(0.04), albedo, metal);
    let cosV = clamp(dot(-rd, n), 0.0, 1.0);
    var Fr = fresnel(cosV, F0v);
    // HERBE : on ECRASE la montee rasante du Fresnel. A incidence rasante
    // fresnel() tend vers 1 quelle que soit la rugosite, donc pSpec saturait a
    // 0,95 et 95 % des rayons repartaient vers le ciel : le sol prenait un voile
    // cyan mouille, « on dirait un marecage » (signale par AL). C'est le
    // comportement juste d'un dielectrique LISSE ; une pelouse vue de rase-mottes
    // n'est pas un plan, c'est une foret de brins qui diffusent — il n'y a pas de
    // miroir a raser. La reflectance rasante passe de ~1,0 a ~0,155. Le tirage et
    // le poids Fr/pSpec restent coherents : l'estimateur reste non biaise.
    // Beton (2) et feuillage (4) gardent leur Fresnel : une dalle mouillee et une
    // feuille ciree brillent pour de bon.
    if ((m1.w > 0.5 && m1.w < 1.5) || (m1.w > 2.5 && m1.w < 3.5)) {
      Fr = mix(F0v, Fr, 0.12);
    }
    if (amb && metal < 0.1) { Fr = select(mix(F0v, Fr, 0.5) * (1.0 - rough * 0.75), Frp, poli > 0.0); }   // meme eclat que la vue : une terrasse n'est pas un miroir
    let pSpec = clamp((Fr.x + Fr.y + Fr.z) / 3.0, 0.05, 0.95);
    if (rnd() < pSpec) {
      let refl = reflect(rd, n);
      rd = normalize(refl + cosineDir(n) * rough * rough);
      if (dot(rd, n) <= 0.0) { rd = refl; }
      thr = thr * Fr / pSpec; spec = true; ro = p;
    } else {
      rd = cosineDir(n);
      thr = thr * albedo * (1.0 - metal) / (1.0 - pSpec); spec = false; ro = p; if (gain < 1.05) { if (amb) { L = L + thr * ambSol(n) * 0.40; } gain = 1.35; }
    }
    /*PLUS:GARDE*/
    // roulette russe
    if (b > 2) {
      let q = clamp(max(thr.x, max(thr.y, thr.z)), 0.05, 0.95);
      if (rnd() > q) { break; } thr = thr / q;
    }
  }
  return L;
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid : vec3u) {
  let W = u32(U.dims.x); let H = u32(U.dims.y);
  if (gid.x >= W || gid.y >= H) { return; }
  let idx = gid.y * W + gid.x;
  let frame = u32(U.dims.z);
  rngState = (gid.x * 1973u + gid.y * 9277u + frame * 26699u) | 1u;
  // rayon caméra (jitter sous-pixel)
  let jx = rnd(); let jy = rnd();
  let uv = vec2f((f32(gid.x) + jx) / U.dims.x, (f32(gid.y) + jy) / U.dims.y) * 2.0 - 1.0;
  let px = uv.x * U.camPos.w * U.camRight.w;      // tanHalfFov * aspect
  let py = -uv.y * U.camPos.w;
  let rd = normalize(U.camFwd.xyz + U.camRight.xyz * px + U.camUp.xyz * py);
  // profondeur de champ (objectif mince) : camUp.w = rayon d'ouverture (m),
  // camFwd.w = distance de mise au point (m). 0 = stenope (net partout).
  var ro = U.camPos.xyz;
  var rdir = rd;
  let ap = U.camUp.w;
  if (ap > 0.0) {
    let fd = max(0.2, U.camFwd.w);
    // point focal sur le PLAN focal (perpendiculaire a fwd), pas la sphere
    let fp = ro + rd * (fd / max(0.05, dot(rd, U.camFwd.xyz)));
    let ang = rnd() * 2.0 * PI;
    let rr = sqrt(rnd()) * ap;
    ro = ro + U.camRight.xyz * (cos(ang) * rr) + U.camUp.xyz * (sin(ang) * rr);
    rdir = normalize(fp - ro);
  }
  let col = radiance(ro, rdir);
  /* une valeur fausse (pas un nombre, infinie ou demesuree) resterait pour toujours dans la moyenne du point, et la douceur des pellicules
     en faisait un carre blanc (iPhone, 29/12) : cet echantillon est ecarte. Lue sur ses BITS : une carte qui suppose que tout est un nombre
     peut supprimer un test ordinaire. */
  if (any((bitcast<vec3u>(col) & vec3u(0x7fffffffu)) > vec3u(0x49800000u))) { return; }
  let prev = accum[idx];
  accum[idx] = vec4f(prev.rgb + col, prev.w + 1.0);
}
`;

  const WGSL_PRESENT = /* wgsl */`
struct PU { dims : vec4f, grade : vec4f, sol : vec4f, e0 : vec4f, e1 : vec4f, e2 : vec4f };   // e0..e2 : étalonnage de la vue, grade.z sa lumière ; dims.zw : décor, exposition du décor ; sol : soleil à l'écran, force des rayons
//   // grade: expo, warm, 0,0
@group(0) @binding(0) var<uniform> P : PU;
@group(0) @binding(1) var<storage, read> accum : array<vec4f>;

@group(0) @binding(2) var<storage, read> halo : array<vec4f>;
fn hz(x : i32, y : i32) -> vec3f { let w = i32(ceil(P.dims.x / 8.0)); let h = i32(ceil(P.dims.y / 8.0)); return halo[clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)].rgb; }
fn haloEn(v : vec2f) -> vec3f { let q = v * P.dims.xy / 8.0 - 0.5; let i = vec2i(floor(q)); let f = fract(q);
  return mix(mix(hz(i.x, i.y), hz(i.x + 1, i.y), f.x), mix(hz(i.x, i.y + 1), hz(i.x + 1, i.y + 1), f.x), f.y); }
fn bruit(p : vec2f) -> f32 { var q = fract(vec3f(p.x, p.y, p.x) * 0.1031); q = q + dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
fn tone(xx : vec3f) -> vec3f {
  let A = mat3x3f(0.59719, 0.076, 0.0284, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
  let B = mat3x3f(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
  var x = A * xx; x = (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.432951) + 0.238081); return clamp(B * x, vec3f(0.0), vec3f(1.0));
}
fn h3(p : vec2f) -> vec3f { var q = fract(vec3f(p.x, p.y, p.x) * vec3f(0.1031, 0.1030, 0.0973)); q = q + dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
fn vn3(p : vec2f) -> vec3f { let i = floor(p); var f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(h3(i), h3(i + vec2f(1.0, 0.0)), f.x), mix(h3(i + vec2f(0.0, 1.0)), h3(i + vec2f(1.0, 1.0)), f.x), f.y) - 0.5; }
fn grain(p0 : vec2f, g : f32) -> vec3f { let p = p0 / g; return vn3(p) * 1.05 + vn3(mat2x2f(0.8, 0.6, -0.6, 0.8) * p * 0.55 + 7.3) * 0.42; }
fn pose(x : vec3f, k : vec3f, m : vec3f) -> vec3f { let e = pow(max(x, vec3f(1e-6)), k); return e / (e + pow(m, k)); }
fn film(x0 : vec3f, F : f32) -> vec3f {
  if (F > 2.5) { let g = max(dot(x0, vec3f(0.62, 0.46, -0.08)), 0.0); return vec3f(0.0035) + pose(vec3f(g), vec3f(1.95), vec3f(0.550)).r * vec3f(0.975, 0.965, 0.945); }
  let dia = F > 1.5; var x = x0;
  if (dia) { x = mat3x3f(1.05, 0.01, -0.01, -0.03, 0.98, -0.03, -0.02, 0.01, 1.04) * x; } else { x = mat3x3f(0.93, 0.05, 0.01, 0.06, 0.92, 0.06, 0.01, 0.03, 0.93) * x; }
  x = max(x, vec3f(0.0)); var y = pose(x, vec3f(1.68, 1.65, 1.52), vec3f(0.590, 0.612, 0.680)); if (dia) { y = pose(x, vec3f(1.80, 1.82, 1.86), vec3f(0.585, 0.600, 0.590)); }
  var d = -log2(max(y, vec3f(1e-5))); let m = dot(d, vec3f(0.30, 0.55, 0.15)); d = m + (d - m) * select(1.02, 1.06, dia); y = exp2(-max(d, vec3f(0.0)));
  if (dia) { return 0.001 + y * 0.985; } return vec3f(0.0036, 0.0046, 0.0056) + y * vec3f(0.980, 0.962, 0.915);
}
@vertex
fn vs(@builtin(vertex_index) vi : u32) -> @builtin(position) vec4f {
  var p = array<vec2f,3>(vec2f(-1.0,-1.0), vec2f(3.0,-1.0), vec2f(-1.0,3.0));
  return vec4f(p[vi], 0.0, 1.0);
}
fn aces(x : vec3f) -> vec3f {
  return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), vec3f(0.0), vec3f(1.0));
}
@fragment
fn fs(@builtin(position) fc : vec4f) -> @location(0) vec4f {
  let W = u32(P.dims.x);
  let x = u32(fc.x); let y = u32(fc.y);
  let a = accum[y * W + x];
  var c = a.rgb / max(a.w, 1.0);
  if (P.dims.z > 0.5) {                               // DECOR DE LA SCENE : étalonnage de la vue
    let v = fc.xy / P.dims.xy; let F = P.sol.w; let ec = max(1.0, P.dims.y / 900.0);   // F : pellicule de la vue, 0 sans
    if (F > 0.5) { let s = i32(round(ec)); var k = vec3f(0.0); for (var j = -1; j < 2; j = j + 1) { for (var i = -1; i < 2; i = i + 1) { let q = clamp(vec2i(i32(x) + i * s, i32(y) + j * s), vec2i(0), vec2i(P.dims.xy) - 1); let z = accum[q.y * i32(W) + q.x]; k = k + min(z.rgb / max(z.w, 1.0) * P.dims.w, vec3f(24.0)) * select(0.375, 0.25, i == 0) * select(0.375, 0.25, j == 0); } } c = mix(c, k / P.dims.w, 0.42); }
    c = c * P.dims.w * P.grade.x; if (P.e0.w > 0.5) { c = c * P.grade.z; }
    var bl = vec3f(0.0); for (var i = 0; i < 40; i = i + 1) { let r = 0.13 * (f32(i) + 0.5) / 40.0; let a2 = f32(i) * 2.39996; bl = bl + haloEn(v + vec2f(cos(a2) * P.dims.y / P.dims.x, sin(a2)) * r); }
    c = c + bl / 40.0 * 0.45;
    if (P.sol.z > 0.0) { let e = (P.sol.xy - v) / 28.0 * 0.85; var q = v + e * bruit(fc.xy); var sr = vec3f(0.0); var w = 1.0; var t = 0.0;
      for (var i = 0; i < 28; i = i + 1) { sr = sr + min(haloEn(clamp(q, vec2f(0.0), vec2f(1.0))), vec3f(3.0)) * w; t = t + w; w = w * 0.955; q = q + e; } c = c + sr / t * P.sol.z * 0.34; }
    if (F > 0.5) { var hp = 0.0; for (var i = 0; i < 12; i = i + 1) { let r = 0.03 * (f32(i) + 0.5) / 12.0; let a2 = f32(i) * 2.39996; hp = hp + haloEn(v + vec2f(cos(a2) * P.dims.y / P.dims.x, sin(a2)) * r).r; }
      c = c + max(hp / 12.0 * 0.56 - c.r * 0.16, 0.0) * select(vec3f(1.0, 0.26, 0.05), vec3f(0.5), F > 2.5) * select(1.0, 0.6, F > 1.5 && F < 2.5); }
    var lu = 0.0; if (F > 0.5) { c = film(c * 1.45, F); lu = dot(c, vec3f(0.3, 0.6, 0.1)); } else {
    c = tone(c * 1.45); lu = dot(c, vec3f(0.3, 0.6, 0.1)); c = mix(vec3f(lu), c, 1.08); c = c + vec3f(-0.006, 0.0, 0.012) * (1.0 - smoothstep(0.0, 0.35, lu)); }
    c = mix(c, c * mix(vec3f(0.95, 0.97, 1.05), vec3f(1.06, 1.0, 0.92), lu), P.grade.y);
    c = pow(max(c, vec3f(0.0)), vec3f(1.0 / 2.2)); let vq = v - 0.5; c = c * (1.0 - dot(vq, vq) * 0.42);
    if (P.e0.w > 0.5) { c = c * P.e0.rgb; let m = dot(c, vec3f(0.3, 0.59, 0.11)); c = mix(vec3f(m), c, P.e1.w); c = pow(max(c, vec3f(0.0)) / 0.45, vec3f(P.e2.w)) * 0.45; c = clamp(c + P.e1.rgb * (1.0 - m) * (1.0 - m) + P.e2.rgb * m * m, vec3f(0.0), vec3f(1.0)); }
    if (F > 0.5) { var g = grain(fc.xy, 1.05 * ec); let m = clamp(dot(c, vec3f(0.3, 0.59, 0.11)), 0.0, 1.0); if (F > 2.5) { g = vec3f(g.g); } else { g = mix(vec3f(g.g), g, 0.45); } c = clamp(c + g * sqrt(m) * (1.0 - 0.72 * m) * 2.0 * select(select(0.056, 0.030, F > 1.5), 0.088, F > 2.5), vec3f(0.0), vec3f(1.0)); }
    return vec4f(c, 1.0);
  }
  c = c * P.grade.x;                                  // exposition
  // teinte chaude/froide simple pilotée par la luminance
  let l = clamp((c.r + c.g + c.b) / 3.0, 0.0, 1.0);
  let warm = mix(vec3f(0.95,0.97,1.05), vec3f(1.06,1.0,0.92), l);
  c = mix(c, c * warm, P.grade.y);
  c = aces(c);
  c = pow(c, vec3f(1.0/2.2));
  return vec4f(c, 1.0);
}
`;

  /* halo : hautes lumières moyennées par blocs de 8 pixels, lues par la présentation */
  const WGSL_HALO = /* wgsl */`
struct PU { dims : vec4f, grade : vec4f, sol : vec4f };
@group(0) @binding(0) var<uniform> P : PU;
@group(0) @binding(1) var<storage, read> accum : array<vec4f>;
@group(0) @binding(2) var<storage, read_write> halo : array<vec4f>;
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) g : vec3u) {
  let W = u32(P.dims.x); let H = u32(P.dims.y); let w = (W + 7u) / 8u; let h = (H + 7u) / 8u;
  if (g.x >= w || g.y >= h) { return; }
  var s = vec3f(0.0);
  for (var y = 0u; y < 8u; y = y + 2u) { for (var x = 0u; x < 8u; x = x + 2u) {
    let a = accum[min(g.y * 8u + y, H - 1u) * W + min(g.x * 8u + x, W - 1u)];
    let c = min(a.rgb / max(a.w, 1.0) * P.dims.w * P.grade.x, vec3f(24.0)); let l = max(c.r, max(c.g, c.b));
    s = s + c * smoothstep(0.75, 2.2, l) / (1.0 + l * 0.12); } }
  halo[g.y * w + g.x] = vec4f(s / 16.0, 1.0);
}
`;

  /* ---------- Renderer ---------- */
  /* UNE SEULE carte graphique pour toute la page (25/12) : la redemander a chaque rendu finissait, sur iPhone, par un refus
     (« aucun adaptateur ») jusqu'au rechargement. Refaite seulement si le systeme l'a coupee ; trois essais, car il lui faut
     parfois un instant pour revenir. */
  let _carte = null;
  let _carteP = null;
  RT.carte = function () { if (_carte) return Promise.resolve(_carte); return _carteP = _carteP || ouvreCarte().finally(() => { _carteP = null; }); };
  async function ouvreCarte() {
    let ad = null, err = null;
    for (let k = 0; k < 4 && !ad; k++) { if (k) await new Promise(f => setTimeout(f, 350 * k)); try { ad = await navigator.gpu.requestAdapter(k % 2 ? undefined : { powerPreference: 'high-performance' }); } catch (e) { err = e; } }
    if (!ad) throw Object.assign(new Error(err ? err.message : 'Aucun adaptateur WebGPU'), { sansCarte: true });
    /* le décor amène de gros tampons : on demande la taille que la carte sait donner */
    let d; try { const L = ad.limits; d = await ad.requestDevice({ requiredLimits: { maxStorageBufferBindingSize: Math.min(L.maxStorageBufferBindingSize, 1073741824), maxBufferSize: Math.min(L.maxBufferSize, 1073741824) } }); }
    catch (e) { d = await (await navigator.gpu.requestAdapter()).requestDevice(); }
    _carte = d; try { d.lost.then(function (i) { if (_carte === d) _carte = null; if (RT.onPerte) RT.onPerte(i); }); } catch (e) {}
    return d;
  }
  /* PROGRAMMES DE CALCUL (02/01/2027) : compilés une seule fois par page, sans bloquer la page ni le reste de l'affichage, et gardés
     pour les rendus suivants. La clé est leur source ; une carte coupée puis rendue les refait. */
  let _progs = new Map(), _progD = null;
  RT.programme = function (device, code) {
    if (_progD !== device) { _progD = device; _progs = new Map(); }
    let p = _progs.get(code); if (p) return p;
    const d = { layout: 'auto', compute: { module: device.createShaderModule({ code }), entryPoint: 'main' } };
    p = device.createComputePipelineAsync ? device.createComputePipelineAsync(d) : Promise.resolve().then(() => device.createComputePipeline(d));
    _progs.set(code, p); p.then(() => { p.pret = true; }, () => { _progs.delete(code); }); return p;
  };
  /* relief et eau de la vue : voir R.activeRelief */
  function sourceRelief(eau) {
    var SOURCE = WGSL_TRACE, PLUS = {"CIEL": " && U.skyTop.w < 0.5", "NUAGES": "if (U.skyTop.w > 0.5) { let k = textureSampleLevel(skytex, gsamp, d.xz / (1.0 + d.y) * 0.5 + 0.5, 0.0); c = c * (1.0 - k.a) + k.rgb; }", "BOSSE": "fn penteM(tri : u32, n : vec3f, s : vec2f) -> vec3f {\n  let a0 = tris[tri * 3u].xyz; let e1 = tris[tri * 3u + 1u].xyz - a0; let e2 = tris[tri * 3u + 2u].xyz - a0; let N = cross(e1, e2); let k = dot(N, N); if (k < 1e-16) { return n; }\n  let q0 = uvs[tri * 3u]; let d1 = uvs[tri * 3u + 1u] - q0; let d2 = uvs[tri * 3u + 2u] - q0; let a = cross(e2, N) / k; let b = cross(N, e1) / k;\n  let gu = a * d1.x + b * d2.x; let gv = a * d1.y + b * d2.y; var g = gu / max(length(gu), 1e-6) * s.x + gv / max(length(gv), 1e-6) * s.y; g = g - n * dot(n, g); return normalize(n - g);\n}\n/* RELIEF lu sur la photo de la matiere, meme calcul que la vue : pente de la luminance,\n   portee en metres par le triangle. amp = hauteur en metres (signee). */\nfn bosse(tri : u32, n : vec3f, uv : vec2f, couche : i32, lod : f32, amp : f32) -> vec3f {\n  let a0 = tris[tri * 3u].xyz; let e1 = tris[tri * 3u + 1u].xyz - a0; let e2 = tris[tri * 3u + 2u].xyz - a0;\n  let N = cross(e1, e2); let k = dot(N, N); if (k < 1e-16) { return n; }\n  let q0 = uvs[tri * 3u]; let d1 = uvs[tri * 3u + 1u] - q0; let d2 = uvs[tri * 3u + 2u] - q0;\n  let a = cross(e2, N) / k; let b = cross(N, e1) / k; let gu = a * d1.x + b * d2.x; let gv = a * d1.y + b * d2.y;\n  let e = max(1.5, exp2(lod)) / f32(textureDimensions(vtex).x); let l = vec3f(0.3, 0.59, 0.11);\n  let hu = dot(textureSampleLevel(vtex, gsamp, uv + vec2f(e, 0.0), couche, lod).rgb - textureSampleLevel(vtex, gsamp, uv - vec2f(e, 0.0), couche, lod).rgb, l) / (2.0 * e);\n  let hv = dot(textureSampleLevel(vtex, gsamp, uv + vec2f(0.0, e), couche, lod).rgb - textureSampleLevel(vtex, gsamp, uv - vec2f(0.0, e), couche, lod).rgb, l) / (2.0 * e);\n  var g = (gu * hu + gv * hv) * amp * 2.0; g = g - n * dot(n, g); let m = length(g); g = g * min(1.0, 0.9 / max(m, 1e-4));\n  return normalize(n - g);\n}", "RELIEF": "if (m1.w > 4.5 && ior > 19.5) { let cN = i32(ior - 19.5); let uP = uvAt(u32(h.tri), h.bary); let tN = textureSampleLevel(vtex, gsamp, uP, cN, lodL).rgb; let tR = textureSampleLevel(vtex, gsamp, uP, cN + 1, lodL).rgb;\n          var e2 = tN.xy * 2.0 - 1.0; e2 = e2 / sqrt(max(1.0 - dot(e2, e2), 0.12)); n = penteM(u32(h.tri), n, vec2f(-e2.x, e2.y)); rough = max(0.08, tR.x); metal = tR.y; hautM = tR.z; albedo = albedo * mix(1.0, tN.z, 0.6); }\n        else if (m1.w > 4.5 && ior > 5.0) { n = bosse(u32(h.tri), n, uvAt(u32(h.tri), h.bary), layerL, lodL, ior - 10.0); }", "GARDE": "if (ior > 5.0) { let nf = select(ng, -ng, dot(ng, n) < 0.0); let s = dot(rd, nf); if (s <= 0.0) { rd = normalize(rd - (2.0 * s - 1e-3) * nf); } }"};
    var EAU = {"BOSSE": "fn ronds(p : vec2f) -> vec2f { var g = vec2f(0.0); let te = U.eau.x; for (var k = 0; k < 3; k = k + 1) { let q = p * (3.1 + f32(k) * 1.3) + f32(k) * 7.3; let c = floor(q); let a = hash12(c + f32(k) * 31.0); let T = te * 0.9 + a * 9.0; let m = floor(T); let t = fract(T);\n  let o = vec2f(hash12(c + m * 1.7), hash12(c - m * 2.3 + 5.0)) * 0.5 + 0.25; let e = q - c - o; let l = length(e); let R = t * 0.42; g = g + e / max(l, 0.001) * sin((l - R) * 46.0) * exp(-abs(l - R) * 26.0) * (1.0 - t) * (1.0 - smoothstep(0.4, 0.5, l)) * step(a, 0.35 + PLU * 0.6); } return g * 0.34 * PLU; }\n/* part mouillee, part de flaque : meme regle que la vue ; un toit au-dessus garde le sol sec */\nfn eauSur(p : vec3f, n : vec3f, creux : f32) -> vec2f { let up = smoothstep(0.55, 0.95, n.y);\n  if (traverse(p + n * 0.03, normalize(vec3f(0.03, 1.0, 0.02)), INF, true).hit) { return vec2f(0.0); }\n  return vec2f(MOU * mix(0.62, 1.0, up), up * smoothstep(0.02, 0.22, MOU * 0.80 - 0.46 + (fbm4(p.xz * 0.55 + 3.0) - 0.47) * 1.25 + (0.5 - creux) * 0.42)); }\nfn filmN(p : vec3f, n : vec3f, m : vec2f) -> vec3f { if (n.y < 0.6) { return n; } let g = ronds(p.xz) * exp(-length(p - U.camPos.xyz) * 0.05) * mix(0.35, 1.0, m.y); return normalize(n + vec3f(g.x, 0.0, g.y)); }\n", "MOUILLE": "if (amb && b < 3 && m1.w < 5.5 && (m1.w < 3.5 || m1.w > 4.5)) { let nE = select(ng, -ng, dot(ng, rd) > 0.0); let ea = eauSur(h.p, nE, hautM);\n      if (max(ea.x, ea.y) > 0.01) { let po = smoothstep(0.12, 0.6, rough) * (1.0 - metal); albedo = albedo * mix(1.0, mix(0.92, 0.52, po), max(ea.x, ea.y));\n        albedo = mix(albedo, albedo * albedo / max(max(albedo.r, max(albedo.g, albedo.b)), 0.001), 0.18 * ea.x * po);\n        let nF = filmN(h.p, nE, ea); let F = 0.035 + 0.965 * pow(1.0 - max(dot(nF, -rd), 0.0), 4.0); let k = max(ea.x * mix(0.30, 0.42, smoothstep(0.55, 0.95, nE.y)), ea.y);\n        if (rnd() < F * k) { rd = normalize(reflect(rd, nF) + cosineDir(nE) * 0.22 * (1.0 - ea.y)); if (dot(rd, nE) <= 0.0) { rd = normalize(rd + nE * (0.02 - dot(rd, nE))); } ro = h.p + nE * 1e-3; spec = true; continue; }\n        n = normalize(mix(n, nE, ea.y * 0.92)); } }", "SOLMOUILLE": "if (md > 7.5 && md < 8.5 && !sousEau && b < 3) { let q = h.p.xz - U.cen.xy; let D = i32(U.eau.w + 0.5); let kS = max(abs(q.x), abs(q.y)) - (U.eau.z - 14.0); let dur = D == 3 || (D == 2 && kS > 5.8 && kS < 16.0);\n          var ea = eauSur(h.p, n, 0.5); if (!dur) { ea.y = 0.0; } al = al * mix(1.0, select(0.66, 0.55, dur), max(ea.x, ea.y));\n          if (dur) { let nF = filmN(h.p, n, ea); let F = 0.035 + 0.965 * pow(1.0 - max(dot(nF, -rd), 0.0), 4.0); if (rnd() < F * max(ea.x * 0.42, ea.y)) { rd = normalize(reflect(rd, nF) + cosineDir(n) * 0.22 * (1.0 - ea.y)); if (dot(rd, n) <= 0.0) { rd = normalize(rd + n * (0.02 - dot(rd, n))); } ro = h.p + n * 2e-3; spec = true; continue; } } }"};
    var PLUIE = {"FN": "/* filets de pluie : nappes a sept distances de l'oeil, arretees par les toits (rayon vers le ciel) */\nfn filets(ro : vec3f, rd : vec3f, tm : f32, t0 : f32) -> vec4f { var TT = array<f32, 7>(1.3, 2.1, 3.0, 4.1, 5.5, 7.6, 10.2); var s = 0.0;\n  for (var k = 0; k < 7; k = k + 1) { let T = TT[k]; let t = T - t0; if (t < 0.02 || t >= tm) { continue; }\n    let p = ro + rd * t; let q = p - U.camPos.xyz; let hd = length(q.xz); if (p.y < 0.02 || hd < 0.25 * T) { continue; }\n    let g = select(2.6, 1.0, k < 4); let W = select(0.42, 0.25, k < 4); let H = g * 1.1; let a = atan2(q.x, q.z); let inc = dot(vec2f(0.92, 0.38) * (0.04 + VEN * 0.16), vec2f(cos(a), -sin(a)));\n    let u = a / 6.2831853 * floor(6.2831853 * T / W) + inc * p.y / W; let id = floor(u) + f32(k) * 411.0; let v = p.y / H + hash12(vec2f(id, 3.7)) * 17.0; let r = floor(v); let c = vec2f(id * 1.37, r * 2.11 + f32(k));\n    if (hash12(c + 5.3) > min(0.95, select(1.35, 0.86, k < 4) * (0.15 + 0.9 * PLU))) { continue; }\n    let x = (fract(u) - 0.5 - (hash12(c + 9.1) - 0.5) * 0.8) * W * hd / T; let e = 1.0 - abs(x) * 2.0 / max(0.0022 * g, T * 0.0011); if (e <= 0.0) { continue; }\n    let l = 0.31 * (0.7 + 0.6 * hash12(c + 1.9)); let y = (fract(v) - hash12(c + 13.7) * (1.0 - l)) / l; if (y <= 0.0 || y >= 1.0) { continue; }\n    if (traverse(p, normalize(vec3f(-0.92 * (0.04 + VEN * 0.16), 1.0, -0.38 * (0.04 + VEN * 0.16))), INF, true).hit) { continue; }\n    let o = e * sin(y * 3.14159) * 0.34 * (0.5 + 0.5 * PLU); s = s + o * (1.0 - s); }\n  return vec4f(U.skyHor.rgb * 1.15 + U.skyTop.rgb * 0.35, s); }\n", "FILETS": "if (amb && b < 4 && !sousEau && dot(rd, rdIn) > 0.99999) { let fp = filets(ro, rd, select(INF, h.t, h.hit), length(ro - roIn)); L = L + thr * fp.rgb * fp.w; thr = thr * (1.0 - fp.w); }", "CIEL": "{ let nP = fbm4(d.xz / (d.y + 0.22) * vec2f(0.9, 1.2) + vec2f(U.glow.w * 0.03, 1.0)); c = c * mix(1.0, 0.62 + 0.62 * nP, PLU * smoothstep(0.005, 0.2, d.y)); }"};
    /* eau = [mouille, pluie, vent] de la vue : les surfaces a ciel ouvert se mouillent */
      SOURCE = SOURCE.replace('let metal = m0.w; var rough = m1.x;', 'var metal = m0.w; var rough = m1.x; var hautM = 0.5;');
      if (eau) { var f = function (x) { return Math.max(0, +x || 0).toFixed(4); }; PLUS.BOSSE += '\n' + EAU.BOSSE.replace(/MOU\b/g, f(eau[0])).replace(/PLU\b/g, f(eau[1])); PLUS.MOUILLE = EAU.MOUILLE; PLUS.SOLMOUILLE = EAU.SOLMOUILLE; 
        if (eau[1] > 0.01) { var P = f(eau[1]), V = f(eau[2]), g = function (x) { return x.replace(/PLU\b/g, P).replace(/VEN\b/g, V); }, m = function (a, b) { if (SOURCE.indexOf(a) < 0) console.warn('[rendu] repère de pluie absent :', a.slice(0, 40)); SOURCE = SOURCE.replace(a, b); };
          PLUS.BOSSE += '\n' + g(PLUIE.FN); PLUS.FILETS = PLUIE.FILETS; PLUS.NUAGES += ' ' + g(PLUIE.CIEL);
          m('select(0.0017, 0.00105, mont5())', '(select(0.0017, 0.00105, mont5()) + 0.0045 * ' + P + ')');
          m('var c = ambBase(d); let mu = max(dot(d, U.sun.xyz), 0.0);', 'var c = ambBase(d); let mu = max(dot(d, U.sun.xyz), 0.0) * (1.0 - ' + P + ');'); } }
      for (var k in PLUS) SOURCE = SOURCE.split('/*PLUS:' + k + '*/').join(PLUS[k]);
      return SOURCE;
  }
  /* d'avance : la carte et les programmes que la vue peut demander. Sous un décor naturel, seule la lecture de la scène dira s'il faut celui
     du relief : les deux à la fois coûtent à peine plus qu'un seul (7,3 s au lieu de 6,2 la toute première fois, 30 ms ensuite) */
  RT.prepare = async function (decor, eau) { const d = await RT.carte(); await Promise.all([WGSL_TRACE, WGSL_HALO].concat(decor ? [sourceRelief(eau)] : []).map(c => RT.programme(d, c))); return true; };
  RT.pret = function (decor, eau) { return !!_carte && _progD === _carte && [WGSL_TRACE].concat(decor ? [sourceRelief(eau)] : []).every(c => (_progs.get(c) || {}).pret); };
  RT.create = async function (canvas) {
    if (!RT.available()) throw new Error('WebGPU indisponible');
    const device = await RT.carte();
    const ctx = canvas.getContext('webgpu');
    const format = navigator.gpu.getPreferredCanvasFormat();
    ctx.configure({ device, format, alphaMode: 'opaque' });

    const R = {
      device, ctx, format, canvas,
      W: canvas.width, H: canvas.height,
      frame: 0, running: false, _raf: 0, _prog: null,
      cam: null, env: null, opts: { bounces: 5 }, scenePacked: null,
      buffers: {}, pipe: null, present: null, bind: null, pbind: null
    };

    // shaders / pipelines
    const presMod = device.createShaderModule({ code: WGSL_PRESENT });
    R._code = WGSL_TRACE;   /* la source voulue ; compilée par R.pret(), une fois le relief et les masques connus */
    R.present = device.createRenderPipeline({
      layout: 'auto',
      vertex: { module: presMod, entryPoint: 'vs' },
      fragment: { module: presMod, entryPoint: 'fs', targets: [{ format }] },
      primitive: { topology: 'triangle-list' }
    });

    /* à attendre avant la première image */
    R.pret = async function () { const L = await Promise.all([RT.programme(device, R._code), RT.programme(device, WGSL_HALO)]); R.pipe = L[0]; R.haloPipe = L[1]; if (R.buffers.tris) { R._makeBinds(); R.reset(); } };
    R.uni = device.createBuffer({ size: 16 * 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    R.puni = device.createBuffer({ size: 6 * 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });

    function mkStorage(arr, extraUsage) {
      const b = device.createBuffer({ size: Math.max(16, arr.byteLength), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | (extraUsage || 0) });
      device.queue.writeBuffer(b, 0, arr);
      return b;
    }
    /* Lampes ponctuelles : buffer par défaut vide (1 vec4 factice) ; setLights le remplit. */
    R.nLights = 0;
    R.buffers.lights = mkStorage(new Float32Array(4));
    /* Texture de gazon : 1 px vert tant que setGroundTex n'a pas fourni la tuile
       (le layout auto exige une liaison permanente pour les bindings 7/8). */
    R.gsampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat' });
    R.gtex = device.createTexture({ size: [1, 1], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
    device.queue.writeTexture({ texture: R.gtex }, new Uint8Array([96, 128, 64, 255]), { bytesPerRow: 256 }, [1, 1]);
    /* Tuiles de FEUILLAGE : tableau de textures (couches 512x512 rgba). Défaut :
       1x1x1 vert. setVegTiles([{data,w,h},...]) — l'ordre = les couches des
       matériaux (leafLayer = index + 1). writeTexture n'exige pas d'alignement. */
    R.vtex = device.createTexture({ size: [1, 1, 1], format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    device.queue.writeTexture({ texture: R.vtex }, new Uint8Array([80, 120, 60, 255]), { bytesPerRow: 4 }, [1, 1, 1]);
    /* TOLES PERCEES : leur masque garde sa resolution, decoupe en nx x ny tuiles rangees a la suite dans le
       tableau des feuillages (voir bpo-render-hook) ; une matiere du mode 5 y renvoie par leafLayer = -(couche + 2).
       Bord franc au demi-niveau du masque interpole : l'accumulation lisse. Ce programme n'est compile que si la
       scene contient une tole percee, les autres gardent le leur a l'identique. (Mesure : une seconde texture
       dans la boucle de parcours, ou des select() a la place du if, doublent le temps de rendu.) */
    /* RELIEF ET NUAGES de la vue (niveaux Belle et Maximale) : meme principe, le programme ne change que si la scene s'en sert.
       Le relief d'une matiere est porte par ior (10 + metres). A appeler avant activeMasques. */
    var SOURCE = WGSL_TRACE;
    R.activeRelief = function (suite, eau) { SOURCE = sourceRelief(eau); if (!suite) R._code = SOURCE; };   /* suite : activeMasques donne l'ensemble */
    R.activeMasques = function (nx, ny, S) {
      var c = SOURCE, dem = 0.5 / S, m = function (a, b) { c = c.replace(a, b); };
      m('/*MASQUES:OU*/', ' || layer <= -2');
      m('/*MASQUES:TUILE*/', 'var uvt = uvh; var cou = layer; var seuil = 0.5; if (layer <= -2) { let u = fract(uvh) * vec2f(' + nx + '.0, ' + ny + '.0); let t = floor(u);' +
        ' uvt = clamp(u - t, vec2f(' + dem + '), vec2f(' + (1 - dem) + ')); cou = -2 - layer + i32(t.y) * ' + nx + ' + i32(t.x); } else { seuil = rnd(); }');
      m('uvh/*MASQUES:UV*/', 'uvt'); m('layer/*MASQUES:COUCHE*/', 'cou'); m('rnd()/*MASQUES:SEUIL*/', 'seuil');
      R._code = c;
    };
    R.setVegTiles = function (tiles) {
      try {
        tiles = tiles || [];
        var ref = null; for (var i = 0; i < tiles.length; i++) { if (tiles[i] && tiles[i].data) { ref = tiles[i]; break; } }
        if (!ref) return;
        var S = ref.w, n = Math.max(1, tiles.length);
        /* NIVEAUX DE DETAIL (28/08) : sans eux, une texture repetee (carrelage,
           bardage, grillage, decalque) est echantillonnee au niveau 0 quelle
           que soit sa taille a l'ecran — un pixel couvrant plusieurs motifs
           donne un moire STABLE que l'accumulation n'efface pas. On genere la
           pyramide par moyenne 2x2 ponderee par l'alpha (voir _reduire). Cout
           mesure : +33 % de memoire de tuiles (+60 Mo au pire a 180 couches)
           et 3,6 a 4,9 ms par couche de 512 selon le profil de la tuile, soit
           ~0,9 s au pire sur une scene a 180 couches — a comparer aux 5,5 s
           du BVH sur la meme scene. Chiffres du correctif : voir lodAt. */
        var NIV = 1; { var _w = S; while (_w > 1) { _w >>= 1; NIV++; } }
        var t = device.createTexture({ size: [S, S, n], format: 'rgba8unorm',
          mipLevelCount: NIV,
          usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
        /* Moyenne 2x2 PONDEREE PAR L'ALPHA.
           La ponderation n'est pas un raffinement, c'est la correction d'un
           defaut connu du depot : sous alpha = 0, les tuiles issues d'un canvas
           2D portent du NOIR (getImageData demultiplie ; mesure sur les tuiles
           livrees : RGB (21,21,21) a (44,28,23) sur les cheveux). Une moyenne
           arithmetique melangerait ce noir a la couleur des texels opaques,
           alors que la DECOUPE, restee au niveau 0, vient justement de le
           rejeter : silhouette nette, mais couleur assombrie — d'autant plus
           que l'objet est loin. app.html dit deja la meme chose ailleurs, sous
           le commentaire « FRANGE NOIRE DES MIPMAPS », mais son garde-fou ne
           couvre qu'une famille de tuiles sur quatre ; ponderer ici les traite
           toutes, sans avoir a deviner une couleur de fond.
             RGB = somme(RGB_i x a_i) / somme(a_i)   ;   A = moyenne(a_i)
           CHEMIN RAPIDE quand les quatre alphas sont EGAUX — le cas de
           l'immense majorite des texels (tout opaque, ou tout transparent) :
           la ponderation s'y confond avec la moyenne simple, qu'on calcule
           alors sur un entier 32 bits, (v & 0xfefefefe) >>> 1 divisant chaque
           canal sans qu'une retenue passe au voisin. Ce chemin absorbe aussi
           le cas somme(a) = 0, donc aucune division par zero n'est possible.
           On lit les canaux par une vue d'octets et non par des decalages :
           l'ordre des octets dans le mot n'a alors pas a etre suppose.
           JUSTESSE, mesuree par CODE/vehicules/outils/test-reduire.js sur un
           temoin dont on connait la reponse (disque d'UNE couleur sur fond
           transparent — toute reduction correcte doit rendre exactement cette
           couleur) : ecart 0 a tous les niveaux, contre une derive de
           (220,90,40) vers (160,65,29) au niveau 5 sans ponderation, soit
           -27 % de luminance, et jusqu'a 335 d'ecart sur un texel de lisiere.
           COUT : x1,3 a x2,1 selon le profil de tuile. */
        function _reduire(src, w) {
          var h = w >> 1, out = new Uint32Array(h * h);
          var s8 = new Uint8Array(src.buffer, src.byteOffset, src.length * 4);
          var o8 = new Uint8Array(out.buffer);
          for (var y = 0; y < h; y++) {
            var l0 = (y * 2) * w, l1 = l0 + w, o = y * h;
            for (var x = 0; x < h; x++) {
              var i = x * 2, q0 = l0 + i, q1 = q0 + 1, q2 = l1 + i, q3 = q2 + 1;
              var b0 = q0 * 4, b1 = q1 * 4, b2 = q2 * 4, b3 = q3 * 4;
              var a0 = s8[b0 + 3], a1 = s8[b1 + 3], a2 = s8[b2 + 3], a3 = s8[b3 + 3];
              if (a0 === a1 && a1 === a2 && a2 === a3) {
                var u = (((src[q0] & 0xfefefefe) >>> 1) + ((src[q1] & 0xfefefefe) >>> 1)) >>> 0;
                var v = (((src[q2] & 0xfefefefe) >>> 1) + ((src[q3] & 0xfefefefe) >>> 1)) >>> 0;
                out[o + x] = (((u & 0xfefefefe) >>> 1) + ((v & 0xfefefefe) >>> 1)) >>> 0;
                continue;
              }
              var sa = a0 + a1 + a2 + a3, d = (o + x) * 4, r = sa >> 1;
              for (var c = 0; c < 3; c++) {
                o8[d + c] = (s8[b0 + c] * a0 + s8[b1 + c] * a1 +
                             s8[b2 + c] * a2 + s8[b3 + c] * a3 + r) / sa;
              }
              o8[d + 3] = (sa + 2) >> 2;
            }
          }
          return out;
        }
        for (var l = 0; l < n; l++) {
          var T = tiles[l];
          if (T && T.data && T.w === S && T.h === S) {
            /* La vue 32 bits exige un decalage multiple de 4 ; les pixels
               d'une ImageData commencent a 0, mais une tuile recadree pourrait
               ne pas le faire — on recopie plutot que de lancer une exception
               a l'ouverture du rendu. */
            var src = T.data, off = src.byteOffset || 0;
            if (!src.buffer || (off & 3)) { src = new Uint8Array(src); off = 0; }
            var lvl = new Uint32Array(src.buffer, off, (src.byteLength || src.length) >> 2);
            var lw = S;
            for (var m = 0; m < NIV; m++) {
              device.queue.writeTexture({ texture: t, mipLevel: m, origin: [0, 0, l] },
                new Uint8Array(lvl.buffer, lvl.byteOffset, lvl.byteLength),
                { bytesPerRow: lw * 4, rowsPerImage: lw }, [lw, lw, 1]);
              if (lw > 1) { lvl = _reduire(lvl, lw); lw >>= 1; }
            }
          }
          else if (T && T.data) {
            /* une tuile aux dimensions differentes de la couche est ECARTEE :
               sa couche resterait noire sans que rien ne le dise. Le hook
               recalibre tout en amont, donc ce cas ne devrait pas survenir —
               s'il survient, c'est que le recalibrage a ete contourne
               (signale par code-8e, 28/08). */
            console.warn('[rendu] tuile ' + l + ' ecartee : ' + T.w + 'x' + T.h + ' au lieu de ' + S + 'x' + S);
          }
        }
        if (R.vtex) { try { R.vtex.destroy(); } catch (e) {} }
        R.vtex = t;
        if (R.buffers.tris) { R._makeBinds(); R.reset(); }
      } catch (e) { console.warn('setVegTiles:', e); }
    };
    /* Fournit la tuile photo (ImageBitmap) — reset de l'accumulateur, la scène repart propre. */
    /* CIEL PHOTO : 1x1 bleu tant que setSkyTex n'a rien fourni. */
    R.skytex = device.createTexture({ size: [1, 1], format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    device.queue.writeTexture({ texture: R.skytex }, new Uint8Array([110, 150, 210, 255]), { bytesPerRow: 4 }, [1, 1]);
    R.useSky = 0;
    /* nuages en volume de la vue : { n, d } en demi-flottants, couleur deja ponderee par la couverture */
    R.setNuages = function (c) {
      try {
        var t = device.createTexture({ size: [c.n, c.n], format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
        device.queue.writeTexture({ texture: t }, c.d, { bytesPerRow: c.n * 8 }, [c.n, c.n]);
        if (R.skytex) { try { R.skytex.destroy(); } catch (e) {} }
        R.skytex = t; R.nua = 1; if (R.buffers.tris) { R._makeBinds(); R.reset(); }
      } catch (e) { console.warn('setNuages:', e); }
    };
    R.setSkyTex = function (bmp) {
      try {
        if (!bmp) { R.useSky = 0; if (R.buffers.tris) { R.reset(); } return; }
        var t = device.createTexture({ size: [bmp.width, bmp.height], format: 'rgba8unorm',
          usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
        device.queue.copyExternalImageToTexture({ source: bmp }, { texture: t }, [bmp.width, bmp.height]);
        if (R.skytex) { try { R.skytex.destroy(); } catch (e) {} }
        R.skytex = t; R.useSky = 1;
        if (R.buffers.tris) { R._makeBinds(); R.reset(); }
      } catch (e) { console.warn('setSkyTex:', e); }
    };
    /* en décor de scène, la même liaison porte le masque des percements du terrain (canvas) */
    R.setGroundTex = function (bmp) {
      try {
        var t = device.createTexture({ size: [bmp.width, bmp.height], format: 'rgba8unorm',
          usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
        device.queue.copyExternalImageToTexture({ source: bmp }, { texture: t }, [bmp.width, bmp.height]);
        if (R.gtex) { try { R.gtex.destroy(); } catch (e) {} }
        R.gtex = t;
        if (R.buffers.tris) { R._makeBinds(); R.reset(); }
      } catch (e) { console.warn('setGroundTex:', e); }
    };

    R.setScene = function (scene) {
      const P = packScene(scene);
      R.scenePacked = P;
      for (const k of ['tris', 'mats', 'nodes', 'rights', 'uvs', 'nrms']) if (R.buffers[k]) { try { R.buffers[k].destroy(); } catch (e) {} }
      R.buffers.tris = mkStorage(P.triBuf);
      R.buffers.mats = mkStorage(P.matBuf);
      R.buffers.nodes = mkStorage(P.nodeBuf);
      R.buffers.rights = mkStorage(P.rightBuf);
      R.buffers.uvs = mkStorage(P.uvBuf);
      R.buffers.nrms = mkStorage(P.nrmBuf);
      R._allocAccum();
      R._makeBinds();
      R.reset();
    };

    R._allocAccum = function () {
      const px = R.W * R.H;
      if (R.buffers.accum) R.buffers.accum.destroy();
      R.buffers.accum = device.createBuffer({ size: px * 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC });
      if (R.buffers.halo) R.buffers.halo.destroy();
      R.buffers.halo = device.createBuffer({ size: Math.ceil(R.W / 8) * Math.ceil(R.H / 8) * 16, usage: GPUBufferUsage.STORAGE });
    };

    R._makeBinds = function () {
      if (!R.pipe || !R.haloPipe) return;   /* R.pret() le refera */
      R.bind = device.createBindGroup({
        layout: R.pipe.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: R.uni } },
          { binding: 1, resource: { buffer: R.buffers.tris } },
          { binding: 2, resource: { buffer: R.buffers.mats } },
          { binding: 3, resource: { buffer: R.buffers.nodes } },
          { binding: 4, resource: { buffer: R.buffers.rights } },
          { binding: 5, resource: { buffer: R.buffers.accum } },
          { binding: 6, resource: { buffer: R.buffers.lights } },
          { binding: 7, resource: R.gsampler },
          { binding: 8, resource: R.gtex.createView() },
          { binding: 9, resource: { buffer: R.buffers.uvs } },
          { binding: 10, resource: R.vtex.createView({ dimension: '2d-array' }) },
          { binding: 11, resource: R.skytex.createView() },
          { binding: 12, resource: { buffer: R.buffers.nrms } }
        ]
      });
      R.pbind = device.createBindGroup({
        layout: R.present.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: R.puni } },
          { binding: 1, resource: { buffer: R.buffers.accum } },
          { binding: 2, resource: { buffer: R.buffers.halo } }
        ]
      });
      R.hbind = device.createBindGroup({ layout: R.haloPipe.getBindGroupLayout(0), entries: [
        { binding: 0, resource: { buffer: R.puni } }, { binding: 1, resource: { buffer: R.buffers.accum } }, { binding: 2, resource: { buffer: R.buffers.halo } }] });
    };

    R.setCamera = function (c) { R.cam = c; R.reset(); };
    R.setEnv = function (e) { R.env = e; R.reset(); };
    /* Lampes ponctuelles : liste de { pos:[x,y,z], radius, color:[r,g,b], intensity }.
       Chaque lampe = 2 vec4f : (pos.xyz, rayon) puis (couleur.rgb, intensité). */
    R.setLights = function (list) {
      list = list || [];
      var n = list.length, buf = new Float32Array(Math.max(1, n) * 8);
      for (var i = 0; i < n; i++) {
        var L = list[i], p = L.pos || [0, 0, 0], c = L.color || [1, 1, 1];
        buf[i * 8] = p[0]; buf[i * 8 + 1] = p[1]; buf[i * 8 + 2] = p[2]; buf[i * 8 + 3] = (L.radius == null ? 0.15 : L.radius);
        buf[i * 8 + 4] = c[0]; buf[i * 8 + 5] = c[1]; buf[i * 8 + 6] = c[2]; buf[i * 8 + 7] = (L.intensity == null ? 30 : L.intensity);
      }
      if (R.buffers.lights) R.buffers.lights.destroy();
      R.buffers.lights = mkStorage(buf);
      R.nLights = n;
      R._makeBinds(); R.reset();
    };
    R.setOpts = function (o) { Object.assign(R.opts, o || {}); R.reset(); };
    R.onProgress = function (fn) { R._prog = fn; };

    R.reset = function () {
      R.frame = 0;
      if (R.buffers.accum) device.queue.writeBuffer(R.buffers.accum, 0, new Float32Array(R.W * R.H * 4));
    };

    function norm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
    function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

    R._writeUniforms = function () {
      const c = R.cam, e = R.env;
      const fwd = norm([c.target[0] - c.origin[0], c.target[1] - c.origin[1], c.target[2] - c.origin[2]]);
      const right = norm(cross(fwd, c.up || [0, 1, 0]));
      const up = cross(right, fwd);
      const tan = Math.tan((c.fovY || 0.95) * 0.5);
      const u = new Float32Array(64), A = e.amb || null;
      u.set([c.origin[0], c.origin[1], c.origin[2], tan], 0);
      u.set([right[0], right[1], right[2], c.aspect || (R.W / R.H)], 4);
      u.set([up[0], up[1], up[2], c.aperture || 0], 8);      /* rayon d'ouverture (m) — 0 = sans DoF */
      /* repli : ouverture sans distance fournie -> mise au point sur la CIBLE
         (sans lui, focus a 20 cm = image entierement floue ; revue 26/08) */
      var _fd = c.focusDist || Math.hypot(c.target[0] - c.origin[0], c.target[1] - c.origin[1], c.target[2] - c.origin[2]) || 0;
      u.set([fwd[0], fwd[1], fwd[2], _fd], 12);               /* distance de mise au point (m) */
      u.set([R.W, R.H, R.frame, R.opts.bounces], 16);
      const sd = norm(e.sunDir);
      u.set([sd[0], sd[1], sd[2], e.sunAngle || 0.05], 20);
      u.set([e.sunColor[0], e.sunColor[1], e.sunColor[2], e.sunIntensity == null ? 3.0 : e.sunIntensity], 24);
      u.set([e.skyTop[0], e.skyTop[1], e.skyTop[2], (A ? A.nua && R.nua : R.useSky) ? 1 : 0], 28);
      u.set([e.skyHor[0], e.skyHor[1], e.skyHor[2], Math.atan2(sd[0], sd[2])], 32);   /* azimut du soleil : la voute photo tourne avec lui */
      u.set([e.skyGround[0], e.skyGround[1], e.skyGround[2], e.skyInt == null ? 1.0 : e.skyInt], 36);
      u.set([R.nLights || 0, A ? 1 : 0, A ? A.lamp : 0, A && A.trou ? 1 : 0], 40);
      if (A) { u.set([A.glow[0], A.glow[1], A.glow[2], A.tv], 44); u.set([A.te, A.eau, A.flat, A.dec], 48); u.set([A.cen[0], A.cen[1], A.coupe || 0, 0], 52); if (A.trou) u.set(A.trou, 56); if (A.herbe) u.set(A.herbe, 60); }
      device.queue.writeBuffer(R.uni, 0, u);
      const pu = new Float32Array(24);
      pu.set([R.W, R.H, A ? 1 : 0, A ? A.ex : 1], 0);
      if (A) { const z = sd[0] * fwd[0] + sd[1] * fwd[1] + sd[2] * fwd[2];                    /* soleil à l'écran, pour les rayons */
        if (z > 0.001) { const X = 0.5 + 0.5 * (sd[0] * right[0] + sd[1] * right[1] + sd[2] * right[2]) / (z * tan * (c.aspect || (R.W / R.H))), Y = 0.5 - 0.5 * (sd[0] * up[0] + sd[1] * up[1] + sd[2] * up[2]) / (z * tan);
          const off = Math.max(Math.abs(X - 0.5), Math.abs(Y - 0.5)); pu.set([X, Y, Math.max(0, 1 - Math.max(0, off - 0.4) * 1.7), 0], 8); } }
      pu.set([e.expo == null ? 1.0 : e.expo, e.warm == null ? 0.5 : e.warm, 0, 0], 4);
      if (A && A.etal) { const E = A.etal; pu[6] = E.x; pu.set([E.g[0], E.g[1], E.g[2], 1, E.om[0], E.om[1], E.om[2], E.s, E.ha[0], E.ha[1], E.ha[2], E.c], 12); }
      if (A && A.pell) pu[11] = A.pell;   /* pellicule de la vue */
      device.queue.writeBuffer(R.puni, 0, pu);
    };

    R.frameStep = function () {
      if (!R.cam || !R.env || !R.scenePacked || !R.pipe || !R.bind) return;
      R._writeUniforms();
      const enc = device.createCommandEncoder();
      const cp = enc.beginComputePass();
      cp.setPipeline(R.pipe); cp.setBindGroup(0, R.bind);
      cp.dispatchWorkgroups(Math.ceil(R.W / 8), Math.ceil(R.H / 8));
      if (R.env.amb) { cp.setPipeline(R.haloPipe); cp.setBindGroup(0, R.hbind); cp.dispatchWorkgroups(Math.ceil(R.W / 64), Math.ceil(R.H / 64)); }
      cp.end();
      const rp = enc.beginRenderPass({ colorAttachments: [{ view: R.ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }] });
      rp.setPipeline(R.present); rp.setBindGroup(0, R.pbind); rp.draw(3);
      rp.end();
      device.queue.submit([enc.finish()]);
      R.frame++;
      if (R._prog) R._prog(R.frame);
    };

    R.start = function () { if (R.running) return; R.running = true; 
      /* au plus deux images en attente sur la carte : au-dela, un telephone prend plusieurs secondes de retard et n'entend plus les doigts */
      const loop = () => { if (!R.running) return; if ((R._vol || 0) < 2) { R._vol = (R._vol || 0) + 1; const fini = () => { R._vol = Math.max(0, R._vol - 1); }; R.frameStep();
          try { device.queue.onSubmittedWorkDone().then(fini, fini); } catch (e) { fini(); } } R._raf = requestAnimationFrame(loop); }; loop(); };
    R.stop = function () { R.running = false; if (R._raf) cancelAnimationFrame(R._raf); R._raf = 0; };

    /* fin du rendu : toute sa memoire est rendue, la carte reste pour le suivant */
    R.libere = function () { R.stop(); const f = o => { try { if (o && o.destroy) o.destroy(); } catch (e) {} };
      for (const k in R.buffers) f(R.buffers[k]); R.buffers = {}; [R.uni, R.puni, R.gtex, R.vtex, R.skytex].forEach(f); R.scenePacked = null; try { ctx.unconfigure(); } catch (e) {} canvas.width = canvas.height = 1; };

    R.toPNG = function () { return canvas.toDataURL('image/png'); };

    R.resize = function (w, h) { R.stop(); canvas.width = w; canvas.height = h; R.W = w; R.H = h; ctx.configure({ device, format, alphaMode: 'opaque' }); R._allocAccum(); R._makeBinds(); R.reset(); };

    return R;
  };

  if (typeof window !== 'undefined') window.BPO_RT = RT;
  if (typeof module !== 'undefined' && module.exports) module.exports = { buildBVH, packScene };
})();
