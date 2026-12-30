/* bpo-table-convertit.js — LE DESSIN DE LA TABLE DEVIENT DES ÉLÉMENTS BPO (29/12/2026, demande d'AL).
   lire(items, o)     : des traits au plan {contour, aire, epF, cloisons, ouvertures, ecartes} ; géométrie pure, rien de BPO n'y est lu.
   applique(plan, o)  : du plan au bâtiment : o.neuf crée une maison d'un niveau, sinon on ajoute au bâtiment ouvert, au niveau o.etage.
   CE QUI EST UN MUR
   - un trait droit ou un arc, en trait continu : c'est l'AXE du mur ; deux traits parallèles à moins de 50 cm : ce sont ses deux FACES,
     et leur écart donne l'épaisseur ;
   - une bande pochée est un mur, sans rien deviner : les bords de la zone remplie sont ses deux faces ; une pièce remplie n'en est pas un ;
   - le plus grand tour fermé fait les façades, ce qui est dedans fait les cloisons ;
   - restent de côté : tiretés, main levée, flèches, hachures, textes, volées de parallèles (escalier), et ce qui est hors du contour.
   Les portes et les fenêtres sont les blocs posés sur la table : {t:'line', pts, bulge, bloc:{m, p:[A, C, A2, C2], b}} ; p donne le rang des
   quatre tableaux dans pts (A du côté des gonds, sur la face où le vantail s'ouvre, A2 et C2 sur l'autre face), b celui du bout de vantail.
   Tout se lit dans pts : un bloc déplacé dans la vue en plan reste juste.
   Mètres, x vers la droite, z vers le bas (nord en haut), comme PIM.verts en centimètres. */
(function () {
'use strict';
const T = window.BPO_tabledessin; if (!T) return;
const hyp = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), mil = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], croix = (a, b) => a[0] * b[1] - a[1] * b[0], sca = (a, b) => a[0] * b[0] + a[1] * b[1];
const dir = (a, b) => { const L = hyp(a, b) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; }, va = (a, u, s) => [a[0] + u[0] * s, a[1] + u[1] * s], aire = P => P.reduce((s, p, i) => s + croix(p, P[(i + 1) % P.length]), 0) / 2;
const EPMAX = .5, EPMIN = .045;
function ecart(p, a, b) { const L = hyp(a, b), u = dir(a, b), s = Math.max(0, Math.min(L, sca([p[0] - a[0], p[1] - a[1]], u))); return hyp(p, va(a, u, s)); }
function dedans(p, P) { let d = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > p[1]) !== (P[j][1] > p[1]) && p[0] < (P[j][0] - P[i][0]) * (p[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) d = !d; return d; }

/* un bloc relu dans ses points */
function bloc(it) { const b = it.bloc, q = b.p.map(i => it.pts[i]), a = mil(q[0], q[2]), c = mil(q[1], q[3]), n = b.b == null ? null : [it.pts[b.b][0] - q[0][0], it.pts[b.b][1] - q[0][1]]; return { it, m: b.m, a, c, o: mil(a, c), w: hyp(a, c), ep: hyp(q[0], q[2]), n }; }   /* a : côté des gonds ; n : vers où s'ouvre le vantail */

