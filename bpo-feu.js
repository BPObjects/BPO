/* ============================================================================
   BPO — feu (02/01/2027, demande AL)
   ----------------------------------------------------------------------------
   Un seul feu pour tous les objets qui brûlent : cheminées (bpo-cheminee.js),
   feux de camp, camping, barbecues (bpo-pleinair.js).
     1. OUTILS de modelage (G) : pierre taillée, moulures à onglets, tournage,
        tubes, bûches, braises. Tout finit dans FC par face() d'app.html : les
        exports et le rendu photo reçoivent donc les mêmes solides.
     2. FOYERS : chaque objet dit où il brûle (BPO_feu.source). Rien n'est
        enregistré dans la scène : les foyers se déduisent des réglages.
     3. VUE : flammes, fumée, étincelles et lueur, dessinées par
        bpo-ambiance.js après les objets ; tout se calcule à partir de
        l'horloge, un film refait donne les mêmes images.
   Scintillement au loin : une étincelle n'est jamais plus fine qu'un point
   d'écran ; il y en a moins, et moins vives. Une flamme lointaine perd son
   détail avant de descendre sous le point.
   Exports : aucune flamme ni particule, seulement les bûches et les braises.
   ============================================================================ */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_feu) return;
const TAU = Math.PI*2, cos = Math.cos, sin = Math.sin, min = Math.min, max = Math.max, hyp = Math.hypot;
const lim = (v, a, b) => max(a, min(b, v)), mel = (a, b, k) => a+(b-a)*k;
const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]], add = (a, b, k = 1) => [a[0]+b[0]*k, a[1]+b[1]*k, a[2]+b[2]*k];
const croix = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]], scal = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const nor = a => { const l = hyp(a[0], a[1], a[2]) || 1; return [a[0]/l, a[1]/l, a[2]/l]; };
/* tirage au hasard, toujours le même pour un même germe */
const alea = g => () => { g = (g+0x6D2B79F5)|0; let t = Math.imul(g^g>>>15, 1|g); t = t+Math.imul(t^t>>>7, 61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };

/* ============================ 1. OUTILS ============================ */
/* matière : { c couleur, t texture, ro poli, me métal, k échelle de la texture, r 1 = fil de la texture tourné, br braise 0 à 1, al } */
const echelle = t => { try { return texScl(t); } catch (e) { return 1; } };
/* une face ; n : normale voulue (le sens des points est remis d'aplomb), vn : normales lissées, du : décalage de texture, ax : plan de la texture (0 x, 1 y, 2 z) */
function f(V, n, m, vn, du, ax) {
  let V0 = 0, nx = 0, ny = 0, nz = 0; for (let i = 0; i < V.length; i++) { const a = V[i], b = V[(i+1)%V.length]; nx += a[1]*b[2]-a[2]*b[1]; ny += a[2]*b[0]-a[0]*b[2]; nz += a[0]*b[1]-a[1]*b[0]; }
  const l = hyp(nx, ny, nz); if (l < 1e-9) return; let g = [nx/l, ny/l, nz/l]; if (n && scal(g, n) < 0) { g = [-g[0], -g[1], -g[2]]; V = V.slice().reverse(); V0 = 1; if (vn) vn = vn.slice().reverse(); }
  const o = { verts: V, n: g, col: m.c, al: m.al || 1, mat9: 1, vn: vn || null, tex: m.t || null, ifc: null, hd: 1 };
  if (m.t) { const a = ax != null ? ax : (() => { const x = Math.abs(g[0]), y = Math.abs(g[1]), z = Math.abs(g[2]); return x > y && x > z ? 0 : y > z ? 1 : 2; })(), s = echelle(m.t)*(m.k || 1), d = du || [0, 0]; o.uv = V.map(p => { let u = a === 0 ? p[2] : p[0], v = a === 1 ? p[2] : p[1]; if (m.r) { const q = u; u = v; v = q; } return [(u+d[0])*s, (v+d[1])*s]; }); }
  if (m.al && m.al < .98) { o.tex = null; o.uv = null; }
  else if (m.br != null) { o.txm = 1; o.met = 3+lim(m.br, 0, 1); o.rgh = .95; o.braise = lim(m.br, 0, 1); if (m.brv) { o.brv = V0 ? m.brv.slice().reverse() : m.brv; } }
  else if (m.ro != null || !m.t) { o.txm = 1; o.met = m.me || 0; o.rgh = m.ro == null ? .7 : m.ro; }
  FC.push(o);
}
/* polygone plan quelconque (concave permis), coupé en triangles : P en 2D, pose(p) -> 3D */
function poly(P, pose, n, m, du, ax) {
  let A = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i+1)%P.length]; A += a[0]*b[1]-b[0]*a[1]; } if (A < 0) P = P.slice().reverse();
  const I = P.map((_, i) => i), cr = (a, b, c) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); let garde = 4*P.length*P.length;
  while (I.length > 3 && garde-- > 0) { let ok = false; for (let i = 0; i < I.length; i++) { const a = P[I[(i+I.length-1)%I.length]], b = P[I[i]], c = P[I[(i+1)%I.length]]; if (cr(a, b, c) <= 1e-12) continue;
      if (I.some(k => { const p = P[k]; return p !== a && p !== b && p !== c && cr(a, b, p) >= -1e-12 && cr(b, c, p) >= -1e-12 && cr(c, a, p) >= -1e-12; })) continue; f([a, b, c].map(pose), n, m, null, du, ax); I.splice(i, 1); ok = true; break; } if (!ok) break; }
  if (I.length >= 3) f(I.map(k => pose(P[k])), n, m, null, du, ax);
}
/* pavé aux arêtes abattues : c'est l'arête qui accroche la lumière. jeu(i, p) : déplace un coin (pierre irrégulière) */
function pave(x0, x1, y0, y1, z0, z1, m, o = {}) {
  if (x1-x0 < 1e-4 || y1-y0 < 1e-4 || z1-z0 < 1e-4) return; const b = min(o.b == null ? .003 : o.b, (x1-x0)*.45, (y1-y0)*.45, (z1-z0)*.45), B = [[x0, x1], [y0, y1], [z0, z1]], J = o.jeu || (p => p), du = o.du;
  const pt = (s, k) => { const p = [0, 1, 2].map(i => B[i][s[i]]+(i === k ? 0 : (s[i] ? -b : b))); return J(p, s, k); };
  for (let k = 0; k < 3; k++) { const u = (k+1)%3, v = (k+2)%3; for (let s = 0; s < 2; s++) { if (o.sans && o.sans.includes(k*2+s)) continue; const n = [0, 0, 0]; n[k] = s ? 1 : -1; f([[0, 0], [1, 0], [1, 1], [0, 1]].map(c => { const q = [0, 0, 0]; q[k] = s; q[u] = c[0]; q[v] = c[1]; return pt(q, k); }), n, m, null, du, k); } }
  if (b < 1e-4) return;
  for (let k = 0; k < 3; k++) { const u = (k+1)%3, v = (k+2)%3; for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) { const q0 = [0, 0, 0], q1 = [0, 0, 0]; q0[u] = q1[u] = a; q0[v] = q1[v] = c; q1[k] = 1; const n = [0, 0, 0]; n[u] = a ? 1 : -1; n[v] = c ? 1 : -1; f([pt(q0, u), pt(q1, u), pt(q1, v), pt(q0, v)], n, m, null, du, u); } }
  for (let i = 0; i < 8; i++) { const s = [i&1, i>>1&1, i>>2&1]; f([pt(s, 0), pt(s, 1), pt(s, 2)], s.map(v => v ? 1 : -1), m, null, du, 2); }
}
/* pierre irrégulière */
const pierre = (x0, x1, y0, y1, z0, z1, m, R, j = .008, b = .012) => { const C = {}; pave(x0, x1, y0, y1, z0, z1, m, { b, du: [R()*3, R()*3], jeu: (p, s) => { const k = s.join(''), d = C[k] || (C[k] = [(R()-.5)*j, (R()-.5)*j, (R()-.5)*j]); return add(p, d); } }); };
/* bande entre deux suites de points, lissée : N0, N1 les normales */
const bande = (A, B, NA, NB, m, du) => { for (let i = 0; i+1 < A.length; i++) f([A[i], A[i+1], B[i+1], B[i]], NA[i], m, [NA[i], NA[i+1], NB[i+1], NB[i]], du); };
/* normales d'un profil [[a, b]…], arêtes vives gardées au-delà de 40° ; rend pour chaque segment ses deux normales (vers la droite du tracé, signe s) */
const profilN = (P, s = 1) => { const S = []; for (let i = 0; i+1 < P.length; i++) { const d = [P[i+1][0]-P[i][0], P[i+1][1]-P[i][1]], l = hyp(d[0], d[1]) || 1; S.push([d[1]/l*s, -d[0]/l*s]); } const joint = (a, b) => a && b && a[0]*b[0]+a[1]*b[1] > .76 ? (q => { const l = hyp(q[0], q[1]); return [q[0]/l, q[1]/l]; })([a[0]+b[0], a[1]+b[1]]) : null; return S.map((n, i) => [joint(S[i-1], n) || n, joint(n, S[i+1]) || n]); };
/* tournage autour d'un axe vertical (ou z si o.z) : P = [[rayon, hauteur]…] du bas vers le haut */
function tour(cx, cy, cz, P, m, o = {}) { const n = o.n || 24, a0 = o.a0 || 0, a1 = o.a1 == null ? TAU : o.a1, N = profilN(P, o.dedans ? -1 : 1), mod = o.mod || (() => 1);
  const pos = (r, y, a) => { const q = r*mod(a, r); return o.z ? [cx+q*cos(a), cy+q*sin(a), cz+y] : [cx+q*cos(a), cy+y, cz+q*sin(a)]; }, no = (v, a) => o.z ? [v[0]*cos(a), v[0]*sin(a), v[1]] : [v[0]*cos(a), v[1], v[0]*sin(a)];
  for (let i = 0; i+1 < P.length; i++) { const [r0, y0] = P[i], [r1, y1] = P[i+1]; for (let k = 0; k < n; k++) { const a = mel(a0, a1, k/n), b = mel(a0, a1, (k+1)/n), V = [pos(r0, y0, a), pos(r0, y0, b), pos(r1, y1, b), pos(r1, y1, a)], W = [no(N[i][0], a), no(N[i][0], b), no(N[i][1], b), no(N[i][1], a)]; if (r0 < 1e-5) { V.splice(0, 1); W.splice(0, 1); } else if (r1 < 1e-5) { V.splice(3, 1); W.splice(3, 1); } f(V, no([N[i][0][0]+N[i][1][0], N[i][0][1]+N[i][1][1]], (a+b)/2), m, W); } } }
