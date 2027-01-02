/* BPO - PERSONNAGES ANIMES DANS LA SCENE (27/12/2026).
   Le mouvement vient de bpo-humains-marche.js ; ici : les personnages poses, les tampons du GPU, le trace au
   sol, le bouton lecture, la pose rendue au rendu photo.
   REGLES
   - l'animation ne passe JAMAIS par les parametres de l'objet (reconstruire coute ~20 ms par personnage) : elle
     reecrit les positions deja sur le GPU ;
   - inst.anim = {type, trace, boucle, v} est la seule chose enregistree avec la scene. trace : points en cm,
     relatifs au personnage, qui se deplace donc avec lui et avec ses copies ;
   - tout le reste vit dans une WeakMap : rien ne part dans les scenes, les copies ni les exports ;
   - a l'arret, chaque personnage retrouve exactement sa place et sa pose. */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_hanim) return;
var M = window.BPO_hmarche, RAD = Math.PI / 180;
if (!M) { console.warn('[animation] noyau absent'); return; }

var E = new WeakMap(), J = { on: false, t: 0, n: 0, der: 0, amb: 0, ms: 0, actifs: [] }, uid = 0, brut = false, dessin = null, prise = null, barre = null;
function enScene() { try { return MODE === 'scene' && !!SCENE && !!SCENE.instances; } catch (e) { return false; } }
function estAnimal(i) { return !!(i && !i.group && i.mode === 'animalvif' && i.params && window.BPO_anvifs && window.BPO_amarche); } /* 31/12/2026 : bpo-animaux-vifs.js, meme horloge, meme trace */
/* oiseau en vol (01/01/2027) : il est toujours en route, sur son trace ou en rond autour de sa place ; it.y est sa hauteur de vol, le sol ne le tient pas */
function vol(i) { return estAnimal(i) && BPO_anvifs.vol(i); }
function estHumain(i) { return !!(i && !i.group && i.mode === 'humain' && i.params) || estAnimal(i); }
function engage() { return J.on || J.t > 0; }
function genre(i) { var a = i.anim; if (a && a.type === 'fige') return 'fige'; if (a && a.type === 'marche' && a.trace && a.trace.length > 1) return 'marche'; return vol(i) ? 'marche' : 'vie'; }
/* le chemin suivi, en metres dans la scene */
function chemin(it) { if (vol(it)) return BPO_anvifs.chemin(it); var a = it.anim, X = (it.x || 0) / 100, Z = (it.z || 0) / 100; return M.chemin(a.trace.map(function (q) { return [X + q[0] / 100, Z + q[1] / 100]; }), !!a.boucle); }
/* ce qui change le chemin d'un oiseau sans trace */
function rond(it) { return vol(it) ? [it.rotY || 0, it.params.rayon, it.anim && it.anim.type].join('/') : ''; }

/* ==================== etat d'un personnage ==================== */
var VIEUX = { 'hm-homme-07': 1, 'hm-femme-06': 1 }, TEL = { 'hm-homme-08': 1, 'hm-femme-07': 1 };
function modele(p) { for (var i = 0; i < HM_TYPES.length; i++) if (HM_TYPES[i].id === p.modele) return p.modele; return HM_TYPES[0].id; }
function etat(it) {
  if (!estHumain(it) || genre(it) === 'fige') return null;
  if (estAnimal(it)) { var A = E.get(it), ca = BPO_anvifs.cle(it); if (!A || A.cp !== ca) { var n0 = A ? A.u : uid + 1, D = BPO_anvifs.anime(it, (n0 * 1.713) % 6.28); if (!D) return null; if (!A) uid++; A = Object.assign({ u: n0, g: A ? A.g + 1 : 0, cp: ca, ct: '', t0: J.t, lots: [], it: it }, D); E.set(it, A); } return A; }
  var id = modele(it.params), c = HM_CACHE[id]; if (!c || !c.ready) { hmEnsure(id, function () { J.relit = 1; }); return null; } if (!c.rig || !c.posR) return null;
  var H = E.get(it), art = it.params.art || null, po = genre(it) !== 'marche' && window.hmPose && hmPose(it.params.pose) ? it.params.pose : null, cp = (po ? po + '|' : '') + id + '|' + (it.params.h || 170) + '|' + (it.params.flip ? 1 : 0) + '|' + (hmArtVide(art) ? '' : JSON.stringify(art));
  if (!H || H.cp !== cp) {
    H = { u: H ? H.u : ++uid, g: H ? H.g + 1 : 0, cp: cp, ct: '', t0: J.t, lots: [], it: it }; H.s = (Math.max(95, Math.min(220, it.params.h || 170)) / 100) / (c.dims[1] || 1.7); H.fl = it.params.flip ? -1 : 1;
    H.p = new M.Perso(c, hmAngles(c, hmArtVide(art) ? null : art, po), { echelle: H.s, flip: H.fl < 0, vieux: !!VIEUX[id], telephone: !!TEL[id], graine: (H.u * 1.713) % 6.28, art: hmArtVide(art) ? {} : art });
    /* coins des triangles, dans l'ordre exact des faces de buildHumain (miroir : ordre inverse) */
    var n = 0, k = 0; (c.grp || []).forEach(function (g) { n += g.count; }); H.idx = new Uint32Array(n);
    (c.grp || []).forEach(function (g) { for (var t = g.start; t < g.start + g.count; t += 3) { if (H.fl < 0) { H.idx[k++] = c.idx[t + 2]; H.idx[k++] = c.idx[t + 1]; H.idx[k++] = c.idx[t]; } else { H.idx[k++] = c.idx[t]; H.idx[k++] = c.idx[t + 1]; H.idx[k++] = c.idx[t + 2]; } } });
    E.set(it, H);
  }
  return H;
}
/* le sol (28/12/2026) : bpo-mobile.js lit les planchers, les terrains, les bassins et le relief du decor ; on regarde une fois par seconde s'il a change */
var solVu = { t: -1e9, k: '' };
function cleSol(net) { var t = performance.now(); if (net || t - solVu.t > 1000) { solVu.t = t; try { solVu.k = BPO_mobile.solCle(net); } catch (e) { solVu.k = ''; } } return solVu.k; }
/* debout sur un meuble, un vehicule, un bateau, que la marche ne connait pas : le personnage garde sa hauteur */
function porte(it, y, g) { if (y - g < .3 || y < .3) return false; var x = (it.x || 0) / 100, z = (it.z || 0) / 100; return SCENE.instances.some(function (o) { if (!o || o === it || estHumain(o) || !/^(vehicule|furn|meuble|cuisine|fabprod)$/.test(o.mode)) return false; try { var b = scnBBox(o); return x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1; } catch (e) { return false; } }); }
function solDe(it) { if (vol(it) || it.anim && it.anim.plat || !window.BPO_mobile || !BPO_mobile.pied) return null; var y = (it.y || 0) / 100; try { return porte(it, y, BPO_mobile.pied((it.x || 0) / 100, (it.z || 0) / 100, y)) ? null : BPO_mobile.pied; } catch (e) { return null; } }
/* le chemin : refait quand le trace, la vitesse ou la place du personnage change. Si seul le sol a change, il continue de la ou il est */
function prepareChemin(H) { var it = H.it, a = it.anim || {}, ks = cleSol(), ct = rond(it) + it.x + ',' + it.z + ',' + it.y + ',' + (a.plat ? 1 : 0) + ',' + (a.boucle ? 1 : 0) + ',' + (a.v || 0) + ',' + JSON.stringify(a.trace); if (H.ct === ct && H.ks === ks) return !!H.p.ch;
  var suite = H.ct === ct && H.p.ch ? H.p.ch : null, T = suite ? (H.dec + J.t - H.t0) % suite.duree : 0; H.ct = ct; H.ks = ks; var X = (it.x || 0) / 100, Z = (it.z || 0) / 100, C = chemin(it); if (!C) { H.p.ch = null; return false; }
  var k0 = 0, m = 1e9; C.forEach(function (q, i) { var d = Math.hypot(q[0] - X, q[1] - Z); if (d < m) { m = d; k0 = i; } });
  H.p.trace(C, (a.v || H.p.allure()) * (1 + .05 * Math.sin(H.u * 2.4)), solDe(it), (it.y || 0) / 100, k0); if (suite) { for (var i = 0; i < suite.n && suite.T[i + 1] < T;) i++; H.dec = H.p.ch.T[i]; H.t0 = J.t; return true; } H.dec = H.p.depart(X, Z); H.t0 = J.t; H.fondu = 0; return true; }
