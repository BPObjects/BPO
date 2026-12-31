/* BPO - PILOTES DE MOTO (30/12/2026). Reglage « Pilote » des motos du catalogue : aucun, ou un personnage de BPO en posture de conduite.
   Deux cles dans les parametres du vehicule : `pilote` ('' ou l'identifiant du personnage) et `casque` (1 par defaut). Sans la cle, rien ne change :
   une scene d'avant garde son aspect, y compris l'ancien buste de « Conducteur : Avec ».
   La posture n'est pas dessinee, elle est CALCULEE pour chaque couple personnage / moto : bassin sur la selle, mains sur les poignees, pieds sur les
   repose-pieds ; le buste s'incline juste assez pour que les bras restent souples. Les buts de chaque moto sont dans MOTOS.
   Le pilote est fait des memes faces que la moto, a la suite des siennes : deplacement, virages, rendu photo et exports le suivent sans rien de plus.
   REPERES, en metres. Moto : avant +x, haut +y, droite +z. Personnage : avant +z, haut +y, gauche +x. */
(function (G) {
'use strict';
var RAD = Math.PI / 180;
/* selle : [x, y] du creux ou l'on s'assied. poignee : milieu de la poignee droite, axe vers le bout du guidon. pied : point d'appui de la plante droite,
   tan : pointe vers le bas (degres), out : pointe vers l'exterieur. genou : ecart lateral du genou. buste : inclinaison permise. bras : part de la
   longueur du bras. cale : 1 si la moto n'a pas de repose-pieds de pilote dans son modele ; on les ajoute avec lui. */
var MOTOS = {
  'vhmot-01': { selle: [-0.37, 0.832], poignee: [0.240, 1.106, 0.385], axe: [-0.30, 0.10, 0.95], pied: [-0.205, 0.352, 0.190], tan: 4, out: 7, genou: 0.225, buste: [6, 42], bras: 0.90, cale: 1 },
  'vhmot-02': { selle: [-0.23, 0.768], poignee: [0.222, 0.968, 0.255], axe: [-0.55, -0.10, 0.83], pied: [0.215, 0.248, 0.175], tan: -4, out: 5, genou: 0.170, buste: [2, 22], bras: 0.80 },
  'vhmot-03': { selle: [-0.27, 0.822], poignee: [0.358, 1.058, 0.275], axe: [-0.37, 0.00, 0.93], pied: [-0.310, 0.428, 0.240], tan: 12, out: 5, genou: 0.225, buste: [12, 46], bras: 0.90 }
};
/* personnages proposes : adultes en pantalon ou en short. Ni jupe (elle traverserait la moto), ni maillot de bain, ni enfant */
var HOMMES = ['mh-homme-01', 'mh-homme-02', 'mh-homme-03', 'mh-homme-04', 'mh-homme-05', 'mh-homme-06', 'mh-homme-07', 'mh-homme-08', 'mh-homme-09', 'mh-homme-10', 'mh-homme-11', 'mh-homme-12', 'mh-homme-13', 'mh-homme-14', 'mh-homme-15', 'mh-homme-16', 'hm-homme-03', 'hm-homme-04', 'hm-homme-09'];
var FEMMES = ['mh-femme-01', 'mh-femme-03', 'mh-femme-04', 'mh-femme-05', 'mh-femme-06', 'mh-femme-08', 'mh-femme-09', 'mh-femme-10', 'mh-femme-11', 'mh-femme-12'];
var DEFAUT = 'mh-homme-01', SECOURS = 'hm-adulte-01';

/* ---- vecteurs, matrices 3x3 en ligne ---- */
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function add(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function lon(a) { return Math.hypot(a[0], a[1], a[2]); }
function nor(a) { var l = lon(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
function mm(A, B) { var O = [], r, c; for (r = 0; r < 3; r++) for (c = 0; c < 3; c++) O.push(A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]); return O; }
function tr(A) { return [A[0], A[3], A[6], A[1], A[4], A[7], A[2], A[5], A[8]]; }
function mv(A, v) { return [A[0] * v[0] + A[1] * v[1] + A[2] * v[2], A[3] * v[0] + A[4] * v[1] + A[5] * v[2], A[6] * v[0] + A[7] * v[1] + A[8] * v[2]]; }
function tourne(u, a) { var c = Math.cos(a), s = Math.sin(a), t = 1 - c, x = u[0], y = u[1], z = u[2]; return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]; }
/* base droite : premier axe d, deuxieme le plus proche de n ; colonnes d, n, d^n */
function base(d, n) { d = nor(d); n = nor(add(n, d, -dot(n, d))); var b = cross(d, n); return [d[0], n[0], b[0], d[1], n[1], b[1], d[2], n[2], b[2]]; }
/* rotation qui amene (d0, n0) sur (d1, n1) */
function aligne(d0, n0, d1, n1) { return mm(base(d1, n1), tr(base(d0, n0))); }
function borne(x, a, b) { return x < a ? a : x > b ? b : x; }

/* ---- posture ---- */
/* angles des os (memes conventions que hmPoseAngles) et place du personnage pour qu'il conduise la moto M ; ech : metres reels par metre du paquet */
function posture(e, M, ech) {
  var os = e.rig.os, n = os.length, ix = {}, R = [], i, k;
  for (i = 0; i < n; i++) { ix[os[i].n] = i; R.push([os[i].m[3], os[i].m[7], os[i].m[11]]); }
  function r(nom) { return R[ix[nom]]; }
  var D = new Array(n), P = new Array(n), I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1], veut = {};
  /* chaine directe : D rotation de l'os depuis le repos, P sa place */
  function chaine() { for (var i = 0; i < n; i++) { var p = os[i].p; D[i] = veut[os[i].n] || (p >= 0 ? D[p] : veut['~']); P[i] = p >= 0 ? add(P[p], mv(D[p], sub(R[i], R[p])), 1) : add(H0, mv(veut['~'], sub(R[i], H0)), 1); } }
  var H0 = [0, r('upperleg01.L')[1], r('upperleg01.L')[2]], hb = 0.10 / ech, T;
  /* de la moto vers le personnage */
  function ici(v) { return [-v[2] / ech, (v[1] - T[1]) / ech, (v[0] - T[0]) / ech]; }
  function dir(v) { return nor([-v[2], v[1], v[0]]); }
  function buste(a) { var X = [1, 0, 0]; a *= RAD; veut['~'] = tourne(X, .30 * a); [['spine05', .45], ['spine04', .62], ['spine03', .78], ['spine02', .92], ['spine01', 1], ['neck01', .74], ['neck02', .56], ['neck03', .40], ['head', .16]].forEach(function (q) { veut[q[0]] = tourne(X, q[1] * a); }); }
  /* deux os et une charniere : a (hanche, epaule) fixe, c (cheville, poignet) a atteindre ; plie du cote de `vers` */
  function plie(A, C, l1, l2, vers) { var d = sub(C, A), L = Math.min(lon(d), (l1 + l2) * .998), u = nor(d), x = (L * L + l1 * l1 - l2 * l2) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), v = nor(add(vers, u, -dot(vers, u))); return { m: add(add(A, u, x), v, h), c: add(A, u, L), u: u, v: v, x: x, h: h }; }
  function main(c, g) {
    var S = '.' + c, W = r('wrist' + S), K = r('finger3-1' + S), f0 = nor(sub(K, W)), a0 = sub(r('finger5-1' + S), r('finger2-1' + S)); a0 = nor(add(a0, f0, -dot(a0, f0)));
    var n0 = cross(f0, a0); if (dot(n0, sub(r('finger3-3' + S), K)) < 0) n0 = [-n0[0], -n0[1], -n0[2]];
    /* paume sur la poignee, dans le prolongement de l'avant-bras ; a1 vers le bout du guidon */
    var a1 = nor([g.a[0], g.a[1], g.a[2]]), f1 = nor([0, -Math.sin(g.p * RAD), Math.cos(g.p * RAD)]); f1 = nor(add(f1, a1, -dot(f1, a1))); var n1 = cross(f1, a1); if (n1[1] > 0) n1 = [-n1[0], -n1[1], -n1[2]];
    var Dm = aligne(f0, a0, f1, a1), lp = lon(sub(K, W)); if (dot(mv(Dm, n0), n1) < 0) Dm = aligne(f0, a0, f1, [-a1[0], -a1[1], -a1[2]]);
    var poi = add(add(g.c, f1, -.92 * lp), n1, -(.017 / ech + .016));   /* le guidon passe sous la racine des doigts */
    return { D: Dm, f: f1, n: n1, a: a1, w: poi, f0: f0, n0: n0, a0: a0 };
  }
  function doigts(c, m) {
    var S = '.' + c, j, q;
    /* angle, dans le plan (f, n), de chaque phalange autour du guidon */
    for (j = 2; j < 6; j++) { var B = [1, 2, 3].map(function (q) { return r('finger' + j + '-' + q + S); }), seg = [sub(B[1], B[0]), sub(B[2], B[1]), sub(B[2], B[1])], vis = [56, 134, 200], lat = mv(m.D, m.a0);
      for (q = 0; q < 3; q++) { var a = vis[q] * RAD, s = add([m.f[0] * Math.cos(a), m.f[1] * Math.cos(a), m.f[2] * Math.cos(a)], m.n, Math.sin(a)); veut['finger' + j + '-' + (q + 1) + S] = aligne(seg[q], m.a0, s, lat); } }
    var B1 = [1, 2, 3].map(function (q) { return r('finger1-' + q + S); }), but = [[.35, .85, -.30], [.80, .60, .05], [.98, .10, .15]], sg = [sub(B1[1], B1[0]), sub(B1[2], B1[1]), sub(B1[2], B1[1])];
    for (q = 0; q < 3; q++) { var d1 = add(add([m.f[0] * but[q][0], m.f[1] * but[q][0], m.f[2] * but[q][0]], m.n, but[q][1]), m.a, but[q][2]), d0 = nor(mv(m.D, sg[q])), v = cross(d0, nor(d1)), l = lon(v); veut['finger1-' + (q + 1) + S] = l < 1e-6 ? m.D : mm(tourne(nor(v), Math.atan2(l, dot(d0, nor(d1)))), m.D); }
  }
  var l1 = lon(sub(r('upperarm01.L'), r('lowerarm01.L'))), l2 = lon(sub(r('lowerarm01.L'), r('wrist.L'))), j1 = lon(sub(r('upperleg01.L'), r('lowerleg01.L'))), j2 = lon(sub(r('lowerleg01.L'), r('foot.L')));
  var Z = hmZones(e), semelle = 1e9; Z.piedL.forEach(function (v) { semelle = Math.min(semelle, e.posR[v * 3 + 1]); });
  var res = { bras: 0, jambe: 0 };
  for (var tour = 0; tour < 3; tour++) {
    T = [M.selle[0] - H0[2] * ech, M.selle[1] + (hb - H0[1]) * ech, 0];
    /* le buste : la plus petite inclinaison qui laisse les bras souples */
    var g = { L: null, R: null }; ['L', 'R'].forEach(function (c) { var s = c === 'R' ? 1 : -1; g[c] = { c: ici([M.poignee[0], M.poignee[1], s * M.poignee[2]]), a: dir([M.axe[0], M.axe[1], s * M.axe[2]]), p: 14 }; });
    var a, mieux = 1e9, choix = M.buste[0]; for (a = M.buste[0]; a <= M.buste[1]; a++) { veut = {}; buste(a); chaine(); var mR = main('R', g.R), q = Math.abs(lon(sub(P[ix['upperarm01.R']], mR.w)) - M.bras * (l1 + l2)); if (q < mieux) { mieux = q; choix = a; } }
    veut = {}; buste(choix); chaine(); res.buste = choix;
    ['L', 'R'].forEach(function (c) {
      var S = '.' + c, s = c === 'R' ? -1 : 1, m, o;
      /* bras : coude vers l'exterieur et le bas */
      m = main(c, g[c]); o = plie(P[ix['upperarm01' + S]], m.w, l1, l2, [s * .75, -.62, -.10]); res.bras = Math.max(res.bras, lon(sub(o.c, m.w)) * ech);
      var A0 = r('upperarm01' + S), E0 = r('lowerarm01' + S), W0 = r('wrist' + S), h0 = cross(sub(E0, A0), sub(W0, E0)), h1 = cross(sub(o.m, P[ix['upperarm01' + S]]), sub(o.c, o.m)), ep = P[ix['upperarm01' + S]];
      veut['upperarm01' + S] = aligne(sub(E0, A0), h0, sub(o.m, ep), h1); var Da = veut['lowerarm01' + S] = aligne(sub(W0, E0), h0, sub(o.c, o.m), h1);
      /* la torsion du poignet est prise pour moitie par l'avant-bras */
      var ax = nor(sub(o.c, o.m)), t0 = mv(Da, m.a0), t1 = mv(m.D, m.a0); t0 = nor(add(t0, ax, -dot(t0, ax))); t1 = nor(add(t1, ax, -dot(t1, ax))); var to = Math.atan2(dot(cross(t0, t1), ax), dot(t0, t1)); res.torsion = to / RAD;
      veut['lowerarm02' + S] = mm(tourne(ax, to * .6), Da); veut['wrist' + S] = m.D; doigts(c, m);
      /* jambe : la plante sur le repose-pied, le genou contre le reservoir */
      var F0 = r('foot' + S), bo = r('toe3-1' + S), b1 = r('toe1-1' + S), pl = [(bo[0] + b1[0]) / 2, semelle, (bo[2] + b1[2]) / 2], Df = mm(tourne([0, 1, 0], s * M.out * RAD), tourne([1, 0, 0], M.tan * RAD));
      /* le pied du repos s'ouvre deja un peu : on le remet dans l'axe */
      var ouv = Math.atan2(pl[0] - F0[0], pl[2] - F0[2]); Df = mm(Df, tourne([0, 1, 0], -ouv));
      var ap = ici([M.pied[0], M.pied[1], -s * M.pied[2]]), che = add(ap, mv(Df, sub(pl, F0)), -1), ha = P[ix['upperleg01' + S]], but = s * M.genou / ech, u = nor(sub(che, ha)), v = [0, .5, 1], bon = null, ec = 1e9, w;
      for (w = -60; w <= 60; w += 1) { var pv = mv(tourne(u, w * RAD), v), q2 = plie(ha, che, j1, j2, pv), dd = Math.abs(q2.m[0] - but); if (dd < ec) { ec = dd; bon = q2; } }
      res.jambe = Math.max(res.jambe, lon(sub(bon.c, che)) * ech); res.genou = bon.m;
      var U0 = r('upperleg01' + S), G0 = r('lowerleg01' + S), X = [1, 0, 0], hx = cross(sub(bon.c, bon.m), sub(bon.m, ha)); if (hx[0] < 0) hx = [-hx[0], -hx[1], -hx[2]];
      veut['upperleg01' + S] = aligne(sub(G0, U0), X, sub(bon.m, ha), hx); veut['lowerleg01' + S] = aligne(sub(F0, G0), X, sub(bon.c, bon.m), hx); veut['foot' + S] = Df;
    });
    chaine();
    /* assise : les fesses s'ecrasent d'un centimetre dans la selle */
    var ang = angles(), MS = hmMatrices(e.rig, ang), pts = hmPosePts(e, MS, Z.fesses), bas = 1e9; pts.forEach(function (p) { if (Math.abs(p[0]) < .11 && p[2] < H0[2] + .04) bas = Math.min(bas, p[1]); });
    var nb = H0[1] - bas - .012 / ech; if (Math.abs(nb - hb) < .001) break; hb = nb;
  }
  /* rotations du monde -> angles propres a chaque os, dans l'ordre Rx.Ry.Rz de _eulXYZ */
  function angles() {
    var out = {}, Q = new Array(n), base0 = veut['~'];
    for (var i = 0; i < n; i++) { var W = [os[i].m[0], os[i].m[1], os[i].m[2], os[i].m[4], os[i].m[5], os[i].m[6], os[i].m[8], os[i].m[9], os[i].m[10]], p = os[i].p, av = mm(p >= 0 ? D[p] : base0, W), ap = mm(D[i], W); Q[i] = 0;
      if (veut[os[i].n]) { var B = mm(tr(av), ap); out[os[i].n] = [Math.atan2(-B[5], B[8]), Math.asin(borne(B[2], -1, 1)), Math.atan2(-B[1], B[0])]; } }
    out['~corps'] = [Math.atan2(base0[7], base0[8]), 0, 0]; return out; }
  res.angles = angles(); res.T = T; res.tete = { D: D[ix.head], P: P[ix.head], r: r('head') };
  return res;
}

/* ---- casque integral : une coque autour de la tete, visiere fumee, bourrelet sombre a la base ---- */
var COQUE = [226, 228, 230], VISIERE = [24, 27, 32], JOINT = [30, 31, 33];
function tailleTete(e) {   /* boite du crane et du visage au repos, sans la chevelure */
  if (e._tete) return e._tete; var os = e.rig.os, h = -1, i, v, k, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], vu = {}; for (i = 0; i < os.length; i++) if (os[i].n === 'head') h = i;
  (e.grp || []).forEach(function (g) { if (g.role === 'peau') for (var t = g.start; t < g.start + g.count; t++) vu[e.idx[t]] = 1; });
  for (v in vu) { v = +v; var m = 0, o = -1; for (k = 0; k < 4; k++) if (e.skin[v * 8 + 4 + k] > m) { m = e.skin[v * 8 + 4 + k]; o = e.skin[v * 8 + k]; } if (o !== h || e.posR[v * 3 + 1] < os[h].m[7]) continue; for (k = 0; k < 3; k++) { b[k] = Math.min(b[k], e.posR[v * 3 + k]); b[k + 3] = Math.max(b[k + 3], e.posR[v * 3 + k]); } }
  return (e._tete = b);
}
function casque(e, pose, place, ech) {
  var b = tailleTete(e), j = .024 / ech, haut = b[4], cy = haut - .118 / ech, C = [0, cy, (b[2] + b[5]) / 2 - .006 / ech], ax = Math.max(.118 / ech, (b[3] - b[0]) / 2 + j), ay = haut + j - cy, az = (b[5] - b[2]) / 2 + j;
  var NL = 48, NH = 26, A = [], i, k, bas = -64;
  function pt(la, lo, g) {   /* la : hauteur, lo : 0 devant */
    var cl = Math.cos(la * RAD), sl = Math.sin(la * RAD), z = Math.cos(lo * RAD), x = Math.sin(lo * RAD), dev = Math.max(0, z), m = borne((-la - 4) / 40, 0, 1); m = m * m * (3 - 2 * m);
    /* sous l'equateur la coque descend presque droit ; devant, la mentonniere avance */
    var w = la < 0 ? Math.pow(cl, .34) : Math.pow(cl, .92), f = 1 + .10 * m * dev * dev - .05 * m * (1 - dev);
    return [C[0] + ax * w * x * (1 - .06 * m) + 0, C[1] + ay * (la < 0 ? 1.02 : 1) * sl, C[2] + az * w * z * f].map(function (q, a) { return q + (g ? (a === 0 ? x : a === 2 ? z : 0) * g : 0); }); }
  function pose1(p) { return place(add(pose.P, mv(pose.D, sub(p, pose.r)), 1)); }
  var La = [], Lo = []; for (k = 0; k <= NH; k++) La.push(90 + (bas - 90) * k / NH); for (i = 0; i <= NL; i++) Lo.push(-180 + 360 * i / NL);
  /* la visiere tombe juste sur la grille : bornes ramenees a ses lignes */
  function pres(L, v) { var m = 0; L.forEach(function (q, t) { if (Math.abs(q - v) < Math.abs(L[m] - v)) m = t; }); return m; }
  var v0 = pres(La, 27), v1 = pres(La, -22), w0 = pres(Lo, -72), w1 = pres(Lo, 72);
  function norme(la, lo) { var d = .5, a = sub(pose1(pt(Math.min(89.5, la) + d, lo)), pose1(pt(Math.min(89.5, la) - d, lo))), c = sub(pose1(pt(Math.min(89, la), lo + d)), pose1(pt(Math.min(89, la), lo - d))), n = nor(cross(c, a)), o = sub(pose1(pt(Math.min(89, la), lo)), pose1(C)); return dot(n, o) < 0 ? [-n[0], -n[1], -n[2]] : n; }
  function quad(q, col, vn) { var n = nor(cross(sub(q[1], q[0]), sub(q[2], q[0]))); if (lon(cross(sub(q[1], q[0]), sub(q[2], q[0]))) < 1e-9) n = vn[0]; if (dot(n, vn[0]) < 0) { q = q.slice().reverse(); vn = vn.slice().reverse(); n = [-n[0], -n[1], -n[2]]; } face(q, n, col, 1, vn); FC[FC.length - 1].hd = 1; }
  for (k = 0; k < NH; k++) for (i = 0; i < NL; i++) {
    var vis = k >= v0 && k < v1 && i >= w0 && i < w1, S = [[k, i], [k + 1, i], [k + 1, i + 1], [k, i + 1]];
    if (k === 0) S = [[0, i], [1, i], [1, i + 1]];
    var pose2 = function (S, col) { quad(S.map(function (s) { return pose1(pt(La[s[0]], Lo[s[1]])); }), col, S.map(function (s) { return norme(La[s[0]], Lo[s[1]]); })); };
    /* coins de la visiere coupes */
    var ch = vis && (k === v0 || k === v1 - 1) && (i === w0 || i === w1 - 1) ? (k === v0 ? 0 : 1) + (i === w0 ? 0 : 2) : -1, a = S[0], b = S[1], c = S[2], d = S[3];
    if (ch < 0) pose2(S, vis ? VISIERE : k === NH - 1 ? JOINT : COQUE);
    else { var T = [[a, b, d, c], [b, c, a, d], [d, a, c, b], [c, d, b, a]][ch]; pose2([T[0], T[1], T[2]], COQUE); pose2([T[1], T[3], T[2]], VISIERE); } }
  /* dessous : un anneau sombre rentre vers le cou */
  for (i = 0; i < NL; i++) { var p0 = pt(bas, Lo[i]), p1 = pt(bas, Lo[i + 1]), re = function (p) { return [C[0] + (p[0] - C[0]) * .5, p[1] + .022 / ech, C[2] - .01 + (p[2] - C[2]) * .5]; }, dn = nor(mv(pose.D, [0, -1, 0])); dn = nor(sub(place(dn), place([0, 0, 0]))); quad([p0, p1, re(p1), re(p0)].map(pose1), JOINT, [dn, dn, dn, dn]); }
}

