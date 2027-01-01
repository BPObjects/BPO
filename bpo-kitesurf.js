/* BPO - KITESURF (30/12/2026). Modele vhbat-07 du catalogue des vehicules, type bateau : il flotte, suit un trace, passe dans le film et le rendu photo.
   Le paquet data/vehicules/vhbat-07.js ne contient que le surfeur, la planche et la barre. La VOILE est un lettrage : le « 2027 » d'ici, ou n'importe quel
   lettrage de la bibliotheque ou de la scene. Elle est copiee dans l'objet (params.voileP) : la scene enregistree ne depend plus de la bibliotheque.
   Repere du modele, en metres : avant vers +x, haut vers +y, le surfeur regarde vers +z (-z en miroir) ; la voile est devant lui, sous le vent.
   La voile vole A PLAT, comme une aile : face des lettres vers le ciel, cintree, les deux bouts retombant vers le surfeur. */
(function (G) {
'use strict';
var ID = 'vhbat-07', RAD = Math.PI / 180, DEFAUT = { texte: '2027', police: 'baton-gras', h: 100, ep: 22, inter: 4, cPlan: 90, cElev: 0, arete: 'arrondi', biseau: 12, coul: 'une', c1: '#e2603c' };
var INC = 20, COQUE = [-.71, 0, -.30, .71, 1.4, .30], LIGNE = [58, 62, 68];
function est(it) { return !!(it && !it.group && it.mode === 'vehicule' && it.params && it.params.modele === ID); }
function copie(o) { return o == null ? null : JSON.parse(JSON.stringify(o)); }

/* ---- les lettrages que l'on peut hisser ---- */
function lettrages() { var L = [], vu = {}; try { SCENE.instances.forEach(function (i) { if (i && i.mode === 'lettrage' && i.params) { var n = i.name || 'Lettrage'; if (!vu['s' + n]) { vu['s' + n] = 1; L.push({ id: 'scene:' + n, l: n, de: i }); } } }); } catch (e) {}
  try { cfgLoad().forEach(function (c) { if (c && c.mode === 'lettrage' && c.params) L.push({ id: 'bib:' + c.id, l: c.name || 'Lettrage', de: c }); }); } catch (e) {} return L; }
function choix(p) { var L = [{ id: '2027', l: '2027' }], vu = 0; lettrages().forEach(function (x) { L.push({ id: x.id, l: x.l }); if (x.id === p.voile) vu = 1; }); if (!vu && p.voileP && p.voile !== '2027' && p.voile !== 'sans') L.push({ id: p.voile, l: p.voileP.nom || 'Lettrage' }); L.push({ id: 'sans', l: 'Sans voile' }); return L; }
/* copie le lettrage choisi dans l'objet. Une voile deja hissee reste telle quelle, meme si l'original change ou disparait */
function hisse(p) { if (!p.voile || p.voile === '2027' || p.voile === 'sans') { p.voileP = null; return; } if (p.voileP && p.voileP.id === p.voile) return; var L = lettrages(); for (var i = 0; i < L.length; i++) if (L[i].id === p.voile) { p.voileP = { id: p.voile, nom: L[i].l, params: copie(L[i].de.params), finish: copie(L[i].de.finish) }; return; } p.voile = '2027'; p.voileP = null; }

/* ---- geometrie ---- */
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; } function add(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; } function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; } function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
function fil(a, b, r) { var w = norm(sub(b, a)), u = norm(cross(Math.abs(w[1]) < .9 ? [0, 1, 0] : [1, 0, 0], w)), v = cross(w, u), N = [], i, n = 5; for (i = 0; i <= n; i++) { var q = i / n * 2 * Math.PI; N.push(add([u[0] * Math.cos(q), u[1] * Math.cos(q), u[2] * Math.cos(q)], v, Math.sin(q))); }
  for (i = 0; i < n; i++) face([add(a, N[i], r), add(a, N[i + 1], r), add(b, N[i + 1], r), add(b, N[i], r)], N[i], LIGNE, 1, [N[i], N[i + 1], N[i + 1], N[i]]); }