function calcule(H, dt) {
  var it = H.it, g = genre(it), p = H.p, t = J.t - H.t0;
  if (H.genre !== g) { H.genre = g; H.fondu = 0; H.t0 = J.t; t = 0; } H.fondu = Math.min(1, (H.fondu || 0) + dt / .45);
  var x = it.x || 0, z = it.z || 0, ry = it.rotY || 0, y = it.y || 0;
  if (g === 'marche' && prepareChemin(H)) { var L = p.marche(H.dec + (J.t - H.t0)), f = H.fondu; H.x = (L.x + Math.sin(L.cap) * L.dz) * 100; H.z = (L.z + Math.cos(L.cap) * L.dz) * 100; H.y = L.y * 100; H.ry = ((-L.cap / RAD) % 360 + 360) % 360;
    if (f < 1) { var u = f * f * (3 - 2 * f), d = ((H.ry - ry) % 360 + 540) % 360 - 180; H.x = x + (H.x - x) * u; H.z = z + (H.z - z) * u; H.y = y + (H.y - y) * u; H.ry = ry + d * u; } }
  else { p.vie(J.t + H.u * 3.7); H.x = x; H.z = z; H.y = y; H.ry = ry; }
  if (H.fondu < 1) { var q = H.fondu * H.fondu * (3 - 2 * H.fondu), P = p.pos, D = p.pos0; for (var i = 0; i < P.length; i++) P[i] = D[i] + (P[i] - D[i]) * q; }
  H.ox = x; H.oy = y; H.oz = z; H.pret = true; H.sale = true; H.n = (H.n || 0) + 1; }
/* place du moment : un personnage sur place suit ses curseurs ; un marcheur en pause suit sa place de depart */
function place(it, H) { return H.genre === 'marche' ? { x: H.x + (it.x || 0) - H.ox, y: H.y + (it.y || 0) - H.oy, z: H.z + (it.z || 0) - H.oz, ry: H.ry } : { x: it.x || 0, y: it.y || 0, z: it.z || 0, ry: it.rotY || 0 }; }

/* ==================== horloge ==================== */
/* le moteur d'ambiance affiche-t-il ? Deduit de son canevas, jamais d'un delai : une page ralentie reveillerait le moteur classique, qui la ralentirait encore */
function ambVisible() { var c = document.getElementById('ambcv'); return !!c && c.style.display !== 'none'; }
/* appelee par le moteur d'ambiance juste avant son image, ou par la boucle ci-dessous quand il n'affiche pas */
function avance(ms) {
  if (!enScene()) { if (J.on) pause(); return false; } if (!J.on || J.der === ms) return false;
  var dt = J.der ? Math.min(.1, Math.max(0, (ms - J.der) / 1000)) : 0; J.der = ms; J.t += dt || 1e-4; J.n++; var a = performance.now(), A = [];
  SCENE.instances.forEach(function (it) { if (!estHumain(it)) return; var H = etat(it); if (!H || H.mort) return; try { calcule(H, dt); A.push(H); } catch (e) { H.mort = true; console.warn('[animation]', e); } });
  if (A.length !== J.actifs.length) relit(); J.actifs = A; J.ms += (performance.now() - a - J.ms) * .1; return true; }
function relit() { try { window.BPO_ambiance && BPO_ambiance.relit && BPO_ambiance.relit(); } catch (e) {} }
function boucle(ms) { requestAnimationFrame(boucle); if (!enScene()) { if (J.on) pause(); if (barre) barre.style.display = 'none'; return; } peintBarre(); if (document.hidden || window.BPO_RENDU_OUVERT) { J.der = 0; return; }
  if (J.relit) { J.relit = 0; relit(); }
  if (J.on) { if (!ambVisible() && WGL.gActive && avance(ms)) { try { WGL.render(); } catch (e) {} } if (dessin || voirTrace()) peintTraces(); } }
function lecture() { if (J.on) return pause(); J.on = true; try { cleSol(1); BPO_mobile.solPret(); } catch (e) {} J.vu = performance.now(); J.der = 0; relit(); try { drawGizov(); } catch (e) {} peintBarre(1); }
function pause() { J.on = false; J.der = 0; try { if (enScene()) drawGizov(); } catch (e) {} peintBarre(1); }
/* retour a la scene telle qu'elle a ete composee */
function arret() { J.on = false; J.t = 0; J.am = 0; J.der = 0; J.actifs = []; if (window.BPO_rotors) BPO_rotors.depart(); if (window.BPO_roule) BPO_roule.depart(); if (enScene()) SCENE.instances.forEach(function (it) { var H = E.get(it); if (!H) return; H.pret = false; H.t0 = 0; H.fondu = 0; H.genre = null; H.lots = []; H.cl = null; if (it._sgl) it._sglsig = null; }); relit(); try { WGL.render(); drawGizov(); } catch (e) {} peintBarre(1); }

/* aperçu et film (bpo-film.js) : les personnages repartent du debut et ont deja <sec> secondes de marche a la premiere image */
function amorce(sec) { arret(); cleSol(1); J.on = true; J.vu = performance.now(); var m = 1000, i; avance(m); J.t += Math.max(0, sec - .7); for (i = 0; i < 21; i++) avance(m += 1000 / 30); J.der = 0; J.am = J.t /* le film part d'ici : les retards se comptent de sa premiere image */; relit(); peintBarre(1); }
/* ou regarder pour suivre un personnage : le haut du buste, en metres */
function ou(it) { if (window.BPO_roule && BPO_roule.genre(it)) return BPO_roule.ou(it); var H = vivant(it), q = H ? place(it, H) : { x: it.x || 0, y: it.y || 0, z: it.z || 0 }; if (vol(it)) return [q.x / 100, q.y / 100 + .05, q.z / 100]; return [q.x / 100, (q.y + (it.params && it.params.h || (estAnimal(it) ? 58 : 170)) * .8) / 100, q.z / 100]; }

