/* ============================================================================
   BPO — chemin de fer (02/01/2027, demande AL : « un outil chemin de fer, avec
   des rails, des trains, un quai de gare, une gare » ; « ils doivent rouler »)
   ----------------------------------------------------------------------------
   Un seul configurateur, mode « cheminfer », deux objets :
     VOIE   un tracé (droit, arc, boucle ovale, points libres) qui porte une ou
            plusieurs voies, sur ballast ou sur dalle, avec caténaires, heurtoirs,
            quais, mobilier de quai et bâtiment de gare.
     TRAIN  une rame (régional, grande vitesse, tramway, fret, locomotive).
   EN SCÈNE, un train roule sur une voie : il devient une voiture par objet
   (quoi : 'voiture'), chacune suit la voie, si bien que la rame se plie dans les
   courbes. Seul inst.anim.rail est enregistré : { id, k, d, v, arret, sens }.
   Le mouvement ne passe jamais par les réglages : scnModel() rend la place du
   moment, fonction de la seule horloge d'animation (bpo-humains-anim.js) —
   « Animer », « Pause », « Revenir au départ » et le film pilotent les trains,
   et un film refait donne les mêmes images.
   Repères du métier : voie normale 1,435 m, métrique 1 m ; entraxe de deux voies
   3,60 m ; traverses tous les 60 cm ; bord de quai à 1,62 m de l'axe, 55 cm
   au-dessus du rail ; fil de contact à 5,60 m.
   Cotes des réglages en centimètres, calcul en mètres.
   ============================================================================ */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_rail) return;
const TAU = Math.PI*2, PI = Math.PI, RAD = PI/180, cos = Math.cos, sin = Math.sin, min = Math.min, max = Math.max, hyp = Math.hypot, abs = Math.abs, rond = Math.round;
const lim = (v, a, b) => max(a, min(b, v)), num = (v, d) => { v = +v; return isFinite(v) ? v : d; };

/* ---- matières : couleur, texture, poli, métal, échelle de la texture ---- */
const M = {
  phare: { c: [250, 246, 226], ro: .2 }, ballast: { c: [126, 120, 114], t: 'galet', k: 4 }, bois: { c: [88, 68, 52], t: 'bois_vieilli' }, beton: { c: [178, 176, 170], t: 'beton_lisse' },
  rail: { c: [116, 106, 98], ro: .38, me: .85 }, dalle: { c: [168, 168, 163], t: 'beton_lisse' }, gazon: { c: [92, 128, 62], t: 'gazon' }, paves: { c: [150, 148, 146], t: 'pbr_granit_dalles' },
  enrobe: { c: [66, 68, 72], t: 'pbr_enrobe_noir' }, nez: { c: [222, 220, 212], ro: .8 }, eveil: { c: [240, 238, 228], ro: .7 }, acier: { c: [120, 126, 132], ro: .45, me: .7 }, sombre: { c: [44, 46, 50], ro: .6 },
  verre: { c: [36, 50, 62], ro: .08 }, rouge: { c: [196, 44, 40], ro: .5 }, blanc: { c: [240, 240, 236], ro: .5 }, enduit: { c: [228, 216, 192], ro: .9 }, ardoise: { c: [84, 90, 98], t: 'ardoise' },
  chene: { c: [176, 140, 96], t: 'chene_clair' }, lampe: { c: [246, 240, 214], ro: .3 }, roue: { c: [74, 74, 78], ro: .4, me: .8 }, toit: { c: [150, 154, 158], ro: .6 }, pilier: { c: [50, 54, 60], ro: .3 }, pierre: { c: [196, 186, 168], ro: .9 }
};
const LIV = { bleu: ['Bleu', [28, 88, 160]], rouge: ['Rouge', [186, 40, 44]], vert: ['Vert', [30, 120, 84]], jaune: ['Jaune', [232, 186, 40]], orange: ['Orange', [226, 110, 36]], gris: ['Gris', [168, 172, 178]], blanc: ['Blanc', [238, 238, 234]], noir: ['Noir', [40, 42, 46]] };
const WAG = [[150, 70, 50], [60, 90, 120], [180, 150, 60], [90, 104, 92], [170, 60, 50], [72, 72, 80]];

/* ---- réglages ---- */
const BASE = { quoi: 'voie',
  trace: 'droit', long: 30000, rayon: 15000, angle: 90, pts: '0,0 12000,0 24000,6000', boucle: 0,
  voies: 2, entre: 360, ecart: 'normal', pose: 'ballast', trav: 'beton', revet: 'beton', cat: 1, butoir: 1,
  quai: 'deux', quaiL: 12000, quaiLar: 400, quaiH: 55, quaiPos: 50, abri: 1, mob: 1,
  gare: 'village', gareL: 2800,
  rame: 'regional', voit: 4, liv: 'bleu', rang: 0 };
const MODELES = [
  ['village', 'Gare de village', { trace: 'droit', long: 30000, voies: 2, ecart: 'normal', pose: 'ballast', trav: 'beton', cat: 1, quai: 'deux', quaiL: 12000, quaiLar: 400, quaiH: 55, abri: 1, mob: 1, gare: 'village', gareL: 2800 }],
  ['halte', 'Halte de campagne', { trace: 'droit', long: 20000, voies: 1, ecart: 'normal', pose: 'ballast', trav: 'bois', cat: 0, quai: 'g', quaiL: 8000, quaiLar: 300, quaiH: 55, abri: 1, mob: 1, gare: 'halte', gareL: 1200 }],
  ['halle', 'Grande gare', { trace: 'droit', long: 40000, voies: 4, ecart: 'normal', pose: 'ballast', trav: 'beton', cat: 1, quai: 'deux', quaiL: 22000, quaiLar: 600, quaiH: 55, abri: 0, mob: 1, gare: 'halle', gareL: 8000 }],
  ['tram', 'Ligne de tramway', { trace: 'droit', long: 20000, voies: 2, entre: 320, ecart: 'normal', pose: 'dalle', revet: 'gazon', cat: 1, quai: 'deux', quaiL: 4500, quaiLar: 300, quaiH: 28, abri: 1, mob: 1, gare: 'aucune' }],
  ['ovale', 'Boucle ovale', { trace: 'ovale', long: 16000, rayon: 6000, voies: 1, ecart: 'normal', pose: 'ballast', trav: 'bois', cat: 0, quai: 'g', quaiL: 9000, quaiLar: 350, quaiH: 55, quaiPos: 12, abri: 1, mob: 1, gare: 'halte', gareL: 1200 }],
  ['pleine', 'Pleine voie', { trace: 'droit', long: 50000, voies: 2, ecart: 'normal', pose: 'ballast', trav: 'beton', cat: 1, quai: 'aucun', gare: 'aucune' }]
];
const PO = Object.assign({}, BASE);
function complete(src) { if (!src) return; for (const k in BASE) if (src[k] === undefined) src[k] = BASE[k]; }

