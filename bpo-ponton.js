/* ============================================================================
   BPO — pont et ponton du configurateur Route (02/01/2027, demande AL)
   ----------------------------------------------------------------------------
   PONT    un morceau de la route : la voie garde son profil, son axe monte par des
           rampes ; dessous, tablier, piles, culées, murs de rampe, garde-corps.
   PONT SEUL  le même, sans route autour : il occupe tout le tracé, à plat, et se pose
           où l'on veut (ouv : 'pontseul').
   PONTON  le même tracé (branches comprises), en lames de bois sur pieux.
   L'axe de la route (routeCenterline) porte déjà la hauteur : véhicules, tracé
   modifié en scène et vue suivent sans rien savoir de l'ouvrage.
   Réglages en centimètres, dans PROUTE ; calcul en mètres ; tout finit dans FC.
   Un dessous de pile, de culée ou de pieu porte ifc.pied : au Bord de mer,
   bpo-ambiance.js le prolonge jusqu'au fond (fonction pilotis).
   ============================================================================ */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_ponton) return;
var PENTE_MAX = .20;
function estPont(P) { return !!P && (P.ouv === 'pont' || P.ouv === 'pontseul'); }
function lim(v, a, b) { return Math.max(a, Math.min(b, v)); }
var BOIS = { pin: ['Pin traité', [190, 150, 104], 'pin'], meleze: ['Mélèze', [186, 140, 98], 'meleze'], teck: ['Bois exotique', [140, 96, 64], 'teck'], gris: ['Bois grisé', [130, 120, 108], 'bois_vieilli'] };

/* ==================== la hauteur de l'axe ==================== */
/* où est le pont, en mètres le long de l'axe ; p0, p1 : pente de chaque rampe, raidie (20 % au plus) quand la place manque */
function place(P, L) { var H = Math.max(0, P.pHaut / 100); if (P.ouv === 'pontseul') return { a: 0, b: L, H: H, p0: 0, p1: 0 }; var a = lim(P.pDeb / 100, 0, Math.max(0, L - 2)), b = lim(a + P.pLon / 100, Math.min(L, a + 2), L), p = Math.max(.01, P.pPente / 100), r = function (d) { return lim(H / Math.max(d, .01), Math.min(p, PENTE_MAX), PENTE_MAX); }; return { a: a, b: b, H: H, p0: r(a), p1: r(L - b) }; }
function cherche(S, s) { var i = 0; while (i < S.length - 2 && S[i + 1] < s) i++; return i; }
function lit(S, V, s) { var i = cherche(S, s), d = S[i + 1] - S[i] || 1; return V[i] + (V[i + 1] - V[i]) * lim((s - S[i]) / d, 0, 1); }
/* arrondit le haut et le bas des rampes ; la fenêtre se ferme aux deux bouts, qui gardent leur hauteur */
function adoucit(Y, r) { var n = Y.length, C = [0], i, k; for (i = 0; i < n; i++) C[i + 1] = C[i] + Y[i]; return Y.map(function (v, i) { k = Math.min(r, i, n - 1 - i); return (C[i + k + 1] - C[i - k]) / (2 * k + 1); }); }
function cote(P, S, Y) {
  var n = S.length, o; if (P.ouv === 'ponton') return Y.map(function (y) { return y + P.nHaut / 100; }); if (!estPont(P) || n < 3) return Y;
  var L = S[n - 1], q = place(P, L), ya = lit(S, Y, q.a), yb = lit(S, Y, q.b);
  o = Y.map(function (y, i) { var s = S[i]; return s < q.a ? y + Math.max(0, q.H - (q.a - s) * q.p0) : s > q.b ? y + Math.max(0, q.H - (s - q.b) * q.p1) : ya + (yb - ya) * (s - q.a) / (q.b - q.a || 1) + q.H; });   /* entre les culées, tout droit : il franchit un creux sans y descendre */
  o = adoucit(adoucit(o, 5), 5); o.sol = Y; o.q = q; return o; }
/* une branche accrochée part déjà de la bonne hauteur ; les autres partent du sol */
function coteBr(P, Y, suit) { return P.ouv === 'ponton' && !suit ? Y.map(function (y) { return y + P.nHaut / 100; }) : Y; }

