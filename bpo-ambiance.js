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
const CLE_LS = 'bpo_ambiance', st = { on: 1, h: 20.2, decor: 'jardin', hs: 10.4, ds: 'plaine', hc: 18, dc: 'studio', hx: 20.9, dx: 'plaine', hy: 18.7, dy: 'plaine', hn: 23.5, dn: 'plaine', vent: 45, eau: 45, pluie: 0, mouille: 0, et: 'naturel', ex: 0, con: 0, sat: 0, tmp: 0 }; // hs, ds : heure et décor d'une plante vue seule ; hc, dc : d'une cheminée ; hx, dx : d'un feu de camp ; hy, dy : du camping et des barbecues ; hn, dn : d'un feu d'artifice
try { Object.assign(st, JSON.parse(localStorage.getItem(CLE_LS)) || {}); } catch (e) {}
/* qualité : 0 Rapide, 1 Belle, 2 Maximale. Sans choix de l'utilisateur : Rapide au téléphone, Belle ailleurs, et Rapide dès que l'appareil peine */
let lent = false; const niveau = () => [0, 1, 2].includes(st.q) ? st.q : low || lent ? 0 : 1;
/* ARRIVÉE (30/12/2026, bpo-arrivee.js) : le bord de mer n'est que prêté à la scène vide du départ ; « habituel » garde le décor de l'utilisateur, seul enregistré, et il revient à l'ouverture d'une scène */
let habituel = null;
const garde = () => { try { localStorage.setItem(CLE_LS, JSON.stringify(habituel === null ? st : Object.assign({}, st, { decor: habituel }))); } catch (e) {} };
/* étalonnages : clé, nom, température, saturation, contraste, teinte des ombres, teinte des hautes lumières */
const ETAL = [['naturel', 'Naturel', 0, 1, 1], ['chaud', 'Chaud', .55, 1.06, 1.03], ['froid', 'Froid', -.55, .96, 1.03], ['cinema', 'Cinéma', .05, .92, 1.09, [-.004, .022, .042], [.035, .012, -.030]], ['doux', 'Doux', .12, .86, .86, [.030, .026, .034], [.012, .008, 0]], ['nb', 'Noir et blanc', 0, 0, 1.14], ['argc', 'Argentique couleur', 0, 1, 1], ['argd', 'Argentique diapositive', 0, 1, 1], ['argn', 'Argentique noir et blanc', 0, 1, 1]];
const PELL = { argc: 1, argd: 2, argn: 3 };
const EN = { 'Qualité': 'Quality', 'Rapide': 'Fast', 'Belle': 'Fine', 'Maximale': 'Maximum', 'Environnement': 'Environment', 'Heure': 'Time', 'Jardin': 'Garden', 'Plaine': 'Open field', 'Résidentiel': 'Residential', 'Urbain': 'Urban', 'Bord de mer': 'Seaside', 'Montagne': 'Mountains', 'Forêt': 'Forest', 'Vignes': 'Vineyard', 'Ville photo': 'Photo city', 'Adresse': 'Address', 'Aller': 'Go', 'Recherche…': 'Searching…', 'Adresse introuvable': 'Address not found', 'Clé Cesium ion': 'Cesium ion key', 'Enregistrer': 'Save', 'Changer de clé': 'Change key', 'Créer une clé gratuite': 'Create a free key', 'Hauteur': 'Height', 'Ville X': 'City X', 'Ville Z': 'City Z', 'Dégager sous le projet': 'Clear under the project', 'Colle ta clé Cesium ion. Elle reste dans ce navigateur.': 'Paste your Cesium ion key. It stays in this browser.', 'Connexion à la ville…': 'Connecting…', 'La ville se charge…': 'Loading the city…', 'Clé refusée : vérifie-la.': 'Key rejected: please check it.', 'Ajoute « Google Photorealistic 3D Tiles » à ton compte Cesium ion.': 'Add “Google Photorealistic 3D Tiles” to your Cesium ion account.', 'Limite de ton compte atteinte pour le moment.': 'Your account limit is reached for now.', 'Google refuse l’accès avec ce compte.': 'Google denies access with this account.', 'Ville inaccessible : vérifie la connexion.': 'City unreachable: check your connection.', 'Décor': 'Setting', 'Décor naturel': 'New setting', 'Classique': 'Classic', 'Vue basse': 'Low view', 'Image': 'Image', 'Vent': 'Wind', 'Eau': 'Water', 'Soleil BPO': 'BPO sun', 'Soleil couché': 'Sun has set', 'Heure et date du panneau Soleil': 'Time and date from the Sun panel' };
/* libellés du panneau, une ligne par langue, dans l'ordre de NOMS */
const NOMS = "Qualité|Rapide|Belle|Maximale|Pluie|Mouillé|Étalonnage|Naturel|Chaud|Froid|Cinéma|Doux|Noir et blanc|Lumière|Contraste|Couleur|Température|Argentique couleur|Argentique diapositive|Argentique noir et blanc".split('|'), NOMST = {"en":"Quality|Fast|Fine|Maximum|Rain|Wet|Colour grading|Natural|Warm|Cool|Cinema|Soft|Black and white|Light|Contrast|Colour|Temperature|Colour film|Slide film|Black and white film","de":"Qualität|Schnell|Schön|Maximal|Regen|Nass|Farbkorrektur|Natürlich|Warm|Kühl|Kino|Weich|Schwarzweiß|Helligkeit|Kontrast|Farbe|Temperatur|Farbfilm|Diafilm|Schwarzweißfilm","es":"Calidad|Rápida|Alta|Máxima|Lluvia|Mojado|Etalonaje|Natural|Cálido|Frío|Cine|Suave|Blanco y negro|Luz|Contraste|Color|Temperatura|Película en color|Diapositiva|Película en blanco y negro","it":"Qualità|Rapida|Alta|Massima|Pioggia|Bagnato|Color grading|Naturale|Caldo|Freddo|Cinema|Morbido|Bianco e nero|Luce|Contrasto|Colore|Temperatura|Pellicola a colori|Diapositiva|Pellicola in bianco e nero","pt":"Qualidade|Rápida|Alta|Máxima|Chuva|Molhado|Correção de cor|Natural|Quente|Frio|Cinema|Suave|Preto e branco|Luz|Contraste|Cor|Temperatura|Filme a cores|Filme diapositivo|Filme preto e branco","hu":"Minőség|Gyors|Szép|Maximális|Eső|Nedves|Színkorrekció|Természetes|Meleg|Hideg|Mozi|Lágy|Fekete-fehér|Fény|Kontraszt|Szín|Hőmérséklet|Színes film|Diafilm|Fekete-fehér film","da":"Kvalitet|Hurtig|Flot|Maksimal|Regn|Våd|Farvejustering|Naturlig|Varm|Kold|Biograf|Blød|Sort-hvid|Lys|Kontrast|Farve|Temperatur|Farvefilm|Diasfilm|Sort-hvid film","no":"Kvalitet|Rask|Fin|Maksimal|Regn|Våt|Fargejustering|Naturlig|Varm|Kald|Kino|Myk|Svart-hvitt|Lys|Kontrast|Farge|Temperatur|Fargefilm|Lysbildefilm|Svart-hvitt-film","sv":"Kvalitet|Snabb|Fin|Maximal|Regn|Blött|Färgjustering|Naturlig|Varm|Kall|Bio|Mjuk|Svartvitt|Ljus|Kontrast|Färg|Temperatur|Färgfilm|Diafilm|Svartvit film","fi":"Laatu|Nopea|Hieno|Paras|Sade|Märkä|Värimäärittely|Luonnollinen|Lämmin|Kylmä|Elokuva|Pehmeä|Mustavalkoinen|Valo|Kontrasti|Väri|Lämpötila|Värifilmi|Diafilmi|Mustavalkofilmi","pl":"Jakość|Szybka|Ładna|Maksymalna|Deszcz|Mokro|Korekcja barw|Naturalny|Ciepły|Zimny|Kino|Miękki|Czarno-biały|Światło|Kontrast|Kolor|Temperatura|Film kolorowy|Film slajdowy|Film czarno-biały","ro":"Calitate|Rapidă|Bună|Maximă|Ploaie|Ud|Corecție de culoare|Natural|Cald|Rece|Cinema|Moale|Alb-negru|Lumină|Contrast|Culoare|Temperatură|Film color|Film diapozitiv|Film alb-negru","ru":"Качество|Быстро|Красиво|Максимум|Дождь|Мокро|Цветокоррекция|Естественно|Тёплый|Холодный|Кино|Мягкий|Чёрно-белый|Свет|Контраст|Цвет|Температура|Цветная плёнка|Слайдовая плёнка|Чёрно-белая плёнка","uk":"Якість|Швидко|Гарно|Максимум|Дощ|Мокро|Корекція кольору|Природно|Теплий|Холодний|Кіно|М’який|Чорно-білий|Світло|Контраст|Колір|Температура|Кольорова плівка|Слайдова плівка|Чорно-біла плівка","ar":"الجودة|سريعة|جيدة|قصوى|مطر|مبلل|تصحيح الألوان|طبيعي|دافئ|بارد|سينما|ناعم|أبيض وأسود|الإضاءة|التباين|اللون|الحرارة|فيلم ملون|فيلم شرائح|فيلم أبيض وأسود","hi":"गुणवत्ता|तेज़|सुंदर|अधिकतम|बारिश|गीला|रंग सुधार|प्राकृतिक|गर्म|ठंडा|सिनेमा|कोमल|श्वेत-श्याम|प्रकाश|कंट्रास्ट|रंग|तापमान|रंगीन फ़िल्म|स्लाइड फ़िल्म|श्वेत-श्याम फ़िल्म","ja":"品質|高速|きれい|最高|雨|濡れ|カラー調整|ナチュラル|暖色|寒色|シネマ|ソフト|白黒|明るさ|コントラスト|彩度|色温度|カラーフィルム|リバーサルフィルム|白黒フィルム","zh":"质量|快速|精美|最高|雨|潮湿|调色|自然|暖色|冷色|电影|柔和|黑白|亮度|对比度|色彩|色温|彩色胶片|反转片|黑白胶片"};
const tr = s => { try { if (typeof LANG === 'undefined' || LANG === 'fr') return s; return (NOMST[LANG] && NOMST[LANG].split('|')[NOMS.indexOf(s)]) || (typeof I18N !== 'undefined' && I18N[LANG] && I18N[LANG][s]) || EN[s] || s; } catch (e) { return s; } };
const low = matchMedia('(pointer:coarse)').matches, calme = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---- shaders ---- */
const LIB = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
uniform mat4 uVP, uSh; uniform vec3 uEye, uSun, uSunC, uZen, uHor, uGlow; uniform float uLamp, uMirror, uTv, uTe, uVent, uEau, uDec, uFv;
// déplacement d'un point de plante à la hauteur H : flexion par rafales qui traversent le jardin, puis balancement
vec2 souffle(vec2 q,float H){float ra=.5+.32*sin(uTv*.55-q.x*.11-q.y*.07)+.18*sin(uTv*1.27-q.x*.23+q.y*.05),f=H*H/(H+5.);
  return uVent*f*(vec2(.92,.38)*ra*.075+vec2(.7,-.5)*sin(uTv*1.45+q.x*.31+q.y*.27)*.028*(.4+ra));}
uniform mat4 uM; uniform float uWy, uFlat, uNear, uShR, uCone, uBat; uniform vec2 uCen; uniform vec3 uFwd;
#if PLUIE
uniform float uPl,uMo; // pluie en cours, surfaces mouillées
#endif
uniform vec4 uLp[6], uLc[6]; // lampes de la scène : position, couleur ; uLc.a = 1 et plus : un feu (bpo-feu.js), qui éclaire aussi le jour et, dans un âtre, seulement devant lui (a-1 : profondeur derrière lui)
uniform float uFt,uFk; // feu : son horloge, sa force à l'écran
bool devant(vec3 w){vec3 v=w-uEye;float a=dot(v,uFwd);return a>0.&&a<uNear&&length(v-uFwd*a)<uCone*a+1.;}
#ifndef PERSO
float relief(vec2 w){vec2 q=w-uCen;float r=length(q),k=clamp((r-uFlat)/60.,0.,1.);return k*(sin(q.x*.045+1.)*cos(q.y*.038)*1.6-1.4);}
#endif
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
const vec2 MER=vec2(-.80,-.60);
// décor MONTAGNE : carte d'altitudes (hauteur, normale x et z, ciel visible), clairière élargie à la taille de la scène
uniform sampler2D uRel;uniform float uMont;
/*PERSO*/
#ifndef PERSO
vec2 uvM(vec2 w){vec2 q=w-uCen;float r=length(q);return q*(max(0.,r-max(0.,uFlat-30.))/max(r,.001))*(1023./1024./3400.)+.5;}
// ombre portée d'un versant sur l'autre ; la clairière, elle, garde la lumière de l'heure choisie
float ombreM(vec3 w,float j){float d=length(w.xz-uCen)-uFlat;if(uMont<.5||d<70.||uSun.y<-.02)return 1.;float t=9.+7.*j,s=1.;
  for(int i=0;i<26;i++){vec3 p=w+uSun*t;if(p.y>530.)break;float h=textureLod(uRel,uvM(p.xz),clamp(log2(t*.012),0.,3.)).r;s=min(s,.5+(p.y-h)/(t*.05));if(s<=0.)break;t*=1.2;}
  return mix(1.,smoothstep(0.,1.,s),smoothstep(70.,170.,d));}
#endif
float vn3(vec3 p){float i=floor(p.y),f=p.y-i;f=f*f*(3.-2.*f);return mix(vn(p.xz+i*vec2(17.3,9.7)),vn(p.xz+(i+1.)*vec2(17.3,9.7)),f);}
// densité de la forêt : même formule que foretM en JavaScript
float foretM(vec2 q,float h,float ny){float n=fbm(q*.0125+4.);return smoothstep(.33,.47,n+.10*smoothstep(110.,20.,h))*(1.-smoothstep(96.,150.,h+(n-.5)*150.))*smoothstep(.58,.70,ny);}
/*FORETP*/
// décor BORD DE MER : une crique ; de part et d'autre, deux caps rocheux avancent dans l'eau
float capK(vec2 q){return abs(dot(q,vec2(.6,-.8)))-uFlat;}
float cote(vec2 q){float u=dot(q,vec2(.6,-.8)),c=smoothstep(95.,330.,abs(u)-uFlat);return dot(q,MER)-(uFlat-4.)+(vn(q*.045+3.)-.5)*9.-c*(150.+130.*vn(vec2(u*.006+11.,3.)))-(vn(q*.021+7.)-.5)*52.*c;} // > 0 : sur la plage, puis dans l'eau
float pinede(vec2 q){return smoothstep(.40,.52,fbm(q*.0095+4.));}
float carre(vec2 q){vec2 a=abs(q);return max(a.x,a.y)-(uFlat-14.);}      // distance au bord carré de la scène
// STUDIO (02/01/2027) : cyclo blanc de plateau. Sol, gorge arrondie de 3 m, murs ; cyG rend les coordonnées du quadrillage en mètres, continues du sol au mur. Même calcul dans bpo-raytrace.js.
#define BLANC vec3(2.7,2.7,2.715)
vec2 cyG(vec3 w){vec2 q=w.xz-uCen,a=abs(q),g=sign(q),e=a-(uFlat-6.);bool co=e.x>0.&&e.y>0.;float s=co?6.-length(e):uFlat-max(a.x,a.y);if(s>=3.)return w.xz;
  float v=uFlat-3.+(w.y<3.?3.*atan(3.-s,3.-w.y):4.712+w.y-3.);if(co)return vec2(v,uFlat-6.+6.3662*atan(e.y,e.x))+uCen;return a.x>a.y?vec2(g.x*v+uCen.x,w.z):vec2(w.x,g.y*v+uCen.y);}
float trait1(vec2 g,vec2 fw,float pas,float l){vec2 d=abs(fract(g/pas+.5)-.5)*pas,k=max(vec2(l),fw*.55),t=(1.-smoothstep(k-fw*.5,k+fw*.5,d))*clamp(vec2(l)/k*2.2,0.,1.)*(1.-smoothstep(.12,.45,fw/pas));return max(t.x,t.y);}
vec3 skyBase(vec3 d){
  if(uDec>8.5)return BLANC;
  float y=max(d.y,0.),mu=max(dot(d,uSun),0.);
  float az=dot(normalize(d.xz+1e-5),normalize(uSun.xz+1e-5))*.5+.5;
  vec3 c=mix(uHor*mix(vec3(.62,.84,1.28),vec3(1.),az),uZen,1.-exp(-y*3.9));
  c+=uGlow*(exp(-y*6.)*az*az*az*.62+pow(mu,7.)*.26+pow(mu,48.)*.45);
  return c;}
#if QUAL>1
uniform sampler2D uN0,uN1;uniform float uNk,uNon;uniform vec4 uNd; // uNd : chemin fait par le vent depuis la prise de chaque carte, en hauteurs de couche
vec2 nuaUV(vec3 d,vec2 w){float y=max(d.y,0.);vec2 z=d.xz-w*(y+.035);return z/(sqrt(dot(z,z)+y*y)+y)*.5+.5;} // sans normalize() : écrit avec, le ciel sortait vide (D3D11)
vec4 nuages(vec3 d){return mix(textureLod(uN0,nuaUV(d,uNd.xy),0.),textureLod(uN1,nuaUV(d,uNd.zw),0.),uNk);} // rgb déjà pondéré, a = couverture
#endif
vec3 sky(vec3 d){
  if(uDec>8.5)return BLANC;
  vec3 c=skyBase(d);
  float mu=max(dot(d,uSun),0.);
  bool vol=false;
#if QUAL>1
  vol=uNon>.5;
#endif
#if PLUIE
  mu*=1.-uPl;vol=vol&&uPl<.05;
#endif
  if(d.y>.01&&!vol){vec2 p=d.xz/(d.y+.16);
    float n=fbm(p*vec2(.55,1.5)+vec2(uTv*.011,2.)),m=fbm(p*vec2(2.2,5.)+7.);
    float k=smoothstep(.50,.84,n*.78+m*.26)*smoothstep(.01,.16,d.y);
    vec3 lit=uHor*.55+uSunC*.055*smoothstep(.2,.6,uSun.y)+uGlow*(.30+1.2*pow(mu,4.))*vec3(1.,.86,.72)+uSunC*.02;
    c=mix(c,lit,k*.55);}
  c+=uGlow*pow(mu,700.)*5.;
  c+=uSunC*smoothstep(.99988,.99996,mu)*26.*smoothstep(-.01,.01,d.y);
#if PLUIE
  if(d.y>.005){vec2 p=d.xz/(d.y+.22);float n=fbm(p*vec2(.9,1.2)+vec2(uTv*.03,1.));c*=mix(1.,.62+.62*n,uPl*smoothstep(.005,.2,d.y));}
#endif
#if QUAL>1
  if(vol){vec4 k=nuages(d);c=c*(1.-k.a)+k.rgb;}
#endif
  return c;}
// SOUS L'EAU (31/12/2026) : uSous.x vaut 1 quand l'œil est sous la surface, .y en donne le niveau, .z vaut 1 dans une piscine ;
// uExt : ce que l'eau retient par mètre ; uDif : la couleur qu'elle renvoie
uniform vec4 uSous;uniform vec3 uExt,uDif;
vec3 soleilEau(){vec2 h=uSun.xz*.75;return vec3(h.x,sqrt(max(1.-dot(h,h),.1)),h.y);} // le soleil, redressé par la surface
float creE(float x){return max(1.-abs(2.*x-1.),0.);}
float causE(vec2 p){float x=clamp(creE(vn(p*1.5+uTe*.35)*.5+vn(p*2.3-uTe*.28)*.5),0.,1.);x*=x;return x*x;}
// la lumière qui flotte dans l'eau, dans la direction d : claire vers le haut et vers le soleil, avec des rais qui bougent
vec3 eauVue(vec3 d){vec3 s=soleilEau(),j=uZen*.95+uHor*.35+uSunC*max(uSun.y,0.)*.28;float m=dot(d,s),h=clamp(d.y*.5+.5,0.,1.),so=clamp(uSun.y*3.,0.,1.);
  vec3 a=normalize(vec3(s.y,-s.x,0.)),b=cross(s,a);vec2 u=vec2(dot(d,a),dot(d,b));float l=length(u);u/=max(l,1e-3);
  float r=vn(u*4.+vec2(uTe*.10,-uTe*.07))*vn(u*11.+vec2(-uTe*.13,uTe*.09)+7.);r=smoothstep(.16,.60,r)*smoothstep(.04,.35,l)*smoothstep(-.35,.75,m);
  float p=max(uSous.y-uEye.y,0.);return uDif*j*exp(-p*uExt*.45)*(mix(.42,1.75,h*h*(3.-2.*h))+so*(1.15*pow(max(m,0.),5.)+1.10*r));}
// la surface vue d'en dessous : le ciel entier tient dans un disque au-dessus de soi, autour elle fait miroir
vec3 dessous(vec3 d,vec3 N,vec2 p){float c=max(dot(d,N),0.),k=1.-1.777*(1.-c*c);vec3 r=reflect(d,N);r.y=-abs(r.y)-.02;vec3 t=eauVue(normalize(r))*(1.+1.1*causE(p*.7+r.xz*1.5)*clamp(uSun.y*3.,0.,1.));
  if(k<=0.)return t;float q=sqrt(k);vec3 e=1.333*(d-c*N)+q*N;e.y=max(e.y,.004);return mix(min(sky(normalize(e)),vec3(16.))*.95,t,.02+.98*pow(1.-q,5.));}
// la surface elle-même : pas de rides de lumière dessus, seulement leur reflet dans la partie miroir
vec3 voileEau(vec3 c,vec3 w){vec3 v=w-uEye;float L=length(v);return mix(eauVue(v/max(L,1e-4)),c,exp(-L*uExt));}
vec3 fogEau(vec3 c,vec3 w){vec3 v=w-uEye;float L=length(v),p=uSous.y-w.y;vec3 d=v/max(L,1e-4);
  if(p>0.){vec3 s=soleilEau();c*=exp(-p*uExt*.55);if(uSous.z<.5)c*=1.+clamp(uSun.y*3.,0.,1.)*exp(-p*.16)*(2.6*causE((w.xz+s.xz/s.y*p)*.8)-.18);}else L*=clamp((uSous.y-uEye.y)/max(w.y-uEye.y,1e-3),0.,1.);
  return mix(eauVue(d),c,exp(-L*uExt));}
float herbier(vec2 q,float s){float dep=clamp(pow(max(s+6.,0.),1.15)*.085-1.05,0.,5.9);return smoothstep(.47,.57,fbm(q*.040+20.))*smoothstep(1.6,3.2,dep)*(1.-smoothstep(20.,60.,capK(q)));}
vec3 fog(vec3 c,vec3 w){if(uSous.x>.5)return fogEau(c,w);
  vec3 v=w-uEye;float L=length(v);vec3 d=v/L;
  float mu=max(dot(d,uSun),0.);
#if PLUIE
  float f=1.-exp(-L*((uMont>.5?.00105/max(uMont,1.):.0017)+.0045*uPl)*exp(-max(w.y,0.)*.004)); f=max(
#else
  float f=1.-exp(-L*(uMont>.5?.00105/max(uMont,1.):.0017)*exp(-max(w.y,0.)*.004)); f=max(
#endif
  f,(1.-exp(-L*.011))*pow(mu,6.)*.20);
  return mix(c,skyBase(normalize(vec3(d.x,max(d.y,.015),d.z)))*.92,f);}
`;
const SHADOW = `
uniform sampler2DShadow uShT;
#if QUAL>0
// image précédente (couleur, profondeur) et lumière indirecte, relues en coordonnées monde
uniform sampler2DShadow uShN;uniform sampler2D uDep,uPrev,uGi;uniform mat4 uSn,uVPp;uniform float uSnR,uSnOn,uHist,uPas;uniform vec2 uNf;
float loin(float z){return 2.*uNf.x*uNf.y/(uNf.y+uNf.x-(z*2.-1.)*(uNf.y-uNf.x));}
vec4 indirect(vec3 w){if(uHist<.5||uMirror>.5)return vec4(0,0,0,1);vec4 q=uVPp*vec4(w,1.);vec2 u=q.xy/q.w*.5+.5;if(q.w<=0.||any(lessThan(u,vec2(0)))||any(greaterThan(u,vec2(1))))return vec4(0,0,0,1);
  float e=abs(loin(textureLod(uDep,u,0.).r)-q.w);return mix(textureLod(uGi,u,0.),vec4(0,0,0,1),smoothstep(.02,.06,e/q.w));}
#endif
float ombreLoin(vec3 w,vec3 n){
  vec4 q=uSh*vec4(w+n*max(.05,uShR*.0026),1.);vec3 p=q.xyz*.5+.5;
  if(any(lessThan(p.xy,vec2(.002)))||any(greaterThan(p.xy,vec2(.998)))||p.z>1.)return 1.;
  float a=h21(gl_FragCoord.xy)*6.283,s=0.;
  for(int i=0;i<10;i++){float r=sqrt((float(i)+.5)/10.),t=a+float(i)*2.39996;s+=texture(uShT,vec3(p.xy+vec2(cos(t),sin(t))*r*(.036/uShR),p.z-.0009));}
  vec2 bo=abs(p.xy*2.-1.);return mix(s/10.,1.,smoothstep(.72,.98,max(bo.x,bo.y)));}
float shadow(vec3 w,vec3 n){
#if QUAL>0
  if(uSnOn>.5){vec3 k=(uSn*vec4(w+n*(.008+uSnR*.0016),1.)).xyz*.5+.5;float bd=max(abs(k.x*2.-1.),abs(k.y*2.-1.));
    if(bd<.97&&k.z<1.){float a=h21(gl_FragCoord.xy)*6.283,s=0.;for(int i=0;i<14;i++){float r=sqrt((float(i)+.5)/14.),t=a+float(i)*2.39996;s+=texture(uShN,vec3(k.xy+vec2(cos(t),sin(t))*r*(.013/uSnR),k.z-.00006));}
      s/=14.;return bd<.85?s:mix(s,ombreLoin(w,n),smoothstep(.85,.97,bd));}}
#endif
  return ombreLoin(w,n);}
#if QUAL>0
// ombre douce : nette au contact, plus floue quand l'objet est loin. uSoT : rayon du soleil (comme au rendu photo), élargi par ciel couvert
uniform sampler2D uShTz,uShNz;uniform float uSoT;
float penombre(sampler2DShadow c,sampler2D z,vec3 k,float R,float cot,float mini,int ns,int np){
  float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283,S=uSoT*45.,h=0.,nb=0.;
  for(int i=0;i<ns;i++){float r=S*(float(i)+.5)/float(ns),t=a+float(i)*2.39996,d=(k.z-textureLod(z,k.xy+vec2(cos(t),sin(t))*r*(.5/R),0.).r)*320.;if(d>.01+r*cot){h+=d;nb+=1.;}}
  float l=nb>.5?clamp(h/nb*uSoT,mini,S):mini,s=0.;int m=nb>.5?np:5;
  for(int i=0;i<m;i++){float r=l*sqrt((float(i)+.5)/float(m)),t=a+float(i)*2.39996;s+=texture(c,vec3(k.xy+vec2(cos(t),sin(t))*r*(.5/R),k.z-r*cot/320.));}
  return s/float(m);}
float ombre(vec3 w,vec3 n,int ns,int np){
  float nl=dot(normalize(n),uSun);if(nl<=0.)return 0.;float cot=min(sqrt(1.-min(nl*nl,1.))/max(nl,.05),6.),s=1.,b=1.;
  if(uSnOn>.5){vec3 k=(uSn*vec4(w+n*(.008+uSnR*.0016),1.)).xyz*.5+.5;float bd=max(abs(k.x*2.-1.),abs(k.y*2.-1.));
    if(bd<.97&&k.z<1.){s=penombre(uShN,uShNz,k-vec3(0,0,.00006),uSnR,cot,.006+uSnR*.0014,ns,np);b=smoothstep(.85,.97,bd);if(b<=0.)return s;}}
  vec3 p=(uSh*vec4(w+n*max(.05,uShR*.0026),1.)).xyz*.5+.5;if(any(lessThan(p.xy,vec2(.002)))||any(greaterThan(p.xy,vec2(.998)))||p.z>1.)return mix(s,1.,b);
  vec2 bo=abs(p.xy*2.-1.);return mix(s,mix(penombre(uShT,uShTz,p-vec3(0,0,.0004),uShR,cot,.02+uShR*.0011,ns,np),1.,smoothstep(.80,.98,max(bo.x,bo.y))),b);}
#else
#define ombre(w,n,a,b) shadow(w,n)
#endif
vec3 ambient(vec3 n){
  vec3 s=normalize(vec3(uSun.x,.12,uSun.z));
  vec3 up=uZen*.95+uHor*.35,dn=uHor*.16+uSunC*max(uSun.y,0.)*vec3(.09,.08,.05);
  return mix(dn,up,n.y*.5+.5)+(uHor*.22+uGlow*.30)*max(dot(n,s)*.6+.4,0.);}
#if QUAL>1
// reflet lu dans l'image précédente : rgb, et a = confiance
vec4 reflet(vec3 w,vec3 r,float ro){
  if(uHist<.5||uMirror>.5)return vec4(0);float D=length(w-uEye),pas=.03+D*.012,t=pas*(.4+h21(gl_FragCoord.xy)),t0=0.;int n=int(uPas>.5?44.:22.);if(uPas<.5)pas*=1.8;
  for(int i=0;i<44;i++){if(i>=n)break;vec4 q=uVPp*vec4(w+r*t,1.);if(q.w<=uNf.x)break;vec2 u=q.xy/q.w*.5+.5;if(any(lessThan(u,vec2(.001)))||any(greaterThan(u,vec2(.999))))break;
    float z=loin(textureLod(uDep,u,0.).r),e=q.w-z;
    if(e>0.&&e<max(pas*1.6,.10)){float a=t0,b=t;for(int k=0;k<5;k++){float m=(a+b)*.5;q=uVPp*vec4(w+r*m,1.);u=q.xy/q.w*.5+.5;if(q.w>loin(textureLod(uDep,u,0.).r))b=m;else a=m;}
      vec2 c=smoothstep(vec2(0),vec2(.09),u)*smoothstep(vec2(0),vec2(.09),1.-u);vec2 f=vec2(1.,-1.)*(ro*.012+.0006);
      vec3 s=textureLod(uPrev,u,0.).rgb*2.+textureLod(uPrev,u+f,0.).rgb+textureLod(uPrev,u-f,0.).rgb+textureLod(uPrev,u+f.xx,0.).rgb+textureLod(uPrev,u-f.xx,0.).rgb;
      return vec4(min(s/6.,vec3(10.)),c.x*c.y*(1.-float(i*i)/float(n*n)));}
    t0=t;t+=pas;pas*=1.10;}
  return vec4(0);}
#endif
#if PLUIE
uniform sampler2DShadow uAbT;uniform mat4 uAb;uniform float uAbR;
// 1 à découvert, 0 sous un toit : carte de profondeur prise du ciel
float abri(vec3 w,vec3 n){vec3 q=(uAb*vec4(w+n*.07,1.)).xyz*.5+.5;if(any(lessThan(q.xy,vec2(.002)))||any(greaterThan(q.xy,vec2(.998))))return 1.;
  float a=h21(gl_FragCoord.xy)*6.283,s=0.;for(int i=0;i<8;i++){float r=sqrt((float(i)+.5)/8.),t=a+float(i)*2.39996;s+=texture(uAbT,vec3(q.xy+vec2(cos(t),sin(t))*r*(.10/uAbR),q.z-.00035));}return s/8.;}
// ronds de pluie : une goutte par case, à un moment propre à la case
vec2 ronds(vec2 p){vec2 g=vec2(0);for(int k=0;k<3;k++){vec2 q=p*(3.1+float(k)*1.3)+float(k)*7.3,c=floor(q);float a=h21(c+float(k)*31.),T=uTe*.9+a*9.,n=floor(T),t=fract(T);
  vec2 o=vec2(h21(c+n*1.7),h21(c-n*2.3+5.))*.5+.25,e=q-c-o;float l=length(e),R=t*.42;g+=e/max(l,.001)*sin((l-R)*46.)*exp(-abs(l-R)*26.)*(1.-t)*smoothstep(.5,.4,l)*step(a,.35+uPl*.6);}return g*.34*uPl;}
// film d'eau : creux = 0 (creux) à 1 (bosse). Rend la part mouillée et la part de flaque
vec2 mouille(vec3 w,vec3 n,float creux){float ab=abri(w,n),up=smoothstep(.55,.95,n.y),m=uMo*ab*mix(.62,1.,up);
  float fl=up*ab*smoothstep(.02,.22,uMo*.80-.46+(fbm(w.xz*.55+3.)-.47)*1.25+(.5-creux)*.42);return vec2(m,fl);}
vec3 film(vec3 c,vec3 w,vec3 n,vec3 V,vec2 m,float bas,float sh){float loinr=exp(-length(w-uEye)*.05);vec2 g=n.y>.6?ronds(w.xz)*loinr*mix(.35,1.,m.y):vec2(0);vec3 N=normalize(n+vec3(g.x,0.,g.y));
  float F=.035+.965*pow(1.-max(dot(N,V),0.),4.),k=max(m.x*mix(.30,.42,smoothstep(.55,.95,n.y)),m.y);vec3 r=reflect(-V,N);vec3 e=(r.y>0.?skyBase(r):ambient(vec3(0,-1,0)))*mix(bas,1.,.35);
#if QUAL>1
  if(k>.05){vec4 q=reflet(w,r,mix(.5,.05,m.y));e=mix(e,q.rgb,q.a);}
#endif
  vec3 H=normalize(uSun+V);c=mix(c,e,clamp(F*k,0.,1.));return c+uSunC*sh*F*k*pow(max(dot(N,H),0.),mix(90.,900.,m.y))*mix(.5,5.,m.y);}
#endif
vec3 lamps(vec3 w,vec3 n){vec3 c=vec3(0);for(int i=0;i<6;i++){vec3 l=uLp[i].xyz-w;float d=dot(l,l);if(uLc[i].a<.5){c+=uLc[i].rgb*(max(dot(n,l/sqrt(d+1e-4)),0.)*.85+.15)/(d+.5)*uLamp;continue;}
  float k=1.,W=uLp[i].w;if(W>.5){float a=mod(W,10.)-1.,r=(floor(mod(W,1e4)/10.)-1.)/50.,h=length(l.xz),q=-dot(l.xz,vec2(sin(a),cos(a)))/max(h,.01);if(W>9999.)q=abs(q);float s=sqrt(d);k=max(smoothstep(.08,.60,q)*smoothstep(1.25,.45,-l.y/max(h,.05)),smoothstep(r*1.25,r*.8,s)*step(0.,dot(n,l))*(W>9999.?1.:smoothstep(uLc[i].a-.97,uLc[i].a-1.,-q*h)));}
  c+=uLc[i].rgb*(max(dot(n,l/sqrt(d+1e-4)),0.)*.90+.10)/(d+.24)*k;}return c*1.5;}
`;

// Objets de la scène BPO : mêmes sommets et matières que le viewer, éclairage du décor
const VS_OBJ = LIB+`
layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 c;layout(location=3)in vec2 uv;layout(location=4)in vec2 m;layout(location=5)in mat4 iM; // iM : pose de chaque exemplaire
out vec3 vW,vN,vC;out vec2 vU,vM;
#ifdef ROUTE
layout(location=9)in vec3 rq;out vec3 vQ; // place sur la route : écart à l'axe, distance le long, 0 dans un carrefour
#endif
void main(){
#ifdef ROUTE
  vQ=rq;
#endif
  vec4 w=iM*vec4(p,1.);vW=w.xyz;vN=mat3(iM)*n;vC=c;vU=uv;vM=m;vec3 q=vW;if(uMirror>.5)q.y=2.*uWy-q.y;gl_Position=uVP*vec4(q,1.);}`;
const CAUS = `float caus(vec2 p){float r=0.;for(int i=0;i<2;i++){vec2 q=p*(2.3+float(i)*.9)+vec2(uTe*.22,-uTe*.17)*(float(i)*1.6-.6);q+=.55*vec2(vn(q*.9+uTe*.25),vn(q*.9+4.-uTe*.2));
  vec2 c=floor(q);float m=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=c+vec2(x,y);vec2 e=g+vec2(h21(g),h21(g+7.))*.8+.1-q;m=min(m,dot(e,e));}r+=pow(m,1.7)*1.9;}return r;}
`;
const FS_OBJ = LIB+SHADOW+CAUS+`
uniform float uSolD;
vec3 solVu(vec3 r){vec3 k=uSolD<1.5?vec3(.115,.150,.035):uSolD<2.5?vec3(.13,.145,.065):uSolD<3.5?vec3(.20,.20,.195):uSolD<4.5?vec3(.40,.34,.24):uSolD<5.5?vec3(.15,.16,.10):uSolD<6.5?vec3(.07,.075,.035):uSolD<7.5?vec3(.15,.14,.06):vec3(.20,.20,.195);
  return mix(skyBase(vec3(r.x,.02,r.z))*.8,k*(uSunC*max(uSun.y,0.)*.27+ambient(vec3(0,1,0))),smoothstep(0.,.16,-r.y));}
in vec3 vW,vN,vC;in vec2 vU,vM;uniform sampler2D uMap;uniform float uTexOn,uCut,uVeg,uGlass,uA2C;uniform vec4 uWat[4];uniform float uWl[4];out vec4 o;
#if QUAL>0
uniform vec4 uMat; // matière lue sur la photo : relief en mètres (signé), poli, métal, active
uniform sampler2D uNrm,uRma;uniform float uPbr; // matière mesurée : pentes et creux, puis poli, métal, hauteur
vec3 pente(vec3 N,vec3 w,vec2 u,vec2 s){
  vec3 px=dFdx(w),py=dFdy(w);vec2 ux=dFdx(u),uy=dFdy(u);vec3 a=cross(py,N),b=cross(N,px);float d=dot(px,a);if(abs(d)<1e-12)return N;
  vec3 gu=(a*ux.x+b*uy.x)/d,gv=(a*ux.y+b*uy.y)/d;vec3 g=gu/max(length(gu),1e-6)*s.x+gv/max(length(gv),1e-6)*s.y;g-=N*dot(N,g);return normalize(N-g);}
float lum(vec2 u){return dot(texture(uMap,u).rgb,vec3(.3,.59,.11));}
vec3 bosse(vec3 N,vec3 w,vec2 u){
  vec3 px=dFdx(w),py=dFdy(w);vec2 ux=dFdx(u),uy=dFdy(u);vec3 a=cross(py,N),b=cross(N,px);float d=dot(px,a);if(abs(d)<1e-12)return N;
  vec3 gu=(a*ux.x+b*uy.x)/d,gv=(a*ux.y+b*uy.y)/d; // variation de u et v par mètre, le long de la surface
  vec2 e=max(max(abs(ux),abs(uy)),1.5/vec2(textureSize(uMap,0)));
  float hu=(lum(u+vec2(e.x,0))-lum(u-vec2(e.x,0)))/(2.*e.x),hv=(lum(u+vec2(0,e.y))-lum(u-vec2(0,e.y)))/(2.*e.y);
  vec3 g=(gu*hu+gv*hv)*uMat.x*2.;g-=N*dot(N,g);float l=length(g);g*=min(1.,.9/max(l,1e-4));return normalize(N-g);}
#endif
#ifdef ROUTE
in vec3 vQ;
/*ROUTE*/
#endif
void main(){
  if(uMirror>.5&&vW.y<uWy)discard;
  vec3 N=normalize(vN),V=normalize(uEye-vW),L=uSun;if(dot(N,V)<0.)N=-N;
  vec4 t=uTexOn>.5?texture(uMap,vU):vec4(vC,1.);float cov=1.;
  if(uCut>.5){cov=uA2C>.5?clamp((t.a-.4)/max(fwidth(t.a),.0001)+.5,0.,1.):step(.4,t.a);if(cov<.05)discard;}
  vec3 a=pow(t.rgb,vec3(2.2));float me=vM.x,et=step(1.5,vM.y),ro=clamp(vM.y-et,.08,1.),br=0.; // et : personnage, tissu ou peau
  if(me>2.5){br=me-3.;me=0.;} // bûche, charbon : braise de 0 à 1 (bpo-feu.js)
#if QUAL>0
  vec3 Ng=N;vec4 ind=indirect(vW);bool devine=uTexOn<.5&&abs(vM.x-.75)<.001&&abs(vM.y-.28)<.001; // « gris clair = métal » : supposition, donc pas de reflet net
  if(uMat.w>.5&&uTexOn>.5){N=bosse(N,vW,vU);if(dot(N,V)<.02)N=normalize(N+V*(.02-dot(N,V)));me=uMat.z;ro=uMat.y;}
  float creux=1.,hau=.5;if(uPbr>.5){vec3 q=texture(uNrm,vU).rgb,k=texture(uRma,vU).rgb;vec2 n2=q.xy*2.-1.;n2=n2/sqrt(max(1.-dot(n2,n2),.12));N=pente(N,vW,vU,vec2(-n2.x,n2.y));if(dot(N,V)<.02)N=normalize(N+V*(.02-dot(N,V)));creux=q.z;hau=k.z;ro=clamp(k.x,.08,1.);me=k.y;}
  float sh=ombre(vW,Ng,10,18);
#else
  float sh=ombre(vW,N,10,18);
#endif
#ifdef ROUTE
  {float cR=1.;vec3 mo=pow(textureLod(uMap,vU,20.).rgb,vec3(2.2));float gR=uTexOn>.5?clamp(dot(a,vec3(1.))/max(dot(mo,vec3(1.)),.003),.35,1.9):1.;route(a,N,ro,cR,vW,vQ,gR,max(fwidth(vQ.xy),vec2(.0004)),uRte);
#if QUAL>0
   creux*=cR;
#endif
  }
#endif
#if PLUIE
  vec2 eau=vec2(0);if(uVeg<.5&&uGlass<.5){vec3 n0=normalize(vN);if(dot(n0,V)<0.)n0=-n0;float hp=.5;
#if QUAL>0
    hp=uPbr>.5?hau:clamp(.5+(lum(vU)-.45)*uMat.w*sign(uMat.x),0.,1.);
#endif
    eau=mouille(vW,n0,hp);float po=smoothstep(.12,.6,ro)*(1.-me);a*=mix(1.,mix(.92,.52,po),max(eau.x,eau.y));a=mix(a,a*a/max(max(a.r,max(a.g,a.b)),.001),.18*eau.x*po);ro=mix(ro,max(.08,ro*mix(.6,.95,et)),eau.x);N=normalize(mix(N,n0,eau.y*.92*(1.-et)));}
#endif
  float nl=max(dot(N,L),0.);
  if(uGlass>.5){float fr=.05+.95*pow(1.-max(dot(N,V),0.),5.);vec3 r=reflect(-V,N),r0=r;r.y=max(r.y,.01);vec3 H=normalize(L+V);vec3 ci=sky(r);
#if QUAL>1
    vec4 rf=reflet(vW,r0,.05);ci=mix(ci,rf.rgb,rf.a);
#endif
    vec3 c=ci*min(fr*1.5+.05,1.)+a*ambient(N)*.22+uSunC*sh*pow(max(dot(N,H),0.),900.)*6.;c=min(c,vec3(12.));o=vec4(fog(c,vW),clamp(.22+fr,0.,1.));return;}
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
#if QUAL>0
    c=d*(uSunC*nl*sh/3.1416*(.75+.25*ind.a)+ambient(N)*ind.a*creux+ind.rgb+lamps(vW,N)*(.4+.6*ind.a));bas=ind.a*creux;
#else
    c=d*(uSunC*nl*sh/3.1416+ambient(N)*bas+lamps(vW,N));
#endif
    if(uVeg>.5)c+=d*uSunC*sh*vec3(1.1,.95,.4)*(pow(max(dot(-V,L),0.),4.)*.5+.09);
    vec3 H=normalize(L+V);float nh=max(dot(N,H),0.),al=ro*ro,dd=nh*nh*(al*al-1.)+1.;vec3 F=F0+(1.-F0)*pow(1.-max(dot(V,H),0.),5.);
    c+=uSunC*sh*nl*F*min(al*al/(3.1416*dd*dd),40.)*.35;
    vec3 fr=F0+(1.-F0)*pow(1.-max(dot(N,V),0.),5.)*.5;vec3 r=reflect(-V,N);vec3 e=r.y>0.?skyBase(r):mix(ambient(vec3(0,-1,0)),solVu(r),smoothstep(.4,.7,me));
#if QUAL>1
    e*=bas;if(ro<.5&&uVeg<.5&&!devine){vec4 rf=reflet(vW,reflect(-V,normalize(mix(Ng,N,.35))),ro);e=mix(e,rf.rgb,rf.a);}float po=devine?0.:1.-smoothstep(.12,.5,ro);vec3 Fp=max(F0,vec3(.10*po));fr=Fp+(1.-Fp)*pow(1.-max(dot(Ng,V),0.),5.)*mix(.5,1.,po);c=c*(1.-fr*po*(1.-me))+e*fr*(1.-ro*.75);
#else
    c+=e*fr*(1.-ro*.75)*bas;
#endif
#if PLUIE
    if(uVeg<.5&&et<.5&&max(eau.x,eau.y)>.01){vec3 n0=normalize(vN);if(dot(n0,V)<0.)n0=-n0;c=film(c,vW,n0,V,eau,bas,sh);}
#endif
  }
  if(br>.004){float fi=1.-smoothstep(.002,.012,length(fwidth(vW))),n=mix(.5,vn3(vW*38.)*.60+vn3(vW*88.+7.)*.40,.35+.65*fi),re=.5+.5*sin(uFt*(.7+1.1*vn3(vW*6.+3.))+vn3(vW*11.)*19.),q=smoothstep(.98-br*.60,1.22-br*.50,n*.86+.16*re+br*.06);c=c*(1.-q*.8)+mix(vec3(.80,.035,.001),vec3(1.,.21,.018),q*q)*q*(.20+1.0*q*br)*(.65+.55*re)*uFk;}
  o=vec4(fog(c,vW),cov);}`;
const FS_OBJD = LIB+`in vec2 vU;uniform sampler2D uMap;uniform float uCut;void main(){if(uCut>.5&&texture(uMap,vU).a<.4)discard;}`;
const VS_DEC = LIB+`
layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 c;layout(location=3)in vec2 m;out vec3 vW,vN,vC,vQ;out vec2 vM;out float vDc;uniform float uRz;
void main(){vDc=0.;vW=p;vQ=p;if(m.x>5.5&&m.x<6.5)vW.xz+=souffle(p.xz,max(p.y,0.));vN=n;vC=c;vM=m;vec3 q=vW;if(uMirror>.5)q.y=2.*uWy-q.y;gl_Position=uVP*vec4(q,1.);gl_Position.z+=uRz;}`;
// Terrain (matière 5) et troncs (matière 6)
const FS_DEC = LIB+SHADOW+`
in vec3 vW;
#ifdef TRONC
centroid in vec3 vN,vC;centroid in vec2 vM;
#else
in vec3 vN,vC;in vec2 vM;
#endif
in float vDc;uniform vec2 uRes;
// écorces et roches photographiées (data/textures/nature) : couches 2k couleur (moyenne 0,22), 2k+1 relief et rugosité. Même calcul dans bpo-raytrace.js.
#if !defined(PRAIRIE) && !defined(RUE) && !defined(PERSO) // en qualité Rapide : les rochers seulement
#define NATURE
in vec3 vQ;uniform mediump sampler2DArray uNat;uniform float uNaO;
void natPlan(vec2 u,vec2 gx,vec2 gy,float k,float w,vec3 U,vec3 W,inout vec4 c,inout vec3 g){c.rgb+=w*pow(textureGrad(uNat,vec3(u,k),gx,gy).rgb,vec3(2.2))*4.545;vec3 r=textureGrad(uNat,vec3(u,k+1.),gx,gy).rgb;g+=w*((r.x*2.-1.)*U+(r.y*2.-1.)*W);c.a+=w*r.z;}
vec4 natLit(vec3 q,vec3 dx,vec3 dy,vec3 n,float k,float t,out vec3 g){vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z;w=max(w-.06,0.);w/=w.x+w.y+w.z;q/=t;dx/=t;dy/=t;vec4 c=vec4(0);g=vec3(0);
  if(w.x>0.)natPlan(q.zy,dx.zy,dy.zy,k,w.x,vec3(0,0,1),vec3(0,1,0),c,g);if(w.y>0.)natPlan(q.xz,dx.xz,dy.xz,k,w.y,vec3(1,0,0),vec3(0,0,1),c,g);if(w.z>0.)natPlan(q.xy,dx.xy,dy.xy,k,w.z,vec3(1,0,0),vec3(0,1,0),c,g);return c;}
// tronc : genre 0 sillons, 1 écailles, 2 lisse, 3 bouleau ; au-delà, bille couchée et direction de son axe
vec3 ecorce(float m,vec3 q,vec3 dx,vec3 dy,inout vec3 N,vec3 a,out float ro){vec3 g,X=vec3(1,0,0),Y=vec3(0,1,0),Z=vec3(0,0,1);float k=floor((m-6.)*10.+.5);
  if(m>6.395){float h=(m-6.4)*39.27;Y=vec3(cos(h),0.,sin(h));X=vec3(-sin(h),0.,cos(h));Z=vec3(0,1,0);k=0.;}
  #define REP(v) vec3(dot(v,X),dot(v,Y),dot(v,Z))
  float t=k<.5?1.25:k<1.5?1.55:1.3,f=k<.5?1.5:k<1.5?1.35:k<2.5?.8:.55;vec4 c=natLit(REP(q),REP(dx),REP(dy),REP(N),k<.5?4.:k<1.5?6.:8.,t,g);g=g.x*X+g.y*Y+g.z*Z;ro=c.a;
  if(k>2.5){float px=length(dx)+length(dy),b=smoothstep(.70,.80,vn3(vec3(q.x*5.,q.y*46.,q.z*5.)))*(1.-smoothstep(.006,.03,px))+.10*smoothstep(.006,.03,px),e=smoothstep(.66,.76,vn3(vec3(q.x*3.+9.,q.y*4.6,q.z*3.)))*smoothstep(3.2,.2,q.y);c.rgb=mix(c.rgb,vec3(1),.45);a=mix(a,vec3(.050,.042,.036),max(b*.80,e*.88));}
  a*=c.rgb*(.80+.36*vn3(q*1.1));N=normalize(N+(g-N*dot(g,N))*f);return a;}
// roche : grandes cassures puis grain ; la mousse, plus mate et plus douce, laisse la pierre percer sur les saillies
vec3 pierre(vec3 q,vec3 dx,vec3 dy,inout vec3 N,vec3 vc,out float ro){vec3 g,h;vec4 c=natLit(q,dx,dy,N,2.,2.3,g),d=natLit(q.zxy+3.7,dx.zxy,dy.zxy,N.zxy,0.,.95,h);h=h.yzx;float l=dot(c.rgb*mix(vec3(1),d.rgb,.75),vec3(.333)),px=length(dx)+length(dy);
  float mo=smoothstep(.012,.055,vc.g-vc.r),n1=vn3(q*4.3),m=smoothstep(.38,.62,mo+(n1-.5)*.85+(.9-min(l,1.6))*.30-.08)*step(.02,mo);vec3 a=pow(vc,vec3(2.2)),r=mix(a,vec3(dot(a,vec3(.36)))*vec3(1.04,1.,.93),mo)*c.rgb*mix(vec3(1),d.rgb,.75)*(.82+.36*vn3(q*.8));
  float de=1.-smoothstep(.004,.03,px),v=mix(.5,vn3(q*31.)*.55+vn3(q*83.)*.45,de);vec3 u=a*vec3(1.02,1.,.80)*(.45+1.10*v)*(.75+.5*n1);ro=mix(c.a*.55+d.a*.45,.97,m);vec3 b=g*1.25+h*.9;N=normalize(N+(b-N*dot(b,N))*mix(1.,.35,m));return mix(r,u,m);}
#endif
// roche fracturée : bruit à crêtes en volume ; chaque octave s'éteint quand elle devient plus fine que le pixel
float roche(vec3 p,float px){p*=vec3(1.,1.55,1.);float s=0.,a=.5,l=19.;for(int i=0;i<
#if QUAL>0
  5
#else
  3
#endif
  ;i++){float v=vn3(p/l+float(i)*7.3);s+=a*(1.-abs(2.*v-1.)-.5)*(1.-smoothstep(.22,.6,px/l));a*=.56;l*=.46;}return s;}
// décor FORÊT : litière de feuilles mortes, une par une de près ; cv = part du sol couverte ; rend la couleur et la couverture
vec4 litiere(vec2 w,float cv,float px,inout vec3 N){float lo=1.-smoothstep(.010,.045,px);vec3 moy=vec3(.092,.062,.033);if(lo<=0.)return vec4(moy,smoothstep(0.,1.,cv));
  vec3 c=moy;float top=0.;vec2 inc=vec2(0);
  for(int l=0;l<
#if QUAL>0
    2
#else
    1
#endif
    ;l++){float s=l==0?.095:.068;vec2 p=w/s+float(l)*13.7,g=floor(p);
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 id=g+vec2(x,y);float h1=h21(id+.5),h2=h21(id+17.),z=h21(id+41.)+float(l)*.0007;if(z<1.-cv||z<=top)continue;
      vec2 d=p-id-.5-(vec2(h1,h2)-.5)*.9;float an=h1*6.2832,k=cos(an),q=sin(an);d=vec2(k*d.x+q*d.y,-q*d.x+k*d.y);float e=length(d*vec2(1.,1.75+.8*d.x));
      if(e<.66){top=z;c=mix(mix(vec3(.085,.048,.025),vec3(.205,.120,.056),h2),vec3(.150,.130,.055),step(.9,h1))*(.62+.55*z)*(1.-.32*smoothstep(.05,.0,abs(d.y)))*(1.-.35*smoothstep(.45,.66,e));inc=(vec2(h1,h2)-.5)*1.1;}}}
  float cu=mix(smoothstep(0.,1.,cv),step(.0001,top),lo);N=normalize(N+vec3(inc.x,0.,inc.y)*lo*cu);return vec4(mix(moy,c,lo*step(.0001,top)),cu);}
vec3 montagne(vec3 w,inout vec3 N,out float ciel){float px=length(uEye-w)*uFv/uRes.y;vec4 k=textureLod(uRel,uvM(w.xz),max(0.,log2(px/3.3)));
  vec2 q=w.xz-uCen;float r=length(q)-uFlat,loin=smoothstep(15.,90.,r);vec3 M=normalize(vec3(k.y,sqrt(max(.02,1.-k.y*k.y-k.z*k.z)),k.z));
#ifdef PERSO
  loin=1.;
#endif
  M=normalize(mix(N,M,loin));ciel=mix(1.,k.w,loin);
  float h=w.y,g1=fbm(w.xz*.021),g2=fbm(w.xz*.13),d=roche(w,px),pe=1.-smoothstep(.60,.73,M.y+d*.30+(g1-.5)*.10);
#if QUAL>0
  {float e=max(.30,px*.8);vec3 g=vec3(roche(w+vec3(e,0,0),px),roche(w+vec3(0,e,0),px),roche(w+vec3(0,0,e),px))-d;g/=e;g-=M*dot(M,g);float lg=length(g);g*=min(1.,.42/max(lg,1e-4));N=normalize(M-g*(.35+4.2*pe)*loin);}
#else
  N=M;
#endif
  vec3 roc=mix(vec3(.175,.170,.172),vec3(.335,.300,.262),smoothstep(.34,.66,fbm(w.xz*.0085+h*.004)))*(.80+.95*d)*(.80+.34*vn(vec2(h*.115+5.*g1,2.)));
  roc=mix(roc,vec3(.105,.115,.070),.45*smoothstep(.50,.62,g2)*(1.-smoothstep(120.,230.,h))); // lichens, vires herbeuses
  vec3 her=mix(vec3(.062,.098,.026),vec3(.150,.138,.052),smoothstep(10.,190.,h+(g1-.5)*150.))*(.62+.75*g2),ebo=vec3(.300,.285,.262)*(.62+.72*g2+.35*d);
  vec3 a=mix(her,ebo,smoothstep(140.,225.,h+(g1-.5)*140.+(g2-.5)*70.));a=mix(a,roc,pe);
#ifdef PERSO
  float fo=foretP(w.xz,h,M.y);
#else
  float fo=foretM(q,h,M.y)*smoothstep(20.,60.,r);
#endif
  float ca=vn(w.xz*.34)*.6+vn(w.xz*.9)*.4;a=mix(a,mix(vec3(.013,.022,.009),vec3(.040,.062,.024),mix(ca,.45,smoothstep(.5,2.,px))),fo*.92);
  // neige : tient sur les replats et au nord, s'accroche dans les couloirs, lâche les parois
  float pn=smoothstep(.70,.42,N.y),no=dot(M.xz,vec2(0.,-1.)),sn=smoothstep(-16.,20.,h-262.+(g1-.5)*130.+(g2-.5)*60.-d*70.-pn*165.+no*36.+(1.-ciel)*70.);
  a=mix(a,vec3(.80,.84,.90)*(.93+.10*g2),sn);N=normalize(mix(N,M,sn*.62));
  return a;}
// lampadaires : flaque de lumière au pied de chacun (mêmes places que dans peuple)
float halo1(float lon,float k,float R){bool u=uDec>2.5;float p=9.*max(1.,R/45.),pe=u?2.*p:22.,x=lon+R-(u?1.5*p-7.9:-6.),n=clamp(floor(x/pe+.5),0.,floor((2.*R+(u?15.8-1.5*p:13.))/pe));float dx=x-n*pe,dk=k-(u?9.6:8.65),c=6.1/sqrt(dx*dx+dk*dk+37.);return c*c*c*c;}
float halo(vec2 q){float R=uFlat-14.;return R>140.?0.:halo1(q.x,abs(q.y)-R,R)+halo1(q.y,abs(q.x)-R,R);}
uniform sampler2D uHole,uFoot,uRt;uniform vec4 uHb,uFb,uRb;uniform float uHon,uRm;out vec4 o;
#ifdef PRAIRIE
/*PRAIRIE*/
#endif
void main(){if(uMirror>.5&&vW.y<uWy)discard;
  vec3 N=normalize(vN),V=normalize(uEye-vW),a;float om=1.,ao=vM.y,dur=0.,mo4=0.,feu=0.;vec3 em4=vec3(0);
#ifdef NATURE
  float roN=0.;vec3 qx=dFdx(vQ),qy=dFdy(vQ);
#endif
#ifdef PRAIRIE
  float tap=0.,pc=1.,zH=0.;vec3 tc=vec3(0); // zH : part d'herbe détaillée
#endif
#ifndef TRONC
  if(uRm>.5){vec2 h=(vW.xz-uRb.xy)/uRb.zw;float k=textureLod(uRt,h,0.).r*step(0.,h.x)*step(h.x,1.)*step(0.,h.y)*step(h.y,1.);if((uRm>1.5)!=(k>.5))discard;} // voirie sous la pelouse : 1 = hors du masque, 2 = dedans
  if(vM.x<5.5){
    if(uHon>.5){vec2 h=(vW.xz-uHb.xy)/uHb.zw;if(h.x>0.&&h.y>0.&&h.x<1.&&h.y<1.&&texture(uHole,h).r>.5)discard;}
#if !defined(PRAIRIE) && !defined(RUE) && !defined(PERSO)
    if(uDec>8.5){vec3 V9=uEye-vW;if(dot(vN,V9)<0.)discard; // un mur vu de dos s'efface
      float s9=ombre(vW,N,10,18),p9=1.;vec2 f9=(vW.xz-uFb.xy)/uFb.zw;if(vN.y>.5&&f9.x>0.&&f9.y>0.&&f9.x<1.&&f9.y<1.)p9-=.30*textureLod(uFoot,f9,3.).r;
      s9=mix(1.,s9,smoothstep(.90,.999,N.y)); // pas d'ombre portée sur les murs : la lumière y vient de partout
      vec3 c9=BLANC*(.42+.58*s9)*p9*(1.-.16*smoothstep(.02,.5,1.-N.y)*(1.-smoothstep(.5,1.,1.-N.y)));
#if QUAL>0
      if(vN.y>.9){vec4 i9=indirect(vW);float k9=smoothstep(.93,.999,N.y);c9=c9*mix(1.,i9.a,.75*k9)+i9.rgb*.25*k9;}
#endif
      if(uDec>9.5){vec2 g9=cyG(vW),w9=max(fwidth(vW.xz).xy,vec2(0))+fwidth(vW.y);w9=vec2(max(w9.x,w9.y));w9=min(w9,max(fwidth(g9),w9*.2)+1e-4);float m9=max(trait1(g9,w9,1.,.007)*.50,trait1(g9,w9,5.,.015)*.72);c9*=1.-m9;}
      c9+=lamps(vW,N)*.8;o=vec4(c9,1.);return;}
#endif
    vec2 q=vW.xz-uCen;float r=max(length(q)-uFlat+16.,0.),n1=fbm(vW.xz*.35),n2=fbm(vW.xz*3.1),n3=fbm(vW.xz*.021);
    vec3 g=mix(vec3(.050,.085,.018),vec3(.13,.15,.040),n1);g*=.55+.8*n2;vec3 dry=mix(vec3(.27,.20,.085),vec3(.15,.14,.05),n3);
    float sec=uDec>4.5&&uDec<6.5?.0:1.;a=mix(g,dry*(.7+.6*n2),smoothstep(24.,60.,r+n1*14.)*sec);
    a=mix(a,vec3(.035,.050,.022)*(.7+.6*n1),smoothstep(.47,.56,n3+.10*n1)*smoothstep(55.,120.,r)*(1.-.75*smoothstep(250.,600.,r)));
#ifdef PERSO
    const int D=5;
#elif defined(PRAIRIE)
    const int D=PRAIRIE;
#else
    int D=int(uDec+.5);
#endif
    float gr=.92+.16*n2;
#ifdef RUE
    {float k=carre(q);vec2 aq=abs(q);bool ax=aq.x>aq.y;float lon=ax?q.y:q.x,px=length(uEye-vW)*uFv/uRes.y,w=fwidth(k)+.01,fi=1.-smoothstep(.004,.03,px),mo=1.-smoothstep(.02,.14,px),R9=uFlat-14.;
      float r0=D==3?9.:8.,r1=D==3?18.:14.,kr=D==2&&k>5.&&k<175.?mod(k-5.,34.)+5.:k;bool ex=D==2&&k>=175.;
#ifdef PRAIRIE
      vec3 asph=vec3(.15);{bool lo=D==3&&k>r1+3.;float x=lo?fract(k/46.)*46.-8.:kr-(r0+r1)*.5,hw=lo?8.:(r1-r0)*.5,roR=.8,crR=1.;vec2 fw=max(fwidth(vW.xz),vec2(.0004));vec3 nR=N; // même enrobé que les routes posées
        if(abs(x)<hw+.3){route(asph,nR,roR,crR,vW,vec3(x,lon+57.*floor(k/34.)+(ax?0.:131.),smoothstep(hw+2.,hw+9.,abs(abs(lon)-R9-(r0+r1)*.5))),1.,ax?fw:fw.yx,vec4(1.,lo?4.:hw,hw,1.));ao*=crR;}}
#else
      vec3 asph=vec3(.066,.067,.069)*(.74+.52*n2)*(1.+(vn(vW.xz*47.)-.5)*.50*fi);asph*=1.-.20*step(.84,h21(floor(vec2(lon/6.5,k/2.6))+3.));asph*=1.+.16*cos((kr-r0)/(r1-r0)*12.566);asph*=1.-.30*(1.-smoothstep(.0,.010,abs(vn(vW.xz*.55)*.55+vn(vW.xz*2.9)*.30+vn(vW.xz*9.)*.15-.5)))*mo*smoothstep(.52,.62,vn(vW.xz*.12+4.));
#endif
      vec2 dl=D==3?vec2(.90,.60):vec2(.60,.60),tq=vW.xz/dl;tq.x+=.5*mod(floor(tq.y),2.);vec2 tf=(.5-abs(fract(tq)-.5))*dl;float jo=1.-smoothstep(.006,.016+px,min(tf.x,tf.y)),id=h21(floor(tq));vec3 trot=vec3(.335,.318,.290)*gr*(.86+.22*n1)*(1.+(id-.5)*.20*mo)*(1.-.30*jo*mo)*(1.+(vn(vW.xz*31.)-.5)*.14*fi);
      if(D==3)a=mix(vec3(.385,.360,.320)/vec3(.335,.318,.290)*trot,trot,smoothstep(0.,.2,k));
      if(kr>r0-2.2&&!ex)a=trot;if(kr>r0&&!ex)a=asph;
      float mid=abs(kr-(r0+r1)*.5),us=
#ifdef PRAIRIE
        .25+.75*usure(vW.xz,px)
#else
        .55+.45*smoothstep(.30,.55,vn(vW.xz*3.7))
#endif
        ,pp=abs(abs(lon)-(R9-3.));bool pas=k<r1&&pp<1.7;
      if(kr>r0&&kr<r1&&!ex){if(pas&&kr>r0+.5&&kr<r1-.5&&fract(kr-r0+.25)<.5)a=mix(a,vec3(.60,.59,.56),.80*us);else if(!pas&&pp>4.&&mid<.06+w*.5&&fract(lon/6.)<.5)a=mix(a,vec3(.60,.59,.56),.72*us);
        vec2 eg=vec2(fract(lon/31.)*31.-9.,kr-(r0+r1)*.5-1.6);float le=length(eg);if(le<.36)a=mix(vec3(.075),vec3(.13),step(.5,fract(eg.x*9.))*step(.5,fract(eg.y*9.)))*(le>.31?.5:1.);}
      if(kr>r1&&!ex)a=trot;if(kr>r1+(D==3?200.:2.))a=g; if(D==3&&k>r1+3.&&k<r1+200.){float kb=fract(k/46.)*46.;a=kb<16.?asph:trot;if(abs(kb-8.)<.07+w*.5&&fract(lon/6.)<.5&&k>r1+20.)a=mix(a,vec3(.6),.7*us);if(abs(kb-16.)<.10||kb<.10)a=vec3(.36,.35,.33);}
      if(!ex){float b0=min(abs(kr-r0+.09),abs(kr-r1-.09));if(b0<.09)a=vec3(.40,.39,.365)*(.85+.3*n2)*(1.-.4*step(.985,fract(lon)));else if(kr>r0&&kr<r1){float gu=min(kr-r0,r1-kr);a*=1.-.42*(1.-smoothstep(.02,.35,gu));}}
#ifdef PRAIRIE
      if(D==2)zH=ex?1.:smoothstep(r1+1.95,r1+2.05,kr);
#endif
      em4=a*vec3(1.,.66,.34)*uLamp*halo(q)*1.7;
      dur=D==3?1.:step(r0-2.2,k)*step(k,r1+2.);
    }
#else
    if(D==2||D==3){float k=carre(q);a=D==3||k>5.8&&k<16.?vec3(.32,.31,.29)*gr:a;if(k>(D==3?9.:8.)&&k<(D==3?18.:14.))a=vec3(.055);dur=D==3?1.:step(5.8,k)*step(k,16.); // le temps que le programme des rues soit prêt
    }else if(D==4){float s=cote(q),px=length(uEye-vW)*uFv/uRes.y,cp=smoothstep(50.,130.,capK(q)),ile=smoothstep(8.,14.,s)*smoothstep(-.9,-.5,vW.y);
      vec3 ter=mix(vec3(.170,.122,.072),vec3(.275,.225,.150),n2)*(.70+.5*n1),mq=mix(vec3(.026,.038,.016),vec3(.088,.098,.040),n2);
      float ma=smoothstep(.36,.52,fbm(vW.xz*.15+2.)*.62+n1*.38+.12*smoothstep(80.,200.,r));vec3 gar=mix(ter,mq,ma*.92);
      gar=mix(gar,mix(vec3(.016,.026,.010),vec3(.050,.066,.024),vn(vW.xz*.30)*.6+vn(vW.xz*.8)*.4),pinede(q)*smoothstep(55.,110.,r)*.9);
      a=mix(mix(g,vec3(.185,.158,.066)*(.6+.75*n2),.34+.46*smoothstep(.40,.62,n1)),gar,smoothstep(12.,34.,r+n1*18.));
      // plage : sable sec ondulé, coquilles, laisse de mer, puis sable mouillé où glisse la dernière vague
      float sa=smoothstep(-9.,-3.,s+n1*5.)*(1.-cp)*(1.-ile);if(sa>0.){vec3 sb=mix(vec3(.475,.375,.245),vec3(.585,.480,.335),n2)*(.90+.16*n1);
        float de=1.-smoothstep(.006,.030,px);if(de>0.){sb*=mix(1.,.80+.40*vn(vW.xz*85.),de);vec2 cl=floor(vW.xz/.13),cd=fract(vW.xz/.13)-.5-(vec2(h21(cl),h21(cl+5.))-.5)*.6;float co=step(.955,h21(cl+9.))*step(length(cd*vec2(1.,1.6)),.10+.12*h21(cl+3.));sb=mix(sb,mix(vec3(.72,.68,.60),vec3(.26,.22,.18),step(.6,h21(cl+2.))),co*de);}
        float sec4=1.-smoothstep(-1.2,.6,s),mv=1.-smoothstep(.05,.30,px);vec2 e=vec2(.12,0.);
        #define BOS(p) (vn((p)*.85)*.17+vn((p)*2.1+4.)*.060+vn((p)*5.3)*.018)
        float b0=BOS(vW.xz);N=normalize(N+vec3(b0-BOS(vW.xz+e.xy),0.,b0-BOS(vW.xz+e.yx))/.12*sec4*mv*sa);
        float rp=dot(vW.xz,vec2(.93,.37))*42.+vn(vW.xz*1.1)*7.+vn(vW.xz*3.7)*1.6;N=normalize(N+vec3(.93,0.,.37)*cos(rp)*.12*sec4*sa*(1.-smoothstep(.008,.035,px))*smoothstep(.35,.6,vn(vW.xz*.4+3.)));sb*=1.+.07*sin(rp)*sec4*(1.-smoothstep(.01,.04,px));
        float lm=s+1.9+(vn(q*.30)-.5)*2.4+(vn(q*1.3)-.5)*.7;sb=mix(sb,vec3(.055,.040,.026)*(.6+.9*n2),.88*exp(-lm*lm*2.6)*smoothstep(.40,.56,fbm(vW.xz*4.5)));
        if(uSous.x>.5&&s>2.){float rs=dot(vW.xz,vec2(.80,.60))*15.+vn(vW.xz*.7)*8.+vn(vW.xz*2.3)*2.2,fr4=(1.-smoothstep(.012,.06,px))*smoothstep(2.,4.,s);N=normalize(N+vec3(.80,0.,.60)*cos(rs)*.30*fr4);sb*=1.+.10*sin(rs)*fr4;}float hu=smoothstep(-1.1,.5,s+(n1-.5)*1.2)*(1.-uSous.x*.45);sb*=mix(1.,.44,hu);a=mix(a,sb,sa);
        float W=.7+1.6*(.5-.5*sin(uTe*.42+vn(q*.06)*5.))*(.6+.6*uEau),fi=smoothstep(W-.05,W+.35,s)*(1.-uSous.x),el=fbm(vW.xz*3.2+vec2(uTe*.10,0.));
        float ec=max((1.-uSous.x)*(1.-smoothstep(.02,.30,abs(s-W-.12+(el-.5)*.7)))*smoothstep(.30,.50,el+.12),fi*.55*smoothstep(.80,.96,1.-abs(2.*vn(vW.xz*2.6+el*2.)-1.)));
        a=mix(a,vec3(.33,.40,.36),fi*smoothstep(.3,2.6,s)*.42*sa);a=mix(a,vec3(.80,.84,.85),clamp(ec,0.,1.)*.85*sa);mo4=sa*(hu*.45+fi*.55)*(1.-ec)*(1.-uSous.x);N=normalize(mix(N,vec3(0,1,0),mo4*.8));if(uSous.x>.5)a=mix(a,mix(vec3(.016,.030,.012),vec3(.060,.082,.030),vn(vW.xz*9.)*.6+n1*.4)*(.6+.8*vn(vW.xz*31.)),herbier(q,s)*.92);}
      // calcaire des caps et de l'îlot
      float pe=1.-smoothstep(.74,.90,N.y),ro=max(max(cp*smoothstep(-13.,-5.,s+(n1-.5)*9.),cp*pe),max(ile*(.45+pe),smoothstep(70.,140.,r)*pe));ro=clamp(ro,0.,1.);
      if(ro>.01){float d=roche(vW,px);vec3 M=N;
#if QUAL>0
        {float e=max(.25,px*.8);vec3 g4=vec3(roche(vW+vec3(e,0,0),px),roche(vW+vec3(0,e,0),px),roche(vW+vec3(0,0,e),px))-d;g4/=e;g4-=M*dot(M,g4);float lg=length(g4);g4*=min(1.,.45/max(lg,1e-4));N=normalize(M-g4*5.2*ro);}
#endif
        float bc=vn(vec2(vW.y*.42+n1*1.6+vn(vW.xz*.03)*4.,7.)),fi4=vn(vec2((vW.x-vW.z)*.16+n1*1.5,vW.y*.045));vec3 ca=mix(vec3(.265,.240,.200),vec3(.455,.420,.355),smoothstep(.30,.70,fbm(vW.xz*.05+vW.y*.06)))*(.74+1.35*d)*(.66+.52*bc)*(1.-.45*smoothstep(.30,.12,fi4)*(1.-N.y));ca=mix(ca,vec3(.42,.27,.15)*(.8+.8*d),.45*smoothstep(.52,.66,fbm(vec2(vW.x+vW.z,vW.y*.35)*.11)));
        float bv=(n1-.5)*1.6;ca=mix(ca,vec3(.125,.115,.100)*(.7+d),(1.-smoothstep(-.1,1.7,vW.y+bv)));ca=mix(ca,vec3(.050,.052,.030),(1.-smoothstep(-.9,.0,vW.y+bv*.4)));a=mix(a,ca,ro);
        float vg=smoothstep(.62,.84,M.y+d*.25)*smoothstep(.36,.50,n1*.55+fbm(vW.xz*.09)*.45)*smoothstep(3.,8.,vW.y);a=mix(a,mq*(.8+.5*n1),vg*.92*ro);mo4=max(mo4,ro*(1.-smoothstep(-.9,.1,vW.y))*.35);}
    }else if(D==5&&uMont>.5){float ci;a=mix(g,vec3(.135,.122,.046)*(.6+.75*n2),.16+.42*smoothstep(.42,.66,n3*.6+n1*.4));vec3 b=montagne(vW,N,ci);
#ifdef PERSO
      a=mix(a,b,max(smoothstep(0.,36.,length(q)-uFlat+n1*16.),smoothstep(.90,.76,vN.y)*smoothstep(-2.,4.,length(q)-uFlat)));vec4 kP=textureLod(uMas,uvM(vW.xz),0.);float nu=smoothstep(.25,.75,kP.g+(n1-.5)*.35),ri=smoothstep(.12,.62,kP.b+(n1-.5)*.30);
      a=mix(a,mix(vec3(.150,.112,.074),vec3(.245,.215,.172),n2)*(.75+.5*n1),nu*.80);vec3 gv=mix(vec3(.190,.165,.125),vec3(.335,.300,.240),n2)*(.70+.55*vn(vW.xz*7.));a=mix(a,mix(gv,vec3(.085,.080,.058)*(.7+.6*n1),smoothstep(.93,1.,kP.b)*.55),ri*.92);mo4=smoothstep(.72,.99,kP.b)*.45;
#else
      a=mix(a,b,smoothstep(12.,60.,r+n1*20.));
#endif
      ao*=ci;om=ombreM(vW,h21(gl_FragCoord.xy));
    }else if(D==5){float al=smoothstep(60.,240.,vW.y+n3*90.),pe=1.-smoothstep(.62,.86,N.y);vec3 roc=vec3(.21,.20,.20)*(.6+.8*fbm(vW.xz*.03+vW.y*.02));
      vec3 alp=mix(vec3(.06,.10,.028),vec3(.030,.052,.026),smoothstep(40.,110.,r)*smoothstep(.40,.55,n3+.2*n1));a=mix(a,alp*(.7+.6*n2),smoothstep(20.,50.,r));
      a=mix(a,roc,max(al,pe*smoothstep(120.,260.,r)));a=mix(a,vec3(.86,.89,.95),smoothstep(185.,275.,vW.y+n3*120.-pe*110.));
    }else if(D==6){float px=length(uEye-vW)*uFv/uRes.y,bo=smoothstep(5.,24.,r+n1*16.);vec3 hu=mix(vec3(.052,.036,.021),vec3(.030,.024,.014),n1)*(.7+.6*n2);
      a=mix(mix(g,vec3(.115,.105,.040)*(.6+.75*n2),.15+.35*smoothstep(.45,.62,n1)),hu,bo);vec4 li=litiere(vW.xz,mix(.05,.93,bo)*(.62+.55*smoothstep(.30,.62,n1)),px,N);a=mix(a,li.rgb*(.72+.5*n1),li.a);
      a=mix(a,mix(vec3(.030,.052,.012),vec3(.072,.100,.024),n2)*(.75+.5*vn(vW.xz*23.)*(1.-smoothstep(.01,.05,px))),bo*smoothstep(.53,.61,fbm(vW.xz*.19+9.)+.10*(n2-.5))*.92);
      a=mix(a,vec3(.030,.044,.017)*(.6+.8*n1),smoothstep(90.,220.,r));
      // au-delà de la carte d'ombre, le couvert ne laisse passer que des taches de soleil
      om=mix(1.,.10+.75*smoothstep(.50,.66,fbm(vW.xz*.33+3.)),smoothstep(26.,52.,r));
    }else if(D==7){float v=smoothstep(uFlat-10.,uFlat-7.,length(q));vec3 te=vec3(.235,.150,.090)*(.7+.6*n2);a=mix(a,mix(te,g,.35*smoothstep(.45,.6,n1)),v*(1.-smoothstep(120.,190.,r)));}
#endif
#ifdef PRAIRIE
    zH=max(zH,zoneH(vW.xz));if(zH>.003){vec3 nH=normalize(vN);float oH=vM.y,bu=D<2?smoothstep(.47,.56,n3+.10*n1)*smoothstep(55.,120.,r)*(1.-.75*smoothstep(250.,600.,r)):0.;vec3 aH=prairie(vW,nH,oH,tap,tc,pc,length(uEye-vW)*uFv/uRes.y),cb=vec3(.035,.050,.022)*(.7+.6*n1);
      a=mix(a,mix(aH,cb,bu),zH);tc=mix(tc,cb,bu);N=normalize(mix(N,nH,zH));ao=mix(ao,oH,zH);pc=mix(1.,pc,zH);tap*=zH;mo4*=1.-zH;
#ifdef RUE
      em4=mix(a,tc,tap)*vec3(1.,.66,.34)*uLamp*halo(q)*1.7;
#endif
    }
#endif
    vec2 f=(vW.xz-uFb.xy)/uFb.zw;if(f.x>0.&&f.y>0.&&f.x<1.&&f.y<1.)ao*=1.-.45*textureLod(uFoot,f,3.).r;
  }else
#endif
  {if(uMirror<.5&&h21(gl_FragCoord.xy)<max(vDc,uBat))discard;a=pow(clamp(vC,0.,1.),vec3(2.2));
#ifdef TRONC
    ao=clamp(ao,0.,1.);
#endif
#ifdef NATURE
    if(uNaO>.5&&vM.x>9.42&&vM.x<9.48)a=pierre(vQ,qx,qy,N,vC,roN);else
#endif
    if(vM.x>6.55&&vM.x<6.75){if(dot(N,V)<0.)N=-N;feu=1.;} // palme, lame, pétale : bpo-flore.js
    else if(vM.x<6.5){float r;
#if defined(NATURE) && QUAL>0
      if(uNaO>.5){vec3 b=a;a=ecorce(vM.x,vQ,qx,qy,N,a,roN)*1.05;r=.62*dot(a,vec3(1))/max(dot(b,vec3(1)),.001);}else
#endif
      {r=fbm(vec2(atan(N.z,N.x)*5.,vW.y*2.6))+.3*vn(vW.xy*17.);a*=.45+.95*r;}if(uDec>5.5&&uDec<6.5)a=mix(a,vec3(.040,.060,.016)*(.6+.9*r),.75*smoothstep(.40,.62,fbm(vW.xz*1.7+vW.y*.55)+.22*N.y-.16*N.z-.012*max(vW.y,0.)));}
    else if(vM.x>9.18&&(vM.x<9.23||vM.x>9.28&&vM.x<9.37))a=vec3(.030,.036,.045); // vitre, le temps que FS_BAT soit prêt
    else if(vM.x<7.5){ // façade : travées et étages, vitrage qui reflète le ciel, fenêtres allumées le soir
      float h=abs(N.x)>abs(N.z)?vW.z:vW.x;vec2 g=vec2(h/2.7,(vW.y-.25)/3.05),id=floor(g),f=fract(g);float w=clamp((fwidth(h)+fwidth(vW.y))*.5,0.,.4);
      a*=.90+.14*fbm(vec2(h,vW.y)*.7);vec2 e=smoothstep(vec2(.24-w*.4,.20-w*.3),vec2(.26+w*.4,.22+w*.3),f)*smoothstep(vec2(.24-w*.4,.17-w*.3),vec2(.26+w*.4,.19+w*.3),1.-f);
      float ou=e.x*e.y;float cad=ou*(1.-smoothstep(.03,.05+w,abs(f.x-.5)))*.0;a*=1.-.22*smoothstep(.94,.97,f.y);
      vec3 R=reflect(-V,N);R.y=abs(R.y)+.05;float fr=.12+.8*pow(1.-max(dot(N,V),0.),4.);vec3 vit=skyBase(normalize(R))*fr+vec3(.010,.012,.016);
      float al=step(.52,h21(id+floor(vC.rg*97.)));vit+=vec3(1.,.60,.28)*al*uLamp*(.55+.7*h21(id+3.));
      float s2=1.;vec3 c0=a*(uSunC*max(dot(N,uSun),0.)/3.1416+ambient(N)*mix(.62,1.,smoothstep(0.,6.,vW.y)));c0=mix(c0,vit,ou);o=vec4(fog(c0,vW),1.);return;}
    else if(vM.x<8.5){float u=abs(N.x)>abs(N.z)?vW.z:vW.x;a*=(.72+.42*vn(vec2(u*5.,vW.y*7.)))*(.80+.20*smoothstep(.1,.5,abs(fract(u*4.5)-.5)));}}
  float sh=ombre(vW,N,10,18)*om;
#if PLUIE
  vec2 eau=vM.x<5.5?mouille(vW,N,.5):vec2(uMo*.7,0.);if(dur<.5)eau.y=0.;a*=mix(1.,dur>.5?.55:.66,max(eau.x,eau.y));
#endif
#if QUAL>0
  vec4 ind=indirect(vW);ao*=ind.a;
#else
  vec4 ind=vec4(0);
#endif
#ifdef PRAIRIE
  vec3 c=a*(uSunC*max(dot(N,uSun),0.)*sh*pc/3.1416+ambient(N)*ao+ind.rgb+lamps(vW,N));if(tap>.004)c=mix(c,lumHerbe(tc,normalize(vN),V,.10,sh,.75,.8,1.)+tc*lamps(vW,N),tap);c+=em4;
#else
  vec3 c=a*(uSunC*max(dot(N,uSun),0.)*sh/3.1416+ambient(N)*ao+ind.rgb+lamps(vW,N))+em4;
  if(feu>.5){float dl=dot(N,uSun),tr=pow(max(dot(-V,uSun),0.),5.);c+=a*(uSunC*sh*vec3(1.1,.98,.45)*(.16*max(-dl,0.)+.05+.30*tr)*ao+ambient(-N)*.28*ao);vec3 H=normalize(uSun+V);c+=uSunC*sh*ao*pow(max(dot(N,H),0.),22.)*step(0.,dl)*.030;}
#endif
#ifdef NATURE
  if(roN>0.){
#if PLUIE
    roN=mix(roN,.38,uMo*.8);
#endif
    float nl=max(dot(N,uSun),0.),r2=roN*roN;vec3 H=normalize(uSun+V);float nh=max(dot(N,H),0.),lh=max(dot(uSun,H),.1),d=nh*nh*(r2*r2-1.)+1.;c+=uSunC*sh*nl*min(.04*r2*r2/(12.566*d*d*lh*lh*(roN+.5)),1.)+skyBase(normalize(vec3(reflect(-V,N).x,abs(reflect(-V,N).y)+.05,reflect(-V,N).z)))*ao*(1.-roN)*(.03+.25*pow(1.-max(dot(N,V),0.),5.));} // reflet du soleil et du ciel selon la rugosité mesurée
#endif
  if(mo4>.004){vec3 R4=reflect(-V,N);R4.y=abs(R4.y)+.02;float f4=.02+.75*pow(1.-max(dot(N,V),0.),5.);c=mix(c,skyBase(normalize(R4)),f4*mo4)+uSunC*sh*pow(max(dot(N,normalize(uSun+V)),0.),180.)*.55*mo4;} // sable mouillé
#if PLUIE
  if(dur>.5)c=film(c,vW,N,V,eau,ao,sh);
#endif
  o=vec4(fog(c,vW),1.);}`;
/* bâtiments des quartiers : programme à part, préparé seulement en URBAIN et RÉSIDENTIEL (progBat) */
const FS_BAT = LIB+SHADOW+`
in vec3 vW,vN,vC;in vec2 vM;uniform vec2 uRes;out vec4 o;
// bâtiments : matières des murs et des toits, vitrages avec pièce derrière. Même calcul dans bpo-raytrace.js.
vec3 murs(int s,vec3 a,vec3 w,inout vec3 N,float px){vec3 T=abs(N.y)>.9?vec3(1,0,0):normalize(vec3(N.z,0.,-N.x));float h=dot(w,T),y=w.y,fi=1.-smoothstep(.004,.03,px),mo=1.-smoothstep(.015,.09,px);
  if(s<9&&s!=5&&s!=8){a*=.88+.20*fbm(vec2(h,y)*.5+w.xz*.05);a*=1.-.13*smoothstep(.45,.80,vn(vec2(h*2.1,y*.13)))*smoothstep(.3,.6,vn(vec2(h*.3,y*.2)+7.));a*=1.-.26*exp(-y*1.5)*(.4+vn(vec2(h*1.3,2.)));}
  if(s==1){float e=vn(vec2(h,y)*38.);a*=1.+(e-.5)*.12*fi;}
  else if(s==2){float r=floor(y/.42),u=h/1.05+.5*mod(r,2.);vec2 f=vec2(fract(u)*1.05,fract(y/.42)*.42);float id=h21(vec2(floor(u),r)),j=min(min(f.x,1.05-f.x),min(f.y,.42-f.y));a*=1.+(id-.5)*.16*mo;a*=1.-.42*(1.-smoothstep(.006,.014+px,j))*mo;a*=1.+(vn(vec2(h,y)*21.)-.5)*.14*fi;}
  else if(s==3){float r=floor(y/.075),u=h/.23+.5*mod(r,2.);vec2 f=vec2(fract(u)*.23,fract(y/.075)*.075);float id=h21(vec2(floor(u),r)),j=min(min(f.x,.23-f.x),min(f.y,.075-f.y));float m2=1.-smoothstep(.012,.05,px);a*=1.+(id-.5)*.46*m2;a=mix(a,vec3(.42,.38,.33),.75*(1.-smoothstep(.004,.008+px,j))*m2+.10*(1.-m2));}
  else if(s==5){float f=abs(fract(y/.062)-.5)*2.;a*=mix(.80,.52+.56*f,1.-smoothstep(.012,.04,px));}
  else if(s==8){float u=h/.135,f=min(fract(u),1.-fract(u))*.135;a*=1.+(h21(vec2(floor(u),3.))-.5)*.34*mo;a*=.86+.28*vn(vec2(h*40.,y*1.6));a*=1.-.6*(1.-smoothstep(.004,.009+px,f))*mo;}
  else if(s==9){vec2 q=w.xz/vec2(.42,.28);q.x+=.5*mod(floor(q.y),2.);vec2 f=abs(fract(q)-.5);a*=1.+(h21(floor(q))-.5)*.30*mo;a*=1.-.35*smoothstep(.45,.49,max(f.x,f.y))*mo;a*=.86+.28*fbm(w.xz*1.3);}
  return a;}
vec3 toits(int s,vec3 a,vec3 w,inout vec3 N,float px){vec3 T=normalize(vec3(N.z+1e-5,0.,-N.x)),S=normalize(cross(N,T));float h=dot(w,T),l=dot(w,S),mo=1.-smoothstep(.02,.11,px);a*=.84+.30*fbm(vec2(h,l)*.45);
  if(s==1){float u=h/.215,r=l/.34;vec2 id=floor(vec2(u,r));float f=fract(u)-.5,g=fract(r);a*=1.+(h21(id)-.5)*.50*mo;a=mix(a,vec3(.27,.22,.16),.42*smoothstep(.35,.85,fbm(vec2(h,l)*1.7)));a*=mix(.86,(.50+.62*cos(f*3.1))*(.72+.28*smoothstep(0.,.22,min(g,1.-g))),mo);N=normalize(N+T*f*1.15*mo);}
  else if(s==2){float r=floor(l/.17),u=h/.23+.5*mod(r,2.);float g=fract(l/.17),f=min(fract(u),1.-fract(u));a*=1.+(h21(vec2(floor(u),r))-.5)*.42*mo;a*=1.-.40*(1.-smoothstep(.02,.10,min(g,f)))*mo;}
  else{float f=abs(fract(h/.62)-.5)*.62;a*=.92+.16*vn(vec2(h*3.,l*.35));a*=1.+.35*(1.-smoothstep(.012,.025+px,f))*mo-.35*smoothstep(.02,.03,f)*(1.-smoothstep(.04,.06+px,f))*mo;}
  return a;}
vec3 piece(int s,vec2 uv,float se,vec3 w,vec3 N,vec3 V){float a1=fract(se*17.3),a2=fract(se*61.7),a3=fract(se*139.1);bool bo=s==7;vec2 di=bo?vec2(3.4,2.5):vec2(1.2,2.);vec3 T=vec3(N.z,0.,-N.x),r=vec3(-dot(V,T),-V.y,max(dot(V,N),.06));r.xy+=vec2(1e-4);
  vec3 p=vec3(uv*di,0.),hi=vec3(di.x+.7+a2,di.y+.35,bo?3.4:2.4+2.4*a3),lo=vec3(-.7-a1,bo?-.42:-.75,-9.),t3=max((lo-p)/r,(hi-p)/r);float t=min(t3.x,min(t3.y,t3.z));vec3 q=p+r*t,mu=mix(vec3(.62,.57,.49),vec3(.46,.50,.50),step(.6,a1));
  vec3 c=t3.y<=t?(r.y>0.?vec3(.74,.73,.70):vec3(.27,.17,.095)):t3.z<=t?mu:mu*.82;
  if(t3.z<=t){vec2 g=q.xy-vec2(di.x*(.2+.5*a2),bo?.2:.35);if(bo&&a1>.35){vec2 k=q.xy*vec2(5.5+3.*a3,2.1),id=floor(k),f=fract(k);float e1=h21(id+a1*50.),e2=h21(id+9.);vec3 pr=mix(mix(vec3(.50,.36,.22),vec3(.22,.27,.30),step(.55,e1)),mix(vec3(.62,.57,.47),vec3(.42,.13,.09),step(.72,e2)),step(.5,e2))*(.55+.6*h21(id+4.));c=mix(vec3(.30,.215,.14)*(.75+.3*f.y),pr,step(.10,f.x)*step(f.x,.90)*step(.07,f.y)*step(f.y,.30+.55*h21(id+17.))*step(.16,h21(id+31.)));c=mix(c,vec3(.46,.34,.22),step(f.y,.07));}else if(bo){vec2 e=abs(fract(q.xy*vec2(.8,.55)+vec2(a2,.2))-.5);c=mix(c,vec3(.16,.15,.15)+.35*vec3(a3,a2,a1*2.)*.7,step(e.x,.26)*step(e.y,.27));}
    else{c=mix(c,mix(vec3(.20,.13,.08),vec3(.17,.20,.24),a3),step(abs(g.x),.75)*step(g.y,.15+.3*a1));vec2 e=abs(g-vec2(.1,1.));c=mix(c,vec3(.12+.4*a3,.22,.28),step(e.x,.32)*step(e.y,.24));}}
  vec3 ja=ambient(N),nu=vec3(1.,.63,.33)*uLamp;vec3 L=ja*(bo?.62:.42)*exp(-q.z*.50)+(bo?vec3(.10,.085,.065)*(1.-uLamp)*3.+nu*1.15:nu*step(.46,a2)*(.45+.75*a3))*(.65+.35*clamp(q.y/di.y,0.,1.));c*=L;
  vec3 lv=ja*.42+uSunC*max(dot(N,uSun),0.)*.10+nu*step(.46,a2)*.42;
  if(!bo){float wv=.10+.24*a3,m=step(.34,a1)*max(1.-smoothstep(wv-.01,wv+.01,uv.x),smoothstep(1.-wv-.01,1.-wv+.01,uv.x));c=mix(c,vec3(.78,.75,.69)*(.76+.20*sin(uv.x*88.+sin(uv.y*3.)*1.2))*lv,m*.94);float dr=step(.70,a2)*(.12+.55*a1);c=mix(c,vec3(.74,.72,.66)*(.90+.10*sin(uv.y*170.))*lv,smoothstep(1.-dr,1.-dr+.006,uv.y));}
  return c;}
vec3 vitrage(int s,vec2 uv,float se,vec3 w,vec3 N,vec3 V){vec3 c=piece(s,uv,se,w,N,V),R=reflect(-V,normalize(N+vec3(.012,.010,.012)*(vec3(h21(vec2(se,1.)),h21(vec2(se,2.)),h21(vec2(se,3.)))-.5)*2.));float F=.10+.86*pow(1.-max(dot(N,V),0.),4.5),az=atan(R.z,R.x)*9.;
  float bat=smoothstep(-.02,.02,R.y-.20-.13*h21(vec2(floor(az),4.))-.0006*w.y);vec3 vi=vec3(.40,.36,.30)*(ambient(-N)*.55+uSunC*.055)*(.62+.38*step(.35,fract(az*4.))*step(.3,fract(R.y*26.)));
  vec3 re=mix(vi,skyBase(normalize(vec3(R.x,abs(R.y)+.03,R.z))),bat);return c*(1.-F)+re*F;}
void main(){if(uMirror>.5?vW.y<uWy:h21(gl_FragCoord.xy)<uBat)discard;vec3 N=normalize(vN),V=normalize(uEye-vW),a=pow(vC,vec3(2.2)),em=vec3(0);float ao=vM.y,px=length(uEye-vW)*uFv/uRes.y/max(.25,abs(dot(N,V)));int s=int(fract(vM.x)*20.+.5);
  if(vM.x<8.5){if(s==4)em=vec3(1.,.70,.38)*uLamp*5.;else a=toits(s,a,vW,N,px);}
  else if(s==4||s==6||s==7){vec2 u=clamp(vC.rg,0.,1.);float ou=1.;a=vec3(0);if(s==6){vec2 w=fwidth(u)*.7+.002,e=smoothstep(vec2(.07,.045)-w,vec2(.07,.045)+w,min(u,1.-u));ou=e.x*e.y*smoothstep(.028-w.x,.028+w.x,abs(u.x-.5));a=vec3(.70,.69,.66)*(1.-ou);}em=vitrage(s,u,vC.b,vW,N,V)*ou;}
  else if(s>0)a=murs(s,a,vW,N,px);
#if PLUIE
  a*=1.-.24*uMo;
#endif
#if QUAL>0
  vec4 ind=indirect(vW);ao*=ind.a;
#else
  vec4 ind=vec4(0);
#endif
  o=vec4(fog(a*(uSunC*max(dot(N,uSun),0.)*ombre(vW,N,10,18)/3.1416+ambient(N)*ao+ind.rgb+lamps(vW,N))+em,vW),1.);}`;
const FS_EAU = LIB+SHADOW+`
in vec3 vW,vC;uniform sampler2D uRef,uScn;uniform vec2 uRes;uniform float uRefOn;out vec4 o;
vec2 grad(vec2 p){vec2 g=vec2(0);
  for(int i=0;i<5;i++){float f=float(i),a=f*2.1+.6,k=2.1*pow(1.62,f);vec2 d=vec2(cos(a),sin(a));vec2 q=p+.25*vec2(vn(p*1.3+f),vn(p*1.3+f+8.));g+=d*cos(dot(q,d)*k+uTe*(.7+.32*f))*.012;}
  g+=vec2(.8,.6)*cos(dot(p,vec2(.8,.6))*1.15+uTe*.95)*.011+vec2(-.5,.86)*cos(dot(p,vec2(-.5,.86))*.8-uTe*.7)*.009;
  return (g+(vec2(vn(p*9.+uTe*.9),vn(p*9.+5.-uTe*.8))-.5)*.022)*(.12+uEau*(1.6+2.6*uEau));}
void main(){vec3 V=normalize(uEye-vW);float far=length(uEye-vW);vec2 g=grad(vW.xz)/(1.+far*.016);vec3 N=normalize(vec3(-g.x,1.,-g.y));if(uSous.x>.5&&V.y<0.){o=vec4(voileEau(dessous(-V,N,vW.xz),vW),1.);return;}
  vec2 s=gl_FragCoord.xy/uRes;vec3 b=textureLod(uScn,clamp(s+g*vec2(.35,.5)/(1.+far*.08),.002,.998),0.).rgb;
  vec3 r=reflect(-V,N);r.y=abs(r.y);vec3 rf=uRefOn>.5?textureLod(uRef,clamp(s+g*vec2(.55,.9),.002,.998),0.).rgb:sky(r);rf=min(rf,vec3(14.));
  float fr=.02+.98*pow(1.-max(dot(N,V),0.),5.);vec3 c=mix(b*.96,rf,clamp(fr,0.,1.));
  vec3 H=normalize(uSun+V);c+=uSunC*shadow(vW,vec3(0,1,0))*pow(max(dot(N,H),0.),1400.)*9.*(fr+.05);o=vec4(fog(c,vW),1.);}`;

const VS_VEG = LIB+`
layout(location=4)in vec4 ia;layout(location=5)in vec2 ib;uniform float uG;
layout(location=0)in vec2 q;layout(location=1)in vec4 cs;layout(location=2)in vec4 nr;layout(location=3)in vec4 tk;
uniform vec3 uR,uU;out vec3 vW,vN,vC;out vec3 vT;out float vDc;flat out float vCo;out float vOm;flat out vec3 vX,vY;flat out vec2 vTy;
// graminées : point à la distance h du pied, incliné par la rafale qui passe ; longueur gardée, pied fixe
vec3 penche(vec2 q,float h,float g){float ra=.5+.32*sin(uTv*.55-q.x*.11-q.y*.07)+.18*sin(uTv*1.27-q.x*.23+q.y*.05);
  vec2 d=uVent*(vec2(.92,.38)*(ra*.36+.05*sin(uTv*3.1+g))+vec2(.7,-.5)*sin(uTv*2.1+q.x*.9+q.y*.7+g*.35)*.09*(.4+ra));float f=1./sqrt(1.+dot(d,d));return vec3(d.x*f,f-1.,d.y*f)*h;}
void main(){vOm=1.;vCo=0.;float fo=length(ib);vec2 rt=ib/max(fo,.001);vDc=1.-clamp(fo,0.,1.);float ce=floor(tk.w);bool br=ce>3.5&&ce<4.5,he=br||(ce>5.5&&ce<6.5&&nr.y>.999);float an=nr.w+(he?0.:uVent*.30*sin(uTv*2.6+nr.w*11.));float s=sin(an),k=cos(an);vec2 r=mat2(k,s,-s,k)*q*cs.w*abs(ia.w)*uG;
  vec3 c=cs.xyz*abs(ia.w);c=vec3(rt.x*c.x+rt.y*c.z,c.y,-rt.y*c.x+rt.x*c.z)+ia.xyz;float HH=max(c.y-ia.y,0.);if(!he){c.xz+=souffle(c.xz,HH)+uVent*vec2(sin(uTv*4.1+c.x*2.3+c.y*3.1),cos(uTv*3.6+c.z*2.7+c.y*2.2))*.035*min(HH*.6,1.);r*=1.+.05*uVent*sin(uTv*3.+nr.w*9.);}
  vW=c+uR*r.x+uU*r.y;if(he)vW+=penche(ia.xz,br?(q.y+1.)*cs.w*abs(ia.w)*uG:HH,nr.w*11.);vN=vec3(rt.x*nr.x+rt.y*nr.z,nr.y,-rt.y*nr.x+rt.x*nr.z);vC=tk.rgb;vT=vec3((vec2(q.x,-q.y)*.5+.5+vec2(mod(ce,4.),floor(ce/4.)))*.25,fract(tk.w));vTy=vec2(ce,cs.w*abs(ia.w)*uG);vX=uR*k+uU*s;vY=uU*k-uR*s;
  if((ce>6.5&&ce<7.5)||ce>13.5){vCo=1.;vec2 e=vec2(dot(vN,uR),dot(vN,uU));float l=length(e);e=l>.02?e/l:vec2(.3,-.95);float t=cs.w*abs(ia.w)*min(uG,uDec>5.5?1.6:9.),al=t*max(l,.42),ac=t*.62*(e.x<0.?-1.:1.);
    vW=c+uR*(e.x*q.x*al-e.y*q.y*ac)+uU*(e.y*q.x*al+e.x*q.y*ac);vN=normalize(vec3(vN.x*.62,.62,vN.z*.62));vX=uR*e.x+uU*e.y;vY=(uU*e.x-uR*e.y)*sign(ac);}
  vec3 z=vW;if(uMirror>.5)z.y=2.*uWy-z.y;gl_Position=uVP*vec4(z,1.);}`;
/* feuille : pente et nervures lues dans feuillage(), deux faces, lumière qui la traverse, cuticule. FS_SAP : arbres-images, sans pente (rouge et vert mêlés) */
const FS_VEG = LIB+SHADOW+`
in vec3 vW,vN,vC,vT;in float vDc;flat in float vCo;in float vOm;uniform sampler2D uTex;uniform float uA2C;out vec4 o;
#ifdef SAP
in float vSo;
#endif
#ifndef SAP
flat in vec3 vX,vY;flat in vec2 vTy; // case ; demi-taille de la carte
float bombe(vec2 u){u=fract(u*4.)*2.-1.;return 1.-dot(u,u);}
#endif
void main(){if(uMirror<.5&&vDc>.01&&h21(gl_FragCoord.xy)<vDc)discard;vec2 T=vec2(textureSize(uTex,0)),dx=dFdx(vT.xy)*T,dy=dFdy(vT.xy)*T;float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
  vec4 tx=texture(uTex,vT.xy);
#ifdef SAP
  float a=tx.r*(1.+min(lod,4.)*.17),gg=clamp(tx.g/max(tx.r,.2),0.,1.);
#else
  float a=tx.r,gg=tx.g;
#endif
  a=uA2C>.5?clamp((a-.42)/max(fwidth(a),.0001)+.5,0.,1.):step(.42,a);if(a<.05||(uMirror>.5&&vW.y<uWy))discard;
  vec3 N=normalize(vN),V=normalize(uEye-vW),K=pow(vC,vec3(2.2)),al=K*(.34+1.0*gg);float ao=vT.z*1.05+.05,sh=
#ifndef SAP
  // chaque feuille à sa profondeur, la carte bombée : l'ombre reçue suit les feuilles, sans la coupure droite de deux cartes planes qui se croisent
  shadow(vW+(V*((textureLod(uTex,vT.xy,min(lod+3.,5.)).g-.55)*1.3+.5*bombe(vT.xy))+uSun*.42)*min(vTy.y,.8),N*3.)*vOm*mix(.62,1.08,smoothstep(.15,.85,vT.z));ao*=mix(.74,1.18,gg);
#elif defined(PERSO)
  vOm;
#else
  shadow(vW,N*3.)*vOm;
#endif
  bool coni=vCo>.5&&vCo<1.5;float br=0.;vec3 tv=vec3(1.);
#ifdef SAP
  if(vCo>1.5){if(gg<.14){al=vCo<2.5?vec3(.150,.140,.120):vCo<3.5?vec3(.070,.050,.036):vCo<4.5?vec3(.27,.255,.225):vec3(.135,.095,.068);al*=(.45+7.*gg)*(.62+.7*vn(vec2((vW.x+vW.z)*7.,vW.y*1.3)))*(.8+.4*vn(vec2(vW.x+vW.z,vW.y*.4)*3.));ao*=.45;sh*=.28;}else al=K*(.34+clamp((gg-.2)*1.25,0.,1.));}
  // le feuillage se fait de l'ombre : clair vers le soleil et au bord des touffes, sombre ailleurs
  if(coni||gg>=.14){float gc=coni?min(1.,gg*2.1):vCo>7.5?min(1.,gg*1.5):gg,lo=max(smoothstep(45.,170.,length(uEye-vW)),uDec>5.5?.65:0.);sh*=mix(.15+.17*lo,1.,smoothstep(0.,.6,gc+.50*vSo+.16*lo-(vCo>7.5?-.12:vCo>4.5?.30:coni?.33:.42)));ao*=mix(vCo>7.5?.70:.42,.80,gc)*(1.+.35*lo);al*=mix(vec3(.80,.93,1.12),vec3(1.03,1.,.86),gc);}
#else
  // de l'ombre bleutée du dessous au vert jeune et jaune du bout ; sous .12, le bois du rameau ou le coeur de la fleur
  float ty=vTy.x;bool fleur=ty>4.5&&ty<5.5;float bois=1.-smoothstep(.10,.155,gg);bool aig=ty<.5||ty>2.5&&ty<3.5||ty>5.5&&ty<7.5||ty>11.5&&ty<12.5;al*=fleur?vec3(.80):aig?mix(vec3(.80,.92,1.10),vec3(1.02,1.,.86),gg):mix(vec3(.80,.92,1.18),vec3(1.05,1.,.80),gg);al=mix(al,fleur?vec3(.60,.38,.05):vec3(.088,.064,.046),bois);
  vec2 p=tx.ba*2.-1.;vec3 D=vX*p.x-vY*p.y;N=normalize(N+D*.95);tv=vec3(.45+1.0*gg)*(1.-bois);
  br=(ty>10.5&&ty<11.5?1.:ty>7.5&&ty<13.5||ty>.5&&ty<2.5?.62:fleur?.12:.25)/(1.+lod*lod*.35)*(1.-bois);
#endif
  float dl=dot(N,uSun),d=max(dl*.7+.3,0.),tr=pow(max(dot(-V,uSun),0.),5.);
  vec3 c=al*(uSunC*sh*(d/3.1416*1.15+(coni?vec3(.80,.85,.35)*(tr*.16+.025):vec3(1.1,.95,.35)*(tr*.55+.07+.10*max(-dl,0.)))*tv*ao)+(ambient(N)+ambient(-N)*(coni?vec3(.10):vec3(.30,.32,.20)))*ao+lamps(vW,N)*.6);
#ifndef SAP
  // cuticule : reflet du soleil, étalé, et un peu de ciel en lumière rasante
  if(br>.02){vec3 H=normalize(uSun+V);float e=mix(12.,30.,br);c+=uSunC*sh*ao*pow(max(dot(N,H),0.),e)*step(0.,dl)*(e+2.)*.0042*br;c+=ambient(reflect(-V,N))*ao*br*(.03+.20*pow(1.-max(dot(N,V),0.),5.));}
#endif
  o=vec4(fog(c,vW),a);}`;
const FS_SAP = FS_VEG.replace('#version 300 es', '#version 300 es\n#define SAP');
// conifères vus de loin : une image de l'épicéa par arbre, éclairée comme un volume
const VS_SAP = LIB+`
layout(location=0)in vec2 q;layout(location=4)in vec4 ia;layout(location=5)in vec2 ib;uniform vec3 uR,uU;uniform float uOmb;out vec3 vW,vN,vC,vT;out float vDc,vOm,vSo;flat out float vCo;
void main(){float H=ia.w;vec3 b=ia.xyz,d=normalize(vec3(uR.x,0.,uR.z)),y=normalize(vec3(0.,1.,0.)+uU*.35),f=normalize(uEye-b);vSo=.75*(dot(d,uSun)*q.x+dot(f,uSun))+uSun.y*(-.04+.85*q.y)+.8*max(.89-uSun.y,0.);vCo=uDec<4.5?5.+ib.x:uDec>5.5&&ib.x<2.5?2.+ib.x:1.;vDc=0.;
  vW=b+d*q.x*H*(uDec<4.5?.47:.25)*(ib.y>1.?-1.:1.)+y*(q.y*.5+.5)*H;vW.xz+=souffle(b.xz,(q.y*.5+.5)*H);vN=normalize(d*q.x*.8+vec3(0.,.42+.15*q.y,0.)+f*.42);float t=fract(ib.y);vC=(vCo<1.5?vec3(.215,.262,.158):vCo<2.5?vec3(.265,.315,.165):vCo<3.5?vec3(.255,.295,.155):vCo<4.5?vec3(.31,.355,.20):vCo<5.5?vec3(.245,.295,.155):vCo<7.5?vec3(.295,.340,.185):vec3(.215,.262,.135))*mix(vec3(.80,.86,.92),vec3(1.16,1.08,.95),t);vT=vec3((q.x*.5+.5+ib.x)*.25,.5-.5*q.y,.86);
  vOm=uOmb>.5?1.:ombreM(b+vec3(0.,H*.6,0.),0.);vec3 z=vW;if(uMirror>.5)z.y=2.*uWy-z.y;gl_Position=uVP*vec4(z,1.);
  if(uOmb<.5&&uMirror<.5&&(devant(b+vec3(0.,H*.5,0.))||devant(b)||devant(b+vec3(0.,H,0.))))gl_Position=vec4(2.,2.,2.,1.);}`;
const VS_TRV = LIB+`
layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 c;layout(location=3)in vec2 m;layout(location=4)in vec4 ia;layout(location=5)in vec2 ib;out vec3 vW,vQ;centroid out vec3 vN,vC;centroid out vec2 vM;out float vDc;uniform vec2 uRes;
vec3 tr(vec3 v){vec2 r=ib/max(length(ib),.001);return vec3(r.x*v.x+r.y*v.z,v.y,-r.y*v.x+r.x*v.z);}
void main(){float fo=length(ib);vec2 rt=ib/max(fo,.001);vDc=1.-clamp(fo,0.,1.);vW=tr(p)*abs(ia.w)+ia.xyz;vQ=vW;vW.xz+=souffle(vW.xz,max(vW.y-ia.y,0.));if(m.x>6.55&&m.x<6.75){float H=abs(ia.w),b=min(length(p.xz)*H,1.6)*min(H*.5,1.);vW+=uVent*.028*b*vec3(sin(uTv*2.3+p.x*9.+p.y*7.+ia.x),.8*sin(uTv*3.1+p.z*11.+p.x*5.+ia.z),cos(uTv*2.0+p.z*8.+p.y*6.));}vN=tr(n);vC=c;vM=m;vec3 q=vW;if(uMirror>.5)q.y=2.*uWy-q.y;gl_Position=uVP*vec4(q,1.);
  /* épines, poils, points (m.y > 1,5 : 2 + dix fois la largeur, bpo-flore.js) : sortis de l'image quand ils passent sous 1,1 à 2,4 points, sinon ils scintillent. La distance est celle de la plante, la même pour les trois sommets. */
  if(m.y>1.5){vM.y=1.;float H=abs(ia.w);vec3 ax=vec3(ia.x,ia.y+clamp(uEye.y-ia.y,0.,H),ia.z);float px=max(length(uEye-ax)-.25*H,.3)*uFv/max(uRes.y,1.),se=1.1+1.3*fract(sin(dot(c+n,vec3(127.1,311.7,74.7)))*43758.5);if((m.y-2.)*.1*H<px*se)gl_Position=vec4(2.,2.,2.,1.);}}`;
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
uniform vec4 uBr;uniform vec2 uBi; // uBr : côté du carré, début et fin de l'effacement, hauteur ; uBi : apparition de la nappe lointaine
out vec3 vW,vC,vN;out float vK;
void main(){float k=q.y;vec2 z=mod(ph.xz*uBr.x-uCam2,uBr.x)-uBr.x*.5+uCam2;float dz=length(z-uCam2);vec3 b=vec3(z.x,relief(z)-.03,z.y);float h=ph.w*uBr.w*(1.-smoothstep(uBr.y,uBr.z,dz))*smoothstep(uBi.x,uBi.y,dz);
#ifdef PERSO
  {vec4 kP=textureLod(uMas,uvM(z),0.),kR=textureLod(uRel,uvM(z),0.);float nP=sqrt(max(0.,1.-dot(kR.yz,kR.yz)));h*=(1.-smoothstep(.08,.30,kP.g))*(1.-smoothstep(.15,.45,kP.b))*smoothstep(.74,.86,nP)*(1.-smoothstep(130.,185.,b.y))*(1.-.75*foretP(z,b.y,nP));}
#endif
  if(uDec<.5||(uDec>3.5&&uDec<6.5))h*=1.+2.1*smoothstep(.42,.72,vn(z*.23+5.)*.7+vn(z*.9)*.3); // décors naturels : plages d'herbe haute ; gazon ras ailleurs
  vec2 f=(z-uFb.xy)/uFb.zw;if(f.x>0.&&f.y>0.&&f.x<1.&&f.y<1.&&textureLod(uFoot,f,0.).r>.3)h=0.;
  vec2 d=vec2(cos(av.x),sin(av.x));float far=length(uEye-b);
  float g=(vn(b.xz*.30-uTv*vec2(.85,.42))*1.25-.12+.16*sin(uTv*5.+b.x*3.+b.z*4.))*(.12+min(uVent,1.5)*1.1);
  vec2 lean=d*av.y*h+vec2(.8,.4)*g*h*.42;
  float w=(av.w>.5?.010:.0065)*(1.+far*.16)*(1.-k*(av.w>.5?.2:.92));
  vec3 p=b+vec3(lean.x*k*k,h*k*(1.-.22*k*av.y),lean.y*k*k)+vec3(-d.y,0.,d.x)*q.x*w;
  if(av.w>.5){p+=vec3(-d.y,0.,d.x)*q.x*.013*smoothstep(.5,.75,k);}
  vW=p;vK=k;vN=normalize(vec3(d.x*.45,1.,d.y*.45));
  vec3 gr=mix(vec3(.075,.115,.024),vec3(.135,.165,.042),av.z),lv=mix(vec3(.085,.115,.055),vec3(.115,.070,.215)*(.5+av.z*.9),smoothstep(.52,.70,k)*step(.22,fract(av.z*7.)));
  if(uDec>3.5&&uDec<4.5)gr=mix(gr,vec3(.200,.172,.072),.25+.65*fract(av.z*7.3));vC=av.w>.5?lv:gr;gl_Position=uVP*vec4(p,1.);vec2 qb=z-uCen;if((uDec>1.5&&uDec<2.5&&carre(qb)>5.6)||(uDec>3.5&&uDec<4.5&&cote(qb)>-7.)||(uDec>5.5&&length(qb)>uFlat-(uDec>6.5?8.:-6.)))h=0.;if(h<=.004)gl_Position=vec4(2.,2.,2.,1.);}`;
const FS_BLADE = LIB+SHADOW+`
in vec3 vW,vC,vN;in float vK;out vec4 o;
void main(){vec3 V=normalize(uEye-vW);float sh=shadow(vW,vec3(0,.6,0)),tr=pow(max(dot(-V,uSun),0.),3.);
  float ao=mix(.62,1.,vK);
  vec3 c=vC*(uSunC*sh*(max(dot(vN,uSun),0.)/3.1416+vec3(1.05,.95,.4)*(.035+tr*.20)*vK)+ambient(vN)*ao+lamps(vW,vN));
  o=vec4(fog(c,vW),1.);}`;
// pluie : filets dans un volume qui suit l'œil, arrêtés par les toits
const VS_PLUIE = LIB+`uniform sampler2DShadow uAbT;uniform mat4 uAb;uniform vec3 uR;out float vA;out vec2 vQ;
void main(){float i=float(gl_InstanceID);vec3 h=vec3(h21(vec2(i,1.3)),h21(vec2(i,7.7)),h21(vec2(i,13.1)));float g=fract(i*.5)<.25?1.:2.6;vec3 B=vec3(9.,8.,9.)*g;
  float v=(7.5+h.x*2.)*g*.75;vec2 inc=vec2(.92,.38)*(.04+uVent*.16);vec3 dir=normalize(vec3(inc.x,-1.,inc.y)),c=uEye+uFwd*B.x*.36;
  vec3 p=h*B+dir*v*uTe*1.35;p=mod(p-c+B*.5,B)-B*.5+c;vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);float L=.34*g*(.7+h.z*.6),D=length(p-uEye);
  vec3 lat=normalize(cross(dir,normalize(p-uEye)));vec3 w=p+dir*L*(q.y-.5)+lat*(q.x-.5)*max(.0022*g,D*.0011);
  vec3 k=(uAb*vec4(p,1.)).xyz*.5+.5;float ok=(any(lessThan(k.xy,vec2(.002)))||any(greaterThan(k.xy,vec2(.998))))?1.:texture(uAbT,vec3(k.xy,k.z-.0002));
  vA=ok*smoothstep(.35,1.1,D)*(1.-smoothstep(B.x*.38,B.x*.52,D))*step(h.y,.15+uPl*.9)*step(.0,p.y);vQ=q;gl_Position=vA>.01?uVP*vec4(w,1.):vec4(2.,2.,2.,1.);}`;
const FS_PLUIE = LIB+`in float vA;in vec2 vQ;out vec4 o;void main(){float a=vA*(1.-abs(vQ.x*2.-1.))*sin(vQ.y*3.1416);o=vec4(uHor*1.15+uZen*.35+vec3(.02)*uLamp,a*.34*(.5+.5*uPl));}`;
const FS_NONE = LIB+`void main(){}`;
const FS_LEAFD = LIB+`in vec3 vT;uniform sampler2D uTex;void main(){if(texture(uTex,vT.xy).r<.4)discard;}`;
const VS_FULL = LIB+`out vec2 v;void main(){v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,.99999,1.);}`;
const FS_SKY = LIB+`in vec2 v;uniform mat4 uIVP;out vec4 o;void main(){vec4 a=uIVP*vec4(v*2.-1.,1.,1.);vec3 d=normalize(a.xyz/a.w-uEye);
  if(uSous.x>.5){o=vec4(d.y>0.?mix(eauVue(d),dessous(d,vec3(0,1,0),uEye.xz),smoothstep(0.,.12,d.y)):eauVue(d),1.);return;}if(uMirror>.5)d.y=-d.y;o=vec4(sky(normalize(vec3(d.x,max(d.y,.0005),d.z))),1.);}`;
const POST = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D a,b,d;uniform vec2 px,sp;uniform float k,ex,st,tm;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
`;
const FS_BRIGHT = POST+`void main(){vec3 s=vec3(0);for(int y=0;y<2;y++)for(int x=0;x<2;x++){vec3 c=min(texture(a,v+(vec2(x,y)-.5)*px).rgb*ex,vec3(24.));float l=max(c.r,max(c.g,c.b));s+=c*smoothstep(.75,2.2,l)/(1.+l*.12);}o=vec4(s*.25,1.);}`;
const FS_DOWN = POST+`void main(){vec3 s=texture(a,v).rgb*4.;for(int i=0;i<4;i++){vec2 e=vec2(i&1,i>>1)*2.-1.;s+=texture(a,v+e*px).rgb*3.;}o=vec4(s/16.,1.);}`;
const FS_NUA = `#version 300 es
precision highp float;precision highp sampler3D;uniform highp sampler3D uB;uniform vec3 uS,uSC,uZe,uHo,uGl;uniform vec2 uDn;uniform float uCote;out vec4 o;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
const float BAS=1000.,HAUT=2300.;
float dens(vec3 p,bool fin){
  float k=(p.y-BAS)/(HAUT-BAS);if(k<0.||k>1.)return 0.;p.xz-=uDn;
  vec4 g=textureLod(uB,p*vec3(1./9200.,1./6400.,1./9200.),0.);float cv=textureLod(uB,vec3(p.x/31000.,.37,p.z/31000.),0.).r;
  float d=g.r*.62+g.g*.38+(cv-.5)*.75-mix(.50,.74,k)-.10*(1.-smoothstep(0.,.10,k));if(d<=0.)return 0.;
  if(fin){vec4 e=textureLod(uB,p/1450.+.31,0.);d-=(1.-e.g)*.085+(1.-e.b)*.05;}
  return max(d,0.);}
void main(){
  vec2 q=gl_FragCoord.xy/uCote*2.-1.;float r2=dot(q,q);if(r2>1.02){o=vec4(0);return;}
  vec3 d=normalize(vec3(2.*q.x,max(1.-r2,.0),2.*q.y));float y=d.y+.035;
  float t0=BAS/y,t1=min(HAUT/y,t0+9000.);const int N=56;float pas=(t1-t0)/float(N),t=t0+pas*h(gl_FragCoord.xy),T=1.;vec3 c=vec3(0);
  vec3 S=normalize(vec3(uS.x,max(uS.y,.06),uS.z));float mu=dot(d,normalize(uS)),ph=.62+.9*pow(max(mu,0.),6.)+1.6*pow(max(mu,0.),40.);
  vec3 sol=uSC*.105+uGl*(.25+.9*pow(max(mu,0.),4.)),haut=uZe*.62+uHo*.36,bas=uHo*.30+uZe*.16;
  for(int i=0;i<N;i++){vec3 p=d*t;p.y=y*t;float a=dens(p,true);
    if(a>0.){float l=0.,s=55.;vec3 w=p;for(int k=0;k<5;k++){w+=S*s;l+=dens(w,k<2)*s;s*=1.75;}
      float ex=a*.052,be=max(exp(-l*.045),.30*exp(-l*.011)),po=1.-.55*exp(-a*34.),e=1.-exp(-ex*pas),k=(p.y-BAS)/(HAUT-BAS);
      c+=T*e*(sol*be*po*ph+mix(bas,haut,k));T*=1.-e;if(T<.015)break;}
    t+=pas;}
  float f=smoothstep(.015,.17,d.y),A=(1.-T)*f; // fondu dans la brume d'horizon
  o=vec4(c*f,A);}`;
const FS_GI = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D uDep,uPrev;uniform mat4 uIVP,uVPp;uniform vec3 uEye;uniform vec2 uNf,uRes;uniform float uPas;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float zz(vec2 u){return textureLod(uDep,u,0.).r;}
vec3 pos(vec2 u,float z){vec4 a=uIVP*vec4(vec3(u,z)*2.-1.,1.);return a.xyz/a.w;}
void main(){
  float z=zz(v);if(z>=.99999){o=vec4(0,0,0,1);return;}
  vec2 px=1./uRes;vec3 P=pos(v,z);
  vec3 xa=pos(v+vec2(px.x,0),zz(v+vec2(px.x,0)))-P,xb=P-pos(v-vec2(px.x,0),zz(v-vec2(px.x,0))),ya=pos(v+vec2(0,px.y),zz(v+vec2(0,px.y)))-P,yb=P-pos(v-vec2(0,px.y),zz(v-vec2(0,px.y)));
  vec3 N=normalize(cross(dot(xa,xa)<dot(xb,xb)?xa:xb,dot(ya,ya)<dot(yb,yb)?ya:yb));
  float D=length(P-uEye),ech=(uVPp*vec4(P,1.)).w,a0=h(gl_FragCoord.xy)*6.283,j=h(gl_FragCoord.yx+17.);
  float occ=0.,wt=0.;vec3 gi=vec3(0);
#if QUAL>1
  const int N0=32;int n=uPas>.5?32:14;
#else
  const int N0=14;int n=uPas>.5?14:9;
#endif
  for(int i=0;i<N0;i++){if(i>=n)break;float k=(float(i)+j)/float(n),R=(i&1)==0?.38:1.7;
    float r=sqrt(k)*R*.97/ech,t=a0+float(i)*2.39996;vec2 u=v+vec2(cos(t)*uRes.y/uRes.x,sin(t))*r;if(any(lessThan(u,vec2(0)))||any(greaterThan(u,vec2(1)))){wt+=1.;continue;}
    float y=zz(u);wt+=1.;if(y>=.99999)continue;vec3 d=pos(u,y)-P;float l=length(d),c=max(dot(N,d)/max(l,1e-4)-.07,0.),f=max(0.,1.-l*l/(R*R*1.3));
    occ+=c*f;
#if QUAL>1
    gi+=min(textureLod(uPrev,u,0.).rgb,vec3(5.))*c*f;
#endif
  }
  float loinf=smoothstep(120.,40.,D);
  o=vec4(gi/wt*3.4*loinf,mix(1.,pow(clamp(1.-occ/wt*3.1,0.,1.),1.25),loinf));}`;
const FS_FLOU = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D a,uDep;uniform vec2 sp,uNf;
float loin(float z){return 2.*uNf.x*uNf.y/(uNf.y+uNf.x-(z*2.-1.)*(uNf.y-uNf.x));}
void main(){float z=loin(textureLod(uDep,v,0.).r),w=0.;vec4 s=vec4(0);for(int i=-4;i<=4;i++){vec2 u=v+sp*float(i);float k=exp(-float(i*i)*.09)*exp(-abs(loin(textureLod(uDep,u,0.).r)-z)/(z*.012+.01));s+=textureLod(a,u,0.)*k;w+=k;}o=s/w;}`;
/* ---- profondeur de champ de la vue (02/01/2027) : le disque de flou d'un objectif mince, comme dans le rendu photo. uLe : x, rayon en points
   de l'image réduite pour un écart de 1 entre les inverses des distances ; y, inverse de la distance nette ; z, rayon au plus.
   Image réduite de moitié avec son rayon (positif derrière le plan net, négatif devant) ; puis le flou de l'arrière et celui de l'avant,
   à part : ce qui est net ne bave pas sur le fond, ce qui est devant déborde sur ce qui est net. ---- */
const LIBF = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D a,b,d,uDep;uniform vec2 uNf,px;uniform vec3 uLe;
float loin(float z){return 2.*uNf.x*uNf.y/(uNf.y+uNf.x-(z*2.-1.)*(uNf.y-uNf.x));}
float disque(float z){return clamp(uLe.x*(uLe.y-1./loin(z)),-uLe.z,uLe.z);}
`;
const FS_FL1 = LIBF+`void main(){ivec2 p=ivec2(gl_FragCoord.xy)*2,m=textureSize(uDep,0)-1;vec3 C[4];float r[4];float n=1e9;
  for(int i=0;i<4;i++){ivec2 q=min(p+ivec2(i&1,i>>1),m);C[i]=min(texelFetch(a,q,0).rgb,vec3(40.));r[i]=disque(texelFetch(uDep,q,0).r);n=min(n,r[i]);}
  vec3 s=vec3(0);float w=0.;for(int i=0;i<4;i++){float k=1.001-smoothstep(.5,2.,r[i]-n);s+=C[i]*k;w+=k;}o=vec4(s/w,n);}`;
/* par carreau, le plus grand rayon de ce qui est devant le plan net : la recherche s'y limite, sinon un petit flou passe entre les prises */
const FS_FLT = LIBF+`void main(){int t=int(ceil(uLe.z))+1;ivec2 p=ivec2(gl_FragCoord.xy)*t,m=textureSize(a,0)-1;float n=0.;for(int y=0;y<t;y++)for(int x=0;x<t;x++)n=min(n,texelFetch(a,min(p+ivec2(x,y),m),0).a);o=vec4(-n);}`;
/* spirale de l'angle d'or : N prises également réparties dans le disque */
const SPIR = `const mat2 TN=mat2(-.7373688,-.6754904,.6754904,-.7373688);`;
const FS_FL2 = (n, avant) => LIBF+SPIR+`void main(){vec4 c=texture(a,v);vec2 e=vec2(1,0);const float N=${n}.;`+(avant ?
  `vec3 s=vec3(0);float w=0.,R=0.;{ivec2 q=ivec2(gl_FragCoord.xy)/(int(ceil(uLe.z))+1),m=textureSize(b,0)-1;for(int i=0;i<9;i++)R=max(R,texelFetch(b,clamp(q+ivec2(i%3,i/3)-1,ivec2(0),m),0).r);}
  if(R<.35){o=vec4(0);return;}R=min(R+.5,uLe.z);for(float i=.5;i<N;i++){float q=R*sqrt(i/N);vec4 t=textureLod(a,v+e*q*px,0.);e=TN*e;float r=-t.a,k=smoothstep(q-.7,q+.7,r)*smoothstep(.35,.9,r)*(R*R/N)/max(r*r,.6);s+=t.rgb*k;w+=k;}
  float al=clamp(w*1.25,0.,1.);o=vec4(w>0.?s/w*al:vec3(0),al);}` :
  `float R=max(c.a,0.);vec3 s=c.rgb;float w=1.;if(R>.35)for(float i=.5;i<N;i++){float q=R*sqrt(i/N);vec4 t=textureLod(a,v+e*q*px,0.);e=TN*e;float k=smoothstep(q-.8,q+.4,t.a);s+=t.rgb*k;w+=k;}o=vec4(s/w,c.a);}`);
const FS_FL3 = LIBF+`vec4 doux(sampler2D t,vec2 e){return .25*(texture(t,v+e)+texture(t,v-e)+texture(t,v+vec2(e.x,-e.y))+texture(t,v+vec2(-e.x,e.y)));}
void main(){vec3 c=texture(a,v).rgb;float r=disque(texture(uDep,v).r)*2.;vec2 e=px*.5;vec3 f=doux(b,e*clamp(r*.35,0.,1.)).rgb;c=mix(c,f,smoothstep(.7,2.2,r));vec4 n=doux(d,e);o=vec4(c*(1.-n.a)+n.rgb,1.);}`;
const FS_UP = POST+`void main(){vec3 s=texture(a,v).rgb*4.;for(int i=0;i<4;i++){vec2 e=vec2(i&1,i>>1)*2.-1.;s+=texture(a,v+e*px).rgb;s+=texture(a,v+(i<2?vec2(e.x,0.):vec2(0.,e.x))*px*1.4).rgb*2.;}o=vec4(s/16.*k,1.);}`;
const FS_RAYS = POST+`void main(){vec2 e=(sp-v)/28.*.85;vec2 p=v+e*h(gl_FragCoord.xy);vec3 s=vec3(0);float w=1.,t=0.;for(int i=0;i<28;i++){s+=min(texture(a,p).rgb,vec3(3.))*w;t+=w;w*=.955;p+=e;}o=vec4(s/t*k,1.);}`;
const FS_FINAL = POST+`uniform vec4 uE0,uE1,uE2;uniform float uEx,uS9;
uniform float uF;
vec3 h3(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
vec3 vn3(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h3(i),h3(i+vec2(1.,0.)),f.x),mix(h3(i+vec2(0.,1.)),h3(i+vec2(1.,1.)),f.x),f.y)-.5;}
vec3 grain(vec2 p,float g){vec2 s=vec2(floor(tm*12.)*37.17,floor(tm*12.)*19.31);p/=g;return vn3(p+s)*1.05+vn3(mat2(.8,.6,-.6,.8)*p*.55+s.yx+7.3)*.42;}
vec3 pose(vec3 x,vec3 k,vec3 m){vec3 e=pow(max(x,vec3(1e-6)),k);return e/(e+pow(m,k));} // courbe en S sur l'échelle des diaphragmes : pied, partie droite, épaule
float teinte(vec3 d){return dot(d,vec3(.30,.55,.15));}
vec3 film(vec3 x){
  if(uF>2.5){float g=max(dot(x,vec3(.62,.46,-.08)),0.);return vec3(.0035)+pose(vec3(g),vec3(1.95),vec3(.550)).r*vec3(.975,.965,.945);}
  bool dia=uF>1.5;
  x=max(dia?mat3(1.05,.01,-.01,-.03,.98,-.03,-.02,.01,1.04)*x:mat3(.93,.05,.01,.06,.92,.06,.01,.03,.93)*x,vec3(0.)); // couches qui se répondent
  vec3 y=dia?pose(x,vec3(1.80,1.82,1.86),vec3(.585,.600,.590)):pose(x,vec3(1.68,1.65,1.52),vec3(.590,.612,.680));
  vec3 d=-log2(max(y,vec3(1e-5)));float m=teinte(d);d=m+(d-m)*(dia?1.06:1.02);y=exp2(-max(d,vec3(0.))); // colorants : une couleur vive se densifie au lieu de s'éclaircir
  return dia?.001+y*.985:vec3(.0036,.0046,.0056)+y*vec3(.980,.962,.915);}
vec3 tone(vec3 x){const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=A*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);return clamp(B*x,0.,1.);}
void main(){vec3 c=texture(a,v).rgb*ex;if(uE0.w>.5)c*=uEx;
  float ec=max(1.,float(textureSize(a,0).y)/900.);if(uF>.5){vec2 e=px*.75*ec;vec3 s=vec3(0);for(int i=0;i<4;i++)s+=min(texture(a,v+(vec2(i&1,i>>1)*2.-1.)*e).rgb*ex,vec3(24.));if(uE0.w>.5)s*=uEx;c=mix(c,s*.25,.42);}
  vec3 bl=texture(b,v).rgb;c+=(bl*.16+texture(d,v).rgb*.34)*(1.-uS9);if(uF>.5)c+=max(bl*.20-c*.16,vec3(0.)).r*(uF>2.5?vec3(.5):vec3(1.,.26,.05))*(uF>1.5&&uF<2.5?.6:1.);c*=1.45;
  float l;if(uF>.5){c=film(c);l=dot(c,vec3(.3,.6,.1));}else{c=tone(c);
    l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,1.08);c+=vec3(-.006,.0,.012)*(1.-smoothstep(0.,.35,l));}
    c=pow(max(c,vec3(0.)),vec3(1./2.2));vec2 q=v-.5;c*=1.-dot(q,q)*.42*(1.-.88*uS9);
    if(uE0.w>.5){c*=uE0.rgb;float m=dot(c,vec3(.3,.59,.11));c=mix(vec3(m),c,uE1.w);c=pow(max(c,0.)/.45,vec3(uE2.w))*.45;c+=uE1.rgb*(1.-m)*(1.-m)+uE2.rgb*m*m;c=clamp(c,0.,1.);}
  if(uF>.5){vec3 g=grain(gl_FragCoord.xy,1.05*ec);float m=dot(c,vec3(.3,.59,.11)),w=sqrt(clamp(m,0.,1.))*(1.-.72*m)*2.;g=uF>2.5?vec3(g.g):mix(vec3(g.g),g,.45);c+=g*w*(uF>2.5?.088:uF>1.5?.030:.056);}
  o=vec4(c+(h(gl_FragCoord.xy+fract(tm)*61.)-.5)*.012,1.);}`;
// Mer : houle, ciel réfléchi, écume au rivage
const ONDES = `#if QUAL>0
#define PAS 1.232
#define GAIN 1.
#define NBV 14
#else
#define PAS 1.40
#define GAIN 1.27
#define NBV 6
#endif
#define LG(k) (1.+.7*(1.-smoothstep(.35,1.1,k)))
/* vague d'un surfeur (bpo-surf.js) : uVa = place et direction de la crete, uVb = hauteur et cote du creux. Rend hauteur, mousse, dentelle, levre.
   vagueJ en est la copie en JavaScript : toute retouche se fait dans les deux. */
uniform vec4 uVa[3];uniform vec2 uVb[3];
vec4 vague(vec2 p){vec4 o=vec4(0.);for(int i=0;i<3;i++){float h=uVb[i].x;if(h<=0.)continue;vec4 b=uVa[i];vec2 r=p-b.xy;float u=dot(r,b.zw),x=dot(r,vec2(-b.w,b.z))*uVb[i].y+1.5;if(u<-32.||u>30.||abs(x)>16.)continue;
  float k=1.-smoothstep(-9.,-1.,u),en=(1.-smoothstep(8.,28.,u))*smoothstep(-30.,-12.,u),d=x/(x>0.?2.1+.9*k:5.),t=(x-4.6)/2.2;
  o+=vec4(h*en*(1.-.42*k)*(exp(-d*d)-.10*exp(-t*t)),k*en*smoothstep(-1.3,.1,x)*(1.-smoothstep(1.2+1.6*k,2.4+2.2*k,x)),k*en*(1.-smoothstep(-.8,.6,x))*smoothstep(-11.,-1.,x),en*exp(-(x+.05)*(x+.05)*7.)*smoothstep(-10.,-3.,u)*(1.-smoothstep(0.,9.,u)));}return o;}
`;
/* relief de l'eau : les longues ondes de FS_MER et la crête des déferlantes ; e : taille de la maille, qui efface les ondes trop courtes pour elle.
   leveJ en est la copie en JavaScript (bateaux, rendu photo) : toute retouche se fait dans les deux. */
const VS_MER = LIB+ONDES+`layout(location=0)in vec2 a;uniform vec4 uNap,uB0[8],uB1[8];uniform vec2 uMai,uB2[8];out vec3 vW;
float leve(vec2 p,float e){vec2 q=p-uCen;float s=cote(q);if(s<1.)return 0.;float vent=fbm(q*.0075+uTe*.004),A=(.35+uEau*1.5)*(.62+.80*vent)*(.45+.55*smoothstep(4.,45.,s)),H=0.;
  vec2 w=p+3.4*vec2(vn(p*.037),vn(p*.037+17.));
  for(int i=0;i<NBV;i++){float f=float(i),k=.131*pow(PAS,f),st=(.0165+.0165*smoothstep(2.,12.,f))*GAIN*LG(k),an=(fract(f*.618034+.13)-.5)*(1.5+.055*f)+.22*sin(f*2.3);vec2 d=mat2(cos(an),sin(an),-sin(an),cos(an))*(-MER);
    float pq=.35+1.3*vn(w*k*.085*vec2(1.,1.27)+vec2(f*7.3,f*3.1-uTe*.05)),ph=dot(w,d)*k-uTe*sqrt(9.8*k)*.62+f*f*1.93+f*4.1+pq*4.2,x=exp(sin(ph)-1.),c=e*k*.5;H+=(x-.466)*pq*st*1.7/k/(1.+c*c*c);w-=d*cos(ph)*x*pq*.16/k;}
  H=max(H*A*smoothstep(2.,26.,s),-.10-.03*s);
  float al=dot(q,vec2(.6,-.8)),ph=s/10.5+uTe*.105+(vn(q*.030)-.5)*1.5+(fbm(p*.55+uTe*.05)-.5)*.24,n=floor(ph+.5),u=ph-n,c=e*1.2,zo=smoothstep(2.4,5.,s)*(1.-smoothstep(15.,31.,s))*(1.-.6*smoothstep(40.,120.,capK(q)));
  H+=smoothstep(.30,.55,vn(vec2(al*.040+n*5.7,n*7.3)))*zo*(.55+.55*uEau)*max(exp(u<0.?u*9.:-u*5.5)-.064,0.)*.85*clamp(s/13.,.3,1.)/(1.+c*c*c);
  if(uVb[0].x>0.)H+=vague(p).x*smoothstep(5.,22.,s);
  // un bateau repose sur son morceau d'eau : autour de lui, la nappe suit sa ligne de flottaison
  for(int i=0;i<8;i++){vec4 b=uB0[i],l=uB1[i];if(l.x>0.){vec2 r=p-b.xy;float m=1.-smoothstep(.95,1.9,length(vec2(dot(r,b.zw),dot(r,vec2(-b.w,b.z)))/l.xy));H=mix(H,l.z+dot(uB2[i],r),m);}}
  return H;}
void main(){float r=uNap.z*sinh(a.x*uNap.w),z=uNap.x+a.y*uNap.y;vec2 p=uEye.xz+r*vec2(cos(z),sin(z));vW=vec3(p.x,-1.05+leve(p,max(sqrt(r*r+uNap.z*uNap.z)*uMai.x,r*uMai.y)),p.y);gl_Position=uVP*vec4(vW,1.);}`;
const FS_MER = LIB+SHADOW+ONDES+`in vec3 vW;uniform vec2 uRes;out vec4 o;
float cre(float x){return max(1.-abs(2.*x-1.),0.);}
float p5(float x){x=clamp(x,0.,1.);float y=x*x;return y*y*x;}
void main(){vec2 q=vW.xz-uCen,p=vW.xz;float s=cote(q);if(s<1.)discard;vec3 V=normalize(uEye-vW);float far=length(uEye-vW),pf=far*uFv/uRes.y/max(sqrt(max(V.y,0.)),.08),cp=smoothstep(40.,120.,capK(q));bool bas=uSous.x>.5;if(bas)pf=far*uFv/uRes.y/max(sqrt(abs(V.y)),.08);
  float vent=fbm(q*.0075+uTe*.004),A=(.35+uEau*1.5)*(.62+.80*vent)*(.45+.55*smoothstep(4.,45.,s));
  // houle : spectre large, de 48 m à 20 cm. Chaque onde a son cap et ses paquets, et pousse les plus courtes : aucun quadrillage ;
  // celles que le pixel ne voit plus deviennent de la rugosité
  vec2 g=vec2(0),w=p+3.4*vec2(vn(p*.037),vn(p*.037+17.));float va=0.,ht=0.;for(int i=0;i<
#if QUAL>0
  26
#else
  16
#endif
  ;i++){float f=float(i),k=.131*pow(PAS,f),x=pf*k*.42,fa=1./(1.+x*x*x),st=(.0165+.0165*smoothstep(2.,12.,f))*GAIN*LG(k);
    if(fa>.02){float an=(fract(f*.618034+.13)-.5)*(1.5+.055*f)+.22*sin(f*2.3);vec2 d=mat2(cos(an),sin(an),-sin(an),cos(an))*(-MER);
      float pq=.35+1.3*vn(w*k*.085*vec2(1.,1.27)+vec2(f*7.3,f*3.1-uTe*.05)),ph=dot(w,d)*k-uTe*sqrt(9.8*k)*.62+f*f*1.93+f*4.1+pq*4.2,e=exp(sin(ph)-1.),c0=cos(ph)*e;
      g+=d*c0*pq*st*1.7*fa;w-=d*c0*pq*.16/k;ht+=e*pq*fa*step(k,.75)*.15*GAIN;}
    va+=st*st*.62*(1.-fa*fa);}
  g+=(vec2(vn(p*2.9+uTe*.9),vn(p*2.9+9.-uTe*.8))-.5)*.13*exp(-far*.03);
  // déferlantes : elles se lèvent sur le haut-fond et courent vers la plage
  float al=dot(q,vec2(.6,-.8)),ph=s/10.5+uTe*.105+(vn(q*.030)-.5)*1.5+(fbm(p*.55+uTe*.05)-.5)*.24+(vn(p*3.1)-.5)*.035,id=floor(ph),f=ph-id,zo=smoothstep(2.4,5.,s)*(1.-smoothstep(15.,31.,s))*(1.-.6*cp),sg=smoothstep(.30,.55,vn(vec2(al*.040+id*5.7,id*7.3)))*zo*(.55+.55*uEau),sf=smoothstep(.30,.55,vn(vec2(al*.040+(id+1.)*5.7,(id+1.)*7.3)))*zo*(.55+.55*uEau); // sf : la face, devant la crête qui arrive
  g+=MER*(.42*exp(-(1.-f)*8.)*sf-.12*exp(-f*6.)*sg)/max(A,.25);
  g*=A;vec4 vg=vec4(0.);vec2 gv=vec2(0.);if(uVb[0].x>0.){float vc=smoothstep(5.,22.,s);vg=vague(p)*vc;if(vg.x!=0.||vg.y>0.){gv=(vec2(vague(p+vec2(.1,0.)).x,vague(p+vec2(0.,.1)).x)*vc-vg.x)*10.;g+=gv+(vec2(fbm(p*3.1+uTe*.9),fbm(p*3.1+7.-uTe*.8))-.47)*2.4*vg.y+(vec2(fbm(p*2.2+uTe*.5),fbm(p*2.2+5.-uTe*.5))-.47)*.34*smoothstep(.05,.5,vg.x);}}vec3 N=normalize(vec3(-g.x,1.,-g.y));float sig=.0016+va*A*A+.0012*vent;
  if(bas){vec3 e=dessous(-V,normalize(vec3(-g.x*.8,1.,-g.y*.8)),p);float ne=fbm(p*1.6+uTe*.12),ec=clamp(sg*exp(-f*4.)+sf*exp(-(1.-f)*20.),0.,1.)*smoothstep(.30,.56,ne+.08);o=vec4(voileEau(mix(e,ambient(vec3(0,1,0))*.62,ec*.8),vW),1.);return;}
  float NV=max(dot(N,V),0.),fr=.02+.98*p5(1.-NV-sqrt(sig)*.55);vec3 r=reflect(-V,N);r.y=abs(r.y)+.015+sqrt(sig)*.8;
  float so=shadow(vW,vec3(0,1,0));vec3 am=ambient(vec3(0,1,0))*(.72+.28*so)+uSunC*max(uSun.y,0.)*.28*so;
  // l'eau elle-même : le fond de sable clair, les herbiers, puis le bleu du large
  float dep=clamp(pow(max(s+6.,0.),1.15)*.085-1.05,0.,5.9)+max(0.,s-36.)*.055,cr=sqrt(1.-(1.-V.y*V.y)*.565);vec2 fo=p-V.xz/max(V.y,.12)*min(dep,3.)*.35;vec3 tr=exp(-dep*(1.+1./cr)*vec3(.40,.082,.062));
  float cau=p5(cre(vn(fo*1.5+uTe*.35)*.5+vn(fo*2.3-uTe*.28)*.5))*exp(-dep*.45)*exp(-far*.02);
  vec3 fd=mix(vec3(.50,.43,.30)*(.80+.30*vn(fo*.5))*(1.+.9*cau*max(uSun.y,0.)),vec3(.030,.044,.026),max(smoothstep(.47,.57,fbm(q*.040+20.))*smoothstep(1.6,3.2,dep),cp*.8*smoothstep(.40,.55,fbm(q*.09))));
  vec3 bd=fd*tr+vec3(.0065,.050,.082)*(1.-tr);bd+=vec3(.010,.105,.088)*(ht*.10*A*smoothstep(0.,.5,1.-V.y)+sf*exp(-(1.-f)*6.)*.9+clamp(vg.x,0.,2.)*.42*(1.-vg.y));bd*=am*clamp(1.+1.25*dot(g,normalize(uSun.xz+1e-4))+.55*(ht-.42),.5,1.7);
  vec3 c=mix(bd,skyBase(normalize(r)),min(fr,.80));
  vec3 H=normalize(uSun+V);float nh=clamp(dot(N,H),.05,1.),t2=(1.-nh*nh)/(nh*nh),hv=.02+.98*p5(1.-max(dot(H,V),0.));c+=uSunC*min(exp(-t2/(2.*sig))/(25.*sig*nh*nh*nh*nh)*hv/max(V.y,.06)*max(uSun.y+.05,0.),2.6)*so*(1.-.994*smoothstep(.02,.30,max(abs(vg.x),length(gv)*1.5)));
  // écume : dentelle derrière la crête, frange du rivage, ressac au pied des roches, quelques moutons
  vec2 pe=p+vec2(vn(p*.7+uTe*.10),vn(p*.7+5.-uTe*.08))*.6;float lp=smoothstep(.04,.24,pf),la=mix(smoothstep(.70,.97,max(cre(vn(pe*2.9)),cre(vn(pe*6.3+3.))*.95)),.34,lp)*(.18+1.05*smoothstep(.36,.62,fbm(p*.42-uTe*.03))),n=fbm(p*1.6+uTe*.12);
  float ec=sg*(1.15*exp(-f*12.)*smoothstep(.28,.50,n+.12)+.80*exp(-f*2.4)*la)+sf*exp(-(1.-f)*30.)*(.30+.70*smoothstep(.34,.58,n+.06))*(.45+.75*la);
  ec+=(1.-smoothstep(3.,9.,s))*la*.60*(1.-cp);
  ec+=cp*(1.-smoothstep(1.5,7.+3.*sin(uTe*.5+al*.05),s))*smoothstep(.34,.60,n+.10);ec+=smoothstep(.70,.80,fbm(vec2(dot(p,MER),dot(p,vec2(.6,-.8))*.45)*.11+uTe*vec2(.05,.01))*.75+n*.30)*smoothstep(60.,140.,s)*smoothstep(.25,.9,uEau)*.8;
  ec+=smoothstep(.62,1.05,ht*(.55+.9*vent)+(n-.5)*.5)*smoothstep(.35,.95,uEau)*smoothstep(26.,60.,s)*(.35+.65*la);
  if(vg.y+vg.z+vg.w>0.){float n2=fbm(p*3.4-uTe*.25);ec+=smoothstep(.10,.62,vg.y*1.25+(n2-.5)*1.5*(1.-.55*vg.y)-.10)*(.62+.55*smoothstep(.28,.60,n2))*step(.001,vg.y)+vg.z*la*1.1+vg.w*smoothstep(.38,.60,n2+.10)*.85;}
  c=max(mix(c,vec3(.80,.84,.86)*am,clamp(ec,0.,1.)*.90),vec3(0.));o=vec4(mix(c,fog(c,vW),.86),smoothstep(3.4,5.,s)*smoothstep(3.6,8.6,s+(n-.5)*3.));}`; // la lame se fond dans la nappe du rivage

// Ville photo : la photo porte déjà sa lumière ; on la teinte selon l'heure, avec un peu de relief et l'ombre du projet
const VS_VILLE = LIB+`layout(location=0)in vec3 p;layout(location=1)in vec2 uv;out vec3 vW;out vec2 vU;void main(){vec4 w=uM*vec4(p,1.);vW=w.xyz;vU=uv;gl_Position=uVP*w;}`;
const FS_VILLE = LIB+SHADOW+`in vec3 vW;in vec2 vU;uniform sampler2D uMap;uniform float uTexOn;uniform vec3 uCol;uniform vec4 uClip;uniform float uPort;out vec4 o;
void main(){if(vW.x>uClip.x&&vW.z>uClip.y&&vW.x<uClip.z&&vW.z<uClip.w)discard;vec3 V=normalize(uEye-vW),N=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(N,V)<0.)N=-N;
  vec3 a=pow(uTexOn>.5?texture(uMap,vU).rgb:uCol,vec3(2.2));float sh=shadow(vW,vec3(0,1,0));
  vec3 L=ambient(vec3(0,1,0))*1.05+uSunC*sh*(.10+.13*max(dot(N,uSun),0.));vec3 v=vW-uEye;float D=length(v),r=length(vW.xz);vec3 d=v/D;
  float f=max(1.-exp(-D*.00022),smoothstep(uPort*.72,uPort,r)*.96);o=vec4(mix(a*L+a*lamps(vW,N),skyBase(normalize(vec3(d.x,max(d.y,.015),d.z)))*.92,f),1.);}`;


/* ---- décor calculé ---- */
let FLAT = 16, CEN = [0, 0];
let DEC = 1, PERSO = null; /* carte du décor sculpté (bpo-decor.js) quand c'est lui qu'on montre */ const MER = [-.80, -.60];
const h21 = (x, y) => { let a = (x*.1031)%1, b = (y*.1031)%1, c = a; if (a < 0) a++; if (b < 0) b++; if (c < 0) c++; const d = a*(b+33.33)+b*(c+33.33)+c*(a+33.33); a += d; b += d; c += d; return ((a+b)*c)%1; };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = t => t*t*(3-2*t), u = f(x-i), v = f(y-j), m = (a, b, k) => a+(b-a)*k; return m(m(h21(i,j), h21(i+1,j), u), m(h21(i,j+1), h21(i+1,j+1), u), v); };
const cote = (x, z) => { const u = x*.6-z*.8, c = ss(95, 330, Math.abs(u)-FLAT); return x*MER[0]+z*MER[1]-(FLAT-4)+(vn(x*.045+3, z*.045+3)-.5)*9 - (c ? c*(150+130*vn(u*.006+11, 3)) + (vn(x*.021+7, z*.021+7)-.5)*52*c : 0); }; // mêmes formules que le shader
/* décor MONTAGNE : relief sculpté par érosion, calculé une fois pour toutes (data/decors). 1024 x 1024 altitudes au 1/8 m, prédiction plane, gzip. */
const NM = 1024, PM = 3400/(NM-1), ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x-a)/(b-a))); return x*x*(3-2*x); };
let MR = null, MT = null, mrEtat = 0, mrVu = 0; // altitudes, texture prête à charger, 0 rien / 1 en route / 2 prêt / 3 absent
const lisRelief = () => { if (mrEtat) return; mrEtat = 1; fetch('data/decors/montagne-relief.bin?v=20261227a').then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); })
  .then(b => { const u = new Uint8Array(b); return u[0] === 31 && u[1] === 139 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; })
  .then(b => { const u = new Uint8Array(b), n = NM*NM, Q = new Uint16Array(n), H = new Float32Array(n); if (u.length !== n*2) throw Error('taille');
    for (let j = 0, k = 0; j < NM; j++) for (let i = 0; i < NM; i++, k++) { const z = u[k] | u[n+k] << 8, d = (z >> 1) ^ -(z & 1); Q[k] = d + (i ? Q[k-1] : 0) + (j ? Q[k-NM] : 0) - (i && j ? Q[k-NM-1] : 0); H[k] = Q[k]/8; }
    /* ciel visible, au quart de la définition : horizon moyen dans huit directions */
    const n4 = NM/4, C = new Float32Array(n4*n4), DI = [[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]]; for (let j = 0; j < n4; j++) for (let i = 0; i < n4; i++) { const h = H[(j*4+2)*NM+i*4+2]; let s = 0; for (const [a, c] of DI) { let t = 0; for (const p of [2, 5, 11, 22, 40]) { const x = i*4+2+a*p, y = j*4+2+c*p; if (x < 0 || y < 0 || x >= NM || y >= NM) break; t = Math.max(t, (H[y*NM+x]-h)/(p*PM*Math.hypot(a, c))); } s += 1-t/Math.sqrt(1+t*t); } C[j*n4+i] = Math.min(1, .18+s/8*.95); }
    const T = new Float32Array(n*4); for (let j = 0; j < NM; j++) for (let i = 0; i < NM; i++) { const k = j*NM+i, x = H[j*NM+Math.max(0, i-1)]-H[j*NM+Math.min(NM-1, i+1)], z = H[Math.max(0, j-1)*NM+i]-H[Math.min(NM-1, j+1)*NM+i], l = Math.hypot(x, z, 2*PM); T[k*4] = H[k]; T[k*4+1] = x/l; T[k*4+2] = z/l;
      const u = Math.min(n4-1.001, Math.max(0, (i-2)/4)), v = Math.min(n4-1.001, Math.max(0, (j-2)/4)), a = u|0, b = v|0, p = u-a, q = v-b, o = b*n4+a; T[k*4+3] = (C[o]*(1-p)+C[o+1]*p)*(1-q)+(C[o+n4]*(1-p)+C[o+n4+1]*p)*q; }
    MT = T; MR = H; mrEtat = 2; mrVu++; }).catch(e => { console.warn('[ambiance] relief de montagne indisponible :', String(e && e.message)); mrEtat = 3; mrVu++; }); };
const altM = (X, Z) => { if (PERSO) return PERSO.alt(X-CEN[0], Z-CEN[1]); const x = X-CEN[0], z = Z-CEN[1], r = Math.hypot(x, z), k = Math.max(0, r-Math.max(0, FLAT-30))/Math.max(r, .001), u = Math.min(NM-1.001, Math.max(0, (x*k+1700)/PM)), v = Math.min(NM-1.001, Math.max(0, (z*k+1700)/PM)), a = u|0, b = v|0, p = u-a, q = v-b, o = b*NM+a; return (MR[o]*(1-p)+MR[o+1]*p)*(1-q)+(MR[o+NM]*(1-p)+MR[o+NM+1]*p)*q; };
const fbmJ = (x, y) => { let a = .5, s = 0; for (let i = 0; i < 4; i++) { s += a*vn(x, y); const X = 1.6*x-1.2*y; y = 1.2*x+1.6*y; x = X; a *= .5; } return s; };
const foretM = (x, z, h, ny) => { const n = fbmJ(x*.0125+4, z*.0125+4); return ss(.33, .47, n+.10*(1-ss(20, 110, h)))*(1-ss(96, 150, h+(n-.5)*150))*ss(.58, .70, ny); };
const penteM = (X, Z) => { const e = 4, x = altM(X-e, Z)-altM(X+e, Z), z = altM(X, Z-e)-altM(X, Z+e); return 2*e/Math.hypot(x, z, 2*e); };
const ombreM = (x, y, z, d) => { const r = Math.hypot(x-CEN[0], z-CEN[1])-FLAT; if (r < (PERSO ? 0 : 70) || d[1] < -.02) return 1; let t = 9, s = 1; for (let i = 0; i < 26; i++) { const Y = y+d[1]*t; if (Y > (PERSO ? 905 : 530)) break; s = Math.min(s, .5+(Y-altM(x+d[0]*t, z+d[2]*t))/(t*.05)); if (s <= 0) break; t *= 1.2; } return 1+(ss(0, 1, s)-1)*(PERSO ? ss(0, 45, r) : ss(70, 170, r)); };
const relief = (X, Z) => { if (PERSO) return PERSO.alt(X-CEN[0], Z-CEN[1]); const x = X-CEN[0], z = Z-CEN[1], r = Math.hypot(x, z), k = Math.min(Math.max((r-FLAT)/60, 0), 1), a = Math.atan2(z, x), f = Math.min(Math.max((r-260-FLAT)/900, 0), 1); let s = f*f*(3-2*f), doux = k*(Math.sin(x*.045+1)*Math.cos(z*.038)*1.6 - 1.4);
  const col = 62 + 30*Math.sin(a*3+.8) + 20*Math.sin(a*7+2.1) + 9*Math.sin(a*17) + 4*Math.sin(a*41+1);
  if (DEC > 7) return 0; if (DEC === 2 || DEC === 3) return s*col*.8;
  if (DEC === 4) { /* BORD DE MER : plage, collines de garrigue derrière, falaises des caps, un îlot au large */
    const c = cote(x, z), t = ss(-12, 0, c), au = Math.abs(x*.6-z*.8)-FLAT, k2 = ss(80, 250, au), te2 = ss(0, 90, -c), lo = r-FLAT; let y = (1-t)*doux + (c > -6 ? -Math.min(7, Math.pow(c+6, 1.15)*.085) : 0);
    if (lo > 25 && c < 0) { const n = fbmJ(x*.0062+3, z*.0062+9); y += te2*ss(45, 420, lo)*(6+88*n*n) + te2*(vn(x*.035, z*.035)-.5)*5*ss(30, 120, lo); if (k2 > 0) y += k2*(ss(0, 15, -c)*(7+17*vn(x*.017+2, z*.017+5)) + ss(6, 120, -c)*30*n + ss(0, 26, -c)*(Math.abs(vn(x*.045+8, z*.045)-.5)*-16+4) + ss(0, 10, -c)*((vn(x*.085, z*.085)-.5)*7+(vn(x*.19, z*.19)-.5)*3)); y += s*col*.8*te2; }
    const ix = x+.8*(FLAT+640)-.6*270, iz = z+.6*(FLAT+640)+.8*270, di = Math.hypot(ix*.8, iz)*(.72+.56*vn(x*.018, z*.018)); if (di < 120) y += ss(120, 25, di)*(26+34*vn(x*.03+4, z*.03)) + ss(120, 80, di)*(vn(x*.09, z*.09)-.5)*7; return y; }
  if (DEC === 5 && mrEtat !== 3) return doux*(1-ss(60, 240, r-FLAT)) + (MR ? altM(X, Z) : 0);
  if (DEC === 5) { const g = Math.min(Math.max((r-90-FLAT)/1000, 0), 1), q = (p, w) => 1-Math.abs(Math.sin(p*w)), cr = .42*q(a+1.1, 2.5)+.26*q(a+.3+r*.0006, 5.5)+.18*q(a+2-r*.001, 11)+.10*q(a+r*.003, 23)+.05*q(a*1.7+r*.008, 31); return doux + Math.pow(g, 1.35)*620*cr*(.75+.35*Math.sin(r*.0052+a*3)) ; }
  if (DEC === 6) return doux + s*col + ss(7, 90, r-FLAT)*((vn(x*.017+5, z*.017+8)-.5)*11 + (vn(x*.075, z*.075)-.5)*1.1);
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
    t.tube(pts, rad, ec, M.ECORCE+.1, 10, .8); const top = pts[n], nb = 9;
    for (let i = 0; i < nb; i++) { const a = i/nb*TAU + rr(-.25,.25), d = R * (i%2 ? .82 : .48) * rr(.9,1.1), e = [top[0]+Math.cos(a)*d, y + H*rr(.86,.95) - d*.07, top[2]+Math.sin(a)*d], s = pts[n - (i%3)];
      const mid = [(s[0]*.45+e[0]*.55), s[1] + (e[1]-s[1])*.38, (s[2]*.45+e[2]*.55)]; t.tube([s, mid, e], [rad[n]*.62, rad[n]*.4, .03], ec, M.ECORCE+.1, 6, .55);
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

/* ---- bâtiments des décors URBAIN et RÉSIDENTIEL : murs percés, menuiseries en retrait, balcons, toitures.
   Repère d'une façade : a le long du mur, y vers le haut, b vers la rue. Matière 9+s/20 (murs, vitrages) et 8+s/20 (toits), lue par
   FS_DEC et par le rendu photo : 0 uni, 1 enduit, 2 pierre, 3 brique, 4 vitre, 5 persienne, 6 vitre et son cadre, 7 vitrine, 8 bois, 9 pavés ;
   toits 1 tuile, 2 ardoise, 3 zinc, 4 lampe. Une vitre porte dans sa couleur : u, v, tirage. nv : 0 tout le détail, 1 moyen, 2 lointain. */
const archi = B => {
  const UNI = 9, END = 9.05, PIE = 9.10, BRI = 9.15, VIT = 9.20, PER = 9.25, VIL = 9.30, SHO = 9.35, BOI = 9.40, PAV = 9.45, TUI = 8.05, ARD = 8.10, ZIN = 8.15;
  const pick = l => l[rnd()*l.length|0], fo = (c, k) => c.map(v => Math.min(1, v*k)), BL = [.90,.90,.88], FER = [.13,.14,.15], BET = [.70,.69,.66];
  const cad = (ox, oz, nx, nz) => ({ ox, oz, nx, nz, ex: nz, ez: -nx }), P3 = (F, a, y, b) => [F.ox+F.ex*a+F.nx*b, y, F.oz+F.ez*a+F.nz*b], sous = (F, a, b, s = 0) => { const o = P3(F, a, 0, b), [x, z] = s ? [F.ex*s, F.ez*s] : [F.nx, F.nz]; return cad(o[0], o[2], x, z); };
  const q4 = (F, A, c, m, ao = 1) => { const p = A.map(t => P3(F, ...t)), n = v3.norm(v3.cross(v3.sub(p[1], p[0]), v3.sub(p[p.length-1], p[0]))); for (const i of p.length < 4 ? [0,1,2] : [0,1,2,0,2,3]) B.v(p[i], n, c, m, ao.length ? ao[i] : ao); };
  const av = (F, a0, a1, y0, y1, b, c, m, ao) => q4(F, [[a0,y0,b],[a1,y0,b],[a1,y1,b],[a0,y1,b]], c, m, ao), ar = (F, a0, a1, y0, y1, b, c, m, ao) => q4(F, [[a1,y0,b],[a0,y0,b],[a0,y1,b],[a1,y1,b]], c, m, ao);
  const ha = (F, a0, a1, b0, b1, y, c, m, ao) => q4(F, [[a0,y,b1],[a1,y,b1],[a1,y,b0],[a0,y,b0]], c, m, ao), ba = (F, a0, a1, b0, b1, y, c, m, ao) => q4(F, [[a0,y,b0],[a1,y,b0],[a1,y,b1],[a0,y,b1]], c, m, ao);
  const co = (F, a, b0, b1, y0, y1, s, c, m, ao) => q4(F, s > 0 ? [[a,y0,b1],[a,y0,b0],[a,y1,b0],[a,y1,b1]] : [[a,y0,b0],[a,y0,b1],[a,y1,b1],[a,y1,b0]], c, m, ao);
  const bloc = (F, a0, a1, y0, y1, b0, b1, c, m = UNI, f = 'ahsgd', ao = 1) => { for (const k of f) k === 'a' ? av(F, a0, a1, y0, y1, b1, c, m, ao) : k === 'r' ? ar(F, a0, a1, y0, y1, b0, c, m, ao) : k === 'h' ? ha(F, a0, a1, b0, b1, y1, c, m, ao) : k === 's' ? ba(F, a0, a1, b0, b1, y0, c, m, ao*.5) : k === 'd' ? co(F, a1, b0, b1, y0, y1, 1, c, m, ao) : co(F, a0, b0, b1, y0, y1, -1, c, m, ao); };
  /* mur percé : une bande par hauteur, coupée au droit des ouvertures */
  const perce = (F, a0, a1, y0, y1, b, T, c, m) => { const Y = [...new Set([y0, y1, ...T.flatMap(t => [t[2], t[3]])].filter(y => y >= y0 && y <= y1))].sort((p, q) => p-q), ao = y => .62+.38*ss(0, 2.4, y);
    for (let i = 0; i+1 < Y.length; i++) { const u = Y[i], v = Y[i+1]; if (v-u < 1e-4) continue; let a = a0; const g = [ao(u),ao(u),ao(v),ao(v)]; for (const t of T.filter(t => t[2] < v-1e-4 && t[3] > u+1e-4).sort((p, q) => p[0]-q[0])) { if (t[0] > a+1e-4) av(F, a, t[0], u, v, b, c, m, g); a = Math.max(a, t[1]); } if (a < a1-1e-4) av(F, a, a1, u, v, b, c, m, g); } };
  const vitre = (F, a0, a1, y0, y1, b, m = VIT, s = rnd()) => { const A = [[a0,y0,b,0,0],[a1,y0,b,1,0],[a1,y1,b,1,1],[a0,y1,b,0,1]], n = [F.nx, 0, F.nz]; for (const i of [0,1,2,0,2,3]) B.v(P3(F, A[i][0], A[i][1], A[i][2]), n, [A[i][3], A[i][4], s], m, 1); };
  const croisee = (F, a0, a1, y0, y1, b, c, e, vt, tr) => { av(F, a0, a0+e, y0, y1, b, c, UNI, .85); av(F, a1-e, a1, y0, y1, b, c, UNI, .85); av(F, a0+e, a1-e, y0, y0+e*1.3, b, c, UNI, .9); av(F, a0+e, a1-e, y1-e, y1, b, c, UNI, .6); for (let i = 1; i < vt; i++) { const a = a0+(a1-a0)*i/vt; av(F, a-e*.6, a+e*.6, y0+e, y1-e, b+.012, c, UNI, .85); } for (const t of tr || []) av(F, a0+e, a1-e, y0+(y1-y0)*t-.018, y0+(y1-y0)*t+.018, b+.006, c, UNI, .85); };
  /* une ouverture. o : a0, a1, y0, y1, t (f fenêtre, b baie, p porte, g garage) ; S : style */
  const ouvre = (F, b, o, S, nv) => { const { a0, a1, y0, y1, t = 'f' } = o, d = S.prof || .20, e = .06, cr = S.cadre || BL, mc = fo(S.mur, .92), m = S.mat === BRI ? END : S.mat, w = a1-a0;
    if (nv > 1) { if (t === 'f' || t === 'b') vitre(F, a0, a1, y0, y1, b+.05, VIL); else av(F, a0, a1, y0, y1, b+.05, t === 'g' ? S.garage || BL : S.porte || FER, t === 'g' ? PER : UNI, .8); if (S.volets && t === 'f') for (const s of [-1, 1]) av(F, s < 0 ? a0-w/2 : a1, s < 0 ? a0 : a1+w/2, y0, y1, b+.05, S.volets, PER, .95); return; }
    co(F, a0, b-d, b, y0, y1, 1, mc, m, .62); co(F, a1, b-d, b, y0, y1, -1, mc, m, .62); ba(F, a0, a1, b-d, b, y1, mc, m, .42); ha(F, a0, a1, b-d, b, y0, mc, m, .7);
    if (t === 'p') { const c = S.porte || [.20,.26,.24]; av(F, a0, a1, y0, y1, b-d, c, UNI, .8); for (const [u, v] of [[.08,.40],[.46,.72]]) bloc(F, a0+w*.16, a1-w*.16, y0+(y1-y0)*u, y0+(y1-y0)*v, b-d, b-d+.025, fo(c, 1.18), UNI, 'ahgd', .85); vitre(F, a0+w*.16, a1-w*.16, y0+(y1-y0)*.78, y0+(y1-y0)*.94, b-d+.02); bloc(F, a1-w*.12, a1-w*.07, y0+1, y0+1.16, b-d, b-d+.06, [.7,.66,.5]); return; }
    if (t === 'g') { av(F, a0, a1, y0, y1, b-d, S.garage || [.86,.86,.84], UNI, .8); const N = 4; for (let i = 1; i < N; i++) av(F, a0, a1, y0+(y1-y0)*i/N-.012, y0+(y1-y0)*i/N+.012, b-d+.008, fo(S.garage || BL, .45), UNI, .8); return; }
    if (nv) vitre(F, a0, a1, y0, y1, b-d, VIL); else { vitre(F, a0, a1, y0, y1, b-d); croisee(F, a0, a1, y0, y1, b-d+.035, cr, e, o.vt || (t === 'b' ? Math.max(2, Math.round(w/1.15)) : 2), t === 'f' ? S.bois : null); }
    if (t === 'f' && !o.pf) bloc(F, a0-.07, a1+.07, y0-.07, y0, b, b+.08, S.appui || fo(S.mur, 1.06), UNI, nv ? 'ah' : 'ahsgd');
    if (S.cerne && !nv) { const c = S.cerne, g = .14, p = .035; bloc(F, a0-g, a0, y0, y1+g, b, b+p, c, m, 'agd'); bloc(F, a1, a1+g, y0, y1+g, b, b+p, c, m, 'agd'); bloc(F, a0, a1, y1, y1+g, b, b+p, c, m, 'ahs'); if (S.clef) bloc(F, (a0+a1)/2-.11, (a0+a1)/2+.11, y1-.02, y1+.26, b, b+.09, fo(c, 1.05), UNI, 'ahgds'); }
    if (S.volets && t === 'f') for (const s of [-1, 1]) { const u = s < 0 ? a0-w/2-.02 : a1+.02; bloc(F, u, u+w/2, y0, y1, b+.02, b+.065, S.volets, PER, nv ? 'ahgd' : 'ahsgd', .95); } };
  const tT = l => l.map(o => [o.a0, o.a1, o.y0, o.y1]);
  /* garde-corps : fer (barreaux), verre, ou plein ; pr : saillie de la dalle */
  const garde = (F, a0, a1, y, b, pr, g, nv, c = FER) => { const h = 1.02, L = [[F, a0, a1, b]]; if (pr > .35) { const G = sous(F, a0, 0, -1), D = sous(F, a1, 0, 1); L.push([G, 0, pr-.03, 0], [D, -pr+.03, 0, 0]); }
    for (const [f, u, v, q] of L) { if (g === 'plein') { bloc(f, u, v, y, y+h, q-.08, q, c, END, 'arhgd', .95); continue; } bloc(f, u, v, y+h-.045, y+h, q-.045, q, c, UNI, nv ? 'ah' : 'arhs'); if (g === 'verre') { av(f, u+.03, v-.03, y+.08, y+h-.06, q-.02, [.46,.54,.55], UNI, .9); ar(f, u+.03, v-.03, y+.08, y+h-.06, q-.03, [.42,.50,.51], UNI, .7); continue; }
      bloc(f, u, v, y+.08, y+.11, q-.035, q-.01, c, UNI, 'ah'); const st = nv ? .30 : .125, n = Math.max(2, Math.round((v-u)/st)), e = nv ? .017 : .011; for (let i = 0; i <= n; i++) { const a = u+(v-u)*i/n; av(f, a-e, a+e, y+.08, y+h-.04, q-.02, c, UNI, .9); if (!nv && i < n && i%2) av(f, a+.02, a+.105, y+h*.60, y+h*.60+.022, q-.02, c, UNI, .9); } } };
  const balcon = (F, a0, a1, y, pr, g, nv, c, dal = BET) => { bloc(F, a0, a1, y-.17, y-.01, 0, pr, dal, UNI, 'ahsgd'); garde(F, a0, a1, y, pr, pr, g, nv, c); };
  const corniche = (F, a0, a1, y, c, nv, k = 1) => { bloc(F, a0-.04, a1+.04, y-.42*k, y-.22*k, 0, .10*k, c, UNI, 'ahsgd'); bloc(F, a0-.10, a1+.10, y-.22*k, y-.06*k, 0, .30*k, c, UNI, 'ahsgd'); bloc(F, a0-.16, a1+.16, y-.06*k, y+.05, 0, .40*k, fo(c, 1.05), UNI, 'ahsgd'); if (!nv) for (let a = a0+.25; a < a1-.1; a += .52) bloc(F, a-.07, a+.07, y-.38*k, y-.22*k, .10*k, .26*k, c, UNI, 'asgd', .8); };
  const souche = (F, a, b, y0, y1, c, nv, L = 1.5) => { bloc(F, a-.28, a+.28, y0, y1, b-L/2, b+L/2, c, END, 'argd'); bloc(F, a-.34, a+.34, y1, y1+.12, b-L/2-.06, b+L/2+.06, fo(c, .9), UNI, 'arhsgd'); if (!nv) for (let i = 0; i < Math.round(L/.42); i++) { const q = b-L/2+.22+i*.42; bloc(F, a-.09, a+.09, y1+.12, y1+.48, q-.09, q+.09, [.68,.38,.26], UNI, 'arhgd'); } };
  const plat = (F, W, P, H, c, m, nv, tech = 1) => { const e = .28, A = W/2, z = H-.55; ha(F, -A+e, A-e, -P+e, -e, z, [.50,.49,.47], PAV, .85); av(F, -A+e, A-e, z, H, -P+e, c, m, .8); ar(F, -A+e, A-e, z, H, -e, c, m, .8); co(F, -A+e, -P+e, -e, z, H, 1, c, m, .8); co(F, A-e, -P+e, -e, z, H, -1, c, m, .8);
    for (const [a0, a1, b0, b1] of [[-A-.05,A+.05,-e-.03,.06],[-A-.05,A+.05,-P-.06,-P+e+.03],[-A-.05,-A+e+.03,-P+e,-e],[A-e-.03,A+.05,-P+e,-e]]) bloc(F, a0, a1, H, H+.06, b0, b1, [.62,.62,.62], UNI, 'arhsgd');
    if (tech && W > 6 && P > 6) { const a = rr(-A+2.5, A-2.5), b = rr(-P+2.5, -P*.45); bloc(F, a-1.4, a+1.4, z, z+2.4, b-1.3, b+1.3, fo(c, .92), m, 'arhgd'); if (nv < 2) for (let i = 0; i < 3; i++) { const u = rr(-A+1.2, A-2), v = rr(-P+1.2, -2); bloc(F, u, u+rr(.8, 1.5), z+.12, z+rr(.6, 1.1), v, v+.9, [.72,.73,.73], PER, 'arhgd'); } } };
  /* comble à la Mansart : brisis percé de lucarnes, terrasson, souches sur les mitoyens */
  const mansart = (F, W, P, H, S, X, nv) => { const A = W/2, y1 = H+2.55, y2 = H+3.15, ac = S.toit || [.46,.49,.52], m = S.mtoit || ZIN, L = [[-.22,H+.05],[-1.25,y1],[-P/2,y2],[-P+1.25,y1],[-P+.22,H+.05]];
    for (let i = 0; i < 4; i++) q4(F, [[-A,L[i][1],L[i][0]],[A,L[i][1],L[i][0]],[A,L[i+1][1],L[i+1][0]],[-A,L[i+1][1],L[i+1][0]]], ac, i === 1 || i === 2 ? ZIN : m, .95);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const t = [[s*A,H,-P/2],[s*A,L[i][1],L[i][0]],[s*A,L[i+1][1],L[i+1][0]]]; q4(F, s < 0 ? [t[0],t[2],t[1]].reverse() : [t[0],t[2],t[1]], fo(S.mur, .85), END, .9); }
    bloc(F, -A, A, y1-.05, y1+.06, -1.30, -1.17, fo(ac, .8), UNI, 'ahs');
    for (const a of X) { const w = .56, y0 = H+.42, h = H+1.95, b = -.30, c = S.cerne || BL; if (nv > 1) { bloc(F, a-w-.1, a+w+.1, y0, h+.2, -1.2, b, c, UNI, 'ahgd'); vitre(F, a-w+.05, a+w-.05, y0+.15, h, b+.05, VIL); continue; }
      bloc(F, a-w-.12, a-w+.06, y0-.1, h+.1, -1.2, b, c, UNI, 'agd'); bloc(F, a+w-.06, a+w+.12, y0-.1, h+.1, -1.2, b, c, UNI, 'agd'); bloc(F, a-w, a+w, y0-.1, y0+.08, -1.2, b, c, UNI, 'ah'); bloc(F, a-w-.2, a+w+.2, h+.02, h+.22, -1.35, b+.1, c, UNI, 'asgd'); q4(F, [[a-w-.22,h+.22,b+.12],[a+w+.22,h+.22,b+.12],[a+w+.22,h+.42,-1.3],[a-w-.22,h+.42,-1.3]], ac, ZIN);
      vitre(F, a-w+.06, a+w-.06, y0+.08, h+.02, b-.12, nv ? VIL : VIT); if (!nv) croisee(F, a-w+.06, a+w-.06, y0+.08, h+.02, b-.09, BL, .05, 2, [.66]); }
    for (const s of [-1, 1]) if (rnd() < .85) souche(F, s*(A-.3), -P*rr(.25, .4), H+1.6, y2+rr(.9, 1.5), fo(S.mur, .92), nv, pick([1.3, 1.7, 2.1])); };
  /* rez-de-chaussée commerçant */
  const boutiques = (F, W, H, S, nv) => { const n = Math.max(1, Math.round(W/4.6)), p = W/n, pe = rnd()*n|0, T = [], E = [[.10,.19,.16],[.09,.13,.22],[.34,.08,.09],[.12,.12,.13],[.46,.36,.20],[.82,.80,.74],[.18,.28,.32]], y1 = H-.95;
    for (let i = 0; i < n; i++) { const a = -W/2+p*(i+.5), porche = n > 1 && i === pe, w = porche ? 1.0 : p/2-.38; T.push({ a, w, porche, c: pick(E), y0: porche ? 0 : .42 }); }
    if (nv > 1) { av(F, -W/2, W/2, 0, H, 0, S.mur, S.mat, [.6,.6,1,1]); for (const t of T) t.porche ? av(F, t.a-t.w, t.a+t.w, 0, y1, .05, t.c, UNI, .8) : vitre(F, t.a-t.w, t.a+t.w, .3, y1, .05, SHO); return; }
    perce(F, -W/2, W/2, 0, H, 0, T.map(t => [t.a-t.w, t.a+t.w, t.y0, y1]), S.mur, S.mat);
    for (const t of T) { const { a, w, c, y0 } = t; if (t.porche) { ouvre(F, 0, { a0: a-w, a1: a+w, y0: 0, y1, t: 'p' }, Object.assign({}, S, { porte: pick([[.10,.20,.17],[.30,.18,.10],[.14,.17,.24]]), prof: .34 }), nv); if (!nv) av(F, a-.012, a+.012, .02, y1, -.30, [.03,.03,.03], UNI); bloc(F, a-w-.2, a+w+.2, y1, y1+.24, 0, .16, fo(S.mur, 1.05), UNI); continue; }
      const d = .16; co(F, a-w, -d, 0, y0, y1, 1, c, UNI, .7); co(F, a+w, -d, 0, y0, y1, -1, c, UNI, .7); ba(F, a-w, a+w, -d, 0, y1, c, UNI, .5); vitre(F, a-w, a+w, y0, y1, -d, SHO);
      bloc(F, a-w-.16, a+w+.16, .02, y0+.05, 0, .07, c, UNI, 'ahgd', .8); for (const s of [-1, 1]) bloc(F, a+s*(w+.08)-.08, a+s*(w+.08)+.08, y0, y1, 0, .07, c, UNI, 'agd', .95); bloc(F, a-w-.2, a+w+.2, y1, y1+.55, 0, .13, c, UNI, 'ahsgd'); bloc(F, a-w-.26, a+w+.26, y1+.55, y1+.62, 0, .22, fo(c, 1.2), UNI, 'ahsgd');
      if (!nv) { const k = Math.max(2, Math.round(w*2/1.5)); for (let i = 1; i < k; i++) { const u = a-w+2*w*i/k; bloc(F, u-.03, u+.03, y0, y1, -d, -d+.05, c, UNI, 'agd'); } av(F, a-w, a+w, y1-.62, y1-.56, -d+.03, c, UNI, .8); const L = Math.min(w*1.1, 1.7), cl = c[0] > .6 ? [.2,.2,.2] : [.86,.80,.62]; let u = a-L*.5; while (u < a+L*.5) { const g = rr(.10, .24); av(F, u, u+g, y1+.18, y1+rr(.33, .40), .137, cl, UNI); u += g+.07; } }
      if (rnd() < .45) { const cb = pick([[.62,.14,.12],[.14,.28,.22],[.86,.82,.72],[.16,.22,.36],[.80,.50,.16]]), A = [[a-w-.1,y1-.45,1.35],[a+w+.1,y1-.45,1.35],[a+w+.1,y1+.12,.14],[a-w-.1,y1+.12,.14]]; q4(F, A, cb, UNI); q4(F, A.map(p => [p[0],p[1]-.02,p[2]]).reverse(), fo(cb, .55), UNI, .6); bloc(F, a-w-.1, a+w+.1, y1-.68, y1-.45, 1.33, 1.35, cb, UNI, 'ar'); } } };
  const HAU = [[.84,.78,.66],[.80,.74,.63],[.87,.83,.74],[.77,.71,.61]], ENU = [[.86,.79,.66],[.84,.70,.55],[.90,.87,.80],[.80,.66,.54],[.78,.76,.70],[.88,.80,.72]], BRK = [[.58,.33,.25],[.50,.28,.21],[.64,.42,.31],[.55,.40,.33]], VOL = [[.42,.50,.50],[.36,.43,.36],[.62,.62,.58],[.30,.36,.42],[.52,.40,.30]];
  /* immeuble : façade sur F (milieu du mur, au sol), largeur W, profondeur P, n étages ; coins : côtés à percer */
  const immeuble = (F, W, P, n, ty, nv, coins = [0, 0]) => { const H0 = ty === 'haus' ? 4.3 : 3.9, h = ty === 'haus' ? 3.2 : 2.95, H = H0+(n-1)*h, Y = i => i ? H0+(i-1)*h : 0, A = W/2;
    const S = ty === 'haus' ? { mur: pick(HAU), mat: PIE, bois: [.72], prof: .26, appui: null } : ty === 'midi' ? { mur: pick(ENU), mat: END, volets: pick(VOL), bois: [.35,.68], prof: .20 } : ty === 'brique' ? { mur: pick(BRK), mat: BRI, cadre: pick([BL, [.16,.18,.20]]), prof: .22, appui: [.78,.75,.68] } : { mur: pick([[.90,.89,.86],[.84,.82,.77],[.80,.79,.77],[.88,.84,.76]]), mat: END, cadre: pick([[.18,.19,.20],[.30,.30,.30],BL]), prof: .24 };
    if (ty !== 'mod') S.cerne = fo(S.mur, ty === 'brique' ? 1 : 1.07); if (ty === 'brique') S.cerne = [.78,.75,.68]; S.clef = ty === 'haus';
    const pas = ty === 'mod' ? 3.5 : ty === 'haus' ? 2.45 : 2.8, nb = Math.max(2, Math.round((W-.7)/pas)), p = (W-.7)/nb, X = Array.from({ length: nb }, (_, i) => -A+.35+p*(i+.5));
    const etages = (f, xs, r, lv, i0 = 1, i1 = n) => { const O = []; for (let i = i0; i < i1; i++) for (const a of xs) { const y = Y(i); if (ty === 'haus') O.push({ a0: a-.60, a1: a+.60, y0: y+.12, y1: y+(i === n-1 ? 2.35 : 2.62), i, a, pf: 1 }); else if (ty === 'mod') { const l = r === 2 ? 1.1 : (a*7.3+i*3.1+W*5)%3 < 2 ? 2.4 : 1.5; O.push({ a0: a-l/2, a1: a+l/2, y0: y+(l > 2 ? .06 : .9), y1: y+2.38, i, a, t: l > 2 ? 'b' : 'f' }); } else O.push({ a0: a-.56, a1: a+.56, y0: y+(ty === 'midi' && i === 1 ? .1 : .82), y1: y+2.42, i, a, pf: ty === 'midi' && i === 1 }); } return O; };
    /* avant-corps de brique */
    const bow = ty === 'brique' && nb > 3 && nv < 2 ? [nb>>1] : [], Xf = X.filter((_, i) => !bow.includes(i)), O = etages(F, Xf, 1, nv);
    boutiques(F, W, H0, ty === 'mod' && rnd() < .5 ? Object.assign({}, S, { mur: [.36,.36,.37] }) : S, nv); const Hm = ty === 'haus' || ty === 'midi' ? H : H+.75;
    if (nv > 1) av(F, -A, A, H0, Hm, 0, S.mur, S.mat); else perce(F, -A, A, H0, Hm, 0, tT(O), S.mur, S.mat); for (const o of O) ouvre(F, 0, o, S, nv);
    for (const j of bow) { const a = X[j], w = 1.15, b = .75, y0 = Y(1)-.05, y1 = Hm-.9, T = []; for (let i = 1; i < n; i++) T.push({ a0: a-.8, a1: a+.8, y0: Y(i)+.75, y1: Y(i)+2.42, vt: 3 }); perce(F, a-w, a+w, y0, y1, b, tT(T), S.mur, S.mat); for (const t of T) ouvre(F, b, t, Object.assign({}, S, { cerne: null }), nv); co(F, a-w, 0, b, y0, y1, -1, S.mur, S.mat, .9); co(F, a+w, 0, b, y0, y1, 1, S.mur, S.mat, .9); ba(F, a-w, a+w, 0, b, y0, S.cerne, UNI, .5); bloc(F, a-w-.08, a+w+.08, y1, y1+.16, 0, b+.08, S.cerne, UNI); }
    if (nv < 2) { bloc(F, -A, A, H0-.12, H0+.06, 0, .14, S.cerne || fo(S.mur, .96), UNI, 'ahsgd');
      if (ty === 'haus') { for (let i = 1; i < n; i++) { if (i === 2 || i === n-1) { balcon(F, -A+.1, A-.1, Y(i)+.10, .62, 'fer', nv, FER, S.cerne); if (!nv) for (const a of X) for (const s of [-.72, .72]) bloc(F, a+s-.08, a+s+.08, Y(i)-.42, Y(i)-.07, 0, .42, S.cerne, UNI, 'asgd', .8); } else for (const o of O) if (o.i === i) garde(F, o.a0+.01, o.a1-.01, o.y0-.02, .05, 0, 'fer', nv); if (i > 2 && i < n-1) bloc(F, -A, A, Y(i)-.10, Y(i)+.02, 0, .07, S.cerne, UNI, 'ahs'); } corniche(F, -A, A, H, S.cerne, nv); }
      else if (ty === 'midi') { corniche(F, -A, A, H-.02, S.cerne, 1, .8); for (const o of O) if (o.i === 1) balcon(F, o.a0-.25, o.a1+.25, o.y0-.02, .5, 'fer', nv, FER, S.cerne); }
      else if (ty === 'brique') { for (let i = 2; i < n; i++) bloc(F, -A, A, Y(i)-.12, Y(i)+.06, 0, .05, S.cerne, UNI, 'ahs'); corniche(F, -A, A, Hm-.05, S.cerne, 1, .7); }
      else { const g = pick(['verre','verre','plein','fer']), al = rnd() < .5; for (let i = 1; i < n; i++) for (const o of O) if (o.i === i && o.t === 'b' && !(al && (i+Math.round(o.a))%3 === 0)) balcon(F, o.a-1.45, o.a+1.45, o.y0-.04, 1.35, g, nv, g === 'plein' ? fo(S.mur, 1.02) : [.30,.31,.32], fo(S.mur, .97)); if (rnd() < .6) { const c = pick([[.50,.36,.24],[.30,.31,.32],[.62,.54,.42]]); for (const o of O) if (o.t !== 'b' && o.a1+.7 < A-.05) bloc(F, o.a1+.04, o.a1+.62, o.y0, o.y1, 0, .03, c, BOI, 'agd'); } } }
    /* côtés et arrière */
    const G = sous(F, -A, -P/2, -1), D = sous(F, A, -P/2, 1), R2 = cad(F.ox-F.nx*P, F.oz-F.nz*P, -F.nx, -F.nz);
    [G, D].forEach((f, k) => { const c = fo(S.mur, .95); if (coins[k]) { const m = Math.max(2, Math.round((P-1)/pas)), xs = Array.from({ length: m }, (_, i) => -P/2+.5+(P-1)/m*(i+.5)), T = etages(f, xs, 2, 1), l = Math.max(1, nv); if (l > 1) av(f, -P/2, P/2, 0, Hm, 0, S.mur, S.mat, [.6,.6,1,1]); else perce(f, -P/2, P/2, 0, Hm, 0, tT(T), S.mur, S.mat); for (const o of T) ouvre(f, 0, o, S, l); if (ty === 'haus' && nv < 2) corniche(f, -P/2, P/2, H, S.cerne, 1); } else av(f, -P/2, P/2, 0, Hm, 0, c, S.mat === BRI ? BRI : END, [.55,.55,1,1]); });
    av(R2, -A, A, 0, Hm, 0, fo(S.mur, .93), END, [.6,.6,1,1]); for (const o of etages(R2, X.map(a => -a), 2, 2, 0)) if (rnd() < .92) ouvre(R2, 0, o, { mur: S.mur, mat: END }, 2);
    if (ty === 'haus') mansart(F, W, P, H, Object.assign({ mtoit: rnd() < .5 ? ARD : ZIN }, S, { toit: rnd() < .5 ? [.36,.39,.43] : [.47,.50,.53] }), X, nv);
    else if (ty === 'midi') { deuxPans(F, W, P, H, .24, pick([[.72,.46,.33],[.66,.42,.30],[.74,.52,.38]]), TUI, S, nv, .38, 0); for (const s of [-1, 1]) if (rnd() < .7) souche(F, s*(A-.5), -P*.35, H+.8, H+P*.12+rr(1, 1.5), fo(S.mur, .95), nv, 1.1); }
    else { plat(F, W, P, Hm, S.mur, S.mat, nv); if (ty === 'mod' && W > 11 && rnd() < .55) { const f = sous(F, 0, -2.4), w = W-3.2, c = pick([[.32,.33,.34],[.88,.87,.84],[.52,.40,.29]]), y = Hm-.5, m = c[0] > .5 && c[0] < .6 ? BOI : END, k = Math.max(2, Math.round(w/2.6)), T = Array.from({ length: k }, (_, i) => ({ a0: -w/2+w*(i+.5)/k-.95, a1: -w/2+w*(i+.5)/k+.95, y0: y+.05, y1: y+2.3, t: 'b' })), s2 = { mur: c, mat: m, cadre: [.2,.2,.2] }; nv > 1 ? av(f, -w/2, w/2, y, y+2.8, 0, c, m) : perce(f, -w/2, w/2, y, y+2.8, 0, tT(T), c, m); for (const o of T) ouvre(f, 0, o, s2, nv); bloc(f, -w/2, w/2, y, y+2.8, -P+5, 0, c, m, 'rgd'); bloc(f, -w/2-.5, w/2+.5, y+2.8, y+3.02, -P+4.7, .9, fo(S.mur, .95), UNI, 'arhsgd'); } } };
  /* toit à deux pans, faîtage parallèle à la façade ; pig : pignons à dessiner */
  const deuxPans = (F, W, P, H, k, c, m, S, nv, deb = .45, pig = 1, dr = pig ? .35 : .02) => { const A = W/2+dr, f = H+P/2*k, y0 = H-deb*k, ep = .16; const pan = (b0, b1, s) => q4(F, s > 0 ? [[-A,y0+ep,b0],[A,y0+ep,b0],[A,f+ep,b1],[-A,f+ep,b1]] : [[A,y0+ep,b0],[-A,y0+ep,b0],[-A,f+ep,b1],[A,f+ep,b1]], c, m); pan(deb, -P/2, 1); pan(-P-deb, -P/2, -1);
    for (const [b, s] of [[deb, 1], [-P-deb, -1]]) { const Z = -P/2; q4(F, s > 0 ? [[A,y0,b],[-A,y0,b],[-A,f,Z],[A,f,Z]] : [[-A,y0,b],[A,y0,b],[A,f,Z],[-A,f,Z]], fo(S.mur, .8), UNI, .5); if (s > 0) { av(F, -A, A, y0, y0+ep, b, [.60,.55,.48], UNI, .9); if (nv < 2) bloc(F, -A, A, y0-.02, y0+.10, b, b+.12, [.52,.50,.47], UNI, 'ahsgd'); } else ar(F, -A, A, y0, y0+ep, b, [.60,.55,.48], UNI, .9);
      for (const u of [-1, 1]) q4(F, (u*s > 0 ? [[u*A,y0,b],[u*A,f,Z],[u*A,f+ep,Z],[u*A,y0+ep,b]] : [[u*A,y0+ep,b],[u*A,f+ep,Z],[u*A,f,Z],[u*A,y0,b]]), fo(c, .85), UNI, .9); }
    if (nv < 2) bloc(F, -A, A, f+ep-.05, f+ep+.09, -P/2-.13, -P/2+.13, fo(c, .92), m === TUI ? UNI : ZIN, 'arhgd'); { const w = W/2; q4(F, [[w,H,0],[w,H,-P],[w,f,-P/2]], S.mur, S.mat); q4(F, [[-w,H,-P],[-w,H,0],[-w,f,-P/2]], S.mur, S.mat); } };
  /* corps de maison : quatre murs percés. L = [avant, droite, arrière, gauche] */
  const corps = (F, W, P, H, S, L, nv, y0 = 0) => { const f = [F, sous(F, W/2, -P/2, 1), cad(F.ox-F.nx*P, F.oz-F.nz*P, -F.nx, -F.nz), sous(F, -W/2, -P/2, -1)]; f.forEach((g, i) => { if (!L[i]) return; const w = i%2 ? P/2 : W/2, l = i ? Math.max(1, nv) : nv; if (l > 1) av(g, -w, w, y0, H, 0, S.mur, S.mat, [.6,.6,1,1]); else { perce(g, -w, w, y0, H, 0, tT(L[i]), S.mur, S.mat); if (!y0 && S.socle) { let a = -w; for (const o of L[i].filter(o => o.y0 < .3).sort((p, q) => p.a0-q.a0).concat([{ a0: w }])) { if (o.a0 > a) bloc(g, a, o.a0, 0, .38, 0, .035, S.socle, UNI, 'ahgd', .8); a = o.a1; } } } for (const o of L[i]) ouvre(g, 0, o, S, l); }); return f; };
  const fen = (a, y, w = 1.1, h = 1.25, t = 'f') => ({ a0: a-w/2, a1: a+w/2, y0: y, y1: y+h, t });
  const MU = [[.93,.88,.78],[.90,.82,.69],[.95,.93,.88],[.87,.75,.61],[.91,.86,.78],[.84,.72,.60]], TU = [[.70,.47,.34],[.64,.42,.31],[.74,.56,.42],[.60,.43,.34]], VO = [[.40,.52,.54],[.45,.55,.45],[.56,.34,.28],[.72,.72,.68],[.36,.42,.52],[.50,.38,.28]];
  /* maison : F = milieu de la façade sur rue. Rend la place du garage, pour l'allée */
  const maison = (F, ty, nv) => { const mir = rnd() < .5 ? -1 : 1, po = pick([[.24,.32,.30],[.42,.16,.13],[.20,.26,.36],[.46,.32,.20]]), m = (a, ...r) => fen(a*mir, ...r); let ga = 0;
    if (ty === 'cube') { const c = pick([[.94,.93,.90],[.90,.88,.83]]), S = { mur: c, mat: END, cadre: [.17,.18,.19], prof: .26, porte: [.25,.26,.27], garage: [.34,.35,.36] }, bo = pick([[.56,.40,.27],[.44,.32,.23],[.36,.36,.37]]), S2 = Object.assign({}, S, { mur: bo, mat: BOI }), W = 13, P = 8.5;
      corps(F, W, P, 3.5, S, [[m(-3.6, .05, 4.2, 2.45, 'b'), m(.6, .05, 1.1, 2.35, 'p'), m(4.4, .05, 2.8, 2.3, 'g')], [fen(1.5, .9, 1.8, 1.4), fen(-2, .9, 1.2, 1.4)], [fen(3, .05, 4, 2.4, 'b'), fen(-2.5, .9, 2, 1.4)], [fen(0, .9, 2.2, 1.4)]], nv); plat(F, W, P, 3.5, c, END, nv, 0);
      const f = sous(F, mir*-1.7, .9), w = 8.2, p = 7.6; corps(f, w, p, 6.55, S2, [[m(-1.6, 3.65, 3.2, 2.3, 'b'), m(2.4, 4.4, 1.4, 1.3, 'b')], [fen(1, 4.2, 1.4, 1.5)], [fen(-1.6, 4.0, 2.2, 1.6), fen(2, 4.0, 1.4, 1.6)], [fen(0, 4.2, 1.6, 1.5)]], nv, 3.3); plat(f, w, p, 6.55, bo, BOI, nv, 0); ba(f, -w/2, w/2, -p, 0, 3.3, c, UNI, .5); if (nv < 2) garde(f, mir*-1.6-1.6, mir*-1.6+1.6, 3.66, .02, 0, 'verre', nv); ga = mir*4.4; return { ga, W, P }; }
    const lon = ty === 'pierre', S = { mur: lon ? pick([[.74,.67,.55],[.68,.63,.55]]) : pick(MU), mat: lon ? PIE : END, volets: pick(VO), bois: rnd() < .6 ? [.35,.68] : null, porte: po, prof: .22, garage: pick([[.88,.87,.84], po, [.62,.62,.60]]), socle: null }; S.cerne = rnd() < .6 || lon ? fo(S.mur, lon ? 1.15 : 1.06) : null; if (!lon) S.socle = fo(S.mur, .72);
    const et = ty === 'etage' || ty === 'aile' && rnd() < .5, W = rr(9.5, 12), P = rr(7.6, 8.8), H = et ? 5.75 : lon ? 3.5 : 3.0, tc = lon && rnd() < .6 ? [.30,.32,.36] : pick(TU), tm = tc[2] > .35 && lon ? ARD : TUI, k = lon ? .85 : rr(.44, .54), x = W*.31;
    const Lf = [m(0, .05, 1.05, 2.2, 'p')].concat(ty === 'aile' ? [m(x, .85)] : [m(-x, .85), m(x, .85)]); if (W > 11 && !lon && ty !== 'aile') Lf[1] = m(-x, .05, 1.9, 2.2, 'b'); const Lc = [fen(P*.2, .9), fen(-P*.2, .9, .8, 1.1)], La = [fen(-W*.22, .05, 2.4, 2.2, 'b'), fen(W*.25, .9)]; if (et) { for (const a of ty === 'aile' ? [0, x] : [-x, 0, x]) Lf.push(m(a, 3.75, 1.05, 1.3)); Lc.push(fen(P*.18, 3.75)); La.push(fen(-W*.25, 3.75), fen(W*.25, 3.75)); }
    corps(F, W, P, H, S, [Lf, Lc, La, Lc.map(o => Object.assign({}, o))], nv); deuxPans(F, W, P, H, k, tc, tm, S, nv); souche(F, mir*-W*.27, -P*.36, H+P*.3*k, H+P/2*k+.85, S.mur, nv, .75);
    if (!et && nv < 2 && rnd() < .5 || lon) for (const s of [-1, 1]) { /* lucarnes ou châssis */ const a = s*W*.24, b = -P*.2, y = H-b*k; if (lon) { const g = sous(F, a, -.45); bloc(g, -.65, .65, H-.1, H+1.5, -1.6, 0, S.mur, END, 'agd'); ouvre(g, .02, fen(0, H+.25, .9, 1.1, 'b'), Object.assign({}, S, { prof: .05 }), 1); deuxPans(sous(g, .65, -.8, 1), 1.6, 1.3, H+1.5, .9, tc, tm, S, 2, .15, 1, .12); } else { const e = .04, u = b+.55, v = b-.55, z = t => H-t*k+.16; q4(F, [[a-.4,z(u)+e+.03,u],[a+.4,z(u)+e+.03,u],[a+.4,z(v)+e+.03,v],[a-.4,z(v)+e+.03,v]], [.10,.14,.19], UNI); q4(F, [[a-.47,z(u+.07)+e,u+.07],[a+.47,z(u+.07)+e,u+.07],[a+.47,z(v-.07)+e,v-.07],[a-.47,z(v-.07)+e,v-.07]], [.32,.32,.33], UNI); } }
    /* marquise ou auvent sur l'entrée, marche, applique */
    if (nv < 2) { bloc(F, -.95, .95, 0, .10, 0, 1.0, [.66,.63,.58], PAV, 'ahgd'); if (rnd() < .65) { const g = 1.0; q4(F, [[-1.05,2.52,g],[1.05,2.52,g],[1.05,2.95,0],[-1.05,2.95,0]], tc, tm); q4(F, [[1.05,2.42,g],[-1.05,2.42,g],[-1.05,2.85,0],[1.05,2.85,0]], [.5,.42,.34], UNI, .5); bloc(F, -1.05, 1.05, 2.42, 2.52, g-.05, g, [.5,.40,.30], UNI); for (const s of [-1, 1]) q4(F, s > 0 ? [[1.02,1.8,.02],[1.02,1.9,.02],[1.02,2.5,g-.1],[1.02,2.4,g-.1]] : [[-1.02,2.4,g-.1],[-1.02,2.5,g-.1],[-1.02,1.9,.02],[-1.02,1.8,.02]], [.45,.35,.26], UNI); } bloc(F, .72, .84, 1.85, 2.1, 0, .12, [.14,.14,.14], UNI); for (const s of [-1, 1]) bloc(F, s*(W/2-.12)-.045, s*(W/2-.12)+.045, .1, H-.15, .01, .10, [.60,.58,.55], UNI, 'agd'); }
    if (ty === 'aile') { const w = 4.6, d = 3.0, g = sous(F, mir*-(W/2-w/2), d), h = et ? 3.05 : H; corps(g, w, d+.2, h, S, [[fen(0, .05, 2.2, 2.2, 'b')], [fen(0, .9, .9, 1.2)], null, [fen(0, .9, .9, 1.2)]], nv); const r = sous(g, w/2, -2.6, 1); deuxPans(r, 5.2, w, h, k, tc, tm, S, nv, .4, 1, .35); if (nv < 2) vitre(g, -.3, .3, h+.25, h+.75, .02, VIL); }
    { const w = 3.7, d = 6, g = sous(F, mir*(W/2+w/2), -1.0), h = 2.65; corps(g, w, d, h, Object.assign({}, S, { volets: null }), [[fen(0, .02, 2.6, 2.1, 'g')], mir > 0 ? [fen(0, 1.1, .8, .8)] : null, [], mir > 0 ? null : [fen(0, 1.1, .8, .8)]], nv); deuxPans(g, w, d, h, k*.75, tc, tm, S, nv, .35, 1, .22); ga = mir*(W/2+w/2); }
    return { ga, W, P }; };
  /* clôture sur rue : muret, grille ou lames, piliers, portail, allée et pas japonais. b : distance du muret à la façade, L : largeur de la parcelle */
  const cloture = (F, L, b, ga, W, nv) => { const c = pick([[.88,.85,.78],[.80,.76,.70],[.72,.66,.56]]), h = .75, pb = 1.7, g0 = ga-pb, g1 = ga+pb, gr = pick([[.20,.22,.23],[.86,.86,.84],[.26,.34,.30]]), pil = (a, y = 1.55) => { bloc(F, a-.2, a+.2, 0, y, b-.2, b+.2, c, END, 'argd'); bloc(F, a-.26, a+.26, y, y+.08, b-.26, b+.26, [.70,.68,.63], UNI, 'arhsgd'); }, S = [[-L/2, Math.min(-.75, g0 < 0 && g1 > -.75 ? g0 : -.75)], [.75, L/2]].flatMap(([u, v]) => g0 >= u && g1 <= v ? [[u, g0], [g1, v]] : [[u, v]]).filter(([u, v]) => v-u > .3);
    ha(F, g0+.2, g1-.2, -.9, b+1.2, .025, [.62,.57,.50], PAV, .95); ha(F, -.6, .6, 1.0, b+1.0, .022, [.70,.66,.58], PAV, .95);
    for (const [u, v] of S) { bloc(F, u, v, 0, h, b-.1, b+.1, c, END, 'argd', .9); bloc(F, u, v, h, h+.06, b-.15, b+.15, [.70,.68,.63], UNI, 'arhs'); if (nv < 2) { const n = Math.max(1, Math.round((v-u)/.14)); for (const y of [h+.18, h+.62]) bloc(F, u, v, y, y+.035, b-.018, b+.018, gr, UNI, 'arh'); for (let i = 0; i <= n; i += nv ? 2 : 1) { const a = u+(v-u)*i/n; bloc(F, a-.012, a+.012, h+.06, h+.74, b-.01, b+.01, gr, UNI, nv ? 'ar' : 'ard'); } } }
    if (nv < 2) { for (const a of [g0, g1, -.75, .75]) if (Math.abs(a) <= L/2) pil(a); for (const [u, v] of [[g0+.22, g1-.22], [-.53, .53]]) { bloc(F, u, v, .12, 1.4, b-.02, b+.02, gr, PER, 'arh', .95); bloc(F, u, v, 1.4, 1.46, b-.03, b+.03, gr, UNI, 'arh'); } bloc(F, 1.05, 1.4, .95, 1.25, b+.1, b+.28, gr, UNI); } };
  const lampadaire = (x, z, nx, nz) => { const F = cad(x, z, nx, nz), c = [.15,.17,.17]; bloc(F, -.10, .10, 0, .7, -.10, .10, c, UNI, 'argdh'); bloc(F, -.045, .045, .7, 6.2, -.045, .045, c, UNI, 'argd'); bloc(F, -.035, .035, 6.12, 6.2, 0, 1.5, c, UNI, 'arhsgd'); bloc(F, -.14, .14, 6.06, 6.16, .9, 1.6, c, UNI, 'arhgd'); ba(F, -.11, .11, .95, 1.55, 6.055, [.95,.93,.85], 8.2, 1); };
  const potelets = (F, a0, a1, b) => { for (let a = a0; a <= a1; a += 1.6) { bloc(F, a-.04, a+.04, 0, .95, b-.04, b+.04, [.14,.15,.16], UNI, 'arhgd'); } };
  return { cad, sous, bloc, ha, immeuble, maison, cloture, lampadaire, potelets, PAV, UNI }; };

/* ---- plantes et bâtiments de chaque décor : [essence, hauteur, x, z, rotation] autour de la scène, de rayon R ---- */
function peuple(D, R) { seed = 31+D; const P = [], B = new Mesh(), C = CEN, pol = (a, d) => [C[0]+Math.cos(a)*(R+d), C[1]-Math.sin(a)*(R+d)], pick = l => l[rnd()*l.length|0], add = (e, h, x, z, rot = rnd()*TAU) => P.push([e, h, x, z, rot]);
  /* entier(f) : ce que f ajoute au maillage forme un tout, montré ou effacé d'un bloc : { a, n } sommets, b sa boîte. Rien sous 2,5 m : cela ne cache pas le projet */
  B.g = []; const entier = f => { const a = B.d.length, r = f(), D = B.d, b = [1e9,1e9,1e9,-1e9,-1e9,-1e9]; for (let i = a; i < D.length; i += 11) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], D[i+k]); b[k+3] = Math.max(b[k+3], D[i+k]); } if (b[4] > 2.5) B.g.push({ a: a/11, n: (D.length-a)/11, b, f: 0 }); return r; };
  const mur = (x0, z0, x1, z1, y0, y1, c) => { const q = (a, b, c2, d) => B.quad(a, b, c2, d, c, 7); q([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]); q([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]); q([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]); q([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]); };
  const uni = (x0, y0, z0, x1, y1, z1, c) => { const q = (a, b, d, e) => B.quad(a, b, d, e, c, 9); q([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]); q([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]); q([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]); q([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]); q([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]); };
  if (D === 3) { // urbain : îlots sur rue, puis arrière-plan plus haut
    const K = archi(B), ech = Math.min(1.5, Math.max(1, R/45)), n0 = (low ? 1 : 0)+(R > 75 ? 1 : 0); let av2 = '';
    for (let k = 0; k < 4; k++) { const L = R+21.5+k*46, pr = 13; for (let c = 0; c < 4; c++) { const [nx, nz] = [[0,1],[-1,0],[0,-1],[1,0]][c], deb = -L-(c%2 ? 0 : pr), fin = L+(c%2 ? 0 : pr); let t = deb;
      while (t < fin-7) { let w = Math.min(fin-t, rr(12, 20)*ech); if (fin-t-w < 8) w = fin-t; const n = Math.round(rr(5, 7.4)+k*rr(.2, 1.4)+(k > 1 && rnd() < .12 ? 6 : 0)), tr = rnd() < .16 ? rr(1.2, 3) : 0; let ty = pick(k > 1 ? ['mod','haus','brique','mod','midi'] : ['haus','midi','mod','haus','brique']); if (ty === av2) ty = pick(['haus','midi','mod','brique']); if (n > 8) ty = 'mod'; av2 = ty;
        if (rnd() > .05) { const a = t+(w-tr)/2, s = c === 0 || c === 3 ? 1 : -1; /* a croît vers la droite de qui regarde la façade */ const x = c%2 ? (c === 1 ? L : -L) : a, z = c%2 ? a : (c === 0 ? -L : L), F = K.cad(C[0]+x, C[1]+z, nx, nz), g = t < deb+1, d = t+w > fin-1 || tr > 0, droite = F.ex*(c%2 ? 0 : 1)+F.ez*(c%2 ? 1 : 0) > 0; entier(() => K.immeuble(F, w-tr, pr, ty === 'midi' ? Math.min(n, 6) : n, ty, Math.min(2, n0+k), droite ? [g, d] : [d, g])); }
        t += w; } } }
    const T = R+7.9, pas = 9*Math.max(1, R/45); for (let t = -T; t <= T; t += pas) for (const [x, z] of [[t,-T],[t,T],[-T,t],[T,t]]) if (rnd() > .1) { add('platane', rr(7, 9.5), C[0]+x, C[1]+z); K.bloc(K.cad(C[0]+x, C[1]+z, 0, 1), -.75, .75, 0, .03, -.75, .75, [.24,.21,.18], K.PAV, 'ha'); }
    if (R < 140) { const U = R+8.35; for (let t = -T+pas/2, i = 0; t <= T; t += pas, i++) if (i%2) for (const [x, z, nx, nz] of [[t,-U,0,-1],[t,U,0,1],[-U,t,-1,0],[U,t,1,0]]) K.lampadaire(C[0]+x, C[1]+z, nx, nz); for (const [nx, nz] of [[0,1],[0,-1],[1,0],[-1,0]]) for (const s of [-1, 1]) K.potelets(K.cad(C[0]+nx*(R+18.4), C[1]+nz*(R+18.4), nx, nz), s > 0 ? R*.35 : -R*.35-5, s > 0 ? R*.35+5 : -R*.35, 0); }
    for (let t = -R-55; t <= R+55; t += 14*Math.max(1, R/45)) for (const [x, z] of [[t,-R-58],[t,R+58],[-R-58,t],[R+58,t]]) if (rnd() > .25) add('platane', rr(7, 10), C[0]+x, C[1]+z); }
  if (D === 2) { // résidentiel : pavillons sur rue, haies et jardins
    const K = archi(B), n0 = (low ? 1 : 0)+(R > 75 ? 1 : 0); let av2 = '';
    for (let k = 0; k < (low ? 3 : 5); k++) { const L = R+28+k*34, pas = 23*Math.max(1, Math.min(2, R/55)), nb = Math.max(1, Math.round(2*L/pas)), p = 2*L/nb; for (let c = 0; c < 4; c++) for (let i = 0; i < nb; i++) { const t = -L+p*(i+.35), [x, z] = c === 0 ? [t,-L] : c === 1 ? [L,t] : c === 2 ? [-t,L] : [-L,-t], [nx, nz] = [[0,1],[-1,0],[0,-1],[1,0]][c], re = rr(-1.2, 1.6), F = K.cad(C[0]+x+nx*(4-re), C[1]+z+nz*(4-re), nx, nz), nv = Math.min(2, n0+k);
      let ty = pick(['etage','aile','plain','cube','pierre','aile','etage']); if (ty === av2) ty = pick(['etage','aile','plain','cube']); av2 = ty; const h = entier(() => K.maison(F, ty, nv)), b = 7.75+re, q = (a, f) => [F.ox+F.ex*a+F.nx*f, F.oz+F.ez*a+F.nz*f]; if (k < 3) K.cloture(F, p-.4, b, h.ga, h.W, nv);
      if (k < 3) { const rot = c%2 ? Math.PI/2 : 0; for (const s of [-1, 1]) if (rnd() < .75) for (const f of [b-3.2, b-9.5]) { const [hx, hz] = q(s*(p/2-.45), f); add('haie', rr(1.2, 1.6), hx, hz, rot+Math.PI/2); }
        const s = h.ga > 0 ? -1 : 1, [ax, az] = q(s*rr(5, p/2-2), rr(4.0, 5.2)); add(pick(['fruitier','bouleau','fruitier','cypres','chene']), rr(3.8, 6.5), ax, az); const [ex, ez] = q(rr(-6, 6), -rr(13, 16)); add(pick(['chene','bouleau','pin','fruitier']), rr(6, 10), ex, ez);
        for (let j = 0; j < (k ? 1 : 4); j++) { const [bx, bz] = q(s*rr(1.6, 5.5), rr(.5, .9)); add(pick(['buisson','fleuri','lavande','buisson'].filter(e => e !== 'lavande')), rr(.55, 1.1), bx, bz); } }
      else { const [ax, az] = q(rr(-9, 9), rr(-15, 6)); add(pick(['chene','bouleau','pin']), rr(6, 11), ax, az); } } }
    if (R < 140) for (let t = -R-6; t <= R+7; t += 22) for (const [x, z, nx, nz] of [[t,-R-7.4,0,-1],[t,R+7.4,0,1],[-R-7.4,t,-1,0],[R+7.4,t,1,0]]) K.lampadaire(C[0]+x, C[1]+z, nx, nz);
    for (let i = 0; i < 9; i++) { const [x, z] = pol(rr(.6, 3.9), 4.2); add(pick(['fruitier','bouleau','fleuri','buisson']), rr(1.1, 1.4), x, z); if (i%3 === 0) add('bouleau', rr(6, 8), x, z); } }
  if (D === 1) { [[2.05,5,10.2],[2.55,8,9.2],[1.45,7.5,9.6],[3.05,6,10.8],[1.0,12,11],[2.32,17,11.5],[3.5,12,9.4],[.45,10,9],[4.6,14,9.8]].forEach(([a, d, h]) => add('pin', h, ...pol(a, d))); [[2.78,9,6.6],[2.84,10,7.6],[2.90,9.2,6.9],[1.72,13,7.2],[1.78,14,6.3]].forEach(([a, d, h]) => add('cypres', h, ...pol(a, d))); for (let i = 0; i < 46; i++) add(rnd() < .22 ? 'fleuri' : 'buisson', rr(.9, 2.1), ...pol(rr(.7, 3.7), rr(5, 13))); }
  if (D === 4) { /* BORD DE MER : pinède clairsemée côté terre, garrigue, oyats sur la dune */
    const cq = (x, z) => cote(x-C[0], z-C[1]), libre = (x, z, e, n0 = 0) => { for (let i = n0; i < P.length; i++) if (Math.hypot(P[i][2]-x, P[i][3]-z) < e) return false; return true; };
    for (const [a, d, h, e] of [[1.52,5,9.6,'parasol'],[1.36,9.5,11,'parasol'],[1.22,6.5,8.2,'alep'],[3.66,6.5,10.2,'parasol'],[3.86,10.5,8.8,'alep'],[4.02,6,11.2,'parasol']]) { const [x, z] = pol(a, d); if (cq(x, z) < -6) add(e, h, x, z); }
    for (let i = 0, n = 0; i < 4000 && n < (low ? 60 : 105); i++) { const d = 7+Math.pow(rnd(), .75)*82, [x, z] = pol(rnd()*TAU, d), g = vn(x*.040+5, z*.040+17); if (cq(x, z) > -13 || g < .50-.12*ss(20, 70, d) || !libre(x, z, 4.4)) continue; add(rnd() < .60 ? 'parasol' : 'alep', rr(7, 12)*(.82+.3*g), x, z); n++; }
    const n0 = P.length; for (let i = 0, n = 0; i < 5000 && n < (low ? 110 : 260); i++) { const [x, z] = pol(rnd()*TAU, 4+Math.pow(rnd(), 1.1)*58), g = vn(x*.10+3, z*.10+8), c = cq(x, z); if (c > -6 || g < .47 || !libre(x, z, 1.25, n0)) continue; const h = rr(.5, 1.7)*(.55+.75*g)*(.50+.50*ss(3, 16, Math.hypot(x-C[0], z-C[1])-R)); add(rnd() < .72 ? 'lentisque' : 'romarin', c > -11 ? h*.6 : h, x, z); n++; }
    for (let i = 0, n = 0; i < 12000 && n < (low ? 160 : 420); i++) { const u = rr(-1, 1)*(R+62), k = R+rr(-2, 12), x = C[0]+MER[0]*k+.6*u, z = C[1]+MER[1]*k-.8*u, c = cq(x, z), g = vn(x*.22+9, z*.22+2); if (Math.hypot(x-C[0], z-C[1]) < R+2 || c < -11 || c > -2.6 || g < .30+.36*ss(-6.5, -2.6, c)) continue; add('oyat', rr(.75, 1.55)*(.7+.5*g), x, z); n++; }
    /* palmiers (01/01/2027) : cocotiers penchés vers l'eau en haut de plage, Phoenix et Washingtonia derrière, Chamaerops au pied ; par bouquets, pour laisser voir la mer */
    if (window.BPO_flore) { const s0 = seed, large = Math.atan2(-MER[1], MER[0]), pal = []; seed = 77;
      const pose = (e, h, u, c0, q, rot) => { /* u : le long du rivage ; c0 : recul sur la ligne d'eau */ let k = R+40; for (let i = 0; i < 400 && cq(C[0]+MER[0]*k+.6*u, C[1]+MER[1]*k-.8*u) > c0; i++) k -= .25; const x = C[0]+MER[0]*k+.6*u, z = C[1]+MER[1]*k-.8*u; if (Math.hypot(x-C[0], z-C[1]) < R+3 || pal.some(p => Math.hypot(p[0]-x, p[1]-z) < (h > 3 ? 2.6 : 1.5)) || P.some(p => p[1] > 5 && Math.hypot(p[2]-x, p[3]-z) < 4)) return; add(e, h, x, z, rot == null ? rnd()*TAU : rot); P[P.length-1].q = q; pal.push([x, z]); };
      const G = [[-.95,1],[-.38,0],[.42,1],[1.05,0]].slice(0, low ? 3 : 4); G.forEach(([m, lou], i) => { const u = m*(R+20); pose('cocotier', rr(9, 11.5), u, -5.5, { graine: i%3, pen: lou ? 70 : 50 }, large+rr(-.35, .35)); pose('cocotier', rr(10, 13), u+rr(4, 5.5), -7.5, { graine: (i+1)%3, pen: 30 }, large+rr(-.7, .7)); if (!low) pose('cocotier', rr(7, 9), u-rr(3.5, 5), -7, { graine: (i+2)%3, pen: lou ? 50 : 15 }, large+rr(-.5, .5));
        if (lou) pose('phoenix', rr(6.5, 8.5), u+rr(-2, 2)+9, -11, { graine: i%2 }); else { pose('washingtonia', rr(12, 15), u+8, -11, { graine: 1 }); pose('washingtonia', rr(9, 12), u+11, -10, { graine: 2 }); } for (let j = 0; j < (low ? 1 : 3); j++) pose('chamaerops', rr(1.1, 2.1), u+rr(-9, 12), rr(-11, -7.5), { graine: j%2 }); }); seed = s0; } }
  if (D === 4 || D === 5 || D === 6) { // bosquets d'épicéas : des trouées laissent voir les sommets ; au-delà, la forêt des versants (Moteur.foret)
    if (D === 5 && !PERSO) for (let i = 0, n = 0; i < 2600 && n < 210; i++) { const d = 7+Math.pow(rnd(), .8)*125, [x, z] = pol(rnd()*TAU, d), g = vn(x*.045+11, z*.045+3); if (g < .60-.10*ss(30, 110, d)) continue; const h = rr(6, 17)*(.72+.45*g); if (P.some(p => Math.hypot(p[2]-x, p[3]-z) < (p[1]+h)*.115)) continue; add('epicea', h, x, z); n++; }
    /* blocs erratiques : icosaèdres subdivisés, taillés par quelques plans, puis usés */
    const G = (1+Math.sqrt(5))/2, V0 = [[-1,G,0],[1,G,0],[-1,-G,0],[1,-G,0],[0,-1,G],[0,1,G],[0,-1,-G],[0,1,-G],[G,0,-1],[G,0,1],[-G,0,-1],[-G,0,1]].map(v3.norm), F0 = [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
    const roc = (x, z, t, mm = 0) => entier(() => roc1(x, z, t, mm)), roc1 = (x, z, t, mm) => { const y = relief(x, z), pl = Array.from({ length: 11 }, () => [v3.norm([rr(-1, 1), rr(-.6, 1), rr(-1, 1)]), rr(.52, .86)]), ex = [rr(.8, 1.35), rr(.55, .85), rr(.8, 1.25)], a = rnd()*TAU, ca = Math.cos(a), sa = Math.sin(a), s = rnd()*50, to = rr(.42, .56);
      const pt = d => { let r = 1; for (const [n, c] of pl) { const k = v3.dot(d, n); if (k > .01) r = Math.min(r, c/k); } r *= .93+.14*vn(d[0]*3.2+s, d[1]*3.2+d[2]*2.1+s); const p = [d[0]*r*ex[0]*t, d[1]*r*ex[1]*t, d[2]*r*ex[2]*t]; return [x+p[0]*ca-p[2]*sa, y+p[1]+t*.18, z+p[0]*sa+p[2]*ca]; };
      const nt = d => { const e = .16, u = v3.norm(v3.cross(d, Math.abs(d[1]) > .8 ? [1,0,0] : [0,1,0])), w = v3.cross(d, u), q = (a, k) => pt(v3.norm(v3.add(d, a, k))), N = v3.norm(v3.cross(v3.sub(q(u, e), q(u, -e)), v3.sub(q(w, e), q(w, -e)))); return v3.dot(N, [d[0]*ca-d[2]*sa, d[1], d[0]*sa+d[2]*ca]) < 0 ? N.map(k => -k) : N; };
      const tri = (A, B2, C2, n) => { if (n) { const m = (p, q) => v3.norm(v3.add(p, q)), ab = m(A, B2), bc = m(B2, C2), ac = m(A, C2); tri(A, ab, ac, n-1); tri(ab, B2, bc, n-1); tri(ac, bc, C2, n-1); tri(ab, bc, ac, n-1); return; } const p = [A, B2, C2].map(pt); let N = v3.norm(v3.cross(v3.sub(p[1], p[0]), v3.sub(p[2], p[0]))); if (v3.dot(N, [A[0]*ca-A[2]*sa, A[1], A[0]*sa+A[2]*ca]) < 0) N = N.map(q => -q);
        const lis = [A, B2, C2].map(d => v3.norm(v3.add(N, nt(d), 3))); p.forEach((q, i) => { const g = to*(D === 4 ? (1.34+.10*vn(q[0]*2, q[2]*2))*(.62+.38*ss(-1.1, .3, q[1])) : 1)*(.82+.34*vn(q[0]*5+s, q[1]*6+q[2]*5)), mo = mm ? ss(-.35, .45, lis[i][1]+(vn(q[0]*2.3+s, q[2]*2.3)-.5)*1.3)*mm : .55*ss(.45, .62, vn(q[0]*2.3+s, q[2]*2.3))*ss(.40, .70, lis[i][1]); B.v(q, lis[i], mm ? [g*(1-mo)+mo*.27, g*(1-mo)+mo*.34, g*.95*(1-mo)+mo*.155] : D === 4 ? [g*1.02, g*.97, g*.88] : [g*(1-mo*.28), g*(1-mo*.08), g*(.95-mo*.50)], 9.45, 1); }); };
      for (const f of F0) tri(V0[f[0]], V0[f[1]], V0[f[2]], t > .7 && !low ? 3 : 2); };
    if (D === 5) for (let i = 0; i < 34; i++) { const [x, z] = pol(rnd()*TAU, rr(3, 30)), t = .22+Math.pow(rnd(), 2.2)*1.35; if (PERSO && !PERSO.rocher(x-C[0], z-C[1], i)) continue; roc(x, z, t); if (t > .6) for (let j = 0; j < 3; j++) roc(x+rr(-2.2, 2.2)*t, z+rr(-2.2, 2.2)*t, t*rr(.15, .4)); }
    if (D === 4) { /* éboulis au pied des caps, quelques blocs sur la grève */
      for (let i = 0, n = 0; i < 900 && n < (low ? 40 : 84); i++) { const sg = rnd() < .5 ? -1 : 1, u = sg*(FLAT+24+Math.pow(rnd(), .8)*150), v = FLAT+rr(-60, 170), x = MER[0]*v+.6*u, z = MER[1]*v-.8*u, c = cote(x, z), k = ss(24, 110, Math.abs(u)-FLAT); if (c < -9 || c > 11 || rnd() > .12+.88*k) continue; roc(C[0]+x, C[1]+z, (.35+Math.pow(rnd(), 1.8)*2.2)*(.45+.65*k)); n++; }
      for (let i = 0; i < 18; i++) { const [x, z] = pol(rnd()*TAU, rr(6, 40)); if (cote(x-C[0], z-C[1]) < -7) roc(x, z, .18+Math.pow(rnd(), 2)*.7); } }
    if (D === 6) { /* FORÊT : futaie de hêtres et de chênes mêlée d'épicéas et de bouleaux ; au-delà de 85 m, les arbres-images de monteForet */
      const libre = (x, z, e, n0 = 0) => { for (let i = n0; i < P.length; i++) if (Math.hypot(P[i][2]-x, P[i][3]-z) < e) return false; return true; };
      for (let i = 0, n = 0; i < 9000 && n < (low ? 330 : 620); i++) { const d = 6.5+Math.sqrt(rnd())*79, [x, z] = pol(rnd()*TAU, d), g = vn(x*.05+3, z*.05+9), e = rnd(), pr = ss(5, 45, d); if (d < 16 && g < .5) continue; if (!libre(x, z, 4.2+2.2*g)) continue;
        const es = g > .70 ? (e < .75 ? 'epicea' : 'hetre') : e < .62 ? 'hetre' : e < .84 ? 'chenef' : e < .95 ? 'bouleauf' : 'epicea'; add(es, (es === 'bouleauf' ? rr(12, 17) : es === 'epicea' ? rr(13, 24) : rr(15, 20))*(.80+.32*pr), x, z); n++; }
      const n0 = P.length; for (let i = 0, n = 0; i < 1500 && n < (low ? 60 : 135); i++) { const [x, z] = pol(rnd()*TAU, 3.5+Math.pow(rnd(), 1.3)*46), g = vn(x*.09+21, z*.09+2); if (g < .48 || !libre(x, z, 1.5)) continue; add('gaulis', rr(1.3, 5.2)*(.6+.6*g), x, z); n++; }
      for (let i = 0, n = 0; i < 4000 && n < (low ? 110 : 330); i++) { const [x, z] = pol(rnd()*TAU, 2.2+Math.pow(rnd(), 1.25)*40), g = vn(x*.13+7, z*.13+31); if (g < .56 || !libre(x, z, .85, n0)) continue; add('fougere', rr(.55, 1.05), x, z); n++; }
      for (let i = 0; i < 46; i++) { const [x, z] = pol(rnd()*TAU, rr(5, 42)); add('ronce', rr(.5, .95), x, z); }
      for (let i = 0; i < 16; i++) { const [x, z] = pol(rnd()*TAU, rr(3, 34)), t = .25+Math.pow(rnd(), 2)*1.0; roc(x, z, t, .95); if (t > .55) roc(x+rr(-1.8, 1.8)*t, z+rr(-1.8, 1.8)*t, t*.3, .95); }
      /* chablis et souches */
      const fut = (A, Z2, r0, r1, m0) => { const N = 11, M = 10, d = v3.norm(v3.sub(Z2, A)), u = v3.norm(v3.cross(d, Math.abs(d[1]) > .8 ? [1,0,0] : [0,1,0])), w = v3.cross(d, u), q = (i, j) => { const k = i/M, g = j/N*TAU, n = [0,1,2].map(h => u[h]*Math.cos(g)+w[h]*Math.sin(g)), r = (r0+(r1-r0)*k)*(.9+.22*vn(k*7+m0, j%N*1.3+m0)); return [[0,1,2].map(h => A[h]+(Z2[h]-A[h])*k+n[h]*r), n]; }, co = p => { const m = ss(-.1, .7, p[1][1])*ss(.30, .55, vn(p[0][0]*1.4+m0, p[0][2]*1.4)); return [.33-.08*m, .27+.06*m, .215-.075*m]; };
          const couche = Math.abs(d[1]) > .7 ? 6 : 6.4+.08*Math.round((Math.atan2(d[2], d[0])/Math.PI+1)%1*40)/40; // bille couchée : la direction de son axe suit la matière
          for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) for (const p of [q(i,j), q(i+1,j), q(i+1,j+1), q(i,j), q(i+1,j+1), q(i,j+1)]) B.v(p[0], p[1], co(p), couche, 1);
          for (const [i, s] of [[0, -1], [M, 1]]) for (let j = 0; j < N; j++) for (const p of [i ? Z2 : A, q(i, j)[0], q(i, j+1)[0]]) B.v(p, d.map(h => h*s), [.62,.50,.34], 9, 1); };
      for (let i = 0; i < 7; i++) { const [x, z] = pol(rnd()*TAU, rr(6, 28)), L = rr(4, 10), g = rnd()*TAU, r = rr(.14, .30), X = x+Math.cos(g)*L, Z = z+Math.sin(g)*L; if (Math.hypot(X-C[0], Z-C[1]) < R+3) continue; fut([x, relief(x, z)+r*.7, z], [X, relief(X, Z)+r*.45, Z], r, r*.55, i*3.1); }
      for (let i = 0; i < 8; i++) { const [x, z] = pol(rnd()*TAU, rr(4, 26)), y = relief(x, z), r = rr(.18, .34); fut([x, y-.2, z], [x+.03, y+rr(.25, .6), z], r*1.35, r, 40+i*2.3); } }
  }
  if (D === 7) { const E = R+66, pas = 2.5*Math.max(1, R/40); for (let z = -E; z < E; z += pas) for (let x = -E; x < E; x += 1.38*Math.max(1, R/40)) { const r = Math.hypot(x, z); if (r < R+7 || r > E || (z > R*.4 && r > R+26) || Math.abs(x+R*.2) < 2.2) continue; add('vigne', rr(1.25, 1.5), C[0]+x, C[1]+z, rnd() < .5 ? 0 : Math.PI); } for (let i = 0; i < 9; i++) { const [x, z] = pol(1.9+i*.045, 70); add('cypres', rr(8, 11), x, z); } for (const [a, d, h, e] of [[2.6,5,8.5,'pin'],[.9,6,6,'fruitier'],[3.5,6,7,'chene'],[1.2,75,10,'pin']]) { const [x, z] = pol(a, d); add(e, h, x, z); }
    { const [x, z] = pol(2.15, 92), y = relief(x, z)-.3; const c = [.86,.77,.62]; mur(x-9, z-4.5, x+9, z+4.5, y, y+6, c); B.quad([x-9.5,y+5.9,z-5],[x+9.5,y+5.9,z-5],[x+9.5,y+8.2,z],[x-9.5,y+8.2,z],[.72,.42,.29],8); B.quad([x-9.5,y+8.2,z],[x+9.5,y+8.2,z],[x+9.5,y+5.9,z+5],[x-9.5,y+5.9,z+5],[.72,.42,.29],8); } }
  return { P, B }; }
const DECORS = [['jardin','Jardin',1],['plaine','Plaine',0],['residentiel','Résidentiel',2],['urbain','Urbain',3],['mer','Bord de mer',4],['montagne','Montagne',5],['foret','Forêt',6],['vignes','Vignes',7],['studio','Studio blanc',9],['studiog','Studio quadrillé',10]].concat(window.BPO_ville ? [['ville','Ville photo',8]] : []);
/* versants : anneaux resserrés, triangles indexés ; [positions et normales comme les autres sols, indices] */
function versants() { const N = low ? 320 : 640, R = [0]; for (let r = 3; r < 1690; r *= r < (DEC === 4 ? Math.max(18, FLAT-12) : 60) ? 1.17 : low ? 1.034 : 1.019) R.push(r); const n = R.length, o = new Float32Array((n*(N+1))*11), e = new Uint32Array((n-1)*N*6); let k = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j <= N; j++) { const a = (j%N+(i&1)*.5)/N*TAU, x = CEN[0]+Math.cos(a)*R[i], z = CEN[1]+Math.sin(a)*R[i], p = Math.max(.6, R[i]*.006), y = relief(x, z), u = v3.norm([relief(x-p, z)-relief(x+p, z), 2*p, relief(x, z-p)-relief(x, z+p)]); o.set([x, y-.03, z, u[0], u[1], u[2], 1, 1, 1, 5, 1], k); k += 11; }
  k = 0; for (let i = 0; i < n-1; i++) for (let j = 0; j < N; j++) { const a = i*(N+1)+j, b = a+N+1; e.set(i&1 ? [a, b, b+1, a, b+1, a+1] : [a, b, a+1, a+1, b, b+1], k); k += 6; } return [o, e]; }
/* cyclo : sol, gorge, murs, sur un carré à angles arrondis de demi-côté FLAT */
function cyclo(m) { const H = FLAT, rc = 6, rv = 3, top = Math.max(9, H*.5), P = [], NA = 14; for (let k = 0; k < 4; k++) for (let i = 0; i <= NA; i++) { const a = k*Math.PI/2+i/NA*Math.PI/2, sx = k === 0 || k === 3 ? 1 : -1, sz = k < 2 ? 1 : -1; P.push([sx*(H-rc), sz*(H-rc), Math.cos(a), Math.sin(a)]); }
  const pt = (p, s, y, f) => [[CEN[0]+p[0]+p[2]*(rc-s), y, CEN[1]+p[1]+p[3]*(rc-s)], [-p[2]*Math.sin(f), Math.cos(f), -p[3]*Math.sin(f)]], A = [[rv, 0, 0]]; for (let i = 1; i <= 12; i++) { const f = i/12*Math.PI/2; A.push([rv-rv*Math.sin(f), rv-rv*Math.cos(f), f]); } A.push([0, top, Math.PI/2]);
  const pose = (a, b, c) => { for (const q of [a, b, c]) m.v([q[0][0], q[0][1]-.012, q[0][2]], q[1], [1,1,1], M.SOL, 1); }; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i+1)%P.length]; pose([[CEN[0], 0, CEN[1]], [0,1,0]], pt(a, ...A[0]), pt(b, ...A[0])); for (let j = 0; j+1 < A.length; j++) { const q = [pt(a, ...A[j]), pt(b, ...A[j]), pt(b, ...A[j+1]), pt(a, ...A[j+1])]; pose(q[0], q[1], q[2]); pose(q[0], q[2], q[3]); } } }
/* lumière du plateau : grande source douce et blanche, toujours haute ; l'heure ne fait que tourner sa direction */
const LUM9 = { zen: [.86,.87,.89], hor: [.84,.84,.85], glow: [0,0,0], ex: .74, sun: [4.3,4.25,4.2], lamp: 0 }, so9 = S => { const l = Math.hypot(S.d[0], S.d[2]) || 1; return Object.assign({}, S, { d: [S.d[0]/l*.52, .854, S.d[2]/l*.52], el: 58.6 }); };
function terrain(m) {
  if (DEC > 8 && !PERSO) return cyclo(m);
  const R = [0], N = 128; for (let r = 3; r < 1700; r *= 1.115) R.push(r);
  const P = (i, j) => { const a = j/N*TAU, x = CEN[0]+Math.cos(a)*R[i], z = CEN[1]+Math.sin(a)*R[i]; return [x, relief(x, z)-.03, z]; };
  const n = p => { const e = Math.max(.5, Math.hypot(p[0]-CEN[0], p[2]-CEN[1])*.03); return v3.norm([relief(p[0]-e,p[2])-relief(p[0]+e,p[2]), 2*e, relief(p[0],p[2]-e)-relief(p[0],p[2]+e)]); };
  for (let i = 0; i < R.length-1; i++) for (let j = 0; j < N; j++) for (const p of [P(i,j), P(i+1,j), P(i+1,j+1), P(i,j), P(i+1,j+1), P(i,j+1)]) m.v(p, n(p), [.4,.45,.2], M.SOL, 1);
}
function herbes(n) { const o = new Float32Array(n*8); seed = 99; for (let i = 0; i < n; i++) o.set([rnd(), 0, rnd(), rr(.05,.125), rnd()*TAU, rr(.2,.9), rnd(), 0], i*8); return o; }

/* une plante du volet « Végétation », vue seule, profite du même décor */
const BD = () => window.BPO_decor, edite = () => !!(BD() && BD().edite()); /* éditeur de décor ouvert : même vue que la scène */
const choisi = () => BD() && enScene() && BD().prevu() ? 'perso' : st.decor; /* le décor habituel qui agit sur les objets ; aucun sous un décor sculpté, même en préparation */
/* objets montrés seuls avec ce moteur (02/01/2027) : les plantes, et ceux qui brûlent, chacun avec son décor et son heure */
const FEU = () => window.BPO_feu, feuSeul = () => !!(FEU() && FEU().MODES[MODE]), cleS = () => !feuSeul() ? ['ds', 'hs'] : [['dc', 'hc'], ['dx', 'hx'], ['dy', 'hy'], ['dn', 'hn']][FEU().MODES[MODE]-1];
const enScene = () => MODE === 'scene' || edite(), heure = () => enScene() ? st.h : st[cleS()[1]], leDecor = () => enScene() ? (BD() && BD().carte() && mot && mot.persoPret() ? 'perso' : st.decor) : st[cleS()[0]], SEULE = { mode: 'vegetation', x: 0, y: 0, z: 0, rotX: 0, rotY: 0, rotZ: 0 }, SEULF = Object.assign({}, SEULE);

/* ---- moteur ---- */
function Moteur(cv) {
const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw Error('WebGL 2 absent');
gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float'); const ANI = gl.getExtension('EXT_texture_filter_anisotropic');
/* compilation en deux temps : « lance » ne bloque pas, « acheve » attend et relève les uniformes */
const PAR = gl.getExtension('KHR_parallel_shader_compile');
const lance = (vs, fs, q = 0, pl = 0) => { [vs, fs] = [vs, fs].map(s => s.replace('#version 300 es', '#version 300 es\n#define QUAL '+q+'\n#define PLUIE '+pl)); const sh = [], p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); sh.push(o); }
  gl.linkProgram(p); return { p, sh }; };
const pret = o => !PAR || gl.getProgramParameter(o.p, PAR.COMPLETION_STATUS_KHR);
const acheve = ({ p, sh }) => { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(sh.map(o => gl.getShaderInfoLog(o)).join(' ')+gl.getProgramInfoLog(p)); sh.forEach(o => gl.deleteShader(o)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); } return { p, u }; };
const prog = (vs, fs, q) => acheve(lance(vs, fs, q));
const jeux = []; let P = null, Q = 0, PL = 0, plKO = false, plu = 0, mou = 0; // Q : niveau en service ; PL : programmes de pluie ; plu, mou : pluie et mouillé, en fondu
const P0 = { objD: prog(VS_OBJ, FS_OBJD), decD: prog(VS_DEC, FS_NONE), leafD: prog(VS_LEAF, FS_LEAFD), vegD: prog(VS_VEG, FS_LEAFD), sapD: prog(VS_SAP, FS_LEAFD), trvD: prog(VS_TRV, FS_NONE),
  bright: prog(VS_FULL, FS_BRIGHT), down: prog(VS_FULL, FS_DOWN), up: prog(VS_FULL, FS_UP), rays: prog(VS_FULL, FS_RAYS), fin: prog(VS_FULL, FS_FINAL) };
const LISTE = (q, pl) => Object.assign(pl ? { goutte: [VS_PLUIE, FS_PLUIE] } : {}, { obj: [VS_OBJ, FS_OBJ], dec: [VS_DEC, FS_DEC], leaf: [VS_LEAF, FS_LEAF], blade: [VS_BLADE, FS_BLADE], sky: [VS_FULL, FS_SKY], eau: [VS_OBJ, FS_EAU], veg: [VS_VEG, FS_VEG], sap: [VS_SAP, FS_SAP], trv: [VS_TRV, variante('TRONC')], mer: [VS_MER, FS_MER], ville: [VS_VILLE, FS_VILLE] }, q ? { gi: [VS_FULL, FS_GI], flou: [VS_FULL, FS_FLOU] } : {}, q > 1 ? { nua: [VS_FULL, FS_NUA] } : {});
const tout = (q, pl = 0) => { const l = LISTE(q, pl); for (const k in l) l[k] = lance(l[k][0], l[k][1], q, pl); return l; };
/* un niveau se prépare pendant que la vue tourne au niveau d'avant ; si la carte le refuse, on s'en tient au précédent */
let plafond = 2, prep = null, hist = 0, VPp = null, NFp = [1, 2], calmeN = 0, camP = ''; const nPas = () => calmeN > 3 ? 1 : 0;
const prend = (q, pl = 0) => { P = jeux[q+3*pl]; if (q !== Q) hist = 0; Q = q; PL = pl; };
/* programmes des rues et des bâtiments : lancés au premier besoin ; en attendant, celui du décor les montre sans leurs matières */
const bats = {}, rues = {}; let batA = false, batG = [], batF = false; const variante = d => FS_DEC.replace('#version 300 es', '#version 300 es\n#define '+d);
/* (31/12/2026) phares des vehicules, la nuit : FS_PHARE eclaire ce que l'image montre deja (multiplication, d'apres la profondeur) ; en Rapide, une nappe au sol. FS_FEU : l'eclat des optiques */
const PHN = 8, phP = {};
const VS_PHARE = LIB+`uniform vec4 uPa[8],uPd[8],uPc[8],uPs[8];uniform vec4 uPn4;uniform float uPla,uPy;out vec2 q;out vec3 vP;flat out int vI;void main(){vI=-1;vP=vec3(0);if(uPla<.5){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,0.,1.);return;}
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);q=c;if(uPla>1.5){vP=vec3(mix(uPn4.x,uPn4.z,c.x),uPy,mix(uPn4.y,uPn4.w,c.y));gl_Position=uVP*vec4(vP,1.);return;} /* une nappe pour tout un sol plat */
  vI=gl_InstanceID;float l=mix(-.2,26.,c.y);vP=uPs[vI].xyz+uPd[vI].xyz*l+uPc[vI].xyz*(c.x*2.-1.)*(1.8+l*1.15);vP.y+=.05;gl_Position=uVP*vec4(vP,1.);}`;
const FS_PHARE = LIB+`in vec2 q;in vec3 vP;flat in int vI;out vec4 o;uniform highp sampler2D uDep;uniform mat4 uIVP;uniform vec4 uPa[8],uPd[8],uPc[8],uPr[8],uPs[8];uniform float uPla;uniform int uPn;
vec3 lieu(ivec2 p){vec2 s=vec2(textureSize(uDep,0));vec4 h=uIVP*vec4((vec2(p)+.5)/s*2.-1.,texelFetch(uDep,p,0).r*2.-1.,1.);return h.xyz/h.w;}
vec3 court(vec3 a,vec3 b){return dot(a,a)<dot(b,b)?a:b;}
float phare(vec3 v,vec3 D,vec3 C,vec3 H,vec3 N){float f=dot(v,D);if(f<=.02)return 0.;float d=length(v),a=dot(v,C)/f,b=dot(v,H)/f,e=exp(-a*a*4.2)*mix(.045,1.,smoothstep(.035,-.03,b))*smoothstep(-1.1,-.18,b);
  return e*(1./(1.+d*d*.020))*smoothstep(48.,22.,d)*mix(.42,1.,smoothstep(-.02,.45,dot(N,-v)/d));}
/* obstacle entre le point et le phare, lu dans la profondeur de l'image : ce que la vue ne montre pas ne fait pas d'ombre */
float libre(vec3 w,vec3 L){vec3 e=L-w;float n=length(e),r=0.,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(n<.8)return 1.;for(int k=0;k<20;k++){float t=(float(k)+j)/20.;t=mix(.3/n,1.-.45/n,t*t*.6+t*.4);vec3 p=w+e*t;p.y+=.12*(1.-t);vec4 h=uVP*vec4(p,1.);if(h.w<=0.)break;vec2 u=h.xy/h.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;vec3 z=lieu(ivec2(u*vec2(textureSize(uDep,0))));float g=length(p-uEye)-length(z-uEye);if(g>.10+.004*length(p-uEye)&&g<3.5)r+=1.;}return 1.-smoothstep(.4,3.2,r);}
void main(){vec3 w=vP,N=vec3(0,1,0);if(uPla<.5){ivec2 p=ivec2(q*vec2(textureSize(uDep,0)));if(texelFetch(uDep,p,0).r>.99999)discard;w=lieu(p);
    vec3 X=court(lieu(p+ivec2(1,0))-w,w-lieu(p-ivec2(1,0))),Y=court(lieu(p+ivec2(0,1))-w,w-lieu(p-ivec2(0,1)));N=normalize(cross(X,Y));if(dot(N,uEye-w)<0.)N=-N;}
  if(uPla>.5)for(int j=0;j<vI;j++){vec3 r=w-uPs[j].xyz;float l=dot(r,uPd[j].xyz);if(l>-.2&&l<26.&&abs(dot(r,uPc[j].xyz))<1.8+l*1.15)discard;} /* une seule nappe par point : elles se multiplieraient */
  vec3 c=vec3(0);for(int i=0;i<uPn;i++){vec3 A=uPa[i].xyz,D=uPd[i].xyz,C=uPc[i].xyz;if(dot(w-A,w-A)>2400.)continue;vec3 H=normalize(cross(C,D));if(H.y<0.)H=-H;float g=uPa[i].w,k=g>.01?.5:.8;
    float f=k*(phare(w-A-C*g,D,C,H,N)+(g>.01?phare(w-A+C*g,D,C,H,N):0.));if(uPla>.5)f*=smoothstep(25.5,16.,dot(w-A,D));else if(f>.006)f*=libre(w,A+D*.1);c+=vec3(1.,.93,.80)*uPd[i].w*f;vec3 r=w-uPr[i].xyz;float z=-dot(r,D);if(z>0.&&uPla<.5)c+=vec3(1.,.035,.02)*uPd[i].w*.10*exp(-dot(r,r)*.40)*smoothstep(.05,.6,dot(N,-r)/(length(r)+.01))*smoothstep(0.,.25,z);}
  c*=uLamp*26.;o=vec4(c/(1.+max(c.r,max(c.g,c.b))*.075),1.);}`;
const VS_FEU = LIB+`uniform vec4 uFp[64],uFc[64];uniform vec3 uR,uU;out vec2 q;out vec4 vK;void main(){vec4 p=uFp[gl_InstanceID];vK=uFc[gl_InstanceID];q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 e=uEye-p.xyz;float l=length(e),s=max(p.w,l*.006);vec3 w=p.xyz+e/l*min(.14,l*.3);gl_Position=uVP*vec4(w+(uR*q.x+uU*q.y)*s,1.);}`;
const FS_FEU = LIB+`in vec2 q;in vec4 vK;out vec4 o;void main(){float r=length(q);if(r>1.)discard;float b=1.-r;o=vec4(vK.rgb*vK.a*uLamp*(exp(-r*r*90.)*9.+exp(-r*11.)*1.5+exp(-r*4.)*.10)*b,0.);}`;
const progPhare = k => { const o = phP[k] || (phP[k] = { l: lance(k ? VS_FEU : VS_PHARE, k ? FS_FEU : FS_PHARE, 0, 0) }); if (o.l && pret(o.l)) { const l = o.l; o.l = null; try { o.p = acheve(l); } catch (e) { console.warn('[ambiance] phares :', String(e && e.message).slice(0, 400)); } } return o.p || null; };
const POISSON = /^hm_an-(carpe|truite|dauphin)/, nageP = {}; /* (31/12/2026) les poissons sous la surface de la mer et des lacs, vus par transparence */
const VS_NAGE = VS_OBJ, FS_NAGE = LIB+SHADOW+`in vec3 vW,vN,vC;in vec2 vU,vM;uniform sampler2D uMap;uniform float uNiv,uMerP;out vec4 o;
void main(){vec3 E=uEye-vW,V=normalize(E),N=normalize(vN);float d=uNiv-vW.y,h=uEye.y-vW.y;if(d<=0.||uEye.y<=uNiv||dot(N,V)<0.)discard;float cr=1./max(sqrt(1.-(1.-V.y*V.y)*.565),.4);
  vec4 z=uVP*vec4(vW+E*clamp((d+(uMerP>.5?.35:.03))/h,0.,1.),1.);gl_FragDepth=clamp(z.z/z.w*.5+.5,0.,1.);
  vec3 am=ambient(vec3(0,1,0))*.95+uSunC*max(uSun.y,0.)*.28*(.55+.45*max(dot(N,uSun),0.)),tr=exp(-d*(.5+cr)*(uMerP>.5?vec3(.34,.085,.060):vec3(.42,.165,.150))),pr=(uMerP>.5?vec3(.007,.046,.074):vec3(.010,.038,.036))*am;
  vec3 c=pow(texture(uMap,vU).rgb,vec3(2.2))*am*(.6+.4*max(N.y,0.))*tr+pr*(1.-tr);o=vec4(fog(c,vW),.92*exp(-d*cr*.38)*(1.-pow(1.-V.y,4.)));}`;
/* (31/12/2026) sous la mer : posidonies autour de l'œil et particules en suspension. Aucun tampon : tout se calcule du numéro de l'instance */
const VS_POSI = LIB+`uniform vec2 uGr;uniform vec3 uR;out vec3 vW,vN;out float vH;
void main(){int n=int(uGr.x),k=gl_InstanceID;vec2 c=vec2(k%n,k/n)-floor(uGr.x*.5)+floor(uEye.xz/uGr.y),p=(c+vec2(h21(c),h21(c+31.)))*uGr.y,q=p-uCen;float s=cote(q),D=length(p-uEye.xz)/(uGr.x*uGr.y*.5),h=(.30+.65*h21(c+7.))*(.6+.6*vn(p*.5))*(1.-smoothstep(.72,1.,D))*smoothstep(.12,.62,s>1.?herbier(q,s):0.);
  if(h<.05){gl_Position=vec4(2,2,2,1);vW=vN=vec3(0);vH=0.;return;}
  float t=float(gl_VertexID>>1)/5.,x=float(gl_VertexID&1)*2.-1.,a=h21(c+13.)*6.283,l=.006+.006*h21(c+3.)+length(p-uEye.xz)*.0011;vec3 u=vec3(cos(a),0.,sin(a)),f=vec3(-u.z,0.,u.x);
  float ph=uTe*.75-dot(p,-MER)*.55+vn(p*.8)*1.5;vec2 b=(-MER)*(.30*sin(ph)+.12*sin(ph*2.3+t*2.))*(.35+uEau)+f.xz*(.25+.45*h21(c+17.));b*=h*t*t*.75;
  float y=-min(7.,pow(s+6.,1.15)*.085)-.05;vW=vec3(p.x,y,p.y)+u*x*l*(1.-.75*t*t)+vec3(b.x,h*t*(1.-.35*dot(b,b)/(h*h)),b.y);vN=normalize(f+vec3(0,.6,0)+u*x*.35);vH=t;gl_Position=uVP*vec4(vW,1.);}`,
 FS_POSI = LIB+SHADOW+`in vec3 vW,vN;in float vH;out vec4 o;void main(){vec3 N=normalize(vN);if(dot(N,uEye-vW)<0.)N=-N;float n=vn(vW.xz*3.);vec3 a=mix(vec3(.020,.040,.012),mix(vec3(.105,.150,.040),vec3(.150,.135,.060),n),vH);
  o=vec4(fog(a*(ambient(vec3(0,1,0))*(.35+.65*vH)+uSunC*max(uSun.y,0.)*(.10+.22*abs(dot(N,uSun)))*(.3+.7*vH)),vW),1.);}`,
 VS_SUSP = LIB+`uniform vec3 uR,uU;out vec2 vQ;out float vA;void main(){float k=float(gl_InstanceID);vec3 h=vec3(h21(vec2(k,1.7)),h21(vec2(k,5.3)),h21(vec2(k,9.1))),b=vec3(9.,5.,9.);vec3 w=uEye+(fract(h-uEye/b+vec3(uTe*.006*sin(k),uTe*.004,uTe*.005*cos(k)))-.5)*b;
  vQ=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float D=length(w-uEye);vA=smoothstep(.25,.8,D)*(1.-smoothstep(2.6,4.4,D))*step(w.y,uSous.y-.05)*(.35+.65*h21(vec2(k,3.)));float r=.0012+.0022*h21(vec2(k,8.))+D*.0006;vec4 q=uVP*vec4(w+(uR*vQ.x+uU*vQ.y)*r,1.);gl_Position=vA>0.?q:vec4(2,2,2,1);}`,
 FS_SUSP = LIB+`in vec2 vQ;in float vA;out vec4 o;void main(){o=vec4((uZen*.95+uHor*.35+uSunC*max(uSun.y,0.)*.28)*vec3(.55,.80,.80),vA*.42*max(1.-dot(vQ,vQ),0.));}`;
let vueFeu = null; const fondP = {}, progFond = (n, v, f) => { const o = fondP[n] || (fondP[n] = { l: lance(v, f, 0, 0) }); if (o.l && pret(o.l)) { const l = o.l; o.l = null; try { o.p = acheve(l); } catch (e) { console.warn('[ambiance] fond marin :', String(e && e.message).slice(0, 300)); } } batA = batA || !!o.l; return o.p || null; };
const progNage = () => { const o = nageP.o || (nageP.o = { l: lance(VS_NAGE, FS_NAGE, 0, 0) }); if (o.l && pret(o.l)) { const l = o.l; o.l = null; try { o.p = acheve(l); } catch (e) { console.warn('[ambiance] poissons :', String(e && e.message).slice(0, 300)); } } return o.p || null; };
const progPart = (bats, fs) => { const n = Q+3*PL, o = bats[n] || (bats[n] = { l: lance(VS_DEC, fs(), Q, PL) }); if (o.l && pret(o.l)) { const l = o.l; o.l = null; try { o.p = acheve(l); } catch (e) { console.warn('[ambiance] matières des bâtiments refusées :', String(e && e.message).slice(0, 300)); } } batA = batA || !!o.l; return o.p || (bats[Q] && bats[Q].p) || null; };
/* prairie et routes détaillées (bpo-prairie.js), en option : programmes lancés au premier besoin ; en attendant, ou si la carte les refuse, le rendu d'avant */
const PRA = window.BPO_prairie || null, pras = {}; let pre = null, praKO = false; const progR = k => { if (!PRA || praKO) return null; const b = k === 'sol' ? k+DEC+'-' : k, n = b+(Q+3*PL), def = (s, d) => s.replace('#version 300 es', '#version 300 es\n#define '+d), rue = DEC === 2 || DEC === 3,
    o = pras[n] || (pras[n] = { l: lance(...{ sol: () => [VS_DEC, variante('PRAIRIE '+DEC+(rue ? '\n#define RUE' : '')).replace('/*PRAIRIE*/', () => PRA.SOL+(rue ? PRA.USURE : ''))], brin: () => [LIB+PRA.VS, LIB+SHADOW+PRA.FS], touffe: () => [LIB+PRA.VST, LIB+SHADOW+PRA.FS], route: () => [def(VS_OBJ, 'ROUTE'), def(FS_OBJ, 'ROUTE').replace('/*ROUTE*/', () => PRA.ROUTE)] }[k](), Q, PL) });
  if (o.l && pret(o.l)) { const l = o.l; o.l = null; try { o.p = acheve(l); } catch (e) { praKO = true; console.warn('[ambiance] prairie ou route détaillée refusée :', String(e && e.message).slice(0, 600)); } } batA = batA || !!o.l; return o.p || (pras[b+Q] && pras[b+Q].p) || null; };
/* carreaux où rien ne pousse (rues, plage, versants…) : inutile de les tirer ; mêmes limites que zoneH */
const horsHerbe = (x, z, m) => { const X = x-CEN[0], Z = z-CEN[1], l = Math.hypot(X, Z), d = m*1.42; return DEC === 2 ? Math.max(Math.abs(X), Math.abs(Z))-(FLAT-14) > 5.7+m : DEC === 4 ? cote(X, Z) > -2+d : DEC === 5 ? l > FLAT+44+d : DEC === 6 ? l > FLAT+8+d : DEC === 7 && l > FLAT-7.6+d; };
/* décor sculpté : sol, herbe, arbres lointains et eau ont leurs propres programmes, lancés au premier besoin */
const persos = {}; let DV = null; const perso = s => s.replace('#version 300 es', '#version 300 es\n#define PERSO').replace('/*PERSO*/', window.BPO_decorVue.LIBP).replace('/*FORETP*/', window.BPO_decorVue.FORETP);
const progP = k => { const D = window.BPO_decorVue, n = k+(Q+3*PL), o = persos[n] || (persos[n] = { l: lance(...{ dec: [LIB+D.VS_TER, FS_DEC], blade: [VS_BLADE, FS_BLADE], sap: [VS_SAP, FS_SAP], lac: [LIB+D.VS_LAC, LIB+SHADOW+D.FS_LAC] }[k].map(perso), Q, PL) }); if (o.l && pret(o.l)) { const l = o.l; o.l = null; o.p = acheve(l); } batA = batA || !!o.l; for (const q of [n, k+Q, k+1, k+0]) if (persos[q] && persos[q].p) return persos[q].p; return null; };
/* tant que ses programmes se préparent, l'ancien décor reste à l'écran */
this.persoPret = () => !P || !window.BPO_decorVue ? false : ['dec', 'sap', 'blade', 'lac'].map(progP).every(Boolean);
const veutPluie = () => +!plKO && +(st.pluie > 0 || st.mouille > 0 || PL && (plu > .004 || mou > .004));
this.pose = (q, pl = veutPluie()) => { q = Math.min(q, plafond); if (!jeux[0]) { const l = tout(0); for (const k in l) l[k] = acheve(l[k]); jeux[0] = Object.assign(l, P0); prend(0); hist = 0; }
  const n = q+3*pl; if (jeux[n]) { prep = null; if (q !== Q || pl !== PL) prend(q, pl); return; } if (Q > plafond) prend(jeux[1] && plafond ? 1 : 0);
  try { if (!prep || prep.n0 !== n) prep = { q, n0: n, l: tout(q, pl), n: {} };
    const k = Object.keys(prep.l).find(k => !prep.n[k] && pret(prep.l[k])); if (k) prep.n[k] = acheve(prep.l[k]);
    if (Object.keys(prep.n).length === Object.keys(prep.l).length && (q < 2 || nua && nua.n)) { jeux[n] = Object.assign(prep.n, P0); prep = null; prend(q, pl); } }
  catch (e) { console.warn('[ambiance] niveau '+q+(pl ? ' avec pluie' : '')+' refusé :', String(e && e.message).slice(0, 300)); if (pl) plKO = true; else plafond = q-1; prep = null; } };

const vide = gl.createVertexArray(), attr = (l, n, s, o, d = 0) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, s*4, o*4); gl.vertexAttribDivisor(l, d); };
const maille = (fmt, d) => { const o = { vao: gl.createVertexArray(), b: gl.createBuffer(), n: 0 }, S = fmt.reduce((a, b) => a+b); o.set = d => { gl.bindVertexArray(o.vao); gl.bindBuffer(gl.ARRAY_BUFFER, o.b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); let k = 0; fmt.forEach((s, i) => { attr(i, s, S, k); k += s; }); o.n = d.length/S; }; o.fin = () => { gl.deleteVertexArray(o.vao); gl.deleteBuffer(o.b); }; if (d) o.set(d); return o; };
const inst = (quad, fmt) => { const o = { vao: gl.createVertexArray(), b: gl.createBuffer(), q: gl.createBuffer(), v: quad.length/2, n: 0 }, S = fmt.reduce((a, b) => a+b); o.set = d => { gl.bindVertexArray(o.vao); gl.bindBuffer(gl.ARRAY_BUFFER, o.q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(quad), gl.STATIC_DRAW); attr(0,2,2,0); gl.bindBuffer(gl.ARRAY_BUFFER, o.b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); let k = 0; fmt.forEach((s, i) => { attr(i+1, s, S, k, 1); k += s; }); o.n = d.length/S; }; return o; };
const sol = maille([3,3,3,2]), troncs = maille([3,3,3,2]), bati = maille([3,3,3,2]), feu = inst([-1,-1,1,-1,-1,1,1,1], [4,4,4]), brins = inst([-1,0,1,0,-1,.4,1,.4,-1,.72,1,.72,0,1], [4,4]); brins.set(herbes(low ? 30000 : 180000));
/* herbe en deux nappes tirées du même tampon : le gazon proche, puis une nappe plus large qui prend le relais. Par nappe : brins par niveau de qualité, uBr, uBi */
const NAPPES = low ? [[[30000,30000,30000], [36,10,17.6,1], [-2,-1]], [[20000,26000,30000], [64,20,31.5,1.25], [7,15]]]
  : [[[85000,120000,180000], [36,10,17.6,1], [-2,-1]], [[40000,80000,150000], [100,32,49,1.3], [7,15]]];
const dessineHerbe = p => { gl.bindVertexArray(brins.vao); for (const [n, a, b] of NAPPES) { gl.uniform4fv(p.u.uBr, a); gl.uniform2fv(p.u.uBi, b); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, brins.v, Math.min(brins.n, n[Q])); } };
const tex = (w, h, i, f, t, filt = gl.LINEAR) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, null); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, filt); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); return x; };
const masque = () => { const c = document.createElement('canvas'); c.width = c.height = 1024; return { c, g: c.getContext('2d', { willReadFrequently: true }), t: tex(1, 1, gl.R8, gl.RED, gl.UNSIGNED_BYTE), bb: [0,0,1,1] }; }, trou = masque(), pied = masque(), voie = masque(), acc = PRA ? masque() : null; let voieP = 0; // voirie passée sous la pelouse, et de combien l'ouvrir
const envoieMasque = m => { gl.bindTexture(gl.TEXTURE_2D, m.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, m.c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); };
const leafT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, leafT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, feuillage()); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
const SH = low ? 1536 : 2560, shT = tex(SH, SH, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
const shF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shT, 0); gl.drawBuffers([gl.NONE]);
const brute = gl.createSampler(); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.samplerParameteri(brute, p, gl.NEAREST); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.samplerParameteri(brute, p, gl.CLAMP_TO_EDGE); gl.samplerParameteri(brute, gl.TEXTURE_COMPARE_MODE, gl.NONE);
let shN = null, shNF = null, snCle = ''; const SN = 2048; const carteProche = () => { if (shN) return; gl.activeTexture(gl.TEXTURE0); shN = tex(SN, SN, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); shNF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shNF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shN, 0); gl.drawBuffers([gl.NONE]); };
const cible = (w, h, z) => { const o = { w, h, t: tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT), f: gl.createFramebuffer() }; gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.t, 0); if (z) { o.r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, o.r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, o.r); } return o; };
const libere = o => { if (!o) return; o.dz && gl.deleteTexture(o.dz); o.t && gl.deleteTexture(o.t); gl.deleteFramebuffer(o.f); o.r && gl.deleteRenderbuffer(o.r); o.c && gl.deleteRenderbuffer(o.c); };
let T = null; this.ech = 1;
/* FV : angle vertical de la vue ; KF : largeur de champ rapportée à celle de 23 mm (1 par défaut) ; LENT0 : objectif de l'image en cours, ou null */
let FV = .95, KF = 1, KFp = 1, LENT0 = null;
const poseObjectif = () => { const p = window.BPO_photo, s = !!p && MODE === 'scene'; FV = s && film ? p.angle() : WGL._fv ? WGL._fv() : .95; KF = FV === .95 ? 1 : Math.tan(FV/2)/Math.tan(.475); const a = s ? p.lentille() : 0; LENT0 = a > 0 ? { a, s: p.distance() } : null; };
const taille = () => { const cw = cv.clientWidth || 2, ch = cv.clientHeight || 2, s = Math.min(devicePixelRatio || 1, Math.sqrt((low ? 1.05e6 : 2.1e6)/(cw*ch)))*this.ech, w = film ? film.w : Math.max(16, cw*s|0), h = film ? film.h : Math.max(16, ch*s|0);
  const fl = !!LENT0; if (T && T.w === w && T.h === h && T.q === Q && T.fl === fl) return; if (T) { [T.ms, T.sc, T.rf, T.ra, T.g1, T.g2, T.df, T.d1, T.d2, T.d3, T.d4, ...T.bl].forEach(libere); } hist = 0; gl.activeTexture(gl.TEXTURE0); cv.width = w; cv.height = h; const ms = { f: gl.createFramebuffer(), c: gl.createRenderbuffer(), r: gl.createRenderbuffer() }; gl.bindFramebuffer(gl.FRAMEBUFFER, ms.f);
  const n = Math.min(4, (gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) || [0])[0] || 0);
  for (const [r, f, a] of [[ms.c, gl.RGBA16F, gl.COLOR_ATTACHMENT0], [ms.r, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) { gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, r); }
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('HDR absent');
  T = { w, h, n, ms, sc: cible(w, h), rf: cible(w>>1, h>>1, true), ra: cible(w>>2, h>>2), bl: [], q: Q, fl }; if (Q > 0) { carteProche(); T.g1 = cible(w>>1, h>>1); T.g2 = cible(w>>1, h>>1); } if (fl) { T.df = cible(w, h); for (const k of ['d1', 'd2', 'd3']) T[k] = cible(w>>1, h>>1); const c = Math.ceil(h*.025)+1; T.d4 = cible(Math.ceil((w>>1)/c), Math.ceil((h>>1)/c)); } if (Q > 0 || fl) { T.sc.dz = tex(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, T.sc.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, T.sc.dz, 0); } for (let i = 1; i < 7 && (h>>i) > 4 && (w>>i) > 4; i++) T.bl.push(cible(w>>i, h>>i)); };

/* rendu photo ouvert sur téléphone : on lui laisse la mémoire des images de travail, refaites à la fermeture */
this.mouillage = () => DEC > 8 && !PERSO ? null : [Math.max(st.mouille/100, Math.min(1, st.pluie/45)), st.pluie/100, calme && !st.anime ? 0 : st.vent/100*(.7+st.vent/50)];
this.repos = () => { if (!low || !T) return; hist = 0; [T.ms, T.sc, T.rf, T.ra, T.g1, T.g2, T.df, T.d1, T.d2, T.d3, T.d4, ...T.bl].forEach(libere); T = null; cv.width = cv.height = 1; };

/* textures BPO : TEX_POOL (fabricants, v depuis le bas) ou getTexImage (matières) */
const txs = {}; const texture = k => { let o = txs[k]; const pool = typeof TEX_POOL !== 'undefined' && TEX_POOL[k];
  const regle = () => { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); ANI && gl.texParameterf(gl.TEXTURE_2D, ANI.TEXTURE_MAX_ANISOTROPY_EXT, 4); };
  if (pool) { if (!o) { o = txs[k] = { t: gl.createTexture(), ok: false }; const im = new Image(); im.onload = () => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, o.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); regle(); o.ok = true; }; im.src = pool; } return o.ok ? o.t : null; }
  let im = null; try { im = getTexImage(k); } catch (e) {} if (!im || !im.data) return null; if (!o) o = txs[k] = { t: gl.createTexture() };
  // BPO remplit certaines tuiles sur place (arbres, personnes) : on surveille aussi le contenu
  const now = performance.now(); let som = o.som; if (!(now-o.tv < 800)) { o.tv = now; som = 0; const d = im.data, pas = Math.max(1, d.length/1500|0); for (let i = 0; i < d.length; i += pas) som = (som*31+d[i])|0; }
  if (o.src !== im.data || o.som !== som) { o.som = som; o.src = im.data; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, o.t); const d = im.data; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, im.w, im.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d instanceof Uint8Array ? d : new Uint8Array(d.buffer || d, d.byteOffset || 0, im.w*im.h*4)); regle(); } return o.t; };

/* matières PBR (data/textures/pbr) : couleur, relief et poli mesurés. Tant que les trois images ne sont pas là, la photo simple sert. */
const metal = k => window.BPO_metaux ? BPO_metaux.a(k) : null; /* métaux calculés (bpo-metaux.js) : mêmes trois images, sans téléchargement */
const pbrs = {}, cartes = k => { const mx = metal(k); if (!Q || !mx && !/^pbr_/.test(k || '')) return null; let o = pbrs[k]; if (!o) { o = pbrs[k] = { n: 0 }; const d = (typeof TEX_PHOTO !== 'undefined' && TEX_PHOTO.dir) || 'data/textures/';
    for (const [c, f] of [['c', d+k+'.jpg'], ['nr', d+'pbr/'+k+'_n.jpg'], ['rm', d+'pbr/'+k+'_r.jpg']]) { const im = mx ? BPO_metaux.toile(BPO_metaux.tuile(k)[{ c: 'c', nr: 'n', rm: 'r' }[c]]) : new Image(), pose = () => { if (gl.isContextLost()) return; const t = o[c] = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); ANI && gl.texParameterf(gl.TEXTURE_2D, ANI.TEXTURE_MAX_ANISOTROPY_EXT, 8); o['i'+c] = im; o.n++; }; if (mx) pose(); else { im.onload = pose; im.src = f; } } }
  return o.n === 3 ? o : null; };

/* écorces et roches (data/textures/nature) : cinq matières en deux images, dans un seul tableau de textures. Tant qu'elles ne sont pas toutes là, l'ancien dessin sert. */
const NATURE = ['bloc', 'faille', 'sillons', 'ecailles', 'lisse'], nat = { n: 0, t: null, ok: false, ko: false, im: null, p: null };
const natureIm = NATURE.flatMap(k => [k, k+'_n']).map(k => { let p = null; return () => p || (p = new Promise((bon, mal) => { const im = new Image(); im.onload = () => bon(im); im.onerror = () => mal(Error('image absente : '+k)); im.src = ((typeof TEX_PHOTO !== 'undefined' && TEX_PHOTO.dir) || 'data/textures/')+'nature/'+k+'.jpg'; })); });
/* n premières images : 4 pour la pierre seule (qualité Rapide), 10 avec les écorces */
const natureLit = n => Promise.all(natureIm.slice(0, n).map(f => f())).then(l => { if (!nat.im || nat.im.length < n) nat.im = l; return l; }).catch(e => { nat.ko = true; console.warn('[ambiance] écorces et roches :', String(e && e.message)); return null; });
const natureCharge = () => nat.p || (nat.p = natureLit(natureIm.length));
const nature = () => { const but = Q ? natureIm.length : 4; if (nat.ok = nat.n >= but) return true; if (nat.ko || DEC === 8) return false; if (Q) natureCharge(); else nat.p4 = nat.p4 || natureLit(4); if (!nat.im || nat.im.length < but || gl.isContextLost()) return false; const T = low ? 512 : 1024;
  gl.activeTexture(gl.TEXTURE24); if (!nat.t) { nat.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, nat.t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(T)+1, gl.RGBA8, T, T, natureIm.length); } else gl.bindTexture(gl.TEXTURE_2D_ARRAY, nat.t);
  /* une image par vue : l'arrivée des matières ne fait pas sauter l'affichage */
  let im = nat.im[nat.n]; if (im.naturalWidth !== T) { const c = document.createElement('canvas'); c.width = c.height = T; c.getContext('2d').drawImage(im, 0, 0, T, T); im = c; }
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, nat.n, T, T, 1, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  if (++nat.n === but) { gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); ANI && gl.texParameterf(gl.TEXTURE_2D_ARRAY, ANI.TEXTURE_MAX_ANISOTROPY_EXT, 4); nat.ok = true; } gl.activeTexture(gl.TEXTURE0); return nat.ok; };

/* ---- nuages en volume : bruit 3D calculé une fois, carte du ciel de 1 536 points refaite par tuiles ---- */
const NC = 1536, NT = 6; let nua = null, bru = null; const NUA = () => { if (nua) return true; const n = 64; bru = bru || { d: new Uint8Array(n*n*n*4), k: 0 }; const d = bru.d, al = new Uint32Array(4096); let g = 91; for (let i = 0; i < 4096; i++) { g = (g*1664525+1013904223)>>>0; al[i] = g; }
  const ha = (x, y, z, f, s) => al[(((x%f+f)%f)*73+((y%f+f)%f)*179+((z%f+f)%f)*283+s*37)&4095]/4294967296, dou = t => t*t*(3-2*t);
  const val = (x, y, z, f, s) => { x *= f; y *= f; z *= f; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = dou(x-i), v = dou(y-j), w = dou(z-k), m = (a, b, t) => a+(b-a)*t; return m(m(m(ha(i,j,k,f,s), ha(i+1,j,k,f,s), u), m(ha(i,j+1,k,f,s), ha(i+1,j+1,k,f,s), u), v), m(m(ha(i,j,k+1,f,s), ha(i+1,j,k+1,f,s), u), m(ha(i,j+1,k+1,f,s), ha(i+1,j+1,k+1,f,s), u), v), w); };
  const cel = (x, y, z, f, s) => { x *= f; y *= f; z *= f; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let b = 9; for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) for (let e = -1; e < 2; e++) { const X = i+a, Y = j+c, Z = k+e, p = X+ha(X,Y,Z,f,s)-x, q = Y+ha(X,Y,Z,f,s+1)-y, r = Z+ha(X,Y,Z,f,s+2)-z, l = p*p+q*q+r*r; if (l < b) b = l; } return Math.max(0, 1-Math.sqrt(b)); };
  for (const f = Math.min(n, bru.k+2); bru.k < f; bru.k++) { const k = bru.k; let o = k*n*n*4; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++, o += 4) { const x = i/n, y = j/n, z = k/n; d[o] = 255*Math.min(1, Math.max(0, (val(x,y,z,4,1)*.53+val(x,y,z,8,2)*.27+val(x,y,z,16,3)*.13+val(x,y,z,32,4)*.07-.5)*1.7+.5)); d[o+1] = 255*(cel(x,y,z,4,5)*.65+cel(x,y,z,9,8)*.35); d[o+2] = 255*cel(x,y,z,14,11); d[o+3] = 255; } }
  if (bru.k < n) return false;
  gl.activeTexture(gl.TEXTURE13); const b = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, b); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, n, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, p, gl.LINEAR); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, p, gl.REPEAT);
  gl.activeTexture(gl.TEXTURE0); bru = null; nua = { b, c: [cible(NC, NC), cible(NC, NC), cible(NC, NC)], i: 0, n: 0, tv: 0, sun: null, cap: null }; return true; };
/* une ou plusieurs tuiles par image ; quand la carte est complète elle prend la suite, en fondu */
const ciels = (S, C, pr) => { const N = nua, neuf = !N.n || !N.sun || Math.abs(S.d[1]-N.sun[1])+Math.abs(S.d[0]-N.sun[0])+Math.abs(S.d[2]-N.sun[2]) > .03, tot = NT*NT; let q = !N.n ? 2 : neuf ? 6 : 1;
  if (!N.cap) { N.cap = { d: S.d.slice(), C, o: nd }; }
  gl.useProgram(pr.p); const u = pr.u; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_3D, N.b); gl.uniform1i(u.uB, 13); gl.bindVertexArray(vide); gl.viewport(0, 0, NC, NC); gl.enable(gl.SCISSOR_TEST);
  while (q-- > 0) { const c = N.cap; gl.uniform3fv(u.uS, c.d); gl.uniform3fv(u.uSC, c.C.sun); gl.uniform3fv(u.uZe, c.C.zen); gl.uniform3fv(u.uHo, c.C.hor); gl.uniform3fv(u.uGl, c.C.glow); gl.uniform2fv(u.uDn, c.o); gl.uniform1f(u.uCote, NC); gl.bindFramebuffer(gl.FRAMEBUFFER, N.c[2].f); const t = NC/NT; gl.scissor(N.i%NT*t, (N.i/NT|0)*t, t, t); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (++N.i === tot) { N.i = 0; N.c = [N.c[1], N.c[2], N.c[0]]; N.c[1].o = c.o; if (!N.n) { N.c[0].o = c.o; gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, N.c[1].f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, N.c[0].f); gl.blitFramebuffer(0, 0, NC, NC, 0, 0, NC, NC, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.enable(gl.SCISSOR_TEST); } N.n++; N.sun = c.d; N.cap = { d: S.d.slice(), C, o: nd }; } }
  gl.disable(gl.SCISSOR_TEST); gl.enable(gl.DEPTH_TEST); return N; };
/* chemin fait par le vent depuis la prise d'une carte, en hauteurs de couche */
const recale = (d, [wx, wz]) => { if (Math.abs(wx)+Math.abs(wz) < 1e-4) return d; const r = new Float32Array(d.length), m = NC-1.001; for (let j = 0, k = 0; j < NC; j++) for (let i = 0; i < NC; i++, k += 4) { const a = (i+.5)/NC*2-1, b = (j+.5)/NC*2-1, q = a*a+b*b; if (q > 1.02) continue;
    const n = 1/(1+q), y = Math.max(1-q, 0)*n, X = 2*a*n-wx*(y+.035), Z = 2*b*n-wz*(y+.035), L = Math.hypot(X, y, Z), s = 1/(L+y), u = Math.min(m, Math.max(0, (X*s*.5+.5)*NC-.5)), v = Math.min(m, Math.max(0, (Z*s*.5+.5)*NC-.5)), U = u|0, V = v|0, f = u-U, g = v-V, o = (V*NC+U)*4, p = o+NC*4;
    for (let c = 0; c < 4; c++) r[k+c] = (d[o+c]*(1-f)+d[o+4+c]*f)*(1-g)+(d[p+c]*(1-f)+d[p+4+c]*f)*g; } return r; };
const derive = c => [(nd[0]-c.o[0])/1400, (nd[1]-c.o[1])/1400];
/* pour le rendu photo : la carte montrée, en demi-flottants */
const carteNuages = () => { if (Q < 2 || !nua || !nua.n) return null; let d = new Float32Array(NC*NC*4); const ca = nua.c[nua.i > NT*NT/2 ? 1 : 0]; gl.bindFramebuffer(gl.FRAMEBUFFER, ca.f); gl.readPixels(0, 0, NC, NC, gl.RGBA, gl.FLOAT, d); const e = gl.getError(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (e) return null; d = recale(d, derive(ca));
  const f = new Float32Array(1), u = new Uint32Array(f.buffer), h = new Uint16Array(d.length); for (let i = 0; i < d.length; i++) { f[0] = Math.min(Math.max(d[i], 0), 60000); const b = u[0], x = (b >>> 23)-112; h[i] = x <= 0 ? 0 : x << 10 | b >>> 13 & 1023; } return { n: NC, d: h }; };

/* matières lues sur la photo (niveaux Belle et Maximale) : relief en mètres, poli, métal. Le signe du relief vient de la photo : des joints
   clairs et minoritaires sont en creux, des joints foncés aussi. */
const MATIERES = [[/^hm_an-(?!carpe|truite|dauphin|goeland|balbuzard|colombe|flamant|colvert|rougegorge).*-robe_/, .0016, .97, 0, 1], /* poil : meches lues dans la tuile, mat */ [/^hm_hm-.*-cheveux_/, .0011, .97, 0, 1], [/^hm_hm-(adulte-0[12]|enfant-0[13]|homme-0[69]|conduite-01)-tenue_/, .0035, .97, 0, 1], /* personnages : meches et plis lus dans la tuile, mats */ [/^verre|miroir/, 0, .06, 0], [/^(inox|chrome|alu|laiton|cuivre|bronze|etain|titane|acier_brosse)/, .0004, .24, .85], [/^(acier|zinc|fer|metal)/, .0012, .45, .55], [/marbre|quartz|granit|beton_cire|resine|tadelakt|gres_|faience|zellige|carrelage|emaill|ceramique|damier/, .0016, .16, 0],
  [/^parquet|vinyle|lino|pvc/, .0015, .30, 0], [/^(brique|parpaing)/, .010, .85, 0], [/pierre_seche|galet|silex|ardoise|basalte/, .014, .75, 0], [/pierre|travertin|dallage|tom+ette|terre_cuite|mosaique|carreau|ciment|gres/, .005, .55, 0],
  [/bardage|bois|chene|cedre|meleze|sapin|pin|teck|noyer|hetre|frene|chataignier/, .0045, .6, 0], [/crepi|enduit|beton|mortier|chaux/, .004, .85, 0], [/tissu|laine|jute|lin|tweed|velours|feutre|coton|toile|moquette/, .0025, .95, 0]];
const neutre = [0, 0, 0, 0], mats = {}, matiere = k => { const o = txs[k]; if (!k || !o || !o.t || metal(k)) return neutre; const c = mats[k]; if (c && c.som === o.som) return c.v; let v = neutre; const pool = typeof TEX_POOL !== 'undefined' && TEX_POOL[k];
  if (!pool) { const m = MATIERES.find(x => x[0].test(k)); if (m) { let sens = m[4] || 1; const d = m[4] ? null : o.src; if (d && d.length) { let n = 0, a = 0, b = 0, c3 = 0; const pas = Math.max(4, (d.length/4/6000|0)*4), L = []; for (let i = 0; i < d.length; i += pas) { const l = (d[i]*.3+d[i+1]*.59+d[i+2]*.11)/255; L.push(l); a += l; n++; } a /= n; for (const l of L) { b += (l-a)**2; c3 += (l-a)**3; } b = Math.sqrt(b/n); c3 = c3/n/Math.max(1e-6, b**3);
      if (c3 > .25) sens = -1; sens *= Math.min(2.2, .12/Math.max(.02, b)); } v = [m[1]*sens, m[2], m[3], 1]; } }
  mats[k] = { som: o.som, v }; return v; };

/* ---- végétation BPO en volume (bpo-vegetation.js) : un modèle par essence, toutes les plantes en instances ---- */
const BV = window.BPO_vegetation; let sansOyat = false, nSol = 0, atT = null, plantes3 = [], protos = new Map(), sigP = '', oeilP = [1e9,0,0], plDec = [], partD = 1, idx = null, nIdx = 0;
if (BV) { atT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, atT); const envoie = F => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atT); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); F.niv.forEach((d, l) => gl.texImage2D(gl.TEXTURE_2D, l, gl.RGBA8, F.w>>l, F.w>>l, 0, gl.RGBA, gl.UNSIGNED_BYTE, d)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, F.niv.length-1); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); };
  envoie(BV.feuillage(256)); if (!low) BV.feuillageFin(F => { if (!gl.isContextLost()) envoie(F); }); }
/* ---- montagne : texture du relief, versants, image de l'épicéa, forêt ---- */
const mont = { vao: null, b: null, e: null, n: 0 }, sap = { vao: null, b: null, n: 0, fixe: new Float32Array(0) }; let relT = null, sapT = null;
const FORET = ['hetre','chenef','bouleauf','epicea'], tamponSapins = () => { if (sap.vao) return; sap.vao = gl.createVertexArray(); sap.b = gl.createBuffer(); const q = gl.createBuffer(); gl.bindVertexArray(sap.vao); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW); attr(0,2,2,0); gl.bindBuffer(gl.ARRAY_BUFFER, sap.b); attr(4,4,6,0,1); attr(5,2,6,4,1); gl.bindVertexArray(null); };
let epiT = null, forT = null;
/* FORÊT : au-delà de la futaie en volume, un arbre-image tous les 6 à 12 m jusqu'à 620 m */
function monteForet() { mont.n = 0; if (!BV) return; gl.activeTexture(gl.TEXTURE0); sapT = forT = forT || imageArbres(FORET.map((e, i) => [e, i+1])); seed = 91; const f = [], max = low ? 3500 : 9000;
  for (let i = 0; i < max*3 && f.length < max*6; i++) { const r = R+84+Math.pow(rnd(), 1.45)*540, a = rnd()*TAU, X = CEN[0]+Math.cos(a)*r, Z = CEN[1]+Math.sin(a)*r, g = vn(X*.05+3, Z*.05+9), e = rnd(), v = g > .70 ? (e < .75 ? 3 : 0) : e < .62 ? 0 : e < .84 ? 1 : e < .95 ? 2 : 3; f.push(X, relief(X, Z)-.3, Z, (v === 2 ? rr(13, 18) : v === 3 ? rr(15, 26) : rr(17, 23)), v, rnd()*.98+(rnd() < .5 ? 1 : 0)); }
  const O = Array.from({ length: f.length/6 }, (_, i) => i*6).sort((p, q) => Math.hypot(f[p]-CEN[0], f[p+2]-CEN[1])-Math.hypot(f[q]-CEN[0], f[q+2]-CEN[1])); sap.fixe = new Float32Array(O.flatMap(i => f.slice(i, i+6))); tamponSapins(); }
/* BORD DE MER : sol à anneaux resserrés, et la pinède des collines en arbres-images */
const COTE = ['parasol','alep','alep','lentisque'], LENT = .48; let corT = null;
function monteVersants() { if (!mont.vao) { mont.vao = gl.createVertexArray(); mont.b = gl.createBuffer(); mont.e = gl.createBuffer(); } const [o, e] = versants(); gl.bindVertexArray(mont.vao); gl.bindBuffer(gl.ARRAY_BUFFER, mont.b); gl.bufferData(gl.ARRAY_BUFFER, o, gl.STATIC_DRAW); attr(0,3,11,0); attr(1,3,11,3); attr(2,3,11,6); attr(3,2,11,9); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mont.e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, e, gl.STATIC_DRAW); mont.n = e.length; gl.bindVertexArray(null); }
function monteCote() { monteVersants(); if (!BV) return; gl.activeTexture(gl.TEXTURE0); sapT = corT = corT || imageArbres(COTE.map((e, i) => [e, i+1, i === 3 ? LENT : 1]), .53); seed = 43; const f = [], max = low ? 2600 : 8000;
  for (let i = 0; i < max*9 && f.length < max; i++) { const lo = 58+Math.pow(rnd(), 1.5)*760, r = FLAT+lo, a = rnd()*TAU, x = Math.cos(a)*r, z = Math.sin(a)*r, c = cote(x, z), b = rnd(); if (c > -9) continue; const p = ss(.40, .52, fbmJ(x*.0095+4, z*.0095+4)), au = Math.abs(x*.6-z*.8)-FLAT; if (b > .10+.90*p || (c > -20 && au > 90 && b > .45)) continue;
    const X = CEN[0]+x, Z = CEN[1]+z, y = relief(X, Z), pt = Math.hypot(relief(X-2, Z)-relief(X+2, Z), relief(X, Z-2)-relief(X, Z+2))/4; if (pt > .95) continue; const e = rnd(), v = (p < .35 || pt > .5) && e < .75 || lo < 170 && e < .22 ? 3 : e < .52 ? 0 : e < .76 ? 1 : 2; f.push([X, y-.2, Z, v === 3 ? rr(1.2, 2.8)/LENT : rr(6.5, 11.5), v, rnd()*.98+(rnd() < .5 ? 1 : 0), r]); }
  f.sort((p, q) => p[6]-q[6]); sap.fixe = new Float32Array(f.flatMap(p => p.slice(0, 6))); tamponSapins(); }
function monteMontagne() { if (DEC === 4) return monteCote(); if (DEC === 6) return monteForet(); if (!MR || DEC !== 5) { mont.n = 0; sap.n = 0; sap.fixe = new Float32Array(0); return; } gl.activeTexture(gl.TEXTURE0);
  if (!relT) { relT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, relT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, NM, NM, 0, gl.RGBA, gl.FLOAT, MT); gl.generateMipmap(gl.TEXTURE_2D); for (const [p, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, x); }
  if (!mont.vao) { mont.vao = gl.createVertexArray(); mont.b = gl.createBuffer(); mont.e = gl.createBuffer(); } const [o, e] = versants(); gl.bindVertexArray(mont.vao); gl.bindBuffer(gl.ARRAY_BUFFER, mont.b); gl.bufferData(gl.ARRAY_BUFFER, o, gl.STATIC_DRAW); attr(0,3,11,0); attr(1,3,11,3); attr(2,3,11,6); attr(3,2,11,9); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mont.e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, e, gl.STATIC_DRAW); mont.n = e.length; gl.bindVertexArray(null);
  if (!BV) return; sapT = epiT = epiT || imageArbres([0,1,2,3].map(v => ['epicea', v]));
  /* la forêt : arbres plus petits à mesure qu'on s'éloigne, les versants paraissent à leur vraie échelle */
  seed = 57; const f = [], max = low ? 3500 : 15000; for (let i = 0; i < max*7 && f.length < max*6; i++) { const r = FLAT+78+Math.pow(rnd(), 1.12)*820, a = rnd()*TAU, x = Math.cos(a)*r, z = Math.sin(a)*r, X = CEN[0]+x, Z = CEN[1]+z, y = altM(X, Z); if (y > 210) continue; const d = foretM(x, z, y, penteM(X, Z)); if (rnd() > d) continue; f.push(X, relief(X, Z)-.25, Z, rr(7.5, 13.5)*(1-.60*ss(90, 620, r-FLAT))*(1-.35*ss(70, 150, y)), rnd()*4|0, rnd()*.98+(rnd() < .5 ? 1 : 0)); }
  sap.fixe = new Float32Array(f);
  tamponSapins(); }
/* arbres du décor trop loin pour mériter leurs rameaux : à la suite de la forêt */
/* décor sculpté : arbres choisis par la carte ; ceux qu'un objet de la scène recouvre s'effacent */
let boisP = null; function montePerso() { mont.n = 0; const D = window.BPO_decorVue; boisP = D.boise(PERSO, { low, fbmJ, vn, pad: FLAT }); if (!BV) { sap.n = 0; return; } gl.activeTexture(gl.TEXTURE0); sapT = forT = forT || imageArbres(FORET.map((e, i) => [e, i+1])); tamponSapins(); degagePerso(); }
function degagePerso() { if (!boisP) return; const L = S.filter(e => { const q = e.o.bb; return q[0] <= q[3] && e.m && !e.veg.length && !(e.o.rsol && e.o.rsol.length) && q[3]-q[0] < 90 && q[5]-q[2] < 90; }), sous = (x, z) => L.some(e => { const q = e.o.bb, M = e.m, u = x-M[12], w = z-M[14], a = M[0]*u+M[2]*w, b = M[8]*u+M[10]*w; return a > q[0]-1.5 && a < q[3]+1.5 && b > q[2]-1.5 && b < q[5]+1.5; });
  plDec = boisP.pres.filter(p => !sous(p[2]+CEN[0], p[3]+CEN[1])).map(p => [FORET[p[0]], p[1], p[2]+CEN[0], p[3]+CEN[1], p[4]]); const o = [], d = boisP.loin; for (let i = 0; i < d.length; i += 6) if (!sous(d[i]+CEN[0], d[i+2]+CEN[1])) o.push(d[i]+CEN[0], d[i+1], d[i+2]+CEN[1], d[i+3], d[i+4], d[i+5]); sap.fixe = new Float32Array(o); sigP = null; }
const rangeSapins = l => { if (!sap.vao || (DEC !== 4 && DEC !== 5 && DEC !== 6)) return; const F = sap.fixe, P = sapP.map(e => e[0]).sort((a, b) => a-b), d = new Float32Array(F.length+l.length-P.length*6); d.set(l); let o = l.length, q = 0; for (const i of P) { d.set(F.subarray(q, i), o); o += i-q; q = i+6; } d.set(F.subarray(q), o); gl.bindBuffer(gl.ARRAY_BUFFER, sap.b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); sap.n = d.length/6; sap.pres = l.length/6; };
const dessineSapins = n => { if (!n) return; gl.bindVertexArray(sap.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); };
/* quatre arbres peints carte par carte, du plus loin au plus près : rouge = découpe, vert = lumière propre. Feuillus : vert de .2 à 1, tronc à .08 */
function imageArbres(L, kx = 1) { const NI = 8, memo = {}, tuile = ty => memo[ty] || (memo[ty] = (() => { const im = BV.caseSeule(ty, 256), cs = []; for (let l = 0; l < NI; l++) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), d = g.createImageData(256, 256); for (let i = 0; i < im.length; i += 4) { const v = im[i] > 8 ? im[i+1]*(l+1)/NI : 0; d.data[i+1] = ty === 7 ? v : 51+v*.8; d.data[i+3] = im[i]; } g.putImageData(d, 0, 0); cs.push(c); } return cs; })());
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d', { willReadFrequently: true });
  L.forEach(([ess, gr, ech = 1], v) => { const m = BV.modele(ess, gr, 'ete', 1, 0), co = ess === 'epicea', H5 = 500*ech; g.save(); g.setTransform(1,0,0,1,0,0); g.beginPath(); g.rect(v*256+2, 0, 252, 512); g.clip(); const X = x => v*256+128+x*H5*kx, Y = y => 508-y*H5;
    if (co) { g.fillStyle = 'rgb(0,34,0)'; g.beginPath(); g.moveTo(v*256+122, 512); g.lineTo(v*256+128, 40); g.lineTo(v*256+134, 512); g.fill(); }
    else { g.lineWidth = 1; const T = m.tronc, tri = []; for (let i = 0; i < T.length; i += 33) tri.push(i); tri.sort((a, b) => T[a+2]+T[a+13]+T[a+24]-T[b+2]-T[b+13]-T[b+24]); for (const i of tri) { /* éclairé d'un côté : sous .11, le bois */ g.fillStyle = g.strokeStyle = 'rgb(0,'+Math.round(15+13*(T[i+3]+T[i+14]+T[i+25])/3)+',0)'; g.beginPath(); g.moveTo(X(T[i]), Y(T[i+1])); g.lineTo(X(T[i+11]), Y(T[i+12])); g.lineTo(X(T[i+22]), Y(T[i+23])); g.closePath(); g.fill(); g.stroke(); } }
    for (const k of (co ? m.cartes.slice() : m.cartes.slice(0, m.cartes.length*.62|0)).sort((a, b) => a[2]-b[2])) { const ty = k[11]|0; let ex = k[4], ey = k[5], al, ac, li; if (ty === 7 || ty > 13) { const l = Math.hypot(ex, ey); if (l > .02) { ex /= l; ey /= l; } else { ex = .3; ey = -.95; } al = k[3]*H5*Math.max(l, .42)/128; ac = k[3]*H5*.62/128*(ex < 0 ? -1 : 1); li = Math.min(1, (k[11]-7)*1.02+.06)*(.62+.38*ss(-.12, .12, k[2])); }
      else { ex = Math.cos(k[7]); ey = Math.sin(k[7]); al = ac = k[3]*H5/128; li = Math.min(1, (k[11]-ty)*1.1)*(.55+.45*ss(-.16, .16, k[2])); }
      g.setTransform(ex*al*kx, -ey*al, ey*ac*kx, ex*ac, X(k[0]), Y(k[1])); g.drawImage(tuile(ty)[Math.min(NI-1, li*NI|0)], -128, -128); } g.restore(); });
  const d = g.getImageData(0, 0, 1024, 512).data, o = new Uint8Array(1024*512*2); for (let i = 0, j = 0; i < d.length; i += 4, j += 2) { o[j] = d[i+3]; o[j+1] = d[i+1]*d[i+3]/255; }
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, 1024, 512, 0, gl.RG, gl.UNSIGNED_BYTE, o); gl.generateMipmap(gl.TEXTURE_2D); for (const [p, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAX_LOD, 5]]) gl.texParameteri(gl.TEXTURE_2D, p, x); return t; }
const estVeg = i => !!(BV && i && i.mode === 'vegetation' && i.params);
const sansVeg = i => !i.group || !i.children ? i : Object.assign({}, i, { children: i.children.filter(c => c && !estVeg(c)).map(sansVeg).filter(c => !(c.group && c.children && !c.children.length)) });
const LOD = [1, .45, .18], LODV = [1, .55, .27], lod = p => !low && p.m.cle.startsWith('vigne') ? LODV : LOD, BUDGET = low ? 90000 : 330000; let part = 1; // nombre maximal de cartes de feuillage par image
function proto(q, dec) { const m = BV.modele(q.essence || 'chene', q.graine|0, q.saison, Math.max(.15, (q.h || 700)/100), (q.lon || 300)/100, q); const cl = (dec ? 'D' : '')+m.cle; let p = protos.get(cl); if (p) return p;
  const n = m.cartes.length, d = new Float32Array(n*56); m.cartes.forEach((c, i) => { for (let k = 0; k < 4; k++) { const o = i*56+k*14; d[o] = k&1 ? 1 : -1; d[o+1] = k&2 ? 1 : -1; d.set(c, o+2); } });
  if (n > nIdx) { nIdx = Math.max(n, 12000); const e = new Uint32Array(nIdx*6); for (let i = 0; i < nIdx; i++) e.set([i*4, i*4+1, i*4+2, i*4+2, i*4+1, i*4+3], i*6); idx = idx || gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, e, gl.STATIC_DRAW); }
  p = { m, n, nt: m.tronc.length/11, nl: m.loin ? m.loin.length/11 : 0, ib: gl.createBuffer(), f: gl.createVertexArray(), t: gl.createVertexArray(), l: [], lots: [0,0,0] }; const b = gl.createBuffer(); gl.bindVertexArray(p.f); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); attr(0,2,14,0); attr(1,4,14,2); attr(2,4,14,6); attr(3,4,14,10); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx);
  const t = gl.createBuffer(); gl.bindVertexArray(p.t); gl.bindBuffer(gl.ARRAY_BUFFER, t); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.loin ? m.tronc.concat(m.loin) : m.tronc), gl.STATIC_DRAW); p.tb = [b, t]; attr(0,3,11,0); attr(1,3,11,3); attr(2,3,11,6); attr(3,2,11,9); gl.bindVertexArray(null); p.dec = !!dec; protos.set(cl, p); return p; }
/* Une plante du décor ne s'efface que si elle se trouve vraiment entre l'œil et le projet, et elle s'efface en entier. */
/* arbres-images dont l'œil s'approche : l'arbre complet prend leur place, même essence et même graine, tourné comme son image pour que la silhouette ne saute pas */
const sapA = new Map(); let sapV = null, sapP = [], fwP = [0,0,0];
function sapinsPres(eye, fw, L, dr) { const F = sap.fixe, o = []; if (sapV !== F) { sapV = F; sapA.clear(); } if (!sapT || !BV || !F.length || !(PERSO || DEC === 4 || DEC === 5 || DEC === 6)) { sapP = o; return; }
  const mer = DEC === 4 && !PERSO, mon = DEC === 5 && !PERSO, loin = L > R*.8 ? L-R*.55 : -1e6, co = (R+1.5)/Math.max(1, L), cache = (x, y, z) => { const a = x*fw[0]+y*fw[1]+z*fw[2]; return a > 0 && a < loin && Math.hypot(x-fw[0]*a, y-fw[1]*a, z-fw[2]*a) < co*a+1; };
  for (let i = 0; i < F.length; i += 6) { const x = F[i]-eye[0], z = F[i+2]-eye[2], v = F[i+4], h = F[i+3]*(mer && v === 3 ? LENT : 1), m = (mer ? 4.5 : mon ? 5.5 : v === 3 ? 1.5 : 2.3)*Math.max(h, mer && v === 3 ? 7 : 4)/KF; if (x*x+z*z > m*m) continue; const y = F[i+1]-eye[1], d = Math.hypot(x, y+h*.5, z); if (d > m || cache(x, y, z) || cache(x, y+h*.5, z) || cache(x, y+h, z)) continue; o.push([i, d/Math.max(h, 1.5), v, h]); }
  o.sort((a, b) => a[1]-b[1]); o.length = Math.min(o.length, low ? 26 : 120); const g = new Set(o.map(e => e[0])); for (const i of sapA.keys()) if (!g.has(i)) sapA.delete(i);
  const n = Math.hypot(dr[0], dr[2]) || 1; for (const [i] of o) if (!sapA.has(i)) { const s = F[i+5] > 1 ? -1 : 1; sapA.set(i, [dr[0]/n*s, -dr[2]/n*s]); }
  sapP = o; for (const [i, , v, h] of o) { const a = sapA.get(i), e = mon ? 'epicea' : (mer ? COTE : FORET)[v], p = proto({ essence: e, graine: mon ? v : v+1, h: h*100, lon: 560 }, 1); (p.pr = p.pr || []).push([F[i], F[i+1], F[i+2], -h, a[0], a[1], h, [e, h, F[i], F[i+2], 0, 1, 1]]); } }
let tFondu = 0; function cache3(eye, fw, L) { const t = film ? film.ms : performance.now(), pas = Math.max(0, Math.min(.1, (t-tFondu)/1000))*3.4; tFondu = t; let ch = false; const portee = L-R*.55;
  for (const it of plDec) { const h = it[1]; if (h < 2.2) continue; let but = 1; if (portee > 0 && L > R*.8) { const vx = it[2]-eye[0], vy = h*.6-eye[1], vz = it[3]-eye[2], al = vx*fw[0]+vy*fw[1]+vz*fw[2]; if (al > -h && al < portee) { const pe = Math.hypot(vx-fw[0]*al, vy-fw[1]*al, vz-fw[2]*al); if (pe < (R+1.5)*Math.max(0, al)/L+h*.42) but = 0; } }
    const f = it[5] == null ? but : it[5]; if (f !== but) { it[5] = but > f ? Math.min(1, f+pas) : Math.max(0, f-pas); ch = true; } else if (it[5] == null) { it[5] = but; ch = true; } } return ch; }
function rangePlantes(sig, eye, fw, L, dr) { const ch = plDec.length ? cache3(eye, fw, L) : false; // positions, puis tri par distance : au loin, moins de cartes mais plus grandes
  const bouge = Math.hypot(eye[0]-oeilP[0], eye[1]-oeilP[1], eye[2]-oeilP[2]); if (sig === sigP && KF === KFp && bouge < 2 && !ch && !(L > R*.8 && sap.n && Math.hypot(fw[0]-fwP[0], fw[1]-fwP[1], fw[2]-fwP[2]) > .05)) return; fwP = fw;
  if (sig !== sigP) { for (const p of protos.values()) p.l = []; for (const e of S) for (const v of e.veg) { let M = e.m; for (const c of v.ch) M = mul(M, scnModel(c)); const k = Math.hypot(M[0], M[2]) || 1, h = Math.max(.15, (v.q.h || 700)/100), p = proto(v.q); p.l.push([M[12], M[13], M[14], p.m.haie ? h/(+p.m.cle.split('|')[3]) : h, M[0]/k, -M[2]/k, h]); }
    for (const it of plDec) { const [e, h, x, z, a] = it, p = proto(Object.assign({ essence: e, h: h*100, graine: Math.abs(x*7+z*13)|0, lon: 560 }, it.q), 1); p.l.push([x, relief(x, z)-.05, z, -(p.m.haie ? 1 : h), Math.cos(a), Math.sin(a), h, it]); } }
  if (sig !== sigP && protos.size > 60) for (const [c, p] of protos) if (!p.dec && !p.l.length && p.tb) { p.tb.concat(p.ib).forEach(b => gl.deleteBuffer(b)); gl.deleteVertexArray(p.f); gl.deleteVertexArray(p.t); protos.delete(c); }
  sigP = sig; KFp = KF; oeilP = eye.slice(); for (const p of protos.values()) p.pr = null; sapinsPres(eye, fw, L, dr); const auLoin = []; for (const p of protos.values()) { const li = p.pr ? p.l.concat(p.pr) : p.l, vi = p.m.cle.startsWith('vigne'); if (!li.length) { p.lots = [0,0,0]; continue; } const g = [[],[],[]]; for (const a of li) { const fo = a[7] && a[7][5] != null ? a[7][5] : 1; if (fo <= .01) continue; const d = KF*Math.hypot(a[0]-eye[0], a[1]+a[6]*.5-eye[1], a[2]-eye[2])/Math.max(1.5, a[6]); if (a[7] && a[7][6]) { g[low ? (d < 1.6 ? 1 : 2) : DEC === 6 || PERSO ? (d < 1.15 ? 0 : d < 1.7 ? 1 : 2) : d < 2.2 ? 0 : d < 3.4 ? 1 : 2].push(a); continue; } if (vi && !low) { g[d < 7 ? 0 : d < 20 ? 1 : 2].push(a); continue; } if ((DEC === 6 || PERSO) && sapT && d > (a[7] && a[7][0] === 'epicea' ? 1.5 : 2.3) && a[7] && FORET.includes(a[7][0])) { if (fo > .5) auLoin.push(a[0], a[1]-.25, a[2], a[6], FORET.indexOf(a[7][0]), Math.abs(a[2]*3.7)%1.98); continue; } if (DEC === 4 && sapT && d > 4.5 && a[7] && a[6] > 4 && COTE.includes(a[7][0])) { if (fo > .5) auLoin.push(a[0], a[1]-.1, a[2], a[6], a[7][0] === 'parasol' ? 0 : 1+(Math.abs(a[0]*7|0)&1), Math.abs(a[2]*3.7)%1.98); continue; } if (DEC === 5 && !PERSO && sapT && d > 5.5 && a[7] && a[7][0] === 'epicea') { if (fo > .5) auLoin.push(a[0], a[1], a[2], a[6], Math.abs(a[0]*7|0)%4, Math.abs(a[2]*3.7)%1.98); continue; } g[(DEC === 6 || PERSO) && a[7] && a[6] > 6 ? (d < (low ? .7 : 1.15) ? 0 : d < 1.7 ? 1 : 2) : low ? (d < 2.6 ? 0 : d < 7 ? 1 : 2) : (d < 4.5 ? 0 : d < 12 ? 1 : 2)].push(a); } p.lots = g.map(x => x.length); gl.bindBuffer(gl.ARRAY_BUFFER, p.ib); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.flat().flatMap(a => { const k = a[7] && a[7][5] != null ? Math.max(.02, a[7][5]) : 1; return [a[0], a[1], a[2], a[3], a[4]*k, a[5]*k]; })), gl.DYNAMIC_DRAW); }
  rangeSapins(auLoin); const tot = [0, 0]; for (const p of protos.values()) for (let k = 0; k < 3; k++) tot[+p.dec] += p.lots[k]*p.n*lod(p)[k]; part = Math.min(1, BUDGET*(tot[1] ? .6 : 1)/Math.max(1, tot[0])); const bu = (DEC === 6 || DEC === 7) && !low ? BUDGET*1.5 : BUDGET; partD = Math.min(1, Math.max(bu*.4, bu-tot[0])/Math.max(1, tot[1])); }
function dessinePlantes(pf, pt, cran) { if (!plDec.length && !sapP.length && !S.some(e => e.veg.length)) return; const deb = (o) => { gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 24, o*24); gl.vertexAttribDivisor(4, 1); gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 2, gl.FLOAT, false, 24, o*24+16); gl.vertexAttribDivisor(5, 1); };
  for (const p of protos.values()) { let o = 0; for (let k = 0; k < 3; k++) { const n = p.lots[k]; if (!n) continue; if (pf) { if (!p.n) break; if (sansOyat && p.dec && p.m.cle.startsWith('oyat')) break; const pa = p.dec ? partD : part, q = p.m.entier ? Math.max(.3, pa) : Math.max(p.dec ? .012 : .03, lod(p)[Math.min(2, k+cran)]*pa), c = Math.max(1, Math.round(p.n*q)); gl.bindVertexArray(p.f); gl.bindBuffer(gl.ARRAY_BUFFER, p.ib); deb(o); gl.uniform1f(pf.u.uG, Math.pow(q, -.42)); gl.drawElementsInstanced(gl.TRIANGLES, c*6, gl.UNSIGNED_INT, 0, n); } else { gl.bindVertexArray(p.t); gl.bindBuffer(gl.ARRAY_BUFFER, p.ib); deb(o); const lo = p.nl && (k === 2 || low && k === 1 && (p.dec || p.lots[0]+p.lots[1] > 6)); gl.drawArraysInstanced(gl.TRIANGLES, lo ? p.nt : 0, lo ? p.nl : p.nt, n); } o += n; } } gl.bindVertexArray(null); }
const recolte = (i, ch, out) => { if (estVeg(i)) out.push({ q: i.params, ch }); else if (i.group && i.children) for (const c of i.children) c && recolte(c, [...ch, c], out); return out; };

/* ---- objets de la scène : un jeu de tampons par instance, en repère local ---- */
const cache = new Map();
const cleInst = i => { try { return JSON.stringify(i.mer || i.flot != null ? Object.assign({}, i, { mer: undefined, flot: undefined }) : i, (k, v) => k === 'x' || k === 'y' || k === 'z' || k === 'rotX' || k === 'rotY' || k === 'rotZ' || k === 'name' || k === 'label' || k === 'anim' || k === 'suivi' || k[0] === '_' ? undefined : v); } catch (e) { return String(Math.random()); } };
// les enfants d'un groupe gardent leur position dans la clé
// disponibilité des données chargées en différé (ASSET_SIGS d'app.html), enfants compris : sans elle l'ébauche reste en cache
const dispo = i => { try { return i.group ? (i.children || []).map(c => c ? dispo(c) : '').join('') : assetSig(i); } catch (e) { return ''; } };
const HA = () => window.BPO_hanim; // personnages animés (bpo-humains-anim.js)
const cleTout = i => (HA() ? HA().cle(i) : '') + cleInst(i) + dispo(i) + (i.group && i.children ? JSON.stringify(i.children, (k, v) => k[0] === '_' ? undefined : v) : '') + (i.mode === 'fabprod' && typeof PROD_FIN !== 'undefined' ? JSON.stringify(PROD_FIN[i.prod] || 0) : '');
function charge(it) {
  const veg = recolte(it, [], []), nu = veg.length ? (estVeg(it) ? null : sansVeg(it)) : it, faces = (nu && !(nu.group && nu.children && !nu.children.length) && (it === SEULF ? FC : scnLocalFaces(nu))) || [], lots = new Map(), o = { lots: [], eaux: [], bb: [1e9,1e9,1e9,-1e9,-1e9,-1e9], pied: [], rsol: typeof solDessus === 'function' ? solDessus(faces) : [], nf: faces.length+veg.length, veg };
  for (const v of veg) { let M = null; for (const c of v.ch) M = M ? mul(M, scnModel(c)) : scnModel(c); const p = M ? [M[12],M[13],M[14]] : [0,0,0], h = (v.q.h || 700)/100, w = v.q.essence === 'haie' ? (v.q.lon || 300)/200 : h*.25; for (let k = 0; k < 3; k++) { const e = k === 1 ? 0 : w; o.bb[k] = Math.min(o.bb[k], p[k]-e); o.bb[k+3] = Math.max(o.bb[k+3], p[k]+(k === 1 ? h : e)); } }
  const peinte = {}, clef = c => c[0]+','+c[1]+','+c[2]; // teintes posées sur un pan de plus de 1,5 m² : enduit ou peinture, pas inox
  for (const f of faces) { const V = f.verts, c = f.col; if (!V || V.length < 3 || !c || f.tex || (f.n && Math.abs(f.n[1]) > .5)) continue; let x = 0, y = 0, z = 0; for (let i = 0; i < V.length; i++) { const A = V[i], B = V[(i+1)%V.length]; x += A[1]*B[2]-A[2]*B[1]; y += A[2]*B[0]-A[0]*B[2]; z += A[0]*B[1]-A[1]*B[0]; } if (Math.hypot(x, y, z) > 3) peinte[clef(c)] = 1; }
  const axe = PRA && it.mode === 'route' ? PRA.axes(it.params) : null; // route : chaque sommet reçoit sa place par rapport à l'axe
  for (const f of faces) { const V = f.verts; if (!V || V.length < 3 || f.tex === 'staff_ombre') continue; const c = f.col || [180,180,180], n = f.n || [0,1,0], al = f.al == null ? 1 : f.al, verre = al < .98;
    let bas = 1e9; for (const p of V) { for (let k = 0; k < 3; k++) { if (p[k] < o.bb[k]) o.bb[k] = p[k]; if (p[k] > o.bb[k+3]) o.bb[k+3] = p[k]; } bas = Math.min(bas, p[1]); }
    const eau = verre && n[1] > .9 && bas < .3 && c[2] > c[0] + 8, cut = !!(f.veg || f.opq), k = eau ? 'eau' : verre ? 'verre' : (f.tex || '') + '|' + (cut ? 1 : 0) + (f.veg && !f.opq ? 1 : 0), gR = axe && !verre && !cut ? PRA.genre(f) : 0, pR = gR ? axe.face(V, gR) : null, kR = gR ? k+'|'+gR+'|'+pR.v.join() : k;
    if (f.ifc && f.ifc.pied) (o.fonds = o.fonds || []).push([V, c]); if (bas < .4 && Math.abs(n[1]) > .3 && !cut && o.pied.length < 60000) o.pied.push(V);
    let L = lots.get(kR); if (!L) lots.set(kR, L = { k: kR, tex: eau || verre ? null : f.tex, cut, veg: !!(f.veg && !f.opq), eau, verre, d: [], rte: gR ? [gR, ...pR.v] : null, q: [] });
    const mt = !f.txm && !verre && window.BPO_metaux ? BPO_metaux.a(f.tex) : null, mx = Math.max(...c), mn = Math.min(...c), metal = axe ? 0 /* une bordure grise n'est pas de l'inox */ : mt ? mt.me : f.txm && f.met != null ? +f.met : (!f.tex && Math.abs(n[1]) <= .5 && mx > 150 && (mx-mn)/mx < .14 && mx < 226 && !peinte[clef(c)] ? .75 : 0), hi = f._hi, ro = mt ? mt.ro : f.txm && f.rgh != null ? +f.rgh : metal ? .28 : f.tex ? poliHM(f.tex) || .7 : .6;
    const uv = f.uv && f.uv.length === V.length ? f.uv : f.tex && !verre ? V.map(p => texPlanarUV(p, n, f.tex)) : null, vn = f.vn && f.vn.length === V.length ? f.vn : null, w = i => { const p = V[i], q = vn ? vn[i] : n, t = uv ? uv[i] : [0,0]; L.d.push(p[0],p[1],p[2],q[0],q[1],q[2],c[0]/255,c[1]/255,c[2]/255,t[0],t[1],f.brv ? 3+f.brv[i] : metal,ro); if (pR) L.q.push(...pR.p[i]); if (hi != null) (L.hi = L.hi || []).push(hi*3+i); };
    if (eau) o.eaux.push(V); for (let i = 1; i < V.length-1; i++) { w(0); w(i); w(i+1); } }
  if (glisse(it) && lots.size) o.bb = glisse(it).coque.slice(); // sa voile n'est ni sa coque ni son emprise au sol
  if (lots.size) o.im = gl.createBuffer(); // matrices des exemplaires
  for (const L of lots.values()) { const dd = new Float32Array(L.d); L.m = maille([3,3,3,2,2], dd); if (L.hi) L.dd = dd; L.d = null; gl.bindVertexArray(L.m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, o.im); for (let k = 0; k < 4; k++) attr(5+k, 4, 16, k*4, 1); if (L.rte) { L.bq = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, L.bq); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(L.q), gl.STATIC_DRAW); attr(9, 3, 3, 0); } L.q = null; o.lots.push(L); }
  if (glisse(it) && lots.size) { const m = o.ecume = maille([3,3,3,2,2]); gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, o.im); for (let k = 0; k < 4; k++) attr(5+k, 4, 16, k*4, 1); gl.bindVertexArray(null); o.lots.push({ k: 'ecume', tex: null, cut: false, veg: false, eau: false, verre: false, rte: null, m }); } // sillage et embruns, refaits à chaque image
  if (FEU() && FEU().peut(it)) o.fe = it === SEULF ? FEU().seuls().slice() : FEU().foyers(it);
  o.rte = o.lots.some(l => l.rte); if (HA() && HA().cle(it)) HA().prend(it, o, gl); return o; }
// personnages (hm-) : etoffe, cheveux et peau mats ; les chaussures et les yeux gardent leur reflet
const poliHM = t => /^hm_(hm|an)-/.test(t) && !/-(chaussures|yeux)_/.test(t) ? /-peau/.test(t) ? 1.86 : 1.97 : 0; // +1 : etoffe, sans film d'eau sous la pluie
let S = [], R = 6, dernR = 0, sigT = null, eaux = [], decCle = '';
/* BORD DE MER : le rivage reste où il est quand on déplace un objet (avant, le décor se recentrait et la mer fuyait devant lui).
   ANC = [centre x, centre z, rayon du replat] ; un objet sur la grève ou dans l'eau le garde avec lui (it.mer), donc avec la scène enregistrée. */
let ANC = null, RD = 6, ancSig = ''; const connus = new WeakMap(), MERY = -1.05, pil = maille([3,3,3,2]);
const coteA = (A, x, z) => { const c = CEN, f = FLAT; CEN = [A[0], A[1]]; FLAT = A[2]; const v = cote(x-A[0], z-A[1]); CEN = c; FLAT = f; return v; };
const coins = e => { const q = e.o.bb; return [0,1,2,3].map(i => tf(e.m, [q[i&1 ? 3 : 0], q[1], q[i&2 ? 5 : 2]])); }, milieu = e => { const q = e.o.bb; return tf(e.m, [(q[0]+q[3])/2, q[1], (q[2]+q[5])/2]); };
const TIRANT = { 'vhbat-01': 1.9, 'vhbat-02': .95, 'vhbat-03': 9, 'vhbat-04': .15, 'vhbat-05': 6, 'vhbat-06': .48, 'vhbat-07': .05, 'vhbat-08': .045, 'vhavi-12': 2.1, 'vhavi-13': .42, 'vhavi-14': .7 }, HYDR = { 'vhavi-12': [15, 3], 'vhavi-13': [6.2, 3.3], 'vhavi-14': [11, 4] } /* hydravions : longueur et largeur de ce qui touche l'eau, sans les ailes */, hydr = i => i.mode === 'vehicule' ? HYDR[(i.params || {}).modele] : null, PENTE = { 'vhbat-04': .045, 'vhbat-06': .08, 'vhbat-07': .10, 'vhbat-08': .42 }, NOMB = /\b(bateau|boat|voilier|sailboat|yacht|barque|canot|vedette|catamaran|ferry|chalutier|zodiac|pirogue|kayak|p[ée]niche)\b/i;
const bateau = i => i.mode === 'vehicule' ? (i.params || {}).type === 'bateau' || !!hydr(i) : (i.group || i.mode === 'fabprod' || i.mode === 'forme') && NOMB.test((i.name || '')+' '+(i.label || ''));
const tirant = e => TIRANT[e.it.mode === 'vehicule' && e.it.params.modele] || Math.min(1.5, Math.max(.2, (e.o.bb[4]-e.o.bb[1])*.16));
function ancreMer() { // à chaque pose : garde, reprend ou agrandit le rivage ; rend [centre x, centre z, rayon]
  const L = S.filter(e => e.o.bb[0] <= e.o.bb[3]), cle = e => e.o.bb.map(v => v.toFixed(1)).join(), porte = L.find(e => Array.isArray(e.it.mer) && e.it.mer.length === 3 && e.it.mer.every(Number.isFinite) && e.it.mer[2] > 14);
  const suite = ANC && L.length && L.every(e => connus.get(e.it) === cle(e)); L.forEach(e => connus.set(e.it, cle(e)));
  if (!porte && !suite) return ANC = [this.C[0], this.C[1], R+14]; // scène neuve ou objet ajouté : la mer se place après les objets, comme avant
  let A = porte ? porte.it.mer.slice() : ANC; const terre = L.filter(e => { const p = milieu(e); return coteA(A, p[0], p[2]) < 0; }).flatMap(coins).filter(p => coteA(A, p[0], p[2]) < -9);
  for (let i = 0; i < 40 && A[2] < 400 && terre.some(p => Math.hypot(p[0]-A[0], p[2]-A[1]) > A[2]-4); i++) A = [A[0]-MER[0]*8, A[1]-MER[1]*8, A[2]+8]; // le replat s'étend vers les terres, le rivage ne bouge pas
  A = A.map(v => Math.round(v*100)/100); let ch = false;
  for (const e of L) { const bord = coins(e).concat([milieu(e)]).some(p => coteA(A, p[0], p[2]) > -5), v = e.it.mer; if (bord ? !v || v.join() !== A.join() : v) { if (bord) e.it.mer = A.slice(); else delete e.it.mer; ch = true; } }
  if (ch) try { undoSchedule(); } catch (x) {}
  return ANC = A; }
/* bateau : mis à flot en passant le rivage, reposé à sa hauteur d'avant quand il revient à terre */
function aFlot(e) { if (!e.bat || !ANC || choisi() !== 'mer') return false; const it = e.it, p = hydr(it) ? [(it.x || 0)/100, 0, (it.z || 0)/100] /* un hydravion en vol garde l'eau d'ou il est parti */ : milieu(e), c = coteA(ANC, p[0], p[2]);
  if (it.flot == null && c > 5) { it.flot = it.y || 0; it.y = Math.round(ras(e)*100); } else if (it.flot != null && c < 3.5) { it.y = it.flot; delete it.flot; } else return it.flot != null;
  e.m = scnModel(it); try { undoSchedule(); } catch (x) {} return it.flot != null; }
/* relief de l'eau en (x, z) : même calcul que leve() dans VS_MER ; hi : jeu d'ondes des qualités Belle et Maximale, seul connu du rendu photo */
const ONDE = [0, 1].map(hi => Array.from({ length: hi ? 14 : 6 }, (_, f) => { const k = .131*Math.pow(hi ? 1.232 : 1.40, f), an = ((f*.618034+.13)%1-.5)*(1.5+.055*f)+.22*Math.sin(f*2.3), c = Math.cos(an), s = Math.sin(an); return { f, k, st: (.0165+.0165*ss(2, 12, f))*(hi ? 1 : 1.27)*(1+.7*(1-ss(.35, 1.1, k)))*1.7/k, dx: -(c*MER[0]-s*MER[1]), dz: -(s*MER[0]+c*MER[1]), om: Math.sqrt(9.8*k)*.62, p0: f*f*1.93+f*4.1 }; }));
let VAGUES = [];
/* objets de glisse : sillage et embruns refaits a chaque image, emprise reduite a la planche */
const glisse = it => window.BPO_kitesurf && BPO_kitesurf.est(it) ? BPO_kitesurf : window.BPO_surf && BPO_surf.est(it) ? BPO_surf : null;
/* copie de vague() du shader : hauteur seule, sans l'effet du haut-fond */
function vagueJ(b, X, Z) { const rx = X-b[0], rz = Z-b[1], u = rx*b[2]+rz*b[3], x = (rz*b[2]-rx*b[3])*b[5]+1.5; if (u < -32 || u > 30 || Math.abs(x) > 16) return 0; const k = 1-ss(-9, -1, u), d = x/(x > 0 ? 2.1+.9*k : 5), t = (x-4.6)/2.2; return b[4]*(1-ss(8, 28, u))*ss(-30, -12, u)*(1-.42*k)*(Math.exp(-d*d)-.10*Math.exp(-t*t)); }
/* rendu photo d'un surfeur : ses gouttes et l'écume de sa vague, en triangles (la vue les dessine dans ses shaders). Bord de l'écume : ligne de niveau du même bruit */
function mousse(E) { const out = []; for (const e of S) { if (!e.fl || !e.mh || !window.BPO_surf || !BPO_surf.est(e.it) || !e.o.ecume) continue; const L = coques(), eau = (x, z) => MERY+leveJ(x, z, .3, Q > 0, E, L), v = VAGUES.includes(e.vg) ? e.vg : null;
  BPO_surf.ecume(e.it, e.mh, eau, { n: 0, set(a) { for (let i = 0; i < a.length; i += 13) { const p = tf(e.mh, [a[i], a[i+1], a[i+2]]); out.push(p[0], p[1], p[2]); } } }, ras(e), { vg: v, forme: vagueJ, te }); if (!v) continue;
  const P = .13, NU = 300, NW = 58, G = []; for (let i = 0; i <= NU; i++) for (let j = 0; j <= NW; j++) { const u = 10-i*P, x = -1.7+j*P, w = (x-1.5)*v[5], X = v[0]+v[2]*u-v[3]*w, Z = v[1]+v[3]*u+v[2]*w, k = 1-ss(-9, -1, u), en = (1-ss(8, 28, u))*ss(-30, -12, u)*ss(5, 22, cote(X, Z)), y = k*en*ss(-1.3, .1, x)*(1-ss(1.2+1.6*k, 2.4+2.2*k, x)), l = en*Math.exp(-(x+.05)*(x+.05)*7)*ss(-10, -3, u)*(1-ss(0, 9, u)), n = fbmJ(X*3.4-te*.25, Z*3.4-te*.25)-.5;
    const f = Math.max(y > .001 ? y*1.25+n*1.5*(1-.55*y)-.10 : -1, l > .02 ? l*.7+n*1.5-.05 : -1)-.36; G.push([X, f > -.6 ? eau(X, Z)+.015 : MERY, Z, f]); }
  const tri = (a, b, c) => { const p = []; [a, b, c].forEach((A, i, T) => { const B = T[(i+1)%3]; if (A[3] >= 0) p.push(A); if (A[3] >= 0 !== B[3] >= 0) { const s = A[3]/(A[3]-B[3]); p.push([A[0]+(B[0]-A[0])*s, A[1]+(B[1]-A[1])*s, A[2]+(B[2]-A[2])*s]); } }); for (let i = 1; i+1 < p.length; i++) for (const q of [p[0], p[i], p[i+1]]) out.push(q[0], q[1], q[2]); };
  for (let i = 0; i < NU; i++) for (let j = 0; j < NW; j++) { const a = i*(NW+1)+j, b = a+NW+1; tri(G[a], G[a+1], G[b]); tri(G[a+1], G[b+1], G[b]); } } return new Float32Array(out); }
function leveJ(X, Z, e, hi, E, coques) { const x = X-CEN[0], z = Z-CEN[1], s = cote(x, z); if (s < 1) return 0; const A = (.35+E*1.5)*(.62+.80*fbmJ(x*.0075+te*.004, z*.0075+te*.004))*(.45+.55*ss(4, 45, s)); let wx = X+3.4*vn(X*.037, Z*.037), wz = Z+3.4*vn(X*.037+17, Z*.037+17), H = 0;
  for (const o of ONDE[+hi]) { const pq = .35+1.3*vn(wx*o.k*.085+o.f*7.3, wz*o.k*.085*1.27+o.f*3.1-te*.05), ph = (wx*o.dx+wz*o.dz)*o.k-te*o.om+o.p0+pq*4.2, v = Math.exp(Math.sin(ph)-1), c = e*o.k*.5, g = Math.cos(ph)*v*pq*.16/o.k; H += (v-.466)*pq*o.st/(1+c*c*c); wx -= o.dx*g; wz -= o.dz*g; }
  H = Math.max(H*A*ss(2, 26, s), -.10-.03*s);
  if (s > 2.4 && s < 31) { const al = x*.6-z*.8, ph = s/10.5+te*.105+(vn(x*.030, z*.030)-.5)*1.5+(fbmJ(X*.55+te*.05, Z*.55+te*.05)-.5)*.24, n = Math.floor(ph+.5), u = ph-n, c = e*1.2;
    H += ss(.30, .55, vn(al*.040+n*5.7, n*7.3))*ss(2.4, 5, s)*(1-ss(15, 31, s))*(1-.6*ss(40, 120, Math.abs(al)-FLAT))*(.55+.55*E)*Math.max(Math.exp(u < 0 ? u*9 : -u*5.5)-.064, 0)*.85*Math.min(1, Math.max(.3, s/13))/(1+c*c*c); }
  for (const b of VAGUES) H += vagueJ(b, X, Z)*ss(5, 22, s);
  if (coques) for (const b of coques) { const rx = X-b[0], rz = Z-b[1], m = 1-ss(.95, 1.9, Math.hypot((rx*b[2]+rz*b[3])/b[4], (rz*b[2]-rx*b[3])/b[5])); H += (b[6]+b[8]*rx+b[9]*rz-H)*m; }
  return H; }
/* nappe : éventail centré sous l'œil, mailles serrées près de lui. Vue : posée par VS_MER ; rendu photo : nappeJ, tour complet */
const nappe = { vao: gl.createVertexArray(), b: gl.createBuffer(), i: gl.createBuffer(), n: 0, q: -1 }, NAP = [[190, 64], [560, 170], [800, 240]];
function tendNappe(q) { if (nappe.q === q) return; nappe.q = q; const [R1, N1] = NAP[q], v = new Float32Array((R1+1)*(N1+1)*2), t = new Uint32Array(R1*N1*6); let k = 0; for (let i = 0; i <= R1; i++) for (let j = 0; j <= N1; j++) { v[k++] = i/R1; v[k++] = j/N1*2-1; } k = 0;
  for (let i = R1-1; i >= 0; i--) for (let j = 0; j < N1; j++) { const a = i*(N1+1)+j, b = a+N1+1; t[k++] = a; t[k++] = b; t[k++] = b+1; t[k++] = a; t[k++] = b+1; t[k++] = a+1; }
  gl.bindVertexArray(nappe.vao); gl.bindBuffer(gl.ARRAY_BUFFER, nappe.b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); attr(0, 2, 2, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, nappe.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, t, gl.STATIC_DRAW); gl.bindVertexArray(null); nappe.n = t.length; }
const coques = () => S.filter(e => e.fl && e.fs).map(e => e.fs);
function dessineNappe(u, eye, av, asp) { tendNappe(Q); const [R1, N1] = NAP[Q], a = Math.max(eye[1]-MERY, 1.2), T1 = Math.asinh(3300/a), sg = Math.sin(Math.atan(Math.tan(FV/2)*Math.hypot(1, asp))), c = Math.hypot(av[0], av[2]), dz = sg >= c*.98 ? Math.PI : Math.asin(sg/c)+.06, L = coques().slice(0, 8);
  gl.uniform4f(u.uNap, Math.atan2(av[2], av[0]), dz, a, T1); gl.uniform2f(u.uMai, T1/R1, 2*dz/N1); const b0 = new Float32Array(32), b1 = new Float32Array(32), b2 = new Float32Array(16); L.forEach((b, i) => { b0.set(b.slice(0, 4), i*4); b1.set(b.slice(4, 8), i*4); b2.set(b.slice(8, 10), i*2); }); gl.uniform4fv(u.uB0, b0); gl.uniform4fv(u.uB1, b1); gl.uniform2fv(u.uB2, b2);
  const v0 = new Float32Array(12), v1 = new Float32Array(6); VAGUES.forEach((v, i) => { v0.set(v.slice(0, 4), i*4); v1.set(v.slice(4, 6), i*2); }); gl.uniform4fv(u.uVa, v0); gl.uniform2fv(u.uVb, v1);
  gl.bindVertexArray(nappe.vao); gl.drawElements(gl.TRIANGLES, nappe.n, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null); }
function nappeJ(eye, E) { const R1 = 420, N1 = 320, a = Math.max(eye[1]-MERY, 2), T1 = Math.asinh(3300/a), P1 = new Float32Array((N1+1)*3*2), L = coques(), out = []; let bas = null;
  for (let i = 0; i <= R1; i++) { const r = a*Math.sinh(i/R1*T1), e = Math.max(Math.hypot(r, a)*T1/R1, r*2*Math.PI/N1), haut = new Float32Array((N1+1)*4); for (let j = 0; j <= N1; j++) { const z = j/N1*2*Math.PI, X = eye[0]+r*Math.cos(z), Z = eye[2]+r*Math.sin(z), s = cote(X-CEN[0], Z-CEN[1]); haut.set([X, MERY+(s < 1 ? 0 : leveJ(X, Z, e, 1, E, L)), Z, s], j*4); }
    if (bas) for (let j = 0; j < N1; j++) { const q = [[bas, j], [haut, j], [haut, j+1], [bas, j+1]].map(([t, n]) => t.subarray(n*4, n*4+4)); if (q.every(p => p[3] < 1)) continue; for (const n of [0, 1, 2, 0, 2, 3]) out.push(q[n][0], q[n][1], q[n][2]); } bas = haut; }
  return out; }
/* bateau : posé sur l'eau relevée à l'avant, à l'arrière et sur les côtés ; une coque longue ignore les vagues plus courtes qu'elle */
const ras = e => MERY-tirant(e)-e.o.bb[1]; // hauteur de l'objet quand il flotte
function houle(e, E1) { const M = e.m, q = e.o.bb, p = milieu(e), X = p[0], Z = p[2], hy = hydr(e.it), lx = hy ? hy[0] : q[3]-q[0], lz = hy ? hy[1] : q[5]-q[2], ax = v3.norm([M[0], 0, M[2]]), h = (u, w) => leveJ(X+ax[0]*u-ax[2]*w, Z+ax[2]*u+ax[0]*w, Math.max(lx, lz)*.4, Q > 0, E1), u = lx*.35, w = lz*.35, H = [h(u, 0), h(-u, 0), h(0, w), h(0, -w)], a = (H[0]-H[1])/(2*u), b = (H[2]-H[3])/(2*w), hv = (H[0]+H[1]+H[2]+H[3])/4;
  const lim = PENTE[e.it.mode === 'vehicule' && e.it.params.modele] || .14, kp = 1/Math.sqrt(1+(a*a+b*b)/(lim*lim)), gx = (a*ax[0]-b*ax[2])*kp, gz = (a*ax[2]+b*ax[0])*kp; /* pente bornée : l'eau ne doit pas atteindre le plancher */
  const bascule = (gx, gz, hv) => { const n = v3.norm([-gx, 1, -gz]), x = v3.norm([1-n[0]*n[0], -n[0]*n[1], -n[0]*n[2]]), z = v3.cross(x, n);
  return new Float32Array([x[0],x[1],x[2],0, n[0],n[1],n[2],0, z[0],z[1],z[2],0, X-(x[0]*X+n[0]*MERY+z[0]*Z), MERY+hv-(x[1]*X+n[1]*MERY+z[1]*Z), Z-(x[2]*X+n[2]*MERY+z[2]*Z), 1]); };
  e.fs = [X, Z, ax[0], ax[2], lx*.5+.25, lz*.5+.25, hv, 0, gx, gz]; if (e.o.ecume || hy) { const k = 1-ss(.1, 1.4, M[13]-ras(e)); /* kitesurf ou hydravion en l'air : il quitte la vague, l'eau se referme */ if (k < 1) { e.fs = k < .5 ? null : e.fs; return bascule(gx*k, gz*k, hv*k); } } return bascule(gx, gz, hv); }
/* bâtiment, terrasse ou ponton au-dessus de l'eau : des pieux jusqu'au fond, sous ce qui touchait le sol */
function pilotis() { const m = new Mesh(); if (DEC === 4 && enScene()) for (const e of S) { const i = e.it, q = e.o.bb; if (q[0] > q[3] || e.bat || e.veg.length || /^(humain|personne|vehicule|vegetation|animalvif)$/.test(i.mode || '') || i.rotX || i.rotZ) continue;
    if (e.o.fonds) { for (const [V, c] of e.o.fonds) { const H = V.map(p => tf(e.m, p)), f = Math.min(...H.map(p => relief(p[0], p[2])))-.5, g = H.reduce((s, p) => [s[0]+p[0]/H.length, s[1]+p[2]/H.length], [0, 0]); if (f > H[0][1]-.05 || !H.some(p => cote(p[0]-CEN[0], p[2]-CEN[1]) > -8)) continue; // pont, ponton : ses propres appuis descendent jusqu'au fond
        H.forEach((a, k) => { let b = H[(k+1)%H.length]; if ((b[2]-a[2])*((a[0]+b[0])/2-g[0])-(b[0]-a[0])*((a[2]+b[2])/2-g[1]) > 0) [a, b] = [b, a]; m.quad([a[0], f, a[2]], [b[0], f, b[2]], b, a, c.map(v => v/255), 9, .9); }); } continue; }
    const w = q[3]-q[0], d = q[5]-q[2], y = tf(e.m, [0, q[1], 0])[1]; if (w*d < 1.5 || w > 160 || d > 160 || y < MERY+.15 || y > 6 || !coins(e).concat([milieu(e)]).some(p => cote(p[0]-CEN[0], p[2]-CEN[1]) > -5)) continue;
    const bo = Math.min(.25, w*.2, d*.2), nx = Math.max(1, Math.ceil(w/3.2)), nz = Math.max(1, Math.ceil(d/3.2)), F = e.o.pied, dans = (x, z) => F.some(V => { let k = false; for (let a = 0, b = V.length-1; a < V.length; b = a++) if ((V[a][2] > z) !== (V[b][2] > z) && x < (V[b][0]-V[a][0])*(z-V[a][2])/(V[b][2]-V[a][2])+V[a][0]) k = !k; return k; });
    let P = []; for (let a = 0; a <= nx; a++) for (let b = 0; b <= nz; b++) P.push([q[0]+bo+(w-2*bo)*a/nx, q[2]+bo+(d-2*bo)*b/nz]); const D = P.filter(p => dans(p[0], p[1])); if (D.length) P = D;
    for (const [a, b] of P) { const p = tf(e.m, [a, q[1], b]), f = relief(p[0], p[2])-.5; if (f < y-.55 && cote(p[0]-CEN[0], p[2]-CEN[1]) > -8) m.tube([[p[0], f, p[2]], [p[0], y+.02, p[2]]], [.13, .11], [.40,.33,.25], 6, 9); } }
  pil.set(new Float32Array(m.d)); return m.d; }
/* géométries partagées : deux objets de même clé (tout sauf la pose et le nom) utilisent la même. Jamais avec des plantes, qui gardent leur chaîne de poses. */
const geo = new Map(); let G = [], sigG = '', ombC = [0, 0], pilA = true;
const jette = o => { if (o.ref > 1) { o.ref--; return; } o.ref = 0; if (geo.get(o.cg) === o) geo.delete(o.cg); o.lots.forEach(l => { l.m.fin(); if (l.bq) gl.deleteBuffer(l.bq); }); if (o.im) gl.deleteBuffer(o.im); o.im = null; };
const partage = c => { const o = geo.get(c); return o && o.cle === c && o.nf && !o.veg.length ? o : null; };
let gen = 0, nLu = 0, videVu = false; this.perime = false;
this.lit = () => { if (enScene()) { const v = !(SCENE.instances || []).length; if (v && !videVu && WGL.cam.r < 9) { WGL.cam.r = 18; WGL.cam.ph = 1.36; WGL.cam.ty = 1.4; } videVu = v; } // scène vide : recul minimal, sinon l'œil est dans l'herbe
  // personnages, véhicules : BPO affiche une ébauche, puis le vrai modèle une fois téléchargé (staffRefresh)
  const g = typeof HM_TXGEN !== 'undefined' ? HM_TXGEN : 0; if (g !== gen || this.perime) { gen = g; this.perime = false; for (const [i, o] of cache) if (i.group || /^(humain|vehicule|personne|arbre|vegetal)/.test(i.mode || '') || o.lots.some(l => l.cut)) o.cle = ''; }
  const l = enScene() ? (SCENE.instances || []).filter(Boolean) : [feuSeul() ? Object.assign(SEULF, { mode: MODE, params: paramObjFor(MODE), fin: finSig() }) : Object.assign(SEULE, { params: PVEG })], vus = new Set(); S = [];
  for (const it of l) { const c = cleTout(it); let o = cache.get(it); if (!o || o.cle !== c || (!o.nf && o.essais < 40)) { const e = o ? o.essais+1 : 0; const g = partage(c); if (o) jette(o); if (g && g.ref) { g.ref++; nLu++; cache.set(it, o = g); sigT = null; } else { try { o = charge(it); } catch (x) { console.warn('[ambiance]', x); o = { lots: [], eaux: [], bb: [0,0,0,0,0,0], pied: [], nf: 0, veg: [] }; } o.cle = o.nf ? c : ''; o.essais = e; o.ref = 1; o.cg = c; if (o.nf && !o.veg.length) geo.set(c, o); nLu++; cache.set(it, o); sigT = null; } } vus.add(it); if (enScene() && choisi() === 'ville' && it.mode === 'fabprod' && o.bb[3]-o.bb[0] > 150 && o.bb[5]-o.bb[2] > 150) continue; /* un terrain importé ferait double emploi avec la ville */ S.push({ it, o, veg: o.veg }); }
  for (const [k, o] of cache) if (!vus.has(k)) { jette(o); cache.delete(k); sigT = null; } };
const tf = (m, p) => [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12], m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13], m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];
function place(immobile) { const an = HA() ? HA().tic() : ''; if (an) HA().envoie(gl); // positions : relues à chaque image ; masques refaits une fois l'objet posé
  let s = ''; const marin = enScene() && choisi() === 'mer'; for (const e of S) { const i = e.it; e.m = scnModel(i); e.bat = marin && bateau(i); e.fl = e.bat && aFlot(e); s += (i.x|0)+','+(i.y|0)+','+(i.z|0)+','+(i.rotX||0)+','+(i.rotY||0)+','+(i.rotZ||0)+';'; }
  const sg = s+nLu+'/'+S.length+'/'+choisi()+an; this.anime = an; if (sg !== sigG) { sigG = sg; const h = new Map(); for (const e of S) { let g = h.get(e.o); if (!g) h.set(e.o, g = { o: e.o, m: [], it: [] }); g.m.push(e.m); g.it.push(e.it); }
    G = [...h.values()]; for (const g of G) { g.n = g.m.length; if (!g.o.im) continue; const d = new Float32Array(g.n*16); g.m.forEach((m, i) => d.set(m, i*16)); gl.bindBuffer(gl.ARRAY_BUFFER, g.o.im); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); } }
  this.flotte = S.some(e => e.fl); VAGUES = window.BPO_surf ? S.filter(e => e.fl && BPO_surf.est(e.it)).map(e => e.vg = BPO_surf.vague(e.it, e.m)).filter(v => v).slice(0, 3) : []; if (this.flotte) { const E = calme && !st.anime ? .2 : st.eau/100, bouge = new Map(); for (const e of S) if (e.fl) { e.dl = houle(e, E); bouge.set(e.it, e.mh = mul(e.dl, e.m)); if (e.o.ecume) { const L = coques(); glisse(e.it).ecume(e.it, e.mh, (x, z) => MERY+leveJ(x, z, .3, Q > 0, E, L), e.o.ecume, ras(e), { vg: VAGUES.includes(e.vg) ? e.vg : null, forme: vagueJ, te }); gl.bindVertexArray(null); } }
    for (const g of G) if (g.o.im && g.it.some(i => bouge.has(i))) { const d = new Float32Array(g.n*16); g.it.forEach((i, k) => d.set(bouge.get(i) || g.m[k], k*16)); gl.bindBuffer(gl.ARRAY_BUFFER, g.o.im); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); } }
  this.sigV = s + S.map(e => e.veg.length + e.o.cle).join('#').length + '/' + nLu;
  eaux = []; for (const e of S) for (const V of e.o.eaux) { const w = V.map(p => tf(e.m, p)), x = w.map(p => p[0]), z = w.map(p => p[2]); eaux.push({ bb: [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)], y: w[0][1] }); }
  const aire = e => (e.bb[2]-e.bb[0])*(e.bb[3]-e.bb[1]); eaux.sort((a, b) => aire(b)-aire(a));
  { const c = leDecor() === 'perso' && BD().carte(); /* le décor montré, pas le décor choisi : ses programmes peuvent se préparer encore */ if (c && enScene()) s += 'p'+BD().ancre().join()+c.rec.pad+c.rec.id; } if (s === sigT || !immobile) return; sigT = s;
  let b = [1e9,1e9,-1e9,-1e9]; for (const e of S) { const q = e.o.bb; if (q[0] > q[3]) continue; for (let i = 0; i < 4; i++) { const p = tf(e.m, [q[i&1 ? 3 : 0], 0, q[i&2 ? 5 : 2]]); b = [Math.min(b[0],p[0]), Math.min(b[1],p[2]), Math.max(b[2],p[0]), Math.max(b[3],p[2])]; } } if (b[0] > b[2]) b = [-3,-3,3,3];
  const C = [(b[0]+b[2])/2, (b[1]+b[3])/2]; R = Math.max(5, Math.hypot(b[2]-b[0], b[3]-b[1])/2); ombC = C;
  const dessine = (m, bb, f) => { m.bb = [bb[0], bb[1], bb[2]-bb[0], bb[3]-bb[1]]; const g = m.g; g.setTransform(1,0,0,1,0,0); g.fillStyle = '#000'; g.fillRect(0,0,1024,1024); g.fillStyle = g.strokeStyle = '#fff'; f((x, z) => [(x-bb[0])/m.bb[2]*1024, (z-bb[1])/m.bb[3]*1024], g); envoieMasque(m); };
  const poly = (g, q) => { g.beginPath(); q.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };
  dessine(pied, [b[0]-2, b[1]-2, b[2]+2, b[3]+2], (q, g) => { g.lineWidth = Math.max(1, 80/ (b[2]-b[0]+4)); for (const e of S) for (const V of e.o.pied) { poly(g, V.map(p => { const w = tf(e.m, p); return q(w[0], w[2]); })); g.stroke(); } });
  if (acc) dessine(acc, [b[0]-2, b[1]-2, b[2]+2, b[3]+2], (q, g) => { for (const e of S) if (e.it.mode === 'route' && (e.it.params || {}).ouv !== 'ponton' || e.it.mode === 'parking') for (const V of e.o.pied) poly(g, V.map(p => { const w = tf(e.m, p); return q(w[0], w[2]); })); }); // voiries seules : leur accotement
  let H = null; try { H = enScene() ? scnGroundHoles() : null; } catch (e) {} this.trous = !!(H && H.length); if (this.trous) { const f = H.flat(), x = f.map(p => p[0]), z = f.map(p => p[1]); dessine(trou, [Math.min(...x)-.3, Math.min(...z)-.3, Math.max(...x)+.3, Math.max(...z)+.3], (q, g) => H.forEach(h => poly(g, h.map(p => q(p[0], p[1]))))); }
  /* la pelouse laisse voir la voirie : règle et cadre dans app.html (solSous, solCadre) */
  const pe = leDecor() === 'perso' ? BD().carte() : null; /* décor sculpté : une route posée sur le sol n'a plus rien sous la pelouse */
  voieP = 0; if (typeof solSous === 'function') { const V = { q: [], p: 0 }; for (const e of S) if (e.o.rsol && e.o.rsol.length && !(pe && e.it && e.it.auSol)) solSous(e.o.rsol, e.m, -.03, V); if (V.q.length) { const K = solCadre(V, 1024); dessine(voie, K.b, (q, g) => { g.lineWidth = K.t; g.lineJoin = 'round'; for (const h of V.q) { poly(g, h.map(p => q(p[0], p[1]))); g.stroke(); } }); voieP = V.p+.01; } }
  this.C = C; RD = R; pilA = true; if (pe) { this.C = BD().ancre().slice(); RD = pe.rec.pad-14; } if (marin) { const A = ancreMer.call(this); this.C = [A[0], A[1]]; RD = A[2]-14; } else ANC = null; this.B = S.length ? b : null; let y0 = 1e9; for (const e of S) { const q = e.o.bb; if (q[0] <= q[3]) y0 = Math.min(y0, tf(e.m, [0, q[1], 0])[1]); } this.y0 = y0 < 1e8 ? Math.max(0, y0) : 0; }
/* « Ville photo » : la ville laisse sa place au projet ; une dalle neutre remplace le sol sous l'emprise */
const V3 = window.BPO_ville ? new window.BPO_ville.Couche(gl) : null; let dalleCle = ''; this.ville = () => DEC === 8;
function dalle(B, y) { const c = B ? B.map(v => v.toFixed(1)).join()+y : ''; if (c === dalleCle) return; dalleCle = c; const m = new Mesh(); if (B) m.quad([B[0]-1,y-.03,B[3]+1],[B[2]+1,y-.03,B[3]+1],[B[2]+1,y-.03,B[1]-1],[B[0]-1,y-.03,B[1]-1],[.62,.61,.59],9); bati.set(new Float32Array(m.d)); }
function decor() { const k0 = leDecor(), pe = k0 === 'perso' ? BD().carte() : null; if (k0 === 'montagne') lisRelief(); if (pe) { DV = DV || new window.BPO_decorVue.Vue(gl, low); DV.prend(pe); this.C = BD().ancre().slice(); RD = pe.rec.pad-14; } const k = pe ? k0+BD().cle() : k0 === 'montagne' ? k0+mrVu : k0; const an = k === 'mer' && ANC ? ANC.join() : ''; if (!this.C) return; if (an ? decCle === k && ancSig === an : decCle === k && Math.abs(RD-dernR) < RD*.12 && Math.hypot(this.C[0]-CEN[0], this.C[1]-CEN[1]) < RD*.25+1) { if (pilA) { pilA = false; if (pil.n || DEC === 4) pilotis(); if (an) degage(); if (PERSO) degagePerso(); } return; } ancSig = an; pilA = false;
  decCle = k; dernR = RD; CEN = this.C.slice(); FLAT = RD + 14; if (!pe && /^studio/.test(k0)) { CEN = CEN.map(v => Math.round(v/5)*5); FLAT = Math.ceil(RD+17); } /* quadrillage du studio : tout tombe sur un mètre rond */ PERSO = pe; DEC = pe ? 5 : (DECORS.find(d => d[0] === k0) || DECORS[0])[2]; seed = 7; const p = DEC > 8 ? { trunks: new Mesh(), leaves: [] } : plantes(low, CEN, RD, false), d = BV ? peuple(DEC, pe ? FLAT : RD) : { P: [], B: new Mesh() }; troncs.set(new Float32Array(p.trunks.d)); feu.set(DEC === 0 || DEC === 1 || DEC === 7 ? p.leaves : new Float32Array(0)); plDec = d.P; sigP = null; nSol++; bati.set(new Float32Array(d.B.d)); batG = d.B.g || []; dalleCle = '?'; if (V3 && DEC !== 8) V3.vide(); if (pe) montePerso(); else monteMontagne(); const m = new Mesh(); if (!mont.n && !pe) terrain(m); sol.set(new Float32Array(m.d));
  if (DEC === 4) {  degage(); } pilotis(); }
const sousObjet = p => S.some(e => { const q = e.o.bb; if (q[0] > q[3] || !e.m || e.veg.length) return false; const M = e.m, x = p[2]-M[12], z = p[3]-M[14], a = M[0]*x+M[2]*z, b = M[8]*x+M[10]*z; return a > q[0]-.6 && a < q[3]+.6 && b > q[2]-.6 && b < q[5]+.6; });
function degage() { const n = plDec.length; plDec = plDec.filter(p => !sousObjet(p)); if (plDec.length !== n) sigP = null; }

/* ---- calcul ---- */
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c*4+r] = a[r]*b[c*4] + a[4+r]*b[c*4+1] + a[8+r]*b[c*4+2] + a[12+r]*b[c*4+3]; return o; };
const vue = (e, t, ro) => { const z = v3.norm(v3.sub(e, t)); let x = v3.norm(v3.cross([0,1,0], z)), y = v3.cross(z, x); if (ro) { const c = Math.cos(ro), s = Math.sin(ro), x0 = x; x = [0,1,2].map(i => x0[i]*c + y[i]*s); y = [0,1,2].map(i => y[i]*c - x0[i]*s); } /* vue embarquee (bpo-bord.js) : l'horizon penche */ return { m: new Float32Array([x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0, -v3.dot(x,e),-v3.dot(y,e),-v3.dot(z,e),1]), x, y, z }; };
const persp = (f, a, n, r) => { const k = 1/Math.tan(f/2); return new Float32Array([k/a,0,0,0, 0,k,0,0, 0,0,(r+n)/(n-r),-1, 0,0,2*r*n/(n-r),0]); };
const inv = m => { const a = Array.from({ length: 4 }, (_, r) => [0,1,2,3].map(c => m[c*4+r]).concat([0,1,2,3].map(c => +(c === r)))); for (let i = 0; i < 4; i++) { let p = i; for (let r = i; r < 4; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r; [a[i], a[p]] = [a[p], a[i]]; const d = a[i][i]; a[i] = a[i].map(x => x/d); for (let r = 0; r < 4; r++) if (r !== i) { const k = a[r][i]; a[r] = a[r].map((x, c) => x - k*a[i][c]); } } const o = new Float32Array(16); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c*4+r] = a[r][4+c]; return o; };
const RAD = Math.PI/180;
/* soleil : même repère que WGL.sunVec (nord = -Z tourné de SITE.north). Le panneau « Ombres & soleil » de BPO est prioritaire quand il est activé. */
this.soleil = h => { let d = null; try { if (SUN.on) { d = WGL.sunVec(null); } } catch (e) {}
  if (!d) { const H = (h-13.77)*15*RAD, la = 43.5*RAD, de = 21*RAD, up = Math.sin(la)*Math.sin(de)+Math.cos(la)*Math.cos(de)*Math.cos(H), e = -Math.cos(de)*Math.sin(H), n = Math.cos(la)*Math.sin(de)-Math.sin(la)*Math.cos(de)*Math.cos(H); let r = 0; try { r = (SITE.north || 0)*RAD; } catch (x) {} const c = Math.cos(r), s = Math.sin(r); d = v3.norm([e*c+n*s, up, e*s-n*c]); }
  return { d, el: Math.asin(d[1])/RAD }; };
// hauteur du soleil, zénith, horizon, halo, exposition
const CLE = [[-19,[.0035,.0065,.030],[.013,.017,.046],[.030,.014,.022],2.6], /* pleine nuit, après 22 h (02/01/2027) */ [-9,[.012,.022,.075],[.05,.06,.13],[.24,.08,.07],2.5], [-4,[.022,.050,.175],[.10,.12,.24],[.72,.27,.09],1.75], [0,[.055,.13,.34],[.32,.28,.34],[1.35,.52,.16],1.25], [8,[.105,.24,.56],[.58,.45,.36],[1.5,.70,.24],1.0], [22,[.14,.32,.78],[.58,.72,.92],[.9,.75,.5],.72], [70,[.11,.30,.86],[.50,.72,1.02],[.45,.45,.4],.58]];
const ciel = el => { let i = 0; while (i < CLE.length-2 && el > CLE[i+1][0]) i++; const a = CLE[i], b = CLE[i+1], k = Math.min(1, Math.max(0, (el-a[0])/(b[0]-a[0]))), mx = (x, y) => x.map ? x.map((v, j) => v+(y[j]-v)*k) : x+(y-x)*k, s = Math.max(Math.sin(el*RAD), 0), am = 1/(s+.15*Math.pow(Math.max(el,0)+3.885, -1.253)), v = Math.min(1, Math.max(0, (el+.3)/2.6)), I = 11*v*v*(3-2*v);
  return { zen: mx(a[1],b[1]), hor: mx(a[2],b[2]), glow: mx(a[3],b[3]), ex: mx(a[4],b[4]), sun: [.055,.115,.25].map(t => I*Math.exp(-t*Math.min(am, 14))), lamp: Math.min(1, Math.max(0, (5-el)/7)) }; };

/* sous la pluie : soleil voilé, ciel gris */
const couvert = (C, p) => { if (!(p > 0)) return C; const g = (C.hor[0]*.3+C.hor[1]*.59+C.hor[2]*.11)*.80, mx = (a, b, k) => a.map((v, i) => v+(b[i]-v)*k), k = Math.min(1, p*1.35); return { zen: mx(C.zen, [g*.60, g*.66, g*.76], k), hor: mx(C.hor, [g*.90, g*.95, g*1.02], k), glow: C.glow.map(v => v*(1-.94*k)), ex: C.ex*(1+.85*k*Math.min(1, Math.max(.1, (1.6-C.ex)/.6))), sun: C.sun.map(v => v*(1-.93*k)), lamp: C.lamp }; };
/* étalonnage : gain par couleur, saturation, contraste, teinte des ombres et des hautes lumières. null = image d'origine */
const etal = () => { const p = ETAL.find(x => x[0] === st.et) || ETAL[0], [, , t0, s0, c0, om, ha] = p, t = t0+st.tmp/100*.8, s = Math.max(0, s0*(1+st.sat/50*(st.sat > 0 ? .8 : 1))), c = c0*(1+st.con/50*.35), x = Math.pow(2, st.ex/50*1.2); if (!t && s === 1 && c === 1 && x === 1 && !om) return null;
  return { g: [1+.13*t, 1+.012*t, 1-.15*t], s, c, x, om: om || [0,0,0], ha: ha || [0,0,0] }; };

/* ---- une image ---- */
let abT = null, abF = null, abM = null, abR = 1, abCle = '', tv = 40, te = 40, nd = [-360, -140], hVu = heure(), modeVu = MODE, ombreCle = '', ombreAge = 0;
this.image = (t, dt, immobile) => {
  poseObjectif(); if (!P || niveau() !== Q || veutPluie() !== PL) this.pose(niveau()); place.call(this, immobile); decor.call(this); taille(); if (MODE !== modeVu) { modeVu = MODE; hVu = heure(); } hVu += (heure()-hVu)*(dt > .5 || calme ? 1 : 1-Math.exp(-dt*5));
  /* vent, eau : 0 à 100. Si l'appareil demande moins d'animations, tout reste fixe tant qu'on n'a pas touché aux curseurs */
  const fige = calme && !st.anime, v0 = st.vent/100, V1 = fige ? 0 : v0*(.7+2*v0), E1 = fige ? .2 : st.eau/100, pas = Math.min(dt, .1); if (V1 > 0) { tv += pas*(.6+v0*1.7); nd = [nd[0]+pas*95*V1*.92, nd[1]+pas*95*V1*.38]; } if (E1 > 0 && !fige) te += pas*(.45+E1*1.7);
  { const kP = dt > .5 || calme ? 1 : 1-Math.exp(-dt*2.2), sec9 = DEC > 8 && !PERSO, a = PL && !sec9 ? st.pluie/100 : 0, m = PL && !sec9 ? Math.max(st.mouille/100, Math.min(1, st.pluie/45)) : 0; plu += (a-plu)*kP; mou += (m-mou)*kP; if (!PL) plu = mou = 0; }
  const K = WGL.cam, tg = [K.tx||0, K.ty||0, K.tz||0], stu = DEC > 8 && !PERSO, So = stu ? so9(this.soleil(hVu)) : this.soleil(hVu), C = stu ? LUM9 : couvert(ciel(So.el), plu), asp = T.w/T.h, eye = [tg[0]+K.r*Math.sin(K.ph)*Math.sin(K.th), tg[1]+K.r*Math.cos(K.ph), tg[2]+K.r*Math.sin(K.ph)*Math.cos(K.th)];
  /* l'œil est-il sous l'eau ? piscine posée dans la scène, mer (vague comprise), lac */
  const sous = (() => { const x = eye[0], y = eye[1], z = eye[2]; for (const e of eaux) if (y < e.y && x > e.bb[0] && x < e.bb[2] && z > e.bb[1] && z < e.bb[3]) return [1, e.y, 1]; if (PERSO) { const n = PERSO.niveau(x-CEN[0], z-CEN[1]); return n != null && y < n ? [1, n, 0] : null; }
    if (DEC !== 4 || y > MERY+4 || cote(x-CEN[0], z-CEN[1]) < 2) return null; const n = MERY+leveJ(x, z, .3, Q > 0, E1, coques()); return y < n ? [1, Math.max(n, MERY), 0] : null; })(); this.sousEau = !!sous;
  const zN = Math.max(.05, Math.min(DEC === 8 ? 6 : 1.5, K.r*(DEC === 8 ? .01 : .006))), zF = DEC === 8 ? 7000 : 3600, V = vue(eye, tg, +K.roul || 0), VP = mul(persp(FV, asp, zN, zF), V.m), IVP = inv(VP), Rs = Math.min(95, R+(DEC === 2 || DEC === 3 ? 40 : 13)), ce = DEC === 4 || PERSO ? [ombC[0], 0, ombC[1]] : [CEN[0], 0, CEN[1]];
  const sd = v3.norm([So.d[0], Math.max(So.d[1], .035), So.d[2]]), LV = vue(v3.add(ce, sd, 160), ce), LVP = mul(new Float32Array([1/Rs,0,0,0, 0,1/Rs,0,0, 0,0,-1/160,0, 0,0,-1,1]), LV.m), eauOn = eaux.length > 0, lacP = PERSO && !eauOn && Q > 0 && !low ? DV.principal(VP, eye, CEN) : null, wy = eauOn ? eaux[0].y : lacP ? lacP.niv : -1e4;
  const ft = calme && !st.anime ? 12.3 : t%3600, feux = []; if (FEU()) S.forEach((e, i) => { if (e.o.fe && e.o.fe.length) feux.push(...FEU().monde(e.o.fe, e.m, i)); }); if (feux.length) FEU().regle(feux, ft); this.feuxVus = { L: feux, t: ft, vif: !calme || !!st.anime || feux.some(s => s.dec != null) };
  const lampes = ((enScene() && SCENE.lights) || []).filter(l => l && l.on !== false).map(l => ({ p: [(l.x||0)/100, (l.y||0)/100, (l.z||0)/100], c: (l.color || [255,220,170]).map(x => Math.pow(x/255, 2.2)*(l.intensity == null ? 30 : l.intensity)/30) })).concat(feux.length ? FEU().lumieres(feux, ft) : []).sort((a, b) => Math.hypot(...v3.sub(a.p, tg))-Math.hypot(...v3.sub(b.p, tg))).slice(0, 6), lp = new Float32Array(24), lc = new Float32Array(24); lampes.forEach((l, i) => { lp.set(l.p, i*4); lc.set(l.c, i*4); if (l.w != null) { lp[i*4+3] = l.w; lc[i*4+3] = 1+(l.r || 0); } });
  /* carte d'ombre proche : centrée sur ce qu'on regarde, calée sur ses propres texels pour ne pas frémir */
  const sCam = eye.concat(tg).map(z => z.toFixed(4)).join(); calmeN = sCam === camP ? calmeN+1 : 0; camP = sCam;
  { const c = gene(batG, K, eye), p = dt > .5 || calme ? 1 : dt*4; batF = false; batG.forEach((g, i) => { const v = +c[i]; g.f = g.neuf === undefined ? v : g.f < v ? Math.min(v, g.f+p) : Math.max(v, g.f-p); g.neuf = 0; if (g.f !== v) batF = true; }); }
  const ecT = [tg[0]-ce[0], tg[1]-ce[1], tg[2]-ce[2]], hors = K.r*KF < 80 && Math.max(Math.abs(v3.dot(ecT, LV.x)), Math.abs(v3.dot(ecT, LV.y))) > Rs*.62, Rn = hors ? Math.max(28, K.r*KF*.72) : Math.max(3.4, 2**(Math.round(Math.log2(K.r*KF*.72)*4)/4)), proche = Q > 0 && (hors || Rn < Rs*.75), tN = hors ? [tg[0]-V.z[0]*Rn*.45, tg[1], tg[2]-V.z[2]*Rn*.45] : tg; let SNP = null; if (proche) { const pt = 2*Rn/SN, a = Math.round(v3.dot(tN, LV.x)/pt)*pt, b = Math.round(v3.dot(tN, LV.y)/pt)*pt, c0 = v3.dot(tN, LV.z), cn = v3.add(v3.add(v3.add([0,0,0], LV.x, a), LV.y, b), LV.z, c0), LN = vue(v3.add(cn, sd, 160), cn); SNP = mul(new Float32Array([1/Rn,0,0,0, 0,1/Rn,0,0, 0,0,-1/160,0, 0,0,-1,1]), LN.m); }
  /* pluie : ce qui est sous un toit reste sec. Carte prise du ciel, refaite quand la scène change */
  if (PL) { if (!abT) { gl.activeTexture(gl.TEXTURE0); abT = tex(2048, 2048, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); abF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, abF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, abT, 0); gl.drawBuffers([gl.NONE]); }
    abR = Math.min(95, R+3); const AV = vue(v3.add(ce, v3.norm([.03, 1, .02]), 160), ce); abM = mul(new Float32Array([1/abR,0,0,0, 0,1/abR,0,0, 0,0,-1/160,0, 0,0,-1,1]), AV.m); }
  let ciN = null; // carte des nuages
  const wat = new Float32Array(16), wl = new Float32Array(4).fill(-1e5); eaux.slice(0, 4).forEach((e, i) => { wat.set([e.bb[0]-.06, e.bb[1]-.06, e.bb[2]+.06, e.bb[3]+.06], i*4); wl[i] = e.y; });
  const clip = DEC === 8 && V3 && window.BPO_ville.st.degage && this.B; if (DEC === 8 && V3) { V3.pose = this.y0 || 0; dalle(clip, V3.pose); V3.choisit(eye, VP, T.h); }
  if (BV) rangePlantes(this.sigV, eye, [-V.z[0],-V.z[1],-V.z[2]], K.r, V.x);
  // téléphone : ombres calculées sans vent, une fois ; ordinateur : elles suivent les branches
  const ombreFixe = low || Q === 0 && (DEC === 2 || DEC === 3) || V1 === 0 && !(this.flotte && E1 > 0 && !fige);
  const UNITE = { uShT: 0, uTex: 1, uRef: 2, uMap: 3, uHole: 4, uFoot: 5, uScn: 6, uShN: 7, uDep: 8, uPrev: 9, uGi: 10, uRel: 3, uN0: 11, uN1: 12, uAbT: 13, uNrm: 14, uRma: 15, uShTz: 16, uShNz: 17, uRt: 18, uHau: 19, uMas: 20, uAcc: 21, uHeC: 22, uHeN: 23, uNat: 24 };
  const U = (p, vp, mir, right, upv) => { gl.useProgram(p.p); const u = p.u, m4 = (n, x) => u[n] && gl.uniformMatrix4fv(u[n], false, x), f3 = (n, x) => u[n] && gl.uniform3fv(u[n], x), f1 = (n, x) => u[n] && gl.uniform1f(u[n], x), f4 = (n, x) => u[n] && gl.uniform4fv(u[n], x); m4('uVP', vp); m4('uSh', LVP); m4('uIVP', IVP);
    f1('uFv', 1.03*KF); f3('uEye', mir ? [eye[0], 2*wy-eye[1], eye[2]] : eye); f3('uSun', So.d); f3('uSunC', C.sun); f3('uZen', C.zen); f3('uHor', C.hor); f3('uGlow', C.glow); f3('uR', right || V.x); f3('uU', upv || V.y); f3('uFwd', [-V.z[0],-V.z[1],-V.z[2]]);
    f4('uSous', sous && !mir ? [1, sous[1], sous[2], 0] : [0, 0, 0, 0]); if (sous) { f3('uExt', sous[2] ? [.16, .035, .022] : PERSO ? [.26, .115, .110] : [.21, .062, .046]); f3('uDif', sous[2] ? [.050, .260, .330] : PERSO ? [.028, .105, .092] : [.012, .122, .168]); } f1('uTv', tv); f1('uFt', ft); f1('uFk', (1.1+.55*C.lamp)/C.ex); f1('uNaO', +nat.ok); f1('uDec', DEC); f1('uDn', low ? [.72,.88,1][Q] : Q ? 1 : .75); f4('uGe', PRA && PRA.GENRES[DEC] || [1,0,0,0]); f1('uSolD', DEC); f1('uMont', PERSO ? 1+4*ss(35, 420, eye[1]-PERSO.alt(Math.max(-1700, Math.min(1700, eye[0]-CEN[0])), Math.max(-1700, Math.min(1700, eye[2]-CEN[1])))) : +(mont.n > 0 && DEC === 5)); f1('uOmb', +(vp === LVP || !!SNP && vp === SNP)); f1('uTe', te); f1('uVent', ombreFixe && (vp === LVP || (SNP && vp === SNP)) ? 0 : V1); f1('uEau', E1); f1('uLamp', C.lamp); f1('uMirror', +mir); f1('uWy', wy); f1('uFlat', FLAT); f1('uNear', K.r > R*.8 ? K.r-R*.55 : -1e6); f1('uBat', 0); f1('uCone', (R+1.5)/Math.max(1, K.r)); f1('uShR', Rs); u.uCen && gl.uniform2fv(u.uCen, CEN); if (u.uCam2) { const kb = Math.max(Math.max(0, 1-12/Math.max(12, K.r))*.9, DEC === 4 || DEC === 5 || DEC === 6 ? 1-10/Math.max(10, K.r) : 0); gl.uniform2f(u.uCam2, tg[0]+(eye[0]-tg[0])*kb, tg[2]+(eye[2]-tg[2])*kb); }
    f4('uLp', lp); f4('uLc', lc); f4('uWat', wat); u.uWl && gl.uniform1fv(u.uWl, wl); f4('uHb', trou.bb); f4('uFb', pied.bb); f1('uHon', +!!this.trous); f4('uRb', voie.bb); f1('uRm', 0); f1('uRz', 0); f1('uA2C', +(!mir && T.n > 1)); f1('uRefOn', +eauOn); u.uRes && gl.uniform2f(u.uRes, T.w, T.h); for (const n in UNITE) u[n] && gl.uniform1i(u[n], UNITE[n]);
    if (PL) { f1('uPl', plu); f1('uMo', mou); m4('uAb', abM); f1('uAbR', abR); }
    if (Q > 0) { f1('uSoT', .008*(1+2.5*plu)); m4('uSn', SNP || LVP); f1('uSnR', Rn); f1('uSnOn', +proche); m4('uVPp', VPp || VP); f1('uHist', hist); f1('uPas', nPas()); f1('uNon', +!!ciN); f1('uNk', ciN ? ciN.i/(NT*NT) : 0); u.uNd && gl.uniform4f(u.uNd, ...(ciN ? derive(ciN.c[0]).concat(derive(ciN.c[1])) : [0,0,0,0])); u.uNf && gl.uniform2f(u.uNf, NFp[0], NFp[1]); } };
  const tri = o => { if (o.n) { gl.bindVertexArray(o.vao); gl.drawArrays(gl.TRIANGLES, 0, o.n); } }, ins = o => { if (o.n) { gl.bindVertexArray(o.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, o.v, o.n); } }, met = (u, t) => { gl.activeTexture(gl.TEXTURE0+u); gl.bindTexture(gl.TEXTURE_2D, t); };
  for (const e of S) for (const l of e.o.lots) if (l.tex) { l.t = texture(l.tex); l.pb = cartes(l.tex); if (l.pb && l.t) l.t = l.pb.c; }
  const objets = (p, genre, rt) => { for (const e of G) { if (rt === 1 && !e.o.rte) continue; for (const l of e.o.lots) { if (rt != null && rt !== +!!l.rte) continue; if (p.u.uRte && l.rte) gl.uniform4fv(p.u.uRte, l.rte); if ((genre === 0 && (l.eau || l.verre)) || (genre === 1 && !l.verre) || (genre === 2 && !l.eau)) continue;
    p.u.uMap && met(3, l.t || null); p.u.uTexOn && gl.uniform1f(p.u.uTexOn, +!!l.t); p.u.uCut && gl.uniform1f(p.u.uCut, +(l.cut && !!l.t)); p.u.uVeg && gl.uniform1f(p.u.uVeg, +l.veg); p.u.uGlass && gl.uniform1f(p.u.uGlass, +(genre === 1)); p.u.uMat && gl.uniform4fv(p.u.uMat, matiere(l.t && !l.cut ? l.tex : null)); if (p.u.uPbr) { gl.uniform1f(p.u.uPbr, +!!(l.pb && l.t)); if (l.pb) { met(14, l.pb.nr); met(15, l.pb.rm); } } if (l.cut && !l.t) continue; if (l.m.n) { gl.bindVertexArray(l.m.vao); l.m.ix ? gl.drawElementsInstanced(gl.TRIANGLES, l.m.n, gl.UNSIGNED_INT, 0, e.n) : gl.drawArraysInstanced(gl.TRIANGLES, 0, l.m.n, e.n); } } } };
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); met(0, null); met(2, null); met(6, null); met(1, leafT); met(4, trou.t); met(5, pied.t); met(18, voie.t);
  if (nature()) { gl.activeTexture(gl.TEXTURE24); gl.bindTexture(gl.TEXTURE_2D_ARRAY, nat.t); }
  if (PRA && !praKO && (!PERSO && DEC < 8 || S.some(e => e.o.rte))) { let m = null; try { pre = pre || new PRA.Pre(gl, low); m = pre.matieres(ANI); } catch (e) { praKO = true; console.warn('[ambiance] matières de sol refusées :', String(e && e.message).slice(0, 600)); } if (m) { met(21, acc.t); m.forEach((t, i) => { gl.activeTexture(gl.TEXTURE22+i); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); }); } }
  /* ombres : elles ne dépendent pas de l'œil, on ne les refait que si le soleil ou la scène bouge */
  const cleO = [this.sigV, this.anime, So.d.map(x => x.toFixed(4)), decCle, dernR, S.reduce((n, e) => n+e.o.lots.filter(l => l.t).length, 0)].join('|');
  const batiO = bati.n > 0 && (DEC === 2 || DEC === 3); met(16, null); met(17, null);
  if (cleO !== ombreCle || ++ombreAge > (ombreFixe ? 45 : 1)) { ombreCle = cleO; ombreAge = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, shF); gl.viewport(0, 0, SH, SH); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    gl.clear(gl.DEPTH_BUFFER_BIT); U(P.objD, LVP, false); objets(P.objD, 0); U(P.decD, LVP, false); tri(troncs); tri(pil); if (batiO) tri(bati); U(P.leafD, LVP, false, LV.x, LV.y); ins(feu); if (BV) { U(P.trvD, LVP, false); dessinePlantes(null, 1, 0); met(1, atT); U(P.vegD, LVP, false, LV.x, LV.y); dessinePlantes(P.vegD, 0, 1); if (sap.n) { U(P.sapD, LVP, false, LV.x, LV.y); if (PERSO) gl.uniform1f(P.sapD.u.uDec, 6); met(1, sapT); dessineSapins(sap.pres); } met(1, leafT); } gl.disable(gl.POLYGON_OFFSET_FILL); snCle = ''; }
  if (proche) { const k = ombreFixe ? cleO+'|'+SNP.join() : ''; if (!k || k !== snCle) { snCle = k; gl.bindFramebuffer(gl.FRAMEBUFFER, shNF); gl.viewport(0, 0, SN, SN); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.3, 2); met(7, null); U(P.objD, SNP, false); objets(P.objD, 0); U(P.decD, SNP, false); tri(troncs); tri(pil); if (batiO) tri(bati); U(P.leafD, SNP, false, LV.x, LV.y); ins(feu); if (BV) { U(P.trvD, SNP, false); dessinePlantes(null, 1, 0); met(1, atT); U(P.vegD, SNP, false, LV.x, LV.y); dessinePlantes(P.vegD, 0, 1); if (sap.n) { U(P.sapD, SNP, false, LV.x, LV.y); if (PERSO) gl.uniform1f(P.sapD.u.uDec, 6); met(1, sapT); dessineSapins(sap.pres); } met(1, leafT); } gl.disable(gl.POLYGON_OFFSET_FILL); } }
  if (PL) { const k = this.sigV+dernR+S.reduce((n, e) => n+e.o.lots.filter(l => l.t).length, 0); if (k !== abCle) { abCle = k; met(13, null); gl.bindFramebuffer(gl.FRAMEBUFFER, abF); gl.viewport(0, 0, 2048, 2048); gl.clear(gl.DEPTH_BUFFER_BIT); U(P.objD, abM, false); objets(P.objD, 0); objets(P.objD, 1); } }
  if (Q > 1 || niveau() > 1 && prep && prep.q > 1 && NUA() && prep.n.nua) try { const N = ciels(So, C, (Q > 1 ? P : prep.n).nua); if (Q > 1) ciN = N; } catch (e) { console.warn('[ambiance] nuages en volume refusés :', String(e && e.message).slice(0, 300)); plafond = 1; prep = null; this.pose(1); taille(); }
  if (ciN) { met(11, ciN.c[0].t); met(12, ciN.c[1].t); }
  if (PL) met(13, abT); met(0, shT); if (Q > 0) { met(16, shT); met(17, shN); gl.bindSampler(16, brute); gl.bindSampler(17, brute); met(7, shN); met(8, T.sc.dz); met(9, T.sc.t); met(10, T.g1.t); }
  const A2C = on => on && T.n > 1 ? gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE) : gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  /* sol tiré deux fois s'il couvre une voirie : hors du masque comme avant, dedans aux mêmes pixels avec la profondeur d'un plan abaissé (z += -B·p/(h+p), B : z projeté de l'œil) */
  const hSol = eye[1]+.03, zSol = voieP && hSol > .02 ? -(VP[2]*eye[0]+VP[6]*eye[1]+VP[10]*eye[2]+VP[14])*voieP/(hSol+voieP) : 0;
  const terre = (p, mir, f) => { const u = p.u; if (mir || !(zSol > 0) || !u.uRm || !u.uRz) return f(); gl.uniform1f(u.uRm, 1); f(); gl.uniform1f(u.uRm, 2); gl.uniform1f(u.uRz, zSol); f(); gl.uniform1f(u.uRm, 0); gl.uniform1f(u.uRz, 0); };
  const lieP = () => DV.lie(met, 3, 19, 20), solP = mir => { const p = progP('dec'); if (!p) return; U(p, VP, mir); lieP(); terre(p, mir, () => DV.sol(p, { eye, VP, cen: CEN, mir, wy, fin: (low || Q === 0 ? .012 : .006)*(mir ? 2.5 : 1) })); };
  const monde = mir => { batA = batF; const pT = !mir && DEC === 4 && !PERSO ? progR('touffe') : null; // touffes de dune en vrais brins
     const pr = S.some(e => e.o.rte) ? progR('route') : null, pS = PERSO || DEC > 7 ? null : progR('sol'), pB = PERSO || !PRA || !PRA.GENRES[DEC] ? null : progR('brin'), pra = pS && (pB || DEC === 3), solNu = () => { if (mont.n) { gl.bindVertexArray(mont.vao); gl.drawElements(gl.TRIANGLES, mont.n, gl.UNSIGNED_INT, 0); } else tri(sol); }; U(P.obj, VP, mir); A2C(!mir); objets(P.obj, 0, pr ? 0 : null); A2C(false); if (pr) { U(pr, VP, mir); objets(pr, 0, 1); } if (DEC === 8 && !mir) { U(P.ville, VP, false); gl.uniform4fv(P.ville.u.uClip, clip ? [clip[0]-1, clip[1]-1, clip[2]+1, clip[3]+1] : [1e9,1e9,1e9,1e9]); gl.uniform1f(P.ville.u.uPort, window.BPO_ville.portee); V3.dessine(P.ville); } const qu = DEC === 2 || DEC === 3 ? [pra ? pS : PRA && !praKO ? null : progPart(rues, () => variante('RUE')), progPart(bats, () => FS_BAT)] : null; if (PERSO) solP(mir); if (pra && !qu) { U(pS, VP, mir); if (mont.n) met(3, relT); terre(pS, mir, solNu); } U(P.dec, VP, mir); if (mont.n) met(3, relT); if (!PERSO && !pra) terre(P.dec, mir, () => { if (mont.n) { gl.bindVertexArray(mont.vao); gl.drawElements(gl.TRIANGLES, mont.n, gl.UNSIGNED_INT, 0); } else if (DEC !== 8 && !qu) tri(sol); }); tri(troncs); tri(pil); if (qu) { if (qu[0]) U(qu[0], VP, mir); terre(qu[0] || P.dec, mir, () => tri(sol)); if (qu[1]) U(qu[1], VP, mir); else if (qu[0]) U(P.dec, VP, mir); } if (DEC === 8) terre(P.dec, mir, () => tri(bati)); else if (mir) tri(bati); else dessineBati((qu && qu[1] || P.dec).u); if (DEC === 4 && !mir) { U(P.mer, VP, false); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); dessineNappe(P.mer.u, eye, [-V.z[0],-V.z[1],-V.z[2]], asp); gl.disable(gl.BLEND); } U(P.leaf, VP, mir); A2C(!mir); ins(feu); A2C(false); if (BV) { U(P.trv, VP, mir); dessinePlantes(null, 1, 0); met(1, atT); U(P.veg, VP, mir); A2C(!mir); sansOyat = !!(pT && pra && pB); dessinePlantes(P.veg, 0, mir ? 2 : 0); sansOyat = false; if (sap.n) { const p = PERSO && progP('sap') || P.sap; U(p, VP, mir); met(3, relT); if (PERSO) { lieP(); gl.uniform1f(p.u.uDec, 6); } met(1, sapT); dessineSapins(sap.n); } A2C(false); met(1, leafT); } if (!mir && pra && pB) { U(pB, VP, false); if (mont.n) met(3, relT); pre.herbe(pB, eye, VP, Q, relief, nSol, horsHerbe, Math.max(.5, this.ech)); if (pT) { U(pT, VP, false); for (const p of protos.values()) if (p.dec && p.l.length && p.m.cle.startsWith('oyat')) pre.touffes(pT, p.l, eye, VP, relief, Math.max(.5, this.ech)); } } else if (!mir && DEC !== 3 && DEC < 8) { const p = PERSO ? progP('blade') : P.blade; if (p) { U(p, VP, false); if (PERSO) lieP(); dessineHerbe(p); } } U(P.sky, VP, false); if (mir) gl.uniform1f(P.sky.u.uMirror, 1); gl.bindVertexArray(vide); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  if ((eauOn || lacP) && !sous) { gl.bindFramebuffer(gl.FRAMEBUFFER, T.rf.f); gl.viewport(0, 0, T.rf.w, T.rf.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); monde(true); }
  const resout = fin => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.sc.f); gl.blitFramebuffer(0, 0, T.w, T.h, 0, 0, T.w, T.h, gl.COLOR_BUFFER_BIT | (T.sc.dz && fin ? gl.DEPTH_BUFFER_BIT : 0), gl.NEAREST); };
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms.f); gl.viewport(0, 0, T.w, T.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); monde(false);
  if (sous && !sous[2]) { if (DEC === 4 && !PERSO) { const p = progFond('posi', VS_POSI, FS_POSI), n = low ? 90 : [110, 150, 190][Q]; if (p) { U(p, VP, false); gl.uniform2f(p.u.uGr, n, low ? .19 : .145); gl.bindVertexArray(vide); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 12, n*n); } }
    const p = progFond('susp', VS_SUSP, FS_SUSP); if (p) { U(p, VP, false); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.bindVertexArray(vide); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, low ? 500 : 1100); gl.depthMask(true); gl.disable(gl.BLEND); } }
  if (eauOn) { resout(); gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms.f); met(2, T.rf.t); met(6, T.sc.t); U(P.eau, VP, false); objets(P.eau, 2); met(6, null); }
  if (PERSO && DV.eaux()) { const p = progP('lac'); if (p) { resout(); gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms.f); met(2, T.rf.t); met(6, T.sc.t); U(p, VP, false); lieP(); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); DV.eau(p, { VP, cen: CEN, reflet: lacP }); gl.disable(gl.BLEND); met(6, null); } }
  if (DEC === 4 && !PERSO || PERSO) { const F = G.filter(g => g.o.lots.some(l => l.t && POISSON.test(l.tex || ''))), p = F.length ? progNage() : null; if (p) { U(p, VP, false); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.uniform1f(p.u.uMerP, +!PERSO); for (const g of F) { const s = S.find(e => e.o === g.o), n = !s ? null : PERSO ? PERSO.niveau(s.m[12]-CEN[0], s.m[14]-CEN[1]) : MERY; if (n == null) continue; gl.uniform1f(p.u.uNiv, n); for (const l of g.o.lots) if (l.t && l.m.n && POISSON.test(l.tex || '')) { met(3, l.t); gl.bindVertexArray(l.m.vao); l.m.ix ? gl.drawElementsInstanced(gl.TRIANGLES, l.m.n, gl.UNSIGNED_INT, 0, g.n) : gl.drawArraysInstanced(gl.TRIANGLES, 0, l.m.n, g.n); } } gl.depthMask(true); gl.disable(gl.BLEND); } }
  /* feux (bpo-feu.js), après les vitrages : un vitrage situé derrière une flamme ne la voile pas */
  const brule = () => { const L = feux; if (!L.length || sous) return; const p = progFond('feu', LIB+FEU().VS, LIB+FEU().FS); if (!p) return; vueFeu = vueFeu || new (FEU().Vue)(gl, low); const n = vueFeu.remplit(L, { eye, X: V.x, Y: V.y, Z: V.z, pt: 1.03*KF/T.h, t: ft, vent: V1*.5, low, calme: calme && !st.anime }); if (!n) return;
    U(p, VP, false); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); vueFeu.dessine(n); gl.depthMask(true); gl.disable(gl.BLEND); };
  U(P.obj, VP, false); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); objets(P.obj, 1); if (PL && plu > .01 && !sous) { U(P.goutte, VP, false); gl.bindVertexArray(vide); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, low ? 3000 : 9000); } gl.depthMask(true); gl.disable(gl.BLEND); if (feux.length) brule();
  const phL = C.lamp > .02 && enScene() && window.BPO_phares ? BPO_phares.liste(S, mul, eye) : []; window.BPO_phares && BPO_phares.nuit(C.lamp);
  const phU = (p, L) => { const v = { uPa: [], uPd: [], uPc: [], uPr: [], uPs: [] }; for (let i = 0; i < PHN; i++) { const e = L[i], z = [0,0,0,0]; v.uPa.push(...(e ? [...e.a, e.g] : z)); v.uPd.push(...(e ? [...e.d, Math.min(1, Math.max(0, (160-e.l)/40))] : z)); v.uPc.push(...(e ? [...e.c, 0] : z)); v.uPr.push(...(e ? [...e.r, e.k] : z)); v.uPs.push(...(e ? [...e.sol, 0] : z)); } for (const n in v) p.u[n] && gl.uniform4fv(p.u[n], new Float32Array(v[n])); gl.uniform1i(p.u.uPn, Math.min(PHN, L.length)); };
  if (phL.length) { const p = !(Q > 0) && progPhare(0), q = progPhare(1); gl.enable(gl.BLEND); gl.depthMask(false); gl.bindVertexArray(vide);
    if (p) { U(p, VP, false); phU(p, phL); gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE, gl.ZERO, gl.ONE); const L = phL.slice(0, PHN);
      if (L.every(e => Math.abs(e.d[1]) < .02)) { const N = []; for (const e of L) { const y = e.sol[1]; let n = N.find(n => Math.abs(n.y-y) < .2); n || N.push(n = { y, b: [1e9, 1e9, -1e9, -1e9] }); n.y = Math.max(n.y, y); for (const v of [-6, 26]) for (const s of [-24, 24]) { const x = e.sol[0]+e.d[0]*v+e.c[0]*s, z = e.sol[2]+e.d[2]*v+e.c[2]*s; n.b = [Math.min(n.b[0], x), Math.min(n.b[1], z), Math.max(n.b[2], x), Math.max(n.b[3], z)]; } }
        gl.uniform1f(p.u.uPla, 2); for (const n of N) { gl.uniform4f(p.u.uPn4, ...n.b); gl.uniform1f(p.u.uPy, n.y+.05); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }
      else { gl.uniform1f(p.u.uPla, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, L.length); } }
    if (q) { U(q, VP, false); const P4 = [], C4 = []; for (const e of phL) { if (P4.length > 240) break; const x = eye.map((c, i) => c-e.a[i]), k = (x[0]*e.d[0]+x[1]*e.d[1]+x[2]*e.d[2])/(Math.hypot(...x)||1), av = ss(-.02, .55, k)*(.35+.65*Math.pow(Math.max(0, k), 6)), ar = ss(-.02, .45, -k); for (const s of e.g > .01 ? [1, -1] : [0]) if (av > .01) { P4.push(...e.a.map((c, i) => c+e.c[i]*e.g*s), .62); C4.push(1, .93, .80, av); } for (const s of e.k > .01 ? [1, -1] : [0]) if (ar > .01) { P4.push(...e.r.map((c, i) => c+e.c[i]*e.k*s), .34); C4.push(1, .045, .02, ar*.55); } }
      const n = Math.min(64, P4.length/4); if (n) { gl.uniform4fv(q.u.uFp, new Float32Array(P4.slice(0, 256))); gl.uniform4fv(q.u.uFc, new Float32Array(C4.slice(0, 256))); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); } }
    gl.depthMask(true); gl.disable(gl.BLEND); }
  resout(true);
  gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(vide); // halo, rayons, étalonnage
  if (phL.length && Q > 0) { const p = progPhare(0); if (p) { if (phP.t !== T.sc.t) { phP.f && gl.deleteFramebuffer(phP.f); phP.t = T.sc.t; phP.f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, phP.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T.sc.t, 0); } gl.bindFramebuffer(gl.FRAMEBUFFER, phP.f); gl.viewport(0, 0, T.w, T.h); U(p, VP, false); met(9, null); met(6, null); met(8, T.sc.dz); gl.uniform1f(p.u.uPla, 0); phU(p, phL); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE, gl.ZERO, gl.ONE); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); } }
  const pass = (p, src, dst, o = {}) => { gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null); gl.viewport(0, 0, dst ? dst.w : T.w, dst ? dst.h : T.h); [src.t, o.b, o.d].forEach((x, i) => { met(i, x || null); const l = p.u['abd'[i]]; l && gl.uniform1i(l, i); });
    p.u.px && gl.uniform2f(p.u.px, 1/src.w, 1/src.h); p.u.ex && gl.uniform1f(p.u.ex, C.ex); p.u.k && gl.uniform1f(p.u.k, o.k ?? 1); p.u.sp && gl.uniform2fv(p.u.sp, o.sp || [0,0]); p.u.tm && gl.uniform1f(p.u.tm, calme ? 0 : t % 10); if (p === P.fin) { gl.uniform1f(p.u.uS9, +(DEC > 8 && !PERSO)); const e = etal(); gl.uniform1f(p.u.uF, PELL[st.et] || 0); gl.uniform4f(p.u.uE0, ...(e ? e.g : [1,1,1]), +!!e); if (e) { gl.uniform1f(p.u.uEx, e.x); gl.uniform4f(p.u.uE1, ...e.om, e.s); gl.uniform4f(p.u.uE2, ...e.ha, e.c); } } gl.drawArrays(gl.TRIANGLES, 0, 3); }, B = T.bl;
  /* occlusion et rebond, à demi-taille, pour l'image suivante */
  if (Q > 0) { VPp = VP; NFp = [zN, zF]; hist = 1; met(8, T.sc.dz); met(9, T.sc.t); gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, null); const g = P.gi, f = P.flou, plein = (p, d) => { gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    gl.useProgram(g.p); gl.uniform1i(g.u.uDep, 8); g.u.uPrev && gl.uniform1i(g.u.uPrev, 9); gl.uniformMatrix4fv(g.u.uIVP, false, IVP); gl.uniformMatrix4fv(g.u.uVPp, false, VP); gl.uniform3fv(g.u.uEye, eye); g.u.uNf && gl.uniform2f(g.u.uNf, zN, zF); gl.uniform2f(g.u.uRes, T.w, T.h); gl.uniform1f(g.u.uPas, nPas()); plein(g, T.g1);
    gl.useProgram(f.p); gl.uniform1i(f.u.a, 0); gl.uniform1i(f.u.uDep, 8); gl.uniform2f(f.u.uNf, zN, zF); for (const [s, d, x, y] of [[T.g1, T.g2, 1, 0], [T.g2, T.g1, 0, 1]]) { met(0, s.t); gl.uniform2f(f.u.sp, x/s.w, y/s.h); plein(f, d); } }
  /* profondeur de champ, d'après l'image nette : T.sc reste intact pour l'image suivante */
  let IMG = T.sc; NFd = [zN, zF]; if (LENT0 && T.fl) { const N = low ? 30 : [44, 60, 84][Q], p1 = progFond('fl1', VS_FULL, FS_FL1), p2 = progFond('fl2'+N, VS_FULL, FS_FL2(N, false)), p3 = progFond('fl3'+N, VS_FULL, FS_FL2(N, true)), p4 = progFond('fl4', VS_FULL, FS_FL3), p5 = progFond('flt', VS_FULL, FS_FLT); if (p1 && p2 && p3 && p4 && p5) {
    const k = LENT0.a*T.h/(4*Math.tan(FV/2)), L3 = [k, 1/LENT0.s, T.h*.025], va = (p, dst, src, b, d) => { gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, dst.w, dst.h); met(0, src.t); met(1, b ? b.t : null); met(2, d ? d.t : null); met(8, T.sc.dz); const u = p.u; for (const [n, i] of [['a', 0], ['b', 1], ['d', 2], ['uDep', 8]]) u[n] && gl.uniform1i(u[n], i); u.px && gl.uniform2f(u.px, 1/T.d1.w, 1/T.d1.h); u.uNf && gl.uniform2f(u.uNf, zN, zF); u.uLe && gl.uniform3fv(u.uLe, L3); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    va(p1, T.d1, T.sc); va(p2, T.d2, T.d1); va(p5, T.d4, T.d1); va(p3, T.d3, T.d1, T.d4); va(p4, T.df, T.sc, T.d2, T.d3); IMG = T.df; } }
  pass(P.bright, IMG, B[0]); for (let i = 1; i < B.length; i++) pass(P.down, B[i-1], B[i]);
  const sR = sous ? v3.norm([So.d[0]*.75, Math.sqrt(Math.max(.1, 1-.5625*(So.d[0]**2+So.d[2]**2))), So.d[2]*.75]) : So.d, q = v3.add(eye, sR, 1000), W = VP[3]*q[0]+VP[7]*q[1]+VP[11]*q[2]+VP[15], sx = (VP[0]*q[0]+VP[4]*q[1]+VP[8]*q[2]+VP[12])/W*.5+.5, sy = (VP[1]*q[0]+VP[5]*q[1]+VP[9]*q[2]+VP[13])/W*.5+.5, off = Math.max(Math.abs(sx-.5), Math.abs(sy-.5));
  pass(P.rays, B[Math.min(1, B.length-1)], T.ra, { sp: [sx, sy], k: W > 0 ? Math.max(0, 1-Math.max(0, off-.4)*1.7)*Math.min(1, Math.max(0, (So.el+9)/6)) /* pas de rayons d'un soleil couché */ : 0 });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = B.length-1; i > 0; i--) pass(P.up, B[i], B[i-1], { k: .8 }); gl.disable(gl.BLEND); pass(P.fin, IMG, null, { b: B[0].t, d: T.ra.t }); };
/* profondeur, le long du regard, de ce que montre la vue en (u, v) compté du haut à gauche ; null si l'image n'en a pas gardé */
let NFd = [1, 2], sonde = null;
this.profondeur = (u, v) => { if (!T || !T.sc.dz) return null; const p = sonde || (sonde = prog(VS_FULL, LIBF+`uniform vec2 uUv;void main(){o=vec4(loin(textureLod(uDep,uUv,0.).r));}`)), c = cible(1, 1), r = new Float32Array(4);
  gl.useProgram(p.p); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.viewport(0, 0, 1, 1); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, T.sc.dz); gl.uniform1i(p.u.uDep, 8); gl.uniform2f(p.u.uNf, ...NFd); gl.uniform2f(p.u.uUv, u, 1-v); gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.bindVertexArray(vide); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, r); gl.bindFramebuffer(gl.FRAMEBUFFER, null); libere(c); return r[0] > 0 ? r[0] : null; };
this.perdu = () => gl.isContextLost();
this.ligne = it => { const e = S.find(e => e.it === it); return e && e.fl ? Math.round(ras(e)*100)/100 : null; };
this.flotteurs = () => S.filter(e => e.fl && e.mh).map(e => { const p = tf(e.mh, [(e.o.bb[0]+e.o.bb[3])/2, e.o.bb[1], (e.o.bb[2]+e.o.bb[5])/2]); return { nom: e.it.name, quille: p[1]-MERY, gite: Math.acos(Math.min(1, e.dl[5]))/RAD }; });
this.bilan = () => ({ objets: S.length, geometries: new Set(S.map(e => e.o)).size, sommets: [...new Set(S.map(e => e.o))].reduce((n, o) => n+o.lots.reduce((a, l) => a+l.m.n, 0), 0), lectures: nLu, niveau: Q, plafond, attend: !!prep || batA, pluie: PL, prairie: PRA && !praKO && pre ? pre.bilan : null, pbr: Object.keys(pbrs).filter(k => pbrs[k].n === 3) });
/* mêmes images pour le rendu photo, en 512 ; à attendre avant d'extraire la scène */
this.natureCharge = natureCharge; this.nature = () => { if (!nat.im || nat.im.length < natureIm.length) return null; if (!nat.px) nat.px = nat.im.map(im => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 512, 512); return { data: g.getImageData(0, 0, 512, 512).data, w: 512, h: 512 }; }); return nat.px; };
this.matiere = k => { if (!Q) return null; const pb = cartes(k); if (pb) { if (!pb.px) { const lis = im => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 512, 512); return { data: g.getImageData(0, 0, 512, 512).data, w: 512, h: 512 }; }; pb.px = { n: lis(pb.inr), r: lis(pb.irm) }; } return pb.px; } const v = matiere(k); return v[3] ? v : null; };
/* ---- pour le rendu photo (bpo-render-hook.js) : ce que montre la vue, en données. Les plantes effacées devant l'œil le restent. ---- */
this.ciel = el => couvert(ciel(el), plu);
/* bâtiments à effacer, chacun en entier : ceux qui cachent le projet quand on le regarde de loin, et celui où se trouve l'œil.
   Un bâtiment cache le projet s'il coupe la ligne de l'œil à l'un des points du projet. La vue et le rendu photo lisent le même choix. */
function coupe1(b, p, q) { let t0 = 0, t1 = 1; for (let k = 0; k < 3; k++) { const d = q[k]-p[k]; if (Math.abs(d) < 1e-6) { if (p[k] < b[k] || p[k] > b[k+3]) return false; continue; } const u = (b[k]-p[k])/d, v = (b[k+3]-p[k])/d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); if (t0 > t1) return false; } return true; }
function gene(G, K, eye) { const loin = K.r*Math.sin(K.ph) > R+19, vus = []; if (loin) { let h = 3; for (const e of S) { const q = e.o.bb; if (q[0] <= q[3]) h = Math.max(h, tf(e.m, [0, q[4], 0])[1]); } for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const y of i || j ? [.3] : [.3, h/2, h]) vus.push([ombC[0]+i*(R*.7+3), y, ombC[1]+j*(R*.7+3)]); }
  return G.map(g => { const b = g.b, m = .6; return (eye[0] > b[0]-m && eye[0] < b[3]+m && eye[1] > b[1]-m && eye[1] < b[4]+m && eye[2] > b[2]-m && eye[2] < b[5]+m) || vus.some(q => coupe1(b, eye, q)); }); }
/* bâtiments restés entiers d'un trait, puis ceux en cours de fondu */
function dessineBati(u) { let a = 0; const va = (d, n) => { if (n > 0) gl.drawArrays(gl.TRIANGLES, d, n); }; if (!bati.n) return; gl.bindVertexArray(bati.vao); for (const g of batG) if (g.f > 0) { va(a, g.a-a); a = g.a+g.n; } va(a, bati.n-a);
  for (const g of batG) if (g.f > 0 && g.f < 1) { gl.uniform1f(u.uBat, g.f); va(g.a, g.n); } gl.uniform1f(u.uBat, 0); }
this.rendu = () => { this.lit(); hVu = heure(); this.image(performance.now()/1000, .01, true); const stu = DEC > 8 && !PERSO; plu = stu ? 0 : st.pluie/100; mou = stu ? 0 : Math.max(st.mouille/100, Math.min(1, st.pluie/45)); /* le réglage, pas le fondu de la vue */ const So = stu ? so9(this.soleil(heure())) : this.soleil(heure()), K = WGL.cam, tg = [K.tx||0, K.ty||0, K.tz||0];
  seed = 7; const rd = DEC === 4 ? RD : R, pl = DEC > 8 ? { trunks: new Mesh(), leaves: [] } : plantes(low, CEN, rd, false), d = BV ? peuple(DEC, rd) : { B: new Mesh() }, t = new Mesh(), foretP = []; if (DEC === 4 && mont.n) { const [o, e] = versants(), D = t.d = new Float32Array(e.length*11); for (let i = 0; i < e.length; i++) D.set(o.subarray(e[i]*11, e[i]*11+11), i*11); } else if (mont.n) { /* versants : la couleur du triangle porte l'ombre du relief, que le moteur photo ne calcule pas */
    const [o, e] = versants(), D = t.d = new Float32Array(e.length*11); for (let i = 0; i < e.length; i += 3) { const q = [0,1,2].map(k => e[i+k]*11), m = k => (o[q[0]+k]+o[q[1]+k]+o[q[2]+k])/3, om = Math.pow(ombreM(m(0), m(1)+.5, m(2), So.d), 1/2.2); for (let k = 0; k < 3; k++) { D.set(o.subarray(q[k], q[k]+11), (i+k)*11); D[(i+k)*11+6] = om; } }
    if (BV) for (let v = 0; v < 4; v++) { const m = BV.modele('epicea', v, 'ete', 1, 0), l = [[], []], l0 = []; for (let i = 0; i < sap.fixe.length; i += 6) if (sap.fixe[i+4] === v) { const s = sap.fixe.subarray(i, i+6), a = s[5]*3.2, A = sapA.get(i); if (A) { l0.push([s[0], s[1], s[2], s[3], A[0], A[1], s[3]]); continue; } l[+(ombreM(s[0], s[1]+s[3]*.6, s[2], So.d) < .5)].push([s[0], s[1], s[2], s[3], Math.cos(a), Math.sin(a), s[3]]); }
      if (l0.length) foretP.push({ cartes: m.cartes, tronc: m.tronc, entier: m.entier, l: l0 }); l.forEach((L, k) => { if (L.length) foretP.push({ /* trois rameaux dressés, l'un dans l'autre : de loin, un épicéa */ cartes: [[.50, .50, 0], [.40, .40, .5], [.62, .38, -.5]].map(([y, t, i], q) => { const c = m.cartes[q*7].slice(); c[0] = i*.03; c[1] = y; c[2] = -i*.03; c[3] = t; c[4] = i*.10; c[5] = 1; c[6] = i*.06; if (k) for (let q = 8; q < 11; q++) c[q] *= .62; c[11] = 7.8; return c; }), tronc: [], entier: 2, l: L }); }); }
  } else if (!PERSO) { terrain(t); if (stu) { /* les murs vus de dos ne cachent pas le plateau */ const g = [], D = t.d, o = [tg[0]+K.r*Math.sin(K.ph)*Math.sin(K.th), tg[1]+K.r*Math.cos(K.ph), tg[2]+K.r*Math.sin(K.ph)*Math.cos(K.th)]; for (let i = 0; i < D.length; i += 33) if ((o[0]-D[i])*D[i+3]+(o[1]-D[i+1])*D[i+4]+(o[2]-D[i+2])*D[i+5] > 0) for (let j = 0; j < 33; j++) g.push(D[i+j]); t.d = g; } } if ((DEC === 6 || PERSO) && BV) { const n = sap.fixe.length/6, ox = tg[0]+K.r*Math.sin(K.ph)*Math.sin(K.th), oz = tg[2]+K.r*Math.sin(K.ph)*Math.cos(K.th), loinDe = i => { const x = sap.fixe[i]-ox, z = sap.fixe[i+2]-oz, d = Math.hypot(x, z); return PERSO && d > 60 && x*(tg[0]-ox)+z*(tg[2]-oz) < d*Math.hypot(tg[0]-ox, tg[2]-oz)*.5 ? d*6 : d; }, I = PERSO ? Array.from({ length: n }, (_, i) => [i*6, loinDe(i*6)]).sort((p, q) => p[1]-q[1]).slice(0, 14000).map(e => e[0]) : Array.from({ length: n }, (_, i) => i*6).sort((p, q) => Math.hypot(sap.fixe[p]-ox, sap.fixe[p+2]-oz)-Math.hypot(sap.fixe[q]-ox, sap.fixe[q+2]-oz)).slice(0, 5200), pres = PERSO ? I.slice(0, 170).filter(i => loinDe(i) < 170).length : 0;
    FORET.forEach((e, v) => { const m = BV.modele(e, v+1, 'ete', 1, 0), pris = I => I.filter(i => sap.fixe[i+4] === v).map(i => { const s = sap.fixe.subarray(i, i+6), a = s[5]*3.2, A = sapA.get(i) || [Math.cos(a), Math.sin(a)]; return [s[0], s[1], s[2], s[3], A[0], A[1], s[3]]; }), l0 = pris(PERSO ? I.slice(0, pres) : I.filter(i => sapA.has(i))), l = pris(PERSO ? I.slice(pres, 4500) : I.filter(i => !sapA.has(i))), l2 = PERSO ? pris(I.slice(4500)) : []; if (l0.length) foretP.push({ cartes: m.cartes, tronc: m.tronc, entier: m.entier, l: l0 }); if (!l.length && !l2.length) return; const T = [], q = [0,1,2,3].map(j => [Math.cos(j*2.0944), Math.sin(j*2.0944)]), ec = m.tronc.slice(6, 9); for (let j = 0; j < 3; j++) for (const [k, y] of [[j,-.02],[j+1,-.02],[j+1,.6],[j,-.02],[j+1,.6],[j,.6]]) T.push(q[k][0]*.012, y, q[k][1]*.012, q[k][0], 0, q[k][1], ...ec, m.tronc[9], .8);
      foretP.push({ cartes: v === 3 ? [[.50, .50, 0], [.40, .40, .5]].map(([y, t, i], q) => { const c = m.cartes[q*7].slice(); c[0] = i*.03; c[1] = y; c[2] = -i*.03; c[3] = t; c[4] = i*.10; c[5] = 1; c[6] = i*.06; c[11] = 7.8; return c; }) : m.cartes.slice(0, 15).map(c => { c = c.slice(); c[3] *= 3.4; return c; }), tronc: T, entier: 2, l }); if (l2.length) { const P = foretP[foretP.length-1]; foretP.push({ cartes: v === 3 ? P.cartes : P.cartes.filter((c, i) => i%3 === 0).map(c => { c = c.slice(); c[3] *= 1.55; return c; }), tronc: [], entier: 2, l: l2 }); } }); }
  if (DEC === 4 && BV) COTE.forEach((e, v) => { const m = BV.modele(e, v+1, 'ete', 1, 0), l = [], l0 = []; for (let i = 0; i < sap.fixe.length; i += 6) if (sap.fixe[i+4] === v) { const A = sapA.get(i); if (i >= 6*5200 && !A) continue; const s = sap.fixe.subarray(i, i+6), a = s[5]*3.2, h = s[3]*(v === 3 ? LENT : 1); if (A) l0.push([s[0], s[1], s[2], h, A[0], A[1], h]); else l.push([s[0], s[1], s[2], h, Math.cos(a), Math.sin(a), h]); } if (l0.length) foretP.push({ cartes: m.cartes, tronc: m.tronc, entier: m.entier, l: l0 }); /* entre l'arbre complet et la touffe lointaine : ses branches, et assez de feuillage pour ne pas finir en bâton */ { const ox = tg[0]+K.r*Math.sin(K.ph)*Math.sin(K.th), oz = tg[2]+K.r*Math.sin(K.ph)*Math.cos(K.th), D = a => Math.hypot(a[0]-ox, a[2]-oz); l.sort((a, b) => D(a)-D(b)); const l1 = l.splice(0, 70); if (l1.length) foretP.push({ cartes: m.cartes.slice(0, 120).map(c => { c = c.slice(); c[3] *= v === 3 ? 1.9 : 2.1; c[11] = 8+c[11]%1; return c; }), tronc: m.tronc, entier: 2, l: l1 }); } if (!l.length) return;
    const T = [], q = [0,1,2,3].map(j => [Math.cos(j*2.0944), Math.sin(j*2.0944)]); if (v < 3) for (let j = 0; j < 3; j++) for (const [k, y] of [[j,-.02],[j+1,-.02],[j+1,.85],[j,-.02],[j+1,.85],[j,.85]]) T.push(q[k][0]*.014, y, q[k][1]*.014, q[k][0], 0, q[k][1], .44, .34, .27, 6.1, .8);
    foretP.push({ cartes: m.cartes.slice(0, 30).map(c => { c = c.slice(); c[3] *= v === 3 ? 3.0 : 3.9; c[11] = 8+c[11]%1; /* feuillage le plus couvrant : au loin, seule la masse compte */ return c; }), tronc: T, entier: 2, l }); });
  const mv = DEC === 4 ? nappeJ([tg[0]+K.r*Math.sin(K.ph)*Math.sin(K.th), tg[1]+K.r*Math.cos(K.ph), tg[2]+K.r*Math.sin(K.ph)*Math.cos(K.th)], calme && !st.anime ? .2 : st.eau/100) : [];
  let entiers = d.B.d; const effaces = []; { const c = gene(d.B.g || [], K, [tg[0]+K.r*Math.sin(K.ph)*Math.sin(K.th), tg[1]+K.r*Math.cos(K.ph), tg[2]+K.r*Math.sin(K.ph)*Math.cos(K.th)]); if (c.some(x => x)) { const D = d.B.d, garde = []; let a = 0; const met = (L, i, j) => { for (; i < j; i++) L.push(D[i]); }; d.B.g.forEach((g, i) => { if (!c[i]) return; met(garde, a, g.a*11); met(effaces, g.a*11, (g.a+g.n)*11); a = (g.a+g.n)*11; }); met(garde, a, D.length); entiers = garde; } }
  return { nuages: plu > .05 || stu ? null : carteNuages(), pluie: plu, mouille: mou, vent: calme && !st.anime ? 0 : st.vent/100*(.7+st.vent/50), etal: etal(), pell: PELL[st.et] || 0, dir: So.d, el: So.el, ciel: stu ? LUM9 : couvert(ciel(So.el), plu), dec: DEC, cen: CEN.slice(), effaces: effaces.length ? effaces : null, flat: FLAT, R, tv, te, eau: calme && !st.anime ? .2 : st.eau/100, mailles: [t.d, pl.trunks.d, entiers].concat(DEC === 4 ? [pilotis()] : []), flotte: new Map(S.filter(e => e.fl && e.dl).map(e => [e.it, e.dl])), mer: mv, mousse: DEC === 4 && VAGUES.length + S.filter(e => e.fl).length ? mousse(calme && !st.anime ? .2 : st.eau/100) : null, feu: DEC === 0 || DEC === 1 || DEC === 7 ? pl.leaves : [],
    plantes: [...protos.values()].filter(p => p.l.length).map(p => ({ cartes: p.m.cartes, tronc: p.m.tronc, loin: p.m.loin, entier: p.m.entier, oyat: p.dec && p.m.cle.startsWith('oyat'), l: p.l.filter(a => !(a[7] && a[7][5] != null && a[7][5] <= .5)).map(a => a.slice(0, 7)) })).concat(foretP), relief5: mont.n > 0 && DEC === 5, perso: PERSO ? DV.photo({ eye: [tg[0]+K.r*Math.sin(K.ph)*Math.sin(K.th), tg[1]+K.r*Math.cos(K.ph), tg[2]+K.r*Math.sin(K.ph)*Math.cos(K.th)], cen: CEN, ombre: (x, y, z) => ombreM(x, y, z, So.d), fbmJ }) : null, herbe: PERSO ? (x, z) => DV.herbe(x-CEN[0], z-CEN[1], fbmJ) : null, loin: PERSO ? (y => ss(35, 420, y))(tg[1]+K.r*Math.cos(K.ph)-altM(Math.max(-1700, Math.min(1700, tg[0]+K.r*Math.sin(K.ph)*Math.sin(K.th)-CEN[0]))+CEN[0], Math.max(-1700, Math.min(1700, tg[2]+K.r*Math.sin(K.ph)*Math.cos(K.th)-CEN[1]))+CEN[1])) : 0,
    pied: pied, acc: acc, low, prairie: PRA && !praKO ? PRA : null, trou: this.trous ? trou : null, oeil: [tg[0]+K.r*Math.sin(K.ph)*Math.sin(K.th), tg[1]+K.r*Math.cos(K.ph), tg[2]+K.r*Math.sin(K.ph)*Math.cos(K.th)], cible: tg, relief, cote, vn, nappes: NAPPES.map(([n, a, b]) => [Math.min(brins.n, n[1]), a, b]), brins: (g => { const o = herbes(brins.n); seed = g; return o; })(seed) }; };
}

/* ---- branchement dans l'application ---- */
let film = null; // film en cours (bpo-film.js) : sa taille et son heure remplacent celles de la page
let cv = null, mot = null, mort = false, bar = null, appui = false, vu = false, sale = true, av = 0, tLit = 0, tMvt = 0, camS = '', cumul = 0, nb = 0, une = 0;
const $ = i => document.getElementById(i);
function possible() { try { return !mort && (enScene() || (MODE === 'vegetation' && window.BPO_vegetation) || feuSeul()) && WGL.gActive && WGL.ready && !WGL.txActive && !ORTHO && !(typeof RENDER !== 'undefined' && (RENDER === 'wire' || RENDER === 'hidden')) && !(typeof SITE !== 'undefined' && SITE.on && SITE.show !== 0 && !edite()); } catch (e) { return false; } }
/* ---- APPAREIL PHOTO (02/01/2027, AL : « en dessous de l'heure, comme dans le rendu photo ») : mêmes réglages que le rendu (BPO_photo) ---- */
const PHO = () => window.BPO_photo, photoIci = () => !!PHO() && MODE === 'scene', FOY = d => .3*Math.pow(1000, d/100), YOF = d => Math.max(0, Math.min(100, 100*Math.log(d/.3)/Math.log(1000)));
const metres = d => d >= 400 ? '∞' : d.toLocaleString(typeof LANG === 'undefined' ? 'fr' : LANG, { maximumFractionDigits: d < 10 ? 1 : 0, minimumFractionDigits: d < 10 ? 1 : 0 })+' m';
function blocPhoto(bt) { const b = document.createElement('div'), H = low ? 44 : 30, lg = 'display:flex;align-items:center;gap:6px;font-weight:600;', se = `min-width:0;flex:1;height:${low ? 44 : 34}px;font:600 14px system-ui;border-radius:8px;border:1px solid #3a4150;background:#242a33;color:#e8e9ec;padding:0 8px`, cu = `width:100%;height:${low ? 40 : 26}px;margin:0;accent-color:#ff8a3d`, bp = bt.replace('height:30px', `height:${H}px;min-width:${H}px`);
  b.id = 'amb-ph'; b.style.cssText = 'display:grid;gap:5px;margin:4px 0 8px;padding:7px 0 0;border-top:1px solid #343a45';
  b.innerHTML = `<label><span style="${lg}justify-content:space-between"><span data-t="Focale"></span><output id="ph-fv" style="font-variant-numeric:tabular-nums"></output></span><input id="ph-f" type="range" min="16" max="135" step="1" style="${cu}"></label>
<label style="${lg}"><span data-t="Ouverture (flou)"></span><select id="ph-a" style="${se}"></select></label>
<div id="ph-m"><div style="${lg}"><span style="flex:1"><span data-t="Mise au point"></span><br><output id="ph-mv" style="font-variant-numeric:tabular-nums;font-weight:400;opacity:.85"></output></span><button type="button" id="ph-ma" data-t="Auto" style="${bp}"></button><button type="button" id="ph-mc" data-t="Viser" style="${bp}"></button></div><input id="ph-mr" type="range" min="0" max="100" step="0.5" style="${cu}"></div>
<p id="ph-n" data-t="Le flou se voit en décor naturel et dans le rendu photo." style="margin:0;line-height:1.35;color:#ffb27a"></p>
<details id="ph-c"><summary style="cursor:pointer;min-height:${H}px;line-height:${H}px;font-weight:600"><span data-t="Cadrage"></span></summary><div style="display:grid;gap:6px"><label style="${lg}"><span data-t="Format"></span><select id="ph-t" style="${se}"></select></label><div style="${lg}"><span data-t="Vue"></span><select id="ph-v" style="${se}"></select><button type="button" id="ph-vp" style="${bp}font-size:17px;padding:0">+</button><button type="button" id="ph-vo" style="${bp}padding:0"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true" style="vertical-align:middle"><path d="M2.5 4.5h11M6 4.5V3h4v1.5M4 4.5l.7 9h6.6l.7-9M6.8 7v4M9.2 7v4"/></svg></button></div></div></details>`;
  const q = s => b.querySelector(s); let cle = '', vue = '';
  q('#ph-f').oninput = e => PHO().focale(+e.target.value); q('#ph-a').onchange = e => PHO().ouvre(+e.target.value); q('#ph-mr').oninput = e => PHO().point(FOY(+e.target.value)); q('#ph-ma').onclick = () => { PHO().annuleVise(); PHO().point(0); };
  q('#ph-mc').onclick = () => PHO().vise($('vp'), $('vp'), 6, (u, v) => vu && mot ? mot.profondeur(u, v) : null, () => b.maj());
  q('#ph-t').onchange = e => PHO().format(e.target.value); q('#ph-v').onchange = e => { vue = e.target.value; if (vue !== '') PHO().vuePose(+vue); }; q('#ph-vp').onclick = () => { const i = PHO().vueAjoute(); if (i >= 0) vue = String(i); b.maj(); }; q('#ph-vo').onclick = () => { if (vue === '') return; PHO().vueOte(+vue); vue = ''; b.maj(); };
  b.maj = () => { if (!photoIci()) return; const P = PHO(), e = P.etat(), L = P.vues(), c = JSON.stringify([typeof LANG === 'undefined' ? '' : LANG, L, P.scene()]), opt = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; return o; };
    if (c !== cle) { if (cle && P.scene() !== JSON.parse(cle)[2]) vue = ''; cle = c; b.querySelectorAll('[data-t]').forEach(n => { n.textContent = tr(n.dataset.t); }); q('#ph-a').replaceChildren(...P.ouvertures.map(o => opt(o[0], tr(o[1])))); q('#ph-t').replaceChildren(...P.formats.map(o => opt(o[0], tr(o[1])))); q('#ph-v').replaceChildren(opt('', '—'), ...L.map((n, i) => opt(i, n)));
      for (const [s, t] of [['#ph-f', 'Focale'], ['#ph-mr', 'Mise au point'], ['#ph-v', 'Vue'], ['#ph-vp', 'Mémoriser le cadrage actuel (caméra, focale, format, ouverture)'], ['#ph-vo', 'Supprimer la vue sélectionnée']]) q(s).setAttribute('aria-label', tr(t)); q('#ph-vp').title = q('#ph-vp').getAttribute('aria-label'); q('#ph-vo').title = q('#ph-vo').getAttribute('aria-label'); }
    q('#ph-f').value = e.focal; q('#ph-fv').textContent = e.focal+' mm'; q('#ph-a').value = String(e.apN); q('#ph-t').value = e.fmt; q('#ph-v').value = vue; q('#ph-vo').disabled = vue === ''; q('#ph-vo').style.opacity = vue === '' ? .4 : 1;
    q('#ph-m').style.display = e.apN > 0 ? '' : 'none'; q('#ph-n').style.display = e.apN > 0 && !st.on ? '' : 'none'; const d = P.distance(), a = P.enVise(); q('#ph-mr').value = YOF(d); q('#ph-mv').textContent = metres(d);
    for (const [s, on] of [['#ph-ma', !e.vise && !a], ['#ph-mc', a || e.vise]]) { q(s).style.background = on ? (a ? '#ff8a3d' : '#5a3a22') : '#242a33'; q(s).style.color = on && a ? '#14171c' : '#e8e9ec'; q(s).setAttribute('aria-pressed', on); } };
  PHO() && PHO().suit(() => b.maj()); return b; }
/* le cadre du format choisi, par-dessus la vue : le rendu photo montre exactement ce qu'il entoure */
let cadreE = null, cadreC = '';
function cadre(r) { const v = $('vp'), w = v.clientWidth, h = v.clientHeight, c = r > 0 && w && h ? [w, h, r.toFixed(4)].join() : ''; if (c === cadreC) return; cadreC = c;
  if (!cadreE) { cadreE = document.createElement('div'); cadreE.id = 'amb-cadre'; cadreE.setAttribute('aria-hidden', 'true'); cadreE.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:3'; const i = document.createElement('div'); i.style.cssText = 'position:absolute;box-sizing:border-box;border:1px solid rgba(255,255,255,.8);box-shadow:0 0 0 4000px rgba(13,15,19,.55)'; cadreE.appendChild(i); v.appendChild(cadreE); }
  cadreE.style.display = c ? '' : 'none'; if (!c) return; const W = Math.min(w, h*r), H = Math.min(h, w/r), i = cadreE.firstChild.style; i.width = W+'px'; i.height = H+'px'; i.left = (w-W)/2+'px'; i.top = (h-H)/2+'px'; }
function panneau() {
  bar = document.createElement('div'); bar.id = 'bpo-amb'; bar.style.cssText = 'position:absolute;left:9px;top:62px;z-index:7;width:248px;max-width:calc(100% - 18px);background:rgba(26,29,35,.88);border:1px solid #343a45;border-radius:10px;padding:8px 10px;color:#e8e9ec;font:12px system-ui;user-select:none;';
  const bt = 'height:30px;padding:0 9px;border-radius:6px;border:1px solid #3a4150;background:#242a33;color:#e8e9ec;font:600 11px system-ui;cursor:pointer;';
  bar.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><button type="button" id="amb-h" aria-expanded="true" style="border:0;background:none;color:inherit;padding:0;height:30px;font:700 17px system-ui;font-variant-numeric:tabular-nums;cursor:pointer"></button><button type="button" id="amb-on" style="' + bt + '"></button></div><div id="amb-r"><input id="amb-s" type="range" min="6" max="24" step="0.05" style="width:100%;height:28px;margin:2px 0;accent-color:#ff8a3d"><div id="amb-p" style="display:flex;flex-wrap:wrap;gap:6px">' +
    '<select id="amb-d" style="width:100%;height:38px;font:600 16px system-ui;border-radius:8px;border:1px solid #3a4150;background:#242a33;color:#e8e9ec;padding:0 8px"></select>' + '<label style="display:grid;grid-template-columns:auto 1fr;align-items:center;gap:8px;width:100%;font-weight:600"><span id="amb-ql"></span><select id="amb-q" style="width:100%;height:34px;font:600 14px system-ui;border-radius:8px;border:1px solid #3a4150;background:#242a33;color:#e8e9ec;padding:0 8px"></select></label>' + '<div id="amb-vl" style="display:none;width:100%"></div><button type="button" id="amb-v" style="' + bt + '"></button><button type="button" id="amb-i" style="' + bt + '"></button>' + ['vent', 'eau', 'pluie', 'mouille'].map(k => '<label style="display:grid;grid-template-columns:54px 1fr 30px;align-items:center;gap:8px;width:100%;font-weight:600"><span></span><input type="range" min="0" max="100" step="1" data-k="' + k + '" style="width:100%;height:30px;margin:0;accent-color:#ff8a3d"><output style="text-align:right;font-variant-numeric:tabular-nums;opacity:.8"></output></label>').join('') +
    '<details id="amb-e" style="width:100%"><summary style="cursor:pointer;min-height:32px;line-height:32px;font-weight:600"><span id="amb-el"></span></summary><select id="amb-et" style="width:100%;height:34px;margin:2px 0 4px;font:600 14px system-ui;border-radius:8px;border:1px solid #3a4150;background:#242a33;color:#e8e9ec;padding:0 8px"></select>' +
    ['ex', 'con', 'sat', 'tmp'].map(k => '<label style="display:grid;grid-template-columns:82px 1fr 30px;align-items:center;gap:8px;width:100%;font-weight:600"><span></span><input type="range" min="-50" max="50" step="1" data-e="' + k + '" style="width:100%;height:30px;margin:0;accent-color:#ff8a3d"><output style="text-align:right;font-variant-numeric:tabular-nums;opacity:.8"></output></label>').join('') + '</details></div></div>';
  const phb = blocPhoto(bt); bar.querySelector('#amb-r').insertBefore(phb, bar.querySelector('#amb-p')); bar.phb = phb;
  $('vp').appendChild(bar); for (const n of ['pointerdown', 'pointermove', 'wheel', 'click', 'dblclick', 'touchstart']) bar.addEventListener(n, e => e.stopPropagation());
  const q = s => bar.querySelector(s); q('#amb-s').oninput = e => { enScene() ? st.h = +e.target.value : st[cleS()[1]] = +e.target.value; garde(); texte(); }; q('#amb-on').onclick = () => { st.on = st.on ? 0 : 1; garde(); texte(); }; q('#amb-d').onchange = e => { if (BD() && enScene() && BD().choisit(e.target.value)) { texte(); return; } if (enScene()) { st.decor = e.target.value; habituel = null; } else st[cleS()[0]] = e.target.value; garde(); if (e.target.value === 'ville') recule(); texte(); };
  const tl = () => document.documentElement.classList.contains('tel'); // téléphone : une simple pastille, qui se déplie
  const pli = v => { const t = tl(); q('#amb-on').style.display = t && !v ? 'none' : ''; q('#amb-r').hidden = t && !v; bar.style.top = t ? '8px' : '62px'; bar.style.zIndex = t && v ? 45 : 7; bar.style.background = t && v ? 'rgb(26,29,35)' : 'rgba(26,29,35,.88)'; bar.style.borderRadius = t && !v ? '22px' : '10px'; bar.style.padding = t && !v ? '6px 14px' : '8px 10px'; bar.ouvert = v; q('#amb-h').setAttribute('aria-expanded', v); bar.style.width = v ? '248px' : t ? 'auto' : '190px'; }; pli(!tl() && $('vp').clientWidth > 500); q('#amb-h').onclick = () => { if (st.on || tl() || photoIci()) { pli(!bar.ouvert); texte(); } };
  bar.querySelectorAll('[data-k]').forEach(i => i.oninput = () => { st[i.dataset.k] = +i.value; st.anime = 1; garde(); texte(); });
  bar.querySelectorAll('[data-e]').forEach(i => i.oninput = () => { st[i.dataset.e] = +i.value; garde(); texte(); });
  q('#amb-et').onchange = e => { st.et = e.target.value; st.ex = st.con = st.sat = st.tmp = 0; garde(); texte(); };
  q('#amb-q').onchange = e => { st.q = +e.target.value; garde(); if (mot) mot.ech = 1; texte(); };
  q('#amb-v').onclick = () => { WGL.cam.ph = 1.46; WGL.cam.ty = Math.max(1.2, Math.min(WGL.cam.ty, 3)); WGL.render(); };
  q('#amb-i').onclick = () => { mot.image(performance.now()/1000, .01, true); const a = document.createElement('a'), r = photoIci() ? PHO().ratio() : 0; let c = cv; if (r > 0) { /* le cadre du format */ const w = Math.round(Math.min(cv.width, cv.height*r)), h = Math.round(Math.min(cv.height, cv.width/r)); c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(cv, (w-cv.width)/2, (h-cv.height)/2); } a.download = 'BPO-scene.png'; a.href = c.toDataURL('image/png'); a.click(); };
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
  q('#amb-h').textContent = !st.on ? (document.documentElement.classList.contains('tel') ? '☀ ▾' : tr('Environnement')+(photoIci() ? ' ▾' : '')) : (s ? tr('Soleil BPO') : (m/60|0) + ' h ' + String(m%60).padStart(2, '0')) + ' ▾'; q('#amb-on').textContent = st.on ? tr('Classique') : tr('Décor naturel'); q('#amb-r').style.display = q('#amb-r').hidden ? 'none' : ''; q('#amb-s').style.display = st.on ? '' : 'none'; q('#amb-p').style.display = st.on && bar.ouvert ? 'flex' : 'none'; bar.phb.style.display = photoIci() && bar.ouvert ? 'grid' : 'none'; bar.phb.maj(); q('#amb-s').value = heure(); q('#amb-s').disabled = s; q('#amb-s').title = s ? tr('Heure et date du panneau Soleil') : ''; q('#amb-s').setAttribute('aria-label', tr('Heure'));
  { const d = q('#amb-d'); d.innerHTML = DECORS.map(x => `<option value="${x[0]}">${tr(x[1])}</option>`).join('')+(BD() && enScene() ? BD().options() : ''); d.value = BD() && enScene() && BD().valeur() || leDecor(); d.style.display = edite() ? 'none' : ''; d.setAttribute('aria-label', tr('Décor')); } bar.querySelectorAll('[data-k]').forEach(i => { i.value = st[i.dataset.k]; i.previousSibling.textContent = tr({ vent: 'Vent', eau: 'Eau', pluie: 'Pluie', mouille: 'Mouillé' }[i.dataset.k]); i.nextSibling.textContent = st[i.dataset.k]; }); { const vl = q('#amb-vl'), on = leDecor() === 'ville'; if (vl.maj) vl.maj(); q('#amb-i').style.display = on ? 'none' : ''; bar.style.maxHeight = document.documentElement.classList.contains('tel') ? 'calc(100% - 16px)' : 'calc(100% - 122px)'; bar.style.overflowY = 'auto'; } { const l = q('#amb-q'); q('#amb-ql').textContent = tr('Qualité'); l.innerHTML = ['Rapide', 'Belle', 'Maximale'].map((n, i) => `<option value="${i}">${tr(n)}</option>`).join(''); l.value = niveau(); } { const l = q('#amb-et'); q('#amb-el').textContent = tr('Étalonnage'); l.innerHTML = ETAL.map(x => `<option value="${x[0]}">${tr(x[1])}</option>`).join(''); l.value = st.et; if (l.selectedIndex < 0) l.value = 'naturel'; l.setAttribute('aria-label', tr('Étalonnage')); bar.querySelectorAll('[data-e]').forEach(i => { const k = i.dataset.e; i.value = st[k]; i.previousSibling.textContent = tr({ ex: 'Lumière', con: 'Contraste', sat: 'Couleur', tmp: 'Température' }[k]); i.nextSibling.textContent = (st[k] > 0 ? '+' : '')+st[k]; }); } q('#amb-v').textContent = tr('Vue basse'); q('#amb-i').textContent = tr('Image'); }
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
/* (31/12/2026) la caméra ne passe plus sous le sol : le terrain du décor, le fond de la mer et des lacs, un terrain figé posé dans la scène. Sous l'eau, elle est
   chez elle. En tournant, elle s'arrête au sol (distance gardée) ; en se déplaçant, elle glisse dessus. Un vrai plancher sous l'œil (sous-sol, piscine) l'autorise à descendre. */
let solT = null, solTm = 0;
function auSol(ms) { const K = WGL.cam, B = window.BPO_mobile; if (!mot || !mot.C || edite() || !enScene() || B && B.enMarche && B.enMarche()) { solT = null; return; }
  const v = [K.th, K.ph, K.r, K.tx||0, K.ty||0, K.tz||0]; if (solT && v.every((x, i) => x === solT[i])) return; if (B && B.solCle && ms-solTm > 600) { solTm = ms; B.solCle(); }
  const R = K.r, m = .12+.6*Math.max(.05, Math.min(1.5, R*.006)), h = (x, y, z) => { let g = DEC === 8 ? -1e9 : relief(x, z); if (B && B.terre && (y < g+m || B.aTerre())) { const t = B.terre(x, z, y); g = t == null ? -1e9 : DEC === 8 && !t[1] ? -1e9 : t[0]; } return g+m; };
  const manque = ph => { const s = Math.sin(ph)*R, y = v[4]+R*Math.cos(ph); return h(v[3]+s*Math.sin(K.th), y, v[5]+s*Math.cos(K.th))-y; }; let d = manque(K.ph);
  if (d > 0) { const tourne = !solT || v[3] === solT[3] && v[4] === solT[4] && v[5] === solT[5]; if (tourne && manque(.03) <= 0) { let a = .03, b = K.ph; for (let i = 0; i < 16; i++) { const c = (a+b)/2; if (manque(c) > 0) b = c; else a = c; } K.ph = a; } else K.ty = v[4]+d; try { drawGizov(); } catch (e) {} }
  solT = [K.th, K.ph, K.r, K.tx||0, K.ty||0, K.tz||0]; }
function boucle(ms) {
  requestAnimationFrame(boucle); if (film) return; if (document.hidden || window.BPO_RENDU_OUVERT) { av = 0; if (window.BPO_RENDU_OUVERT && mot) mot.repos(); return; } const p = possible(); if (p && !cv && !prepare()) return;
  if (p && !bar) panneau(); if (bar) bar.style.display = p ? '' : 'none'; cadre(p && photoIci() ? PHO().ratio() : 0); const on = p && (!!st.on || edite()); if (BVI) mentions(on && leDecor() === 'ville');
  if (vu && on && av && ms-av < 400 && $('made-with')) return; // le film passe devant : moins de trois images par seconde suffisent à tenir la vue prête
  if (on !== vu) { vu = on; if (cv) cv.style.display = on ? 'block' : 'none'; if (WGL.cachee) WGL.cachee(on); sale = true; av = 0; if (!on && p) WGL.render(); } if (!on) return;
  try { auSol(ms); } catch (e) { console.warn('[ambiance] sol :', e && e.message); }
  const K = WGL.cam, s = K.th+','+K.ph+','+K.r+','+K.tx+','+K.ty+','+K.tz+','+(WGL._fv ? WGL._fv() : 0); if (s !== camS || appui) { camS = s; tMvt = ms; } const an = window.BPO_hanim, vit = !!(an && an.joue()); if (ms-tMvt > 1500 && !vit && (une ^= 1)) return; // au repos : une image sur deux
  try { if (vit) an.avance(ms); if (sale || ms-tLit > 900) { sale = false; tLit = ms; mot.lit(); if (!appui) texte(); } mot.image(ms/1000, av ? Math.min((ms-av)/1000, .1) : 1, !appui); } catch (e) { console.warn('[ambiance]', e); panne(); return; }
  if (av && ms-tMvt < 1500 && ms-av < 400) { cumul += ms-av; if (++nb === 40) { if (cumul/40 > 27) { if (st.q == null && niveau() > 0) { lent = true; texte(); } else if (mot.ech > .5) mot.ech *= .84; } cumul = nb = 0; } } av = ms; }
window.BPO_ambiance = { /* [mouillé, pluie, vent] tels que le rendu photo les lira ; null hors du décor */ mouillage: () => vu && mot && !mort ? mot.mouillage() : null, /* l'œil est sous l'eau */ sousEau: () => !!(vu && mot && mot.sousEau), /* (31/12/2026) niveau de l'eau du décor en (x, z), en mètres : lacs, mer ; null à terre */ eau: (x, z) => !(vu && mot && mot.C) ? null : PERSO ? PERSO.niveau(x-CEN[0], z-CEN[1]) : DEC === 4 && cote(x-CEN[0], z-CEN[1]) > 6 ? -1.05 : null, /* le rivage du moment : ce qu'on pose dans l'eau le garde avec lui (it.mer) */ rive: () => DEC === 4 && !PERSO ? [CEN[0], CEN[1], FLAT].map(v => Math.round(v*100)/100) : null, /* (28/12/2026) sol nu du décor en mètres, fond de la mer compris, et ce dont il dépend */ sol: (x, z) => vu && mot && mot.C ? relief(x, z) : 0, solCle: () => vu && mot && mot.C ? [DEC, FLAT.toFixed(1), CEN[0].toFixed(1), CEN[1].toFixed(1), PERSO ? PERSO.rec.id+PERSO.ver : DEC === 5 ? mrVu : 0].join() : '-', /* feux à l'écran, pour leurs sons */ feux: () => vu && mot && mot.feuxVus || null, flotteurs: () => mot ? mot.flotteurs() : [], ligne: it => vu && mot && !mort ? mot.ligne(it) : null, bilan: () => mot && mot.bilan(), matiere: k => mot && mot.matiere(k), nature: () => mot && mot.nature(), natureCharge: () => mot ? mot.natureCharge() : Promise.resolve(null), tr, rendu: () => vu && mot && !mort && leDecor() !== 'ville' ? mot.rendu() : null, ciel: el => mot.ciel(el), etat: st, active: v => { st.on = v ? 1 : 0; garde(); texte(); }, heure: h => { st.h = h; garde(); texte(); }, relit: () => { sale = true; },
  arrivee: () => { if (habituel === null && st.decor !== 'mer') { habituel = st.decor; st.decor = 'mer'; sale = true; } }, decorHabituel: () => { if (habituel !== null) { st.decor = habituel; habituel = null; sale = true; texte(); } },
  film: { etat: () => st.on && possible() && leDecor() === 'ville' ? 'ville' : vu && mot && !mort && possible() ? 'pret' : 'absent',
    ouvre: (w, h) => { if (film || BPO_ambiance.film.etat() !== 'pret') return null; film = { w, h, ms: performance.now() }; return cv; },
    image: (ms, dt) => { if (!film || !mot || mort) throw Error('affichage'); film.ms = ms; if (sale || ms-tLit > 900) { sale = false; tLit = ms; mot.lit(); } mot.image(ms/1000, dt, true); },
    ferme: () => { film = null; sale = true; av = tLit = cumul = nb = 0; } } };
requestAnimationFrame(boucle);
})();
