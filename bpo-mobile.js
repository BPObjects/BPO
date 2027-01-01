/* ============================================================================
   BPO — interface téléphone et gestes au doigt
   ----------------------------------------------------------------------------
   Portrait étroit (≤ 760 px) ou téléphone en paysage : la 3D prend l'écran,
   une barre d'onglets en bas ouvre les panneaux EXISTANTS en feuilles.
   Rien n'est dupliqué : catalogue (#sidebar), paramètres et scène (#panel),
   bibliothèque (#libPanel) restent les mêmes éléments, seulement replacés par
   la classe `tel` posée sur <html>. Sur ordinateur ce fichier n'agit pas,
   sauf les gestes tactiles, utiles aussi sur tablette.
   ============================================================================ */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_mobile) return;
const $ = i => document.getElementById(i), R = document.documentElement;
const EN = { 'Catalogue': 'Catalogue', 'Scène': 'Scene', 'Réglages': 'Settings', 'Biblio': 'Library', 'Plus': 'More', 'Ma bibliothèque': 'My library', 'Rendu photo': 'Photo render', 'Demander à BPO': 'Ask BPO', 'Mise en page': 'Layout', 'Quatre vues': 'Four views', 'Thème clair ou sombre': 'Light or dark theme', 'Préférences': 'Preferences', 'Tutoriels': 'Tutorials', 'Moulinette 3D': 'Moulinette 3D', 'Mon compte': 'My account', 'À propos': 'About', 'Langue': 'Language', 'Fermer': 'Close', 'Agrandir ou réduire le panneau': 'Resize panel', 'Recentrer': 'Recentre', 'Se déplacer': 'Move around', 'Quitter la marche': 'Exit', 'À pied': 'Walk', 'Libre': 'Free', 'Monter': 'Up', 'Descendre': 'Down', 'Pousse le bonhomme pour marcher. Glisse ailleurs pour regarder.': 'Push the figure to walk. Drag elsewhere to look around.' };
const tr = s => { try { if (LANG === 'fr') return s; const t = typeof trI18N === 'function' ? trI18N(s) : 0; return t && t !== s ? t : EN[s] || s; } catch (e) { return s; } };

/* ======================= gestes ======================= */
/* En Scène, #gizov n'écoute que la souris. Règle au doigt : un objet déjà sélectionné se déplace
   par ses poignées ou en le glissant ; glisser ailleurs tourne la vue, un appui bref sélectionne, un appui long ouvre le menu contextuel. */
let G = null;
const redessine = () => { try { if (MODE === 'scene') scnRenderRAF(); else WGL.render(); } catch (e) {} };
const souris = (n, x, y, cible, b = 0) => cible.dispatchEvent(new MouseEvent(n, { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: b, buttons: n === 'mouseup' ? 0 : 1 }));
function poignee(x, y) { const r = $('gizov').getBoundingClientRect(), mx = x-r.left, my = y-r.top; let best = null, bd = 27; const vois = (a, b) => { if (a == null || b == null) return; const d = Math.hypot(a-mx, b-my); if (d < bd) { bd = d; best = [a+r.left, b+r.top]; } };
  try { for (const g of SCN_GIZS || []) { vois(g.vx, g.vy); vois(g.rx, g.ry); vois(g.rxX, g.ryX); vois(g.rxZ, g.ryZ); vois(g.px, g.py); } for (const l of SCN_LIGHT_HITS || []) { vois(l.sx, l.sy); vois(l.hx, l.hy); } if (SCN_PEDIT && SCN_PEDIT.hits) for (const h of SCN_PEDIT.hits) h && vois(h.x, h.y); } catch (e) {} 
  try { if (!best && PLAT_GIZ && PLAT_GIZ.ctx === 'scene' && platGizHitAt({ x: mx, y: my })) best = [x, y]; } catch (e) {} return best; }
/* personnage qui marche, véhicule en route : il n'est plus dans la boîte de sa place enregistrée */
const enRoute = it => { try { return !!(window.BPO_hanim && BPO_hanim.cle(it) || window.BPO_roule && BPO_roule.actif(it)); } catch (e) { return false; } };
/* objet réellement touché : rayon de l'œil contre les faces des objets de la scène */
let viseLoin = 1e9;
function vise(x, y, seuls) { try { const v = wglVP(), q = $('gizov').getBoundingClientRect(), n = a => { const l = Math.hypot(...a) || 1; return a.map(k => k/l); }, X = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]], S = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2], D = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
    const o = v.eye, f = n(D(v.tgt, o)), d0 = n([-f[2], 0, f[0]]), u = X(d0, f), t = Math.tan(v.fov/2), a = ((x-q.left)/v.W*2-1)*t*v.as, b = (1-(y-q.top)/v.H*2)*t, d = f.map((k, i) => k+d0[i]*a+u[i]*b); let best = -1, bt = 1e9;
    SCENE.instances.forEach((it, i) => { if (seuls && !seuls.includes(i)) return; let B, Y; try { B = scnBBox(it); Y = scnYbounds(it); } catch (e) { return; } if (!it.rotX && !it.rotZ && !enRoute(it)) { let t0 = 0, t1 = bt; for (const [k, m, M1] of [[0, B.x0, B.x1], [1, Y.mn, Y.mx], [2, B.z0, B.z1]]) { const p = (m-.05-o[k])/(d[k] || 1e-9), r = (M1+.05-o[k])/(d[k] || 1e-9); t0 = Math.max(t0, Math.min(p, r)); t1 = Math.min(t1, Math.max(p, r)); } if (t0 > t1) return; }
      let F; try { F = instanceFaces(it); } catch (e) { return; } for (const g of F || []) { const V = g.verts; if (!V) continue; for (let j = 1; j+1 < V.length; j++) { const e1 = D(V[j], V[0]), e2 = D(V[j+1], V[0]), P = X(d, e2), k = S(e1, P); if (Math.abs(k) < 1e-12) continue; const T = D(o, V[0]), w = S(T, P)/k; if (w < 0 || w > 1) continue; const Q = X(T, e1), z = S(d, Q)/k; if (z < 0 || w+z > 1) continue; const h = S(e2, Q)/k; if (h > .02 && h < bt) { bt = h; best = i; } } } }); viseLoin = bt; return best; } catch (e) { return -1; } }
const special = () => { try { return !!(PLAT_GIZ || PLAT_POINTAGE || VEG_PLANT || SCN_PEDIT); } catch (e) { return true; } };
/* un objet qui remplit l'écran (la maison où l'on se trouve) ne se glisse pas : la vue ne tournerait plus */
function immense(i) { try { const it = SCENE.instances[i], B = scnBBox(it), Y = scnYbounds(it), v = wglVP(); let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const x of [B.x0, B.x1]) for (const y of [Y.mn, Y.mx]) for (const z of [B.z0, B.z1]) { const p = wglProjPt(v, [x, y, z]); if (!p) return true; a = Math.min(a, p.x); b = Math.max(b, p.x); c = Math.min(c, p.y); d = Math.max(d, p.y); } const k = (m, M1, L) => (Math.min(L, M1)-Math.max(0, m))/L; return k(a, b, v.W) > .9 && k(c, d, v.H) > .5; } catch (e) { return true; } }
/* saisit l'objet i comme le ferait la souris sur sa poignée centrale : aimantation, annulation et groupe suivent */
function saisit(i) { let g0, l0; try { const it = SCENE.instances[i], p = wglProjPt(wglVP(), [it.x/100, (it.y || 0)/100, it.z/100]), r = $('gizov').getBoundingClientRect(); if (!p) return null; g0 = SCN_GIZS; l0 = SCN_LIGHT_HITS; SCN_GIZS = [{ idx: i, px: p.x, py: p.y }]; SCN_LIGHT_HITS = []; souris('mousedown', p.x+r.left, p.y+r.top, $('gizov')); SCN_LIGHT_HITS = l0; return [p.x+r.left, p.y+r.top]; } catch (e) { if (g0) { SCN_GIZS = g0; SCN_LIGHT_HITS = l0; } return null; } }
/* appui bref : sélectionne l'objet touché, où qu'on le touche */
function choisit(x, y) { const i = special() ? -1 : vise(x, y); if (i < 0) return false; if (!scnSelIs(i)) { scnSelSingle(i); try { buildSceneUI(); } catch (e) {} } try { drawGizov(); } catch (e) {} DIRTY = true; return true; }
/* appui bref dans le vide (ciel, décor) : désélectionne, comme Échap au clavier */
function deselectionne() { scnSelClear(); try { buildSceneUI(); } catch (e) {} try { drawGizov(); } catch (e) {} DIRTY = true; }
const deux = t => ({ x: (t[0].clientX+t[1].clientX)/2, y: (t[0].clientY+t[1].clientY)/2, d: Math.hypot(t[0].clientX-t[1].clientX, t[0].clientY-t[1].clientY) || 1 });
const enGL = c => { try { return (c === $('gizov') && MODE === 'scene' || c === $('glcv')) && (WGL.gActive || WGL.txActive); } catch (e) { return false; } };
/* bilan « Surfaces de plancher » : dessiné dans #cv, où BPO annule les clics au doigt. Un appui bref sur son titre le replie. */
let ap = null; const CLE_SDP = 'bpo_bilan_ouvert';
function appuiBilan(x, y) { try { const r = $('cv').getBoundingClientRect(), mx = x-r.left, my = y-r.top; for (const h of SDP_HITS) if (mx >= h.x-12 && mx <= h.x+h.w+12 && my >= h.y-10 && my <= h.y+h.h+14) { SDP_OPEN = !SDP_OPEN; DIRTY = true; try { localStorage.setItem(CLE_SDP, SDP_OPEN ? '1' : '0'); } catch (e) {} return true; } } catch (e) {} return false; }
function touche(e) {
  if (M && enGL(e.target)) return regard(e, 'debut');
  ap = e.target === $('cv') && e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null;
  if (!enGL(e.target)) return; const T = e.touches, sc = e.target === $('gizov');
  if (T.length === 2) { if (G && G.m === 'poignee') souris('mouseup', G.x, G.y, window); G = Object.assign({ m: 'deux', natif: !sc }, deux(T)); /* #glcv gère déjà son pincement */ e.preventDefault(); return; }
  if (T.length !== 1 || !sc) return; e.preventDefault(); const x = T[0].clientX, y = T[0].clientY, p = poignee(x, y);
  /* sur l'objet sélectionné, une poignée doit être visée de près, sinon c'est l'objet qu'on glisse */
  let corps = false; if (p && Math.hypot(p[0]-x, p[1]-y) > 13 && !special()) { const i = vise(x, y, scnSel()); corps = i >= 0 && !immense(i); }
  if (p && !corps) { G = { m: 'poignee', dx: p[0]-x, dy: p[1]-y, x: p[0], y: p[1], tap: Math.hypot(p[0]-x, p[1]-y) > 13 ? [x, y] : null }; souris('mousedown', p[0], p[1], $('gizov')); return; }
  G = { m: 'orbite', x0: x, y0: y, x, y, t: e.timeStamp, bouge: false };
}
function glisse(e) {
  if (M) return enGL(e.target) ? regard(e) : undefined;
  if (ap && Math.hypot(e.touches[0].clientX-ap[0], e.touches[0].clientY-ap[1]) > 8) ap = null;
  if (!G) return; const T = e.touches; e.preventDefault();
  if (G.m === 'deux' && T.length >= 2) { if (G.natif) return; const n = deux(T), c = WGL.cam, h = ($('vp').clientHeight || 600); WGL.pan(n.x-G.x, n.y-G.y, h); if (WGL.pinchZoom) { const rc = $('vp').getBoundingClientRect(); WGL.pinchZoom(n.d/G.d, n.x-rc.left-rc.width/2, n.y-rc.top-rc.height/2, h); } else c.r = Math.max(.05, Math.min(4000, c.r*G.d/n.d)); G.x = n.x; G.y = n.y; G.d = n.d; redessine(); return; }
  if (T.length !== 1) return; const x = T[0].clientX, y = T[0].clientY;
  if (G.m === 'poignee') { if (G.tap) { if (Math.hypot(x-G.tap[0], y-G.tap[1]) < 7) return; G.tap = null; } G.x = x+G.dx; G.y = y+G.dy; souris('mousemove', G.x, G.y, window); return; }
  if (G.m !== 'orbite') return; if (!G.bouge && Math.hypot(x-G.x0, y-G.y0) < 7) return; if (!G.bouge) { G.bouge = true;
    if (!special() && scnSel().length && vise(G.x0, G.y0, scnSel()) >= 0) { const i = vise(G.x0, G.y0); if (i >= 0 && scnSel().includes(i) && !immense(i)) { const p = saisit(i); if (p) { G = { m: 'poignee', dx: p[0]-G.x0, dy: p[1]-G.y0, x: p[0], y: p[1] }; return; } } }
    G.x = x; G.y = y; return; }
  const c = WGL.cam; c.th -= (x-G.x)*.0075; c.ph = Math.max(.15, Math.min(2.9, c.ph-(y-G.y)*.0065)); G.x = x; G.y = y; redessine();
}
function leve(e) {
  if (M) { if (!e.targetTouches.length) M.o = null; return; }
  if (ap && e.type === 'touchend' && !e.touches.length) appuiBilan(ap[0], ap[1]); ap = null;
  if (!G) return;
  if (G.m === 'poignee') { souris('mouseup', G.x, G.y, window); if (G.tap && e.type === 'touchend') choisit(G.tap[0], G.tap[1]); }
  else if (G.m === 'orbite' && !G.bouge && e.type === 'touchend' && e.timeStamp-G.t > 550) $('gizov').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, view: window, clientX: G.x0, clientY: G.y0, button: 2 }));
  else if (G.m === 'orbite' && !G.bouge && e.type === 'touchend') { const z = $('gizov'); if (choisit(G.x0, G.y0)) { G = null; redessine(); return; } const av = special() ? '' : scnSel().join(); souris('mousedown', G.x0, G.y0, z); souris('mouseup', G.x0, G.y0, window); if (av && scnSel().join() === av) deselectionne(); redessine(); }
  // un doigt levé après un pincement : on attend le suivant, sans saut de la vue
  G = e.touches.length ? { m: 'fini' } : null; if (!G) redessine();
}
function gestes() { const v = $('vp'); if (!v || v._gestes) return; v._gestes = 1; v.addEventListener('touchstart', touche, { passive: false }); v.addEventListener('touchmove', glisse, { passive: false }); v.addEventListener('touchend', leve); v.addEventListener('touchcancel', leve);
  // à deux doigts, l'orbite native de #glcv ne doit pas s'en mêler
  addEventListener('pointermove', e => { if (G && G.m !== 'orbite' && e.pointerType === 'touch' && e.target === $('glcv')) e.stopImmediatePropagation(); }, true); }

