/* BPO - FLASH NEWS (30/12/2026, demande d'AL) : une petite pop-up, posee sur la scene, annonce une nouveaute et la montre en mouvement.
   AJOUTER UNE NOUVEAUTE : une entree dans NEWS (la suivante a annoncer en premier), ses phrases dans data/flash/textes.json (18 langues ;
   le francais est ici), et changer V. dessine(g, w, h, n, v) peint l'etape n, v allant de 0 a 1.
   REGLES
   - chaque nouveaute s'annonce une seule fois par appareil, une seule par arrivee, et plus du tout JOURS jours apres sa sortie.
     On les revoit par Tutoriels, « Nouveautes ». « ?flash=table » ou « ?flash=lettrage » la montre a qui veut la voir, sans rien noter ;
   - seulement a l'arrivee sur la scene vide (bpo-arrivee.js), apres le film et la petite intro (bpo-visite.js), une fois l'app laissee
     tranquille trois secondes. Jamais a la premiere visite (bpo-accueil.js) : pour un nouveau venu, tout est nouveau ;
   - elle ne bloque rien : pas de voile, l'app reste utilisable autour ; elle s'efface des qu'on ouvre autre chose ;
   - « animations reduites » : l'image finie de chaque etape, qu'on change en la touchant ;
   - le lettrage montre est le vrai (BPO_lettrage.geometrie), pas une image. La table est redessinee : son plan se leve en batiment.
   Cle bpo_flash {id: date} : hors synchro, et sans le prefixe BPO_, qui sert a reconnaitre un nouveau venu (app.html).
   Dessinee dans une racine fantome, comme l'intro et l'accueil. */