const disque = (cx, cy, cz, r, m, o = {}) => { const n = o.n || 24, V = []; for (let i = 0; i < n; i++) { const a = TAU*i/n; V.push(o.z ? [cx+r*cos(a), cy+r*sin(a), cz] : [cx+r*cos(a), cy, cz+r*sin(a)]); } f(V, o.z ? [0, 0, o.bas ? -1 : 1] : [0, o.bas ? -1 : 1, 0], m); };
/* tube le long d'une suite de points ; r : rayon ou liste */
function tube(P, r, m, n = 8, o = {}) { const L = P.length, R = i => Array.isArray(r) ? r[i] : r, A = []; let u = null;
  for (let i = 0; i < L; i++) { const t = o.ferme ? nor(sub(P[(i+1)%L], P[(i+L-1)%L])) : nor(sub(P[min(L-1, i+1)], P[max(0, i-1)])); u = u ? nor(add(u, t, -scal(u, t))) : nor(croix(t, Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0])); const w = croix(t, u), c = [], nn = []; for (let k = 0; k <= n; k++) { const a = TAU*k/n, d = add([u[0]*cos(a), u[1]*cos(a), u[2]*cos(a)], w, sin(a)); nn.push(d); c.push(add(P[i], d, R(i))); } A.push([c, nn, t]); }
  for (let i = 0; i+1 < L+(o.ferme ? 1 : 0); i++) { const a = A[i], b = A[(i+1)%L]; for (let k = 0; k < n; k++) f([a[0][k], a[0][k+1], b[0][k+1], b[0][k]], a[1][k], m, [a[1][k], a[1][k+1], b[1][k+1], b[1][k]]); }
  if (!o.ferme && !o.ouvert) { f(A[0][0].slice(0, n), A[0][2].map(v => -v), o.bout || m); f(A[L-1][0].slice(0, n), A[L-1][2], o.bout || m); } }