/* repere de la voile : droite, haut et face du texte. vinc : 0 couchee, face au ciel ; 90 dressee. retour : le texte se lit du cote du dos du surfeur */
function repere(p) { var m = p.miroir ? -1 : 1, c = p.vretour ? -m : m, a = (p.vinc == null ? INC : p.vinc) * RAD, U = [0, Math.sin(a), -c * Math.cos(a)], F = [0, Math.cos(a), c * Math.sin(a)]; return { m: m, R: cross(U, F), U: U, F: F }; }
/* un lettrage pose a plat ou debout donne la meme aile ; sans cintre, ou creuse, il prend celui d'une aile */
function aile(P) { P = P || {}; P.pose = 'debout'; P.hBas = 0; var c = Math.abs(+P.cPlan || 0); P.cPlan = c < 15 ? DEFAUT.cPlan : c; return P; }
/* de la barre vers la voile */
function tire(m) { return norm([.42, 1.18, .82 * m]); }
/* point que regarde la camera d'un film qui le suit : entre le surfeur et sa voile, pour garder les deux dans l'image */
function vise(it) { var p = it.params, M = scnModel(it), d = tire(p.miroir ? -1 : 1), k = p.voile === 'sans' ? 0 : .5 * ((p.vlig || 1000) / 100 + 1), a = d[0] * k, b = 1 + d[1] * k, c = d[2] * k; return [0, 1, 2].map(function (i) { return M[i] * a + M[4 + i] * b + M[8 + i] * c + M[12 + i]; }); }
function voile() {
  var p = PVH, barre = VH_PACKS[ID] && VH_PACKS[ID].barre, i, k; if (p.voile === 'sans' || !barre || !G.BPO_lettrage) return; hisse(p);
  var V = p.voileP, inst = { mode: 'lettrage', params: aile(V ? copie(V.params) : copie(DEFAUT)), finish: V ? copie(V.finish) : null, x: 0, y: 0, z: 0, rotX: 0, rotY: 0, rotZ: 0 }, fs = instanceFaces(inst), b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; if (!fs || !fs.length) return;
  fs.forEach(function (f) { f.verts.forEach(function (q) { for (k = 0; k < 3; k++) { if (q[k] < b[k]) b[k] = q[k]; if (q[k] > b[k + 3]) b[k + 3] = q[k]; } }); }); var lx = b[3] - b[0]; if (!(lx > .001)) return;
  var s = Math.max(1, (p.vlarg || 700) / 100) / lx, c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], W = repere(p), m = W.m, B = barre.map(function (q) { return [q[0], q[1], q[2] * m]; });
  var D = tire(m), O = add(B[2], D, (p.vlig || 1000) / 100), tr = function (q) { var x = (q[0] - c[0]) * s, y = (q[1] - c[1]) * s, z = (q[2] - c[2]) * s; return [0, 1, 2].map(function (j) { return O[j] + W.R[j] * x + W.U[j] * y + W.F[j] * z; }); }, ro = function (n) { return n ? [0, 1, 2].map(function (j) { return W.R[j] * n[0] + W.U[j] * n[1] + W.F[j] * n[2]; }) : n; };
  /* quatre attaches prises sous les lettres elles-memes : a chaque bout de l'aile, un coin du bord proche et un coin du bord oppose */
  var A = [null, null, null, null], M = [1e9, 1e9, 1e9, 1e9];
  fs.forEach(function (f) { var o = {}; for (k in f) o[k] = f[k]; o.verts = f.verts.map(function (q) { var x = (q[0] - c[0]) * s, y = (q[1] - c[1]) * s, z = (q[2] - c[2]) * s, P = tr(q); [x + .5 * y + .3 * z, -x + .5 * y + .3 * z, x - .5 * y + .3 * z, -x - .5 * y + .3 * z].forEach(function (e, j) { if (e < M[j]) { M[j] = e; A[j] = P; } }); return P; }); o.n = ro(f.n); o.vn = f.vn ? f.vn.map(ro) : null; if (f._svn) o._svn = f._svn.map(ro); delete o._hi; o.hd = 1; FC.push(o); });
  /* le bout de barre le plus proche de chaque aile : les lignes ne se croisent pas */
  var g = dot(sub(B[0], B[1]), W.R) < 0 ? [0, 1] : [1, 0], r = .004 + .0003 * (p.vlig || 1000) / 100, n0 = FC.length; fil(B[g[0]], A[0], r); fil(B[g[1]], A[1], r); fil(B[2], A[2], r); fil(B[2], A[3], r); for (i = n0; i < FC.length; i++) FC[i].hd = 1; }

