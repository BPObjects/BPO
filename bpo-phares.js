/* BPO - PHARES ET FEUX DES VEHICULES (31/12/2026, AL : « des phares aux vehicules quand la nuit tombe »).
   Des que les lampadaires du decor s'allument (uLamp), chaque vehicule de la scene eclaire devant lui et montre ses feux rouges.
   TABLE : par paquet, x y z du phare puis du feu arriere, en metres, du cote z > 0 ; l'autre cote en miroir ; z = 0 : une seule optique (motos).
   Produite par CODE/phares/outils (planches de face et de dos). Ici : ou sont les optiques, le reglage, les lampes du rendu photo.
   Le dessin est dans bpo-ambiance.js (FS_PHARE, FS_FEU) : une seule passe pour tous les vehicules, rien de plus le jour.
   params.phares === 'non' : eteints. Cle absente : automatiques. */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_phares) return;
var TABLE = {
  'vhbus-01': [5.94, 0.63, 1.02, -6.05, 0.85, 0.84],
  'vhbus-02': [6.1, 1.17, 1.02, -6.09, 1.69, 0.79],
  'vhbus-03': [6.4, 0.91, 0.96, -6.74, 1.49, 1.29],
  'vhcar-01': [2.22, 0.63, 0.6, -2.32, 0.79, 0.59],
  'vhcar-02': [1.94, 0.66, 0.59, -1.94, 0.83, 0.73],
  'vhcar-03': [2.13, 0.68, 0.58, -2.16, 0.79, 0.64],
  'vhcar-04': [2.05, 0.69, 0.57, -2.1, 0.81, 0.67],
  'vhcar-05': [1.8, 0.75, 0.65, -1.96, 0.84, 0.58],
  'vhcar-06': [1.79, 0.67, 0.6, -1.86, 0.88, 0.61],
  'vhcar-07': [1.85, 0.66, 0.61, -1.49, 1.14, 0.66],
  'vhcar-08': [1.83, 0.69, 0.55, -1.88, 0.85, 0.6],
  'vhcar-09': [2.24, 0.83, 0.65, -2.21, 0.92, 0.73],
  'vhcar-10': [2.26, 0.72, 0.66, -2.37, 0.93, 0.69],
  'vhcar-11': [1.82, 0.66, 0.57, -1.8, 0.71, 0.65],
  'vhcar-12': [2.08, 0.84, 0.69, -2.18, 0.93, 0.69],
  'vhcar-13': [1.77, 0.68, 0.65, -1.71, 0.79, 0.69],
  'vhcar-14': [2.1, 0.93, 0.67, -2.22, 1.02, 0.78],
  'vhcar-15': [1.75, 0.73, 0.8, -1.89, 0.87, 0.81],
  'vhcar-18': [2, 0.65, 0.62, -2.12, 0.84, 0.56],
  'vhcar-19': [1.67, 0.85, 0.64, -1.75, 1.01, 0.68],
  'vhcar-20': [1.86, 0.54, 0.62, -1.91, 0.66, 0.71],
  'vhmot-01': [0.62, 0.92, 0, -1.08, 0.79, 0],
  'vhmot-02': [0.45, 0.98, 0, -0.78, 0.73, 0],
  'vhmot-03': [0.67, 0.9, 0, -0.78, 0.93, 0],
  'vhtrk-01': [8.17, 0.83, 0.91, -8.24, 0.77, 0.84],
  'vhtrk-02': [7.93, 0.83, 0.91, -8.01, 0.72, 0.78],
  'vhtrk-03': [2.87, 0.73, 0.84, -2.64, 0.65, 0.84],
  'vhtrk-04': [8.42, 0.97, 1.02, -8.28, 1.12, 1.02],
  'vhtrk-05': [4.1, 0.87, 1.05, -3.45, 0.95, 1.13],
  'vhtrk-06': [8.46, 0.85, 0.84, -7.95, 0.69, 1],
  'vhtrk-07': [2.89, 0.81, 0.6, -2.93, 0.77, 0.82],
  'vhtrk-08': [4.54, 1.01, 1.05, -4.68, 0.61, 1.06],
  'vhtrk-09': [-3.19, 0.33, 0.46, 2.98, 0.57, 0.9],
  'vhtrk-10': [2.42, 0.8, 0.71, -2.24, 1.01, 0.81],
  'vhtrk-11': [1.93, 0.97, 0.76, -2.17, 1.23, 0.84],
  'vhtrk-12': [2.02, 1.03, 0.58, -2.08, 0.9, 0.81]
};
var nuit = 0;
function modele(p) { var id = p && p.modele; if (TABLE[id]) return id; if (id && typeof VH_ID_OK !== 'undefined' && VH_ID_OK.test(id)) return null; try { id = VH_TYPES[p.type][0].id; } catch (e) { return null; } return TABLE[id] ? id : null; }
function aPhares(it) { return !!(it && !it.group && it.mode === 'vehicule' && it.params && modele(it.params)); }
/* optiques d'un vehicule, dans le repere du monde. m : sa matrice (colonnes) */
function pose(it, m) {
  var t = TABLE[modele(it.params)], p = function (x, y, z) { return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; },
      n = function (a, s) { var l = Math.hypot(m[a], m[a + 1], m[a + 2]) || 1; return [m[a] / l * s, m[a + 1] / l * s, m[a + 2] / l * s]; }, s = t[0] > 0 ? 1 : -1;
  return { a: p(t[0], t[1], 0), g: t[2], r: p(t[3], t[4], 0), k: t[5], d: n(0, s), c: n(8, 1), h: n(4, 1), sol: p(t[0], 0, 0) }; }
