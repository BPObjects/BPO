/* ============================================================================
   BPO — tenue de l'affichage 3D (surtout sur téléphone)
   ----------------------------------------------------------------------------
   1. Définition : sur écran tactile, la vue classique est plafonnée ; sous le
      décor naturel, où elle est cachée, elle l'est davantage. (WGL.PIXMAX, lu
      par WGL.resize dans app.html.)
   2. Reprise : quand le système coupe l'affichage (mémoire, autre application),
      tout ce qui vivait sur la carte graphique est oublié puis refait. Si le
      système ne le rend pas, un bouton recharge la page et rouvre la scène.
   Aucune donnée de la scène n'est modifiée.
   ============================================================================ */
(function pose() {
'use strict';
if (typeof WGL === 'undefined' || !WGL || !WGL.initGL || !document.getElementById('glcv')) { if ((pose.n = (pose.n || 0)+1) < 400) setTimeout(pose, 25); return; } /* l'application est chargée après ce fichier */
if (WGL._tenue) return; WGL._tenue = 1;
const $ = i => document.getElementById(i), tactile = matchMedia('(pointer:coarse)').matches, REP = 'bpo_reprise_scene';
WGL.PIXMAX = tactile ? 2.2e6 : 0;
WGL.cachee = v => { if (!tactile) return; const m = v ? 1e6 : 2.2e6; if (m === WGL.PIXMAX) return; WGL.PIXMAX = m; try { if (WGL.gl && WGL.gActive) WGL.resize(); } catch (e) {} };
const TYPES = ['WebGLBuffer','WebGLTexture','WebGLProgram','WebGLFramebuffer','WebGLRenderbuffer','WebGLShader','WebGLUniformLocation','WebGLVertexArrayObject'].map(n => window[n]).filter(Boolean), estGL = v => TYPES.some(T => v instanceof T);
const contient = (v, p) => { if (!v || typeof v !== 'object' || ArrayBuffer.isView(v) || v instanceof Node) return 0; const L = Array.isArray(v) ? v.slice(0, 50) : Object.values(v); if (L.some(estGL)) return 1; if (p > 2) return 0; return L.some(x => contient(x, p+1)) ? 2 : 0; };
function oublie(o) { for (const k of Object.keys(o)) { const v = o[k]; if (estGL(v)) o[k] = null; else if (k !== 'cache' && k !== 'gl') { const c = contient(v, 0); if (c) o[k] = Array.isArray(v) ? [] : k === 'buffers' || k === 'tbuf' || c === 2 ? {} : null; } } }
const sansGL = it => { if (!it || typeof it !== 'object') return; for (const k of Object.keys(it)) if (/^_s?gl/.test(k)) delete it[k]; (it.children || []).forEach(sansGL); };
function refait() { const act = WGL.gActive, tx = WGL.txActive;
  oublie(WGL); WGL.gl = null; for (const k of ['shInit','aoInit','pfxInit']) delete WGL[k]; WGL.mapTexReady = false; try { oublie(RVUE); } catch (e) {} try { SCENE.instances.forEach(sansGL); } catch (e) {}
  if (!WGL.initGL()) return false; WGL.gl.getExtension('EXT_texture_filter_anisotropic'); try { WGL.initGGL && WGL.initGGL(); } catch (e) {} WGL.ready = true; WGL.gActive = act; WGL.txActive = tx; WGL.resize(); try { build(); } catch (e) {} DIRTY = true; WGL.render(true); setTimeout(() => { try { WGL.render(true); } catch (e) {} }, 400); return true; }
let att = 0, boite = null;
const tr = s => { try { return trI18N(s); } catch (e) { return s; } };
function bouton() { if (boite || !WGL.gl || !WGL.gl.isContextLost()) return; const fr = (document.documentElement.lang || 'fr').startsWith('fr'); boite = document.createElement('div'); boite.setAttribute('role', 'alert'); boite.style.cssText = 'position:absolute;left:50%;top:45%;transform:translate(-50%,-50%);z-index:60;background:#1a1d23;color:#e8e9ec;border-radius:12px;padding:16px;font:15px/1.4 system-ui;text-align:center;width:min(280px,86%);box-shadow:0 10px 34px rgba(0,0,0,.4)';
  const p = document.createElement('p'), b = document.createElement('button'); p.style.cssText = 'margin:0 0 12px'; p.textContent = fr ? 'Le téléphone a coupé l’affichage 3D.' : 'The device stopped the 3D view.'; b.textContent = fr ? 'Relancer et rouvrir la scène' : 'Restart and reopen the scene'; b.style.cssText = 'min-height:44px;padding:0 16px;border:0;border-radius:9px;background:#ff8a3d;color:#151515;font:600 15px system-ui'; b.onclick = () => { garde(); location.reload(); }; boite.append(p, b); $('vp').appendChild(boite); }
const garde = () => { try { if (MODE === 'scene' && SCENE.instances.length) sessionStorage.setItem(REP, JSON.stringify({ i: SCENE.instances, l: SCENE.lights || [], n: SITE.north || 0, c: WGL.cam }, (k, v) => k && k[0] === '_' ? undefined : v)); } catch (e) {} };
function reprend() { let d = null; try { d = JSON.parse(sessionStorage.getItem(REP)); sessionStorage.removeItem(REP); } catch (e) {} if (!d || !d.i || !d.i.length) return; const v = () => { try { enterSceneMode(); SCENE.instances = d.i; SCENE.lights = d.l; SITE.north = d.n; Object.assign(WGL.cam, d.c); try { scnSelSingle(-1); } catch (e) {} refreshView(); setTimeout(() => { Object.assign(WGL.cam, d.c); WGL.render(true); try { drawGizov(); } catch (e) {} }, 700); } catch (e) { console.warn('[affichage] reprise', e); } }; setTimeout(v, 600); }
const cv = $('glcv'); if (cv) {
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); clearTimeout(att); att = setTimeout(bouton, 5000); });
  cv.addEventListener('webglcontextrestored', () => { clearTimeout(att); if (boite) { boite.remove(); boite = null; } try { if (!refait()) bouton(); } catch (e) { console.warn('[affichage] reprise', e); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && WGL.gl && WGL.gl.isContextLost()) { clearTimeout(att); att = setTimeout(bouton, 4000); } }); }
document.readyState === 'complete' ? reprend() : addEventListener('load', reprend);
})();
