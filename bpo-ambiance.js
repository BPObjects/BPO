/* ============================================================================
   BPO — environnement naturel du mode SCÈNE (lumière du jour, jardin, eau)
   ----------------------------------------------------------------------------
   Remplace, en mode Scène (et pour une plante vue seule), en perspective, le ciel et le sol du viewer par
   un décor calculé : soleil selon l'heure et le nord du projet, ombres douces,
   brume, herbe, arbres, eau réfléchissante, éclairage du soir.

   Principe : un canvas transparent aux clics, posé juste au-dessus de #glcv et
   SOUS #gizov. Toutes les interactions (orbite, sélection, gizmo, glisser)
   restent celles de BPO ; ce module ne fait que LIRE WGL.cam et SCENE.
   Repli : sans WebGL 2, en vue orthographique, en filaire ou avec un fond de
   carte (SITE), il s'efface et le viewer habituel reprend.
   Aucune image ni bibliothèque : tout est dans ce fichier.
   Retrait : supprimer la balise <script src="bpo-ambiance.js"> de app.html.
   ============================================================================ */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_ambiance) return;

/* ---- réglages persistants et textes ---- */
const CLE_LS = 'bpo_ambiance', st = { on: 1, h: 20.2, decor: 'jardin', hs: 10.4, ds: 'plaine', vent: 45, eau: 45 }; // hs, ds : heure et décor d'une plante vue seule
try { Object.assign(st, JSON.parse(localStorage.getItem(CLE_LS)) || {}); } catch (e) {}
const garde = () => { try { localStorage.setItem(CLE_LS, JSON.stringify(st)); } catch (e) {} };
const EN = { 'Environnement': 'Environment', 'Heure': 'Time', 'Jardin': 'Garden', 'Plaine': 'Open field', 'Résidentiel': 'Residential', 'Urbain': 'Urban', 'Bord de mer': 'Seaside', 'Montagne': 'Mountains', 'Forêt': 'Forest', 'Vignes': 'Vineyard', 'Ville photo': 'Photo city', 'Adresse': 'Address', 'Aller': 'Go', 'Recherche…': 'Searching…', 'Adresse introuvable': 'Address not found', 'Clé Cesium ion': 'Cesium ion key', 'Enregistrer': 'Save', 'Changer de clé': 'Change key', 'Créer une clé gratuite': 'Create a free key', 'Hauteur': 'Height', 'Ville X': 'City X', 'Ville Z': 'City Z', 'Dégager sous le projet': 'Clear under the project', 'Colle ta clé Cesium ion. Elle reste dans ce navigateur.': 'Paste your Cesium ion key. It stays in this browser.', 'Connexion à la ville…': 'Connecting…', 'La ville se charge…': 'Loading the city…', 'Clé refusée : vérifie-la.': 'Key rejected: please check it.', 'Ajoute « Google Photorealistic 3D Tiles » à ton compte Cesium ion.': 'Add “Google Photorealistic 3D Tiles” to your Cesium ion account.', 'Limite de ton compte atteinte pour le moment.': 'Your account limit is reached for now.', 'Google refuse l’accès avec ce compte.': 'Google denies access with this account.', 'Ville inaccessible : vérifie la connexion.': 'City unreachable: check your connection.', 'Décor': 'Setting', 'Décor naturel': 'New setting', 'Classique': 'Classic', 'Vue basse': 'Low view', 'Image': 'Image', 'Vent': 'Wind', 'Eau': 'Water', 'Soleil BPO': 'BPO sun', 'Soleil couché': 'Sun has set', 'Heure et date du panneau Soleil': 'Time and date from the Sun panel' };
const tr = s => { try { if (typeof LANG === 'undefined' || LANG === 'fr') return s; return (typeof I18N !== 'undefined' && I18N[LANG] && I18N[LANG][s]) || EN[s] || s; } catch (e) { return s; } };
const low = matchMedia('(pointer:coarse)').matches, calme = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---- shaders ---- */
const LIB = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
uniform mat4 uVP, uSh; uniform vec3 uEye, uSun, uSunC, uZen, uHor, uGlow; uniform float uLamp, uMirror, uTv, uTe, uVent, uEau, uDec;
// déplacement d'un point de plante à la hauteur H : flexion par rafales qui traversent le jardin, puis balancement
vec2 souffle(vec2 q,float H){float ra=.5+.32*sin(uTv*.55-q.x*.11-q.y*.07)+.18*sin(uTv*1.27-q.x*.23+q.y*.05),f=H*H/(H+5.);
  return uVent*f*(vec2(.92,.38)*ra*.075+vec2(.7,-.5)*sin(uTv*1.45+q.x*.31+q.y*.27)*.028*(.4+ra));}
uniform mat4 uM; uniform float uWy, uFlat, uNear, uShR, uCone, uBat; uniform vec2 uCen; uniform vec3 uFwd;
uniform vec4 uLp[6], uLc[6]; // lampes de la scène : position, couleur
bool devant(vec3 w){vec3 v=w-uEye;float a=dot(v,uFwd);return a>0.&&a<uNear&&length(v-uFwd*a)<uCone*a+1.;}
float relief(vec2 w){vec2 q=w-uCen;float r=length(q),k=clamp((r-uFlat)/60.,0.,1.);return k*(sin(q.x*.045+1.)*cos(q.y*.038)*1.6-1.4);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
const vec2 MER=vec2(-.80,-.60);
float cote(vec2 q){return dot(q,MER)-(uFlat-4.)+(vn(q*.045+3.)-.5)*9.;} // > 0 : sur la plage, puis dans l'eau
float carre(vec2 q){vec2 a=abs(q);return max(a.x,a.y)-(uFlat-14.);}      // distance au bord carré de la scène
vec3 skyBase(vec3 d){
  float y=max(d.y,0.),mu=max(dot(d,uSun),0.);
  float az=dot(normalize(d.xz+1e-5),normalize(uSun.xz+1e-5))*.5+.5;
  vec3 c=mix(uHor*mix(vec3(.62,.84,1.28),vec3(1.),az),uZen,1.-exp(-y*3.9));
  c+=uGlow*(exp(-y*6.)*az*az*az*.62+pow(mu,7.)*.26+pow(mu,48.)*.45);
  return c;}
vec3 sky(vec3 d){
  vec3 c=skyBase(d);
  float mu=max(dot(d,uSun),0.);
  if(d.y>.01){vec2 p=d.xz/(d.y+.16);
    float n=fbm(p*vec2(.55,1.5)+vec2(uTv*.011,2.)),m=fbm(p*vec2(2.2,5.)+7.);
    float k=smoothstep(.50,.84,n*.78+m*.26)*smoothstep(.01,.16,d.y);
    vec3 lit=uHor*.55+uSunC*.055*smoothstep(.2,.6,uSun.y)+uGlow*(.30+1.2*pow(mu,4.))*vec3(1.,.86,.72)+uSunC*.02;
    c=mix(c,lit,k*.55);}
  c+=uGlow*pow(mu,700.)*5.;
  c+=uSunC*smoothstep(.99988,.99996,mu)*26.*smoothstep(-.01,.01,d.y);
  return c;}
vec3 fog(vec3 c,vec3 w){
  vec3 v=w-uEye;float L=length(v);vec3 d=v/L;
  float mu=max(dot(d,uSun),0.);
  float f=1.-exp(-L*.0017*exp(-max(w.y,0.)*.004)); f=max(f,(1.-exp(-L*.011))*pow(mu,6.)*.20);
  return mix(c,skyBase(normalize(vec3(d.x,max(d.y,.015),d.z)))*.92,f);}
`;
const SHADOW = `
uniform sampler2DShadow uShT;
float shadow(vec3 w,vec3 n){
  vec4 q=uSh*vec4(w+n*max(.05,uShR*.0026),1.);vec3 p=q.xyz*.5+.5;
  if(any(lessThan(p.xy,vec2(.002)))||any(greaterThan(p.xy,vec2(.998)))||p.z>1.)return 1.;
  float a=h21(gl_FragCoord.xy)*6.283,s=0.;
  for(int i=0;i<10;i++){float r=sqrt((float(i)+.5)/10.),t=a+float(i)*2.39996;s+=texture(uShT,vec3(p.xy+vec2(cos(t),sin(t))*r*(.036/uShR),p.z-.0009));}
  vec2 bo=abs(p.xy*2.-1.);return mix(s/10.,1.,smoothstep(.72,.98,max(bo.x,bo.y)));}
vec3 ambient(vec3 n){
  vec3 s=normalize(vec3(uSun.x,.12,uSun.z));
  vec3 up=uZen*.95+uHor*.35,dn=uHor*.16+uSunC*max(uSun.y,0.)*vec3(.09,.08,.05);
  return mix(dn,up,n.y*.5+.5)+(uHor*.22+uGlow*.30)*max(dot(n,s)*.6+.4,0.);}
vec3 lamps(vec3 w,vec3 n){vec3 c=vec3(0);for(int i=0;i<6;i++){vec3 l=uLp[i].xyz-w;float d=dot(l,l);c+=uLc[i].rgb*(max(dot(n,l/sqrt(d+1e-4)),0.)*.85+.15)/(d+.5);}return c*uLamp*1.5;}
`;

// Objets de la scène BPO : mêmes sommets et matières que le viewer, éclairage du décor
const VS_OBJ = LIB+`
layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 c;layout(location=3)in vec2 uv;layout(location=4)in vec2 m;
out vec3 vW,vN,vC;out vec2 vU,vM;
void main(){vec4 w=uM*vec4(p,1.);vW=w.xyz;vN=mat3(uM)*n;vC=c;vU=uv;vM=m;vec3 q=vW;if(uMirror>.5)q.y=2.*uWy-q.y;gl_Position=uVP*vec4(q,1.);}`;
const CAUS = `float caus(vec2 p){float r=0.;for(int i=0;i<2;i++){vec2 q=p*(2.3+float(i)*.9)+vec2(uTe*.22,-uTe*.17)*(float(i)*1.6-.6);q+=.55*vec2(vn(q*.9+uTe*.25),vn(q*.9+4.-uTe*.2));
  vec2 c=floor(q);float m=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=c+vec2(x,y);vec2 e=g+vec2(h21(g),h21(g+7.))*.8+.1-q;m=min(m,dot(e,e));}r+=pow(m,1.7)*1.9;}return r;}