const barre = (a, b, r, m, n) => tube([a, b], r, m, n);
/* moulure filée le long d'un tracé horizontal [[x, z]…], coupée d'onglet. prof = [[débord, hauteur]…] ; le débord est à droite du tracé quand on avance */
function filee(T, y, prof, m, o = {}) { const L = T.length, D = []; for (let i = 0; i+1 < L; i++) { const d = [T[i+1][0]-T[i][0], T[i+1][1]-T[i][1]], l = hyp(d[0], d[1]); D.push([d[0]/l, d[1]/l]); }
  const dr = d => [-d[1], d[0]], G0 = T.map((p, i) => { const a = D[max(0, i-1)], b = D[min(L-2, i)], na = dr(a), nb = dr(b), k = 1/max(.25, (1+na[0]*nb[0]+na[1]*nb[1])/2), q = [(na[0]+nb[0])/2*k, (na[1]+nb[1])/2*k]; return q; }), N = profilN(prof, 1);
  const P = (i, j) => [T[i][0]+G0[i][0]*prof[j][0], y+prof[j][1], T[i][1]+G0[i][1]*prof[j][0]];
  for (let i = 0; i+1 < L; i++) { const d = dr(D[i]), lis = o.lisse ? [i, i+1].map(k => { const a = dr(D[max(0, k-1)]), b = dr(D[min(L-2, k)]); return a[0]*b[0]+a[1]*b[1] > .7 ? nor([a[0]+b[0], 0, a[1]+b[1]]) : [d[0], 0, d[1]]; }) : [[d[0], 0, d[1]], [d[0], 0, d[1]]], W = (v, k) => [lis[k][0]*v[0], v[1], lis[k][2]*v[0]]; for (let j = 0; j+1 < prof.length; j++) f([P(i, j), P(i+1, j), P(i+1, j+1), P(i, j+1)], W([N[j][0][0]+N[j][1][0], N[j][0][1]+N[j][1][1]], 0), m, [W(N[j][0], 0), W(N[j][0], 1), W(N[j][1], 1), W(N[j][1], 0)]); }
  return j => T.map((_, i) => P(i, j)); }
/* moulure en cadre dans un plan vertical face à +z ; prof = [[vers l'intérieur, saillie]…] */
function cadre(x0, x1, y0, y1, z, prof, m) { const N = profilN(prof, -1), A = s => [[x0+s, y0+s], [x1-s, y0+s], [x1-s, y1-s], [x0+s, y1-s]], D = [[0, 1], [-1, 0], [0, -1], [1, 0]]; if (min(x1-x0, y1-y0) < 2.05*prof[prof.length-1][0]) return;
  for (let j = 0; j+1 < prof.length; j++) { const a = A(prof[j][0]), b = A(prof[j+1][0]), za = z+prof[j][1], zb = z+prof[j+1][1]; for (let k = 0; k < 4; k++) { const q = (k+1)%4, d = D[k], n0 = [d[0]*N[j][0][0], d[1]*N[j][0][0], N[j][0][1]], n1 = [d[0]*N[j][1][0], d[1]*N[j][1][0], N[j][1][1]]; f([[a[k][0], a[k][1], za], [a[q][0], a[q][1], za], [b[q][0], b[q][1], zb], [b[k][0], b[k][1], zb]], add(n0, n1), m, [n0, n0, n1, n1]); } } }

