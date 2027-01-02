/* ============================================================================
   BPO — sons des feux d'artifice (02/01/2027, demande AL)
   ----------------------------------------------------------------------------
   Départ du mortier, sifflement, explosion, crépitement, souffle des fontaines.
   Aucun fichier : les sons sont calculés une fois, au premier besoin.
   Les tirs se déduisent de l'horloge (bpo-feu.js) : on les connaît d'avance, le
   son part donc à l'heure exacte, plus le temps de parcourir la distance jusqu'à
   l'œil (343 m/s). Plus c'est loin, plus c'est faible et sourd.
   Bouton, volume (curseur « Ambiance ») et limiteur : bpo-sons.js. Le film
   (bpo-film-son.js) reprend les mêmes sons par _film.
   ============================================================================ */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_sonsArtifice) return;
const TAU = Math.PI*2, VITESSE = 343, AVANCE = .9 /* s programmées d'avance ; bpo-sons.js repasse toutes les 0,3 s */, MAX = 26;
const alea = g => () => { g = (g+0x6D2B79F5)|0; let t = Math.imul(g^g>>>15, 1|g); t = t+Math.imul(t^t>>>7, 61|t)^t; return (((t^t>>>14)>>>0)/4294967296)*2-1; };
const hasard = (a, b) => { const v = Math.sin(a*12.9898+b*78.233)*43758.5453; return v-Math.floor(v); };

/* ---- fabrique : chaque son est un tableau d'échantillons ---- */
const DUREES = { boum0: 3.4, boum1: 3.4, boum2: 3.4, depart: .7, siffle: 1.8, crepite: 2.2, souffle: 4 };
function echantillons(nom, sr) {
  const n = Math.round(DUREES[nom]*sr), a = new Float32Array(n), R = alea(nom.length*977+nom.charCodeAt(nom.length-1)*31), bas = f => 1-Math.exp(-TAU*f/sr);
  if (nom.startsWith('boum')) { const v = +nom[4], cr = [.9, .6, 1][v], f0 = [62, 54, 70][v]; let l1 = 0, l2 = 0, l3 = 0, ph = 0; /* claquement, corps qui s'assombrit, coup grave */
    for (let i = 0; i < n; i++) { const t = i/sr, w = R(), k = bas(110+2600*Math.exp(-t*9)); l1 += (w-l1)*k; l2 += (l1-l2)*k; l3 += (w-l3)*bas(150); ph += TAU*(30+f0*Math.exp(-t*7))/sr; a[i] = w*cr*.55*Math.exp(-t*70)+l2*3.4*Math.exp(-t*3.6)*Math.min(1, t*900)+Math.sin(ph)*1.05*Math.exp(-t*5.2)*Math.min(1, t*400)+l3*2.1*Math.exp(-t*1.25)*Math.min(1, t*7); }
    for (let e = 0; e < 6; e++) { /* l'écho qui roule dans le paysage */ const d = Math.round(sr*(.19+.21*e+.05*(R()+1))), g = .30*Math.pow(.68, e); let l = 0; const k = bas(620-70*e); const c = a.slice(0, n-d); for (let i = 0; i < c.length; i++) { l += (c[i]-l)*k; a[i+d] += l*g; } } }
  else if (nom === 'depart') { let l = 0, ph = 0; for (let i = 0; i < n; i++) { const t = i/sr; l += (R()-l)*bas(260+900*Math.exp(-t*30)); ph += TAU*(44+75*Math.exp(-t*16))/sr; a[i] = Math.sin(ph)*Math.exp(-t*9)*Math.min(1, t*500)+l*1.8*Math.exp(-t*12); } }
  else if (nom === 'siffle') { let ph = 0, l = 0; for (let i = 0; i < n; i++) { const t = i/n, s = i/sr, f = 2900-1250*Math.pow(t, 1.4)+38*Math.sin(TAU*11*s); ph += TAU*f/sr; const w = R(); l += (w-l)*bas(3200); const e = Math.min(1, t*9)*Math.pow(1-t, .8); a[i] = (Math.sin(ph)*.50+Math.sin(ph*2)*.10+l*.30)*e*(.85+.15*Math.sin(TAU*23*s)); } }
  else if (nom === 'crepite') { for (let p = 0; p < 210; p++) { const u = (R()+1)/2, t0 = .05+1.75*Math.pow(u, .8), i0 = Math.round(t0*sr), g = (.25+.5*Math.abs(R()))*Math.min(1, (2.05-t0)/.7), m = Math.round(sr*(.004+.010*Math.abs(R()))); let h = 0; for (let i = 0; i < m && i0+i < n; i++) { const w = R(); h += (w-h)*.35; a[i0+i] += (w-h)*g*Math.exp(-i/m*5); } } }
  else { /* souffle, en boucle */ let l = 0, h = 0; const f = Math.round(sr*.25); for (let i = 0; i < n; i++) { const w = R(), s = i/sr; l += (w-l)*bas(5200); h += (l-h)*bas(900); a[i] = (l-h)*(.62+.14*Math.sin(TAU*s*1.25)+.10*Math.sin(TAU*s*3.5+1)); } for (let p = 0; p < 130; p++) { const i0 = Math.round((R()+1)/2*(n-f-900))+f, g = .25+.45*Math.abs(R()); for (let i = 0; i < 380; i++) a[i0+i] += R()*g*Math.exp(-i/70); } for (let i = 0; i < f; i++) { const q = i/f; a[i] = a[i]*Math.sqrt(q)+a[n-f+i]*Math.sqrt(1-q); } return a.slice(0, n-f); }
  let c = 0; for (const x of a) c = Math.max(c, Math.abs(x)); for (let i = 0; i < a.length; i++) a[i] *= .95/c*(i > a.length-900 ? (a.length-i)/900 : 1); return a; }
