/* BPO - COCKPIT SUR TELEPHONE (AL, 29/12/2026 : « tu peux la cockpitiser »)
   La même main que sur ordinateur : noir et ivoire (Nuit) ou clair (Studio), un seul orange, l'œil au milieu. Rien n'est déplacé dans
   l'application : bpo-mobile.js garde ses feuilles, ses onglets et ses gestes. Ici, trois choses seulement : l'en-tête (la marque, la
   scène ou l'objet en cours, le menu), l'œil, et les couleurs. La palette, le film, les refus expliqués, les mots et le thème sont ceux
   de bpo-cockpit.js, qui les prête (BPO_COCKPIT.telephone) : un choix changé là-bas change ici.
   Actif quand html.tel est posé (bpo-mobile.js) et que le Cockpit est choisi (Préférences) : classe html.cktel. Sans elle, rien ne change ;
   sur ordinateur, ce fichier ne construit rien.
   Classes : cktel, ct-sc (une scène), ct-sans (mise en page, mur des fabricants : pas d'œil) ; empruntées : ck-studio, ck-pal, ck-filme, dem. */
(function () {
'use strict';
var D = document, R = D.documentElement, C = null, oeil, nom, plus;
if (window.BPO_COCKPIT_TEL || !window.BPO_COCKPIT || !BPO_COCKPIT.telephone) return; window.BPO_COCKPIT_TEL = 1;
var F = 'Jost,Futura,"Century Gothic",system-ui,sans-serif', S = 'system-ui,sans-serif', DEBOUT = '@media(orientation:portrait)', COUCHE = '@media(orientation:landscape)';
var CSS = `
/* en-tête (debout) : la marque, la scène ou l'objet, le menu */
.ct,#ctOeil{display:none}
${DEBOUT}{html.cktel #app>header{display:grid!important;grid-template-columns:auto minmax(0,1fr) 44px;align-items:center;gap:10px;padding-inline:14px 4px!important;background:var(--pn)!important;border-bottom:1px solid var(--ln)!important}
html.cktel .ct{display:flex}}
${COUCHE}{html.cktel.ct-sc:not(.f):not(.marche) #app>header{display:block!important;top:8px;left:calc(var(--rail,60px) + 124px);right:auto;width:auto;max-width:calc(100vw - var(--rail,60px) - 124px - 260px);height:44px!important;padding:0!important;background:none!important;border:0!important}
html.cktel.ct-sc .ct-n{display:flex;align-items:flex-start;padding:0 16px;border-radius:22px;background:color-mix(in srgb,var(--pn) 88%,transparent);border:1px solid var(--ln)}}
html.cktel #app>header>*:not(.ct){display:none!important}
.ct-m{align-items:center;gap:9px;font:400 20px/1 ${F};letter-spacing:.18em;color:var(--tx);direction:ltr}.ct-m img{width:22px;height:22px}
.ct-n{justify-self:end;min-width:44px;max-width:100%;flex-direction:column;align-items:flex-end;justify-content:center;gap:2px;height:44px;padding:0 4px;border:0;background:none;color:var(--tx);font:500 14px/1.2 ${S}}
.ct-n>*{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}.ct-n small{font:400 11px/1.2 ${S};color:var(--dm)}.ct-n [hidden],.ct-n small:empty{display:none}
.ct-p{width:44px;height:44px;align-items:center;justify-content:center;border:0;background:none;color:var(--tx);padding:0}.ct-p svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round}
.ct:focus-visible,#telOng button:focus-visible{outline:2px solid var(--am);outline-offset:-2px}
/* onglets : deux, l'œil, deux ; debout, « Plus » est le menu de l'en-tête */
html.cktel #telOng{background:var(--pn)}html.cktel #telOng button{font-weight:500;gap:5px;position:relative}html.cktel #telOng svg{stroke-width:1.5}
html.cktel #telOng button[aria-selected=true]{color:var(--tx)}html.cktel #telOng button[aria-selected=true]::before{content:"";position:absolute;top:-1px;left:22%;right:22%;height:2px;background:var(--am)}
${DEBOUT}{html.cktel #telOng button[data-o=plus]{display:none}html.cktel:not(.ct-sans):not(.marche) #telOng button[data-o=reg]{margin-inline-start:92px}}
/* l'œil ; à côté de « Demander à BPO » ouvert, il se fait petit pour ne pas couvrir la barre */
html.cktel #ctOeil{display:block;position:fixed;left:50%;bottom:calc(var(--ong) - 54px);width:72px;height:72px;margin:0 0 0 -36px;box-shadow:0 0 0 4px #17181a,0 0 0 5px #3c3f43;z-index:67;transform-origin:50% 100%;-webkit-tap-highlight-color:transparent}
html.cktel.ck-studio #ctOeil{box-shadow:0 0 0 4px #17181a,0 0 0 5px #8d9094}
html.cktel #ctOeil::before{inset:11px}html.cktel #ctOeil::after{left:21px;top:12px;width:28px;height:10px}html.cktel #ctOeil:focus-visible{outline:2px solid var(--am);outline-offset:7px}html.cktel #ctOeil.ck-nu:focus-visible{outline:0}
html.cktel.ck-pal #ctOeil{z-index:10001;pointer-events:none}html.cktel.marche #ctOeil,html.cktel.ct-sans #ctOeil{display:none}
html.cktel.dem #ctOeil{transform:scale(.68)}
#ctTour{position:absolute;inset:-6px;border-radius:50%;pointer-events:none}
${COUCHE}{html.cktel #ctOeil{left:calc(50% + var(--rail,60px)/2);bottom:12px}html.cktel.dem #ctOeil{bottom:66px}html.cktel.f #ctOeil{display:none}
html.cktel #telOng button{font-size:9.5px;letter-spacing:-.03em}html.cktel #telOng button[aria-selected=true]::before{top:18%;bottom:18%;left:0;right:auto;width:2px;height:auto}}
/* la palette : plus serrée que sur ordinateur, la vue s'assombrit derrière elle */
html.cktel.ck-pal #ckPal{background:rgba(5,5,6,.28)}html.cktel #ckPal{font-size:12px}
@media(max-width:350px) and (orientation:portrait){html.cktel #ckPal{font-size:11px}html.cktel #ckPal .ck-ch{gap:3px}html.cktel #ckPal .ck-ch svg{width:21px;height:21px}}
/* la vue : verre sombre, contours fins ; l'œil dépasse de la barre, les cotes montent en haut à droite */
html.cktel #vp .vp-btn,html.cktel #viewOverlay{background:color-mix(in srgb,var(--pn) 88%,transparent)!important;border:1px solid var(--ln)!important;box-shadow:none!important;color:var(--tx)!important}
html.cktel #viewOverlay select{color:var(--tx)!important;font-weight:500!important}html.cktel #dims{color:#fff!important;font:500 12px ${S}!important;font-variant-numeric:tabular-nums;text-shadow:0 0 2px #000,0 1px 4px #000c}
${DEBOUT}{html.cktel #vp#vp #dims{bottom:auto!important;top:60px!important;right:10px!important}html.cktel #sidebar,html.cktel #panel,html.cktel #libPanel,html.cktel #telPlus{padding-bottom:34px!important}}
/* feuilles : un titre, des traits fins, l'orange pour ce qui est actif */
html.cktel #telPoi.ouv{background:var(--pn);border-top:1px solid var(--ln);font:500 18px/1.2 ${F}}html.cktel #telPlus{background:var(--pn)!important}
html.cktel #panel .grp-hd,html.cktel #sidebar .grp-hd{display:flex!important;align-items:center!important;gap:8px;min-height:44px;margin:0!important;padding:4px 2px!important;box-sizing:border-box;background:none!important;border:0!important;border-top:1px solid var(--ln)!important;border-radius:0!important;color:var(--tx)!important;font:500 14px/1.25 ${S}!important;letter-spacing:0!important;text-transform:none!important}
html.cktel .grp-hd .grp-ar{color:var(--dm)!important}html.cktel .grp-hd.open .grp-ar{color:var(--am)!important}html.cktel .slbl{color:var(--dm)}
html.cktel #panel .sec-bd{border:0!important;border-inline-start:1px solid var(--ln)!important;padding:0!important;padding-inline-start:12px!important}
html.cktel #panel input[type=range]{accent-color:var(--tx)}html.cktel #panel .fld input[type=number],html.cktel #panel .fld input[type=text]{font-weight:500!important;color:var(--tx)!important;background:var(--p2)!important;border:1px solid var(--ln)!important;border-radius:7px}
html.cktel #sidebar .cat-list button{border:0!important;border-radius:8px;background:none!important;color:var(--tx)!important;font-weight:500!important}html.cktel #sidebar .cat-list button.on{background:var(--p2)!important;box-shadow:inset 2px 0 0 var(--am)}
html.cktel #sidebar .tabs .tab{background:none!important;border:0!important;border-bottom:2px solid transparent!important;border-radius:0!important;color:var(--dm)!important}html.cktel #sidebar .tabs .tab.on,html.cktel #sidebar .tabs .tab.active{color:var(--tx)!important;border-bottom-color:var(--am)!important}
html.cktel #obj-controls>.slbl,html.cktel #panel .sec-n{display:none!important}
/* curseurs : un trait et un bouton, sur toute la hauteur du doigt (l'application peignait cette hauteur) */
html.cktel :is(#panel,#bpo-amb,#prefsPanel) input[type=range]{background:none!important}
html.cktel :is(#panel,#bpo-amb,#prefsPanel) input[type=range]::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:color-mix(in srgb,var(--tx) 26%,transparent)}
html.cktel :is(#panel,#bpo-amb,#prefsPanel) input[type=range]::-webkit-slider-thumb{width:22px;height:22px;margin-top:-9px;background:var(--tx)}
html.cktel :is(#panel,#bpo-amb,#prefsPanel) input[type=range]::-moz-range-track{height:4px;border-radius:2px;background:color-mix(in srgb,var(--tx) 26%,transparent)}
/* l'heure de la scène, de la même matière que la vue ; elle couvrait « Modèle 3D » en mise en page */
html.cktel #bpo-amb{background:color-mix(in srgb,var(--pn) 88%,transparent)!important;border-color:var(--ln)!important;color:var(--tx)!important}html.cktel #bpo-amb:has(#amb-h[aria-expanded=true]){background:var(--pn)!important}
html.cktel #bpo-amb select,html.cktel #bpo-amb button:not(#amb-h){background:var(--p2)!important;border-color:var(--ln)!important;color:var(--tx)!important}html.cktel #bpo-amb #amb-h{font-weight:600!important}
html.cktel #vp.mep-on>#bpo-amb{display:none!important}html.cktel #ps-toolbar{background:var(--pn);border-bottom-color:var(--ln)}
/* scènes enregistrées et éléments : des lignes et des boutons à la taille du doigt ; l'aide des touches n'a pas de clavier ici */
html.cktel #panel .lib-dossier{background:var(--p2);color:var(--tx);border:1px solid var(--ln);border-radius:6px;min-height:40px}
html.cktel #scnSaved>div button,html.cktel #scnList .scn-cat-l button[title]{min-width:30px;min-height:36px;padding:0 2px!important;font-size:14px!important;border-radius:6px}
html.cktel #scnSaved>div>span:not(:only-child){padding:9px 0;font-size:12.5px!important;overflow-wrap:anywhere}html.cktel #scnSaved .scn-ouverte{padding-inline-start:8px!important}
html.cktel #panel .grp-bd>span:first-child:has(+#scnSelBar){display:none}html.cktel #panel .grp-bd>span:first-child:has(+#scnLights){font-size:11px}
/* arabe : « 20 h 12 » et les cotes gardent leur ordre, le titre de la feuille sa marge */
html.cktel :is(#dims,#amb-h){direction:ltr;unicode-bidi:isolate}html.cktel[dir=rtl] #telPoi.ouv{padding:6px max(16px,var(--sd,0px)) 0 4px}
/* petits téléphones : l'heure et le choix de vue se touchaient */
@media(max-width:380px){html.cktel #viewOverlay select{width:122px;padding-inline:12px 0!important}}
@media(max-width:350px){html.cktel #telOng button{flex:0 0 calc((100vw - 84px)/4);min-width:0;padding-inline:0;font-size:9.5px;letter-spacing:-.02em}html.cktel:not(.ct-sans):not(.marche) #telOng button[data-o=reg]{flex:0 0 auto;min-width:54px;margin-inline-start:84px;padding-inline:2px}html.cktel #telOng button[data-o=lib]{flex:1 1 0}html.cktel #telOng:lang(uk) button{font-size:8.8px}html.cktel #bpo-amb:has(#amb-h[aria-expanded=false]){padding-inline:9px!important}html.cktel #viewOverlay select{width:104px;padding:0 0 0 8px!important;font-size:14.5px!important}}
/* puces, bascules et réglages à la taille du doigt ; texte sombre sur l'orange, blanc il ne se lisait pas */
html.cktel #panel :is(button,select),html.cktel #libPanel button,html.cktel #libPanel .lib-dossier,html.cktel #panel input[type=number],html.cktel #prefsPanel select{min-height:34px}
html.cktel #libPanel button{min-width:36px!important}html.cktel .finish-elems button.off{opacity:.78}html.cktel.ck-studio .finish-elems button.off{opacity:.92}html.cktel #prefsPanel input[type=range]{height:32px}
html.cktel:not(.ck-studio) #panel button[style*="var(--am)"][style*="rgb(255, 255, 255)"]{color:#141821!important}
/* avertissements du chiffrage et du carbone : leurs teintes pâles sont faites pour un fond sombre */
html.cktel.ck-studio #panel .exp-note:is([style*="255, 196, 138"],[style*="#ffc48a"]),html.cktel.ck-studio #panel .exp-note [style*="#ffb04d"]{color:#7a4300!important}
html.cktel.ck-studio #panel .slbl span[style*="255, 138, 61"]{color:#8f3c05!important;opacity:1!important}html.cktel.ck-studio #panel .slbl span[style*="95, 191, 122"]{color:#1c5c33!important;opacity:1!important}
html.cktel.ck-studio #panel .exp-note:is([style*="169, 220, 184"],[style*="#a9dcb8"]),html.cktel.ck-studio #panel .exp-note [style*="#7fd39a"]{color:#1c5c33!important}
html.cktel #panel .exp-note>span[style*="opacity"]{opacity:1!important}
/* Préférences : son fond et ses boutons étaient toujours sombres, illisibles en Studio */
html.cktel #prefsPanel{background:var(--pn)!important;color:var(--tx)!important;border-color:var(--ln)!important}html.cktel #prefsPanel button{min-height:32px}
html.cktel #prefsPanel :is(select,button:not([style*="rgb(255, 138, 61)"])){background:var(--p2)!important;color:var(--tx)!important;border-color:var(--ln)!important}
html.cktel .save-add,html.cktel #paramTopBar>button:first-child,html.cktel #ps-toolbar button:not(#psModel):not(.on){color:var(--ckSur)!important}
/* « Rendu photo » et « Demander à BPO » sont dans la palette */
html.cktel #telPlus button.fort,html.cktel #telPlus button.fort+button{display:none}`;
function $(i) { return D.getElementById(i); }
function mobile(f) { try { return BPO_mobile[f].apply(null, [].slice.call(arguments, 1)); } catch (e) {} }
function bouton(c, h, f) { var b = D.createElement('button'); b.type = 'button'; b.className = c; b.innerHTML = h; b.onclick = f; return b; }
function scene() { if (!(R.classList.contains('f') && $('panel').classList.contains('ouv'))) mobile('ouvre', 'scene'); }
/* le nom, en haut : la scène ouverte se retrouve dans la liste des scènes, l'objet dans le catalogue */
function ouvreNom() {
  if (MODE !== 'scene' || MEP_MODE) return mobile('ouvre', MEP_MODE ? 'mep' : 'cat');
  scene();
  setTimeout(C.scenes, 60);
}
function construit() {
  var st = D.createElement('style'), h = D.querySelector('#app>header'), m = D.createElement('div'); st.id = 'ctStyle';
  m.className = 'ct ct-m'; m.innerHTML = '<img src="favicon.svg" alt=""><span>BPO</span>';
  nom = bouton('ct ct-n', '<small></small><b data-nom=""></b><b></b>', ouvreNom);
  plus = bouton('ct ct-p', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>', function () { mobile('ouvre', 'plus'); });
  h.appendChild(m); h.appendChild(nom); h.appendChild(plus);
  oeil = bouton('', '<i id="ctTour"></i>', null); oeil.id = 'ctOeil'; D.body.appendChild(oeil);
  C = BPO_COCKPIT.telephone({ oeil: oeil, maj: maj, regle: regle, scene: scene, ferme: function () { if (R.classList.contains('f')) mobile('ferme'); } });
  st.textContent = C.css + CSS; D.head.appendChild(st); C.nomme(plus, 'Menu');
  /* le système de l'application écarte de l'œil les crédits, la signature et les cotes */
  ['BPO_CREDITS_OBST', 'BPO_BAS_OBST', 'BPO_DIMS_OBST'].forEach(function (n) { try { if (window[n].indexOf('ctTour') < 0) window[n].push('ctTour'); } catch (e) {} });
  new MutationObserver(C.lis).observe($('vp'), { attributes: true, attributeFilter: ['class'] });   /* mise en page, posée et retirée */
  /* « Thème clair ou sombre » du menu : Nuit ou Studio, comme sur ordinateur */
  window.addEventListener('click', function (e) { if (C.on() && e.target && e.target.id === 'themeBtn') { e.stopImmediatePropagation(); C.change(); } }, true);
  /* Échap (clavier relié au téléphone) : la barre de demande, puis la feuille ; la palette a déjà le sien */
  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || e.defaultPrevented || !C.on() || R.classList.contains('marche')) return;
    if (R.classList.contains('dem')) C.demande(false); else if (R.classList.contains('f')) mobile('ferme'); else return;
    e.preventDefault(); oeil.focus({ preventScroll: true });
  });
}
function classe(c, on) { if (R.classList.contains(c) !== !!on) R.classList.toggle(c, !!on); }
function maj(sans) { classe('ct-sans', sans); classe('ct-sc', MODE === 'scene' && !sans); C.nom(nom); }
function regle() {
  var on; if (!C) { if (!R.classList.contains('tel') || !$('app')) return; construit(); }
  on = C.on(); if (on === R.classList.contains('cktel')) return;
  R.classList.toggle('cktel', on);
  if (on) { C.theme(); C.lis(); } else { R.classList.remove('ct-sans', 'ct-sc'); C.rend(); }
  try { dispatchEvent(new Event('resize')); } catch (e) {}
}
new MutationObserver(regle).observe(R, { attributes: true, attributeFilter: ['class'] });
regle();
})();