/* ============================ TRACÉ ============================ */
/* un arc découpé pour que la corde ne s'écarte jamais de plus de 7 mm du cercle */
function arcP(cx, cz, R, a0, a1, out) { const c = lim(Math.sqrt(.06*R), .4, 6), k = max(2, Math.ceil(abs(a1-a0)*R/c)); for (let j = 0; j <= k; j++) { const t = a0+(a1-a0)*j/k; out.push([cx+R*cos(t), cz+R*sin(t)]); } }
/* angles d'une ligne brisée remplacés par des arcs de rayon r */
function arrondi(P, r, ferme) {
  const n = P.length, out = [];
  for (let i = 0; i < n; i++) {
    const b = P[i]; if (!ferme && (i === 0 || i === n-1)) { out.push(b); continue; }
    const a = P[(i-1+n)%n], c = P[(i+1)%n]; let d1 = [b[0]-a[0], b[1]-a[1]], d2 = [c[0]-b[0], c[1]-b[1]]; const l1 = hyp(d1[0], d1[1]), l2 = hyp(d2[0], d2[1]);
    if (l1 < 1e-6 || l2 < 1e-6) { out.push(b); continue; } d1 = [d1[0]/l1, d1[1]/l1]; d2 = [d2[0]/l2, d2[1]/l2];
    const cr = d1[0]*d2[1]-d1[1]*d2[0], an = Math.acos(lim(d1[0]*d2[0]+d1[1]*d2[1], -1, 1)); if (an < .004 || r <= 0) { out.push(b); continue; }
    let t = r*Math.tan(an/2); const tm = min(l1, l2)*.5; if (t > tm) t = tm; const rr = t/Math.tan(an/2), sg = cr > 0 ? 1 : -1;
    const p1 = [b[0]-d1[0]*t, b[1]-d1[1]*t], cx = p1[0]-d1[1]*sg*rr, cz = p1[1]+d1[0]*sg*rr, a0 = Math.atan2(p1[1]-cz, p1[0]-cx);
    arcP(cx, cz, rr, a0, a0+sg*an, out);
  }
  return out;
}
function axe(P) {
  const T = P.trace, L = max(5, num(P.long, 30000)/100), R = max(6, num(P.rayon, 15000)/100); let pts = [], ferme = false;
  if (T === 'arc') { const A = lim(num(P.angle, 90), 5, 360)*RAD; ferme = A > TAU-.001; arcP(0, R, R, -PI/2, -PI/2+A, pts); if (ferme) pts.pop(); }
  else if (T === 'ovale') { ferme = true; pts.push([-L/2, -R]); arcP(L/2, 0, R, -PI/2, PI/2, pts); arcP(-L/2, 0, R, PI/2, PI*1.5, pts); pts.pop(); }
  else if (T === 'libre') { const Q = String(P.pts || '').trim().split(/[\s;]+/).map(s => s.split(',').map(Number)).filter(q => q.length >= 2 && isFinite(q[0]) && isFinite(q[1])).map(q => [q[0]/100, q[1]/100]).filter((q, i, A) => !i || hyp(q[0]-A[i-1][0], q[1]-A[i-1][1]) > .5);
    if (Q.length < 2) pts = [[0, 0], [L, 0]]; else { ferme = !!+P.boucle && Q.length > 2; pts = arrondi(Q, R, ferme); } }
  else pts = [[0, 0], [L, 0]];
  pts = pts.filter((q, i, A) => !i || hyp(q[0]-A[i-1][0], q[1]-A[i-1][1]) > 1e-4);
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; pts.forEach(q => { x0 = min(x0, q[0]); x1 = max(x1, q[0]); z0 = min(z0, q[1]); z1 = max(z1, q[1]); }); const cx = (x0+x1)/2, cz = (z0+z1)/2;
  return { pts: pts.map(q => [q[0]-cx, q[1]-cz]), ferme };
}
/* abscisse le long du tracé : position, direction, point à l'écart v (à gauche du sens de parcours) ; stations : chaque sommet, et jamais plus de dm entre deux */
function chemin(pts, ferme, dm) {
  if (ferme) pts = pts.concat([pts[0]]); const S = [0]; for (let i = 1; i < pts.length; i++) S[i] = S[i-1]+hyp(pts[i][0]-pts[i-1][0], pts[i][1]-pts[i-1][1]); const L = S[S.length-1] || 1;
  const pos = s => { s = ferme ? ((s%L)+L)%L : lim(s, 0, L); let lo = 0, hi = S.length-1; while (hi-lo > 1) { const m = (lo+hi)>>1; if (S[m] <= s) lo = m; else hi = m; } const k = (s-S[lo])/max(1e-9, S[hi]-S[lo]); return [pts[lo][0]+(pts[hi][0]-pts[lo][0])*k, pts[lo][1]+(pts[hi][1]-pts[lo][1])*k]; };
  const tan = (s, d) => { d = d || .06; const a = pos(ferme ? s-d : max(0, s-d)), b = pos(ferme ? s+d : min(L, s+d)), l = hyp(b[0]-a[0], b[1]-a[1]) || 1; return [(b[0]-a[0])/l, (b[1]-a[1])/l]; };
  const map = (s, v) => { const p = pos(s), t = tan(s); return [p[0]-t[1]*v, p[1]+t[0]*v]; };
  const st = [0]; for (let i = 1; i < S.length; i++) { const k = max(1, Math.ceil((S[i]-S[i-1])/dm)); for (let j = 1; j <= k; j++) { const s = S[i-1]+(S[i]-S[i-1])*j/k; if (s-st[st.length-1] > .02) st.push(s); else if (st.length > 1) st[st.length-1] = s; } }
  return { L, ferme, pos, tan, map, st };
}
/* les stations d'un tronçon [s0, s1] */
const plage = (C, s0, s1) => [s0].concat(C.st.filter(s => s > s0+.05 && s < s1-.05), [s1]);

/* ============================ PLAN : ce qui sera posé, sans rien dessiner ============================ */
const PLANS = [];
function plan(P) {
  let cle; try { cle = JSON.stringify(Object.keys(BASE).map(k => P[k])); } catch (e) { cle = null; }
  if (cle) { const h = PLANS.find(x => x.cle === cle); if (h) return h.pl; }
  const metr = P.ecart === 'metrique', ecart = metr ? 1 : 1.435, dalle = P.pose === 'dalle', n = lim(rond(num(P.voies, 2)), 1, 6), entre = max(metr ? 2.8 : 3.1, num(P.entre, 360)/100);
  const offs = []; for (let j = 0; j < n; j++) offs.push((j-(n-1)/2)*entre);
  const T = axe(P), C = chemin(T.pts, T.ferme, 8), L = C.L, dt = metr ? 1 : 1.3, bord = offs[n-1], hw = bord+dt+(dalle ? .25 : .3), yb = dalle ? .06 : .3, yr = dalle ? .075 : .47, gab = metr ? 1.42 : 1.62;
  const pl = { cle, C, L, n, offs, ecart, dalle, dt, hw, yb, yr, quais: [], gare: null, sq: L/2, zones: [], Sq: 0 };
  const cotes = P.quai === 'g' ? [1] : P.quai === 'd' ? [-1] : P.quai === 'deux' ? [1, -1] : [], ql = min(max(4, num(P.quaiL, 12000)/100), L-(C.ferme ? 0 : 1)), lar = max(1.2, num(P.quaiLar, 400)/100), qh = yr+max(.1, num(P.quaiH, 55)/100);
  pl.sq = lim(L*lim(num(P.quaiPos, 50), 0, 100)/100, ql/2+.5, max(ql/2+.5, L-ql/2-.5));
  cotes.forEach(g => { pl.quais.push({ g, s0: pl.sq-ql/2, s1: pl.sq+ql/2, v0: bord+gab, v1: bord+gab+lar, y: qh }); pl.Sq += ql*lar; });
  if (P.gare && P.gare !== 'aucune') { const g = cotes.length ? cotes[0] : 1, style = P.gare === 'halte' || P.gare === 'halle' ? P.gare : 'village', GL = lim(num(P.gareL, 2800)/100, 6, max(6, L-1)), prof = style === 'village' ? 8 : 6, pres = cotes.indexOf(g) >= 0 ? bord+gab+lar : hw+1.5;
    pl.gare = { g, style, L: GL, prof, v: pres+(style === 'halle' ? 2 : 0)+prof/2, lb: style === 'halle' ? min(GL*.5, 30) : GL }; }
  /* zones sans herbe : une bande par tronçon, sous la voie, les quais et la gare */
  const ext = g => { let e = hw+.6; pl.quais.forEach(q => { if (q.g === g) e = max(e, q.v1+.2); }); return e; };
  for (let i = 0; i+1 < C.st.length; i++) { const s0 = C.st[i], s1 = C.st[i+1], sm = (s0+s1)/2, t = C.tan(sm), dansQ = sm > pl.sq-ql/2-4 && sm < pl.sq+ql/2+4, eg = dansQ ? ext(1) : hw+.6, ed = dansQ ? ext(-1) : hw+.6, p = C.map(sm, (eg-ed)/2); pl.zones.push([p[0], p[1], Math.atan2(t[1], t[0]), (s1-s0)/2+.05, (eg+ed)/2]); }
  if (pl.gare) { const G = pl.gare, p = C.map(pl.sq, G.g*G.v), t = C.tan(pl.sq); pl.zones.push([p[0], p[1], Math.atan2(t[1], t[0]), G.lb/2+1.5, G.prof/2+1.5]); }
  if (cle) { PLANS.push({ cle, pl }); if (PLANS.length > 10) PLANS.shift(); }
  return pl;
}