/* ---- le bois : une bûche de a à b. o.br : braise 0 à 1, o.fendue, o.n facettes, o.court : rayon aux bouts ---- */
const ECORCE = { c: [88, 70, 54], ro: .95 }, COUPE = { c: [199, 172, 134], ro: .9 }, CHARBON = { c: [30, 27, 25], ro: .95 }, CENDRE = { c: [150, 145, 138], ro: 1 };
function buche(a, b, r, R, o = {}) { const br = o.br, noir = o.noir, n = o.n || 10, L = o.seg || 5, t = nor(sub(b, a)), u = nor(croix(t, Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), w = croix(t, u), ph = R()*9, J = [], G = []; for (let k = 0; k < n; k++) J.push(1+(R()-.5)*(noir ? .30 : .20)); for (let i = 0; i <= (L+1)*n; i++) G.push((R()-.5)*(noir ? .13 : .04));
  const fd = an => o.fendue && cos(an-.6) > .25 ? .62/max(.62, cos(an-.6)+.25) : 1, P = (i, k) => { k %= n; const q = i/L, c = add(add(a, sub(b, a), q), w, r*.16*sin(q*3+ph)), an = TAU*k/n, e = r*(J[k]+G[i*n+k])*(1+.07*sin(q*9+ph+k))*fd(an)*(noir ? .94+.10*Math.abs(q*2-1) : 1); return add(add(c, u, e*cos(an)), w, e*sin(an)); };
  const Q = Array.from({ length: L+1 }, (_, i) => Array.from({ length: n }, (_, k) => P(i, k))), no = (i, k) => { k = (k+n)%n; const x = sub(Q[i][(k+1)%n], Q[i][(k+n-1)%n]), y = sub(Q[min(L, i+1)][k], Q[max(0, i-1)][k]); return nor(croix(x, y)); }, N = Q.map((l, i) => l.map((_, k) => no(i, k))), feu = (i, k) => lim((br || 0)*(.42+.72*(1-Math.abs(i/L*2-1))-.42*N[i][(k+n)%n][1]), 0, 1);
  for (let i = 0; i < L; i++) for (let k = 0; k < n; k++) { const V = [Q[i][k], Q[i][(k+1)%n], Q[i+1][(k+1)%n], Q[i+1][k]], a0 = TAU*(k+.5)/n, N0 = add([u[0]*cos(a0), u[1]*cos(a0), u[2]*cos(a0)], w, sin(a0)), q = Math.abs((i+.5)/L*2-1), nu = o.fendue && cos(a0-.6) > .25; let m, vn = [N[i][k], N[i][(k+1)%n], N[i+1][(k+1)%n], N[i+1][k]];
    if (noir) { const e = lim((q-(1-(o.bout == null ? .3 : o.bout)))/.25, 0, 1), c0 = nu ? [128, 98, 68] : [78, 62, 49]; m = { c: CHARBON.c.map((v, j) => mel(v, c0[j], e*.9)), br: br || 0, brv: [feu(i, k), feu(i, k+1), feu(i+1, k+1), feu(i+1, k)] }; } else { m = nu ? { c: [178, 138, 92], ro: .9 } : ECORCE; if (o.fendue) vn = null; } f(V, N0, m, vn, [ph, ph]); }
  for (const e of [0, L]) f(Q[e], e ? t : t.map(v => -v), noir ? { c: [92, 72, 53], br: (br || 0)*.12 } : COUPE); }
/* lit de braises et de cendre : monticule ovale */
function braises(cx, y, cz, rx, rz, h, R, br, o = {}) { const n = o.n || 26, K = 7, A = []; for (let i = 0; i <= K; i++) { const l = []; for (let s = 0; s < n; s++) { const a = TAU*s/n, q = i/K, e = 1+.10*sin(a*3+1)+.07*sin(a*5+2)+(i > 4 ? (R()-.5)*.10 : 0); l.push([cx+rx*q*e*cos(a), y+(i === K ? 0 : h*(1-q*q)*(.72+.55*R())), cz+rz*q*e*sin(a)]); } A.push(l); }
  const N = A.map((l, i) => l.map((_, s) => { const u = sub(l[(s+1)%n], l[(s+n-1)%n]), v = sub(A[min(K, i+1)][s], A[max(0, i-1)][s]); let q = croix(u, v); q = nor(i ? q : [0, 1, 0]); return q[1] < 0 ? q.map(x => -x) : q; })), ch = i => br*lim(1.5-Math.pow(i/K, 2)*1.9, 0, 1.15);
  for (let i = 0; i < K; i++) for (let s = 0; s < n; s++) { const s1 = (s+1)%n, c = [0, 1, 2].map(j => mel([46, 41, 38][j], [122, 117, 111][j], lim((i-1)/(K-2.5), 0, 1))), V = [A[i][s], A[i][s1], A[i+1][s1], A[i+1][s]], W = [N[i][s], N[i][s1], N[i+1][s1], N[i+1][s]], B = [ch(i), ch(i), ch(i+1), ch(i+1)]; if (!i) { V.shift(); W.shift(); B.shift(); } f(V, [0, 1, 0], { c, br, brv: B }, W); }
  const c = Math.round((o.mcx == null ? 16 : o.mcx)); for (let i = 0; i < c; i++) { const a = R()*TAU, q = Math.sqrt(R())*.80, r = (.010+.014*R())*(o.t || 1), x = cx+rx*q*cos(a), z = cz+rz*q*sin(a), y0 = y+h*(1-q*q)*.85; pierre(x-r, x+r, y0-r*.3, y0+r*1.1, z-r*.8, z+r*.8, { c: [40, 35, 32], br: br*(.75+.4*R())*(1-q*.4) }, R, r*.9, r*.3); } }
/* galets d'un brûleur à gaz */
function galets(x0, x1, y, z0, z1, R, n, c = [176, 172, 166]) { for (let i = 0; i < n; i++) { const r = .012+.014*R(), x = mel(x0+r, x1-r, R()), z = mel(z0+r, z1-r, R()), g = .75+.35*R(); tour(x, y-.25*r, z, [[0, 0], [r*.8, r*.18], [r, r*.55], [r*.72, r*.95], [0, r*1.12]], { c: c.map(v => min(255, v*g)), ro: .6 }, { n: 7 }); } }

/* ============================ 2. FOYERS ============================ */
/* ce que disent les objets pendant build() ; releve(fn) les ramasse */
let REL = null; const source = s => { if (s && s.i > 0) (REL || seuls).push(Object.assign({ x: 0, y: 0, z: 0, w: .3, d: .2, h: .4, k: 'bois', i: 1, fu: 0, et: 0, dir: 0, rf: .5 }, s)); };
const MODES = {}; /* mode -> 1 : objets qui peuvent brûler */
function foyers(it, faces) { const out = []; const va = (i, ch) => { if (!i) return; if (i.group) { (i.children || []).forEach(c => va(c, ch.concat(i))); return; } if (!MODES[i.mode]) return; const s = REL; REL = []; try { scnLocalFaces(i); } catch (e) {} const L = REL; REL = s; for (const q of L) out.push({ s: q, ch: ch.length ? ch.concat(i) : [] }); }; va(it, []);
  if (!out.length) return null; /* dans un groupe, la pose des enfants entre dans le repère du groupe */
  for (const o of out) { let M = null; for (const c of o.ch.slice(1)) M = M ? mul(M, scnModel(c)) : scnModel(c); o.s.M = M; } return out.map(o => o.s); }
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c*4+r] = a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3]; return o; };
const peut = it => !!it && (it.group ? (it.children || []).some(peut) : !!MODES[it.mode]);
/* l'objet montré seul : ses foyers, au moment de build() */
let seuls = []; const debut = () => { if (!REL) seuls = []; };
/* objet agrandi : ses foyers, à partir du n-ième, grandissent avec lui */
const compte = () => (REL || seuls).length, echelle9 = (n, k) => { const L = REL || seuls; for (let i = n; i < L.length; i++) { const s = L[i]; for (const q of ['x', 'y', 'z', 'w', 'd', 'h', 'rf', 'rb', 'plaf']) if (s[q]) s[q] *= k; if (s.fumee) s.fumee = s.fumee.map(v => v*k); } };

