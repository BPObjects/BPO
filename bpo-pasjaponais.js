/* ============================================================================
   BPO — pas japonais et allées de jardin (02/01/2027, demande AL)
   ----------------------------------------------------------------------------
   Un cheminement piéton autour d'un bâti : des éléments posés un à un le long
   d'un tracé (pierres naturelles, dalles, rondelles de bois, traverses), ou une
   allée continue (opus incertum, pavés, bande de gravier, platelage).
     TRACÉ     droit, arc, sinueux, équerre, en U, tour de bâtiment, points libres.
     ÉLÉMENTS  forme, matière, taille, pas, rangées, hasard réglé par un tirage.
     LIT       gravier, sable, écorces… sous les éléments, bordures des deux côtés.
     BALISAGE  bornes le long du chemin.
   Repères du métier : un pas de marche fait 60 à 65 cm d'axe en axe ; une dalle
   de pas japonais fait 40 à 60 cm ; une allée se marche seul à 80 cm, à deux à
   1,20 m. Les valeurs de départ en viennent.
   Cotes des réglages en centimètres, calcul en mètres. Tout finit dans FC : le
   rendu, les exports et la scène reçoivent les mêmes solides.
   L'herbe de la vue pousse ENTRE les éléments : zones() rend une zone sans herbe
   par élément, et non la boîte de l'objet entier.
   ============================================================================ */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_pasjap) return;
