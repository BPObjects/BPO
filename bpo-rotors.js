/* BPO - ROTORS DES HELICOPTERES (28/12/2026, AL : « leur faire tourner les rotors, avant et arriere »).
   Les paquets data/vehicules/vhhel-NN.js sont tries par matiere : aucune piece n'y est nommee « rotor ». TABLE dit, pour chaque
   modele, quelles faces tournent, autour de quel axe et dans quel sens ; elle est produite par CODE/rotors-helico/outils.
   REGLES
   - meme horloge que les personnages (bpo-humains-anim.js) : « Animer », « Pause », « Revenir au depart » et le film les pilotent ;
   - le mouvement ne passe jamais par les parametres de l'objet : les faces du rotor ont leurs tampons, une matrice les tourne ;
   - inst.anim = {type: 'rotor' | 'fige'} est la seule chose enregistree ; sans elle, le rotor tourne ;
   - un paquet refait n'a plus le meme nombre de faces : la table ne s'applique plus et l'appareil reste entier, rotor fixe. */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_rotors) return;
var A = window.BPO_hanim;
if (!A) { console.warn('[rotors] horloge absente'); return; }
/* nf : faces du paquet ; g : pieces solidaires. q = 1 a l'arriere ; c, a : un point de l'axe et sa direction, en metres dans le
   repere du paquet ; n : pales ; s : sens autour de a ; f : faces, « saut.nombre » en base 36.
   MH-53 et EC-225 : le disque des pales est incline sur le mat, d'ou un groupe pour les pales et un pour le moyeu. */
