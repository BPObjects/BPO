/* ============================================================================
   BPO — sons d'ambiance du mode SCÈNE (vent, oiseaux, mer, ville, forêt, grillons)
   ----------------------------------------------------------------------------
   Accompagne le décor naturel de bpo-ambiance.js : le mélange suit le décor choisi,
   les curseurs Vent et Eau, et l'heure (le soir, les oiseaux laissent place aux grillons).

   COUPÉ PAR DÉFAUT. Un bouton haut-parleur, posé dans l'en-tête du panneau
   « Environnement », l'active ; le choix est gardé dans ce navigateur. Tant que le son
   est coupé, rien n'est téléchargé et aucun contexte audio n'est créé. Une fois actif,
   seules les boucles du décor affiché sont chargées (250 à 310 Ko chacune).

   Ce module ne fait que LIRE window.BPO_ambiance.etat, MODE et BPO_tabledessin.ouverte() (la table à dessin couvre la scène : silence) ; il n'écrit que son
   bouton dans #bpo-amb. Les sons (data/sons/, CC0) et leurs licences : data/sons/LICENCES.txt.
   Retrait : supprimer la balise <script src="bpo-sons.js"> de app.html.
   ============================================================================ */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_sons) return;

const CLE_LS = 'bpo_sons', st = { on: 0 };
try { Object.assign(st, JSON.parse(localStorage.getItem(CLE_LS)) || {}); } catch (e) {}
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
const tr = s => { try { if (typeof LANG === 'undefined' || LANG === 'fr') return s; const L = TEXTES[LANG] || TEXTES.en; return L[s.indexOf('Activer') === 0 ? 0 : 1] || s; } catch (e) { return s; } };

/* ---- ce que montre la vue ---- */
const amb = () => window.BPO_ambiance && window.BPO_ambiance.etat;
function decorVu() { // le décor naturel est-il à l'écran, en mode Scène ? (le panneau n'est visible que lorsque le décor est possible)
  try { const a = amb(), b = document.getElementById('bpo-amb'); return !!(a && a.on && b && b.style.display !== 'none' && typeof MODE !== 'undefined' && MODE === 'scene' && !document.hidden && !(window.BPO_tabledessin && window.BPO_tabledessin.ouverte())); } catch (e) { return false; } }
function nuit(h) { let s = false; try { s = !!SUN.on; } catch (e) {} if (s) return 0; // heure du panneau Soleil : inconnue ici, on reste de jour
  const k = (a, b, x) => { const t = Math.max(0, Math.min(1, (x-a)/(b-a))); return t*t*(3-2*t); }; return Math.max(k(20.4, 21.2, h), 1-k(6, 6.8, h)); }
function melange() { // niveau voulu de chaque piste, 0 si le son ne doit pas s'entendre
  const m = {}; for (const p of PISTES) m[p] = 0; if (!st.on || !decorVu()) return m;
  const a = amb(), d = a.decor, M = MELANGES[d] || MELANGES.jardin, n = nuit(+a.h), v = Math.min(1.6, (+a.vent || 0)/45), e = Math.min(1.5, .4+.6*(+a.eau || 0)/45);
  for (const p in M) m[p] = M[p];
  m.vent *= v; m.vagues *= e; m.oiseaux *= 1-n; m.foret *= 1-.85*n; m.grillons = Math.max(m.grillons, (GRILLONS_NUIT[d] || 0)*n);
  for (const p of PISTES) m[p] = Math.round(m[p]*1000)/1000; return m; }

/* ---- lecture : un contexte audio, créé au premier geste ; une source en boucle par piste ---- */
let ctx = null, sortie = null, geste = false, arme = false, tArret = 0;
const P = {}; for (const p of PISTES) P[p] = { tampon: null, attente: null, gain: null, src: null, niveau: 0, tMuet: 0, tVoulu: 0, echec: 0 };
const demandes = []; // adresses demandées au réseau (pour les bancs)
function charge(p) { const o = P[p]; if (o.tampon || o.attente || o.echec > 2) return; const u = BASE + p + '.mp3' + JETON; demandes.push(u);
  o.attente = fetch(u).then(r => { if (!r.ok) throw new Error(r.status + ' ' + u); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).then(t => { o.tampon = t; o.attente = null; regle(); })
    .catch(x => { o.attente = null; o.echec++; console.warn('[sons]', x && x.message || x); }); }
function joue(p) { const o = P[p]; if (o.src || !o.tampon) return; const s = ctx.createBufferSource(); s.buffer = o.tampon; s.loop = true; s.loopStart = MARGE; s.loopEnd = MARGE+PERIODE;
  if (!o.gain) { o.gain = ctx.createGain(); o.gain.gain.value = 0; o.gain.connect(sortie); } s.connect(o.gain); s.start(0, MARGE+Math.random()*PERIODE); o.src = s; }
function tais(p) { const o = P[p]; if (!o.src) return; try { o.src.stop(); } catch (e) {} o.src.disconnect(); o.src = null; }
function ouvre() { if (ctx) return true; const A = window.AudioContext || window.webkitAudioContext; if (!A) return false;
  try { ctx = new A({ latencyHint: 'playback' }); } catch (e) { try { ctx = new A(); } catch (x) { return false; } }
  sortie = ctx.createGain(); sortie.gain.value = VOLUME; sortie.connect(ctx.destination); return true; }
/* applique le mélange voulu : charge ce qui manque, fond les niveaux, endort ce qui s'est tu */
function regle() {
  const m = melange(), entend = PISTES.some(p => m[p] > 0), t = performance.now();
  if (!ctx) { if (!entend || !geste || !ouvre()) return; }
  if (entend) { tArret = 0; if (ctx.state === 'suspended') ctx.resume().catch(() => {}); }
  for (const p of PISTES) { const o = P[p], v = m[p];
    if (v > 0) { o.tMuet = 0; if (!o.tVoulu) o.tVoulu = t; if (!o.tampon) { if (t-o.tVoulu >= POSE) charge(p); continue; } joue(p); } else o.tVoulu = 0;
    if (o.gain && v !== o.niveau) { o.niveau = v; o.gain.gain.setTargetAtTime(v, ctx.currentTime, TAU); }
    if (v === 0 && o.src) { if (!o.tMuet) o.tMuet = t; else if (t-o.tMuet > REPOS) tais(p); } }
  if (!entend && ctx.state === 'running') { if (!tArret) tArret = t; else if (t-tArret > REPOS) { for (const p of PISTES) tais(p); ctx.suspend().catch(() => {}); } }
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
let tics = 0;
function tic() { tics++; try { poseBouton(); if (st.on && !geste) attendGeste(); regle(); } catch (e) { console.warn('[sons]', e); } }
setInterval(tic, 300); document.addEventListener('visibilitychange', tic);

window.BPO_sons = { etat: st, active: v => { st.on = v ? 1 : 0; garde(); tic(); }, melange,
  /* pour les bancs : ce qui est demandé, chargé, joué */
  bilan: () => ({ on: st.on, geste, tics, contexte: ctx ? ctx.state : null, demandes: demandes.slice(), charges: PISTES.filter(p => P[p].tampon), jouees: PISTES.filter(p => P[p].src), niveaux: Object.fromEntries(PISTES.map(p => [p, P[p].niveau])),
    gains: Object.fromEntries(PISTES.map(p => [p, P[p].gain ? Math.round(P[p].gain.gain.value*1000)/1000 : 0])), boucle: [MARGE, MARGE+PERIODE] }), _noeud: () => sortie, _ctx: () => ctx };
})();