/* ======================= marche au joystick ======================= */
/* Écran tactile, mode Scène : le bonhomme est la manette. Un pouce le pousse pour marcher, l'autre doigt regarde autour.
   Les pieds suivent les sols, escaliers et terrains des objets ; l'eau est portée ; les murs se traversent.
   (28/12/2026, AL : « fais suivre le sol ») À la souris et au clavier aussi (M.pc) : « Se déplacer » volait dans l'axe du regard et passait
   sous terre. Flèches pour marcher, glisser pour regarder, Espace pour s'envoler ; sans joystick, et la vue reste où on la quitte. */
const HY = 1.65; let M = null;
const tactile = () => tel() || matchMedia('(pointer:coarse)').matches;
/* sols de la scène : triangles proches de l'horizontale. (28/12/2026) Chacun est rangé dans des cases à sa taille (1, 2, 4… m), donc dans quatre
   au plus : avec des cases de 1 m, un relief de 2 km en remplissait 18 millions. Tableaux compacts, chaînés par case ; deux cases qui tombent au
   même endroit ne gênent pas, chaque triangle vérifie lui-même s'il est sous le point.
   Un terrain figé et un bâtiment importé sont des « fabprod », comme les meubles des marques, et la marche les ignorait tous : on traversait le
   relief. Ils sont lus dans leur géométrie compacte, sans fabriquer leurs faces ; les meubles restent ignorés, y compris dans un groupe.
   La surface d'un terrain est repérée (G = 1) : on ne passe pas dessous ; l'eau aussi (G = 2), que les personnages traversent jusqu'au fond. Les bâtiments OSM figés avec lui sont des toits comme les autres. */
const PASSE = /^(vegetation|arbre|humain|animalvif|personnage|furn|cuisine|sanitaire|vehicule|meuble)$/, SURFACE = /^(Terrain\b|alt \d)/, DECOR = /^(Socle|Courbes de niveau|Maille|Plan \(drapé\)|Plateformes|Pied de talus)/, LUS = new Map(), VIDE = { niv: [] }, NMAX = 1e6;
const objet = p => { try { return TEX_OBJECTS[p] || null; } catch (e) { return null; } }, relief = p => { const D = objet(p); return !!(D && (D.meta && D.meta.tgrid || (D.groups || []).some(g => g && SURFACE.test(g.name)))); };
const porteur = p => { if (relief(p)) return true; const D = objet(p), b = D && D.meta && D.meta.bb; return !!(b && /^imp_/.test(p) && [b[3]-b[0], b[4]-b[1], b[5]-b[2]].sort((a, c) => c-a)[1] >= 2); };
function lit(p) { const D = objet(p); let o = LUS.get(p); if (!D || !D.geo) return null; if (o && o.geo === D.geo) return o; o = { geo: D.geo, P: null, I: null, q: [] }; LUS.set(p, o);
  try { o.att = BPO_import._gunzip(D.geo).then(r => { const g = BPO_import._core.dequantize(r, D.meta); o.q = parts(D, g.pos, g.idx); o.I = g.idx; o.P = g.pos; }).catch(() => { o.P = o.I = []; }).then(() => { if (M) M.refait = 1; }); } catch (e) { o.P = o.I = []; } return o; }
/* morceaux où l'on marche : [début, fin, terrain]. Un relief se reconnaît à sa grille ; sinon à sa forme : une seule épaisseur sur son emprise, et
   un nom de terrain ou plus de 50 m de côté (un import sans nom de morceau s'appelle « Terrain » par défaut, même si c'est une maison) */
function parts(D, P, I) { const G = (D.groups || []).filter(g => g && g.count > 0), S = G.filter(g => SURFACE.test(g.name)), b = D.meta.bb, X = b[3]-b[0], Z = b[5]-b[2], tout = [{ start: 0, count: I.length }];
  const mince = L => { let A = 0; for (const g of L) for (let i = g.start; i+2 < g.start+g.count; i += 3) { const a = 3*I[i], c = 3*I[i+1], d = 3*I[i+2]; A += Math.abs((P[c]-P[a])*(P[d+2]-P[a+2])-(P[d]-P[a])*(P[c+2]-P[a+2]))/2; } return A > .1*X*Z && A < 1.15*X*Z; };
  if (S.length && (D.meta.tgrid || mince(S))) return G.filter(g => !DECOR.test(g.name)).map(g => [g.start, g.start+g.count, +SURFACE.test(g.name)]);
  return [[0, I.length, +!!(D.meta.tgrid && G.length < 2 || !S.length && Math.min(X, Z) >= 50 && mince(tout))]]; }
/* ce qui reste à lire avant de partir : sans le relief, on partirait dessous */
function aLire() { const L = [], va = l => { for (const i of l || []) if (i && i.group) va(i.children); else if (i && i.mode === 'fabprod' && porteur(i.prod)) { const o = lit(i.prod); if (o && !o.P) L.push(o.att); } }; try { va(SCENE.instances); } catch (e) {} return L; }
const cle = (L, x, z) => (Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ Math.imul(L+1, 83492791)) & 262143;
function sols() { let T = new Float32Array(9*4096), G = new Uint8Array(4096), qui = new Int32Array(12288), suiv = new Int32Array(12288), n = 0, m = 0; const H = new Int32Array(262144).fill(-1), vu = [], grand = a => { const b = new a.constructor(a.length*2); b.set(a); return b; }, tg = i => i && i.mode === 'fabprod' && relief(i.prod) ? 1 : 0;
  const pose = (ax, ay, az, bx, by, bz, cx, cy, cz, g) => { const ux = bx-ax, uy = by-ay, uz = bz-az, vx = cx-ax, vy = cy-ay, vz = cz-az, nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx, l = Math.sqrt(nx*nx+ny*ny+nz*nz); if (!(l > 0) || Math.abs(ny) < (g === 1 ? .05 : .55)*l) return; /* une falaise reste un sol */
    const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz), s = Math.max(x1-x0, z1-z0); if (!(s < 1e6)) return; const L = s <= 1 ? 0 : Math.ceil(Math.log2(s)), k = 1/2**L; vu[L] = 1;
    if (n === G.length) { T = grand(T); G = grand(G); } T[9*n] = ax; T[9*n+1] = ay; T[9*n+2] = az; T[9*n+3] = bx; T[9*n+4] = by; T[9*n+5] = bz; T[9*n+6] = cx; T[9*n+7] = cy; T[9*n+8] = cz; G[n] = g; if (m+9 > qui.length) { qui = grand(qui); suiv = grand(suiv); }
    for (let x = Math.floor(x0*k), X = Math.floor(x1*k); x <= X; x++) for (let z = Math.floor(z0*k), Z = Math.floor(z1*k); z <= Z; z++) { const c = cle(L, x, z); qui[m] = n; suiv[m] = H[c]; H[c] = m++; } n++; };
  const va = (l, A, p) => { for (const it of [...l || []].sort((a, b) => tg(b)-tg(a))) { if (!it || n >= NMAX) continue; const q = scnModel(it); let m = q; if (A) { m = new Float64Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) m[4*i+j] = A[j]*q[4*i]+A[4+j]*q[4*i+1]+A[8+j]*q[4*i+2]+A[12+j]*q[4*i+3]; }
      const place = m => { const x = (a, b, c) => m[0]*a+m[4]*b+m[8]*c+m[12], y = (a, b, c) => m[1]*a+m[5]*b+m[9]*c+m[13], z = (a, b, c) => m[2]*a+m[6]*b+m[10]*c+m[14]; return (a, b, c, d, e, f, g, h, i, t) => pose(x(a, b, c), y(a, b, c), z(a, b, c), x(d, e, f), y(d, e, f), z(d, e, f), x(g, h, i), y(g, h, i), z(g, h, i), t); };
      if (it.group) { if (p < 8) va(it.children, m, p+1); continue; } if (PASSE.test(it.mode)) continue;
      if (it.mode === 'fabprod') { const o = porteur(it.prod) && lit(it.prod); if (!o || !o.P) continue; const P = o.P, I = o.I, tri = place(m); for (const [d, f, t] of [...o.q].sort((a, b) => b[2]-a[2])) for (let i = d; i+2 < f && n < NMAX; i += 3) { const a = 3*I[i], b = 3*I[i+1], c = 3*I[i+2]; tri(P[a], P[a+1], P[a+2], P[b], P[b+1], P[b+2], P[c], P[c+1], P[c+2], t); } continue; }
      let fs; try { fs = instanceFaces(it); } catch (e) { continue; } const tri = A ? place(A) : pose; /* ces faces sont déjà posées dans la scène */ for (const f of fs || []) { const V = f.verts; if (!V || V.length < 3 || f.veg || f.opq || !f.n || !A && Math.abs(f.n[1]) < .55) continue; const a = V[0], e = f.al < .98 && f.n[1] > .9 && f.col && f.col[2] > f.col[0]+8 ? 2 : 0; for (let i = 1; i+1 < V.length && n < NMAX; i++) { const b = V[i], c = V[i+1]; tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], e); } } } };
  va(SCENE.instances, null, 0); return { T, G, qui, suiv, H, niv: Object.keys(vu).map(Number), n, m }; }