`;
const FS_OBJ = LIB+SHADOW+CAUS+`
in vec3 vW,vN,vC;in vec2 vU,vM;uniform sampler2D uMap;uniform float uTexOn,uCut,uVeg,uGlass,uA2C;uniform vec4 uWat[4];uniform float uWl[4];out vec4 o;
void main(){
  if(uMirror>.5&&vW.y<uWy)discard;
  vec3 N=normalize(vN),V=normalize(uEye-vW),L=uSun;if(dot(N,V)<0.)N=-N;
  vec4 t=uTexOn>.5?texture(uMap,vU):vec4(vC,1.);float cov=1.;
  if(uCut>.5){cov=uA2C>.5?clamp((t.a-.4)/max(fwidth(t.a),.0001)+.5,0.,1.):step(.4,t.a);if(cov<.05)discard;}
  vec3 a=pow(t.rgb,vec3(2.2));float me=vM.x,ro=clamp(vM.y,.08,1.),sh=shadow(vW,N),nl=max(dot(N,L),0.);
  if(uGlass>.5){float fr=.05+.95*pow(1.-max(dot(N,V),0.),5.);vec3 r=reflect(-V,N);r.y=max(r.y,.01);vec3 H=normalize(L+V);
    vec3 c=sky(r)*min(fr*1.5+.05,1.)+a*ambient(N)*.22+uSunC*sh*pow(max(dot(N,H),0.),900.)*6.;c=min(c,vec3(12.));o=vec4(fog(c,vW),clamp(.22+fr,0.,1.));return;}
  vec3 d=a*(1.-me),F0=mix(vec3(.04),a,me);
  float bas=mix(.72,1.,smoothstep(0.,.5,vW.y+.02)); // contact avec le sol
  int in4=-1;for(int i=0;i<4;i++)if(vW.y<uWl[i]-.002&&vW.x>uWat[i].x&&vW.z>uWat[i].y&&vW.x<uWat[i].z&&vW.z<uWat[i].w)in4=i;
  vec3 c;
  if(in4>=0){ // sous l'eau : caustiques, absorption, éclairage du bassin le soir
    float dep=uWl[in4]-vW.y;vec3 Ls=refract(-L,vec3(0,1,0),.75);vec3 up=vW-Ls*(dep/max(-Ls.y,.05));float s2=shadow(vec3(up.x,uWl[in4]+.13,up.z),vec3(0,1,0)),el=max(L.y,0.);
    float cs=caus(up.xz+vW.y*.2);vec3 sun=uSunC*s2*max(dot(N,-Ls),0.)*(1.-pow(1.-el,5.)*.9)*sqrt(el)*(.35+1.5*cs);
    c=d*(sun*.42+ambient(vec3(0,1,0))*.85*exp(-dep*.16)+uLamp*vec3(.70,.95,1.)*(.55+.5*cs)*.34);
    vec3 R=refract(-V,vec3(0,1,0),.75);float w=dep/max(-R.y,.2)+dep*.6;vec3 ab=exp(-w*vec3(.34,.075,.045));c=c*ab+(1.-ab)*ambient(vec3(0,1,0))*vec3(.02,.075,.085);
  }else{
    c=d*(uSunC*nl*sh/3.1416+ambient(N)*bas+lamps(vW,N));
    if(uVeg>.5)c+=d*uSunC*sh*vec3(1.1,.95,.4)*(pow(max(dot(-V,L),0.),4.)*.5+.09);
    vec3 H=normalize(L+V);float nh=max(dot(N,H),0.),al=ro*ro,dd=nh*nh*(al*al-1.)+1.;vec3 F=F0+(1.-F0)*pow(1.-max(dot(V,H),0.),5.);
    c+=uSunC*sh*nl*F*min(al*al/(3.1416*dd*dd),40.)*.35;
    vec3 fr=F0+(1.-F0)*pow(1.-max(dot(N,V),0.),5.)*.5;vec3 r=reflect(-V,N);vec3 e=r.y>0.?skyBase(r):ambient(vec3(0,-1,0));c+=e*fr*(1.-ro*.75)*bas;
  }
  o=vec4(fog(c,vW),cov);}`;
const FS_OBJD = LIB+`in vec2 vU;uniform sampler2D uMap;uniform float uCut;void main(){if(uCut>.5&&texture(uMap,vU).a<.4)discard;}`;
const VS_DEC = LIB+`
layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 c;layout(location=3)in vec2 m;out vec3 vW,vN,vC;out vec2 vM;out float vDc;
void main(){vDc=0.;vW=p;if(m.x>5.5&&m.x<6.5)vW.xz+=souffle(p.xz,max(p.y,0.));vN=n;vC=c;vM=m;vec3 q=vW;if(uMirror>.5)q.y=2.*uWy-q.y;gl_Position=uVP*vec4(q,1.);}`;
// Terrain (matière 5) et troncs (matière 6)
const FS_DEC = LIB+SHADOW+`
in vec3 vW,vN,vC;in vec2 vM;in float vDc;uniform sampler2D uHole,uFoot;uniform vec4 uHb,uFb;uniform float uHon;out vec4 o;
void main(){if(uMirror>.5&&vW.y<uWy)discard;
  vec3 N=normalize(vN),V=normalize(uEye-vW),a;float ao=vM.y;
  if(vM.x<5.5){
    if(uHon>.5){vec2 h=(vW.xz-uHb.xy)/uHb.zw;if(h.x>0.&&h.y>0.&&h.x<1.&&h.y<1.&&texture(uHole,h).r>.5)discard;}
    vec2 q=vW.xz-uCen;float r=max(length(q)-uFlat+16.,0.),n1=fbm(vW.xz*.35),n2=fbm(vW.xz*3.1),n3=fbm(vW.xz*.021);
    vec3 g=mix(vec3(.050,.085,.018),vec3(.13,.15,.040),n1);g*=.55+.8*n2;vec3 dry=mix(vec3(.27,.20,.085),vec3(.15,.14,.05),n3);
    float sec=uDec>4.5&&uDec<6.5?.0:1.;a=mix(g,dry*(.7+.6*n2),smoothstep(24.,60.,r+n1*14.)*sec);a=mix(a,vec3(.035,.050,.022)*(.7+.6*n1),smoothstep(.47,.56,n3+.10*n1)*smoothstep(55.,120.,r)*(1.-.75*smoothstep(250.,600.,r)));
    int D=int(uDec+.5);float gr=.92+.16*n2;
    if(D==2||D==3){float k=carre(q);vec2 aq=abs(q);bool ax=aq.x>aq.y;float lon=ax?q.y:q.x,w=fwidth(k)+.01;
      float r0=D==3?9.:8.,r1=D==3?18.:14.;vec3 asph=vec3(.060,.062,.066)*(.8+.4*n2),trot=vec3(.36,.35,.33)*gr;
      vec2 t=fract(vW.xz/vec2(1.2))-.5;float jo=smoothstep(.485-fwidth(vW.x),.49,max(abs(t.x),abs(t.y)));trot*=1.-.28*jo*exp(-length(uEye-vW)*.03);
      if(D==3)a=mix(vec3(.40,.385,.36)*gr,trot,smoothstep(0.,.2,k+uFlat-14.));
      if(k>r0-2.2)a=trot;if(k>r0)a=asph;
      float mid=abs(k-(r0+r1)*.5);if(k>r0&&k<r1&&mid<.07+w*.5&&fract(lon/6.)<.5)a=mix(a,vec3(.62),.75);
      if(k>r1)a=trot;if(k>r1+(D==3?200.:2.))a=g; if(D==3&&k>r1+3.)a=mix(asph,trot,step(.35,fract(k/46.)));
      if(abs(k-r0)<.08||abs(k-r1)<.08)a=vec3(.42);
    }else if(D==4){float s=cote(q);vec3 sable=vec3(.52,.42,.28)*(.86+.22*n2+.10*vn(vW.xz*vec2(9.,3.)));
      a=mix(a,sable,smoothstep(-9.,-3.,s+n1*5.));float hu=smoothstep(-.55,-1.25,vW.y);a=mix(a,sable*vec3(.50,.48,.46),hu);
    }else if(D==5){float al=smoothstep(60.,240.,vW.y+n3*90.),pe=1.-smoothstep(.62,.86,N.y);vec3 roc=vec3(.21,.20,.20)*(.6+.8*fbm(vW.xz*.03+vW.y*.02));
      vec3 alp=mix(vec3(.06,.10,.028),vec3(.030,.052,.026),smoothstep(40.,110.,r)*smoothstep(.40,.55,n3+.2*n1));a=mix(a,alp*(.7+.6*n2),smoothstep(20.,50.,r));
      a=mix(a,roc,max(al,pe*smoothstep(120.,260.,r)));a=mix(a,vec3(.86,.89,.95),smoothstep(185.,275.,vW.y+n3*120.-pe*110.));
    }else if(D==6){a=mix(a,mix(vec3(.10,.075,.042),vec3(.045,.065,.022),n1)*(.6+.8*n2),smoothstep(16.,24.,r+n1*6.));
    }else if(D==7){float v=smoothstep(uFlat-10.,uFlat-7.,length(q));vec3 te=vec3(.235,.150,.090)*(.7+.6*n2);a=mix(a,mix(te,g,.35*smoothstep(.45,.6,n1)),v*(1.-smoothstep(120.,190.,r)));}
    vec2 f=(vW.xz-uFb.xy)/uFb.zw;if(f.x>0.&&f.y>0.&&f.x<1.&&f.y<1.)ao*=1.-.45*textureLod(uFoot,f,3.).r;
  }else{if(uMirror<.5){if(vM.x>6.5?dot(vW-uEye,uFwd)<uBat:h21(gl_FragCoord.xy)<vDc)discard;}a=pow(vC,vec3(2.2));
    if(vM.x<6.5){float r=fbm(vec2(atan(N.z,N.x)*5.,vW.y*2.6))+.3*vn(vW.xy*17.);a*=.45+.95*r;}
    else if(vM.x<7.5){ // façade : travées et étages, vitrage qui reflète le ciel, fenêtres allumées le soir
      float h=abs(N.x)>abs(N.z)?vW.z:vW.x;vec2 g=vec2(h/2.7,(vW.y-.25)/3.05),id=floor(g),f=fract(g);float w=clamp((fwidth(h)+fwidth(vW.y))*.5,0.,.4);
      a*=.90+.14*fbm(vec2(h,vW.y)*.7);vec2 e=smoothstep(vec2(.24-w*.4,.20-w*.3),vec2(.26+w*.4,.22+w*.3),f)*smoothstep(vec2(.24-w*.4,.17-w*.3),vec2(.26+w*.4,.19+w*.3),1.-f);
      float ou=e.x*e.y;float cad=ou*(1.-smoothstep(.03,.05+w,abs(f.x-.5)))*.0;a*=1.-.22*smoothstep(.94,.97,f.y);
      vec3 R=reflect(-V,N);R.y=abs(R.y)+.05;float fr=.12+.8*pow(1.-max(dot(N,V),0.),4.);vec3 vit=skyBase(normalize(R))*fr+vec3(.010,.012,.016);
      float al=step(.52,h21(id+floor(vC.rg*97.)));vit+=vec3(1.,.60,.28)*al*uLamp*(.55+.7*h21(id+3.));
      float s2=1.;vec3 c0=a*(uSunC*max(dot(N,uSun),0.)/3.1416+ambient(N)*mix(.62,1.,smoothstep(0.,6.,vW.y)));c0=mix(c0,vit,ou);o=vec4(fog(c0,vW),1.);return;}
    else if(vM.x<8.5){float u=abs(N.x)>abs(N.z)?vW.z:vW.x;a*=(.72+.42*vn(vec2(u*5.,vW.y*7.)))*(.80+.20*smoothstep(.1,.5,abs(fract(u*4.5)-.5)));}}
  float sh=shadow(vW,N);vec3 c=a*(uSunC*max(dot(N,uSun),0.)*sh/3.1416+ambient(N)*ao+lamps(vW,N));o=vec4(fog(c,vW),1.);}`;
const FS_EAU = LIB+SHADOW+`
in vec3 vW,vC;uniform sampler2D uRef,uScn;uniform vec2 uRes;uniform float uRefOn;out vec4 o;
vec2 grad(vec2 p){vec2 g=vec2(0);
  for(int i=0;i<5;i++){float f=float(i),a=f*2.1+.6,k=2.1*pow(1.62,f);vec2 d=vec2(cos(a),sin(a));vec2 q=p+.25*vec2(vn(p*1.3+f),vn(p*1.3+f+8.));g+=d*cos(dot(q,d)*k+uTe*(.7+.32*f))*.012;}
  g+=vec2(.8,.6)*cos(dot(p,vec2(.8,.6))*1.15+uTe*.95)*.011+vec2(-.5,.86)*cos(dot(p,vec2(-.5,.86))*.8-uTe*.7)*.009;
  return (g+(vec2(vn(p*9.+uTe*.9),vn(p*9.+5.-uTe*.8))-.5)*.022)*(.12+uEau*(1.6+2.6*uEau));}
void main(){vec3 V=normalize(uEye-vW);float far=length(uEye-vW);vec2 g=grad(vW.xz)/(1.+far*.016);vec3 N=normalize(vec3(-g.x,1.,-g.y));
  vec2 s=gl_FragCoord.xy/uRes;vec3 b=textureLod(uScn,clamp(s+g*vec2(.35,.5)/(1.+far*.08),.002,.998),0.).rgb;
  vec3 r=reflect(-V,N);r.y=abs(r.y);vec3 rf=uRefOn>.5?textureLod(uRef,clamp(s+g*vec2(.55,.9),.002,.998),0.).rgb:sky(r);rf=min(rf,vec3(14.));
  float fr=.02+.98*pow(1.-max(dot(N,V),0.),5.);vec3 c=mix(b*.96,rf,clamp(fr,0.,1.));
  vec3 H=normalize(uSun+V);c+=uSunC*shadow(vW,vec3(0,1,0))*pow(max(dot(N,H),0.),1400.)*9.*(fr+.05);o=vec4(fog(c,vW),1.);}`;

const VS_VEG = LIB+`
layout(location=4)in vec4 ia;layout(location=5)in vec2 ib;uniform float uG;
layout(location=0)in vec2 q;layout(location=1)in vec4 cs;layout(location=2)in vec4 nr;layout(location=3)in vec4 tk;
uniform vec3 uR,uU;out vec3 vW,vN,vC;out vec3 vT;out float vDc;
void main(){float fo=length(ib);vec2 rt=ib/max(fo,.001);vDc=1.-clamp(fo,0.,1.);float an=nr.w+uVent*.30*sin(uTv*2.6+nr.w*11.);float s=sin(an),k=cos(an);vec2 r=mat2(k,s,-s,k)*q*cs.w*abs(ia.w)*uG;
  vec3 c=cs.xyz*abs(ia.w);c=vec3(rt.x*c.x+rt.y*c.z,c.y,-rt.y*c.x+rt.x*c.z)+ia.xyz;float HH=max(c.y-ia.y,0.);c.xz+=souffle(c.xz,HH)+uVent*vec2(sin(uTv*4.1+c.x*2.3+c.y*3.1),cos(uTv*3.6+c.z*2.7+c.y*2.2))*.035*min(HH*.6,1.);r*=1.+.05*uVent*sin(uTv*3.+nr.w*9.);
  vW=c+uR*r.x+uU*r.y;vN=vec3(rt.x*nr.x+rt.y*nr.z,nr.y,-rt.y*nr.x+rt.x*nr.z);vC=tk.rgb;float ce=floor(tk.w);vT=vec3((vec2(q.x,-q.y)*.5+.5)*vec2(.25,.5)+vec2(mod(ce,4.)*.25,floor(ce/4.)*.5),fract(tk.w));
  vec3 z=vW;if(uMirror>.5)z.y=2.*uWy-z.y;gl_Position=uVP*vec4(z,1.);}`;
const FS_VEG = LIB+SHADOW+`
in vec3 vW,vN,vC,vT;in float vDc;uniform sampler2D uTex;uniform float uA2C;out vec4 o;
void main(){if(uMirror<.5&&vDc>.01&&h21(gl_FragCoord.xy)<vDc)discard;vec2 dx=dFdx(vT.xy)*vec2(1024.,512.),dy=dFdy(vT.xy)*vec2(1024.,512.);float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
  vec2 tx=texture(uTex,vT.xy).rg;float a=tx.r*(1.+min(lod,4.)*.17);
  a=uA2C>.5?clamp((a-.42)/max(fwidth(a),.0001)+.5,0.,1.):step(.42,a);if(a<.05||(uMirror>.5&&vW.y<uWy))discard;
  vec3 N=normalize(vN),V=normalize(uEye-vW),al=pow(vC,vec3(2.2))*(.34+1.0*clamp(tx.g/max(tx.r,.2),0.,1.));float ao=vT.z*1.05+.05,sh=shadow(vW,N*3.);
  float d=max(dot(N,uSun)*.7+.3,0.),tr=pow(max(dot(-V,uSun),0.),5.);
  vec3 c=al*(uSunC*sh*(d/3.1416*1.15+vec3(1.1,.95,.35)*(tr*.55+.07)*ao)+ambient(N)*ao+lamps(vW,N)*.6);
  o=vec4(fog(c,vW),a);}`;
const VS_TRV = LIB+`
layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 c;layout(location=3)in vec2 m;layout(location=4)in vec4 ia;layout(location=5)in vec2 ib;out vec3 vW,vN,vC;out vec2 vM;out float vDc;
vec3 tr(vec3 v){vec2 r=ib/max(length(ib),.001);return vec3(r.x*v.x+r.y*v.z,v.y,-r.y*v.x+r.x*v.z);}
void main(){float fo=length(ib);vec2 rt=ib/max(fo,.001);vDc=1.-clamp(fo,0.,1.);vW=tr(p)*abs(ia.w)+ia.xyz;vW.xz+=souffle(vW.xz,max(vW.y-ia.y,0.));vN=tr(n);vC=c;vM=m;vec3 q=vW;if(uMirror>.5)q.y=2.*uWy-q.y;gl_Position=uVP*vec4(q,1.);}`;
const VS_LEAF = LIB+`
layout(location=0)in vec2 q;layout(location=1)in vec4 cs;layout(location=2)in vec4 nr;layout(location=3)in vec4 tk;
uniform vec3 uR,uU;out vec3 vW,vN,vC;out vec3 vT;
void main(){float an=nr.w+uVent*.30*sin(uTv*2.6+nr.w*11.);float s=sin(an),k=cos(an);vec2 r=mat2(k,s,-s,k)*q*cs.w;
  vec3 c=cs.xyz;float HH=max(c.y,0.);c.xz+=souffle(c.xz,HH)+uVent*vec2(sin(uTv*4.1+c.x*2.3+c.y*3.1),cos(uTv*3.6+c.z*2.7+c.y*2.2))*.035*min(HH*.6,1.);r*=1.+.05*uVent*sin(uTv*3.+nr.w*9.);
  vW=c+uR*r.x+uU*r.y;vN=nr.xyz;vC=tk.rgb;vT=vec3((q*.5+.5)*vec2(.5,1.)+vec2(floor(tk.w)*.5,0.),fract(tk.w));
  vec3 z=vW;if(uMirror>.5)z.y=2.*uWy-z.y;gl_Position=uVP*vec4(z,1.);}`;
const FS_LEAF = LIB+SHADOW+`
in vec3 vW,vN,vC,vT;uniform sampler2D uTex;uniform float uA2C;out vec4 o;
void main(){if(uMirror<.5&&devant(vW))discard;vec2 dx=dFdx(vT.xy)*512.,dy=dFdy(vT.xy)*512.;float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
  float a=texture(uTex,vT.xy).r*(1.+lod*.28);
  a=uA2C>.5?clamp((a-.42)/max(fwidth(a),.0001)+.5,0.,1.):step(.42,a);if(a<.05||(uMirror>.5&&vW.y<uWy))discard;
  vec3 N=normalize(vN),V=normalize(uEye-vW),al=pow(vC,vec3(2.2));float ao=vT.z*1.05+.05,sh=shadow(vW,N*3.);
  float d=max(dot(N,uSun)*.7+.3,0.),tr=pow(max(dot(-V,uSun),0.),5.);
  vec3 c=al*(uSunC*sh*(d/3.1416*1.15+vec3(1.1,.95,.35)*(tr*.55+.07)*ao)+ambient(N)*ao+lamps(vW,N)*.6);
  o=vec4(fog(c,vW),a);}`;
const VS_BLADE = LIB+`
layout(location=0)in vec2 q;layout(location=1)in vec4 ph;layout(location=2)in vec4 av;uniform vec4 uFb;uniform sampler2D uFoot;uniform vec2 uCam2;
out vec3 vW,vC,vN;out float vK;
void main(){float k=q.y;vec2 z=mod(ph.xz-uCam2,36.)-18.+uCam2;vec3 b=vec3(z.x,relief(z)-.03,z.y);float h=ph.w*(1.-smoothstep(10.,17.6,length(z-uCam2)));
  vec2 f=(z-uFb.xy)/uFb.zw;if(f.x>0.&&f.y>0.&&f.x<1.&&f.y<1.&&textureLod(uFoot,f,0.).r>.3)h=0.;
  vec2 d=vec2(cos(av.x),sin(av.x));float far=length(uEye-b);
  float g=(vn(b.xz*.30-uTv*vec2(.85,.42))*1.25-.12+.16*sin(uTv*5.+b.x*3.+b.z*4.))*(.12+min(uVent,1.5)*1.1);
  vec2 lean=d*av.y*h+vec2(.8,.4)*g*h*.42;
  float w=(av.w>.5?.010:.0065)*(1.+far*.16)*(1.-k*(av.w>.5?.2:.92));
  vec3 p=b+vec3(lean.x*k*k,h*k*(1.-.22*k*av.y),lean.y*k*k)+vec3(-d.y,0.,d.x)*q.x*w;
  if(av.w>.5){p+=vec3(-d.y,0.,d.x)*q.x*.013*smoothstep(.5,.75,k);}
  vW=p;vK=k;vN=normalize(vec3(d.x*.45,1.,d.y*.45));
  vec3 gr=mix(vec3(.075,.115,.024),vec3(.135,.165,.042),av.z),lv=mix(vec3(.085,.115,.055),vec3(.115,.070,.215)*(.5+av.z*.9),smoothstep(.52,.70,k)*step(.22,fract(av.z*7.)));
  vC=av.w>.5?lv:gr;gl_Position=uVP*vec4(p,1.);vec2 qb=z-uCen;if((uDec>1.5&&uDec<2.5&&carre(qb)>5.6)||(uDec>3.5&&uDec<4.5&&cote(qb)>-7.)||(uDec>5.5&&length(qb)>uFlat-(uDec>6.5?8.:-6.)))h=0.;if(h<=.004)gl_Position=vec4(2.,2.,2.,1.);}`;
const FS_BLADE = LIB+SHADOW+`
in vec3 vW,vC,vN;in float vK;out vec4 o;
void main(){vec3 V=normalize(uEye-vW);float sh=shadow(vW,vec3(0,.6,0)),tr=pow(max(dot(-V,uSun),0.),3.);
  float ao=mix(.62,1.,vK);
  vec3 c=vC*(uSunC*sh*(max(dot(vN,uSun),0.)/3.1416+vec3(1.05,.95,.4)*(.035+tr*.20)*vK)+ambient(vN)*ao+lamps(vW,vN));
  o=vec4(fog(c,vW),1.);}`;
const FS_NONE = LIB+`void main(){}`;
const FS_LEAFD = LIB+`in vec3 vT;uniform sampler2D uTex;void main(){if(texture(uTex,vT.xy).r<.4)discard;}`;
const VS_FULL = LIB+`out vec2 v;void main(){v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,.99999,1.);}`;
const FS_SKY = LIB+`in vec2 v;uniform mat4 uIVP;out vec4 o;void main(){vec4 a=uIVP*vec4(v*2.-1.,1.,1.);vec3 d=normalize(a.xyz/a.w-uEye);
  if(uMirror>.5)d.y=-d.y;o=vec4(sky(normalize(vec3(d.x,max(d.y,.0005),d.z))),1.);}`;
const POST = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D a,b,d;uniform vec2 px,sp;uniform float k,ex,st,tm;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
`;
const FS_BRIGHT = POST+`void main(){vec3 s=vec3(0);for(int y=0;y<2;y++)for(int x=0;x<2;x++){vec3 c=min(texture(a,v+(vec2(x,y)-.5)*px).rgb*ex,vec3(24.));float l=max(c.r,max(c.g,c.b));s+=c*smoothstep(.75,2.2,l)/(1.+l*.12);}o=vec4(s*.25,1.);}`;
const FS_DOWN = POST+`void main(){vec3 s=texture(a,v).rgb*4.;for(int i=0;i<4;i++){vec2 e=vec2(i&1,i>>1)*2.-1.;s+=texture(a,v+e*px).rgb*3.;}o=vec4(s/16.,1.);}`;
const FS_UP = POST+`void main(){vec3 s=texture(a,v).rgb*4.;for(int i=0;i<4;i++){vec2 e=vec2(i&1,i>>1)*2.-1.;s+=texture(a,v+e*px).rgb;s+=texture(a,v+(i<2?vec2(e.x,0.):vec2(0.,e.x))*px*1.4).rgb*2.;}o=vec4(s/16.*k,1.);}`;
const FS_RAYS = POST+`void main(){vec2 e=(sp-v)/28.*.85;vec2 p=v+e*h(gl_FragCoord.xy);vec3 s=vec3(0);float w=1.,t=0.;for(int i=0;i<28;i++){s+=min(texture(a,p).rgb,vec3(3.))*w;t+=w;w*=.955;p+=e;}o=vec4(s/t*k,1.);}`;
const FS_FINAL = POST+`
vec3 tone(vec3 x){const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=A*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);return clamp(B*x,0.,1.);}
void main(){vec3 c=texture(a,v).rgb*ex;
  c+=texture(b,v).rgb*.16+texture(d,v).rgb*.34;c*=1.45;c=tone(c);
    float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,1.08);c+=vec3(-.006,.0,.012)*(1.-smoothstep(0.,.35,l));
    c=pow(c,vec3(1./2.2));vec2 q=v-.5;c*=1.-dot(q,q)*.42;
  o=vec4(c+(h(gl_FragCoord.xy+fract(tm)*61.)-.5)*.012,1.);}`;
