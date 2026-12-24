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
const EN = { 'Catalogue': 'Catalogue', 'Scène': 'Scene', 'Réglages': 'Settings', 'Biblio': 'Library', 'Plus': 'More', 'Ma bibliothèque': 'My library', 'Rendu photo': 'Photo render', 'Demander à BPO': 'Ask BPO', 'Mise en page': 'Layout', 'Quatre vues': 'Four views', 'Thème clair ou sombre': 'Light or dark theme', 'Préférences': 'Preferences', 'Tutoriels': 'Tutorials', 'Moulinette 3D': 'Moulinette 3D', 'Mon compte': 'My account', 'À propos': 'About', 'Langue': 'Language', 'Fermer': 'Close', 'Agrandir ou réduire le panneau': 'Resize panel', 'Recentrer': 'Recentre', 'Se déplacer': 'Move around' };
const tr = s => { try { if (LANG === 'fr') return s; const t = typeof trI18N === 'function' ? trI18N(s) : 0; return t && t !== s ? t : EN[s] || s; } catch (e) { return s; } };

/* ======================= gestes ======================= */
/* En Scène, #gizov n'écoute que la souris. Règle au doigt : on ne déplace un objet que par ses poignées ;
   glisser ailleurs tourne la vue, un appui bref sélectionne, un appui long ouvre le menu contextuel. */
let G = null;
const redessine = () => { try { if (MODE === 'scene') scnRenderRAF(); else WGL.render(); } catch (e) {} };
const souris = (n, x, y, cible, b = 0) => cible.dispatchEvent(new MouseEvent(n, { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: b, buttons: n === 'mouseup' ? 0 : 1 }));
function poignee(x, y) { const r = $('gizov').getBoundingClientRect(), mx = x-r.left, my = y-r.top; let best = null, bd = 27; const vois = (a, b) => { if (a == null || b == null) return; const d = Math.hypot(a-mx, b-my); if (d < bd) { bd = d; best = [a+r.left, b+r.top]; } };
  try { for (const g of SCN_GIZS || []) { vois(g.vx, g.vy); vois(g.rx, g.ry); vois(g.rxX, g.ryX); vois(g.rxZ, g.ryZ); vois(g.px, g.py); } for (const l of SCN_LIGHT_HITS || []) { vois(l.sx, l.sy); vois(l.hx, l.hy); } if (SCN_PEDIT && SCN_PEDIT.hits) for (const h of SCN_PEDIT.hits) h && vois(h.x, h.y); } catch (e) {} 
  try { if (!best && PLAT_GIZ && PLAT_GIZ.ctx === 'scene' && platGizHitAt({ x: mx, y: my })) best = [x, y]; } catch (e) {} return best; }