const reserve = new Map(); /* par fréquence d'échantillonnage */
function tampon(ctx, nom) { const k = nom+ctx.sampleRate; let b = reserve.get(k); if (!b) { const a = echantillons(nom, ctx.sampleRate); b = ctx.createBuffer(1, a.length, ctx.sampleRate); b.copyToChannel(a, 0); reserve.set(k, b); } return b; }

/* ---- ce qu'on entend ---- */
const vus = () => { try { const A = window.BPO_ambiance, q = A && A.feux && A.feux(); return q && q.vif && q.L.some(s => s.art) ? q : null; } catch (e) { return null; } };
function oreille() { const V = wglVP(), e = V.eye, ax = V.tgt[0]-e[0], az = V.tgt[2]-e[2], n = Math.hypot(ax, az) || 1; return { e, dx: -az/n, dz: ax/n }; }
const place = (O, p) => { const x = p[0]-O.e[0], y = p[1]-O.e[1], z = p[2]-O.e[2], d = Math.hypot(x, y, z); return { d, p: Math.max(-1, Math.min(1, (x*O.dx+z*O.dz)/Math.max(8, d)))*.7 }; };
/* sons des tirs partis ou éclatés entre t0 et t1 (le crépitement suit l'éclat) : { t : heure à l'oreille, son, g, p, f : coupure en Hz, r : vitesse } */
function sons(L, t0, t1, O) { const out = [], met = (te, son, q, g, r = 1, cle = '') => { const a = g*q.k; if (a > .012) out.push({ cle: cle+son, t: te+q.d/VITESSE, son, g: a, p: q.p, f: 700+15000*Math.exp(-q.d/190), r }); };
  for (const e of BPO_feu.evenements(L, t0, t1)) { const q = place(O, e.p), h = hasard(e.n, 3); if (e.genre === 'depart') { q.k = 55/(55+q.d); met(e.t, 'depart', q, .55, .9+.25*h, e.cle); if (h > .60) { q.k = 80/(80+q.d); met(e.t+.06, 'siffle', q, .22, 1.8/Math.max(.9, e.Ta)*(.92+.2*hasard(e.n, 4)), e.cle); } }
    else if (e.genre === 'eclat') { q.k = 130/(130+q.d); const gr = Math.sqrt(e.R/22); met(e.t, 'boum'+Math.floor(h*2.999), q, Math.min(1.5, 1.05*gr), (1.10-.16*Math.min(2, gr)+.16*hasard(e.n, 5)), e.cle); if (/pivoine|scintillant|chrysantheme/.test(e.forme)) met(e.t+(e.forme === 'scintillant' ? .9 : 1.25), 'crepite', q, e.forme === 'scintillant' ? .55 : .28, .9+.3*h, e.cle); }
    else { q.k = 16/(16+q.d); met(e.t, 'depart', q, .55, 1.7+.3*h, e.cle); met(e.t+.02, 'siffle', q, .10, 1.6, e.cle); } }
  return out.sort((a, b) => a.t-b.t); }