/* ==================== moteur d'ambiance ==================== */
/* cle de geometrie : un personnage anime a la sienne, les autres restent partages */
function cle(it) { if (!engage() || !enScene() || !estHumain(it) || SCENE.instances.indexOf(it) < 0) return ''; var H = etat(it); return H && !H.mort ? '#anim' + H.u + '.' + H.g : ''; }
/* o.lots vient d'etre construit par charge() ; L.hi = coins des triangles, L.dd = 13 flottants par coin */
function prend(it, o, gl) {
  var H = etat(it); if (!H) return; H.lots.forEach(function (l) { l.mort = 1; }); H.lots = []; H.temoin = 0; var nv = H.p.nv, s = H.s, fl = H.fl, p0 = H.p.pos0; o.pied = [];
  o.lots.forEach(function (L) { if (!L.hi || !L.dd) return; var n = L.hi.length, vu = new Int32Array(nv).fill(-1), ix = new Uint32Array(n), src = [], st = [], i, k, d = L.dd;
    for (i = 0; i < n; i++) { var c = H.idx[L.hi[i]], q = i * 13; if (vu[c] < 0) { vu[c] = src.length; src.push(c); for (k = 6; k < 13; k++) st.push(d[q + k]); H.temoin = Math.max(H.temoin, Math.abs(d[q] - fl * s * p0[c * 3]), Math.abs(d[q + 1] - s * p0[c * 3 + 1]), Math.abs(d[q + 2] - s * p0[c * 3 + 2])); } ix[i] = vu[c]; }
    var vao = gl.createVertexArray(), bd = gl.createBuffer(), bs = gl.createBuffer(), bi = gl.createBuffer(), ab = new ArrayBuffer(src.length * 16), at = function (a, m, t, no, pas, off, div) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, m, t, no, pas, off); gl.vertexAttribDivisor(a, div || 0); };
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, bd); gl.bufferData(gl.ARRAY_BUFFER, ab, gl.DYNAMIC_DRAW); at(0, 3, gl.FLOAT, false, 16, 0); at(1, 3, gl.BYTE, true, 16, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, bs); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(st), gl.STATIC_DRAW); at(2, 3, gl.FLOAT, false, 28, 0); at(3, 2, gl.FLOAT, false, 28, 12); at(4, 2, gl.FLOAT, false, 28, 20);
    gl.bindBuffer(gl.ARRAY_BUFFER, o.im); for (k = 0; k < 4; k++) at(5 + k, 4, gl.FLOAT, false, 64, k * 16, 1); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bi); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); gl.bindVertexArray(null);
    var vieux = L.m, l = { gl: gl, b: bd, src: new Uint32Array(src), f: new Float32Array(ab), o: new Int8Array(ab), ab: ab }; vieux.fin(); L.dd = L.hi = null;
    L.m = { vao: vao, n: n, ix: true, fin: function () { l.mort = 1; gl.deleteVertexArray(vao); gl.deleteBuffer(bd); gl.deleteBuffer(bs); gl.deleteBuffer(bi); } }; H.lots.push(l); });
  if (!H.pret) { H.p.fixe(); } H.sale = true; verse(H, gl); }
function envoie(gl) { for (var a = 0; a < J.actifs.length; a++) verse(J.actifs[a], gl); }
function verse(H, gl) { if (!H.sale) return; var P = H.p.pos, N = H.p.nrm, s = H.s, sx = s * H.fl, nx = 127 * H.fl, ok = false;
  for (var q = 0; q < H.lots.length; q++) { var l = H.lots[q]; if (l.gl !== gl || l.mort) continue; ok = true; var S = l.src, F = l.f, O = l.o, n = S.length; for (var i = 0; i < n; i++) { var c = S[i] * 3, k = i * 4, m = i * 16 + 12; F[k] = P[c] * sx; F[k + 1] = P[c + 1] * s; F[k + 2] = P[c + 2] * s; O[m] = N[c] * nx; O[m + 1] = N[c + 1] * 127; O[m + 2] = N[c + 2] * 127; }
    gl.bindBuffer(gl.ARRAY_BUFFER, l.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, l.ab); } if (ok) H.sale = false; }

/* ==================== environnement classique (WGL.renderSceneTex) ==================== */
function classique(it, H, B) {
  var gl = WGL.gl, i; if (!H.cl || H.cl.B !== B) { var fs = scnLocalFaces(it), col = [], colT = [], tb = {}; H.cl = { B: B, l: [] };
    fs.forEach(function (f) { if (f._hi == null) return; var al = f.al == null ? 1 : f.al, im = al >= 1 && f.tex ? getTexImage(f.tex) : null, a = im ? (tb[f.tex] || (tb[f.tex] = [])) : al >= 1 ? col : colT; a.push(H.idx[f._hi * 3], H.idx[f._hi * 3 + 1], H.idx[f._hi * 3 + 2]); });
    var met = function (b, a) { if (b && b.count === a.length) H.cl.l.push({ b: b, src: new Uint32Array(a), p: new Float32Array(a.length * 3), n: new Float32Array(a.length * 3) }); }; met(B.col, col); met(B.colT, colT); i = 0; for (var k in tb) met(B.tex[i++], tb[k]); }
  if (H.cl.n === H.n) return; H.cl.n = H.n; // meme pose : rien a renvoyer
  var P = H.p.pos, N = H.p.nrm, s = H.s, fl = H.fl; H.cl.l.forEach(function (l) { var S = l.src, a = l.p, b = l.n; for (var i = 0; i < S.length; i++) { var c = S[i] * 3, q = i * 3; a[q] = P[c] * s * fl; a[q + 1] = P[c + 1] * s; a[q + 2] = P[c + 2] * s; b[q] = N[c] * fl; b[q + 1] = N[c + 1]; b[q + 2] = N[c + 2]; }
    gl.bindBuffer(gl.ARRAY_BUFFER, l.b.pos); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a); gl.bindBuffer(gl.ARRAY_BUFFER, l.b.nrm); gl.bufferSubData(gl.ARRAY_BUFFER, 0, b); }); }

/* ==================== branchement ==================== */
function vivant(it) { if (!engage()) return null; var H = E.get(it); return H && H.pret && !H.mort && genre(it) !== 'fige' ? H : null; }
function branche() {
  if (branche.fait || typeof window.scnModel !== 'function' || typeof window.buildSceneUI !== 'function' || !document.getElementById('gizov')) return; branche.fait = 1;
  var m0 = window.scnModel; window.scnModel = function (it) { var H = vivant(it); if (!H || H.genre !== 'marche') return m0(it); var q = place(it, H); return m0({ x: q.x, y: q.y, z: q.z, rotX: it.rotX, rotY: q.ry, rotZ: it.rotZ }); };
  /* faces locales : toujours la pose du paquet, chaque triangle porte son rang */
  var l0 = window.scnLocalFaces; window.scnLocalFaces = function (it) { var av = brut, f; brut = true; try { f = l0.apply(this, arguments); } finally { brut = av; } if (engage() && estHumain(it) && f) { var H = etat(it); if (H && f.length * 3 === H.idx.length) for (var i = 0; i < f.length; i++) f[i]._hi = i; } return f; };
  /* rendu photo et exports : la place et la pose du moment */
  var i0 = window.instanceFaces; window.instanceFaces = function (it, prof) { var H = brut ? null : vivant(it); if (!H) return i0.apply(this, arguments); var q = place(it, H), f = i0.call(this, Object.assign({}, it, { x: q.x, y: q.y, z: q.z, rotY: q.ry }), prof); return f && f.length * 3 === H.idx.length ? repose(f, it, H, q) : f; };
  /* emprise au sol : celle de l'objet pose, pas du marcheur */
  var e0 = window.scnFootprint; if (typeof e0 === 'function') window.scnFootprint = function () { var av = brut; brut = true; try { return e0.apply(this, arguments); } finally { brut = av; } };
  var s0 = window.scnInstSplitGL; window.scnInstSplitGL = function (it) { var B = s0.apply(this, arguments); if (B && !ambVisible()) { var H = vivant(it); if (H) try { classique(it, H, B); } catch (e) { H.mort = true; console.warn('[animation]', e); } } return B; };
  var u0 = window.buildSceneUI; window.buildSceneUI = function () { var r = u0.apply(this, arguments); try { panneau(); } catch (e) { console.warn('[animation] panneau', e); } return r; };
  var g0 = window.drawGizov; window.drawGizov = function () { var it = choisi(); if (dessin || (engage() && it && (estHumain(it) && genre(it) === 'marche' || roule(it) && BPO_roule.actif(it)))) { var gz = document.getElementById('gizov'), W = vp.clientWidth, h = vp.clientHeight; if (gz.width !== W || gz.height !== h) { gz.width = W; gz.height = h; } SCN_GIZ = null; SCN_GIZS = []; SCN_LIGHT_HITS = []; peintTraces(); return; } var r = g0.apply(this, arguments); if (enScene()) peintTraces(true); return r; };
  souris(); requestAnimationFrame(boucle); }