/* ---- le pilote, a la suite des faces de la moto ---- */
function moto(p) { return !!(p && p.type === 'moto' && MOTOS[p.modele]); }
function connu(id) { return HOMMES.indexOf(id) >= 0 || FEMMES.indexOf(id) >= 0; }
function est(it) { return !!(it && !it.group && it.mode === 'vehicule' && moto(it.params) && connu(it.params.pilote)); }
/* a l'export, un personnage protege laisse sa place a un personnage de BPO en pantalon : tous les remplacants femmes sont en jupe */
function effectif(id) { if (!HM_EXPORT) return id; var r = hmRemplacant(id); return r ? remplacant(id) : id; }
function remplacant(id) { var r = hmRemplacant(id); return !r ? null : /femme/.test(r) ? SECOURS : r; }
var MEMO = [];
function assis(e, id, cle, avec) {   /* faces du personnage plie, memes champs que hmEnsure ; quelques couples gardes en memoire */
  var k = id + '|' + cle + '|' + (avec ? 1 : 0), i; for (i = 0; i < MEMO.length; i++) if (MEMO[i].k === k && MEMO[i].e === e) return MEMO[i];
  var h = (hmType(id) || {}).hcm || 172, ech = h / 100 / (e.dims[1] || 1.7), po = posture(e, MOTOS[cle], ech), sk = hmSkin(e, po.angles), pos = sk.pos, nrm = sk.nrm, ubb = e.ubb, uvq = e.uvq, F = [];
  function V(k) { return [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]]; } function N(k) { return [nrm[k * 3], nrm[k * 3 + 1], nrm[k * 3 + 2]]; } function U(k) { return [ubb[0] + uvq[k * 2] / 65535 * (ubb[2] - ubb[0]), ubb[1] + uvq[k * 2 + 1] / 65535 * (ubb[3] - ubb[1])]; }
  (e.grp || []).forEach(function (g) { var role = g.role || 'autre', txf = g.txf || null; if (avec && role === 'cheveux') return;
    for (var t = g.start; t < g.start + g.count; t += 3) { var a = e.idx[t], b = e.idx[t + 1], c = e.idx[t + 2]; F.push({ verts: [V(a), V(b), V(c)], n: N(a), vn: [N(a), N(b), N(c)], col: g.col || [150, 150, 150], al: g.al != null ? g.al : 1, role: role, uv: uvq && txf ? [U(a), U(b), U(c)] : null, txf: txf }); } });
  var m = { k: k, e: e, faces: F, po: po, h: h, ech: ech }; MEMO.unshift(m); if (MEMO.length > 8) MEMO.pop(); return m;
}
function rappel() { if (typeof MODE !== 'undefined' && MODE === 'scene' && typeof staffRefresh === 'function') { staffRefresh(); return; } try { build(); } catch (e) {} DIRTY = true; try { frame(); } catch (e2) {} }
function cale(M) {   /* repose-pieds ajoutes quand le modele n'en a pas : un cylindre strie en caoutchouc, tenu au cadre */
  [-1, 1].forEach(function (s) { var x = M.pied[0], y = M.pied[1] - .013, z0 = .085, z1 = M.pied[2] + .055, N = 10, i, r = .012, P = function (i, z) { var a = i / N * 2 * Math.PI; return [x + r * Math.cos(a), y + r * Math.sin(a), s * z]; }, n = function (i) { var a = i / N * 2 * Math.PI; return [Math.cos(a), Math.sin(a), 0]; };
    for (i = 0; i < N; i++) { var q = [P(i, z0), P(i + 1, z0), P(i + 1, z1), P(i, z1)], m = nor(add(n(i), n(i + 1), 1)), vn = [n(i), n(i + 1), n(i + 1), n(i)]; if (s < 0) { q.reverse(); vn.reverse(); } face(q, m, [38, 39, 41], 1, vn); FC[FC.length - 1].hd = 1; var b = [P(i, z1), P(i + 1, z1), [x, y, s * z1]]; if (s < 0) b.reverse(); face(b, [0, 0, s], [38, 39, 41], 1); FC[FC.length - 1].hd = 1; } });
}
function monte() {
  var id = effectif(PVH.pilote), e = HM_CACHE[id]; if (id !== PVH.pilote) HM_EXPORT_VU = 1;
  if (!e || !e.ready) { hmEnsure(id, rappel); return; }
  if (!e.rig || !e.faces.length) return;
  var avec = PVH.casque !== 0, A = assis(e, id, PVH.modele, avec), T = A.po.T, s = A.ech, f0 = FC.length, i, sPH = PHUM, sD = DIMS, sL = HM_LAST, c = Object.create(e);
  /* buildHumain habille et colore les faces pliees : on lui prete ses reglages et un paquet deja en posture, puis tout est rendu */
  c.faces = A.faces; c.rig = null; var ty = hmType(id) || {};
  PHUM = { modele: id, h: A.h, flip: 0, carnation: ty.carns ? ty.carns[0] : 'clair', cheveux: 'origine', haut: 'origine', bas: 'origine', chaussures: 'origine', art: null, pose: 'origine' }; HM_CACHE[id] = c;
  try { buildHumain(); } finally { HM_CACHE[id] = e; PHUM = sPH; DIMS = sD; HM_LAST = sL; }
  for (i = f0; i < FC.length; i++) { var f = FC[i]; f.verts = f.verts.map(function (p) { return [p[2] + T[0], p[1] + T[1], -p[0]]; }); f.n = [f.n[2], f.n[1], -f.n[0]]; if (f.vn) f.vn = f.vn.map(function (q) { return [q[2], q[1], -q[0]]; }); f.hd = 1; }
  if (avec) casque(e, A.po.tete, function (p) { return [p[2] * s + T[0], p[1] * s + T[1], -p[0] * s]; }, s);
  if (MOTOS[PVH.modele].cale) cale(MOTOS[PVH.modele]);
}

