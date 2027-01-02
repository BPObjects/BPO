/* ============================================================================
   BPO — terrains de sport (02/01/2027, demande AL)
   ----------------------------------------------------------------------------
   Un terrain prêt à poser : aire de jeu aux cotes réglementaires, dégagements,
   tracé complet, équipements (buts, filets, paniers, poteaux), clôture et
   pare-ballons, mâts d'éclairage.
     SPORT       26 terrains ; chacun arrive avec ses cotes, son revêtement et
                 ses couleurs d'usage, puis tout se règle.
     COULEURS    aire de jeu, zones, dégagements, lignes, secondes lignes,
                 équipements, filets, clôture, poteaux, mâts : une couleur
                 libre par élément, et des ambiances toutes faites.
     CLÔTURE     grillage, panneaux rigides, barreaudage, main courante, filet
                 pare-ballons, palissade pleine, parois de padel, balustrade de
                 patinoire ; hauteur propre derrière les buts, côtés au choix,
                 portillons.
   Cotes des réglages en centimètres, calcul en mètres. x court dans la longueur
   du terrain, z dans sa largeur. Le tracé est posé en couches de 2,5 mm au-dessus
   du revêtement : dégagements, aire de jeu, zones, lignes.
   plan(P) ne dessine rien : il sert au dessin, au métré et aux essais.
   ============================================================================ */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_tsport) return;
const TAU = Math.PI*2, PI = Math.PI, cos = Math.cos, sin = Math.sin, min = Math.min, max = Math.max, hyp = Math.hypot, abs = Math.abs, sqrt = Math.sqrt;
const lim = (v, a, b) => max(a, min(b, v));
const num = (v, d) => { v = +v; return isFinite(v) ? v : d; };
const rvb = h => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '')); if (!m) return [200, 200, 200]; const n = parseInt(m[1], 16); return [n>>16, (n>>8)&255, n&255]; };
const mele = (c, d, k) => c.map((v, i) => Math.round(v+(d[i]-v)*k));

/* ---- revêtements : nom, poli, texture photo, couleurs d'usage (aire, zones, dégagements) ---- */
const REVS = {
  gazon: ['Gazon naturel', .95, 'gazon', ['#3f8f3a', '#347d33', '#2f7a33']], synth: ['Gazon synthétique', .95, 'gazon', ['#2e8b57', '#25764a', '#256f45']],
  resine: ['Résine sportive', .55, null, null], terre: ['Terre battue', .95, 'terre_battue', ['#c4623a', '#c4623a', '#a9522f']],
  tartan: ['Piste synthétique', .85, null, ['#b8433a', '#a63a32', '#7d8288']], enrobe: ['Enrobé', .9, 'pbr_enrobe_noir', ['#55585d', '#44474c', '#6a6d72']],
  beton: ['Béton', .85, 'beton_lisse', ['#a9a9a4', '#949490', '#bdbdb8']], sable: ['Sable', 1, 'quartz_sable', ['#e3cfa0', '#d9c38f', '#e3cfa0']],
  stabilise: ['Sable stabilisé', .95, 'beton_sable', ['#d8c39a', '#ccb588', '#d8c39a']], parquet: ['Parquet', .35, 'pbr_parquet_lames', ['#c99a5b', '#b98848', '#c99a5b']],
  glace: ['Glace', .08, null, ['#f3f7fb', '#9fd0f0', '#f3f7fb']]
};
const AMBIANCES = [['Vert', '#3f8f3a', '#347d33', '#2c6e2e'], ['Bleu et vert', '#2f6fb5', '#24578f', '#3a8a4a'], ['Terre battue', '#c4623a', '#b25532', '#a9522f'], ['Bleu', '#2d6cc0', '#1f4f96', '#5a9ad8'],
  ['Rouge et vert', '#b8433a', '#9c362f', '#3a8a4a'], ['Violet et vert', '#6a4fa8', '#4f3a86', '#3a8a4a'], ['Orange et bleu', '#e08a3c', '#c97428', '#2f6fb5'], ['Gris', '#8a8f94', '#6e7378', '#a9adb1'], ['Ocre', '#d2a35c', '#c08f4a', '#b98a4c'], ['Noir', '#3a3d42', '#2a2c30', '#55595f']];
const CLOTS = [['aucune', 'Sans'], ['grillage', 'Grillage'], ['rigide', 'Panneaux rigides'], ['barreau', 'Barreaudage'], ['mc', 'Main courante'], ['pare', 'Filet pare-ballons'], ['pleine', 'Palissade pleine'], ['padel', 'Parois de padel'], ['balustrade', 'Balustrade et vitrage']];

/* ---- réglages ---- */
const BASE = { sport: 'football', long: 10500, larg: 6800, margeL: 400, margeC: 300, coin: 0, ep: 2, lw: 10,
  rev: 'gazon', tex: 0, tonte: 'bandes', tonteL: 550, colSol: '#3f8f3a', colZone: '#347d33', colMarge: '#2f7a33', colLigne: '#ffffff', colLigne2: '#ffd21f',
  equip: 1, filetH: 0, colEquip: '#ffffff', colFilet: '#e6e6e6',
  clot: 'aucune', clotCotes: 'tour', clotH: 200, fondH: 600, clotDist: 0, clotPas: 250, porte: 1, porteL: 120, colClot: '#2e7d4f', colPoteau: '#2e7d4f',
  mats: 0, matH: 1200, colMat: '#9aa0a6',
  bancs: 'aucun', bancL: 500, bancCote: 'A', colBanc: '#8f969c', colAssise: '#1f4f96',
  trib: 'aucune', tribType: 'gradins', tribRangs: 6, tribL: 0, tribDist: 300, tribGiron: 80, tribMarche: 40, tribH0: 40, tribToit: 0, colTrib: '#b9b9b4', colSiege: '#1f4f96', colGarde: '#8f969c', colToit: '#d9dde1',
  couloirs: 8, centre: 'football', pistes: 1, enbut: 1000 };
const VERT = { rev: 'gazon', colSol: '#3f8f3a', colZone: '#347d33', colMarge: '#2f7a33' };
const DUR = { rev: 'resine', tonte: 'aucune', lw: 5 };
/* id, nom du bouton, nom de l'objet, réglages propres (le reste vient de BASE) */
const SPORTS = [
  ['football', 'Football', 'Terrain de football', {}],
  ['foot8', 'Football à 8', 'Terrain de football à 8', { long: 6000, larg: 4500, margeL: 300, margeC: 200 }],
  ['foot5', 'Football à 5', 'Terrain de football à 5', { long: 3500, larg: 2500, margeL: 0, margeC: 0, rev: 'synth', tonte: 'aucune', lw: 8, colSol: '#2e8b57', colZone: '#25764a', colMarge: '#256f45', clot: 'rigide', clotH: 200, fondH: 500 }],
  ['futsal', 'Futsal', 'Terrain de futsal', Object.assign({}, DUR, { long: 4000, larg: 2000, margeL: 200, margeC: 100, lw: 8, colSol: '#2d6cc0', colZone: '#1f4f96', colMarge: '#1f4f96' })],
  ['handball', 'Handball', 'Terrain de handball', Object.assign({}, DUR, { long: 4000, larg: 2000, margeL: 200, margeC: 100, colSol: '#2d6cc0', colZone: '#d9a441', colMarge: '#1f4f96' })],
  ['basket', 'Basket-ball', 'Terrain de basket', Object.assign({}, DUR, { long: 2800, larg: 1500, margeL: 200, margeC: 200, colSol: '#2f6fb5', colZone: '#b8433a', colMarge: '#3a8a4a' })],
  ['basket3', 'Basket 3×3', 'Terrain de basket 3×3', Object.assign({}, DUR, { long: 1100, larg: 1500, margeL: 150, margeC: 150, colSol: '#55585d', colZone: '#c4452f', colMarge: '#3a3d42' })],
  ['volley', 'Volley-ball', 'Terrain de volley', Object.assign({}, DUR, { long: 1800, larg: 900, margeL: 300, margeC: 300, colSol: '#e08a3c', colZone: '#c97428', colMarge: '#2f8f83' })],
  ['beach', 'Beach-volley', 'Terrain de beach-volley', { long: 1600, larg: 800, margeL: 300, margeC: 300, rev: 'sable', tonte: 'aucune', lw: 5, colSol: '#e3cfa0', colZone: '#d9c38f', colMarge: '#e3cfa0', colLigne: '#1e4fb4' }],
  ['beachsoccer', 'Beach soccer', 'Terrain de beach soccer', { long: 3700, larg: 2800, margeL: 200, margeC: 200, rev: 'sable', tonte: 'aucune', colSol: '#e3cfa0', colZone: '#d9c38f', colMarge: '#e3cfa0', colLigne: '#1e4fb4' }],
  ['tennis', 'Tennis', 'Court de tennis', Object.assign({}, DUR, { long: 2377, larg: 1097, margeL: 640, margeC: 366, colSol: '#2f6fb5', colZone: '#24578f', colMarge: '#3a8a4a', colFilet: '#2a2c2e', clot: 'grillage', clotH: 300, fondH: 400 })],
  ['padel', 'Padel', 'Court de padel', { long: 2000, larg: 1000, margeL: 0, margeC: 0, rev: 'synth', tonte: 'aucune', lw: 5, colSol: '#2d6cc0', colZone: '#1f4f96', colMarge: '#2d6cc0', colFilet: '#2a2c2e', clot: 'padel', clotH: 300, fondH: 400, clotPas: 200, colClot: '#2a2c2e', colPoteau: '#2a2c2e' }],
  ['pickleball', 'Pickleball', 'Terrain de pickleball', Object.assign({}, DUR, { long: 1341, larg: 610, margeL: 244, margeC: 152, colSol: '#2f6fb5', colZone: '#4a9a5a', colMarge: '#1f4f96', colFilet: '#2a2c2e' })],
  ['badminton', 'Badminton', 'Terrain de badminton', Object.assign({}, DUR, { long: 1340, larg: 610, margeL: 200, margeC: 200, lw: 4, colSol: '#3a8a4a', colZone: '#2f6f3c', colMarge: '#2f6f3c' })],
  ['rugby', 'Rugby', 'Terrain de rugby', { long: 10000, larg: 7000, margeL: 350, margeC: 350 }],
  ['amfoot', 'Football américain', 'Terrain de football américain', { long: 10973, larg: 4877, margeL: 300, margeC: 300, colZone: '#1f4f96' }],
  ['hockey', 'Hockey sur gazon', 'Terrain de hockey sur gazon', { long: 9140, larg: 5500, margeL: 300, margeC: 200, rev: 'synth', tonte: 'aucune', lw: 7.5, colSol: '#2e8b57', colZone: '#25764a', colMarge: '#256f45' }],
  ['glace', 'Hockey sur glace', 'Patinoire de hockey', { long: 6000, larg: 3000, margeL: 0, margeC: 0, coin: 850, rev: 'glace', tonte: 'aucune', lw: 5, colSol: '#f3f7fb', colZone: '#9fd0f0', colMarge: '#f3f7fb', colLigne: '#c8102e', colLigne2: '#1d4f9c', colEquip: '#c8102e', clot: 'balustrade', clotH: 287, fondH: 347, clotPas: 200, colClot: '#ffffff', colPoteau: '#d0d4d8' }],
  ['baseball', 'Baseball', 'Terrain de baseball', { long: 9900, larg: 2743, margeL: 0, margeC: 600, tonte: 'aucune', colZone: '#b5734a', clot: 'grillage', clotH: 240, fondH: 0, porte: 0 }],
  ['softball', 'Softball', 'Terrain de softball', { long: 6700, larg: 1829, margeL: 0, margeC: 500, tonte: 'aucune', colZone: '#b5734a', clot: 'grillage', clotH: 240, fondH: 0, porte: 0 }],
  ['athle', 'Athlétisme', 'Piste d’athlétisme', { long: 8439, larg: 7300, margeL: 200, margeC: 200, rev: 'tartan', tonte: 'aucune', lw: 5, colSol: '#b8433a', colZone: '#3f8f3a', colMarge: '#7d8288' }],
  ['petanque', 'Pétanque', 'Boulodrome', { long: 1500, larg: 400, margeL: 0, margeC: 0, rev: 'stabilise', tonte: 'aucune', lw: 2, colSol: '#d8c39a', colZone: '#ccb588', colMarge: '#d8c39a', colEquip: '#8a5a34' }],
  ['multi', 'Multisport', 'Terrain multisport', { long: 2400, larg: 1200, margeL: 0, margeC: 0, rev: 'synth', tonte: 'aucune', lw: 6, colSol: '#3a8a4a', colZone: '#b8433a', colMarge: '#3a8a4a', clot: 'barreau', clotH: 100, fondH: 300 }],
  ['netball', 'Netball', 'Terrain de netball', Object.assign({}, DUR, { long: 3050, larg: 1525, margeL: 305, margeC: 305, colSol: '#2f6fb5', colZone: '#b8433a', colMarge: '#3a8a4a' })],
  ['cricket', 'Cricket', 'Terrain de cricket', { long: 15000, larg: 13700, margeL: 300, margeC: 300, tonte: 'aucune', lw: 5, colZone: '#d6c79a' }],
  ['ultimate', 'Ultimate', 'Terrain d’ultimate', { long: 10000, larg: 3700, margeL: 300, margeC: 300 }]
];
const sportDe = id => SPORTS.find(s => s[0] === id) || SPORTS[0];
const preset = id => Object.assign({}, BASE, sportDe(id)[3], { sport: sportDe(id)[0] });
const PO = Object.assign({}, BASE);
function complete(src) { if (!src) return; for (const k in BASE) if (src[k] === undefined) src[k] = BASE[k]; }
/* ce que chaque sport montre dans ses réglages */
const A_FILET = { volley: 243, beach: 243, tennis: 91.4, padel: 88, pickleball: 86, badminton: 155 };
const A_ZONE = { handball: 1, futsal: 1, foot5: 1, basket: 1, basket3: 1, pickleball: 1, amfoot: 1, glace: 1, baseball: 1, softball: 1, athle: 1, multi: 1, netball: 1, cricket: 1, ultimate: 1 };
const A_LIGNE2 = { glace: 1, multi: 1 };
const SANS_LARG = { baseball: 1, softball: 1 };