const TAU = Math.PI*2, PI = Math.PI, cos = Math.cos, sin = Math.sin, min = Math.min, max = Math.max, hyp = Math.hypot, abs = Math.abs;
const lim = (v, a, b) => max(a, min(b, v));
/* tirage au hasard, toujours le même pour un même germe */
const alea = g => () => { g = (g+0x6D2B79F5)|0; let t = Math.imul(g^g>>>15, 1|g); t = t+Math.imul(t^t>>>7, 61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };

/* ---- matières : nom, couleur, texture, poli, échelle de la texture ---- */
const MATS = {
  calcaire: ['Calcaire', [205, 198, 182], 'pierre_calcaire'], gres: ['Grès', [186, 160, 124], 'gres'], granit: ['Granit', [150, 148, 148], 'granit'], ardoise: ['Ardoise', [74, 78, 84], 'ardoise'],
  basalte: ['Basalte', [70, 70, 74], 'basalte'], pierrebleue: ['Pierre bleue', [92, 100, 108], 'pierre_bleue'], travertin: ['Travertin', [210, 194, 168], 'travertin'], quartzite: ['Quartzite', [170, 160, 150], 'quartzite'],
  beton: ['Béton gris', [170, 170, 165], 'beton_lisse'], betonsombre: ['Béton anthracite', [96, 98, 100], 'beton_anthracite'], betonsable: ['Béton sablé', [200, 188, 164], 'beton_sable'], dallageclair: ['Dallage clair', [214, 210, 200], 'dallage_gris_clair'],
  terrecuite: ['Terre cuite', [176, 104, 72], 'terre_cuite'], grescerame: ['Grès cérame', [190, 186, 178], 'gres_cerame'], brique: ['Brique', [172, 92, 68], 'brique_rouge'],
  chene: ['Chêne', [176, 140, 96], 'chene_clair'], pin: ['Pin traité', [190, 150, 104], 'pin'], meleze: ['Mélèze', [186, 140, 98], 'meleze'], teck: ['Bois exotique', [140, 96, 64], 'teck'], boisvieilli: ['Bois grisé', [130, 120, 108], 'bois_vieilli'], boisbrule: ['Bois brûlé', [40, 38, 36], 'bois_brule'],
  corten: ['Acier Corten', [122, 70, 45], 'acier_corten'], acier: ['Acier galvanisé', [168, 172, 176], 'acier_galva'], aciernoir: ['Acier noir', [46, 47, 50], 'acier_noir'],
  gravier: ['Gravier', [190, 184, 172], 'galet', null, 4], sable: ['Sable', [214, 196, 150], 'quartz_sable'], stabilise: ['Sable stabilisé', [198, 178, 140], 'beton_sable'], ecorce: ['Écorces', [96, 66, 44], null, .95], terre: ['Terre', [110, 84, 60], null, .95],
  gazon: ['Gazon', [92, 128, 62], 'gazon'], mortier: ['Mortier', [176, 172, 164], 'mortier'], enrobe: ['Enrobé', [60, 62, 66], 'pbr_enrobe_noir'],
  paveschevrons: ['Pavés en chevrons', [150, 120, 100], 'pbr_paves_chevrons'], pavesherbe: ['Pavés enherbés', [130, 136, 110], 'pbr_paves_enherbes'], paveshexa: ['Pavés hexagonaux', [150, 150, 146], 'pbr_paves_hexagonaux'],
  pierresplates: ['Pierres plates', [168, 158, 140], 'pbr_pierres_plates'], dallestc: ['Dalles de terre cuite', [176, 110, 80], 'pbr_dalles_terre_cuite'], dallesgranit: ['Dalles de granit', [150, 148, 146], 'pbr_granit_dalles'], platelage: ['Lames de terrasse', [150, 110, 76], 'pbr_terrasse_bois']
};
const mat = id => { const m = MATS[id] || MATS.calcaire; return { c: m[1], t: m[2], ro: m[3], k: m[4] }; };
const mm = L => L.map(id => ({ id, l: MATS[id][0] }));
const M_PIERRE = ['calcaire', 'gres', 'granit', 'ardoise', 'basalte', 'pierrebleue', 'travertin', 'quartzite'], M_BETON = ['beton', 'betonsombre', 'betonsable', 'dallageclair', 'terrecuite', 'grescerame', 'brique'], M_BOIS = ['chene', 'pin', 'meleze', 'teck', 'boisvieilli', 'boisbrule'];
const M_BANDE = ['gravier', 'sable', 'stabilise', 'ecorce', 'enrobe', 'beton', 'betonsable', 'paveschevrons', 'pavesherbe', 'paveshexa', 'pierresplates', 'dallestc', 'dallesgranit', 'platelage'];
const ECORCE = { c: [74, 56, 42], ro: .95 };
const FORMES = [['irreg', 'Pierre naturelle'], ['rect', 'Dalle rectangulaire'], ['rond', 'Dalle ronde'], ['hexa', 'Hexagone'], ['rondin', 'Rondelle de bois'], ['planche', 'Planche ou traverse'], ['opus', 'Opus incertum'], ['pave', 'Pavés'], ['bande', 'Revêtement continu']];
const UNE_A_UNE = { irreg: 1, rect: 1, rond: 1, hexa: 1, rondin: 1, planche: 1 };
const matsDe = f => f === 'bande' ? M_BANDE : f === 'rondin' || f === 'planche' ? M_BOIS.concat(['betonsombre', 'corten']) : f === 'irreg' || f === 'opus' ? M_PIERRE.concat(['beton', 'betonsable']) : M_PIERRE.concat(M_BETON, M_BOIS);
const FONDS = [['aucun', 'Sans'], ['gravier', 'Gravier'], ['sable', 'Sable'], ['stabilise', 'Sable stabilisé'], ['ecorce', 'Écorces'], ['terre', 'Terre'], ['gazon', 'Gazon'], ['mortier', 'Mortier'], ['enrobe', 'Enrobé']];
/* bordure : matière, épaisseur en mètres */
const BORDS = { aucune: ['Sans'], corten: ['Acier Corten', 'corten', .006], acier: ['Acier galvanisé', 'acier', .006], bois: ['Bois', 'pin', .035], pierre: ['Pierre', 'granit', .10], beton: ['Béton', 'beton', .06], brique: ['Brique', 'brique', .055] };

/* ---- réglages ---- */
const BASE = { forme: 'irreg', mat: 'calcaire', lon: 50, lar: 42, ep: 3, pas: 63, files: 1, entre: 15, quinc: 1, zig: 0, varT: 18, rot: 20, dev: 4, arr: 25, joint: 2, app: 'decale', graine: 7,
  trace: 'sinueux', long: 800, rayon: 600, angle: 90, ampl: 60, ondes: 1, a: 1000, b: 800, dist: 150, cotes: 4, coin: 120, pts: '0,0 300,120 650,60 900,260', lisse: 1, boucle: 0,
  largeur: 110, fond: 'aucun', bord: 'aucune', bordH: 6, lum: 'aucune', lumPas: 300, lumH: 55 };
/* modèles : tout ce qui fait l'allée, pas son tracé */
const CLES = ['forme', 'mat', 'lon', 'lar', 'ep', 'pas', 'files', 'entre', 'quinc', 'zig', 'varT', 'rot', 'dev', 'arr', 'joint', 'app', 'largeur', 'fond', 'bord', 'bordH'];
const MODELES = [
  ['pierres', 'Pierres naturelles', {}],
  ['ardoises', 'Ardoises', { mat: 'ardoise', lon: 60, lar: 48, ep: 2.5, arr: 0, varT: 25, rot: 35 }],
  ['zen', 'Jardin japonais', { mat: 'basalte', lon: 46, lar: 40, arr: 70, varT: 22, rot: 90, dev: 8, pas: 58, fond: 'gravier', largeur: 130, bord: 'corten', bordH: 5 }],
  ['carrees', 'Dalles carrées', { forme: 'rect', mat: 'betonsable', lon: 50, lar: 50, ep: 4, pas: 65, varT: 0, rot: 0, dev: 0, arr: 0 }],
  ['longues', 'Dalles longues décalées', { forme: 'rect', mat: 'betonsombre', lon: 35, lar: 110, ep: 4, pas: 50, zig: 18, varT: 0, rot: 0, dev: 0, arr: 0 }],
  ['double', 'Dalles en deux rangées', { forme: 'rect', mat: 'grescerame', lon: 60, lar: 60, ep: 3, pas: 75, files: 2, entre: 15, quinc: 1, varT: 0, rot: 0, dev: 0, arr: 0 }],
  ['rondes', 'Dalles rondes', { forme: 'rond', mat: 'beton', lon: 45, ep: 4, pas: 62, varT: 0, rot: 0, dev: 6, zig: 6 }],
  ['hexa', 'Hexagones', { forme: 'hexa', mat: 'dallageclair', lon: 52, ep: 4, pas: 62, varT: 0, rot: 0, dev: 0, zig: 10 }],
  ['rondins', 'Rondelles de bois', { forme: 'rondin', mat: 'chene', lon: 40, ep: 6, pas: 55, varT: 25, rot: 180, dev: 8, zig: 8 }],
  ['traverses', 'Traverses en bois', { forme: 'planche', mat: 'boisvieilli', lon: 22, lar: 120, ep: 5, pas: 45, varT: 0, rot: 0, dev: 0, fond: 'gravier', largeur: 130 }],
  ['platelage', 'Platelage en bois', { forme: 'planche', mat: 'pin', lon: 14, lar: 120, ep: 6, pas: 14.6, varT: 0, rot: 0, dev: 0 }],
  ['opus', 'Opus incertum', { forme: 'opus', mat: 'gres', lon: 45, ep: 3, joint: 2.5, arr: 0, fond: 'mortier', largeur: 130 }],
  ['opusherbe', 'Dalles à joints d’herbe', { forme: 'opus', mat: 'calcaire', lon: 55, ep: 2.5, joint: 6, arr: 40, fond: 'aucun', largeur: 150 }],
  ['paves', 'Allée pavée', { forme: 'pave', mat: 'granit', lon: 10, lar: 20, ep: 4, joint: 1, app: 'decale', fond: 'sable', largeur: 122, bord: 'pierre', bordH: 6 }],
  ['briques', 'Allée en briques', { forme: 'pave', mat: 'brique', lon: 6, lar: 22, ep: 4, joint: 1, app: 'decale', fond: 'sable', largeur: 116, bord: 'brique', bordH: 5 }],
  ['gravier', 'Allée de gravier', { forme: 'bande', mat: 'gravier', ep: 2, largeur: 120, bord: 'corten', bordH: 6 }],
  ['dallesgravier', 'Dalles sur gravier', { forme: 'rect', mat: 'betonsombre', lon: 60, lar: 60, ep: 4, pas: 75, varT: 0, rot: 0, dev: 0, arr: 0, fond: 'gravier', largeur: 120, bord: 'acier', bordH: 6 }]
];
const modele = id => { const e = MODELES.find(x => x[0] === id) || MODELES[0], o = {}; CLES.forEach(k => { o[k] = e[2][k] !== undefined ? e[2][k] : BASE[k]; }); return o; };
const PO = Object.assign({}, BASE);
function complete(src) { if (!src) return; for (const k in BASE) if (src[k] === undefined) src[k] = BASE[k]; }
const num = (v, d) => { v = +v; return isFinite(v) ? v : d; };

/* ============================ TRACÉ ============================ */
/* angles d'une ligne brisée remplacés par des arcs de rayon r */
function arrondi(P, r, ferme) {
  const n = P.length, out = [];
  for (let i = 0; i < n; i++) {
    const b = P[i]; if (!ferme && (i === 0 || i === n-1)) { out.push(b); continue; }
    const a = P[(i-1+n)%n], c = P[(i+1)%n]; let d1 = [b[0]-a[0], b[1]-a[1]], d2 = [c[0]-b[0], c[1]-b[1]]; const l1 = hyp(d1[0], d1[1]), l2 = hyp(d2[0], d2[1]);
    if (l1 < 1e-6 || l2 < 1e-6) { out.push(b); continue; } d1 = [d1[0]/l1, d1[1]/l1]; d2 = [d2[0]/l2, d2[1]/l2];
    const cr = d1[0]*d2[1]-d1[1]*d2[0], an = Math.acos(lim(d1[0]*d2[0]+d1[1]*d2[1], -1, 1)); if (an < .02 || r <= 0) { out.push(b); continue; }
    let t = r*Math.tan(an/2); const tm = min(l1, l2)*.5; if (t > tm) t = tm; const rr = t/Math.tan(an/2), sg = cr > 0 ? 1 : -1;
    const p1 = [b[0]-d1[0]*t, b[1]-d1[1]*t], cx = p1[0]-d1[1]*sg*rr, cz = p1[1]+d1[0]*sg*rr, a0 = Math.atan2(p1[1]-cz, p1[0]-cx), k = max(2, Math.ceil(an/(TAU/48)));
    for (let j = 0; j <= k; j++) { const aa = a0+sg*an*j/k; out.push([cx+rr*cos(aa), cz+rr*sin(aa)]); }
  }
  return out;
}
/* courbe qui passe par les points */
function courbe(P, ferme) {
  const n = P.length, out = [], g = i => ferme ? P[(i%n+n)%n] : P[lim(i, 0, n-1)], fin = ferme ? n : n-1;
  for (let i = 0; i < fin; i++) { const p0 = g(i-1), p1 = g(i), p2 = g(i+1), p3 = g(i+2); for (let j = 0; j < 14; j++) { const t = j/14, t2 = t*t, t3 = t2*t; out.push([0, 1].map(k => .5*(2*p1[k]+(-p0[k]+p2[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t2+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*t3))); } }
  if (!ferme) out.push(P[n-1]); return out;
}
function points(P, W) {
  const T = P.trace, L = max(.3, num(P.long, 800)/100), r = max(num(P.coin, 100)/100, W*.5+.05); let pts, ferme = false;
  if (T === 'arc') { const R = max(.5, num(P.rayon, 600)/100), A = lim(num(P.angle, 90), 5, 360)*PI/180, k = max(4, Math.ceil(A/(TAU/72))); pts = []; ferme = A > TAU-.001; for (let j = 0; j < (ferme ? k : k+1); j++) { const t = A*j/k; pts.push([R*sin(t), R*(1-cos(t))]); } }
  else if (T === 'sinueux') { const am = num(P.ampl, 60)/100, on = lim(num(P.ondes, 1), .5, 20), k = max(24, Math.ceil(on*36)); pts = []; for (let j = 0; j <= k; j++) pts.push([L*j/k, am*sin(TAU*on*j/k)]); }
  else if (T === 'equerre' || T === 'u') { const a = max(.3, num(P.a, 1000)/100), b = max(.3, num(P.b, 800)/100); pts = arrondi(T === 'u' ? [[0, 0], [a, 0], [a, b], [0, b]] : [[0, 0], [a, 0], [a, b]], r, false); }
  else if (T === 'tour') { const d = max(0, num(P.dist, 150)/100), hx = max(.3, num(P.a, 1000)/200)+d, hz = max(.3, num(P.b, 800)/200)+d, c = lim(Math.round(num(P.cotes, 4)), 1, 4);
    ferme = c === 4; pts = arrondi(c === 4 ? [[-hx, hz], [-hx, -hz], [hx, -hz], [hx, hz]] : c === 3 ? [[-hx, hz], [-hx, -hz], [hx, -hz], [hx, hz]] : c === 2 ? [[-hx, -hz], [hx, -hz], [hx, hz]] : [[-hx, hz], [hx, hz]], r, ferme); }
  else if (T === 'libre') { const Q = String(P.pts || '').trim().split(/[\s;]+/).map(s => s.split(',').map(Number)).filter(q => q.length >= 2 && isFinite(q[0]) && isFinite(q[1])).map(q => [q[0]/100, q[1]/100]).filter((q, i, A) => !i || hyp(q[0]-A[i-1][0], q[1]-A[i-1][1]) > .01);
    if (Q.length < 2) pts = [[0, 0], [L, 0]]; else { ferme = !!+P.boucle && Q.length > 2; pts = +P.lisse && Q.length > 2 ? courbe(Q, ferme) : arrondi(Q, r, ferme); } }
  else pts = [[0, 0], [L, 0]];
  pts = pts.filter((q, i, A) => !i || hyp(q[0]-A[i-1][0], q[1]-A[i-1][1]) > 1e-5);
  /* l'objet est centré sur son tracé ; le tour de bâtiment l'est sur le bâtiment */
  if (T !== 'tour') { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; pts.forEach(q => { x0 = min(x0, q[0]); x1 = max(x1, q[0]); z0 = min(z0, q[1]); z1 = max(z1, q[1]); }); const cx = (x0+x1)/2, cz = (z0+z1)/2; pts = pts.map(q => [q[0]-cx, q[1]-cz]); }
  return { pts, ferme };
}
/* abscisse le long du tracé : position, direction, point à l'écart v (à gauche du sens de marche) */
function chemin(pts, ferme) {
  if (ferme) pts = pts.concat([pts[0]]); const S = [0]; for (let i = 1; i < pts.length; i++) S[i] = S[i-1]+hyp(pts[i][0]-pts[i-1][0], pts[i][1]-pts[i-1][1]); const L = S[S.length-1] || 1;
  const pos = s => { s = ferme ? ((s%L)+L)%L : lim(s, 0, L); let lo = 0, hi = S.length-1; while (hi-lo > 1) { const m = (lo+hi)>>1; if (S[m] <= s) lo = m; else hi = m; } const k = (s-S[lo])/max(1e-9, S[hi]-S[lo]); return [pts[lo][0]+(pts[hi][0]-pts[lo][0])*k, pts[lo][1]+(pts[hi][1]-pts[lo][1])*k]; };
  const tan = (s, d) => { d = d || .06; const a = pos(ferme ? s-d : max(0, s-d)), b = pos(ferme ? s+d : min(L, s+d)), l = hyp(b[0]-a[0], b[1]-a[1]) || 1; return [(b[0]-a[0])/l, (b[1]-a[1])/l]; };
  const map = (s, v) => { const p = pos(s), t = tan(s); return [p[0]-t[1]*v, p[1]+t[0]*v]; };
  /* stations : chaque sommet du tracé, et jamais plus d'un mètre entre deux */
  const st = []; for (let i = 0; i < S.length; i++) { if (i) { const k = Math.ceil((S[i]-S[i-1])/1); for (let j = 1; j < k; j++) st.push(S[i-1]+(S[i]-S[i-1])*j/k); } if (!i || S[i]-st[st.length-1] > .04 || i === S.length-1) { if (i === S.length-1 && st.length && S[i]-st[st.length-1] <= .04) st[st.length-1] = S[i]; else st.push(S[i]); } }
  return { L, ferme, pos, tan, map, st };
}

/* ============================ CONTOURS (u dans le sens de la marche, v en travers) ============================ */
function enveloppe(P) { P = P.slice().sort((a, b) => a[0]-b[0] || a[1]-b[1]); const cr = (o, a, b) => (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]), lo = [], up = []; for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length-2], lo[lo.length-1], p) <= 0) lo.pop(); lo.push(p); } for (let i = P.length-1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cr(up[up.length-2], up[up.length-1], p) <= 0) up.pop(); up.push(p); } lo.pop(); up.pop(); return lo.concat(up); }
function cIrreg(a, b, arr, R) { const n = 7+Math.round(arr*9), amp = .2*(1-arr*.75), Q = []; for (let i = 0; i < n; i++) { const t = (i+(R()-.5)*.8*(1-arr*.6))/n*TAU, k = 1+(R()*2-1)*amp; Q.push([a*cos(t)*k, b*sin(t)*k]); } return enveloppe(Q); }
function cRect(a, b, arr) { const r = min(a, b)*lim(arr, 0, 1); if (r < .002) return [[-a, -b], [a, -b], [a, b], [-a, b]]; const Q = [], C = [[a-r, b-r, 0], [-a+r, b-r, PI/2], [-a+r, -b+r, PI], [a-r, -b+r, PI*1.5]]; C.forEach(c => { for (let j = 0; j <= 4; j++) { const t = c[2]+PI/2*j/4; Q.push([c[0]+r*cos(t), c[1]+r*sin(t)]); } }); return Q; }
function cRond(r, n, R, bruit) { const Q = []; for (let i = 0; i < n; i++) { const t = TAU*i/n, k = bruit ? 1+(R()*2-1)*bruit : 1; Q.push([r*cos(t)*k, r*sin(t)*k]); } return Q; }
/* garde la partie du polygone où (p - o).n <= d */
function coupe(Q, ox, oy, nx, ny, d) { const out = [], n = Q.length; for (let i = 0; i < n; i++) { const a = Q[i], b = Q[(i+1)%n], da = (a[0]-ox)*nx+(a[1]-oy)*ny-d, db = (b[0]-ox)*nx+(b[1]-oy)*ny-d; if (da <= 0) out.push(a); if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da/(da-db); out.push([a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t]); } } return out; }
/* coins d'un polygone adoucis : chaque sommet remplacé par deux points */
function adouci(Q, k) { if (k < .02 || Q.length < 3) return Q; const out = [], n = Q.length; for (let i = 0; i < n; i++) { const a = Q[(i-1+n)%n], b = Q[i], c = Q[(i+1)%n]; out.push([b[0]+(a[0]-b[0])*k, b[1]+(a[1]-b[1])*k], [b[0]+(c[0]-b[0])*k, b[1]+(c[1]-b[1])*k]); } return out; }
const aire = Q => { let A = 0; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i+1)%Q.length]; A += a[0]*b[1]-b[0]*a[1]; } return abs(A)/2; };

