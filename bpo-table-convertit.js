/* bpo-table-convertit.js — LE DESSIN DE LA TABLE DEVIENT DES ÉLÉMENTS BPO (29/12/2026, demande d'AL).
   lire(items, o)     : des traits au plan {contour, aire, epF, cloisons, ouvertures, ecartes} ; géométrie pure, rien de BPO n'y est lu.
   applique(plan, o)  : du plan au bâtiment : o.neuf crée une maison d'un niveau, sinon on ajoute au bâtiment ouvert, au niveau o.etage.
   CE QUI EST UN MUR
   - un trait droit ou un arc, en trait continu : c'est l'AXE du mur ; deux traits parallèles à moins de 50 cm : ce sont ses deux FACES,
     et leur écart donne l'épaisseur ;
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
function segments(items, o) {
  const S = [], ec = { tiret: 0, main: 0, autre: 0 }, prims = T._.prims;
  items.forEach(it => {
    if (it.bloc || it.t === 'text') return; if (it.ls && it.ls !== 'plain') { ec.tiret++; return; } if (it.main) { ec.main++; return; }
    if (it.arr || it.hf || (it.t !== 'line' && it.t !== 'circle') || (it.t === 'circle' && it.r < .8)) { ec.autre++; return; } if (o.lw && (it.lw || 2) < o.lw - .02) { ec.autre++; return; }
    prims(it).forEach(p => {
      if (!p.r) { S.push({ a: [p.x1, p.z1], b: [p.x2, p.z2], it }); return; }
      const n = Math.max(2, Math.ceil(Math.abs(p.dt) / (Math.PI / 12) - 1e-6)), at = i => { const t = p.t0 + p.dt * i / n; return [p.cx + p.r * Math.cos(t), p.cz + p.r * Math.sin(t)]; }; for (let i = 0; i < n; i++) S.push({ a: at(i), b: at(i + 1), it, c: 1 });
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
  o = o || {}; const { S, ec } = segments(items, o); let W = murs(S, ec); const B = items.filter(i => i.bloc && i.t === 'line').map(bloc);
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

Object.assign(T, { lire, applique, bloc });
})();
