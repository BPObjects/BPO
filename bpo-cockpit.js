/* ============================================================================
   bpo-cockpit.js : le Cockpit, disposition par défaut de BPO (étape 6, 27/12/2026)
   ----------------------------------------------------------------------------
   Actif quand <html> porte la classe `cockpit` : d'office, sauf si l'on a choisi l'interface classique (menu, « Interface classique » ;
   retour par Préférences, « Cockpit »). Sans la classe, ce module n'ajoute rien à la page. Sur téléphone (html.tel), bpo-cockpit-tel.js
   le remplace et lui emprunte l'œil, la palette et les mots. Rien sous 900 px de large, ni dans l'ancien moteur (BPO_OLD_ENGINE).
   Il HABILLE l'existant : aucun élément de l'application n'est déplacé ni renommé. Les boutons de la barre du haut cliquent les
   boutons d'origine (masqués par le style) et lisent leur état ; le menu EST #langbar, montré autrement.
   GAUCHE (étape 2) : un rail de cinq entrées ouvre un volet unique, qui est #sidebar (catalogue) ou #libPanel (bibliothèque).
   Parcourir ne change pas l'objet : buildCatList est rappelé avec la branche du volet, et BRANCH ne bascule qu'au vrai choix.
   Le volet se referme après le choix, sauf punaise.
   DROITE (étape 3) : une section ouverte à la fois, à chaque niveau ; une section fermée montre ses valeurs principales.
   Aucun réglage n'est déplacé ni recréé : les en-têtes de l'application sont cliqués à notre place, et les étiquettes des
   panneaux à plat (clôture, mur, dalle, chiffrage...) sont marquées avec ce qui les suit. Le résumé ne fait que lire.
   BAS (étape 4) : le tableau de bord, une rangée sous la vue. Ses valeurs sont LUES sur le modèle construit (DIMS, planchers,
   métrés), jamais recalculées à partir des réglages ; un instrument ouvre sa section à droite. L'œil ouvre une
   palette de fonctions (AL, 28/12/2026), dont la barre « Demandez à BPO » de l'application ; « Rendu photo » clique le bouton d'origine. En scène, la rangée dit « Scène en cours » : le nom lu dans SCN_NOM, un clic
   ouvre « Scènes enregistrées » où elle est surlignée (AL, 29/12/2026). Les exports sont au pied de la colonne de droite, sur la même rangée, toujours
   visibles (AL, 28/12/2026) ; réglages repliés, un bouton « Export » les montre. Ils cliquent aussi les boutons d'origine, alors masqués.
   LANGUES (étape 5) : les textes sont écrits en français et traduits par l'application (translateDOM). Un mot qu'elle emploie déjà
   dans un autre sens passe par mot() : la langue donne le sens du Cockpit sous « mot [cockpit] ».
   Choix gardé à part, clé BPO_UI {on, theme, pin}, écrite seulement quand on choisit : PREFS (thème, couleurs) n'est jamais modifié.
   Bancs : pour l'interface classique, poser BPO_UI = {"on":0} avant le chargement.
   Un seul nom global : BPO_COCKPIT.
   ============================================================================ */