/* ============================ CONTOURS ============================ */
function rectRond(a, b, r) { r = min(r, a, b); if (r < .01) return [[-a, -b], [a, -b], [a, b], [-a, b]]; const Q = [], n = max(4, Math.ceil(r*2.2)); [[a-r, -b+r, -PI/2], [a-r, b-r, 0], [-a+r, b-r, PI/2], [-a+r, -b+r, PI]].forEach(c => { for (let j = 0; j <= n; j++) { const t = c[2]+PI/2*j/n; Q.push([c[0]+r*cos(t), c[1]+r*sin(t)]); } }); return Q; }
function stade(h, r) { const Q = [], n = 28; for (let j = 0; j <= n; j++) { const t = -PI/2+PI*j/n; Q.push([h+r*cos(t), r*sin(t)]); } for (let j = 0; j <= n; j++) { const t = PI/2+PI*j/n; Q.push([-h+r*cos(t), r*sin(t)]); } return Q; }
function ellipse(a, b) { const Q = [], n = 72; for (let j = 0; j < n; j++) Q.push([a*cos(TAU*j/n), b*sin(TAU*j/n)]); return Q; }
function secteur(cx, cz, R) { const Q = [[cx, cz]], n = 36; for (let j = 0; j <= n; j++) Q.push([cx+R*cos(PI/2*j/n), cz+R*sin(PI/2*j/n)]); return Q; }
const aire = Q => { let A = 0; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i+1)%Q.length]; A += a[0]*b[1]-b[0]*a[1]; } return A/2; };
/* contour convexe repoussé de d vers l'extérieur */
function decale(Q, d) { if (abs(d) < 1e-6) return Q.slice(); const sg = aire(Q) >= 0 ? 1 : -1, n = Q.length, out = [];
  for (let i = 0; i < n; i++) { const a = Q[(i-1+n)%n], b = Q[i], c = Q[(i+1)%n]; let u = [b[0]-a[0], b[1]-a[1]], v = [c[0]-b[0], c[1]-b[1]]; const lu = hyp(u[0], u[1]) || 1, lv = hyp(v[0], v[1]) || 1; u = [u[0]/lu, u[1]/lu]; v = [v[0]/lv, v[1]/lv];
    const n1 = [u[1]*sg, -u[0]*sg], n2 = [v[1]*sg, -v[0]*sg]; let m = [n1[0]+n2[0], n1[1]+n2[1]]; const lm = hyp(m[0], m[1]) || 1; m = [m[0]/lm, m[1]/lm]; const k = d/max(.3, m[0]*n1[0]+m[1]*n1[1]); out.push([b[0]+m[0]*k, b[1]+m[1]*k]); }
  return out; }

/* ============================ TRACÉ : le crayon ============================ */
function crayon(w) {
  const D = { w, F: [], EQ: [], ligne: 0, sx: 1, ox: 0, oz: 0, ck: 'Ligne' };
  const pt = (x, z) => [D.ox+D.sx*x, D.oz+z];
  D.Z = (Q, ck, couche) => { D.F.push({ p: Q.map(q => pt(q[0], q[1])), ck: ck || 'Zone', y: couche == null ? 2 : couche }); };
  D.L = (x0, z0, x1, z1, lw, ck, tiret) => { lw = lw || D.w; const l = hyp(x1-x0, z1-z0); if (l < 1e-6) return; const ux = (x1-x0)/l, uz = (z1-z0)/l, nx = -uz*lw/2, nz = ux*lw/2;
    const un = (s0, s1) => { const a = [x0+ux*s0, z0+uz*s0], b = [x0+ux*s1, z0+uz*s1]; D.F.push({ p: [pt(a[0]+nx, a[1]+nz), pt(b[0]+nx, b[1]+nz), pt(b[0]-nx, b[1]-nz), pt(a[0]-nx, a[1]-nz)], ck: ck || D.ck, y: 6 }); D.ligne += s1-s0; };
    if (!tiret) return un(0, l); const pas = tiret[0]+tiret[1], n = max(1, Math.round((l+tiret[1])/pas)), e = (l+tiret[1])/n, on = e*tiret[0]/pas; for (let i = 0; i < n; i++) un(i*e, min(l, i*e+on)); };
  /* rectangle tracé, les lignes à l'intérieur de ses cotes */
  D.box = (x0, z0, x1, z1, lw, ck) => { lw = lw || D.w; const h = lw/2; D.L(x0, z0+h, x1, z0+h, lw, ck); D.L(x0, z1-h, x1, z1-h, lw, ck); D.L(x0+h, z0, x0+h, z1, lw, ck); D.L(x1-h, z0, x1-h, z1, lw, ck); };
  /* arc : r est le rayon au bord extérieur de la ligne */
  D.A = (cx, cz, r, a0, a1, lw, ck, tiret) => { lw = lw || D.w; const rc = r-lw/2; if (rc <= 0 || a1 <= a0) return; const da = a1-a0, pasA = TAU/(r > 20 ? 144 : r > 5 ? 80 : r > 1.5 ? 48 : 24);
    const un = (t0, t1) => { const n = max(1, Math.ceil((t1-t0)/pasA)); for (let i = 0; i < n; i++) { const u = t0+(t1-t0)*i/n, v = t0+(t1-t0)*(i+1)/n, ri = rc-lw/2, re = rc+lw/2; D.F.push({ p: [pt(cx+re*cos(u), cz+re*sin(u)), pt(cx+re*cos(v), cz+re*sin(v)), pt(cx+ri*cos(v), cz+ri*sin(v)), pt(cx+ri*cos(u), cz+ri*sin(u))], ck: ck || D.ck, y: 6 }); } D.ligne += (t1-t0)*rc; };
    if (!tiret) return un(a0, a1); const l = da*rc, pas = tiret[0]+tiret[1], n = max(1, Math.round((l+tiret[1])/pas)), e = (l+tiret[1])/n, on = e*tiret[0]/pas; for (let i = 0; i < n; i++) un(a0+i*e/rc, min(a1, a0+(i*e+on)/rc)); };
  D.disque = (cx, cz, r, ck, couche) => { const Q = []; for (let i = 0; i < 16; i++) Q.push([cx+r*cos(TAU*i/16), cz+r*sin(TAU*i/16)]); D.Z(Q, ck || D.ck, couche == null ? 6 : couche); };
  D.ligneBrisee = (Q, ferme, lw, ck, tiret) => { for (let i = 0; i+1 < Q.length || (ferme && i < Q.length); i++) { const a = Q[i], b = Q[(i+1)%Q.length]; D.L(a[0], a[1], b[0], b[1], lw, ck, tiret); } };
  /* les deux bouts : f dessine le bout des x positifs */
  D.sym = f => { const s = D.sx; [1, -1].forEach(k => { D.sx = s*k; f(D.sx); }); D.sx = s; };
  D.eq = f => { const s = D.sx, ox = D.ox, oz = D.oz; D.EQ.push(S => f(S, s, ox, oz)); };
  return D;
}
const secteurPoly = (cx, cz, r, a0, a1, n) => { const Q = []; for (let i = 0; i <= n; i++) { const t = a0+(a1-a0)*i/n; Q.push([cx+r*cos(t), cz+r*sin(t)]); } return Q; };

