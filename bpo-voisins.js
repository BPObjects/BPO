/* ============================================================================
   bpo-voisins.js (29/12/2026) — bâtiments voisins d'un site, sans dessin. Données IGN, Licence Ouverte 2.0.
   Prolonge la chaîne des bâtiments de contexte (CTX.buildings -> addContext -> ctxBuilding) :
   - emprises et attributs : BD TOPO (WFS Géoplateforme) à la place d'Overpass ;
   - hauteurs et toits : modèle de surface LiDAR HD (WMS raster, grille brute de flottants,
     même appel que loadSiteDEM), maille 0,5 m, dans la projection de la carte ;
   - texture des toits : BD ORTHO 20 cm, plaquée à la verticale (UV = position en plan) ;
   - façades : teinte unie selon l'époque de construction (aucune photo tierce).
   Bâtiments à moins de `proche` mètres de la parcelle du site : toit RELEVÉ maille par maille,
   découpé à l'emprise. Au-delà : prisme à toit plat, à la hauteur médiane du LiDAR.
   Repère : celui du site (osmrLocal : x est, z sud, mètres), origine = SITE.lat / SITE.lon.
   Chargé APRÈS app.html ; ne modifie aucune fonction en place, enveloppe addContext.
   Usage : BPO_voisins.charger({rayon:80, proche:40}).then(function(bilan){ ... })
   ============================================================================ */
