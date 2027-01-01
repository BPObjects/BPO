/* BPO - PARCOURS DEJA TRACE, MODIFIE DANS LA SCENE (29/12/2026, AL : « qu'on puisse reediter le parcours deja trace »).
   Personnages, vehicules, bateaux, avions et helicopteres : tirer un point, en ajouter un (rond +), en supprimer un (Suppr).
   REGLES
   - le mode vit dans SCN_PEDIT (ajustement de contour) avec un contour vide, comme bpo-route-scene.js : gizmo standard masque, Echap et les autres
     outils le ferment deja, les poignees de hauteur de bpo-vol.js s'effacent d'elles-memes ;
   - rien d'autre n'est enregistre que inst.anim.trace, dans son format d'origine : points en cm, relatifs a l'objet, 3e nombre = hauteur en vol ;
   - le premier point EST l'objet pose : le deplacer deplace l'objet, les autres points restent ou ils sont dans la scene ;
   - pendant le geste le trace bouge en direct ; l'annulation et l'enregistrement ne sont notes qu'au relacher ;
   - lancer l'animation, redessiner le trace ou choisir un autre objet ferme le mode. */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_parcours) return;
var A = window.BPO_hanim, R = window.BPO_roule, M = window.BPO_hmarche, prise = null, bar = null, MIN = .12, vuC = { k: '' };
if (!A || !A.rayon || !M) { console.warn('[parcours] personnages absents'); return; }
function tel() { return document.documentElement.classList.contains('tel'); }
function modifiable(it) { var a = it && !it.group && it.anim; if (!a || !a.trace || a.trace.length < 2) return false; return /^(humain|animalvif)$/.test(it.mode) || !!R && R.genre(it) === 'trace'; }
function etat() { var e = typeof SCN_PEDIT !== 'undefined' && SCN_PEDIT; return e && e.parcours ? e : null; }
function objet() { var e = etat(), it = e && MODE === 'scene' && WGL.gActive && SCENE.sel === e.ix && scnSel().length === 1 && !A.dessin() && !A._J.on ? SCENE.instances[e.ix] : null; return modifiable(it) ? it : null; }
function hyp(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
function vole(it) { return !!(R && !/^(humain|animalvif)$/.test(it.mode) && R.vole(it)); }
function pied(x, z, y) { try { return BPO_mobile.pied(x, z, y); } catch (e) { return y; } }

/* ==================== lecture : points et courbe, en metres dans la scene ==================== */
/* un personnage porte par un vehicule ou un meuble marche a plat : meme regle que porte() de bpo-humains-anim.js */
function porte(it) { var y = (it.y || 0) / 100, x = (it.x || 0) / 100, z = (it.z || 0) / 100; if (y - pied(x, z, y) < .3 || y < .3) return false; return SCENE.instances.some(function (o) { if (!o || o === it || !/^(vehicule|furn|meuble|cuisine|fabprod)$/.test(o.mode)) return false; try { var b = scnBBox(o); return x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1; } catch (e) { return false; } }); }
function enVol(it) { return !!(A.chemin && window.BPO_anvifs && BPO_anvifs.vol && BPO_anvifs.vol(it)); }
function suit(it) { if (enVol(it) || it.anim.plat || !window.BPO_mobile || !BPO_mobile.pied) return false; if (/^(humain|animalvif)$/.test(it.mode)) return !porte(it); var J = R.trajet(it); return !!(J && J.suit); }
function points(it) { var X = (it.x || 0) / 100, Z = (it.z || 0) / 100; return it.anim.trace.map(function (p) { return [X + p[0] / 100, Z + p[1] / 100]; }); }
/* la courbe suivie, [x, z, y] : celle que le module d'animation dessine */
function courbe(it) {
  if (!/^(humain|animalvif)$/.test(it.mode)) return R.trace(it) || [];
  var a = it.anim, k = [it.x, it.y, it.z, a.boucle, a.plat, A.cleSol(), JSON.stringify(a.trace)].join(); if (vuC.k === k) return vuC.C;
  var C = enVol(it) ? A.chemin(it) : M.chemin(points(it), !!a.boucle), P = [], s = suit(it), y = (it.y || 0) / 100, X = (it.x || 0) / 100, Z = (it.z || 0) / 100, m = 1e9, k0 = 0, i, d, p;
  if (C) { P = C.filter(function (_, i) { return i % 6 === 0; }).map(function (p) { return [p[0], p[1], y]; }); if (s) { for (i = 0; i < P.length; i++) { d = Math.hypot(P[i][0] - X, P[i][1] - Z); if (d < m) { m = d; k0 = i; } } for (i = 0; i < P.length; i++) { p = P[(k0 + i) % P.length]; p[2] = y = pied(p[0], p[1], y); } } }
  vuC = { k: k, C: P }; return P; }
/* le point de la courbe au droit de p ; f : part du parcours ou on l'attend, pour ne pas prendre l'autre passage d'un trace qui se croise ou d'un escalier tournant */
function pres1(C, p, f) { var b = null, m = 1e9, n = C.length, i, d; for (i = 0; i < n; i++) { d = Math.hypot(C[i][0] - p[0], C[i][1] - p[1]) + 1.5 * Math.abs(i / n - f); if (d < m) { m = d; b = C[i]; } } return b; }
/* tout ce qu'il faut pour peindre et saisir : points de controle, hauteurs, milieux ou ajouter */
function lit(it) { var a = it.anim, P = points(it), n = P.length, C = courbe(it), v = vole(it), y0 = (it.y || 0) / 100, S = [0], L, k, q, o = { P: P, Y: [], plus: [], ferme: !!a.boucle && n > 2 };
  for (k = 1; k < n; k++) S.push(S[k - 1] + hyp(P[k - 1], P[k])); L = S[n - 1] + (o.ferme ? hyp(P[n - 1], P[0]) : 0) || 1;
  for (k = 0; k < n; k++) { q = v ? null : pres1(C, P[k], S[k] / L); o.Y.push(v ? y0 + (a.trace[k][2] || 0) / 100 : q ? q[2] : y0); }
  for (k = 0; k < (o.ferme ? n : n - 1); k++) { var b = P[(k + 1) % n], c = [(P[k][0] + b[0]) / 2, (P[k][1] + b[1]) / 2], l = hyp(P[k], b); q = pres1(C, c, (S[k] + l / 2) / L); if (!q || hyp(q, c) > l / 2) q = [c[0], c[1], (o.Y[k] + o.Y[(k + 1) % n]) / 2]; o.plus.push({ k: k, p: [q[0], q[1], q[2]], l: l }); }
  return o; }

/* ==================== ecriture ==================== */
function photo(it) { return { anim: it.anim, x: it.x, y: it.y, z: it.z, rotY: it.rotY }; }
function remet(it, f) { it.anim = f.anim; it.x = f.x; it.y = f.y; it.z = f.z; it.rotY = f.rotY; if (!/^(humain|animalvif)$/.test(it.mode)) R.refait(it); }
function ecrit(it, T, o) { it.anim = Object.assign({}, it.anim, { trace: T }); if (o && o.ouvre) { if (/^(humain|animalvif)$/.test(it.mode)) delete it.anim.boucle; else it.anim.boucle = 0; } if (!/^(humain|animalvif)$/.test(it.mode)) R.refait(it); }
/* l'objet change de depart (dx, dz en cm, dh en hauteur de vol) : les autres points gardent leur place dans la scene */
function depart(it, T, dx, dz, dh) { it.x = (it.x || 0) + dx; it.z = (it.z || 0) + dz; if (dh) it.y = (it.y || 0) + dh; return T.map(function (p) { var q = [p[0] - dx, p[1] - dz]; if (p.length > 2) q.push(p[2] - (dh || 0)); return q; }); }
/* point k amene en w (metres, scene). Faux si deux points se toucheraient : une etape de longueur nulle n'a pas de direction */
function amene(it, k, w) { var T = it.anim.trace, n = T.length, P = points(it), f = it.anim.boucle && n > 2, v = [k > 0 ? k - 1 : f ? n - 1 : -1, k < n - 1 ? k + 1 : f ? 0 : -1], dx, dz; if (v.some(function (j) { return j >= 0 && hyp(P[j], w) < MIN; })) return false; dx = Math.round((w[0] - P[k][0]) * 100); dz = Math.round((w[1] - P[k][1]) * 100); if (!dx && !dz) return true;
  if (k) T = T.map(function (p, j) { return j === k ? [p[0] + dx, p[1] + dz].concat(p.slice(2)) : p; }); else { T = depart(it, T, dx, dz); T[0] = it.anim.trace[0]; }
  ecrit(it, T); if (!k && suit(it)) it.y = Math.round(pied((it.x || 0) / 100, (it.z || 0) / 100, (it.y || 0) / 100) * 100); if (!/^(humain|animalvif)$/.test(it.mode)) R.refait(it); return true; }
/* un point de plus au milieu de l'etape k, sur la courbe : elle ne bouge presque pas */
function ajoute(it, h) { var T = it.anim.trace.slice(), q = [Math.round(h.p[0] * 100 - (it.x || 0)), Math.round(h.p[1] * 100 - (it.z || 0))]; if (h.l < 2 * MIN) return -1; if (vole(it)) q.push(Math.round(h.p[2] * 100 - (it.y || 0))); T.splice(h.k + 1, 0, q); ecrit(it, T); return h.k + 1; }
function ote(it, k) { var T = it.anim.trace, n = T.length, a, b; if (n < 3 || k < 0 || k >= n) return false; if (k) T = T.filter(function (_, j) { return j !== k; }); else { a = T[0]; b = T[1]; T = depart(it, T.slice(1), b[0] - a[0], b[1] - a[1], (b[2] || 0) - (a[2] || 0)); }
  ecrit(it, T, { ouvre: n - 1 < 3 }); if (!k && suit(it)) it.y = Math.round(pied((it.x || 0) / 100, (it.z || 0) / 100, (it.y || 0) / 100) * 100); return true; }
/* au relacher : un vehicule se remet dans l'axe de son depart, puis l'application note le changement */
function fini(it) {
  if (!/^(humain|animalvif)$/.test(it.mode)) { R.refait(it); var T = R.trajet(it), H = R._E.get(it), q, e; if (T && H) { q = R._k.lit(T, H.u0); e = R._k.euler(q.cap, 0, 0, T.G.av)[1]; it.rotY = Math.round(((e % 360) + 360) % 360 * 10) % 3600 / 10; if (T.suit) it.y = Math.round(q.y * 100); R.refait(it); } }
  try { undoSchedule(); } catch (x) {} try { bpoAutoSaveSoon(); } catch (x) {} try { BPO_ambiance.relit(); } catch (x) {} try { DIRTY = true; buildSceneUI(); scnRenderRAF(); drawGizov(); } catch (x) {} }

/* ==================== la vue ==================== */
function rond(g, x, y, r, f, b, l) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = f; g.fill(); g.lineWidth = l || 2; g.strokeStyle = b; g.stroke(); }
function peint() {
  var E = etat(), it = objet(); if (E && !it) { SCN_PEDIT = null; prise = null; document.getElementById('gizov').style.cursor = A.dessin() ? 'crosshair' : 'default'; setTimeout(buildSceneUI, 0); } if (!it) { barre(); return; }
  var g = document.getElementById('gizov').getContext('2d'), v = wglVP(), Q = E.parcours, o = lit(it), n = o.P.length, air = vole(it), S, k, s, a, b, l, w; if (Q.sel >= n) Q.sel = -1; Q.pts = []; Q.plus = [];
  var ec = function (p, y) { return wglProjPt(v, [p[0], y + .03, p[1]]); }; S = o.P.map(function (p, k) { return ec(p, o.Y[k]); });
  g.save(); g.lineJoin = 'round'; g.setLineDash([4, 4]); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; for (k = 0; k < (o.ferme ? n : n - 1); k++) { a = S[k]; b = S[(k + 1) % n]; if (a && b) { g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); } }
  /* en l'air, le pied de chaque point sur le sol */
  if (air) { g.strokeStyle = 'rgba(94,184,255,.75)'; g.lineWidth = 1.5; S.forEach(function (s, k) { var w0 = null; try { w0 = BPO_kitesurf.est(it) ? BPO_ambiance.ligne(it) : null; } catch (e) {} var q = s && ec(o.P[k], w0 != null ? w0 : pied(o.P[k][0], o.P[k][1], o.Y[k] + .05)); if (!q) return; g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(q.x, q.y); g.stroke(); }); }
  g.setLineDash([]); g.font = '600 11px system-ui'; g.textBaseline = 'middle'; g.textAlign = 'left';
  o.plus.forEach(function (h) { a = S[h.k]; b = S[(h.k + 1) % n]; if (!a || !b || Math.hypot(a.x - b.x, a.y - b.y) < 54) return; s = ec(h.p, h.p[2]); if (!s) return; Q.plus.push({ h: h, x: s.x, y: s.y }); rond(g, s.x, s.y, 8, 'rgba(18,22,28,.85)', '#ff8a3d', 1.5); g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(s.x - 3.5, s.y); g.lineTo(s.x + 3.5, s.y); g.moveTo(s.x, s.y - 3.5); g.lineTo(s.x, s.y + 3.5); g.stroke();
    if (Math.hypot(a.x - b.x, a.y - b.y) < 96) return; l = typeof fmtLen === 'function' ? fmtLen(h.l) : A.nombre(h.l, 2) + ' m'; w = g.measureText(l).width; g.fillStyle = 'rgba(18,22,28,.85)'; g.fillRect(s.x + 13, s.y - 9, w + 8, 18); g.fillStyle = '#ffcf9b'; g.fillText(l, s.x + 17, s.y + .5); });
  S.forEach(function (s, k) { if (!s) return; var on = Q.sel === k; if (!k) { g.beginPath(); g.arc(s.x, s.y, 13, 0, 7); g.lineWidth = 2; g.strokeStyle = '#ff8a3d'; g.stroke(); } rond(g, s.x, s.y, on ? 9 : 7, on ? '#ff8a3d' : '#fff', on ? '#fff' : '#ff8a3d'); Q.pts.push({ k: k, x: s.x, y: s.y }); });
  g.restore(); barre(); }