/* ============================ SOLIDES ============================ */
const ech = t => { try { return texScl(t); } catch (e) { return 1; } };
/* une face ; n : normale voulue (le sens des points est remis d'aplomb) ; uv en mètres ; vn : normales aux sommets, pour les surfaces rondes */
function face(V, n, m, uv, vn) {
  let nx = 0, ny = 0, nz = 0; for (let i = 0; i < V.length; i++) { const a = V[i], b = V[(i+1)%V.length]; nx += a[1]*b[2]-a[2]*b[1]; ny += a[2]*b[0]-a[0]*b[2]; nz += a[0]*b[1]-a[1]*b[0]; }
  const l = hyp(nx, ny, nz); if (l < 1e-10) return; let g = [nx/l, ny/l, nz/l]; if (n && g[0]*n[0]+g[1]*n[1]+g[2]*n[2] < 0) { g = [-g[0], -g[1], -g[2]]; V = V.slice().reverse(); if (uv) uv = uv.slice().reverse(); if (vn) vn = vn.slice().reverse(); }
  const o = { verts: V, n: g, col: m.c, al: 1, mat9: 1, vn: vn || null, tex: m.t || null, ifc: null, hd: 1 };
  if (m.t) { const s = ech(m.t)*(m.k || 1); o.uv = (uv || V.map(p => [p[0], p[2]])).map(q => [q[0]*s, q[1]*s]); }
  if (m.ro != null || !m.t) { o.txm = 1; o.met = m.me || 0; o.rgh = m.ro == null ? .85 : m.ro; }
  FC.push(o);
}
/* pavé droit : centre p = [x, z], lx le long de l'angle an, lz en travers */
function boite(p, an, lx, lz, y0, y1, m, o) {
  const c = cos(an), s = sin(an), hx = lx/2, hz = lz/2, P = (u, w, y) => [p[0]+u*c-w*s, y, p[1]+u*s+w*c], q = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]];
  face(q.map(a => P(a[0], a[1], y1)), [0, 1, 0], (o && o.haut) || m, q);
  if (o && o.bas) face(q.map(a => P(a[0], a[1], y0)), [0, -1, 0], m, q);
  for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i+1)%4], nu = (a[0]+b[0])/2, nw = (a[1]+b[1])/2, l = hyp(b[0]-a[0], b[1]-a[1]);
    face([P(a[0], a[1], y0), P(b[0], b[1], y0), P(b[0], b[1], y1), P(a[0], a[1], y1)], [nu*c-nw*s, 0, nu*s+nw*c], m, [[0, y0], [l, y0], [l, y1], [0, y1]]); }
}
/* tube entre deux points de l'espace */
function tube(a, b, r, n, m, bouts) {
  const d = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], l = hyp(d[0], d[1], d[2]) || 1, w = [d[0]/l, d[1]/l, d[2]/l]; let u = abs(w[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
  let v = [w[1]*u[2]-w[2]*u[1], w[2]*u[0]-w[0]*u[2], w[0]*u[1]-w[1]*u[0]]; const lv = hyp(v[0], v[1], v[2]) || 1; v = v.map(x => x/lv); u = [v[1]*w[2]-v[2]*w[1], v[2]*w[0]-v[0]*w[2], v[0]*w[1]-v[1]*w[0]];
  const D = i => { const t = TAU*i/n, c = cos(t), s = sin(t); return [u[0]*c+v[0]*s, u[1]*c+v[1]*s, u[2]*c+v[2]*s]; }, ad = (p, q) => [p[0]+q[0]*r, p[1]+q[1]*r, p[2]+q[2]*r];
  for (let i = 0; i < n; i++) { const q0 = D(i), q1 = D(i+1); face([ad(a, q0), ad(a, q1), ad(b, q1), ad(b, q0)], D(i+.5), m, null, n > 6 ? [q0, q1, q1, q0] : null); }
  if (bouts) { const A = [], B = []; for (let i = 0; i < n; i++) { A.push(ad(a, D(i))); B.push(ad(b, D(i))); } face(A, [-w[0], -w[1], -w[2]], m); face(B, w, m); }
}
/* une section [v, y] tirée le long du tracé. o : st stations, clos section fermée, bouts bouchée aux deux bouts, mats matière par côté, haut faces tournées vers le ciel, dedans normales vers l'intérieur */
function profil(C, S, m, o) {
  o = o || {}; const st = o.st || C.st, n = S.length, K = o.clos ? n : n-1; let cv = 0, cy = 0; S.forEach(q => { cv += q[0]; cy += q[1]; }); cv /= n; cy /= n;
  const R = st.map(s => ({ p: C.pos(s), t: C.tan(s) })), pt = (r, q) => [r.p[0]-r.t[1]*q[0], q[1], r.p[1]+r.t[0]*q[0]], U = [0]; for (let k = 0; k < n; k++) { const a = S[k], b = S[(k+1)%n]; U.push(U[k]+hyp(b[0]-a[0], b[1]-a[1])); }
  for (let i = 0; i+1 < st.length; i++) { const r0 = R[i], r1 = R[i+1];
    for (let k = 0; k < K; k++) { const a = S[k], b = S[(k+1)%n]; let nv = -(b[1]-a[1]), ny = b[0]-a[0]; if (o.haut) { nv = 0; ny = 1; } else { if (nv*((a[0]+b[0])/2-cv)+ny*((a[1]+b[1])/2-cy) < 0) { nv = -nv; ny = -ny; } if (o.dedans) { nv = -nv; ny = -ny; } }
      face([pt(r0, a), pt(r0, b), pt(r1, b), pt(r1, a)], [-r0.t[1]*nv, ny, r0.t[0]*nv], (o.mats && o.mats[k]) || m, [[st[i], U[k]], [st[i], U[k+1]], [st[i+1], U[k+1]], [st[i+1], U[k]]]); } }
  if (o.bouts) [0, st.length-1].forEach(i => { const r = R[i], sg = i ? 1 : -1; face(S.map(q => pt(r, q)), [r.t[0]*sg, 0, r.t[1]*sg], o.mb || m, S.map(q => [q[0], q[1]])); });
}
/* toit à deux pans, faîtage le long de lx, et ses deux pignons */
function toit2(p, an, lx, lz, y0, h, m, mp) {
  const c = cos(an), s = sin(an), P = (u, w, y) => [p[0]+u*c-w*s, y, p[1]+u*s+w*c], hx = lx/2, hz = lz/2, r = hyp(hz, h);
  [1, -1].forEach(g => face([P(-hx, g*hz, y0), P(hx, g*hz, y0), P(hx, 0, y0+h), P(-hx, 0, y0+h)], [-s*g*h, hz, c*g*h], m, [[0, 0], [lx, 0], [lx, r], [0, r]]));
  [1, -1].forEach(g => face([P(g*hx, -hz, y0), P(g*hx, hz, y0), P(g*hx, 0, y0+h)], [c*g, 0, s*g], mp, [[-hz, y0], [hz, y0], [0, y0+h]]));
}
/* panneau plaqué sur une façade longue : u le long, g le côté (+1 à gauche), hz la demi-profondeur du bâtiment */
function pan(p, an, u, g, hz, w, y0, y1, m) { const c = cos(an), s = sin(an), P = (uu, y) => [p[0]+uu*c-g*(hz+.03)*s, y, p[1]+uu*s+g*(hz+.03)*c]; face([P(u-w/2, y0), P(u+w/2, y0), P(u+w/2, y1), P(u-w/2, y1)], [-s*g, 0, c*g], m); }

/* ============================ LA VOIE ============================ */
function voieFaces(P, pl) {
  const C = pl.C, L = pl.L, ouvert = !C.ferme, e = pl.ecart/2, yr = pl.yr, hw = pl.hw, st = { trav: 0, pot: 0 };
  /* plate-forme */
  if (pl.dalle) { const mr = P.revet === 'gazon' ? M.gazon : P.revet === 'paves' ? M.paves : M.dalle; profil(C, [[-hw, 0], [-hw, pl.yb], [hw, pl.yb], [hw, 0]], mr, { bouts: ouvert, mats: [M.dalle, mr, M.dalle], mb: M.dalle }); }
  else profil(C, [[-hw-.5, 0], [-hw, pl.yb], [hw, pl.yb], [hw+.5, 0]], M.ballast, { bouts: ouvert });
  /* traverses : jamais plus de 1 800, au-delà le pas s'allonge */
  if (!pl.dalle) { const mt = P.trav === 'bois' ? M.bois : M.beton, pas = max(.6, L*pl.n/1800), nt = max(2, Math.floor(L/pas)), p0 = (L-(nt-1)*pas)/2;
    pl.offs.forEach(v => { for (let i = 0; i < nt; i++) { const s = C.ferme ? i*L/nt : p0+i*pas, p = C.map(s, v), t = C.tan(s); boite(p, Math.atan2(t[1], t[0]), .26, pl.dt*2, pl.yb-.06, pl.yb+.02, mt); st.trav++; } }); }
  /* rails */
  const r0 = pl.dalle ? pl.yb-.02 : pl.yb+.02; pl.offs.forEach(v => [-1, 1].forEach(g => { const x = v+g*(e+.035); profil(C, [[x-.035, r0], [x-.035, yr], [x+.035, yr], [x+.035, r0]], M.rail, { bouts: ouvert }); }));
  /* heurtoirs */
  if (ouvert && +P.butoir) pl.offs.forEach(v => [.9, L-.9].forEach(s => { const p = C.map(s, v), t = C.tan(s), an = Math.atan2(t[1], t[0]); boite(p, an, .28, 2.3, yr+.75, yr+1.15, M.rouge, { bas: 1 }); [-1, 1].forEach(g => boite(C.map(s, v+g*.8), an, .22, .22, r0, yr+.75, M.sombre)); }));
  /* caténaires : un poteau et sa console sur une voie unique, un portique au-delà */
  if (+P.cat) { const esp = pl.dalle ? 30 : 50, np = C.ferme ? max(2, rond(L/esp)) : max(2, Math.floor(L/esp)+1), e2 = C.ferme ? L/np : (L-2)/(np-1), vp = hw+.45, g0 = pl.quais.length === 1 ? -pl.quais[0].g : -1, hp = yr+7.4;
    for (let i = 0; i < np && i < 240; i++) { const s = C.ferme ? i*e2 : 1+i*e2, t = C.tan(s), an = Math.atan2(t[1], t[0]), A = w => { const p = C.map(s, w); return [p[0], p[1]]; };
      if (pl.n === 1) { boite(A(g0*vp), an, .24, .24, 0, hp, M.acier); const a = A(g0*vp), b = A(-g0*.6); tube([a[0], yr+6.9, a[1]], [b[0], yr+6.9, b[1]], .05, 6, M.acier); tube([a[0], yr+5.9, a[1]], [b[0], yr+6.9, b[1]], .035, 6, M.acier); }
      else { [-1, 1].forEach(g => boite(A(g*vp), an, .24, .24, 0, hp, M.acier)); boite(A(0), an, .2, vp*2+.24, yr+7, yr+7.3, M.acier, { bas: 1 }); }
      st.pot++; }
    pl.offs.forEach(v => [yr+5.6, yr+6.85].forEach(y => profil(C, [[v-.02, y], [v, y+.02], [v+.02, y], [v, y-.02]], M.sombre, { clos: 1 }))); }
  /* quais */
  pl.quais.forEach(q => { const g = q.g, S = plage(C, q.s0, q.s1), y = q.y, v0 = g*q.v0, v1 = g*q.v1, lar = q.v1-q.v0;
    profil(C, [[v0, 0], [v0, y], [v1, y], [v1, 0]], M.beton, { st: S, bouts: 1, mats: [M.nez, M.enrobe, M.beton] });
    profil(C, [[v0, y+.008], [v0+g*.28, y+.008]], M.nez, { st: S, haut: 1 }); if (lar > 1.5) profil(C, [[v0+g*.5, y+.01], [v0+g*.92, y+.01]], M.eveil, { st: S, haut: 1 });
    const sq = pl.sq, ql = q.s1-q.s0, ici = s => { const t = C.tan(s); return Math.atan2(t[1], t[0]); };
    if (+P.mob) { /* lampadaires au bord extérieur, bancs entre eux */
      const nl = min(40, max(2, rond(ql/15))); for (let i = 0; i < nl; i++) { const s = q.s0+ql*(i+.5)/nl, p = C.map(s, v1-g*.35), a = C.map(s, v1-g*1.25); tube([p[0], y, p[1]], [p[0], y+4.3, p[1]], .055, 8, M.acier); tube([p[0], y+4.3, p[1]], [a[0], y+4.45, a[1]], .04, 6, M.acier); boite(a, ici(s), .5, .22, y+4.38, y+4.46, M.lampe, { bas: 1 }); }
      if (lar > 2.2) { const nb = min(12, max(1, rond(ql/20))); for (let i = 0; i < nb; i++) { const s = q.s0+ql*(i+.5)/nb+3.5, p = C.map(s, v1-g*.75), an = ici(s); if (s > q.s1-1) continue; boite(p, an, 1.7, .45, y+.4, y+.46, M.chene, { bas: 1 }); [-.65, .65].forEach(u => boite([p[0]+u*cos(an), p[1]+u*sin(an)], an, .08, .4, y, y+.4, M.sombre)); } } }
    if (+P.abri && lar > 2 && !(pl.gare && pl.gare.g === g && pl.gare.style !== 'halle') && !(pl.gare && pl.gare.style === 'halle')) { /* abri vitré, dos au bord extérieur */
      const la = min(8, ql*.5), an = ici(sq), pc = C.map(sq, v1-g*1.15), pb = C.map(sq, v1-g*.3); boite(pb, an, la, .05, y+.12, y+2.3, M.verre); boite(pc, an, la+.5, 2.1, y+2.45, y+2.56, M.blanc, { bas: 1 });
      [-1, 1].forEach(k => [.3, 1.9].forEach(w => { const p = C.map(sq+k*la/2, v1-g*w); tube([p[0], y, p[1]], [p[0], y+2.45, p[1]], .045, 6, M.acier); })); }
  });
  if (pl.gare) gareFaces(P, pl);
  return st;
}
/* ---- le bâtiment de gare : posé au droit du quai, façade parallèle à la voie ---- */
function halte(p, an, lx, prof, g) {
  boite(p, an, lx, prof, 0, 3.5, M.chene); const nb = max(2, Math.floor((lx-1.2)/2.4)), w0 = (lx-1.2)/nb;
  [1, -1].forEach(k => { for (let i = 0; i < nb; i++) { const u = -lx/2+.6+w0*(i+.5), porte = k === -g && i === (nb >> 1); pan(p, an, u, k, prof/2, w0-.25, porte ? .02 : .5, 2.9, M.verre); } });
  const c = cos(an), s = sin(an), d = -g*1.1; boite([p[0]-d*s, p[1]+d*c], an, lx+2.4, prof+3.4, 3.5, 3.78, M.blanc, { bas: 1 });
}
function gareFaces(P, pl) {
  const G = pl.gare, C = pl.C, g = G.g, sq = pl.sq, t = C.tan(sq), an = Math.atan2(t[1], t[0]), p = C.map(sq, g*G.v), c = cos(an), s = sin(an), vers = (u, w) => [p[0]+u*c-w*s, p[1]+u*s+w*c];
  if (G.style === 'halte') return halte(p, an, G.L, G.prof, g);
  if (G.style === 'village') { const lx = G.L, hz = G.prof/2, lc = lx*.4, la = lx*.3, ua = lc/2+la/2;
    /* corps central à étage, deux ailes basses */
    boite(p, an, lc, G.prof, 0, 6.6, M.enduit); toit2(p, an, lc+.5, G.prof+.7, 6.6, 2.5, M.ardoise, M.enduit); boite(p, an, lc+.06, G.prof+.06, 0, .5, M.pierre);
    [-1, 1].forEach(k => { const q = vers(k*ua, 0); boite(q, an, la, G.prof-1, 0, 3.8, M.enduit); toit2(q, an, la+.4, G.prof-.3, 3.8, 1.9, M.ardoise, M.enduit); });
    [1, -1].forEach(k => { const nf = max(2, rond(lc/2.6)); for (let i = 0; i < nf; i++) { const u = -lc/2+lc*(i+.5)/nf, porte = i === (nf >> 1); pan(p, an, u, k, hz, porte ? 1.5 : 1.05, porte ? .02 : .95, porte ? 2.6 : 2.55, M.verre); pan(p, an, u, k, hz, 1.05, 3.95, 5.5, M.verre); }
      [-1, 1].forEach(a => { const na = max(1, rond(la/3)); for (let i = 0; i < na; i++) pan(p, an, a*ua-la/2+la*(i+.5)/na, k, hz-.5, 1.05, .95, 2.55, M.verre); }); });
    /* marquise côté quai */
    const m = vers(0, -g*(hz+1.25)); boite(m, an, lx*.92, 2.5, 3.1, 3.22, M.acier, { bas: 1 }); [-1, 1].forEach(k => { const q = vers(k*lx*.42, -g*(hz+2.3)); tube([q[0], 0, q[1]], [q[0], 3.1, q[1]], .06, 8, M.acier); });
    return; }
  /* grande halle : une voûte vitrée par-dessus les voies et les quais, qui suit le tracé, et un bâtiment voyageurs sur le côté */
  let dv = pl.hw+1; pl.quais.forEach(q => { dv = max(dv, q.v1+.6); }); const hv = 7.5+dv*.45, S = [], mats = [], na = 14, s0 = max(C.ferme ? -1e9 : .5, sq-G.L/2), s1 = min(C.ferme ? 1e9 : pl.L-.5, sq+G.L/2), ST = plage(C, s0, s1);
  for (let i = 0; i <= na; i++) { const a = PI*(.1+.8*i/na); S.push([dv*cos(a)/cos(PI*.1), 3.2+(hv-3.2)*(sin(a)-sin(PI*.1))/(1-sin(PI*.1))]); if (i < na) mats.push(i >= 5 && i < 9 ? M.verre : M.toit); }
  profil(C, S, M.toit, { st: ST, mats }); const nr = max(2, rond((s1-s0)/7));
  for (let i = 0; i <= nr; i++) { const sx = s0+(s1-s0)*i/nr, Q = S.map(q => { const a = C.map(sx, q[0]); return [a[0], q[1], a[1]]; }); for (let k = 0; k+1 < Q.length; k++) tube(Q[k], Q[k+1], .12, 6, M.acier); [0, Q.length-1].forEach(k => tube([Q[k][0], 0, Q[k][2]], Q[k], .16, 8, M.acier)); }
  halte(p, an, G.lb, G.prof, g);
}

/* ============================ LES TRAINS ============================ */
/* une voiture : L longueur, w largeur, y0 bas de caisse, ys et yv bas et haut des baies, y1 toit, nez [avant, arrière] longueur du nez (0 : bout droit),
   ny hauteur du toit au bout du nez, ns largeur au bout du nez, portes abscisses, fen baies, panto pantographe, rr rayon des roues, un un seul bogie, be demi-empattement */
const RAMES = {
  regional: { l: 'Train régional', n: 4, min: 1, max: 10, jeu: .5, v: 70, voit: (k, n, c) => ({ genre: 'caisse', L: 18, w: 2.9, y0: .3, ys: 1.8, yv: 2.7, y1: 4.1, nez: [k === 0 ? 2.4 : 0, k === n-1 ? 2.4 : 0], ny: 3.2, ns: .72, portes: [-5, 5], fen: 1, panto: k === (n > 1 ? 1 : 0), col: c }) },
  tgv: { l: 'Train à grande vitesse', n: 10, min: 3, max: 14, jeu: .5, v: 120, voit: (k, n, c) => k === 0 || k === n-1 ? { genre: 'caisse', L: 22, w: 2.9, y0: .3, ys: 2.05, yv: 2.65, y1: 4, nez: [k === 0 ? 6.5 : 0, k === 0 ? 0 : 6.5], ny: 1.35, ns: .3, portes: [k === 0 ? 2 : -2], pl: 1, fen: 0, panto: 1, px: k === 0 ? -6 : 6, col: c } : { genre: 'caisse', L: 18.7, w: 2.9, y0: .3, ys: 1.75, yv: 2.55, y1: 3.9, nez: [0, 0], portes: [-7.6], fen: 1, col: c } },
  tram: { l: 'Tramway', n: 5, min: 3, max: 7, jeu: .3, v: 30, voit: (k, n, c) => ({ genre: 'caisse', L: k === 0 || k === n-1 ? 8 : 6, w: 2.4, y0: .15, ys: .95, yv: 2.35, y1: 3.3, nez: [k === 0 ? 2.2 : 0, k === n-1 ? 2.2 : 0], ny: 2.75, ns: .7, portes: [k === 0 ? -1.6 : k === n-1 ? 1.6 : 0], pl: 1.5, fen: 1, lf: 1.7, rr: .3, un: 1, panto: k === (n >> 1), col: c }) },
  fret: { l: 'Train de fret', n: 7, min: 2, max: 25, jeu: .6, v: 50, voit: (k, n, c) => k === 0 ? LOCO(c) : { genre: ['plat', 'citerne', 'couvert', 'tombereau'][(k-1)%4], L: 14, w: 2.9, rr: .46, col: WAG[(k*5+2)%WAG.length] } },
  loco: { l: 'Locomotive', n: 1, min: 1, max: 1, jeu: .5, v: 50, voit: (k, n, c) => LOCO(c) }
};
function LOCO(c) { return { genre: 'caisse', L: 19, w: 2.9, y0: .45, ys: 2.25, yv: 3.05, y1: 4.1, nez: [1.8, 1.8], ny: 3.35, ns: .8, portes: [], fen: 0, panto: 1, px: 4, col: c }; }
/* la rame : voiture 0 en tête, vers +x ; d : abscisse du centre de chaque voiture par rapport au milieu de la rame */
function voitures(P) {
  const id = RAMES[P.rame] ? P.rame : 'regional', Rm = RAMES[id], n = lim(rond(num(P.voit, Rm.n)), Rm.min, Rm.max), col = (LIV[P.liv] || LIV.bleu)[1], V = [], e = (P.ecart === 'metrique' ? 1 : 1.435)/2;
  for (let k = 0; k < n; k++) { const v = Rm.voit(k, n, col); v.rr = v.rr || .46; v.e = e; v.bg = v.un ? [0] : [-(v.L/2-2.8), v.L/2-2.8]; v.be = v.un ? 1.6 : v.L/2-2.8; V.push(v); }
  let lt = -Rm.jeu; V.forEach(v => { lt += v.L+Rm.jeu; }); let x = lt/2; V.forEach(v => { v.d = x-v.L/2; x -= v.L+Rm.jeu; }); V.lt = lt; V.id = id; return V;
}
const mel = (a, b, k) => a.map((x, i) => rond(x+(b[i]-x)*k));
function bogies(v, ox) { const r = v.rr, haut = min(v.y0+.02, r*2+.1);
  v.bg.forEach(x => { if (haut > .3) boite([ox+x, 0], 0, 2.7, v.e*2-.25, .2, haut, M.sombre, { bas: 1 }); [-.95, .95].forEach(dx => [-1, 1].forEach(g => tube([ox+x+dx, r, g*(v.e-.03)], [ox+x+dx, r, g*(v.e+.11)], r, 14, M.roue, 1))); }); }
function pantographe(v, ox) { const x = ox+(v.px || 0), y = v.y1, h = 5.5; boite([x, 0], 0, 1.1, 1.3, y-.02, y+.12, M.sombre); tube([x-.5, y+.12, 0], [x+.55, y+.12+(h-y)*.5, 0], .035, 5, M.sombre); tube([x+.55, y+.12+(h-y)*.5, 0], [x-.1, h, 0], .035, 5, M.sombre); tube([x-.1, h, -.85], [x-.1, h, .85], .035, 5, M.sombre); }
function caisse(v, ox) {
  const hw = v.w/2, xa = v.L/2, mc = { c: v.col, ro: .32 }, mp = { c: mel(v.col, [255, 255, 255], .55), ro: .32 }, bas0 = v.y0+.25;
  const anneau = (x, f) => { const sz = 1-(1-(v.ns || 1))*f*f, y1 = v.y1-(v.y1-(v.ny || v.y1))*Math.pow(f, 1.5), yv = max(bas0+.1, min(v.yv, y1-.3)), ys = max(bas0+.04, min(v.ys, yv-.35)), h = hw*sz, ye = max(yv+.02, y1-.32);
    return [[-h*.94, v.y0], [-h, bas0], [-h, ys], [-h, yv], [-h*.88, ye], [-h*.5, y1], [h*.5, y1], [h*.88, ye], [h, yv], [h, ys], [h, bas0], [h*.94, v.y0]].map(q => [ox+x, q[1], q[0]]); };
  /* stations d'arrière en avant : [x, part du nez, nature du tronçon qui suit] */
  const X = [], nb = v.nez[1], nf = v.nez[0], m0 = -xa+nb, m1 = xa-nf, I = [];
  if (nb) [[0, 1], [.3, .55], [.65, .2]].forEach(q => X.push([-xa+nb*q[0], q[1], 'n']));
  const pw = v.pl || 1.3; (v.portes || []).forEach(x => I.push([x-pw/2, x+pw/2, 'p'])); I.sort((a, b) => a[0]-b[0]);
  if (v.fen) { const lf = v.lf || 1.5, B = [m0+.9].concat(...I.map(i => [i[0]-.3, i[1]+.3]), [m1-.9]); for (let i = 0; i+1 < B.length; i += 2) { const a = B[i], b = B[i+1], nn = Math.floor((b-a+.3)/(lf+.3)); if (nn < 1) continue; const pil = (b-a-nn*lf)/(nn+1); for (let j = 0; j < nn; j++) { const x = a+pil+j*(lf+pil); I.push([x, x+lf, 'v']); } } I.sort((a, b) => a[0]-b[0]); }
  let x = m0; I.forEach(i => { if (i[0] < x-.01 || i[1] > m1+.01) return; if (i[0] > x+.01) X.push([x, 0, '']); X.push([i[0], 0, i[2]]); x = i[1]; }); if (m1 > x+.01) X.push([x, 0, '']);
  if (nf) { X.push([m1, 0, 'n']); [[.35, .2], [.7, .55], [1, 1]].forEach(q => X.push([m1+nf*q[0], q[1], 'n'])); } else X.push([m1, 0, '']);
  /* nez effilé (le toit plonge sous les baies) : le pare-brise est sur le dessus, la cabine au milieu du nez ; nez droit : pare-brise sur la face avant */
  const effile = (v.ny || v.y1) < v.yv, cab = f => f > .3 && f < .5;
  const matDe = (k, fl, f) => k === 11 || k === 0 || k === 10 ? M.sombre : fl === 'n' && effile ? ((k === 2 || k === 8 || k === 5) && cab(f) ? M.verre : k >= 4 && k <= 6 && f < .2 ? M.toit : mc) : k >= 4 && k <= 6 ? M.toit : k === 2 || k === 8 ? (fl === 'v' || fl === 'p' || fl === 'n' ? M.verre : v.fen ? M.pilier : mc) : (k === 1 || k === 9) && fl === 'p' ? mp : mc;
  const A = X.map(q => anneau(q[0], q[1])), yc = (v.y0+v.y1)/2;
  for (let i = 0; i+1 < A.length; i++) for (let k = 0; k < 12; k++) { const a = A[i][k], b = A[i][(k+1)%12], c = A[i+1][(k+1)%12], d = A[i+1][k]; face([a, b, c, d], [0, (a[1]+b[1])/2-yc, (a[2]+b[2])/2], matDe(k, X[i][2], (X[i][1]+X[i+1][1])/2)); }
  const bout = (R, sx, nez) => { if (!nez) return face(R, [sx, 0, 0], M.sombre); if (effile) face(R, [sx, 0, 0], mc); else { face([R[0], R[1], R[2], R[9], R[10], R[11]], [sx, 0, 0], mc); face([R[2], R[3], R[8], R[9]], [sx, 0, 0], M.verre); face([R[3], R[4], R[5], R[6], R[7], R[8]], [sx, 0, 0], mc); }
    const h = abs(R[10][2]), yl = R[1][1]+(effile ? .02 : .12); [-1, 1].forEach(g => boite([R[0][0]+sx*.02, g*h*.62], 0, .06, h*.3, yl, yl+.14, M.phare)); };
  bout(A[0], -1, nb); bout(A[A.length-1], 1, nf);
  /* équipements sous caisse, entre les bogies */
  if (v.y0 > .28 && !v.un) boite([ox, 0], 0, v.L-9, v.w*.78, v.y0-.18, v.y0+.02, M.sombre, { bas: 1 });
  bogies(v, ox); if (v.panto) pantographe(v, ox);
}
function wagon(v, ox) {
  const L = v.L, mc = { c: v.col, ro: .6 }; boite([ox, 0], 0, L, 2.6, .85, 1.1, M.sombre, { bas: 1 }); v.y0 = .85; bogies(v, ox);
  if (v.genre === 'plat') boite([ox, 0], 0, min(12.2, L-1.2), 2.44, 1.1, 3.7, mc);
  else if (v.genre === 'citerne') { tube([ox-(L/2-1), 2.55, 0], [ox+(L/2-1), 2.55, 0], 1.42, 20, mc, 1); tube([ox, 3.9, 0], [ox, 4.2, 0], .4, 10, M.sombre, 1); [-1, 1].forEach(k => boite([ox+k*(L/2-2.6), 0], 0, .5, 2.4, 1.1, 1.9, M.sombre)); }
  else if (v.genre === 'couvert') { boite([ox, 0], 0, L-.6, 2.8, 1.1, 3.85, mc); boite([ox, 0], 0, L-.4, 2.95, 3.85, 3.97, M.toit); boite([ox, 0], 0, 2.4, 2.86, 1.2, 3.6, { c: mel(v.col, [0, 0, 0], .25), ro: .6 }); }
  else { [-1, 1].forEach(g => boite([ox, g*1.36], 0, L-.6, .08, 1.1, 3, mc, { bas: 1 })); [-1, 1].forEach(g => boite([ox+g*(L/2-.34), 0], 0, .08, 2.8, 1.1, 3, mc, { bas: 1 })); boite([ox, 0], 0, L-.8, 2.6, 1.1, 2.55, M.ballast); }
}
const voiture = (v, ox) => (v.genre === 'caisse' ? caisse : wagon)(v, ox);

/* ============================ CONSTRUCTION ============================ */
let METRE = null;
function build() {
  const P = PO; complete(P); try { _CURTEX = null; } catch (e) {}
  const i0 = FC.length;
  if (P.quoi === 'rame') { const V = voitures(P); V.forEach(v => voiture(v, v.d)); METRE = { rame: 1, L: V.lt, n: V.length }; }
  else if (P.quoi === 'voiture') { const V = voitures(P), v = V[lim(rond(num(P.rang, 0)), 0, V.length-1)]; voiture(v, 0); METRE = { rame: 1, L: v.L, n: 1 }; }
  else { const pl = plan(P), s = voieFaces(P, pl); METRE = { L: pl.L, n: pl.n, trav: s.trav, pot: s.pot, Sq: pl.Sq }; }
  metreMaj();
  const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = i0; i < FC.length; i++) for (const p of FC[i].verts) for (let k = 0; k < 3; k++) { if (p[k] < a[k]) a[k] = p[k]; if (p[k] > b[k]) b[k] = p[k]; }
  if (a[0] > b[0]) return DIMS = { w: 1, h: .1, d: 1 }; return DIMS = { w: 2*max(-a[0], b[0]), h: max(.02, b[1]), d: 2*max(-a[2], b[2]), cy: b[1]/2 };
}
/* zones sans herbe, dans le repère de la scène si l'objet y est posé */
function zones(inst, Z) {
  Z = Z || []; try { let P = PO, tx = 0, tz = 0, th = 0; if (inst) { P = Object.assign({}, BASE, inst.params || {}); tx = (inst.x || 0)/100; tz = (inst.z || 0)/100; th = (inst.rotY || 0)*RAD; if ((inst.y || 0) > 50) return Z; }
    const c = cos(th), s = sin(th), zs = P.quoi === 'voie' || !P.quoi ? plan(P).zones : inst ? [] : [[0, 0, 0, (P.quoi === 'rame' ? voitures(P).lt : 20)/2, 1.5]];
    zs.forEach(z => { Z.push([-z[3], -z[4], z[3], z[4], tx+z[0]*c-z[1]*s, tz+z[0]*s+z[1]*c, cos(th+z[2]), sin(th+z[2])]); }); } catch (e) {}
  return Z;
}

