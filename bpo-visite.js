/* BPO - PETITE INTRO DE L'ARRIVEE (30/12/2026, demande d'AL) : sur la scene vide du bord de mer, des objets se dessinent au trait et
   changent de cotes, et une ligne de repere orange les relie aux vrais boutons (catalogue, reglages, heure, oeil). Une quinzaine de secondes.
   PUIS (demande d'AL, 30/12) « Ma bibliotheque » se deplie a sa place, une fleche y prend une table et la glisse dans la scene ; huit secondes.
   Au telephone, ou l'on ne glisse pas, un doigt touche « Ajouter a la scene ». Le volet et ses fiches sont dessines : la vraie bibliotheque
   ne s'ouvre pas, et celle d'un nouveau venu est vide.
   REGLES
   - a chaque arrivee par bpo-arrivee.js (demande d'AL, 30/12) ; apres le film et apres les portes de l'accueil, jamais par-dessus.
     On la revoit par Tutoriels, « Revoir l'intro » ;
   - elle ne prend aucun clic, sauf « Passer » : toucher l'app l'arrete, et le geste fait ce qu'il devait faire ;
   - elle ne touche ni a la scene ni aux reglages : les objets sont des traits sur un canvas ; l'heure bouge en memoire et revient ou elle etait ;
   - un bouton absent ou couvert saute son etape ; a moins de trois etapes (ancienne disposition), pas d'intro ;
   - « animations reduites » : dessins finis, heure fixe, simples fondus.
   Textes : le francais ici, les 18 autres langues dans data/visite/textes.json. Dessine dans une racine fantome, comme l'accueil. */