function pres(L, m, r) { var b = null, d = r; (L || []).forEach(function (h) { var e = Math.hypot(h.x - m.x, h.y - m.y); if (e < d) { d = e; b = h; } }); return b; }

/* ==================== les gestes ==================== */
/* le sol sous le pointeur, comme pour dessiner : le relief si l'objet le suit, sinon le plan du point saisi */
function vise(it, m, y, s) { var v = wglVP(), q; if (s && BPO_mobile.solVise) { try { q = BPO_mobile.solVise(v.eye, A.rayon(v, m)); } catch (e) {} return q && Math.hypot(q[0], q[2]) < 2000 ? [q[0], q[2]] : null; } q = wglGroundH(v, m.x, m.y, y); return q && Math.hypot(q[0], q[1]) < 2000 ? [q[0], q[1]] : null; }
/* un curseur ou un champ garde le clavier tant qu'on ne clique pas ailleurs, et nos gestes arretent le clic : on le lui reprend */
function clavier() { var a = document.activeElement; if (a && a !== document.body && a.blur) a.blur(); }
function saisit(e, r) { var it = objet(), E = etat(), Q = E && E.parcours, m, h, k, av, o, g, s; if (!it) return false; m = A.pointe(e); av = photo(it); h = pres(Q.pts, m, r); if (h) k = h.k; else { h = pres(Q.plus, m, r - 1); if (!h) return false; k = ajoute(it, h.h); if (k < 0) return false; }
  o = lit(it); s = suit(it); g = vise(it, m, o.Y[k], s); Q.sel = k; prise = { it: it, av: av, base: photo(it), k: k, y: o.Y[k], s: s, m0: m, d: g ? [o.P[k][0] - g[0], o.P[k][1] - g[1]] : [0, 0], neuf: h.h != null, bouge: false }; document.getElementById('gizov').style.cursor = 'grabbing'; drawGizov(); return true; }