/* ---- reglages ---- */
function nom(id) { return (hmType(id) || {}).l || id; }
var AVEC = [{ id: 0, l: 'Sans' }, { id: 1, l: 'Avec' }];
function champs(F) {   /* dans l'atelier : remplace « Conducteur » pour les motos ; l'ancien buste reste propose la ou il etait deja choisi */
  var ici = [], p = PVH, vieux = p.conducteur && !connu(p.pilote);
  if (connu(p.pilote)) F = F.filter(function (f) { return !/^(conducteur|miroir|condAv|condH|condLat)$/.test(f.key); }); else if (!vieux) F = F.filter(function (f) { return f.key !== 'conducteur'; });
  ici.push({ type: 'choice', label: 'Pilote', key: 'pilote', options: [{ id: '', l: 'Aucun' }, { id: connu(p.pilote) ? p.pilote : DEFAUT, l: 'Avec' }], pick: function (id) { if (id) { p.conducteur = 0; if (p.casque === undefined) p.casque = 1; } } });
  if (connu(p.pilote)) { var L = function (t) { return t.map(function (i) { return { id: i, l: nom(i) }; }); };
    ici.push({ type: 'choice', label: 'Casque', key: 'casque', options: AVEC }, { type: 'choice', label: 'Hommes', key: 'pilote', options: L(HOMMES) }, { type: 'choice', label: 'Femmes', key: 'pilote', options: L(FEMMES) });
    if (hmRemplacant(p.pilote)) ici.push({ type: 'note', text: HM_NOTE_TXT }); }
  return F.concat(ici);
}
function panneau() {   /* dans la scene : la moto choisie */
  var it = null; try { it = MODE === 'scene' && SCENE.sel >= 0 ? SCENE.instances[SCENE.sel] : null; } catch (e) {} var d = document.getElementById('scnChoisi'); if (!d || !it || it.group || it.mode !== 'vehicule' || !moto(it.params)) return;
  var p = it.params, B = document.createElement('div'); B.id = 'piloteUI'; B.style.cssText = 'margin-top:7px;padding-top:7px;border-top:1px solid var(--ln);display:grid;gap:6px;';
  function fait() { try { scnRegle(it, ['pilote', 'casque', 'conducteur']); } catch (e) {} try { undoSchedule(); } catch (e) {} try { bpoAutoSaveSoon(); } catch (e) {} try { BPO_ambiance.relit(); } catch (e) {} buildSceneUI(); try { build(); DIRTY = true; WGL.render(); drawGizov(); } catch (e) {} }
  function liste(t) { var l = document.createElement('label'), s = document.createElement('select'), x = document.createElement('span'); l.style.cssText = 'display:flex;align-items:center;gap:8px;font-size:11px;'; x.textContent = t; s.style.cssText = 'flex:1;min-width:0;height:28px;font:600 12px system-ui;border-radius:6px;border:1px solid var(--ln);background:var(--p2);color:var(--tx);padding:0 6px;'; l.appendChild(x); l.appendChild(s); B.appendChild(l); return s; }
  function opt(s, v, t) { var o = document.createElement('option'); o.value = v; o.textContent = t; s.appendChild(o); }
  var s = liste('Pilote'); opt(s, '', 'Aucun'); [['Hommes', HOMMES], ['Femmes', FEMMES]].forEach(function (g) { var q = document.createElement('optgroup'); q.label = typeof trI18N === 'function' ? trI18N(g[0]) : g[0]; g[1].forEach(function (i) { opt(q, i, nom(i)); }); s.appendChild(q); });
  s.value = connu(p.pilote) ? p.pilote : ''; s.onchange = function () { p.pilote = s.value; if (p.pilote) { p.conducteur = 0; if (p.casque === undefined) p.casque = 1; } fait(); };
  if (connu(p.pilote)) { var c = liste('Casque'); opt(c, '0', 'Sans'); opt(c, '1', 'Avec'); c.value = p.casque === 0 ? '0' : '1'; c.onchange = function () { p.casque = +c.value; fait(); }; }
  d.appendChild(B);
}