// Mer : houle, ciel réfléchi, écume au rivage
const VS_MER = LIB+`layout(location=0)in vec3 p;out vec3 vW;void main(){vW=p;gl_Position=uVP*vec4(p,1.);}`;
const FS_MER = LIB+SHADOW+`in vec3 vW;out vec4 o;
void main(){vec2 q=vW.xz-uCen;float s=cote(q);if(s<1.)discard;vec3 V=normalize(uEye-vW);float far=length(uEye-vW),A=.35+uEau*1.5;
  vec2 g=vec2(0);for(int i=0;i<6;i++){float f=float(i),a=f*1.9+.4,k=.32*pow(1.75,f);vec2 d=normalize(vec2(cos(a),sin(a))*.8-MER);g+=d*cos(dot(vW.xz+2.*vn(vW.xz*.11+f),d)*k+uTe*(.75+.4*f))*.036*exp(-far*k*.0022);}
  g=(g+(vec2(vn(vW.xz*2.3+uTe*.8),vn(vW.xz*2.3+9.-uTe*.7))-.5)*.10*exp(-far*.02))*A;vec3 N=normalize(vec3(-g.x,1.,-g.y));
  float pr=clamp((s-1.)*.055,0.,1.);vec3 r=reflect(-V,N);r.y=abs(r.y)+.02;float fr=.02+.98*pow(1.-max(dot(N,V),0.),5.);fr=min(fr,.78);
  vec3 am=ambient(vec3(0,1,0))+uSunC*max(uSun.y,0.)*.28;vec3 fond=mix(vec3(.10,.36,.34),vec3(.010,.062,.105),smoothstep(0.,.8,pr))*am;fond=mix(vec3(.46,.40,.28)*am,fond,smoothstep(0.,.14,pr));
  vec3 c=mix(fond,skyBase(normalize(r)),fr);vec3 H=normalize(uSun+V);c+=uSunC*pow(max(dot(N,H),0.),260.)*1.6*(fr+.08);
  float va=s-3.-2.2*sin(uTe*.42+vn(q*.06)*5.)*(.5+.6*uEau),n=fbm(vW.xz*1.7+uTe*.12);float ec=smoothstep(.9,0.,abs(va))*smoothstep(.32,.62,n+.18)+smoothstep(1.6,0.,abs(s-13.-3.*sin(uTe*.3+q.x*.03)))*smoothstep(.55,.75,n)*uEau;
  c=mix(c,vec3(.86,.90,.92)*am,clamp(ec,0.,1.)*.85);o=vec4(fog(c,vW),1.);}`;

// Ville photo : la photo porte déjà sa lumière ; on la teinte selon l'heure, avec un peu de relief et l'ombre du projet
const VS_VILLE = LIB+`layout(location=0)in vec3 p;layout(location=1)in vec2 uv;out vec3 vW;out vec2 vU;void main(){vec4 w=uM*vec4(p,1.);vW=w.xyz;vU=uv;gl_Position=uVP*w;}`;
const FS_VILLE = LIB+SHADOW+`in vec3 vW;in vec2 vU;uniform sampler2D uMap;uniform float uTexOn;uniform vec3 uCol;uniform vec4 uClip;uniform float uPort;out vec4 o;
void main(){if(vW.x>uClip.x&&vW.z>uClip.y&&vW.x<uClip.z&&vW.z<uClip.w)discard;vec3 V=normalize(uEye-vW),N=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(N,V)<0.)N=-N;
  vec3 a=pow(uTexOn>.5?texture(uMap,vU).rgb:uCol,vec3(2.2));float sh=shadow(vW,vec3(0,1,0));
  vec3 L=ambient(vec3(0,1,0))*1.05+uSunC*sh*(.10+.13*max(dot(N,uSun),0.));vec3 v=vW-uEye;float D=length(v),r=length(vW.xz);vec3 d=v/D;
  float f=max(1.-exp(-D*.00022),smoothstep(uPort*.72,uPort,r)*.96);o=vec4(mix(a*L+a*lamps(vW,N),skyBase(normalize(vec3(d.x,max(d.y,.015),d.z)))*.92,f),1.);}`;


/* ---- décor calculé ---- */
let FLAT = 16, CEN = [0, 0];
let DEC = 1; const MER = [-.80, -.60];
const h21 = (x, y) => { let a = (x*.1031)%1, b = (y*.1031)%1, c = a; if (a < 0) a++; if (b < 0) b++; if (c < 0) c++; const d = a*(b+33.33)+b*(c+33.33)+c*(a+33.33); a += d; b += d; c += d; return ((a+b)*c)%1; };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = t => t*t*(3-2*t), u = f(x-i), v = f(y-j), m = (a, b, k) => a+(b-a)*k; return m(m(h21(i,j), h21(i+1,j), u), m(h21(i,j+1), h21(i+1,j+1), u), v); };
const cote = (x, z) => x*MER[0]+z*MER[1]-(FLAT-4)+(vn(x*.045+3, z*.045+3)-.5)*9; // mêmes formules que le shader
const relief = (X, Z) => { const x = X-CEN[0], z = Z-CEN[1], r = Math.hypot(x, z), k = Math.min(Math.max((r-FLAT)/60, 0), 1), a = Math.atan2(z, x), f = Math.min(Math.max((r-260-FLAT)/900, 0), 1); let s = f*f*(3-2*f), doux = k*(Math.sin(x*.045+1)*Math.cos(z*.038)*1.6 - 1.4);
  const col = 62 + 30*Math.sin(a*3+.8) + 20*Math.sin(a*7+2.1) + 9*Math.sin(a*17) + 4*Math.sin(a*41+1);
  if (DEC === 8) return 0; if (DEC === 2 || DEC === 3) return s*col*.8;
  if (DEC === 4) { const c = cote(x, z), t = Math.min(1, Math.max(0, (c+12)/12)), terre = Math.min(1, Math.max(0, .75-(x*MER[0]+z*MER[1])/Math.max(1, r)*1.6)); return (1-t)*doux + (c > -6 ? -Math.min(7, Math.pow(c+6, 1.15)*.085) : 0) + s*col*terre*terre; }
  if (DEC === 5) { const g = Math.min(Math.max((r-90-FLAT)/1000, 0), 1), q = (p, w) => 1-Math.abs(Math.sin(p*w)), cr = .42*q(a+1.1, 2.5)+.26*q(a+.3+r*.0006, 5.5)+.18*q(a+2-r*.001, 11)+.10*q(a+r*.003, 23)+.05*q(a*1.7+r*.008, 31); return doux + Math.pow(g, 1.35)*620*cr*(.75+.35*Math.sin(r*.0052+a*3)) ; }
  return doux + s*col*(DEC === 7 ? 1.15 : 1); };
// Géométrie du jardin, entièrement calculée : aucun modèle ni image à télécharger.
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd(), TAU = Math.PI * 2;
const v3 = { sub: (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]], add: (a, b, k = 1) => [a[0]+b[0]*k, a[1]+b[1]*k, a[2]+b[2]*k], dot: (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  cross: (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]], norm: a => { const l = Math.hypot(...a) || 1; return [a[0]/l, a[1]/l, a[2]/l]; } };
const M = { UNI: 0, DALLE: 1, BOIS: 2, ENDUIT: 3, PIERRE: 4, SOL: 5, ECORCE: 6, TISSU: 7, LAMPE: 8 };

// Maillage : position 3, normale 3, couleur 3, matière 1, occlusion 1
class Mesh {
  constructor() { this.d = []; }
  v(p, n, c, m, ao) { this.d.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], m, ao); }
  quad(a, b, c, d, col, m, ao = 1) { const n = v3.norm(v3.cross(v3.sub(b, a), v3.sub(d, a))); for (const p of [a, b, c, a, c, d]) this.v(p, n, col, m, ao); }
  tube(pts, rad, col, m, seg = 9, ao = .9) {
    const rings = pts.map((p, i) => { const t = v3.norm(v3.sub(pts[Math.min(i+1, pts.length-1)], pts[Math.max(i-1, 0)])), a = v3.norm(v3.cross(t, Math.abs(t[1]) > .9 ? [1,0,0] : [0,1,0])), b = v3.cross(t, a);
      return Array.from({ length: seg + 1 }, (_, j) => { const g = j / seg * TAU, n = v3.add([a[0]*Math.cos(g), a[1]*Math.cos(g), a[2]*Math.cos(g)], b, Math.sin(g)); return [v3.add(p, n, rad[i]), n]; }); });
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) { const A = rings[i][j], B = rings[i][j+1], C = rings[i+1][j+1], D = rings[i+1][j]; for (const [p, n] of [A, B, C, A, C, D]) this.v(p, n, col, m, ao); }
  }
}
function plantes(low, C, R, jardin) {
  const f = [], t = new Mesh(), K = low ? .62 : 1, G = low ? 1.22 : 1;
  const card = (p, s, n, col, type, ao) => f.push(p[0], p[1], p[2], s * G, n[0], n[1], n[2], rnd() * TAU, col[0], col[1], col[2], type + Math.min(.98, Math.max(.02, ao)));
  const blob = (c, r, n, s, col, type, up = .35) => { for (let i = 0; i < n * K; i++) { const u = rnd() * TAU, y = rr(-1, 1), q = Math.sqrt(1-y*y), k = Math.cbrt(rr(.25, 1)), d = [Math.cos(u)*q, y, Math.sin(u)*q];
    const g = rr(.8, 1.2); card([c[0]+d[0]*r[0]*k, c[1]+d[1]*r[1]*k, c[2]+d[2]*r[2]*k], s * rr(.7, 1.25), v3.norm([d[0], d[1]+up, d[2]]), [col[0]*g, col[1]*g, col[2]*rr(.8,1.1)], type, (.35 + .65*k*k) * (.62 + .38*(d[1]*.5+.5))); } };
  const pin = (x, z, H, R, lean) => { const y = relief(x, z), ec = [.52,.36,.26], pts = [], rad = [], n = 9, S = H*.62;
    for (let i = 0; i <= n; i++) { const k = i/n; pts.push([x + lean[0]*k*k + Math.sin(k*4+x)*.14, y - .1 + S*k, z + lean[1]*k*k + Math.cos(k*3.4+z)*.12]); rad.push((.30 - .13*k + (i ? 0 : .09)) * H/9); }
    t.tube(pts, rad, ec, M.ECORCE, 10, .8); const top = pts[n], nb = 9;
    for (let i = 0; i < nb; i++) { const a = i/nb*TAU + rr(-.25,.25), d = R * (i%2 ? .82 : .48) * rr(.9,1.1), e = [top[0]+Math.cos(a)*d, y + H*rr(.86,.95) - d*.07, top[2]+Math.sin(a)*d], s = pts[n - (i%3)];
      const mid = [(s[0]*.45+e[0]*.55), s[1] + (e[1]-s[1])*.38, (s[2]*.45+e[2]*.55)]; t.tube([s, mid, e], [rad[n]*.62, rad[n]*.4, .03], ec, M.ECORCE, 6, .55);
      blob([e[0], e[1]+.25, e[2]], [R*.36, R*.17, R*.36], 95, .46, [.27,.36,.15], 0, .5); }
    blob([top[0], y+H*.97, top[2]], [R*.62, R*.2, R*.62], 190, .5, [.29,.39,.16], 0, .6); };
  // a : angle depuis l'est, sens nord ; d : distance au bord de la scène. L'essentiel est au nord-ouest, côté couchant.
  const at = (a, d) => [C[0] + Math.cos(a)*(R+d), C[1] - Math.sin(a)*(R+d)];
  if (jardin) [[2.05,5,10.2,4.2],[2.55,8,9.2,3.8],[1.45,7.5,9.6,3.9],[3.05,6,10.8,4.4],[1.0,12,11,4.4],[2.32,17,11.5,4.6],[3.5,12,9.4,3.8],[.45,10,9,3.7],[4.6,14,9.8,4]].forEach(([a, d, H, r], i) => pin(...at(a, d), H, r, [Math.sin(i*2.3)*.8, Math.cos(i*1.7)*.6]));
  const cypres = (x, z, H) => { const y = relief(x, z); for (let i = 0; i < 330*K; i++) { const k = Math.pow(rnd(), .8), r = H*.095*Math.pow(1-k, .55)*Math.min(1, k*9+.35), a = rnd()*TAU, q = Math.sqrt(rr(.35,1)), g = rr(.8,1.2);
      card([x+Math.cos(a)*r*q, y+.1+k*H, z+Math.sin(a)*r*q], .30*H/6*rr(.8,1.2), v3.norm([Math.cos(a), .25, Math.sin(a)]), [.17*g,.25*g,.13*g], 1, .3+.7*q*q); } };
  if (jardin) { [[2.78,9,6.6],[2.84,10,7.6],[2.90,9.2,6.9],[1.72,13,7.2],[1.78,14,6.3]].forEach(([a, d, H]) => cypres(...at(a, d), H));
    for (let i = 0; i < 46; i++) { const [x, z] = at(rr(.7, 3.7), rr(5, 13)), r = rr(.5, 1.2); blob([x, relief(x,z)+r*.62, z], [r*1.15, r*.9, r*1.1], 58, .34, rnd() < .3 ? [.40,.44,.30] : [.25,.35,.15], 1); } }
  for (let i = 0; i < 150; i++) { const [x, z] = at(rnd()*TAU, rr(30, 170)), y = relief(x, z), r = rr(1.4, 3), n = 9; for (let j = 0; j < n; j++) blob([x+rr(-r,r), y+r*rr(.5,1.5), z+rr(-r,r)], [r*.6,r*.6,r*.6], 1.7/K, r*.9, [.22,.29,.14], 1); }
  return { leaves: new Float32Array(f), trunks: t };
}
// Masque de feuillage : aiguilles à gauche, feuilles à droite
function feuillage() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'round'; seed = 5;
  for (let i = 0; i < 13; i++) { const a = rnd()*TAU, d = Math.sqrt(rnd())*66, x = 128+Math.cos(a)*d, y = 128+Math.sin(a)*d; for (let j = 0; j < 26; j++) { const b = rnd()*TAU, l = rr(26, 50); g.lineWidth = rr(1.8, 3.2); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x+Math.cos(b)*l*.6, y+Math.sin(b)*l*.6, x+Math.cos(b+.15)*l, y+Math.sin(b+.15)*l); g.stroke(); } }
  for (let i = 0; i < 175; i++) { const a = rnd()*TAU, d = (rnd()+rnd())*.5*118, x = 384+Math.cos(a)*d, y = 128+Math.sin(a)*d; g.beginPath(); g.ellipse(x, y, rr(6.5, 11.5), rr(3.2, 5.6), rnd()*TAU, 0, TAU); g.fill(); }
  return c;
}

