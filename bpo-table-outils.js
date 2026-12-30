/* bpo-table-outils.js — LES OUTILS AU POINT DE LA TABLE À DESSIN (30/12/2026), greffés sur bpo-table-dessin.js :
   polyligne (segments et arcs tangents), spline, arc, rectangle, cercle, ellipse, flèche, nuage, texte ; choisir, déplacer, tourner,
   modifier ; cotes ; dessin importé, mis à l'échelle ; couleur et type de trait de chaque stylo.
   RÈGLES
   - tout ce qui est tracé reste une annotation de BPO, au même format : la vue en plan la montre et la modifie sans ce module.
     Une spline est une suite d'arcs tangents (bulge) ; spl = {n, i} dit lesquels de ses points sont ceux qu'on a cliqués.
     Une cote est une ligne entre les deux points mesurés : cote = {d : l'écart de la ligne de cote, s : 'h', 'v' ou rien, r : un rayon}.
     Sa valeur n'est jamais enregistrée, elle se relit sur les points : elle suit donc ce qu'on déplace, et l'unité des Préférences ;
   - un outil en main garde la feuille ; Échap lâche ce qu'on trace, puis l'outil ; clic droit et Entrée terminent ;
   - toute longueur se tape au clavier pendant le geste (le cadre de cote de la table) ;
   - le dessin importé reste dans ce navigateur (IndexedDB BPO_TABLE), un par niveau ; il ne va ni dans la scène ni sur un serveur. */
(function () {
'use strict';
const API = window.BPO_tabledessin; if (!API || !API._ || !API._.enItem) return;
const K = API._, { T, P, G, el, toE, toM, sale } = K, D = document, TAU = Math.PI * 2, DEG = 180 / Math.PI, ORANGE = '#d95f0e', POLICE = 'Jost, Futura, "Century Gothic", system-ui, sans-serif';
const hyp = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), borne = (v, a, b) => Math.max(a, Math.min(b, v)), croix = (a, b) => a[0] * b[1] - a[1] * b[0], sca = (a, b) => a[0] * b[0] + a[1] * b[1];
const vers = (a, b) => { const L = hyp(a, b) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; }, plus = (a, u, s) => [a[0] + u[0] * s, a[1] + u[1] * s], mil = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], rond = q => [+q[0].toFixed(6), +q[1].toFixed(6)];
const tourne = (q, c, a) => { const x = q[0] - c[0], y = q[1] - c[1], C = Math.cos(a), S = Math.sin(a); return [c[0] + x * C - y * S, c[1] + x * S + y * C]; }, fr = s => typeof window.trI18N === 'function' ? window.trI18N(s) : s, etat = () => JSON.stringify(T.items);
const FIN = .68, svg = d => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';       /* FIN : une cote se trace au 0,18 mm */
let O = null;                                                             /* l'outil en main : L, les points posés ; V, le point visé ; force, la longueur tapée */

/* ==================== viser ==================== */
/* un bout, un croisement ; sinon une direction franche depuis le point d'avant ; sinon le pas de la feuille. Alt : rien de tout cela. Maj : à l'équerre */
function vise(p, e, de, propres, dirs) {
  const k = T.vue.k, m = toM([borne(p[0], P.x, P.x + P.w), borne(p[1], P.y, P.y + P.h)]), alt = e && e.altKey, maj = e && e.shiftKey, aim = T.aimant && !alt, V = { m, cale: false, guides: [] }; let q = null;
  if (aim) { let d = 11 / k; (propres || []).forEach(x => { const f = hyp(x, m); if (f < d) { d = f; q = x; } }); q = q || K.accroche(m, 11); }
  if (q && !(maj && de)) { V.m = q.slice(); V.cale = true; if (O.force && de && hyp(de, q) > 1e-9) { V.m = plus(de, vers(de, q), O.force); V.cale = false; } return V; }
  const PTS = aim ? K.points().concat(propres || []) : [];
  if (!de) { [0, 1].forEach(i => { let d = 6 / k, b = null; PTS.forEach(x => { const f = Math.abs(x[i] - m[i]); if (f < d) { d = f; b = x; } }); if (b) V.guides.push(b); m[i] = b ? b[i] : alt ? m[i] : K.arrondi(m[i]); }); return V; }
  let a = Math.atan2(m[1] - de[1], m[0] - de[0]), L = hyp(m, de), franc = false;
  if (aim || maj) { const C = []; for (let i = 0; i < 8; i += maj ? 2 : 1) C.push(i * Math.PI / 4); if (!maj) (dirs || []).forEach(t => { for (let i = 0; i < 4; i++) C.push(t + i * Math.PI / 2); }); let d = maj ? 9 : 3.5 / DEG, b = null; C.forEach(t => { const f = Math.abs(Math.atan2(Math.sin(a - t), Math.cos(a - t))); if (f < d) { d = f; b = t; } }); if (b != null) { a = b; franc = true; } }
  const u = [Math.cos(a), Math.sin(a)].map(v => Math.abs(v) < 1e-12 ? 0 : v); if (franc) L = Math.max(0, sca([m[0] - de[0], m[1] - de[1]], u)); let g = null;
  if (franc) { let d = 7 / k; PTS.forEach(x => { const w = [x[0] - de[0], x[1] - de[1]], s = sca(w, u); if (s > 1e-6 && Math.abs(s - L) < d) { d = Math.abs(s - L); g = x; } }); if (g) { L = sca([g[0] - de[0], g[1] - de[1]], u); V.guides.push(g); } }
  if (!g && !alt) L = K.arrondi(L); if (O.force) { L = O.force; V.guides = []; } V.m = plus(de, u, L); V.franc = franc; return V;
}

/* ==================== tracer : arcs tangents, splines ==================== */
const droit = (a, b) => ({ x1: a[0], z1: a[1], x2: b[0], z2: b[1] }), arcK = (a, b, k) => Math.abs(k) < 1e-3 ? droit(a, b) : K.arcDe(a, b, k);
/* l'arc qui part de a dans la direction t et arrive en b */
const arcTg = (a, t, b) => { const c = [b[0] - a[0], b[1] - a[1]]; return arcK(a, b, -Math.tan(borne(Math.atan2(croix(t, c), sca(t, c)), -3.05, 3.05) / 2)); };
const sortie = p => { if (!p.r) return vers([p.x1, p.z1], [p.x2, p.z2]); const t = p.t0 + p.dt, s = Math.sign(p.dt); return [-Math.sin(t) * s, Math.cos(t) * s]; };
/* deux arcs tangents entre a (direction t) et b (direction v) */
function biarc(a, t, b, v) {
  const w = [b[0] - a[0], b[1] - a[1]], s = [t[0] + v[0], t[1] + v[1]], c = sca(w, s), D1 = 2 * (1 - sca(t, v)), W = sca(w, w); if (W < 1e-14) return []; let d;
  if (D1 > 1e-9) d = (-c + Math.sqrt(Math.max(0, c * c + D1 * W))) / D1; else { const q = sca(w, v); if (Math.abs(q) < 1e-9) return [droit(a, b)]; d = W / (4 * q); }
  const m = [(a[0] + b[0] + d * (t[0] - v[0])) / 2, (a[1] + b[1] + d * (t[1] - v[1])) / 2]; if (hyp(m, a) < 1e-7 || hyp(m, b) < 1e-7) return [arcTg(a, t, b)];
  const f = [b[0] - m[0], b[1] - m[1]]; return [arcTg(a, t, m), arcK(m, b, -Math.tan(borne(Math.atan2(croix(f, v), sca(f, v)), -3.05, 3.05) / 2))];
}
/* une courbe donnée par ses points et ses directions */
const courbe = (Q, U, ferme) => { const S = []; for (let i = 0; i < Q.length - (ferme ? 0 : 1); i++) S.push(...biarc(Q[i], U[i], Q[(i + 1) % Q.length], U[(i + 1) % Q.length])); return S; };
/* une spline par les points C : Catmull-Rom centripète (elle ne boucle pas entre deux points serrés), rendue en arcs tangents */
function spline(C, ferme) {
  const n = C.length, d = (a, b) => Math.sqrt(hyp(a, b)) || 1e-6, Q = [], U = [], I = []; if (n < 3) return { S: n < 2 ? [] : [droit(C[0], C[1])], I: null };
  const at = i => ferme ? C[(i + n) % n] : i < 0 ? [2 * C[0][0] - C[1][0], 2 * C[0][1] - C[1][1]] : i >= n ? [2 * C[n - 1][0] - C[n - 2][0], 2 * C[n - 1][1] - C[n - 2][1]] : C[i], N = 4;
  for (let i = 0; i < (ferme ? n : n - 1); i++) {
    const [p, a, b, q] = [at(i - 1), at(i), at(i + 1), at(i + 2)], d1 = d(p, a), d2 = d(a, b), d3 = d(b, q), tg = j => [d2 * ((a[j] - p[j]) / d1 - (b[j] - p[j]) / (d1 + d2) + (b[j] - a[j]) / d2), d2 * ((b[j] - a[j]) / d2 - (q[j] - a[j]) / (d2 + d3) + (q[j] - b[j]) / d3)], X = tg(0), Y = tg(1);
    for (let s = 0; s < N; s++) { const t = s / N, t2 = t * t, t3 = t2 * t, h = (A, B, [u, v]) => (2 * t3 - 3 * t2 + 1) * A + (t3 - 2 * t2 + t) * u + (3 * t2 - 2 * t3) * B + (t3 - t2) * v, g = (A, B, [u, v]) => (6 * t2 - 6 * t) * A + (3 * t2 - 4 * t + 1) * u + (6 * t - 6 * t2) * B + (3 * t2 - 2 * t) * v; Q.push(s ? [h(a[0], b[0], X), h(a[1], b[1], Y)] : a); const w = [g(a[0], b[0], X), g(a[1], b[1], Y)], l = Math.hypot(w[0], w[1]) || 1; U.push([w[0] / l, w[1] / l]); }
    if (!ferme && i === n - 2) { Q.push(b); const l = Math.hypot(X[1], Y[1]) || 1; U.push([X[1] / l, Y[1] / l]); }
  }
  return { S: courbe(Q, U, ferme), C };
}
/* une suite de segments et d'arcs -> un seul élément ; fermé : son dernier point est le premier */
function chaine(S, ferme, st) { const it = K.enItem(st || K.style(), S), n = it.pts.length; if (ferme && n > 3 && hyp(it.pts[0], it.pts[n - 1]) < 1e-6) { it.pts.pop(); it.closed = 1; } it.pts = it.pts.map(rond); return it; }
function itSpline(C, ferme, st) { const R = spline(C, ferme), it = chaine(R.S, ferme, st); if (C.length > 2) { let j = 0; const I = C.map(c => { while (j < it.pts.length && hyp(it.pts[j], c) > 2e-6) j++; return j; }); if (I[I.length - 1] < it.pts.length) it.spl = { n: it.pts.length, i: I }; } return it; }
const cliques = it => it.spl && it.spl.n === it.pts.length ? it.spl.i.map(i => it.pts[i]) : null;
const rectangle = (a, b, st) => { const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[1], b[1]), z1 = Math.max(a[1], b[1]); return { t: 'line', pts: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(rond), ...st, closed: 1 }; };
function ellipse(a, b, st) { const c = mil(a, b), x = Math.abs(a[0] - b[0]) / 2, z = Math.abs(a[1] - b[1]) / 2, Q = [], U = []; if (Math.abs(x - z) < 1e-6) return { t: 'circle', cx: c[0], cz: c[1], r: x, ...st }; for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; Q.push([c[0] + x * Math.cos(t), c[1] + z * Math.sin(t)]); const w = [-x * Math.sin(t), z * Math.cos(t)], l = Math.hypot(...w); U.push([w[0] / l, w[1] / l]); } return chaine(courbe(Q, U, true), true, st); }

