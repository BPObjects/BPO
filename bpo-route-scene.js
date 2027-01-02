/* BPO - TRACE D'UNE ROUTE, MODIFIE DANS LA SCENE (28/12/2026, AL : « modifier la route aussi dans son decor, dans la scene 3D »).
   La route posee se modifie sur place : tirer un point, en ajouter un (rond +), en supprimer un (Suppr), sur la voie principale ou sur une rue.
   REGLES
   - le mode vit dans SCN_PEDIT (ajustement de contour) avec un contour vide : gizmo standard masque, Echap et les autres outils le ferment deja ;
   - pendant le geste, seul le trace bouge a l'ecran ; la route se reconstruit au relacher, params neufs + libre=1, comme scnPeApply ;
   - verts, bulges et alt vont ensemble : un point ajoute ou retire deplace les trois ;
   - une route droite ou courbe devient un trace libre a la PREMIERE modification, jamais a l'ouverture du mode ;
   - les rues accrochees a la voie modifiee la suivent ; les ronds-points ne se deplacent pas ici. */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_routeScene) return;
var A = window.BPO_hanim, prise = null, bar = null, memo = [];
if (!A || !A.rayon) { console.warn('[route] personnages absents'); return; }
function tel() { return document.documentElement.classList.contains('tel'); }
function modifiable(it) { return !!it && !it.group && it.mode === 'route' && !!it.params; }
function etat() { var e = typeof SCN_PEDIT !== 'undefined' && SCN_PEDIT; return e && e.route ? e : null; }
function objet() { var e = etat(), it = e && MODE === 'scene' && WGL.gActive ? SCENE.instances[e.ix] : null; return modifiable(it) ? it : null; }

/* ==================== lecture du trace, par le code meme qui construit la route ==================== */
function prete(P, f) { var sv = {}, k, cp = CUR_POLY, pt = POLY_TARGET; for (k in PROUTE) sv[k] = PROUTE[k];
  try { var q = JSON.parse(JSON.stringify(P)); for (k in q) PROUTE[k] = q[k]; PROUTE.ouv = q.ouv || 'route'; PROUTE.branches = q.branches || []; PROUTE.ronds = q.ronds || []; PROUTE.sol = q.sol || null; PROUTE._act = '~'; return f(); }
  finally { for (k in PROUTE) if (!(k in sv)) delete PROUTE[k]; for (k in sv) PROUTE[k] = sv[k]; CUR_POLY = cp; POLY_TARGET = pt; } }
