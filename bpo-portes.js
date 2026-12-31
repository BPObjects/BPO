/* BPO - PORTES DES HELICOPTERES (30/12/2026, AL : « il y en a qui ont les portes ouvertes [...] qu'on puisse ouvrir ou fermer les portes »).
   Les paquets data/vehicules/vhhel-NN.js figent les portes dans un seul état. TABLE dit, par modèle, quelles faces forment chaque
   porte et la matrice qui la mène à l'autre état ; elle est produite par CODE/portes-helico/outils.
   REGLES
   - params.portes = 'ouvertes' | 'fermees' est la seule chose enregistrée ; sans elle, l'appareil garde l'état de son paquet ;
   - les faces gardent leur nombre et leur ordre : rotors, finitions par matière et miroir n'en savent rien ;
   - la vue, le rendu photo et les exports passent tous par vhMesh : c'est là, et là seulement, que les portes bougent ;
   - un paquet refait n'a plus le même nombre de faces : la table ne s'applique plus et le réglage disparaît ;
   - vhhel-04 n'est pas dans la table : sa coque est creuse, sans cabine derrière la porte.
   nf : faces du paquet ; o : 1 si le paquet a les portes ouvertes ; g : une porte (ou un vérin), m = matrice 3x4 en lignes, en mètres
   dans le repère du paquet ; f = ses faces, « saut.nombre » en base 36. */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_portes) return;
