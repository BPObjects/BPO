/* ============================================================================
   bpo-cockpit.js : le Cockpit, disposition activable de BPO (étape 3, 27/12/2026)
   ----------------------------------------------------------------------------
   Actif seulement quand <html> porte la classe `cockpit` : Préférences, « Cockpit (essai) ». Sans elle, ce module n'ajoute rien
   à la page. Jamais sur téléphone (html.tel), sous 900 px de large, ni dans l'ancien moteur (BPO_OLD_ENGINE).
   Il HABILLE l'existant : aucun élément de l'application n'est déplacé ni renommé. Les boutons de la barre du haut cliquent les
   boutons d'origine (masqués par le style) et lisent leur état ; le menu EST #langbar, montré autrement.
   GAUCHE (étape 2) : un rail de cinq entrées ouvre un volet unique, qui est #sidebar (catalogue) ou #libPanel (bibliothèque).
   Parcourir ne change pas l'objet : buildCatList est rappelé avec la branche du volet, et BRANCH ne bascule qu'au vrai choix.
   Le volet se referme après le choix, sauf punaise.
   DROITE (étape 3) : une section ouverte à la fois, à chaque niveau ; une section fermée montre ses valeurs principales.
   Aucun réglage n'est déplacé ni recréé : les en-têtes de l'application sont cliqués à notre place, et les étiquettes des
   panneaux à plat (clôture, mur, dalle, chiffrage...) sont marquées avec ce qui les suit. Le résumé ne fait que lire.
   Choix gardé à part, clé BPO_UI {on, theme, pin} : PREFS (thème, couleurs) n'est jamais modifié.
   Un seul nom global : BPO_COCKPIT.
   ============================================================================ */
