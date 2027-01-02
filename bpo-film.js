/* BPO - PARCOURS CAMERA ET FILM DE LA SCENE (28/12/2026).
   Un parcours vient d'un chemin dessine au sol, ou d'une promenade relevee pendant qu'on se deplace dans la vue. Les deux
   donnent la meme chose : une position et un regard a chaque instant. L'apercu les joue, le film les fabrique image par image.
   REGLES
   - SCENE.film est la seule chose enregistree avec la scene (null sans parcours) ; le personnage suivi porte suivi:1 ;
   - la camera n'est que PRETEE : apres l'apercu ou le film, la vue revient ou elle etait ;
   - le trace au sol et la barre de commandes sont ceux des personnages (bpo-humains-anim.js) ;
   - le film avance d'1/30 s par image, quelle que soit la vitesse de la machine. */
(function (G) {
'use strict';
var MAXI = 120, PAS = .2;                                          /* secondes : duree la plus longue ; entre deux releves */
function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
function doux(t) { t = borne(t, 0, 1); return t * t * (3 - 2 * t); }

/* ==================== calcul pur : metres et secondes ==================== */
/* courbe reguliere passant par les points poses (Catmull-Rom centripete : ni boucle parasite ni depassement) */
function courbe(P, ferme) {
  var n = P.length, S = [], nb = ferme ? n : n - 1, i, k;
  var g = function (i) { if (ferme) return P[(i + n) % n]; if (i < 0) return [2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]]; if (i >= n) return [2 * P[n - 1][0] - P[n - 2][0], 2 * P[n - 1][1] - P[n - 2][1]]; return P[i]; };
  for (i = 0; i < nb; i++) { var a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), e = function (p, q) { return Math.max(1e-4, Math.sqrt(Math.hypot(q[0] - p[0], q[1] - p[1]))); }, t1 = e(a, b), t2 = t1 + e(b, c), t3 = t2 + e(c, d), m = borne(Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / .08), 6, 500);
    for (k = 0; k < m; k++) { var t = t1 + (t2 - t1) * k / m, o = []; for (var j = 0; j < 2; j++) { var A = a[j] + (b[j] - a[j]) * t / t1, B = b[j] + (c[j] - b[j]) * (t - t1) / (t2 - t1), D = c[j] + (d[j] - c[j]) * (t - t2) / (t3 - t2), U = A + (B - A) * t / t2, V = B + (D - B) * (t - t1) / (t3 - t1); o.push(U + (V - U) * (t - t1) / (t2 - t1)); } S.push(o); } }
  S.push((ferme ? P[0] : P[n - 1]).slice()); return S; }
/* points a intervalles egaux ; C ferme repete son premier point a la fin */
function egaux(C, N) { var L = [0], i, j = 0, O = []; for (i = 1; i < C.length; i++) L.push(L[i - 1] + Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1])); var T = L[L.length - 1];
  for (i = 0; i <= N; i++) { var s = T * i / N; while (j < C.length - 2 && L[j + 1] < s) j++; var f = borne((s - L[j]) / Math.max(1e-9, L[j + 1] - L[j]), 0, 1); O.push([C[j][0] + (C[j + 1][0] - C[j][0]) * f, C[j][1] + (C[j + 1][1] - C[j][1]) * f]); } O.T = T; return O; }
/* angles adoucis sur w points de part et d'autre ; un chemin ouvert garde ses deux bouts */
function adoucit(C, w, ferme) { var n = C.length - 1; return C.map(function (p, i) { var k = ferme ? w : Math.min(w, i, n - i), x = 0, z = 0, s = 0; for (var q = -k; q <= k; q++) { var c = C[ferme ? ((i + q) % n + n) % n : i + q], h = k + 1 - Math.abs(q); x += c[0] * h; z += c[1] * h; s += h; } return [x / s, z / s]; }); }
function chemin(pts, ferme) { var P = []; pts.forEach(function (p) { var q = P[P.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > .05) P.push([+p[0], +p[1]]); });
  if (ferme && P.length > 2 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < .05) P.pop(); if (P.length < 2) return null; if (P.length < 3) ferme = false;
  var C = courbe(P, ferme), T = egaux(C, 40).T, N = borne(Math.round(T / .1), 40, 4000), w = Math.round(borne(T / 24, .05, .6) / (T / N)); C = egaux(C, N); for (var i = 0; i < 2; i++) C = adoucit(C, w, ferme); C = egaux(C, N); C.ferme = ferme; return C; }
