/* BPO - PERSONNAGES ANIMES : le noyau (27/12/2026).
   Squelette, marche, respiration, peau. Aucun acces a la page ni au GPU : le meme fichier tourne dans le
   navigateur et dans les bancs Node. La greffe dans la scene est dans bpo-humains-anim.js.

   REPERE DU PAQUET : metres, y en haut, le personnage regarde +z, son cote gauche est +x (os « .L »).
   LA MARCHE NE DEPEND QUE DU CHEMIN PARCOURU : un pied pose est cloue au sol, en coordonnees du monde ;
   c'est la jambe qui s'adapte (cinematique inverse exacte), jamais le pied qui glisse. */
(function (racine) {
'use strict';
var RAD = Math.PI / 180, TAU = Math.PI * 2;
function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
function doux(x) { x = borne(x, 0, 1); return x * x * (3 - 2 * x); }

/* ==================== squelette ==================== */
/* matrices 3x4 en ligne : [r00 r01 r02 tx  r10 r11 r12 ty  r20 r21 r22 tz] */
function mul34(A, a, B, b, O, o) {
  for (var r = 0; r < 3; r++) {
    var x = A[a + r * 4], y = A[a + r * 4 + 1], z = A[a + r * 4 + 2];
    O[o + r * 4] = x * B[b] + y * B[b + 4] + z * B[b + 8];
    O[o + r * 4 + 1] = x * B[b + 1] + y * B[b + 5] + z * B[b + 9];
    O[o + r * 4 + 2] = x * B[b + 2] + y * B[b + 6] + z * B[b + 10];
    O[o + r * 4 + 3] = x * B[b + 3] + y * B[b + 7] + z * B[b + 11] + A[a + r * 4 + 3];
  }
}
function inv34(A, a, O, o) {
  for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) O[o + r * 4 + c] = A[a + c * 4 + r];
  var tx = A[a + 3], ty = A[a + 7], tz = A[a + 11];
  for (r = 0; r < 3; r++) O[o + r * 4 + 3] = -(O[o + r * 4] * tx + O[o + r * 4 + 1] * ty + O[o + r * 4 + 2] * tz);
}
/* meme convention que _eulXYZ d'app.html : Rx.Ry.Rz */
function euler(x, y, z, O) {
  var cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
  O[0] = cy * cz; O[1] = -cy * sz; O[2] = sy;
  O[3] = cx * sz + sx * sy * cz; O[4] = cx * cz - sx * sy * sz; O[5] = -sx * cy;
  O[6] = sx * sz - cx * sy * cz; O[7] = sx * cz + cx * sy * sz; O[8] = cx * cy;
  return O;
}
function Squelette(rig) {
  var os = rig.os, n = os.length, i, k;
  this.n = n; this.i = {}; this.pa = new Int16Array(n);
  this.W = new Float64Array(n * 12); this.I = new Float64Array(n * 12); this.L = new Float64Array(n * 12);
  this.P = new Float64Array(n * 12); this.M = new Float32Array(n * 12);
  this.B = new Float64Array(n * 9); this.aB = new Uint8Array(n);      /* flexion de l'os, repere local */
  this.X = new Float64Array(n * 9); this.aX = new Uint8Array(n);      /* rotation ajoutee, repere du personnage */
  this.G = new Float64Array(12); this.G[0] = this.G[5] = this.G[10] = 1;   /* deplacement du bassin */
  this.t12 = new Float64Array(12); this.t9 = new Float64Array(9);
  for (i = 0; i < n; i++) { this.i[os[i].n] = i; this.pa[i] = os[i].p; for (k = 0; k < 12; k++) this.W[i * 12 + k] = os[i].m[k]; inv34(this.W, i * 12, this.I, i * 12); }
  for (i = 0; i < n; i++) { if (this.pa[i] < 0) for (k = 0; k < 12; k++) this.L[i * 12 + k] = this.W[i * 12 + k]; else mul34(this.I, this.pa[i] * 12, this.W, i * 12, this.L, i * 12); }
}
Squelette.prototype.vide = function () { this.aB.fill(0); this.aX.fill(0); this.G.fill(0); this.G[0] = this.G[5] = this.G[10] = 1; };
Squelette.prototype.plie = function (i, x, y, z) { euler(x, y, z, this.t9); this.B.set(this.t9, i * 9); this.aB[i] = 1; };
/* rotation dans le repere du personnage : roulis (z), lacet (y), tangage (x) ; tangage + = vers l'avant, lacet + = vers sa gauche */
Squelette.prototype.tourne = function (i, tang, lac, roul) { euler(tang, lac, roul, this.t9); this.X.set(this.t9, i * 9); this.aX[i] = 1; };
Squelette.prototype.os = function (i) {
  var P = this.P, o = i * 12, pa = this.pa[i], r, a, b, c;
  if (pa < 0) mul34(this.G, 0, this.L, o, P, o); else mul34(P, pa * 12, this.L, o, P, o);
  if (this.aB[i]) { var B = this.B, q = i * 9; for (r = 0; r < 3; r++) { a = P[o + r * 4]; b = P[o + r * 4 + 1]; c = P[o + r * 4 + 2];
    P[o + r * 4] = a * B[q] + b * B[q + 3] + c * B[q + 6]; P[o + r * 4 + 1] = a * B[q + 1] + b * B[q + 4] + c * B[q + 7]; P[o + r * 4 + 2] = a * B[q + 2] + b * B[q + 5] + c * B[q + 8]; } }
  if (this.aX[i]) { var X = this.X, s = i * 9; for (r = 0; r < 3; r++) { a = P[o + r]; b = P[o + 4 + r]; c = P[o + 8 + r];
    P[o + r] = X[s] * a + X[s + 1] * b + X[s + 2] * c; P[o + 4 + r] = X[s + 3] * a + X[s + 4] * b + X[s + 5] * c; P[o + 8 + r] = X[s + 6] * a + X[s + 7] * b + X[s + 8] * c; } }
};
Squelette.prototype.tout = function () { for (var i = 0; i < this.n; i++) this.os(i); };
Squelette.prototype.peau = function () { for (var i = 0; i < this.n; i++) mul34(this.P, i * 12, this.I, i * 12, this.t12, 0), this.M.set(this.t12, i * 12); };
/* pose donnee par angles {os:[x,y,z]} — celle des paquets et des articulations de l'utilisateur */
Squelette.prototype.pose = function (angles, sauf) { for (var k in angles) { var i = this.i[k]; if (i == null || (sauf && sauf[k])) continue; var a = angles[k]; this.plie(i, a[0] || 0, a[1] || 0, a[2] || 0); } };

/* ==================== jambe : cinematique inverse exacte ==================== */
function Jambe(sk, cote) {
  this.sk = sk; this.g = cote === 'L' ? 1 : -1;
  var I = sk.i; this.bas = I['pelvis.' + cote]; this.h1 = I['upperleg01.' + cote]; this.h2 = I['upperleg02.' + cote];
  this.k1 = I['lowerleg01.' + cote]; this.k2 = I['lowerleg02.' + cote]; this.pied = I['foot.' + cote];
  this.orteils = [1, 2, 3, 4, 5].map(function (d) { return I['toe' + d + '-1.' + cote]; });
  /* cheville vue du repere final de la cuisse, en fonction du genou : v(k) = v0 + rotation ; d2(k) = A + B cos k + C sin k */
  var t = this, d2 = function (k) { var v = t.v(k); return v[0] * v[0] + v[1] * v[1] + v[2] * v[2]; };
  var a = d2(0), b = d2(Math.PI), c = d2(Math.PI / 2); this.A = (a + b) / 2; this.Bc = (a - b) / 2; this.Cs = c - this.A;
  this.Rk = Math.hypot(this.Bc, this.Cs); this.k0 = Math.atan2(this.Cs, this.Bc);
  this.sy = sk.W[this.h1 * 12 + 5] < 0 ? -1 : 1;                 /* sens de l'axe long de la cuisse : signe de la torsion */
}
Jambe.prototype.v = function (k) { var L = this.sk.L, c = Math.cos(k), s = Math.sin(k), self = this;
  function ap(i, p) { var o = i * 12; return [L[o] * p[0] + L[o + 1] * p[1] + L[o + 2] * p[2] + L[o + 3], L[o + 4] * p[0] + L[o + 5] * p[1] + L[o + 6] * p[2] + L[o + 7], L[o + 8] * p[0] + L[o + 9] * p[1] + L[o + 10] * p[2] + L[o + 11]]; }
  var p = ap(self.k2, [L[self.pied * 12 + 3], L[self.pied * 12 + 7], L[self.pied * 12 + 11]]);
  p = [p[0], c * p[1] - s * p[2], s * p[1] + c * p[2]]; return ap(self.h2, ap(self.k1, p)); };
Jambe.prototype.portee = function (k) { return Math.sqrt(this.A + this.Rk * Math.cos(k - this.k0)); };
/* angles (hx, hz, kx) qui posent la cheville au point T (repere du personnage), torsion hy imposee. kmin : genou jamais bloque */
Jambe.prototype.resout = function (T, hy, kmin, R) {
  var sk = this.sk, o = this.bas * 12, P = sk.P, L = sk.L, h = this.h1 * 12, F = sk.t12; mul34(P, o, L, h, F, 0);
  var dx = T[0] - F[3], dy = T[1] - F[7], dz = T[2] - F[11], t = [F[0] * dx + F[4] * dy + F[8] * dz, F[1] * dx + F[5] * dy + F[9] * dz, F[2] * dx + F[6] * dy + F[10] * dz];
  /* cheville jamais a moins de 45 % de la jambe sous la hanche : au-dela la jambe claque (bord de bassin). Sans effet sur le plat */
  var lg = this.portee(0), q0 = .45 * lg, w0 = .10 * lg, sg = this.v(.2)[1] < 0 ? -1 : 1, h0 = sg * t[1]; if (h0 < q0 + w0) t[1] = sg * (h0 > q0 - w0 ? h0 + (q0 + w0 - h0) * (q0 + w0 - h0) / (4 * w0) : q0);
  var d = Math.hypot(t[0], t[1], t[2]), dm = this.portee(kmin); R.manque = Math.max(0, d - dm); if (d > dm) { t[0] *= dm / d; t[1] *= dm / d; t[2] *= dm / d; d = dm; }
  var k = this.k0 + Math.acos(borne((d * d - this.A) / this.Rk, -1, 1)), v = this.v(k), cy = Math.cos(hy), sy = Math.sin(hy);
  var E = cy * v[0], Fz = -cy * v[1], Gz = t[0] - sy * v[2], q = Math.hypot(E, Fz), m = Math.atan2(Fz, E), w = Math.acos(borne(Gz / q, -1, 1));
  var z1 = angle(m + w), z2 = angle(m - w), hz = Math.abs(z1) < Math.abs(z2) ? z1 : z2, cz = Math.cos(hz), sz = Math.sin(hz);
  var x0 = cz * v[0] - sz * v[1], uy = sz * v[0] + cz * v[1], uz = -sy * x0 + cy * v[2];
  R[0] = angle(Math.atan2(t[2], t[1]) - Math.atan2(uz, uy)); R[1] = hz; R[2] = k; return R;
};
function angle(a) { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; }
/* applique les angles, puis oriente le pied : tangage th (+ = pointe en l'air), cap de (+ = vers la gauche), orteils plies de pli */
Jambe.prototype.applique = function (q, hy, th, de, pli) {
  var sk = this.sk; sk.plie(this.h1, q[0], hy, q[1]); sk.plie(this.k1, q[2], 0, 0); sk.os(this.h1); sk.os(this.h2); sk.os(this.k1); sk.os(this.k2);
  sk.aB[this.pied] = 0; sk.aX[this.pied] = 0; sk.os(this.pied); this.oriente(this.pied, -th, de);
  for (var i = 0; i < 5; i++) if (this.orteils[i] != null) { var o = this.orteils[i]; sk.aB[o] = 0; sk.aX[o] = 0; sk.os(o); if (pli) this.oriente(o, -th - pli, de); }
};
/* rotation absolue de l'os = Ry(cap).Rx(tangage).repos ; on ecrit P directement et on retient X pour le calcul complet */
Jambe.prototype.oriente = function (i, tang, cap) {
  var sk = this.sk, P = sk.P, W = sk.W, o = i * 12, c = Math.cos(tang), s = Math.sin(tang), C = Math.cos(cap), S = Math.sin(cap), D = [C, S * s, S * c, 0, c, -s, -S, C * s, C * c], N = new Array(9), r, k;
  for (r = 0; r < 3; r++) for (k = 0; k < 3; k++) N[r * 3 + k] = D[r * 3] * W[o + k] + D[r * 3 + 1] * W[o + 4 + k] + D[r * 3 + 2] * W[o + 8 + k];
  for (r = 0; r < 3; r++) for (k = 0; k < 3; k++) sk.X[i * 9 + r * 3 + k] = N[r * 3] * P[o + k * 4] + N[r * 3 + 1] * P[o + k * 4 + 1] + N[r * 3 + 2] * P[o + k * 4 + 2];
  sk.aX[i] = 1; for (r = 0; r < 3; r++) for (k = 0; k < 3; k++) P[o + r * 4 + k] = N[r * 3 + k];
};

/* ==================== courbes ==================== */
function pchip(X, Y) { var n = X.length, d = [], m = [], i; for (i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2]; for (i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  return function (x) { x = borne(x, X[0], X[n - 1]); var i = 0; while (i < n - 2 && x > X[i + 1]) i++; var h = X[i + 1] - X[i], t = (x - X[i]) / h, a = t * t, b = a * t;
    return Y[i] * (2 * b - 3 * a + 1) + h * m[i] * (b - 2 * a + t) + Y[i + 1] * (3 * a - 2 * b) + h * m[i + 1] * (b - a); }; }
var DOIGT = [.30, 0];
var APPUI = 0.61, AVANT = .49;                                                 /* part du cycle ou le pied touche le sol */
/* tangage du pied dans le cycle (degres, + = pointe en l'air) : talon, a plat, deroule, envol */
var TANG = pchip([0, .045, .085, .30, .40, .50, .56, .61, .655, .71, .77, .825, .90, 1], [19, 7, 0, 0, -7, -23, -40, -57, -60, -48, -25, -5, 13, 19]);
/* envol : ce que le genou et la hanche ajoutent a la corde entre le depart et l'arrivee (marche humaine mesuree, degres) */
var GENOU = pchip([.61, .66, .71, .76, .83, .90, .955, 1], [38, 54, 62, 58, 38, 17, 7, 5]), HANCHE = pchip([.61, .66, .71, .77, .84, .92, 1], [-3, 4, 11, 18, 23, 24.5, 22]);
function bosse(f, u) { var p = APPUI + u * (1 - APPUI); return (f(p) - f(APPUI) * (1 - u) - f(1) * u) * RAD; }
function hermite(u, a, da, b, db) { var u2 = u * u, u3 = u2 * u; return a * (2 * u3 - 3 * u2 + 1) + da * (u3 - 2 * u2 + u) + b * (3 * u2 - 2 * u3) + db * (u3 - u2); }

/* ==================== trace au sol ==================== */
/* pts : [[x,z]...] en metres. boucle : on referme. Sinon aller sur une file, retour sur l'autre, demi-tour a chaque bout. Rend une boucle fermee. */
function chemin(pts, boucle, opt) {
  var P = [], i, j, k; pts.forEach(function (p) { var q = P[P.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > .05) P.push([+p[0], +p[1]]); });
  if (boucle && P.length > 2 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < .05) P.pop();
  if (P.length < 2) return null; if (P.length < 3) boucle = false;
  var pas = .02, ecart = opt && opt.ecart || .30, C = arrondit(P, boucle, .9, pas);
  if (!boucle) {                                                   /* aller, demi-tour, retour, demi-tour */
    var N = C.map(function (p, i) { var a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
    var A = C.map(function (p, i) { return [p[0] + N[i][1] * ecart, p[1] - N[i][0] * ecart]; }), R = C.map(function (p, i) { return [p[0] - N[i][1] * ecart, p[1] + N[i][0] * ecart]; }).reverse();
    var tour = function (c, n) { var o = [], m = Math.ceil(Math.PI * ecart / pas); for (var q = 1; q < m; q++) { var a = q / m * Math.PI, u = Math.cos(a) * ecart, v = Math.sin(a) * ecart; o.push([c[0] + n[1] * u + n[0] * v, c[1] - n[0] * u + n[1] * v]); } return o; };
    var f = C.length - 1; C = A.concat(tour(C[f], N[f]), R, tour(C[0], [-N[0][0], -N[0][1]]));
  }
  C = lisse(reech(C, pas), 5, 2); C = reech(C, pas); C.demi = boucle ? 0 : Math.PI * ecart; return C;
}
function arrondit(P, boucle, r, pas) { var n = P.length, O = [], i;
  for (i = 0; i < n; i++) { var p = P[i]; if (!boucle && (i === 0 || i === n - 1)) { O.push(p); continue; }
    var a = P[(i + n - 1) % n], b = P[(i + 1) % n], ux = a[0] - p[0], uz = a[1] - p[1], vx = b[0] - p[0], vz = b[1] - p[1], lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz); ux /= lu; uz /= lu; vx /= lv; vz /= lv;
    var c = borne(ux * vx + uz * vz, -1, 1), dem = Math.acos(c) / 2; if (dem > 1.54) { O.push(p); continue; }
    var d = Math.min(r / Math.tan(dem), lu * .48, lv * .48), m = 14;     /* conge : courbe de Bezier, tangente aux deux segments */
    for (var q = 0; q <= m; q++) { var t = q / m, k = 1 - t; O.push([p[0] + ux * d * k * k + vx * d * t * t, p[1] + uz * d * k * k + vz * d * t * t]); } }
  if (boucle) O.push(O[0].slice()); var S = [O[0]]; for (i = 1; i < O.length; i++) { var x = O[i][0] - O[i - 1][0], z = O[i][1] - O[i - 1][1], l = Math.hypot(x, z), h = Math.max(1, Math.round(l / pas)); for (var j = 1; j <= h; j++) S.push([O[i - 1][0] + x * j / h, O[i - 1][1] + z * j / h]); }
  if (boucle) S.pop(); return S; }
function reech(C, pas) { var n = C.length, L = [0], i; for (i = 0; i < n; i++) { var a = C[i], b = C[(i + 1) % n]; L.push(L[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  var S = L[n], m = Math.max(8, Math.round(S / pas)), O = [], j = 0; for (i = 0; i < m; i++) { var s = i * S / m; while (j < n - 1 && L[j + 1] < s) j++; var t = (s - L[j]) / Math.max(1e-9, L[j + 1] - L[j]), p = C[j], q = C[(j + 1) % n]; O.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } O.S = S; return O; }
function lisse(C, w, fois) { var n = C.length; while (fois--) { var O = []; for (var i = 0; i < n; i++) { var x = 0, z = 0; for (var k = -w; k <= w; k++) { var p = C[(i + k + n * 4) % n]; x += p[0]; z += p[1]; } O.push([x / (2 * w + 1), z / (2 * w + 1)]); } C = O; } return C; }
function lisse1(A, w, fois) { var n = A.length, B; while (fois--) { B = new Float64Array(n); var s = 0, k; for (k = -w; k <= w; k++) s += A[(k + n * 4) % n]; for (var i = 0; i < n; i++) { B[i] = s / (2 * w + 1); s += A[(i + w + 1) % n] - A[(i - w + n * 4) % n]; } A = B; } return A; }

/* ==================== un personnage ==================== */
/* e : {rig, posR, nrmR, skin} tel que le tient HM_CACHE ; base : pose de depart (hmAngles) ; opt : {echelle, flip, vieux, telephone, graine} */
function Perso(e, base, opt) {
  this.e = e; this.o = opt = opt || {}; this.base = base || {}; this.ech = opt.echelle || 1; this.fl = opt.flip ? -1 : 1; this.gr = opt.graine || 0;
  this.sk = new Squelette(e.rig); this.G = new Jambe(this.sk, 'L'); this.D = new Jambe(this.sk, 'R'); this.nv = e.posR.length / 3;
  this.pos = new Float32Array(this.nv * 3); this.nrm = new Float32Array(this.nv * 3); this.prepare(); this.mesures();
  var b = this.base, a = function (n) { return b[n] ? b[n][0] : 0; };
  this.assis = !!b['~corps'] || a('upperleg01.L') < -.8 && a('upperleg01.R') < -.8;      /* '~corps' : pose toute faite d'app.html (assis, allonge) */
  this.fixe();
}
/* influences compactees : on saute les poids nuls */
Perso.prototype.prepare = function () { var sk = this.e.skin, nv = this.nv, deb = new Uint32Array(nv + 1), os = [], w = [], v, k;
  for (v = 0; v < nv; v++) { var t = 0; for (k = 0; k < 4; k++) t += sk[v * 8 + 4 + k]; for (k = 0; k < 4; k++) if (sk[v * 8 + 4 + k]) { os.push(sk[v * 8 + k] * 12); w.push(sk[v * 8 + 4 + k] / t); } deb[v + 1] = os.length; }
  this.deb = deb; this.iO = new Uint16Array(os); this.iW = new Float32Array(w); };
/* semelle lue sur le maillage : talon, plante, pointe, par rapport a la cheville */
Perso.prototype.mesures = function () { var sk = this.sk, p = this.e.posR, s = this.e.skin, y0 = 1e9, i, t = this; for (i = 1; i < p.length; i += 3) if (p[i] < y0) y0 = p[i]; this.sol = y0;
  [this.G, this.D].forEach(function (J) { var c = J.pied * 12, ax = sk.W[c + 3], ay = sk.W[c + 7], az = sk.W[c + 11], zt = 0, zp = 0; for (i = 0; i < t.nv; i++) { if (p[i * 3 + 1] > y0 + .022 || p[i * 3] * J.g < 0) continue; var z = p[i * 3 + 2] - az; if (z < zt) zt = z; if (z > zp) zp = z; }
    J.ha = ay - y0; J.zt = zt + .012; J.zp = zp - .012; J.zb = borne(sk.W[J.orteils[0] * 12 + 11] - az - .005, zp * .5, zp * .8); J.ax = ax; J.az = az;
    J.hanche = [sk.W[J.h1 * 12 + 3], sk.W[J.h1 * 12 + 7], sk.W[J.h1 * 12 + 11]]; });
  this.piv = [0, this.G.hanche[1], this.G.hanche[2]]; this.haut = 0; for (i = 1; i < p.length; i += 3) if (p[i] > this.haut) this.haut = p[i]; this.haut -= y0; };
/* place le bassin : translation, puis rotation autour du milieu des hanches */
Perso.prototype.bassin = function (dx, dy, dz, tang, lac, roul) { var G = this.sk.G, R = euler(tang, lac, roul, this.sk.t9), p = this.piv, r; for (r = 0; r < 3; r++) { G[r * 4] = R[r * 3]; G[r * 4 + 1] = R[r * 3 + 1]; G[r * 4 + 2] = R[r * 3 + 2]; G[r * 4 + 3] = p[r] - (R[r * 3] * p[0] + R[r * 3 + 1] * p[1] + R[r * 3 + 2] * p[2]) + [dx, dy, dz][r]; } };

/* main au repos : le paquet porte des doigts ouverts et tendus */
/* la main garde le repos du paquet (doigts detendus) ; sans lui, une flexion moyenne */
Perso.prototype.doigts = function (s, k) { var I = this.sk.i, b = this.base; for (var d = 1; d < 6; d++) for (var h = 1; h < 4; h++) { var n = 'finger' + d + '-' + h + s, i = I[n], q = b[n]; if (i != null) { if (q) this.sk.plie(i, q[0] || 0, q[1] || 0, q[2] || 0); else if (d > 1) this.sk.plie(i, k * DOIGT[0] * (1 + .12 * (d - 2)), 0, k * DOIGT[1]); } } };
/* ---- jupe droite : le tissu passe autour des deux jambes, tendu entre elles. Les seuls poids de peau le cisaillent :
   il devient plus etroit que la cuisse, qui le traverse a chaque pas. Calcul dans le repere du bassin. ---- */
function jupeLit(e) {
  if (!e.grp || !e.idx || !e.rig) return null; var g = null, i, k, t, os = e.rig.os, I = {}, R = e.posR;
  for (i = 0; i < e.grp.length; i++) if (e.grp[i].role === 'bas') g = e.grp[i]; if (!g) return null;
  for (i = 0; i < os.length; i++) I[os[i].n] = i;
  var J = ['pelvis.L', 'upperleg01.L', 'lowerleg01.L', 'foot.L', 'upperleg01.R', 'lowerleg01.R', 'foot.R'].map(function (n) { return I[n]; }); if (J.some(function (n) { return n == null; })) return null;
  var A = J.map(function (n) { var m = os[n].m; return [m[3], m[7], m[11]]; }), yh = A[1][1], S = [], vu = {}, bas = 9, milieu = false;
  for (t = g.start; t < g.start + g.count; t++) { k = e.idx[t]; if (vu[k] == null) { vu[k] = S.length; S.push(k); bas = Math.min(bas, R[k * 3 + 1]); if (Math.abs(R[k * 3]) < .02 && R[k * 3 + 1] < yh - .2) milieu = true; } }
  if (!milieu || bas < A[2][1]) return null;                       /* du tissu entre les jambes, au-dessus du genou : une jupe */
  var T = new Uint16Array(g.count), n = S.length, C = new Uint16Array(n), cle = {}, F = new Float32Array(n * 5), c = [0, 0, 0, 0], sens = 0;
  for (t = 0; t < g.count; t++) T[t] = vu[e.idx[g.start + t]];
  for (i = 0; i < n; i++) { k = S[i] * 3; var q = Math.round(R[k] * 5e3) + ',' + Math.round(R[k + 1] * 5e3) + ',' + Math.round(R[k + 2] * 5e3); if (cle[q] == null) cle[q] = i; C[i] = cle[q]; }
  for (i = 0; i < n; i++) { k = S[i] * 3; var y = R[k + 1], l = 0, z0 = 9, z1 = -9; for (t = 0; t < n; t++) { var o = S[t] * 3; if (Math.abs(R[o + 1] - y) > .035) continue; l = Math.max(l, Math.abs(R[o])); z0 = Math.min(z0, R[o + 2]); z1 = Math.max(z1, R[o + 2]); }
    axes(A, y, c); F[i * 5] = Math.max(.05, l - c[0]); F[i * 5 + 1] = R[k + 2] > (z0 + z1) / 2 ? 1 : -1; F[i * 5 + 2] = doux((yh + .06 - y) / .10);
    F[i * 5 + 3] = enveloppe(R[k], c, F[i * 5], F[i * 5 + 1]); F[i * 5 + 4] = borne((R[k] - c[2]) / (c[0] - c[2] || 1), 0, 1); }
  for (t = 0; t < T.length; t += 3) { var a = S[T[t]] * 3, b = S[T[t + 1]] * 3, d = S[T[t + 2]] * 3, nn = croix(R, a, b, d); sens += nn[0] * e.nrmR[a] + nn[1] * e.nrmR[a + 1] + nn[2] * e.nrmR[a + 2]; }
  return { J: J, A: A, S: S, T: T, C: C, F: F, n: n, s: sens < 0 ? -1 : 1, N: new Float32Array(n * 3) };
}
function croix(P, a, b, d) { var x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[d] - P[a], v = P[d + 1] - P[a + 1], w = P[d + 2] - P[a + 2]; return [y * w - z * v, z * u - x * w, x * v - y * u]; }
/* centre des deux jambes a la hauteur y : [x gauche, z gauche, x droite, z droite] */
function axes(A, y, c) { for (var j = 0; j < 2; j++) { var h = A[1 + j * 3], g = A[2 + j * 3], p = A[3 + j * 3], u = borne((h[1] - y) / Math.max(.05, h[1] - g[1]), 0, 1), w = u < 1 ? 0 : borne((g[1] - y) / Math.max(.05, g[1] - p[1]), 0, 1);
  c[j * 2] = h[0] + (g[0] - h[0]) * u + (p[0] - g[0]) * w; c[j * 2 + 1] = h[2] + (g[2] - h[2]) * u + (p[2] - g[2]) * w; } }
/* bord avant (s = 1) ou arriere (s = -1) du ruban tendu autour des deux cercles, a l'abscisse x */
function enveloppe(x, c, r, s) { var a = c[2], b = c[3] * s, e = c[0], d = c[1] * s, dx = Math.max(.02, e - a), dz = d - b, l = Math.sqrt(dx * dx + dz * dz), nx = -dz / l * r, u;
  if (x <= a + nx) { u = x - a; return s * (b + Math.sqrt(Math.max(0, r * r - u * u))); }
  if (x >= e + nx) { u = x - e; return s * (d + Math.sqrt(Math.max(0, r * r - u * u))); }
  return s * (b + dx / l * r + (x - a - nx) * dz / dx); }
function epais(h, g) { var z = g[2] - h[2], y = Math.max(.05, h[1] - g[1]); return Math.sqrt(1 + z * z / (y * y)) - 1; }
/* lit(i) rend [tableau, decalage] de la matrice de peau de l'os i (lignes de 4) ; ecrit dans pos et nrm */
function jupe(e, lit, pos, nrm) {
  if (e._jupe === undefined) e._jupe = jupeLit(e); var K = e._jupe; if (!K) return;
  var R = e.posR, m = lit(K.J[0]), M = m[0], o = m[1], B = K.A.map(function (p, i) { if (i < 1) return p; var q = lit(K.J[i]), Q = q[0], f = q[1], x = Q[f] * p[0] + Q[f + 1] * p[1] + Q[f + 2] * p[2] + Q[f + 3] - M[o + 3], y = Q[f + 4] * p[0] + Q[f + 5] * p[1] + Q[f + 6] * p[2] + Q[f + 7] - M[o + 7], z = Q[f + 8] * p[0] + Q[f + 9] * p[1] + Q[f + 10] * p[2] + Q[f + 11] - M[o + 11];
    return [M[o] * x + M[o + 4] * y + M[o + 8] * z, M[o + 1] * x + M[o + 5] * y + M[o + 9] * z, M[o + 2] * x + M[o + 6] * y + M[o + 10] * z]; });
  /* assis : les deux cuisses partent ensemble vers l'avant, la jupe tourne avec elles autour des hanches (la marche n'est pas touchee) */
  var q0 = [B[1][1], (B[1][2] + B[4][2]) / 2], tm = (Math.atan2(B[2][2] - B[1][2], B[1][1] - B[2][1]) + Math.atan2(B[5][2] - B[4][2], B[4][1] - B[5][1])) / 2, tv = tm * doux((Math.abs(tm) - .35) / .4), co = Math.cos(tv), si = Math.sin(tv);
  if (tv) B = B.map(function (p, i) { if (i < 1) return p; var y = p[1] - q0[0], z = p[2] - q0[1]; return [p[0], q0[0] + y * co - z * si, q0[1] + y * si + z * co]; });
  var pli = 0, j; for (j = 1; j < 5; j += 3) pli = Math.max(pli, Math.atan2(Math.abs(B[j + 1][2] - B[j][2]), B[j][1] - B[j + 1][1])); var g = 1 - doux((pli - .75) / .4); if (g <= 0) return;   /* une seule jambe levee : la peau suffit */
  /* cuisse inclinee : sa coupe a l'horizontale s'allonge */
  var al = epais(B[1], B[2]), ar = epais(B[4], B[5]);
  var c = [0, 0, 0, 0], c0 = [0, 0, 0, 0], F = K.F, N = K.N, i, k, t;
  for (i = 0; i < K.n; i++) { var u = F[i * 5 + 2] * g; if (u <= 0) continue; k = K.S[i] * 3; var x = R[k], y = R[k + 1], z = R[k + 2], w = F[i * 5 + 4], s = F[i * 5 + 1]; axes(K.A, y, c0); axes(B, y, c);
    x += (c[0] - c0[0]) * w + (c[2] - c0[2]) * (1 - w); var d = enveloppe(x, c, F[i * 5], s) - F[i * 5 + 3]; z += d + s * (.007 + .14 * (al * w + ar * (1 - w)));
    if (tv) { var yy = y - q0[0], zz = z - q0[1]; y = q0[0] + yy * co + zz * si; z = q0[1] - yy * si + zz * co; }
    pos[k] += u * (M[o] * x + M[o + 1] * y + M[o + 2] * z + M[o + 3] - pos[k]); pos[k + 1] += u * (M[o + 4] * x + M[o + 5] * y + M[o + 6] * z + M[o + 7] - pos[k + 1]); pos[k + 2] += u * (M[o + 8] * x + M[o + 9] * y + M[o + 10] * z + M[o + 11] - pos[k + 2]); }
  N.fill(0); for (t = 0; t < K.T.length; t += 3) { var a = K.T[t], b = K.T[t + 1], e1 = K.T[t + 2], nn = croix(pos, K.S[a] * 3, K.S[b] * 3, K.S[e1] * 3); [K.C[a], K.C[b], K.C[e1]].forEach(function (v) { N[v * 3] += nn[0]; N[v * 3 + 1] += nn[1]; N[v * 3 + 2] += nn[2]; }); }
  for (i = 0; i < K.n; i++) { if (F[i * 5 + 2] <= 0) continue; k = K.S[i] * 3; t = K.C[i] * 3; var q = K.s / (Math.sqrt(N[t] * N[t] + N[t + 1] * N[t + 1] + N[t + 2] * N[t + 2]) || 1); nrm[k] = N[t] * q; nrm[k + 1] = N[t + 1] * q; nrm[k + 2] = N[t + 2] * q; }
}

/* ---- peau : positions et normales, dans le repere du paquet ---- */
Perso.prototype.peau = function () {
  this.sk.peau(); var M = this.sk.M, p = this.e.posR, q = this.e.nrmR, P = this.pos, N = this.nrm, deb = this.deb, O = this.iO, W = this.iW, nv = this.nv;
  for (var v = 0, i = 0; v < nv; v++, i += 3) {
    var a = deb[v], f = deb[v + 1], m0, m1, m2, m3, m4, m5, m6, m7, m8, m9, m10, m11, o = O[a], w = W[a];
    m0 = M[o] * w; m1 = M[o + 1] * w; m2 = M[o + 2] * w; m3 = M[o + 3] * w; m4 = M[o + 4] * w; m5 = M[o + 5] * w; m6 = M[o + 6] * w; m7 = M[o + 7] * w; m8 = M[o + 8] * w; m9 = M[o + 9] * w; m10 = M[o + 10] * w; m11 = M[o + 11] * w;
    for (a++; a < f; a++) { o = O[a]; w = W[a]; m0 += M[o] * w; m1 += M[o + 1] * w; m2 += M[o + 2] * w; m3 += M[o + 3] * w; m4 += M[o + 4] * w; m5 += M[o + 5] * w; m6 += M[o + 6] * w; m7 += M[o + 7] * w; m8 += M[o + 8] * w; m9 += M[o + 9] * w; m10 += M[o + 10] * w; m11 += M[o + 11] * w; }
    var x = p[i], y = p[i + 1], z = p[i + 2]; P[i] = m0 * x + m1 * y + m2 * z + m3; P[i + 1] = m4 * x + m5 * y + m6 * z + m7; P[i + 2] = m8 * x + m9 * y + m10 * z + m11;
    x = q[i]; y = q[i + 1]; z = q[i + 2]; var a1 = m0 * x + m1 * y + m2 * z, b1 = m4 * x + m5 * y + m6 * z, c1 = m8 * x + m9 * y + m10 * z, l = 1 / (Math.sqrt(a1 * a1 + b1 * b1 + c1 * c1) || 1); N[i] = a1 * l; N[i + 1] = b1 * l; N[i + 2] = c1 * l; }
  jupe(this.e, function (i) { return [M, i * 12]; }, P, N); };
/* pose toute faite : le corps entier bascule autour des hanches et descend a sa hauteur */
Perso.prototype.corps = function () { var c = this.base['~corps']; if (c) this.bassin(0, c[1], 0, c[0], 0, 0); };
/* pose du paquet, sans animation : temoin et point de depart */
Perso.prototype.fixe = function () { var sk = this.sk; sk.vide(); this.corps(); sk.pose(this.base); sk.tout(); var t = this;
  [this.G, this.D].forEach(function (J) { var c = J.pied * 12, P = sk.P; J.c0 = [P[c + 3], P[c + 7], P[c + 11]]; J.r0 = [P[c], P[c + 1], P[c + 2], P[c + 4], P[c + 5], P[c + 6], P[c + 8], P[c + 9], P[c + 10]]; });
  this.lieu = null; this.peau(); if (!this.pos0) this.pos0 = this.pos.slice(); };

/* ==================== sur place : respiration, regard, appuis ==================== */
function onde(t, g) { return Math.sin(t * .37 + g) * .5 + Math.sin(t * .83 + g * 2.3) * .3 + Math.sin(t * 1.61 + g * 4.1) * .2; }
/* regard : une cible tenue quelques secondes, puis un mouvement franc vers la suivante */
function regard(t, g) { var u = t / 3.4 + g * 1.7, i = Math.floor(u), f = u - i, h = function (k) { var s = Math.sin(k * 127.1 + g * 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; }, d = .45 + .4 * Math.abs(h(i + .5)); return h(i - 1) + (h(i) - h(i - 1)) * doux((f - d) / .22 + 0); }
Perso.prototype.vie = function (t) {
  var sk = this.sk, I = sk.i, g = this.gr, t2 = t * (1 + .06 * Math.sin(g * 9.1)), b = this.base, z = [0, 0, 0]; sk.vide(); this.corps(); sk.pose(b); this.lieu = null;
  var res = Math.sin(t2 * TAU * .235 + g), souf = res * .5 + .5, px = this.assis ? 0 : onde(t2 * .9, g) * .014, pz = this.assis ? 0 : onde(t2 * .7, g + 5) * .007, ro = px * 1.1;
  if (!this.assis) this.bassin(px, -.0035 - Math.abs(px) * .10, pz, 0, onde(t2 * .5, g + 2) * .02, -ro);
  var add = function (n, x, y, zz) { var i = I[n], a = b[n] || z; if (i != null) sk.plie(i, a[0] + x, a[1] + y, a[2] + zz); };
  add('spine03', -.006 * souf, 0, 0); add('spine02', -.010 * souf + onde(t2 * .6, g + 3) * .012, 0, 0); add('spine01', -.012 * souf, 0, 0);
  sk.tourne(I.spine04, 0, onde(t2 * .45, g + 1) * .03, ro * .6); sk.tourne(I['clavicle.L'], 0, 0, .018 * souf); sk.tourne(I['clavicle.R'], 0, 0, -.018 * souf);
  var ry = regard(t2, g), rx = regard(t2 * .83 + 7, g + 2); sk.tourne(I.neck02, 0, ry * .11, 0); sk.tourne(I.head, .02 * rx + .008 * souf, ry * .17, onde(t2 * .7, g + 8) * .025);
  for (var c = 0; c < 2; c++) { var s = c ? '.R' : '.L', u = c ? 1 : -1, ha = b['upperarm01' + s] || z, co = b['lowerarm01' + s] || z, act = doux((co[0] - .6) / .6);   /* bras plie = il parle avec */
    var par = act * doux(onde(t2 * .55, g + 11 + c) * 1.6 + .5), k = act * (this.o.telephone ? .15 : 1);
    add('upperarm01' + s, onde(t2 * .8, g + 4 + c) * .02 + k * par * .10 * Math.sin(t2 * 2.3 + c), 0, onde(t2 * .6, g + 6 + c) * .012 + u * .006 * souf); if (co[0] > 0 || act) add('lowerarm01' + s, onde(t2 * .9, g + 7 + c) * .03 + k * par * .22 * Math.sin(t2 * 3.1 + 1 + c), 0, 0); add('wrist' + s, k * par * .20 * Math.sin(t2 * 3.1 + 2.2 + c), 0, 0); }
  sk.tout();
  if (!this.assis) [this.G, this.D].forEach(function (J) { var n = J.g > 0 ? '.L' : '.R', a = b['upperleg01' + n] || z, R = J.resout(J.c0, a[1], .012, J.R || (J.R = [0, 0, 0])), i = J.pied * 12, P = sk.P, k, r, r0 = J.r0;
    sk.plie(J.h1, R[0], a[1], R[1]); sk.plie(J.k1, R[2], 0, 0); sk.os(J.h1); sk.os(J.h2); sk.os(J.k1); sk.os(J.k2); sk.aX[J.pied] = 0; sk.os(J.pied);
    var X = sk.X, q = J.pied * 9; for (r = 0; r < 3; r++) for (k = 0; k < 3; k++) X[q + r * 3 + k] = r0[r * 3] * P[i + k * 4] + r0[r * 3 + 1] * P[i + k * 4 + 1] + r0[r * 3 + 2] * P[i + k * 4 + 2]; sk.aX[J.pied] = 1; });
  sk.tout(); this.peau(); };

/* ==================== marche ==================== */
/* boucle : resultat de chemin(), en metres du monde. v : allure voulue (m/s) ou 0 = la sienne */
Perso.prototype.allure = function () { return 1.25 * Math.sqrt(this.haut * this.ech / 1.7) * (this.o.vieux ? .74 : 1); };
/* relief le long du chemin (28/12/2026) : sol(x, z, p) rend le sol ou l'on passe quand on vient de la hauteur p, y0 est la hauteur de depart, k0 le rang
   du depart. h : marches comprises, pour les pieds ; s : adouci, sous le bassin ; t : sa pente. Un mur ou un bord de bassin devient une rampe. */
function profil(C, ds, sol, y0, k0) { var n = C.length, h = new Float64Array(n), i, j, p = y0, a = 1e9, b = -1e9, pas = n > 12000 ? 3 : 1, w0 = C.demi ? Math.round(C.demi / ds) : 0, mi = (n - w0) >> 1;
  /* le retour d'un aller-retour reste a l'etage de l'aller : passe sous un escalier, on repasse dessous */
  var aller = function (j) { var m = 1e9, k = mi; for (var q = mi; q >= 0 && q > mi - 60; q--) { var x = C[q][0] - C[j][0], z = C[q][1] - C[j][1], d = x * x + z * z; if (d < m) { m = d; k = q; } } mi = k; return h[k] - .25; };
  for (i = 0; i < n; i++) { j = (k0 + i) % n; if (i % pas === 0) p = sol(C[j][0], C[j][1], w0 && j > (n - w0) >> 1 && j < n - w0 ? aller(j) : p); h[j] = p; if (p < a) a = p; if (p > b) b = p; } if (b - a < .004) return { plat: a };
  /* un bord : le trace qui deborde de moins de 1,6 m reste a son etage ; sinon on descend du cote bas, jamais a travers le sol que l'on quitte */
  var v = function (i) { return ((i % n) + n) % n; }, S = [], g = Math.round(1.6 / ds); for (i = 0; i < n; i++) if (h[v(i + 1)] - h[i] < -.5) for (j = 2; j < g && j < n >> 1; j++) if (Math.abs(h[v(i + j)] - h[i]) < .3 && h[v(i + j)] - h[v(i + j - 1)] > .3) { for (var q = 1; q < j; q++) h[v(i + q)] = h[i] + (h[v(i + j)] - h[i]) * q / j; break; }
  for (i = 0; i < n; i++) { var d = h[v(i + 1)] - h[i]; if (Math.abs(d) > .5) S.push([d < 0 ? i : i + 1, d < 0 ? 1 : -1, Math.abs(d), Math.max(h[i], h[v(i + 1)])]); }
  S.forEach(function (e) { var w = Math.min(n >> 2, Math.ceil(e[2] * 2.3 / ds)); for (var m = 1; m < w; m++) { var k = v(e[0] + e[1] * m); h[k] = Math.max(h[k], e[3] - e[2] * doux(m / w)); } });
  var s = lisse1(h, Math.max(2, Math.round(.28 / ds)), 2), t = new Float64Array(n), m = Math.max(1, Math.round(.2 / ds)); for (i = 0; i < n; i++) t[i] = borne((s[(i + m) % n] - s[(i - m + n * 4) % n]) / (2 * m * ds), -1.2, 1.2); return { h: h, s: s, t: t }; }
Perso.prototype.trace = function (C, v, sol, y0, k0) {
  var n = C.length, S = C.S, ds = S / n, H = this.haut * this.ech, v0 = v || this.allure(), i, t = this;
  var L0 = .39 * H * Math.pow(v0 / (1.25 * Math.sqrt(H / 1.7)), .45) * (this.o.vieux ? .93 : 1);
  var cap = new Float64Array(n + 1), kap = new Float64Array(n), Ls = new Float64Array(n), V = new Float64Array(n);
  for (i = 0; i < n; i++) { var a = C[(i + n - 1) % n], b = C[(i + 1) % n], h = Math.atan2(b[0] - a[0], b[1] - a[1]); cap[i] = i ? cap[i - 1] + angle(h - cap[i - 1]) : h; } cap[n] = cap[n - 1] + angle(cap[0] - cap[n - 1]);
  for (i = 0; i < n; i++) kap[i] = Math.abs(angle(cap[(i + 4) % n] - cap[(i + n - 4) % n])) / (8 * ds);
  for (i = 0; i < n; i++) Ls[i] = Math.min(L0, Math.max(.20 * H * .7, .62 / Math.max(1e-6, kap[i])));      /* au plus 35 degres par pas */
  var Z = sol ? profil(C, ds, sol, y0 || 0, k0 || 0) : { plat: y0 || 0 }; if (Z.h) for (i = 0; i < n; i++) Ls[i] = Math.max(.15 * H, Ls[i] / (1 + 3.8 * Z.t[i] * Z.t[i]));      /* pente, escalier : pas plus courts */
  var w = Math.max(3, Math.round(.22 / ds)); Ls = lisse1(mini(Ls, Math.round(.10 / ds)), w, 2);
  for (i = 0; i < n; i++) V[i] = Math.min(v0, v0 * Math.pow(Ls[i] / L0, .80));
  /* phase entiere sur la boucle : le dernier pas retombe exactement sur le premier */
  var ph = new Float64Array(n + 1), T = new Float64Array(n + 1), k; for (i = 0; i < n; i++) ph[i + 1] = ph[i] + ds / (2 * (Ls[i] + Ls[(i + 1) % n]) / 2); var tot = Math.max(1, Math.round(ph[n])), f = tot / ph[n];
  for (i = 0; i <= n; i++) ph[i] *= f; for (i = 0; i < n; i++) { Ls[i] /= f; T[i + 1] = T[i] + ds / V[i]; }
  this.ch = { C: C, n: n, S: S, ds: ds, cap: cap, tour: cap[n] - cap[0], L: Ls, L0: L0, V: V, ph: ph, T: T, tot: tot, duree: T[n], v0: v0, pas: new Map(), y: Z.plat || 0, H: Z.h, Hs: Z.s, Ht: Z.t, sol: sol };
  if (!this.hy || this.hy.L0 !== L0) this.hauteurs(L0); if (Z.h) this.enveloppe(); return this.ch; };
function mini(A, w) { var n = A.length, B = new Float64Array(n); for (var i = 0; i < n; i++) { var m = 1e9; for (var k = -w; k <= w; k++) m = Math.min(m, A[(i + k + n * 4) % n]); B[i] = m; } return B; }
function cherche(T, x) { var a = 0, b = T.length - 1; while (b - a > 1) { var m = (a + b) >> 1; if (T[m] <= x) a = m; else b = m; } return a + (x - T[a]) / Math.max(1e-12, T[a + 1] - T[a]); }
/* point du chemin a l'abscisse u (en indices, hors bornes accepte) */
Perso.prototype.ou = function (u) { var c = this.ch, n = c.n, q = Math.floor(u / n), r = u - q * n, i = Math.floor(r), f = r - i, a = c.C[i % n], b = c.C[(i + 1) % n]; return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, cap: c.cap[i] + (c.cap[i + 1] - c.cap[i]) * f + q * c.tour, L: c.L[i] + (c.L[(i + 1) % n] - c.L[i]) * f, y: c.H ? c.Hs[i] + (c.Hs[(i + 1) % n] - c.Hs[i]) * f : c.y, t: c.H ? c.Ht[i] : 0 }; };
Perso.prototype.deph = function (p) { var c = this.ch, q = Math.floor(p / c.tot), r = p - q * c.tot; return cherche(c.ph, r) + q * c.n; };
/* mouvement du bassin selon la phase ; r = longueur du pas / pas normal */
Perso.prototype.tangue = function (p, r, t) { var a = TAU * p, f = Math.min(1.15, r); return { x: .021 * Math.sin(a - TAU * .06) * (1.25 - .35 * f), y: -.016 * f * f * Math.cos(2 * a - TAU * .12), lac: -.085 * f * Math.cos(a - .10), roul: .060 * f * Math.sin(a + TAU * .10), tang: .035 + (t ? borne(t * .28, -.07, .15) : 0) }; };
/* hauteur du bassin : la plus haute que les jambes permettent, genou jamais bloque, pour plusieurs longueurs de pas */
Perso.prototype.hauteurs = function (L0) { var t = this, Y = [], R = []; this.hy = { L0: L0 };
  for (var r = .2; r <= 1.21; r += .2) { var y0 = 1; for (var q = 0; q < 50; q++) { var p = q / 50, m = this.tangue(p, r); [this.G, this.D].forEach(function (J) { var pj = p - (J.g > 0 ? 0 : .5); pj -= Math.floor(pj); if (pj > APPUI) return;
      var A = t.cheville(J, pj, r), h = J.hanche, x = J.g * t.demi() - m.x - h[0], z = A[2] + (AVANT - 2 * pj) * r * L0 / t.ech + h[0] * Math.sin(m.lac), d = J.portee(pj < .05 || pj > .3 && pj < .45 ? .10 : .13);
      var lim = A[1] + t.sol + Math.sqrt(Math.max(.01, d * d - x * x - z * z)) - h[1] - h[0] * Math.sin(m.roul) - m.y; if (lim < y0) y0 = lim; }); } R.push(r); Y.push(y0); }
  this.hy.f = pchip(R, Y); };
Perso.prototype.demi = function () { return .048 * this.haut / 1.7 + (this.o.large || 0); };               /* demi-ecart des chevilles */
/* cheville par rapport au pied pose a plat (origine : sous la cheville), selon la phase d'appui */
Perso.prototype.cheville = function (J, p, r) { var f = borne(r, .25, 1.1), th = TANG(p) * f * RAD, a = -th, c = Math.cos(a), s = Math.sin(a), y = J.ha, zp = th >= 0 ? J.zt : J.zb, py = y, pz = -zp, h = c * py - s * pz, z = zp + s * py + c * pz, pli = 0;
  if (th < 0) { pli = Math.min(-th, 40 * RAD); var reste = -th - pli; h += Math.sin(reste) * (J.zp - J.zb) + .009 * doux(-th / .8); }
  return [0, h, z, th, pli]; };
/* pied numero k : pose a l'abscisse de son attaque + un demi-pas ; pair = gauche du paquet */
Perso.prototype.pose1 = function (k) { var c = this.ch, m = 2 * c.tot, kk = ((k % m) + m) % m, e = c.pas.get(kk); if (e) return e; if (c.pas.size > 400) c.pas.clear();
  var J = kk % 2 ? this.D : this.G, u = this.deph(kk / 2), L = this.ou(u).L, q = this.ou(u + AVANT * L / c.ds), g = J.g * this.fl, w = this.demi() * this.ech, cap = q.cap + g * .10; e = { J: J, L: L, r: L / c.L0, x: q.x + Math.cos(q.cap) * w * g, z: q.z - Math.sin(q.cap) * w * g, cap: cap, y: c.y, al: 0 }; if (c.H) this.auSol(e, u + AVANT * L / c.ds); c.pas.set(kk, e); return e; };
/* hauteur du chemin a l'abscisse u, marches comprises */
Perso.prototype.haut1 = function (u) { var c = this.ch, n = c.n, i = Math.floor(u), f = u - i, a = c.H[((i % n) + n) % n], b = c.H[(((i + 1) % n) + n) % n]; return Math.abs(b - a) > .05 ? (f < .5 ? a : b) : a + (b - a) * f; };
/* le pied se pose sur le vrai sol, incline comme lui ; au bord d'une marche il avance ou recule, 24 cm au plus, pour porter en entier */
Perso.prototype.auSol = function (e, u) { var c = this.ch, J = e.J, k = this.ech, s = Math.sin(e.cap), o = Math.cos(e.cap), h0 = this.haut1(u), a = J.zt * k, b = J.zp * k, B = null, m = 1e9;
  var g = function (d) { var y = c.sol(e.x + s * d, e.z + o * d, h0); return Math.abs(y - h0) < .3 ? y : h0; };
  if (Math.abs(c.sol(e.x, e.z, h0) - h0) > .3 || Math.abs(c.Ht[((Math.floor(u) % c.n) + c.n) % c.n]) > .95) { e.y = h0; e.al = 0; return; }      /* rampe qui remplace un mur : pas de vrai sol dessous */
  /* une contremarche dans la pointe ou le talon coute cher, un bout de pied dans le vide presque rien : on monte sur la pointe, on descend sur le talon */
  for (var i = 0; i < 25; i++) { var d = (i & 1 ? 1 : -1) * Math.ceil(i / 2) * .02, y = g(d), t = g(d + a - .03), p = g(d + b + .03), l = (p - t) / (b - a + .06), x = Math.abs(y - t + l * (a - .03)), bon = x < .02 && Math.abs(l) < .9, q = bon ? Math.abs(d) : .05 + Math.max(0, p - y - .02) * 9 + Math.max(0, t - y - .02) * 9 + Math.max(0, y - p) * .3 + Math.max(0, y - t) * .3 + Math.abs(d); if (q < m) { m = q; B = [d, y, bon ? Math.atan(l) : 0]; } if (bon) break; }
  e.x += s * B[0]; e.z += o * B[0]; e.y = B[1]; e.al = B[2]; };
/* bassin sur un relief : le plus haut que les deux jambes permettent, pied par pied, puis adouci ; toujours sous la limite */
Perso.prototype.limite = function (p) { var c = this.ch, u = this.deph(p), q = this.ou(u), r = q.L / c.L0, m = this.tangue(p, r, q.t), R = { x: q.x, z: q.z, cap: q.cap, gy: q.y }, y0 = 1, t = this, G = this.sk.G; this.bassin(m.x, 0, 0, m.tang, m.lac, m.roul);
  [this.G, this.D].forEach(function (J, j) { var a = p - j * .5, n = Math.floor(a), pj = a - n; if (pj > APPUI) return; var F = t.pose1(2 * n + j), A = t.cible(J, F, pj, R), h = J.hanche, x = A.T[0] - (G[0] * h[0] + G[1] * h[1] + G[2] * h[2] + G[3]), y = G[4] * h[0] + G[5] * h[1] + G[6] * h[2] + G[7], z = A.T[2] - (G[8] * h[0] + G[9] * h[1] + G[10] * h[2] + G[11]), d = J.portee(pj < .05 ? .22 : pj > .3 && pj < .45 ? .10 : .13);
    y0 = Math.min(y0, A.T[1] + Math.sqrt(Math.max(.01, d * d - x * x - z * z)) - y); }); return Math.max(y0 - m.y, this.hy.f(Math.min(1, r)) - .30); };
var NE = 16;
Perso.prototype.enveloppe = function () { var c = this.ch, n = c.tot * NE, L = new Float64Array(n); for (var i = 0; i < n; i++) L[i] = this.limite(i / NE); c.Y = lisse1(mini(L, NE / 4), NE / 8, 2); };
Perso.prototype.bassinY = function (p) { var Y = this.ch.Y, n = Y.length, x = p * NE, i = Math.floor(x), f = x - i, g = function (k) { return Y[(((i + k) % n) + n) % n]; }, a = g(-1), b = g(0), c = g(1), d = g(2); return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); };
/* etat du bassin a la phase p, et passage du monde au repere du paquet */
Perso.prototype.repere = function (p) { var u = this.deph(p), q = this.ou(u), r = q.L / this.ch.L0, m = this.tangue(p, r, q.t); return { x: q.x, z: q.z, cap: q.cap, r: r, m: m, gy: q.y, y: (this.ch.Y ? this.bassinY(p) : this.hy.f(r)) + m.y }; };
Perso.prototype.posee = function (R) { this.bassin(R.m.x, R.y, 0, R.m.tang, R.m.lac, R.m.roul); var sk = this.sk; sk.os(0); sk.os(this.G.bas); sk.os(this.D.bas); };
/* angles de la jambe J, pied k, a la phase p (appui) ; le bassin doit etre pose */
/* cheville voulue, dans le repere du personnage : le pied tourne avec le sol qui le porte */
Perso.prototype.cible = function (J, F, pj, R) { var A = this.cheville(J, pj, F.r); if (F.al) { var ca = Math.cos(F.al), sa = Math.sin(F.al), h = A[1], v = A[2]; A[1] = h * ca + v * sa; A[2] = v * ca - h * sa; A[3] += F.al; } var c = Math.cos(F.cap), s = Math.sin(F.cap), X = F.x + s * A[2] * this.ech - R.x, Z = F.z + c * A[2] * this.ech - R.z, C = Math.cos(R.cap), S = Math.sin(R.cap);
  A.T = [(C * X - S * Z) / this.ech * this.fl, A[1] + this.sol + (F.y - R.gy) / this.ech, (S * X + C * Z) / this.ech + this.piv[2]]; return A; };
Perso.prototype.appui = function (J, F, pj, R, out) { var A = this.cible(J, F, pj, R), T = A.T, de = angle(F.cap - R.cap) * this.fl, hy = J.sy * (de - R.m.lac) * .75; J.resout(T, hy, .05, out); out.hy = hy; out.th = A[3]; out.de = de; out.pli = A[4]; return out; };
function neuf() { return [0, 0, 0]; }
/* extremites d'un envol : angles et vitesses au depart et a l'arrivee, calcules une fois par pas */
Perso.prototype.envol = function (k) { var F = this.pose1(k); if (F.env) return F.env; var N = this.pose1(k + 2), J = F.J, t = this, h = .012, un = 1 - APPUI, ph = k / 2, val = function (F, pj, p) { var R = t.repere(p); t.posee(R); var o = t.appui(J, F, pj, R, neuf()); return [o[0], o[1], o[2], o.hy, o.de]; };
  var a = val(F, APPUI, ph + APPUI), a1 = val(F, APPUI - h, ph + APPUI - h), b = val(N, 0, ph + 1), b1 = val(N, h, ph + 1 + h), E = { a: a, b: b, da: [], db: [], f: Math.min(1.08, (F.r + N.r) / 2) }; if (this.ch.H) { this.bosses(E, F, N, k); } var lib = this.ch.H ? Math.min(1, Math.abs(N.y - F.y) * 8) : 0; for (var i = 0; i < 5; i++) { { var va = (a[i] - a1[i]) / h * un, fr = Math.min(1, F.r); var vb = i === 0 ? borne(va, -2.4, -1.35 * fr) : i === 2 ? borne(va, 1.1 * fr, 2.6) : va; E.da.push(vb + (borne(va, -9, 9) - vb) * lib); } E.db.push((b1[i] - b[i]) / h * un); }
  b[4] = a[4] + angle(b[4] - a[4]); var e = .004; [[2, GENOU, 1], [0, HANCHE, -1]].forEach(function (q) { E.da[q[0]] -= q[2] * E.f * bosse(q[1], e) / e; E.db[q[0]] -= q[2] * E.f * -bosse(q[1], 1 - e) / e; });
  E.db[2] = borne(E.db[2], -1.2 - 5 * lib, 1.2 + 5 * lib); E.db[0] = borne(E.db[0], -1 - 5 * lib, 1 + 5 * lib); E.da[3] = E.db[3] = E.da[4] = E.db[4] = 0; F.env = E; return E; };
/* relief sous l'envol : hauteur dont la semelle a besoin au-dessus de la droite entre les deux appuis, pointe et talon compris */
Perso.prototype.bosses = function (E, F, N, k) { var c = this.ch, u0 = this.deph(k / 2) + AVANT * F.L / c.ds, u1 = this.deph(k / 2 + 1) + AVANT * N.L / c.ds, z = [F.J.zt, 0, F.J.zp], m = 0, i, q; E.L2 = (N.x - F.x) * (N.x - F.x) + (N.z - F.z) * (N.z - F.z);
  for (i = 1; i < 16; i++) { var f = i / 16, l = F.y + (N.y - F.y) * f; for (q = 0; q < 3; q++) { var g = f + z[q] * this.ech / c.ds / (u1 - u0); if (g > 0 && g < 1) m = Math.max(m, this.haut1(u0 + (u1 - u0) * g) - l - z[q] * this.ech * Math.tan(F.al + (N.al - F.al) * f)); } } E.bo = Math.min(m, .28); };
/* marche d'escalier : la cheville a sa trajectoire ; elle monte d'abord et avance ensuite, ou avance d'abord et descend ensuite */
Perso.prototype.arc = function (J, F, N, E, R, v) { var k = this.ech, a = this.cheville(J, APPUI, F.r), b = this.cheville(J, 1, N.r), d = N.y - F.y, v1 = borne(d > .05 ? (v - .12) / .88 : d < -.05 ? v / .88 : v, 0, 1), S = v1 * v1 * v1 * (10 + v1 * (6 * v1 - 15)), za = a[2] * k, zb = b[2] * k, ha = F.y + a[1] * k, hb = N.y + b[1] * k;
  var X0 = F.x + Math.sin(F.cap) * za, Z0 = F.z + Math.cos(F.cap) * za, X1 = N.x + Math.sin(N.cap) * zb, Z1 = N.z + Math.cos(N.cap) * zb, u = d > 0 ? doux(v / .56) : doux((v - .38) / .62), w = Math.sin(Math.PI * v), y = ha + (hb - ha) * u + (.08 + .5 * Math.max(0, E.bo - Math.abs(d) * .5)) * w * w;
  var X = X0 + (X1 - X0) * S - R.x, Z = Z0 + (Z1 - Z0) * S - R.z, C = Math.cos(R.cap), s = Math.sin(R.cap); return [(C * X - s * Z) / k * this.fl, (y - R.gy) / k + this.sol, (s * X + C * Z) / k + this.piv[2]]; };
/* hauteur du sol sous la cheville en envol, repere du paquet, et son inclinaison */
Perso.prototype.sousEnvol = function (J, F, N, E, R, v) { var P = this.sk.P, i = J.pied * 12, x = P[i + 3] * this.fl * this.ech, z = (P[i + 11] - this.piv[2]) * this.ech, c = Math.cos(R.cap), s = Math.sin(R.cap), X = R.x + c * x + s * z, Z = R.z - s * x + c * z, f = E.L2 > 1e-4 ? borne(((X - F.x) * (N.x - F.x) + (Z - F.z) * (N.z - F.z)) / E.L2, 0, 1) : v;
  return [(F.y + (N.y - F.y) * f + E.bo * Math.sin(Math.PI * f) - R.gy) / this.ech, F.al + (N.al - F.al) * doux(v)]; };
/* t en secondes ; dec : decalage de depart, en secondes. Remplit pos/nrm (repere du paquet) et lieu (monde). */
Perso.prototype.marche = function (t, sansPeau) {
  var c = this.ch, T = ((t % c.duree) + c.duree) % c.duree, u = cherche(c.T, T), i0 = Math.floor(u), p = c.ph[i0] + (c.ph[i0 + 1] - c.ph[i0]) * (u - i0), sk = this.sk, I = sk.i, self = this, b = this.base, z = [0, 0, 0], art = this.o.art || {};
  var env = {}; [this.G, this.D].forEach(function (J, j) { var q = p - j * .5, n = Math.floor(q), pj = q - n, k = 2 * n + j; if (pj >= APPUI) env[j] = self.envol(k); });
  sk.vide(); var R = this.repere(p), r = Math.min(1.1, R.r), a = TAU * p, m = R.m; this.R = R;
  /* haut du corps : epaules a contretemps du bassin, tete tenue dans la direction ou l'on va */
  var tl = .055 * r * Math.cos(a - .15), dl = (tl - m.lac) / 4, dr = -m.roul * .85 / 3; for (var s1 = 0; s1 < 4; s1++) { var ns = ['spine04', 'spine03', 'spine02', 'spine01'][s1]; sk.tourne(I[ns], s1 === 0 ? -m.tang * .5 : s1 === 2 ? .035 + .012 * Math.cos(2 * a - 1) : 0, dl, s1 < 3 ? dr : 0); }
  var av = this.ou(u + .9 * Math.max(.5, r) / c.ds), vire = borne(angle(av.cap - R.cap) * this.fl, -.6, .6), pr = regard(t * .7, this.gr) * .06; ['neck01', 'neck03', 'head'].forEach(function (n, i) { sk.tourne(I[n], [-.008, -.012, -.02][i], ((vire * .75 + pr) - tl) * [.25, .25, .5][i], 0); });
  for (var n in art) if (!/leg|foot|toe|arm|wrist/.test(n) && art[n]) sk.plie(I[n], (art[n][0] || 0) * RAD, (art[n][1] || 0) * RAD, (art[n][2] || 0) * RAD);
  for (var j = 0; j < 2; j++) { var s = j ? '.R' : '.L', ba = b['upperarm01' + s] || z, bc = b['lowerarm01' + s] || z, aa = art['upperarm01' + s] || z, ac = art['lowerarm01' + s] || z, w = Math.cos(a - (j ? 0 : Math.PI) - .22), oc = this.o.telephone && bc[0] > .8, bz = borne(Math.abs(ba[2]), .60, .72) * (j ? 1 : -1);
    if (oc) { sk.plie(I['upperarm01' + s], ba[0] + .03 * w, ba[1], ba[2]); sk.plie(I['lowerarm01' + s], bc[0], bc[1], bc[2]); if (b['wrist' + s]) sk.plie(I['wrist' + s], b['wrist' + s][0], b['wrist' + s][1], b['wrist' + s][2]); }
    else { sk.plie(I['upperarm01' + s], -.05 + .33 * r * w + aa[0] * RAD, aa[1] * RAD, (aa[2] ? ba[2] : bz)); sk.plie(I['lowerarm01' + s], -.36 + .20 * r * Math.cos(a - (j ? 0 : Math.PI) - .42) + ac[0] * RAD, 0, 0); sk.plie(I['wrist' + s], .06 * r * Math.sin(a - (j ? 0 : Math.PI) - .3), b['wrist' + s] ? b['wrist' + s][1] || 0 : 0, 0); this.doigts(s, 1); } }
  this.posee(R); this.etat = [];
  [this.G, this.D].forEach(function (J, j) { var q = p - j * .5, n = Math.floor(q), pj = q - n, k = 2 * n + j, F = self.pose1(k), o;
    if (pj < APPUI) { o = self.appui(J, F, pj, R, neuf()); o.sol = 1; }
    else { var E = env[j], v = (pj - APPUI) / (1 - APPUI), H = function (i) { return hermite(v, E.a[i], E.da[i], E.b[i], E.db[i]); }, N = self.pose1(k + 2); o = [H(0) - E.f * bosse(HANCHE, v), H(1), Math.max(.03, H(2) + E.f * bosse(GENOU, v))]; o.hy = H(3); o.manque = 0;
      /* le cap du pied suit le monde, pas le bassin : il tourne pendant l'envol */
      o.de = angle(F.cap + angle(N.cap - F.cap) * doux(v * 1.15) - R.cap) * self.fl; o.th = TANG(pj) * borne(F.r + (N.r - F.r) * v, .25, 1.1) * RAD; o.al = 0; if (c.H) { o.al = F.al + (N.al - F.al) * doux(v); o.th += o.al; o.F = F; o.N = N; o.E = E; if (E.bo > .05) { o.arc = 1; o.th = (TANG(APPUI) * borne(F.r, .25, 1.1) * (1 - doux(v / .34)) + TANG(1) * borne(N.r, .25, 1.1) * doux((v - .62) / .38)) * RAD + o.al; J.resout(self.arc(J, F, N, E, R, v), o.hy, .03, o); } } o.pli = v < .6 ? Math.max(0, Math.min(o.al - o.th, 40 * RAD)) * (1 - doux((v - .06) / .5)) : 0; }
    o.pj = pj; J.applique(o, o.hy, o.th, o.de, o.pli); if (!o.sol && !o.arc) self.garde(J, o, (pj - APPUI) / (1 - APPUI), R); self.etat[j] = o; });
  sk.tout(); if (!sansPeau) this.peau(); this.lieu = { x: R.x, z: R.z, cap: R.cap, dz: -this.piv[2] * this.ech, y: R.gy }; return this.lieu; };
/* semelle trop basse en envol : on remonte la cheville et on resout la jambe a nouveau. Fenetre nulle aux deux bouts : aucun a-coup */
Perso.prototype.garde = function (J, o, v, R) { var P = this.sk.P, i = J.pied * 12, g = o.E ? this.sousEnvol(J, o.F, o.N, o.E, R, v) : null, a = -o.th + (g ? g[1] : 0), c = Math.cos(a), s = Math.sin(a), y = P[i + 7] - this.sol - (g ? g[0] : 0), q = Math.sin(Math.PI * borne(v, 0, 1)), bas = y - J.ha * c + Math.min(-s * J.zt, -s * J.zb - Math.max(0, Math.sin(a - o.pli)) * (J.zp - J.zb), -s * J.zb) - .009 * doux(a / .8);
  var m = .013 * q - bas, e = .007 * q, up = .5 * (m + Math.sqrt(m * m + e * e)); o.up = up; if (up < 2e-4) return; var T = [P[i + 3], P[i + 7] + up, P[i + 11]]; J.resout(T, o.hy, .03, o); J.applique(o, o.hy, o.th, o.de, o.pli); };
/* abscisse (secondes) du point de la boucle le plus proche de (x,z), depart d'un pas */
Perso.prototype.depart = function (x, z) { var c = this.ch, m = 1e9, k = 0; for (var i = 0; i < c.n; i++) { var d = (c.C[i][0] - x) * (c.C[i][0] - x) + (c.C[i][1] - z) * (c.C[i][1] - z); if (d < m) { m = d; k = i; } } return c.T[k]; };

var M = { Squelette: Squelette, Jambe: Jambe, Perso: Perso, chemin: chemin, APPUI: APPUI, TANG: TANG, DOIGT: DOIGT, jupe: jupe };
if (typeof module !== 'undefined' && module.exports) module.exports = M; else racine.BPO_hmarche = M;
})(typeof window !== 'undefined' ? window : this);
