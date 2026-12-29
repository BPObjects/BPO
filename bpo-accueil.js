/* BPO - PREMIERE OUVERTURE (29/12/2026, accord d'AL sur la maquette)
   Un nouveau venu voit trois portes au lieu du film : son terrain depuis une adresse, une maison, une scene finie.
   REGLES
   - charge seulement chez un nouveau venu : le tri se fait dans app.html (« PREMIERE OUVERTURE », en tete de body), qui pose BPO_ACCUEIL ;
     chez tous les autres ce fichier n'est meme pas demande. « ?accueil=1 » le montre a qui veut le voir, sans rien ecrire ;
   - cle BPO_ACCUEIL {t, e} : e = 'vu' tant qu'il n'a rien choisi ; 'ferme', 'terrain', 'maison' ou 'scene' ensuite, et les portes ne reviennent plus.
     Tant que la cle existe, le film ne part plus tout seul (madeWith dans app.html) : il est a la demande, en bas des portes ;
   - dessine dans une racine fantome (shadow DOM) : ni les styles ni translateDOM de l'app n'y entrent. Textes : data/accueil/<langue>.json,
     ecrits par CODE/premiere-ouverture/textes.js, parce que l'accueil s'affiche avant le dictionnaire de l'app ;
   - une porte passe par les chemins ordinaires de l'app (loadSiteMap, siteDemToTerrain, loadContext, selectCat, scnDemoOuvre). */