/* ---- plantes et bâtiments de chaque décor : [essence, hauteur, x, z, rotation] autour de la scène, de rayon R ---- */
function peuple(D, R) { seed = 31+D; const P = [], B = new Mesh(), C = CEN, pol = (a, d) => [C[0]+Math.cos(a)*(R+d), C[1]-Math.sin(a)*(R+d)], pick = l => l[rnd()*l.length|0], add = (e, h, x, z, rot = rnd()*TAU) => P.push([e, h, x, z, rot]);
  const mur = (x0, z0, x1, z1, y0, y1, c) => { const q = (a, b, c2, d) => B.quad(a, b, c2, d, c, 7); q([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]); q([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]); q([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]); q([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]); };
  const uni = (x0, y0, z0, x1, y1, z1, c) => { const q = (a, b, d, e) => B.quad(a, b, d, e, c, 9); q([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]); q([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]); q([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]); q([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]); q([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]); };
  if (D === 3) { // urbain : îlots sur rue, puis arrière-plan plus haut
    const TON = [[.86,.81,.71],[.80,.74,.63],[.90,.88,.84],[.62,.40,.31],[.72,.70,.68],[.83,.76,.68]], imm = (x0, z0, x1, z1, n) => { const c = pick(TON), y = n*3.05+.5; mur(x0, z0, x1, z1, 0, y, c); uni(x0-.25, y, z0-.25, x1+.25, y+.35, z1+.25, c.map(v => v*.9)); uni(x0+1, y+.35, z0+1, x1-1, y+.42, z1-1, [.42,.42,.44]); if (rnd() < .6) { const a = rr(x0+1.5, Math.max(x0+1.6, x1-4.5)), b = rr(z0+1.5, Math.max(z0+1.6, z1-4.5)); uni(a, y+.4, b, a+2.6, y+2.7, b+2.6, [.55,.55,.56]); } };
    const ech = Math.max(1, R/45); for (let k = 0; k < 4; k++) { const L = R+21.5+k*46, pr = 13; for (let c = 0; c < 4; c++) { let t = -L-(c%2 ? 0 : pr); const fin = L+(c%2 ? 0 : pr); while (t < fin-7) { const w = Math.min(fin-t, rr(12, 21)*ech), n = Math.round(rr(4, 7.4)+k*rr(.4, 2.2)+(k > 1 && rnd() < .12 ? 7 : 0)); if (rnd() > .07) { const [a0, a1, b0, b1] = [t, t+w-(rnd() < .3 ? rr(1, 3) : .02), L, L+pr*rr(.85, 1.1)]; if (c === 0) imm(C[0]+a0, C[1]-b1, C[0]+a1, C[1]-b0, n); else if (c === 1) imm(C[0]+b0, C[1]+a0, C[0]+b1, C[1]+a1, n); else if (c === 2) imm(C[0]+a0, C[1]+b0, C[0]+a1, C[1]+b1, n); else imm(C[0]-b1, C[1]+a0, C[0]-b0, C[1]+a1, n); } t += w; } } }
    const T = R+7.9, pas = 9*ech; for (let t = -T; t <= T; t += pas) for (const [x, z] of [[t,-T],[t,T],[-T,t],[T,t]]) if (rnd() > .1) add('platane', rr(7, 9.5), C[0]+x, C[1]+z); }
  if (D === 2) { // résidentiel : pavillons sur rue, haies et jardins
    const MU = [[.93,.88,.79],[.90,.83,.72],[.95,.93,.89],[.86,.76,.64],[.88,.86,.82]], TU = [[.70,.38,.26],[.62,.34,.25],[.74,.45,.31],[.40,.38,.40]];
    const pav = (x, z, rot) => { const w = rr(9, 13), d = rr(7.5, 9), n = rnd() < .5 ? 1 : 2, h = n*2.85+.25, f = rr(1.9, 2.6), m = pick(MU), t = pick(TU), W = rot ? d : w, D2 = rot ? w : d, x0 = x-W/2, x1 = x+W/2, z0 = z-D2/2, z1 = z+D2/2, e = .5; mur(x0, z0, x1, z1, 0, h, m);
      const V = (a, b, y) => rot ? [x+b, y, z+a] : [x+a, y, z+b], L = w/2+e, l = d/2+e, y0 = h-.12, y1 = h+f; B.quad(V(-L,-l,y0), V(L,-l,y0), V(L,0,y1), V(-L,0,y1), t, 8); B.quad(V(-L,0,y1), V(L,0,y1), V(L,l,y0), V(-L,l,y0), t, 8); for (const s of [-1, 1]) { const a = s*w/2; B.quad(V(a,-d/2,h), V(a,d/2,h), V(a,0,h+f*.92), V(a,0,h+f*.92), m, 9); } const cx = rr(-w*.3, w*.3), p = V(cx, d*.14, 0); uni(p[0]-.3, h+f*.4, p[2]-.3, p[0]+.3, h+f+.7, p[2]+.3, m.map(v => v*.8)); };
    for (let k = 0; k < 3; k++) { const L = R+28+k*34, pas = 23*Math.max(1, R/55); for (let c = 0; c < 4; c++) for (let t = -L; t < L; t += pas) { const u = t+rr(-1.5, 1.5), b = L+rr(-1.5, 2.5), [x, z] = c === 0 ? [u,-b] : c === 1 ? [b,u] : c === 2 ? [-u,b] : [-b,-u], X = C[0]+x, Z = C[1]+z, v = c%2; pav(X, Z, v ? !(rnd() < .25) : rnd() < .25);
      const q = (a, f) => v ? [X-Math.sign(x)*f, Z+a] : [X+a, Z-Math.sign(z)*f]; if (k < 2) { let [hx, hz] = q(-6, 9.5); add('haie', 1.3, hx, hz, v ? Math.PI/2 : 0); [hx, hz] = q(6.4, 9.5); add('haie', 1.3, hx, hz, v ? Math.PI/2 : 0); } const [ax, az] = q(rr(8.5, 10.5), rr(-4, 5)); add(pick(['chene','bouleau','fruitier','pin','cypres']), rr(4.5, 8.5), ax, az); if (k < 2) { const [bx, bz] = q(rr(-9, -7), rr(3, 7)); add(pick(['buisson','fleuri']), rr(.9, 1.6), bx, bz); } } } 
    for (let i = 0; i < 9; i++) { const [x, z] = pol(rr(.6, 3.9), 4.2); add(pick(['fruitier','bouleau','fleuri','buisson']), rr(1.1, 1.4), x, z); if (i%3 === 0) add('bouleau', rr(6, 8), x, z); } }
  if (D === 1) { [[2.05,5,10.2],[2.55,8,9.2],[1.45,7.5,9.6],[3.05,6,10.8],[1.0,12,11],[2.32,17,11.5],[3.5,12,9.4],[.45,10,9],[4.6,14,9.8]].forEach(([a, d, h]) => add('pin', h, ...pol(a, d))); [[2.78,9,6.6],[2.84,10,7.6],[2.90,9.2,6.9],[1.72,13,7.2],[1.78,14,6.3]].forEach(([a, d, h]) => add('cypres', h, ...pol(a, d))); for (let i = 0; i < 46; i++) add(rnd() < .22 ? 'fleuri' : 'buisson', rr(.9, 2.1), ...pol(rr(.7, 3.7), rr(5, 13))); }
  if (D === 4) { for (let i = 0; i < 15; i++) { const [x, z] = pol(rr(-1.5, 1.25), rr(7, 34)); add('pin', rr(7, 11), x, z); } for (let i = 0; i < 90; i++) { const [x, z] = pol(rr(1.3, 3.8), rr(1.5, 12)); if (cote(x-C[0], z-C[1]) < -2.5) add('touffe', rr(.45, .75), x, z); } for (let i = 0; i < 26; i++) { const [x, z] = pol(rr(-1.8, 4.6), rr(4, 14)); if (cote(x-C[0], z-C[1]) < -8) add('buisson', rr(.8, 1.8), x, z); } for (const [a, d, h] of [[1.55,6,9.5],[1.32,10,10.5],[3.62,7,9]]) { const [x, z] = pol(a, d); if (cote(x-C[0], z-C[1]) < -5) add('pin', h, x, z); } }
  if (D === 5) { for (let i = 0; i < 105; i++) { const d = 6+Math.pow(rnd(), 1.5)*95, [x, z] = pol(rnd()*TAU, d); add('sapin', rr(7, 17), x, z); } for (let i = 0; i < 16; i++) { const [x, z] = pol(rnd()*TAU, rr(5, 22)); add('bouleau', rr(5, 8), x, z); } for (let i = 0; i < 30; i++) { const [x, z] = pol(rnd()*TAU, rr(3, 16)), t = rr(.25, .9), y = relief(x, z), g = rr(.42, .58); B.tube([[x,y-.3,z],[x+rr(-.1,.1),y+t*.35,z],[x,y+t*.72,z+rr(-.1,.1)]], [t*.9, t*.75, t*.12], [g,g,g*1.02], 9, 7); } }
  if (D === 6) { for (let i = 0; i < 260; i++) { const d = 5+Math.pow(rnd(), 1.1)*115, [x, z] = pol(rnd()*TAU, d); add(pick(['chene','chene','bouleau','platane','sapin','peuplier']), rr(9, 16), x, z); } for (let i = 0; i < 60; i++) { const [x, z] = pol(rnd()*TAU, rr(3.5, 22)); add(rnd() < .25 ? 'touffe' : 'buisson', rr(.6, 1.7), x, z); } }
  if (D === 7) { const E = R+66, pas = 2.5*Math.max(1, R/40); for (let z = -E; z < E; z += pas) for (let x = -E; x < E; x += 1.38*Math.max(1, R/40)) { const r = Math.hypot(x, z); if (r < R+7 || r > E || (z > R*.4 && r > R+26) || Math.abs(x+R*.2) < 2.2) continue; add('vigne', rr(1.25, 1.5), C[0]+x, C[1]+z, rnd() < .5 ? 0 : Math.PI); } for (let i = 0; i < 9; i++) { const [x, z] = pol(1.9+i*.045, 70); add('cypres', rr(8, 11), x, z); } for (const [a, d, h, e] of [[2.6,5,8.5,'pin'],[.9,6,6,'fruitier'],[3.5,6,7,'chene'],[1.2,75,10,'pin']]) { const [x, z] = pol(a, d); add(e, h, x, z); }
    { const [x, z] = pol(2.15, 92), y = relief(x, z)-.3; const c = [.86,.77,.62]; mur(x-9, z-4.5, x+9, z+4.5, y, y+6, c); B.quad([x-9.5,y+5.9,z-5],[x+9.5,y+5.9,z-5],[x+9.5,y+8.2,z],[x-9.5,y+8.2,z],[.72,.42,.29],8); B.quad([x-9.5,y+8.2,z],[x+9.5,y+8.2,z],[x+9.5,y+5.9,z+5],[x-9.5,y+5.9,z+5],[.72,.42,.29],8); } }
  return { P, B }; }
const DECORS = [['jardin','Jardin',1],['plaine','Plaine',0],['residentiel','Résidentiel',2],['urbain','Urbain',3],['mer','Bord de mer',4],['montagne','Montagne',5],['foret','Forêt',6],['vignes','Vignes',7]].concat(window.BPO_ville ? [['ville','Ville photo',8]] : []);
function terrain(m) {
  const R = [0], N = 128; for (let r = 3; r < 1700; r *= 1.115) R.push(r);
  const P = (i, j) => { const a = j/N*TAU, x = CEN[0]+Math.cos(a)*R[i], z = CEN[1]+Math.sin(a)*R[i]; return [x, relief(x, z)-.03, z]; };
  const n = p => { const e = Math.max(.5, Math.hypot(p[0]-CEN[0], p[2]-CEN[1])*.03); return v3.norm([relief(p[0]-e,p[2])-relief(p[0]+e,p[2]), 2*e, relief(p[0],p[2]-e)-relief(p[0],p[2]+e)]); };
  for (let i = 0; i < R.length-1; i++) for (let j = 0; j < N; j++) for (const p of [P(i,j), P(i+1,j), P(i+1,j+1), P(i,j), P(i+1,j+1), P(i,j+1)]) m.v(p, n(p), [.4,.45,.2], M.SOL, 1);
}
function herbes(n) { const o = new Float32Array(n*8); seed = 99; for (let i = 0; i < n; i++) o.set([rnd()*36, 0, rnd()*36, rr(.05,.125), rnd()*TAU, rr(.2,.9), rnd(), 0], i*8); return o; }

/* une plante du volet « Végétation », vue seule, profite du même décor */
const enScene = () => MODE === 'scene', heure = () => enScene() ? st.h : st.hs, leDecor = () => enScene() ? st.decor : st.ds, SEULE = { mode: 'vegetation', x: 0, y: 0, z: 0, rotX: 0, rotY: 0, rotZ: 0 };

