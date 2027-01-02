/* BPO - POSE DEVANT LA CAMERA (02/01/2027, AL : « quand on pose un objet dans la scene, il arrive la ou la camera etait restee »).
   Avant : a droite du plus gros objet de la scene, puis la camera partait le rejoindre ; avec une route, tres loin.
   Appele par scnPoseLibre (app.html) pour tout objet ajoute sans point choisi. REGLES
   - la place : au centre de la vue, au sol, pas plus loin que ce qu'on voit bien ; puis la plus proche qui soit libre, visible et non cachee ;
   - la camera ne bouge pas ; si aucune place visible n'existe, elle cadre l'objet neuf, lui seul ;
   - dans un batiment, l'objet arrive a l'etage ou l'on est ;
   - scene vide, scene jamais regardee, terrain : rend false, l'ancienne regle s'applique. */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_posevue) return;
var ici = null, PLAT = { terrain: 1, route: 1, parking: 1, dalle: 1, pasjaponais: 1 }, CREUX = { piscine: 1, cloture: 1 };
function pied(x, z, y) { try { var h = BPO_mobile.pied(x, z, y); return !isFinite(h) || h < 0 && !SCENE.instances.some(function (o) { return o && o.mode === 'terrain'; }) ? 0 : h; /* le sol du decor descend vers la mer, mais il remonte a zero sous tout objet pose */ } catch (e) { return 0; } }
function eau(x, z) { try { return BPO_mobile.eau(x, z) || BPO_anvifs.eau(x, z); } catch (e) { return null; } }
/* le segment oeil -> point traverse-t-il la boite ? */
function coupe(a, b, q) { var t0 = 0, t1 = 1, L = [[q.x0, q.x1], [q.y0, q.y1], [q.z0, q.z1]]; for (var i = 0; i < 3; i++) { var d = b[i] - a[i]; if (Math.abs(d) < 1e-9) { if (a[i] < L[i][0] || a[i] > L[i][1]) return false; continue; } var u = (L[i][0] - a[i]) / d, v = (L[i][1] - a[i]) / d; if (u > v) { var w = u; u = v; v = w; } t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return false; } return true; }
function place(idx) {
  var S = SCENE.instances, it = S[idx]; ici = null;
  if (!it || S.length < 2 || it.mode === 'terrain' || typeof WGL === 'undefined' || !WGL.gActive || !WGL.camScn) return false;
  var b = scnBoite(it); if (!b) return false;
  var v = wglVP(), E = v.eye, d = [v.tgt[0] - E[0], v.tgt[1] - E[1], v.tgt[2] - E[2]], l = Math.hypot(d[0], d[1], d[2]) || 1; d = d.map(function (c) { return c / l; });
  var X = (it.x || 0) / 100, Y = (it.y || 0) / 100, Z = (it.z || 0) / 100, vif = it.mode === 'animalvif' && window.BPO_anvifs, pois = vif && BPO_anvifs.nageur(it), vol = vif && BPO_anvifs.vol(it), bat = it.mode === 'vehicule' && (it.params || {}).type === 'bateau';
  var cx = (b.x0 + b.x1) / 2 - X, cz = (b.z0 + b.z1) / 2 - Z, L = (b.x1 - b.x0) / 2, P = (b.z1 - b.z0) / 2, H = b.y1 - b.y0, R = Math.hypot(L, P, H / 2), alt = vol ? ((it.params || {}).alt || 1000) / 100 : 0;
  /* ce que l'objet doit eviter ; ce qui entoure l'oeil (batiment, enclos) n'est pas un obstacle */
  var dedans = false, O = []; S.forEach(function (o, j) { if (j === idx || !o || PLAT[o.mode]) return; var q = scnBoite(o); if (!q) return;
    if (E[0] > q.x0 && E[0] < q.x1 && E[2] > q.z0 && E[2] < q.z1 && E[1] > q.y0 - .1 && E[1] < q.y1 + .1) { if (!CREUX[o.mode] && q.y1 - q.y0 > 1.8) dedans = true; return; } if (o.mode === 'cloture') return; if (q.y1 - q.y0 < .05 && !CREUX[o.mode]) return; O.push(q); });
  var x0 = it.x, z0 = it.z; it.x = it.z = 1e7; /* il ne se porte pas lui-meme */
  try {
    var sol = dedans ? pied(E[0], E[2], E[1] - .5) : 0, hE = Math.max(.3, E[1] - sol), demi = Math.min(v.fov / 2, Math.atan(Math.tan(v.fov / 2) * v.as)), fit = R / Math.sin(demi) * 1.1;
    var hl = Math.hypot(d[0], d[2]), D = hl > 1e-3 ? [d[0] / hl, d[2] / hl] : [0, 0], h = d[1] < -1e-3 ? hE / -d[1] * hl : 1e9, vs = null; try { vs = !dedans && window.BPO_decor ? BPO_decor.viseSol(E, d) : null; } catch (e) {} if (vs) h = Math.hypot(vs[0] - E[0], vs[2] - E[2]);
    h = Math.min(h, dedans ? Math.max(3.5, fit) : Math.max(12, fit * 1.3, 2.5 * hE, 2.2 * alt)); if (hl > .2) h = Math.max(h, Math.min(fit, R + 1));
    var C = [E[0] + D[0] * h, E[2] + D[1] * h], M = Math.max(20, 5 * R, fit * 1.5, 2.5 * alt), pas = Math.max(.25, Math.min(R * .4, M / 20)), A = [], bas = it.mode === 'vehicule' || it.mode !== 'fabprod' && Y - b.y0 > 0 ? 0 : Y - b.y0; /* un vehicule est dessine sur ses roues ; son modele peut encore etre en route */
    var essai = function (x, z, r) { var y = PLAT[it.mode] ? 0 : sol, q = { x0: x - L, x1: x + L, z0: z - P, z1: z + P, y0: y + alt, y1: y + alt + H }, k = r;
      if (O.some(function (o) { return q.x1 > o.x0 - .1 && q.x0 < o.x1 + .1 && q.z1 > o.z0 - .1 && q.z0 < o.z1 + .1 && (!alt || q.y1 > o.y0 && q.y0 < o.y1); })) return;
      if (!scnBoiteVue(q)) k += 1000; if (O.some(function (o) { return coupe(E, [x, q.y0 + H * .6, z], o); })) k += 30; A.push([k, x, z]); };
    essai(C[0], C[1], 0); for (var r = pas; r <= M; r += Math.max(pas, r * .12)) for (var a = 0; a < 20; a++) { var t = a * Math.PI / 10 + (hl > 1e-3 ? Math.atan2(D[1], D[0]) : 0); essai(C[0] + Math.cos(t) * r, C[1] + Math.sin(t) * r, r); }
    if (!A.length) { it.x = x0; it.z = z0; return false; }
    A.sort(function (p, q) { return p[0] - q[0]; });
    /* un poisson cherche l'eau, un bateau la prend comme elle vient, les autres preferent la terre */
    var B = bat ? A[0] : A.slice(0, pois ? 400 : 60).filter(function (p) { return !eau(p[1], p[2]) === !pois; })[0] || A[0], x = B[1], z = B[2], y = PLAT[it.mode] || CREUX[it.mode] ? 0 : eau(x, z) ? 0 : pied(x, z, sol), n = null;
    if (vif && (!pois || eau(x, z))) n = BPO_anvifs.pose(it.params, { x: x - cx, z: z - cz, y: y });
    it.x = Math.round(100 * (x - cx)); it.z = Math.round(100 * (z - cz)); it.y = n ? n.y : Math.round(100 * (y + bas));
    if (n) { it.rotY = n.rotY; if (n.mer) it.mer = n.mer; } else if (it.mode === 'panneau') it.rotY = (Math.round((WGL.cam.th || 0) * 180 / Math.PI) % 360 + 360) % 360;
    ici = it; var f = scnBoite(it); if (f && !scnBoiteVue(f)) scnCadreBoite(f, 1.5); return true;
  } catch (e) { it.x = x0; it.z = z0; it.y = Math.round(Y * 100); ici = null; console.warn('[pose-vue]', e && e.message); return false; }
}
/* scnMontre : la camera reste ou elle est pour cet objet, et attend un produit encore en telechargement */
function garde(it) { return !!it && SCENE.instances.length > 1 && WGL.camScn && (it === ici || it.mode === 'fabprod' && !(typeof FAB_CACHE !== 'undefined' && FAB_CACHE[it.prod] && FAB_CACHE[it.prod].ready)); }
window.BPO_posevue = { place: place, garde: garde };
})();