const deux = t => ({ x: (t[0].clientX+t[1].clientX)/2, y: (t[0].clientY+t[1].clientY)/2, d: Math.hypot(t[0].clientX-t[1].clientX, t[0].clientY-t[1].clientY) || 1 });
const enGL = c => { try { return (c === $('gizov') && MODE === 'scene' || c === $('glcv')) && (WGL.gActive || WGL.txActive); } catch (e) { return false; } };
/* bilan « Surfaces de plancher » : dessiné dans #cv, où BPO annule les clics au doigt. Un appui bref sur son titre le replie. */
let ap = null; const CLE_SDP = 'bpo_bilan_ouvert';
function appuiBilan(x, y) { try { const r = $('cv').getBoundingClientRect(), mx = x-r.left, my = y-r.top; for (const h of SDP_HITS) if (mx >= h.x-12 && mx <= h.x+h.w+12 && my >= h.y-10 && my <= h.y+h.h+14) { SDP_OPEN = !SDP_OPEN; DIRTY = true; try { localStorage.setItem(CLE_SDP, SDP_OPEN ? '1' : '0'); } catch (e) {} return true; } } catch (e) {} return false; }
function touche(e) {
  ap = e.target === $('cv') && e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null;
  if (!enGL(e.target)) return; const T = e.touches, sc = e.target === $('gizov');
  if (T.length === 2) { if (G && G.m === 'poignee') souris('mouseup', G.x, G.y, window); G = Object.assign({ m: 'deux', natif: !sc }, deux(T)); /* #glcv gère déjà son pincement */ e.preventDefault(); return; }
  if (T.length !== 1 || !sc) return; e.preventDefault(); const x = T[0].clientX, y = T[0].clientY, p = poignee(x, y);
  if (p) { G = { m: 'poignee', dx: p[0]-x, dy: p[1]-y, x: p[0], y: p[1] }; souris('mousedown', p[0], p[1], $('gizov')); return; }
  G = { m: 'orbite', x0: x, y0: y, x, y, t: e.timeStamp, bouge: false };
}
function glisse(e) {
  if (ap && Math.hypot(e.touches[0].clientX-ap[0], e.touches[0].clientY-ap[1]) > 8) ap = null;
  if (!G) return; const T = e.touches; e.preventDefault();
  if (G.m === 'deux' && T.length >= 2) { if (G.natif) return; const n = deux(T), c = WGL.cam, h = ($('vp').clientHeight || 600); c.r = Math.max(.05, Math.min(4000, c.r*G.d/n.d)); WGL.pan(n.x-G.x, n.y-G.y, h); G.x = n.x; G.y = n.y; G.d = n.d; redessine(); return; }
  if (T.length !== 1) return; const x = T[0].clientX, y = T[0].clientY;
  if (G.m === 'poignee') { G.x = x+G.dx; G.y = y+G.dy; souris('mousemove', G.x, G.y, window); return; }
  if (G.m !== 'orbite') return; if (!G.bouge && Math.hypot(x-G.x0, y-G.y0) < 7) return; if (!G.bouge) { G.bouge = true; G.x = x; G.y = y; return; }
  const c = WGL.cam; c.th -= (x-G.x)*.0075; c.ph = Math.max(.15, Math.min(2.9, c.ph-(y-G.y)*.0065)); G.x = x; G.y = y; redessine();
}
function leve(e) {
  if (ap && e.type === 'touchend' && !e.touches.length) appuiBilan(ap[0], ap[1]); ap = null;
  if (!G) return;
  if (G.m === 'poignee') souris('mouseup', G.x, G.y, window);
  else if (G.m === 'orbite' && !G.bouge && e.type === 'touchend' && e.timeStamp-G.t > 550) $('gizov').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, view: window, clientX: G.x0, clientY: G.y0, button: 2 }));
  else if (G.m === 'orbite' && !G.bouge && e.type === 'touchend') { const z = $('gizov'); souris('mousedown', G.x0, G.y0, z); souris('mouseup', G.x0, G.y0, window); redessine(); }
  // un doigt levé après un pincement : on attend le suivant, sans saut de la vue
  G = e.touches.length ? { m: 'fini' } : null; if (!G) redessine();
}
function gestes() { const v = $('vp'); if (!v || v._gestes) return; v._gestes = 1; v.addEventListener('touchstart', touche, { passive: false }); v.addEventListener('touchmove', glisse, { passive: false }); v.addEventListener('touchend', leve); v.addEventListener('touchcancel', leve);
  // à deux doigts, l'orbite native de #glcv ne doit pas s'en mêler
  addEventListener('pointermove', e => { if (G && G.m !== 'orbite' && e.pointerType === 'touch' && e.target === $('glcv')) e.stopImmediatePropagation(); }, true); }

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
const mq = [matchMedia('(max-width:760px) and (orientation:portrait)'), matchMedia('(pointer:coarse) and (orientation:landscape) and (max-height:500px)')];
function regle() { const v = mq.some(m => m.matches); if (v === tel() && (pret || !v)) { if (v && cour) haut(paysage() ? hMax() : Math.min(hMax(), hMi || Math.round(innerHeight*.42)), 1); return; } if (v) { construit(); try { SDP_OPEN = localStorage.getItem(CLE_SDP) === '1'; DIRTY = true; } catch (e) {} /* bilan replié au départ, choix mémorisé */ R.classList.add('tel'); menuPlus(); ferme(); const m = document.querySelector('meta[name=viewport]'); m && (m.content = 'width=device-width,initial-scale=1,viewport-fit=cover'); }
  else if (pret) { ferme(); R.classList.remove('tel', 'dem'); const s = $('langsel'); if (s && langAv) { langAv[0].insertBefore(s, langAv[1]); langAv = null; } } cale(); }
function init() { if (!$('vp') || !$('panel')) return; gestes(); regle(); mq.forEach(m => m.addEventListener ? m.addEventListener('change', () => setTimeout(regle, 60)) : m.addListener(regle)); document.addEventListener('bpo-lang', () => setTimeout(() => { if (tel()) { menuPlus(); marque(); } }, 50)); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
addEventListener('load', () => [600, 2500].forEach(t => setTimeout(() => tel() && marque(), t)));
window.BPO_mobile = { ouvre, ferme };
})();