/* ---- moteur ---- */
function Moteur(cv) {
const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw Error('WebGL 2 absent');
gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float'); const ANI = gl.getExtension('EXT_texture_filter_anisotropic');
const prog = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); } return { p, u }; };
const P = { obj: prog(VS_OBJ, FS_OBJ), objD: prog(VS_OBJ, FS_OBJD), dec: prog(VS_DEC, FS_DEC), decD: prog(VS_DEC, FS_NONE), leaf: prog(VS_LEAF, FS_LEAF), leafD: prog(VS_LEAF, FS_LEAFD), blade: prog(VS_BLADE, FS_BLADE), sky: prog(VS_FULL, FS_SKY), eau: prog(VS_OBJ, FS_EAU), veg: prog(VS_VEG, FS_VEG), vegD: prog(VS_VEG, FS_LEAFD), trv: prog(VS_TRV, FS_DEC), trvD: prog(VS_TRV, FS_NONE), mer: prog(VS_MER, FS_MER), ville: prog(VS_VILLE, FS_VILLE),
  bright: prog(VS_FULL, FS_BRIGHT), down: prog(VS_FULL, FS_DOWN), up: prog(VS_FULL, FS_UP), rays: prog(VS_FULL, FS_RAYS), fin: prog(VS_FULL, FS_FINAL) };
const vide = gl.createVertexArray(), attr = (l, n, s, o, d = 0) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, s*4, o*4); gl.vertexAttribDivisor(l, d); };
const maille = (fmt, d) => { const o = { vao: gl.createVertexArray(), b: gl.createBuffer(), n: 0 }, S = fmt.reduce((a, b) => a+b); o.set = d => { gl.bindVertexArray(o.vao); gl.bindBuffer(gl.ARRAY_BUFFER, o.b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); let k = 0; fmt.forEach((s, i) => { attr(i, s, S, k); k += s; }); o.n = d.length/S; }; o.fin = () => { gl.deleteVertexArray(o.vao); gl.deleteBuffer(o.b); }; if (d) o.set(d); return o; };
const inst = (quad, fmt) => { const o = { vao: gl.createVertexArray(), b: gl.createBuffer(), q: gl.createBuffer(), v: quad.length/2, n: 0 }, S = fmt.reduce((a, b) => a+b); o.set = d => { gl.bindVertexArray(o.vao); gl.bindBuffer(gl.ARRAY_BUFFER, o.q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(quad), gl.STATIC_DRAW); attr(0,2,2,0); gl.bindBuffer(gl.ARRAY_BUFFER, o.b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); let k = 0; fmt.forEach((s, i) => { attr(i+1, s, S, k, 1); k += s; }); o.n = d.length/S; }; return o; };
const sol = maille([3,3,3,2]), troncs = maille([3,3,3,2]), bati = maille([3,3,3,2]), mer = maille([3]), feu = inst([-1,-1,1,-1,-1,1,1,1], [4,4,4]), brins = inst([-1,0,1,0,-1,.4,1,.4,-1,.72,1,.72,0,1], [4,4]); brins.set(herbes(low ? 30000 : 85000));
const tex = (w, h, i, f, t, filt = gl.LINEAR) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, null); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, filt); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); return x; };
const masque = () => { const c = document.createElement('canvas'); c.width = c.height = 1024; return { c, g: c.getContext('2d', { willReadFrequently: true }), t: tex(1, 1, gl.R8, gl.RED, gl.UNSIGNED_BYTE), bb: [0,0,1,1] }; }, trou = masque(), pied = masque();
const envoieMasque = m => { gl.bindTexture(gl.TEXTURE_2D, m.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, m.c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); };
const leafT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, leafT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, feuillage()); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
const SH = low ? 1536 : 2560, shT = tex(SH, SH, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
const shF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shT, 0); gl.drawBuffers([gl.NONE]);
const cible = (w, h, z) => { const o = { w, h, t: tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT), f: gl.createFramebuffer() }; gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.t, 0); if (z) { o.r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, o.r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, o.r); } return o; };
const libere = o => { if (!o) return; o.t && gl.deleteTexture(o.t); gl.deleteFramebuffer(o.f); o.r && gl.deleteRenderbuffer(o.r); o.c && gl.deleteRenderbuffer(o.c); };
let T = null; this.ech = 1;
const taille = () => { const cw = cv.clientWidth || 2, ch = cv.clientHeight || 2, s = Math.min(devicePixelRatio || 1, Math.sqrt((low ? 1.05e6 : 2.1e6)/(cw*ch)))*this.ech, w = Math.max(16, cw*s|0), h = Math.max(16, ch*s|0);
  if (T && T.w === w && T.h === h) return; if (T) { [T.ms, T.sc, T.rf, T.ra, ...T.bl].forEach(libere); } cv.width = w; cv.height = h; const ms = { f: gl.createFramebuffer(), c: gl.createRenderbuffer(), r: gl.createRenderbuffer() }; gl.bindFramebuffer(gl.FRAMEBUFFER, ms.f);
  const n = Math.min(4, (gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) || [0])[0] || 0);
  for (const [r, f, a] of [[ms.c, gl.RGBA16F, gl.COLOR_ATTACHMENT0], [ms.r, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) { gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, r); }
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('HDR absent');
  T = { w, h, n, ms, sc: cible(w, h), rf: cible(w>>1, h>>1, true), ra: cible(w>>2, h>>2), bl: [] }; for (let i = 1; i < 7 && (h>>i) > 4 && (w>>i) > 4; i++) T.bl.push(cible(w>>i, h>>i)); };

/* rendu photo ouvert sur téléphone : on lui laisse la mémoire des images de travail, refaites à la fermeture */
this.repos = () => { if (!low || !T) return; [T.ms, T.sc, T.rf, T.ra, ...T.bl].forEach(libere); T = null; cv.width = cv.height = 1; };

/* textures BPO : TEX_POOL (fabricants, v depuis le bas) ou getTexImage (matières) */
const txs = {}; const texture = k => { let o = txs[k]; const pool = typeof TEX_POOL !== 'undefined' && TEX_POOL[k];
  const regle = () => { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); ANI && gl.texParameterf(gl.TEXTURE_2D, ANI.TEXTURE_MAX_ANISOTROPY_EXT, 4); };
  if (pool) { if (!o) { o = txs[k] = { t: gl.createTexture(), ok: false }; const im = new Image(); im.onload = () => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, o.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); regle(); o.ok = true; }; im.src = pool; } return o.ok ? o.t : null; }
  let im = null; try { im = getTexImage(k); } catch (e) {} if (!im || !im.data) return null; if (!o) o = txs[k] = { t: gl.createTexture() };
  // BPO remplit certaines tuiles sur place (arbres, personnes) : on surveille aussi le contenu
  const now = performance.now(); let som = o.som; if (!(now-o.tv < 800)) { o.tv = now; som = 0; const d = im.data, pas = Math.max(1, d.length/1500|0); for (let i = 0; i < d.length; i += pas) som = (som*31+d[i])|0; }
  if (o.src !== im.data || o.som !== som) { o.som = som; o.src = im.data; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, o.t); const d = im.data; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, im.w, im.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d instanceof Uint8Array ? d : new Uint8Array(d.buffer || d, d.byteOffset || 0, im.w*im.h*4)); regle(); } return o.t; };

/* ---- végétation BPO en volume (bpo-vegetation.js) : un modèle par essence, toutes les plantes en instances ---- */
const BV = window.BPO_vegetation; let atT = null, plantes3 = [], protos = new Map(), sigP = '', oeilP = [1e9,0,0], plDec = [], partD = 1, idx = null, nIdx = 0;
if (BV) { atT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, atT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, BV.atlas()); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 5); }
const estVeg = i => !!(BV && i && i.mode === 'vegetation' && i.params);
const sansVeg = i => !i.group || !i.children ? i : Object.assign({}, i, { children: i.children.filter(c => c && !estVeg(c)).map(sansVeg).filter(c => !(c.group && c.children && !c.children.length)) });
const LOD = [1, .45, .18], BUDGET = low ? 90000 : 330000; let part = 1; // nombre maximal de cartes de feuillage par image
function proto(q, dec) { const m = BV.modele(q.essence || 'chene', q.graine|0, q.saison, Math.max(.4, (q.h || 700)/100), (q.lon || 300)/100); const cl = (dec ? 'D' : '')+m.cle; let p = protos.get(cl); if (p) return p;
  const n = m.cartes.length, d = new Float32Array(n*56); m.cartes.forEach((c, i) => { for (let k = 0; k < 4; k++) { const o = i*56+k*14; d[o] = k&1 ? 1 : -1; d[o+1] = k&2 ? 1 : -1; d.set(c, o+2); } });
  if (n > nIdx) { nIdx = Math.max(n, 12000); const e = new Uint32Array(nIdx*6); for (let i = 0; i < nIdx; i++) e.set([i*4, i*4+1, i*4+2, i*4+2, i*4+1, i*4+3], i*6); idx = idx || gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, e, gl.STATIC_DRAW); }
  p = { m, n, nt: m.tronc.length/11, ib: gl.createBuffer(), f: gl.createVertexArray(), t: gl.createVertexArray(), l: [], lots: [0,0,0] }; const b = gl.createBuffer(); gl.bindVertexArray(p.f); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); attr(0,2,14,0); attr(1,4,14,2); attr(2,4,14,6); attr(3,4,14,10); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx);
  const t = gl.createBuffer(); gl.bindVertexArray(p.t); gl.bindBuffer(gl.ARRAY_BUFFER, t); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.tronc), gl.STATIC_DRAW); attr(0,3,11,0); attr(1,3,11,3); attr(2,3,11,6); attr(3,2,11,9); gl.bindVertexArray(null); p.dec = !!dec; protos.set(cl, p); return p; }
/* Une plante du décor ne s'efface que si elle se trouve vraiment entre l'œil et le projet, et elle s'efface en entier. */
let tFondu = 0; function cache3(eye, fw, L) { const t = performance.now(), pas = Math.min(.1, (t-tFondu)/1000)*3.4; tFondu = t; let ch = false; const portee = L-R*.55;
  for (const it of plDec) { const h = it[1]; if (h < 2.2) continue; let but = 1; if (portee > 0 && L > R*.8) { const vx = it[2]-eye[0], vy = h*.6-eye[1], vz = it[3]-eye[2], al = vx*fw[0]+vy*fw[1]+vz*fw[2]; if (al > -h && al < portee) { const pe = Math.hypot(vx-fw[0]*al, vy-fw[1]*al, vz-fw[2]*al); if (pe < (R+1.5)*Math.max(0, al)/L+h*.42) but = 0; } }
    const f = it[5] == null ? but : it[5]; if (f !== but) { it[5] = but > f ? Math.min(1, f+pas) : Math.max(0, f-pas); ch = true; } else if (it[5] == null) { it[5] = but; ch = true; } } return ch; }
function rangePlantes(sig, eye, fw, L) { const ch = plDec.length ? cache3(eye, fw, L) : false; // positions, puis tri par distance : au loin, moins de cartes mais plus grandes
  const bouge = Math.hypot(eye[0]-oeilP[0], eye[1]-oeilP[1], eye[2]-oeilP[2]); if (sig === sigP && bouge < 2 && !ch) return; 
  if (sig !== sigP) { for (const p of protos.values()) p.l = []; for (const e of S) for (const v of e.veg) { let M = e.m; for (const c of v.ch) M = mul(M, scnModel(c)); const k = Math.hypot(M[0], M[2]) || 1, h = Math.max(.4, (v.q.h || 700)/100), p = proto(v.q); p.l.push([M[12], M[13], M[14], p.m.haie ? h/(+p.m.cle.split('|')[3]) : h, M[0]/k, -M[2]/k, h]); }
    for (const it of plDec) { const [e, h, x, z, a] = it, p = proto({ essence: e, h: h*100, graine: Math.abs(x*7+z*13)|0, lon: 560 }, 1); p.l.push([x, relief(x, z)-.05, z, -(p.m.haie ? 1 : h), Math.cos(a), Math.sin(a), h, it]); } }
  sigP = sig; oeilP = eye.slice(); for (const p of protos.values()) { if (!p.l.length) { p.lots = [0,0,0]; continue; } const g = [[],[],[]]; for (const a of p.l) { const fo = a[7] && a[7][5] != null ? a[7][5] : 1; if (fo <= .01) continue; const d = Math.hypot(a[0]-eye[0], a[1]+a[6]*.5-eye[1], a[2]-eye[2])/Math.max(1.5, a[6]); g[low ? (d < 2.6 ? 0 : d < 7 ? 1 : 2) : (d < 4.5 ? 0 : d < 12 ? 1 : 2)].push(a); } p.lots = g.map(x => x.length); gl.bindBuffer(gl.ARRAY_BUFFER, p.ib); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.flat().flatMap(a => { const k = a[7] && a[7][5] != null ? Math.max(.02, a[7][5]) : 1; return [a[0], a[1], a[2], a[3], a[4]*k, a[5]*k]; })), gl.DYNAMIC_DRAW); }
  const tot = [0, 0]; for (const p of protos.values()) for (let k = 0; k < 3; k++) tot[+p.dec] += p.lots[k]*p.n*LOD[k]; part = Math.min(1, BUDGET*(tot[1] ? .6 : 1)/Math.max(1, tot[0])); partD = Math.min(1, Math.max(BUDGET*.4, BUDGET-tot[0])/Math.max(1, tot[1])); }
function dessinePlantes(pf, pt, cran) { if (!plDec.length && !S.some(e => e.veg.length)) return; const deb = (o) => { gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 24, o*24); gl.vertexAttribDivisor(4, 1); gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 2, gl.FLOAT, false, 24, o*24+16); gl.vertexAttribDivisor(5, 1); };
  for (const p of protos.values()) { let o = 0; for (let k = 0; k < 3; k++) { const n = p.lots[k]; if (!n) continue; if (pf) { const pa = p.dec ? partD : part, q = p.m.entier ? Math.max(.3, pa) : Math.max(p.dec ? .012 : .03, LOD[Math.min(2, k+cran)]*pa), c = Math.max(1, Math.round(p.n*q)); gl.bindVertexArray(p.f); gl.bindBuffer(gl.ARRAY_BUFFER, p.ib); deb(o); gl.uniform1f(pf.u.uG, Math.pow(q, -.42)); gl.drawElementsInstanced(gl.TRIANGLES, c*6, gl.UNSIGNED_INT, 0, n); } else { gl.bindVertexArray(p.t); gl.bindBuffer(gl.ARRAY_BUFFER, p.ib); deb(o); gl.drawArraysInstanced(gl.TRIANGLES, 0, p.nt, n); } o += n; } } gl.bindVertexArray(null); }
const recolte = (i, ch, out) => { if (estVeg(i)) out.push({ q: i.params, ch }); else if (i.group && i.children) for (const c of i.children) c && recolte(c, [...ch, c], out); return out; };