/* plus haut sol sous le point, à la hauteur max ou plus bas ; terre : la surface des terrains seulement. solSous.t : le triangle qui porte */
function solSous(x, z, max, terre) { let h = max >= 0 ? 0 : -1e9; const { T, G, qui, suiv, H, niv } = M.s; solSous.t = -1;
  for (const L of niv) { const k = 1/2**L; for (let e = H[cle(L, Math.floor(x*k), Math.floor(z*k))]; e >= 0; e = suiv[e]) { const t = qui[e], i = 9*t; if (terre && G[t] !== 1) continue; const cx = T[i+6], cz = T[i+8], ax = T[i]-cx, az = T[i+2]-cz, bx = T[i+3]-cx, bz = T[i+5]-cz, d = bz*ax-bx*az; if (Math.abs(d) < 1e-9) continue;
    const u = (bz*(x-cx)-bx*(z-cz))/d, v = (ax*(z-cz)-az*(x-cx))/d; if (u < -.001 || v < -.001 || u+v > 1.001) continue; const y = u*T[i+1]+v*T[i+4]+(1-u-v)*T[i+7]; if (y <= max && y > h) { h = y; solSous.t = t; } } } return h > -1e8 ? h : 0; }
/* le pas suivant, depuis des pieds à la hauteur p : une marche de 38 cm au plus se monte, le reste se descend. Sous un terrain, on ne reste que sur un
   vrai plancher (un sous-sol, un tunnel) ; sinon on est remonté à sa surface. */
function pasSous(x, z, p) { const T = solSous(x, z, 1e9, 1), h = solSous(x, z, p+.38), t = solSous.t; return T <= p+.38 || t >= 0 && M.s.G[t] !== 1 && h > p-1.2 ? h : T; }
/* ---- le sol des personnages et des véhicules (28/12/2026) ----
   pied(x, z, p) : le sol où l'on pose en (x, z) quand on vient de la hauteur p, en mètres : le plus haut à p + 45 cm au plus, sinon le plus bas
   au-dessus (on sort d'un bassin). L'eau n'en est pas un : on marche au fond. Le sol nu est le relief du décor, percé au droit des piscines.
   solCle() : change avec tout ce qui porte ; un objet qu'on déplace n'est relu qu'une fois posé (deux lectures égales), sauf solCle(1). solPret() : promesse, terrains et imports lus. solVise(oeil, dir) : premier sol que touche un rayon. */
let SC = null, scVu = '', scAtt = '';
function solCle(net) { let s = ''; const va = l => { for (const i of l || []) { if (!i || !i.group && PASSE.test(i.mode) || i.mode === 'fabprod' && !porteur(i.prod)) continue; const o = i.mode === 'fabprod' ? LUS.get(i.prod) : 0; s += [i.mode, i.prod, i.x, i.y, i.z, i.rotX, i.rotY, i.rotZ].join()+(i.group || i.mode === 'fabprod' ? o && o.P ? '+' : '' : JSON.stringify(i.params || 0))+';'; if (i.group) { s += '('; va(i.children); s += ')'; } } };
  try { va(SCENE.instances); s += BPO_ambiance.solCle(); } catch (e) {} if (s !== scVu && (net || !SC || s === scAtt)) { scVu = s; SC = null; } scAtt = s; return scVu; }
function solLu() { if (!SC) { let t = null, s = VIDE; try { s = sols(); t = scnGroundHoles(); } catch (e) {} SC = { s, t: t || [] }; } return SC; }
const dans = (q, x, z) => { let k = false; for (let a = 0, b = q.length-1; a < q.length; b = a++) if ((q[a][1] > z) !== (q[b][1] > z) && x < (q[b][0]-q[a][0])*(z-q[a][1])/(q[b][1]-q[a][1])+q[a][0]) k = !k; return k; };
const nu = (x, z) => { for (const q of SC.t) if (dans(q, x, z)) return null; try { return BPO_ambiance.sol(x, z); } catch (e) { return 0; } };
function etages(x, z, voit) { const { T, G, qui, suiv, H, niv } = solLu().s; for (const L of niv) { const k = 1/2**L; for (let e = H[cle(L, Math.floor(x*k), Math.floor(z*k))]; e >= 0; e = suiv[e]) { const t = qui[e], i = 9*t; if (G[t] === 2) continue; const cx = T[i+6], cz = T[i+8], ax = T[i]-cx, az = T[i+2]-cz, bx = T[i+3]-cx, bz = T[i+5]-cz, d = bz*ax-bx*az; if (Math.abs(d) < 1e-9) continue;
    const u = (bz*(x-cx)-bx*(z-cz))/d, v = (ax*(z-cz)-az*(x-cx))/d; if (u < -.001 || v < -.001 || u+v > 1.001) continue; voit(u*T[i+1]+v*T[i+4]+(1-u-v)*T[i+7], G[t]); } } const y = nu(x, z); if (y != null) voit(y, 3); }
function pied(x, z, p) { const m = p+.45; let h = -1e9, g = 3, T = -1e9, b = 1e9; etages(x, z, (y, t) => { if (t === 1 && y > T) T = y; if (y <= m && (y > h || y === h && !t)) { h = y; g = t; } if (y < b) b = y; }); return T > m && !(g === 0 && h > p-1.2) ? T : h > -1e8 ? h : b < 1e8 ? b : p; }
/* l'eau en (x, z), pour les poissons (31/12/2026) : { s: surface, f: fond } en mètres, bassin ou décor ; null à terre */
function eau(x, z) { const { T, G, qui, suiv, H, niv } = solLu().s; let s = -1e9; for (const L of niv) { const k = 1/2**L; for (let e = H[cle(L, Math.floor(x*k), Math.floor(z*k))]; e >= 0; e = suiv[e]) { const t = qui[e], i = 9*t; if (G[t] !== 2) continue; const cx = T[i+6], cz = T[i+8], ax = T[i]-cx, az = T[i+2]-cz, bx = T[i+3]-cx, bz = T[i+5]-cz, d = bz*ax-bx*az; if (Math.abs(d) < 1e-9) continue; const u = (bz*(x-cx)-bx*(z-cz))/d, v = (ax*(z-cz)-az*(x-cx))/d; if (u < -.001 || v < -.001 || u+v > 1.001) continue; s = Math.max(s, u*T[i+1]+v*T[i+4]+(1-u-v)*T[i+7]); } }
  if (s < -1e8) { let n = null; try { n = BPO_ambiance.eau(x, z); } catch (e) {} if (n == null) return null; s = n; } let f = -1e9; etages(x, z, y => { if (y < s+.25 && y > f) f = y; }); return f > -1e8 && f < s-.12 ? { s, f } : null; }
/* le terrain à l'aplomb de l'œil, pour la caméra (31/12/2026) : [hauteur, 1 si un terrain figé] ; null quand rien ne retient : trou de piscine, ou sous le terrain avec un vrai plancher sous l'œil */
function terre(x, z, y) { let T = -1e9, f = 0, p = 0; etages(x, z, (h, t) => { if (t) { if (h > T) { T = h; f = +(t === 1); } } else if (h <= y+.02) p = 1; }); return T < -1e8 || y < T && p ? null : [T, f]; }
let aTv = false, aTk = null; const aTerre = () => { if (aTk !== scVu) { aTk = scVu; aTv = false; const va = l => { for (const i of l || []) if (i && i.group) va(i.children); else if (i && i.mode === 'fabprod' && relief(i.prod)) aTv = true; }; try { va(SCENE.instances); } catch (e) {} if (aTv) aLire(); } return aTv; };
function solVise(o, d) { const l = Math.hypot(d[0], d[1], d[2]) || 1, X = d[0]/l, Y = d[1]/l, Z = d[2]/l, touche = (s, y0) => { const y = o[1]+Y*s; let r = null; etages(o[0]+X*s, o[2]+Z*s, (h, t) => { if (h >= y && (t === 1 || h <= y0+.001) && (r == null || h > r)) r = h; }); return r; };
  for (let s = .1, p = 0; s < 900; p = s, s += Math.min(1.2, .12+s*.012)) if (touche(s, o[1]+Y*p) != null) { let a = p, b = s; const y0 = o[1]+Y*p; for (let i = 0; i < 12; i++) { const c = (a+b)/2; if (touche(c, y0) != null) b = c; else a = c; } return [o[0]+X*b, touche(b, y0), o[2]+Z*b]; } return null; }
function poseOeil() { const c = WGL.cam, d = [Math.sin(c.ph)*Math.sin(c.th), Math.cos(c.ph), Math.sin(c.ph)*Math.cos(c.th)]; c.tx = M.x-d[0]*c.r; c.ty = M.y-d[1]*c.r; c.tz = M.z-d[2]*c.r; }
/* (26/12/2026) la marche quitte le mode « Demander à BPO », comme une feuille qui s'ouvre : sa barre restait sur « Quitter la marche » */
function quitteDem() { if (!R.classList.contains('dem')) return; R.classList.remove('dem'); try { const i = document.querySelector('#bpoPromptBar input'); if (i && document.activeElement === i) i.blur(); } catch (e) {} }
function marcheDebut(suite) { if (M) return marcheFin(); const pc = !tactile(); if (MODE !== 'scene' || pc && !WGL.gActive) { if (tel()) ouvre('scene'); else if (pc) alert(tr("Passez d'abord en mode Scène.")); return; } const att = suite === 1 ? [] : aLire(); if (att.length) { if (!marcheDebut.att) { marcheDebut.att = 1; Promise.race([Promise.all(att), new Promise(r => setTimeout(r, 2500))]).then(() => { marcheDebut.att = 0; if (!M && MODE === 'scene') marcheDebut(1); }); } return; }
  if (tel()) ferme(); quitteDem(); noms(); const c = WGL.cam, g = { r: c.r, th: c.th, ph: c.ph };
  if (pc) { const a = document.activeElement; if (a && a !== document.body && !champ(a)) a.blur(); } /* Espace rappuyait sur le bouton qui vient de servir */
  else { try { if (PLAT_GIZ) platGizEnd(); } catch (e) {} try { SCENE.sel = -1; SCENE.selSet = []; drawGizov(); } catch (e) {} }
  const e0 = [c.tx+c.r*Math.sin(c.ph)*Math.sin(c.th), c.ty+c.r*Math.cos(c.ph), (c.tz||0)+c.r*Math.sin(c.ph)*Math.cos(c.th)], D = Math.min(c.r*.8, 15);
  M = { g, s: VIDE, x: e0[0], y: e0[1], z: e0[2], vx: 0, vz: 0, jx: 0, jy: 0, pas: 0, t: 0, a: null, k: {}, vy: 0, uy: 0, libre: false, pc }; try { M.s = sols(); } catch (e) {}
  let X = (c.tx||0)+Math.sin(c.th)*D, Z = (c.tz||0)+Math.cos(c.th)*D, ph = 1.52; M.p = pasSous(X, Z, 2.6);
  /* déjà à hauteur d'homme au-dessus d'un sol (un étage, par exemple) : on part de là, sans bouger ni changer de regard */
  if (pc) { const p = pasSous(e0[0], e0[2], e0[1]-.38); if (e0[1]-p < 2.6) { X = e0[0]; Z = e0[2]; M.p = p; ph = Math.max(.55, Math.min(2.6, c.ph)); } }
  M.a = { k: 0, de: [e0[0], e0[1], e0[2], c.ph, c.r], a: [X, M.p+HY, Z, ph, .6] };
  modeMarche(false); R.classList.add(pc ? 'marche-pc' : 'marche'); if (!pc) $('telJoy').style.display = 'block'; $('telCote').style.display = 'flex'; bouton(); const b = $('telAide'); b.textContent = pc ? tr('Flèches : marcher, deux fois plus vite avec Maj. Souris glissée : regarder. Espace : s\'envoler. Échap : quitter.') : tr('Pousse le bonhomme pour marcher. Glisse ailleurs pour regarder.'); b.style.opacity = 1; b.style.display = 'block'; cadreMarche(); if (pc) posePC(); setTimeout(() => b.style.opacity = 0, pc ? 7000 : 4200); if (pc) setTimeout(() => { if (M && M.pc) b.style.display = 'none'; }, 7600); setTimeout(() => { if (!M) b.style.display = 'none'; }, 5000); M.raf = requestAnimationFrame(marchePas); }