function hyp(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
/* points de controle de la voie principale, quel que soit son type ; r = arrondi (cm) qui redonne l'arc */
function principale(P) { if (P.trace === 'libre') { var r = routeParseVerts(P.verts); return { raw: r.length > 1 ? r : [[0, 0], [30, 0]] }; } if (P.trace !== 'courbe') return { raw: [[0, 0], [P.length / 100, 0]] };
  var R = P.radius / 100, a = P.angle * Math.PI / 180, n = Math.max(2, Math.min(24, Math.ceil(Math.abs(a) / Math.min(Math.PI / 8, 2 * Math.atan(Math.sqrt(1.6 / Math.max(1, Math.abs(R)))))))), d = a / n, L = [[0, 0]], t = R * Math.tan(d / 2), i, u; for (i = 0; i < n; i++) { u = i * d; L.push([R * Math.sin(u) + t * Math.cos(u), R * (1 - Math.cos(u)) + t * Math.sin(u)]); } L.push([R * Math.sin(a), R * (1 - Math.cos(a))]); return { raw: L, r: Math.ceil(Math.abs(t) * 100) }; }
function nombres(l, n) { var o = [], i; for (i = 0; i < n; i++) o.push(l && isFinite(l[i]) ? +l[i] : 0); return o; }
function voie(i, raw, B, cl, demi) { var n = raw.length, b = i < 0 && B.trace !== 'libre' ? nombres(null, n) : nombres(B.bulges && B.bulges.length === n ? B.bulges : null, n), y = raw.map(function (p) { var m = 1e9, v = 0, j, d; for (j = 0; j < cl.n; j++) { d = hyp(cl.pts[j], p); if (d < m) { m = d; v = cl.baseY[j]; } } return v; });
  return { i: i, raw: raw, bulges: b, y: y, cl: cl, demi: demi }; }
/* toutes les voies d'une route : V[0] la principale, puis les rues */
function lit(P) { for (var z = 0; z < memo.length; z++) if (memo[z].P === P) return memo[z].V; var V = prete(P, function () { var cl = routeCenterline(), N = [cl], L = [voie(-1, principale(P).raw, P, cl, routeOuterHalf())], ou = [0];
    PROUTE.branches.forEach(function (b, i) { var c = routeClBranche(b, i, N); if (!c) return; var raw = routeParseVerts(b.verts), v; if (c.junc) raw[0] = [c.junc.x, c.junc.z]; if (c.junc2) raw[raw.length - 1] = [c.junc2.x, c.junc2.z]; v = voie(i, raw, b, c, routeOuterHalf(routeParamsFor(b))); v.a = c.junc ? ou[c.junc.pi] : -1; v.b = c.junc2 ? ou[c.junc2.pi] : -1; N.push(c); L.push(v); ou.push(L.length - 1); }); return L; }); memo.push({ P: P, V: V }); if (memo.length > 3) memo.shift(); return V; }
function laVoie(P, act) { return lit(P).filter(function (v) { return v.i === act; })[0] || null; }
function sommet(v, k) { var a = v.raw[k], b = v.raw[k + 1], L = hyp(a, b) || 1, s = v.bulges[k]; return [(a[0] + b[0]) / 2 - (b[1] - a[1]) / L * s, (a[1] + b[1]) / 2 + (b[0] - a[0]) / L * s]; }

/* ==================== ecriture : des reglages neufs, jamais l'original ==================== */
function cm(L) { return L.map(function (p) { return Math.round(p[0] * 100) + ',' + Math.round(p[1] * 100); }).join(' '); }
function pose(B, raw, bulges, alt) { B.verts = cm(raw); B.bulges = bulges; if (alt) B.alt = alt; }
/* ou retombe, sur la voie changee, un point qui etait sur l'ancienne */
function reporte(av, ap, p) { var b = null, m = 1e9, i, t, d, q, A0, B0, L2; if (av.raw.length === ap.raw.length) { for (i = 0; i < av.raw.length - 1; i++) { A0 = av.raw[i]; B0 = av.raw[i + 1]; L2 = Math.pow(hyp(A0, B0), 2) || 1; t = Math.max(0, Math.min(1, ((p[0] - A0[0]) * (B0[0] - A0[0]) + (p[1] - A0[1]) * (B0[1] - A0[1])) / L2)); d = hyp(p, [A0[0] + (B0[0] - A0[0]) * t, A0[1] + (B0[1] - A0[1]) * t]); if (d < m) { m = d; b = [i, t]; } } A0 = ap.raw[b[0]]; B0 = ap.raw[b[0] + 1]; q = [A0[0] + (B0[0] - A0[0]) * b[1], A0[1] + (B0[1] - A0[1]) * b[1]]; } else q = p;
  b = q; m = 1e9; ap.cl.pts.forEach(function (c) { d = hyp(c, q); if (d < m) { m = d; b = c; } }); return [b[0], b[1]]; }
/* op : {t:'tire',k,p} {t:'ajoute',k} (au milieu du troncon k) {t:'ote',k} ; rend les nouveaux reglages, ou null */
function change(P, act, op) { var v = laVoie(P, act), Q, B, raw, bu, al, n, k = op.k, haut; if (!v) return null; Q = JSON.parse(JSON.stringify(P)); B = act < 0 ? Q : Q.branches[act]; raw = v.raw.map(function (p) { return [p[0], p[1]]; }); n = raw.length; bu = v.bulges.slice(); haut = !(act < 0 && P.trace !== 'libre') && B.alt && B.alt.some(function (h) { return h; }); al = haut ? nombres(B.alt, n) : act < 0 ? [] : null;
  if (act < 0 && P.trace !== 'libre') { var c = principale(P); Q.trace = 'libre'; if (c.r && !(Q.branches || []).length) Q.corner = Math.max(Q.corner || 0, c.r); }
  if (op.t === 'tire') { if ((k > 0 && hyp(raw[k - 1], op.p) < .5) || (k < n - 1 && hyp(raw[k + 1], op.p) < .5)) return null; raw[k] = op.p; }
  else if (op.t === 'ajoute') { raw.splice(k + 1, 0, sommet(v, k)); bu.splice(k, 1, bu[k] / 4, bu[k] / 4); if (haut) al.splice(k + 1, 0, Math.round((al[k] + al[k + 1]) / 2)); }
  else { if (n < 3) return null; raw.splice(k, 1); bu.splice(k, 1); if (k > 0) bu[k - 1] = 0; if (haut) al.splice(k, 1); }
  pose(B, raw, bu, al); if (B.opens && B.opens.length) B.opens = [];
  suit(P, Q, act); return Q; }
/* les rues accrochees suivent leur voie, et celles accrochees a ces rues */
function oublie(Q) { memo = memo.filter(function (m) { return m.P !== Q; }); }
function suit(P, Q, act) { var av = lit(P), file = [act], vu = {}; while (file.length) { var i0 = file.shift(), r0 = av.map(function (v) { return v.i; }).indexOf(i0), ap; if (vu[i0] || r0 < 0) continue; vu[i0] = 1; if (!av.some(function (v) { return v.i >= 0 && (v.a === r0 || v.b === r0); })) continue; oublie(Q); ap = laVoie(Q, i0); if (!ap) continue;
    av.forEach(function (v) { if (v.i < 0 || (v.a !== r0 && v.b !== r0)) return; var B = Q.branches[v.i], raw = routeParseVerts(B.verts), z = raw.length - 1, b = 0, q; if (v.a === r0) { q = reporte(av[r0], ap, v.raw[0]); if (hyp(q, raw[0]) > .01) { raw[0] = q; b = 1; } } if (v.b === r0) { q = reporte(av[r0], ap, v.raw[v.raw.length - 1]); if (hyp(q, raw[z]) > .01) { raw[z] = q; b = 1; } } if (b) { B.verts = cm(raw); file.push(v.i); } }); } oublie(Q); }
function ecrit(it, Q) { it.params = Q; it.libre = 1; try { scnRebuild(); } catch (e) {} try { undoSchedule(); } catch (e) {} try { bpoAutoSaveSoon(); } catch (e) {} try { DIRTY = true; buildSceneUI(); } catch (e) {} }

/* ==================== scene <-> objet ==================== */
function monde(M, p, y) { return [M[0] * p[0] + M[4] * y + M[8] * p[1] + M[12], M[1] * p[0] + M[5] * y + M[9] * p[1] + M[13], M[2] * p[0] + M[6] * y + M[10] * p[1] + M[14]]; }
/* le pointeur, dans le plan de l'objet a la hauteur y ; null si la vue est rasante ou le point trop loin */
function vise(M, m, y) { var v = wglVP(), d = A.rayon(v, m), i = function (q) { var a = M[0], b = M[4], c = M[8], e = M[1], f = M[5], g = M[9], h = M[2], j = M[6], k = M[10], D = a * (f * k - g * j) - b * (e * k - g * h) + c * (e * j - f * h); return [((f * k - g * j) * q[0] + (c * j - b * k) * q[1] + (b * g - c * f) * q[2]) / D, ((g * h - e * k) * q[0] + (a * k - c * h) * q[1] + (c * e - a * g) * q[2]) / D, ((e * j - f * h) * q[0] + (b * h - a * j) * q[1] + (a * f - b * e) * q[2]) / D]; }, o = i([v.eye[0] - M[12], v.eye[1] - M[13], v.eye[2] - M[14]]), w = i(d), t = (y - o[1]) / w[1], D = window.BPO_decor, s = D && D.viseSol && (objet() || {}).auSol ? D.viseSol(v.eye, d) : null; if (s) { s = i([s[0] - M[12], s[1] - M[13], s[2] - M[14]]); return [s[0], s[2]]; } /* route posee sur un decor sculpte : le point suit le relief */ if (!isFinite(t) || t <= 0 || t * Math.hypot(w[0], w[1], w[2]) > 5000) return null; return [o[0] + w[0] * t, o[2] + w[2] * t]; }

/* ==================== la vue ==================== */
function rond(g, x, y, r, f, b, l) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = f; g.fill(); g.lineWidth = l || 2; g.strokeStyle = b; g.stroke(); }
function ligne(g, S) { var on = false; g.beginPath(); S.forEach(function (s) { if (!s) { on = false; return; } if (on) g.lineTo(s.x, s.y); else g.moveTo(s.x, s.y); on = true; }); g.stroke(); }
function peint() {
  var e = etat(), it = objet(); if (e && !it) { SCN_PEDIT = null; prise = null; } if (!it) { barre(); return; } var P = prise && prise.Q || it.params, V = lit(P), g = document.getElementById('gizov').getContext('2d'), v = wglVP(), M = scnModel(it), R = e.route, o = V.filter(function (x) { return x.i === R.act; })[0]; if (!o) { R.act = -1; R.sel = -1; o = V[0]; } if (R.sel >= o.raw.length) R.sel = -1;
  var ec = function (p, y) { return wglProjPt(v, monde(M, p, y)); }; g.save(); g.lineJoin = 'round'; R.lignes = [];
  V.forEach(function (x) { var S = x.cl.pts.map(function (c, j) { return ec(c, x.cl.baseY[j] + .05); }); R.lignes.push({ i: x.i, S: S }); if (x !== o) { g.strokeStyle = 'rgba(18,22,28,.55)'; g.lineWidth = 4; ligne(g, S); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.6; ligne(g, S); } });
  g.strokeStyle = 'rgba(255,138,61,.55)'; g.lineWidth = 1.5; [-1, 1].forEach(function (c) { ligne(g, o.cl.pts.map(function (p, j) { var q = o.cl.rp[j], w = o.demi * c * (o.cl.sc ? o.cl.sc[j] : 1); return ec([p[0] + q[0] * w, p[1] + q[1] * w], o.cl.baseY[j] + .05); })); });
  g.strokeStyle = 'rgba(18,22,28,.6)'; g.lineWidth = 5; ligne(g, R.lignes[V.indexOf(o)].S); g.strokeStyle = '#ff8a3d'; g.lineWidth = 2.5; ligne(g, R.lignes[V.indexOf(o)].S);
  var S = o.raw.map(function (p, k) { return ec(p, o.y[k] + .05); }), k, s, a, b, l, w; g.setLineDash([4, 4]); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; ligne(g, S); g.setLineDash([]); g.font = '600 11px system-ui'; g.textBaseline = 'middle'; g.textAlign = 'left'; R.plus = [];
  for (k = 0; k < S.length - 1; k++) { a = S[k]; b = S[k + 1]; if (!a || !b || Math.hypot(a.x - b.x, a.y - b.y) < 54) continue; s = ec(sommet(o, k), (o.y[k] + o.y[k + 1]) / 2 + .05); if (!s) continue; R.plus.push({ k: k, x: s.x, y: s.y }); rond(g, s.x, s.y, 8, 'rgba(18,22,28,.85)', '#ff8a3d', 1.5); g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(s.x - 3.5, s.y); g.lineTo(s.x + 3.5, s.y); g.moveTo(s.x, s.y - 3.5); g.lineTo(s.x, s.y + 3.5); g.stroke();
    if (Math.hypot(a.x - b.x, a.y - b.y) < 96) continue; l = typeof fmtLen === 'function' ? fmtLen(hyp(o.raw[k], o.raw[k + 1])) : hyp(o.raw[k], o.raw[k + 1]).toFixed(2) + ' m'; w = g.measureText(l).width; g.fillStyle = 'rgba(18,22,28,.85)'; g.fillRect(s.x + 13, s.y - 9, w + 8, 18); g.fillStyle = '#ffcf9b'; g.fillText(l, s.x + 17, s.y + .5); }
  R.pts = []; S.forEach(function (s, k) { if (!s) return; var on = R.sel === k; if (k === 0 && o.i >= 0 && o.a >= 0 || k === S.length - 1 && o.b >= 0) { g.beginPath(); g.arc(s.x, s.y, 13, 0, 7); g.lineWidth = 2; g.strokeStyle = '#3ddc84'; g.stroke(); } rond(g, s.x, s.y, on ? 9 : 7, on ? '#ff8a3d' : '#fff', on ? '#fff' : '#ff8a3d'); R.pts.push({ k: k, x: s.x, y: s.y }); });
  g.restore(); barre(); }
