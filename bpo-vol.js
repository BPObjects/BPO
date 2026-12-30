/* BPO - HAUTEUR DU VOL, POINT PAR POINT (28/12/2026, AL : « editer dans le parcours, dans la scene 3D, la hauteur a differents points »).
   Le calcul est dans bpo-roule.js (altitudes, trajet) ; ici les poignees dans la vue et les valeurs dans la carte de l'appareil choisi.
   REGLES
   - inst.anim.trace[k][2] : hauteur du point k, en cm au-dessus de it.y ; le premier point vaut toujours 0, sa hauteur EST celle de l'appareil pose.
     Monter ou descendre l'appareil deplace donc tout le parcours ;
   - un parcours sans 3e nombre est un parcours d'avant : rien ne change pour lui tant qu'on ne touche pas a une hauteur ;
   - la hauteur affichee est celle de la scene, comme le curseur de hauteur de l'objet ; on ne descend pas sous le sol ;
   - le kitesurf saute par la meme regle : a flot, ses hauteurs se comptent depuis l'eau, et ses poignees restent la pendant qu'on modifie le trace. */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_vol) return;
var A = window.BPO_hanim, R = window.BPO_roule, H = [], prise = null, BLEU = '#5eb8ff', PLAFOND = 3000;
if (!A || !R || !R.vole) { console.warn('[vol] parcours absents'); return; }
function dit(t) { try { return T(t); } catch (e) { return t; } }
function volant(it) { return !!it && !it.group && it.mode === 'vehicule' && (/^(avion|helico)$/.test(R.type(it)) || kite(it)) && R.genre(it) === 'trace'; }
function kite(it) { return !!(window.BPO_kitesurf && BPO_kitesurf.est(it)); }
/* a flot : hauteur ou il glisse sur l'eau, en metres dans la scene ; null ailleurs */
function eau(it) { try { return kite(it) ? BPO_ambiance.ligne(it) : null; } catch (e) { return null; } }
function zero(it) { return eau(it) || 0; }
function sous(it, x, z, y) { var e = eau(it); return e == null ? pied(x, z, y) : e; }
function trace() { return SCN_PEDIT && SCN_PEDIT.parcours ? SCN_PEDIT.parcours : null; }
/* l'appareil dont on regle le vol : seul choisi, a l'arret ou en pause, sans autre outil arme */
function cible() { try { if (MODE !== 'scene' || !WGL.gActive || cvDevant() || SCENE.sel < 0 || scnSel().length !== 1 || A.dessin() || A._J.on || SCN_PEDIT && !trace() || PLAT_POINTAGE || PLAT_GIZ || VEG_PLANT) return null; var it = SCENE.instances[SCENE.sel]; if (SCN_PEDIT && !kite(it)) return null; return volant(it) ? it : null; } catch (e) { return null; } }
function pied(x, z, y) { try { return BPO_mobile.pied(x, z, y); } catch (e) { return 0; } }
/* hauteur de chaque point, en metres dans la scene */
function hauteurs(it) { var y = (it.y || 0) / 100, v = R.vole(it), J = R.trajet(it), X = (it.x || 0) / 100, Z = (it.z || 0) / 100; return it.anim.trace.map(function (p) { return v ? y + (p[2] || 0) / 100 : J && J.suit ? pied(X + p[0] / 100, Z + p[1] / 100, y) : y; }); }
/* place des poignees : sur le trajet, la ou il passe au plus pres du point clique (l'angle est arrondi) */
function places(it) { var J = R.trajet(it), Y = hauteurs(it), X = (it.x || 0) / 100, Z = (it.z || 0) / 100; return it.anim.trace.map(function (p, k) { var x = X + p[0] / 100, z = Z + p[1] / 100, C = J && J.C, b = null, m = 1e9, i, d; if (C) { if (J.vole && C.noeuds && C.noeuds.length === Y.length) b = C[C.noeuds[k]]; else for (i = 0; i < C.length; i++) { d = Math.hypot(C[i][0] - x, C[i][1] - z); if (d < m) { m = d; b = C[i]; } } } return b ? [b[0], b[1], Y[k]] : [x, z, Y[k]]; }); }
function pose(it, k, y) { var Y = hauteurs(it), b; Y[k] = Math.max(-PLAFOND, Math.min(PLAFOND, y)); b = Math.round(Y[0] * 100); it.y = b; it.anim = Object.assign({}, it.anim, { trace: it.anim.trace.map(function (p, i) { return [p[0], p[1], Math.round(Y[i] * 100) - b]; }) }); R.refait(it); }
function retire(it) { it.anim = Object.assign({}, it.anim, { trace: it.anim.trace.map(function (p) { return [p[0], p[1]]; }) }); R.refait(it); }
function fini() { try { undoSchedule(); } catch (e) {} try { bpoAutoSaveSoon(); } catch (e) {} try { DIRTY = true; buildSceneUI(); scnRenderRAF(); } catch (e) {} }