/* à la souris, « À pied / Libre » et l'aide se posent au-dessus du bouton, que chaque interface place à sa façon */
function posePC() { const w = $('bpoWalkBtn'), co = $('telCote'), b = $('telAide'), v = $('vp').getBoundingClientRect(), r = w && w.offsetWidth ? w.getBoundingClientRect() : null, g = Math.round(r ? r.left-v.left : 14), bas = Math.round(r ? v.bottom-r.top+8 : 56), k = g+'/'+bas+'/'+v.width; if (k === posePC.k && co.style.left === g+'px') return; posePC.k = k; co.style.left = g+'px'; co.style.bottom = bas+'px'; const d = g+co.offsetWidth+8, c = v.width-d-100 > 230; /* à côté, sinon au-dessus */ b.style.left = (c ? d : g)+'px'; b.style.bottom = (c ? bas : bas+40)+'px'; try { if (BPO_DIMS_OBST.indexOf('telAide') < 0) BPO_DIMS_OBST.push('telAide', 'telPied'); /* la cote de la vue passe au-dessus */ } catch (e) {} }
function bouton() { const w = $('bpoWalkBtn'), l = !!(M && M.pc), co = $('telCote'), b = $('telAide'); if (!l) { co.style.left = b.style.bottom = ''; co.style.bottom = '32px'; } if (!w) return; w.style.background = l ? 'var(--am,#e08a3c)' : ''; w.textContent = l ? 'Marche ON (Échap)' : 'Se déplacer'; }
function modeMarche(l) { if (!M) return; if (M.libre && !l) { M.p = solSous(M.x, M.z, M.y); M.yb = M.y; M.pose = 1; } M.libre = l; M.vy = M.uy = 0; $('telPied').setAttribute('aria-pressed', !l); $('telLibre').setAttribute('aria-pressed', l); $('telMont').style.visibility = l ? 'visible' : 'hidden'; if (l && tel()) $('telAide').style.opacity = 0; /* (26/12/2026) l'aide du départ parle de la marche à pied ; sur une vue basse elle couvrait ▲ ▼ */ }
/* (26/12/2026) écran étroit (320 px) : le joystick rapetisse jusqu'à laisser 8 px aux boutons de droite, qu'il chevauchait.
   Vue basse (paysage sur petit téléphone, sous le bandeau de l'essai) : ▲ ▼ de la marche libre montaient sur ↶ ↷ et le menu de vue ;
   ils se rangent à gauche de « À pied / Libre » quand la place y est, le joystick reste 8 px sous la rangée du haut, et l'aide du
   départ, qui tombait sur le joystick, se loge entre lui et les commandes de droite. */
const sousRangee = a => { let h = -Infinity; for (const i of ['undoBtn', 'redoBtn', 'viewOverlay', 'bpo-amb']) { const e = $(i), b = e && e.getBoundingClientRect(); if (b && b.width && b.height && b.left < a.right && b.right > a.left) h = Math.max(h, b.bottom); } return h; };
function cadreCote() { const co = $('telCote'), mo = $('telMont'), j = $('telJoy'); if (!M || !co || !mo || !j) return; mo.style.position = mo.style.right = mo.style.bottom = ''; const a = co.getBoundingClientRect(); if (a.top < sousRangee(a)+8 && a.left-10-mo.offsetWidth >= j.getBoundingClientRect().left+j.offsetWidth+8) { mo.style.position = 'absolute'; mo.style.right = 'calc(100% + 10px)'; mo.style.bottom = '52px'; } }
function cadreJoy() { const j = $('telJoy'), co = $('telCote'); if (!M || !j || !co) return; j.style.transform = ''; const a = j.getBoundingClientRect(); let g = Infinity; for (const e of co.children) { const b = e.getBoundingClientRect(); if (b.width && b.top < a.bottom && b.bottom > a.top) g = Math.min(g, b.left); } const h = sousRangee(a), s = Math.max(.55, Math.min(g < a.right+8 ? (g-8-a.left)/a.width : 1, h+8 > a.top ? (a.bottom-h-8)/a.height : 1)); j.style.transformOrigin = '0 100%'; j.style.transform = s < 1 ? 'scale('+s.toFixed(3)+')' : ''; }
function cadreAide() { const b = $('telAide'), j = $('telJoy'), co = $('telCote'), v = $('vp'); if (!M || !b || !j || !co || !v || b.style.display === 'none') return; b.style.left = '50%'; b.style.transform = 'translateX(-50%)'; b.style.maxWidth = '78%'; const q = b.getBoundingClientRect(), a = j.getBoundingClientRect(), r = v.getBoundingClientRect(); if (q.bottom+4 <= a.top || q.left >= a.right+8) return; let d = r.right; for (const e of co.children) { const c = e.getBoundingClientRect(); if (c.width && getComputedStyle(e).visibility !== 'hidden') d = Math.min(d, c.left); } const w = d-a.right-20; if (w < 130) return; b.style.left = (a.right+10-r.left)+'px'; b.style.transform = 'none'; b.style.maxWidth = w+'px'; }
/* hors du mode téléphone (marche au doigt sur tablette en paysage, portable tactile), rien ne change : la disposition d'origine */
const cadreMarche = () => { if (!tel()) { const mo = $('telMont'), j = $('telJoy'), b = $('telAide'); if (mo) mo.style.position = mo.style.right = mo.style.bottom = ''; if (j) j.style.transform = j.style.transformOrigin = ''; if (b) { b.style.left = '50%'; b.style.transform = 'translateX(-50%)'; b.style.maxWidth = '78%'; } return; } cadreCote(); cadreJoy(); cadreAide(); };
function marcheFin(autre) { if (!M) return; cancelAnimationFrame(M.raf); if (M.pc) { if (autre !== true) { WGL.cam.r = Math.max(2, Math.min(M.g.r, 16)); poseOeil(); } M = null; R.classList.remove('marche-pc'); bouton(); for (const i of ['telCote', 'telAide']) $(i).style.display = 'none'; if (MODE === 'scene') redessine(); return; } const c = WGL.cam, g = M.g, f = [-Math.sin(c.th), -Math.cos(c.th)], d = Math.min(g.r, 11); c.r = Math.min(g.r, 16); c.ph = Math.min(g.ph, 1.32); c.tx = M.x+f[0]*d; c.tz = M.z+f[1]*d; c.ty = Math.max(1, M.y-HY+1); M = null; R.classList.remove('marche'); for (const i of ['telJoy', 'telCote', 'telAide']) $(i).style.display = 'none'; redessine(); }
function marchePas(ms) { if (!M) return; M.raf = requestAnimationFrame(marchePas); if (MODE !== 'scene' || !WGL.gActive) { if (!M.pc) return marcheFin(); if (MODE !== 'scene') return marcheFin(true); M.eteint = M.eteint || ms; if (ms-M.eteint > 1500) marcheFin(); return; } M.eteint = 0; const dt = Math.min(.05, M.t ? (ms-M.t)/1000 : .016); M.t = ms; const c = WGL.cam;
  if (M.pc) { if (M.c && (Math.hypot(c.tx-M.c[0], c.ty-M.c[1], c.tz-M.c[2]) > 1 || c.r > 3 && !M.a)) return marcheFin(true); /* « Recentrer », une autre scène : la vue vient d'être placée par autre chose */ if (!M.a) { c.r = .6; c.ph = Math.max(.2, Math.min(2.9, c.ph)); } if (!(M.pose2 > ms)) { M.pose2 = ms+300; posePC(); } }
  if (M.refait && ms > M.refait) { M.refait = 0; try { M.s = sols(); M.neuf = 1; } catch (e) {} }
  if (M.a) { M.a.k = Math.min(1, M.a.k+dt/.8); const q = M.a.k, e = q*q*(3-2*q), v = M.a.de.map((x, i) => x+(M.a.a[i]-x)*e); [M.x, M.y, M.z, c.ph, c.r] = v; if (q === 1) M.a = null; }
  else { const K = M.k; let jx = M.jx+(K.d ? 1 : 0)-(K.g ? 1 : 0), jy = M.jy+(K.h ? 1 : 0)-(K.b ? 1 : 0), m = Math.hypot(jx, jy); if (m > 1) { jx /= m; jy /= m; m = 1; } const C = M.maj ? 2 : 1, V = m ? C*(1.1+3.9*m*m)*Math.min(1, m*2.2)/m : 0, st = Math.sin(c.th), ct = Math.cos(c.th), wx = (ct*jx-st*jy)*V, wz = (-st*jx-ct*jy)*V, a = 1-Math.exp(-dt*9);
    if (M.libre) { const V2 = V*(1+Math.min(3, Math.max(0, M.y-3)*.12)), sp = Math.sin(c.ph), cp = Math.cos(c.ph), f = [-sp*st, -cp, -sp*ct]; M.vx += ((ct*jx+f[0]*jy)*V2-M.vx)*a; M.vz += ((-st*jx+f[2]*jy)*V2-M.vz)*a; M.vy += (f[1]*jy*V2+C*M.uy*(2.6+Math.max(0, M.y-3)*.25)-M.vy)*a; M.x += M.vx*dt; M.z += M.vz*dt; M.y = Math.max(solSous(M.x, M.z, 1e9, 1)+.35, Math.min(400, M.y+M.vy*dt)); }
    else { M.vx += (wx-M.vx)*a; M.vz += (wz-M.vz)*a;
    /* le sol est lu tous les 15 cm au plus : quand l'image traîne (20 par seconde), un bond de 25 cm, 50 en courant, prenait deux marches raides pour un mur */
    const vit = Math.hypot(M.vx, M.vz), N = Math.max(1, Math.ceil(vit*dt/.15)); for (let i = 0; i < N; i++) { M.x += M.vx*dt/N; M.z += M.vz*dt/N; if (vit > .05 || M.neuf) { M.p = pasSous(M.x, M.z, M.p); M.neuf = 0; } } M.pas += Math.min(vit, 5.5)*dt; const bob = calme ? 0 : Math.sin(M.pas*4.4)*.022*Math.min(1, vit/1.5), y = M.p+HY; M.yb = M.yb == null ? y : M.yb+(y-M.yb)*(1-Math.exp(-dt*(M.pose ? 4 : 10*Math.max(1, vit/5)))); if (M.pose && Math.abs(M.yb-y) < .02) M.pose = 0; M.y = M.yb+bob; } }
  poseOeil(); if (M.pc) M.c = [c.tx, c.ty, c.tz]; const amb = $('ambcv'); if (!amb || amb.style.display === 'none') redessine(); }
const calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
const noms = () => { $('telStop').textContent = '✕ '+tr('Quitter la marche'); $('telPied').textContent = tr('À pied'); $('telLibre').textContent = tr('Libre'); };
function joystick() { const st = document.createElement('style'); st.textContent = `html.marche-pc #telCote{right:auto!important;align-items:flex-start!important}html.marche-pc #telAide{top:auto!important;right:auto!important;transform:none!important;max-width:min(330px,calc(100% - 28px))!important;padding:7px 11px!important;border-radius:8px!important;font:500 12px/1.45 system-ui!important;text-align:start!important}html.marche-pc #telStop,html.marche-pc #telMont{display:none!important}html.marche-pc #telCote>div{height:auto!important;padding:3px!important;border-radius:8px!important}#telPied,#telLibre{cursor:pointer}html.marche-pc #telPied,html.marche-pc #telLibre{height:26px;padding:0 11px;border:0;border-radius:6px;background:none;color:#fff;font:600 12px system-ui}html.marche-pc #telPied[aria-pressed=true],html.marche-pc #telLibre[aria-pressed=true]{background:#ff8a3d;color:#1a1d23}`; document.head.appendChild(st); const v = $('vp'), j = document.createElement('div'); j.id = 'telJoy'; j.setAttribute('role', 'application'); j.setAttribute('aria-label', tr('Se déplacer')); const P = 'position:absolute;display:none;z-index:46;';
  j.style.cssText = P+'left:18px;bottom:30px;width:136px;height:136px;border-radius:50%;background:rgba(18,22,30,.42);border:2px solid rgba(255,255,255,.38);touch-action:none;box-sizing:border-box;-webkit-user-select:none;user-select:none;';
  const fl = (a, c) => `<i style="position:absolute;${c};width:0;height:0;border:6px solid transparent;border-bottom:9px solid rgba(255,255,255,.65);transform:rotate(${a}deg)"></i>`;
  j.innerHTML = fl(0, 'left:60px;top:2px')+fl(90, 'right:3px;top:58px')+fl(180, 'left:60px;bottom:2px')+fl(270, 'left:3px;top:58px')+'<b style="position:absolute;left:34px;top:34px;width:64px;height:64px;border-radius:50%;background:#ff8a3d;color:#1a1d23;display:grid;place-items:center;box-shadow:0 3px 14px rgba(0,0,0,.45)"><svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13" cy="4.200" r="1.700"/><path d="M12.500 8l-1 6 3 2.500 1 5M11.500 14l-2.500 7M12.500 8L8.500 10.500 8 14M12.500 8l3 3 3 .800"/></svg></b>';
  v.appendChild(j); const b = j.lastChild; let id = null; const va = e => { const q = j.getBoundingClientRect(), k = 44*(q.width/(j.offsetWidth || 136) || 1); let x = (e.clientX-q.left-q.width/2)/k, y = (e.clientY-q.top-q.height/2)/k; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } if (M) { const z = m < .12; M.jx = z ? 0 : x; M.jy = z ? 0 : -y; } b.style.transform = `translate(${x*36}px,${y*36}px)`; };
  j.addEventListener('pointerdown', e => { id = e.pointerId; try { j.setPointerCapture(id); } catch (x) {} va(e); e.preventDefault(); e.stopPropagation(); }); j.addEventListener('pointermove', e => { if (e.pointerId === id) va(e); e.stopPropagation(); }); const fin = e => { if (e.pointerId !== id) return; id = null; if (M) M.jx = M.jy = 0; b.style.transform = ''; }; j.addEventListener('pointerup', fin); j.addEventListener('pointercancel', fin); for (const n of ['touchstart', 'touchmove', 'touchend']) j.addEventListener(n, e => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
  const co = document.createElement('div'); co.id = 'telCote'; co.style.cssText = P+'right:12px;bottom:32px;flex-direction:column;align-items:flex-end;gap:10px;'; const bs = 'height:46px;border-radius:23px;border:0;background:rgba(18,22,30,.82);color:#fff;font:600 15px system-ui;-webkit-user-select:none;user-select:none;touch-action:manipulation;';
  co.innerHTML = `<div id="telMont" style="display:flex;gap:10px"><button type="button" data-u="1" style="${bs}width:54px;height:54px;border-radius:27px;font-size:20px">▲</button><button type="button" data-u="-1" style="${bs}width:54px;height:54px;border-radius:27px;font-size:20px">▼</button></div><div style="${bs}display:flex;padding:4px;box-sizing:border-box"><button type="button" id="telPied"></button><button type="button" id="telLibre"></button></div><button type="button" id="telStop" style="${bs}padding:0 16px"></button>`; v.appendChild(co);
  noms(); $('telStop').onclick = () => marcheFin(); $('telPied').onclick = () => modeMarche(false); $('telLibre').onclick = () => modeMarche(true);
  co.querySelectorAll('[data-u]').forEach(u => { u.setAttribute('aria-label', tr(u.dataset.u > 0 ? 'Monter' : 'Descendre')); u.addEventListener('pointerdown', e => { if (M) M.uy = +u.dataset.u; try { u.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); }); for (const n of ['pointerup', 'pointercancel']) u.addEventListener(n, () => { if (M) M.uy = 0; }); u.addEventListener('contextmenu', e => e.preventDefault()); });
  const a = document.createElement('div'); a.id = 'telAide'; a.style.cssText = P+'left:50%;top:64px;transform:translateX(-50%);width:max-content;max-width:78%;padding:9px 14px;border-radius:12px;background:rgba(18,22,30,.82);color:#fff;font:500 15px/1.35 system-ui;text-align:center;pointer-events:none;transition:opacity .6s;'; v.appendChild(a);
  const T = { arrowup: 'h', z: 'h', w: 'h', arrowdown: 'b', s: 'b', arrowleft: 'g', q: 'g', a: 'g', arrowright: 'd', d: 'd', ' ': 'm', pageup: 'm', pagedown: 'c' }, ecrit = e => champ(e.target) || e.target.tagName === 'SELECT' || e.target.isContentEditable, geste = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  /* en capture : pendant la marche, ces touches ne sont que des pas (pas de raccourci, pas de bouton rappuyé par Espace). Échap reste au dernier : un tracé en cours l'arrête d'abord */
  /* (29/12/2026, AL : « ajouter shift pour accélérer ») Maj tenue : deux fois plus vite, à pied comme en vol, la même règle que dans Calque. Elle ne descend plus : Page suivante le fait.
     Lue à chaque touche et à chaque geste : tenue avant le départ, elle compte aussi. Seule, elle garde son rôle dans les champs et les raccourcis. */
  const maj = e => { if (M) M.maj = !!e.shiftKey; }; for (const n of ['keydown', 'keyup', 'mousedown', 'mousemove']) addEventListener(n, maj, true);
  addEventListener('keydown', e => { const k = T[(e.key || '').toLowerCase()]; if (!M || !k || e.ctrlKey || e.metaKey || e.altKey || ecrit(e)) return; geste(e); if (k === 'm') { if (!M.libre) modeMarche(true); M.uy = 1; } else if (k === 'c') { if (M.libre) M.uy = -1; } else M.k[k] = 1; }, true);
  addEventListener('keyup', e => { const k = T[(e.key || '').toLowerCase()]; if (!M || !k) return; const l = M.k[k] || M.uy; if (k === 'm' || k === 'c') M.uy = 0; else M.k[k] = 0; if (l && !ecrit(e)) geste(e); }, true);
  addEventListener('keydown', e => { if (M && e.key === 'Escape' && !e.defaultPrevented && !ecrit(e)) marcheFin(); }); addEventListener('blur', () => { if (M) { M.k = {}; M.uy = 0; M.maj = false; } });
  /* à la souris : le glisser gauche est celui de la vue (il tourne le regard, puisque l'œil est tenu) ; le droit aussi, sans menu */
  /* Maj et glisser gauche : la vue y lirait « translater », ce qui arrête la marche ; en courant, on regarde comme d'habitude (o[2] : le bouton tenu, o[3] : la sensibilité) */
  let o = null; const court = e => M && M.pc && e.button === 0 && e.shiftKey && enGL(e.target); addEventListener('pointerdown', e => { if (court(e)) e.stopImmediatePropagation(); }, true); addEventListener('mousedown', e => { if (court(e)) { o = [e.clientX, e.clientY, 1, .01]; geste(e); } else if (M && M.pc && e.button === 2 && enGL(e.target)) { o = [e.clientX, e.clientY, 2, .005]; e.preventDefault(); } }, true);
  addEventListener('mousemove', e => { if (!o) return; if (!M || !(e.buttons & o[2])) { o = null; return; } if (!M.a) { const c = WGL.cam; c.th -= (e.clientX-o[0])*o[3]; c.ph = Math.max(.2, Math.min(2.9, c.ph-(e.clientY-o[1])*o[3])); } o[0] = e.clientX; o[1] = e.clientY; geste(e); }, true);
  addEventListener('contextmenu', e => { if (M && M.pc && enGL(e.target)) geste(e); }, true);
  /* la scène change pendant la marche (objet ajouté, déplacé, réglé dans le panneau) : ses sols sont relus peu après */
  const place = () => { try { return SCENE.instances.map(i => [i.mode, i.x, i.y, i.z, i.rotX, i.rotY, i.rotZ].join()).join('/'); } catch (e) { return ''; } }; let der = ''; for (const n of ['mouseup', 'change', 'click']) addEventListener(n, e => { if (!M || !M.pc) return; const p = place(), l = p !== der; der = p; if (l || !v.contains(e.target)) M.refait = performance.now()+400; }, true); addEventListener('resize', () => { if (M) cadreMarche(); }); }
function regard(e, n) { const t = e.targetTouches[0]; e.preventDefault(); if (n === 'debut' || !M.o) { M.o = t ? [t.clientX, t.clientY, t.identifier] : null; return; } if (!t) { M.o = null; return; } if (t.identifier === M.o[2] && !M.a) { const c = WGL.cam; c.th -= (t.clientX-M.o[0])*.0056; c.ph = Math.max(.55, Math.min(2.6, c.ph-(t.clientY-M.o[1])*.0044)); } M.o = [t.clientX, t.clientY, t.identifier]; }