/* ============================ RÉGLAGES ============================ */
const sl = (key, label, mi, ma, step, unit) => ({ type: 'slider', label, unit: unit == null ? 'cm' : unit, key, min: mi, max: ma, step: step || 1 }), chx = (key, label, options) => ({ type: 'choice', label, key, options: options.map(o => ({ id: o[0], l: o[1] })) });
const fr = v => (Math.round(v*10)/10).toString().replace('.', ',');
function metreMaj() { const el = document.getElementById('rlMetre'); if (!el || !METRE) return; const Q = METRE, k = Q.rame ? (Q.n > 1 ? '{0} m de long · {1} voitures' : '{0} m de long') : Q.Sq ? '{0} m de tracé · {1} voies · {2} m² de quai' : '{0} m de tracé · {1} voies', v = Q.rame ? [fr(Q.L), Q.n] : [fr(Q.L), Q.n, fr(Q.Sq)]; try { tplText(el, k, v); } catch (x) { el.textContent = k.replace(/\{(\d)\}/g, (_, i) => v[i]); } }
function buildUI() {
  const P = PO; complete(P); const g = [], add = (title, F) => { F = F.filter(Boolean); if (F.length) g.push({ title, fields: F }); }, T = P.trace, voie = P.quoi !== 'rame' && P.quoi !== 'voiture';
  g.push({ fields: [chx('quoi', 'Objet', [['voie', 'Voie, quais et gare'], ['rame', 'Train']]), voie && { type: 'preset', label: 'Modèle', options: MODELES.map(e => ({ l: e[1], set: e[2] })) }, { type: 'note', text: '<span id="rlMetre"></span>' }].filter(Boolean) });
  if (voie) {
    add('Tracé', [chx('trace', 'Forme du tracé', [['droit', 'Droit'], ['arc', 'En arc'], ['ovale', 'Boucle ovale'], ['libre', 'Points libres']]),
      T === 'droit' && sl('long', 'Longueur', 2000, 200000, 100), T === 'ovale' && sl('long', 'Longueur des lignes droites', 1000, 100000, 100),
      T === 'libre' && { type: 'verts', key: 'pts', label: 'Points du tracé', hint: 'Points « x,z » (cm) séparés par des espaces.' }, T === 'libre' && chx('boucle', 'Extrémités', [[0, 'Voie ouverte'], [1, 'Boucle fermée']]),
      T !== 'droit' && sl('rayon', T === 'libre' ? 'Rayon des courbes' : 'Rayon', 1500, 100000, 100), T === 'arc' && sl('angle', 'Angle', 5, 360, 5, '°')]);
    add('Voie', [sl('voies', 'Nombre de voies', 1, 6, 1, ''), P.voies > 1 && sl('entre', 'Entraxe des voies', 300, 700, 5), chx('ecart', 'Écartement', [['normal', 'Voie normale, 1,435 m'], ['metrique', 'Voie métrique, 1 m']]),
      chx('pose', 'Pose', [['ballast', 'Sur ballast'], ['dalle', 'Sur dalle, tramway']]), P.pose !== 'dalle' && chx('trav', 'Traverses', [['beton', 'Béton'], ['bois', 'Bois']]), P.pose === 'dalle' && chx('revet', 'Revêtement de la dalle', [['beton', 'Béton'], ['gazon', 'Engazonné'], ['paves', 'Pavé']]),
      chx('cat', 'Caténaires', [[1, 'Avec'], [0, 'Sans']]), T !== 'ovale' && !(T === 'libre' && +P.boucle) && chx('butoir', 'Heurtoirs en bout de voie', [[1, 'Avec'], [0, 'Sans']])]);
    add('Quais', [chx('quai', 'Quais', [['aucun', 'Sans'], ['g', 'Un quai'], ['d', 'Un quai, de l’autre côté'], ['deux', 'Deux quais']]), P.quai !== 'aucun' && sl('quaiL', 'Longueur des quais', 1000, 40000, 100), P.quai !== 'aucun' && sl('quaiLar', 'Largeur des quais', 150, 1200, 10),
      P.quai !== 'aucun' && sl('quaiH', 'Hauteur au-dessus du rail', 15, 110, 1), (P.quai !== 'aucun' || P.gare !== 'aucune') && sl('quaiPos', 'Position le long de la voie', 0, 100, 1, '%'), P.quai !== 'aucun' && chx('abri', 'Abri de quai', [[1, 'Avec'], [0, 'Sans']]), P.quai !== 'aucun' && chx('mob', 'Bancs et lampadaires', [[1, 'Avec'], [0, 'Sans']])]);
    add('Gare', [chx('gare', 'Bâtiment', [['aucune', 'Sans'], ['halte', 'Halte moderne'], ['village', 'Gare de village'], ['halle', 'Grande halle']]), P.gare !== 'aucune' && sl('gareL', P.gare === 'halle' ? 'Longueur de la halle' : 'Longueur du bâtiment', 600, 15000, 50),
      { type: 'note', text: 'Posez la voie dans la scène, choisissez-la, puis « Mettre un train sur la voie » : il roule avec le bouton Animer.' }]);
  } else {
    const Rm = RAMES[P.rame] || RAMES.regional;
    add('Train', [chx('rame', 'Type', Object.keys(RAMES).map(k => [k, RAMES[k].l])), Rm.max > Rm.min && sl('voit', P.rame === 'fret' ? 'Locomotive et wagons' : 'Nombre de voitures', Rm.min, Rm.max, 1, ''), { type: 'mat', label: 'Couleur', key: 'liv', mats: Object.keys(LIV).map(k => ({ id: k, l: LIV[k][0] })) },
      chx('ecart', 'Écartement', [['normal', 'Voie normale, 1,435 m'], ['metrique', 'Voie métrique, 1 m']]), { type: 'note', text: 'Posé dans la scène près d’une voie ferrée, le train peut rouler : choisissez-le, puis « Faire rouler sur la voie ».' }]);
  }
  buildObjUI(PO, g, buildUI); metreMaj();
}
const nom = () => (PO.quoi === 'rame' || PO.quoi === 'voiture' ? (RAMES[PO.rame] || RAMES.regional).l : PO.gare !== 'aucune' ? 'Gare et voie ferrée' : PO.pose === 'dalle' ? 'Voie de tramway' : 'Voie ferrée')+' BPO';