function tire(e) { var m = A.pointe(e), g, p = prise, avant; if (!p.bouge && Math.hypot(m.x - p.m0.x, m.y - p.m0.y) < 3) return; g = vise(p.it, m, p.y, p.s); if (!g) return; avant = photo(p.it); remet(p.it, p.base); if (amene(p.it, p.k, [g[0] + p.d[0], g[1] + p.d[1]])) p.bouge = true; else remet(p.it, avant); if (p.k) drawGizov(); else { DIRTY = true; scnRenderRAF(); drawGizov(); } }
function lache(garde) { var p = prise; prise = null; document.getElementById('gizov').style.cursor = 'default'; if (!p) return; if (!garde) { remet(p.it, p.av); if (p.neuf && etat()) etat().parcours.sel = -1; DIRTY = true; scnRenderRAF(); drawGizov(); return; } if (p.bouge || p.neuf) fini(p.it); else drawGizov(); }
function supprime() { var it = objet(), E = etat(), k = E ? E.parcours.sel : -1; if (!it || prise || !ote(it, k)) return false; E.parcours.sel = -1; fini(it); return true; }
function debut(ix) { var it = SCENE.instances[ix]; if (!modifiable(it) || !WGL.gActive) return false; if (A._J.on || A._J.t > 0) A.arret(); if (typeof PLAT_POINTAGE !== 'undefined' && PLAT_POINTAGE) platPointageEnd(); if (A.degage) A.degage(); PLAT_GIZ = null; if (typeof VEG_PLANT !== 'undefined') VEG_PLANT = null; prise = null; scnSelSingle(ix);
  SCN_PEDIT = { ix: ix, pts: [], hits: [], drag: null, snap: null, targets: { pts: [], edges: [] }, dirty: false, parcours: { sel: -1, pts: [], plus: [] } }; try { A.cleSol(1); BPO_mobile.solPret().then(function () { if (etat()) drawGizov(); }); } catch (e) {} buildSceneUI(); drawGizov(); return true; }