/* ==================== cotes ==================== */
function ligneCote(it) { const [a, b] = it.pts, c = it.cote; if (c.r) return [a, b]; if (c.s === 'h') { const z = a[1] + c.d; return [[a[0], z], [b[0], z]]; } if (c.s === 'v') { const x = a[0] + c.d; return [[x, a[1]], [x, b[1]]]; } const u = vers(a, b), n = [-u[1], u[0]]; return [plus(a, n, c.d), plus(b, n, c.d)]; }
const valeur = it => { const [a, b] = it.pts, s = it.cote.s; return s === 'h' ? Math.abs(b[0] - a[0]) : s === 'v' ? Math.abs(b[1] - a[1]) : hyp(a, b); }, texteCote = it => (it.cote.r ? 'R ' : '') + K.enClair(valeur(it));
/* où va le chiffre : au-dessus de la ligne, lisible du bas ou de la droite ; au bout de la ligne quand il n'y tient pas */
function placeTexte(it, p, q, w) { let a = Math.atan2(q[1] - p[1], q[0] - p[0]); if (a > Math.PI / 2 - .01) a -= Math.PI; else if (a < -Math.PI / 2 - .01) a += Math.PI; const L = hyp(p, q), u = vers(p, q), m = w + 8 > L && !it.cote.r ? plus(q, u, w / 2 + 9) : mil(p, q); return { a, m, n: [Math.sin(a), -Math.cos(a)] }; }
const corps = it => it.size || 13;
/* dessinée par la table et par la vue en plan de BPO (_annDrawItem) ; pr : un point du plan -> {x, y} à l'écran ; la couleur est déjà posée */
function peintCote(g, it, pr) {
  const L = ligneCote(it), [a, b, p, q] = [...it.pts, ...L].map(m => { const r = pr(m); return r ? [r.x, r.y] : null; }); if (!a || !b || !p || !q || hyp(p, q) < 1) return; const u = vers(p, q), t = texteCote(it), tr = (x, y) => { g.beginPath(); g.moveTo(x[0], x[1]); g.lineTo(y[0], y[1]); g.stroke(); };
  g.save(); g.setLineDash([]); g.lineCap = 'round'; const lw = g.lineWidth = it.lw || FIN;
  if (it.cote.r) { tr(a, q); const n = [-u[1], u[0]]; g.beginPath(); g.moveTo(q[0], q[1]); [1, -1].forEach(s => { const f = plus(plus(q, u, -10), n, 3 * s); g.lineTo(f[0], f[1]); }); g.closePath(); g.fill(); }
  else { [[a, p], [b, q]].forEach(([m, f]) => { const d = hyp(m, f); if (d > 9) { const v = vers(m, f); tr(plus(m, v, 5), plus(f, v, 5)); } }); tr(plus(p, u, -5), plus(q, u, 5)); g.lineWidth = lw * 2.4; const o = [(u[0] + u[1]) * Math.SQRT1_2, (u[1] - u[0]) * Math.SQRT1_2]; [p, q].forEach(m => tr(plus(m, o, -5), plus(m, o, 5))); }
  g.font = '500 ' + corps(it) + 'px ' + POLICE; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const z = placeTexte(it, p, q, g.measureText(t).width); g.translate(z.m[0] + z.n[0] * 4, z.m[1] + z.n[1] * 4); g.rotate(z.a); g.fillText(t, 0, 0); g.restore();
}
function surCote(it, px, ro) { const [p, q] = ligneCote(it).map(toE), w = texteCote(it).length * corps(it) * .55, z = placeTexte(it, p, q, w), d = K.distance(droit(p, q), px); if (d < ro) return true; const v = [px[0] - z.m[0], px[1] - z.m[1]], x = Math.abs(v[0] * Math.cos(z.a) + v[1] * Math.sin(z.a)), y = sca(v, z.n); return x < w / 2 + 3 && y > -3 && y < corps(it) + 5; }
const cote = (a, b, c) => ({ t: 'line', pts: [rond(a), rond(b)], ...K.style(), lw: FIN, ls: 'plain', cote: c });
/* les cotes des points L, leur ligne passant par m */
function cotes(L, m, sorte) {
  const o = L[0], z = L[L.length - 1], u = vers(o, z), n = [-u[1], u[0]], file = L.every(q => Math.abs(croix(u, [q[0] - o[0], q[1] - o[1]])) < .01), X = L.map(q => q[0]), Y = L.map(q => q[1]), ex = Math.max(Math.min(...X) - m[0], m[0] - Math.max(...X), 0), ey = Math.max(Math.min(...Y) - m[1], m[1] - Math.max(...Y), 0);
  const penche = Math.min(Math.abs(u[0]), Math.abs(u[1])) > 1e-4, s = sorte === 'hv' || sorte === 'chaine' && !(file && penche) ? (Math.min(...X) + 1e-6 > Math.max(...X) ? 'v' : Math.min(...Y) + 1e-6 > Math.max(...Y) ? 'h' : ey >= ex ? 'h' : 'v') : '';
  const w = s === 'h' ? [0, 1] : s === 'v' ? [1, 0] : n, dir = s === 'h' ? [1, 0] : s === 'v' ? [0, 1] : u; let d = K.arrondi(sca([m[0] - o[0], m[1] - o[1]], w)), e = 7 / T.vue.k;
  T.items.forEach(it => { if (!it.cote || it.cote.r) return; const [a, b] = ligneCote(it); if (Math.abs(croix(vers(a, b), dir)) > .01) return; const f = sca([a[0] - o[0], a[1] - o[1]], w); if (Math.abs(f - sca([m[0] - o[0], m[1] - o[1]], w)) < e) { e = Math.abs(f - sca([m[0] - o[0], m[1] - o[1]], w)); d = f; } });
  const R = L.slice().sort((a, b) => sca(a, dir) - sca(b, dir)), S = []; for (let i = 0; i + 1 < R.length; i++) { if (sca(R[i + 1], dir) - sca(R[i], dir) < 1e-4) continue; S.push(cote(R[i], R[i + 1], { d: +(d - sca([R[i][0] - o[0], R[i][1] - o[1]], w)).toFixed(6), ...(s ? { s } : {}) })); }
  if (S.length > 1) { const g = 'g' + Math.random().toString(36).slice(2, 9); S.forEach(i => { i.g = g; }); } return S;
}
/* le trait droit, ou l'arc, sous le pointeur */
function primSous(p, courbeOnly) { let b = null, d = 8 / T.vue.k; const m = toM(p); K.traits().forEach(q => { if (!!q.r !== !!courbeOnly) return; const e = K.distance(q, m); if (e < d) { d = e; b = q; } }); return b; }