(function () {
'use strict';
var W = window, D = document, A = W.BPO_ACCUEIL;
if (!A || D.getElementById('bpoAccueil') || !D.body || !D.documentElement.attachShadow) return;
var V = '20261229a', K = 'BPO_ACCUEIL', LGS = ' en es it de pt hu zh ja hi ar ru uk pl da fi no ro sv ';
var TX = null, lg = 'fr', hote = null, R = null, pret = false, clos = false, jeton = 0, dernier = null, tuto = null, obs = [];

/* ---- langue : la regle de pick() dans app.html ---- */
function langue() {
  var l = ''; try { l = localStorage.getItem('bpo_lang') || ''; } catch (e) {}
  if (!l) { l = (navigator.language || navigator.userLanguage || 'en').slice(0, 2).toLowerCase(); if (l === 'nb' || l === 'nn') l = 'no'; }
  return l === 'fr' || LGS.indexOf(' ' + l + ' ') >= 0 ? l : 'en';
}
function lit(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }
function charge() {
  lg = langue(); var l = lg;
  if (l === 'fr') { TX = null; return Promise.resolve(); }
  return lit('data/accueil/' + l + '.json?v=' + V).then(function (t) { if (l === lg) TX = t; }, function () { if (l === lg) TX = null; });
}
function t(k, v) {
  var s = TX && TX[k];
  if (!s) s = k.replace(/'/g, '’').replace(/ ([?:!])/g, '\u00a0$1');
  return s.replace(/\{(\d)\}/g, function (m, n) { return v && v[n] != null ? v[n] : m; });
}
/* un texte garde sa cle : au changement de langue, tout se reecrit sur place */
function dit(el, k, v) { el._k = k; el._v = v; el.textContent = k ? t(k, v) : ''; }
function redit() {
  var L = R.querySelectorAll('*'), i;
  R.querySelector('.boite').lang = TX ? lg : 'fr'; R.querySelector('.boite').dir = lg === 'ar' && TX ? 'rtl' : 'ltr';
  for (i = 0; i < L.length; i++) if (L[i]._k) L[i].textContent = t(L[i]._k, L[i]._v);
  R.querySelector('input').placeholder = t('Adresse du projet'); R.querySelector('input').setAttribute('aria-label', t('Adresse du projet'));
  lien();
}
function note(e) { if (!A.force) try { localStorage.setItem(K, JSON.stringify({ t: Date.now(), e: e })); } catch (x) {} }

/* ---- dessin ---- */
var CSS = ':host{position:fixed;inset:0;z-index:4990;display:block;--u:min(1vw,14.4px);font:14px/1.4 system-ui,"Segoe UI",sans-serif;color:#f4f4f1;-webkit-text-size-adjust:100%}'
+ '*{box-sizing:border-box;min-width:0}button,input{font:inherit;color:inherit;margin:0}[hidden]{display:none!important}'
+ '.voile{position:absolute;inset:0;overflow:auto;display:grid;place-items:center;background:#08090b;transition:background-color .5s;overscroll-behavior:contain}'
+ ':host([data-pret]) .voile{background:rgba(8,9,11,.62)}'
+ '.boite{width:max(720px,calc(var(--u)*80));max-width:calc(100vw - 24px);margin:12px 0;background:#101114;border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:calc(var(--u)*1.7) calc(var(--u)*1.9) calc(var(--u)*1.1);outline:0}'
+ '.tete{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:calc(var(--u)*1.2)}'
+ 'h1{margin:0;font:500 max(17px,calc(var(--u)*1.95))/1.15 Jost,Futura,"Century Gothic",system-ui,sans-serif}'
+ '.lien{background:none;border:0;padding:0;min-height:32px;display:inline-flex;align-items:center;color:#c9cbce;font-size:max(12px,calc(var(--u)*.98));text-align:start;cursor:pointer;text-decoration:underline;text-underline-offset:.25em;text-decoration-color:rgba(255,255,255,.35)}'
+ '.lien:hover{color:#ff8a3d}'
+ '.rang{display:grid;grid-template-columns:1.42fr 1fr 1fr;gap:calc(var(--u)*1.1)}'
+ '.porte{display:flex;flex-direction:column;text-align:start;background:#1b1d20;border:1px solid rgba(255,255,255,.14);border-radius:9px;overflow:hidden;padding:0}'
+ 'button.porte{cursor:pointer}.porte:hover,.porte:focus-within{border-color:#ff8a3d}'
+ '.vue{position:relative;display:block;flex:1 1 auto;height:clamp(84px,calc(100vh - 430px),calc(var(--u)*20));background:#26282c}'
+ '.vue img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 58%}'
+ '.vue i{position:absolute;inset-inline-end:6px;bottom:5px;font:normal 11px/1.3 system-ui,sans-serif;color:#16181b;background:rgba(255,255,255,.82);padding:1px 6px;border-radius:3px}'
+ '.txt{display:flex;flex-direction:column;gap:calc(var(--u)*.35);padding:calc(var(--u)*1.05) calc(var(--u)*1.2) calc(var(--u)*1.25)}'
+ '.txt strong{font:500 max(15px,calc(var(--u)*1.42))/1.2 Jost,Futura,"Century Gothic",system-ui,sans-serif}'
+ '.sous{font-size:max(12px,calc(var(--u)*1));color:#b9bbbe}'
+ 'form{display:flex;gap:calc(var(--u)*.6);padding-top:calc(var(--u)*.6)}'
+ 'input{flex:1;width:100%;min-height:max(34px,calc(var(--u)*3));background:#0b0c0e;border:1px solid rgba(255,255,255,.34);border-radius:7px;padding:0 calc(var(--u)*.9);font-size:max(13px,calc(var(--u)*1.05))}'
+ 'input::placeholder{color:#9da0a4;opacity:1}'
+ '.oui{border:0;border-radius:7px;background:#ff8a3d;color:#1c0d02;font-weight:600;padding:0 max(12px,calc(var(--u)*1.2));font-size:max(13px,calc(var(--u)*1.05));cursor:pointer}'
+ '.marche{display:flex;align-items:center;gap:.6em;min-height:max(34px,calc(var(--u)*3));padding-top:calc(var(--u)*.6);font-size:max(13px,calc(var(--u)*1.05))}'
+ '.marche::before{content:"";flex:none;width:.85em;height:.85em;border:2px solid #ff8a3d;border-inline-end-color:transparent;border-radius:50%;animation:tourne 1s linear infinite}'
+ '@keyframes tourne{to{transform:rotate(1turn)}}'
+ '.faute{color:#ffb38a;font-size:max(12px,calc(var(--u)*1));padding-top:6px}'
+ '.choix{display:flex;flex-direction:column;align-items:stretch;gap:5px;padding-top:6px}'
+ '.choix button:not(.lien){min-height:34px;padding:5px 10px;text-align:start;background:#0b0c0e;border:1px solid rgba(255,255,255,.28);border-radius:7px;font-size:max(13px,calc(var(--u)*.98));line-height:1.3;cursor:pointer}'
+ '.choix button:not(.lien):hover{border-color:#ff8a3d}.choix .lien{align-self:flex-start}'
+ '.pied{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 20px;margin-top:calc(var(--u)*.8)}'
+ '.porte.autre{opacity:.4;pointer-events:none}'
+ ':focus-visible{outline:2px solid #ff8a3d;outline-offset:2px}.boite:focus-visible{outline:0}'
+ '@media(max-width:760px){.voile{place-items:stretch;background:#101114}:host([data-pret]) .voile{background:#101114}'
+ '.boite{width:100%;max-width:none;margin:0;border:0;border-radius:0;min-height:100%;display:flex;flex-direction:column;padding:12px 14px calc(6px + env(safe-area-inset-bottom))}'
+ '.tete{gap:10px;margin-bottom:10px}h1{font-size:18px}.lien{min-height:44px;font-size:13px}'
+ '.rang{grid-template-columns:1fr 1fr;grid-template-rows:auto auto;gap:10px;flex:1;align-content:stretch}.porte:first-child{grid-column:1/-1}'
+ '.vue{height:auto;min-height:96px}.porte:first-child .vue{min-height:120px}.txt{padding:10px 12px 12px;gap:3px}.txt strong{font-size:17px}.sous{font-size:13px}'
+ 'form{gap:8px;padding-top:8px}input{min-height:44px;font-size:16px;padding:0 11px}.oui{min-height:44px;font-size:15px;padding:0 14px}.marche{min-height:52px;font-size:15px}'
+ '.choix button:not(.lien){min-height:44px;font-size:15px}.faute{font-size:14px}.pied{margin-top:4px}}'
+ '@media(min-width:761px) and (max-height:560px){.vue{height:70px}.boite{padding:10px 14px 6px;margin:6px 0}.tete{margin-bottom:6px}.txt{padding:8px 12px 10px}.lien{min-height:40px}}'
+ '@media(prefers-reduced-motion:reduce){.voile{transition:none}.marche::before{animation-duration:4s}}';
var HTML = '<div class="voile"><div class="boite" role="dialog" aria-labelledby="h" tabindex="-1">'
+ '<div class="tete"><h1 id="h" data-k="Par quoi commencez-vous ?"></h1><button type="button" class="lien sortir" data-k="Aller à l\'outil"></button></div>'
+ '<div class="rang">'
+ '<div class="porte" data-p="terrain"><span class="vue"><img alt="" src="data/accueil/terrain.jpg"><i dir="ltr">© OpenStreetMap, IGN</i></span><span class="txt"><strong data-k="Mon terrain depuis une adresse"></strong><span class="sous" data-k="Le relief et les bâtiments voisins arrivent en 3D."></span>'
+ '<form novalidate><input type="text" name="bpo-adresse" autocomplete="off" enterkeyhint="search" maxlength="200"><button class="oui" data-k="Voir le terrain"></button></form><span class="choix" hidden></span><span class="marche" role="status" hidden><span></span></span><span class="faute" role="alert" hidden></span></span></div>'
+ '<button type="button" class="porte" data-p="maison"><span class="vue"><img alt="" src="data/accueil/maison.jpg"></span><span class="txt"><strong data-k="Une maison"></strong><span class="sous" data-k="Changez ses cotes, son toit, ses fenêtres."></span><span class="marche" role="status" hidden><span></span></span><span class="faute" role="alert" hidden></span></span></button>'
+ '<button type="button" class="porte" data-p="scene"><span class="vue"><img alt="" src="data/accueil/scene.jpg"></span><span class="txt"><strong data-k="Voir une scène finie"></strong><span class="sous" data-k="Une maison, son jardin et sa piscine."></span><span class="marche" role="status" hidden><span></span></span><span class="faute" role="alert" hidden></span></span></button>'
+ '</div><div class="pied"><a class="lien video" target="_blank" rel="noopener" hidden></a><button type="button" class="lien film" data-k="Voir le film"></button></div></div></div>';

function voileOff() { var b = D.getElementById('mw-boot'); if (b) b.remove(); }
function dessine() {
  hote = D.createElement('div'); hote.id = 'bpoAccueil'; R = hote.attachShadow({ mode: 'open' });
  R.innerHTML = '<style>' + CSS + '</style>' + HTML;
  var L = R.querySelectorAll('[data-k]'), i;
  for (i = 0; i < L.length; i++) L[i]._k = L[i].getAttribute('data-k');
  redit();
  R.querySelector('.sortir').onclick = function () { ferme('ferme'); };
  R.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); terrain(); });
  R.querySelector('[data-p=maison]').onclick = maison;
  R.querySelector('[data-p=scene]').onclick = scene;
  R.querySelector('.film').onclick = film;
  D.body.appendChild(hote); voileOff();
  /* les bancs et l'ancienne regle des 24 h lisent cette cle : l'ouverture a bien eu lieu */
  if (!A.force) try { if (!localStorage.getItem('BPO_MW_VUE')) localStorage.setItem('BPO_MW_VUE', JSON.stringify({ t: Date.now(), s: 'accueil' })); } catch (e) {}
  cale(); W.addEventListener('resize', cale);
  /* le bandeau de l'essai (bpo-auth) arrive apres coup, en flux, et pousse l'en-tete */
  try { var m = new MutationObserver(cale); m.observe(D.body, { childList: true }); obs.push(m); } catch (e) {}
}
/* l'en-tete de l'app reste visible et cliquable (langue, tutoriaux) des que l'app est prete ; avant, le voile couvre tout */
function cale() {
  if (!hote) return;
  var h = pret && (D.querySelector('#app>header') || D.querySelector('header'));
  hote.style.top = (h ? Math.max(0, Math.round(h.getBoundingClientRect().bottom)) : 0) + 'px';
}
function lien() {
  var a = R && R.querySelector('.video'), l = lg === 'fr' ? 'fr' : 'en', s; if (!a || !tuto || !/^[\w-]{11}$/.test(tuto[l] || '')) return;
  s = (tuto.duree && tuto.duree[l]) | 0; if (!s) return;
  a.href = 'https://youtu.be/' + tuto[l]; dit(a, "Découvrir l'interface en vidéo ({0} min {1})", [Math.floor(s / 60), ('0' + s % 60).slice(-2)]); a.hidden = false;
}