/* ==================== outils de géométrie ==================== */
/* un point de l'axe : x, z, y, le travers r (vers la gauche) et l'élargissement aux angles k */
function en(cl, s) { var i = cherche(cl.S, s), t = lim((s - cl.S[i]) / (cl.S[i + 1] - cl.S[i] || 1), 0, 1), m = function (a, b) { return a + (b - a) * t; }, A = cl.pts[i], B = cl.pts[i + 1], a = cl.rp[i], b = cl.rp[i + 1], r = [m(a[0], b[0]), m(a[1], b[1])], l = Math.hypot(r[0], r[1]) || 1;
  return { x: m(A[0], B[0]), z: m(A[1], B[1]), y: m(cl.baseY[i], cl.baseY[i + 1]), r: [r[0] / l, r[1] / l], k: cl.sc ? m(cl.sc[i], cl.sc[i + 1]) : 1, sol: cl.baseY.sol ? m(cl.baseY.sol[i], cl.baseY.sol[i + 1]) : 0 }; }
function pt(e, o, y) { return [e.x + e.r[0] * o * e.k, y, e.z + e.r[1] * o * e.k]; }
/* le fil du bois court dans la longueur de la pièce (demande d'AL, 02/01/2027 : il était vertical sur les longerons).
   FIL : { d: sens de la pièce, o: origine, s: départ le long, t: départ en travers } ; nul = placage ordinaire.
   COUCHE : les images de bois dont le fil est horizontal, relevées sur data/textures ; les autres l'ont vertical. */
var FIL = null, COUCHE = /^(pbr_planches|pbr_terrasse_bois|pbr_parquet_lames|sapin|meleze|chene_fonce|noyer|teck|ebene|bois_brule)$/;
function fil(V, n) { var d = FIL.d, c, l, f = FC[FC.length - 1]; if (!f.tex || typeof texPlanarUV !== 'function' || Math.abs(n[0] * d[0] + n[1] * d[1] + n[2] * d[2]) > .7) return; /* le bout de la pièce garde le placage ordinaire */
  c = [n[1] * d[2] - n[2] * d[1], n[2] * d[0] - n[0] * d[2], n[0] * d[1] - n[1] * d[0]]; l = Math.hypot(c[0], c[1], c[2]) || 1;
  f.uv = V.map(function (p) { var q = [p[0] - FIL.o[0], p[1] - FIL.o[1], p[2] - FIL.o[2]], a = (FIL.t || 0) + (q[0] * c[0] + q[1] * c[1] + q[2] * c[2]) / l, b = (FIL.s || 0) + q[0] * d[0] + q[1] * d[1] + q[2] * d[2]; return texPlanarUV(COUCHE.test(f.tex) ? [b, a, 0] : [a, b, 0], [0, 0, 1], f.tex); }); }
var BOISE = false; /* la pièce en cours est en bois : posé par habille() */
function versLe(d, o, s, t) { FIL = BOISE ? { d: d, o: o, s: s, t: t } : null; }
/* face plate, normale tournée à l'opposé du point c */
function dos(V, c, col) { var i, n = [0, 0, 0], m = [0, 0, 0], l; for (i = 0; i < V.length; i++) { var a = V[i], b = V[(i + 1) % V.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); m[0] += a[0]; m[1] += a[1]; m[2] += a[2]; }
  l = Math.hypot(n[0], n[1], n[2]); if (l < 1e-9) return; if (n[0] * (m[0] / V.length - c[0]) + n[1] * (m[1] / V.length - c[1]) + n[2] * (m[2] / V.length - c[2]) < 0) l = -l; n = [n[0] / l, n[1] / l, n[2] / l]; face(V, n, col); if (FIL) fil(V, n); }
