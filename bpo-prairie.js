/* ============================================================================
   BPO — herbe et goudron détaillés
   ----------------------------------------------------------------------------
   Complète bpo-ambiance.js, qui l'appelle s'il est chargé :
   · trois matières de sol calculées une fois sur la carte graphique (paille et
     terre, herbe rase, gravier) : couleur, relief et creux ;
   · une prairie en touffes, serrée près de l'œil, de plus en plus clairsemée et
     large au loin, puis reprise par le sol lui-même ;
   · l'usure de l'enrobé : traces de roues, fissures, reprises, bord sale.
   Aucune image ni bibliothèque : tout est calculé ici.
   Retrait : supprimer la balise <script src="bpo-prairie.js"> de app.html ;
   l'ambiance reprend alors son herbe et son enrobé d'avant.
   ============================================================================ */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_prairie) return;

/* ---- réglages : par niveau (Rapide, Belle, Maximale), ordinateur puis téléphone ----
   n : brins par carreau de COTE m ; d0 : distance de pleine densité ; r : portée */
const COTE = 4, NIV = [{ n: 6500, d0: 3.6, r: 38 }, { n: 15000, d0: 5, r: 70 }, { n: 20000, d0: 6, r: 85 }], TEL = [{ n: 11000, d0: 3.4, r: 32 }, { n: 14000, d0: 4.2, r: 46 }, { n: 16000, d0: 5, r: 58 }];
const PENTE = 1.55; // vitesse à laquelle la densité baisse avec la distance
/* herbe de chaque décor (numéro DEC de bpo-ambiance.js) : hauteur, part de vert en plus, garniture en plus, tonte (1 = gazon) ; null : pas d'herbe */
const GENRES = [[1, 0, 0, 0], [.7, .10, 0, 1], [1, 0, 0, 1], null, [.86, .05, -.08, 0], [.52, .78, .20, 0], [.66, .95, .14, 0], [.46, .62, .08, 0]];

/* ---- partie commune au sol et aux brins (à la suite de LIB) ---- */
const CHAMP = `
uniform highp sampler2D uAcc;uniform vec4 uGe;uniform float uDn; // uGe : voir GENRES ; uDn : fourniture de l'herbe, 1 sur ordinateur, moins sur téléphone
// ce qui pousse ici : x hauteur (m), y part de vert, z garniture (0 terre nue), w part de tiges brunes
float ton,fra; // tonte et fraîcheur au dernier point lu par champ()
vec4 champ(vec2 w){float g=vn(w*.071+3.),m=vn(w*.29+17.),p=vn(w*1.13+5.),t=vn(w*3.3+9.),v=vn(w*.113+41.)*.62+vn(w*.47+23.)*.38;
  float h=mix(.10,.43,smoothstep(.22,.80,g*.56+m*.44))*(.62+.76*p);
  vec4 c=vec4(h*uGe.x,min(smoothstep(.36,.66,v)+uGe.y,1.+.20*smoothstep(.4,.9,uGe.y)),clamp(smoothstep(.14,.40,p*.44+t*.34+vn(w*7.9+27.)*.22)+uGe.z,0.,1.),smoothstep(.55,.80,vn(w*.21+71.)*.6+t*.4)*(1.-min(uGe.y,1.)));
  ton=uGe.w;if(ton>0.&&uDec<1.5)ton*=1.-smoothstep(20.,54.,length(w-uCen)-uFlat+16.+m*14.); // JARDIN : la pelouse s'arrête, le pré reprend
  fra=max(ton,smoothstep(.3,1.1,uGe.y));return ton>0.?mix(c,vec4(.050+.020*g+.014*p,1.32+.12*(v-.5),.97,0.),ton):c;}
// où l'herbe pousse, selon le décor : 1 partout, 0 rue, plage, versant, sous-bois ou rang de vigne
float zoneH(vec2 w){if(uDec<1.5)return 1.;vec2 q=w-uCen;float l=length(q),r=max(l-uFlat+16.,0.),n=vn(w*.35)*.6+vn(w*1.3)*.4;
  if(uDec<2.5)return 1.-smoothstep(5.3,5.7,carre(q));if(uDec<3.5)return 0.;
  if(uDec<4.5)return (1.-smoothstep(-13.,-5.5,cote(q)+(n-.5)*7.))*(1.-.78*smoothstep(12.,34.,r+n*18.));
  if(uDec<5.5)return 1.-smoothstep(12.,60.,r+n*20.);if(uDec<6.5)return 1.-smoothstep(5.,24.,r+n*16.);return 1.-smoothstep(uFlat-10.,uFlat-7.6,l);}
// objets posés : x = emprise floutée sur m mètres, y = la même pour les seules voiries
vec2 pres(vec2 w,float m){vec2 f=(w-uFb.xy)/uFb.zw;if(any(lessThan(f,vec2(0)))||any(greaterThan(f,vec2(1))))return vec2(0);float l=log2(max(m*1024./max(uFb.z,uFb.w),1.));return vec2(textureLod(uFoot,f,l).r,textureLod(uAcc,f,l).r);}
vec3 vertH(float r){return mix(vec3(.056,.090,.021),vec3(.132,.162,.046),r)*mix(vec3(1.),mix(vec3(.84,1.10,.74),vec3(1.,1.26,.84),ton),fra);} // herbe fraîche : vert plus franc
vec3 pailleH(float r){return mix(vec3(.255,.196,.098),vec3(.430,.352,.205),r);}
vec3 bruneH(float r){return mix(vec3(.135,.082,.044),vec3(.225,.142,.078),r);}
float partPaille(vec4 c){return mix(.84,.24,c.y);}
// couleur moyenne de l'herbe vue de loin
vec3 moyH(vec4 c){return mix(vertH(.62),mix(pailleH(.5),bruneH(.5),.08+.22*c.w),partPaille(c)*.92);}
`;

/* hauteur du sol sous un carreau : ses quatre coins, plus une grille au mètre (25 valeurs) si le terrain s’écarte de plus de 4 mm du plan des coins.
   Sans elle, l'herbe du haut de plage flottait jusqu'à 10 cm au-dessus du sable. pied() est la formule du shader (hPied). */
const FIN = 4, ligne = (H, u, v) => (H[0]*(1-u)+H[1]*u)*(1-v)+(H[2]*(1-u)+H[3]*u)*v;
const grille = (X, Z, H, relief) => { const g = new Float32Array((FIN+1)*(FIN+1)); let e = 0; for (let j = 0, k = 0; j <= FIN; j++) for (let i = 0; i <= FIN; i++, k++) { g[k] = relief(X+i*COTE/FIN, Z+j*COTE/FIN); e = Math.max(e, Math.abs(g[k]-ligne(H, i/FIN, j/FIN))); } return e > .004 ? g : null; };
const pied = (H, g, u, v) => { if (!g) return ligne(H, u, v); const a = Math.min(FIN-1, u*FIN|0), b = Math.min(FIN-1, v*FIN|0), k = b*(FIN+1)+a; return ligne([g[k], g[k+1], g[k+FIN+1], g[k+FIN+2]], u*FIN-a, v*FIN-b); };

