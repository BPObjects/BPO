/* bpo-table-dessin.js — TABLE À DESSIN (29/12/2026) : dessiner sur le plan de l'objet ouvert avec une règle parallèle, des
   équerres et un compas, comme sur une vraie planche vue de dessus. Ouverte par « Divers », ou par la palette de la vue en plan.
   RÈGLES
   - pas d'outil à choisir pour tracer : on SAISIT un instrument par son corps, on TRACE en longeant son bord, ailleurs c'est à main levée ;
   - l'équerre repose toujours sur la règle : elle glisse à l'horizontale et suit la règle quand celle-ci monte ;
   - RIEN DE NEUF À ENREGISTRER : les traits sont les annotations de la vue en plan (ANNOT.items), au même format, gardées par annotStore
     et reprises par annotUndo / annotRedo. {t:'line',pts,bulge,lw,ls,col,floor} et {t:'circle',cx,cz,r,...}, en mètres, x vers la droite,
     z vers le bas ; un arc est une ligne à plusieurs segments bombés, 90 degrés au plus par segment ;
   - la table est une ACTION, pas un MODE : ni CAT, ni MODE, ni l'objet ouvert ne changent, et rien n'est reconstruit ;
   - le plan sous le papier est l'image de renderScene, prise dans un canevas à part (cv et ctx sont échangés le temps du dessin, comme
     captureView échange la caméra) ; par-dessus, les murs coupés, en traits, qui servent aussi à l'accrochage ;
   - la règle, l'équerre et la pointe du compas sont ancrées dans le dessin (mètres) ; leur taille à l'écran ne change pas avec l'échelle.
   - LES PORTES ET LES FENÊTRES sont des blocs : ils se posent sur un trait (ou sur un mur du bâtiment ouvert), l'interrompent, et le
     referment quand on les déplace ou qu'on les gomme. Leur format est décrit dans bpo-table-convertit.js, qui en fait des éléments BPO.
   - LE POCHAGE remplit la zone fermée sous le pointeur : une annotation hachurée de BPO, marquée poche:1, rangée avant les traits pour
     rester dessous. Un mur poché est lu tel quel par la conversion ; une menuiserie posée dedans l'ouvre, ôtée elle le referme.
   - LES OUTILS AU POINT (polyligne, spline, cotes, choix, dessin importé) sont dans bpo-table-outils.js. Tant qu'un outil est en main
     (T.outil), les instruments sont rangés et la feuille est à lui ; sans ce module, la table marche comme avant.
   - UNITÉS : celles des Préférences, partout. En impérial, pieds et pouces, pas et papier en pouces, échelles d'architecte américaines.
   Styles sous #td, couleurs du Cockpit (Nuit, et Studio par html.ck-studio). Un seul nom global : BPO_tabledessin. */
(function () {
'use strict';
const D = document, R = D.documentElement, TAU = Math.PI * 2, DEG = 180 / Math.PI, MM = 96 / 25.4, CLE = 'BPO_TABLE_v1';
const el = i => D.getElementById('td' + i), hyp = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), borne = (v, a, b) => Math.max(a, Math.min(b, v));
const mod = (a, m) => ((a % m) + m) % m, croix = (a, b) => a[0] * b[1] - a[1] * b[0], fr = s => typeof window.trI18N === 'function' ? window.trI18N(s) : s;
const nombre = (v, d = 2) => v.toFixed(d).replace('.', ',');
const ENCRE = '#1b1d22', ORANGE = '#ff8a3d', POLICE = 'Jost, Futura, "Century Gothic", system-ui, sans-serif';
/* plumes : épaisseur en mm sur le papier, bague de couleur normalisée (ISO 9175) */
const PLUMES = [[.13, '#7b4fa3'], [.18, '#d0342c'], [.25, '#ffffff'], [.35, '#f2c21a'], [.5, '#7a4a2a'], [.7, '#1f5fb5']];
const ECHELLES = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
const PO = .0254, ECH_US = [[1, '1:1'], [2, '6" = 1\''], [4, '3" = 1\''], [8, '1 1/2" = 1\''], [12, '1" = 1\''], [16, '3/4" = 1\''], [24, '1/2" = 1\''], [48, '1/4" = 1\''], [96, '1/8" = 1\''], [192, '1/16" = 1\''], [480, '1" = 40\''], [1200, '1" = 100\''], [2400, '1" = 200\''], [6000, '1" = 500\'']];
const imp = () => typeof PREFS !== 'undefined' && PREFS.units === 'imperial', echelles = () => imp() ? ECH_US : ECHELLES.map(n => [n, '1:' + n]);

const T = {
  vue: { k: 75.6, x: 0, z: 0 }, items: [], autres: [], etage: 0, v: 0, n: 0, r: 0,                        /* n, r : pas à annuler, à rétablir, faits ici */
  plume: .35, coul: {}, ls: 'plain', gomme: false, bloc: null, outil: null, poche: false, motif: 'noir',   /* bloc : le modèle de porte ou de fenêtre en main ; poche : on remplit, avec ce motif */
  aimant: true, plan: true,
  regle: { z: 1.2 }, eq: { type: '45', x: -1.4, miroir: false, couche: false, ang: 37, k: 1, pas: 0, cache: null }, compas: { on: false, x: 0, z: 0, r: 1, a: 0 }
};
let OUV = false, SRC = null, FOTO = null, tPhoto = 0, CONV = null;             /* CONV : le panneau de conversion ouvert {neuf, plan} */
const API = window.BPO_tabledessin = {};

/* ==================== le plan de l'objet ouvert, sous le papier ==================== */
function avecEtage(f) { const p = PLAN_STOREY; PLAN_STOREY = T.etage; try { return f(); } finally { PLAN_STOREY = p; } }
const voit = it => avecEtage(() => annotVisible(it));
/* sous WebGL, la scène n'a pas de liste de faces : on la prend objet par objet, dans un temps borné ; au-delà, leur emprise */
function facesScene() {
  const L = [], t0 = performance.now();
  (SCENE.instances || []).forEach(i => {
    let f = null; if (L.length < 250000 && performance.now() - t0 < 2500) try { f = instanceFaces(i); } catch (e) { }
    if (f && f.length) for (let n = 0; n < f.length; n++) L.push(f[n]);
    else try { const b = scnBBox(i), y = (i.y || 0) / 100; L.push({ verts: [[b.x0, y, b.z0], [b.x0, y, b.z1], [b.x1, y, b.z1], [b.x1, y, b.z0]], n: [0, 1, 0], col: [170, 174, 178], al: 1, tex: null }); } catch (e) { }
  });
  return L;
}
const MAX_SEG = 4000;
function range(M) { let S = [...M.values()].filter(s => s); if (S.length > MAX_SEG) S = S.sort((a, b) => longueur(b) - longueur(a)).slice(0, MAX_SEG); return S; }
const cleSeg = (a, b) => { const p = Math.round(a[0] * 1000) + ',' + Math.round(a[1] * 1000), q = Math.round(b[0] * 1000) + ',' + Math.round(b[1] * 1000); return p === q ? '' : p < q ? p + '|' + q : q + '|' + p; };
/* murs coupés : la trace de chaque face sur le plan de coupe */
function tranche(F, y) {
  const M = new Map();
  F.forEach(f => {
    if (f.veg || !faceSousCoupe(f)) return; const v = f.verts, n = v.length, Q = [];
    for (let i = 0; i < n; i++) { const a = v[i], b = v[(i + 1) % n]; if ((a[1] > y) !== (b[1] > y)) { const t = (y - a[1]) / (b[1] - a[1]); Q.push([a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t]); } }
    if (Q.length < 2) return; if (Q.length > 2) Q.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (let i = 0; i + 1 < Q.length; i += 2) { const c = cleSeg(Q[i], Q[i + 1]); if (c && !M.has(c)) M.set(c, { x1: Q[i][0], z1: Q[i][1], x2: Q[i + 1][0], z2: Q[i + 1][1] }); }
  });
  return range(M);
}
/* sans plan de coupe : les arêtes franches vues de dessus (deux faces presque dans le même plan n'en font pas une) */
function aretes(F) {
  if (F.length > 120000) return []; const M = new Map(), N = new Map();
  F.forEach(f => {
    if (f.veg || f.hd || !f.verts) return; const v = f.verts, n = v.length;
    for (let i = 0; i < n; i++) {
      const a = [v[i][0], v[i][2]], b = [v[(i + 1) % n][0], v[(i + 1) % n][2]], c = cleSeg(a, b); if (!c) continue; const m = N.get(c), g = f.n || [0, 1, 0];
      if (!m) { N.set(c, g); if (hyp(a, b) > .004) M.set(c, { x1: a[0], z1: a[1], x2: b[0], z2: b[1] }); } else if (m[0] * g[0] + m[1] * g[1] + m[2] * g[2] > .9 && m !== g) M.set(c, null);
    }
  });
  return range(M);
}
/* les murs du bâtiment ouvert, à ce niveau : on y pose une porte sans rien retracer */
function batiment(S) {
  const E = IM_EDGES.filter(e => (e.floor | 0) === T.etage + 1); E.forEach(e => S.murs.push({ a: e.a.slice(), b: e.b.slice(), ep: e.ep || .16 })); if (E.length > 2) S.zone = E.map(e => e.a.slice());
  (PIM.partitions || []).forEach(p => { if ((p.floor | 0) !== T.etage) return; const v = partParse(p.verts); for (let i = 0; i + 1 < v.length; i++) S.murs.push({ a: v[i], b: v[i + 1], ep: Math.max(.04, (p.thick || 7) / 100) }); });
}
function source() {
  const S = SRC = { fc: [], seg: [], bb: null, coupe: null, mesh: null, murs: [], zone: null }; FOTO = null; mV = -1; const rect = b => [[b.x0, b.z0, b.x1, b.z0], [b.x1, b.z0, b.x1, b.z1], [b.x1, b.z1, b.x0, b.z1], [b.x0, b.z1, b.x0, b.z0]].map(s => ({ x1: s[0], z1: s[1], x2: s[2], z2: s[3] }));
  try {
    if (MODE === 'quadripod') {                                          /* produit fabricant ou objet importé : son maillage, décodé pour le moteur WebGL */
      const o = window.TEX_OBJECTS && TEX_OBJECTS[AL_PRODUCT], m = o && o.meta; if (!m || !m.dim) return;
      const b = m.bb || [-m.dim[0] / 2, 0, -m.dim[2] / 2, m.dim[0] / 2, m.dim[1], m.dim[2] / 2]; S.bb = { x0: b[0], z0: b[2], x1: b[3], z1: b[5] }; S.seg = rect(S.bb);
      if (o.geo && WGL.decodePaquet) WGL.decodePaquet(o).then(d => { S.mesh = { pos: d.pos, idx: d.idx, groupes: o.groups || [] }; if (SRC === S) demandePhoto(0); }).catch(() => { }); return;
    }
    if (MODE === 'todo') return; if (MODE === 'immeuble') try { batiment(S); } catch (e) { }
    S.fc = MODE === 'scene' && !(FC && FC._scnOk === true && !WGL.gActive) ? facesScene() : FC || []; if (!S.fc.length) return;
    if (MODE === 'scene') { const b = S.bb = { x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9 }; S.fc.forEach(f => f.verts.forEach(p => { if (p[0] < b.x0) b.x0 = p[0]; if (p[0] > b.x1) b.x1 = p[0]; if (p[2] < b.z0) b.z0 = p[2]; if (p[2] > b.z1) b.z1 = p[2]; })); }
    else if (DIMS_BB) S.bb = { x0: DIMS_BB.mn[0], z0: DIMS_BB.mn[2], x1: DIMS_BB.mx[0], z1: DIMS_BB.mx[2] };
    else { const x = DIMS.cx || 0, z = DIMS.cz || 0; S.bb = { x0: x - DIMS.w / 2, z0: z - DIMS.d / 2, x1: x + DIMS.w / 2, z1: z + DIMS.d / 2 }; }
    avecEtage(() => _withPlanStorey(() => { S.coupe = CUT_Y; S.seg = CUT_Y == null ? aretes(S.fc) : tranche(S.fc, CUT_Y); }));
  } catch (e) { if (window.console) console.warn('table à dessin : plan illisible', e); }
}
/* vue de dessus d'un maillage : petit peintre à tampon de profondeur, teinte du groupe éclairée par la pente */
function peintMaillage(m, x0, z0, q, w, h) {
  const c = D.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), px = im.data, zb = new Float32Array(w * h).fill(-1e9), o = m.pos, ix = m.idx; px.fill(255);
  m.groupes.forEach(G1 => {
    let k = G1.col || [170, 162, 150]; if (k[0] <= 1 && k[1] <= 1 && k[2] <= 1 && k[0] + k[1] + k[2] > 0) k = k.map(v => v * 255);
    for (let t = G1.start; t < G1.start + G1.count; t += 3) {
      const a = ix[t] * 3, b = ix[t + 1] * 3, e = ix[t + 2] * 3, ax = (o[a] - x0) * q, ay = (o[a + 2] - z0) * q, bx = (o[b] - x0) * q, by = (o[b + 2] - z0) * q, ex = (o[e] - x0) * q, ey = (o[e + 2] - z0) * q, S = (bx - ax) * (ey - ay) - (by - ay) * (ex - ax); if (Math.abs(S) < 1e-9) continue;
      const u0 = Math.max(0, Math.floor(Math.min(ax, bx, ex))), u1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, ex))), v0 = Math.max(0, Math.floor(Math.min(ay, by, ey))), v1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, ey))); if (u0 > u1 || v0 > v1) continue;
      const y1 = o[a + 1], y2 = o[b + 1], y3 = o[e + 1], n1 = [(o[b] - o[a]), y2 - y1, o[b + 2] - o[a + 2]], n2 = [(o[e] - o[a]), y3 - y1, o[e + 2] - o[a + 2]], nx = n1[1] * n2[2] - n1[2] * n2[1], ny = n1[2] * n2[0] - n1[0] * n2[2], nz = n1[0] * n2[1] - n1[1] * n2[0], l = .45 + .55 * Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1);
      for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) { const X = u + .5, Y = v + .5, r = ((bx - X) * (ey - Y) - (by - Y) * (ex - X)) / S, s = ((ex - X) * (ay - Y) - (ey - Y) * (ax - X)) / S, w3 = 1 - r - s; if (r < 0 || s < 0 || w3 < 0) continue; const y = r * y1 + s * y2 + w3 * y3, i = v * w + u; if (y <= zb[i]) continue; zb[i] = y; px[i * 4] = k[0] * l; px[i * 4 + 1] = k[1] * l; px[i * 4 + 2] = k[2] * l; }
    }
  });
  g.putImageData(im, 0, 0); return c;
}
/* l'image du plan, pour la partie visible de la feuille ; reprise quand la vue s'est posée */
function demandePhoto(ms) { clearTimeout(tPhoto); tPhoto = setTimeout(photo, ms == null ? 260 : ms); }
function photo() {
  if (!OUV || !T.plan || !SRC || !SRC.bb) return; if (G.size) return demandePhoto();
  const a = toM([P.x, P.y]), b = toM([P.x + P.w, P.y + P.h]); let q = T.vue.k * Math.min(dpr, 1.5); const g = Math.max((b[0] - a[0]) * q, (b[1] - a[1]) * q); if (g > 2200) q *= 2200 / g;
  const w = Math.max(8, Math.round((b[0] - a[0]) * q)), h = Math.max(8, Math.round((b[1] - a[1]) * q));
  if (SRC.mesh) { FOTO = { cv: peintMaillage(SRC.mesh, a[0], a[1], q, w, h), x: a[0], z: a[1], q }; sale.papier = true; return; }
  if (!SRC.fc.length) return;
  const s = [cv, ctx, CAM.r, CAM.tx, CAM.ty, CAM.tz, ORTHO, PLOT_CLEAN, ANNOT.items, ANNOT.draw, PLOT.showCotes, FC, FOND.i], c = D.createElement('canvas'); c.width = w; c.height = h;
  try {
    cv = c; ctx = c.getContext('2d'); CAM.r = 2.14 * h / (2 * q); CAM.tx = a[0] + w / q / 2; CAM.ty = 0; CAM.tz = a[1] + h / q / 2; ORTHO = true; PLOT_CLEAN = true; ANNOT.items = []; ANNOT.draw = null; PLOT.showCotes = false; FC = SRC.fc;
    avecEtage(() => _withPlanStorey(() => renderScene(orthoCam('top'), w, h))); FOTO = { cv: c, x: a[0], z: a[1], q };
  } catch (e) { FOTO = null; if (window.console) console.warn('table à dessin : image du plan', e); }
  finally { cv = s[0]; ctx = s[1]; CAM.r = s[2]; CAM.tx = s[3]; CAM.ty = s[4]; CAM.tz = s[5]; ORTHO = s[6]; PLOT_CLEAN = s[7]; ANNOT.items = s[8]; ANNOT.draw = s[9]; PLOT.showCotes = s[10]; FC = s[11]; FOND.i = s[12]; }
  sale.papier = true;
}