(function () {
'use strict';
var W = window, D = document, R = D.documentElement;
if (W.BPO_visite || W.BPO_BRIQUE || W.BPO_OLD_ENGINE || !R.attachShadow || !W.fetch || !W.Promise) return;
var OR = '#ff8a3d', IV = '#f4f4f1', DUREE = 3100, TX = null, lgTX = 'fr', J = null, veille = 0;

function el(i) { return D.getElementById(i); }
function tel() { return R.classList.contains('tel'); }
function calme() { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }

/* ---- textes ---- */
function langue() { var l = typeof W.LANG === 'string' ? W.LANG : 'fr'; return l; }
function textes() {
  var l = langue(); if (l === 'fr') { TX = null; lgTX = 'fr'; return Promise.resolve(); }
  if (l === lgTX) return Promise.resolve();
  return fetch('data/visite/textes.json?v=20261230b').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (T) { TX = T[l] || T.en; lgTX = T[l] ? l : 'en'; }, function () { TX = null; lgTX = 'fr'; });
}
function t(k) { var s = TX && TX[k]; return s || k.replace(/'/g, '\u2019').replace(/-(?=(le|en)\b)/g, '-\u2060').replace(/ ([:?!])/g, '\u00a0$1'); }

/* ---- etapes : texte, dessin, bouton sur ordinateur, bouton au telephone ---- */
var ETAPES = [
  ['Configurez un immeuble ou une maison.', immeuble, '#ckR-batiment', '#telOng [data-o=cat]'],
  ["Escalier, fenêtre, mur : réglez chaque cote.", escalier, '#ckR-construction', '#telOng [data-o=reg]'],
  ['Meublez : tables, armoires, cuisines.', table, '#ckR-mobilier', '#telOng [data-o=cat]'],
  ["Changez l'heure, le temps et le décor.", null, '#amb-h', '#amb-h'],
  ["L'œil : une photo, un film, ou une question à BPO.", photo, '#ckOeil', '#ctOeil'],
  ['Ma bibliothèque garde vos objets.', biblio, '#ckR-biblio', '#telOng [data-o=lib]', [8600, 6200]]
];
/* les textes suivants de la derniere etape : a partir de quelle part du temps (ordinateur, telephone), puis le texte de chacun */
var SUITE = [[[.36, .19], 'Prenez-en un, glissez-le dans la scène.', "Touchez « {b} » : l'objet s'y pose."], [[.76, 1], 'Lâchez : il est posé.', '']];
function app(s) { try { return typeof W.trI18N === 'function' ? W.trI18N(s) : s; } catch (e) { return s; } }   /* un mot de l'app, dans sa langue */
function ajouter() { return app('\u2795 Ajouter à la scène').replace(/^\u2795\s*/, ''); }
function dit(q, v) { var s = t(q.e[0]); if (q.e[1] === biblio) SUITE.forEach(function (x) { var k = x[tel() ? 2 : 1]; if (k && v >= x[0][+tel()]) s = t(k).replace('{b}', ajouter()); }); return s; }
function cadre(e) { var r = e && e.getBoundingClientRect(); return r && r.width > 4 && r.height > 4 ? r : null; }
function vise(e) {   /* le bouton de l'etape, s'il est la et que rien ne le couvre */
  var b = D.querySelector(e[tel() ? 3 : 2]), r = cadre(b), x, y, p;
  if (!r) return null;
  if (e[2] === '#amb-h' && !(W.BPO_ambiance && W.BPO_ambiance.etat.on)) return null;
  x = r.left + r.width / 2; y = r.top + r.height / 2; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return null;
  p = D.elementFromPoint(x, y); return p && (b.contains(p) || p.contains(b)) ? b : null;
}

/* ---- dessin au trait, en perspective isometrique ---- */
var C = Math.cos(Math.PI / 6), S = .5;
function borne(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function doux(v) { v = borne(v); return v * v * (3 - 2 * v); }
function entre(v, a, b) { return doux((v - a) / (b - a)); }
function Trait(g, k, ox, oy) {   /* k : pixels par metre ; (ox, oy) : ou tombe l'origine */
  function P(p) { return [ox + (p[0] - p[2]) * C * k, oy + ((p[0] + p[2]) * S - p[1]) * k]; }
  function chemin(L, ferme) { g.beginPath(); L.forEach(function (p, i) { var q = P(p); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); if (ferme) g.closePath(); }
  var T = {
    P: P,
    face: function (L, f) { chemin(L, true); g.fillStyle = 'rgba(16,17,20,' + (f == null ? .62 : f) + ')'; g.fill(); g.strokeStyle = IV; g.lineWidth = 1.5; g.stroke(); },
    ligne: function (L, w, a) { chemin(L); g.strokeStyle = IV; g.lineWidth = w || 1; g.globalAlpha *= a == null ? 1 : a; g.stroke(); g.globalAlpha /= a == null ? 1 : (a || 1); },
    boite: function (x, y, z, w, h, d, f) {   /* les trois faces vues : dessus, face z, face x */
      if (w <= 0 || h <= 0 || d <= 0) return;
      T.face([[x, y, z + d], [x + w, y, z + d], [x + w, y + h, z + d], [x, y + h, z + d]], f);
      T.face([[x + w, y, z], [x + w, y, z + d], [x + w, y + h, z + d], [x + w, y + h, z]], f);
      T.face([[x, y + h, z], [x + w, y + h, z], [x + w, y + h, z + d], [x, y + h, z + d]], f);
    },
    cote: function (a, b, dec, txt) { if (g.sansCote) return;   /* cote orange : a, b ; dec : decalage vers l'exterieur */
      var p = P([a[0] + dec[0], a[1] + dec[1], a[2] + dec[2]]), q = P([b[0] + dec[0], b[1] + dec[1], b[2] + dec[2]]), dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, m, w;
      g.strokeStyle = OR; g.lineWidth = 1.5; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]);
      [p, q].forEach(function (c) { var u = 5; g.moveTo(c[0] - u * .7, c[1] + u * .7); g.lineTo(c[0] + u * .7, c[1] - u * .7); }); g.stroke();
      if (l < 14) return;
      g.direction = 'ltr'; g.font = '600 13px system-ui,"Segoe UI",sans-serif'; m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; w = g.measureText(txt).width + 10;
      g.fillStyle = 'rgba(16,17,20,.9)'; g.fillRect(m[0] - w / 2, m[1] - 10, w, 20); g.fillStyle = OR; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, m[0], m[1] + .5);
    }
  };
  return T;
}
/* un immeuble monte, puis une maison se pose devant lui */
function immeuble(g, w, h, v) {
  var N = 6, e = 3, a = 11, p = 9, k = Math.min(w / 25, h / 33.5), T = Trait(g, k, w * .42, h - 14.3 * k), H = 0, i, j, n = entre(v, .02, .68) * N, m = entre(v, .66, .86);
  T.face([[-1, 0, -1], [a + 1, 0, -1], [a + 1, 0, p + 1], [-1, 0, p + 1]], .35);
  H = n * e; if (H > .05) {
    T.boite(0, 0, 0, a, H, p);
    for (i = 0; i < Math.ceil(n); i++) {
      var y = i * e, s = borne(n - i), q = y + e * s; if (i) { T.ligne([[0, y, p], [a, y, p], [a, y, 0]], 1, .85); }
      if (s < .55) continue; q = borne((s - .55) / .45);
      for (j = 0; j < 4; j++) T.ligne([[1.1 + j * 2.5, y + .8, p], [2.7 + j * 2.5, y + .8, p], [2.7 + j * 2.5, y + 2.3, p], [1.1 + j * 2.5, y + 2.3, p], [1.1 + j * 2.5, y + .8, p]], 1, .75 * q);
      for (j = 0; j < 3; j++) T.ligne([[a, y + .8, 1.1 + j * 2.7], [a, y + .8, 2.8 + j * 2.7], [a, y + 2.3, 2.8 + j * 2.7], [a, y + 2.3, 1.1 + j * 2.7], [a, y + .8, 1.1 + j * 2.7]], 1, .75 * q);
    }
    T.cote([0, 0, p], [0, H, p], [-1.4, 0, 1.4], Math.max(1, Math.round(n)) * e + ' m');
  }
  if (m > .01) {   /* la maison, a droite et devant */
    var x = 13.6, z = 3.2, l = 5.6, d = 5, b = 2.9 * m, f = 2.1 * entre(v, .76, .92), c = z + d / 2; g.globalAlpha = m;
    T.boite(x, 0, z, l, b, d); T.face([[x + l, b, z], [x + l, b, z + d], [x + l, b + f, c]]); T.face([[x, b, z + d], [x + l, b, z + d], [x + l, b + f, c], [x, b + f, c]], .72);
    if (m > .8) { T.ligne([[x + 1, 0, z + d], [x + 1, 2, z + d], [x + 2.1, 2, z + d], [x + 2.1, 0, z + d]], 1, .8); T.ligne([[x + 3.2, .9, z + d], [x + 4.8, .9, z + d], [x + 4.8, 2, z + d], [x + 3.2, 2, z + d], [x + 3.2, .9, z + d]], 1, .8); }
    g.globalAlpha = 1;
  }
}
/* un escalier gagne des marches, puis s'elargit */
function escalier(g, w, h, v) {
  var n = 3 + entre(v, .04, .55) * 7, la = .9 + entre(v, .58, .84) * .7, gi = .27, ha = .18, k = Math.min(w / 6, h / 4.4), T = Trait(g, k, w * .44, h * .50), i, s, N = Math.ceil(n - .001);
  for (i = N - 1; i >= 0; i--) { s = borne(n - i); T.boite((N - 1 - i) * gi - .3 + (n - N) * gi, 0, 0, gi, ha * (i + s), la, .7); }
  var x0 = -.3 + (n - N) * gi, L = N * gi;
  T.cote([x0, 0, la], [x0, ha * n, la], [-.14, 0, .14], Math.round(n * 18) + ' cm');
  T.cote([x0 + L, 0, 0], [x0 + L, 0, la], [.2, 0, 0], Math.round(la * 100) + ' cm');
}
/* une table s'allonge, et les chaises arrivent */
function table(g, w, h, v) {
  var l = 1.2 + entre(v, .12, .72) * 1.6, p = .9, k = Math.min(w / 5.2, h / 3.9), T = Trait(g, k, w * .54 - (l - p) * C * k / 2, h * .56 - (l + p) * S * k / 2), n = 4, i;
  function chaise(x, z, av, a) {
    if (a <= 0) return; var a0 = g.globalAlpha; g.globalAlpha = a0 * a; var c = .42, y = .45, d = (1 - a) * .25;
    z += av ? d : -d;
    [[x, z], [x + c - .04, z], [x, z + c - .04], [x + c - .04, z + c - .04]].forEach(function (q) { T.boite(q[0], 0, q[1], .04, y, .04, .5); });
    if (!av) T.boite(x, y, z, c, .45, .04, .6);
    T.boite(x, y, z, c, .05, c, .75);
    if (av) T.boite(x, y + .05, z + c - .04, c, .42, .04, .6);
    g.globalAlpha = a0;
  }
  function place(i) { return .14 + i * .68; }
  function venue(i) { return borne((l - place(i) - .5) / .16); }
  for (i = 0; i < n; i++) chaise(place(i), -.5, false, venue(i));
  [[.05, .05], [l - .12, .05], [.05, p - .12], [l - .12, p - .12]].forEach(function (q) { T.boite(q[0], 0, q[1], .07, .72, .07, .6); });
  T.boite(0, .72, 0, l, .05, p, .8);
  for (i = 0; i < n; i++) chaise(place(i), p + .1, true, venue(i));
  T.cote([0, 0, p], [l, 0, p], [0, 0, .85], Math.round(l * 20) * 5 + ' cm');
}
/* le viseur se resserre, et la photo est prise */
function photo(g, w, h, v, repos) {
  var a = entre(v, 0, .34), m = 6 + a * Math.min(w, h) * .12, u = 26, x1 = w - m, y1 = h - m, f = repos ? 0 : v > .4 ? Math.max(0, 1 - (v - .4) / .16) : 0;
  if (f) { g.fillStyle = 'rgba(255,255,255,' + (.5 * f) + ')'; g.fillRect(m, m, x1 - m, y1 - m); }
  g.strokeStyle = 'rgba(16,17,20,.55)'; g.lineWidth = 5; coins(); g.strokeStyle = IV; g.lineWidth = 2; coins();
  g.strokeStyle = OR; g.beginPath(); g.arc(w / 2, h / 2, 13 - 4 * a, 0, 7); g.stroke();
  function coins() { g.beginPath(); [[m, m, 1, 1], [x1, m, -1, 1], [m, y1, 1, -1], [x1, y1, -1, -1]].forEach(function (c) { g.moveTo(c[0] + u * c[2], c[1]); g.lineTo(c[0], c[1]); g.lineTo(c[0], c[1] + u * c[3]); }); g.stroke(); }
}

/* ---- de la bibliotheque a la scene ---- */
function maison(g, w, h) {
  var T = Trait(g, Math.min(w / 9.4, h / 8.6), w * .47, h * .42), l = 5.6, d = 5, b = 2.8, f = 2;
  T.boite(0, 0, 0, l, b, d); T.face([[l, b, 0], [l, b, d], [l, b + f, d / 2]]); T.face([[0, b, d], [l, b, d], [l, b + f, d / 2], [0, b + f, d / 2]], .72);
}
function objet(g, i, x, y, w, h) {   /* sans cotes, centre en (x, y) */
  g.save(); g.translate(x - w / 2, y - h / 2); g.sansCote = 1; if (i === 0) escalier(g, w, h, .6); else if (i === 1) { g.translate(-.283 * w, -.2 * h); table(g, w * 1.45, h * 1.45, 0); } else maison(g, w, h); g.sansCote = 0; g.restore();
}
function arrondi(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function mot(g, s, x, y, f, c, max, au) {   /* un texte de l'app, serre s'il est long */
  var k = 13, rtl = lgTX === 'ar'; g.font = f.replace('$', k); while (k > 9 && g.measureText(s).width > max) g.font = f.replace('$', --k);
  g.direction = rtl ? 'rtl' : 'ltr'; g.fillStyle = c; g.textBaseline = 'middle'; g.textAlign = au ? 'center' : rtl ? 'right' : 'left'; g.fillText(s, au || !rtl ? x : x + max, y, max); g.direction = 'ltr';
}
var GRAS = '600 $px system-ui,"Segoe UI",sans-serif';
function fiche(g, i, x, y, w, on) {   /* une fiche : vignette, nom, « Ajouter a la scene » ; 84 de haut */
  arrondi(g, x, y, w, 84, 7); g.fillStyle = '#1b1d21'; g.fill(); g.strokeStyle = on ? OR : 'rgba(255,255,255,.17)'; g.lineWidth = on ? 2 : 1; g.stroke();
  objet(g, i, x + 46, y + 42, 76, 66); mot(g, app(['Escalier', 'Table', 'Maison'][i]), x + 94, y + 23, GRAS, IV, w - 106);
  arrondi(g, x + 94, y + 42, w - 104, 30, 5); g.strokeStyle = OR; g.lineWidth = 1; g.stroke(); mot(g, ajouter(), x + 94 + (w - 104) / 2, y + 57.5, GRAS, OR, w - 120, 1);
}
function fleche(g, x, y, tient) {   /* la souris ; tient : bouton enfonce */
  if (tient > 0) { g.beginPath(); g.arc(x, y, 15, 0, 7); g.fillStyle = 'rgba(255,138,61,' + .4 * tient + ')'; g.fill(); }
  g.beginPath(); [[0, 0], [0, 21], [5, 16.4], [8.6, 24], [12.2, 22.4], [8.7, 15], [15.3, 14.6]].forEach(function (p, i) { if (i) g.lineTo(x + p[0], y + p[1]); else g.moveTo(x, y); }); g.closePath();
  g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#101114'; g.lineWidth = 1.5; g.stroke();
}
function onde(g, x, y, r, a) { if (a <= 0 || a >= 1) return; g.beginPath(); g.ellipse(x, y, r * (.5 + .6 * a), r * (.5 + .6 * a) * .5, 0, 0, 7); g.strokeStyle = OR; g.lineWidth = 2; g.globalAlpha = 1 - a; g.stroke(); g.globalAlpha = 1; }
function biblio(g, w, h, v, repos) {
  var q = J, Z = q.zone, V = q.volet, i, a; if (!V) { doigt(g, w, h, v, repos); return; }
  /* le volet se deplie depuis le rail */
  a = entre(v, .01, .11); g.save(); g.beginPath(); g.rect(V.x, V.y, V.w, V.h); g.clip(); g.translate((V.sens < 0 ? 1 : -1) * (1 - a) * V.w, 0);
  g.fillStyle = '#101114'; g.fillRect(V.x, V.y, V.w, V.h); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(V.x, V.y + 38, V.w, 1); g.fillRect(V.sens < 0 ? V.x : V.x + V.w - 1, V.y, 1, V.h);
  mot(g, app('Ma bibliothèque'), V.x + 12, V.y + 20, GRAS, IV, V.w - 24);
  for (i = 0; i < V.n; i++) { a = entre(v, .09 + i * .035, .17 + i * .035); g.globalAlpha = a; fiche(g, i, V.x + 10, V.y + 50 + i * 92 + (1 - a) * 12, V.w - 20, i === 1 && v > .41 && v < .77 && !repos); g.globalAlpha = 1; }
  g.restore();
  /* la fleche vient, prend la table, l'emmene et la lache */
  var A = [V.x + 56, V.y + 184], B = [Z.x + Z.w / 2, Z.y + Z.h * .52], D0 = [Z.x + Z.w * .3, Z.y + Z.h * .85], va = entre(v, .24, .39), m = repos ? 1 : entre(v, .46, .74), tenu = entre(v, .41, .44) * (1 - entre(v, .765, .79)), c = [(A[0] + B[0]) / 2, Math.min(A[1], B[1]) - Math.min(70, Z.h * .22)], p, k, n = 0;
  function sur(u) { var o = 1 - u; return [o * o * A[0] + 2 * o * u * c[0] + u * u * B[0], o * o * A[1] + 2 * o * u * c[1] + u * u * B[1]]; }
  p = m > 0 ? sur(m) : [D0[0] + (A[0] - D0[0]) * va, D0[1] + (A[1] - D0[1]) * va];
  if (m > 0) {
    a = repos ? 1 : 1 - entre(v, .8, .92); if (a > 0) { g.beginPath(); for (i = 0; i <= 40; i++) { k = sur(m * i / 40); if (i) g.lineTo(k[0], k[1]); else g.moveTo(k[0], k[1]); } g.setLineDash([7, 7]); g.globalAlpha = a; g.strokeStyle = 'rgba(16,17,20,.55)'; g.lineWidth = 5; g.stroke(); g.strokeStyle = OR; g.lineWidth = 2; g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    n = entre(m, .12, .85); a = repos ? 1 : entre(v, .765, .8); onde(g, B[0], B[1] + Z.h * .16, Z.w * .42, repos ? 0 : (v - .775) / .13);
    g.globalAlpha = .78 + .22 * a; objet(g, 1, p[0], p[1] - 9 * (1 - a) * n, 76 + (Z.w - 76) * n, 66 + (Z.h - 66) * n); g.globalAlpha = 1;
  }
  k = entre(v, .8, .9); a = repos ? 0 : entre(v, .23, .27); g.globalAlpha = a; if (a) fleche(g, p[0] + k * Z.w * .3, p[1] + k * Z.h * .34, tenu); g.globalAlpha = 1;
}
function doigt(g, w, h, v, repos) {   /* au telephone : la fiche, le doigt sur le bouton, la table dans la scene */
  var l = Math.min(300, w - 8), x = (w - l) / 2, a = entre(v, .03, .13), b = [x + 94 + (l - 104) * .62, 62], u = entre(v, .22, .36), p = repos ? 1 : entre(v, .4, .43) * (1 - entre(v, .47, .5)), m = repos ? 1 : entre(v, .47, .62), H = h - 96;
  g.globalAlpha = a; fiche(g, 1, x, 2 + (1 - a) * 14, l, p > 0 && !repos); g.globalAlpha = 1;
  if (m > 0 && H > 60) { onde(g, w / 2, 92 + H * .68, w * .36, repos ? 0 : (v - .6) / .15); g.globalAlpha = m; objet(g, 1, w / 2, 92 + H * .52 - (1 - m) * 34, w, H); g.globalAlpha = 1; }
  a = repos ? 1 : entre(v, .2, .26) * (1 - entre(v, .56, .64)); if (a <= 0) return;
  g.globalAlpha = a; g.beginPath(); g.arc(b[0] + (1 - (repos ? 1 : u)) * 60, b[1] + (1 - (repos ? 1 : u)) * 120, 19 - 5 * p, 0, 7); g.fillStyle = 'rgba(255,255,255,' + (.35 + .3 * p) + ')'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.globalAlpha = 1;
}
function voletDe(s) {   /* ou s'ouvre la vraie bibliotheque : a la place du volet ouvert, sinon contre le rail */
  var r = cadre(el('libPanel')) || cadre(el('sidebar')), v = cadre(el('vp')) || { left: s.x, right: s.x + s.w, top: s.y, height: s.h }, b = cadre(el('ckR-biblio')), d = !!b && b.left > innerWidth / 2, w;
  if (r) return { x: r.left, y: r.top, w: r.width, h: r.height, sens: d ? -1 : 1, n: 3 };
  w = Math.min(296, (v.right - v.left) * .46); return { x: d ? v.right - w : v.left, y: v.top, w: w, h: v.height, sens: d ? -1 : 1, n: 3, dessus: 1 };
}

/* ---- mise en place ---- */
var CSS = ':host{position:fixed;inset:0;z-index:400;pointer-events:none;overflow:hidden;font:15px/1.35 Jost,Futura,"Century Gothic",system-ui,sans-serif;color:#f4f4f1;opacity:1;transition:opacity .35s}'
+ ':host([data-part]){opacity:0}*{box-sizing:border-box}'
+ '.ombre{position:absolute;transition:opacity .5s;opacity:0;background:radial-gradient(closest-side,rgba(8,9,11,.5),rgba(8,9,11,.32) 55%,transparent)}'
+ 'canvas{position:absolute;transition:opacity .28s}svg{position:absolute;inset:0;width:100%;height:100%}'
+ 'path{fill:none;stroke:#ff8a3d;stroke-width:2;stroke-dasharray:1;stroke-dashoffset:1}path.fond{stroke:rgba(16,17,20,.55);stroke-width:5}'
+ '.trace path{stroke-dashoffset:0;transition:stroke-dashoffset .5s cubic-bezier(.4,0,.2,1) .12s}'
+ '.anneau{position:absolute;border:2px solid #ff8a3d;opacity:0;transform:scale(1.25)}.anneau::after{content:"";position:absolute;inset:-2px;border:2px solid #ff8a3d;border-radius:inherit;opacity:0}'
+ '.anneau.la{opacity:1;transform:none;transition:opacity .2s .5s,transform .35s cubic-bezier(.2,.8,.3,1) .5s}.anneau.la::after{animation:onde 1s ease-out .75s 2}'
+ '@keyframes onde{from{opacity:.9;transform:none}to{opacity:0;transform:scale(1.35)}}'
+ '.mot{position:absolute;background:rgba(16,17,20,.92);border:1px solid rgba(255,255,255,.16);border-radius:11px;padding:11px 14px 3px;text-align:center}'
+ '.mot p{margin:0;font-size:17px;font-weight:500;line-height:1.3;text-wrap:balance;transition:opacity .22s}'
+ '.bas{display:flex;align-items:center;justify-content:space-between;gap:12px}'
+ '.pas{display:flex;gap:5px}.pas i{width:14px;height:2px;background:rgba(255,255,255,.28)}.pas i.fait{background:#ff8a3d}'
+ 'button{pointer-events:auto;min-height:44px;padding:0 2px;border:0;background:none;color:#c9cbce;font:13px/1 system-ui,"Segoe UI",sans-serif;text-decoration:underline;text-underline-offset:.25em;text-decoration-color:rgba(255,255,255,.35);cursor:pointer}'
+ 'button:hover{color:#ff8a3d}button:focus-visible{outline:2px solid #ff8a3d;outline-offset:-4px;border-radius:6px}'
+ '@media(pointer:fine){button{min-height:32px}}'
+ '@media(prefers-reduced-motion:reduce){.trace path,.anneau.la{transition:none}.anneau.la::after{animation:none}}';

function scene() {   /* la part de la vue laissee libre par le panneau du decor (ordinateur) */
  var v = cadre(el('vp')) || { left: 0, top: 0, right: innerWidth, bottom: innerHeight }, a = tel() ? null : cadre(el('bpo-amb')), x0 = v.left, x1 = v.right, o = cadre(D.querySelector('#telOng')), y1 = v.bottom;
  if (a && a.height > 120 && a.left >= v.left - 2 && a.right <= v.right) { if (v.right - a.right >= 280) x0 = a.right; else if (a.left - v.left >= 280) x1 = a.left; }
  if (o && o.top > innerHeight / 2) y1 = Math.min(y1, o.top); else if (o && o.width < innerWidth / 2) { if (o.left < 10) x0 = Math.max(x0, o.right); else x1 = Math.min(x1, o.left); }
  return { x: x0, y: Math.max(0, v.top), w: x1 - x0, h: y1 - Math.max(0, v.top) };
}
function place() {   /* le texte en bas, le dessin au-dessus ; telephone couche : le texte a gauche de l'oeil, le dessin a droite */
  var q = J, s = scene(), T = tel(), haut = T && innerHeight > innerWidth, fin = haut && s.w < 380, m = q.mot, dpr = Math.min(2, W.devicePixelRatio || 1), rose = cadre(el('northRose')), avis = cadre(el('majBand')), o = cadre(el('ctOeil')),
    bas = haut ? 46 : 58, l = fin ? s.w - 74 : Math.min(330, s.w - (T ? 118 : 28)), x = fin ? s.x + 62 : s.x + (s.w - l) / 2, y, hm, d;
  if (avis && avis.bottom > s.y && avis.top < s.y + s.h / 2) { y = avis.bottom + 4; s.h -= y - s.y; s.y = y; }   /* sous le bandeau « Nous ameliorons BPO » */
  if (T && !haut && o && o.left - s.x > 280) {
    x = rose && rose.left < s.x + 60 ? rose.right + 10 : s.x + 14; l = Math.min(290, o.left - 14 - x); m.style.width = l + 'px'; hm = m.offsetHeight; y = Math.max(s.y + 62, s.y + s.h - 72 - hm);
    d = { x: x + l + 16, y: s.y + 60, w: Math.min(360, s.x + s.w - x - l - 24), h: Math.min(330, o.top - s.y - 66) };
    if (s.x + s.w - o.right > 220) { d.x = o.right + 8; d.w = Math.min(360, s.x + s.w - d.x - 8); d.h = Math.min(330, s.h - 72); }
  } else {
    m.style.width = l + 'px'; hm = m.offsetHeight; if (rose && rose.top > s.y + s.h / 2 && rose.left < x + l + 8 && rose.right > x) bas = Math.max(bas, s.y + s.h - rose.top + 8);
    y = s.y + s.h - bas - hm; d = { w: Math.min(360, s.w - 16), h: Math.min(330, y - s.y - (fin ? 68 : haut ? 110 : 20)) }; d.x = s.x + (s.w - d.w) / 2; d.y = y - 12 - d.h;
  }
  m.style.left = Math.round(x) + 'px'; m.style.top = Math.round(y) + 'px'; d.petit = d.h < 90; d.h = Math.max(1, d.h); q.dess = d; q.dpr = dpr;
  q.volet = null; q.zone = { x: 0, y: 0, w: d.w, h: d.h }; var z = d;
  if (q.e && q.e[1] === biblio && !T) {   /* un seul dessin, du volet a la scene */
    var V = voletDe(s), x0, y0;
    if (V.dessus) { V.h = Math.min(V.h, y - 12 - V.y); l = V.sens < 0 ? d.x : Math.max(d.x, V.x + V.w + 12); d.w = (V.sens < 0 ? Math.min(d.x + d.w, V.x - 12) : d.x + d.w) - l; d.x = l; if (d.w < 150) d.petit = true; }
    V.n = Math.max(2, Math.min(3, Math.floor((V.h - 50) / 92))); if (V.h < 240) d.petit = true;
    x0 = Math.min(V.x, d.x); y0 = Math.min(V.y, d.y); z = { x: d.x, y: d.y, w: d.w, h: d.h };
    q.zone = { x: d.x - x0, y: d.y - y0, w: d.w, h: d.h }; d = { x: x0, y: y0, w: Math.max(V.x + V.w, z.x + z.w) - x0, h: Math.max(V.y + V.h, z.y + z.h) - y0, petit: d.petit };
    V.x -= x0; V.y -= y0; q.volet = V; q.dess = d;
  }
  q.cv.style.cssText = 'left:' + d.x + 'px;top:' + d.y + 'px;width:' + d.w + 'px;height:' + d.h + 'px;opacity:' + (q.cv.style.opacity || 0); q.cv.width = Math.round(d.w * dpr); q.cv.height = Math.round(d.h * dpr);
  q.ombre.style.left = z.x - z.w * .16 + 'px'; q.ombre.style.top = z.y - z.h * .1 + 'px'; q.ombre.style.width = z.w * 1.32 + 'px'; q.ombre.style.height = z.h * 1.25 + 'px';
}
function relie(b) {   /* l'anneau autour du bouton, et la ligne de repere, coudee, depuis le texte */
  var q = J, r = cadre(b), s = b.id === 'amb-h' ? cadre(el(tel() ? 'bpo-amb' : 'amb-s')) : null, g = s && tel() ? 0 : 4, m = q.mot.getBoundingClientRect(), x0, y0, x1, y1, a, c, bx, by, dx, dy, d, e;
  if (s) r = { left: Math.min(r.left, s.left), top: Math.min(r.top, s.top), right: Math.max(r.right, s.right), bottom: Math.max(r.bottom, s.bottom) };
  x0 = Math.max(3, r.left - g); y0 = Math.max(3, r.top - g); x1 = Math.min(innerWidth - 3, r.right + g); y1 = Math.min(innerHeight - 3, r.bottom + g); bx = (x0 + x1) / 2; by = (y0 + y1) / 2;
  q.an.className = 'anneau'; q.an.style.cssText = 'left:' + x0 + 'px;top:' + y0 + 'px;width:' + (x1 - x0) + 'px;height:' + (y1 - y0) + 'px;border-radius:' + (/Oeil$/.test(b.id) ? '50%' : s && tel() ? '99px' : '12px');
  if (/^ckR-/.test(b.id)) {   /* le rail : a plat sous les listes, puis le long du rail */
    a = [bx < m.left ? m.left : m.right, (m.top + m.bottom) / 2]; e = bx < m.left ? x1 + 8 : x0 - 8;
    s = cadre(el('bpo-amb')); if (s && s.bottom + 9 > a[1]) a[1] = Math.min(m.bottom - 12, s.bottom + 9);   /* et sous le panneau du decor */
    trace([a, [e, a[1]], [e, by], [bx < m.left ? x1 : x0, by]]); return;
  }
  if (s && !tel() && by < m.top && x1 < m.left + 20) { a = m.left + 26; trace([[a, m.top], [a, by], [x1, by]]); return; }   /* l'heure, a cote du panneau du decor */
  if (by > m.bottom || by < m.top) {   /* au-dessous ou au-dessus du texte : on part de son bord, on descend, on vise */
    var sous = by > m.bottom; a = [Math.max(m.left + 26, Math.min(m.right - 26, bx)), sous ? m.bottom : m.top]; c = [a[0], a[1] + (sous ? 1 : -1) * Math.min(14, Math.abs(by - a[1]) * .3)];
    if (!sous && (bx < m.left || bx > m.right) && Math.abs(by - m.top) < Math.abs(bx - a[0])) { a = [bx < m.left ? m.left : m.right, m.top + 24]; c = [bx < m.left ? a[0] - 22 : a[0] + 22, a[1]]; }
  } else { a = [bx < m.left ? m.left : m.right, (m.top + m.bottom) / 2]; c = [bx < m.left ? Math.max(x1 + 26, a[0] - 60) : Math.min(x0 - 26, a[0] + 60), a[1]]; }
  dx = c[0] - bx; dy = c[1] - by; d = Math.min(Math.abs((x1 - x0) / 2 / (dx || 1e-6)), Math.abs((y1 - y0) / 2 / (dy || 1e-6)), 1);
  if (/Oeil$/.test(b.id)) d = (x1 - x0) / 2 / (Math.hypot(dx, dy) || 1);
  trace([a, c, [bx + dx * d, by + dy * d]]);
  function trace(L) {
    var c = 'M' + L.map(function (p) { return p.map(Math.round).join(); }).join('L');
    q.tr.removeAttribute('class'); q.tr.innerHTML = '<path class="fond" pathLength="1" d="' + c + '"/><path pathLength="1" d="' + c + '"/>';
    q.tr.getBoundingClientRect(); q.tr.setAttribute('class', 'trace'); q.an.classList.add('la');
  }
}

/* ---- deroulement ---- */
function joue(k) {   /* k : a partir de quelle etape (bancs) */
  if (J) return true;
  var L = ETAPES.filter(vise), h, r, i, A = W.BPO_ambiance; if (L.length < 3) return false;
  h = D.createElement('div'); h.id = 'bpoVisite'; r = h.attachShadow({ mode: 'open' });
  r.innerHTML = '<style>' + CSS + '</style><div class="ombre"></div><canvas aria-hidden="true"></canvas><svg aria-hidden="true"><g></g></svg><div class="anneau"></div><div class="mot"><p role="status"></p><div class="bas"><span class="pas" aria-hidden="true"></span><button type="button"></button></div></div>';
  J = { L: L, h: h, n: Math.min(k > 0 ? k : 0, L.length - 1) - 1, neuf: 1, t: 0, av: 0, repos: calme(), heure: A ? A.etat.h : 0, tH: 0, cv: r.querySelector('canvas'), ombre: r.querySelector('.ombre'), tr: r.querySelector('g'), an: r.querySelector('.anneau'), mot: r.querySelector('.mot'), p: r.querySelector('p'), pas: r.querySelector('.pas'), b: r.querySelector('button') };
  J.b.textContent = t('Passer'); J.b.onclick = function () { ferme(); }; J.mot.lang = lgTX; J.mot.dir = lgTX === 'ar' ? 'rtl' : 'ltr';
  for (i = 0; i < L.length; i++) J.pas.appendChild(D.createElement('i'));
  J.p.textContent = t(L[0][0]); D.body.appendChild(h);
  ['pointerdown', 'wheel', 'keydown'].forEach(function (n) { W.addEventListener(n, geste, { capture: true, passive: true }); }); W.addEventListener('resize', cale);
  J.raf = requestAnimationFrame(image); return true;
}
function geste(e) { if (!J || e.target === J.h || /^(Shift|Control|Alt|Meta|Tab)$/.test(e.key || '')) return; ferme(); }
function cale(e) { if (!J || J.neuf) return; if (e) { clearTimeout(J.cale); J.cale = setTimeout(cale, 350); }   /* et une fois la page remise en place */
  place(); var b = vise(J.L[J.n]); if (b) relie(b); else J.t = 1e9; }
function etape() {
  var q = J, e, b, i; heureRend();
  do { q.n++; e = q.L[q.n]; b = e && vise(e); } while (e && !b);
  if (!e) { ferme(); return; }
  q.t = 0; q.e = e; q.d = e[4] ? e[4][+tel()] : DUREE; q.p.style.minHeight = ''; reserve(q); q.p.textContent = q.dit = dit(q, 0); q.p.style.opacity = 1; for (i = 0; i < q.pas.children.length; i++) q.pas.children[i].className = i <= q.n ? 'fait' : '';
  q.cv.style.opacity = 0; place(); relie(b); q.cv.style.opacity = e[1] && !q.dess.petit ? 1 : 0; q.ombre.style.opacity = e[1] && e[1] !== photo && !q.dess.petit ? 1 : 0;
}
function reserve(q) {   /* la place du plus long des textes de l'etape : la boite ne bouge pas quand il change */
  if (q.e[1] !== biblio) return; var h = 0, w = q.mot.style.width; q.p.style.minHeight = ''; if (!w) place();
  [0].concat(SUITE.map(function (x) { return x[0][+tel()]; })).forEach(function (v) { q.p.textContent = dit(q, v); h = Math.max(h, q.p.offsetHeight); }); q.p.style.minHeight = h + 'px';
}
function heure(v) {   /* l'heure de la scene va et revient, en memoire seulement */
  var q = J, A = W.BPO_ambiance; if (!A || q.repos) return;
  var h = q.heure, but = h > 15 ? 12.5 : 19.5; A.etat.h = h + (but - h) * (v < .5 ? entre(v, .16, .5) : 1 - entre(v, .58, .95)); q.bouge = 1; if (q.tH++ % 5 === 0) A.relit();
}
function heureRend() { var A = W.BPO_ambiance; if (J.bouge && A) { A.etat.h = J.heure; J.bouge = 0; A.relit(); } }
function image(ms) {
  if (!J) return; var q = J, g, v; q.raf = requestAnimationFrame(image);
  if (!hors(q)) { ferme(); return; }
  if (q.neuf) { q.neuf = 0; etape(); q.av = ms; return; }
  q.t += Math.min(100, ms - q.av); q.av = ms; v = q.t / q.d;
  if (q.t >= q.d) { etape(); return; }
  if (q.dit !== dit(q, borne(v / .86))) { q.dit = dit(q, borne(v / .86)); q.p.textContent = q.dit; }
  if (v > 1 - 250 / q.d) { q.p.style.opacity = 0; q.cv.style.opacity = 0; }
  if (!q.e[1]) { heure(v); return; }
  if (q.dess.petit) return;
  g = q.cv.getContext('2d'); g.setTransform(q.dpr, 0, 0, q.dpr, 0, 0); g.clearRect(0, 0, q.dess.w, q.dess.h); g.lineJoin = 'round'; g.lineCap = 'round'; g.globalAlpha = 1;
  q.e[1](g, q.dess.w, q.dess.h, q.repos ? 1 : borne(v / .86), q.repos);
}
/* elle s'efface devant tout ce qui s'ouvre : rendu photo, marche, mise en page, objet */
function hors() { return W.MODE === 'scene' && !W.MEP_MODE && !W.BPO_RENDU_OUVERT && !R.classList.contains('marche') && !el('made-with') && !el('bpoAccueil') && !el('bpoFlash'); }
function ferme() {
  if (!J) return; var q = J; heureRend(); cancelAnimationFrame(q.raf); J = null;
  ['pointerdown', 'wheel', 'keydown'].forEach(function (n) { W.removeEventListener(n, geste, { capture: true }); }); W.removeEventListener('resize', cale);
  q.b.style.pointerEvents = 'none'; q.h.setAttribute('data-part', ''); setTimeout(function () { q.h.remove(); }, 380);
}

/* ---- a l'arrivee : la mer est la, plus rien devant, et personne n'a encore touche l'app ---- */
function guette() {
  var bon = 0, touche = false, t0 = 0;
  function main(e) { if (e.target && e.target.closest && e.target.closest('#app,#telOng,#ctOeil') && !el('bpoAccueil') && !el('made-with')) touche = true; }
  D.addEventListener('pointerdown', main, true);
  veille = setInterval(function () {
    var A = W.BPO_ambiance, devant = el('bpoAccueil') || el('made-with') || el('mw-boot'), pret;
    if (touche || (!devant && W.MODE !== 'scene') || (W.SCENE.instances || []).length || (t0 && Date.now() - t0 > 60000)) { fin(); return; }
    if (devant || D.hidden) { bon = 0; return; }
    t0 = t0 || Date.now(); pret = hors() && A && (!A.etat.on || A.film.etat() === 'pret') && !R.classList.contains('ck-menu') && ETAPES.filter(vise).length >= 3;
    if (!pret) { bon = 0; return; }
    if (++bon === 5) { fin(); textes().then(function () { joue(); }); }
  }, 250);
  function fin() { clearInterval(veille); veille = 0; D.removeEventListener('pointerdown', main, true); }
}
function revoit(e) {
  e.preventDefault(); if (W.BPO_flash) W.BPO_flash.ferme(); if (W.MODE !== 'scene') { var b = el('pt-scene'); if (b) b.click(); }
  textes().then(function () { setTimeout(function () { joue(); }, 500); });
}
function lien() {   /* dans Tutoriels, au-dessus de « Toutes les videos » */
  var p = el('tutoPanel'), a; if (!p || el('visiteLien')) return;
  a = D.createElement('a'); a.id = 'visiteLien'; a.href = 'app.html'; a.setAttribute('data-nom-auto', '1'); a.addEventListener('click', revoit);
  p.insertBefore(a, p.querySelector('.tutoTout')); nom();
  D.addEventListener('bpo-lang', function () { setTimeout(nom, 0); });
  function nom() { textes().then(function () { a.textContent = t("Revoir l'intro"); }); }
}
function part() { lien(); if (W.BPO_ARRIVEE) guette(); }
W.BPO_visite = { joue: function (k) { return textes().then(function () { return joue(k); }); }, ferme: ferme, enCours: function () { return J ? J.n : -1; }, attend: function () { return !!veille; } };   /* attend : elle va peut-etre se jouer (bpo-flash.js passe apres) */
if (D.readyState === 'complete') part(); else W.addEventListener('load', part);
})();
