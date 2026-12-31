/* BPO - AVION A BANDEROLE (30/12/2026, AL : « un avion qui a un bandeau derriere lui »).
   Modele vhavi-11 du catalogue des vehicules, type avion. Le paquet data/vehicules/vhavi-11.js contient tout l'objet au repos (avion, helice, cable,
   toile, lettres) : pose, exporte ou photographie a l'arret, il n'a besoin de rien d'ici. Ce module ne fait que le mouvement.
   REGLES
   - meme horloge que les personnages et les rotors : « Animer », « Pause », « Revenir au depart » et le film pilotent l'onde et l'helice ;
   - la banderole passe la ou l'avion est passe : chaque troncon lit sa place sur le trajet de bpo-roule.js, a sa distance derriere l'avion ;
   - l'onde de l'instant zero est deja dans le paquet : rien ne saute au depart. onde() est la meme que dans la fabrique du paquet ;
   - entre deux noeuds (tous les DX) tout est lineaire : les lettres, decoupees dans la toile, ne s'en decollent jamais ;
   - jamais en miroir : le texte est ecrit a l'endroit sur chaque face, le miroir des autres vehicules est ignore ici. */
(function (G) {
'use strict';
var A = G.BPO_hanim, R = G.BPO_roule; if (G.BPO_banderole) return; if (!A || !R || !R._k.litS) { console.warn('[banderole] parcours absents'); return; }
var ID = 'vhavi-11', XH = -4.9, YH = 1.42, YC = 3.35, DX = .25, DB = 16, L0 = 116, H0 = 5.5, EP = .03, AXE = 1.25, TEXTE = 'Happy New Year, full of fantastic projects using BPO', LMIN = 8, LMAX = 250, HMIN = 1, HMAX = 12, NCAR = 120, TAU = 2 * Math.PI, HELICE = 'Pales d\'hélice', TOILE = 'Toile de la banderole', LETTRES = 'Lettres de la banderole', TRAINE = /^(Câble de remorquage|Toile de la banderole|Lettres de la banderole)$/;
var E = new WeakMap(), uid = 0, brut = false, dedans = 0, vivants = new Set(), FF = new Map(), J = A._J;
function est(it) { return !!(it && !it.group && it.mode === 'vehicule' && it.params && it.params.modele === ID); }
function enScene() { try { return MODE === 'scene' && !!SCENE && !!SCENE.instances; } catch (e) { return false; } }
function lis(a, b, t) { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); }

/* des vagues longues et douces (12 degres au plus) : plus raides, elles se cachent l'une l'autre des qu'on regarde la toile de biais, et mangent les lettres.
   a la distance d du crochet, a l'instant t : [ecart lateral, sa pente vers l'avant, vrille, hauteur] */
function onde(d, t, o) { var e = 1 - Math.exp(-d / 40), a = .6 * Math.pow(e, 1.1), p = TAU * (d / 27 - .3 * t) + .6, q = TAU * (d / 11.5 - .62 * t) + 2.1, s = Math.sin(p) + .15 * Math.sin(q);
  o[0] = a * s; o[1] = -(.66 * Math.pow(Math.max(e, 1e-9), .1) * (1 - e) / 40 * s + a * TAU * (Math.cos(p) / 27 + .15 * Math.cos(q) / 11.5)); o[2] = .05 * e * Math.sin(TAU * (d / 23 - .33 * t) + 1.1); o[3] = .3 * e * Math.sin(TAU * (d / 25 - .3 * t)); return o; }

/* ==================== le texte, la longueur et la hauteur de la toile ====================
   params.bandT (absent : TEXTE), params.bandL en cm (absent ou 0 : au plus juste du texte), params.bandH en cm. Rien de touche : la toile du paquet, telle quelle.
   Les capitales font la moitie de la hauteur de la toile ; si le texte ne tient pas dans la longueur demandee, elles rapetissent. */
function police() { var L = G.BPO_lettrage; return L && L.FONTS && L.FONTS.arrondie || null; }
function demande() { if (demande.t && Date.now() - demande.t < 15000) return; demande.t = Date.now(); var L = G.BPO_lettrage, e; if (!L) return; e = document.createElement('script'); e.src = 'data/lettrage/polices/arrondie.js?v=' + L.VER; e.onerror = function () { e.remove(); }; document.head.appendChild(e); }
function borne(v, a, b, d) { v = +v; return isFinite(v) && v > 0 ? Math.max(a, Math.min(b, v)) : d; }
function texte(p) { return p.bandT == null ? TEXTE : Array.from(String(p.bandT).replace(/\s+/g, ' ').trim()).slice(0, NCAR).join(''); }
/* un caractere absent de la police prend sa lettre sans accent, sinon rien */
function lettre(P, c) { if (P.g[c]) return c; c = c.normalize ? c.normalize('NFD').charAt(0) : c; return P.g[c] ? c : null; }
function chasse(P, t) { var x = 0; Array.from(t).forEach(function (c) { c = lettre(P, c); if (c) x += P.g[c][0] + 34 + (c === ' ' ? 60 : 0); }); return x; }
function conf(p) { var t = texte(p), H = borne(p.bandH / 100, HMIN, HMAX, H0), L = borne(p.bandL / 100, LMIN, LMAX, 0), P; L = Math.round(L / DX) * DX; if (t === TEXTE && H === H0 && (!L || L === L0)) return { std: 1, t: t, L: L0, H: H0, auto: !L };
  if (!(P = police())) { demande(); return { std: 1, attend: 1, t: t, L: L || L0, H: H, auto: !L }; } var w = chasse(P, t) / P.cap, a = !L; if (a) L = Math.max(LMIN, Math.min(LMAX, Math.ceil((w * H / 2 + 2.25) / DX) * DX));
  return { t: t, L: L, H: H, auto: a, cap: w ? Math.min(H / 2, (L - Math.min(2.25, L * .1)) / w) : 0, w: w }; }

/* toile et lettres : une seule nappe decoupee, sans rien de superpose. Dans chaque tranche entre deux sommets des contours, les bords des lettres ne se croisent pas :
   de bas en haut, toile, lettre, toile... Rend [lettre ?, a, b, c], points (u depuis la queue, y depuis l'axe) */
function decoupe(c) { var P = police(), q = c.cap / 176, S = [], T = [], n = Math.round(c.L / DX), i, j, h = c.H / 2, seg = Array.from({ length: n }, function () { return []; }); q = DX / Math.max(16, Math.ceil(DX / Math.max(q, 1e-3)));
  if (c.cap) { var k = c.cap / P.cap, x = c.L / 2 - c.w * c.cap / 2, y0 = 1e9, y1 = -1e9; Array.from(c.t).forEach(function (ch) { ch = lettre(P, ch); if (!ch) return; G.BPO_lettrage.groupes(P, ch, 4).forEach(function (g) { [g.o].concat(g.h).forEach(function (R) { var r = R.map(function (p) { y0 = Math.min(y0, p[1] * k); y1 = Math.max(y1, p[1] * k); return [Math.round((x + p[0] * k) / q), p[1] * k]; }); r.forEach(function (p, i) { var b = r[(i + 1) % r.length]; if (p[0] !== b[0]) S.push(p[0] < b[0] ? [p, b] : [b, p]); }); }); }); x += (P.g[ch][0] + 34 + (ch === ' ' ? 60 : 0)) * k; });
    var dy = -(y0 + y1) / 2, m = Math.round(DX / q); S.forEach(function (s) { for (var i = Math.max(0, Math.floor(s[0][0] / m)); i < n && i * m < s[1][0]; i++) seg[i].push(s); }); }
  var tri = function (l, a, b, e) { if (Math.abs((b[0] - a[0]) * (e[1] - a[1]) - (b[1] - a[1]) * (e[0] - a[0])) > 1e-9) T.push([l, a, b, e]); }, trap = function (l, u, v, a, b, e, f) { tri(l, [u, a], [v, b], [v, f]); tri(l, [u, a], [v, f], [u, e]); };
  for (i = 0; i < n; i++) { var A = seg[i]; if (!A.length) { trap(0, i * DX, (i + 1) * DX, -h, -h, h, h); continue; } var X = new Set([i * m, (i + 1) * m]); A.forEach(function (s) { s.forEach(function (p) { if (p[0] > i * m && p[0] < (i + 1) * m) X.add(p[0]); }); }); X = Array.from(X).sort(function (a, b) { return a - b; });
    for (j = 0; j + 1 < X.length; j++) { var u = X[j], v = X[j + 1], at = function (s, x) { return s[0][1] + (s[1][1] - s[0][1]) * (x - s[0][0]) / (s[1][0] - s[0][0]) + dy; }, B = A.filter(function (s) { return s[0][0] <= u && s[1][0] >= v; }).map(function (s) { return [at(s, u), at(s, v)]; }).sort(function (a, b) { return a[0] + a[1] - b[0] - b[1]; }), z = [-h, -h];
      B.concat([[h, h]]).forEach(function (b, r) { trap(r % 2, u * q, v * q, z[0], z[1], b[0], b[1]); z = b; }); } }
  return T; }

/* les pieces mobiles, remises a plat : n0 premiere face, puis par coin [d, y, z] et sa normale. Elles sont les dernieres du paquet */
function range(D) { var W = [], n = D.n, i, o, k, a; for (i = 0; i < D.NN; i++) W.push(onde(i * DX, 0, [0, 0, 0, 0])); D.W = W; D.k = new Uint16Array(n * 3); D.q = new Float32Array(n * 3); for (o = D.h * 3; o < n * 3; o++) { a = D.p[o * 3] / DX; k = Math.min(D.NN - 2, Math.floor(a + 1e-4)); D.k[o] = k; D.q[o] = Math.max(0, a - k); } return D; }
function houle(D, o) { var k = D.k[o], a = D.q[o]; return [0, 1, 2, 3].map(function (x) { return D.W[k][x] + (D.W[k + 1][x] - D.W[k][x]) * a; }); }
function duPaquet() { var c = typeof VH_CACHE !== 'undefined' && VH_CACHE[ID], f = c && c.ready && c.faces; if (!f || !f.length) return null; if (duPaquet.F && duPaquet.F.src === f) return duPaquet.F;
  var n0 = 0, n, i, j, P, N, g, o, D; while (n0 < f.length && f[n0].mat !== HELICE) n0++; n = f.length - n0; if (!n) return null; FF.clear();
  D = { src: f, f: f, n0: n0, n: n, h: 0, L: L0, H: H0, YC: YC, NN: Math.round((DB + L0) / DX) + 1, p: new Float32Array(n * 9), m: new Float32Array(n * 9) };
  for (i = 0; i < n; i++) { g = f[n0 + i]; if (!TRAINE.test(g.mat)) D.h = i + 1; for (j = 0; j < 3; j++) { P = g.verts[j]; o = i * 3 + j; D.p.set(D.h > i ? P : [Math.max(0, XH - P[0]), P[1], P[2]], o * 3); } } range(D);
  for (i = 0; i < n; i++) for (j = 0; j < 3; j++) { N = f[n0 + i].vn[j]; o = i * 3 + j; if (i < D.h) { D.m.set(N, o * 3); continue; } var w = houle(D, o), y = D.p[o * 3 + 1] - w[3], nx = N[0] + w[1] * N[2], ny = N[1] + w[2] * N[2], l = Math.hypot(nx, ny, N[2]) || 1; D.p[o * 3 + 1] = y; D.p[o * 3 + 2] -= w[0] + (y - YC) * w[2]; D.m.set([nx / l, ny / l, N[2] / l], o * 3); }
  return duPaquet.F = D; }
/* la fiche d'une toile sur mesure ; celle du paquet sinon */
function fiches(p) { var S = duPaquet(), c, D, cl; if (!S) return null; c = conf(p); if (c.std) return S; cl = JSON.stringify([c.t, c.L, c.H]); if (D = FF.get(cl)) { FF.delete(cl); FF.set(cl, D); return D; }
  var yc = Math.max(YC, c.H / 2 + .6), DT = DB + c.L, P = [], M = [], F = [], T = decoupe(c), i, j, h = c.H / 2, mod = {}; S.f.slice(S.n0).forEach(function (g) { mod[g.mat] = mod[g.mat] || g; });
  var face = function (mat, a, n) { a.forEach(function (v) { P.push(v[0], v[1], v[2]); M.push(n[0], n[1], n[2]); }); F.push(mat); }, quad = function (a, b, d, e, n) { face(TOILE, [a, b, d], n); face(TOILE, [a, d, e], n); };
  /* le cable suit l'axe de la toile, la patte d'oie et la barre s'ouvrent a sa hauteur */
  for (i = 0; i < S.n && S.f[S.n0 + i].mat !== TOILE; i++) { for (j = i * 9; j < i * 9 + 9; j += 3) { var d = S.p[j], y = S.p[j + 1]; if (i >= S.h) y = d < 10.9 ? y + (yc - YC) * Math.pow(d / 11, 1.3) : yc + (y - YC) * c.H / H0; P.push(d, y, S.p[j + 2]); M.push(S.m[j], S.m[j + 1], S.m[j + 2]); } F.push(S.f[S.n0 + i].mat); }
  T.forEach(function (t) { face(t[0] ? LETTRES : TOILE, t.slice(1).map(function (a) { return [DT - a[0], yc + a[1], EP]; }), [0, 0, 1]); }); T.forEach(function (t) { face(t[0] ? LETTRES : TOILE, t.slice(1).map(function (a) { return [DB + a[0], yc + a[1], -EP]; }), [0, 0, -1]); });
  for (d = DB; d < DT - 1e-6; d += DX) [1, -1].forEach(function (s) { var y = yc + s * h, Q = [[d + DX, y, EP], [d, y, EP], [d, y, -EP], [d + DX, y, -EP]]; if (s < 0) Q.reverse(); quad(Q[0], Q[1], Q[2], Q[3], [0, s, 0]); });
  [[DB, 1], [DT, -1]].forEach(function (e) { var Q = [[e[0], yc - h, EP], [e[0], yc - h, -EP], [e[0], yc + h, -EP], [e[0], yc + h, EP]]; if (e[1] < 0) Q.reverse(); quad(Q[0], Q[1], Q[2], Q[3], [e[1], 0, 0]); });
  D = range({ src: S.src, n0: S.n0, n: F.length, h: S.h, L: c.L, H: c.H, YC: yc, NN: Math.round(DT / DX) + 1, p: new Float32Array(P), m: new Float32Array(M) });
  D.f = S.f.slice(0, S.n0).concat(F.map(function (mat, i) { var V = [], N = [], g = mod[mat], j, o, a; if (i < S.h) return S.f[S.n0 + i]; for (j = 0; j < 3; j++) { o = i * 3 + j; a = o * 3; var w = houle(D, o), y = D.p[a + 1], x = D.m[a] - w[1] * D.m[a + 2], ny = D.m[a + 1] - w[2] * D.m[a + 2], l = Math.hypot(x, ny, D.m[a + 2]) || 1; V.push([XH - D.p[a], y + w[3], D.p[a + 2] + w[0] + (y - yc) * w[2]]); N.push([x / l, ny / l, D.m[a + 2] / l]); } return { verts: V, n: N[0], vn: N, col: g.col, al: 1, role: g.role, mat: mat, uv: null, txf: null, txo: 0 }; }));
  FF.set(cl, D); if (FF.size > 8) FF.delete(FF.keys().next().value); return D; }

function fiche(it) { var H = E.get(it); if (!H) E.set(it, H = { u: ++uid, t0: 0, lots: [], t: -1 }); return H; }
function etat(it) { if (brut || !est(it) || !(J.on || J.t > 0) || !enScene() || SCENE.instances.indexOf(it) < 0 || !duPaquet()) return null; var H = fiche(it); if (H.mort) return null; H.F0 = fiches(it.params); return H; }

/* ==================== la forme du moment, dans le repere de l'avion ==================== */
/* sur le trajet, a l'abscisse s ; avant le depart d'un trace ouvert, la ligne droite d'ou il vient */
function lieu(T, s) { var av = 0, a, q; if (T.ferme) s = (s % T.L + T.L) % T.L; else if (s < 0) { av = s; s = 0; } a = Math.min(T.n - 1, Math.floor(s / T.h)); q = R._k.litS(T, a, Math.min(1, s / T.h - a), 0, {}); q.c = Math.cos(q.cap); q.s = Math.sin(q.cap); q.x += q.c * av; q.z += q.s * av; return q; }
/* noeuds : place C, avant T, haut U, cote S. Sans trajet, tout droit derriere l'avion */
function noeuds(it, H) { var q = R.genre(it) && R.actif(it) ? R.pose(it) : null, T = q && R.trajet(it), L = [], i, d, w = 0, M, v = function (x, y, z) { return [M[0] * x + M[1] * y + M[2] * z, M[4] * x + M[5] * y + M[6] * z, M[8] * x + M[9] * y + M[10] * z]; };
  if (T) { var r = R._E.get(it); w = lis(0, 2.5, J.t - (r && r.t0 > 0 ? r.t0 : 0)); }
  var NN = H.F0.NN; for (i = 0; i < NN; i++) { d = i * DX; L.push({ g: 1, C: [XH - d, 0, 0], T: [1, 0, 0], U: [0, 1, 0], S: [0, 0, 1] }); } if (!w) return L;
  M = scnModel(it); var U = v(0, 1, 0), c0 = null; for (i = 0; i < NN; i++) { d = i * DX; var p = lieu(T, q.s - d + XH), C = v(p.x - M[12], p.y - M[13], p.z - M[14]), n = L[i], k = function (a, b) { return [0, 1, 2].map(function (j) { return a[j] + (b[j] - a[j]) * w; }); };
    /* le cable part du crochet, ou que l'inclinaison de l'avion l'ait mis */ if (!i) c0 = [XH - C[0] - U[0] * YH, YH - C[1] - U[1] * YH, -C[2] - U[2] * YH]; var e = Math.exp(-d / 6); C = [C[0] + c0[0] * e, C[1] + c0[1] * e, C[2] + c0[2] * e];
    /* la toile se tend dans les virages : g reduit l'onde selon la courbure, lue sur 16 m */ var va = lieu(T, q.s - d + XH + 8).cap - lieu(T, q.s - d + XH - 8).cap; va = Math.abs(Math.atan2(Math.sin(va), Math.cos(va))) / 16; n.g = 1 + (1 / (1 + 40 * va) - 1) * w;
    n.C = k(n.C, C); n.T = k(n.T, v(p.c, 0, p.s)); n.U = k(n.U, U); n.S = k(n.S, v(-p.s, 0, p.c)); } return L; }
function calcule(it, H) { var T = R.genre(it) ? R.trajet(it) : null, f = H.F0, YC = f.YC, NN = f.NN; if (H.t === J.t && H.T === T && H.F === f && H.p) return H; var n = f.n * 3, i, j, k, a, o, p = H.p && H.p.length === n * 3 ? H.p : new Float32Array(n * 3), m = H.m && H.m.length === n * 3 ? H.m : new Float32Array(n * 3), t = J.t, L = noeuds(it, H), B = new Float32Array(NN * 16);
  L.forEach(function (n, i) { var w = onde(i * DX, t, [0, 0, 0, 0]).map(function (v) { return v * n.g; }); n.w = w; for (j = 0; j < 3; j++) { B[i * 16 + j] = n.C[j] + n.U[j] * w[3] + n.S[j] * (w[0] - YC * w[2]); B[i * 16 + 3 + j] = n.U[j] + n.S[j] * w[2]; B[i * 16 + 6 + j] = n.S[j]; B[i * 16 + 9 + j] = n.T[j]; } B[i * 16 + 12] = w[1]; B[i * 16 + 13] = w[2]; });
  var g = G.BPO_rotors ? BPO_rotors.angle({ q: 0, n: 2, s: 1 }, t) : 0, c = Math.cos(g), s = Math.sin(g), h = f.h * 3;
  for (i = 0; i < h; i++) { o = i * 3; var y = f.p[o + 1] - AXE, z = f.p[o + 2]; p[o] = f.p[o]; p[o + 1] = AXE + c * y - s * z; p[o + 2] = s * y + c * z; y = f.m[o + 1]; z = f.m[o + 2]; m[o] = f.m[o]; m[o + 1] = c * y - s * z; m[o + 2] = s * y + c * z; }
  for (; i < n; i++) { o = i * 3; k = f.k[i] * 16; a = f.q[i]; var Y = f.p[o + 1], Z = f.p[o + 2], b = 1 - a, x = f.m[o], fz = f.m[o + 2], pe = B[k + 12] * b + B[k + 28] * a, vr = B[k + 13] * b + B[k + 29] * a, nx = x - pe * fz, ny = f.m[o + 1] - vr * fz, l = 0;
    for (j = 0; j < 3; j++) { var U = B[k + 3 + j] * b + B[k + 19 + j] * a, S = B[k + 6 + j] * b + B[k + 22 + j] * a; p[o + j] = B[k + j] * b + B[k + 16 + j] * a + U * Y + S * Z; m[o + j] = (B[k + 9 + j] * b + B[k + 25 + j] * a) * nx + (U - S * vr) * ny + S * fz; l += m[o + j] * m[o + j]; }
    l = Math.sqrt(l) || 1; m[o] /= l; m[o + 1] /= l; m[o + 2] /= l; }
  H.p = p; H.m = m; H.t = J.t; H.T = T; H.F = f; H.L = L; return H; }

/* ==================== moteur d'ambiance ==================== */
/* L.hi : coins des triangles (3 x face + rang), L.dd : 13 flottants par coin. L'avion garde ses tampons, les pieces mobiles ont les leurs, reecrits a chaque image */
function cle(it) { var H = etat(it); return H ? '#bande' + H.u : ''; }
function prend(it, o, gl) { var H = etat(it), S = [], f; if (!H) return; f = H.F0; H.lots.forEach(function (l) { l.mort = 1; }); H.lots = [];
  o.lots.forEach(function (L) { if (!L.hi || !L.dd) { S.push(L); return; } var a = [], b = [], hi = L.hi, i, r; for (i = 0; i < hi.length; i += 3) { r = (hi[i] / 3 | 0) - f.n0; (r >= 0 && r < f.n ? b : a).push(i); }
    if (b.length) { if (a.length) S.push(Object.assign({}, L, { m: maille(gl, L.dd, a, o.im), hi: null, dd: null })); var m = maille(gl, L.dd, b, o.im, 1), z = m.l; z.r = new Uint32Array(b.length * 3); b.forEach(function (i, k) { for (var j = 0; j < 3; j++) z.r[k * 3 + j] = hi[i + j] - f.n0 * 3; }); H.lots.push(z); S.push(Object.assign({}, L, { m: m, hi: null, dd: null })); L.m.fin(); } else { L.hi = L.dd = null; S.push(L); } });
  o.lots = S; vivants.add(it); verse(it, gl); }
function maille(gl, d, T, im, vif) { var v = new Float32Array(T.length * 39), vao = gl.createVertexArray(), b = gl.createBuffer(), l = { gl: gl, b: b, v: vif ? v : null, t: -1 }, at = function (a, m, pas, off, div) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, m, gl.FLOAT, false, pas * 4, off * 4); gl.vertexAttribDivisor(a, div || 0); };
  T.forEach(function (i, k) { v.set(d.subarray(i * 13, i * 13 + 39), k * 39); }); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, v, vif ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); at(0, 3, 13, 0); at(1, 3, 13, 3); at(2, 3, 13, 6); at(3, 2, 13, 9); at(4, 2, 13, 11);
  gl.bindBuffer(gl.ARRAY_BUFFER, im); for (var k = 0; k < 4; k++) at(5 + k, 4, 16, k * 4, 1); gl.bindVertexArray(null); return { vao: vao, n: T.length * 3, l: l, fin: function () { l.mort = 1; gl.deleteVertexArray(vao); gl.deleteBuffer(b); } }; }