/* ======================= mise en page ======================= */
const css = `
html.tel{--ong:calc(56px + env(safe-area-inset-bottom));--tete:calc(48px + env(safe-area-inset-top));--hf:0px;--poi:44px}
html.tel,html.tel body{overflow:hidden;overscroll-behavior:none;-webkit-text-size-adjust:100%}
html.tel #app{display:block!important;position:fixed;inset:var(--bandeau,0px) 0 0;height:auto!important;transition:none}
html.tel header{position:absolute!important;top:0;left:0;right:0;height:var(--tete)!important;padding:env(safe-area-inset-top) 14px 0!important;display:flex!important;align-items:center;box-sizing:border-box;z-index:30}
html.tel #langbar,html.tel #majBand,html.tel #sbHandle,html.tel #panelHandle,html.tel #libHandle,html.tel #sbgrip,html.tel #libGrip{display:none!important}
/* (26/12/2026) --dem : en mode « Demander à BPO » la vue perd 1 px de haut. La page ne repose sa ligne des crédits que si la géométrie
   de la vue change, et sa barre n'y compte pas : fermée par la marche sans que rien d'autre ne bouge (vue basse, rose du nord déjà
   cachée), la ligne restait au-dessus de la barre disparue, sous le joystick et « Quitter la marche » */
html.tel.dem{--dem:1px}
html.tel #vp{position:absolute!important;top:var(--tete);left:0;right:0;bottom:calc(var(--ong) + var(--occ,0px) + var(--dem,0px));height:auto!important;width:auto!important}
html.tel #hint,html.tel #resetBtn,html.tel #layoutBtn,html.tel #themeBtn,html.tel #sceneBtn,html.tel #bpo-pt-btn,html.tel #bpo-pt-beta{display:none!important}
html.tel #undoBtn,html.tel #redoBtn,html.tel #recenter,html.tel #bpoWalkBtn{width:44px!important;height:44px!important;padding:0!important;border-radius:22px!important;font-size:19px;display:flex;align-items:center;justify-content:center}
html.tel #undoBtn{top:8px!important;right:58px!important;left:auto!important}html.tel #redoBtn{top:8px!important;right:8px!important;left:auto!important}
html.tel #recenter,html.tel #bpoWalkBtn{font-size:0!important;left:8px!important;right:auto!important;top:auto!important}
/* (26/12/2026) trois id : la place des deux boutons ronds ne cède plus à une règle d'app.html à deux id (celle des crédits, cred-bas,
   leur donnait le même bas : « Recentrer » passait sous « Se déplacer ») */
html.tel #app #vp #recenter{bottom:34px!important}html.tel #app #vp #bpoWalkBtn{bottom:86px!important}
/* (26/12/2026) « Demander à BPO » : les boutons ronds au-dessus de sa barre (50 px, 8 px du bas), qui couvrait le bas de « Recentrer » */
html.tel.dem #app #vp #recenter{bottom:66px!important}html.tel.dem #app #vp #bpoWalkBtn{bottom:118px!important}
/* (26/12/2026) ligne des crédits remontée jusqu'à eux (classe cred-bas, posée par la page : ligne pliée, ou au-dessus de la barre
   « Demander à BPO ») : les deux boutons ronds au-dessus d'elle, l'un sur l'autre et non au même endroit */
html.tel #app #vp.cred-on.cred-bas:not(.mep-on) #recenter{bottom:calc(var(--bpo-cred-h,12px) + 4px)!important}html.tel #app #vp.cred-on.cred-bas:not(.mep-on) #bpoWalkBtn{bottom:calc(var(--bpo-cred-h,12px) + 56px)!important}
/* (26/12/2026) palette de la vue Plan : à droite des boutons ronds, à la ligne si la vue est étroite (centrée, elle couvrait
   « Se déplacer » sur un écran de moins de 397 px de large avec l'outil du départ, plus large avec un autre outil ; au-delà de
   480 px, une tablette en portrait, elle reste centrée) ; une palette déplacée à la souris (style sans translateX) reste où on l'a mise */
html.tel #annotBar{max-width:calc(100% - 68px);flex-wrap:wrap!important}
@media(max-width:480px){html.tel #annotBar[style*="translateX"]{left:60px!important;transform:none!important}}
/* (27/12/2026) centrée (left:50 %), la palette ne disposait que de la moitié de la vue et passait à la ligne de 481 à 585 px de large
   avec l'outil du départ, au-delà avec un autre outil ; elle prend sa largeur d'une rangée, et reste à 60 px des bords. Seuil à
   480.02px : à 481, une fenêtre de largeur non entière entre 480 et 481 px n'avait aucune des deux règles ; à 480.01, les deux
   jouaient ensemble à 480 px juste (Chrome compare les largeurs à 1/64 px près) */
html.tel #annotBar[style*="translateX"]{width:max-content}
@media(min-width:480.02px) and (orientation:portrait){html.tel #annotBar[style*="translateX"]{max-width:calc(100% - 120px)}}
/* (26/12/2026) feuille ouverte en portrait, vue trop basse pour la palette (classe vb, posée par haut()) : à 78 px du bas, sur deux
   rangées quand l'écran est étroit, elle montait sur ↶ ↷ et le menu de vue ; elle se cache, comme « Se déplacer », la rose et les cotes */
html.tel.f.vb #annotBar{display:none!important}
html.tel #recenter>*,html.tel #bpoWalkBtn>*{display:none}
html.tel #recenter::before,html.tel #bpoWalkBtn::before{content:"";width:22px;height:22px;background:currentColor;-webkit-mask:var(--ic) center/contain no-repeat;mask:var(--ic) center/contain no-repeat}
html.tel #viewOverlay{left:auto!important;right:110px!important;top:8px!important;height:44px!important;padding:0!important;border-radius:22px!important;overflow:hidden}
html.tel #viewOverlay span{display:none}html.tel #viewOverlay select{height:44px!important;width:132px;font-size:16px!important;border:0!important;background-color:transparent!important;padding:0 6px 0 14px!important}
html.tel #northRose{top:60px!important;bottom:auto!important;left:6px!important;right:auto!important;transform:scale(.68);transform-origin:0 0}
#telPied,#telLibre{height:38px;padding:0 15px;border:0;border-radius:19px;background:none;color:#fff;font:600 15px system-ui}#telPied[aria-pressed=true],#telLibre[aria-pressed=true]{background:#ff8a3d;color:#1a1d23}
html.marche #recenter,html.marche #bpoWalkBtn,html.marche #northRose,html.marche #dims{display:none!important}
html.tel.marche #annotBar{display:none!important} /* (27/12/2026) marche lancée depuis la vue Plan : la palette restait sous le joystick */
html.tel.f #northRose,html.tel.f #bpoWalkBtn,html.tel.f #dims{display:none!important}
html.tel #sidebar,html.tel #panel,html.tel #libPanel,html.tel #telPlus{position:fixed!important;left:0!important;right:0!important;top:auto!important;bottom:var(--ong)!important;width:auto!important;max-width:none!important;height:var(--hf)!important;min-height:0!important;max-height:none!important;box-sizing:border-box;margin:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;overflow:hidden auto!important;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;z-index:64;display:none!important;transform:none!important;transition:none!important;padding:4px 14px 18px!important;resize:none}
html.tel #sidebar.ouv,html.tel #panel.ouv,html.tel #telPlus.ouv{display:block!important}html.tel #libPanel.ouv{display:flex!important}
html.tel #libHead,html.tel #panel-tabs{display:none!important}html.tel #libBody{overflow:visible!important;flex:1 0 auto!important}
html.tel #panel>*:not(#mep-panel){zoom:1.18}html.tel #libBody{zoom:1.18}
html.tel #sidebar input,html.tel #panel input:not([type=range]):not([type=checkbox]):not([type=color]),html.tel #panel select,html.tel #libPanel input,html.tel #bpoPromptBar input{font-size:16px!important}
html.tel #panel input[type=range]{min-height:34px}
html.tel #sidebar .tabs .tab{height:44px!important;font-size:15px!important}html.tel #cat-search{height:44px!important;border-radius:10px!important}
html.tel #sidebar .cat-list{display:block!important}html.tel #sidebar .cat-list button{min-height:46px;font-size:15.5px!important}html.tel #sidebar .grp-hd{min-height:44px;display:flex;align-items:center;font-size:13px!important}
#telPoi,#telOng,#telPlus{display:none}
html.tel #telPoi.ouv{display:flex;position:fixed;left:0;right:0;bottom:calc(var(--ong) + var(--hf));height:var(--poi);align-items:center;justify-content:space-between;background:var(--pn);color:var(--tx);border-radius:16px 16px 0 0;box-shadow:0 -6px 24px #0004;z-index:65;padding:6px 4px 0 16px;box-sizing:border-box;touch-action:none;font:650 16px system-ui;cursor:grab;user-select:none;-webkit-user-select:none}
#telPoi::before{content:"";position:absolute;top:6px;left:50%;width:38px;height:4px;margin-left:-19px;border-radius:2px;background:var(--dm);opacity:.55}
#telPoi button{width:44px;height:40px;border:0;background:none;color:var(--dm);font-size:18px}
html.tel #telOng{display:flex;position:fixed;left:0;right:0;bottom:0;height:var(--ong);padding:0 4px env(safe-area-inset-bottom);box-sizing:border-box;background:var(--pn);border-top:1px solid var(--ln);z-index:66}
#telOng button{flex:1 1 0;min-width:0;border:0;background:none;color:var(--dm);font:600 11px system-ui;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:0;-webkit-tap-highlight-color:transparent}
#telOng button[aria-selected=true]{color:var(--am)}#telOng svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
#telPlus button,#telPlus label{display:flex;width:100%;min-height:50px;align-items:center;justify-content:space-between;border:0;border-bottom:1px solid var(--ln);background:none;color:var(--tx);font:500 16px system-ui;text-align:left;padding:0 2px;box-sizing:border-box}
#telPlus button.fort{background:var(--am);color:#1a1d23;border-radius:12px;border:0;justify-content:center;font-weight:700;margin:4px 0 6px}#telPlus select{font-size:16px!important;height:40px!important;width:auto!important;max-width:190px}
html.tel #bpoPromptBar{display:none!important}
html.tel.dem #bpoPromptBar{display:flex!important;left:8px!important;right:8px!important;width:auto!important;max-width:none!important;transform:none!important;bottom:calc(var(--ong) + var(--occ,0px) + 8px)!important;height:50px!important;box-sizing:border-box;z-index:63}
html.tel #prefsPanel{position:fixed!important;left:8px!important;right:8px!important;top:calc(var(--bandeau,0px) + var(--tete) + 8px)!important;width:auto!important;max-width:none!important;max-height:calc(100dvh - var(--bandeau,0px) - var(--tete) - var(--ong) - 24px)!important;overflow:auto!important;z-index:68!important}
@media(orientation:landscape){html.tel{--ong:0px;--tete:0px;--sg:env(safe-area-inset-left,0px);--sd:env(safe-area-inset-right,0px);--rail:calc(60px + var(--sg));--lar:calc(min(350px,46vw) + var(--sd))}
html.tel.retrait{--sg:0px;--sd:0px;background:var(--pn)!important}
html.tel header{display:none!important}
html.tel #vp{left:var(--rail);right:0;top:0;bottom:var(--dem,0px)}html.tel.f #vp{right:var(--lar)}
html.tel #telOng{top:var(--bandeau,0px);bottom:0;right:auto;width:var(--rail);height:auto;flex-direction:column;border-top:0;border-right:1px solid var(--ln);padding:4px 0 4px var(--sg)}
#telOng button{font-size:10px}#telOng span{max-width:58px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
html.tel #sidebar,html.tel #panel,html.tel #libPanel,html.tel #telPlus{left:auto!important;width:var(--lar)!important;top:calc(44px + var(--bandeau,0px))!important;bottom:0!important;height:auto!important;border-left:1px solid var(--ln)!important;padding-right:calc(14px + var(--sd))!important}
html.tel #telPoi.ouv{left:auto;width:var(--lar);top:var(--bandeau,0px);bottom:auto;border-radius:0;box-shadow:none;border-left:1px solid var(--ln);cursor:default;padding-right:var(--sd)}#telPoi::before{display:none}
html.tel.dem #bpoPromptBar{left:calc(var(--rail) + 8px)!important;bottom:8px!important}html.tel.f #viewOverlay{display:none!important}}
/* (26/12/2026) paysage : la vue commence sous le bandeau, et la colonne de gauche (rangée du haut, rose du nord, « Se déplacer »,
   « Recentrer » : 242 px) n'y tient plus sur un petit téléphone ; « Se déplacer » se range à droite de « Recentrer », la palette de
   la vue Plan à leur droite */
@media(orientation:landscape){html.tel #app #vp #bpoWalkBtn{bottom:34px!important;left:60px!important}
html.tel #annotBar{max-width:calc(100% - 120px)}html.tel #annotBar[style*="translateX"]{left:112px!important;transform:none!important}}
/* (26/12/2026) paysage sur petit téléphone, feuille ouverte : la vue (la moitié de l'écran) replie la palette sur trois rangées et
   plus, qui montaient sur ↶ ↷ avec l'outil Texte ; elle se cache le temps de la feuille */
@media(orientation:landscape) and (max-width:760px) and (max-height:340px){html.tel.f #annotBar{display:none!important}}
/* (26/12/2026) vue basse (paysage, ou fenêtre de 584 px de haut au plus), au-dessus de la barre « Demander à BPO » ou de la ligne des
   crédits : les deux boutons ronds côte à côte au lieu de monter jusqu'à la rose du nord, que le mode « Demander à BPO » cache
   (comme une feuille ouverte) ; la palette de la vue Plan se décale d'autant.
   (27/12/2026) 584 px et non 480 : de 481 à 554 px sous le bandeau de l'essai (jusqu'à 582 sous un bandeau de quatre lignes, la ligne
   des crédits pliée sur trois lignes au lieu de deux), avec une palette repliée de 72 px, en vue Plan avec « Demander à BPO », la
   ligne des crédits passe au-dessus de la palette et « Se déplacer », empilé au-dessus d'elle, montait sur la rose du nord. La rose
   n'est cachée que jusqu'à 530 px : au-delà, rien ne l'atteint. En portrait, feuille ouverte, « Se déplacer » est caché : la palette
   ne se décale pas pour lui (en paysage, elle reste à droite de la place des deux boutons). */
@media(orientation:landscape),(max-height:584px){html.tel.dem #app #vp #bpoWalkBtn{bottom:66px!important;left:60px!important}
html.tel #app #vp.cred-on.cred-bas:not(.mep-on) #bpoWalkBtn{bottom:calc(var(--bpo-cred-h,12px) + 4px)!important;left:60px!important}
html.tel.dem #annotBar,html.tel:not(.f) #vp.cred-on.cred-bas:not(.mep-on) #annotBar{max-width:calc(100% - 120px)}
html.tel.dem #annotBar[style*="translateX"],html.tel:not(.f) #vp.cred-on.cred-bas:not(.mep-on) #annotBar[style*="translateX"]{left:112px!important;transform:none!important}
}
@media(orientation:landscape),(max-height:530px){html.tel.dem #northRose{display:none!important}}
`;
const I = { cat: '<path d="M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z"/>', scene: '<path d="M3 18l6-9 4 6 2.5-3.5L21 18zM16.5 7.5h.01"/><circle cx="16.5" cy="7" r="1.8"/>', reg: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', lib: '<path d="M6 4h12v16l-6-4-6 4z"/>', plus: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>' };
const ONG = [['cat', 'Catalogue'], ['scene', 'Scène'], ['reg', 'Réglages'], ['lib', 'Biblio'], ['plus', 'Plus']], CIB = { cat: 'sidebar', scene: 'panel', reg: 'panel', lib: 'libPanel', mep: 'panel', plus: 'telPlus' };
let cour = null, hMi = 0, pret = false, langAv = null;
/* (26/12/2026) bandeau de l'essai (bpo-auth.js : dans le flux, avant #app, z-index 100000). La classe tel fixe #app à la fenêtre : le
   bandeau couvrait l'en-tête, le haut de la vue et, en paysage, la croix des feuilles. Sa hauteur (--bandeau) décale l'application. */