function centre(L) { var c = [0, 0, 0]; L.forEach(function (p) { c[0] += p[0] / L.length; c[1] += p[1] / L.length; c[2] += p[2] / L.length; }); return c; }
/* solide entre deux contours de même nombre de points ; pied : le second est un dessous que le décor peut prolonger */
function entre(A, B, col, pied, nu) { var c = centre(A.concat(B)), i, n = A.length, t; for (i = 0; i < n; i++) { var j = (i + 1) % n; dos([A[i], A[j], B[j], B[i]], c, col); } if (!nu || nu === 2) dos(A, c, col); if (!nu || nu === 1) { t = _IFCTAG; if (pied) _IFCTAG = { ty: t.ty, pied: 1 }; dos(B, c, col); _IFCTAG = t; } }
/* stations utiles : tout l'axe en courbe, les bouts seuls en ligne droite */
function stations(cl, a, b, max) { var S = cl.S, L = [a], i, g = 0, d = a, t, u, v, p, h; max = max || 1e9;
  for (i = 1; i < cl.n - 1; i++) { if (S[i] <= a + .02 || S[i] >= b - .02) continue; p = cl.pts[i - 1]; u = cl.pts[i]; v = cl.pts[i + 1]; t = Math.atan2((u[0] - p[0]) * (v[1] - u[1]) - (u[1] - p[1]) * (v[0] - u[0]), (u[0] - p[0]) * (v[0] - u[0]) + (u[1] - p[1]) * (v[1] - u[1])); h = Math.abs((cl.baseY[i + 1] - cl.baseY[i]) / (S[i + 1] - S[i] || 1) - (cl.baseY[i] - cl.baseY[i - 1]) / (S[i] - S[i - 1] || 1)); g += Math.abs(t) + h; if (g > .025 || S[i] - d >= max) { L.push(S[i]); d = S[i]; g = 0; } }
  L.push(b); return L; }
/* balaie une section le long de l'axe ; sec(e) rend ses points [écart, hauteur absolue] */
function balaie(cl, a, b, sec, col, pied, max) { if (b - a < .03) return; var T = stations(cl, a, b, max), E = T.map(function (s) { var e = en(cl, s); return [e.x, e.y, e.z]; }), L = T.map(function (s) { var e = en(cl, s); return sec(e).map(function (p) { return pt(e, p[0], p[1]); }); }), i, k, n = L[0].length;
  for (i = 0; i < L.length - 1; i++) { var A = L[i], B = L[i + 1], c = centre(A.concat(B)), g = [E[i + 1][0] - E[i][0], E[i + 1][1] - E[i][1], E[i + 1][2] - E[i][2]], lg = Math.hypot(g[0], g[1], g[2]) || 1; versLe([g[0] / lg, g[1] / lg, g[2] / lg], E[i], T[i]); for (k = 0; k < n; k++) { var j = (k + 1) % n, t = _IFCTAG, V = [A[k], A[j], B[j], B[k]]; if (pied === k) _IFCTAG = { ty: t.ty, pied: 1 }; dos(V, c, col); _IFCTAG = t; } }
  FIL = null; dos(L[0], centre(L[1]), col); dos(L[L.length - 1], centre(L[L.length - 2]), col); }
function rect(o, w, y0, y1) { return [[o - w, y0], [o + w, y0], [o + w, y1], [o - w, y1]]; }
/* bloc droit posé en travers de l'axe : demi-largeur w autour de l'écart o, demi-épaisseur t le long de l'axe */
function bloc(e, o, w, t, y0, y1, col, pied, nu) { var g = Math.abs(y1 - y0) > 2 * w; versLe(g ? [0, 1, 0] : [e.r[0], 0, e.r[1]], [e.x, e.y, e.z], g ? 0 : e.x + e.z, e.x - e.z); var u = [-e.r[1], e.r[0]], c = function (y) { return [[-w, -t], [w, -t], [w, t], [-w, t]].map(function (q) { var p = pt(e, o, y); return [p[0] + e.r[0] * q[0] + u[0] * q[1], y, p[2] + e.r[1] * q[0] + u[1] * q[1]]; }); }; entre(c(y1), c(y0), col, pied, nu); FIL = null; }
function fut(x, z, r, y0, y1, n, col) { var c = function (y) { var L = [], i; for (i = 0; i < n; i++) { var a = (i + .5) / n * 2 * Math.PI; L.push([x + r * Math.cos(a), y, z + r * Math.sin(a)]); } return L; }; versLe([0, 1, 0], [x, y1, z], x + z, x - z); entre(c(y1), c(y0), col, 1); FIL = null; }
function partage(a, b, pas) { var n = Math.max(1, Math.ceil((b - a) / pas - 1e-6)), L = [], i; for (i = 0; i <= n; i++) L.push(a + (b - a) * i / n); return L; }
function habille(ty, cle, nat, tex) { BOISE = /^opt/.test(cle); _IFCTAG = { ty: ty }; _CURTEX = ftex(cle, tex); return fcol(cle, nat); }

