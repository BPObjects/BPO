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
/* objet réellement touché : rayon de l'œil contre les faces des objets de la scène */
function vise(x, y, seuls) { try { const v = wglVP(), q = $('gizov').getBoundingClientRect(), n = a => { const l = Math.hypot(...a) || 1; return a.map(k => k/l); }, X = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]], S = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2], D = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
    const o = v.eye, f = n(D(v.tgt, o)), d0 = n([-f[2], 0, f[0]]), u = X(d0, f), t = Math.tan(v.fov/2), a = ((x-q.left)/v.W*2-1)*t*v.as, b = (1-(y-q.top)/v.H*2)*t, d = f.map((k, i) => k+d0[i]*a+u[i]*b); let best = -1, bt = 1e9;
    SCENE.instances.forEach((it, i) => { if (seuls && !seuls.includes(i)) return; let B, Y; try { B = scnBBox(it); Y = scnYbounds(it); } catch (e) { return; } if (!it.rotX && !it.rotZ) { let t0 = 0, t1 = bt; for (const [k, m, M1] of [[0, B.x0, B.x1], [1, Y.mn, Y.mx], [2, B.z0, B.z1]]) { const p = (m-.05-o[k])/(d[k] || 1e-9), r = (M1+.05-o[k])/(d[k] || 1e-9); t0 = Math.max(t0, Math.min(p, r)); t1 = Math.min(t1, Math.max(p, r)); } if (t0 > t1) return; }
      let F; try { F = instanceFaces(it); } catch (e) { return; } for (const g of F || []) { const V = g.verts; if (!V) continue; for (let j = 1; j+1 < V.length; j++) { const e1 = D(V[j], V[0]), e2 = D(V[j+1], V[0]), P = X(d, e2), k = S(e1, P); if (Math.abs(k) < 1e-12) continue; const T = D(o, V[0]), w = S(T, P)/k; if (w < 0 || w > 1) continue; const Q = X(T, e1), z = S(d, Q)/k; if (z < 0 || w+z > 1) continue; const h = S(e2, Q)/k; if (h > .02 && h < bt) { bt = h; best = i; } } } }); return best; } catch (e) { return -1; } }
const special = () => { try { return !!(PLAT_GIZ || PLAT_POINTAGE || VEG_PLANT || SCN_PEDIT); } catch (e) { return true; } };
/* un objet qui remplit l'écran (la maison où l'on se trouve) ne se glisse pas : la vue ne tournerait plus */
function immense(i) { try { const it = SCENE.instances[i], B = scnBBox(it), Y = scnYbounds(it), v = wglVP(); let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const x of [B.x0, B.x1]) for (const y of [Y.mn, Y.mx]) for (const z of [B.z0, B.z1]) { const p = wglProjPt(v, [x, y, z]); if (!p) return true; a = Math.min(a, p.x); b = Math.max(b, p.x); c = Math.min(c, p.y); d = Math.max(d, p.y); } const k = (m, M1, L) => (Math.min(L, M1)-Math.max(0, m))/L; return k(a, b, v.W) > .9 && k(c, d, v.H) > .5; } catch (e) { return true; } }
/* saisit l'objet i comme le ferait la souris sur sa poignée centrale : aimantation, annulation et groupe suivent */
function saisit(i) { let g0, l0; try { const it = SCENE.instances[i], p = wglProjPt(wglVP(), [it.x/100, (it.y || 0)/100, it.z/100]), r = $('gizov').getBoundingClientRect(); if (!p) return null; g0 = SCN_GIZS; l0 = SCN_LIGHT_HITS; SCN_GIZS = [{ idx: i, px: p.x, py: p.y }]; SCN_LIGHT_HITS = []; souris('mousedown', p.x+r.left, p.y+r.top, $('gizov')); SCN_LIGHT_HITS = l0; return [p.x+r.left, p.y+r.top]; } catch (e) { if (g0) { SCN_GIZS = g0; SCN_LIGHT_HITS = l0; } return null; } }
/* appui bref : sélectionne l'objet touché, où qu'on le touche */
function choisit(x, y) { const i = special() ? -1 : vise(x, y); if (i < 0) return false; if (!scnSelIs(i)) { scnSelSingle(i); try { buildSceneUI(); } catch (e) {} } try { drawGizov(); } catch (e) {} DIRTY = true; return true; }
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
  if (G.m === 'deux' && T.length >= 2) { if (G.natif) return; const n = deux(T), c = WGL.cam, h = ($('vp').clientHeight || 600); c.r = Math.max(.05, Math.min(4000, c.r*G.d/n.d)); WGL.pan(n.x-G.x, n.y-G.y, h); G.x = n.x; G.y = n.y; G.d = n.d; redessine(); return; }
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
  else if (G.m === 'orbite' && !G.bouge && e.type === 'touchend') { const z = $('gizov'); if (choisit(G.x0, G.y0)) { G = null; redessine(); return; } souris('mousedown', G.x0, G.y0, z); souris('mouseup', G.x0, G.y0, window); redessine(); }
  // un doigt levé après un pincement : on attend le suivant, sans saut de la vue
  G = e.touches.length ? { m: 'fini' } : null; if (!G) redessine();
}
function gestes() { const v = $('vp'); if (!v || v._gestes) return; v._gestes = 1; v.addEventListener('touchstart', touche, { passive: false }); v.addEventListener('touchmove', glisse, { passive: false }); v.addEventListener('touchend', leve); v.addEventListener('touchcancel', leve);
  // à deux doigts, l'orbite native de #glcv ne doit pas s'en mêler
  addEventListener('pointermove', e => { if (G && G.m !== 'orbite' && e.pointerType === 'touch' && e.target === $('glcv')) e.stopImmediatePropagation(); }, true); }

