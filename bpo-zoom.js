/* bpo-zoom.js : la molette ne bute plus (29/12/2026)
   AL : « quand on zoom avec la molette ça finit par bloquer, tu peux faire zoom infini ? »
   Chaque cran avançait de 12 % vers un point fixe : une fois dessus, plus rien ne bougeait (à 5 cm en WebGL, à 40 cm au
   peintre logiciel). Loin de ce point, rien ne change. Près de lui, l'œil avance vers ce qui est sous le curseur, d'un pas
   réglé sur sa distance réelle ; tout contre, il le traverse et repart. Deux exceptions. Le sol : l'œil glisse dessus, sinon on
   se retrouve sous terre sans savoir comment en sortir (vidéo d'un utilisateur, 08/08). Et, dans un configurateur, un petit
   objet (un tabouret, une fenêtre) ou la dernière paroi d'un grand : on s'en approche toujours plus, jusqu'à 3 mm, sans passer
   au travers, sinon il ne reste qu'un écran vide.
   Avant une surface qu'on traverse, jamais plus lent qu'avant : le pas d'origine l'emporte dès qu'il est plus grand. Le recul est inchangé. */
(function () { 'use strict';
if (window.BPO_zoom || typeof WGL === 'undefined') return;
let VU = 0; /* avance d'un à chaque géométrie arrivée : on mesure de nouveau */
let PRES = .02; /* en deçà, une surface ne compte plus : l'œil est en train de la passer */
const LOIN = 1e9, G = new WeakMap(), PROD = new Map(), RELIEF = /^(Terrain\b|alt \d)/;
let U = { t: 0, s: 0, d: LOIN, o: null, D: null, n: 0 };
const lis = (f, d) => { try { const v = f(); return v == null ? d : v; } catch (e) { return d; } };
const enScene = () => lis(() => MODE === 'scene', false);
const fv = () => WGL._fv ? WGL._fv() : .95; /* angle vertical de la vue : la focale choisie en scène */
const paquet = p => lis(() => TEX_OBJECTS[p], null);
const estRelief = it => it.mode === 'terrain' || it.mode === 'fabprod' && lis(() => { const D = paquet(it.prod); return !!(D.meta.tgrid || D.groups.some(g => g && RELIEF.test(g.name))); }, false);

/* ---- géométrie : triangles d'un objet dans son repère, gardés d'un geste à l'autre ---- */
/* un produit ou un import : lu dans sa forme compacte, sans fabriquer ses faces. En attendant (ou s'il est énorme), sa boîte. */
function produit(p) { let m = PROD.get(p); const D = paquet(p); if (!D || !D.geo || !D.meta) return null; if (m && m.de === D) return m.P ? m : null;
  m = { de: D, P: null }; PROD.set(p, m); if (PROD.size > 12) PROD.delete(PROD.keys().next().value);
  try { WGL.decodePaquet(D).then(r => { if (r && r.idx && r.idx.length < 9e6) { m.I = r.idx; m.P = r.pos; VU++; } }, () => {}); } catch (e) {} return null; }
function plat(F) { let n = 0; for (const f of F || []) if (f.verts) n += Math.max(0, f.verts.length-2); const A = new Float32Array(9*n); let k = 0;
  for (const f of F || []) { const V = f.verts; if (V) for (let i = 1; i+1 < V.length; i++) for (const p of [V[0], V[i], V[i+1]]) { A[k++] = p[0]; A[k++] = p[1]; A[k++] = p[2]; } } return { P: A, I: null }; }
function regle(it) { const s = it.mode+JSON.stringify(it.params || 0); let g = G.get(it); if (!g || g.s !== s) { g = { s, m: plat(lis(() => scnLocalFaces(it), [])) }; G.set(it, g); } return g.m; }

/* les triangles par paquets de 256, chacun avec sa boîte : un relief en compte des centaines de milliers, un rayon n'en touche que quelques paquets */
const LOT = 768;
function ranges(m) { const P = m.P, I = m.I, n = I ? I.length : P.length/3, B = m.B = new Float32Array(6*Math.ceil(n/LOT)); for (let q = 0, k = 0; q < n; q += LOT, k += 6) { let a = LOIN, b = LOIN, c = LOIN, d = -LOIN, e = -LOIN, f = -LOIN; for (let i = q, z = Math.min(n, q+LOT); i < z; i++) { const j = 3*(I ? I[i] : i), x = P[j], y = P[j+1], w = P[j+2]; if (x < a) a = x; if (x > d) d = x; if (y < b) b = y; if (y > e) e = y; if (w < c) c = w; if (w > f) f = w; } B[k] = a; B[k+1] = b; B[k+2] = c; B[k+3] = d; B[k+4] = e; B[k+5] = f; } return B; }
/* premier triangle sur o + t·D : t, ou max (Möller-Trumbore, sans rien allouer) */
function perce(m, o, D, max) { const B = m.B || ranges(m), n = m.I ? m.I.length : m.P.length/3, i0 = 1/(D[0] || 1e-12), i1 = 1/(D[1] || 1e-12), i2 = 1/(D[2] || 1e-12), E = 1e-3; for (let q = 0, k = 0; q < n; q += LOT, k += 6) { const a = (B[k]-E-o[0])*i0, b = (B[k+3]+E-o[0])*i0, c = (B[k+1]-E-o[1])*i1, d = (B[k+4]+E-o[1])*i1, e = (B[k+2]-E-o[2])*i2, f = (B[k+5]+E-o[2])*i2;
    if (Math.min(Math.max(a, b), Math.max(c, d), Math.max(e, f), max) >= Math.max(Math.min(a, b), Math.min(c, d), Math.min(e, f), 0)) max = lot(m, o, D, max, q, Math.min(n, q+LOT)); } return max; }
function lot(m, o, D, max, i0, n) { const P = m.P, I = m.I, ox = o[0], oy = o[1], oz = o[2], dx = D[0], dy = D[1], dz = D[2]; let best = max;
  for (let i = i0; i+2 < n; i += 3) { const a = 3*(I ? I[i] : i), b = 3*(I ? I[i+1] : i+1), c = 3*(I ? I[i+2] : i+2), ax = P[a], ay = P[a+1], az = P[a+2], ux = P[b]-ax, uy = P[b+1]-ay, uz = P[b+2]-az, vx = P[c]-ax, vy = P[c+1]-ay, vz = P[c+2]-az;
    const px = dy*vz-dz*vy, py = dz*vx-dx*vz, pz = dx*vy-dy*vx, k = ux*px+uy*py+uz*pz; if (k > -1e-12 && k < 1e-12) continue; const sx = ox-ax, sy = oy-ay, sz = oz-az, w = (sx*px+sy*py+sz*pz)/k; if (w < 0 || w > 1) continue;
    const qx = sy*uz-sz*uy, qy = sz*ux-sx*uz, qz = sx*uy-sy*ux, z = (dx*qx+dy*qy+dz*qz)/k; if (z < 0 || w+z > 1) continue; const t = (vx*qx+vy*qy+vz*qz)/k; if (t > PRES && t < best) best = t; } return best; }
/* le rayon dans le repère d'un objet posé (rotation et place de scnModel : t ne change pas) */
const dedans = (M, o, D) => { const x = o[0]-M[12], y = o[1]-M[13], z = o[2]-M[14]; return [[M[0]*x+M[1]*y+M[2]*z, M[4]*x+M[5]*y+M[6]*z, M[8]*x+M[9]*y+M[10]*z], [M[0]*D[0]+M[1]*D[1]+M[2]*D[2], M[4]*D[0]+M[5]*D[1]+M[6]*D[2], M[8]*D[0]+M[9]*D[1]+M[10]*D[2]]]; };
/* une boîte : [entrée, sortie] le long du rayon, ou null */
function boite(b, o, D) { let a = -LOIN, z = LOIN; for (let i = 0; i < 3; i++) { if (Math.abs(D[i]) < 1e-9) { if (o[i] < b[i] || o[i] > b[i+3]) return null; continue; } const p = (b[i]-o[i])/D[i], q = (b[i+3]-o[i])/D[i]; a = Math.max(a, Math.min(p, q)); z = Math.min(z, Math.max(p, q)); } return z > Math.max(a, .02) ? [a, z] : null; }
const boiteDe = it => lis(() => { const B = scnBBox(it), Y = scnYbounds(it), b = [B.x0-.05, Y.mn-.05, B.z0-.05, B.x1+.05, Y.mx+.05, B.z1+.05]; return b.every(isFinite) ? b : null; }, null);
/* distance d'un objet ; e.R borne le pas dans une boîte dont on ne connaît pas encore l'intérieur */
function touche(it, o, D, max, e, p) { if (it.group) { if (p > 8) return max; const [q, d] = dedans(scnModel(it), o, D); for (const c of it.children || []) if (c) max = Math.min(max, touche(c, q, d, max, e, p+1)); return max; }
  const m = it.mode === 'fabprod' ? produit(it.prod) : regle(it); if (m) { const [q, d] = dedans(scnModel(it), o, D); return perce(m, q, d, max); }
  if (p) return max; const b = boiteDe(it), c = b && boite(b, o, D); return c ? Math.min(max, c[0] > .02 ? c[0] : Math.min(c[1], e.R)) : max; }
function objets(o, D, max, e) { let sol = null; for (const it of SCENE.instances || []) { if (!it) continue; const b = it.rotX || it.rotZ ? null : boiteDe(it), c = b && boite(b, o, D); if (b && (!c || c[0] >= max)) continue; const d = lis(() => touche(it, o, D, max, e, 0), max); if (d < max) { max = d; sol = estRelief(it) ? it : null; } } return [max, sol]; }

/* ---- la mesure de ce qu'on regarde : R, la distance sous laquelle le zoom d'origine n'avance plus vraiment ---- */
function echelle() { let b = [LOIN, LOIN, LOIN, -LOIN, -LOIN, -LOIN], y0 = 0; const elargit = c => { for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], c[i]); b[i+3] = Math.max(b[i+3], c[i+3]); } };
  if (enScene()) { for (const it of SCENE.instances || []) { const c = it && !estRelief(it) && boiteDe(it); if (c) elargit(c); } }
  else lis(() => { const t = WGL.txActive && WGL.texModel && WGL.texModel.dim, B = t ? { x: 0, y: t[1]/2, z: 0, w: t[0], h: t[1], d: t[2] } : bpoCadreBoite(DIMS); elargit([B.x-B.w/2, B.y-B.h/2, B.z-B.d/2, B.x+B.w/2, B.y+B.h/2, B.z+B.d/2]); y0 = Math.min(0, b[1]); }, 0);
  const q = b[3] >= b[0] ? Math.hypot(b[3]-b[0], b[4]-b[1], b[5]-b[2])/2 : 3.4, R = Math.max(.05, Math.min(2, .6*q)); return { R, max: enScene() ? 40 : Math.max(R, Math.min(40, 3*q)), y0 }; }