/* ==================== la vue ==================== */
function rond(g, x, y, r, f, b) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = f; g.fill(); g.lineWidth = 2; g.strokeStyle = b; g.stroke(); }
function peint() {
  H = []; var it = cible(); if (!it) { if (prise) prise = null; return; } var g = document.getElementById('gizov').getContext('2d'), v = wglVP(), P = places(it), G = SCN_GIZ, z0 = zero(it); g.save(); g.font = '600 12px system-ui'; g.textBaseline = 'middle'; g.textAlign = 'left';
  P.forEach(function (p, k) { var a = wglProjPt(v, [p[0], p[2], p[1]]), s = sous(it, p[0], p[1], p[2] + .05), b = wglProjPt(v, [p[0], s, p[1]]), on = prise && prise.k === k; if (!a) return; var x = a.x, y = a.y - 28;
    if (G && !SCN_PEDIT && [[G.vx, G.vy], [G.rx, G.ry], [G.rxX, G.ryX], [G.rxZ, G.ryZ], [G.px, G.py]].some(function (q) { return q[0] != null && Math.hypot(q[0] - x, q[1] - y) < 26; })) x += x < 70 ? 40 : -40;
    if (b) { g.setLineDash([4, 4]); g.lineWidth = 1.5; g.strokeStyle = 'rgba(94,184,255,.75)'; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]); g.beginPath(); g.ellipse(b.x, b.y, 5, 2.5, 0, 0, 7); g.fillStyle = 'rgba(94,184,255,.75)'; g.fill(); }
    g.lineWidth = 2; g.strokeStyle = BLEU; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(x, y); g.stroke(); rond(g, a.x, a.y, 4, '#fff', '#ff8a3d'); rond(g, x, y, on ? 12 : 10, on ? '#fff' : BLEU, on ? BLEU : '#fff');
    g.strokeStyle = on ? BLEU : '#12161c'; g.lineWidth = 2; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - 3.5, y - 2); g.lineTo(x, y - 5.5); g.lineTo(x + 3.5, y - 2); g.moveTo(x - 3.5, y + 2); g.lineTo(x, y + 5.5); g.lineTo(x + 3.5, y + 2); g.stroke();
    var t = (k + 1) + ' · ' + A.nombre(Math.max(0, p[2] - z0) || p[2] - z0, 1) + ' m', w = g.measureText(t).width; g.fillStyle = 'rgba(18,22,28,.85)'; g.fillRect(x + 15, y - 9, w + 10, 18); g.fillStyle = '#d8eeff'; g.fillText(t, x + 20, y + .5); H.push({ k: k, x: x, y: y, p: p }); });
  g.restore(); }
/* hauteur que vise le pointeur sur la verticale du point ; vue de dessus, l'ecart a l'ecran la remplace */
function vise(p, m) { var v = wglVP(), d = A.rayon(v, m), l = Math.hypot(d[0], d[1], d[2]), w; d = [d[0] / l, d[1] / l, d[2] / l]; w = [p[0] - v.eye[0], -v.eye[1], p[1] - v.eye[2]]; var q = 1 - d[1] * d[1]; if (q < .08) return null; return (d[1] * (d[0] * w[0] + d[1] * w[1] + d[2] * w[2]) - w[1]) / q; }
function touche(m, r) { var b = null, d = r; H.forEach(function (h) { var e = Math.hypot(h.x - m.x, h.y - m.y); if (e < d) { d = e; b = h; } }); return b; }
function saisit(e, r) { var it = cible(), m = A.pointe(e), h = it && touche(m, r), Q = trace(); if (!h) return false; /* un point ou un + du trace plus pres du doigt : il est pour le trace */ if (Q && (Q.pts || []).concat(Q.plus || []).some(function (q) { return Math.hypot(q.x - m.x, q.y - m.y) < Math.hypot(h.x - m.x, h.y - m.y); })) return false; prise = { it: it, k: h.k, p: h.p, y0: h.p[2], q0: vise(h.p, m), m0: m, avant: it.anim, av: it.y, bouge: false, sol: sous(it, h.p[0], h.p[1], h.p[2] + .05), z0: zero(it) }; document.getElementById('gizov').style.cursor = 'ns-resize'; drawGizov(); return true; }
function tire(e, fin) { var m = A.pointe(e), a = prise.q0 == null ? null : vise(prise.p, m), v = wglVP(), y; if (!prise.bouge && Math.hypot(m.x - prise.m0.x, m.y - prise.m0.y) < 3) return;
  y = a == null ? prise.y0 + (prise.m0.y - m.y) * Math.hypot(v.eye[0] - prise.p[0], v.eye[1] - prise.y0, v.eye[2] - prise.p[1]) / v.H : prise.y0 + a - prise.q0; y = prise.z0 + Math.round((y - prise.z0) / (fin ? .05 : .5)) * (fin ? .05 : .5); prise.bouge = true; pose(prise.it, prise.k, Math.max(Math.min(prise.sol, prise.y0), y)); scnRenderRAF(); }