/* ============================ EN SCÈNE : LES TRAINS ROULENT ============================ */
let A = null, J = null, brut = false; const VU = { n: -1, T: null }, MEM = {}, SPEC = new WeakMap();
const enScene = () => { try { return MODE === 'scene' && !!SCENE && !!SCENE.instances; } catch (e) { return false; } };
const estRail = i => !!(i && !i.group && i.mode === 'cheminfer' && i.params), estVoie = i => estRail(i) && (i.params.quoi || 'voie') === 'voie', estRame = i => estRail(i) && i.params.quoi === 'rame', estVoit = i => estRail(i) && i.params.quoi === 'voiture' && !!(i.anim && i.anim.rail);
const engage = () => !!J && (J.on || J.t > 0);
/* chaque voie de chaque objet « voie » de la scène, dans le repère de la scène */
function voies() {
  const out = []; if (!enScene()) return out;
  SCENE.instances.forEach(it => { if (!estVoie(it)) return; let pl; try { pl = plan(Object.assign({}, BASE, it.params)); } catch (e) { return; }
    const th = (it.rotY || 0)*RAD, c = cos(th), s = sin(th), tx = (it.x || 0)/100, tz = (it.z || 0)/100, k = [it.x, it.y, it.z, it.rotY, pl.cle].join();
    pl.offs.forEach((v, j) => out.push({ it, j, k, L: pl.L, ferme: pl.C.ferme, y: (it.y || 0)/100+pl.yr, sq: pl.quais.length || pl.gare ? pl.sq : null, ecart: pl.ecart, pos: u => { const p = pl.C.map(u, v); return [tx+p[0]*c-p[1]*s, tz+p[0]*s+p[1]*c]; } })); });
  return out;
}
/* la voie la plus proche d'un point, et l'abscisse de son pied */
function projette(V, x, z) {
  let b = null; V.forEach(w => { const k = max(8, Math.ceil(w.L)), h = w.L/k, d2 = s => { const p = w.pos(s); return (p[0]-x)*(p[0]-x)+(p[1]-z)*(p[1]-z); }; let m = 1e18, sm = 0;
    for (let i = 0; i <= k; i++) { const d = d2(h*i); if (d < m) { m = d; sm = h*i; } } const s0 = sm; for (let i = -20; i <= 20; i++) { const s = w.ferme ? ((s0+h*i/20)%w.L+w.L)%w.L : lim(s0+h*i/20, 0, w.L), d = d2(s); if (d < m) { m = d; sm = s; } }
    if (!b || m < b.d) b = { w, s: sm, d: m }; });
  return b;
}
/* l'horaire d'un train : l'abscisse de son milieu à l'instant t, fonction de t seul. Voie ouverte : navette d'un bout à l'autre ; boucle : tours sans fin ; arrêt en gare au passage */
function horaire(o) {
  const v = o.v, acc = .9, fre = 1, sens = o.sens, L = o.L;
  const trajet = D => { let vm = v; if (v*v/(2*acc)+v*v/(2*fre) > D) vm = Math.sqrt(2*D*acc*fre/(acc+fre)); const t1 = vm/acc, t3 = vm/fre, t2 = max(0, (D-vm*vm/(2*acc)-vm*vm/(2*fre))/vm); return { D, vm, t1, t2, t3, T: t1+t2+t3 }; };
  const ou = (q, t) => t <= 0 ? 0 : t < q.t1 ? acc*t*t/2 : t < q.t1+q.t2 ? q.vm*q.vm/(2*acc)+q.vm*(t-q.t1) : t < q.T ? q.D-fre*(q.T-t)*(q.T-t)/2 : q.D;
  if (o.ferme && o.sq == null) { const ta = v/acc; return t => o.s0+sens*(t <= 0 ? 0 : t < ta ? acc*t*t/2 : v*v/(2*acc)+v*(t-ta)); }
  /* étapes : [départ, déplacement signé, trajet, attente à l'arrivée] */
  const pre = [], cyc = [], et = (a, d, w) => [a, d, trajet(abs(d)), w];
  if (o.ferme) { const d1 = ((sens*(o.sq-o.s0))%L+L)%L; if (d1 > 1) pre.push(et(o.s0, sens*d1, 20)); cyc.push(et(o.s0+sens*(d1 > 1 ? d1 : 0), sens*L, 20)); }
  else { const lo = o.lt/2+1.5, hi = L-o.lt/2-1.5; if (hi-lo < 1) return () => o.s0; const s0 = lim(o.s0, lo, hi), gare = o.sq != null && o.sq > lo+5 && o.sq < hi-5, St = gare ? [lo, o.sq, hi] : [lo, hi], n = St.length;
    let p = s0, dir = sens, i; const att = k => k === 0 || k === n-1 ? 8 : 20;
    /* jusqu'au premier bout */
    if (dir > 0) { for (i = 0; i < n; i++) if (St[i] > p+.5) { pre.push(et(p, St[i]-p, att(i))); p = St[i]; } } else { for (i = n-1; i >= 0; i--) if (St[i] < p-.5) { pre.push(et(p, St[i]-p, att(i))); p = St[i]; } }
    const haut = p > (lo+hi)/2, ordre = haut ? St.slice().reverse() : St.slice(), tour = ordre.concat(ordre.slice(0, -1).reverse()); /* bout, (gare), autre bout, (gare), bout */
    for (i = 0; i+1 < tour.length; i++) cyc.push(et(tour[i], tour[i+1]-tour[i], St.indexOf(tour[i+1]) === 0 || St.indexOf(tour[i+1]) === n-1 ? 8 : 20)); }
  const dur = E => E.reduce((s, e) => s+e[2].T+e[3], 0), Tp = dur(pre), Tc = dur(cyc) || 1, suit = (E, t) => { for (const e of E) { if (t < e[2].T+e[3]) return e[0]+Math.sign(e[1])*ou(e[2], t); t -= e[2].T+e[3]; } const f = E[E.length-1]; return f[0]+f[1]; };
  const tours = o.ferme ? t => Math.floor(t/Tc)*sens*L : () => 0;
  return t => { t -= 1.5; if (t <= 0) return pre.length ? pre[0][0] : cyc[0][0]; if (t < Tp) return suit(pre, t); t -= Tp; return tours(t)+suit(cyc, t%Tc); };
}
const spec = it => { let s = SPEC.get(it.params); if (!s) { const V = voitures(it.params); s = V[lim(rond(num(it.params.rang, 0)), 0, V.length-1)]; s.lt = V.lt; SPEC.set(it.params, s); } return s; };
/* les trains de la scène, une fois par image : leurs voitures, leur voie, leur horaire */
function trains() {
  if (VU.T && VU.n === J.n) return VU.T; const G = {}, V = voies(), T = {}, kv = V.map(w => w.k+'/'+w.j).join('|');
  SCENE.instances.forEach(it => { if (estVoit(it)) (G[it.anim.rail.id] || (G[it.anim.rail.id] = [])).push(it); });
  for (const id in G) { const c0 = G[id].reduce((a, b) => a.anim.rail.k <= b.anim.rail.k ? a : b), r = c0.anim.rail, lt = spec(c0).lt, key = [c0.x, c0.z, r.v, r.arret, r.sens, r.d, lt, kv].join(';'); let H = MEM[id];
    if (!H || H.key !== key) { H = { key, ok: false, n: G[id].length }; const pr = projette(V, (c0.x || 0)/100, (c0.z || 0)/100); if (pr && pr.d < 36) { H.w = pr.w; H.s0 = pr.s-r.d; H.at = horaire({ L: pr.w.L, ferme: pr.w.ferme, lt, s0: H.s0, v: max(1, num(r.v, 15)), sens: r.sens < 0 ? -1 : 1, sq: +r.arret ? pr.w.sq : null }); H.ok = true; } MEM[id] = H; }
    T[id] = H; }
  VU.n = J.n; VU.T = T; return T;
}
/* la place du moment d'une voiture : ses deux bogies sont sur la voie */
function surVoie(w, s, be) { const a = w.pos(s-be), b = w.pos(s+be); return { x: (a[0]+b[0])*50, y: w.y*100, z: (a[1]+b[1])*50, rotY: Math.atan2(b[1]-a[1], b[0]-a[0])/RAD, rotX: 0, rotZ: 0 }; }
function pose(it) { if (brut || !J || !estVoit(it) || !engage() || !enScene()) return null; try { const H = trains()[it.anim.rail.id]; return H && H.ok ? surVoie(H.w, H.at(J.t)+it.anim.rail.d, spec(it).be) : null; } catch (e) { return null; } }
const nbTrains = () => { if (!enScene()) return 0; const G = {}; SCENE.instances.forEach(it => { if (estVoit(it)) G[it.anim.rail.id] = 1; }); return Object.keys(G).length; };