/* S : les objets de la vue ({ it, m, mh }) ; les plus proches de l'oeil d'abord */
function liste(S, mul, eye) { var L = []; S.forEach(function (e) { var i = e.it, m = e.fl && e.mh || e.m; if (!m) return;
    if (i.group) (function va(C, M) { (C || []).forEach(function (c) { if (!c || !(c.group || aPhares(c))) return; var q; try { q = mul(M, scnModel(c)); } catch (x) { return; } if (c.group) va(c.children, q); else if (c.params.phares !== 'non') L.push(pose(c, q)); }); })(i.children, m);
    else if (aPhares(i) && i.params.phares !== 'non') L.push(pose(i, m)); });
  L.forEach(function (p) { p.l = Math.hypot(p.a[0] - eye[0], p.a[1] - eye[1], p.a[2] - eye[2]); }); return L.sort(function (p, q) { return p.l - q.l; }); }
/* rendu photo : le moteur ne connait que des lampes rondes ; deux devant le vehicule, une rouge derriere */
function photo() { var o = []; if (!(nuit > .3) || typeof SCENE === 'undefined') return o; var mu = function (A, B) { var r = [], i, j, k; for (j = 0; j < 4; j++) for (i = 0; i < 4; i++) { var s = 0; for (k = 0; k < 4; k++) s += A[k * 4 + i] * B[j * 4 + k]; r.push(s); } return r; };
  var K = WGL.cam, E = liste(SCENE.instances.map(function (i) { return { it: i, m: scnModel(i) }; }), mu, [K.tx || 0, K.ty || 0, K.tz || 0]).slice(0, 6);
  E.forEach(function (p) { [[2.2, 9], [6.5, 16]].forEach(function (q) { o.push({ pos: [0, 1, 2].map(function (k) { return p.a[k] + p.d[k] * q[0] + p.h[k] * .25; }), radius: .12, color: [1, .9, .74], intensity: q[1] * nuit }); });
    o.push({ pos: [0, 1, 2].map(function (k) { return p.r[k] - p.d[k] * .5; }), radius: .1, color: [1, .05, .03], intensity: 1.6 * nuit }); }); return o; }

/* reglage, dans la carte du vehicule choisi */
function panneau() { var it = MODE === 'scene' && SCENE && SCENE.instances && SCENE.sel >= 0 ? SCENE.instances[SCENE.sel] : null, d = document.getElementById('scnChoisi'); if (!d || !aPhares(it)) return;
  var L = document.createElement('label'), S = document.createElement('select'); L.id = 'pharesUI'; L.style.cssText = 'margin-top:7px;padding-top:7px;border-top:1px solid var(--ln);display:flex;align-items:center;gap:8px;font-size:11px;font-weight:600;'; L.appendChild(document.createTextNode('Phares'));
  S.style.cssText = 'flex:1;height:28px;font:600 12px system-ui;border-radius:6px;border:1px solid var(--ln);background:var(--p2);color:var(--tx);padding:0 6px;'; [['auto', 'Allumés la nuit'], ['non', 'Éteints']].forEach(function (o) { var x = document.createElement('option'); x.value = o[0]; x.textContent = o[1]; S.appendChild(x); });
  S.value = it.params.phares === 'non' ? 'non' : 'auto'; S.onchange = function () { if (S.value === 'non') it.params.phares = 'non'; else delete it.params.phares; try { scnRegle(it, ['phares']); } catch (e) {} try { undoSchedule(); } catch (e) {} try { bpoAutoSaveSoon(); } catch (e) {} try { BPO_ambiance.relit(); } catch (e) {} };
  L.appendChild(S); d.appendChild(L); }
var T = {
  "Phares": "Headlights|Faros|Fari|Scheinwerfer|Faróis|Fényszórók|车灯|ヘッドライト|हेडलाइट|Фары|Фари|المصابيح الأمامية|Reflektory|Forlygter|Strålkastare|Frontlys|Ajovalot|Faruri",
  "Allumés la nuit": "On at night|Encendidos de noche|Accesi di notte|Nachts an|Acesos à noite|Éjjel bekapcsolva|夜间开启|夜間に点灯|रात में चालू|Включены ночью|Увімкнені вночі|مضاءة ليلاً|Włączone nocą|Tændt om natten|Tända på natten|På om natten|Päällä yöllä|Aprinse noaptea",
  "Éteints": "Off|Apagados|Spenti|Aus|Apagados|Kikapcsolva|关闭|消灯|बंद|Выключены|Вимкнені|مطفأة|Wyłączone|Slukket|Släckta|Av|Pois päältä|Stinse"
};
var LG = ['en', 'es', 'it', 'de', 'pt', 'hu', 'zh', 'ja', 'hi', 'ru', 'uk', 'ar', 'pl', 'da', 'sv', 'no', 'fi', 'ro'], X = window.BPO_I18N_EXT = window.BPO_I18N_EXT || {};
Object.keys(T).forEach(function (fr) { var d = X[fr] || (X[fr] = {}); T[fr].split('|').forEach(function (v, i) { if (d[LG[i]] === undefined) d[LG[i]] = v; }); });
function branche() { if (branche.fait || typeof window.buildSceneUI !== 'function') return; branche.fait = 1; var u0 = window.buildSceneUI; window.buildSceneUI = function () { var r = u0.apply(this, arguments); try { panneau(); } catch (e) { console.warn('[phares]', e); } return r; }; }
window.BPO_phares = { liste: liste, photo: photo, nuit: function (v) { nuit = v; }, _T: TABLE };
document.addEventListener('DOMContentLoaded', branche); addEventListener('load', branche); if (document.readyState !== 'loading') branche();
})();