/* ---- brins ---- */
const OMBRE = `
out vec3 vW,vN,vC;out vec3 vK;out vec2 vS; // vK : k, profondeur sous le haut de l'herbe, côté ; vS : ombre, transparence
uniform sampler2DShadow uShT;
#if QUAL>0
uniform sampler2DShadow uShN;uniform mat4 uSn;uniform float uSnR,uSnOn;
#endif
float ombB(vec3 w){
#if QUAL>0
  if(uSnOn>.5){vec3 k=(uSn*vec4(w,1.)).xyz*.5+.5;if(max(abs(k.x*2.-1.),abs(k.y*2.-1.))<.95&&k.z<1.){float s=0.;for(int i=0;i<4;i++)s+=texture(uShN,vec3(k.xy+(vec2(i&1,i>>1)*2.-1.)*(.012/uSnR),k.z-.0001));return s*.25;}}
#endif
  vec3 p=(uSh*vec4(w,1.)).xyz*.5+.5;vec2 b=abs(p.xy*2.-1.);float e=max(b.x,b.y);if(e>.98||p.z>1.)return 1.;
  float s=0.;for(int i=0;i<4;i++)s+=texture(uShT,vec3(p.xy+(vec2(i&1,i>>1)*2.-1.)*(.03/uShR),p.z-.0009));return mix(s*.25,1.,smoothstep(.72,.98,e));}
`;
const VS = `
uniform highp sampler2D uFoot;uniform vec4 uFb;
`+CHAMP+`
layout(location=0)in vec2 q;layout(location=1)in vec4 ia;layout(location=2)in vec4 ib; // ia : x, z, rang, hasard ; ib : direction de la touffe, courbure, taille
uniform vec4 uTu,uHe,uHa;uniform float uHf[25],uHo; // uHf : hauteurs au mètre, si uHo = 1
float hPied(vec2 p){if(uHo<.5)return mix(mix(uHa.x,uHa.y,p.x),mix(uHa.z,uHa.w,p.x),p.y)-.03;vec2 q=clamp(p,0.,.9999)*4.;ivec2 i=ivec2(q);q-=vec2(i);int k=i.y*5+i.x;return mix(mix(uHf[k],uHf[k+1],q.x),mix(uHf[k+5],uHf[k+6],q.x),q.y)-.042;} // terrain creusé : pied un peu enterré
uniform vec2 uRes; // uTu : coin du carreau, tournure, côté ; uHe : pleine densité, pente, portée, brins au m² ; uHa : hauteur du terrain aux quatre coins
`+OMBRE+`void main(){
  int v=int(uTu.z);vec2 p=ia.xy,D=vec2(cos(ib.x),sin(ib.x));if((v&1)>0){p.x=1.-p.x;D.x=-D.x;}if((v&2)>0){p.y=1.-p.y;D.y=-D.y;}if((v&4)>0){p=p.yx;D=D.yx;}
  vec2 z=uTu.xy+p*uTu.w;vec3 b=vec3(z.x,hPied(p),z.y);float d=length(uEye-b),k=q.y,r1=ia.w,r2=fract(ia.w*57.31),r3=fract(ia.w*913.7);
  gl_Position=vec4(2.,2.,2.,1.);
  float de=min(1.,pow(uHe.x/d,uHe.y)),vu=(1.-smoothstep(de*.70,de,ia.z))*(1.-smoothstep(uHe.z*.62,uHe.z,d))*smoothstep(.25,.80,d);if(vu<.02)return;
  vec4 c=champ(z);vec2 o=pres(z,.05);if(o.x>.30)return;vec2 o2=pres(z,.9);
  float ga=c.z*zoneH(z)*(1.-.92*smoothstep(.10,.42,o2.y+(r2-.5)*.24));float ec=smoothstep(.12,.80,ga);ga*=mix(.15+1.55*smoothstep(.44,.66,vn(z*2.3+13.)*.6+vn(z*7.1+3.)*.4),1.,ec);if(ga<r3*.92+.03+(uDec>3.5&&uDec<4.5?.20*(1.-ec):0.))return; // lisière : des mottes, pas des brins isolés ; trouées de terre, accotement
  bool epi=r2>.905+ton+.06*fra,feu=r2<.10-.05*ton&&c.y>.15; // hampe à épi, feuille basse et large
  float hc=c.x*(1.-.45*smoothstep(.0,.5,o2.x)),h=hc*mix(ib.w,1.,.55*ton)*vu*(epi?1.42:feu?.42:1.)*mix(.55,1.,ga);if(h<.006)return;
  float cb=ib.z*(epi?.38:feu?1.25:1.);
  float ra=(vn(z*.30-uTv*vec2(.85,.42))*1.25-.12+.16*sin(uTv*5.+z.x*3.+z.y*4.))*(.12+min(uVent,1.5)*1.1);
  vec2 pl=D*cb*h+vec2(.8,.4)*ra*h*(epi?.62:.42);
  vec3 P=b+vec3(pl.x*k*k,h*k*(1.-.24*cb*k),pl.y*k*k);
  vec3 T=vec3(-D.y,0.,D.x),R=normalize(vec3(uEye.z-b.z,0.,b.x-uEye.x)+1e-5);T=normalize(mix(T*(dot(T,R)<0.?-1.:1.),R,.42)); // tourné un peu vers l'œil : un champ reste fourni de loin
  float px=d*1.03/uRes.y,l=(epi?.0011:feu?.0062:.0026+.0016*r3)*pow(de,-.42)*mix(1.7,1.,uDn);
  float fo=epi?1.+1.9*smoothstep(.56,.80,k)*(1.-smoothstep(.88,1.,k)):feu?sin(min(k*2.6+.35,3.14)):(1.-k*k*.96);
  l=max(l*fo,px*(k>.99&&!epi?.12:.46));P+=T*q.x*l;
  vec3 pa=pailleH(r3),ve=vertH(r1);bool sec=fract(r1*7.77)<partPaille(c);
  vec3 co=sec?mix(pa,bruneH(r3),step(.90-.34*c.w,fract(r1*31.7))):mix(ve,pa*.72,smoothstep(.55,1.,k)*.55*r3*(1.-.75*ton));
  if(epi)co=mix(pa*.86,mix(vec3(.43,.345,.205),vec3(.300,.205,.120),c.w),smoothstep(.66,.76,k));if(feu)co=ve*vec3(.86,1.06,.92);
  co*=mix(mix(mix(mix(vec3(.84,.80,.72),vec3(.50,.42,.34),ec),vec3(.42,.52,.36),ton),vec3(.96,.92,.82),smoothstep(6.,26.,d)),vec3(1.),smoothstep(0.,.42,k)); // pied terreux ; au loin on ne voit que le haut
  float lo=smoothstep(5.,mix(30.,18.,ton),d/uDn),bt=smoothstep(.40,.80,d/uHe.z);co=mix(co,moyH(c)*mix(mix(.62,1.16,k)*(.78+.44*r3),.84,bt),lo*mix(.55+.2*ton,.97,bt)); // au bout de la portée, le brin a la couleur du sol qui prend le relais
 
  co*=1.+.30*clamp(ra,0.,1.)*k; // couchée par la rafale, l'herbe montre son dos plus clair
  vec3 di=normalize(vec3(2.*pl.x*k,h,2.*pl.y*k));vN=normalize(cross(T,di));if(vN.y<0.)vN=-vN;vN=normalize(vN+vec3(0.,.25,0.));
  vW=P;vC=co;vK=vec3(k,max(hc*1.02-(P.y-b.y)/max(vu,.15),0.)*uDn*mix(.22,1.,ec),q.x);vS=vec2(ombB(b+vec3(0.,h*.7,0.)),sec?.62:.95);gl_Position=uVP*vec4(P,1.);}`;

/* ---- touffe de dune (oyat) : longues feuilles arquées et quelques épis, un tirage par touffe ---- */
const VST = `
layout(location=0)in vec2 q;layout(location=1)in vec4 ia;layout(location=2)in vec4 ib; // mêmes brins qu'un carreau de prairie, lus autrement : ia.x distance au pied, ia.y angle
uniform vec4 uTu,uHe;uniform vec2 uRes; // uTu : pied de la touffe et hauteur ; uHe : largeur en plus quand on en tire moins, pente du terrain
`+OMBRE+`
void main(){float H=uTu.w,k=q.y,r1=ia.w,r2=fract(ia.w*57.31),r3=fract(ia.w*913.7),a=(ia.y+h21(uTu.xz))*6.2832,ec=ia.x*ia.x*.55+ia.x*.45;vec2 z=uTu.xz+vec2(cos(a),sin(a))*ec*.17*H;
  vec3 b=vec3(z.x,uTu.y+dot(uHe.yz,z-uTu.xz)-.04,z.y);float d=length(uEye-b);bool epi=r2>.945;a+=(r3-.5)*1.5;vec2 D=vec2(cos(a),sin(a));
  float h=H*(epi?.74:mix(.34,.66,ib.w))*(1.12-.42*ec),cb=(epi?.16:.12+.62*ec+.40*r2*r2),ra=(vn(z*.30-uTv*vec2(.85,.42))*1.25-.12+.16*sin(uTv*4.+z.x*3.+r1*4.))*(.12+min(uVent,1.5)*1.1);
  vec2 pl=D*cb*h+vec2(.8,.4)*ra*h*.40,p0=D*ec*h*.30;vec3 P=b+vec3(p0.x*k+pl.x*k*k,h*k*(1.-.34*cb*k),p0.y*k+pl.y*k*k);
  vec3 T=vec3(-D.y,0.,D.x),R=normalize(vec3(uEye.z-b.z,0.,b.x-uEye.x)+1e-5);T=normalize(mix(T*(dot(T,R)<0.?-1.:1.),R,.40));
  float px=d*1.03/uRes.y,l=(epi?.0012:.0019+.0014*r3)*uHe.x*(epi?1.+3.6*smoothstep(.66,.78,k)*(1.-smoothstep(.90,1.,k)):1.-k*k*.95);vec3 di=normalize(vec3(p0.x+2.*pl.x*k,h*(1.-.68*cb*k),p0.y+2.*pl.y*k));
  vec3 S=cross(di,normalize(uEye-P));float ls=length(S);S=ls>.04?S/ls:T;P+=S*q.x*max(l,px*(k>.99?.22:.50)); // feuille enroulée : toujours vue dans sa largeur, jamais par la tranche
  vec3 pa=mix(vec3(.260,.205,.115),vec3(.450,.375,.230),r3),ve=mix(vec3(.082,.112,.046),vec3(.205,.232,.112),r1);bool sec=fract(r1*7.77)<.22+.25*ec;
  vec3 co=sec?pa:mix(ve,pa*.85,smoothstep(.45,1.,k)*(.25+.6*r2));if(epi)co=mix(pa*.8,vec3(.47,.385,.235),smoothstep(.64,.74,k));co*=mix(vec3(.62,.55,.45),vec3(1.),smoothstep(0.,.38,k));co*=1.+.25*clamp(ra,0.,1.)*k;
  vN=normalize(cross(T,di));if(vN.y<0.)vN=-vN;vN=normalize(vN+vec3(D.x*.35,.25,D.y*.35));
  vW=P;vC=co;vK=vec3(k,max(H*.50*(1.-.55*ec)-(P.y-b.y),0.)*.55,q.x);vS=vec2(ombB(b+vec3(0.,h*.5,0.)+uSun*H*.85),sec?.62:.95);gl_Position=uVP*vec4(P,1.);}`; // l'ombre est lue hors de la touffe, qui sinon s'éteindrait elle-même

