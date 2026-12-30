/* ============================================================================
   BPO — végétation en volume (12 essences du volet « Végétation »)
   ----------------------------------------------------------------------------
   Un modèle = un tronc ramifié + plusieurs centaines de petites cartes de
   feuillage réparties en masses, avec normales arrondies et ombre propre.
   Il sert à deux endroits :
     - bpo-ambiance.js (mode Scène) : cartes tournées vers l'œil, instanciées ;
     - vegArbreFaces : vue d'un objet seul et « Rendu photo ».
   Dans une scène, l'affichage Classique et les exports (OBJ, DAE, IFC, GSM)
   gardent la géométrie légère d'origine : les fichiers ne grossissent pas.
   Hauteurs, emprises, graines, saisons et réglages existants sont conservés.
   ============================================================================ */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_vegetation) return;
const TAU = Math.PI*2; let s = 1; const rnd = () => { s = (s*1664525 + 1013904223) >>> 0; return s/4294967296; }, rr = (a, b) => a+(b-a)*rnd();
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0]/l, a[1]/l, a[2]/l]; }, cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]], mix = (a, b, k) => a.map((x, i) => x+(b[i]-x)*k);
/* cases de l'atlas : 0 aiguilles · 1 grandes feuilles · 2 petites feuilles · 3 rameau de conifère · 4 touffe d'herbe · 5 fleurs · 6 écailles (cyprès) · 7 rameau d'épicéa, couché le long de sa branche
   (décor MONTAGNE : pour la case 7, la « normale » d'une carte est la direction de la branche) */
const VERTS = { chene: [.31,.38,.19], platane: [.38,.45,.23], peuplier: [.35,.43,.22], bouleau: [.42,.49,.25], fruitier: [.35,.43,.23], pin: [.34,.42,.21], sapin: [.27,.32,.17], epicea: [.215,.262,.158], hetre: [.265,.315,.165], chenef: [.255,.295,.155], bouleauf: [.31,.355,.20], gaulis: [.285,.345,.175], fougere: [.285,.345,.165], ronce: [.205,.255,.135], parasol: [.245,.295,.155], alep: [.295,.340,.185], lentisque: [.215,.262,.135], romarin: [.285,.320,.225], oyat: [.330,.355,.245], cypres: [.26,.31,.17], buisson: [.33,.41,.21], fleuri: [.34,.41,.23], haie: [.29,.38,.18], touffe: [.50,.51,.30], vigne: [.36,.45,.20] };
const AUTOMNE = { chene: [[.55,.33,.12],[.44,.26,.10],[.62,.42,.14]], platane: [[.64,.46,.16],[.52,.34,.13],[.48,.45,.18]], peuplier: [[.76,.60,.15],[.68,.52,.13]], bouleau: [[.80,.64,.18],[.72,.55,.15]], fruitier: [[.62,.28,.12],[.70,.42,.14],[.45,.40,.15]], buisson: [[.55,.25,.12],[.62,.38,.14]], fleuri: [[.52,.33,.14],[.42,.36,.15]], haie: [[.46,.34,.14],[.34,.34,.13]], touffe: [[.66,.54,.30],[.58,.46,.24]] };
const FLEURS = [[.82,.78,.75],[.80,.58,.64],[.82,.71,.46],[.76,.46,.58]];