/* ---- etat d'une porte ---- */
function porte(p) { return R.querySelector('[data-p=' + p + ']'); }
function repos(p, faute) {   /* la porte p redevient cliquable, avec ce qui n'a pas marche */
  if (!hote) return; dernier = null;
  var L = R.querySelectorAll('.porte'), i, f;
  for (i = 0; i < L.length; i++) { L[i].classList.remove('autre'); L[i].querySelector('.marche').hidden = true; f = L[i].querySelector('.faute'); f.hidden = true; dit(f, ''); }
  R.querySelector('form').hidden = false; R.querySelector('.choix').hidden = true;
  if (faute) { f = porte(p).querySelector('.faute'); f.hidden = false; dit(f, faute); if (p === 'terrain') champ(); }
}
function champ() { var i = R.querySelector('input'); i.focus(); i.select(); }
function marche(p, k, v) {
  var L = R.querySelectorAll('.porte'), i, m = porte(p).querySelector('.marche');
  for (i = 0; i < L.length; i++) L[i].classList.toggle('autre', L[i] !== porte(p));
  if (p === 'terrain') { R.querySelector('form').hidden = true; R.querySelector('.choix').hidden = true; }
  porte(p).querySelector('.faute').hidden = true; m.hidden = false; dit(m.firstChild, k, v); dernier = p;
}
function ferme(e) {
  if (clos) return; clos = true; jeton++; note(e);
  /* parti pendant que la carte arrivait : elle ne se pose pas sous son projet */
  if (dernier === 'terrain' && e !== 'terrain' && pret) { W.SITE._demWant = 0; retireCarte(); }
  W.removeEventListener('resize', cale); obs.forEach(function (o) { o.disconnect(); });
  ['keydown', 'keyup', 'keypress'].forEach(function (n) { W.removeEventListener(n, touche, true); });
  D.removeEventListener('bpo-lang', surLangue);
  var h = hote; hote = null; h.style.pointerEvents = 'none'; h.style.transition = 'opacity .25s'; h.style.opacity = 0; setTimeout(function () { h.remove(); }, 260);
}
function retireCarte() { W.SITE.on = 0; W.SITE.dem = null; rebatit(); }
function quandPret(j, f) { (function att() { if (j !== jeton) return; if (pret) f(); else setTimeout(att, 80); })(); }
function rebatit() { try { W.build(); W.DIRTY = true; if (W.WGL && W.WGL.gActive) W.WGL.render(); } catch (e) {} }