/* ============================ LES SPORTS ============================ */
/* a, b : demi-longueur et demi-largeur de l'aire de jeu, en mètres */
function tFoot(D, a, b, v) {
  const w = D.w, k = min(1, 2*a/(2*v.pa[0]+2*v.rc+1), 2*b/(v.pa[1]+1));
  D.box(-a, -b, a, b); D.L(0, -b, 0, b); D.A(0, 0, v.rc*k, 0, TAU); D.disque(0, 0, max(.11, w));
  D.sym(() => { const pd = v.pa[0]*k, pw = v.pa[1]*k/2, xp = a-v.pen*k; D.box(a-pd, -pw, a, pw); if (v.ga) D.box(a-v.ga[0]*k, -v.ga[1]*k/2, a, v.ga[1]*k/2); D.disque(xp, 0, max(.11, w));
    if (v.arc) { const t = Math.acos(lim((pd-v.pen*k)/(v.rc*k), -1, 1)); D.A(xp, 0, v.rc*k, PI-t, PI+t); }
    D.A(a, b, 1*k, PI, PI*1.5); D.A(a, -b, 1*k, PI/2, PI);
    D.eq((S, s) => { S.but(s*a, s, v.but[0], v.but[1], v.but[2], .06); S.fanion(s*a, b); S.fanion(s*a, -b); }); });
}
/* surface de but en arcs de cercle autour des poteaux (handball, futsal) */
function tSalle(D, a, b, v) {
  const w = D.w, g = v.but[0]/2, k = min(1, 2*b/(2*v.r+2*g+.5), 2*a/(2*v.r+6)), r = v.r*k, arcs = (rr, lw, ck, tiret) => { const t = Math.asin(lim((b-g)/rr, 0, 1)); D.A(a, g, rr, PI-t, PI, lw, ck, tiret); D.A(a, -g, rr, PI, PI+t, lw, ck, tiret); D.L(a-rr+(lw || w)/2, -g, a-rr+(lw || w)/2, g, lw, ck, tiret); };
  D.box(-a, -b, a, b); D.L(0, -b, 0, b); D.A(0, 0, v.rc*k, 0, TAU);
  D.sym(() => { D.Z([[a, g+r]].concat(secteurPoly(a, g, r, PI/2, PI, 14), secteurPoly(a, -g, r, PI, PI*1.5, 14), [[a, -g-r]]), 'Zone', 2); arcs(r);
    if (v.hand) { arcs(9*k, null, null, [.15, .15]); D.L(a-7*k, -.5, a-7*k, .5); D.L(a-4*k, -.075, a-4*k, .075); D.L(4.5*k, b-.15, 4.5*k, b+.15); D.L(4.5*k, -b-.15, 4.5*k, -b+.15); }
    else { D.disque(a-6*k, 0, max(.08, w)); D.disque(a-10*k, 0, max(.08, w)); D.A(a, b, .25, PI, PI*1.5); D.A(a, -b, .25, PI/2, PI); }
    D.eq((S, s) => S.but(s*a, s, v.but[0], v.but[1], v.but[2], .04)); });
}
/* un bout de terrain de basket : x = a est la ligne de fond */
function basketBout(D, a, b, k, ck) {
  const xb = a-1.575*k, zs = b-.9*k, r3 = 6.75*k, t = Math.asin(lim(zs/r3, 0, 1));
  D.Z([[a-5.8*k, -2.45*k], [a, -2.45*k], [a, 2.45*k], [a-5.8*k, 2.45*k]], 'Zone', 2); D.box(a-5.8*k, -2.45*k, a, 2.45*k, null, ck); D.A(a-5.8*k, 0, 1.8*k, PI/2, PI*1.5, null, ck);
  D.L(xb-r3*cos(t), zs-D.w/2, a, zs-D.w/2, null, ck); D.L(xb-r3*cos(t), -zs+D.w/2, a, -zs+D.w/2, null, ck); D.A(xb, 0, r3, PI-t, PI+t, null, ck); D.A(xb, 0, 1.25*k, PI/2, PI*1.5, null, ck);
}
function tBasket(D, a, b, demi) {
  const k = min(1, 2*b/15, demi ? 2*a/9 : 2*a/19); D.box(-a, -b, a, b);
  if (demi) { basketBout(D, a, b, k); D.eq((S, s) => S.panier(s*a, s)); return; }
  D.L(0, -b, 0, b); D.A(0, 0, 1.8*k, 0, TAU); D.sym(() => { basketBout(D, a, b, k); D.eq((S, s) => S.panier(s*a, s)); });
}
function filet(D, P, z, hPot, hHaut, hBas, hMil) { const h = num(P.filetH, 0) > 0 ? num(P.filetH, 0)/100 : hHaut, d = h-hHaut; D.eq(S => S.filet(z, hPot+d, h, max(0, hBas+d), hMil == null ? h : hMil+d)); }
function tVolley(D, P, a, b, plage) { D.box(-a, -b, a, b); if (!plage) { D.L(0, -b, 0, b); const k = min(1, a/9); D.L(3*k, -b, 3*k, b); D.L(-3*k, -b, -3*k, b); } filet(D, P, b+1, 2.55, 2.43, 1.43); }
function tTennis(D, P, a, b) { const k = min(1, a/11.885, b/5.485), s = 4.115*k, xs = 6.4*k; D.box(-a, -b, a, b); D.L(-a, s-D.w/2, a, s-D.w/2); D.L(-a, -s+D.w/2, a, -s+D.w/2); D.L(xs, -s, xs, s); D.L(-xs, -s, -xs, s); D.L(-xs, 0, xs, 0); D.L(a-.1-D.w, 0, a, 0); D.L(-a, 0, -a+.1+D.w, 0); filet(D, P, b+.914, 1.07, 1.07, 0, .914); }
function tPadel(D, P, a, b) { const xs = 6.95*min(1, a/10); D.box(-a, -b, a, b); D.L(xs, -b, xs, b); D.L(-xs, -b, -xs, b); D.L(-xs, 0, xs, 0); filet(D, P, b-.05, .92, .92, 0, .88); }
function tPickle(D, P, a, b) { const xk = 2.134*min(1, a/6.705); D.Z([[-xk, -b], [xk, -b], [xk, b], [-xk, b]], 'Zone', 2); D.box(-a, -b, a, b); D.L(xk, -b, xk, b); D.L(-xk, -b, -xk, b); D.L(xk, 0, a, 0); D.L(-a, 0, -xk, 0); filet(D, P, b+.3, .914, .914, 0, .86); }
function tBad(D, P, a, b) { const k = min(1, a/6.7, b/3.05), s = b-.46*k; D.box(-a, -b, a, b); D.L(-a, s-D.w/2, a, s-D.w/2); D.L(-a, -s+D.w/2, a, -s+D.w/2); D.sym(() => { D.L(1.98*k, -b, 1.98*k, b); D.L(a-.76*k, -b, a-.76*k, b); D.L(1.98*k, 0, a, 0); }); filet(D, P, b, 1.55, 1.55, .79, 1.524); }
function tRugby(D, a, b, e) {
  D.box(-a-e, -b, a+e, b); D.L(0, -b, 0, b); const k = min(1, a/50, b/35), T5 = [5*k, 5*k];
  D.sym(() => { D.L(a, -b, a, b); D.L(a-22*k, -b, a-22*k, b); D.L(10*k, -b, 10*k, b, null, null, T5); D.L(a-5*k, -b+2.5*k, a-5*k, b-2.5*k, null, null, T5);
    D.eq((S, s) => { S.enH(s*a, 5.6, 3, 10); [b, -b].forEach(z => { S.fanion(s*a, z); S.fanion(s*(a+e), z); }); }); });
  [b-5*k, b-15*k, -b+5*k, -b+15*k].forEach(z => D.L(-a+2.5*k, z, a-2.5*k, z, null, null, T5));
}
function tAmFoot(D, a, b) {
  const e = 9.144*min(1, a/54.864), y5 = 4.572*min(1, a/54.864), zh = min(b-1, 2.82), n = Math.round((a-e)/y5);
  D.sym(() => D.Z([[a-e, -b], [a, -b], [a, b], [a-e, b]], 'Zone', 2)); D.box(-a, -b, a, b, max(D.w, .1));
  for (let i = -n; i <= n; i++) { D.L(i*y5, -b, i*y5, b); if (i < n) for (let j = 1; j < 5; j++) { const x = (i+j/5)*y5; [zh, -zh].forEach(z => D.L(x, z-.3, x, z+.3)); D.L(x, b-.7, x, b-.1); D.L(x, -b+.1, x, -b+.7); } }
  D.sym(() => D.eq((S, s) => S.enY(s*a, s)));
}
function tHockey(D, a, b) {
  const k = min(1, a/45.7, b/27.5), g = 1.83, r = 14.63*k, cercle = (rr, tiret) => { const t = Math.asin(lim((b-g)/rr, 0, 1)); D.A(a, g, rr, PI-t, PI, null, null, tiret); D.A(a, -g, rr, PI, PI+t, null, null, tiret); D.L(a-rr+D.w/2, -g, a-rr+D.w/2, g, null, null, tiret); };
  D.box(-a, -b, a, b); D.L(0, -b, 0, b);
  D.sym(() => { D.L(a-22.9*k, -b, a-22.9*k, b); cercle(r); cercle(r+5*k, [.3, 3]); D.disque(a-6.475*k, 0, .075); D.eq((S, s) => { S.but(s*a, s, 3.66, 2.14, 1.2, .04, 1); S.fanion(s*a, b); S.fanion(s*a, -b); }); });
}
function tGlace(D, a, b, rc) {
  const k = min(1, a/30, b/15), xg = a-4*k, xb = 7.14*k, cz = z0 => { const dx = max(0, z0-(a-rc)); return dx >= rc ? 0 : (b-rc)+sqrt(rc*rc-dx*dx); }, zg = rc > 0 ? cz(xg) : b;
  D.L(0, -b, 0, b, .3); D.L(xb, -b, xb, b, .3, 'Ligne2'); D.L(-xb, -b, -xb, b, .3, 'Ligne2'); D.A(0, 0, 4.5*k, 0, TAU, null, 'Ligne2'); D.disque(0, 0, .15, 'Ligne2');
  D.sym(() => { D.Z(secteurPoly(xg, 0, 1.8*k, PI/2, PI*1.5, 14), 'Zone', 2); D.A(xg, 0, 1.8*k, PI/2, PI*1.5); D.L(xg, -zg, xg, zg);
    [7*k, -7*k].forEach(z => { D.A(xg-6*k, z, 4.5*k, 0, TAU); D.disque(xg-6*k, z, .3); D.disque(xb-1.5*k, z, .3); });
    D.eq((S, s) => S.but(s*xg, s, 1.83, 1.22, 1, .03)); });
}
/* baseball : marbre à l'origine, lignes de fausse balle sur les deux axes */
function tBase(D, R, d, lanceur) {
  const m = lanceur/Math.SQRT2, rs = d*1.056, t0 = Math.atan2(-m, sqrt(max(0, rs*rs-m*m))), bx = .38, i = 1.5;
  D.Z([[0, 0]].concat(secteurPoly(m, m, rs, t0, PI/2-t0, 30)), 'Zone', 2);
  D.Z([[i, i], [d-i, i], [d-i, d-i], [i, d-i]], 'Sol', 3); D.disque(m, m, 2.74, 'Zone', 4); D.disque(0, 0, 3.96, 'Zone', 4);
  D.L(0, D.w/2, R, D.w/2); D.L(D.w/2, 0, D.w/2, R);
  [[d, 0, -1, 1], [d, d, -1, -1], [0, d, 1, -1]].forEach(q => D.Z([[q[0], q[1]], [q[0]+q[2]*bx, q[1]], [q[0]+q[2]*bx, q[1]+q[3]*bx], [q[0], q[1]+q[3]*bx]], 'Ligne', 6));
  D.Z([[0, 0], [.305, 0], [.43, .125], [.125, .43], [0, .305]], 'Ligne', 6); D.L(m-.22, m+.22, m+.22, m-.22, .15);
}
function tAthle(D, P, h, r, n) {
  const lc = 1.22, R = r+n*lc, w = D.w;
  D.Z(stade(h, r), 'Zone', 2);
  for (let i = 0; i <= n; i++) { const ri = r+i*lc; D.L(-h, ri-w/2, h, ri-w/2); D.L(-h, -ri+w/2, h, -ri+w/2); D.A(h, 0, ri, -PI/2, PI/2); D.A(-h, 0, ri, PI/2, PI*1.5); }
  D.L(h, -R, h, -r, max(w, .05)); D.L(h-100 > -h ? h-100 : -h, -R, h-100 > -h ? h-100 : -h, -r, max(w, .05));
  if (P.centre === 'football') { const a = min(52.5, h+sqrt(max(0, r*r-34*34))-.6), b = min(34, r-1.5); tFoot(D, a, b, FOOT.football); }
}
function tPetanque(D, a, bt, n) { const b = bt/n; for (let i = 1; i < n; i++) D.L(-a, -bt/2+i*b, a, -bt/2+i*b); for (let i = 0; i < n; i++) { const z = -bt/2+(i+.5)*b; D.L(-a+1, z-b/2+.05, -a+1, z+b/2-.05, null, null, [.1, .2]); D.L(a-1, z-b/2+.05, a-1, z+b/2-.05, null, null, [.1, .2]); } D.eq(S => S.cadre(a, bt/2, .2, .05)); }
function tMulti(D, a, b) {
  const g = 1.5, r = max(.5, min(b-g-.4, a*.4)), kb = min(1, 2*b/15, 2*a/19);
  D.box(-a, -b, a, b); D.L(0, -b, 0, b); D.A(0, 0, min(3, b*.4), 0, TAU);
  D.sym(() => { const t = Math.asin(lim((b-g)/r, 0, 1)); D.A(a, g, r, PI-t, PI); D.A(a, -g, r, PI, PI+t); D.L(a-r+D.w/2, -g, a-r+D.w/2, g); D.ck = 'Ligne2'; basketBout(D, a, b, kb, 'Ligne2'); D.ck = 'Ligne';
    D.eq((S, s) => { S.but(s*a, s, 3, 2, 1, .04); S.panier(s*a, s, 1); }); });
}
function tNetball(D, a, b) { const k = min(1, a/15.25, b/7.625); D.box(-a, -b, a, b); D.L(a/3, -b, a/3, b); D.L(-a/3, -b, -a/3, b); D.A(0, 0, .45+D.w, 0, TAU); D.sym(() => { D.Z(secteurPoly(a, 0, 4.9*k, PI/2, PI*1.5, 24), 'Zone', 2); D.A(a, 0, 4.9*k, PI/2, PI*1.5); D.eq((S, s) => S.anneau(s*a, s)); }); }
function tCricket(D, a, b) {
  const h = 10.06, rc = min(27.43, b-3, a-h-3); D.Z([[-h-1.22, -1.525], [h+1.22, -1.525], [h+1.22, 1.525], [-h-1.22, 1.525]], 'Zone', 2);
  D.ligneBrisee(ellipse(a-D.w, b-D.w), true);
  D.sym(() => { D.L(h, -1.32, h, 1.32); D.L(h-1.22, -1.83, h-1.22, 1.83); D.L(h-1.22, 1.32, h+1.22, 1.32); D.L(h-1.22, -1.32, h+1.22, -1.32); if (rc > 5) D.A(h, 0, rc, -PI/2, PI/2, null, null, [1, 3]); D.eq((S, s) => S.guichet(s*h)); });
  if (rc > 5) { D.L(-h, rc-D.w/2, h, rc-D.w/2, null, null, [1, 3]); D.L(-h, -rc+D.w/2, h, -rc+D.w/2, null, null, [1, 3]); }
}
function tUltimate(D, a, b) { const e = 18*min(1, a/50); D.sym(() => { D.Z([[a-e, -b], [a, -b], [a, b], [a-e, b]], 'Zone', 2); D.L(a-e, -b, a-e, b); }); D.box(-a, -b, a, b); }
const FOOT = { football: { pa: [16.5, 40.32], ga: [5.5, 18.32], pen: 11, rc: 9.15, arc: 1, but: [7.32, 2.44, 2] }, foot8: { pa: [13, 26], pen: 9, rc: 6, but: [6, 2.1, 1.5] } };