/* ============================ PLAN : ce qui sera posé, sans rien dessiner ============================ */
const PLANS = [];
function plan(P) {
  let cle; try { cle = JSON.stringify(CLES.concat(['graine', 'trace', 'long', 'rayon', 'angle', 'ampl', 'ondes', 'a', 'b', 'dist', 'cotes', 'coin', 'pts', 'lisse', 'boucle', 'lum', 'lumPas', 'lumH']).map(k => P[k])); } catch (e) { cle = null; }
  if (cle) { const h = PLANS.find(x => x.cle === cle); if (h) return h.pl; }
  const forme = FORMES.some(x => x[0] === P.forme) ? P.forme : 'irreg', une = !!UNE_A_UNE[forme];
  const a = max(.03, num(P.lon, 50)/100), b = forme === 'rond' || forme === 'hexa' || forme === 'rondin' ? a : max(.03, num(P.lar, 42)/100), ep = max(.003, num(P.ep, 3)/100);
  const files = une ? lim(Math.round(num(P.files, 1)), 1, 4) : 1, entre = max(0, num(P.entre, 15)/100), zig = une ? num(P.zig, 0)/100 : 0, dev = une ? max(0, num(P.dev, 0)/100) : 0;
  const bo = BORDS[P.bord] && P.bord !== 'aucune' ? BORDS[P.bord] : null, fond = P.fond && P.fond !== 'aucun' && MATS[P.fond] ? P.fond : null;
  const large = max(.2, num(P.largeur, 110)/100), etale = une ? (files-1)*(b+entre)+b+2*abs(zig)+2*dev : large, W = une && !fond && !bo ? etale : large;
  const T = points(P, max(W, etale)), C = chemin(T.pts, T.ferme), L = C.L, G = max(1, Math.round(num(P.graine, 7))), vt = lim(num(P.varT, 0)/100, 0, .6), rotM = num(P.rot, 0)*PI/180, arr = lim(num(P.arr, 0)/100, 0, 1), joint = max(.002, num(P.joint, 2)/100);
  const m = mat(P.mat), bois = M_BOIS.indexOf(P.mat) >= 0, ch = forme === 'planche' || bois ? .002 : forme === 'pave' ? .003 : min(.008, ep*.35);
  const pl = { C, L, W, etale, forme, ep, pieces: [], rubans: [], bornes: [], zones: [], S: 0, bordL: 0 };
  const bandes = () => { for (let i = 0; i+1 < C.st.length; i++) { const s0 = C.st[i], s1 = C.st[i+1], p = C.pos((s0+s1)/2), t = C.tan((s0+s1)/2); pl.zones.push([p[0], p[1], Math.atan2(t[1], t[0]), (s1-s0)/2+.04, max(W, etale)/2+(bo ? bo[2] : 0)+.03]); } };

  if (une) {
    let n, pas = max(.04, num(P.pas, 63)/100), s0;
    if (C.ferme) { n = max(1, Math.round(L/pas)); pas = L/n; s0 = 0; } else { n = max(1, Math.floor((L-a)/pas+1e-6)+1); s0 = (L-(n-1)*pas)/2; }
    n = min(n, Math.floor(2400/files));
    for (let f = 0; f < files; f++) { const off = (f-(files-1)/2)*(b+entre), dec = files > 1 && +P.quinc && f%2 ? pas/2 : 0;
      for (let i = 0; i < n; i++) { const R = alea(G*7919+i*104729+f*1299721), s = s0+i*pas+dec; if (!C.ferme && s > L-a*.25) continue;
        const r1 = R(), r2 = R(), r3 = R(), r4 = R(); let au = a*(1+(r1*2-1)*vt), bv = forme === 'rond' || forme === 'hexa' || forme === 'rondin' ? 0 : b*(1+(r2*2-1)*vt); if (!bv) bv = au;
        if (forme !== 'rond' && forme !== 'hexa' && forme !== 'rondin' && au > pas-.003) au = max(.02, pas-.003);
        const v = off+(i%2 ? 1 : -1)*zig+(r3*2-1)*dev, rot = (r4*2-1)*rotM, p = C.map(s, v), t = C.tan(s), an = Math.atan2(t[1], t[0])+rot;
        const Q = forme === 'irreg' ? cIrreg(au/2, bv/2, arr, R) : forme === 'rect' ? cRect(au/2, bv/2, arr*.5) : forme === 'planche' ? cRect(au/2, bv/2, 0) : forme === 'hexa' ? cRond(au/2, 6, R, 0) : cRond(au/2, forme === 'rondin' ? 18 : 24, R, forme === 'rondin' ? .035 : 0);
        const ca = cos(an), sa = sin(an), ou = R()*3, ov = R()*3, Wd = Q.map(q => [p[0]+q[0]*ca-q[1]*sa, p[1]+q[0]*sa+q[1]*ca]);
        let hu = 0, hv = 0; Q.forEach(q => { hu = max(hu, abs(q[0])); hv = max(hv, abs(q[1])); });
        pl.pieces.push({ W: Wd, loc: forme === 'planche' ? Q.map(q => [q[1]+ov, q[0]+ou]) : Q.map(q => [q[0]+ou, q[1]+ov]), h: ep*(forme === 'irreg' || forme === 'rondin' ? 1+(R()-.5)*.2 : 1), m, ch: forme === 'rondin' ? min(.02, au*.06) : ch, mc: forme === 'rondin' ? ECORCE : null, ms: forme === 'rondin' ? ECORCE : null, bas: forme === 'rondin' ? 0 : .7 });
        pl.S += aire(Q); pl.zones.push([p[0], p[1], an, hu+.02, hv+.02]); } }
    if (fond || bo || pl.zones.length > 220) { pl.zones = []; bandes(); }
  } else if (forme === 'opus') {
    const nV = max(1, Math.round(W/a)), nS = max(1, Math.round(L/a)), cs = L/nS, cv = W/nV, g = joint, seeds = [];
    for (let i = 0; i < nS; i++) { seeds.push([]); for (let j = 0; j < nV; j++) { const R = alea(G*7919+i*104729+j*1299721); seeds[i].push([(i+.5+(R()-.5)*.75)*cs, -W/2+(j+.5+(R()-.5)*.75)*cv, R]); } }
    const sd = (i, j) => { if (j < 0 || j >= nV) return null; if (C.ferme) { const k = ((i%nS)+nS)%nS, q = seeds[k][j]; return [q[0]+(i-k)*cs, q[1]]; } return i < 0 || i >= nS ? null : seeds[i][j]; };
    for (let i = 0; i < nS && pl.pieces.length < 3000; i++) for (let j = 0; j < nV; j++) { const p = seeds[i][j], R = p[2]; let Q = [[p[0]-2.5*cs, -W/2+g/2], [p[0]+2.5*cs, -W/2+g/2], [p[0]+2.5*cs, W/2-g/2], [p[0]-2.5*cs, W/2-g/2]];
      if (!C.ferme) { Q = coupe(Q, 0, 0, -1, 0, -g/2); Q = coupe(Q, L, 0, 1, 0, -g/2); }
      for (let di = -2; di <= 2 && Q.length > 2; di++) for (let dj = -2; dj <= 2 && Q.length > 2; dj++) { if (!di && !dj) continue; const q = sd(i+di, j+dj); if (!q) continue; const dx = q[0]-p[0], dy = q[1]-p[1], l = hyp(dx, dy); if (l < 1e-6) continue; Q = coupe(Q, (p[0]+q[0])/2, (p[1]+q[1])/2, dx/l, dy/l, -g/2); }
      if (Q.length < 3 || aire(Q) < .004) continue; Q = adouci(Q, arr*.3); const ou = R()*3, ov = R()*3;
      pl.pieces.push({ W: Q.map(q => C.map(q[0], q[1])), loc: Q.map(q => [q[0]+ou, q[1]+ov]), h: ep*(1+(R()-.5)*.16), m, ch, bas: .7 }); pl.S += aire(Q); }
    bandes();
  } else if (forme === 'pave') {
    const pitch0 = a+joint, nR = max(1, Math.round(L/pitch0)), pitch = L/nR, pw = b+joint, dec = P.app !== 'droit';
    for (let i = 0; i < nR && pl.pieces.length < 3000; i++) { const s0 = i*pitch+joint/2, s1 = (i+1)*pitch-joint/2, o = dec && i%2 ? pw/2 : 0;
      for (let v0 = -W/2-o; v0 < W/2; v0 += pw) { const va = max(v0+joint/2, -W/2), vb = min(v0+pw-joint/2, W/2); if (vb-va < .025) continue; const Q = [[s0, va], [s1, va], [s1, vb], [s0, vb]];
        pl.pieces.push({ W: Q.map(q => C.map(q[0], q[1])), loc: Q.map(q => [q[0]+i*.37, q[1]+i*.61]), h: ep, m, ch, bas: .7 }); pl.S += (s1-s0)*(vb-va); } }
    bandes();
  } else { pl.rubans.push({ v0: -W/2, v1: W/2, y0: 0, y1: ep, m }); pl.S = L*W; bandes(); }

  if (fond && forme !== 'bande') pl.rubans.push({ v0: -W/2, v1: W/2, y0: 0, y1: min(.012, ep*.6), m: mat(fond), plat: 1 });
  if (bo) { const bh = max(.01, num(P.bordH, 6)/100), mb = mat(bo[1]); pl.rubans.push({ v0: W/2, v1: W/2+bo[2], y0: 0, y1: bh, m: mb }, { v0: -W/2-bo[2], v1: -W/2, y0: 0, y1: bh, m: mb }); pl.bordL = 2*L; }
  if (P.lum && P.lum !== 'aucune') { const lp = max(.5, num(P.lumPas, 300)/100), n = C.ferme ? max(1, Math.round(L/lp)) : max(1, Math.floor(L/lp)+1), e = C.ferme ? L/n : lp, s0 = C.ferme ? 0 : (L-(n-1)*e)/2, d = max(W, etale)/2+(bo ? bo[2] : 0)+.18;
    for (let i = 0; i < n && i < 400; i++) { const s = s0+i*e; if (P.lum === 'deux') pl.bornes.push(C.map(s, d), C.map(s, -d)); else pl.bornes.push(C.map(s, P.lum === 'alt' && i%2 ? -d : d)); } }
  if (cle) { PLANS.push({ cle, pl }); if (PLANS.length > 8) PLANS.shift(); }
  return pl;
}