/* point a s metres du depart ; au-dela des bouts d'un chemin ouvert, tout droit */
function point(C, s) { var n = C.length - 1, u = s / C.T * n; if (C.ferme) u = (u % n + n) % n; var i = borne(Math.floor(u), 0, n - 1), f = u - i, a = C[i], b = C[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }
/* depart et arrivee en douceur, vitesse egale entre les deux */
function elan(u, e) { return (u < e ? u * u / (2 * e) : u > 1 - e ? 1 - e - (1 - u) * (1 - u) / (2 * e) : u - e / 2) / (1 - e); }
function versAngles(d) { return { th: Math.atan2(-d[0], -d[2]), ph: borne(Math.acos(borne(-d[1], -1, 1)), .06, 3.08) }; }

/* f : SCENE.film. Rend { dur, av, L, pose(t, suivi) -> { x, y, z, th, ph, r } }, ou null s'il n'y a pas de parcours */
function prepare(f) {
  if (!f) return null; var dur = borne(+f.duree || 10, 1, MAXI);
  /* a bord d'un vehicule (bpo-bord.js) : la vue est celle du vehicule a l'heure de l'image. Vehicule absent : on retombe sur l'autre parcours */
  if (f.src === 'bord') { var bd = G.BPO_bord; if (f.bord && bd && bd.cible && bd.cible()) return { dur: dur, av: 0, L: 0, bord: true, pose: function () { return bd.film(f.bord); } }; f = Object.assign({}, f, { src: f.trace ? 'trace' : 'libre' }); }
  if (f.src === 'libre') { var l = f.libre; if (!l || !l.s || l.s.length < 12) return null; var s = l.s, n = Math.floor(s.length / 6) - 1, u = [.01, .01, .01, .001, .001, .01];
    return { dur: dur, av: +l.av || 0, L: 0, libre: true, pose: function (t) { var q = borne(t / dur, 0, 1) * n, i = Math.min(n - 1, Math.floor(q)), f = q - i, v = function (k) { var a = s[Math.max(0, i - 1) * 6 + k], b = s[i * 6 + k], c = s[(i + 1) * 6 + k], d = s[Math.min(n, i + 2) * 6 + k]; return u[k] * .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f); };
      return { x: v(0), y: v(1), z: v(2), th: v(3), ph: borne(v(4), .05, 3.09), r: Math.max(.3, v(5)) }; } }; }
  if (!f.trace || f.trace.length < 2) return null; var C = chemin(f.trace.map(function (p) { return [p[0] / 100, p[1] / 100]; }), !!f.boucle); if (!C) return null;
  var e = borne(1.2 / dur, .04, .3), h0 = (f.h0 == null ? 160 : f.h0) / 100, h1 = (f.h1 == null ? 160 : f.h1) / 100, av = borne(C.T * .12, .5, 2);
  /* le regard tourne a 140 degres par seconde au plus : cible frolee ou demi-tour serre, la vue pivote au lieu de basculer */
  var der = null, vire = function (t, A) { if (der && t > der.t && t - der.t < .35) { var m = 2.4 * (t - der.t), e = A.th - der.th; e -= 2 * Math.PI * Math.round(e / (2 * Math.PI)); A.th = der.th + borne(e, -m, m); A.ph = der.ph + borne(A.ph - der.ph, -m, m); } der = { t: t, th: A.th, ph: A.ph }; return A; };
  return { dur: dur, av: 0, L: C.T, C: C, haut: function (k) { return h0 + (h1 - h0) * doux(k); }, pose: function (t, suivi) {
    var k = elan(borne(t / dur, 0, 1), e), p = point(C, k * C.T * (C.ferme ? 1 : .999999)), q = point(C, k * C.T + av), y = h0 + (h1 - h0) * doux(k), dx = q[0] - p[0], dz = q[1] - p[1], m = Math.hypot(dx, dz) || 1;
    dx /= m; dz /= m; var dy = -borne((y - 1.65) / 14, 0, .6), r = borne(y * 1.5, 4, 60), b = f.regard === 'point' && f.point ? [f.point[0] / 100, f.point[1] / 100, f.point[2] / 100] : f.regard === 'perso' ? suivi : null;   /* droit devant : a l'horizontale, un peu vers le sol quand on prend de la hauteur */
    if (b) { var X = b[0] - p[0], Y = b[1] - y, Z = b[2] - p[1]; m = Math.hypot(X, Y, Z); if (m > .05) { dx = X / m; dy = Y / m; dz = Z / m; } r = borne(m, 1, 60); }
    m = Math.hypot(dx, dy, dz) || 1; var A = vire(t, versAngles([dx / m, dy / m, dz / m])); return { x: p[0], y: y, z: p[1], th: A.th, ph: A.ph, r: r }; } }; }

/* releves bruts [t, x, y, z, th, ph, r] -> promenade : temps mort des bouts coupe, tremblements lisses, 5 points par seconde */
function promene(B) {
  var n = B.length, i, j, k; if (n < 5) return null; B = B.map(function (b) { return b.slice(); }); for (i = 1; i < n; i++) { while (B[i][4] - B[i - 1][4] > Math.PI) B[i][4] -= 2 * Math.PI; while (B[i][4] - B[i - 1][4] < -Math.PI) B[i][4] += 2 * Math.PI; } B.forEach(function (b) { b[6] = Math.log(Math.max(.05, b[6])); });
  var autre = function (a, b) { return Math.hypot(a[1] - b[1], a[2] - b[2], a[3] - b[3]) > .01 || Math.abs(a[4] - b[4]) > .004 || Math.abs(a[5] - b[5]) > .004; };
  for (i = 0; i < n && !autre(B[i], B[0]); i++); if (i >= n) return null; for (j = n - 1; j > i && !autre(B[j], B[n - 1]); j--);
  var t0 = Math.max(B[0][0], B[i][0] - .4), t1 = Math.min(B[n - 1][0], B[j][0] + .4, t0 + MAXI); if (t1 - t0 < .6) return null;
  var N = Math.max(2, Math.ceil((t1 - t0) / PAS)), d = (t1 - t0) / N, S = [], a = 0, u = [100, 100, 100, 1000, 1000, 100];
  for (i = 0; i <= N; i++) { var t = t0 + i * d, sg = Math.max(.02, Math.min(.25, (t - B[0][0]) / 2.5, (B[n - 1][0] - t) / 2.5)), v = [0, 0, 0, 0, 0, 0], p = 0; while (a < n - 1 && B[a + 1][0] < t - sg * 3) a++;
    for (j = a; j < n && (B[j][0] <= t + sg * 3 || !p); j++) { var h = (B[Math.min(n - 1, j + 1)][0] - B[Math.max(0, j - 1)][0]) * Math.exp(-(B[j][0] - t) * (B[j][0] - t) / (2 * sg * sg)) + 1e-12; p += h; for (k = 0; k < 6; k++) v[k] += B[j][k + 1] * h; }
    for (k = 0; k < 6; k++) { v[k] /= p; if (k === 5) v[k] = Math.exp(v[k]); S.push(Math.round(v[k] * u[k])); } }
  return { d: Math.round(d * 1e4) / 1e4, av: Math.round(t0 * 100) / 100, s: S, T: Math.round(d * N * 100) / 100 }; }

