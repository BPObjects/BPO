/* BPO - VEHICULES EN MOUVEMENT DANS LA SCENE (28/12/2026, AL : « animer les vehicules, faire tourner les roues, meme combat que les
   personnages avec parcours, un parcours automatique sur la route, et suivre la pente »).
   Quatre morceaux : TABLE (les roues de chaque paquet data/vehicules, produite par CODE/vehicules-animes/outils), le calcul (trajectoire, vitesse,
   sol, reseau des routes : sans navigateur), la circulation (idem), la scene.
   REGLES
   - meme horloge que les personnages et les rotors (bpo-humains-anim.js) : « Animer », « Pause », « Revenir au depart » et le film les pilotent ;
     les vehicules au sol se voient, gardent leurs distances et se cedent le passage (trafic.js, 28/12/2026) : un pas de calcul tous les dixiemes de seconde
     depuis le depart, quel que soit le rythme de l'affichage, si bien qu'un film refait donne les memes images ; un bateau ou un appareil en vol suit son horaire ;
   - le mouvement ne passe jamais par les parametres de l'objet : scnModel() rend la place du moment, chaque roue a ses tampons et sa matrice ;
   - inst.anim = { roule: 'trace' | 'route', trace, boucle, fin, plat, gauche, v } est la seule chose enregistree ;
   - un paquet refait n'a plus le meme nombre de faces : ses roues ne tournent plus, il roule quand meme. */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_roule) return;
var A = window.BPO_hanim, RAD = Math.PI / 180;
if (!A) { console.warn('[vehicules] horloge absente'); return; }
/* nf : faces du paquet ; av : 1 si l'avant est vers +x ; a, b : abscisses de l'essieu directeur et du milieu des autres ; v : demi-voie (0 : deux-roues) ;
   g : une roue (ou un essieu fixe) : c centre, r rayon, d roue directrice, p braquage du modele, o ovale, n branches, f faces « saut.nombre » en base 36,
   s faces qui braquent sans tourner (etriers) */