/* ======================= marche au joystick ======================= */
/* Écran tactile, mode Scène : le bonhomme est la manette. Un pouce le pousse pour marcher, l'autre doigt regarde autour.
   Les pieds suivent les sols, escaliers et terrains des objets ; l'eau est portée ; les murs se traversent. */
const HY = 1.65; let M = null;
const tactile = () => tel() || matchMedia('(pointer:coarse)').matches;
/* sols de la scène : triangles proches de l'horizontale, rangés par cases de 1 m */
function sols() { const c = new Map(), F = []; let n = 0; for (const it of SCENE.instances || []) { if (!it || /^(vegetation|arbre|humain|personnage|furn|fabprod|cuisine|sanitaire|vehicule|meuble)$/.test(it.mode)) continue; let fs; try { fs = instanceFaces(it); } catch (e) { continue; }
    for (const f of fs || []) { const V = f.verts; if (!V || V.length < 3 || f.veg || f.opq || !f.n || Math.abs(f.n[1]) < .55) continue; for (let i = 1; i+1 < V.length; i++) { const t = [V[0], V[i], V[i+1]], x0 = Math.floor(Math.min(t[0][0], t[1][0], t[2][0])), x1 = Math.floor(Math.max(t[0][0], t[1][0], t[2][0])), z0 = Math.floor(Math.min(t[0][2], t[1][2], t[2][2])), z1 = Math.floor(Math.max(t[0][2], t[1][2], t[2][2]));
        if ((x1-x0+1)*(z1-z0+1) > 400) { F.push(t); continue; } if (++n > 260000) return { c, F }; for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = x+','+z; let l = c.get(k); if (!l) c.set(k, l = []); l.push(t); } } } } return { c, F }; }