/* ==================== les garde-corps ==================== */
function gardeCorps(cl, a, b, o, y, sorte, h) { if (b - a < .3 || sorte === 'aucun') return; var col, Y = function (e) { return e.y + y; }, R = function (w, y0, y1, max) { balaie(cl, a, b, function (e) { return rect(o, w, Y(e) + y0, Y(e) + y1); }, col, null, max); }, P = function (L, w, t, y1, nu) { L.forEach(function (s) { var e = en(cl, s); bloc(e, o, w, t, Y(e), Y(e) + y1, col, 0, nu || 2); }); };
  if (sorte === 'muret') { col = habille('ogc', 'opbeton', [172, 172, 166], 'beton_lisse'); R(.11, 0, h); return; }
  if (sorte === 'bois') { col = habille('ogc', 'optgc', BOIS[PROUTE.nBois] ? BOIS[PROUTE.nBois][1] : BOIS.pin[1], (BOIS[PROUTE.nBois] || BOIS.pin)[2]); P(partage(a + .05, b - .05, 1.5), .04, .04, h - .04); R(.06, h - .04, h); R(.015, h * .62, h * .62 + .09); R(.015, h * .3, h * .3 + .09); return; }
  col = habille('ogc', 'opgc', [120, 126, 130], 'acier_galva'); P(partage(a + .04, b - .04, sorte === 'lisses' ? 1.5 : 2), .03, .012, h - .03); R(.03, h - .04, h);
  if (sorte === 'lisses') { for (var k = 1; k < 5; k++) R(.01, h * k / 5 - .01, h * k / 5 + .01); return; }
  R(.015, .1, .13); P(partage(a + .1, b - .1, Math.max(.12, (b - a) / 900)), .008, .008, h - .04, 3); }

/* ==================== le pont ==================== */
function pont(cl, pr, q) {
  var Y = cl && cl.baseY, z; if (!estPont(q) || !Y || !Y.q) return; z = Y.q;
  var P = pr.P, bas = 1e9, ext = P[P.length - 1][0], yb = P[P.length - 1][1], L = cl.S[cl.n - 1], a = z.a, b = z.b, i, tg = _IFCTAG, tx = _CURTEX; P.forEach(function (p) { bas = Math.min(bas, p[1]); }); var ss = bas - q.thick / 100, tab = q.pTab / 100, prof = q.pPied / 100, haut = function (i) { return Y[i] - Y.sol[i]; }, seul = q.ouv === 'pontseul', pied = function (e, y1) { return seul ? Math.min(e.sol, y1) - prof : e.sol - prof; }; /* posé au ras des berges, un pont seul garde ses appuis */
  var ra = a, rb = b; for (i = cherche(cl.S, a); i >= 0 && haut(i) > .25; i--) ra = Math.min(ra, cl.S[i]); for (i = cherche(cl.S, b) + 1; i < cl.n && haut(i) > .25; i++) rb = Math.max(rb, cl.S[i]);
  var bet = function (ty) { return habille(ty, 'opbeton', [172, 172, 166], 'beton_lisse'); }, c = bet('otablier'), large = ext + .3, dt = Math.max(.5, ext - .6), db = Math.max(.4, dt - .8);
  /* la poutre du tablier, puis une longrine de chaque côté, qui porte le garde-corps */
  balaie(cl, a, b, function (e) { return [[-db, e.y + ss - tab], [db, e.y + ss - tab], [dt, e.y + ss], [-dt, e.y + ss]]; }, c);
  [-1, 1].forEach(function (k) { balaie(cl, ra, rb, function (e) { var o = [[k * ext, e.y + ss], [k * large, e.y + ss], [k * large, e.y + yb + .06], [k * ext, e.y + yb + .06]]; return o; }, c); });
  /* les culées, puis les murs des rampes */
  c = bet('oculee'); [[a, 1], [b, -1]].forEach(function (k) { var e = en(cl, lim(k[0] + k[1] * .5, 0, L)), y1 = e.y + ss - .002, y0 = pied(e, y1); if (y1 - y0 > .2 && (seul || y1 > e.sol - .1)) bloc(e, 0, ext + .2, .5, y0, y1, c, 1); });
  [[ra, a], [b, rb]].forEach(function (k) { var u = k[0], v = k[1]; if (v - u < .5) return; balaie(cl, u, v, function (e) { var h = e.y + ss - .004; return rect(0, ext + .2, Math.min(e.sol - prof, h - .05), h); }, c, 0); });
  /* les piles */
  if (q.pPile !== 'aucune') { c = bet('opile'); var M = partage(a, b, Math.max(2, q.pEsp / 100)); M.slice(1, -1).forEach(function (s) { var e = en(cl, s), y1 = e.y + ss - tab, y0 = pied(e, y1), h = seul ? y1 - y0 : y1 - e.sol, n, j, w, ch; if (h < .3) return; e.k = 1;
      if (q.pPile === 'voile') { w = Math.max(.5, db * .85); var t = .35, u = [-e.r[1], e.r[0]], C = function (y) { return [[-w, 0], [-w + t, -t], [w - t, -t], [w, 0], [w - t, t], [-w + t, t]].map(function (g) { return [e.x + e.r[0] * g[0] + u[0] * g[1], y, e.z + e.r[1] * g[0] + u[1] * g[1]]; }); }; entre(C(y1), C(y0), c, 1); return; }
      ch = Math.min(.9, h * .3); w = db + .25; bloc(e, 0, w, .6, y1 - ch, y1, c); n = Math.max(2, Math.round(w * 2 / 4.5) + 1); for (j = 0; j < n; j++) { var o = -w + .6 + (2 * w - 1.2) * j / (n - 1), p = pt(e, o, 0); fut(p[0], p[2], Math.min(.45, w * .3), y0, y1 - ch, 16, c); } }); }
  [-1, 1].forEach(function (k) { gardeCorps(cl, ra, rb, k * (ext + .15), yb + .06, q.pGc, q.gcH / 100); }); _IFCTAG = tg; _CURTEX = tx; }