/* ce qui arrive de l'exterieur (scene partagee) : nombres finis, tailles bornees, rien d'autre */
function valide(f) {
  if (!f || typeof f !== 'object' || Array.isArray(f)) return null; var nb = function (v, a, b, d) { return typeof v === 'number' && isFinite(v) ? borne(v, a, b) : d; }, o = { src: f.src === 'libre' || f.src === 'bord' ? f.src : 'trace', duree: nb(f.duree, 1, MAXI, 10), h0: nb(f.h0, 20, 6000, 160), h1: nb(f.h1, 20, 6000, 160), regard: /^(point|perso)$/.test(f.regard) ? f.regard : 'droit' };
  var liste = function (l, k, max) { return Array.isArray(l) && l.length <= max && l.every(function (p) { return Array.isArray(p) && p.length === k && p.every(function (x) { return typeof x === 'number' && isFinite(x) && Math.abs(x) < 1e6; }); }); };
  if (liste(f.trace, 2, 500) && f.trace.length > 1) { o.trace = f.trace.map(function (p) { return p.slice(); }); if (f.boucle) o.boucle = 1; }
  if (liste([f.point], 3, 1)) o.point = f.point.slice(); else if (o.regard === 'point') o.regard = 'droit';
  var l = f.libre; if (l && Array.isArray(l.s) && l.s.length % 6 === 0 && l.s.length >= 12 && l.s.length <= 6 * 700 && liste([l.s], l.s.length, 1)) o.libre = { d: nb(l.d, .01, 2, PAS), av: nb(l.av, 0, MAXI, 0), s: l.s.slice() };
  var vb = G.BPO_bord && f.bord ? G.BPO_bord.valide(f.bord) : null; if (vb) o.bord = vb; if (f.son === 0) o.son = 0; if (!o[o.src]) o.src = o.trace ? 'trace' : o.libre ? 'libre' : 'bord'; return o[o.src] ? o : null; }

var PUR = { prepare: prepare, promene: promene, valide: valide, chemin: chemin, elan: elan };
if (typeof module !== 'undefined' && module.exports) { module.exports = PUR; return; }
if (G.BPO_film) return;
var HA = G.BPO_hanim; if (!HA || !HA.trace) { console.warn('[film] trace au sol absent'); return; }