const flux = () => { const a = $('app'), l = []; if (a && a.parentNode === document.body) for (let e = document.body.firstElementChild; e && e !== a; e = e.nextElementSibling) if (!/^(SCRIPT|STYLE|LINK|TEMPLATE|NOSCRIPT)$/.test(e.tagName)) l.push(e); return l; };
const bande = l => { let h = 0; for (const e of l || flux()) { const p = getComputedStyle(e).position; if (p === 'static' || p === 'relative' || p === 'sticky') h += e.getBoundingClientRect().height; } return Math.ceil(h-.01); };
/* (26/12/2026) en portrait, la place de la vue et de la feuille : la fenêtre moins le bandeau, l'en-tête et les onglets (marges de
   sécurité comprises) ; la feuille pleine hauteur s'arrête sous l'en-tête */
const dispo = () => { const t = document.querySelector('#app > header'), o = $('telOng'); return innerHeight-bande()-(t ? t.offsetHeight : 48)-(o ? o.offsetHeight : 56); };
const tel = () => R.classList.contains('tel'), paysage = () => innerWidth > innerHeight, hMax = () => paysage() ? innerHeight-38-48-44-6 : Math.max(120, dispo()-44-6);
let caleP = false; /* (27/12/2026) un seul resize de synthèse par image : la fenêtre et le bandeau qui changent ensemble en demandaient deux */
const cale = () => { if (caleP) return; caleP = true; requestAnimationFrame(() => { caleP = false; try { dispatchEvent(new Event('resize')); } catch (e) {} }); };
/* (26/12/2026) la vue s'arrête au haut de la poignée : elle passait dessous dès 46 % de la fenêtre, et le Catalogue (50 %) couvrait la
   ligne des crédits et la signature. Au repos, une feuille laisse au moins VMIN px de vue (la rangée du haut, 8 + 44 px, et
   « Recentrer », 34 + 44 px, sans se toucher) ; seule la feuille pleine hauteur la couvre. Fenêtre très basse (moins de 304 px entre
   l'en-tête et les onglets : petit téléphone, barres du navigateur et bandeau de l'essai) : la feuille au repos garde 120 px tant
   que la vue en a VBAS (la rangée du haut et « Recentrer » bord à bord), descend jusqu'à 110 px, et la vue garde au moins VREP px.
   re : 1 la feuille se pose au repos, 2 pleine (sans re : pleine dès hMax()) ; hV : la hauteur demandée, avant plafond. */
const VMIN = 140, VBAS = 130, VREP = 96, POI = 44; let plein = false, hAv = 0, hV = 0, hGd = 0, lGd = 0, clav = null, auto = false;
const hRep = () => { const l = dispo()-POI; return Math.max(110, Math.min(120, l-VBAS), l-VMIN); };
/* (26/12/2026) très petit téléphone (moins de 200 px de feuille au repos) : le Catalogue au repos ne montrait que ses onglets et sa
   recherche, sans sa liste ; il s'ouvre en pleine hauteur, un toucher de la poignée le ramène au repos.
   (27/12/2026) auto : cette pleine hauteur donnée d'office n'est pas un choix ; tant qu'aucun geste n'a touché la poignée, elle suit
   la place (ouvert pendant que le clavier réduisait la fenêtre, le Catalogue restait plein sur un téléphone de taille normale) ;
   un geste sur la poignée en fait un choix. */
const catPlein = n => n === 'cat' && !hMi && !paysage() && hRep() < 200;
function haut(h, fin, re) { if (fin) { auto = false; plein = false; hAv = innerHeight; hGd = h && innerWidth === lGd ? Math.max(hGd, innerHeight) : innerHeight; lGd = innerWidth; hV = h; if (h && !paysage()) { const m = hMax(); if (re ? re > 1 : h >= m) { h = m; plein = true; } else h = Math.min(h, hRep()); } } R.style.setProperty('--hf', h+'px'); if (fin) { const d = paysage() || !h ? 0 : dispo(), o = d ? Math.max(0, Math.min(h+POI, d-(plein ? VMIN : VREP))) : 0; R.style.setProperty('--occ', o+'px'); R.classList.toggle('vb', !!o && d-o < 204 /* (27/12/2026) la place de deux rangées de palette à toute largeur : un outil autre que celui du départ la met sur deux rangées dès 361 px */); cale(); } }
/* (26/12/2026) la place change sous une feuille ouverte (bandeau, hauteur de la fenêtre : barres du navigateur, clavier) : pleine, elle
   le reste ; au repos, elle reprend la hauteur demandée, replafonnée */
const repose = () => { const v = hV, a = auto, p = a ? catPlein(cour) : plein; haut(paysage() || p ? hMax() : v || parseFloat(R.style.getPropertyValue('--hf')) || 0, 1, p ? 2 : 1); hV = v; auto = a; };
/* (26/12/2026) clavier : là où il réduit la fenêtre (navigateurs intégrés aux applications, Firefox, anciens Chrome), la feuille au
   repos tombait à 110-170 px sous le champ où l'on tape (la recherche du Catalogue sans ses résultats). La fenêtre perd plus de
   120 px (hGd : la plus haute vue depuis que la feuille est ouverte) pendant une saisie dans la feuille : la feuille prend la
   pleine hauteur, et reprend son état quand la fenêtre revient. Un geste sur la poignée (u) rend la main.
   (27/12/2026) seulement sur un écran tactile (une fenêtre d'ordinateur étroite, rétrécie avec le curseur dans la recherche, passait
   en pleine hauteur) ; hGd repart de la fenêtre du moment à l'ouverture (il gardait la hauteur de la dernière fermeture). */
const champ = a => !!(a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !/^(range|checkbox|radio|button|submit|reset|color|file|image)$/.test(a.type)))), saisie = () => { const a = document.activeElement, f = cour && $(CIB[cour]); return !!(f && f.contains(a) && champ(a)); };
function suitFen() { if (!(tel() && cour && !paysage() && innerHeight !== hAv)) return;
  if (clav && innerHeight > clav.H-120) { const k = clav; clav = null; if (!k.u) { const p = k.a ? catPlein(cour) : k.p; haut(p ? hMax() : k.v, 1, p ? 2 : 1); auto = k.a; hV = k.v; return; } }
  else if (!clav && innerHeight < hGd-120 && saisie() && matchMedia('(pointer:coarse)').matches) clav = { v: hV, p: plein, a: auto, H: hGd };
  if (clav && !clav.u) return haut(hMax(), 1, 2); repose(); }
let bAv = -1, roB = null; const vusB = new WeakSet();
function suitBande() { if (!tel()) return; const l = flux(); if (roB) for (const e of l) if (!vusB.has(e)) { vusB.add(e); roB.observe(e, { box: 'border-box' }); } const b = bande(l); if (b === bAv) return; bAv = b; R.style.setProperty('--bandeau', b+'px'); if (cour) repose(); else cale(); }
function ferme() { cour = null; clav = null; R.classList.remove('f'); for (const i of ['sidebar', 'panel', 'libPanel', 'telPlus', 'telPoi']) $(i) && $(i).classList.remove('ouv'); haut(0, 1); marque(); }
function marque() { document.querySelectorAll('#telOng button').forEach(b => { const s = b.dataset.o === cour || (cour === 'mep' && b.dataset.o === 'plus'); b.setAttribute('aria-selected', s); b.lastChild.textContent = tr(ONG.find(o => o[0] === b.dataset.o)[1]); }); }
function ouvre(n) {
  if (M) marcheFin();
  if (n === cour) return ferme(); if (!cour && !champ(document.activeElement)) hGd = 0;
  const Hc = clav ? clav.H : innerHeight; /* (27/12/2026) clavier ouvert (onglet touché, composant choisi dans la recherche) : la feuille se taille sur la fenêtre d'avant le clavier, elle restait à 42 % de la fenêtre réduite */
  clav = null; if (n === 'plus') menuPlus(); R.classList.remove('dem'); const clic = i => { try { $(i).click(); } catch (e) {} };
  if (n === 'scene') { if (MODE !== 'scene' || $('panel').classList.contains('mep-on')) clic('pt-scene'); } else if (n === 'reg') { if (MODE === 'scene' || $('panel').classList.contains('mep-on')) clic('pt-params'); } else if (n === 'mep') clic('pt-mep');
  for (const i of ['sidebar', 'panel', 'libPanel', 'telPlus']) $(i).classList.toggle('ouv', i === CIB[n]); cour = n; R.classList.add('f'); $('telPoi').classList.add('ouv'); $('telTitre').textContent = tr(n === 'lib' ? 'Ma bibliothèque' : n === 'mep' ? 'Mise en page' : ONG.find(o => o[0] === n)[1]);
  const a = catPlein(n); haut(paysage() ? hMax() : hMi || Math.round(Hc*(n === 'cat' ? .5 : .42)), 1, a ? 2 : 1); auto = a; $(CIB[n]).scrollTop = 0; marque(); }