/* ==================== le ponton ==================== */
/* carré de la distance à l'axe ; au-delà d'un bout de la voie, on n'est plus dessus */
function dist2(cl, x, z) { var m = 1e18, i, P = cl.pts, n = P.length - 2; for (i = 0; i <= n; i++) { var ux = P[i + 1][0] - P[i][0], uz = P[i + 1][1] - P[i][1], t = ((x - P[i][0]) * ux + (z - P[i][1]) * uz) / (ux * ux + uz * uz || 1), d; if (i === 0 && t < -1e-6 || i === n && t > 1 + 1e-6) continue; t = lim(t, 0, 1); d = (x - P[i][0] - ux * t) * (x - P[i][0] - ux * t) + (z - P[i][1] - uz * t) * (z - P[i][1] - uz * t); if (d < m) m = d; } return m; }
function ponton(R) {
  var q = PROUTE, h = Math.max(.3, q.nLarg / 200), B = BOIS[q.nBois] || BOIS.pin, tg = _IFCTAG, tx = _CURTEX, aire = 0, tot = 0, c, gc = q.gcH / 100; R.forEach(function (cl) { tot += cl.S[cl.n - 1]; }); var pas = .148 * Math.max(1, Math.ceil(tot / 200));
  var boite = R.map(function (cl) { var b = [1e9, 1e9, -1e9, -1e9]; cl.pts.forEach(function (p) { b = [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])]; }); return b; });
  /* sous une autre voie : elle est plus ancienne (les lames s'arrêtent à son bord), ou n'importe laquelle (le garde-corps s'ouvre) */
  function pris(ti, x, z, r, toutes) { for (var k = 0; k < (toutes ? R.length : ti); k++) { var b = boite[k]; if (k === ti || x < b[0] - r || x > b[2] + r || z < b[1] - r || z > b[3] + r) continue; if (dist2(R[k], x, z) < r * r) return true; } return false; }
  R.forEach(function (cl, ti) { var L = cl.S[cl.n - 1], n = Math.max(1, Math.round(L / pas)), w = L / n, i, k; aire += L * 2 * h;
    c = habille('olame', 'optbois', B[1], B[2]);
    for (i = 0; i < n; i++) { var e = en(cl, i * w + .004), f = en(cl, (i + 1) * w - .004), g = [-h, h]; if (ti) { var N = 16, d = -1, der = -1; for (k = 0; k <= N; k++) { var o = -h + 2 * h * k / N, p = pt(e, o, 0), r = pt(f, o, 0); if (!pris(ti, p[0], p[2], h) && !pris(ti, r[0], r[2], h)) { if (d < 0) d = k; der = k; } } if (d < 0 || der - d < 1) continue; g = [-h + 2 * h * d / N, -h + 2 * h * der / N]; }
      versLe([e.r[0], 0, e.r[1]], [e.x, e.y, e.z], 0, i * w);
      entre([pt(e, g[0], e.y), pt(e, g[1], e.y), pt(f, g[1], f.y), pt(f, g[0], f.y)], [pt(e, g[0], e.y - .04), pt(e, g[1], e.y - .04), pt(f, g[1], f.y - .04), pt(f, g[0], f.y - .04)], c); FIL = null; }
    /* départ d'une branche : la charpente commence au bord de la voie qui la porte */
    var a0 = 0, b0 = L; if (ti) { var A = function (s) { var e = en(cl, s); return pris(ti, e.x, e.z, h); }; while (a0 < L && A(a0)) a0 += .1; while (b0 > a0 && A(b0)) b0 -= .1; if (b0 - a0 < .4) return; }
    c = habille('opieu', 'optpieu', [112, 92, 70], 'bois_vieilli'); var ob = h - .14, O = h > .9 ? [-ob, 0, ob] : [-ob, ob]; O.forEach(function (o) { balaie(cl, a0, b0, function (e) { return rect(o, .04, e.y - .24, e.y - .042); }, c); });
    partage(a0 + Math.min(.3, L * .1), b0 - Math.min(.3, L * .1), Math.max(1, q.nEsp / 100)).forEach(function (s) { var e = en(cl, s), y0 = e.y - Math.max(.5, q.nPied / 100); bloc(e, 0, h - .03, .06, e.y - .42, e.y - .24, c); [-ob, ob].forEach(function (o) { var p = pt(e, o, 0); fut(p[0], p[2], .1, y0, e.y - .245, 8, c); }); });
    /* garde-corps : ouvert au droit des branches */
    [1, -1].forEach(function (k) { if (q.nGc === 'aucun' || q.nGc === 'gauche' && k < 0 || q.nGc === 'droite' && k > 0) return; var s, d = null, m = Math.max(1, Math.ceil(L / .1)), i, o = k * (h - .06); for (i = 0; i <= m + 1; i++) { s = L * Math.min(i, m) / m; var e = en(cl, s), p = pt(e, o, 0), libre = i <= m && !pris(ti, p[0], p[2], h + .02, 1); if (libre && d === null) d = s; if (!libre && d !== null) { gardeCorps(cl, d, i > m ? L : Math.max(d, s - L / m), o, 0, 'bois', gc); d = null; } } });
  }); _IFCTAG = tg; _CURTEX = tx; return aire; }