/* ==================== géométrie : segments et arcs ==================== */
/* convention de BPO : flèche = k x demi-corde, comptée du côté (-dz, dx) ; un arc dont l'angle croît a donc k < 0 */
function arcDe(a, b, k) {
  const dx = b[0] - a[0], dz = b[1] - a[1], h = Math.hypot(dx, dz) / 2, s = Math.abs(k * h), r = (h * h + s * s) / (2 * s), e = Math.sign(k) * (r - s);
  const cx = (a[0] + b[0]) / 2 + dz / (2 * h) * e, cz = (a[1] + b[1]) / 2 - dx / (2 * h) * e;
  return { r, cx, cz, t0: Math.atan2(a[1] - cz, a[0] - cx), dt: -4 * Math.atan(k) };
}
const memo = new WeakMap();
function prims(it) {
  let o = memo.get(it); if (o) return o; o = [];
  if (it.t === 'circle') o.push({ r: it.r, cx: it.cx, cz: it.cz, t0: 0, dt: TAU });
  else if (it.t === 'line') { const L = it.pts, n = L.length; for (let i = 0; i < (it.closed ? n : n - 1); i++) { const a = L[i], b = L[(i + 1) % n], k = it.bulge && it.bulge[i] || 0; if (hyp(a, b) < 1e-9) continue; o.push(Math.abs(k) > 1e-3 ? arcDe(a, b, k) : { x1: a[0], z1: a[1], x2: b[0], z2: b[1] }); } }
  memo.set(it, o); return o;
}
const surArc = (p, t) => [p.cx + p.r * Math.cos(t), p.cz + p.r * Math.sin(t)];
const debut = p => p.r ? surArc(p, p.t0) : [p.x1, p.z1], fin = p => p.r ? surArc(p, p.t0 + p.dt) : [p.x2, p.z2];
const longueur = p => p.r ? p.r * Math.abs(p.dt) : Math.hypot(p.x2 - p.x1, p.z2 - p.z1);
/* l'angle t est-il sur l'arc ? */
function dansArc(p, t, tol = 1e-6) { const A = Math.abs(p.dt); if (A >= TAU - 1e-9) return true; const o = mod((p.dt > 0 ? 1 : -1) * (t - p.t0), TAU); return o <= A + tol || o >= TAU - tol; }
function distance(p, q) {
  if (p.r) { const t = Math.atan2(q[1] - p.cz, q[0] - p.cx); return dansArc(p, t) ? Math.abs(Math.hypot(q[0] - p.cx, q[1] - p.cz) - p.r) : Math.min(hyp(q, debut(p)), hyp(q, fin(p))); }
  const dx = p.x2 - p.x1, dz = p.z2 - p.z1, t = borne(((q[0] - p.x1) * dx + (q[1] - p.z1) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(q[0] - p.x1 - t * dx, q[1] - p.z1 - t * dz);
}
/* abscisses, sur la droite (a, u), des croisements avec les traits L ; un bout posé à moins de tol de la droite compte aussi */
function croise(a, u, L, tol) {
  const S = [];
  L.forEach(p => {
    if (p.r) {
      const w = [p.cx - a[0], p.cz - a[1]], s = w[0] * u[0] + w[1] * u[1], h = croix(u, w), q = p.r * p.r - h * h; if (Math.abs(h) < tol) S.push(s);
      if (q >= 0) [-1, 1].forEach(g => { const t = s + g * Math.sqrt(q); if (dansArc(p, Math.atan2(a[1] + t * u[1] - p.cz, a[0] + t * u[0] - p.cx))) S.push(t); });
    } else { const d = [p.x2 - p.x1, p.z2 - p.z1], w = [p.x1 - a[0], p.z1 - a[1]], c = croix(u, d); if (Math.abs(c) > 1e-6 * Math.hypot(d[0], d[1])) { const t = croix(w, u) / c; if (t > -1e-6 && t < 1 + 1e-6) S.push(croix(w, d) / c); } }
    [debut(p), fin(p)].forEach(q => { const w = [q[0] - a[0], q[1] - a[1]]; if (Math.abs(croix(u, w)) < tol) S.push(w[0] * u[0] + w[1] * u[1]); });
  });
  return S;
}
function inter(p, q) {
  if (p.r && !q.r) return inter(q, p);
  if (!p.r) { const L = longueur(p), u = [(p.x2 - p.x1) / L, (p.z2 - p.z1) / L]; return croise([p.x1, p.z1], u, [q], 1e-7).filter(s => s > -1e-6 && s < L + 1e-6).map(s => [p.x1 + s * u[0], p.z1 + s * u[1]]); }
  const d = Math.hypot(q.cx - p.cx, q.cz - p.cz); if (d < 1e-9 || d > p.r + q.r || d < Math.abs(p.r - q.r)) return [];
  const f = Math.atan2(q.cz - p.cz, q.cx - p.cx), w = Math.acos(borne((p.r * p.r + d * d - q.r * q.r) / (2 * p.r * d), -1, 1));
  return [f - w, f + w].filter(t => dansArc(p, t)).map(t => surArc(p, t)).filter(m => dansArc(q, Math.atan2(m[1] - q.cz, m[0] - q.cx)));
}
/* un trait moins un disque : null s'il n'est pas touché, sinon les morceaux restants (d, f : garde son bout d'origine) */
function moins(p, c, ro) {
  if (p.r) {
    const d = Math.hypot(c[0] - p.cx, c[1] - p.cz), A = Math.abs(p.dt), g = p.dt > 0 ? 1 : -1; if (d < 1e-9) return p.r < ro ? [] : null;
    const x = (p.r * p.r + d * d - ro * ro) / (2 * p.r * d); if (x >= 1) return null; if (x <= -1) return [];
    const w = Math.acos(x), o = mod(g * (Math.atan2(c[1] - p.cz, c[0] - p.cx) - p.t0), TAU), bout = (a, b) => ({ p: { r: p.r, cx: p.cx, cz: p.cz, t0: p.t0 + g * a, dt: g * (b - a) }, d: a === 0, f: b === A });
    if (A >= TAU - 1e-9) return [Object.assign(bout(o + w, o - w + TAU), { d: false, f: false })];
    let L = [[0, A]], touche = false; [[o - w, o + w], [o - w - TAU, o + w - TAU]].forEach(([a, b]) => { L = L.flatMap(([s, e]) => { if (b <= s || a >= e) return [[s, e]]; touche = true; return [[s, Math.max(s, a)], [Math.min(e, b), e]].filter(i => i[1] - i[0] > 1e-9); }); });
    return touche ? L.map(i => bout(i[0], i[1])) : null;
  }
  const dx = p.x2 - p.x1, dz = p.z2 - p.z1, fx = p.x1 - c[0], fz = p.z1 - c[1], A = dx * dx + dz * dz, B = fx * dx + fz * dz, q = B * B - A * (fx * fx + fz * fz - ro * ro); if (q <= 0) return null;
  const a = (-B - Math.sqrt(q)) / A, b = (-B + Math.sqrt(q)) / A; if (b <= 0 || a >= 1) return null;
  const m = t => [p.x1 + t * dx, p.z1 + t * dz], L = [];
  if (a > 0) L.push({ p: { x1: p.x1, z1: p.z1, x2: m(a)[0], z2: m(a)[1] }, d: true, f: false });
  if (b < 1) L.push({ p: { x1: m(b)[0], z1: m(b)[1], x2: p.x2, z2: p.z2 }, d: false, f: true });
  return L;
}
/* une suite de segments et d'arcs qui se touchent -> un élément au format des annotations */
function enItem(base, chaine) {
  const it = { t: 'line', pts: [debut(chaine[0])], col: base.col, lw: base.lw, ls: base.ls, arr: 0, floor: base.floor }, K = [];
  chaine.forEach(p => { if (!p.r) { it.pts.push([p.x2, p.z2]); K.push(0); return; } const n = Math.ceil(Math.abs(p.dt) / (Math.PI / 2) - 1e-9), e = p.dt / n; for (let i = 1; i <= n; i++) { it.pts.push(surArc(p, p.t0 + e * i)); K.push(-Math.tan(e / 4)); } });
  if (K.some(k => k)) it.bulge = K; return it;
}
/* un trait seul se gomme en partie ; un texte part entier ; hachures, trous, angles arrondis, flèches et groupes se modifient dans la vue en plan */
const simple = it => (it.t === 'line' || it.t === 'circle') && !it.hf && !it.holes && !it.round && !it.arr && !it.g && !it.bloc && !it.cote;
const entier = it => it.t === 'text' || !!it.bloc || !!it.cote || !!it.arr && !it.g;                    /* la gomme l'emporte d'un coup */

/* ==================== vue, accrochage ==================== */
const P = { x: 0, y: 0, w: 1, h: 1 };                                    /* la feuille, en pixels de la table */
let W = 1, H = 1, dpr = 1;
const toE = m => [P.x + P.w / 2 + (m[0] - T.vue.x) * T.vue.k, P.y + P.h / 2 + (m[1] - T.vue.z) * T.vue.k];
const toM = p => [(p[0] - P.x - P.w / 2) / T.vue.k + T.vue.x, (p[1] - P.y - P.h / 2) / T.vue.k + T.vue.z];
const PAS_M = [.001, .005, .01, .05, .1, .5, 1, 5], PAS_US = [1 / 16, 1 / 8, 1 / 4, 1 / 2, 1, 3, 6, 12, 60, 120].map(v => v * PO), pas = () => (imp() ? PAS_US : PAS_M).find(s => s * T.vue.k >= .7) || (imp() ? 600 * PO : 10), arrondi = v => { const s = pas(); return Math.round(Math.round(v / s) * s * 1e6) / 1e6; }, fines = () => pas() < .01 ? 3 : 2;
const dansPapier = p => p[0] >= P.x && p[0] <= P.x + P.w && p[1] >= P.y && p[1] <= P.y + P.h;
let mTous = null, mPts = null, mV = -1;
const dessous = () => T.plan && SRC ? SRC.seg : [];
function traits() { if (mV !== T.v || !mTous) { mV = T.v; mTous = T.items.flatMap(i => i.bloc || i.poche || i.cote ? [] : prims(i)).concat(dessous()); mPts = mTous.flatMap(p => p.r ? [debut(p), fin(p), [p.cx, p.cz]] : [debut(p), fin(p)]).concat(T.items.flatMap(i => i.bloc ? i.bloc.p.map(n => i.pts[n]) : [])); } return mTous; }
function points() { traits(); return mPts; }
/* bout, centre ou croisement le plus proche du point m */
function accroche(m, px) {
  if (!T.aimant) return null; const tol = px / T.vue.k, L = traits().filter(p => distance(p, m) < tol); let b = null, d = tol;
  const vu = q => { const e = hyp(q, m); if (e < d) { d = e; b = q; } }; points().forEach(vu);
  for (let i = 0; i < L.length && i < 24; i++) for (let j = i + 1; j < L.length && j < 24; j++) inter(L[i], L[j]).forEach(vu);
  return b && b.slice();
}

/* ==================== instruments : géométrie à l'écran ==================== */
const HR = 46;                                                            /* largeur de la règle */
const taille = () => borne(Math.min(P.w * .5, P.h * .5), 120, 300);
const bord = (a, b, n, nom) => { const L = hyp(a, b); return { a, u: [(b[0] - a[0]) / L, (b[1] - a[1]) / L], L, n, nom }; };
const angleBord = u => { const a = mod(-Math.atan2(u[1], u[0]) * DEG, 180); return a > 90 ? 180 - a : a; };
const yRegle = () => toE([0, T.regle.z])[1];
function bordsRegle() { const y = yRegle(); return [bord([P.x, y], [P.x + P.w, y], [0, -1], 'haut'), bord([P.x, y + HR], [P.x + P.w, y + HR], [0, 1], 'bas')]; }
/* repère propre à l'équerre : origine au pied, sur la règle, y vers le haut ; retourner = changer le signe de x */
function geoEq() {
  const e = T.eq; if (!e.type) return null; const S = taille() * e.k, o = toE([e.x, T.regle.z]), g = e.miroir ? -1 : 1, f = q => [o[0] + g * q[0], o[1] - q[1]], n = (x, y) => { const L = Math.hypot(x, y); return [g * x / L, -y / L]; };
  if (e.type === 'var') {
    const t = e.ang / DEG, L = S * 1.25, l = Math.min(26, .5 * L * Math.tan(Math.min(t, 1.5))), c = Math.cos(t), s = Math.sin(t), Rp = S * .66, B = S * .92;
    const lame = [[0, 0], [-c * L, s * L], [-c * L - s * l, s * L - c * l], [-l / s, 0]], base = [[10, 0], [10, 26], [-B, 26], [-B, 0]], arc = [[0, 0]]; for (let i = 0; i <= 24; i++) arc.push([-Math.cos(i / 24 * Math.PI / 2) * (Rp + 18), Math.sin(i / 24 * Math.PI / 2) * (Rp + 18)]);
    return { S, o, g, f, Rp, H: L, chaud: chaud(o, f([-c * L, s * L])), lame: lame.map(f), polys: [base.map(f), arc.map(f), lame.map(f)], bouton: f([-c * Rp - s * l / 2, s * Rp - c * l / 2]), bords: [bord(f([0, 0]), f([-c * L, s * L]), n(s, c), 'lame')] };
  }
  const court = S * .7, W1 = e.type === '45' ? S : e.couche ? court * Math.sqrt(3) : court, H1 = e.type === '45' ? S : e.couche ? court : court * Math.sqrt(3), hy = Math.hypot(W1, H1);
  const r = W1 * H1 / (W1 + H1 + hy), q = 1 - S * .15 / r, tr = [[0, 0], [W1, 0], [0, H1]], trou = tr.map(v => [r + (v[0] - r) * q, r + (v[1] - r) * q]);
  return { S, o, g, f, W1, H1, H: H1, chaud: chaud(o, f([0, H1])), polys: [tr.map(f)], trou: trou.map(f), bords: [bord(f([0, 0]), f([0, H1]), [-g, 0], 'droit'), bord(f([W1, 0]), f([0, H1]), n(H1, W1), 'pente')] };
}
/* le point chaud qui agrandit l'équerre : juste au-delà du sommet s, pour laisser le bord libre ; ramené sur la feuille si le sommet en sort */
function chaud(o, s) { const L = hyp(o, s) || 1, u = [(s[0] - o[0]) / L, (s[1] - o[1]) / L], m = 16; let d = L + 12; if (u[1] < -1e-6) d = Math.min(d, (o[1] - P.y - m) / -u[1]); if (u[0] > 1e-6) d = Math.min(d, (P.x + P.w - m - o[0]) / u[0]); if (u[0] < -1e-6) d = Math.min(d, (o[0] - P.x - m) / -u[0]); d = Math.max(30, d); return { p: [o[0] + u[0] * d, o[1] + u[1] * d], u }; }
function geoCompas() {
  const c = T.compas, A = toE([c.x, c.z]), r = c.r * T.vue.k, u = [Math.cos(c.a), Math.sin(c.a)], B = [A[0] + r * u[0], A[1] + r * u[1]], L = Math.max(taille() * .62, r * .62), h = Math.sqrt(L * L - r * r / 4);
  return { A, B, H: [A[0] + r / 2 * u[0] + h * u[1], A[1] + r / 2 * u[1] - h * u[0]], L, r };
}
function dans(p, Q) { let d = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) if ((Q[i][1] > p[1]) !== (Q[j][1] > p[1]) && p[0] < (Q[j][0] - Q[i][0]) * (p[1] - Q[i][1]) / (Q[j][1] - Q[i][1]) + Q[i][0]) d = !d; return d; }
/* ce qu'il y a sous le pointeur ; m : marge plus large au doigt */
function sous(p, m) {
  const longe = L => { let b = null, d = 1e9; L.forEach(k => { const w = [p[0] - k.a[0], p[1] - k.a[1]], e = w[0] * k.n[0] + w[1] * k.n[1], t = w[0] * k.u[0] + w[1] * k.u[1]; if (e < 13 * m && e > -4 * m && t > -9 && t < k.L + 9 && Math.abs(e) < d) { d = Math.abs(e); b = k; } }); return b; };
  if (T.outil) return { q: dansPapier(p) ? 'outil' : 'table' };
  if (T.compas.on) { const g = geoCompas(), L = [['tete', g.H, 20], ['mine', g.B, 14], ['pointe', g.A, 14]].map(x => [x[0], hyp(p, x[1]) / (x[2] * m)]).sort((a, b) => a[1] - b[1]); if (L[0][1] < 1) return { q: L[0][0] }; }
  const e = geoEq(); let b;
  if (e && hyp(p, e.chaud.p) < 14 * m) return { q: 'grandir' }; if (e && e.bouton && hyp(p, e.bouton) < 17 * m) return { q: 'angle' };
  const sur = e && e.polys.some(Q => dans(p, Q)), y = yRegle();
  if (T.bloc && dansPapier(p)) { const c = sur || (p[1] > y - 4 && p[1] < y + HR + 4) ? murSous(toM(p)) : null; if (c ? c.d * T.vue.k < 8 : !sur && !(p[1] > y - 4 && p[1] < y + HR + 4)) return { q: 'bloc' }; }
  if (T.poche && dansPapier(p)) return { q: p[1] >= y && p[1] <= y + HR ? 'regle' : 'poche' };
  const tr = !T.gomme && !T.bloc;
  if (e && tr && dansPapier(p) && (b = longe(e.bords))) return { q: 'bord', b };
  if (sur) return { q: 'equerre' };
  if (tr && dansPapier(p) && (b = longe(bordsRegle()))) return { q: 'bord', b };
  if (p[1] >= y && p[1] <= y + HR && p[0] > P.x - 40 && p[0] < P.x + P.w + 40) return { q: 'regle' };
  return dansPapier(p) ? { q: T.gomme ? 'gomme' : T.bloc ? 'bloc' : 'libre' } : { q: 'table' };
}
/* la règle et l'équerre ne quittent pas la feuille */
function ramene() { const hE = T.eq.type ? 40 : 6; T.regle.z = borne(T.regle.z, toM([0, P.y + hE])[1], toM([0, P.y + P.h - HR - 6])[1]); T.eq.x = borne(T.eq.x, toM([P.x + 12, 0])[0], toM([P.x + P.w - 12, 0])[0]); }

/* ==================== les annotations de BPO : lecture, enregistrement, historique ==================== */
const copie = o => JSON.parse(JSON.stringify(o));
function garde() { try { localStorage.setItem(CLE, JSON.stringify({ plume: T.plume, coul: T.coul, ls: T.ls, aimant: T.aimant, plan: T.plan, eq: { type: T.eq.type, miroir: T.eq.miroir, couche: T.eq.couche, ang: T.eq.ang, k: T.eq.k }, motif: T.motif, note: !el('Note').hidden })); } catch (e) { } }
function lis() { if (API.oublie) API.oublie(); T.items = []; T.autres = []; ANNOT.items.forEach(i => (voit(i) ? T.items : T.autres).push(i)); change(); }
function change() { T.v++; mV = -1; sale.papier = sale.outils = true; if (CONV) { clearTimeout(tConv); tConv = setTimeout(analyse, 150); } }
function pousse() { ANNOT.items = T.autres.concat(T.items); annotClearSel(); annotStore(); }
function valide(avant) { if (JSON.stringify(T.items) !== avant) { pousse(); T.n++; T.r = 0; } change(); etats(); }
/* la longueur tapée après coup corrige le trait qu'on vient de poser : un seul pas à annuler, pas deux */
function amende() { const n = ANNOT.undo.length; pousse(); if (ANNOT.undo.length > n) ANNOT.undo.pop(); change(); }
function revient(sens) { const k = sens < 0 ? 'n' : 'r'; if (!T[k] || G.size) return; cible(null); if (!(sens < 0 ? annotUndo() : annotRedo())) T[k] = 0; else { T[k]--; T[sens < 0 ? 'r' : 'n']++; } lis(); etats(); }
/* un trait droit qui prolonge ou recouvre un trait de même plume ne fait qu'un avec lui */
function ajoute(it) {
  if (it.t === 'line' && it.pts.length === 2 && !it.bulge) for (let i = T.items.length - 1; i >= 0; i--) {
    const o = T.items[i]; if (!simple(o) || o.main || o.t !== 'line' || o.pts.length !== 2 || o.bulge || o.closed || o.lw !== it.lw || o.ls !== it.ls || o.col !== it.col || o.floor !== it.floor) continue;
    const [a, b] = o.pts, L = hyp(a, b), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], S = it.pts.map(q => [q[0] - a[0], q[1] - a[1]]); if (S.some(w => Math.abs(croix(u, w)) > 2e-4)) continue;
    const s = S.map(w => w[0] * u[0] + w[1] * u[1]), lo = Math.min(...s), hi = Math.max(...s); if (hi < -1e-4 || lo > L + 1e-4) continue;
    const x = Math.min(0, lo), y = Math.max(L, hi); it.pts = [[a[0] + x * u[0], a[1] + x * u[1]], [a[0] + y * u[0], a[1] + y * u[1]]]; T.items.splice(i, 1);
  }
  T.items.push(it);
}
const encreDe = p => T.coul[p] || ENCRE;
const style = () => ({ col: encreDe(T.plume), lw: Math.round(T.plume * MM * 100) / 100, ls: T.ls, arr: 0, floor: avecEtage(annotFloor) });

