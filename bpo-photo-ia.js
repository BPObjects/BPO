/* bpo-photo-ia.js — bouton « Version photo » dans la barre du Rendu photo : le rendu refait en photographie par Google (Nano Banana).
   Réservé pour l'instant au compte propriétaire (data-bpo-owner, posé par bpo-auth.js) ; le VRAI contrôle est au serveur, fonction
   Edge photo-ia (session, compte admis, plafond). Aucune clé ici. Rien ne part avant le clic sur « Créer la version photo ». */
(function(){
 'use strict';
 var R=null,OK=false,el=function(t,c,x){var e=document.createElement(t);if(c)e.style.cssText=c;if(x!=null)e.textContent=x;return e;};
 var BT='white-space:nowrap;font:13px system-ui;padding:8px 13px;border-radius:7px;border:1px solid #3a4150;background:#242a33;color:#e8e9ec;cursor:pointer;';
 var F=[['1:1',1],['3:2',1.5],['2:3',2/3],['4:3',4/3],['3:4',.75],['5:4',1.25],['4:5',.8],['16:9',16/9],['9:16',9/16],['21:9',21/9]];
 function admis(){return document.documentElement.getAttribute('data-bpo-owner')==='1';}
 /* crédits des données de tiers (photo aérienne, IGN, OSM…) : ceux du rendu, relevés quand bpo-render-hook.js les calcule */
 var SRC=null;
 function credits(){var w=window,t='';try{var r=SRC||(w.bpoSourcesVue&&w.bpoSourcesVue());if(r&&!(w.bpoSourcesVide&&w.bpoSourcesVide(r)))t=(w.bpoSourcesImprime||w.bpoSourcesCourt)(r)||'';}catch(e){}return String(t).trim();}
 function signe(src){return new Promise(function(ok,ko){var i=new Image();i.onerror=ko;i.onload=function(){var c=el('canvas');c.width=i.width;c.height=i.height;var g=c.getContext('2d');g.drawImage(i,0,0);
   var fs=Math.max(8,Math.round(c.width*.011)),m=Math.round(fs*.8),L=[],cur='';g.font=fs+'px system-ui, "Segoe UI", Arial, sans-serif';
   ['Image retouchée par IA'].concat(credits().split(' · ')).filter(Boolean).forEach(function(p){var e=cur?cur+' · '+p:p;if(cur&&g.measureText(e).width>c.width-2*m){L.push(cur);cur=p;}else cur=e;});if(cur)L.push(cur);
   g.textAlign='right';g.lineJoin='round';g.lineWidth=Math.max(1,fs/6);g.strokeStyle='rgba(0,0,0,.6)';g.fillStyle='rgba(255,255,255,.88)';
   L.forEach(function(t,k){var y=c.height-m-(L.length-1-k)*Math.round(fs*1.25);g.strokeText(t,c.width-m,y,c.width-2*m);g.fillText(t,c.width-m,y,c.width-2*m);});ok(c.toDataURL('image/png'));};i.src=src;});}
 var MSG={session:'Connectez-vous à votre compte.',reserve:'Ce service est réservé pour l’instant.',plafond:'Plafond d’images atteint : réessayez demain.',lourde:'Image trop lourde.',demande:'Image refusée.',cle_absente:'Service pas encore ouvert.',google_plein:'Google est saturé : réessayez dans une minute.',google:'Google a refusé l’image.',vide:'Google n’a pas rendu d’image : réessayez.',delai:'Google n’a pas répondu à temps.'};
 async function demande(o){var s=typeof window.scnPartSession==='function'?await window.scnPartSession():null;if(!s||s.anon)throw Error(MSG.session);
  var r;try{r=await fetch(s.url+'/functions/v1/photo-ia',{method:'POST',headers:{'Authorization':'Bearer '+s.jeton,'Content-Type':'application/json'},body:JSON.stringify(o)});}catch(e){throw Error('Service injoignable.');}
  var z=null;try{z=await r.json();}catch(e){}if(!r.ok||!z||!z.image)throw Error(MSG[z&&z.code]||(r.status===404?MSG.cle_absente:'erreur du service ('+r.status+').'));return z;}
 function accroche(){var x0=window.bpoSourcesExport;if(typeof x0==='function'&&!x0._vp){window.bpoSourcesExport=function(){return SRC=x0.apply(this,arguments);};window.bpoSourcesExport._vp=1;}
  var M=window.BPO_RT;if(!M||!M.create||M.create._vp)return;var c0=M.create;M.create=async function(){SRC=null;R=await c0.apply(this,arguments);return R;};M.create._vp=1;}
 /* format le plus proche accepté : on complète l'image en bord flou, puis on retire ce bord au retour */
 function prepare(src){return new Promise(function(ok,ko){var i=new Image();i.onerror=ko;i.onload=function(){var w=i.width,h=i.height,a=w/h,f=F.slice().sort(function(x,y){return Math.abs(Math.log(x[1]/a))-Math.abs(Math.log(y[1]/a))})[0];
   var q=Math.min(1,2720/Math.max(w,h));w=Math.round(w*q);h=Math.round(h*q);var W=w,H=h;if(a<f[1])W=Math.round(h*f[1]);else H=Math.round(w/f[1]);var c=el('canvas');c.width=W;c.height=H;var g=c.getContext('2d'),x=Math.round((W-w)/2),y=Math.round((H-h)/2);
   if(x||y){g.filter='blur(18px)';g.drawImage(i,0,0,W,H);g.filter='none';}g.drawImage(i,x,y,w,h);var u=c.toDataURL('image/png');if(u.length>11e6)u=c.toDataURL('image/jpeg',.93);ok({url:u,format:f[0],x:x/W,y:y/H,w:w/W,h:h/H,L:w,Ht:h});};i.src=src;});}
 function recadre(src,p){return new Promise(function(ok,ko){var i=new Image();i.onerror=ko;i.onload=function(){var c=el('canvas'),k=Math.max(1,p.w*i.width/p.L);c.width=Math.round(p.L*k);c.height=Math.round(p.Ht*k);c.getContext('2d').drawImage(i,p.x*i.width,p.y*i.height,p.w*i.width,p.h*i.height,0,0,c.width,c.height);ok(c.toDataURL('image/png'));};i.src=src;});}
 function choix(nom,L,v){var l=el('label','display:flex;justify-content:space-between;align-items:center;gap:14px;margin:9px 0;',nom),s=el('select','font:13px system-ui;padding:6px;border-radius:6px;background:#242a33;color:#e8e9ec;border:1px solid #3a4150;min-width:190px;');L.forEach(function(q){var o=el('option','',q[1]);o.value=q[0];s.appendChild(o);});s.value=v;l.appendChild(s);l._s=s;return l;}
 function ouvre(){
  if(!R||document.getElementById('vp-ia'))return;var avant=R.toPNG();
  var F0=el('div','position:fixed;inset:0;z-index:100000;background:#0d0f13;color:#e8e9ec;font:13px system-ui;display:flex;flex-direction:column;');F0.id='vp-ia';
  var barre=el('div','display:flex;gap:9px;align-items:center;flex-wrap:wrap;padding:10px 14px;background:#1a1d23;border-bottom:1px solid #343a45;'),scene=el('div','flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:12px;overflow:auto;');
  var titre=el('b','margin-right:auto;font-size:14px;','Version photo'),mot=el('span','color:#aab0bd;'),ferme=el('button',BT,'✕ Fermer');ferme.onclick=function(){vivant=false;clearInterval(H);removeEventListener('keydown',ech,true);F0.remove();};var vivant=true,H=0;
  function ech(e){if(e.key==='Escape'){e.stopPropagation();ferme.click();}}addEventListener('keydown',ech,true);
  barre.append(titre,mot,ferme);F0.append(barre,scene);document.body.appendChild(F0);
  function reglages(){
   mot.textContent='';scene.textContent='';barre.querySelectorAll('._t').forEach(function(b){b.remove();});
   var C=el('div','box-sizing:border-box;margin:auto;width:min(460px,94vw);background:#1a1d23;border:1px solid #343a45;border-radius:12px;padding:16px 18px;'),im=el('img','max-width:100%;max-height:42vh;border-radius:8px;display:block;margin:0 auto 12px;');im.src=avant;im.alt='Rendu envoyé';
   var a=choix('Respect du projet',[['fidele','Fidèle : couleurs gardées'],['libre','Libre : matières interprétées']],reglages.m||'fidele'),b=choix('Lumière',[['telle','Comme dans le rendu'],['soir','Fin d’après-midi'],['crepuscule','Crépuscule'],['couvert','Ciel couvert']],reglages.l||'telle');
   var g=el('label','display:flex;gap:8px;align-items:center;margin:9px 0;'),gc=el('input');gc.type='checkbox';gc.checked=!!reglages.g;g.append(gc,document.createTextNode('Ajouter quelques personnes'));
   var av=el('p','color:#e5a01c;margin:12px 0;line-height:1.45;','Cette image va partir chez Google (Nano Banana), environ 5 centimes. L’IA peut encore inventer des détails : relisez l’image avant de la montrer.');
   var go=el('button',BT+'background:#ff8a3d;color:#151515;border-color:#ff8a3d;font-weight:600;width:100%;','Créer la version photo');
   go.onclick=function(){reglages.m=a._s.value;reglages.l=b._s.value;reglages.g=gc.checked;envoie({mode:a._s.value,lumiere:b._s.value,gens:gc.checked});};
   C.append(im,a,b,g,av,go);scene.appendChild(C);}
  async function envoie(o){scene.textContent='';var i=el('img','max-width:100%;max-height:100%;opacity:.45;');i.src=avant;scene.appendChild(i);var t=Date.now();clearInterval(H);H=setInterval(function(){mot.textContent='Création en cours… '+Math.round((Date.now()-t)/1000)+' s (jusqu’à une minute et demie)';},500);
   try{var p=await prepare(avant);o.image=p.url;o.format=p.format;var z=await demande(o),ap=await signe(await recadre(z.image,p));clearInterval(H);if(vivant)montre(ap,z);}
   catch(e){clearInterval(H);if(!vivant)return;reglages();mot.textContent='Échec : '+e.message;}}
  function montre(ap,z){mot.textContent='Glissez pour comparer · '+z.s+' s · reste '+z.reste+' images aujourd’hui';scene.textContent='';
   var B=el('div','position:relative;max-width:100%;max-height:100%;touch-action:none;cursor:ew-resize;user-select:none;'),A=el('img','display:block;max-width:100%;max-height:calc(100vh - 90px);'),V=el('img','position:absolute;inset:0;width:100%;height:100%;'),T=el('div','position:absolute;top:0;bottom:0;width:3px;margin-left:-1px;background:#ff8a3d;pointer-events:none;');
   A.src=ap;V.src=avant;A.alt='Version photo';V.alt='Rendu BPO';A.draggable=V.draggable=false;B.append(A,V,T);scene.appendChild(B);
   function met(k){k=Math.max(0,Math.min(1,k));V.style.clipPath='inset(0 '+(100-k*100)+'% 0 0)';T.style.left=k*100+'%';}met(.5);
   var bas=false,p=function(e){var r=B.getBoundingClientRect();met((e.clientX-r.left)/r.width);};B.onpointerdown=function(e){bas=true;B.setPointerCapture(e.pointerId);p(e);};B.onpointermove=function(e){if(bas)p(e);};B.onpointerup=B.onpointercancel=function(){bas=false;};
   var t=el('button',BT,'⬇ Télécharger');t.className='_t';t.onclick=function(){var l=el('a');l.href=ap;l.download='BPO-version-photo-IA.png';l.click();};
   var n=el('button',BT,'Refaire');n.className='_t';n.onclick=reglages;barre.insertBefore(t,ferme);barre.insertBefore(n,ferme);}
  reglages();}
 function pose(){accroche();if(!admis())return;var L=document.querySelectorAll('button');for(var i=0;i<L.length;i++){var b=L[i];if(/^⚙ Options/.test(b.textContent)&&!b.parentNode.querySelector('.vp-ia-b')){var n=b.cloneNode(false);n.className='vp-ia-b';n.textContent='✨ Version photo';n.style.background='#ff8a3d';n.style.color='#151515';n.onclick=ouvre;b.parentNode.insertBefore(n,b.nextSibling);}}}
 setInterval(pose,400);
})();