/* ---- porte 1 : une adresse ---- */
function court(u, ms) {   /* reponse JSON, ou null */
  var c = W.AbortController ? new AbortController() : null, m = c ? setTimeout(function () { c.abort(); }, ms) : 0;
  return fetch(u, c ? { signal: c.signal } : undefined).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (x) { clearTimeout(m); return x; }, function () { clearTimeout(m); return null; });
}
/* IGN d'abord (Base adresse nationale) : au-dessous de 0,8, ou deux reponses au coude a coude, la bonne commune n'est pas sure, on demande.
   Mesure du 29/12/2026 : « 12 rue de la Paix, Lyon » rend 0,67 et une autre commune ; une adresse etrangere rend moins de 0,6. */
function cherche(q) {
  return court('https://data.geopf.fr/geocodage/search?limit=4&q=' + encodeURIComponent(q), 7000).then(function (r) {
    var L = ((r && r.features) || []).map(function (f) { var p = f.properties || {}, g = (f.geometry || {}).coordinates || []; return { nom: String(p.label || ''), s: +p.score || 0, lat: +g[1], lon: +g[0] }; })
      .filter(function (a) { return a.nom && isFinite(a.lat) && isFinite(a.lon); });
    if (L[0] && L[0].s >= .8 && (!L[1] || L[0].s - L[1].s >= .05)) return [L[0]];
    var fr = L.filter(function (a) { return a.s >= .45 && a.s >= L[0].s - .3; });
    if (L[0] && L[0].s >= .8) return fr;   /* la meme voie dans plusieurs communes */
    return court('https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1&accept-language=' + lg + '&q=' + encodeURIComponent(q), 8000).then(function (n) {
      if (!r && !n) return null;
      var o = n && n[0], e = o ? { nom: String(o.display_name || q), lat: parseFloat(o.lat), lon: parseFloat(o.lon) } : null;
      if (!e || !isFinite(e.lat) || !isFinite(e.lon)) return fr;
      if (!fr.length) return [e];
      return (o.address || {}).country_code === 'fr' ? fr : [e].concat(fr.slice(0, 3));   /* en France, les reponses de l'IGN suffisent */
    });
  });
}
function terrain() {
  if (dernier) return;
  var q = R.querySelector('input').value.trim(), j; if (!q) { champ(); return; }
  j = ++jeton; marche('terrain', "Recherche de l'adresse…");
  cherche(q).then(function (L) {
    if (j !== jeton) return;
    if (!L) repos('terrain', "Recherche d'adresse indisponible. Vérifiez la connexion.");
    else if (!L.length) repos('terrain', 'Adresse introuvable. Ajoutez la commune ou le code postal.');
    else if (L.length === 1) pose(L[0], j);
    else choix(L, j);
  });
}
function choix(L, j) {
  repos('terrain'); R.querySelector('form').hidden = true;
  var c = R.querySelector('.choix'), n = D.createElement('span'), b; c.textContent = ''; dit(n, 'Quelle est la bonne adresse ?'); c.appendChild(n);
  L.forEach(function (a) { b = D.createElement('button'); b.type = 'button'; b.textContent = a.nom; b.onclick = function () { if (j === jeton) pose(a, j); }; c.appendChild(b); });
  b = D.createElement('button'); b.type = 'button'; b.className = 'lien'; dit(b, 'Une autre adresse'); b.onclick = function () { repos('terrain'); champ(); }; c.appendChild(b);
  c.hidden = false; c.querySelector('button').focus();
}
/* Le service du relief laisse une demande sur vingt environ sans reponse, et Chrome fait attendre derriere elle toute demande IDENTIQUE (son cache ;
   mesure du 29/12/2026 : 6 fois sur 6, quand la meme grille a un point pres arrive en 0,2 a 0,4 s). Une reponse normale prend moins de 1,5 s : passe 3 s de silence on
   redemande donc le relief seul, avec un point de moins par cote a chaque essai ; une reponse tardive (reseau lent) reste bonne a prendre. */