function construit() { if (pret) return; pret = true; const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  /* (26/12/2026) le bandeau arrive après la page et change de hauteur (retour à la ligne, langue) : le body a une hauteur fixe, on suit donc ses enfants */
  try { roB = window.ResizeObserver ? new ResizeObserver(() => suitBande()) : null; new MutationObserver(() => suitBande()).observe(document.body, { childList: true }); addEventListener('resize', () => { suitFen(); suitBande(); /* (27/12/2026) dans cet ordre : suitBande pose hAv, et suitFen n'examinait plus la sortie du mode clavier quand le bandeau changeait de hauteur avec la fenêtre */ }); } catch (e) {}
  const u = s => `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+s+'</svg>')}")`;
  const st2 = document.createElement('style'); st2.textContent = `#recenter{--ic:${u('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><circle cx="12" cy="12" r="2.4"/>')}}#bpoWalkBtn{--ic:${u('<circle cx="13" cy="4.2" r="1.7"/><path d="M12.5 8l-1 6 3 2.500 1 5M11.500 14l-2.500 7M12.500 8L8.500 10.500 8 14M12.500 8l3 3 3 .8"/>')}}`; document.head.appendChild(st2);
  const o = document.createElement('nav'); o.id = 'telOng'; o.innerHTML = ONG.map(([k]) => `<button type="button" data-o="${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg><span></span></button>`).join(''); document.body.appendChild(o); o.onclick = e => { const b = e.target.closest('button'); if (b) ouvre(b.dataset.o); };
  const p = document.createElement('div'); p.id = 'telPoi'; p.innerHTML = '<span id="telTitre"></span><button type="button" id="telX">✕</button>'; document.body.appendChild(p); $('telX').onclick = ferme;
  let d = null, tapP = false; p.addEventListener('pointerdown', e => { if (e.target.id === 'telX' || paysage()) return; tapP = false; d = { y: e.clientY, h: parseFloat(R.style.getPropertyValue('--hf')) || 0, b: 0, t: performance.now(), m: hMax() /* (26/12/2026) mesuré une fois par geste : hMax() lit la mise en page */ }; p.setPointerCapture(e.pointerId); }); p.addEventListener('pointermove', e => { if (!d || !cour) return; d.b = Math.max(d.b, Math.abs(e.clientY-d.y)); haut(Math.max(0, Math.min(d.m, d.h+d.y-e.clientY))); });
  /* (26/12/2026) lim : la plus haute feuille au repos (celle qui laisse VMIN px de vue). Un toucher agrandit toute feuille qui n'est pas
     plus haute que le Catalogue à son ouverture (sous le bandeau de l'essai, il dépassait 70 % du maximum : le toucher le rapetissait) ;
     tirée plus haut que lim, la feuille va en pleine hauteur au lieu de redescendre ; ramenée du plein dans cette zone (entre lim et
     78 % du maximum), elle se pose à lim. */
  /* (26/12/2026) fenêtre basse (repos plafonné sous 160 px) : la feuille ne se ferme que tirée 50 px sous son repos (à 110 px fixes, un
     toucher qui dérapait de 6 px la fermait), et un tirage lâché entre les deux la rend à son repos sans rien mémoriser (hMi restait
     à 160 px, hauteur que la fenêtre n'offrait pas, et servait ensuite à toutes les feuilles). Feuille fermée par ailleurs pendant
     le geste (croix, onglet) : le doigt levé ne la rouvre pas à moitié.
     (27/12/2026) le seuil passe à 200 px, celui où le Catalogue s'ouvre plein (entre 160 et 200, un toucher qui dérapait enregistrait
     hMi et le Catalogue ne s'ouvrait plus plein). Pendant le clavier (k), le repos demandé est celui d'avant le clavier (r42) et
     rien n'est mémorisé : la feuille gardait, clavier refermé, la hauteur prise dans la fenêtre réduite. */
  const lache = e => { if (!d) return; if (!cour) { d = null; return; } const k = clav, r42 = k && !k.p ? k.v : Math.round((k ? k.H : innerHeight)*.42); if (k) k.u = 1; const h = parseFloat(R.style.getPropertyValue('--hf')), m = hMax(), lim = hRep(), vite = (e.clientY-d.y)/Math.max(1, performance.now()-d.t), c = d.b < 6; const h0 = d.h; d = null; tapP = c; if (c) { const r = h0 > Math.max(m*.7, Math.min(lim, Math.round(innerHeight*.5))); return haut(r ? r42 : m, 1, r ? 1 : 2); } if (h < Math.min(110, lim-50) || vite > .9) return ferme(); if (h > m*.78 || vite < -.9 || (h > lim+8 && h >= h0)) return haut(m, 1, 2); if (lim < 200 || k) return haut(plein ? r42 : hV || lim, 1, 1); hMi = Math.round(Math.max(160, h)); haut(hMi, 1, 1); }; p.addEventListener('pointerup', lache); p.addEventListener('pointercancel', lache);
  /* (26/12/2026) le toucher de la poignée agit au lever du doigt : la feuille bouge, et le clic que le navigateur fabrique ensuite tombait
     sur ce qui venait de passer sous le doigt (un composant du catalogue, choisi sans le vouloir, qui menait à ses réglages ; le menu
     de vue quand la feuille redescendait). Un toucher de la poignée ne fabrique plus de clic ; la croix garde le sien.
     (27/12/2026) avec le clic partaient le mousedown et la perte de foyer qui l'accompagnent : un menu contextuel de la page (appui
     long sur un objet) restait ouvert par-dessus la feuille, et le champ en cours de saisie gardait le foyer, clavier ouvert. Après
     un toucher, la poignée reçoit un mousedown de synthèse (les menus de la page se ferment sur lui) et le champ perd le foyer.
     En paysage la poignée ne bouge pas : rien n'est retenu. */
  p.addEventListener('touchend', e => { if (e.target.id === 'telX' || !e.cancelable || paysage()) return; e.preventDefault(); if (!tapP) return; tapP = false; const t = e.changedTouches[0], a = document.activeElement; if (t) souris('mousedown', t.clientX, t.clientY, p); if (champ(a)) a.blur(); }, { passive: false });
  const q = document.createElement('div'); q.id = 'telPlus'; document.body.appendChild(q);
  // choisir un composant dans le catalogue mène à ses réglages
  $('cat-list').addEventListener('click', e => { if (!tel() || cour !== 'cat') return; const b = e.target.closest('button'); if (!b) return; const c0 = CAT; setTimeout(() => { let sous = false; try { const c = curCat(); sous = !!(c && c.subs && c.subs.length) && c0 !== CAT; } catch (x) {} if (!sous && cour === 'cat') ouvre(MODE === 'scene' ? 'scene' : 'reg'); }, 140); });
}
function menuPlus() { const q = $('telPlus'), L = [['Rendu photo', () => { ferme(); window.BPO_photoRender ? BPO_photoRender() : $('bpo-pt-btn').click(); }, 1], ['Demander à BPO', () => { ferme(); R.classList.add('dem'); const i = document.querySelector('#bpoPromptBar input'); i && i.focus(); }], ['Mise en page', () => ouvre('mep')], ['Quatre vues', () => { ferme(); $('layoutBtn').click(); }], ['Thème clair ou sombre', () => $('themeBtn').click()], ['Préférences', () => { ferme(); $('prefsBtn').click(); }], ['Tutoriels', () => { ferme(); $('tutoBtn').click(); }], ['Moulinette 3D', () => $('moulLink').click()], ['Mon compte', () => $('acctLink').click()], ['À propos', () => { ferme(); $('aboutBtn').click(); }]];
  const s = $('langsel'); if (s && !langAv) langAv = [s.parentNode, s.nextSibling]; s && s.remove(); q.innerHTML = ''; for (const [t, f, fort] of L) { const b = document.createElement('button'); b.type = 'button'; b.textContent = tr(t); if (fort) b.className = 'fort'; b.onclick = f; q.appendChild(b); } if (s) { const l = document.createElement('label'); l.append(tr('Langue'), s); q.appendChild(l); } }
const mq = [matchMedia('(max-width:1023px) and (orientation:portrait)'), matchMedia('(pointer:coarse) and (orientation:landscape) and (max-height:500px)')];
/* (28/12/2026) paysage : Chrome sur iPhone (et les autres navigateurs qui ne sont pas Safari) met déjà la page en retrait de l'encoche,
   tout en annonçant cette marge à la page : elle était comptée deux fois, 60 px perdus à gauche. Classe retrait : on ne l'ajoute plus,
   et la bande laissée par le navigateur prend la couleur de la colonne. Safari donne toute la largeur : rien n'y change. */
function retrait() { const long = Math.max(screen.width, screen.height); R.classList.toggle('retrait', paysage() && /iPhone|iPod/.test(navigator.userAgent) && /(CriOS|EdgiOS|FxiOS|GSA|OPT|OPiOS|DuckDuckGo|Brave)\b/.test(navigator.userAgent) && R.clientWidth < long-20); }
function regle() { retrait(); const v = mq.some(m => m.matches); if (v === tel() && (pret || !v)) { if (v && cour) { clav = null; const a = catPlein(cour); haut(paysage() ? hMax() : Math.min(hMax(), hMi || Math.round(innerHeight*.42)), 1, a ? 2 : 1); auto = a; } return; } if (v) { construit(); try { SDP_OPEN = localStorage.getItem(CLE_SDP) === '1'; DIRTY = true; } catch (e) {} /* bilan replié au départ, choix mémorisé */ R.classList.add('tel'); bAv = -1; suitBande(); menuPlus(); ferme(); const m = document.querySelector('meta[name=viewport]'); m && (m.content = 'width=device-width,initial-scale=1,viewport-fit=cover'); }
  else if (pret) { ferme(); R.classList.remove('tel', 'dem'); bAv = -1; const s = $('langsel'); if (s && langAv) { langAv[0].insertBefore(s, langAv[1]); langAv = null; } } cale(); }
function init() { if (!$('vp') || !$('panel')) return; addEventListener('resize', retrait); gestes(); joystick(); regle(); mq.forEach(m => m.addEventListener ? m.addEventListener('change', () => setTimeout(regle, 60)) : m.addListener(regle)); document.addEventListener('bpo-lang', () => setTimeout(() => { if (tel()) { menuPlus(); marque(); } }, 50)); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
addEventListener('load', () => [600, 2500].forEach(t => setTimeout(() => tel() && marque(), t)));
window.BPO_mobile = { vise: (x, y) => [vise(x, y), viseLoin] /* rang de l'objet, distance en m */, pied, eau, terre, aTerre, solCle, solVise, solPret: () => Promise.all(aLire()), ouvre, ferme, marche: marcheDebut /* commence, ou finit */, finMarche: () => marcheFin(), enMarche: () => !!M, voir: () => { if (tel()) { if (M) marcheFin(); ferme(); } } };
})();