function solSous(x, z, max) { let h = max >= 0 ? 0 : -1e9; const test = t => { const [a, b, c] = t, d = (b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]); if (Math.abs(d) < 1e-9) return; const u = ((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/d, v = ((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/d; if (u < -.001 || v < -.001 || u+v > 1.001) return; const y = u*a[1]+v*b[1]+(1-u-v)*c[1]; if (y <= max && y > h) h = y; };
  const l = M.s.c.get(Math.floor(x)+','+Math.floor(z)); l && l.forEach(test); M.s.F.forEach(test); return h > -1e8 ? h : 0; }
function poseOeil() { const c = WGL.cam, d = [Math.sin(c.ph)*Math.sin(c.th), Math.cos(c.ph), Math.sin(c.ph)*Math.cos(c.th)]; c.tx = M.x-d[0]*c.r; c.ty = M.y-d[1]*c.r; c.tz = M.z-d[2]*c.r; }
function marcheDebut() { if (M) return marcheFin(); if (MODE !== 'scene') { if (tel()) ouvre('scene'); return; } if (tel()) ferme(); const c = WGL.cam, g = { r: c.r, th: c.th, ph: c.ph };
  try { if (PLAT_GIZ) platGizEnd(); } catch (e) {} try { SCENE.sel = -1; SCENE.selSet = []; drawGizov(); } catch (e) {}
  const e0 = [c.tx+c.r*Math.sin(c.ph)*Math.sin(c.th), c.ty+c.r*Math.cos(c.ph), (c.tz||0)+c.r*Math.sin(c.ph)*Math.cos(c.th)], D = Math.min(c.r*.8, 15);
  M = { g, s: { c: new Map(), F: [] }, x: e0[0], y: e0[1], z: e0[2], vx: 0, vz: 0, jx: 0, jy: 0, pas: 0, t: 0, a: null, k: {}, vy: 0, uy: 0, libre: false }; try { M.s = sols(); } catch (e) {}
  const X = (c.tx||0)+Math.sin(c.th)*D, Z = (c.tz||0)+Math.cos(c.th)*D; M.p = solSous(X, Z, 3); M.a = { k: 0, de: [e0[0], e0[1], e0[2], c.ph, c.r], a: [X, M.p+HY, Z, 1.52, .6] };
  modeMarche(false); R.classList.add('marche'); const j = $('telJoy'); j.style.display = 'block'; $('telCote').style.display = 'flex'; const b = $('telAide'); b.textContent = tr('Pousse le bonhomme pour marcher. Glisse ailleurs pour regarder.'); b.style.opacity = 1; b.style.display = 'block'; setTimeout(() => b.style.opacity = 0, 4200); setTimeout(() => { if (!M) b.style.display = 'none'; }, 5000); M.raf = requestAnimationFrame(marchePas); }
function modeMarche(l) { if (!M) return; if (M.libre && !l) { M.p = solSous(M.x, M.z, M.y); M.yb = M.y; M.pose = 1; } M.libre = l; M.vy = M.uy = 0; $('telPied').setAttribute('aria-pressed', !l); $('telLibre').setAttribute('aria-pressed', l); $('telMont').style.visibility = l ? 'visible' : 'hidden'; }
function marcheFin() { if (!M) return; cancelAnimationFrame(M.raf); const c = WGL.cam, g = M.g, f = [-Math.sin(c.th), -Math.cos(c.th)], d = Math.min(g.r, 11); c.r = Math.min(g.r, 16); c.ph = Math.min(g.ph, 1.32); c.tx = M.x+f[0]*d; c.tz = M.z+f[1]*d; c.ty = Math.max(1, M.y-HY+1); M = null; R.classList.remove('marche'); for (const i of ['telJoy', 'telCote', 'telAide']) $(i).style.display = 'none'; redessine(); }
function marchePas(ms) { if (!M) return; M.raf = requestAnimationFrame(marchePas); if (MODE !== 'scene' || !WGL.gActive) return marcheFin(); const dt = Math.min(.05, M.t ? (ms-M.t)/1000 : .016); M.t = ms; const c = WGL.cam;
  if (M.a) { M.a.k = Math.min(1, M.a.k+dt/.8); const q = M.a.k, e = q*q*(3-2*q), v = M.a.de.map((x, i) => x+(M.a.a[i]-x)*e); [M.x, M.y, M.z, c.ph, c.r] = v; if (q === 1) M.a = null; }
  else { const K = M.k; let jx = M.jx+(K.d ? 1 : 0)-(K.g ? 1 : 0), jy = M.jy+(K.h ? 1 : 0)-(K.b ? 1 : 0), m = Math.hypot(jx, jy); if (m > 1) { jx /= m; jy /= m; m = 1; } const V = m ? (1.1+3.9*m*m)*Math.min(1, m*2.2)/m : 0, st = Math.sin(c.th), ct = Math.cos(c.th), wx = (ct*jx-st*jy)*V, wz = (-st*jx-ct*jy)*V, a = 1-Math.exp(-dt*9);
    if (M.libre) { const V2 = V*(1+Math.min(3, Math.max(0, M.y-3)*.12)), sp = Math.sin(c.ph), cp = Math.cos(c.ph), f = [-sp*st, -cp, -sp*ct]; M.vx += ((ct*jx+f[0]*jy)*V2-M.vx)*a; M.vz += ((-st*jx+f[2]*jy)*V2-M.vz)*a; M.vy += (f[1]*jy*V2+M.uy*(2.6+Math.max(0, M.y-3)*.25)-M.vy)*a; M.x += M.vx*dt; M.z += M.vz*dt; M.y = Math.max(.35, Math.min(400, M.y+M.vy*dt)); }
    else { M.vx += (wx-M.vx)*a; M.vz += (wz-M.vz)*a;
    M.x += M.vx*dt; M.z += M.vz*dt; const vit = Math.hypot(M.vx, M.vz); if (vit > .05) M.p = solSous(M.x, M.z, M.p+.38); M.pas += vit*dt; const bob = calme ? 0 : Math.sin(M.pas*4.4)*.022*Math.min(1, vit/1.5), y = M.p+HY; M.yb = M.yb == null ? y : M.yb+(y-M.yb)*(1-Math.exp(-dt*(M.pose ? 4 : 10))); if (M.pose && Math.abs(M.yb-y) < .02) M.pose = 0; M.y = M.yb+bob; } }
  poseOeil(); const amb = $('ambcv'); if (!amb || amb.style.display === 'none') redessine(); }
const calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
function joystick() { const v = $('vp'), j = document.createElement('div'); j.id = 'telJoy'; j.setAttribute('role', 'application'); j.setAttribute('aria-label', tr('Se déplacer')); const P = 'position:absolute;display:none;z-index:46;';
  j.style.cssText = P+'left:18px;bottom:30px;width:136px;height:136px;border-radius:50%;background:rgba(18,22,30,.42);border:2px solid rgba(255,255,255,.38);touch-action:none;box-sizing:border-box;-webkit-user-select:none;user-select:none;';
  const fl = (a, c) => `<i style="position:absolute;${c};width:0;height:0;border:6px solid transparent;border-bottom:9px solid rgba(255,255,255,.65);transform:rotate(${a}deg)"></i>`;
  j.innerHTML = fl(0, 'left:60px;top:2px')+fl(90, 'right:3px;top:58px')+fl(180, 'left:60px;bottom:2px')+fl(270, 'left:3px;top:58px')+'<b style="position:absolute;left:34px;top:34px;width:64px;height:64px;border-radius:50%;background:#ff8a3d;color:#1a1d23;display:grid;place-items:center;box-shadow:0 3px 14px rgba(0,0,0,.45)"><svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13" cy="4.200" r="1.700"/><path d="M12.500 8l-1 6 3 2.500 1 5M11.500 14l-2.500 7M12.500 8L8.500 10.500 8 14M12.500 8l3 3 3 .800"/></svg></b>';
  v.appendChild(j); const b = j.lastChild; let id = null; const va = e => { const q = j.getBoundingClientRect(); let x = (e.clientX-q.left-q.width/2)/44, y = (e.clientY-q.top-q.height/2)/44; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } if (M) { const z = m < .12; M.jx = z ? 0 : x; M.jy = z ? 0 : -y; } b.style.transform = `translate(${x*36}px,${y*36}px)`; };
  j.addEventListener('pointerdown', e => { id = e.pointerId; try { j.setPointerCapture(id); } catch (x) {} va(e); e.preventDefault(); e.stopPropagation(); }); j.addEventListener('pointermove', e => { if (e.pointerId === id) va(e); e.stopPropagation(); }); const fin = e => { if (e.pointerId !== id) return; id = null; if (M) M.jx = M.jy = 0; b.style.transform = ''; }; j.addEventListener('pointerup', fin); j.addEventListener('pointercancel', fin); for (const n of ['touchstart', 'touchmove', 'touchend']) j.addEventListener(n, e => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
  const co = document.createElement('div'); co.id = 'telCote'; co.style.cssText = P+'right:12px;bottom:32px;flex-direction:column;align-items:flex-end;gap:10px;'; const bs = 'height:46px;border-radius:23px;border:0;background:rgba(18,22,30,.82);color:#fff;font:600 15px system-ui;-webkit-user-select:none;user-select:none;touch-action:manipulation;';
  co.innerHTML = `<div id="telMont" style="display:flex;gap:10px"><button type="button" data-u="1" style="${bs}width:54px;height:54px;border-radius:27px;font-size:20px">▲</button><button type="button" data-u="-1" style="${bs}width:54px;height:54px;border-radius:27px;font-size:20px">▼</button></div><div style="${bs}display:flex;padding:4px;box-sizing:border-box"><button type="button" id="telPied"></button><button type="button" id="telLibre"></button></div><button type="button" id="telStop" style="${bs}padding:0 16px"></button>`; v.appendChild(co);
  const q = $('telStop'), noms = () => { q.textContent = '✕ '+tr('Quitter la marche'); $('telPied').textContent = tr('À pied'); $('telLibre').textContent = tr('Libre'); }; noms(); q.onclick = marcheFin; $('telPied').onclick = () => modeMarche(false); $('telLibre').onclick = () => modeMarche(true);
  co.querySelectorAll('[data-u]').forEach(u => { u.setAttribute('aria-label', tr(u.dataset.u > 0 ? 'Monter' : 'Descendre')); u.addEventListener('pointerdown', e => { if (M) M.uy = +u.dataset.u; try { u.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); }); for (const n of ['pointerup', 'pointercancel']) u.addEventListener(n, () => { if (M) M.uy = 0; }); u.addEventListener('contextmenu', e => e.preventDefault()); });
  const a = document.createElement('div'); a.id = 'telAide'; a.style.cssText = P+'left:50%;top:64px;transform:translateX(-50%);width:max-content;max-width:78%;padding:9px 14px;border-radius:12px;background:rgba(18,22,30,.82);color:#fff;font:500 15px/1.35 system-ui;text-align:center;pointer-events:none;transition:opacity .6s;'; v.appendChild(a);
  // le bouton existant garde son rôle au clavier et à la souris ; au doigt, il lance cette marche
  v.addEventListener('click', e => { const w = e.target.closest && e.target.closest('#bpoWalkBtn'); if (w && tactile()) { e.stopImmediatePropagation(); e.preventDefault(); noms(); marcheDebut(); } }, true);
  const T = { arrowup: 'h', z: 'h', w: 'h', arrowdown: 'b', s: 'b', arrowleft: 'g', q: 'g', a: 'g', arrowright: 'd', d: 'd' }; addEventListener('keydown', e => { if (!M || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const k = e.key.toLowerCase(); if (k === 'escape') return marcheFin(); if (T[k]) { M.k[T[k]] = 1; e.preventDefault(); } }); addEventListener('keyup', e => { const k = T[(e.key || '').toLowerCase()]; if (M && k) M.k[k] = 0; }); }
function regard(e, n) { const t = e.targetTouches[0]; e.preventDefault(); if (n === 'debut' || !M.o) { M.o = t ? [t.clientX, t.clientY, t.identifier] : null; return; } if (!t) { M.o = null; return; } if (t.identifier === M.o[2] && !M.a) { const c = WGL.cam; c.th -= (t.clientX-M.o[0])*.0056; c.ph = Math.max(.55, Math.min(2.6, c.ph-(t.clientY-M.o[1])*.0044)); } M.o = [t.clientX, t.clientY, t.identifier]; }

/* ======================= mise en page ======================= */
const css = `
html.tel{--ong:calc(56px + env(safe-area-inset-bottom));--tete:calc(48px + env(safe-area-inset-top));--hf:0px;--poi:44px}
html.tel,html.tel body{overflow:hidden;overscroll-behavior:none;-webkit-text-size-adjust:100%}
html.tel #app{display:block!important;position:fixed;inset:0;height:auto!important;transition:none}
html.tel header{position:absolute!important;top:0;left:0;right:0;height:var(--tete)!important;padding:env(safe-area-inset-top) 14px 0!important;display:flex!important;align-items:center;box-sizing:border-box;z-index:30}
html.tel #langbar,html.tel #majBand,html.tel #sbHandle,html.tel #panelHandle,html.tel #libHandle,html.tel #sbgrip,html.tel #libGrip{display:none!important}
html.tel #vp{position:absolute!important;top:var(--tete);left:0;right:0;bottom:calc(var(--ong) + var(--occ,0px));height:auto!important;width:auto!important}
html.tel #hint,html.tel #resetBtn,html.tel #layoutBtn,html.tel #themeBtn,html.tel #sceneBtn,html.tel #bpo-pt-btn,html.tel #bpo-pt-beta{display:none!important}
html.tel #undoBtn,html.tel #redoBtn,html.tel #recenter,html.tel #bpoWalkBtn{width:44px!important;height:44px!important;padding:0!important;border-radius:22px!important;font-size:19px;display:flex;align-items:center;justify-content:center}
html.tel #undoBtn{top:8px!important;right:58px!important;left:auto!important}html.tel #redoBtn{top:8px!important;right:8px!important;left:auto!important}
html.tel #recenter,html.tel #bpoWalkBtn{font-size:0!important;left:8px!important;right:auto!important;top:auto!important}
html.tel #recenter{bottom:34px!important}html.tel #bpoWalkBtn{bottom:86px!important}
html.tel #recenter>*,html.tel #bpoWalkBtn>*{display:none}
html.tel #recenter::before,html.tel #bpoWalkBtn::before{content:"";width:22px;height:22px;background:currentColor;-webkit-mask:var(--ic) center/contain no-repeat;mask:var(--ic) center/contain no-repeat}
html.tel #viewOverlay{left:auto!important;right:110px!important;top:8px!important;height:44px!important;padding:0!important;border-radius:22px!important;overflow:hidden}
html.tel #viewOverlay span{display:none}html.tel #viewOverlay select{height:44px!important;width:132px;font-size:16px!important;border:0!important;background-color:transparent!important;padding:0 6px 0 14px!important}
html.tel #northRose{top:60px!important;bottom:auto!important;left:6px!important;right:auto!important;transform:scale(.68);transform-origin:0 0}
#telPied,#telLibre{height:38px;padding:0 15px;border:0;border-radius:19px;background:none;color:#fff;font:600 15px system-ui}#telPied[aria-pressed=true],#telLibre[aria-pressed=true]{background:#ff8a3d;color:#1a1d23}
html.marche #recenter,html.marche #bpoWalkBtn,html.marche #northRose,html.marche #dims{display:none!important}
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
html.tel #prefsPanel{position:fixed!important;left:8px!important;right:8px!important;top:calc(var(--tete) + 8px)!important;width:auto!important;max-width:none!important;max-height:calc(100dvh - var(--tete) - var(--ong) - 24px)!important;overflow:auto!important;z-index:68!important}
@media(orientation:landscape){html.tel{--ong:0px;--tete:0px;--rail:calc(64px + env(safe-area-inset-left));--lar:calc(min(350px,46vw) + env(safe-area-inset-right))}
html.tel header{display:none!important}
html.tel #vp{left:var(--rail);right:0;top:0;bottom:0}html.tel.f #vp{right:var(--lar)}
html.tel #telOng{top:0;bottom:0;right:auto;width:var(--rail);height:auto;flex-direction:column;border-top:0;border-right:1px solid var(--ln);padding:4px 0 4px env(safe-area-inset-left)}
html.tel #sidebar,html.tel #panel,html.tel #libPanel,html.tel #telPlus{left:auto!important;width:var(--lar)!important;top:44px!important;bottom:0!important;height:auto!important;border-left:1px solid var(--ln)!important;padding-right:calc(14px + env(safe-area-inset-right))!important}
html.tel #telPoi.ouv{left:auto;width:var(--lar);top:0;bottom:auto;border-radius:0;box-shadow:none;border-left:1px solid var(--ln);cursor:default;padding-right:env(safe-area-inset-right)}#telPoi::before{display:none}
html.tel.dem #bpoPromptBar{left:calc(var(--rail) + 8px)!important;bottom:8px!important}html.tel.f #viewOverlay{display:none!important}}
`;
const I = { cat: '<path d="M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z"/>', scene: '<path d="M3 18l6-9 4 6 2.5-3.5L21 18zM16.5 7.5h.01"/><circle cx="16.5" cy="7" r="1.8"/>', reg: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', lib: '<path d="M6 4h12v16l-6-4-6 4z"/>', plus: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>' };
const ONG = [['cat', 'Catalogue'], ['scene', 'Scène'], ['reg', 'Réglages'], ['lib', 'Biblio'], ['plus', 'Plus']], CIB = { cat: 'sidebar', scene: 'panel', reg: 'panel', lib: 'libPanel', mep: 'panel', plus: 'telPlus' };
let cour = null, hMi = 0, pret = false, langAv = null;
const tel = () => R.classList.contains('tel'), paysage = () => innerWidth > innerHeight, hMax = () => innerHeight-(paysage() ? 38 : 48)-(paysage() ? 48 : 56)-44-6;
const cale = () => { requestAnimationFrame(() => { try { dispatchEvent(new Event('resize')); } catch (e) {} }); };
function haut(h, fin) { R.style.setProperty('--hf', h+'px'); if (fin) { R.style.setProperty('--occ', paysage() || !h ? '0px' : Math.min(h, Math.round(innerHeight*.46))+44+'px'); cale(); } }
function ferme() { cour = null; R.classList.remove('f'); for (const i of ['sidebar', 'panel', 'libPanel', 'telPlus', 'telPoi']) $(i) && $(i).classList.remove('ouv'); haut(0, 1); marque(); }
function marque() { document.querySelectorAll('#telOng button').forEach(b => { const s = b.dataset.o === cour || (cour === 'mep' && b.dataset.o === 'plus'); b.setAttribute('aria-selected', s); b.lastChild.textContent = tr(ONG.find(o => o[0] === b.dataset.o)[1]); }); }
function ouvre(n) {
  if (M) marcheFin();
  if (n === cour) return ferme(); if (n === 'plus') menuPlus(); R.classList.remove('dem'); const clic = i => { try { $(i).click(); } catch (e) {} };
  if (n === 'scene') { if (MODE !== 'scene' || $('panel').classList.contains('mep-on')) clic('pt-scene'); } else if (n === 'reg') { if (MODE === 'scene' || $('panel').classList.contains('mep-on')) clic('pt-params'); } else if (n === 'mep') clic('pt-mep');
  for (const i of ['sidebar', 'panel', 'libPanel', 'telPlus']) $(i).classList.toggle('ouv', i === CIB[n]); cour = n; R.classList.add('f'); $('telPoi').classList.add('ouv'); $('telTitre').textContent = tr(n === 'lib' ? 'Ma bibliothèque' : n === 'mep' ? 'Mise en page' : ONG.find(o => o[0] === n)[1]);
  haut(paysage() ? hMax() : hMi || Math.round(innerHeight*(n === 'cat' ? .5 : .42)), 1); $(CIB[n]).scrollTop = 0; marque(); }
function construit() { if (pret) return; pret = true; const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const u = s => `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+s+'</svg>')}")`;
  const st2 = document.createElement('style'); st2.textContent = `#recenter{--ic:${u('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><circle cx="12" cy="12" r="2.4"/>')}}#bpoWalkBtn{--ic:${u('<circle cx="13" cy="4.2" r="1.7"/><path d="M12.5 8l-1 6 3 2.500 1 5M11.500 14l-2.500 7M12.500 8L8.500 10.500 8 14M12.500 8l3 3 3 .8"/>')}}`; document.head.appendChild(st2);
  const o = document.createElement('nav'); o.id = 'telOng'; o.innerHTML = ONG.map(([k]) => `<button type="button" data-o="${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg><span></span></button>`).join(''); document.body.appendChild(o); o.onclick = e => { const b = e.target.closest('button'); if (b) ouvre(b.dataset.o); };
  const p = document.createElement('div'); p.id = 'telPoi'; p.innerHTML = '<span id="telTitre"></span><button type="button" id="telX">✕</button>'; document.body.appendChild(p); $('telX').onclick = ferme;
  let d = null; p.addEventListener('pointerdown', e => { if (e.target.id === 'telX' || paysage()) return; d = { y: e.clientY, h: parseFloat(R.style.getPropertyValue('--hf')) || 0, b: 0, t: performance.now() }; p.setPointerCapture(e.pointerId); }); p.addEventListener('pointermove', e => { if (!d) return; d.b = Math.max(d.b, Math.abs(e.clientY-d.y)); haut(Math.max(0, Math.min(hMax(), d.h+d.y-e.clientY))); });
  const lache = e => { if (!d) return; const h = parseFloat(R.style.getPropertyValue('--hf')), m = hMax(), vite = (e.clientY-d.y)/Math.max(1, performance.now()-d.t), c = d.b < 6; const h0 = d.h; d = null; if (c) return haut(h0 > m*.7 ? Math.round(innerHeight*.42) : m, 1); if (h < 110 || vite > .9) return ferme(); if (h > m*.78 || vite < -.9) return haut(m, 1); hMi = Math.round(Math.max(160, h)); haut(hMi, 1); }; p.addEventListener('pointerup', lache); p.addEventListener('pointercancel', lache);
  const q = document.createElement('div'); q.id = 'telPlus'; document.body.appendChild(q);
  // choisir un composant dans le catalogue mène à ses réglages
  $('cat-list').addEventListener('click', e => { if (!tel() || cour !== 'cat') return; const b = e.target.closest('button'); if (!b) return; const c0 = CAT; setTimeout(() => { let sous = false; try { const c = curCat(); sous = !!(c && c.subs && c.subs.length) && c0 !== CAT; } catch (x) {} if (!sous && cour === 'cat') ouvre(MODE === 'scene' ? 'scene' : 'reg'); }, 140); });
}
function menuPlus() { const q = $('telPlus'), L = [['Rendu photo', () => { ferme(); window.BPO_photoRender ? BPO_photoRender() : $('bpo-pt-btn').click(); }, 1], ['Demander à BPO', () => { ferme(); R.classList.add('dem'); const i = document.querySelector('#bpoPromptBar input'); i && i.focus(); }], ['Mise en page', () => ouvre('mep')], ['Quatre vues', () => { ferme(); $('layoutBtn').click(); }], ['Thème clair ou sombre', () => $('themeBtn').click()], ['Préférences', () => { ferme(); $('prefsBtn').click(); }], ['Tutoriels', () => { ferme(); $('tutoBtn').click(); }], ['Moulinette 3D', () => $('moulLink').click()], ['Mon compte', () => $('acctLink').click()], ['À propos', () => { ferme(); $('aboutBtn').click(); }]];
  const s = $('langsel'); if (s && !langAv) langAv = [s.parentNode, s.nextSibling]; s && s.remove(); q.innerHTML = ''; for (const [t, f, fort] of L) { const b = document.createElement('button'); b.type = 'button'; b.textContent = tr(t); if (fort) b.className = 'fort'; b.onclick = f; q.appendChild(b); } if (s) { const l = document.createElement('label'); l.append(tr('Langue'), s); q.appendChild(l); } }
const mq = [matchMedia('(max-width:1023px) and (orientation:portrait)'), matchMedia('(pointer:coarse) and (orientation:landscape) and (max-height:500px)')];
function regle() { const v = mq.some(m => m.matches); if (v === tel() && (pret || !v)) { if (v && cour) haut(paysage() ? hMax() : Math.min(hMax(), hMi || Math.round(innerHeight*.42)), 1); return; } if (v) { construit(); try { SDP_OPEN = localStorage.getItem(CLE_SDP) === '1'; DIRTY = true; } catch (e) {} /* bilan replié au départ, choix mémorisé */ R.classList.add('tel'); menuPlus(); ferme(); const m = document.querySelector('meta[name=viewport]'); m && (m.content = 'width=device-width,initial-scale=1,viewport-fit=cover'); }
  else if (pret) { ferme(); R.classList.remove('tel', 'dem'); const s = $('langsel'); if (s && langAv) { langAv[0].insertBefore(s, langAv[1]); langAv = null; } } cale(); }
function init() { if (!$('vp') || !$('panel')) return; gestes(); joystick(); regle(); mq.forEach(m => m.addEventListener ? m.addEventListener('change', () => setTimeout(regle, 60)) : m.addListener(regle)); document.addEventListener('bpo-lang', () => setTimeout(() => { if (tel()) { menuPlus(); marque(); } }, 50)); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
addEventListener('load', () => [600, 2500].forEach(t => setTimeout(() => tel() && marque(), t)));
window.BPO_mobile = { ouvre, ferme, voir: () => { if (tel()) { if (M) marcheFin(); ferme(); } } };
})();