function verse(it, gl) { var H = E.get(it); if (!H || !H.lots.some(function (l) { return !l.mort; })) return false; if (!etat(it)) return true; calcule(it, H);
  H.lots.forEach(function (l) { if (l.mort || l.gl !== gl) return; var v = l.v, p = H.p, m = H.m; for (var i = 0, o = 0; i < l.r.length; i++, o += 13) { var a = l.r[i] * 3; v[o] = p[a]; v[o + 1] = p[a + 1]; v[o + 2] = p[a + 2]; v[o + 3] = m[a]; v[o + 4] = m[a + 1]; v[o + 5] = m[a + 2]; } gl.bindBuffer(gl.ARRAY_BUFFER, l.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, v); }); return true; }
function envoie(gl) { vivants.forEach(function (it) { if (!verse(it, gl)) vivants.delete(it); }); }

/* ==================== environnement classique : une seule plage du tampon opaque de scnInstSplitGL ==================== */
function ambVisible() { var c = document.getElementById('ambcv'); return !!c && c.style.display !== 'none'; }
function classique(it, H, B) { var gl = WGL.gl, f = H.F0; if (!H.cl || H.cl.B !== B) { var n = 0; scnLocalFaces(it).some(function (g, i) { if (i >= f.n0) return true; if (g.al == null || g.al >= 1) n += g.verts.length - 2; return false; }); H.cl = { B: B, d: n * 36, t: -1 }; if (!B.col || B.col.count < (n + f.n) * 3) { H.mort = true; return; } }
  if (H.cl.t === J.t) return; H.cl.t = J.t; calcule(it, H); gl.bindBuffer(gl.ARRAY_BUFFER, B.col.pos); gl.bufferSubData(gl.ARRAY_BUFFER, H.cl.d, H.p); gl.bindBuffer(gl.ARRAY_BUFFER, B.col.nrm); gl.bufferSubData(gl.ARRAY_BUFFER, H.cl.d, H.m); }

