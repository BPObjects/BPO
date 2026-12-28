/* La brique BPO, côté site du fabricant. Une ligne à coller là où le configurateur doit paraître :
     <script src="https://bpo.archi/brique.js" data-marque="verlinde"></script>
   Options : data-objet (produit ouvert en premier), data-langue (fr, en...), data-hauteur (px), data-cle (clé d'aperçu). */
(function(){
  'use strict';
  var s=document.currentScript; if(!s) return;
  var d=s.dataset, m=(d.marque||'').toLowerCase(); if(!/^[a-z0-9_]{2,24}$/.test(m)) return;
  var u=new URL('app.html',s.src); u.searchParams.set('brique',m);
  if(d.cle) u.searchParams.set('cle',d.cle);
  if(d.objet) u.searchParams.set('objet',d.objet);
  u.searchParams.set('lang',(d.langue||document.documentElement.lang||'fr').slice(0,2).toLowerCase());
  var f=document.createElement('iframe');
  f.src=u.href; f.title='Configurateur 3D'; f.loading='lazy'; f.allow='fullscreen';
  f.referrerPolicy='strict-origin-when-cross-origin';
  f.style.cssText='display:block;width:100%;height:'+(parseInt(d.hauteur,10)||720)+'px;border:0';
  s.parentNode.insertBefore(f,s.nextSibling);
})();