/* ==================== les outils ==================== */
const pose = L => { const a = etat(); [].concat(L).forEach(i => T.items.push(i)); K.valide(a); }, depuis = V => O.L.length ? O.L[O.L.length - 1] : null, long = (V, x) => { const a = depuis(); return a ? { val: hyp(a, V.m), extra: x == null ? angle(a, V.m) : x } : null; };
const angle = (a, b) => { const t = K.angleBord(vers(a, b)); return (Math.abs(t - Math.round(t)) < .05 ? Math.round(t) : t.toFixed(1).replace('.', ',')) + '°'; };
const deux = (nom, ic, mot, fait, x) => ({ nom, ic, mot, de: depuis, mesure: long, clic(V) { O.L.push(V.m); if (O.L.length === 2) { const [a, b] = O.L; if (hyp(a, b) > 1e-4) pose(fait(a, b, K.style())); neuf(); } }, apercu(g) { if (O.L.length) peint(g, fait(O.L[0], O.V.m, K.style())); }, ...x });
/* deux angles opposés : on tape la largeur, Entrée, puis la hauteur */
const cadre = (nom, ic, fait) => deux(nom, ic, 'Cliquez deux angles opposés.', fait, {
  de: () => null, bute(V) { const a = O.L[0]; if (a) [O.fw, O.fh].forEach((v, i) => { if (v) V.m[i] = a[i] + (V.m[i] < a[i] ? -v : v); }); },
  mesure(V) { const a = O.L[0]; if (!a) return null; const w = Math.abs(V.m[0] - a[0]), h = Math.abs(V.m[1] - a[1]); return O.large ? { quoi: 'h', val: h, extra: '↕ ' } : { quoi: 'w', val: w, extra: '× ' + K.enClair(h) }; },
  fixe(q, v) { O[q === 'w' ? 'fw' : 'fh'] = v; }, valide(q) { if (q === 'w' && !O.large) { O.large = true; if (!O.fw) O.fw = Math.abs(O.V.m[0] - O.L[0][0]); O.c = null; montre(O.p); return true; } }
});
const IC = {
  choisir: '<path d="M5 3.5 18.5 11l-6 1.6-3 5.6z"/>', dessiner: '<path d="M4 19 9 8l6 7 5-10"/><path d="M4 19h.1M9 8h.1M15 15h.1M20 5h.1" stroke-width="3.6"/>', coter: '<path d="M4 6v12M20 6v12M4 12h16M7 9.5 4 12l3 2.5M17 9.5l3 2.5-3 2.5"/>', importer: '<path d="M4 5h16v14H4zM4 16l4.5-5 4 4 3-3 4.5 4.5M15.5 9h.1"/>',
  poly: '<path d="M3.5 18 8 7l5 8 7.5-9"/><path d="M3.5 18h.1M8 7h.1M13 15h.1M20.5 6h.1" stroke-width="3.4"/>', spline: '<path d="M3 17C6 5 10 5 12 12s6 7 9-5"/>', arc: '<path d="M4 18A11 11 0 0 1 20 18"/><path d="M4 18h.1M20 18h.1" stroke-width="3.4"/>', rect: '<path d="M4 6.5h16v11H4z"/>', cercle: '<circle cx="12" cy="12" r="8"/><path d="M12 12h.1" stroke-width="3"/>', ellipse: '<ellipse cx="12" cy="12" rx="9" ry="5.5"/>',
  fleche: '<path d="M4 19 20 5M12.5 5.5 20 5l-1 7.4"/>', nuage: '<path d="M7 17.5a3.5 3.5 0 0 1-1-6.8 4 4 0 0 1 6-3.9 4.2 4.2 0 0 1 6.6 3.4 3.7 3.7 0 0 1-.6 7.3 3 3 0 0 1-5.3.6 3.5 3.5 0 0 1-5.7-.6z"/>', texte: '<path d="M5 7V5h14v2M12 5v14M9.5 19h5"/>',
  coteA: '<path d="M5 13 16 4M8 19 19 10M5 13l4.5 7.500M16 4l4.5 7.500M8 19l1.5-4M19 10l-4 .5"/>', coteHV: '<path d="M4 4v9h16V4M4 18h16M6.5 15.5 4 18l2.5 2.500M17.5 15.5 20 18l-2.5 2.5"/>', chaine: '<path d="M3 13h18M3 8v8M9 8v8M15 8v8M21 8v8M1.8 14.200l2.400-2.400M7.8 14.200l2.400-2.400M13.8 14.200l2.400-2.400M19.8 14.200l2.400-2.400"/>', rayon: '<circle cx="11" cy="13" r="8"/><path d="m11 13 6-6M13.5 7.200l3.5-.2-.2 3.5"/>'
};
const OUTILS = {
  poly: { nom: 'Polyligne', ic: 'poly', mot: 'Cliquez les points. Pour une longueur exacte, tapez-la, puis Entrée.', de: depuis, mesure: long,
    propres: () => O.L.length > 2 ? [O.L[0]] : [], dirs() { const p = O.S[O.S.length - 1]; if (!p) return []; const u = sortie(p); return [Math.atan2(u[1], u[0])]; },
    seg(m) { const p = O.S[O.S.length - 1], a = depuis(); return O.arc && p ? arcTg(a, sortie(p), m) : droit(a, m); },
    clic(V, px) { const a = depuis(); if (!a) { O.L.push(V.m); return barre(); } if (hyp(a, V.m) * T.vue.k < 3) return O.L.length > 1 && termine(); O.S.push(this.seg(V.m)); O.L.push(V.m); if (O.L.length > 3 && hyp(O.L[0], V.m) < 1e-6) return this.fini(true); barre(); },
    ferme() { if (O.L.length < 3) return; const a = O.L[0]; if (hyp(depuis(), a) > 1e-6) { O.S.push(this.seg(a)); O.L.push(a); } this.fini(true); },
    fini(f) { const S = O.S, arc = O.arc; if (S.length === 1 && !S[0].r) { const a = etat(); K.ajoute(chaine(S)); K.valide(a); } else if (S.length) pose(chaine(S, f)); neuf(); O.arc = arc; barre(); },
    dernier() { if (O.S.length) { O.S.pop(); O.L.pop(); } else O.L = []; O.V && revise(); barre(); },
    apercu(g) { if (!O.L.length) return; const S = O.S.concat(hyp(depuis(), O.V.m) > 1e-6 ? [this.seg(O.V.m)] : []); if (S.length) peint(g, chaine(S)); O.L.forEach((q, i) => carre(g, q, !i && O.L.length > 2)); },
    boutons: () => [['arc', 'Arc tangent', O.arc], ...(O.L.length ? [['dernier', 'Retirer le dernier point']] : []), ...(O.L.length > 2 ? [['ferme', 'Fermer le tracé']] : []), ...(O.L.length > 1 ? [['termine', 'Terminer', null, 1]] : [])],
    touche(z) { if (z === 'a') { O.arc = !O.arc; barre(); return true; } if (z === 'l') { O.arc = false; barre(); return true; } if (z === 'c' || z === 'f') { this.ferme(); return true; } if (z === 'u') { this.dernier(); return true; } } },
  spline: { nom: 'Spline', ic: 'spline', mot: 'Cliquez les points où passe la courbe.', de: depuis, mesure: V => long(V), libre: true, propres: () => O.L.length > 2 ? [O.L[0]] : [],
    clic(V) { const a = depuis(); if (a && hyp(a, V.m) * T.vue.k < 3) return O.L.length > 1 && termine(); if (O.L.length > 2 && hyp(O.L[0], V.m) < 1e-6) return this.fini(true); O.L.push(V.m); barre(); },
    ferme() { if (O.L.length > 2) this.fini(true); }, fini(f) { if (O.L.length > 1) pose(itSpline(O.L, f)); neuf(); }, dernier() { O.L.pop(); O.V && revise(); barre(); },
    apercu(g) { if (!O.L.length) return; const f = O.L.length > 2 && hyp(O.L[0], O.V.m) < 1e-6, C = hyp(depuis(), O.V.m) > 1e-6 && !f ? O.L.concat([O.V.m]) : O.L; if (C.length > 1) peint(g, itSpline(C, f)); O.L.forEach((q, i) => carre(g, q, !i && O.L.length > 2)); },
    boutons: () => OUTILS.poly.boutons().slice(1), touche(z) { if (z === 'c' || z === 'f') { this.ferme(); return true; } if (z === 'u') { this.dernier(); return true; } } },
  arc: { nom: 'Arc', ic: 'arc', mot: 'Cliquez le début, la fin, puis un point de l’arc.', de: () => O.L.length < 2 ? depuis() : null, brut: () => O.L.length > 1,
    k(m) { const [a, b] = O.L, h = hyp(a, b) / 2, u = vers(a, b), s = croix(u, [m[0] - a[0], m[1] - a[1]]); if (O.rayon >= h) { const f = O.rayon - Math.sqrt(O.rayon * O.rayon - h * h); return (s < 0 ? -1 : 1) * f / h; } return borne(s / h, -6, 6); },
    mesure(V) { if (O.L.length < 2) return long(V); const p = arcK(O.L[0], O.L[1], this.k(V.m)); return p.r ? { quoi: 'r', val: p.r, extra: fr('rayon') } : null; }, fixe(q, v) { if (q === 'r') O.rayon = v; else O.force = v; },
    clic(V) { if (O.L.length === 1 && hyp(O.L[0], V.m) < 1e-4) return; if (O.L.length < 2) { O.L.push(V.m); return; } pose(chaine([arcK(O.L[0], O.L[1], this.k(V.m))])); neuf(); },
    apercu(g) { if (O.L.length) peint(g, chaine([O.L.length > 1 ? arcK(O.L[0], O.L[1], this.k(O.V.m)) : droit(O.L[0], O.V.m)])); O.L.forEach(q => carre(g, q)); } },
  rect: cadre('Rectangle', 'rect', rectangle), cercle: deux('Cercle', 'cercle', 'Cliquez le centre, puis un point du cercle.', (a, b, st) => ({ t: 'circle', cx: a[0], cz: a[1], r: hyp(a, b), ...st }), { mesure: V => long(V, fr('rayon')) }), ellipse: cadre('Ellipse', 'ellipse', ellipse),
  fleche: deux('Trait fléché', 'fleche', 'Cliquez le départ, puis la pointe.', (a, b, st) => ({ t: 'line', pts: [rond(a), rond(b)], ...st, arr: 1 })),
  nuage: { nom: 'Nuage', ic: 'nuage', mot: 'Entourez la zone d’un seul geste.', geste(p) { const L = [toM(p)]; let q = p; const it = () => { let Q = K.simplifie(L, 5 / T.vue.k).map(rond); if (Q.length > 3 && hyp(Q[0], Q[Q.length - 1]) * T.vue.k < 14) Q = Q.slice(0, -1); if (Q.reduce((s, a, i) => s + croix(a, Q[(i + 1) % Q.length]), 0) < 0) Q.reverse(); return { t: 'line', pts: Q, ...K.style(), ls: 'cloud', closed: 1 }; };
    return { bouge(n) { if (hyp(n, q) < 2) return; q = n; L.push(toM([borne(n[0], P.x, P.x + P.w), borne(n[1], P.y, P.y + P.h)])); }, annule() { }, fin() { const i = it(); if (L.length > 4 && i.pts.length > 2) pose(i); else K.dit(fr(OUTILS.nuage.mot)); }, dessine(g) { if (L.length > 4) peint(g, it()); } }; } },
  texte: { nom: 'Texte', ic: 'texte', mot: 'Cliquez l’emplacement, écrivez, puis Entrée.', clic(V) { ecris(V.m); }, apercu() { }, boutons: () => [['moins', 'A−'], ['plus', 'A+']] },
  cote: { nom: 'Cote alignée', ic: 'coteA', mot: 'Cliquez deux points, ou un trait, puis l’emplacement de la cote.', sorte: '' },
  coteHV: { nom: 'Horizontale ou verticale', ic: 'coteHV', mot: 'Cliquez deux points, ou un trait, puis l’emplacement de la cote.', sorte: 'hv' },
  chaine: { nom: 'Cotes en chaîne', ic: 'chaine', mot: 'Cliquez les points à coter, puis « Terminer », puis l’emplacement.', sorte: 'chaine' },
  rayon: { nom: 'Rayon', ic: 'rayon', mot: 'Cliquez un cercle ou un arc.', brut: () => true, it() { const q = primSous(O.p, true); if (!q) return null; const c = [q.cx, q.cz]; return cote(c, plus(c, vers(c, O.V.m), q.r), { r: 1 }); }, clic() { const i = this.it(); if (i) pose(i); else K.dit(fr(this.mot)); }, apercu(g) { const i = this.it(); if (i) peint(g, i); } },
  choix: { nom: 'Choisir', ic: 'choisir', mot: 'Cliquez un tracé, ou entourez-en plusieurs.' },
  caler: { nom: 'Mettre à l’échelle', mot: 'Cliquez deux points dont vous connaissez la distance.', de: () => O.L.length === 1 ? O.L[0] : null, geste: p => geste2(p) },
  redresser: { nom: 'Redresser', mot: 'Cliquez deux points qui doivent être à l’horizontale ou à la verticale.', geste: p => geste2(p) },
  glisser: { nom: 'Déplacer', mot: 'Glissez le dessin à sa place.', geste(p) { if (!F) return null; const x = F.x, z = F.z; return { bouge(q) { F.x = x + (q[0] - p[0]) / T.vue.k; F.z = z + (q[1] - p[1]) / T.vue.k; sale.papier = true; }, fin() { gardeDessin(); }, annule() { F.x = x; F.z = z; sale.papier = true; } }; }, apercu() { } }
};
['cote', 'coteHV', 'chaine'].forEach(n => Object.assign(OUTILS[n], {
  de: () => O.pret ? null : depuis(), brut: () => !!O.pret, mesure: V => O.pret ? null : long(V), its: () => cotes(O.L, O.V.m, OUTILS[n].sorte),
  clic(V, px) { if (O.pret) { const L = this.its(); if (L.length) pose(L); return neuf(); } if (!O.L.length && !V.cale) { const q = primSous(px); if (q) { O.L = [[q.x1, q.z1], [q.x2, q.z2]]; O.pret = true; return barre(); } } const a = depuis(); if (a && hyp(a, V.m) < 1e-4) return n === 'chaine' && this.fini(); O.L.push(V.m); if (n !== 'chaine' && O.L.length === 2) O.pret = true; barre(); },
  fini() { if (O.L.length > 1 && !O.pret) { O.pret = true; O.V && revise(); barre(); } else if (!O.pret) neuf(); }, dernier() { if (O.pret && n !== 'chaine') O.L = []; else if (!O.pret) O.L.pop(); O.pret = false; barre(); },
  apercu(g) { if (O.pret) this.its().forEach(i => peint(g, i)); else if (O.L.length) { g.save(); g.setLineDash([3, 4]); g.strokeStyle = ORANGE; g.lineWidth = 1.2; g.beginPath(); O.L.concat([O.V.m]).map(toE).forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); g.restore(); } O.L.forEach(q => carre(g, q)); },
  boutons: () => n === 'chaine' && !O.pret && O.L.length ? [['dernier', 'Retirer le dernier point'], ...(O.L.length > 1 ? [['termine', 'Terminer', null, 1]] : [])] : [], touche(z) { if (z === 'u') { this.dernier(); return true; } }
}));
const TRACES = ['poly', 'spline', 'arc', 'rect', 'cercle', 'ellipse', 'fleche', 'nuage', 'texte'], COTES = ['cote', 'coteHV', 'chaine', 'rayon'], outil = () => OUTILS[T.outil];
function peint(g, it) { if (it.cote) { g.save(); g.strokeStyle = g.fillStyle = it.col; peintCote(g, it, m => { const p = toE(m); return { x: p[0], y: p[1] }; }); g.restore(); } else if (it.bloc || K.simple(it) && !it.poche) K.trace(g, it); else K.traceBPO(g, [it]); }
function carre(g, m, vif) { const [x, y] = toE(m), r = vif ? 6 : 3.5; g.save(); g.fillStyle = '#fff'; g.strokeStyle = ORANGE; g.lineWidth = 1.6; g.beginPath(); g.rect(x - r, y - r, 2 * r, 2 * r); g.fill(); g.stroke(); g.restore(); }