function pose(a, j) {
  marche('terrain', pret ? 'Relief autour de {0}…' : 'BPO se charge…', [a.nom]);
  quandPret(j, function () {
    var S = W.SITE, essai = 0, fini = false, depuis = 0, lue = 0, veille, MAX = 6;
    function silence() { return essai < MAX ? 3000 : 8000; }
    function arrive(n) {
      if (j !== jeton) { if (clos && S.addr === a.nom) retireCarte(); return; }
      if (fini) return;
      if (S.dem) { fini = true; clearInterval(veille); releve(); }
      else if (n === essai) lue = Date.now() - silence() + 700;   /* refus net : nouvel essai dans 0,7 s */
    }
    function demande() {
      var n = ++essai;
      if (n > MAX) { fini = true; clearInterval(veille); S._mapCb = null; retireCarte(); repos('terrain', "Le relief n'est pas arrivé. Réessayez dans un instant."); return; }
      marche('terrain', n > 1 ? 'Le relief tarde, nouvel essai…' : 'Relief autour de {0}…', [a.nom]);
      depuis = Date.now();
      try {
        if (n > 1 && S.ready && S.tile) {
          var pas = S.demStep, cote = Math.min(1000, Math.round((S.extentM || 300) / (pas || 2)));
          lue = depuis; S.demStep = (S.extentM || 300) / (cote - n + 1);   /* lu tout de suite par loadSiteDEM, puis rendu */
          try { W.loadSiteDEM(function () { arrive(n); }); } finally { S.demStep = pas; }
          return;
        }
        lue = 0; S.addr = a.nom; S.lat = a.lat; S.lon = a.lon; S.zoom = 18; S.dem = null; S._demWant = 1; S.mapStyle = 'plan'; if (W.PTERR) W.PTERR.mapStyle = 'plan';
        S._mapCb = function () { arrive(n); }; W.loadSiteMap();
      } catch (e) { console.warn('BPO accueil, carte :', e); }
    }
    demande();
    veille = setInterval(function () {
      if (fini || j !== jeton) { clearInterval(veille); return; }
      var t = Date.now(); if (!lue && S.ready) lue = t;
      if (lue ? t - lue > silence() : t - depuis > 20000) demande();
    }, 200);
  });
}
function releve() {
  try { W.siteDemToTerrain(); } catch (e) { console.warn('BPO accueil, relief :', e); repos('terrain', "Le relief n'est pas arrivé. Réessayez dans un instant."); return; }
  ferme('terrain'); vueProche();
  var b = bulle('Bâtiments voisins…'), C = W.CTX;
  if (C) C._busy = 1;   /* le bouton du panneau Terrain dit « Chargement » au lieu d'en lancer un second */
  panneau();
  W.loadContext(function () {
    if (C) C._busy = 0; panneau();
    var n = C && C.on && C.buildings ? C.buildings.length : 0;
    b(n ? 'Bâtiments voisins : {0}' : 'Les bâtiments voisins ne sont pas arrivés.', [n]);
  }, 400);
}
function panneau() { try { var h = D.getElementById('params'); if (W.MODE === 'terrain' && h && W.BPO_terrain && W.BPO_terrain.hasData()) W.BPO_terrain.buildUI(h); } catch (e) {} }
/* le cadrage d'office montre 550 m d'un bloc, vu de haut : on s'approche du terrain et on s'abaisse */
function vueProche() {
  setTimeout(function () { try { if (W.MODE !== 'terrain') return; var g = W.WGL && W.WGL.gActive, c = g ? W.WGL.cam : W.CAM; c.r *= .6; c.ph = 1.02; W.DIRTY = true; if (g) W.WGL.render(); } catch (e) {} }, 60);
}
/* petite ligne au bas de la vue, une fois les portes fermees : elle ne prend aucun clic */
function bulle(k) {
  var h = D.createElement('div'), r = h.attachShadow({ mode: 'open' }), p; h.id = 'bpoAccueilSuite';
  r.innerHTML = '<style>:host{position:fixed;inset-inline:0;bottom:calc(112px + env(safe-area-inset-bottom));z-index:300;display:flex;justify-content:center;pointer-events:none}'
    + 'p{margin:0;max-width:90vw;padding:8px 14px;border-radius:8px;background:rgba(16,17,20,.92);border:1px solid rgba(255,255,255,.16);color:#f4f4f1;font:13px/1.35 system-ui,sans-serif}</style><p role="status"></p>';
  p = r.querySelector('p'); dit(p, k); D.body.appendChild(h);
  return function (k2, v) { dit(p, k2, v); setTimeout(function () { h.remove(); }, 5000); };
}