/* ============================ 3. VUE ============================ */
const VS = `
layout(location=0)in vec3 p;layout(location=1)in vec2 q;layout(location=2)in vec4 a;layout(location=3)in vec4 b;
out vec2 vQ;out vec4 vA,vB;out vec3 vP;
void main(){vQ=q;vA=a;vB=b;vP=p;gl_Position=uVP*vec4(p,1.);}`;
/* a : genre (0 flamme, 1 lueur, 2 etincelle, 3 fumee), germe, force, temps propre ; b : carburant (0 bois, 1 gaz, 2 ethanol, 3 charbon), detail 0 a 1, allure, souffle */
const FS = `
in vec2 vQ;in vec4 vA,vB;in vec3 vP;out vec4 o;
float nf(vec2 p){return vn(p);}
void main(){
  float g=vA.x,s=vA.y,f=vA.z,t=vA.w;vec2 q=vQ;
  if(g>2.5){ // fumee : bouffee douce, eclairee par le ciel
    float r=length(q);if(r>1.)discard;float n=nf(q*1.7+s*7.+vec2(0.,-t*.35))*.6+nf(q*4.1+s*3.+vec2(t*.2,-t*.5))*.4;float k=smoothstep(1.,.15,r+(.5-n)*.9)*f;
    vec3 c=(uZen*.55+uHor*.45)*.55+uSunC*max(uSun.y,0.)*.06+vec3(1.,.42,.12)*vB.x*.05*uFk;o=vec4(c*mix(vec3(.62),vec3(1.),n),1.)*k;return;}
  if(g>1.5){float r=dot(q,q);if(r>1.)discard;float k=exp(-r*3.2)*f;o=vec4(vec3(1.,.40,.08)*k*uFk*5.,k*.25);return;}
  if(g>.5){float r=length(q);if(r>1.)discard;float k=pow(1.-r,2.4)*f;o=vec4(vec3(1.,.36,.09)*k*uFk*.34,0.);return;}
  // flamme
  float y=q.y,det=vB.y;if(y>1.||y<0.)discard;
  float bois=vB.x<.5?1.:0.,sou=vB.w;
  float n0=nf(vec2(s*17.3,y*1.15-t*1.15+s*5.))-.5;              // la langue se courbe
  float n1=nf(vec2(q.x*1.5+s*9.1,y*2.5-t*2.1+s*3.))-.5;       // ses bords roulent
  float n2=(nf(vec2(q.x*3.9+s*4.7,y*5.2-t*3.6))-.5)*det;      // petites langues
  float x=q.x+n0*y*(1.15+.5*sou)+n1*.62*smoothstep(0.,.45,y)+n2*.26*smoothstep(.05,.6,y);
  float w=vB.z*pow(1.-y,.62)*(.42+.62*smoothstep(0.,.20,y))*(1.-.30*y);
  float e=1.-abs(x)/max(w,.02);
  float lic=(nf(vec2(q.x*2.3+s*13.,y*3.3-t*2.7+9.))-.5);      // trous et flammes detachees vers le haut
  float m=e+lic*(.25+1.5*y*y)+n2*.5*y-y*y*.22;
  float aa=max(fwidth(m),.001),k=smoothstep(-aa*.5,.34+aa,m)*smoothstep(0.,.07,y)*smoothstep(1.,.86,y);
  if(k<.004)discard;
  float fil=mix(1.,.62+.76*nf(vec2(x*5.5+s*21.,y*2.1-t*3.1)),det); // voiles verticaux
  float coeur=smoothstep(.10,.95,m);
  float T=clamp(k*(1.12-.62*y)*fil*(.62+.55*coeur),0.,1.25);  // temperature
  vec3 c=mix(vec3(.90,.055,.002),vec3(1.,.19,.010),smoothstep(.10,.42,T));c=mix(c,vec3(1.,.38,.045),smoothstep(.38,.74,T));c=mix(c,vec3(1.,.60,.17),smoothstep(.72,1.12,T));
  float L=mix(.20,1.25,smoothstep(.10,1.10,T));
  if(vB.x>.5&&vB.x<2.5){float eth=vB.x>1.5?1.:0.;float bl=smoothstep(mix(.30,.46,eth),.02,y);c=mix(c,vec3(.10,.30,1.),bl*.86);L*=mix(1.,.34,bl)*mix(.95,.70,eth);}
  if(vB.x>3.5){c=mix(vec3(.16,.42,1.),vec3(.03,.12,1.),smoothstep(0.,.7,y));L*=.55;}else if(vB.x>2.5){c=mix(c,vec3(1.,.26,.03),.45);L*=.62;}
  float al=k*f*(.40+.45*coeur)*mix(1.,.55,y);
  o=vec4(c*L*k*f*uFk,al*.92);}`;