/* ---------- 1. les traits ---------- */
/* les morceaux d'un même arc, d'au plus 90 degrés dans une annotation, n'en font qu'un */
function coule(L, ferme) {
  const un = (p, q) => p && q && p.r && q.r && p.dt * q.dt > 0 && Math.abs(p.r - q.r) < 2e-3 && hyp([p.cx, p.cz], [q.cx, q.cz]) < 2e-3 && Math.abs(p.dt + q.dt) < 2 * Math.PI + 1e-3, R = [];
  L.forEach(p => { const d = R[R.length - 1]; if (un(d, p)) d.dt += p.dt; else R.push({ ...p }); }); if (ferme && R.length > 1 && un(R[R.length - 1], R[0])) { R[0].t0 -= R[R.length - 1].dt; R[0].dt += R.pop().dt; } return R;
}
/* un arc en cordes de 15 degrés, coupées aux mêmes angles pour tous : deux arcs de même centre donnent des cordes parallèles */
function cordes(p) {
  if (Math.abs(p.dt) > 2 * Math.PI - 1e-4) p = { ...p, t0: 0, dt: 2 * Math.PI * Math.sign(p.dt) }; const q = Math.PI / 12, t1 = p.t0 + p.dt, g = Math.sign(p.dt), T1 = [p.t0], pt = t => [p.cx + p.r * Math.cos(t), p.cz + p.r * Math.sin(t)]; for (let k = g > 0 ? Math.ceil(p.t0 / q) : Math.floor(p.t0 / q); (t1 - k * q) * g > 0; k += g) if (Math.abs(k * q - p.t0) > .3 * q && Math.abs(t1 - k * q) > .3 * q) T1.push(k * q);
  if (T1.length < 2) T1.push((p.t0 + t1) / 2); T1.push(t1); return T1.slice(1).map((t, i) => [pt(T1[i]), pt(t)]);
}
function segments(items, o) {
  const S = [], ec = { tiret: 0, main: 0, autre: 0 }, prims = T._.prims;
  items.forEach(it => {
    if (it.bloc || it.cote || it.t === 'text') return; if (it.ls && it.ls !== 'plain') { ec.tiret++; return; } if (it.main) { ec.main++; return; }
    if (it.arr || it.hf || (it.t !== 'line' && it.t !== 'circle') || (it.t === 'circle' && it.r < .8)) { ec.autre++; return; } if (o.lw && (it.lw || 2) < o.lw - .02) { ec.autre++; return; }
    coule(prims(it), it.closed).forEach(p => {
      if (!p.r) { S.push({ a: [p.x1, p.z1], b: [p.x2, p.z2], it }); return; }
      cordes(p).forEach(([a, b]) => S.push({ a, b, it, c: 1, o: p }));
    });
  });
  return { S: S.filter(s => hyp(s.a, s.b) > .02), ec };
}
/* deux segments parallèles : distance et recouvrement, dans le repère du premier */
function parallele(p, q) {
  const u = dir(p.a, p.b), v = dir(q.a, q.b); if (Math.abs(croix(u, v)) > .03) return null; const L = hyp(p.a, p.b), w = m => [m[0] - p.a[0], m[1] - p.a[1]];
  let s0 = sca(w(q.a), u), s1 = sca(w(q.b), u); const d = (croix(u, w(q.a)) + croix(u, w(q.b))) / 2; if (s0 > s1) { const t = s0; s0 = s1; s1 = t; } return { d, s0, s1, r0: Math.max(0, s0), r1: Math.min(L, s1), L, u };
}
/* ---------- 2. murs dessinés à deux traits, escaliers ---------- */
function murs(S, ec) {
  const n = S.length, V = S.map(() => []); let C = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) { const r = parallele(S[i], S[j]); if (!r) continue; const e = Math.abs(r.d), c = r.r1 - r.r0; if (e > EPMIN && e < EPMAX && c > .6 * Math.min(r.L, r.s1 - r.s0)) { V[i].push({ j, d: r.d }); if (i < j) C.push({ i, j, e, r }); } }
  const F = new Set(); V.forEach((L, i) => L.forEach(p => L.forEach(q => { if (p.d > 0 && q.d < 0 && Math.abs(p.d + q.d) < .04) { F.add(i); F.add(p.j); F.add(q.j); } }))); ec.serie = new Set([...F].map(i => S[i].it)).size;
  const W = [], pris = S.map(() => []), libre = (i, a, b) => pris[i].every(p => Math.min(b, p[1]) - Math.max(a, p[0]) < .3 * (b - a)); C = C.filter(c => !F.has(c.i) && !F.has(c.j)).sort((a, b) => a.e - b.e);
  C.forEach(({ i, j, e, r }) => {
    const p = S[i], q = S[j], u = r.u, rev = parallele(q, p); if (r.r1 - r.r0 < e * .8 && !p.c) return; if (!libre(i, r.r0, r.r1) || !libre(j, rev.r0, rev.r1)) return; pris[i].push([r.r0, r.r1]); pris[j].push([rev.r0, rev.r1]);
    const g = 1.7 * e, s0 = Math.abs(r.s0) < g ? r.s0 / 2 : r.r0, s1 = Math.abs(r.s1 - r.L) < g ? (r.s1 + r.L) / 2 : r.r1, m = [-u[1] * r.d / 2, u[0] * r.d / 2], at = s => { const x = va(p.a, u, s); return [x[0] + m[0], x[1] + m[1]]; }; W.push({ a: at(s0), b: at(s1), ep: e, c: p.c && q.c });
  });
  S.forEach((s, i) => {                                                    /* ce qui n'a pas trouvé son autre face est un axe */
    if (F.has(i)) return; const L = hyp(s.a, s.b), u = dir(s.a, s.b); if (!pris[i].length) { if (L > .3 || s.c || !W.some(w => ecart(s.a, w.a, w.b) < w.ep && ecart(s.b, w.a, w.b) < w.ep)) W.push({ a: s.a, b: s.b, ep: 0, c: s.c }); return; }
    let t = 0; pris[i].sort((a, b) => a[0] - b[0]).concat([[L, L]]).forEach(([a, b]) => { if (a - t > .75) W.push({ a: va(s.a, u, t), b: va(s.a, u, a), ep: 0 }); t = Math.max(t, b); });
  });
  return W;
}
/* deux murs dans le même alignement qui se touchent n'en font qu'un */
function fond(W) {
  for (let v = true; v;) { v = false; for (let i = 0; i < W.length && !v; i++) for (let j = i + 1; j < W.length; j++) {
    const p = W[i], q = W[j]; if (p.c || q.c) continue; const r = parallele(p, q); if (!r || Math.abs(r.d) > .03 || r.s0 > r.L + .02 || r.s1 < -.02 || (p.ep && q.ep && Math.abs(p.ep - q.ep) > .02)) continue;
    const s0 = Math.min(0, r.s0), s1 = Math.max(r.L, r.s1); W[i] = { a: va(p.a, r.u, s0), b: va(p.a, r.u, s1), ep: p.ep || q.ep }; W.splice(j, 1); v = true; break;
  } }
  return W;
}
/* un bout qui s'arrête près d'un autre mur le rejoint ; un bout qui le dépasse à peine s'y arrête */
function rejoint(W) {
  const N = [];
  W.forEach((w, i) => { const u = dir(w.a, w.b), L = hyp(w.a, w.b), E = [[w.a, [-u[0], -u[1]]], [w.b, u]].map(([m, d]) => {
    let b = 0, k = 1e9; W.forEach((q, j) => { if (i === j) return; const v = dir(q.a, q.b), c = croix(d, v); if (Math.abs(c) < .08) return; const o = [q.a[0] - m[0], q.a[1] - m[1]], t = croix(o, v) / c, s = croix(o, d) / c, tol = .12 + (w.ep + q.ep) / 2, M = hyp(q.a, q.b); if (Math.abs(t) > tol || s < -tol || s > M + tol || t < -L * .5) return; if (Math.abs(t) < k) { k = Math.abs(t); b = t; } }); return va(m, d, b); }); N.push({ ...w, a: E[0], b: E[1] }); });
  return N.filter(w => hyp(w.a, w.b) > .02);
}
/* ---------- 3. le réseau : nœuds aux croisements, plus grand tour fermé ---------- */
function reseau(W) {
  const P = [], noeud = m => { for (let i = 0; i < P.length; i++) if (hyp(P[i], m) < .02) return i; P.push(m.slice()); return P.length - 1; }, A = [], vu = new Set();
  W.forEach((w, i) => { const u = dir(w.a, w.b), L = hyp(w.a, w.b), X = [0, L];
    W.forEach((q, j) => { if (i === j) return; const v = dir(q.a, q.b), c = croix(u, v), o = [q.a[0] - w.a[0], q.a[1] - w.a[1]], M = hyp(q.a, q.b); if (Math.abs(c) > .02) { const t = croix(o, v) / c, s = croix(o, u) / c; if (t > -.01 && t < L + .01 && s > -.01 && s < M + .01) X.push(Math.max(0, Math.min(L, t))); } [q.a, q.b].forEach(m => { const z = [m[0] - w.a[0], m[1] - w.a[1]], t = sca(z, u); if (Math.abs(croix(u, z)) < .015 && t > 0 && t < L) X.push(t); }); });
    X.sort((a, b) => a - b); let p = null; X.forEach(t => { const k = noeud(va(w.a, u, t)); if (p != null && k !== p) { const c = Math.min(p, k) + '-' + Math.max(p, k); if (!vu.has(c)) { vu.add(c); A.push({ i: p, j: k, w: i }); } } p = k; }); });
  return { P, A };
}
function faces(P, A) {
  const H = [], O = P.map(() => []); A.forEach((e, k) => { [[e.i, e.j], [e.j, e.i]].forEach(([i, j]) => { const h = { i, j, k, t: Math.atan2(P[j][1] - P[i][1], P[j][0] - P[i][0]), f: -1 }; H.push(h); O[i].push(h); }); }); for (let n = 0; n < H.length; n += 2) { H[n].r = H[n + 1]; H[n + 1].r = H[n]; }
  O.forEach(L => L.sort((a, b) => a.t - b.t)); const F = []; H.forEach(h => { if (h.f >= 0) return; const f = [], n = F.length; for (let x = h; x.f < 0;) { x.f = n; f.push(x); const L = O[x.j]; x = L[(L.indexOf(x.r) + L.length - 1) % L.length]; } F.push(f); }); return { H, F };
}
function tour(P, A0) {
  let A = A0.slice(), R; for (;;) { R = faces(P, A); const pont = new Set(); for (let n = 0; n < R.H.length; n += 2) if (R.H[n].f === R.H[n + 1].f) pont.add(R.H[n].k); if (!pont.size) break; A = A.filter((e, k) => !pont.has(k)); if (!A.length) return null; }   /* bras morts et passerelles : même face des deux côtés */
  let best = null; R.F.forEach(f => {                                       /* la face extérieure d'un îlot tourne à l'envers des autres ; un nœud touché deux fois la partage */
    const pile = [], rang = new Map(); f.forEach(h => { if (rang.has(h.i)) { const n = rang.get(h.i), c = pile.splice(n); c.forEach(x => rang.delete(x.i)); juge(c); } rang.set(h.i, pile.length); pile.push(h); }); juge(pile);
    function juge(c) { if (c.length < 3) return; const s = aire(c.map(h => P[h.i])); if (!best || Math.abs(s) > Math.abs(best.s) + 1e-6) best = { s, c }; }
  });
  return best && Math.abs(best.s) >= 4 ? { pts: best.c.map(h => P[h.i]), aretes: new Set(best.c.map(h => A[h.k])) } : null;
}
function redresse(P, ferme) { const Q = P.slice(); for (let i = ferme ? 0 : 1; i < Q.length - (ferme ? 0 : 1);) { const a = Q[(i + Q.length - 1) % Q.length], b = Q[i], c = Q[(i + 1) % Q.length]; if (Q.length > (ferme ? 3 : 2) && Math.abs(croix(dir(a, b), dir(b, c))) < .012 && sca(dir(a, b), dir(b, c)) > 0) Q.splice(i, 1); else i++; } return Q; }