/* ==================== conduite : viser, montrer la cote, poser le point ==================== */
function neuf() { const s = O && O.sel; O = { L: [], S: [], V: O && O.V ? { ...O.V, cale: false, guides: [] } : null, p: O && O.p, e: O && O.e, sel: T.outil === 'choix' && s || [] }; K.cible(null); sale.outils = true; barre(); }
function regarde(p, e) { const t = outil(); O.p = p; O.e = { altKey: e.altKey, shiftKey: e.shiftKey }; if (t.brut && t.brut()) O.V = { m: toM([borne(p[0], P.x, P.x + P.w), borne(p[1], P.y, P.y + P.h)]), cale: false, guides: [] }; else O.V = vise(p, e, t.de ? t.de() : null, t.propres ? t.propres() : null, t.dirs ? t.dirs() : null); if (t.bute) t.bute(O.V); sale.outils = true; }
const revise = () => { if (O.p) regarde(O.p, O.e); };
function montre(p) {
  const t = outil(), r = t.mesure && O.V && !O.arme ? t.mesure(O.V) : null; if (!r) { if (O.c) { O.c = null; K.cible(null); } return; } const q = r.quoi || 'l';
  if (!O.c || O.c.quoi !== q) O.c = { unite: 'm', quoi: q, fixe(v) { if (t.fixe) t.fixe(q, v); else O.force = v; revise(); }, valide() { O.c = null; if (t.valide && t.valide(q)) return; pointe(); } };
  O.c.val = r.val; O.c.extra = r.extra || ''; K.cible(O.c, p);
}
function pointe() { const V = O.V, px = O.p; if (!V) return; outil().clic(V, px); if (O) { O.force = null; O.rayon = O.rayon && O.L.length > 1 ? O.rayon : null; O.c = null; } K.cible(null); sale.outils = true; }
/* un point se pose au relâcher ; le premier se pose dès l'appui, pour qu'on puisse aussi tirer d'un point à l'autre */
function geste(p, e) {
  const t = outil(); if (T.outil === 'choix') return gChoix(p, e); if (t.geste) return t.geste(p, e); const av = { ...O, L: O.L.slice(), S: O.S.slice() }, tact = e.pointerType === 'touch'; regarde(p, e); let seul = false, tire = false;
  if (!O.L.length && t.de && !t.sorte && t.sorte !== '') { pointe(); seul = true; }
  return {
    bouge(q, ev) { if (!tire && hyp(q, p) < 6) return; tire = true; regarde(q, ev); montre(q); }, annule() { O = av; K.cible(null); barre(); },
    fin() { if (!O) return; if (seul && !tire) { regarde(O.p, O.e); return; } pointe(); if (tact) reprise(); }, dessine() { }
  };
}
/* au doigt, rien ne survole : la longueur du dernier segment posé se corrige après coup */
function reprise() {
  if (!O || T.outil !== 'poly' || !O.S.length || O.S[O.S.length - 1].r) return; const S = O.S, p = S[S.length - 1], a = [p.x1, p.z1], u = vers(a, [p.x2, p.z2]);
  K.cible({ unite: 'm', val: K.longueur(p), extra: angle(a, [p.x2, p.z2]), fixe(v) { const b = plus(a, u, v); p.x2 = b[0]; p.z2 = b[1]; O.L[O.L.length - 1] = b; sale.outils = true; }, valide() { } }, toE([p.x2, p.z2]));
}
function survole(p, e) { if (!O || G.size) return; if (T.outil === 'choix') { O.p = p; O.sur = sousChoix(p); return; } if (outil().geste) { O.p = p; if (!O.arme) O.V = visePhoto(p, e); return; } regarde(p, e); montre(p); }
function termine() { const t = outil(); if (t && t.fini && O) { if (t.fini.length || T.outil === 'poly' || T.outil === 'spline') t.fini(false); else t.fini(); } }
const occupe = () => !!O && (O.L.length > 0 || O.sel.length > 0);
function prend(n) { if (n === T.outil) return quitte(); quitte(); if (el('Conv') && !el('Conv').hidden) K.convertit(false); T.outil = n; T.gomme = T.poche = false; T.bloc = null; O = null; neuf(); K.etats(); K.garde(); }
function quitte() { if (!T.outil) return; fermeTexte(true); T.outil = null; O = null; K.cible(null); barre(); sale.outils = sale.papier = true; }
function dessine(g) {
  const t = outil(), V = O && O.V; if (!t || !O) return; if (T.outil === 'choix') return dessineChoix(g); if (O.arme || t.geste && t !== OUTILS.nuage && t !== OUTILS.glisser) return dessine2(g); if (!V || t === OUTILS.nuage) return;
  V.guides.forEach(q => { const a = toE(q), b = toE(V.m); g.save(); g.setLineDash([2, 4]); g.strokeStyle = ORANGE; g.lineWidth = 1; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.restore(); K.anneau(g, a); });
  if (t.apercu) t.apercu(g); if (V.cale) K.anneau(g, toE(V.m)); else if (!(t.brut && t.brut())) { const [x, y] = toE(V.m); g.save(); g.fillStyle = K.encreDe(T.plume); g.beginPath(); g.arc(x, y, 2.4, 0, TAU); g.fill(); g.restore(); }
}
const direction = () => { const t = outil(), a = O && O.V && t.de ? t.de() : null; return a && hyp(a, O.V.m) > 1e-9 ? vers(a, O.V.m) : null; };

/* ==================== écrire ==================== */
let ECRIT = null;
function ecris(m, i) { fermeTexte(false); const it = i == null ? null : T.items[i], b = el('Texte'); ECRIT = { m: it ? [it.x, it.z] : m, i, s: it ? it.size || 18 : T.corps || 18 }; b.hidden = false; b.value = it ? it.s : ''; placeEcrit(); setTimeout(() => b.focus(), 0); }
function placeEcrit() { if (!ECRIT) return; const b = el('Texte'), p = toE(ECRIT.m); b.style.fontSize = ECRIT.s + 'px'; b.style.height = ECRIT.s * 1.5 + 'px'; b.style.color = K.encreDe(T.plume); b.style.left = p[0] - 5 + 'px'; b.style.top = p[1] - ECRIT.s * 1.14 + 'px'; b.style.width = Math.max(120, Math.min(P.x + P.w - p[0], (b.value.length + 4) * ECRIT.s * .58)) + 'px'; }
function fermeTexte(garde) { if (!ECRIT) return; const E = ECRIT, b = el('Texte'), s = b.value.trim(); ECRIT = null; b.hidden = true; if (!garde && s === '' && E.i == null) return; const a = etat(); if (E.i != null) { if (!T.items[E.i]) return; if (s) T.items[E.i] = { ...T.items[E.i], s, size: E.s }; else { T.items.splice(E.i, 1); if (O) O.sel = []; } } else if (s) T.items.push({ t: 'text', x: rond(E.m)[0], z: rond(E.m)[1], s, size: E.s, ang: 0, font: 'system-ui,sans-serif', col: K.encreDe(T.plume), floor: K.style().floor }); else return; K.valide(a); }
/* A- et A+ : le texte qu'on écrit, ceux qu'on a choisis, et le prochain */
function corpsTexte(f) { const v = s => Math.round(borne(s * f, 8, 90)); T.corps = v(ECRIT ? ECRIT.s : T.corps || 18); if (ECRIT) { ECRIT.s = T.corps; placeEcrit(); el('Texte').focus(); return; } if (O && O.sel.length) { const a = etat(); O.sel.forEach(i => { const it = T.items[i]; if (it.t === 'text' || it.cote) T.items[i] = { ...it, size: v(it.size || 13) }; }); K.valide(a); } }

