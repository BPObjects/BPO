/* ============================================================================
   bpo-brique.js : la BRIQUE FABRICANT (28/12/2026)
   ----------------------------------------------------------------------------
   Une marque affiche BPO sur son propre site, limité à ses produits :
       app.html?brique=<id de la marque>[&cle=<clé d'aperçu>][&objet=<id>][&lang=xx]
   Le site du fabricant ne colle qu'une ligne (voir brique.js).
   Sans ?brique=, ce fichier ne fait RIEN. À charger dans <head>, avant tout le reste.

   Accès : seules les marques inscrites dans BRIQUES s'ouvrent. Une marque `prive`
   (accord non signé) exige en plus sa clé d'aperçu, comme le lien d'aperçu actuel.
   Le visiteur n'a ni compte ni essai BPO : bpo-auth.js s'efface (BPO_BRIQUE).
   Sans mise en page ni scène pour l'instant (AL, 28/12/2026) : réglages, vues, rendu, exports.
   Stockage : préfixé par marque, et en mémoire si le navigateur le refuse dans un
   cadre tiers. Les réglages de l'atelier du même visiteur ne sont jamais touchés.
   ============================================================================ */
(function(){
  'use strict';
  /* une entrée par marque. accent : couleur de la marque ; mention : pied de brique ;
     domaines : sites autorisés à l'afficher (vide = tous, pour le prototype) */
  var BRIQUES={
    verlinde:{accent:'#007a4d', domaines:[], mention:'Ordres de grandeur, à confirmer par une offre Verlinde.'}
  };
  var Q=location.search, q=function(n){ var m=new RegExp('[?&]'+n+'=([A-Za-z0-9_-]{1,64})').exec(Q); return m?m[1]:''; };
  var id=q('brique').toLowerCase(); if(!id) return;
  var B=Object.prototype.hasOwnProperty.call(BRIQUES,id)?BRIQUES[id]:null, R=document.documentElement, D=document;
  window.BPO_BRIQUE=id;
  R.classList.add('brique');

  /* --- stockage à part --- */
  function range(vrai,pre){
    var mem={}, s=null; try{ s=window[vrai]; s.setItem(pre+'_','1'); s.removeItem(pre+'_'); }catch(e){ s=null; }
    function cles(){ if(!s) return Object.keys(mem); var o=[],i,k; for(i=0;i<s.length;i++){ k=s.key(i); if(k.indexOf(pre)===0) o.push(k.slice(pre.length)); } return o; }
    var w={ getItem:function(k){ k=String(k); return s?s.getItem(pre+k):(k in mem?mem[k]:null); },
      setItem:function(k,v){ if(s) s.setItem(pre+k,String(v)); else mem[k]=String(v); },
      removeItem:function(k){ if(s) s.removeItem(pre+k); else delete mem[k]; },
      clear:function(){ cles().forEach(w.removeItem); }, key:function(i){ return cles()[i]||null; } };
    Object.defineProperty(w,'length',{get:function(){ return cles().length; }});
    try{ Object.defineProperty(window,vrai,{value:w,configurable:true}); }catch(e){}
    return w;
  }
  var L=range('localStorage','brique:'+id+':'), S=range('sessionStorage','brique:'+id+':');
  S.setItem('BPO_SKIP_INTRO','1');                       /* pas de film d'accueil */
  L.setItem('BPO_UI','{"on":0}');                        /* disposition classique, que la brique habille */
  var P={}; try{ P=JSON.parse(L.getItem('BPO_PREFS_v1'))||{}; }catch(e){}
  P.theme='light';
  /* rendu photo : ciel neutre et sol en béton, sans herbe */
  P.env='studio'; P.skyTop='#e6eaed'; P.skyHor='#8d9296'; P.ground='#ffffff'; P.grass=0; P.clouds=0; P.bloom=0;
  if(!L.getItem('BPO_RENDER_PREFS')) L.setItem('BPO_RENDER_PREFS','{"ground":2}');
  L.setItem('BPO_PREFS_v1',JSON.stringify(P));
  if(q('cle')){ var a={}; a[id]=q('cle'); L.setItem('bpoApercu_v1',JSON.stringify(a)); } else L.removeItem('bpoApercu_v1');
  /* cartouche vierge : celui de l'atelier porte par défaut des coordonnées d'agence et de client */
  if(!L.getItem('BPO_CART_v2')) L.setItem('BPO_CART_v2',JSON.stringify({owner:'',ownerAddr:'',project:'',projAddr:'',phase:'',draw:'',ref:'',planche:'01',agName:'',agPerson:'',agAddr:'',agContact:'',agOrdre:'',logo:''}));
  var lg=q('lang').toLowerCase().slice(0,2); if(lg) L.setItem('bpo_lang',lg);

  /* l'interface téléphone de l'atelier (barre Catalogue / Scène / Biblio) n'a pas cours ici : la brique a sa propre mise en page */
  var mm=window.matchMedia.bind(window);
  window.matchMedia=function(r){ return mm(/orientation/.test(r)&&/max-(width|height)/.test(r)?'not all':r); };

  var ac=B?B.accent:'#ff8a3d';
  var st=D.createElement('style');
  st.textContent=[
  'html.brique,html.brique body{--am:'+ac+'!important;--cy:'+ac+'!important;--bg:#f3f5f6!important;--ln:#d9dee3!important}',
  'html.brique #mw-boot,html.brique #made-with,html.brique #app>header,html.brique #sidebar,html.brique #sbgrip,html.brique #sbHandle,html.brique #libPanel,html.brique #libHandle,html.brique #panelHandle,html.brique #savecol,html.brique #fab-vitrine,html.brique #bpo-intro,html.brique #panel-tabs,html.brique #sceneBtn,html.brique #tutoPanel,html.brique #themeBtn,html.brique #vp .sig,html.brique #exp-gsm,html.brique #bpoPromptBar,html.brique #webgl-bar,html.brique #paramTopBar>button:first-child,html.brique .product-card>a,html.brique .product-card .pc-maker{display:none!important}',
  'html.brique #app,html.brique #app.panelhid,html.brique #app.sbhid,html.brique #app.libdock{height:100dvh!important;transition:none;--sbw:0px;--libw:0px;grid-template-columns:232px 0 minmax(0,1fr) 0 360px!important;grid-template-rows:0 minmax(0,1fr) 34px!important}',
  'html.brique #vp{grid-column:3;grid-row:2}',
  'html.brique #panel{grid-column:5;grid-row:2;max-height:none;transform:none!important;overflow-y:auto}',
  'html.brique #panel-tabs button.on{color:#fff!important}html.brique #psPrint,html.brique #plotPrint{color:#fff!important}html.brique #bpo-pt-btn{background:var(--am)!important;border-color:var(--am)!important;color:#fff!important}',
  '#brqG{grid-column:1;grid-row:2;min-height:0;overflow-y:auto;background:#fff;border-right:1px solid var(--ln);padding:16px 12px;box-sizing:border-box;font:14px/1.35 system-ui,sans-serif;color:#1b2230}',
  '#brqG .lo{display:flex;align-items:center;min-height:34px;margin:0 6px 18px;font-size:19px;font-weight:700}#brqG .lo img{max-width:150px;max-height:40px}',
  '#brqG h3{font:600 12px/1.3 system-ui,sans-serif;color:#586374;margin:16px 6px 6px}',
  '#brqG input{width:100%;box-sizing:border-box;height:36px;padding:0 10px;margin-bottom:4px;border:1px solid var(--ln);border-radius:6px;font:14px system-ui,sans-serif;background:#fff;color:#1b2230}',
  '#brqG button{display:flex;align-items:center;gap:10px;width:100%;min-height:56px;padding:6px 8px;margin:2px 0;border:1px solid transparent;border-radius:8px;background:none;color:inherit;font:inherit;font-size:13px;text-align:left;cursor:pointer}',
  '#brqG button img{width:44px;height:44px;object-fit:contain;flex:none}',
  '#brqG button:hover{background:#f3f5f6}#brqG button[aria-current="true"]{border-color:var(--am);background:color-mix(in srgb,var(--am) 8%,#fff);font-weight:600}',
  '#brqG button:focus-visible,#brqP a:focus-visible{outline:2px solid var(--am);outline-offset:1px}',
  '#brqP{grid-column:1/6;grid-row:3;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 14px;background:#fff;border-top:1px solid var(--ln);font:12px/1.2 system-ui,sans-serif;color:#586374;min-width:0}',
  '#brqP a{flex:none;display:inline-flex;align-items:center;gap:6px;color:#586374;text-decoration:none;padding:8px 0}#brqP a:hover{color:#1b2230}#brqP a b{color:#1b2230;letter-spacing:.06em}#brqP img{width:15px;height:15px}',
  '#brqV{position:fixed;inset:0;z-index:100001;background:#fff;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;font:15px/1.5 system-ui,sans-serif;color:#586374;text-align:center;transition:opacity .35s}#brqV img{max-width:220px;max-height:70px}',
  /* cadre étroit : produits en ruban, vue, puis réglages */
  '@media(max-width:899px){html.brique #app,html.brique #app.panelhid,html.brique #app.sbhid,html.brique #app.libdock{grid-template-columns:minmax(0,1fr)!important;grid-template-rows:auto minmax(180px,42%) minmax(0,1fr) 34px!important}',
  'html.brique #vp{grid-column:1;grid-row:2}html.brique #panel{grid-column:1;grid-row:3;border-left:0;border-top:1px solid var(--ln)}#brqP{grid-column:1;grid-row:4}#brqP span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
  '#brqG{grid-column:1;grid-row:1;display:flex;align-items:center;gap:6px;overflow:auto hidden;padding:6px 8px;border-right:0;border-bottom:1px solid var(--ln)}#brqG .lo{margin:0 8px 0 2px;flex:none}#brqG .lo img{max-width:92px}#brqG section{display:flex;flex:none;gap:4px}#brqG h3,#brqG input{display:none}#brqG button{width:196px;flex:none;min-height:52px;font-size:12px;line-height:1.25}#brqG button span{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}#brqG button img{width:34px;height:34px}',
  'html.brique #viewOverlay,html.brique #hint,html.brique #dims{display:none!important}}'
  ].join('\n');
  D.head.appendChild(st);

  function esc(s){ return String(s).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function tr(s){ try{ return typeof trI18N==='function'?trI18N(s):s; }catch(e){ return s; } }
  var voile=null;
  function ferme(msg){
    if(!voile){ voile=D.createElement('div'); voile.id='brqV'; D.body.appendChild(voile); }
    voile.style.display='flex'; voile.style.opacity=1; voile.innerHTML=msg;
  }
  var REFUS='Ce configurateur n’est pas encore activé.';
  function domaineOK(){
    if(!B||!B.domaines.length||window.top===window) return true;
    var h=''; try{ h=new URL(D.referrer).hostname; }catch(e){}
    try{ if(!h&&location.ancestorOrigins) h=new URL(location.ancestorOrigins[0]).hostname; }catch(e){}
    return B.domaines.some(function(d){ return h===d||h.slice(-d.length-1)==='.'+d; });
  }

  function monte(){
    var app=D.getElementById('app'), c=null;
    try{ c=FABRICANTS_DB.filter(function(f){ return f.id===id; })[0]||null; }catch(e){}
    if(!B||!c||!app||!domaineOK()||!_fabVis(c)) return ferme(REFUS);
    ferme(c.logo?'<img src="'+esc(c.logo)+'" alt="'+esc(c.label)+'">':esc(c.label));
    FABRICANTS_DB.length=0; FABRICANTS_DB.push(c);       /* le catalogue se réduit à la marque */

    var g=D.createElement('nav'); g.id='brqG'; g.setAttribute('aria-label',c.label);
    var subs=(c.subs||[]).slice(), cats=[], h='<div class="lo">'+(c.logo?'<img src="'+esc(c.logo)+'" alt="'+esc(c.label)+'">':esc(c.label))+'</div>';
    if(subs.length>12) h+='<input type="search" placeholder="'+esc(tr('Rechercher…'))+'" aria-label="'+esc(tr('Rechercher…'))+'">';
    subs.forEach(function(s){ var k=s.cat||''; if(cats.indexOf(k)<0) cats.push(k); });
    cats.forEach(function(k){
      h+='<section>'+(k?'<h3>'+esc(tr(k))+'</h3>':'');
      subs.forEach(function(s){ if((s.cat||'')!==k) return;
        h+='<button type="button" data-o="'+esc(s.id)+'">'+(c.dir&&(!s.proc||s.thumb)?'<img loading="lazy" alt="" src="data/'+esc(c.dir)+'/thumbs/'+esc(s.id)+'.png">':'')+'<span>'+esc(tr(s.label))+'</span></button>'; });
      h+='</section>';
    });
    g.innerHTML=h; app.appendChild(g);
    var p=D.createElement('footer'); p.id='brqP';
    p.innerHTML='<span>'+esc(tr(B.mention||''))+'</span><a href="https://bpo.archi/?ref=brique-'+esc(id)+'" target="_blank" rel="noopener"><img src="favicon.svg" alt="">'+(L.getItem('bpo_lang')&&L.getItem('bpo_lang')!=='fr'?'Powered by':'Propulsé par')+' <b>BPO</b></a>';
    app.appendChild(p);

    function marque(o){ [].forEach.call(g.querySelectorAll('button'),function(b){ b.setAttribute('aria-current',b.getAttribute('data-o')===o); }); }
    function ouvre(o){ var s=subs.filter(function(x){ return x.id===o; })[0]||subs[0]; if(!s) return;
      BRANCH='fabricants'; fabOuvreFiche(c,s); marque(s.id); var pn=D.getElementById('panel'); if(pn) pn.scrollTop=0; }
    g.addEventListener('click',function(e){ var b=e.target.closest('button[data-o]'); if(b) ouvre(b.getAttribute('data-o')); });
    var r=g.querySelector('input');
    if(r) r.addEventListener('input',function(){ var v=r.value.trim().toLowerCase();
      [].forEach.call(g.querySelectorAll('section'),function(s){ var n=0; [].forEach.call(s.querySelectorAll('button'),function(b){ var ok=b.textContent.toLowerCase().indexOf(v)>=0; b.style.display=ok?'':'none'; n+=ok; }); s.style.display=n?'':'none'; }); });
    /* la fiche change aussi depuis le panneau (type de pont...) : la liste suit */
    setInterval(function(){ try{ if(typeof procFicheDe==='function'){ var f=procFicheDe(MODE,paramObjFor(MODE)); if(f&&f.p) marque(f.p.id); } else marque(AL_PRODUCT); }catch(e){} },600);

    /* Le rendu photo lit la caméra WebGL, jamais cadrée tant que la vue est restée « Logiciel » :
       on passe par la vue WebGL le temps du rendu, au même angle, puis on revient. */
    var laisse=false;
    D.addEventListener('click',function(e){
      var b=e.target.closest&&e.target.closest('#bpo-pt-btn'); if(!b||laisse||ENGINE!=='soft') return;
      e.preventDefault(); e.stopImmediatePropagation();
      var th=CAM.th, ph=CAM.ph;
      ENGINE='webgl'; genericPostBuild(); bpoCadreGL(bpoCadreBoite(DIMS),1.15); WGL.cam.th=th; WGL.cam.ph=ph; WGL.render();
      setTimeout(function(){ laisse=true; b.click(); laisse=false;
        var n=0, t=setInterval(function(){ n++; if(window.BPO_RENDU_OUVERT||n<8) return; clearInterval(t); ENGINE='soft'; genericPostBuild(); buildRenderBanner(); },400);
      },250);
    },true);

    ouvre(q('objet'));
    window.dispatchEvent(new Event('resize'));
    setTimeout(function(){ voile.style.opacity=0; setTimeout(function(){ voile.style.display='none'; },380); },700);
    /* l'accès peut être retiré côté serveur juste après l'ouverture */
    [2500,6000,10000].forEach(function(t){ setTimeout(function(){ if(!_fabVis(c)) ferme(REFUS); },t); });
  }
  if(D.readyState==='loading') D.addEventListener('DOMContentLoaded',function(){ setTimeout(monte,0); }); else setTimeout(monte,0);
})();
