/* ============================================================================
   BPO — sons d'ambiance du mode SCÈNE (vent, oiseaux, mer, ville, forêt, grillons)
   ----------------------------------------------------------------------------
   Accompagne le décor naturel de bpo-ambiance.js : le mélange suit le décor choisi,
   les curseurs Vent et Eau, et l'heure (le soir, les oiseaux laissent place aux grillons).

   COUPÉ PAR DÉFAUT. Un bouton haut-parleur, posé dans l'en-tête du panneau
   « Environnement », l'active ; le choix est gardé dans ce navigateur. Tant que le son
   est coupé, rien n'est téléchargé et aucun contexte audio n'est créé. Une fois actif,
   seules les boucles du décor affiché sont chargées (250 à 310 Ko chacune).

   VÉHICULES (30/12/2026) : ceux qui roulent, naviguent ou volent (« Animer »), et les hélicoptères dont le rotor tourne.
   Volume selon la distance à la caméra, gauche ou droite selon la place à l'écran, hauteur selon la vitesse. À l'arrêt ou en
   pause : silence. Un vélo et un kitesurf sont muets. La boucle d'une famille n'est chargée que si l'un de ses véhicules s'entend.

   VOLUMES (31/12/2026) : deux curseurs sous les autres réglages de la palette, « Ambiance » et « Véhicules », de 0 à 100 (60 : le
   mélange d'origine), gardés dans ce navigateur. Les véhicules portent loin et passent par un limiteur : plusieurs moteurs ne saturent pas.

   FEUX D'ARTIFICE (02/01/2027) : bpo-sons-artifice.js, réglés par le curseur « Ambiance » ; ils s'entendent aussi quand l'objet est montré seul.

   Ce module ne fait que LIRE les véhicules (BPO_hanim, BPO_roule, BPO_rotors), window.BPO_ambiance.etat, MODE et BPO_tabledessin.ouverte() (la table à dessin couvre la scène : silence) ; il n'écrit que son
   bouton dans #bpo-amb. Les sons (data/sons/, CC0) et leurs licences : data/sons/LICENCES.txt.
   Retrait : supprimer la balise <script src="bpo-sons.js"> de app.html.
   ============================================================================ */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_sons) return;

const CLE_LS = 'bpo_sons', st = { on: 0, amb: 60, veh: 60 };
try { Object.assign(st, JSON.parse(localStorage.getItem(CLE_LS)) || {}); } catch (e) {}
const force = k => { const v = +st[k]; return (k === 'veh' ? 1.7 : 1)*Math.pow(Math.max(0, Math.min(100, isFinite(v) ? v : 60))/60, 1.6); }; // curseur -> gain ; à 60, une voiture à 40 m s'entend comme la mer
const garde = () => { try { localStorage.setItem(CLE_LS, JSON.stringify(st)); } catch (e) {} };

/* les boucles : 30 s entre deux marges de 0,5 s (voir fabrique-boucles.py : mêmes valeurs) */
const MARGE = .5, PERIODE = 30, VOLUME = .55, TAU = .5 /* fondu : 95 % en 1,5 s */, REPOS = 5000, POSE = 600 /* un décor seulement traversé dans la liste ne charge rien */;
const moi = document.currentScript && document.currentScript.src || '', BASE = moi.replace(/[^\/]*$/, '') + 'data/sons/', JETON = (moi.match(/\?v=[\w.-]+/) || [''])[0];
const PISTES = ['oiseaux', 'vent', 'vagues', 'ville', 'foret', 'grillons'];
/* décor -> niveau de chaque piste, de jour, curseurs au milieu */
const MELANGES = {
  jardin:      { oiseaux: .8, vent: .25 },
  plaine:      { vent: .7, oiseaux: .3 },
  residentiel: { oiseaux: .6, ville: .25 },
  urbain:      { ville: .8 },
  ville:       { ville: .8 },
  mer:         { vagues: .9, vent: .35 },
  montagne:    { vent: .9 },
  foret:       { foret: .9, vent: .2 },
  vignes:      { grillons: .45, oiseaux: .5 },
};
const GRILLONS_NUIT = { jardin: .6, plaine: .6, residentiel: .4, montagne: .3, foret: .5, vignes: .7 }; // pas en ville ni en bord de mer