function repose(f, it, H, o) { var R = _rot3((it.rotX || 0) * RAD, o.ry * RAD, (it.rotZ || 0) * RAD), x = o.x / 100, y = o.y / 100, z = o.z / 100, P = H.p.pos, N = H.p.nrm, s = H.s, fl = H.fl;
  for (var i = 0; i < f.length; i++) { var v = [], n = []; for (var k = 0; k < 3; k++) { var c = H.idx[i * 3 + k] * 3, a = P[c] * s * fl, b = P[c + 1] * s, d = P[c + 2] * s, e = N[c] * fl, g = N[c + 1], h = N[c + 2]; v.push([R[0] * a + R[1] * b + R[2] * d + x, R[3] * a + R[4] * b + R[5] * d + y, R[6] * a + R[7] * b + R[8] * d + z]); n.push([R[0] * e + R[1] * g + R[2] * h, R[3] * e + R[4] * g + R[5] * h, R[6] * e + R[7] * g + R[8] * h]); }
    f[i].verts = v; f[i].vn = n; f[i].n = n[0]; if (f[i]._svn) delete f[i]._svn; } return f; }
function choisi() { return enScene() && SCENE.sel >= 0 ? SCENE.instances[SCENE.sel] : null; }

/* ==================== trace au sol ==================== */
/* un vehicule qui suit un trajet (bpo-roule.js) : meme trace a l'ecran, meme outil de dessin */
function roule(it) { return !!(it && window.BPO_roule && BPO_roule.genre(it)); }
function voirTrace() { var it = choisi(); return roule(it) || vol(it) && genre(it) === 'marche' || !!(it && estHumain(it) && it.anim && it.anim.trace && it.anim.trace.length > 1); }
function pointe(e) { var r = document.getElementById('gizov').getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
/* point du sol sous le pointeur : [x, z, y]. Pour un personnage qui suit le sol, le vrai relief, l'eau traversee ; sinon le plan de ses pieds */
function suit(d) { return !d.o && !(d.it.anim && d.it.anim.plat && !vol(d.it)) && !!(window.BPO_mobile && BPO_mobile.solVise) && !(window.BPO_roule && BPO_roule.horsSol(d.it)); }
function rayon(v, m) { var f = [v.tgt[0] - v.eye[0], v.tgt[1] - v.eye[1], v.tgt[2] - v.eye[2]], l = Math.hypot(f[0], f[1], f[2]) || 1; f = [f[0] / l, f[1] / l, f[2] / l]; var h = Math.hypot(f[0], f[2]) || 1, r = [-f[2] / h, 0, f[0] / h], u = [-r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1]], t = Math.tan(v.fov / 2), a = (m.x / v.W * 2 - 1) * t * v.as, b = (1 - m.y / v.H * 2) * t; return [f[0] + r[0] * a + u[0] * b, f[1] + u[1] * b, f[2] + r[2] * a + u[2] * b]; }
function sol(e, it) { var m = pointe(e); if (dessin && suit(dessin)) { var w = wglVP(), q = null; try { q = BPO_mobile.solVise(w.eye, rayon(w, m)); } catch (x) {} return q && Math.hypot(q[0], q[2]) < 2000 ? [q[0], q[2], q[1]] : null; } var g = wglGroundH(wglVP(), m.x, m.y, (it.y || 0) / 100); return g && Math.hypot(g[0], g[1]) < 400 ? g : null; }
function trait(g, v, pts, y, col, ferme, lt) { var pr = pts.map(function (p) { return wglProjPt(v, [p[0], p[2] == null ? y : p[2] + .02, p[1]]); }), l = false; g.beginPath(); (ferme ? pr.concat([pr[0]]) : pr).forEach(function (s) { if (!s) { l = false; return; } l ? g.lineTo(s.x, s.y) : g.moveTo(s.x, s.y); l = true; }); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = lt + 2; g.stroke(); g.strokeStyle = col; g.lineWidth = lt; g.stroke(); return pr; }
/* d'un point a l'autre, le trait descend et monte avec le sol */
function pose3(a, b) { if (a[2] == null || b[2] == null) return [b]; var n = Math.min(80, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .4)), o = [], y = a[2]; for (var i = 1; i < n; i++) { var x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n; y = BPO_mobile.pied(x, z, y); o.push([x, z, y]); } o.push(b); return o; }
/* trace d'un personnage a l'arret ou en marche : meme sol que ses pieds */
var trVu = { k: '' };
function trace3(it) { var a = it.anim || {}, k = [rond(it), it.x, it.y, it.z, a.boucle, a.plat, cleSol(), JSON.stringify(a.trace)].join(); if (trVu.k === k) return trVu.P; var X = (it.x || 0) / 100, Z = (it.z || 0) / 100, C = chemin(it), s = C && solDe(it), y = (it.y || 0) / 100, P = null;
  if (C) { P = C.filter(function (_, i) { return i % 6 === 0; }).map(function (p) { return [p[0], p[1]]; }); if (s) { var m = 1e9, k0 = 0; P.forEach(function (p, i) { var d = Math.hypot(p[0] - X, p[1] - Z); if (d < m) { m = d; k0 = i; } }); for (var i = 0; i < P.length; i++) { var p = P[(k0 + i) % P.length]; p[2] = y = s(p[0], p[1], y); } } } trVu = { k: k, P: P }; return P; }