/* ==================== les réglages ==================== */
var avant = 0; /* longueur de la route avant que le choix « Pont » ne l'allonge : rendue si l'on change d'avis sans y avoir touché */
function choisit(P, id) { if (P.ouv === 'pont' && id !== 'pont') { if (avant && P.length === 15000) P.length = avant; avant = 0; } if (id !== 'pont' || P.ouv === 'pont') return; var o = P.ouv, L; P.ouv = 'route'; avant = 0; if (P.trace === 'droit' && P.length < 8000) { avant = P.length; P.length = 15000; } try { var cl = routeCenterline(); L = cl.S[cl.n - 1] * 100; } catch (e) { L = P.length; } P.ouv = o; var lon = Math.round(Math.min(4000, L * .35) / 50) * 50; P.pLon = Math.max(200, lon); P.pDeb = Math.max(0, Math.round((L - P.pLon) / 100) * 50); }
function raide(P, v) { try { var cl = routeCenterline(), z = cl.baseY.q, m = Math.max(z.p0, z.p1) * 100; return z.H && m > v + .5 ? '→ ' + Math.round(m) + ' %' : ''; } catch (e) { return ''; } }
function groupes(P, G) {
  try { updateDims(); } catch (e) {} /* un bouton de choix ne rafraîchit pas les cotes affichées */
  var s = function (label, key, min, max, step, unit) { return { type: 'slider', label: label, unit: unit || 'cm', key: key, min: min, max: max, step: step }; }, t = [{ title: 'Ouvrage', fields: [{ type: 'choice', key: 'ouv', pick: function (id) { choisit(P, id); }, options: [{ id: 'route', l: 'Route' }, { id: 'pont', l: 'Pont sur la route' }, { id: 'pontseul', l: 'Pont seul' }, { id: 'ponton', l: 'Ponton' }] }] }], gh = s('Hauteur du garde-corps', 'gcH', 80, 140, 1);
  if (estPont(P)) { var pe = s('Pente des rampes', 'pPente', 2, 15, .5, '%'); pe.suffix = function (v) { return raide(P, v); };
    t.push({ title: 'Pont', fields: P.ouv === 'pontseul' ? [s('Hauteur du pont', 'pHaut', 0, 2000, 10), { type: 'note', text: 'Le pont occupe tout le tracé, sans rampes : sa longueur se règle dans « Tracé ». Posez-le où vous voulez dans la scène.' }] : [s('Début du pont', 'pDeb', 0, 30000, 50), s('Longueur du pont', 'pLon', 200, 30000, 50), s('Hauteur du pont', 'pHaut', 0, 2000, 10), pe, { type: 'note', text: 'Le pont suit le tracé de la voie principale. Les rampes se raidissent si la route est trop courte.' }] },
      { title: 'Tablier et piles', fields: [s('Épaisseur du tablier', 'pTab', 20, 300, 5), { type: 'choice', label: 'Piles', key: 'pPile', options: [{ id: 'rond', l: 'Colonnes rondes' }, { id: 'voile', l: 'Voile plein' }, { id: 'aucune', l: 'Aucune pile' }] }].concat(P.pPile === 'aucune' ? [] : [s('Espacement des piles', 'pEsp', 400, 6000, 50)]).concat([s('Fondation sous le sol', 'pPied', 0, 2000, 10)]) },
      { title: 'Garde-corps du pont', fields: [{ type: 'choice', key: 'pGc', options: [{ id: 'barreaux', l: 'À barreaux' }, { id: 'lisses', l: 'À lisses' }, { id: 'muret', l: 'Muret béton' }, { id: 'aucun', l: 'Aucun' }] }].concat(P.pGc === 'aucun' ? [] : [gh]) }); return t.concat(G); }
  if (P.ouv === 'ponton') { t.push({ title: 'Plancher du ponton', fields: [s('Largeur du ponton', 'nLarg', 60, 1000, 10), s('Hauteur du plancher', 'nHaut', -100, 600, 5), { type: 'choice', label: 'Bois', key: 'nBois', options: Object.keys(BOIS).map(function (k) { return { id: k, l: BOIS[k][0] }; }) }, { type: 'note', text: 'Une branche du réseau donne un ponton en T.' }] },
      { title: 'Pieux', fields: [s('Espacement des pieux', 'nEsp', 100, 800, 10), s('Longueur des pieux', 'nPied', 50, 1500, 10), { type: 'note', text: 'Dans le décor Bord de mer, les pieux descendent d’eux-mêmes jusqu’au fond.' }] },
      { title: 'Garde-corps du ponton', fields: [{ type: 'choice', key: 'nGc', options: [{ id: 'aucun', l: 'Aucun' }, { id: 'gauche', l: 'À gauche' }, { id: 'droite', l: 'À droite' }, { id: 'deux', l: 'Des deux côtés' }] }].concat(P.nGc === 'aucun' ? [] : [gh]) }); return t.concat(G.filter(function (g) { return g.title === 'Tracé' || g.title === 'Profil en long'; })); }
  return t.concat(G); }