function fin() { if (etat()) { prise = null; document.getElementById('gizov').style.cursor = 'default'; scnPeEnd(); } }
function ecoute() { var gz = document.getElementById('gizov'), stop = function (e) { e.preventDefault(); e.stopImmediatePropagation(); }, W = window.addEventListener.bind(window);
  W('mousedown', function (e) { if (!etat() || e.target !== gz || (e.button || 0) !== 0 || e.altKey) return; clavier(); if (saisit(e, 14)) stop(e); }, true);
  W('mousemove', function (e) { if (prise) { if (e.buttons === 0) { lache(true); return; } tire(e); stop(e); return; } var E = etat(); if (!E || e.target !== gz || e.buttons) return; var m = A.pointe(e), c = pres(E.parcours.pts, m, 14) ? 'grab' : pres(E.parcours.plus, m, 13) ? 'copy' : 'default'; if (gz.style.cursor !== c) gz.style.cursor = c; }, true);
  W('mouseup', function (e) { if (prise) { lache(true); stop(e); } }, true);
  W('dblclick', function (e) { if (etat() && e.target === gz) stop(e); }, true);
  /* Suppr et Retour arriere appartiennent a ce mode tant qu'il est ouvert, meme sans point choisi */
  W('keydown', function (e) { if (!etat()) return; if (prise && e.key === 'Escape') { lache(false); stop(e); return; } var t = e.target, n = t && t.tagName; if (n === 'INPUT' || n === 'TEXTAREA' || n === 'SELECT' || (t && t.isContentEditable)) return; if (e.key === 'Delete' || e.key === 'Backspace') { supprime(); stop(e); } }, true);
  var doigt = function (e) { if (e.type === 'touchstart') { if (prise) { lache(false); return; } if (etat() && e.target === gz && e.touches.length === 1) { clavier(); if (saisit(e.touches[0], 24)) stop(e); } return; } if (!prise) return; stop(e); if (e.type === 'touchmove') tire(e.touches[0]); else lache(e.type === 'touchend'); };
  ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function (n) { W(n, doigt, { capture: true, passive: false }); }); }

