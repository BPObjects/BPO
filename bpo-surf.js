/* BPO - SURFEUR (31/12/2026). Modele vhbat-08 du catalogue des vehicules, type bateau : il flotte et suit un trace comme le kitesurf.
   Dans le decor « Bord de mer », une VAGUE se leve sous lui et l'accompagne (params.vague, en cm ; 0 : aucune). Sa forme est dans bpo-ambiance.js
   (vagueJ et son double dans le shader de la mer) ; ici : sa place, les virages du surfeur sur sa pente, le sillage, les gerbes et la mousse.
   Tout se deduit de l'horloge : un film refait donne les memes images.
   Repere du modele, en metres : avant vers +x, haut vers +y, le surfeur regarde vers +z (-z en miroir) ; la crete est dans son dos, le creux devant lui. */
(function (G) {
'use strict';
var ID = 'vhbat-08', DEG = 180 / Math.PI, COQUE = [-.95, 0, -.27, .95, 1.35, .27], HAUT = 180, BIAIS = .20;
function est(it) { return !!(it && !it.group && it.mode === 'vehicule' && it.params && it.params.modele === ID); }
function hauteur(it) { var v = it.params.vague; return Math.max(0, v == null ? HAUT : +v || 0) / 100; }
function sens(it) { return it.params.miroir ? -1 : 1; }
function pas(a, b, x) { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }

/* ---- il monte et descend la pente : ecart vers le creux (m), sa vitesse, son acceleration ---- */
var S = [[.62, .88, 0], [.26, 1.63, 1.1]];
function ecart(t, k) { var o = [0, 0, 0]; S.forEach(function (s) { var a = s[1] * t + s[2]; o[0] += s[0] * Math.sin(a); o[1] += s[0] * s[1] * Math.cos(a); o[2] -= s[0] * s[1] * s[1] * Math.sin(a); }); return o.map(function (v) { return v * k; }); }
function ampleur(it) { return .45 + .55 * Math.min(1, hauteur(it) / 1.5); }
/* appele par bpo-roule.js a chaque pose : q.x, q.z, q.cap sont ceux du trace ; on garde la place de la vague avant d'en ecarter le surfeur */
function allure(q, t, it) { var m = sens(it), f = pas(0, 3, t), E = ecart(t, ampleur(it) * f), c = Math.cos(q.cap), s = Math.sin(q.cap), v = Math.max(3, q.v || 0); q.sx = q.x; q.sz = q.z; q.x -= s * E[0] * m; q.z += c * E[0] * m;
  q.ry -= Math.atan2(E[1] * m, v) * 1.5 * DEG; q.rx = (q.rx || 0) + m * E[2] * 15; q.rz = (q.rz || 0) + 1.6 * Math.sin(t * 2.1) + 1.1 * Math.sin(t * 3.7 + 1); return q; }
function encours(it) { var A = G.BPO_hanim; return A && (A.joue() || A.etat().t > 0) && G.BPO_roule ? BPO_roule.pose(it) : null; }
/* place de la vague : [x, z, direction de la crete x, z, hauteur, cote du creux]. Le surfeur descend un peu en travers */
function vague(it, M) { var h = hauteur(it); if (h < .05) return null; var q = encours(it), m = sens(it), x = M[12], z = M[14], c, s, l; if (q && q.sx != null) { x = q.sx; z = q.sz; c = Math.cos(q.cap); s = Math.sin(q.cap); } else { l = Math.hypot(M[0], M[2]) || 1; c = M[0] / l; s = M[2] / l; }
  var a = -BIAIS * m; return [x, z, c * Math.cos(a) - s * Math.sin(a), s * Math.cos(a) + c * Math.sin(a), h, m]; }

/* ---- sillage, gerbes, mousse et embruns ---- */
var NS = 900, NR = 1500, NM = 2000, NL = 700, HEX = [0, 1, 2, 3, 4, 5].map(function (i) { return [Math.cos(i * Math.PI / 3), Math.sin(i * Math.PI / 3)]; });
var OCT = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 0], [0, 0, -1]], FAC = [[0, 1, 2], [2, 1, 3], [3, 1, 5], [5, 1, 0], [2, 4, 0], [3, 4, 2], [5, 4, 3], [0, 4, 5]], TET = [[.94, -.33, 0], [-.47, -.33, .82], [-.47, -.33, -.82], [0, 1, 0]], FAT = [[0, 3, 1], [1, 3, 2], [2, 3, 0], [0, 1, 2]];
var HAS = (function () { var s = 19660101, a = new Float32Array(4 * (NS + NR + NM + NL)); for (var i = 0; i < a.length; i++) { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0; a[i] = ((s ^ s >>> 14) >>> 0) / 4294967296; } return a; })();
var tab = new Float32Array((NS * 18 + (NR + NM + NL) * 24) * 13);
/* vues de loin, les gouttes passent sous la taille d'un point d'ecran : elles s'allumaient et s'eteignaient d'une image a l'autre (AL, 01/01/2027 : « des petits flashs »).
   Alors moins de gouttes, jamais plus fines qu'un point, pour la meme eau a l'ecran ; eclairees comme une brume, sans facettes. */