/* ==================== la cote : lue pendant le geste, tapée pendant ou après ==================== */
let CIBLE = null, tCote = 0, tMot = 0;                                                /* {val, unite, extra, fixe(v)} ; 'm' : une longueur, montrée et tapée dans l'unité des Préférences */
/* pieds et pouces, au huitième de pouce ; à la saisie : 12' 6", 12'6 1/2, 12 6, 6", 12,5 (un nombre seul est en pieds) */
function piedsPouces(m) { const t = Math.round(Math.abs(m) / PO * 8), p = Math.floor(t / 96), i = Math.floor(t % 96 / 8), h = t % 8, d = h % 4 === 0 ? 2 : h % 2 === 0 ? 4 : 8; return p + "' " + i + (h ? ' ' + h * d / 8 + '/' + d : '') + '"'; }
function litPieds(s) {
  s = s.trim().replace(/,/g, '.').replace(/[’′]/g, "'").replace(/[”″]|''/g, '"').replace(/ft|pi/gi, "'").replace(/in|po/gi, '"'); const fr1 = t => { const m = /^(?:(\d*\.?\d+)(?:[\s-]+|$))?(?:(\d+)\/(\d+))?$/.exec(t.trim()); return !m || !t.trim() || m[1] == null && !m[2] || m[3] === '0' ? NaN : +(m[1] || 0) + (m[2] ? m[2] / m[3] : 0); };
  let m = /^([\d.]+)\s*'[\s-]*(.*?)\s*"?$/.exec(s); if (m) { const i = m[2] ? fr1(m[2]) : 0; return (+m[1] * 12 + i) * PO; } if (/"$/.test(s)) return fr1(s.slice(0, -1)) * PO;
  m = /^(\d+)\s+(\d.*)$/.exec(s); if (m) return m[2].indexOf('/') > 0 && !/\s/.test(m[2]) ? (+m[1] + fr1(m[2])) * PO : (+m[1] * 12 + fr1(m[2])) * PO; return fr1(s) * 12 * PO;
}
const enClair = m => imp() ? piedsPouces(m) : fmtLen(m);                                /* une longueur, écrite dans l'unité des Préférences */
function litLongueur(s) { if (imp()) return litPieds(s); const m = /^\s*([\d.,]+)\s*(mm|cm|m)?\s*$/i.exec(s), v = m ? parseFloat(m[1].replace(',', '.')) : NaN; return m && m[2] ? v / { mm: 1000, cm: 100, m: 1 }[m[2].toLowerCase()] : v / mesure()[1]; }
function mesure() { const p = typeof PREFS === 'undefined' ? {} : PREFS; return p.units === 'imperial' ? ['ft', 3.28084] : p.metricUnit === 'm' ? ['m', 1] : p.metricUnit === 'mm' ? ['mm', 1000] : ['cm', 100]; }
function lue(c) { if (c.unite === '°') return nombre(c.val, Math.abs(c.val - Math.round(c.val)) < .05 ? 0 : 1); if (imp()) return piedsPouces(c.val); const [n, f] = mesure(), v = c.val * f; return nombre(v, f < 10 ? fines() : f > 100 || Math.abs(v - Math.round(v)) < .05 ? 0 : 1); }
function cible(c, p) {
  CIBLE = c; clearTimeout(tCote); const b = el('Cote'); b.hidden = !c; if (!c) { if (D.activeElement === el('CoteVal')) el('CoteVal').blur(); return; }
  const us = imp() && c.unite === 'm'; b.classList.toggle('td-us', us); el('CoteVal').inputMode = us ? 'text' : 'decimal'; if (D.activeElement !== el('CoteVal')) { el('CoteVal').value = lue(c); el('CoteU').textContent = us ? '' : c.unite === 'm' ? mesure()[0] : c.unite; } el('CoteX').textContent = c.extra || ''; el('CoteX').hidden = !c.extra;
  if (p) { b.style.left = borne(p[0] + 20, 8, W - b.offsetWidth - 8) + 'px'; b.style.top = borne(p[1] - 58, 8, H - b.offsetHeight - 8) + 'px'; }
}
function tape() { const s = el('CoteVal').value, m = CIBLE && CIBLE.unite === 'm', v = m ? litLongueur(s) : parseFloat(s.replace(',', '.')); if (m && imp()) el('CoteU').textContent = /['’′"”″]|\d\s+\d/.test(s) ? '' : 'ft'; if (CIBLE && v > 0) { CIBLE.fige = true; CIBLE.fixe(v); sale.papier = sale.outils = true; } }
function dit(s) { const m = el('Mot'); m.textContent = s; m.hidden = !s; clearTimeout(tMot); if (s) tMot = setTimeout(() => dit(''), 4500); }

/* ==================== gestes ==================== */
/* chaque geste : {bouge(p, e), fin(), annule(), dessine(g)} */
const G = new Map(); let LIBRE = null;                                    /* pointeur au repos : {p, s} */
/* point de départ sur un bord : calé sur un croisement voisin si l'aimant est mis */
function surBord(b, p, alt) { const k = T.vue.k, a = toM(b.a), u = b.u, m = toM(p), S = T.aimant && !alt ? croise(a, u, traits(), .7 / k) : [], s = borne((m[0] - a[0]) * u[0] + (m[1] - a[1]) * u[1], 0, b.L / k); let c = null, d = 9 / k; S.forEach(x => { if (x > -1e-6 && x < b.L / k + 1e-6 && Math.abs(x - s) < d) { d = Math.abs(x - s); c = x; } }); return { a, u, s: c == null ? s : c, cale: c != null }; }
function gTrait(b, p, e) {
  const o = surBord(b, p, e.altKey), avant = JSON.stringify(T.items), st = style(), A = angleBord(b.u), at = s => [o.a[0] + s * o.u[0], o.a[1] + s * o.u[1]]; let s1 = o.s, cale = false, fini = false;
  const pose = () => { T.items = JSON.parse(avant); if (Math.abs(s1 - o.s) * T.vue.k > 2) ajoute(Object.assign({ t: 'line', pts: [at(o.s), at(s1)] }, st)); };
  const c = { unite: 'm', extra: nombre(A, Math.abs(A - Math.round(A)) < .05 ? 0 : 1) + '°', val: 0, fixe(v) { s1 = o.s + (s1 < o.s ? -1 : 1) * v; if (fini) { pose(); amende(); } } };
  return {
    b, bouge(q, ev) { if (c.fige) return; const n = surBord(b, q, ev.altKey); cale = n.cale; s1 = n.cale ? n.s : borne(o.s + arrondi(n.s - o.s), 0, b.L / T.vue.k); c.val = Math.abs(s1 - o.s); cible(c, q); },
    fin() { fini = true; pose(); if (T.items.length && JSON.stringify(T.items) !== avant) valide(avant); else cible(null); }, annule() { cible(null); },
    dessine(g) { trace(g, { t: 'line', pts: [at(o.s), at(s1)], ...st }); if (cale) anneau(g, toE(at(s1))); }, pointe: () => toE(at(s1))
  };
}
function gLibre(p) {
  const L = [toM(p)], st = style(), avant = JSON.stringify(T.items); let q = p;
  return {
    bouge(n) { if (hyp(n, q) < 1.5) return; q = [borne(n[0], P.x, P.x + P.w), borne(n[1], P.y, P.y + P.h)]; L.push(toM(q)); }, annule() { },
    fin() { if (L.length < 3) return; T.items.push({ t: 'line', pts: simplifie(L, .5 / T.vue.k).map(m => [+m[0].toFixed(4), +m[1].toFixed(4)]), ...st, main: 1 }); valide(avant); },
    dessine(g) { if (L.length > 1) trace(g, { t: 'line', pts: L, ...st }); }, pointe: () => q
  };
}
function simplifie(L, tol) { if (L.length < 3) return L; const a = L[0], b = L[L.length - 1], s = { x1: a[0], z1: a[1], x2: b[0], z2: b[1] }; let d = 0, k = 0; for (let i = 1; i < L.length - 1; i++) { const e = hyp(a, b) < 1e-9 ? hyp(a, L[i]) : distance(s, L[i]); if (e > d) { d = e; k = i; } } return d <= tol ? [a, b] : simplifie(L.slice(0, k + 1), tol).slice(0, -1).concat(simplifie(L.slice(k), tol)); }
function gRegle(p) {
  const z0 = T.regle.z; const c = { unite: 'm', extra: '', val: 0, fixe(v) { T.regle.z = z0 + (T.regle.z < z0 ? -1 : 1) * v; ramene(); } };
  return { bouge(q, ev) { if (c.fige) return; let z = z0 + (q[1] - p[1]) / T.vue.k, b = null, d = 5 / T.vue.k; if (T.aimant && !ev.altKey) points().forEach(m => { if (Math.abs(m[1] - z) < d) { d = Math.abs(m[1] - z); b = m[1]; } }); T.regle.z = b == null ? arrondi(z) : b; ramene(); c.val = Math.abs(T.regle.z - z0); c.extra = fr(T.regle.z < z0 ? 'vers le haut' : 'vers le bas'); cible(c, q); }, fin() { if (!c.val) cible(null); }, annule() { T.regle.z = z0; cible(null); } };
}
function gEquerre(p) {
  const x0 = T.eq.x; const c = { unite: 'm', extra: '', val: 0, fixe(v) { T.eq.x = x0 + (T.eq.x < x0 ? -1 : 1) * v; ramene(); } };
  return {
    bouge(q, ev) {
      if (c.fige) return; T.eq.x = x0 + (q[0] - p[0]) / T.vue.k; let b = null, d = 5;
      if (T.aimant && !ev.altKey) { const E = geoEq().bords; points().forEach(m => { const s = toE(m); if (!dansPapier(s)) return; E.forEach(k => { const t = (s[1] - k.a[1]) / (k.u[1] || 1e-9); if (t < -2 || t > k.L + 2) return; const e = s[0] - k.a[0] - t * k.u[0]; if (Math.abs(e) < d) { d = Math.abs(e); b = e; } }); }); }
      T.eq.x = b == null ? arrondi(T.eq.x) : T.eq.x + b / T.vue.k; ramene(); c.val = Math.abs(T.eq.x - x0); c.extra = fr(T.eq.x < x0 ? 'vers la gauche' : 'vers la droite'); cible(c, q);
    }, fin() { if (!c.val) cible(null); }, annule() { T.eq.x = x0; cible(null); }
  };
}
/* tirer le sommet : l'équerre grandit en gardant ses proportions, son pied ne bouge pas */
function gGrandir(p) {
  const k0 = T.eq.k, g0 = geoEq(), u = g0.chaud.u, H0 = g0.H, lit = q => (q[0] - g0.o[0]) * u[0] + (q[1] - g0.o[1]) * u[1], d0 = lit(p), met = H => { T.eq.k = borne(k0 * H / H0, 80 / taille(), 5); };
  const c = { unite: 'm', extra: fr(T.eq.type === 'var' ? 'longueur' : 'hauteur'), val: H0 / T.vue.k, fixe(v) { met(v * T.vue.k); } };
  return { bouge(q) { if (c.fige) return; met(arrondi((H0 + lit(q) - d0) / T.vue.k) * T.vue.k); c.val = geoEq().H / T.vue.k; cible(c, q); }, fin() { garde(); }, annule() { T.eq.k = k0; cible(null); } };
}
/* un seul bouton par équerre : la cacher, la remontrer, la changer de côté, et ainsi de suite ; une autre équerre arrive montrée */
function cycleEq(t) {
  const e = T.eq, outil = T.outil; if (API.quitte) API.quitte(); if (outil && e.type === t) return ramene();                 /* les instruments étaient rangés : ils reviennent */
  if (e.type !== t && !(e.type == null && e.cache === t)) { e.type = t; e.pas = 0; e.cache = null; }
  else if (e.pas === 0) { e.cache = t; e.type = null; e.pas = 1; } else if (e.pas === 1) { e.type = t; e.cache = null; e.pas = 2; } else { e.miroir = !e.miroir; e.pas = 0; } ramene();
}
function gAngle(p) {
  const a0 = T.eq.ang, g0 = geoEq(), lit = q => Math.atan2(g0.o[1] - q[1], -g0.g * (q[0] - g0.o[0])) * DEG, d0 = lit(p) - a0, c = { unite: '°', val: a0, extra: '', fixe(v) { T.eq.ang = borne(v, 2, 90); garde(); } };
  return { bouge(q, ev) { if (c.fige) return; let a = lit(q) - d0, b = null, d = 5; if (T.aimant && !ev.altKey) points().forEach(m => { const s = toE(m), r = hyp(s, g0.o), t = lit(s); if (r < 25 || r > g0.S * 1.25 || !dansPapier(s)) return; const e = Math.abs(t - a) / DEG * r; if (e < d) { d = e; b = t; } }); T.eq.ang = borne(b == null ? Math.round(a) : b, 2, 90); c.val = T.eq.ang; cible(c, q); }, fin() { garde(); }, annule() { T.eq.ang = a0; cible(null); } };
}
function gPointe() { const c = T.compas, s = [c.x, c.z]; let cale = null; return { bouge(q, ev) { const m = toM([borne(q[0], P.x, P.x + P.w), borne(q[1], P.y, P.y + P.h)]); cale = ev.altKey ? null : accroche(m, 11); const n = cale || m.map(arrondi); c.x = n[0]; c.z = n[1]; }, fin() { }, annule() { c.x = s[0]; c.z = s[1]; }, dessine(g) { if (cale) anneau(g, toE(cale)); } }; }
function gMine() {
  const c = T.compas, s = [c.r, c.a], k = { unite: 'm', extra: fr('rayon'), val: c.r, fixe(v) { c.r = v; } }; let cale = null;
  return { bouge(q, ev) { if (k.fige) return; const m = toM(q); cale = ev.altKey ? null : accroche(m, 11); const n = cale || m, r = hyp(n, [c.x, c.z]); if (r * T.vue.k < 4) return; c.r = cale ? r : Math.max(pas(), arrondi(r)); c.a = Math.atan2(n[1] - c.z, n[0] - c.x); k.val = c.r; cible(k, q); }, fin() { }, annule() { c.r = s[0]; c.a = s[1]; cible(null); }, dessine(g) { if (cale) anneau(g, toE(cale)); } };
}
function gTete(p) {
  const c = T.compas, a0 = c.a, A = toE([c.x, c.z]), st = style(), avant = JSON.stringify(T.items), ang = q => Math.atan2(q[1] - A[1], q[0] - A[0]), C = { r: c.r, cx: c.x, cz: c.z, t0: 0, dt: TAU }; let d = ang(p), brut = 0, tot = 0, fini = false, cale = false;
  const X = T.aimant ? traits().filter(q => !(q.r && Math.abs(q.r - c.r) < 1e-6 && hyp([q.cx, q.cz], [c.x, c.z]) < 1e-6)).flatMap(q => inter(q, C)).map(m => Math.atan2(m[1] - c.z, m[0] - c.x)) : [];
  const item = () => Math.abs(tot) >= TAU - 1e-6 ? { t: 'circle', cx: c.x, cz: c.z, r: c.r, ...st } : enItem(st, [{ r: c.r, cx: c.x, cz: c.z, t0: a0, dt: tot }]);
  const pose = () => { T.items = JSON.parse(avant); if (Math.abs(tot) > .01) T.items.push(item()); };
  const k = { unite: '°', extra: 'R ' + enClair(c.r), val: 0, fixe(v) { tot = (tot < 0 ? -1 : 1) * Math.min(v, 360) / DEG; c.a = a0 + tot; if (fini) { pose(); amende(); } } };
  return {
    bouge(q, ev) {
      if (k.fige || hyp(q, A) < 14) return; const n = ang(q); brut += mod(n - d + Math.PI, TAU) - Math.PI; d = n; tot = Math.round(brut * DEG) / DEG; cale = false; let e = 9 / (c.r * T.vue.k);
      if (!ev.altKey) X.forEach(t => { const w = mod(t - a0 - brut + Math.PI, TAU) - Math.PI; if (Math.abs(w) < Math.min(e, .2)) { e = Math.abs(w); tot = brut + w; cale = true; } });
      if (Math.abs(brut) > TAU - .07) { tot = Math.sign(brut) * TAU; cale = false; } c.a = a0 + tot; k.val = Math.abs(tot) * DEG; cible(k, q);
    },
    fin() { fini = true; pose(); if (JSON.stringify(T.items) !== avant) valide(avant); else cible(null); }, annule() { c.a = a0; cible(null); }, dessine(g) { if (Math.abs(tot) > .003) trace(g, item()); if (cale) anneau(g, toE(surArc(C, a0 + tot))); }
  };
}
const RG = 10;                                                            /* rayon de la gomme, en pixels */
/* la boîte d'un texte à l'écran, tournée avec lui */
function surTexte(it, q) { const a = toE([it.x, it.z]), t = -(it.ang || 0), x = q[0] - a[0], y = q[1] - a[1], u = x * Math.cos(t) - y * Math.sin(t), v = x * Math.sin(t) + y * Math.cos(t), s = it.size || 18; return u > -4 && u < (it.s || '').length * s * .55 + 6 && v > -s && v < s * .3; }
function gGomme(p) {
  const avant = JSON.stringify(T.items), O = T.items.slice(), M = O.map(() => null), bouts = []; let q = p, sourd = false;   /* M[i] : morceaux restants du trait i, null tant qu'il est entier */
  const refait = () => { T.items = O.flatMap((it, i) => M[i] || [it]); change(); };
  const mord = (it, c, ro) => {
    if (it.poche) return null; const L = prims(it); if (!L.length || !L.some(o => distance(o, c) < ro)) return null; if (!simple(it)) { sourd = true; return null; } const ch = [[]]; let ouvert = false, vu = false;
    L.forEach(o => { const m = moins(o, c, ro); if (!m) { if (ouvert) ch.push([]); ouvert = false; ch[ch.length - 1].push(o); return; } vu = true; m.forEach(x => { if (!x.d || ouvert) ch.push([]); ch[ch.length - 1].push(x.p); if (!x.d) bouts.push(debut(x.p)); if (!x.f) bouts.push(fin(x.p)); ouvert = !x.f; }); if (!m.length) ouvert = true; });
    return vu ? ch.filter(x => x.length).map(x => enItem(it, x)) : null;
  };
  const frotte = px => { const c = toM(px), ro = RG / T.vue.k; let vu = false; O.forEach((it, i) => { if (entier(it)) { if (!M[i] && (it.t === 'text' ? surTexte(it, px) : it.cote ? API.surCote && API.surCote(it, px, RG) : prims(it).some(o => distance(o, c) < ro))) { M[i] = []; vu = true; } } else if (!M[i]) { const m = mord(it, c, ro); if (m) { M[i] = m; vu = true; } } else M[i] = M[i].flatMap(x => { const m = mord(x, c, ro); if (m) vu = true; return m || [x]; }); }); if (vu) refait(); };
  let appui = pocheSous(toM(p)) >= 0; if (!appui) frotte(p);               /* posée dans un pochage : un simple appui l'ôte, un frottement gomme les traits */
  return {
    bouge(n) { if (appui) { if (hyp(n, p) < 4) return; appui = false; frotte(p); } const d = hyp(n, q), k = Math.ceil(d / 5); for (let i = 1; i <= k; i++) frotte([q[0] + (n[0] - q[0]) * i / k, q[1] + (n[1] - q[1]) * i / k]); q = n; }, annule() { T.items = JSON.parse(avant); change(); }, pointe: () => q,
    /* comme avec un gabarit à effacer : un trait seulement traversé par la gomme se répare, le bout gommé se remet sur le croisement voisin, les miettes partent */
    fin() {
      if (appui) { T.items.splice(pocheSous(toM(p)), 1); valide(avant); return; }
      const k = T.vue.k, som = L => L.flatMap(prims).reduce((s, o) => s + longueur(o), 0), perdu = O.map((it, i) => M[i] ? som([it]) - som(M[i]) : 0), max = Math.max(0, ...perdu);
      O.forEach((it, i) => { if (!M[i] || entier(it) || perdu[i] * k > RG * 2.9 || max < perdu[i] * 1.5) return; const L = prims(it), a = debut(L[0]), b = fin(L[L.length - 1]), tient = q => M[i].some(x => x.pts.some(y => hyp(y, q) < 1e-7)); if (it.t === 'circle' || it.closed || tient(a) && tient(b)) M[i] = null; });
      O.forEach((it, i) => { if (M[i]) M[i] = M[i].filter(x => som([x]) * k > 3); });
      if (T.aimant) { const reste = O.map((it, i) => (M[i] || [it]).flatMap(prims)); O.forEach((it, i) => { if (!M[i]) return; const autres = reste.flatMap((x, j) => j === i ? [] : x).concat(dessous());
        M[i] = M[i].map(it => { const n = it.pts.length, N = copie(it); let ok = false;
          [[0, 1, 0], [n - 1, n - 2, n - 2]].forEach(([i, j, b]) => { const e = it.pts[i], f = it.pts[j]; if (it.bulge && it.bulge[b] || !bouts.some(x => hyp(x, e) < 1e-7)) return; const L = hyp(f, e), u = [(e[0] - f[0]) / L, (e[1] - f[1]) / L]; let s = null, d = 14 / k; croise(f, u, autres, 1e-6).forEach(x => { if (x > 1e-3 && Math.abs(x - L) < d) { d = Math.abs(x - L); s = x; } }); if (s != null) { N.pts[i] = [f[0] + s * u[0], f[1] + s * u[1]]; ok = true; } }); return ok ? N : it; }); }); }
      refait(); O.forEach((it, i) => { if (it.bloc && M[i]) referme(it); }); if (sourd && JSON.stringify(T.items) === avant) dit(fr('Ce tracé se modifie dans la vue en plan.')); valide(avant);
    }
  };
}
/* ==================== portes et fenêtres : des blocs posés sur les traits ==================== */
/* les menuiseries du catalogue générique de BPO, et la porte de cloison ; s : le symbole, battant : va aussi dans une cloison */
const SYMB = { 'm-entree': 'un', 'm-double': 'deux', 'm-garage': 'plein', 'm-pf': 'deux', 'm-baie': 'glisse', 'm-f1': 'vitre', 'm-f2': 'vitre2', 'm-fixe': 'vitre' };
function modeles() { return [{ id: 'int', kind: 'porte', l: 'Porte intérieure', w: 83, h: 204, sill: 0, pov: { type: 'simple' } }].concat(typeof IM_MENUIS === 'undefined' ? [] : IM_MENUIS.filter(m => SYMB[m.id])).map(m => ({ ...m, s: SYMB[m.id] || 'un', battant: /^(int|m-entree|m-double)$/.test(m.id), deux: SYMB[m.id] === 'deux' })); }
const modele = id => modeles().find(m => m.id === id);
/* a, c : les deux tableaux sur l'axe du mur, a côté gonds ; n : le côté où s'ouvre le vantail. Un seul tracé par bloc : BPO le dessine et le déplace comme une ligne */
function symbole(M, a, c, ep, n) {
  const w = hyp(a, c), u = [(c[0] - a[0]) / w, (c[1] - a[1]) / w], at = (x, y) => [a[0] + u[0] * x + n[0] * y, a[1] + u[1] * x + n[1] * y], r = w / 2, K = (croix(u, n) > 0 ? 1 : -1) * Math.tan(Math.PI / 8), h = ep / 2; let P, B = null, p, b = null;
  if (M.s === 'un') { P = [at(w, h), at(0, h + w), at(0, h)]; B = [-K, 0]; p = [2, 0, 2, 0]; b = 1; if (ep) { P = [at(w, -h), ...P, at(0, -h)]; B = [0, -K, 0, 0]; p = [3, 1, 4, 0]; b = 2; } }
  else if (M.s === 'deux') { P = [at(0, h), at(0, h + r), at(r, h), at(w, h + r), at(w, h)]; B = [0, K, K, 0]; p = [0, 4, 0, 4]; b = 1; if (ep) { P = [at(0, -h), ...P, at(w, -h)]; B = [0, 0, K, K, 0, 0]; p = [1, 5, 0, 6]; b = 2; } }
  else if (M.s === 'plein') { const e = Math.max(ep, .16) / 2; P = [at(0, -e), at(0, e), at(w, e), at(w, -e)]; p = [1, 2, 0, 3]; }
  else { const e = Math.max(ep, .12) / 2, q = e * .4; P = [at(0, e), at(w, e), at(w, -e), at(0, -e), at(0, e)].concat(M.s === 'glisse' ? [at(0, q), at(r, q), at(r, -q), at(w, -q)] : M.s === 'vitre2' ? [at(0, 0), at(r, 0), at(r, q), at(r, -q), at(r, 0), at(w, 0)] : [at(0, 0), at(w, 0)]); p = [0, 1, 3, 2]; }
  const it = { t: 'line', pts: P.map(m => [+m[0].toFixed(5), +m[1].toFixed(5)]), col: ENCRE, lw: .94, ls: 'plain', arr: 0, floor: avecEtage(annotFloor), bloc: { m: M.id, p } }; if (B) it.bulge = B; if (b != null) it.bloc.b = b; return it;
}
const murable = it => simple(it) && !it.main && (!it.ls || it.ls === 'plain');
/* le mur sous le point m : un trait, ses deux faces s'il en a deux, ou un mur du bâtiment ouvert ; ramené à son axe */
function murSous(m) {
  const C = []; T.items.forEach(it => { if (murable(it)) prims(it).forEach(p => { if (!p.r) C.push({ a: [p.x1, p.z1], b: [p.x2, p.z2], ep: 0 }); }); }); const nT = C.length; if (T.plan && SRC) C.push(...SRC.murs);
  let k = -1, d = 30 / T.vue.k; C.forEach((c, i) => { const e = Math.max(0, distance({ x1: c.a[0], z1: c.a[1], x2: c.b[0], z2: c.b[1] }, m) - c.ep / 2); if (e < d) { d = e; k = i; } }); if (k < 0) return null;
  const c = C[k], L = hyp(c.a, c.b), u = [(c.b[0] - c.a[0]) / L, (c.b[1] - c.a[1]) / L], loc = q => { const w = [q[0] - c.a[0], q[1] - c.a[1]]; return [w[0] * u[0] + w[1] * u[1], croix(u, w)]; }; let f = null;
  if (k < nT) { const s = borne(loc(m)[0], 0, L); for (let i = 0; i < nT; i++) { if (i === k) continue; const p = loc(C[i].a), q = loc(C[i].b), e = (p[1] + q[1]) / 2; if (Math.abs(p[1] - q[1]) > .03 * Math.abs(p[0] - q[0]) || Math.abs(e) < .045 || Math.abs(e) > .5) continue; const s0 = Math.min(p[0], q[0]), s1 = Math.max(p[0], q[0]); if (s < s0 || s > s1 || f && Math.abs(f.e) < Math.abs(e)) continue; f = { e, s0: Math.max(0, s0), s1: Math.min(L, s1) }; } }
  const s0 = f ? f.s0 : 0, e = f ? f.e / 2 : 0; return { d, u, ep: f ? Math.abs(f.e) : c.ep, L: f ? f.s1 - f.s0 : L, a: [c.a[0] + u[0] * s0 - u[1] * e, c.a[1] + u[1] * s0 + u[0] * e] };
}
let coteBloc = 1;
/* le bloc sur le mur c, son milieu à l'abscisse s ; fin : gonds du côté de la fin du mur ; g : côté du battement */
function surMur(c, s, M, fin, g) { const w = M.w / 100, at = x => [c.a[0] + c.u[0] * x, c.a[1] + c.u[1] * x], A = at(s - w / 2), C = at(s + w / 2), n = [-c.u[1] * g, c.u[0] * g]; return { c, s, M, fin, g, d: Math.min(s, c.L - s) - w / 2, it: symbole(M, fin ? C : A, fin ? A : C, c.ep, n), p: A, q: C }; }
function situe(p, M, ori, alt) {
  const m = toM(p), c = murSous(m), w = M.w / 100; if (!c || c.L < w + .01) return { faux: true, court: !!c, it: symbole(M, [m[0] - w / 2, m[1]], [m[0] + w / 2, m[1]], 0, [0, -1]) };
  const v = [m[0] - c.a[0], m[1] - c.a[1]], e = croix(c.u, v); let s = borne(arrondi(v[0] * c.u[0] + v[1] * c.u[1] - w / 2) + w / 2, w / 2, c.L - w / 2); if (T.aimant && !alt && Math.abs(s - c.L / 2) * T.vue.k < 7) s = c.L / 2;
  if (Math.abs(e) * T.vue.k > 3) coteBloc = e > 0 ? 1 : -1; let fin = s > c.L / 2 + 1e-6, g = coteBloc; if (ori) { const x = ori.u[0] * c.u[0] + ori.u[1] * c.u[1], y = ori.n ? croix(c.u, ori.n) : 0; if (Math.abs(x) > .5) fin = x < 0; if (Math.abs(y) > .05) g = y > 0 ? 1 : -1; }
  return surMur(c, s, M, fin, g);
}
/* les lignes que le bloc interrompt : l'axe et les deux faces */
function lignes(a, c, ep) { const w = hyp(a, c), n = [-(c[1] - a[1]) / w, (c[0] - a[0]) / w]; return (ep ? [0, ep / 2, -ep / 2] : [0]).map(h => [[a[0] + n[0] * h, a[1] + n[1] * h], [c[0] + n[0] * h, c[1] + n[1] * h]]); }
function coupe(q0, q1) {
  T.items = T.items.flatMap(it => { if (!murable(it)) return [it]; const L = prims(it), j = L.findIndex(p => !p.r && distance(p, q0) < 1e-3 && distance(p, q1) < 1e-3); if (j < 0) return [it];
    let A = q0, B = q1; const d = debut(L[j]), f = fin(L[j]); if (hyp(d, A) > hyp(d, B)) { A = q1; B = q0; } const x = L.slice(0, j), y = L.slice(j + 1); if (hyp(d, A) > 2e-3) x.push({ x1: d[0], z1: d[1], x2: A[0], z2: A[1] }); if (hyp(B, f) > 2e-3) y.unshift({ x1: B[0], z1: B[1], x2: f[0], z2: f[1] });
    return (it.closed && x.length && y.length ? [y.concat(x)] : [x, y]).filter(z => z.length).map(z => enItem(it, z)); });
}
function referme(it) {
  const b = API.bloc(it); lignes(b.a, b.c, b.ep).forEach(([a, c]) => { const v = T.items.find(o => murable(o) && prims(o).some(p => !p.r && [debut(p), fin(p)].some(e => hyp(e, a) < 2e-3 || hyp(e, c) < 2e-3) && Math.abs(croix([p.x2 - p.x1, p.z2 - p.z1], [c[0] - a[0], c[1] - a[1]])) < .02 * longueur(p) * hyp(a, c))); if (v) ajoute({ t: 'line', pts: [a, c], col: v.col, lw: v.lw, ls: v.ls, arr: 0, floor: v.floor }); }); T.items = API.repoche(T.items, b.o, true);
}
function pose(B) { lignes(B.p, B.q, B.c.ep).forEach(l => coupe(l[0], l[1])); T.items.push(B.it); T.items = API.repoche(T.items, [(B.p[0] + B.q[0]) / 2, (B.p[1] + B.q[1]) / 2], false); }
/* le bloc déjà posé sous le point */
function blocSous(m) { return T.items.findIndex(it => { if (!it.bloc) return false; const b = API.bloc(it), t = 9 / T.vue.k, u = [(b.c[0] - b.a[0]) / b.w, (b.c[1] - b.a[1]) / b.w], v = [m[0] - b.a[0], m[1] - b.a[1]], s = v[0] * u[0] + v[1] * u[1]; return s > 0 && s < b.w && Math.abs(croix(u, v)) < b.ep / 2 + t || prims(it).some(p => distance(p, m) < t * .8); }); }
function gBloc(p) {
  const avant = JSON.stringify(T.items), i = blocSous(toM(p)), ex = i < 0 ? null : T.items[i]; let M = modele(T.bloc), ori = null, B = null, parti = false, fini = false, base = avant;
  if (ex) { const b = API.bloc(ex); M = { ...(modele(ex.bloc.m) || M), w: b.w * 100 }; ori = { u: [(b.c[0] - b.a[0]) / b.w, (b.c[1] - b.a[1]) / b.w], n: b.n }; }
  const c = { unite: 'm', extra: fr('du bout du mur'), val: 0, fixe(v) { if (!B || B.faux) return; const w = M.w / 100, s = B.s > B.c.L / 2 ? B.c.L - v - w / 2 : v + w / 2; if (s < w / 2 - 1e-6 || s > B.c.L - w / 2 + 1e-6) return; B = surMur(B.c, s, M, B.fin, B.g); if (fini) { T.items = JSON.parse(base); pose(B); amende(); } } };
  const suit = (q, e) => { B = situe(q, M, ori, e && e.altKey); if (B.faux) cible(null); else { c.val = B.d; cible(c, q); } }; if (!ex) suit(p);
  return {
    bouge(q, e) { if (c.fige) return; if (ex && !parti) { if (hyp(q, p) < 5) return; parti = true; T.items.splice(i, 1); referme(ex); base = JSON.stringify(T.items); change(); } suit(q, e); },
    fin() {
      fini = true; if (ex && !parti) { if (ori.n) { const b = API.bloc(ex), d = b.c[0] - b.a[0] > 1e-6 || Math.abs(b.c[0] - b.a[0]) < 1e-6 && b.c[1] > b.a[1], g = (croix(ori.u, ori.n) > 0) === d, n = [ori.n[0] / Math.hypot(...ori.n), ori.n[1] / Math.hypot(...ori.n)]; T.items[i] = d === g ? symbole(M, b.c, b.a, b.ep, n) : symbole(M, b.a, b.c, b.ep, [-n[0], -n[1]]); valide(avant); } return; }   /* touché : il change de sens, quatre positions */
      if (!B || B.faux) { T.items = JSON.parse(avant); change(); cible(null); dit(fr(B && B.court ? 'Ce mur est trop court pour cette menuiserie.' : 'Posez la menuiserie sur un trait ou sur un mur.')); return; } pose(B); valide(avant);
    },
    annule() { T.items = JSON.parse(avant); change(); cible(null); }, dessine(g) { if (B) fantome(g, B); }
  };
}
function fantome(g, B) { g.save(); if (B.faux) g.globalAlpha = .4; trace(g, { ...B.it, col: B.faux ? ENCRE : '#d95f0e', lw: 1.8 }); g.restore(); }

/* ==================== pocher : remplir une zone fermée ==================== */
const MOTIFS = { noir: 'Noir', gris: 'Gris', hach: 'Hachures', crois: 'Hachures croisées', carr: 'Carrelage', parq: 'Parquet', chev: 'Chevron' };
/* des motifs que BPO sait déjà dessiner et modifier ; les hachures gardent 1,6 mm d'écart sur le papier, à l'échelle du moment */
const motif = m => m === 'hach' || m === 'crois' ? { pat: 'lignes', sub: m === 'hach' ? 'simple' : 'croisees', sp: Math.max(2, Math.round((m === 'hach' ? 160 : 220) * MM / T.vue.k)), ang: 135, lw: 1, op: 1 } : m === 'carr' ? { pat: 'carrelage', sub: '', sp: 30, sp2: 0, ang: 0, lw: 1, op: .85 } : m === 'parq' ? { pat: 'parquet', sub: 'droit', sp: 12, len: 90, ang: 0, lw: 1, op: .85 } : m === 'chev' ? { pat: 'parquet', sub: 'chevron', sp: 9, len: 45, ang: 0, lw: 1, op: .85 } : { pat: 'gris', sub: '100', op: m === 'gris' ? .35 : 1 };
const memeMotif = (a, b) => a.pat === b.pat && (a.pat === 'gris' ? a.op === b.op : (a.sub || '') === (b.sub || '')), encre = () => ({ ...style(), lw: .5, ls: 'plain', hf: motif(T.motif) });
let gZ = null, gV = -1, gK = 0;
/* le dessin découpé en zones ; un jeu de quelques pixels, 12 cm au plus, n'ouvre pas une zone */
function zones() { if (!gZ || gV !== T.v || gK !== T.vue.k) { gV = T.v; gK = T.vue.k; gZ = API.graphe(T.items, Math.min(10 / gK, .12), Math.min(14 / gK, .3)); } return gZ; }
function pocheSous(m) { for (let i = T.items.length - 1; i >= 0; i--) if (T.items[i].poche && API.dansPoche(T.items[i], m)) return i; return -1; }
function gPoche(p) {
  let q = p;
  return {
    bouge(n) { q = n; }, annule() { }, dessine(g) { peintZone(g, q); },
    fin() { const avant = JSON.stringify(T.items), m = toM(q), i = pocheSous(m); if (i >= 0) { const it = T.items[i], hf = motif(T.motif); if (memeMotif(it.hf, hf)) T.items.splice(i, 1); else T.items[i] = { ...it, hf }; } else { const z = API.zoneAu(zones(), m); if (z) T.items.unshift(API.remplit(zones(), z, encre())); else { if (blocSous(m) < 0) dit(fr('Cette zone n’est pas fermée. Prolongez les traits jusqu’à ce qu’ils se touchent.')); return; } } valide(avant); }
  };
}
function pocheMurs() {
  const avant = JSON.stringify(T.items), Z = API.zonesMurs(zones()), hf = motif(T.motif), L = []; if (!Z.length) return dit(fr('Aucun mur à deux traits à pocher.'));
  Z.forEach(z => { const i = pocheSous(API.coeur(z)); if (i < 0) L.push(API.remplit(zones(), z, encre())); else if (!memeMotif(T.items[i].hf, hf)) T.items[i] = { ...T.items[i], hf }; }); T.items.unshift(...L); valide(avant);
}
/* la zone sous le pointeur : pleine si le clic la remplit, cernée s'il la vide ou change son motif */
function peintZone(g, p) {
  if (!dansPapier(p)) return; const m = toM(p), i = pocheSous(m), z = i < 0 ? API.zoneAu(zones(), m) : null; if (i < 0 && !z) return; const tour = Q => { Q.forEach((q, n) => { const e = toE(q); if (n) g.lineTo(e[0], e[1]); else g.moveTo(e[0], e[1]); }); g.closePath(); };
  if (!z) { trace(g, { ...T.items[i], col: '#d95f0e', lw: 2 }); (T.items[i].holes || []).forEach((h, n) => trace(g, { t: 'line', closed: 1, pts: h, bulge: T.items[i].holeBulge && T.items[i].holeBulge[n] || undefined, col: '#d95f0e', lw: 2 })); return; }
  g.save(); g.beginPath(); tour(z.pts); z.trous.forEach(t => tour(t.pts)); g.fillStyle = 'rgba(217,95,14,.42)'; g.fill('evenodd'); g.restore();
}
const TRAMES = { hach: 'width="5" height="5" patternTransform="rotate(45)"><path d="M0 0V5"/>', crois: 'width="6" height="6" patternTransform="rotate(45)"><path d="M0 0V6M0 0H6"/>', carr: 'width="9" height="9"><path d="M0 0V9M0 0H9"/>', parq: 'width="22" height="10"><path d="M0 0H22M0 5H22M2 0V5M13 5V10"/>', chev: 'width="12" height="6"><path d="M0 6L6 0L12 6"/>' };
/* un angle de mur sur du papier, rempli du motif */
const echantillon = m => '<svg viewBox="0 0 84 60" aria-hidden="true" style="stroke:' + encreDe(T.plume) + '">' + (TRAMES[m] ? '<pattern id="tdT' + m + '" patternUnits="userSpaceOnUse" ' + TRAMES[m] + '</pattern>' : '') + '<path d="M0 0H84V60H0Z" style="fill:#f3f3ef;stroke:none"/><path d="M16 60V14H84M34 60V32H84" style="fill:none"/><path d="M16 60V14H84V32H34V60Z" style="stroke:none;fill:' + (TRAMES[m] ? 'url(#tdT' + m + ')' : encreDe(T.plume)) + (m === 'gris' ? ';fill-opacity:.4' : '') + '"/></svg>';

/* ==================== convertir en éléments BPO ==================== */
let tConv = 0;
const ouvert = () => MODE === 'immeuble' && !(PIM.kind === 'planscan' && !PIM.p2bOk), usine = () => { try { return imEstDUsine() || imEstMaisonDUsine(); } catch (e) { return true; } };
function analyse() {
  if (!CONV) return; const lw = parseFloat(el('ConvLw').value) || 0; let P = null; const lit = neuf => { try { return API.lire(T.items, { lw, sansContour: !neuf, zone: neuf ? null : SRC && SRC.zone }); } catch (e) { if (window.console) console.warn('table à dessin : lecture', e); return null; } };
  if (CONV.neuf == null) { P = lit(true); CONV.neuf = !ouvert() || !!(P && P.contour && usine()); if (!CONV.neuf) P = null; } if (!P) P = lit(CONV.neuf); CONV.plan = P; const n = CONV.neuf, M = modeles(), t = k => P ? P.ouvertures.filter(o => (M.find(m => m.id === o.m) || {}).kind === k).length : 0, e = P ? P.ecartes : {}, reste = (e.tiret || 0) + (e.main || 0) + (e.autre || 0) + (e.serie || 0) + (e.dehors || 0);
  el('ConvQuoi').hidden = !ouvert(); el('ConvNeuf').setAttribute('aria-pressed', n); el('ConvAjout').setAttribute('aria-pressed', !n);
  const L = [['Surface au sol', P && P.contour ? fmtArea(P.aire) : '–', !n], ['Façades', P && P.contour ? P.contour.length : 0, !n], ['Murs pochés', e.poches, !e.poches], ['Cloisons', P ? P.cloisons.length : 0], ['Portes', t('porte')], ['Fenêtres', t('fenetre')], ['Traits laissés de côté', reste, !reste]];
  el('ConvListe').innerHTML = L.filter(l => !l[2]).map(l => '<dt>' + l[0] + '</dt><dd>' + l[1] + '</dd>').join('');
  const rien = !P || (n ? !P.contour : !P.cloisons.length && !P.ouvertures.length), h = el('ConvMot'); h.textContent = !T.items.length ? 'Dessinez d’abord les murs : un trait pour l’axe, ou deux traits pour les deux faces.' : n && rien ? 'Aucun contour fermé. Refermez les murs extérieurs.' : n && !usine() ? 'La maison remplace le bâtiment en cours. « Annuler » le rétablit.' : rien ? 'Aucun mur ni aucune menuiserie à ajouter à ce niveau.' : ''; h.hidden = !h.textContent;
  el('ConvVa').disabled = rien; el('ConvVa').textContent = n ? 'Créer la maison' : 'Ajouter au bâtiment'; sale.papier = true;
}
function convertit(v) { if (v && API.quitte) API.quitte(); CONV = v ? { neuf: null, plan: null } : null; el('Conv').hidden = !v; if (v) { el('Note').hidden = true; blocs(null); T.bloc = null; T.poche = false; const L = [...new Set(T.items.filter(i => i.t === 'line' && !i.bloc && !i.main && !i.hf).map(i => i.lw || 2))].sort((a, b) => a - b); el('ConvLw').innerHTML = '<option value="0">Tous les traits</option>' + L.slice(1).map(w => '<option value="' + w + '">' + nombre(w / MM) + ' mm +</option>').join(''); el('ConvTri').hidden = L.length < 2; analyse(); } sale.papier = sale.outils = true; etats(); }
function construis() {
  if (!CONV || !CONV.plan) return; const n = CONV.neuf, P = CONV.plan, o = { neuf: n, etage: T.etage, murs: SRC ? SRC.murs : [] }; let R = null; ferme();
  try { R = API.applique(P, o); } catch (e) { if (window.console) console.error('table à dessin : conversion', e); avis(fr('La conversion n’a pas abouti. « Annuler » rétablit le bâtiment.')); return; }
  try { LAYOUT = 'single'; SINGLEVIEW = 'persp'; DIRTY = true; updateViewOverlay(); annotBar(); } catch (e) { } avis(fr(n ? 'Maison créée. Vos traits restent sur la table.' : 'Éléments ajoutés au bâtiment. Vos traits restent sur la table.') + (R.perdues ? ' ' + fr('Menuiseries sans mur, non posées :') + ' ' + R.perdues : '')); return R;
}
let tAvis = 0;
function avis(t) { let a = D.getElementById('tdAvis'); if (!a) { a = D.createElement('div'); a.id = 'tdAvis'; a.setAttribute('role', 'status'); D.body.appendChild(a); } a.textContent = t; a.hidden = false; clearTimeout(tAvis); tAvis = setTimeout(() => { a.hidden = true; }, 7000); }
/* ce qui sera construit, à son épaisseur */
function peintPlan(g) {
  const P = CONV && CONV.plan; if (!P) return; const bande = (L, ep, f) => { g.beginPath(); L.forEach((m, i) => { const q = toE(m); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); if (f) g.closePath(); g.lineWidth = Math.max(4, ep * T.vue.k); g.stroke(); };
  g.save(); g.lineJoin = 'miter'; g.strokeStyle = 'rgba(217,95,14,.62)'; if (P.contour) bande(P.contour, P.epF || .16, true); g.strokeStyle = 'rgba(217,95,14,.4)'; P.cloisons.forEach(c => bande(c.pts, c.ep || .07)); g.restore();
}
/* le choix du modèle, au-dessus du tableau de bord */
let FAM = null;
function vignette(M) { const w = M.w / 100, it = symbole(M, [0, 0], [w, 0], .14, [0, -1]), Q = prims(it).map(p => { const n = p.r ? 8 : 1, o = []; for (let i = 0; i <= n; i++) o.push(p.r ? surArc(p, p.t0 + p.dt * i / n) : i ? fin(p) : debut(p)); return o; }), Z = Q.flat(), x = Z.map(q => q[0]), y = Z.map(q => q[1]), W1 = w + .5, h = Math.max(...y) - Math.min(...y), H1 = Math.max(h + .1, W1 * .5), y0 = (Math.max(...y) + Math.min(...y) - H1) / 2;
  return '<svg viewBox="' + [-.25, y0, W1, H1].map(v => v.toFixed(3)).join(' ') + '" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="M-.25 .07H0M-.25-.07H0M' + w + ' .07h.25M' + w + '-.07h.25"/><path vector-effect="non-scaling-stroke" d="' + Q.map(o => 'M' + o.map(q => q[0].toFixed(3) + ' ' + q[1].toFixed(3)).join('L')).join('') + '"/></svg>'; }
function blocs(f) {
  const b = el('Blocs'); FAM = f && FAM !== f ? f : null; b.hidden = !FAM; if (FAM) { cible(null);
    const tir = API.tiroirs && API.tiroirs[FAM]; b.dataset.fam = FAM; b.innerHTML = tir ? tir.html() : FAM === 'poche' ? '<p>Cliquez dans une zone fermée pour la remplir : entre les deux traits d’un mur, ou dans une pièce. Cliquez de nouveau pour la vider.</p><div>' + Object.keys(MOTIFS).map(m => '<button type="button" data-f="' + m + '" aria-pressed="' + (m === T.motif) + '">' + echantillon(m) + '<span>' + MOTIFS[m] + '</span></button>').join('') + '</div><button type="button" class="td-tous" data-f="">Tous les murs</button>'
      : '<p>' + (FAM === 'porte' ? 'Choisissez, puis cliquez sur un trait ou sur un mur. Cliquez de nouveau dessus pour changer son sens.' : 'Choisissez, puis cliquez sur un trait ou sur un mur.') + '</p><div>' + modeles().filter(m => m.kind === FAM).map(m => '<button type="button" data-m="' + m.id + '">' + vignette(m) + '<span>' + m.l + '</span><small>' + enClair(m.w / 100) + '</small></button>').join('') + '</div>';
    const r = el(tir ? tir.ancre() : FAM === 'porte' ? 'Portes' : FAM === 'poche' ? 'Pocher' : 'Fenetres').getBoundingClientRect(), z = el('Table').getBoundingClientRect(); b.style.left = borne(r.left + r.width / 2 - z.left - b.offsetWidth / 2, 8, Math.max(8, W - b.offsetWidth - 8)) + 'px';
  } etats();
}

function gFeuille(p) { const v = { ...T.vue }; return { bouge(q) { T.vue.x = v.x - (q[0] - p[0]) / v.k; T.vue.z = v.z - (q[1] - p[1]) / v.k; bougeVue(); }, fin() { }, annule() { Object.assign(T.vue, v); bougeVue(); } }; }
function bougeVue() { ramene(); sale.papier = sale.outils = true; ecrisEchelle(); demandePhoto(); }
function echelle(k, p) { const m = toM(p); T.vue.k = borne(k, MM * 1000 / 10000, MM * 1000); const n = toM(p); T.vue.x += m[0] - n[0]; T.vue.z += m[1] - n[1]; bougeVue(); }

const FAIT = { outil: (p, e) => API.outil.geste(p, e), grandir: gGrandir, regle: gRegle, equerre: gEquerre, angle: gAngle, pointe: gPointe, mine: gMine, tete: gTete, gomme: gGomme, libre: gLibre, table: gFeuille, bloc: gBloc, poche: gPoche };
let espace = false, PINCE = null;
function lePoint(e) { const r = el('Outils').getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
function appuie(e) {
  const p = lePoint(e), tact = e.pointerType === 'touch', s = sous(p, tact ? 1.6 : 1); e.preventDefault(); if (D.activeElement && D.activeElement !== D.body) D.activeElement.blur(); cible(null); dit(''); if (FAM) blocs(null);
  try { el('Outils').setPointerCapture(e.pointerId); } catch (x) { }
  /* deux doigts sur le papier : on déplace et on agrandit la feuille ; un doigt sur un instrument laisse l'autre main tracer */
  if (tact && /^(libre|bord|gomme|table|bloc|poche|outil)$/.test(s.q)) for (const [id, g] of G) if (g.tact && g.papier) { g.annule(); const a = g.p, v = { ...T.vue }; PINCE = { v, m0: [(a[0] + p[0]) / 2, (a[1] + p[1]) / 2], d0: hyp(a, p), q: { [id]: a, [e.pointerId]: p } }; const f = { bouge() { }, fin() { PINCE = null; }, annule() { PINCE = null; }, pince: true }; G.set(id, f); G.set(e.pointerId, { ...f }); return; }
  let g; if (e.button === 1 || e.button === 2 || espace) { g = gFeuille(p); if (e.button === 2 && T.outil) { const f = g.fin; g.fin = () => { f(); if (hyp(g.p, p) < 4) API.outil.termine(); }; } } else if (e.button) return; else if (s.q === 'bord') g = gTrait(s.b, p, e); else g = FAIT[s.q](p, e); if (!g) return;
  g.p = p; g.tact = tact; g.papier = /^(libre|bord|gomme|table|bloc|poche|outil)$/.test(s.q); g.q = espace || e.button ? 'table' : s.q; G.set(e.pointerId, g); LIBRE = null; sale.outils = true; curseur();
}
function bouge(e) {
  const p = lePoint(e), g = G.get(e.pointerId); sale.outils = true;
  if (!g) { if (e.pointerType !== 'touch') { LIBRE = { p, s: sous(p, 1) }; if (LIBRE.s.q === 'outil') API.outil.survole(p, e); el('Outils').title = LIBRE.s.q === 'grandir' ? fr('Tirez pour agrandir l’équerre') : ''; curseur(); } return; }
  if (g.pince && PINCE) { PINCE.q[e.pointerId] = p; const [a, b] = Object.values(PINCE.q), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; Object.assign(T.vue, PINCE.v); T.vue.x -= (m[0] - PINCE.m0[0]) / T.vue.k; T.vue.z -= (m[1] - PINCE.m0[1]) / T.vue.k; echelle(PINCE.v.k * hyp(a, b) / Math.max(20, PINCE.d0), m); return; }
  g.p = p; g.bouge(p, e);
}
function lache(e, annule) { const g = G.get(e.pointerId); if (!g) return; G.delete(e.pointerId); if (g.pince) { for (const [id, h] of G) if (h.pince) G.delete(id); } g[annule ? 'annule' : 'fin'](); sale.outils = true; if (CIBLE && !T.outil) tCote = setTimeout(() => { if (!G.size && D.activeElement !== el('CoteVal')) cible(null); }, 6000); if (e.pointerType !== 'touch') { const p = lePoint(e); LIBRE = { p, s: sous(p, 1) }; } curseur(); }
function curseur() { const g = [...G.values()][0], q = g ? g.q : LIBRE ? LIBRE.s.q : ''; el('Outils').style.cursor = espace || q === 'table' ? (g ? 'grabbing' : 'grab') : q === 'outil' ? API.outil.curseur() : q === 'grandir' ? 'ns-resize' : q === 'poche' ? 'crosshair' : /^(bord|libre|gomme|bloc)$/.test(q) ? 'none' : q === 'regle' ? 'ns-resize' : q === 'equerre' ? 'ew-resize' : g ? 'grabbing' : 'grab'; }

/* ==================== dessin ==================== */
const sale = { fond: true, papier: true, outils: true };
const clair = () => R.classList.contains('cockpit') && R.classList.contains('ck-studio');
function chemin(g, Q) { g.moveTo(Q[0][0], Q[0][1]); for (let i = 1; i < Q.length; i++) g.lineTo(Q[i][0], Q[i][1]); g.closePath(); }
function pave(g, x, y, w, h, a, b) { const r = a, s = b == null ? a : b; g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - s, y); g.arcTo(x + w, y, x + w, y + s, s); g.lineTo(x + w, y + h - s); g.arcTo(x + w, y + h, x + w - s, y + h, s); g.lineTo(x + r, y + h); g.arcTo(x, y + h, x, y + h - r, r); g.lineTo(x, y + r); g.arcTo(x, y, x + r, y, r); g.closePath(); }   /* a : rayon à gauche, b : à droite */
function trace(g, it) {
  if (it.ls && it.ls !== 'plain' && it.ls !== 'dash') return traceBPO(g, [it]);                      /* double, zigzag, ondulé, nuage : le trait de BPO */
  g.save(); g.strokeStyle = it.col; g.lineWidth = it.lw; g.lineCap = it.ls === 'dash' ? 'butt' : 'round'; g.lineJoin = 'round'; if (it.ls === 'dash') g.setLineDash([9, 5]); g.beginPath(); let q = null;
  prims(it).forEach(p => { const a = toE(debut(p)); if (!q || hyp(a, q) > .01) g.moveTo(a[0], a[1]); if (p.r) { const c = toE([p.cx, p.cz]); g.arc(c[0], c[1], p.r * T.vue.k, p.t0, p.t0 + p.dt, p.dt < 0); } else g.lineTo(...toE([p.x2, p.z2])); q = toE(fin(p)); });
  g.stroke(); g.restore();
}
/* ce que nos traits ne sont pas (textes, hachures, flèches...) : dessiné par BPO lui-même, sous notre cadrage */
function traceBPO(g, L) {
  if (!L.length) return; const s = [ctx, ORTHO, PLOT_CLEAN, CAM.r, CAM.tx, CAM.ty, CAM.tz];
  g.save(); g.translate(P.x + P.w / 2 - W / 2, P.y + P.h / 2 - H / 2);
  try { ctx = g; ORTHO = true; PLOT_CLEAN = true; CAM.r = 2.14 * H / (2 * T.vue.k); CAM.tx = T.vue.x; CAM.ty = 0; CAM.tz = T.vue.z; const c = orthoCam('top'); L.forEach(i => _annDrawItem(i, c, W, H, false)); }
  catch (e) { } finally { ctx = s[0]; ORTHO = s[1]; PLOT_CLEAN = s[2]; CAM.r = s[3]; CAM.tx = s[4]; CAM.ty = s[5]; CAM.tz = s[6]; }
  g.restore();
}
function anneau(g, p) { g.save(); g.beginPath(); g.arc(p[0], p[1], 6, 0, TAU); g.lineWidth = 2; g.strokeStyle = '#d95f0e'; g.stroke(); g.restore(); }
const petit = () => W < 640 || H < 330;
function peintFond() {
  const g = el('Fond').getContext('2d'), c = clair(); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const d = g.createRadialGradient(W / 2, -H * .2, H * .2, W / 2, H * .3, Math.max(W, H) * .85); d.addColorStop(0, c ? '#dededa' : '#26282c'); d.addColorStop(1, c ? '#bfc0bb' : '#0a0b0c'); g.fillStyle = d; g.fillRect(0, 0, W, H);
  /* câbles de la règle parallèle */
  if (!petit()) [P.x / 2, W - P.x / 2].forEach(x => { g.strokeStyle = c ? 'rgba(10,12,16,.34)' : 'rgba(255,255,255,.26)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); });
  g.save(); g.shadowColor = c ? 'rgba(10,12,16,.32)' : 'rgba(0,0,0,.75)'; g.shadowBlur = 26 * dpr; g.shadowOffsetY = 7 * dpr; g.fillStyle = '#f3f3ef'; g.fillRect(P.x, P.y, P.w, P.h); g.restore();
}
function peintPapier() {
  const g = el('Papier').getContext('2d'), k = T.vue.k; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.save(); g.beginPath(); g.rect(P.x, P.y, P.w, P.h); g.clip();
  const d = g.createLinearGradient(P.x, P.y, P.x + P.w * .3, P.y + P.h); d.addColorStop(0, '#f9f9f6'); d.addColorStop(1, '#ebebe6'); g.fillStyle = d; g.fillRect(P.x, P.y, P.w, P.h);
  /* papier millimétré */
  const a = toM([P.x, P.y]), b = toM([P.x + P.w, P.y + P.h]), base = imp() ? [[1 / 8, 4, 8], [1, 6, 12], [12, 5, 10], [120, 5, 10]].find(t => t[0] * PO * k >= 6) || [1200, 5, 10] : [[.001, .01, .1, 1, 10].find(s => s * k >= 6) || 100, 5, 10], fin1 = imp() ? base[0] * PO : base[0];
  [[fin1, .07, .6], [fin1 * base[1], .12, .7], [fin1 * base[2], .22, .9]].forEach(([s, o, l]) => { g.strokeStyle = 'rgba(58,74,92,' + o + ')'; g.lineWidth = l; g.beginPath(); for (let i = Math.ceil(a[0] / s); i * s <= b[0]; i++) { const x = Math.round(toE([i * s, 0])[0]) + .5; g.moveTo(x, P.y); g.lineTo(x, P.y + P.h); } for (let i = Math.ceil(a[1] / s); i * s <= b[1]; i++) { const y = Math.round(toE([0, i * s])[1]) + .5; g.moveTo(P.x, y); g.lineTo(P.x + P.w, y); } g.stroke(); });
  if (API.fond) API.fond(g);
  if (T.plan && SRC) {
    if (FOTO) { const p = toE([FOTO.x, FOTO.z]), s = k / FOTO.q; g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = .46; g.imageSmoothingQuality = 'high'; g.drawImage(FOTO.cv, p[0], p[1], FOTO.cv.width * s, FOTO.cv.height * s); g.restore(); }
    if (SRC.coupe != null || !FOTO) { g.strokeStyle = 'rgba(62,78,96,.62)'; g.lineWidth = 1; g.beginPath(); SRC.seg.forEach(s => { g.moveTo(...toE([s.x1, s.z1])); g.lineTo(...toE([s.x2, s.z2])); }); g.stroke(); }
  }
  traceBPO(g, T.items.filter(it => it.poche)); T.items.forEach(it => { if (simple(it)) trace(g, it.col ? it : { ...it, col: '#e5352b' }); }); traceBPO(g, T.items.filter(it => !simple(it) && !it.bloc && !it.poche)); T.items.forEach(it => { if (it.bloc) trace(g, it); }); peintPlan(g); g.restore();
  /* quatre aimants tiennent la feuille */
  const r = petit() ? 5 : 8; [[P.x, P.y, 1, 1], [P.x + P.w, P.y, -1, 1], [P.x, P.y + P.h, 1, -1], [P.x + P.w, P.y + P.h, -1, -1]].forEach(([x, y, s, t]) => { x += s * r * 1.7; y += t * r * 1.7; g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 5; g.shadowOffsetY = 2; const m = g.createRadialGradient(x - r / 3, y - r / 2, 1, x, y, r); m.addColorStop(0, '#5b5f66'); m.addColorStop(1, '#17191c'); g.fillStyle = m; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.restore(); });
}
/* plaque d'acrylique : ombre portée, matière claire, chant poli */
function acrylique(g, Q, trou, chant) {
  const deux = () => { g.beginPath(); chemin(g, Q); if (trou) chemin(g, trou); };
  g.save(); g.beginPath(); g.rect(-50, -50, W + 100, H + 100); if (trou) { chemin(g, trou); chemin(g, Q); } else chemin(g, Q); g.clip('evenodd'); g.shadowColor = 'rgba(8,12,18,.5)'; g.shadowBlur = 11; g.shadowOffsetX = 3 * dpr; g.shadowOffsetY = 6 * dpr; g.fillStyle = '#000'; deux(); g.fill('evenodd'); g.restore();
  g.save(); deux(); const x = Q.map(q => q[0]), y = Q.map(q => q[1]), d = g.createLinearGradient(Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)); d.addColorStop(0, 'rgba(255,255,255,.52)'); d.addColorStop(.5, 'rgba(214,226,235,.3)'); d.addColorStop(1, 'rgba(176,194,208,.42)'); g.fillStyle = d; g.fill('evenodd');
  g.clip('evenodd'); g.lineJoin = 'miter'; g.strokeStyle = 'rgba(120,142,160,.42)'; g.lineWidth = chant * 2; deux(); g.stroke(); g.restore();
  g.save(); deux(); g.lineJoin = 'round'; g.strokeStyle = 'rgba(24,30,38,.8)'; g.lineWidth = 1; g.stroke(); g.restore();
}
const GRAVE = 'rgba(22,27,34,.94)';
function grave(g, t, x, y, s, gros, coul) { g.save(); g.translate(x, y); g.font = (gros || 500) + ' ' + s + 'px ' + POLICE; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = coul || GRAVE; g.fillText(t, 0, 0); g.restore(); }
function vis(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); const d = g.createRadialGradient(x - r / 3, y - r / 3, 1, x, y, r); d.addColorStop(0, '#f4f5f6'); d.addColorStop(1, '#7f858c'); g.fillStyle = d; g.fill(); g.strokeStyle = '#2a2d31'; g.lineWidth = 1; g.stroke(); g.beginPath(); g.moveTo(x - r * .6, y - r * .3); g.lineTo(x + r * .6, y + r * .3); g.stroke(); }
/* graduations au pas de l'échelle, chiffrées en mètres ; n : vers l'intérieur */
function gradue(g, a, u, n, L, orig, chiffres, coul) {
  const k = T.vue.k, us = imp() ? [[1 / 8, 4, 8, 1, '"'], [1, 6, 12, 12, "'"], [12, 5, 10, 12, "'"], [120, 5, 10, 12, "'"]].find(q => q[0] * PO * k >= 5) || [1200, 5, 10, 12, "'"] : null, s = us ? us[0] * PO : [.001, .01, .1, 1, 10].find(q => q * k >= 5) || 100, n5 = us ? us[1] : 5, n10 = us ? us[2] : 10; g.save(); g.strokeStyle = coul || GRAVE; g.lineWidth = .9; g.beginPath(); const i0 = Math.ceil(-orig / s), i1 = Math.floor((L / k - orig) / s), C = [];
  for (let i = i0; i <= i1; i++) { const t = (i * s + orig) * k, h = i % n10 ? i % n5 ? 5 : 8 : 12, x = a[0] + t * u[0], y = a[1] + t * u[1]; g.moveTo(x, y); g.lineTo(x + n[0] * h, y + n[1] * h); if (!(i % n10) && chiffres && t > 8 && t < L - 8) C.push([Math.abs(i * s), x + n[0] * 21, y + n[1] * 21]); }
  g.stroke(); g.restore(); C.forEach(([v, x, y]) => grave(g, us ? Math.round(v / PO / us[3]) + us[4] : nombre(v, s < .01 ? 2 : s < .1 ? 1 : 0), x, y, 13, 500, coul));
}
/* le bord qu'on longe s'allume */
function allume(g, b) { if (!b) return; g.save(); g.strokeStyle = ORANGE; g.lineWidth = 2; g.beginPath(); g.moveTo(b.a[0], b.a[1]); g.lineTo(b.a[0] + b.u[0] * b.L, b.a[1] + b.u[1] * b.L); g.stroke(); g.restore(); }
function peintRegle(g) {
  const y = yRegle(), e = petit() ? 8 : P.x / 2 + 13, x0 = P.x - e, w = P.w + 2 * e; g.save(); g.shadowColor = 'rgba(8,12,18,.5)'; g.shadowBlur = 12; g.shadowOffsetY = 6 * dpr; const d = g.createLinearGradient(0, y, 0, y + HR); d.addColorStop(0, '#33363b'); d.addColorStop(.5, '#1f2125'); d.addColorStop(1, '#17181b'); g.fillStyle = d; pave(g, x0, y, w, HR, 3); g.fill(); g.restore();
  g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 1; pave(g, x0 + .5, y + .5, w - 1, HR - 1, 3); g.stroke();
  gradue(g, [P.x, y], [1, 0], [0, 1], P.w, (SRC && SRC.bb ? SRC.bb.x0 : 0) - toM([P.x, 0])[0], true, 'rgba(244,244,241,.92)');
  if (!petit()) [P.x / 2, W - P.x / 2].forEach(x => { vis(g, x, y + 13, 5); vis(g, x, y + HR - 13, 5); });
}
function peintEquerre(g) {
  const e = geoEq(); if (!e) return; const t = T.eq.type;
  if (t === 'var') {
    acrylique(g, e.polys[1], null, 3); acrylique(g, e.polys[0], null, 3); g.save(); g.strokeStyle = GRAVE; g.lineWidth = .9; g.beginPath();
    for (let a = 0; a <= 90; a++) { const h = a % 5 ? 5 : a % 15 ? 9 : 14, c = Math.cos(a / DEG), s = Math.sin(a / DEG), r = e.Rp + 14; if (a % 5 && e.S < 200) continue; g.moveTo(...e.f([-c * r, s * r])); g.lineTo(...e.f([-c * (r - h), s * (r - h)])); } g.stroke(); g.restore();
    for (let a = 15; a <= 90; a += 15) { const r = e.Rp - 12; grave(g, a, ...e.f([-Math.cos(a / DEG) * r - (a === 90 ? 9 : 0), Math.sin(a / DEG) * r]), 13); }
    acrylique(g, e.lame, null, 4); const b = e.bords[0], n = b.n; gradue(g, b.a, b.u, [-n[0], -n[1]], b.L, 0, false); vis(g, ...e.f([-8, 9]), 6);
    const [x, y] = e.bouton; g.save(); g.shadowColor = 'rgba(8,12,18,.55)'; g.shadowBlur = 6; g.shadowOffsetY = 3; g.beginPath(); g.arc(x, y, 12, 0, TAU); g.fillStyle = '#1f2125'; g.fill(); g.restore(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.2; for (let i = 0; i < 14; i++) { const w = i / 14 * TAU; g.beginPath(); g.moveTo(x + 9 * Math.cos(w), y + 9 * Math.sin(w)); g.lineTo(x + 12 * Math.cos(w), y + 12 * Math.sin(w)); g.stroke(); } g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fillStyle = ORANGE; g.fill(); return;
  }
  acrylique(g, e.polys[0], e.trou, 5); const f = e.f, S = e.S; gradue(g, e.bords[0].a, e.bords[0].u, [e.g, 0], e.H1, 0, false);
  const a = Math.round(Math.atan2(e.H1, e.W1) * DEG), m = S * .075; grave(g, a + '°', ...f([e.W1 - S * (a > 50 ? .17 : a < 40 ? .36 : .25), m]), 16, 600); grave(g, (90 - a) + '°', ...f([m * 1.15, e.H1 - S * (a > 50 ? .36 : a < 40 ? .17 : .25)]), 16, 600); grave(g, 'BPO', ...f([e.W1 * .36, m]), 13, 500);
}
/* le point chaud : une pastille orange à double flèche, au sommet */
function peintChaud(g) {
  const e = geoEq(); if (!e) return; const [x, y] = e.chaud.p, u = e.chaud.u, vif = LIBRE && LIBRE.s.q === 'grandir' || [...G.values()].some(k => k.q === 'grandir'), r = vif ? 12 : 10, a = r * .62, h = 3.2;
  g.save(); g.shadowColor = 'rgba(8,12,18,.5)'; g.shadowBlur = 6; g.shadowOffsetY = 2; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = ORANGE; g.fill(); g.restore();
  g.save(); g.translate(x, y); g.rotate(Math.atan2(u[1], u[0])); g.strokeStyle = '#1c0d02'; g.lineWidth = 1.8; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(-a, 0); g.lineTo(a, 0); g.moveTo(a - h, -h); g.lineTo(a, 0); g.lineTo(a - h, h); g.moveTo(h - a, -h); g.lineTo(-a, 0); g.lineTo(h - a, h); g.stroke(); g.restore();
}
function peintCompas(g) {
  if (!T.compas.on) return; const { A, B, H: K, L } = geoCompas(), jambe = (q, mine) => {
    const u = [(q[0] - K[0]) / L, (q[1] - K[1]) / L], n = [-u[1], u[0]], at = (s, w) => [K[0] + u[0] * s + n[0] * w, K[1] + u[1] * s + n[1] * w], c = L - 34, Q = [at(4, -5), at(4, 5), at(c, 4), at(c, -4)];
    g.save(); g.translate(5, 7); g.globalAlpha = .28; g.fillStyle = '#0c1016'; g.beginPath(); chemin(g, Q); g.fill(); g.lineWidth = 2; g.strokeStyle = '#0c1016'; g.beginPath(); g.moveTo(...at(c, 0)); g.lineTo(q[0] - 4, q[1] - 5); g.stroke(); g.restore();
    const d = g.createLinearGradient(...at(L / 2, -5), ...at(L / 2, 5)); d.addColorStop(0, '#5a5f66'); d.addColorStop(.45, '#2a2d31'); d.addColorStop(1, '#101113'); g.fillStyle = d; g.beginPath(); chemin(g, Q); g.fill(); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = .8; g.stroke();
    g.fillStyle = '#a9aeb4'; g.beginPath(); chemin(g, [at(c - 6, -5), at(c - 6, 5), at(c + 10, 4), at(c + 10, -4)]); g.fill(); g.beginPath(); chemin(g, mine ? [at(c + 10, -3), at(c + 10, 3), at(L, 0)] : [at(c + 10, -1.4), at(c + 10, 1.4), at(L, 0)]); g.fillStyle = mine ? encreDe(T.plume) : '#5b6067'; g.fill(); if (mine) { g.fillStyle = bague(); g.beginPath(); chemin(g, [at(c, -5), at(c, 5), at(c + 5, 4.6), at(c + 5, -4.6)]); g.fill(); }
  };
  const t = .52, a = [K[0] + (A[0] - K[0]) * t, K[1] + (A[1] - K[1]) * t], b = [K[0] + (B[0] - K[0]) * t, K[1] + (B[1] - K[1]) * t]; g.strokeStyle = '#a9aeb4'; g.lineWidth = 3; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.save(); g.setLineDash([1.5, 1.5]); g.strokeStyle = '#3a3e44'; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.restore();
  jambe(A, false); jambe(B, true); vis(g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 7);
  g.save(); g.shadowColor = 'rgba(8,12,18,.55)'; g.shadowBlur = 8; g.shadowOffsetX = 3; g.shadowOffsetY = 5; g.beginPath(); g.arc(K[0], K[1], 15, 0, TAU); const d = g.createRadialGradient(K[0] - 5, K[1] - 5, 2, K[0], K[1], 15); d.addColorStop(0, '#6b7077'); d.addColorStop(.6, '#2b2e33'); d.addColorStop(1, '#121315'); g.fillStyle = d; g.fill(); g.restore();
  g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1; for (let i = 0; i < 20; i++) { const w = i / 20 * TAU; g.beginPath(); g.moveTo(K[0] + 11 * Math.cos(w), K[1] + 11 * Math.sin(w)); g.lineTo(K[0] + 15 * Math.cos(w), K[1] + 15 * Math.sin(w)); g.stroke(); } g.beginPath(); g.arc(K[0], K[1], 5, 0, TAU); g.fillStyle = ORANGE; g.fill();
}
const bague = () => (PLUMES.find(x => x[0] === T.plume) || PLUMES[3])[1];
function peintPlume(g, p) {
  const L = 128; g.save(); g.translate(p[0], p[1]); g.save(); g.translate(5, 9); g.rotate(.98); g.globalAlpha = .2; g.fillStyle = '#0c1016'; g.fillRect(12, -5, L, 11); g.restore(); g.rotate(.86);
  g.fillStyle = T.coul[T.plume] || '#7f858c'; g.fillRect(0, -Math.max(.6, T.plume * 1.6), 13, Math.max(1.2, T.plume * 3.2)); g.fillStyle = '#d6d9dc'; g.beginPath(); g.moveTo(9, -2); g.lineTo(24, -5); g.lineTo(24, 5); g.lineTo(9, 2); g.fill(); g.fillStyle = bague(); g.fillRect(24, -6, 9, 12); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = .6; g.strokeRect(24, -6, 9, 12);
  const d = g.createLinearGradient(0, -6.5, 0, 6.5); d.addColorStop(0, '#4b4f55'); d.addColorStop(.3, '#83888f'); d.addColorStop(.5, '#2b2e32'); d.addColorStop(1, '#131416'); g.fillStyle = d; pave(g, 33, -6.5, L - 33, 13, 0, 5); g.fill(); g.restore();
}
function peintGomme(g, p) { g.save(); g.translate(p[0], p[1]); g.beginPath(); g.arc(0, 0, RG, 0, TAU); g.strokeStyle = 'rgba(27,29,34,.7)'; g.lineWidth = 1; g.setLineDash([3, 3]); g.stroke(); g.setLineDash([]); g.rotate(.7); g.shadowColor = 'rgba(8,12,18,.45)'; g.shadowBlur = 7; g.shadowOffsetY = 4; g.fillStyle = '#f1f1ed'; pave(g, 6, -13, 34, 26, 7, 0); g.fill(); g.fillStyle = '#1f2125'; pave(g, 40, -13, 26, 26, 0, 5); g.fill(); g.restore(); }
let dernier = null;                                                      /* le bord que montre le cadran */
function peintOutils() {
  const g = el('Outils').getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.save(); g.beginPath(); g.rect(P.x, P.y, P.w, P.h); g.clip(); G.forEach(x => { if (x.dessine) x.dessine(g); }); if (T.outil) API.outil.dessine(g); g.restore();
  if (T.outil) { const d = API.outil.direction(); cadran(d ? { u: d } : null); return; }                 /* outil au point : les instruments sont rangés */
  let actif = null; G.forEach(x => { if (x.b) actif = x.b; }); if (!actif && LIBRE && !G.size && !espace && LIBRE.s.q === 'bord') actif = sous(LIBRE.p, 1).b;
  peintRegle(g); if (actif && /haut|bas/.test(actif.nom)) allume(g, actif); peintEquerre(g); if (actif && !/haut|bas/.test(actif.nom)) allume(g, actif); if (!T.gomme && !T.poche && !T.bloc) peintChaud(g); peintCompas(g);
  const main = p => T.gomme ? peintGomme(g, p) : peintPlume(g, p); G.forEach(x => { if (x.pointe && !x.tact) main(x.pointe()); });
  if (LIBRE && !G.size && !espace) { const s = LIBRE.s; if (s.q === 'bord' && actif) { const o = surBord(actif, LIBRE.p), p = toE([o.a[0] + o.s * o.u[0], o.a[1] + o.s * o.u[1]]); if (o.cale) anneau(g, p); main(p); } else if (s.q === 'libre' || s.q === 'gomme') main(LIBRE.p); else if (s.q === 'poche') peintZone(g, LIBRE.p); else if (s.q === 'bloc') { const i = blocSous(toM(LIBRE.p)); if (i >= 0) trace(g, { ...T.items[i], col: '#d95f0e', lw: 2.4 }); else fantome(g, situe(LIBRE.p, modele(T.bloc))); } }
  const e = geoEq(); cadran(actif || (e ? e.bords[e.bords.length - 1] : null));
}
/* le cadran : l'aiguille a, sur la table, la direction exacte du bord ; le chiffre est son angle avec la règle */
function cadran(b) { const u = b ? b.u : [1, 0], a = angleBord(u), r = Math.atan2(u[1], u[0]) * DEG, s = nombre(a, Math.abs(a - Math.round(a)) < .05 ? 0 : 1) + '°', c = s + r.toFixed(2); if (c === dernier) return; dernier = c; el('Aig').setAttribute('transform', 'rotate(' + r.toFixed(2) + ')'); el('Deg').textContent = s; const n = el('Cadran'); n.setAttribute('aria-valuenow', Math.round(a)); n.setAttribute('aria-valuetext', s); }
function image() { if (!OUV) return; requestAnimationFrame(image); if (sale.fond) { sale.fond = false; peintFond(); } if (sale.papier) { sale.papier = false; peintPapier(); } if (sale.outils) { sale.outils = false; peintOutils(); } }
function taillePlanche() {
  const b = el('Table'), c = OUV && W > 1 && P.w > 1 ? [T.vue.x, T.vue.z] : null; W = b.clientWidth; H = b.clientHeight; if (!W || !H) return; dpr = Math.min(2, window.devicePixelRatio || 1); P.x = petit() ? 10 : 46; P.y = petit() ? 50 : 56; P.w = Math.max(40, W - 2 * P.x); P.h = Math.max(40, H - P.y - (petit() ? 10 : 34));
  ['Fond', 'Papier', 'Outils'].forEach(i => { const e = el(i); e.width = Math.round(W * dpr); e.height = Math.round(H * dpr); }); if (c) { T.vue.x = c[0]; T.vue.z = c[1]; ramene(); demandePhoto(); } sale.fond = sale.papier = sale.outils = true;
}

/* ==================== tableau de bord ==================== */
function ecrisEchelle() { const n = MM * 1000 / T.vue.k, s = el('Echelle'), v = String(Math.round(n * 10) / 10); let o = el('EchelleLibre'); if (s.dataset.us !== String(imp())) { s.dataset.us = imp(); s.innerHTML = echelles().map(([e, t]) => '<option value="' + e + '">' + t + '</option>').join(''); o = null; } const juste = echelles().find(([e]) => Math.abs(e / n - 1) < .004); if (juste) { if (o) o.remove(); s.value = String(juste[0]); return; } if (!o) { o = D.createElement('option'); o.id = 'tdEchelleLibre'; s.appendChild(o); } const t = n < 10 ? v : String(Math.round(n)); o.value = t; o.textContent = '1:' + t.replace('.', ','); s.value = t; }
function etats() {
  const on = (i, v) => el(i).setAttribute('aria-pressed', !!v); PLUMES.forEach(([e], i) => { on('Plume' + i, !T.gomme && !T.bloc && !T.poche && e === T.plume); el('Plume' + i).style.setProperty('--encre', T.coul[e] || 'currentColor'); el('Plume' + i).classList.toggle('td-teint', !!T.coul[e]); }); on('Gomme', T.gomme); on('Pocher', T.poche); const fb = T.bloc && (modele(T.bloc) || {}).kind; on('Portes', FAM ? FAM === 'porte' : fb === 'porte'); on('Fenetres', FAM ? FAM === 'fenetre' : fb === 'fenetre'); el('Convertit').setAttribute('aria-expanded', !!CONV); on('Tiret', T.ls === 'dash'); ['45', '60', 'var'].forEach(t => on('Eq' + t, T.eq.type === t)); on('Compas', T.compas.on); on('Aimant', T.aimant); on('Plan', T.plan); el('Aide').setAttribute('aria-expanded', !el('Note').hidden);
  if (API.etatsOutils) API.etatsOutils(on, FAM); el('Bascule').disabled = T.eq.type !== '60'; el('Annule').disabled = !T.n; el('Refait').disabled = !T.r; el('Neuve').disabled = !effacables().length;
}
/* « Tout effacer » ne touche qu'aux traits propres à ce niveau : ceux que BPO montre à tous les étages restent */
function effacables() { const f = avecEtage(annotFloor); return T.items.filter(i => MODE !== 'immeuble' || i.floor === f); }
const clic = (i, f) => el(i).addEventListener('click', () => { f(); sale.outils = true; etats(); garde(); });
function sortCompas() { const c = T.compas, outil = T.outil; if (API.quitte) API.quitte(); if (outil && c.on) return; c.on = !c.on; if (!c.on) return cible(null); if (!dansPapier(toE([c.x, c.z]))) { const m = toM([P.x + P.w * .5, P.y + P.h * .6]).map(arrondi); c.x = m[0]; c.z = m[1]; } const r = c.r * T.vue.k; if (r < 40 || r > P.w * .45) c.r = arrondi(110 / T.vue.k); }
function centre() {
  const b = SRC && SRC.bb || { x0: -5, z0: -3.5, x1: 5, z1: 3.5 }, w = Math.max(.02, b.x1 - b.x0), h = Math.max(.02, b.z1 - b.z0), k = Math.min(P.w / w, P.h / h) * .94, n = (echelles().find(([s]) => MM * 1000 / s <= k) || [10000])[0];
  T.vue.k = MM * 1000 / n; T.vue.x = (b.x0 + b.x1) / 2; T.vue.z = (b.z0 + b.z1) / 2; bougeVue();
}
function rangeOutils() { const a = toM([P.x + P.w * .36, P.y + P.h * .66]).map(arrondi); T.eq.x = a[0]; T.regle.z = a[1]; T.compas.on = false; const c = toM([P.x + P.w * .5, P.y + P.h * .5]).map(arrondi); T.compas.x = c[0]; T.compas.z = c[1]; T.compas.a = 0; ramene(); }
function regleAngle(a, miroir) { if (API.quitte) API.quitte(); if (T.eq.type !== 'var') { T.eq.pas = 0; T.eq.cache = null; } T.eq.type = 'var'; if (miroir != null) T.eq.miroir = miroir; T.eq.ang = borne(Math.round(a), 2, 90); sale.outils = true; etats(); }

/* icônes au trait du Cockpit */
const IC = {
  annule: '<path d="M8 5 3.5 9.5 8 14M4 9.5h10.5a5 5 0 0 1 0 10H9"/>', refait: '<path d="m16 5 4.5 4.5L16 14M20 9.5H9.5a5 5 0 0 0 0 10H15"/>',
  tiret: '<path d="M3 12h4M10 12h4M17 12h4"/>', pocher: '<path d="M3.5 7h17v10h-17zM3.5 12l5-5M5.5 17l10-10M12.5 17l8-8M18 17l2.5-2.5"/>', gomme: '<path d="m8 20-4.3-4.3a1.5 1.5 0 0 1 0-2.1L13 4.3a1.5 1.5 0 0 1 2.1 0l4.6 4.6a1.5 1.5 0 0 1 0 2.1L10.7 20zM8.4 8.9l6.7 6.7M10 20h10"/>',
  eq45: '<path d="M5 20V5l15 15zM8.5 16.5v-3l3 3z"/>', eq60: '<path d="M6.5 21V3l10.5 18zM9.5 18v-4.5l2.6 4.5z"/>', eqvar: '<path d="M4 20h16M4 20 16.5 6M12.5 20a8.5 8.5 0 0 0-2.2-5.9"/>',
  bascule: '<path d="M4 20V9.5L11 20zM12 5a8 8 0 0 1 7.5 7.5M19.5 12.5l-2.8-2M19.5 12.5l2-2.8"/>',
  compas: '<circle cx="12" cy="4.5" r="1.8"/><path d="M11.3 6.2 6 20.5M12.7 6.2 18 20.5M8.3 14.5a8 8 0 0 0 7.4 0"/>', plan: '<path d="M4 4h16v16H4zM4 13h6M10 4v5M14 20v-7h6"/>',
  porte: '<path d="M3 20h3M18 20h3M6 20V8a12 12 0 0 1 12 12"/>', fenetre: '<path d="M2.5 12H5M19 12h2.5M5 8.5h14v7H5zM5 12h14"/>', convertit: '<path d="M3.5 20V9L12 4l8.5 5v11zM9.5 20v-6h5v6"/>',
  aimant: '<path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4M14 8h4"/>', neuve: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9.8 12l4.4 4.4M14.2 12l-4.4 4.4"/>',
  centre: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M12 9.5v5M9.5 12h5"/>', ferme: '<path d="m6 6 12 12M18 6 6 18"/>', vue: '<path d="M4 4h16v16H4zM4 14h16M8 14V8l6 6"/>', aide: '<path d="M9.3 9a2.8 2.8 0 1 1 4 2.6c-.9.5-1.3 1-1.3 2.1M12 17.2v.1"/><circle cx="12" cy="12" r="9"/>'
};
const ico = n => '<svg viewBox="0 0 24 24" aria-hidden="true">' + IC[n] + '</svg>';
const CSS = [
  '#td{--fd:#050506;--pn:#101114;--p2:#1b1d20;--ln:rgba(255,255,255,.14);--tx:#f4f4f1;--dm:#a6a8ab;--am:#ff8a3d;--sur:#1c0d02;grid-column:1/-1;grid-row:2/-1;position:relative;z-index:69;display:flex;flex-direction:column;min-width:0;min-height:0;overflow:hidden;background:var(--fd);color:var(--tx);font:400 13px/1.3 system-ui,sans-serif;outline:0;user-select:none;-webkit-user-select:none}',
  'html.cockpit.ck-studio #td{--fd:#e9e9e5;--pn:#fbfbf9;--p2:#e6e6e1;--ln:rgba(10,12,16,.17);--tx:#111214;--dm:#55585d;--am:#a84808;--sur:#fff}',
  'html.tel #td{position:fixed;left:0;right:0;top:var(--bandeau,0px);bottom:0;z-index:80}',
  '#td[hidden],#td [hidden]{display:none!important}',
  'html.td-ouverte #ckBar .ck-c{visibility:hidden}html.td-ouverte #majBand,html.td-ouverte #bpoPromptBar,html.td-ouverte #telOng,html.td-ouverte #telPoi,html.td-ouverte #ctOeil{display:none!important}@media (max-width:479px){#td #tdHaut #tdVue{display:none}}',
  '#tdTable{flex:1;position:relative;min-height:0;overflow:hidden}#tdTable canvas{position:absolute;inset:0;width:100%;height:100%}#tdOutils{touch-action:none}',
  '#td button,#td select{box-sizing:border-box;margin:0;border:1px solid transparent;border-radius:7px;background:none;color:var(--dm);font:500 12px/1.2 system-ui,sans-serif;letter-spacing:0;text-transform:none;cursor:pointer;box-shadow:none;min-width:0}',
  '#td button:hover:not(:disabled){color:var(--tx);background:var(--p2)}#td button:disabled{opacity:.4;cursor:default}',
  '#td button:focus-visible,#td select:focus-visible,#tdCadran:focus-visible{outline:2px solid var(--am);outline-offset:2px}',
  '#td button svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round;flex:none;display:block}',
  /* en haut de la table */
  '#tdHaut{position:absolute;inset:8px 12px auto;display:flex;align-items:center;gap:8px;pointer-events:none}#tdHaut>*{pointer-events:auto}#tdHaut i{flex:1;pointer-events:none}',
  '#tdHaut h2{margin:0 10px 0 4px;font:500 17px/1.2 Jost,Futura,"Century Gothic",system-ui,sans-serif;color:var(--tx);white-space:nowrap}',
  '#td #tdHaut button,#td #tdHaut select{height:36px;border-color:var(--ln);background:var(--pn);color:var(--tx);font-size:13px}#td #tdHaut button{display:flex;align-items:center;justify-content:center;gap:7px;min-width:36px;padding:0 8px;white-space:nowrap}#td #tdHaut button:hover{background:var(--p2)}#td #tdHaut button svg{width:18px;height:18px}#td #tdHaut select{padding:0 6px;max-width:130px}#td #tdHaut option{background:var(--pn);color:var(--tx)}',
  '#tdHaut label{display:flex;align-items:center;gap:7px;color:var(--dm);font-size:12px}html:not(.cockpit) #tdHaut label,html:not(.cockpit) #tdHaut h2{color:#c9cbce}',
  /* revenir en arrière, en avant : le nom vient de l'infobulle (data-nom), déjà traduite ; « Annuler » seul se traduit par « Abandonner » dans plusieurs langues */
  '#tdPas{display:flex;gap:6px}#td #tdPas button:disabled{opacity:.6;color:var(--dm);background:var(--pn)}#tdPas button::after{content:attr(data-nom)}@media (max-width:1379px){#tdPas button::after{content:none}}@media (max-width:599px){#tdPas{position:absolute;top:46px;inset-inline-end:0}}',
  '#tdMot{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);max-width:calc(100% - 32px);padding:9px 14px;border:1px solid var(--ln);border-radius:8px;background:var(--pn);color:var(--tx);font-size:13px;box-shadow:0 8px 24px rgba(0,0,0,.35)}',
  '#tdCote{position:absolute;display:flex;align-items:baseline;gap:6px;padding:6px 11px;border:1px solid var(--ln);border-radius:8px;background:var(--pn);color:var(--dm);font-size:12px;white-space:nowrap;box-shadow:0 8px 22px rgba(0,0,0,.35)}',
  '#td #tdCoteVal{width:66px;height:28px;margin:0;padding:0;border:0;border-bottom:1px solid var(--ln);border-radius:0;background:none;color:var(--tx);font:500 19px/1 Jost,Futura,"Century Gothic",system-ui,sans-serif;font-variant-numeric:tabular-nums;text-align:end;outline:0;box-shadow:none}#td #tdCoteVal:focus{border-color:var(--am)}',
  '#td .td-us #tdCoteVal{width:118px}',
  '#tdNote{position:absolute;top:54px;inset-inline-end:12px;width:300px;max-width:calc(100% - 24px);max-height:calc(100% - 66px);overflow:auto;box-sizing:border-box;padding:14px 16px 16px;border:1px solid var(--ln);border-radius:9px;background:var(--pn);color:var(--tx);box-shadow:0 12px 32px rgba(0,0,0,.4)}#tdNote h3{margin:0 0 8px;font:500 15px/1.2 Jost,Futura,"Century Gothic",system-ui,sans-serif}#tdNote p{margin:0 0 8px;color:var(--dm);line-height:1.45}#tdNote p:last-of-type{margin-bottom:12px}#td #tdNoteFerme{height:36px;padding:0 16px;border-color:var(--am);background:var(--am);color:var(--sur);font-weight:600}#td #tdNoteFerme:hover{background:var(--am);color:var(--sur);filter:brightness(1.08)}',
  '#td #tdConvertit{border-color:var(--am);background:var(--am);color:var(--sur);font-weight:600}#td #tdHaut #tdConvertit:hover{background:var(--am);color:var(--sur);filter:brightness(1.08)}#td #tdHaut #tdConvertit{border-color:var(--am);background:var(--am);color:var(--sur)}',
  '#tdConv{position:absolute;top:54px;inset-inline-end:12px;width:300px;max-width:calc(100% - 24px);max-height:calc(100% - 66px);overflow:auto;box-sizing:border-box;padding:14px 16px 16px;border:1px solid var(--ln);border-radius:9px;background:var(--pn);color:var(--tx);box-shadow:0 12px 32px rgba(0,0,0,.4)}#tdConv h3{margin:0 0 12px;font:500 15px/1.2 Jost,Futura,"Century Gothic",system-ui,sans-serif}#tdConv p{margin:0 0 12px;color:var(--dm);line-height:1.45}',
  '#tdConvQuoi{display:grid;grid-template-columns:1fr 1fr;gap:3px;margin-bottom:12px;padding:3px;border-radius:9px;background:var(--p2)}#td #tdConvQuoi button{height:34px;font-size:13px}#td #tdConvQuoi button[aria-pressed="true"]{background:var(--pn);border-color:var(--am);color:var(--tx)}',
  '#tdConv label{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;color:var(--dm)}#td #tdConv select{height:32px;padding:0 6px;border-color:var(--ln);background:var(--pn);color:var(--tx);font-size:13px}#tdConv option{background:var(--pn);color:var(--tx)}#tdConvListe{display:grid;grid-template-columns:1fr auto;gap:7px 12px;margin:0 0 14px}#tdConvListe dt{color:var(--dm)}#tdConvListe dd{margin:0;font-variant-numeric:tabular-nums;text-align:end}',
  '.td-bas{display:flex;gap:8px}#td .td-bas button{height:38px;padding:0 14px;border-color:var(--ln);color:var(--tx);font-size:13px}#td #tdConvVa{flex:1;border-color:var(--am);background:var(--am);color:var(--sur);font-weight:600}#td #tdConvVa:disabled{border-color:var(--ln);background:var(--p2);color:var(--dm);opacity:1}#td #tdConvVa:hover:not(:disabled){background:var(--am);color:var(--sur);filter:brightness(1.08)}',
  '#tdBlocs{position:absolute;bottom:10px;max-width:calc(100% - 16px);box-sizing:border-box;padding:12px 12px 10px;border:1px solid var(--ln);border-radius:9px;background:var(--pn);box-shadow:0 -6px 28px rgba(0,0,0,.35)}#tdBlocs p{margin:0 4px 10px;max-width:460px;color:var(--dm);font-size:12px}#tdBlocs div{display:flex;gap:6px;overflow-x:auto}#td #tdBlocs button{flex:none;display:flex;flex-direction:column;align-items:center;gap:4px;width:112px;padding:8px 6px;border-color:var(--ln);color:var(--tx);white-space:normal}#td #tdBlocs svg{width:86px;height:62px;stroke-width:1.4}#tdBlocs small{color:var(--dm);font-size:12px;font-variant-numeric:tabular-nums}#tdBlocs span{min-height:2.4em;display:flex;align-items:center;text-align:center}#td #tdBlocs button[aria-pressed="true"]{border-color:var(--am);background:var(--p2)}#td #tdBlocs div [data-f]{flex:1 0 112px}#td #tdBlocs [data-f] span{min-height:0}#td #tdBlocs .td-tous{width:100%;height:38px;margin-top:8px;justify-content:center;font-size:13px}',
  '#tdAvis{position:fixed;left:50%;bottom:120px;transform:translateX(-50%);z-index:9000;box-sizing:border-box;max-width:min(520px,calc(100vw - 32px));padding:11px 16px;border:1px solid var(--ln,rgba(255,255,255,.14));border-radius:9px;background:var(--pn,#101114);color:var(--tx,#f4f4f1);font:400 14px/1.4 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.4)}#tdAvis[hidden]{display:none}',
  /* tableau de bord */
  '#tdBord{flex:none;position:relative;height:84px;box-sizing:border-box;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;padding:0 12px;border-top:1px solid var(--ln);background:var(--pn)}',
  '.td-g{display:flex;align-items:center;gap:2px;min-width:0}.td-g:last-child{justify-content:flex-end}.td-g>s{flex:none;width:1px;height:40px;margin:0 6px;background:var(--ln)}',
  '#td .td-g button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-width:52px;height:64px;padding:0 5px;white-space:nowrap}#td .td-g button.td-p{min-width:40px;padding:0 2px;gap:5px;font-variant-numeric:tabular-nums}#td .td-g button.td-p svg{width:16px;height:32px;stroke:none}',
  '#td .td-g button[aria-pressed="true"]{color:var(--tx);background:var(--p2);border-color:var(--am)}',
  '#tdCadran{width:92px;height:92px;margin:-26px 14px 0;border-radius:50%;cursor:grab;touch-action:none;box-shadow:0 0 0 4px var(--pn),0 0 0 5px var(--ln),0 -4px 18px rgba(0,0,0,.3)}#tdCadran:active{cursor:grabbing}#tdCadran svg{display:block;width:92px;height:92px}#tdCadran text{font:500 17px Jost,Futura,"Century Gothic",system-ui,sans-serif;font-variant-numeric:tabular-nums}',
  '@media (max-width:1240px){#td .td-m{display:none}}@media (max-width:980px){#tdHaut h2{display:none}}',
  '@media (max-width:1379px){#tdBord{height:auto;grid-template-columns:auto auto;justify-content:center;gap:0 6px;padding:5px 12px}#tdBord .td-g{grid-column:2;grid-row:1;justify-content:flex-start}#tdBord .td-g:last-child{grid-row:2}#tdCadran{grid-column:1;grid-row:1/3;margin:0 14px 0 4px}#td .td-g button{height:56px;gap:4px}}',
  '@media (max-width:759px),(max-height:520px){#tdBord{display:flex;justify-content:flex-start;height:66px;gap:0;padding:0 6px calc(env(safe-area-inset-bottom)/2);overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none}#tdBord .td-g,#tdBord .td-g>*{flex:none}#tdCadran{display:none}#tdHaut{inset:7px 8px auto;gap:6px}#tdHaut h2,#tdHaut .td-l,#tdMoins,#tdPlus{display:none!important}#td #tdHaut button{min-width:40px;height:38px}#td #tdHaut select{height:38px;font-size:16px;max-width:104px}#td #tdCoteVal{font-size:18px}}'
].join('\n');
let BOITE = null, PAS = null;   /* PAS : les pas annulables à la fermeture, rendus si rien n'a changé depuis */
const CYCLE = 'Clics successifs : cacher, montrer, changer de côté';
function construit() {
  const st = D.createElement('style'); st.id = 'tdStyle'; st.textContent = CSS; D.head.appendChild(st);
  const b = BOITE = D.createElement('section'); b.id = 'td'; b.tabIndex = -1; b.hidden = true; b.setAttribute('aria-labelledby', 'tdTitre');
  const B = (i, ic, t, x, c) => '<button type="button" id="td' + i + '"' + (c ? ' class="' + c + '"' : '') + (x ? ' title="' + x + '"' : '') + '>' + ico(ic) + (t ? '<span>' + t + '</span>' : '') + '</button>';
  let tk = ''; for (let a = 0; a < 360; a += 15) { const L = a % 45 ? 5 : 9; tk += '<path d="M' + (42 - L) + ' 0H42" transform="rotate(' + a + ')"' + (a % 45 ? ' opacity=".55"' : '') + '/>'; }
  b.innerHTML = '<div id="tdTable"><canvas id="tdFond"></canvas><canvas id="tdPapier"></canvas><canvas id="tdOutils"></canvas>'
    + '<div id="tdHaut"><h2 id="tdTitre">Table à dessin</h2><label id="tdNiv"><span class="td-l">Niveau</span><select id="tdNiveau" title="Niveau"></select></label><label><span class="td-l">Échelle</span><select id="tdEchelle" title="Échelle"></select></label><button type="button" id="tdMoins" title="Réduire">−</button><button type="button" id="tdPlus" title="Agrandir">+</button>' + B('Centre', 'centre', '', 'Recentrer')
    + '<button type="button" id="tdVue" title="Voir dans la vue en plan">' + ico('vue') + '<span class="td-l td-m">Voir dans la vue en plan</span></button>' + '<i></i><div id="tdPas">' + B('Annule', 'annule', '', 'Annuler (Ctrl+Z)') + B('Refait', 'refait', '', 'Rétablir (Ctrl+Y)') + '</div><button type="button" id="tdConvertit" title="Convertir en éléments BPO">' + ico('convertit') + '<span class="td-l">Convertir en éléments BPO</span></button>' + (API.haut ? API.haut(ico) : '') + B('Aide', 'aide', '', 'Prise en main') + '<button type="button" id="tdFerme" title="Fermer">' + ico('ferme') + '<span class="td-l">Fermer</span></button></div>'
    + '<div id="tdNote" hidden><h3>Prise en main</h3><p>Longez un bord de la règle ou de l’équerre pour tracer droit. Ailleurs, le trait est à main levée.</p><p>Saisissez la règle, l’équerre ou le compas par son corps pour le déplacer. Le bouton orange de l’équerre réglable change son angle, celui du compas le fait tourner.</p><p>Tirez le point orange au sommet de l’équerre pour l’agrandir. Son bouton la cache, la remontre, puis la change de côté.</p><p>Pour une cote exacte, tapez la valeur juste après le trait.</p><p>Molette ou deux doigts : agrandir et déplacer la feuille.</p><p>Portes et fenêtres se posent sur les traits. « Convertir » fait ensuite des murs, des cloisons et des menuiseries.</p><p>« Pocher » remplit une zone fermée. Un mur poché se convertit en mur de la même épaisseur.</p><p>Vos traits sont aussi dans la vue en plan, avec les annotations.</p>' + (API.note || '') + '<button type="button" id="tdNoteFerme">Compris</button></div>'
    + '<div id="tdConv" hidden><h3>Convertir en éléments BPO</h3><div id="tdConvQuoi"><button type="button" id="tdConvNeuf">Nouvelle maison</button><button type="button" id="tdConvAjout">Bâtiment ouvert</button></div><label id="tdConvTri"><span>Traits à convertir</span><select id="tdConvLw"></select></label><dl id="tdConvListe"></dl><p id="tdConvMot"></p><div class="td-bas"><button type="button" id="tdConvVa"></button><button type="button" id="tdConvFerme">Fermer</button></div></div><div id="tdBlocs" hidden></div>' + (API.boites || '')
    + '<div id="tdCote" hidden><input id="tdCoteVal" inputmode="decimal" autocomplete="off" title="Valeur exacte"><span id="tdCoteU"></span><span id="tdCoteX"></span></div><div id="tdMot" role="status" hidden></div></div>'
    + '<div id="tdBord"><div class="td-g">'
    + PLUMES.map(([e, c], i) => '<button type="button" id="tdPlume' + i + '" class="td-p" title="' + (API.tiroirs ? 'Clic : l’épaisseur, en millimètres. Appui long : la couleur.' : 'Épaisseur du trait, en millimètres') + '"><svg viewBox="0 0 16 32" aria-hidden="true"><rect class="td-corps" x="4" y="0" width="8" height="17" rx="2" fill="currentColor" opacity=".55"/><rect x="3" y="17" width="10" height="5" fill="' + c + '" stroke="rgba(128,132,138,.7)" stroke-width=".7"/><path d="M4 22h8l-2.5 5h-3z" fill="currentColor" opacity=".8"/><rect x="' + (8 - .6 - e) + '" y="27" width="' + (1.2 + e * 2) + '" height="5" fill="currentColor" class="td-mine"/></svg><span>' + nombre(e) + '</span></button>').join('') + '<s></s>' + B('Tiret', 'tiret', 'Tireté') + B('Gomme', 'gomme', 'Gomme') + '<s></s>' + (API.boutons ? API.boutons(ico) + '<s></s>' : '') + B('Pocher', 'pocher', 'Pocher', 'Remplir une zone fermée') + B('Portes', 'porte', 'Portes', 'Poser une porte') + B('Fenetres', 'fenetre', 'Fenêtres', 'Poser une fenêtre') + '</div>'
    + '<div id="tdCadran" role="slider" tabindex="0" title="Angle de l’équerre réglable" aria-valuemin="2" aria-valuemax="90"><svg viewBox="-46 -46 92 92" aria-hidden="true"><circle r="46" fill="#17181a"/><circle r="43" fill="#0a0b0c"/><g stroke="#d5d6d3" stroke-width="1.4">' + tk + '</g><g id="tdAig" stroke="#ff8a3d" stroke-width="3" stroke-linecap="round"><path d="M-40 0H40"/></g><circle r="21" fill="#0a0b0c"/><text id="tdDeg" y="6" x="2" text-anchor="middle" fill="#f4f4f1"></text></svg></div>'
    + '<div class="td-g">' + B('Eq45', 'eq45', '45°', CYCLE) + B('Eq60', 'eq60', '30/60°', CYCLE) + B('Eqvar', 'eqvar', 'Réglable', CYCLE) + B('Bascule', 'bascule', 'Basculer') + '<s></s>' + B('Compas', 'compas', 'Compas') + '<s></s>' + B('Plan', 'plan', 'Plan', 'Montrer le plan de l’objet sous la feuille') + B('Aimant', 'aimant', 'Aimant', 'Accrocher aux bouts et aux croisements') + B('Neuve', 'neuve', 'Effacer', 'Effacer tous les traits de ce niveau') + '</div></div>';
  D.getElementById('app').appendChild(b);
  /* les icônes gardent leur dessin quelle que soit la langue ; le clic d'un bouton ne lui prend pas le clavier */
  b.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
  /* un clic prend le stylo ; un appui long, le clic droit, ou un clic sur le stylo déjà en main ouvre ses couleurs. Un outil au point garde la main */
  PLUMES.forEach(([e], i) => {
    const b = el('Plume' + i); let t = 0, long = false; const prend = () => { T.plume = e; T.gomme = T.poche = false; T.bloc = null; if (API.reteint) API.reteint(); }, teinte = () => { prend(); if (API.tiroirs && !(FAM === 'encre')) blocs('encre'); etats(); garde(); };
    b.addEventListener('pointerdown', v => { long = false; clearTimeout(t); if (!v.button) t = setTimeout(() => { long = true; if (FAM === 'encre') blocs(null); teinte(); }, 420); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(n => b.addEventListener(n, () => clearTimeout(t)));
    b.addEventListener('contextmenu', v => { v.preventDefault(); clearTimeout(t); if (!long) { long = v.pointerType === 'touch'; teinte(); } });
    b.addEventListener('click', () => { clearTimeout(t); if (long) { long = false; return; } const deja = b.getAttribute('aria-pressed') === 'true', ouv = FAM === 'encre'; prend(); if (deja && !ouv && API.tiroirs) blocs('encre'); else blocs(null); sale.outils = true; etats(); garde(); });
  });
  clic('Gomme', () => { if (API.quitte) API.quitte(); T.gomme = !T.gomme; T.poche = false; T.bloc = null; blocs(null); }); clic('Tiret', () => { T.ls = T.ls === 'dash' ? 'plain' : 'dash'; T.gomme = T.poche = false; T.bloc = null; if (API.reteint) API.reteint(); blocs(null); });
  clic('Portes', () => blocs('porte')); clic('Fenetres', () => blocs('fenetre')); clic('Pocher', () => { if (API.quitte) API.quitte(); if (CONV) convertit(false); T.poche = true; T.gomme = false; T.bloc = null; blocs('poche'); });
  el('Blocs').addEventListener('click', e => { const c = e.target.closest('button'); if (!c) return; if (API.tiroirs && API.tiroirs[FAM]) return API.tiroirs[FAM].clic(c); if (API.quitte) API.quitte(); if (c.dataset.f != null) { if (c.dataset.f) T.motif = c.dataset.f; else pocheMurs(); garde(); } else { T.bloc = c.dataset.m; T.poche = false; } T.gomme = false; blocs(null); BOITE.focus({ preventScroll: true }); });
  clic('Convertit', () => convertit(!CONV)); clic('ConvFerme', () => convertit(false)); clic('ConvNeuf', () => { CONV.neuf = true; analyse(); }); clic('ConvAjout', () => { CONV.neuf = false; analyse(); }); el('ConvLw').addEventListener('change', analyse); el('ConvVa').addEventListener('click', construis);
  ['45', '60', 'var'].forEach(t => clic('Eq' + t, () => cycleEq(t))); clic('Bascule', () => { if (API.quitte) API.quitte(); T.eq.couche = !T.eq.couche; });
  clic('Compas', sortCompas); clic('Aimant', () => { T.aimant = !T.aimant; }); clic('Plan', () => { T.plan = !T.plan; change(); if (T.plan) demandePhoto(0); });
  ['Annule', 'Refait'].forEach(i => { const e = el(i), nom = () => { const t = e.title.replace(/\s*[(（].*$/, ''); if (t && e.dataset.nom !== t) e.dataset.nom = t; }; nom(); if (window.MutationObserver) new MutationObserver(nom).observe(e, { attributes: true, attributeFilter: ['title'] }); });
  clic('Annule', () => revient(-1)); clic('Refait', () => revient(1)); clic('Neuve', () => { const a = JSON.stringify(T.items), X = effacables(); T.items = T.items.filter(i => X.indexOf(i) < 0); cible(null); valide(a); dit(fr('Traits effacés. « Annuler » les rétablit.')); });
  clic('Centre', centre); clic('Plus', () => echelle(T.vue.k * 1.25, [P.x + P.w / 2, P.y + P.h / 2])); clic('Moins', () => echelle(T.vue.k / 1.25, [P.x + P.w / 2, P.y + P.h / 2]));
  el('Echelle').addEventListener('change', e => { echelle(MM * 1000 / parseFloat(e.target.value), [P.x + P.w / 2, P.y + P.h / 2]); });
  el('Niveau').addEventListener('change', e => { T.etage = +e.target.value; T.n = T.r = 0; cible(null); lis(); source(); demandePhoto(0); etats(); if (API.surOuvre) API.surOuvre(); });
  clic('Aide', () => { const v = el('Note').hidden; if (CONV) convertit(false); el('Note').hidden = !v; }); clic('NoteFerme', () => { el('Note').hidden = true; });
  el('Ferme').addEventListener('click', ferme); el('Vue').addEventListener('click', versPlan);
  const o = el('Outils'); o.addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });   /* sinon Chrome prend un trait vif pour un défilement lancé, et avale l'appui suivant */
  o.addEventListener('pointerdown', appuie); o.addEventListener('pointermove', bouge); o.addEventListener('pointerup', e => lache(e)); o.addEventListener('pointercancel', e => lache(e, true)); o.addEventListener('pointerleave', () => { LIBRE = null; sale.outils = true; }); o.addEventListener('contextmenu', e => e.preventDefault());
  o.addEventListener('dblclick', e => { const s = sous(lePoint(e), 1); if (s.q === 'equerre') { T.eq.miroir = !T.eq.miroir; sale.outils = true; garde(); } });
  o.addEventListener('wheel', e => { e.preventDefault(); if (G.size) return; echelle(T.vue.k * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0014)), lePoint(e)); LIBRE = { p: lePoint(e), s: sous(lePoint(e), 1) }; }, { passive: false });
  el('CoteVal').addEventListener('input', tape); if (API.branche) API.branche();
  /* le cadran se tourne : l'équerre réglable suit la main */
  const c = el('Cadran'); let tourne = false; const suit = e => { const r = c.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; if (Math.hypot(x, y) < 8) return; const a = mod(-Math.atan2(y, x) * DEG, 180); regleAngle(a > 90 ? 180 - a : a, a <= 90); };
  c.addEventListener('pointerdown', e => { if (e.button) return; tourne = true; try { c.setPointerCapture(e.pointerId); } catch (x) { } suit(e); }); c.addEventListener('pointermove', e => { if (tourne) suit(e); }); ['pointerup', 'pointercancel'].forEach(n => c.addEventListener(n, () => { if (tourne) { tourne = false; garde(); } }));
  if (window.ResizeObserver) new ResizeObserver(() => { if (OUV) taillePlanche(); }).observe(el('Table')); else window.addEventListener('resize', () => { if (OUV) taillePlanche(); });
  /* changer de vue par la barre du haut referme la table ; le thème repeint la planche */
  D.addEventListener('click', e => { if (OUV && e.target.closest && e.target.closest('#pt-params,#pt-scene,#pt-mep,#ckObjet,#ckScene,#ckMep')) ferme(); }, true);
  if (window.MutationObserver) new MutationObserver(() => { if (OUV) sale.fond = true; }).observe(R, { attributes: true, attributeFilter: ['class'] });
  try { const s = JSON.parse(localStorage.getItem(CLE)); if (s) { if (PLUMES.some(p => p[0] === s.plume)) T.plume = s.plume; if (/^(dash|double|zigzag|wavy|cloud)$/.test(s.ls)) T.ls = s.ls; if (s.coul) PLUMES.forEach(([p]) => { if (/^#[0-9a-f]{6}$/i.test(s.coul[p])) T.coul[p] = s.coul[p]; }); if (MOTIFS[s.motif]) T.motif = s.motif; T.aimant = s.aimant !== false; T.plan = s.plan !== false; if (s.eq) Object.assign(T.eq, { type: /^(45|60|var)$/.test(s.eq.type) ? s.eq.type : null, miroir: !!s.eq.miroir, couche: !!s.eq.couche, ang: borne(+s.eq.ang || 37, 2, 90), k: borne(+s.eq.k || 1, .3, 5) }); el('Note').hidden = s.note !== true; } else el('Note').hidden = false; } catch (e) { }
}

/* ==================== clavier : table ouverte, il est à elle ; ni les outils ni la sélection de la scène ne le reçoivent ==================== */
function touche(e) {
  if (!OUV || R.classList.contains('ck-pal')) return; const n = e.target, ici = n === D.body || n === R || BOITE.contains(n), saisie = n && (/^(INPUT|SELECT|TEXTAREA)$/.test(n.tagName) || n.isContentEditable), c = e.ctrlKey || e.metaKey, z = (e.key || '').toLowerCase();
  if (!ici) return;
  if (n.id === 'tdCoteVal') { e.stopImmediatePropagation(); if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); const c = CIBLE; cible(null); if (c && c.valide) { if (e.key === 'Enter') c.valide(); else API.outil.lache(); } } return; }
  if (saisie) { e.stopImmediatePropagation(); if (API.saisie) API.saisie(e, n); return; }
  if (c && z === 's') return; e.stopImmediatePropagation(); if (T.outil && API.outil.touche(e, z, c)) { e.preventDefault(); sale.papier = sale.outils = true; return; }
  if (c && z === 'z') { e.preventDefault(); revient(e.shiftKey ? 1 : -1); } else if (c && z === 'y') { e.preventDefault(); revient(1); } else if (c) return;
  else if (e.key === 'Escape') { e.preventDefault(); if (G.size) { G.forEach(g => g.annule()); G.clear(); cible(null); sale.outils = true; } else if (CIBLE) cible(null); else if (FAM) blocs(null); else if (T.outil) { API.quitte(); etats(); } else if (T.bloc || T.poche) { T.bloc = null; T.poche = false; etats(); sale.outils = true; } else if (CONV) convertit(false); else if (!el('Note').hidden) { el('Note').hidden = true; etats(); garde(); } else ferme(); }
  else if (/^Arrow/.test(e.key)) {
    e.preventDefault(); const f = e.shiftKey ? 10 : 1;
    if (n.id === 'tdCadran') { regleAngle(T.eq.ang + (/Up|Right/.test(e.key) ? 1 : -1) * (f > 1 ? 15 : 1)); garde(); return; }
    const s = pas() * f; if (e.key === 'ArrowUp') T.regle.z -= s; if (e.key === 'ArrowDown') T.regle.z += s; if (e.key === 'ArrowLeft') T.eq.x -= s; if (e.key === 'ArrowRight') T.eq.x += s; ramene(); sale.outils = true;
  }
  else if (e.key === ' ' && n.tagName !== 'BUTTON') { e.preventDefault(); espace = true; curseur(); sale.outils = true; }
  else if (/^[0-9.,]$/.test(e.key) && CIBLE) { e.preventDefault(); const v = el('CoteVal'); v.focus(); v.value = e.key; tape(); }
}
window.addEventListener('keydown', touche, true);
window.addEventListener('keyup', e => { if (OUV && e.key === ' ' && espace) { espace = false; curseur(); sale.outils = true; } }, true);

/* ==================== ouvrir, fermer ==================== */
function niveaux() {
  const im = MODE === 'immeuble' && typeof planStoreyList === 'function', L = im ? planStoreyList() : []; T.etage = im && PLAN_STOREY != null && L.indexOf(PLAN_STOREY) >= 0 ? PLAN_STOREY : 0; el('Niv').hidden = L.length < 2;
  el('Niveau').innerHTML = L.map(i => '<option value="' + i + '">' + planLabel(i) + '</option>').join(''); el('Niveau').value = String(T.etage);
}
function ouvre() {
  if (OUV || !D.getElementById('app')) return; if (!BOITE) construit();
  try { if (MEP_MODE) setMEP(false); } catch (e) { }
  if (_annPrev === null) _annPrev = JSON.stringify(ANNOT.items);          /* l'historique de BPO ne connaît pas l'état d'avant la première annotation : sans lui, le premier trait ne s'annulerait pas */
  OUV = true; BOITE.hidden = false; R.classList.add('td-ouverte'); G.clear(); LIBRE = null; espace = false; T.gomme = T.poche = false; T.bloc = null; if (API.quitte) API.quitte(); T.n = T.r = 0; W = 1; CONV = null; el('Conv').hidden = true; if (D.getElementById('tdAvis')) D.getElementById('tdAvis').hidden = true; FAM = null; el('Blocs').hidden = true; cible(null); dit('');
  el('Vue').hidden = MODE === 'quadripod'; niveaux(); if (PAS && PAS.etage === T.etage && PAS.items === JSON.stringify(ANNOT.items)) { T.n = PAS.n; T.r = PAS.r; } taillePlanche(); lis(); source(); centre(); rangeOutils(); ecrisEchelle(); etats(); demandePhoto(30); image(); if (API.surOuvre) API.surOuvre(); BOITE.focus({ preventScroll: true });
}
function ferme() {
  if (!OUV) return; G.forEach(g => g.annule()); G.clear(); if (API.quitte) API.quitte(); cible(null); garde(); PAS = { n: T.n, r: T.r, etage: T.etage, items: JSON.stringify(ANNOT.items) }; OUV = false; CONV = null; clearTimeout(tPhoto); clearTimeout(tConv); BOITE.hidden = true; R.classList.remove('td-ouverte'); SRC = FOTO = null; mTous = mPts = null;
  try { DIRTY = true; annotBar(); if (WGL.gActive || WGL.txActive) WGL.render(); } catch (e) { }
}
/* la vue en plan de BPO, au niveau qu'on vient de dessiner */
function versPlan() { const n = T.etage; ferme(); try { if (MODE === 'immeuble') PLAN_STOREY = n; LAYOUT = 'single'; SINGLEVIEW = 'top'; DIRTY = true; updateViewOverlay(); annotBar(); } catch (e) { } }
/* dans la palette d'annotation de la vue en plan (annotBar) */
function bouton(bar) { const b = D.createElement('button'); b.id = 'annotTable'; b.textContent = 'Table à dessin'; b.title = 'Dessiner à la règle, à l’équerre et au compas'; b.style.cssText = 'font-size:12px;padding:4px 8px;border-radius:5px;border:1px solid #3a4653;cursor:pointer;background:#232a34;color:#cdd6e0;white-space:nowrap;'; b.onclick = ouvre; bar.appendChild(b); }

Object.assign(API, { ouvre, ferme, bouton, modeles, ouverte: () => OUV, ENCRE, _: { T, P, G, situe, pose, symbole, murSous, construis, get conv() { return CONV; }, prims, enItem, arcDe, surArc, debut, fin, longueur, distance, simple, traits, points, accroche, arrondi, pas, angleBord, dansPapier, style, encreDe, copie, ajoute, valide, amende, change, cible, dit, trace, traceBPO, anneau, clic, blocs, etats, garde, sale, surTexte, gBloc, blocSous, referme, simplifie, bougeVue, echelle, enClair, litLongueur, piedsPouces, imp, echelles, taille, cycleEq, zones, get fam() { return FAM; }, get cibleEnCours() { return CIBLE; }, get libre() { return LIBRE; }, convertit, el, toE, toM, geoEq, geoCompas, yRegle, sous, centre, photo, get source() { return SRC; }, get photoPrise() { return FOTO; } } });
})();