var TABLE = {
  'vhhel-01': { nf: 30999, g: [
    { q: 0, c: [1.089, 3.267, -0.035], a: [0, 1, 0], n: 3, s: -1, f: '1kc.f 1ii.7 yb.hc 3uw.g 8j.8y 353.eo du.4 2.2 v3.51 bt.3 398.9y vj.1c 48.i 1ea.3 4.l dp.f l.3 1d.6 ir.1v i9.v 8h.6 49.44 9u.10 9e.ag' },
    { q: 1, c: [-5.1795, 1.9971, 0.4402], a: [0, 0, 1], n: 2, s: 1, f: '41e.d 5la.21 2aw.11 588.5q 344.6 2e.2' } ] },
  'vhhel-02': { nf: 24000, g: [
    { q: 0, c: [1.404, 2.978, 1.25], a: [0, 1, 0], n: 3, s: -1, f: '2r0.54 5ex.8 bz.1 2rt.3c 4cm.4e 13n.2o 8.bn pf.1o 3.4a' },
    { q: 1, c: [-4.9869, 1.8363, 1.1557], a: [-0.0001, 0, 1], n: 10, s: 1, f: 'hhk.fq' } ] },
  'vhhel-03': { nf: 19999, g: [
    { q: 0, c: [1.385, 3.02, 1.224], a: [0.0016, 1, -0.0012], n: 3, s: -1, f: '237.bp 12e.6 2tn.4l 5x.1z 29.1o 76.117 cn.4' },
    { q: 1, c: [-4.907, 1.955, 1.735], a: [0, 0, 1], n: 2, s: 1, f: '3f9.c 2d.4 7zo.5l n.7n 8.18 1s.12 6.2 1.5' } ] },
  'vhhel-04': { nf: 44070, g: [
    { q: 0, c: [1.96, 4.9219, -0.0129], a: [0.1022, 0.9926, -0.0654], n: 6, s: 1, f: 'v6n.ff jj.fm 81.5m 6k.7p' },
    { q: 0, c: [1.999, 5.229, -0.074], a: [0.0817, 0.9966, -0.0115], n: 6, s: 1, f: 'ix2.2s dld.78 6f.6k' },
    { q: 1, c: [-12.2222, 5.3159, 3.7909], a: [0.3273, -0.0259, 0.9446], n: 4, s: 1, f: '3y9.1i 18f.15w j4k.8w' } ] },
  'vhhel-05': { nf: 60000, g: [
    { q: 0, c: [-1.885, 3.943, 0.78], a: [-0.1129, 0.9936, 0.0011], n: 5, s: -1, f: 'dvb.e6 7p.e6 7p.e6 7p.e6 7p.e6 fgr.1ae z4.5k as.5w8' },
    { q: 0, c: [-1.904, 4.252, 0.78], a: [-0.0612, 0.9981, 0], n: 5, s: -1, f: '884.1y4 439.7p e6.7p e6.7p e6.7p e6.nd h0w.20 81s.2gb' },
    { q: 1, c: [8.334, 3.5438, 0.1386], a: [0, 0, 1], n: 4, s: -1, f: 'jpx.74 atr.8o 13g.2s 2g6.9o 7hg.40' } ] },
  'vhhel-06': { nf: 60000, g: [
    { q: 0, c: [-2.045, 4.052, 0.001], a: [-0.0993, 0.9951, 0], n: 4, s: -1, f: 'wxj.hk 3ti.1ad 1c.4c c.1c o.eg 12.37 1u.1ch' },
    { q: 1, c: [7.7905, 3.4272, -0.6063], a: [0.0086, 0, 1], n: 5, s: -1, f: '5dv.102 76r.5g mlx.po' } ] },
  'vhhel-07': { nf: 40000, g: [
    { q: 0, c: [1.24, 3.59, 0.008], a: [0.0149, 0.9999, 0.0023], n: 4, s: 1, f: 'fg7.6g 4o7.1t 1bm.9y wi.o 1d1.1c 24e.va b6.ta oq.8' },
    { q: 1, c: [-4.9274, 2.1486, 0.0198], a: [-0.0003, -0.0001, 1], n: 10, s: -1, f: '3er.2k hx.48 18k.o b5n.2a' } ] },
  /* helices des hydravions : type 'avion', table faite par CODE/hydravions/outils/table-h.py */
  'vhavi-12': { nf: 55004, g: [
    { q: 0, c: [5.086, 4.7718, 3.7187], a: [1, 0, 0], n: 3, s: 1, f: 'jhg.60 b5q.vc 5ky.bo 1z8.70' },
    { q: 0, c: [5.086, 4.7718, -3.7187], a: [1, 0, 0], n: 3, s: 1, f: 'jbg.60 age.vc 64m.bo 23w.70' } ] },
  'vhavi-13': { nf: 6059, g: [
    { q: 0, c: [3.862, 2.0907, -0.0026], a: [1, 0, 0], n: 2, s: 1, f: '1oh.m 2ue.4u' } ] },
  'vhavi-14': { nf: 50102, g: [
    { q: 0, c: [5.863, 2.2654, 0.0000], a: [1, 0, 0], n: 3, s: 1, f: 'zhe.bc 1na.kg' } ] }
};
/* ==================== quel appareil ==================== */
var E = new WeakMap(), P = {}, uid = 0, brut = false, MONTEE = 4, vivants = new Set();
function enScene() { try { return MODE === 'scene' && !!SCENE && !!SCENE.instances; } catch (e) { return false; } }
function engage() { return A._J.on || A._J.t > 0; }
/* un avion ne compte que s'il a ses helices dans la table ; les autres suivent leur chemin habituel */
function estHelico(i) { return !!(i && !i.group && i.mode === 'vehicule' && i.params && (i.params.type === 'helico' || i.params.type === 'avion' && /^vhavi-/.test(i.params.modele || '') && TABLE[i.params.modele])); }
/* meme regle que vhMesh() : un modele d'un autre type laisse la place au premier helicoptere */
function modele(i) { var id = i.params.modele; return i.params.type === 'avion' || TABLE[id] && !/^vhavi-/.test(id) ? id : !id || !VH_ID_OK.test(id) || vhAilleurs(id, 'helico') ? VH_TYPES.helico[0].id : id; }
function tourne(i) { return estHelico(i) && !!TABLE[modele(i)] && !(i.anim && i.anim.type === 'fige'); }
function pret(id) { var c = VH_CACHE[id], t = TABLE[id]; return !!(c && c.ready && t && c.faces.length === t.nf); }
/* rang de groupe (1, 2, 3) de chaque face, 0 pour ce qui ne tourne pas */
function rangs(id) { if (P[id]) return P[id]; var t = TABLE[id], z = new Uint8Array(t.nf);
  t.g.forEach(function (g, k) { var p = 0; g.f.split(' ').forEach(function (r) { var q = r.split('.'), a = p + parseInt(q[0], 36); p = a + parseInt(q[1], 36); z.fill(k + 1, a, p); }); }); return P[id] = z; }