var TABLE = {
  'vhhel-01': { nf: 30999, o: 0, g: [
    { m: [0.4898, -0.25521, 0.83365, 1.5087, -0.29381, 0.85194, 0.43343, 0.90884, -0.82084, -0.45723, 0.3423, 4.14234], f: 'o2.ek mt.4r za.2v 41.19 7u.3g 4ik.2 153.c 1p.2 2mi.6 14u.4 5b.48 5k.1 2k.31 66.1d' },
    { m: [0.48978, -0.25242, -0.83451, 1.44425, -0.29653, 0.85188, -0.43171, 0.88905, 0.81987, 0.4589, 0.34238, -4.18343], f: 'af.dn u8.1 1y.2 17.3x 11q.2b 59.1 4.2 o.6 3.j 5a.3t 4lx.3 pb.2 fg.c 1z.2 jm.1 r.1 20n.3 10.1 1.d 14m.e k.4v 9k.1 4.3 1.2k 6w.1 8.1 1.1 10.z' },
    { m: [0.17365, 0, -0.98481, 2.24614, 0, 1, 0, 0, 0.98481, 0, 0.17365, -0.96485], f: '12m.7e k6.h 11o.16 44.d ax.1i 4h4.2 15d.e 42i.25 91.1o 5v.l' },
    { m: [0.98769, 0, 0.15643, -0.73827, 0, 1, 0, 0, -0.15643, 0, 0.98769, 0.35819], f: '1a0.8a 1.1p an.1o 116.18 1.4 2.2 30.x bi.fh 343.1 xl.2 i.hw 6t.5 gd.u kw.1 20p.2 1i5.37 1.4 7d.27 1.8 1.1 1.4 3t.v s.3 10p.2' } ] },
  'vhhel-02': { nf: 24000, o: 1, g: [
    { m: [0.358, -0.31151, -0.88022, 4.72373, -0.24926, 0.87661, -0.41161, 2.02666, 0.89984, 0.36676, 0.23618, -2.21607], f: '2eo.5i ns.1 156.6 3oo.3i 2qt.2x 14h.1w 2z.1' },
    { m: [0.38139, -0.28708, 0.87871, 2.41881, -0.17482, 0.911, 0.37351, 0.71286, -0.90774, -0.29607, 0.29726, 4.04014], f: '2kt.5j lk.5 11q.r 3s4.2r 2r4.2n 132.1g y.1 36l.1j w.f' },
    { m: [0.99828, -0.00359, -0.05848, 0.74353, 0.00329, 0.99998, -0.00522, -0.004, 0.05849, 0.00502, 0.99828, -0.07822], f: '2qc.o 1ni.e 3uh.1o 2sr.36 eh.1d ku.u 1sx.1h 18i.21' },
    { m: [0.9376, -0.28128, 0.20443, 0.09525, 0.19568, -0.05915, -0.97888, 3.42193, 0.28743, 0.9578, -0.00041, 0.22118], f: '225.o 3jc.c' },
    { m: [0.51303, 0.19071, 0.09675, 0.07059, -0.54011, 0.68391, -0.43476, 1.89383, -0.65408, -0.2859, 0.57305, 1.96005], f: 'dbt.h 1pc.b 20s.6 2u.4' },
    { m: [0.35223, -0.13986, 0.10862, 1.16107, 0.55313, 0.68491, -0.47142, 0.43677, 0.71254, -0.22483, 0.55052, -0.03253], f: 'dca.g 1p7.a 20o.6 2s.4' } ] },
  'vhhel-03': { nf: 19999, o: 0, g: [
    { m: [0.49197, -0.26497, 0.82931, 0.63646, -0.28699, 0.84996, 0.44182, 0.41516, -0.82195, -0.45537, 0.34211, 5.201], f: '7d.4m nw.2 9.1 n.1 j.1 3.1 wz.3 t.1 6.1 1.1 g6.f 5xr.30 ff.6 10l.iy 7h.5 1.g 3h6.1 g.2 18.2 f.2 12.1 1.1' },
    { m: [0.48842, -0.2626, -0.83216, 2.67918, -0.28469, 0.85351, -0.43643, 1.48147, 0.82486, 0.45007, 0.34211, -3.60799], f: '100.2 ug.3s 7.1 z.1 1.2 u.9 tb.e cw.3 89.1m f.1 5c3.2o 8.2 gs.iu 2.d b.6 pv.k 3ib.2 z.1 1u.2' },
    { m: [0.98902, 0, 0.14781, -1.05524, 0, 1, 0, 0, -0.14781, 0, 0.98902, 0.41904], f: '34.49 ug.1 h.1 1.g 2j.5 st.7 17.1 7.8 es.y 5wr.1f ie.1 f.fb k5.2 d.b 473.2 2.2 p.2 4x.2 d.e ex.a' } ] },
  'vhhel-05': { nf: 60000, o: 1, g: [
    { m: [1, 0, 0, 1.4123, 0, 1, 0, 0, 0, 0, 1, -0.0609], f: 'dpe.1q 58d.4k b4t.5f us.15' },
    { m: [1, 0, 0, 1.4141, 0, 1, 0, 0, 0, 0, 1, 0.0485], f: 'dnq.1o 55f.4o b3z.5e z6.11' },
    { m: [0.3414, 0.00359, 0.93991, -5.09668, 0.00162, 0.99999, -0.00441, 0.01573, -0.93992, 0.00303, 0.34139, -4.11778], f: '4x8.10 8u5.1h 5ta.2t avt.52 kd.s' },
    { m: [0.49482, 0.00447, -0.86898, -2.84874, 0.00127, 0.99998, 0.00587, 0.00752, 0.869, -0.00401, 0.4948, 4.75233], f: '4y8.10 8rw.19 5qp.42 arh.3p h6.1c 9e.z' } ] },
  'vhhel-06': { nf: 60000, o: 1, g: [
    { m: [1, 0, 0, 1.3594, 0, 1, 0, 0, 0, 0, 1, -0.0818], f: '2u6.1q ddw.4o t3p.5f ia.11' },
    { m: [1, 0, 0, 1.3721, 0, 1, 0, 0.015, 0, 0, 1, 0.0837], f: '2xn.1o df5.4m t4i.5e dx.13' },
    { m: [0.41419, 0.00215, 0.91019, -3.94776, 0.00088, 1, -0.00276, 0.007, -0.91019, 0.00194, 0.41419, -4.60738], f: '34d.2l df8.2o cjb.10 g61.1c cu.2o cw.w' },
    { m: [0.41323, 0.00323, -0.91062, -3.93958, 0.00122, 0.99999, 0.0041, 0.01015, 0.91063, -0.0028, 0.41322, 4.60554], f: '36y.2l dfb.2o chn.10 glv.40 9s.w' } ] },
  'vhhel-07': { nf: 40000, o: 0, g: [
    { m: [0.50307, -0.24176, 0.82974, 1.57079, -0.32332, 0.83771, 0.44012, 1.10901, -0.80149, -0.48968, 0.34326, 4.27314], f: 'nc.1 2r6.1 5.2 1mz.1 2x.3 1.1 d.d 11m.2g 5as.1 17.1 z.1 1a.2 u.2 d.1 7.1 5.4 5.1 5.4 3.2 5.4 1.2 1.2 6.1 1.j l.1 3vz.12 bb.10 1r9.1 1.2 4.2 1.3 5.1 2.5 4.1 1.8 4.2 1.9 5.2 3.a 5.1 1.a 4.1 1.9 7.3 2.7 5.1 1.3 2.6 7.6 2.7 7.6 2.4 6.7 4.3 6.9 5.3 g.b 5.3 x.d 5.3 n.a 4.3 8.a 4.3 b.d 4.3 a.d 3.3 7.2 1.b 3.4 6.1 1.e 3.4 5.h 3.4 3.a 1.4 1.u 2.1 1.4 1.9 e.2 1.4 1.3 1.2 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.2 1.2 1.3 1.2 1.1 1.1 1.2 2.2 1.1 l.p 1.33 1wu.2 lc.2 4.5 6.8 5.7 5.b 7.b 7.c 7.g 8.a 7.9 8.b 9.8 8.8 7.8 9.9 6.9 6.b 6.9 6.a 5.8 6.7 6.a 6.b 6.7 8.5 2.3 2.2 zp.2 w7.3n 1e8.6o' },
    { m: [0.50307, -0.24176, -0.82974, 1.55254, -0.32332, 0.83771, -0.44012, 1.09933, 0.80149, 0.48968, 0.34326, -4.28759], f: '5a1.1 2.3 3.1 1.2 2.5 2.6 1.16 d0.3 x4.2g 58.4 5dy.2 10.5 21.6 1k.7 1m.6 1h.8 s.4 j.2 t.1 1.2 18.2 1.1 a.2 38g.12 ry.10 295.e 2.4 1.4 1.2 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.2 1.2 1.2 1.1 1.1 1.1 1.1 1.1 1.1 x.3s 2z.1 33.2 m.1 2r.4 16.3 4i.5 x.3 4p.6 9.5 1u.8 5.8 b.2 1.7 6.8 2.3 1.7 6.9 2.b 5.7 1.7 6.8 1.8 5.g 6.f 6.e 7.g 7.j 6.f 8.c 6.8 6.9 3.b 2.1m h.2 al.2 11r.2 1.2 5.8 7.9 9.a 6.c 7.e 8.b 7.d 6.a 7.7 7.8 6.9 8.8 7.9 a.a 7.9 5.a 2.1v kk.2 137.3n 1kz.6o' },
    { m: [0.99813, 0, -0.06105, -0.68745, 0, 1, 0, 0, 0.06105, 0, 0.99813, -0.09383], f: 'dh.1 312.5 1mm.1 6.1 1e.1 2.1 2.1 e.9 2.1 2.2 10z.28 mk.2 3z7.rf 1.17 1.z 1.1a 2.u 2.d 1.7 1.5 4.5 1.5 4.3 2.5 4.1 2.1 2.6 1.1 j.l d.1 1.3 3.1 4.1 251.p 1o6.1d 24h.5 1.1 2.4 2.1 3.5 1.2 5.4 1.1 8.4 2.1 9.5 2.3 a.5 1.1 a.4 1.1 9.7 3.2 7.5 1.1 3.2 6.7 6.2 7.7 6.2 4.6 7.4 3.6 9.5 3.g b.5 3.x d.5 3.n a.4 3.8 a.4 3.b d.4 3.a d.3 3.7 2.1 b.3 4.6 1.1 e.3 4.5 h.3 4.3 a.1 4.1 u.2 1.1 4.1 9.e 2.1 4.1 3.1 2.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 2.1 2.1 3.1 2.1 1.1 1.1 2.2 2.1 1.l p.1 2l6.5 2.4 5.6 8.5 7.5 b.7 b.7 c.7 g.8 a.7 9.8 b.9 8.8 8.7 8.9 9.6 9.6 b.6 9.6 a.5 8.6 7.6 a.6 b.6 7.8 5.2 3.2 1sl.3f 1bn.68' },
    { m: [0.99813, 0, 0.06105, -0.68609, 0, 1, 0, 0, -0.06105, 0, 0.99813, 0.09364], f: '55j.4a 1.2 2.2 2.2 3.3 1.1 2.2 5.2 6.1 195.28 7m.2 28h.1 2qe.11 dg.p 2.10 5.21 6.1k 7.1m 6.1h 8.s 4.j 2.t 1.1 2.18 2.1 1.a 2.41 12d.5l e.1 d.g p.5 2a.e py.4 or.4 bh.1d 331.4 e.2 4.1 4.1 2.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 1.1 2.1 2.1 2.1 1.1 1.1 1.1 1.1 1.1 1.x 3s.2z 1.33 2.m 1.2r 4.16 3.4i 5.x 3.4p 6.9 5.1u 8.5 8.b 2.1 7.6 8.2 3.1 7.6 9.2 b.5 7.1 7.6 8.1 8.5 g.6 f.6 e.7 g.7 j.6 f.8 c.6 8.6 9.3 b.2 1m.h 8h.3 eo.1 a.2 9.2 n0.1k 2.1 2.5 8.7 9.9 a.6 c.7 e.8 b.7 d.6 a.7 7.7 8.6 9.8 8.7 9.a a.7 9.5 a.2 1m9.3f 1ie.68' } ] }
};
/* ==================== quel appareil ==================== */
var P = {}, ETATS = ['fermees', 'ouvertes'];
function modele(p) { var id = p.modele; return TABLE[id] ? id : !id || !VH_ID_OK.test(id) || vhAilleurs(id, 'helico') ? VH_TYPES.helico[0].id : id; }
function table(p) { if (!p || p.type !== 'helico') return null; var id = modele(p), t = TABLE[id], c = VH_CACHE[id]; return t && !(c && c.ready && c.faces.length !== t.nf) ? t : null; }
/* 'fermees' | 'ouvertes' : la clé si elle est valide, sinon l'état du paquet */
function etat(p) { var t = table(p); return !t ? null : ETATS.indexOf(p.portes) >= 0 ? p.portes : ETATS[t.o]; }

