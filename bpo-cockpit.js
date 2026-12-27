/* ============================================================================
   bpo-cockpit.js : le Cockpit, disposition activable de BPO (étape 1, 27/12/2026)
   ----------------------------------------------------------------------------
   Actif seulement quand <html> porte la classe `cockpit` : Préférences, « Cockpit (essai) ». Sans elle, ce module n'ajoute rien
   à la page. Jamais sur téléphone (html.tel), sous 900 px de large, ni dans l'ancien moteur (BPO_OLD_ENGINE).
   Il HABILLE l'existant : aucun élément de l'application n'est déplacé ni renommé. Les boutons de la barre du haut cliquent les
   boutons d'origine (masqués par le style) et lisent leur état ; le menu EST #langbar, montré autrement.
   Choix gardé à part, clé BPO_UI {on, theme} : PREFS (thème, couleurs) n'est jamais modifié.
   Un seul nom global : BPO_COCKPIT.
   ============================================================================ */
(function(){
  'use strict';
  var R=document.documentElement, D=document, ST={on:0, theme:'nuit'}, pret=false, bar=null, libPliee=false;
  try{ var s0=JSON.parse(localStorage.getItem('BPO_UI')||'null'); if(s0){ ST.on=s0.on?1:0; ST.theme=(s0.theme==='studio')?'studio':'nuit'; } }catch(e){}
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
  'html.cockpit #majBand{position:fixed!important;top:60px!important;left:50%!important;right:auto!important;transform:translateX(-50%)!important;height:auto!important;max-width:min(620px,42vw);padding:6px 14px;border:1px solid var(--ln)!important;border-radius:8px;background:var(--pn)!important}',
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
      bouton('ckBib',svg('<path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l4-1 1 15-4 1z"/>')+'<span>Ma bibliothèque</span>','Ma bibliothèque',function(){ clique('libHandle'); setTimeout(etat,30); }),
      bouton('ckTheme',svg('<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>')+'<span></span>','',function(){ ST.theme=(ST.theme==='studio')?'nuit':'studio'; garde(); theme(); }),
      bouton('ckSeule',svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>')+'<span>Vue seule</span>','Vue seule',function(){ seule(!R.classList.contains('ck-seule')); }),
      bouton('ckMenu',svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),'Menu',function(){ menu(!R.classList.contains('ck-menu')); })));
    hd.insertBefore(bar, hd.firstChild);
    el('ckMenu').setAttribute('aria-controls','langbar'); el('ckMenu').setAttribute('aria-expanded','false');
    var lb=el('langbar'), c=bouton('ckClassique','Interface classique','',function(){ bascule(false); }); if(lb) lb.appendChild(c);
    if(lb) lb.addEventListener('click', function(e){ if(e.target.closest && e.target.closest('button,a')) menu(false); });
    D.addEventListener('pointerdown', function(e){ if(!R.classList.contains('ck-menu')) return; if(!(e.target.closest && e.target.closest('#langbar,#ckMenu'))) menu(false); }, true);
    D.addEventListener('keydown', function(e){ if(e.key==='Escape' && R.classList.contains('ck-menu')){ menu(false); el('ckMenu').focus(); } });
    /* l'état se lit sur les commandes d'origine ; rien n'est interrogé en boucle */
    var mo=new MutationObserver(etat), a={attributes:true, attributeFilter:['class','style']};
    ['pt-params','pt-scene','pt-mep','undoBtn','redoBtn','app'].forEach(function(id){ if(el(id)) mo.observe(el(id), a); });
    if(el('viewOverlay')) mo.observe(el('viewOverlay'), {childList:true, attributes:true, attributeFilter:['style']});
    ['render-banner','webgl-bar'].forEach(function(id){ if(el(id)) mo.observe(el(id), {childList:true, characterData:true, subtree:true}); });
    new MutationObserver(ajuste).observe(R, {attributes:true, attributeFilter:['class']});
    window.addEventListener('resize', ajuste);
  }
  function appuie(id, on){ var b=el(id); if(b && b.getAttribute('aria-pressed')!==String(!!on)) b.setAttribute('aria-pressed', String(!!on)); }
  function classe(e, c, on){ if(e && e.classList.contains(c)!==!!on) e.classList.toggle(c, !!on); }
  function etat(){
    if(!bar || !actif()) return;
    var on=function(id){ var b=el(id); return !!b && b.classList.contains('on'); }, mep=on('pt-mep');
    appuie('ckObjet', on('pt-params')); appuie('ckScene', on('pt-scene')); appuie('ckMep', mep); classe(R,'ck-mep',mep);
    classe(el('ckUndo'),'ck-rien', el('undoBtn') && el('undoBtn').style.opacity==='0.5'); classe(el('ckRedo'),'ck-rien', el('redoBtn') && el('redoBtn').style.opacity==='0.5');
    var lp=el('libPanel'); appuie('ckBib', lp && (lp.classList.contains('float') ? lp.style.display!=='none' : el('app').classList.contains('libdock')));   /* pas la largeur : 0 pendant l'ouverture */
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
    if(!v){ ['ck-menu','ck-seule','ck-mep','ck-quad','ck-studio'].forEach(function(c){ classe(R,c,false); }); classe(el('viewOverlay'),'ck-vide',false); appuie('ckSeule',false); rendTheme(); }
    else theme();
    if(pret) biblio(v);
    etat(); redessine();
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
    if(typeof applyPrefs==='function'){ prefsOrig=applyPrefs; window.applyPrefs=function(){ prefsOrig.apply(this, arguments); if(actif()) theme(); }; }
    if(actif()){ theme(); biblio(true); etat(); redessine(); } else ajuste();
  }
  window.BPO_COCKPIT={prefs:prefs, bascule:bascule, actif:actif};
  if(ST.on) ajuste();   /* avant le premier affichage : pas d'éclair de l'ancienne disposition */
  else { window.addEventListener('resize', ajuste); new MutationObserver(ajuste).observe(R, {attributes:true, attributeFilter:['class']}); }
  if(D.readyState==='loading') D.addEventListener('DOMContentLoaded', demarre); else demarre();
})();