/* ---- objets de la scène : un jeu de tampons par instance, en repère local ---- */
const cache = new Map();
const cleInst = i => { try { return JSON.stringify(i, (k, v) => k === 'x' || k === 'y' || k === 'z' || k === 'rotX' || k === 'rotY' || k === 'rotZ' || k === 'name' || k === 'label' || k[0] === '_' ? undefined : v); } catch (e) { return String(Math.random()); } };
// les enfants d'un groupe gardent leur position dans la clé
// disponibilité des données chargées en différé (ASSET_SIGS d'app.html), enfants compris : sans elle l'ébauche reste en cache
const dispo = i => { try { return i.group ? (i.children || []).map(c => c ? dispo(c) : '').join('') : assetSig(i); } catch (e) { return ''; } };
const cleTout = i => cleInst(i) + dispo(i) + (i.group && i.children ? JSON.stringify(i.children, (k, v) => k[0] === '_' ? undefined : v) : '') + (i.mode === 'fabprod' && typeof PROD_FIN !== 'undefined' ? JSON.stringify(PROD_FIN[i.prod] || 0) : '');
function charge(it) {
  const veg = recolte(it, [], []), nu = veg.length ? (estVeg(it) ? null : sansVeg(it)) : it, faces = (nu && !(nu.group && nu.children && !nu.children.length) && scnLocalFaces(nu)) || [], lots = new Map(), o = { lots: [], eaux: [], bb: [1e9,1e9,1e9,-1e9,-1e9,-1e9], pied: [], nf: faces.length+veg.length, veg };
  for (const v of veg) { let M = null; for (const c of v.ch) M = M ? mul(M, scnModel(c)) : scnModel(c); const p = M ? [M[12],M[13],M[14]] : [0,0,0], h = (v.q.h || 700)/100, w = v.q.essence === 'haie' ? (v.q.lon || 300)/200 : h*.25; for (let k = 0; k < 3; k++) { const e = k === 1 ? 0 : w; o.bb[k] = Math.min(o.bb[k], p[k]-e); o.bb[k+3] = Math.max(o.bb[k+3], p[k]+(k === 1 ? h : e)); } }
  const peinte = {}, clef = c => c[0]+','+c[1]+','+c[2]; // teintes posées sur un pan de plus de 1,5 m² : enduit ou peinture, pas inox
  for (const f of faces) { const V = f.verts, c = f.col; if (!V || V.length < 3 || !c || f.tex || (f.n && Math.abs(f.n[1]) > .5)) continue; let x = 0, y = 0, z = 0; for (let i = 0; i < V.length; i++) { const A = V[i], B = V[(i+1)%V.length]; x += A[1]*B[2]-A[2]*B[1]; y += A[2]*B[0]-A[0]*B[2]; z += A[0]*B[1]-A[1]*B[0]; } if (Math.hypot(x, y, z) > 3) peinte[clef(c)] = 1; }
  for (const f of faces) { const V = f.verts; if (!V || V.length < 3 || f.tex === 'staff_ombre') continue; const c = f.col || [180,180,180], n = f.n || [0,1,0], al = f.al == null ? 1 : f.al, verre = al < .98;
    let bas = 1e9; for (const p of V) { for (let k = 0; k < 3; k++) { if (p[k] < o.bb[k]) o.bb[k] = p[k]; if (p[k] > o.bb[k+3]) o.bb[k+3] = p[k]; } bas = Math.min(bas, p[1]); }
    const eau = verre && n[1] > .9 && bas < .3 && c[2] > c[0] + 8, cut = !!(f.veg || f.opq), k = eau ? 'eau' : verre ? 'verre' : (f.tex || '') + '|' + (cut ? 1 : 0) + (f.veg && !f.opq ? 1 : 0);
    if (bas < .4 && Math.abs(n[1]) > .3 && !cut && o.pied.length < 60000) o.pied.push(V);
    let L = lots.get(k); if (!L) lots.set(k, L = { k, tex: eau || verre ? null : f.tex, cut, veg: !!(f.veg && !f.opq), eau, verre, d: [] });
    const mx = Math.max(...c), mn = Math.min(...c), metal = f.txm && f.met != null ? +f.met : (!f.tex && Math.abs(n[1]) <= .5 && mx > 150 && (mx-mn)/mx < .14 && mx < 226 && !peinte[clef(c)] ? .75 : 0), ro = f.txm && f.rgh != null ? +f.rgh : metal ? .28 : f.tex ? .7 : .6;
    const uv = f.uv && f.uv.length === V.length ? f.uv : f.tex && !verre ? V.map(p => texPlanarUV(p, n, f.tex)) : null, vn = f.vn && f.vn.length === V.length ? f.vn : null, w = i => { const p = V[i], q = vn ? vn[i] : n, t = uv ? uv[i] : [0,0]; L.d.push(p[0],p[1],p[2],q[0],q[1],q[2],c[0]/255,c[1]/255,c[2]/255,t[0],t[1],metal,ro); };
    if (eau) o.eaux.push(V); for (let i = 1; i < V.length-1; i++) { w(0); w(i); w(i+1); } }
  for (const L of lots.values()) { L.m = maille([3,3,3,2,2], new Float32Array(L.d)); L.d = null; o.lots.push(L); } return o; }
let S = [], R = 6, dernR = 0, sigT = null, eaux = [], decCle = '';
const jette = o => o.lots.forEach(l => l.m.fin());
let gen = 0, nLu = 0, videVu = false; this.perime = false;
this.lit = () => { if (enScene()) { const v = !(SCENE.instances || []).length; if (v && !videVu && WGL.cam.r < 9) { WGL.cam.r = 18; WGL.cam.ph = 1.36; WGL.cam.ty = 1.4; } videVu = v; } // scène vide : recul minimal, sinon l'œil est dans l'herbe
  // personnages, véhicules : BPO affiche une ébauche, puis le vrai modèle une fois téléchargé (staffRefresh)
  const g = typeof HM_TXGEN !== 'undefined' ? HM_TXGEN : 0; if (g !== gen || this.perime) { gen = g; this.perime = false; for (const [i, o] of cache) if (i.group || /^(humain|vehicule|personne|arbre|vegetal)/.test(i.mode || '') || o.lots.some(l => l.cut)) o.cle = ''; }
  const l = enScene() ? (SCENE.instances || []).filter(Boolean) : [Object.assign(SEULE, { params: PVEG })], vus = new Set(); S = [];
  for (const it of l) { const c = cleTout(it); let o = cache.get(it); if (!o || o.cle !== c || (!o.nf && o.essais < 40)) { const e = o ? o.essais+1 : 0; if (o) jette(o); try { o = charge(it); } catch (x) { console.warn('[ambiance]', x); o = { lots: [], eaux: [], bb: [0,0,0,0,0,0], pied: [], nf: 0, veg: [] }; } o.cle = o.nf ? c : ''; o.essais = e; nLu++; cache.set(it, o); sigT = null; } vus.add(it); if (enScene() && st.decor === 'ville' && it.mode === 'fabprod' && o.bb[3]-o.bb[0] > 150 && o.bb[5]-o.bb[2] > 150) continue; /* un terrain importé ferait double emploi avec la ville */ S.push({ it, o, veg: o.veg }); }
  for (const [k, o] of cache) if (!vus.has(k)) { jette(o); cache.delete(k); sigT = null; } };
const tf = (m, p) => [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12], m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13], m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];
function place(immobile) { // positions : relues à chaque image ; masques refaits une fois l'objet posé
  let s = ''; for (const e of S) { const i = e.it; e.m = scnModel(i); s += (i.x|0)+','+(i.y|0)+','+(i.z|0)+','+(i.rotX||0)+','+(i.rotY||0)+','+(i.rotZ||0)+';'; }
  this.sigV = s + S.map(e => e.veg.length + e.o.cle).join('#').length + '/' + nLu;
  eaux = []; for (const e of S) for (const V of e.o.eaux) { const w = V.map(p => tf(e.m, p)), x = w.map(p => p[0]), z = w.map(p => p[2]); eaux.push({ bb: [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)], y: w[0][1] }); }
  const aire = e => (e.bb[2]-e.bb[0])*(e.bb[3]-e.bb[1]); eaux.sort((a, b) => aire(b)-aire(a));
  if (s === sigT || !immobile) return; sigT = s;
  let b = [1e9,1e9,-1e9,-1e9]; for (const e of S) { const q = e.o.bb; if (q[0] > q[3]) continue; for (let i = 0; i < 4; i++) { const p = tf(e.m, [q[i&1 ? 3 : 0], 0, q[i&2 ? 5 : 2]]); b = [Math.min(b[0],p[0]), Math.min(b[1],p[2]), Math.max(b[2],p[0]), Math.max(b[3],p[2])]; } } if (b[0] > b[2]) b = [-3,-3,3,3];
  const C = [(b[0]+b[2])/2, (b[1]+b[3])/2]; R = Math.max(5, Math.hypot(b[2]-b[0], b[3]-b[1])/2);
  const dessine = (m, bb, f) => { m.bb = [bb[0], bb[1], bb[2]-bb[0], bb[3]-bb[1]]; const g = m.g; g.setTransform(1,0,0,1,0,0); g.fillStyle = '#000'; g.fillRect(0,0,1024,1024); g.fillStyle = g.strokeStyle = '#fff'; f((x, z) => [(x-bb[0])/m.bb[2]*1024, (z-bb[1])/m.bb[3]*1024], g); envoieMasque(m); };
  const poly = (g, q) => { g.beginPath(); q.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };
  dessine(pied, [b[0]-2, b[1]-2, b[2]+2, b[3]+2], (q, g) => { g.lineWidth = Math.max(1, 80/ (b[2]-b[0]+4)); for (const e of S) for (const V of e.o.pied) { poly(g, V.map(p => { const w = tf(e.m, p); return q(w[0], w[2]); })); g.stroke(); } });
  let H = null; try { H = enScene() ? scnGroundHoles() : null; } catch (e) {} this.trous = !!(H && H.length); if (this.trous) { const f = H.flat(), x = f.map(p => p[0]), z = f.map(p => p[1]); dessine(trou, [Math.min(...x)-.3, Math.min(...z)-.3, Math.max(...x)+.3, Math.max(...z)+.3], (q, g) => H.forEach(h => poly(g, h.map(p => q(p[0], p[1]))))); }
  this.C = C; this.B = S.length ? b : null; let y0 = 1e9; for (const e of S) { const q = e.o.bb; if (q[0] <= q[3]) y0 = Math.min(y0, tf(e.m, [0, q[1], 0])[1]); } this.y0 = y0 < 1e8 ? Math.max(0, y0) : 0; }
/* « Ville photo » : la ville laisse sa place au projet ; une dalle neutre remplace le sol sous l'emprise */
const V3 = window.BPO_ville ? new window.BPO_ville.Couche(gl) : null; let dalleCle = ''; this.ville = () => DEC === 8;
function dalle(B, y) { const c = B ? B.map(v => v.toFixed(1)).join()+y : ''; if (c === dalleCle) return; dalleCle = c; const m = new Mesh(); if (B) m.quad([B[0]-1,y-.03,B[3]+1],[B[2]+1,y-.03,B[3]+1],[B[2]+1,y-.03,B[1]-1],[B[0]-1,y-.03,B[1]-1],[.62,.61,.59],9); bati.set(new Float32Array(m.d)); }
function decor() { const k = leDecor(); if (!this.C || (decCle === k && Math.abs(R-dernR) < R*.12 && Math.hypot(this.C[0]-CEN[0], this.C[1]-CEN[1]) < R*.25+1)) return;
  decCle = k; dernR = R; CEN = this.C.slice(); FLAT = R + 14; DEC = (DECORS.find(d => d[0] === k) || DECORS[0])[2]; seed = 7; const p = plantes(low, CEN, R, false), d = BV ? peuple(DEC, R) : { P: [], B: new Mesh() }; troncs.set(new Float32Array(p.trunks.d)); feu.set(DEC === 0 || DEC === 1 || DEC === 7 ? p.leaves : new Float32Array(0)); plDec = d.P; sigP = null; bati.set(new Float32Array(d.B.d)); dalleCle = '?'; if (V3 && DEC !== 8) V3.vide(); const m = new Mesh(); terrain(m); sol.set(new Float32Array(m.d));
  if (DEC === 4) { const v = [], N = 72, r = [0]; for (let q = 6; q < 3300; q *= 1.22) r.push(q); const A = Math.atan2(MER[1], MER[0]), pt = (i, j) => { const a = A+(j/N-.5)*Math.PI*1.25; return [CEN[0]+Math.cos(a)*(r[i]+(i ? FLAT-14 : 0)), -1.05, CEN[1]+Math.sin(a)*(r[i]+(i ? FLAT-14 : 0))]; }; for (let i = 0; i+1 < r.length; i++) for (let j = 0; j < N; j++) for (const [a, b] of [[i,j],[i+1,j],[i+1,j+1],[i,j],[i+1,j+1],[i,j+1]]) v.push(...pt(a, b)); mer.set(new Float32Array(v)); } }

/* ---- calcul ---- */
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c*4+r] = a[r]*b[c*4] + a[4+r]*b[c*4+1] + a[8+r]*b[c*4+2] + a[12+r]*b[c*4+3]; return o; };
const vue = (e, t) => { const z = v3.norm(v3.sub(e, t)), x = v3.norm(v3.cross([0,1,0], z)), y = v3.cross(z, x); return { m: new Float32Array([x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0, -v3.dot(x,e),-v3.dot(y,e),-v3.dot(z,e),1]), x, y, z }; };
const persp = (f, a, n, r) => { const k = 1/Math.tan(f/2); return new Float32Array([k/a,0,0,0, 0,k,0,0, 0,0,(r+n)/(n-r),-1, 0,0,2*r*n/(n-r),0]); };
const inv = m => { const a = Array.from({ length: 4 }, (_, r) => [0,1,2,3].map(c => m[c*4+r]).concat([0,1,2,3].map(c => +(c === r)))); for (let i = 0; i < 4; i++) { let p = i; for (let r = i; r < 4; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r; [a[i], a[p]] = [a[p], a[i]]; const d = a[i][i]; a[i] = a[i].map(x => x/d); for (let r = 0; r < 4; r++) if (r !== i) { const k = a[r][i]; a[r] = a[r].map((x, c) => x - k*a[i][c]); } } const o = new Float32Array(16); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c*4+r] = a[r][4+c]; return o; };
const RAD = Math.PI/180;
/* soleil : même repère que WGL.sunVec (nord = -Z tourné de SITE.north). Le panneau « Ombres & soleil » de BPO est prioritaire quand il est activé. */
this.soleil = h => { let d = null; try { if (SUN.on) { d = WGL.sunVec(null); } } catch (e) {}
  if (!d) { const H = (h-13.77)*15*RAD, la = 43.5*RAD, de = 21*RAD, up = Math.sin(la)*Math.sin(de)+Math.cos(la)*Math.cos(de)*Math.cos(H), e = -Math.cos(de)*Math.sin(H), n = Math.cos(la)*Math.sin(de)-Math.sin(la)*Math.cos(de)*Math.cos(H); let r = 0; try { r = (SITE.north || 0)*RAD; } catch (x) {} const c = Math.cos(r), s = Math.sin(r); d = v3.norm([e*c+n*s, up, e*s-n*c]); }
  return { d, el: Math.asin(d[1])/RAD }; };
// hauteur du soleil, zénith, horizon, halo, exposition
const CLE = [[-9,[.012,.022,.075],[.05,.06,.13],[.24,.08,.07],2.5], [-4,[.022,.050,.175],[.10,.12,.24],[.72,.27,.09],1.75], [0,[.055,.13,.34],[.32,.28,.34],[1.35,.52,.16],1.25], [8,[.105,.24,.56],[.58,.45,.36],[1.5,.70,.24],1.0], [22,[.14,.32,.78],[.58,.72,.92],[.9,.75,.5],.72], [70,[.11,.30,.86],[.50,.72,1.02],[.45,.45,.4],.58]];
const ciel = el => { let i = 0; while (i < CLE.length-2 && el > CLE[i+1][0]) i++; const a = CLE[i], b = CLE[i+1], k = Math.min(1, Math.max(0, (el-a[0])/(b[0]-a[0]))), mx = (x, y) => x.map ? x.map((v, j) => v+(y[j]-v)*k) : x+(y-x)*k, s = Math.max(Math.sin(el*RAD), 0), am = 1/(s+.15*Math.pow(Math.max(el,0)+3.885, -1.253)), v = Math.min(1, Math.max(0, (el+.3)/2.6)), I = 11*v*v*(3-2*v);
  return { zen: mx(a[1],b[1]), hor: mx(a[2],b[2]), glow: mx(a[3],b[3]), ex: mx(a[4],b[4]), sun: [.055,.115,.25].map(t => I*Math.exp(-t*Math.min(am, 14))), lamp: Math.min(1, Math.max(0, (5-el)/7)) }; };