(function () {
  'use strict';
  var WFS = 'https://data.geopf.fr/wfs/ows', WMS = 'https://data.geopf.fr/wms-r/wms';
  var MNS = 'IGNF_LIDAR-HD_MNS_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93', MNT = 'IGNF_LIDAR-HD_MNT_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93';
  var RGE = 'ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES';
  var ORTHO = 'HR.ORTHOIMAGERY.ORTHOPHOTOS', TU = 512, MG = 8, R3 = 6378137, HMIN = 2.0;
  var V = window.BPO_voisins = { etat: null, on: 1 };

  /* le service refuse parfois une requête sous la charge : trois essais avant de renoncer */
  function encore(f, n) { n = n || 0; return f().catch(function (e) { if (n >= 2) throw e; return new Promise(function (r) { setTimeout(r, 1500 * (n + 1)); }).then(function () { return encore(f, n + 1); }); }); }
  function va(u) {   /* fetch borné : 60 s */
    var c = window.AbortController ? new AbortController() : null, t = c && setTimeout(function () { c.abort(); }, 60000);
    return fetch(u, c ? { signal: c.signal } : undefined).finally(function () { clearTimeout(t); });
  }
  function jget(u) { return encore(function () { return va(u).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + u.slice(0, 90)); return r.json(); }); }); }
  function bil(layer, bb, N) { return encore(function () { return grille(layer, bb, N); }); }
  function image(bb, P) { return encore(function () { return photo(bb, P); }); }
  function grille(layer, bb, N) {
    var u = WMS + '?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=' + layer + '&STYLES=&CRS=EPSG:3857&BBOX=' + bb.join(',') + '&WIDTH=' + N + '&HEIGHT=' + N + '&FORMAT=image/x-bil;bits=32';
    return va(u).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then(function (buf) {
      if (buf.byteLength !== N * N * 4) throw new Error('grille ' + layer + ' : taille ' + buf.byteLength);
      var dv = new DataView(buf), z = new Float32Array(N * N), ok = 0;
      for (var i = 0; i < N * N; i++) { var v = dv.getFloat32(i * 4, true); if (isFinite(v) && v > -1000 && v < 9000) { z[i] = v; ok++; } else z[i] = NaN; }
      return { z: z, ok: ok / (N * N) };
    });
  }
  function photo(bb, P) {
    return new Promise(function (res, rej) {
      var im = new Image(); im.crossOrigin = 'anonymous'; setTimeout(function () { rej(new Error('orthophoto : délai dépassé')); }, 90000);
      im.onload = function () { try { var c = document.createElement('canvas'); c.width = P; c.height = P; var g = c.getContext('2d'); g.drawImage(im, 0, 0, P, P); res(g.getImageData(0, 0, P, P)); } catch (e) { rej(e); } };
      im.onerror = function () { rej(new Error('orthophoto indisponible')); };
      im.src = WMS + '?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=' + ORTHO + '&STYLES=&CRS=EPSG:3857&BBOX=' + bb.join(',') + '&WIDTH=' + P + '&HEIGHT=' + P + '&FORMAT=image/jpeg';
    });
  }
  function aire(p) { var a = 0; for (var i = 0; i < p.length; i++) { var q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; }
  function dedans(x, z, b) { if (!_inPoly(x, z, b.poly)) return false; for (var h = 0; h < b.holes.length; h++) if (_inPoly(x, z, b.holes[h])) return false; return true; }
  function dSeg(px, pz, a, b) { var dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l)) : 0; return Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz); }
  function dPoly(A, B) {   /* distance entre deux contours (0 si l'un a un sommet dans l'autre) */
    var d = Infinity, i, j;
    for (i = 0; i < A.length; i++) { if (_inPoly(A[i][0], A[i][1], B)) return 0; for (j = 0; j < B.length; j++) d = Math.min(d, dSeg(A[i][0], A[i][1], B[j], B[(j + 1) % B.length])); }
    for (j = 0; j < B.length; j++) { if (_inPoly(B[j][0], B[j][1], A)) return 0; for (i = 0; i < A.length; i++) d = Math.min(d, dSeg(B[j][0], B[j][1], A[i], A[(i + 1) % A.length])); }
    return d;
  }
  function anneau(c) {   /* anneau GeoJSON (lon, lat[, z]) -> repère du site, sans sommet répété */
    var o = []; c.forEach(function (q) { var p = osmrLocal(q[1], q[0]), l = o[o.length - 1]; if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.01) o.push(p); });
    while (o.length > 2 && Math.hypot(o[0][0] - o[o.length - 1][0], o[0][1] - o[o.length - 1][1]) <= 0.01) o.pop();
    return o;
  }
  function teinte(p) {   /* façade : teinte type selon l'époque (BD TOPO date_d_apparition) — indicatif */
    var an = p.date_d_apparition ? parseInt(String(p.date_d_apparition).slice(0, 4), 10) : 0;
    if (!an) return [226, 224, 220]; if (an < 1915) return [224, 215, 196]; if (an < 1946) return [216, 204, 188]; if (an < 1976) return [228, 226, 220]; return [234, 234, 232];
  }
  function comble(a, nx, ny) {   /* NaN comblés de proche en proche par la moyenne des voisins connus */
    for (var pass = 0; pass < 200; pass++) {
      var nz = new Float32Array(a), got = 0, rest = 0;
      for (var y = 0; y < ny; y++) for (var x = 0; x < nx; x++) {
        var id = y * nx + x; if (a[id] === a[id]) continue;
        var s = 0, c = 0, v;
        if (x > 0) { v = a[id - 1]; if (v === v) { s += v; c++; } } if (x < nx - 1) { v = a[id + 1]; if (v === v) { s += v; c++; } }
        if (y > 0) { v = a[id - nx]; if (v === v) { s += v; c++; } } if (y < ny - 1) { v = a[id + nx]; if (v === v) { s += v; c++; } }
        if (c) { nz[id] = s / c; got++; } else rest++;
      }
      a.set(nz); if (!got || !rest) break;
    }
  }
  function decoupe(poly, x0, z0, x1, z1) {   /* Sutherland-Hodgman : contour découpé par une maille (convexe) */
    var P = poly, k, i, O, a, b, ia, ib;
    var bords = [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]];
    for (k = 0; k < 4 && P.length; k++) {
      var ax = bords[k][0], lim = bords[k][1], sg = bords[k][2]; O = [];
      for (i = 0; i < P.length; i++) {
        a = P[i]; b = P[(i + 1) % P.length]; ia = (a[ax] - lim) * sg >= 0; ib = (b[ax] - lim) * sg >= 0;
        if (ia) O.push(a);
        if (ia !== ib) { var t = (lim - a[ax]) / (b[ax] - a[ax]); O.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); }
      }
      P = O;
    }
    return P;
  }

  /* ---------- mesure d'un bâtiment sur les grilles ---------- */
  function mesure(b, E) {
    var s = E.pas, H = E.H, N = E.N, bx = [1e9, 1e9, -1e9, -1e9];
    b.poly.forEach(function (p) { bx[0] = Math.min(bx[0], p[0]); bx[1] = Math.min(bx[1], p[1]); bx[2] = Math.max(bx[2], p[0]); bx[3] = Math.max(bx[3], p[1]); });
    var i0 = Math.max(0, Math.floor((bx[0] + H) / s)), i1 = Math.min(N - 1, Math.floor((bx[2] + H) / s)), j0 = Math.max(0, Math.floor((bx[1] + H) / s)), j1 = Math.min(N - 1, Math.floor((bx[3] + H) / s));
    b.g = { i0: i0, i1: i1, j0: j0, j1: j1 }; b.bx = bx;
    var sol = Infinity, zs = [], n = 0;
    for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) {
      if (!dedans(-H + (i + 0.5) * s, -H + (j + 0.5) * s, b)) continue; n++;
      var t = E.mnt[j * N + i], z = E.mns[j * N + i]; if (t === t && t < sol) sol = t; if (z === z) zs.push(z);
    }
    b.nCell = n; if (!n || sol === Infinity) return;
    var hs = zs.map(function (z) { return z - sol; }).filter(function (h) { return h >= HMIN; }).sort(function (a, c) { return a - c; });
    b.sol = sol; b.couv = hs.length / n;
    if (hs.length >= 4 && b.couv >= 0.3) { b.hLidar = hs[hs.length >> 1]; b.hMax = hs[Math.floor(hs.length * 0.98)]; b.hMin = hs[Math.floor(hs.length * 0.05)]; }
  }

  /* ---------- chargement ---------- */
  V.charger = function (o) {
    o = o || {}; var R = o.rayon || 80, H = R, Hp = R, pas = o.pas || 0.5, N, lat = SITE.lat, lon = SITE.lon, k = Math.cos(lat * Math.PI / 180);
    var X = R3 * lon * Math.PI / 180, Y = R3 * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360));
    function bb(h) { h /= k; return [X - h, Y - h, X + h, Y + h]; }
    function ortho(h, P) { return image(bb(h), P).catch(function (e) { console.warn('voisins : ' + e.message); return null; }); }
    function vide() { var z = new Float32Array(N * N).fill(NaN); return { z: z, ok: 0 }; }   /* LiDAR HD absent ici : hauteurs BD TOPO, sol RGE ALTI */
    var Ph = null, dLat = R / 111320, dLon = R / (111320 * k), t0 = Date.now();
    var uB = WFS + '?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:batiment&SRSNAME=EPSG:4326&OUTPUTFORMAT=application/json&COUNT=2000&BBOX=' + (lat - dLat) + ',' + (lon - dLon) + ',' + (lat + dLat) + ',' + (lon + dLon) + ',urn:ogc:def:crs:EPSG::4326';
    var uP = WFS + '?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=CADASTRALPARCELS.PARCELLAIRE_EXPRESS:parcelle&SRSNAME=EPSG:4326&OUTPUTFORMAT=application/json&COUNT=3&CQL_FILTER=' + encodeURIComponent('INTERSECTS(geom,POINT(' + lat + ' ' + lon + '))');
    return Promise.all([jget(uB), jget(uP).catch(function () { return null; })]).then(function (r) {
      /* ÉTENDUE : un bâtiment qui dépasse du carré demandé est couvert en entier (grilles : 240 m au plus ; photo : 260 m) */
      (r[0].features || []).forEach(function (f) { var g = f.geometry; (g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates]).forEach(function (rings) { var P = anneau(rings[0]), m = 0, d = Infinity;
        P.forEach(function (q, i) { m = Math.max(m, Math.abs(q[0]), Math.abs(q[1])); d = Math.min(d, dSeg(0, 0, q, P[(i + 1) % P.length])); });
        Hp = Math.max(Hp, m + 2); if (d <= (o.proche == null ? 40 : o.proche) + 20 && m + 2 <= 240) H = Math.max(H, m + 2); }); });
      /* PHOTO EN DALLES de 512 px, au plus 0,18 m/pixel (la BD ORTHO est à 0,20) : le rendu photo ramène toute texture à 512 px
         dès qu'il y en a plus de six ; une dalle passe telle quelle. Marge de 8 px : ni filtrage ni répétition au joint. */
      Hp = Math.min(Hp, 260); var nT = Math.ceil(2 * Hp / ((TU - 2 * MG) * 0.18)), res = 2 * Hp / (nT * (TU - 2 * MG)); Ph = { n: nT, res: res, P: nT * (TU - 2 * MG) + 2 * MG }; Ph.h = Ph.P * res / 2;
      H = Math.ceil(H); N = Math.round(2 * H / pas);
      return Promise.all([r[0], r[1], bil(MNS, bb(H), N).catch(function () { var g = vide(); g.panne = 1; return g; }), bil(MNT, bb(H), N).then(function (g) { return g.ok > 0.5 ? g : bil(RGE, bb(H), N); }).catch(function () { return bil(RGE, bb(H), N).catch(vide); }), ortho(Ph.h, Ph.P)]);
    }).then(function (r) {
      if (SITE.lat !== lat || SITE.lon !== lon) throw new Error('le site a changé pendant le chargement');
      if (!(r[0].features || []).length) throw new Error('aucun bâtiment IGN ici');
      var E = { H: H, R: R, Hp: Hp, pas: pas, N: N, mns: r[2].z, mnt: r[3].z, lat: lat, lon: lon, proche: o.proche == null ? 40 : o.proche, bats: [], parcelle: null, src: { mnsOk: r[2].ok, mntOk: r[3].ok, panne: r[2].panne || 0 } };
      if (r[4]) { E.photo = 1; Ph.data = r[4].data; Ph.id = Date.now().toString(36); E.ph = Ph; }
      if (V.etat) Object.keys(TEX_IMAGES).forEach(function (k) { if (k.indexOf('voisortho_') === 0) delete TEX_IMAGES[k]; });   /* dalles du chargement précédent */
      var pf = r[1] && r[1].features && r[1].features[0];
      if (pf) { var pg = pf.geometry, pc = pg.type === 'MultiPolygon' ? pg.coordinates[0][0] : pg.coordinates[0]; E.parcelle = { idu: pf.properties.idu, poly: anneau(pc), m2: pf.properties.contenance }; }
      var ref = E.parcelle ? E.parcelle.poly : [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      (r[0].features || []).forEach(function (f) {
        var g = f.geometry, P = g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates], p = f.properties || {};
        P.forEach(function (rings) {
          var ext = anneau(rings[0]); if (ext.length < 3 || Math.abs(aire(ext)) < 4) return;
          var b = { poly: ext, holes: rings.slice(1).map(anneau).filter(function (hh) { return hh.length >= 3; }), min: 0, topo: p, col: teinte(p) };
          b.hTopo = (p.hauteur > 0) ? p.hauteur : (p.nombre_d_etages > 0 ? p.nombre_d_etages * 3 : null);
          mesure(b, E);
          b.h = b.hLidar || b.hTopo || 9; b.srcH = b.hLidar ? 'lidar' : (b.hTopo ? 'bdtopo' : 'defaut');
          b.dist = dPoly(ext, ref);
          var cx = 0, cz = 0; ext.forEach(function (q) { cx += q[0]; cz += q[1]; }); cx /= ext.length; cz /= ext.length; b.c = [cx, cz];
          b.projet = !!(E.parcelle && o.exclure !== false && _inPoly(cx, cz, E.parcelle.poly));
          b.releve = !b.projet && !!b.hLidar && b.dist <= E.proche && Math.max(-b.bx[0], -b.bx[1], b.bx[2], b.bx[3]) < H;
          E.bats.push(b);
        });
      });
      E.zsol = E.mnt[(N >> 1) * N + (N >> 1)]; if (!(E.zsol === E.zsol)) E.zsol = SITE.alt || 0;
      var tous = (CTX._zL === CTX.buildings && CTX._zAll) || CTX.buildings;   /* zone de sélection : le chargement entier, pas son tri */
      E.avant = V.actif() ? V.etat.avant : ((CTX.on && ctxMemeSite(CTX, { lat: lat, lon: lon })) ? tous.slice() : []);   /* rendu par « Retirer » */
      /* le reste du quartier déjà chargé (OSM, même site) reste autour du carré relevé */
      E.loin = (CTX.on && ctxMemeSite(CTX, { lat: lat, lon: lon })) ? tous.filter(function (b) {
        if (b.topo) return false; var x = 0, z = 0; b.poly.forEach(function (q) { x += q[0]; z += q[1]; }); x /= b.poly.length; z /= b.poly.length;
        return Math.max(Math.abs(x), Math.abs(z)) > R && !E.bats.some(function (o) { return _inPoly(x, z, o.poly); }); }) : [];
      V.etat = E; E.liste = CTX.buildings = E.bats.filter(function (b) { return !b.projet; }).concat(E.loin); CTX.on = 1; CTX.lat = lat; CTX.lon = lon; CTX.src = 'ign'; trie(H);
      build(); DIRTY = true; try { if (WGL && WGL.gActive) WGL.render(); } catch (e) { }
      return V.bilan(Date.now() - t0);
    });
  };
  V.bilan = function (ms) {
    var E = V.etat; if (!E) return null;
    return { ms: ms, batiments: E.bats.length, releves: E.bats.filter(function (b) { return b.releve; }).length, projet: E.bats.filter(function (b) { return b.projet; }).length, loin: E.loin.length, poses: E.poses,
      pans: E.bats.reduce(function (t, b) { return t + (b.pans || 0); }, 0), aretes: E.bats.reduce(function (t, b) { return t + (b.aretes || 0); }, 0), sansLidar: E.bats.filter(function (b) { return !b.hLidar; }).length, parcelle: E.parcelle && E.parcelle.idu, photo: !!E.photo, faces: E.faces || 0, H: E.H, Hp: Math.round(E.Hp), limites: E.bats.reduce(function (t, b) { if (b.tolLim != null) t[b.tolLim] = (t[b.tolLim] || 0) + 1; return t; }, {}), zsol: E.zsol, src: E.src };
  };

  V.precision = function () {   /* par bâtiment : hauteur LiDAR contre BD TOPO, écart du relevé brut aux pans */
    return V.etat.bats.map(function (b) { var r = function (x) { return x == null ? null : Math.round(x * 100) / 100; };
      return { id: (b.topo.cleabs || '').slice(-6), an: b.topo.date_d_apparition ? String(b.topo.date_d_apparition).slice(0, 4) : null, m2: Math.round(Math.abs(aire(b.poly))), dist: r(b.dist), projet: b.projet ? 1 : 0, releve: b.releve ? 1 : 0,
        hTopo: r(b.hTopo), hLidar: r(b.hLidar), hMin: r(b.hMin), hMax: r(b.hMax), couv: r(b.couv), pans: b.pans || 0, ecMed: b.ecart ? r(b.ecart.med) : null, ecP90: b.ecart ? r(b.ecart.p90) : null, sous30: b.ecart ? r(b.ecart.sous30) : null }; });
  };

  /* ---------- géométrie ---------- */
  function dessine(rep) {   /* rep : repère du module Terrain (ctxTerrainRep), comme addContext */
    var E = V.etat, H = E.H, s = E.pas, N = E.N, f0 = FC.length;
    var ox = -(SITE.posX || 0), oz = -(SITE.posZ || 0), oy = -0.05 - (SITE.posY || 0), zref = (SITE.dem && SITE.demOn !== 0) ? (SITE.alt || 0) : E.zsol;
    var rad = (SITE.north || 0) * Math.PI / 180, rc = Math.cos(rad), rs = Math.sin(rad), tex = null;
    function T(p) { if (rep) return rep.T(p); var x = p[0] + ox, z = p[1] + oz; return [x * rc - z * rs, x * rs + z * rc]; }
    var gcx = rep ? rep.g.cx || 0 : 0, gcy = rep ? rep.g.cy || 0 : 0;
    function Ti(X, Z) { if (rep) return [X + gcx, Z - gcy]; return [X * rc + Z * rs - ox, -X * rs + Z * rc - oz]; }
    function dalle(i, j) {   /* dalle (i, j) de la photo, découpée à la demande */
      var F = E.ph, k = 'voisortho_' + F.id + '_' + i + '_' + j; if (TEX_IMAGES[k]) return k;
      var D = new Uint8ClampedArray(TU * TU * 4), pu = TU - 2 * MG; for (var y = 0; y < TU; y++) { var o = ((j * pu + y) * F.P + i * pu) * 4; D.set(F.data.subarray(o, o + TU * 4), y * TU * 4); }
      TEX_IMAGES[k] = { data: D, w: TU, h: TU, photo: true }; return k;
    }
    function parDalle(P, f) {   /* polygone convexe (repère du site) découpé par les dalles : f(morceau, clé, uv) */
      var F = E.ph, pu = TU - 2 * MG, G = pu * F.res, O0 = MG * F.res - F.h, b0 = [1e9, 1e9, -1e9, -1e9]; P.forEach(function (p) { b0[0] = Math.min(b0[0], p[0]); b0[1] = Math.min(b0[1], p[1]); b0[2] = Math.max(b0[2], p[0]); b0[3] = Math.max(b0[3], p[1]); });
      function bn(v) { return Math.max(0, Math.min(F.n - 1, Math.floor((v - O0) / G))); }
      var ia = bn(b0[0]), ib = bn(b0[2]), ja = bn(b0[1]), jb = bn(b0[3]);
      for (var j = ja; j <= jb; j++) for (var i = ia; i <= ib; i++) (function (i, j) {
        var Q = (ia === ib && ja === jb) ? P : decoupe(P, O0 + i * G, O0 + j * G, O0 + (i + 1) * G, O0 + (j + 1) * G); if (Q.length < 3 || Math.abs(aire(Q)) < 1e-5) return;
        f(Q, dalle(i, j), function (p) { return [((p[0] + F.h) / F.res - i * pu) / TU, ((p[1] + F.h) / F.res - j * pu) / TU]; });
      })(i, j);
    }
    function choixPhoto(b) { tex = E.photo && Math.max(-b.bx[0], -b.bx[1], b.bx[2], b.bx[3]) <= E.Hp ? 1 : null; }
    function toitFace(pts, hs, cle, uv) {   /* pts : repère du site ; hs : altitudes NGF */
      var v = pts.map(function (p, i) { var w = T(p); return [w[0], dy + hs[i], w[1]]; });
      var n = norm(cross(sub(v[1], v[0]), sub(v[2], v[0]))); if (n[1] < 0) n = [-n[0], -n[1], -n[2]];
      _CURTEX = cle || null; face(v, n, [176, 172, 166], 1); _CURTEX = null;
      var F = FC[FC.length - 1]; F.hd = 1;   /* maillage dense : pas d'encre entre les bandes d'un même pan */
      if (cle) { F.uv = pts.map(uv); F.uvTop = 1; F.txm = 1; F.rgh = 0.9; F.met = 0; }
    }
    /* FAÇADES TYPES (27/12) : motif générique par époque (une travée × un niveau, répété), jamais une photo. Mur mitoyen
       (adossé à un autre bâtiment, projet compris) ou de moins de 2 m : nu. */
    function motif(st) {
      var k = 'voisfac_' + st; if (TEX_IMAGES[k]) return k;
      var S = 256, c = document.createElement('canvas'); c.width = S; c.height = S; var g = c.getContext('2d');
      var fond = { a: '#e0d7c4', b: '#d6c7b4', c: '#e9e7e1', d: '#ecebe8' }[st], verre = '#46525c';
      g.fillStyle = fond; g.fillRect(0, 0, S, S);
      function baie(x, y, w, h, cadre, menu) { g.fillStyle = cadre; g.fillRect(x * S - 3, y * S - 3, w * S + 6, h * S + 6); g.fillStyle = verre; g.fillRect(x * S, y * S, w * S, h * S);
        g.fillStyle = cadre; for (var m = 1; m < menu; m++) g.fillRect(x * S + w * S * m / menu - 1.5, y * S, 3, h * S); }
      if (st === 'a') { baie(0.34, 0.14, 0.32, 0.70, '#f1ece0', 2); g.fillStyle = '#c9bea6'; g.fillRect(0, 0, S, 5); g.fillStyle = '#3a3a3a'; g.fillRect(0.30 * S, 0.66 * S, 0.40 * S, 2); g.fillRect(0.30 * S, 0.84 * S, 0.40 * S, 3); }
      else if (st === 'b') { baie(0.30, 0.20, 0.40, 0.58, '#efe9dc', 2); g.fillStyle = '#b9a58e'; g.fillRect(0.26 * S, 0.80 * S, 0.48 * S, 5); g.fillRect(0, 0, S, 3); }
      else if (st === 'c') { baie(0.10, 0.28, 0.80, 0.42, '#2f3438', 3); g.fillStyle = '#d2d0c9'; g.fillRect(0, 0.72 * S, S, 4); }
      else { baie(0.14, 0.18, 0.72, 0.64, '#5a6066', 2); g.fillStyle = '#d9d8d4'; g.fillRect(0, 0, S, 3); }
      var d = g.getImageData(0, 0, S, S); TEX_IMAGES[k] = { data: d.data, w: S, h: S, photo: true }; return k;
    }
    function facade(b, A, B, Lg) {
      if (V.facades === 0 || Lg < 2) return null;
      var mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2, nxn = -(B[1] - A[1]) / Lg * 0.7, nzn = (B[0] - A[0]) / Lg * 0.7, px = mx + nxn, pz = mz + nzn;
      if (dedans(px, pz, b)) { px = mx - nxn; pz = mz - nzn; if (dedans(px, pz, b)) return null; }
      for (var q = 0; q < E.bats.length; q++) { var o = E.bats[q]; if (o === b || px < o.bx[0] || px > o.bx[2] || pz < o.bx[1] || pz > o.bx[3]) continue; if (dedans(px, pz, o)) return null; }
      var an = b.topo.date_d_apparition ? parseInt(String(b.topo.date_d_apparition).slice(0, 4), 10) : 0, st = !an ? 'c' : an < 1915 ? 'a' : an < 1946 ? 'b' : an < 1976 ? 'c' : 'd';
      var href = b.releve ? Math.max(3, b.hMin || b.h) : b.h, lev = Math.max(1, Math.round(href / 3));
      return { cle: motif(st), nb: Math.max(1, Math.round(Lg / 2.8)), lev: lev, hn: href / lev };
    }
    /* CALAGE VERTICAL : y de scène = altitude NGF + dy, pied de mur = y0. Site : dy constant. Terrain : dy = écart médian
       surface maillée - MNT, commun à tous (les toits gardent leurs hauteurs relatives), sauf là où le maillage s'en écarte
       de plus de 0,6 m (exagération, plateforme) : écart propre au bâtiment. Hors du terrain : pas posé. */
    var dy = oy - zref, dyC = dy;
    if (rep) { var ds = [];
      E.bats.forEach(function (b) { b.dT = null; b.yT = null; var lo = Infinity, d = [];
        for (var q = 0; q < b.poly.length; q++) { var P = b.poly[q], zt = rep.sol(P); if (zt == null || zt !== zt) return; if (zt < lo) lo = zt;
          var mi = Math.floor((P[0] + H) / s), mj = Math.floor((P[1] + H) / s), m = (mi >= 0 && mj >= 0 && mi < N && mj < N) ? E.mnt[mj * N + mi] : NaN; if (m === m) d.push(zt - m); }
        b.yT = lo - 0.05; d.sort(function (p, q) { return p - q; }); if (d.length) { b.dT = d[d.length >> 1]; ds.push(b.dT); } });
      ds.sort(function (p, q) { return p - q; }); dyC = ds.length ? ds[ds.length >> 1] : 0; E.calage = { dy: dyC, min: ds[0], max: ds[ds.length - 1] }; }
    E.poses = 0; E.deb = [];
    E.bats.forEach(function (b) {
      if (b.projet || CTX.buildings.indexOf(b) < 0) return;   /* projet, ou volume retiré à la gomme */
      if (rep && b.yT == null) return;
      E.poses++; E.deb.push([FC.length, b.col]); choixPhoto(b);
      var sol = (b.sol != null) ? b.sol : E.zsol; if (rep) dy = (b.dT == null) ? b.yT + 0.05 - sol : (Math.abs(b.dT - dyC) <= 0.6 ? dyC : b.dT);
      var y0 = rep ? Math.min(b.yT, dy + sol) : dy + sol, hp0 = dy + sol - y0;   /* hp0 : pied descendu sous le sol de référence */
      if (!b.releve) {   /* prisme de la chaîne existante, toit photographié */
        var k0 = FC.length; ctxBuilding(b.poly.map(T), b.holes.map(function (h) { return h.map(T); }), y0, b.h + hp0, b.col);
        for (var q0 = k0; q0 < FC.length; q0++) { var Fw = FC[q0]; if (Math.abs(Fw.n[1]) > 0.5 || Fw.verts.length !== 4) continue;
          var a0 = Ti(Fw.verts[0][0], Fw.verts[0][2]), b0 = Ti(Fw.verts[1][0], Fw.verts[1][2]), L0 = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]), F0 = facade(b, a0, b0, L0);
          if (F0) { Fw.tex = F0.cle; Fw.uvTop = 1; Fw.txm = 1; Fw.rgh = 0.62; Fw.met = 0; Fw.uv = [[0, F0.lev + hp0 / F0.hn], [F0.nb, F0.lev + hp0 / F0.hn], [F0.nb, 0], [0, 0]]; } }
        if (tex) { var hauts = [], reste = FC.splice(k0).filter(function (F) { if (F.n[1] > 0.5) { hauts.push(F); return false; } return true; }); reste.forEach(function (F) { FC.push(F); });
          hauts.forEach(function (F) { var h = F.verts[0][1] - dy; parDalle(F.verts.map(function (w) { return Ti(w[0], w[2]); }), function (Q, k, uv) { for (var t = 1; t < Q.length - 1; t++) if (Math.abs(aire([Q[0], Q[t], Q[t + 1]])) > 1e-5) toitFace([Q[0], Q[t], Q[t + 1]], [h, h, h], k, uv); }); }); }
        return;
      }
      /* TOIT RELEVÉ : mailles i0-1..i1+1, altitudes au centre (médiane 3×3), sommets = moyenne des mailles voisines */
      var g = b.g, i0 = Math.max(0, g.i0 - 1), i1 = Math.min(N - 1, g.i1 + 1), j0 = Math.max(0, g.j0 - 1), j1 = Math.min(N - 1, g.j1 + 1), nx = i1 - i0 + 1, ny = j1 - j0 + 1;
      var zc = new Float32Array(nx * ny), ins = new Uint8Array(nx * ny), i, j, a;
      for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) {
        var gi = i0 + i, gj = j0 + j, z = E.mns[gj * N + gi], inn = dedans(-H + (gi + 0.5) * s, -H + (gj + 0.5) * s, b);
        ins[j * nx + i] = inn ? 1 : 0; zc[j * nx + i] = (inn && z === z && z - sol >= HMIN) ? z : NaN;
      }
      /* RIVES : une maille de bord qui mêle toit et sol (ou une emprise décalée du relevé) tombe de plus de 0,6 m sous sa
         voisine ; à moins de 3 mailles du bord de l'emprise elle est écartée, puis recomblée depuis l'intérieur */
      var db = new Uint8Array(nx * ny), pass, id2;
      for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) db[j * nx + i] = ins[j * nx + i] ? 9 : 0;
      for (pass = 1; pass <= 3; pass++) for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) { id2 = j * nx + i; if (db[id2] !== 9) continue;
        if (i === 0 || j === 0 || i === nx - 1 || j === ny - 1 || db[id2 - 1] === pass - 1 || db[id2 + 1] === pass - 1 || db[id2 - nx] === pass - 1 || db[id2 + nx] === pass - 1) db[id2] = pass; }
      for (pass = 0; pass < 3; pass++) { var ote = [];
        for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) { id2 = j * nx + i; var zz = zc[id2]; if (zz !== zz || db[id2] === 9 || db[id2] === 0) continue;
          var vs = [i > 0 ? zc[id2 - 1] : NaN, i < nx - 1 ? zc[id2 + 1] : NaN, j > 0 ? zc[id2 - nx] : NaN, j < ny - 1 ? zc[id2 + nx] : NaN];
          for (var q2 = 0; q2 < 4; q2++) if (vs[q2] === vs[q2] && vs[q2] > zz + 0.6) { ote.push(id2); break; } }
        if (!ote.length) break; ote.forEach(function (x) { zc[x] = NaN; }); }
      /* PANS (2e temps) : le relevé brut est juste en altitude mais bosselé (cheminées, lucarnes, bruit). On ajuste des
         PLANS par croissance de région : graine = fenêtre 5×5 la plus plane, la région s'étend aux mailles voisines à moins
         de 25 cm du plan, le plan est réajusté sur la région. Le reste (souches, bords) prend le plan voisin le plus proche.
         Plan en indices de maille : h = A·u + B·v + C, (u, v) = (i + 0,5 ; j + 0,5) au centre. */
      var zm = new Float32Array(zc);
      for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) { if (zc[j * nx + i] !== zc[j * nx + i]) continue; a = [];
        for (var dj = -1; dj <= 1; dj++) for (var di = -1; di <= 1; di++) { var ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue; var vv = zc[jj * nx + ii]; if (vv === vv) a.push(vv); }
        a.sort(function (p, q) { return p - q; }); zm[j * nx + i] = a[a.length >> 1]; }
      function ajuste(ids) {   /* moindres carrés sur une liste de mailles */
        var n = ids.length, su = 0, sv = 0, sz = 0, k, u, v, z;
        for (k = 0; k < n; k++) { su += ids[k] % nx + 0.5; sv += Math.floor(ids[k] / nx) + 0.5; sz += zm[ids[k]]; }
        su /= n; sv /= n; sz /= n; var uu = 0, uv = 0, vv2 = 0, uz = 0, vz = 0;
        for (k = 0; k < n; k++) { u = ids[k] % nx + 0.5 - su; v = Math.floor(ids[k] / nx) + 0.5 - sv; z = zm[ids[k]] - sz; uu += u * u; uv += u * v; vv2 += v * v; uz += u * z; vz += v * z; }
        var det = uu * vv2 - uv * uv, A = 0, B = 0; if (det > 1e-6) { A = (uz * vv2 - vz * uv) / det; B = (vz * uu - uz * uv) / det; }
        var C = sz - A * su - B * sv, r = 0; for (k = 0; k < n; k++) { var e = zm[ids[k]] - (A * (ids[k] % nx + 0.5) + B * (Math.floor(ids[k] / nx) + 0.5) + C); r += e * e; }
        return { A: A, B: B, C: C, rms: Math.sqrt(r / n), n: n };
      }
      function ecart(P, id) { return zm[id] - (P.A * (id % nx + 0.5) + P.B * (Math.floor(id / nx) + 0.5) + P.C); }
      var lab = new Int16Array(nx * ny).fill(-1), plans = [], vu = new Int32Array(nx * ny), tour = 0;
      function inonde(P, graine, tol) {
        tour++; var pile = [graine], out = []; vu[graine] = tour;
        while (pile.length) { var c = pile.pop(); out.push(c); var ci = c % nx, cj = (c - ci) / nx, vo = [ci > 0 ? c - 1 : -1, ci < nx - 1 ? c + 1 : -1, cj > 0 ? c - nx : -1, cj < ny - 1 ? c + nx : -1];
          for (var q = 0; q < 4; q++) { var w = vo[q]; if (w < 0 || vu[w] === tour || lab[w] >= 0 || zm[w] !== zm[w]) continue; if (Math.abs(ecart(P, w)) <= tol) { vu[w] = tour; pile.push(w); } } }
        return out;
      }
      var cand = [];
      for (j = 2; j < ny - 2; j += 2) for (i = 2; i < nx - 2; i += 2) { if (zm[j * nx + i] !== zm[j * nx + i]) continue; var w5 = [];
        for (var dj2 = -2; dj2 <= 2; dj2++) for (var di2 = -2; di2 <= 2; di2++) { var id5 = (j + dj2) * nx + i + di2; if (zm[id5] === zm[id5]) w5.push(id5); }
        if (w5.length >= 18) { var P5 = ajuste(w5); if (P5.rms < 0.12) cand.push({ id: j * nx + i, P: P5 }); } }
      cand.sort(function (p, q) { return p.P.rms - q.P.rms; });
      var PENTE = 2.5 * s;   /* pente maxi d'un pan : 2,5 m/m (68°) */
      cand.forEach(function (cd) {
        if (lab[cd.id] >= 0) return; var P = cd.P, reg = inonde(P, cd.id, 0.25); if (reg.length < 16) return;
        for (var it = 0; it < 2; it++) { P = ajuste(reg); if (Math.abs(ecart(P, cd.id)) > 0.3) break; reg = inonde(P, cd.id, 0.3); }
        if (reg.length < 16) return; P = ajuste(reg); if (Math.hypot(P.A, P.B) > PENTE) return;
        var L = plans.length; plans.push(P); reg.forEach(function (c) { lab[c] = L; });
      });
      if (!plans.length) { plans.push({ A: 0, B: 0, C: sol + b.h, rms: 0, n: 0 }); lab.fill(0); }
      for (var pd = 0; pd < 400; pd++) {   /* le reste prend le plan voisin (le plus proche de son altitude s'il en a une) */
        var pose = [], reste = 0;
        for (var c3 = 0; c3 < nx * ny; c3++) { if (lab[c3] >= 0) continue; var ci3 = c3 % nx, cj3 = (c3 - ci3) / nx, best = -1, be = 1e9, vo3 = [ci3 > 0 ? c3 - 1 : -1, ci3 < nx - 1 ? c3 + 1 : -1, cj3 > 0 ? c3 - nx : -1, cj3 < ny - 1 ? c3 + nx : -1];
          for (var q3 = 0; q3 < 4; q3++) { var w3 = vo3[q3]; if (w3 < 0 || lab[w3] < 0) continue; var e3 = (zm[c3] === zm[c3]) ? Math.abs(ecart(plans[lab[w3]], c3)) : 0; if (e3 < be) { be = e3; best = lab[w3]; } }
          if (best >= 0) pose.push(c3, best); else reste++; }
        for (var q4 = 0; q4 < pose.length; q4 += 2) lab[pose[q4]] = pose[q4 + 1];
        if (!pose.length || !reste) break;
      }
      /* ÎLOTS : tache de moins de `mini` mailles rendue au pan voisin qui la borde le plus */
      function ilots(mini) {
        for (var tour2 = 0; tour2 < 3; tour2++) { var vuI = new Uint8Array(nx * ny), change = 0;
          for (var c = 0; c < nx * ny; c++) { if (vuI[c]) continue; var pile = [c], T0 = [], bord = {}; vuI[c] = 1;
            while (pile.length) { var d = pile.pop(), di = d % nx, dj = (d - di) / nx; T0.push(d);
              [di > 0 ? d - 1 : -1, di < nx - 1 ? d + 1 : -1, dj > 0 ? d - nx : -1, dj < ny - 1 ? d + nx : -1].forEach(function (w) { if (w < 0) return; if (lab[w] !== lab[c]) bord[lab[w]] = (bord[lab[w]] || 0) + 1; else if (!vuI[w]) { vuI[w] = 1; pile.push(w); } }); }
            if (T0.length >= mini) continue; var ks = Object.keys(bord); if (!ks.length) continue;
            ks.sort(function (p, q) { return bord[q] - bord[p]; }); T0.forEach(function (d) { lab[d] = +ks[0]; }); change = 1; }
          if (!change) break; }
      }
      ilots(12);
      /* ARÊTES NETTES (27/12) : deux pans voisins dont les plans se croisent au droit de leur frontière forment un faîtage
         ou un arêtier (la surface est le plus BAS des deux plans) ou une noue (le plus HAUT). La frontière des étiquettes
         est ramenée sur la droite d'intersection, et les mailles qu'elle traverse sont coupées le long de cette droite. */
      var NP = plans.length, stp = {}, typ = {};
      function hc(L, u, v) { var P = plans[L]; return P.A * u + P.B * v + P.C; }
      function cle(A, B) { return A < B ? A * NP + B : B * NP + A; }
      function paire(c, d, um, vm) { var A = lab[c], B = lab[d]; if (A === B) return; var k = cle(A, B), S = stp[k] || (stp[k] = { n: 0, gap: 0, sg: 0 });
        var uc = c % nx + 0.5, vc = Math.floor(c / nx) + 0.5, ud = d % nx + 0.5, vd = Math.floor(d / nx) + 0.5;
        S.n++; S.gap += Math.abs(hc(A, um, vm) - hc(B, um, vm)); S.sg += (hc(B, uc, vc) > hc(A, uc, vc) ? 1 : -1) + (hc(A, ud, vd) > hc(B, ud, vd) ? 1 : -1); }
      for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) { var c7 = j * nx + i; if (!ins[c7]) continue;
        if (i + 1 < nx && ins[c7 + 1]) paire(c7, c7 + 1, i + 1, j + 0.5); if (j + 1 < ny && ins[c7 + nx]) paire(c7, c7 + nx, i + 0.5, j + 1); }
      Object.keys(stp).forEach(function (k) { var S = stp[k]; typ[k] = (S.n >= 2 && S.gap / S.n < 0.4 && S.sg !== 0) ? (S.sg > 0 ? 1 : 2) : 0; });
      for (var rp = 0; rp < 4; rp++) { var chg = [];
        for (var c8 = 0; c8 < nx * ny; c8++) { var A8 = lab[c8], u8 = c8 % nx + 0.5, v8 = Math.floor(c8 / nx) + 0.5, h8 = hc(A8, u8, v8), nb8 = -1, i8 = c8 % nx, j8 = (c8 - i8) / nx, vo8 = [i8 > 0 ? c8 - 1 : -1, i8 < nx - 1 ? c8 + 1 : -1, j8 > 0 ? c8 - nx : -1, j8 < ny - 1 ? c8 + nx : -1];
          for (var q8 = 0; q8 < 4; q8++) { var w8 = vo8[q8]; if (w8 < 0 || lab[w8] === A8) continue; var t8 = typ[cle(A8, lab[w8])]; if (!t8) continue; var hb8 = hc(lab[w8], u8, v8);
            if (t8 === 1 ? hb8 < h8 - 1e-3 : hb8 > h8 + 1e-3) { h8 = hb8; nb8 = lab[w8]; } }
          if (nb8 >= 0) chg.push(c8, nb8); }
        if (!chg.length) break; for (var q9 = 0; q9 < chg.length; q9 += 2) lab[chg[q9]] = chg[q9 + 1]; }
      ilots(4);
      b.aretes = Object.keys(typ).filter(function (k) { return typ[k]; }).length;
      b.pans = plans.length;
      var ec = []; for (var c6 = 0; c6 < nx * ny; c6++) if (ins[c6] && zc[c6] === zc[c6]) ec.push(Math.abs(zc[c6] - (plans[lab[c6]].A * (c6 % nx + 0.5) + plans[lab[c6]].B * (Math.floor(c6 / nx) + 0.5) + plans[lab[c6]].C)));
      ec.sort(function (p, q) { return p - q; }); b.ecart = ec.length ? { n: ec.length, med: ec[ec.length >> 1], p90: ec[Math.floor(ec.length * 0.9)], sous30: ec.filter(function (e) { return e <= 0.3; }).length / ec.length } : null;
      var X0 = -H + i0 * s, Z0 = -H + j0 * s;
      function hp(L, x, z) { var P = plans[L < 0 ? 0 : L]; return P.A * (x - X0) / s + P.B * (z - Z0) / s + P.C; }
      function eventail(P, L) {
        if (P.length < 3 || Math.abs(aire(P)) < 1e-4) return;
        function pose(Q, k, uv) { var hh = Q.map(function (p) { return hp(L, p[0], p[1]); }); for (var t = 1; t < Q.length - 1; t++) if (Math.abs(aire([Q[0], Q[t], Q[t + 1]])) > 1e-5) toitFace([Q[0], Q[t], Q[t + 1]], [hh[0], hh[t], hh[t + 1]], k, uv); }
        if (tex) parDalle(P, pose); else pose(P);
      }
      /* LIMITES DROITES (27/12) : la frontière entre deux pans n'est plus l'escalier des mailles. On suit les contours des
         régions, on les coupe aux points où trois régions se touchent, et chaque tronçon devient une ligne brisée : arête =
         droite d'intersection des deux plans ; décrochement = droites ajustées. Les deux régions partagent le même tronçon,
         donc ni jour ni recouvrement. Contrôle : l'aire du toit doit rendre celle de l'emprise, sinon tolérance réduite,
         et au pire l'escalier d'origine. */
      function regions(tol) {
        var W = nx + 1, comp = new Int32Array(nx * ny).fill(-1), labC = [], c, k, q;
        for (c = 0; c < nx * ny; c++) { if (comp[c] >= 0) continue; var id = labC.length, pile = [c]; labC.push(lab[c]); comp[c] = id;
          while (pile.length) { var d = pile.pop(), di = d % nx, dj = (d - di) / nx, vo = [di > 0 ? d - 1 : -1, di < nx - 1 ? d + 1 : -1, dj > 0 ? d - nx : -1, dj < ny - 1 ? d + nx : -1];
            for (q = 0; q < 4; q++) if (vo[q] >= 0 && comp[vo[q]] < 0 && lab[vo[q]] === lab[c]) { comp[vo[q]] = id; pile.push(vo[q]); } } }
        function cp(i, j) { return (i < 0 || j < 0 || i >= nx || j >= ny) ? -1 : comp[j * nx + i]; }
        function noeud(v) { var i = v % W, j = (v - i) / W, a = cp(i - 1, j - 1), b1 = cp(i, j - 1), c1 = cp(i, j), d1 = cp(i - 1, j), n = 0; if (a !== b1) n++; if (b1 !== c1) n++; if (c1 !== d1) n++; if (d1 !== a) n++; return n > 2; }
        var DI = [1, 0, -1, 0], DJ = [0, 1, 0, -1], sort = {}, liste = [];   /* arêtes orientées, région à droite */
        function ar(i, j, dir, r, o) { var v = j * W + i, e = { v: v, w: (j + DJ[dir]) * W + i + DI[dir], d: dir, r: r, o: o, u: 0 }; (sort[r + '_' + v] || (sort[r + '_' + v] = [])).push(e); liste.push(e); }
        for (var j1 = 0; j1 < ny; j1++) for (var i1 = 0; i1 < nx; i1++) { var r1 = cp(i1, j1), o1;
          if ((o1 = cp(i1, j1 - 1)) !== r1) ar(i1, j1, 0, r1, o1); if ((o1 = cp(i1 + 1, j1)) !== r1) ar(i1 + 1, j1, 1, r1, o1);
          if ((o1 = cp(i1, j1 + 1)) !== r1) ar(i1 + 1, j1 + 1, 2, r1, o1); if ((o1 = cp(i1 - 1, j1)) !== r1) ar(i1, j1 + 1, 3, r1, o1); }
        var boucles = [];
        liste.forEach(function (e0) { if (e0.u) return; var B = [], e = e0;
          while (e && !e.u) { e.u = 1; B.push(e); var S = sort[e.r + '_' + e.w], nxt = null; for (var t = 0; t < 4 && !nxt; t++) { var dv = (e.d + [1, 0, 3, 2][t]) % 4; for (var y = 0; y < S.length; y++) if (!S[y].u && S[y].d === dv) { nxt = S[y]; break; } } e = nxt; }
          boucles.push(B); });
        var XY = function (v) { return [v % W, Math.floor(v / W)]; }, pn = {}, cache = {}, murs2 = [];
        function droite(A, B, p) { var PA = plans[A], PB = plans[B], a = PA.A - PB.A, b1 = PA.B - PB.B, c1 = PA.C - PB.C, m = a * a + b1 * b1; if (m < 1e-9) return null; var t = (a * p[0] + b1 * p[1] + c1) / m; return { p: [p[0] - t * a, p[1] - t * b1], d: Math.abs(t) * Math.sqrt(m) }; }
        function estArete(e) { return tol > 0 && e.o >= 0 && typ[cle(labC[e.r], labC[e.o])]; }
        function bordG(q) { return q[0] <= 0 || q[1] <= 0 || q[0] >= nx || q[1] >= ny; }
        if (tol > 0) liste.forEach(function (e) { if (!estArete(e)) return; [e.v, e.w].forEach(function (v) { if (!noeud(v) || pn[v]) return; var q = XY(v); if (bordG(q)) return; var D = droite(labC[e.r], labC[e.o], q); if (D && D.d < 1.2) pn[v] = D.p; }); });
        function pos(v) { return pn[v] || XY(v); }
        function dp(P, a, b1, eps, out) { var m = 0, im = -1; for (var t = a + 1; t < b1; t++) { var d = dSeg(P[t][0], P[t][1], P[a], P[b1]); if (d > m) { m = d; im = t; } } if (m > eps) { dp(P, a, im, eps, out); out.push(im); dp(P, im, b1, eps, out); } }
        function ajDr(P, a, b1) { var n = b1 - a + 1, mx = 0, my = 0, xx = 0, xy = 0, yy = 0, t; for (t = a; t <= b1; t++) { mx += P[t][0]; my += P[t][1]; } mx /= n; my /= n; for (t = a; t <= b1; t++) { var x = P[t][0] - mx, y = P[t][1] - my; xx += x * x; xy += x * y; yy += y * y; } var an = 0.5 * Math.atan2(2 * xy, xx - yy); return [mx, my, Math.cos(an), Math.sin(an)]; }
        function troncon(es, ferme) {
          var P = es.map(function (e) { return XY(e.v); }), Q, t; P.push(XY(es[es.length - 1].w));
          if (!(tol > 0) || es[0].o < 0) { var R0 = [P[0]]; for (t = 1; t < P.length - 1; t++) if ((P[t][0] - P[t - 1][0]) !== (P[t + 1][0] - P[t][0]) || (P[t][1] - P[t - 1][1]) !== (P[t + 1][1] - P[t][1])) R0.push(P[t]); R0.push(P[P.length - 1]); if (!ferme) { R0[0] = pos(es[0].v); R0[R0.length - 1] = pos(es[es.length - 1].w); } return R0; }
          /* arête seulement si le tronçon suit vraiment la droite d'intersection ; sinon (pans presque parallèles) : décrochement */
          var net = estArete(es[0]) && P.filter(function (q) { var D = droite(labC[es[0].r], labC[es[0].o], q); return D && D.d < 1.5; }).length >= 0.9 * P.length;
          if (net) { Q = P.map(function (q) { var D = droite(labC[es[0].r], labC[es[0].o], q); return D && D.d < 1.5 ? D.p : q; }); if (!ferme) { Q[0] = pos(es[0].v); Q[Q.length - 1] = pos(es[es.length - 1].w); } }
          else if (ferme) {   /* îlot (édicule) : départ au point le plus éloigné du centre, donc à un angle */
            Q = es.map(function (e) { var a = XY(e.v), b1 = XY(e.w); return [(a[0] + b1[0]) / 2, (a[1] + b1[1]) / 2]; }); var cx = 0, cy = 0, bi = 0, bd = -1; Q.forEach(function (q) { cx += q[0] / Q.length; cy += q[1] / Q.length; });
            Q.forEach(function (q, t2) { var d = Math.hypot(q[0] - cx, q[1] - cy); if (d > bd) { bd = d; bi = t2; } }); Q = Q.slice(bi).concat(Q.slice(0, bi)); Q.push(Q[0]); }
          else { Q = [pos(es[0].v)]; es.forEach(function (e) { var a = XY(e.v), b1 = XY(e.w); Q.push([(a[0] + b1[0]) / 2, (a[1] + b1[1]) / 2]); }); Q.push(pos(es[es.length - 1].w)); }
          var ix = [], n = Q.length - 1;
          if (ferme) { var im = 0, dm = -1; for (t = 1; t < n; t++) { var d = Math.hypot(Q[t][0] - Q[0][0], Q[t][1] - Q[0][1]); if (d > dm) { dm = d; im = t; } } ix = [0]; dp(Q, 0, im, tol, ix); ix.push(im); dp(Q, im, n, tol, ix); ix.push(n); }
          else { ix = [0]; dp(Q, 0, n, tol, ix); ix.push(n); }
          var S = ix.map(function (t2) { return Q[t2]; }), ns = ix.length - 1;
          if (!net) { var Dr = []; for (t = 0; t < ns; t++) Dr.push(ix[t + 1] - ix[t] >= 3 ? ajDr(Q, ix[t] + (t || ferme ? 0 : 1), ix[t + 1] - (t < ns - 1 || ferme ? 0 : 1)) : null);
            for (t = ferme ? 0 : 1; t < ns; t++) { var a3 = Dr[(t - 1 + ns) % ns], b3 = Dr[t]; if (!a3 || !b3) continue; var det = a3[2] * b3[3] - a3[3] * b3[2]; if (Math.abs(det) < 0.25) continue;
              var u = ((b3[0] - a3[0]) * b3[3] - (b3[1] - a3[1]) * b3[2]) / det, I = [a3[0] + u * a3[2], a3[1] + u * a3[3]]; if (Math.hypot(I[0] - S[t][0], I[1] - S[t][1]) < 2) S[t] = I; }
            if (ferme) S[ns] = S[0]; }
          return S;
        }
        function monde(q) { return [X0 + q[0] * s, Z0 + q[1] * s]; }
        var reg = labC.map(function () { return []; });
        boucles.forEach(function (B) {
          var dep = -1; for (var t = 0; t < B.length; t++) if (noeud(B[t].v)) { dep = t; break; }
          if (dep > 0) B = B.slice(dep).concat(B.slice(0, dep));
          var ch = [], cur = null; B.forEach(function (e) { if (!cur || (dep >= 0 && noeud(e.v))) { cur = []; ch.push(cur); } cur.push(e); });
          var L = []; ch.forEach(function (es) {
            var cl = Infinity; es.forEach(function (e) { cl = Math.min(cl, Math.min(e.v, e.w) * 2 + (e.d % 2)); });
            var S = cache[cl]; if (S) S = S.slice().reverse(); else { S = cache[cl] = troncon(es, dep < 0).map(monde); if (es[0].o >= 0) murs2.push({ P: S, a: labC[es[0].r], b: labC[es[0].o] }); }
            S.forEach(function (q) { var l = L[L.length - 1]; if (!l || Math.hypot(l[0] - q[0], l[1] - q[1]) > 1e-6) L.push(q); }); });
          while (L.length > 1 && Math.hypot(L[0][0] - L[L.length - 1][0], L[0][1] - L[L.length - 1][1]) < 1e-6) L.pop();
          if (L.length >= 3) reg[B[0].r].push(L); });
        var tris = [], ok = true;
        reg.forEach(function (Ls, r) { if (!Ls.length) { ok = false; return; } Ls.sort(function (p, q) { return Math.abs(aire(q)) - Math.abs(aire(p)); });
          var att = Math.abs(aire(Ls[0])); Ls.slice(1).forEach(function (h) { att -= Math.abs(aire(h)); });
          var M = mergeHoles(Ls[0], Ls.slice(1)), T1 = _triPolyHoles(M), got = 0;
          for (var t = 0; t + 2 < T1.length; t += 3) { var tr = [M[T1[t]], M[T1[t + 1]], M[T1[t + 2]]], a = Math.abs(aire(tr)); got += a; if (a > 1e-6) tris.push({ L: labC[r], P: tr }); }
          if (Math.abs(got - att) > 0.01 * att + 0.02) ok = false; });
        return { tris: tris, murs: murs2, ok: ok };
      }
      function coupeConvexe(P, tr) {   /* polygone convexe ∩ triangle */
        var sg = aire(tr) > 0 ? 1 : -1;
        for (var e = 0; e < 3 && P.length; e++) { var A = tr[e], B = tr[(e + 1) % 3], O = [], f = function (p) { return sg * ((B[0] - A[0]) * (p[1] - A[1]) - (B[1] - A[1]) * (p[0] - A[0])); };
          for (var q = 0; q < P.length; q++) { var a = P[q], b1 = P[(q + 1) % P.length], fa = f(a), fb = f(b1); if (fa >= 0) O.push(a); if ((fa >= 0) !== (fb >= 0)) { var t = fa / (fa - fb); O.push([a[0] + t * (b1[0] - a[0]), a[1] + t * (b1[1] - a[1])]); } }
          P = O; }
        return P;
      }
      var Me = mergeHoles(b.poly, b.holes), Te = _triPolyHoles(Me), Em = [], aE = 0, Rg = null, mor = [];
      for (var t4 = 0; t4 + 2 < Te.length; t4 += 3) { var tE = [Me[Te[t4]], Me[Te[t4 + 1]], Me[Te[t4 + 2]]]; if (Math.abs(aire(tE)) > 1e-6) { Em.push(tE); aE += Math.abs(aire(tE)); } }
      [1.2, 0.6, 0].some(function (tol) { Rg = regions(tol); mor = []; var som = 0;
        Rg.tris.forEach(function (R) { Em.forEach(function (tE) { var P = coupeConvexe(R.P, tE), a = P.length >= 3 ? Math.abs(aire(P)) : 0; if (a > 1e-5) { som += a; mor.push({ L: R.L, P: P }); } }); });
        b.tolLim = tol; b.ecAire = Math.abs(som - aE) / aE; return Rg.ok && b.ecAire < 0.005; });
      mor.forEach(function (m) { eventail(m.P, m.L); });
      function croise(p, q, a, c) { var dx = q[0] - p[0], dz = q[1] - p[1], ex = c[0] - a[0], ez = c[1] - a[1], det = dx * ez - dz * ex; if (Math.abs(det) < 1e-12) return null; var t = ((a[0] - p[0]) * ez - (a[1] - p[1]) * ex) / det, u = ((a[0] - p[0]) * dz - (a[1] - p[1]) * dx) / det; return (t > 1e-6 && t < 1 - 1e-6 && u >= -1e-6 && u <= 1 + 1e-6) ? t : null; }
      function trie(ts) { ts.sort(function (p, q) { return p - q; }); return ts.filter(function (t, i) { return !i || t - ts[i - 1] > 1e-5; }); }
      function mel(p, q, t) { return [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]; }
      var contours = [b.poly].concat(b.holes);
      /* ressauts : mur vertical entre deux pans là où leurs hauteurs diffèrent, le long de la limite commune, dans l'emprise */
      Rg.murs.forEach(function (S) { if (S.a === S.b) return; for (var e = 0; e + 1 < S.P.length; e++) { var p = S.P[e], q = S.P[e + 1], ts = [0, 1];
        contours.forEach(function (R) { for (var n = 0; n < R.length; n++) { var t = croise(p, q, R[n], R[(n + 1) % R.length]); if (t != null) ts.push(t); } });
        var d0 = hp(S.a, p[0], p[1]) - hp(S.b, p[0], p[1]), d1 = hp(S.a, q[0], q[1]) - hp(S.b, q[0], q[1]); if (d0 * d1 < 0) ts.push(d0 / (d0 - d1)); ts = trie(ts);
        for (var n2 = 0; n2 + 1 < ts.length; n2++) { var P = mel(p, q, ts[n2]), Q = mel(p, q, ts[n2 + 1]), m = mel(P, Q, 0.5); if (!dedans(m[0], m[1], b)) continue;
          var a1 = hp(S.a, P[0], P[1]), a2 = hp(S.a, Q[0], Q[1]), b1 = hp(S.b, P[0], P[1]), b2 = hp(S.b, Q[0], Q[1]); if (Math.max(Math.abs(a1 - b1), Math.abs(a2 - b2)) < 0.03) continue;
          var wp = T(P), wq = T(Q), V4 = [[wp[0], dy + b1, wp[1]], [wq[0], dy + b2, wq[1]], [wq[0], dy + a2, wq[1]], [wp[0], dy + a1, wp[1]]].filter(function (v, i, A) { var w = A[(i + 1) % A.length]; return Math.hypot(v[0] - w[0], v[1] - w[1], v[2] - w[2]) > 1e-4; }); if (V4.length < 3) continue;
          var nr = norm([-(wq[1] - wp[1]), 0, wq[0] - wp[0]]); face(V4, nr, b.col, 1); } } });
      function pan(x, z) { var best = -1, bd = -1e9; for (var t = 0; t < Rg.tris.length; t++) { var P = Rg.tris[t].P, sg = aire(P) > 0 ? 1 : -1, m = Infinity; for (var e = 0; e < 3; e++) { var A = P[e], B = P[(e + 1) % 3], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; m = Math.min(m, sg * ((B[0] - A[0]) * (z - A[1]) - (B[1] - A[1]) * (x - A[0])) / l); } if (m > bd) { bd = m; best = Rg.tris[t].L; } } return best; }
      /* murs : le long de l'emprise, tête de mur à la hauteur du toit au même point ; façade type sauf mur mitoyen */
      function murs(R) {
        for (var e = 0; e < R.length; e++) {
          var A = R[e], B = R[(e + 1) % R.length], F0 = facade(b, A, B, Math.hypot(B[0] - A[0], B[1] - A[1])), ts = [0, 1];
          Rg.murs.forEach(function (S) { for (var n = 0; n + 1 < S.P.length; n++) { var t = croise(A, B, S.P[n], S.P[n + 1]); if (t != null) ts.push(t); } }); ts = trie(ts);
          for (var u = 0; u + 1 < ts.length; u++) {
            var p = mel(A, B, ts[u]), q = mel(A, B, ts[u + 1]), m = mel(p, q, 0.5), L = pan(m[0], m[1]), hpp = hp(L, p[0], p[1]), hq = hp(L, q[0], q[1]);
            var wp = T(p), wq = T(q), Q = [[wp[0], y0, wp[1]], [wq[0], y0, wq[1]], [wq[0], dy + hq, wq[1]], [wp[0], dy + hpp, wp[1]]];
            face(Q, norm(cross(sub(Q[1], Q[0]), sub(Q[3], Q[0]))), b.col, 1);
            if (F0) { var Fm = FC[FC.length - 1], ua = ts[u] * F0.nb, ub = ts[u + 1] * F0.nb; Fm.tex = F0.cle; Fm.uvTop = 1; Fm.txm = 1; Fm.rgh = 0.62; Fm.met = 0;   /* txm : le rendu photo écarte sinon une tuile d'une autre taille que la première */
              Fm.uv = [[ua, F0.lev + hp0 / F0.hn], [ub, F0.lev + hp0 / F0.hn], [ub, F0.lev - (hq - sol) / F0.hn], [ua, F0.lev - (hpp - sol) / F0.hn]]; }
          }
        }
      }
      var O = b.poly.slice(); if (aire(O.map(T)) > 0) O.reverse(); murs(O);
      b.holes.forEach(function (hh) { var c2 = hh.slice(); if (aire(c2.map(T)) < 0) c2.reverse(); murs(c2); });
      var M = (b.holes.length ? mergeHoles(b.poly, b.holes) : b.poly).map(T), tri = _triPolyHoles(M);   /* dessous : volume fermé */
      for (var k2 = 0; k2 < tri.length; k2 += 3) face([[M[tri[k2 + 2]][0], y0, M[tri[k2 + 2]][1]], [M[tri[k2 + 1]][0], y0, M[tri[k2 + 1]][1]], [M[tri[k2]][0], y0, M[tri[k2]][1]]], [0, -1, 0], b.col, 1);
    });
    E.faces = FC.length - f0;
  }
  /* ENDUIT MAT (27/12) : le rendu photo prend toute face gris clair SANS texture pour de l'inox (métal 0,75) ; murs nus et
     volumes OSM du décor portent donc une tuile unie, matière déclarée (txm, rugosité 0,9, métal 0) */
  function enduit(k0) {
    for (var q = k0; q < FC.length; q++) { var F = FC[q]; if (F.tex) continue;
      var c = F.col.map(function (v) { return Math.round(v); }), k = 'voisnu_' + c.join('_');
      if (!TEX_IMAGES[k]) { var S = 64, D = new Uint8ClampedArray(S * S * 4); for (var i = 0; i < S * S; i++) { D[i * 4] = c[0]; D[i * 4 + 1] = c[1]; D[i * 4 + 2] = c[2]; D[i * 4 + 3] = 255; } TEX_IMAGES[k] = { data: D, w: S, h: S, photo: true }; }
      F.tex = k; F.uv = F.verts.map(function () { return [0.5, 0.5]; }); F.uvTop = 1; F.txm = 1; F.rgh = 0.9; F.met = 0; }
  }
  var addContext0 = window.addContext;
  window.addContext = function (rep) {
    if (!V.actif()) return addContext0.apply(this, arguments);
    var k0 = FC.length; dessine(rep);
    var L = CTX.buildings, loin = L.filter(function (b) { return !b.topo; }), n = V.etat.poses;
    if (loin.length) { try { CTX.buildings = loin; addContext0.call(this, rep); } finally { CTX.buildings = L; } if (rep) n += rep.n; }
    enduit(k0);
    if (rep) { rep.n = n; CTX._nT = n; }
  };

  /* ============================================================================
     INTERFACE (27/12) : bouton dans le panneau Terrain (sous les bâtiments OSM) et dans le panneau Site de l'immeuble
     ============================================================================ */
  V.actif = function () { return !!(V.on && V.etat && CTX.on && CTX.buildings === V.etat.liste); };
  var occupe = 0, message = '';
  function refait() { build(); DIRTY = true; try { if (WGL && WGL.gActive) WGL.render(); } catch (e) { } }
  V.retirer = function () { if (!V.etat) return; var a = V.actif() ? (V.etat.avant || []) : CTX.buildings; V.etat = null; CTX.buildings = a; CTX.on = a.length ? 1 : 0; CTX.src = null; trie(0); refait(); };
  /* ZONE DE SÉLECTION : même règle que les bâtiments OSM, une emprise est gardée entière dès qu'elle touche la zone */
  function trie(r) { if (typeof osmzBatis !== 'function') return; if (r) OSMZ.dem.b = { r: r }; osmzBatis(1); }
  V.panneau = function (host, avant, redessine, rep) {
    function note(t) { var d = document.createElement('div'); d.className = 'exp-note'; d.textContent = t; boite.appendChild(d); }
    var boite = document.createElement('div'); boite.className = 'voisins-ign'; host.insertBefore(boite, avant || null);
    var ici = V.actif() && ctxMemeSite(CTX, rep || SITE), b = document.createElement('button'); b.className = rep ? 'save-add' : 'tex-none'; b.style.margin = '2px 0 6px';
    b.textContent = occupe ? 'Voisins IGN : chargement…' : ici ? 'Voisins IGN : ' + V.etat.poses + ' bâtiments — recharger' : 'Voisins IGN : toits et façades';
    b.onclick = function () {
      if (occupe) return; message = '';
      if (rep && !ctxMemeSite(SITE, rep)) { message = 'Le site géolocalisé a changé depuis ce relief : rechargez le relief à cette adresse.'; redessine(); return; }
      occupe = 1; redessine();
      V.charger({ rayon: 80, proche: 40 }).then(function () { occupe = 0; redessine(); }, function (e) { occupe = 0; var x = String(e && e.message || e); console.warn('Voisins IGN : ' + x); message = 'Voisins IGN : ' + (/^(aucun bâtiment IGN ici|le site a changé pendant le chargement)$/.test(x) ? x : 'service indisponible, réessayez plus tard.'); redessine(); });
    };
    boite.appendChild(b);
    if (occupe && rep) note('Attendez la fin du chargement avant de figer le terrain : les voisins n’y seraient pas.');
    if (message) note(message);
    if (!ici) { if (!message) note('Bâtiments autour du site (France) : hauteurs et toits relevés, photo aérienne, façades types. La parcelle du site reste libre.'); return; }
    var E = V.etat, n = E.bats.filter(function (x) { return x.releve; }).length;
    if (E.src.panne) note('Toits non relevés : le service IGN n’a pas répondu, rechargez.');
    else note(n + ' toits relevés' + (E.src.mnsOk > 0.5 ? '' : ' (pas de LiDAR ici : hauteurs BD TOPO)') + (E.loin.length ? ', ' + E.loin.length + ' bâtiments OSM gardés autour.' : '.'));
    if (rep) note('« Figer le terrain » les garde dans l’objet, avec leurs toits et leurs façades.');
    var w = document.createElement('div'); w.className = 'wall-toggle'; w.innerHTML = '<span>Façades types</span><button class="' + (V.facades === 0 ? '' : 'on') + '">' + (V.facades === 0 ? 'Désactivé' : 'Activé') + '</button>';
    w.querySelector('button').onclick = function () { V.facades = V.facades === 0 ? 1 : 0; refait(); redessine(); }; boite.appendChild(w);
    var x = document.createElement('button'); x.className = 'tex-none'; x.textContent = 'Retirer les voisins IGN'; x.onclick = function () { if (occupe) return; V.retirer(); redessine(); }; boite.appendChild(x);
  };
  var ctxTerrainUI0 = window.ctxTerrainUI;
  window.ctxTerrainUI = function (host, redessine) {
    ctxTerrainUI0.apply(this, arguments); var rep = ctxTerrainRep(); if (rep && host) V.panneau(host, null, function () { if (MODE === 'terrain' && redessine) redessine(); }, rep);
  };
  var immeubleUI0 = window.buildImmeubleUI;
  window.buildImmeubleUI = function () {
    var o = immeubleUI0.apply(this, arguments);
    if (SITE.on) { var L = document.querySelectorAll('#params button'); for (var i = 0; i < L.length; i++) if (L[i].onclick && /loadContext\(/.test(String(L[i].onclick))) { V.panneau(L[i].parentNode, L[i].nextSibling, function () { if (MODE === 'immeuble') window.buildImmeubleUI(); }, null); break; } }
    return o;
  };

  /* ============================================================================
     FIGEAGE (27/12) : le site vivant n'est jamais enregistré par BPO ; le terrain figé l'est. Les voisins y entrent avec
     leur géométrie, leurs UV et leurs textures (un groupe par texture, « Voisins IGN … »). Conventions de l'objet figé :
     V compté du bas (V' = 1 - V), clé `tmap_…` (seul préfixe que le rendu photo lit au texel, fabDecode).
     ============================================================================ */
  var NOM = 'Voisins IGN';
  function poses() { var rep = ctxTerrainRep(); return rep && V.actif() && ctxMemeSite(CTX, rep) ? rep : null; }
  var fige0 = window.ctxTerrainFige;
  window.ctxTerrainFige = function () {   /* les seuls bâtiments OSM : les voisins IGN suivent par bake */
    if (!V.actif()) return fige0.apply(this, arguments);
    var rf = ctxTerrainRep(); V.origine = rf ? rf.T([0, 0]) : null;   /* sous une zone de sélection, l'objet figé est recentré sur la pièce : repère lu ici, appliqué au moment de cuire */
    var L = CTX.buildings; try { CTX.buildings = L.filter(function (b) { return !b.topo; }); return fige0.apply(this, arguments); } finally { CTX.buildings = L; }
  };
  function urlTex(k) { var T = TEX_IMAGES[k], c = document.createElement('canvas'); c.width = T.w; c.height = T.h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(T.data), T.w, T.h), 0, 0); return k.indexOf('voisortho_') === 0 ? c.toDataURL('image/jpeg', 0.85) : c.toDataURL('image/png'); }
  /* TEINTES POUR L'IFC (27/12) : l'IFC n'a pas d'image, et BPO y donne à chaque groupe la moyenne de SA texture — or un toit
     est coupé par dalle de photo (couleur changeant au milieu d'un pan) et une façade moyenne son enduit avec ses vitres
     (murs bleu nuit). Chaque face reçoit donc la teinte de son bâtiment : moyenne de la photo sur son seul toit, ou enduit.
     Toits ramenés à une palette (écart < 28) : ArchiCAD crée une surface par couleur. */
  function teintesIfc(L, deb) {
    var pal = [];
    deb.forEach(function (d, i) {
      var fin = i + 1 < deb.length ? deb[i + 1][0] : L.length, S = [0, 0, 0], n = 0, q, c = null;
      for (q = d[0]; q < fin; q++) { var f = L[q], T = /^voisortho_/.test(f.tex || '') && TEX_IMAGES[f.tex]; if (!T) continue;
        var v = f.verts, u = f.uv; for (var t = 1; t + 1 < v.length; t++) {
          var a = Math.abs((v[t][0] - v[0][0]) * (v[t + 1][2] - v[0][2]) - (v[t + 1][0] - v[0][0]) * (v[t][2] - v[0][2])) / 2, m = Math.max(1, Math.min(60, Math.ceil(Math.sqrt(a) * 1.5))), p = a / (m * m);
          for (var x = 0; x < m; x++) for (var y = 0; y < m; y++) { var r = (x + 0.5) / m, w = (y + 0.5) / m; if (r + w > 1) { r = 1 - r; w = 1 - w; }
            var px = Math.max(0, Math.min(T.w - 1, Math.floor((u[0][0] + r * (u[t][0] - u[0][0]) + w * (u[t + 1][0] - u[0][0])) * T.w))), py = Math.max(0, Math.min(T.h - 1, Math.floor((u[0][1] + r * (u[t][1] - u[0][1]) + w * (u[t + 1][1] - u[0][1])) * T.h))), o = (py * T.w + px) * 4;
            S[0] += p * T.data[o]; S[1] += p * T.data[o + 1]; S[2] += p * T.data[o + 2]; n += p; } } }
      if (n > 0) { c = S.map(function (k) { return Math.round(k / n); }); var bon = null, bd = 28; pal.forEach(function (k) { var e = Math.hypot(k[0] - c[0], k[1] - c[1], k[2] - c[2]); if (e < bd) { bd = e; bon = k; } }); if (bon) c = bon; else pal.push(c); }
      for (q = d[0]; q < fin; q++) L[q].cifc = (c && /^voisortho_/.test(L[q].tex || '')) ? c : d[1], L[q].cbat = i;
    });
  }
  function geoVoisins(rep) {
    var F0 = FC, tx = _CURTEX, L; try { FC = []; _CURTEX = null; dessine(rep); enduit(0); L = FC; teintesIfc(L, V.etat.deb); } finally { FC = F0; _CURTEX = tx; }
    var par = {}, ordre = []; L.forEach(function (f) { if (!par[f.tex]) { par[f.tex] = []; ordre.push(f.tex); } par[f.tex].push(f); });
    var pos = [], uv = [], gr = [], tex = {}, cifc = {}, id = V.etat.ph ? V.etat.ph.id : Date.now().toString(36);
    ordre.forEach(function (k) {
      var k2 = k.indexOf('voisortho_') === 0 ? 'tmap_' + k + 'b' : 'tmap_' + k + '_' + id + 'b', d0 = pos.length / 3; tex[k2] = urlTex(k); var R = cifc[k2] = [];
      par[k].forEach(function (f) {
        var v = f.verts, u = f.uv, nx = 0, ny = 0, nz = 0, i, bas = Infinity, ga = Infinity;
        for (i = 0; i < v.length; i++) { var a = v[i], b = v[(i + 1) % v.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); bas = Math.min(bas, 1 - u[i][1]); ga = Math.min(ga, u[i][0]); }
        var cf = (f.cifc || f.col).map(Math.round), dr = R[R.length - 1], nt = v.length - 2, nb = f.cbat == null ? -1 : f.cbat; if (dr && dr[4] === nb && dr[1] === cf[0] && dr[2] === cf[1] && dr[3] === cf[2]) dr[0] += nt; else R.push([nt].concat(cf, nb));   /* suites [triangles, r, v, b, bâtiment] dans l'ordre du groupe */
        var inv = nx * f.n[0] + ny * f.n[1] + nz * f.n[2] < 0, dv = -Math.floor(bas), du = -Math.floor(ga);   /* motif répété : UV ramenées en positif */
        for (i = 1; i + 1 < v.length; i++) (inv ? [0, i + 1, i] : [0, i, i + 1]).forEach(function (q) { pos.push(v[q][0], v[q][1], v[q][2]); uv.push(u[q][0] + du, 1 - u[q][1] + dv); });
      });
      gr.push({ start: d0, count: pos.length / 3 - d0, col: par[k][0].col.slice(), tex: k2, name: NOM + (k.indexOf('voisortho_') === 0 ? ' — toits' : k.indexOf('voisfac_') === 0 ? ' — façades' : ' — murs') });
    });
    return { pos: pos, uv: uv, groups: gr, tex: tex, cifc: cifc };
  }
  function joint(pos, idx, groups, extra, G) {   /* ajoute G (sommets non indexés) à un maillage prêt à cuire */
    var n0 = pos.length / 3, n1 = G.pos.length / 3, P = new Float32Array(pos.length + G.pos.length), I = new Uint32Array(idx.length + n1), U = new Float32Array((n0 + n1) * 2).fill(0.5), i;
    P.set(pos); P.set(G.pos, pos.length); I.set(idx); for (i = 0; i < n1; i++) I[idx.length + i] = n0 + i;
    if (extra.uv) U.set(extra.uv); U.set(G.uv, n0 * 2); extra.uv = U;
    if (G.tex) { extra.tex = extra.tex || {}; Object.keys(G.tex).forEach(function (k) { extra.tex[k] = G.tex[k]; }); }
    return { pos: P, idx: I, groups: groups.concat(G.groups.map(function (g) { return { start: g.start + idx.length, count: g.count, col: g.col, tex: g.tex, name: g.name }; })) };
  }
  V.accroche = function () {
    var B = window.BPO_import; if (!B || !B.bake || B._voisins) return !!(B && B._voisins); B._voisins = 1;
    var bake0 = B.bake, rebake0 = B.rebake;
    B.bake = function (nom, pos, idx, groups, extra) {
      var rep = extra && extra.tgrid && extra.tparams && MODE === 'terrain' ? poses() : null; if (!rep) return bake0.apply(B, arguments);
      var Gv = geoVoisins(rep), o0 = rep.T([0, 0]), o1 = V.origine || o0, dx = o1[0] - o0[0], dz = o1[1] - o0[1];
      if (dx || dz) for (var q = 0; q < Gv.pos.length; q += 3) { Gv.pos[q] += dx; Gv.pos[q + 2] += dz; }
      var M = joint(pos, idx, groups, extra, Gv), tp = extra.tparams; tp.voisins = 1; tp.voisinsIfc = Gv.cifc;
      if (Array.isArray(tp.sources)) ['ign-ortho', 'ign'].forEach(function (k) { if (tp.sources.indexOf(k) < 0) tp.sources.push(k); });
      return bake0.call(B, nom, M.pos, M.idx, M.groups, extra);
    };
    /* « Appliquer » sur un terrain figé refait le relief et l'OSM : les voisins sont repris tels quels de l'objet */
    B.rebake = function (pid, pos, idx, groups, extra) {
      var D = window.TEX_OBJECTS && TEX_OBJECTS[pid], me = this, arg = arguments, vg = D && extra && extra.tgrid && !extra.enPlace ? (D.groups || []).filter(function (g) { return (g.name || '').indexOf(NOM) === 0; }) : [];
      if (!vg.length) return rebake0.apply(me, arg);
      return B._gunzip(D.geo).then(function (raw) {
        var g = B._core.dequantize(raw, D.meta), G = { pos: [], uv: [], groups: [] };
        vg.forEach(function (x) { var d0 = G.pos.length / 3; for (var i = x.start; i < x.start + x.count; i++) { var v = g.idx[i]; G.pos.push(g.pos[v * 3], g.pos[v * 3 + 1], g.pos[v * 3 + 2]); G.uv.push(g.uv[v * 2], g.uv[v * 2 + 1]); } G.groups.push({ start: d0, count: x.count, col: x.col, tex: x.tex, name: x.name }); });
        var M = joint(pos, idx, groups, extra, G), tp = extra.tparams, av = D.meta && D.meta.tparams; if (tp && av && av.voisinsIfc) { tp.voisins = 1; tp.voisinsIfc = av.voisinsIfc; }
        if (tp && Array.isArray(tp.sources)) ['ign-ortho', 'ign'].forEach(function (k) { if (tp.sources.indexOf(k) < 0) tp.sources.push(k); });
        return rebake0.call(me, pid, M.pos, M.idx, M.groups, extra);
      });
    };
    return true;
  };
  if (!V.accroche()) { var essais = 0, t = setInterval(function () { if (V.accroche() || ++essais > 120) clearInterval(t); }, 500); }

  /* CRÉDITS : photo des toits (BD ORTHO) et données IGN (BD TOPO, LiDAR HD) tant que les voisins sont affichés */
  function credite(ids) { ['ign-ortho', 'ign'].forEach(function (k) { bpoSrcAjoute(ids, k); }); return ids; }
  var vif0 = window.bpoSrcTerrainVif; window.bpoSrcTerrainVif = function () { var a = vif0.apply(this, arguments); return MODE === 'terrain' && poses() ? credite(a.slice()) : a; };
  var site0 = window.bpoSourcesSite; window.bpoSourcesSite = function () { var o = site0.apply(this, arguments); if (MODE !== 'terrain' && V.actif() && SITE.show !== 0) { credite(o.ids); bpoSrcTrie(o.ids); } return o; };

  /* ============================================================================
     EXPORTS (27/12). Crédits : l'export les lit sur les faces (sitemap, tmap_, osm) et ignore les clés vivantes `vois…`.
     IFC : les voisins d'un terrain figé sortent en élément à part, comme les bâtiments OSM — le plugin ArchiCAD remplace
     l'élément qui porte BPO_Terrain par un maillage natif, et les avalerait. En place dans app.html : une ligne dans fabDecode
     (f.osm) et une dans _exportIFCnow ; ici, une instance jumelle le temps de l'export.
     ============================================================================ */
  var RV = /^tmap_vois(ortho|fac|nu)_/, srcExp0 = window.bpoSourcesExport;
  window.bpoSourcesExport = function (faces) {
    if (faces && [].some.call(faces, function (f) { return f && f.voisTex; })) faces = [].map.call(faces, function (f) { return f && f.voisTex ? { tex: f.voisTex } : f; });   /* face IFC teintée : créditée par sa photo d'origine */
    var o = srcExp0.call(this, faces);
    if (faces && [].some.call(faces, function (f) { return f && /^vois(ortho|fac|nu)_/.test(f.tex || ''); })) { credite(o.ids); bpoSrcTrie(o.ids); bpoSrcDates(o, ['ign-ortho', 'ign'], bpoSrcJour()); }
    return o;
  };
  /* POLYGONES POUR L'IFC (27/12) : ArchiCAD trace le bord de chaque triangle, même entre deux triangles coplanaires. Les
     triangles d'un même plan (même bâtiment, même teinte) sont donc réunis en UN polygone. 1) arêtes coupées aux sommets
     qui les touchent ; 2) régions planes ; 3) contour = arêtes non partagées ; 4) sommets alignés ôtés partout à la fois ;
     5) sommets ramenés sur leurs plans (l'objet figé arrondit à ~5 mm). Région à trou : coupée en deux polygones pleins.
     Contrôle d'aire par région ; en cas de doute, ses triangles d'origine sortent tels quels. */
  function polygones(F) {
    var B = {}, out = [], st = V.polyIfc = { triangles: F.length, polygones: 0, secours: 0, trous: 0, depl: 0, plan: 0 };
    F.forEach(function (f) { var k = f.bat == null ? '' : f.bat; (B[k] = B[k] || []).push(f); });
    Object.keys(B).forEach(function (k) { batPoly(B[k], out, st); });
    st.polygones = out.length; return out;
  }
  function batPoly(F, out, st) {
    var S = [], id = {}, TOL = 0.02, i, j;
    function som(p) { var k = Math.round(p[0] * 2000) + '_' + Math.round(p[1] * 2000) + '_' + Math.round(p[2] * 2000); if (id[k] == null) { id[k] = S.length; S.push(p.slice()); } return id[k]; }
    var T = []; F.forEach(function (f) { var v = f.verts.map(som), n = cross(sub(S[v[1]], S[v[0]]), sub(S[v[2]], S[v[0]])), a = Math.hypot(n[0], n[1], n[2]); if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) return;
      var s = n[0] * f.n[0] + n[1] * f.n[1] + n[2] * f.n[2] < 0 ? -1 : 1; if (s < 0) { v = [v[0], v[2], v[1]]; }
      var L = Math.max(dist(S[v[0]], S[v[1]]), dist(S[v[1]], S[v[2]]), dist(S[v[2]], S[v[0]])); T.push({ f: f, v: v, n: a > 0 ? [s * n[0] / a, s * n[1] / a, s * n[2] / a] : f.n, a: a / 2, h: a / L, c: f.col.join(), r: -1 }); });
    function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
    /* 1. sommets posés sur une arête : grille en plan de 2 m */
    var G = {}, coupe = {}; S.forEach(function (p, q) { var k = Math.floor(p[0] / 2) + '_' + Math.floor(p[2] / 2); (G[k] = G[k] || []).push(q); });
    function suite(a, b) {   /* sommets de a (compris) à b (exclu) ; même découpe dans les deux sens */
      var m = Math.min(a, b), M = Math.max(a, b), k = m + '_' + M, L = coupe[k];
      if (!L) { var A = S[m], D = sub(S[M], A), l = Math.hypot(D[0], D[1], D[2]), P = []; L = [];
        for (var x = Math.floor((Math.min(A[0], S[M][0]) - 0.02) / 2); x <= Math.floor((Math.max(A[0], S[M][0]) + 0.02) / 2); x++) for (var z = Math.floor((Math.min(A[2], S[M][2]) - 0.02) / 2); z <= Math.floor((Math.max(A[2], S[M][2]) + 0.02) / 2); z++) (G[x + '_' + z] || []).forEach(function (q) {
          if (q === m || q === M) return; var e = sub(S[q], A), t = (e[0] * D[0] + e[1] * D[1] + e[2] * D[2]) / (l * l); if (t * l < 0.004 || (1 - t) * l < 0.004) return;
          if (Math.hypot(e[0] - t * D[0], e[1] - t * D[1], e[2] - t * D[2]) < 0.012) P.push([t, q]); });
        P.sort(function (p, q) { return p[0] - q[0]; }); L = coupe[k] = P.map(function (p) { return p[1]; }); }
      return [a].concat(a === m ? L : L.slice().reverse());
    }
    var ar = {}; T.forEach(function (t, q) { t.b = []; for (i = 0; i < 3; i++) t.b = t.b.concat(suite(t.v[i], t.v[(i + 1) % 3])); for (i = 0; i < t.b.length; i++) { var k = t.b[i] + '_' + t.b[(i + 1) % t.b.length]; (ar[k] = ar[k] || []).push(q); } });
    /* 2. régions : du plus grand triangle vers ses voisins, plan réajusté quand la région double */
    function plan(L) {   /* plan moyen : normale pondérée par l'aire, puis moindres carrés sur les sommets */
      var n = [0, 0, 0], g = [0, 0, 0], w = 0; L.forEach(function (q) { var t = T[q]; for (var c = 0; c < 3; c++) { n[c] += t.n[c] * t.a; g[c] += t.a * (S[t.v[0]][c] + S[t.v[1]][c] + S[t.v[2]][c]) / 3; } w += t.a; });
      if (!(w > 0)) { return { n: T[L[0]].n, d: dot3(T[L[0]].n, S[T[L[0]].v[0]]) }; }
      n = norm(n); if (Math.abs(n[1]) < 0.02) n = norm([n[0], 0, n[2]]); return { n: n, d: dot3(n, g) / w }; }
    function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    var R = [], ordre = T.map(function (t, q) { return q; }).sort(function (p, q) { return T[q].a - T[p].a; });
    ordre.forEach(function (g) { if (T[g].r >= 0) return; var r = R.length, L = [g], P = plan(L), prochain = 2, pile = [g]; T[g].r = r;
      function va(q) { var t = T[q]; if (t.r >= 0 || t.c !== T[g].c) return false; var c = dot3(t.n, P.n); if (t.h > 0.05 ? c < 0.985 : (c < -0.2 && t.a > 0.01)) return false; return t.v.every(function (s) { return Math.abs(dot3(P.n, S[s]) - P.d) < TOL; }); }
      for (var tour = 0; tour < 3; tour++) {
        while (pile.length) { var q = pile.shift(), b = T[q].b; for (i = 0; i < b.length; i++) (ar[b[(i + 1) % b.length] + '_' + b[i]] || []).forEach(function (w) { if (va(w)) { T[w].r = r; L.push(w); pile.push(w); if (L.length >= prochain) { P = plan(L); prochain *= 2; } } }); }
        P = plan(L); pile = L.slice(); }
      R.push({ L: L, P: P }); });
    /* 3. contours : arêtes sans vis-à-vis dans la région */
    R.forEach(function (o) {
      var nb = {}, k; o.L.forEach(function (q) { var b = T[q].b; for (i = 0; i < b.length; i++) { var a = b[i], c = b[(i + 1) % b.length], r = c + '_' + a; if (nb[r]) { if (!--nb[r]) delete nb[r]; } else nb[a + '_' + c] = (nb[a + '_' + c] || 0) + 1; } });
      var de = {}, n = 0; for (k in nb) { var e = k.split('_'); for (i = 0; i < nb[k]; i++) { (de[e[0]] = de[e[0]] || []).push(+e[1]); n++; } }
      var N = o.P.n, U = norm(Math.abs(N[1]) < 0.9 ? cross([0, 1, 0], N) : cross([1, 0, 0], N)), W = cross(N, U); o.uv = function (s) { return [dot3(S[s], U), dot3(S[s], W)]; };
      o.B = []; o.ok = true;
      for (k in de) while (de[k].length) { var B = [], c0 = +k, av = null, garde = 0;
        while (garde++ <= n) { var ch = de[c0]; if (!ch || !ch.length) { o.ok = false; break; } var x = 0;
          if (ch.length > 1 && av != null) { var p0 = o.uv(c0), pa = o.uv(av), aa = Math.atan2(pa[1] - p0[1], pa[0] - p0[0]), bm = 9; ch.forEach(function (w, y) { var pw = o.uv(w), d = aa - Math.atan2(pw[1] - p0[1], pw[0] - p0[0]); while (d <= 1e-9) d += 2 * Math.PI; if (d < bm) { bm = d; x = y; } }); }
          B.push(c0); av = c0; c0 = ch.splice(x, 1)[0]; if (c0 === +k) break; }
        if (!o.ok) break;
        for (var vu = {}, pf = [], y = 0; y < B.length; y++) { if (vu[B[y]] != null) { var bo = pf.splice(vu[B[y]]); bo.forEach(function (s) { delete vu[s]; }); if (bo.length > 2) o.B.push(bo); } vu[B[y]] = pf.length; pf.push(B[y]); }   /* boucles pincées en un sommet : séparées */
        if (pf.length > 2) o.B.push(pf); } });
    /* 4. sommet entre deux arêtes alignées, dans tous les contours où il passe : inutile */
    var vo = {}; R.forEach(function (o) { o.B.forEach(function (B) { B.forEach(function (s, q) { var h = vo[s] = vo[s] || {}; h[B[(q + 1) % B.length]] = 1; h[B[(q + B.length - 1) % B.length]] = 1; }); }); });
    Object.keys(vo).forEach(function (s) { var h = Object.keys(vo[s]); if (h.length !== 2) return; var A = S[h[0]], D = sub(S[h[1]], A), l = Math.hypot(D[0], D[1], D[2]), e = sub(S[s], A), t = dot3(e, D) / (l * l); if (!(l > 0) || t <= 0 || t >= 1 || Math.hypot(e[0] - t * D[0], e[1] - t * D[1], e[2] - t * D[2]) > 0.012) return;
      vo[s] = null; h.forEach(function (a, x) { delete vo[a][s]; vo[a][h[1 - x]] = 1; }); });
    R.forEach(function (o) { o.B = o.B.map(function (B) { return B.filter(function (s) { return vo[s]; }); }).filter(function (B) { return B.length > 2; }); });
    /* 5. sommets sur leurs plans, au plus près de leur place */
    var S0 = S.map(function (p) { return p.slice(); }), inc = {}; R.forEach(function (o, r) { if (o.ok) o.B.forEach(function (B) { B.forEach(function (s) { (inc[s] = inc[s] || {})[r] = 1; }); }); });
    for (var it = 0; it < 12; it++) {
      Object.keys(inc).forEach(function (s) { var Ps = Object.keys(inc[s]), p0 = S0[s];
        [1e-7, 1e-4, 1e-2].some(function (lam) { var M = [[lam, 0, 0, 0], [0, lam, 0, 0], [0, 0, lam, 0]]; Ps.forEach(function (r) { var P = R[r].P, e = P.d - dot3(P.n, p0); for (i = 0; i < 3; i++) { for (j = 0; j < 3; j++) M[i][j] += P.n[i] * P.n[j]; M[i][3] += P.n[i] * e; } });
          var X = sol3(M); if (!X) return false; S[s] = [p0[0] + X[0], p0[1] + X[1], p0[2] + X[2]]; return Math.hypot(X[0], X[1], X[2]) < 0.04; }); });
      if (it < 11) R.forEach(function (o) { var m = 0, c = 0, vt = []; o.B.forEach(function (B) { vt = vt.concat(B); }); if (!vt.length) return; vt.forEach(function (s) { m += dot3(o.P.n, S[s]); }); m /= vt.length;
        /* petit redressement de la normale (moindres carrés dans le repère du plan) */
        var N = o.P.n, U = norm(Math.abs(N[1]) < 0.9 ? cross([0, 1, 0], N) : cross([1, 0, 0], N)), W = cross(N, U), a = 0, b = 0, d = 0, e = 0, f = 0, gu = 0, gw = 0; vt.forEach(function (s) { gu += dot3(U, S[s]); gw += dot3(W, S[s]); }); gu /= vt.length; gw /= vt.length;
        vt.forEach(function (s) { var u = dot3(U, S[s]) - gu, w = dot3(W, S[s]) - gw, h = dot3(N, S[s]) - m; a += u * u; b += u * w; d += w * w; e += u * h; f += w * h; });
        var det = a * d - b * b, pu = 0, pw = 0; if (det > 1e-3 * (a + d) * (a + d) * 0.01 && det > 1e-6) { pu = (e * d - f * b) / det; pw = (f * a - e * b) / det; } if (Math.abs(N[1]) < 1e-9) pw = 0;
        var N2 = norm([N[0] - pu * U[0] - pw * W[0], N[1] - pu * U[1] - pw * W[1], N[2] - pu * U[2] - pw * W[2]]); c = [0, 0, 0]; vt.forEach(function (s) { for (i = 0; i < 3; i++) c[i] += S[s][i] / vt.length; }); o.P = { n: N2, d: dot3(N2, c) }; });
    }
    function sol3(M) { for (var a = 0; a < 3; a++) { var p = a; for (var b = a + 1; b < 3; b++) if (Math.abs(M[b][a]) > Math.abs(M[p][a])) p = b; var t = M[a]; M[a] = M[p]; M[p] = t; if (Math.abs(M[a][a]) < 1e-14) return null; for (b = 0; b < 3; b++) if (b !== a) { var k = M[b][a] / M[a][a]; for (var c = a; c < 4; c++) M[b][c] -= k * M[a][c]; } } return [M[0][3] / M[0][0], M[1][3] / M[1][1], M[2][3] / M[2][2]]; }
    /* 6. sortie */
    R.forEach(function (o) {
      var f0 = T[o.L[0]].f, at = o.L.reduce(function (s, q) { return s + T[q].a; }, 0), A = o.B.map(function (B) { return aire(B.map(o.uv)); }), som = A.reduce(function (s, a) { return s + a; }, 0);
      if (at < 0.0005 && !o.B.length) return;
      function sort(L) { out.push(Object.assign({}, f0, { verts: L.map(function (s) { return S[s].slice(); }), n: o.P.n.slice(), uv: null })); }
      function secours() { st.secours++; o.L.forEach(function (q) { var t = T[q]; if (t.a > 1e-6) out.push(Object.assign({}, t.f, { verts: t.v.map(function (s) { return S[s].slice(); }), n: t.n.slice(), uv: null })); }); }
      if (!o.ok || !o.B.length || Math.abs(som - at) > 0.01 * at + 0.02 * per(o)) return secours();
      o.B.forEach(function (B) { B.forEach(function (s) { st.depl = Math.max(st.depl, dist(S[s], S0[s])); st.plan = Math.max(st.plan, Math.abs(dot3(o.P.n, S[s]) - o.P.d)); if (Math.abs(dot3(o.P.n, S[s]) - o.P.d) > 0.001) st.horsPlan = (st.horsPlan || 0) + 1; }); });
      var pl = [], tr = []; o.B.forEach(function (B, q) { (A[q] > 0 ? pl : tr).push(B); });
      if (!tr.length) return pl.forEach(sort);
      st.trous += tr.length;
      return pl.length ? coupeTrous(o, pl, tr, sort) || secours() : secours();
    });
    function per(o) { return o.B.reduce(function (s, B) { return s + B.reduce(function (z, a, q) { return z + dist(S[a], S[B[(q + 1) % B.length]]); }, 0); }, 0); }
    /* plein à trous : deux coupes par trou, chacune d'un sommet du trou au contour ; le trou passe dans le bord de deux polygones */
    function coupeTrous(o, pl, tr, sort) {
      var P = pl.slice(), reste = tr.slice(), garde = 0;
      function cr(a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); }
      while (reste.length) { if (garde++ > 60) return false;
        /* trou relié d'abord au polygone qui le contient ; les autres trous restent des obstacles */
        var fait = false;
        for (var h = 0; h < reste.length && !fait; h++) { var H = reste[h], q0 = o.uv(H[0]), pi = -1; P.forEach(function (Q, x) { if (_inPoly(q0[0], q0[1], Q.map(o.uv))) pi = x; }); if (pi < 0) continue; var Q = P[pi], seg = []; [Q].concat(reste).forEach(function (B) { B.forEach(function (s, x) { seg.push([s, B[(x + 1) % B.length]]); }); });
          var voit = function (a, b, plus) { var A = o.uv(a), C = o.uv(b); return seg.concat(plus || []).every(function (g) { if (g[0] === a || g[1] === a || g[0] === b || g[1] === b) { var z = (g[0] === a || g[0] === b) ? g[1] : g[0]; if (z === a || z === b) return false; var Z = o.uv(z); return !(Math.abs(cr(A, C, Z)) < 1e-6 && (Z[0] - A[0]) * (Z[0] - C[0]) + (Z[1] - A[1]) * (Z[1] - C[1]) < 0); } var G0 = o.uv(g[0]), G1 = o.uv(g[1]); return !(cr(A, C, G0) * cr(A, C, G1) <= 0 && cr(G0, G1, A) * cr(G0, G1, C) <= 0); }); };
          var li = []; H.forEach(function (a, x) { Q.forEach(function (b, y) { var A = o.uv(a), C = o.uv(b); li.push([Math.hypot(A[0] - C[0], A[1] - C[1]), x, y]); }); }); li.sort(function (p, q) { return p[0] - q[0]; }); li = li.filter(function (l) { return voit(H[l[1]], Q[l[2]]); }).slice(0, 60);
          for (var a1 = 0; a1 < li.length && !fait; a1++) for (var b1 = a1 + 1; b1 < li.length && !fait; b1++) { var l1 = li[a1], l2 = li[b1]; if (l1[1] === l2[1] || l1[2] === l2[2] || !voit(H[l2[1]], Q[l2[2]], [[H[l1[1]], Q[l1[2]]]])) continue;
            var arc = function (B, x, y) { var L = [B[x]]; while (x !== y) { x = (x + 1) % B.length; L.push(B[x]); } return L; };
            var P1 = arc(Q, l1[2], l2[2]).concat(arc(H, l2[1], l1[1])), P2 = arc(Q, l2[2], l1[2]).concat(arc(H, l1[1], l2[1])), s1 = aire(P1.map(o.uv)), s2 = aire(P2.map(o.uv)), s0 = aire(Q.map(o.uv)) + aire(H.map(o.uv));
            if (s1 <= 0 || s2 <= 0 || Math.abs(s1 + s2 - s0) > 1e-3) continue; P.splice(pi, 1, P1, P2); reste.splice(h, 1); fait = true; } }
        if (!fait) return false; }
      P.forEach(sort); return true;
    }
  }
  var faces0 = window.instanceFaces;
  window.instanceFaces = function (inst) {
    if (!inst || !inst._voisins) return faces0.apply(this, arguments);
    var i2 = Object.assign({}, inst, { mode: 'fabprod', prod: inst._voisins.pid }), garde = inst._voisins.garde; delete i2._voisins;
    var R = (faces0.call(this, i2) || []).filter(function (f) { return RV.test(f.tex || '') === garde; }), D = window.TEX_OBJECTS && TEX_OBJECTS[i2.prod], C = garde && D && D.meta && D.meta.tparams && D.meta.tparams.voisinsIfc;
    if (!C) return R;
    var nb = {}, cur = {}; R.forEach(function (f) { nb[f.tex] = (nb[f.tex] || 0) + 1; });
    var juste = Object.keys(nb).every(function (k) { return C[k] && C[k].reduce(function (s, x) { return s + x[0]; }, 0) === nb[k]; }); if (!juste) { console.warn('voisins : teintes IFC non appariées'); return R; }
    var P = R.map(function (f) { var c = cur[f.tex] || (cur[f.tex] = { i: 0, n: 0 }), S = C[f.tex]; if (c.n >= S[c.i][0]) { c.i++; c.n = 0; } c.n++; return Object.assign({}, f, { tex: null, uv: null, col: S[c.i].slice(1, 4), bat: S[c.i][4], cred: 'voisins', voisTex: f.tex }); });
    try { return polygones(P); } catch (e) { console.warn('voisins : polygones IFC — ' + (e && e.message || e)); return P; }
  };
  var ifc0 = window._exportIFCnow;
  window._exportIFCnow = function () {
    if (MODE !== 'scene' || !SCENE || !SCENE.instances) return ifc0.apply(this, arguments);
    var L = SCENE.instances, plus = [], M = L.map(function (x) {
      var D = x && x.mode === 'fabprod' && x.prod && window.TEX_OBJECTS && TEX_OBJECTS[x.prod];
      if (!D || !(D.groups || []).some(function (g) { return (g.name || '').indexOf(NOM) === 0; })) return x;
      plus.push(Object.assign({}, x, { mode: 'voisins', prod: null, cfgId: null, name: (x.name || 'Terrain') + ' - Bâtiments voisins (IGN)', _voisins: { pid: x.prod, garde: true } }));
      return Object.assign({}, x, { _voisins: { pid: x.prod, garde: false } });
    });
    if (!plus.length) return ifc0.apply(this, arguments);
    try { SCENE.instances = M.concat(plus); return ifc0.apply(this, arguments); } finally { SCENE.instances = L; }
  };
})();