var PT = 0; function regard(M) { try { var c = WGL.cam, s = Math.sin(c.ph), x = (c.tx || 0) + c.r * s * Math.sin(c.th), y = (c.ty || 0) + c.r * Math.cos(c.ph), z = (c.tz || 0) + c.r * s * Math.cos(c.th), e = document.getElementById('glcv'), h = e && e.clientHeight || 700; PT = .62 * 1.03 * Math.hypot(x - M[12], y - M[13], z - M[14]) / h; } catch (e) { PT = 0; } }
function taille(r, i) { if (r >= PT) return r; var q = r * r / (PT * PT) - i * .6180339887 % 1; return q <= 0 ? 0 : PT * Math.min(1, q * 7 + .5); }
/* M : place du moment, houle comprise ; eau(x, z) : hauteur de la mer ; m : la maille du moteur ; o : { vg : la vague, forme(vg, x, z) : sa hauteur, te : horloge de la mer } */
function ecume(it, M, eau, m, ras, o) {
  var q = encours(it), roule = !!(q && (q.v || 0) > .6), vg = o.vg, mi = sens(it), t = roule ? G.BPO_hanim._J.t : o.te, v = roule ? q.v : vg ? 5 : 0, k = 0, i, j; if (v < .6) { m.n = 0; return; }
  var f = roule ? pas(0, 3, t) : 0, am = ampleur(it) * f, cx, cz, x0, z0; if (q && q.sx != null) { cx = Math.cos(q.cap); cz = Math.sin(q.cap); x0 = q.sx; z0 = q.sz; } else { var l = Math.hypot(M[0], M[2]) || 1; cx = M[0] / l; cz = M[2] / l; x0 = M[12]; z0 = M[14]; }
  var nx = -cz * mi, nz = cx * mi, F = Math.min(1, v / 5), niv = eau(x0, z0) - (vg ? o.forme(vg, x0, z0) : 0), mer = function (x, z) { return niv + (vg ? o.forme(vg, x, z) : 0); };
  /* du monde vers le modele : M tourne et deplace, sans echelle */
  var put = function (X, Y, Z, a, b, c, g) { X -= M[12]; Y -= M[13]; Z -= M[14]; tab[k] = M[0] * X + M[1] * Y + M[2] * Z; tab[k + 1] = M[4] * X + M[5] * Y + M[6] * Z; tab[k + 2] = M[8] * X + M[9] * Y + M[10] * Z; tab[k + 3] = M[0] * a + M[1] * b + M[2] * c; tab[k + 4] = M[4] * a + M[5] * b + M[6] * c; tab[k + 5] = M[8] * a + M[9] * b + M[10] * c; tab[k + 6] = g * .96; tab[k + 7] = g * .99; tab[k + 8] = g; tab[k + 9] = tab[k + 10] = tab[k + 11] = 0; tab[k + 12] = .85; k += 13; };
  regard(M); var goutte = function (X, Y, Z, r, gros, et) { var r0 = r; r = taille(r, i); if (!r) return; var f1 = Math.min(1, r0 / r); f1 *= f1; var P = gros ? OCT : TET, W = gros ? FAC : FAT; for (var a = 0; a < W.length; a++) for (var b = 0; b < 3; b++) { var n = P[W[a][b]]; put(X + n[0] * r, Y + n[1] * r * et, Z + n[2] * r, n[0] * f1, n[1] * f1 + 1 - f1, n[2] * f1, 1); } };
  var a, b, c, d, L, u, T, E, X, Y, Z, r, p, n0 = 0, lire = function () { a = HAS[n0]; b = HAS[n0 + 1]; c = HAS[n0 + 2]; d = HAS[n0 + 3]; n0 += 4; };
  /* 1. sillage : l'ecume reste ou la planche est passee, en S */
  for (i = 0; i < NS; i++) { lire(); L = 1 + 1.9 * a; u = (t / L + b) % 1; T = u * L; if (roule && T > t) continue; E = ecart(t - T, am)[0]; var co = i % 3 ? (i & 1 ? 1 : -1) : 0, la = E + co * (.08 + .20 * Math.pow(T, .8)) + (d - .5) * (.14 + .26 * T), re = -.35 - v * T - .4 * c; X = x0 + cx * re + nx * la; Z = z0 + cz * re + nz * la; r = (.010 + .040 * c * c) * F * Math.pow(1 - u, .7) * Math.min(1, u * 9); if (r < .004 || !(r = taille(r, i))) continue; Y = eau(X, Z) + .012; var px = (mer(X + .15, Z) - mer(X - .15, Z)) / .3, pz = (mer(X, Z + .15) - mer(X, Z - .15)) / .3, pl = Math.hypot(px, 1, pz), bord = function (h) { put(X + h[0] * r * 1.5, Y + (px * h[0] + pz * h[1]) * r * 1.5, Z + h[1] * r * 1.5, -px / pl, 1 / pl, -pz / pl, .93); };
    for (j = 0; j < 6; j++) { put(X, Y, Z, -px / pl, 1 / pl, -pz / pl, .97); bord(HEX[(j + 1) % 6]); bord(HEX[j]); } }
  /* 2. gerbe : la planche ecarte l'eau vers l'exterieur du virage, d'autant plus haut qu'il est appuye */
  for (i = 0; i < NR; i++) { lire(); L = .35 + .75 * Math.pow(a, 1.3); u = (t / L + b) % 1; T = u * L; if (roule && T > t) continue; E = ecart(t - T, am); var ap = roule ? Math.min(1.5, Math.abs(E[2]) / .62) : .55, si = roule ? (E[2] > 0 ? -1 : 1) : -1; if (i % 5 === 0) { si = -si; ap *= .4; } p = (.22 + ap) * F; if (p * (1.2 - .5 * c) < .22 && i % 3) continue;
    re = -.25 - .65 * d - v * T * (.40 + .45 * c); la = E[0] + si * (.17 + (.5 + 2.3 * c) * p * T); X = x0 + cx * re + nx * la; Z = z0 + cz * re + nz * la; Y = mer(x0 + cx * (-.6 - v * T * .4) + nx * E[0], z0 + cz * (-.6 - v * T * .4) + nz * E[0]) + (1.2 + 3.0 * b * (1 - .5 * d)) * p * T - 4.9 * T * T; r = (i % 7 ? .006 + .010 * d : .011 + .012 * c) * (1 - .4 * u) * Math.min(1, u * 10); if (r < .002 || Y < mer(X, Z) - .05) continue; goutte(X, Y, Z, r, !(i % 7), 1.35); }
  /* 3. la vague a deja casse derriere lui : mousse qui bouillonne, puis 4. embruns que le vent arrache a la crete */
  if (vg) { var ux = vg[2], uz = vg[3], wx = -uz * vg[5], wz = ux * vg[5], H = vg[4], dans = function (U, W) { X = vg[0] + ux * U + wx * W; Z = vg[1] + uz * U + wz * W; };
    for (i = 0; i < NM; i++) { lire(); L = .5 + .7 * a; u = (t / L + b) % 1; T = u * L; var cyc = Math.floor(t / L + b), g = (Math.sin(cyc * 12.9898 + i * 78.233) * 43758.5453) % 1; g = g < 0 ? g + 1 : g; var U = -2.6 - 19 * Math.pow(c, 1.35) + .4 * T, W = -2.3 + 4.6 * g * (.45 + .55 * pas(-2, -10, U)) + .9 * T; dans(U, W); p = Math.min(1, H / 1.6) * pas(-2, -5, U) * pas(-23, -14, U); Y = mer(X, Z) - .03 + ((1.0 + 2.2 * d * d) * T - 4.9 * T * T) * p; var gr = i % 9 === 0; r = (gr ? .016 + .024 * d * d : .006 + .013 * d) * p * Math.min(1, u * 8) * Math.min(1, (1 - u) * 5); if (r < .003) continue; goutte(X, Y, Z, r, gr, 1); }
    for (i = 0; i < NL; i++) { lire(); L = .7 + 1.0 * a; u = (t / L + b) % 1; T = u * L; U = -8 + 15 * c; dans(U, -1.55 - (.4 + 1.7 * d) * T); X -= ux * T * .8; Z -= uz * T * .8; p = Math.min(1, H / 1.6) * pas(7, 2, U); dans2(U); r = (.005 + .010 * d * d) * p * Math.min(1, u * 6) * (1 - u); if (r < .002) continue; goutte(X, Y0 + .05 + (.5 + 1.1 * b) * T * p - 1.1 * T * T * p, Z, r, 0, 1.1); } }
  function dans2(U) { Y0 = mer(vg[0] + ux * U - wx * 1.5, vg[1] + uz * U - wz * 1.5); } var Y0;
  if (k) m.set(tab.subarray(0, k)); else m.n = 0; }