/* texte du bouton par langue : [activer, couper] ; en français, le texte d'appel sert tel quel */
const TEXTES = {
  en: ['Turn ambient sound on', 'Turn ambient sound off'],
  de: ['Umgebungsger\u00e4usche einschalten', 'Umgebungsger\u00e4usche ausschalten'],
  es: ['Activar el sonido ambiente', 'Silenciar el sonido ambiente'],
  it: ['Attiva i suoni d\u2019ambiente', 'Disattiva i suoni d\u2019ambiente'],
  pt: ['Ativar o som ambiente', 'Desativar o som ambiente'],
  ro: ['Activeaz\u0103 sunetul ambiental', 'Opre\u0219te sunetul ambiental'],
  da: ['Sl\u00e5 baggrundslyd til', 'Sl\u00e5 baggrundslyd fra'],
  sv: ['Sl\u00e5 p\u00e5 bakgrundsljud', 'St\u00e4ng av bakgrundsljud'],
  no: ['Sl\u00e5 p\u00e5 bakgrunnslyd', 'Sl\u00e5 av bakgrunnslyd'],
  fi: ['Ota tausta\u00e4\u00e4net k\u00e4ytt\u00f6\u00f6n', 'Poista tausta\u00e4\u00e4net k\u00e4yt\u00f6st\u00e4'],
  hu: ['K\u00f6rnyezeti hangok bekapcsol\u00e1sa', 'K\u00f6rnyezeti hangok kikapcsol\u00e1sa'],
  pl: ['W\u0142\u0105cz d\u017awi\u0119ki otoczenia', 'Wy\u0142\u0105cz d\u017awi\u0119ki otoczenia'],
  ru: ['\u0412\u043a\u043b\u044e\u0447\u0438\u0442\u044c \u0437\u0432\u0443\u043a\u0438 \u043e\u043a\u0440\u0443\u0436\u0435\u043d\u0438\u044f', '\u0412\u044b\u043a\u043b\u044e\u0447\u0438\u0442\u044c \u0437\u0432\u0443\u043a\u0438 \u043e\u043a\u0440\u0443\u0436\u0435\u043d\u0438\u044f'],
  uk: ['\u0423\u0432\u0456\u043c\u043a\u043d\u0443\u0442\u0438 \u0437\u0432\u0443\u043a\u0438 \u0434\u043e\u0432\u043a\u0456\u043b\u043b\u044f', '\u0412\u0438\u043c\u043a\u043d\u0443\u0442\u0438 \u0437\u0432\u0443\u043a\u0438 \u0434\u043e\u0432\u043a\u0456\u043b\u043b\u044f'],
  ar: ['\u062a\u0634\u063a\u064a\u0644 \u0627\u0644\u0635\u0648\u062a \u0627\u0644\u0645\u062d\u064a\u0637', '\u0625\u064a\u0642\u0627\u0641 \u0627\u0644\u0635\u0648\u062a \u0627\u0644\u0645\u062d\u064a\u0637'],
  hi: ['\u092a\u0930\u093f\u0935\u0947\u0936 \u0927\u094d\u0935\u0928\u093f \u091a\u093e\u0932\u0942 \u0915\u0930\u0947\u0902', '\u092a\u0930\u093f\u0935\u0947\u0936 \u0927\u094d\u0935\u0928\u093f \u092c\u0902\u0926 \u0915\u0930\u0947\u0902'],
  ja: ['\u74b0\u5883\u97f3\u3092\u30aa\u30f3\u306b\u3059\u308b', '\u74b0\u5883\u97f3\u3092\u30aa\u30d5\u306b\u3059\u308b'],
  zh: ['\u5f00\u542f\u73af\u5883\u97f3', '\u5173\u95ed\u73af\u5883\u97f3']
};
/* la palette : [titre, ambiance, véhicules] */
const MOTS = {'fr': ['Son', 'Ambiance', 'V\u00e9hicules'], 'en': ['Sound', 'Ambience', 'Vehicles'], 'de': ['Ton', 'Umgebung', 'Fahrzeuge'], 'es': ['Sonido', 'Ambiente', 'Veh\u00edculos'], 'it': ['Audio', 'Ambiente', 'Veicoli'], 'pt': ['Som', 'Ambiente', 'Ve\u00edculos'], 'ro': ['Sunet', 'Ambient', 'Vehicule'], 'da': ['Lyd', 'Omgivelser', 'K\u00f8ret\u00f8jer'], 'sv': ['Ljud', 'Omgivning', 'Fordon'], 'no': ['Lyd', 'Omgivelser', 'Kj\u00f8ret\u00f8y'], 'fi': ['\u00c4\u00e4ni', 'Ymp\u00e4rist\u00f6', 'Ajoneuvot'], 'hu': ['Hang', 'K\u00f6rnyezet', 'J\u00e1rm\u0171vek'], 'pl': ['D\u017awi\u0119k', 'Otoczenie', 'Pojazdy'], 'ru': ['\u0417\u0432\u0443\u043a', '\u041e\u043a\u0440\u0443\u0436\u0435\u043d\u0438\u0435', '\u0422\u0440\u0430\u043d\u0441\u043f\u043e\u0440\u0442'], 'uk': ['\u0417\u0432\u0443\u043a', '\u0414\u043e\u0432\u043a\u0456\u043b\u043b\u044f', '\u0422\u0440\u0430\u043d\u0441\u043f\u043e\u0440\u0442'], 'ar': ['\u0627\u0644\u0635\u0648\u062a', '\u0627\u0644\u0645\u062d\u064a\u0637', '\u0627\u0644\u0645\u0631\u0643\u0628\u0627\u062a'], 'hi': ['\u0927\u094d\u0935\u0928\u093f', '\u092a\u0930\u093f\u0935\u0947\u0936', '\u0935\u093e\u0939\u0928'], 'ja': ['\u30b5\u30a6\u30f3\u30c9', '\u74b0\u5883\u97f3', '\u4e57\u308a\u7269'], 'zh': ['\u58f0\u97f3', '\u73af\u5883', '\u8f66\u8f86']};
const tr = s => { try { if (typeof LANG === 'undefined' || LANG === 'fr') return s; const L = TEXTES[LANG] || TEXTES.en; return L[s.indexOf('Activer') === 0 ? 0 : 1] || s; } catch (e) { return s; } };