function fabrique(ess, graine, saison, h, lon) {
  s = (2654435761*(1+(graine|0)))>>>0; for (let i = 0; i < 5; i++) rnd();
  const C = [], T = [], base = VERTS[ess] || VERTS.chene, aut = saison === 'automne' && AUTOMNE[ess], ton = rr(.9, 1.12);
  const teinte = () => { const c = aut ? aut[rnd()*aut.length|0] : base, g = ton*rr(.90, 1.10), j = rr(-.015, .025); return [Math.max(0, c[0]+j)*g, c[1]*g, c[2]*g*rr(.75, 1.1)]; };
  const carte = (p, t, n, col, type, ao, rot) => C.push([p[0], p[1], p[2], t, n[0], n[1], n[2], rot == null ? rnd()*TAU : rot, col[0], col[1], col[2], type+Math.min(.98, Math.max(.02, ao))]);
  /* écorce : 6 à sillons, 6,1 à écailles, 6,2 lisse, 6,3 bouleau (lu par bpo-ambiance.js et bpo-raytrace.js) */
  const genre = /^(pin|parasol|alep|epicea|sapin)$/.test(ess) ? 6.1 : /^(hetre|gaulis|platane|fruitier)$/.test(ess) ? 6.2 : /^bouleau/.test(ess) ? 6.3 : 6;
  const tri = (a, na, b, nb, c, nc, col) => { for (const [p, n] of [[a,na],[b,nb],[c,nc]]) T.push(p[0],p[1],p[2],n[0],n[1],n[2],col[0],col[1],col[2],genre,.8); };
  const tube = (pts, ray, col, seg) => { const R = pts.map((p, i) => { const a = pts[Math.max(0, i-1)], b = pts[Math.min(pts.length-1, i+1)], d = norm([b[0]-a[0], b[1]-a[1], b[2]-a[2]]), u = norm(cross(d, Math.abs(d[1]) > .9 ? [1,0,0] : [0,1,0])), v = cross(d, u);
      return Array.from({ length: seg+1 }, (_, j) => { const g = j/seg*TAU, n = [0,1,2].map(k => u[k]*Math.cos(g)+v[k]*Math.sin(g)); return [[0,1,2].map(k => p[k]+n[k]*ray[i]), n]; }); });
    for (let i = 0; i+1 < R.length; i++) for (let j = 0; j < seg; j++) { const [A, B, D, E] = [R[i][j], R[i][j+1], R[i+1][j+1], R[i+1][j]]; tri(...A, ...B, ...D, col); tri(...A, ...D, ...E, col); } };
  // masse de feuillage : c centre, r rayons, n cartes, t taille ; o centre du houppier pour des normales d'ensemble
  const masse = (c, r, n, t, type, o, or) => { for (let i = 0; i < n; i++) { const u = rnd()*TAU, y = rr(-1, 1), q = Math.sqrt(1-y*y), k = Math.cbrt(rr(.22, 1)), d = [Math.cos(u)*q, y, Math.sin(u)*q], p = [0,1,2].map(j => c[j]+d[j]*r[j]*k);
      let N = [d[0], d[1]+.4, d[2]], g = 1; if (o) { const e = [0,1,2].map(j => (p[j]-o[j])/or[j]); N = mix(N, e, .55); g = .42+.58*Math.min(1, Math.hypot(...e)); }
      carte(p, t*rr(.72, 1.25), norm(N), teinte(), type, (.35+.65*k*k)*(.64+.36*(d[1]*.5+.5))*g); } };
  // feuillu : tronc, charpentières, sous-branches, masses au bout ; houppier ellipsoïdal
  const feuillu = o => { const n = 7, pts = [], ray = [], a0 = rnd()*TAU; for (let i = 0; i <= n; i++) { const k = i/n; pts.push([Math.cos(a0)*o.co*k*k*o.tr+Math.sin(k*5+a0)*.006, o.tr*k-.012, Math.sin(a0)*o.co*k*k*o.tr+Math.cos(k*4+a0)*.006]); ray.push(o.r0*(1-.45*k)*(i ? 1 : 1.5)); } tube(pts, ray, o.ec, 9);
    const top = pts[n], ce = [top[0]*.8, o.yc, top[2]*.8], or = [o.Rh, o.Rv, o.Rh];
    for (let i = 0; i < o.nb; i++) { const y = 1-2*(i+.5)/o.nb, q = Math.sqrt(1-y*y), a = i*2.39996+a0, z = o.plein && i%4 === 0 ? .45 : rr(.62, .80), e = [ce[0]+Math.cos(a)*q*o.Rh*z, ce[1]+(y < 0 ? y*.82 : y)*o.Rv*z, ce[2]+Math.sin(a)*q*o.Rh*z];
      if (i%(o.pas || 2) === 0) { const d = pts[n-(i%3)], m = [d[0]*.5+e[0]*.5, d[1]+(e[1]-d[1])*.42, d[2]*.5+e[2]*.5]; tube([d, m, [e[0]*.96+ce[0]*.04, e[1], e[2]*.96+ce[2]*.04]], [ray[n]*.6, ray[n]*.34, .0025], o.ec, 5); }
      const f = rr(.85, 1.15); masse(e, [o.Rh*o.b*f, o.Rv*o.b*.86*f, o.Rh*o.b*f], o.n, o.t, o.ty, ce, or); }
    return { ce, or }; };
  const fleurit = (z, n, t, cols, ao) => { for (let i = 0; i < n; i++) { const u = rnd()*TAU, y = rr(-.45, 1), q = Math.sqrt(1-Math.min(1, y*y)), d = [Math.cos(u)*q, y, Math.sin(u)*q], k = rr(.86, 1), c = cols[rnd()*cols.length|0], g = rr(.88, 1.05); carte([0,1,2].map(j => z.ce[j]+d[j]*z.or[j]*k), t*rr(.7, 1.25), norm([d[0], d[1]+.3, d[2]]), c.map(x => x*g), 5, ao); } };
  /* décor FORÊT : arbre de futaie, fût élancé et houppier haut, feuillage en étages le long des branches */
  const futaie = o => { const K = [-.022, .008, .05, .2, .35, .5, .65, .8, .94], a0 = rnd()*TAU, li = rr(.01, .035), pts = K.map(k => [Math.cos(a0)*li*k*k+Math.sin(k*7+a0)*o.si*k, k, Math.sin(a0)*li*k*k+Math.cos(k*6+a0)*o.si*k]);
    tube(pts, K.map((k, i) => o.r0*(i === 0 ? 2.0 : i === 1 ? 1.45 : i === 2 ? 1.1 : Math.pow(1-k*.93, .8))), o.ec, o.sg || 9);
    const axe = y => { let i = 0; while (i < K.length-2 && K[i+1] < y) i++; const q = (y-K[i])/(K[i+1]-K[i]); return mix(pts[i], pts[i+1], q); };
    const br = (y, a, L, le, n, k) => { const P = axe(y), c = Math.cos(a), s2 = Math.sin(a), M = [P[0]+c*L*.5, y+le*L*.62, P[2]+s2*L*.5], e = [P[0]+c*L, y+le*L*.86, P[2]+s2*L], tb = teinte(); if (o.bo) tube([P, M, e], [o.r0*o.bo*(1-.6*k), o.r0*o.bo*.5*(1-.6*k), .0012], o.ec, 4);
      for (let j = 0; j < n; j++) { const q = Math.sqrt(rr(.06, 1.12)), w = (rnd()+rnd()-1)*L*.62*(1.2-.5*q), A = q < .5 ? mix(P, M, q*2) : mix(M, e, q*2-1), h2 = rr(-1, 1)*L*.085-Math.abs(w)*.16, n2 = norm([c*.40-s2*w/L*.7+rr(-.22, .22), .80, s2*.40+c*w/L*.7+rr(-.22, .22)]);
        carte([A[0]-s2*w, A[1]+h2, A[2]+c*w], o.t*rr(.7, 1.25), n2, mix(tb, teinte(), .5), o.ty, (.22+.78*Math.min(1, q))*(.52+.48*k)*(.84+.16*h2/(L*.085))); } };
    for (let i = 0; i < o.nb; i++) { const k = (i+.5)/o.nb, y = o.hb+(.93-o.hb)*Math.pow(k, .92), pr = Math.pow(Math.sin(Math.PI*Math.min(1, .20+.77*k)), .72); br(y, i*2.39996+a0+rr(-.3, .3), o.R*pr*rr(.72, 1.22), rr(.25, .75)+.55*k, o.n, k); }
    for (let i = 0; i < (o.bas || 0); i++) br(rr(o.hb*.45, o.hb), rnd()*TAU, o.R*rr(.25, .5), rr(-.05, .3), o.n*.28|0, .1);
    masse([pts[8][0], .945, pts[8][2]], [o.R*.30, .045, o.R*.30], o.n, o.t, o.ty, [pts[8][0], .90, pts[8][2]], [o.R*.4, .09, o.R*.4]); };
  if (ess === 'hetre') futaie({ hb: rr(.36, .50), R: rr(.17, .215), r0: .0105, si: .006, ec: [.50,.485,.45], nb: 30, n: 58, t: .0215, ty: 2, bo: .42, bas: 5 });
  else if (ess === 'chenef') futaie({ hb: rr(.40, .50), R: rr(.20, .25), r0: .0140, si: .020, ec: [.34,.285,.235], nb: 24, n: 66, t: .0235, ty: 1, bo: .55, bas: 4 });
  else if (ess === 'bouleauf') futaie({ hb: rr(.44, .54), R: rr(.115, .145), r0: .0072, si: .012, ec: [.74,.725,.68], nb: 24, n: 44, t: .0185, ty: 2, bo: .40, bas: 2 });
  else if (ess === 'gaulis') futaie({ hb: rr(.10, .20), R: rr(.30, .40), r0: .0075, si: .030, ec: [.42,.38,.33], nb: 15, n: 26, t: .055, ty: 2, bo: .5, sg: 5 });
  else if (ess === 'fougere') { const nf = 9+(rnd()*5|0), a0 = rnd()*TAU; for (let i = 0; i < nf; i++) { const a = a0+i/nf*TAU+rr(-.25, .25), L = rr(.75, 1.1), up = rr(.62, .95), tb = teinte(), c = Math.cos(a), s2 = Math.sin(a); let x = 0, y = .02; for (let j = 0; j < 3; j++) { const pe = [1.25, .45, -.42][j]*up, l = L*[.36, .40, .34][j], d = norm([c, pe, s2]), h2 = Math.hypot(1, pe), nx = x+l/h2*.5, ny = y+l*pe/h2*.5; carte([c*nx, ny, s2*nx], l*.66, d, tb.map(q => q*(.82+.12*j)), 7, .30+.30*j); x += l/h2; y += l*pe/h2; } } }
  else if (ess === 'ronce') { for (let i = 0; i < 9; i++) { const a = i*2.4+rnd(), d = Math.sqrt(i/9)*1.1; masse([Math.cos(a)*d, rr(.22, .42), Math.sin(a)*d], [.55, .30, .55], 44, .095, 1, [0, .1, 0], [1.6, .75, 1.6]); } }
  /* décor BORD DE MER : pin parasol, pin d'Alep, lentisque, romarin, oyat */
  else if (ess === 'parasol' || ess === 'alep') { const pa = ess === 'parasol', a0 = rnd()*TAU, S = pa ? .74 : .90, li = pa ? rr(.03, .10) : rr(.08, .20), ec = pa ? [.45,.33,.255] : [.43,.38,.33], pts = [], ray = [];
    for (let i = 0; i <= 10; i++) { const k = i/10; pts.push([Math.cos(a0)*li*Math.pow(k, 1.5)+Math.sin(k*5+a0)*.014*k, S*k-.015, Math.sin(a0)*li*Math.pow(k, 1.5)+Math.cos(k*4.3+a0)*.012*k]); ray.push((pa ? .023 : .019)*(1-.62*k)+(i ? 0 : .009)); } tube(pts, ray, ec, 10);
    if (pa) { const T = pts[10], ce = [T[0], .82, T[2]], or = [.40, .16, .40]; for (let i = 0; i < 30; i++) { const q = Math.sqrt((i+.5)/30), a = i*2.39996+a0, d = .335*q*rr(.88, 1.12), e = [T[0]+Math.cos(a)*d, .950-.105*q*q+rr(-.012, .012), T[2]+Math.sin(a)*d]; if (i%2) { const b = pts[10-i%4]; tube([b, [b[0]*.42+e[0]*.58, b[1]+(e[1]-b[1])*.46, b[2]*.42+e[2]*.58], [e[0], e[1]-.02, e[2]]], [.0085, .0050, .0016], ec, 5); }
      masse(e, [.092, .036, .092], 76, .0285, 0, ce, or); } }
    else for (let i = 0; i < 25; i++) { const k = (i+.5)/25, y = .34+.60*k, b = pts[Math.min(10, Math.round(y/S*10))], a = i*2.39996+a0, d = .235*Math.pow(Math.sin(Math.PI*Math.min(1, .22+.74*k)), .8)*rr(.55, 1.3), e = [b[0]+Math.cos(a)*d, y+rr(.0, .05), b[2]+Math.sin(a)*d]; tube([b, [b[0]*.5+e[0]*.5, b[1]+(e[1]-b[1])*.35, b[2]*.5+e[2]*.5], e], [.0070*(1.2-k), .0045*(1.2-k), .0014], ec, 5);
      masse([e[0], e[1]+.01, e[2]], [.082, .042, .082], 78, .0265, 0, [b[0], y-.02, b[2]], [.26, .22, .26]); } }
  else if (ess === 'lentisque' || ess === 'romarin') { const le = ess === 'lentisque', ce = [0, .30, 0], or = [.95, .75, .95]; for (let i = 0; i < 13; i++) { const q = Math.sqrt(i/13), a = i*2.39996+rnd()*.7, d = q*.62*rr(.8, 1.2), h2 = (1-q*q*.72)*rr(.72, 1.05); masse([Math.cos(a)*d, h2*.56, Math.sin(a)*d], [.30, h2*.42, .30], le ? 128 : 90, le ? .047 : .062, le ? 2 : 0, ce, or); } }
  else if (ess === 'oyat') { for (let i = 0; i < 46; i++) { const a = rnd()*TAU, d = Math.sqrt(rnd())*.22, t = rr(.15, .34)*(1.15-d*2.2), p = rnd(), c = teinte(), ro = (i%2 ? 1 : -1)*rr(0, .42); carte([Math.cos(a)*d, t*Math.cos(ro)*.96, Math.sin(a)*d], t, norm([Math.cos(a)*.22, 1, Math.sin(a)*.22]), mix(c, [.47*ton,.425*ton,.30*ton], p*p*.8), 4, rr(.45, .85), ro); } }
  else if (ess === 'platane') feuillu({ tr: .46, co: .06, r0: .026, ec: [.70,.66,.55], yc: .66, Rh: .38, Rv: .33, nb: 40, b: .33, n: 56, t: .050, ty: 1, plein: 1 });
  else if (ess === 'peuplier') { tube([[0,-.01,0],[.004,.3,.003],[.002,.62,0],[0,.9,0]], [.017,.012,.007,.002], [.46,.41,.34], 8); for (let i = 0; i < 26; i++) { const k = i/25, a = i*2.4, R = .125*Math.pow(Math.sin(Math.PI*Math.min(1, .16+k*.86)), .7), c = [Math.cos(a)*R*.38, .13+k*.80, Math.sin(a)*R*.38]; masse(c, [R*.72, .068, R*.72], 78, .030, 2, [0, c[1]-.03, 0], [R*1.1, .12, R*1.1]); } }
  else if (ess === 'bouleau') { feuillu({ tr: .74, co: .05, r0: .013, ec: [.86,.85,.80], yc: .62, Rh: .23, Rv: .36, nb: 38, b: .30, n: 38, t: .036, ty: 2, pas: 2 }); }
  else if (ess === 'fruitier') { const z = feuillu({ tr: .34, co: .12, r0: .030, ec: [.36,.28,.22], yc: .62, Rh: .40, Rv: .33, nb: 28, b: .38, n: 60, t: .064, ty: 2, plein: 1 }); aut ? fleurit(z, 46, .034, [[.72,.10,.07],[.78,.22,.09]], .9) : fleurit(z, 300, .050, [FLEURS[0], FLEURS[1]], .92); }
  else if (ess === 'pin') { const pts = [], ray = [], a0 = rnd()*TAU, S = .64, li = rr(.05, .11), ec = [.52,.36,.26]; for (let i = 0; i <= 9; i++) { const k = i/9; pts.push([Math.cos(a0)*li*k*k+Math.sin(k*4+a0)*.012, S*k-.012, Math.sin(a0)*li*k*k+Math.cos(k*3.4+a0)*.010]); ray.push(.031-.014*k+(i ? 0 : .010)); } tube(pts, ray, ec, 10);
    const top = pts[9], ce = [top[0], .80, top[2]], or = [.42, .19, .42]; for (let i = 0; i < 11; i++) { const a = i/11*TAU+rr(-.25, .25), d = .37*(i%2 ? .80 : .46)*rr(.92, 1.08), e = [top[0]+Math.cos(a)*d, rr(.85, .92)-d*.10, top[2]+Math.sin(a)*d], b = pts[9-(i%3)]; tube([b, [b[0]*.45+e[0]*.55, b[1]+(e[1]-b[1])*.38, b[2]*.45+e[2]*.55], e], [.0105, .0068, .003], ec, 6); masse([e[0], e[1]+.012, e[2]], [.145, .062, .145], 130, .050, 0, ce, or); } masse([top[0], .925, top[2]], [.24, .070, .24], 290, .052, 0, ce, or); }
  else if (ess === 'sapin') { tube([[0,-.01,0],[0,.5,0],[0,.97,0]], [.020,.012,.002], [.34,.26,.20], 8); const V = 19; for (let v = 0; v < V; v++) { const k = v/(V-1), y = .09+k*.84, R = .30*Math.pow(1-k, .88)+.014, nb = Math.max(4, Math.round(17*(1-k)+5)); for (let b = 0; b < nb; b++) { const a = b/nb*TAU+v*1.3+rr(-.14, .14), L = R*rr(.86, 1.08), np = Math.max(2, Math.round(L/.027)); for (let j = 0; j < np; j++) { const q = (j+.75)/np, d = L*q, w = rr(-.022, .022)*(.4+q); carte([Math.cos(a)*d-Math.sin(a)*w, y+.022-d*.26+q*q*.024, Math.sin(a)*d+Math.cos(a)*w], (.082-.034*k)*rr(.8, 1.2), norm([Math.cos(a)*.8, .55, Math.sin(a)*.8]), teinte(), 3, .22+.76*q*q); } } } for (let i = 0; i < 7; i++) carte([0, .93+i*.009, 0], .030, [0,1,0], teinte(), 3, .9); }
  else if (ess === 'epicea') { tube([[0,-.01,0],[0,.45,0],[0,.975,0]], [.0135,.008,.0012], [.30,.24,.19], 7); const V = 30, l0 = rr(.165, .205); let a0 = rnd()*TAU;
    for (let v = 0; v < V; v++) { const k = v/(V-1), y = .055+Math.pow(k, .93)*.90, R = l0*Math.pow(1-k, .80)*(k < .1 ? .78+2.2*k : 1)+.010, nb = Math.round(5+6*(1-k)); a0 += 1.1;
      for (let b = 0; b < nb; b++) { const tb = teinte().map((q, i) => q*.45+base[i]*ton*.55), a = a0+b/nb*TAU+rr(-.22, .22), L = R*rr(.70, 1.14), yb = y+rr(-.012, .012), pe = .42*k-.52*(1-k)*(1-k)-.10+rr(-.08, .08), np = Math.max(1, Math.round(L/.052));
        for (let j = 0; j < np; j++) { const q = (j+.62)/np, d = L*q, t = Math.max(.019, L/np*.98)*rr(.85, 1.15); for (const e of np > 1 && j < np-1 ? [0, -1, 1] : j ? [0, -.8, .8] : [0]) { const c = a+e*rr(.45, .75), w = e*L*.10*(1.25-q);
          carte([Math.cos(a)*d-Math.sin(a)*w, yb+pe*d*.8+(e ? -.004 : 0), Math.sin(a)*d+Math.cos(a)*w], e ? t*.86 : t, norm([Math.cos(c), pe*.8-.05+(q > .7 ? .12 : 0), Math.sin(c)]), tb, 7, .16+.80*q*q+(e ? 0 : .04)); } } } }
    for (let i = 0; i < 3; i++) carte([0, .955+i*.012, 0], .020, norm([.05, 1, .02*i]), teinte(), 7, .9); }
  else if (ess === 'cypres') { tube([[0,-.01,0],[0,.4,0]], [.016,.010], [.38,.29,.22], 7); for (let i = 0; i < 1900; i++) { const k = Math.pow(rnd(), .85), R = .118*Math.pow(1-k, .55)*Math.min(1, k*8+.42), a = rnd()*TAU, q = Math.sqrt(rr(.35, 1)), bo = 1+.10*Math.sin(a*5+k*17); carte([Math.cos(a)*R*q*bo, .015+k*.965, Math.sin(a)*R*q*bo], .036*rr(.8, 1.25), norm([Math.cos(a), .25, Math.sin(a)]), teinte(), 6, .24+.76*q*q); } }
  else if (ess === 'buisson' || ess === 'fleuri') { const fl = ess === 'fleuri', ce = [0, .42, 0], or = [.50, .56, .50]; for (let i = 0; i < 5; i++) { const a = i*1.257+rnd(); tube([[0,-.02,0],[Math.cos(a)*.12,.2,Math.sin(a)*.12],[Math.cos(a)*.26,.52,Math.sin(a)*.26]], [.016,.011,.004], [.36,.28,.21], 5); }
    for (let i = 0; i < 20; i++) { const y = 1-1.55*(i+.5)/20, q = Math.sqrt(Math.max(0, 1-y*y)), a = i*2.39996, f = rr(.9, 1.1); masse([Math.cos(a)*q*.32*f, .44+y*.34, Math.sin(a)*q*.32*f], [.19, .18, .19], 66, .115, 2, ce, or); } if (fl && !aut) { const c = [FLEURS[(graine|0)%4], FLEURS[0]]; fleurit({ ce, or: [.47, .52, .47] }, 150, .075, c, .95); } else if (fl) fleurit({ ce, or: [.47, .52, .47] }, 60, .05, [[.74,.12,.08]], .9); }
  else if (ess === 'vigne') { tube([[0,-.02,0],[.02,.25,.01],[-.01,.52,0]], [.030,.022,.016], [.34,.27,.21], 5); for (let i = 0; i < 6; i++) masse([-.52+i*.21, .70+rr(-.05, .06), 0], [.17, .25, .19], 34, .105, 1, [0, .68, 0], [.75, .32, .24]); }
  else if (ess === 'touffe') { for (let i = 0; i < 46; i++) { const a = rnd()*TAU, d = Math.sqrt(rnd())*.15, t = rr(.32, .50); carte([Math.cos(a)*d, t*.92, Math.sin(a)*d], t, norm([Math.cos(a)*.5, 1, Math.sin(a)*.5]), teinte(), 4, rr(.6, .95), (i%2 ? 1 : -1)*rr(0, .30)); } for (let i = 0; i < 26; i++) { const a = rnd()*TAU, d = rr(.05, .36), g = rr(.85, 1.1), y = rr(.70, .99); for (let j = 0; j < 3; j++) carte([Math.cos(a)*d*(1+j*.05), y-j*.045, Math.sin(a)*d*(1+j*.05)], .045, [0,1,0], [.60*g,.51*g,.36*g], 6, .9, 0); } }
  else if (ess === 'haie') { const L = Math.max(.6, lon), W = Math.max(.35, Math.min(1.4, .55*h)), x = L/2, z = W/2, e = .07, D = [.26,.34,.16], q = (a, b, c, d, n) => { tri(a, n, b, n, c, n, D); tri(a, n, c, n, d, n, D); }, X = x-e, Z = z-e, Y = h-e;
    q([-X,0,Z],[X,0,Z],[X,Y,Z],[-X,Y,Z],[0,0,1]); q([X,0,-Z],[-X,0,-Z],[-X,Y,-Z],[X,Y,-Z],[0,0,-1]); q([X,0,Z],[X,0,-Z],[X,Y,-Z],[X,Y,Z],[1,0,0]); q([-X,0,-Z],[-X,0,Z],[-X,Y,Z],[-X,Y,-Z],[-1,0,0]); q([-X,Y,Z],[X,Y,Z],[X,Y,-Z],[-X,Y,-Z],[0,1,0]);
    const F = [[L*h, () => [rr(-x, x), rr(0, h), z], [0,.15,1]], [L*h, () => [rr(-x, x), rr(0, h), -z], [0,.15,-1]], [W*h, () => [x, rr(0, h), rr(-z, z)], [1,.15,0]], [W*h, () => [-x, rr(0, h), rr(-z, z)], [-1,.15,0]], [L*W, () => [rr(-x, x), h, rr(-z, z)], [0,1,0]]], tot = F.reduce((a, f) => a+f[0], 0), dens = Math.min(210, 11500/tot);
    for (const [A, pos, n] of F) for (let i = 0; i < A*dens; i++) { const p = pos(), r = rr(-.075, .012); carte([p[0]+n[0]*r, Math.max(.03, p[1]+n[1]*r), p[2]+n[2]*r], rr(.09, .15), norm([n[0]+rr(-.35, .35), n[1]+rr(-.2, .4), n[2]+rr(-.35, .35)]), teinte(), 2, .5+.5*(r+.075)/.087*(.55+.45*p[1]/h)); } }
  else feuillu({ tr: .40, co: .12, r0: .034, ec: [.40,.32,.25], yc: .61, Rh: .41, Rv: .36, nb: 42, b: .33, n: 56, t: .050, ty: 1, plein: 1 });
  // ordre mélangé : n'en dessiner qu'une partie garde la silhouette (niveaux de détail)
  for (let i = C.length-1; i > 0; i--) { const j = rnd()*(i+1)|0; [C[i], C[j]] = [C[j], C[i]]; }
  return { cartes: C, tronc: T };
}
const memo = new Map();
/* modèle partagé : hauteur 1 (à multiplier par la hauteur), sauf la haie, en mètres */
function modele(ess, graine, saison, h, lon) { if (!VERTS[ess]) ess = 'chene'; const haie = ess === 'haie', v = (graine|0)%(haie ? 2 : 6), sa = saison === 'automne' ? 'automne' : 'ete', H = haie ? Math.round(h*20)/20 : 1, L = haie ? Math.round((lon || 3)*10)/10 : 0, cle = [ess, v, sa, H, L].join('|');
  let m = memo.get(cle); if (!m) { m = fabrique(ess, v, sa, H, L); m.cle = cle; m.entier = ess === 'touffe' || ess === 'fougere' || ess === 'oyat'; m.haie = haie; memo.set(cle, m); } return m; }

