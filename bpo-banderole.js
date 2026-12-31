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
var ID = 'vhavi-11', XH = -4.9, YH = 1.42, YC = 3.35, DX = .25, DT = 132, NN = Math.round(DT / DX) + 1, AXE = 1.25, TAU = 2 * Math.PI, HELICE = 'Pales d\'hélice', TRAINE = /^(Câble de remorquage|Toile de la banderole|Lettres de la banderole)$/;
var E = new WeakMap(), uid = 0, brut = false, dedans = 0, vivants = new Set(), F = null, J = A._J;
function est(it) { return !!(it && !it.group && it.mode === 'vehicule' && it.params && it.params.modele === ID); }
function enScene() { try { return MODE === 'scene' && !!SCENE && !!SCENE.instances; } catch (e) { return false; } }
function lis(a, b, t) { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); }

/* des vagues longues et douces (12 degres au plus) : plus raides, elles se cachent l'une l'autre des qu'on regarde la toile de biais, et mangent les lettres.
   a la distance d du crochet, a l'instant t : [ecart lateral, sa pente vers l'avant, vrille, hauteur] */
function onde(d, t, o) { var e = 1 - Math.exp(-d / 40), a = .6 * Math.pow(e, 1.1), p = TAU * (d / 27 - .3 * t) + .6, q = TAU * (d / 11.5 - .62 * t) + 2.1, s = Math.sin(p) + .15 * Math.sin(q);
  o[0] = a * s; o[1] = -(.66 * Math.pow(Math.max(e, 1e-9), .1) * (1 - e) / 40 * s + a * TAU * (Math.cos(p) / 27 + .15 * Math.cos(q) / 11.5)); o[2] = .05 * e * Math.sin(TAU * (d / 23 - .33 * t) + 1.1); o[3] = .3 * e * Math.sin(TAU * (d / 25 - .3 * t)); return o; }

/* les pieces mobiles du paquet, remises a plat : n0 premiere face, puis par coin [d, y, z] et sa normale. Elles sont les dernieres du paquet */
function fiches() { var c = typeof VH_CACHE !== 'undefined' && VH_CACHE[ID], f = c && c.ready && c.faces; if (!f || !f.length) return null; if (F && F.f === f) return F;
  var n0 = 0, n, i, j, k, P, N, g, W = [], o; while (n0 < f.length && f[n0].mat !== HELICE) n0++; n = f.length - n0; if (!n) return null; for (i = 0; i < NN; i++) W.push(onde(i * DX, 0, [0, 0, 0, 0]));
  F = { f: f, n0: n0, n: n, h: 0, p: new Float32Array(n * 9), m: new Float32Array(n * 9), k: new Uint16Array(n * 3), q: new Float32Array(n * 3) };
  for (i = 0; i < n; i++) { g = f[n0 + i]; if (!TRAINE.test(g.mat)) F.h = i + 1; for (j = 0; j < 3; j++) { P = g.verts[j]; N = g.vn[j]; o = i * 3 + j; if (F.h > i) { F.p.set(P, o * 3); F.m.set(N, o * 3); continue; }
    var d = Math.max(0, XH - P[0]), a = d / DX; k = Math.min(NN - 2, Math.floor(a + 1e-4)); a = Math.max(0, a - k); var w = [0, 1, 2, 3].map(function (x) { return W[k][x] + (W[k + 1][x] - W[k][x]) * a; }), y = P[1] - w[3], nx = N[0] + w[1] * N[2], ny = N[1] + w[2] * N[2], l = Math.hypot(nx, ny, N[2]) || 1;
    F.k[o] = k; F.q[o] = a; F.p[o * 3] = d; F.p[o * 3 + 1] = y; F.p[o * 3 + 2] = P[2] - w[0] - (y - YC) * w[2]; F.m[o * 3] = nx / l; F.m[o * 3 + 1] = ny / l; F.m[o * 3 + 2] = N[2] / l; } } return F; }

function fiche(it) { var H = E.get(it); if (!H) E.set(it, H = { u: ++uid, t0: 0, lots: [], t: -1 }); return H; }
function etat(it) { if (brut || !est(it) || !(J.on || J.t > 0) || !enScene() || SCENE.instances.indexOf(it) < 0 || !fiches()) return null; var H = fiche(it); return H.mort ? null : H; }