const QUAD = [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]], CARRE = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
const HAS = (() => { const r = alea(20270102), a = new Float32Array(8192); for (let i = 0; i < a.length; i++) a[i] = r(); return a; })(), H = (i, j) => HAS[((i*37+j*911)&8191)], HC = (i, j, c) => { const v = Math.sin(i*12.9898+j*78.233+c*37.719)*43758.5453; return v-Math.floor(v); };
const TAILLE = 13; /* p3 q2 a4 b4 */
/* lueur qui vacille : lente, rapide, et de petits sursauts */
const vacille = (t, g) => { const v = .5+.5*Math.sin(t*2.3+g)*Math.sin(t*3.7+g*2.1), r = Math.sin(t*11.3+g*5)*.5+Math.sin(t*17.9+g*3)*.3+Math.sin(t*6.1+g)*.6; return .84+.20*(v-.5)+.085*r; };
class Vue { constructor(gl) { this.gl = gl; this.vao = gl.createVertexArray(); this.b = gl.createBuffer(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.b); [3, 2, 4, 4].reduce((o, n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, TAILLE*4, o*4); return o+n; }, 0); gl.bindVertexArray(null); this.t = new Float32Array(TAILLE*6*4000); this.k = 0; }
  quad(P, U, W, a, b, C) { if (this.k+TAILLE*6 > this.t.length) return; const t = this.t; let k = this.k; for (const [u, v] of C) { t[k] = P[0]+U[0]*u+W[0]*v; t[k+1] = P[1]+U[1]*u+W[1]*v; t[k+2] = P[2]+U[2]*u+W[2]*v; t[k+3] = u; t[k+4] = v; t[k+5] = a[0]; t[k+6] = a[1]; t[k+7] = a[2]; t[k+8] = a[3]; t[k+9] = b[0]; t[k+10] = b[1]; t[k+11] = b[2]; t[k+12] = b[3]; k += TAILLE; } this.k = k; }
  /* L : foyers du monde (liste) ; E : { eye, X, Y, Z axes de l'œil, pt taille d'un point à 1 m, t, vent, low, derriere : foyers fermés par une vitre, ou les autres } */
  remplit(L, E) { this.k = 0; const t = E.t, lo = L.map(s => [s, hyp(s.p[0]-E.eye[0], s.p[1]-E.eye[1], s.p[2]-E.eye[2])]).sort((a, b) => b[1]-a[1]);
    for (const [s, D] of lo) { const pt = D*E.pt, g = s.g, I = s.i, charb = s.k === 'charbon', car = s.k === 'rechaud' ? 4 : s.k === 'gaz' ? 1 : s.k === 'ethanol' ? 2 : charb ? 3 : 0, he = s.h*s.e, W = s.w*s.e, Dp = s.d*s.e; if (he/pt < .5) { this.lueur(s, E, D); continue; }
      const vue = nor(sub(E.eye, s.p)), dh = nor([vue[0], 0, vue[2]]), haut = lim(Math.abs(vue[1]), 0, 1), dr = [dh[2], 0, -dh[0]]; /* de dessus, la flamme se couche un peu vers l'œil, sinon elle deviendrait une ligne */
      const up = nor([-dh[0]*haut*.45*Math.sign(vue[1] || 1), 1, -dh[2]*haut*.45*Math.sign(vue[1] || 1)]), det = lim((he/pt-26)/90, 0, 1), vx = E.vent*s.air;
      this.lueur(s, E, D);
      if (!charb || I > .55) { const ligne = car && car !== 3 && W > Dp*2.2, bou = s.k === 'bougie', la = bou ? .5 : ligne ? .36 : .52, n = bou ? 1 : Math.round(lim(ligne ? W/(he*.30)+2 : 5+5*I+W*5, 4, E.low ? 13 : 22)*(he/pt < 30 ? .55 : 1)), Q = [];
        for (let j = 0; j < n; j++) { const sx = H(j, 1+g), sz = H(j, 2+g), pr = .9+1.5*H(j, 3+g), ph = H(j, 4+g), u = (t/pr+ph)%1, cy = Math.floor(t/pr+ph), vif = bou ? 1 : Math.pow(Math.sin(Math.PI*u), .55);
          let x, z; if (ligne) { x = ((j+.5)/n-.5)*2+(sx-.5)*1.2/n; z = (sz-.5)*.6; } else { const a = TAU*(j*.618034+HC(j, 7, cy)*.10), r = bou ? 0 : Math.sqrt((j+.5)/n)*(.72+.2*HC(j, 9, cy)); x = r*cos(a); z = r*sin(a); }
          const ce = ligne ? 1 : 1-.50*(x*x+z*z), hh = he*ce*(ligne ? .62+.55*HC(j, 5, cy) : .55+.60*HC(j, 5, cy))*(.45+.55*vif)*(j%4 === 3 ? 1.18 : 1), ww = max(pt*.8, min(hh*la*1.25, ligne ? he*.42 : max(W, Dp)*1.05)*(.8+.4*sx));
          const P = [x*W*.5, 0, z*Dp*.5], R = s.R, p = [s.p[0]+R[0]*P[0]+R[2]*P[2], s.p[1]-he*.035, s.p[2]+R[1]*P[0]+R[3]*P[2]]; Q.push([p, hh, ww, j, (.55+.45*vif)*(charb ? (I-.5)*1.2 : min(1, .5+I*.5)), x*vue[0]+z*vue[2]]); }
        Q.sort((a, b) => a[5]-b[5]); for (const [p, hh, ww, j, fo] of Q) { const U = [dr[0]*ww, 0, dr[2]*ww], V = [up[0]*hh+vx*hh*.45, up[1]*hh, up[2]*hh+vx*hh*.19]; this.quad(p, U, V, [0, H(j, 11+g)*9+.3, fo, t*(.78+.3*H(j, 6+g))*Math.pow(.45/max(.06, he), .32)], [car, det, .66, vx], QUAD); } }
      if (s.et > .01 && !E.calme) { const n = Math.round(s.et*(E.low ? 26 : 60)*lim(he/.5, .4, 2.2)*(pt > .004 ? .5 : 1)); for (let j = 0; j < n; j++) { const pr = 1.1+1.9*H(j, 21+g), q = t/pr+H(j, 22+g), u = q%1, c = Math.floor(q), a = TAU*HC(j, 1, c), ra = W*.38*HC(j, 2, c), T = u*pr, m = s.plaf ? min(s.plaf, 9) : 9, v0 = (.8+1.5*HC(j, 3, c))*Math.sqrt(he/.5), Y = he*.18+v0*T*(1-.18*T); if (Y > m) continue;
          const to = a+T*(1.5*HC(j, 4, c)+.6), R1 = ra+T*.16*(.4+HC(j, 5, c)), p = [s.p[0]+cos(to)*R1+vx*T*.9+.05*sin(t*5+j), s.p[1]+Y, s.p[2]+sin(to)*R1+vx*T*.4+.05*cos(t*4.3+j*2)], r0 = (.0035+.004*H(j, 23+g))*Math.sqrt(lim(he/.5, .5, 2)), r = max(r0, pt*.75), k = min(1, r0*r0/(r*r)*1.6); if (r > r0 && H(j, 25) > .25+.75*k) continue; /* au loin : moins d'étincelles, jamais sous le point */
          const fo = (1-u)*(u < .06 ? u/.06 : 1)*(.55+.45*sin(t*21+j*3)*(r > r0 ? 0 : 1))*Math.max(.35, k), X = E.X, Z = E.Y; this.quad(p, [X[0]*r, X[1]*r, X[2]*r], [Z[0]*r*1.9, Z[1]*r*1.9, Z[2]*r*1.9], [2, j, fo, t], [0, 0, 0, 0], CARRE); } }
      if (s.fu > .01) this.fumee(s, E, D); }
    return this.k/TAILLE; }
  lueur(s, E, D) { let face9 = 1, r = s.h*s.e*(s.k === 'charbon' ? 1 : 1.55)+.05; const v = vacille(E.t, s.g), X = E.X, Y = E.Y, c = [s.p[0], s.p[1]+s.h*s.e*.42, s.p[2]], V = nor(sub(E.eye, c)), av = min(max(s.w, s.d)*s.e*.8+.06, D*.5), p = add(c, V, av) /* devant l'objet, sinon son disque coupait les bûches */; if (s.dir) { const a = V[0]*s.R[2]+V[2]*s.R[3], b = V[0]*s.R[0]+V[2]*s.R[1], q = s.rot ? a*cos(s.rot)+b*sin(s.rot) : a; face9 = lim(((s.dir > 1 ? Math.abs(q) : q)-.05)/.35, 0, 1); } if (!face9) return; r *= (D-av)/D; this.quad(p, [X[0]*r, X[1]*r, X[2]*r], [Y[0]*r, Y[1]*r, Y[2]*r], [1, 0, min(1.2, s.i)*face9*v*(s.k === 'bougie' ? .4 : .8), 0], [0, 0, 0, 0], CARRE); }
  fumee(s, E) { const q = s.sm || s.p, he = s.h*s.e, n = Math.round((E.low ? 9 : 16)*(.5+.5*s.fu)), ec = s.sm ? .6 : lim(he/.5, .5, 2), X = E.X, Y = E.Y; const L = []; for (let j = 0; j < n; j++) { const pr = 6.5, u = (E.t/pr+(j+.3*H(j, 31))/n)%1, T = u*pr, y = (s.sm ? .02 : he*.75)+(.62*T+.02*T*T)*ec, d = (.05+.09*T)*ec, w = .18+E.vent*.9; L.push([[q[0]+w*T*.42*Math.pow(u, .35)+d*sin(j*2.4+E.t*.35), q[1]+y, q[2]+w*T*.18*Math.pow(u, .35)+d*cos(j*1.7+E.t*.3)], (.09+.20*T)*ec*(s.sm ? .8 : 1), s.fu*.52*min(1, u*7)*Math.pow(1-u, 1.4), j]); }
    L.sort((a, b) => hyp(...sub(b[0], E.eye))-hyp(...sub(a[0], E.eye))); for (const [p, r, k, j] of L) this.quad(p, [X[0]*r, X[1]*r, X[2]*r], [Y[0]*r, Y[1]*r, Y[2]*r], [3, H(j, 33)*9, k, E.t], [s.sm ? 0 : s.i*Math.exp(-(p[1]-q[1])/(.6*he+.3)), 0, 0, 0], CARRE); }
  dessine(n) { const gl = this.gl; if (!n) return; gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferData(gl.ARRAY_BUFFER, this.t.subarray(0, this.k), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, n); } }