/* ============================ PLAN : ce qui sera dessiné, sans rien dessiner ============================ */
const PLANS = [];
function plan(P) {
  let cle; try { cle = JSON.stringify(Object.keys(BASE).map(k => P[k])); } catch (e) { cle = null; }
  if (cle) { const h = PLANS.find(x => x.cle === cle); if (h) return h.pl; }
  const sp = sportDe(P.sport)[0], a = max(1, num(P.long, 10500)/200), b = max(.75, num(P.larg, 6800)/200), mL = max(0, num(P.margeL, 0)/100), mC = max(0, num(P.margeC, 0)/100), w = lim(num(P.lw, 10)/100, .01, .5), coin = max(0, num(P.coin, 0)/100);
  const D = crayon(w); let jeu, contour, S;
  if (sp === 'athle') { const n = lim(Math.round(num(P.couloirs, 8)), 1, 12), R = b+n*1.22, mg = max(mL, mC); jeu = stade(a, R); contour = stade(a, R+mg); tAthle(D, P, a, b, n); S = 2*a*2*R+PI*R*R-(2*a*2*b+PI*b*b); }
  else if (sp === 'cricket') { jeu = ellipse(a, b); contour = ellipse(a+mL, b+mC); tCricket(D, a, b); }
  else if (sp === 'baseball' || sp === 'softball') { const R = 2*a, d = sp === 'baseball' ? 27.432 : 18.288, ar = mC, o = -(R+mL-ar*.5)/2; D.ox = D.oz = o; jeu = secteur(o, o, R); contour = secteur(o-ar, o-ar, R+mL+ar*1.5); tBase(D, R, min(d, R*.6), sp === 'baseball' ? 18.44 : 13.11); }
  else {
    const e = sp === 'rugby' ? max(0, num(P.enbut, 1000)/100) : 0, bt = sp === 'petanque' ? b*lim(Math.round(num(P.pistes, 1)), 1, 16) : b;
    jeu = rectRond(a+e, bt, coin); contour = rectRond(a+e+mL, bt+mC, coin > 0 ? coin+min(mL, mC) : 0);
    if (sp === 'football' || sp === 'foot8') tFoot(D, a, b, FOOT[sp]);
    else if (sp === 'foot5') tSalle(D, a, b, { r: 6, rc: 3, but: [4, 2, 1] }); else if (sp === 'futsal') tSalle(D, a, b, { r: 6, rc: 3, but: [3, 2, 1] }); else if (sp === 'handball') tSalle(D, a, b, { r: 6, rc: 0, hand: 1, but: [3, 2, 1] });
    else if (sp === 'basket') tBasket(D, a, b); else if (sp === 'basket3') tBasket(D, a, b, 1);
    else if (sp === 'volley') tVolley(D, P, a, b); else if (sp === 'beach') tVolley(D, P, a, b, 1);
    else if (sp === 'beachsoccer') { D.box(-a, -b, a, b); D.sym(() => D.eq((S2, s) => S2.but(s*a, s, 5.5, 2.2, 1.5, .05))); }
    else if (sp === 'tennis') tTennis(D, P, a, b); else if (sp === 'padel') tPadel(D, P, a, b); else if (sp === 'pickleball') tPickle(D, P, a, b); else if (sp === 'badminton') tBad(D, P, a, b);
    else if (sp === 'rugby') tRugby(D, a, b, e); else if (sp === 'amfoot') tAmFoot(D, a, b); else if (sp === 'hockey') tHockey(D, a, b); else if (sp === 'glace') tGlace(D, a, b, min(coin, a, b));
    else if (sp === 'petanque') tPetanque(D, a, bt*2, lim(Math.round(num(P.pistes, 1)), 1, 16)); else if (sp === 'multi') tMulti(D, a, b); else if (sp === 'netball') tNetball(D, a, b); else if (sp === 'ultimate') tUltimate(D, a, b);
  }
  /* tonte : bandes alternées sur l'aire de jeu rectangulaire */
  const bandes = []; if (P.rev === 'gazon' && !+P.tex && (P.tonte === 'bandes' || P.tonte === 'damier') && jeu.length === 4) { const tl = max(1, num(P.tonteL, 550)/100), x0 = jeu[0][0], x1 = jeu[1][0], z0 = jeu[0][1], z1 = jeu[2][1], nx = max(1, Math.round((x1-x0)/tl)), nz = P.tonte === 'damier' ? max(1, Math.round((z1-z0)/tl)) : 1;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if ((i+j)%2) bandes.push([[x0+(x1-x0)*i/nx, z0+(z1-z0)*j/nz], [x0+(x1-x0)*(i+1)/nx, z0+(z1-z0)*j/nz], [x0+(x1-x0)*(i+1)/nx, z0+(z1-z0)*(j+1)/nz], [x0+(x1-x0)*i/nx, z0+(z1-z0)*(j+1)/nz]]); }
  const pl = { sp, a, b, w, jeu, contour, bandes, F: D.F, EQ: D.EQ, ligne: D.ligne, S: S || abs(aire(jeu)), St: abs(aire(contour)), clot: cloture(P, contour) };
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; contour.forEach(q => { x0 = min(x0, q[0]); x1 = max(x1, q[0]); z0 = min(z0, q[1]); z1 = max(z1, q[1]); }); pl.emprise = [x1-x0, z1-z0];
  pl.bb = [x0, x1, z0, z1]; x0 = 1e9; x1 = -1e9; z0 = 1e9; z1 = -1e9; jeu.forEach(q => { x0 = min(x0, q[0]); x1 = max(x1, q[0]); z0 = min(z0, q[1]); z1 = max(z1, q[1]); }); pl.jeuDim = [x1-x0, z1-z0]; pl.bj = [x0, x1, z0, z1]; pl.droit = jeu.length === 4;
  if (cle) { PLANS.push({ cle, pl }); if (PLANS.length > 8) PLANS.shift(); }
  return pl;
}