/* ==================== rendu photo et exports : la forme du moment ==================== */
function repose(f, it, H) { calcule(it, H); var F = H.F0, M = scnModel(it), p = H.p, m = H.m, v = function (a, i, u) { return [0, 1, 2].map(function (j) { return M[j] * a[i] + M[4 + j] * a[i + 1] + M[8 + j] * a[i + 2] + M[12 + j] * u; }); };
  for (var i = 0; i < F.n; i++) { var g = f[F.n0 + i], k = i * 9; g.verts = [v(p, k, 1), v(p, k + 3, 1), v(p, k + 6, 1)]; g.vn = [v(m, k, 0), v(m, k + 3, 0), v(m, k + 6, 0)]; g.n = g.vn[0]; if (g._svn) delete g._svn; } return f; }

/* point que vise la camera d'un film qui le suit : entre l'avion et sa banderole, pour garder les deux dans l'image */
function vise(it) { var M = scnModel(it), H = etat(it), D = H ? H.F0 : est(it) && fiches(it.params), d = 50 / 132 * (D ? DB + D.L : 132), yc = D ? D.YC : YC, c = H ? calcule(it, H).L[Math.round(d / DX)] : null, p = c ? [0, 1, 2].map(function (j) { return c.C[j] + c.U[j] * yc; }) : [XH - d, yc, 0]; return [0, 1, 2].map(function (j) { return M[j] * p[0] + M[4 + j] * p[1] + M[8 + j] * p[2] + M[12 + j]; }); }

