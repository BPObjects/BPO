/* Vignettes des recettes : chaque plat est dessiné vu de dessus à partir d'une courte description,
   « récipient fond ingrédient*nombre^taille@couleur … ». Aucune photo n'est utilisée. */
{
const W=240,H=180,X=120,Y=90;
const K={tom:'#b93a20',ragu:'#8c371a',brun:'#5c311c',brunc:'#9a6334',vin:'#4b1f1c',curry:'#d58f28',masala:'#bb592a',creme:'#efdfba',coco:'#f1e5ca',vert:'#86ab4c',vertf:'#47743a',vertp:'#b9cf86',vertb:'#7d8d3c',miso:'#c18c46',clair:'#d8b265',noir:'#2b1c17',jaune:'#eebd42',jaunep:'#f0d389',rose:'#dd8674',rosep:'#f0cdb6',rouge:'#c33222',bet:'#8f1f47',choc:'#3d1f14',cacah:'#b87d3e',blanc:'#faf5ea',miel:'#c9812a',or:'#cf9238',orange:'#e07f2a',viol:'#7a3565',verre:'#dcd6c2',pate:'#efe3c8',cafe:'#9b6a45',matcha:'#9db24f',pista:'#a9bd66',peche:'#f2b184',saum:'#ee8b5e',bleu:'#e6e6da',tomg:'#b9552a',brule:'#c98a32'};
const rnd=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const n1=v=>Math.round(v*10)/10;
/* tracés */
const o=(r,x=0,y=0)=>`M${n1(x-r)} ${n1(y)}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0z`;
const el=(a,b,x=0,y=0)=>`M${n1(x-a)} ${n1(y)}a${a} ${b} 0 1 0 ${2*a} 0a${a} ${b} 0 1 0 ${-2*a} 0z`;
const rr=(w,h,r,x=0,y=0)=>`M${n1(x-w/2+r)} ${n1(y-h/2)}h${n1(w-2*r)}a${r} ${r} 0 0 1 ${r} ${r}v${n1(h-2*r)}a${r} ${r} 0 0 1 ${-r} ${r}h${n1(2*r-w)}a${r} ${r} 0 0 1 ${-r} ${-r}v${n1(2*r-h)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const leaf=(l,w)=>`M0 ${-l}C${w} ${n1(-l*.4)} ${w} ${n1(l*.5)} 0 ${l}C${-w} ${n1(l*.5)} ${-w} ${n1(-l*.4)} 0 ${-l}z`;
const blob=(q,r,n=9,j=.16,sx=1,sy=1)=>{const p=[];for(let i=0;i<n;i++){const a=i/n*6.283,d=r*(1-j+q()*2*j);p.push([Math.cos(a)*d*sx,Math.sin(a)*d*sy])}
  let s='';for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n],m=[(a[0]+b[0])/2,(a[1]+b[1])/2];s+=i?`Q${n1(a[0])} ${n1(a[1])} ${n1(m[0])} ${n1(m[1])}`:`M${n1(m[0])} ${n1(m[1])}`}
  const a=p[0],b=p[1];return s+`Q${n1(a[0])} ${n1(a[1])} ${n1((a[0]+b[0])/2)} ${n1((a[1]+b[1])/2)}z`};
const scal=(r,n,b,x=0,y=0)=>{let s='';for(let i=0;i<=n;i++){const a=i/n*6.283;s+=(i?`A${b} ${b} 0 0 1 `:'M')+n1(x+Math.cos(a)*r)+' '+n1(y+Math.sin(a)*r)}return s+'z'};
const f=(d,c,e='')=>`<path d="${d}" fill="${c}"${e}/>`;
const st=(d,c,w,e='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${e}/>`;
const dots=(q,n,R,r,c,e='')=>{let d='';for(let i=0;i<n;i++){const a=q()*6.283,z=Math.sqrt(q())*R;d+=o(n1(r*(.7+q()*.6)),Math.cos(a)*z,Math.sin(a)*z)}return f(d,c,e)};
const ring=(n,r,g)=>{let s='';for(let i=0;i<n;i++){const a=i/n*6.283;s+=g(Math.cos(a)*r,Math.sin(a)*r,a)}return s};
const rays=(n,a,b)=>ring(n,1,(x,y)=>`M${n1(x*a)} ${n1(y*a)}L${n1(x*b)} ${n1(y*b)}`);
const op=v=>` opacity="${v}"`;
const slices=(ci,co,k=5)=>()=>{let s='';for(let i=0;i<k;i++){const x=(i-(k-1)/2)*8.6;s+=f(el(6.6,11.5,x),co)+f(el(4.9,9.6,x+.6),ci)}return s};
const agr=(c,p)=>()=>f(o(9.3),p)+st(rays(8,2,8.4),'#fff',1.3,op(.9))+f(o(1.4),'#fff')+st(o(10.4),c,1.1);

/* ingrédients : rayon, nombre, silhouette, couleur, détails, options (s relief, f sans rotation, r en rang, c au centre, a en anneau, e évidé, p sans ombre) */
const G={
boulette:[11,6,q=>blob(q,11,9,.06),'#7d4328',q=>dots(q,9,8,1.1,'#4a2413',op(.6)),'sf'],
boulfrit:[11,7,q=>blob(q,11,9,.09),'#c47e2d',q=>dots(q,10,8,1.2,'#8a4f16',op(.55)),'sf'],
pilon:[27,3,()=>'M-24 5C-26-17-3-21 8-8C13-3 20-5 26-7a4.4 4.4 0 0 1 5 5a4.4 4.4 0 0 1-3 7C20 6 13 4 8 9C-2 21-23 22-24 5z','#c0752b',q=>f('M19-4.6Q23-5.5 26-7a4.4 4.4 0 0 1 5 5a4.4 4.4 0 0 1-3 7Q23 5 19 4.4z','#f2e6cf')+dots(q,8,12,1.6,'#7d4012',op(.45))+st('M-17-3Q-12-12-2-11','#f5cf8c',2.6,op(.6)),'s'],
gigot:[52,1,()=>'M-50 8C-54-32-10-42 16-17C27-8 42-10 55-15a8 8 0 0 1 9 9a8 8 0 0 1-5 13C42 12 27 9 16 19C-6 41-47 44-50 8z','#8b4825',q=>f('M43-10Q50-12 55-15a8 8 0 0 1 9 9a8 8 0 0 1-5 13Q50 11 43 9z','#efe2cb')+dots(q,20,26,2,'#4d210e',op(.5))+st('M-38-6Q-28-24-6-22','#e0a35f',4,op(.45))+st('M-20-20l4 8M-4-16l5 8M-26 4l6 8M-6 6l6 8M8-6l5 7','#4d210e',1.6,op(.6)),'sc'],
blanc:[22,3,()=>rr(48,23,10),'#c4802f',slices('#f4e2c4','#c4802f'),''],
boeuft:[22,3,()=>rr(48,23,10),'#55281a',slices('#cf5f58','#55281a'),''],
porc:[22,3,()=>rr(48,23,10),'#8a4c26',slices('#e0b591','#8a4c26'),''],
vitel:[22,4,()=>rr(48,23,10),'#cfa58c',slices('#efd0c0','#cfa58c'),''],
tataki:[22,3,()=>rr(48,23,10),'#e0c79a',slices('#b02c40','#d9c293'),''],
grav:[24,3,()=>rr(52,27,11),'#e56f3f',()=>slices('#f7a27a','#e4713f')()+st('M-19-6q4 6 1 12M-10-7q4 7 1 14M-1-7q4 7 1 14M8-7q4 7 1 14M17-6q4 6 1 12','#ffe3d2',1.5),'s'],
steak:[38,1,q=>blob(q,38,9,.09,1.1,.82),'#5c2e1c',()=>st('M-30-6L2-30M-28 12L20-26M-14 22L32-14M6 26L36 4','#2c140a',3.6,op(.7)),'sc'],
cube:[10.5,8,()=>rr(20,18,5),'#6b3521',()=>st('M-6-3h11M-5 2h10','#43200f',1.2,op(.6)),'s'],
nug:[12,8,q=>blob(q,12,8,.13,1.15,.9),'#c98a3a',q=>dots(q,8,8,1.4,'#8a5117',op(.5)),'s'],
hache:[4.4,26,q=>blob(q,4.4,7,.2),'#74402a','','s'],
saucisse:[18,4,()=>'M-18 4a6.5 6.5 0 0 1 2-10Q0-16 16-6a6.5 6.5 0 0 1-4 12Q0 0-9 8a6.5 6.5 0 0 1-9-4z','#a0432b',()=>st('M-10-7l3 7M-2-9l2 7M6-8l1 7','#5e1f10',1.8,op(.65)),'s'],
lardon:[5.4,12,()=>rr(11,6,1.6),'#b5503c',()=>st('M-4-.8h8','#f0c3a6',1.4),''],
saumon:[28,1,()=>rr(56,28,9),'#ee8450',()=>st('M-20-11q8 11 0 22M-9-12q8 12 0 24M3-12q8 12 0 24M14-12q8 12 0 24','#fbc9a9',1.9),'s'],
scube:[7.4,9,()=>rr(14,13,3),'#ee8450',()=>st('M-4-5q4 5 0 10M2-5q4 5 0 10','#fff',1.1,op(.5)),'s'],
thon:[7.6,8,()=>rr(14,13,3),'#a62a3c',()=>st('M-4-4l8 1M-4 1l8 1','#cf6470',1),'s'],
poiss:[36,1,()=>'M-36 2C-26-19 6-21 22-7Q28-3 36-10Q33 2 37 12Q27 6 21 9C4 22-26 21-36 2z','#e4c48c',()=>st('M-20-9q7 10 1 20M-8-12q8 12 1 25M4-11q8 12 1 23M15-7q5 8 0 15','#b57a35',1.6,op(.7)),'s'],
crevette:[12,6,()=>'M-9 8C-17-5-4-15 6-11C15-8 15 3 8 7C11-1 6-5 1-4C-5-3-5 4-1 9L-7 14z','#ef8b64',()=>st('M-9-2l5 2M-6-8l4 4M1-11l0 6M8-9l-3 5','#fbd0b8',1.5),'s'],
stj:[12,5,()=>o(12),'#f1dfb9',()=>f(o(9.2),'#cf9445',op(.75))+f(o(6),'#e5bd78',op(.7)),'sf'],
moule:[13,3,()=>leaf(13,10),'#26232f',()=>f(leaf(9,6),'#e08a3c'),'s'],
anchois:[12,6,()=>'M-12 0Q0-4.5 12-1L14 1Q0 4.5-12 0z','#7a4b36',()=>st('M-9 0Q0-1 11 0','#c99b78',1),''],
oeufp:[20,1,q=>blob(q,20,10,.13),'#fcfaf4',()=>f(o(8),'#f3a51d')+f(o(8),'url(#vS)')+st(o(18),'#d9b98a',1,op(.45)),''],
poche:[16,1,q=>blob(q,16,9,.07),'#fcf9f0',()=>f(o(6,1,1),'#f2ab2f',op(.8))+st('M-9-6Q-4-12 3-11','#fff',2.4),'f'],
oeufd:[12,2,()=>'M0-13C8-13 11-3 10 3C9 10 4 12 0 12S-9 10-10 3C-11-3-8-13 0-13z','#fcf9f0',()=>f(o(5.8,0,2),'#f0a02a')+f(o(3,-1,1),'#f9c15a'),''],
jaune:[8.5,1,()=>o(8.5),'#f3a01a','','sfc'],
brouil:[8,9,q=>blob(q,8,7,.2),'#f3c747','','s'],
tama:[17,5,()=>rr(30,24,6),'#f0bf3e',()=>st('M-9-4q9-7 16 0q3 6-6 7q-7 0-5-5','#c98d1e',1.6),'rs'],
omel:[60,1,q=>blob(q,60,14,.03),'#e8b23c',q=>dots(q,34,50,5,'#b06f1c',op(.4))+dots(q,20,48,3.5,'#8a4d12',op(.4)),'sfc'],
tofu:[9,7,()=>rr(17,15,2),'#f3ead2',()=>st('M-7-6h14','#fff',1.4,op(.7)),'s'],
tomate:[12.5,7,()=>o(12.5),'#c42d1f',()=>f(o(10.8),'#e2553f')+f(ring(5,6.2,(x,y)=>o(2.9,x,y)),'#f0a37c')+f(ring(10,6.4,(x,y)=>o(.8,x,y)),'#f8dd9c'),''],
tcer:[7.4,8,()=>o(7.4),'#d2321f','','sf'],
tfarcie:[21,5,()=>o(21),'#c6361f',()=>f(o(15),'#6f3c25')+f(ring(9,8,(x,y)=>o(3,x,y)),'#99592f')+st('M-3-1l6 3M2-5l-4 9','#5f9a3c',2.6),'sf'],
courg:[9.6,12,()=>o(9.6),'#3d7a34',()=>f(o(8.2),'#d3e2a4')+f(ring(6,4,(x,y)=>o(1,x,y)),'#a9c06c'),''],
conc:[10,12,()=>o(10),'#2e6b3b',()=>f(o(8.8),'#deedc2')+f(ring(7,4.6,(x,y)=>o(1.1,x,y)),'#f8fae6')+f(o(2),'#c8dd9c'),''],
aub:[13,8,()=>o(13),'#44224a',()=>f(o(11.4),'#d6ab6c')+f(ring(7,6.4,(x,y)=>o(1.5,x,y)),'#a87436'),''],
aubd:[42,2,()=>'M-42 0C-42-19-10-21 12-13Q28-8 38-3L44-2V3L38 4Q28 9 12 14C-10 21-42 19-42 0z','#43204a',()=>f('M-37 0C-37-14-10-16 11-9Q24-5 34 0Q24 6 11 10C-10 16-37 14-37 0z','#c4823a')+st('M-30-8L-14 11M-18-11L2 11M-4-10L14 8M-30 8L-14-11M-18 11L2-11M-4 10L14-8M10-8L24 3','#7f4618',1.6),'r'],
aubl:[40,6,()=>rr(80,10,5),'#5a2c5e',()=>st('M-34 1h68','#d3b48a',4.4),'r'],
courgd:[40,4,()=>'M-42 0C-42-11-20-11 0-11S42-11 42 0S20 11 0 11S-42 11-42 0z','#417d36',()=>f(rr(74,16,8),'#e3cf86')+st('M-32-6l10 12M-20-6l10 12M-8-6l10 12M4-6l10 12M16-6l10 12M-22-6l-10 12M-10-6l-10 12M2-6l-10 12M14-6l-10 12M26-6l-10 12','#a86a24',1.6,op(.75)),'r'],
courgf:[40,4,()=>'M-42 0C-42-11-20-11 0-11S42-11 42 0S20 11 0 11S-42 11-42 0z','#417d36',q=>f(rr(70,15,7),'#8a5a34')+f(Array.from({length:16},(_,i)=>o(2.4,-31+i*4.1,(q()-.5)*9)).join(''),'#d9b27a')+f(Array.from({length:6},(_,i)=>o(2.8,-27+i*11,(q()-.5)*7)).join(''),'#fbf7ea'),'r'],
chouf:[14,7,()=>'M-4 14L-5 8C-13 9-17 1-12-4C-14-11-5-15 0-11C6-16 15-11 13-4C18 2 12 10 5 8L4 14z','#f4ecd6',(q,c)=>f(o(4.6,-7,-2)+o(5,1,-6)+o(4.6,8,-1)+o(4,-1,2),'#fffaf0',op(c?.55:1))+st('M-10 2q3 3 6 0M-3 6q4 2 7-1M5 4q4 2 6-2M-6-8q3 2 5 0','#a98f5c',1.2,op(.6))+(c?dots(q,8,9,2,'#8a5318',op(.55)):''),'s'],
choufe:[56,1,()=>scal(48,12,14),'#f1e6c8',(q,c)=>f(ring(11,34,(x,y)=>o(12,x-2,y-2)),'#fffaf0',op(c?.4:1))+f(ring(6,15,(x,y)=>o(11,x-2,y-2)),'#fffdf6',op(c?.4:1))+f(ring(9,26,(x,y)=>o(3.5,x+4,y+5)),'#c9b582',op(.7))+(c?dots(q,30,48,4,'#7e4714',op(.5)):''),'sfc'],
chouft:[46,1,()=>scal(38,11,12),'#e8c98e',()=>f(ring(9,25,(x,y)=>o(9,x,y)),'#f3e2ba')+st('M0 34V6M0 14L-16-6M0 14L16-6M0 4V-18','#f8efd6',7)+f(ring(7,30,(x,y)=>o(3.4,x+3,y+3)),'#a86a24',op(.6)),'fc'],
brocoli:[14,6,()=>'M-4 15L-5 8C-13 9-17 1-12-4C-14-11-5-15 0-11C6-16 15-11 13-4C18 2 12 10 5 8L4 15z','#3d7434',q=>f('M-4 15L-4.6 9H4.6L4 15z','#a9c679')+dots(q,16,10,2.4,'#5fa046',op(.9))+dots(q,12,10,1.4,'#27501f',op(.7)),'s'],
chou:[36,2,()=>'M-34 20Q-28-28 34-26Q30 18-34 20z','#93b757',()=>st('M-32 19Q-14-12 30-22M-31 19Q-4 0 28-14M-32 19Q4 10 27-4M-33 19Q-20-16 14-24','#e6efc0',2.4)+st('M-10-20q12 4 38 2M-2 12q10-6 26-4','#a9713a',2.4,op(.5)),'s'],
choufarci:[21,4,()=>scal(18.5,7,11),'#83a94a',()=>st('M0 18V-16M0 8L-11-2M0 8L11-2M0-3L-8-12M0-3L8-12','#d9e6a8',1.8),'sf'],
poir:[11,8,()=>rr(21,14,3),'#d2de9d',()=>st('M-9-3.6h18M-9 0h18M-9 3.6h18','#93b25c',1.3),'s'],
poirl:[46,4,()=>rr(92,15,7),'#dfe6b4',()=>f('M6-7.5h33a7 7 0 0 1 7 7v1a7 7 0 0 1-7 7H6z','#8fb255')+st('M-40-3h80M-40 1h82M-38 4.6h76','#7a9c48',1,op(.6))+st('M-26-6v12M-4-6v12M20-6v12','#8a5a24',2.2,op(.4)),'r'],
carot:[7.4,8,()=>o(7.4),'#e3762a',()=>f(o(3.8),'#f39e55')+st(rays(6,4.4,6.4),'#c95f18',.8),''],
carotl:[40,5,()=>'M-40 0C-40-8-32-8-26-7Q10-5 42 0Q10 5-26 7C-32 8-40 8-40 0z','#e2722a',()=>st('M-26-5v4M-14-5v5M0 0v4M12-3v3','#b8540f',1.4)+st('M-39-2l-8-4M-40 0h-9M-39 2l-8 4','#5b9440',2.4),'rs'],
pdt:[12,8,q=>blob(q,12,7,.1,1.1,.9),'#e4b954',q=>dots(q,5,8,2,'#b67c25',op(.5)),'s'],
pdts:[14,9,()=>o(14),'#c98a30',()=>f(o(12.2),'#f0d389')+f(o(5,3,2),'#d9a03e',op(.35)),''],
pdta:[24,5,()=>rr(48,28,13),'#ddaa44',()=>st('M-16-11v22M-10-13v26M-4-13.5v27M2-13.5v27M8-13v26M14-12v24','#7e4e16',1.8)+st('M-18-9h32','#f7e0a0',2,op(.5)),'s'],
duch:[14,4,()=>scal(12.5,9,4.6),'#e2b04c',()=>st('M0 0q5-5 8 0q0 8-9 7q-8-3-5-11q6-7 14-2','#b0762a',1.8),'sf'],
bett:[9,8,()=>rr(17,16,4),'#8d1e4a','','s'],
champi:[12,6,()=>'M-12 1C-13-14 13-14 12 1C12 4 5 4 4.5 2.5L3.6 11H-3.6L-4.5 2.5C-5 4-12 4-12 1z','#ead7b2',()=>st('M-9.5 0C-9-10 9-10 9.5 0','#a5733f',1.6)+st('M-8 .6Q0-3 8 .6','#7a4d28',2.2),''],
citron:[11.4,2,()=>o(11.4),'#efbd1f',agr('#efbd1f','#fbe48a'),''],
cvert:[11.4,2,()=>o(11.4),'#5f9a30',agr('#5f9a30','#d4e78e'),''],
orange:[12.4,3,()=>o(12.4),'#e2761a',agr('#e2761a','#f9b04c'),''],
asperge:[42,6,()=>'M-44-3.5H28Q38-7 45 0Q38 7 28 3.5H-44z','#73a03f',()=>st('M-26-2l4 3M-6-2l4 3M12-2l4 3','#446f27',1.5)+st('M30-3l5 3l-5 3M36-3l4 3l-4 3','#4c6f39',1.4),'r'],
avo:[15,3,()=>'M-14 5C-12-13 12-13 14 5C10-3-10-3-14 5z','#4f7a2c',()=>st('M-11.5 1.5C-9-8.5 9-8.5 11.5 1.5','#dfe59b',4.4),''],
mais:[3.4,20,()=>o(3.4),'#f4c22e','','sf'],
maisr:[26,6,()=>'M-26 9Q0-19 26 9L20 14Q0-6-20 14z','#f1ba2d',()=>st('M-20 4l5 6M-13-1l4 7M-5-4l2 7M4-4l-2 7M12-1l-4 7M19 4l-5 6','#c07d12',1.4),'s'],
pois:[4.4,16,()=>o(4.4),'#71aa3b','','sf'],
pch:[5.4,14,()=>o(5.4),'#dbaa62','','sf'],
hblanc:[7,14,()=>'M-7 1C-8-6 0-6 3-5C9-4 9 4 4 5C1 5 0 2-2 3C-4 6-7 5-7 1z','#f1e5c8','','s'],
hrouge:[7,12,()=>'M-7 1C-8-6 0-6 3-5C9-4 9 4 4 5C1 5 0 2-2 3C-4 6-7 5-7 1z','#7e2826','','s'],
oignon:[12,4,()=>o(12)+o(9),'#a8558c',()=>st(o(9.8),'#f4dbe8',1.6)+st(o(5.4),'#b96a9c',2),'ep'],
oigd:[14,5,()=>o(14),'#a8602a',()=>st(o(11.6)+o(8)+o(4.4),'#f0cf94',2)+f(o(1.8),'#f0cf94'),'s'],
ail:[6,5,()=>'M0-7C6-4 6 5 0 6S-6-4 0-7z','#f4ead2',()=>st('M0-5Q2 0 0 5','#d3bd8f',1),'s'],
epin:[11,8,()=>leaf(11,9),'#2f6b36',()=>st('M0-8V10M0-2l4-3M0 3l-4-3','#7fae62',1.1),''],
laitue:[19,8,()=>scal(15.5,9,6.4),'#7db143',()=>st('M0 14V-12M0 4l-8-7M0 4l8-7M0-4l-6-6M0-4l6-6','#d5e8a0',1.7),'s'],
fenouil:[19,6,()=>'M-17 15C-22-6-6-17-4-19L0-6L4-19C8-15 22-6 17 15Q0 21-17 15z','#e3ebc3',()=>st('M-11 14Q-12-2-4-10M-4 16Q-5 2 0-4M5 16Q6 2 1-4M12 14Q12-2 4-10','#a4bd74',1.5)+st('M-4-18l-3-5M4-18l3-5','#5f9440',2.2),''],
poiv:[12,7,()=>'M-12 4C-9-10 9-10 12 4L8 6C5-3-5-3-8 6z','#d23f28',()=>st('M-9 2C-6-6 6-6 9 2','#f08a68',1.3),''],
pim:[4.4,8,()=>o(4.4)+o(2),'#cf2a1a','','e'],
olive:[5.6,7,()=>o(5.6),'#33273a',()=>f(o(2),'#8c5a3a'),'sf'],
capre:[2.6,12,()=>o(2.6),'#5d7a34','','sf'],
chat:[9,5,q=>blob(q,9,7,.12),'#96622f',()=>st('M-4-3Q0 1 5-2','#5c3512',1.4),'s'],
figue:[13,5,()=>o(13),'#532650',()=>f(o(11),'#ecc9ae')+f(o(8.6),'#b53f57')+f(ring(9,5,(x,y)=>o(1.1,x,y)),'#f2ca8a'),''],
past:[13,8,()=>rr(25,22,3),'#dc4257',()=>f(o(1.2,-5,-3)+o(1.2,4,2)+o(1.2,-1,6)+o(1.2,7,-5),'#3a1620'),'s'],
courge:[24,7,()=>'M-24 8C-18-16 18-16 24 8L17 11C12-4-12-4-17 11z','#e58a2a',()=>st('M-21 7C-16-12 16-12 21 7','#a45312',2.4)+st('M-14 6C-9-2 9-2 14 6','#f7b765',1.4),'s'],
potim:[58,1,()=>scal(50,9,20),'#d86f22',q=>st(rays(9,24,52),'#a34a10',3,op(.7))+f(o(27),'#f1a84f')+f(o(23),'#6d3a22')+dots(q,34,19,3.4,'#a5653a')+dots(q,14,18,2.6,'#f0dfb4')+dots(q,10,18,2,'#4f8f38'),'sfc'],
courgeb:[40,2,()=>'M-42 2C-44-18-22-22-8-12Q6-8 30-10C44-9 44 12 30 12Q6 10-8 15C-22 24-41 20-42 2z','#dd8a35',()=>f('M-36 2C-37-13-22-16-10-8Q6-4 29-6C38-5 38 8 29 8Q6 6-10 11C-22 18-35 15-36 2z','#f0a549')+f(el(9,8,-23,1),'#a85a18'),'s'],
fraise:[9,6,()=>'M0 10C-9 4-11-5-5-8Q0-9 5-8C11-5 9 4 0 10z','#d5303a',()=>f(o(.8,-3,-2)+o(.8,3,-2)+o(.8,0,3),'#fbd98a')+st('M-4-8L0-6L4-8M0-6v-4','#4f8f38',2),'s'],
pomme:[15,9,()=>'M-15 6C-13-12 13-12 15 6Q0 1-15 6z','#f3dc9c',()=>st('M-14.4 4C-12-10.6 12-10.6 14.4 4','#c23a2a',1.8)+st('M-8-1Q0-4 8-1','#dcb55e',1.2),''],
poire:[26,3,()=>'M0-27C7-26 7-13 11-4C19 7 15 25 0 25S-19 7-11-4C-7-13-7-26 0-27z','#c79a3e',()=>f('M0-23C4-22 4-11 8-3C15 7 12 21 0 21S-15 7-8-3C-4-11-4-22 0-23z','#f3e1ab')+f(el(4.6,6.4,0,8),'#a9742e')+st('M0-27v-6','#6b4420',2.6),''],
banane:[9,7,()=>o(9),'#e9cf7c',()=>f(o(7.4),'#f8ecc0')+f(ring(3,2,(x,y)=>o(.9,x,y)),'#8a6a35'),''],
mangue:[7,9,()=>rr(13,12,3),'#f4a625','','s'],
noix:[8,5,()=>scal(6.8,6,4),'#a8733b',()=>st('M0-6V6M-4-3q3 1 0 6M4-3q-3 1 0 6','#6d4419',1.3),'s'],
herbe:[7,8,()=>'M0 7Q-1 2-6 1Q-7-4-2-3Q-3-8 1-8Q5-7 3-3Q8-4 6 1Q1 2 0 7z','#4f9238',()=>st('M0 6V-4','#a5cf7a',.9),''],
menthe:[10,4,()=>leaf(10,7.5),'#3c8a42',()=>st('M0-8V9M0-2l4-3M0-2l-4-3M0 3l4-3M0 3l-4-3','#8fcb82',1),''],
ciboule:[3.2,14,()=>o(3.2)+o(1.4),'#69ab42','','ep'],
sesame:[1.9,30,()=>el(1.9,1.2),'#f7ecd0','','p'],
snoir:[1.8,30,()=>el(1.8,1.1),'#1d1a1c','','p'],
flocons:[1.7,26,()=>rr(3.2,2,.6),'#c42a17','','p'],
poivre:[1.1,36,()=>o(1.1),'#2a201b','','p'],
sucre:[1.2,60,()=>o(1.2),'#fff','','p'],
aneth:[11,5,()=>o(.6),'#5b9140',()=>st('M0 10V-9M0 5l-5-4M0 5l5-4M0 0l-6-4M0 0l6-4M0-4l-4-4M0-4l4-4','#5b9a40',1.3),'p'],
cacah:[3.3,18,q=>blob(q,3.3,6,.25),'#dba95d','','s'],
pist:[3.6,16,q=>blob(q,3.6,6,.2),'#93b348','','s'],
amande:[6.6,8,()=>leaf(6.6,4.4),'#ecd2a2',()=>st('M0-4V4','#c49a5c',.9),''],
pignon:[4.6,12,()=>leaf(4.6,3),'#eed8a4','','s'],
cajou:[7,7,()=>'M-7 2C-6-7 6-7 7 2C6 5 3 5 2 2C1 0-1 0-2 2C-3 5-6 5-7 2z','#ecd0a0','','s'],
noisette:[6,7,()=>o(6),'#a96a33',()=>f(o(2,1,2),'#e3c08c'),'sf'],
grenade:[3.2,16,()=>o(3.2),'#b81e3a','','sf'],
parm:[10,6,q=>blob(q,10,5,.24,1.1,.7),'#f4e5b8',()=>st('M-6 0L5-2','#dcc27e',1),''],
feta:[6,9,()=>rr(11,10,1.6),'#fdfaf1',()=>st('M-3-1h2M2 2h2','#ddd5bf',1),'s'],
bleu:[6.4,7,q=>blob(q,6.4,6,.18),'#f1efe2',()=>f(o(1.2,-2,-1)+o(1.4,2,1)+o(.9,0,3),'#5b7f9a'),'s'],
burrata:[23,1,q=>blob(q,23,10,.05),'#fdfbf5',()=>st('M-15 2Q-12-14 4-16','#fff',3)+st('M-6 15Q8 16 15 3','#d8d0bb',2)+f(el(5,2.4,7,-5)+o(1.8,13,-9)+o(1.4,-3,3),'#cfa52e',op(.5)),'s'],
hall:[17,4,()=>rr(32,20,3),'#ecd9a6',()=>st('M-9-9l4 18M-1-9l4 18M7-9l4 18','#9a6120',2.4,op(.8)),'s'],
crouton:[7.6,8,()=>rr(14,13,2.4),'#cc9148',()=>st('M-3-2h2M2 2h2','#8f5a1e',1.2),'s'],
choc:[4.4,10,()=>rr(8,7,1.4),'#3b1e13','','s'],
pruneau:[9,5,q=>blob(q,9,7,.12),'#35202c',()=>st('M-4-2Q0 1 4-3','#6a4658',1.2),'s'],
ravi:[19,6,()=>'M-19 7C-17-14 17-14 19 7Q0 13-19 7z','#f1e0bc',()=>st('M-13-1l3 5M-7-5l2 6M0-7v7M7-5l-2 6M13-1l-3 5','#c9a868',1.4)+st('M-16 7Q0 11.6 16 7','#b97a2c',2.4,op(.7)),'as'],
bao:[18,6,()=>o(18),'#f6edd9',()=>st(ring(9,1,(x,y)=>`M${n1(x*4)} ${n1(y*4)}Q${n1(x*8-y*4)} ${n1(y*8+x*4)} ${n1(x*13)} ${n1(y*13)}`),'#cdb98f',1.4)+f(o(2.6),'#d9c49a'),'sfa'],
ravc:[15,8,()=>{let s='M-13-13';for(const[a,b]of[[1,0],[0,1],[-1,0],[0,-1]])for(let i=0;i<5;i++)s+=`q${n1(a*2.6+b*2.2)} ${n1(b*2.6-a*2.2)} ${a*5.2} ${b*5.2}`;return s+'z'},'#f0d68c',()=>f(o(8.4),'#f7e6b0')+f(o(8.4),'url(#vS)',op(.6)),''],
nem:[30,5,()=>rr(62,16,7.5),'#bf772a',()=>st('M-24-3q8 5 14 0M-6 4q9-6 18-1M14-4q6 4 12 1','#7e4610',1.4,op(.7))+st('M-26-5h46','#f0be74',2,op(.5)),'rs'],
roul:[32,4,()=>rr(66,19,9),'#eef0e2',()=>st('M-26-3h22M2-3h24','#ef8f6c',4.4)+st('M-26 3.4h52','#7db143',4)+st('M-20 .4h40','#f0a04c',1.8)+f(rr(66,19,9),'#fff',op(.34)),'r'],
sushi:[14.5,7,()=>o(14.5),'#1f2a2a',()=>f(o(12.8),'#f8f4e9')+f(rr(7,6,1.4,-2.6,0),'#ee8450')+f(rr(5,6,1.4,4,0),'#86ab4c')+dots(rnd(3),16,11,.8,'#d8cfb6'),'a'],
gal:[19,5,q=>blob(q,19,11,.07),'#c4812f',q=>dots(q,12,14,2,'#8a5016',op(.45))+dots(q,8,14,1.8,'#f0c67c',op(.6)),'s'],
frite:[20,14,()=>rr(40,8,3),'#8b4a50',()=>st('M-16-1h32','#e0b57c',3.4),'s'],
anneau:[17,7,()=>o(17)+o(9),'#c98c3a',q=>f(ring(14,13,(x,y)=>o(1.5,x+q()*2,y+q()*2)),'#8f5719',op(.5)),'e'],
chips:[16,9,q=>blob(q,16,9,.12),'#d79d42',q=>dots(q,7,11,2,'#8f5716',op(.5))+st('M-9-4Q0-9 9-4','#f5d692',1.8,op(.7)),''],
crack:[20,6,()=>rr(38,34,4),'#dcb068',()=>f(ring(8,11,(x,y)=>o(1,x,y)),'#8f6424'),'s'],
cann:[42,5,()=>rr(88,20,9),'#efd79c',()=>f('M-30-10Q-10-14 10-10T34-9V9Q14 13-6 9T-30 9z','#b8391f',op(.85))+f(o(4,-14,0)+o(5,6,-2)+o(3.4,22,3),'#fbf2dc'),'r'],
penne:[11,18,()=>rr(24,8.6,2),'#efc967',()=>st('M-9-1.8h17M-9 1.4h17','#c99a38',1)+f(el(1.6,3,10.4),'#9a6c22'),'s'],
tube:[9,20,()=>o(9)+o(5.6),'#f0d07c',()=>f(o(5.6),'#8c371a')+f(o(5.6),'url(#vI)'),'f'],
orec:[8,20,q=>blob(q,8,8,.08),'#eed08e',()=>f(o(4.8,.6,.6),'#d3ab5e')+st('M-3.4-2.4q3-2.4 6 0','#f9e6b8',1.2),''],
gno:[10,15,()=>rr(19,14,6.6),'#f1dda4',()=>st('M-5-5v10M-1.4-6v12M2.4-6v12M6-5v10','#cfa95a',1),'s'],
orzo:[4.6,44,()=>leaf(4.8,2.6),'#f3dfa8','','s'],
coq:[19,8,()=>'M-18 0C-18-14 18-14 18 0S-18 14-18 0z','#ecc873',()=>f(el(12,6),'#fdf8ec')+f(o(1.6,-5,0)+o(1.8,3,-1)+o(1.4,8,2),'#4c7d3a')+st('M-16-4l3 2M-11-8l2 3M-3-10v3M5-10v3M12-8l-2 3','#b98a34',1.3),''],
tteok:[15,9,()=>rr(32,11,5.4),'#fbf5e8','','s'],
naan:[52,2,q=>blob(q,46,11,.07,1.1,.78),'#edd5a4',q=>dots(q,9,32,5,'#99622a',op(.65))+dots(q,8,34,3,'#6b3c14',op(.6))+st('M-30-10Q-8-24 18-18','#fff3d6',4,op(.5)),'s'],
pitas:[38,2,()=>'M-38-9A38 38 0 0 0 38-9z','#e3bd7e',q=>f(Array.from({length:9},(_,i)=>o(6.4,-30+i*7.5,-11+(q()-.5)*5)).join(''),'#7fb045')+f(Array.from({length:5},(_,i)=>o(5.6,-24+i*12,-12)).join(''),'#74402a')+f(o(4.6,-14,-14)+o(4.6,10,-14)+o(4.6,24,-11),'#d2321f')+dots(q,6,16,3,'#a86d2c',op(.5)),'s'],
taco:[38,3,()=>'M-36 13A36 36 0 0 1 36 13z','#e9c27a',q=>f(Array.from({length:10},(_,i)=>o(5.6,-32+i*7.1,15+(q()-.5)*4)).join(''),'#7fb045')+f(Array.from({length:6},(_,i)=>o(5.4,-25+i*10,11)).join(''),'#6b3521')+st('M-24 8q8 6 14 0t14 0t14 0','#f0b93a',4)+dots(q,8,18,2.4,'#a86d2c',op(.5)),'s'],
bag:[84,3,()=>'M-84 0C-80-15-60-15-40-15H40C60-15 80-15 84 0C80 15 60 15 40 15H-40C-60 15-80 15-84 0z','#c5863b',()=>st('M-56 6L-40-9M-28 7L-10-9M2 7L20-9M32 7L50-9','#f3ddb0',6)+st('M-56 6L-40-9M-28 7L-10-9M2 7L20-9M32 7L50-9','#fff6e0',2,op(.7)),'rs'],
sand:[84,1,()=>rr(170,66,24),'#c98a3e',(q,c)=>f('M-85 2Q-74-10-62 0T-38 0T-14 0T10 0T34 0T58 0T85 2V16H-85z','#7fb045')+f(rr(158,12,5,0,14),c||'#a85a34')+f(ring(1,0,()=>'')+[-56,-24,8,40].map(x=>el(13,5,x,6)).join(''),c?'#efe0bd':'#d2321f')+f('M-85 14H85Q86 33 61 33H-61Q-86 33-85 14z','#d9a052')+st('M-52-20l18 10M-16-22l18 11M20-22l18 11','#f5dfb0',5,op(.85)),'sc'],
wrap:[44,2,()=>rr(88,34,13),'#e8cb92',q=>f(el(9,15,37),'#f6e6c0')+f(el(6.6,11,37.5),'#7fb045')+f(o(3.4,37,-5)+o(3,39,3),'#d2321f')+f(o(3,35,5),'#f0c040')+dots(q,8,14,3.4,'#a86d2c',op(.45))+st('M-36-8Q-10-13 20-9','#fff3d6',3,op(.5)),'rs'],
croque:[40,2,()=>rr(76,70,9),'#b9762c',q=>f(rr(66,60,7),'#efc25c')+dots(q,14,26,4.6,'#b8691c',op(.55))+dots(q,8,24,4,'#fff0bd',op(.7)),'s'],
toast:[40,2,()=>'M-30-22C-46-34-32-44-18-41H18C32-44 46-34 30-22V32Q30 38 24 38H-24Q-30 38-30 32z','#b9782f',q=>f('M-26-23C-36-32-28-38-17-36H17C28-38 36-32 26-23V30Q26 34 22 34H-22Q-26 34-26 30z','#f0d9a8')+dots(q,16,26,1.4,'#cda761'),'f'],
bun:[24,6,()=>o(24),'#c67d33',()=>st('M-14-9Q-6-19 6-17','#f8d9a0',4,op(.75)),'sf'],
hallot:[72,1,()=>'M-72 0C-60-16-52-20-40-16Q-26-28-12-20Q0-30 14-20Q28-28 42-16C54-19 62-14 72 0C62 14 54 19 42 16Q28 28 14 20Q0 30-12 20Q-26 28-40 16C-52 20-60 16-72 0z','#b46c28',()=>st('M-58-9Q-40 14-24 18M-40-15Q-24-6-10 18M-12-19Q0-8 16 18M14-19Q28-8 42 14M42-15Q50-4 58 9M-58 9Q-46 0-40-15M-26 18Q-14 4-12-19M2 22Q12 6 14-19M30 18Q40 4 42-15','#7b410f',2.4)+st('M-46-6Q-34-14-26-8M-18-12Q-8-20 2-12M8-12Q18-18 28-10','#f3cf8f',4,op(.6)),'sc'],
painm:[74,1,()=>'M-74 26V-14Q-74-34-52-34Q-36-34-26-26Q-14-34 0-34T26-26Q36-34 52-34Q74-34 74-14V26Q74 34 66 34H-66Q-74 34-74 26z','#c27a31',()=>st('M-26-25V32M26-25V32','#8a4c14',2.4,op(.7))+st('M-62-18Q-52-26-40-22M-14-22Q0-28 12-22M38-22Q50-27 60-19','#f7d79c',4.4,op(.7)),'sc'],
feuil:[17,7,()=>o(17),'#cd9140',()=>st('M0 0q4-4 6 1q0 7-7 6q-8-2-6-10q4-9 14-6q8 5 5 14q-4 6-10 6','#7c4a1a',2.2)+st('M-12-7Q-6-14 3-13','#f7dba2',2.2,op(.7)),'s'],
triangle:[24,6,()=>'M0-22Q3-24 6-20L23 13Q24 18 19 18H-19Q-24 18-23 13L-6-20Q-3-24 0-22z','#cd8f38',()=>st('M-14 14L4-16M-2 16L14-2','#8a5316',1.6,op(.7))+st('M-6-10L-16 9','#f5d290',2.4,op(.6)),'s'],
strudel:[74,1,()=>rr(150,56,22),'#c98a3a',()=>st('M-52 14L-38-14M-26 16L-12-16M0 16L14-16M26 16L40-16M50 12L60-8','#8a5014',2.6)+st('M-60-12Q-30-24 20-21','#f7d9a0',4,op(.55)),'sc'],
well:[33,2,()=>o(33),'#c98635',()=>f(o(28),'#53351f')+f(o(23.5),'#a94a3c')+f(o(18.5),'#d8716a')+st(ring(12,30.5,(x,y)=>`M${n1(x)} ${n1(y)}l1 1`),'#f3cf90',2),''],
pastil:[62,1,()=>o(62),'#cb8d38',q=>f(o(55),'#f7efe0',op(.75))+st('M-52-18L18 52M-52 14L-14 52M-46-34L34 46M-22-52L52 22M10-54L54-10M52-18L-18 52M52 14L14 52M46-34L-34 46M22-52L-52 22M-10-54L-54-10','#7a4313',2,op(.8)),'sfc'],
gateau:[62,1,()=>o(62),'#c98d3b',(q,c)=>f(o(56),c?'#fff':'#e6b35e',op(c?.12:1))+dots(q,18,48,3,'#8a5318',op(.25))+st('M0 0L62-14M0 0L50 38','#3a2010',1.6,op(.55))+dots(q,40,52,1.1,'#fff',op(.7)),'sfc'],
cake:[70,1,()=>rr(142,62,14),'#b26d2b',()=>f('M-58-4Q-30-14 0-5T58-6Q30 12 0 5T-58-4z','#eec684')+st('M-58-22h110','#e6ae68',4,op(.4)),'sc'],
crepes:[62,1,()=>o(62),'#c99344',(q,c)=>f(o(60,-1,-2),c||'#f0d08c')+st(o(57,-1,-2),c?'#6f8233':'#c08a3c',1.6)+dots(q,46,48,3.4,c?'#71862f':'#b87a30',op(.45))+dots(q,20,46,5,'#fbe6b4',op(c?.25:.6)),'fc'],
panc:[34,3,()=>o(34),'#e9c478',()=>f(o(30.5),'#c6883a')+f(o(25,-2,-2),'#d59b4c',op(.7)),'sf'],
painc:[36,2,()=>rr(76,44,12),'#c67f33',()=>st('M-28-10h56M-28 10h56','#8a4c14',2,op(.7))+f(el(4,6,-34,-9)+el(4,6,-34,9)+el(4,6,34,-9)+el(4,6,34,9),'#3b1e13'),'s'],
carre:[22,6,()=>rr(40,40,4),'#4a2617',q=>dots(q,8,15,1.5,'#fff',op(.3))+st('M-15-15h28','#fff',2,op(.18)),'s'],
cook:[23,6,q=>blob(q,23,12,.04),'#c78c46',q=>dots(q,7,16,3,'#6b3c18')+st('M-10 4l6 5M4-10l5 6','#8f5b22',1.4,op(.7)),'s'],
flanr:[50,1,()=>o(50),'#f1cf86',()=>f(o(44),'#c47a22',op(.75))+f(o(36,-2,-2),'#e2a044',op(.6))+st('M-28-18Q-14-34 8-32','#fff',5,op(.5)),'sfc'],
boule:[26,3,q=>scal(23,13,6),'#f3e7cb',q=>dots(q,10,18,2.6,'#fff',op(.5))+st('M-14-4Q0-14 14-6M-13 6Q0-2 15 4','#000',1.4,op(.12)),'sf'],
popc:[10,24,()=>scal(7.6,5,5),'#fdf5e0',()=>f(o(2.4,1,1),'#e0a84c')+st('M-5-2q2-4 5-3','#fff',1.4),'s'],
galr:[70,1,()=>scal(66,30,7.4),'#c37e2a',()=>st(ring(14,1,(x,y)=>`M0 0Q${n1(x*34-y*22)} ${n1(y*34+x*22)} ${n1(x*61)} ${n1(y*61)}`),'#f3cf8a',2.4)+st('M-40-28Q-22-50 6-50','#fff0c8',5,op(.4)),'sfc'],
buche:[72,1,()=>rr(150,58,26),'#5a3220',()=>st('M-58-12Q-20-18 20-12T62-14M-62 2Q-20-4 24 2T64 0M-58 15Q-10 10 58 14','#fff',2,op(.35))+f(el(9,21,64),'#f0d9a8')+st('M64-12q6 12 0 24M64-5q3 5 0 10','#9a6334',2),'sc'],
rose:[22,6,()=>scal(19,8,8),'#d9a55a',()=>st(o(15),'#c23a2a',3)+st(o(10,1,0),'#f3dc9c',3.4)+st(o(5.4,0,1),'#c23a2a',2.6)+f(o(2.4),'#f3dc9c'),'sf'],
pud:[48,1,()=>o(48),'#41241a',q=>dots(q,22,40,3.4,'#22100a',op(.7))+f(blob(q,31,9,.2),'#fdf9f0')+f('M0-2Q-14-14-18-2Q-12 6 0-2zM0-2Q14-14 18-2Q12 6 0-2z','#2f7a3a')+f(o(3.4,-2,2)+o(3.4,4,2)+o(3.4,1,-3),'#d2321f'),'sfc'],
chch:[7,32,q=>blob(q,7,7,.16),'#9a5528','','s'],
bar:[17,9,()=>'M-18 8L-8-10H18L8 10H-16z','#c4852f',q=>dots(q,9,9,2.4,'#7d4c1c')+dots(q,5,8,1.6,'#f0d8a0'),'s'],
muffin:[22,5,()=>scal(20,16,4.4),'#d89a48',(q)=>f(o(16),'#fff',op(.2))+dots(q,8,13,2,'#5b9140'),'sf'],
broch:[70,3,()=>rr(112,20,8),'#b8672a',()=>st('M-86 0H86','#d9b479',2.6)+[-44,-22,0,22,44].map((x,i)=>f(rr(20,20,5,x),i%2?'#d23f28':'#c98139')+f(rr(20,20,5,x),'url(#vS)')).join(''),'r'],
beurre:[20,4,()=>o(20),'#f4dd8c',q=>dots(q,20,16,1.7,'#4f8f38')+dots(q,8,15,1.4,'#c33222')+st(o(18.4),'#fff',1.4,op(.5)),''],
mosa:[34,2,()=>rr(66,58,4),'#5f8f3d',()=>f([-22,-7.4,7.4,22].flatMap(x=>[-18,0,18].map(y=>o(6.8,x,y))).join(''),'#e4ecc0')+st([-22,-7.4,7.4,22].flatMap(x=>[-18,0,18].map(y=>o(4,x,y))).join(''),'#8fb255',1.6),''],
tartl:[30,4,()=>rr(56,52,6),'#c98a3a',(q,c)=>f(rr(42,38,4),'#efc97c')+(c?f([-12,-4,4,12].map(x=>el(5.6,15,x)).join(''),'#f3dc9c')+st([-12,-4,4,12].map(x=>`M${x+4}-12q3 12 0 24`).join(''),'#c23a2a',1.4):f(o(8,-9,-7)+o(8,9,-6)+o(8,-7,9)+o(8,9,9),'#d2321f')+f(o(6),'#fdfbf5')),'s'],
brie:[54,1,()=>o(54),'#f6eedb',q=>f('M0 0L54-10A54 54 0 0 1 36 40z','#f3d98c')+st('M0 0L54-10','#3a2c22',2.4)+dots(q,20,46,1.6,'#d8cba8'),'sfc'],
sapin:[66,1,()=>'M0-74L20-44H12L32-16H22L44 14H30L54 46H8V64H-8V46H-54L-30 14H-44L-22-16H-32L-12-44H-20z','#ee8b5e',q=>st('M-10-40Q0-34 10-40M-18-10Q0-2 18-10M-28 18Q0 28 28 18M-38 42Q0 52 38 42','#fdf5ea',4)+f(ring(12,1,(x,y)=>o(2.4,x*18,y*34+10)),'#4f8f38')+f(o(5,0,-74),'#f4c22e'),'fc'],
coupelle:[21,1,()=>o(21),'#f3f0e8',(q,c)=>f(o(17),c||'#c33222')+f(o(17),'url(#vI)')+st('M-9-7Q-3-13 5-11','#fff',2.4,op(.45)),''],
burger:[66,1,()=>'M-64 8C-64-40-40-58 0-58S64-40 64 8V34Q64 52 46 52H-46Q-64 52-64 34z','#c98238',(q,c)=>f('M-64-6C-62-42-38-58 0-58S62-42 64-6z','#cf8a3e')+f('M-70 2Q-62-10-52 0T-32 0T-12 0T8 0T28 0T48 0T70 2V8H-70z','#7fb045')+f(rr(126,11,5,0,9),'#d2321f')+(c?f('M-60 12H60Q48 26 30 19Q10 34-14 20Q-40 28-60 12z','#fdfaf4')+f(el(17,8,4,14),'#f3a51d'):f('M-62 12H62L44 26L24 14L4 30L-18 14H-40L-50 23z','#f4b92e'))+f(rr(132,18,8,0,28),'#5c2e1c')+f('M-62 38H62V40Q60 56 44 56H-44Q-60 56-62 40z','#d9994c')+f([-34,-16,4,22,38,-24,-4,14,30].map((x,i)=>el(3.2,2,x,i<5?-40+Math.abs(x)*.25:-28)).join(''),'#fbecc4')+st('M-46-22Q-32-46-6-50','#f7d49a',5,op(.5)),'fc'],
};
const alias={basilic:'menthe'};

/* fonds, dessinés dans l'ouverture du récipient */
const inside=(z,q,m=0)=>{for(let i=0;i<20;i++){if(z.w){return[(q()*2-1)*(z.w-m),(q()*2-1)*(z.h-m)]}const a=q()*6.283,d=Math.sqrt(q())*(z.r-m);return[Math.cos(a)*d,Math.sin(a)*d]}};
const full=(z,c,e)=>z.w?f(rr(2*z.w,2*z.h,z.c||8),c,e):f(o(z.r),c,e);
const strands=(z,q,n)=>{let d='';const R=z.w?Math.min(z.w,z.h)*1.05:z.r*.9;for(let i=0;i<n;i++){const cx=(q()-.5)*(z.w?z.w*1.1:R*.42),cy=(q()-.5)*R*.42,r=5+Math.sqrt(q())*R*.74,a=q()*6.283,s=1+q()*2.2,b=a+s;d+=`M${n1(cx+Math.cos(a)*r)} ${n1(cy+Math.sin(a)*r)}A${n1(r)} ${n1(r*(.82+q()*.3))} 0 ${s>3.14?1:0} 1 ${n1(cx+Math.cos(b)*r)} ${n1(cy+Math.sin(b)*r)}`}return d};
const grains=(z,q,n,l)=>{let d='';for(let i=0;i<n;i++){const[x,y]=inside(z,q,z.r?z.r*.14:7),a=q()*6.283;d+=`M${n1(x)} ${n1(y)}l${n1(Math.cos(a)*l)} ${n1(Math.sin(a)*l)}`}return d};
const B={
soupe:(z,q,c)=>full(z,c)+f(Array.from({length:12},()=>{const[x,y]=inside(z,q,8);return o(n1(1.4+q()*3),x,y)}).join(''),'#fff',op(.13))+full(z,'url(#vI)'),
creme:(z,q,c)=>full(z,c)+st(z.w?`M${-z.w*.7} ${-z.h*.3}q${z.w*.35} ${-z.h*.5} ${z.w*.7} 0t${z.w*.7} 0M${-z.w*.7} ${z.h*.3}q${z.w*.35} ${-z.h*.5} ${z.w*.7} 0t${z.w*.7} 0`:`M0 0q${n1(z.r*.2)} ${n1(-z.r*.24)} ${n1(z.r*.36)} 0q${n1(z.r*.04)} ${n1(z.r*.42)} ${n1(-z.r*.42)} ${n1(z.r*.36)}q${n1(-z.r*.5)} ${n1(-z.r*.12)} ${n1(-z.r*.36)} ${n1(-z.r*.6)}q${n1(z.r*.26)} ${n1(-z.r*.54)} ${n1(z.r*.84)} ${n1(-z.r*.36)}q${n1(z.r*.4)} ${n1(z.r*.3)} ${n1(z.r*.28)} ${n1(z.r*.74)}`,'#fff',4.4,op(.3))+st(`M${-z.x*.5} ${z.x*.42}q${z.x*.5} ${z.x*.4} ${z.x} 0`,'#000',3,op(.1))+full(z,'url(#vI)'),
puree:(z,q,c)=>f(blob(q,z.x*.88,11,.07,z.w?z.w/z.x:1,z.w?z.h/z.x:1),c)+f(Array.from({length:22},()=>{const[x,y]=inside(z,q,z.x*.24);return o(n1(3+q()*6),x,y)}).join(''),'#fff',op(.2))+f(Array.from({length:18},()=>{const[x,y]=inside(z,q,z.x*.24);return o(n1(2+q()*3),x,y)}).join(''),'#7a4a10',op(.12)),
riz:(z,q,c='#f8f3e6')=>f(blob(q,z.x*.9,12,.05,z.w?z.w/z.x:1,z.w?z.h/z.x:1),c)+st(grains(z,q,150,4.4),'#7a5a20',2.2,op(.16))+st(grains(z,q,130,4.4),'#fff',2.2,op(.72)),
semoule:(z,q,c='#e9c267')=>f(blob(q,z.x*.9,12,.05),c)+st(grains(z,q,170,.4),'#9a6c1c',2.6,op(.35))+st(grains(z,q,170,.4),'#fff0bd',2.6,op(.8)),
lent:(z,q,c)=>full(z,c,op(.55))+st(grains(z,q,190,.5),c,5)+st(grains(z,q,120,.5),'#000',4.4,op(.22))+st(grains(z,q,120,.5),'#fff',2,op(.3))+full(z,'url(#vI)'),
nouilles:(z,q,c)=>{const d=strands(z,q,34),e=strands(z,q,24);return f(blob(q,z.x*.78,10,.06,z.w?1.3:1),c)+st(d,'#3a2408',5.4,op(.28))+st(d,c,4.2)+st(e,'#3a2408',5.2,op(.25))+st(e,c,4)+st(e,'#fff',1.1,op(.42))},
ruban:(z,q,c)=>{const d=strands(z,q,13),e=strands(z,q,9);return f(blob(q,z.x*.78,10,.06),c)+st(d,'#3a2408',12.4,op(.24))+st(d,c,10.6)+st(e,'#3a2408',12.4,op(.24))+st(e,c,10.6)+st(e,'#fff',2.4,op(.35))},
salade:(z,q,c)=>{let s='';for(let i=0;i<13;i++){const a=i*2.4,d=z.x*.66*Math.sqrt(i/12.5);s+=item('laitue',Math.cos(a)*d*(z.w?z.w/z.x:1),Math.sin(a)*d,q()*360,1.15,c||['#7db143','#6a9f39','#94c05a'][i%3],q)}return s},
gratin:(z,q,c='#e2ab4a')=>full(z,c)+f(Array.from({length:26},()=>{const[x,y]=inside(z,q,5);return o(n1(3+q()*7),x,y)}).join(''),'#fbe3a6',op(.55))+f(Array.from({length:22},()=>{const[x,y]=inside(z,q,4);return o(n1(2+q()*5),x,y)}).join(''),'#8f4d12',op(.4))+full(z,'url(#vI)'),
croute:(z,q)=>full(z,'#cd8f3c')+st(`M${-z.r*.8} -20L${z.r*.8} -20M${-z.r*.95} 4H${z.r*.95}M${-z.r*.8} 28H${z.r*.8}M-26 ${-z.r*.9}V${z.r*.9}M0 ${-z.r*.98}V${z.r*.98}M26 ${-z.r*.9}V${z.r*.9}`,'#8a4f14',5,op(.5))+st(`M${-z.r*.8} -22L${z.r*.8} -22M${-z.r*.95} 2H${z.r*.95}M${-z.r*.8} 26H${z.r*.8}M-28 ${-z.r*.9}V${z.r*.9}M-2 ${-z.r*.98}V${z.r*.98}M24 ${-z.r*.9}V${z.r*.9}`,'#edbd6c',4.4),
filo:(z,q,c)=>full(z,c||'#cf9238')+Array.from({length:12},(_,i)=>{const[x,y]=inside(z,q,12);return st(`M${n1(x-18)} ${n1(y)}q9-9 18 0t18-2`,i%2?'#f9dea4':'#8a5316',2.6,op(.7))}).join('')+full(z,'url(#vI)'),
};

/* récipients : dessin, zone utile */
const GLZ=[['#f4f1ea','#e3ddd1'],['#56728c','#7d98ae'],['#39424c','#55606b'],['#b9c7ae','#d2dcc8'],['#b7734d','#cf9270'],['#e9e2d2','#d6ccb7'],['#8e9aa6','#aeb8c1']];
const ENA=['#c8432b','#274f86','#e08a2c','#3a6b52','#e4d9c2','#7a2632'];
const sh=(d,e='')=>f(d,'#000',` opacity=".34" transform="translate(4 7)"${e}`);
const wood=(d,q)=>sh(d)+f(d,'#a9743f')+f(d,'url(#vW)')+st(Array.from({length:7},(_,i)=>`M-104 ${-58+i*19+q()*5}q50 ${n1((q()-.5)*14)} 104 0t104 0`).join(''),'#6d431c',1.2,op(.4));
const V={
a:(q,g)=>[{r:62,x:62},sh(o(84))+f(o(84),g[0])+f(o(84),'url(#vP)')+f(o(66),g[1])+f(o(64),g[0])+st('M-70-34A78 78 0 0 1-26-74','#fff',3,op(.5))],
b:(q,g)=>[{r:67,x:67},sh(o(82))+f(o(82),g[0])+f(o(82),'url(#vP)')+f(o(75),g[1])+f(o(75),'url(#vI)')+f(o(67),g[1])],
r:(q,g)=>[{r:46,x:46},sh(o(80))+f(o(80),g[1])+f(o(80),'url(#vP)')+f(o(60),g[1])+sh(o(54))+f(o(54),g[0])+f(o(54),'url(#vP)')+f(o(46),g[1])],
p:()=>[{r:70,x:70},sh(o(82))+`<g transform="rotate(32)">${sh(rr(96,20,9,122))+f(rr(96,20,9,122),'#1d1e21')+st('M88-5h60','#5b5e64',2)}</g>`+f(o(82),'#26282b')+st(o(80),'#6a6e75',2)+f(o(74),'#17181a')+f(o(70),'#2f3135')+f(o(70),'url(#vI)')],
c:q=>{const c=ENA[q()*ENA.length|0];return[{r:66,x:66},sh(rr(204,40,14))+f(rr(204,40,14),c)+f(rr(184,20,7),'#0003')+sh(o(82))+f(o(82),c)+f(o(82),'url(#vP)')+f(o(73),'#f1e8d6')+f(o(73),'url(#vI)')+f(o(66),'#e6dac2')]},
g:q=>{const c=ENA[q()*ENA.length|0];return[{w:84,h:56,x:56,c:14},sh(rr(214,52,16))+f(rr(214,52,16),c)+sh(rr(194,140,26))+f(rr(194,140,26),c)+f(rr(194,140,26),'url(#vP)')+f(rr(180,126,20),'#f1e8d6')+f(rr(180,126,20),'url(#vI)')+f(rr(168,112,14),'#e6dac2')]},
t:()=>[{r:66,x:66},sh(scal(79,34,7.6))+f(scal(79,34,7.6),'#c98a3c')+f(scal(79,34,7.6),'url(#vP)')+f(o(72),'#e4b468')+f(o(66),'#d9a250')],
z:q=>[{r:62,x:62},sh(blob(q,82,16,.02))+f(blob(q,82,16,.02),'#d79a4c')+f(o(82),'url(#vP)')+f(Array.from({length:9},()=>{const a=q()*6.283;return o(n1(3+q()*4),Math.cos(a)*75,Math.sin(a)*75)}).join(''),'#6b3a12',op(.55))+f(o(67),'#c13a1f')+f(Array.from({length:9},(_,i)=>{const a=i*2.4,d=56*Math.sqrt(i/9);return o(n1(8+q()*6),Math.cos(a)*d,Math.sin(a)*d)}).join(''),'#fbeecb')+f(Array.from({length:10},()=>{const a=q()*6.283,d=q()*56;return o(n1(2+q()*2),Math.cos(a)*d,Math.sin(a)*d)}).join(''),'#b8691c',op(.5))],
d:q=>[{w:88,h:54,x:54},wood(rr(212,146,14),q)+f(o(5,94,-60),'#2a1a0c')],
q:q=>[{w:92,h:60,x:60},sh(rr(222,158,12))+f(rr(222,158,12),'#8b9097')+f(rr(222,158,12),'url(#vP)')+f(rr(210,146,8),'#6b7077')+`<g transform="rotate(${n1((q()-.5)*4)})">`+f(rr(202,138,2),'#efe4cd')+st('M-96-40l70 14l60-22M-60 66l44-40l84 30M50-66l14 40l34 10','#cdbd9c',1.4,op(.7))+'</g>'],
s:()=>[{r:62,x:62},sh(o(84))+f(o(84),'#b98645')+f(o(84),'url(#vP)')+st(o(79),'#8a5c26',1.6)+st(o(74),'#e4bd7e',3)+f(o(69),'#d9ae6c')+st('M-60-32H60M-66-16H66M-68 0H68M-66 16H66M-60 32H60M-46 48H46M-46-48H46','#8a5c26',2.4,op(.55))+f(rr(14,14,3,0,-79),'#e4bd7e')+f(rr(14,14,3,0,79),'#e4bd7e')],
x:()=>[{r:70,x:70},''],
};
const glass=(c,q)=>`<g transform="translate(0 4)">`+f(el(46,9,4,72),'#000',op(.35))+f('M-44-70H44L36 62Q35 70 27 70H-27Q-35 70-36 62z','#dfe8ee',op(.22))+f('M-40-44H40L33 58Q32 64 26 64H-26Q-32 64-33 58z',c)+f('M-40-44H40L38-30H-38z','#fff',op(.2))+[[-14,-22,14],[14,-10,-18],[-6,12,30]].map(([x,y,a])=>`<path d="${rr(24,24,5)}" transform="translate(${x} ${y}) rotate(${a})" fill="#fff" opacity=".28"/>`).join('')+st('M-36-60L-30 54','#fff',4,op(.45))+st('M-44-70H44','#fff',2.6,op(.7))+'</g>';
const jar=(z,c)=>`<g transform="translate(0 4)">`+f(el(54,9,4,76),'#000',op(.35))+f('M-40-54H40Q52-48 52-34V58Q52 74 36 74H-36Q-52 74-52 58V-34Q-52-48-40-54z','#dfe8ee',op(.25))+f('M-46-34H46V56Q46 68 34 68H-34Q-46 68-46 56z',c);
const jarTop=st('M-42-36V54','#fff',5,op(.4))+f(rr(88,22,5,0,-64),'#ff8a3d')+f(rr(88,22,5,0,-64),'url(#vP)')+st('M-30-73v18M-15-73v18M0-73v18M15-73v18M30-73v18','#000',1.4,op(.2))+'</g>';

function item(k,x,y,a,s,c,q){
  const g=G[alias[k]||k];if(!g)throw Error('ingrédient inconnu : '+k);
  const[,,p,col,det,fl]=g,d=p(q),t=`translate(${n1(x)} ${n1(y)}) rotate(${Math.round(a)})${s!==1?` scale(${n1(s*100)/100})`:''}`,ev=fl.includes('e')?' fill-rule="evenodd"':'';
  return(fl.includes('p')?'':`<path d="${d}" fill="#000" opacity=".3" transform="translate(1.8 2.8) ${t}"${ev}/>`)+`<g transform="${t}">`+f(d,c&&k!=='coupelle'&&k!=='sand'&&k!=='burger'&&k!=='tartl'?c:col,ev)+(det?det(q,c):'')+(fl.includes('s')?f(d,'url(#vS)',ev):'')+'</g>';
}
function put(z,tok,q,taken){
  tok=tok.replace(/(@\w+)(\^[\d.]+)/,"$2$1");const m=tok.match(/^([a-z]+)(~)?(!)?(?:\*(\d+))?(?:\^([\d.]+))?(?:@(\w+))?$/);if(!m)throw Error('jeton illisible : '+tok);
  let[,k,fill,mid,n,s,c]=m;s=+(s||1);c=c?(K[c]||'#'+c):'';
  if(k==='filet'){const w=(z.w||z.r)*.72,h=(z.h||z.r)*.62;let d=`M${n1(-w)} ${n1(-h*.4)}`;for(let i=0;i<7;i++){const x=-w+(i+1)*2*w/7;d+=`Q${n1(x-w/7)} ${n1((i%2?-1:1)*h*(.8+q()*.4))} ${n1(x)} ${n1((i%2?.3:-.3)*h*q())}`}return st(d,'#000',4.6,op(.14))+st(d,c||'#fff',3.4)+st(d,'#fff',.9,op(.4))}
  if(k==='nap'){const d=blob(q,z.x*.62*s,11,.1,z.w&&s>1?1.35:1.08);return f(d,'#000',' opacity=".16" transform="translate(1 2)"')+f(d,c||K.creme)+f(d,'url(#vS)',op(.35))}
  const names=k.split('_'),g=G[alias[names[0]]||names[0]];if(!g)throw Error('ingrédient inconnu : '+k);
  const fl=g[5],r=g[0]*s;n=+(n||g[1]);let out='';
  if(fill){ /* tranches qui se chevauchent : couronnes ou rangs */
    let i=0;const P=[];
    if(z.w)for(let y=-z.h+r;y<=z.h-r+2;y+=r*1.62)for(let x=-z.w+r;x<=z.w-r+2;x+=r*1.12)P.push([x,y]);
    else for(let R=z.r-r;R>-1;R-=r*1.42){const c=R<r*.5?1:Math.round(6.283*R/(r*1.18));for(let j=0;j<c;j++){const a=j/c*6.283;P.push([Math.cos(a)*(c===1?0:R),Math.sin(a)*(c===1?0:R)])}if(c===1)break}
    for(const[x,y]of P){const kk=NM[k]?NM[k][i++%NM[k].length]:k;out+=item(kk,x,y,z.w?0:Math.atan2(y,x)*57.3+90,s,c,q)}return out}
  if(mid||fl.includes('c'))return item(k,0,0,fl.includes('f')?0:mid?-12:-8,s,c,q);
  if(fl.includes('r')&&n>1){const w=(g[2](q),{nem:16,roul:19,cann:20,tama:32,bag:30,aubd:40,aubl:13,courgf:24,courgd:24,poirl:17,carotl:17,asperge:11,broch:29,wrap:42}[k]||18)*s*1.12,tall=k==='tama',ang=z.w||tall?0:-14;
    for(let i=0;i<n;i++){const v=(i-(n-1)/2)*w,A=ang/57.3;out+=item(k,tall?v:-Math.sin(A)*v+(q()-.5)*5,tall?0:Math.cos(A)*v,ang+(q()-.5)*3+(i%2&&k!=='roul'&&k!=='cann'&&k!=='poirl'?0:0),s,c,q);taken.push([tall?v:0,tall?0:v,r*.6])}return out}
  if(fl.includes('a')&&n>3&&!z.w){const R=(z.r-r*.95),c1=n>6?n-1:n;for(let i=0;i<n;i++){const a=i/c1*6.283-1.57,mid=i>=c1,x=mid?0:Math.cos(a)*R,y=mid?0:Math.sin(a)*R;out+=item(k,x,y,fl.includes('f')?0:mid?0:a*57.3+90,s,c,q);taken.push([x,y,r*.8])}return out}
  for(let i=0;i<n;i++){let best=null,bd=-1e9;for(let t=0;t<(r<4?5:34);t++){const[x,y]=inside(z,q,Math.min(r*.86,z.x*.72));let d=1e3;for(const p of taken)d=Math.min(d,Math.hypot(p[0]-x,p[1]-y)-p[2]-r);d=Math.min(d,r*.3)-Math.hypot(x,y)*(n<4&&r>9?.02:0);if(d>bd){bd=d;best=[x,y]}}
    if(r>=4)taken.push([best[0],best[1],r]);out+=item(k,best[0],best[1],fl.includes('f')?0:r>20?(q()-.5)*70:q()*360,s*(.94+q()*.12),c,q)}
  return out;
}
const NM={tian:['courg','tomate','aub'],tomaub:['tomate','aub']};G.tian=[12,1,()=>'','','','' ];G.tomaub=G.tian;

function vignette(spec,seed){
  const q=rnd(seed*7919+13),[v,base,...it]=spec.split(' '),pale=/^. (riz|puree|nouilles|ruban|nap|creme)\S*( |$)/.test(spec)&&!/^. \S+@(tom|ragu|brun|vin|orange|miso|curry|vertf|choc)/.test(spec),G2=pale&&'abr'.includes(v)?[1,2,3,4,6].map(i=>GLZ[i]):GLZ,g=G2[q()*G2.length|0];let z,s;
  const pick=b=>{const[k,c]=b.split('@');return[k,c?(K[c]||'#'+c):undefined]};
  if(v==='v'){const c=pick(base)[1];s=glass(c,q)+(it[0]?item(it[0].split('*')[0],34,-62,10,1.25,'',q):'')}
  else if(v==='j'){z={w:42,h:46,x:42,c:8};const t=[];s=jar(z,pick(base)[1])+`<g transform="translate(0 16)">`+it.map(k=>put({w:42,h:44,x:42},k,q,t)).join('')+'</g>'+jarTop}
  else{[z,s]=V[v](q,g);const t=[];if(base.startsWith('nap'))it.unshift(base);else if(base!=='-')for(const b of base.split('+')){const[k,c]=pick(b);if(!B[k])throw Error('fond inconnu : '+k);s+=B[k](z,q,c)}for(const k of it)s+=put(z,k,q,t)}
  return`<svg class="vg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="${W}" height="${H}" fill="var(--nappe)"/><rect width="${W}" height="${H}" fill="url(#vL)"/><g transform="translate(${X} ${Y}) scale(1.1)">${s}</g></svg>`;
}
const DEFS=`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<radialGradient id="vS" cx=".34" cy=".28" r=".85"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".38" stop-color="#fff" stop-opacity="0"/><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#1a0800" stop-opacity=".42"/></radialGradient>
<radialGradient id="vI" cx=".56" cy=".58" r=".56"><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></radialGradient>
<linearGradient id="vP" x1=".15" y1=".05" x2=".85" y2=".95"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".26"/></linearGradient>
<linearGradient id="vW" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>
<radialGradient id="vL" cx=".22" cy=".08" r="1.1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></radialGradient>
</defs></svg>`;
globalThis.VIGNETTE={dessine:vignette,DEFS};
}