/* ---------- 4. du dessin au plan ---------- */
function lire(items, o) {
  o = o || {}; const B = items.filter(i => i.bloc && i.t === 'line').map(bloc), Z = items.filter(i => i.t === 'line' && i.closed && i.hf && estMur(nappe(i), B)), { S, ec } = segments(items.filter(i => Z.indexOf(i) < 0), o); ec.poches = Z.length;
  let W = Z.flatMap(i => mursPoches(nappe(i), B)); W = W.concat(murs(Z.length ? horsPoche(S, Z.flatMap(i => nappe(i).E)) : S, ec));
  B.forEach(b => {                                                         /* sous un bloc, le trait est interrompu : le mur, lui, continue */
    const u = dir(b.a, b.c), t = W.filter(w => !w.c && Math.abs(croix(dir(w.a, w.b), u)) < .03 && [b.a, b.c].some(m => ecart(m, w.a, w.b) < .04)); b.trait = t.length > 0; if (t.length) W.push({ a: b.a, b: b.c, ep: t[0].ep });
  });
  W = rejoint(fond(W)); const { P, A } = reseau(W), tr = tour(P, A), plan = { contour: null, aire: 0, epF: 0, cloisons: [], ouvertures: [], ecartes: ec }; ec.dehors = 0;
  if (tr && !o.sansContour) {
    let c = redresse(tr.pts, true); if (aire(c) < 0) c.reverse(); plan.contour = c; plan.aire = Math.abs(aire(c));   /* même sens que outlinePoly('rect') : l'intérieur à droite, comme les menuiseries l'attendent */
    const e = [...tr.aretes].map(a => ({ e: W[a.w].ep, l: hyp(P[a.i], P[a.j]) })).filter(x => x.e).sort((a, b) => a.e - b.e), l = e.reduce((s, x) => s + x.l, 0); let s = 0; e.some(x => { s += x.l; plan.epF = Math.round(x.e * 100) / 100; return s >= l / 2; });
  }
  const zone = plan.contour || o.zone || null, deg = P.map(() => 0); let R = A.filter(a => !(plan.contour && tr.aretes.has(a)));
  if (zone) R = R.filter(a => { const m = mil(P[a.i], P[a.j]); if (dedans(m, zone)) return true; if (!zone.some((p, i) => ecart(m, p, zone[(i + 1) % zone.length]) < .2)) ec.dehors++; return false; });
  /* un petit bout qui dépasse d'un croisement n'est pas une cloison */
  A.forEach(a => { deg[a.i]++; deg[a.j]++; }); R = R.filter(a => { const L = hyp(P[a.i], P[a.j]); return !(L < .3 && (deg[a.i] === 1 || deg[a.j] === 1) && (deg[a.i] > 1 || deg[a.j] > 1)); });
  /* arêtes bout à bout : une seule cloison, avec ses angles */
  const bouts = P.map(() => []); R.forEach(a => { bouts[a.i].push(a); bouts[a.j].push(a); }); const sur = i => plan.contour && [...tr.aretes].some(a => a.i === i || a.j === i), fait = new Set(), ep = a => W[a.w].ep;
  const suite = (a, n) => { if (sur(n)) return null; const L = bouts[n].filter(x => x !== a && !fait.has(x)); const droit = L.filter(x => x.w === a.w); if (droit.length) return droit[0]; return bouts[n].length === 2 && L.length === 1 && Math.abs(ep(L[0]) - ep(a)) < .02 ? L[0] : null; };
  R.forEach(a => { if (fait.has(a)) return; fait.add(a); const N = [a.i, a.j]; [1, 0].forEach(f => { for (let c = a; ;) { const n = f ? N[N.length - 1] : N[0], x = suite(c, n); if (!x) break; fait.add(x); const m = x.i === n ? x.j : x.i; if (f) N.push(m); else N.unshift(m); c = x; if (N[0] === N[N.length - 1]) break; } }); const pts = redresse(N.map(i => P[i]), false); plan.cloisons.push({ pts, ep: ep(a) }); });
  plan.cloisons = plan.cloisons.filter(c => c.pts.length > 1 && c.pts.reduce((s, p, i) => i ? s + hyp(p, c.pts[i - 1]) : 0, 0) > .25);
  /* une cloison s'arrête au nu intérieur de la façade, pas dans son axe */
  if (plan.contour) { const h = (plan.epF || .16) / 2, C = plan.contour; plan.cloisons.forEach(c => { [[0, 1], [c.pts.length - 1, c.pts.length - 2]].forEach(([i, j]) => { const p = c.pts[i]; if (hyp(c.pts[0], c.pts[c.pts.length - 1]) < .01) return; C.some((a, k) => { const b = C[(k + 1) % C.length]; if (ecart(p, a, b) > .02) return false; const u = dir(p, c.pts[j]), s = Math.abs(croix(dir(a, b), u)); if (s > .2 && hyp(p, c.pts[j]) > h / s + .1) c.pts[i] = va(p, u, h / s); return true; }); }); }); }
  B.forEach(b => { b.facade = plan.contour ? plan.contour.some((p, i) => ecart(b.o, p, plan.contour[(i + 1) % plan.contour.length]) < .12) : false; plan.ouvertures.push(b); });
  return plan;
}