function pres(L, m, r) { var b = null, d = r; (L || []).forEach(function (h) { var e = Math.hypot(h.x - m.x, h.y - m.y); if (e < d) { d = e; b = h; } }); return b; }
function autre(R, m) { var b = null, d = 10; (R.lignes || []).forEach(function (l) { if (l.i === R.act) return; for (var j = 1; j < l.S.length; j++) { var p = l.S[j - 1], q = l.S[j]; if (!p || !q) continue; var x = _distSegPt(m.x, m.y, p.x, p.y, q.x, q.y); if (x < d) { d = x; b = l; } } }); return b; }

/* ==================== les gestes ==================== */
function saisit(e, r) { var it = objet(), E = etat(), R = E && E.route, m, h, P, k, o, M; if (!it) return false; m = A.pointe(e); P = it.params; h = pres(R.pts, m, r); if (h) k = h.k; else if ((h = pres(R.plus, m, r - 1))) { P = change(P, R.act, { t: 'ajoute', k: h.k }); if (!P) return false; k = h.k + 1; } else { h = autre(R, m); if (!h) return false; R.act = h.i; R.sel = -1; drawGizov(); return 'voie'; }
  o = laVoie(P, R.act); M = scnModel(it); var g = vise(M, m, o.y[k]), p = o.raw[k]; R.sel = k; prise = { it: it, P: P, Q: P === it.params ? null : P, k: k, y: o.y[k], M: M, m0: m, d: g ? [p[0] - g[0], p[1] - g[1]] : [0, 0], neuf: P !== it.params }; document.getElementById('gizov').style.cursor = 'grabbing'; drawGizov(); return true; }