/* ---- une image ---- */
let tv = 40, te = 40, hVu = heure(), modeVu = MODE, ombreCle = '', ombreAge = 0;
this.image = (t, dt, immobile) => {
  place.call(this, immobile); decor.call(this); taille(); if (MODE !== modeVu) { modeVu = MODE; hVu = heure(); } hVu += (heure()-hVu)*(dt > .5 || calme ? 1 : 1-Math.exp(-dt*5));
  /* vent, eau : 0 à 100. Si l'appareil demande moins d'animations, tout reste fixe tant qu'on n'a pas touché aux curseurs */
  const fige = calme && !st.anime, v0 = st.vent/100, V1 = fige ? 0 : v0*(.7+2*v0), E1 = fige ? .2 : st.eau/100, pas = Math.min(dt, .1); if (V1 > 0) tv += pas*(.6+v0*1.7); if (E1 > 0 && !fige) te += pas*(.45+E1*1.7);
  const K = WGL.cam, tg = [K.tx||0, K.ty||0, K.tz||0], So = this.soleil(hVu), C = ciel(So.el), asp = T.w/T.h, eye = [tg[0]+K.r*Math.sin(K.ph)*Math.sin(K.th), tg[1]+K.r*Math.cos(K.ph), tg[2]+K.r*Math.sin(K.ph)*Math.cos(K.th)];
  const V = vue(eye, tg), VP = mul(persp(.95, asp, Math.max(.05, Math.min(DEC === 8 ? 6 : 1.5, K.r*(DEC === 8 ? .01 : .006))), DEC === 8 ? 7000 : 3600), V.m), IVP = inv(VP), Rs = Math.min(95, R+13), ce = [CEN[0], 0, CEN[1]];
  const sd = v3.norm([So.d[0], Math.max(So.d[1], .035), So.d[2]]), LV = vue(v3.add(ce, sd, 160), ce), LVP = mul(new Float32Array([1/Rs,0,0,0, 0,1/Rs,0,0, 0,0,-1/160,0, 0,0,-1,1]), LV.m), eauOn = eaux.length > 0, wy = eauOn ? eaux[0].y : -1e4;
  const lampes = ((enScene() && SCENE.lights) || []).filter(l => l && l.on !== false).map(l => ({ p: [(l.x||0)/100, (l.y||0)/100, (l.z||0)/100], c: (l.color || [255,220,170]).map(x => Math.pow(x/255, 2.2)*(l.intensity == null ? 30 : l.intensity)/30) })).sort((a, b) => Math.hypot(...v3.sub(a.p, tg))-Math.hypot(...v3.sub(b.p, tg))).slice(0, 6), lp = new Float32Array(24), lc = new Float32Array(24); lampes.forEach((l, i) => { lp.set(l.p, i*4); lc.set(l.c, i*4); });
  const wat = new Float32Array(16), wl = new Float32Array(4).fill(-1e5); eaux.slice(0, 4).forEach((e, i) => { wat.set([e.bb[0]-.06, e.bb[1]-.06, e.bb[2]+.06, e.bb[3]+.06], i*4); wl[i] = e.y; });
  const clip = DEC === 8 && V3 && window.BPO_ville.st.degage && this.B; if (DEC === 8 && V3) { V3.pose = this.y0 || 0; dalle(clip, V3.pose); V3.choisit(eye, VP, T.h); }
  if (BV) rangePlantes(this.sigV, eye, [-V.z[0],-V.z[1],-V.z[2]], K.r);
  // téléphone : ombres calculées sans vent, une fois ; ordinateur : elles suivent les branches
  const ombreFixe = low || V1 === 0;
  const UNITE = { uShT: 0, uTex: 1, uRef: 2, uMap: 3, uHole: 4, uFoot: 5, uScn: 6 };
  const U = (p, vp, mir, right, upv) => { gl.useProgram(p.p); const u = p.u, m4 = (n, x) => u[n] && gl.uniformMatrix4fv(u[n], false, x), f3 = (n, x) => u[n] && gl.uniform3fv(u[n], x), f1 = (n, x) => u[n] && gl.uniform1f(u[n], x), f4 = (n, x) => u[n] && gl.uniform4fv(u[n], x); m4('uVP', vp); m4('uSh', LVP); m4('uIVP', IVP);
    f3('uEye', mir ? [eye[0], 2*wy-eye[1], eye[2]] : eye); f3('uSun', So.d); f3('uSunC', C.sun); f3('uZen', C.zen); f3('uHor', C.hor); f3('uGlow', C.glow); f3('uR', right || V.x); f3('uU', upv || V.y); f3('uFwd', [-V.z[0],-V.z[1],-V.z[2]]);
    f1('uTv', tv); f1('uDec', DEC); f1('uTe', te); f1('uVent', ombreFixe && vp === LVP ? 0 : V1); f1('uEau', E1); f1('uLamp', C.lamp); f1('uMirror', +mir); f1('uWy', wy); f1('uFlat', FLAT); f1('uNear', K.r > R*.8 ? K.r-R*.55 : -1e6); f1('uBat', K.r*Math.sin(K.ph) > R+19 ? K.r-R-3 : -1e6); f1('uCone', (R+1.5)/Math.max(1, K.r)); f1('uShR', Rs); u.uCen && gl.uniform2fv(u.uCen, CEN); u.uCam2 && gl.uniform2f(u.uCam2, tg[0]+(eye[0]-tg[0])*Math.max(0, 1-12/Math.max(12, K.r))*.9, tg[2]+(eye[2]-tg[2])*Math.max(0, 1-12/Math.max(12, K.r))*.9);
    f4('uLp', lp); f4('uLc', lc); f4('uWat', wat); u.uWl && gl.uniform1fv(u.uWl, wl); f4('uHb', trou.bb); f4('uFb', pied.bb); f1('uHon', +!!this.trous); f1('uA2C', +(!mir && T.n > 1)); f1('uRefOn', +eauOn); u.uRes && gl.uniform2f(u.uRes, T.w, T.h); for (const n in UNITE) u[n] && gl.uniform1i(u[n], UNITE[n]); };
  const tri = o => { if (o.n) { gl.bindVertexArray(o.vao); gl.drawArrays(gl.TRIANGLES, 0, o.n); } }, ins = o => { if (o.n) { gl.bindVertexArray(o.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, o.v, o.n); } }, met = (u, t) => { gl.activeTexture(gl.TEXTURE0+u); gl.bindTexture(gl.TEXTURE_2D, t); };
  for (const e of S) for (const l of e.o.lots) if (l.tex) l.t = texture(l.tex);
  const objets = (p, genre) => { for (const e of S) { let pose = false; for (const l of e.o.lots) { if ((genre === 0 && (l.eau || l.verre)) || (genre === 1 && !l.verre) || (genre === 2 && !l.eau)) continue; if (!pose) { gl.uniformMatrix4fv(p.u.uM, false, e.m); pose = true; }
    p.u.uMap && met(3, l.t || null); p.u.uTexOn && gl.uniform1f(p.u.uTexOn, +!!l.t); p.u.uCut && gl.uniform1f(p.u.uCut, +(l.cut && !!l.t)); p.u.uVeg && gl.uniform1f(p.u.uVeg, +l.veg); p.u.uGlass && gl.uniform1f(p.u.uGlass, +(genre === 1)); if (l.cut && !l.t) continue; tri(l.m); } } };
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); met(0, null); met(2, null); met(6, null); met(1, leafT); met(4, trou.t); met(5, pied.t);
  /* ombres : elles ne dépendent pas de l'œil, on ne les refait que si le soleil ou la scène bouge */
  const cleO = [this.sigV, So.d.map(x => x.toFixed(4)), decCle, dernR, S.reduce((n, e) => n+e.o.lots.filter(l => l.t).length, 0)].join('|');
  if (cleO !== ombreCle || ++ombreAge > (ombreFixe ? 45 : 1)) { ombreCle = cleO; ombreAge = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, shF); gl.viewport(0, 0, SH, SH); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); U(P.objD, LVP, false); objets(P.objD, 0); U(P.decD, LVP, false); tri(troncs); U(P.leafD, LVP, false, LV.x, LV.y); ins(feu); if (BV) { U(P.trvD, LVP, false); dessinePlantes(null, 1, 0); met(1, atT); U(P.vegD, LVP, false, LV.x, LV.y); dessinePlantes(P.vegD, 0, 1); met(1, leafT); } gl.disable(gl.POLYGON_OFFSET_FILL); } met(0, shT);
  const A2C = on => on && T.n > 1 ? gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE) : gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  const monde = mir => { U(P.obj, VP, mir); A2C(!mir); objets(P.obj, 0); A2C(false); if (DEC === 8 && !mir) { U(P.ville, VP, false); gl.uniform4fv(P.ville.u.uClip, clip ? [clip[0]-1, clip[1]-1, clip[2]+1, clip[3]+1] : [1e9,1e9,1e9,1e9]); gl.uniform1f(P.ville.u.uPort, window.BPO_ville.portee); V3.dessine(P.ville); } U(P.dec, VP, mir); if (DEC !== 8) tri(sol); tri(troncs); tri(bati); if (DEC === 4 && !mir) { U(P.mer, VP, false); tri(mer); } U(P.leaf, VP, mir); A2C(!mir); ins(feu); A2C(false); if (BV) { U(P.trv, VP, mir); dessinePlantes(null, 1, 0); met(1, atT); U(P.veg, VP, mir); A2C(!mir); dessinePlantes(P.veg, 0, mir ? 2 : 0); A2C(false); met(1, leafT); } if (!mir && DEC !== 3 && DEC !== 8) { U(P.blade, VP, false); ins(brins); } U(P.sky, VP, false); if (mir) gl.uniform1f(P.sky.u.uMirror, 1); gl.bindVertexArray(vide); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  if (eauOn) { gl.bindFramebuffer(gl.FRAMEBUFFER, T.rf.f); gl.viewport(0, 0, T.rf.w, T.rf.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); monde(true); }
  const resout = () => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.sc.f); gl.blitFramebuffer(0, 0, T.w, T.h, 0, 0, T.w, T.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); };
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms.f); gl.viewport(0, 0, T.w, T.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); monde(false);
  if (eauOn) { resout(); gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms.f); met(2, T.rf.t); met(6, T.sc.t); U(P.eau, VP, false); objets(P.eau, 2); met(6, null); }
  U(P.obj, VP, false); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); objets(P.obj, 1); gl.depthMask(true); gl.disable(gl.BLEND); resout();
  gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(vide); // halo, rayons, étalonnage
  const pass = (p, src, dst, o = {}) => { gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null); gl.viewport(0, 0, dst ? dst.w : T.w, dst ? dst.h : T.h); [src.t, o.b, o.d].forEach((x, i) => { met(i, x || null); const l = p.u['abd'[i]]; l && gl.uniform1i(l, i); });
    p.u.px && gl.uniform2f(p.u.px, 1/src.w, 1/src.h); p.u.ex && gl.uniform1f(p.u.ex, C.ex); p.u.k && gl.uniform1f(p.u.k, o.k ?? 1); p.u.sp && gl.uniform2fv(p.u.sp, o.sp || [0,0]); p.u.tm && gl.uniform1f(p.u.tm, calme ? 0 : t % 10); gl.drawArrays(gl.TRIANGLES, 0, 3); }, B = T.bl;
  pass(P.bright, T.sc, B[0]); for (let i = 1; i < B.length; i++) pass(P.down, B[i-1], B[i]);
  const q = v3.add(eye, So.d, 1000), W = VP[3]*q[0]+VP[7]*q[1]+VP[11]*q[2]+VP[15], sx = (VP[0]*q[0]+VP[4]*q[1]+VP[8]*q[2]+VP[12])/W*.5+.5, sy = (VP[1]*q[0]+VP[5]*q[1]+VP[9]*q[2]+VP[13])/W*.5+.5, off = Math.max(Math.abs(sx-.5), Math.abs(sy-.5));
  pass(P.rays, B[Math.min(1, B.length-1)], T.ra, { sp: [sx, sy], k: W > 0 ? Math.max(0, 1-Math.max(0, off-.4)*1.7) : 0 });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = B.length-1; i > 0; i--) pass(P.up, B[i], B[i-1], { k: .8 }); gl.disable(gl.BLEND); pass(P.fin, T.sc, null, { b: B[0].t, d: T.ra.t }); };
this.perdu = () => gl.isContextLost();
/* ---- pour le rendu photo (bpo-render-hook.js) : ce que montre la vue, en données. Les plantes effacées devant l'œil le restent. ---- */
this.ciel = el => ciel(el);
this.rendu = () => { this.lit(); hVu = heure(); this.image(performance.now()/1000, .01, true); const So = this.soleil(heure()), K = WGL.cam, tg = [K.tx||0, K.ty||0, K.tz||0];
  seed = 7; const pl = plantes(low, CEN, R, false), d = BV ? peuple(DEC, R) : { B: new Mesh() }, t = new Mesh(); terrain(t); const mv = [];
  if (DEC === 4) { const N = 72, r = [0]; for (let q = 6; q < 3300; q *= 1.22) r.push(q); const A = Math.atan2(MER[1], MER[0]), pt = (i, j) => { const a = A+(j/N-.5)*Math.PI*1.25; return [CEN[0]+Math.cos(a)*(r[i]+(i ? FLAT-14 : 0)), -1.05, CEN[1]+Math.sin(a)*(r[i]+(i ? FLAT-14 : 0))]; }; for (let i = 0; i+1 < r.length; i++) for (let j = 0; j < N; j++) for (const [a, b] of [[i,j],[i+1,j],[i+1,j+1],[i,j],[i+1,j+1],[i,j+1]]) mv.push(...pt(a, b)); }
  return { dir: So.d, el: So.el, ciel: ciel(So.el), dec: DEC, cen: CEN.slice(), flat: FLAT, R, tv, te, eau: calme && !st.anime ? .2 : st.eau/100, mailles: [t.d, pl.trunks.d, d.B.d], mer: mv, feu: DEC === 0 || DEC === 1 || DEC === 7 ? pl.leaves : [],
    plantes: [...protos.values()].filter(p => p.l.length).map(p => ({ cartes: p.m.cartes, tronc: p.m.tronc, entier: p.m.entier, l: p.l.filter(a => !(a[7] && a[7][5] != null && a[7][5] <= .5)).map(a => a.slice(0, 7)) })),
    pied: pied, trou: this.trous ? trou : null, oeil: [tg[0]+K.r*Math.sin(K.ph)*Math.sin(K.th), tg[1]+K.r*Math.cos(K.ph), tg[2]+K.r*Math.sin(K.ph)*Math.cos(K.th)], cible: tg, relief, cote }; };
}