/* ---------- 5. du plan au bâtiment ---------- */
const cm = v => Math.round(v * 100), texte = L => L.map(p => cm(p[0]) + ',' + cm(p[1])).join(' '), lu = s => partParse(s);
/* une porte dans une cloison ; à deux vantaux : deux portes côte à côte, gonds dehors. BPO : hinge 0 = gonds au début du segment,
   swing 1 = le vantail tourne vers +normale (-uz, ux) quand les gonds sont au début, vers -normale quand ils sont à la fin */
function porteCloison(L, b, M) {
  let best = null; L.forEach(c => { const v = lu(c.verts); for (let s = 0; s + 1 < v.length; s++) { if (Math.abs(croix(dir(v[s], v[s + 1]), dir(b.a, b.c))) > .05) continue; const d = ecart(b.o, v[s], v[s + 1]); if (d < .2 && (!best || d < best.d)) best = { d, c, s, p: v[s], q: v[s + 1] }; } }); if (!best) return false;
  const u = dir(best.p, best.q), l = hyp(best.p, best.q), t = m => sca([m[0] - best.p[0], m[1] - best.p[1]], u) / l, n = [-u[1], u[0]], cote = b.n ? sca(b.n, n) > 0 : true, fin = t(b.a) > t(b.c), pose = (x, w, h) => best.c.doors.push({ s: best.s, t: x, w: cm(w), hinge: h ? 1 : 0, swing: cote !== h ? 1 : 0, open: 80 });
  if (M.deux) { const q = b.w / 4 / l; pose(t(b.o) - q, b.w / 2, false); pose(t(b.o) + q, b.w / 2, true); } else pose(t(b.o), b.w, fin); return true;
}
/* une menuiserie de façade ; en 3D, op.flip fait faire un demi-tour à la porte (gonds ET côté d'ouverture), op.swingOut la rabat de l'autre côté */
function baie(b, M, etage) {
  let best = null; IM_EDGES.forEach(e => { if ((e.floor | 0) !== etage + 1 || Math.abs(croix(dir(e.a, e.b), dir(b.a, b.c))) > .05) return; const d = ecart(b.o, e.a, e.b); if (d < .45 && (!best || d < best.d)) best = { d, e }; }); if (!best) return null;
  const e = best.e, u = dir(e.a, e.b), l = hyp(e.a, e.b), t = m => sca([m[0] - e.a[0], m[1] - e.a[1]], u) / l, op = { kind: M.kind, cfgId: '', fac: e.o, floor: e.floor | 0, seg: e.seg || 0, pos: Math.round(t(b.o) * 1e4) / 100, sill: 0, off: 0, flip: 0 };
  const P = { id: M.id, kind: M.kind, l: M.l, w: cm(b.w), h: M.h, sill: M.sill, pov: M.pov }; if (M.kind === 'porte' && b.n) { const fin = t(b.a) > t(b.c), ext = sca(b.n, [e.nX || 0, e.nZ || 0]) > 0; if (fin && !M.deux) op.flip = 1; if (ext !== !!op.flip) op.swingOut = 1; }
  imOpPreset(op, imMenuisCfg(P)); return op;
}
/* l'épaisseur des façades dessinées à deux traits passe par une configuration de mur, comme le fait l'import d'un plan scanné */
function murDuPlan(ep) {
  const e = cm(ep); if (!e || Math.abs(e - 16) < 2 || typeof cfgLoad !== 'function') return; const nom = 'Mur du plan (' + e + ' cm)', L = cfgLoad(); let c = L.filter(x => x.mode === 'mur' && x.name === nom)[0];
  if (!c) { const p = copie(PM); Object.assign(p, { finExt: 1.5, isoExtOn: 0, isoIntOn: 0, finInt: 1.3, core: Math.max(5, e - 2.8) }); c = { id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: nom, mode: 'mur', label: 'Mur', params: p, finish: null, date: new Date().toLocaleDateString('fr-FR') }; L.unshift(c); cfgStore(L); try { cfgRender(); } catch (x) { } }
  IM_EDGES.forEach(d => { PIM.wallCfg[d.o + '|' + (d.floor | 0) + '|' + (d.seg || 0)] = c.id; }); if (typeof _IMW_CACHE !== 'undefined') _IMW_CACHE = {}; build();
}
const copie = o => JSON.parse(JSON.stringify(o));
function applique(plan, o) {
  const R = { cloisons: 0, portes: 0, fenetres: 0, perdues: 0 }, et = o.neuf ? 0 : o.etage | 0;
  if (o.neuf) {
    /* le bâtiment qu'on remplace entre d'abord dans l'historique : un seul Ctrl+Z le rend */
    if (typeof BRANCH !== 'undefined') BRANCH = 'generiques'; selectCat('maison'); refreshView(); undoCommitNow(); imImmeublePreset(true); imMaisonPreset(true);
    Object.assign(PIM, { shape: 'libre', verts: texte(plan.contour), nFloors: 1, heights: [270], partitions: [], imOpenings: [], tremies: [], terrasses: [], wallCfg: {}, dalleCfg: {}, partFloor: 0 }); build(); murDuPlan(plan.epF);
  } else { undoCommitNow(); PIM.partitions = PIM.partitions || []; PIM.imOpenings = PIM.imOpenings || []; }
  const deja = PIM.partitions.filter(p => (p.floor | 0) === et), pareil = (a, b) => (o.murs || []).some(m => Math.abs(croix(dir(m.a, m.b), dir(a, b))) < .05 && ecart(a, m.a, m.b) < Math.max(.12, m.ep / 2 + .05) && ecart(b, m.a, m.b) < Math.max(.12, m.ep / 2 + .05)), neuves = [];
  plan.cloisons.forEach(c => {                                             /* sur un bâtiment ouvert, un trait qui repasse sur un mur existant ne le double pas */
    let L = [[]]; if (o.neuf) L = [c.pts]; else c.pts.forEach((p, i) => { if (!i) { L[0].push(p); return; } if (pareil(c.pts[i - 1], p)) { L.push([p]); return; } L[L.length - 1].push(p); });
    L.filter(l => l.length > 1).forEach(pts => { const e = c.ep ? Math.max(4, cm(c.ep)) : PIM.partThick || 7, n = { floor: et, verts: texte(pts), type: c.ep ? e >= 20 ? 'refend' : e >= 10 ? 'brique' : 'placo' : PIM.partType || 'placo', thick: e, height: 0, doors: [] }; PIM.partitions.push(n); neuves.push(n); R.cloisons++; });
  });
  plan.ouvertures.forEach(b => {
    const M = T.modeles().filter(m => m.id === b.m)[0]; if (!M) { R.perdues++; return; } const op = b.facade || !porteCloisonPossible(M, b) ? baie(b, M, et) : null;
    if (op) { PIM.imOpenings.push(op); R[M.kind === 'porte' ? 'portes' : 'fenetres']++; } else if (M.battant && porteCloison(neuves.concat(deja), b, M)) R.portes++; else { const f = baie(b, M, et); if (f) { PIM.imOpenings.push(f); R[M.kind === 'porte' ? 'portes' : 'fenetres']++; } else R.perdues++; }
  });
  build(); if (o.neuf) { try { buildCatList(); } catch (e) { } } refreshView(); undoCommitNow(); DIRTY = true; return R;
}
/* sans contour dessiné, une façade du bâtiment ouvert passe avant une cloison si elle est plus proche */
function porteCloisonPossible(M, b) { if (!M.battant) return false; const f = IM_EDGES.reduce((d, e) => Math.min(d, Math.abs(croix(dir(e.a, e.b), dir(b.a, b.c))) < .05 ? ecart(b.o, e.a, e.b) : 9), 9); return f > .2; }