var TABLE = {
  'vhbus-01': { nf: 38414, av: 1, a: 3.336, b: -2.751, v: 1.078, g: [
    { c: [3.336, 0.462, 1.078], r: 0.462, d: 1, n: 24, f: '2mj.nr pc.5v 47y.9i ax.1f 5ey.26 1y.m mt.1fy 1i4.1f 655.ug wc.1d' },
    { c: [3.336, 0.462, -1.078], r: 0.462, d: 1, n: 24, f: '4yn.nr pc.5v 2sl.9i ax.1f 4nj.26 1y.m 4xl.1fy 1i4.1f 4cx.ug wc.1d' },
    { c: [-2.751, 0.462, 0], r: 0.462, n: 24, f: '3aa.pc 5v.t6 nr.pc 5v.t6 1c6.ax 1f.ax 9i.ax 1f.ax 49g.1y m.m 26.1y m.m 1wt.1i4 1f.1gn 1fy.1i4 1f.1gn 12u.wc 1d.vr ug.wc 1d.vr' } ] },
  'vhbus-02': { nf: 27020, av: 1, a: 5.43, b: -3.263, v: 1.124, g: [
    { c: [5.43, 0.456, 1.11], r: 0.456, d: 1, n: 10, f: 'bqi.3a 7x8.5y' },
    { c: [5.43, 0.456, -1.124], r: 0.456, d: 1, n: 10, f: 'bts.3a 7zw.5y' },
    { c: [-3.263, 0.456, 0], r: 0.456, n: 10, f: 'bx2.6k 7za.bw' } ] },
  'vhbus-03': { nf: 20000, av: 1, a: 3.589, b: -3.341, v: 1.228, g: [
    { c: [3.589, 0.573, -1.228], r: 0.573, d: 1, n: 16, f: '1aa.5u 1ro.w c5k.1a' },
    { c: [3.589, 0.573, 1.228], r: 0.573, d: 1, n: 16, f: '13c.1e t6.4g 110.w c3m.1a' },
    { c: [-2.673, 0.573, 0], r: 0.573, n: 16, f: '14q.1e 2s.1e 5u.4g 8w.4g 16c.w 1s.w c1c.1a 2k.1a' },
    { c: [-4.009, 0.573, 0], r: 0.573, n: 16, f: '164.2s bo.8w 1bo.1s c3i.2k' } ] },
  'vhcar-01': { nf: 8460, av: 1, a: 1.594, b: -1.299, v: 0.721, g: [
    { c: [1.594, 0.328, 0.717], r: 0.328, d: 1, n: 8, f: '13r.5r ej.34 93.2v 69.i' },
    { c: [1.594, 0.328, -0.721], r: 0.328, d: 1, n: 8, f: '1f7.5r 9a.34 8n.2v 1i.i' },
    { c: [-1.299, 0.328, 0], r: 0.328, n: 8, f: 'y2.5p 5r.5p 5r.33 34.33 34.2w 2v.2w 2v.i i.i i.4' } ] },
  'vhcar-02': { nf: 10440, av: 1, a: 1.425, b: -1.228, v: 0.697, g: [
    { c: [1.425, 0.335, -0.692], r: 0.335, d: 1, n: 8, f: '6lk.5r h5.34 cq.2v 8r.i' },
    { c: [1.425, 0.335, 0.697], r: 0.335, d: 1, n: 8, f: '6x0.5r bu.34 ce.2v 3y.i' },
    { c: [-1.228, 0.335, 0], r: 0.335, n: 8, f: '6rb.5p 5r.5p 34.31 34.31 6f.2y 2v.2y i.i i.m' } ] },
  'vhcar-03': { nf: 7739, av: 1, a: 1.499, b: -1.295, v: 0.651, g: [
    { c: [1.499, 0.349, -0.645], r: 0.349, d: 1, n: 15, f: '1oj.7h gz.1u gl.3c 2.2 4.4 4.4 2.6 1.a bg.2k', s: '1w0.2 gw.1 lr.2 2.4 4.4 4.2 6.1' },
    { c: [1.499, 0.349, 0.651], r: 0.349, d: 1, n: 15, f: '23m.7i 5i.1t lr.3c 2.2 4.4 4.4 2.6 1.a 7w.2k', s: '2b4.2 5f.1 qw.2 2.4 4.4 4.2 6.1' },
    { c: [-1.295, 0.349, 0], r: 0.349, n: 15, f: '1gz.7k 7j.7k 7k.1s 1v.1s ag.3z 4t.3z 4t.2o 2k.2o' } ] },
  'vhcar-04': { nf: 9420, av: 1, a: 1.349, b: -1.255, v: 0.719, g: [
    { c: [1.349, 0.349, -0.719], r: 0.349, d: 1, n: 8, f: '5ho.a7 ul.2f 76.2w 8r.i' },
    { c: [1.349, 0.349, 0.702], r: 0.349, d: 1, n: 8, f: '622.a7 f0.2e 87.2x 3x.i' },
    { c: [-1.255, 0.349, 0], r: 0.349, n: 8, f: '5rv.a7 a7.a7 2f.2e 2e.2e 2w.2x 2x.2x i.i i.i' } ] },
  'vhcar-05': { nf: 6552, av: 1, a: 1.236, b: -1.344, v: 0.774, g: [
    { c: [1.236, 0.336, -0.774], r: 0.336, d: 1, n: 16, f: '1p7.3m uo.2z ig.33' },
    { c: [1.236, 0.336, 0.774], r: 0.336, d: 1, n: 16, f: '26l.3m on.2z d8.33' },
    { c: [-1.344, 0.336, 0], r: 0.336, n: 16, f: '216.3n 5e.3n hh.2z 3j.2z 77.32 33.32' } ] },
  'vhcar-06': { nf: 10085, av: 1, a: 1.222, b: -1.301, v: 0.681, g: [
    { c: [1.222, 0.321, -0.664], r: 0.321, d: 1, n: 8, f: '1j9.ar w9.2l 7k.2q 8d.i' },
    { c: [1.222, 0.321, 0.681], r: 0.321, d: 1, n: 8, f: '24r.ar fu.2k 81.2r 3t.i' },
    { c: [-1.301, 0.321, 0], r: 0.321, n: 8, f: '1u0.ar ar.ar 2l.2i 2k.2i 2q.2t 2r.2t i.i i.i' } ] },
  'vhcar-07': { nf: 6107, av: 1, a: 1.267, b: -1.266, v: 0.677, g: [
    { c: [1.267, 0.305, -0.677], r: 0.305, d: 1, n: 12, f: '3mc.2l 5q.k 4i.3d ap.3z' },
    { c: [1.267, 0.305, 0.676], r: 0.305, d: 1, n: 12, f: '3ri.2l 1o.k a5.3d bv.3z' },
    { c: [-1.266, 0.305, 0], r: 0.305, n: 12, f: '3jr.2l 2l.2l 2l.k k.k k.3e 3d.3e 3d.3y 3z.3y' } ] },
  'vhcar-08': { nf: 9629, av: 1, a: 1.327, b: -1.286, v: 0.705, g: [
    { c: [1.327, 0.337, -0.695], r: 0.337, d: 1, o: 1.035, n: 18, f: '1sh.2x 8r.23 69.ef 161.7y' },
    { c: [1.327, 0.337, 0.705], r: 0.337, d: 1, o: 1.035, n: 18, f: '1yb.2x 73.23 ub.ef ub.7y' },
    { c: [-1.286, 0.337, 0], r: 0.337, o: 1.035, n: 18, f: '1ve.2x 2x.2x 23.23 23.23 ef.dt ef.dt 7y.8k 7y.8k' } ] },
  'vhcar-09': { nf: 8944, av: 1, a: 1.584, b: -1.348, v: 0.776, g: [
    { c: [1.584, 0.361, -0.776], r: 0.361, d: 1, n: 8, f: '48w.96 ri.5g' },
    { c: [1.584, 0.361, 0.776], r: 0.361, d: 1, n: 8, f: '4i2.96 t8.5g' },
    { c: [-1.348, 0.361, 0], r: 0.361, n: 8, f: '4r8.ic 5g.5g 5g.5g' } ] },
  'vhcar-10': { nf: 6700, av: 1, a: 1.663, b: -1.34, v: 0.802, g: [
    { c: [1.663, 0.343, 0.802], r: 0.343, d: 1, n: 12, f: '38l.42 147.19 1.e 2.f 2.g 2.n a2.2 e.1v 5l.10', s: '4i3.1 e.2 f.2 g.2 ax.2' },
    { c: [1.663, 0.343, -0.802], r: 0.343, d: 1, n: 12, f: '3wb.42 n6.19 1.e 2.f 2.g 2.n 3h.2 40.1v 3v.10', s: '4os.1 e.2 f.2 g.2 4c.2' },
    { c: [-1.34, 0.343, 0], r: 0.343, n: 12, f: '3cn.41 jp.41 fs.1c 2.g 2.f 1.11 3c.1c 2.g 2.f 1.11 2.2 2.2 23.1v 1v.1v 10.10 10.10' } ] },
  'vhcar-11': { nf: 6842, av: 1, a: 1.149, b: -1.26, v: 0.76, g: [
    { c: [1.149, 0.316, 0.76], r: 0.316, d: 1, n: 8, f: 's9.2f 2x8.a7 ul.2w 8i.i' },
    { c: [1.149, 0.316, -0.76], r: 0.316, d: 1, n: 8, f: 'zo.2f 3ke.a7 8i.2w 1i.i' },
    { c: [-1.26, 0.316, 0], r: 0.316, n: 8, f: 'uo.50 32f.ke d3.5m 3e.10' } ] },
  'vhcar-12': { nf: 7536, av: 1, a: 1.477, b: -1.348, v: 0.814, g: [
    { c: [1.477, 0.355, -0.752], r: 0.355, d: 1, n: 10, f: '19w.50 32i.69' },
    { c: [1.443, 0.355, 0.792], r: 0.355, d: 1, n: 12, f: '1jw.50 350.69' },
    { c: [-1.331, 0.355, 0], r: 0.355, n: 10, f: '1ew.50 33r.69' },
    { c: [-1.365, 0.355, 0], r: 0.355, n: 12, f: '1ow.50 369.69' } ] },
  'vhcar-13': { nf: 54703, av: 1, a: 1.231, b: -1.196, v: 0.779, g: [
    { c: [1.231, 0.323, -0.779], r: 0.323, d: 1, n: 5, f: '3dg.un 6op.2k bhh.8 cbo.6a k6.k8 1o6.6s hu.wu', s: 'n48.1zs ael.k' },
    { c: [1.231, 0.323, 0.779], r: 0.323, d: 1, n: 5, f: '54n.un 52y.2k beg.8 cm7.6a 1bp.k8 w0.6s 1zp.wu', s: 'r1d.1zs 7lx.k' },
    { c: [-1.196, 0.323, 0], r: 0.323, n: 5, f: '483.wk un.wk 43i.2w 2k.2w nrb.6o 6a.6o l6.jb l6.jb 6s.5j 6s.5j wu.xc wu.xc' } ] },
  'vhcar-14': { nf: 29000, av: 1, a: 1.457, b: -1.393, v: 0.85, g: [
    { c: [1.457, 0.37, -0.85], r: 0.37, d: 1, n: 10, f: '5f.1b9 3xt.1 f8a.aw yk.17 16.i', s: 'lua.1y 17.16' },
    { c: [1.457, 0.37, 0.85], r: 0.37, d: 1, n: 10, f: '2rv.1b9 1bf.1 fty.au mk.17 16.i', s: 'm3y.1y 17.16' },
    { c: [-1.393, 0.37, 0], r: 0.37, n: 10, f: '1go.1b7 1b9.1b9 5.1 1.1 fj3.au au.ay 6t.17 16.i 6r.17 16.i' } ] },
  'vhcar-15': { nf: 53617, av: 1, a: 1.274, b: -1.433, v: 0.887, g: [
    { c: [1.274, 0.338, 0.835], r: 0.338, d: 1, n: 7, f: '0.5e 10c.1am 3uk.tl 2iq.aw' },
    { c: [1.264, 0.356, -0.822], r: 0.338, d: 1, n: 7, f: 'e4.5e 374.1a2 2x8.uk 1i3.aw' },
    { c: [-1.428, 0.338, 0], r: 0.338, n: 7, f: '5e.5e 25k.1aa 3dv.tf 207.aw' },
    { c: [-1.438, 0.356, 0], r: 0.338, n: 7, f: 'ji.5e 4bs.1a8 2hk.ur y8.aw' } ] },
  'vhcar-18': { nf: 26871, av: 1, a: 1.478, b: -1.248, v: 0.77, g: [
    { c: [1.471, 0.314, -0.768], r: 0.314, d: 1, n: 15, f: 'bea.1x 1ap.1ds 43u.9l sr.14 84.1d 4s.1y', s: 'jby.17' },
    { c: [1.478, 0.316, 0.768], r: 0.314, d: 1, n: 15, f: 'bg7.1n 2mu.1dk 2zv.9l lh.14 76.1t 4x.1y', s: 'je9.17' },
    { c: [-1.247, 0.316, 0], r: 0.314, n: 15, f: 'bhu.2r 3xn.2qa j6.j6 4m.14 17.14 4d.2z 3w.3w' } ] },
  'vhcar-19': { nf: 18000, av: 1, a: 1.206, b: -1.382, v: 0.735, g: [
    { c: [1.206, 0.329, -0.735], r: 0.327, d: 1, n: 0, f: '4kg.a 8c.cd 1mz.3 9.1m 3ar.39 d4.1a 2.18 7g.rj', s: 'amq.2' },
    { c: [1.205, 0.329, 0.735], r: 0.327, d: 1, n: 0, f: '4kq.6 kj.c2 1b0.3 1s.1m 3ce.3a ce.2i wh.rh' },
    { c: [-1.382, 0.328, 0], r: 0.328, n: 0, f: '4kw.e w7.ot ma.6 38.3c 3cc.6q 86.3o 2.18 1j0.1hk' } ] },
  'vhcar-20': { nf: 445997, av: 1, a: 1.384, b: -1.137, v: 0.734, g: [
    { c: [1.384, 0.32, 0.697], r: 0.32, d: 1, n: 0, f: '2he.15u 28qg.r 1xs.5o 44d.16 m.m kku.2o4 9pj.3lo b0a.3tk 8in.5s ea.x2 2l6.50 1eq.jq 1k8.11o 8.2g dq7.2s fcz.ac 5tx.z3 7h3.bg 50q.2ah 4qh.180 567.x3 54m.dm 9yw.1u4 sg.2tm 2k1i.455', s: '12cu.3u 19xr.66 641.m 1o1s.ea 3n8.7o 4co.8 tiq.5tx 19fs.sg' },
    { c: [1.384, 0.32, -0.691], r: 0.32, d: 1, n: 0, f: '26.15u 125b.5o 18jx.1s 45.r 6du.m fdi.2o1 7yc.3lq acc.3tk bgo.5s ea.lj 3u.gj 7ob.jq 19y.11o 8.58 eyn.ac 5tr.1aj n8o.2ah 6vf.180 3o0.x3 8bl.dm 14u.1u2 se.2tq 2lag.456', s: 'ypf.3u 1d3h.66 5b.m 1pt4.ea lj.3u gj.3u aft.8 fe7.5tr 1f69.se' },
    { c: [-1.137, 0.324, 0], r: 0.32, n: 0, f: '180.19e 15u.19e 84h.8 6c6.8 2hbu.2jx 2o4.2qb 3lq.3di 3lo.3d6 3tk.10s s.94 c.54 14.1gc s.94 c.54 14.fk 3tk.10s s.94 c.54 14.1gc s.94 c.54 14.fk 1ts.wx u3.54 u3.54 1h4.x4 20q.a8 wva.fs evv.fs 2ah.2ah 2ah.2ah 180.180 180.180 310.x7 30k.x5 1qe.dm dm.dm 5g6.ys e2.2sa 5g6.4di ga0.fk 1ura.476 455.46n' } ] },
  'vhmot-01': { nf: 14999, av: 1, a: 0.786, b: -0.772, v: 0, g: [
    { c: [-0.772, 0.328, 0], r: 0.328, n: 20, f: '0.52 91.1 1g.4 1c.3 20g.1 9m.1 4k.l 48.v 1.1f 3.7 2.8 5.3 1.2 1j.6 1v.s 2.3j 5x.3 5.2 t.1 2.2 1.1 4.1 9.2 r.2 1.f 4.6 6.1 3.5 8.31 4.o 76.1u b.2 5.4 43r.31 4.t 3.2 2.3 1.8 1s.8 1d.l 2.31 2m.3 4.2 r.1 2.2 1.1 6.1 5.2 p.k 4.6 2.1 3.3d 4.t 5y.25 1tv.3 88.2 2u.c 2.2' },
    { c: [0.786, 0.328, 0], r: 0.314, n: 24, f: '31f.1 1f.3 7.2 8.5 3.1 2.1j 6.1v s.2 3j.5x 3.5 2.t 1.2 2.1 1.4 1.9 2.r 2.1 f.4 6.6 1.3 5.8 31.4 o.76 27.5 4.4z 41t.4 t.3 2.2 3.1 8.1s 8.1d l.2 31.2m 3.4 2.r 1.2 2.1 1.6 1.5 2.p k.4 6.2 1.3 3d.4 t.5y 25.4l' } ] },
  'vhmot-02': { nf: 10731, av: 1, a: 0.697, b: -0.559, v: 0, g: [
    { c: [0.697, 0.252, 0], r: 0.251, n: 20, f: '0.17y 65t.bg' },
    { c: [-0.559, 0.251, 0], r: 0.251, n: 3, f: '17y.16u 5af.ac 66.8 3a.5 j.5' } ] },
  'vhmot-03': { nf: 16999, av: 1, a: 0.744, b: -0.732, v: 0, g: [
    { c: [-0.732, 0.318, 0], r: 0.312, n: 5, f: '2k6.ci 2h3.6g au.11 4p.1k nh.k ex.7l q5.5 7p.69 91.as 5.2 60.75 1yt.4 6a.2 v.g i.2 13.6 c.4 d.4 e.a r.4 1k.6 j.4 c.b 1n.k d.2 2o.i g.7 j.6 6.6 2.10' },
    { c: [0.744, 0.298, 0], r: 0.298, n: 5, f: 'bl.g 1ji.1 b.2 1.1 1.1 2.1 c.1b bn.as 16p.t 24e.2q i.1 1.1f 1c3.q5 5.b 1o.5q 69.88 bs.60 31k.65 a.9 v.ll 1.2 1.2 3.2 c.5 2.2 2.1 b.17' } ] },
  'vhtrk-01': { nf: 27999, av: 1, a: 7.022, b: -2.379, v: 1.002, g: [
    { c: [7.022, 0.539, 0.971], r: 0.45, d: 1, n: 16, f: '9nf.65 33h.1p 12w.2q 9z.7l 2h.d rw.1o 2j.w 3k.1e ca.17 ei.1i aa.r 4y.g bf.3l y4.1a 1.6' },
    { c: [7.022, 0.539, -0.966], r: 0.45, d: 1, n: 8, f: '1jx.d ag.v 2dj.4 33.8 1dk.1 2.4 9r.k 4xd.52 1ib.3i j5.9 l.3x gu.4 1a.x 4p.k rh.ah fc.8 23.5 8q.5 fu.18 fo.1i 51.5 2j.i h.g 5t.2 tl.4x o4.2x' },
    { c: [-5.633, 0.507, 0], r: 0.507, n: 5, f: '23f.1f 2o.q 4e.85 fd.6j s.13 168.44 e.1 r.1c bk.6e xb.1g 2l.1g 43.10 25.10 2l.8 m.8 1c.4r 9q.4r d7.1x 3m.1x' },
    { c: [-4.4, 0.507, 0], r: 0.507, n: 5, f: '24u.s 36.1a ap.87 fk.60 s.1o 14e.3s 16.1f bl.41 16.1d s7.1g 2l.1g 3n.x 28.x 1w.b j.b 5s.4v 9m.4v a9.1t 3q.1t' },
    { c: [-3.154, 0.507, 0], r: 0.507, n: 5, f: '266.s 34.1b hl.6u h6.99 8r.p s2.57 cy.1 12.61 6c.w fb.m 2.3 2.2 1.1 34.19 3b.18 1x.14 13.b j.b ac.4v 9m.4v 77.1t 3q.1t' },
    { c: [3.664, 0.536, 0], r: 0.45, n: 9, f: '1lc.1o 984.a 4.1 1o.r 1wy.6 2.1 3.2 bk.14 ky.n 6q.a o7.3u aw.6s 82.2 9.1l 6h.2w j.c 10r.1s 2i.6 y.1 3x.2c mp.1 6.1 3.2 8.1 e.1 d.1 8.1 7.1 b.4r 6p.2y 4.d e6.3 7.3 7.1 6.1 1.1 1.1 5.1 6.3j 5b.2q' },
    { c: [3.682, 0.529, 0], r: 0.45, n: 15, f: '9m2.1d 17z.4 1.6 1zd.2 1.3 2.5 9.1d 136.2 43.9z 7n.2f xc.3k b7.2h cr.2y bo.4 9x.6 2e.53 3l.31 co.2 2.1 3.3 1.1 1.3 ev.33 1h.33 7g.4 1.6' } ] },
  'vhtrk-02': { nf: 34587, av: 1, a: 6.75, b: -2.445, v: 0.999, g: [
    { c: [6.75, 0.525, -0.993], r: 0.463, d: 1, n: 16, f: '52j.1q 5px.1s 3ne.7x 56q.nb 1vc.6r 4t.1a rh.4v 1ai.20' },
    { c: [6.749, 0.525, 0.999], r: 0.461, d: 1, n: 16, f: '4xx.1q 7fh.pk 20n.4d 5vd.5e 1cy.1e 4p.37' },
    { c: [-5.534, 0.479, 0], r: 0.479, n: 5, f: 's1.1d 1d.1d 189.dg t8.dl 1g6.47 aa.3h k.q en.5y 1a.2q jw.5u 1.1 2.1 16.2q' },
    { c: [-4.367, 0.479, 0], r: 0.479, n: 5, f: 'te.1d 1d.1d 1kc.di tb.dl 17e.4b a4.4b ka.5m 2.1 16.2v k1.5z 18.2g' },
    { c: [-3.188, 0.479, 0], r: 0.479, n: 5, f: 'xh.2q 320.d9 v.dc z8.4d k.4d 1du.5y 1c.2b 1s.8b' },
    { c: [3.316, 0.514, 0], r: 0.463, n: 15, f: '4zn.14 83x.f7 1.az 1et.5d 5ve.bv 12h.6 7q.a8' },
    { c: [3.298, 0.522, 0], r: 0.463, n: 15, f: '51f.14 5nh.46 32v.mb 58c.6b 25q.cx 8b.39 nw.4v' } ] },
  'vhtrk-03': { nf: 15900, av: 1, a: 1.61, b: -1.925, v: 1.055, g: [
    { c: [1.61, 0.569, 1.055], r: 0.477, d: 1, n: 20, f: '2mg.dw 2ln.9g' },
    { c: [1.53, 0.556, -1.028], r: 0.476, d: 1, n: 20, f: '42a.dw 41r.9g' },
    { c: [-1.89, 0.497, 0], r: 0.489, n: 20, f: '0.9e 519.bc' },
    { c: [-1.96, 0.486, 0], r: 0.486, n: 20, f: '4xp.cy 3gq.7s' } ] },
  'vhtrk-04': { nf: 32281, av: 1, a: 7.108, b: -2.395, v: 1.233, g: [
    { c: [7.108, 0.55, 1.078], r: 0.55, d: 1, o: 0.83, n: 18, f: '3on.6k 171.45 2ds.40 kr.3b ph.2s' },
    { c: [7.108, 0.55, -1.164], r: 0.55, d: 1, o: 0.83, n: 18, f: '43d.6j 10g.47 2d7.40 mh.3a nd.2s' },
    { c: [-6.307, 0.622, 0], r: 0.622, o: 1.087, n: 17, f: '1jh.4n 4m.5o l4.q 1k.1c u.1c 9mh.y3 1c.n9 o.3u 4.89 ig.1y ls.1w 17f.24 1m.26 gq.1y ya.a3 bh.5k 1c.b4 15j.1w 3.o 3qc.i i.k' },
    { c: [-4.464, 0.622, 0], r: 0.622, o: 1.087, n: 10, f: '1o4.4m 5o.q 4.4m ge.1c 1k.q 1g.1c bm0.3u 4.aa 4u.lp 1z.1y 1j.3o 4.jj 1c.bq 1f.26 kd.29 q6.a2 1ge.8c 1m.63 o.o dz.5w 1o.o 3im.i k.i' },
    { c: [4.173, 0.55, 0], r: 0.55, o: 0.83, n: 18, f: '3g8.8f tc.8f 7w.3y gf.3x 1u1.3k f7.9k im.a6 e8.49' },
    { c: [2.997, 0.55, 0], r: 0.55, o: 0.83, n: 18, f: '3v7.86 6j.83 oe.3z 47.44 25i.3l 40.3m cv.60 3a.61 cy.4e 2s.4a' } ] },
  'vhtrk-05': { nf: 11185, av: 1, a: 2.669, b: -1.574, v: 1.121, g: [
    { c: [2.669, 0.55, -1.121], r: 0.55, d: 1, n: 18, f: '2ug.5k 1sd.3i zw.4y pk.2s 161.40' },
    { c: [2.669, 0.55, 1.121], r: 0.55, d: 1, n: 18, f: '3gz.5k 1m6.3i xo.4y nk.2s 151.40' },
    { c: [-2.283, 0.55, 0], r: 0.55, n: 18, f: '2mh.7z 147.7z fm.65 ju.65 9d.42 j2.42 30.4e ew.4e lz.3k f4.3k' },
    { c: [-0.866, 0.55, 0], r: 0.55, n: 18, f: '300.ds 1i3.cu s0.96 j6.9c 10p.74' } ] },
  'vhtrk-06': { nf: 22770, av: 1, a: 6.96, b: -3.763, v: 1.005, g: [
    { c: [6.96, 0.475, 1.005], r: 0.475, d: 1, n: 24, f: 'tk.e6 5p6.8t 3ft.1z 1vl.q 66.1c' },
    { c: [6.96, 0.475, -1.005], r: 0.475, d: 1, n: 24, f: '17q.e6 5jt.8t 38z.1z 1uc.q 6s.1c' },
    { c: [2.96, 0.475, 0], r: 0.475, n: 24, f: '0.tk 5ce.qy 3jg.56 1uo.2w 5k.1c' },
    { c: [-7.204, 0.475, 0], r: 0.475, n: 24, f: '1mw.sc 6k2.hm 2j4.3y gk.1g 90.2o' },
    { c: [-6.004, 0.475, 0], r: 0.475, n: 24, f: '2f8.sc 69c.hq 25c.3y e2.1c ac.2o' },
    { c: [-4.804, 0.475, 0], r: 0.475, n: 24, f: '37k.sc 5yq.hq 1rk.3y bg.1c bo.2o' } ] },
  'vhtrk-07': { nf: 43461, av: 1, a: 1.969, b: -1.391, v: 0.715, g: [
    { c: [1.969, 0.441, -0.702], r: 0.4, d: 1, n: 24, f: 'ala.6r 6u.1c 1s.28 28.g 3we.80 3xm.6h 6e.40 5y.1y 8a.80 20.1y' },
    { c: [1.969, 0.441, 0.697], r: 0.4, d: 1, n: 24, f: 'as1.6u 1c.1s 28.28 44u.80 3w3.6e 40.5y 1y.8a 80.20' },
    { c: [-1.391, 0.4, 0], r: 0.4, n: 24, f: 'b6v.qn 3lr.w0 4y5.zl' } ] },
  'vhtrk-08': { nf: 11198, av: 1, a: 3.189, b: -2.312, v: 1.078, g: [
    { c: [3.189, 0.563, 1.078], r: 0.563, d: 1, n: 19, f: 'iv.a 28.1q 2bp.cy sy.y 2l9.60 60.20' },
    { c: [3.189, 0.563, -1.068], r: 0.563, d: 1, n: 19, f: 'j5.e 3k.1m 2n1.cy 42.y 337.60 20.20' },
    { c: [-2.312, 0.563, 0], r: 0.563, n: 19, f: 'u2.1w 4.19w 449.40 o.c0' } ] },
  'vhtrk-09': { nf: 30313, av: -1, a: -2.519, b: 1.682, v: 0.918, g: [
    { c: [-2.517, 0.366, -0.918], r: 0.364, d: 1, n: 24, f: '1ta.ht 1pt.4s' },
    { c: [-2.519, 0.366, 0.917], r: 0.364, d: 1, n: 24, f: '2b3.ii 1c3.4w' },
    { c: [1.683, 0.367, 0], r: 0.367, n: 24, f: '0.1ta 10b.4v 6.10 o.1 6.6 4.5 2.5 2.1h 6.nc' } ] },
  'vhtrk-10': { nf: 29924, av: 1, a: 1.808, b: -1.298, v: 0.852, g: [
    { c: [1.803, 0.342, 0.8], r: 0.336, d: 1, p: -0.539, n: 16, f: '847.1i b2l.rv 1bz.9h dh.1y 72.p 76.3e 5t.1r', s: 'm6w.16' },
    { c: [1.808, 0.342, -0.802], r: 0.336, d: 1, p: -0.521, n: 16, f: '85p.1i bsy.sx sj.9l 5u.1y 6y.r 8o.2z 4l.13', s: 'm8r.15' },
    { c: [-1.298, 0.336, 0], r: 0.336, n: 15, f: 'hp8.1j2 1ks.j2 j2.3w 53.s 17.s 3r.5a 6d.2u' } ] },
  'vhtrk-11': { nf: 16239, av: 1, a: 1.412, b: -1.523, v: 0.844, g: [
    { c: [1.412, 0.329, 0.844], r: 0.329, d: 1, n: 0, f: '1tu.1y cg.5e c4.q p.a 101.26 e6.2 a9.m el.b3 o6.w 70.4r 1oa.k', s: '211.m' },
    { c: [1.412, 0.329, -0.844], r: 0.329, d: 1, n: 0, f: '1z3.1y ih.68 q.a 152.26 8j.2 cs.m zu.b3 3m.w ex.4n 1d1.k', s: '1yh.m' },
    { c: [-1.523, 0.329, 0], r: 0.329, n: 0, f: '1rc.1y 35.22 4b.5g 5e.5w 78.f xb.26 30.26 by.2 2.2 9l.m m.m 2o.bb b3.be by.u w.11 w.53 4r.53 1i8.z' } ] },
  'vhtrk-12': { nf: 30223, av: 1, a: 0.987, b: -1.473, v: 0.849, g: [
    { c: [0.987, 0.366, -0.849], r: 0.366, d: 1, n: 0, f: '70a.77 1ps.b 5g.2it 8ge.l6' },
    { c: [0.987, 0.366, 0.832], r: 0.366, d: 1, n: 0, f: '7eo.7a 1bx.b 55u.2j7 4la.l2' },
    { c: [-1.473, 0.366, 0], r: 0.366, n: 0, f: '77h.77 7a.78 14e.b b.b 2nc.2i7 2j7.2j1 1h5.l4 l2.l2' } ] },
  'vhvel-01': { nf: 3539, av: 1, a: 0.526, b: -0.505, v: 0, g: [
    { c: [0.526, 0.328, 0], r: 0.328, n: 0, f: '14p.6w hy.g0' },
    { c: [-0.505, 0.328, 0], r: 0.328, n: 0, f: 'bk.k 2w.k hn.38 g.q a0.6w r2.g0' } ] },
  'vhvel-02': { nf: 54865, av: 1, a: 0.578, b: -0.578, v: 0, g: [
    { c: [0.578, 0.357, 0], r: 0.357, n: 9, f: '9bm.2y k.13e 7m.1y 1pq.3a 4qs.1yk 6ux.ga k.g a.g 1a.7m i.g c.g 1c.g 40.g d.e 19.e 1n.d 1d.d i.g f.c 1d.e 1b.d 19.d ay.g a.g 1c.g k.g a.g 1a.g o.g a.f 1a.f 4q.c 1e.c k.g c.e 18.g 3w.g c.f 14.f i.g d.c 15.g 1n.e 1f.e ba.g c.g 16.g 3g.g t.u 17.15g m.e e.d m.e e.f o.g d.e 1h.e g.g e.d 1a.f k.g a.g 16.g 6.2c 8lt.3o jw.rq' },
    { c: [-0.578, 0.361, 0], r: 0.354, n: 9, f: '83g.ry 2.eo a0a.3p6 e0.27 vq.5t qt.22 o4.72 4r2.g8 38.6s 7t.d 18.b g.g c.d 18.d 8g.d 1c.d k.g b.g 17.g y.g a.g 1a.g k.g b.g 1b.g 44.g d.e 17.1e b.y r.e 6.12b e.g c.e e.g c.e 7p.b 15.b 7e.g e.e 18.e o.g d.c 3d.a 18.c 1c.d 1c.9 k.g d.e 17.e 3m.g d.c 17.c 42.g c.e 16.e i.g a.c 18.c k.33 5zo.rg' } ] },
  'vhvel-03': { nf: 54854, av: 1, a: 0.597, b: -0.523, v: 0, g: [
    { c: [-0.523, 0.354, 0], r: 0.354, n: 11, f: '1bq.oz 1im.18 2d5.10 16.18 1tv.y 1u.15y 2ct.46 9tb.18 31j.54 2x.21 4w.4y 259.7c 2ut.d z1.i 83z.17g 6.6 8.6 a.6 6.a a.a 8.4 8.a a.4 a.18 6.8 8.10 8.6 a.a a.6 6.8 8.a 8.6 8.8y 8.8 8.o a.8 4.8 6.o a.8 8.8 8.m 8.6 8.8 a.o a.6 8.6 8.a 8.q a.k 8.a a.a a.a 8.4 6.6 8.a a.6 6.6 a.q 8.8 6.a 4.6 a.8 6.8 8.6 a.1g 8.8 4.6 6.84 6.4 a.a a.6 6.6 a.a a.6 a.6 8.a a.6 8.6 8.a 8.o 8.8 a.a a.4 q.8 6.4 6.8 6.u' },
    { c: [0.597, 0.359, 0], r: 0.353, n: 6, f: 'om.7g g.f8 4pc.66 2xt.s9 6ny.ao 2w6.4e 6h.17 3w8.56 l8.4w 561.5t 6e1.16w 6.8 6.6 a.6 6.a 8.i 8.a 8.6 8.a 4.4 a.o 6.8 a.a 6.k 8.a a.6 a.q a.4 6.8s a.o a.1g 8.a k.8 a.a a.6 a.8 a.8 8.6 8.8 a.16 6.6 a.8 8.6 6.6 6.a a.a a.8 8.4 8.s 8.6 6.a a.8 6.8 8.6 a.a 6.8 8.8 a.8 6.6 8.8 8.8 8.8 6.8 a.8 8.8 8.82 6.4 8.q a.6 a.a a.6 6.6 8.12 8.1a a.4 2.a a.o a.a 6.4 2.6 6.a 8.a' } ] },
  'vhvel-04': { nf: 45411, av: 1, a: 0.568, b: -0.546, v: 0, g: [
    { c: [0.568, 0.324, 0], r: 0.324, n: 0, f: 'ady.ao 8f6.o 6fm.5o 3yt.2ok' },
    { c: [-0.546, 0.324, 0], r: 0.324, n: 8, f: 'aom.nw 8hy.gg 3a.si 2c.48 28.94 2c.4c 24.10 3re.7k 6ft.2n0' } ] },
  'vhvel-05': { nf: 54279, av: 1, a: 0.66, b: -0.629, v: 0, g: [
    { c: [0.66, 0.325, 0], r: 0.325, n: 0, f: '6qe.10g rij.bo' },
    { c: [-0.629, 0.325, 0], r: 0.325, n: 0, f: 'a1z.vk 7g.e e.e 3q.m m.m 6oo.7o 910.lo 4m.30 2i.o so.3g 6jg.dc' } ] }
};
/* ==================== calcul (sans navigateur : vehicules-animes/banc l'execute tel quel) ==================== */
var PI2 = Math.PI * 2, LIBRE = { voiture: [6, 30], utilitaire: [6, 30], camion: [10, 30], bus: [10, 30], moto: [4, 30], velo: [2.6, 15], helico: [25, 60], avion: [25, 20], bateau: [12, 12] };   /* rayon de virage (m) et vitesse (km/h) d'un trace neuf */
function ecart(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
/* une polyligne [x, z(, y)] devient une suite de points tous les <pas> metres, angles arrondis au rayon R, courbure continue */
function lisse(P, ferme, R, dense) {
  var Q = [], i, k; P.forEach(function (p) { var q = Q[Q.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > .05) Q.push(p.slice()); });
  if (ferme && Q.length > 2 && Math.hypot(Q[0][0] - Q[Q.length - 1][0], Q[0][1] - Q[Q.length - 1][1]) < .05) Q.pop(); if (Q.length < 2) return null; if (Q.length < 3) ferme = false;
  var n = Q.length, O = [], mix = function (a, b, t) { return a.map(function (v, j) { return v + (b[j] - v) * t; }); };
  if (dense) O = Q; else for (i = 0; i < n; i++) { var p = Q[i]; if (!ferme && (i === 0 || i === n - 1)) { O.push(p); continue; }
    var a = Q[(i + n - 1) % n], b = Q[(i + 1) % n], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), th = Math.abs(ecart(Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0])));
    if (th < .02) { O.push(p); continue; } var d = Math.min(R * Math.tan(Math.min(th, 3) / 2), la * .49, lb * .49), A = mix(p, a, d / la), B = mix(p, b, d / lb), m = Math.max(4, Math.ceil(d * 4));
    for (k = 0; k <= m; k++) { var t = k / m, u = 1 - t, w = Math.cos(th / 2), q = u * u + 2 * u * t * w + t * t; O.push(p.map(function (_, j) { return (u * u * A[j] + 2 * u * t * w * p[j] + t * t * B[j]) / q; })); } }
  var L = 0; for (i = 1; i < O.length; i++) L += Math.hypot(O[i][0] - O[i - 1][0], O[i][1] - O[i - 1][1]); if (ferme) L += Math.hypot(O[0][0] - O[O.length - 1][0], O[0][1] - O[O.length - 1][1]); if (L < .3) return null;
  var pas = Math.max(.1, L / 24000), C = egal(O, ferme, pas), w0 = Math.max(1, Math.round((dense ? 1.1 : Math.min(1, R * .2)) / pas)); C = moyenne(moyenne(C, ferme, w0), ferme, w0); C = egal(C, ferme, pas); C.ferme = !!ferme; return C; }