/* ---- clôture : tronçons le long du contour, poteaux, portillons ---- */
function cloture(P, contour) {
  const type = CLOTS.some(c => c[0] === P.clot) ? P.clot : 'aucune'; if (type === 'aucune') return null;
  const Q = decale(contour, max(0, num(P.clotDist, 0)/100)), n = Q.length, sg = aire(Q) >= 0 ? 1 : -1, h1 = max(.2, num(P.clotH, 200)/100), hf = max(h1, num(P.fondH, 0)/100), pas = max(.5, num(P.clotPas, 250)/100), cotes = P.clotCotes;
  const E = []; for (let i = 0; i < n; i++) { const p = Q[i], q = Q[(i+1)%n], l = hyp(q[0]-p[0], q[1]-p[1]); if (l < 1e-6) { E.push(null); continue; } const ux = (q[0]-p[0])/l, uz = (q[1]-p[1])/l, nx = uz*sg, nz = -ux*sg, fond = abs(nx) > .7072, cl = fond ? (nx > 0 ? 'f1' : 'f0') : nz < 0 ? 'A' : 'B';
    E.push({ p, q, l, ux, uz, fond, cl, on: cotes === 'fonds' ? fond : cotes === 'cotes' ? !fond : cotes === 'trois' ? cl !== 'A' : true, h: fond ? hf : h1 }); }
  const rupture = i => { const e = E[i], f = E[(i-1+n)%n]; return !e || !f || !e.on || !f.on || e.cl !== f.cl || e.ux*f.ux+e.uz*f.uz < .9; };
  let dep = 0; for (let i = 0; i < n; i++) if (rupture(i)) { dep = i; break; }
  const troncons = []; let cur = null; for (let k = 0; k < n; k++) { const i = (dep+k)%n, e = E[i]; if (!e || !e.on) { cur = null; continue; } if (!cur || rupture(i)) { cur = { pts: [e.p], cl: e.cl, fond: e.fond, h: e.h, L: 0 }; troncons.push(cur); } cur.pts.push(e.q); cur.L += e.l; }
  /* portillons : au milieu du plus long tronçon de chaque grand côté */
  const np = lim(Math.round(num(P.porte, 0)), 0, 2), pw = max(.6, num(P.porteL, 120)/100); ['A', 'B'].slice(cotes === 'trois' ? 1 : 0, cotes === 'trois' ? 1+min(1, np) : np).forEach(c => { let m = null; troncons.forEach(t => { if (t.cl === c && (!m || t.L > m.L)) m = t; }); if (m && m.L > pw+2) m.porte = [m.L/2-pw/2, m.L/2+pw/2]; });
  let L = 0; troncons.forEach(t => { const S = [0]; for (let i = 1; i < t.pts.length; i++) S[i] = S[i-1]+hyp(t.pts[i][0]-t.pts[i-1][0], t.pts[i][1]-t.pts[i-1][1]); t.S = S; L += t.L;
    t.pos = s => { s = lim(s, 0, t.L); let lo = 0, hi = S.length-1; while (hi-lo > 1) { const md = (lo+hi)>>1; if (S[md] <= s) lo = md; else hi = md; } const k = (s-S[lo])/max(1e-9, S[hi]-S[lo]); return [t.pts[lo][0]+(t.pts[hi][0]-t.pts[lo][0])*k, t.pts[lo][1]+(t.pts[hi][1]-t.pts[lo][1])*k]; };
    t.st = []; (t.porte ? [[0, t.porte[0]], [t.porte[1], t.L]] : [[0, t.L]]).forEach(iv => { const m = max(1, Math.round((iv[1]-iv[0])/pas)), seg = []; for (let i = 0; i <= m; i++) seg.push(iv[0]+(iv[1]-iv[0])*i/m); t.st.push(seg); }); });
  return { type, troncons, L, h1, hf };
}

/* ============================ SOLIDES ============================ */
const ech = t => { try { return texScl(t); } catch (e) { return 1; } };
/* une face ; n : normale voulue (le sens des points est remis d'aplomb) ; m : { c, t, ro, al } */
function face(V, n, m, uv) {
  let nx = 0, ny = 0, nz = 0; for (let i = 0; i < V.length; i++) { const p = V[i], q = V[(i+1)%V.length]; nx += p[1]*q[2]-p[2]*q[1]; ny += p[2]*q[0]-p[0]*q[2]; nz += p[0]*q[1]-p[1]*q[0]; }
  const l = hyp(nx, ny, nz); if (l < 1e-12) return; let g = [nx/l, ny/l, nz/l]; if (n && g[0]*n[0]+g[1]*n[1]+g[2]*n[2] < 0) { g = [-g[0], -g[1], -g[2]]; V = V.slice().reverse(); if (uv) uv = uv.slice().reverse(); }
  const o = { verts: V, n: g, col: m.c, al: m.al == null ? 1 : m.al, mat9: 1, vn: null, tex: m.t || null, ifc: null, hd: 1 };
  if (m.t) { const s = ech(m.t); o.uv = (uv || V.map(p => [p[0], p[2]])).map(q => [q[0]*s, q[1]*s]); }
  if (m.ro != null || !m.t) { o.txm = 1; o.met = m.me || 0; o.rgh = m.ro == null ? .85 : m.ro; }
  FC.push(o);
}
const plat = (Q, y, m) => face(Q.map(p => [p[0], y, p[1]]), [0, 1, 0], m);
/* panneau vu des deux côtés */
function pan(V, m) { let nx = 0, ny = 0, nz = 0; for (let i = 0; i < V.length; i++) { const p = V[i], q = V[(i+1)%V.length]; nx += p[1]*q[2]-p[2]*q[1]; ny += p[2]*q[0]-p[0]*q[2]; nz += p[0]*q[1]-p[1]*q[0]; } face(V, [nx, ny, nz], m); face(V, [-nx, -ny, -nz], m); }
/* barre de section carrée de demi-côté r entre deux points */
function barre(p, q, r, m, bouts) {
  let d = [q[0]-p[0], q[1]-p[1], q[2]-p[2]]; const l = hyp(d[0], d[1], d[2]); if (l < 1e-6) return; d = d.map(v => v/l);
  let u = abs(d[1]) > .9 ? [1, 0, 0] : [d[2], 0, -d[0]]; const lu = hyp(u[0], u[1], u[2]); u = u.map(v => v/lu); const v = [d[1]*u[2]-d[2]*u[1], d[2]*u[0]-d[0]*u[2], d[0]*u[1]-d[1]*u[0]];
  const c = k => { const s = [[1, 1], [-1, 1], [-1, -1], [1, -1]][k%4]; return [0, 1, 2].map(i => (u[i]*s[0]+v[i]*s[1])*r); }, N = [v, u.map(x => -x), v.map(x => -x), u];
  for (let k = 0; k < 4; k++) { const c0 = c(k), c1 = c(k+1); face([[p[0]+c0[0], p[1]+c0[1], p[2]+c0[2]], [p[0]+c1[0], p[1]+c1[1], p[2]+c1[2]], [q[0]+c1[0], q[1]+c1[1], q[2]+c1[2]], [q[0]+c0[0], q[1]+c0[1], q[2]+c0[2]]], N[k], m); }
  if (bouts) { face([0, 1, 2, 3].map(k => { const cc = c(k); return [q[0]+cc[0], q[1]+cc[1], q[2]+cc[2]]; }), d, m); }
}
function cyl(x, z, r, y0, y1, m, n, r1) { n = n || 6; r1 = r1 == null ? r : r1; for (let i = 0; i < n; i++) { const a0 = TAU*i/n, a1 = TAU*(i+1)/n, am = (a0+a1)/2; face([[x+r*cos(a0), y0, z+r*sin(a0)], [x+r*cos(a1), y0, z+r*sin(a1)], [x+r1*cos(a1), y1, z+r1*sin(a1)], [x+r1*cos(a0), y1, z+r1*sin(a0)]], [cos(am), 0, sin(am)], m); } const V = []; for (let i = 0; i < n; i++) V.push([x+r1*cos(TAU*i/n), y1, z+r1*sin(TAU*i/n)]); face(V, [0, 1, 0], m); }
const VERRE = { c: [196, 218, 228], al: .22, ro: .05 };

/* équipements : y0 est le dessus du revêtement */
function outils(P, y0) {
  const mE = { c: rvb(P.colEquip), ro: .45 }, mF = { c: rvb(P.colFilet), al: .32, ro: .9 }, mL2 = { c: rvb(P.colLigne2), ro: .6 }, S = {};
  /* but : x sur la ligne, s vers l'extérieur ; largeur, hauteur, profondeur, demi-section ; bas plein (hockey) */
  S.but = (x, s, w, h, d, r, plein) => { const g = w/2, dt = d*.4, xa = x+s*r, T = h+y0;
    [g, -g].forEach(z => { barre([xa, y0, z], [xa, T, z], r, mE, 1); barre([xa, T-r, z], [xa+s*dt, T-r, z], r*.6, mE); barre([xa+s*dt, T-r, z], [x+s*d, y0+r, z], r*.6, mE); barre([xa, y0+r*.6, z], [x+s*d, y0+r*.6, z], r*.6, mE);
      pan([[xa, y0, z], [xa, T, z], [xa+s*dt, T, z], [x+s*d, y0, z]], plein ? Object.assign({}, mE, { c: mele(mE.c, [60, 60, 60], .5) }) : mF); });
    barre([xa, T-r, -g-r], [xa, T-r, g+r], r, mE, 1); barre([x+s*d, y0+r*.6, -g], [x+s*d, y0+r*.6, g], r*.6, mE); barre([xa+s*dt, T-r, -g], [xa+s*dt, T-r, g], r*.6, mE);
    pan([[xa, T, -g], [xa, T, g], [xa+s*dt, T, g], [xa+s*dt, T, -g]], mF); pan([[xa+s*dt, T, -g], [xa+s*dt, T, g], [x+s*d, y0, g], [x+s*d, y0, -g]], mF);
    if (plein) pan([[x+s*d, y0, -g], [x+s*d, y0, g], [x+s*d, y0+.46, g], [x+s*d, y0+.46, -g]], Object.assign({}, mE, { c: mele(mE.c, [60, 60, 60], .5) })); };
  S.fanion = (x, z) => { cyl(x, z, .015, y0, y0+1.5, mE, 5); pan([[x, y0+1.5, z], [x, y0+1.2, z], [x+(x > 0 ? -.4 : .4), y0+1.35, z]], mL2); };
  /* filet en travers du terrain, à x = 0 : poteaux à ±z, haut, bas, hauteur au milieu */
  S.filet = (z, hPot, hHaut, hBas, hMil) => { [z, -z].forEach(q => cyl(0, q, .04, y0, y0+hPot, mE, 6)); const b = .05, zz = [-z, 0, z], hh = [hHaut, hMil, hHaut];
    for (let i = 0; i < 2; i++) { pan([[0, y0+hBas, zz[i]], [0, y0+hBas, zz[i+1]], [0, y0+hh[i+1]-b, zz[i+1]], [0, y0+hh[i]-b, zz[i]]], Object.assign({}, mF, { al: .45 })); pan([[0, y0+hh[i]-b, zz[i]], [0, y0+hh[i+1]-b, zz[i+1]], [0, y0+hh[i+1], zz[i+1]], [0, y0+hh[i], zz[i]]], mE); } };
  /* panier : x sur la ligne de fond, s vers l'extérieur ; fixe = sur le fronton (multisport) */
  S.panier = (x, s, fixe) => { const xp = x+s*(fixe ? .12 : 1), xpl = x-s*(fixe ? .45 : 1.2), xc = xpl-s*.375, H = y0+3.05, mP = { c: [236, 238, 240], al: .6, ro: .2 }, mA = { c: [226, 98, 32], ro: .4 }, mN = { c: [240, 240, 240], al: .3, ro: .9 };
    barre([xp, y0, 0], [xp, H+.25, 0], fixe ? .05 : .09, mE, 1); barre([xp, H+.15, 0], [xpl, H+.15, 0], .05, mE); barre([xp, H-.9, 0], [xpl, H-.1, 0], .03, mE);
    pan([[xpl, H-.15, -.9], [xpl, H-.15, .9], [xpl, H+.9, .9], [xpl, H+.9, -.9]], mP);
    for (let i = 0; i < 12; i++) { const t0 = TAU*i/12, t1 = TAU*(i+1)/12, p = (r, t, y) => [xc+r*cos(t), y, r*sin(t)]; pan([p(.21, t0, H), p(.21, t1, H), p(.245, t1, H), p(.245, t0, H)], mA); pan([p(.225, t0, H), p(.225, t1, H), p(.15, t1, H-.4), p(.15, t0, H-.4)], mN); } };
  S.enH = (x, w, hb, ht) => { [w/2, -w/2].forEach(z => cyl(x, z, .07, y0, y0+ht, mE, 6, .04)); barre([x, y0+hb, -w/2], [x, y0+hb, w/2], .05, mE); };
  S.enY = (x, s) => { const xp = x+s*1.8, hb = y0+3.05, g = 2.82; cyl(xp, 0, .1, y0, hb-.6, mE, 6); barre([xp, hb-.6, 0], [x, hb, 0], .08, mE); barre([x, hb, -g], [x, hb, g], .06, mE, 1); [g, -g].forEach(z => cyl(x, z, .05, hb, hb+7.6, mE, 5, .03)); };
  S.anneau = (x, s) => { const H = y0+3.05, xc = x-s*.19, mA = { c: [226, 98, 32], ro: .4 }; cyl(x, 0, .04, y0, H, mE, 6); for (let i = 0; i < 12; i++) { const t0 = TAU*i/12, t1 = TAU*(i+1)/12, p = (r, t) => [xc+r*cos(t), H, r*sin(t)]; pan([p(.175, t0), p(.175, t1), p(.205, t1), p(.205, t0)], mA); } };
  S.guichet = x => [-.1143, 0, .1143].forEach(z => cyl(x, z, .019, y0, y0+.71, mE, 5));
  /* cadre de planches autour du terrain de pétanque */
  S.cadre = (a, b, h, e) => { [[-a-e, -b-e, a+e, -b], [-a-e, b, a+e, b+e], [-a-e, -b, -a, b], [a, -b, a+e, b]].forEach(q => { const Q = [[q[0], q[1]], [q[2], q[1]], [q[2], q[3]], [q[0], q[3]]]; plat(Q, y0+h, mE); for (let i = 0; i < 4; i++) { const p = Q[i], r = Q[(i+1)%4]; face([[p[0], 0, p[1]], [r[0], 0, r[1]], [r[0], y0+h, r[1]], [p[0], y0+h, p[1]]], [r[1]-p[1], 0, p[0]-r[0]], mE); } }); };
  return S;
}