/* ==================== la barre dans la vue, le bouton dans la carte ==================== */
function bouton(t, f, fort) { var b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.style.cssText = 'min-height:' + (tel() ? 44 : 30) + 'px;padding:0 12px;border-radius:7px;font:600 12px system-ui;cursor:pointer;' + (fort ? 'background:#ff8a3d;color:#14110e;border:0;' : 'background:#2a2f38;color:#e8e9ec;border:1px solid #434a57;'); b.onclick = function (e) { e.stopPropagation(); f(); }; return b; }
function barre() { var it = objet(), E = etat(); if (!it) { if (bar) { bar.remove(); bar = null; } return; }
  if (!bar) { bar = document.createElement('div'); bar.id = 'parcoursBarre'; bar.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);z-index:9;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;width:max-content;max-width:calc(100% - 20px);box-sizing:border-box;background:rgba(26,29,35,.94);border:1px solid #343a45;border-radius:10px;padding:8px 10px;color:#e8e9ec;font:600 12px system-ui;-webkit-user-select:none;user-select:none;';
    var s = document.createElement('span'); s.textContent = 'Tirez un point pour le déplacer, + pour en ajouter un'; s.style.cssText = 'text-align:center;'; bar.appendChild(s); bar.sup = bouton('Supprimer le point', supprime); bar.appendChild(bar.sup); bar.appendChild(bouton('Terminer', fin, 1)); document.getElementById('gizov').parentNode.appendChild(bar); }
  /* sans la palette de l'heure, « Animer » est en bas de la vue : la barre se pose au-dessus */
  var h = document.getElementById('bpo-hanim'), V = bar.parentNode.getBoundingClientRect(), bas = tel() ? 84 : 100, q = h && h.offsetHeight ? h.getBoundingClientRect() : null; if (q) bas = Math.max(bas, Math.round(V.bottom - q.top) + 8); if (bar.bas !== bas) { bar.bas = bas; bar.style.bottom = bas + 'px'; }
  var non = !(E.parcours.sel >= 0 && it.anim.trace.length > 2); if (bar.sup.disabled !== non) { bar.sup.disabled = non; bar.sup.style.opacity = non ? .45 : 1; bar.sup.style.cursor = non ? 'default' : 'pointer'; } }