function tire(e) { var m = A.pointe(e), g, Q; if (!prise.bouge && Math.hypot(m.x - prise.m0.x, m.y - prise.m0.y) < 3) return; prise.bouge = 1; g = vise(prise.M, m, prise.y); if (!g) return; Q = change(prise.P, etat().route.act, { t: 'tire', k: prise.k, p: [Math.round((g[0] + prise.d[0]) * 100) / 100, Math.round((g[1] + prise.d[1]) * 100) / 100] }); if (Q) { prise.Q = Q; drawGizov(); } }
function lache(garde) { var p = prise; prise = null; document.getElementById('gizov').style.cursor = 'default'; if (!p) return; if (garde && p.Q) ecrit(p.it, p.Q); else { if (p.neuf && etat()) etat().route.sel = -1; drawGizov(); } }
function supprime() { var it = objet(), E = etat(), Q; if (!it || prise || E.route.sel < 0) return false; Q = change(it.params, E.route.act, { t: 'ote', k: E.route.sel }); if (!Q) return false; E.route.sel = -1; ecrit(it, Q); return true; }
function debut(ix) { var it = SCENE.instances[ix]; if (!modifiable(it) || !WGL.gActive) return false; if (A._J.on) A.pause(); if (typeof PLAT_POINTAGE !== 'undefined' && PLAT_POINTAGE) platPointageEnd(); if (A.degage) A.degage(); PLAT_GIZ = null; if (typeof VEG_PLANT !== 'undefined') VEG_PLANT = null; prise = null; memo = []; scnSelSingle(ix); SCN_PEDIT = { ix: ix, pts: [], hits: [], drag: null, snap: null, targets: { pts: [], edges: [] }, dirty: false, route: { act: -1, sel: -1, pts: [], plus: [], lignes: [] } }; buildSceneUI(); drawGizov(); return true; }
function fin() { if (etat()) { prise = null; scnPeEnd(); } }
function ecoute() { var gz = document.getElementById('gizov'), stop = function (e) { e.preventDefault(); e.stopImmediatePropagation(); }, W = window.addEventListener.bind(window);
  W('mousedown', function (e) { if (!etat() || e.target !== gz || (e.button || 0) !== 0 || e.altKey) return; if (saisit(e, 14)) stop(e); }, true);
  W('mousemove', function (e) { if (prise) { if (e.buttons === 0) { lache(true); return; } tire(e); stop(e); return; } var E = etat(); if (!E || e.target !== gz || e.buttons) return; var m = A.pointe(e), c = pres(E.route.pts, m, 14) ? 'grab' : pres(E.route.plus, m, 13) ? 'copy' : autre(E.route, m) ? 'pointer' : 'default'; if (c !== ecoute.c || gz.style.cursor !== c) { ecoute.c = c; gz.style.cursor = c; } }, true);
  W('mouseup', function (e) { if (prise) { lache(true); stop(e); } }, true);
  W('dblclick', function (e) { if (etat() && e.target === gz) stop(e); }, true);
  W('keydown', function (e) { if (!etat()) return; if (prise && e.key === 'Escape') { lache(false); stop(e); return; } var t = e.target, n = t && t.tagName; if (n === 'INPUT' || n === 'TEXTAREA' || n === 'SELECT' || (t && t.isContentEditable)) return; if ((e.key === 'Delete' || e.key === 'Backspace') && etat().route.sel >= 0) { supprime(); stop(e); } }, true);
  var doigt = function (e) { if (e.type === 'touchstart') { if (prise) { lache(false); return; } if (etat() && e.target === gz && e.touches.length === 1 && saisit(e.touches[0], 24)) stop(e); return; } if (!prise) return; stop(e); if (e.type === 'touchmove') tire(e.touches[0]); else lache(e.type === 'touchend'); };
  ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function (n) { W(n, doigt, { capture: true, passive: false }); }); }