/* ==================== la forme du moment, dans le repere de l'avion ==================== */
/* sur le trajet, a l'abscisse s ; avant le depart d'un trace ouvert, la ligne droite d'ou il vient */
function lieu(T, s) { var av = 0, a, q; if (T.ferme) s = (s % T.L + T.L) % T.L; else if (s < 0) { av = s; s = 0; } a = Math.min(T.n - 1, Math.floor(s / T.h)); q = R._k.litS(T, a, Math.min(1, s / T.h - a), 0, {}); q.c = Math.cos(q.cap); q.s = Math.sin(q.cap); q.x += q.c * av; q.z += q.s * av; return q; }
/* noeuds : place C, avant T, haut U, cote S. Sans trajet, tout droit derriere l'avion */
function noeuds(it, H) { var q = R.genre(it) && R.actif(it) ? R.pose(it) : null, T = q && R.trajet(it), L = [], i, d, w = 0, M, v = function (x, y, z) { return [M[0] * x + M[1] * y + M[2] * z, M[4] * x + M[5] * y + M[6] * z, M[8] * x + M[9] * y + M[10] * z]; };
  if (T) { var r = R._E.get(it); w = lis(0, 2.5, J.t - (r && r.t0 > 0 ? r.t0 : 0)); }
  for (i = 0; i < NN; i++) { d = i * DX; L.push({ g: 1, C: [XH - d, 0, 0], T: [1, 0, 0], U: [0, 1, 0], S: [0, 0, 1] }); } if (!w) return L;
  M = scnModel(it); var U = v(0, 1, 0), c0 = null; for (i = 0; i < NN; i++) { d = i * DX; var p = lieu(T, q.s - d + XH), C = v(p.x - M[12], p.y - M[13], p.z - M[14]), n = L[i], k = function (a, b) { return [0, 1, 2].map(function (j) { return a[j] + (b[j] - a[j]) * w; }); };
    /* le cable part du crochet, ou que l'inclinaison de l'avion l'ait mis */ if (!i) c0 = [XH - C[0] - U[0] * YH, YH - C[1] - U[1] * YH, -C[2] - U[2] * YH]; var e = Math.exp(-d / 6); C = [C[0] + c0[0] * e, C[1] + c0[1] * e, C[2] + c0[2] * e];
    /* la toile se tend dans les virages : g reduit l'onde selon la courbure, lue sur 16 m */ var va = lieu(T, q.s - d + XH + 8).cap - lieu(T, q.s - d + XH - 8).cap; va = Math.abs(Math.atan2(Math.sin(va), Math.cos(va))) / 16; n.g = 1 + (1 / (1 + 40 * va) - 1) * w;
    n.C = k(n.C, C); n.T = k(n.T, v(p.c, 0, p.s)); n.U = k(n.U, U); n.S = k(n.S, v(-p.s, 0, p.c)); } return L; }
function calcule(it, H) { var T = R.genre(it) ? R.trajet(it) : null; if (H.t === J.t && H.T === T && H.F === F && H.p) return H; var f = F, n = f.n * 3, i, j, k, a, o, p = H.p && H.p.length === n * 3 ? H.p : new Float32Array(n * 3), m = H.m && H.m.length === n * 3 ? H.m : new Float32Array(n * 3), t = J.t, L = noeuds(it, H), B = new Float32Array(NN * 16);
  L.forEach(function (n, i) { var w = onde(i * DX, t, [0, 0, 0, 0]).map(function (v) { return v * n.g; }); n.w = w; for (j = 0; j < 3; j++) { B[i * 16 + j] = n.C[j] + n.U[j] * w[3] + n.S[j] * (w[0] - YC * w[2]); B[i * 16 + 3 + j] = n.U[j] + n.S[j] * w[2]; B[i * 16 + 6 + j] = n.S[j]; B[i * 16 + 9 + j] = n.T[j]; } B[i * 16 + 12] = w[1]; B[i * 16 + 13] = w[2]; });
  var g = G.BPO_rotors ? BPO_rotors.angle({ q: 0, n: 2, s: 1 }, t) : 0, c = Math.cos(g), s = Math.sin(g), h = f.h * 3;
  for (i = 0; i < h; i++) { o = i * 3; var y = f.p[o + 1] - AXE, z = f.p[o + 2]; p[o] = f.p[o]; p[o + 1] = AXE + c * y - s * z; p[o + 2] = s * y + c * z; y = f.m[o + 1]; z = f.m[o + 2]; m[o] = f.m[o]; m[o + 1] = c * y - s * z; m[o + 2] = s * y + c * z; }
  for (; i < n; i++) { o = i * 3; k = f.k[i] * 16; a = f.q[i]; var Y = f.p[o + 1], Z = f.p[o + 2], b = 1 - a, x = f.m[o], fz = f.m[o + 2], pe = B[k + 12] * b + B[k + 28] * a, vr = B[k + 13] * b + B[k + 29] * a, nx = x - pe * fz, ny = f.m[o + 1] - vr * fz, l = 0;
    for (j = 0; j < 3; j++) { var U = B[k + 3 + j] * b + B[k + 19 + j] * a, S = B[k + 6 + j] * b + B[k + 22 + j] * a; p[o + j] = B[k + j] * b + B[k + 16 + j] * a + U * Y + S * Z; m[o + j] = (B[k + 9 + j] * b + B[k + 25 + j] * a) * nx + (U - S * vr) * ny + S * fz; l += m[o + j] * m[o + j]; }
    l = Math.sqrt(l) || 1; m[o] /= l; m[o + 1] /= l; m[o + 2] /= l; }
  H.p = p; H.m = m; H.t = J.t; H.T = T; H.F = F; H.L = L; return H; }