/* l'atelier cadre aussi la voile */
function cadre(D, n) { if (FC.length === n) return D; var x = D.w / 2, y = D.h, z = D.d / 2; for (var i = n; i < FC.length; i++) FC[i].verts.forEach(function (q) { x = Math.max(x, Math.abs(q[0])); y = Math.max(y, q[1]); z = Math.max(z, Math.abs(q[2])); }); return DIMS = { w: 2 * x, h: y, d: 2 * z }; }

/* ---- allure : la voile tire, le surfeur se couche et se releve, doucement ---- */
function allure(q, t) { q.rx = (q.rx || 0) + 3.2 * Math.sin(t * .83) + 1.6 * Math.sin(t * 1.71 + 1.3); q.rz = (q.rz || 0) + 2.4 * Math.sin(t * .67 + .8) + 1.5 + 1.1 * Math.sin(t * 2.3); return q; }

/* ---- sillage et embruns : tout se deduit de l'horloge, un film refait donne les memes images. M : place du moment, houle comprise ; eau(x, z) : hauteur de la mer ;
   m : la maille du moteur d'ambiance (place, normale, couleur, uv, metal et poli). L'ecume reste ou le surfeur l'a laissee, les gouttes retombent ---- */
var NE = 380, NG = 1700, NA = 760, NB = 1180, /* gouttes : gerbe jusqu'a NA, rideau jusqu'a NB, brume ensuite */ HEX = [0, 1, 2, 3, 4, 5].map(function (i) { return [Math.cos(i * Math.PI / 3), Math.sin(i * Math.PI / 3)]; }), OCT = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 0], [0, 0, -1]], FAC = [[0, 1, 2], [2, 1, 3], [3, 1, 5], [5, 1, 0], [2, 4, 0], [3, 4, 2], [5, 4, 3], [0, 4, 5]], TET = [[.94, -.33, 0], [-.47, -.33, .82], [-.47, -.33, -.82], [0, 1, 0]], FAT = [[0, 3, 1], [1, 3, 2], [2, 3, 0], [0, 1, 2]];
var HAS = (function () { var s = 20270101, a = new Float32Array(4 * (NE + NG)); for (var i = 0; i < a.length; i++) { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0; a[i] = ((s ^ s >>> 14) >>> 0) / 4294967296; } return a; })();
var tab = new Float32Array((NE * 18 + (NG + NA) * 12) * 13);
/* vues de loin, les gouttes passent sous la taille d'un point d'ecran : elles s'allumaient et s'eteignaient d'une image a l'autre (AL, 01/01/2027 : « des petits flashs »).
   Alors moins de gouttes, jamais plus fines qu'un point, pour la meme eau a l'ecran ; eclairees comme une brume, sans facettes. */