/* ---- porte 2 : la maison d'usine de l'app, avec des menuiseries du catalogue generique ---- */
var OUVERTURES = [['m-baie', 'S', 1, 26], ['m-entree', 'S', 1, 56], ['m-f2', 'S', 1, 82], ['m-f2', 'S', 2, 26], ['m-f2', 'S', 2, 56], ['m-f2', 'S', 2, 82],
  ['m-f2', 'E', 1, 50], ['m-f1', 'E', 2, 50], ['m-pf', 'O', 1, 50], ['m-f1', 'O', 2, 50], ['m-pf', 'N', 1, 35], ['m-f2', 'N', 2, 35], ['m-f2', 'N', 2, 70]];
function maison() {
  if (dernier) return; var j = ++jeton; marche('maison', 'BPO se charge…');
  quandPret(j, function () {
    try {
      W.selectCat('maison');
      if (W.imEstMaisonDUsine()) {   /* un batiment deja travaille (« ?accueil=1 ») reste comme il est */
        OUVERTURES.forEach(function (o) {
          var P = W.IM_MENUIS.filter(function (m) { return m.id === o[0]; })[0]; if (!P) return;
          var op = { kind: P.kind, cfgId: '', fac: o[1], floor: o[2], pos: o[3], sill: 0, off: 0, flip: 0 };
          W.imOpPreset(op, W.imMenuisCfg(P)); W.PIM.imOpenings.push(op);
        });
        encoreUsine(empreinte(W.PIM.imOpenings));
      }
      W.buildCatList(); W.refreshView(); W.build(); W.DIRTY = true;
    } catch (e) { console.warn('BPO accueil, maison :', e); }
    ferme('maison');
  });
}
/* Tant qu'il n'a pas touche a ces menuiseries, la maison reste « d'usine » : passer a la rubrique Immeuble doit rendre l'immeuble d'usine,
   et non cette maison sous un autre nom (la regle d'imImmeublePreset, 12/09/2026) */