/* ==================== reglages : dans l'objet et dans la scene ==================== */
function reglages(p, fait) { var B = document.createElement('div'), t0 = 0; B.id = 'bandeUI'; B.style.cssText = 'display:grid;gap:7px;margin:0 0 10px;';
  var li = function (n) { var l = document.createElement('label'); l.style.cssText = 'display:flex;align-items:center;gap:8px;font-size:11px;'; var s = document.createElement('span'); s.style.cssText = 'flex:0 0 74px;'; s.textContent = n; l.appendChild(s); B.appendChild(l); return l; }, tard = function (ms) { clearTimeout(t0); t0 = setTimeout(fait, ms); };
  var a = document.createElement('label'); a.style.cssText = 'display:grid;gap:4px;font-size:11px;'; a.appendChild(document.createElement('span')).textContent = 'Texte de la banderole'; var ta = document.createElement('textarea'); ta.id = 'bandeT'; ta.rows = 2; ta.maxLength = NCAR; ta.spellcheck = false; ta.dir = 'auto'; ta.setAttribute('data-no-i18n', ''); ta.value = p.bandT == null ? TEXTE : p.bandT; ta.style.cssText = 'width:100%;box-sizing:border-box;resize:vertical;font:500 14px/1.35 system-ui,sans-serif;background:var(--p2);color:var(--tx);border:1px solid var(--ln);border-radius:5px;padding:6px 8px;'; a.appendChild(ta); B.appendChild(a);
  var gl = function (n, id, mi, ma, pas, lit, ecrit) { var l = li(n), r = document.createElement('input'), v = document.createElement('input'); r.type = 'range'; v.type = 'number'; r.id = id; [r, v].forEach(function (e) { e.min = mi; e.max = ma; e.step = pas; l.appendChild(e); }); r.style.cssText = 'flex:1;min-width:0;'; v.style.cssText = 'width:62px;text-align:right;font:12px system-ui;background:var(--p2);color:var(--tx);border:1px solid var(--ln);border-radius:5px;padding:4px;'; l.appendChild(document.createTextNode('m')); var o = { montre: function () { r.value = v.value = +lit().toFixed(2); } };
    r.oninput = function () { v.value = r.value; ecrit(+r.value); tard(120); }; r.onchange = function () { ecrit(+r.value); tout(); tard(0); }; v.onchange = function () { ecrit(Math.max(mi, Math.min(ma, +v.value || lit()))); tout(); tard(0); }; v.onkeydown = function (e) { e.stopPropagation(); }; return o; };
  var lo = gl('Longueur', 'bandeL', LMIN, LMAX, .25, function () { return conf(p).L; }, function (v) { p.bandL = Math.round(v * 100); bt.disabled = false; bt.style.opacity = 1; });
  var ha = gl('Hauteur', 'bandeH', HMIN, HMAX, .1, function () { return conf(p).H; }, function (v) { p.bandH = Math.round(v * 100); if (conf(p).auto) lo.montre(); });
  var bt = document.createElement('button'); bt.type = 'button'; bt.id = 'bandeA'; bt.textContent = 'Ajuster la longueur au texte'; bt.style.cssText = 'font:600 11px system-ui;padding:6px 8px;border-radius:6px;border:1px solid var(--ln);background:var(--p2);color:var(--tx);cursor:pointer;'; bt.onclick = function () { p.bandL = 0; tout(); tard(0); }; B.appendChild(bt);
  var tout = function () { lo.montre(); ha.montre(); var a = conf(p).auto; bt.disabled = a; bt.style.opacity = a ? .5 : 1; }; tout(); if (conf(p).attend) { var n = 0, i = setInterval(function () { if (!conf(p).attend || ++n > 60) { clearInterval(i); tout(); } }, 250); }
  ta.oninput = function () { p.bandT = ta.value; if (conf(p).auto) lo.montre(); tard(350); }; ta.onchange = function () { p.bandT = ta.value; tout(); tard(0); }; ta.onkeydown = function (e) { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); ta.blur(); } }; ta.onfocus = function () { if (!police()) demande(); };
  return B; }