/* ============================ SOLIDES ============================ */
const ech = t => { try { return texScl(t); } catch (e) { return 1; } };
/* une face ; n : normale voulue (le sens des points est remis d'aplomb) ; uv en mètres */
function face(V, n, m, uv) {
  let nx = 0, ny = 0, nz = 0; for (let i = 0; i < V.length; i++) { const a = V[i], b = V[(i+1)%V.length]; nx += a[1]*b[2]-a[2]*b[1]; ny += a[2]*b[0]-a[0]*b[2]; nz += a[0]*b[1]-a[1]*b[0]; }
  const l = hyp(nx, ny, nz); if (l < 1e-10) return; let g = [nx/l, ny/l, nz/l]; if (n && g[0]*n[0]+g[1]*n[1]+g[2]*n[2] < 0) { g = [-g[0], -g[1], -g[2]]; V = V.slice().reverse(); if (uv) uv = uv.slice().reverse(); }
  const o = { verts: V, n: g, col: m.c, al: 1, mat9: 1, vn: null, tex: m.t || null, ifc: null, hd: 1 };
  if (m.t) { const s = ech(m.t)*(m.k || 1); o.uv = (uv || V.map(p => [p[0], p[2]])).map(q => [q[0]*s, q[1]*s]); }
  if (m.ro != null || !m.t) { o.txm = 1; o.met = 0; o.rgh = m.ro == null ? .85 : m.ro; }
  FC.push(o);
}
function piece(q) {
  const W = q.W, n = W.length, h = q.h, ch = q.ch || 0, yb = h-ch*(q.bas == null ? .7 : q.bas); let cx = 0, cz = 0; W.forEach(p => { cx += p[0]; cz += p[1]; }); cx /= n; cz /= n;
  const I = ch > 0 ? W.map(p => { const d = hyp(p[0]-cx, p[1]-cz) || 1, k = min(.5, ch/d); return [p[0]+(cx-p[0])*k, p[1]+(cz-p[1])*k]; }) : W;
  const L = ch > 0 ? q.loc.map((u, i) => { const d = hyp(W[i][0]-cx, W[i][1]-cz) || 1, k = min(.5, ch/d), c = [0, 1].map(j => q.loc.reduce((s, x) => s+x[j], 0)/n); return [u[0]+(c[0]-u[0])*k, u[1]+(c[1]-u[1])*k]; }) : q.loc;
  face(I.map(p => [p[0], h, p[1]]), [0, 1, 0], q.m, L);
  let per = 0; for (let i = 0; i < n; i++) { const j = (i+1)%n, a = W[i], b = W[j], l = hyp(b[0]-a[0], b[1]-a[1]), o = [(a[0]+b[0])/2-cx, 0, (a[1]+b[1])/2-cz];
    if (ch > 0) face([[a[0], yb, a[1]], [b[0], yb, b[1]], [I[j][0], h, I[j][1]], [I[i][0], h, I[i][1]]], [o[0], hyp(o[0], o[2]), o[2]], q.mc || q.m, [q.loc[i], q.loc[j], L[j], L[i]]);
    face([[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], yb, b[1]], [a[0], yb, a[1]]], o, q.ms || q.m, [[per, 0], [per+l, 0], [per+l, yb], [per, yb]]); per += l; }
}
function ruban(C, r) {
  const st = C.st, m = r.m;
  for (let i = 0; i+1 < st.length; i++) { const s0 = st[i], s1 = st[i+1], A = C.map(s0, r.v0), B = C.map(s0, r.v1), A2 = C.map(s1, r.v0), B2 = C.map(s1, r.v1);
    face([[A[0], r.y1, A[1]], [B[0], r.y1, B[1]], [B2[0], r.y1, B2[1]], [A2[0], r.y1, A2[1]]], [0, 1, 0], m, [[s0, r.v0], [s0, r.v1], [s1, r.v1], [s1, r.v0]]);
    if (r.plat) continue;
    face([[A[0], r.y0, A[1]], [A2[0], r.y0, A2[1]], [A2[0], r.y1, A2[1]], [A[0], r.y1, A[1]]], [A[0]-B[0], 0, A[1]-B[1]], m, [[s0, r.y0], [s1, r.y0], [s1, r.y1], [s0, r.y1]]);
    face([[B[0], r.y0, B[1]], [B2[0], r.y0, B2[1]], [B2[0], r.y1, B2[1]], [B[0], r.y1, B[1]]], [B[0]-A[0], 0, B[1]-A[1]], m, [[s0, r.y0], [s1, r.y0], [s1, r.y1], [s0, r.y1]]); }
  if (!C.ferme && !r.plat) [0, st.length-1].forEach(k => { const s = st[k], A = C.map(s, r.v0), B = C.map(s, r.v1), t = C.tan(s), sg = k ? 1 : -1; face([[A[0], r.y0, A[1]], [B[0], r.y0, B[1]], [B[0], r.y1, B[1]], [A[0], r.y1, A[1]]], [t[0]*sg, 0, t[1]*sg], m, [[r.v0, r.y0], [r.v1, r.y0], [r.v1, r.y1], [r.v0, r.y1]]); });
}
const CORPS = { c: [52, 54, 58], ro: .5 }, LAMPE = { c: [246, 240, 214], ro: .3 };
function borne(p, H) { const n = 10, r = .045, y1 = H*.82, cyl = (ya, yb, m) => { for (let i = 0; i < n; i++) { const a0 = TAU*i/n, a1 = TAU*(i+1)/n, am = (a0+a1)/2; face([[p[0]+r*cos(a0), ya, p[1]+r*sin(a0)], [p[0]+r*cos(a1), ya, p[1]+r*sin(a1)], [p[0]+r*cos(a1), yb, p[1]+r*sin(a1)], [p[0]+r*cos(a0), yb, p[1]+r*sin(a0)]], [cos(am), 0, sin(am)], m); } };
  cyl(0, y1, CORPS); cyl(y1, H*.96, LAMPE); cyl(H*.96, H, CORPS); const V = []; for (let i = 0; i < n; i++) V.push([p[0]+r*cos(TAU*i/n), H, p[1]+r*sin(TAU*i/n)]); face(V, [0, 1, 0], CORPS); }