/* ==================== choisir, déplacer, modifier ==================== */
const POIGNEE = 8;
function points(it) { if (it.t === 'circle') return [[it.cx - it.r, it.cz], [it.cx + it.r, it.cz], [it.cx, it.cz - it.r], [it.cx, it.cz + it.r]]; if (it.t === 'text') { const s = (it.size || 18) / T.vue.k, w = (it.s || '').length * s * .55, a = it.ang || 0; return [[0, .2 * s], [w, .2 * s], [w, -s], [0, -s]].map(q => tourne([it.x + q[0], it.z + q[1]], [it.x, it.z], a)); } if (it.cote) return it.pts.concat(ligneCote(it)); return it.bulge ? K.prims(it).flatMap(p => p.r ? [0, .25, .5, .75, 1].map(f => K.surArc(p, p.t0 + p.dt * f)) : [[p.x1, p.z1], [p.x2, p.z2]]) : it.pts; }
function boite(L) { const Q = L.flatMap(points), X = Q.map(q => q[0]), Y = Q.map(q => q[1]); return { x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Y), z1: Math.max(...Y) }; }
const elus = () => O.sel.map(i => T.items[i]).filter(Boolean), modifiable = it => it.t === 'line' && !it.bloc && !it.poche && !it.main && !it.cote && it.pts.length < 90;
/* les poignées d'un tracé seul : v un point, b le milieu d'un côté (tirer : courber ; cliquer : ajouter un point), r le rayon, c et d ceux d'une cote */
function poignees(it) {
  if (it.t === 'circle') return [{ q: 'r', m: [it.cx + it.r, it.cz] }]; if (it.cote) { const L = ligneCote(it); return it.pts.map((m, i) => ({ q: 'v', i, m })).slice(it.cote.r ? 1 : 0).concat(it.cote.r ? [] : [{ q: 'd', m: mil(L[0], L[1]) }]); } if (!modifiable(it)) return [];
  const S = cliques(it); if (S) return S.map((m, i) => ({ q: 's', i, m })); const n = it.pts.length, R = it.pts.map((m, i) => ({ q: 'v', i, m })); if (!it.round) for (let i = 0; i < (it.closed ? n : n - 1); i++) { const a = it.pts[i], b = it.pts[(i + 1) % n], k = it.bulge && it.bulge[i] || 0; if (hyp(a, b) * T.vue.k > 34) R.push({ q: 'b', i, m: [(a[0] + b[0]) / 2 - (b[1] - a[1]) * k / 2, (a[1] + b[1]) / 2 + (b[0] - a[0]) * k / 2] }); } return R;
}
const pivot = () => { const L = elus(); if (!L.length || L.every(i => i.bloc || i.cote)) return null; const b = boite(L), t = toE([(b.x0 + b.x1) / 2, b.z0]); let y = t[1] - 30; if (y < P.y + 12) y = toE([0, b.z1])[1] + 30; return { p: [t[0], borne(y, P.y + 12, P.y + P.h - 12)], c: [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2] }; };
function itemSous(p) { const m = toM(p), t = 8 / T.vue.k; for (let i = T.items.length - 1; i >= 0; i--) { const it = T.items[i]; if (it.poche) continue; if (it.t === 'text' ? K.surTexte(it, p) : it.cote ? surCote(it, p, 7) : K.prims(it).some(q => K.distance(q, m) < t)) return i; } for (let i = T.items.length - 1; i >= 0; i--) if (T.items[i].hf && T.items[i].t === 'line' && API.dansPoche(T.items[i], m)) return i; return -1; }
const groupe = i => { const g = T.items[i].g; return g ? T.items.map((x, j) => x.g === g ? j : -1).filter(j => j >= 0) : [i]; };
function sousChoix(p) { const L = elus(), v = pivot(); if (v && hyp(v.p, p) < 14) return { q: 'pivot', v }; if (L.length === 1) { const h = poignees(L[0]).map(h => ({ h, d: hyp(toE(h.m), p) })).sort((a, b) => a.d - b.d)[0]; if (h && h.d < POIGNEE + 4) return { q: 'poignee', h: h.h }; } const i = itemSous(p); return i < 0 ? { q: 'vide' } : { q: 'item', i }; }
/* déplacer et tourner n'importe quel élément ; f : point -> point ; a : l'angle ajouté */
function transforme(it, f, a) { const N = { ...it }; if (it.t === 'circle') { const c = f([it.cx, it.cz]); N.cx = c[0]; N.cz = c[1]; } else if (it.t === 'text') { const c = f([it.x, it.z]); N.x = c[0]; N.z = c[1]; if (a) N.ang = (it.ang || 0) + a; } else { N.pts = it.pts.map(q => rond(f(q))); if (it.holes) N.holes = it.holes.map(h => h.map(q => rond(f(q)))); if (a && it.cote && it.cote.s) { const l = ligneCote(it), A = N.pts[0], B = N.pts[1], n = vers(A, B); N.cote = { d: +sca([f(l[0])[0] - A[0], f(l[0])[1] - A[1]], [-n[1], n[0]]).toFixed(6) }; } if (a && it.hf && it.hf.ang != null) N.hf = { ...it.hf, ang: it.hf.ang + a * DEG }; } return N; }
/* pendant un geste, les tracés tenus quittent la feuille : ils ne s'accrochent pas à eux-mêmes */
function tient(I) { const avant = etat(), base = T.items.slice(), X = new Set(I); T.items = base.filter((it, i) => !X.has(i)); K.change(); return { avant, base, pris: I.map(i => base[i]), rend(L) { T.items = base.slice(); if (L) I.forEach((i, n) => { T.items[i] = L[n]; }); if (L) K.valide(avant); else K.change(); } }; }
function gChoix(p, e) {
  const s = sousChoix(p), k = T.vue.k; O.p = p; if (s.q === 'pivot') return gPivot(p, s.v); if (s.q === 'poignee') return gPoignee(p, e, s.h);
  if (s.q === 'vide') { let q = p; return { bouge(n) { q = n; }, annule() { }, fin() { if (hyp(p, q) < 5) { if (!e.shiftKey) O.sel = []; return barre(); } const a = toM([Math.min(p[0], q[0]), Math.min(p[1], q[1])]), b = toM([Math.max(p[0], q[0]), Math.max(p[1], q[1])]), dans = m => m[0] >= a[0] && m[0] <= b[0] && m[1] >= a[1] && m[1] <= b[1], L = T.items.map((it, i) => points(it).every(dans) ? i : -1).filter(i => i >= 0); O.sel = [...new Set((e.shiftKey ? O.sel : []).concat(L.flatMap(groupe)))]; barre(); }, dessine(g) { g.save(); g.fillStyle = 'rgba(217,95,14,.12)'; g.strokeStyle = ORANGE; g.setLineDash([4, 3]); g.beginPath(); g.rect(p[0], p[1], q[0] - p[0], q[1] - p[1]); g.fill(); g.stroke(); g.restore(); } }; }
  const I = groupe(s.i), deja = I.every(i => O.sel.indexOf(i) >= 0), avantSel = O.sel.slice(); if (e.shiftKey) { O.sel = deja ? O.sel.filter(i => I.indexOf(i) < 0) : [...new Set(O.sel.concat(I))]; barre(); return { bouge() { }, fin() { }, annule() { } }; } if (!deja) O.sel = I; barre();
  if (O.sel.length === 1 && T.items[O.sel[0]].bloc) { const g = K.gBloc(p), f = g.fin; g.fin = () => { f(); O.sel = []; barre(); }; return g; }          /* une porte glisse le long de son mur, comme avec son propre outil */
  let R = null, d = [0, 0], fige = null; const m0 = toM(p), coin = elus().flatMap(it => it.t === 'line' ? it.pts : it.t === 'circle' ? [[it.cx, it.cz]] : []).map(q => [hyp(toE(q), p), q]).filter(x => x[0] < 12).sort((a, b) => a[0] - b[0])[0], c = { unite: 'm', val: 0, extra: '', fixe(v) { const l = Math.hypot(...d) || 1; d = d.map(x => x / l * v); if (R && R.fini) { T.items = JSON.parse(R.avant); O.sel.forEach((i, n) => { T.items[i] = transforme(R.pris[n], q => plus(q, d, 1)); }); K.amende(); } } };
  return {
    bouge(q, ev) { if (!R) { if (hyp(q, p) < 5) return; R = tient(O.sel); } if (c.fige) return; const m = toM(q); d = [m[0] - m0[0], m[1] - m0[1]]; if (ev.shiftKey) d[Math.abs(d[0]) > Math.abs(d[1]) ? 1 : 0] = 0; fige = null; if (coin && !ev.altKey) { const c1 = K.accroche(plus(coin[1], d, 1), 10); if (c1) { d = [c1[0] - coin[1][0], c1[1] - coin[1][1]]; fige = c1; } } if (!fige && !ev.altKey) d = d.map(K.arrondi); c.val = Math.hypot(...d); K.cible(c, q); },
    fin() { if (!R) { const i = O.sel[0]; if (deja && avantSel.length === 1 && T.items[i].t === 'text') ecris(null, i); return; } R.rend(R.pris.map(it => transforme(it, q => plus(q, d, 1)))); R.fini = true; }, annule() { if (R) R.rend(); K.cible(null); },
    dessine(g) { if (!R || R.fini) return; R.pris.forEach(it => peint(g, transforme(it, q => plus(q, d, 1)))); if (fige) K.anneau(g, toE(fige)); }, tenu: true
  };
}
function gPivot(p, v) { const R = tient(O.sel), C = toE(v.c), a0 = Math.atan2(p[1] - C[1], p[0] - C[0]); let a = 0; const c = { unite: '°', val: 0, extra: '', fixe(x) { a = (a < 0 ? -1 : 1) * x / DEG; if (R.fini) { T.items = JSON.parse(R.avant); O.sel.forEach((i, n) => { T.items[i] = transforme(R.pris[n], q => tourne(q, v.c, a), a); }); K.amende(); } } };
  return { bouge(q, e) { if (c.fige) return; const t = Math.atan2(q[1] - C[1], q[0] - C[0]) - a0; let b = Math.atan2(Math.sin(t), Math.cos(t)) * DEG; const f = Math.round(b / 15) * 15; b = !e.altKey && (e.shiftKey || Math.abs(b - f) < 3) ? f : Math.round(b); a = b / DEG; c.val = Math.abs(b); K.cible(c, q); }, fin() { R.rend(a ? R.pris.map(it => transforme(it, q => tourne(q, v.c, a), a)) : null); R.fini = !!a; }, annule() { R.rend(); K.cible(null); }, dessine(g) { if (!R.fini) R.pris.forEach(it => peint(g, transforme(it, q => tourne(q, v.c, a), a))); } }; }
function gPoignee(p, e, h) {
  const i = O.sel[0], it0 = T.items[i];
  if (h.q === 'v' && e.altKey && !it0.cote) return { bouge() { }, annule() { }, fin() { if (it0.pts.length < (it0.closed ? 4 : 3)) return; const a = etat(), N = K.copie(it0); N.pts.splice(h.i, 1); if (N.bulge) N.bulge.splice(h.i, 1); T.items[i] = N; K.valide(a); barre(); } };
  const R = tient([i]); let N = it0, V = null, tire = false; const S = cliques(it0), voisin = h.q === 'v' && !it0.cote && it0.pts.length > 1 ? it0.pts[h.i ? h.i - 1 : it0.closed ? it0.pts.length - 1 : 1] : null;
  return {
    bouge(q, ev) {
      if (!tire && hyp(q, p) < 4) return; tire = true; const m = toM(q), cp = K.copie(it0);
      if (h.q === 'd') { const [a, b] = it0.pts, u = vers(a, b), w = it0.cote.s === 'h' ? [0, 1] : it0.cote.s === 'v' ? [1, 0] : [-u[1], u[0]]; cp.cote.d = K.arrondi(sca([m[0] - a[0], m[1] - a[1]], w)); V = null; }
      else if (h.q === 'b') { const n = it0.pts.length, a = it0.pts[h.i], b = it0.pts[(h.i + 1) % n], L = hyp(a, b), s = croix(vers(a, b), [m[0] - a[0], m[1] - a[1]]); cp.bulge = Array.from({ length: it0.closed ? n : n - 1 }, (_, j) => it0.bulge && it0.bulge[j] || 0); cp.bulge[h.i] = Math.abs(s) * T.vue.k < 5 ? 0 : borne(2 * s / L, -1, 1); if (cp.bulge.every(x => !x)) delete cp.bulge; V = null; }
      else { V = vise(q, ev, h.q === 'r' ? [it0.cx, it0.cz] : voisin); if (h.q === 'r') cp.r = Math.max(.001, hyp(V.m, [it0.cx, it0.cz])); else if (h.q === 's') { const C = S.slice(); C[h.i] = V.m; N = Object.assign(itSpline(C, !!it0.closed, it0), it0.g ? { g: it0.g } : {}); return; } else cp.pts[h.i] = rond(V.m); }
      N = cp;
    },
    fin() { if (tire) { R.rend([N]); return; } if (h.q === 'b') { const cp = K.copie(it0), k = cp.bulge && cp.bulge[h.i] || 0; cp.pts.splice(h.i + 1, 0, rond(h.m)); if (cp.bulge) { const d = Math.tan(Math.atan(k) / 2); cp.bulge.splice(h.i, 1, d, d); } R.rend([cp]); } else R.rend(); },
    annule() { R.rend(); }, dessine(g) { if (T.items.length === R.base.length) return; peint(g, N); if (V && V.cale) K.anneau(g, toE(V.m)); }
  };
}
function dessineChoix(g) {
  const L = elus(), geste = [...G.values()].some(x => x.q === 'outil'); if (O.sur && O.sur.q === 'item' && O.sel.indexOf(O.sur.i) < 0 && T.items[O.sur.i] && !geste) halo(g, T.items[O.sur.i], .35); if (!L.length || T.items.length && geste && O.sel.some(i => i >= T.items.length)) return; if (geste) return;
  L.forEach(it => halo(g, it, .55)); if (L.length === 1) poignees(L[0]).forEach(h => { if (h.q !== 'b' && h.q !== 'd') return carre(g, h.m); const [x, y] = toE(h.m); g.save(); g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#1f5fb5'; g.lineWidth = 1.6; g.stroke(); g.restore(); });
  const v = pivot(); if (v) { const c = toE(v.c), [x, y] = v.p; g.save(); g.strokeStyle = ORANGE; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, 8, -2.6, 1.6); g.stroke(); g.beginPath(); const q = [x + 8 * Math.cos(1.6), y + 8 * Math.sin(1.6)]; g.moveTo(q[0] + 4, q[1] - 4); g.lineTo(q[0], q[1]); g.lineTo(q[0] + 5, q[1] + 3); g.stroke(); g.beginPath(); g.arc(x, y, 2.6, 0, TAU); g.fillStyle = ORANGE; g.fill(); g.restore(); }
}
function halo(g, it, a) { g.save(); g.globalAlpha = a; if (it.t === 'text' || it.cote) { const Q = it.cote ? ligneCote(it) : points(it); g.strokeStyle = ORANGE; g.lineWidth = it.cote ? 5 : 1.5; g.lineCap = 'round'; g.beginPath(); Q.map(toE).forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); if (!it.cote) g.closePath(); g.stroke(); } else K.trace(g, { t: it.t, pts: it.pts, bulge: it.bulge, closed: it.closed, cx: it.cx, cz: it.cz, r: it.r, ls: 'plain', col: ORANGE, lw: (it.lw || 1) + 4 }); g.restore(); }
let CLIP = null;
const gid = () => 'g' + Math.random().toString(36).slice(2, 9);
function ote() { if (!O.sel.length) return; const a = etat(), X = new Set(O.sel), B = O.sel.map(i => T.items[i]).filter(i => i && i.bloc); T.items = T.items.filter((it, i) => !X.has(i)); O.sel = []; B.forEach(K.referme); K.valide(a); barre(); }
function colle(L, d) { if (!L || !L.length) return; const a = etat(), M = {}, n = T.items.length, f = K.style().floor; L.forEach(it => { const N = transforme(K.copie(it), q => plus(q, [d, d], 1)); if (N.g) N.g = M[N.g] = M[N.g] || gid(); N.floor = f; T.items.push(N); }); O.sel = L.map((x, i) => n + i); K.valide(a); barre(); }
const ACTIONS = {
  dupliquer() { colle(elus(), 12 / T.vue.k); }, supprimer: ote, grouper() { const a = etat(), g = gid(); O.sel.forEach(i => { T.items[i] = { ...T.items[i], g }; }); K.valide(a); barre(); }, degrouper() { const a = etat(); O.sel.forEach(i => { const N = { ...T.items[i] }; delete N.g; T.items[i] = N; }); K.valide(a); barre(); },
  arc() { O.arc = !O.arc; revise(); barre(); }, dernier() { outil().dernier(); }, ferme() { outil().ferme(); }, termine, moins() { corpsTexte(1 / 1.18); }, plus() { corpsTexte(1.18); }, quitte() { quitte(); K.etats(); }
};
/* le stylo ou sa couleur changent : les tracés choisis suivent */
function reteint(quoi) { sale.outils = true; if (T.outil !== 'choix' || !O || !O.sel.length) return; const a = etat(), s = K.style(); O.sel.forEach(i => { const it = T.items[i]; if (it.bloc) return; const N = { ...it, col: s.col }; if (it.t !== 'text' && !it.cote && !it.poche) { N.lw = s.lw; N.ls = s.ls; } if (it.poche || it.hf) { if (N.hf && N.hf.col) N.hf = { ...N.hf, col: s.col }; } T.items[i] = N; }); K.valide(a); }