function fiche(it) { var H = E.get(it); if (!H) E.set(it, H = { u: ++uid, t0: 0, lots: [] }); return H; }
function etat(it) { if (!engage() || !enScene() || !tourne(it) || SCENE.instances.indexOf(it) < 0) return null; var id = modele(it); if (!pret(id)) return null;
  var H = fiche(it); H.id = id; return H.mort ? null : H; }

/* ==================== mouvement ==================== */
/* tours par seconde. A la vitesse reelle (3 a 60), une pale rejoindrait la place de sa voisine entre deux images et l'oeil verrait
   le rotor arrete ou a l'envers : on avance de moins d'un quart d'ecart par image a 60 images/s, de moins de la moitie dans un film a 30 */
function allure(g) { return (g.q ? 13.2 : 12) / g.n; }
/* les pales se lancent en quatre secondes ; l'angle ne depend que de l'heure, un film refait donne les memes images */
function angle(g, t) { t = Math.max(0, t); var u = Math.min(1, t / MONTEE), q = MONTEE * (u * u * u - u * u * u * u / 2) + Math.max(0, t - MONTEE); return (g.s * allure(g) * q % 1) * 2 * Math.PI; }
/* rotation autour de l'axe du groupe : [9 termes en lignes, translation]. Vehicule en miroir : z change de signe, le sens aussi */
function tour(g, w, mir) { var m = mir ? -1 : 1, x = g.a[0], y = g.a[1], z = g.a[2] * m, c = Math.cos(w * m), s = Math.sin(w * m), d = 1 - c, X = g.c[0], Y = g.c[1], Z = g.c[2] * m,
  R = [c + x * x * d, x * y * d - z * s, x * z * d + y * s, y * x * d + z * s, c + y * y * d, y * z * d - x * s, z * x * d - y * s, z * y * d + x * s, c + z * z * d];
  return [R, [X - R[0] * X - R[1] * Y - R[2] * Z, Y - R[3] * X - R[4] * Y - R[5] * Z, Z - R[6] * X - R[7] * Y - R[8] * Z]]; }
function pose(it, H) { return TABLE[H.id].g.map(function (g) { return tour(g, angle(g, A._J.t - H.t0), !!it.params.miroir); }); }

/* ==================== moteur d'ambiance ==================== */
function cle(it) { var H = etat(it); return H ? '#rotor' + H.u : ''; }
/* o.lots vient d'etre construit par charge() ; L.hi = coins des triangles, L.dd = 13 flottants par coin. Chaque lot est partage :
   ce qui reste en place garde la matrice de l'appareil, chaque groupe qui tourne recoit la sienne */
function prend(it, o, gl) {
  var H = etat(it); if (!H) return; var z = rangs(H.id), S = []; H.lots.forEach(function (l) { l.mort = 1; }); H.lots = [];
  o.lots.forEach(function (L) { if (!L.hi || !L.dd) { S.push(L); return; } var part = [], hi = L.hi, i, k; for (i = 0; i < hi.length; i += 3) { k = z[hi[i] / 3 | 0] || 0; (part[k] || (part[k] = [])).push(i); }
    if (part.length > 1) { part.forEach(function (T, k) { var m = maille(gl, L.dd, T, k ? null : o.im); if (k) { m.l.k = k - 1; H.lots.push(m.l); } S.push(Object.assign({}, L, { m: m, hi: null, dd: null })); }); L.m.fin(); } else { L.hi = L.dd = null; S.push(L); } });
  o.lots = S; vivants.add(it); verse(it, gl); }