/* éclairage de l'herbe : le soleil la traverse, il n'atteint le pied que s'il est haut */
const LUMIERE = `
// part du soleil qui descend jusqu'à la profondeur p sous le haut de l'herbe
float perce(float p){return exp(-p*2.1/max(uSun.y,.13));}
// lo : 0 brin vu de près, 1 herbe vue de loin, où chaque point mêle des brins de toutes orientations
vec3 lumHerbe(vec3 al,vec3 N,vec3 V,float prof,float sh,float tr,float dos,float lo){prof=max(prof,0.)*(1.-.55*lo);float nl=mix(dot(N,uSun),.46,lo),pe=perce(prof)*sh,av=pow(max(dot(-V,uSun),0.),5.);
  vec3 T=al*vec3(1.12,1.02,.62);float ao=.20+.80*exp(-prof*5.2);
  vec3 c=uSunC*pe*(al*max(nl,0.)*.3183+T*tr*(max(-nl,0.)*.34+.046+av*.30*dos));
  return c+ambient(normalize(N+vec3(0.,.8,0.)))*al*ao+uSunC*max(uSun.y,0.)*al*.030*(1.-pe)*ao;}
`;
const FS = LUMIERE+`
in vec3 vW,vN,vC,vK;in vec2 vS;out vec4 o;
void main(){vec3 V=normalize(uEye-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;
  // brins plus fins qu'un pixel : les valeurs peuvent y sortir de leurs bornes
  float k=clamp(vK.x,0.,1.),pr=max(vK.y,0.),om=clamp(vS.x,0.,1.);vec3 a=clamp(vC,0.,1.)*(1.-.20*smoothstep(.55,0.,abs(vK.z)));vec3 c=lumHerbe(a,N,V,pr,om,clamp(vS.y,0.,1.),k,smoothstep(5.,30.,length(uEye-vW)));
  c+=uSunC*om*perce(pr)*.012*pow(max(1.-abs(dot(N,V)),0.),4.)*k+lamps(vW,N)*a;
  o=vec4(fog(c,vW),1.);}`;

/* ---- matières : lecture (sol et bord de route) ---- */
const MATIERES = `
uniform highp sampler2DArray uHeC,uHeN;
// une matière lue deux fois, à deux tailles et deux angles, pour que la répétition ne se voie pas ; rend couleur et hauteur, ajoute pente et creux
vec4 lisM(vec2 w,float k,float t,float m,inout vec3 n){vec2 u=w/t,v=mat2(.819,.574,-.574,.819)*w/(t*1.37)+.37;
  vec4 a=texture(uHeC,vec3(u,k)),b=texture(uHeC,vec3(v,k)),p=texture(uHeN,vec3(u,k)),q=texture(uHeN,vec3(v,k));vec2 g=(q.xy*2.-1.);g=mat2(.819,-.574,.574,.819)*g;
  float s=smoothstep(-.12,.12,m-.5+(b.a-a.a)*.55);n=vec3(mix(p.xy*2.-1.,g,s),mix(p.z,q.z,s));vec4 c=mix(a,b,s);return vec4(c.rgb*c.rgb,c.a);}
`;

/* ---- sol de la prairie : remplace la couleur du sol dans FS_DEC ---- */
const SOL = CHAMP+MATIERES+LUMIERE+`
vec3 prairie(vec3 w,inout vec3 N,inout float ao,out float tap,out vec3 tc,out float pc,float px){
  vec2 z=w.xz;vec4 c=champ(z);vec2 o=pres(z,.9);float n=vn(z*.63+11.),n2=vn(z*2.4+31.),d=length(uEye-w),acc=smoothstep(.06,.34,o.y+(n2-.5)*.18+(n-.5)*.10);
  vec3 g0,g1,g2;vec4 a=lisM(z,0.,1.6,n,g0),b=lisM(z+3.1,1.,1.3,n2,g1),e=lisM(z+7.7,2.,1.1,n,g2);
  float nu=1.-c.z;float kb=smoothstep(-.10,.14,(c.y-.52)*.8+(b.a-a.a)*.5+(n2-.5)*.35-nu*.5);
  vec3 s=mix(a.rgb,b.rgb,kb),g=mix(g0,g1,kb);float hh=mix(a.a,b.a,kb);
  s*=mix(vec3(1.),mix(vec3(.88,1.10,.72),vec3(1.02,1.24,.80),ton),fra);s=mix(s,uDec>3.5&&uDec<4.5?vec3(.400,.325,.215)*(.62+.6*a.a)*(.8+.4*n2):s*vec3(.82,.74,.66),nu*(uDec>3.5&&uDec<4.5?.78:.55)); // terre nue ; sable au bord de mer
  float ke=smoothstep(-.12,.10,acc-.52+(e.a-hh)*.45);s=mix(s,e.rgb,ke);g=mix(g,g2,ke);
  // pied des touffes : ombre de l'herbe au-dessus, sauf dans les trouées et sur l'accotement
  float hc=c.x*(1.-.45*smoothstep(0.,.5,o.x)),pr=hc*c.z*(1.-acc)*.62*uDn;
  N=normalize(N+vec3(g.x,0.,g.y)*1.15*smoothstep(.05,.004,px));ao*=mix(1.,g.z,.85)*(.30+.70*exp(-pr*4.6));pc=mix(1.,perce(pr),.85);
  // de loin, le sol est vu à travers l'herbe : il en prend la couleur et les touffes, claires dessus, sombres entre elles
  float pz=px/pow(max(normalize(uEye-w).y,.02),.6),t1=vn(z*2.1+7.),t2=vn(z*5.7+3.),t3=vn(z*13.+1.),t4=vn(z*31.+5.),f1=smoothstep(.55,.10,pz),f2=smoothstep(.20,.04,pz),f3=smoothstep(.09,.018,pz),f4=smoothstep(.04,.008,pz);
  float to=.5+(t1-.5)*.40*f1+(t2-.5)*.55*f2+(t3-.5)*.55*f3+(t4-.5)*.50*f4;to=.5+(to-.5)*mix(1.,.42,smoothstep(.15,.75,normalize(uEye-w).y)); // vue de haut, l'herbe est plus unie
  vec3 m=moyH(c);m*=mix(mix(.74,.48,uDn),mix(1.02,1.12,uDn),smoothstep(.22,.80,to))*mix(.80,1.,c.z);
  tc=m;tap=(1.-acc)*smoothstep(5.*uDn-1.5*(1.-uDn),24.*uDn,d)*mix(1.,.80,smoothstep(.35,.95,normalize(uEye-w).y));
  return s;}
`;