var PT = 0; function regard(M) { try { var c = WGL.cam, s = Math.sin(c.ph), x = (c.tx || 0) + c.r * s * Math.sin(c.th), y = (c.ty || 0) + c.r * Math.cos(c.ph), z = (c.tz || 0) + c.r * s * Math.cos(c.th), e = document.getElementById('glcv'), h = e && e.clientHeight || 700; PT = .62 * 1.03 * Math.hypot(x - M[12], y - M[13], z - M[14]) / h; } catch (e) { PT = 0; } }
function taille(r, i) { if (r >= PT) return r; var q = r * r / (PT * PT) - i * .6180339887 % 1; return q <= 0 ? 0 : PT * Math.min(1, q * 7 + .5); }
/* ras : hauteur du surfeur quand il glisse. En l'air il ne souleve plus rien ; ce qui etait parti continue, et il gicle plus fort en retombant */
function ecume(it, M, eau, m, ras) {
  var A = G.BPO_hanim, q = null, k = 0, i, j; if (A && (A.joue() || A.etat().t > 0) && G.BPO_roule) q = BPO_roule.pose(it); var v = q ? q.v || 0 : 0, t = A ? A._J.t : 0; if (v < .6) { m.n = 0; return; } regard(M);
  /* sur l'eau (0 en l'air, 1 au ras, plus au moment ou il retombe), par dixiemes de seconde en arriere */ var AIR = null; if (ras != null && BPO_roule.passe && BPO_roule.passe(it, 0) != null) { AIR = []; for (i = 0; i < 28; i++) AIR.push(Math.max(0, BPO_roule.passe(it, i / 10) - ras)); }
  var tou = function (T) { if (!AIR) return 1; var a = T * 10, n = Math.min(26, Math.floor(a)), f = Math.min(1, a - n), h = AIR[n] + (AIR[n + 1] - AIR[n]) * f, p = AIR[Math.min(27, n + 4)]; return Math.max(0, 1 - h / .22) * (1 + .7 * Math.min(1, p / .6)); };
  var F = Math.min(1, v / 6), mi = it.params.miroir ? -1 : 1, bas = function (x, z, h) { return (h - M[13] - M[1] * x - M[9] * z) / M[5]; }, haut = function (x, z) { return eau(M[0] * x + M[8] * z + M[12], M[2] * x + M[10] * z + M[14]); };
  var pt = function (x, y, z, a, b, c, g) { tab[k] = x; tab[k + 1] = y; tab[k + 2] = z; tab[k + 3] = a; tab[k + 4] = b; tab[k + 5] = c; tab[k + 6] = g * .96; tab[k + 7] = g * .99; tab[k + 8] = g; tab[k + 9] = tab[k + 10] = tab[k + 11] = 0; tab[k + 12] = .85; k += 13; };
  for (i = 0; i < NE; i++) { var a = HAS[4 * i], b = HAS[4 * i + 1], c = HAS[4 * i + 2], d = HAS[4 * i + 3], L = .7 + 1.3 * a, u = (t / L + b) % 1, T = u * L; if (T > t) continue; /* rien derriere lui avant qu'il soit passe */ var o1 = Math.min(1.3, tou(T)); if (o1 < .05) continue;
    var s = i % 3 ? (i & 1 ? 1 : -1) : 0, x = .1 - v * T - .5 * c, z = s * (.10 + .30 * Math.pow(T, .8) + .05 * d) + (d - .5) * (.16 + .30 * T), r = (.03 + .11 * c * c) * F * o1 * Math.pow(1 - u, .7) * Math.min(1, u * 9), y = bas(x, z, haut(x, z)) + .018; if (r < .008 || !(r = taille(r, i))) continue;
    for (j = 0; j < 6; j++) { var h = HEX[j], n = HEX[(j + 1) % 6]; pt(x, y, z, 0, 1, 0, .97); pt(x + n[0] * r * 1.7, y, z + n[1] * r, 0, 1, 0, .93); pt(x + h[0] * r * 1.7, y, z + h[1] * r, 0, 1, 0, .93); } }
  /* la planche tape l'eau par a-coups : e, l'instant ou la goutte est partie */
  var coup = function (e) { return .62 + .38 * Math.max(-.4, Math.min(1, Math.sin(e * 2.3 + 1) * .8 + Math.sin(e * 5.9) * .5)); }, h0 = haut(-.4, 0), W = [], X, Y, Z;
  for (i = 0; i < NG; i++) { a = HAS[4 * (NE + i)]; b = HAS[4 * (NE + i) + 1]; c = HAS[4 * (NE + i) + 2]; d = HAS[4 * (NE + i) + 3]; var A1 = i < NA, B1 = !A1 && i < NB; L = A1 ? .42 + .88 * Math.pow(a, 1.4) : B1 ? .22 + .34 * a : .55 + .8 * a; u = (t / L + b) % 1; T = u * L; if (T > t) continue; var o2 = tou(T), P = coup(t - T) * F * Math.min(1.45, o2); if (o2 < .05) continue;
    if (A1) { /* gerbe : elle part de l'arriere, monte et retombe en eventail */ x = -.35 - .40 * d - v * (.20 + .44 * c) * T; z = mi * (.04 + (d - .30) * 3.0 * T); y = 4.9 * L * (.86 + .30 * d) * P * T - 4.9 * T * T; r = (i % 6 ? .008 + .010 * b : .018 + .022 * c) * (1 - .4 * u); }
    else if (B1) { /* rideau : tout le long du bord qui mord, surtout sous le vent */ var g = i % 4 ? mi : -mi; x = .42 - 1.05 * d - v * (.22 + .40 * c) * T; z = g * (.17 + (.7 + 2.9 * c) * P * T); y = .02 + (1.3 + 2.6 * b * a) * P * T - 4.9 * T * T; r = (.007 + .014 * d * d) * (1 - .4 * u); }
    else { /* brume : tres fine, freinee par l'air, elle traine derriere lui */ x = -.45 - .4 * d - v * (.50 + .45 * c) * T; z = mi * (.05 + (d - .30) * 1.9 * Math.pow(T, .8)); y = (.12 + 1.05 * a * c) * P * (1 - Math.exp(-4 * T)) - .32 * T * T; r = (.006 + .009 * d) * (1 - .7 * u); }
    y += bas(x, z, h0); r *= Math.min(1, u * 10); if (r < .002) continue; var r0 = r; r = taille(r, i); if (!r) continue; var f1 = Math.min(1, r0 / r); f1 *= f1; var gros = A1 && !(i % 6); X = gros ? OCT : TET; W = gros ? FAC : FAT; Y = A1 || B1 ? 1.5 : 1.2; Z = A1 || B1 ? 1 : .97;
    for (j = 0; j < W.length; j++) for (var o = 0; o < 3; o++) { var n3 = X[W[j][o]]; pt(x + n3[0] * r * Y, y + n3[1] * r, z + n3[2] * r, n3[0] * f1, n3[1] * f1 + 1 - f1, n3[2] * f1, Z); } }
  if (k) m.set(tab.subarray(0, k)); else m.n = 0; }