/* sol nu : le relief du décor en scène, le plan de pose ailleurs */
const nu = (x, z, e) => enScene() ? lis(() => BPO_ambiance.sol(x, z), 0) || 0 : e.y0;
function solDevant(o, D, max, e) { const h = t => o[1]+D[1]*t-nu(o[0]+D[0]*t, o[2]+D[2]*t, e); if (h(0) <= 0) return LOIN; if (!enScene()) return D[1] < -1e-6 ? h(0)/-D[1] : LOIN;
  for (let a = 0, t = .1; a < max; a = t, t += Math.max(.12, t*.05)) if (h(t) <= 0) { let b = t; for (let i = 0; i < 14; i++) { const c = (a+b)/2; if (h(c) <= 0) b = c; else a = c; } return b; } return LOIN; }
const visible = (o, D, e) => enScene() ? objets(o, D, e.max, e) : (() => { let m = null; if (WGL.txActive && WGL.texModel) m = produit(WGL.texModel.id); else if (typeof FC !== 'undefined' && FC && FC.length) { if (visible.f !== FC || visible.n !== FC.length) { visible.f = FC; visible.n = FC.length; visible.m = plat(FC); } m = visible.m; } const d = m ? perce(m, o, D, e.max) : e.max; return [d, d < e.max && lis(() => MODE === 'terrain', false) ? m : null]; })();
/* distance devant soi : au centre, et tout autour pour ne pas filer à côté d'un pied de table */
function vise(o, b, D, e) { PRES = enScene() ? .02 : 1e-3; let [d, sol] = visible(o, D, e); const c0 = d, s = solDevant(o, D, Math.min(d, e.max), e); if (s < d) { d = s; sol = 1; }
  for (const [x, y] of [[.08, 0], [-.08, 0], [0, .08], [0, -.08]]) { const c = visible(o, [0, 1, 2].map(i => D[i]+b.right[i]*x+b.up[i]*y), Object.assign({}, e, { max: d })); if (c[0] < d*.98 && !c[1]) { d = c[0]; sol = null; } }
  /* un petit objet visé en plein : on le garde devant soi. Au-delà de 2,30 m (voiture, véranda, immeuble), on traverse tant qu'il y a quelque chose à voir derrière */
  const z = c0+e.R, tient = !enScene() && !sol && c0 < e.max && c0 <= 1.3*d && (e.R < .7 || visible([0, 1, 2].map(i => o[i]+D[i]*z), D, e)[0] >= e.max); return { d, sol, tient }; }