function peintTraces(garde) {
  var gz = document.getElementById('gizov'), g = gz.getContext('2d'); if (!garde) g.clearRect(0, 0, gz.width, gz.height); if (!WGL.gActive) return; var v = wglVP(), it = dessin ? dessin.it : choisi(); if (!it || !estHumain(it) && !dessin && !roule(it)) return; var y = (it.y || 0) / 100 + .01; g.save();
  if (dessin) { var P = dessin.pts.concat(dessin.vol ? [dessin.vol] : []), L = P.slice(0, 1), s; for (var j = 1; j < P.length; j++) L = L.concat(P[j].l && P[j].de === P[j - 1] ? P[j].l : (P[j].de = P[j - 1], P[j].l = pose3(P[j - 1], P[j]))); trait(g, v, L, y, '#ff8a3d', false, 3); s = P.map(function (p) { return wglProjPt(v, [p[0], p[2] == null ? y : p[2] + .02, p[1]]); }); s.slice(0, dessin.pts.length).forEach(function (q, i) { if (!q) return; g.beginPath(); g.arc(q.x, q.y, i ? 5 : 7, 0, 7); g.fillStyle = i ? '#ff8a3d' : '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = i ? '#fff' : '#ff8a3d'; g.stroke(); });
    if (dessin.vol && dessin.pts.length) { var a = dessin.pts[dessin.pts.length - 1], d = Math.hypot(dessin.vol[0] - a[0], dessin.vol[1] - a[1]), q = s[s.length - 1]; if (q && d > .1) { g.font = '600 12px system-ui'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.7)'; g.fillStyle = '#fff'; var tx = nombre(d, 2) + ' m'; g.strokeText(tx, q.x + 12, q.y - 10); g.fillText(tx, q.x + 12, q.y - 10); } } }
  else if (voirTrace()) { var R = roule(it), C = R ? BPO_roule.trace(it) : trace3(it); if (C) trait(g, v, C, y, 'rgba(255,138,61,.85)', !R || C.ferme, 2); }
  g.restore(); }
/* le trace et les reglages suivent l'enregistrement automatique et l'annulation de l'application */
function note() { try { undoSchedule(); } catch (e) {} try { bpoAutoSaveSoon(); } catch (e) {} }
/* fin d'un trace commence ; telephone : la feuille ouverte cacherait la vue */
function degage() { if (dessin) finit(false); if (tel()) { var tx = document.getElementById('telX'); if (tx && document.documentElement.classList.contains('f')) tx.click(); } }
/* fini(d) : un autre module prend le trace termine (d.pts en metres, d.ferme) ; sinon l'objet marche dessus */
function dessine(it, fini) { var d = { it: it, fini: fini, pts: [[(it.x || 0) / 100, (it.z || 0) / 100]], vol: null, down: null }, p = d.pts[0], pose = function () { try { cleSol(1); p[2] = BPO_mobile.pied(p[0], p[1], (it.y || 0) / 100); } catch (e) {} };
  if (suit(d)) { pose(); BPO_mobile.solPret().then(function () { if (dessin === d) { pose(); d.pts.concat(d.vol || []).forEach(function (q) { q.l = null; }); drawGizov(); } }); } commence(d); }
/* trace pour un autre module : o = { fin(points en metres ou null, boucle), texte, clic(m) }. Avec clic, un seul appui : il rend true quand il l'a pris. */
function trace(o) { commence({ it: { x: 0, y: 0, z: 0 }, o: o, pts: [], vol: null, down: null }); }
function commence(d) { if (J.on) pause(); arret(); degage(); dessin = d; document.getElementById('gizov').style.cursor = 'crosshair'; drawGizov(); buildSceneUI(); peintBarre(1); }
function finit(garde) { var d = dessin; if (!d) return; dessin = null; document.getElementById('gizov').style.cursor = 'default';
  if (d.o) { peintBarre(1); d.o.fin(garde && d.pts.length > 1 ? d.pts : null, !!d.ferme); return; }
  if (d.fini && garde && d.pts.length > 1 && SCENE.instances.indexOf(d.it) >= 0) d.fini(d);
  else if (garde && d.pts.length > 1 && SCENE.instances.indexOf(d.it) >= 0) { var it = d.it, x = it.x || 0, z = it.z || 0; it.anim = Object.assign({}, it.anim, { type: 'marche', trace: d.pts.map(function (p) { return [Math.round(p[0] * 100 - x), Math.round(p[1] * 100 - z)]; }) }); if (!vol(it) && d.pts[0][2] != null && !porte(it, (it.y || 0) / 100, d.pts[0][2])) it.y = Math.round(d.pts[0][2] * 100);      /* pose sur le sol : a l'arret aussi */
    if (d.ferme) it.anim.boucle = 1; else delete it.anim.boucle; note(); buildSceneUI(); if (!J.on) lecture(); }
  else { buildSceneUI(); drawGizov(); } peintBarre(1); }
function appuie(x, y, seuil) { dessin.down = { x: x, y: y, ox: x, oy: y, s: seuil, tire: false }; }
function glisse(x, y) { var d = dessin.down; if (Math.hypot(x - d.ox, y - d.oy) > d.s) d.tire = true; if (!d.tire) return; var c = WGL.cam; c.th -= (x - d.x) * .01; c.ph = Math.max(.15, Math.min(2.9, c.ph - (y - d.y) * .01)); d.x = x; d.y = y; dessin.vol = null; scnRenderRAF(); }
function relache(x, y) { var d = dessin.down; dessin.down = null; if (d.tire) return; if (dessin.o && dessin.o.clic) { if (dessin.o.clic(pointe({ clientX: x, clientY: y }))) finit(true); return; } var e = { clientX: x, clientY: y }, p = sol(e, dessin.it), P = dessin.pts; if (!p) return; var a = P[P.length - 1];
  if (P.length > 2) { var m = pointe(e), s = wglProjPt(wglVP(), [P[0][0], P[0][2] == null ? (dessin.it.y || 0) / 100 : P[0][2], P[0][1]]); if (s && Math.hypot(s.x - m.x, s.y - m.y) < (d.s > 5 ? 24 : 14)) { dessin.ferme = true; finit(true); return; } }
  if (a && Math.hypot(p[0] - a[0], p[1] - a[1]) < .12) { if (P.length > 1) finit(true); return; } P.push(p); dessin.vol = null; drawGizov(); peintBarre(1); }
function souris() {
  var gz = document.getElementById('gizov'), stop = function (e) { e.preventDefault(); e.stopImmediatePropagation(); };
  gz.addEventListener('mousedown', function (e) { if (!enScene() || !WGL.gActive || (e.button || 0) !== 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (dessin) { appuie(e.clientX, e.clientY, 5); stop(e); return; }
    /* un marcheur se choisit la ou on le voit, pas a son point de depart */
    if (!engage()) return; var m = pointe(e), v = wglVP(), b = 1e9, k = -1; SCENE.instances.forEach(function (it, i) { var H = vivant(it); if (!H || H.genre !== 'marche') return; var y = place(it, H).y / 100, a = wglProjPt(v, [H.x / 100, y, H.z / 100]), h = wglProjPt(v, [H.x / 100, y + H.p.haut * H.s, H.z / 100]); if (!a || !h) return; var d = Math.max(Math.abs(m.x - (a.x + h.x) / 2) - Math.abs(a.y - h.y) * (vol(SCENE.instances[i]) ? .8 : .16), h.y - m.y, m.y - a.y); if (d < 6 && a.z !== 0 && d < b) { b = d; k = i; } });
    if (k >= 0) { scnSelSingle(k); buildSceneUI(); drawGizov(); stop(e); } }, true);
  window.addEventListener('mousemove', function (e) { if (!dessin) return; if (dessin.down) { glisse(e.clientX, e.clientY); return; }
    if (e.target !== gz) { dessin.vol = null; return; } dessin.vol = dessin.o && dessin.o.clic ? null : sol(e, dessin.it); drawGizov(); }, true);
  window.addEventListener('mouseup', function (e) { if (!dessin || !dessin.down) return; stop(e); relache(e.clientX, e.clientY); }, true);
  /* au doigt : bpo-mobile.js choisirait l'objet touche ; pendant le trace, un appui pose un point. A deux doigts, la vue reste a lui. */
  var doigt = function (e) { if (!dessin) return; var T = e.touches; if (e.type === 'touchstart') { if (e.target !== gz) return; if (T.length !== 1) { dessin.down = null; return; } appuie(T[0].clientX, T[0].clientY, 9); stop(e); return; }
    if (!dessin.down) return; stop(e); if (e.type === 'touchmove') glisse(T[0].clientX, T[0].clientY); else if (e.type === 'touchend') relache(dessin.down.x, dessin.down.y); else dessin.down = null; };
  ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function (n) { window.addEventListener(n, doigt, { capture: true, passive: false }); });
  gz.addEventListener('dblclick', function (e) { if (dessin) stop(e); }, true);
  window.addEventListener('keydown', function (e) { if (!dessin) return; if (e.key === 'Enter') { stop(e); finit(true); } else if (e.key === 'Escape') { stop(e); finit(false); } else if (e.key === 'Backspace' || e.key === 'Delete') { stop(e); if (dessin.pts.length > (dessin.o ? 0 : 1)) { dessin.pts.pop(); drawGizov(); peintBarre(1); } } }, true); }

/* ==================== interface ==================== */
function langue() { try { return LANG; } catch (e) { return 'fr'; } }
/* la barre change en pleine lecture : elle se traduit elle-meme, la traduction de la page passerait plusieurs images plus tard */
function dit(t) { try { return T(t); } catch (e) { return t; } }
function nombre(v, n) { var t = v.toFixed(n); return /^(en|zh|ja|hi|ar)$/.test(langue()) ? t : t.replace('.', ','); }
var BT = 'height:34px;padding:0 13px;border-radius:7px;border:1px solid #3a4150;background:#242a33;color:#e8e9ec;font:600 13px system-ui;cursor:pointer;white-space:nowrap;';
/* la barre. Sur telephone (html.tel), deux boutons ronds en bas a droite, alignes sur « Recentrer » ; pendant la lecture ils s'effacent apres
   3 s, comme les commandes d'une video, et reviennent des qu'on touche la vue ; pendant le trace, une bande d'une rangee */
var CSS = '#bpo-hanim{position:absolute;bottom:100px;left:50%;transform:translateX(-50%);z-index:8;display:none;width:max-content;max-width:calc(100% - 20px);flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;background:rgba(26,29,35,.9);border:1px solid #343a45;border-radius:10px;padding:7px 9px;color:#e8e9ec;font:600 12px system-ui;-webkit-user-select:none;user-select:none}' +
  '#bpo-hanim svg{width:14px;height:14px;fill:currentColor;flex:none}#bpo-hanim button{display:inline-flex;align-items:center;gap:7px}' +
  'html.tel #bpo-hanim{left:auto;right:calc(8px + var(--sd,env(safe-area-inset-right,0px)));transform:none;flex-wrap:nowrap;transition:opacity .3s}html.tel #bpo-hanim.cache{opacity:0;pointer-events:none}html.marche #bpo-hanim:not(.prise){display:none!important}html.marche #bpo-hanim.prise{z-index:60}' +
  '#bpo-hanim span{min-width:0}#bpo-hanim.prise span{font-variant-numeric:tabular-nums}#bpo-hanim.rec span::before{content:"";display:inline-block;width:10px;height:10px;border-radius:5px;background:#ff4d4d;margin-inline-end:8px}' +
  'html.tel #bpo-hanim:not(.trace){direction:ltr;background:none;border:0;padding:0}html.tel #bpo-hanim.trace{border-radius:27px;padding:4px;padding-inline-start:16px;box-sizing:border-box;line-height:1.3}html.tel #bpo-hanim.trace span{min-width:0}' +
  'html.tel #bpo-hanim .vp-btn{position:static;flex:none;width:44px;height:44px;padding:0;border-radius:22px;justify-content:center;touch-action:manipulation}html.tel #bpo-hanim .vp-btn svg{width:20px;height:20px}html.tel #bpo-hanim .fort{color:var(--am)}' +
  '#amb-pers{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:6px 0 8px}#bpo-amb>#amb-pers{margin-bottom:2px}#amb-pers button{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 10px;border-radius:6px;border:1px solid #3a4150;background:#242a33;color:#e8e9ec;font:600 11px system-ui;cursor:pointer;white-space:nowrap}#amb-pers button.fort{background:#ff8a3d;border-color:#ff8a3d;color:#1a1d23}#amb-pers button:disabled{opacity:.45;cursor:default}#amb-pers svg{width:13px;height:13px;fill:currentColor;flex:none}#amb-pers span{flex:1 0 100%;font-weight:600;opacity:.8}html:not(.tel) #bpo-amb{min-width:min-content}#bpo-amb #amb-on{white-space:nowrap}';
var ICO = { lire: '<path d="M7 4.500v15l12.500-7.500z"/>', pause: '<path d="M6.500 5h4v14h-4zM13.500 5h4v14h-4z"/>', retour: '<path d="M5 5h2.600v14H5zM19.500 5v14L9 12z"/>', oui: '<path d="M9.600 18.600 3.700 12.700l2-2 3.900 3.900 8.700-8.700 2 2z"/>', non: '<path d="M6.700 4.700 12 10l5.300-5.300 2 2L14 12l5.300 5.300-2 2L12 14l-5.300 5.300-2-2L10 12 4.700 6.700z"/>' };
function tel() { return document.documentElement.classList.contains('tel'); }
/* (28/12/2026, AL) sur ordinateur, « Animer », « Revenir au depart » et le compte sont dans la palette de l'heure (#bpo-amb), sous l'heure, palette
   repliee comprise ; en environnement « Classique » ils passent sous son titre. La barre du bas ne sert plus qu'a un trace ou a une promenade, et
   quand la palette n'est pas la. Le telephone garde ses deux boutons ronds. */
var rang = null;
function palette() { if (tel()) return null; var a = document.getElementById('bpo-amb'); return a && a.style.display !== 'none' && a.querySelector('#amb-r') && !/\bck-(seule|mep)\b/.test(document.documentElement.className) ? a : null; } /* « Vue seule » cache la palette : la barre revient */
function peintRang(a, H, W, V, R) {
  var B = bulles(V + R); if (!a || !(H + V + R + artifices())) { if (rang) { rang.remove(); peintRang.k = ''; } return; }
  if (!rang) { rang = document.createElement('div'); rang.id = 'amb-pers'; }
  var r = a.querySelector('#amb-r'), p = a.querySelector('#amb-p'), dans = r.style.display !== 'none' && !r.hidden, large = a.querySelector('#amb-h').getAttribute('aria-expanded') !== 'false', gele = !!(dessin || prise);
  if (dans ? rang.parentNode !== r : rang.parentNode !== a) { if (dans) r.insertBefore(rang, p); else a.appendChild(rang); }
  var k = [H, W, animaux(), V, R, artifices(), J.on, engage(), gele, large, langue()].join(); if (k === peintRang.k) { var c9 = rang.querySelector('span'), x9 = artifices() ? compte(H, W, V, R) : ''; if (c9 && x9 && c9.textContent !== x9) c9.textContent = x9; return; } peintRang.k = k; var foyer = rang.contains(document.activeElement) ? [].indexOf.call(rang.children, document.activeElement) : -1; rang.textContent = '';
  var b = function (t, ti, f, fort, ic, court) { var x = document.createElement('button'); x.type = 'button'; x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICO[ic] + '</svg>'; if (court) x.setAttribute('aria-label', dit(t)); else x.appendChild(document.createTextNode(dit(t))); if (fort) x.className = 'fort'; x.title = dit(court ? t : ti); x.disabled = gele; x.onclick = f; rang.appendChild(x); };
  b(J.on ? 'Pause' : 'Animer', J.on ? B[0] : B[1], lecture, !J.on, J.on ? 'pause' : 'lire'); if (engage()) b('Revenir au départ', B[2], arret, 0, 'retour', !large);
  var s = document.createElement('span'); s.textContent = compte(H, W, V, R); rang.appendChild(s); if (foyer >= 0) (rang.querySelectorAll('button')[foyer] || rang.querySelector('button')).focus(); }
/* rotors d'helicoptere (bpo-rotors.js) : meme horloge, memes boutons */
function animaux() { var n = 0, m = 0; SCENE.instances.forEach(function (i) { if (estAnimal(i)) { var g = genre(i); if (g !== 'fige') n++; if (g === 'marche') m++; } }); return [n, m]; }
function helices() { return window.BPO_rotors ? BPO_rotors.nombre() : 0; }
function roulants() { return window.BPO_roule ? BPO_roule.nombre() : 0; }
/* feux d'artifice a retardement (bpo-feu.js) : ils partent avec « Animer » */
function artifices() { var F = window.BPO_feu; return F && F.programme ? SCENE.instances.filter(F.programme).length : 0; }
function rebours() { var F = window.BPO_feu, m = 1e9, n = artifices(); if (!n) return ''; if (engage()) SCENE.instances.forEach(function (i) { if (F.programme(i)) { var d = (+i.params.retard || 0) - (J.t - (J.am || 0)); if (d > 0) m = Math.min(m, d); } }); return m < 1e9 ? dit('Feu d’artifice dans') + ' ' + Math.ceil(m) + ' s' : dit(n > 1 ? n + ' feux d’artifice' : '1 feu d’artifice'); }
function compte(H, W, V, R) { var N = animaux(), M = N[1], Y = window.BPO_rotors && BPO_rotors.avions ? BPO_rotors.avions() : 0, K = V - Y; H -= N[0]; W -= M; return [N[0] ? N[0] + ' ' + dit(N[0] > 1 ? 'animaux' : 'animal') : '', H || !V && !R && !N[0] && !artifices() ? dit(H + (H > 1 ? ' personnages' : ' personnage') + (W ? ', ' + W + (W > 1 ? ' marchent' : ' marche') : '')) : '', K > 0 ? dit(K + (K > 1 ? ' hélicoptères' : ' hélicoptère')) : '', Y ? Y + ' ' + dit(Y > 1 ? 'hydravions' : 'hydravion') : '', R ? dit(R + (R > 1 ? ' véhicules en route' : ' véhicule en route')) : '', rebours()].filter(Boolean).join(' · '); }
function bulles(V) { return V || animaux()[0] || artifices() ? ['Arrêter l\'animation', 'Animer la scène', 'Revenir à la scène de départ'] : ['Arrêter les personnages sur place', 'Animer les personnages de la scène', 'Remettre chaque personnage à sa place et dans sa pose']; }
function peintBarre(force) {
  if (!barre) { var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); barre = document.createElement('div'); barre.id = 'bpo-hanim'; document.getElementById('vp').appendChild(barre); ['pointerdown', 'mousedown', 'wheel', 'click', 'dblclick', 'touchstart'].forEach(function (n) { barre.addEventListener(n, function (e) { e.stopPropagation(); }); }); window.addEventListener('pointerdown', function () { J.vu = performance.now(); }, true); }
  var H = 0, W = 0, V = helices(), R = roulants(), B = bulles(V + R); SCENE.instances.forEach(function (i) { if (estHumain(i)) { var g = genre(i); if (g !== 'fige') H++; if (g === 'marche') W++; } });
  var t9 = tel(), k = [H, W, animaux(), V, R, artifices(), !t9 && artifices() ? rebours() : '', J.on, engage(), !!dessin, !!dessin && dessin.pts.length > 1, langue(), t9, prise ? prise.id : 0].join(), pal, tc = performance.now(), ca = t9 && J.on && !dessin && !prise && tc - (J.vu || 0) > 3000; pal = palette(); peintRang(WGL.gActive ? pal : null, H, W, V, R); barre.style.display = (H + V + R + artifices() && !pal || dessin || prise) && WGL.gActive ? 'flex' : 'none'; if (prise && prise.sp && k === peintBarre.k) { var tp = prise.dit(t9); if (prise.sp.textContent !== tp) prise.sp.textContent = tp; } if (barre.classList.contains('cache') !== ca) barre.classList.toggle('cache', ca);
  if (barre.style.display === 'flex' && (force || k !== peintBarre.k || tc - (peintBarre.t || 0) > 400)) { peintBarre.t = tc; setTimeout(cale, 0); } if (!force && k === peintBarre.k) return; peintBarre.k = k; barre.textContent = ''; barre.classList.toggle('trace', !!(dessin || prise)); barre.classList.toggle('prise', !!prise); barre.classList.toggle('rec', !!(prise && prise.rouge));
  var b = function (t, ti, f, fort, ic) { var x = document.createElement('button'); x.type = 'button'; if (ic && (t9 || ic !== 'oui' && ic !== 'non' && ic !== 'retour')) x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICO[ic] + '</svg>'; if (t9) { x.className = 'vp-btn' + (fort ? ' fort' : ''); x.setAttribute('aria-label', dit(t)); } else { x.appendChild(document.createTextNode(dit(t))); x.style.cssText = BT + (fort ? 'background:#ff8a3d;border-color:#ff8a3d;color:#1a1d23;' : ''); } if (ti) x.title = dit(ti); x.onclick = f; barre.appendChild(x); return x; }, s = function (t) { var x = document.createElement('span'); x.textContent = dit(t); if (!t9) x.style.cssText = 'padding:0 4px;'; barre.appendChild(x); return x; };
  var fin = function () { finit(true); }, non = function () { finit(false); };
  if (prise) { prise.sp = s(prise.dit(t9)); prise.boutons.forEach(function (q) { b.apply(null, q); }); return; }
  if (dessin) { s(dessin.o && dessin.o.texte ? dessin.o.texte : dessin.pts.length < 2 ? 'Cliquez au sol pour tracer le chemin' : 'Cliquez la suite, ou le point de départ pour fermer la boucle'); if (t9) b('Annuler', '', non, 0, 'non'); if (dessin.pts.length > 1) b('Terminer', '', fin, 1, 'oui'); if (!t9) b('Annuler', '', non); return; }
  var lit = [J.on ? 'Pause' : 'Animer', J.on ? B[0] : B[1], lecture, !J.on, J.on ? 'pause' : 'lire'], re = ['Revenir au départ', B[2], arret, 0, 'retour'];
  if (t9) { if (engage()) b.apply(null, re); b.apply(null, lit); return; }
  b.apply(null, lit); if (engage()) b.apply(null, re); s(compte(H, W, V, R)); }
/* le bas de la vue change selon l'interface (classique, Cockpit, telephone, barre de demande ouverte, credits) : la barre part de 100 px et monte
   au-dessus de ce qu'elle couvrirait, avec le systeme de l'application (bpoCreditsLeve) ; la cote de la vue, elle, evite la barre */
var BAS = ['northRose', 'floorBar', 'annotBar', 'bpoCredits', 'bpoWalkBtn', 'recenter', '.sig', 'ckDit', 'telJoy', 'telCote', 'telAide'];
function cale() { try { if (BPO_DIMS_OBST.indexOf('bpo-hanim') < 0) BPO_DIMS_OBST.push('bpo-hanim'); var a = function (r) { return [r.left, r.top, r.right, r.bottom].map(Math.round).join(); }, V = document.getElementById('vp').getBoundingClientRect(), O = bpoCreditsObstacles(BAS), k = [a(V), barre.offsetWidth, barre.offsetHeight].concat(O.map(a)).join('|');
  if (tel()) { var mt = document.getElementById('telMont'), mc = document.getElementById('telCote'); k += '|t' + (document.documentElement.classList.contains('marche') && mt && mc ? mt.style.visibility + a(mc.getBoundingClientRect()) : ''); } if (k === cale.k) return; cale.k = k; if (tel()) return caleTel(V); barre.style.maxWidth = ''; barre.style.bottom = '100px'; bpoCreditsLeve(barre, V, O, 8); } catch (e) {} }
/* telephone : meme ligne que « Recentrer », sans toucher aux boutons ronds de gauche */
function caleTel(V) { var R = ['recenter', 'bpoWalkBtn'].map(function (i) { var e = document.getElementById(i); return e && e.offsetWidth ? e.getBoundingClientRect() : null; }), bas = R[0] ? V.bottom - R[0].bottom : 34, g = 0; if (dessin || prise) bas -= 5; if (document.documentElement.classList.contains('marche')) return caleMarche(V); barre.style.top = barre.style.right = ''; barre.style.bottom = Math.round(bas) + 'px'; barre.style.maxWidth = '';
  R.forEach(function (r) { if (r && r.bottom > V.bottom - bas - 58 && r.left < V.left + V.width / 2) g = Math.max(g, r.right - V.left); }); barre.style.maxWidth = Math.round(V.width - g - 16) + 'px'; }
/* marche au doigt : le bas de la vue est au joystick, la barre se met en haut, sous ce qui s'y trouve deja */
function caleMarche(V) { var r = function (i) { var e = document.getElementById(i), s = e && e.offsetWidth ? getComputedStyle(e) : null; return s && s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > .05 ? e.getBoundingClientRect() : null; }, h = barre.offsetHeight, g = V.right - 16 - barre.offsetWidth, y = 8, x = V.right;
  ['undoBtn', 'redoBtn', 'viewOverlay', 'bpo-amb', 'telAide'].map(r).forEach(function (q) { if (q && q.top - V.top < 120 && q.right > g) y = Math.max(y, q.bottom - V.top + 8); });
  /* vue basse (telephone couche) : elle toucherait « À pied / Libre », elle passe a leur gauche */
  ['telPied', 'telLibre', 'telMont', 'telStop'].map(r).forEach(function (q) { if (q && V.top + y + h > q.top - 4 && q.bottom > V.top + y) x = Math.min(x, q.left - 8); });
  barre.style.right = x < V.right ? Math.round(V.right - x) + 'px' : ''; barre.style.bottom = 'auto'; barre.style.top = Math.round(y) + 'px'; barre.style.maxWidth = Math.round(V.width - 16) + 'px'; }
/* carte du personnage choisi, dans la liste de la scene */
function panneau() {
  var it = choisi(), ls = document.getElementById('scnList'); if (!estHumain(it) || !ls) return; var d = document.getElementById('scnChoisi'); if (!d) return; var a = it.anim || {}, g = a.type || 'vie', B = document.createElement('div'); B.id = 'hanimUI'; B.style.cssText = 'margin-top:7px;padding-top:7px;border-top:1px solid var(--ln);display:grid;gap:6px;';
  var pose = function (o) { it.anim = Object.assign({}, it.anim, o); var H = E.get(it); if (H) H.mort = false; note(); relit(); buildSceneUI(); drawGizov(); peintBarre(1); };
  var L = document.createElement('label'); L.style.cssText = 'display:flex;align-items:center;gap:8px;font-size:11px;font-weight:600;'; L.appendChild(document.createTextNode('Animation')); var S = document.createElement('select'); S.style.cssText = 'flex:1;height:28px;font:600 12px system-ui;border-radius:6px;border:1px solid var(--ln);background:var(--p2);color:var(--tx);padding:0 6px;';
  [['vie', vol(it) ? 'Tourne en rond' : 'Vivant, sur place'], ['marche', vol(it) ? 'Vole sur un tracé' : estAnimal(it) ? 'En route sur un tracé' : 'Marche sur un tracé'], ['fige', 'Immobile']].forEach(function (o) { var x = document.createElement('option'); x.value = o[0]; x.textContent = o[1]; S.appendChild(x); }); S.value = g; S.onchange = function () { if (S.value === 'marche' && !(a.trace && a.trace.length > 1)) { dessine(it); return; } pose({ type: S.value }); }; L.appendChild(S); B.appendChild(L);
  var bt = function (t, f, c) { var x = document.createElement('button'); x.type = 'button'; x.className = 'tex-none'; x.textContent = t; x.style.cssText = 'width:100%;font-size:11px;padding:6px;' + (c || ''); x.onclick = f; B.appendChild(x); };
  if (dessin && dessin.it === it) { var n = document.createElement('div'); n.style.cssText = 'font-size:11px;color:var(--dm);line-height:1.45;'; n.textContent = tel() ? 'Cliquez au sol pour tracer le chemin' : 'Cliquez les points au sol dans la vue. Entrée termine, Échap annule, Retour arrière efface le dernier point.'; B.appendChild(n); }
  else { bt(a.trace && a.trace.length > 1 ? 'Redessiner le tracé' : 'Dessiner le tracé au sol', function () { dessine(it); });
    if (vol(it)) BPO_anvifs.carte(it, B, function (geo) { note(); if (geo) { try { DIRTY = true; build(); } catch (e) {} relit(); } try { scnRenderRAF(); } catch (e) {} drawGizov(); });
    if (g === 'marche' && a.trace && a.trace.length > 1 || vol(it) && g !== 'fige') {
      if (a.trace && a.trace.length > 2 && g === 'marche') { var c = document.createElement('label'); c.style.cssText = 'display:flex;align-items:center;gap:8px;font-size:11px;min-height:24px;'; var k = document.createElement('input'); k.type = 'checkbox'; k.checked = !!a.boucle; k.onchange = function () { pose({ boucle: k.checked ? 1 : 0 }); }; c.appendChild(k); c.appendChild(document.createTextNode('Fermer la boucle')); B.appendChild(c); }
      var cs = document.createElement('label'); cs.style.cssText = 'display:flex;align-items:center;gap:8px;font-size:11px;min-height:24px;'; var ks = document.createElement('input'); ks.type = 'checkbox'; ks.checked = !a.plat; ks.onchange = function () { pose({ plat: ks.checked ? 0 : 1 }); }; cs.appendChild(ks); cs.appendChild(document.createTextNode('Suivre le sol')); if (!vol(it)) B.appendChild(cs);
      var H = etat(it), v0 = a.v || (H ? H.p.allure() : 1.25), r = document.createElement('label'); r.style.cssText = 'display:flex;align-items:center;gap:8px;font-size:11px;'; r.appendChild(document.createTextNode('Allure')); var q = document.createElement('input'); q.type = 'range'; var an = estAnimal(it) && H ? BPO_anvifs.vitesses(H) : null; q.min = an ? an[0] : .5; q.max = an ? an[1] : 1.8; q.step = .05; q.value = v0; q.style.flex = '1'; var w = document.createElement('span'); w.style.cssText = 'width:52px;text-align:right;font-variant-numeric:tabular-nums;'; var ecrit = function () { w.textContent = nombre(q.value * 3.6, 1) + ' km/h'; if (an) mo.textContent = dit(BPO_anvifs.mot(H, +q.value)); }, mo = an ? document.createElement('div') : null; if (mo) mo.style.cssText = 'font-size:11px;color:var(--dm);text-align:right;'; ecrit(); q.oninput = function () { if (!it.anim) it.anim = { type: 'vie' }; it.anim.v = +q.value; ecrit(); note(); }; r.appendChild(q); r.appendChild(w); B.appendChild(r); if (mo) B.appendChild(mo); } }
  d.appendChild(B); }

window.BPO_hanim = { chemin: chemin, cleSol: cleSol, pointe: pointe, rayon: rayon, barreMaj: function () { peintBarre(1); }, cle: cle, prend: prend, envoie: envoie, avance: avance, joue: function () { return J.on; }, tic: function () { return engage() ? '~' + J.n : ''; }, lecture: lecture, pause: pause, arret: arret, dessine: dessine, finit: finit, trace: trace, dessin: function () { return dessin; }, degage: degage, amorce: amorce, ou: ou, nombre: nombre, pret: function () { return !!branche.fait; }, barre: function barrer(o) { barrer.o = o; if (o) { o.id = ++uid; o.dit = function (t9) { return t9 && o.court ? o.court() : o.texte(); }; } prise = o || null; peintBarre(1); }, etat: function () { return { on: J.on, t: J.t, images: J.n, ms: J.ms, actifs: J.actifs.map(function (H) { return { genre: H.genre, x: H.x, z: H.z, ry: H.ry, temoin: H.temoin, lots: H.lots.length, mort: !!H.mort }; }) }; }, _E: E, _J: J };
['bpo-lang', 'bpo-i18n-plus'].forEach(function (n) { document.addEventListener(n, function () { setTimeout(function () { if (barre && enScene()) peintBarre(1); }, 0); }); });
document.addEventListener('DOMContentLoaded', branche); addEventListener('load', branche); if (document.readyState !== 'loading') branche();
})();