/* ==================== moteur d'ambiance ==================== */
/* L.hi : coins des triangles (3 x face + rang), L.dd : 13 flottants par coin. L'avion garde ses tampons, les pieces mobiles ont les leurs, reecrits a chaque image */
function cle(it) { var H = etat(it); return H ? '#bande' + H.u : ''; }
function prend(it, o, gl) { var H = etat(it), S = [], f = F; if (!H) return; H.lots.forEach(function (l) { l.mort = 1; }); H.lots = [];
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
function classique(it, H, B) { var gl = WGL.gl, f = F; if (!H.cl || H.cl.B !== B) { var n = 0; scnLocalFaces(it).some(function (g, i) { if (i >= f.n0) return true; if (g.al == null || g.al >= 1) n += g.verts.length - 2; return false; }); H.cl = { B: B, d: n * 36, t: -1 }; if (!B.col || B.col.count < (n + f.n) * 3) { H.mort = true; return; } }
  if (H.cl.t === J.t) return; H.cl.t = J.t; calcule(it, H); gl.bindBuffer(gl.ARRAY_BUFFER, B.col.pos); gl.bufferSubData(gl.ARRAY_BUFFER, H.cl.d, H.p); gl.bindBuffer(gl.ARRAY_BUFFER, B.col.nrm); gl.bufferSubData(gl.ARRAY_BUFFER, H.cl.d, H.m); }

/* ==================== rendu photo et exports : la forme du moment ==================== */
function repose(f, it, H) { calcule(it, H); var M = scnModel(it), p = H.p, m = H.m, v = function (a, i, u) { return [0, 1, 2].map(function (j) { return M[j] * a[i] + M[4 + j] * a[i + 1] + M[8 + j] * a[i + 2] + M[12 + j] * u; }); };
  for (var i = 0; i < F.n; i++) { var g = f[F.n0 + i], k = i * 9; g.verts = [v(p, k, 1), v(p, k + 3, 1), v(p, k + 6, 1)]; g.vn = [v(m, k, 0), v(m, k + 3, 0), v(m, k + 6, 0)]; g.n = g.vn[0]; if (g._svn) delete g._svn; } return f; }

/* point que vise la camera d'un film qui le suit : entre l'avion et sa banderole, pour garder les deux dans l'image */
function vise(it) { var M = scnModel(it), H = etat(it), c = H ? calcule(it, H).L[Math.round(50 / DX)] : null, p = c ? [0, 1, 2].map(function (j) { return c.C[j] + c.U[j] * YC; }) : [XH - 50, YC, 0]; return [0, 1, 2].map(function (j) { return M[j] * p[0] + M[4 + j] * p[1] + M[8 + j] * p[2] + M[12 + j]; }); }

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
  var i0 = G.instanceFaces; G.instanceFaces = function (it) { var f, H; dedans++; try { f = i0.apply(this, arguments); } finally { dedans--; } H = etat(it); return H && f && f.length >= F.n0 + F.n ? repose(f, it, H) : f; };
  var s0 = G.scnInstSplitGL; G.scnInstSplitGL = function (it) { var k = est(it), H = k ? E.get(it) : null, B; if (H && H.cl && (ambVisible() || !etat(it))) { H.cl = null; it._sglsig = null; } B = s0.apply(this, arguments); if (B && k && !ambVisible() && (H = etat(it))) try { classique(it, H, B); } catch (e) { H.mort = true; console.warn('[banderole]', e); } return B; };
  /* le paquet : teinte d'origine jaune, jamais en miroir ; dans l'atelier, l'ensemble est centre et cadre en entier */
  var b0 = G.buildVehicule; G.buildVehicule = function () { if (PVH.type !== 'avion' || PVH.modele !== ID) return b0.apply(this, arguments); var n = FC.length, mi = PVH.miroir, D, c, i, f, g; PVH.miroir = 0; try { D = b0.apply(this, arguments); } finally { PVH.miroir = mi; } c = VH_CACHE[ID]; if (!c || !c.ready || FC.length < n + c.faces.length) return D;
    if (PVH.teinte === 'origine') for (i = 0; i < c.faces.length; i++) { f = c.faces[i]; if (f.role === 'carrosserie' && !finActive('vhmat:' + f.mat)) FC[n + i].col = f.col; }
    if (dedans || MODE === 'scene') return D; g = 66.75; for (i = n; i < FC.length; i++) FC[i].verts = FC[i].verts.map(function (v) { return [v[0] + g, v[1], v[2]]; }); if (typeof VH_COND_POS !== 'undefined' && VH_COND_POS) VH_COND_POS[0] += g; return DIMS = { w: 140.3, h: 6.23, d: 11.06 }; };
  var o0 = G.buildObjUI; if (typeof o0 === 'function') G.buildObjUI = function (p, L) { if (p === PVH && PVH.modele === ID && L) L.forEach(function (g) { g.fields = g.fields.filter(function (f) { return f.key !== 'miroir'; }); }); return o0.apply(this, arguments); }; }
G.BPO_banderole = { est: est, ID: ID, vise: vise, onde: onde, _calcule: function (it) { var H = etat(it); return H && calcule(it, H); }, _f: fiches };
document.addEventListener('DOMContentLoaded', branche); addEventListener('load', branche); if (document.readyState !== 'loading') branche();
})(window);