/* hauteur du sol à l'aplomb d'un point */
function terre(x, z, sol, e) { let h = nu(x, z, e); if (sol && sol !== 1) { const o = [x, 5000, z], D = [0, -1, 0], t = lis(() => sol.P ? perce(sol, o, D, LOIN) : touche(sol, o, D, LOIN, e, 0), LOIN); if (t < LOIN) h = sol.P ? 5000-t : Math.max(h, 5000-t); } return h; }

/* ---- un cran vers l'avant ----
   C : la caméra (r, tx, ty, tz) ; o : l'œil ; b : ses axes ; D : le rayon du curseur, d'une profondeur 1 ; nr : le rayon qu'aurait donné
   le zoom d'origine ; f : la part de distance franchie ; k : moins de 1 quand les événements se bousculent. Rend false s'il n'y a rien à changer. */
function avance(C, o, b, D, nr, f, k, min) { const e = echelle(), t = performance.now(), F = b.fwd, s0 = C.r-nr, loin = !(nr < e.R), rien = () => { U.o = null; U.t = t; U.s = s0; U.n = 0; U.tient = false; return false; };
  if (!enScene() && WGL.txActive && WGL.texModel) produit(WGL.texModel.id); /* demandé de loin, prêt de près */
  if (!D.every(isFinite) || loin && (enScene() || C.r > 8*e.R)) return rien();
  const suite = U.o && U.vu === VU && t-U.t < 1500 && Math.hypot(o[0]-U.o[0], o[1]-U.o[1], o[2]-U.o[2]) < 2e-3 && Math.hypot(D[0]-U.D[0], D[1]-U.D[1], D[2]-U.D[2]) < 1e-4;
  if (!suite || U.d < .4*U.d0) { const v = vise(o, b, D, e); U.d = U.d0 = v.d; U.sol = v.sol; U.tient = v.tient; U.vu = VU; }
  if (loin && !(U.tient && s0 > 1.5*f*U.d)) return rien(); /* rien ne change tant que la surface est loin */
  /* tout contre une paroi, un pas court (4 cm devant une maison) pour la regarder de près ; si l'on insiste, il grandit et on passe */
  let s = f*U.d, pas = (U.sol ? f : .02)*e.R; if (t-U.t < 500) s = Math.min(s, Math.max(1.35*U.s, f*e.R)); else U.n = 0; if (s < pas*1.5) U.n++; pas *= Math.min(U.sol ? 3 : 10, Math.pow(1.22, Math.max(0, U.n-3))); s = Math.max(s, pas)*k;
  if (U.tient) s = Math.max(0, Math.min(Math.max(f*U.d, Math.min(s0, 1.5*f*U.d))*k, U.d-min));
  const vieux = !U.tient && s0 >= s; if (vieux) s = s0; const n = [0, 1, 2].map(i => o[i]+D[i]*s), a0 = o[1]-terre(o[0], o[2], U.sol, e);
  let bute = false; if (a0 > 0) { const h = terre(n[0], n[2], U.sol, e)+Math.min(.15*e.R, a0); if (n[1] < h) { n[1] = h; bute = true; } }
  U.t = t; U.s = s/k; U.D = D; U.o = n; U.d -= s; if (vieux && !bute) return false;
  const r = U.tient ? Math.max(.05, Math.min(C.r-s, 3*U.d)) : Math.max(vieux ? nr : Math.max(.05, Math.min(nr, e.R)), Math.min(U.d, e.R)); C.r = U.r = r; C.tx = n[0]+F[0]*r; C.ty = n[1]+F[1]*r; C.tz = n[2]+F[2]*r; return true; }