/* ---- enrobé, béton et marquage des routes : appelé par FS_OBJ ---- */
const USURE = `
float trait(float d,float l,float px){return clamp((l-abs(d))/px+.5,0.,1.)*min(1.,2.*l/px);}
float creve(vec2 p){vec2 c=floor(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=c+vec2(x,y),e=g+vec2(h21(g+3.),h21(g+11.))-p;float d=dot(e,e);if(d<a){b=a;a=d;}else b=min(b,d);}return sqrt(b)-sqrt(a);}
// granulats pris dans le bitume : chaque caillou sa teinte, le liant sombre entre eux
float cailloux(vec2 p){vec2 c=floor(p);float a=9.,b=9.,k=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=c+vec2(x,y),e=g+vec2(h21(g+5.),h21(g+19.))-p;float d=dot(e,e);if(d<a){b=a;a=d;k=h21(g+31.);}else b=min(b,d);}return (.62+.95*k*k)*mix(.42,1.,smoothstep(.04,.26,sqrt(b)-sqrt(a)));}
// ce qui reste de la peinture : 1 intacte, 0 partie
float usure(vec2 w,float px){return smoothstep(.16,.43,vn(w*3.3)*.26+vn(w*11.)*.30+vn(w*37.)*.26+vn(w*97.)*.18*smoothstep(.012,.003,px)+.05);}
// R : genre (1 enrobé, 2 béton, 3 marquage), largeur de voie, demi-chaussée, bord franc (1) ou sur l'herbe (0)
void route(inout vec3 a,inout vec3 N,inout float ro,inout float creux,vec3 w,vec3 q3,float g,vec2 pq,vec4 R){vec2 q=q3.xy;float fr=q3.z; // fr : 1 en pleine voie, 0 dans un carrefour, où les traces se croisent
  float px=max(pq.x,pq.y),n1=vn(vec2(q.y*.083,q.x*.55)+3.),n2=vn(vec2(q.y*.41,q.x*1.9)+17.),n3=vn(w.xz*3.3),n4=vn(w.xz*11.);
  if(R.x>2.5){ // peinture : usée par plaques, les cailloux percent
    float us=usure(w.xz,px);a=mix(vec3(.128,.118,.102)*(.8+.4*n4),a*.78*(.86+.2*n3),max(us,smoothstep(.01,.05,px)*.86));ro=.62;return;}
  if(R.x>1.5){ // bordure et trottoir : joints, coulures, poussière au pied
    vec2 m=vec2(q.y,q.x+w.y);n3=vn(m*3.3);n4=vn(m*11.);float j=max(trait((fract(q.y/2.)-.5)*2.,.006,pq.y),0.)*.55,id=h21(vec2(floor(q.y/2.+.5),sign(q.x)));
    a*=vec3(.70,.685,.65)*(.80+.16*id+.13*(n3-.5)+.12*(n4-.5)+.14*(vn(m*53.)-.5)*smoothstep(.012,.003,px));a*=1.-.65*j;a*=1.-.22*smoothstep(.55,.80,n1*.5+n2*.5);
    float bo=abs(q.x)-R.z;a=mix(a,vec3(.150,.128,.098)*(.7+.6*n4),.62*smoothstep(.34,.02,bo+.18*(n3-.5)));ro=.86;return;}
  float t=(q.x+R.z)/R.y,l=(fract(t)-.5)*R.y,bo=R.z-abs(q.x),de=smoothstep(-.02,.05,bo);
  // passages de roues : plus sombres et plus lisses ; un filet d'huile entre les deux
  float tr=exp(-pow((abs(l)-.80+.12*(n1-.5))/.31,2.))*(.72+.40*n1)*de*fr,hu=exp(-pow(l/.26,2.))*(.4+.8*n2)*de*fr;
  float an=mix(.5,h21(vec2(floor(q.y/37.+.31*sign(q.x)),sign(q.x)+4.)),smoothstep(0.,.4,fr)); // chaque longueur a été posée à son heure
  vec3 b=vec3(.176,.162,.139)*(.84+.26*an)*(1.+.34*(n1-.5)+.26*(n2-.5)+.12*(n3-.5));b*=1.-.34*tr-.10*(1.-fr);b*=1.-.16*hu;
  float gr=mix(1.,g,.42);{float fc=smoothstep(.0075,.0018,px);if(fc>0.)gr*=mix(1.,cailloux(w.xz*92.),fc*.80);}gr=mix(gr,1.,.30*tr);ro=mix(.80,.60,tr);
  // reprises : rectangles d'un autre âge, bord scellé au bitume
  float ce=floor(q.y/14.),k=h21(vec2(ce,3.7));float fp=smoothstep(.45,1.,fr);if(k<.42&&fp>0.){float s=h21(vec2(ce,8.1))>.5?1.:-1.;vec2 c0=vec2(s*R.z*.5,(ce+.3+.4*h21(vec2(ce,5.5)))*14.),de2=vec2(.45+.35*h21(vec2(ce,1.9)),.7+2.1*h21(vec2(ce,9.2))),e=abs(q-c0+vec2(.02,.03)*(n3-.5))-de2;float f=max(e.x,e.y),i=clamp(-f/px+.5,0.,1.)*fp;
    b=mix(b,vec3(.108,.101,.090)*(1.+.5*k)*(.9+.2*n2),i*.88);b=mix(b,vec3(.022),trait(f,.022,px)*.85*fp*(.5+.6*n3));ro=mix(ro,.74,i);tr*=1.-i;}
  // fissures : une longue qui serpente, des joints en travers, un faïençage là où les roues passent
  float fx=.9*sin(q.y*.13+1.)+.35*sin(q.y*.47)+.10*(vn(vec2(q.y*2.7,1.))-.5)+.05*(vn(vec2(q.y*9.,5.))-.5),on=smoothstep(.46,.58,vn(vec2(q.y*.06,9.)))*smoothstep(.5,1.,fr);
  float fi=trait(q.x-fx*.7-R.z*.18,.0045+.006*n3,pq.x+pq.y*.15)*on;
  float jt=(fract(q.y/11.3+.012*(vn(vec2(q.x*1.3,floor(q.y/11.3)))-.5)+.0018*(vn(vec2(q.x*13.,2.))-.5))-.5)*11.3;fi=max(fi,trait(jt,.004+.005*n2,pq.y+pq.x*.1)*smoothstep(.35,.6,n1+.25*sin(q.y))*step(.5,fr));
  if(px<.012){float fz=smoothstep(.62,.74,vn(vec2(q.y*.23,q.x*.5)+51.)*.75+.25*tr);if(fz>0.)fi=max(fi,(1.-smoothstep(.012,.035+px*4.,creve(w.xz*6.5+.35*vec2(n3,n4))))*fz*smoothstep(.012,.005,px)*.8);}
  b=mix(b,vec3(.020),fi*.86);creux*=1.-.6*fi;
  a=b*gr;
  // bord : poussière claire, puis, sans bordure, l'enrobé qui s'effrite dans le gravier
  float po=smoothstep(R.w>.5?.55:.95,.02,bo+.35*(n2-.5)+.2*(n3-.5));a=mix(a,vec3(.205,.180,.142)*(.65+.7*n4)*mix(1.,g,.6),po*.55);tr*=1.-po;
  if(R.w<.5){vec3 gn;vec4 m=lisM(w.xz+7.7,2.,1.1,vn(w.xz*.63+11.),gn);float e=smoothstep(-.05,.05,.13-bo+.34*(n3-.5)+.16*(n4-.5)+(m.a-.5)*.16);a*=1.-.5*smoothstep(.10,.0,abs(.13-bo+.34*(n3-.5)+.16*(n4-.5)))*(1.-e);a=mix(a,m.rgb,e);N=normalize(N+vec3(gn.x,0.,gn.y)*e*smoothstep(.03,.004,px));ro=mix(ro,.9,e);creux*=mix(1.,gn.z,e);}
}
`;
const ROUTE = MATIERES+'uniform vec4 uRte;'+USURE;

/* ---- fabrique des matières : brins, feuilles et cailloux jetés à plat, vus de dessus ---- */
const HASARD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
float h1(float n){uint h=uint(int(n*8.))*747796405u+2891336453u;h=((h>>((h>>28u)+4u))^h)*277803737u;h=(h>>22u)^h;return float(h>>8u)*(1./16777216.);}
float h2(vec2 p){return h1(p.x*53.+p.y*3079.+11.);}
float vp(vec2 p,float n){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);
  #define G(a) h2(mod(i+a,n))
  return mix(mix(G(vec2(0,0)),G(vec2(1,0)),f.x),mix(G(vec2(0,1)),G(vec2(1,1)),f.x),f.y);}