/* ---- reglages, dans l'objet et dans la scene ---- */
var CUR = [['vlarg', 'Largeur de la voile', 200, 1500, 10, 'cm'], ['vlig', 'Longueur des lignes', 300, 2500, 10, 'cm'], ['vinc', 'Inclinaison de l\'aile', 0, 90, 5, '°']];
function champs(f) { f.push({ type: 'choice', label: 'Voile', key: 'voile', options: choix(PVH) }); if (PVH.voile !== 'sans') { CUR.forEach(function (c) { f.push({ type: 'slider', label: c[1], key: c[0], min: c[2], max: c[3], step: c[4], unit: c[5] }); }); f.push({ type: 'choice', label: 'Texte lisible', key: 'vretour', options: [{ id: 0, l: 'De face' }, { id: 1, l: 'De dos' }] }); } f.push({ type: 'choice', label: 'Le surfeur regarde', key: 'miroir', options: [{ id: 0, l: 'À droite' }, { id: 1, l: 'À gauche' }] }); }
function panneau() {
  var it = null; try { it = MODE === 'scene' && SCENE.sel >= 0 ? SCENE.instances[SCENE.sel] : null; } catch (e) {} var d = document.getElementById('scnChoisi'); if (!d || !est(it)) return; var p = it.params, B = document.createElement('div'); B.id = 'kiteUI'; B.style.cssText = 'margin-top:7px;padding-top:7px;border-top:1px solid var(--ln);display:grid;gap:6px;';
  var li = function (t) { var l = document.createElement('label'); l.style.cssText = 'display:flex;align-items:center;gap:8px;font-size:11px;'; l.appendChild(document.createTextNode(t)); B.appendChild(l); return l; };
  var fait = function (ui) { try { undoSchedule(); } catch (e) {} try { bpoAutoSaveSoon(); } catch (e) {} try { BPO_ambiance.relit(); } catch (e) {} if (ui) buildSceneUI(); try { build(); DIRTY = true; WGL.render(); drawGizov(); } catch (e) {} };
  var liste = function (t, O, k) { var s = document.createElement('select'); s.style.cssText = 'flex:1;min-width:0;height:28px;font:600 12px system-ui;border-radius:6px;border:1px solid var(--ln);background:var(--p2);color:var(--tx);padding:0 6px;'; O.forEach(function (o) { var x = document.createElement('option'); x.value = o.id; x.textContent = o.l; s.appendChild(x); }); s.value = p[k] == null ? O[0].id : p[k]; s.onchange = function () { p[k] = typeof O[0].id === 'number' ? +s.value : s.value; if (k === 'voile') hisse(p); fait(1); }; li(t).appendChild(s); };
  liste('Voile', choix(p), 'voile');
  if (p.voile !== 'sans') { CUR.forEach(function (c) { var l = li(c[1]), r = document.createElement('input'), v = document.createElement('span'); r.type = 'range'; r.min = c[2]; r.max = c[3]; r.step = c[4]; r.value = p[c[0]] == null ? c[0] === 'vinc' ? INC : PVH[c[0]] : p[c[0]]; r.style.cssText = 'flex:1;min-width:0;'; v.style.cssText = 'width:52px;text-align:right;font-variant-numeric:tabular-nums;'; var e = function () { v.textContent = c[5] === '°' ? r.value + '°' : (r.value / 100).toFixed(1).replace('.', ',') + ' m'; }; e(); r.oninput = e; r.onchange = function () { p[c[0]] = +r.value; fait(); }; l.appendChild(r); l.appendChild(v); }); liste('Texte lisible', [{ id: 0, l: 'De face' }, { id: 1, l: 'De dos' }], 'vretour'); }
  liste('Le surfeur regarde', [{ id: 0, l: 'À droite' }, { id: 1, l: 'À gauche' }], 'miroir'); d.appendChild(B); }