/* ---- WebGL : scène, configurateurs, rendu photo ---- */
const origine = WGL.wheelZoom; let der = 0;
WGL.wheelZoom = function (dy, mx, my, h) { const t = performance.now(), k = Math.max(.3, Math.min(1, (t-der)/24)); der = t; /* un pavé tactile envoie soixante crans par seconde */
  try { if (dy < 0 && !ORTHO && !(window.BPO_mobile && BPO_mobile.enMarche())) { const c = WGL.cam, b = WGL.camBasis(), q = 2*Math.tan(fv()/2)/Math.max(1, h), F = b.fwd, D = [0, 1, 2].map(i => F[i]+b.right[i]*mx*q-b.up[i]*my*q), T = [c.tx || 0, c.ty || 0, c.tz || 0], f = Math.exp(-.12);
    if (avance(c, T.map((v, i) => v-F[i]*c.r), b, D, Math.max(.05, c.r*f), 1-f, k, .003)) return; } } catch (e) { console.warn('[zoom]', e); }
  return origine.apply(this, arguments); };
/* ---- au doigt (01/01/2027, AL : « sur l'iPhone, avec les deux doigts, je ne peux pas zoomer à fond ») ----
   q : écart des doigts rapporté au précédent ; au-dessus de 1, on avance comme à la molette, sans butée. Les petits mouvements s'ajoutent :
   un geste envoie jusqu'à 120 événements par seconde, et chaque avance mesure la distance devant soi. */