/* ---- ce que montre la vue ---- */
const amb = () => window.BPO_ambiance && window.BPO_ambiance.etat;
function decorVu() { // le décor naturel est-il à l'écran, en mode Scène ? (le panneau n'est visible que lorsque le décor est possible)
  try { const a = amb(), b = document.getElementById('bpo-amb'); return !!(a && a.on && b && b.style.display !== 'none' && typeof MODE !== 'undefined' && MODE === 'scene' && !document.hidden && !(window.BPO_tabledessin && window.BPO_tabledessin.ouverte())); } catch (e) { return false; } }
const ART = () => window.BPO_sonsArtifice;
function artifice() { try { const a = amb(), b = document.getElementById('bpo-amb'); return !!(ART() && !muet && st.on && a && a.on && b && b.style.display !== 'none' && (MODE === 'scene' || MODE === 'artifice') && !document.hidden && !(window.BPO_tabledessin && window.BPO_tabledessin.ouverte()) && ART().audible()); } catch (e) { return false; } }
function nuit(h) { let s = false; try { s = !!SUN.on; } catch (e) {} if (s) return 0; // heure du panneau Soleil : inconnue ici, on reste de jour
  const k = (a, b, x) => { const t = Math.max(0, Math.min(1, (x-a)/(b-a))); return t*t*(3-2*t); }; return Math.max(k(20.4, 21.2, h), 1-k(6, 6.8, h)); }
let muet = false; // un film se fabrique : la scène avance au ralenti, on se tait (bpo-film-son.js mixe à part)
function melange(film) { // niveau voulu de chaque piste, 0 si le son ne doit pas s'entendre
  const m = {}; for (const p of PISTES) m[p] = 0; if (film === 1 ? !amb() : muet || !st.on || !decorVu()) return m;
  const a = amb(), d = a.decor, M = MELANGES[d] || MELANGES.jardin, n = nuit(+a.h), v = Math.min(1.6, (+a.vent || 0)/45), e = Math.min(1.5, .4+.6*(+a.eau || 0)/45);
  for (const p in M) m[p] = M[p];
  m.vent *= v; m.vagues *= e; m.oiseaux *= 1-n; m.foret *= 1-.85*n; m.grillons = Math.max(m.grillons, (GRILLONS_NUIT[d] || 0)*n);
  for (const p of PISTES) m[p] = Math.round(m[p]*1000)/1000; return m; }