function finis(L) { var o = typeof PROUTE === 'undefined' ? '' : PROUTE.ouv; return o === 'pont' || o === 'pontseul' ? L.concat([{ id: 'opbeton', l: 'Béton du pont' }, { id: 'opgc', l: 'Garde-corps' }]) : o === 'ponton' ? [{ id: 'optbois', l: 'Lames' }, { id: 'optpieu', l: 'Pieux et charpente' }, { id: 'optgc', l: 'Garde-corps' }] : L; }

/* ==================== l'export IFC ==================== */
var IFC = { otablier: ['Tablier', 'IFCSLAB', ',$,.FLOOR.'], opile: ['Piles', 'IFCCOLUMN', ',$,.COLUMN.'], oculee: ['Culees et murs de rampe', 'IFCWALL', ',$,.NOTDEFINED.'], ogc: ['Garde-corps', 'IFCRAILING', ',$,.GUARDRAIL.'], olame: ['Lames', 'IFCSLAB', ',$,.FLOOR.'], opieu: ['Pieux et charpente', 'IFCCOLUMN', ',$,.COLUMN.'] };
function ifc(faces, nom, ty, lib) { var d = IFC[ty]; return d ? [faces, nom + ' - ' + d[0], 'Ouvrage', d[1], d[2]] : [faces, nom + ' - ' + lib, 'Voirie', 'IFCSLAB', ',$,.BASESLAB.']; }

window.BPO_ponton = { cote: cote, coteBr: coteBr, pont: pont, ponton: ponton, groupes: groupes, finis: finis, ifc: ifc, place: place };
})();