/* ==================== les faces ==================== */
function pt(m, v, u) { return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2] + m[3] * u, m[4] * v[0] + m[5] * v[1] + m[6] * v[2] + m[7] * u, m[8] * v[0] + m[9] * v[1] + m[10] * v[2] + m[11] * u]; }
function nor(m, n) { if (!n) return n; var r = pt(m, n, 0), l = Math.sqrt(r[0] * r[0] + r[1] * r[1] + r[2] * r[2]) || 1; return [r[0] / l, r[1] / l, r[2] / l]; }
/* même liste, même ordre : seules les faces des portes sont remplacées, les autres sont partagées avec le paquet */
function autre(id, F) {
  var v = P[id]; if (v && v.de === F) return v.f; var f = F.slice();
  TABLE[id].g.forEach(function (g) { var p = 0, m = g.m; g.f.split(' ').forEach(function (r) { var q = r.split('.'), a = p + parseInt(q[0], 36); p = a + parseInt(q[1], 36);
    for (var i = a; i < p; i++) f[i] = Object.assign({}, F[i], { verts: F[i].verts.map(function (x) { return pt(m, x, 1); }), n: nor(m, F[i].n), vn: F[i].vn && F[i].vn.map(function (x) { return nor(m, x); }) }); }); });
  P[id] = { de: F, f: f }; return f; }