function maille(gl, d, T, im) {
  var v = new Float32Array(T.length * 39), vao = gl.createVertexArray(), b = gl.createBuffer(), own = im ? null : gl.createBuffer(), l = { gl: gl, b: own, v: b, n: T.length * 3 }, at = function (a, m, pas, off, div) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, m, gl.FLOAT, false, pas * 4, off * 4); gl.vertexAttribDivisor(a, div || 0); };
  T.forEach(function (i, k) { v.set(d.subarray(i * 13, i * 13 + 39), k * 39); });
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); at(0, 3, 13, 0); at(1, 3, 13, 3); at(2, 3, 13, 6); at(3, 2, 13, 9); at(4, 2, 13, 11);
  gl.bindBuffer(gl.ARRAY_BUFFER, im || own); if (own) gl.bufferData(gl.ARRAY_BUFFER, 64, gl.DYNAMIC_DRAW); for (var k = 0; k < 4; k++) at(5 + k, 4, 16, k * 4, 1); gl.bindVertexArray(null);
  return { vao: vao, n: T.length * 3, l: l, fin: function () { l.mort = 1; gl.deleteVertexArray(vao); gl.deleteBuffer(b); if (own) gl.deleteBuffer(own); } }; }
/* une matrice de 64 octets par groupe et par image : place de l'appareil x rotation du rotor */
function verse(it, gl) { var H = E.get(it), q, M, i, j; if (!H || !H.lots.length) return false; var vif = false; q = pose(it, H); M = scnModel(it);
  var F = q.map(function (p) { var R = p[0], t = p[1], f = new Float32Array(16); for (i = 0; i < 3; i++) { for (j = 0; j < 3; j++) f[j * 4 + i] = M[i] * R[j] + M[4 + i] * R[3 + j] + M[8 + i] * R[6 + j]; f[12 + i] = M[i] * t[0] + M[4 + i] * t[1] + M[8 + i] * t[2] + M[12 + i]; } f[15] = 1; return f; });
  H.lots.forEach(function (l) { if (l.mort) return; vif = true; if (l.gl !== gl) return; gl.bindBuffer(gl.ARRAY_BUFFER, l.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, F[l.k]); }); return vif; }
function envoie(gl) { vivants.forEach(function (it) { if (!verse(it, gl)) vivants.delete(it); }); }