(function(){
  'use strict';
  var R=document.documentElement, D=document, ST={on:1, theme:'nuit', pin:0}, pret=false, bar=null, libPliee=false, V='';   /* V : volet ouvert, '' ou une entrée de FAM */
  var FAM=[['batiment','Bâtiment','<path d="M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3"/>'],['construction','Construction','<path d="M3 6h18v12H3zM3 10h18M3 14h18M9 6v4M15 10v4M9 14v4"/>'],['site','Site','<path d="M2.5 18.5 9 8l4 6.5 2.5-4 6 8zM17.5 4.2a1.9 1.9 0 1 0 .01 0"/>'],['mobilier','Mobilier','<path d="M7 3v10h10M7 13v8M17 13v8M7 8h8v5"/>'],['divers','Divers','<path d="M4 20 10 4h2l6 16M6.6 13h8.8M12 4h3l6 16h-3"/>'],['marques','Marques','<path d="M12 3 21 12l-9 9-9-9zM12 8v8M8 12h8"/>'],['biblio','Ma bibliothèque','<path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l4-1 1 15-4 1z"/>']];
  try{ var s0=JSON.parse(localStorage.getItem('BPO_UI')||'null'); if(s0){ ST.on=s0.on?1:0; ST.theme=(s0.theme==='studio')?'studio':'nuit'; ST.pin=s0.pin?1:0; }
    else if(/^(light|kraft|metal|boisclair)$/.test((JSON.parse(localStorage.getItem('BPO_PREFS_v1')||'{}')||{}).theme)) ST.theme='studio';   /* thème clair choisi dans le classique : on n'impose pas la nuit */
  }catch(e){}
  function garde(){ try{ localStorage.setItem('BPO_UI', JSON.stringify(ST)); }catch(e){} }
  function el(id){ return D.getElementById(id); }
  /* bpo-mobile.js, chargé en différé, pose html.tel après nous : mêmes conditions ici, ou un téléphone couché verrait passer le Cockpit */
  var TEL=['(max-width:1023px) and (orientation:portrait)','(pointer:coarse) and (orientation:landscape) and (max-height:500px)'].map(function(q){ return window.matchMedia(q); });
  function possible(){ return !window.BPO_OLD_ENGINE && !R.classList.contains('tel') && !TEL.some(function(m){ return m.matches; }) && window.innerWidth>=900 && !!el('app'); }
  function actif(){ return R.classList.contains('cockpit'); }

  function masque(d){ return "url('data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>')+"')"; }
  var CSS=[
  /* couleurs, posées sur les variables de l'application */
  'html.cockpit,html.cockpit body{--bg:#050506!important;--pn:#101114!important;--p2:#1b1d20!important;--ln:rgba(255,255,255,.14)!important;--tx:#f4f4f1!important;--dm:#a6a8ab!important;--am:#ff8a3d!important;--cy:#f4f4f1!important;--ckSur:#1c0d02}',
  'html.cockpit.ck-studio,html.cockpit.ck-studio body{--bg:#e9e9e5!important;--pn:#fbfbf9!important;--p2:#efefeb!important;--ln:rgba(10,12,16,.17)!important;--tx:#111214!important;--dm:#55585d!important;--am:#a84808!important;--cy:#111214!important;--ckSur:#fff}',
  'html.cockpit body{background-image:none!important;background-color:var(--bg)!important}',
  /* grille */
  'html.cockpit #app{grid-template-rows:52px minmax(0,1fr) auto!important}',
  'html.cockpit #panel,html.cockpit #sidebar,html.cockpit #libPanel:not(.float){grid-row:2/4!important}',
  'html.cockpit #app:not(.panelhid){--panelw:320px}',
  'html.cockpit #app{--ckv:0px;grid-template-columns:104px var(--ckv) minmax(0,1fr) var(--savew,0px) var(--panelw,320px)!important}',
  'html.cockpit.ck-volet #app{--ckv:296px}',
  /* sous 1240 px, un seul volet à la fois */
  'html.cockpit.ck-solo #app{--panelw:0px!important}',
  'html.cockpit.ck-solo #panel,html.cockpit.ck-solo #panelHandle,html.cockpit.ck-solo #ckPin{display:none!important}',
  /* rail et volet */
  '#ckRail,#ckTitre{display:none}',
  'html.cockpit #ckRail{display:flex;grid-column:1;grid-row:2/4;flex-direction:column;justify-content:flex-start;gap:4px;padding:54px 6px 6px;background:var(--pn);border-inline-end:1px solid var(--ln);overflow-y:auto;min-height:0}',
  '#ckRail button{position:relative;flex:0 1 68px;min-height:52px;border:0;border-radius:7px;background:none;color:var(--dm);font:500 12px/1.2 system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;cursor:pointer;padding:2px;text-align:center}',
  '#ckRail svg,#ckTitre svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round;flex:none}',
  '#ckRail button:hover,#ckRail button[aria-expanded="true"]{color:var(--tx);background:var(--p2)}',
  '#ckRail button[aria-expanded="true"]::before{content:"";position:absolute;inset-inline-start:0;top:16px;bottom:16px;width:2px;background:var(--am)}',
  'html.cockpit #sidebar{grid-column:2;transform:none!important}',
  'html.cockpit:not(.ck-volet) #sidebar,html.cockpit[data-ckv="biblio"] #sidebar,html.cockpit #sidebar>.tabs,html.cockpit #sidebar>.slbl,html.cockpit #sbgrip,html.cockpit #sbHandle,html.cockpit #libGrip{display:none!important}',
  'html.cockpit #ckTitre{display:flex;align-items:center;gap:2px;margin:0 0 10px}',
  '#ckTitre h2{flex:1;margin:0;font:500 17px/1.2 Jost,Futura,"Century Gothic",system-ui,sans-serif;color:var(--tx)}',
  '#ckTitre button{width:32px;height:32px;border:0;border-radius:6px;background:none;color:var(--dm);display:grid;place-items:center;cursor:pointer;padding:0}',
  '#ckTitre svg{width:18px;height:18px}',
  '#ckTitre button:hover{color:var(--tx);background:var(--p2)}',
  '#ckTitre button[aria-pressed="true"]{color:var(--am);background:var(--p2)}',
  'html.cockpit #cat-search{height:36px;font-size:13px}',
  'html.cockpit #cat-list button{font-size:13px;min-height:34px}',
  'html.cockpit #cat-list button button{min-height:0}',
  'html.cockpit #cat-list button.on{color:var(--tx);background:var(--p2);border-color:var(--am)}',
  'html.cockpit #cat-list>.grp-hd,html.cockpit #cat-list>.grp-bd{display:none!important}',
  'html.cockpit[data-ckv="batiment"] #cat-list>[data-grp="batiment"]+.grp-bd,html.cockpit[data-ckv="construction"] #cat-list>[data-grp="construction"]+.grp-bd,html.cockpit[data-ckv="site"] #cat-list>[data-grp="site"]+.grp-bd,html.cockpit[data-ckv="mobilier"] #cat-list>[data-grp="mobilier"]+.grp-bd,html.cockpit[data-ckv="divers"] #cat-list>[data-grp="divers"]+.grp-bd{display:flex!important;flex-direction:column;gap:3px}',
  /* réglages */
  '#ckPT{display:none}',
  'html.cockpit #ckPT{display:flex;align-items:center;gap:8px;position:sticky;top:calc(-1*var(--tbT,0px));z-index:6;background:var(--pn);margin:0 0 6px;padding:6px 0;min-height:32px}',
  '#ckPT h2{flex:1;min-width:0;margin:0;font:500 17px/1.2 Jost,Futura,"Century Gothic",system-ui,sans-serif;color:var(--tx)}',
  '#ckPT button{width:32px;height:32px;border:0;border-radius:6px;background:none;color:var(--dm);display:grid;place-items:center;cursor:pointer;padding:0}',
  '#ckPT button:hover{color:var(--tx);background:var(--p2)}',
  '#ckPT svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}',
  'html.cockpit #obj-controls>.slbl,html.cockpit:not(.ck-plie) #panelHandle,html.cockpit #panel .sec-n,html.cockpit .ck-pli{display:none!important}',
  'html.cockpit #panel .ck-hd{display:flex!important;align-items:center!important;gap:8px;min-height:40px;margin:0!important;padding:4px 2px;box-sizing:border-box;background:none;border:0;border-top:1px solid var(--ln);border-radius:0;color:var(--tx);font:500 13px/1.25 system-ui,sans-serif!important;letter-spacing:0;text-transform:none;cursor:pointer;user-select:none}',
  'html.cockpit #panel .ck-hd:hover{background:var(--p2);color:var(--tx)}',
  'html.cockpit #panel .ck-hd:focus-visible{outline:2px solid var(--am);outline-offset:-2px}',
  'html.cockpit #panel .ck-hd .grp-ar{color:var(--dm)}',
  'html.cockpit #panel .ck-hd.open .grp-ar{color:var(--am)}',
  'html.cockpit #panel .ck-plat::before{content:"\\25B8";font-size:14px;line-height:1;width:13px;color:var(--dm)}',
  'html.cockpit #panel .ck-plat[aria-expanded="true"]::before{transform:rotate(90deg);color:var(--am)}',
  'html.cockpit #panel .ck-hd[data-ckr]:not([aria-expanded="true"])::after{content:attr(data-ckr);margin-inline-start:auto;flex:0 1 auto;min-width:0;max-width:58%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dm);font:400 12px/1.25 system-ui,sans-serif;font-variant-numeric:tabular-nums;text-align:end}',
  'html.cockpit #panel .sec-bd{margin:0 0 6px;padding:0;padding-inline-start:12px;border:0;border-inline-start:1px solid var(--ln)}',
  /* la barre « Demandez à BPO » se centre sur la vue, pas sur la fenêtre */
  'html.cockpit #bpoPromptBar{left:var(--ckx,50%)!important;bottom:116px!important;width:min(640px,var(--ckw,86vw))!important;box-sizing:border-box;border-radius:10px!important;padding:8px 10px 8px 14px!important}',
  'html.cockpit:not(.ck-oeil) #bpoPromptBar{display:none!important}',
  'html.cockpit #bpoPromptBar input{height:36px;min-width:0;font-size:14px!important}',
  'html.cockpit #bpoPromptBar input::placeholder{color:var(--dm);opacity:1}',
  'html.cockpit #bpoPromptBar button{position:relative;width:34px;height:34px;flex:none;font-size:0!important;border-radius:7px!important;opacity:1!important;filter:none!important}',
  'html.cockpit #bpoPromptBar button:hover{background:var(--p2)!important}',
  'html.cockpit #bpoPromptBar button::before{content:"";position:absolute;inset:8px;background:var(--dm);-webkit-mask:var(--cki) center/contain no-repeat;mask:var(--cki) center/contain no-repeat}',
  'html.cockpit #bpoPromptBar button:hover::before{background:var(--tx)}',
  'html.cockpit #bpoPromptBar .ck-mic{--cki:'+masque('<path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3"/>')+'}',
  'html.cockpit #bpoPromptBar .ck-cle{--cki:'+masque('<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3"/>')+'}',
  'html.cockpit #ckDit{left:var(--ckx,50%)!important;bottom:182px!important;max-width:min(560px,var(--ckw,80vw))!important;box-sizing:border-box;font:500 13px/1.4 system-ui,sans-serif!important;color:var(--tx)!important;background:var(--pn)!important;border:1px solid var(--ln);border-radius:8px!important;padding:8px 14px!important}',
  'html.cockpit:not(.ck-oeil) #ckDit{bottom:116px!important}',
  'html.ck-mur #ckDit{display:none!important}',
  /* tableau de bord */
  '#ckBord{display:none}',
  'html.cockpit #ckBord{display:grid;grid-column:3;grid-row:3;grid-template-columns:1fr auto 1fr;align-items:center;height:84px;padding:0 12px;box-sizing:border-box;min-width:0;background:var(--pn);border-top:1px solid var(--ln);position:relative;z-index:60}',
  'html.ck-seule #ckBord,html.ck-mep #ckBord,html.ck-mur #ckBord{display:none!important}',
  /* exports : cinquième colonne, rangée du tableau de bord ; dans la vue, au-dessus du bouton, quand les réglages sont repliés */
  '#ckExp,#ckBord #ckExpB{display:none}',
  'html.cockpit:not(.ck-seule):not(.ck-mep):not(.ck-mur) .ck-ex{display:none!important}',
  'html.cockpit:not(.ck-seule):not(.ck-mep):not(.ck-mur) #panel{grid-row:2/3!important}',
  'html.cockpit:not(.ck-seule):not(.ck-mep):not(.ck-mur) #ckExp{display:flex;grid-column:5;grid-row:3;align-items:center;gap:5px;height:84px;padding:0 14px;box-sizing:border-box;min-width:0;background:var(--pn);border-top:1px solid var(--ln);border-inline-start:1px solid var(--ln);z-index:60}',
  '#ckExp button{flex:1 1 0;min-width:0;height:44px;padding:0 2px;border:1px solid var(--ln);border-radius:8px;background:var(--p2);color:var(--tx);font:500 12px/1.2 system-ui,sans-serif;cursor:pointer;direction:ltr}',
  '#ckExp button:hover{border-color:var(--am)}',
  '#ckExp button:focus-visible{outline:2px solid var(--am);outline-offset:2px}',
  'html.cockpit:not(.ck-seule):not(.ck-mep):not(.ck-mur).ck-plie #ckExp,html.cockpit:not(.ck-seule):not(.ck-mep):not(.ck-mur).ck-solo #ckExp{display:none}',
  'html.cockpit:not(.ck-seule):not(.ck-mep):not(.ck-mur).ck-plie #ckExp.ck-la,html.cockpit:not(.ck-seule):not(.ck-mep):not(.ck-mur).ck-solo #ckExp.ck-la{display:flex;grid-column:3;grid-row:2;align-self:end;justify-self:end;width:320px;max-width:calc(100% - 24px);height:auto;padding:10px;margin:0 12px 12px;border:1px solid var(--ln);border-radius:10px}',
  'html.cockpit:not(.ck-seule):not(.ck-mep):not(.ck-mur).ck-plie #ckBord #ckExpB,html.cockpit:not(.ck-seule):not(.ck-mep):not(.ck-mur).ck-solo #ckBord #ckExpB{display:block;margin-inline-start:auto;padding:0 12px;border:1px solid var(--ln)}',
  '#ckBord #ckExpB:hover,#ckBord #ckExpB[aria-expanded="true"]{background:var(--p2)}',
  '#ckBord.ck-b2 #ckExpB span{display:none}',
  '#ckBord #ckNom{flex:0 1 auto;min-width:0;max-width:300px;height:60px;margin-inline-start:auto;padding:0 12px;border-radius:7px;text-align:end}',
  '#ckBord #ckNom[hidden]{display:none}',
  '#ckBord #ckNom:hover{background:var(--p2)}',
  '#ckNom span,#ckNom b{display:block;overflow:hidden;text-overflow:ellipsis}',
  '#ckNom span{font-size:12px;color:var(--dm)}',
  '#ckNom b{margin-top:3px;font:600 15px/1.4 system-ui,sans-serif;unicode-bidi:plaintext;text-align:inherit}',
  '#ckNom b[hidden]{display:none}',
  '#ckBord #ckNom:not([hidden])+#ckExpB{margin-inline-start:4px}',
  /* les crédits des données (mention due) tiennent à droite de l'œil, qui déborde sur le bas de la vue ; l'application replie la ligne */
  'html.cockpit:not(.ck-seule):not(.ck-mur) #bpoCredits{max-width:calc(50% - 62px)}',
  /* boutons du panneau laissés au gris du navigateur : :where() pèse zéro, toute règle de l'application l'emporte */
  ':where(html.cockpit #panel button:not([class]):not([style*="background"])){background:var(--p2);color:var(--tx);border:1px solid var(--ln);border-radius:6px;cursor:pointer}',
  ':where(html.cockpit #panel button:not([class]):not([style*="background"]):not(:disabled):hover){border-color:var(--dm)}',
  '#ckBord .ck-a{display:flex;align-items:center;gap:4px;min-width:0}',
  '#ckBord .ck-a:first-child{justify-content:flex-end}',
  '#ckBord button{font:500 13px/1.2 system-ui,sans-serif;border:0;background:none;color:var(--tx);cursor:pointer;white-space:nowrap}',
  '#ckBord button:focus-visible{outline:2px solid var(--am);outline-offset:2px}',
  '#ckBord .ck-i{height:60px;min-width:104px;padding:0 12px;border-radius:7px;text-align:center}',
  '#ckBord.ck-b0 .ck-i{padding:0 8px;min-width:96px}',
  '#ckBord.ck-b0 .ck-act{padding:0 12px}',
  '#ckBord .ck-i:hover:not(:disabled){background:var(--p2)}',
  '#ckBord .ck-i:disabled{cursor:default;color:var(--tx);opacity:1}',
  '#ckBord .ck-i span{display:block;font-size:12px;color:var(--dm)}',
  '#ckBord .ck-i b{display:block;margin-top:3px;font:500 18px/1.3 Jost,Futura,"Century Gothic",system-ui,sans-serif;font-variant-numeric:tabular-nums;direction:ltr;unicode-bidi:isolate}',
  '#ckBord .ck-i[hidden],#ckBord.ck-b1 .ck-moins,#ckBord.ck-b2 .ck-i{display:none}',
  '#ckBord .ck-act{height:44px;padding:0 16px;border-radius:8px;font-weight:600}',
  '#ckOeil{position:relative;width:88px;height:88px;margin:-22px 22px 0;padding:0;border-radius:50%;background:#050506!important;border:1px solid #55585c!important;box-shadow:0 0 0 5px #17181a,0 0 0 6px #3c3f43}',
  '#ckOeil::before{content:"";position:absolute;inset:14px;border-radius:50%;background:radial-gradient(circle,#fff3df 0 5%,#ffb066 9%,#e5701c 24%,#7a3204 48%,#1d0c02 72%,#050506 100%)}',
  '#ckOeil:hover::before,#ckOeil[aria-expanded="true"]::before{filter:brightness(1.4)}',
  '#ckBord #ckOeil:focus-visible{outline-offset:8px}',
  'html.cockpit #bpo-pt-btn,html.cockpit #bpo-pt-beta,html.cockpit:not(.ck-court) #vp>.dims{display:none!important}',
  /* la palette de l'œil : un éventail un peu transparent autour de l'œil, par-dessus toute la page (un clic à côté la ferme) */
  '#ckPal{position:fixed;inset:0;z-index:10000;visibility:hidden;pointer-events:none;touch-action:none;user-select:none;-webkit-user-select:none;font:500 13px/1.22 system-ui,sans-serif;color:var(--tx)}',
  'html.ck-pal #ckPal{visibility:visible;pointer-events:auto}',
  '#ckPal.ck-sur{cursor:pointer}',
  '#ckPal>svg{position:absolute;left:0;top:0;width:100%;height:100%;fill:none}',
  '#ckPal .ck-q{fill:var(--pn);fill-opacity:.84;stroke:color-mix(in srgb,var(--tx) 42%,transparent);stroke-width:1;opacity:0;transform:rotate(var(--de)) scale(.72)}',
  'html.ck-pal #ckPal .ck-q{opacity:1;transform:none;transition:transform .22s cubic-bezier(.2,.85,.25,1),opacity .1s}',
  '#ckPal .ck-q.ck-v{fill:var(--am);fill-opacity:1;stroke:var(--am)}',
  '#ckPal .ck-q.ck-v.ck-non{fill:var(--p2);stroke:var(--tx)}',
  '#ckFl{stroke:var(--am);stroke-width:4;stroke-linecap:round;opacity:0}',
  'html.ck-pal #ckFl.ck-v{opacity:1;transition:transform .12s ease-out}',
  '#ckPal .ck-ch{position:absolute;box-sizing:border-box;transform:translate(-50%,-50%);display:grid;grid-template-columns:100%;justify-items:center;gap:6px;margin:0;padding:0;border:0;background:none;font:inherit;text-align:center;text-wrap:balance;color:var(--tx);pointer-events:none;outline:0;opacity:0}',
  'html.ck-pal #ckPal .ck-ch{opacity:1;transition:opacity .12s .07s}',
  '#ckPal .ck-ch[hidden]{display:none}',
  '#ckPal .ck-ch svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}',
  '#ckPal .ck-ch span{max-width:100%;word-break:auto-phrase}',   /* japonais : couper entre deux groupes de mots */
  '#ckPal .ck-ch.ck-v{color:var(--ckSur)}',
  '#ckPal .ck-ch.ck-non,#ckPal .ck-ch.ck-non.ck-v{color:var(--dm)}',
  '#ckPal .ck-ch.ck-non svg{opacity:.6}',
  '#ckLeg{position:absolute;transform:translate(-50%,-100%);width:max-content;box-sizing:border-box;padding:8px 16px 9px;border-radius:10px;background:color-mix(in srgb,var(--pn) 90%,transparent);border:1px solid var(--ln);text-align:center;font-weight:400;line-height:1.4;color:var(--dm);pointer-events:none;opacity:0}',
  'html.ck-pal #ckLeg{opacity:1}',
  '#ckLeg b{display:block;font:500 17px/1.3 Jost,Futura,"Century Gothic",system-ui,sans-serif;color:var(--tx)}',
  /* au choix : le quartier choisi reste un instant, les autres s'effacent */
  '#ckPal.ck-part{visibility:visible}',
  '#ckPal.ck-part .ck-q,#ckPal.ck-part .ck-ch{opacity:0;transition:opacity .08s}',
  '#ckPal.ck-part .ck-q{transform:none}',
  '#ckPal.ck-part .ck-v{transition:opacity .16s .13s}',
  /* les boutons et mentions que l'éventail couvre ne transparaissent pas sous ses libellés ; le modèle, si */
  'html.ck-pal #ckBord .ck-a,html.ck-pal .ck-sous,html.ck-pal #vp#vp .ck-sous{opacity:0!important}',
  'html.ck-pal #ckDit{visibility:hidden!important}',
  /* l'œil regarde le choix visé ; il est rouge pendant qu'un mouvement de caméra s'enregistre */
  '#ckBord #ckOeil.ck-nu:focus-visible{outline:0}',   /* l'anneau de clavier n'apparaît pas après un appui */
  '#ckOeil{touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}',
  '#ckOeil::before{transform:translate(var(--ckpx,0px),var(--ckpy,0px)) scale(var(--ckpg,1));transition:transform .14s ease-out,filter .2s}',
  'html.ck-pal #ckOeil{--ckpg:1.14}',
  'html.ck-filme #ckOeil::before{background:radial-gradient(circle,#ffe7d6 0 4%,#ff7350 8%,#d81a10 24%,#6d0604 50%,#1b0202 73%,#050506 100%);animation:ckSouffle 1.8s ease-in-out infinite}',
  '@keyframes ckSouffle{50%{filter:brightness(1.55)}}',
  '@media(prefers-reduced-motion:reduce){#ckPal *,#ckOeil::before{transition:none!important;animation:none!important}}',
  'html.ck-fige #app,html.ck-fige #panel,html.ck-fige #sidebar,html.ck-fige #libPanel{transition:none!important}',
  /* l'orange pour l'actif, pas pour les titres */
  'html.cockpit .slbl,html.cockpit .catgrp-hd,html.cockpit .grp-hd:not(.sec-hd){color:var(--dm)}',
  'html.cockpit .grp-hd.open:not(.sec-hd){color:var(--tx)}',
  'html.cockpit .catgrp-hd:hover{color:var(--tx)}',
  'html.cockpit .save-add,html.cockpit #ps-toolbar button:not(#psModel):not(.on){color:var(--ckSur)}',
  'html.cockpit #paramTopBar>button:first-child{color:var(--ckSur)!important}',
  'html.cockpit #vp .dims,html.cockpit #vp .sig,html.cockpit #bpo-pt-beta{color:var(--tx)!important;background:color-mix(in srgb,var(--pn) 82%,transparent);opacity:1!important;padding:2px 6px;border-radius:4px}',
  'html.cockpit #vp .dims{font:500 12px/1.3 system-ui,sans-serif;font-variant-numeric:tabular-nums}',
  /* commandes d'origine reprises par la barre du haut */
  'html.cockpit header>.brand,html.cockpit #panel-tabs,html.cockpit #undoBtn,html.cockpit #redoBtn,html.cockpit #resetBtn,html.cockpit #layoutBtn,html.cockpit #themeBtn,html.cockpit #render-banner,html.cockpit #webgl-bar,html.cockpit #libHandle{display:none!important}',
  'html.cockpit #vp #viewOverlay,html.cockpit:not(.tel) #vp.vp-etroit #viewOverlay{left:9px!important;top:8px!important;max-width:calc(100% - 150px)}',
  'html.cockpit:not(.ck-quad) #viewOverlay>span:first-child,html.cockpit:not(.ck-quad) #viewOverlay>span:first-child+select{display:none}',
  'html.cockpit #viewOverlay.ck-vide{visibility:hidden}',
  /* barre du haut */
  '#ckBar{display:none}',
  'html.cockpit header{padding:0 14px;z-index:70}',
  'html.cockpit #ckBar{display:grid;grid-template-columns:minmax(max-content,1fr) auto minmax(max-content,1fr);align-items:center;gap:12px;flex:1;min-width:0}',
  '#ckBar .ck-g,#ckBar .ck-c,#ckBar .ck-d,#ckBar .ck-v{display:flex;align-items:center;gap:4px;min-width:0}',
  '#ckBar .ck-d{justify-content:flex-end}',
  /* la marque tient la largeur du rail (14 + 90 = 104 px), les trois onglets sont centrés sur la colonne d'objets (296 px), ouverte ou non */
  '#ckBar .ck-g{gap:0;min-width:max-content}',
  '#ckBar .ck-o{display:flex;align-items:center;justify-content:center;gap:4px}',
  '#ckBar .ck-m{font:500 21px/1 Jost,Futura,"Century Gothic",system-ui,sans-serif;letter-spacing:.2em;display:flex;align-items:center;gap:8px;flex:none;width:90px;box-sizing:border-box;color:var(--tx)}',
  '#ckBar .ck-m img{width:24px;height:24px;display:block;flex:none}',
  '#ckBar button,#ckBar select{font:500 13px/1 system-ui,sans-serif;height:34px;min-width:34px;padding:0 10px;border:1px solid transparent;border-radius:7px;background:none;color:var(--dm);cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;gap:7px}',
  '#ckBar select{background:var(--p2);color:var(--tx);border-color:var(--ln);padding:0 8px;max-width:148px}',
  '#ckBar select option{background:var(--pn);color:var(--tx)}',
  '#ckBar button:hover,#ckBar select:hover{color:var(--tx);background:var(--p2)}',
  '#ckBar button[aria-pressed="true"],#ckBar button[aria-expanded="true"]{color:var(--tx);background:var(--p2)}',
  '#ckBar .ck-o button[aria-pressed="true"]{background:none;border-radius:0;box-shadow:inset 0 -2px 0 var(--am)}',
  /* scènes enregistrées : un chevron collé au bouton Scène, et leur liste dessous (AL, 02/01/2027) */
  '#ckBar .ck-sc{display:flex;align-items:center;position:relative}',
  '#ckBar .ck-sc #ckScene{padding-inline-end:5px}',
  '#ckBar #ckScenes{min-width:0;width:26px;padding:0}',
  '#ckBar #ckScenes svg{width:13px;height:13px;stroke-width:2}',
  '#ckBar .ck-o #ckScenes.ck-on{color:var(--tx);border-radius:0;box-shadow:inset 0 -2px 0 var(--am)}',
  '#ckScn{position:absolute;top:calc(100% + 7px);left:50%;transform:translateX(-50%);box-sizing:border-box;min-width:240px;max-width:340px;max-height:min(62vh,520px);overflow-y:auto;padding:6px;background:var(--pn);border:1px solid var(--ln);border-radius:10px;box-shadow:0 12px 34px rgba(0,0,0,.45);z-index:310;text-align:start}',
  '#ckScn[hidden]{display:none}',
  /* menu ouvert : la barre passe devant l'écran d'accueil de la vue (#gsIntro, z-index 9999), qui cachait la liste */
  'html.cockpit.ck-scn header{z-index:10000}',
  '#ckScn .ck-st{font:600 10px/1 system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:var(--dm);padding:6px 10px 7px}',
  '#ckScn .ck-sv{font:400 13px/1.4 system-ui,sans-serif;color:var(--dm);padding:2px 10px 8px}',
  '#ckScn .ck-sd{font:600 12px/1.2 system-ui,sans-serif;color:var(--dm);padding:8px 10px 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
  '#ckBar #ckScn button{display:flex;width:100%;height:auto;min-height:34px;min-width:0;justify-content:space-between;gap:14px;padding:0 10px;border:0;border-radius:6px;background:none;color:var(--tx);font:400 13px/1.2 system-ui,sans-serif;text-align:start;box-shadow:none}',
  '#ckBar #ckScn button:hover,#ckBar #ckScn button:focus-visible{background:var(--p2)}',
  '#ckBar #ckScn button[aria-current="true"]{background:var(--p2);box-shadow:inset 2px 0 0 var(--am)}',
  '#ckScn .ck-sn{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}',
  '#ckScn .ck-sq{color:var(--dm);font-variant-numeric:tabular-nums;flex:none}',
  '#ckBar button.ck-rien{opacity:.45}',
  '#ckBar svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;flex:none}',
  'html.ck-mep #ckBar .ck-v{visibility:hidden}',
  '@media(max-width:1379px){#ckBar .ck-d span{display:none}}@media(max-width:1179px){#ckBar .ck-o button{padding:0 7px}#ckBar select{max-width:118px}}',
  /* phrase de démarrage : une pastille sur la vue, elle barrait les onglets */
  /* sous la barre, où qu'elle soit : le bandeau d'essai de bpo-auth.js pousse #app vers le bas */
  'html.cockpit #majBand>span{white-space:normal!important}',
  'html.cockpit #majBand{position:absolute!important;top:calc(100% + 8px)!important;left:var(--ckx,50%)!important;right:auto!important;transform:translateX(-50%)!important;height:auto!important;max-width:min(620px,calc(var(--ckw,60vw) - 250px));white-space:normal!important;padding:6px 14px;border:1px solid var(--ln)!important;border-radius:8px;background:var(--pn)!important}',
  /* le menu : #langbar */
  '#ckClassique{display:none}',
  'html.cockpit header #langbar{display:none}',
  'html.cockpit.ck-menu header #langbar{display:grid;grid-template-columns:auto 1fr;gap:2px 8px;top:48px;right:10px;left:auto;transform:none;width:250px;padding:8px;background:var(--pn);border:1px solid var(--ln);border-radius:10px;box-shadow:0 12px 34px rgba(0,0,0,.45);z-index:80}',
  'html.cockpit.ck-menu[dir=rtl] header #langbar{right:auto;left:10px}',
  'html.cockpit #langbar>button,html.cockpit #langbar>a{grid-column:1/-1;min-height:38px!important;padding:0 10px!important;border:0!important;border-radius:6px!important;background:none!important;color:var(--tx)!important;font:400 13px/1 system-ui,sans-serif!important;display:flex!important;align-items:center;justify-content:flex-start;gap:9px;text-align:start;cursor:pointer}',
  'html.cockpit #langbar>button:hover,html.cockpit #langbar>a:hover{background:var(--p2)!important}',
  'html.cockpit #langbar #prefsBtn::after{content:attr(title)}',
  'html.cockpit #langbar #langflag{align-self:center;margin-inline-start:10px}',
  'html.cockpit #langbar #langsel{height:34px;font-size:13px}',
  'html.cockpit #langbar #ckClassique{order:9;border-top:1px solid var(--ln)!important;border-radius:0 0 6px 6px!important;margin-top:4px}',
  /* vue seule */
  'html.ck-seule #app>:not(header):not(#vp),html.ck-seule #bpoPromptBar,html.ck-seule #panelHandle,html.ck-seule #sbHandle,html.ck-seule #ckBar .ck-g,html.ck-seule #ckBar .ck-c,html.ck-seule #ckBar .ck-d>:not(#ckSeule),html.ck-seule #vp>.vp-btn,html.ck-seule #viewOverlay,html.ck-seule .hint,html.ck-seule #bpo-pt-btn,html.ck-seule #bpo-pt-beta,html.ck-seule #majBand,html.ck-seule #vp>#bpo-amb,html.ck-mep #vp>#bpo-amb,html.ck-mep #northRose{display:none!important}',
  'html.ck-seule #vp{grid-column:1/-1!important;grid-row:1/-1!important}',
  'html.ck-seule #app{position:relative}',   /* sans quoi le bandeau d'essai recouvre « Quitter la vue seule » */
  'html.ck-seule header{position:absolute;right:0;top:0;height:52px;background:none!important;border:0!important;pointer-events:none}',
  'html.ck-seule #ckBar{display:block}',
  'html.ck-seule #ckSeule{pointer-events:auto;background:var(--pn);border-color:var(--ln);color:var(--tx)}'
  ].join('\n');

  function svg(d){ return '<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>'; }
  function bouton(id, html, titre, f){ var b=D.createElement('button'); b.type='button'; b.id=id; b.innerHTML=html; if(titre) b.title=titre; b.onclick=f; return b; }
  function clique(id){ var b=el(id); if(b) b.click(); }
  function zone(c){ var d=D.createElement('div'); d.className=c; for(var i=1;i<arguments.length;i++) d.appendChild(arguments[i]); return d; }

  /* mots à double sens : « Construction » est ici une famille du catalogue, ailleurs un mode constructif. Même procédé que
     « O [boussole] » (bpoCap) ; sans la clé, la traduction ordinaire */
  var SENS=[], langue='';
  function dit(fr){ if(typeof T!=='function') return fr; var k=fr+' [cockpit]', v=T(k); return v===k ? T(fr) : v; }
  function mot(e, fr){ if(SENS.indexOf(e)<0) SENS.push(e); e._ckw=fr; var t=dit(fr); if(e.textContent!==t) e.textContent=t; return e; }
  /* infobulle et nom changés en cours de route : translateDOM ne passe qu'aux changements de texte. On écrit la traduction et on lui laisse la source */
  function nomme(e, fr, L){ (L||['title','aria-label']).forEach(function(a){ var t=typeof T==='function'?T(fr):fr; e['__fr_'+a]=fr; e['__vu_'+a]=[fr,t]; e.setAttribute(a,t); }); }
  function redit(){ if(!(bar || TELE) || typeof LANG==='undefined') return;   /* dictionnaire en cache : il arrive avant la langue, etat() repassera */
    langue=LANG; SENS.forEach(function(e){ mot(e, e._ckw); }); bord(); if(pret && actif()){ clearTimeout(tRes); tRes=setTimeout(resumes,150); } }

  function construit(){
    if(bar || !el('app')) return;
    var st=D.createElement('style'); st.id='ckStyle'; st.textContent=CSS; D.head.appendChild(st);
    var hd=D.querySelector('#app>header'), m=D.createElement('div'), v=D.createElement('select'), r=D.createElement('select');
    m.className='ck-m'; m.innerHTML='<img src="favicon.svg" alt=""><span>BPO</span>';
    v.id='ckVue'; v.title='Vue'; v.setAttribute('aria-label','Vue');
    [['persp','Perspective'],['top','Plan'],['front','Face'],['back','Arrière'],['left','Gauche'],['right','Droite'],['quad','4 vues']].forEach(function(o){ var e=D.createElement('option'); e.value=o[0]; v.appendChild(mot(e,o[1])); });
    v.onchange=function(){ var x=v.value; if(x==='quad') LAYOUT='quad'; else { LAYOUT='single'; SINGLEVIEW=x; } DIRTY=true; try{ updateViewOverlay(); }catch(e){} etat(); };
    r.id='ckRendu'; r.title='Rendu'; r.setAttribute('aria-label','Rendu'); r.onchange=function(){ rendu(r.value); };
    bar=D.createElement('div'); bar.id='ckBar';
    /* au centre, ce que l'on édite ; à droite, comment on le regarde (AL, 02/01/2027) */
    bar.appendChild(zone('ck-g', m));
    bar.appendChild(zone('ck-c', zone('ck-o', bouton('ckObjet','Objet','',function(){ clique('pt-params'); }), zone('ck-sc', bouton('ckScene','Scène','',function(){ clique('pt-scene'); }), bouton('ckScenes',svg('<path d="m6 9 6 6 6-6"/>'),'',function(){ scenes(el('ckScn').hidden); })), bouton('ckMep','Mise en page','',function(){ clique('pt-mep'); }))));
    bar.appendChild(zone('ck-d', zone('ck-v',
      bouton('ckUndo',svg('<path d="M8 5 4 9l4 4"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),'Annuler (Ctrl+Z)',function(){ clique('undoBtn'); }),
      bouton('ckRedo',svg('<path d="m16 5 4 4-4 4"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>'),'Refaire (Ctrl+Y)',function(){ clique('redoBtn'); }), v, r),
      bouton('ckTheme',svg('<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>')+'<span></span>','',changeTheme),
      bouton('ckSeule',svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>')+'<span>Vue seule</span>','Vue seule',function(){ seule(!R.classList.contains('ck-seule')); }),
      bouton('ckMenu',svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),'Menu',function(){ menu(!R.classList.contains('ck-menu')); })));
    hd.insertBefore(bar, hd.firstChild); construitScenes();
    el('ckMenu').setAttribute('aria-controls','langbar'); el('ckMenu').setAttribute('aria-expanded','false');
    var lb=el('langbar'), c=bouton('ckClassique','Interface classique','',function(){ bascule(false); }); if(lb) lb.appendChild(c);
    if(lb) lb.addEventListener('click', function(e){ if(e.target.closest && e.target.closest('button,a')) menu(false); });
    D.addEventListener('pointerdown', function(e){ if(!R.classList.contains('ck-menu')) return; if(!(e.target.closest && e.target.closest('#langbar,#ckMenu'))) menu(false); }, true);
    D.addEventListener('keydown', function(e){ if(e.key==='Escape' && R.classList.contains('ck-menu')){ menu(false); el('ckMenu').focus(); } });
    construitVolet(); construitReglages(); construitBord();
    ['bpo-lang','bpo-i18n-plus'].forEach(function(n){ D.addEventListener(n, redit); });   /* langue choisie, dictionnaire arrivé */
    /* l'état se lit sur les commandes d'origine ; rien n'est interrogé en boucle */
    var mo=new MutationObserver(etat), a={attributes:true, attributeFilter:['class','style']};
    ['pt-params','pt-scene','pt-mep','undoBtn','redoBtn','app'].forEach(function(id){ if(el(id)) mo.observe(el(id), a); });
    if(el('viewOverlay')) mo.observe(el('viewOverlay'), {childList:true, attributes:true, attributeFilter:['style']});
    ['render-banner','webgl-bar'].forEach(function(id){ if(el(id)) mo.observe(el(id), {childList:true, characterData:true, subtree:true}); });
  }
  /* ---- GAUCHE : rail et volet ---------------------------------------------------------------- */
  function construitVolet(){
    var n=D.createElement('nav'), sb=el('sidebar'), t=D.createElement('div'), h=D.createElement('h2'), cl=el('cat-list'), avant=null;
    n.id='ckRail'; n.setAttribute('aria-label','Catalogue');
    FAM.forEach(function(f){ var b=bouton('ckR-'+f[0], svg(f[2])+'<span>'+f[1]+'</span>', '', function(){ ouvre(ouvert(f[0]) ? '' : f[0], f[0]); }); b.setAttribute('aria-controls', f[0]==='biblio'?'libPanel':'sidebar'); b.setAttribute('aria-expanded','false'); mot(b.lastChild,f[1]); n.appendChild(b); });
    el('app').appendChild(n);
    t.id='ckTitre'; t.appendChild(h);
    t.appendChild(bouton('ckPin', svg('<path d="M9 4h6l-1 6 3 3v2H7v-2l3-3zM12 15v6"/>'), 'Garder ouvert après un choix', function(){ ST.pin=ST.pin?0:1; garde(); appuie('ckPin',ST.pin); }));
    t.appendChild(bouton('ckFerme', svg('<path d="M6 6l12 12M18 6 6 18"/>'), 'Fermer le catalogue', function(){ ferme(); }));
    ['ckPin','ckFerme'].forEach(function(id,i){ var b=t.children[i+1]; b.setAttribute('aria-label', b.title); });
    sb.insertBefore(t, sb.firstChild); appuie('ckPin',ST.pin);
    /* le choix : BRANCH prend la branche du volet juste AVANT le gestionnaire de l'application, et la rend si rien n'a été choisi */
    cl.addEventListener('click', function(e){
      avant=null; if(!actif() || !V || V==='biblio' || !(e.target.closest && e.target.closest('button'))) return;
      avant={b:BRANCH, c:CAT, p:AL_PRODUCT, f:FURN.prodId, m:MODE}; branche(brancheDe(V));
    }, true);
    cl.addEventListener('click', function(e){
      var a=avant, b=e.target.closest ? e.target.closest('button') : null, c, sous; avant=null; if(!a || !b) return;
      if(!CATALOG[BRANCH].cats.some(function(x){ return x.id===CAT; })){ branche(a.b); return; }   /* un dossier déplié : l'objet n'a pas changé */
      if(MEP_MODE && (a.c!==CAT || a.p!==AL_PRODUCT || a.f!==FURN.prodId)) setMEP(false);
      c=curCat(); sous=b.classList.contains('subcat-item');
      var choisi=sous ? (a.p!==AL_PRODUCT || a.f!==FURN.prodId || (b.classList.contains('on') && (!!c.subs || !!(b.parentNode && b.parentNode.style.marginLeft))))
                      : (!c.subs && CAT!=='objets' && c.status!=='todo');
      if(choisi){ if(!ST.pin || solo()){ ferme(e.detail===0); } else if(brancheDe(V)==='generiques') ouvre(famille()); }
    });
    /* une tuile du mur « Nos fabricants » : la marque choisie s'ouvre dans le volet */
    el('vp').addEventListener('click', function(e){ if(actif() && e.target.closest && e.target.closest('.fab-tuile')){ branche('fabricants'); if(MEP_MODE) setMEP(false); setTimeout(function(){ if(V!=='marques') ouvre('marques', '', true); },0); setTimeout(function(){ if(actif() && WGL.txActive) clique('recenter'); },450); /* le dernier produit revient avec la caméra de l'objet quitté */ } }, true);
    [n,sb].forEach(function(z){ z.addEventListener('keydown', function(e){ if(e.key==='Escape' && V && V!=='biblio' && !(e.target.id==='cat-search' && e.target.value)){ e.stopPropagation(); ferme(true); } }); });
    window.addEventListener('resize', function(){ if(actif()) classe(R,'ck-solo',solo()); });
    if(window.ResizeObserver) new ResizeObserver(function(){ if(!actif()) return; var q=el('vp').getBoundingClientRect(); R.style.setProperty('--ckx', Math.round(q.left+q.width/2)+'px'); R.style.setProperty('--ckw', Math.max(200,Math.round(q.width-24))+'px'); }).observe(el('vp'));
  }
  function brancheDe(v){ return v==='marques'?'fabricants':'generiques'; }
  function branche(b){ if(BRANCH===b) return; BRANCH=b; D.querySelectorAll('.tab').forEach(function(x){ x.classList.toggle('on', x.dataset.branch===b); }); }
  function famille(){ if(BRANCH==='fabricants') return 'marques'; var c=curCat(); return c.id==='scene' ? 'batiment' : (c.grp || 'construction'); }
  function solo(){ return !!V && window.innerWidth<1240; }
  function flotte(){ var p=el('libPanel'); return !!p && p.classList.contains('float'); }
  function ouvert(k){ return (k==='biblio' && flotte()) ? el('libPanel').style.display!=='none' : V===k; }
  function pose(k){   /* l'habillage du volet, sans rien demander à l'application */
    V=k; R.setAttribute('data-ckv', k); classe(R,'ck-volet',!!k); classe(R,'ck-solo',solo());
    FAM.forEach(function(f){ var b=el('ckR-'+f[0]), x=String(ouvert(f[0])); if(b && b.getAttribute('aria-expanded')!==x) b.setAttribute('aria-expanded', x); if(f[0]===k && el('ckTitre')) mot(el('ckTitre').firstChild, f[1]); });
  }
  function ouvre(k, clic, sansMur){
    var lib=el('app').classList.contains('libdock'), mur=el('fab-vitrine'), v0=V;
    if(clic==='biblio' && flotte()){ clique('libHandle'); pose(V); return; }
    pose(k);   /* avant libHandle : l'observateur de #app doit trouver V à jour */
    if((k==='biblio')!==lib) clique('libHandle');
    if(k!==v0){
      if(SEARCH) _clearSearch();
      if(k && k!=='biblio'){ buildCatList(); el('cat-list').parentNode.scrollTop=0; }
      if(k==='marques'){ if(!sansMur && !MEP_MODE && BRANCH!=='fabricants') fabWall(true); else if(!sansMur && !MEP_MODE && clic) fabWall(true); }
      else if(mur && mur.style.display!=='none') fabWall(false);
    }
    redessine();
  }
  function ferme(clavier){ var b=el('ckR-'+V); ouvre(''); if(clavier && b) b.focus(); }
  function suisVolet(){   /* la bibliothèque s'ouvre et se ferme aussi par ses propres boutons */
    if(!pret) return; var lib=el('app').classList.contains('libdock');
    if(lib && V!=='biblio'){ pose('biblio'); } else if(!lib && V==='biblio'){ pose(''); redessine(); } else pose(V);
  }

  /* ---- DROITE : une section à la fois, et le résumé des autres ------------------------------------ */
  var MEM={}, PLAT={}, typeVu='', selVue='', auto=false, tRes=0;
  function construitReglages(){
    var pa=el('panel'), t=D.createElement('div'), h=D.createElement('h2'), haut=null; if(!pa) return;
    t.id='ckPT'; t.appendChild(h);
    t.appendChild(bouton('ckPli', svg('<path d="m9 5 7 7-7 7"/>'), 'Replier les réglages', function(){ clique('panelHandle'); })); t.lastChild.setAttribute('aria-label','Replier les réglages');
    pa.insertBefore(t, pa.firstChild);
    pa.addEventListener('click', function(e){ var x=e.target.closest && e.target.closest('.ck-hd'); haut=x ? x.getBoundingClientRect().top : null; }, true);
    pa.addEventListener('click', function(e){
      if(auto || !actif()) return;
      var x=e.target.closest && e.target.closest('.ck-hd'), L, c; if(!x) return;
      if(x.classList.contains('ck-plat')) PLAT[x._ckc]=!PLAT[x._ckc];
      L=tetes(); if(L.indexOf(x)<0) L=soeurs(x.parentNode);
      if(estOuverte(x)){
        L.forEach(function(y){ if(y!==x && estOuverte(y)) bouge(y); });
        c=interieur(x); if(c.length && !c.some(estOuverte)) bouge(c[0]);
      }
      sections();
      if(haut!==null) pa.scrollTop+=x.getBoundingClientRect().top-haut;   /* l'en-tête cliqué reste sous la souris */
    });
    pa.addEventListener('keydown', function(e){ if((e.key==='Enter' || e.key===' ') && e.target.classList && e.target.classList.contains('ck-hd') && actif()){ e.preventDefault(); e.target.click(); } });
    ['input','change'].forEach(function(n){ pa.addEventListener(n, function(){ if(!pret || !actif()) return; clearTimeout(tRes); tRes=setTimeout(resumes,150); }); });
    new MutationObserver(function(){ if(!pret || !actif()) return; sections(); if(LANG!=='fr'){ clearTimeout(tRes); tRes=setTimeout(resumes,150); } }).observe(el('params'), {childList:true, subtree:true});
  }
  function pliable(e){ var b=e.nextElementSibling; return e.classList.contains('grp-hd') && !!e.onclick && !!b && (b.classList.contains('grp-bd') || b.classList.contains('sec-bd')); }
  /* une étiquette de groupe d'un panneau à plat : l'application lui donne 8 px de marge ou plus, 2 à 6 px à un sous-titre */
  function plate(e){ return MODE!=='quadripod' && e.classList.contains('slbl') && !e.classList.contains('pli') && parseFloat(e.style.marginTop)>=8 && !e.querySelector('input,select,button'); }
  function tetes(){
    var L=[], ho=el('params'), f=function(e){ if(e.id==='objChiffrageBlk') [].forEach.call(e.children, f); else if(pliable(e) || plate(e)) L.push(e); else if(!/grp-bd|sec-bd/.test(e.className) && [].some.call(e.children, pliable)) [].forEach.call(e.children, f); };   /* la Scène emballe ses sections */
    if(ho) [].forEach.call(ho.children, f);
    ['render-hd','finish-hd'].forEach(function(id){ var e=el(id); if(e && e.style.display!=='none' && pliable(e)) L.push(e); });
    return L;
  }
  function soeurs(p){ return [].filter.call(p.children, pliable); }
  function interieur(h){ var b=h.nextElementSibling; return b && b.classList.contains('sec-bd') ? soeurs(b) : []; }
  function francais(n){ return n.nodeType===3 ? n.__fr||n.nodeValue||'' : [].map.call(n.childNodes, francais).join(''); }
  function nom(h){ if(!h._ckn) h._ckn=uiRangeTitre({textContent:francais(h)}); return h._ckn; }   /* lu à la construction, donc en français : une clé stable */
  function corps(h){
    if(pliable(h)) return [h.nextElementSibling];
    var L=[], e=h.nextElementSibling, dansBloc=h.parentNode.id==='objChiffrageBlk';
    for(; e; e=e.nextElementSibling){ if(plate(e) || pliable(e) || e.id==='objChiffrageBlk' || (!dansBloc && e.classList.contains('wall-total'))) break; L.push(e); }
    return L;
  }
  function estOuverte(h){ return pliable(h) ? h.classList.contains('open') : !!PLAT[h._ckc]; }
  function bouge(h, discret){   /* par l'en-tête de l'application : son état reste le seul */
    if(!pliable(h)){ PLAT[h._ckc]=!PLAT[h._ckc]; return; }
    var av=discret ? Object.keys(UI_PLI_TOUCHE) : null; auto=true;
    try{ h.click(); } finally{ auto=false; }
    if(av) Object.keys(UI_PLI_TOUCHE).forEach(function(k){ if(av.indexOf(k)<0) delete UI_PLI_TOUCHE[k]; });   /* ce n'est pas un choix de l'utilisateur */
  }
  function regle(L, cle, neuf){
    var op=L.filter(estOuverte), m=MEM[cle] || (MEM[cle]={d:null}), g=op[0]||null, x;
    if(neuf){   /* on arrive sur cet objet : la section qu'on y avait laissée, sinon la première */
      g=L.filter(function(h){ return nom(h)===m.d; })[0] || L[0] || null;
      op.forEach(function(h){ if(h!==g) bouge(h, true); }); if(g && !estOuverte(g)) bouge(g, true);
    } else if(op.length>1){
      x=op.filter(function(h){ return nom(h)!==m.d; })[0];   /* l'application vient d'en ouvrir une : elle passe devant */
      if(m.d && x) g=x; op.forEach(function(h){ if(h!==g) bouge(h, true); });
    }
    m.d=g ? nom(g) : null;
  }
  function sections(){
    if(!pret || !el('params')) return;
    var type=[BRANCH,CAT,MODE,FURN.type].join('/'), neuf=type!==typeVu, L=tetes(), s, e;
    typeVu=type;
    L.forEach(function(h){ if(!pliable(h)) h._ckc=type+'/'+nom(h); });
    if(MODE==='scene'){   /* un élément vient d'être choisi dans la vue : ses réglages s'ouvrent */
      s=SCENE.sel+'/'+(SCENE.selSet||[]).join();
      if(s!==selVue && SCENE.sel>=0){ e=L.filter(function(h){ return /^Éléments de la sc/.test(nom(h)); })[0]; if(e){ if(!estOuverte(e)) bouge(e, true); L.forEach(function(h){ if(h!==e && estOuverte(h)) bouge(h, true); }); } }
      selVue=s;
    }
    regle(L, type, neuf);
    L.forEach(function(h){ var c=interieur(h); if(c.length) regle(c, type+'/'+nom(h), neuf); });
    [].forEach.call(el('params').querySelectorAll('.ck-pli'), function(x){ x.classList.remove('ck-pli'); });
    L.forEach(function(h){ habille(h); interieur(h).forEach(habille); if(!pliable(h) && !estOuverte(h)) corps(h).forEach(function(x){ x.classList.add('ck-pli'); }); });
    titre(); resumes();
  }
  function habille(h){
    classe(h,'ck-hd',true); classe(h,'ck-plat',!pliable(h)); h.setAttribute('role','button'); h.tabIndex=0; h.setAttribute('aria-expanded', String(estOuverte(h)));
  }
  function deshabille(){
    [].forEach.call(D.querySelectorAll('#panel .ck-hd'), function(h){ h.classList.remove('ck-hd','ck-plat'); ['role','tabindex','aria-expanded','data-ckr'].forEach(function(a){ h.removeAttribute(a); }); });
    [].forEach.call(D.querySelectorAll('#panel .ck-pli'), function(h){ h.classList.remove('ck-pli'); }); typeVu='';
  }
  function titre(){
    var h=el('ckPT') && el('ckPT').firstChild, t; if(!h || !pret) return;
    t=nomObjet(); if(h._ckw!==t) mot(h, t);
  }
  function nomObjet(){ var c=curCat(); return MEP_MODE ? 'Mise en page' : (MODE==='scene' ? 'Scène' : (MODE==='furn' && FURN.label) || (c && c.label) || ''); }
  /* le résumé : ce que montrent les réglages de la section, sans interroger le modèle. T() : le panneau est lu avant que l'application l'ait traduit */
  function resumes(){
    if(!actif()) return;
    tetes().forEach(function(h){ var c=interieur(h), i, r=''; c.forEach(function(x){ pose_(x, resume(x)); }); if(c.length){ for(i=0;i<c.length && !r;i++) r=resume(c[i]); } else r=resume(h); pose_(h, r); });
  }
  function pose_(h, r){ if(r){ if(h.getAttribute('data-ckr')!==r) h.setAttribute('data-ckr', r); } else h.removeAttribute('data-ckr'); }
  function traduit(n){ if(n.nodeType!==3) return [].map.call(n.childNodes, traduit).join(''); var s=n.__fr||n.nodeValue||'', k=s.trim(); return k ? s.replace(k, function(){ return T(k); }) : s; }
  function resume(h){
    if(h.id==='finish-hd' || h.id==='render-hd') return '';
    if(/^Scènes enregistrées/.test(nom(h))) return typeof SCN_NOM==='string' ? SCN_NOM : '';
    var C=corps(h), tous=function(s){ var L=[]; C.forEach(function(c){ if(c.matches(s)) L.push(c); L.push.apply(L, c.querySelectorAll(s)); }); return L.filter(function(x){ for(var p=x; p && C.indexOf(p)<0; p=p.parentNode) if(p.style && p.style.display==='none') return false; return true; }); };
    if(h.parentNode.id==='objChiffrageBlk'){ var b=tous('.wall-total b')[0]; return b ? '≈ '+b.textContent.trim() : ''; }
    var lit=function(n){ var f=n.closest('.fld'), l=f && f.querySelector('label'), u=l && l.querySelector('.u'), t=l; while(t && t.nodeType!==3) t=t.firstChild;
      return l ? {v:n.value.replace('.', /^(en|zh|ja|hi|ar)$/.test(LANG)?'.':','), u:u?u.textContent.trim():'', l:traduit(l.firstChild.nodeType===3 ? l.firstChild : l).trim(), f:t?(t.__fr||t.nodeValue).trim():''} : null; };   /* f : le français d'avant translateDOM */
    var N=tous('.fld input[type=number]').map(lit).filter(function(x){ return x && x.v!==''; }), B=tous('button.on'), S, t;
    if(/^(Dimensions|Emprise|Gabarit)/.test(nom(h)) && N.length>1 && N[0].u===N[1].u && /^(Longueur|Largeur|Portée|Avancée)/.test(N[0].f)) return N.slice(0, N[2] && N[2].u===N[0].u ? 3 : 2).map(function(x){ return x.v; }).join(' × ')+(N[0].u?' '+N[0].u:'');
    if(/^Dimensions/.test(nom(h)) && (S=B.filter(function(x){ return /\d\s*×\s*\d/.test(x.textContent); })[0])) return T(S.textContent.trim());
    if(/^Dimensions/.test(nom(h)) && N.length) B=[];   /* une cote dit plus que le mode de saisie */
    if(B.length){ S=[].filter.call(B[0].parentNode.children, function(x){ return x.tagName==='BUTTON'; }); t=S.filter(function(x){ return x.classList.contains('on'); });
      if(t.length>1) return t.length+' / '+S.length;
      t=B[0].textContent.replace(/\s+/g,' ').trim(); if(/[A-Za-z0-9\u00C0-\uFFFF]/.test(t)) return T(t); }
    if(N.length) return N[0].l+' '+N[0].v+(N[0].u?' '+N[0].u:'');
    S=tous('select')[0]; if(S && S.selectedIndex>=0) return T(S.options[S.selectedIndex].textContent.trim());
    t=tous('.wall-toggle button')[0]; return t ? t.textContent.trim() : '';
  }

  /* ---- BAS : le tableau de bord et l'œil ------------------------------------------------------------ */
  var INST=[], tBord=0, mBord=false, rangee=null;
  function construitBord(){
    var b=D.createElement('section'), g, d, o, i;
    b.id='ckBord'; b.setAttribute('aria-label','Tableau de bord');
    for(i=0;i<4;i++) (function(i){ var x=bouton('ckI'+i,'<span></span><b></b>','',function(){ if(INST[i] && INST[i].re) va(INST[i].re); }); x.className='ck-i'+(i===0||i===3?' ck-moins':''); x.hidden=true; INST.push({b:x}); })(i);
    o=bouton('ckOeil','','',null); preteOeil(o);
    g=zone('ck-a', INST[0].b, INST[1].b); d=zone('ck-a', INST[2].b, INST[3].b, construitNom(), construitExports());   /* « Rendu photo » n'est plus que dans la palette (AL, 29/12/2026) */
    b.appendChild(g); b.appendChild(o); b.appendChild(d); el('app').appendChild(b);
    D.addEventListener('keydown', function(e){
      if(e.key!=='Escape' || !actif()) return;
      if(R.classList.contains('ck-oeil') && e.target.closest && e.target.closest('#bpoPromptBar')){ oeil(false); o.focus(); }
    });
    new MutationObserver(cale).observe(b, {childList:true, characterData:true, subtree:true});   /* valeur ou langue nouvelle : la place se remesure */
    if(window.ResizeObserver) new ResizeObserver(cale).observe(b);
  }
  /* la scène ouverte : son nom (data-nom, comme dans la liste), sinon un mot du Cockpit ; le clic la retrouve dans la liste */
  var NOM=null;
  function vaScenes(){ va([/^Scènes enregistrées/]); var x=D.querySelector('#scnSaved .scn-ouverte,#scnSaved .scn-dans'); if(x) x.scrollIntoView({block:'nearest'}); }
  function construitNom(){
    var b=bouton('ckNom','<span></span><b data-nom=""></b><b></b>','',vaScenes);
    b.hidden=true; nomme(b,'Scènes enregistrées',['title']); NOM=b; return b;
  }
  function lisNom(N){   /* N : le bouton du téléphone, qui nomme aussi l'objet */
    var s=MODE==='scene', v, a, m, t=N ? (MEP_MODE ? '' : s ? 'Scène en cours :' : 'Objet') : 'Scène en cours :'; N=N || NOM; if(N===NOM){ N.hidden=!s; if(!s) return; }
    v=(s && !(MEP_MODE && N!==NOM) && typeof SCN_NOM==='string' && SCN_NOM) || ''; a=N.children[1]; m=N.children[2]; a.hidden=!v; m.hidden=!!v;
    if(N.firstChild._ckw!==t) mot(N.firstChild,t);
    if(a._ckv!==v){ a._ckv=v; a.textContent=v; }   /* comparé à la source : l'application a pu traduire l'affichage */
    v=N!==NOM && (MEP_MODE || !s) ? nomObjet() : (SCENE.instances||[]).length+(SCENE.lights||[]).length ? 'Non enregistrée' : 'Nouvelle scène'; if(m._ckw!==v) mot(m, v);
  }
  /* les cinq exports : un seul accès à la fois, ceux du panneau (.ck-ex) sont masqués quand ceux-ci se montrent */
  function construitExports(){
    var x=D.createElement('section'), r=el('exp-obj').parentNode, n=r.nextElementSibling, b;
    x.id='ckExp'; x.setAttribute('aria-label','Exporter votre configuration');
    [r.previousElementSibling, r, n].forEach(function(e){ e.classList.add('ck-ex'); });
    [].forEach.call(r.querySelectorAll('button'), function(o){ var c=D.createElement('button'); c.type='button'; c.textContent=o.textContent; c.title=o.title || n.textContent; c.onclick=function(){ montre(false); o.click(); }; x.appendChild(c); });
    b=bouton('ckExpB','↓<span> Export</span>','Exporter votre configuration',function(){ montre(!x.classList.contains('ck-la')); });
    b.className='ck-act'; b.setAttribute('aria-label',b.title); b.setAttribute('aria-controls','ckExp'); b.setAttribute('aria-expanded','false');
    function montre(on){ classe(x,'ck-la',on); b.setAttribute('aria-expanded',String(on)); }
    D.addEventListener('pointerdown', function(e){ if(x.classList.contains('ck-la') && !x.contains(e.target) && !b.contains(e.target)) montre(false); }, true);
    D.addEventListener('keydown', function(e){ if(e.key==='Escape' && x.classList.contains('ck-la')){ montre(false); if(b.offsetWidth) b.focus(); } });
    el('app').appendChild(x); return b;
  }
  /* la barre de l'assistant est celle de l'application : on la montre, on nomme ses boutons, on ne touche pas à ce qu'elle fait */
  function habilleBarre(){
    var p=el('bpoPromptBar'), k, s; if(!p || p._ck) return p; p._ck=1;
    k=p.querySelectorAll('button'); if(k[0]){ k[0].classList.add('ck-mic'); nomme(k[0],'Dicter',['aria-label']); } if(k[1]){ k[1].classList.add('ck-cle'); nomme(k[1],'Clé API Claude (optionnelle)',['aria-label']); }
    s=p.nextElementSibling; if(s && !s.id && s.style.position==='fixed'){ s.id='ckDit'; s.setAttribute('role','status'); }
    return p;
  }
  function oeil(on){ var p=habilleBarre(), i; if(!p) on=false; classe(R,telOn()?'dem':'ck-oeil',on); if(on){ i=p.querySelector('input'); if(i) i.focus(); } }

  /* ---- LA PALETTE DE L'ŒIL --------------------------------------------------------------------------
     Un appui ouvre un éventail autour de l'œil. On clique un choix, ou l'on garde l'appui, on glisse et on relâche ; au clavier,
     flèches et Entrée. Chaque choix clique un bouton d'origine : fin d'essai, noms demandés, tout reste à l'application. Un choix
     impossible reste visible et dit pourquoi. « Filmer » se montre quand bpo-film.js est là (mêmes mots que sa section). */
  /* téléphone (AL, 29/12/2026) : bpo-cockpit-tel.js habille l'interface de bpo-mobile.js et prête son œil ; la palette, le film, les mots,
     Nuit et Studio sont ceux d'ici. T : {oeil, maj, regle, ferme, scene} */
  var TELE=null;
  function telPeut(){ return !!TELE && !window.BPO_OLD_ENGINE && R.classList.contains('tel'); }
  function telOn(){ return telPeut() && !!ST.on; }
  function lOeil(){ return telOn() ? TELE.oeil : el('ckOeil'); }
  function preteOeil(o){ nomme(o,'Ouvrir la palette'); o.setAttribute('aria-haspopup','menu'); o.setAttribute('aria-expanded','false'); o.setAttribute('aria-controls','ckPal'); construitPalette(o); }
  function telephone(t){
    TELE=t; preteOeil(t.oeil); ['bpo-lang','bpo-i18n-plus'].forEach(function(n){ D.addEventListener(n, redit); });
    return {on:telOn, theme:theme, rend:function(){ if(!actif()){ classe(R,'ck-studio',false); classe(R,'ck-filme',false); rendTheme(); } if(PAL) fermePal(); }, change:changeTheme, lis:bord, nom:lisNom, nomme:nomme, demande:oeil, scenes:vaScenes,
      css:CSS.split('\n').filter(function(x){ return /^html\.cockpit(\.ck-studio)?,html\.cockpit(\.ck-studio)? body\{|#ckOeil|#ckPal|#ckFl|#ckLeg|\.ck-sous|ckSouffle|^:where/.test(x); }).join('\n').replace(/#ckBord #ckOeil/g,'#ctOeil').replace(/#ckOeil/g,'#ctOeil').replace(/html\.cockpit/g,'html.cktel')};
  }
  function changeTheme(){ ST.theme=(ST.theme==='studio')?'nuit':'studio'; garde(); theme(); }
  var ICO=['<circle cx="6" cy="12" r="2.6"/><circle cx="17.5" cy="6" r="2.6"/><circle cx="17.5" cy="18" r="2.6"/><path d="m8.4 10.8 6.8-3.6M8.4 13.2l6.8 3.6"/>','<path d="M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6"/>','<path d="M4 5h16v11H10l-5 4v-4H4z"/><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01" stroke-width="2.2"/>','<path d="M4 8h3.5L9 5h6l1.5 3H20v11H4z"/><circle cx="12" cy="13" r="3.4"/>','<path d="M3 7h12v10H3zM15 11l6-3.5v9L15 13"/>'];
  var PAL=null, QUA=[], ITE=[], LEG=[], VUS=[], FLE=null, visee=-1, geste=null, finGeste=-1e9, tPart=0, tTenu=0, tourne=null, G={x:0, y:0, ri:62, re:224, pas:36}, RAD=Math.PI/180, DEM=2;   /* DEM : le rang de « Demander à BPO » */
  function palette(){   /* ce que l'œil propose ici : n nom, d ce que ça fait, non la raison d'un choix impossible, vite sans attendre la fin de l'effet */
    var sc=MODE==='scene', vide=(SCENE.instances||[]).length ? '' : 'La scène est vide : ajoutez d\u2019abord un objet.', L=[
      {n:'Partager la scène', d:'Un lien à envoyer', non:vide, f:function(){ enScene(function(){ clique('scnShare'); }); }},
      sc ? {n:'Enregistrer la scène', d:'Garder la scène sous un nom', non:vide, f:function(){ clique('scnSave'); }}
         : {n:'Enregistrer l\u2019objet', d:'Garder l\u2019objet dans Ma bibliothèque', non:enregistreur() ? '' : 'Cet objet n\u2019a pas de réglages à enregistrer.', f:function(){ var b=enregistreur(); if(b) b.click(); }},
      {n:'Demander à BPO', d:'Écrire ce que vous voulez changer', vite:1, f:function(){ oeil(true); }},
      {n:'Rendu photo', d:'Une image photoréaliste de la vue', f:function(){ clique('bpo-pt-btn'); }}];
    if(window.BPO_film) L.push({n:'Filmer', d:'Enregistrer un mouvement de caméra', non:vide, f:function(){ enScene(filme); }});
    return L;
  }
  function enregistreur(){ return D.querySelector('#paramTopBar>button:first-child'); }
  function enScene(f){ if(MODE==='scene') f(); else { clique('pt-scene'); setTimeout(f,400); } }   /* depuis un objet, on montre d'abord la scène dont il s'agit */
  /* Filmer : on se déplace dans la vue, tout est relevé ; un appui sur l'œil termine, et la section « Parcours caméra » s'ouvre */
  function filmeEn(){ try{ return !!window.BPO_film && BPO_film.etat().promenade!=null; }catch(e){ return false; } }
  function vaFilm(){ var f=function(){ va([/^Parcours caméra/]); }; if(!telOn()) f(); else { TELE.scene(); setTimeout(function(){ f(); var e=el('scnFilm'); if(e) e.scrollIntoView({block:'center'}); }, 140); } }
  function filme(){
    if(MODE!=='scene') return; if(!WGL.gActive) rendu('webgl'); if(BPO_film.etat().apercu!=null) BPO_film.apercu();   /* l'aperçu en cours s'arrête */
    tourne={f:SCENE.film}; BPO_film.promenade(); if(!filmeEn()){ tourne=null; vaFilm(); } suisFilm();
  }
  function suisFilm(){
    var on=filmeEn(), o=lOeil(), t; if(on===R.classList.contains('ck-filme')) return;
    classe(R,'ck-filme',on); nomme(o, on?'Terminer le film':'Ouvrir la palette'); if(on) o.removeAttribute('aria-haspopup'); else o.setAttribute('aria-haspopup','menu');
    if(!on && tourne){ t=tourne; tourne=null; if(MODE==='scene' && SCENE.film && SCENE.film!==t.f) vaFilm(); }
  }

  function construitPalette(o){ if(!PAL) construitEventail(); brancheOeil(o); }
  function construitEventail(){
    var NS='http://www.w3.org/2000/svg', s=D.createElementNS(NS,'svg'), leg=D.createElement('div'), bas=0, vuX=-1, vuY=-1;
    PAL=D.createElement('div'); PAL.id='ckPal'; PAL.setAttribute('role','menu'); nomme(PAL,'Fonctions de BPO',['aria-label']); s.setAttribute('aria-hidden','true'); leg.id='ckLeg'; leg.setAttribute('aria-hidden','true');
    FLE=D.createElementNS(NS,'path'); FLE.id='ckFl'; s.appendChild(FLE); PAL.appendChild(s);
    ICO.forEach(function(ico, i){
      var q=D.createElementNS(NS,'path'), b=D.createElement('button'), x=D.createElement('div'); q.setAttribute('class','ck-q'); s.appendChild(q); QUA.push(q);
      b.type='button'; b.className='ck-ch'; b.setAttribute('role','menuitem'); b.setAttribute('aria-describedby','ckLeg'+i); b.tabIndex=-1; b.innerHTML=svg(ico)+'<span></span>'; b.onclick=function(){ if(ouvertePal()) choisit(i); }; PAL.appendChild(b); ITE.push(b);
      x.innerHTML='<b></b><span id="ckLeg'+i+'"></span>'; LEG.push(x);
    });
    ['Choisissez une fonction, ou fermez en cliquant à côté.','Glissez vers un choix, puis relâchez.'].forEach(function(t){ var x=D.createElement('div'); mot(x,t); LEG.push(x); });
    LEG.forEach(function(x){ x.hidden=true; leg.appendChild(x); }); PAL.appendChild(leg); D.body.appendChild(PAL);

    /* palette ouverte : survol, clic ou toucher, au quartier près */
    function sous(e){ return secteur(e.clientX-G.x, G.y-e.clientY, false); }
    PAL.addEventListener('pointermove', function(e){ if(!ouvertePal() || geste || (e.clientX===vuX && e.clientY===vuY)) return; vuX=e.clientX; vuY=e.clientY; var i=sous(e); if(i!==visee) vise(i); });
    PAL.addEventListener('pointerdown', function(e){ if(!ouvertePal() || e.button || !e.isPrimary) return; e.preventDefault(); classe(lOeil(),'ck-nu',true); vise(sous(e));
      bas=e.timeStamp-finGeste<500 && Math.hypot(e.clientX-G.x, e.clientY-G.y)<G.ri ? 2 : 1; });   /* 2 : la seconde moitié d'un double-clic sur l'œil */
    PAL.addEventListener('pointerup', function(e){ if(!ouvertePal() || !bas) return; var i=sous(e), d=bas===2; bas=0; if(i>=0) choisit(i); else if(!d) fermePal(); });   /* un double-clic sur l'œil ouvre la palette, il ne la referme pas aussitôt */
    PAL.addEventListener('pointercancel', function(){ bas=0; if(ouvertePal()) vise(-1); });
    PAL.addEventListener('contextmenu', function(e){ e.preventDefault(); }); sansClic(PAL);
    if(window.ResizeObserver) new ResizeObserver(function(){ if(ouvertePal()) place(); }).observe(el('vp'));   /* la vue change de taille : l'éventail suit l'œil */
  }
  function sansClic(z){ z.addEventListener('touchend', function(e){ if(e.cancelable) e.preventDefault(); }, {passive:false}); }
  function brancheOeil(o){
    /* l'œil sous la main */
    o.addEventListener('pointerdown', function(e){
      if(e.button || !e.isPrimary) return; e.preventDefault(); classe(o,'ck-nu',true); o.focus({preventScroll:true}); try{ o.setPointerCapture(e.pointerId); }catch(x){}
      geste={id:e.pointerId, x:e.clientX, y:e.clientY, loin:false, stop:filmeEn(), doigt:e.pointerType==='touch'}; if(!geste.stop) ouvrePal();
    });
    o.addEventListener('pointermove', function(e){
      if(!geste || e.pointerId!==geste.id || geste.stop || geste.annule) return;
      if(!geste.loin){ if(Math.hypot(e.clientX-geste.x, e.clientY-geste.y)<14 || Math.hypot(e.clientX-G.x, e.clientY-G.y)<G.ri-8) return; geste.loin=true; }
      var i=secteur(e.clientX-G.x, G.y-e.clientY, true); if(i!==visee) vise(i);
    });
    function lache(e){
      if(!geste || e.pointerId!==geste.id) return; var g=geste; geste=null; finGeste=e.timeStamp||performance.now(); clearTimeout(tTenu); o._ckd=g.doigt;
      if(g.annule) return;   /* fermée au clavier pendant l'appui */
      if(e.type!=='pointerup'){ fermePal(); return; }   /* geste interrompu : rien n'est choisi */
      if(g.stop){ if(filmeEn()) BPO_film.finPromenade(true); suisFilm(); }
      else if(g.loin){ if(visee>=0) choisit(visee); else fermePal(); }
      else if(ouvertePal()) vise(-1);   /* simple appui : la palette reste ouverte */
    }
    ['pointerup','pointercancel','lostpointercapture'].forEach(function(n){ o.addEventListener(n, lache); });
    window.addEventListener('blur', function(){ if(geste) lache({type:'blur', pointerId:geste.id}); });
    /* le clic qui suit un geste est déjà traité : arrêté ici, il ne fait pas redessiner toute la vue (une demi-seconde sur un objet) pendant que l'éventail s'ouvre */
    window.addEventListener('click', function(e){ if(e.detail && (o.contains(e.target) ? e.timeStamp-finGeste<700 : PAL.contains(e.target))) e.stopImmediatePropagation(); }, true);
    o.onclick=function(){   /* clavier et lecteurs d'écran */
      if(filmeEn()){ BPO_film.finPromenade(true); suisFilm(); } else ouvrePal(true); };
    o.addEventListener('keydown', function(e){ if(!ouvertePal() && !filmeEn() && (e.key==='ArrowUp' || e.key==='ArrowDown')){ e.preventDefault(); e.stopPropagation(); ouvrePal(true); } });
    o.addEventListener('contextmenu', function(e){ e.preventDefault(); if(!geste && !filmeEn() && !(o._ckd && e.timeStamp-finGeste<700)) ouvrePal(); });   /* Windows envoie ce clic droit après un appui long au doigt */
    /* pas de clic fabriqué par le navigateur après un toucher : il tomberait sur ce qui a pris la place */
    sansClic(o);
  }
  function ouvertePal(){ return R.classList.contains('ck-pal'); }
  function angle(i){ return 180-G.pas*(i+.5); }   /* de gauche à droite */
  /* un quartier aux coins arrondis, séparé de ses voisins par un jour constant */
  function quartier(a0, a1){
    var ri=G.ri, re=G.re, j=2.5, c=11, k=6, P=function(d,a){ return (G.x+d*Math.cos(a)).toFixed(2)+' '+(G.y-d*Math.sin(a)).toFixed(2); }; a0*=RAD; a1*=RAD;
    var oe=Math.asin((j+c)/(re-c)), de=Math.sqrt((re-c)*(re-c)-(j+c)*(j+c)), te=Math.atan2(j,de), he=Math.hypot(j,de), oi=Math.asin((j+k)/(ri+k)), di=Math.sqrt((ri+k)*(ri+k)-(j+k)*(j+k)), ti=Math.atan2(j,di), hi=Math.hypot(j,di);
    return 'M'+P(hi,a0+ti)+'L'+P(he,a0+te)+'A'+c+' '+c+' 0 0 0 '+P(re,a0+oe)+'A'+re+' '+re+' 0 0 0 '+P(re,a1-oe)+'A'+c+' '+c+' 0 0 0 '+P(he,a1-te)+'L'+P(hi,a1-ti)+'A'+k+' '+k+' 0 0 0 '+P(ri,a1-oi)+'A'+ri+' '+ri+' 0 0 1 '+P(ri,a0+oi)+'A'+k+' '+k+' 0 0 0 '+P(hi,a0+ti)+'Z';
  }
  function place(){
    var v=el('vp').getBoundingClientRect(), b=lOeil().getBoundingClientRect(), n=VUS.length, rm, e, r, leg=PAL.lastChild;
    G.ri=Math.round(b.width*.705); r=G.ri-6; G.x=b.left+b.width/2; G.y=b.top+b.height/2; G.re=Math.max(150, Math.min(224, v.width/2-12, G.y-v.top-76)); G.pas=180/n;
    VUS.forEach(function(c, i){ var a=angle(i), q=QUA[i], x=ITE[i], bout=i===0 || i===n-1; rm=G.ri+(G.re-G.ri)*(bout || n<5 ? .56 : i===DEM ? .62 : .68);
      q.setAttribute('d', quartier(a-G.pas/2, a+G.pas/2)); q.style.transformOrigin=G.x+'px '+G.y+'px'; q.style.setProperty('--de', (a-90)+'deg');
      x.style.width=(bout?92:n<5?76:66)+'px'; x.style.left=G.x+rm*Math.cos(a*RAD)+'px'; x.style.top=G.y-rm*Math.sin(a*RAD)+'px'; });   /* aux deux bouts, le quartier est couché : plus de largeur pour le nom ; penché, il faut s'éloigner de l'œil (mesuré dans les 19 langues) */
    e=(G.pas/2-7)*RAD; FLE.setAttribute('d', 'M'+(G.x-r*Math.sin(e))+' '+(G.y-r*Math.cos(e))+'A'+r+' '+r+' 0 0 1 '+(G.x+r*Math.sin(e))+' '+(G.y-r*Math.cos(e))); FLE.style.transformOrigin=G.x+'px '+G.y+'px';
    [].forEach.call(D.querySelectorAll('#vp>.vp-btn,#vp>.sig,#vp>.dims,#northRose,#bpoCredits,#bpo-hanim'), function(x){ var r=x.getBoundingClientRect(); classe(x,'ck-sous', r.width>0 && Math.hypot(Math.max(r.left-G.x, 0, G.x-r.right), Math.max(r.top-G.y, 0, G.y-r.bottom))<G.re+4); });
    leg.style.left=G.x+'px'; leg.style.top=G.y-G.re-10+'px'; leg.style.maxWidth=Math.min(420, v.width-24)+'px'; if(telOn()) VUS.forEach(serre);
  }
  function serre(c, i){
    var t=ITE[i].lastChild, g=D.createRange(), p=PAL.firstChild.createSVGPoint(), k; g.selectNodeContents(t);
    for(k=0;k<5;k++){ t.style.fontSize=k?1-k*.06+'em':'';
      if(![].some.call(g.getClientRects(), function(r){ return [r.left+1,r.right-1].some(function(x){ return [r.top+1,r.bottom-1].some(function(y){ p.x=x; p.y=y; return !QUA[i].isPointInFill(p); }); }); })) return; }
  }
  /* le choix visé depuis le centre de l'œil (dy vers le haut). Appui gardé : seule la direction compte, aussi loin qu'on aille */
  function secteur(dx, dy, tenu){
    var d=Math.hypot(dx,dy), e=90-Math.atan2(dy,dx)/RAD, n=VUS.length; if(e>180) e-=360;
    if(d<G.ri-8 || (!tenu && d>G.re+6) || Math.abs(e)>(tenu?120:91)) return -1;
    return Math.max(0, Math.min(n-1, Math.floor(e/G.pas+n/2)));
  }
  function legende(k){ LEG.forEach(function(x, i){ x.hidden=i!==k; }); }
  function vise(i){
    var c=VUS[i], a=angle(i)*RAD, o=lOeil(), n=VUS.length; visee=i;
    ITE.forEach(function(b, k){ classe(b,'ck-v',k===i); classe(QUA[k],'ck-v',k===i); b.tabIndex=k===(i<0?DEM:i)?0:-1; });
    o.style.setProperty('--ckpx', c?7*Math.cos(a)+'px':'0px'); o.style.setProperty('--ckpy', c?-7*Math.sin(a)+'px':'0px');
    classe(FLE,'ck-v',!!c && !c.non); if(c) FLE.style.transform='rotate('+(90-angle(i))+'deg)';
    classe(PAL,'ck-sur',!!c && !c.non); legende(c ? i : geste && geste.tenu ? 6 : 5);
  }
  function ouvrePal(clavier){
    if(ouvertePal() || !lOeil().offsetWidth) return; if(telOn()) TELE.ferme(); clearTimeout(tPart); PAL.classList.remove('ck-part'); oeil(false); VUS=palette();
    clique('gsIntro'); clique('gsTribute'); lOeil().dispatchEvent(new MouseEvent('mousedown',{bubbles:true}));   /* l'accueil rejoué au changement de langue s'efface ; les petits menus ouverts aussi, comme à tout appui ailleurs */
    ITE.forEach(function(b, i){ var c=VUS[i], x=LEG[i]; b.hidden=!c; QUA[i].style.display=c?'':'none'; if(!c) return;
      if(b.lastChild._ckw!==c.n){ mot(b.lastChild,c.n); mot(x.firstChild,c.n); } if(x.lastChild._ckw!==(c.non||c.d)) mot(x.lastChild,c.non||c.d);
      classe(b,'ck-non',!!c.non); classe(QUA[i],'ck-non',!!c.non); b.setAttribute('aria-disabled', String(!!c.non)); });
    place(); vise(-1); void PAL.offsetWidth; classe(R,'ck-pal',true); lOeil().setAttribute('aria-expanded','true');
    if(clavier) foyer(DEM); else if(geste) tTenu=setTimeout(function(){ if(geste){ geste.tenu=true; if(visee<0) vise(-1); } }, 350);   /* l'appui dure : on peut glisser */
  }
  function fermePal(choisi){
    if(!ouvertePal()) return; var o=lOeil() || TELE.oeil; if(geste) geste.annule=true; clearTimeout(tTenu); classe(R,'ck-pal',false); o.setAttribute('aria-expanded','false');
    o.style.setProperty('--ckpx','0px'); o.style.setProperty('--ckpy','0px'); classe(FLE,'ck-v',false);
    if(choisi>=0){ PAL.classList.add('ck-part'); tPart=setTimeout(function(){ PAL.classList.remove('ck-part'); }, 340); }
    o.focus({preventScroll:true});
  }
  function choisit(i){ var c=VUS[i]; if(c.non){ vise(i); return; } fermePal(i); if(c.vite) c.f(); else setTimeout(c.f, 300); }   /* une boîte du navigateur ou un rendu fige l'image : la palette s'efface avant */
  function foyer(i){ vise(i); ITE[i].focus({preventScroll:true}); }
  function touchePal(e){   /* palette ouverte, le clavier est à elle : ni les outils ni la sélection de la scène ne le reçoivent */
    if(PAL) classe(lOeil(),'ck-nu',false); if(!ouvertePal() || e.ctrlKey || e.metaKey || e.altKey) return; var k=e.key, n=VUS.length;
    if(k==='Tab'){ fermePal(); return; }   /* le foyer est rendu à l'œil, la tabulation repart de lui */
    e.stopImmediatePropagation();
    if(k==='Escape') fermePal();
    else if(k==='ArrowRight' || k==='ArrowDown') foyer(visee<0 ? DEM : (visee+1)%n);
    else if(k==='ArrowLeft' || k==='ArrowUp') foyer(visee<0 ? DEM : (visee+n-1)%n);
    else if(k==='Home') foyer(0); else if(k==='End') foyer(n-1);
    else if(k==='Enter' || k===' '){ if(!e.repeat && visee>=0) choisit(visee); }
    else return;
    e.preventDefault();
  }

  /* LES VALEURS : ce que le modèle construit publie. [libellé, valeur, section à ouvrir] ; gauche puis droite, null = rien à dire. */
  var S_DIM=[/^Emprise/,/^Dimensions/,/^Baie \(tableau\)/,/^Gabarit/,/^Plan & pente/,/^Tracé/,/^Type & capacité/,/^Section/,/^Appareil/,/^Volume/], S_NIV=[/^Niveaux/];
  function enveloppe(){   /* la géométrie elle-même */
    var a=[1e9,1e9,1e9], z=[-1e9,-1e9,-1e9]; (FC||[]).forEach(function(f){ (f.verts||[]).forEach(function(q){ for(var i=0;i<3;i++){ if(q[i]<a[i]) a[i]=q[i]; if(q[i]>z[i]) z[i]=q[i]; } }); });
    return z[0]<a[0] ? null : {w:z[0]-a[0], h:z[1]-a[1], d:z[2]-a[2]};
  }
  function cotes(){
    if(MODE==='quadripod'){ var o=(window.TEX_OBJECTS && TEX_OBJECTS[AL_PRODUCT]) || (window.WEBGL_OBJECTS && WEBGL_OBJECTS[AL_PRODUCT]), m=o && o.meta && o.meta.dim; return m ? {w:m[0], h:m[1], d:m[2]} : null; }
    if(MODE==='immeuble' && IMM_INFO && IMM_INFO.roofTop>0) return {w:DIMS.w, h:IMM_INFO.roofTop, d:DIMS.d};   /* du sol au faîte, comme la cote dessinée ; DIMS.h compte aussi la dalle basse */
    if(MODE==='cuisine') return enveloppe();   /* DIMS y porte une marge de cadrage et ignore le retour en L */
    if(MODE==='terrain' && !(FC && FC.length)) return null;   /* pas encore de relevé : DIMS n'est qu'une attente */
    return DIMS;
  }
  function paire(a, b){ var x=fmtLen(a), y=fmtLen(b), u=/ ([a-z]+)$/.exec(x); return (u && y.slice(-u[0].length)===u[0] ? x.slice(0,-u[0].length) : x)+' × '+y; }
  function valeurs(){
    if(MODE==='scene') return [null, ['Éléments', String((SCENE.instances||[]).length), [/^Éléments de la scène/]], ['Lampes', String((SCENE.lights||[]).length), [/^Lampes/]], null];
    var c=cotes(), v=function(m){ return c ? fmtLen(m) : '—'; }, e, h, aire=(OBJ_AREA_MODE===MODE && OBJ_AREA>0) ? OBJ_AREA : 0; c=c||null;
    e=['Emprise', c?paire(c.w,c.d):'—', S_DIM]; h=['Hauteur', c?v(c.h):'—', S_DIM];
    if(MODE==='immeuble') return [e, ['Surface de plancher', fmtArea(IMM_FLOOR_TOTAL), [/^Surface/,/^Site et métrés/]], ['Niveaux', String(PIM.nFloors), S_NIV], ['Hauteur', h[1], S_NIV]];
    if(MODE==='piscine' && PISCINE_Q) return [e, ['Plan d\u2019eau', fmtArea(PISCINE_Q.surf), S_DIM], ['Volume d\u2019eau', (Math.round(PISCINE_Q.vol*10)/10).toString().replace('.',',')+' m³', [/^Profondeur/]], ['Profondeur', fmtLen(c.h-0.1), [/^Profondeur/]]];
    if(MODE==='cloture' && CLOTURE_Q) return [e, ['Linéaire', fmtLen(CLOTURE_Q.ml), [/^Tracé/]], h, null];
    if(aire && MODE!=='claustra') return [e, ['Surface', fmtArea(aire), S_DIM], h, null];
    if(c && Math.min(c.w,c.d)<0.6 && /^(mur|fenetre|porte|volet|murrideau|gardecorps|claustra|ferme|poutre)$/.test(MODE)){   /* objets plans : largeur et épaisseur, pas une emprise */
      var plat=c.d<=c.w; return [['Épaisseur', v(plat?c.d:c.w), S_DIM], [MODE==='poutre'||MODE==='mur'?'Longueur':'Largeur', v(plat?c.w:c.d), S_DIM], h, null]; }
    return [null, e, h, null];
  }
  function bord(){   /* tout de suite, à la fin du geste (les builds imbriqués, scène ou export, sont alors remis en place) : un gros modèle
     fait attendre les minuteries, pas cette lecture ; puis une fois au calme, pour ce qui arrive après */
    if(!pret || !(actif() || telOn())) return;
    if(!mBord){ mBord=true; Promise.resolve().then(function(){ mBord=false; lisBord(); }); }
    if(!tBord) tBord=setTimeout(function(){ tBord=0; lisBord(); }, 120);
  }
  function lisBord(){
    if(pret && telOn()){ var f=el('fab-vitrine'); f=MEP_MODE || (!!f && f.style.display==='block'); suisFilm(); if(f) fermePal(); TELE.maj(f); return; }
    if(!pret || !actif() || !INST.length) return;
    var L, w=el('fab-vitrine'), mur=!!w && w.style.display==='block', r;
    classe(R,'ck-mur',mur); r=mur || MEP_MODE; if(rangee!==null && rangee!==!!r){ rangee=!!r; redessine(); } rangee=!!r;
    suisFilm(); if(r){ oeil(false); fermePal(); return; }
    try{ L=valeurs(); }catch(e){ L=[null,null,null,null]; }
    lisNom();
    INST.forEach(function(x, i){ var v=L[i], s=x.b.firstChild, t=x.b.lastChild; x.b.hidden=!v; if(!v){ x.re=null; return; }
      if(x.fr!==v[0]){ x.fr=v[0]; mot(s, v[0]); } if(t.textContent!==v[1]) t.textContent=v[1];
      x.re=trouve(v[2]) ? v[2] : null; x.b.disabled=!x.re; });
    cale();
  }
  function cale(){   /* les instruments cèdent la place avant que rien ne se touche : ils se serrent (langues aux mots longs), puis les extrêmes partent, puis tous */
    var b=el('ckBord'), k, n; if(!b || !b.offsetWidth) return;
    for(k=0;k<5;k++){ classe(b,'ck-b0',k===1||k===3); classe(b,'ck-b1',k===2||k===3); classe(b,'ck-b2',k===4); n=0; [b.firstChild, b.lastChild].forEach(function(a){ var s=0; [].forEach.call(a.children, function(c){ if(c.offsetWidth) s+=(c===NOM ? 150 : c.offsetWidth)+4; }); n=Math.max(n,s); }); if(2*n+132+24<=b.clientWidth) break; }
    classe(R,'ck-court',k>1);
  }
  /* un instrument ouvre sa section : mêmes en-têtes, mêmes clics que la main */
  function trouve(re){ var T=tetes(), i, j, h=null; for(i=0;i<re.length && !h;i++) T.forEach(function(t){ if(h) return; if(re[i].test(nom(t)) && !interieur(t).some(function(x){ return re[i].test(nom(x)); })){ h={h:t}; return; } interieur(t).forEach(function(x){ if(!h && re[i].test(nom(x))) h={p:t, h:x}; }); }); return h; }
  function va(re){
    if(solo()) ferme(); if(el('app').classList.contains('panelhid')) clique('panelHandle');
    var x=trouve(re); if(!x) return; if(x.p && !estOuverte(x.p)) x.p.click(); if(!estOuverte(x.h)) x.h.click();
    x.h.scrollIntoView({block:'nearest'}); x.h.focus({preventScroll:true});
  }

  function appuie(id, on){ var b=el(id); if(b && b.getAttribute('aria-pressed')!==String(!!on)) b.setAttribute('aria-pressed', String(!!on)); }
  function classe(e, c, on){ if(e && e.classList.contains(c)!==!!on) e.classList.toggle(c, !!on); }
  function etat(){
    if(!bar || !actif()) return;
    if(typeof LANG!=='undefined' && LANG!==langue) redit();
    var on=function(id){ var b=el(id); return !!b && b.classList.contains('on'); }, mep=on('pt-mep');
    appuie('ckObjet', on('pt-params')); appuie('ckScene', on('pt-scene')); classe(el('ckScenes'),'ck-on',on('pt-scene')); appuie('ckMep', mep); classe(R,'ck-mep',mep);
    classe(el('ckUndo'),'ck-rien', el('undoBtn') && el('undoBtn').style.opacity==='0.5'); classe(el('ckRedo'),'ck-rien', el('redoBtn') && el('redoBtn').style.opacity==='0.5');
    suisVolet(); titre(); classe(R,'ck-plie',el('app').classList.contains('panelhid')); bord();
    if(typeof LAYOUT!=='undefined'){ var q=(LAYOUT==='quad'), x=q?'quad':(SINGLEVIEW||'persp'), ov=el('viewOverlay'); if(el('ckVue').value!==x) el('ckVue').value=x; classe(R,'ck-quad',q); classe(ov,'ck-vide',!q && ov && ov.children.length<3); }
    /* rendu : les libellés sont ceux du bandeau, déjà traduits */
    var bb=D.querySelectorAll('#render-banner button'), r=el('ckRendu'), i, sig='';
    if(typeof RENDERS!=='undefined' && bb.length===RENDERS.length+1){
      for(i=1;i<bb.length;i++) sig+=bb[i].textContent+'|';
      if(r._sig!==sig){ r._sig=sig; r.innerHTML=''; for(i=0;i<=RENDERS.length;i++){ var o=D.createElement('option'); o.value=i?RENDERS[i-1].id:'webgl'; o.textContent=i?bb[i].textContent:'WebGL'; r.appendChild(o); } }
      var trait=(RENDER==='hidden' || RENDER==='wire'), y=(ENGINE==='webgl' && !trait)?'webgl':RENDER; if(r.value!==y) r.value=y;
    }
  }
  function rendu(id){
    var bb=D.querySelectorAll('#render-banner button'), i;
    if(id==='webgl'){
      if(RENDER==='hidden' || RENDER==='wire') bb[1].click();   /* dessin au trait : toujours logiciel ; on repasse par « Lissé » */
      if(ENGINE!=='webgl') D.querySelector('#webgl-bar button').click();
    } else {
      if(ENGINE==='webgl') bb[0].click();
      for(i=0;i<RENDERS.length;i++) if(RENDERS[i].id===id) D.querySelectorAll('#render-banner button')[i+1].click();
    }
    etat();
  }
  /* ---- scènes enregistrées : le menu déroulant du bouton Scène (AL, 02/01/2027) -------------------------------------------
     La liste est relue à chaque ouverture (scnLoad, scnFoldLoad : celles du panneau Scène) et rangée comme lui, par dossiers ;
     une scène s'ouvre par scnOuvre, la fonction du panneau. Les noms sont des textes saisis : data-nom (bpoNomMarque), jamais
     traduits mot à mot. Le menu n'existe que dans la barre du Cockpit. */
  function listeScenes(){
    var S=[], F=[], out=[], vus={};
    try{ S=scnLoad()||[]; F=scnFoldLoad()||[]; }catch(e){}
    var pid=function(p){ return p && F.some(function(d){ return d.id===p; }) ? p : null; };
    (function niveau(id, prof){ if(prof>30) return;
      F.filter(function(f){ return pid(f.parent)===id; }).forEach(function(f){ var n=out.length; out.push({dossier:String(f.name||''), prof:prof}); niveau(f.id, prof+1); if(out.length===n+1) out.pop(); });   /* dossier vide : pas montré */
      S.filter(function(s){ return pid(s.parent)===id; }).forEach(function(s){ vus[s.id]=1; out.push({sc:s, prof:prof}); });
    })(null, 0);
    S.forEach(function(s){ if(!vus[s.id]) out.push({sc:s, prof:0}); });   /* dossiers qui se contiennent l'un l'autre : la scène reste atteignable */
    return out;
  }
  function nomSaisi(e, t){ e.textContent=t; if(typeof bpoNomMarque==='function') bpoNomMarque(e); else e.setAttribute('data-nom',''); return e; }
  function peintScenes(m){
    var L=listeScenes(), cur=(typeof SCN_CUR!=='undefined' && SCN_CUR) || null, t=D.createElement('div'), ouvrir=dit("Charger (remplace l'assemblage courant)");
    m.textContent=''; m.setAttribute('aria-label', dit('Scènes enregistrées'));
    t.className='ck-st'; t.textContent=dit('Scènes enregistrées'); m.appendChild(t);
    if(!L.length){ var v=D.createElement('div'); v.className='ck-sv'; v.textContent=dit('Aucune scène enregistrée.'); m.appendChild(v); return; }
    L.forEach(function(x){
      var pas=(10+14*x.prof)+'px';
      if(!x.sc){ var d=D.createElement('div'); d.className='ck-sd'; d.style.paddingInlineStart=pas; m.appendChild(nomSaisi(d, x.dossier)); return; }
      var s=x.sc, b=D.createElement('button'), q=D.createElement('span');
      b.type='button'; b.setAttribute('role','menuitem'); b.style.paddingInlineStart=pas; b.title=ouvrir;
      if(s.id===cur) b.setAttribute('aria-current','true');
      q.className='ck-sq'; q.textContent=String(s.instances ? s.instances.length : 0);
      b.appendChild(nomSaisi(D.createElement('span'), String(s.name||''))).className='ck-sn'; b.appendChild(q);
      b.onclick=function(){ ouvreScene(s.id); };
      m.appendChild(b);
    });
  }
  function scenes(on){
    var m=el('ckScn'), b=el('ckScenes'); if(!m || !b) return;
    on=!!on; if(on===!m.hidden) return;
    if(on){ menu(false); peintScenes(m); }
    m.hidden=!on; b.setAttribute('aria-expanded', String(on)); classe(R,'ck-scn',on);
    if(on){ var c=m.querySelector('[aria-current="true"]') || m.querySelector('button'); if(c) c.focus(); }
  }
  function ouvreScene(id){
    var trouve=function(){ try{ return scnLoad().filter(function(x){ return x.id===id; })[0] || null; }catch(e){ return null; } };
    scenes(false);
    if(!trouve() || typeof scnOuvre!=='function') return;
    if((typeof MEP_MODE!=='undefined' && MEP_MODE) || MODE!=='scene') clique('pt-scene');   /* depuis Objet ou Mise en page : on passe à la scène, puis on l'ouvre */
    var sc=trouve(); if(sc && MODE==='scene') scnOuvre(sc);
    var b=el('ckScene'); if(b) b.focus();
  }
  function construitScenes(){
    var b=el('ckScenes'), m=D.createElement('div'); if(!b) return;
    m.id='ckScn'; m.hidden=true; m.setAttribute('role','menu'); b.parentNode.appendChild(m);
    nomme(b,'Scènes enregistrées'); b.setAttribute('aria-haspopup','menu'); b.setAttribute('aria-controls','ckScn'); b.setAttribute('aria-expanded','false');
    D.addEventListener('pointerdown', function(e){ if(m.hidden) return; if(!(e.target.closest && e.target.closest('#ckScn,#ckScenes'))) scenes(false); }, true);
    D.addEventListener('keydown', function(e){
      if(m.hidden) return;
      if(e.key==='Escape'){ scenes(false); b.focus(); e.preventDefault(); return; }
      if(e.key==='Tab'){ scenes(false); return; }
      var k={ArrowDown:1, ArrowUp:-1, Home:-9, End:9}[e.key], B=[].slice.call(m.querySelectorAll('button')), i; if(!k || !B.length) return;
      i=B.indexOf(D.activeElement); i = k===-9 ? 0 : k===9 ? B.length-1 : i<0 ? (k>0 ? 0 : B.length-1) : (i+k+B.length)%B.length;
      B[i].focus(); e.preventDefault();
    });
  }
  function menu(on){ if(on) scenes(false); classe(R,'ck-menu',on); var b=el('ckMenu'); if(b) b.setAttribute('aria-expanded', String(!!on)); }
  function seule(on){ menu(false); classe(R,'ck-seule',on); appuie('ckSeule',on); var b=el('ckSeule'); if(b){ nomme(b, on?'Quitter la vue seule':'Vue seule'); } redessine(); }

  /* Nuit ou Studio : mêmes classes et mêmes drapeaux que applyPrefs, sans toucher à PREFS */
  function theme(){
    var clair=(ST.theme==='studio'), b=el('ckTheme'); classe(R,'ck-studio',clair);
    if(b){ b.lastChild.textContent=clair?'Studio':'Nuit'; nomme(b, clair?'Passer en Nuit':'Passer en Studio', ['title']); }
    if(!pret) return;
    UILIGHT=clair; UIKRAFT=false; UIMETAL=false;
    [R, D.body].forEach(function(e){ classe(e,'light',clair); ['kraft','metal','boisclair','boisfonce'].forEach(function(c){ classe(e,c,false); }); });
    peint();
  }
  function rendTheme(){   /* retour au classique : le thème des Préférences, ou celui d'origine (sombre) */
    if(!pret) return;
    if(PREFS.theme){ prefsOrig(); return; }
    UILIGHT=false; UIKRAFT=false; UIMETAL=false; [R, D.body].forEach(function(e){ ['light','kraft','metal','boisclair','boisfonce'].forEach(function(c){ classe(e,c,false); }); });
  }
  var prefsOrig=null;
  function peint(){ try{ DIRTY=true; if(WGL.gl && (WGL.gActive || WGL.txActive)) WGL.render(); }catch(e){} }
  /* LA VUE N'EST JAMAIS NOIRE APRÈS UNE BASCULE : le canevas WebGL retaillé se vide, et personne ne le repeint si la caméra a été
     réglée à la main. On le retaille et on le repeint, une fois la grille posée. */
  function redessine(){
    if(!pret) return;
    R.classList.add('ck-fige');
    var f=function(){ try{ window.dispatchEvent(new Event('resize')); }catch(e){} try{ if(WGL.gl && (WGL.gActive || WGL.txActive)) WGL.resize(); }catch(e){} peint(); if(typeof MEP_MODE!=='undefined' && MEP_MODE){ try{ renderPaperSpace(); }catch(e){} } etat(); };
    f(); setTimeout(f,60); setTimeout(function(){ R.classList.remove('ck-fige'); f(); },380);
  }
  function biblio(plie){   /* repli de séance : l'application la rouvre d'elle-même à chaque chargement */
    var ouverte=el('app').classList.contains('libdock');
    if(plie && ouverte){ clique('libHandle'); libPliee=true; } else if(!plie && libPliee){ if(!ouverte) clique('libHandle'); libPliee=false; }
  }
  /* pose ou retire la classe selon le choix gardé et la place disponible */
  function ajuste(){
    var v=!!ST.on && possible(); if(v===actif()) return;
    if(v) construit();
    R.classList.toggle('cockpit', v);
    if(!v){ if(PAL) fermePal(); ['ck-menu','ck-seule','ck-mep','ck-quad','ck-studio','ck-volet','ck-solo','ck-plie','ck-oeil','ck-mur','ck-court','ck-filme'].forEach(function(c){ classe(R,c,false); }); classe(el('viewOverlay'),'ck-vide',false); appuie('ckSeule',false); rendTheme(); }
    else theme();
    if(pret){ biblio(v); entre(v); } else if(v) pose(window.innerWidth<1240?'':'batiment');
    etat(); redessine();
  }
  function entre(v){   /* à l'arrivée, le volet de l'objet courant ; au retour, la liste de l'interface classique */
    if(v){ pose(window.innerWidth<1240?'':famille()); sections(); } else { V=''; R.removeAttribute('data-ckv'); deshabille(); }
    if(SEARCH) _clearSearch(); buildCatList();
  }
  function bascule(on){ ST.on=on?1:0; garde(); ajuste(); if(TELE) TELE.regle(); var p=el('prefsPanel'); if(p && p.style.display==='block') prefsUI(); }

  /* une ligne dans Préférences, sous « Thème » (appelée par prefsUI) */
  function prefs(p, ligneTheme){
    if(!possible() && !telPeut()) return;
    var on=actif() || telOn(), d=D.createElement('div'), s=D.createElement('span'), b=D.createElement('button');
    if(on && ligneTheme) ligneTheme.style.display='none';   /* le Cockpit n'a que Nuit et Studio, dans sa barre */
    d.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:8px;margin:7px 0;font-size:12px;';
    s.textContent='Cockpit'; s.style.opacity='.9'; b.type='button'; b.id='ckPref'; b.textContent=on?'Activé':'Activer'; b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label','Cockpit');
    b.style.cssText='font-size:11px;padding:5px 12px;border-radius:5px;border:1px solid #3a4653;cursor:pointer;background:'+(on?'#ff8a3d':'#232a34')+';color:'+(on?'#141821':'#cdd6e0')+';';
    b.onclick=function(){ bascule(!on); };
    d.appendChild(s); d.appendChild(b); p.appendChild(d);
  }

  function demarre(){
    if(pret) return; pret=true;
    if(typeof buildCatList==='function'){ var liste=buildCatList; window.buildCatList=function(){ var b=BRANCH; if(actif() && V && V!=='biblio') BRANCH=brancheDe(V); try{ return liste.apply(this, arguments); } finally{ BRANCH=b; } }; }
    if(typeof applyPrefs==='function'){ prefsOrig=applyPrefs; window.applyPrefs=function(){ prefsOrig.apply(this, arguments); if(actif() || telOn()) theme(); }; }
    ['build','updateDims','fabWall','buildSceneUI'].forEach(function(n){ var f=window[n]; if(typeof f==='function') window[n]=function(){ try{ return f.apply(this, arguments); } finally{ bord(); } }; });
    if(actif()){ theme(); biblio(true); entre(true); etat(); redessine(); } else { ajuste(); if(telOn()){ theme(); bord(); } }
  }
  window.BPO_COCKPIT={prefs:prefs, bascule:bascule, actif:actif, telephone:telephone};
  if(ST.on) ajuste();   /* avant le premier affichage : pas d'éclair de l'ancienne disposition */
  /* toujours suivi : une page ouverte étroite, donc en classique, passe au Cockpit quand on l'élargit */
  window.addEventListener('keydown', touchePal, true);   /* posé avant les écouteurs de l'application : il passe le premier */
  window.addEventListener('resize', ajuste); new MutationObserver(ajuste).observe(R, {attributes:true, attributeFilter:['class']});
  if(D.readyState==='loading') D.addEventListener('DOMContentLoaded', demarre); else demarre();
})();