function carte() { var ix = SCENE.sel, it = ix >= 0 ? SCENE.instances[ix] : null, d = document.getElementById(it && /^(humain|animalvif)$/.test(it.mode) ? 'hanimUI' : 'rouleUI'); if (!d || !modifiable(it) || scnSel().length !== 1 || !WGL.gActive || A.dessin()) return; var on = !!objet() && etat().ix === ix, b = document.createElement('button'), r = d.querySelector('button.tex-none');
  b.id = 'parcoursModif'; b.type = 'button'; b.className = 'tex-none' + (on ? ' on' : ''); b.style.cssText = 'width:100%;font-size:11px;padding:6px;'; b.textContent = on ? 'Terminer' : 'Modifier le tracé dans la vue'; b.onclick = function () { if (on) fin(); else debut(ix); }; if (r) r.parentNode.insertBefore(b, r); else d.appendChild(b);
  if (on) { var n = document.createElement('div'); n.style.cssText = 'font-size:11px;color:var(--dm);line-height:1.45;'; n.textContent = 'Tirez un point pour le déplacer, + pour en ajouter un'; b.parentNode.insertBefore(n, b.nextSibling); } }

function branche() { if (branche.fait || !A.pret() || typeof window.drawGizov !== 'function') return; branche.fait = 1; var g0 = window.drawGizov, u0 = window.buildSceneUI; window.drawGizov = function () { var r = g0.apply(this, arguments); try { peint(); } catch (e) { console.warn('[parcours]', e); } return r; };
  window.buildSceneUI = function () { var r = u0.apply(this, arguments); try { carte(); } catch (e) { console.warn('[parcours] carte', e); } return r; }; ecoute(); }
window.BPO_parcours = { debut: debut, fin: fin, etat: etat, lit: lit, modifiable: modifiable, supprime: supprime };
document.addEventListener('DOMContentLoaded', branche); addEventListener('load', branche); if (document.readyState !== 'loading') branche();
})();