/* ==================== environnement classique (WGL.renderSceneTex) ==================== */
/* les tampons sont ceux de scnInstSplitGL : seules les plages du rotor y sont reecrites */
function classique(it, H, B) {
  var gl = WGL.gl; if (!H.cl || H.cl.B !== B) { var z = rangs(H.id), col = [], colT = [], tb = {}, n = { c: 0, t: 0 }, f0 = scnLocalFaces(it); H.cl = { B: B, l: [] };
    f0.forEach(function (f, i) { var al = f.al == null ? 1 : f.al, im = al >= 1 && f.tex ? getTexImage(f.tex) : null, a = im ? (tb[f.tex] || (tb[f.tex] = [])) : al >= 1 ? col : colT, k = z[i] || 0; for (var j = 1; j < f.verts.length - 1; j++) a.push([k, f, j]); });
    var met = function (b, a) { if (!b || b.count !== a.length * 3) return; var i = 0; while (i < a.length) { if (!a[i][0]) { i++; continue; } var d = i, k = a[i][0], p = [], q = []; for (; i < a.length && a[i][0] === k; i++) { var f = a[i][1], j = a[i][2]; [0, j, j + 1].forEach(function (c) { var v = f.verts[c], w = f.vn ? f.vn[c] : f.n; p.push(v[0], v[1], v[2]); q.push(w[0], w[1], w[2]); }); } H.cl.l.push({ b: b, k: k - 1, d: d * 36, p: new Float32Array(p), n: new Float32Array(q), s: new Float32Array(p.length) }); } };
    met(B.col, col); met(B.colT, colT); var i = 0; for (var k in tb) met(B.tex[i++], tb[k]); }
  var t = A._J.t - H.t0; if (H.cl.t === t) return; H.cl.t = t; var q = pose(it, H);
  H.cl.l.forEach(function (l) { var R = q[l.k][0], t = q[l.k][1], s = l.s; [[l.p, l.b.pos, 1], [l.n, l.b.nrm, 0]].forEach(function (x) { var a = x[0], u = x[2]; for (var i = 0; i < a.length; i += 3) { var X = a[i], Y = a[i + 1], Z = a[i + 2]; s[i] = R[0] * X + R[1] * Y + R[2] * Z + t[0] * u; s[i + 1] = R[3] * X + R[4] * Y + R[5] * Z + t[1] * u; s[i + 2] = R[6] * X + R[7] * Y + R[8] * Z + t[2] * u; }
    gl.bindBuffer(gl.ARRAY_BUFFER, x[1]); gl.bufferSubData(gl.ARRAY_BUFFER, l.d, s); }); }); }
function ambVisible() { var c = document.getElementById('ambcv'); return !!c && c.style.display !== 'none'; }

/* ==================== rendu photo et exports : la pose du moment ==================== */
function repose(f, it, H) { var z = rangs(H.id), q = pose(it, H), M = scnModel(it), W = [M[0], M[4], M[8], M[1], M[5], M[9], M[2], M[6], M[10]], T = [M[12], M[13], M[14]];
  var va = function (v, m, u) { var x = v[0] - T[0] * u, y = v[1] - T[1] * u, w = v[2] - T[2] * u, a = W[0] * x + W[3] * y + W[6] * w, b = W[1] * x + W[4] * y + W[7] * w, c = W[2] * x + W[5] * y + W[8] * w, R = m[0], t = m[1];
    x = R[0] * a + R[1] * b + R[2] * c + t[0] * u; y = R[3] * a + R[4] * b + R[5] * c + t[1] * u; w = R[6] * a + R[7] * b + R[8] * c + t[2] * u; return [W[0] * x + W[1] * y + W[2] * w + T[0] * u, W[3] * x + W[4] * y + W[5] * w + T[1] * u, W[6] * x + W[7] * y + W[8] * w + T[2] * u]; };
  for (var i = 0; i < z.length; i++) if (z[i]) { var g = f[i], m = q[z[i] - 1]; g.verts = g.verts.map(function (v) { return va(v, m, 1); }); if (g.n) g.n = va(g.n, m, 0); if (g.vn) g.vn = g.vn.map(function (v) { return v ? va(v, m, 0) : v; }); if (g._svn) delete g._svn; } return f; }