/* ---- reglages, dans l'objet et dans la scene ---- */
function champs(f) { if (PVH.vague == null) PVH.vague = HAUT; f.push({ type: 'slider', label: 'Hauteur de la vague', key: 'vague', min: 0, max: 300, step: 10, unit: 'cm' }); f.push({ type: 'choice', label: 'Le surfeur regarde', key: 'miroir', options: [{ id: 0, l: 'À droite' }, { id: 1, l: 'À gauche' }] }); }
function panneau() {
  var it = null; try { it = MODE === 'scene' && SCENE.sel >= 0 ? SCENE.instances[SCENE.sel] : null; } catch (e) {} var d = document.getElementById('scnChoisi'); if (!d || !est(it)) return; var p = it.params, B = document.createElement('div'); B.id = 'surfUI'; B.style.cssText = 'margin-top:7px;padding-top:7px;border-top:1px solid var(--ln);display:grid;gap:6px;';
  var li = function (t) { var l = document.createElement('label'); l.style.cssText = 'display:flex;align-items:center;gap:8px;font-size:11px;'; l.appendChild(document.createTextNode(t)); B.appendChild(l); return l; };
  var fait = function () { try { undoSchedule(); } catch (e) {} try { bpoAutoSaveSoon(); } catch (e) {} try { BPO_ambiance.relit(); } catch (e) {} try { build(); DIRTY = true; WGL.render(); drawGizov(); } catch (e) {} };
  var l = li('Hauteur de la vague'), r = document.createElement('input'), v = document.createElement('span'); r.type = 'range'; r.min = 0; r.max = 300; r.step = 10; r.value = Math.round(hauteur(it) * 100); r.style.cssText = 'flex:1;min-width:0;'; v.style.cssText = 'width:52px;text-align:right;font-variant-numeric:tabular-nums;'; var e = function () { v.textContent = (r.value / 100).toFixed(1).replace('.', ',') + ' m'; }; e(); r.oninput = function () { p.vague = +r.value; e(); try { WGL.render(); } catch (x) {} }; r.onchange = fait; l.appendChild(r); l.appendChild(v);
  var s = document.createElement('select'); s.style.cssText = 'flex:1;min-width:0;height:28px;font:600 12px system-ui;border-radius:6px;border:1px solid var(--ln);background:var(--p2);color:var(--tx);padding:0 6px;'; [[0, 'À droite'], [1, 'À gauche']].forEach(function (o) { var x = document.createElement('option'); x.value = o[0]; x.textContent = o[1]; s.appendChild(x); }); s.value = p.miroir ? 1 : 0; s.onchange = function () { p.miroir = +s.value; fait(); }; li('Le surfeur regarde').appendChild(s); d.appendChild(B); }

/* ---- branchement ---- */
function branche() { if (branche.fait || typeof G.buildVehicule !== 'function' || typeof G.buildSceneUI !== 'function' || typeof PVH === 'undefined') return; branche.fait = 1;
  var b0 = G.buildVehicule; G.buildVehicule = function () { var c = PVH.conducteur; if (PVH.type !== 'bateau' || PVH.modele !== ID) return b0.apply(this, arguments); PVH.conducteur = 0; /* le surfeur est dans le modele */ try { return b0.apply(this, arguments); } finally { PVH.conducteur = c; } };
  var u0 = G.buildSceneUI; G.buildSceneUI = function () { var r = u0.apply(this, arguments); try { panneau(); } catch (e) { console.warn('[surfeur] panneau', e); } return r; }; }
G.BPO_surf = { est: est, coque: COQUE, allure: allure, vague: vague, ecume: ecume, champs: champs, ID: ID };
document.addEventListener('DOMContentLoaded', branche); addEventListener('load', branche); if (document.readyState !== 'loading') branche();
})(window);