/* ==================== etat ==================== */
var A = null, R = null, FAB = null, uid = 0;                       /* apercu, promenade en cours, film en cours */
var $ = function (i) { return document.getElementById(i); }, H = document.documentElement, IPS = 30;
function dit(t) { try { return T(t); } catch (e) { return t; } }
function enScene() { try { return MODE === 'scene' && !!SCENE && !!SCENE.instances; } catch (e) { return false; } }
function occupe() { return !!(A || FAB); }
function amb() { var c = $('ambcv'); return !!c && c.style.display !== 'none'; }
function doigt() { return matchMedia('(pointer:coarse)').matches; }
/* personnages, et vehicules qui suivent un trajet (bpo-roule.js) */
function suivable(i) { return !!i && !i.group && (/^(humain|animalvif)$/.test(i.mode) || !!(window.BPO_roule && BPO_roule.genre(i))); }
function suivi() { if (!enScene()) return null; for (var i = 0; i < SCENE.instances.length; i++) if (SCENE.instances[i] && SCENE.instances[i].suivi && suivable(SCENE.instances[i])) return SCENE.instances[i]; return null; }
function vise() { var i = suivi(); return i ? HA.ou(i) : null; }
function applique(q) { var c = G.WGL.cam, d = [-Math.sin(q.ph) * Math.sin(q.th), -Math.cos(q.ph), -Math.sin(q.ph) * Math.cos(q.th)]; c.r = q.r; c.th = q.th; c.ph = q.ph; c.tx = q.x + d[0] * q.r; c.ty = q.y + d[1] * q.r; c.tz = q.z + d[2] * q.r; c.roul = q.roul || 0; }
function quitte() { if (G.BPO_bord) try { BPO_bord.descend(); } catch (e) {} }
function rends(c) { var k = G.WGL.cam; for (var i in c) k[i] = c[i]; k.roul = +c.roul || 0; try { G.WGL.render(); drawGizov(); } catch (e) {} }
/* le trace et les reglages suivent l'annulation et l'enregistrement automatique */
function change(o, sansPanneau) { SCENE.film = Object.assign({ src: 'trace', duree: 10, h0: 160, h1: 160, regard: 'droit' }, SCENE.film, o); try { undoSchedule(); } catch (e) {} try { bpoAutoSaveSoon(); } catch (e) {} if (!sansPanneau) buildSceneUI(); drawGizov(); }
/* la vue seule, au cadrage du film */
function epure(on) { var v = $('vp'), a = on && amb(); H.classList.toggle('bpofilm', !!on); H.classList.toggle('bpofilm-amb', !!a); if (a) cadre(); try { drawGizov(); } catch (e) {} if (!on) v.style.removeProperty('--fw'); }
function cadre() { var v = $('vp'), W = v.clientWidth, h = v.clientHeight, w = Math.min(W, h * 16 / 9), k = [Math.round((W - w) / 2), Math.round((h - w * 9 / 16) / 2), Math.round(w), Math.round(w * 9 / 16)]; ['--fx', '--fy', '--fw', '--fh'].forEach(function (n, i) { v.style.setProperty(n, k[i] + 'px'); }); }
function temps(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

/* ==================== apercu ==================== */
function apercu() { if (A) return finApercu(); quitte(); if (occupe() || R || !enScene() || !G.WGL.gActive) return; var P = prepare(SCENE.film); if (!P) return; HA.degage(); posePied(); A = { P: P, t: 0, der: 0, c: Object.assign({}, G.WGL.cam), j: HA.joue() };
  applique(P.pose(0, vise())); HA.amorce(1 + P.av); if (P.bord) applique(P.pose(0, vise())); epure(true); HA.barre({ texte: function () { return A ? temps(Math.min(A.t, A.P.dur)) + ' / ' + temps(A.P.dur) : ''; }, boutons: [['Arrêter', '', finApercu, 0, 'non']] }); requestAnimationFrame(pasApercu); }
function pasApercu(ms) { if (!A) return; if (!enScene() || !G.WGL.gActive) return finApercu(); requestAnimationFrame(pasApercu); if (document.hidden) { A.der = 0; return; } A.t += A.der ? borne((ms - A.der) / 1000, 0, .1) : 0; A.der = ms; if (amb() !== H.classList.contains('bpofilm-amb')) epure(true); else if (amb()) cadre();
  applique(A.P.pose(Math.min(A.t, A.P.dur), vise())); if (!amb() && !HA.joue()) try { G.WGL.render(); } catch (e) {} if (A.t >= A.P.dur + .5) finApercu(); }
function finApercu() { if (!A) return; var a = A; A = null; HA.barre(null); if (!a.j) HA.arret(); epure(false); rends(a.c); reviens(); }

/* ==================== promenade ==================== */
function promenade() { if (R || occupe() || !enScene() || !G.WGL.gActive) return; quitte(); HA.degage(); try { SCENE.sel = -1; SCENE.selSet = []; } catch (e) {} R = { t: 0, der: 0, b: [], j: HA.joue() }; HA.amorce(1);
  HA.barre({ rouge: true, texte: function () { return R ? temps(R.t) + ' · ' + dit('Déplacez-vous dans la vue, tout est enregistré') : ''; }, court: function () { return R ? temps(R.t) : ''; }, boutons: [['Terminer', '', function () { finPromenade(true); }, 1, 'oui'], ['Annuler', '', function () { finPromenade(false); }, 0, 'non']] }); buildSceneUI(); drawGizov(); requestAnimationFrame(pasPromenade); }
function pasPromenade(ms) { if (!R) return; if (!enScene()) return finPromenade(true); requestAnimationFrame(pasPromenade); if (document.hidden || !G.WGL.gActive) { R.der = 0; return; } R.t += R.der ? borne((ms - R.der) / 1000, 0, .25) : 0; R.der = ms;
  var c = G.WGL.cam, n = R.b.length; if (n && R.t - R.b[n - 1][0] < .012) return; var s = Math.sin(c.ph); R.b.push([R.t, (c.tx || 0) + c.r * s * Math.sin(c.th), (c.ty || 0) + c.r * Math.cos(c.ph), (c.tz || 0) + c.r * s * Math.cos(c.th), c.th, c.ph, c.r]); if (R.t >= MAXI) finPromenade(true); }
function finPromenade(garde) { if (!R) return; var r = R; R = null; HA.barre(null); if (!r.j) HA.arret(); var o = garde ? promene(r.b) : null; if (o) { var T0 = o.T; delete o.T; change({ src: 'libre', libre: o, duree: borne(T0, 1, MAXI) }, !enScene()); if (enScene()) { if (H.classList.contains('tel')) posePied(); reviens(); } } else if (enScene()) { buildSceneUI(); drawGizov(); if (garde) message('Aucun mouvement enregistré.'); } }
function message(t) { var o = { texte: function () { return dit(t); }, boutons: [['Fermer', '', function () { HA.barre(null); }, 0, 'non']] }; HA.barre(o); setTimeout(function () { if (HA.barre.o === o) HA.barre(null); }, 5000); }
/* telephone : la feuille s'est fermee pour laisser voir la scene ; elle revient sur les reglages */
function reviens() { if (!H.classList.contains('tel') || H.classList.contains('marche') || !enScene() || !G.BPO_mobile) return; BPO_mobile.ouvre('scene'); setTimeout(function () { var e = $('scnFilm'); if (e) e.scrollIntoView({ block: 'center' }); }, 60); }
/* la marche tient la camera en continu : on la quitte avant de prendre la main */
function posePied() { if (G.BPO_mobile && BPO_mobile.finMarche) BPO_mobile.finMarche(); }

/* ==================== trace et point vise ==================== */
function dessine() { if (R || occupe()) return; quitte(); HA.barre(null); HA.trace({ fin: function (pts, ferme) { if (!pts) { buildSceneUI(); drawGizov(); return; } var T0 = pts.map(function (p) { return [Math.round(p[0] * 100), Math.round(p[1] * 100)]; }), C = chemin(pts, ferme); if (!C) { buildSceneUI(); return; } change({ src: 'trace', trace: T0, boucle: ferme ? 1 : 0, duree: Math.round(borne(C.T / 1.2, 4, 60)) }); reviens(); } }); buildSceneUI(); }
function viser() { if (R || occupe()) return; quitte(); HA.barre(null); HA.trace({ texte: 'Cliquez ce que la caméra doit regarder', clic: function (m) { var p = touche(m.x, m.y); if (!p) return false; change({ regard: 'point', point: p.map(function (v) { return Math.round(v * 100); }) }, true); return true; }, fin: function () { if (SCENE.film && SCENE.film.regard === 'point' && !SCENE.film.point) SCENE.film.regard = 'droit'; buildSceneUI(); drawGizov(); reviens(); } }); buildSceneUI(); }
/* premier objet sous le pointeur, sinon le sol : boites d'abord, triangles ensuite */
function touche(mx, my) { var v = wglVP(), q = platPointageRayWGL(v, mx, my), o = q.o, l = Math.hypot(q.d[0], q.d[1], q.d[2]), d = q.d.map(function (x) { return x / l; }), L = [], best = d[1] < -1e-4 ? -o[1] / d[1] : 1e9; if (best > 400) best = 1e9;
  SCENE.instances.forEach(function (it) { try { var b = scnBBox(it), f = scnFootprint(it), y = (it.y || 0) / 100, A = [b.x0, y + f.y0, b.z0], B = [b.x1, y + f.y1, b.z1], a = 0, z = 1e9; if (it.rotX || it.rotZ) { var m = Math.hypot(b.x1 - b.x0, f.y1 - f.y0, b.z1 - b.z0); A = A.map(function (x) { return x - m; }); B = B.map(function (x) { return x + m; }); }
    for (var k = 0; k < 3; k++) { if (Math.abs(d[k]) < 1e-9) { if (o[k] < A[k] - .02 || o[k] > B[k] + .02) return; continue; } var t1 = (A[k] - .02 - o[k]) / d[k], t2 = (B[k] + .02 - o[k]) / d[k]; a = Math.max(a, Math.min(t1, t2)); z = Math.min(z, Math.max(t1, t2)); } if (a <= z) L.push([a, it]); } catch (e) {} });
  L.sort(function (a, b) { return a[0] - b[0]; }); for (var i = 0; i < L.length && L[i][0] < best; i++) { var F; try { F = instanceFaces(L[i][1]); } catch (e) { continue; } (F || []).forEach(function (f) { var V = f.verts; for (var k = 1; V && k + 1 < V.length; k++) { var h = _rayTri(o, d, V[0], V[k], V[k + 1]); if (h && h.t < best) best = h.t; } }); }
  return best < 1e9 ? o.map(function (x, k) { return x + d[k] * best; }) : null; }

/* ==================== dessin du parcours dans la vue ==================== */
var memo = { k: '', P: null }; function courant() { var f = SCENE.film, k = f ? JSON.stringify(f) + (G.BPO_bord && BPO_bord.cible && BPO_bord.cible() ? '+' : '') : ''; if (k !== memo.k) { memo.k = k; try { memo.P = prepare(f); } catch (e) { memo.P = null; } } return memo.P; }
function ouvert() { try { return !UI_COLLAPSE['par:Parcours caméra']; } catch (e) { return false; } }
function peint() { if (R || !SCENE.film || !G.WGL.gActive || !ouvert() || HA.dessin()) return; var P = courant(); if (!P || P.bord) return; var g = $('gizov').getContext('2d'), v = wglVP(), N = 90, E = [], S = [], i, w = vise(); for (i = 0; i <= N; i++) { var q = P.pose(P.dur * i / N, w); E.push(wglProjPt(v, [q.x, q.y, q.z])); S.push(P.libre ? null : wglProjPt(v, [q.x, .01, q.z])); }
  var ligne = function (L, col, lt, tir) { g.beginPath(); var on = false; L.forEach(function (s) { if (!s) { on = false; return; } on ? g.lineTo(s.x, s.y) : g.moveTo(s.x, s.y); on = true; }); g.setLineDash(tir || []); if (!tir) { g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = lt + 2; g.stroke(); } g.strokeStyle = col; g.lineWidth = lt; g.stroke(); g.setLineDash([]); };
  g.save(); g.lineJoin = g.lineCap = 'round'; ligne(S, 'rgba(94,184,255,.55)', 1.5, [4, 5]); ligne(E, '#5eb8ff', 2.5);
  if (S[0] && E[0]) ligne([S[0], E[0]], 'rgba(94,184,255,.55)', 1.5, [3, 4]); if (S[N] && E[N]) ligne([S[N], E[N]], 'rgba(94,184,255,.55)', 1.5, [3, 4]);
  /* une petite camera au depart, un rond a l'arrivee, une cible sur le point vise */
  if (E[0]) { var a = P.pose(0, w), d = .5, b = wglProjPt(v, [a.x - Math.sin(a.ph) * Math.sin(a.th) * d, a.y - Math.cos(a.ph) * d, a.z - Math.sin(a.ph) * Math.cos(a.th) * d]), an = b ? Math.atan2(b.y - E[0].y, b.x - E[0].x) : 0; g.translate(E[0].x, E[0].y); g.rotate(an); g.fillStyle = '#5eb8ff'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.rect(-9, -6, 13, 12); g.moveTo(4, 0); g.lineTo(13, -6); g.lineTo(13, 6); g.closePath(); g.stroke(); g.fill(); g.setTransform(1, 0, 0, 1, 0, 0); }
  if (E[N]) { g.beginPath(); g.arc(E[N].x, E[N].y, 5, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#5eb8ff'; g.stroke(); }
  var f = SCENE.film; if (f.src !== 'libre' && f.regard === 'point' && f.point) { var c = wglProjPt(v, [f.point[0] / 100, f.point[1] / 100, f.point[2] / 100]); if (c) { g.lineWidth = 2; g.strokeStyle = '#fff'; g.beginPath(); g.arc(c.x, c.y, 8, 0, 7); g.stroke(); g.strokeStyle = '#5eb8ff'; g.beginPath(); g.arc(c.x, c.y, 6, 0, 7); g.moveTo(c.x - 11, c.y); g.lineTo(c.x + 11, c.y); g.moveTo(c.x, c.y - 11); g.lineTo(c.x, c.y + 11); g.stroke(); } }
  g.restore(); }

/* ==================== film ==================== */
function empeche() { if (!G.BPO_mp4 || !BPO_mp4.possible()) return 'Ce navigateur ne sait pas fabriquer un film MP4. Essayez avec Chrome, Edge ou Safari à jour.'; var e = G.BPO_ambiance && BPO_ambiance.film ? BPO_ambiance.film.etat() : 'absent'; return e === 'ville' ? 'Le film n\'est pas disponible avec le décor Ville photo.' : e !== 'pret' ? 'Pour enregistrer le film, affichez la vue 3D avec le décor naturel.' : ''; }
function souffle() { return new Promise(function (ok) { var c = new MessageChannel(); c.port1.onmessage = function () { c.port1.close(); ok(); }; c.port2.postMessage(0); }); }   /* rend la main sans attendre : un onglet passe derriere continue */
function carte() { var o = document.createElement('div'); o.id = 'bpoFilmFab'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', dit('Film de la scène')); o.innerHTML = '<div class="bf-c"><div class="bf-t"></div><div class="bf-j" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i></div><div class="bf-b"></div></div>'; ['pointerdown', 'mousedown', 'wheel', 'touchstart', 'touchmove', 'dblclick', 'contextmenu'].forEach(function (n) { o.addEventListener(n, function (e) { e.stopPropagation(); }); }); document.body.appendChild(o); return o; }
function bouton(h, t, f, fort) { var b = document.createElement('button'); b.type = 'button'; b.textContent = dit(t); if (fort) b.className = 'fort'; b.onclick = f; h.appendChild(b); return b; }
async function fabrique() {
  if (FAB || A || R || !enScene()) return null; quitte(); var P = prepare(SCENE.film), no = empeche(); if (!P) return null; if (no) { alert(dit(no)); return null; }
  HA.degage(); posePied(); var X = FAB = { stop: false, c: Object.assign({}, G.WGL.cam), j: HA.joue(), foyer: document.activeElement }, bande = null, piste = null, rate = false, o = carte(), q = function (s) { return o.querySelector(s); }, enc = null, D = null, blob = null, err = null, petit = doigt(), w = petit ? 1280 : 1920, h = petit ? 720 : 1080, N = Math.round(P.dur * IPS), ms = performance.now(), i;
  /* Annuler repond tout de suite, meme si l'encodeur se fait attendre */
  X.halte = new Promise(function (ok) { X.arrete = function () { X.stop = true; ok(null); }; }); var ou = function (p) { p.catch(function () {}); return Promise.race([p, X.halte]); };
  q('.bf-t').textContent = dit('Film en cours…'); bouton(q('.bf-b'), 'Annuler', X.arrete).focus();
  try { enc = await BPO_mp4.ouvre({ w: w, h: h, ips: IPS, debit: petit ? 8e6 : 16e6 }); if (!enc) throw Error('encodeur'); try { await ou(BPO_mobile.solPret()); } catch (e) {} epure(true); applique(P.pose(0, vise())); HA.amorce(1 + P.av); if (P.bord) applique(P.pose(0, vise())); D = BPO_ambiance.film.ouvre(w, h); if (!D) throw Error('moteur'); if (SCENE.film.son !== 0 && G.BPO_filmson) { bande = BPO_filmson.ouvre(IPS); rate = !bande; }
    for (i = 0; i < 15 && !X.stop; i++) { ms += 1000 / IPS; BPO_ambiance.film.image(ms, 1 / IPS); await souffle(); }   /* lumiere, ombres et feuillages prennent leur place avant la premiere image */
    for (i = 0; i < N && !X.stop; i++) { if (!enScene()) throw Error('scene quittee'); ms += 1000 / IPS; HA.avance(ms); applique(P.pose(P.dur * i / Math.max(1, N - 1), vise())); BPO_ambiance.film.image(ms, 1 / IPS); enc.ajoute(D, i); if (bande) try { bande.note(i); } catch (e) { rate = true; bande.ferme(); bande = null; console.warn('[film] son', e); } await ou(enc.place()); if (i % 5 === 0) { var pc = Math.round(100 * i / N); q('.bf-j i').style.width = pc + '%'; q('.bf-j').setAttribute('aria-valuenow', pc); q('.bf-t').textContent = dit('Film en cours…') + ' ' + pc + ' %'; } await souffle(); X.n = i + 1; }
    if (bande && !X.stop) try { piste = await ou(bande.piste(N / IPS)); } catch (e) { rate = true; console.warn('[film] son', e); }   /* sans bande-son, le film se garde quand meme */
    if (!X.stop) blob = await ou(enc.fin(piste)); } catch (e) { err = e; console.warn('[film]', e); }
  if (bande) bande.ferme(); if (!blob && enc) enc.annule(); try { BPO_ambiance.film.ferme(); } catch (e) {} if (!X.j) HA.arret(); epure(false); rends(X.c); FAB = null;
  if (!blob) { o.remove(); try { X.foyer && X.foyer.focus(); } catch (e) {} if (err) alert(dit('Le film n\'a pas pu être fabriqué.') + ' (' + err.message + ')'); return null; }
  pret(o, blob, X.foyer, !!piste, rate); return blob; }
/* le film se regarde avant d'etre garde */
function pret(o, blob, foyer, son, rate) { var u = URL.createObjectURL(blob), c = o.querySelector('.bf-c'), nom = 'BPO-film.mp4', b, v = document.createElement('video'); c.textContent = ''; v.src = u; v.controls = v.loop = true; v.muted = !son; v.autoplay = !son; v.playsInline = true; v.setAttribute('playsinline', ''); c.appendChild(v); if (son) v.play().catch(function () { v.muted = true; v.play().catch(function () {}); });   /* son refuse par le navigateur : le film part muet, le bouton du lecteur le rend */
  if (rate) { var n = document.createElement('div'); n.style.cssText = 'font-weight:500;color:#ffb27d'; n.textContent = dit('Le son n\'a pas pu être ajouté au film.'); c.appendChild(n); } b = document.createElement('div'); b.className = 'bf-b'; c.appendChild(b);
  var ferme = function () { document.removeEventListener('keydown', echap, true); v.pause(); o.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); reviens(); try { foyer && foyer.focus(); } catch (e) {} }, echap = function (e) { if (e.key === 'Escape') { e.stopImmediatePropagation(); ferme(); } }, f = null; document.addEventListener('keydown', echap, true);
  try { f = new File([blob], nom, { type: 'video/mp4' }); if (!doigt() || !navigator.canShare || !navigator.canShare({ files: [f] })) f = null; } catch (e) { f = null; }
  var garde = function () { var a = document.createElement('a'); a.href = u; a.download = nom; document.body.appendChild(a); a.click(); a.remove(); };
  bouton(b, 'Fermer', ferme); if (f) bouton(b, 'Partager', function () { navigator.share({ files: [f] }).catch(function () {}); }); bouton(b, 'Télécharger le film', garde, 1).focus(); var t = document.createElement('span'); t.textContent = dit(nombre(blob.size / 1e6, blob.size < 1e7 ? 1 : 0) + ' Mo'); b.insertBefore(t, b.firstChild); }

/* ==================== panneau de la scene ==================== */
var LB = 'display:flex;align-items:center;gap:8px;font-size:11px;min-height:28px;', SE = 'flex:1;min-width:0;height:28px;font:600 12px system-ui;border-radius:6px;border:1px solid var(--ln);background:var(--p2);color:var(--tx);padding:0 6px;';
function nombre(v, n) { return HA.nombre(v, n); }
function panneau() {
  var h = $('scnFilm'); if (!h) return; h.textContent = ''; h.style.cssText = 'display:grid;gap:6px;margin:4px 0 12px;'; var f = SCENE.film, P = f ? prepare(f) : null, d = HA.dessin(), bt = function (t, fn, id, fort) { var b = document.createElement('button'); b.type = 'button'; b.className = 'tex-none'; b.textContent = t; b.style.cssText = 'width:100%;font-size:11px;padding:7px;' + (fort ? 'background:#ff8a3d;border-color:#ff8a3d;color:#1a1d23;font-weight:700;' : ''); b.onclick = fn; if (id) b.id = id; h.appendChild(b); return b; }, note = function (t) { var x = document.createElement('div'); x.style.cssText = 'font-size:10.5px;color:var(--dm);line-height:1.5;'; x.textContent = t; h.appendChild(x); };
  if (!P) note('Faites un petit film de la scène, sans rendu photo : dessinez le chemin de la caméra, ou promenez-vous dans la vue.');
  bt(f && f.trace ? 'Redessiner le chemin' : 'Dessiner le chemin au sol', dessine); bt(f && f.libre ? 'Refaire ma promenade' : 'Enregistrer ma promenade', promenade);
  var bd = G.BPO_bord && BPO_bord.cible ? BPO_bord : null, vh = bd ? bd.vehicules() : []; if (vh.length) bt(f && f.bord && bd.cible() ? 'Remonter à bord' : 'Monter à bord d\'un véhicule', function () { var c = bd.cible(), sl = SCENE.sel >= 0 ? SCENE.instances[SCENE.sel] : null; if (c && SCENE.film && SCENE.film.bord) bd.monte(c, null, SCENE.film.bord); else bd.monte(vh.indexOf(sl) >= 0 ? sl : vh[0], 'cond'); }, 'filmBord');
  if (d && d.o) { note(d.o.texte || 'Cliquez les points au sol dans la vue. Entrée termine, Échap annule, Retour arrière efface le dernier point.'); return; }
  if (!P) return; var lab = function (t) { var l = document.createElement('label'); l.style.cssText = LB; var s = document.createElement('span'); s.textContent = t; s.style.cssText = 'flex:0 0 38%;min-width:0;line-height:1.25;'; l.appendChild(s); h.appendChild(l); return l; };
  var curseur = function (t, id, min, max, pas, val, ecrit, pose) { var l = lab(t), r = document.createElement('input'), v = document.createElement('span'); r.type = 'range'; r.id = id; r.min = min; r.max = max; r.step = pas; r.value = val; r.style.cssText = 'flex:1;min-width:0;'; v.style.cssText = 'width:52px;text-align:end;font-variant-numeric:tabular-nums;'; v.textContent = ecrit(+r.value); r.oninput = function () { pose(+r.value); v.textContent = ecrit(+r.value); }; l.appendChild(r); l.appendChild(v); };
  var choix = function (t, id, L, val, fn) { var l = lab(t), s = document.createElement('select'); s.id = id; s.style.cssText = SE; L.forEach(function (o) { var x = document.createElement('option'); x.value = o[0]; x.textContent = o[1]; if (o[2]) x.setAttribute('data-nom', ''); s.appendChild(x); }); s.value = val; s.onchange = function () { fn(s.value); }; l.appendChild(s); };
  var srcs = []; if (f.trace) srcs.push(['trace', 'Chemin dessiné']); if (f.libre) srcs.push(['libre', 'Ma promenade']); if (f.bord && bd && bd.cible()) srcs.push(['bord', dit('À bord :') + ' ' + dit(bd.cible().name || bd.cible().label || ''), 1]);
  if (srcs.length > 1) choix('Parcours', 'filmSrc', srcs, P.bord ? 'bord' : P.libre ? 'libre' : 'trace', function (v) { change({ src: v }); });
  curseur('Durée', 'filmDuree', 2, MAXI, 1, Math.round(f.duree), function (v) { return v + ' s'; }, function (v) { change({ duree: v }, true); });
  if (P.bord) choix('Place', 'filmPlace', bd.PLACES.map(function (p) { return [p, bd.nom(p)]; }), f.bord.place, function (v) { var b = { place: v, th: 0, ph: 0 }; change({ bord: b }); });
  if (!P.libre && !P.bord) {
    /* hauteurs : 30 cm a 40 m, le meme geste pour un enfant et pour un drone */
    var lin = function (c) { return Math.round(1000 * Math.log(c / 30) / Math.log(4000 / 30)); }, cm = function (v) { var c = 30 * Math.pow(4000 / 30, v / 1000); return Math.round(c / (c < 500 ? 5 : 25)) * (c < 500 ? 5 : 25); }, m = function (v) { var c = cm(v); return nombre(c / 100, c < 1000 ? 2 : 1) + ' m'; };
    curseur('Hauteur au départ', 'filmH0', 0, 1000, 1, lin(f.h0), m, function (v) { change({ h0: cm(v) }, true); }); curseur('Hauteur à la fin', 'filmH1', 0, 1000, 1, lin(f.h1), m, function (v) { change({ h1: cm(v) }, true); });
    var gens = [], su = suivi(); SCENE.instances.forEach(function (i, k) { if (suivable(i)) gens.push(['p' + k, dit('Suivre :') + ' ' + dit(i.name || i.label || ''), 1]); });
    choix('La caméra regarde', 'filmRegard', [['droit', 'Droit devant'], ['point', 'Vers un point']].concat(gens), f.regard === 'perso' ? su ? 'p' + SCENE.instances.indexOf(su) : 'droit' : f.regard, function (v) { SCENE.instances.forEach(function (i) { if (i) delete i.suivi; }); if (v[0] === 'p' && v !== 'point') { SCENE.instances[+v.slice(1)].suivi = 1; change({ regard: 'perso' }); } else if (v === 'point' && !SCENE.film.point) viser(); else change({ regard: v }); });
    if (f.regard === 'point') bt('Choisir un autre point', viser); }
  var no = G.BPO_mp4 && BPO_mp4.possible() ? '' : empeche(); if (!no && G.BPO_filmson && BPO_filmson.possible()) { var cs = lab('Avec le son'), kc = document.createElement('input'); kc.type = 'checkbox'; kc.id = 'filmSon'; kc.checked = f.son !== 0; kc.style.cssText = 'width:18px;height:18px;margin:0;accent-color:#ff8a3d;'; kc.onchange = function () { change({ son: kc.checked ? 1 : 0 }, true); }; cs.appendChild(kc); } bt('Aperçu', apercu, 'filmApercu'); var b = bt('Enregistrer le film (MP4)', fabrique, 'bpoFilmGo', 1); if (no) { b.disabled = true; b.style.opacity = .45; b.style.cursor = 'default'; note(no); }
  bt('Supprimer le parcours', function () { SCENE.instances.forEach(function (i) { if (i) { delete i.suivi; delete i.abord; } }); SCENE.film = null; try { undoSchedule(); } catch (e) {} try { bpoAutoSaveSoon(); } catch (e) {} buildSceneUI(); drawGizov(); }); }

/* ==================== branchement ==================== */
var CSS = 'html.bpofilm #vp{background:#000!important}html.bpofilm #vp>*:not(#ambcv):not(#glcv):not(#cv):not(#bpo-hanim),html.bpofilm #bpo-hanim:not(.prise),html.bpofilm-amb #vp>#glcv,html.bpofilm-amb #vp>#cv{visibility:hidden!important}' +
  'html.bpofilm-amb #ambcv{inset:auto!important;left:var(--fx)!important;top:var(--fy)!important;width:var(--fw)!important;height:var(--fh)!important}' +
  '#bpoFilmFab{position:fixed;inset:0;z-index:99990;display:flex;align-items:center;justify-content:center;background:rgba(8,10,14,.45);padding:16px;box-sizing:border-box}#bpoFilmFab .bf-c{width:min(860px,100%);max-height:100%;overflow:auto;box-sizing:border-box;background:#1a1d23;border:1px solid #343a45;border-radius:14px;padding:16px;color:#e8e9ec;font:600 14px system-ui;display:grid;gap:12px}' +
  '#bpoFilmFab .bf-j{height:8px;border-radius:4px;background:#2c323d;overflow:hidden}#bpoFilmFab .bf-j i{display:block;height:100%;width:0;background:#ff8a3d}#bpoFilmFab video{display:block;width:100%;max-height:70vh;background:#000;border-radius:8px}#bpoFilmFab .bf-b{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;align-items:center}#bpoFilmFab .bf-b span{margin-inline-end:auto;color:#aab1bd;font-weight:500;font-variant-numeric:tabular-nums}' +
  '#bpoFilmFab button{min-height:44px;padding:0 16px;border-radius:8px;border:1px solid #3a4150;background:#242a33;color:#e8e9ec;font:600 14px system-ui;cursor:pointer}#bpoFilmFab button.fort{background:#ff8a3d;border-color:#ff8a3d;color:#1a1d23}#bpoFilmFab .bf-t{font-variant-numeric:tabular-nums}';
function branche() { if (branche.fait || typeof G.buildSceneUI !== 'function' || typeof G.drawGizov !== 'function' || !$('gizov') || !HA.pret()) return; branche.fait = 1; var s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
  var u0 = G.buildSceneUI; G.buildSceneUI = function () { var r = u0.apply(this, arguments); try { panneau(); } catch (e) { console.warn('[film] panneau', e); } return r; };
  var g0 = G.drawGizov; G.drawGizov = function () { if (occupe()) { var z = $('gizov'); z.getContext('2d').clearRect(0, 0, z.width, z.height); return; } var r = g0.apply(this, arguments); if (enScene()) try { peint(); } catch (e) { console.warn('[film] dessin', e); } return r; };
  /* un clic dans la vue ou Echap arrete l'apercu, et ce clic ne choisit rien ; le clavier n'atteint ni l'apercu ni la fabrication (Suppr, fleches de la marche) */
  var muet = false, vue = function (e) { return e.target.closest && e.target.closest('#vp') && !e.target.closest('#bpo-hanim'); };
  G.addEventListener('pointerdown', function (e) { if (A && vue(e)) { muet = true; e.preventDefault(); e.stopImmediatePropagation(); finApercu(); } else muet = false; }, true);
  ['pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mousemove', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'click', 'dblclick'].forEach(function (n) { G.addEventListener(n, function (e) { if (!muet || !vue(e)) return; if (n === 'pointerup' || n === 'pointercancel') setTimeout(function () { muet = false; }, 350); if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation(); }, { capture: true, passive: false }); });
  G.addEventListener('wheel', function (e) { if (A && vue(e)) { e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true, passive: false });
  G.addEventListener('keydown', function (e) { if (A && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); finApercu(); } else if ((A || FAB) && e.key !== 'Tab') { if (FAB && e.key === 'Escape') FAB.arrete(); e.stopImmediatePropagation(); } }, true); }
G.BPO_film = Object.assign({ apercu: apercu, promenade: promenade, finPromenade: finPromenade, dessine: dessine, viser: viser, fabrique: fabrique, touche: touche, occupe: occupe, etat: function () { return { apercu: A ? A.t : null, promenade: R ? R.t : null, film: FAB ? FAB.n || 0 : null }; } }, PUR);
/* les noms composes (personnages, temps) sont traduits ici : le panneau se refait quand la langue change */
['bpo-lang', 'bpo-i18n-plus'].forEach(function (n) { document.addEventListener(n, function () { setTimeout(function () { if (enScene()) try { panneau(); } catch (e) {} }, 0); }); });
document.addEventListener('DOMContentLoaded', branche); addEventListener('load', branche); if (document.readyState !== 'loading') branche();
})(typeof window !== 'undefined' ? window : globalThis);