/* atlas 4 × 2 cases de 256 px : rouge = découpe, vert = nuance propre à chaque feuille */
function atlas() { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 512); g.lineCap = 'round'; s = 77;
  const enc = (a, b) => { const k = `rgb(255,${rr(a, b)|0},0)`; g.fillStyle = g.strokeStyle = k; }, dans = (i, f) => { g.save(); g.beginPath(); g.rect((i%4)*256+3, (i>>2)*256+3, 250, 250); g.clip(); g.translate((i%4)*256+128, (i>>2)*256+128); f(); g.restore(); };
  const feuille = (x, y, a, L, l) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(-L*.1, -l*1.5, L, 0); g.quadraticCurveTo(-L*.1, l*1.5, -L, 0); g.fill(); g.restore(); };
  const ga = k => { let x = 0; for (let i = 0; i < 3; i++) x += rnd(); return (x/1.5-1)*k; }; // répartition en cloche : cœur dense, bord ajouré
  dans(0, () => { for (let i = 0; i < 17; i++) { const x = ga(98), y = ga(98), a = Math.atan2(y, x); for (let j = 0; j < 17; j++) { const b = a+rr(-1.5, 1.5), l = rr(18, 40); enc(60, 235); g.lineWidth = rr(1.5, 2.5); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x+Math.cos(b)*l*.6, y+Math.sin(b)*l*.6, x+Math.cos(b+.15)*l, y+Math.sin(b+.15)*l); g.stroke(); } } });
  dans(1, () => { for (let i = 0; i < 78; i++) { const x = ga(116), y = ga(116); enc(60, 250); feuille(x, y, rnd()*TAU, rr(10, 17), rr(5, 8.5)); } });
  dans(2, () => { for (let i = 0; i < 125; i++) { const x = ga(120), y = ga(120); enc(60, 250); feuille(x, y, rnd()*TAU, rr(6.5, 11.5), rr(3.4, 5.8)); } });
  dans(3, () => { for (let k = 0; k < 15; k++) { const x0 = ga(84), y0 = ga(84), a = Math.atan2(y0, x0)+rr(-.8, .8), L = rr(38, 66), v = rr(0, 60); for (let i = 0; i < 20; i++) { const q = i/20, x = x0+Math.cos(a)*L*(q-.3), y = y0+Math.sin(a)*L*(q-.3); for (const e of [-1, 1]) { const b = a+e*rr(.5, 1), l = (1-q*.5)*rr(8, 15); enc(60+v+q*50, 140+v+q*50); g.lineWidth = rr(1.6, 2.6); g.beginPath(); g.moveTo(x, y); g.lineTo(x+Math.cos(b)*l, y+Math.sin(b)*l); g.stroke(); } } } });
  dans(4, () => { for (let i = 0; i < 60; i++) { const x = rr(-15, 15), b = x/15*rr(.3, 1)*92+rr(-18, 18), H = rr(110, 244), k = `rgb(255,${rr(110, 240)|0},0)`, k0 = 'rgb(255,45,0)', G = g.createLinearGradient(0, 126, 0, 126-H*.55); G.addColorStop(0, k0); G.addColorStop(1, k); g.fillStyle = G; g.beginPath(); g.moveTo(x-1.6, 126); g.quadraticCurveTo(x+b*.15-1.4, 126-H*.62, x+b, 126-H); g.quadraticCurveTo(x+b*.15+1.8, 126-H*.58, x+1.8, 126); g.fill(); } });
  dans(5, () => { for (let i = 0; i < 15; i++) { const x = ga(105), y = ga(105), r = rr(9, 15); for (let p = 0; p < 5; p++) { enc(170, 250); g.beginPath(); g.arc(x+Math.cos(p*1.257)*r*.62, y+Math.sin(p*1.257)*r*.62, r*.46, 0, TAU); g.fill(); } g.fillStyle = 'rgb(255,110,0)'; g.beginPath(); g.arc(x, y, r*.24, 0, TAU); g.fill(); } });
  dans(6, () => { for (let i = 0; i < 110; i++) { const x = ga(98), y = ga(98)+16, L = rr(16, 36); enc(55, 245); g.lineWidth = rr(2.4, 4.4); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x+rr(-7, 7), y-L*.5, x+x*.16+rr(-7, 7), y-L); g.stroke(); } });
  dans(7, () => { /* un axe, des ramilles fines qui laissent passer le jour, des aiguilles courtes : la silhouette se lit en peigne, pas en feuille */
    const aig = (x, y, a, L, f) => { const X = q => x+Math.cos(a)*L*q-Math.sin(a)*q*q*L*.10, Y = q => y+Math.sin(a)*L*q+q*q*L*.07; g.strokeStyle = 'rgb(255,42,0)'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(.5), Y(.5)); g.lineTo(X(.95), Y(.95)); g.stroke();
      for (let i = 0, n = Math.round(L/1.25); i < n; i++) { const q = i/n; for (const e of [-1, 1]) { const b = a+e*rr(.50, 1.0), l = (1-.45*q)*rr(5, 9.5); enc(55+f+q*85, 105+f+q*105); g.lineWidth = rr(1.1, 1.8); g.beginPath(); g.moveTo(X(q), Y(q)); g.lineTo(X(q)+Math.cos(b)*l, Y(q)+Math.sin(b)*l+1); g.stroke(); } } };
    for (let i = 0; i < 12; i++) { const q = i/12, x = -120+q*205, l = (q < .16 ? .62+q*2.4 : 1.05-q*.72)*rr(66, 104); for (const e of [-1, 1]) aig(x+rr(-7, 7), 0, e*rr(.62, .98), l, e > 0 ? -8 : 22); } aig(-124, 0, 0, 244, 22); });
  return c; }