/* ==================== branchement ==================== */
function branche() {
  if (branche.fait || typeof window.vhMesh !== 'function' || typeof window.buildObjUI !== 'function' || typeof window.buildSceneUI !== 'function' || typeof VH_CACHE === 'undefined') return; branche.fait = 1;
  var m0 = window.vhMesh; window.vhMesh = function () {
    var t = table(PVH), id = t && modele(PVH), c = id && VH_CACHE[id]; if (!t || !c || !c.ready || etat(PVH) === ETATS[t.o]) return m0.apply(this, arguments);
    var F = c.faces; c.faces = autre(id, F); try { return m0.apply(this, arguments); } finally { c.faces = F; } };
  /* configurateur : sous « Modèle » */
  var o0 = window.buildObjUI; window.buildObjUI = function (p, G) {
    if (p === PVH && G && G[0] && etat(PVH)) { var L = G[0].fields, k = L.findIndex(function (f) { return f.key === 'modele'; }); if (k >= 0 && !L.some(function (f) { return f.key === 'portes'; })) L.splice(k + 1, 0, { type: 'choice', label: 'Portes', key: 'portes', obj: { get portes() { return etat(PVH); }, set portes(v) { PVH.portes = v; } }, options: [{ id: 'fermees', l: 'Fermées' }, { id: 'ouvertes', l: 'Ouvertes' }] }); }
    return o0.apply(this, arguments); };
  var u0 = window.buildSceneUI; window.buildSceneUI = function () { var r = u0.apply(this, arguments); try { panneau(); } catch (e) { console.warn('[portes] panneau', e); } return r; }; }