/* ---- branchement ---- */
/* ce qui arrive en retard (paquet, images) et l'etat d'export entrent dans les cles de cache de la scene */
function sig(it) { if (!est(it)) return ''; var id = effectif(it.params.pilote), e = HM_CACHE[id]; return '|pi' + (e && e.ready ? 1 : 0) + 'g' + HM_TXGEN + (HM_EXPORT ? 'x' : ''); }
/* personnages a precharger avant un export, et noms a citer dans la note */
function ajoute(L, out, noms) { (L || []).forEach(function (i) { if (!i) return; if (i.children) { ajoute(i.children, out, noms); return; } if (!est(i)) return; var m = i.params.pilote, r = remplacant(m); if (!r) return; if (out.indexOf(r) < 0) out.push(r); if (noms && noms.indexOf(nom(m)) < 0) noms.push(nom(m)); }); return out; }
function branche() {
  if (branche.fait || typeof G.buildVehicule !== 'function' || typeof G.buildSceneUI !== 'function' || typeof PVH === 'undefined' || typeof HM_TYPES === 'undefined') return; branche.fait = 1;
  if (PVH.pilote === undefined) PVH.pilote = ''; if (PVH.casque === undefined) PVH.casque = 1;
  try { ASSET_SIGS.push(sig); } catch (e) {}
  var b0 = G.buildVehicule; G.buildVehicule = function () {
    var ok = moto(PVH) && connu(PVH.pilote), c = PVH.conducteur, D; if (!ok) return b0.apply(this, arguments);
    PVH.conducteur = 0; try { D = b0.apply(this, arguments); } finally { PVH.conducteur = c; }
    var v = VH_CACHE[PVH.modele]; if (!v || !v.ready || !v.faces.length) return D;
    var n = FC.length; try { monte(); } catch (e) { FC.length = n; console.warn('[pilote]', e); }
    var y = D.h, z = D.d / 2; for (var i = n; i < FC.length; i++) FC[i].verts.forEach(function (q) { if (q[1] > y) y = q[1]; if (Math.abs(q[2]) > z) z = Math.abs(q[2]); });
    return DIMS = { w: D.w, h: y, d: 2 * z }; };
  /* une moto posee avant ce reglage n'a pas la cle : elle n'emprunte pas celle de l'atelier */
  var i0 = G.instanceFaces; G.instanceFaces = function (it) { var p = it && !it.group && it.mode === 'vehicule' && it.params, a, k; if (!p || p.pilote !== undefined) return i0.apply(this, arguments); a = PVH.pilote; k = PVH.casque; PVH.pilote = ''; PVH.casque = 1; try { return i0.apply(this, arguments); } finally { PVH.pilote = a; PVH.casque = k; } };
  var o0 = G.buildObjUI; G.buildObjUI = function (p, L, f) { if (p === PVH && moto(PVH) && L && L[0] && L[0].fields) try { L = [Object.assign({}, L[0], { fields: champs(L[0].fields) })].concat(L.slice(1)); } catch (e) { console.warn('[pilote] atelier', e); } return o0.call(this, p, L, f); };
  var u0 = G.buildSceneUI; G.buildSceneUI = function () { var r = u0.apply(this, arguments); try { panneau(); } catch (e) { console.warn('[pilote] panneau', e); } return r; };
  /* exports : meme protection que pour un personnage pose seul */
  var r0 = G.hmRempExport; G.hmRempExport = function (noms) { var L = r0.apply(this, arguments); try { if (MODE === 'vehicule') ajoute([{ mode: 'vehicule', params: PVH }], L, noms); else if (MODE === 'scene' && SCENE) ajoute(SCENE.instances, L, noms); } catch (e) {} return L; };
  var q0 = G.partObjFaces; if (typeof q0 === 'function') G.partObjFaces = function (cible, cb) { var c = cible && cible.cfg, N = [], L = c && c.mode === 'vehicule' ? ajoute([{ mode: 'vehicule', params: c.params || {} }], [], N) : []; if (!L.length) return q0.apply(this, arguments);
    hmRempPrets(L, function () { var F = null; try { F = hmExport(function () { return instanceFaces({ mode: c.mode, params: c.params, finish: c.finish || null, x: 0, y: 0, z: 0, rotY: 0 }); }); HM_EXPORT_VU = 0; } catch (e) { cb(null, '' + e); return; } HM_NOTE = N; cb(F); }); };
}
G.BPO_pilote = { est: est, motos: MOTOS, hommes: HOMMES, femmes: FEMMES, _posture: posture, _assis: assis };
document.addEventListener('DOMContentLoaded', branche); addEventListener('load', branche); if (document.readyState !== 'loading') branche();
})(window);