function empreinte(o) { return JSON.stringify(o, function (k, v) { return k.charAt(0) === '_' ? undefined : v; }); }   /* sans _a, _cx… que build() recalcule */
function encoreUsine(sig) {
  var f = W.imEstMaisonDUsine;
  W.imEstMaisonDUsine = function () {
    var P = W.PIM, o = P.imOpenings; if (!(o && o.length) || empreinte(o) !== sig) return f();
    P.imOpenings = []; try { return f(); } finally { P.imOpenings = o; }
  };
}

/* ---- porte 3 : une scene de demonstration, par le chemin de l'app ---- */
function scene() {
  if (dernier) return; var j = ++jeton; marche('scene', 'Ouverture de la scène…');
  quandPret(j, function () {
    var X = W.SCN_DEMO, t0 = Date.now(), lance = false;
    function rate() { repos('scene', "Cette scène ne s'ouvre pas pour le moment."); }
    if (!X || !W.scnDemoOuvre) { rate(); return; }
    if (!X.liste.length) W.scnDemoLister();
    (function att() {
      if (j !== jeton) return;
      if (!lance) {
        var d = X.liste.filter(function (s) { return s.id === 'maison-provencale'; })[0] || X.liste[0];
        if (d) {   /* le fichier d'abord : ferme entre-temps, l'accueil n'emmene plus personne dans la scene */
          fetch('data/scenes-demo/' + d.id + '.json?v=' + encodeURIComponent(d.v || '')).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function () {
            if (j !== jeton) return; lance = true; W.scnDemoOuvre(d); if (X.enCours) att(); else repos('scene');   /* il a refuse de remplacer sa scene (« ?accueil=1 ») */
          }).catch(function () { if (j === jeton) rate(); });
          return;
        }
        if (Date.now() - t0 > 10000) { rate(); return; }
      } else if (!X.enCours) {
        if (W.MODE === 'scene' && W.SCENE.instances.length) ferme('scene'); else repos('scene');   /* l'app a deja dit ce qui n'allait pas */
        return;
      }
      setTimeout(att, 100);
    })();
  });
}