function lache(garde) { var p = prise; prise = null; document.getElementById('gizov').style.cursor = 'default'; if (!p) return; if (!garde && p.bouge) { p.it.anim = p.avant; p.it.y = p.av; R.refait(p.it); } if (p.bouge && garde) fini(); else { scnRenderRAF(); drawGizov(); } }
function souris() { var gz = document.getElementById('gizov'), stop = function (e) { e.preventDefault(); e.stopImmediatePropagation(); };
  window.addEventListener('mousedown', function (e) { if (e.target !== gz || (e.button || 0) !== 0 || e.altKey || e.ctrlKey || e.metaKey) return; if (saisit(e, 15)) stop(e); }, true);
  window.addEventListener('mousemove', function (e) { if (prise) { if (e.buttons === 0) { lache(true); return; } tire(e, e.shiftKey); stop(e); return; } if (e.target !== gz || !H.length) return; var s = !!(cible() && touche(A.pointe(e), 15)); if (s !== souris.s) { souris.s = s; gz.style.cursor = s ? 'ns-resize' : 'default'; } }, true);
  window.addEventListener('mouseup', function (e) { if (prise) { lache(true); stop(e); } }, true);
  window.addEventListener('keydown', function (e) { if (prise && e.key === 'Escape') { lache(false); stop(e); } }, true);
  var doigt = function (e) { if (e.type === 'touchstart') { if (prise) { lache(false); return; } if (e.target === gz && e.touches.length === 1 && saisit(e.touches[0], 26)) stop(e); return; } if (!prise) return; stop(e); if (e.type === 'touchmove') tire(e.touches[0], false); else lache(e.type === 'touchend'); };
  ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function (n) { window.addEventListener(n, doigt, { capture: true, passive: false }); }); }

/* ==================== la carte ==================== */
function carte() { var d = document.getElementById('rouleUI'), it = SCENE.sel >= 0 ? SCENE.instances[SCENE.sel] : null; if (!d || !volant(it) || A.dessin()) return; var B = document.createElement('div'), t = document.createElement('div'), L = document.createElement('div'), n = document.createElement('div'); B.id = 'volUI'; B.style.cssText = 'display:grid;gap:5px;';
  t.textContent = 'Hauteur du parcours'; t.style.cssText = 'font-size:11px;font-weight:600;'; n.textContent = 'Tirez les poignées bleues dans la vue, ou écrivez la hauteur de chaque point.'; n.style.cssText = 'font-size:11px;color:var(--dm);line-height:1.45;'; L.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:4px 10px;max-height:190px;overflow:auto;padding:2px;';
  var z0 = zero(it); hauteurs(it).forEach(function (y, k) { y -= z0; var l = document.createElement('label'), s = document.createElement('span'), i = document.createElement('input'), u = document.createElement('span'); l.style.cssText = 'display:flex;align-items:center;gap:5px;font-size:11px;min-width:0;'; s.textContent = 'Point ' + (k + 1); s.style.cssText = 'flex:1;min-width:0;white-space:nowrap;'; u.textContent = 'm'; i.type = 'number'; i.step = '0.5'; i.value = Math.round(y * 100) / 100; i.dataset.k = k;
    i.style.cssText = 'width:58px;height:26px;box-sizing:border-box;background:var(--p2);color:var(--tx);border:1px solid var(--ln);border-radius:5px;padding:2px 5px;font:600 12px system-ui;text-align:right;'; i.onchange = function () { var v = parseFloat(i.value); if (!isFinite(v)) { i.value = Math.round((hauteurs(it)[k] - z0) * 100) / 100; return; } if (eau(it) != null) v = Math.max(0, v); pose(it, k, v + z0); fini(); var f = document.querySelector('#volUI input[data-k="' + (k + 1) + '"]') || document.querySelector('#volUI input[data-k="' + k + '"]'); if (f && carte.suit) f.focus(); }; i.onkeydown = function (e) { e.stopPropagation(); if (e.key === 'Enter') { carte.suit = 1; i.blur(); carte.suit = 0; } };
    l.appendChild(s); l.appendChild(i); l.appendChild(u); L.appendChild(l); });
  B.appendChild(t); B.appendChild(n); B.appendChild(L); if (R.vole(it)) { var b = document.createElement('button'); b.type = 'button'; b.className = 'tex-none'; b.textContent = 'Remettre à plat'; b.style.cssText = 'width:100%;font-size:11px;padding:6px;'; b.onclick = function () { retire(it); fini(); }; B.appendChild(b); } d.appendChild(B); }

function branche() { if (branche.fait || !A.pret() || typeof window.drawGizov !== 'function') return; branche.fait = 1; var g0 = window.drawGizov, u0 = window.buildSceneUI; window.drawGizov = function () { var r = g0.apply(this, arguments); try { peint(); } catch (e) { H = []; console.warn('[vol]', e); } return r; };
  window.buildSceneUI = function () { var r = u0.apply(this, arguments); try { carte(); } catch (e) { console.warn('[vol] carte', e); } return r; }; souris(); }
window.BPO_vol = { poignees: function () { return H.slice(); }, hauteurs: hauteurs, pose: function (it, k, y) { pose(it, k, y); fini(); } };
document.addEventListener('DOMContentLoaded', branche); addEventListener('load', branche); if (document.readyState !== 'loading') branche();
})();