/* ---- branchement dans l'application ---- */
let cv = null, mot = null, mort = false, bar = null, appui = false, vu = false, sale = true, av = 0, tLit = 0, tMvt = 0, camS = '', cumul = 0, nb = 0, une = 0;
const $ = i => document.getElementById(i);
function possible() { try { return !mort && (MODE === 'scene' || (MODE === 'vegetation' && window.BPO_vegetation)) && WGL.gActive && WGL.ready && !WGL.txActive && !ORTHO && !(typeof RENDER !== 'undefined' && (RENDER === 'wire' || RENDER === 'hidden')) && !(typeof SITE !== 'undefined' && SITE.on && SITE.show !== 0); } catch (e) { return false; } }
function panneau() {
  bar = document.createElement('div'); bar.id = 'bpo-amb'; bar.style.cssText = 'position:absolute;left:9px;top:62px;z-index:7;width:248px;max-width:calc(100% - 18px);background:rgba(26,29,35,.88);border:1px solid #343a45;border-radius:10px;padding:8px 10px;color:#e8e9ec;font:12px system-ui;user-select:none;';
  const bt = 'height:30px;padding:0 9px;border-radius:6px;border:1px solid #3a4150;background:#242a33;color:#e8e9ec;font:600 11px system-ui;cursor:pointer;';
  bar.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><button type="button" id="amb-h" aria-expanded="true" style="border:0;background:none;color:inherit;padding:0;height:30px;font:700 17px system-ui;font-variant-numeric:tabular-nums;cursor:pointer"></button><button type="button" id="amb-on" style="' + bt + '"></button></div><div id="amb-r"><input id="amb-s" type="range" min="6" max="22" step="0.05" style="width:100%;height:28px;margin:2px 0;accent-color:#ff8a3d"><div id="amb-p" style="display:flex;flex-wrap:wrap;gap:6px">' +
    '<select id="amb-d" style="width:100%;height:38px;font:600 16px system-ui;border-radius:8px;border:1px solid #3a4150;background:#242a33;color:#e8e9ec;padding:0 8px"></select>' + '<div id="amb-vl" style="display:none;width:100%"></div><button type="button" id="amb-v" style="' + bt + '"></button><button type="button" id="amb-i" style="' + bt + '"></button>' + ['vent', 'eau'].map(k => '<label style="display:grid;grid-template-columns:38px 1fr 30px;align-items:center;gap:8px;width:100%;font-weight:600"><span></span><input type="range" min="0" max="100" step="1" data-k="' + k + '" style="width:100%;height:30px;margin:0;accent-color:#ff8a3d"><output style="text-align:right;font-variant-numeric:tabular-nums;opacity:.8"></output></label>').join('') + '</div></div>';
  $('vp').appendChild(bar); for (const n of ['pointerdown', 'pointermove', 'wheel', 'click', 'dblclick', 'touchstart']) bar.addEventListener(n, e => e.stopPropagation());
  const q = s => bar.querySelector(s); q('#amb-s').oninput = e => { enScene() ? st.h = +e.target.value : st.hs = +e.target.value; garde(); texte(); }; q('#amb-on').onclick = () => { st.on = st.on ? 0 : 1; garde(); texte(); }; q('#amb-d').onchange = e => { enScene() ? st.decor = e.target.value : st.ds = e.target.value; garde(); if (e.target.value === 'ville') recule(); texte(); };
  const tl = () => document.documentElement.classList.contains('tel'); // téléphone : une simple pastille, qui se déplie
  const pli = v => { const t = tl(); q('#amb-on').style.display = t && !v ? 'none' : ''; q('#amb-r').hidden = t && !v; bar.style.top = t ? '8px' : '62px'; bar.style.zIndex = t && v ? 45 : 7; bar.style.background = t && v ? 'rgb(26,29,35)' : 'rgba(26,29,35,.88)'; bar.style.borderRadius = t && !v ? '22px' : '10px'; bar.style.padding = t && !v ? '6px 14px' : '8px 10px'; q('#amb-p').style.display = v ? 'flex' : 'none'; q('#amb-h').setAttribute('aria-expanded', v); bar.style.width = v ? '248px' : t ? 'auto' : '190px'; }; pli(!tl() && $('vp').clientWidth > 500); q('#amb-h').onclick = () => { if (st.on || tl()) { pli(q('#amb-p').style.display === 'none'); texte(); } };
  bar.querySelectorAll('[data-k]').forEach(i => i.oninput = () => { st[i.dataset.k] = +i.value; st.anime = 1; garde(); texte(); });
  q('#amb-v').onclick = () => { WGL.cam.ph = 1.46; WGL.cam.ty = Math.max(1.2, Math.min(WGL.cam.ty, 3)); WGL.render(); };
  q('#amb-i').onclick = () => { mot.image(performance.now()/1000, .01, true); const a = document.createElement('a'); a.download = 'BPO-scene.png'; a.href = cv.toDataURL('image/png'); a.click(); };
  if (BVI) { volVille(q('#amb-vl'), bt); BVI.surEtat(() => texte()); }
  texte(); }
/* ---- décor « Ville photo » : adresse, clé, hauteur, sources affichées ---- */
const BVI = window.BPO_ville; let cred = null, credT = '';
const MSG = { cle: 'Colle ta clé Cesium ion. Elle reste dans ce navigateur.', ouverture: 'Connexion à la ville…', charge: 'La ville se charge…', refus: 'Clé refusée : vérifie-la.', actif: 'Ajoute « Google Photorealistic 3D Tiles » à ton compte Cesium ion.', quota: 'Limite de ton compte atteinte pour le moment.', google: 'Google refuse l’accès avec ce compte.', reseau: 'Ville inaccessible : vérifie la connexion.' };
function volVille(v, bt) { const ch = 'width:100%;box-sizing:border-box;height:38px;font:16px system-ui;border-radius:8px;border:1px solid #3a4150;background:#1a1d23;color:#e8e9ec;padding:0 9px;';
  v.innerHTML = `<form id="vl-a" style="display:flex;gap:6px;margin:0 0 6px"><input id="vl-ad" type="search" enterkeyhint="search" style="${ch}"><button type="submit" style="${bt}height:38px"></button></form><p id="vl-m" role="status" style="margin:0 0 6px;font-weight:600;line-height:1.35;color:#ffb27a"></p><form id="vl-k" style="display:grid;gap:6px;margin:0 0 6px"><input id="vl-kc" type="password" autocomplete="off" style="${ch}"><div style="display:flex;gap:10px;align-items:center"><button type="submit" style="${bt}height:36px"></button><a href="https://ion.cesium.com/tokens" target="_blank" rel="noopener" style="color:#ffb27a;font-weight:600"></a></div></form>${[['dy',30,.5],['dx',60,1],['dz',60,1]].map(([k, l, s]) => `<label style="display:grid;grid-template-columns:62px 1fr 44px;align-items:center;gap:8px;font-weight:600"><span></span><input data-c="${k}" type="range" min="-${l}" max="${l}" step="${s}" style="width:100%;height:30px;margin:0;accent-color:#ff8a3d"><output style="text-align:right;font-variant-numeric:tabular-nums;opacity:.8"></output></label>`).join('')}<label style="display:flex;gap:8px;align-items:center;min-height:34px;font-weight:600"><input id="vl-d" type="checkbox" style="width:18px;height:18px;accent-color:#ff8a3d"><span></span></label><button type="button" id="vl-c" style="${bt}"></button>`;
  const q = s => v.querySelector(s); let ed = false;
  q('#vl-a').onsubmit = e => { e.preventDefault(); const a = q('#vl-ad').value.trim(); if (!a) return; const m = q('#vl-m'); m.textContent = tr('Recherche…'); m.style.display = ''; geocodeAddr(a, r => { if (!r) { m.textContent = tr('Adresse introuvable'); return; } q('#vl-ad').blur(); BVI.lieu(r.lat, r.lon, a); recule(); }); };
  q('#vl-k').onsubmit = e => { e.preventDefault(); const k = q('#vl-kc').value; if (!k.trim()) return; q('#vl-kc').value = ''; ed = false; q('#vl-kc').blur(); BVI.poseCle(k); texte(); };
  v.querySelectorAll('[data-c]').forEach(i => i.oninput = () => { BVI.st[i.dataset.c] = +i.value; BVI.garde(); v.maj(); }); q('#vl-d').onchange = e => { BVI.st.degage = +e.target.checked; BVI.garde(); }; q('#vl-c').onclick = () => { ed = !ed; v.maj(); };
  v.maj = () => { const on = leDecor() === 'ville', s = BVI.etat(); v.style.display = on ? '' : 'none'; if (!on) return; if (document.activeElement !== q('#vl-ad')) q('#vl-ad').value = BVI.st.nom; q('#vl-ad').placeholder = tr('Adresse'); q('#vl-ad').setAttribute('aria-label', tr('Adresse')); q('#vl-a button').textContent = tr('Aller'); const saisie = ed || !BVI.cle() || s === 'cle' || s === 'refus'; q('#vl-k').style.display = saisie ? 'grid' : 'none'; q('#vl-c').style.display = saisie && !ed ? 'none' : ''; q('#vl-c').textContent = tr('Changer de clé'); q('#vl-kc').placeholder = tr('Clé Cesium ion'); q('#vl-kc').setAttribute('aria-label', tr('Clé Cesium ion')); q('#vl-k button').textContent = tr('Enregistrer'); q('#vl-k a').textContent = tr('Créer une clé gratuite'); const m = tr(MSG[s] || ''); q('#vl-m').textContent = m; q('#vl-m').style.display = m ? '' : 'none'; v.querySelectorAll('[data-c]').forEach(i => { const k = BVI.st[i.dataset.c] || 0; i.value = k; i.previousSibling.textContent = tr({ dy: 'Hauteur', dx: 'Ville X', dz: 'Ville Z' }[i.dataset.c]); i.nextSibling.textContent = (k > 0 ? '+' : '')+k+' m'; }); q('#vl-d').checked = !!BVI.st.degage; q('#vl-d').nextSibling.textContent = tr('Dégager sous le projet'); }; }
function recule() { try { const K = WGL.cam; K.r = Math.max(K.r, 420); K.ph = 1.02; K.tx = K.tz = 0; K.ty = 40; WGL.render(); drawGizov(); } catch (e) {} }
/* mentions obligatoires : marque Google, Cesium ion et fournisseurs des tuiles visibles */
function mentions(on) { if (!BVI) return; if (!cred) { if (!on) return; cred = document.createElement('div'); cred.id = 'amb-src'; cred.style.cssText = 'position:absolute;left:8px;right:8px;bottom:26px;z-index:6;pointer-events:none;color:#fff;font:10px/1.35 system-ui;text-shadow:0 0 3px #000,0 0 3px #000;text-align:center'; $('vp').appendChild(cred); }
  cred.style.display = on ? '' : 'none'; if (!on) return; cred.style.bottom = document.documentElement.classList.contains('tel') ? '78px' : '58px'; const S0 = BVI.sources(), at = BVI.attributions(), c = S0.join('; ')+at.join(); if (c === credT) return; credT = c; cred.textContent = ''; const l = document.createElement('div'); l.style.cssText = 'display:flex;gap:8px;justify-content:center;align-items:center'; let gm = false;
  for (const h of at) { const d = new DOMParser().parseFromString(h, 'text/html'); for (const i of d.querySelectorAll('img')) { if (!/^(https:|data:image\/)/.test(i.getAttribute('src') || '')) continue; const n = new Image(); n.src = i.getAttribute('src'); n.alt = i.alt || i.title || ''; n.style.cssText = 'height:18px;width:auto'; if (/google/i.test(n.src+n.alt+i.title)) gm = true; l.appendChild(n); } const x = d.body.textContent.trim(); if (x) { if (/google/i.test(x)) gm = true; l.append(x); } }
  if (!gm) { const g = document.createElement('b'); g.textContent = 'Google Maps'; g.style.cssText = 'font:600 13px system-ui'; l.prepend(g); } cred.appendChild(l); if (S0.length) { const t = document.createElement('div'); t.textContent = S0.join('; '); cred.appendChild(t); } }
function texte() { if (!bar) return; const q = s => bar.querySelector(s), m = Math.round(heure()*60); let s = false; try { s = !!SUN.on; } catch (e) {}
  q('#amb-h').textContent = !st.on ? (document.documentElement.classList.contains('tel') ? '☀ ▾' : tr('Environnement')) : (s ? tr('Soleil BPO') : (m/60|0) + ' h ' + String(m%60).padStart(2, '0')) + ' ▾'; q('#amb-on').textContent = st.on ? tr('Classique') : tr('Décor naturel'); q('#amb-r').style.display = st.on && !q('#amb-r').hidden ? '' : 'none'; q('#amb-s').value = heure(); q('#amb-s').disabled = s; q('#amb-s').title = s ? tr('Heure et date du panneau Soleil') : ''; q('#amb-s').setAttribute('aria-label', tr('Heure'));
  { const d = q('#amb-d'); d.innerHTML = DECORS.map(x => `<option value="${x[0]}">${tr(x[1])}</option>`).join(''); d.value = leDecor(); d.setAttribute('aria-label', tr('Décor')); } bar.querySelectorAll('[data-k]').forEach(i => { i.value = st[i.dataset.k]; i.previousSibling.textContent = tr(i.dataset.k === 'vent' ? 'Vent' : 'Eau'); i.nextSibling.textContent = st[i.dataset.k]; }); { const vl = q('#amb-vl'), on = leDecor() === 'ville'; if (vl.maj) vl.maj(); q('#amb-i').style.display = on ? 'none' : ''; bar.style.maxHeight = 'calc(100% - 16px)'; bar.style.overflowY = 'auto'; } q('#amb-v').textContent = tr('Vue basse'); q('#amb-i').textContent = tr('Image'); }
/* affichage coupé (mémoire) ou erreur : on refait un moteur neuf, un peu plus léger ; au quatrième échec en deux minutes, environnement classique */
let pertes = 0, dPerte = 0, reprise = 0, branche = false;
function panne() { if (!cv) return; const m = performance.now(); if (m-dPerte > 120000) pertes = 0; dPerte = m; pertes++; const v = cv; cv = null; mot = null; vu = false; v.remove(); if (WGL.cachee) WGL.cachee(false); if (pertes > 3) { mort = true; try { WGL.render(); } catch (e) {} } else reprise = m+700*pertes; }
function prepare() { if (reprise > performance.now() || (WGL.gl && WGL.gl.isContextLost())) return false;  const g = $('glcv'); if (!g) return false; cv = document.createElement('canvas'); cv.id = 'ambcv'; cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'display:none;position:absolute;inset:0;width:100%;height:100%;pointer-events:none;'; g.after(cv);
  try { mot = new Moteur(cv); } catch (e) { console.warn('[ambiance] environnement classique conservé :', e && e.message); console.warn('[ambiance] essai', pertes+1); const v = cv; if (!pertes || pertes > 2) { mort = true; cv = null; v.remove(); } else panne(); return false; }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); panne(); }); if (pertes) mot.ech = Math.max(.5, Math.pow(.84, pertes)); if (branche) return true; branche = true;
  /* toute reconstruction BPO relit la scène ; pendant une orbite, le viewer caché ne redessine pas */
  const b0 = window.build; if (typeof b0 === 'function') window.build = function () { const r = b0.apply(this, arguments); sale = true; return r; };
  const s0 = window.staffRefresh; if (typeof s0 === 'function') window.staffRefresh = function () { if (mot) mot.perime = true; return s0.apply(this, arguments); };
  const r0 = WGL.renderSceneTex; WGL.renderSceneTex = function () { if (vu && appui) return; return r0.apply(this, arguments); };
  addEventListener('pointerdown', e => { appui = !!(e.target && e.target.closest && e.target.closest('#vp')); }, true); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { if (appui) { appui = false; sale = true; if (vu) setTimeout(() => { try { WGL.render(); } catch (e) {} }, 0); } }, true); return true; }
function boucle(ms) {
  requestAnimationFrame(boucle); if (document.hidden || window.BPO_RENDU_OUVERT) { av = 0; if (window.BPO_RENDU_OUVERT && mot) mot.repos(); return; } const p = possible(); if (p && !cv && !prepare()) return;
  if (p && !bar) panneau(); if (bar) bar.style.display = p ? '' : 'none'; const on = p && !!st.on; if (BVI) mentions(on && leDecor() === 'ville');
  if (on !== vu) { vu = on; if (cv) cv.style.display = on ? 'block' : 'none'; if (WGL.cachee) WGL.cachee(on); sale = true; av = 0; if (!on && p) WGL.render(); } if (!on) return;
  const K = WGL.cam, s = K.th+','+K.ph+','+K.r+','+K.tx+','+K.ty+','+K.tz; if (s !== camS || appui) { camS = s; tMvt = ms; } if (ms-tMvt > 1500 && (une ^= 1)) return; // au repos : une image sur deux
  try { if (sale || ms-tLit > 900) { sale = false; tLit = ms; mot.lit(); if (!appui) texte(); } mot.image(ms/1000, av ? Math.min((ms-av)/1000, .1) : 1, !appui); } catch (e) { console.warn('[ambiance]', e); panne(); return; }
  if (av && ms-tMvt < 1500 && ms-av < 400) { cumul += ms-av; if (++nb === 40) { if (cumul/40 > 27 && mot.ech > .5) mot.ech *= .84; cumul = nb = 0; } } av = ms; }
window.BPO_ambiance = { tr, rendu: () => vu && mot && !mort && leDecor() !== 'ville' ? mot.rendu() : null, ciel: el => mot.ciel(el), etat: st, active: v => { st.on = v ? 1 : 0; garde(); texte(); }, heure: h => { st.h = h; garde(); texte(); } };
requestAnimationFrame(boucle);
})();