/* ==================== branchement ==================== */
function garde(f) { return function () { var av = brut; brut = true; try { return f.apply(this, arguments); } finally { brut = av; } }; }
function branche() {
  if (branche.fait || typeof window.scnModel !== 'function' || typeof window.buildSceneUI !== 'function' || typeof VH_CACHE === 'undefined' || !document.getElementById('gizov')) return; branche.fait = 1;
  /* l'horloge commune sert les deux : personnages et rotors */
  var c0 = A.cle, p0 = A.prend, e0 = A.envoie; A.cle = function (it) { return c0(it) || cle(it); }; A.prend = function (it, o, gl) { return (estHelico(it) ? prend : p0)(it, o, gl); }; A.envoie = function (gl) { e0(gl); envoie(gl); };
  /* faces locales : la pose du paquet, chaque face porte son rang */
  var l0 = garde(window.scnLocalFaces); window.scnLocalFaces = function (it) { var f = l0.apply(this, arguments); if (f && etat(it)) for (var i = 0; i < f.length; i++) f[i]._hi = i; return f; };
  if (typeof window.scnFootprint === 'function') window.scnFootprint = garde(window.scnFootprint);
  var i0 = window.instanceFaces; window.instanceFaces = function (it) { var f = i0.apply(this, arguments), H = brut ? null : etat(it); return H && f && f.length >= TABLE[H.id].nf ? repose(f, it, H) : f; };
  var s0 = window.scnInstSplitGL; window.scnInstSplitGL = function (it) { var H = estHelico(it) ? E.get(it) : null, vif = H && !ambVisible() && etat(it); if (H && H.cl && !vif) { H.cl = null; it._sglsig = null; }
    var B = s0.apply(this, arguments); if (B && !ambVisible()) { H = etat(it); if (H) try { classique(it, H, B); } catch (e) { H.mort = true; console.warn('[rotors]', e); } } return B; };
  var u0 = window.buildSceneUI; window.buildSceneUI = function () { var r = u0.apply(this, arguments); try { panneau(); } catch (e) { console.warn('[rotors] panneau', e); } return r; }; }

/* carte de l'helicoptere choisi, dans la liste de la scene */
function panneau() {
  var it = enScene() && SCENE.sel >= 0 ? SCENE.instances[SCENE.sel] : null, d = document.getElementById('scnChoisi'); if (!d || !estHelico(it) || !TABLE[modele(it)]) return;
  var L = document.createElement('label'), S = document.createElement('select'); L.id = 'rotorUI'; L.style.cssText = 'margin-top:7px;padding-top:7px;border-top:1px solid var(--ln);display:flex;align-items:center;gap:8px;font-size:11px;font-weight:600;'; L.appendChild(document.createTextNode(it.params.type !== 'avion' ? 'Rotors' : TABLE[modele(it)].g.length > 1 ? 'Hélices' : 'Hélice'));
  S.style.cssText = 'flex:1;height:28px;font:600 12px system-ui;border-radius:6px;border:1px solid var(--ln);background:var(--p2);color:var(--tx);padding:0 6px;'; [['rotor', 'En marche'], ['fige', 'À l\'arrêt']].forEach(function (o) { var x = document.createElement('option'); x.value = o[0]; x.textContent = o[1]; S.appendChild(x); });
  S.value = tourne(it) ? 'rotor' : 'fige'; S.onchange = function () { it.anim = Object.assign({}, it.anim, { type: S.value }); var H = fiche(it); H.mort = false; H.t0 = A._J.t; try { undoSchedule(); } catch (e) {} try { bpoAutoSaveSoon(); } catch (e) {}
    if (S.value === 'rotor' && !A.joue()) A.lecture(); try { BPO_ambiance.relit(); } catch (e) {} buildSceneUI(); try { drawGizov(); } catch (e) {} };
  L.appendChild(S); d.appendChild(L); }

window.BPO_rotors = { avions: function () { return enScene() ? SCENE.instances.filter(function (i) { return tourne(i) && i.params.type === 'avion'; }).length : 0; }, nombre: function () { return enScene() ? SCENE.instances.filter(tourne).length : 0; }, depart: function () { if (enScene()) SCENE.instances.forEach(function (it) { var H = E.get(it); if (H) { H.t0 = 0; H.mort = false; } }); /* la liste des pieces suivies reste : au depart d'un film, le decor garde les pieces deja dessinees ; verse() oublie seul les mortes */ }, angle: angle, pose: function (it) { var H = etat(it); return H && pose(it, H); }, _T: TABLE, _E: E, _r: rangs };
document.addEventListener('DOMContentLoaded', branche); addEventListener('load', branche); if (document.readyState !== 'loading') branche();
})();