/* ==================== la barre dans la vue, le bouton dans la carte ==================== */
function bouton(t, f, fort) { var b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.style.cssText = 'min-height:' + (tel() ? 40 : 30) + 'px;padding:0 12px;border-radius:7px;font:600 12px system-ui;cursor:pointer;' + (fort ? 'background:#ff8a3d;color:#14110e;border:0;' : 'background:#2a2f38;color:#e8e9ec;border:1px solid #434a57;'); b.onclick = function (e) { e.stopPropagation(); f(); }; return b; }
function barre() { var it = objet(), E = etat(); if (!it) { if (bar) { bar.remove(); bar = null; } return; } if (!bar) { bar = document.createElement('div'); bar.id = 'routeBarre'; bar.style.cssText = 'position:absolute;bottom:' + (tel() ? 84 : 100) + 'px;left:50%;transform:translateX(-50%);z-index:9;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;width:max-content;max-width:calc(100% - 20px);box-sizing:border-box;background:rgba(26,29,35,.94);border:1px solid #343a45;border-radius:10px;padding:8px 10px;color:#e8e9ec;font:600 12px system-ui;-webkit-user-select:none;user-select:none;';
    var s = document.createElement('span'); s.textContent = 'Tirez un point pour le déplacer, + pour en ajouter un'; s.style.cssText = 'text-align:center;'; bar.appendChild(s); bar.sup = bouton('Supprimer le point', supprime); bar.appendChild(bar.sup); bar.appendChild(bouton('Terminer', fin, 1)); document.getElementById('gizov').parentNode.appendChild(bar); }
  var o = laVoie(prise && prise.Q || it.params, E.route.act), non = !(E.route.sel >= 0 && o && o.raw.length > 2); if (bar.sup.disabled !== non) { bar.sup.disabled = non; bar.sup.style.opacity = non ? .45 : 1; bar.sup.style.cursor = non ? 'default' : 'pointer'; } }