/* ---- poser, retirer ---- */
function rafraichit(choix) {
  VU.T = null; try { undoSchedule(); } catch (e) {} try { bpoAutoSaveSoon(); } catch (e) {}
  try { if (choix != null) scnSelSingle(choix); } catch (e) {} try { build(); } catch (e) {} try { DIRTY = true; refreshView(); } catch (e) {}
  try { BPO_ambiance.relit(); } catch (e) {} try { buildSceneUI(); } catch (e) {} try { WGL.render(); drawGizov(); } catch (e) {} try { A.barreMaj(); } catch (e) {}
}
/* une rame sur la voie w, milieu à l'abscisse sc (par défaut : en gare, sinon au milieu). Rend les objets créés */
function metTrain(w, Pq, sc) {
  const P = Object.assign({}, BASE, Pq, { quoi: 'voiture', ecart: w.ecart === 1 ? 'metrique' : 'normal' }), V = voitures(P), lt = V.lt, Rm = RAMES[V.id];
  if (!w.ferme && lt > w.L-4) { alert('La voie est trop courte pour ce train : ' + fr(lt) + ' m de rame pour ' + fr(w.L) + ' m de voie.'); return null; }
  if (sc == null) sc = w.sq != null ? w.sq : w.L/2; if (!w.ferme) sc = lim(sc, lt/2+1.5, w.L-lt/2-1.5);
  const id = 't'+Date.now().toString(36)+Math.floor(Math.random()*1296).toString(36), I = [];
  V.forEach((v, k) => { const q = surVoie(w, sc+v.d, v.be); I.push({ mode: 'cheminfer', name: Rm.l+' '+(k+1)+'/'+V.length, label: 'Chemin de fer', params: Object.assign({}, P, { rang: k, voit: V.length, rame: V.id }), finish: null,
    x: rond(q.x), z: rond(q.z), y: rond(q.y), rotY: rond(((q.rotY%360)+360)%360*10)/10, anim: { rail: { id, k, d: +v.d.toFixed(3), v: +(Rm.v/3.6).toFixed(2), arret: 1, sens: 1 } } }); });
  I.forEach(i => SCENE.instances.push(i)); return I;
}
function retire(id) { for (let i = SCENE.instances.length-1; i >= 0; i--) { const it = SCENE.instances[i]; if (estVoit(it) && it.anim.rail.id === id) SCENE.instances.splice(i, 1); } delete MEM[id]; }
const trainsSur = it => { const G = {}; if (!J) return []; const sv = VU.T; VU.T = null; let T; try { T = trains(); } catch (e) { T = {}; } VU.T = sv; for (const id in T) if (T[id].ok && T[id].w.it === it) G[id] = 1; return Object.keys(G); };

