/* BPO — vue embarquee : monter a bord d'un vehicule qui suit un parcours, regarder et filmer depuis lui (02/01/2027).
   Calcul pur en tete (essaye sous node : banc/noyau.js), puis la vue en direct. Le film (bpo-film.js, source 'bord') appelle BPO_bord.pose. */
(function (G) {
'use strict';
var PLACES = ['cond', 'avant', 'derriere'];
function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
function unite(v) { var n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n]; }
function croix(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function scal(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

/* la place de l'oeil, d'apres les cotes du modele D = [longueur, hauteur, largeur] (m). av : 1 si l'avant du modele est vers +x, -1 sinon.
   mir : -1 si le vehicule est pose en miroir. dec : [vers l'avant, vers le haut, vers la droite] (m), le reglage de l'utilisateur.
   Rend { o : l'oeil dans le repere du modele, ph0 : regard de base au-dessus de l'horizontale (rad), niveau : l'horizon reste droit } */
function siege(place, type, D, av, mir, dec) {
  var L = D[0], H = D[1], W = D[2], f, u, r = 0, ph0 = 0, niveau = false;
  if (place === 'derriere') { f = -(L / 2 + Math.max(4, L * .9)); u = H + Math.max(.6, L * .18); ph0 = Math.atan2(H * .6 - u, L * .2 - f); niveau = true; }
  else if (place === 'avant') { f = L / 2 + .1; u = /^(avion|helico)$/.test(type) ? H * .3 : type === 'bateau' ? Math.min(H * .45, 2) : /^(camion|bus)$/.test(type) ? H * .55 : H * .72; }
  else if (type === 'camion') { f = L / 2 - 1.4; u = H * .64; r = -W * .24; }
  else if (type === 'bus') { f = L / 2 - 1.6; u = H * .62; r = -W * .26; }
  else if (type === 'utilitaire') { f = L / 2 - 1.5; u = H * .68; r = -W * .22; }
  else if (type === 'moto' || type === 'velo') { f = -L * .12; u = Math.max(1.35, H * 1.05); }
  else if (type === 'bateau') { f = -L * .12; u = Math.min(H * .55, 2.4); }
  else if (type === 'helico') { f = L * .22; u = H * .45; r = -.3; }
  else if (type === 'avion') { f = L / 2 - Math.max(1.2, L * .045); u = L > 25 ? H * .3 : H * .55; r = L > 25 ? -.5 : -.3; }
  else { f = -L * .05; u = borne(H * .78, 1, 1.7); r = -W * .22; }
  if (dec) { f += +dec[0] || 0; u += +dec[1] || 0; r += +dec[2] || 0; }
  return { o: [av * f, u, av * mir * r], ph0: ph0, niveau: niveau };
}

/* M : matrice 4x4 du vehicule (colonnes, metres), S : siege(), av comme ci-dessus, th : tete tournee vers la gauche (rad), ph : vers le haut (rad).
   Rend l'oeil { x, y, z }, les angles de la camera de BPO { th, ph, r } et roul : l'inclinaison de l'horizon (rad, positif = penche a gauche) */
function vueDe(M, S, av, th, ph) {
  var o = S.o, e = [M[0] * o[0] + M[4] * o[1] + M[8] * o[2] + M[12], M[1] * o[0] + M[5] * o[1] + M[9] * o[2] + M[13], M[2] * o[0] + M[6] * o[1] + M[10] * o[2] + M[14]];
  var F = unite([M[0] * av, M[1] * av, M[2] * av]), U = unite([M[4], M[5], M[6]]);
  if (S.niveau) { U = [0, 1, 0]; F = Math.hypot(F[0], F[2]) > 1e-6 ? unite([F[0], 0, F[2]]) : [1, 0, 0]; }
  var D = croix(F, U), a = (ph || 0) + (S.ph0 || 0), c = Math.cos(a), s = Math.sin(a), ct = Math.cos(th || 0), st = Math.sin(th || 0);
  var d = unite([c * (ct * F[0] - st * D[0]) + s * U[0], c * (ct * F[1] - st * D[1]) + s * U[1], c * (ct * F[2] - st * D[2]) + s * U[2]]);
  /* la camera de BPO se tient droite : x et y sont sa droite et son haut sans inclinaison, roul y ramene le haut du vehicule */
  var z = [-d[0], -d[1], -d[2]], m = Math.hypot(z[0], z[2]), roul = 0;
  if (m > 1e-4) { var x = [z[2] / m, 0, -z[0] / m], y = croix(z, x); roul = Math.atan2(-scal(U, x), scal(U, y)); }
  return { x: e[0], y: e[1], z: e[2], th: Math.atan2(-d[0], -d[2]), ph: borne(Math.acos(borne(-d[1], -1, 1)), .03, 3.11), r: 1, roul: S.niveau ? 0 : roul };
}

/* ce qui arrive de l'exterieur (scene partagee) : une place connue, des nombres bornes, rien d'autre */
function valide(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return null; var nb = function (v, a, z) { return typeof v === 'number' && isFinite(v) ? Math.round(borne(v, a, z)) : 0; };
  var o = { place: PLACES.indexOf(b.place) < 0 ? 'cond' : b.place, th: nb(b.th, -2900, 2900), ph: nb(b.ph, -1000, 1000) };
  if (Array.isArray(b.dec) && b.dec.length === 3) { var d = b.dec.map(function (v) { return nb(v, -3000, 3000); }); if (d[0] || d[1] || d[2]) o.dec = d; } return o;
}

/* ---- voir dehors : pres du siege devine, le point d'ou le regard sort du vehicule. t : triangles opaques [9 nombres], repere du modele ---- */
function touche(t, o, d) {
  for (var i = 0; i < t.length; i += 9) { var ax = t[i], ay = t[i + 1], az = t[i + 2], e1x = t[i + 3] - ax, e1y = t[i + 4] - ay, e1z = t[i + 5] - az, e2x = t[i + 6] - ax, e2y = t[i + 7] - ay, e2z = t[i + 8] - az;
    var px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz; if (det > -1e-9 && det < 1e-9) continue;
    var inv = 1 / det, tx = o[0] - ax, ty = o[1] - ay, tz = o[2] - az, u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue;
    var qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) * inv; if (v < 0 || u + v > 1) continue;
    if ((e2x * qx + e2y * qy + e2z * qz) * inv > .03) return true; } return false; }
var EVENTAIL = []; [-.42, 0, .42].forEach(function (a) { [-.12, 0, .14].forEach(function (p) { EVENTAIL.push([Math.cos(p) * Math.cos(a), Math.sin(p), Math.cos(p) * Math.sin(a)]); }); });
/* combien des 9 regards (devant, a 24 degres de chaque cote, un peu plus haut, un peu plus bas) sortent sans rien toucher */
function libres(t, o, av) { var n = 0; for (var i = 0; i < 9; i++) { var d = EVENTAIL[i]; if (!touche(t, o, [av * d[0], d[1], d[2]])) n++; } return n; }
/* rend { dec : [avant, haut, 0] a ajouter au siege devine, n : regards libres sur 9 }. On ne sort jamais par le toit : une place n'est retenue que
   si elle a quelque chose au-dessus d'elle. Siege devine a ciel ouvert (moto, bateau, cabriolet) et rien de mieux sous un toit : on le garde. */
function degage(t, S0, av, L) {
  var H = [0, 1, 0], o0 = S0.o, couvert = touche(t, o0, H), m = couvert ? libres(t, o0, av) : -1, b = [0, 0, 0], F = [0, .3, -.3, .6, -.6, .9, 1.2, -.9, 1.6, 2, 2.5, 3.2, 4], U = [0, .15, -.15, .3, -.3, .5, -.5];
  if (m >= 8) return { dec: b, n: m };
  for (var i = 0; i < F.length; i++) { if (Math.abs(o0[0] * av + F[i]) > L / 2 - .15) continue; for (var j = 0; j < U.length; j++) { if (!i && !j || o0[1] + U[j] < .4) continue; var o = [o0[0] + av * F[i], o0[1] + U[j], o0[2]]; if (!touche(t, o, H)) continue; var n = libres(t, o, av); if (n >= 8) return { dec: [F[i], U[j], 0], n: n }; if (couvert && n > m) { m = n; b = [F[i], U[j], 0]; } } }
  return couvert ? { dec: b, n: m } : { dec: [0, 0, 0], n: libres(t, o0, av), ouvert: true }; }

var PUR = { siege: siege, vueDe: vueDe, valide: valide, PLACES: PLACES, touche: touche, libres: libres, degage: degage };
if (typeof module !== 'undefined' && module.exports) { module.exports = PUR; return; }
if (G.BPO_bord) return;

/* ==================== dans l'application ==================== */
var ENVERS = { 'vhavi-07': 1, 'vhavi-09': 1, 'vhhel-05': 1, 'vhhel-06': 1 }, NOMS = { cond: 'Conducteur', avant: 'À l\'avant', derriere: 'Derrière' };
var B = null, HA = null, obs = null, $ = function (i) { return document.getElementById(i); };
function dit(t) { try { return T(t); } catch (e) { return t; } }
function enScene() { try { return MODE === 'scene' && !!SCENE && !!SCENE.instances; } catch (e) { return false; } }
function amb() { var c = $('ambcv'); return !!c && c.style.display !== 'none'; }
function roule(it) { return !!(it && G.BPO_roule && BPO_roule.genre(it) && enScene() && SCENE.instances.indexOf(it) >= 0); }
function cotes(it) { var id = it.params.modele, c = VH_CACHE[id], t = BPO_roule._T[id]; return { D: c && c.dims || [4.5, 1.5, 1.8], av: t ? t.av : ENVERS[id] ? -1 : 1, mir: it.params.miroir ? -1 : 1, type: BPO_roule.type(it) }; }
/* triangles opaques du modele (les vitres laissent passer le regard), gardes par modele ; et la place degagee, par modele et par place */
var VIS = {};
function opaques(it) { var id = it.params.modele + (it.params.miroir ? '~' : ''), c = VIS[id], F; try { F = scnLocalFaces(it); } catch (e) { F = null; } if (!F || !F.length) return null; if (c && c.n === F.length) return c; var a = [];
  F.forEach(function (f) { var V = f.verts; if (!V || (f.al == null ? 1 : f.al) < .98) return; for (var j = 1; j + 1 < V.length; j++) a.push(V[0][0], V[0][1], V[0][2], V[j][0], V[j][1], V[j][2], V[j + 1][0], V[j + 1][1], V[j + 1][2]); }); return VIS[id] = { n: F.length, t: new Float32Array(a), p: {} }; }
function auto(it, k) { var c = opaques(it); if (!c) return null; if (!c.p.cond) { var t0 = performance.now(); c.p.cond = degage(c.t, siege('cond', k.type, k.D, k.av, k.mir), k.av, k.D[0]); c.p.cond.ms = Math.round(performance.now() - t0); } return c.p.cond; }
/* la vue depuis ce vehicule, a l'instant de l'horloge. b : { place, th, ph en milliemes de radian, dec en cm } */
function pose(it, b) {
  if (!roule(it)) return null; b = b || {}; var k = cotes(it), d = b.dec, pl = PLACES.indexOf(b.place) < 0 ? 'cond' : b.place, a = pl === 'cond' ? auto(it, k) : null, e = d ? [d[0] / 100, d[1] / 100, d[2] / 100] : [0, 0, 0]; if (a) { e[0] += a.dec[0]; e[1] += a.dec[1]; }
  var S = siege(pl, k.type, k.D, k.av, k.mir, e);
  return vueDe(scnModel(it), S, k.av, (b.th || 0) / 1000, (b.ph || 0) / 1000);
}
/* le vehicule d'ou le film est pris : il porte abord:1 */
function cible() { if (!enScene()) return null; for (var i = 0; i < SCENE.instances.length; i++) { var it = SCENE.instances[i]; if (it && it.abord && roule(it)) return it; } return null; }
function vehicules() { return enScene() ? SCENE.instances.filter(roule) : []; }
function ici() { var k = G.WGL.cam, s = Math.sin(k.ph); return { x: (k.tx || 0) + k.r * s * Math.sin(k.th), y: (k.ty || 0) + k.r * Math.cos(k.ph), z: (k.tz || 0) + k.r * s * Math.cos(k.th), th: k.th, ph: k.ph, r: k.r, roul: 0 }; }
/* pour le film : la vue depuis la cible ; sans elle, la vue reste ou elle est */
function film(b) { return pose(cible(), b) || ici(); }
function applique(q) { var c = G.WGL.cam, d = [-Math.sin(q.ph) * Math.sin(q.th), -Math.cos(q.ph), -Math.sin(q.ph) * Math.cos(q.th)]; c.r = q.r; c.th = q.th; c.ph = q.ph; c.tx = q.x + d[0] * q.r; c.ty = q.y + d[1] * q.r; c.tz = q.z + d[2] * q.r; c.roul = q.roul || 0; }
function etatB() { return { place: B.place, th: Math.round(B.th * 1000), ph: Math.round(B.ph * 1000), dec: B.dec[B.place] }; }
/* a chaque image, apres l'horloge et avant le dessin */
function cale() { if (!B) return false; if (!roule(B.it) || !G.WGL.gActive) { descend(); return false; } var q = pose(B.it, etatB()); if (!q) { descend(); return false; } applique(q); return true; }
function boucle() { if (!B) return; requestAnimationFrame(boucle); if (!cale()) return; var k = [B.place, B.th, B.ph, B.dec[B.place].join()].join(); if (k !== B.vu) { B.vu = k; if (!HA.joue()) { try { BPO_ambiance.relit(); } catch (e) {} if (!amb()) try { G.WGL.render(); } catch (e) {} } } }
function barre() {
  var tel = document.documentElement.classList.contains('tel'), L = tel ? [[NOMS[B.place], 'Changer de place', function () { place(PLACES[(PLACES.indexOf(B.place) + 1) % 3]); }, 1, '']] : PLACES.map(function (p) { return [NOMS[p], '', function () { place(p); }, B.place === p ? 1 : 0, '']; });
  L.push([tel ? 'Filmer' : 'Filmer d\'ici', '', filme, 0, ''], ['Descendre', '', descend, 0, '']);
  HA.barre({ bord: 1, texte: function () { return B ? dit('À bord') + ' · ' + dit(B.it.name || B.it.label || '') + ' · ' + dit(doigt() ? 'Glissez pour tourner la tête' : 'Glissez pour tourner la tête, flèches pour régler la place') : ''; }, court: function () { return dit('À bord'); }, boutons: L }); habille();
}
function habille() { var h = $('bpo-hanim'); if (!h || !B) return; Array.prototype.forEach.call(h.querySelectorAll('button'), function (b) { if (!b.firstChild && b.getAttribute('aria-label')) { b.textContent = b.getAttribute('aria-label'); b.style.cssText = 'width:auto;min-width:44px;padding:0 10px;font:600 12px system-ui;white-space:nowrap;'; } }); }
function doigt() { return matchMedia('(pointer:coarse)').matches; }
function place(p) { if (!B || PLACES.indexOf(p) < 0) return; B.place = p; B.th = B.ph = 0; barre(); }
function monte(it, p, b) {
  if (!HA || !roule(it) || !G.WGL.gActive) return false; if (G.BPO_film && BPO_film.occupe && BPO_film.occupe()) return false; if (B) descend();
  try { HA.degage(); } catch (e) {} try { if (G.BPO_mobile && BPO_mobile.finMarche) BPO_mobile.finMarche(); } catch (e) {}
  B = { it: it, place: PLACES.indexOf(p) < 0 ? 'cond' : p, th: 0, ph: 0, dec: { cond: [0, 0, 0], avant: [0, 0, 0], derriere: [0, 0, 0] }, c: Object.assign({}, G.WGL.cam), j: HA.joue(), vu: '' };
  if (!b && B.place === 'cond') { var au = auto(it, cotes(it)); if (au && au.n < 4) B.place = 'avant'; }
  if (b) { B.place = b.place; B.th = (b.th || 0) / 1000; B.ph = (b.ph || 0) / 1000; if (b.dec) B.dec[b.place] = b.dec.slice(); }
  try { SCENE.sel = -1; SCENE.selSet = []; } catch (e) {} if (!HA.joue()) HA.lecture();
  document.documentElement.classList.add('bpobord'); barre(); try { if (!obs && G.MutationObserver) obs = new MutationObserver(habille); if (obs) obs.observe($('bpo-hanim'), { childList: true }); } catch (e) {} try { buildSceneUI(); drawGizov(); } catch (e) {} cale(); requestAnimationFrame(boucle); return true;
}
function descend() {
  if (!B) return; var b = B, k = G.WGL.cam; B = null; if (obs) obs.disconnect(); document.documentElement.classList.remove('bpobord'); if (HA.barre.o && HA.barre.o.bord) HA.barre(null); if (!b.j && HA.joue()) try { HA.pause(); } catch (e) {}
  for (var i in b.c) k[i] = b.c[i]; k.roul = 0; try { BPO_ambiance.relit(); } catch (e) {} try { if (enScene()) buildSceneUI(); G.WGL.render(); drawGizov(); } catch (e) {}
}
/* le plan devient le parcours du film : le vehicule est celui que le film suit */
function filme() {
  if (!B) return; var it = B.it, e = etatB(), o = { place: e.place, th: e.th, ph: e.ph }; if (e.dec[0] || e.dec[1] || e.dec[2]) o.dec = e.dec.slice();
  SCENE.instances.forEach(function (i) { if (i) delete i.abord; }); it.abord = 1; SCENE.film = Object.assign({ duree: 15, h0: 160, h1: 160, regard: 'droit' }, SCENE.film, { src: 'bord', bord: o });
  try { undoSchedule(); } catch (x) {} try { bpoAutoSaveSoon(); } catch (x) {} try { UI_COLLAPSE['par:Parcours caméra'] = false; } catch (x) {} descend();
  try { if (document.documentElement.classList.contains('tel') && G.BPO_mobile) BPO_mobile.ouvre('scene'); } catch (x) {} setTimeout(function () { var s = $('scnFilm'); if (s) try { s.scrollIntoView({ block: 'center' }); } catch (x) {} }, 60);
}

/* carte du vehicule choisi : le bouton, sous les reglages du parcours */
function panneau() {
  var it = enScene() && SCENE.sel >= 0 ? SCENE.instances[SCENE.sel] : null, d = $('scnChoisi'); if (!d || !roule(it) || $('bordUI')) return;
  var b = document.createElement('button'); b.type = 'button'; b.id = 'bordUI'; b.className = 'tex-none'; b.textContent = dit('Monter à bord'); b.style.cssText = 'width:100%;font-size:11px;padding:7px;margin-top:6px;'; b.onclick = function () { monte(it, 'cond'); }; ($('rouleUI') || d).appendChild(b);
}
function branche() {
  HA = G.BPO_hanim; if (branche.fait || !HA || !HA.pret || !HA.pret() || !G.BPO_roule || typeof G.buildSceneUI !== 'function' || typeof G.drawGizov !== 'function' || !G.WGL || !$('gizov')) return; branche.fait = 1;
  var u0 = G.buildSceneUI; G.buildSceneUI = function () { var r = u0.apply(this, arguments); try { panneau(); } catch (e) { console.warn('[bord] panneau', e); } return r; };
  var g0 = G.drawGizov; G.drawGizov = function () { if (B) { var z = $('gizov'); z.getContext('2d').clearRect(0, 0, z.width, z.height); return; } return g0.apply(this, arguments); };
  /* la camera se cale quand l'horloge vient d'avancer, et juste avant un dessin sans decor */
  var a0 = HA.avance; HA.avance = function () { var r = a0.apply(this, arguments); try { if (B) cale(); else if (G.BPO_film && SCENE.film && SCENE.film.src === 'bord' && BPO_film.etat().apercu != null && cible()) applique(film(SCENE.film.bord)); } catch (e) {} return r; };
  var r0 = G.WGL.render; G.WGL.render = function () { if (B) try { cale(); } catch (e) {} return r0.apply(this, arguments); };
  /* sans decor : la vue de l'application penche aussi */
  var l0 = G.WGL._look; if (typeof l0 === 'function') G.WGL._look = function (e, c, u) { var ro = +G.WGL.cam.roul || 0; if (ro && u && u[0] === 0 && u[1] === 1 && u[2] === 0) { var z = unite([e[0] - c[0], e[1] - c[1], e[2] - c[2]]), m = Math.hypot(z[0], z[2]); if (m > 1e-4) { var x = [z[2] / m, 0, -z[0] / m], y = croix(z, x), k = Math.cos(ro), s = Math.sin(ro); u = [y[0] * k - x[0] * s, y[1] * k - x[1] * s, y[2] * k - x[2] * s]; } } return l0.call(this, e, c, u); };
  /* a bord, glisser tourne la tete ; rien d'autre n'atteint la vue */
  var vue = function (e) { return e.target.closest && e.target.closest('#vp') && !e.target.closest('#bpo-hanim') && !e.target.closest('#bpo-amb'); }, g = null;
  G.addEventListener('pointerdown', function (e) { if (!B || !vue(e)) return; g = { id: e.pointerId, x: e.clientX, y: e.clientY }; e.preventDefault(); e.stopImmediatePropagation(); }, true);
  G.addEventListener('pointermove', function (e) { if (!B) return; if (g && e.pointerId === g.id) { var k = .0045; B.th = borne(B.th + (e.clientX - g.x) * k, -2.9, 2.9); B.ph = borne(B.ph + (e.clientY - g.y) * k, -1, 1); g.x = e.clientX; g.y = e.clientY; } if (g || vue(e)) { if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true, passive: false });
  ['pointerup', 'pointercancel'].forEach(function (n) { G.addEventListener(n, function (e) { if (!B) { g = null; return; } if (g && e.pointerId === g.id) g = null; if (vue(e)) e.stopImmediatePropagation(); }, true); });
  ['mousedown', 'mousemove', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'click', 'dblclick', 'contextmenu', 'wheel'].forEach(function (n) { G.addEventListener(n, function (e) { if (!B || !vue(e)) return; if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation(); }, { capture: true, passive: false }); });
  var FL = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowRight: [2, 1], ArrowLeft: [2, -1], PageUp: [1, 1], PageDown: [1, -1] };
  G.addEventListener('keydown', function (e) { if (!B || e.key === 'Tab') return; var t = e.target, champ = t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName); if (champ && e.key !== 'Escape') return;
    if (e.key === 'Escape') descend(); else if (FL[e.key]) { var d = B.dec[B.place], f = FL[e.key], pas = Math.max(5, Math.round(cotes(B.it).D[0] * (e.shiftKey ? 4 : 1))); d[f[0]] = borne(d[f[0]] + f[1] * pas, -3000, 3000); } e.preventDefault(); e.stopImmediatePropagation(); }, true);
  var s = document.createElement('style'); s.textContent = 'html.bpobord #vp{cursor:grab}html.bpobord #gizov{pointer-events:none}'; document.head.appendChild(s);
}
G.BPO_bord = Object.assign({ cible: cible, vehicules: vehicules, film: film, pose: pose, monte: monte, descend: descend, place: place, filme: filme, actif: function () { return B ? B.it : null; }, etat: function () { return B ? etatB() : null; }, nom: function (p) { return NOMS[p] || NOMS.cond; }, degagee: function (it) { return roule(it) ? auto(it, cotes(it)) : null; } }, PUR);
document.addEventListener('DOMContentLoaded', branche); addEventListener('load', branche); if (document.readyState !== 'loading') branche(); setTimeout(branche, 1500);
})(typeof window !== 'undefined' ? window : this);