function dessineCloture(P, cl) {
  const mC = { c: rvb(P.colClot), ro: .6 }, mP = { c: rvb(P.colPoteau), ro: .5 }, mF = { c: rvb(P.colFilet), al: .16, ro: .9 }, T = cl.type, maille = Object.assign({}, mC, { al: T === 'rigide' ? .3 : T === 'pare' ? .14 : .2 });
  const barreaux = T === 'barreau' && cl.L/.11 < 2600, vus = {}; let nPot = 0;
  const poteau = (p, h) => { const k = Math.round(p[0]*50)+'|'+Math.round(p[1]*50); if (vus[k] >= h) return; vus[k] = h; nPot++; const r = T === 'pare' || h > 4.2 ? .05 : T === 'balustrade' || T === 'padel' ? .04 : .03; if (T === 'grillage' || T === 'mc' || T === 'pare') cyl(p[0], p[1], r, 0, h+.03, mP, 6); else barre([p[0], 0, p[1]], [p[0], h+.03, p[1]], r, mP, 1); };
  const q4 = (A, B, y0, y1) => [[A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], y1, B[1]], [A[0], y1, A[1]]];
  const lisse = (A, B, y, r, m) => barre([A[0], y, A[1]], [B[0], y, B[1]], r, m || mC);
  const travee = (t, A, B, sa, sb, porte) => { const h = t.h, h1 = min(cl.h1, h), l = hyp(B[0]-A[0], B[1]-A[1]); if (l < 1e-4) return;
    if (T === 'grillage') { pan(q4(A, B, .03, h1), maille); lisse(A, B, h1, .012); }
    else if (T === 'rigide') { pan(q4(A, B, .03, h1), maille); [.12, .5, .88].forEach(k => pan(q4(A, B, h1*k-.02, h1*k+.02), mC)); }
    else if (T === 'barreau') { lisse(A, B, h1-.03, .02); lisse(A, B, .1, .02); if (barreaux) { const nb = max(1, Math.round(l/.11)); for (let i = 1; i < nb; i++) { const k = i/nb, x = A[0]+(B[0]-A[0])*k, z = A[1]+(B[1]-A[1])*k, ux = (B[0]-A[0])/l*.011, uz = (B[1]-A[1])/l*.011; pan([[x-ux, .1, z-uz], [x+ux, .1, z+uz], [x+ux, h1-.03, z+uz], [x-ux, h1-.03, z-uz]], mC); } } else pan(q4(A, B, .1, h1-.03), Object.assign({}, mC, { al: .42 })); }
    else if (T === 'mc') { lisse(A, B, h1, .03); if (porte) pan(q4(A, B, .1, h1-.03), maille); }
    else if (T === 'pare') pan(q4(A, B, .03, h1), maille);
    else if (T === 'pleine') { pan(q4(A, B, .02, h1), mC); lisse(A, B, h1, .025); }
    else if (T === 'padel') { const bord = min(sa, sb, t.L-sa, t.L-sb) < 3.9, v = t.fond || bord ? min(3, h) : 0; if (v > 0) pan(q4(A, B, 0, v), VERRE); if (h > v) pan(q4(A, B, v, h), maille); lisse(A, B, h, .02, mP); if (v > 0 && v < h) lisse(A, B, v, .015, mP); }
    else if (T === 'balustrade') { const bp = min(1.07, h); pan(q4(A, B, 0, bp), mC); lisse(A, B, bp, .03, mP); pan(q4(A, B, 0, .2), { c: [232, 200, 40], ro: .5 }); if (h > bp) pan(q4(A, B, bp, h), VERRE); }
    if (T !== 'padel' && T !== 'balustrade' && h > h1+.05) pan(q4(A, B, h1, h), mF); };
  cl.troncons.forEach(t => {
    t.st.forEach(seg => { for (let i = 0; i < seg.length; i++) { poteau(t.pos(seg[i]), t.h); if (i+1 < seg.length) { const s0 = seg[i], s1 = seg[i+1], cuts = [s0].concat(t.S.filter(s => s > s0+1e-4 && s < s1-1e-4), [s1]); for (let j = 0; j+1 < cuts.length; j++) travee(t, t.pos(cuts[j]), t.pos(cuts[j+1]), cuts[j], cuts[j+1]); } } });
    if (t.porte) { const A = t.pos(t.porte[0]), B = t.pos(t.porte[1]), hp = min(t.h, cl.h1, 2.2), ux = (B[0]-A[0])/(t.porte[1]-t.porte[0]), uz = (B[1]-A[1])/(t.porte[1]-t.porte[0]), A2 = [A[0]+ux*.05, A[1]+uz*.05], B2 = [B[0]-ux*.05, B[1]-uz*.05];
      [A2, B2].forEach(p => barre([p[0], .05, p[1]], [p[0], hp, p[1]], .02, mP)); lisse(A2, B2, hp, .02, mP); lisse(A2, B2, .07, .02, mP);
      if (T === 'pleine' || T === 'balustrade') pan(q4(A2, B2, .07, hp), mC); else if (T === 'padel') pan(q4(A2, B2, .07, hp), VERRE); else pan(q4(A2, B2, .07, hp), Object.assign({}, mC, { al: .3 }));
      if (t.h > hp+.1 && T !== 'mc') { lisse(A, B, t.h, .02, mP); } } });
  return nPot;
}
function dessineMats(P, pl) {
  const n = lim(Math.round(num(P.mats, 0)/2), 0, 6); if (!n) return 0; const H = max(2, num(P.matH, 1200)/100), m = { c: rvb(P.colMat), ro: .4, me: .6 }, mL = { c: [250, 246, 226], ro: .2 }, ex = pl.emprise[0]/2, ez = pl.emprise[1]/2+.8+max(0, num(P.clotDist, 0)/100);
  for (let i = 0; i < n; i++) { const x = n === 1 ? 0 : -ex*.82+ex*1.64*i/(n-1); [1, -1].forEach(s => { const z = s*ez; cyl(x, z, .14, 0, H, m, 8, .07); barre([x-.9, H, z], [x+.9, H, z], .06, m, 1);
    [-.6, 0, .6].forEach(dx => { const c = [x+dx, H+.28, z-s*.12], V = [[c[0]-.25, c[1]-.2, c[2]+s*.08], [c[0]+.25, c[1]-.2, c[2]+s*.08], [c[0]+.25, c[1]+.2, c[2]-s*.08], [c[0]-.25, c[1]+.2, c[2]-s*.08]]; face(V, [0, -.4, -s], mL); face(V, [0, .4, s], m); }); }); }
  return n*2;
}