/* ---- le film, avec sa musique : a la demande ---- */
function film() {
  var b = R.querySelector('.film'); if (b.disabled) return; b.disabled = true;
  var j = jeton; setTimeout(function () { b.disabled = false; }, 2500);
  quandPret(j, function () { W.madeWith(true); });
}

/* ---- clavier : la saisie de l'adresse ne declenche aucun raccourci de l'app (elle verrait la touche tomber sur un simple DIV) ---- */
function touche(e) {
  if (!hote || D.getElementById('made-with')) return;
  if (e.type === 'keydown' && e.key === 'Escape' && !e.isComposing) {
    var p = D.getElementById('tutoPanel'); if (p && !p.hidden) return;   /* la liste des tutoriaux, ouverte par-dessus, se ferme d'abord */
    e.preventDefault(); e.stopImmediatePropagation(); ferme('ferme'); return;
  }
  if (e.target === hote) e.stopImmediatePropagation();
}
function surLangue() { charge().then(function () { if (hote) redit(); }); }

['keydown', 'keyup', 'keypress'].forEach(function (n) { W.addEventListener(n, touche, true); });
D.addEventListener('bpo-lang', surLangue);
lit('data/tutoriels/liste.json').then(function (L) { tuto = L[0]; lien(); }, function () {});
var montre = false;
function montrer() { if (montre) return; montre = true; dessine(); attendApp(); }
/* la langue d'abord, 1,2 s au plus : passe ce delai, l'accueil sort en francais et se reecrit quand elle arrive */
var limite = setTimeout(montrer, 1200);
charge().then(function () { clearTimeout(limite); if (montre) { if (hote) redit(); } else montrer(); });
function attendApp() {
  if (D.readyState === 'loading' || typeof W.selectCat !== 'function' || typeof W.loadSiteMap !== 'function' || typeof W.madeWith !== 'function') { if (!clos) setTimeout(attendApp, 60); return; }
  setTimeout(function () {   /* l'interface (Cockpit ou telephone) se monte juste apres le chargement */
    pret = true; if (!hote) return;
    hote.setAttribute('data-pret', ''); cale(); setTimeout(cale, 400); setTimeout(cale, 1500);
    if (W.ResizeObserver) { var h = D.querySelector('#app>header'), r = new ResizeObserver(cale); if (h) r.observe(h); r.observe(D.getElementById('app')); obs.push(r); }
    if (D.activeElement === D.body) R.querySelector('.boite').focus({ preventScroll: true });
  }, 350);
}
})();