let METRE = null;
function build() {
  const P = PO; complete(P); try { _CURTEX = null; } catch (e) {}
  const i0 = FC.length, pl = plan(P); pl.rubans.forEach(r => ruban(pl.C, r)); pl.pieces.forEach(piece); const H = max(.1, num(P.lumH, 55)/100); pl.bornes.forEach(p => borne(p, H));
  METRE = { n: pl.pieces.length, L: pl.L, S: pl.S, lit: pl.L*pl.W, bord: pl.bordL, bornes: pl.bornes.length, forme: pl.forme }; metreMaj();
  const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = i0; i < FC.length; i++) for (const p of FC[i].verts) for (let k = 0; k < 3; k++) { if (p[k] < a[k]) a[k] = p[k]; if (p[k] > b[k]) b[k] = p[k]; }
  if (a[0] > b[0]) return DIMS = { w: 1, h: .1, d: 1 }; return DIMS = { w: 2*max(-a[0], b[0]), h: max(.02, b[1]), d: 2*max(-a[2], b[2]), cy: b[1]/2 };
}
/* zones sans herbe : une par élément, dans le repère de la scène si l'objet y est posé */
function zones(inst, Z) {
  Z = Z || []; try { let P = PO, tx = 0, tz = 0, th = 0; if (inst) { P = Object.assign({}, BASE, inst.params || {}); tx = (inst.x || 0)/100; tz = (inst.z || 0)/100; th = (inst.rotY || 0)*PI/180; if ((inst.y || 0) > 50) return Z; }
    const c = cos(th), s = sin(th); plan(P).zones.forEach(z => { Z.push([-z[3], -z[4], z[3], z[4], tx+z[0]*c-z[1]*s, tz+z[0]*s+z[1]*c, cos(th+z[2]), sin(th+z[2])]); }); } catch (e) {}
  return Z;
}