/* ---- les véhicules ----
   D : durée de la boucle en s (la même que dans fabrique-vehicules.py) ; n : niveau tout près ; d : distance en m où il est réduit de moitié ;
   r : vitesse de lecture à l'arrêt et à la vitesse v (m/s) ; a : dB ajoutés au-dessus de 300 Hz (un moteur de bateau est tout en graves,
   qu'un haut-parleur de téléphone ne rend pas). (31/12/2026) portées multipliées par quatre : à 40 m, une voiture se perdait dans les vagues */
const VEHICULES = {
  'v-voiture':  { D: 12, n: 1.8, d: 55, r: [.85, 1.5], v: 25 },
  'v-camion':   { D: 14, n: 2.1, d: 75, r: [.85, 1.4], v: 22 },
  'v-moto':     { D: 10, n: 2, d: 70, r: [.85, 1.6], v: 25 },
  'v-bateau':   { D: 14, n: 1.9, d: 110, a: 14, r: [.85, 1.2], v: 12 },
  'v-helico':   { D: 12, n: 2.1, d: 220, r: [.95, 1.08], v: 60 },
  'v-helice':   { D: 5, n: 2, d: 240, r: [.8, 1], v: 80 },
  'v-reacteur': { D: 14, n: 2.2, d: 320, r: [.8, 1.15], v: 80 },
};
const FAMILLES = { voiture: 'v-voiture', utilitaire: 'v-voiture', camion: 'v-camion', bus: 'v-camion', moto: 'v-moto', bateau: 'v-bateau', helico: 'v-helico', avion: 'v-reacteur' };
const HELICES = /^vhavi-(0[67]|1[1-4])$/, SANS_MOTEUR = /^vhbat-0[78]$/ /* kitesurf, surfeur */, VOIX_MAX = 6, INAUDIBLE = .02;
const places = new WeakMap(); // place et heure relevées au passage précédent : la vitesse en vient
function vehicules(film) { // les véhicules qui s'entendent, le plus fort d'abord : { it, f, g : niveau, p : -1 gauche à 1 droite, r : vitesse de lecture }
  const L = [], A = window.BPO_hanim, R = window.BPO_roule, O = window.BPO_rotors; if (!A || !R || !A.joue() || (film !== 1 && (muet || !st.on || !decorVu()))) return L;
  let V; const h = A._J.t; try { V = wglVP(); } catch (e) { return L; }
  const e = V.eye, ax = V.tgt[0]-e[0], az = V.tgt[2]-e[2], n = Math.hypot(ax, az) || 1, dx = -az/n, dz = ax/n; // (dx, dz) : la droite de l'écran, à plat
  for (const it of SCENE.instances) { if (!it || it.group || it.mode !== 'vehicule' || !it.params) continue;
    try { const t = R.type(it), f = t === 'avion' && HELICES.test(it.params.modele) ? 'v-helice' : FAMILLES[t]; if (!f || SANS_MOTEUR.test(it.params.modele)) continue;
      let q = R.actif(it) ? R.pose(it) : null; if (!q) { if (t !== 'helico' && f !== 'v-helice' || !O || !O.pose(it)) continue; q = { x: (it.x || 0)/100, y: (it.y || 0)/100, z: (it.z || 0)/100 }; }
      const F = VEHICULES[f], a = places.get(it), x = q.x-e[0], y = q.y-e[1], z = q.z-e[2], d = Math.hypot(x, y, z); let v = a ? a.v : 0;
      if (a && h > a.h) { const w = Math.hypot(q.x-a.x, q.y-a.y, q.z-a.z)/(h-a.h); if (w < 400) v += (w-v)*.6; } // au-delà : retour au départ, pas une vitesse
      if (!a || h !== a.h) places.set(it, { x: q.x, y: q.y, z: q.z, h, v });
      const k = Math.min(1, v/F.v), g = F.n*(.6+.4*k)*F.d/(F.d+d); if (g < INAUDIBLE) continue;
      L.push({ it, f, g, p: Math.max(-1, Math.min(1, (x*dx+z*dz)/Math.max(6, d)))*.75, r: F.r[0]+(F.r[1]-F.r[0])*k }); } catch (x) {} }
  return L.sort((a, b) => b.g-a.g).slice(0, VOIX_MAX); }