/* souffle continu des pièces au sol */
function souffle(L, O) { let g = 0, p = 0; for (const s of L) if (s.art && s.art.sol && (s.tl == null || s.dec != null && BPO_feu.tire(s, s.tl))) { const q = place(O, s.p), a = (s.art.sol === 'chandelle' ? .12 : .42)*Math.min(1.3, s.art.dens)*7/(7+q.d); g = Math.hypot(g, a); p += q.p*a; } return { g, p: g ? Math.max(-1, Math.min(1, p/g)) : 0 }; }
/* pose un son dans un contexte, à l'heure q ; rend la source */
function pose(ctx, bus, e, quand) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = tampon(ctx, e.son); s.playbackRate.value = e.r; f.type = 'lowpass'; f.frequency.value = Math.min(e.f, ctx.sampleRate*.45); f.Q.value = .3; g.gain.value = e.g; s.connect(f); f.connect(g); let o = g; if (ctx.createStereoPanner) { o = ctx.createStereoPanner(); o.pan.value = e.p; g.connect(o); } o.connect(bus); s.start(Math.max(0, quand)); s.onended = () => { s.disconnect(); f.disconnect(); g.disconnect(); if (o !== g) o.disconnect(); }; return s; }

/* ---- en direct, appelé par bpo-sons.js ---- */
/* l'animation peut avancer moins vite que la montre (image lente) : un même tir ne doit pas sonner deux fois ; remis à zéro quand elle repart du début */
let deja = new Map(), tlAv = 0, curseur = null, vivants = [], air = null, dernier = []; const horloge = () => performance.now()/1000%3600;
const audible = () => !!vus();
function joue(ctx, bus) { const q = vus(), n = ctx.currentTime; vivants = vivants.filter(v => v.fin > n); if (!q) { tais(ctx); return; } let O; try { O = oreille(); } catch (e) { return; }
  const t = horloge(), fin = t+AVANCE; const tl = Math.max(-1e9, ...q.L.filter(s => s.tl != null).map(s => s.tl)); if (tl < tlAv-.3) deja.clear(); tlAv = tl; for (const [k, h] of deja) if (n-h > 20) deja.delete(k); if (curseur == null || curseur < t-.5 || curseur > fin+.5) curseur = t;
  if (ctx.state === 'running') { for (const e of sons(q.L, curseur, fin, O)) { if (vivants.length >= MAX) break; if (deja.has(e.cle)) continue; deja.set(e.cle, n); const d = n+e.t-t; vivants.push({ s: pose(ctx, bus, e, d), fin: d+DUREES[e.son]/e.r }); dernier.push([e.son, +e.t.toFixed(3), +e.g.toFixed(3), +e.p.toFixed(2)]); } dernier = dernier.slice(-40); } curseur = fin;
  const a = souffle(q.L, O); if (a.g > .004 && !air) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = tampon(ctx, 'souffle'); s.loop = true; g.gain.value = 0; s.connect(g); g.connect(bus); s.start(); air = { s, g }; } if (air) air.g.gain.setTargetAtTime(a.g, n, .2); }
function tais(ctx) { curseur = null; for (const v of vivants) try { v.s.stop(ctx.currentTime+.05); } catch (e) {} vivants = []; if (air) { const a = air; air = null; a.g.gain.setTargetAtTime(0, ctx.currentTime, .08); setTimeout(() => { try { a.s.stop(); a.s.disconnect(); a.g.disconnect(); } catch (e) {} }, 600); } }

/* ---- film : un relevé dit l'heure des feux et ce qui part depuis le relevé d'avant ---- */
function releve(avant) { const q = vus(); if (!q) return null; let O; try { O = oreille(); } catch (e) { return null; } const t0 = avant && avant.t < q.t && q.t-avant.t < 2 ? avant.t : q.t-1e-3; return { t: q.t, sons: sons(q.L, t0, q.t, O), air: souffle(q.L, O) }; }

window.BPO_sonsArtifice = { audible, joue, tais, pose, releve, tampon, echantillons, DUREES, bilan: () => ({ vivants: vivants.length, air: !!air, dernier: dernier.slice() }) };
})();