/* ---- bancs de touche et tribunes : dessinés dans un repère local (u le long, v en s'éloignant du terrain, y en haut) ---- */
/* axe 'z' : le long d'un grand côté ; axe 'x' : derrière une ligne de fond ; e : bord de départ ; s : sens qui s'éloigne ; c : centre */
function repere(axe, e, s, c) {
  const M = axe === 'z' ? (u, v, y) => [c+u, y, e+s*v] : (u, v, y) => [e+s*v, y, c+u], N = axe === 'z' ? n => [n[0], n[2], s*n[1]] : n => [s*n[1], n[2], n[0]];
  const R = { q: (pts, n, m) => face(pts.map(p => M(p[0], p[1], p[2])), N(n), m), pan: (pts, m) => pan(pts.map(p => M(p[0], p[1], p[2])), m), barre: (a, b, r, m, bouts) => barre(M(a[0], a[1], a[2]), M(b[0], b[1], b[2]), r, m, bouts),
    poteau: (u, v, r, y0, y1, m) => { const w = M(u, v, 0); cyl(w[0], w[2], r, y0, y1, m, 6); } };
  /* pavé sans dessous */
  R.bloc = (u0, u1, v0, v1, y0, y1, m) => { R.q([[u0, v0, y1], [u1, v0, y1], [u1, v1, y1], [u0, v1, y1]], [0, 0, 1], m); R.q([[u0, v0, y0], [u1, v0, y0], [u1, v0, y1], [u0, v0, y1]], [0, -1, 0], m); R.q([[u0, v1, y0], [u1, v1, y0], [u1, v1, y1], [u0, v1, y1]], [0, 1, 0], m);
    R.q([[u0, v0, y0], [u0, v1, y0], [u0, v1, y1], [u0, v0, y1]], [-1, 0, 0], m); R.q([[u1, v0, y0], [u1, v1, y0], [u1, v1, y1], [u1, v0, y1]], [1, 0, 0], m); };
  return R;
}
const BANC_PROF = { banc: .6, abri: 1.4 };
/* un banc de longueur L ; rend le nombre de places */
function dessineBanc(R, L, P, y0) {
  const h = L/2, mB = { c: rvb(P.colBanc), ro: .45, me: .4 }, mS = { c: rvb(P.colAssise), ro: .5 }, np = max(1, Math.floor(L/.5));
  if (P.bancs === 'abri') { const mV = { c: mele(rvb(P.colBanc), [215, 230, 238], .7), al: .3, ro: .08 }, nA = max(2, Math.round(L/2)+1);
    R.bloc(-h, h, 0, 1.4, y0, y0+.04, { c: [150, 152, 150], ro: .9 });
    for (let i = 0; i < nA; i++) { const u = -h+L*i/(nA-1); R.barre([u, 1.3, y0], [u, 1.3, y0+1.7], .025, mB); R.barre([u, 1.3, y0+1.7], [u, .9, y0+2], .025, mB); R.barre([u, .9, y0+2], [u, .1, y0+2.05], .025, mB, 1); }
    [[1.3, .12], [1.3, 1.7], [.9, 2], [.1, 2.05]].forEach(q => R.barre([-h, q[0], y0+q[1]], [h, q[0], y0+q[1]], .02, mB));
    R.pan([[-h, 1.3, y0+.12], [h, 1.3, y0+.12], [h, 1.3, y0+1.7], [-h, 1.3, y0+1.7]], mV); R.pan([[-h, 1.3, y0+1.7], [h, 1.3, y0+1.7], [h, .9, y0+2], [-h, .9, y0+2]], mV); R.pan([[-h, .9, y0+2], [h, .9, y0+2], [h, .1, y0+2.05], [-h, .1, y0+2.05]], mV);
    [-h, h].forEach(u => R.pan([[u, .35, y0+.12], [u, 1.3, y0+.12], [u, 1.3, y0+1.7], [u, .9, y0+2], [u, .35, y0+2.03]], mV));
    R.barre([-h, .9, y0+.36], [h, .9, y0+.36], .03, mB); const d = (L-np*.5)/2;
    for (let j = 0; j < np; j++) { const u0 = -h+d+j*.5+.04, u1 = u0+.42; R.q([[u0, .62, y0+.44], [u1, .62, y0+.44], [u1, 1.04, y0+.44], [u0, 1.04, y0+.44]], [0, 0, 1], mS); R.q([[u0, .62, y0+.38], [u1, .62, y0+.38], [u1, .62, y0+.44], [u0, .62, y0+.44]], [0, -1, 0], mS); R.pan([[u0, 1.04, y0+.44], [u1, 1.04, y0+.44], [u1, 1.12, y0+.84], [u0, 1.12, y0+.84]], mS); }
  } else { const nP = max(2, Math.round(L/1.6)+1);
    for (let i = 0; i < nP; i++) { const u = -h+.12+(L-.24)*i/(nP-1); R.bloc(u-.03, u+.03, .1, .5, y0, y0+.4, mB); R.barre([u, .52, y0+.3], [u, .58, y0+.84], .02, mB, 1); }
    R.bloc(-h, h, .06, .52, y0+.4, y0+.45, mS); R.bloc(-h, h, .53, .57, y0+.62, y0+.84, mS); }
  return np;
}
/* une tribune de longueur L ; rend le nombre de places */
function dessineTribune(R, L, P, maxi) {
  const n = lim(Math.round(num(P.tribRangs, 6)), 1, 40), g = lim(num(P.tribGiron, 80)/100, .5, 1.2), hm = lim(num(P.tribMarche, 40)/100, .15, .6), h0 = lim(num(P.tribH0, 40)/100, .15, 3), h = L/2, D = n*g, Ht = h0+(n-1)*hm;
  const mB = { c: rvb(P.colTrib), ro: .85 }, mS = { c: rvb(P.colSiege), ro: .5 }, mG = { c: rvb(P.colGarde), ro: .45, me: .5 }, mGv = Object.assign({}, mG, { al: .28 }), mT = { c: rvb(P.colToit), ro: .5, me: .3 };
  for (let i = 0; i < n; i++) { const y = h0+i*hm, yb = i ? y-hm : 0, v0 = i*g, v1 = v0+g;
    R.q([[-h, v0, yb], [h, v0, yb], [h, v0, y], [-h, v0, y]], [0, -1, 0], mB); R.q([[-h, v0, y], [h, v0, y], [h, v1, y], [-h, v1, y]], [0, 0, 1], mB);
    [-1, 1].forEach(s => R.q([[s*h, v0, 0], [s*h, v1, 0], [s*h, v1, y], [s*h, v0, y]], [s, 0, 0], mB)); }
  R.q([[-h, D, 0], [h, D, 0], [h, D, Ht], [-h, D, Ht]], [0, 1, 0], mB);
  /* places : des blocs séparés par des allées d'un mètre */
  const nb = max(1, Math.round(L/12)), al = nb > 1 ? 1 : 0, lb = (L-al*(nb-1))/nb, parRang = max(1, Math.floor(lb/.5)), places = parRang*nb*n, un = P.tribType === 'sieges' && places <= maxi, pr = min(.4, g-.12);
  for (let i = 0; i < n; i++) { const y = h0+i*hm, va = (i+1)*g-.03-pr, vb = (i+1)*g-.03;
    for (let k = 0; k < nb; k++) { const u0 = -h+k*(lb+al), u1 = u0+lb;
      if (P.tribType !== 'sieges') { R.q([[u0, va, y+.42], [u1, va, y+.42], [u1, vb, y+.42], [u0, vb, y+.42]], [0, 0, 1], mS); R.q([[u0, va, y+.12], [u1, va, y+.12], [u1, va, y+.42], [u0, va, y+.42]], [0, -1, 0], mS); [u0, u1].forEach((u, j) => R.q([[u, va, y], [u, vb, y], [u, vb, y+.42], [u, va, y+.42]], [j ? 1 : -1, 0, 0], mS)); }
      else if (un) { const d = (lb-parRang*.5)/2; for (let j = 0; j < parRang; j++) { const a = u0+d+j*.5+.04, b = a+.42; R.q([[a, va, y+.4], [b, va, y+.4], [b, vb, y+.4], [a, vb, y+.4]], [0, 0, 1], mS); R.q([[a, va, y+.32], [b, va, y+.32], [b, va, y+.4], [a, va, y+.4]], [0, -1, 0], mS); R.pan([[a, vb, y+.4], [b, vb, y+.4], [b, vb+.025, y+.78], [a, vb+.025, y+.78]], mS); } }
      else { R.q([[u0, va, y+.4], [u1, va, y+.4], [u1, vb, y+.4], [u0, vb, y+.4]], [0, 0, 1], mS); R.q([[u0, va, y+.32], [u1, va, y+.32], [u1, va, y+.4], [u0, va, y+.4]], [0, -1, 0], mS); R.pan([[u0, vb, y+.4], [u1, vb, y+.4], [u1, vb+.025, y+.78], [u0, vb+.025, y+.78]], mS); } } }
  /* garde-corps : au dos, sur les flancs, et devant quand le premier rang est haut */
  if (Ht > .55) { R.pan([[-h, D, Ht], [h, D, Ht], [h, D, Ht+1.1], [-h, D, Ht+1.1]], mGv); R.barre([-h, D, Ht+1.1], [h, D, Ht+1.1], .025, mG); }
  if (n > 1 && Ht > .55) [-h, h].forEach(u => { R.pan([[u, 0, h0], [u, D, Ht], [u, D, Ht+1.1], [u, 0, h0+1.1]], mGv); R.barre([u, 0, h0+1.1], [u, D, Ht+1.1], .025, mG, 1); R.barre([u, 0, h0], [u, 0, h0+1.1], .025, mG); R.barre([u, D, Ht], [u, D, Ht+1.1], .025, mG); });
  if (h0 >= 1) { R.pan([[-h, 0, h0], [h, 0, h0], [h, 0, h0+1], [-h, 0, h0+1]], mGv); R.barre([-h, 0, h0+1], [h, 0, h0+1], .025, mG); }
  /* couverture en porte-à-faux, qui monte vers le terrain */
  if (+P.tribToit) { const vA = D+.15, vF = -.8, yr = v => Ht+2.9+(vA-v)*.12, nP = max(2, Math.round(L/6)+1);
    for (let i = 0; i < nP; i++) { const u = -h+L*i/(nP-1); R.poteau(u, vA, .09, 0, yr(vA), mG); R.barre([u, vA, yr(vA)], [u, vF, yr(vF)], .07, mG, 1); }
    R.pan([[-h-.3, vA+.35, yr(vA+.35)+.09], [h+.3, vA+.35, yr(vA+.35)+.09], [h+.3, vF-.1, yr(vF-.1)+.09], [-h-.3, vF-.1, yr(vF-.1)+.09]], mT); }
  return places;
}
/* où poser bancs et tribunes autour du terrain ; rend { bancs, places } */
function dessineAbords(P, pl) {
  const cd = pl.clot ? max(0, num(P.clotDist, 0)/100) : 0, bj = pl.bj, bb = pl.bb, cx = (bj[0]+bj[1])/2, cz = (bj[2]+bj[3])/2, lj = bj[1]-bj[0], wj = bj[3]-bj[2], o = { bancs: 0, places: 0, assis: 0 };
  const avec = P.bancs === 'banc' || P.bancs === 'abri', cote = P.bancCote === 'B' ? 'B' : 'A', prof = BANC_PROF[P.bancs] || 0, mC = max(0, num(P.margeC, 0)/100); let dehors = 0;
  if (avec) { const dedans = pl.droit && mC >= prof+.7, s = cote === 'A' ? -1 : 1, bord = cote === 'A' ? (dedans ? bj[2] : bb[2]) : (dedans ? bj[3] : bb[3]), av = dedans ? min(mC-prof-.2, 3) : cd+(pl.clot ? .4 : .2);
    let L = lim(num(P.bancL, 500)/100, 1, 15), esp = lim(lj*.08, 2, 8); if (2*L+esp > lj) { esp = 1; L = max(1, min(L, (lj-1)/2)); } if (!dedans) dehors = av+prof+.8-cd;
    const y0 = dedans ? max(.002, num(P.ep, 2)/100) : 0; [-1, 1].forEach(k => { o.assis += dessineBanc(repere('z', bord+s*av, s, cx+k*(L+esp)/2), L, P, y0); o.bancs++; }); }
  const T = P.trib, maxi = 800/(T === 'tour' ? 4 : T === 'deux' ? 2 : 1), d = max(0, num(P.tribDist, 300)/100), Lu = num(P.tribL, 0) > 0 ? max(2, num(P.tribL, 0)/100) : 0;
  if (T === 'un' || T === 'deux' || T === 'tour') {
    [['A', -1, bb[2]], ['B', 1, bb[3]]].slice(0, T === 'un' ? 1 : 2).forEach(c => { o.places += dessineTribune(repere('z', c[2]+c[1]*(cd+d+(avec && cote === c[0] ? dehors : 0)), c[1], cx), Lu || max(2, pl.sp === 'athle' ? 2*pl.a : lj), P, maxi); });
    if (T === 'tour') [[-1, bb[0]], [1, bb[1]]].forEach(c => { o.places += dessineTribune(repere('x', c[1]+c[0]*(cd+d), c[0], cz), max(2, Lu ? min(Lu, wj) : wj), P, maxi); }); }
  return o;
}