/* ---- carte de l'objet choisi, dans la liste de la scène ---- */
function panneau() {
  const it = enScene() && SCENE.sel >= 0 ? SCENE.instances[SCENE.sel] : null, d = document.getElementById('scnChoisi'); if (!d || !estRail(it)) return;
  const B = document.createElement('div'); B.id = 'railUI'; B.style.cssText = 'margin-top:7px;padding-top:7px;border-top:1px solid var(--ln);display:grid;gap:6px;';
  const tx = s => document.createTextNode(s), li = (x, k) => { const l = document.createElement('label'); l.style.cssText = 'display:flex;align-items:center;gap:8px;font-size:11px;'+(k || ''); l.appendChild(x); B.appendChild(l); return l; };
  const sel = (O, v) => { const S = document.createElement('select'); S.style.cssText = 'flex:1;min-width:0;height:28px;font:600 12px system-ui;border-radius:6px;border:1px solid var(--ln);background:var(--p2);color:var(--tx);padding:0 6px;'; O.forEach(o => { const x = document.createElement('option'); x.value = o[0]; x.textContent = o[1]; S.appendChild(x); }); if (v != null) S.value = v; return S; };
  const bt = (s, f) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'tex-none'; x.textContent = s; x.style.cssText = 'width:100%;font-size:11px;padding:6px;'; x.onclick = f; B.appendChild(x); return x; };
  const dit = s => { const n = document.createElement('div'); n.style.cssText = 'font-size:11px;color:var(--dm);line-height:1.45;'; n.textContent = s; B.appendChild(n); };
  if (estVoie(it)) {
    const V = voies().filter(w => w.it === it), T = trainsSur(it); li(tx('Trains'), 'font-weight:600;');
    const St = sel(Object.keys(RAMES).map(k => [k, RAMES[k].l]), panneau.type || 'regional'), Sc = sel(Object.keys(LIV).map(k => [k, LIV[k][0]]), panneau.liv || 'bleu'), Sv = sel(V.map((w, j) => [j, 'Voie '+(j+1)]), min(panneau.voie || 0, V.length-1));
    St.onchange = () => { panneau.type = St.value; }; Sc.onchange = () => { panneau.liv = Sc.value; }; Sv.onchange = () => { panneau.voie = +Sv.value; };
    li(tx('Type')).appendChild(St); li(tx('Couleur')).appendChild(Sc); if (V.length > 1) li(tx('Voie')).appendChild(Sv);
    bt('Mettre un train sur la voie', () => { const w = V[+Sv.value || 0], n0 = SCENE.instances.length, I = w && metTrain(w, { rame: St.value, liv: Sc.value, voit: RAMES[St.value].n }); if (!I) return; rafraichit(n0); try { if (A && !A.joue()) A.lecture(); } catch (e) {} });
    if (T.length) { dit(T.length > 1 ? T.length+' trains roulent sur cet objet.' : 'Un train roule sur cet objet.'); bt(T.length > 1 ? 'Retirer les trains' : 'Retirer le train', () => { T.forEach(retire); rafraichit(SCENE.instances.indexOf(it)); }); }
    else dit('Le train part avec le bouton Animer : il s’arrête en gare, fait la navette sur une voie ouverte, tourne sans fin sur une boucle.');
  } else if (estVoit(it)) {
    const r = it.anim.rail, tous = f => SCENE.instances.forEach(i => { if (estVoit(i) && i.anim.rail.id === r.id) f(i.anim.rail); }), note = () => { VU.T = null; try { undoSchedule(); } catch (e) {} try { bpoAutoSaveSoon(); } catch (e) {} };
    li(tx('Train'), 'font-weight:600;');
    const l = li(tx('Vitesse')), q = document.createElement('input'), w = document.createElement('span'); q.type = 'range'; q.min = 5; q.max = 320; q.step = 5; q.value = rond(num(r.v, 15)*3.6); q.style.cssText = 'flex:1;min-width:0;'; w.style.cssText = 'width:58px;text-align:right;font-variant-numeric:tabular-nums;';
    const ecrit = () => { w.textContent = q.value+' km/h'; }; ecrit(); q.oninput = () => { const v = +(q.value/3.6).toFixed(2); tous(x => { x.v = v; }); ecrit(); note(); }; l.appendChild(q); l.appendChild(w);
    const k = document.createElement('input'); k.type = 'checkbox'; k.checked = !!+r.arret; k.onchange = () => { tous(x => { x.arret = k.checked ? 1 : 0; }); note(); }; li(k, 'min-height:24px;').appendChild(tx('S’arrêter en gare'));
    bt('Partir dans l’autre sens', () => { tous(x => { x.sens = x.sens < 0 ? 1 : -1; }); note(); try { WGL.render(); } catch (e) {} });
    bt('Retirer ce train', () => { retire(r.id); rafraichit(-1); });
  } else if (estRame(it)) {
    li(tx('Train'), 'font-weight:600;'); const V = voies();
    if (!V.length) dit('Posez une voie ferrée dans la scène pour faire rouler ce train.');
    else bt('Faire rouler sur la voie', () => { const pr = projette(V, (it.x || 0)/100, (it.z || 0)/100), n0 = SCENE.instances.length-1, I = pr && metTrain(pr.w, { rame: it.params.rame, liv: it.params.liv, voit: it.params.voit }, pr.s); if (!I) return; SCENE.instances.splice(SCENE.instances.indexOf(it), 1); rafraichit(n0); try { if (A && !A.joue()) A.lecture(); } catch (e) {} });
  } else return;
  d.appendChild(B);
}

