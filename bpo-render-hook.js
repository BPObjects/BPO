/* ============================================================================
   BPO — pont d'intégration du moteur path tracing dans le viewer
   ----------------------------------------------------------------------------
   Ajoute un bouton « Rendu photo » sur le viewer. Au clic :
     - extrait la scène courante (faces FC -> triangles + matériaux),
     - lit la caméra (cam) et le ciel/soleil (PREFS / WGL),
     - lance BPO_RT (WebGPU) en surimpression, convergence progressive,
     - panneau : échantillons, export PNG, fermer.
   Aucune dépendance interne à app.html au-delà des globales lues.
   Repli : si WebGPU absent, message clair (le viewer WebGL reste dispo).
   ============================================================================ */
(function () {
  'use strict';
  if (typeof window === 'undefined') return;

  function srgb2lin(c) { return Math.pow(Math.max(0, Math.min(1, c)), 2.2); }
  function hexOr(fn, val, dflt) { try { var r = fn && fn(val); return (r && r.length === 3) ? r : dflt; } catch (e) { return dflt; } }

  /* ---- faces courantes : en mode Scène, on assemble tous les éléments
     (instanceFaces reconstruit chacun en coordonnées monde) ; sinon FC. ---- */
  function balance(M) {
    var P = function (p) { return [M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12], M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13], M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14]]; }, N = function (n) { return [M[0] * n[0] + M[4] * n[1] + M[8] * n[2], M[1] * n[0] + M[5] * n[1] + M[9] * n[2], M[2] * n[0] + M[6] * n[1] + M[10] * n[2]]; };
    return function (f) { var o = Object.assign({}, f); o.verts = f.verts.map(P); if (f.n) o.n = N(f.n); if (f.vn) o.vn = f.vn.map(N); if (f._svn) o._svn = f._svn.map(N); return o; };
  }
  /* route posée : chaque face reçoit son genre et sa place par rapport à l'axe (bpo-prairie.js), comme dans la vue */
  function poseVoie(it, fs) {
    var A = DECOR.prairie, axe = A.axes(it.params), M = scnModel(it); if (!axe) return;
    fs.forEach(function (f) { if (f.al != null && f.al < 0.98 || f.veg || f.opq) return; var g = A.genre(f); if (!g) return;
      var V = f.verts.map(function (p) { var x = p[0] - M[12], y = p[1] - M[13], z = p[2] - M[14]; return [M[0] * x + M[1] * y + M[2] * z, M[4] * x + M[5] * y + M[6] * z, M[8] * x + M[9] * y + M[10] * z]; });
      var r = axe.face(V, g); f._voie = { g: g, p: r.p, v: r.v }; });
  }
  function gatherFaces() {
    try {
      if (typeof MODE !== 'undefined' && MODE === 'scene' &&
          typeof SCENE !== 'undefined' && SCENE.instances && SCENE.instances.length &&
          typeof instanceFaces === 'function') {
        var out = [];
        for (var i = 0; i < SCENE.instances.length; i++) {
          var in1 = DECOR ? sansPlantes(SCENE.instances[i]) : SCENE.instances[i]; if (!in1) continue;   /* décor : les plantes viennent du lot de feuillage */
          var fs; try { fs = instanceFaces(in1); } catch (e) { fs = null; }
          if (fs && DECOR && DECOR.prairie && in1.mode === 'route') try { poseVoie(in1, fs); } catch (e) { console.warn('[rendu] route détaillée :', e && e.message); }
          var bal = fs && DECOR && DECOR.flotte && DECOR.flotte.get(SCENE.instances[i]); if (bal) fs = fs.map(balance(bal));   /* bateau à flot : même balancement que la vue (ancreMer) */
          if (fs) for (var k = 0; k < fs.length; k++) out.push(fs[k]);
        }
        if (out.length || DECOR) return out;
      }
    } catch (e) {}
    if (DECOR) return [];                                      /* plante vue seule : elle est dans le lot */
    return (typeof FC !== 'undefined' && FC) ? FC : [];
  }

  /* ==== DÉCOR DE LA SCÈNE (24/12/2026, demande AL : « on a changé la scène et la végétation, render ne suit pas ») ====
     bpo-ambiance.js donne ce que montre la vue (BPO_ambiance.rendu) : soleil, ciel, terrain, bâtiments, plantes,
     percements, eau. On en fait des lots compacts pour le moteur. DECOR = null : rendu classique, inchangé. */
  var DECOR = null, DECOR_NON = false, CIEL_ATTENTE = null, TUILES_VEG = null;
  function lin3(r, g, b) { return [Math.pow(Math.max(0, r), 2.2), Math.pow(Math.max(0, g), 2.2), Math.pow(Math.max(0, b), 2.2)]; }
  /* les 16 cases de feuillage -> tuiles 512 : nuance et pente en couleur, découpe en alpha */
  function tuilesVeg() {
    if (TUILES_VEG) return TUILES_VEG;
    var out = [];
    for (var k = 0; k < 16; k++) {
      var d = window.BPO_vegetation.caseSeule(k, 512);
      for (var i = 0; i < d.length; i += 4) { var a = d[i]; d[i] = d[i + 1]; d[i + 1] = d[i + 2]; d[i + 2] = d[i + 3]; d[i + 3] = a > 150 ? 255 : a < 64 ? 0 : (a - 64) * 255 / 86; }
      out.push({ data: d, w: 512, h: 512 });
    }
    return (TUILES_VEG = out);
  }
  function sansPlantes(i) {
    if (!i) return null; if (i.mode === 'vegetation') return null;
    if (!(i.group && i.children)) return i;
    var ch = i.children.map(sansPlantes).filter(Boolean); if (!ch.length) return null;
    return (ch.length === i.children.length && ch.every(function (c, k) { return c === i.children[k]; })) ? i : Object.assign({}, i, { children: ch });
  }
  function lot(n, mat, avec) { return { n: n, mat: mat, p: new Float32Array(n * 9), vn: avec.vn ? new Float32Array(n * 9) : null, uv: avec.uv ? new Float32Array(n * 6) : null, col: avec.col ? new Float32Array(n * 3) : null }; }
  function smooth(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  /* masque de la vue adouci sur 90 cm : (x, z) → 0 à 1 */
  function adoucit(m) {
    if (!m || !m.bb || !m.c) return null; var b = m.bb, W = Math.max(4, Math.min(512, Math.round(b[2] / 0.45))), H = Math.max(4, Math.min(512, Math.round(b[3] / 0.45))), c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(m.c, 0, 0, W, H); var d = g.getImageData(0, 0, W, H).data, L = function (i, j) { return i < 0 || j < 0 || i >= W || j >= H ? 0 : d[(j * W + i) * 4] / 255; };
    var f = function (x, z) { var u = (x - b[0]) / b[2] * W - 0.5, v = (z - b[1]) / b[3] * H - 0.5; if (u < -1 || v < -1 || u > W || v > H) return 0; var i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j; return (L(i, j) * (1 - s) + L(i + 1, j) * s) * (1 - t) + (L(i, j + 1) * (1 - s) + L(i + 1, j + 1) * s) * t; }; f.c = c; return f;
  }
  /* accotement : un masque plus large que t (percements, dans le rouge), avec les voiries adoucies dans le vert ; t inchangé sans voirie */
  function verdit(t, acc) {
    var f = adoucit(acc); if (!f) return t; var W = f.c.width, H = f.c.height, a = acc.bb, d = f.c.getContext('2d').getImageData(0, 0, W, H).data, m = [W, H, -1, -1], i, j;
    for (j = 0; j < H; j++) for (i = 0; i < W; i++) if (d[(j * W + i) * 4] > 2) { m[0] = Math.min(m[0], i); m[1] = Math.min(m[1], j); m[2] = Math.max(m[2], i); m[3] = Math.max(m[3], j); } if (m[2] < 0) return t;
    var b = [a[0] + (m[0] - 1) / W * a[2], a[1] + (m[1] - 1) / H * a[3], a[0] + (m[2] + 2) / W * a[2], a[1] + (m[3] + 2) / H * a[3]]; if (t) b = [Math.min(b[0], t.bb[0]), Math.min(b[1], t.bb[1]), Math.max(b[2], t.bb[0] + t.bb[2]), Math.max(b[3], t.bb[1] + t.bb[3])];
    var L = b[2] - b[0], P = b[3] - b[1], S = Math.max(1024, Math.min(3072, Math.ceil(Math.max(L, P) / 0.04))), c = document.createElement('canvas'); c.width = c.height = S; var g = c.getContext('2d', { willReadFrequently: true }), pose = function (q, r) { g.drawImage(q, (r[0] - b[0]) / L * S, (r[1] - b[1]) / P * S, r[2] / L * S, r[3] / P * S); };
    var v = document.createElement('canvas'); v.width = W; v.height = H; var k = v.getContext('2d'); k.drawImage(f.c, 0, 0); k.globalCompositeOperation = 'multiply'; k.fillStyle = '#0f0'; k.fillRect(0, 0, W, H);
    g.fillStyle = '#000'; g.fillRect(0, 0, S, S); if (t) pose(t.c, t.bb); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#f00'; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'lighter'; pose(v, a);
    return Object.assign({}, t || {}, { c: c, g: g, bb: [b[0], b[1], L, P] });
  }
  /* lots du décor ; mats reçoit les matières (mode = numéro lu par le shader), couche0 = première couche des tuiles de feuillage */
  function lotsDecor(D, mats, couche0, natL) {   /* natL : première couche des écorces et roches + 1, 0 si elles manquent */
    var B = [], g = 4242, rnd = function () { g = (g * 1664525 + 1013904223) >>> 0; return g / 4294967296; };
    var mat = function (mode, opt) { mats.push(Object.assign({ albedo: [0.2, 0.2, 0.2], metal: 0, rough: 0.9, alpha: 1, ior: 1.5, emissive: [0, 0, 0], mode: mode }, opt || {})); return mats.length - 1; };
    /* maillages du décor : 11 flottants par sommet (position, normale, couleur, matière, occlusion) */
    var MODE = { 5: 8, 6: 9, 7: 10, 8: 11, 9: 12 }, idM = {};
    D.mailles.concat(D.effaces ? [D.effaces] : []).forEach(function (d) { var ef = d === D.effaces;   /* bâtiment effacé devant l'œil : leafLayer -9, ignoré du regard, pas du soleil */
      var par = {}, i; for (i = 0; i + 32 < d.length; i += 33) { var u9 = Math.round(d[i + 9]), m = MODE[u9] || 12; if (u9 === 8 || u9 === 9) m = Math.round((m + Math.max(0, d[i + 9] - u9)) * 100) / 100; else if (u9 === 6) m = Math.round((m + Math.max(0, d[i + 9] - u9)) * 1000) / 1000; (par[m] = par[m] || []).push(i); }
      Object.keys(par).forEach(function (m) {
        var kM = ef ? m + 'e' : m; if (idM[kM] == null) idM[kM] = mat(+m, ef ? { leafLayer: -9 } : +m === 8 ? { alpha: 0.9 } : natL && (+m >= 9 && +m < 9.5 || +m === 12.45) ? { leafLayer: natL } : null); /* le relief ne porte pas d'ombre, comme dans la vue */ var L = par[m], b = lot(L.length, idM[kM], { vn: 1, col: 1 });
        L.forEach(function (o, t) { for (var v = 0; v < 3; v++) for (var k = 0; k < 3; k++) { b.p[t * 9 + v * 3 + k] = d[o + v * 11 + k]; b.vn[t * 9 + v * 3 + k] = d[o + v * 11 + 3 + k]; } b.col.set(lin3(d[o + 6], d[o + 7], d[o + 8]), t * 3); });
        B.push(b);
      });
    });
    /* décor sculpté (bpo-decor.js) : relief et plans d'eau, couleurs déjà rangées par sommet */
    if (D.perso) { var T5 = D.perso, b5 = lot(T5.n, mat(8, { alpha: 0.9 }), { vn: 1, col: 1 }); b5.p.set(T5.p); b5.vn.set(T5.vn); b5.col.set(T5.col); B.push(b5);
      if (T5.eau.length) { var be = lot(T5.eau.length / 9, mat(13, { albedo: [0.5, 0.7, 0.8], rough: 0.05, alpha: 0.25, ior: 1.33 }), {}); be.p.set(T5.eau); B.push(be); } }
    if (D.mer.length) { var bm = lot(D.mer.length / 9, mat(14), {}); bm.p.set(D.mer); B.push(bm); }
    if (D.mousse && D.mousse.length) { var bq = lot(D.mousse.length / 9, mat(0, { albedo: [0.86, 0.89, 0.91], rough: 0.95 }), {}); bq.p.set(D.mousse); B.push(bq); }   /* surfeur : gouttes et écume de sa vague */
    /* plantes : cartes de feuillage, plus ou moins nombreuses selon la distance, comme dans la vue */
    var LOD = [1, 0.55, 0.22], MAX = 300000, tot = 0, L2 = [], nT = 0, o = D.oeil;
    var gazon = RENDER_GRASS_R > 0 && D.dec < 9 && D.dec !== 3 && o[1] < 40 && !(window.PREFS && PREFS.grass === 0), brinsV = gazon && D.prairie && !D.perso && D.prairie.photo, touf = [];
    D.plantes.forEach(function (P) { if (P.oyat && brinsV) { touf = touf.concat(P.l); return; } P.l.forEach(function (a) {
      var d = Math.hypot(a[0] - o[0], a[1] + a[6] * 0.5 - o[1], a[2] - o[2]) / Math.max(1.5, a[6]), q = P.entier === 2 ? 1 : LOD[d < 4.5 ? 0 : d < 12 ? 1 : 2];
      tot += P.cartes.length * q; var T0 = P.loin && d > 9 ? P.loin : P.tronc; nT += T0.length / 33; L2.push([P, a, q, 0, T0]); }); });
    var part = Math.min(1, MAX / Math.max(1, tot)), nF = D.feu.length / 12, nC = nF;
    L2.forEach(function (e) { e[2] = e[0].entier === 2 ? 1 : Math.max(e[0].entier ? 0.3 : 0.02, e[2] * part); e[3] = Math.min(e[0].cartes.length, Math.max(1, Math.round(e[0].cartes.length * e[2]))); nC += e[3]; });
    /* troncs : un lot par écorce (6 à 6,3) */
    var nG = {}, bts = {}, its = {}; var cpt = new Map(), g9De = function (T, i) { return Math.round((3 + T[i + 9]) * 1000) / 1000; };   /* une plante peut mêler écorce et feuilles (bpo-flore.js) */
    L2.forEach(function (e) { var T = e[4], c = cpt.get(T), g; if (!c) { c = {}; for (var i = 0; i + 32 < T.length; i += 33) { g = g9De(T, i); c[g] = (c[g] || 0) + 1; } cpt.set(T, c); } for (g in c) nG[g] = (nG[g] || 0) + c[g]; });
    Object.keys(nG).forEach(function (g9) { if (idM[g9] == null) idM[g9] = mat(+g9, natL ? { leafLayer: natL } : null); bts[g9] = lot(nG[g9], idM[g9], { vn: 1, col: 1 }); its[g9] = 0; });
    var par = []; for (var t0 = 0; t0 < 16; t0++) par.push([]);
    /* une carte : centre, demi-taille, normale d'ensemble, rotation, couleur, type. Tournée à moitié vers l'œil, à moitié au hasard. */
    function carte(x, y, z, t, nx, ny, nz, r, cr, cg, cb, ty) {
      var fx, fy, fz;
      if (ty === 7 || ty > 13) { /* rameau d'épicéa, fronde de fougère : la « normale » est la direction de la branche, la carte se couche le long d'elle */
        var ln = Math.hypot(nx, ny, nz) || 1, ax = nx / ln, ay = ny / ln, az = nz / ln, gx = o[0] - x, gy = o[1] - y, gz = o[2] - z, lg = Math.hypot(gx, gy, gz) || 1; gx = gx / lg + (rnd() - 0.5) * 0.9; gy = gy / lg + (rnd() - 0.5) * 0.9; gz = gz / lg + (rnd() - 0.5) * 0.9;
        var bx = gy * az - gz * ay, by = gz * ax - gx * az, bz = gx * ay - gy * ax, lb = Math.hypot(bx, by, bz) || 1, tb = t * 0.62 / lb, mx = nx * 0.62, my = 0.62, mz = nz * 0.62, lm = Math.hypot(mx, my, mz);
        par[ty].push(x, y, z, ax * t, ay * t, az * t, bx * tb, by * tb, bz * tb, mx / lm, my / lm, mz / lm, cr, cg, cb); return; }
      if (ty === 4) { var aa = rnd() * 6.2832; fx = Math.cos(aa); fy = 0.06; fz = Math.sin(aa); }
      else { var ex = o[0] - x, ey = o[1] - y, ez = o[2] - z, le = Math.hypot(ex, ey, ez) || 1; fx = ex / le * 0.9 + nx * 0.3 + (rnd() - 0.5) * 1.3; fy = ey / le * 0.9 + ny * 0.3 + (rnd() - 0.5) * 1.1; fz = ez / le * 0.9 + nz * 0.3 + (rnd() - 0.5) * 1.3; }
      var lf = Math.hypot(fx, fy, fz) || 1; fx /= lf; fy /= lf; fz /= lf;
      var ux = fz, uz = -fx, lu = Math.hypot(ux, uz) || 1; ux /= lu; uz /= lu;              /* u = Y x f */
      var vx = fy * uz, vy = fz * ux - fx * uz, vz = -fy * ux, c = Math.cos(r) * t, s2 = Math.sin(r) * t;   /* v = f x u */
      par[ty].push(x, y, z, ux * c + vx * s2, vy * s2, uz * c + vz * s2, vx * c - ux * s2, vy * c, vz * c - uz * s2, nx, ny, nz, cr, cg, cb);
    }
    L2.forEach(function (e) {
      var P = e[0], a = e[1], n = e[3], k = Math.abs(a[3]), c = a[4], s2 = a[5], G = Math.pow(e[2], -0.42), T = e[4], i, v, g9, bt, it;
      for (i = 0; i < n; i++) { var q = P.cartes[i], x = q[0] * k, z = q[2] * k, ty = Math.floor(q[11]), w = Math.pow(q[8], 2.2), w1 = Math.pow(q[9], 2.2), w2 = Math.pow(q[10], 2.2);
        carte(a[0] + c * x + s2 * z, a[1] + q[1] * k, a[2] - s2 * x + c * z, q[3] * k * G, c * q[4] + s2 * q[6], q[5], -s2 * q[4] + c * q[6], q[7], w, w1, w2, ty); }
      for (i = 0; i + 32 < T.length; i += 33) { g9 = g9De(T, i); bt = bts[g9]; it = its[g9]++; for (v = 0; v < 3; v++) { var h = i + v * 11, j = it * 9 + v * 3;
          bt.p[j] = (c * T[h] + s2 * T[h + 2]) * k + a[0]; bt.p[j + 1] = T[h + 1] * k + a[1]; bt.p[j + 2] = (-s2 * T[h] + c * T[h + 2]) * k + a[2];
          bt.vn[j] = c * T[h + 3] + s2 * T[h + 5]; bt.vn[j + 1] = T[h + 4]; bt.vn[j + 2] = -s2 * T[h + 3] + c * T[h + 5]; }
        bt.col.set(lin3(T[i + 6], T[i + 7], T[i + 8]), it * 3); }
    });
    for (var f = 0; f < nF; f++) { var F = D.feu, h2 = f * 12, cc = lin3(F[h2 + 8], F[h2 + 9], F[h2 + 10]); carte(F[h2], F[h2 + 1], F[h2 + 2], F[h2 + 3], F[h2 + 4], F[h2 + 5], F[h2 + 6], F[h2 + 7], cc[0], cc[1], cc[2], F[h2 + 11] < 1 ? 0 : 2); }
    Object.keys(bts).forEach(function (g9) { if (its[g9]) { bts[g9].n = its[g9]; B.push(bts[g9]); } });
    var UV = [0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0], CO = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    par.forEach(function (d, ty) { var n = d.length / 15; if (!n) return; var b = lot(n * 2, mat(6, { leafLayer: couche0 + ty + 1, rough: (ty === 7 || ty > 13 ? 0.5 : 0.9) + ty * 0.001 /* la case, lue par le moteur */ }), { vn: 1, uv: 1, col: 1 });
      for (var i = 0; i < n; i++) { var q = i * 15, w = i * 18; for (var v = 0; v < 6; v++) for (var k = 0; k < 3; k++) { b.p[w + v * 3 + k] = d[q + k] + CO[v][0] * d[q + 3 + k] + CO[v][1] * d[q + 6 + k]; b.vn[w + v * 3 + k] = d[q + 9 + k]; }
        b.uv.set(UV, i * 12); b.col[i * 6] = b.col[i * 6 + 3] = d[q + 12]; b.col[i * 6 + 1] = b.col[i * 6 + 4] = d[q + 13]; b.col[i * 6 + 2] = b.col[i * 6 + 5] = d[q + 14]; }
      B.push(b); });
    /* herbe : les brins mêmes de la vue (même tampon, mêmes nappes, même herbe haute que VS_BLADE) ; rien dans l'emprise des objets, les bassins, la rue ou la plage */
    if (gazon) {
      var px = function (m) { if (!m) return null; var W = m.c.width, d = m.g.getImageData(0, 0, W, W).data, b = m.bb; return function (x, z) { var u = (x - b[0]) / b[2], v = (z - b[1]) / b[3]; return u > 0 && v > 0 && u < 1 && v < 1 && d[((v * W | 0) * W + (u * W | 0)) * 4] > 76; }; };
      var surPied = px(D.pied), surTrou = px(D.trou), detail = brinsV && D.prairie.photo(D, { touffes: touf, max: D.low ? 220000 : 760000, rayon: RENDER_GRASS_R, low: D.low, dessus: surPied, trou: surTrou, flou: adoucit(D.pied), voie: adoucit(D.acc) });
      if (detail) { detail.forEach(function (l, i) { if (l.n) { l.mat = mat(7, i ? { alpha: 0.9 } : null);   /* 0.9 : ne porte pas d'ombre */ B.push(l); } }); return B; }
      var k0 = Math.max(0, 1 - 12 / Math.max(12, Math.hypot(o[0] - D.cible[0], o[1] - D.cible[1], o[2] - D.cible[2]))) * 0.9, k0 = D.dec === 4 || D.dec === 5 || D.dec === 6 ? Math.max(k0, 1 - 10 / Math.max(10, Math.hypot(o[0] - D.cible[0], o[1] - D.cible[1], o[2] - D.cible[2]))) : k0, /* décors BORD DE MER, MONTAGNE et FORÊT : comme la vue */ X0 = D.cible[0] + (o[0] - D.cible[0]) * k0, Z0 = D.cible[2] + (o[2] - D.cible[2]) * k0;
      var NP = RENDER_GRASS_R >= 90 ? D.nappes : D.nappes.slice(0, 1), T8 = D.brins, haute = D.dec === 0 || (D.dec > 3 && D.dec < 7);
      var bh = lot(NP.reduce(function (s, n) { return s + n[0]; }, 0) * 3, mat(7, { alpha: 0.9 }), { vn: 1, col: 1 }), w3 = 0;
      NP.forEach(function (np) { var C4 = np[1], ap = np[2], enrg = function (v, c) { v = (v * C4[0] - c) % C4[0]; return (v < 0 ? v + C4[0] : v) - C4[0] / 2 + c; };
      for (var ib = 0; ib < np[0]; ib++) {
        var i8 = ib * 8, x = enrg(T8[i8], X0), z = enrg(T8[i8 + 2], Z0), dz0 = Math.hypot(x - X0, z - Z0), av = T8[i8 + 4], pe = T8[i8 + 5], to = T8[i8 + 6], qx = x - D.cen[0], qz = z - D.cen[1];
        var H = T8[i8 + 3] * C4[3] * (1 - smooth(C4[1], C4[2], dz0)) * smooth(ap[0], ap[1], dz0);
        if (D.herbe && H >= 0.004) H *= D.herbe(x, z);
        if (H < 0.004) continue;
        if (haute) H *= 1 + 2.1 * smooth(0.42, 0.72, D.vn(x * 0.23 + 5, z * 0.23 + 5) * 0.7 + D.vn(x * 0.9, z * 0.9) * 0.3);
        if ((surPied && surPied(x, z)) || (surTrou && surTrou(x, z))) continue;
        if (D.dec === 2 && Math.max(Math.abs(qx), Math.abs(qz)) - (D.flat - 14) > 5.6) continue;
        if (D.dec === 4 && D.cote(qx, qz) > -7) continue;
        if (D.dec > 5 && Math.hypot(qx, qz) > D.flat - (D.dec === 7 ? 8 : -6)) continue;
        var y = D.relief(x, z) - 0.03, dx = Math.cos(av), dz = Math.sin(av), W1 = 0.0065 * (1 + Math.hypot(o[0] - x, o[1] - y, o[2] - z) * 0.16), lx = dx * pe * H + 0.05 * H, lz = dz * pe * H + 0.03 * H;
        var pt = function (k, c2) { var w4 = c2 * W1 * (1 - k * 0.92); return [x + lx * k * k - dz * w4, y + H * k * (1 - 0.22 * k * pe), z + lz * k * k + dx * w4]; }, p0 = pt(0, -1), p1 = pt(0, 1), p2 = pt(0.6, -1), p3 = pt(0.6, 1), p4 = pt(1, 0), nl = 1 / Math.hypot(dx * 0.45, 1, dz * 0.45), N3 = [dx * 0.45 * nl, nl, dz * 0.45 * nl];
        [[p0, p1, p3], [p0, p3, p2], [p2, p3, p4]].forEach(function (T3) { for (var v = 0; v < 3; v++) { bh.p.set(T3[v], w3 * 9 + v * 3); bh.vn.set(N3, w3 * 9 + v * 3); } var se = D.dec === 4 ? 0.25 + 0.65 * (to * 7.3 % 1) : 0; bh.col[w3 * 3] = (0.075 + 0.060 * to) * (1 - se) + 0.200 * se; bh.col[w3 * 3 + 1] = (0.115 + 0.050 * to) * (1 - se) + 0.172 * se; bh.col[w3 * 3 + 2] = (0.024 + 0.018 * to) * (1 - se) + 0.072 * se; w3++; });
      } });
      if (w3) { bh.n = w3; B.push(bh); }
    }
    return B;
  }
  /* lumière du décor : soleil (direction, couleur), ciel, étalonnage. force = curseur ☀ (1 = comme la vue) */
  function envDecor(D) {
    var C = D.ciel, t = D.trou;
    return { sunDir: D.dir.slice(), sunColor: C.sun, sunIntensity: 1, sunAngle: 0.008, skyTop: C.zen, skyHor: C.hor, skyGround: [0, 0, 0], skyInt: 1, expo: 1, warm: 0,
      amb: { glow: C.glow, ex: C.ex, lamp: C.lamp, tv: D.tv, te: D.te, eau: D.eau, flat: D.flat, dec: D.perso ? 5.32 + 0.06 * D.loin : D.relief5 ? 5.25 : D.dec, cen: D.cen, coupe: D.effaces ? 1 : 0, herbe: D.prairie && !D.perso && D.dec < 8 ? (D.prairie.GENRES[D.dec] || [-1, 0, 0, 0]) : null, trou: t ? t.bb : null, nua: D.nuages ? 1 : 0, etal: D.etal || null, pell: D.pell || 0 } };
  }

  /* VOIRIE SOUS LA PELOUSE (28/12/2026). Une chaussée descend sous le sol vers ses bords (dévers) : au rendu, la pelouse est ouverte à son
     emprise, par le masque des bassins dans un décor, par la géométrie sinon. Le programme de la carte graphique ne change pas : un second
     parcours, ou un test de plus dans le sien, divisait la vitesse par deux. Un petit talus de terre ferme le bord des voies sans trottoir. */
  function voirieDe(Q, trous, ySol) {
    var b = [1e9, 1e9, -1e9, -1e9], tout = Q.map(function (q) { return q.map(function (p) { return [p[0], p[2]]; }); }).concat(trous || []);
    tout.forEach(function (q) { q.forEach(function (p) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); }); });
    b = [b[0] - 1, b[1] - 1, b[2] + 1, b[3] + 1];
    var W = b[2] - b[0], D = b[3] - b[1], S = Math.max(1024, Math.min(3072, Math.ceil(Math.max(W, D) / 0.04))), pas = Math.max(W, D) / S;
    var c = document.createElement('canvas'); c.width = c.height = S; var g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.fillStyle = '#fff';
    tout.forEach(function (q) { g.beginPath(); q.forEach(function (p, i) { var u = (p[0] - b[0]) / W * S, v = (p[1] - b[1]) / D * S; if (i) g.lineTo(u, v); else g.moveTo(u, v); }); g.closePath(); g.fill(); });
    var px = g.getImageData(0, 0, S, S).data, plein = function (x, z) { var u = (x - b[0]) / W * S | 0, v = (z - b[1]) / D * S | 0; return u >= 0 && v >= 0 && u < S && v < S && px[(v * S + u) * 4] > 127; };
    /* talus : de chaque bord libre, un plan monte vers la pelouse (10 cm, ou un pixel et demi du masque) et passe dessous */
    var L = Math.max(0.1, 1.5 * pas), T = [], yT = ySol - 0.001;
    Q.forEach(function (q) {
      var a = 0, i, n = q.length; for (i = 0; i < n; i++) { var r = q[(i + 1) % n]; a += q[i][0] * r[2] - r[0] * q[i][2]; } var s = a > 0 ? 1 : -1;
      for (i = 0; i < n; i++) {
        var A = q[i], B = q[(i + 1) % n], dx = B[0] - A[0], dz = B[2] - A[2], l = Math.hypot(dx, dz); if (l < 1e-4 || Math.min(A[1], B[1]) >= yT) continue;
        dx /= l; dz /= l; var nx = dz * s, nz = -dx * s, N = Math.ceil(l / 0.5), e = Math.max(0.04, 1.2 * pas);
        for (var k = 0; k < N; k++) {
          var t0 = l * k / N, t1 = l * (k + 1) / N, m = (t0 + t1) / 2; if (plein(A[0] + dx * m + nx * e, A[2] + dz * m + nz * e)) continue;
          var P = function (t, h, w) { return [A[0] + dx * (t + h) + nx * w, w ? yT : Math.min(yT, A[1] + (B[1] - A[1]) * t / l), A[2] + dz * (t + h) + nz * w]; };
          var bout = function (t, h) { var o = P(t, h, L); return plein(o[0], o[2]) ? P(t, 0, L) : o; };
          var u = P(t0, 0, 0), v = P(t1, 0, 0), w = bout(t1, k === N - 1 ? L : 0), y = bout(t0, k ? 0 : -L);
          T.push([u, v, w], [u, w, y]);
        }
      }
    });
    return { c: c, g: g, bb: [b[0], b[1], W, D], b: b, tout: tout, talus: T, plein: plein };
  }
  /* sans décor : le sol en bandes parallèles à x, ouvert entre les bords de la voirie et des bassins */
  function solVoirie(tris, gm, gy, S, V) {
    var b = V.b, n = Math.min(2000, Math.ceil((b[3] - b[1]) / 0.05)), R = [], i, j, quad = function (x0, X0, x1, X1, z0, z1) { tris.push({ a: [x0, gy, z0], b: [X0, gy, z0], c: [X1, gy, z1], mat: gm }, { a: [x0, gy, z0], b: [X1, gy, z1], c: [x1, gy, z1], mat: gm }); };
    var fonds = function (L) { L.sort(function (p, q) { return p[0] - q[0]; }); var M = []; L.forEach(function (p) { var d = M[M.length - 1]; if (d && p[0] <= d[1] + 0.002) d[1] = Math.max(d[1], p[1]); else M.push(p.slice()); }); return M; };
    for (i = 0; i <= n; i++) R.push([]);
    var h = (b[3] - b[1]) / n; V.tout.forEach(function (q) { var a = 1e9, z = -1e9; q.forEach(function (p) { a = Math.min(a, p[1]); z = Math.max(z, p[1]); });
      for (var k = Math.max(0, Math.ceil((a - b[1]) / h)); k <= n && b[1] + k * h <= z; k++) { var y = b[1] + k * h, X = [];
        for (var e = 0; e < q.length; e++) { var A = q[e], B = q[(e + 1) % q.length]; if ((A[1] > y) !== (B[1] > y)) X.push(A[0] + (B[0] - A[0]) * (y - A[1]) / (B[1] - A[1])); }
        X.sort(function (p, r) { return p - r; }); for (e = 0; e + 1 < X.length; e += 2) R[k].push([X[e], X[e + 1]]); } });
    R = R.map(fonds); quad(-S, S, -S, S, -S, b[1]); quad(-S, S, -S, S, b[3], S);
    for (i = 0; i < n; i++) { var z0 = b[1] + i * h, z1 = z0 + h, a = R[i], c = R[i + 1], x = -S, y = -S;
      if (a.length !== c.length || a.some(function (p, k) { return p[0] > c[k][1] || c[k][0] > p[1]; })) a = c = fonds(a.concat(c));   /* le contour change de forme dans la bande : elle s'ouvre en entier */
      if (!a.length) { var f = i; while (f + 1 < n && !R[f + 1].length && !R[f + 2].length) f++; quad(-S, S, -S, S, z0, b[1] + (f + 1) * h); i = f; continue; }
      for (j = 0; j < a.length; j++) { quad(x, a[j][0], y, c[j][0], z0, z1); x = a[j][1]; y = c[j][1]; } quad(x, S, y, S, z0, z1); }
  }
  /* ---- extraction de la scène (triangles + matériaux) ---- */
  /* Mode du sol du rendu : 0 = aplat (couleur PREFS), 1 = herbe, 2 = béton.
     (3 = gazon photo mappé, choisi automatiquement quand la tuile est chargée.) */
  var GROUND_MODE = 1;
  /* HERBE AU RENDU (24/08, demande AL « latence ») : 90 m = finale (~600 000
     brins), 45 m = brouillon (quart des brins, BVH nettement plus court),
     0 = sans. Persisté dans les préférences de rendu (rpSave.grassR). */
  var RENDER_GRASS_R = 90;
  /* Tuile de gazon du viewer (data/textures/gazon.jpg) pour le rendu : chargée
     une fois, poussée au moteur (setGroundTex). Tant qu'elle n'est pas là,
     l'herbe reste procédurale — jamais bloquant. */
  var GAZON_BMP = null;
  function loadGazon(renderer, done) {
    if (GAZON_BMP) { try { renderer.setGroundTex(GAZON_BMP); } catch (e) {} if (done) done(); return; }
    var v = (typeof DATA_VER !== 'undefined') ? ('?v=' + DATA_VER) : '';
    fetch('data/textures/gazon.jpg' + v).then(function (r) { return r.ok ? r.blob() : null; })
      .then(function (b) { return b ? createImageBitmap(b) : null; })
      .then(function (bmp) { if (!bmp) return; GAZON_BMP = bmp; try { renderer.setGroundTex(bmp); } catch (e) {} if (done) done(); })
      .catch(function () {});
  }
  /* CIELS PHOTO (23/08, demande AL) : images equirectangulaires generees,
     chargees a la demande et gardees en cache par nom. PHOTO_SKY vit au niveau
     module, comme INTERIOR_ON : mkSkySelect doit pouvoir le lire pour afficher
     le ciel restaure des preferences. */
  var CIEL_BMPS = {}, PHOTO_SKY = '';
  function loadCiel(nom, renderer, done) {
    if (!nom) { try { renderer.setSkyTex(null); } catch (e) {} if (done) done(); return; }
    if (CIEL_BMPS[nom]) { try { renderer.setSkyTex(CIEL_BMPS[nom]); } catch (e) {} if (done) done(); return; }
    var v = (typeof DATA_VER !== 'undefined') ? ('?v=' + DATA_VER) : '';
    fetch('data/ciels/ciel_' + nom + '.jpg' + v).then(function (r) { return r.ok ? r.blob() : null; })
      .then(function (b) { return b ? createImageBitmap(b) : null; })
      .then(function (bmp) { if (!bmp) return; CIEL_BMPS[nom] = bmp;
        try { renderer.setSkyTex(bmp); } catch (e) {} if (done) done(); })
      .catch(function () {});
  }
  /* Éclairage intérieur auto (toggle) + lampes manuelles (issues de la scène). */
  var INTERIOR_ON = false;
  /* Réglages du panneau PERSISTANTS (16/08, demande AL « mettre ces paramètres
     par défaut ») : chaque changement est mémorisé, l'ouverture suivante repart
     des DERNIERS réglages de l'utilisateur — ses valeurs sont ses défauts. */
  var RP_KEY = 'BPO_RENDER_PREFS';
  function rpLoad() { try { return JSON.parse(localStorage.getItem(RP_KEY)) || null; } catch (e) { return null; } }
  function rpSave(o) { try { localStorage.setItem(RP_KEY, JSON.stringify(o)); } catch (e) {} }

  /* Grille de lampes chaudes près des plafonds, dans le volume du bâtiment (bbox).
     Pos en mètres (repère monde du rendu). Intensité ~ selon la taille de maille. */
  function autoInteriorLights(bb) {
    if (!bb) return [];
    var x0 = bb[0], y0 = bb[1], z0 = bb[2], x1 = bb[3], y1 = bb[4], z1 = bb[5];
    var w = x1 - x0, h = y1 - y0, d = z1 - z0;
    if (!(w > 0.2 && h > 0.2 && d > 0.2)) return [];
    var nx = Math.max(1, Math.min(3, Math.round(w / 4)));
    var nz = Math.max(1, Math.min(3, Math.round(d / 4)));
    var ny = Math.max(1, Math.min(2, Math.round(h / 3.2)));
    var warm = [1.0, 0.86, 0.66], cell = (w / nx) * (d / nz);
    var inten = Math.max(12, Math.min(90, cell * 3.0));
    var out = [];
    for (var iy = 0; iy < ny; iy++) {
      var fy = y0 + h * (iy + 0.9) / ny;                 // juste sous le plafond de chaque niveau
      for (var ix = 0; ix < nx; ix++) {
        for (var iz = 0; iz < nz; iz++) {
          out.push({ pos: [x0 + w * (ix + 0.5) / nx, fy, z0 + d * (iz + 0.5) / nz], radius: 0.25, color: warm, intensity: inten });
        }
      }
    }
    return out;
  }
  /* Lampes manuelles définies dans la scène de l'app (SCENE.lights, en cm). */
  var FEUX = null;
  function feuxPhoto() { FEUX = null; try { if (window.BPO_feu && BPO_feu.photo) { var k = WGL.cam, o = DECOR && DECOR.oeil || [(k.tx || 0) + k.r * Math.sin(k.ph) * Math.sin(k.th), (k.ty || 0) + k.r * Math.cos(k.ph), (k.tz || 0) + k.r * Math.sin(k.ph) * Math.cos(k.th)]; FEUX = BPO_feu.photo(o, DECOR && DECOR.ciel ? DECOR.ciel.ex : 1, 12.3); } } catch (e) { console.warn('[rendu] feux :', e && e.message); } return FEUX; }
  function gatherManualLights() {
    var out = [];
    try {
      var arr = (window.SCENE && SCENE.lights) ? SCENE.lights : [];
      for (var i = 0; i < arr.length; i++) {
        var L = arr[i]; if (!L || L.on === false) continue;
        var c = L.color || [255, 220, 170];   // RVB 0-255 (sRGB) -> linéaire 0-1
        out.push({ pos: [(L.x || 0) / 100, (L.y || 0) / 100, (L.z || 0) / 100], radius: (L.radius || 0.2), color: [srgb2lin(c[0] / 255), srgb2lin(c[1] / 255), srgb2lin(c[2] / 255)], intensity: (L.intensity == null ? 30 : L.intensity) });
      }
    } catch (e) {}
    try { if (FEUX) out = out.concat(FEUX.lampes); } catch (e) {} /* feux : bpo-feu.js */
    try { if (window.BPO_phares) out = out.concat(BPO_phares.photo()); } catch (e) {} /* phares des vehicules, la nuit */
    return out;
  }
  /* Feuillage végétation (16/08) : teinte moyenne PONDÉRÉE PAR L'ALPHA et taux de
     couverture de la tuile (TEX_IMAGES[nom].data, RGBA brut) — le moteur en fait
     des cartes à trous stochastiques translucides au lieu de panneaux pleins. */
  var VEG_STATS = {};
  /* TOLES PERCEES : le masque part au moteur a sa resolution, en nx x ny tuiles de S rangees apres les feuillages.
     Fait des l'extraction : le bouton Herbe reextrait la scene en cours de rendu. */
  function rangeMasques(mats, veg, M) {
    var S = 512, mx = 0, r = { M: M };
    try { veg.forEach(function (n) { var T = n.indexOf('__decor') === 0 ? tuilesVeg()[+n.slice(7)] : (window.TEX_IMAGES && TEX_IMAGES[n]); if (T && T.data && T.w > mx) mx = T.w; }); } catch (e) {}
    var nV = veg.filter(function (n) { return n.indexOf('__nature') !== 0; }).length; if (nV <= 6 && (mx >= 1024 || !nV)) S = 1024;
    r.S = S; if (!M.length) return r;
    r.nx = Math.max(1, Math.round(M[0].w / S)); r.ny = Math.max(1, Math.round(M[0].h / S));
    mats.forEach(function (m) { if (m.leafLayer <= -2) m.leafLayer = -(veg.length + (-2 - m.leafLayer) * r.nx * r.ny + 2); });
    return r;
  }
  function vegStat(tex) {
    if (VEG_STATS[tex]) return VEG_STATS[tex];
    var out = { col: [88, 132, 62], cover: 0.55 };
    try {
      var T = (window.TEX_IMAGES && TEX_IMAGES[tex]);
      if (T && T.data && T.data.length) {
        var d = T.data, r = 0, g = 0, b = 0, a = 0, n = d.length / 4;
        for (var i = 0; i < d.length; i += 4) { var w = d[i + 3] / 255; r += d[i] * w; g += d[i + 1] * w; b += d[i + 2] * w; a += w; }
        if (a > 1) out.col = [r / a, g / a, b / a];
        out.cover = Math.min(0.92, Math.max(0.15, a / n));
      }
    } catch (e) {}
    VEG_STATS[tex] = out; return out;
  }
  /* ---- LE SOL PERCE AU RENDU (06/09, AL : « est-ce qu'on peut avoir le trou
     piscine aussi dans rendu ») ------------------------------------------------
     Le viewer perce son plancher avec un MASQUE (WGL.holeTex, une texture lue par
     le fragment shader). Le path tracer ne voit que des TRIANGLES : le trou doit
     devenir de la GEOMETRIE.
     Les contours sont pris LA OU LE VIEWER LES PREND — scnGroundHoles() en scene,
     GROUND_HOLE en mode objet, les deux memes lignes que WGL.groundU — et jamais
     redevines : une pose fausse ferait un trou a cote.
     BANDES VERTICALES. mergeHoles ponte chaque trou vers le contour EXTERIEUR :
     sur deux bassins decales en diagonale, le pont du premier traverse le second
     et la triangulation part en morceaux (mesure : 10 m en x et 3 m en z). On
     separe donc les trous en groupes disjoints EN X, et le sol devient une suite
     de bandes qui pavent exactement le plan : pleines entre les groupes, et pour
     chaque groupe dessous plein / boite locale trouee / dessus plein. Les grands
     triangles restent grands, le travail fin reste local — un ponte direct sur le
     sol entier donnerait des echardes de 8 km, mauvaises pour le BVH.
     TEMOIN, PAR GROUPE : l'aire triangulee doit valoir l'aire de la boite moins
     celle de ses trous a 1 pour mille pres. Sinon ce groupe-la est rendu PLEIN et
     les autres restent perces — jamais un sol troue n'importe ou, et un second
     bassin mal place ne fait plus disparaitre le trou du premier.
     Rend true si le sol a ete emis ici, false s'il reste a emettre entier. */
  function aireAnneau(P) {
    var a = 0, n = P.length;
    for (var i = 0; i < n; i++) { var q = P[(i + 1) % n]; a += P[i][0] * q[1] - q[0] * P[i][1]; }
    return Math.abs(a) / 2;
  }
  function solPerce(tris, gm, gy, S) {
    var L = null;
    try {
      if (typeof MODE !== 'undefined' && MODE === 'scene' && typeof scnGroundHoles === 'function') L = scnGroundHoles();
      else if (typeof GROUND_HOLE !== 'undefined' && GROUND_HOLE) L = GROUND_HOLE;
    } catch (e) { return false; }
    if (!L || !L.length) return false;
    if (typeof L[0][0] === 'number') L = [L];                  /* un contour seul, comme en mode objet */
    L = L.filter(function (q) { return q && q.length >= 3; });
    if (!L.length) return false;
    if (typeof mergeHoles !== 'function' || typeof _triPolyHoles !== 'function') return false;

    var M = 2.0, LIM = S - 1, sain = true;                     /* M : marge de la boite locale */
    var H = L.map(function (q) {
      var b = [1e9, 1e9, -1e9, -1e9];
      q.forEach(function (p) {
        b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]);
        b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]);
      });
      if (!isFinite(b[0] + b[1] + b[2] + b[3]) || b[0] < -LIM || b[2] > LIM || b[1] < -LIM || b[3] > LIM) sain = false;
      return { q: q, b: b };
    });
    if (!sain) return false;                                   /* un contour hors du sol : on ne touche a rien */
    H.sort(function (u, v) { return u.b[0] - v.b[0]; });
    var G = [], cur = null, MG = 0.10, i2;                      /* MG : ecart minimal pour separer deux bandes */
    H.forEach(function (h) {
      if (cur && h.b[0] < cur.x1 + MG) {                        /* trous qui se recouvrent en x : meme bande */
        cur.L.push(h.q); cur.x1 = Math.max(cur.x1, h.b[2]);
        cur.z0 = Math.min(cur.z0, h.b[1]); cur.z1 = Math.max(cur.z1, h.b[3]);
      } else { cur = { L: [h.q], x0: h.b[0], x1: h.b[2], z0: h.b[1], z1: h.b[3] }; G.push(cur); }
    });
    /* MARGES LATERALES : la moitie de l'ecart avec le groupe voisin, au plus M. Deux
       bandes peuvent donc se toucher, jamais se chevaucher — et deux bassins separes
       de 1,60 m se retrouvent bien dans DEUX bandes, chacune avec un seul trou, la
       ou une marge fixe de 2 m les aurait remis ensemble et fait echouer le pont. */
    for (i2 = 0; i2 < G.length; i2++) {
      G[i2].mL = (i2 === 0) ? M : Math.min(M, (G[i2].x0 - G[i2 - 1].x1) / 2);
      G[i2].mR = (i2 === G.length - 1) ? M : Math.min(M, (G[i2 + 1].x0 - G[i2].x1) / 2);
    }
    function rect(x0, z0, x1, z1) {
      if (!(x1 > x0 + 1e-9) || !(z1 > z0 + 1e-9)) return;
      tris.push({ a: [x0, gy, z0], b: [x1, gy, z0], c: [x1, gy, z1], mat: gm });
      tris.push({ a: [x0, gy, z0], b: [x1, gy, z1], c: [x0, gy, z1], mat: gm });
    }
    var xc = -S, perces = 0, k;
    for (var g = 0; g < G.length; g++) {
      var Gg = G[g], bx0 = Gg.x0 - Gg.mL, bx1 = Gg.x1 + Gg.mR, bz0 = Gg.z0 - M, bz1 = Gg.z1 + M;
      rect(xc, -S, bx0, S);                                    /* bande pleine avant le groupe */
      rect(bx0, -S, bx1, bz0);                                 /* dans la bande, sous la boite */
      rect(bx0, bz1, bx1, S);                                  /* dans la bande, sur la boite */
      var box = [[bx0, bz0], [bx1, bz0], [bx1, bz1], [bx0, bz1]], merged = null, tri = null;
      try { merged = mergeHoles(box, Gg.L); tri = _triPolyHoles(merged); } catch (e) { tri = null; }
      var att = aireAnneau(box), got = 0;
      Gg.L.forEach(function (q) { att -= aireAnneau(q); });
      if (tri && tri.length >= 3) {
        for (k = 0; k + 2 < tri.length; k += 3) {
          var A = merged[tri[k]], B = merged[tri[k + 1]], C = merged[tri[k + 2]];
          got += Math.abs((B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1])) / 2;
        }
      }
      if (att > 0 && got > 0 && Math.abs(got - att) <= att * 1e-3) {
        for (k = 0; k + 2 < tri.length; k += 3) {
          var a2 = merged[tri[k]], b2 = merged[tri[k + 1]], c2 = merged[tri[k + 2]];
          tris.push({ a: [a2[0], gy, a2[1]], b: [b2[0], gy, b2[1]], c: [c2[0], gy, c2[1]], mat: gm });
        }
        perces += Gg.L.length;
      } else {
        rect(bx0, bz0, bx1, bz1);                              /* CE groupe reste plein, les autres non */
        console.warn('[rendu] sol non perce sur ' + Gg.L.length + ' contour(s) : aire triangulee ' +
                     got.toFixed(3) + ' m2 pour ' + att.toFixed(3) + ' attendus');
      }
      xc = bx1;
    }
    rect(xc, -S, S, S);                                        /* bande pleine apres le dernier groupe */
    console.log('[rendu] sol perce :', perces, '/', L.length, 'contour(s) en', G.length, 'groupe(s)');
    return true;
  }
  function extractScene() {
    /* végétation en volume (bpo-vegetation.js) : version détaillée pour le rendu seulement */
    var faces; window.BPO_VEG_FIN = 1; try { faces = gatherFaces(); } finally { window.BPO_VEG_FIN = 0; }
    if (CRED_PRISE) { CRED_FACES = faces; CRED_PRISE = false; }   /* CRÉDITS DES DONNÉES (21/12/2026) : au lancement seulement (IM2) */
    var tris = [], mats = [], matMap = {}, VQ = [], ySol = DECOR ? -0.03 : 0;   /* VQ : dessus de voirie passés sous la pelouse */
    var vegLayers = {}, vegList = [], tuileS = 0;   /* tuile -> couche du tableau de textures */
    /* VEINAGE DES MURS AU RENDU (06/09, demande AL). Une face qui porte `tex`
       sans marqueur d'intention — mur, sol, toiture — n'était pas échantillonnée :
       le rendu la peignait d'un aplat. Elle entre maintenant dans le MÊME canal
       de tuiles que le feuillage et le staffage, avec des UV calculés par la
       règle du visualiseur (texPlanarUV), donc le même placage à l'écran et au
       rendu.
       TROIS EXCLUSIONS, chacune pour une raison :
       · le VERRE reste du verre — une vitre texturée deviendrait opaque ;
       · le GAZON garde son mode procédural, réglé et satisfaisant ;
       · une tuile dont la taille diffère de la PREMIÈRE retenue est écartée :
         le tableau du moteur prend sa taille de la première couche et les
         suivantes doivent s'y conformer. On applique sa règle en amont plutôt
         que de supposer 512. */
    function tuileMur(f) {
      if (!f.tex || f.veg || f.opq || f.txm) return false;
      if (f.al != null && f.al < 0.98) return false;
      if (/gazon|grass/i.test(String(f.tex))) return false;
      if (typeof window.texPlanarUV !== 'function' || !f.n) return false;
      var im = null; try { im = window.TEX_IMAGES && TEX_IMAGES[f.tex]; } catch (e) { return false; }
      if (!im || !im.data || !im.w || im.w !== im.h) return false;
      return tuileS ? (im.w === tuileS) : true;
    }
    function uvPlan(f) {
      var out = [], i;
      for (i = 0; i < f.verts.length; i++) out.push(window.texPlanarUV(f.verts[i], f.n, f.tex));
      return out;
    }
    var bb = [1e30, 1e30, 1e30, -1e30, -1e30, -1e30];
    if (DECOR) for (var kv = 0; kv < 16; kv++) { vegLayers['__decor' + kv] = kv; vegList.push('__decor' + kv); }
    /* teintes posées sur un pan de plus de 1,5 m2 : c'est un enduit ou une peinture, pas de l'inox (la façade reflétait le jardin) */
    var peinte = {};
    if (DECOR) faces.forEach(function (f) {
      var V = f.verts, c = f.col; if (!V || V.length < 3 || !c || f.tex || (f.n && Math.abs(f.n[1]) > 0.5)) return;
      var x = 0, y = 0, z = 0; for (var q = 0; q < V.length; q++) { var A = V[q], B = V[(q + 1) % V.length]; x += A[1] * B[2] - A[2] * B[1]; y += A[2] * B[0] - A[0] * B[2]; z += A[0] * B[1] - A[1] * B[0]; }
      if (Math.hypot(x, y, z) > 3) peinte[(c[0] | 0) + '_' + (c[1] | 0) + '_' + (c[2] | 0)] = 1;
    });
    /* eau d'un bassin : même critère que bpo-ambiance.js */
    function estEau(f) { if (!DECOR || f.al == null || f.al >= 0.98 || !f.n || f.n[1] <= 0.9 || !f.col || f.col[2] <= f.col[0] + 8) return false; for (var q = 0; q < f.verts.length; q++) if (f.verts[q][1] < 0.3) return true; return false; }
    var pbrT = {};   /* cartes des matières PBR : tex#n (relief, creux) puis tex#r (poli, métal, hauteur), deux couches qui se suivent */
    var masqL = {}, masques = [];   /* toles percees (TEX_IMAGES[..].perce) : masque a sa taille, matiere mate a sa teinte */
    function matIndex(f) {
      var col = f.col, al = f.al, tex = f.tex || '';
      if (f._voie) { var kR = 'voie' + f._voie.g + '_' + (f._voie.g > 1 && col ? col.slice(0, 3).join('_') : ''); if (matMap[kR] == null) { matMap[kR] = mats.length; mats.push({ albedo: col ? lin3(col[0] / 255, col[1] / 255, col[2] / 255) : [0.15, 0.15, 0.15], metal: 0, rough: 0.85, alpha: 1, ior: 1.5, emissive: [0, 0, 0], mode: 4.5 + f._voie.g / 10 }); } return matMap[kR]; }
      if (estEau(f)) { if (matMap.__eau == null) { matMap.__eau = mats.length; mats.push({ albedo: [0.5, 0.7, 0.8], metal: 0, rough: 0.05, alpha: 0.25, ior: 1.33, emissive: [0, 0, 0], mode: 13 }); } return matMap.__eau; }
      /* carte de FEUILLAGE (veg:1 posé par le volet paysager) : un matériau par
         tuile — découpe stochastique + translucidité côté moteur (mode 4).
         MAILLAGE TEXTURÉ opq:1 (24/08, humains) : même canal, en mode 5 —
         albédo lu au texel, découpe à l'alpha (mèches), opaque. On route sur
         les DEUX marqueurs d'intention (veg, opq), JAMAIS sur f.uv : les faces
         fabricants portent tex+uv depuis toujours et basculaient toutes en
         staffage (100 % mesuré sur « aerorack », attrapé par code-db). */
      /* MAILLAGE TEXTURE A MATIERE txm:1 (27/08, carrosseries) : meme canal
         texture que ci-dessus, mais la RUGOSITE et le METAL sont DECLARES par
         l'appelant (f.rgh, f.met) au lieu d'etre fixes a « etoffe ». Le mode 5
         du moteur ne force rien : il lit l'albedo dans la tuile puis passe a la
         BRDF standard, qui utilise rough/metal du materiau — une tole peut donc
         etre lisse et speculaire sans toucher au shader. C'est l'appelant qui
         connait ses roles (carrosserie, pneu, chrome) : les derive ici serait
         une seconde source de verite, donc une divergence a venir. */
      if (f.mat9 && !tex && !(al != null && al < 0.98)) { /* matiere declaree sans tuile (bpo-feu.js) : metal, poli, braise */
        var b9 = Math.round((f.braise || 0) * 8) / 8, k9 = 'm9_' + col.map(Math.round).join('_') + '_' + (+f.rgh || 0).toFixed(2) + '_' + (f.met > 2.5 ? 'b' + b9 : (+f.met || 0).toFixed(2));
        if (matMap[k9] == null) { var e9 = b9 * b9 * 1.3 / (DECOR && DECOR.ciel ? DECOR.ciel.ex : 1); matMap[k9] = mats.length; mats.push({ albedo: lin3(col[0] / 255, col[1] / 255, col[2] / 255), metal: f.met > 2.5 ? 0 : +f.met || 0, rough: f.rgh == null ? 0.7 : Math.max(0.05, +f.rgh), alpha: 1, ior: 1.5, emissive: [e9 * 0.9, e9 * 0.13, e9 * 0.008] }); }
        return matMap[k9];
      }
      var TP = (tex && f.opq && window.TEX_IMAGES) ? TEX_IMAGES[tex] : null;
      if (TP && TP.perce && TP.data && (masqL[tex] != null || !masques.length || (masques.length < 12 && masques[0].w === TP.w && masques[0].h === TP.h))) {
        if (masqL[tex] == null) { masqL[tex] = masques.length; masques.push(TP); }
        var kP = 'perce_' + tex, cP = TP.data;   /* meme matiere mate que le mode 5 d'avant : seule la decoupe change */
        if (matMap[kP] == null) { matMap[kP] = mats.length; mats.push({ albedo: [srgb2lin(cP[0] / 255), srgb2lin(cP[1] / 255), srgb2lin(cP[2] / 255)], metal: 0, rough: 0.95, alpha: 1, ior: 1.5, leaf: 2, leafLayer: -(masqL[tex] + 2), emissive: [0, 0, 0] }); }
        return matMap[kP];
      }
      var _mur = tuileMur(f);
      if (tex && (f.veg || f.opq || f.txm || _mur)) {
        var opaque = f.opq || f.txm || _mur || !f.veg;      /* humain texturé = staffage opaque */
        /* Un mur n'est pas une étoffe : on lui garde la rugosité qu'il avait
           déjà dans le rendu quand il était peint d'un aplat (0.62), pour que
           passer au veinage change son DESSIN et non son éclat. */
        var _rg = (f.txm && f.rgh != null) ? +f.rgh : (_mur ? 0.62 : (opaque ? 0.95 : 0.85));
        var _mt = (f.txm && f.met != null) ? +f.met : 0, _re = 0, _pb = null;
        /* matière de la vue (niveaux Belle et Maximale) : relief en mètres, poli, métal */
        if (_mur && DECOR && BPO_ambiance.matiere) { var _ma = BPO_ambiance.matiere(tex); if (_ma && _ma.n) _pb = _ma; else if (_ma) { _re = _ma[0]; _rg = _ma[1]; _mt = _ma[2]; } }
        var _mx = _mur && !_pb && window.BPO_metaux ? BPO_metaux.a(tex) : null; if (_mx) { _re = 0; _rg = _mx.ro; _mt = _mx.me; }   /* métal calculé, hors décor naturel : poli et métal de sa fiche */
        if (f.txm) { _rg = Math.max(0.02, Math.min(1, _rg)); _mt = Math.max(0, Math.min(1, _mt)); }
        var kV = (f.txm ? ('mat_' + _rg.toFixed(2) + '_' + _mt.toFixed(2) + '_')
                        : (_mur ? 'mur_' : (opaque ? 'stf_' : 'veg_'))) + tex;  /* cles distinctes : meme tuile, materiau different */
        if (matMap[kV] != null) return matMap[kV];
        if (vegLayers[tex] == null) {
          if (!tuileS) { try { tuileS = TEX_IMAGES[tex].w || 0; } catch (e) {} }
          vegLayers[tex] = vegList.length; vegList.push(tex);
        }
        if (_pb && vegLayers[tex + '#n'] == null) { vegLayers[tex + '#n'] = vegList.length; vegList.push(tex + '#n', tex + '#r'); pbrT[tex + '#n'] = _pb.n; pbrT[tex + '#r'] = _pb.r; }
        var vs = vegStat(tex);
        /* opaque : STAFFAGE PHOTOGRAPHIQUE et humains maillés.
           Meme tuile, meme decoupe a l'alpha du texel, mais OPAQUE — le mode 4
           laisse traverser 30 % des rayons, ce qui est le contre-jour d'une
           feuille et un fantome sur une personne. Rugosite plus haute et albedo
           moins reflechissant : une etoffe n'est pas un limbe cire. */
        var mV = { albedo: [srgb2lin(vs.col[0] / 255), srgb2lin(vs.col[1] / 255), srgb2lin(vs.col[2] / 255)],
                   metal: _mt, rough: _rg, alpha: 1, ior: _pb ? 20 + vegLayers[tex + '#n'] : _re ? 10 + _re : 1.5,
                   leaf: opaque ? 2 : 1, leafLayer: vegLayers[tex] + 1, emissive: [0, 0, 0] };
        var iV = mats.length; mats.push(mV); matMap[kV] = iV; return iV;
      }
      var r = (col && col[0]) | 0, g = (col && col[1]) | 0, b = (col && col[2]) | 0;
      var glass = (al != null && al < 0.98);
      var key = r + '_' + g + '_' + b + '_' + (glass ? 'v' : 'o') + (tex ? ('_t' + tex) : '') + (DECOR && f.n && Math.abs(f.n[1]) > 0.5 ? '_h' : '');   /* dessus d'une dalle : sans le métal de ses chants */
      if (matMap[key] != null) return matMap[key];
      /* Face TEXTURÉE (16/08) : le rendu photo ne sait pas encore échantillonner
         les textures — on prend au moins leur TEINTE MOYENNE (TEX_AVGCOL) plutôt
         que la couleur de base, et une texture d'herbe passe en HERBE PROCÉDURALE
         du moteur (grassColor est en coordonnées monde : marche sur toute face). */
      try { var av = (window.TEX_AVGCOL && TEX_AVGCOL[tex]);
        if (av && av.length === 3) { r = av[0] | 0; g = av[1] | 0; b = av[2] | 0; } } catch (e) {}
      var alb = [srgb2lin(r / 255), srgb2lin(g / 255), srgb2lin(b / 255)];
      // heuristique métal : gris clair peu saturé -> inox / alu / acier.
      // JAMAIS sur une face texturée, ni sur un PLANCHER (normale verticale) :
      // une grande dalle gris clair devenait un miroir qui reflétait la façade.
      var mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      var sat = mx > 0 ? (mx - mn) / mx : 0;
      var horiz = !!(f.n && Math.abs(f.n[1]) > 0.5);
      var metallic = (!glass && !tex && !horiz && mx > 150 && sat < 0.14 && !(DECOR && (mx >= 226 || peinte[r + '_' + g + '_' + b]))) ? 0.75 : 0.0;
      var m = { albedo: alb, metal: metallic, rough: metallic > 0 ? 0.22 : 0.62,
                alpha: glass ? 0.25 : 1.0, ior: 1.5, emissive: [0, 0, 0] };
      if (/gazon|grass/i.test(String(tex))) m.grass = DECOR ? 1 : 3;   /* gazon au sol : tuile photo mappée au rendu */
      var idx = mats.length; mats.push(m); matMap[key] = idx; return idx;
    }
    for (var i = 0; i < faces.length; i++) {
      var f = faces[i], vs = f.verts; if (!vs || vs.length < 3) continue;
      if (DECOR && f.tex === 'staff_ombre') continue;
      var mi = matIndex(f);
      var _uv = f.uv;
      if (!(_uv && _uv.length === vs.length) && tuileMur(f)) { try { _uv = uvPlan(f); } catch (e) { _uv = null; } }
      var hasUV = !!((f.veg || f.opq || f.txm || tuileMur(f)) && _uv && _uv.length === vs.length);
      /* PAS DE RETOURNEMENT ICI. J'avais cru que les tuiles vehicules
         passaient par makeTex (data-URI, UNPACK_FLIP_Y=true) comme les
         fabricants : c'est faux, verifie dans resolveTex — TEX_POOL ne
         contient que les fabricants, et les tuiles vehicules atterrissent
         dans TEX_IMAGES, donc makeTexCanvas SANS flip, exactement comme les
         humaines. Les deux familles comptent v depuis le HAUT, comme le
         moteur : rien a corriger de ce cote (releve par code-8e, 28/08).
         Le miroir vu par AL a donc une autre cause, a caracteriser. */
      var hasVN = !!(f.vn && f.vn.length === vs.length);
      if (f.rsol && f.n && f.n[1] > 0.3 && !(f.ifc && f.ifc.ty === 'rmarquage')) { var hV = vs.map(function (p) { return p[1]; }); if (Math.min.apply(0, hV) < ySol && Math.max.apply(0, hV) > SOL_BAS) VQ.push(vs); }
      var vo = f._voie, vW = vo && [Math.round(Math.min(900, vo.v[1]) * 100), Math.round(vo.v[0] * 100), vo.v[2]];
      for (var k = 1; k < vs.length - 1; k++) {
        tris.push({ a: vs[0], b: vs[k], c: vs[k + 1], mat: mi, voie: vo ? [0, k, k + 1].map(function (q, n) { return vW[n] + 0.498 * vo.p[q][2]; }) : null,
                    uv: vo ? [vo.p[0], vo.p[k], vo.p[k + 1]] : hasUV ? [_uv[0], _uv[k], _uv[k + 1]] : null,
                    /* NORMALES DE SOMMET : la triangulation en eventail garde la
                       correspondance des indices, on prend les memes. Sans elles
                       le moteur ombrait a plat et tout maillage courbe sortait
                       facette, alors que le viewer WebGL, lui, les utilisait. */
                    vn: hasVN ? [f.vn[0], f.vn[k], f.vn[k + 1]] : null });
      }
      for (var v = 0; v < vs.length; v++) {
        var p = vs[v];
        bb[0] = Math.min(bb[0], p[0]); bb[1] = Math.min(bb[1], p[1]); bb[2] = Math.min(bb[2], p[2]);
        bb[3] = Math.max(bb[3], p[0]); bb[4] = Math.max(bb[4], p[1]); bb[5] = Math.max(bb[5], p[2]);
      }
    }
    /* flammes : facettes lumineuses et transparentes, tournees vers l'oeil (bpo-feu.js) */
    if (feuxPhoto()) FEUX.lots.forEach(function (l) { var mf = mats.length; mats.push({ albedo: [1, 1, 1], metal: 0, rough: 1, alpha: 0.5, ior: 1, emissive: l.c }); for (var q = 0; q < l.p.length; q += 9) tris.push({ a: l.p.slice(q, q + 3), b: l.p.slice(q + 3, q + 6), c: l.p.slice(q + 6, q + 9), mat: mf, voie: null, uv: null, vn: null }); });
    var VO = null;
    if (VQ.length) try {
      var bassins = null; try { bassins = MODE === 'scene' ? scnGroundHoles() : (typeof GROUND_HOLE !== 'undefined' && GROUND_HOLE) || null; } catch (e) {}
      if (bassins && bassins.length && typeof bassins[0][0] === 'number') bassins = [bassins];
      VO = voirieDe(VQ, bassins, ySol);
      var mT = mats.length; mats.push({ albedo: [0.055, 0.062, 0.026], metal: 0, rough: 0.95, alpha: 1, ior: 1.5, emissive: [0, 0, 0] });
      VO.talus.forEach(function (t) { tris.push({ a: t[0], b: t[1], c: t[2], mat: mT }); });
    } catch (e) { VO = null; console.warn('[rendu] voirie sous la pelouse :', e && e.message); }
    if (DECOR) {
      if (VO) DECOR = Object.assign({}, DECOR, { trou: VO });   /* même masque que les bassins, qu'il reprend */
      if (DECOR.prairie && DECOR.acc && !DECOR.perso) DECOR = Object.assign({}, DECOR, { trou: verdit(DECOR.trou, DECOR.acc) });
      /* écorces et roches de la vue : dix couches à la suite des autres tuiles, sans peser sur le choix de leur taille */
      var nLeg = vegList.length, natT = BPO_ambiance.nature && BPO_ambiance.nature(), natL = 0; if (natT) { natL = nLeg + 1; natT.forEach(function (t, i) { pbrT['__nature' + i] = t; vegList.push('__nature' + i); }); }
      var lots = lotsDecor(DECOR, mats, 0, natL), nb = 0; lots.forEach(function (b) { nb += b.n; });
      if (bb[0] > bb[3]) bb = [-1, 0, -1, 1, 1, 1];
      try { window.__RTSCENE = { nTris: tris.length, nMats: mats.length, bulk: nb, vegTiles: vegList.slice() }; } catch (_e) {}
      return { triangles: tris, materials: mats, bb: bb, vegTiles: vegList, masques: rangeMasques(mats, vegList, masques), pbrT: pbrT, bulk: lots, total: tris.length + nb };
    }
    // Sol : plan d'herbe à y = 0, EXACTEMENT comme le plancher du viewer WebGL
    // (WGL.floorBuf est un quad à Y=0). L'ancien `min(0, bb[1])` suivait le point
    // le plus bas et décrochait dès qu'un plot passait sous zéro — d'où un sol à
    // la mauvaise altitude par rapport à la vue temps réel.
    var gy = 0;
    var gCol = hexOr(window.prefHex01, (window.PREFS && PREFS.ground), null);
    var gAlb = gCol ? [srgb2lin(gCol[0]), srgb2lin(gCol[1]), srgb2lin(gCol[2])] : [0.10, 0.14, 0.07];
    var gm = mats.length; mats.push({ albedo: gAlb, metal: 0, rough: 0.92, alpha: 1, ior: 1.5, grass: GROUND_MODE, emissive: [0, 0, 0], _ground: true });
    /* Sol assez grand pour que son bord tombe SOUS l'horizon visible : sinon on
       voit une bande de ciel « bas » entre la fin du sol et l'horizon. 8 km
       suffisent pour toute caméra d'architecture, sans gêner le BVH (f32). */
    var S = 8000;
    /* PERCEMENT (06/09) : la piscine decoupait le sol du viewer par un masque de
       texture, que le path tracer ne peut pas lire. solPerce() emet le meme sol en
       geometrie, troue ; s'il refuse, on retombe sur le sol plein d'avant. */
    if (VO) solVoirie(tris, gm, gy, S, VO);
    else if (!solPerce(tris, gm, gy, S)) {
      tris.push({ a: [-S, gy, -S], b: [S, gy, -S], c: [S, gy, S], mat: gm });
      tris.push({ a: [-S, gy, -S], b: [S, gy, S], c: [-S, gy, S], mat: gm });
    }
    /* HERBE 3D (22/08, demande AL) : les touffes du viewer ENTRENT AU RENDU —
       mêmes brins (tampons de WGL.tuftBuild, réglages Préférences), avec de
       vraies ombres. Construites autour de la caméra du rendu ; jamais bloquant. */
    try {
      var W3 = window.WGL, Tt = W3 && W3.TUFT;
      if (Tt && !Tt.off && W3.gl && typeof W3.tuftBuild === 'function' &&
          !(window.PREFS && PREFS.grass === 0)) {
        var camT = getCamera(1);
        if (camT.origin[1] <= 30 && RENDER_GRASS_R > 0) {
          /* PORTÉE ÉTENDUE AU RENDU : 45 m au lieu des 8 m du viewer. Ici chaque
             brin est un volume avec son ombre, donc la limite du semis SE VOIT —
             alors que dans le viewer elle est masquée par le relief de la texture
             (mesuré : profils de grain superposés entre 8 m et 22 m).
             `finally` est indispensable : sans lui, une construction qui lève
             laisserait le VIEWER à 45 m, soit 82 ms de reconstruction tous les
             trois mètres, sans que rien n'en explique la cause. */
          var rOv0 = Tt.rOv;
          /* 90 m : le double demande par AL (23/08). Mesure : 616 000 triangles
             d'herbe avec la densite x2, soit ~2 s de BVH en plus au lancement —
             cout UNIQUE d'un rendu qui dure des minutes, assume. L'eclaircissement
             relatif (moitie au-dela de 36 m, quart au-dela de 72 m) fait le reste. */
          try { Tt.rOv = RENDER_GRASS_R; W3.tuftBuild(camT.origin[0], camT.origin[2]); }
          finally { Tt.rOv = rOv0 || 0; Tt.bx = 1e9; }
          var Pb = Tt._P;
          if (Pb && Pb.length >= 9) {
            var mB = mats.length;
            mats.push({ albedo: [srgb2lin(0.36), srgb2lin(0.55), srgb2lin(0.12)],
                        metal: 0, rough: 0.7, alpha: 1, ior: 1.5, emissive: [0, 0, 0] });
            for (var ib = 0; ib + 8 < Pb.length; ib += 9) {
              tris.push({ a: [Pb[ib], Pb[ib + 1], Pb[ib + 2]],
                          b: [Pb[ib + 3], Pb[ib + 4], Pb[ib + 5]],
                          c: [Pb[ib + 6], Pb[ib + 7], Pb[ib + 8]], mat: mB });
            }
          }
        }
        else console.warn('[rendu] herbe 3D coupee : camera a', Math.round(camT.origin[1]), 'm (> 30 m), ou reglage sans herbe (rayon', RENDER_GRASS_R, 'm)');
      }
      else console.warn('[rendu] herbe 3D inactive (off/gl/prefs)');
    } catch (e) { console.warn('[rendu] herbe 3D absente :', e && e.message); }
    try{ window.__RTSCENE = { nTris: tris.length, nMats: mats.length, vegTiles: vegList.slice(),
      avecUV: tris.filter(function(t){ return !!t.uv; }).length,
      tuiles: mats.map(function(m,i){ return m.leaf ? {i:i, leaf:m.leaf, layer:m.leafLayer, rough:m.rough, metal:m.metal} : null; }).filter(Boolean) }; }catch(_e){}
    return { triangles: tris, materials: mats, bb: bb, vegTiles: vegList, masques: rangeMasques(mats, vegList, masques) };
  }

  /* ---- caméra : WGL.cam (vue WebGL à l'écran), repli sur cam global ---- */
  /* focale équivalente 24x36 (hauteur de capteur 24 mm) : fovY = 2·atan(12/f).
     23 mm ≈ le fovY historique de 0,95 rad — le cadrage par défaut ne bouge pas. */
  var FOCAL_MM = 23;
  /* profondeur de champ : APERTURE_N = f-number (0 = sans). Rayon de lentille
     physique = focale/(2N) ; mise au point sur la CIBLE de l'orbite — l'objet
     regarde est net, l'avant et l'arriere s'ouvrent avec N. */
  var APERTURE_N = 0;
  /* APPAREIL PHOTO (02/01/2027, demande AL) : focale, ouverture, mise au point, format et vues servent à la vue de la scène comme au rendu
     photo ; le panneau de la scène (bpo-ambiance.js) et la palette du rendu règlent les mêmes valeurs. Tant qu'on n'y a pas touché, la vue
     reste celle d'avant : 23 mm, net partout. FOYER : le point visé, en mètres dans la scène ; sans lui, on fait le point au centre de l'orbite. */
  var FOYER = null, PH_ON = false, PH_R = 0, phSuit = [];
  var FORMATS = [['libre', 'Libre', 0], ['169', '16:9', 16 / 9], ['32', '3:2', 1.5], ['43', '4:3', 4 / 3], ['a4l', 'A4 paysage', Math.SQRT2], ['11', '1:1', 1],
    ['a4p', 'A4 portrait', 1 / Math.SQRT2], ['34', '3:4', 0.75], ['916', '9:16', 9 / 16]];
  var OUVERTURES = [[0, 'Net partout'], [16, 'f/16'], [8, 'f/8'], [4, 'f/4'], [2.8, 'f/2.8'], [2, 'f/2'], [1.4, 'f/1.4']];
  function phAngle(f) { return f === 23 ? 0.95 : 2 * Math.atan(12 / Math.max(8, f)); }
  function phRatio(o) { if (o.rw > 0 && o.rh > 0) return o.rw / o.rh; for (var i = 0; i < FORMATS.length; i++) if (FORMATS[i][0] === o.fmt) return FORMATS[i][2]; return 0; }
  function phLit() { var o = rpLoad() || {}; PH_ON = !!o.ph; FOCAL_MM = PH_ON && o.focal > 0 ? +o.focal : 23; APERTURE_N = PH_ON && o.apN > 0 ? +o.apN : 0; PH_R = PH_ON ? phRatio(o) : 0; FOYER = PH_ON && o.foy && o.foy.p ? o.foy : null; }
  /* plus : autres préférences à écrire avec (format, dimensions) */
  function phEcrit(plus) { var o = rpLoad() || {}; for (var k in plus || {}) o[k] = plus[k]; if (HORS) { if (plus) rpSave(o); return; } o.ph = 1; o.focal = FOCAL_MM; o.apN = APERTURE_N; o.foy = FOYER && FOYER.k !== 'global' ? FOYER : null; rpSave(o); PH_ON = true; PH_R = phRatio(o); phDit(); }
  /* HORS : rendu d'un objet du catalogue, dont la vue est toujours à 23 mm : il part de là, et les réglages de la scène l'attendent à la fermeture */
  var HORS = null;
  function phOuvre() { HORS = null; var m = 'scene'; try { m = MODE; } catch (e) {} if (m === 'scene') return; HORS = [FOCAL_MM, APERTURE_N, FOYER]; FOCAL_MM = 23; APERTURE_N = 0; FOYER = null; }
  function phFerme() { if (!HORS) return; FOCAL_MM = HORS[0]; APERTURE_N = HORS[1]; FOYER = HORS[2]; HORS = null; PH_R = PH_ON ? phRatio(rpLoad() || {}) : 0; }
  function phDit() { phSuit.forEach(function (f) { try { f(); } catch (e) {} }); }
  function phVue() { if (window.BPO_RENDU_OUVERT) return; try { WGL.render(); } catch (e) {} try { drawGizov(); } catch (e) {} }
  function phAvant() { var c = WGL.cam, s = Math.sin(c.ph); return [-s * Math.sin(c.th), -Math.cos(c.ph), -s * Math.cos(c.th)]; }
  /* distance du plan net, le long du regard */
  function phDist() { var c = (window.WGL && WGL.cam) ? WGL.cam : window.cam, r = Math.max(0.2, c.r || 0); if (!FOYER || FOYER.k !== vScn()) return r;
    var f = phAvant(), p = FOYER.p, d = (p[0] - (c.tx || 0)) * f[0] + (p[1] - (c.ty || 0)) * f[1] + (p[2] - (c.tz || 0)) * f[2] + (c.r || 0); return d > 0.2 ? d : r; }
  /* le point net à la distance d, décalé de (x, y) en profondeur 1 */
  function phPoint(d, x, y) { var c = WGL.cam, f = phAvant(), b = WGL.camBasis(), o = [c.tx || 0, c.ty || 0, c.tz || 0]; return { k: vScn(), p: [0, 1, 2].map(function (i) { return Math.round((o[i] - f[i] * c.r + (f[i] + b.right[i] * (x || 0) + b.up[i] * (y || 0)) * d) * 1000) / 1000; }) }; }
  /* VISER : le prochain appui dans la zone choisit ce qui est net. prof(u, v) : profondeur lue dans l'image, sinon mesurée sur la scène. */
  var phOte = null;
  function phVise(hote, zone, z, prof, fini) {
    if (phOte) { phOte(); return; }
    var a = hote.getBoundingClientRect(), r = zone.getBoundingClientRect(), v = document.createElement('div'), m = document.createElement('div'), pris = false; v.id = 'bpo-vise';
    v.style.cssText = 'position:absolute;left:' + (r.left - a.left) + 'px;top:' + (r.top - a.top) + 'px;width:' + r.width + 'px;height:' + r.height + 'px;z-index:' + z + ';cursor:crosshair;touch-action:none;';
    m.textContent = tr(tactileR() ? 'Touchez ce qui doit être net' : 'Cliquez sur ce qui doit être net');
    m.style.cssText = 'position:absolute;left:50%;bottom:18%;transform:translateX(-50%);width:max-content;max-width:88%;box-sizing:border-box;padding:9px 14px;border-radius:18px;background:rgba(18,22,30,.9);color:#fff;font:600 14px/1.35 system-ui;text-align:center;pointer-events:none;';
    v.appendChild(m); hote.appendChild(v);
    function touche(e) { if (e.key === 'Escape') { e.stopPropagation(); phOte && phOte(); } }
    phOte = function () { phOte = null; window.removeEventListener('keydown', touche, true); v.remove(); if (fini) fini(); }; window.addEventListener('keydown', touche, true);
    ['pointerup', 'pointermove', 'mousedown', 'mouseup', 'click', 'dblclick', 'wheel', 'touchstart', 'touchmove', 'touchend', 'contextmenu'].forEach(function (n) { v.addEventListener(n, function (e) { e.stopPropagation(); if (e.cancelable) e.preventDefault(); }, { passive: false }); });
    v.addEventListener('pointerdown', function (e) { e.stopPropagation(); e.preventDefault(); if (pris) return; pris = true;
      var q = v.getBoundingClientRect(), x = e.clientX - q.left, y = e.clientY - q.top, t = Math.tan(WGL._fv() / 2), d = null;
      try { d = prof ? prof(x / q.width, y / q.height) : null; } catch (er) {} if (!(d > 0)) try { d = BPO_zoom.distance(x - q.width / 2, y - q.height / 2, q.height); } catch (er) {}
      if (d > 0) { d = Math.max(0.1, Math.min(3000, d)); FOYER = phPoint(d, (2 * x / q.width - 1) * t * q.width / q.height, (1 - 2 * y / q.height) * t); phEcrit(); phVue(); }
      m.remove(); var c = document.createElement('div'); c.style.cssText = 'position:absolute;left:' + (x - 19) + 'px;top:' + (y - 19) + 'px;width:34px;height:34px;border:2px solid #ff8a3d;border-radius:50%;box-shadow:0 0 0 1px rgba(0,0,0,.5);transition:opacity .25s .25s;'; v.appendChild(c); v.style.cursor = '';
      requestAnimationFrame(function () { requestAnimationFrame(function () { c.style.opacity = '0'; }); }); var o = phOte; setTimeout(function () { if (phOte === o && o) o(); }, 520); });   /* gardé un instant : l'appui fabrique encore un clic */
    if (fini) fini();
  }
  /* ---- vues nommées : cadrage complet (caméra, focale, format, ouverture, mise au point) mémorisé par scène ---- */
  var VUES_KEY = 'bpo_rendu_vues';
  function vScn() { return (typeof SCN_CUR !== 'undefined' && SCN_CUR) ? String(SCN_CUR) : 'global'; }
  function vuesLoad() { try { return JSON.parse(localStorage.getItem(VUES_KEY)) || {}; } catch (e) { return {}; } }
  function vuesStore(o) { try { localStorage.setItem(VUES_KEY, JSON.stringify(o)); } catch (e) {} }
  function vueAjoute() { var L = vuesLoad(), l = L[vScn()] = L[vScn()] || [], c = (window.WGL && WGL.cam) ? WGL.cam : window.cam, nom = prompt(tr('Nom de la vue :'), tr('Vue') + ' ' + (l.length + 1)); if (nom === null || !c) return -1; var o = rpLoad() || {};
    l.push({ nom: nom.trim() || tr('Vue'), th: c.th, ph: c.ph, r: c.r, tx: c.tx || 0, ty: c.ty || 0, tz: c.tz || 0, focal: FOCAL_MM, apN: APERTURE_N, fmt: PH_ON && o.fmt || 'libre', rw: PH_ON && o.rw || 0, rh: PH_ON && o.rh || 0, foy: FOYER && FOYER.k === vScn() ? FOYER.p : null }); vuesStore(L); return l.length - 1; }
  function vueOte(i) { var L = vuesLoad(), l = L[vScn()] || []; l.splice(i, 1); L[vScn()] = l; vuesStore(L); }
  function vuePose(v) { var c = (window.WGL && WGL.cam) ? WGL.cam : window.cam; if (c) { c.th = v.th; c.ph = v.ph; c.r = v.r; c.tx = v.tx; c.ty = v.ty; c.tz = v.tz; } if (v.focal > 0) FOCAL_MM = v.focal; APERTURE_N = v.apN || 0; FOYER = v.foy ? { k: vScn(), p: v.foy } : null; }
  phLit();
  window.BPO_photo = {
    /* angle vertical de la vue de la scène, aspect = largeur / hauteur ; élargi si le format est plus large que la vue, pour que le cadre montre toute la photo */
    fov: function (aspect) { if (window.BPO_RENDU_OUVERT) return phAngle(FOCAL_MM); var a = PH_ON ? phAngle(FOCAL_MM) : 0.95; if (!(PH_R > 0) || !(aspect > 0) || PH_R <= aspect) return a; return 2 * Math.atan(Math.tan(a / 2) * PH_R / aspect); },
    angle: function () { return PH_ON ? phAngle(FOCAL_MM) : 0.95; }, ratio: function () { return PH_R; },
    etat: function () { var o = PH_ON && rpLoad() || {}; return { focal: FOCAL_MM, apN: APERTURE_N, vise: !!(FOYER && FOYER.k === vScn()), fmt: o.fmt || 'libre' }; },
    lentille: function () { return APERTURE_N > 0 ? FOCAL_MM / 1000 / (2 * APERTURE_N) : 0; }, distance: phDist, formats: FORMATS, ouvertures: OUVERTURES,
    focale: function (v) { FOCAL_MM = v; phEcrit(); phVue(); }, ouvre: function (v) { APERTURE_N = v; phEcrit(); phVue(); },
    point: function (d) { FOYER = d > 0 ? phPoint(d) : null; phEcrit(); phVue(); },
    format: function (id) { var r = phRatio({ fmt: id }), l = 1280; phEcrit(r > 0 ? { fmt: id, rw: r >= 1 ? l : Math.round(l * r), rh: r >= 1 ? Math.round(l / r) : l } : { fmt: 'libre', rw: 0, rh: 0 }); phVue(); },
    vues: function () { return (vuesLoad()[vScn()] || []).map(function (v) { return v.nom; }); }, vueAjoute: vueAjoute, vueOte: vueOte, scene: vScn,
    vuePose: function (i) { var v = (vuesLoad()[vScn()] || [])[i]; if (!v) return; vuePose(v); phEcrit({ fmt: v.fmt || 'libre', rw: v.rw || 0, rh: v.rh || 0 }); phVue(); },
    vise: phVise, enVise: function () { return !!phOte; }, annuleVise: function () { if (phOte) phOte(); }, suit: function (f) { phSuit.push(f); }
  };
  function getCamera(aspect) {
    var c = (window.WGL && WGL.cam) ? WGL.cam : window.cam;
    if (!c) throw new Error('caméra introuvable (WGL.cam)');
    var tx = c.tx || 0, tz = c.tz || 0;
    var o = [tx + c.r * Math.sin(c.ph) * Math.sin(c.th),
             c.ty + c.r * Math.cos(c.ph),
             tz + c.r * Math.sin(c.ph) * Math.cos(c.th)];
    return { origin: o, target: [tx, c.ty, tz], up: [0, 1, 0],
             fovY: phAngle(FOCAL_MM), aspect: aspect,
             aperture: (APERTURE_N > 0) ? (FOCAL_MM / 1000) / (2 * APERTURE_N) : 0,
             focusDist: phDist() };
  }

  /* ---- soleil : conversion direction <-> (azimut, hauteur) --------------------
     azimut a en degrés (0 = +Z, sens horaire vu de dessus), hauteur el en degrés
     au-dessus de l'horizon. La direction pointe VERS le soleil (convention du
     moteur : `sampleSun` et le NEE l'utilisent ainsi). */
  function dirFromAzEl(a, el) {
    var ar = a * Math.PI / 180, er = el * Math.PI / 180, ce = Math.cos(er);
    return [ce * Math.sin(ar), Math.sin(er), ce * Math.cos(ar)];
  }
  function azElFromDir(d) {
    var el = Math.asin(Math.max(-1, Math.min(1, d[1]))) * 180 / Math.PI;
    var a = Math.atan2(d[0], d[2]) * 180 / Math.PI; if (a < 0) a += 360;
    return [a, el];
  }
  /* Teinte du soleil selon la hauteur : dorée à l'horizon, blanche au zénith.
     C'est ce qui vend l'« heure dorée » quand on baisse le soleil. */
  function sunTint(el) {
    var t = Math.max(0, Math.min(1, (el - 4) / 40));           // 0 bas … 1 haut
    return [1.0, 0.72 + 0.26 * t, 0.45 + 0.5 * t];
  }

  /* ---- ciel + soleil depuis PREFS / WGL ---- */
  function getEnv() {
    var top = hexOr(window.prefHex01, (window.PREFS && PREFS.skyTop), [0.20, 0.45, 0.83]);   /* défauts = « Grand beau » */
    var hor = hexOr(window.prefHex01, (window.PREFS && PREFS.skyHor), [0.72, 0.83, 0.94]);
    /* Défaut (16/08, réglages retenus par AL) : preset « Grand beau » — soleil
       franc à 62°, expo 0,75. Les derniers réglages de l'utilisateur (persistés)
       reprennent ensuite la main. */
    var sd = dirFromAzEl(126, 62), sc = sunTint(62);
    try {
      var e = window.WGL && WGL.ENVS ? WGL.ENVS[WGL.env] : null;
      /* on ne prend le soleil de la scène QUE s'il est réellement activé : sinon
         `WGL.sunVec` renvoie une lumière d'ambiance molle, et on perd le rasant. */
      if (e && WGL.sunVec && window.SUN && SUN.on) { var s = WGL.sunVec(e.L[0]); if (s) { sd = s.slice(); if (sd[1] < 0) { sd[0] = -sd[0]; sd[1] = -sd[1]; sd[2] = -sd[2]; } sc = sunTint(azElFromDir(sd)[1]); } }
    } catch (err) {}
    return {
      sunDir: sd, sunColor: sc, sunIntensity: 4.4, sunAngle: 0.020,
      skyTop: top, skyHor: hor, skyGround: [hor[0] * 0.5, hor[1] * 0.47, hor[2] * 0.42], skyInt: 0.64,
      expo: 0.75, warm: 0.45
    };
  }

  /* ---- UI : bouton + overlay + panneau ---- */
  var renderer = null, overlay = null, panel = null, host = null, roHote = null;
  function tactileR() { try { return matchMedia('(pointer:coarse)').matches; } catch (e) { return false; } }

  function tr(s) { try { return (typeof I18N !== 'undefined' && typeof LANG !== 'undefined' && I18N[LANG] && I18N[LANG][s]) || s; } catch (e) { return s; } }
  /* ---- CRÉDITS DES DONNÉES DE TIERS (16/12/2026 ; corrigé le 21/12/2026) ----
     L'image exportée (« Exporter PNG ») cite les données de tiers que montre la vue rendue : photo aérienne, fond de carte,
     relief, bâtiments OSM, terrains importés. La mention est calculée au lancement du rendu sur les faces que le rendu reçoit
     (gatherFaces, notées par extractScene : CRED_PRISE, CRED_FACES), par bpoSourcesExport et dans la forme des supports
     imprimés (bpoSourcesImprime : adresse de la licence, date des données IGN), fonctions d'app.html appelées sous garde
     (CRED_TXT) ; puis dessinée en bas à droite de l'image même de l'export d'avant (renderer.toPNG(), décodée), à la taille du
     rendu : 11 px pour 1 000 px de large, blanc à 85 % cerné d'un fin contour sombre, sur une ombre noire. Rien à citer,
     fonctions absentes ou moindre échec : le téléchargement d'avant, à l'identique. */
  var CRED_TXT = '', CRED_PRISE = false, CRED_FACES = null;
  function credTexte(faces) {
    try {
      var w = window, r = null, t = '';
      if (faces && typeof w.bpoSourcesExport === 'function') r = w.bpoSourcesExport(faces);
      else if (typeof w.bpoSourcesVue === 'function') r = w.bpoSourcesVue();   /* faces non notées : ce que montre la vue */
      if (!r || typeof r !== 'object') return '';
      if (typeof w.bpoSourcesVide === 'function' && w.bpoSourcesVide(r)) return '';
      if (typeof w.bpoSourcesImprime === 'function') t = w.bpoSourcesImprime(r);
      else if (typeof w.bpoSourcesCourt === 'function') t = w.bpoSourcesCourt(r);
      return (typeof t === 'string') ? t.trim() : '';
    } catch (e) { return ''; }
  }
  /* découpe txt en lignes d'au plus maxW px : aux « · » d'abord, puis aux espaces */
  function credCoupe(g, txt, maxW) {
    var parts = String(txt).split(' · '), out = [], fin = [], cur = '', i, k, e2, mots, l;
    for (i = 0; i < parts.length; i++) {
      e2 = cur ? (cur + ' · ' + parts[i]) : parts[i];
      if (!cur || g.measureText(e2).width <= maxW) cur = e2; else { out.push(cur); cur = parts[i]; }
    }
    if (cur) out.push(cur);
    for (i = 0; i < out.length; i++) {
      if (g.measureText(out[i]).width <= maxW) { fin.push(out[i]); continue; }
      mots = out[i].split(' '); l = '';
      for (k = 0; k < mots.length; k++) {
        e2 = l ? (l + ' ' + mots[k]) : mots[k];
        if (!l || g.measureText(e2).width <= maxW) l = e2; else { fin.push(l); l = mots[k]; }
      }
      if (l) fin.push(l);
    }
    return fin;
  }
  /* dessine la mention txt en bas à droite du contexte 2D g (image de w × h px) ; true si elle est dessinée */
  function credDessine(g, w, h, txt) {
    txt = String(txt || '').trim();
    if (!g || !txt || !(w > 0) || !(h > 0)) return false;
    var fs = Math.max(8, Math.round(w * 0.011)), fsMin = Math.max(7, Math.round(fs * 0.75));
    var marge = Math.max(4, Math.round(fs * 0.8)), maxW = Math.max(10, w - 2 * marge);
    var police = function (n) { return n + 'px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'; };
    var lignes, lh, x, y, i, lw, f2;
    g.save();
    try {
      g.font = police(fs);
      lw = g.measureText(txt).width;
      /* trop longue : un peu plus petite (jusqu'aux trois quarts), puis sur plusieurs lignes, six au plus */
      if (lw > maxW) { f2 = Math.max(fsMin, Math.floor(fs * maxW / lw)); if (f2 < fs) { fs = f2; g.font = police(fs); } }
      lignes = credCoupe(g, txt, maxW);
      if (lignes.length > 6) lignes = lignes.slice(0, 6);
      lh = Math.round(fs * 1.25); x = w - marge; y = h - marge - (lignes.length - 1) * lh;
      try { g.direction = 'ltr'; } catch (e1) {}
      g.textAlign = 'right'; g.textBaseline = 'alphabetic';
      g.lineJoin = 'round'; g.lineWidth = Math.max(1, fs / 6); g.strokeStyle = 'rgba(0,0,0,0.55)';
      g.shadowColor = 'rgba(0,0,0,0.9)'; g.shadowBlur = Math.max(2, Math.round(fs * 0.35));
      g.shadowOffsetX = 0; g.shadowOffsetY = Math.max(1, Math.round(fs * 0.08));
      g.fillStyle = 'rgba(255,255,255,0.85)';
      for (i = 0; i < lignes.length; i++) { g.strokeText(lignes[i], x, y + i * lh); g.fillText(lignes[i], x, y + i * lh); }
    } finally { g.restore(); }
    return true;
  }
  /* l'image du rendu avec la mention : fini(data-URL PNG), ou fini(null) s'il n'y a rien à citer ou au moindre échec ; une seule
     réponse. (21/12/2026, essai sur le vrai moteur WebGPU) la copie part de renderer.toPNG(), l'export d'avant, décodée dans une
     image : un drawImage direct du canevas WebGPU, hors de l'image en cours (clic), le lit transparent (Chromium) */
  function credPNG(fini) {
    var fait = false;
    function rend(u) { if (fait) return; fait = true; try { fini(u); } catch (e) {} }
    try {
      if (!CRED_TXT || !renderer || typeof renderer.toPNG !== 'function') return rend(null);
      var src = renderer.toPNG();
      if (typeof src !== 'string' || src.indexOf('data:image/') !== 0) return rend(null);
      var im = new Image();
      im.onload = function () {
        try {
          var w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
          if (!(w > 0 && h > 0)) return rend(null);
          var c = document.createElement('canvas'); c.width = w; c.height = h;
          var g = c.getContext('2d'); if (!g) return rend(null);
          g.drawImage(im, 0, 0);
          if (!credDessine(g, w, h, CRED_TXT)) return rend(null);
          rend(c.toDataURL('image/png'));
        } catch (e) { rend(null); }
      };
      im.onerror = function () { rend(null); };
      im.src = src;
    } catch (e) { rend(null); }
  }

  /* S'assurer que les maillages fabricants / objets importes sont decodes (FAB_CACHE)
     AVANT l'extraction : la scene WebGL les rend via un autre cache, donc sans ca
     instanceFaces() renvoie du vide pour eux et ils manquent au rendu photo. */
  function ensureMeshesDecoded() {
    return new Promise(function (resolve) {
      try {
        if (typeof MODE === 'undefined' || MODE !== 'scene' || typeof SCENE === 'undefined' || !SCENE.instances || typeof fabDecode !== 'function') { resolve(); return; }
        var pids = [];
        (function collect(list) { list.forEach(function (i) { if (!i) return; if (i.group && i.children) collect(i.children); else if (i.mode === 'fabprod' && i.prod && pids.indexOf(i.prod) < 0) pids.push(i.prod); }); })(SCENE.instances);
        if (!pids.length) { resolve(); return; }
        var left = pids.length, done = false;
        var to = setTimeout(function () { if (!done) { done = true; resolve(); } }, 8000);
        pids.forEach(function (pid) { fabDecode(pid, function () { if (done) return; if (--left <= 0) { done = true; clearTimeout(to); resolve(); } }); });
      } catch (e) { resolve(); }
    });
  }

  /* CARTE GRAPHIQUE REFUSEE : sur telephone, le systeme l'a coupee (memoire) et ne la rend qu'apres rechargement.
     On le dit simplement et un bouton recharge, rouvre la scene et relance le rendu. */
  function sansCarte(e) {
    var fr = typeof LANG === 'undefined' || LANG === 'fr';
    if (!tactileR() || !(window.WGL && WGL.gardeScene)) { alert('WebGPU présent mais aucun adaptateur GPU disponible.\n\n' + (e && e.message || '') + '\n\nLe GPU est probablement en liste noire ou indisponible (pilote, bureau à distance, machine virtuelle).'); return; }
    var b0 = document.getElementById('rtCoupe'); if (b0) b0.remove();
    var d = document.createElement('div'); d.id = 'rtCoupe'; d.setAttribute('role', 'alertdialog'); d.style.cssText = 'position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:20px;';
    var c = document.createElement('div'); c.style.cssText = 'background:#1a1d23;color:#e8e9ec;border-radius:14px;padding:18px;width:min(320px,100%);box-sizing:border-box;font:16px/1.45 system-ui;text-align:center;';
    var p = document.createElement('p'); p.style.cssText = 'margin:0 0 14px;'; p.textContent = fr ? 'Le téléphone manque de mémoire graphique. BPO va se recharger, rouvrir ta scène et relancer le rendu.' : 'The device is short of graphics memory. BPO will reload, reopen your scene and start the render again.';
    var ok = document.createElement('button'), non = document.createElement('button'), s = 'display:block;width:100%;min-height:46px;border:0;border-radius:10px;font:600 16px system-ui;';
    ok.textContent = fr ? 'Recharger et relancer' : 'Reload and restart'; ok.style.cssText = s + 'background:#ff8a3d;color:#151515;'; non.textContent = fr ? 'Plus tard' : 'Later'; non.style.cssText = s + 'background:none;color:#e8e9ec;margin-top:6px;';
    ok.onclick = async function () { ok.disabled = true; var t0 = ok.textContent; ok.textContent = fr ? 'Un instant…' : 'One moment…'; if (await WGL.gardeScene(true)) { location.reload(); return; } ok.disabled = false; ok.textContent = t0; p.textContent = fr ? 'Ta scène est trop lourde pour être gardée : enregistre-la, puis recharge la page.' : 'Your scene is too large to keep: save it, then reload the page.'; }; non.onclick = function () { d.remove(); };
    c.appendChild(p); c.appendChild(ok); c.appendChild(non); d.appendChild(c); document.body.appendChild(d); ok.focus();
  }
  /* ATTENTE (02/01/2027, demande AL) : dès l'appui, un carton par-dessus la vue dit où en est la préparation. La barre avance par une
     transition du navigateur : elle bouge même pendant qu'un calcul occupe la page. Chaque étape prend la durée notée la dernière fois. */
  var TOUR = 0, DUREES = 'BPO_RENDU_DUREES';
  function peint(n) { return new Promise(function (r) { var t = setTimeout(r, n || 160); requestAnimationFrame(function () { requestAnimationFrame(function () { clearTimeout(t); setTimeout(r, 0); }); }); }); }
  function attente(hote, longue) {
    var P = { vue: 500, objets: 700, lumiere: 500, moteur: longue ? 2500 : 250, image: 500 }, L = ['vue', 'objets', 'lumiere', 'moteur', 'image'], k0 = '', t0 = 0, lu = {};
    var NOM = { vue: 'Lecture de la scène', objets: 'Objets et végétation', lumiere: 'Lumière et matières', moteur: 'Moteur de rendu', image: 'Première image' };
    try { lu = JSON.parse(localStorage.getItem(DUREES)) || {}; } catch (e) {}
    L.forEach(function (k) { if (lu[k] > 0 && (k !== 'moteur' || !longue)) P[k] = Math.max(120, Math.min(15000, lu[k])); });
    var tot = L.reduce(function (s, k) { return s + P[k]; }, 0), calme = false; try { calme = matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (e) {}
    var c = document.createElement('div'); c.id = 'rtAttente'; c.setAttribute('role', 'status');
    c.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:3;width:min(340px,calc(100% - 32px));box-sizing:border-box;padding:16px 18px 14px;border-radius:12px;background:rgba(20,23,28,.95);border:1px solid #343a45;color:#e8e9ec;font:13px/1.4 system-ui;box-shadow:0 12px 44px rgba(0,0,0,.5);transition:opacity .2s;';
    var h = document.createElement('div'), p = document.createElement('div'), piste = document.createElement('div'), b = document.createElement('div'), bas = document.createElement('div'), e = document.createElement('span'), x = mkBtn(tr('Annuler'));
    h.textContent = tr('Le rendu photo se prépare'); h.style.cssText = 'font-weight:700;font-size:15px;';
    p.textContent = tr('Quelques secondes et l’image apparaît.'); p.style.cssText = 'color:#b6bcc6;margin-top:2px;';
    piste.style.cssText = 'height:6px;border-radius:3px;background:#2b313b;overflow:hidden;margin:13px 0 11px;';
    b.style.cssText = 'height:100%;width:100%;border-radius:3px;background:#ff8a3d;transform-origin:0 50%;transform:scaleX(.02);will-change:transform;';
    bas.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:30px;'; x.style.minHeight = tactileR() ? '44px' : '30px';
    piste.appendChild(b); bas.appendChild(e); bas.appendChild(x); c.appendChild(h); c.appendChild(p); c.appendChild(piste); c.appendChild(bas); hote.appendChild(c);
    function note(k) { var t = performance.now(); if (k0) lu[k0] = Math.round(t - t0); k0 = k; t0 = t; }
    return { bouton: x,
      etape: function (k) { note(k); if (k === 'moteur') setTimeout(function () { if (k0 === 'moteur') { p.textContent = tr('Première préparation du moteur : encore quelques secondes.'); } }, 1500); var s = 0, i = L.indexOf(k); for (var j = 0; j < i; j++) s += P[L[j]];
        e.textContent = tr(NOM[k]); b.style.transition = 'none'; b.style.transform = 'scaleX(' + Math.max(.02, s / tot) + ')'; b.getBoundingClientRect();
        b.style.transition = calme ? 'none' : 'transform ' + P[k] + 'ms cubic-bezier(.2,.6,.5,1)'; b.style.transform = 'scaleX(' + (s + P[k] * .94) / tot + ')'; return peint(k === 'vue' ? 900 : 160); },
      fin: function () { note(''); if (longue) delete lu.moteur; try { localStorage.setItem(DUREES, JSON.stringify(lu)); } catch (er) {} b.style.transition = 'transform .15s'; b.style.transform = 'none'; c.style.opacity = '0'; setTimeout(function () { c.remove(); }, 260); } };
  }
  /* copie de la vue affichée, à faire dans la tâche même où elle vient d'être dessinée */
  function figeVue(hote) { try { var a = document.getElementById('ambcv'), g = a && a.style.display !== 'none' && a.width > 2 ? a : document.getElementById('glcv'); if (!g || !(g.width > 2)) return;
    var c = document.createElement('canvas'); c.width = g.width; c.height = g.height; c.getContext('2d').drawImage(g, 0, 0); c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0;'; c.id = 'rtFond'; hote.insertBefore(c, hote.firstChild); } catch (e) {} }
  /* PRÉPARÉ D'AVANCE : le programme de calcul demande plusieurs secondes à la carte la première fois. Une scène à l'écran, rien touché depuis
     quatre secondes : on le prépare à ce moment-là. Jamais sur téléphone (mémoire) : là, seulement au lancement. */
  var chaud = false, touche = 0, auCalme = 0;
  function eauVue() { try { var m = BPO_ambiance.mouillage && BPO_ambiance.mouillage(); return m && m[0] > 0.01 ? m : null; } catch (e) { return null; } }
  function chauffe() { if (chaud || !window.BPO_RT || !BPO_RT.prepare || !BPO_RT.available()) return; chaud = true; var d = false; try { d = !DECOR_NON && BPO_ambiance.etat.on !== 0; } catch (e) {}
    BPO_RT.prepare(d, d ? eauVue() : null).catch(function () {}); }
  ['pointerdown', 'pointermove', 'wheel', 'keydown'].forEach(function (n) { window.addEventListener(n, function () { touche = performance.now(); }, { capture: true, passive: true }); });
  var _ch = setInterval(function () { if (chaud || tactileR()) { clearInterval(_ch); return; } try { if (document.hidden || window.BPO_RENDU_OUVERT || MODE !== 'scene' || !WGL.gActive || !SCENE.instances.length || performance.now() - touche < 4000) { auCalme = 0; return; } } catch (e) { return; } if (++auCalme > 2) chauffe(); }, 1000);
  async function launch() {
    if (host) return;
    if (!window.BPO_RT) { alert('Moteur de rendu non chargé (bpo-raytrace.js absent).'); return; }
    /* Diagnostic précis : au lieu d'un « WebGPU requis » opaque, on dit POURQUOI.
       - navigator.gpu absent  -> la fonctionnalité n'est pas activée (mauvais
         binaire, ou GPU coupé) ;
       - présent mais adaptateur null -> WebGPU actif mais aucun GPU utilisable
         (liste noire / pilote / session distante). */
    if (!navigator.gpu) {
      alert('WebGPU indisponible : navigator.gpu est absent.\n\n' +
            'L’app ne tourne probablement pas avec le main.js à jour (relance « npm start » dans desktop/), ' +
            'ou le GPU est désactivé. Test rapide : ouvre cette scène dans Chrome/Edge récent.');
      return;
    }
    if (!BPO_RT.available()) {
      alert('Le rendu photo nécessite WebGPU (application BPO desktop, ou Chrome/Edge récent).');
      return;
    }
    var vp = document.getElementById('vp') || document.body;
    var rect = vp.getBoundingClientRect();
    var scale = Math.min(1, 1280 / Math.max(1, rect.width));
    var W = Math.max(320, Math.round(rect.width * scale));
    var H = Math.max(240, Math.round(rect.height * scale));
    /* dimensions memorisees (0/absent = auto ecran) + focale */
    var RP0 = rpLoad();
    if (RP0 && RP0.rw > 0 && RP0.rh > 0) { W = Math.min(4096, RP0.rw); H = Math.min(4096, RP0.rh); }
    if (phOte) phOte(); phOuvre();   /* focale, ouverture, mise au point : celles de la vue, déjà en mémoire */

    host = document.createElement('div');
    host.style.cssText = 'position:absolute;inset:0;z-index:500;background:rgba(13,15,19,.35);display:flex;align-items:center;justify-content:center;';
    overlay = document.createElement('canvas'); overlay.width = W; overlay.height = H;
    overlay.style.cssText = 'flex:none;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;box-shadow:0 8px 50px rgba(0,0,0,.6);position:relative;z-index:1;opacity:0;transition:opacity .35s;';
    host.appendChild(overlay);
    /* TAILLE A L'ECRAN (25/12) : calculee, pas laissee a max-width/max-height — dans une boite flex, un telephone
       couche etirait l'image. En taille « Ecran », tourner le telephone refait l'image au nouveau format. */
    function ajuste() { if (!host || !overlay) return; var hw = host.clientWidth, hh = host.clientHeight; if (!hw || !hh) return;
      var k = Math.min(hw / W, hh / H); if (!tactileR()) k = Math.min(k, 1); overlay.style.width = Math.round(W * k) + 'px'; overlay.style.height = Math.round(H * k) + 'px'; }
    function tailleEcran() { var r = vp.getBoundingClientRect(), w = Math.max(1, r.width), h = Math.max(1, r.height), k = Math.min(1, 1280 / w); k = Math.max(k, 320 / w, 240 / h); return [Math.round(w * k), Math.round(h * k)]; }
    var tourne = 0;
    function suitEcran() { return !(RW_SET > 0 && RH_SET > 0); }   /* aucune dimension imposee */
    if (!(RP0 && RP0.rw > 0 && RP0.rh > 0)) { var te0 = tailleEcran(); W = te0[0]; H = te0[1]; overlay.width = W; overlay.height = H; }
    if (typeof ResizeObserver === 'function') { roHote = new ResizeObserver(function () { ajuste(); if (!renderer || !suitEcran()) return; clearTimeout(tourne);
      tourne = setTimeout(function () { if (!renderer || !host || !suitEcran()) return; var t = tailleEcran(); if (Math.abs(t[0] / t[1] - W / H) > 0.02) applyDims(t[0], t[1]); }, 350); }); roHote.observe(host); }

    /* Barre COMPACTE : juste l'échantillonnage + « Options ▾ » + Fermer. Tout le
       reste (export, sol, intérieur, ciel, curseurs) est dans un menu déroulant. */
    panel = document.createElement('div');
    panel.style.cssText = 'visibility:hidden;z-index:2;position:absolute;top:14px;left:50%;transform:translateX(-50%);display:flex;gap:8px;align-items:center;' +
      'background:rgba(26,29,35,.92);border:1px solid #343a45;border-radius:10px;padding:8px 12px;color:#e8e9ec;font:12px system-ui;';
    var lbl = document.createElement('span'); lbl.textContent = '0 ' + tr('échantillons');
    lbl.style.cssText = 'min-width:' + (tactileR() ? 104 : 120) + 'px;text-align:center;white-space:nowrap;';
    if (tactileR()) panel.style.width = 'max-content';
    var bOpts = mkBtn('⚙ Options ▾');
    var bClose = mkBtn('✕ ' + tr('Fermer'));
    panel.appendChild(lbl); panel.appendChild(bOpts); panel.appendChild(bClose);
    host.appendChild(panel);
    /* PALETTE d'options (26/08, demande AL) : colonne DOCKEE A DROITE du
       viewport — donc contre le panneau de parametres de l'app — et
       DEPLACABLE par son en-tete, comme « Ma bibliotheque ». Position
       memorisee dans les preferences de rendu (px/py). */
    var pal = document.createElement('div');
    pal.style.cssText = 'z-index:2;position:absolute;top:58px;right:8px;display:none;flex-direction:column;gap:8px;width:270px;max-height:calc(100% - 76px);overflow-y:auto;overflow-x:hidden;' +
      'background:rgba(26,29,35,.97);border:1px solid #343a45;border-radius:10px;padding:0 12px 11px;color:#e8e9ec;font:12px system-ui;box-shadow:0 10px 34px rgba(0,0,0,.55);';
    var palHead = document.createElement('div');
    palHead.textContent = '≡ ' + tr('Options de rendu');
    palHead.style.cssText = 'position:sticky;top:0;margin:0 -12px;padding:9px 12px 7px;cursor:grab;user-select:none;font-weight:700;' +
      'background:rgba(26,29,35,.97);border-bottom:1px solid #343a45;border-radius:10px 10px 0 0;';
    pal.appendChild(palHead);
    if (RP0 && RP0.px != null && RP0.py != null) {
      /* RE-ARRIMAGE (30/08, « les options s'affichent plus ») : la position
         memorisee vient d'une AUTRE largeur de viewport (bibliotheque
         ouverte/fermee, autre format) — restauree telle quelle, la palette
         s'ouvrait HORS CHAMP. On la ramene dans le cadre du viewport. */
      var _vr = vp.getBoundingClientRect();
      var _px = Math.max(0, Math.min((_vr.width || 800) - 80, RP0.px));
      var _py = Math.max(0, Math.min((_vr.height || 600) - 60, RP0.py));
      pal.style.right = 'auto'; pal.style.left = _px + 'px'; pal.style.top = _py + 'px';
    }
    palHead.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      var r0 = pal.getBoundingClientRect(), h0 = host.getBoundingClientRect();
      /* px/py demarrent A LA POSITION ACTUELLE : un simple clic sans
         mouvement ne doit pas teleporter la palette en 0,0 */
      var px = r0.left - h0.left, py = r0.top - h0.top;
      var sx = e.clientX - px, sy = e.clientY - py;
      palHead.style.cursor = 'grabbing';
      function mv(ev) {
        px = Math.max(0, Math.min(h0.width - 80, ev.clientX - sx));
        py = Math.max(0, Math.min(h0.height - 60, ev.clientY - sy));
        pal.style.right = 'auto'; pal.style.left = px + 'px'; pal.style.top = py + 'px';
      }
      function up() {
        palHead.style.cursor = 'grab';
        document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up);
        var o = rpLoad() || {}; o.px = px; o.py = py; rpSave(o);
      }
      document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
    });
    var menu = pal;   /* les options existantes s'empilent dans la palette */
    host.appendChild(pal);
    var bPng = mkBtn('⬇ ' + tr('Exporter PNG')); menu.appendChild(bPng);
    var _menuOpen = false;
    bOpts.onclick = function () { _menuOpen = !_menuOpen; pal.style.display = _menuOpen ? 'flex' : 'none'; bOpts.style.background = _menuOpen ? 'rgba(255,138,61,.95)' : '#242a33'; bOpts.style.color = _menuOpen ? '#151515' : '#e8e9ec'; bOpts.style.borderColor = _menuOpen ? '#ff8a3d' : '#3a4150';
      if (_menuOpen) {
        /* ceinture : si la palette est hors du cadre (position d'une autre
           session/largeur), on la redocke a droite plutot que de l'afficher
           dans le vide */
        var hr = host.getBoundingClientRect(), pr = pal.getBoundingClientRect();
        if (pr.left > hr.right - 40 || pr.top > hr.bottom - 40 || pr.right < hr.left + 40 || pr.bottom < hr.top + 20) {
          pal.style.right = '8px'; pal.style.left = 'auto'; pal.style.top = '58px';
          var _o = rpLoad() || {}; delete _o.px; delete _o.py; rpSave(_o);
        }
      } };
    vp.appendChild(host);
    var tour = ++TOUR, env, prog = null, att = attente(host, !(BPO_RT.pret && BPO_RT.pret(!DECOR_NON && !!(window.BPO_ambiance && BPO_ambiance.etat && BPO_ambiance.etat.on), eauVue())));
    function parti() { return tour !== TOUR; }
    att.bouton.onclick = function () { DECOR_NON = false; close(); };
    await att.etape('vue'); if (parti()) return;
    try { await BPO_RT.carte(); } catch (e) { if (parti()) return; close(); sansCarte(e); return; }
    if (parti()) return;

    /* le décor affiché dans la vue (null en Classique, en vue orthographique, sans WebGL 2, ou ciel choisi à la main) */
    DECOR = null; if (!DECOR_NON) try { DECOR = (window.BPO_ambiance && BPO_ambiance.rendu) ? BPO_ambiance.rendu() : null; } catch (e) { console.warn('[rendu] décor de la scène indisponible :', e && e.message); }
    if (!DECOR) try { WGL.render(); } catch (e) {}
    figeVue(host);
    window.BPO_RENDU_OUVERT = 1;                               /* la vue, cachée dessous, laisse la carte graphique au rendu */
    /* le programme se compile pendant qu'on lit la scène */
    var eau = DECOR && DECOR.mouille > 0.01 ? [DECOR.mouille, DECOR.pluie, DECOR.vent] : null; if (BPO_RT.prepare && !tactileR()) { BPO_RT.prepare(!!DECOR, eau).catch(function () {}); chaud = true; }   /* téléphone : un seul, celui qu'il faut, une fois la scène lue */
    try {
      var r0 = await BPO_RT.create(overlay); if (parti()) { r0.libere(); return; } renderer = r0;
    } catch (e) { if (parti()) return; close(); if (e && e.sansCarte) sansCarte(e); else alert('Init WebGPU échouée : ' + e.message); return; }
    BPO_RT.onPerte = function (i) { if (!renderer) return; close(); sansCarte(i); };       /* coupee en plein rendu */

    env = DECOR ? envDecor(DECOR) : getEnv();
    /* les DERNIERS réglages de l'utilisateur priment sur les défauts */
    var RP = rpLoad();
    if (!RENDER_GRASS_R) RENDER_GRASS_R = 90;   /* « Sans herbe » ne vaut que pour le rendu où on l'a choisi */
    if (RP && DECOR) { if (RP.interior != null) INTERIOR_ON = !!RP.interior; if (RP.grassR) RENDER_GRASS_R = RP.grassR; }
    else if (RP) {
      if (RP.sun != null) env.sunIntensity = RP.sun;
      if (RP.warm != null) env.warm = RP.warm;
      if (RP.expo != null) env.expo = RP.expo;
      if (RP.skyTop && RP.skyHor && RP.skyGround) {
        env.skyTop = RP.skyTop; env.skyHor = RP.skyHor; env.skyGround = RP.skyGround;
        if (RP.skyInt != null) env.skyInt = RP.skyInt;
        if (RP.sunAngle != null) env.sunAngle = RP.sunAngle;
      }
      if (RP.ground != null) GROUND_MODE = RP.ground;
      if (RP.interior != null) INTERIOR_ON = !!RP.interior;
      if (RP.grassR) RENDER_GRASS_R = RP.grassR;
    }
    try {
      var _T0 = performance.now(), _TL = [];
      function _tick(nom) { var t = performance.now(); _TL.push(nom + ' ' + Math.round(t - _T0) + 'ms'); _T0 = t; }
      try { await ensureMeshesDecoded(); } catch (e) {}
      try { if (window.BPO_ambiance && BPO_ambiance.natureCharge && BPO_ambiance.rendu && BPO_ambiance.etat.on !== false) await Promise.race([BPO_ambiance.natureCharge(), new Promise(function (r) { setTimeout(r, 6000); })]); } catch (e) {}   /* écorces et roches */
      if (parti()) return; _tick('decodage'); await att.etape('objets'); if (parti()) return; _T0 = performance.now();
      CRED_PRISE = true; CRED_FACES = null;   /* crédits des données : extractScene note les faces qu'elle rend (IM4) */
      var sc = extractScene();
      _tick('extraction+herbe'); await att.etape('lumiere'); if (parti()) return; _T0 = performance.now();
      CRED_PRISE = false;
      if (DECOR && DECOR.trou && env.amb) env.amb.trou = DECOR.trou.bb;   /* l'extraction a pu y ajouter la voirie */
      try { CRED_TXT = credTexte(CRED_FACES); } catch (eCred) { CRED_TXT = ''; }   /* crédits des données : ce que montre la vue rendue */
      CRED_FACES = null;
      if (!sc.triangles.length && !sc.bulk) { alert('Aucune géométrie à rendre.'); close(); return; }
      renderer.setScene({ triangles: sc.triangles, materials: sc.materials, bulk: sc.bulk });
      _tick('setScene/BVH');
      var _Q = sc.masques, _M = _Q.M;
      var _eau = eau;
      if (DECOR && renderer.activeRelief && (DECOR.nuages || _eau || sc.materials.some(function (m) { return m.ior > 5; }))) renderer.activeRelief(_M.length > 0, _eau);
      if (_M.length) renderer.activeMasques(_Q.nx, _Q.ny, _Q.S);
      /* tuiles de feuillage -> tableau de textures du moteur (ordre = couches) */
      if (sc.vegTiles && (sc.vegTiles.length || _M.length) && renderer.setVegTiles) {
        /* Le tableau de textures du moteur impose UNE taille de couche (celle de
           la premiere tuile) : les tuiles humains (1024/256) et staffage (512)
           cohabitent -> recalibrage canvas des discordantes, memoise. */
        var _tl = sc.vegTiles.map(function (n) {
          if (n.indexOf('__decor') === 0) return tuilesVeg()[+n.slice(7)];
          var T = (window.TEX_IMAGES && TEX_IMAGES[n]) || (sc.pbrT && sc.pbrT[n]); return (T && T.data) ? T : null;
        });
        /* 512 FIXE : prendre la taille de la premiere tuile faisait gonfler
           TOUT le tableau a 2048 des qu'un humain (peau 2048) passait devant —
           centaines de Mo envoyes au GPU, latence de plusieurs secondes au
           demarrage du rendu (vecu 24/08). */
        var _S = _Q.S;
        /* (_S est arrete a l'extraction, voir rangeMasques) 1024 quand la scene est LEGERE en tuiles (<= 6 couches) et qu'une tuile le vaut
           (carte du site drapee sur le relief, 12/09) : a 512, une carte de 530 m tombe a
           1 m par texel et rend flou ce que WebGL montre net. Les scenes a humains (2048,
           souvent > 6 couches) gardent 512 — c'est leur memoire qui avait fait plafonner. */
        if (_S) {
          window.__RT_TRS = window.__RT_TRS || {};
          _tl = _tl.map(function (T, _j) {
            if (!T || T.w === _S && T.h === _S) return T;
            var ck = sc.vegTiles[_j] + '@' + _S;
            if (__RT_TRS[ck]) return __RT_TRS[ck];
            var c1 = document.createElement('canvas'); c1.width = T.w; c1.height = T.h;
            c1.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(T.data), T.w, T.h), 0, 0);
            var c2 = document.createElement('canvas'); c2.width = _S; c2.height = _S;
            var g2 = c2.getContext('2d'); g2.drawImage(c1, 0, 0, _S, _S);
            var R2 = { data: g2.getImageData(0, 0, _S, _S).data, w: _S, h: _S };
            __RT_TRS[ck] = R2; return R2;
          });
        }
        _M.forEach(function (T) {
          for (var ty = 0; ty < _Q.ny; ty++) for (var tx = 0; tx < _Q.nx; tx++) {
            var D = new Uint8Array(_S * _S * 4);
            for (var y = 0; y < _S; y++) { var o = ((ty * _S + y) * T.w + tx * _S) * 4; D.set(T.data.subarray(o, o + _S * 4), y * _S * 4); }
            _tl.push({ data: D, w: _S, h: _S });
          }
        });
        if (_tl.length > 180) console.warn('[rendu] ' + _tl.length + ' couches de tuiles : proche de la limite du tableau de textures (256 typique) — au-dela, des tuiles seraient perdues.');
        renderer.setVegTiles(_tl);
        _tick('tuiles');
      }
      renderer.setCamera(getCamera(W / H));
      renderer.setEnv(env);
      if (DECOR && DECOR.nuages && renderer.setNuages) renderer.setNuages(DECOR.nuages);
      if (DECOR && DECOR.trou) renderer.setGroundTex(await createImageBitmap(DECOR.trou.c));   /* masque des bassins */
      renderer.setOpts({ bounces: DECOR ? 7 : 5 });
      if (parti()) return; await att.etape('moteur'); _T0 = performance.now(); if (parti()) return; if (renderer.pret) await renderer.pret(); if (parti()) return; _tick('programme');
      console.log('[rendu] demarrage :', _TL.join(' | '), '| tris=' + (sc.total || sc.triangles.length));
    } catch (e) { if (parti()) return; console.error('Rendu photo :', e); alert('Rendu photo — erreur : ' + e.message); close(); return; }
    /* Curseurs. Ceux qui changent la LUMIÈRE (soleil, direction) vident
       l'accumulateur via setEnv/reset ; exposition et ambiance sont du
       post-traitement, instantanés (pas de reset). */
    var ae = azElFromDir(env.sunDir), az = ae[0], el = ae[1];
    /* soleil mémorisé — sauf si la scène impose le sien (SUN.on) */
    if (!DECOR && RP && RP.az != null && !(window.SUN && SUN.on)) { az = RP.az; el = RP.el != null ? RP.el : el;
      env.sunDir = dirFromAzEl(az, el); env.sunColor = sunTint(el); renderer.setEnv(env); }
    function rpSnap() {
      /* PARTIR de l'objet memorise : px/py (position de la palette), focal et
         rw/rh y vivent aussi — un objet neuf les perdrait */
      var o = rpLoad() || {};
      if (DECOR) { o.interior = INTERIOR_ON; o.grassR = RENDER_GRASS_R; o.focal = FOCAL_MM; o.rw = RW_SET; o.rh = RH_SET; o.fmt = FMT; rpSave(o); phEcrit(); return; }   /* les réglages du ciel classique restent les siens */
      o.sun = env.sunIntensity; o.warm = env.warm; o.expo = env.expo; o.az = az; o.el = el;
      o.skyTop = env.skyTop; o.skyHor = env.skyHor; o.skyGround = env.skyGround; o.skyInt = env.skyInt;
      o.sunAngle = env.sunAngle; o.ground = GROUND_MODE; o.interior = INTERIOR_ON; o.photoSky = PHOTO_SKY;
      o.grassR = RENDER_GRASS_R; o.focal = FOCAL_MM; o.rw = RW_SET; o.rh = RH_SET; o.fmt = FMT;
      rpSave(o); phEcrit();
    }
    function applySun() {
      env.sunDir = dirFromAzEl(az, el);
      if (DECOR) { var C = BPO_ambiance.ciel(el); env.sunColor = C.sun; env.skyTop = C.zen; env.skyHor = C.hor; env.amb.glow = C.glow; env.amb.ex = C.ex; env.amb.lamp = C.lamp; applyLights();
        var _d = env.sunDir, _v = DECOR.dir; env.amb.nua = DECOR.nuages && _d[0] * _v[0] + _d[1] * _v[1] + _d[2] * _v[2] > 0.995 ? 1 : 0; }   /* la carte des nuages est éclairée par le soleil de la vue : s'il bouge, nuages simples */
      else env.sunColor = sunTint(el);
      renderer.setEnv(env);                 // recharge les uniformes + reset
    }
    /* ---- Image : focale + dimensions du rendu (26/08, demande AL) ---- */
    var RW_SET = (RP0 && RP0.rw > 0) ? W : 0, RH_SET = (RP0 && RP0.rh > 0) ? H : 0;
    var sFoc = mkSlider(tr('Focale'), 16, 135, 1, FOCAL_MM, function (v) {
      FOCAL_MM = v; renderer.setCamera(getCamera(W / H)); rpSnap();
    });
    menu.insertBefore(sFoc, bPng);
    /* ouverture (profondeur de champ) : valeurs photo, net partout par defaut */
    var apRow = document.createElement('label');
    apRow.style.cssText = 'display:flex;align-items:center;gap:4px;font-size:11px;color:#cfd3da;';
    var selAp = document.createElement('select');
    selAp.style.cssText = 'font:11px system-ui;background:#242a33;color:#e8e9ec;border:1px solid #3a4150;border-radius:6px;padding:3px 6px;cursor:pointer;flex:1;';
    OUVERTURES.forEach(function (o2) {
      var op = document.createElement('option'); op.value = o2[0]; op.textContent = tr(o2[1]); selAp.appendChild(op);
    });
    selAp.value = String(APERTURE_N);
    selAp.onchange = function () { APERTURE_N = +selAp.value; renderer.setCamera(getCamera(W / H)); rpSnap(); majFoy(); };
    apRow.appendChild(document.createTextNode(tr('Ouverture (flou)')));
    apRow.appendChild(selAp);
    menu.insertBefore(apRow, bPng);
    /* mise au point : au centre de la vue, ou sur ce qu'on vise */
    var foyRow = document.createElement('div'); foyRow.style.cssText = 'display:flex;align-items:center;gap:4px;font-size:11px;color:#cfd3da;';
    var foyT = document.createElement('span'), bFoyA = mkBtn(tr('Auto')), bFoyV = mkBtn(tr('Viser')); foyT.style.flex = '1'; foyRow.appendChild(foyT); foyRow.appendChild(bFoyA); foyRow.appendChild(bFoyV);
    function majFoy() { var e = BPO_photo.etat(); foyRow.style.display = APERTURE_N > 0 ? 'flex' : 'none'; foyT.textContent = tr('Mise au point'); bFoyA.style.background = e.vise ? '#242a33' : '#5a3a22'; bFoyV.style.background = phOte ? '#ff8a3d' : e.vise ? '#5a3a22' : '#242a33'; bFoyA.setAttribute('aria-pressed', !e.vise); bFoyV.setAttribute('aria-pressed', !!phOte); }
    bFoyA.onclick = function () { if (phOte) phOte(); FOYER = null; renderer.setCamera(getCamera(W / H)); rpSnap(); majFoy(); };
    bFoyV.onclick = function () { phVise(host, overlay, 1, null, function () { if (!renderer) return; if (!phOte) renderer.setCamera(getCamera(W / H)); majFoy(); }); };
    menu.insertBefore(foyRow, bPng); majFoy();
    /* ---- VUES NOMMEES : cadrage complet (camera + focale + format +
       ouverture) memorise par SCENE (id de la scene courante) ---- */
    var vueRow = document.createElement('div');
    vueRow.style.cssText = 'display:flex;align-items:center;gap:4px;font-size:11px;color:#cfd3da;';
    var selVue = document.createElement('select');
    selVue.style.cssText = 'font:11px system-ui;background:#242a33;color:#e8e9ec;border:1px solid #3a4150;border-radius:6px;padding:3px 4px;cursor:pointer;flex:1;min-width:60px;';
    function vueRefresh() {
      selVue.innerHTML = '';
      var op0 = document.createElement('option'); op0.value = ''; op0.textContent = '—'; selVue.appendChild(op0);
      (vuesLoad()[vScn()] || []).forEach(function (v2, i2) {
        var op = document.createElement('option'); op.value = i2; op.textContent = v2.nom; selVue.appendChild(op);
      });
    }
    vueRefresh();
    selVue.onchange = function () {
      if (selVue.value === '') return;
      var v2 = (vuesLoad()[vScn()] || [])[+selVue.value]; if (!v2) return;
      vuePose(v2); setSliderVal(sFoc, FOCAL_MM); selAp.value = String(APERTURE_N); majFoy();
      FMT = v2.fmt || 'libre'; selFmt.value = FMT; syncH();
      if (v2.rw > 0 && v2.rh > 0) { RW_SET = v2.rw; RH_SET = v2.rh; applyDims(v2.rw, v2.rh); }
      else {
        /* vue memorisee en mode « Ecran » : revenir VRAIMENT a l'auto — sans
           ce reset, des dimensions fixes courantes restaient en place et
           rpSnap les re-persistait (revue 26/08) */
        RW_SET = 0; RH_SET = 0;
        var rv = vp.getBoundingClientRect(), sv = Math.min(1, 1280 / Math.max(1, rv.width));
        applyDims(Math.max(320, Math.round(rv.width * sv)), Math.max(240, Math.round(rv.height * sv)));
      }
      rpSnap();
    };
    var bVueAdd = mkBtn('＋'); bVueAdd.title = tr('Mémoriser le cadrage actuel (caméra, focale, format, ouverture)');
    bVueAdd.onclick = function () { rpSnap(); var i2 = vueAjoute(); if (i2 < 0) return; vueRefresh(); selVue.value = String(i2); };
    var bVueDel = mkBtn('🗑'); bVueDel.title = tr('Supprimer la vue sélectionnée');
    bVueDel.onclick = function () {
      if (selVue.value === '') return;
      vueOte(+selVue.value); vueRefresh();
    };
    vueRow.appendChild(document.createTextNode(tr('Vue')));
    vueRow.appendChild(selVue); vueRow.appendChild(bVueAdd); vueRow.appendChild(bVueDel);
    menu.insertBefore(vueRow, bPng);
    var dimRow = document.createElement('div');
    dimRow.style.cssText = 'display:flex;align-items:center;gap:4px;font-size:11px;color:#cfd3da;flex-wrap:wrap;';
    function mkNum(v) {
      var n = document.createElement('input'); n.type = 'number'; n.min = 320; n.max = 4096; n.step = 10; n.value = v;
      n.style.cssText = 'width:56px;font:11px system-ui;background:#242a33;color:#e8e9ec;border:1px solid #3a4150;border-radius:6px;padding:3px 4px;';
      return n;
    }
    var inW = mkNum(W), inH = mkNum(H);
    /* FORMATS TYPES (26/08, demande AL) : le ratio asservit la hauteur a la
       largeur (champ H grise tant qu'un format est actif) ; « Libre » rend
       les deux champs independants. Persiste (rpSave.fmt). */
    var FMT_RATIOS = FORMATS.map(function (f) { return [f[0], tr(f[1]), f[2]]; });
    var FMT = (RP0 && RP0.fmt) || 'libre';
    function ratioOf(id) { for (var i = 0; i < FMT_RATIOS.length; i++) { if (FMT_RATIOS[i][0] === id) return FMT_RATIOS[i][2]; } return 0; }
    var selFmt = document.createElement('select');
    selFmt.style.cssText = 'font:11px system-ui;background:#242a33;color:#e8e9ec;border:1px solid #3a4150;border-radius:6px;padding:3px 4px;cursor:pointer;';
    FMT_RATIOS.forEach(function (f) { var o = document.createElement('option'); o.value = f[0]; o.textContent = f[1]; selFmt.appendChild(o); });
    selFmt.value = FMT;
    function syncH() {
      var r = ratioOf(FMT);
      if (r > 0) { inH.value = Math.max(240, Math.min(4096, Math.round(+inW.value / r))); inH.disabled = true; inH.style.opacity = '.45'; }
      else { inH.disabled = false; inH.style.opacity = ''; }
    }
    function applyDims(w2, h2) {
      W = Math.max(320, Math.min(4096, Math.round(w2))); H = Math.max(240, Math.min(4096, Math.round(h2)));
      inW.value = W; inH.value = H;
      ajuste();
      renderer.resize(W, H);                       /* stop + realloc + reset */
      renderer.setCamera(getCamera(W / H));
      renderer.start();
      rpSnap();
    }
    selFmt.onchange = function () {
      FMT = String(selFmt.value); syncH();
      if (ratioOf(FMT) > 0) { RW_SET = +inW.value; RH_SET = +inH.value; applyDims(RW_SET, RH_SET); }
      else rpSnap();
    };
    inW.oninput = syncH;
    syncH();
    var bDimOk = mkBtn('✓'); bDimOk.title = tr('Appliquer les dimensions');
    bDimOk.onclick = function () { syncH(); RW_SET = +inW.value; RH_SET = +inH.value; applyDims(RW_SET, RH_SET); };
    var bDimAuto = mkBtn(tr('Écran')); bDimAuto.title = tr('Revenir à la taille de la fenêtre (format libre)');
    bDimAuto.onclick = function () {
      RW_SET = 0; RH_SET = 0; FMT = 'libre'; selFmt.value = 'libre'; syncH();
      var t2 = tailleEcran(); applyDims(t2[0], t2[1]);
    };
    dimRow.appendChild(document.createTextNode(tr('Rendu')));
    dimRow.appendChild(selFmt);
    dimRow.appendChild(inW); dimRow.appendChild(document.createTextNode('×')); dimRow.appendChild(inH);
    dimRow.appendChild(bDimOk); dimRow.appendChild(bDimAuto);
    menu.insertBefore(dimRow, bPng);
    var sSun = mkSlider('☀', 0, 6, 0.1, env.sunIntensity, function (v) { env.sunIntensity = v; renderer.setEnv(env); rpSnap(); });
    var sEl  = mkSlider('↕', DECOR ? -9 : 4, 85, 1, el, function (v) { el = v; applySun(); rpSnap(); });      // hauteur
    var sAmb = mkSlider(tr('Amb'), 0, 1, 0.05, env.warm, function (v) { env.warm = v; rpSnap(); });
    /* Sélecteur de SOL : change le mode du matériau sol et recharge la scène
       (rebuild BVH + reset accumulateur). herbe / béton / aplat. */
    var groundMat = null; for (var _gi = 0; _gi < sc.materials.length; _gi++) { if (sc.materials[_gi]._ground) groundMat = sc.materials[_gi]; }
    /* herbe = tuile photo mappée dès qu'elle est chargée (repli : procédurale) */
    function solEffectif(mode) { return (mode === 1 && GAZON_BMP) ? 3 : mode; }
    if (!DECOR) menu.appendChild(mkGroundSelect(function (mode) {
      GROUND_MODE = mode;
      if (groundMat) { groundMat.grass = solEffectif(mode); renderer.setScene({ triangles: sc.triangles, materials: sc.materials, bulk: sc.bulk }); }
      rpSnap();
    }));
    var bHerbe = mkBtn('');
    function updHerbe() { bHerbe.textContent = (RENDER_GRASS_R === 0) ? 'Sans herbe' : ('Herbe ' + (DECOR ? Math.round(DECOR.nappes[RENDER_GRASS_R >= 90 ? 1 : 0][1][2]) : RENDER_GRASS_R) + ' m'); }
    updHerbe();
    bHerbe.title = 'Herbe 3D au rendu : 90 m (finale) / 45 m (brouillon, demarrage bien plus court) / sans';
    bHerbe.onclick = function () {
      RENDER_GRASS_R = (RENDER_GRASS_R === 90) ? 45 : (RENDER_GRASS_R === 45 ? 0 : 90);
      updHerbe();
      sc = extractScene();
      groundMat = null;
      for (var gi2 = 0; gi2 < sc.materials.length; gi2++) { if (sc.materials[gi2]._ground) groundMat = sc.materials[gi2]; }
      if (groundMat) groundMat.grass = solEffectif(GROUND_MODE);
      renderer.setScene({ triangles: sc.triangles, materials: sc.materials, bulk: sc.bulk });
      rpSnap();
    };
    menu.appendChild(bHerbe);
    if (!DECOR) loadGazon(renderer, function () {
      if (GROUND_MODE === 1 && groundMat && groundMat.grass !== 3) { groundMat.grass = 3; renderer.setScene({ triangles: sc.triangles, materials: sc.materials, bulk: sc.bulk }); }
    });
    /* Lumières : éclairage intérieur auto (toggle) + lampes manuelles de la scène. */
    function applyLights() { 
      var L = (INTERIOR_ON ? autoInteriorLights(sc.bb) : []), M = gatherManualLights();
      /* décor : même force de lampe que la vue, éteintes en plein jour */
      if (DECOR) { L.forEach(function (l) { l.intensity *= 0.3; }); M.forEach(function (l) { l.intensity *= 0.157 * env.amb.lamp; }); M = M.filter(function (l) { return l.intensity > 1e-3; }); }
      renderer.setLights(L.concat(M)); }
    applyLights();
    var bInt = mkBtn('Intérieur'); bInt.title = 'Éclairage intérieur automatique (lampes chaudes au plafond)';
    bInt.onmouseenter = null; bInt.onmouseleave = null;
    function updIntBtn() { bInt.style.background = INTERIOR_ON ? 'rgba(255,138,61,.95)' : '#242a33'; bInt.style.color = INTERIOR_ON ? '#151515' : '#e8e9ec'; bInt.style.borderColor = INTERIOR_ON ? '#ff8a3d' : '#3a4150'; }
    updIntBtn();
    bInt.onclick = function () { INTERIOR_ON = !INTERIOR_ON; updIntBtn(); applyLights(); rpSnap(); };
    menu.appendChild(bInt);
    /* Sélecteur d'AMBIANCE DE CIEL : applique un preset (dégradé + soleil) et
       resynchronise les curseurs soleil/hauteur/ambiance. */
    /* restauration du ciel photo memorise */
    PHOTO_SKY = DECOR ? '' : ((RP && RP.photoSky) || '');
    if (PHOTO_SKY) loadCiel(PHOTO_SKY, renderer);
    var selCiel = mkSkySelect(function (p) {
      /* passer du décor à un ciel classique (ou l'inverse) change le sol et les plantes : on relance */
      if (p.decor) { DECOR_NON = false; close(); launch(); return; }
      if (DECOR) { DECOR_NON = true; CIEL_ATTENTE = p; close(); launch(); return; }
      /* p.id present = ciel PHOTO : image + degrade assorti ; sinon retour au
         procedural. L'elevation suggeree (p.el) synchronise le curseur. */
      /* p.photo et non p.id : les presets CLASSIQUES ont aussi un id — sans ce
         marqueur, revenir a « Ciel clair » restait en mode photo. */
      PHOTO_SKY = p.photo ? p.id : '';
      loadCiel(PHOTO_SKY, renderer);
      env.skyTop = p.top.slice(); env.skyHor = p.hor.slice(); env.skyGround = p.gnd.slice(); env.skyInt = p.skyInt;
      env.sunIntensity = p.sun; env.sunAngle = p.ang; env.warm = p.warm; el = p.el;
      env.sunColor = sunTint(el); env.sunDir = dirFromAzEl(az, el);
      renderer.setEnv(env);
      setSliderVal(sSun, p.sun); setSliderVal(sEl, p.el); setSliderVal(sAmb, p.warm);
      rpSnap();
    });
    menu.appendChild(selCiel);
    menu.appendChild(sSun);
    menu.appendChild(mkSlider('⟳', 0, 360, 1, az, function (v) { az = v; applySun(); rpSnap(); }));   // azimut
    menu.appendChild(sEl);
    menu.appendChild(mkSlider(tr('Expo'), 0.1, 2, 0.05, env.expo, function (v) { env.expo = v; rpSnap(); }));
    menu.appendChild(sAmb);
    var vuUn = false;
    function montre() { if (parti() || !host) return; overlay.style.opacity = '1'; host.style.background = '#0d0f13'; panel.style.visibility = ''; att.fin(); setTimeout(function () { var f = host && host.querySelector('#rtFond'); if (f && !parti()) f.remove(); }, 420); }
    renderer.onProgress(function (n) { lbl.textContent = n + ' ' + tr('échantillons'); if (!vuUn) { vuUn = true; BPO_RT.carte().then(function (d) { return d.queue.onSubmittedWorkDone(); }).then(montre, montre); } });
    bPng.onclick = function () { var a = document.createElement('a'); a.download = 'BPO-rendu.png'; a.href = renderer.toPNG(); a.click(); };
    /* CRÉDITS DES DONNÉES (16/12/2026 ; 21/12/2026) : l'image téléchargée porte la mention notée au lancement (credPNG, qui
       répond une fois l'image décodée) ; sans mention, ou si la copie échoue, le téléchargement d'avant, à l'identique (dl0) */
    (function () {
      var dl0 = bPng.onclick;
      bPng.onclick = function () {
        var moi = this, args = arguments;
        if (!CRED_TXT) return dl0.apply(moi, args);
        credPNG(function (u) {
          if (!u) { dl0.apply(moi, args); return; }
          var a = document.createElement('a'); a.download = 'BPO-rendu.png'; a.href = u; a.click();
        });
      };
    })();
    bClose.onclick = function () { DECOR_NON = false; close(); };   /* le prochain rendu suit de nouveau la scène */
    /* ---- POINT DE VUE ajustable depuis le rendu (26/08, demande AL) ----
       Memes gestes que le viewer : glisser = orbite, clic droit / Maj = pan,
       molette = zoom vers le curseur. On modifie DIRECTEMENT WGL.cam :
       fermer le rendu retrouve la meme vue dans le viewer. Chaque geste
       relance l'accumulation (setCamera -> reset), l'image converge a
       l'arret — le comportement normal d'un path tracer interactif. */
    (function () {
      var c = (window.WGL && WGL.cam) ? WGL.cam : window.cam;
      if (!c) return;
      var mode = 0, lx = 0, ly = 0;
      function applyCam() { try { renderer.setCamera(getCamera(W / H)); } catch (e) {} }
      overlay.style.cursor = 'grab';
      overlay.title = tr('Glisser : orbite — clic droit / Maj : déplacement — molette : zoom');
      overlay.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      /* TELEPHONE (25/12) : gestes lus sur les evenements tactiles, sur toute la zone de rendu (marges comprises).
         Un doigt = orbite ; deux doigts = deplacement et zoom. Pendant le geste, image reduite et peu de rebonds
         pour repondre tout de suite ; pleine qualite au lacher. */
      var T0 = null, vif = 0, vifT = 0, camRaf = 0, bon = 5;
      function applyCamR() { if (camRaf) return; camRaf = requestAnimationFrame(function () { camRaf = 0; if (renderer) applyCam(); }); }
      function rapide() { clearTimeout(vifT); if (vif || !renderer) return; vif = 1; try { bon = (renderer.opts && renderer.opts.bounces) || 5; if (renderer.opts) renderer.opts.bounces = 2; var k = Math.min(1, Math.sqrt(60000 / (W * H))); renderer.resize(Math.max(64, Math.round(W * k)), Math.max(64, Math.round(H * k))); applyCam(); renderer.start(); } catch (e) {} }
      function net() { clearTimeout(vifT); vifT = setTimeout(function () { if (!vif || !renderer) return; vif = 0; try { if (renderer.opts) renderer.opts.bounces = bon; renderer.resize(W, H); applyCam(); renderer.start(); } catch (e) {} }, 220); }
      function lit(e) { var L = e.touches, a = L[0], b = L[1]; return b ? { n: 2, x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, d: Math.max(20, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)) } : { n: 1, x: a.clientX, y: a.clientY, d: 0 }; }
      function hors(e) { return (panel && panel.contains(e.target)) || (pal && pal.contains(e.target)); }
      host.style.touchAction = 'none';
      host.addEventListener('touchstart', function (e) { if (hors(e)) return; e.preventDefault(); e.stopPropagation(); T0 = lit(e); aide.style.opacity = 0; }, { passive: false });
      host.addEventListener('touchmove', function (e) {
        if (!T0 || hors(e)) return; e.preventDefault(); e.stopPropagation(); var t = lit(e); if (t.n !== T0.n) { T0 = t; return; }
        var dx = t.x - T0.x, dy = t.y - T0.y; if (!vif && t.n === 1 && Math.hypot(dx, dy) < 4) return; rapide();
        if (t.n === 1) { c.th -= dx * 0.008; c.ph = Math.max(0.15, Math.min(2.9, c.ph - dy * 0.008));
          if ((c.ty || 0) >= 0 && c.r > 0) c.ph = Math.min(c.ph, Math.max(1.2, Math.acos(Math.max(-1, Math.min(1, (0.25 - (c.ty || 0)) / c.r))))); }
        else { if (window.WGL && WGL.pan) WGL.pan(dx, dy, overlay.clientHeight || H); if (window.WGL && WGL.pinchZoom) { var rz = overlay.getBoundingClientRect(); WGL.pinchZoom(t.d / T0.d, t.x - rz.left - rz.width / 2, t.y - rz.top - rz.height / 2, rz.height || H); } else c.r = Math.max(0.05, Math.min(4000, (c.r || 10) * T0.d / t.d)); }
        T0 = t; applyCamR(); }, { passive: false });
      ['touchend', 'touchcancel'].forEach(function (n) { host.addEventListener(n, function (e) { if (!T0) return; if (e.touches.length) { T0 = lit(e); return; } T0 = null; net(); }); });
      var aide = document.createElement('div'); aide.textContent = (typeof LANG === 'undefined' || LANG === 'fr') ? 'Un doigt : tourner · Deux doigts : déplacer, zoomer' : 'One finger: rotate · Two fingers: move, zoom';
      aide.style.cssText = 'position:absolute;left:50%;bottom:16px;transform:translateX(-50%);width:max-content;max-width:88%;box-sizing:border-box;padding:8px 14px;border-radius:18px;background:rgba(18,22,30,.82);color:#fff;font:500 14px/1.35 system-ui;text-align:center;pointer-events:none;transition:opacity .5s;';
      if (tactileR()) host.appendChild(aide);
      overlay.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'touch') return;                 /* lu plus haut */
        mode = (e.button === 2 || e.button === 1 || e.shiftKey || e.altKey) ? 2 : 1;
        lx = e.clientX; ly = e.clientY;
        overlay.setPointerCapture && overlay.setPointerCapture(e.pointerId);
        overlay.style.cursor = 'grabbing';
        e.preventDefault();
      });
      function fin() { mode = 0; overlay.style.cursor = 'grab'; }
      overlay.addEventListener('pointerup', fin);
      overlay.addEventListener('pointercancel', fin);
      overlay.addEventListener('pointermove', function (e) {
        if (!mode) return;
        var dx = e.clientX - lx, dy = e.clientY - ly;
        if (mode === 1) {
          c.th -= dx * 0.01; c.ph -= dy * 0.01;
          c.ph = Math.max(0.15, Math.min(2.9, c.ph));
        } else if (window.WGL && WGL.pan) {
          WGL.pan(dx, dy, overlay.clientHeight || H);
        }
        lx = e.clientX; ly = e.clientY; applyCam();
      });
      overlay.addEventListener('wheel', function (e) {
        e.preventDefault();
        if (window.WGL && WGL.wheelZoom) {
          var rc = overlay.getBoundingClientRect();
          WGL.wheelZoom(e.deltaY, e.clientX - (rc.left + rc.width / 2), e.clientY - (rc.top + rc.height / 2), rc.height);
        } else { c.r = Math.max(0.05, Math.min(4000, (c.r || 10) * Math.exp((e.deltaY > 0 ? 1 : -1) * 0.12))); }
        applyCam();
      }, { passive: false });
    })();
    att.etape('image'); renderer.start();
    if (CIEL_ATTENTE) { var pA = CIEL_ATTENTE; CIEL_ATTENTE = null; selCiel.choisir(pA); }
  }

  function close() {
    window.BPO_RENDU_OUVERT = 0; TOUR++; CRED_PRISE = false; if (phOte) phOte(); phFerme();
    try { if (renderer) renderer.stop(); } catch (e) {}
    /* rendre la memoire graphique : sans cela, quelques rendus suffisaient a un telephone pour couper tout l'affichage 3D */
    try { if (renderer && renderer.libere) renderer.libere(); } catch (e) {}
    renderer = null; if (roHote) { roHote.disconnect(); roHote = null; }
    if (host && host.parentNode) host.parentNode.removeChild(host);
    host = null;
    /* la camera a pu bouger PENDANT le rendu : resynchroniser le viewer */
    try { if (window.WGL && WGL.render) WGL.render(); } catch (e) {} try { drawGizov(); } catch (e) {} phDit();
  }

  /* Point d'entrée global : permet à un bouton de app.html (celui qui a remplacé
     le rendu IA dans les paramètres) de lancer le rendu photo. */
  try { window.BPO_photoRender = launch; window.BPO_rtScene = extractScene; window.BPO_rtDecor = function () { return DECOR; }; } catch (e) {}

  function mkBtn(txt) {
    var b = document.createElement('button'); b.textContent = txt;
    b.style.cssText = 'white-space:nowrap;font:12px system-ui;padding:5px 10px;border-radius:7px;border:1px solid #3a4150;background:#242a33;color:#e8e9ec;cursor:pointer;';
    b.onmouseenter = function () { b.style.borderColor = '#ff8a3d'; };
    b.onmouseleave = function () { b.style.borderColor = '#3a4150'; };
    return b;
  }
  function mkSlider(name, min, max, step, val, fn) {
    var w = document.createElement('label');
    w.style.cssText = 'display:flex;align-items:center;gap:4px;font-size:11px;color:#cfd3da;width:100%;';
    var s = document.createElement('input'); s.type = 'range'; s.min = min; s.max = max; s.step = step; s.value = val;
    /* toute la largeur de la palette : piste longue = reglage fin (26/08 AL) */
    s.style.cssText = 'flex:1;min-width:90px;';
    var t = document.createElement('span'); t.textContent = (+val).toFixed(2);
    t.style.cssText = 'min-width:30px;text-align:right;color:#8b92a0;';
    s.oninput = function () { t.textContent = (+s.value).toFixed(2); fn(+s.value); };
    w.appendChild(document.createTextNode(name)); w.appendChild(s); w.appendChild(t); return w;
  }
  /* recale la valeur affichée d'un curseur (sans déclencher son oninput) */
  function setSliderVal(w, v) { if (!w) return; var inp = w.querySelector('input'), sp = w.querySelector('span'); if (inp) inp.value = v; if (sp) sp.textContent = (+v).toFixed(2); }

  /* Ambiances de ciel : chaque preset pilote le dégradé (zénith/horizon/sol),
     l'intensité du ciel, et le soleil (intensité, taille angulaire, hauteur).
     top/hor/gnd en linéaire 0..1 ; el = hauteur du soleil en degrés. */
  var SKY_PRESETS = [
    { id: 'clair',      label: 'Ciel clair',        top: [0.34, 0.55, 0.85], hor: [0.80, 0.87, 0.95], gnd: [0.42, 0.44, 0.42], skyInt: 0.60, sun: 3.6, ang: 0.025, el: 34, warm: 0.50 },
    { id: 'beau',       label: 'Grand beau',        top: [0.20, 0.45, 0.83], hor: [0.72, 0.83, 0.94], gnd: [0.40, 0.43, 0.42], skyInt: 0.64, sun: 4.4, ang: 0.020, el: 62, warm: 0.45 },
    { id: 'couvert',    label: 'Couvert',           top: [0.70, 0.72, 0.76], hor: [0.80, 0.82, 0.85], gnd: [0.55, 0.56, 0.57], skyInt: 0.95, sun: 0.7, ang: 0.120, el: 55, warm: 0.60 },
    { id: 'brume',      label: 'Brumeux',           top: [0.62, 0.66, 0.72], hor: [0.86, 0.88, 0.90], gnd: [0.55, 0.56, 0.56], skyInt: 0.90, sun: 1.4, ang: 0.070, el: 40, warm: 0.55 },
    { id: 'doree',      label: 'Heure dorée',       top: [0.34, 0.42, 0.62], hor: [0.98, 0.74, 0.48], gnd: [0.50, 0.40, 0.30], skyInt: 0.60, sun: 3.2, ang: 0.030, el: 9,  warm: 0.62 },
    { id: 'couchant',   label: 'Coucher de soleil', top: [0.18, 0.22, 0.42], hor: [1.00, 0.54, 0.30], gnd: [0.45, 0.32, 0.26], skyInt: 0.55, sun: 2.6, ang: 0.035, el: 3,  warm: 0.70 },
    { id: 'crepuscule', label: 'Crépuscule',        top: [0.05, 0.08, 0.19], hor: [0.19, 0.25, 0.44], gnd: [0.12, 0.14, 0.20], skyInt: 0.50, sun: 0.5, ang: 0.050, el: 2,  warm: 0.55 },
    { id: 'studio',     label: 'Studio neutre',     top: [0.55, 0.56, 0.58], hor: [0.62, 0.63, 0.65], gnd: [0.40, 0.40, 0.42], skyInt: 0.85, sun: 1.6, ang: 0.060, el: 48, warm: 0.50 }
  ];
  /* Ciels PHOTO (23/08) : panoramas equirectangulaires de Poly Haven, en CC0
     (domaine public — usage commercial et redistribution libres, attribution
     non requise). Variantes « pure sky » : ciel seul, sans paysage sous
     l'horizon, indispensable puisque la voute est vue de tous cotes.
     CHAQUE image a ete ROULEE pour amener son soleil au centre : le shader
     echantillonne uS = fract((atan2(d.x,d.z) - azimutSoleil)/2pi + 0.5), donc le
     soleil du moteur tombe toujours a u = 0,5. Sans ce recentrage on verrait
     DEUX soleils, celui de la photo et celui du calcul.
     Les reglages ci-dessous sont MESURES sur les images (couleurs par bandes,
     hauteur du soleil, durete deduite du rapport de pointe sur le HDR non
     ecrete) — voir prepare-ciels-polyhaven.py. L'elevation reste modifiable au
     curseur, elle n'est qu'un point de depart coherent. */
  var CIELS_PHOTO = [
    { id: 'grand_beau', label: '📷 Grand beau', top: [0.289, 0.419, 0.659], hor: [0.740, 0.825, 0.907], gnd: [0.272, 0.369, 0.558], skyInt: 1.0, sun: 2.48, ang: 0.026, el: 28, warm: 0.56, photo: 1 },
    { id: 'bleu_ete', label: '📷 Bleu d\u2019\u00e9t\u00e9', top: [0.360, 0.433, 0.494], hor: [0.651, 0.678, 0.652], gnd: [0.381, 0.406, 0.418], skyInt: 1.0, sun: 1.81, ang: 0.054, el: 46, warm: 0.78, photo: 1 },
    { id: 'cumulus', label: '📷 Cumulus', top: [0.587, 0.626, 0.720], hor: [0.610, 0.631, 0.691], gnd: [0.348, 0.385, 0.487], skyInt: 1.0, sun: 2.11, ang: 0.041, el: 46, warm: 0.53, photo: 1 },
    { id: 'pommele', label: '📷 Ciel pommel\u00e9', top: [0.336, 0.415, 0.529], hor: [0.656, 0.675, 0.692], gnd: [0.375, 0.407, 0.461], skyInt: 1.0, sun: 2.66, ang: 0.020, el: 39, warm: 0.56, photo: 1 },
    { id: 'voile_leger', label: '📷 Voile l\u00e9ger', top: [0.643, 0.707, 0.816], hor: [0.615, 0.631, 0.680], gnd: [0.301, 0.356, 0.464], skyInt: 1.0, sun: 2.33, ang: 0.032, el: 75, warm: 0.56, photo: 1 },
    { id: 'couvert', label: '📷 Couvert', top: [0.744, 0.743, 0.744], hor: [0.505, 0.492, 0.474], gnd: [0.412, 0.412, 0.411], skyInt: 1.0, sun: 0.85, ang: 0.105, el: 36, warm: 0.56, photo: 1 },
    { id: 'dramatique', label: '📷 Dramatique', top: [0.590, 0.628, 0.683], hor: [0.496, 0.515, 0.534], gnd: [0.377, 0.392, 0.425], skyInt: 1.0, sun: 1.05, ang: 0.084, el: 59, warm: 0.59, photo: 1 },
    { id: 'heure_doree', label: '📷 Heure dor\u00e9e', top: [0.341, 0.448, 0.595], hor: [0.644, 0.633, 0.620], gnd: [0.340, 0.398, 0.483], skyInt: 1.0, sun: 1.15, ang: 0.080, el: 14, warm: 0.78, photo: 1 },
    { id: 'crepuscule', label: '📷 Cr\u00e9puscule', top: [0.477, 0.515, 0.676], hor: [0.592, 0.520, 0.582], gnd: [0.390, 0.381, 0.487], skyInt: 1.0, sun: 0.85, ang: 0.096, el: 18, warm: 0.78, photo: 1 },
    { id: 'aube', label: '📷 Aube', top: [0.294, 0.422, 0.702], hor: [0.701, 0.714, 0.761], gnd: [0.278, 0.366, 0.578], skyInt: 1.0, sun: 1.49, ang: 0.066, el: 8, warm: 0.71, photo: 1 }
  ];
  function mkSkySelect(fn) {
    var w = document.createElement('label');
    w.style.cssText = 'display:flex;align-items:center;gap:4px;font-size:11px;color:#cfd3da;';
    var s = document.createElement('select');
    s.style.cssText = 'font:11px system-ui;background:#242a33;color:#e8e9ec;border:1px solid #3a4150;border-radius:6px;padding:3px 6px;cursor:pointer;';
    if (DECOR || DECOR_NON) { var oD = document.createElement('option'); oD.value = 'decor'; oD.textContent = (BPO_ambiance.tr || tr)('Décor naturel'); s.appendChild(oD); }
    if (DECOR_NON) s.value = '1';
    SKY_PRESETS.forEach(function (p, i) { var o = document.createElement('option'); o.value = i; o.textContent = p.label; s.appendChild(o); });
    CIELS_PHOTO.forEach(function (p) { var o = document.createElement('option'); o.value = 'ph:' + p.id; o.textContent = p.label; s.appendChild(o); });
    if (PHOTO_SKY) s.value = 'ph:' + PHOTO_SKY;   /* reflete le ciel restaure des preferences */
    s.onmouseenter = function () { s.style.borderColor = '#ff8a3d'; };
    s.onmouseleave = function () { s.style.borderColor = '#3a4150'; };
    s.onchange = function () {
      var v = String(s.value);
      if (v === 'decor') { fn({ decor: 1 }); return; }
      if (v.indexOf('ph:') === 0) {
        var id = v.slice(3), p = null;
        for (var i = 0; i < CIELS_PHOTO.length; i++) { if (CIELS_PHOTO[i].id === id) p = CIELS_PHOTO[i]; }
        if (p) fn(p);
      } else { fn(SKY_PRESETS[+v]); }
    };
    w.appendChild(document.createTextNode('Ciel')); w.appendChild(s);
    w.choisir = function (p) { s.value = p.photo ? 'ph:' + p.id : String(SKY_PRESETS.indexOf(p)); fn(p); };
    return w;
  }
  /* Sélecteur de SOL : herbe / béton / aplat (procéduraux dans le path tracer). */
  function mkGroundSelect(fn) {
    var w = document.createElement('label');
    w.style.cssText = 'display:flex;align-items:center;gap:4px;font-size:11px;color:#cfd3da;';
    var s = document.createElement('select');
    s.style.cssText = 'font:11px system-ui;background:#242a33;color:#e8e9ec;border:1px solid #3a4150;border-radius:6px;padding:3px 6px;cursor:pointer;';
    [['1', 'Herbe'], ['2', 'Béton'], ['0', 'Uni']].forEach(function (o) { var op = document.createElement('option'); op.value = o[0]; op.textContent = o[1]; s.appendChild(op); });
    s.onmouseenter = function () { s.style.borderColor = '#ff8a3d'; };
    s.onmouseleave = function () { s.style.borderColor = '#3a4150'; };
    s.value = String(GROUND_MODE);   /* affiche le mode courant (restauré des préférences) */
    s.onchange = function () { fn(+s.value); };
    w.appendChild(document.createTextNode('Sol')); w.appendChild(s); return w;
  }

  function addButton() {
    if (document.getElementById('bpo-pt-btn')) return;
    /* On le place DANS le viewport (#vp), juste sous la barre supérieure — donc
       aligné à droite comme le bouton WebGL (barre à ~8px, hauteur ~30px). Si le
       viewer est reconstruit, le bouton disparaît et ensure() le ré-ajoute (cf.
       MutationObserver plus bas). Repli sur le body si #vp est absent. */
    var vp = document.getElementById('vp');
    var root = vp || document.body || document.documentElement; if (!root) return;
    var b = document.createElement('button'); b.id = 'bpo-pt-btn';
    b.innerHTML = '🎞 ' + tr('Rendu photo');
    b.title = tr('Rendu photoréaliste (path tracing)');
    var pos = vp ? 'position:absolute;top:8px;right:8px;z-index:8;'
                 : 'position:fixed;top:8px;right:8px;z-index:99998;';
    b.style.cssText = pos + 'height:var(--tbH,30px);font:600 11px system-ui;padding:0 11px;display:inline-flex;align-items:center;' +
      'border-radius:6px;border:1px solid #ff8a3d;background:rgba(255,138,61,.95);color:#151515;cursor:pointer;box-shadow:0 2px 12px rgba(0,0,0,.4);';
    b.onclick = launch; b.onpointerenter = function (e) { if (e.pointerType === 'mouse') try { if (MODE === 'scene') chauffe(); } catch (er) {} };
    root.appendChild(b);
    /* petit libellé « beta » juste sous le bouton, aligné à droite */
    var bt = document.createElement('div'); bt.id = 'bpo-pt-beta'; bt.textContent = 'beta';
    var bpos = vp ? 'position:absolute;top:40px;right:10px;z-index:8;'
                  : 'position:fixed;top:40px;right:10px;z-index:99998;';
    bt.style.cssText = bpos + 'font:600 9px system-ui;letter-spacing:.5px;text-transform:uppercase;' +
      'color:#ff8a3d;opacity:.85;pointer-events:none;text-align:right;';
    root.appendChild(bt);
  }

  function ensure() { try { addButton(); } catch (e) {} }
  ensure();
  document.addEventListener('DOMContentLoaded', ensure);
  window.addEventListener('load', ensure);
  var _n = 0, _iv = setInterval(function () { ensure(); if (++_n > 40) clearInterval(_iv); }, 500);
  try {
    var _mo = new MutationObserver(function () { if (!document.getElementById('bpo-pt-btn')) ensure(); });
    _mo.observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}
})();