function egal(O, ferme, pas) { var n = O.length, m = ferme ? n : n - 1, S = [0], i, k = 0, C = []; for (i = 0; i < m; i++) { var a = O[i], b = O[(i + 1) % n]; S.push(S[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  var L = S[m], N = Math.max(2, Math.round(L / pas)), h = L / N; for (i = 0; i < (ferme ? N : N + 1); i++) { var s = i * h; while (k < m - 1 && S[k + 1] < s) k++; var t = Math.min(1, (s - S[k]) / ((S[k + 1] - S[k]) || 1)), p = O[k], q = O[(k + 1) % n]; C.push(p.map(function (v, j) { return v + (q[j] - v) * t; })); } C.pas = h; C.L = L; return C; }
/* moyenne glissante ; aux bouts d'un trace ouvert la fenetre se referme, les extremites ne bougent pas */
function moyenne(C, ferme, w) { var n = C.length, d = C[0].length, i, j, S = []; if (n < 4) return C; w = Math.min(w, Math.floor((n - 1) / 2)); for (j = 0; j < d; j++) { S[j] = new Float64Array(n + 1); for (i = 0; i < n; i++) S[j][i + 1] = S[j][i] + C[i][j]; }
  var som = function (T, a, b) { if (a >= 0 && b < n) return T[b + 1] - T[a]; if (a < 0) return T[b + 1] + T[n] - T[a + n]; return T[n] - T[a] + T[b - n + 1]; };
  return C.map(function (_, i) { var r = ferme ? w : Math.min(w, i, n - 1 - i), o = []; for (j = 0; j < d; j++) o[j] = som(S[j], i - r, i + r) / (2 * r + 1); return o; }); }
function moy1(T, ferme, w) { return Float64Array.from(moyenne(Array.from(T, function (v) { return [v]; }), ferme, w), function (v) { return v[0]; }); }

/* hauteur par point (28/12/2026) : le trace lisse <C> recoit en 3e nombre la hauteur, qui passe exactement par <Y[k]> au droit du point P[k] et d'un
   point a l'autre sans a-coup ni depassement (cubique monotone). L'abscisse des points voyage dans lisse() avec eux ; sur une boucle, sous forme d'angle */
function altitudes(P, Y, ferme, R) { var n = P.length, S = [0], i, k; for (i = 1; i <= n; i++) S.push(S[i - 1] + Math.hypot(P[i % n][0] - P[i - 1][0], P[i % n][1] - P[i - 1][1])); if (n < 3) ferme = false; var tot = ferme ? S[n] : 1, w = PI2 / (tot || 1);
  var C = lisse(P.map(function (p, i) { return ferme ? [p[0], p[1], Math.cos(S[i] * w), Math.sin(S[i] * w)] : [p[0], p[1], S[i]]; }), ferme, R); if (!C) return null; if (!C.ferme && ferme) return altitudes(P, Y, false, R);
  var N = C.length, u = new Float64Array(N); for (i = 0; i < N; i++) { if (!ferme) { u[i] = C[i][2]; continue; } var a = Math.atan2(C[i][3], C[i][2]); u[i] = (i ? u[i - 1] + ecart(a - u[i - 1]) : a); }
  var X = [], V = []; for (k = 0, i = 0; k < n; k++) { while (i < N - 1 && u[i] < S[k] * (ferme ? w : 1) - 1e-9) i++; if (!ferme && k === n - 1) i = N - 1; if (X.length && i <= X[X.length - 1]) { if (!ferme && k === n - 1) V[V.length - 1] = Y[k]; continue; } X.push(i); V.push(Y[k]); }
  var m = X.length; if (ferme) { X.push(X[0] + N); V.push(V[0]); } var J = X.length - 1, d = [], t = []; for (k = 0; k < J; k++) d.push((V[k + 1] - V[k]) / (X[k + 1] - X[k]));
  for (k = 0; k <= J; k++) { var g = k ? d[k - 1] : ferme ? d[J - 1] : 0, e = k < J ? d[k] : ferme ? d[0] : 0; t.push(g * e > 0 ? 2 * g * e / (g + e) : 0); }
  var y = new Float64Array(N); for (k = 0; k < J; k++) for (i = X[k]; i <= X[k + 1]; i++) { var h = X[k + 1] - X[k], q = (i - X[k]) / h, r = q * q, c = r * q; y[i % N] = (2 * c - 3 * r + 1) * V[k] + (c - 2 * r + q) * h * t[k] + (3 * r - 2 * c) * V[k + 1] + (c - r) * h * t[k + 1]; } if (m === 1) y.fill(V[0]);
  var O = C.map(function (p, i) { return [p[0], p[1], y[i]]; }); O.pas = C.pas; O.L = C.L; O.ferme = C.ferme; O.noeuds = X.slice(0, m); return O; }

/* un vehicule long prend large : la moitie de ce que ses roues arriere couperaient est reportee devant, vers l'exterieur du virage (2 m au plus) */
function elargit(o) { var C = o.C, h = C.pas, n = C.length, f = C.ferme, T = trajet(Object.assign({}, o, { large: 0, haut: null, roues: [], reprise: -1 })), d = new Float64Array(n), vu = new Uint8Array(n), i, j, dj = Math.round(T.B / h);
  for (i = 0; i < T.n; i++) { j = i + dj; if (f) j = (j % n + n) % n; if (j < 1 && !f || j > n - 2 && !f) continue; var a = C[(j - 1 + n) % n], b = C[(j + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; d[j] = Math.max(-2, Math.min(2, ((T.rx[i] - C[j][0]) * -(b[1] - a[1]) + (T.rz[i] - C[j][1]) * (b[0] - a[0])) / l / -2)); vu[j] = 1; }
  if (!f) { for (j = n - 1; j > 0 && !vu[j]; j--); for (i = j + 1; i < n; i++) d[i] = d[j]; d[0] = 0; } d = moy1(moy1(d, f, Math.max(1, Math.round(1.5 / h))), f, Math.max(1, Math.round(1.5 / h)));
  return lisse(C.map(function (p, j) { var a = C[f ? (j - 1 + n) % n : Math.max(0, j - 1)], b = C[f ? (j + 1) % n : Math.min(n - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = p.slice(); q[0] -= (b[1] - a[1]) / l * d[j]; q[1] += (b[0] - a[0]) / l * d[j]; return q; }), f, 6, true) || C; }

/* le trajet : l'essieu avant suit le trace, l'essieu arriere le suit comme une remorque (aucun derapage, l'interieur du virage est coupe).
   o : C (lisse()), av (sens du modele), a, b (abscisse des essieux directeur et arriere), v (demi-voie, 0 : deux-roues), vit (m/s), haut(x, z, y) ou null, y0,
   arret : part et finit a l'arret ; reprise : indice de C ou reprend un circuit precede d'une approche (0 : boucle entiere) ; roues : [{r, n, d}] */
function trajet(o) {
  if (o.large) o = Object.assign({}, o, { C: elargit(o), large: 0 });
  var C = o.C, ferme = C.ferme, n = C.length, h = C.pas, A = o.a * o.av, B = o.b * o.av, E = A - B, N = ferme ? n : n - 1 - (o.reprise >= 0 ? Math.ceil((Math.max(A, 0) + 1) / h) : 0), i, j, k, at = function (s) { var q = s / h, m = Math.floor(q), f = q - m, a, b; if (ferme) { a = C[(m % n + n) % n]; b = C[((m + 1) % n + n) % n]; }
    else { if (m < 0) { a = C[0]; b = C[1]; } else if (m >= n - 1) { a = C[n - 2]; b = C[n - 1]; f = q - (n - 2); } else { a = C[m]; b = C[m + 1]; } if (m < 0) f = q; } return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a.length > 2 ? a[2] + (b[2] - a[2]) * Math.max(0, Math.min(1, f)) : 0]; };
  var T = { n: N, h: h, L: N * h, ferme: ferme, rx: new Float64Array(N + 1), rz: new Float64Array(N + 1), cap: new Float64Array(N + 1), bra: new Float64Array(N + 1), v: new Float64Array(N + 1), T: new Float64Array(N + 1), pit: new Float64Array(N + 1), rol: new Float64Array(N + 1), y: new Float64Array(N + 1), E: E, B: B, av: o.av, C: C }, x, z, F, D;
  F = at(A); D = at(A - E); D = Math.hypot(F[0] - D[0], F[1] - D[1]) > E * .3 ? D : at(A - E * 2); var l = Math.hypot(F[0] - D[0], F[1] - D[1]) || 1; x = F[0] - (F[0] - D[0]) / l * E; z = F[1] - (F[1] - D[1]) / l * E;
  var tours = ferme ? Math.max(1, Math.ceil(E * 6 / T.L)) : 0, c0 = 0;
  for (j = -tours; j <= 0; j++) for (i = 0; i <= N; i++) { F = at(i * h + A); l = Math.hypot(F[0] - x, F[1] - z) || 1e-6; var ux = (F[0] - x) / l, uz = (F[1] - z) / l; x = F[0] - ux * E; z = F[1] - uz * E; if (j < 0) continue; T.rx[i] = x; T.rz[i] = z; k = Math.atan2(uz, ux); T.cap[i] = i ? T.cap[i - 1] + ecart(k - T.cap[i - 1]) : k; }
  /* braquage : direction de l'essieu avant, vue de la caisse */
  for (i = 0; i <= N; i++) { F = at(i * h + A - h); D = at(i * h + A + h); T.bra[i] = ecart(Math.atan2(D[1] - F[1], D[0] - F[0]) - T.cap[i]); }
  /* vitesse : freinee dans les virages (2,2 m/s2 de cote), 1,6 m/s2 au demarrage, 2,2 au freinage */
  var V = T.v, vm = o.vit; for (i = 0; i <= N; i++) { k = Math.abs(Math.tan(Math.max(-1.2, Math.min(1.2, T.bra[i])))) / E; V[i] = Math.min(vm, Math.sqrt((o.lat || 2.2) / Math.max(k, 1e-6))); } var pv = null; if (o.vole != null) { pv = new Float64Array(N + 1); for (i = 0; i <= N; i++) { pv[i] = (at(i * h + 1)[2] - at(i * h - 1)[2]) / 2; V[i] = Math.min(V[i], vm / Math.sqrt(1 + pv[i] * pv[i])); } } if (o.arret) V[0] = V[N] = 0;
  var pas = function (a, b, g) { V[b] = Math.min(V[b], Math.sqrt(V[a] * V[a] + 2 * g * h)); }; for (j = 0; j < (ferme ? 2 : 1); j++) { for (i = 0; i < N; i++) pas(i, i + 1, 1.6); if (ferme) V[0] = Math.min(V[0], V[N]); for (i = N; i > 0; i--) pas(i, i - 1, 2.2); if (ferme) V[N] = Math.min(V[N], V[0]); }
  T.i0 = 0; T.repete = ferme || o.reprise >= 0; if (!ferme && o.reprise >= 0) { var m = 1e9; for (i = 0; i < N - 20 / h; i++) { k = Math.hypot(T.rx[i] - T.rx[N], T.rz[i] - T.rz[N]) + Math.abs(ecart(T.cap[i] - T.cap[N])) * 2; if (k < m) { m = k; T.i0 = i; } } T.ecart = m; if (m > 1) T.repete = false; else { i = T.i0; V[i] = V[N] = Math.min(V[i], V[N]); for (; i < N; i++) pas(i, i + 1, 1.6); for (i = N; i > 0; i--) pas(i, i - 1, 2.2); } }
  for (i = 0; i < N; i++) T.T[i + 1] = T.T[i] + 2 * h / Math.max(.02, V[i] + V[i + 1]); T.D = T.T[N];
  /* sol : quatre roues (deux pour un deux-roues), lues tous les 25 cm environ, adoucies sur la longueur d'un pneu */
  var q = Math.max(1, Math.round(.25 / h)), M = Math.floor(N / q) + 1, G = [], w = o.v; if (o.haut) { for (j = 0; j < (w ? 4 : 2); j++) G.push(new Float64Array(M)); var py = [], Y0 = o.y0 || 0;
    for (k = 0; k < M; k++) { i = k * q; var c = Math.cos(T.cap[i]), s = Math.sin(T.cap[i]), yr = C[0].length > 2 ? [at(i * h + A)[2], at(i * h + B)[2]] : null; for (j = 0; j < G.length; j++) { var av = j < (w ? 2 : 1), cote = w ? (j & 1 ? w : -w) : 0, e = av ? E : 0, p = yr ? yr[av ? 0 : 1] : py[j] == null ? Y0 : py[j]; py[j] = G[j][k] = o.haut(T.rx[i] + c * e - s * cote, T.rz[i] + s * e + c * cote, p); }
      if (w) for (j = 0; j < 4; j += 2) { var g = G[j][k], d = G[j + 1][k]; if (Math.abs(g - d) > w * 1.1) { var ref = k ? (G[j][k - 1] + G[j + 1][k - 1]) / 2 : Y0, t = Math.abs(g - ref) < Math.abs(d - ref) ? g : d; G[j][k] = G[j + 1][k] = py[j] = py[j + 1] = t; } } }
    var lw = Math.max(1, Math.round(.3 / (q * h))); G = G.map(function (t) { return moy1(moy1(t, ferme, lw), ferme, lw); }); }
  for (i = 0; i <= N; i++) { if (o.haut) { var f = i / q; k = Math.min(M - 1, Math.floor(f)); f = Math.min(1, f - k); var k1 = k + 1 < M ? k + 1 : ferme ? 0 : k, L = G.map(function (t) { return t[k] + (t[k1] - t[k]) * f; }), ya = w ? (L[0] + L[1]) / 2 : L[0], yb = w ? (L[2] + L[3]) / 2 : L[1]; T.y[i] = yb; T.pit[i] = Math.atan2(ya - yb, E); T.rol[i] = w ? Math.atan((L[0] - L[1] + L[2] - L[3]) / (4 * w)) : 0; } else if (pv) { T.pit[i] = Math.max(-o.vole, Math.min(o.vole, Math.atan(pv[i]))); T.y[i] = at(i * h)[2] + Math.sin(T.pit[i]) * B; } else T.y[i] = o.y0 || 0;
    if (!w && o.penche) T.rol[i] = Math.max(-.6, Math.min(.6, Math.atan(V[i] * V[i] * Math.tan(Math.max(-1.2, Math.min(1.2, T.bra[i]))) / E / 9.81))); }
  if (!w && o.penche) T.rol = moy1(T.rol, ferme, Math.max(1, Math.round((o.doux || .6) / h)));
  /* angle des roues. Au-dela d'une demi-branche par image d'un film a 30 images/s, l'oeil verrait la jante tourner a l'envers : elle plafonne en douceur */
  T.R = (o.roues || []).map(function (r) { var W = new Float64Array(N + 1), m = 30 * .42 * PI2 / (r.n >= 4 && r.n <= 12 ? Math.max(5, r.n) : 7); for (var i = 0; i < N; i++) { var dt = T.T[i + 1] - T.T[i], d = h * (r.d ? 1 : Math.cos((T.bra[i] + T.bra[i + 1]) / 2)), u = d / r.r / dt; W[i + 1] = W[i] + u * dt / Math.pow(1 + Math.pow(u / m, 4), .25); } return W; });
  T.t0 = T.T[T.i0]; return T; }
/* instant u du trajet : { x, z, y (origine du modele), cap, pit, rol, bra, R (angles des roues) } */
function lit(T, u, rend) { var N = T.n, tour = 0; if (u > T.D) { if (T.repete) { var d = T.D - T.t0; tour = Math.floor((u - T.t0) / d); u = T.t0 + (u - T.t0 - tour * d); } else u = T.D; } if (u < 0) u = 0;
  var a = 0, b = N; while (b - a > 1) { var m = a + b >> 1; T.T[m] <= u ? a = m : b = m; } var dt = T.T[a + 1] - T.T[a] || 1, p = Math.max(0, Math.min(1, (u - T.T[a]) / dt)), s = T.v[a] + T.v[a + 1], f = s > 1e-3 ? (2 * T.v[a] * p + (T.v[a + 1] - T.v[a]) * p * p) / s : p; rend = litS(T, a, f, tour, rend); rend.v = T.v[a] + (T.v[a + 1] - T.v[a]) * p; return rend; }
/* a l'abscisse (a + f) * h, au tour <tour> */
function litS(T, a, f, tour, rend) { var N = T.n, g = function (t) { return t[a] + (t[a + 1] - t[a]) * f; };
  var cap = g(T.cap), pit = g(T.pit), e = -T.B; rend = rend || {}; rend.cap = cap; rend.pit = pit; rend.rol = g(T.rol); rend.bra = Math.max(-.66, Math.min(.66, g(T.bra))); rend.x = g(T.rx) + Math.cos(cap) * Math.cos(pit) * e; rend.z = g(T.rz) + Math.sin(cap) * Math.cos(pit) * e; rend.y = g(T.y) + Math.sin(pit) * e; rend.R = T.R.map(function (W) { return g(W) + tour * (W[N] - W[T.i0]); }); rend.s = (a + f) * T.h; return rend; }
/* cap, tangage, roulis -> rotX, rotY, rotZ de scnModel() (Y puis X puis Z), en degres */
function euler(cap, pit, rol, av) { var c = Math.cos(cap), s = Math.sin(cap), a = Math.cos(pit), b = Math.sin(pit), d = Math.cos(rol), e = Math.sin(rol),
  X = [c * a, b, s * a], Z = [c * b * e - s * d, -a * e, s * b * e + c * d], Y = [-c * b * d - s * e, a * d, -s * b * d + c * e]; if (av < 0) { X = X.map(function (v) { return -v; }); Z = Z.map(function (v) { return -v; }); }
  var g = 180 / Math.PI; return [Math.asin(Math.max(-1, Math.min(1, -Z[1]))) * g, Math.atan2(-Z[0], Z[2]) * g, Math.atan2(X[1], Y[1]) * g]; }

/* ---- le reseau des routes : axes en metres, altitude comprise ----
   voies : [{ P: [[x, z, y]], demi (demi-chaussee, terre-plein compris), tpc (demi terre-plein), lv (largeur d'une voie), nv (voies par sens) }] ; ronds : [{ x, z, y, r (milieu de l'anneau), re (bord) }]
   Une file = une voie parcourue dans un sens. Au bout d'une file : le rond-point (sortie d'en face), la voie rejointe (sans couper l'autre sens si on hesite), ou la fin */
/* 4e nombre d'un point : le rang de la file pour ceder le passage (trafic.js). Pendant le calcul : 0 entree d'anneau, 3 sortie, -1 raccord d'une route qui en rejoint une autre. 5e : numero du rond-point */
function rangs4(P, inverse) { P.forEach(function (p) { var r = p[3]; p[3] = inverse ? r === 0 ? 2 : r === 3 ? 0 : r === -1 ? .6 : r : r === 3 ? 2 : r === -1 ? 0 : r; }); return P; }
function parcours(R, x, z, cap, o) {
  var voies = R.voies, ronds = R.ronds || [], g = o.gauche ? -1 : 1, tg = function (V, i) { var P = V.P, a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  var pres = function (x, z, sauf) { var m = { d: 1e9 }; voies.forEach(function (V, r) { V.P.forEach(function (p, i) { if (sauf && sauf(r, i)) return; var d = Math.hypot(p[0] - x, p[1] - z); if (d < m.d) m = { d: d, r: r, i: i }; }); }); return m; }, D = pres(x, z); if (D.r == null) return null;
  var V = voies[D.r], t = tg(V, D.i), sens = Math.cos(cap) * t[0] + Math.sin(cap) * t[1] >= 0 ? 1 : -1, lat = ((x - V.P[D.i][0]) * -t[1] + (z - V.P[D.i][1]) * t[0]) * sens * g;
  /* rang de la voie, compte depuis le bord : celle ou le vehicule est pose */
  var deb = function (V, j) { if (o.bord) return Math.max(V.tpc + .4, V.demi - .4); /* une voiture le double sans quitter sa voie */ return V.demi - V.tpc < V.lv * .75 ? 0 : V.demi - V.lv * (Math.min(j, V.nv - 1) + .5); }, rang = 0, bd = 1e9; for (var j = 0; j < V.nv; j++) if (Math.abs(deb(V, j) - lat) < bd) { bd = Math.abs(deb(V, j) - lat); rang = j; }
  var file = function (V, i, s) { var t = tg(V, i), d = deb(V, rang) * g * s, p = V.P[i]; return [p[0] - t[1] * d, p[1] + t[0] * d, p[2] || 0, 1, 0]; };
  var bouts = []; voies.forEach(function (V, r) { [0, V.P.length - 1].forEach(function (i) { ronds.forEach(function (c, k) { var d = Math.hypot(V.P[i][0] - c.x, V.P[i][1] - c.z); if (Math.abs(d - c.re) < 1.5) bouts.push({ k: k, r: r, i: i, a: Math.atan2(V.P[i][1] - c.z, V.P[i][0] - c.x) }); }); }); });
  var S = [], long = 0, vus = {}, r = D.r, i = D.i, s = sens, reprise = -1, tour, mets = function (p) { var q = S[S.length - 1]; if (q) { var d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < .04) return; long += d; } S.push(p); };
  var recule = function (d) { while (S.length > 2 && d > 0) { var a = S[S.length - 1], b = S[S.length - 2]; var l = Math.hypot(a[0] - b[0], a[1] - b[1]); d -= l; S.pop(); long -= l; } }, dir = function () { var a = S[S.length - 1], b = S[Math.max(0, S.length - 3)], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [(a[0] - b[0]) / l, (a[1] - b[1]) / l]; };
  /* raccord : de la derniere position a <p>, qu'on quitte dans la direction <v> */
  var raccord = function (p, v, rg) { var a = S[S.length - 1], u = dir(), d = Math.hypot(p[0] - a[0], p[1] - a[1]), h = d * .42, n = Math.max(3, Math.ceil(d / .3)); for (var k = 1; k <= n; k++) { var t = k / n, w = 1 - t, A = w * w * w, B = 3 * w * w * t, C = 3 * w * t * t, E = t * t * t; mets([A * a[0] + B * (a[0] + u[0] * h) + C * (p[0] - v[0] * h) + E * p[0], A * a[1] + B * (a[1] + u[1] * h) + C * (p[1] - v[1] * h) + E * p[1], a[2] + (p[2] - a[2]) * (3 * t * t - 2 * t * t * t), rg, rg === 3 ? nr : 0]); } }, sortie = 1, nr = 0;
  for (tour = 0; tour < 60 && long < (o.max || 4000); tour++) { V = voies[r]; var n = V.P.length, cle = r + '|' + s, av = vus[cle], fin = s > 0 ? n - 1 : 0, stop = null;
    if (av) { /* file deja prise : on la suit jusqu'a 30 m apres l'endroit commun, ou les deux passages se confondent */ var c = s > 0 ? Math.max(i, av.i) : Math.min(i, av.i), m = 0; stop = c; while (stop !== fin && m < 30) { m += Math.hypot(V.P[stop + s][0] - V.P[stop][0], V.P[stop + s][1] - V.P[stop][1]); stop += s; } var res = 0, z = stop; while (z !== fin && res < 9) { z += s; res += .5; } while (res < 9 && stop !== c) { stop -= s; res += .5; m -= .5; } if (m < 8 || av.S[stop] == null) stop = null; /* trop pres du carrefour, dont le raccord differe : on fermera sur la file suivante */ }
    if (!av) vus[cle] = { i: i, S: {} }; var note = vus[cle]; if (S.length && tour) raccord(file(V, i, s), [tg(V, i)[0] * s, tg(V, i)[1] * s], sortie);
    for (; ; i += s) { mets(file(V, i, s)); if (note.S[i] == null) note.S[i] = long; if (i === fin || i === stop) break; }
    if (stop != null && i === stop) { reprise = av.S[stop]; break; }
    /* au bout de la file */ var p = V.P[fin], rd = bouts.filter(function (b) { return b.r === r && b.i === fin; })[0], suite = null;
    if (rd) { var co = ronds[rd.k], b = null, me = 9; bouts.forEach(function (q) { if (q.k !== rd.k) return; var tr = ((rd.a - q.a) * g % PI2 + PI2) % PI2; if (q === rd) tr = PI2; var e = q === rd ? 5 : Math.abs(tr - Math.PI); if (e < me) { me = e; b = q; b.t = tr; } }); var W = voies[b.r], e1 = Math.min(.6, 4.5 / co.r), sd = b.i === 0 ? 1 : -1, na = Math.max(3, Math.ceil((b.t - 2 * e1) * co.r / .4)); recule(2.5);
      if (b.t > 2 * e1 + .05) for (var q = 0; q <= na; q++) { var an = rd.a - g * (e1 + (b.t - 2 * e1) * q / na), pt = [co.x + Math.cos(an) * co.r, co.z + Math.sin(an) * co.r, co.y || 0, 2, rd.k + 1]; if (!q) raccord(pt, [Math.sin(an) * g, -Math.cos(an) * g], 0); else mets(pt); } r = b.r; s = sd; i = b.i; sortie = 3; nr = rd.k + 1; avance(3); continue; }
    var J = pres(p[0], p[1], function (r2, i2) { return r2 === r && Math.abs(i2 - fin) * .5 < 12; }); if (J.d < 1.6) { W = voies[J.r]; var u = dir(), tj = tg(W, J.i), nw = W.P.length, pd = tj[0] * u[0] + tj[1] * u[1], libre = function (s2) { return s2 > 0 ? J.i < nw - 8 : J.i > 7; }, dr = (u[0] * tj[1] - u[1] * tj[0]) * g > 0 ? 1 : -1, sj = Math.abs(pd) > .5 ? (pd > 0 ? 1 : -1) : dr; if (!libre(sj)) sj = -sj; if (libre(sj)) suite = { r: J.r, i: J.i, s: sj, c1: W.demi + 2.5, c2: V.demi + 2.5, droit: Math.abs(pd) > .97 }; }
    if (!suite) break; recule(Math.min(suite.droit ? 3 : suite.c1, long * .4)); r = suite.r; s = suite.s; i = suite.i; sortie = suite.droit ? 1 : -1; avance(suite.droit ? 3 : suite.c2); }
  function avance(d) { var P = voies[r].P; while (d > 0 && i + s > 0 && i + s < P.length - 1) { d -= Math.hypot(P[i + s][0] - P[i][0], P[i + s][1] - P[i][1]); i += s; } }
  return S.length > 3 ? { P: S, reprise: reprise, long: long } : null; }
/* sans boucle, la file entiere : on repart de son debut, le vehicule la prend la ou il est pose */
function enfile(R, x, z, cap, o) { var p = parcours(R, x, z, cap, o); if (!p) return null; rangs4(p.P); if (p.reprise >= 0) return p; var q = parcours(R, x, z, cap + Math.PI, Object.assign({}, o, { gauche: !o.gauche })); if (!q || q.reprise >= 0 || q.P.length < 3) return p; var A = rangs4(q.P.slice(1).reverse(), true); p.P = A.concat(p.P); p.long += q.long; return p; }

/* ==================== la circulation (28/12/2026) : garder ses distances, ceder le passage ====================
   Un pas tous les dixiemes de seconde depuis le depart, jamais en arriere : la meme scene refait les memes images, quel que soit le rythme de l'affichage.
   Un mobile : { T (trajet), L, l (longueur, largeur), s (metres parcourus, tours compris), v, acc }. Son chemin est connu d'avance : on regarde
   - ce qui se trouve dessus (jour) : le vehicule de devant, celui qui traverse, un vehicule gare, un personnage ;
   - ou il croise ou rejoint celui d'un autre (zone) : qui passe d'abord. Rang d'une file : anneau 2, route 1, trace libre 0,5, entree d'anneau ou de route 0. A rang egal, le premier arrive.
   Deux vehicules face a face sur la meme file se traversent : personne ne peut reculer. */
var PAS = .1, FREIN = 2.2, REAC = .9, _l = {};
function lieu(T, s) { var o = _l, P = T.repete ? T.L - T.i0 * T.h : T.L, k = 0; if (s > T.L) { k = Math.ceil((s - T.L) / P - 1e-9); s -= k * P; } var q = Math.max(0, s) / T.h, i = Math.min(T.n - 1, Math.floor(q)); o.i = i; o.f = Math.min(1, q - i); o.k = k; return o; }
/* la caisse a l'abscisse s */
function caisse(m, s, o) { var T = m.T, q = lieu(T, s), i = q.i, f = q.f, a = T.cap[i] + (T.cap[i + 1] - T.cap[i]) * f; o.c = Math.cos(a); o.s = Math.sin(a); o.x = T.rx[i] + (T.rx[i + 1] - T.rx[i]) * f - o.c * T.B; o.z = T.rz[i] + (T.rz[i + 1] - T.rz[i]) * f - o.s * T.B; o.y = T.y[i]; o.L = m.L; o.l = m.l; return o; }
/* a touche b, a elargi de mg de chaque cote */
function touchent(a, b, mg) { var x = b.x - a.x, z = b.z - a.z, c = Math.abs(a.c * b.c + a.s * b.s), s = Math.abs(a.c * b.s - a.s * b.c), aL = a.L / 2, al = Math.max(.05, a.l / 2 + mg), bL = b.L / 2, bl = b.l / 2;
  return Math.abs(x * a.c + z * a.s) <= aL + bL * c + bl * s && Math.abs(z * a.c - x * a.s) <= al + bL * s + bl * c && Math.abs(x * b.c + z * b.s) <= bL + aL * c + al * s && Math.abs(z * b.c - x * b.s) <= bl + aL * s + al * c; }
/* de combien elles s'enfoncent l'une dans l'autre */
function enfonce(a, b) { var x = b.x - a.x, z = b.z - a.z, c = Math.abs(a.c * b.c + a.s * b.s), s = Math.abs(a.c * b.s - a.s * b.c); return Math.max(0, Math.min((a.L + b.L * c + b.l * s) / 2 - Math.abs(x * a.c + z * a.s), (a.l + b.L * s + b.l * c) / 2 - Math.abs(z * a.c - x * a.s), (b.L + a.L * c + a.l * s) / 2 - Math.abs(x * b.c + z * b.s), (b.l + a.L * s + a.l * c) / 2 - Math.abs(z * b.c - x * b.s))); }
/* metres libres devant m avant de toucher o (D au plus, sinon 1e9) */
var _a = {};
function jour(m, o, D, mg) { var R = Math.hypot(m.L, m.l) / 2 + Math.hypot(o.L, o.l) / 2 + Math.max(0, mg), a = m.p, d = 0, d0 = 0, e = Math.hypot(o.x - a.x, o.z - a.z), T = m.T, bout = T.repete || T.arret ? 1e9 : (lieu(T, m.s).k + 1) * T.L - m.s; if (e > R + D && bout > D) return 1e9;
  if (e < R && Math.abs(o.y - a.y) < 2 && touchent(a, o, mg)) { if (o.fixe) return 1e9; var av = (o.x - a.x) * a.c + (o.z - a.z) * a.s; if (o.pers) return av > a.L / 2 - .1 ? 0 : 1e9; /* monte dedans, ou qui passe contre la caisse */ return av > .3 || av > -.3 && o.id < a.id ? 0 : 1e9; }
  /* au bout d'une route ouverte le chemin reprend au debut : on ne saute pas par-dessus */
  while (d < D) { d0 = d; d = Math.min(D, d + Math.max(1, e - R)); if (d0 < bout && d > bout) d = bout + .01; a = caisse(m, m.s + d, _a); e = Math.hypot(o.x - a.x, o.z - a.z); if (e < R && Math.abs(o.y - a.y) < 2 && touchent(a, o, mg)) { for (var k = 0; k < 8; k++) { var h = (d0 + d) / 2; if (touchent(caisse(m, m.s + h, _a), o, mg)) d = h; else d0 = h; } return d0; } } return 1e9; }
/* vitesses permises : derriere un vehicule qui va a w, a g metres ; avant une ligne a d metres */
function suivre(g, w) { var k = FREIN * REAC; return Math.max(0, Math.sqrt(k * k + w * w + 2 * FREIN * Math.max(0, g - 1.8)) - k); }
function ligne(d) { return d <= 0 ? 0 : Math.sqrt(2 * 2 * d); }
/* freinage qu'il faut pour ne pas toucher, a d metres, ce qui avance a w */
function urgence(m, d, w) { var v = m.v - w; if (v > 0) m.u = Math.max(m.u, v * v / (2 * Math.max(.2, d - .3))); }
/* secondes pour avancer de d metres : l'horaire du trajet, plus le temps de reprendre sa vitesse */
function temps(m, d) { if (d <= 0) return 0; var T = m.T, q = lieu(T, m.s), a = T.T[q.i] + (T.T[q.i + 1] - T.T[q.i]) * q.f - q.k * (T.repete ? T.t0 - T.D : -T.D), v = Math.max(.5, T.v[q.i]); q = lieu(T, m.s + d); a = T.T[q.i] + (T.T[q.i + 1] - T.T[q.i]) * q.f - q.k * (T.repete ? T.t0 - T.D : -T.D) - a; if (m.v < v) { var e = (v - m.v) * (v - m.v) / (2 * m.acc); a = d > (v * v - m.v * m.v) / (2 * m.acc) ? a + e / v : Math.max(a, (Math.sqrt(m.v * m.v + 2 * m.acc * d) - m.v) / m.acc); } return a; }
/* les places a venir de la caisse : 0 = maintenant, puis une par metre (abscisses rondes : une ligne d'arret ne bouge pas quand on s'en approche). r, k : rang et rond-point sous le pare-chocs avant */
function devant(m) { var H = Math.min(240, m.L / 2 + Math.max(34, m.v * 7 + 8)), p = H > 150 ? 3 : H > 75 ? 2 : 1, S = m.S || (m.S = { b: [] }), T = m.T, C = T.C, n = 0, fin = Math.min(m.s + H, m.bout); S.p = p; S.x0 = S.z0 = 1e9; S.x1 = S.z1 = -1e9; S.d = (Math.hypot(m.L + .6, m.l + .16)) / 2;
  for (var s = m.s, k = Math.floor(m.s / p + .02) + 1; ; s = k++ * p) { if (n && s > fin) break; var o = caisse(m, s, S.b[n] || (S.b[n] = {})), q = lieu(T, Math.min(s + m.L / 2, m.bout)), P = C[q.i % C.length]; o.a = s; o.L += .6; if (m.l > .9) o.l += .16; o.r = P.length > 3 ? P[3] : .5; o.k = P.length > 4 && P[3] > 1.97 ? Math.round(P[4]) : 0;
    if (o.x < S.x0) S.x0 = o.x; if (o.x > S.x1) S.x1 = o.x; if (o.z < S.z0) S.z0 = o.z; if (o.z > S.z1) S.z1 = o.z; n++; } S.n = n; return S; }
/* les places ou A et B se toucheraient, la rencontre la plus proche : { i, j (premieres places en cause), I, J (dernieres), ia (premiere place de A qui touche B la ou il est), jb, suit (meme sens), face } */
function zone(A, B) { var P = A.S, Q = B.S, R = P.d + Q.d, U = P.b, V = Q.b, i, j, m = 1e9, a, b; if (P.x0 > Q.x1 + R || Q.x0 > P.x1 + R || P.z0 > Q.z1 + R || Q.z0 > P.z1 + R) return null;
  var co = function (i, j) { if (i < 0 || j < 0 || i >= P.n || j >= Q.n) return false; var u = U[i], v = V[j], x = u.x - v.x, z = u.z - v.z; return x < R && x > -R && z < R && z > -R && x * x + z * z < R * R && Math.abs(u.y - v.y) < 2 && touchent(u, v, 0); };
  for (i = 0; i < P.n && i * P.p < m; i++) { var u = U[i]; if (u.x < Q.x0 - R || u.x > Q.x1 + R || u.z < Q.z0 - R || u.z > Q.z1 + R) continue; for (j = 0; j < Q.n && i * P.p + j * Q.p < m; j++) if (co(i, j)) { m = i * P.p + j * Q.p; a = i; b = j; } } if (m === 1e9) return null;
  var A1 = a, B1 = b, mi = Math.ceil((A.L + 14) / P.p), mj = Math.ceil((B.L + 14) / Q.p), bouge = true, lig = function (i) { for (var j = b - 1; j <= B1 + 1; j++) if (co(i, j)) return true; return false; }, col = function (j) { for (var i = a - 1; i <= A1 + 1; i++) if (co(i, j)) return true; return false; };
  while (bouge) { bouge = false; if (lig(a - 1)) { a--; bouge = true; } if (col(b - 1)) { b--; bouge = true; } if (A1 - a < mi && lig(A1 + 1)) { A1++; bouge = true; } if (B1 - b < mj && col(B1 + 1)) { B1++; bouge = true; } }
  var Z = { i: a, j: b, I: A1, J: B1, ia: -1, jb: -1, suit: false, face: false, ra: 9, rb: 9, x: U[a].x, z: U[a].z };
  /* jusqu'a une longueur apres la rencontre : on ne s'y engage pas si l'on ne peut pas en ressortir */ mi = Math.min(P.n - 1, A1 + Math.ceil((A.L + 2) / P.p)); mj = Math.min(Q.n - 1, B1 + Math.ceil((B.L + 2) / Q.p)); for (i = a; i <= mi && Z.ia < 0; i++) if (co(i, 0)) Z.ia = i; for (j = b; j <= mj && Z.jb < 0; j++) if (co(0, j)) Z.jb = j;
  /* suit : meme sens quelque part. face : nez a nez dans la meme file sur plus de 4 m */ var nf = 0;
  for (i = a; i <= A1; i++) { var fi = false; for (j = b; j <= B1; j++) { var c = U[i].c * V[j].c + U[i].s * V[j].s; if (c > -.9 && (c < .8 || Z.suit) || c < 0 && fi) continue; if (!co(i, j)) continue; if (c > 0) Z.suit = true; else if (c < -.985 || Math.abs((U[i].x - V[j].x) * V[j].s - (U[i].z - V[j].z) * V[j].c) < (A.l + B.l) / 2 - .7) fi = true; } if (fi) nf += P.p; } Z.face = nf > 4;
  for (i = 0; i <= a; i++) Z.ra = Math.min(Z.ra, U[i].r); for (j = 0; j <= b; j++) Z.rb = Math.min(Z.rb, V[j].r); return Z; }
/* qui passe d'abord ; l'autre recoit sa vitesse permise. ordre[id] = -1 : rien a voir (face a face, ou arrete avant) */
function priorite(C, A, B) { var cle = A.id + '|' + B.id, Z = zone(A, B), M = C.mem; if (!Z) { delete M[cle]; return; } if (Z.face || M[cle] && M[cle].face) { /* jusqu'a ce qu'ils se soient croises */ A.ordre[B.id] = B.ordre[A.id] = -1; if (C.face) C.face[cle] = C.n; M[cle] = { x: 1e9, z: 0, face: true }; return; }
  var ma = Z.ia >= 0, mb = Z.jb >= 0; if (ma && mb) { delete M[cle]; return; }
  var U = A.S.b, V = B.S.b, mm = M[cle] || (M[cle] = { x: Z.x, z: Z.z }), pr = Math.hypot(mm.x - Z.x, mm.z - Z.z) < 6 ? mm.pr : 0; mm.x = Z.x; mm.z = Z.z;
  /* metres jusqu'a la derniere place sans risque */ var da = Z.i ? U[Z.i - 1].a - A.s : 0, db = Z.j ? V[Z.j - 1].a - B.s : 0, pres = function (X, d) { return d < X.v * X.v / 4 + 4; },
    passe = function (X, Y, dx, fx, dy) { return Z.suit ? temps(X, dx + X.L + 2) + 1.4 + Math.max(0, Y.v - X.v) * .25 < temps(Y, dy) : temps(X, fx) + 1 < temps(Y, dy); }, fa = U[Z.I].a + A.S.p - A.s, fb = V[Z.J].a + B.S.p - B.s;
  if (mb) pr = A.id; else if (ma) pr = B.id; else { if (A.ret !== B.ret) pr = A.ret ? B.id : A.id;
    else if (Z.ra < Z.rb - .25) { if (pr !== A.id || !pres(A, da) && A.imm < 9) pr = passe(A, B, da, fa, db) ? A.id : B.id; } else if (Z.rb < Z.ra - .25) { if (pr !== B.id || !pres(B, db) && B.imm < 9) pr = passe(B, A, db, fb, da) ? B.id : A.id; }
    /* a rang egal, le premier arrive ; on ne se decide pour de bon qu'a l'approche */ else if (pr !== A.id && pr !== B.id || !pres(A, da) && !pres(B, db)) { var ta = temps(A, da) - (pr === A.id ? .5 : 0), tb = temps(B, db) - (pr === B.id ? .5 : 0); pr = ta <= tb ? A.id : B.id; }
    /* le prioritaire est lui-meme arrete par un troisieme : on passe */ if (pr === A.id && A.imm > .7 && A.wq < .5 && A.blq !== B.id && !B.ret) pr = B.id; else if (pr === B.id && B.imm > .7 && B.wq < .5 && B.blq !== A.id && !A.ret) pr = A.id;
    /* courtoisie : il attend depuis dix secondes, celui qui peut s'arreter sans peine le laisse entrer */ else if (pr === A.id && B.imm > 10 && !B.ret && da > A.v * A.v / 4 + 1) pr = B.id; else if (pr === B.id && A.imm > 10 && !A.ret && db > B.v * B.v / 4 + 1) pr = A.id;
    /* trop tard pour freiner : l'autre attend, s'il peut */ var A2 = A.v > 1.5 && da + .3 < A.v * A.v / 9, B2 = B.v > 1.5 && db + .3 < B.v * B.v / 9; if (pr === B.id && A2 && !B2) pr = A.id; else if (pr === A.id && B2 && !A2) pr = B.id; }
  mm.pr = pr; var X = pr === A.id ? B : A, Y = pr === A.id ? A : B, d = pr === A.id ? db : da, k = pr === A.id ? Z.jb : Z.ia, n = pr === A.id ? Z.j : Z.i; if (pr === A.id ? mb : ma) { /* deja devant : le radar le suit, sauf s'il va encore revenir vers nous */ if (n >= k - 1) return; }
  else X.ordre[Y.id] = -1; if (X.libre && X.avec[Y.id]) return; urgence(X, d + .6, 0); var w = ligne(d - .8); if (w < X.w) { X.w = w; X.bloq = Y; X.pq = (pr === A.id ? mb : ma) ? 1 : 0; } }
/* un rond-point ne se remplit pas au point de se bloquer : au-dela de 60 % de l'anneau, on attend a l'entree */
function anneaux(C) { var occ = {}, veut = []; if (!C.ronds) return; C.M.forEach(function (m) { var S = m.S, i, k = 0, R, d, f; for (i = 0; i < S.n && !(k = S.b[i].k); i++); if (!k) { /* l'arriere y est encore */ var q = lieu(m.T, Math.max(0, m.s - m.L / 2)), P = m.T.C[Math.min(m.T.C.length - 1, q.i)]; if (P.length > 4 && P[3] > 1.97) { k = Math.round(P[4]); occ[k] = (occ[k] || 0) + m.L + 2; } return; } R = C.ronds[k - 1]; if (!R) return;
    /* la ligne : le nez au bord exterieur de l'anneau */ f = function (b) { return Math.hypot(b.x + b.c * m.L / 2 - R.x, b.z + b.s * m.L / 2 - R.z) < R.re + 1; }; while (i > 0 && f(S.b[i])) i--; if (!i && f(S.b[0])) occ[k] = (occ[k] || 0) + m.L + 2; else veut.push([S.b[i].a - m.s, m, k, R]); });
  veut.sort(function (a, b) { return a[0] - b[0] || a[1].id - b[1].id; }).forEach(function (e) { var m = e[1], k = e[2], o = occ[k] || 0; if (!o || o + m.L + 2 < e[3].r * PI2 * .6) { if (e[0] < m.v * m.v / 4 + 4) occ[k] = o + m.L + 2; } else if (e[0] > m.v * m.v / 9 - .5) { m.ret = 1; var w = ligne(e[0]); if (w < m.w) { m.w = w; m.bloq = null; } } else occ[k] = o + m.L + 2; }); }
/* un pas. fixes : vehicules gares [{ x, z, y, c, s, L, l, fixe: 1 }] ; pietons(t) : [{ x, z, y }] ou null */
var _p = {};
function pasTrafic(C, fixes, pietons) { var M = C.M, n = M.length, i, j, m, o, t = C.n * PAS;
  M.forEach(function (m) { m.p = caisse(m, m.s, m.p || { id: m.id }); m.s0 = m.s; m.v0 = m.v; m.wq = m.w; m.w = 1e9; m.blq = m.bloq ? m.bloq.id : 0; m.bloq = null; m.ordre = {}; m.ret = 0; m.u = 0; m.D = m.v * m.v / 3 + m.v * 1.2 + 5; });
  if (n > 1) { M.forEach(devant); anneaux(C); for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) priorite(C, M[i], M[j]); }
  var G = [0, .6, 1.2, 1.8, 2.4, 3].map(function (q) { return pietons ? pietons(t + q) || [] : []; });
  for (i = 0; i < n; i++) { m = M[i]; if (m.attend > 0) continue; for (j = 0; j < n; j++) if (j !== i) { o = M[j]; if (m.ordre[o.id] < 0 || m.libre > 1 && m.avec[o.id]) continue; var g = jour(m, o.p, m.D, o.l > .9 ? .12 : .03); if (g < 1e9) { /* sa vitesse compte s'il va dans mon sens a l'endroit ou je le toucherais */ var q0 = caisse(m, m.s + g, _a), k = o.p.c * q0.c + o.p.s * q0.s; if (k < -.985) continue; if (!m.T.repete && !m.T.arret && Math.abs(g - (lieu(m.T, m.s).k + 1) * m.T.L + m.s) < .3) k = 0; /* il est la ou mon chemin recommence */ var gl = g, vo = k > .4 ? o.v * k : 0; urgence(m, g, vo); /* il traverse ou s'insere : on s'arrete juste avant ; il est dans la file : on le suit a distance */ g = Math.max(suivre(g, vo), k < .9 ? ligne(g - .6) : 0); if (k < .9 && gl < 1.5) g = ligne(gl - .6); else if (gl < 1) g = Math.min(g, ligne(gl)); if (g < m.w) { m.w = g; m.bloq = o; m.pq = 1; } } }
    for (j = 0; j < fixes.length; j++) { g = jour(m, fixes[j], m.D, -.12); if (g < 1e9) { urgence(m, g, 0); g = suivre(g, 0); if (g < m.w) { m.w = g; m.bloq = null; } } }
    /* un personnage : la ou il sera quand le vehicule y passerait */ G.forEach(function (L, e) { L.forEach(function (q) { _p.x = q.x; _p.z = q.z; _p.y = q.y; _p.c = 1; _p.s = 0; _p.L = _p.l = .5; _p.pers = 1; var g = jour(m, _p, m.D, .35), d = e * .6; if (g < 1e9 && (!e || g < m.v * (d + 1.2) + 1 && (g + m.L) > m.v * (d - .6))) { urgence(m, g, 0); g = suivre(g, 0); if (g < m.w) { m.w = g; m.bloq = null; } } }); }); }
  for (i = 0; i < n; i++) { m = M[i]; var T = m.T;
    if (m.attend > 0) { m.attend -= PAS; if (m.attend <= 0 && m.auBout) { if (m.fin) { m.attend = 1e9; continue; } /* repart du debut, si la place est libre */ var a = caisse(m, .02, {}); a.L += 3; if (M.some(function (o) { return o !== m && touchent(a, o.p, .2); }) || fixes.some(function (o) { return touchent(a, o, 0); })) { m.attend = .5; continue; } m.auBout = false; m.s = m.s0 = m.bout + .02; m.bout += T.L; m.attend = .5; m.tele = true; } continue; }
    var q = lieu(T, Math.min(m.bout, m.s + .05 + m.v * PAS)), V = T.v[q.i] + (T.v[q.i + 1] - T.v[q.i]) * q.f; V = Math.max(.25, V); var w = Math.min(m.w, V), v = Math.max(m.v - Math.min(7, Math.max(3, m.u * 1.15)) * PAS, Math.min(m.v + m.acc * PAS, w)); if (v < .02 && w < .02) v = 0;
    m.v = v; m.s += (m.v0 + v) / 2 * PAS; if (m.s > m.bout - .04) { m.s = m.bout; m.v = 0; m.attend = 2; m.auBout = true; }
    m.imm = v < .05 && w < .1 ? (m.imm || 0) + PAS : v > .3 ? 0 : m.imm || 0; if (m.libre && m.s > m.sl + m.L + 6) m.libre = 0; }
  /* personne n'avance parce que chacun attend l'autre : l'un d'eux passe */
  for (i = 0; i < n; i++) { m = M[i]; if (!(m.imm > 1.6)) continue; var ch = [], x = m; while (x && x.imm > 1.5 && ch.indexOf(x) < 0) { ch.push(x); x = x.bloq; } j = ch.indexOf(x); var e = ch[ch.length - 1], e2 = ch[ch.length - 2]; if (!x && e2 && e.ret && e2.pq && e.p.c * e2.p.c + e.p.s * e2.p.s < .7) ch = [e2, e]; /* un long vehicule qui sort de l'anneau frole celui qui attend d'entrer */ else if (!x || j < 0) continue; else ch = ch.slice(j); if (ch.some(function (c) { return c.libre && c.imm < 1.6; })) continue; /* celui qui froissera le moins les autres */ ch.forEach(function (c) { c.gene = 0; for (var d = .5; d < c.L + 6; d += .5) { var a = caisse(c, Math.min(c.bout, c.s + d), _a); ch.forEach(function (o) { if (o !== c) c.gene = Math.max(c.gene, enfonce(a, o.p) - (d < 1 ? .3 : 0)); }); } if (c.ret) c.gene += .2; c.gene += (c.libre || 0) * .5; });
    x = ch.reduce(function (a, b) { var p = a.gene - b.gene; return p > .05 || p > -.05 && b.id < a.id ? b : a; }); x.libre = x.pq ? 2 : Math.min(2, (x.libre || 0) + 1); x.sl = x.s; x.imm = .1; x.avec = {}; ch.forEach(function (c) { x.avec[c.id] = 1; }); C.nl = (C.nl || 0) + 1; }
  C.n++; }
/* un mobile de plus : a l'abscisse s, a la vitesse v */
function mobile(id, T, L, l, acc, s, v) { return { id: id, T: T, L: L, l: l, acc: acc, s: s, v: v, s0: s, v0: v, attend: v ? 0 : T.arret ? .5 : .01, bout: T.arret ? T.L : 1e12, imm: 0, libre: 0 }; }
/* abscisse et vitesse a l'instant t, entre les deux derniers pas */
function entre(C, m, t, o) { var u = Math.max(0, Math.min(1, t / PAS - C.n + 1)); if (m.tele) { if (u >= 1) m.tele = false; o.s = m.s; o.v = 0; return o; } var a = m.v0 * PAS, b = m.v * PAS, d = m.s - m.s0, u2 = u * u, u3 = u2 * u; o.s = m.s0 + (u3 - 2 * u2 + u) * a + (3 * u2 - 2 * u3) * d + (u3 - u2) * b; o.v = m.v0 + (m.v - m.v0) * u; return o; }
/* les modeles sans roues dans la TABLE dont l'avant est vers -x */
var HYDRA = { 'vhavi-12': [5, 90, 200], 'vhavi-13': [2, 60, 120], 'vhavi-14': [3.5, 70, 150] }; /* demi-appui (m), rayon de virage (m), vitesse (km/h) */
var ENVERS = { 'vhavi-07': 1, 'vhavi-09': 1, 'vhhel-05': 1, 'vhhel-06': 1 };

/* ==================== quel vehicule, quel trajet ==================== */
var E = new WeakMap(), P = {}, uid = 0, brut = false, vivants = new Set(), J = A._J;
function enScene() { try { return MODE === 'scene' && !!SCENE && !!SCENE.instances; } catch (e) { return false; } }
function engage() { return J.on || J.t > 0; }
function estVehicule(i) { return !!(i && !i.group && i.mode === 'vehicule' && i.params); }
function genre(i) { if (!estVehicule(i)) return ''; var a = i.anim; return !a ? '' : a.roule === 'route' ? 'route' : a.roule === 'trace' && a.trace && a.trace.length > 1 ? 'trace' : ''; }
function type(i) { return LIBRE[i.params.type] ? i.params.type : 'voiture'; }
/* un kitesurf vire plus court et va plus vite qu'un chalutier */
function libre(i) { return i.params.modele === 'vhbat-07' ? [7, 28] : i.params.modele === 'vhbat-08' ? [22, 22] : i.params.modele === 'vhavi-11' ? [55, 60] : HYDRA[i.params.modele] ? HYDRA[i.params.modele].slice(1) : LIBRE[type(i)]; }
/* meme regle que vhMesh() */
function modele(i) { var id = i.params.modele, t = type(i), L = VH_TYPES[t] || VH_TYPES.voiture; for (var k = 0; k < L.length; k++) if (L[k].id === id) return id; return !id || !VH_ID_OK.test(id) || vhAilleurs(id, t) ? L[0].id : id; }
function gabarit(i) { var id = modele(i), t = TABLE[id], d; if (t) return t; if (id === 'vhavi-11') return { av: 1, a: 2.45, b: -.25, v: 0, g: [] }; /* avion a banderole : il se penche dans les virages */ if (HYDRA[id]) return { av: 1, a: HYDRA[id][0], b: -HYDRA[id][0], v: 0, g: [] }; /* hydravions : de meme */ d = VH_CACHE[id] && VH_CACHE[id].dims || [10, 3, 3]; return { av: ENVERS[id] ? -1 : 1, a: (ENVERS[id] ? -1 : 1) * d[0] * .3, b: (ENVERS[id] ? 1 : -1) * d[0] * .3, v: Math.max(.5, d[2] * .15), g: [] }; }
function aRoues(id) { var c = VH_CACHE[id], t = TABLE[id]; return !!(c && c.ready && t && c.faces.length === t.nf); }
/* rang de chaque face : 0 la caisse, 2k + 1 la roue k, 2k + 2 ce qui braque avec elle sans tourner */
function rangs(id) { if (P[id]) return P[id]; var t = TABLE[id], z = new Uint8Array(t.nf); t.g.forEach(function (g, k) { [g.f, g.s].forEach(function (f, j) { var p = 0; if (f) f.split(' ').forEach(function (r) { var q = r.split('.'), a = p + parseInt(q[0], 36); p = a + parseInt(q[1], 36); z.fill(2 * k + 1 + j, a, p); }); }); }); return P[id] = z; }
function fiche(it) { var H = E.get(it); if (!H) E.set(it, H = { u: ++uid, t0: 0, lots: [] }); return H; }
/* un bateau reste sur l'eau, ce qui vole ou se trouve sur un autre objet garde sa hauteur */
function pied(x, z, y) { return BPO_mobile.pied(x, z, y); }
function horsSol(it) { if (!estVehicule(it)) return false; if (type(it) === 'bateau') return true; var y = (it.y || 0) / 100; try { return y - pied((it.x || 0) / 100, (it.z || 0) / 100, y) > .6; } catch (e) { return true; } }

/* un appareil dont le trace porte des hauteurs : trace[k][2], en cm au-dessus de it.y. Sans elles, il vole a plat ou suit le sol, comme avant */
function kite(it) { return !!(window.BPO_kitesurf && BPO_kitesurf.est(it)); }   /* il saute : meme regle, hauteur nulle sur l'eau */
function vole(it) { var a = it && it.anim; return estVehicule(it) && (/^(avion|helico)$/.test(type(it)) || kite(it)) && genre(it) === 'trace' && a.trace.some(function (p) { return p.length > 2; }); }

/* ---- les routes de la scene. L'axe est celui que l'application dessine : on lui prete les parametres de l'objet le temps du calcul ---- */
var res = { k: null, R: null };
function axes(it, R) { var sv = {}, k, cp = CUR_POLY, pt = POLY_TARGET, N = [], M = scnModel(it), w = function (p, y) { return [M[0] * p[0] + M[4] * y + M[8] * p[1] + M[12], M[2] * p[0] + M[6] * y + M[10] * p[1] + M[14], M[1] * p[0] + M[5] * y + M[9] * p[1] + M[13]]; };
  for (k in PROUTE) sv[k] = PROUTE[k];
  try { var q = JSON.parse(JSON.stringify(it.params || {})); for (k in q) PROUTE[k] = q[k]; PROUTE.ouv = q.ouv || 'route'; PROUTE.branches = q.branches || []; PROUTE.ronds = q.ronds || []; PROUTE._act = '~';
    var met = function (cl, p) { if (!cl || cl.n < 4) return; R.dv = Math.max(R.dv, Math.min(.3, (p.camber || 0) * p.lanes * p.laneW / 20000)); var t = p.tpc ? p.tpcW / 200 : 0, lv = p.laneW / 100; N.push(cl); R.voies.push({ P: cl.pts.map(function (c, i) { return w(c, cl.baseY[i]); }), tpc: t, demi: t + p.lanes * lv / 2, lv: lv, nv: Math.max(1, Math.floor(p.lanes / 2)) }); };
    met(routeCenterline(), PROUTE); PROUTE.branches.forEach(function (b, i) { met(routeClBranche(b, i, N), routeParamsFor(b)); });
    PROUTE.ronds.forEach(function (c) { var re = Math.max(3, (c.r || 1200) / 100), l = Math.max(3, PROUTE.lanes * PROUTE.laneW / 100), p = w([(c.x || 0) / 100, (c.z || 0) / 100], (c.y || 0) / 100); R.ronds.push({ x: p[0], z: p[1], y: p[2], re: re, r: Math.max(re - l / 2, re * .55) }); });
  } finally { for (k in PROUTE) if (!(k in sv)) delete PROUTE[k]; for (k in sv) PROUTE[k] = sv[k]; CUR_POLY = cp; POLY_TARGET = pt; } }
function routes() { return enScene() ? SCENE.instances.filter(function (i) { return i && !i.group && i.mode === 'route' && !(i.params && i.params.ouv === 'ponton'); /* on ne roule pas sur un ponton */ }) : []; }
function reseau() { var k = A.cleSol(); if (res.k === k && res.R) return res.R; var R = { voies: [], ronds: [], dv: .02 }; routes().forEach(function (i) { try { axes(i, R); } catch (e) { console.warn('[vehicules] route', e); } }); res = { k: k, R: R }; return R; }

/* ---- le trajet, refait quand le trace, la vitesse, la place du vehicule ou le sol change ---- */
function prepare(it, H) {
  var a = it.anim, g = genre(it), ks = A.cleSol(), id = modele(it), k = [g, id, it.x, it.y, it.z, g === 'route' ? it.rotY : '', a.boucle ? 1 : 0, a.plat ? 1 : 0, a.gauche ? 1 : 0, a.fin ? 1 : 0, a.v || 0, VH_CACHE[id] && VH_CACHE[id].ready ? 1 : 0, g === 'trace' ? JSON.stringify(a.trace) : ''].join();
  if (H.k === k && H.ks === ks) return H.T; H.k = k; H.ks = ks; H.T = null; H.tr = null; H.der = null;
  var X = (it.x || 0) / 100, Z = (it.z || 0) / 100, Y = (it.y || 0) / 100, t = type(it), G = gabarit(it), o = { av: G.av, a: G.a, b: G.b, v: G.v, y0: Y, vit: a.v || libre(it)[1] / 3.6, penche: !G.v, roues: G.g }, C = null;
  if (t === 'camion' || t === 'bus') o.lat = 1.5; if (g === 'route') { var R = reseau(); if (!R.voies.length) return null; var p = enfile(R, X, Z, (it.rotY || 0) * RAD + (G.av < 0 ? Math.PI : 0), { gauche: !!a.gauche, bord: t === 'velo' }); if (!p) return null; C = lisse(p.P, false, 6, true); o.reprise = p.reprise; o.large = Math.abs(G.a - G.b) > 4; /* la chaussee commande : hors d'elle (trou a la jonction d'un anneau, trottoir, accotement sous une roue qui coupe) la hauteur est celle de son bord */
    o.haut = a.plat ? function (x, z, y) { return y; } : function (x, z, y) { var p = pied(x, z, y + .05); return p > y + .05 || p < y - R.dv - .04 ? y - R.dv : p; }; }
  else { C = lisse(a.trace.map(function (q) { return [X + q[0] / 100, Z + q[1] / 100]; }), !!a.boucle, libre(it)[0]); if (vole(it)) { C = altitudes(a.trace.map(function (q) { return [X + q[0] / 100, Z + q[1] / 100]; }), a.trace.map(function (q) { return Y + (q[2] || 0) / 100; }), !!a.boucle, libre(it)[0]); o.vole = t === 'avion' ? .35 : t === 'bateau' ? .28 : 0; } o.arret = !(C && C.ferme); o.haut = o.vole != null || a.plat || horsSol(it) ? null : pied; if (id === 'vhavi-11' || HYDRA[id]) { o.lat = 4.5; o.doux = 9; o.penche = !o.haut; } }
  if (!C) return null; o.C = C; var T = trajet(o); C = T.C; T.G = G; T.haut = o.haut; T.suit = !!o.haut; T.vole = o.vole != null; T.arret = o.arret;
  /* depart la ou le vehicule est pose */
  H.u0 = 0; H.i0 = 0; if (!o.arret) { var m = 1e9, i0 = 0; for (var i = 0; i < T.n; i++) { var d = Math.hypot(C[i][0] - X, C[i][1] - Z); if (d < m) { m = d; i0 = i; } } H.u0 = T.T[i0]; H.i0 = i0; } H.T = T; return T; }
function etat(it) { if (brut || !engage() || !genre(it) || !enScene() || SCENE.instances.indexOf(it) < 0) return null; var H = fiche(it); if (H.fige) return H; if (H.mort) return null;
  if (H.vu !== J.n || !H.T) { H.vu = J.n; try { prepare(it, H); } catch (e) { H.mort = true; console.warn('[vehicules]', e); return null; } } return H.T ? H : null; }
/* ---- la circulation (trafic.js) : tous les vehicules au sol avancent ensemble, par dixiemes de seconde comptes depuis le depart. Un bateau ou un appareil en vol suit son horaire, seul ---- */
var CIR = null;
function auSol(it) { return !/^(bateau|avion|helico)$/.test(type(it)); }
function elan(t, L) { return t === 'velo' ? 1.1 : t === 'moto' ? 2.2 : t === 'bus' ? 1.1 : t === 'camion' ? L > 13 ? .9 : 1.2 : 1.7; }
/* le mobile de ce vehicule. Trajet refait sans nouveau depart (curseur de vitesse, sol qui change, paquet arrive) : il continue de la ou il est */
function mobil(it, H) { var m = H.m, T = H.T, s = H.i0 * T.h, v = 0; if (m && m.T === T) return m;
  if (!m) { m = CIR.par[H.k]; if (m) { H.m = m; m.T = T; H.t0 = -9; return m; } } /* annuler / refaire a recopie les objets : meme trajet, meme mobile */
  if (m) { var a = caisse(m, m.s, {}), b = { }, n = mobile(0, T, m.L, m.l, 1, 0, 0), e = 9; for (var i = 0; i < T.n; i += 2) { caisse(n, i * T.h, b); var d = (b.x - a.x) * (b.x - a.x) + (b.z - a.z) * (b.z - a.z) + 4 * (1 - b.c * a.c - b.s * a.s); if (d < e) { e = d; s = i * T.h; v = m.v; } } if (e >= 9) H.t0 = J.t; } else if (CIR.n && !H.t0) H.t0 = J.t;
  var c = VH_CACHE[modele(it)], D = c && c.dims || [4.5, 1.5, 1.8], id = m ? m.id : ++CIR.id; /* largeur sans les retroviseurs */ m = mobile(id, T, D[0], Math.min(D[2], T.G.v ? 2 * T.G.v + .35 : .7), elan(type(it), D[0]), s, v); m.fin = !!it.anim.fin; return H.m = m; }
/* les personnages a l'instant t : un marcheur est la ou sa marche le mene, les autres ou ils sont poses */
function pietons(t) { return CIR.gens.map(function (it) { var H = A._E && A._E.get(it), c = H && H.genre === 'marche' && H.p && H.p.ch; if (!c) return { x: (it.x || 0) / 100, z: (it.z || 0) / 100, y: (it.y || 0) / 100 }; var u = (H.dec + t - H.t0) % c.duree, a = 0, b = c.n; if (u < 0) u += c.duree; while (b - a > 1) { var m = a + b >> 1; if (c.T[m] <= u) a = m; else b = m; } var f = (u - c.T[a]) / (c.T[a + 1] - c.T[a] || 1), P = c.C[a], Q = c.C[a + 1] || P; return { x: P[0] + (Q[0] - P[0]) * f, z: P[1] + (Q[1] - P[1]) * f, y: (H.y || 0) / 100 }; }); }
function circule() { if (!CIR) CIR = { n: 0, id: 0, M: [], mem: {}, par: {}, vu: -1 }; if (CIR.vu === J.n) return; CIR.vu = J.n; var M = [], F = [], par = {}, routier = false; CIR.gens = [];
  SCENE.instances.forEach(function (it) { if (!it || it.group) return; if (it.mode === 'humain' || it.mode === 'animalvif') { CIR.gens.push(it); return; } if (!estVehicule(it) || !auSol(it)) return; var H = genre(it) ? etat(it) : null, m;
    if (H) { m = mobil(it, H); if (M.indexOf(m) < 0) M.push(m); par[H.k] = m; if (genre(it) === 'route') routier = true; return; }
    /* gare */ var c = VH_CACHE[modele(it)], D = c && c.dims, W = scnModel(it); if (D) F.push({ x: W[12], z: W[14], y: W[13], c: W[0], s: W[2], L: D[0], l: D[2], fixe: 1 }); });
  CIR.M = M; CIR.par = par; CIR.ronds = routier ? reseau().ronds : null; if (J.t / PAS - CIR.n > 9000) CIR.n = Math.floor(J.t / PAS) - 9000; while (CIR.n * PAS < J.t) pasTrafic(CIR, F, CIR.gens.length ? pietons : null); }
/* hauteur du trajet, en metres dans la scene, d secondes avant maintenant (embruns du kitesurf) ; null : rien ne varie */
function passe(it, d) { var H = etat(it), T = H && H.T, t, u; if (!T || !T.vole || auSol(it)) return null; t = Math.max(0, J.t - H.t0 - d); return lit(T, instant(it, H, T, t)).y; }
function instant(it, H, T, t) { var u; if (T.arret) { u = it.anim.fin ? t - .5 : t % (T.D + 2.5) - .5; return Math.max(0, Math.min(T.D, u)); } u = H.u0 + (t < 2.5 ? t * t / 5 : t - 1.25); if (!T.repete) u %= T.D; return u; }
/* la place du moment, en metres et en degres */
function pose(it) { var H = etat(it); if (!H) return null; if (H.fige || H.der === J.t && H.p) return H.p; H.der = J.t; var T = H.T, t = Math.max(0, J.t - H.t0), u, q;
  if (auSol(it)) { if (!CIR || CIR.vu !== J.n || !H.m) { if (CIR) CIR.vu = -1; circule(); t = Math.max(0, J.t - H.t0); } u = entre(CIR, H.m, J.t, {}); var l = lieu(T, u.s), pv = T.v[l.i]; q = litS(T, l.i, l.f, l.k, {}); q.v = u.v; if (!T.G.v && pv > .1) q.rol *= Math.min(1, u.v * u.v / pv / pv); /* un deux-roues ne penche qu'a proportion de sa vitesse */ }
  else q = lit(T, instant(it, H, T, t));
  var e = euler(q.cap, q.pit, q.rol, T.G.av), f = Math.min(1, t / .8); q.rx = e[0]; q.ry = e[1]; q.rz = e[2];
  if (f < 1) { f = f * f * (3 - 2 * f); var X = (it.x || 0) / 100, Y = (it.y || 0) / 100, Z = (it.z || 0) / 100, r = it.rotY || 0; q.x = X + (q.x - X) * f; q.y = Y + (q.y - Y) * f; q.z = Z + (q.z - Z) * f; q.ry = r + (((q.ry - r) % 360 + 540) % 360 - 180) * f; q.rx = (it.rotX || 0) + (q.rx - (it.rotX || 0)) * f; q.rz = (it.rotZ || 0) + (q.rz - (it.rotZ || 0)) * f; q.bra *= f; }
  if (window.BPO_kitesurf && BPO_kitesurf.est(it)) BPO_kitesurf.allure(q, t);
  if (window.BPO_surf && BPO_surf.est(it)) BPO_surf.allure(q, t, it);
  return H.p = q; }
function posee(q) { return { x: q.x * 100, y: q.y * 100, z: q.z * 100, rotX: q.rx, rotY: q.ry, rotZ: q.rz }; }

/* ==================== les roues ==================== */
function tourne(it) { var H = etat(it); if (!H || !aRoues(modele(it))) return null; H.id = modele(it); return H; }
/* matrices des groupes : [9 termes en lignes, translation], deux par roue (elle tourne et braque ; l'etrier braque). En miroir, z change de signe */
function tours(it, H) { var q = pose(it), t = TABLE[H.id], mir = it.params.miroir ? -1 : 1, O = [];
  t.g.forEach(function (g, k) { var w = -t.av * (q.R[k] % PI2), c = Math.cos(w), s = Math.sin(w), e = g.o || 1, d = g.d ? q.bra : 0, ph = (g.p || 0) * mir, a = Math.cos(d), b = Math.sin(d), m = Math.cos(ph), n = Math.sin(ph), ctr = [g.c[0], g.c[1], g.c[2] * mir];
    [[c, -s * e, s / e, c], [1, 0, 0, 1]].forEach(function (r) { /* Ry(braquage) . R . Ry(-braquage du modele) */ var R = [a * r[0] * m + b * n, a * r[1], a * r[0] * n - b * m, r[2] * m, r[3], r[2] * n, b * r[0] * m - a * n, b * r[1], b * r[0] * n + a * m]; O.push([R, [0, 1, 2].map(function (i) { return ctr[i] - R[i * 3] * ctr[0] - R[i * 3 + 1] * ctr[1] - R[i * 3 + 2] * ctr[2]; })]); }); }); return O; }

/* ---- moteur d'ambiance : memes principes que bpo-rotors.js ---- */
function cle(it) { var H = tourne(it); return H ? '#roue' + H.u : ''; }
function prend(it, o, gl) { var H = tourne(it); if (!H) return; var z = rangs(H.id), S = []; H.lots.forEach(function (l) { l.mort = 1; }); H.lots = [];
  o.lots.forEach(function (L) { if (!L.hi || !L.dd) { S.push(L); return; } var part = [], hi = L.hi, i, k, m = 0; for (i = 0; i < hi.length; i += 3) { k = z[hi[i] / 3 | 0] || 0; (part[k] || (part[k] = [])).push(i); m = Math.max(m, k); }
    if (m) { part.forEach(function (T, k) { var m = maille(gl, L.dd, T, k ? null : o.im); if (k) { m.l.k = k - 1; H.lots.push(m.l); } S.push(Object.assign({}, L, { m: m, hi: null, dd: null })); }); L.m.fin(); } else { L.hi = L.dd = null; S.push(L); } });
  o.lots = S; vivants.add(it); verse(it, gl); }
function maille(gl, d, T, im) {
  var v = new Float32Array(T.length * 39), vao = gl.createVertexArray(), b = gl.createBuffer(), own = im ? null : gl.createBuffer(), l = { gl: gl, b: own }, at = function (a, m, pas, off, div) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, m, gl.FLOAT, false, pas * 4, off * 4); gl.vertexAttribDivisor(a, div || 0); };
  T.forEach(function (i, k) { v.set(d.subarray(i * 13, i * 13 + 39), k * 39); });
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); at(0, 3, 13, 0); at(1, 3, 13, 3); at(2, 3, 13, 6); at(3, 2, 13, 9); at(4, 2, 13, 11);
  gl.bindBuffer(gl.ARRAY_BUFFER, im || own); if (own) gl.bufferData(gl.ARRAY_BUFFER, 64, gl.DYNAMIC_DRAW); for (var k = 0; k < 4; k++) at(5 + k, 4, 16, k * 4, 1); gl.bindVertexArray(null);
  return { vao: vao, n: T.length * 3, l: l, fin: function () { l.mort = 1; gl.deleteVertexArray(vao); gl.deleteBuffer(b); if (own) gl.deleteBuffer(own); } }; }
/* une matrice de 64 octets par roue et par image : place du vehicule x rotation de la roue. Trajet fini ou retire : les roues suivent la caisse */
function verse(it, gl) { var H = E.get(it), i, j; if (!H || !H.lots.length || !H.lots.some(function (l) { return !l.mort; })) return false; var M = scnModel(it), Q = tourne(it) ? tours(it, H) : null, F = [];
  H.lots.forEach(function (l) { if (l.mort || l.gl !== gl) return; var f = F[l.k]; if (!f) { if (Q) { var R = Q[l.k][0], t = Q[l.k][1]; f = new Float32Array(16); for (i = 0; i < 3; i++) { for (j = 0; j < 3; j++) f[j * 4 + i] = M[i] * R[j] + M[4 + i] * R[3 + j] + M[8 + i] * R[6 + j]; f[12 + i] = M[i] * t[0] + M[4 + i] * t[1] + M[8 + i] * t[2] + M[12 + i]; } f[15] = 1; } else f = M; F[l.k] = f; }
    gl.bindBuffer(gl.ARRAY_BUFFER, l.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, f); }); return true; }
function envoie(gl) { vivants.forEach(function (it) { if (!verse(it, gl)) vivants.delete(it); }); }

/* ---- environnement classique (WGL.renderSceneTex) : les plages des roues sont reecrites dans les tampons de scnInstSplitGL ---- */
function ambVisible() { var c = document.getElementById('ambcv'); return !!c && c.style.display !== 'none'; }
function classique(it, H, B) {
  var gl = WGL.gl; if (!H.cl || H.cl.B !== B) { var z = rangs(H.id), col = [], colT = [], tb = {}; H.cl = { B: B, l: [] };
    scnLocalFaces(it).forEach(function (f, i) { var al = f.al == null ? 1 : f.al, im = al >= 1 && f.tex ? getTexImage(f.tex) : null, a = im ? (tb[f.tex] || (tb[f.tex] = [])) : al >= 1 ? col : colT, k = z[i] || 0; for (var j = 1; j < f.verts.length - 1; j++) a.push([k, f, j]); });
    var met = function (b, a) { if (!b || b.count !== a.length * 3) return; var i = 0; while (i < a.length) { if (!a[i][0]) { i++; continue; } var d = i, k = a[i][0], p = [], q = []; for (; i < a.length && a[i][0] === k; i++) { var f = a[i][1], j = a[i][2]; [0, j, j + 1].forEach(function (c) { var v = f.verts[c], w = f.vn ? f.vn[c] : f.n; p.push(v[0], v[1], v[2]); q.push(w[0], w[1], w[2]); }); } H.cl.l.push({ b: b, k: k - 1, d: d * 36, p: new Float32Array(p), n: new Float32Array(q), s: new Float32Array(p.length) }); } };
    met(B.col, col); met(B.colT, colT); var i = 0; for (var k in tb) met(B.tex[i++], tb[k]); }
  if (H.cl.t === J.t) return; H.cl.t = J.t; var q = tours(it, H);
  H.cl.l.forEach(function (l) { var R = q[l.k][0], t = q[l.k][1], s = l.s; [[l.p, l.b.pos, 1], [l.n, l.b.nrm, 0]].forEach(function (x) { var a = x[0], u = x[2]; for (var i = 0; i < a.length; i += 3) { var X = a[i], Y = a[i + 1], Z = a[i + 2]; s[i] = R[0] * X + R[1] * Y + R[2] * Z + t[0] * u; s[i + 1] = R[3] * X + R[4] * Y + R[5] * Z + t[1] * u; s[i + 2] = R[6] * X + R[7] * Y + R[8] * Z + t[2] * u; }
    gl.bindBuffer(gl.ARRAY_BUFFER, x[1]); gl.bufferSubData(gl.ARRAY_BUFFER, l.d, s); }); }); }

/* ---- rendu photo et exports : la pose du moment ---- */
function repose(f, it, H) { var z = rangs(H.id), q = tours(it, H), M = scnModel(it), W = [M[0], M[4], M[8], M[1], M[5], M[9], M[2], M[6], M[10]], T = [M[12], M[13], M[14]];
  var va = function (v, m, u) { var x = v[0] - T[0] * u, y = v[1] - T[1] * u, w = v[2] - T[2] * u, a = W[0] * x + W[3] * y + W[6] * w, b = W[1] * x + W[4] * y + W[7] * w, c = W[2] * x + W[5] * y + W[8] * w, R = m[0], t = m[1];
    x = R[0] * a + R[1] * b + R[2] * c + t[0] * u; y = R[3] * a + R[4] * b + R[5] * c + t[1] * u; w = R[6] * a + R[7] * b + R[8] * c + t[2] * u; return [W[0] * x + W[1] * y + W[2] * w + T[0] * u, W[3] * x + W[4] * y + W[5] * w + T[1] * u, W[6] * x + W[7] * y + W[8] * w + T[2] * u]; };
  for (var i = 0; i < z.length; i++) if (z[i]) { var g = f[i], m = q[z[i] - 1]; g.verts = g.verts.map(function (v) { return va(v, m, 1); }); if (g.n) g.n = va(g.n, m, 0); if (g.vn) g.vn = g.vn.map(function (v) { return v ? va(v, m, 0) : v; }); if (g._svn) delete g._svn; } return f; }

/* ==================== branchement ==================== */
function garde(f) { return function () { var av = brut; brut = true; try { return f.apply(this, arguments); } finally { brut = av; } }; }
function branche() {
  if (branche.fait || typeof window.scnModel !== 'function' || typeof window.buildSceneUI !== 'function' || typeof VH_CACHE === 'undefined' || !document.getElementById('gizov')) return; branche.fait = 1;
  var c0 = A.cle, p0 = A.prend, e0 = A.envoie; A.cle = function (it) { return c0(it) || cle(it); }; A.prend = function (it, o, gl) { return (tourne(it) ? prend : p0)(it, o, gl); }; A.envoie = function (gl) { e0(gl); envoie(gl); };
  var m0 = window.scnModel; window.scnModel = function (it) { var q = estVehicule(it) ? pose(it) : null; return m0(q ? posee(q) : it); };
  /* faces locales : la pose du paquet, chaque face porte son rang */
  var l0 = garde(window.scnLocalFaces); window.scnLocalFaces = function (it) { var f = l0.apply(this, arguments); if (f && estVehicule(it) && tourne(it)) for (var i = 0; i < f.length; i++) f[i]._hi = i; return f; };
  if (typeof window.scnFootprint === 'function') window.scnFootprint = garde(window.scnFootprint);
  /* on prete au vehicule sa place du moment : le rotor d'un helicoptere reconnait l'objet lui-meme */
  var i0 = window.instanceFaces; window.instanceFaces = function (it) { var q = estVehicule(it) ? pose(it) : null, f, k, n, sv; if (!q) return i0.apply(this, arguments); n = posee(q); sv = {}; for (k in n) { sv[k] = it[k]; it[k] = n[k]; } var H = E.get(it); H.fige = 1;
    try { f = i0.apply(this, arguments); } finally { for (k in sv) if (sv[k] === undefined) delete it[k]; else it[k] = sv[k]; H.fige = 0; } H = tourne(it); return H && f && f.length >= TABLE[H.id].nf ? repose(f, it, H) : f; };
  var s0 = window.scnInstSplitGL; window.scnInstSplitGL = function (it) { var H = estVehicule(it) ? E.get(it) : null, vif = H && !ambVisible() && tourne(it); if (H && H.cl && !vif) { H.cl = null; it._sglsig = null; }
    var B = s0.apply(this, arguments); if (B && estVehicule(it) && !ambVisible()) { H = tourne(it); if (H) try { classique(it, H, B); } catch (e) { H.mort = true; console.warn('[vehicules]', e); } } return B; };
  var u0 = window.buildSceneUI; window.buildSceneUI = function () { var r = u0.apply(this, arguments); try { panneau(); } catch (e) { console.warn('[vehicules] panneau', e); } return r; };
  /* un vehicule qui roule se choisit la ou on le voit */
  document.getElementById('gizov').addEventListener('mousedown', function (e) { if (!enScene() || !WGL.gActive || (e.button || 0) !== 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !engage() || A.dessin()) return; var k = touche(e); if (k < 0) return; scnSelSingle(k); buildSceneUI(); drawGizov(); e.preventDefault(); e.stopImmediatePropagation(); }, true); }
function touche(e) { var v = wglVP(), d = A.rayon(v, A.pointe(e)), b = 1e9, r = -1; SCENE.instances.forEach(function (it, k) { var H = etat(it); if (!H) return; var c = VH_CACHE[modele(it)], D = c && c.dims || [4, 1.5, 1.8], M = scnModel(it), o = [v.eye[0] - M[12], v.eye[1] - M[13], v.eye[2] - M[14]], a = 0, z = 1e9;
    [[-D[0] / 2, D[0] / 2], [0, D[1]], [-D[2] / 2, D[2] / 2]].forEach(function (q, i) { var p = M[i * 4] * o[0] + M[i * 4 + 1] * o[1] + M[i * 4 + 2] * o[2], w = M[i * 4] * d[0] + M[i * 4 + 1] * d[1] + M[i * 4 + 2] * d[2]; if (Math.abs(w) < 1e-9) { if (p < q[0] || p > q[1]) z = -1; return; } var s = (q[0] - p) / w, t = (q[1] - p) / w; a = Math.max(a, Math.min(s, t)); z = Math.min(z, Math.max(s, t)); }); if (a <= z && a < b) { b = a; r = k; } });
  /* cache derriere un mur : le clic est pour le mur */ if (r >= 0 && window.BPO_mobile && BPO_mobile.vise) { var w = BPO_mobile.vise(e.clientX, e.clientY); if (w[0] >= 0 && w[0] !== r && w[1] < b - .1) return etat(SCENE.instances[w[0]]) ? w[0] : -1; } return r; }

/* ==================== carte du vehicule choisi, dans la liste de la scene ==================== */
function note() { try { undoSchedule(); } catch (e) {} try { bpoAutoSaveSoon(); } catch (e) {} }
/* a l'arret aussi, le vehicule est deja sur son trajet : premiere place, dans le bon sens */
function gare(it) { var H = fiche(it), T; H.k = null; H.mort = false; T = prepare(it, H); if (!T) return false; var q = lit(T, H.u0); it.x = Math.round(q.x * 100); it.z = Math.round(q.z * 100); if (T.suit) it.y = Math.round(q.y * 100); it.rotY = Math.round(((euler(q.cap, 0, 0, T.G.av)[1] % 360) + 360) % 360 * 10) % 3600 / 10; return true; }
function change(it, o) { it.anim = Object.assign({}, it.anim, o); if (!it.anim.roule) delete it.anim.roule; var H = fiche(it); H.mort = false; H.k = null; H.m = null; H.t0 = J.t; if (CIR) CIR.vu = -1; }
function apres(it, joue) { note(); try { BPO_ambiance.relit(); } catch (e) {} buildSceneUI(); if (joue && !A.joue()) A.lecture(); try { DIRTY = true; WGL.render(); drawGizov(); } catch (e) {} A.barreMaj(); }
function dessine(it) { A.dessine(it, function (d) { var x = it.x || 0, z = it.z || 0; if (d.pts[0][2] != null && !horsSol(it)) it.y = Math.round(d.pts[0][2] * 100); change(it, { roule: 'trace', trace: d.pts.map(function (p) { return [Math.round(p[0] * 100 - x), Math.round(p[1] * 100 - z)]; }), boucle: d.ferme ? 1 : 0 }); gare(it); fiche(it).k = null; apres(it, true); }); }
function panneau() {
  var it = enScene() && SCENE.sel >= 0 ? SCENE.instances[SCENE.sel] : null, d = document.getElementById('scnChoisi'); if (!d || !estVehicule(it)) return; var a = it.anim || {}, g = genre(it), t = type(it), B = document.createElement('div'), sol = !/^(bateau|avion|helico)$/.test(t); B.id = 'rouleUI'; B.style.cssText = 'margin-top:7px;padding-top:7px;border-top:1px solid var(--ln);display:grid;gap:6px;';
  var li = function (x, k) { var l = document.createElement('label'); l.style.cssText = 'display:flex;align-items:center;gap:8px;font-size:11px;' + (k || ''); l.appendChild(x); B.appendChild(l); return l; }, tx = function (s) { return document.createTextNode(s); };
  var L = li(tx('Parcours'), 'font-weight:600;'), S = document.createElement('select'), O = [['', 'À l\'arrêt'], ['trace', 'Suit un tracé']]; S.style.cssText = 'flex:1;min-width:0;height:28px;font:600 12px system-ui;border-radius:6px;border:1px solid var(--ln);background:var(--p2);color:var(--tx);padding:0 6px;';
  if (sol && (routes().length || g === 'route')) O.push(['route', 'Suit la route, à droite'], ['route-g', 'Suit la route, à gauche']); O.forEach(function (o) { var x = document.createElement('option'); x.value = o[0]; x.textContent = o[1]; S.appendChild(x); }); S.value = g === 'route' && a.gauche ? 'route-g' : g;
  S.onchange = function () { var v = S.value; if (v === 'trace' && !(a.trace && a.trace.length > 1)) { dessine(it); return; } if (/^route/.test(v)) { change(it, { roule: 'route', gauche: v === 'route-g' ? 1 : 0 }); gare(it); fiche(it).k = null; } else change(it, { roule: v }); apres(it, !!v); }; L.appendChild(S);
  var bt = function (s, f) { var x = document.createElement('button'); x.type = 'button'; x.className = 'tex-none'; x.textContent = s; x.style.cssText = 'width:100%;font-size:11px;padding:6px;'; x.onclick = f; B.appendChild(x); }, dd = A.dessin(), coche = function (s, v, f) { var k = document.createElement('input'); k.type = 'checkbox'; k.checked = v; k.onchange = function () { f(k.checked); }; li(k, 'min-height:24px;').appendChild(tx(s)); };
  if (dd && dd.it === it) { var n = document.createElement('div'); n.style.cssText = 'font-size:11px;color:var(--dm);line-height:1.45;'; n.textContent = document.documentElement.classList.contains('tel') ? 'Cliquez au sol pour tracer le chemin' : 'Cliquez les points au sol dans la vue. Entrée termine, Échap annule, Retour arrière efface le dernier point.'; B.appendChild(n); d.appendChild(B); return; }
  if (g !== 'route') bt(a.trace && a.trace.length > 1 ? 'Redessiner le tracé' : 'Dessiner le tracé au sol', function () { dessine(it); });
  if (g === 'trace') { if (a.trace.length > 2) coche('Fermer la boucle', !!a.boucle, function (v) { change(it, { boucle: v ? 1 : 0 }); apres(it); }); if (!a.boucle) coche('S\'arrêter à l\'arrivée', !!a.fin, function (v) { change(it, { fin: v ? 1 : 0 }); apres(it); }); }
  if (g && t !== 'bateau' && !vole(it)) coche('Suivre le sol', !a.plat, function (v) { change(it, { plat: v ? 0 : 1 }); apres(it); });
  if (g) { var r = li(tx('Vitesse')), q = document.createElement('input'), w = document.createElement('span'), M = { velo: 40, bateau: 60, avion: 300, helico: 250 }[t] || 130; q.type = 'range'; q.min = 5; q.max = M; q.step = M > 150 ? 5 : 1; q.value = Math.round((a.v || libre(it)[1] / 3.6) * 3.6); q.style.cssText = 'flex:1;min-width:0;'; w.style.cssText = 'width:58px;text-align:right;font-variant-numeric:tabular-nums;'; var ecrit = function () { w.textContent = q.value + ' km/h'; }; ecrit(); q.oninput = function () { it.anim.v = Math.round(q.value / .036) / 100; ecrit(); note(); }; r.appendChild(q); r.appendChild(w); }
  d.appendChild(B); }

window.BPO_roule = { vole: vole, passe: passe, type: type, refait: function (it) { var H = fiche(it); H.k = null; H.mort = false; H.tr = null; }, trajet: function (it) { try { return genre(it) ? prepare(it, fiche(it)) : null; } catch (e) { return null; } }, nombre: function () { return enScene() ? SCENE.instances.filter(genre).length : 0; }, genre: genre, actif: function (it) { return !!etat(it); }, horsSol: horsSol, pose: pose,
  depart: function () { CIR = null; if (enScene()) SCENE.instances.forEach(function (it) { var H = E.get(it); if (!H) return; H.t0 = 0; H.mort = false; H.der = null; H.m = null; if (H.cl) { H.cl = null; it._sglsig = null; } }); /* la liste des pieces suivies reste : au depart d'un film, le decor garde les pieces deja dessinees ; verse() oublie seul les mortes */ },
  /* point que vise la camera d'un film qui suit un vehicule */
  ou: function (it) { if (window.BPO_banderole && BPO_banderole.est(it)) return BPO_banderole.vise(it); if (window.BPO_kitesurf && BPO_kitesurf.est(it)) return BPO_kitesurf.vise(it); var M = scnModel(it), c = VH_CACHE[modele(it)], h = (c && c.dims ? c.dims[1] : 1.5) * .6; return [M[12], M[13] + h, M[14]]; },
  /* le trace a l'ecran : [x, z, y], ferme ou non */
  trace: function (it) { if (!genre(it)) return null; var H = fiche(it), T = null; try { T = prepare(it, H); } catch (e) {} if (!T) return null; if (H.tr) return H.tr; var C = T.C, n = C.length, k = Math.max(1, Math.round(Math.max(.5, C.L / 700) / C.pas)), L = [], y = (it.y || 0) / 100; for (var i = 0; i < n; i += k) { var p = C[i]; if (T.vole) y = p[2]; else if (T.suit) y = p.length > 2 ? pied(p[0], p[1], p[2] + .05) : pied(p[0], p[1], y); L.push([p[0], p[1], y]); } L.ferme = C.ferme; return H.tr = L; },
  _T: TABLE, _E: E, _r: rangs, _R: reseau, _C: function () { return CIR; }, _k: { altitudes: altitudes, lisse: lisse, trajet: trajet, lit: lit, litS: litS, enfile: enfile, euler: euler, caisse: caisse, touchent: touchent, enfonce: enfonce } };
document.addEventListener('DOMContentLoaded', branche); addEventListener('load', branche); if (document.readyState !== 'loading') branche();
})();