/* foyers d'un objet, dans le monde. M : sa pose */
function monde(F, M, g) { return F.map((s, i) => { const A = s.M ? mul(M, s.M) : M, tf = (x, y, z) => [A[0]*x+A[4]*y+A[8]*z+A[12], A[1]*x+A[5]*y+A[9]*z+A[13], A[2]*x+A[6]*y+A[10]*z+A[14]], l = hyp(A[0], A[2]) || 1; return Object.assign({}, s, { p: tf(s.x, s.y, s.z), R: [A[0]/l, A[2]/l, A[8]/l, A[10]/l], e: 1, g: g*7+i*3, air: s.abri ? 0 : 1, sm: s.fumee ? tf(...s.fumee) : null }); }); }
/* lumière des foyers : [x, y, z, sens] et [r, v, b, 1]. sens : 0 partout ; sinon le feu éclaire devant lui (bpo-ambiance.js, lamps()) : arrondi du rayon de l'âtre, côté, angle */
function lumieres(L, t) { return L.map(s => { const v = vacille(t, s.g), ch = s.k === 'charbon', he = s.h*s.e, k = Math.pow(lim(he, .03, 1.6)/.5, 1.15)*Math.pow(lim(max(s.w, s.d)/.4, .25, 4), .35)*lim(s.i, 0, 1.5)*v*(ch ? .55 : s.k === 'bougie' ? 1.6 : s.k === 'ethanol' || s.k === 'rechaud' ? .7 : 1), a = (Math.atan2(s.R[2], s.R[3])+(s.rot || 0)+2*TAU)%TAU, c = s.k === 'rechaud' ? [.35, .5, 1] : ch ? [1, .25, .05] : [1, .33, .075];
  return { p: [s.p[0]+.03*sin(t*9+s.g), s.p[1]+he*.42+.02*sin(t*7.3), s.p[2]+.03*cos(t*8.1+s.g)], w: s.dir ? a+1+10*(Math.round(s.rf*50)+1)+10000*(s.dir-1) : 0, r: s.rb == null ? .3 : s.rb*s.e, c: c.map(x => x*k*1.45) }; }); }