/* carte de l'hélicoptère choisi, dans la liste de la scène */
function panneau() {
  var it = MODE === 'scene' && SCENE && SCENE.instances && SCENE.sel >= 0 ? SCENE.instances[SCENE.sel] : null, d = document.getElementById('scnChoisi'); if (!d || !it || it.group || it.mode !== 'vehicule' || !etat(it.params)) return;
  var L = document.createElement('label'), S = document.createElement('select'); L.id = 'portesUI'; L.style.cssText = 'margin-top:7px;padding-top:7px;border-top:1px solid var(--ln);display:flex;align-items:center;gap:8px;font-size:11px;font-weight:600;'; L.appendChild(document.createTextNode('Portes'));
  S.style.cssText = 'flex:1;height:28px;font:600 12px system-ui;border-radius:6px;border:1px solid var(--ln);background:var(--p2);color:var(--tx);padding:0 6px;'; [['fermees', 'Fermées'], ['ouvertes', 'Ouvertes']].forEach(function (o) { var x = document.createElement('option'); x.value = o[0]; x.textContent = o[1]; S.appendChild(x); });
  S.value = etat(it.params); S.onchange = function () { it.params.portes = S.value; try { scnRegle(it, ['portes']); } catch (e) {} try { undoSchedule(); } catch (e) {} try { bpoAutoSaveSoon(); } catch (e) {} build(); try { BPO_ambiance.relit(); } catch (e) {} buildSceneUI(); try { drawGizov(); } catch (e) {} };
  L.appendChild(S); d.appendChild(L); }

window.BPO_portes = { etat: etat, _T: TABLE };
document.addEventListener('DOMContentLoaded', branche); addEventListener('load', branche); if (document.readyState !== 'loading') branche();
})();