/* ---- branchement ---- */
function sig(it) { if (!est(it) || it.params.voile === 'sans') return ''; var P = it.params.voileP, f = P ? P.params && P.params.police : DEFAUT.police; try { return '|kt' + (BPO_lettrage.FONTS[f] || !f ? 1 : 0); } catch (e) { return ''; } }
function branche() { if (branche.fait || typeof G.buildVehicule !== 'function' || typeof G.buildSceneUI !== 'function' || typeof PVH === 'undefined') return; branche.fait = 1; try { ASSET_SIGS.push(sig); } catch (e) {}
  var b0 = G.buildVehicule; G.buildVehicule = function () { var k = PVH.type === 'bateau' && PVH.modele === ID, c = PVH.conducteur, D; if (!k) return b0.apply(this, arguments); PVH.conducteur = 0; /* le surfeur est dans le modele : pas de conducteur en plus */ try { D = b0.apply(this, arguments); } finally { PVH.conducteur = c; } if (VH_CACHE[ID] && VH_CACHE[ID].ready) try { var n = FC.length; voile(); D = cadre(D, n); } catch (e) { console.warn('[kitesurf]', e); } return D; };
  var u0 = G.buildSceneUI; G.buildSceneUI = function () { var r = u0.apply(this, arguments); try { panneau(); } catch (e) { console.warn('[kitesurf] panneau', e); } return r; }; }
G.BPO_kitesurf = { est: est, coque: COQUE, allure: allure, ecume: ecume, vise: vise, champs: champs, ID: ID, hisse: hisse };
document.addEventListener('DOMContentLoaded', branche); addEventListener('load', branche); if (document.readyState !== 'loading') branche();
})(window);