(function () {
'use strict';
var W = window, D = document, R = D.documentElement;
if (W.BPO_flash || W.BPO_BRIQUE || W.BPO_OLD_ENGINE || !R.attachShadow || !W.fetch || !W.Promise) return;
var V = '20261230a', CLE = 'bpo_flash', JOURS = 60, CALME = 3000, OR = '#ff8a3d', ENCRE = '#1b1d22';
var TX = null, lgTX = 'fr', J = null;

var NEWS = [
  { id: 'table', date: '2026-12-30', titre: 'Table à dessin', bouton: 'Ouvrir la table à dessin',
    pas: [["Tracez à la règle, à l'équerre et au compas.", 5200], ['Posez portes et fenêtres sur les murs.', 2900], ['Convertissez le plan en bâtiment.', 4600]],
    la: function () { return !!W.BPO_tabledessin; }, dessine: table, va: function () { W.BPO_tabledessin.ouvre(); } },
  { id: 'lettrage', date: '2026-12-30', titre: 'Lettrage 3D', bouton: 'Ouvrir le lettrage 3D',
    pas: [['Écrivez un texte, choisissez la typographie.', 4000], ['Réglez le relief et les couleurs, jusqu\'au néon.', 4600], ['Cintrez-le : arche, hélice, vague.', 6400]],
    la: function () { return !!W.BPO_lettrage; }, prepare: polices, dessine: lettrage,
    va: function () { W.selectCat('lettrage'); W.buildCatList(); W.refreshView(); } }
];

function el(i) { return D.getElementById(i); }
function tel() { return R.classList.contains('tel'); }
function calme() { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
function borne(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function entre(v, a, b) { v = borne((v - a) / (b - a)); return v * v * (3 - 2 * v); }
function mele(a, b, v) { return a + (b - a) * v; }

/* ---- textes ---- */
function textes() {
  var l = typeof W.LANG === 'string' ? W.LANG : 'fr'; if (l === 'fr') { TX = null; lgTX = 'fr'; return Promise.resolve(); }
  if (l === lgTX) return Promise.resolve();
  return fetch('data/flash/textes.json?v=' + V).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (T) { TX = T[l] || T.en; lgTX = T[l] ? l : 'en'; }, function () { TX = null; lgTX = 'fr'; });
}
function t(k) { return (TX && TX[k]) || k.replace(/'/g, '\u2019').replace(/ ([:?!])/g, '\u00a0$1'); }

/* ---- ce qui a deja ete annonce ---- */
function vues() { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch (e) { return {}; } }
function note(id) { var v = vues(); v[id] = Date.now(); try { localStorage.setItem(CLE, JSON.stringify(v)); } catch (e) {} }
function aAnnoncer() { var v = vues(); return NEWS.filter(function (n) { return n.la() && !v[n.id] && Date.now() - Date.parse(n.date) < JOURS * 864e5; })[0]; }

/* ==================== LA TABLE A DESSIN ==================== */
/* le plan, en metres : x vers la droite, z vers le bas. Un mur : son rectangle, et ses percements le long de son grand cote */
var PL = 7.2, PP = 4.6, EP = .26, HM = 2.6, ARC = [2.35, 4.6, 1.25];
var MURS = [
  { x: 0, z: 0, l: PL, o: [[1.1, 2.7, 'f'], [5, 6.4, 'f']] },
  { x: 0, z: PP - EP, l: PL, o: [[1.85, 2.85, 'p'], [4.95, 6.45, 'f']] },
  { x: 0, z: EP, l: PP - 2 * EP, v: 1, o: [] },
  { x: PL - EP, z: EP, l: PP - 2 * EP, v: 1, o: [[1.2, 2.8, 'f']] },
  { x: 4.1, z: EP, l: PP - 2 * EP, v: 1, o: [[2.5, 3.4, 'p']] }
];
function bloc(m, a, b, y0, y1, g) { return m.v ? { x: m.x, z: m.z + a, w: EP, d: b - a, y0: y0, y1: y1, g: g } : { x: m.x + a, z: m.z, w: b - a, d: EP, y0: y0, y1: y1, g: g }; }
function table(g, w, h, n, v) {
  var s = n === 2 ? entre(v, .02, .4) : 0, haut = n === 2 ? HM * entre(v, .2, .56) : 0, th = s * (.5 + (n === 2 ? .16 * borne((v - .3) / .7) : 0)), el = Math.PI / 2 - s * .87,
    k = Math.min(w / 9.4, h / 7.1) * (1 - s * .1), ct = Math.cos(th), st = Math.sin(th), se = Math.sin(el), ce = Math.cos(el), cx = PL / 2, cz = PP / 2 + .55 * (1 - s) + .2 * s, ox = w / 2, oy = h / 2 + s * k * .95, i;
  function P(x, y, z) { x -= cx; z -= cz; return [ox + (x * ct - z * st) * k, oy + ((x * st + z * ct) * se - y * ce) * k]; }
  function trace(L, ferme) { g.beginPath(); L.forEach(function (p, j) { var q = P(p[0], p[1], p[2]); if (j) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); if (ferme) g.closePath(); }
  function trait(x0, z0, x1, z1, a, e) { if (a <= 0) return; trace([[x0, 0, z0], [mele(x0, x1, a), 0, mele(z0, z1, a)]]); g.strokeStyle = ENCRE; g.lineWidth = e || 1.6; g.stroke(); }
  /* la feuille quadrillee, qui bascule avec le plan */
  g.fillStyle = '#e9ebe7'; g.fillRect(0, 0, w, h);
  for (i = -12; i <= 20; i++) { g.lineWidth = 1; g.strokeStyle = 'rgba(74,96,130,' + (i % 5 ? .1 : .24) + ')'; trace([[i, 0, -14], [i, 0, 18]]); g.stroke(); trace([[-14, 0, i], [22, 0, i]]); g.stroke(); }
  /* le compas : la terrasse ronde devant la porte */
  var ar = n ? 1 : entre(v, .72, .92), A = [], j; for (j = 0; j <= 28 * ar + .001; j++) { var a = Math.PI * j / 28; A.push([ARC[0] + ARC[2] * Math.cos(a), 0, ARC[1] + ARC[2] * Math.sin(a)]); }
  if (s && A.length > 2) { var y = .16 * haut / HM, B = A.map(function (p) { return [p[0], y, p[2]]; }); trace(A.concat(B.slice().reverse()), true); g.fillStyle = '#bfc3c4'; g.fill(); trace(B, true); g.fillStyle = 'rgba(247,247,244,' + s + ')'; g.fill(); g.strokeStyle = ENCRE; g.lineWidth = 1.1; g.stroke(); }
  else if (ar > 0) { trace(A); g.strokeStyle = ENCRE; g.lineWidth = 1.6; g.stroke(); }
  if (!n) {   /* premiere etape : chaque trait suit son instrument */
    var h1 = entre(v, .03, .15), h2 = entre(v, .22, .34), v1 = entre(v, .4, .5), v2 = entre(v, .58, .68), t2 = entre(v, .66, .76);
    trait(0, PP, PL, PP, h1, 2); trait(0, 0, PL, 0, h2, 2); trait(0, PP, 0, 0, v1, 2); trait(PL, PP, PL, 0, v2, 2);
    trait(EP, EP, PL - EP, EP, t2, 1.1); trait(EP, PP - EP, PL - EP, PP - EP, t2, 1.1); trait(EP, EP, EP, PP - EP, t2, 1.1); trait(PL - EP, EP, PL - EP, PP - EP, t2, 1.1); trait(4.1, EP, 4.1, PP - EP, t2, 1.1); trait(4.1 + EP, EP, 4.1 + EP, PP - EP, t2, 1.1);
    var zr = v < .3 ? mele(PP, 0, entre(v, .15, .22)) : mele(0, PP, entre(v, .33, .4)), part = entre(v, .68, .76), xe = mele(mele(-3.6, 0, entre(v, .33, .4)), PL, entre(v, .5, .58));
    if (v > .33 && part < 1) equerre(xe, zr + part * 7);
    regle(zr + part * 5);
    if (v > .68) compas(ar, entre(v, .68, .73) * (1 - entre(v, .94, 1)));
  } else {
    murs(n === 1 ? v : 1);
  }
  function regle(z) {   /* noire, graduee, comme sur la table */
    var q = P(-20, 0, z), y = q[1] + 1.5, e = Math.max(15, k * .5), x; if (y > h) return;
    g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 8; g.shadowOffsetY = 3; g.fillStyle = '#23252a'; g.fillRect(-8, y, w + 16, e); g.restore();
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1; g.beginPath(); for (x = -10; x <= 90; x++) { var X = P(x / 5, 0, 0)[0]; g.moveTo(X, y); g.lineTo(X, y + (x % 5 ? 3 : 6)); } g.stroke();
  }
  function equerre(x, z) {   /* l'angle droit en bas a gauche ; on longe son cote gauche */
    var q = P(x, 0, z), c = k * 5.2, X = q[0] + 1.5, Y = q[1] + 1.5;
    g.save(); g.shadowColor = 'rgba(20,30,50,.35)'; g.shadowBlur = 9; g.shadowOffsetY = 3; g.beginPath(); g.moveTo(X, Y); g.lineTo(X, Y - c); g.lineTo(X + c * .58, Y); g.closePath(); var m = c * .15; g.moveTo(X + m, Y - m * .8); g.lineTo(X + c * .58 - m * 1.75, Y - m * .8); g.lineTo(X + m, Y - c + m * 2.9); g.closePath();
    g.fillStyle = 'rgba(176,196,214,.62)'; g.fill('evenodd'); g.restore(); g.strokeStyle = 'rgba(58,74,94,.8)'; g.lineWidth = 1; g.stroke();
  }
  function compas(a, vu) {
    if (vu <= 0) return; var c = P(ARC[0], 0, ARC[1]), q = P(ARC[0] + ARC[2] * Math.cos(Math.PI * a), 0, ARC[1] + ARC[2] * Math.sin(Math.PI * a)), T = [(c[0] + q[0]) / 2 + k * .1, (c[1] + q[1]) / 2 - k * 2.3];
    g.save(); g.globalAlpha = vu; g.lineCap = 'round'; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 6; g.shadowOffsetY = 3;
    g.strokeStyle = '#4b5058'; g.lineWidth = 4; g.beginPath(); g.moveTo(c[0], c[1]); g.lineTo(T[0], T[1]); g.lineTo(q[0], q[1]); g.stroke(); g.lineWidth = 6; g.beginPath(); g.moveTo(T[0], T[1]); g.lineTo(T[0], T[1] - k * .4); g.stroke();
    g.fillStyle = OR; g.beginPath(); g.arc(T[0], T[1], 5.5, 0, 7); g.fill(); g.restore();
  }
  function murs(v) {
    var noir = n === 1 ? entre(v, 0, .16) : 1, L = [], F = [], rang = 0;
    MURS.forEach(function (m) {
      var x = 0; m.o.forEach(function (o) {
        var u = n === 1 ? entre(v, .2 + rang * .1, .32 + rang * .1) : 1; rang++; o.u = u;
        L.push(bloc(m, x, o[0], 0, haut)); x = o[1];
        if (u < 1) L.push(bloc(m, o[0], o[1], 0, 0, 1 - u));
        if (haut > .02) { if (o[2] === 'f') { L.push(bloc(m, o[0], o[1], 0, Math.min(haut, .9))); if (haut > .9) L.push({ x: m.v ? m.x + EP * .4 : m.x + o[0], z: m.v ? m.z + o[0] : m.z + EP * .4, w: m.v ? EP * .2 : o[1] - o[0], d: m.v ? o[1] - o[0] : EP * .2, y0: .9, y1: Math.min(haut, 2.15), verre: 1 }); } if (haut > 2.15) L.push(bloc(m, o[0], o[1], 2.15, haut)); }
      }); L.push(bloc(m, x, m.l, 0, haut));
    });
    if (s) { trace([[EP, 0, EP], [PL - EP, 0, EP], [PL - EP, 0, PP - EP], [EP, 0, PP - EP]], true); g.fillStyle = 'rgba(214,204,190,' + .75 * s + ')'; g.fill(); }
    if (haut < .02) {
      L.forEach(function (b) { trace([[b.x, 0, b.z], [b.x + b.w, 0, b.z], [b.x + b.w, 0, b.z + b.d], [b.x, 0, b.z + b.d]], true); g.globalAlpha = noir * (b.g == null ? 1 : b.g); g.fillStyle = ENCRE; g.fill(); g.globalAlpha = 1; });
    } else {
      L.forEach(function (b) {   /* les faces tournees vers nous : dessus, sud, et le cote que la rotation montre */
        if (b.y1 - b.y0 < .005) return; var x0 = b.x, x1 = b.x + b.w, z0 = b.z, z1 = b.z + b.d, a = b.y0, c = b.y1, d = function (x, y, z) { return ((x - cx) * st + (z - cz) * ct) * ce + y * se; };
        F.push({ p: [[x0, a, z1], [x1, a, z1], [x1, c, z1], [x0, c, z1]], d: d((x0 + x1) / 2, (a + c) / 2, z1), c: b.verre ? 'rgba(126,168,196,.42)' : '#f3f2ee', o: b });
        F.push({ p: [[x1, a, z0], [x1, a, z1], [x1, c, z1], [x1, c, z0]], d: d(x1, (a + c) / 2, (z0 + z1) / 2), c: b.verre ? 'rgba(126,168,196,.42)' : '#c9cbca', o: b });
        if (!b.verre) F.push({ p: [[x0, c, z0], [x1, c, z0], [x1, c, z1], [x0, c, z1]], d: d((x0 + x1) / 2, c, (z0 + z1) / 2), c: c >= haut - .001 ? ENCRE : '#e4e3de', o: b });
      });
      F.sort(function (p, q) { return p.d - q.d; }).forEach(function (f) { trace(f.p, true); g.fillStyle = f.c; g.fill(); g.strokeStyle = f.o.verre ? 'rgba(60,84,104,.6)' : f.c === ENCRE ? ENCRE : 'rgba(27,29,34,.28)'; g.lineWidth = .8; g.stroke(); });
    }
    var plat = 1 - borne(haut / .5); if (plat > 0) MURS.forEach(function (m) {   /* les menuiseries au plan ; orange quand elles se posent */
      m.o.forEach(function (o) {
        var u = o.u; if (u <= 0) return; var a = o[0], b = o[1], c = m.v ? function (p, q) { return [m.x + q, 0, m.z + p]; } : function (p, q) { return [m.x + p, 0, m.z + q]; }, r = b - a, X, i;
        g.globalAlpha = u * plat; g.strokeStyle = n === 1 && v < .92 ? OR : ENCRE; g.lineWidth = n === 1 && v < .92 ? 2.2 : 1.4;
        if (o[2] === 'f') { trace([c(a, 0), c(b, 0), c(b, EP), c(a, EP)], true); g.stroke(); trace([c(a, EP / 2), c(b, EP / 2)]); g.stroke(); }
        else { var sg = m.v ? 1 : -1, q0 = m.v ? EP : 0, an = u * Math.PI / 2; X = [c(a, q0)]; for (i = 0; i <= 14; i++) { var f = an * (1 - i / 14); X.push(c(a + r * Math.cos(f), q0 + sg * r * Math.sin(f))); } trace(X); g.stroke(); }
        g.globalAlpha = 1;
      });
    });
  }
}

/* ==================== LE LETTRAGE ==================== */
var P1 = 'geometrique-gras', P2 = 'romaine-grasse', TEINTES = [[216, 67, 43], [242, 182, 50], [47, 127, 181]];
function polices() {   /* deux typographies de l'app, chargees seulement quand la pop-up s'ouvre */
  var L = W.BPO_lettrage;
  return Promise.all([P1, P2].map(function (p) {
    return L.FONTS[p] ? 0 : new Promise(function (ok, non) { var s = D.createElement('script'); s.onload = ok; s.onerror = non; s.src = 'data/lettrage/polices/' + p + '.js?v=' + L.VER; D.head.appendChild(s); });
  }));
}
function lettrage(g, w, h, n, v) {
  var L = W.BPO_lettrage, F, P = { h: 50, ep: 14, qualite: n === 2 ? 'eco' : 'normale', police: P1, texte: 'BPO', inter: 6 }, vue = -.42 + .3 * Math.sin((n + v) * 1.4), haut = .16, lues = 99, voile = 0, coul = 0, neon = 0, G, ciel, i;
  function vers(c, u) { var T = L.CINTRES.filter(function (x) { return x.l === c; })[0], s = T ? L.cintreSet(T, P) : {}, k; for (k in s) if (typeof s[k] === 'number') P[k] = k === 'ondN' ? s[k] : mele(0, s[k], u); }
  if (n === 0) { lues = v < .08 ? 1 : v < .17 ? 2 : 3; if (v > .52) P.police = P2; }
  else if (n === 1) { coul = entre(v, .04, .2); if (v > .34) { P.relief = 'boitier'; P.trait = 26; P.retrait = 60; } if (v > .64) { P.relief = 'neon'; P.tube = 38; neon = entre(v, .64, .78); vue *= .6; } }
  else {
    coul = 1; P.ep = 12; i = Math.min(2, Math.floor(v * 3)); var u = v * 3 - i, m = Math.min(entre(u, 0, .42), 1 - entre(u, i === 2 ? 2 : .86, 1));
    vers(['Arche', 'Hélice', 'Vague'][i], m); if (i === 1) { m = 1 - .3 * (1 - m); vers('Hélice', m); voile = 1 - Math.min(entre(u, 0, .12), 1 - entre(u, .88, 1)); P.texte = 'BPO BPO BPO'; P.cPlan *= 1.35; P.montee *= .75; haut = .16 + .12 * m; }
  }
  F = L.FONTS[P.police]; if (!F) return;
  P = Object.assign({}, L.PLET, P); G = L.geometrie(P, F).faces;
  /* une fin de jour : le mur fonce quand le neon s'allume */
  ciel = g.createLinearGradient(0, 0, 0, h); ciel.addColorStop(0, 'rgb(' + teinte([92, 112, 132], [20, 24, 36], neon) + ')'); ciel.addColorStop(1, 'rgb(' + teinte([190, 178, 166], [38, 36, 50], neon) + ')'); g.fillStyle = ciel; g.fillRect(0, 0, w, h);
  var cv = Math.cos(vue), sv = Math.sin(vue), ch = Math.cos(haut), sh = Math.sin(haut), B = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9], q = J && J.cadre && J.cadre.mot === P.texte ? J.cadre : null;
  G.forEach(function (f) { f.verts.forEach(function (p) { for (var a = 0; a < 3; a++) { if (p[a] < B[2 * a]) B[2 * a] = p[a]; if (p[a] > B[2 * a + 1]) B[2 * a + 1] = p[a]; } }); });
  var mx = (B[0] + B[1]) / 2, my = (B[2] + B[3]) / 2, mz = (B[4] + B[5]) / 2, dx = (B[1] - B[0]) * Math.abs(cv) + (B[5] - B[4]) * Math.abs(sv), k = Math.min(w * .74 / dx, h * (n === 2 ? .8 : .66) / ((B[3] - B[2]) * ch + (B[5] - B[4]) * sh + .05));
  k = Math.min(k, w * .74 / 1.25); if (q) { k = mele(q.k, k, .12); my = mele(q.y, my, .2); } if (J) J.cadre = { k: k, y: my, mot: P.texte };
  var O = [], E = 3.4;
  G.forEach(function (f) {
    if (f.i >= lues) return;   /* le mot s'ecrit lettre a lettre, sans que la vue bouge */
    var N = f.n, nx = N[0] * cv + N[2] * sv, nz = -N[0] * sv + N[2] * cv, ny = N[1] * ch - nz * sh, nn = N[1] * sh + nz * ch, z = 0, Q = f.verts.map(function (p) {
      var x = p[0] - mx, y = p[1] - my, c = p[2] - mz, X = x * cv + c * sv, Z = -x * sv + c * cv, Y = y * ch - Z * sh, e; Z = y * sh + Z * ch; z += Z; e = E / (E - Z); return [w / 2 + X * k * e, h * .54 - Y * k * e];
    }), ai = 0, a;
    for (a = 0; a < Q.length; a++) { var b = Q[(a + 1) % Q.length]; ai += Q[a][0] * b[1] - b[0] * Q[a][1]; }
    if (ai <= 0) return;   /* de dos */
    O.push({ q: Q, z: z / Q.length + (f.key === 'face' ? .012 : 0), l: borne(.46 + .62 * Math.max(0, nx * -.45 + ny * .55 + nn * .7)), f: f });
  });
  O.sort(function (a, b) { return a.z - b.z; });
  g.lineJoin = 'round'; if (neon) halo();
  O.forEach(function (o) {
    var c = o.f.key === 'face' || P.relief === 'neon' ? teinte([244, 242, 236], TEINTES[(o.f.i || 0) % 11 % 3], coul) : teinte([226, 224, 218], [238, 236, 230], coul), l = o.l * 1.06;
    if (neon) { c = teinte(c, [255, 236, 214], neon * .45); l = mele(l, 1.05, neon); }
    g.fillStyle = g.strokeStyle = 'rgb(' + c.map(function (x) { return Math.round(Math.min(255, x * l)); }) + ')'; chemin(o.q); g.fill(); g.lineWidth = .7; g.stroke();
  });
  if (voile) { g.globalAlpha = voile; g.fillStyle = ciel; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }   /* le mot change dans un fondu */
  function chemin(Q) { g.beginPath(); Q.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath(); }
  function halo() {   /* une seule ombre portee par couleur : la lueur du tube */
    for (var c = 0; c < 3; c++) {
      g.save(); g.beginPath(); O.forEach(function (o) { if ((o.f.i || 0) % 3 === c) o.q.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); });
      g.fillStyle = 'rgb(' + TEINTES[c] + ')'; g.shadowColor = 'rgba(' + TEINTES[c] + ',' + neon + ')'; [44, 16].forEach(function (b) { g.shadowBlur = b * (J ? J.dpr : 1); g.fill(); }); g.restore();
    }
  }
}
function teinte(a, b, v) { return a.map(function (x, i) { return Math.round(mele(x, b[i], v)); }); }

/* ==================== LA POP-UP ==================== */
var CSS = ':host{position:fixed;inset:0;z-index:400;pointer-events:none;font:15px/1.35 Jost,Futura,"Century Gothic",system-ui,sans-serif;color:#f4f4f1}'
+ '*{box-sizing:border-box}[hidden]{display:none!important}button{font:inherit;color:inherit;margin:0;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent}'
+ '.carte{position:absolute;pointer-events:auto;display:flex;flex-direction:column;overflow:hidden;background:#101114;border:1px solid rgba(255,255,255,.18);border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,.45);animation:pose .5s cubic-bezier(.2,.85,.25,1) both}'
+ '@keyframes pose{from{opacity:0;transform:translateY(22px) scale(.97)}}'
+ ':host([data-part]) .carte{animation:none;opacity:0;pointer-events:none;transition:opacity .25s}'
+ '.vue{position:relative;flex:none;overflow:hidden;background:#26282c}canvas{display:block;width:100%;height:100%}'
+ '.neuf{position:absolute;top:12px;inset-inline-start:12px;padding:5px 10px;border-radius:5px;background:#ff8a3d;color:#1b1d22;font-weight:600;font-size:14px;line-height:1.15}'
+ '.x{position:absolute;top:4px;inset-inline-end:4px;width:44px;height:44px;display:grid;place-items:center;padding:0}.x span{width:30px;height:30px;border-radius:50%;background:rgba(16,17,20,.8);display:grid;place-items:center}.x:hover span{background:#101114;color:#ff8a3d}'
+ '.x svg{width:14px;height:14px;stroke:currentColor;stroke-width:2;stroke-linecap:round}'
+ '.dit{flex:1;display:flex;flex-direction:column;padding:15px 18px 12px;min-width:0}h2{margin:0 0 7px;font-size:23px;font-weight:500;line-height:1.15}'
+ '.pas{position:relative;display:block;width:100%;padding:5px 0 5px 14px;text-align:start;line-height:1.3;color:#a9acb1;transition:color .2s}[dir=rtl] .pas{padding:5px 14px 5px 0}.pas:hover{color:#f4f4f1}.pas[aria-current]{color:#f4f4f1}'
+ '.pas i{position:absolute;inset-block:6px;inset-inline-start:0;width:3px;border-radius:2px;background:rgba(255,255,255,.2);overflow:hidden}.pas b{position:absolute;inset:0;background:#ff8a3d;transform:scaleY(0);transform-origin:top}'
+ '.bas{display:flex;align-items:center;flex-wrap:wrap;gap:4px 18px;margin-top:11px}.va{min-height:44px;padding:8px 17px;border-radius:9px;background:#ff8a3d;color:#1b1d22;font-weight:600}.va:hover{background:#ffa263}'
+ '.autre{min-height:44px;padding:0;color:#c9cbce;font-size:14px;text-decoration:underline;text-underline-offset:.25em;text-decoration-color:rgba(255,255,255,.35)}.autre:hover{color:#ff8a3d}'
+ 'button:focus-visible{outline:2px solid #ff8a3d;outline-offset:2px;border-radius:6px}.va:focus-visible{outline-color:#f4f4f1}'
+ '.couche{flex-direction:row}.couche .dit{overflow:auto;padding:12px 16px 8px}.couche h2{font-size:20px;margin-bottom:3px}.couche .pas{font-size:14px;padding-block:3px}.couche .bas{margin-top:5px}'
+ '@media(prefers-reduced-motion:reduce){.carte{animation:none}}';

function cadre(e) { var r = e && e.getBoundingClientRect(); return r && r.width > 4 && r.height > 4 ? r : null; }
function place() {   /* au milieu de la vue laissee libre ; au telephone, au-dessus du gros bouton rond */
  var q = J, v = cadre(el('vp')) || { left: 0, top: 0, right: innerWidth, bottom: innerHeight }, x0 = Math.max(0, v.left), x1 = Math.min(innerWidth, v.right), y0 = Math.max(0, v.top), y1 = Math.min(innerHeight, v.bottom), a = tel() ? null : cadre(el('bpo-amb')), o = cadre(D.querySelector('#telOng')), c = cadre(el('ctOeil')), m = cadre(el('majBand')), l, hv, couche, h;
  if (a && a.height > 120 && a.left >= x0 - 2) { if (x1 - a.right >= 400) x0 = a.right; else if (a.left - x0 >= 400) x1 = a.left; }
  if (o && tel()) { if (o.width > innerWidth / 2) y1 = Math.min(y1, o.top); else if (o.left < 10) x0 = Math.max(x0, o.right); else x1 = Math.min(x1, o.left); }
  if (m && m.bottom > y0 && m.top < y0 + 60) y0 = m.bottom;
  if (c && tel() && innerHeight > innerWidth) y1 = Math.min(y1, c.top);
  couche = y1 - y0 < 430 && x1 - x0 > 520; q.carte.classList.toggle('couche', couche); h = y1 - y0 - 16;
  if (couche) { l = Math.min(700, x1 - x0 - 24); hv = Math.min(h, 300); q.vue.style.width = Math.round(l * .46) + 'px'; q.vue.style.height = hv + 'px'; q.carte.style.maxHeight = hv + 2 + 'px'; }
  else { l = Math.min(420, x1 - x0 - 24); q.vue.style.width = 'auto'; q.carte.style.maxHeight = 'none'; q.carte.style.width = l + 'px'; hv = q.dit.offsetHeight; hv = Math.max(110, Math.min(l * .64, h - hv)); q.vue.style.height = Math.round(hv) + 'px'; }
  q.carte.style.width = l + 'px'; q.carte.style.left = Math.round((x0 + x1 - l) / 2) + 'px'; q.carte.style.top = Math.round(Math.max(y0 + 8, (y0 + y1 - q.carte.offsetHeight) / 2)) + 'px';
  q.w = q.vue.clientWidth; q.hv = q.vue.clientHeight; q.dpr = Math.min(2, W.devicePixelRatio || 1); q.cv.width = Math.round(q.w * q.dpr); q.cv.height = Math.round(q.hv * q.dpr); q.cadre = null; peint();
}
function peint() {
  var q = J, g = q.cv.getContext('2d'); g.setTransform(q.dpr, 0, 0, q.dpr, 0, 0); g.globalAlpha = 1;
  try { q.N.dessine(g, q.w, q.hv, q.n, q.repos ? q.N.fin || .8 : borne(q.t / q.N.pas[q.n][1])); } catch (e) { console.warn('BPO flash :', e); ferme(); }
}
function image(ms) {
  if (!J) return; var q = J, d; q.raf = requestAnimationFrame(image);
  if (W.MODE !== q.mode || !libre()) { ferme(); return; }
  if (ms - q.av < 30) return; d = Math.min(100, ms - q.av); q.av = ms;   /* trente images par seconde : la scene passe d'abord */
  if (q.repos || !q.pret) return;
  q.t += d; if (q.t >= q.N.pas[q.n][1]) { etape((q.n + 1) % q.N.pas.length); }
  peint(); if (J) q.L[q.n].b.style.transform = 'scaleY(' + borne(q.t / q.N.pas[q.n][1]) + ')';
}
function etape(n) {
  var q = J; q.n = n; q.t = 0; if (q.repos) q.cadre = null;
  q.L.forEach(function (p, i) { p.b.style.transform = 'scaleY(' + (i === n && q.repos ? 1 : 0) + ')'; if (i === n) p.e.setAttribute('aria-current', 'step'); else p.e.removeAttribute('aria-current'); });
}
function montre(N, essai) {
  if (J) J.h.remove(), cancelAnimationFrame(J.raf), J = null; else { D.addEventListener('keydown', touche); W.addEventListener('resize', cale); }
  var h = D.createElement('div'), r = h.attachShadow({ mode: 'open' }), L = NEWS.filter(function (n) { return n.la(); }), S = L[(L.indexOf(N) + 1) % L.length], q;
  h.id = 'bpoFlash';
  r.innerHTML = '<style>' + CSS + '</style><section class="carte" role="dialog" aria-labelledby="ti"><div class="vue"><canvas aria-hidden="true"></canvas><span class="neuf"></span></div><div class="dit"><h2 id="ti"></h2><div class="liste"></div><div class="bas"><button type="button" class="va"></button><button type="button" class="autre"></button></div></div>'
    + '<button type="button" class="x"><span><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2 2 12"/></svg></span></button></section>';
  function s(c) { return r.querySelector(c); }
  J = q = { N: N, h: h, mode: W.MODE, essai: essai, n: 0, t: 0, av: 0, repos: calme(), pret: !N.prepare, carte: s('.carte'), vue: s('.vue'), cv: s('canvas'), dit: s('.dit') };
  q.carte.lang = lgTX; q.carte.dir = lgTX === 'ar' ? 'rtl' : 'ltr';
  s('.neuf').textContent = t('Nouveau'); s('h2').textContent = t(N.titre); s('.va').textContent = t(N.bouton); s('.x').setAttribute('aria-label', t('Fermer'));
  q.L = N.pas.map(function (p, i) { var e = D.createElement('button'), a = D.createElement('i'), b = D.createElement('b'); e.type = 'button'; e.className = 'pas'; a.appendChild(b); e.appendChild(a); e.appendChild(D.createTextNode(t(p[0]))); e.onclick = function () { etape(i); if (q.pret) peint(); }; s('.liste').appendChild(e); return { e: e, b: b }; });
  s('.va').onclick = function () { ferme(); try { N.va(); } catch (e) { console.warn('BPO flash :', e); } };
  s('.autre').hidden = S === N; s('.autre').textContent = t('À voir aussi :') + ' ' + t(S.titre); s('.autre').onclick = function () { montre(S, essai); var b = J && J.h.shadowRoot.querySelector('.va'); if (b) b.focus({ preventScroll: true }); };
  s('.x').onclick = ferme; h.addEventListener('keydown', function (e) { if (e.key !== 'Escape') e.stopPropagation(); });
  D.body.appendChild(h); if (!essai) note(N.id);
  etape(0); place(); q.raf = requestAnimationFrame(image);
  if (N.prepare) N.prepare().then(function () { if (J === q) { q.pret = true; peint(); } }, function () { if (J === q) { q.vue.style.display = 'none'; place(); } });
}
function touche(e) { if (e.key === 'Escape') ferme(); }
function cale() { if (!J) return; place(); clearTimeout(J.cale); J.cale = setTimeout(function () { if (J) place(); }, 350); }
function ferme() {
  if (!J) return; var q = J; cancelAnimationFrame(q.raf); clearTimeout(q.cale); J = null; D.removeEventListener('keydown', touche); W.removeEventListener('resize', cale);
  q.h.setAttribute('data-part', ''); setTimeout(function () { q.h.remove(); }, 280);
}
/* rien d'autre n'est ouvert par-dessus la vue */
function libre() { return !W.MEP_MODE && !W.BPO_RENDU_OUVERT && !R.classList.contains('marche') && !R.classList.contains('td-ouverte') && !el('made-with') && !el('bpoAccueil') && !el('mw-boot') && !(W.BPO_visite && W.BPO_visite.enCours() >= 0); }

/* ---- a l'arrivee ---- */
function guette(N, essai) {
  var t0 = Date.now(), vu = 0, veille; function geste() { vu = Date.now(); }
  ['pointerdown', 'wheel', 'keydown'].forEach(function (n) { W.addEventListener(n, geste, { capture: true, passive: true }); });
  veille = setInterval(function () {
    var A = W.BPO_ambiance, devant = el('bpoAccueil') || el('made-with') || el('mw-boot');
    if (J) { fin(); return; }   /* ouverte a la main : rien ne vient la remplacer */
    if (!devant && (W.MODE !== 'scene' || (W.SCENE.instances || []).length || R.classList.contains('td-ouverte')) || Date.now() - t0 > 6e5) { fin(); return; }
    if (D.hidden || !libre() || (W.BPO_visite && W.BPO_visite.attend()) || !A || (A.etat.on && A.film.etat() !== 'pret') || R.classList.contains('ck-menu')) { vu = Date.now(); return; }
    if (Date.now() - vu < CALME) return;
    fin(); textes().then(function () { if (!J && W.MODE === 'scene' && libre()) montre(N, essai); });
  }, 250);
  function fin() { clearInterval(veille); ['pointerdown', 'wheel', 'keydown'].forEach(function (n) { W.removeEventListener(n, geste, { capture: true }); }); }
}
function lien() {   /* dans Tutoriels, avant « Toutes les videos » */
  var p = el('tutoPanel'), a; if (!p || el('flashLien')) return;
  a = D.createElement('a'); a.id = 'flashLien'; a.href = 'app.html'; a.setAttribute('data-nom-auto', '1');
  a.addEventListener('click', function (e) { e.preventDefault(); if (W.BPO_visite) W.BPO_visite.ferme(); var N = NEWS.filter(function (n) { return n.la(); })[0]; if (N) textes().then(function () { setTimeout(function () { if (libre()) montre(N, false); }, 300); }); });
  p.insertBefore(a, p.querySelector('.tutoTout')); nom(); D.addEventListener('bpo-lang', function () { setTimeout(nom, 0); });
  function nom() { textes().then(function () { a.textContent = t('Nouveautés'); }); }
}
function part() {
  lien(); if (!W.BPO_ARRIVEE) return;
  var m = /[?&]flash=(\w+)/.exec(location.search), N = m && NEWS.filter(function (n) { return n.id === m[1] && n.la(); })[0];
  if (N) guette(N, true); else if (!W.BPO_ACCUEIL && (N = aAnnoncer())) guette(N, false);
}
W.BPO_flash = { montre: function (id) { var N = NEWS.filter(function (n) { return n.id === id; })[0]; return N ? textes().then(function () { montre(N, true); }) : Promise.resolve(); }, ferme: ferme, enCours: function () { return J ? J.N.id : null; },
  arret: function (n, v, suite) { if (J) { J.repos = true; if (!suite || n !== J.n) { var c = J.cadre; etape(n); if (suite) J.cadre = c; } J.N.fin = v; peint(); } } };   /* arret : une image precise, pour les captures et les films (suite : le cadrage continue) */
if (D.readyState === 'complete') part(); else W.addEventListener('load', part);
})();