/* ---- faces BPO : objet seul et rendu photo ---- */
const TUILE = ['veg_aiguilles','veg_feuilles','veg_clair','veg_aiguilles','veg_herbes','veg_fleuri','veg_aiguilles','veg_aiguilles'], TUILE_ESS = { chene: 'veg_feuilles', platane: 'veg_feuilles', peuplier: 'veg_feuilles', buisson: 'veg_feuilles', fleuri: 'veg_feuilles', haie: 'veg_feuilles', fruitier: 'veg_feuilles', bouleau: 'veg_clair' };
function faces(ess, h, graine, lon, saison) {
  const m = modele(ess, graine, saison, h, lon), k = m.haie ? 1 : h, out = [], N = Math.min(m.cartes.length, m.haie ? 1500 : 560), G = Math.min(2.1, Math.sqrt(m.cartes.length/N))*1.22, T = m.tronc, a = saison === 'automne' ? '_a' : '';
  for (let i = 0; i < T.length; i += 33) { const V = [], n = []; for (let j = 0; j < 3; j++) { const o = i+j*11; V.push([T[o]*k, T[o+1]*k, T[o+2]*k]); n.push([T[o+3], T[o+4], T[o+5]]); } out.push({ verts: V, n: norm([0,1,2].map(q => n[0][q]+n[1][q]+n[2][q])), vn: n, col: [T[i+6]*255|0, T[i+7]*255|0, T[i+8]*255|0], al: 1 }); }
  s = 4242; for (let i = 0; i < N; i++) { const c = m.cartes[i], ty = c[11]|0, ao = c[11]-ty, n = [c[4], c[5], c[6]], f = norm([n[0]+rr(-.7, .7), n[1]*.6+rr(-.5, .5), n[2]+rr(-.7, .7)]), droit = ty === 4, F = droit ? norm([Math.cos(i*2.4), .06, Math.sin(i*2.4)]) : f, u0 = norm(cross([0,1,0], F)), v0 = cross(F, u0), r = c[7], cr = Math.cos(r), sr = Math.sin(r), u = [0,1,2].map(q => u0[q]*cr+v0[q]*sr), v = [0,1,2].map(q => v0[q]*cr-u0[q]*sr), t = c[3]*k*G;
    let tx = ty === 5 ? 'veg_fleuri' : (ty === 1 || ty === 2) ? TUILE_ESS[ess] || TUILE[ty] : TUILE[ty]; if (tx !== 'veg_aiguilles') tx += a; if (ao < .60) tx += '_s'; const P = (x, y) => [0,1,2].map(q => c[q]*k+u[q]*t*x+v[q]*t*y);
    out.push({ verts: [P(-1,-1), P(1,-1), P(1,1), P(-1,1)], n, vn: [n, n, n, n], col: [96,128,64], al: 1, tex: vegTuile(tx), uv: droit ? [[0,1],[1,1],[1,0],[0,0]] : [[0,0],[1,0],[1,1],[0,1]], veg: 1 }); }
  return out; }
