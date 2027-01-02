/* BPO - NOYAU DE L'ANIMATION DES ANIMAUX (30/12/2026). Sans page ni rendu : os, appuis, allures, peau. S'essaie sous Node.
   Meme contrat que BPO_hmarche.Perso, pour que bpo-humains-anim.js le pilote sans le savoir : pos, nrm, pos0, nv, haut, ch,
   allure(), trace(), depart(), marche(t), vie(t), fixe().
   Repere du paquet : metres, x a gauche de l'animal, y en haut, z devant ; l'origine est au sol, au milieu des quatre pattes.
   Les os n'ont pas d'orientation propre : au repos leur matrice est l'identite. Une patte posee est clouee au sol. */
(function (racine) {
'use strict';
var TAU = Math.PI * 2, RAD = Math.PI / 180, G9 = 9.81;
function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
function doux(x) { x = borne(x, 0, 1); return x * x * (3 - 2 * x); }
function mele(a, b, t) { return a + (b - a) * t; }
function angle(a) { return a - TAU * Math.round(a / TAU); }
function frac(x) { return x - Math.floor(x); }
function cherche(T, x) { var a = 0, b = T.length - 1; while (b - a > 1) { var m = (a + b) >> 1; if (T[m] <= x) a = m; else b = m; } return a + (x - T[a]) / Math.max(1e-12, T[a + 1] - T[a]); }
function lisse(A, w, fois) { var n = A.length; while (fois--) { var B = new Float64Array(n), s = 0, k; for (k = -w; k <= w; k++) s += A[((k % n) + n) % n]; for (var i = 0; i < n; i++) { B[i] = s / (2 * w + 1); s += A[(i + w + 1) % n] - A[((i - w) % n + n) % n]; } A = B; } return A; }
/* matrices 3 x 3 en lignes */
function rx(a) { var c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }
function ry(a) { var c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }
function rz(a) { var c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; }
function mm(A, B) { var o = new Array(9); for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) o[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]; return o; }
function mv(A, v) { return [A[0] * v[0] + A[1] * v[1] + A[2] * v[2], A[3] * v[0] + A[4] * v[1] + A[5] * v[2], A[6] * v[0] + A[7] * v[1] + A[8] * v[2]]; }
function tv(A, v) { return [A[0] * v[0] + A[3] * v[1] + A[6] * v[2], A[1] * v[0] + A[4] * v[1] + A[7] * v[2], A[2] * v[0] + A[5] * v[1] + A[8] * v[2]]; }
function eul(x, y, z) { return mm(ry(y), mm(rx(x), rz(z))); }
function plus(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
function moins(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function long(a) { return Math.sqrt(dot(a, a)); }
function unit(a) { var l = long(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
function croix(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
/* plus courte rotation qui mene a sur b (unitaires) */
function vers(a, b) { var c = dot(a, b), v = croix(a, b), k = 1 / (1 + Math.max(-.999, c)); return [c + v[0] * v[0] * k, v[0] * v[1] * k - v[2], v[0] * v[2] * k + v[1], v[0] * v[1] * k + v[2], c + v[1] * v[1] * k, v[1] * v[2] * k - v[0], v[0] * v[2] * k - v[1], v[1] * v[2] * k + v[0], c + v[2] * v[2] * k]; }

/* ---- allures. d : part du cycle ou la patte porte ; o : decalage de chaque patte (arriere gauche, avant gauche, arriere droite, avant droite) ---- */
var PATTES = ['ar.G', 'av.G', 'ar.D', 'av.D'];
var ALLURES = {
  pas:   { d: .64, o: [0, .75, .5, .25], leve: .16, bal: .010, tan: .010, cou: .055, tour: 2 },
  trot:  { d: .44, o: [0, .5, .5, 0],    leve: .24, bal: .030, tan: .008, cou: .012, tour: 2 },
  galop: { d: .27, o: [0, .42, .10, .54], leve: .30, bal: .045, tan: .050, cou: .070, tour: 1 },
  rampe: { d: .64, o: [0, .55, .5, .05], leve: .20, bal: .008, tan: 0, cou: 0, tour: 2 }, /* alligator : pattes en diagonale, corps qui ondule */
  marche: { d: .60, o: [0, .75, .5, .25], leve: .12, bal: .016, tan: 0, cou: 0, tour: 2 } }; /* oiseaux : deux pattes */

/* ce que tous les animaux a os ont en commun : os, influences compactees, hauteur */
function socle(t, e, opt) {
  t.e = e; t.o = opt = opt || {}; t.ech = opt.echelle || 1; t.fl = opt.flip ? -1 : 1; t.gr = opt.graine || 0; t.nv = e.posR.length / 3; t.r = e.rig.reglages || {};
  var os = t.os = e.rig.os, n = os.length; t.i = {}; os.forEach(function (b, k) { t.i[b.n] = k; });
  t.R = new Array(n); t.P = new Array(n); t.M = new Float32Array(n * 12); t.L = new Array(n); t.gonfle = 0;
  t.pos = new Float32Array(t.nv * 3); t.nrm = new Float32Array(t.nv * 3);
  var sk = e.skin, deb = new Uint32Array(t.nv + 1), O = [], W = [], v, k; for (v = 0; v < t.nv; v++) { var s = 0; for (k = 0; k < 4; k++) s += sk[v * 8 + 4 + k]; for (k = 0; k < 4; k++) if (sk[v * 8 + 4 + k]) { O.push(sk[v * 8 + k] * 12); W.push(sk[v * 8 + 4 + k] / (s || 1)); } deb[v + 1] = O.length; } t.deb = deb; t.iO = new Uint16Array(O); t.iW = new Float32Array(W);
  t.haut = 0; for (v = 1; v < e.posR.length; v += 3) t.haut = Math.max(t.haut, e.posR[v]); }
function patteDe(t, nom, j) { var os = t.os; var c = nom.slice(-2), av = nom[1] === 'v', p = av ? 'av' : 'ar', q = av ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4], I = q.map(function (x) { return x ? t.i[p + x + c] : -1; }), A = I.map(function (x) { return x < 0 ? null : os[x].a; }), J = { j: j, av: av, g: c === '.G' ? 1 : -1, ep: I[0], h: I[1], k: I[2], m: I[3], d: I[4], A: A };
    J.l1 = long(moins(A[2], A[1])); J.l2 = long(moins(A[3], A[2])); J.met = moins(A[3], A[4]); J.lim = Math.min(.9998, Math.max(.994, long(moins(A[3], A[1])) / (J.l1 + J.l2) + 1e-5)); J.y0 = A[4][1]; J.x0 = A[4][0]; J.z0 = A[4][2]; J.d1 = unit(moins(A[2], A[1])); J.d2 = unit(moins(A[3], A[2]));
    var w = moins(A[3], A[1]), u = unit(w), g = moins(A[2], A[1]); J.pole = unit(plus(g, u, -dot(g, u))); J.doigt = os[I[4]].b[2] - A[4][2] + .012 * t.haut; return J; }
function Animal(e, opt) {
  var t = this; socle(this, e, opt); this.eau = this.o.eau || null; this.flotte = this.o.flotte || null; this.ti = this.r.rampe ? this.r.tirant || 0 : 0;
  this.pattes = PATTES.map(function (nom, j) { return patteDe(t, nom, j); });
  this.zA = (this.pattes[1].z0 + this.pattes[3].z0) / 2; this.zR = (this.pattes[0].z0 + this.pattes[2].z0) / 2; this.hh = (this.pattes[0].A[1][1] + this.pattes[2].A[1][1]) / 2; this.piv = [0, this.hh, (this.zA + this.zR) / 2];
  this.fixe(); this.pos0 = this.pos.slice(); }
Animal.prototype = {
  vide: function () { for (var i = 0; i < this.L.length; i++) this.L[i] = null; this.gonfle = 0; },
  tourne: function (n, x, y, z) { var i = this.i[n]; if (i != null) { var r = eul(x || 0, y || 0, z || 0); this.L[i] = this.L[i] ? mm(this.L[i], r) : r; } },
  /* reglage dressee : queue portee haute (chat), elle se balance de cote et se couche au galop */
  /* os i place par son parent, tourne de L sur son articulation */
  place: function (i) { var b = this.os[i], p = b.p, R = p < 0 ? this.R0 : this.R[p], a = b.a, pa = p < 0 ? this.piv : this.os[p].a, P = plus(p < 0 ? this.P0 : this.P[p], mv(R, moins(a, pa)), 1); this.R[i] = this.L[i] ? mm(R, this.L[i]) : R; this.P[i] = P; },
  impose: function (i, R, P) { this.R[i] = R; this.P[i] = P; },
  tronc: function (dx, dy, dz, tan, lac, rou) { this.R0 = eul(tan, lac, rou); this.P0 = [this.piv[0] + dx, this.piv[1] + dy, this.piv[2] + dz]; for (var i = 0; i < this.os.length; i++) if (!/^a[vr]\d/.test(this.os[i].n)) this.place(i); },
  /* patte : T = articulation des doigts voulue, met = bascule du canon, doigt = bascule des doigts, cap = cap du pied. Rend ce qui manque a la jambe */
  patte: function (J, T, met, doigt, cap, om, cale) {
    var par = this.os[J.av ? J.ep : J.h].p, Rp = this.R[par], c = cap || 0; if (J.av) { this.L[J.ep] = rx(om || 0); this.place(J.ep); Rp = this.R[par]; } var ph = J.av ? J.ep : par, H = plus(this.P[ph], mv(this.R[ph], moins(J.A[1], this.os[ph].a)), 1);
    var Rm = mm(ry(c), rx(met)), K = plus(T, mv(Rm, J.met), 1), w = moins(K, H), d = long(w), m = (J.l1 + J.l2) * J.lim, e = 0, sg;
    /* patte trop courte alors qu'elle porte : le canon bascule vers le corps, le pied ne glisse pas */
    if (cale && d > m) { var essai = function (q) { Rm = mm(ry(c), rx(q)); K = plus(T, mv(Rm, J.met), 1); w = moins(K, H); return d = long(w); }, dp = essai(met + .012), dm = essai(met - .012); sg = dp < dm ? 1 : -1; d = essai(met); while (d > m && e < 60) { e++; met += sg * .012; var d0 = d; if (essai(met) > d0) break; } }
    var u = unit(w), manque = Math.max(0, d - m); if (manque) { d = m; K = plus(H, u, d); T = plus(K, mv(Rm, J.met), -1); }
    d = Math.max(d, Math.abs(J.l1 - J.l2) + 1e-3); var po = mv(Rp, J.pole), q = unit(plus(po, u, -dot(po, u))), ca = borne((J.l1 * J.l1 + d * d - J.l2 * J.l2) / (2 * J.l1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca), G = plus(plus(H, u, J.l1 * ca), q, J.l1 * sa);
    var tour = function (d0, d1) { return mm(Rp, vers(d0, unit(tv(Rp, d1)))); };
    this.impose(J.h, tour(J.d1, moins(G, H)), H); this.impose(J.k, tour(J.d2, moins(K, G)), G); this.impose(J.m, Rm, K); this.impose(J.d, mm(ry(c), rx(doigt)), T); return manque; },
  peau: function () {
    var n = this.os.length, M = this.M, i, r; for (i = 0; i < n; i++) { var R = this.R[i], P = this.P[i], a = this.os[i].a, k = i * 12, g = this.gonfle && this.os[i].n === 'poitrail' ? 1 + this.gonfle : 1; for (r = 0; r < 3; r++) { var x = R[r * 3] * g, y = R[r * 3 + 1] * (g > 1 ? 1 + (g - 1) * .5 : 1), z = R[r * 3 + 2]; M[k + r * 4] = x; M[k + r * 4 + 1] = y; M[k + r * 4 + 2] = z; M[k + r * 4 + 3] = P[r] - (x * a[0] + y * a[1] + z * a[2]); } }
    var p = this.e.posR, q = this.e.nrmR, S = this.pos, N = this.nrm, deb = this.deb, O = this.iO, W = this.iW, nv = this.nv, v, j;
    for (v = 0, j = 0; v < nv; v++, j += 3) { var a0 = deb[v], f = deb[v + 1], o = O[a0], w = W[a0], m0 = M[o] * w, m1 = M[o + 1] * w, m2 = M[o + 2] * w, m3 = M[o + 3] * w, m4 = M[o + 4] * w, m5 = M[o + 5] * w, m6 = M[o + 6] * w, m7 = M[o + 7] * w, m8 = M[o + 8] * w, m9 = M[o + 9] * w, ma = M[o + 10] * w, mb = M[o + 11] * w;
      for (a0++; a0 < f; a0++) { o = O[a0]; w = W[a0]; m0 += M[o] * w; m1 += M[o + 1] * w; m2 += M[o + 2] * w; m3 += M[o + 3] * w; m4 += M[o + 4] * w; m5 += M[o + 5] * w; m6 += M[o + 6] * w; m7 += M[o + 7] * w; m8 += M[o + 8] * w; m9 += M[o + 9] * w; ma += M[o + 10] * w; mb += M[o + 11] * w; }
      var X = p[j], Y = p[j + 1], Z = p[j + 2]; S[j] = m0 * X + m1 * Y + m2 * Z + m3; S[j + 1] = m4 * X + m5 * Y + m6 * Z + m7; S[j + 2] = m8 * X + m9 * Y + ma * Z + mb;
      X = q[j]; Y = q[j + 1]; Z = q[j + 2]; var a1 = m0 * X + m1 * Y + m2 * Z, b1 = m4 * X + m5 * Y + m6 * Z, c1 = m8 * X + m9 * Y + ma * Z, l = 1 / (Math.sqrt(a1 * a1 + b1 * b1 + c1 * c1) || 1); N[j] = a1 * l; N[j + 1] = b1 * l; N[j + 2] = c1 * l; } },
  fixe: function () { this.vide(); this.tronc(0, 0, 0, 0, 0, 0); var t = this; this.pattes.forEach(function (J) { t.patte(J, J.A[4], 0, 0, 0, 0); }); this.peau(); },

  /* ==================== sur place ==================== */
  vie: function (t) {
    if (this.r.rampe) return this.repose(t); var g = this.gr, on = function (f, k) { return Math.sin(t * f + g * k) * .6 + Math.sin(t * f * 2.17 + g * k * 1.7) * .4; }, H = this.hh, r = this.r, self = this; this.vide();
    var hal = doux(on(.13, 3) * 2 + .7), res = Math.sin(t * TAU * mele(.35, 1.7, hal * (r.halete || 0)) + g); this.gonfle = .012 + .012 * res;
    var dx = on(.41, 1) * .012 * H, dz = on(.31, 2) * .010 * H, dy = -.010 * H - Math.abs(dx) * .15 + res * .0012 * H;
    var cible = function (k, s) { var u = t / (3.1 * (r.calme || 1)) + g * k, i = Math.floor(u), h = function (n) { var q = Math.sin(n * 127.1 + g * 311.7 + k * 41) * 43758.5453; return (q - Math.floor(q)) * 2 - 1; }; return mele(h(i - 1), h(i), doux((u - i - .35 - .3 * Math.abs(h(i + .5))) / .2)) * s; };
    var ly = cible(1.7, 1), lx = cible(2.3, 1), lz = cible(3.1, 1); this.tourne('cou1', -.02 * lx, ly * .13, 0); this.tourne('cou2', -.05 * lx, ly * .20, 0); this.tourne('tete', .07 * lx + .012 * res, ly * .30, lz * .10);
    this.tourne('machoire', (r.halete || 0) * hal * .035 * (1 + Math.sin(t * TAU * 2.6)), 0, 0); this.oreilles(t, .05, 0); this.queue(t, r.queue || .3, doux(on(.23, 5) * 2.2 + .6), .10);
    this.trompe(t, null); this.tourne('rein', 0, 0, dx * .5); this.tronc(dx, dy, dz, 0, on(.27, 4) * .012, -dx * .5); this.pattes.forEach(function (J) { self.patte(J, J.A[4], 0, 0, 0, 0); }); this.peau(); },
  /* trompe (elephant) : huit os, elle balance en retard sur le corps ; a l'arret elle se recourbe de temps en temps vers la bouche. a : phase du pas, ou null */
  trompe: function (t, a) { if (this.i.trompe1 == null) return; var g = this.gr, u = frac(t / 17 + g * .37) * 17, e = a == null ? doux(u / 1.6) * (1 - doux((u - 4.2) / 1.8)) : 0, k, l = .5 + .5 * Math.sin(t * .21 + g * 3);
    for (k = 1; k < 9; k++) { var ba = a == null ? (.022 + .03 * l) * Math.sin(t * 1.15 + g - k * .42) : .040 * Math.sin(a - .5 - k * .42), av = a == null ? .022 * Math.sin(t * .83 + g * 2 - k * .5) : .030 * Math.sin(2 * a - k * .45) - .012; this.tourne('trompe' + k, av + e * (k < 3 ? -.10 : .10 + .075 * (k - 3)), 0, ba); } },
  /* grandes oreilles (elephant) : elles battent d'arriere en avant, le bord suit en retard */
  eventail: function (t, a) { var g = this.gr, l = .35 + .65 * doux(Math.sin(t * .27 + g * 2) * 1.6 + .6), f = function (d) { return a == null ? (.14 + (.5 + .5 * Math.sin(t * 2.0 + g - d)) * .36 * l) : .10 + .09 * Math.sin(2 * a - .8 - d) + .10 * l * Math.sin(t * 1.9 + g - d); }; this.tourne('oreille.G', 0, -f(0), 0); this.tourne('oreille.D', 0, f(.25), 0); this.tourne('oreille2.G', 0, -f(.9) * .55, 0); this.tourne('oreille2.D', 0, f(1.15) * .55, 0); },
  /* ---- alligator ---- */
  surleau: function () { return this.ti && this.flotte ? !!this.flotte() : false; },
  /* la queue ondule de la base vers le bout : f, phase ; A, force */
  onde: function (A, f, leve) { for (var k = 1; k < 9 && this.i['queue' + k] != null; k++) this.tourne('queue' + k, leve / k, A * (.55 + .15 * k) * Math.sin(f - k * .78), 0); },
  /* patte de nage : n de 0 (au sol, en o) a 1 (couchee le long du corps) */
  nage: function (J, o, m, d, cp, n, s, cale) { if (n > 0) { var H = this.hh, l = J.l1 + J.l2, z = J.A[1], q = [mele(z[0], J.x0, .55), z[1] - .30 * l + .05 * H * s, z[2] - .74 * l + .06 * H * s]; o = [mele(o[0], q[0], n), mele(o[1], q[1], n), mele(o[2], q[2], n)]; m = mele(m, 2.3 + .15 * s, n); d = mele(d, 2.5 + .2 * s, n); cp *= 1 - n; } return this.patte(J, o, m, d, cp, 0, cale && n < .3); },
  /* a terre il se couche, respire, entrouvre parfois la gueule ; dans l'eau il flotte, la queue ondule a peine */
  repose: function (t) {
    var g = this.gr, H = this.hh, r = this.r, self = this, eau = this.surleau(), h = function (n, k) { var q = Math.sin(n * 127.1 + g * 311.7 + k * 41) * 43758.5453; return (q - Math.floor(q)) * 2 - 1; }, c = function (k, T) { var u = t / T + g * k, i = Math.floor(u); return mele(h(i - 1, k), h(i, k), doux((u - i) * T / 1.6)); }, ly = c(1.7, 9), lx = c(2.3, 13), res = Math.sin(t * 1.25 + g), u = frac(t / 37 + g * .43) * 37; this.vide(); this.gonfle = .012 + .012 * res;
    this.tourne('cou1', 0, ly * .07, 0); this.tourne('cou2', eau ? -.02 : 0, ly * .08, 0); this.tourne('tete', .02 * lx, ly * .09, 0); this.tourne('machoire', eau ? 0 : .34 * doux(u / 2.2) * (1 - doux((u - 11) / 1.6)), 0, 0); this.onde(eau ? .07 : .012, t * (eau ? 1.5 : .45) + g, eau ? .09 : r.couche ? r.couche * .42 : 0);
    if (eau) { this.tourne('rein', 0, .03 * Math.sin(t * 1.5 + g + .8), 0); this.tronc(0, .012 * H * Math.sin(t * .9 + g), 0, -.01 + .008 * Math.sin(t * .7 + g), .025 * Math.sin(t * .6 + g), .012 * Math.sin(t * .8 + g)); } else this.tronc(0, -(r.couche || 0) + res * .002, 0, 0, 0, 0);
    this.pattes.forEach(function (J) { var s = Math.sin(t * 1.1 + J.j * 1.9 + g); if (eau) { var H2 = self.hh, l = J.l1 + J.l2; self.patte(J, [J.x0 * 1.05, J.A[1][1] - .62 * l + .05 * H2 * s, J.A[4][2] - .12 * H2 + .10 * H2 * s], .6 + .2 * s, .8 + .25 * s, 0, 0); } else self.patte(J, J.A[4], 0, 0, 0, 0); }); this.peau(); },
  oreilles: function (t, a, secoue) { if (this.i['oreille.G'] == null) return; if (this.i['oreille2.G'] != null) return this.eventail(t, this.phase); var g = this.gr, u = frac(t / 5.3 + g), e = u < .05 ? Math.sin(u / .05 * TAU * 2) * .16 : 0; this.tourne('oreille.G', secoue, 0, a * Math.sin(t * 1.1 + g) * .4 + e); this.tourne('oreille.D', secoue, 0, -a * Math.sin(t * 1.3 + g * 2) * .4); },
  /* la queue bat de la base vers le bout, le bout en retard */
  queue: function (t, amp, anime, leve) { for (var k = 1; k < 9; k++) { if (this.i['queue' + k] == null) break; var f = this.r.fqueue || 1.9; var ba = amp * mele(.12, .55, anime) * Math.sin(t * TAU * mele(.35, f, anime > .5 ? 1 : 0) - k * .75 + this.gr) * (k === 1 ? .8 : 1), dr = this.r.dressee; this.tourne('queue' + k, leve * (dr ? -2.2 : 1) / k, dr ? 0 : ba, dr ? ba : 0); } },

  /* ==================== en route ==================== */
  allure: function () { return (this.r.v || Math.sqrt(.21 * G9 * this.hh)) * Math.sqrt(this.ech); },
  genre: function (v) { if (this.r.rampe) return 'rampe'; if (this.r.lourd) return 'pas'; var f = v * v / (G9 * this.hh * this.ech); return f < .50 ? 'pas' : f < 2.6 ? 'trot' : 'galop'; },
  /* C : boucle en metres du monde (BPO_hmarche.chemin) ; sol(x, z, p) : hauteur du sol quand on vient de la hauteur p */
  trace: function (C, v, sol, y0, k0) {
    var ti = this.ti * this.ech, E = ti && this.r.rampe && this.eau, s0 = sol; if (E && s0) sol = function (x, z, p) { var h = s0(x, z, p), e = E(x, z); return e ? Math.max(h, e.s - ti) : h; };
    var n = C.length, S = C.S, ds = S / n, i, v0 = v || this.allure(), nom = this.genre(v0), A = ALLURES[nom], h = this.hh * this.ech, X = new Float64Array(n), Z = new Float64Array(n); this.v0 = v0;
    for (i = 0; i < n; i++) { X[i] = C[i][0]; Z[i] = C[i][1]; }
    var cap = new Float64Array(n + 1), kap = new Float64Array(n); for (i = 0; i < n; i++) { var a = C[(i + n - 1) % n], b = C[(i + 1) % n], c = Math.atan2(b[0] - a[0], b[1] - a[1]); cap[i] = i ? cap[i - 1] + angle(c - cap[i - 1]) : c; } cap[n] = cap[n - 1] + angle(cap[0] - cap[n - 1]);
    var w = Math.max(2, Math.round(.5 * h / ds)); for (i = 0; i < n; i++) kap[i] = Math.abs(angle(cap[(i + w) % n] - cap[((i - w) % n + n) % n])) / (2 * w * ds);
    var F = v0 * v0 / (G9 * h), L0 = 2.3 * Math.pow(F, .3) * h * (this.r.pas || .93), V = new Float64Array(n); for (i = 0; i < n; i++) V[i] = Math.min(v0, Math.max(v0 * .3, Math.sqrt((nom === 'pas' ? 1.2 : 3.2) / Math.max(1e-6, kap[i])))); V = lisse(V, Math.max(3, Math.round(.6 * h / ds)), 2);
    var ph = new Float64Array(n + 1), T = new Float64Array(n + 1), Ls = new Float64Array(n); for (i = 0; i < n; i++) { Ls[i] = L0 * Math.pow(V[i] / v0, .55); ph[i + 1] = ph[i] + ds / Ls[i]; T[i + 1] = T[i] + ds / V[i]; } var tot = Math.max(1, Math.round(ph[n])), f = tot / ph[n]; for (i = 0; i <= n; i++) ph[i] *= f; for (i = 0; i < n; i++) Ls[i] /= f;
    var c2 = this.ch = { C: C, n: n, S: S, ds: ds, cap: cap, tour: cap[n] - cap[0], ph: ph, T: T, tot: tot, duree: T[n], v0: v0, L0: L0, Ls: Ls, A: A, nom: nom, y: y0 || 0, H: null, pas: new Map() };
    if (sol) { var Hh = new Float64Array(n), p = y0 || 0, mi = 1e9, ma = -1e9, j; for (i = 0; i < n; i++) { j = ((k0 || 0) + i) % n; p = sol(C[j][0], C[j][1], p); Hh[j] = p; mi = Math.min(mi, p); ma = Math.max(ma, p); } if (ma - mi > .004) { c2.H = Hh; c2.Hs = lisse(Hh, Math.max(2, Math.round(.35 * h / ds)), 2); } else c2.y = mi; }
    if (this.r.rampe) { this.N = null; if (E) { var N = new Float64Array(n), un = 0; for (i = 0; i < n; i++) { var e = E(C[i][0], C[i][1]); un += N[i] = e && (c2.H ? c2.H[i] : c2.y) < e.s - ti + .03 && e.s - e.f > ti ? 1 : 0; } if (un) this.N = lisse(N, Math.max(2, Math.round(.7 * h / ds)), 2); } }
    this.abaisse(); return c2; },
  /* point du chemin a l'abscisse u (en rangs) */
  ou: function (u) { var c = this.ch, n = c.n, q = Math.floor(u / n), r = u - q * n, i = Math.min(n - 1, Math.floor(r)), f = r - i, a = c.C[i], b = c.C[(i + 1) % n]; return { x: mele(a[0], b[0], f), z: mele(a[1], b[1], f), cap: mele(c.cap[i], c.cap[i + 1], f) + q * c.tour, L: c.Ls[i], y: c.H ? mele(c.Hs[i], c.Hs[(i + 1) % n], f) : c.y, y1: c.H ? mele(c.H[i], c.H[(i + 1) % n], f) : c.y }; },
  deph: function (p) { var c = this.ch, q = Math.floor(p / c.tot); return cherche(c.ph, p - q * c.tot) + q * c.n; },
  depart: function (x, z) { var c = this.ch, m = 1e9, k = 0; for (var i = 0; i < c.n; i++) { var d = (c.C[i][0] - x) * (c.C[i][0] - x) + (c.C[i][1] - z) * (c.C[i][1] - z); if (d < m) { m = d; k = i; } } return c.T[k]; },
  /* corps a l'abscisse u : l'avant et l'arriere-train sont chacun sur le chemin */
  corps: function (u) { var c = this.ch, k = this.ech, a = this.ou(u + this.zA * k / c.ds), b = this.ou(u + this.zR * k / c.ds), x = a.x - b.x, z = a.z - b.z, l = (this.zA - this.zR) * k, m = this.zA / (this.zA - this.zR), cap = Math.atan2(x, z), o = this.ou(u); return { x: mele(a.x, b.x, m), z: mele(a.z, b.z, m), cap: o.cap + angle(cap - o.cap), pli: angle(a.cap - b.cap), y: mele(a.y, b.y, m), pente: borne((a.y - b.y) / l, -.7, .7) }; },
  /* appui numero n de la patte J : milieu d'appui a la phase n + o + d/2 ; la patte est alors sous son epaule */
  pose: function (J, n) { var c = this.ch, q = ((n % c.tot) + c.tot) % c.tot, cle = q * 4 + J.j, e = c.pas.get(cle); if (e) return e; if (c.pas.size > 400) c.pas.clear(); var u = this.deph(q + c.A.o[J.j] + c.A.d / 2), k = this.ech, w = this.ou(u + J.z0 * k / c.ds), s = J.x0 * k * (c.nom === 'pas' ? .82 : .62) * this.fl; e = { x: w.x + Math.cos(w.cap) * s, z: w.z - Math.sin(w.cap) * s, cap: w.cap, y: w.y1 }; if (c.H) { /* un pied ne porte pas a cheval sur une marche */ } c.pas.set(cle, e); return e; },
  /* bascule du canon et des doigts selon la phase d'appui ; x > 0 : le haut passe devant */
  canon: function (J, p, f) { if (this.r.rampe) return mele(-.10, .55, Math.pow(p, 1.6)) * f; if (this.r.lourd) f *= .42; if (this.r.droit) return (J.av ? mele(-.36, .46, Math.pow(p, 1.2)) : mele(-.34, .60, p)) * f; /* cheval : le membre se pose tendu */ return J.av ? mele(-.10, .52, Math.pow(p, 1.5)) * f : mele(-.26, .62, p) * f; },
  marche: function (t, sansPeau) {
    var c = this.ch, A = c.A, T = ((t % c.duree) + c.duree) % c.duree, u = cherche(c.T, T), i0 = Math.min(c.n - 1, Math.floor(u)), p = mele(c.ph[i0], c.ph[i0 + 1], u - i0), B = this.corps(u), k = this.ech, H = this.hh, self = this, r = Math.pow(c.Ls[i0] / c.L0, 1), f = borne(c.L0 / k / H / 2.2, .5, 1.25) * r, a = TAU * p;
    this.vide(); this.phase = a; var g1 = c.nom === 'galop', ra = c.nom === 'rampe', ni = ra && this.N ? this.N[i0] : 0, wn = t * TAU * Math.max(.45, c.v0 / (this.r.onde || 1.7) / k) + this.gr, dy, tan, rou = 0, lac = 0, dx = 0;
    if (g1) { dy = A.bal * H * Math.cos(a - TAU * .92); tan = A.tan * Math.cos(a - TAU * .02); } else { dy = A.bal * H * Math.cos(2 * a - TAU * 2 * (A.d * .5 + (c.nom === 'trot' ? .25 : .12))); tan = A.tan * Math.sin(2 * a); lac = (c.nom === 'pas' ? .045 : .02) * Math.sin(a - .6) * r; rou = (c.nom === 'pas' ? .035 : .012) * Math.cos(a - .8) * r; dx = (c.nom === 'pas' ? .016 : .004) * H * Math.cos(a - .8) * r; }
    if (ra) { dy *= 1 - ni; rou = .02 * Math.cos(a - .8) * (1 - ni); dx = 0; lac = mele(-.13 * Math.cos(a) * r, .045 * Math.sin(wn), ni); }
    /* l'echine suit la courbe du chemin ; au galop elle se ramasse et s'etend */
    var pl = borne(B.pli * this.fl, -.7, .7), fx = g1 ? .15 * Math.cos(a - TAU * .30) * r : 0, pe = -Math.atan(B.pente), no = g1 ? -tan * .8 : A.cou * Math.sin(2 * a - .4) * r;
    this.tourne('rein', fx, pl * .30 - lac * .9, -rou * .7); this.tourne('poitrail', fx * .8, pl * .30 - lac * .9, -rou * .7); var av = this.ou(u + 1.2 * (this.zA - this.zR) * k / c.ds), vi = borne(angle(av.cap - B.cap) * this.fl - pl * .5, -.6, .6);
    this.tourne('cou1', no * .5 - pe * .25 - fx * .8 + (g1 ? .22 : c.nom === 'trot' ? .04 : .10), vi * .3, 0); this.tourne('cou2', no * .5 - pe * .2 - fx * .4, vi * .3, 0); this.tourne('tete', -no * .8 - pe * .4 - (g1 ? .20 : c.nom === 'trot' ? .03 : .08) - tan * .3, vi * .35, 0);
    this.tourne('machoire', (this.r.halete || 0) * .03 * (1 + Math.sin(t * TAU * 2.2)), 0, 0); this.oreilles(t, .04, (g1 ? .30 : .10) * Math.sin(2 * a - 1.4) * (this.r.oreille || 1)); if (ra) { this.tourne('cou1', -.06 * ni, 0, 0); this.tourne('cou2', -.05 * ni, 0, 0); this.tourne('tete', .02 * ni, -lac * .1, 0); this.onde(mele(.13 * r, .24, ni), mele(a + .9, wn, ni > .5 ? 1 : 0), mele((this.baisse || 0) * .45, .09, ni)); } else this.queue(t, (this.r.queue || .3) * .5, .45, g1 ? .32 : .10); this.trompe(t, a); this.phase = null; this.gonfle = .015 + .012 * Math.sin(t * TAU * 1.4);
    var pi = (this.baisse || 0) * (1 - ni); this.tronc(dx * this.fl, dy - pi, 0, tan + pe - fx * .85, lac, rou); this.manque = 0; this.etat = [];
    var C = Math.cos(B.cap), S = Math.sin(B.cap), loc = function (q) { var X = (q.x - B.x) / k, Z = (q.z - B.z) / k; return [(C * X - S * Z) * self.fl, (q.y - B.y) / k, S * X + C * Z]; };
    /* le bassin du paquet passe au-dessus du point du chemin : l'origine du paquet y est deja */
    this.pattes.forEach(function (J) { var q = p - A.o[J.j], n = Math.floor(q), v = q - n, F = self.pose(J, n), o, m, d, cp, ap = v < A.d;
      if (ap) { var s = v / A.d, L = loc(F), dr = self.r.droit, lv = doux((s - (dr ? .55 : .72)) / (dr ? .45 : .28)); m = self.canon(J, s, f); d = m * lv * (dr ? 1.25 : .55); o = [L[0], L[1] + J.y0 + Math.sin(Math.max(0, d)) * J.doigt, L[2]]; cp = angle(F.cap - B.cap); }
      else { var N = self.pose(J, n + 1), w = (v - A.d) / (1 - A.d), La = loc(F), Lb = loc(N), e = w * w * w * (10 + w * (6 * w - 15)), m0 = self.canon(J, 1, f), m1 = self.canon(J, 0, f), hx = Math.sin(Math.PI * Math.pow(w, .85)), pic = Math.pow(Math.sin(Math.PI * Math.pow(w, .62)), 2);
        e = mele(e, w, .25); m = mele(m0, m1, doux(w)) + pic * f * (J.av ? 1.15 : .55); d = mele(m0 * (self.r.droit ? 1.25 : .55), Math.max(0, m1) * .6, doux(w)) + pic * f * (J.av ? 1.35 : .95) - .25 * doux((w - .7) / .15) * (1 - doux((w - .88) / .12)); d = mele(d, 0, doux((w - .9) / .1));
        o = [mele(La[0], Lb[0], e), mele(La[1], Lb[1], doux(w * 1.3)) + J.y0 + Math.max(Math.sin(Math.max(0, d)) * J.doigt * (1 - .35 * doux(w * 4)), A.leve * H * .62 * f * hx * hx * (J.av ? 1 : .8)) + Math.max(0, La[1] < Lb[1] ? .04 * hx : 0), mele(La[2], Lb[2], e)]; cp = mele(angle(F.cap - B.cap), angle(N.cap - B.cap), e); }
      var om = borne((o[2] - J.z0) / H, -.65, .65) * -.62, mq = ra ? self.nage(J, o, m, d, cp * self.fl, ni, Math.sin(wn + J.j * 1.6), ap) : self.patte(J, o, m, d, cp * self.fl, J.av ? om : 0, ap); if (ni > .3) ap = false; if (ap) self.manque = Math.max(self.manque, mq); self.etat[J.j] = { sol: ap, manque: mq, x: B.x + C * self.P[J.d][0] * self.fl * k + S * self.P[J.d][2] * k, z: B.z - S * self.P[J.d][0] * self.fl * k + C * self.P[J.d][2] * k, y: B.y + self.P[J.d][1] * k, d: d }; });
    if (!sansPeau) this.peau(); return this.lieu = { x: B.x, z: B.z, cap: B.cap, dz: 0, y: B.y }; },
  /* le corps descend juste assez pour que les pattes qui portent touchent le sol, a tous les moments du cycle */
  abaisse: function () { var c = this.ch, b = 0, essai, i, pire, N = this.r.fin || 96; for (essai = 0; essai < 14; essai++) { this.baisse = b; pire = 0; for (i = 0; i < N; i++) { this.marche(c.duree * ((i * .618034) % 1), true); if (this.manque > pire) pire = this.manque; } if (pire < .002 * this.hh) break; b += Math.max(.005 * this.hh, pire * .5); if (b > .17 * this.hh) { b = .17 * this.hh; break; } } this.baisse = b; }
};
/* ==================== poissons (31/12/2026) ====================
   Meme contrat. Le corps ondule de cote, a peine a la tete, de plus en plus vers la queue ; l'onde recule plus vite que le poisson n'avance.
   Une fibre centrale est integree du milieu vers les deux bouts : les tranches restent perpendiculaires, le corps garde sa longueur.
   opt.eau(x, z, y) : { s: surface, f: fond } en metres, ou null hors de l'eau. */
var NT = 48;
function Poisson(e, opt) {
  this.e = e; opt = opt || {}; this.ech = opt.echelle || 1; this.gr = opt.graine || 0; this.saute = !!opt.saute; this.eau = opt.eau || null; this.nv = e.posR.length / 3; this.r = e.rig.reglages || {}; this.pos = new Float32Array(this.nv * 3); this.nrm = new Float32Array(this.nv * 3);
  var p = e.posR, a = 1e9, b = -1e9, v, k, t = this; this.haut = 0; for (v = 0; v < p.length; v += 3) { a = Math.min(a, p[v + 2]); b = Math.max(b, p[v + 2]); this.haut = Math.max(this.haut, p[v + 1]); } this.z1 = b; this.lg = b - a;
  this.W = [new Float32Array(this.nv), new Float32Array(this.nv)]; var ios = {}; e.rig.os.forEach(function (o, i) { ios[i] = o.n; if (o.n === 'pec.G') t.aG = o.a; if (o.n === 'pec.D') t.aD = o.a; });
  for (v = 0; v < this.nv; v++) for (k = 0; k < 4; k++) { var w = e.skin[v * 8 + 4 + k] / 255, n = w && ios[e.skin[v * 8 + k]]; if (n === 'pec.G') this.W[0][v] = w; else if (n === 'pec.D') this.W[1][v] = w; }
  this.C = new Float64Array((NT + 1) * 3); this.ph = 0; this.fixe(); this.pos0 = this.pos.slice(); }
Poisson.prototype = {
  /* amp : force de la nage ; f : phase de l'onde ; kap : courbure du chemin (1/m du paquet) ; pec : battement et ouverture des pectorales ; ta : tangage */
  corps: function (amp, f, kap, pec, ta, dx, dy) {
    var L = this.lg, C = this.C, ds = L / NT, i, th = new Float64Array(NT + 1), m = Math.round(NT * .38), x = 0, z = 0;
    for (i = 0; i <= NT; i++) { var s = i / NT, A = (.10 + 1.9 * s * s) * .32 * amp; th[i] = (this.r.vert ? 0 : A * Math.sin(TAU * (f - s / 1.05))) + kap * (.38 - s) * L; }
    C[m * 3] = 0; C[m * 3 + 1] = this.z1 - m * ds; C[m * 3 + 2] = th[m]; for (i = m + 1, x = 0, z = C[m * 3 + 1]; i <= NT; i++) { var q = (th[i] + th[i - 1]) / 2; x -= Math.sin(q) * ds; z -= Math.cos(q) * ds; C[i * 3] = x; C[i * 3 + 1] = z; C[i * 3 + 2] = th[i]; } for (i = m - 1, x = 0, z = C[m * 3 + 1]; i >= 0; i--) { q = (th[i] + th[i + 1]) / 2; x += Math.sin(q) * ds; z += Math.cos(q) * ds; C[i * 3] = x; C[i * 3 + 1] = z; C[i * 3 + 2] = th[i]; }
    var D = this.r.vert ? this.cambre(amp, f, m) : null, ax0 = this.r.axe;
    var p = this.e.posR, N = this.e.nrmR, S = this.pos, R = this.nrm, z1 = this.z1, ct = Math.cos(ta || 0), st = Math.sin(ta || 0), ym = this.haut * .5, zm = z1 - .38 * L, G = [this.aG, this.aD], W = this.W, rot = pec ? [eul(pec[0], 0, pec[1]), eul(pec[0], 0, -pec[1])] : null, j, v, o;
    for (v = 0, j = 0; v < this.nv; v++, j += 3) { var X = p[j], Y = p[j + 1], Z = p[j + 2], nx = N[j], ny = N[j + 1], nz = N[j + 2];
      if (rot) for (o = 0; o < 2; o++) { var w = W[o][v]; if (!w || !G[o]) continue; var g = G[o], M = rot[o], ax = X - g[0], ay = Y - g[1], az = Z - g[2], bx = nx, by = ny, bz = nz; X += (M[0] * ax + M[1] * ay + M[2] * az - ax) * w; Y += (M[3] * ax + M[4] * ay + M[5] * az - ay) * w; Z += (M[6] * ax + M[7] * ay + M[8] * az - az) * w; nx += (M[0] * bx + M[1] * by + M[2] * bz - bx) * w; ny += (M[3] * bx + M[4] * by + M[5] * bz - by) * w; nz += (M[6] * bx + M[7] * by + M[8] * bz - bz) * w; }
      var u = borne((z1 - Z) / ds, 0, NT - 1e-6), k = u | 0, fr = u - k, a = mele(C[k * 3 + 2], C[k * 3 + 5], fr), c = Math.cos(a), sa = Math.sin(a), av = 0; if (D) { var h = mele(D[k * 3 + 2], D[k * 3 + 5], fr), ch = Math.cos(h), sh = Math.sin(h), yr = Y - ax0, n1 = ny; Y = ax0 + mele(D[k * 3], D[k * 3 + 3], fr) + ch * yr; av = mele(D[k * 3 + 1], D[k * 3 + 4], fr) + sh * yr - (z1 - u * ds); ny = n1 * ch - nz * sh; nz = n1 * sh + nz * ch; }
      var px = mele(C[k * 3], C[k * 3 + 3], fr) + c * X + sa * av, pz = mele(C[k * 3 + 1], C[k * 3 + 4], fr) - sa * X + c * av, nX = c * nx + sa * nz, nZ = -sa * nx + c * nz, l;
      Y -= ym; pz -= zm; S[j] = px + (dx || 0); S[j + 1] = ct * Y - st * pz + ym + (dy || 0); S[j + 2] = st * Y + ct * pz + zm; R[j] = nX; R[j + 1] = ct * ny - st * nZ; R[j + 2] = st * ny + ct * nZ; l = Math.sqrt(R[j] * R[j] + R[j + 1] * R[j + 1] + R[j + 2] * R[j + 2]) || 1; R[j] /= l; R[j + 1] /= l; R[j + 2] /= l; } },
  /* dauphin : la meme onde, mais de haut en bas ; la queue horizontale pousse l'eau. arc : le dos s'arrondit dans un saut. D : hauteur, z et pente de l'axe a chaque tranche */
  cambre: function (amp, f, m) {
    var L = this.lg, D = this.D || (this.D = new Float64Array((NT + 1) * 3)), ds = L / NT, i, q, y, z, arc = this.arc || 0; for (i = 0; i <= NT; i++) { var s = i / NT; D[i * 3 + 2] = (.07 + 1.75 * s * s) * .34 * amp * Math.sin(TAU * (f - s / 1.35)) - arc * (s - .38); }
    y = 0; z = this.z1 - m * ds; D[m * 3] = y; D[m * 3 + 1] = z; for (i = m + 1; i <= NT; i++) { q = (D[i * 3 + 2] + D[i * 3 - 1]) / 2; y += Math.sin(q) * ds; z -= Math.cos(q) * ds; D[i * 3] = y; D[i * 3 + 1] = z; } y = 0; z = this.z1 - m * ds; for (i = m - 1; i >= 0; i--) { q = (D[i * 3 + 2] + D[i * 3 + 5]) / 2; y -= Math.sin(q) * ds; z += Math.cos(q) * ds; D[i * 3] = y; D[i * 3 + 1] = z; } return D; },
  /* sauts : hauteur tiree de la vitesse (chute libre), un toutes les huit secondes environ, seulement au-dessus d'une eau assez profonde */
  sauts: function () { var c = this.ch, L = this.lg * this.ech, H = this.haut * this.ech, v = c.v0, vy = v * 1.2, h = Math.min(vy * vy / 19.62, .62 * L), K = this.K = []; if (!this.saute || !this.eau || h < .28 * L * .5) return; vy = Math.sqrt(19.62 * h); var ta = vy / 9.81, n = Math.floor(c.duree / Math.max(7, 2 * ta + 4)), axe = (this.r.axe || 0) * this.ech, self = this, k; if (!n && c.duree > 2 * ta + 3) n = 1;
    var ici = function (T) { var i = Math.min(c.n - 1, Math.floor(cherche(c.T, ((T % c.duree) + c.duree) % c.duree))), y = c.Y[i], e = self.eau(c.C[i][0], c.C[i][1], y); return e && e.s - e.f > 1.5 * H ? { s: e.s, f: e.f, y: y } : null; };
    for (k = 0; k < n; k++) for (var d = 0; d < 8; d++) { var T = (k + .5 + (d % 2 ? -1 : 1) * (d >> 1) * .09) * c.duree / n, o = ici(T), a = ici(T - ta), b = ici(T + ta), a2 = ici(T - ta - .8), b2 = ici(T + ta + .8); if (o && a && b && a2 && b2) { K.push({ T: T, ta: ta, vy: vy, h: h, s: o.s - axe, y: o.y, f: Math.max(a.f, b.f, a2.f, b2.f) + .15 * H }); break; } } },
  /* hauteur, pente et part de saut au moment T : parabole hors de l'eau, puis plongee amortie jusqu'a la profondeur de croisiere */
  bond: function (T, y) { var c = this.ch, K = this.K, i, r = { y: y, p: 0, k: 0 }; if (!K) return r; for (i = 0; i < K.length; i++) { var o = K[i], t = T - o.T; t -= Math.round(t / c.duree) * c.duree; var u = Math.abs(t) - o.ta, sg = t < 0 ? 1 : -1; if (u > 3) continue;
      if (u <= 0) return { y: o.s + o.h - 4.905 * t * t, p: -9.81 * t, k: 1 }; var l = 3.2, E = Math.exp(-l * u), d0 = o.s - y, b = l * d0 - o.vy, w = doux((3 - u) / .8), q = (d0 + b * u) * E, dq = (b - l * (d0 + b * u)) * E, Y = y + q * w; r = { y: Math.max(Y, Math.min(y, o.f)), p: Y < o.f ? 0 : -sg * dq * w, k: Math.exp(-u * 2.2) }; return r; } return r; },
  fixe: function () { this.arc = 0; this.corps(0, 0, 0, null, 0, 0, 0); },
  /* sur place : il se tient dans l'eau, godille doucement, les pectorales travaillent ; de temps en temps un coup de queue plus franc */
  vie: function (t) { var g = this.gr, L = this.lg, k = doux(Math.sin(t * .37 + g) * 3 - 1.7); if (this.r.vert) { this.arc = 0; return this.corps(.16 + .14 * k, t * .42 / Math.sqrt(this.ech) + g, .30 * Math.sin(t * .19 + g * 2) / L, [.10 * Math.sin(t * 1.3 + g), .06 + .08 * Math.sin(t * 1.3 + g + .9)], .06 * Math.sin(t * .31 + g), L * .03 * Math.sin(t * .23 + g), L * .03 * Math.sin(t * .47 + g * 1.3)); } this.corps(.20 + .16 * k, t * .75 / Math.sqrt(this.ech) + .10 * Math.sin(t * .37 + g) + g, .35 * Math.sin(t * .23 + g * 2) / L, [.22 * Math.sin(t * 5.2 + g), .20 + .28 * Math.sin(t * 5.2 + g + .9)], .05 * Math.sin(t * .31 + g), L * .05 * Math.sin(t * .29 + g), L * .035 * Math.sin(t * .53 + g * 1.3)); },
  allure: function () { return Math.round((this.r.vert ? 1.4 : .9) * this.lg * this.ech * 20 + .5) / 20; },
  genre: function (v) { var f = v / (this.lg * this.ech); return f < .8 ? 'lent' : f < 2.4 ? 'nage' : 'vif'; },
  trace: function (C, v, sol, y0, k0) { var n = C.length, S = C.S, ds = S / n, i, v0 = v || this.allure(), L = this.lg * this.ech, y = y0 || 0, H = this.haut * this.ech, Y = new Float64Array(n), ec = 0;
    var cap = new Float64Array(n + 1), kap = new Float64Array(n), w = Math.max(1, Math.round(.4 * L / ds)); for (i = 0; i < n; i++) { var a = C[(i + n - 1) % n], b = C[(i + 1) % n], c = Math.atan2(b[0] - a[0], b[1] - a[1]); cap[i] = i ? cap[i - 1] + angle(c - cap[i - 1]) : c; } cap[n] = cap[n - 1] + angle(cap[0] - cap[n - 1]); for (i = 0; i < n; i++) kap[i] = angle(cap[(i + w) % n] - cap[((i - w) % n + n) % n]) / (2 * w * ds); kap = lisse(kap, w, 2);
    /* il garde sa profondeur, passe au-dessus du fond et reste sous la surface */
    for (i = 0; i < n; i++) { var e = this.eau && this.eau(C[i][0], C[i][1], y), q = y; if (e) q = Math.min(Math.max(q, e.f + .15 * H), Math.max(e.f, e.s - H * 1.12)); Y[i] = q; ec = Math.max(ec, Math.abs(q - y)); } if (ec > .002) Y = lisse(Y, Math.max(2, Math.round(1.2 * L / ds)), 2);
    var T = new Float64Array(n + 1); for (i = 0; i < n; i++) T[i + 1] = T[i] + ds / (v0 * (1 - .35 * Math.min(1, Math.abs(kap[i]) * L))); this.ch = { C: C, n: n, S: S, ds: ds, cap: cap, tour: cap[n] - cap[0], kap: kap, T: T, duree: T[n], v0: v0, Y: Y }; if (this.r.vert) this.sauts(); return this.ch; },
  depart: function (x, z) { var c = this.ch, m = 1e9, k = 0; for (var i = 0; i < c.n; i++) { var d = (c.C[i][0] - x) * (c.C[i][0] - x) + (c.C[i][1] - z) * (c.C[i][1] - z); if (d < m) { m = d; k = i; } } return c.T[k]; },
  marche: function (t) { var c = this.ch, T = ((t % c.duree) + c.duree) % c.duree, u = cherche(c.T, T), i = Math.min(c.n - 1, Math.floor(u)), f = u - i, j = (i + 1) % c.n, L = this.lg * this.ech, r = c.v0 / L, y = mele(c.Y[i], c.Y[j], f), w = Math.max(1, Math.round(.3 * L / c.ds)), pe = (c.Y[(i + w) % c.n] - c.Y[((i - w) % c.n + c.n) % c.n]) / (2 * w * c.ds);
    if (this.r.vert) { var bo = this.bond(T, y), vz = c.v0, b2 = Math.max(.5 / Math.sqrt(this.ech), r / .85); this.arc = .55 * bo.k * (bo.k === 1 ? 1 : .6); y = bo.y; this.corps(borne(.42 + .16 * r, .4, .85) * (1 - .55 * bo.k), t * b2 + this.gr, borne(mele(c.kap[i], c.kap[j], f) * this.ech, -.9 / this.lg, .9 / this.lg), [.06 * Math.sin(t * 1.7 + this.gr) + borne(r * .08, 0, .25), .05], -borne(Math.atan((bo.p + pe * vz) / vz), -1, 1), 0, 0); return this.lieu = { x: mele(c.C[i][0], c.C[j][0], f), z: mele(c.C[i][1], c.C[j][1], f), cap: mele(c.cap[i], c.cap[i + 1], f), dz: 0, y: y }; }
    /* un battement avance le corps de 0,62 longueur : frequence tiree de la vitesse, avec un minimum pour la nage lente */
    var bat = Math.max(.7 / Math.sqrt(this.ech), r / .62), amp = borne(.38 + .22 * r, .4, 1); this.corps(amp, t * bat + this.gr, borne(mele(c.kap[i], c.kap[j], f) * this.ech, -1.1 / this.lg, 1.1 / this.lg), [.12 * Math.sin(t * 3.1 + this.gr) + borne(r * .12, 0, .35), .10 + .10 * Math.sin(t * 3.1)], -Math.atan(borne(pe, -.6, .6)), 0, this.lg * .02 * Math.sin(t * .7 + this.gr));
    return this.lieu = { x: mele(c.C[i][0], c.C[j][0], f), z: mele(c.C[i][1], c.C[j][1], f), cap: mele(c.cap[i], c.cap[i + 1], f), dz: 0, y: y }; } };
/* ==================== oiseaux (01/01/2027) ====================
   Oiseau : a terre, sur deux pattes (les appuis et la jambe viennent d'Animal) ; il marche, sautille, picore, ou nage quand l'eau le porte.
   Volier : en l'air, un oiseau ou un groupe de opt.nb ; chacun suit le chemin a sa place, bat des ailes ou plane, et s'incline dans les virages. */
function Oiseau(e, opt) {
  var t = this; socle(this, e, opt); this.eau = this.o.eau || null; this.flotte = this.o.flotte || null; this.ti = (this.r.tirant || 0) * 1; this.pattes = [0, 2].map(function (j) { return patteDe(t, PATTES[j], j); });
  this.hh = (this.pattes[0].A[1][1] + this.pattes[1].A[1][1]) / 2; this.zA = .3 * this.hh; this.zR = -.3 * this.hh; this.piv = [0, this.hh, (this.pattes[0].A[1][2] + this.pattes[1].A[1][2]) / 2]; this.fixe(); this.pos0 = this.pos.slice(); }
Oiseau.prototype = Object.create(Animal.prototype);
(function (O) {
  O.genre = function () { return this.r.saute ? 'sautille' : 'marche'; };
  O.corps = function (u) { var c = this.ch, o = this.ou(u), a = this.ou(u + .5 * this.hh * this.ech / c.ds); return { x: o.x, z: o.z, cap: o.cap, pli: angle(a.cap - o.cap), y: o.y, pente: 0 }; };
  /* tete d'oiseau : elle saute d'un regard a l'autre */
  O.regard = function (t, f) { var g = this.gr, r = this.r, h = function (n, k) { var q = Math.sin(n * 127.1 + g * 311.7 + k * 41) * 43758.5453; return (q - Math.floor(q)) * 2 - 1; }, c = function (k, T) { var u = t / T + g * k, i = Math.floor(u); return mele(h(i - 1, k), h(i, k), doux((u - i) * T / .22)); }, T = r.calme || 1.7, y = c(1.7, T) * f, x = c(2.3, T * 1.3) * f, z = c(3.1, T * .9) * f; this.tourne('cou1', -.03 * x, y * .12, 0); this.tourne('tete', .10 * x, y * .55, z * .16); };
  /* de 0 a 1 : il se penche ; p secondes entre deux, d secondes en bas */
  O.penche = function (t, p, d) { var u = frac(t / p + this.gr * .37) * p; return doux(u / .45) * (1 - doux((u - d) / .45)); };
  O.remue = function (t) { var u = frac(t / 4.3 + this.gr * .61) * 4.3; return u < .7 ? Math.sin(u / .7 * TAU * 3) * (1 - u / .7) : 0; };
  /* k : il picore ou filtre l'eau ; rend la bascule du corps */
  O.mange = function (k, t) { var r = this.r, b = r.boit, i; if (!k) return 0; if (b) { var s = .05 * Math.sin(t * 7) * k; for (i = 0; i < b.length; i++) this.tourne(i < b.length - 1 ? 'cou' + (i + 1) : 'tete', b[i] * k + (i === b.length - 1 ? s : 0), i ? 0 : .12 * Math.sin(t * .9) * k, 0); return (r.penche || 0) * k; } var q = Math.max(0, Math.sin(t * 9)) * k; this.tourne('cou1', (.35 + .25 * q) * k, 0, 0); this.tourne('tete', (.25 + .1 * q) * k, 0, 0); return ((r.penche || .9) + .12 * q) * k; };
  /* l'eau le porte-t-il ici ? */
  O.surleau = function () { return this.ti && this.flotte ? !!this.flotte() : false; };
  O.pagaie = function (J, a) { var H = this.hh, s = J.g * Math.sin(a); this.patte(J, [J.x0 * .8, J.A[1][1] - .62 * H, J.A[1][2] - .12 * H + s * .22 * H], .7 - .5 * s, .6 + .5 * Math.max(0, s), 0, 0); };
  O.vie = function (t) {
    var g = this.gr, H = this.hh, r = this.r, self = this, eau = this.surleau(); this.vide(); var k = eau || !(r.picore || r.boit) ? 0 : this.penche(t, r.picore || 15, r.boit ? 7 : 1.5), res = Math.sin(t * 2.1 + g), tan = this.mange(k, t); this.regard(t, 1 - k); var w = this.remue(t) * (r.remue || 0);
    this.tourne('queue1', k * -.1, w, 0); var on = Math.sin(t * .41 + g) * .6 + Math.sin(t * .89 + g * 1.7) * .4;
    if (eau) this.tronc(0, .02 * H * Math.sin(t * 1.3 + g), 0, .02 * Math.sin(t * 1.1 + g), .06 * on, .025 * Math.sin(t * .9 + g * 2)); else this.tronc(on * .010 * H, -.012 * H + res * .002 * H - k * .02 * H, 0, tan, on * .02, -on * .01);
    this.pattes.forEach(function (J) { if (eau) self.pagaie(J, t * 2.2); else self.patte(J, J.A[4], 0, 0, 0, 0); }); this.peau(); };
  O.trace = function (C, v, sol, y0, k0) {
    var self = this, k = this.ech, ti = this.ti * k, E = ti && this.eau, c, i, n = C.length, N = null; if (this.r.saute) return this.bonds(C, v, sol, y0, k0); if (E) { N = new Float64Array(n); var s0 = sol; if (s0) sol = function (x, z, p) { var h = s0(x, z, p), e = E(x, z); return e ? Math.max(h, e.s - ti) : h; }; }
    this.N = null; c = Animal.prototype.trace.call(this, C, v, sol, y0, k0); if (N) { for (i = 0; i < n; i++) { var e = E(C[i][0], C[i][1]); N[i] = e && (c.H ? c.H[i] : c.y) < e.s - ti + .03 && e.s - e.f > ti ? 1 : 0; } this.N = lisse(N, Math.max(2, Math.round(.4 * this.hh * k / c.ds)), 2); } return c; };
  O.marche = function (t, sansPeau) {
    if (this.r.saute) return this.sautille(t); var c = this.ch, A = c.A, T = ((t % c.duree) + c.duree) % c.duree, u = cherche(c.T, T), i0 = Math.min(c.n - 1, Math.floor(u)), p = mele(c.ph[i0], c.ph[i0 + 1], u - i0), B = this.corps(u), k = this.ech, H = this.hh, self = this, r = this.r, a = TAU * p, f = borne(c.L0 / k / H / 2.2, .4, 1.1), n = this.N ? this.N[i0] : 0, m = 1 - n; this.vide();
    var dy = .016 * H * Math.cos(2 * a - TAU * .6) * m + n * .015 * H * Math.sin(t * 1.9), rou = (r.roule || .02) * Math.cos(a - TAU * .3) * m, lac = (r.lacet || .02) * Math.sin(a - TAU * .3) * m + n * .03 * Math.sin(t * 2.2);
    /* la tete reste en place pendant que le corps avance, puis rattrape son avance */
    var s = frac(2 * p + .1), bo = (r.bob || 0) * (s < .58 ? 1 - 2 * s / .58 : -1 + 2 * doux((s - .58) / .42)) * mele(1, .35, n), vi = borne(B.pli, -.6, .6); this.tourne('cou1', bo + .04, vi * .5 - lac, -rou * .7); this.tourne('tete', -bo - .04, vi * .5, -rou * .3); this.tourne('queue1', 0, lac * 1.5 + this.remue(t) * (r.remue || 0) * .5, 0);
    var pi = (this.baisse || 0) * m; this.tronc(r.dandine ? r.dandine * H * Math.cos(a - TAU * .3) * m : 0, dy - pi, 0, n * .02, lac, rou); this.manque = 0; this.etat = []; var C = Math.cos(B.cap), S = Math.sin(B.cap), loc = function (q) { var X = (q.x - B.x) / k, Z = (q.z - B.z) / k; return [C * X - S * Z, (q.y - B.y) / k, S * X + C * Z]; };
    this.pattes.forEach(function (J) { var q = p - A.o[J.j], e0 = Math.floor(q), v = q - e0, F = self.pose(J, e0), o, mt, d, cp, ap = v < A.d; if (n > .5) { self.pagaie(J, t * 5); return; }
      if (ap) { var s = v / A.d, L = loc(F), lv = doux((s - .62) / .38); mt = mele(-.28, .62, s) * f; d = Math.max(0, mt) * lv * .8; o = [L[0], L[1] + J.y0 + Math.sin(d) * J.doigt * 1.25, L[2]]; cp = angle(F.cap - B.cap); }
      else { var N = self.pose(J, e0 + 1), w = (v - A.d) / (1 - A.d), La = loc(F), Lb = loc(N), e = mele(w * w * w * (10 + w * (6 * w - 15)), w, .3), hx = Math.sin(Math.PI * Math.pow(w, .8)); mt = mele(.62, -.28, doux(w)) * f + hx * hx * (r.plie || .5); d = mele(.5 * f, 0, doux(w * 1.4)) + hx * hx * (r.plie || .5) * 1.5; d = mele(d, 0, doux((w - .7) / .3)); o = [mele(La[0], Lb[0], e), mele(La[1], Lb[1], doux(w * 1.3)) + J.y0 + Math.max(Math.sin(Math.max(0, d)) * J.doigt * 1.25, hx * (r.leve || .12) * H) + (La[1] < Lb[1] ? .05 * H * hx : 0), mele(La[2], Lb[2], e)]; cp = mele(angle(F.cap - B.cap), angle(N.cap - B.cap), e); }
      var mq = self.patte(J, o, mt, d, cp, 0, ap); if (ap) self.manque = Math.max(self.manque, mq); self.etat[J.j] = { sol: ap, manque: mq, x: B.x + C * self.P[J.d][0] * k + S * self.P[J.d][2] * k, z: B.z - S * self.P[J.d][0] * k + C * self.P[J.d][2] * k }; });
    if (!sansPeau) this.peau(); return this.lieu = { x: B.x, z: B.z, cap: B.cap, dz: 0, y: B.y }; };
  /* rouge-gorge : des series de petits bonds a pieds joints, des arrets pour regarder et picorer. L'allure choisie regle la longueur des arrets */
  var AIR = .125, SOL = .085;
  O.bonds = function (C, v, sol, y0, k0) {
    var n = C.length, S = C.S, ds = S / n, i, j, v0 = this.v0 = v || this.allure(), L = 1.05 * this.hh * this.ech, nb = Math.max(3, Math.round(S / L)), g = 0, cap = new Float64Array(n + 1), B = [], t = 0, rest = 0, self = this, h = function (q) { var x = Math.sin(q * 91.7 + self.gr * 13) * 43758.5453; return x - Math.floor(x); }; L = S / nb;
    for (i = 0; i < n; i++) { var a = C[(i + n - 1) % n], b = C[(i + 1) % n], c = Math.atan2(b[0] - a[0], b[1] - a[1]); cap[i] = i ? cap[i - 1] + angle(c - cap[i - 1]) : c; } cap[n] = cap[n - 1] + angle(cap[0] - cap[n - 1]); this.ch = { C: C, n: n, S: S, ds: ds, cap: cap, tour: cap[n] - cap[0], v0: v0, H: null, Ls: new Float64Array(n).fill(L), y: y0 || 0, T: null };
    var Y = new Float64Array(nb).fill(y0 || 0); if (sol) { var d0 = Math.round((k0 || 0) * ds / L) % nb, p = y0 || 0; for (i = 0; i < nb; i++) { j = (d0 + i) % nb; var q = this.ou(j * L / ds); p = sol(q.x, q.z, p); Y[j] = p; } }
    for (i = 0; i < nb; i++) { if (!g) { g = 3 + Math.floor(h(i) * 5); rest = g; } g--; var pa = g ? 0 : Math.max(0, rest * (L / v0 - AIR - SOL)) * (.6 + .8 * h(i + .5)); B.push({ t: t, pause: pa, u: i * L / ds, y: Y[i], y1: Y[(i + 1) % nb] }); t += pa + SOL + AIR; }
    this.ch.B = B; this.ch.du = L / ds; this.ch.duree = t; this.ch.T = { length: n }; for (i = 0; i < n; i++) this.ch.T[i] = B[Math.min(nb - 1, Math.floor(i / n * nb))].t; return this.ch; };
  O.sautille = function (t) {
    var c = this.ch, T = ((t % c.duree) + c.duree) % c.duree, a = 0, b = c.B.length, self = this, H = this.hh; while (b - a > 1) { var m = (a + b) >> 1; if (c.B[m].t <= T) a = m; else b = m; } var b0 = c.B[a], s = T - b0.t, k = 0, w = 0, im = 0, tan = 0; this.vide();
    if (s < b0.pause) { k = b0.pause > 1.3 ? doux((s - .35) / .3) * (1 - doux((s - b0.pause + .55) / .3)) : 0; if (a % 2) k = 0; tan = this.mange(k, t); this.regard(t, 1 - k); } else { s -= b0.pause; if (s < SOL) im = Math.sin(s / SOL * Math.PI / 2) * .8; else { w = (s - SOL) / AIR; im = 1 - w; tan = -.22 * Math.sin(Math.PI * w); } }
    var o = this.ou(b0.u + c.du * w), sa = 4 * w * (1 - w), y = mele(b0.y, b0.y1, w); if (!w && b0.pause < .01 || s < .06 && b0.pause) im = Math.max(im, .5 * (1 - s / .06)); this.tourne('queue1', .25 * sa - .15 * im + this.remue(t) * .25, 0, 0); this.tronc(0, sa * .32 * H - im * .07 * H, 0, tan + im * .10, 0, 0);
    this.pattes.forEach(function (J) { self.patte(J, [J.A[4][0], J.A[4][1] + sa * .30 * H, J.A[4][2] + (w ? (w - .5) * .25 * H * Math.sin(Math.PI * w) : 0)], .45 * sa + .15 * im, .7 * sa, 0, 0); }); this.peau(); return this.lieu = { x: o.x, z: o.z, cap: o.cap, dz: 0, y: y }; };
})(Oiseau.prototype);

function Volier(e, opt) {
  var b = this.b = Object.create(Animal.prototype), n = this.nb = Math.max(1, Math.min(30, Math.round(opt && opt.nb || 1))), k; socle(b, e, opt); this.e = e; this.r = b.r; this.ech = b.ech; this.gr = b.gr; this.haut = b.haut; this.dessus = opt.dessus || null; b.piv = b.os[b.i.bassin].a.slice(); this.nv = b.nv * n; this.pos = new Float32Array(this.nv * 3); this.nrm = new Float32Array(this.nv * 3); this.vol = 1;
  this.env = 0; for (k = 0; k < e.posR.length; k += 3) this.env = Math.max(this.env, 2 * Math.abs(e.posR[k])); this.V = []; for (k = 0; k < n; k++) this.V.push([this.pos.subarray(k * b.nv * 3, (k + 1) * b.nv * 3), this.nrm.subarray(k * b.nv * 3, (k + 1) * b.nv * 3)]);
  this.F = Volier.rangs(n, this.env * (this.r.ecart || 1.5)); this.fixe(); this.pos0 = this.pos.slice(); }
/* place de chacun dans le groupe, en metres du paquet : [gauche, haut, devant]. La meme a l'arret et en vol */
Volier.rangs = function (n, d) { var O = [[0, 0, 0]], k, h = function (q) { var x = Math.sin(q * 78.233) * 43758.5453; return x - Math.floor(x); }; for (k = 1; k < n; k++) { var r = d * Math.sqrt(k) * (.92 + .16 * h(k)), a = k * 2.39996 + .5 * h(k + .3); O.push([Math.sin(a) * r, (h(k + .7) - .5) * d * .9, Math.cos(a) * r * 1.25]); } return O; };
/* chemin de vol : virages larges ; un trace ouvert s'aime aller et retour, avec un demi-tour ample */
Volier.chemin = function (pts, boucle, R) {
  var P = [], i, j, n; pts.forEach(function (p) { var q = P[P.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > .2) P.push([+p[0], +p[1]]); }); if (boucle && P.length > 3 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < .2) P.pop(); if (P.length < 2) return null; if (P.length < 3) boucle = false; n = P.length;
  if (!boucle) { var N = P.map(function (p, k) { var a = P[Math.max(0, k - 1)], b = P[Math.min(n - 1, k + 1)], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1; return [x / l, z / l]; }), A = [], B = [], bout = function (p, t, s) { for (var q = 1; q < 6; q++) { var a = q / 6 * Math.PI, u = Math.cos(a) * R, v = Math.sin(a) * R * 1.3; A.push([p[0] + t[1] * u * s + t[0] * v * s, p[1] - t[0] * u * s + t[1] * v * s]); } };
    for (i = 0; i < n; i++) A.push([P[i][0] + N[i][1] * R, P[i][1] - N[i][0] * R]); bout(P[n - 1], N[n - 1], 1); for (i = n - 1; i >= 0; i--) A.push([P[i][0] - N[i][1] * R, P[i][1] + N[i][0] * R]); bout(P[0], N[0], -1); P = A; }
  /* courbe passant par les points (Catmull-Rom centripete), puis pas egal */
  n = P.length; var O = []; for (i = 0; i < n; i++) { var p0 = P[(i + n - 1) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n], d1 = Math.sqrt(Math.hypot(p1[0] - p0[0], p1[1] - p0[1])) || .1, d2 = Math.sqrt(Math.hypot(p2[0] - p1[0], p2[1] - p1[1])) || .1, d3 = Math.sqrt(Math.hypot(p3[0] - p2[0], p3[1] - p2[1])) || .1, m = Math.max(4, Math.ceil(d2 * d2 / .25));
    for (j = 0; j < m; j++) { var t = j / m, q = [0, 0], c; for (c = 0; c < 2; c++) { var m1 = (p1[c] - p0[c]) / d1 - (p2[c] - p0[c]) / (d1 + d2) + (p2[c] - p1[c]) / d2, m2 = (p2[c] - p1[c]) / d2 - (p3[c] - p1[c]) / (d2 + d3) + (p3[c] - p2[c]) / d3; m1 *= d2; m2 *= d2; q[c] = (2 * p1[c] - 2 * p2[c] + m1 + m2) * t * t * t + (-3 * p1[c] + 3 * p2[c] - 2 * m1 - m2) * t * t + m1 * t + p1[c]; } O.push(q); } }
  var L = [0]; n = O.length; for (i = 0; i < n; i++) L.push(L[i] + Math.hypot(O[(i + 1) % n][0] - O[i][0], O[(i + 1) % n][1] - O[i][1])); var S = L[n], M2 = Math.max(24, Math.round(S / .1)), C = []; j = 0; for (i = 0; i < M2; i++) { var s = i * S / M2; while (L[j + 1] < s) j++; var w = (s - L[j]) / Math.max(1e-9, L[j + 1] - L[j]), a = O[j], b = O[(j + 1) % n]; C.push([mele(a[0], b[0], w), mele(a[1], b[1], w)]); }
  var X = lisse(C.map(function (p) { return p[0]; }), 6, 2), Z = lisse(C.map(function (p) { return p[1]; }), 6, 2); C = C.map(function (_, k) { return [X[k], Z[k]]; }); C.S = S; return C; };
Volier.prototype = {
  allure: function () { return this.r.v || 9; },
  genre: function (v) { return v < this.r.v * .75 ? 'plane' : v < this.r.v * 1.4 ? 'vole' : 'file'; },
  /* un oiseau : place P, cap et inclinaisons ; A : force du battement (0 : il plane), f : phase */
  un: function (k, P, cap, tan, rou, A, f) {
    var b = this.b, r = this.r, s = Math.sin(f), c = Math.cos(f), up = Math.max(0, c) * A, am = r.ample || .6, i; b.vide(); b.pos = this.V[k][0]; b.nrm = this.V[k][1];
    var a1 = mele(r.plat1 == null ? .07 : r.plat1, .10, A) + A * am * s, a2 = mele(-.07, -.05, A) + A * am * .55 * Math.sin(f - .75) - .42 * up, a3 = mele(-.05, 0, A) + A * am * .55 * Math.sin(f - 1.35) - .18 * up, tw = -.16 * A * c;
    for (i = 0; i < 2; i++) { var d = i ? '.D' : '.G', g = i ? -1 : 1; b.tourne('aile1' + d, tw, g * -.10 * up, g * (a1 + (r.pointe || 0) * 0)); b.tourne('aile2' + d, tw * .5, g * .12 * up, g * a2); b.tourne('aile3' + d, 0, g * (.34 * up + (1 - A) * (r.fleche || .1)), g * a3); }
    b.tourne('cou1', -tan * .4, 0, -rou * .35); b.tourne('tete', -tan * .4, 0, -rou * .35); b.tourne('queue1', .05 * A * s, 0, rou * .25); b.R0 = mm(ry(cap), mm(rx(-tan), rz(rou))); b.P0 = [b.piv[0] + P[0], b.piv[1] + P[1] - A * am * .075 * this.env * s, b.piv[2] + P[2]]; for (i = 0; i < b.os.length; i++) b.place(i); b.peau(); },
  fixe: function () { for (var k = 0; k < this.nb; k++) this.un(k, this.F[k], 0, 0, 0, 0, 0); },
  vie: function () { this.fixe(); },
  trace: function (C, v) {
    var n = C.length, S = C.S, ds = S / n, i, v0 = v || this.allure(), y = arguments[3] || 0, cap = new Float64Array(n + 1), kap = new Float64Array(n), Y = new Float64Array(n).fill(y), w = Math.max(2, Math.round(1.2 / ds)), T = new Float64Array(n + 1);
    for (i = 0; i < n; i++) { var a = C[(i + n - 1) % n], b = C[(i + 1) % n], c = Math.atan2(b[0] - a[0], b[1] - a[1]); cap[i] = i ? cap[i - 1] + angle(c - cap[i - 1]) : c; } cap[n] = cap[n - 1] + angle(cap[0] - cap[n - 1]); var tour = cap[n] - cap[0], ca = function (q) { var m = Math.floor(q / n); return cap[q - m * n] + m * tour; }; for (i = 0; i < n; i++) kap[i] = (ca(i + w) - ca(i - w)) / (2 * w * ds); kap = lisse(kap, Math.max(3, Math.round(2.5 / ds)), 2);
    /* il passe au-dessus de ce qui se dresse sur sa route */
    if (this.dessus) { var pas = Math.max(1, Math.round(1 / ds)), ma = 1 + .25 * this.env * this.ech, la = this.F.reduce(function (a, f) { return Math.max(a, Math.abs(f[0])); }, .5 * this.env) * this.ech, mo = 0, e = 0, D = new Float64Array(n); for (i = 0; i < n; i += pas) { var m = y, q; for (q = -1; q < 2; q++) { var h = this.dessus(C[i][0] + Math.cos(cap[i]) * q * la, C[i][1] - Math.sin(cap[i]) * q * la); if (h != null && h + ma > y) m = Math.max(m, h + ma); } mo = Math.max(mo, m - y); for (q = 0; q < pas && i + q < n; q++) D[i + q] = m; if (m > y + .01) e = 1; } if (e) { var W = Math.max(2, Math.round(Math.max(5, mo * 1.6) / ds)), M3 = new Float64Array(n), blo = Math.max(1, Math.round(.5 / ds)); for (i = 0; i < n; i++) { m = y; for (q = -W; q <= W; q += blo) m = Math.max(m, D[((i + q) % n + n) % n]); M3[i] = m; } Y = lisse(M3, Math.max(1, Math.floor((W - blo - pas) / 2)), 2); /* deux passes : jamais plus large que la marge prise */ } }
    for (i = 0; i < n; i++) T[i + 1] = T[i] + ds / v0; return this.ch = { C: C, n: n, S: S, ds: ds, cap: cap, tour: tour, kap: kap, T: T, duree: T[n], v0: v0, Y: Y }; },
  depart: Poisson.prototype.depart,
  ou: function (u) { var c = this.ch, n = c.n, q = Math.floor(u / n), r = u - q * n, i = Math.min(n - 1, Math.floor(r)), f = r - i, j = (i + 1) % n, a = c.C[i], b = c.C[j], w = Math.max(1, Math.round(1 / c.ds)); return { x: mele(a[0], b[0], f), z: mele(a[1], b[1], f), cap: mele(c.cap[i], c.cap[i + 1], f) + q * c.tour, y: mele(c.Y[i], c.Y[j], f), kap: mele(c.kap[i], c.kap[j], f), pe: (c.Y[(i + w) % n] - c.Y[((i - w) % n + n) % n]) / (2 * w * c.ds) }; },
  marche: function (t) {
    var c = this.ch, k = this.ech, r = this.r, T = ((t % c.duree) + c.duree) % c.duree, u = T * c.v0 / c.ds, L = this.ou(u), C = Math.cos(L.cap), S = Math.sin(L.cap), q, F = (r.bat || 3) / Math.sqrt(k) * mele(.85, 1.15, doux(c.v0 / r.v - .5)), ef = borne((c.v0 / r.v - 1) * .8, -.5, .6);
    for (q = 0; q < this.nb; q++) { var g = this.gr + q * 2.17, f = this.F[q], der = q ? .18 * this.env : 0, la = (f[0] + der * Math.sin(t * .37 + g)) * k, av = (f[2] + der * Math.sin(t * .29 + g * 1.7)) * k, ha = (f[1] + .12 * this.env * Math.sin(t * .43 + g * 1.3)) * k, o = q ? this.ou(u + av / c.ds) : L, X = o.x + Math.cos(o.cap) * la - L.x, Z = o.z - Math.sin(o.cap) * la - L.z;
      var A = doux((Math.sin(t * (r.cycle || .5) + g * 1.9) + Math.sin(t * (r.cycle || .5) * .43 + g) * .6) * 1.4 + .5 - (r.plane == null ? .3 : r.plane) * 1.9 + ef + Math.max(0, o.pe) * 4), tan = Math.atan(o.pe) * .9 + A * .05, rou = -borne(Math.atan(c.v0 * c.v0 * o.kap / G9), -.85, .85) + .05 * Math.sin(t * .61 + g);
      this.un(q, [(C * X - S * Z) / k, (o.y - L.y + ha) / k, (S * X + C * Z) / k], angle(o.cap - L.cap), tan, rou, mele(.02, 1, A), t * TAU * F * (1 + .04 * Math.sin(g * 5)) + g * 3); }
    return this.lieu = { x: L.x, z: L.z, cap: L.cap, dz: 0, y: L.y }; } };
var M = { Animal: Animal, Poisson: Poisson, Oiseau: Oiseau, Volier: Volier, ALLURES: ALLURES };
if (typeof module !== 'undefined' && module.exports) module.exports = M; else racine.BPO_amarche = M;
})(typeof window !== 'undefined' ? window : this);