/* ==================== le dessin importé, sous le calque ==================== */
/* F : l'image, son centre (x, z), ses mètres par pixel (sx, sy), son angle ; cal : une distance connue l'a mise à l'échelle */
let F = null, tGarde = 0, PROP = true, tLit = 0;
const base = f => new Promise(ok => { try { const r = indexedDB.open('BPO_TABLE', 1); r.onupgradeneeded = () => r.result.createObjectStore('dessin'); r.onsuccess = () => { try { f(r.result.transaction('dessin', 'readwrite').objectStore('dessin'), ok); } catch (e) { ok(null); } }; r.onerror = () => ok(null); } catch (e) { ok(null); } });
const cleDessin = () => 'niveau:' + T.etage;
function gardeDessin() { clearTimeout(tGarde); const c = cleDessin(), f = F; tGarde = setTimeout(() => base(s => { if (!f) s.delete(c); else { const { img, ...o } = f; s.put(o, c); } }), 250); }
async function ouvreDessin() { const c = cleDessin(), n = ++tLit, o = await base((s, ok) => { const r = s.get(c); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); }); if (n !== tLit) return; F = null; if (o && o.blob) try { F = { ...o, img: await image(o.blob) }; } catch (e) { } if (n !== tLit) return; sale.papier = true; panneau(false); K.etats(); }
const image = b => new Promise((ok, ko) => { const u = URL.createObjectURL(b), i = new Image(); i.onload = () => { ok(i); setTimeout(() => URL.revokeObjectURL(u), 1000); }; i.onerror = () => { URL.revokeObjectURL(u); ko(new Error('image')); }; i.src = u; });
const script = u => new Promise((ok, ko) => { const s = D.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => ko(new Error('pdfjs')); D.head.appendChild(s); });
/* un PDF : sa première page, à sa taille de papier ; même lecteur que le fond de plan de BPO */
async function pagePDF(f) { const U = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf'; if (typeof pdfjsLib === 'undefined') { await script(U + '.min.js'); pdfjsLib.GlobalWorkerOptions.workerSrc = U + '.worker.min.js'; } const pg = await (await pdfjsLib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise).getPage(1), v1 = pg.getViewport({ scale: 1 }), q = Math.min(4, 2800 / Math.max(v1.width, v1.height)), v = pg.getViewport({ scale: q }), c = D.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); await pg.render({ canvasContext: g, viewport: v }).promise; return { c, ppp: 72 * q }; }
async function importe(f) {
  if (!f) return; K.dit(fr('Lecture du dessin…')); let c, ppp = 0;
  try {
    if (/\.pdf$/i.test(f.name || '') || f.type === 'application/pdf') { const r = await pagePDF(f); c = r.c; ppp = r.ppp; }
    else { const i = await image(f), w = i.naturalWidth || 1600, h = i.naturalHeight || 1200, q = Math.min(1, 2800 / Math.max(w, h)); c = D.createElement('canvas'); c.width = Math.max(1, Math.round(w * q)); c.height = Math.max(1, Math.round(h * q)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height); }
  } catch (e) { K.dit(fr(e && e.message === 'pdfjs' ? 'Le lecteur de PDF ne s’est pas chargé. Importez plutôt une image JPG ou PNG.' : 'Ce fichier ne se lit pas. Choisissez une image ou un PDF.')); return; }
  if (!API.ouverte()) return; const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .9)), n = 96 / 25.4 * 1000 / T.vue.k, s = ppp ? .0254 / ppp * n : Math.min(P.w * .84 / c.width, P.h * .84 / c.height) / T.vue.k;
  tLit++; F = { img: c, blob, w: c.width, h: c.height, x: T.vue.x, z: T.vue.z, sx: s, sy: s, rot: 0, op: .7, cal: false }; PROP = true; gardeDessin(); K.dit(''); sale.papier = true; panneau(true); if (T.outil !== 'caler') prend('caler'); else neuf(); K.etats();
}
function choisisFichier() { const i = D.createElement('input'); i.type = 'file'; i.accept = 'image/*,.pdf,application/pdf'; i.onchange = () => importe(i.files && i.files[0]); i.click(); return i; }
function fond(g) { if (!F || !F.img) return; const c = toE([F.x, F.z]), k = T.vue.k; g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = F.op; g.imageSmoothingQuality = 'high'; g.translate(c[0], c[1]); g.rotate(F.rot); g.scale(F.sx * k, F.sy * k); g.drawImage(F.img, -F.w / 2, -F.h / 2); g.restore(); }
/* la distance A-B vaut v : l'image grandit autour de A ; sans les proportions, dans le seul sens de ces deux points */
function echelle(A, B, v) {
  const d = hyp(A, B); if (!(d > 1e-9) || !(v > 0)) return false; let fx = v / d, fy = fx;
  if (!PROP) { const w = tourne(B, A, -F.rot), x = Math.abs(w[0] - A[0]), y = Math.abs(w[1] - A[1]), g = x >= y; const r = v * v - (g ? y * y : x * x); if (r <= 0) return false; const f = Math.sqrt(r) / (g ? x : y); fx = g ? f : 1; fy = g ? 1 : f; }
  const c = tourne([F.x, F.z], A, -F.rot), n = tourne([A[0] + (c[0] - A[0]) * fx, A[1] + (c[1] - A[1]) * fy], A, F.rot); F.sx *= fx; F.sy *= fy; F.x = n[0]; F.z = n[1]; F.cal = true; gardeDessin(); return true;
}
function redresse(A, B) { const a = Math.atan2(B[1] - A[1], B[0] - A[0]), d = Math.round(a / (Math.PI / 2)) * Math.PI / 2 - a, c = mil(A, B), n = tourne([F.x, F.z], c, d); F.x = n[0]; F.z = n[1]; F.rot += d; gardeDessin(); }
function cadreDessin() { if (!F) return; const C = Math.abs(Math.cos(F.rot)), S = Math.abs(Math.sin(F.rot)), w = F.w * F.sx, h = F.h * F.sy, k = Math.min(P.w / (w * C + h * S), P.h / (w * S + h * C)) * .96, n = (K.echelles().find(([s]) => 96 / 25.4 * 1000 / s <= k) || [10000])[0]; T.vue.k = 96 / 25.4 * 1000 / n; T.vue.x = F.x; T.vue.z = F.z; K.bougeVue(); }
/* deux points sur l'image, sans aimant : ils se reprennent tant que la distance n'est pas validée */
const visePhoto = p => ({ m: toM([borne(p[0], P.x, P.x + P.w), borne(p[1], P.y, P.y + P.h)]), cale: false, guides: [] });
function geste2(p) {
  if (!F) { K.dit(fr('Importez d’abord un dessin.')); return null; } let i = -1; O.L.forEach((q, j) => { if (hyp(toE(q), p) < 20) i = j; }); const av = O.L.slice(); if (i < 0) { if (O.L.length > 1) O.L = []; O.L.push(toM(p)); i = O.L.length - 1; if (!i && O.L.length === 1) O.tire = p; } O.V = visePhoto(p); O.arme = false;
  return { bouge(q) { if (hyp(q, p) < 4) return; if (O.L.length === 1 && av.length === 0) { O.L.push(toM(q)); i = 1; } O.L[i] = O.V.m = visePhoto(q).m; }, annule() { O.L = av; O.arme = false; }, fin() { if (O.L.length === 2 && hyp(toE(O.L[0]), toE(O.L[1])) > 8) arme(); else if (O.L.length === 2) O.L.pop(); barre(); }, dessine() { } };
}
function arme() {
  if (T.outil === 'redresser') { redresse(O.L[0], O.L[1]); sale.papier = true; quitte(); K.etats(); return; } O.arme = true; let v = 0; const c = { unite: 'm', val: hyp(O.L[0], O.L[1]), extra: fr('distance réelle'), fixe(x) { v = x; }, valide() { if (!v) return arme(); const [A, B] = O.L; if (!echelle(A, B, v)) { K.dit(fr('Cette distance ne convient pas. Vérifiez les deux points.')); return arme(); } quitte(); cadreDessin(); panneau(true); K.etats(); K.dit(fr('Dessin à l’échelle.')); } };
  const m = toE(O.L[0]), n = toE(O.L[1]); K.cible(c, m[1] < n[1] ? m : n); const b = el('CoteVal'); setTimeout(() => { if (O && O.arme) { b.focus(); b.select(); } }, 0);
}
function dessine2(g) { const L = O.L.slice(); if (L.length === 1 && O.V && !O.arme) L.push(O.V.m); if (L.length === 2) { const [a, b] = L.map(toE); g.save(); g.strokeStyle = ORANGE; g.lineWidth = 2; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.restore(); } L.forEach(q => { const [x, y] = toE(q); g.save(); g.strokeStyle = ORANGE; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.moveTo(x - 14, y); g.lineTo(x + 14, y); g.moveTo(x, y - 14); g.lineTo(x, y + 14); g.stroke(); g.restore(); }); if (!L.length && O.p) { const [x, y] = O.p; g.save(); g.strokeStyle = ORANGE; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - 14, y); g.lineTo(x + 14, y); g.moveTo(x, y - 14); g.lineTo(x, y + 14); g.stroke(); g.restore(); } }
function panneau(v) { const b = el('Dessin'); if (!b) return; b.hidden = !v || !F; if (!b.hidden) { el('Note').hidden = true; if (!el('Conv').hidden) K.convertit(false); el('DessinMot').textContent = F.cal ? 'Dessin à l’échelle.' : 'Échelle provisoire : donnez une distance connue.'; el('DessinOp').value = Math.round(F.op * 100); el('DessinProp').checked = PROP; } }