function panneau() { var it = null; try { it = MODE === 'scene' && SCENE.sel >= 0 ? SCENE.instances[SCENE.sel] : null; } catch (e) {} var d = document.getElementById('scnChoisi'); if (!d || !est(it)) return;
  var B = reglages(it.params, function () { try { scnRegle(it, ['bandT', 'bandL', 'bandH']); } catch (e) {} try { undoSchedule(); } catch (e) {} try { bpoAutoSaveSoon(); } catch (e) {} try { BPO_ambiance.relit(); } catch (e) {} try { build(); DIRTY = true; WGL.render(); drawGizov(); } catch (e) {} }); B.style.marginTop = '7px'; B.style.paddingTop = '7px'; B.style.borderTop = '1px solid var(--ln)'; d.appendChild(B); }

/* ==================== branchement ==================== */
function garde(f) { return function () { var av = brut; brut = true; try { return f.apply(this, arguments); } finally { brut = av; } }; }
function branche() {
  if (branche.fait || typeof G.scnModel !== 'function' || typeof G.buildVehicule !== 'function' || typeof G.buildSceneUI !== 'function' || typeof VH_CACHE === 'undefined' || !document.getElementById('gizov')) return; branche.fait = 1;
  var c0 = A.cle, p0 = A.prend, e0 = A.envoie; A.cle = function (it) { return c0(it) || cle(it); }; A.prend = function (it, o, gl) { return (est(it) ? prend : p0)(it, o, gl); }; A.envoie = function (gl) { e0(gl); envoie(gl); };
  /* sans trace, l'helice et la banderole bougent quand meme : l'objet compte parmi ceux qu'« Animer » met en route */
  var n0 = R.nombre; R.nombre = function () { return n0() + (enScene() ? SCENE.instances.filter(function (i) { return est(i) && !R.genre(i); }).length : 0); };
  var d0 = R.depart; R.depart = function () { var r = d0.apply(this, arguments); if (enScene()) SCENE.instances.forEach(function (it) { var H = E.get(it); if (H) { H.t = -1; H.mort = false; if (H.cl) { H.cl = null; it._sglsig = null; } } }); return r; };
  /* faces locales : la pose du paquet, chaque face porte son rang */
  var l0 = garde(G.scnLocalFaces); G.scnLocalFaces = function (it) { var f = l0.apply(this, arguments); if (f && etat(it)) for (var i = 0; i < f.length; i++) f[i]._hi = i; return f; };
  if (typeof G.scnFootprint === 'function') G.scnFootprint = garde(G.scnFootprint);
  var i0 = G.instanceFaces; G.instanceFaces = function (it) { var f, H; dedans++; try { f = i0.apply(this, arguments); } finally { dedans--; } H = etat(it); return H && f && f.length >= H.F0.n0 + H.F0.n ? repose(f, it, H) : f; };
  var s0 = G.scnInstSplitGL; G.scnInstSplitGL = function (it) { var k = est(it), H = k ? E.get(it) : null, B; if (H && H.cl && (ambVisible() || !etat(it))) { H.cl = null; it._sglsig = null; } B = s0.apply(this, arguments); if (B && k && !ambVisible() && (H = etat(it))) try { classique(it, H, B); } catch (e) { H.mort = true; console.warn('[banderole]', e); } return B; };
  /* le paquet : teinte d'origine jaune, jamais en miroir ; dans l'atelier, l'ensemble est centre et cadre en entier */
  var b0 = G.buildVehicule; G.buildVehicule = function () { if (PVH.type !== 'avion' || PVH.modele !== ID) return b0.apply(this, arguments); var n = FC.length, mi = PVH.miroir, D, c = VH_CACHE[ID], i, f, g, Q = fiches(PVH), fs = Q && Q.f; PVH.miroir = 0; if (Q) c.faces = fs; try { D = b0.apply(this, arguments); } finally { PVH.miroir = mi; if (Q) c.faces = Q.src; } if (!Q || FC.length < n + fs.length) return D;
    if (PVH.teinte === 'origine') for (i = 0; i < fs.length; i++) { f = fs[i]; if (f.role === 'carrosserie' && !finActive('vhmat:' + f.mat)) FC[n + i].col = f.col; }
    if (dedans || MODE === 'scene') return D; g = (DB + Q.L + 1.5) / 2; for (i = n; i < FC.length; i++) FC[i].verts = FC[i].verts.map(function (v) { return [v[0] + g, v[1], v[2]]; }); if (typeof VH_COND_POS !== 'undefined' && VH_COND_POS) VH_COND_POS[0] += g; return DIMS = { w: DB + Q.L + 8.3, h: Math.max(2.7, Q.YC + Q.H / 2 + .13), d: 11.06 }; };
  var o0 = G.buildObjUI; if (typeof o0 === 'function') G.buildObjUI = function (p, L) { if (p === PVH && PVH.modele === ID && L) L.forEach(function (g) { g.fields = g.fields.filter(function (f) { return f.key !== 'miroir'; }); }); var r = o0.apply(this, arguments); if (p === PVH && PVH.type === 'avion' && PVH.modele === ID) try { var h = document.getElementById('params'), t = document.getElementById('paramTopBar'), B = reglages(PVH, function () { try { build(); DIRTY = true; } catch (e) {} }); h.insertBefore(B, t && t.parentNode === h ? t.nextSibling : h.firstChild); } catch (e) { console.warn('[banderole] atelier', e); } return r; };
  var u0 = G.buildSceneUI; G.buildSceneUI = function () { var r = u0.apply(this, arguments); try { panneau(); } catch (e) { console.warn('[banderole] panneau', e); } return r; };
  try { ASSET_SIGS.push(function (i) { return est(i) && conf(i.params).attend ? '|ba0' : ''; }); } catch (e) {} }
G.BPO_banderole = { est: est, ID: ID, vise: vise, onde: onde, _calcule: function (it) { var H = etat(it); return H && calcule(it, H); }, _f: fiches, _conf: conf };
document.addEventListener('DOMContentLoaded', branche); addEventListener('load', branche); if (document.readyState !== 'loading') branche();
})(window);