let METRE = null;
function build() {
  const P = PO; complete(P); try { _CURTEX = null; } catch (e) {}
  const i0 = FC.length, pl = plan(P), ep = max(.002, num(P.ep, 2)/100), rev = REVS[P.rev] || REVS.gazon, ro = rev[1], C = { Sol: rvb(P.colSol), Zone: rvb(P.colZone), Marge: rvb(P.colMarge), Ligne: rvb(P.colLigne), Ligne2: rvb(P.colLigne2) }, Y = k => ep+k*.0025;
  const mSol = +P.tex && rev[2] ? { c: C.Sol, t: rev[2] } : { c: C.Sol, ro }, mat = ck => ck === 'Sol' ? mSol : { c: C[ck] || C.Ligne, ro: ck === 'Zone' ? ro : min(ro, .7) };
  /* socle : dessus aux couleurs des dégagements, chants */
  plat(pl.contour, Y(0), { c: C.Marge, ro }); const sg = aire(pl.contour) >= 0 ? 1 : -1; for (let i = 0; i < pl.contour.length; i++) { const p = pl.contour[i], q = pl.contour[(i+1)%pl.contour.length]; face([[p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], Y(0), q[1]], [p[0], Y(0), p[1]]], [(q[1]-p[1])*sg, 0, -(q[0]-p[0])*sg], { c: C.Marge, ro }); }
  plat(pl.jeu, Y(1), mSol); const clair = { c: mele(C.Sol, [255, 255, 255], .1), ro }; pl.bandes.forEach(Q => plat(Q, Y(1.5), clair));
  pl.F.forEach(f => plat(f.p, Y(f.y), mat(f.ck)));
  if (+P.equip) { const S = outils(P, Y(1)); pl.EQ.forEach(f => f(S)); }
  const nPot = pl.clot ? dessineCloture(P, pl.clot) : 0, nMat = dessineMats(P, pl), ab = dessineAbords(P, pl);
  METRE = { sport: pl.sp, jeu: pl.jeuDim, emprise: pl.emprise, S: pl.S, St: pl.St, lignes: pl.ligne, clot: pl.clot ? pl.clot.L : 0, poteaux: nPot, mats: nMat, bancs: ab.bancs, assis: ab.assis, places: ab.places, faces: FC.length-i0 }; metreMaj();
  const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = i0; i < FC.length; i++) for (const p of FC[i].verts) for (let k = 0; k < 3; k++) { if (p[k] < a[k]) a[k] = p[k]; if (p[k] > b[k]) b[k] = p[k]; }
  if (a[0] > b[0]) return DIMS = { w: 1, h: .1, d: 1 }; return DIMS = { w: 2*max(-a[0], b[0]), h: max(.02, b[1]), d: 2*max(-a[2], b[2]), cy: b[1]/2 };
}

/* ============================ RÉGLAGES ============================ */
const sl = (key, label, mi, ma, step, unit) => ({ type: 'slider', label, unit: unit == null ? 'cm' : unit, key, min: mi, max: ma, step: step || 1 }), chx = (key, label, options, pick) => ({ type: 'choice', label, key, options: options.map(o => ({ id: o[0], l: o[1] })), pick }), coul = (key, label) => ({ type: 'color', key, label });
const fr = v => (Math.round(v*10)/10).toString().replace('.', ',');
function metreMaj() { const e = document.getElementById('tsMetre'); if (!e || !METRE) return; const M = METRE, k = M.clot ? 'Aire de jeu {0} × {1} m · emprise {2} × {3} m · {4} m de lignes · {5} m de clôture' : 'Aire de jeu {0} × {1} m · emprise {2} × {3} m · {4} m de lignes', v = [fr(M.jeu[0]), fr(M.jeu[1]), fr(M.emprise[0]), fr(M.emprise[1]), Math.round(M.lignes), Math.round(M.clot)]; try { tplText(e, k, v); } catch (x) { e.textContent = k.replace(/\{(\d)\}/g, (_, i) => v[i]); }
  const p = document.getElementById('tsPlaces'); if (p) { const kp = '{0} places assises', vp = [M.places]; try { tplText(p, kp, vp); } catch (x) { p.textContent = kp.replace('{0}', vp[0]); } } }
function buildUI() {
  const P = PO; complete(P); const g = [], add = (title, L) => { L = L.filter(Boolean); if (L.length) g.push({ title, fields: L }); }, sp = sportDe(P.sport)[0], rev = REVS[P.rev] || REVS.gazon, cl = P.clot !== 'aucune';
  g.push({ fields: [chx('sport', 'Sport', SPORTS.map(s => [s[0], s[1]]), id => Object.assign(P, preset(id))), { type: 'note', text: '<span id="tsMetre"></span>' }] });
  add('Dimensions', [
    sl('long', sp === 'athle' ? 'Longueur des lignes droites' : sp === 'baseball' || sp === 'softball' ? 'Distance du marbre à la clôture' : sp === 'basket3' ? 'Profondeur' : 'Longueur de l’aire de jeu', 300, 20000, 1),
    !SANS_LARG[sp] && sl('larg', sp === 'athle' ? 'Largeur entre les lignes droites' : sp === 'petanque' ? 'Largeur d’une piste' : 'Largeur de l’aire de jeu', 150, 16000, 1),
    sp === 'athle' && sl('couloirs', 'Couloirs', 1, 12, 1, ''), sp === 'athle' && chx('centre', 'Au centre de la piste', [['aucun', 'Pelouse'], ['football', 'Terrain de football']]),
    sp === 'petanque' && sl('pistes', 'Pistes côte à côte', 1, 16, 1, ''), sp === 'rugby' && sl('enbut', 'Profondeur des en-buts', 0, 2200, 10),
    sl('margeL', sp === 'athle' || sp === 'cricket' ? 'Dégagement autour' : SANS_LARG[sp] ? 'Dégagement derrière la clôture' : 'Dégagement derrière les lignes de fond', 0, 3000, 5), sp !== 'athle' && sl('margeC', SANS_LARG[sp] ? 'Dégagement derrière le marbre' : 'Dégagement sur les côtés', 0, 3000, 5),
    !SANS_LARG[sp] && sp !== 'athle' && sp !== 'cricket' && sl('coin', 'Rayon des angles', 0, 2000, 5), sl('ep', 'Épaisseur au-dessus du sol', .5, 40, .5)]);
  add('Revêtement et couleurs', [
    chx('rev', 'Revêtement', Object.keys(REVS).map(k => [k, REVS[k][0]]), id => { const c = REVS[id] && REVS[id][3]; if (c) { P.colSol = c[0]; P.colZone = c[1]; P.colMarge = c[2]; } if (id !== 'gazon') P.tonte = 'aucune'; if (!REVS[id][2]) P.tex = 0; }),
    { type: 'preset', label: 'Ambiance de couleurs', options: AMBIANCES.map(A => ({ l: A[0], set: { colSol: A[1], colZone: A[2], colMarge: A[3], tex: 0 } })) },
    rev[2] && chx('tex', 'Aspect de l’aire de jeu', [[0, 'Couleur unie'], [1, 'Matière photo']]),
    !+P.tex && coul('colSol', 'Couleur de l’aire de jeu'), A_ZONE[sp] && coul('colZone', 'Couleur des zones'), coul('colMarge', 'Couleur des dégagements'),
    P.rev === 'gazon' && !+P.tex && chx('tonte', 'Tonte', [['aucune', 'Unie'], ['bandes', 'En bandes'], ['damier', 'En damier']]), P.rev === 'gazon' && !+P.tex && P.tonte !== 'aucune' && sl('tonteL', 'Largeur des bandes de tonte', 100, 2000, 10)]);
  add('Lignes', [sl('lw', 'Largeur des lignes', 1, 30, .5), coul('colLigne', 'Couleur des lignes'), (A_LIGNE2[sp] || +P.equip) && coul('colLigne2', A_LIGNE2[sp] ? 'Couleur des secondes lignes' : 'Couleur des fanions')]);
  add('Équipements', [chx('equip', 'Buts, filets, paniers, poteaux', [[1, 'Avec'], [0, 'Sans']]), +P.equip && A_FILET[sp] && sl('filetH', 'Hauteur du filet (0 : réglementaire)', 0, 400, 1), +P.equip && coul('colEquip', 'Couleur des équipements'), +P.equip && coul('colFilet', 'Couleur des filets')]);
  add('Clôture', [chx('clot', 'Type de clôture', CLOTS), cl && chx('clotCotes', 'Côtés clos', [['tour', 'Tour complet'], ['fonds', 'Derrière les buts'], ['cotes', 'Grands côtés'], ['trois', 'Trois côtés']]),
    cl && sl('clotH', 'Hauteur de la clôture', 50, 1000, 5), cl && sl('fondH', 'Hauteur derrière les buts (0 : la même)', 0, 1200, 10), cl && sl('clotDist', 'Écart au bord du terrain', 0, 1000, 5), cl && sl('clotPas', 'Entraxe des poteaux', 50, 600, 5),
    cl && chx('porte', 'Portillons', [[0, 'Sans'], [1, 'Un'], [2, 'Deux']]), cl && +P.porte > 0 && sl('porteL', 'Largeur des portillons', 60, 500, 5), cl && coul('colClot', 'Couleur de la clôture'), cl && coul('colPoteau', 'Couleur des poteaux'), cl && +P.fondH > +P.clotH && coul('colFilet', 'Couleur du filet pare-ballons')]);
  add('Éclairage', [chx('mats', 'Mâts d’éclairage', [[0, 'Sans'], [4, '4 mâts'], [6, '6 mâts'], [8, '8 mâts']]), +P.mats > 0 && sl('matH', 'Hauteur des mâts', 300, 3500, 10), +P.mats > 0 && coul('colMat', 'Couleur des mâts')]);
  const bn = P.bancs === 'banc' || P.bancs === 'abri', tr = P.trib === 'un' || P.trib === 'deux' || P.trib === 'tour';
  add('Bancs de touche', [chx('bancs', 'Bancs de touche', [['aucun', 'Sans'], ['banc', 'Bancs'], ['abri', 'Abris de touche']]), bn && sl('bancL', 'Longueur d’un banc', 100, 1500, 10), bn && chx('bancCote', 'Côté des bancs', [['A', 'Côté de la tribune'], ['B', 'Côté opposé']]), bn && coul('colBanc', 'Couleur des bancs'), bn && coul('colAssise', 'Couleur des assises')]);
  add('Tribunes', [chx('trib', 'Tribunes', [['aucune', 'Sans'], ['un', 'Un grand côté'], ['deux', 'Deux grands côtés'], ['tour', 'Quatre côtés']]), tr && chx('tribType', 'Places', [['gradins', 'Gradins'], ['sieges', 'Sièges']]), tr && { type: 'note', text: '<span id="tsPlaces"></span>' },
    tr && sl('tribRangs', 'Rangs', 1, 40, 1, ''), tr && sl('tribL', 'Longueur (0 : celle du terrain)', 0, 20000, 10), tr && sl('tribDist', 'Écart au bord du terrain', 0, 2000, 10), tr && sl('tribGiron', 'Profondeur d’un rang', 50, 120, 1), tr && sl('tribMarche', 'Hauteur d’un rang', 15, 60, 1), tr && sl('tribH0', 'Hauteur du premier rang', 15, 300, 5),
    tr && chx('tribToit', 'Couverture', [[0, 'Sans'], [1, 'Avec']]), tr && coul('colTrib', 'Couleur des gradins'), tr && coul('colSiege', 'Couleur des sièges'), tr && coul('colGarde', 'Couleur des garde-corps'), tr && +P.tribToit && coul('colToit', 'Couleur de la couverture')]);
  buildObjUI(PO, g, buildUI); metreMaj();
}
const nom = () => sportDe(PO.sport)[2]+' BPO';

window.BPO_tsport = { P: PO, BASE, SPORTS, REVS, CLOTS, AMBIANCES, preset, complete, build, buildUI, plan, nom, metre: () => METRE };
})();