/* ---------- 6. pocher : la zone fermée autour d'un point ----------
   Un pochage est une annotation de BPO comme une autre : {t:'line', closed:1, pts, bulge, holes, holeBulge, hf (le motif), poche:1}.
   Tous les traits bornent une zone, main levée et tiretés compris ; d'une menuiserie, seuls comptent les quatre bords de son ouverture. */
const JEU = .003, MINCE = .8, PAS_ARC = Math.PI / 36;                       /* deux points à moins de JEU n'en font qu'un ; un mur poché fait moins de MINCE */
function bornes(items) {
  const S = [], O = [], add = (a, b, arc, main) => { if (hyp(a, b) > 1e-4) S.push({ a, b, arc, main }); };
  items.forEach(it => {
    if (it.bloc) { const q = it.bloc.p.map(i => it.pts[i]); O.push([q[0], q[1], q[3], q[2]]); [[0, 1], [2, 3], [0, 2], [1, 3]].forEach(([i, j]) => add(q[i], q[j])); return; }
    if (it.t === 'text' || it.poche || it.cote || it.arr) return;
    T._.prims(it).forEach(p => { if (!p.r) return add([p.x1, p.z1], [p.x2, p.z2], null, it.main); const n = Math.max(2, Math.ceil(Math.abs(p.dt) / PAS_ARC - 1e-6)), at = i => { const t = p.t0 + p.dt * i / n; return [p.cx + p.r * Math.cos(t), p.cz + p.r * Math.sin(t)]; }, arc = { c: [p.cx, p.cz], r: p.r }; for (let i = 0; i < n; i++) add(at(i), at(i + 1), arc); });
  });
  return { S, O };
}
/* points confondus à JEU près */
function semis() { const P = [], H = new Map(), k = v => Math.floor(v / JEU); return { P, trouve(m) { const x = k(m[0]), y = k(m[1]); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const n of H.get((x + i) + ':' + (y + j)) || []) if (hyp(P[n], m) < JEU) return n; return -1; }, met(m) { let n = this.trouve(m); if (n < 0) { n = P.push(m.slice()) - 1; const c = k(m[0]) + ':' + k(m[1]); if (H.has(c)) H.get(c).push(n); else H.set(c, [n]); } return n; } }; }
/* un petit jeu n'ouvre pas une zone : un bout libre se prolonge jusqu'au trait voisin, ou rejoint un autre bout libre */
function bouche(S, tol, tolMain) {
  const N = semis(), nb = [], E = []; S.forEach(s => [s.a, s.b].forEach(m => { const n = N.met(m); nb[n] = (nb[n] || 0) + 1; }));
  S.forEach((s, i) => [[s.a, s.b], [s.b, s.a]].forEach(([m, q]) => { if (nb[N.trouve(m)] === 1 && !S.some((o, j) => j !== i && ecart(m, o.a, o.b) < JEU)) E.push({ m, d: dir(q, m), i, tol: s.main ? tolMain : tol }); }));
  const plus = []; E.forEach(e => {
    let k = e.tol, b = null; S.forEach((o, j) => { if (j === e.i) return; const v = dir(o.a, o.b), c = croix(e.d, v); if (Math.abs(c) < .05) return; const w = [o.a[0] - e.m[0], o.a[1] - e.m[1]], t = croix(w, v) / c, s = croix(w, e.d) / c; if (t > 0 && t < k && s > -JEU && s < hyp(o.a, o.b) + JEU) { k = t; b = va(e.m, e.d, t); } });
    E.forEach(f => { const d = hyp(e.m, f.m); if (f !== e && d < k) { k = d; b = f.m; } }); if (b) plus.push({ a: e.m, b });
  }); S.push(...plus);
}
/* le dessin découpé en zones ; tol : le jeu toléré, en mètres */
function graphe(items, tol, tolMain) {
  const { S, O } = bornes(items); bouche(S, tol || 0, tolMain || tol || 0); const N = semis(), X = S.map(s => [0, hyp(s.a, s.b)]), U = S.map(s => dir(s.a, s.b)), B = S.map(s => [Math.min(s.a[0], s.b[0]) - JEU, Math.max(s.a[0], s.b[0]) + JEU, Math.min(s.a[1], s.b[1]) - JEU, Math.max(s.a[1], s.b[1]) + JEU]), R = S.map((s, i) => i).sort((i, j) => B[i][0] - B[j][0]);
  S.forEach(s => { N.met(s.a); N.met(s.b); });
  R.forEach((i, r) => { for (let n = r + 1; n < R.length; n++) { const j = R[n]; if (B[j][0] > B[i][1]) break; if (B[j][2] > B[i][3] || B[j][3] < B[i][2]) continue;
    const p = S[i], q = S[j], u = U[i], v = U[j], c = croix(u, v), o = [q.a[0] - p.a[0], q.a[1] - p.a[1]]; if (Math.abs(c) > 1e-3) { const t = croix(o, v) / c, s = croix(o, u) / c; if (t > -JEU && t < X[i][1] + JEU && s > -JEU && s < X[j][1] + JEU) { X[i].push(t); X[j].push(s); } }
    [[i, q], [j, p]].forEach(([k, z]) => [z.a, z.b].forEach(m => { const w = [m[0] - S[k].a[0], m[1] - S[k].a[1]], t = sca(w, U[k]); if (Math.abs(croix(U[k], w)) < JEU && t > 0 && t < X[k][1]) X[k].push(t); })); } });
  let A = []; const vu = new Set(), P = N.P; S.forEach((s, i) => { const L = X[i][1]; let p = -1; X[i].map(t => Math.max(0, Math.min(L, t))).sort((a, b) => a - b).forEach(t => { const n = N.met(t === 0 ? s.a : t === L ? s.b : va(s.a, U[i], t)); if (p >= 0 && n !== p) { const c = Math.min(p, n) + '-' + Math.max(p, n); if (!vu.has(c)) { vu.add(c); A.push({ i: p, j: n, arc: s.arc }); } } p = n; }); });
  /* bras morts, puis passerelles : même zone des deux côtés */
  const nb = P.map(() => 0), V = P.map(() => []), mort = new Set(); A.forEach(e => { nb[e.i]++; nb[e.j]++; V[e.i].push(e); V[e.j].push(e); }); const Q = P.map((p, i) => i).filter(i => nb[i] === 1); while (Q.length) { const n = Q.pop(), e = V[n].find(x => !mort.has(x)); if (!e) continue; mort.add(e); [e.i, e.j].forEach(m => { if (--nb[m] === 1) Q.push(m); }); } A = A.filter(e => !mort.has(e));
  let F; for (;;) { const r = faces(P, A), pont = new Set(); for (let n = 0; n < r.H.length; n += 2) if (r.H[n].f === r.H[n + 1].f) pont.add(r.H[n].k); F = r.F; if (!pont.size) break; A = A.filter((e, k) => !pont.has(k)); }
  const pere = P.map((p, i) => i), chef = i => { while (pere[i] !== i) i = pere[i] = pere[pere[i]]; return i; }; A.forEach(e => { pere[chef(e.i)] = chef(e.j); });
  const L = F.map((f, n) => { const pts = f.map(h => P[h.i]); return { n, f, pts, s: aire(pts), lot: chef(f[0].i) }; }), iles = L.filter(b => b.s < -1e-4);
  return { P, A, O, L, pleines: L.filter(b => b.s > 1e-4), iles };
}
/* une zone : son tour et les îlots posés dedans */
function zone(g, b) { if (b.z) return b.z; const D = g.iles.filter(i => i.lot !== b.lot && dedans(i.pts[0], b.pts)), trous = D.filter(i => !D.some(k => k !== i && k.lot !== i.lot && dedans(i.pts[0], k.pts))); return b.z = { b, trous, pts: b.pts, s: trous.reduce((s, t) => s + t.s, b.s), per: [b, ...trous].reduce((s, t) => s + tourDe(t.pts), 0), dans: p => dedans(p, b.pts) && !trous.some(t => dedans(p, t.pts)) }; }
const tourDe = Q => Q.reduce((s, p, i) => s + hyp(p, Q[(i + 1) % Q.length]), 0);
function zoneAu(g, p) { if (g.O.some(o => dedans(p, o))) return null; let b = null; g.pleines.forEach(x => { if ((!b || x.s < b.s) && dedans(p, x.pts)) b = x; }); return b ? zone(g, b) : null; }
/* un point franchement dans la zone */
function coeur(z) { const L = z.pts.map((p, i) => [p, z.pts[(i + 1) % z.pts.length]]).sort((a, b) => hyp(...b) - hyp(...a)); for (const h of [.03, .01, .002]) for (const [a, b] of L.slice(0, 12)) { const u = dir(a, b), m = mil(a, b), q = [m[0] - u[1] * h, m[1] + u[0] * h]; if (z.dans(q)) return q; } return null; }
/* tour d'une zone au format des annotations : cordes d'un même arc refondues en arcs d'au plus 90 degrés, points alignés fondus */
function contour(g, b) {
  const C = b.f.map(h => ({ a: g.P[h.i], b: g.P[h.j], arc: g.A[h.k].arc })), suite = (x, y) => x.arc || y.arc ? x.arc === y.arc : Math.abs(croix(dir(x.a, x.b), dir(y.a, y.b))) < 2e-3 && sca(dir(x.a, x.b), dir(y.a, y.b)) > 0; let k = C.findIndex((c, i) => !suite(C[(i + C.length - 1) % C.length], c)); if (k < 0) k = 0;
  const G = []; for (let i = 0; i < C.length; i++) { const c = C[(k + i) % C.length], d = G[G.length - 1]; if (d && suite(d[d.length - 1], c)) d.push(c); else G.push([c]); }
  const pts = [], bulge = [], r5 = p => [+p[0].toFixed(5), +p[1].toFixed(5)]; G.forEach(d => { const a = d[0].a, arc = d[0].arc; if (!arc) { pts.push(r5(a)); bulge.push(0); return; }
    const an = m => Math.atan2(m[1] - arc.c[1], m[0] - arc.c[0]), dt = d.reduce((s, c) => { let e = an(c.b) - an(c.a); while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI; return s + e; }, 0), n = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-6)), t0 = an(a); for (let i = 0; i < n; i++) { const t = t0 + dt * i / n; pts.push(r5(i ? [arc.c[0] + arc.r * Math.cos(t), arc.c[1] + arc.r * Math.sin(t)] : a)); bulge.push(-Math.tan(dt / n / 4)); } });
  return { pts, bulge: bulge.some(v => v) ? bulge : null };
}
function remplit(g, z, base) { const c = contour(g, z.b), it = { t: 'line', closed: 1, pts: c.pts, ...base, poche: 1 }; if (c.bulge) it.bulge = c.bulge; if (z.trous.length) { const H = z.trous.map(t => contour(g, t)); it.holes = H.map(h => h.pts); if (H.some(h => h.bulge)) it.holeBulge = H.map(h => h.bulge); } return it; }
/* relire une surface remplie, d'ici ou de la vue en plan : ses bords en segments, trous compris */
const nappes = new WeakMap();
function nappe(it) {
  let n = nappes.get(it); if (n) return n; const T1 = [it].concat((it.holes || []).map((h, i) => ({ t: 'line', closed: 1, pts: h, bulge: it.holeBulge && it.holeBulge[i] || null }))), E = [], B = T1.map(x => { const Q = []; coule(T._.prims(x), true).forEach(p => (p.r ? cordes(p) : [[[p.x1, p.z1], [p.x2, p.z2]]]).forEach(([a, b]) => { Q.push(a); E.push({ a, b, it, c: p.r ? 1 : 0, o: p }); })); return Q; });
  n = { E, s: B.reduce((s, Q, i) => s + (i ? -1 : 1) * Math.abs(aire(Q)), 0), per: B.reduce((s, Q) => s + tourDe(Q), 0), dans: p => dedans(p, B[0]) && !B.slice(1).some(Q => dedans(p, Q)) }; nappes.set(it, n); return n;
}
const dansPoche = (it, p) => !!it.hf && nappe(it).dans(p);
/* une bande longue et mince est un mur : sa surface et son tour donnent sa longueur et son épaisseur */
function bande(z) { const h = z.per / 2, d = h * h - 4 * z.s, r = Math.sqrt(Math.max(0, d)); return { L: (h + r) / 2, e: (h - r) / 2 }; }
function estMur(z, B) { const { L, e } = bande(z); return e > .03 && e < MINCE && (L > 1.6 * e || (B || []).some(b => z.E && z.E.some(s => jambage(s, b)))); }
/* le bord de l'ouverture d'une menuiserie : un bout de mur, jamais une face */
function jambage(s, b) { const u = dir(b.a, b.c), t = b.ep / 2 + .03; return b.ep > 0 && Math.abs(sca(dir(s.a, s.b), u)) < .1 && [b.a, b.c].some(m => hyp(mil(s.a, s.b), m) < t && Math.abs(sca([s.a[0] - m[0], s.a[1] - m[1]], u)) < .03); }
/* toutes les zones qui sont des murs ; des bandes côte à côte sur leur longueur (marches, lames) n'en sont pas */
function zonesMurs(g) {
  const M = g.pleines.map(b => zone(g, b)).filter(z => { const { L, e } = bande(z); if (!(e > .03 && e < .62 && L > .1)) return false; const c = coeur(z); return c && !g.O.some(o => dedans(c, o)); }), rang = new Map(); M.forEach((z, i) => [z.b, ...z.trous].forEach(t => rang.set(t.n, i)));
  const commun = M.map(() => new Map()); M.forEach((z, i) => [z.b, ...z.trous].forEach(t => t.f.forEach(h => { const j = rang.get(h.r.f); if (j != null && j !== i) commun[i].set(j, (commun[i].get(j) || 0) + hyp(g.P[h.i], g.P[h.j])); })));
  return M.filter((z, i) => ![...commun[i]].some(([j, l]) => l > .5 * Math.min(bande(z).L, bande(M[j]).L) && l > 1.2 * bande(z).e));
}
/* une menuiserie posée ouvre le pochage de son mur ; ôtée, elle le referme. o : le milieu de l'ouverture */
function repoche(items, o, ote) {
  const V = items.filter(i => i.poche); if (!V.length) return items; const g = graphe(items, .01), base = q => { const { col, lw, ls, arr, floor, hf } = q; return { col, lw, ls, arr, floor, hf }; };
  if (!ote) return items.flatMap(q => { if (!q.poche || !dansPoche(q, o)) return [q]; const s = nappe(q).s, vide = g.O.reduce((x, r) => x + (dedans(o, r) ? Math.abs(aire(r)) : 0), 0), Z = g.pleines.map(b => zone(g, b)).filter(z => { const c = coeur(z); return c && dansPoche(q, c) && !g.O.some(r => dedans(c, r)); }), t = Z.reduce((x, z) => x + z.s, 0); return Z.length && t < s + .02 && t > s - 1.3 * vide - .02 ? Z.map(z => remplit(g, z, base(q))) : [q]; });
  const z = zoneAu(g, o); if (!z) return items; const L = V.filter(q => { const c = nappe(q).E.some(e => { const u = dir(e.a, e.b), m = mil(e.a, e.b); return z.dans([m[0] - u[1] * .004, m[1] + u[0] * .004]) && dansPoche(q, [m[0] - u[1] * .004, m[1] + u[0] * .004]) || z.dans([m[0] + u[1] * .004, m[1] - u[0] * .004]) && dansPoche(q, [m[0] + u[1] * .004, m[1] - u[0] * .004]); }); return c; });
  if (!L.length || L.reduce((s, q) => s + nappe(q).s, 0) < .5 * z.s) return items; let mis = false; return items.flatMap(q => { if (L.indexOf(q) < 0) return [q]; if (mis) return []; mis = true; return [remplit(g, z, base(q))]; });
}
/* ---------- 7. un mur poché, lu sans deviner : les bords de la zone sont ses deux faces ---------- */
function mursPoches(n, B) {
  const S = n.E, W = [], pris = S.map(() => []), libre = (i, a, b) => pris[i].every(p => Math.min(b, p[1]) - Math.max(a, p[0]) < .3 * (b - a)), C = [], bout = S.map(s => B.some(b => jambage(s, b)));
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { if (bout[i] || bout[j]) continue; const r = parallele(S[i], S[j]); if (!r) continue; const e = Math.abs(r.d), o = r.r1 - r.r0; if (e < .03 || e > MINCE || o < (S[i].c && S[j].c ? .5 * Math.min(r.L, r.s1 - r.s0) : Math.min(.8 * e, .04))) continue; const m = va(S[i].a, r.u, (r.r0 + r.r1) / 2), c = f => [m[0] - r.u[1] * r.d * f, m[1] + r.u[0] * r.d * f]; if (o < .8 * e && !bout.some(Boolean) || ![.1, .5, .9].every(f => n.dans(c(f)))) continue; C.push({ i, j, e, r }); }
  C.sort((a, b) => a.e - b.e).forEach(({ i, j, e, r }) => { const p = S[i], q = S[j], u = r.u, rev = parallele(q, p); if (!libre(i, r.r0, r.r1) || !libre(j, rev.r0, rev.r1)) return; pris[i].push([r.r0, r.r1]); pris[j].push([rev.r0, rev.r1]);
    const g = 1.7 * e, s0 = Math.abs(r.s0) < g ? r.s0 / 2 : r.r0, s1 = Math.abs(r.s1 - r.L) < g ? (r.s1 + r.L) / 2 : r.r1, m = [-u[1] * r.d / 2, u[0] * r.d / 2], at = s => { const x = va(p.a, u, s); return [x[0] + m[0], x[1] + m[1]]; }; W.push({ a: at(s0), b: at(s1), ep: e, c: p.c && q.c }); });
  return W;
}
/* les traits qui bordent un pochage sont déjà lus : on ne garde que ce qui en dépasse */
function horsPoche(S, E) {
  const suit = (s, e) => e.c && Math.abs(e.o.r - s.o.r) < .02 && hyp([e.o.cx, e.o.cz], [s.o.cx, s.o.cz]) < .02 && ecart(mil(s.a, s.b), e.a, e.b) < .06 + .012 * s.o.r;
  return S.flatMap(s => { if (s.c) return E.some(e => suit(s, e)) ? [] : [s]; const L = hyp(s.a, s.b), u = dir(s.a, s.b), I = []; E.forEach(e => { const r = parallele(s, e); if (r && Math.abs(r.d) < .02 && r.r1 > r.r0) I.push([r.r0, r.r1]); }); if (!I.length) return [s]; const R = []; let t = 0; I.sort((a, b) => a[0] - b[0]).concat([[L, L]]).forEach(([a, b]) => { if (a - t > .3) R.push({ ...s, a: va(s.a, u, t), b: va(s.a, u, a) }); t = Math.max(t, b); }); return R; });
}

Object.assign(T, { lire, applique, bloc, graphe, zoneAu, zonesMurs, coeur, remplit, repoche, dansPoche });
})();