`;
const FAB = {
  fondV: HASARD+`out vec2 v;void main(){v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,.999,1.);}`,
  // terre : mottes, miettes, petits cailloux ; plus sombre sous l'herbe rase
  fondF: HASARD+`in vec2 v;uniform float uK;out vec4 o;void main(){float a=vp(v*8.,8.),b=vp(v*24.,24.),c=vp(v*72.,72.),d=vp(v*200.,200.);float h=a*.34+b*.30+c*.22+d*.14;
    vec3 s=mix(vec3(.088,.062,.040),vec3(.215,.165,.112),h*.8+.25*(d-.5));if(uK>.5&&uK<1.5)s*=vec3(.52,.55,.50);if(uK>1.5)s=mix(vec3(.150,.125,.095),vec3(.290,.255,.205),h)*(.8+.4*d);
    o=vec4(sqrt(s),h*.22);}`,
  // un brin : bande courbe de 5 tronçons ; quatre copies pour que l'image se raccorde à elle-même
  brinV: HASARD+`uniform float uK,uN,uT;out vec3 vC;out vec2 vP;flat out float vH;
  void main(){int id=gl_InstanceID>>2,co=gl_InstanceID&3;float i=float(id)+uK*40000.,k=float(gl_VertexID>>1)/5.,c=float(gl_VertexID&1)*2.-1.;float a=h1(i+.125)*6.2832,r=h1(i+.25),s=h1(i+.375),t=h1(i+.5),hz=(float(id)+.5)/uN;
    bool ve=uK>.5,fe=!ve&&s>.955;float L=(ve?mix(.022,.070,r*r):fe?mix(.018,.040,r):mix(.035,.190,r*r))/uT,l=(ve?mix(.0011,.0024,t):fe?mix(.005,.011,t):mix(.0008,.0023,t))/uT;
    float cu=(h1(i+.625)-.5)*(ve?1.6:1.1),an=a+cu*(k-.5);vec2 di=vec2(cos(an),sin(an)),m=vec2(h1(i+.75),h1(i+.875))+.15;vec2 p=m+di*(k-.5)*L+vec2(-di.y,di.x)*c*l*(ve?sin(min(k*2.2+.5,3.1416)):fe?sin(k*3.1416):1.-.55*k);p-=vec2(co&1,co>>1);
    float q=h1(i);vec3 pa=mix(vec3(.225,.172,.092),vec3(.470,.388,.240),q),br=mix(vec3(.105,.066,.038),vec3(.205,.132,.076),q),gz=vec3(.265,.245,.205)*(.7+.6*q),vv=mix(vec3(.040,.068,.016),vec3(.125,.158,.045),q);
    vC=ve?(s<.80?vv:mix(pa,br,.35)):fe?br*1.15:s<.56?pa:s<.80?br:gz;vC*=mix(.34,1.,smoothstep(0.,.75,hz));vH=.20+.74*hz;vP=vec2(k,c);gl_Position=vec4(p*2.-1.,1.-hz*.98-.01,1.);}`,
  brinF: `#version 300 es
  precision highp float;in vec3 vC;in vec2 vP;flat in float vH;out vec4 o;void main(){float r=sqrt(max(0.,1.-vP.y*vP.y));o=vec4(sqrt(vC*(.62+.42*r)),min(1.,vH+.05*r));}`,
  // un caillou : contour irrégulier, dessus bombé puis aplani
  pierV: HASARD+`uniform float uN,uT;out vec2 vP;out vec3 vC;flat out vec3 vR;
  void main(){int id=gl_InstanceID>>2,co=gl_InstanceID&3;float i=float(id)+130000.,r=h1(i+.125),hz=(float(id)+.5)/uN,R=mix(.0030,.0235,pow(r,3.2))/uT;vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
    vP=c*1.25;vR=vec3(h1(i+.25)*6.2832,.62+.38*h1(i+.375),R*uT);float q=h1(i+.5),s=h1(i+.625);vC=mix(mix(vec3(.170,.158,.142),vec3(.430,.405,.360),q*q),vec3(.300,.215,.140)*(.6+.7*q),step(.74,s))*mix(.55,1.,smoothstep(0.,.6,hz));
    vec2 p=vec2(h1(i+.75),h1(i+.875))+.15+c*1.25*R-vec2(co&1,co>>1);gl_Position=vec4(p*2.-1.,1.-hz*.98-.01,1.);}`,
  pierF: HASARD+`in vec2 vP;in vec3 vC;flat in vec3 vR;out vec4 o;void main(){float c=cos(vR.x),s=sin(vR.x);vec2 p=mat2(c,s,-s,c)*vP;p.y/=vR.y;float a=atan(p.y,p.x),e=length(p)*(1.+.10*sin(a*3.+vR.x*5.)+.07*sin(a*5.+vR.x*9.));if(e>1.)discard;
    float h=pow(1.-e*e,.42),g=vp(vP*7.+vR.x*20.,997.);o=vec4(sqrt(vC*(.72+.36*h)*(.84+.32*g)),min(1.,.22+vR.z*22.*h+.04*g));}`,
  // pentes et creux tirés des hauteurs
  penteF: HASARD+`uniform sampler2D uB;uniform float uP;out vec4 o;float H(ivec2 p){int n=textureSize(uB,0).x;return texelFetch(uB,(p+n)%n,0).a;}
  void main(){ivec2 p=ivec2(gl_FragCoord.xy);float h=H(p);vec2 g=vec2(H(p-ivec2(1,0))-H(p+ivec2(1,0)),H(p-ivec2(0,1))-H(p+ivec2(0,1)))*uP+vec2(H(p-ivec2(3,0))-H(p+ivec2(3,0)),H(p-ivec2(0,3))-H(p+ivec2(0,3)))*uP*.4;
    float s=0.;for(int i=0;i<20;i++){float t=float(i)*2.39996,r=2.+float(i)*.62;s+=max(H(p+ivec2(vec2(cos(t),sin(t))*r))-h-.02,0.);}
    g/=max(1.,length(g)/.92);o=vec4(g*.5+.5,clamp(1.-s/20.*2.6,.12,1.),h);}`
};

/* un carreau d'herbe, n brins : x, z, rang, hasard, direction, 0, courbure, taille */
function semis(n) { let s = 20261230; const r = () => (s = (s*1664525+1013904223)>>>0)/4294967296, d = new Float32Array(n*8), nt = Math.round(COTE*COTE*30), t = Array.from({ length: nt }, () => [r(), r(), .7+.6*r()]);
  for (let i = 0; i < n; i++) { let x = r(), z = r(), a = r()*Math.PI*2, c = .18+.70*r()*r(), h = .55+.50*r(); if (r() < .72) { const [X, Z, H] = t[r()*nt|0], e = Math.sqrt(-2*Math.log(1-r()*.98))*.040, b = r()*Math.PI*2; x = (X+Math.cos(b)*e/COTE+1)%1; z = (Z+Math.sin(b)*e/COTE+1)%1; a = b+(r()-.5)*1.3; c = Math.min(1, .16+e*5.2+.28*r()); h = (.66+.46*r())*H; } d.set([x, z, (i+.5)/n, r(), a, 0, c, h], i*8); }
  return d; }

/* ---- un exemplaire par contexte WebGL ---- */
function Pre(gl, low) {
  const T = low ? 512 : 1024, P = {}, vide = gl.createVertexArray();
  const prog = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); gl.deleteShader(o); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); return p; };
  let mat = null;
  /* les trois matières, une fois pour toutes ; rend [couleur + hauteur, pente + creux] */
  this.matieres = ani => { if (mat) return mat; gl.activeTexture(gl.TEXTURE21);
    const M = 1+Math.log2(T), pile = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, M, gl.RGBA8, T, T, 3); return t; }, C = pile(), N = pile();
    const tmp = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tmp); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, T, T); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
    const z = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, z); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, T, T);
    const f = gl.createFramebuffer(), g = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tmp, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z);
    const pF = prog(FAB.fondV, FAB.fondF), pB = prog(FAB.brinV, FAB.brinF), pC = prog(FAB.pierV, FAB.pierF), pP = prog(FAB.fondV, FAB.penteF), u = (p, n, v) => gl.uniform1f(gl.getUniformLocation(p, n), v);
    gl.bindVertexArray(vide); gl.viewport(0, 0, T, T); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    for (const [k, taille, n] of [[0, 1.6, 15000], [1, 1.3, 26000], [2, 1.1, 9000]]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(pF); u(pF, 'uK', k); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (k < 2) { gl.useProgram(pB); u(pB, 'uK', k); u(pB, 'uN', n); u(pB, 'uT', taille); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 12, n*4); }
      else { gl.useProgram(pC); u(pC, 'uN', n); u(pC, 'uT', taille); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n*4); }
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, C); gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, 0, 0, T, T);
      gl.bindFramebuffer(gl.FRAMEBUFFER, g); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, N, 0, k); gl.disable(gl.DEPTH_TEST); gl.useProgram(pP); gl.uniform1i(gl.getUniformLocation(pP, 'uB'), 21); u(pP, 'uP', k === 2 ? 1.5 : 1.15); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); }
    for (const t of [C, N]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); ani && gl.texParameterf(gl.TEXTURE_2D_ARRAY, ani.TEXTURE_MAX_ANISOTROPY_EXT, low ? 2 : 8); }
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteFramebuffer(g); gl.deleteRenderbuffer(z); gl.deleteTexture(tmp); [pF, pB, pC, pP].forEach(p => gl.deleteProgram(p)); gl.activeTexture(gl.TEXTURE0);
    return mat = [C, N]; };

  /* un carreau d'herbe : touffes, brins couchés vers l'extérieur ; rangés par rang, pour n'en tirer que le début au loin */
  const NM = Math.max(...(low ? TEL : NIV).map(q => q.n)); let vao = null; const FORMES = [[0, 9], [9, 5], [14, 3], [17, 19]]; /* la dernière, plus souple, pour les longues feuilles des touffes */
  const carreau = () => { const d = semis(NM);
    const g = []; for (const L of [[0,.35,.68,.86], [0,.55], [0], [0,.18,.34,.48,.61,.72,.82,.90,.96]]) { for (const k of L) g.push(-1, k, 1, k); g.push(0, 1); }
    vao = gl.createVertexArray(); gl.bindVertexArray(vao); const q = gl.createBuffer(), b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); for (const l of [1, 2]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, (l-1)*16); gl.vertexAttribDivisor(l, 1); } gl.bindVertexArray(null); };
  this.bilan = { carreaux: 0, brins: 0, sommets: 0 };
  /* hauteurs du terrain aux coins des carreaux : relief(x, z) est la formule du maillage dessiné ; nr change quand le terrain est refait */
  let hN = null, hM = new Map(), hF = new Map(); const fine = (i, j, H, relief) => { const k = i*65536+j; let g = hF.get(k); if (g === undefined) { if (hF.size > 6000) hF.clear(); hF.set(k, g = grille(i*COTE, j*COTE, H, relief)); } return g; }; const haut = (i, j, relief) => { const k = i*65536+j; let h = hM.get(k); if (h === undefined) { if (hM.size > 20000) hM.clear(); hM.set(k, h = relief(i*COTE, j*COTE)); } return h; };
  /* carreaux vus, du plus proche au plus lointain */
  this.herbe = (p, eye, VP, Q, relief, nr, hors, aise = 1) => { if (!vao) carreau(); const N0 = (low ? TEL : NIV)[Q], N = { n: N0.n*aise, d0: N0.d0*aise, r: N0.r*(.4+.6*aise) }, // aise : 1, moins quand l'appareil peine
    u = p.u, pl = [0,1,2,3].map(i => { const s = i&1 ? -1 : 1, c = i>>1, v = [0,1,2,3].map(k => VP[k*4+3]+s*VP[k*4+c]), l = Math.hypot(v[0], v[1], v[2]); return v.map(x => x/l); });
    if (nr !== hN) { hN = nr; hM.clear(); hF.clear(); } const L = [], x0 = Math.floor((eye[0]-N.r)/COTE), x1 = Math.floor((eye[0]+N.r)/COTE), z0 = Math.floor((eye[2]-N.r)/COTE), z1 = Math.floor((eye[2]+N.r)/COTE);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const X = i*COTE, Z = j*COTE, dx = Math.max(X-eye[0], 0, eye[0]-X-COTE), dz = Math.max(Z-eye[2], 0, eye[2]-Z-COTE), dh = Math.hypot(dx, dz); if (dh > N.r || hors && hors(X+COTE/2, Z+COTE/2, COTE/2)) continue; const H = [haut(i, j, relief), haut(i+1, j, relief), haut(i, j+1, relief), haut(i+1, j+1, relief)], y1 = Math.max(...H), d = Math.hypot(dh, Math.max(0, eye[1]-y1-.4)); if (d > N.r) continue; const c = [X+COTE/2, (Math.min(...H)+y1)/2+.2, Z+COTE/2]; if (pl.some(v => v[0]*c[0]+v[1]*c[1]+v[2]*c[2]+v[3] < -COTE*.95)) continue; L.push([d, X, Z, i, j, H]); }
    L.sort((a, b) => a[0]-b[0]); gl.uniform4f(u.uHe, N.d0, PENTE, N.r, N.n/COTE/COTE); gl.bindVertexArray(vao); let nb = 0, ns = 0;
    for (const [d, X, Z, i, j, H] of L) { const n = Math.min(NM, Math.ceil(NM*Math.min(1, Math.pow(N.d0/Math.max(d, .01), PENTE))*Math.min(1, N.n/NM))), [a, b] = FORMES[d < 5.5 ? 0 : d < 15 ? 1 : 2]; gl.uniform4f(u.uTu, X, Z, ((i*73856093)^(j*19349663))>>>3&7, COTE); gl.uniform4f(u.uHa, ...H); const g = d < 45 ? fine(i, j, H, relief) : null; gl.uniform1f(u.uHo, g ? 1 : 0); if (g) gl.uniform1fv(u.uHf, g); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, a, b, n); nb += n; ns += n*b; }
    gl.bindVertexArray(null); this.bilan = { carreaux: L.length, brins: nb, sommets: ns }; };
  /* touffes : L = [x, y, z, hauteur…] ; moins de brins, plus larges, à mesure qu'elles s'éloignent */
  this.touffes = (p, L, eye, VP, relief, aise = 1) => { if (!vao) carreau(); const N = (low ? 420 : 800)*aise, pl = [0,1,2,3].map(i => { const s = i&1 ? -1 : 1, c = i>>1, v = [0,1,2,3].map(k => VP[k*4+3]+s*VP[k*4+c]), l = Math.hypot(v[0], v[1], v[2]); return v.map(x => x/l); }); gl.bindVertexArray(vao); let nb = 0, ns = 0;
    for (const t of L) { const H = Math.abs(t[3]), d = Math.hypot(t[0]-eye[0], t[1]+H*.3-eye[1], t[2]-eye[2]); if (d > 130 || pl.some(v => v[0]*t[0]+v[1]*(t[1]+H*.35)+v[2]*t[2]+v[3] < -H*1.15)) continue; const n = Math.max(24, Math.round(N*Math.min(1, Math.pow(4*H/d, 1.25)))), [a, b] = FORMES[d < 7 ? 3 : d < 22 ? 0 : d < 45 ? 1 : 2]; gl.uniform4f(p.u.uTu, t[0], t[1], t[2], H); const g = t.pente || (t.pente = [(relief(t[0]+.4, t[2])-relief(t[0]-.4, t[2]))/.8, (relief(t[0], t[2]+.4)-relief(t[0], t[2]-.4))/.8]); gl.uniform4f(p.u.uHe, Math.pow(n/N, -.36), g[0], g[1], 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, a, b, n); nb += n; ns += n*b; }
    gl.bindVertexArray(null); this.bilan.touffes = [nb, ns]; };
}

/* ---- axe d'une route : place chaque sommet par rapport à lui [écart signé, distance le long] ---- */
function axes(params) { const a = window.PROUTE, b = window.CUR_POLY, c = window.POLY_TARGET, R = []; let q = null;
  try { q = Object.assign({}, a, { ouv: 'route' }, JSON.parse(JSON.stringify(params || {}))); window.PROUTE = q; q._act = -1; const m = routeCenterline(); if (m) { R.push(m); m.q = q; } (q.branches || []).forEach((br, i) => { const k = routeClBranche(br, i, R); if (k) { k.q = routeParamsFor(br); R.push(k); } }); }
  catch (e) { console.warn('[prairie] axe de route illisible :', e && e.message); } finally { window.PROUTE = a; window.CUR_POLY = b; window.POLY_TARGET = c; }
  if (!R.length) return null;
  const pos = (A, x, z) => { let bd = 1e18, bi = 0, bt = 0; const P = A.pts, cherche = (a, b) => { for (let i = a; i < b; i++) { const ux = P[i+1][0]-P[i][0], uz = P[i+1][1]-P[i][1], l = ux*ux+uz*uz || 1e-9, t = Math.max(0, Math.min(1, ((x-P[i][0])*ux+(z-P[i][1])*uz)/l)), d = (x-P[i][0]-ux*t)**2+(z-P[i][1]-uz*t)**2; if (d < bd) { bd = d; bi = i; bt = t; } } }, m = P.length-1, a = Math.max(0, A.vu-8), b = Math.min(m, A.vu+9); /* les faces se suivent : on regarde d'abord autour de la précédente */ if (A.vu != null) cherche(a, b); if (A.vu == null || bd > 900 || (bi === a && a) || (bi === b-1 && b < m)) cherche(0, m); A.vu = bi; const i = bi, ux = P[i+1][0]-P[i][0], uz = P[i+1][1]-P[i][1]; return [Math.sqrt(bd)*(ux*(z-P[i][1])-uz*(x-P[i][0]) < 0 ? -1 : 1), A.S[i]+(A.S[i+1]-A.S[i])*bt]; };
  const J = []; for (const m of R) for (const j of [m.junc, m.junc2]) if (j) J.push([j.x, j.z, (R[0].q.lanes*R[0].q.laneW/200)*1.9]); for (const o of R[0].q.ronds || []) J.push([(o.x||0)/100, (o.z||0)/100, Math.max(3, (o.r||1200)/100)]);
  return { face: (V, g) => { const x = V.reduce((s, p) => s+p[0], 0)/V.length, z = V.reduce((s, p) => s+p[2], 0)/V.length; let A = R[0]; if (R.length > 1) { let m = 1e9; for (const r of R) { const d = Math.abs(pos(r, x, z)[0]); if (d < m) { m = d; A = r; } } } const w = A.q, demi = (w.tpc ? w.tpcW/200 : 0)+w.lanes*w.laneW/200, q = V.map(p => pos(A, p[0], p[2])), xs = q.map(p => p[1]);
    if (g === 1 && (Math.max(...xs)-Math.min(...xs) > 1.5 || q.some(p => Math.abs(p[0]) > demi+.05))) return { p: V.map(p => [p[0], p[2], 0]), v: [3.5, 1000, 1] }; // carrefour : surface sans axe, usure sans direction
    return { p: V.map((p, i) => [q[i][0], q[i][1], J.reduce((m, j) => Math.min(m, Math.max(0, Math.min(1, (Math.hypot(p[0]-j[0], p[2]-j[1])-j[2])/6))), 1)]), v: [w.laneW/100, demi, w.gutter !== 'none' || w.sidewalk && w.curb !== 'none' ? 1 : 0] }; } }; }
/* genre d'une face de route, d'après l'étiquette posée par app.html */
const genre = f => { const t = f.ifc && f.ifc.ty; if (!t || !f.n || f.n[1] < .3 && t !== 'rbordure' && t !== 'rtrottoir' || f.n[1] < -.3) return 0; return t === 'rchaussee' ? (f.tex === 'pbr_enrobe_noir' ? 1 : 0) : t === 'rmarquage' && !f.tex ? 3 : (t === 'rbordure' || t === 'rtrottoir') && !f.tex ? 2 : 0; };

/* ---- rendu photo : la même herbe en triangles (bpo-render-hook.js) ----
   D : ce que donne BPO_ambiance.rendu() ; o : max (triangles), rayon (m), low, dessus et trou (x, z → pris par un objet ou un bassin), flou et voie (x, z → emprise floutée des objets, des voiries).
   Mêmes formules que CHAMP et VS ci-dessus ; la vue du rendu peut tourner, l'herbe est donc semée tout autour, plus fournie devant l'œil. */
function photo(D, o) {
  const G = GENRES[D.dec]; if (!G || D.perso) return null;
  const vn = D.vn, ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x-a)/(b-a))); return x*x*(3-2*x); }, mx = (a, b, k) => a+(b-a)*k, m3 = (a, b, k) => [mx(a[0], b[0], k), mx(a[1], b[1], k), mx(a[2], b[2], k)], fr = x => x-Math.floor(x), E = D.oeil;
  const champ = (x, z) => { const g = vn(x*.071+3, z*.071+3), m = vn(x*.29+17, z*.29+17), p = vn(x*1.13+5, z*1.13+5), t = vn(x*3.3+9, z*3.3+9), v = vn(x*.113+41, z*.113+41)*.62+vn(x*.47+23, z*.47+23)*.38, h = mx(.10, .43, ss(.22, .80, g*.56+m*.44))*(.62+.76*p);
    let c = [h*G[0], Math.min(ss(.36, .66, v)+G[1], 1+.20*ss(.4, .9, G[1])), Math.max(0, Math.min(1, ss(.14, .40, p*.44+t*.34+vn(x*7.9+27, z*7.9+27)*.22)+G[2])), ss(.55, .80, vn(x*.21+71, z*.21+71)*.6+t*.4)*(1-Math.min(G[1], 1))], ton = G[3];
    if (ton > 0 && D.dec < 1.5) ton *= 1-ss(20, 54, Math.hypot(x-D.cen[0], z-D.cen[1])-D.flat+16+m*14); if (ton > 0) { const l = [.050+.020*g+.014*p, 1.32+.12*(v-.5), .97, 0]; c = c.map((a, i) => mx(a, l[i], ton)); } return [c, ton, Math.max(ton, ss(.3, 1.1, G[1]))]; };
  const zone = (x, z) => { if (D.dec < 2) return 1; const qx = x-D.cen[0], qz = z-D.cen[1], l = Math.hypot(qx, qz), r = Math.max(l-D.flat+16, 0), n = vn(x*.35, z*.35)*.6+vn(x*1.3, z*1.3)*.4;
    if (D.dec === 2) return 1-ss(5.3, 5.7, Math.max(Math.abs(qx), Math.abs(qz))-D.flat+14); if (D.dec === 4) return (1-ss(-13, -5.5, D.cote(qx, qz)+(n-.5)*7))*(1-.78*ss(12, 34, r+n*18));
    if (D.dec === 5) return 1-ss(12, 60, r+n*20); if (D.dec === 6) return 1-ss(5, 24, r+n*16); return 1-ss(D.flat-10, D.flat-7.6, l); };
  const vert = (r, f, t) => { const a = m3([.056,.090,.021], [.132,.162,.046], r), b = m3([1,1,1], m3([.84,1.10,.74], [1,1.26,.84], t), f); return [a[0]*b[0], a[1]*b[1], a[2]*b[2]]; }, paille = r => m3([.255,.196,.098], [.430,.352,.205], r), brune = r => m3([.135,.082,.044], [.225,.142,.078], r);
  const N0 = o.low ? { n: 9000, d0: 3.2, r: Math.min(o.rayon, 34) } : { n: 15000, d0: 4.6, r: Math.min(o.rayon, 66) }, T = semis(N0.n), dv = [D.cible[0]-E[0], D.cible[2]-E[2]], lv = Math.hypot(dv[0], dv[1]) || 1, plat = lv/(Math.hypot(lv, D.cible[1]-E[1]) || 1), L = [], tri = d => d < 3 ? 5 : d < 11 ? 3 : 1;
  const x0 = Math.floor((E[0]-N0.r)/COTE), x1 = Math.floor((E[0]+N0.r)/COTE), z0 = Math.floor((E[2]-N0.r)/COTE), z1 = Math.floor((E[2]+N0.r)/COTE), h0 = Math.max(0, E[1]-D.relief(E[0], E[2])-.4); let tot = 0;
  for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const X = i*COTE, Z = j*COTE, ax = X+COTE/2-E[0], az = Z+COTE/2-E[2], d = Math.hypot(Math.max(X-E[0], 0, E[0]-X-COTE), Math.max(Z-E[2], 0, E[2]-Z-COTE), h0); if (d > N0.r) continue;
    const devant = plat < .5 || d < 5 || (ax*dv[0]+az*dv[1])/lv > Math.hypot(ax, az)*.60-COTE*.7, f = devant ? 1 : .22, c = Math.min(1, Math.pow(N0.d0/Math.max(d, .01), PENTE))*f; L.push([d, X, Z, ((i*73856093)^(j*19349663))>>>3&7, c, f]); tot += c*N0.n*tri(d)*.62; }
  const aise = Math.min(1, o.max/Math.max(1, tot)), P = new Float32Array(o.max*9), V = new Float32Array(o.max*9), C = new Float32Array(o.max*3), F = new Uint8Array(o.max); let w = 0, om = 1; /* om : le brin porte ombre ; une partie seulement, sinon l'herbe s'éteint d'elle-même */ L.sort((a, b) => a[0]-b[0]);
  const pose = (a, b, c, n, k) => { P.set(a, w*9); P.set(b, w*9+3); P.set(c, w*9+6); for (let i = 0; i < 3; i++) V.set(n, w*9+i*3); C.set(k, w*3); F[w] = om; w++; };
  /* touffes de dune, comme dans VST */
  for (const t of (o.touffes || []).map(t => [Math.hypot(t[0]-E[0], t[1]-E[1], t[2]-E[2]), t]).sort((a, b) => a[0]-b[0])) { const [d, [X, Y, Z, h4]] = t, H = Math.abs(h4), N = o.low ? 420 : 900, n = Math.max(24, Math.round(N*Math.min(1, Math.pow(4*H/Math.max(d, .1), 1.25)))), ts = fr(Math.sin(X*12.9898+Z*78.233)*43758.5453), el = Math.pow(n/N, -.36), nt = d < 5 ? 5 : d < 14 ? 3 : 1; if (d > 130 || w > o.max*.4) break;
    for (let i = 0; i < n; i++) { om = +(i%10 < 3); const q = i*8, u = T[q], r1 = T[q+3], r2 = fr(r1*57.31), r3 = fr(r1*913.7), a0 = (T[q+1]+ts)*6.2832, ec = u*u*.55+u*.45, x = X+Math.cos(a0)*ec*.17*H, z = Z+Math.sin(a0)*ec*.17*H, a = a0+(r3-.5)*1.5, dx = Math.cos(a), dz = Math.sin(a), epi = r2 > .945;
      const h = H*(epi ? .74 : mx(.34, .66, T[q+7]))*(1.12-.42*ec), cb = epi ? .16 : .12+.62*ec+.40*r2*r2, ra = (vn(x*.30, z*.30)*1.25-.12)*(.12+Math.min(D.vent, 1.5)*1.1), px = dx*cb*h+.8*ra*h*.4, pz = dz*cb*h+.4*ra*h*.4, qx = dx*ec*h*.3, qz = dz*ec*h*.3, y = D.relief(x, z)-.09;
      let tx = -dz, tz = dx, Rx = E[2]-z, Rz = x-E[0]; const lr = Math.hypot(Rx, Rz) || 1; Rx /= lr; Rz /= lr; if (tx*Rx+tz*Rz < 0) { tx = -tx; tz = -tz; } tx = mx(tx, Rx, .4); tz = mx(tz, Rz, .4); const lt = Math.hypot(tx, tz) || 1; tx /= lt; tz /= lt;
      const l = (epi ? .0012 : .0019+.0014*r3)*el*(nt === 1 ? 1.4 : 1), pt = (k, s) => { const X1 = x+qx*k+px*k*k, Y1 = y+h*k*(1-.34*cb*k), Z1 = z+qz*k+pz*k*k; if (!s) return [X1, Y1, Z1];
        const a = qx+2*px*k, b = h*(1-.68*cb*k), c = qz+2*pz*k, u = E[0]-X1, v = E[1]-Y1, t = E[2]-Z1; let A = b*t-c*v, B = c*u-a*t, G = a*v-b*u; const m = Math.hypot(A, B, G), lm = Math.hypot(a, b, c)*Math.hypot(u, v, t) || 1; if (m/lm > .04) { A /= m; B /= m; G /= m; } else { A = tx; B = 0; G = tz; } return [X1+A*s*l, Y1+B*s*l, Z1+G*s*l]; }, pa = m3([.260,.205,.115], [.450,.375,.230], r3), ve = m3([.082,.112,.046], [.205,.232,.112], r1), sec = fr(r1*7.77) < .22+.25*ec;
      const col = k => { let c = epi ? m3(pa.map(v => v*.8), [.47,.385,.235], ss(.64, .74, k)) : sec ? pa : m3(ve, pa.map(v => v*.85), ss(.45, 1, k)*(.25+.6*r2)); const pi = m3([.62,.55,.45], [1,1,1], ss(0, .38, k)); return c.map((v, i) => v*pi[i]); };
      const ix = qx+px, iz = qz+pz; let nx = -tz*h, ny = tz*ix-tx*iz, nz = tx*h; { const s = ny < 0 ? -1 : 1, ln = Math.hypot(nx, ny, nz) || 1; nx = nx*s/ln+dx*.35; ny = ny*s/ln+.25; nz = nz*s/ln+dz*.35; const l2 = Math.hypot(nx, ny, nz) || 1; nx /= l2; ny /= l2; nz /= l2; } const n3 = [nx, ny, nz];
      if (nt === 1) { pose(pt(0, -1), pt(0, 1), pt(1, 0), n3, col(.6)); continue; } if (epi) { const b = pt(.78, -4.2), e = pt(.78, 4.2); pose(pt(0, -1), pt(0, 1), pt(.8, 0), n3, col(.4)); pose(pt(.60, 0), e, b, n3, col(.8)); pose(b, e, pt(1, 0), n3, col(.95)); continue; }
      const K = nt === 3 ? [0, .38, .72, 1] : [0, .25, .48, .68, .85, 1], fo = k => 1-k*k*.95; for (let j = 0; j+2 < K.length; j++) { const a = K[j], b = K[j+1], U = pt(a, -fo(a)), V1 = pt(a, fo(a)), Y1 = pt(b, -fo(b)), Y2 = pt(b, fo(b)), k = col((a+b)/2); pose(U, V1, Y2, n3, k); pose(U, Y2, Y1, n3, k); } const e = K[K.length-2]; pose(pt(e, -fo(e)), pt(e, fo(e)), pt(1, 0), n3, col((e+1)/2)); } }
  for (const [, X, Z, v, c0, f] of L) for (let i = 0, nb = Math.ceil(N0.n*c0*aise); i < nb && w < o.max-8; i++) { om = +(i%10 < 5); const q = i*8; let px = T[q], pz = T[q+1], dx = Math.cos(T[q+4]), dz = Math.sin(T[q+4]); if (v&1) { px = 1-px; dx = -dx; } if (v&2) { pz = 1-pz; dz = -dz; } if (v&4) { let t = px; px = pz; pz = t; t = dx; dx = dz; dz = t; }
    const x = X+px*COTE, z = Z+pz*COTE, r1 = T[q+3], r2 = fr(r1*57.31), r3 = fr(r1*913.7), e2 = Math.hypot(x-E[0], z-E[2]); if (e2 > N0.r) continue; const d = Math.hypot(e2, h0), de = Math.min(1, Math.pow(N0.d0/d, PENTE))*f*aise, vu = (1-ss(de*.70, de, T[q+2]))*(1-ss(N0.r*.62, N0.r, d))*ss(.25, .80, d); if (vu < .04) continue;
    const zo = zone(x, z); if (zo < .03 || o.dessus && o.dessus(x, z) || o.trou && o.trou(x, z)) continue; const [c, ton, fra] = champ(x, z), fl = o.flou ? o.flou(x, z) : 0; let ga = c[2]*zo*(1-.92*ss(.10, .42, (o.voie ? o.voie(x, z) : 0)+(r2-.5)*.24)); let sable = 0; { const ec = ss(.12, .80, ga); if (D.dec === 4) sable = .20*(1-ec); ga *= mx(.15+1.55*ss(.44, .66, vn(x*2.3+13, z*2.3+13)*.6+vn(x*7.1+3, z*7.1+3)*.4), 1, ec); } if (ga < r3*.92+.03+sable) continue;
    const epi = r2 > .905+ton+.06*fra, feu = r2 < .10-.05*ton && c[1] > .15, h = c[0]*(1-.45*ss(0, .5, fl))*mx(T[q+7], 1, .55*ton)*vu*(epi ? 1.42 : feu ? .42 : 1)*mx(.55, 1, ga); if (h < .006) continue;
    const cb = T[q+6]*(epi ? .38 : feu ? 1.25 : 1), ra = (vn(x*.30, z*.30)*1.25-.12)*(.12+Math.min(D.vent, 1.5)*1.1), lx = dx*cb*h+.8*ra*h*(epi ? .62 : .42), lz = dz*cb*h+.4*ra*h*(epi ? .62 : .42), y = D.relief(x, z)-(D.dec === 4 ? .042 : .03);
    let tx = -dz, tz = dx, Rx = E[2]-z, Rz = x-E[0]; const lr = Math.hypot(Rx, Rz) || 1; Rx /= lr; Rz /= lr; if (tx*Rx+tz*Rz < 0) { tx = -tx; tz = -tz; } tx = mx(tx, Rx, .42); tz = mx(tz, Rz, .42); const lt = Math.hypot(tx, tz) || 1; tx /= lt; tz /= lt;
    const nt = tri(d), l = (epi ? .0011 : feu ? .0062 : .0026+.0016*r3)*Math.pow(de, -.42)*(nt === 1 ? 1.45 : 1), pt = (k, s) => [x+lx*k*k+tx*s*l, y+h*k*(1-.24*cb*k), z+lz*k*k+tz*s*l];
    /* normale : celle du brin de près, presque celle du sol au loin */
    let nx = -(tz*h), ny = tz*2*lx*.6-tx*2*lz*.6, nz = tx*h; { const s = ny < 0 ? -1 : 1, ln = Math.hypot(nx, ny, nz) || 1, pr = 1-.75*ss(4, 22, d); nx = nx*s/ln*pr; ny = ny*s/ln*pr+.55; nz = nz*s/ln*pr; const l2 = Math.hypot(nx, ny, nz) || 1; nx /= l2; ny /= l2; nz /= l2; } const n3 = [nx, ny, nz];
    const pp = mx(.84, .24, c[1]), pa = paille(r3), ve = vert(r1, fra, ton), sec = fr(r1*7.77) < pp, br = brune(r3), base = sec ? (fr(r1*31.7) >= .90-.34*c[3] ? br : pa) : ve, moy = m3(vert(.62, fra, ton), m3(paille(.5), brune(.5), .08+.22*c[3]), pp*.92), lo = ss(5, mx(30, 18, ton), d), bt = ss(.40, .80, d/N0.r);
    const col = k => { let a = sec || epi || feu ? base : m3(base, pa.map(v => v*.72), ss(.55, 1, k)*.55*r3*(1-.75*ton)); if (epi) a = m3(pa.map(v => v*.86), m3([.43,.345,.205], [.300,.205,.120], c[3]), ss(.5, .7, k)); if (feu) a = [ve[0]*.86, ve[1]*1.06, ve[2]*.92];
      const pi = m3(m3(m3([.62,.54,.45], [.55,.62,.48], ton), [.96,.92,.82], ss(6, 26, d)), [1,1,1], ss(0, .42, k)), g = mx(mx(.50, 1.20, k)*(.72+.56*r3), 1, bt); a = a.map((v, i) => mx(v*pi[i], moy[i]*g, lo*mx(.55+.2*ton, .97, bt))); const cl = [1+.20*ton, 1+.05*ton, 1+.12*ton]; /* gazon : la lumière qui traverse les brins, plus faible ici */ return a.map((v, i) => v*cl[i]*(1+.30*Math.max(0, Math.min(1, ra))*k)); };
    if (epi) { const s = 2.9, a = pt(0, -1), b = pt(.76, -s), e = pt(.76, s), g = pt(1, 0); if (nt > 1) { pose(a, pt(0, 1), pt(.80, 0), n3, col(.3)); pose(pt(.56, 0), e, b, n3, col(.8)); pose(b, e, g, n3, col(.9)); } else pose(a, pt(0, 1), g, n3, col(.8)); continue; }
    const fo = feu ? k => Math.sin(Math.min(k*2.6+.35, 3.14)) : k => 1-k*k*.96;
    if (nt === 1) pose(pt(0, -1), pt(0, 1), pt(1, 0), n3, col(.62)); else { const K = nt === 3 ? [0, .58, 1] : [0, .42, .76, 1]; for (let j = 0; j+2 < K.length; j++) { const a = K[j], b = K[j+1], u = pt(a, -fo(a)), U = pt(a, fo(a)), y1 = pt(b, -fo(b)), Y1 = pt(b, fo(b)), k = col((a+b)/2); pose(u, U, Y1, n3, k); pose(u, Y1, y1, n3, k); } const a = K[K.length-2]; pose(pt(a, -fo(a)), pt(a, fo(a)), pt(1, 0), n3, col((a+1)/2)); } }
  const lot = f => { let n = 0; for (let i = 0; i < w; i++) n += F[i] === f; const l = { n, p: new Float32Array(n*9), vn: new Float32Array(n*9), col: new Float32Array(n*3) }; let k = 0; for (let i = 0; i < w; i++) if (F[i] === f) { l.p.set(P.subarray(i*9, i*9+9), k*9); l.vn.set(V.subarray(i*9, i*9+9), k*9); l.col.set(C.subarray(i*3, i*3+3), k*3); k++; } return l; };
  return [lot(1), lot(0)];
}

window.BPO_prairie = { grille, pied, COTE, Pre, VS, VST, FS, SOL, USURE, ROUTE, GENRES, axes, genre, photo };
})();