/* ==================== boutons, tiroirs, barre de l'outil ==================== */
const COULEURS = [['', 'Noir'], ['#7a7f87', 'Gris'], ['#d0342c', 'Rouge'], ['#e07b1a', 'Orange'], ['#c79a00', 'Jaune'], ['#2e8b57', 'Vert'], ['#1f5fb5', 'Bleu'], ['#7b4fa3', 'Violet'], ['#c2417c', 'Rose'], ['#7a4a2a', 'Marron']];
const TRAITS = [['plain', 'Trait plein', 'M2 7H46'], ['dash', 'Tireté', 'M2 7h9M15 7h9M28 7h9M41 7h5'], ['double', 'Double', 'M2 5H46M2 9.500H46'], ['zigzag', 'Zigzag', 'M2 10l5-6 5 6 5-6 5 6 5-6 5 6 5-6 5 6'], ['wavy', 'Vague', 'M2 7q3-6 6 0t6 0 6 0 6 0 6 0 6 0 6 0'], ['cloud', 'Nuage', 'M2 10q4-9 8 0q4-9 8 0q4-9 8 0q4-9 8 0q4-9 8 0']];
const lot = (L, ic) => '<div>' + L.map(n => '<button type="button" data-o="' + n + '" aria-pressed="' + (T.outil === n) + '">' + svg(IC[OUTILS[n].ic]) + '<span>' + OUTILS[n].nom + '</span></button>').join('') + '</div>';
const choisit = c => { const n = c.dataset.o; K.blocs(null); if (n !== T.outil) prend(n); D.getElementById('td').focus({ preventScroll: true }); };
API.tiroirs = {
  dessiner: { ancre: () => 'Dessiner', html: () => lot(TRACES), clic: choisit }, coter: { ancre: () => 'Coter', html: () => lot(COTES), clic: choisit },
  encre: {
    ancre: () => 'Plume' + Math.max(0, [.13, .18, .25, .35, .5, .7].indexOf(T.plume)),
    html: () => '<p>Couleur</p><div class="td-teintes">' + COULEURS.map(([c, n]) => '<button type="button" data-c="' + c + '" title="' + n + '" aria-label="' + n + '" aria-pressed="' + ((T.coul[T.plume] || '') === c) + '"><i style="background:' + (c || '#1b1d22') + '"></i></button>').join('') + '<label title="Autre couleur"' + (T.coul[T.plume] && !COULEURS.some(c => c[0] === T.coul[T.plume]) ? ' class="td-choisie"' : '') + '><i></i><input type="color" id="tdTeinte" aria-label="Autre couleur" value="' + K.encreDe(T.plume) + '"></label></div><p>Type de trait</p><div class="td-traits">' + TRAITS.map(([v, n, d]) => '<button type="button" data-l="' + v + '" title="' + n + '" aria-label="' + n + '" aria-pressed="' + (T.ls === v) + '"><svg viewBox="0 0 48 14" aria-hidden="true"><path d="' + d + '"/></svg></button>').join('') + '</div>',
    clic(c) { if (c.dataset.c != null) teint(c.dataset.c); else { T.ls = c.dataset.l; reteint(); } K.blocs(null); K.garde(); D.getElementById('td').focus({ preventScroll: true }); }
  }
};
function teint(c) { if (c) T.coul[T.plume] = c; else delete T.coul[T.plume]; reteint(); K.etats(); }
API.boutons = () => [['Choisir', 'choisir', 'Choisir', 'Choisir, déplacer, modifier un tracé'], ['Dessiner', 'dessiner', 'Dessiner', 'Polyligne, spline, arc, rectangle, nuage, texte'], ['Coter', 'coter', 'Coter', 'Poser une cote']].map(b => '<button type="button" id="td' + b[0] + '" title="' + b[3] + '">' + svg(IC[b[1]]) + '<span>' + b[2] + '</span></button>').join('');
API.haut = () => '<button type="button" id="tdImporter" title="Importer un dessin">' + svg(IC.importer) + '<span class="td-l td-m">Importer un dessin</span><span class="td-court">Importer</span></button>';
API.note = '<p>« Importer un dessin » pose un croquis, une photo ou un PDF sous la feuille. Donnez une distance connue : il est à l’échelle.</p>';
API.boites = '<div id="tdBarre" role="toolbar" hidden></div><input id="tdTexte" type="text" autocomplete="off" aria-label="Texte" hidden><div id="tdDessin" hidden><h3>Dessin importé</h3><p id="tdDessinMot"></p><button type="button" id="tdDessinCale" class="td-vif">Mettre à l’échelle</button><label class="td-case"><input type="checkbox" id="tdDessinProp" checked><span>Garder les proportions</span></label><div class="td-bas"><button type="button" id="tdDessinDroit">Redresser</button><button type="button" id="tdDessinGlisse">Déplacer</button></div><label><span>Opacité</span><input type="range" id="tdDessinOp" min="10" max="100" step="5"></label><div class="td-bas"><button type="button" id="tdDessinAutre">Remplacer</button><button type="button" id="tdDessinOte">Retirer</button><button type="button" id="tdDessinFerme">Fermer</button></div></div>';
let tBarre = '';
function barre() {
  const b = el('Barre'); if (!b) return; const t = outil(); if (!t || !O || K.fam) { b.hidden = true; tBarre = ''; return; }              /* un tiroir ouvert prend sa place */ let L = t.boutons ? t.boutons() : [], mot = O.arme ? 'Tapez la distance réelle, puis Entrée.' : O.pret ? 'Cliquez l’emplacement de la cote.' : O.L.length > 1 && t.boutons ? '' : t.mot, x = '';
  if (T.outil === 'choix' && O.sel.length) { const S = elus(), u = S.length === 1 ? S[0] : null, g = S[0] && S[0].g && S.every(i => i.g === S[0].g); mot = u && modifiable(u) && !cliques(u) ? 'Carré : déplacer le point. Rond : tirer pour courber, cliquer pour ajouter un point. Alt + clic : retirer un point.' : ''; L = [['dupliquer', 'Dupliquer'], ...(S.length > 1 && !g ? [['grouper', 'Grouper']] : []), ...(S.some(i => i.g) ? [['degrouper', 'Dégrouper']] : []), ...(S.some(i => i.t === 'text' || i.cote) ? [['moins', 'A−'], ['plus', 'A+']] : []), ['supprimer', 'Supprimer']];
    if (u && u.closed && u.t === 'line' && !u.bulge && !u.poche && !u.bloc) x = '<label><span>Arrondi des angles</span><input id="tdArrondi" type="text" autocomplete="off" value="' + (u.round ? K.enClair(u.round) : '0').replace(/"/g, '&quot;') + '"></label>'; }
  const h = '<b>' + t.nom + '</b>' + (mot ? '<span>' + mot + '</span>' : '') + x + L.map(([a, n, on, vif]) => '<button type="button" data-a="' + a + '"' + (on != null ? ' aria-pressed="' + !!on + '"' : '') + (vif ? ' class="td-vif"' : '') + '>' + n + '</button>').join('') + '<button type="button" data-a="quitte" class="td-sort">Revenir au stylo</button>'; b.hidden = false; if (h !== tBarre) { tBarre = h; b.innerHTML = h; }
}
API.etatsOutils = (on, fam) => { if (T.outil) ['Eq45', 'Eq60', 'Eqvar', 'Compas'].forEach(b => on(b, false)); on('Choisir', T.outil === 'choix'); on('Dessiner', fam ? fam === 'dessiner' : TRACES.indexOf(T.outil) >= 0); on('Coter', fam ? fam === 'coter' : COTES.indexOf(T.outil) >= 0); el('Importer').setAttribute('aria-expanded', !el('Dessin').hidden); barre(); };
const CSS = [
  '#td .td-court,#td .td-g .td-l{display:none}#td .td-g .td-court{display:inline}',
  '#td .td-g button.td-p{position:relative}#td .td-g button.td-p::after{content:"";position:absolute;right:3px;bottom:3px;border:3px solid;border-color:transparent currentColor currentColor transparent;opacity:.6}#td .td-teint .td-corps{fill:var(--encre);opacity:1;stroke:rgba(255,255,255,.4);stroke-width:.7}#td .td-teint .td-mine{fill:var(--encre)}',
  '#td #tdBlocs[data-fam=dessiner] button,#td #tdBlocs[data-fam=coter] button{width:92px;padding:10px 4px 6px}#td #tdBlocs[data-fam=dessiner] svg,#td #tdBlocs[data-fam=coter] svg{width:34px;height:34px;stroke-width:1.3}#td #tdBlocs[data-fam=coter] button{width:122px}#td #tdBlocs[data-fam=poche] div{flex-wrap:wrap;max-width:474px}',
  '#tdBlocs[data-fam=encre] p{margin:0 2px 6px}#tdBlocs .td-teintes,#tdBlocs .td-traits{flex-wrap:wrap;max-width:318px;gap:5px;margin-bottom:10px}#td #tdBlocs .td-teintes button,#td #tdBlocs .td-teintes label{width:44px;height:44px;padding:6px;box-sizing:border-box}#td #tdBlocs .td-teintes i{display:block;width:100%;height:100%;border-radius:5px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.35)}#td #tdBlocs .td-teintes button[aria-pressed="true"]{border-width:2px;padding:5px}#td #tdBlocs .td-teintes label{position:relative;border:1px solid var(--ln);border-radius:8px;cursor:pointer}#td #tdBlocs .td-teintes label i{background:conic-gradient(#d0342c,#e0b01a,#2e8b57,#1f8fb5,#5a4fb5,#c2417c,#d0342c)}#td #tdBlocs .td-teintes input{position:absolute;width:1px;height:1px;opacity:0}#td #tdBlocs .td-teintes label:focus-within{outline:2px solid var(--am)}#td #tdBlocs .td-teintes label.td-choisie{border:2px solid var(--am);padding:5px}#td #tdBlocs .td-traits{margin-bottom:2px}#td #tdBlocs .td-traits button{width:98px;height:36px;padding:4px 8px;justify-content:center}#td #tdBlocs .td-traits svg{width:70px;height:20px;stroke-width:1.6}',
  '#tdBarre{position:absolute;left:0;right:0;bottom:24px;margin:0 auto;width:max-content;display:flex;align-items:center;gap:8px;max-width:calc(100% - 16px);box-sizing:border-box;padding:7px 8px 7px 14px;border:1px solid var(--ln);border-radius:9px;background:var(--pn);color:var(--dm);font-size:13px;box-shadow:0 -4px 22px rgba(0,0,0,.3)}#tdBarre b{color:var(--tx);font-weight:600;white-space:nowrap}#tdBarre>span{line-height:1.35;max-width:440px}#td #tdBarre button{flex:none;height:36px;padding:0 12px;border-color:var(--ln);color:var(--tx);font-size:13px;white-space:nowrap}#td #tdBarre button[aria-pressed="true"]{border-color:var(--am);background:var(--p2)}#td #tdBarre .td-vif,#td #tdDessin .td-vif{border-color:var(--am);background:var(--am);color:var(--sur);font-weight:600}#td #tdBarre .td-sort{color:var(--dm)}#tdBarre label{display:flex;align-items:center;gap:6px;white-space:nowrap}#td #tdArrondi{width:74px;height:32px;margin:0;padding:0 8px;box-sizing:border-box;border:1px solid var(--ln);border-radius:6px;background:var(--p2);color:var(--tx);font-size:13px}',
  '#td #tdTexte{position:absolute;box-sizing:border-box;margin:0;padding:0 4px;border:1px dashed ' + ORANGE + ';border-radius:3px;background:rgba(255,255,255,.75);font-family:system-ui,sans-serif;line-height:1.2;outline:0;box-shadow:none}',
  '#tdDessin{position:absolute;top:54px;inset-inline-end:12px;width:280px;max-width:calc(100% - 24px);max-height:calc(100% - 66px);overflow:auto;box-sizing:border-box;padding:14px 16px 16px;border:1px solid var(--ln);border-radius:9px;background:var(--pn);color:var(--tx);box-shadow:0 12px 32px rgba(0,0,0,.4)}#tdDessin h3{margin:0 0 6px;font:500 15px/1.2 Jost,Futura,"Century Gothic",system-ui,sans-serif}#tdDessin p{margin:0 0 10px;color:var(--dm);line-height:1.45}#td #tdDessin .td-vif{width:100%;height:38px;font-size:13px}#tdDessin label{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:10px 0;color:var(--dm)}#tdDessin .td-case{justify-content:flex-start;cursor:pointer}#tdDessin input[type=range]{flex:1;min-width:0;accent-color:var(--am)}#tdDessin input[type=checkbox]{accent-color:var(--am);width:16px;height:16px;margin:0}#td #tdDessin .td-bas button{flex:1;padding:0 6px}',
  '#td #tdTable.td-depose::after{content:"";position:absolute;inset:8px;border:2px dashed var(--am);border-radius:9px;pointer-events:none}',
  '@media (min-width:1380px) and (max-width:1639px){#tdBord{grid-template-columns:auto auto auto;justify-content:space-between}#tdCadran{margin:-26px 8px 0}#td .td-g button{min-width:46px;padding:0 3px;font-size:11.5px}#td .td-g button.td-p{min-width:34px}.td-g>s{margin:0 3px}}',
  '@media (max-width:899px){#tdBarre>span{max-width:260px;font-size:12px}}@media (max-width:759px){#tdBarre{left:8px;right:8px;bottom:8px;width:auto;max-width:none;overflow-x:auto;scrollbar-width:none;padding-left:10px}#tdBarre>span{flex:none;max-width:210px}#td #tdBarre button{height:40px}#td #tdBlocs[data-fam=dessiner] div{flex-wrap:wrap;justify-content:center}#td #tdBlocs[data-fam=dessiner] button{width:calc(33.3% - 6px)}#td #tdBlocs[data-fam=coter] div{flex-wrap:wrap}#td #tdBlocs[data-fam=coter] button{flex:1 0 40%}#tdDessin{top:auto;bottom:8px;max-height:60%}#td #tdTexte,#td #tdArrondi{font-size:16px}}'
].join('\n');
API.branche = () => {
  const st = D.createElement('style'); st.id = 'tdStyleOutils'; st.textContent = CSS; D.head.appendChild(st);
  K.clic('Choisir', () => { K.blocs(null); prend('choix'); }); K.clic('Dessiner', () => K.blocs('dessiner')); K.clic('Coter', () => K.blocs('coter'));
  /* petit écran : la barre du haut est pleine, « Importer » descend à côté de « Coter » */
  const q = window.matchMedia('(max-width:759px),(max-height:520px)'), range = () => { if (q.matches) el('Coter').after(el('Importer')); else el('Aide').before(el('Importer')); }; q.addEventListener('change', range); range();
  K.clic('Importer', () => { K.blocs(null); if (F) panneau(el('Dessin').hidden); else choisisFichier(); }); K.clic('DessinFerme', () => { if (/^(caler|redresser|glisser)$/.test(T.outil)) quitte(); panneau(false); }); K.clic('DessinAutre', choisisFichier);
  [['Cale', 'caler'], ['Droit', 'redresser'], ['Glisse', 'glisser']].forEach(([b, n]) => K.clic('Dessin' + b, () => prend(n))); K.clic('DessinOte', () => { if (/^(caler|redresser|glisser)$/.test(T.outil)) quitte(); F = null; gardeDessin(); panneau(false); sale.papier = true; });
  el('DessinOp').addEventListener('input', e => { if (F) { F.op = e.target.value / 100; sale.papier = true; gardeDessin(); } }); el('DessinProp').addEventListener('change', e => { PROP = e.target.checked; });
  el('Barre').addEventListener('click', e => { const c = e.target.closest('button'); if (!c || !ACTIONS[c.dataset.a]) return; ACTIONS[c.dataset.a](); sale.outils = true; K.etats(); if (!ECRIT) D.getElementById('td').focus({ preventScroll: true }); });
  el('Barre').addEventListener('change', e => { if (e.target.id !== 'tdArrondi' || !O || O.sel.length !== 1) return; const v = K.litLongueur(e.target.value), a = etat(), N = { ...T.items[O.sel[0]] }; if (v > 0) N.round = +v.toFixed(4); else delete N.round; T.items[O.sel[0]] = N; K.valide(a); });
  el('Texte').addEventListener('input', placeEcrit); el('Texte').addEventListener('blur', () => setTimeout(() => { if (ECRIT && D.activeElement !== el('Texte')) fermeTexte(true); }, 0));
  el('Blocs').addEventListener('input', e => { if (e.target.id === 'tdTeinte') { T.coul[T.plume] = e.target.value; K.etats(); sale.outils = true; } }); el('Blocs').addEventListener('change', e => { if (e.target.id === 'tdTeinte') { teint(e.target.value); K.blocs(null); K.garde(); } });
  /* un dessin se dépose ou se colle aussi sur la table */
  const t = el('Table'), fic = d => d && [...d.items || []].some(i => i.kind === 'file'); t.addEventListener('dragover', e => { if (!fic(e.dataTransfer)) return; e.preventDefault(); e.stopPropagation(); t.classList.add('td-depose'); }); t.addEventListener('dragleave', () => t.classList.remove('td-depose')); t.addEventListener('drop', e => { t.classList.remove('td-depose'); if (!fic(e.dataTransfer)) return; e.preventDefault(); e.stopPropagation(); importe(e.dataTransfer.files[0]); });
  window.addEventListener('paste', e => { if (!API.ouverte() || /^(INPUT|TEXTAREA)$/.test((D.activeElement || {}).tagName)) return; const f = [...(e.clipboardData && e.clipboardData.files || [])][0]; if (f) { e.preventDefault(); e.stopImmediatePropagation(); importe(f); } }, true);
};
/* clavier : reçu d'abord par la table */
API.saisie = (e, n) => { if (n.id === 'tdTexte') { if (e.key === 'Enter') { e.preventDefault(); fermeTexte(true); D.getElementById('td').focus({ preventScroll: true }); } else if (e.key === 'Escape') { e.preventDefault(); n.value = ECRIT && ECRIT.i != null ? T.items[ECRIT.i].s : ''; fermeTexte(false); D.getElementById('td').focus({ preventScroll: true }); } } else if (n.id === 'tdArrondi' && (e.key === 'Enter' || e.key === 'Escape')) { e.preventDefault(); n.blur(); } };
function touche(e, z, c) {
  const t = outil(), ch = T.outil === 'choix'; if (!t || !O) return false;
  if (c) { if (z === 'z' && !e.shiftKey && O.L.length && t.dernier) { t.dernier(); return true; } if (!ch) return false; if (z === 'a') { O.sel = T.items.map((x, i) => i); barre(); return true; } if (z === 'c' && O.sel.length) { CLIP = K.copie(elus()); return true; } if (z === 'x' && O.sel.length) { CLIP = K.copie(elus()); ote(); return true; } if (z === 'v' && CLIP) { colle(CLIP, 12 / T.vue.k); return true; } if (z === 'd' && O.sel.length) { ACTIONS.dupliquer(); return true; } if (z === 'g' && O.sel.length) { if (e.shiftKey) ACTIONS.degrouper(); else if (O.sel.length > 1) ACTIONS.grouper(); return true; } return false; }
  if (e.key === 'Escape') { if (G.size || !occupe()) return false; O.sel = []; neuf(); return true; } if (e.target && e.target.tagName === 'BUTTON' && /^(Enter| )$/.test(e.key)) return false; if (e.key === 'Enter') { termine(); return true; }
  if (e.key === 'Backspace' || e.key === 'Delete') { if (ch) ote(); else if (t.dernier && O.L.length) t.dernier(); return true; }
  if (ch && /^Arrow/.test(e.key) && O.sel.length) { const s = K.pas() * (e.shiftKey ? 10 : 1), d = { ArrowUp: [0, -s], ArrowDown: [0, s], ArrowLeft: [-s, 0], ArrowRight: [s, 0] }[e.key], a = etat(); O.sel.forEach(i => { if (!T.items[i].bloc) T.items[i] = transforme(T.items[i], q => plus(q, d, 1)); }); K.valide(a); return true; } if (/^Arrow/.test(e.key)) return true;
  return !!(t.touche && z.length === 1 && t.touche(z));
}
API.outil = { geste, survole, termine, dessine, direction, touche, lache() { if (O) neuf(); }, curseur: () => T.outil !== 'choix' ? T.outil === 'glisser' ? 'move' : 'crosshair' : G.size ? 'grabbing' : O && O.sur ? { vide: 'default', item: 'move', poignee: 'pointer', pivot: 'grab' }[O.sur.q] : 'default' };
Object.assign(API, { quitte, reteint, fond, surCote, ligneCote, peintCote, oublie() { if (O) { O.sel = []; if (O.L.length) neuf(); else barre(); } }, surOuvre() { F = null; panneau(false); ouvreDessin(); placeEcrit(); }, prendOutil: prend, importe });
Object.assign(K, { spline, itSpline, biarc, cotes, valeur, poignees, barre }); Object.defineProperties(K, { O: { get: () => O }, dessin: { get: () => F } });
})();