function carte() { var d = document.getElementById('scnChoisi'), ix = SCENE.sel, it = ix >= 0 ? SCENE.instances[ix] : null; if (!d || !modifiable(it) || scnSel().length !== 1 || !WGL.gActive) return; var on = !!objet() && etat().ix === ix, B = document.createElement('div'), b = document.createElement('button'), n = document.createElement('div'); B.id = 'routeUI'; B.style.cssText = 'margin-top:7px;padding-top:7px;border-top:1px solid var(--ln);display:grid;gap:6px;'; b.type = 'button'; b.className = 'tex-none'; b.style.cssText = 'width:100%;font-size:11px;padding:6px;'; b.textContent = on ? 'Terminer' : 'Modifier le tracé dans la vue'; b.onclick = function () { if (on) fin(); else debut(ix); };
  n.style.cssText = 'font-size:11px;color:var(--dm);line-height:1.45;'; n.textContent = on ? 'Tirez les points de la route ; + en ajoute un, Suppr retire celui qui est choisi. Cliquez une autre rue pour la modifier.' : 'Déplacez, ajoutez ou supprimez les points de la route sans quitter la scène.'; B.appendChild(b); B.appendChild(n); if (window.BPO_decor && BPO_decor.carteRoute) BPO_decor.carteRoute(B, it); d.appendChild(B); }

function branche() { if (branche.fait || !A.pret() || typeof window.drawGizov !== 'function') return; branche.fait = 1; var g0 = window.drawGizov, u0 = window.buildSceneUI; window.drawGizov = function () { var r = g0.apply(this, arguments); try { peint(); } catch (e) { console.warn('[route]', e); } return r; };
  window.buildSceneUI = function () { var r = u0.apply(this, arguments); try { carte(); } catch (e) { console.warn('[route] carte', e); } return r; }; ecoute(); }
window.BPO_routeScene = { debut: debut, fin: fin, etat: etat, lit: lit, change: change, supprime: supprime };
document.addEventListener('DOMContentLoaded', branche); addEventListener('load', branche); if (document.readyState !== 'loading') branche();
})();