/* ============================ RÉGLAGES ============================ */
const sl = (key, label, mi, ma, step, unit) => ({ type: 'slider', label, unit: unit == null ? 'cm' : unit, key, min: mi, max: ma, step: step || 1 }), chx = (key, label, options) => ({ type: 'choice', label, key, options: options.map(o => ({ id: o[0], l: o[1] })) });
const fr = v => (Math.round(v*10)/10).toString().replace('.', ',');
function metreMaj() { const e = document.getElementById('pjMetre'); if (!e || !METRE) return; const M = METRE, k = M.forme === 'bande' ? '{0} m de long · {1} m²' : '{0} m de long · {2} éléments · {1} m² posés', v = [fr(M.L), fr(M.S), M.n]; try { tplText(e, k, v); } catch (x) { e.textContent = k.replace(/\{(\d)\}/g, (_, i) => v[i]); } }
function buildUI() {
  const P = PO; complete(P); const g = [], add = (title, L) => { L = L.filter(Boolean); if (L.length) g.push({ title, fields: L }); }, f = P.forme, une = !!UNE_A_UNE[f], T = P.trace, rond = f === 'rond' || f === 'hexa' || f === 'rondin';
  g.push({ fields: [{ type: 'preset', label: 'Modèle', options: MODELES.map(e => ({ l: e[1], set: modele(e[0]) })) }, { type: 'note', text: '<span id="pjMetre"></span>' }] });
  add('Tracé', [chx('trace', 'Forme du tracé', [['droit', 'Droit'], ['sinueux', 'Sinueux'], ['arc', 'En arc'], ['equerre', 'En équerre'], ['u', 'En U'], ['tour', 'Tour de bâtiment'], ['libre', 'Points libres']]),
    (T === 'droit' || T === 'sinueux') && sl('long', 'Longueur', 50, 10000, 10), T === 'sinueux' && sl('ampl', 'Amplitude', 0, 500, 5), T === 'sinueux' && sl('ondes', 'Ondulations', .5, 12, .5, ''),
    T === 'arc' && sl('rayon', 'Rayon', 100, 5000, 10), T === 'arc' && sl('angle', 'Angle', 10, 360, 5, '°'),
    T === 'equerre' && sl('a', 'Premier côté', 50, 6000, 10), T === 'equerre' && sl('b', 'Second côté', 50, 6000, 10), T === 'u' && sl('a', 'Longueur des branches', 50, 6000, 10), T === 'u' && sl('b', 'Écartement', 50, 6000, 10),
    T === 'tour' && sl('a', 'Longueur du bâtiment', 100, 10000, 10), T === 'tour' && sl('b', 'Largeur du bâtiment', 100, 10000, 10), T === 'tour' && sl('dist', 'Distance au bâtiment', 0, 1000, 5), T === 'tour' && chx('cotes', 'Côtés longés', [[4, 'Tour complet'], [3, 'Trois côtés'], [2, 'Deux côtés'], [1, 'Un côté']]),
    T === 'libre' && { type: 'verts', key: 'pts', label: 'Points du tracé', hint: 'Points « x,z » (cm) séparés par des espaces.' }, T === 'libre' && chx('lisse', 'Passage par les points', [[1, 'En courbe'], [0, 'En segments']]), T === 'libre' && chx('boucle', 'Extrémités', [[0, 'Chemin ouvert'], [1, 'Boucle fermée']]),
    (T === 'equerre' || T === 'u' || T === 'tour' || (T === 'libre' && !+P.lisse)) && sl('coin', 'Rayon des angles', 0, 1000, 5)]);
  add('Éléments', [chx('forme', 'Type', FORMES), { type: 'mat', label: 'Matière', key: 'mat', mats: mm(matsDe(f)) },
    f !== 'bande' && sl('lon', rond ? 'Diamètre' : f === 'opus' ? 'Taille des pierres' : 'Longueur (sens de la marche)', 4, 300, 1), (f === 'irreg' || f === 'rect' || f === 'planche' || f === 'pave') && sl('lar', 'Largeur (en travers)', 4, 400, 1),
    sl('ep', 'Hauteur au-dessus du sol', .5, 30, .5), une && sl('pas', 'Pas, d’axe en axe', 5, 250, .5), une && sl('files', 'Rangées', 1, 4, 1, ''), une && P.files > 1 && sl('entre', 'Espace entre rangées', 0, 200, 1), une && P.files > 1 && chx('quinc', 'Rangées', [[1, 'En quinconce'], [0, 'Alignées']]),
    une && sl('zig', 'Décalage alterné', 0, 100, 1), une && !rond && sl('varT', 'Variation de taille', 0, 50, 1, '%'), une && rond && sl('varT', 'Variation de diamètre', 0, 50, 1, '%'), une && sl('rot', 'Rotation au hasard', 0, 180, 1, '°'), une && sl('dev', 'Écart au hasard', 0, 50, 1),
    (f === 'irreg' || f === 'rect' || f === 'opus') && sl('arr', 'Arrondi', 0, 100, 1, '%'), (f === 'opus' || f === 'pave') && sl('joint', 'Joint', .2, 12, .1), f === 'pave' && chx('app', 'Appareil', [['decale', 'Joints décalés'], ['droit', 'Joints alignés']]),
    (f === 'irreg' || f === 'opus' || f === 'rondin' || (une && (P.varT > 0 || P.rot > 0 || P.dev > 0))) && sl('graine', 'Tirage', 1, 99, 1, '')]);
  add('Lit et bordures', [f !== 'bande' && chx('fond', 'Lit sous les éléments', FONDS), (!une || P.fond !== 'aucun' || P.bord !== 'aucune') && sl('largeur', 'Largeur de l’allée', 30, 600, 1), chx('bord', 'Bordures', Object.keys(BORDS).map(k => [k, BORDS[k][0]])), P.bord !== 'aucune' && sl('bordH', 'Hauteur des bordures', 1, 30, .5)]);
  add('Balisage', [chx('lum', 'Bornes lumineuses', [['aucune', 'Sans'], ['un', 'Un côté'], ['alt', 'En quinconce'], ['deux', 'Deux côtés']]), P.lum !== 'aucune' && sl('lumPas', 'Espacement des bornes', 50, 1500, 10), P.lum !== 'aucune' && sl('lumH', 'Hauteur des bornes', 15, 120, 1)]);
  buildObjUI(PO, g, buildUI); metreMaj();
}
const nom = () => ({ opus: 'Allée en opus incertum', pave: 'Allée pavée', bande: 'Allée de jardin', planche: 'Allée en bois' }[PO.forme] || 'Pas japonais')+' BPO';

window.BPO_pasjap = { P: PO, BASE, MATS, MODELES, modele, complete, build, buildUI, zones, plan, nom, metre: () => METRE };
})();