/* ---- branchement : même horloge que les personnages et les véhicules ---- */
function garde(f) { return function () { const av = brut; brut = true; try { return f.apply(this, arguments); } finally { brut = av; } }; }
function branche() {
  if (branche.fait || typeof window.scnModel !== 'function' || typeof window.buildSceneUI !== 'function' || typeof window.instanceFaces !== 'function' || !window.BPO_hanim || !document.getElementById('gizov')) return; branche.fait = 1; A = window.BPO_hanim; J = A._J;
  const m0 = window.scnModel; window.scnModel = function (it) { const q = pose(it); return m0(q || it); };
  if (typeof window.scnLocalFaces === 'function') window.scnLocalFaces = garde(window.scnLocalFaces); if (typeof window.scnFootprint === 'function') window.scnFootprint = garde(window.scnFootprint);
  /* rendu photo et exports : on prête à la voiture sa place du moment */
  const i0 = window.instanceFaces; window.instanceFaces = function (it) { const q = pose(it); if (!q) return i0.apply(this, arguments); const sv = {}, av = brut; for (const k in q) { sv[k] = it[k]; it[k] = q[k]; } brut = true; try { return i0.apply(this, arguments); } finally { brut = av; for (const k in sv) { if (sv[k] === undefined) delete it[k]; else it[k] = sv[k]; } } };
  const u0 = window.buildSceneUI; window.buildSceneUI = function () { const r = u0.apply(this, arguments); try { panneau(); } catch (e) { console.warn('[chemin de fer] panneau', e); } return r; };
  /* la barre « Animer » compte les trains avec les véhicules ; un train qui roule n'est plus à sa place enregistrée */
  const R = window.BPO_roule; if (R) { const n0 = R.nombre, a0 = R.actif; R.nombre = function () { return n0.apply(this, arguments)+nbTrains(); }; R.actif = function (it) { return a0.apply(this, arguments) || !!pose(it); }; }
}
document.addEventListener('DOMContentLoaded', branche); addEventListener('load', branche); if (document.readyState !== 'loading') setTimeout(branche, 0);

window.BPO_rail = { P: PO, BASE, MODELES, RAMES, LIV, complete, build, buildUI, zones, plan, nom, metre: () => METRE, voitures,
  /* en scène */ voies, projette, horaire, metTrain, retire, pose, nombre: nbTrains, trains: () => { const sv = VU.T; VU.T = null; try { return J ? trains() : {}; } finally { VU.T = sv; } }, pret: () => !!branche.fait };
})();