/* `seule` : vrai seulement pendant la construction de l'objet affiché seul. instanceFaces change MODE le temps d'une
   instance : tester MODE ici ferait passer le modèle détaillé dans les scènes et leurs exports. */
let seule = false, enInstance = 0;
function branche() { const f0 = window.vegArbreFaces; if (typeof f0 !== 'function' || f0._volume) return; const f = function (ess, h, graine, lon, saison) { let fin = false; try { fin = window.BPO_VEG_FIN || seule; } catch (e) {} if (fin) try { return faces(ess, h, graine, lon, saison); } catch (e) { console.warn('[végétation]', e); } return f0.apply(this, arguments); }; f._volume = 1; window.vegArbreFaces = f;
  const b0 = window.build; if (typeof b0 === 'function') window.build = function () { const av = seule; seule = MODE === 'vegetation' && !enInstance; try { return b0.apply(this, arguments); } finally { seule = av; } };
  const i0 = window.instanceFaces; if (typeof i0 === 'function') window.instanceFaces = function () { const av = seule; seule = false; enInstance++; try { return i0.apply(this, arguments); } finally { enInstance--; seule = av; } }; }
document.addEventListener('DOMContentLoaded', branche); addEventListener('load', branche); if (document.readyState !== 'loading') branche();
window.BPO_vegetation = { modele, atlas, faces };
})();