(function(){
  'use strict';
  var R=document.documentElement, D=document, ST={on:0, theme:'nuit', pin:0}, pret=false, bar=null, libPliee=false, V='';   /* V : volet ouvert, '' ou une entrée de FAM */
  var FAM=[['batiment','Bâtiment','<path d="M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3"/>'],['construction','Construction','<path d="M3 6h18v12H3zM3 10h18M3 14h18M9 6v4M15 10v4M9 14v4"/>'],['mobilier','Mobilier','<path d="M7 3v10h10M7 13v8M17 13v8M7 8h8v5"/>'],['marques','Marques','<path d="M12 3 21 12l-9 9-9-9zM12 8v8M8 12h8"/>'],['biblio','Ma bibliothèque','<path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l4-1 1 15-4 1z"/>']];
  try{ var s0=JSON.parse(localStorage.getItem('BPO_UI')||'null'); if(s0){ ST.on=s0.on?1:0; ST.theme=(s0.theme==='studio')?'studio':'nuit'; ST.pin=s0.pin?1:0; } }catch(e){}
  function garde(){ try{ localStorage.setItem('BPO_UI', JSON.stringify(ST)); }catch(e){} }
  function el(id){ return D.getElementById(id); }
  function possible(){ return !window.BPO_OLD_ENGINE && !R.classList.contains('tel') && window.innerWidth>=900 && !!el('app'); }
  function actif(){ return R.classList.contains('cockpit'); }

  var CSS=[
  /* couleurs, posées sur les variables de l'application */
  'html.cockpit,html.cockpit body{--bg:#050506!important;--pn:#101114!important;--p2:#1b1d20!important;--ln:rgba(255,255,255,.14)!important;--tx:#f4f4f1!important;--dm:#a6a8ab!important;--am:#ff8a3d!important;--cy:#f4f4f1!important;--ckSur:#1c0d02}',
  'html.cockpit.ck-studio,html.cockpit.ck-studio body{--bg:#e9e9e5!important;--pn:#fbfbf9!important;--p2:#efefeb!important;--ln:rgba(10,12,16,.17)!important;--tx:#111214!important;--dm:#55585d!important;--am:#a84808!important;--cy:#111214!important;--ckSur:#fff}',
  'html.cockpit body{background-image:none!important;background-color:var(--bg)!important}',
  /* grille */
  'html.cockpit #app{grid-template-rows:52px 1fr!important}',
  'html.cockpit #app:not(.panelhid){--panelw:320px}',
  'html.cockpit #app{--ckv:0px;grid-template-columns:104px var(--ckv) minmax(0,1fr) var(--savew,0px) var(--panelw,320px)!important}',
  'html.cockpit.ck-volet #app{--ckv:296px}',
  /* sous 1240 px, un seul volet à la fois */
  'html.cockpit.ck-solo #app{--panelw:0px!important}',
  'html.cockpit.ck-solo #panel,html.cockpit.ck-solo #panelHandle,html.cockpit.ck-solo #ckPin{display:none!important}',
  /* rail et volet */
  '#ckRail,#ckTitre{display:none}',
  'html.cockpit #ckRail{display:flex;grid-column:1;grid-row:2;flex-direction:column;justify-content:center;gap:4px;padding:6px;background:var(--pn);border-inline-end:1px solid var(--ln);overflow-y:auto;min-height:0}',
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
  'html.cockpit[data-ckv="batiment"] #cat-list>[data-grp="batiment"]+.grp-bd,html.cockpit[data-ckv="construction"] #cat-list>[data-grp="construction"]+.grp-bd,html.cockpit[data-ckv="mobilier"] #cat-list>[data-grp="mobilier"]+.grp-bd{display:flex!important;flex-direction:column;gap:3px}',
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
  'html.cockpit #bpoPromptBar{left:var(--ckx,50%)!important;width:min(560px,var(--ckw,86vw))!important;box-sizing:border-box}',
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
  'html.cockpit #ckBar{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px;flex:1;min-width:0}',
  '#ckBar .ck-g,#ckBar .ck-c,#ckBar .ck-d{display:flex;align-items:center;gap:4px;min-width:0}',
  '#ckBar .ck-d{justify-content:flex-end}',
  '#ckBar .ck-m{font:500 21px/1 Jost,Futura,"Century Gothic",system-ui,sans-serif;letter-spacing:.2em;margin-inline-end:14px;color:var(--tx)}',
  '#ckBar button,#ckBar select{font:500 13px/1 system-ui,sans-serif;height:34px;min-width:34px;padding:0 10px;border:1px solid transparent;border-radius:7px;background:none;color:var(--dm);cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;gap:7px}',
  '#ckBar select{background:var(--p2);color:var(--tx);border-color:var(--ln);padding:0 8px;max-width:148px}',
  '#ckBar select option{background:var(--pn);color:var(--tx)}',
  '#ckBar button:hover,#ckBar select:hover{color:var(--tx);background:var(--p2)}',
  '#ckBar button[aria-pressed="true"],#ckBar button[aria-expanded="true"]{color:var(--tx);background:var(--p2)}',
  '#ckBar .ck-g button[aria-pressed="true"]{background:none;border-radius:0;box-shadow:inset 0 -2px 0 var(--am)}',
  '#ckBar button.ck-rien{opacity:.45}',
  '#ckBar svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;flex:none}',
  'html.ck-mep #ckBar .ck-c{visibility:hidden}',
  '@media(max-width:1179px){#ckBar .ck-d span{display:none}#ckBar .ck-m{margin-inline-end:4px;letter-spacing:.1em}#ckBar .ck-g button{padding:0 7px}#ckBar select{max-width:118px}}',
  /* phrase de démarrage : une pastille sur la vue, elle barrait les onglets */
  'html.cockpit #majBand{position:fixed!important;top:60px!important;left:var(--ckx,50%)!important;right:auto!important;transform:translateX(-50%)!important;height:auto!important;max-width:min(620px,calc(var(--ckw,60vw) - 250px));white-space:normal!important;padding:6px 14px;border:1px solid var(--ln)!important;border-radius:8px;background:var(--pn)!important}',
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
  'html.ck-seule header{position:absolute;right:0;top:0;height:52px;background:none!important;border:0!important;pointer-events:none}',
  'html.ck-seule #ckBar{display:block}',
  'html.ck-seule #ckSeule{pointer-events:auto;background:var(--pn);border-color:var(--ln);color:var(--tx)}'
  ].join('\n');

  function svg(d){ return '<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>'; }
  function bouton(id, html, titre, f){ var b=D.createElement('button'); b.type='button'; b.id=id; b.innerHTML=html; if(titre) b.title=titre; b.onclick=f; return b; }
  function clique(id){ var b=el(id); if(b) b.click(); }
  function zone(c){ var d=D.createElement('div'); d.className=c; for(var i=1;i<arguments.length;i++) d.appendChild(arguments[i]); return d; }

  function construit(){
    if(bar || !el('app')) return;
    var st=D.createElement('style'); st.id='ckStyle'; st.textContent=CSS; D.head.appendChild(st);
    var hd=D.querySelector('#app>header'), m=D.createElement('div'), v=D.createElement('select'), r=D.createElement('select');
    m.className='ck-m'; m.textContent='BPO';
    v.id='ckVue'; v.title='Vue'; v.setAttribute('aria-label','Vue');
    [['persp','Perspective'],['top','Plan'],['front','Face'],['back','Arrière'],['left','Gauche'],['right','Droite'],['quad','4 vues']].forEach(function(o){ var e=D.createElement('option'); e.value=o[0]; e.textContent=o[1]; v.appendChild(e); });
    v.onchange=function(){ var x=v.value; if(x==='quad') LAYOUT='quad'; else { LAYOUT='single'; SINGLEVIEW=x; } DIRTY=true; try{ updateViewOverlay(); }catch(e){} etat(); };
    r.id='ckRendu'; r.title='Rendu'; r.setAttribute('aria-label','Rendu'); r.onchange=function(){ rendu(r.value); };
    bar=D.createElement('div'); bar.id='ckBar';
    bar.appendChild(zone('ck-g', m, bouton('ckObjet','Objet','',function(){ clique('pt-params'); }), bouton('ckScene','Scène','',function(){ clique('pt-scene'); }), bouton('ckMep','Mise en page','',function(){ clique('pt-mep'); })));
    bar.appendChild(zone('ck-c',
      bouton('ckUndo',svg('<path d="M8 5 4 9l4 4"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),'Annuler (Ctrl+Z)',function(){ clique('undoBtn'); }),
      bouton('ckRedo',svg('<path d="m16 5 4 4-4 4"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>'),'Refaire (Ctrl+Y)',function(){ clique('redoBtn'); }), v, r));
    bar.appendChild(zone('ck-d',
      bouton('ckTheme',svg('<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>')+'<span></span>','',function(){ ST.theme=(ST.theme==='studio')?'nuit':'studio'; garde(); theme(); }),
      bouton('ckSeule',svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>')+'<span>Vue seule</span>','Vue seule',function(){ seule(!R.classList.contains('ck-seule')); }),
      bouton('ckMenu',svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),'Menu',function(){ menu(!R.classList.contains('ck-menu')); })));
    hd.insertBefore(bar, hd.firstChild);
    el('ckMenu').setAttribute('aria-controls','langbar'); el('ckMenu').setAttribute('aria-expanded','false');
    var lb=el('langbar'), c=bouton('ckClassique','Interface classique','',function(){ bascule(false); }); if(lb) lb.appendChild(c);
    if(lb) lb.addEventListener('click', function(e){ if(e.target.closest && e.target.closest('button,a')) menu(false); });
    D.addEventListener('pointerdown', function(e){ if(!R.classList.contains('ck-menu')) return; if(!(e.target.closest && e.target.closest('#langbar,#ckMenu'))) menu(false); }, true);
    D.addEventListener('keydown', function(e){ if(e.key==='Escape' && R.classList.contains('ck-menu')){ menu(false); el('ckMenu').focus(); } });
    construitVolet(); construitReglages();
    /* l'état se lit sur les commandes d'origine ; rien n'est interrogé en boucle */
    var mo=new MutationObserver(etat), a={attributes:true, attributeFilter:['class','style']};
    ['pt-params','pt-scene','pt-mep','undoBtn','redoBtn','app'].forEach(function(id){ if(el(id)) mo.observe(el(id), a); });
    if(el('viewOverlay')) mo.observe(el('viewOverlay'), {childList:true, attributes:true, attributeFilter:['style']});
    ['render-banner','webgl-bar'].forEach(function(id){ if(el(id)) mo.observe(el(id), {childList:true, characterData:true, subtree:true}); });
    new MutationObserver(ajuste).observe(R, {attributes:true, attributeFilter:['class']});
    window.addEventListener('resize', ajuste);
  }
  /* ---- GAUCHE : rail et volet ---------------------------------------------------------------- */
  function construitVolet(){
    var n=D.createElement('nav'), sb=el('sidebar'), t=D.createElement('div'), h=D.createElement('h2'), cl=el('cat-list'), avant=null;
    n.id='ckRail'; n.setAttribute('aria-label','Catalogue');
    FAM.forEach(function(f){ var b=bouton('ckR-'+f[0], svg(f[2])+'<span>'+f[1]+'</span>', '', function(){ ouvre(ouvert(f[0]) ? '' : f[0], f[0]); }); b.setAttribute('aria-controls', f[0]==='biblio'?'libPanel':'sidebar'); b.setAttribute('aria-expanded','false'); n.appendChild(b); });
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
    FAM.forEach(function(f){ var b=el('ckR-'+f[0]), x=String(ouvert(f[0])); if(b && b.getAttribute('aria-expanded')!==x) b.setAttribute('aria-expanded', x); if(f[0]===k && el('ckTitre')) el('ckTitre').firstChild.textContent=f[1]; });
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
  function nom(h){ if(!h._ckn) h._ckn=uiRangeTitre(h); return h._ckn; }   /* lu à la construction, donc en français : une clé stable */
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
    var h=el('ckPT') && el('ckPT').firstChild, c, t; if(!h || !pret) return;
    c=curCat(); t=MEP_MODE ? 'Mise en page' : (MODE==='scene' ? 'Scène' : (MODE==='furn' && FURN.label) || (c && c.label) || '');
    if(h._fr!==t){ h._fr=t; h.textContent=t; }
  }
  /* le résumé : ce que montrent les réglages de la section, sans interroger le modèle */
  function resumes(){
    if(!actif()) return;
    tetes().forEach(function(h){ var c=interieur(h), i, r=''; c.forEach(function(x){ pose_(x, resume(x)); }); if(c.length){ for(i=0;i<c.length && !r;i++) r=resume(c[i]); } else r=resume(h); pose_(h, r); });
  }
  function pose_(h, r){ if(r){ if(h.getAttribute('data-ckr')!==r) h.setAttribute('data-ckr', r); } else h.removeAttribute('data-ckr'); }
  function resume(h){
    if(h.id==='finish-hd' || h.id==='render-hd') return '';
    var C=corps(h), tous=function(s){ var L=[]; C.forEach(function(c){ if(c.matches(s)) L.push(c); L.push.apply(L, c.querySelectorAll(s)); }); return L.filter(function(x){ for(var p=x; p && C.indexOf(p)<0; p=p.parentNode) if(p.style && p.style.display==='none') return false; return true; }); };
    if(h.parentNode.id==='objChiffrageBlk'){ var b=tous('.wall-total b')[0]; return b ? '≈ '+b.textContent.trim() : ''; }
    var lit=function(n){ var f=n.closest('.fld'), l=f && f.querySelector('label'), u=l && l.querySelector('.u'); return l ? {v:n.value.replace('.', LANG==='en'?'.':','), u:u?u.textContent.trim():'', l:(l.firstChild.nodeValue||l.textContent).trim()} : null; };
    var N=tous('.fld input[type=number]').map(lit).filter(function(x){ return x && x.v!==''; }), B=tous('button.on'), S, t;
    if(/^(Dimensions|Emprise|Gabarit)/.test(nom(h)) && N.length>1 && N[0].u===N[1].u && /^(Longueur|Largeur|Portée|Avancée)/.test(N[0].l)) return N.slice(0, N[2] && N[2].u===N[0].u ? 3 : 2).map(function(x){ return x.v; }).join(' × ')+(N[0].u?' '+N[0].u:'');
    if(/^Dimensions/.test(nom(h)) && (S=B.filter(function(x){ return /\d\s*×\s*\d/.test(x.textContent); })[0])) return S.textContent.trim();
    if(/^Dimensions/.test(nom(h)) && N.length) B=[];   /* une cote dit plus que le mode de saisie */
    if(B.length){ S=[].filter.call(B[0].parentNode.children, function(x){ return x.tagName==='BUTTON'; }); t=S.filter(function(x){ return x.classList.contains('on'); });
      if(t.length>1) return t.length+' / '+S.length;
      t=B[0].textContent.replace(/\s+/g,' ').trim(); if(/[A-Za-z0-9\u00C0-\uFFFF]/.test(t)) return t; }
    if(N.length) return N[0].l+' '+N[0].v+(N[0].u?' '+N[0].u:'');
    S=tous('select')[0]; if(S && S.selectedIndex>=0) return S.options[S.selectedIndex].textContent.trim();
    t=tous('.wall-toggle button')[0]; return t ? t.textContent.trim() : '';
  }

  function appuie(id, on){ var b=el(id); if(b && b.getAttribute('aria-pressed')!==String(!!on)) b.setAttribute('aria-pressed', String(!!on)); }
  function classe(e, c, on){ if(e && e.classList.contains(c)!==!!on) e.classList.toggle(c, !!on); }
  function etat(){
    if(!bar || !actif()) return;
    var on=function(id){ var b=el(id); return !!b && b.classList.contains('on'); }, mep=on('pt-mep');
    appuie('ckObjet', on('pt-params')); appuie('ckScene', on('pt-scene')); appuie('ckMep', mep); classe(R,'ck-mep',mep);
    classe(el('ckUndo'),'ck-rien', el('undoBtn') && el('undoBtn').style.opacity==='0.5'); classe(el('ckRedo'),'ck-rien', el('redoBtn') && el('redoBtn').style.opacity==='0.5');
    suisVolet(); titre(); classe(R,'ck-plie',el('app').classList.contains('panelhid'));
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
  function menu(on){ classe(R,'ck-menu',on); var b=el('ckMenu'); if(b) b.setAttribute('aria-expanded', String(!!on)); }
  function seule(on){ menu(false); classe(R,'ck-seule',on); appuie('ckSeule',on); var b=el('ckSeule'); if(b){ var t=on?'Quitter la vue seule':'Vue seule'; b.title=t; b.setAttribute('aria-label',t); } redessine(); }

  /* Nuit ou Studio : mêmes classes et mêmes drapeaux que applyPrefs, sans toucher à PREFS */
  function theme(){
    var clair=(ST.theme==='studio'), b=el('ckTheme'); classe(R,'ck-studio',clair);
    if(b){ b.lastChild.textContent=clair?'Studio':'Nuit'; b.title=clair?'Passer en Nuit':'Passer en Studio'; }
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
    if(!v){ ['ck-menu','ck-seule','ck-mep','ck-quad','ck-studio','ck-volet','ck-solo','ck-plie'].forEach(function(c){ classe(R,c,false); }); classe(el('viewOverlay'),'ck-vide',false); appuie('ckSeule',false); rendTheme(); }
    else theme();
    if(pret){ biblio(v); entre(v); } else if(v) pose(window.innerWidth<1240?'':'batiment');
    etat(); redessine();
  }
  function entre(v){   /* à l'arrivée, le volet de l'objet courant ; au retour, la liste de l'interface classique */
    if(v){ pose(window.innerWidth<1240?'':famille()); sections(); } else { V=''; R.removeAttribute('data-ckv'); deshabille(); }
    if(SEARCH) _clearSearch(); buildCatList();
  }
  function bascule(on){ ST.on=on?1:0; garde(); ajuste(); var p=el('prefsPanel'); if(p && p.style.display==='block') prefsUI(); }

  /* une ligne dans Préférences, sous « Thème » (appelée par prefsUI) */
  function prefs(p, ligneTheme){
    if(!possible()) return;
    var on=actif(), d=D.createElement('div'), s=D.createElement('span'), b=D.createElement('button');
    if(on && ligneTheme) ligneTheme.style.display='none';   /* le Cockpit n'a que Nuit et Studio, dans sa barre */
    d.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:8px;margin:7px 0;font-size:12px;';
    s.textContent='Cockpit (essai)'; s.style.opacity='.9'; b.type='button'; b.id='ckPref'; b.textContent=on?'Activé':'Activer'; b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label','Cockpit (essai)');
    b.style.cssText='font-size:11px;padding:5px 12px;border-radius:5px;border:1px solid #3a4653;cursor:pointer;background:'+(on?'#ff8a3d':'#232a34')+';color:'+(on?'#141821':'#cdd6e0')+';';
    b.onclick=function(){ bascule(!actif()); };
    d.appendChild(s); d.appendChild(b); p.appendChild(d);
  }

  function demarre(){
    if(pret) return; pret=true;
    if(typeof buildCatList==='function'){ var liste=buildCatList; window.buildCatList=function(){ var b=BRANCH; if(actif() && V && V!=='biblio') BRANCH=brancheDe(V); try{ return liste.apply(this, arguments); } finally{ BRANCH=b; } }; }
    if(typeof applyPrefs==='function'){ prefsOrig=applyPrefs; window.applyPrefs=function(){ prefsOrig.apply(this, arguments); if(actif()) theme(); }; }
    if(actif()){ theme(); biblio(true); entre(true); etat(); redessine(); } else ajuste();
  }
  window.BPO_COCKPIT={prefs:prefs, bascule:bascule, actif:actif};
  if(ST.on) ajuste();   /* avant le premier affichage : pas d'éclair de l'ancienne disposition */
  else { window.addEventListener('resize', ajuste); new MutationObserver(ajuste).observe(R, {attributes:true, attributeFilter:['class']}); }
  if(D.readyState==='loading') D.addEventListener('DOMContentLoaded', demarre); else demarre();
})();