/* ---- lecture : un contexte audio, créé au premier geste ; une source en boucle par piste ---- */
let ctx = null, sortie = null, ambiance = null, moteurs = null, artif = null, geste = false, arme = false, tArret = 0;
const P = {}; for (const p of PISTES.concat(Object.keys(VEHICULES))) P[p] = { tampon: null, attente: null, gain: null, src: null, niveau: 0, tMuet: 0, tVoulu: 0, echec: 0 };
const demandes = []; // adresses demandées au réseau (pour les bancs)
function charge(p) { const o = P[p]; if (o.tampon || o.attente || o.echec > 2) return; const u = BASE + p + '.mp3' + JETON; demandes.push(u);
  o.attente = fetch(u).then(r => { if (!r.ok) throw new Error(r.status + ' ' + u); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).then(t => { o.tampon = t; o.attente = null; regle(); })
    .catch(x => { o.attente = null; o.echec++; console.warn('[sons]', x && x.message || x); }); }
function joue(p) { const o = P[p]; if (o.src || !o.tampon) return; const s = ctx.createBufferSource(); s.buffer = o.tampon; s.loop = true; s.loopStart = MARGE; s.loopEnd = MARGE+PERIODE;
  if (!o.gain) { o.gain = ctx.createGain(); o.gain.gain.value = 0; o.gain.connect(ambiance); } s.connect(o.gain); s.start(0, MARGE+Math.random()*PERIODE); o.src = s; }
function tais(p) { const o = P[p]; if (!o.src) return; try { o.src.stop(); } catch (e) {} o.src.disconnect(); o.src = null; }
/* volumes et limiteur : le même montage pour la scène et pour la bande-son du film */
function montage(ctx, bout) {
  const sortie = ctx.createGain(); sortie.gain.value = VOLUME; sortie.connect(bout);
  const ambiance = ctx.createGain(); ambiance.gain.value = force('amb'); ambiance.connect(sortie);
  const moteurs = ctx.createGain(); moteurs.gain.value = force('veh'); const l = ctx.createDynamicsCompressor(), g = ctx.createGain(); l.threshold.value = -8; l.knee.value = 0; l.ratio.value = 12; l.attack.value = .003; l.release.value = .25; g.gain.value = .6; // .6 : annule le gain que le limiteur ajoute de lui-même
  moteurs.connect(l); l.connect(g); g.connect(sortie);
  const artif = ctx.createGain(); artif.gain.value = 1.5*force('amb'); const m = ctx.createDynamicsCompressor(), h = ctx.createGain(); m.threshold.value = -10; m.knee.value = 6; m.ratio.value = 10; m.attack.value = .002; m.release.value = .3; h.gain.value = .8; artif.connect(m); m.connect(h); h.connect(sortie); return { sortie, ambiance, moteurs, artif }; }
function ouvre() { if (ctx) return true; const A = window.AudioContext || window.webkitAudioContext; if (!A) return false;
  try { ctx = new A({ latencyHint: 'playback' }); } catch (e) { try { ctx = new A(); } catch (x) { return false; } }
  ({ sortie, ambiance, moteurs, artif } = montage(ctx, ctx.destination)); return true; }
function volumes() { if (ctx) for (const [n, k] of [[ambiance, 'amb'], [moteurs, 'veh']]) n.gain.setTargetAtTime(force(k), ctx.currentTime, .06); if (ctx) artif.gain.setTargetAtTime(1.5*force('amb'), ctx.currentTime, .06); }
/* une voix par véhicule entendu ; plusieurs voix partagent la boucle de leur famille */
const voix = new Map();
function fait(o, L) { // o : la voix d'un véhicule
  const t = ctx.currentTime; o.gain.gain.setTargetAtTime(L ? L.g : 0, t, L ? .2 : .35); if (!L) return; if (o.pan) o.pan.pan.setTargetAtTime(L.p, t, .15); o.src.playbackRate.setTargetAtTime(L.r, t, .3); }
function coupe(o) { try { o.src.stop(); } catch (e) {} o.src.disconnect(); if (o.clair) o.clair.disconnect(); o.gain.disconnect(); if (o.pan) o.pan.disconnect(); }
function roule(L, t) {
  const vus = new Set();
  for (const l of L) { const b = P[l.f]; vus.add(l.it); let o = voix.get(l.it); if (o && o.f !== l.f) { coupe(o); voix.delete(l.it); o = null; } // modèle changé
    if (!o) { if (!b.tampon) { charge(l.f); continue; } const s = ctx.createBufferSource(), D = VEHICULES[l.f].D; s.buffer = b.tampon; s.loop = true; s.loopStart = MARGE; s.loopEnd = MARGE+D; s.playbackRate.value = l.r;
      o = { f: l.f, src: s, gain: ctx.createGain(), pan: ctx.createStereoPanner ? ctx.createStereoPanner() : null, muet: 0 }; o.gain.gain.value = 0; if (VEHICULES[l.f].a) { const q = o.clair = ctx.createBiquadFilter(); q.type = 'highshelf'; q.frequency.value = 300; q.gain.value = VEHICULES[l.f].a; s.connect(q); q.connect(o.gain); } else s.connect(o.gain); if (o.pan) { o.pan.pan.value = l.p; o.gain.connect(o.pan); o.pan.connect(moteurs); } else o.gain.connect(moteurs);
      s.start(0, MARGE+Math.random()*D); voix.set(l.it, o); }
    o.muet = 0; o.g = l.g; o.p = l.p; o.r = l.r; fait(o, l); }
  for (const [it, o] of voix) if (!vus.has(it)) { if (!o.muet) { o.muet = t; o.g = 0; fait(o, null); } else if (t-o.muet > 2500) { coupe(o); voix.delete(it); } } }
/* applique le mélange voulu : charge ce qui manque, fond les niveaux, endort ce qui s'est tu */
function regle() {
  const m = melange(), L = vehicules(), feu = artifice(), entend = feu || L.length > 0 || PISTES.some(p => m[p] > 0), t = performance.now();
  if (!ctx) { if (!entend || !geste || !ouvre()) return; }
  if (entend) { tArret = 0; if (ctx.state === 'suspended') ctx.resume().catch(() => {}); }
  for (const p of PISTES) { const o = P[p], v = m[p];
    if (v > 0) { o.tMuet = 0; if (!o.tVoulu) o.tVoulu = t; if (!o.tampon) { if (t-o.tVoulu >= POSE) charge(p); continue; } joue(p); } else o.tVoulu = 0;
    if (o.gain && v !== o.niveau) { o.niveau = v; o.gain.gain.setTargetAtTime(v, ctx.currentTime, TAU); }
    if (v === 0 && o.src) { if (!o.tMuet) o.tMuet = t; else if (t-o.tMuet > REPOS) tais(p); } }
  roule(L, t); if (feu) ART().joue(ctx, artif); else if (ART()) ART().tais(ctx);
  if (!entend && ctx.state === 'running') { if (!tArret) tArret = t; else if (t-tArret > REPOS) { for (const p of PISTES) tais(p); for (const o of voix.values()) coupe(o); voix.clear(); ctx.suspend().catch(() => {}); } }
}
/* choix gardé d'une visite à l'autre : le navigateur exige un geste avant tout son, on attend le premier */
function attendGeste() { if (geste || arme) return; arme = true; const f = () => { geste = true; removeEventListener('pointerdown', f, true); removeEventListener('keydown', f, true); regle(); }; addEventListener('pointerdown', f, true); addEventListener('keydown', f, true); }

/* ---- le bouton, dans l'en-tête du panneau « Environnement » ---- */
const ICONE = on => '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor"/>' + (on ? '<path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>' : '<path d="m16 9 6 6"/><path d="m22 9-6 6"/>') + '</svg>';
let bouton = null, vuOn = null, vuLang = null;
function poseBouton() {
  const bar = document.getElementById('bpo-amb'), voisin = bar && bar.querySelector('#amb-on'); if (!voisin) return;
  if (!bouton || !bar.contains(bouton)) { bouton = document.createElement('button'); bouton.type = 'button'; bouton.id = 'bpo-sons-bt'; vuOn = null;
    bouton.style.cssText = 'margin-left:auto;display:inline-flex;align-items:center;justify-content:center;width:34px;height:30px;padding:0;border-radius:6px;border:1px solid #3a4150;background:#242a33;color:#e8e9ec;cursor:pointer;';
    bouton.onclick = () => { geste = true; st.on = st.on ? 0 : 1; garde(); regle(); poseBouton(); }; voisin.before(bouton); }
  const lg = typeof LANG === 'undefined' ? '' : LANG;
  if (vuOn !== st.on || vuLang !== lg) { vuOn = st.on; vuLang = lg; const s = tr(st.on ? 'Couper le son d\u2019ambiance' : 'Activer le son d\u2019ambiance'); bouton.innerHTML = ICONE(st.on); bouton.title = s; bouton.setAttribute('aria-label', s); bouton.setAttribute('aria-pressed', st.on ? 'true' : 'false');
    bouton.style.color = st.on ? '#ff8a3d' : '#e8e9ec'; bouton.style.borderColor = st.on ? '#ff8a3d' : '#3a4150'; }
  const a = amb(), d = a && a.on && voisin.style.display !== 'none' ? 'inline-flex' : 'none'; if (bouton.style.display !== d) bouton.style.display = d; // comme « Classique » : caché quand la pastille du téléphone est repliée
}
/* ---- les volumes, dans la palette, sous les autres curseurs ---- */
let bloc = null, blocVu = '';
function poseVolumes() {
  const bar = document.getElementById('bpo-amb'), etal = bar && bar.querySelector('#amb-e'); if (!etal) return;
  if (!bloc || !bar.contains(bloc)) { bloc = document.createElement('div'); bloc.id = 'bpo-sons-vol'; blocVu = ''; bloc.setAttribute('role', 'group'); bloc.style.cssText = 'width:100%;border-top:1px solid #343a45;padding-top:6px;';
    bloc.innerHTML = '<div style="font-weight:700;line-height:20px"></div>' + ['amb', 'veh'].map(k => '<label style="display:grid;grid-template-columns:74px 1fr 26px;align-items:center;gap:8px;width:100%;font-weight:600"><span></span><input type="range" min="0" max="100" step="1" data-son="' + k + '" style="width:100%;height:30px;margin:0;accent-color:#ff8a3d"><output style="text-align:right;font-variant-numeric:tabular-nums;opacity:.8"></output></label>').join('');
    bloc.querySelectorAll('input').forEach(i => i.oninput = () => { geste = true; st[i.dataset.son] = +i.value; st.on = 1; garde(); volumes(); regle(); poseBouton(); poseVolumes(); }); etal.before(bloc); } // toucher un volume, c'est vouloir entendre : le son s'active
  const lg = typeof LANG === 'undefined' ? 'fr' : LANG, v = [lg, st.on, st.amb, st.veh].join(); if (v === blocVu) return; blocVu = v; const M = MOTS[lg] || MOTS.en;
  bloc.firstChild.textContent = M[0]; bloc.setAttribute('aria-label', M[0]); bloc.querySelectorAll('input').forEach((i, n) => { i.value = st[i.dataset.son]; i.previousSibling.textContent = M[n+1]; i.nextSibling.textContent = i.value; i.parentNode.style.opacity = st.on ? 1 : .6; });
}
let tics = 0;
function tic() { tics++; try { poseBouton(); poseVolumes(); if (st.on && !geste) attendGeste(); regle(); } catch (e) { console.warn('[sons]', e); } }
setInterval(tic, 300); document.addEventListener('visibilitychange', tic);

window.BPO_sons = { etat: st, active: v => { st.on = v ? 1 : 0; garde(); tic(); }, melange, vehicules,
  /* pour la bande-son du film (bpo-film-son.js) : mêmes niveaux, bouton coupé ou non, onglet devant ou derrière */
  _film: { muet: v => { muet = !!v; tic(); }, melange: () => melange(1), vehicules: () => vehicules(1), adresse: p => BASE + p + '.mp3' + JETON, montage, PISTES, VEHICULES, MARGE, PERIODE },
  /* pour les bancs : ce qui est demandé, chargé, joué */
  bilan: () => ({ on: st.on, volumes: ctx ? [ambiance.gain.value, moteurs.gain.value] : null, geste, tics, contexte: ctx ? ctx.state : null, demandes: demandes.slice(), charges: PISTES.filter(p => P[p].tampon), jouees: PISTES.filter(p => P[p].src), niveaux: Object.fromEntries(PISTES.map(p => [p, P[p].niveau])),
    gains: Object.fromEntries(PISTES.map(p => [p, P[p].gain ? Math.round(P[p].gain.gain.value*1000)/1000 : 0])), boucle: [MARGE, MARGE+PERIODE],
    voix: Array.from(voix.values(), o => ({ f: o.f, g: Math.round(o.g*1000)/1000, p: Math.round(o.p*100)/100, r: Math.round(o.r*100)/100, reel: Math.round(o.gain.gain.value*1000)/1000 })) }), _noeud: () => sortie, _ctx: () => ctx };
})();