let reste = 1, derP = 0;
WGL.pinchZoom = function (q, mx, my, h) { if (!(q > 0) || !isFinite(q)) return; const t = performance.now(); if (t-derP > 250) reste = 1; derP = t; const c = WGL.cam;
  reste *= q; if (reste > 1 && reste < 1.025 && c.r < 3) return; const z = Math.max(.5, Math.min(2, reste)); reste = 1;
  const nr = Math.max(.05, Math.min(4e3, c.r/z)), b = WGL.camBasis(), g = 2*Math.tan(fv()/2)/Math.max(1, h);
  try { if (z > 1 && !ORTHO && !(window.BPO_mobile && BPO_mobile.enMarche())) { const F = b.fwd, D = [0, 1, 2].map(i => F[i]+b.right[i]*mx*g-b.up[i]*my*g), T = [c.tx || 0, c.ty || 0, c.tz || 0], f = 1-Math.exp(-.12);
    if (avance(c, T.map((v, i) => v-F[i]*c.r), b, D, nr, f, Math.min(3, (1-1/z)/f), .003)) return; } } catch (e) { console.warn('[zoom]', e); }
  const k = g*(c.r-nr); ['tx', 'ty', 'tz'].forEach((n, i) => { c[n] = (c[n] || 0)+b.right[i]*mx*k-b.up[i]*my*k; }); c.r = nr; };
/* le plan de coupe proche est à 2 cm : il recule avec l'œil quand on est le nez sur un petit objet, et revient dès qu'on s'éloigne */
const coupe = WGL._near; if (coupe) WGL._near = function (c) { const n = coupe.apply(this, arguments); return U.tient && c && !enScene() ? Math.min(n, Math.max(8e-4, .3*(U.d+Math.max(0, c.r-U.r)))) : n; };
/* ---- le peintre logiciel (vue en perspective) : x, y du curseur en profondeur 1 ; p : la part franchie ---- */
function peintre(c, cam, x, y, p) { try { const T = [c.tx || 0, c.ty || 0, c.tz || 0], F = cam.fwd, o = [cam.ex, cam.ey, cam.ez]; if (Math.abs(Math.hypot(T[0]-o[0], T[1]-o[1], T[2]-o[2])-c.r) > 1e-3*c.r) return false; /* tracé en cours : la vue est un plan */
    return avance(c, o, cam, [0, 1, 2].map(i => F[i]+cam.right[i]*x+cam.up[i]*y), Math.max(.05, c.r*(1-p)), p, 1, .03); } catch (e) { console.warn('[zoom]', e); return false; } }
/* profondeur, le long du regard, de ce qui est sous le point (mx, my) compté du centre d'une vue haute de h ; null si rien */
function distance(mx, my, h) { const C = WGL.cam, b = WGL.camBasis(), q = 2*Math.tan(fv()/2)/Math.max(1, h), F = b.fwd, D = [0, 1, 2].map(i => F[i]+b.right[i]*mx*q-b.up[i]*my*q), o = [C.tx || 0, C.ty || 0, C.tz || 0].map((v, i) => v-F[i]*C.r), e = echelle(); PRES = .02; e.max = 3000;
  const d = visible(o, D, e)[0], s = solDevant(o, D, Math.min(d, e.max), e), m = Math.min(d, s); return m < e.max ? m : null; }
window.BPO_zoom = { peintre, echelle, distance, vue: () => U };
})();