/* rendu photo : chaque feu devient une image de flammes face à l'œil, en petites facettes lumineuses et transparentes rangées par force ; une lampe l'accompagne, et les vraies ombres font le reste */
function photo(oeil, ex, t) { const out = { lampes: [], lots: [] }, L = []; try { if (MODE === 'scene') (SCENE.instances || []).forEach((i, k) => { const q = peut(i) && foyers(i); if (q) L.push(...monde(q, scnModel(i), k)); }); else if (MODES[MODE]) L.push(...monde(seuls, [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1], 0)); } catch (e) { return out; }
  const h2 = (x, y) => { const v = Math.sin(x*127.1+y*311.7)*43758.5453; return v-Math.floor(v); }, nf = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let a = x-i, b = y-j; a = a*a*(3-2*a); b = b*b*(3-2*b); return mel(mel(h2(i, j), h2(i+1, j), a), mel(h2(i, j+1), h2(i+1, j+1), a), b); }, ss = (a, b, x) => { x = lim((x-a)/(b-a), 0, 1); return x*x*(3-2*x); }, cm = (a, b, k) => a.map((v, i) => mel(v, b[i], k)), fk = 1.1/(ex || 1), NV = 18, seaux = Array.from({ length: NV }, () => ({ c: [0, 0, 0], n: 0, p: [] }));
  for (const l of lumieres(L, t)) out.lampes.push({ pos: [l.p[0], l.p[1]+.03, l.p[2]], radius: .32, color: l.c, intensity: 3 });
  for (const s of L) { if (s.k === 'charbon' && s.i <= .55) continue; const v = new Vue9(); v.remplit([s], { eye: oeil, X: [1,0,0], Y: [0,1,0], Z: [0,0,1], pt: .0008, t, vent: .1, low: false, calme: true }); if (!v.q.length) continue; const e = nor(sub(oeil, s.p)), dh = nor([e[0], 0, e[2]]), X = [dh[2], 0, -dh[0]], haut = s.h*1.45, la = Math.max(s.w, s.d)*.62+s.h*.45, ny = lim(Math.round(haut/.006), 30, 110), nx = lim(Math.round(2*la/.006), 20, 170), G = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const px = mel(-la, la, (i+.5)/nx), py = mel(-s.h*.05, haut, (j+.5)/ny); let C = [0, 0, 0]; for (const q of v.q) { const y = (py-(q.p[1]-s.p[1]))/q.U[3]; if (y <= 0 || y >= 1) continue; const cx = (q.p[0]-s.p[0])*X[0]+(q.p[2]-s.p[2])*X[2], x0 = (px-cx)/q.U[4]; if (Math.abs(x0) > 1) continue; const g = q.a[1], T0 = q.a[3], n0 = nf(g*17.3, y*1.15-T0*1.15+g*5)-.5, n1 = nf(x0*1.5+g*9.1, y*2.5-T0*2.1+g*3)-.5, n2 = nf(x0*3.9+g*4.7, y*5.2-T0*3.6)-.5, x = x0+n0*y*1.15+n1*.62*ss(0, .45, y)+n2*.26*ss(.05, .6, y), w = .66*Math.pow(1-y, .62)*(.42+.62*ss(0, .2, y))*(1-.3*y), m = 1-Math.abs(x)/Math.max(w, .02)+(nf(x0*2.3+g*13, y*3.3-T0*2.7+9)-.5)*(.25+1.5*y*y)+n2*.5*y-y*y*.22, k = ss(0, .34, m)*ss(0, .07, y)*ss(1, .86, y); if (k < .02) continue; const fil = .62+.76*nf(x*5.5+g*21, y*2.1-T0*3.1), T = lim(k*(1.12-.62*y)*fil*(.62+.55*ss(.1, .95, m)), 0, 1.25);
        let c = cm([.9,.055,.002], [1,.19,.01], ss(.1, .42, T)); c = cm(c, [1,.38,.045], ss(.38, .74, T)); c = cm(c, [1,.6,.17], ss(.72, 1.12, T)); let li = mel(.2, 1.25, ss(.1, 1.1, T)); const cb = q.b[0]; if (cb > .5 && cb < 2.5) { const bl = ss(cb > 1.5 ? .46 : .3, .02, y); c = cm(c, [.1,.3,1], bl*.86); li *= mel(1, .34, bl); } const al = k*q.a[2]; C = C.map((u, z) => u*(1-al*.5)+c[z]*li*al); }
      const lu = Math.max(...C); if (lu < .03) continue; const z = lim(Math.round(Math.log(lu/.03)/Math.log(2.6/.03)*(NV-1)), 0, NV-1), S9 = seaux[z], dx = la/nx*1.02, dy = haut/ny*.54; for (let u = 0; u < 3; u++) S9.c[u] += C[u]; S9.n++; const P = (a, b) => [s.p[0]+X[0]*(px+a*dx), s.p[1]+py+b*dy, s.p[2]+X[2]*(px+a*dx)], A = P(-1,-1), B = P(1,-1), D = P(1,1), E9 = P(-1,1); S9.p.push(...A, ...B, ...D, ...A, ...D, ...E9); } }
  for (const S9 of seaux) if (S9.n) out.lots.push({ c: S9.c.map(v => v/S9.n*fk), p: S9.p }); return out; }
/* la même recette de flammes que la vue, sans carte graphique */
class Vue9 extends Object { constructor() { super(); this.q = []; } quad(p, U, V, a, b) { if (a[0] === 0) this.q.push({ p, U: [0, 0, 0, V[1], hyp(U[0], U[2])], a, b }); } lueur() {} fumee() {} }
Vue9.prototype.remplit = function (L, E) { const t0 = TAILLE; void t0; return Vue.prototype.remplit.call(this, L, E); };

window.BPO_feu = { photo, compte, echelle: echelle9, G: { f, poly, pave, pierre, tour, disque, tube, barre, filee, cadre, buche, braises, galets, bande, alea, lim, mel, nor, add, sub, croix, TAU, ECORCE, COUPE, CHARBON, CENDRE }, source, MODES, foyers, debut, seuls: () => seuls, peut, VS, FS, Vue, monde, lumieres, vacille };
})();
