/* bpo-scene-ia.js — « Décrire une scène » (23/11/2026, revu le 01/12/2026 ; contrat : CODE/scene-ia/fenetre/PROTOCOLE.md, dossier de travail).

   On décrit une scène en quelques phrases, avec au besoin une photo, un plan ou un PDF joints. La fonction Edge `scene-ia` la fait
   COMPOSER par Claude avec les objets de BPO (maison, immeuble, hangar, parking, route, clôture, piscine, arbres, véhicules,
   personnages, fiches de fabricants) : une liste d'objets réglés et posés, jamais de géométrie. Ce module la contrôle contre le
   vocabulaire de BPO, la pose dans la scène (aperçu), cale le plan joint dessous à l'échelle lue par le modèle, change en boîtes
   « à fabriquer » ce que BPO n'a pas (bouton « Fabriquer » : « Décrire un objet »), permet de la modifier par une phrase, et la
   range dans « Mes scènes ».

   CE QUI PART DU NAVIGATEUR : la description, les images jointes et, pour une modification ou une correction, la scène affichée au
   format du contrat (types, réglages, positions, noms). Rien de Ma bibliothèque. Le jeton de session de l'utilisateur sert d'accès ;
   la clé Anthropic ne quitte jamais Supabase.

   SÛRETÉ : la réponse du modèle est une DONNÉE, jamais du code : rien n'en est exécuté ; chaque objet est contrôlé (type du
   vocabulaire, clés du vocabulaire seulement, bornes, listes de valeurs, positions bornées, 150 objets) ; les textes sont affichés en
   texte (textContent), chevrons retirés ; un objet nouveau est détaché (libre) pour qu'une config homonyme de Ma bibliothèque ne le
   remplace jamais (scnResync).

   LA SCÈNE AFFICHÉE (01/12) : le module ne touche à la scène affichée que si c'est la sienne — l'aperçu qu'il a posé (le même tableau
   d'objets), ou la scène gardée, rouverte depuis Mes scènes. Une autre scène ouverte entre-temps (Mes scènes, « Nouvelle scène », un
   lien reçu) abandonne l'aperçu non gardé ; la scène d'avant, si elle n'était pas enregistrée, l'est alors (« Avant composition — … »).
   Une scène gardée n'est jamais réécrite avec une autre ; un objet fabriqué pendant qu'elle n'est pas affichée est posé dans son
   enregistrement. Un seul appel à la fois, du clic à la pose. En modification, chaque objet porte une référence (ref) que le modèle
   rend : l'objet repris garde ses finitions, ses réglages hors vocabulaire et son lien à Ma bibliothèque s'il n'est pas changé. */

const VERSION = '20261201a';
const W = window;
const FONCTION = 'scene-ia';
const PLAFOND_DESCRIPTION = 1500, PLAFOND_INSTRUCTION = 800, MAX_IMAGES = 3, COTE_IMAGE = 1568, COTE_PLAN = 2048, MAX_BASE64 = 600000;
const MAX_OBJETS = 150, MAX_MANQUANTS = 40, DUREE_ATTENDUE_S = 150, PLAFOND_SCENE = 60000, PLAFOND_CORPS = 100000;   /* la scène envoyée et le corps hors images, comme le serveur (contrat § 3.1) */
const DOSSIER_PLANS = 'scn_plans';
const DOSSIER_IMPORT = 'imp_objets';   /* « Objets importés » de bpo-import.js, créé par bake s'il manque */
const OCRE = [214, 170, 72];
const TOKEN_OBJET_IA = './bpo-objet-ia.js?v=20261107a';   /* le même jeton qu'app.html : un seul exemplaire du module « Décrire un objet » */
/* le vocabulaire de BPO, tiré de l'application par CODE/scene-ia/sources/banc-vocabulaire.js : type → {m: mode du moteur, f: marque de
   la fiche ou null, s: préréglage de la fiche, b: {clé: [min, max]}, v: {clé: [valeurs permises]}, a: {clé: {valeur JSON: {autre clé:
   valeur}}} (les clés qu'un choix pose d'un même geste)} */
const VOCAB = {"immeuble":{"m":"immeuble","f":null,"s":null,"b":{"len":[300,10000],"wid":[300,10000],"nFloors":[1,200],"heights":[20,1000],"nBasement":[0,4],"setbackN":[0,4],"foundH":[20,150],"foundW":[30,200],"spanTarget":[300,1200],"gridOffX":[-300,300],"gridOffZ":[-300,300],"debord":[0,2000],"acro":[0,200],"acroT":[6,40],"acroOut":[-50,300],"facOffset":[0,5000],"facInc":[-30,30],"montEntr":[60,400],"travEntr":[40,400],"rideauAllege":[0,200],"rideauH":[0,600],"rideauTop":[0,1200],"doorW":[60,120],"doorOpen":[0,120],"terHgt":[6,60],"debToit":[0,200],"debPignon":[0,200],"toitEp":[10,60]},"v":{"shape":["rect","L","U","T","libre"],"foundType":["filante","massif"],"porteur":["poteaux","murs"],"colType":["beton","IPE","IPN","HEA","HEB","UPN","rond","tubeCarre"],"beamType":["beton","IPE","IPN","HEA","HEB","UPN"],"toit":["terrasse","mono","2pentes","3pentes","4pentes"],"vegOn":[0,1],"facN":["none","rideau","mur","bardage"],"vitrTint":["clair","bleu","fume","vert"],"partFloor":[0,1,2,3,4],"partType":["placo","brique","refend","verriere"],"doorHinge":[0,1],"doorSwing":[0,1],"terSysteme":["dalles","bois"],"facS":["none","rideau","mur","bardage"],"facE":["none","rideau","mur","bardage"],"facO":["none","rideau","mur","bardage"]},"a":{"facN":{"\"none\"":{"facS":"none","facE":"none","facO":"none"},"\"rideau\"":{"facS":"rideau","facE":"rideau","facO":"rideau"},"\"mur\"":{"facS":"mur","facE":"mur","facO":"mur"},"\"bardage\"":{"facS":"bardage","facE":"bardage","facO":"bardage"}},"partType":{"\"placo\"":{"partThick":7},"\"brique\"":{"partThick":10},"\"refend\"":{"partThick":18},"\"verriere\"":{"partThick":6}}}},"maison":{"m":"immeuble","f":null,"s":null,"b":{"len":[300,10000],"wid":[300,10000],"nFloors":[1,200],"heights":[20,1000],"nBasement":[0,4],"setbackN":[0,1],"foundH":[20,150],"foundW":[30,200],"spanTarget":[300,1200],"gridOffX":[-250,250],"gridOffZ":[-250,250],"debord":[0,2000],"pente":[5,60],"debToit":[0,200],"debPignon":[0,200],"debRive":[0,200],"toitEp":[10,60],"facOffset":[0,5000],"facInc":[-30,30],"montEntr":[60,400],"travEntr":[40,400],"rideauAllege":[0,200],"rideauH":[0,600],"rideauTop":[0,1200],"doorW":[60,120],"doorOpen":[0,120],"terHgt":[6,60],"lx":[50,950],"tw":[50,950],"acro":[0,200],"acroOut":[-50,300],"charpFermeH":[8,40],"charpPanneH":[8,40],"charpDebPanne":[0,150],"charpDebChevron":[0,200],"charpChevronH":[4,16]},"v":{"shape":["rect","L","U","T","libre"],"foundType":["filante","massif"],"porteur":["poteaux","murs"],"colType":["beton","IPE","IPN","HEA","HEB","UPN","rond","tubeCarre"],"beamType":["beton","IPE","IPN","HEA","HEB","UPN"],"toit":["terrasse","mono","2pentes","3pentes","4pentes"],"toitCouv":["ardoise","tuilePlate","tuileMeca","tuileCanal","bacacier","ondule","jointdebout"],"toitGout":["aucune","demironde","havraise","nantaise","carree","moulure"],"toitGoutMat":["zinc","cuivre","alu","pvc"],"toitFaitage":["tuile","galva","aucune"],"charpOn":[0,1],"facN":["none","rideau","mur","bardage"],"vitrTint":["clair","bleu","fume","vert"],"partFloor":[0,1],"partType":["placo","brique","refend","verriere"],"doorHinge":[0,1],"doorSwing":[0,1],"terSysteme":["dalles","bois"],"facS":["none","rideau","mur","bardage"],"facE":["none","rideau","mur","bardage"],"facO":["none","rideau","mur","bardage"]},"a":{"charpOn":{"1":{"charpDebChevron":40}},"facN":{"\"none\"":{"facS":"none","facE":"none","facO":"none"},"\"rideau\"":{"facS":"rideau","facE":"rideau","facO":"rideau"},"\"mur\"":{"facS":"mur","facE":"mur","facO":"mur"},"\"bardage\"":{"facS":"bardage","facE":"bardage","facO":"bardage"}},"partType":{"\"placo\"":{"partThick":7},"\"brique\"":{"partThick":10},"\"refend\"":{"partThick":18},"\"verriere\"":{"partThick":6}}}},"hangar":{"m":"hangar","f":null,"s":null,"b":{"span":[400,12000],"length":[600,40000],"height":[250,4000],"bays":[1,60],"naves":[1,8],"pitch":[0,35],"nappeMaille":[150,1000],"nappeEp":[100,600],"nappeChord":[6,60],"nappeDiag":[4,40],"nappeNodeD":[15,120],"nappeShedEvery":[2,8],"purlins":[2,40],"girts":[0,14],"jarL":[4,20],"jarH":[50,200],"foundW":[20,500],"foundH":[20,400],"longrineH":[0,100],"slabEp":[8,60],"floors":[0,6],"floorH":[220,600],"floorCover":[20,100],"bardJdLarg":[20,60],"bardRelief":[1,6],"secDoor":[0,4],"secW":[200,1200],"secH":[200,900],"secPos":[-600,600],"secOpen":[0,100],"ailGW":[200,4000],"ailGH":[250,4000],"ailDW":[200,4000],"ailDH":[250,4000]},"v":{"bayList":["","600 600 600 600 600"],"naveList":["","1500"],"ailG":[0,1],"ailD":[0,1],"roofShape":["deux_pans","monopente","nappe"],"nappeInv":[0,1],"nappeNodes":[1,0],"nappeSheds":[0,1],"truss":["portique","treillis","ferme_w","polonceau","ciseaux"],"purlinMode":["dessus","plan"],"iProfiles":[true,false],"girtSec":["plat","tube","haut"],"bracing":["facades","complet","aucun"],"colSerie":["IPE","IPN","HEA","HEB","UPN"],"colRotRive":[0,90],"colRotNef":[0,90],"beamSerie":["IPE","IPN","HEA","HEB","UPN"],"gussets":[true,false],"found":["filantes","massifs"],"longrine":[true,false],"slabRDC":[true,false],"slabType":["beton","collaborant","metal"],"wallIso":[true,false],"roofIso":[true,false],"roofCover":["bac","ondule","joint","sandwich","vegetal"],"cornAngle":[true,false],"rives":[true,false],"openLPg":[0,1],"openLPd":[0,1],"openPAv":[0,1],"openPAr":[0,1],"wall":["bardage","parpaing","rideau","aucun"],"bardMat":["metal","bois","terrecuite"],"bardOrient":["horizontal","vertical"],"bardProfil":["sandwich","jointdebout","ondule","cassette"],"bardBandDir":["h","v"],"secGable":["avant","arriere","deux"]}},"piscine":{"m":"piscine","f":null,"s":null,"b":{"len":[200,2500],"wid":[150,1500],"prof":[80,300],"wallTh":[8,30],"margelle":[15,80],"margEp":[2,12],"margDebord":[0,15],"plage":[40,400],"escNb":[1,10],"escGiron":[20,60],"escContre":[10,30]},"v":{"shape":["rect","rond","ovale","couloir","L","U","T","libre"],"profOn":[0,1],"constr":["banche","parpaing","coque"],"liner":["blanc","sable","grisc","anthra","bleu","lagon"],"margelleOn":[1,0],"margProfil":["droit","arrondi","talon"],"plageOn":[1,0],"debN":[1,0],"debE":[1,0],"debS":[1,0],"debO":[1,0],"escType":["aucun","droit","angle","roman"],"escPos":["angle-tl","angle-tr","angle-br","angle-bl"],"banqOn":[1,0]}},"veranda":{"m":"veranda","f":null,"s":null,"b":{"len":[200,1200],"wid":[150,800],"hgt":[200,400],"pente":[5,45],"roofBar":[30,150],"soub":[1,120],"soubEpExt":[1,30],"soubEpInt":[1,30]},"v":{"shape":["rect","L","U","T","libre"],"toit":["mono","deux"],"roofFit":["droite","contour"],"soubOn":[1,0],"glass":["clair","bleu","fume"],"faceSel":[0,1,2,3]}},"pergola":{"m":"pergola","f":null,"s":null,"b":{"bays":[1,6],"width":[150,1400],"depth":[150,700],"clear":[180,350],"postW":[6,30],"beamH":[6,40],"beamW":[4,30],"lameAngle":[0,135],"lameW":[12,32],"lameT":[2,6],"lamePitch":[12,32],"zipG":[0,100],"zipD":[0,100],"zipAv":[0,100],"vitG":[0,8],"vitD":[0,8],"vitAv":[0,8],"rafterH":[4,25],"overhang":[0,80]},"v":{"type":["bioclim","toile","fixe","auvent"],"pose":["adossee","autoportee"],"lameDir":["para","perp"],"led":[0,1]}},"cloture":{"m":"cloture","f":null,"s":null,"b":{"len":[100,20000],"denivele":[-500,500],"hgt":[40,300],"entraxe":[80,400],"rgMaille":[5,30],"rgMailleV":[2.5,20],"rgFil":[0.3,0.8],"rgPlis":[0,5],"wid":[200,20000],"gbEp":[15,60],"muEp":[10,50],"muPilS":[20,60],"poteauS":[3,20],"poteauEp":[3,20]},"v":{"layout":["droit","rect","L","U","T","libre"],"ext":[1,-1],"systeme":["rigide","souple","bois","lames","pvc","barreaux","beton","ganivelle","lisses","gabion","fils","mur"],"repart":["egal","standard"],"coul":["7016","6005","9010","9005","galva","8017","7035"],"rgOcc":["aucune","lattes_v","lattes_h","canisse","brande","toile"],"poteau":["auto","carre","rond","T"],"chapeau":["auto","aucun","plat","pyramide","boule"],"ouvSel":[0,1]}},"vegetation":{"m":"vegetation","f":null,"s":null,"b":{"h":[40,2000],"graine":[1,999],"lon":[100,3000]},"v":{"essence":["chene","platane","peuplier","bouleau","fruitier","pin","sapin","cypres","buisson","fleuri","touffe","haie"],"saison":["ete","automne"]}},"humain":{"m":"humain","f":null,"s":null,"b":{"h":[100,210]},"v":{"modele":["hm-adulte-01","hm-adulte-02","hm-homme-03","hm-homme-04","hm-homme-05","hm-homme-06","hm-homme-07","hm-homme-08","hm-homme-09","hm-femme-01","hm-femme-02","hm-femme-03","hm-femme-04","hm-femme-05","hm-femme-06","hm-femme-07"],"flip":[0,1],"carnation":["clair","moyen","mat","fonce","tresfonce"],"cheveux":["origine","noir","brun","chatain","blond","roux","gris"],"haut":["origine","blanc","argent","gris","anthracite","noir","rouge","bordeaux","bleu","bleunuit","vert","jaune","orange"],"bas":["origine","blanc","argent","gris","anthracite","noir","rouge","bordeaux","bleu","bleunuit","vert","jaune","orange"],"chaussures":["origine","noir","brun","gris","blanc"]},"a":{"modele":{"\"hm-adulte-01\"":{"h":167},"\"hm-adulte-02\"":{"h":173},"\"hm-homme-03\"":{"h":172},"\"hm-homme-04\"":{"h":173},"\"hm-homme-05\"":{"h":136},"\"hm-homme-06\"":{"h":173},"\"hm-homme-07\"":{"h":165},"\"hm-homme-08\"":{"h":173},"\"hm-homme-09\"":{"h":173},"\"hm-femme-01\"":{"h":157},"\"hm-femme-02\"":{"h":162},"\"hm-femme-03\"":{"h":130},"\"hm-femme-04\"":{"h":157},"\"hm-femme-05\"":{"h":164},"\"hm-femme-06\"":{"h":156},"\"hm-femme-07\"":{"h":162}}}},"vehicule":{"m":"vehicule","f":null,"s":null,"b":{},"v":{"type":["voiture","utilitaire","camion","bus","moto","velo","helico","avion","bateau"],"modele":["vhcar-10","vhcar-18","vhcar-11","vhcar-19","vhcar-05","vhcar-09","vhcar-12","vhcar-14","vhcar-13","vhcar-15","vhcar-20","vhtrk-10"],"conducteur":[0,1],"teinte":["origine","blanc","argent","gris","anthracite","noir","rouge","bordeaux","bleu","bleunuit","vert","jaune","orange"],"teinte2":["origine","blanc","argent","gris","anthracite","noir","rouge","bordeaux","bleu","bleunuit","vert","jaune","orange"],"vitres":["clair","fume","noir"],"jantes":["alu","noir"]},"a":{"type":{"\"voiture\"":{"modele":"vhcar-10"},"\"utilitaire\"":{"modele":"vhtrk-09"},"\"camion\"":{"modele":"vhtrk-01"},"\"bus\"":{"modele":"vhbus-01"},"\"moto\"":{"modele":"vhmot-01"},"\"velo\"":{"modele":"vhvel-01"},"\"helico\"":{"modele":"vhhel-01"},"\"avion\"":{"modele":"vhavi-01"},"\"bateau\"":{"modele":"vhbat-01"}}}},"mur":{"m":"mur","f":null,"s":null,"b":{"len":[50,1200],"hgt":[50,500],"finExt":[0,8],"isoExt":[2,30],"core":[5,50],"finInt":[0,8],"wid":[100,4000],"uw":[40,240]},"v":{"layout":["droit","rect","L","U","T","libre"],"coreMat":["parpaing","brique","banche","ossbois","pierre","cellulaire"]}},"poteau":{"m":"poteau","f":null,"s":null,"b":{"sa":[8,120],"h":[30,600],"coupeTete":[-60,60],"sb":[8,120]},"v":{"forme":["carre","rect","rond"],"mat":["beton","acier","bois","pierre"]}},"dalle":{"m":"dalle","f":null,"s":null,"b":{"len":[50,2000],"wid":[50,2000],"plaf":[0.5,15],"core":[5,50],"iso":[2,30],"chape":[0,12],"revet":[0,5],"fpThick":[1,5],"fpGap":[5,120]},"v":{"shape":["rect","L","U","T","libre"],"coreMat":["betonplein","hourdis","bois","cellulaire","alveolee"]}},"terrasse":{"m":"terrasse","f":null,"s":null,"b":{"len":[100,3000],"wid":[100,3000],"hgt":[4,60],"dalleSize":[20,120],"dalleEp":[0.8,6],"jointDalle":[0,3],"plotDia":[8,30],"plotRetrait":[0,30]},"v":{"systeme":["dalles","bois"],"shape":["rect","L","U","T","libre"],"retombee":["aucune","toutes","select"]}},"gardecorps":{"m":"gardecorps","f":null,"s":null,"b":{"len":[50,2000],"h":[60,140],"nMontants":[2,12],"postSize":[1,15],"railW":[2,20],"railH":[2,15],"nBarreaux":[2,40],"wid":[100,4000]},"v":{"layout":["droit","rect","L","U","T","libre"],"postSection":["carre","rond"],"railShape":["carre","rond"],"railMat":["acier","inox","bois","alu","beton","verre","pierre","galva"],"remplissage":["barreaux","lisses","cables","verre","toleperf","plein","mixte"],"mat":["acier","inox","bois","alu","beton","verre","pierre","galva"]}},"escalier":{"m":"escalier","f":null,"s":null,"b":{"totalH":[30,600],"stepH":[12,22],"stepD":[20,40],"width":[60,200],"nosing":[0,6],"riserT":[1,8],"limonH":[12,50],"limonW":[3,20],"railH":[80,120],"railExt":[0,60],"palD":[60,300],"startShift":[-200,200],"gap":[0,60],"futD":[10,80]},"v":{"shape":["droit","L","U","balance","libre","colimacon"],"usage":["habitation","erp","technique"],"stepType":["plateau","bois","massive","metal","toleperf"],"riser":[1,0],"struct":["limonLat","limonCentral","paillasse","aucun"],"limonProfil":["droit","cremaillere"],"miroir":[0,1],"marcheBas":["marche","palier"],"marcheHaut":["marche","palier"],"railSides":["aucun","gauche","droite","deux"],"railFill":["barreaux","lisse"],"railBase":["marche","limon","sol"],"matStep":["acier","inox","bois","alu","beton","verre","pierre","galva"],"matRiser":["acier","inox","bois","alu","beton","verre","pierre","galva"],"matStruct":["acier","inox","bois","alu","beton","verre","pierre","galva"],"matRail":["acier","inox","bois","alu","beton","verre","pierre","galva"]}},"rampe":{"m":"rampe","f":null,"s":null,"b":{"totalH":[5,600],"pente":[2,12],"width":[90,300],"palBas":[100,300],"palHaut":[100,300],"palRepos":[120,300],"reposEvery":[20,100],"wallH":[5,60],"wallEp":[5,30],"mainH":[70,110],"secH":[40,90],"gapU":[0,60]},"v":{"shape":["droit","L","demitour"],"acces":["face","gauche","droite"],"sortie":["face","gauche","droite"],"wall":["chasse","joue","aucun"],"rail":["aucun","gauche","droite","deux"],"railDouble":[1,0],"fill":["barreaux","lisse"],"matSurf":["acier","inox","bois","alu","beton","verre","pierre","galva"],"matStruct":["acier","inox","bois","alu","beton","verre","pierre","galva"],"matRail":["acier","inox","bois","alu","beton","verre","pierre","galva"]}},"route":{"m":"route","f":null,"s":null,"b":{"length":[200,30000],"slope":[-15,15],"lanes":[1,8],"laneW":[200,500],"thick":[5,80],"camber":[0,6],"markW":[5,30],"dashLen":[50,1000],"dashGap":[50,2000],"swWidth":[60,400],"swHeight":[2,30],"radius":[300,50000],"tpcW":[80,1200],"tpcH":[0,60]},"v":{"trace":["droit","courbe","libre"],"tpc":[false,true],"edge":["aucune","continue","tirets"],"sidewalk":[true,false],"curb":["fr_t2","fr_a2","us_barrier","us_mountable","none"],"gutter":["none","cs1","cs2","us_pan"],"axis":["aucune","continue","tirets","double","mixte"]}},"parking":{"m":"parking","f":null,"s":null,"b":{"length":[500,30000],"aisleW":[300,1000],"angle":[0,90],"bayW":[200,350],"bayL":[400,700],"pmrPct":[0,20],"pmrW":[250,400],"markW":[5,25],"epRoul":[3,12],"epBase":[0,20],"epFond":[0,60],"epForme":[0,80],"camber":[0,5],"slope":[-15,15],"islEvery":[0,20],"legA":[500,20000],"legB":[500,20000],"legC":[500,20000],"epDalle":[10,35]},"v":{"trace":["droit","L","U","libre"],"sides":["deux","droite","gauche"],"pmrFill":[true,false],"pmrHatch":[true,false],"pmrSymbol":[true,false],"markStyle":["simple","ferme","cotes"],"struct":["enrobe","beton"]}},"ombriere":{"m":"ombriere","f":null,"s":null,"b":{"bays":[1,30],"bayW":[250,1200],"span":[400,3000],"clear":[180,600],"slope":[0,30],"postW":[10,100],"postD":[10,100],"beamH":[15,120],"beamW":[8,60],"purlinH":[5,40],"purlinW":[3,30],"purlinN":[0,20],"pvW":[60,140],"pvH":[100,260],"pvGap":[0,10],"pvWc":[200,800],"pvTilt":[0,20],"gutterH":[8,40]},"v":{"type":["central","lateral"],"dual":["pignon","noue","parallele"],"deck":["pv","bac","mixte"],"pvOrient":["portrait","paysage"],"gutter":[true,false]}},"store":{"m":"store","f":null,"s":null,"b":{"width":[150,700],"proj":[100,400],"poseH":[200,450],"tilt":[0,45],"arms":[2,6],"open":[5,100],"lambH":[0,50],"barH":[4,20],"armW":[3,12],"boxH":[12,40],"boxD":[12,45]},"v":{"type":["monobloc","semicoffre","coffre","boutique"],"lambScallop":[false,true],"cheeks":[false,true],"stripes":[false,true]}},"mcx_rack_conv":{"m":"rack","f":"mecalux","s":null,"b":{"nTrav":[1,40],"hEch":[1500,12000],"wEch":[60,120],"hLisse":[70,200],"hCharge":[100,2500],"remplissage":[0,100],"kgPal":[50,1500],"capNiv":[500,6000],"capMod":[1000,40000],"ecart":[150,800]},"v":{"rang":["simple","double"],"L":[1825,2225,2700,3300,3600,3900],"P":[800,900,1000,1100,1200],"perfo":[true,false],"platine":[true,false],"nNiv":[1,2,3,4,5,6,7,8],"pal":[true,false],"palSol":[true,false],"nPal":[0,1,2,3,4,5],"varie":[true,false],"protPied":[true,false],"protEch":[true,false],"butees":[true,false],"grillage":[true,false]}},"dirickx_xelix_m120":{"m":"tourniquet","f":"dirickx","s":null,"b":{"rotation":[0,120]},"v":{"bras":["3","4"],"cote":["droite","gauche"],"toit":["non","oui"]}},"fnt_colonne_400":{"m":"fontaine","f":"fontaines_reseau","s":{"silhouette":"colonne","largeur":40,"profondeur":52,"hauteur":127,"niche":28,"eaux":"fp","finition":"noir"},"b":{"largeur":[27.8,52],"profondeur":[33.5,59],"hauteur":[112,148],"niche":[25,33]},"v":{"silhouette":["meuble","colonne","poser"],"eaux":["fp","fpa","fa","fpc"],"finition":["inox","noir","blanc"]},"a":{"silhouette":{"\"meuble\"":{"largeur":48,"profondeur":42.8,"hauteur":144,"niche":29.7},"\"colonne\"":{"largeur":40,"profondeur":52,"hauteur":127,"niche":28},"\"poser\"":{"largeur":38,"profondeur":51.8,"hauteur":44,"niche":26.4}}}},"dav_cafe_600":{"m":"distributeur","f":"distributeurs_auto","s":{"type":"cafe","largeur":60,"profondeur":74,"hauteur":183,"colonne":"droite","plateaux":6,"finition":"gris","interface":"ecran","bandeau":"non"},"b":{"largeur":[60,75],"profondeur":[65,87],"hauteur":[170,191]},"v":{"type":["snack","cafe","epi"],"colonne":["droite","gauche"],"finition":["noir","gris","blanc"],"interface":["ecran","clavier"]},"a":{"type":{"\"snack\"":{"largeur":90,"profondeur":79,"finition":"noir"},"\"cafe\"":{"largeur":60,"profondeur":74,"finition":"gris"},"\"epi\"":{"largeur":90,"profondeur":80,"finition":"noir"}}}},"trd_trimouv_3x60":{"m":"tridechets","f":"rossignol","s":{"nbFlux":"3","flux1":"papier","flux2":"emballages","flux3":"autres","flux4":"verre","volume":"60","couleur":"manganese","roulettes":"oui","libelles":"serie"},"b":{},"v":{"nbFlux":["2","3","4"],"volume":["60","110"],"couleur":["manganese","grisclair","noir"],"roulettes":["oui","non"],"flux1":["papier","emballages","verre","biodechets","autres","gobelets"],"flux2":["papier","emballages","verre","biodechets","autres","gobelets"],"flux3":["papier","emballages","verre","biodechets","autres","gobelets"],"libelles":["serie","consignes"]}},"gba_gba_2m4_x10":{"m":"gba","f":"glissieres_beton","s":{"modele":"gba","module":"240","nombre":10,"hauteur":"80","pied":48,"attache":"crochets","extremites":"sifflet","reservations":"oui","ancres":"oui","balisage":"aucun"},"b":{"nombre":[1,30],"pied":[46,50]},"v":{"modele":["dba","gba","rebloc"],"module":["200","240","400","450","600"],"hauteur":["80","70"],"attache":["goupilles","clavette","crochets"],"extremites":["droites","sifflet","abaissees"],"reservations":["oui","non"],"ancres":["oui","non"],"balisage":["aucun","catadioptres","bande"]},"a":{"modele":{"\"dba\"":{"pied":57},"\"gba\"":{"pied":48},"\"rebloc\"":{"pied":59}}}},"ben_ampliroll_30":{"m":"benne","f":"bennes_dechets","s":{"type":"ampliroll","volume":30,"couvercle":"ouverte","porte":"oui"},"b":{"volume":[3,40]},"v":{"type":["ampliroll","chaines"],"couvercle":["ouverte","bachee","couvercle"],"porte":["oui","non"]}},"pal_eur_1200x800":{"m":"palette","f":"palettes_bois","s":{"longueur":120,"largeur":80,"type":"des","planches":5,"aspect":"neuve"},"b":{"longueur":[60,240],"largeur":[60,160],"planches":[3,9]},"v":{"type":["des","chevrons"],"aspect":["neuve","grisee"]}},"kardex_shuttle_xp":{"m":"stockeur","f":"kardex","s":null,"b":{"largLibre":[150,450],"profLibre":[200,450],"hauteur":[255,1500]},"v":{"plateauL":["1250","1850","2450","3050","3650","4050"],"plateauP":["610","813","864"],"serie":["250","500","700","1000"],"emprise":["serie","libre"],"ouvArriere":["non","oui"]}},"cf_2000_ext":{"m":"cuve","f":"cuves_fioul","s":{"volume":2000,"diam":"auto","paroi":"double","pose":"exterieur","capot":"oui","bac":"non"},"b":{"volume":[500,50000]},"v":{"diam":["auto","1000","1250","1600","2000","2500"],"paroi":["double","simple"],"pose":["exterieur","interieur"],"capot":["oui","non"],"bac":["non","oui"]}},"sn_1500x800":{"m":"servante","f":"snapon","s":{"larg":150,"prof":80,"haut":107,"tiroirs":8,"colonnes":"2","large":"1","dessus":"inox"},"b":{"larg":[60,220],"prof":[45,95],"haut":[80,125],"tiroirs":[3,12]},"v":{"colonnes":["1","2","3"],"large":["1","0"],"dessus":["inox","tapis","coffre"]}},"tmh_she100":{"m":"gerbeur","f":"toyota_mh","s":null,"b":{"levee":[0,351],"timon":[0,80]},"v":{"mat":["2900","3600"]}},"as_bl40_vl":{"m":"barriere","f":"automatic_systems","s":{"longueur":350,"herses":"doubles","angle":0,"cote":"droite","lyre":"oui","feu":"oui"},"b":{"longueur":[300,800],"angle":[0,90]},"v":{"cote":["droite","gauche"],"herses":["doubles","basse","aucune"],"lyre":["oui","non"],"feu":["oui","non"]}},"as_rsb_m50":{"m":"roadblocker","f":"automatic_systems","s":{"gabarit":"PL"},"b":{"largeur":[200,600]},"v":{"etat":["ferme","ouvert"],"gabarit":["PL","VL"],"signal":["jaunenoir","rougeblanc"],"armoire":["droite","gauche","aucune"],"feu":["oui","non"]}},"mora_ep50ra":{"m":"elevateur","f":"mora","s":null,"b":{"levee":[0,320],"ecart":[60,120],"inclin":[-6,9]},"v":{"cabine":["fermee","ouverte"]}},"vl_ebvf_mono":{"m":"palan","f":"verlinde","s":{"pont":"mono"},"b":{"capPalan":[1,12.5],"hsc":[250,2000],"course":[100,2000],"crochet":[0,100],"cap":[1.6,12.5],"portee":[300,3500],"pos1":[0,100],"pos2":[0,100],"posPont":[0,100],"poutreH":[0,150],"empat":[0,500],"cheminL":[0,12000],"trame":[300,1400]},"v":{"taille":["auto","VF3","VF5","VF10"],"moufl":["auto","021","041","061","081","022","042","062","082"],"chariot":["L","N"],"nPalans":[0,1,2],"poutre":["caisson","IPE","HEA","HEB"],"galet":[0,125,160,200,250],"guirlande":[1,0],"poteaux":[0,1],"coulPalan":["vf","gris","bleu"],"coulPoutre":["jaune","gris","anthracite"]}}};
/* les textes du panneau dans les autres langues : {langue: {texte français: traduction}} */
const I18N_SCENE = {"en":{"plus de {0} objets : les suivants sont écartés":"more than {0} objects: the rest are discarded","objet illisible":"unreadable object","type inconnu de BPO, objet écarté":"type unknown to BPO, object discarded","réglage inconnu écarté : {0}":"unknown setting discarded: {0}","valeur non numérique écartée : {0}":"non-numeric value discarded: {0}","{0} = {1} hors bornes, ramené à {2}":"{0} = {1} out of range, set to {2}","valeur hors liste écartée : {0} = {1}":"value not in the list discarded: {0} = {1}","valeur d’un autre type écartée : {0}":"value of another type discarded: {0}","hauteurs d’étage vides, écartées":"empty storey heights discarded","réglage écarté : {0}":"setting discarded: {0}","nombre de niveaux aligné sur les hauteurs : {0}":"number of levels matched to the heights: {0}","objet à fabriquer":"object to build","Scène décrite":"Described scene","À fabriquer : ":"To build: ","Scène":"Scene","Fermer":"Close","Décrire une scène":"Describe a scene","Exemple : une maison de plain-pied de 14 × 10 m au milieu d’un terrain de 30 × 40 m clos d’un grillage vert, une piscine de 8 × 4 au sud, deux places de stationnement près du portail.":"Example: a single-storey house of 14 × 10 m in the middle of a 30 × 40 m plot enclosed by a green wire fence, an 8 × 4 pool to the south, two parking spaces near the gate.","Joindre une photo, un plan ou un PDF":"Attach a photo, a plan or a PDF","Composer":"Compose","Annuler":"Cancel","Composition en cours… {0} s":"Composing… {0} s","{0} caractères reçus":"{0} characters received","{0} images au plus.":"{0} images at most.","Joindre une photo (JPG, PNG) ou un PDF.":"Attach a photo (JPG, PNG) or a PDF.","Fichier illisible : {0}":"Unreadable file: {0}","Retirer":"Remove","Connectez-vous à votre compte pour décrire une scène.":"Sign in to your account to describe a scene.","« Décrire une scène » est réservé aux comptes.":"“Describe a scene” requires an account.","Créer mon compte gratuit":"Create my free account","Abonnement ou essai en cours requis.":"Subscription or active trial required.","Quota atteint : {0} scènes par {1} jours.":"Quota reached: {0} scenes per {1} days.","Prochaine scène possible le {0}.":"Next scene possible on {0}.","Cette scène a épuisé ses appels : recommencez une composition.":"This scene has used up its calls: start a new composition.","Trop d’appels ces 30 derniers jours : réessayez plus tard.":"Too many calls in the last 30 days: try again later.","Service saturé : réessayez dans quelques heures.":"Service saturated: try again in a few hours.","Service pas encore ouvert.":"Service not open yet.","Demande refusée : {0}":"Request refused: {0}","Échec du service ({0}). Réessayez dans un instant.":"Service failure ({0}). Try again in a moment.","Le modèle n’a pas abouti : simplifiez la description, puis relancez. Cet essai ne compte pas dans votre quota.":"The model did not finish: simplify the description, then try again. This attempt does not count towards your quota.","Le modèle n’a pas abouti : simplifiez la description, puis relancez.":"The model did not finish: simplify the description, then try again.","Le modèle a refusé la demande.":"The model declined the request.","Scène trop longue : décrivez-en une partie, puis complétez par « Modifier ».":"Scene too long: describe part of it, then complete it with “Change”.","Réponse du modèle illisible.":"Unreadable model response.","Erreur du service de génération : réessayez dans un instant.":"Generation service error: try again in a moment.","Composition annulée.":"Composition cancelled.","Service injoignable : pas encore ouvert, ou réseau indisponible.":"Service unreachable: not open yet, or network unavailable.","Le flux s’est interrompu avant la fin.":"The stream was interrupted before the end.","Décrivez la scène en quelques phrases.":"Describe the scene in a few sentences.","La scène composée n’est pas gardée : une nouvelle composition la remplace. Continuer ?":"The composed scene is not kept: a new composition replaces it. Continue?","Réponse illisible : nouvelle tentative…":"Unreadable response: trying again…","Aucun objet posable : correction automatique…":"No placeable object: correcting automatically…","Plan — ":"Plan — ","scène":"scene","Le plan n’a pas pu être posé sous la scène (stockage du navigateur ?).":"The plan could not be placed under the scene (browser storage?).","Plan joint":"Attached plan","Plans joints":"Attached plans","« Décrire un objet » est indisponible.":"“Describe an object” is unavailable.","hors tout {0} × {1} × {2} cm":"overall {0} × {1} × {2} cm","« Décrire un objet » est ouvert : « Fabriquer », puis « Garder dans Ma bibliothèque ». La boîte sera remplacée par l’objet.":"“Describe an object” is open: “Build”, then “Keep in My library”. The box will be replaced by the object.","objet décrit":"described object","Avant composition — ":"Before composition — ","Sauvegarde impossible : stockage du navigateur plein.":"Cannot save: browser storage full.","Scène gardée dans vos scènes enregistrées.":"Scene kept in your saved scenes.","Composition annulée : la scène d’avant est revenue.":"Composition undone: the previous scene is back.","{0} objets posés":"{0} objects placed","{0} à fabriquer":"{0} to build","{0} réglages corrigés":"{0} settings corrected","{0} objets écartés":"{0} objects discarded","{0} chevauchements":"{0} overlaps","Hypothèses du modèle ({0})":"Model assumptions ({0})","chevauchement de {0} m² au sol : {1} / {2}":"{0} m² ground overlap: {1} / {2}","Demander une correction":"Ask for a correction","Contrôle":"Check","À fabriquer (absent de BPO) :":"To build (not in BPO):","En cours…":"In progress…","Fabriquer":"Build","fabriqué":"built","Plan joint posé sous la scène, à l’échelle lue":"Attached plan placed under the scene, at the scale read","Modifier : « agrandis la piscine à 10 × 5 m et décale-la vers l’ouest »":"Change: “enlarge the pool to 10 × 5 m and move it to the west”","Modifier":"Change","Garder dans mes scènes":"Keep in my scenes","Gardée ✓":"Kept ✓","Annuler la composition":"Undo the composition","Revenir à la scène d’avant ? La scène composée est perdue.":"Go back to the previous scene? The composed scene will be lost.","Scènes : {0} sur {1} par {2} jours.":"Scenes: {0} of {1} per {2} days.","Garder la scène composée dans vos scènes ? (Annuler : revenir à la scène d’avant)":"Keep the composed scene in your scenes? (Cancel: go back to the previous scene)","1 objet posé":"1 object placed","1 réglage corrigé":"1 setting corrected","1 objet écarté":"1 object rejected","1 chevauchement":"1 overlap","Scène composée en {0} s.":"Scene composed in {0} s.","Scène trop grande pour être envoyée au modèle : composez-en une partie à la fois.":"Scene too large to send to the model: compose it one part at a time.","tableau attendu, écarté : {0}":"array expected, discarded: {0}","Ce qui part chez Anthropic (Claude) : la description, les images jointes et, pour une modification, la scène affichée (ses objets, leurs réglages, leurs noms). Rien de Ma bibliothèque. Chaque scène compte dans votre quota.":"What is sent to Anthropic (Claude): the description, the attached images and, for a change, the displayed scene (its objects, their settings, their names). Nothing from My library. Each scene counts towards your quota.","Image trop lourde, même réduite : {0}":"Image too heavy, even reduced: {0}","Prochain appel possible le {0}.":"Next call possible on {0}.","La scène composée n’est plus affichée : rouvrez « {0} » dans vos scènes enregistrées, puis relancez.":"The composed scene is no longer displayed: reopen “{0}” from your saved scenes, then try again.","Aucun objet posable dans la réponse du modèle : la scène reste telle quelle.":"No placeable object in the model’s answer: the scene stays as it is.","La scène d’avant est enregistrée sous « {0} ».":"The previous scene is saved as “{0}”.","Une autre scène est ouverte : la composition non gardée est abandonnée.":"Another scene is open: the unsaved composition is dropped.","Scène gardée sous « {0} », pas affichée : rouvrez-la dans vos scènes enregistrées pour la modifier.":"Scene saved as “{0}”, not displayed: reopen it from your saved scenes to change it."},"es":{"plus de {0} objets : les suivants sont écartés":"más de {0} objetos: los siguientes se descartan","objet illisible":"objeto ilegible","type inconnu de BPO, objet écarté":"tipo desconocido en BPO, objeto descartado","réglage inconnu écarté : {0}":"ajuste desconocido descartado: {0}","valeur non numérique écartée : {0}":"valor no numérico descartado: {0}","{0} = {1} hors bornes, ramené à {2}":"{0} = {1} fuera de límites, ajustado a {2}","valeur hors liste écartée : {0} = {1}":"valor fuera de la lista descartado: {0} = {1}","valeur d’un autre type écartée : {0}":"valor de otro tipo descartado: {0}","hauteurs d’étage vides, écartées":"alturas de planta vacías, descartadas","réglage écarté : {0}":"ajuste descartado: {0}","nombre de niveaux aligné sur les hauteurs : {0}":"número de niveles ajustado a las alturas: {0}","objet à fabriquer":"objeto por fabricar","Scène décrite":"Escena descrita","À fabriquer : ":"Por fabricar: ","Scène":"Escena","Fermer":"Cerrar","Décrire une scène":"Describir una escena","Exemple : une maison de plain-pied de 14 × 10 m au milieu d’un terrain de 30 × 40 m clos d’un grillage vert, une piscine de 8 × 4 au sud, deux places de stationnement près du portail.":"Ejemplo: una casa de una sola planta de 14 × 10 m en medio de un terreno de 30 × 40 m cercado con malla verde, una piscina de 8 × 4 al sur, dos plazas de aparcamiento junto a la verja.","Joindre une photo, un plan ou un PDF":"Adjuntar una foto, un plano o un PDF","Composer":"Componer","Annuler":"Cancelar","Composition en cours… {0} s":"Composición en curso… {0} s","{0} caractères reçus":"{0} caracteres recibidos","{0} images au plus.":"{0} imágenes como máximo.","Joindre une photo (JPG, PNG) ou un PDF.":"Adjunte una foto (JPG, PNG) o un PDF.","Fichier illisible : {0}":"Archivo ilegible: {0}","Retirer":"Quitar","Connectez-vous à votre compte pour décrire une scène.":"Inicie sesión en su cuenta para describir una escena.","« Décrire une scène » est réservé aux comptes.":"«Describir una escena» está reservado a las cuentas registradas.","Créer mon compte gratuit":"Crear mi cuenta gratuita","Abonnement ou essai en cours requis.":"Se requiere una suscripción o una prueba en curso.","Quota atteint : {0} scènes par {1} jours.":"Cuota alcanzada: {0} escenas cada {1} días.","Prochaine scène possible le {0}.":"Próxima escena posible el {0}.","Cette scène a épuisé ses appels : recommencez une composition.":"Esta escena ha agotado sus llamadas: empiece una nueva composición.","Trop d’appels ces 30 derniers jours : réessayez plus tard.":"Demasiadas llamadas en los últimos 30 días: inténtelo más tarde.","Service saturé : réessayez dans quelques heures.":"Servicio saturado: vuelva a intentarlo dentro de unas horas.","Service pas encore ouvert.":"Servicio aún no abierto.","Demande refusée : {0}":"Solicitud rechazada: {0}","Échec du service ({0}). Réessayez dans un instant.":"Fallo del servicio ({0}). Vuelva a intentarlo en un momento.","Le modèle n’a pas abouti : simplifiez la description, puis relancez. Cet essai ne compte pas dans votre quota.":"El modelo no ha llegado a terminar: simplifique la descripción y vuelva a lanzarla. Este intento no cuenta en su cuota.","Le modèle n’a pas abouti : simplifiez la description, puis relancez.":"El modelo no ha llegado a terminar: simplifique la descripción y vuelva a lanzarla.","Le modèle a refusé la demande.":"El modelo rechazó la solicitud.","Scène trop longue : décrivez-en une partie, puis complétez par « Modifier ».":"Escena demasiado larga: describa una parte y complétela con «Modificar».","Réponse du modèle illisible.":"Respuesta del modelo ilegible.","Erreur du service de génération : réessayez dans un instant.":"Error del servicio de generación: vuelva a intentarlo en un momento.","Composition annulée.":"Composición cancelada.","Service injoignable : pas encore ouvert, ou réseau indisponible.":"Servicio inaccesible: aún no abierto o red no disponible.","Le flux s’est interrompu avant la fin.":"El flujo se interrumpió antes del final.","Décrivez la scène en quelques phrases.":"Describa la escena en unas pocas frases.","La scène composée n’est pas gardée : une nouvelle composition la remplace. Continuer ?":"La escena compuesta no está guardada: una nueva composición la sustituye. ¿Continuar?","Réponse illisible : nouvelle tentative…":"Respuesta ilegible: nuevo intento…","Aucun objet posable : correction automatique…":"Ningún objeto colocable: corrección automática…","Plan — ":"Plano — ","scène":"escena","Le plan n’a pas pu être posé sous la scène (stockage du navigateur ?).":"No se ha podido colocar el plano bajo la escena (¿almacenamiento del navegador?).","Plan joint":"Plano adjunto","Plans joints":"Planos adjuntos","« Décrire un objet » est indisponible.":"«Describir un objeto» no está disponible.","hors tout {0} × {1} × {2} cm":"dimensiones totales {0} × {1} × {2} cm","« Décrire un objet » est ouvert : « Fabriquer », puis « Garder dans Ma bibliothèque ». La boîte sera remplacée par l’objet.":"«Describir un objeto» está abierto: «Fabricar» y luego «Guardar en Mi biblioteca». La caja se sustituirá por el objeto.","objet décrit":"objeto descrito","Avant composition — ":"Antes de la composición — ","Sauvegarde impossible : stockage du navigateur plein.":"No se puede guardar: almacenamiento del navegador lleno.","Scène gardée dans vos scènes enregistrées.":"Escena añadida a sus escenas guardadas.","Composition annulée : la scène d’avant est revenue.":"Composición anulada: ha vuelto la escena anterior.","{0} objets posés":"{0} objetos colocados","{0} à fabriquer":"{0} por fabricar","{0} réglages corrigés":"{0} ajustes corregidos","{0} objets écartés":"{0} objetos descartados","{0} chevauchements":"{0} solapamientos","Hypothèses du modèle ({0})":"Hipótesis del modelo ({0})","chevauchement de {0} m² au sol : {1} / {2}":"solapamiento de {0} m² en el suelo: {1} / {2}","Demander une correction":"Pedir una corrección","Contrôle":"Control","À fabriquer (absent de BPO) :":"Por fabricar (no existe en BPO):","En cours…":"En curso…","Fabriquer":"Fabricar","fabriqué":"fabricado","Plan joint posé sous la scène, à l’échelle lue":"Plano adjunto colocado bajo la escena, a la escala leída","Modifier : « agrandis la piscine à 10 × 5 m et décale-la vers l’ouest »":"Modificar: «amplía la piscina a 10 × 5 m y desplázala hacia el oeste»","Modifier":"Modificar","Garder dans mes scènes":"Guardar en mis escenas","Gardée ✓":"Guardada ✓","Annuler la composition":"Anular la composición","Revenir à la scène d’avant ? La scène composée est perdue.":"¿Volver a la escena anterior? La escena compuesta se perderá.","Scènes : {0} sur {1} par {2} jours.":"Escenas: {0} de {1} cada {2} días.","Garder la scène composée dans vos scènes ? (Annuler : revenir à la scène d’avant)":"¿Guardar la escena compuesta en sus escenas? (Cancelar: volver a la escena anterior)","1 objet posé":"1 objeto colocado","1 réglage corrigé":"1 ajuste corregido","1 objet écarté":"1 objeto descartado","1 chevauchement":"1 solapamiento","Scène composée en {0} s.":"Escena compuesta en {0} s.","Scène trop grande pour être envoyée au modèle : composez-en une partie à la fois.":"Escena demasiado grande para enviarla al modelo: compóngala por partes.","tableau attendu, écarté : {0}":"se esperaba una tabla, descartado: {0}","Ce qui part chez Anthropic (Claude) : la description, les images jointes et, pour une modification, la scène affichée (ses objets, leurs réglages, leurs noms). Rien de Ma bibliothèque. Chaque scène compte dans votre quota.":"Lo que se envía a Anthropic (Claude): la descripción, las imágenes adjuntas y, en una modificación, la escena mostrada (sus objetos, sus ajustes, sus nombres). Nada de Mi biblioteca. Cada escena cuenta en su cuota.","Image trop lourde, même réduite : {0}":"Imagen demasiado pesada, incluso reducida: {0}","Prochain appel possible le {0}.":"Próxima llamada posible el {0}.","La scène composée n’est plus affichée : rouvrez « {0} » dans vos scènes enregistrées, puis relancez.":"La escena compuesta ya no se muestra: vuelva a abrir «{0}» en sus escenas guardadas y repita.","Aucun objet posable dans la réponse du modèle : la scène reste telle quelle.":"Ningún objeto colocable en la respuesta del modelo: la escena queda como está.","La scène d’avant est enregistrée sous « {0} ».":"La escena anterior se ha guardado como «{0}».","Une autre scène est ouverte : la composition non gardée est abandonnée.":"Hay otra escena abierta: la composición no guardada se descarta.","Scène gardée sous « {0} », pas affichée : rouvrez-la dans vos scènes enregistrées pour la modifier.":"Escena guardada como «{0}», no mostrada: vuelva a abrirla en sus escenas guardadas para modificarla."},"it":{"plus de {0} objets : les suivants sont écartés":"più di {0} oggetti: i successivi vengono scartati","objet illisible":"oggetto illeggibile","type inconnu de BPO, objet écarté":"tipo sconosciuto a BPO, oggetto scartato","réglage inconnu écarté : {0}":"impostazione sconosciuta scartata: {0}","valeur non numérique écartée : {0}":"valore non numerico scartato: {0}","{0} = {1} hors bornes, ramené à {2}":"{0} = {1} fuori limite, riportato a {2}","valeur hors liste écartée : {0} = {1}":"valore fuori elenco scartato: {0} = {1}","valeur d’un autre type écartée : {0}":"valore di un altro tipo scartato: {0}","hauteurs d’étage vides, écartées":"altezze di piano vuote, scartate","réglage écarté : {0}":"impostazione scartata: {0}","nombre de niveaux aligné sur les hauteurs : {0}":"numero di livelli allineato alle altezze: {0}","objet à fabriquer":"oggetto da costruire","Scène décrite":"Scena descritta","À fabriquer : ":"Da costruire: ","Scène":"Scena","Fermer":"Chiudi","Décrire une scène":"Descrivi una scena","Exemple : une maison de plain-pied de 14 × 10 m au milieu d’un terrain de 30 × 40 m clos d’un grillage vert, une piscine de 8 × 4 au sud, deux places de stationnement près du portail.":"Esempio: una casa a un piano di 14 × 10 m al centro di un terreno di 30 × 40 m recintato con una rete verde, una piscina di 8 × 4 a sud, due posti auto vicino al cancello.","Joindre une photo, un plan ou un PDF":"Allega una foto, una planimetria o un PDF","Composer":"Componi","Annuler":"Annulla","Composition en cours… {0} s":"Composizione in corso… {0} s","{0} caractères reçus":"{0} caratteri ricevuti","{0} images au plus.":"{0} immagini al massimo.","Joindre une photo (JPG, PNG) ou un PDF.":"Allega una foto (JPG, PNG) o un PDF.","Fichier illisible : {0}":"File illeggibile: {0}","Retirer":"Rimuovi","Connectez-vous à votre compte pour décrire une scène.":"Accedi al tuo account per descrivere una scena.","« Décrire une scène » est réservé aux comptes.":"«Descrivi una scena» è riservato agli account registrati.","Créer mon compte gratuit":"Crea il mio account gratuito","Abonnement ou essai en cours requis.":"Abbonamento o prova in corso richiesti.","Quota atteint : {0} scènes par {1} jours.":"Quota raggiunta: {0} scene ogni {1} giorni.","Prochaine scène possible le {0}.":"Prossima scena possibile il {0}.","Cette scène a épuisé ses appels : recommencez une composition.":"Questa scena ha esaurito le sue chiamate: ricomincia una composizione.","Trop d’appels ces 30 derniers jours : réessayez plus tard.":"Troppe chiamate negli ultimi 30 giorni: riprova più tardi.","Service saturé : réessayez dans quelques heures.":"Servizio saturo: riprova tra qualche ora.","Service pas encore ouvert.":"Servizio non ancora aperto.","Demande refusée : {0}":"Richiesta rifiutata: {0}","Échec du service ({0}). Réessayez dans un instant.":"Errore del servizio ({0}). Riprova tra un istante.","Le modèle n’a pas abouti : simplifiez la description, puis relancez. Cet essai ne compte pas dans votre quota.":"Il modello non è arrivato a termine: semplifica la descrizione, poi rilancia. Questo tentativo non conta nella tua quota.","Le modèle n’a pas abouti : simplifiez la description, puis relancez.":"Il modello non è arrivato a termine: semplifica la descrizione, poi rilancia.","Le modèle a refusé la demande.":"Il modello ha rifiutato la richiesta.","Scène trop longue : décrivez-en une partie, puis complétez par « Modifier ».":"Scena troppo lunga: descrivine una parte, poi completa con «Modifica».","Réponse du modèle illisible.":"Risposta del modello illeggibile.","Erreur du service de génération : réessayez dans un instant.":"Errore del servizio di generazione: riprova tra un istante.","Composition annulée.":"Composizione annullata.","Service injoignable : pas encore ouvert, ou réseau indisponible.":"Servizio irraggiungibile: non ancora aperto, o rete non disponibile.","Le flux s’est interrompu avant la fin.":"Il flusso si è interrotto prima della fine.","Décrivez la scène en quelques phrases.":"Descrivi la scena in poche frasi.","La scène composée n’est pas gardée : une nouvelle composition la remplace. Continuer ?":"La scena composta non è salvata: una nuova composizione la sostituisce. Continuare?","Réponse illisible : nouvelle tentative…":"Risposta illeggibile: nuovo tentativo…","Aucun objet posable : correction automatique…":"Nessun oggetto posizionabile: correzione automatica…","Plan — ":"Planimetria — ","scène":"scena","Le plan n’a pas pu être posé sous la scène (stockage du navigateur ?).":"Impossibile posizionare la planimetria sotto la scena (archiviazione del browser?).","Plan joint":"Planimetria allegata","Plans joints":"Planimetrie allegate","« Décrire un objet » est indisponible.":"«Descrivi un oggetto» non è disponibile.","hors tout {0} × {1} × {2} cm":"ingombro totale {0} × {1} × {2} cm","« Décrire un objet » est ouvert : « Fabriquer », puis « Garder dans Ma bibliothèque ». La boîte sera remplacée par l’objet.":"«Descrivi un oggetto» è aperto: «Costruisci», poi «Salva nella Mia libreria». La scatola sarà sostituita dall’oggetto.","objet décrit":"oggetto descritto","Avant composition — ":"Prima della composizione — ","Sauvegarde impossible : stockage du navigateur plein.":"Salvataggio impossibile: archiviazione del browser piena.","Scène gardée dans vos scènes enregistrées.":"Scena aggiunta alle tue scene salvate.","Composition annulée : la scène d’avant est revenue.":"Composizione annullata: la scena precedente è stata ripristinata.","{0} objets posés":"{0} oggetti posizionati","{0} à fabriquer":"{0} da costruire","{0} réglages corrigés":"{0} impostazioni corrette","{0} objets écartés":"{0} oggetti scartati","{0} chevauchements":"{0} sovrapposizioni","Hypothèses du modèle ({0})":"Ipotesi del modello ({0})","chevauchement de {0} m² au sol : {1} / {2}":"sovrapposizione di {0} m² a terra: {1} / {2}","Demander une correction":"Chiedi una correzione","Contrôle":"Controllo","À fabriquer (absent de BPO) :":"Da costruire (assente in BPO):","En cours…":"In corso…","Fabriquer":"Costruisci","fabriqué":"costruito","Plan joint posé sous la scène, à l’échelle lue":"Planimetria allegata posizionata sotto la scena, alla scala rilevata","Modifier : « agrandis la piscine à 10 × 5 m et décale-la vers l’ouest »":"Modifica: «ingrandisci la piscina a 10 × 5 m e spostala verso ovest»","Modifier":"Modifica","Garder dans mes scènes":"Salva nelle mie scene","Gardée ✓":"Salvata ✓","Annuler la composition":"Annulla la composizione","Revenir à la scène d’avant ? La scène composée est perdue.":"Tornare alla scena precedente? La scena composta andrà persa.","Scènes : {0} sur {1} par {2} jours.":"Scene: {0} su {1} ogni {2} giorni.","Garder la scène composée dans vos scènes ? (Annuler : revenir à la scène d’avant)":"Salvare la scena composta nelle tue scene? (Annulla: tornare alla scena precedente)","1 objet posé":"1 oggetto posizionato","1 réglage corrigé":"1 impostazione corretta","1 objet écarté":"1 oggetto scartato","1 chevauchement":"1 sovrapposizione","Scène composée en {0} s.":"Scena composta in {0} s.","Scène trop grande pour être envoyée au modèle : composez-en une partie à la fois.":"Scena troppo grande da inviare al modello: componila una parte alla volta.","tableau attendu, écarté : {0}":"atteso un array, scartato: {0}","Ce qui part chez Anthropic (Claude) : la description, les images jointes et, pour une modification, la scène affichée (ses objets, leurs réglages, leurs noms). Rien de Ma bibliothèque. Chaque scène compte dans votre quota.":"Cosa viene inviato ad Anthropic (Claude): la descrizione, le immagini allegate e, per una modifica, la scena visualizzata (i suoi oggetti, le loro impostazioni, i loro nomi). Niente dalla Mia libreria. Ogni scena conta nella tua quota.","Image trop lourde, même réduite : {0}":"Immagine troppo pesante, anche ridotta: {0}","Prochain appel possible le {0}.":"Prossima chiamata possibile il {0}.","La scène composée n’est plus affichée : rouvrez « {0} » dans vos scènes enregistrées, puis relancez.":"La scena composta non è più visualizzata: riapri «{0}» dalle tue scene salvate, poi riprova.","Aucun objet posable dans la réponse du modèle : la scène reste telle quelle.":"Nessun oggetto posizionabile nella risposta del modello: la scena resta com’è.","La scène d’avant est enregistrée sous « {0} ».":"La scena precedente è salvata come «{0}».","Une autre scène est ouverte : la composition non gardée est abandonnée.":"È aperta un’altra scena: la composizione non salvata viene abbandonata.","Scène gardée sous « {0} », pas affichée : rouvrez-la dans vos scènes enregistrées pour la modifier.":"Scena salvata come «{0}», non visualizzata: riaprila dalle tue scene salvate per modificarla."},"de":{"plus de {0} objets : les suivants sont écartés":"mehr als {0} Objekte: die weiteren werden verworfen","objet illisible":"unlesbares Objekt","type inconnu de BPO, objet écarté":"in BPO unbekannter Typ, Objekt verworfen","réglage inconnu écarté : {0}":"unbekannte Einstellung verworfen: {0}","valeur non numérique écartée : {0}":"nicht numerischer Wert verworfen: {0}","{0} = {1} hors bornes, ramené à {2}":"{0} = {1} außerhalb der Grenzen, auf {2} gesetzt","valeur hors liste écartée : {0} = {1}":"Wert außerhalb der Liste verworfen: {0} = {1}","valeur d’un autre type écartée : {0}":"Wert eines anderen Typs verworfen: {0}","hauteurs d’étage vides, écartées":"leere Geschosshöhen verworfen","réglage écarté : {0}":"Einstellung verworfen: {0}","nombre de niveaux aligné sur les hauteurs : {0}":"Anzahl der Geschosse an die Höhen angepasst: {0}","objet à fabriquer":"zu bauendes Objekt","Scène décrite":"Beschriebene Szene","À fabriquer : ":"Zu bauen: ","Scène":"Szene","Fermer":"Schließen","Décrire une scène":"Szene beschreiben","Exemple : une maison de plain-pied de 14 × 10 m au milieu d’un terrain de 30 × 40 m clos d’un grillage vert, une piscine de 8 × 4 au sud, deux places de stationnement près du portail.":"Beispiel: ein eingeschossiges Haus von 14 × 10 m in der Mitte eines Grundstücks von 30 × 40 m mit grünem Maschendrahtzaun, ein Pool von 8 × 4 im Süden, zwei Stellplätze nahe dem Tor.","Joindre une photo, un plan ou un PDF":"Foto, Plan oder PDF anhängen","Composer":"Zusammenstellen","Annuler":"Abbrechen","Composition en cours… {0} s":"Wird zusammengestellt… {0} s","{0} caractères reçus":"{0} Zeichen empfangen","{0} images au plus.":"Höchstens {0} Bilder.","Joindre une photo (JPG, PNG) ou un PDF.":"Hängen Sie ein Foto (JPG, PNG) oder ein PDF an.","Fichier illisible : {0}":"Unlesbare Datei: {0}","Retirer":"Entfernen","Connectez-vous à votre compte pour décrire une scène.":"Melden Sie sich bei Ihrem Konto an, um eine Szene zu beschreiben.","« Décrire une scène » est réservé aux comptes.":"„Szene beschreiben“ ist Konten vorbehalten.","Créer mon compte gratuit":"Mein kostenloses Konto erstellen","Abonnement ou essai en cours requis.":"Abonnement oder laufende Testphase erforderlich.","Quota atteint : {0} scènes par {1} jours.":"Kontingent erreicht: {0} Szenen in {1} Tagen.","Prochaine scène possible le {0}.":"Nächste Szene möglich am {0}.","Cette scène a épuisé ses appels : recommencez une composition.":"Diese Szene hat ihre Aufrufe aufgebraucht: Beginnen Sie eine neue Zusammenstellung.","Trop d’appels ces 30 derniers jours : réessayez plus tard.":"Zu viele Aufrufe in den letzten 30 Tagen: Versuchen Sie es später erneut.","Service saturé : réessayez dans quelques heures.":"Dienst ausgelastet: Versuchen Sie es in einigen Stunden erneut.","Service pas encore ouvert.":"Dienst noch nicht geöffnet.","Demande refusée : {0}":"Anfrage abgelehnt: {0}","Échec du service ({0}). Réessayez dans un instant.":"Dienstfehler ({0}). Versuchen Sie es gleich noch einmal.","Le modèle n’a pas abouti : simplifiez la description, puis relancez. Cet essai ne compte pas dans votre quota.":"Das Modell ist nicht zum Ziel gekommen: Vereinfachen Sie die Beschreibung und starten Sie erneut. Dieser Versuch zählt nicht für Ihr Kontingent.","Le modèle n’a pas abouti : simplifiez la description, puis relancez.":"Das Modell ist nicht zum Ziel gekommen: Vereinfachen Sie die Beschreibung und starten Sie erneut.","Le modèle a refusé la demande.":"Das Modell hat die Anfrage abgelehnt.","Scène trop longue : décrivez-en une partie, puis complétez par « Modifier ».":"Szene zu lang: Beschreiben Sie einen Teil davon und ergänzen Sie dann mit „Ändern“.","Réponse du modèle illisible.":"Antwort des Modells unlesbar.","Erreur du service de génération : réessayez dans un instant.":"Fehler des Generierungsdienstes: Versuchen Sie es gleich noch einmal.","Composition annulée.":"Zusammenstellung abgebrochen.","Service injoignable : pas encore ouvert, ou réseau indisponible.":"Dienst nicht erreichbar: noch nicht geöffnet oder Netzwerk nicht verfügbar.","Le flux s’est interrompu avant la fin.":"Der Datenstrom wurde vor dem Ende unterbrochen.","Décrivez la scène en quelques phrases.":"Beschreiben Sie die Szene in wenigen Sätzen.","La scène composée n’est pas gardée : une nouvelle composition la remplace. Continuer ?":"Die zusammengestellte Szene ist nicht gespeichert: Eine neue Zusammenstellung ersetzt sie. Fortfahren?","Réponse illisible : nouvelle tentative…":"Unlesbare Antwort: neuer Versuch…","Aucun objet posable : correction automatique…":"Kein platzierbares Objekt: automatische Korrektur…","Plan — ":"Plan — ","scène":"Szene","Le plan n’a pas pu être posé sous la scène (stockage du navigateur ?).":"Der Plan konnte nicht unter die Szene gelegt werden (Browserspeicher?).","Plan joint":"Angehängter Plan","Plans joints":"Angehängte Pläne","« Décrire un objet » est indisponible.":"„Objekt beschreiben“ ist nicht verfügbar.","hors tout {0} × {1} × {2} cm":"Gesamtmaß {0} × {1} × {2} cm","« Décrire un objet » est ouvert : « Fabriquer », puis « Garder dans Ma bibliothèque ». La boîte sera remplacée par l’objet.":"„Objekt beschreiben“ ist geöffnet: „Bauen“, dann „In Meine Bibliothek übernehmen“. Die Box wird durch das Objekt ersetzt.","objet décrit":"beschriebenes Objekt","Avant composition — ":"Vor der Zusammenstellung — ","Sauvegarde impossible : stockage du navigateur plein.":"Speichern nicht möglich: Browserspeicher voll.","Scène gardée dans vos scènes enregistrées.":"Szene in Ihre gespeicherten Szenen übernommen.","Composition annulée : la scène d’avant est revenue.":"Zusammenstellung rückgängig gemacht: Die vorherige Szene ist wiederhergestellt.","{0} objets posés":"{0} Objekte platziert","{0} à fabriquer":"{0} zu bauen","{0} réglages corrigés":"{0} Einstellungen korrigiert","{0} objets écartés":"{0} Objekte verworfen","{0} chevauchements":"{0} Überschneidungen","Hypothèses du modèle ({0})":"Annahmen des Modells ({0})","chevauchement de {0} m² au sol : {1} / {2}":"Überschneidung von {0} m² am Boden: {1} / {2}","Demander une correction":"Korrektur anfordern","Contrôle":"Prüfung","À fabriquer (absent de BPO) :":"Zu bauen (nicht in BPO):","En cours…":"Läuft…","Fabriquer":"Bauen","fabriqué":"gebaut","Plan joint posé sous la scène, à l’échelle lue":"Angehängter Plan unter die Szene gelegt, im erkannten Maßstab","Modifier : « agrandis la piscine à 10 × 5 m et décale-la vers l’ouest »":"Ändern: „vergrößere den Pool auf 10 × 5 m und verschiebe ihn nach Westen“","Modifier":"Ändern","Garder dans mes scènes":"In meine Szenen übernehmen","Gardée ✓":"Übernommen ✓","Annuler la composition":"Zusammenstellung rückgängig machen","Revenir à la scène d’avant ? La scène composée est perdue.":"Zur vorherigen Szene zurückkehren? Die zusammengestellte Szene geht verloren.","Scènes : {0} sur {1} par {2} jours.":"Szenen: {0} von {1} in {2} Tagen.","Garder la scène composée dans vos scènes ? (Annuler : revenir à la scène d’avant)":"Die zusammengestellte Szene in Ihre Szenen übernehmen? (Abbrechen: zur vorherigen Szene zurückkehren)","1 objet posé":"1 Objekt platziert","1 réglage corrigé":"1 Einstellung korrigiert","1 objet écarté":"1 Objekt verworfen","1 chevauchement":"1 Überschneidung","Scène composée en {0} s.":"Szene in {0} s zusammengestellt.","Scène trop grande pour être envoyée au modèle : composez-en une partie à la fois.":"Szene zu groß, um sie an das Modell zu senden: Stellen Sie sie Teil für Teil zusammen.","tableau attendu, écarté : {0}":"Array erwartet, verworfen: {0}","Ce qui part chez Anthropic (Claude) : la description, les images jointes et, pour une modification, la scène affichée (ses objets, leurs réglages, leurs noms). Rien de Ma bibliothèque. Chaque scène compte dans votre quota.":"Was an Anthropic (Claude) geht: die Beschreibung, die angehängten Bilder und, bei einer Änderung, die angezeigte Szene (ihre Objekte, deren Einstellungen, deren Namen). Nichts aus Meiner Bibliothek. Jede Szene zählt für Ihr Kontingent.","Image trop lourde, même réduite : {0}":"Bild zu groß, auch verkleinert: {0}","Prochain appel possible le {0}.":"Nächster Aufruf möglich am {0}.","La scène composée n’est plus affichée : rouvrez « {0} » dans vos scènes enregistrées, puis relancez.":"Die zusammengestellte Szene wird nicht mehr angezeigt: Öffnen Sie „{0}“ in Ihren gespeicherten Szenen erneut und versuchen Sie es noch einmal.","Aucun objet posable dans la réponse du modèle : la scène reste telle quelle.":"Kein platzierbares Objekt in der Antwort des Modells: Die Szene bleibt unverändert.","La scène d’avant est enregistrée sous « {0} ».":"Die vorherige Szene ist als „{0}“ gespeichert.","Une autre scène est ouverte : la composition non gardée est abandonnée.":"Eine andere Szene ist geöffnet: Die nicht gespeicherte Zusammenstellung wird verworfen.","Scène gardée sous « {0} », pas affichée : rouvrez-la dans vos scènes enregistrées pour la modifier.":"Szene als „{0}“ gespeichert, nicht angezeigt: Öffnen Sie sie in Ihren gespeicherten Szenen erneut, um sie zu ändern."},"pt":{"plus de {0} objets : les suivants sont écartés":"mais de {0} objetos: os seguintes são descartados","objet illisible":"objeto ilegível","type inconnu de BPO, objet écarté":"tipo desconhecido do BPO, objeto descartado","réglage inconnu écarté : {0}":"ajuste desconhecido descartado: {0}","valeur non numérique écartée : {0}":"valor não numérico descartado: {0}","{0} = {1} hors bornes, ramené à {2}":"{0} = {1} fora dos limites, ajustado para {2}","valeur hors liste écartée : {0} = {1}":"valor fora da lista descartado: {0} = {1}","valeur d’un autre type écartée : {0}":"valor de outro tipo descartado: {0}","hauteurs d’étage vides, écartées":"alturas de piso vazias, descartadas","réglage écarté : {0}":"ajuste descartado: {0}","nombre de niveaux aligné sur les hauteurs : {0}":"número de pisos alinhado com as alturas: {0}","objet à fabriquer":"objeto a fabricar","Scène décrite":"Cena descrita","À fabriquer : ":"A fabricar: ","Scène":"Cena","Fermer":"Fechar","Décrire une scène":"Descrever uma cena","Exemple : une maison de plain-pied de 14 × 10 m au milieu d’un terrain de 30 × 40 m clos d’un grillage vert, une piscine de 8 × 4 au sud, deux places de stationnement près du portail.":"Exemplo: uma moradia térrea de 14 × 10 m no meio de um terreno de 30 × 40 m vedado com rede verde, uma piscina de 8 × 4 a sul, dois lugares de estacionamento junto ao portão.","Joindre une photo, un plan ou un PDF":"Juntar uma foto, uma planta ou um PDF","Composer":"Compor","Annuler":"Cancelar","Composition en cours… {0} s":"Composição em curso… {0} s","{0} caractères reçus":"{0} caracteres recebidos","{0} images au plus.":"{0} imagens no máximo.","Joindre une photo (JPG, PNG) ou un PDF.":"Junte uma foto (JPG, PNG) ou um PDF.","Fichier illisible : {0}":"Ficheiro ilegível: {0}","Retirer":"Remover","Connectez-vous à votre compte pour décrire une scène.":"Inicie sessão na sua conta para descrever uma cena.","« Décrire une scène » est réservé aux comptes.":"«Descrever uma cena» está reservado a contas registadas.","Créer mon compte gratuit":"Criar a minha conta gratuita","Abonnement ou essai en cours requis.":"É necessária uma subscrição ou um período experimental em curso.","Quota atteint : {0} scènes par {1} jours.":"Quota atingida: {0} cenas a cada {1} dias.","Prochaine scène possible le {0}.":"Próxima cena possível a partir de {0}.","Cette scène a épuisé ses appels : recommencez une composition.":"Esta cena esgotou as suas chamadas: recomece uma composição.","Trop d’appels ces 30 derniers jours : réessayez plus tard.":"Demasiadas chamadas nos últimos 30 dias: tente novamente mais tarde.","Service saturé : réessayez dans quelques heures.":"Serviço saturado: tente novamente dentro de algumas horas.","Service pas encore ouvert.":"Serviço ainda não aberto.","Demande refusée : {0}":"Pedido recusado: {0}","Échec du service ({0}). Réessayez dans un instant.":"Falha do serviço ({0}). Tente novamente dentro de instantes.","Le modèle n’a pas abouti : simplifiez la description, puis relancez. Cet essai ne compte pas dans votre quota.":"O modelo não chegou ao fim: simplifique a descrição e volte a lançar. Esta tentativa não conta para a sua quota.","Le modèle n’a pas abouti : simplifiez la description, puis relancez.":"O modelo não chegou ao fim: simplifique a descrição e volte a lançar.","Le modèle a refusé la demande.":"O modelo recusou o pedido.","Scène trop longue : décrivez-en une partie, puis complétez par « Modifier ».":"Cena demasiado longa: descreva uma parte e depois complete com «Modificar».","Réponse du modèle illisible.":"Resposta do modelo ilegível.","Erreur du service de génération : réessayez dans un instant.":"Erro do serviço de geração: tente novamente dentro de instantes.","Composition annulée.":"Composição cancelada.","Service injoignable : pas encore ouvert, ou réseau indisponible.":"Serviço inacessível: ainda não aberto ou rede indisponível.","Le flux s’est interrompu avant la fin.":"O fluxo foi interrompido antes do fim.","Décrivez la scène en quelques phrases.":"Descreva a cena em poucas frases.","La scène composée n’est pas gardée : une nouvelle composition la remplace. Continuer ?":"A cena composta não está guardada: uma nova composição substitui-a. Continuar?","Réponse illisible : nouvelle tentative…":"Resposta ilegível: nova tentativa…","Aucun objet posable : correction automatique…":"Nenhum objeto colocável: correção automática…","Plan — ":"Planta — ","scène":"cena","Le plan n’a pas pu être posé sous la scène (stockage du navigateur ?).":"Não foi possível colocar a planta sob a cena (armazenamento do navegador?).","Plan joint":"Planta junta","Plans joints":"Plantas juntas","« Décrire un objet » est indisponible.":"«Descrever um objeto» está indisponível.","hors tout {0} × {1} × {2} cm":"dimensões totais {0} × {1} × {2} cm","« Décrire un objet » est ouvert : « Fabriquer », puis « Garder dans Ma bibliothèque ». La boîte sera remplacée par l’objet.":"«Descrever um objeto» está aberto: «Fabricar» e depois «Guardar na Minha biblioteca». A caixa será substituída pelo objeto.","objet décrit":"objeto descrito","Avant composition — ":"Antes da composição — ","Sauvegarde impossible : stockage du navigateur plein.":"Impossível guardar: armazenamento do navegador cheio.","Scène gardée dans vos scènes enregistrées.":"Cena adicionada às suas cenas guardadas.","Composition annulée : la scène d’avant est revenue.":"Composição anulada: a cena anterior foi reposta.","{0} objets posés":"{0} objetos colocados","{0} à fabriquer":"{0} a fabricar","{0} réglages corrigés":"{0} ajustes corrigidos","{0} objets écartés":"{0} objetos descartados","{0} chevauchements":"{0} sobreposições","Hypothèses du modèle ({0})":"Hipóteses do modelo ({0})","chevauchement de {0} m² au sol : {1} / {2}":"sobreposição de {0} m² no solo: {1} / {2}","Demander une correction":"Pedir uma correção","Contrôle":"Controlo","À fabriquer (absent de BPO) :":"A fabricar (inexistente no BPO):","En cours…":"Em curso…","Fabriquer":"Fabricar","fabriqué":"fabricado","Plan joint posé sous la scène, à l’échelle lue":"Planta junta colocada sob a cena, à escala lida","Modifier : « agrandis la piscine à 10 × 5 m et décale-la vers l’ouest »":"Modificar: «aumenta a piscina para 10 × 5 m e desloca-a para oeste»","Modifier":"Modificar","Garder dans mes scènes":"Guardar nas minhas cenas","Gardée ✓":"Guardada ✓","Annuler la composition":"Anular a composição","Revenir à la scène d’avant ? La scène composée est perdue.":"Voltar à cena anterior? A cena composta perde-se.","Scènes : {0} sur {1} par {2} jours.":"Cenas: {0} de {1} a cada {2} dias.","Garder la scène composée dans vos scènes ? (Annuler : revenir à la scène d’avant)":"Guardar a cena composta nas suas cenas? (Cancelar: voltar à cena anterior)","1 objet posé":"1 objeto colocado","1 réglage corrigé":"1 parâmetro corrigido","1 objet écarté":"1 objeto rejeitado","1 chevauchement":"1 sobreposição","Scène composée en {0} s.":"Cena composta em {0} s.","Scène trop grande pour être envoyée au modèle : composez-en une partie à la fois.":"Cena demasiado grande para enviar ao modelo: componha-a por partes.","tableau attendu, écarté : {0}":"tabela esperada, descartado: {0}","Ce qui part chez Anthropic (Claude) : la description, les images jointes et, pour une modification, la scène affichée (ses objets, leurs réglages, leurs noms). Rien de Ma bibliothèque. Chaque scène compte dans votre quota.":"O que é enviado para a Anthropic (Claude): a descrição, as imagens juntas e, numa alteração, a cena apresentada (os seus objetos, as suas definições, os seus nomes). Nada da Minha biblioteca. Cada cena conta para a sua quota.","Image trop lourde, même réduite : {0}":"Imagem demasiado pesada, mesmo reduzida: {0}","Prochain appel possible le {0}.":"Próxima chamada possível a partir de {0}.","La scène composée n’est plus affichée : rouvrez « {0} » dans vos scènes enregistrées, puis relancez.":"A cena composta já não está apresentada: reabra «{0}» nas suas cenas guardadas e tente de novo.","Aucun objet posable dans la réponse du modèle : la scène reste telle quelle.":"Nenhum objeto colocável na resposta do modelo: a cena fica como está.","La scène d’avant est enregistrée sous « {0} ».":"A cena anterior foi guardada como «{0}».","Une autre scène est ouverte : la composition non gardée est abandonnée.":"Está aberta outra cena: a composição não guardada é abandonada.","Scène gardée sous « {0} », pas affichée : rouvrez-la dans vos scènes enregistrées pour la modifier.":"Cena guardada como «{0}», não apresentada: reabra-a nas suas cenas guardadas para a alterar."},"hu":{"plus de {0} objets : les suivants sont écartés":"több mint {0} objektum: a továbbiak elvetve","objet illisible":"olvashatatlan objektum","type inconnu de BPO, objet écarté":"a BPO számára ismeretlen típus, objektum elvetve","réglage inconnu écarté : {0}":"ismeretlen beállítás elvetve: {0}","valeur non numérique écartée : {0}":"nem numerikus érték elvetve: {0}","{0} = {1} hors bornes, ramené à {2}":"{0} = {1} a határokon kívül, {2} értékre igazítva","valeur hors liste écartée : {0} = {1}":"listán kívüli érték elvetve: {0} = {1}","valeur d’un autre type écartée : {0}":"más típusú érték elvetve: {0}","hauteurs d’étage vides, écartées":"üres szintmagasságok elvetve","réglage écarté : {0}":"beállítás elvetve: {0}","nombre de niveaux aligné sur les hauteurs : {0}":"a szintek száma a magasságokhoz igazítva: {0}","objet à fabriquer":"elkészítendő objektum","Scène décrite":"Leírt jelenet","À fabriquer : ":"Elkészítendő: ","Scène":"Jelenet","Fermer":"Bezárás","Décrire une scène":"Jelenet leírása","Exemple : une maison de plain-pied de 14 × 10 m au milieu d’un terrain de 30 × 40 m clos d’un grillage vert, une piscine de 8 × 4 au sud, deux places de stationnement près du portail.":"Példa: egy 14 × 10 m-es földszintes ház egy 30 × 40 m-es, zöld dróthálóval körbekerített telek közepén, egy 8 × 4-es medence a déli oldalon, két parkolóhely a kapu mellett.","Joindre une photo, un plan ou un PDF":"Fénykép, alaprajz vagy PDF csatolása","Composer":"Összeállítás","Annuler":"Mégse","Composition en cours… {0} s":"Összeállítás folyamatban… {0} s","{0} caractères reçus":"{0} karakter érkezett","{0} images au plus.":"Legfeljebb {0} kép.","Joindre une photo (JPG, PNG) ou un PDF.":"Csatoljon fényképet (JPG, PNG) vagy PDF-et.","Fichier illisible : {0}":"Olvashatatlan fájl: {0}","Retirer":"Eltávolítás","Connectez-vous à votre compte pour décrire une scène.":"Jelentkezzen be a fiókjába egy jelenet leírásához.","« Décrire une scène » est réservé aux comptes.":"A „Jelenet leírása” csak fiókkal érhető el.","Créer mon compte gratuit":"Ingyenes fiókom létrehozása","Abonnement ou essai en cours requis.":"Előfizetés vagy folyamatban lévő próbaidőszak szükséges.","Quota atteint : {0} scènes par {1} jours.":"Kvóta elérve: {0} jelenet {1} naponta.","Prochaine scène possible le {0}.":"A következő jelenet ekkortól lehetséges: {0}.","Cette scène a épuisé ses appels : recommencez une composition.":"Ez a jelenet elhasználta a hívásait: kezdjen új összeállítást.","Trop d’appels ces 30 derniers jours : réessayez plus tard.":"Túl sok hívás az elmúlt 30 napban: próbálja újra később.","Service saturé : réessayez dans quelques heures.":"A szolgáltatás túlterhelt: próbálja újra néhány óra múlva.","Service pas encore ouvert.":"A szolgáltatás még nem indult el.","Demande refusée : {0}":"Kérés elutasítva: {0}","Échec du service ({0}). Réessayez dans un instant.":"Szolgáltatáshiba ({0}). Próbálja újra egy pillanat múlva.","Le modèle n’a pas abouti : simplifiez la description, puis relancez. Cet essai ne compte pas dans votre quota.":"A modell nem jutott el az eredményig: egyszerűsítse a leírást, majd indítsa újra. Ez a próbálkozás nem számít bele a kvótájába.","Le modèle n’a pas abouti : simplifiez la description, puis relancez.":"A modell nem jutott el az eredményig: egyszerűsítse a leírást, majd indítsa újra.","Le modèle a refusé la demande.":"A modell elutasította a kérést.","Scène trop longue : décrivez-en une partie, puis complétez par « Modifier ».":"Túl hosszú jelenet: írja le egy részét, majd egészítse ki a „Módosítás” gombbal.","Réponse du modèle illisible.":"A modell válasza olvashatatlan.","Erreur du service de génération : réessayez dans un instant.":"A generáló szolgáltatás hibája: próbálja újra egy pillanat múlva.","Composition annulée.":"Összeállítás megszakítva.","Service injoignable : pas encore ouvert, ou réseau indisponible.":"A szolgáltatás nem érhető el: még nem indult el, vagy nincs hálózat.","Le flux s’est interrompu avant la fin.":"Az adatfolyam a vége előtt megszakadt.","Décrivez la scène en quelques phrases.":"Írja le a jelenetet néhány mondatban.","La scène composée n’est pas gardée : une nouvelle composition la remplace. Continuer ?":"Az összeállított jelenet nincs mentve: egy új összeállítás felülírja. Folytatja?","Réponse illisible : nouvelle tentative…":"Olvashatatlan válasz: újrapróbálkozás…","Aucun objet posable : correction automatique…":"Nincs elhelyezhető objektum: automatikus javítás…","Plan — ":"Alaprajz — ","scène":"jelenet","Le plan n’a pas pu être posé sous la scène (stockage du navigateur ?).":"Az alaprajzot nem sikerült a jelenet alá helyezni (böngészőtárhely?).","Plan joint":"Csatolt alaprajz","Plans joints":"Csatolt alaprajzok","« Décrire un objet » est indisponible.":"Az „Objektum leírása” nem érhető el.","hors tout {0} × {1} × {2} cm":"befoglaló méret {0} × {1} × {2} cm","« Décrire un objet » est ouvert : « Fabriquer », puis « Garder dans Ma bibliothèque ». La boîte sera remplacée par l’objet.":"Az „Objektum leírása” megnyílt: „Elkészítés”, majd „Mentés a Saját könyvtárba”. A doboz helyére az objektum kerül.","objet décrit":"leírt objektum","Avant composition — ":"Összeállítás előtt — ","Sauvegarde impossible : stockage du navigateur plein.":"A mentés nem sikerült: a böngésző tárhelye megtelt.","Scène gardée dans vos scènes enregistrées.":"A jelenet bekerült a mentett jelenetei közé.","Composition annulée : la scène d’avant est revenue.":"Összeállítás visszavonva: az előző jelenet visszaállt.","{0} objets posés":"{0} objektum elhelyezve","{0} à fabriquer":"{0} elkészítendő","{0} réglages corrigés":"{0} beállítás javítva","{0} objets écartés":"{0} objektum elvetve","{0} chevauchements":"{0} átfedés","Hypothèses du modèle ({0})":"A modell feltevései ({0})","chevauchement de {0} m² au sol : {1} / {2}":"{0} m² átfedés a talajon: {1} / {2}","Demander une correction":"Javítás kérése","Contrôle":"Ellenőrzés","À fabriquer (absent de BPO) :":"Elkészítendő (nincs a BPO-ban):","En cours…":"Folyamatban…","Fabriquer":"Elkészítés","fabriqué":"elkészült","Plan joint posé sous la scène, à l’échelle lue":"Csatolt alaprajz a jelenet alá helyezve, a leolvasott méretarányban","Modifier : « agrandis la piscine à 10 × 5 m et décale-la vers l’ouest »":"Módosítás: „nagyítsd meg a medencét 10 × 5 m-re, és told el nyugat felé”","Modifier":"Módosítás","Garder dans mes scènes":"Mentés a jeleneteim közé","Gardée ✓":"Mentve ✓","Annuler la composition":"Összeállítás visszavonása","Revenir à la scène d’avant ? La scène composée est perdue.":"Visszatér az előző jelenethez? Az összeállított jelenet elvész.","Scènes : {0} sur {1} par {2} jours.":"Jelenetek: {0} / {1}, {2} naponta.","Garder la scène composée dans vos scènes ? (Annuler : revenir à la scène d’avant)":"Menti az összeállított jelenetet a jelenetei közé? (Mégse: vissza az előző jelenethez)","1 objet posé":"1 objektum elhelyezve","1 réglage corrigé":"1 beállítás javítva","1 objet écarté":"1 objektum elvetve","1 chevauchement":"1 átfedés","Scène composée en {0} s.":"A jelenet {0} mp alatt elkészült.","Scène trop grande pour être envoyée au modèle : composez-en une partie à la fois.":"A jelenet túl nagy a modellnek: állítsa össze részenként.","tableau attendu, écarté : {0}":"tömb várt, elvetve: {0}","Ce qui part chez Anthropic (Claude) : la description, les images jointes et, pour une modification, la scène affichée (ses objets, leurs réglages, leurs noms). Rien de Ma bibliothèque. Chaque scène compte dans votre quota.":"Az Anthropic (Claude) ezeket kapja meg: a leírást, a csatolt képeket és módosításkor a megjelenített jelenetet (objektumait, azok beállításait és nevét). A Saját könyvtárból semmit. Minden jelenet beleszámít a kvótájába.","Image trop lourde, même réduite : {0}":"Túl nagy kép, kicsinyítve is: {0}","Prochain appel possible le {0}.":"A következő hívás ekkortól lehetséges: {0}.","La scène composée n’est plus affichée : rouvrez « {0} » dans vos scènes enregistrées, puis relancez.":"Az összeállított jelenet már nem látható: nyissa meg újra a(z) „{0}” jelenetet a mentett jelenetek közül, majd próbálja újra.","Aucun objet posable dans la réponse du modèle : la scène reste telle quelle.":"A modell válaszában nincs elhelyezhető objektum: a jelenet változatlan marad.","La scène d’avant est enregistrée sous « {0} ».":"Az előző jelenet „{0}” néven mentve.","Une autre scène est ouverte : la composition non gardée est abandonnée.":"Másik jelenet van megnyitva: a nem mentett összeállítás elvetve.","Scène gardée sous « {0} », pas affichée : rouvrez-la dans vos scènes enregistrées pour la modifier.":"A jelenet „{0}” néven mentve, nem látható: a módosításhoz nyissa meg újra a mentett jelenetek közül."},"zh":{"plus de {0} objets : les suivants sont écartés":"超过 {0} 个对象：其余的已舍弃","objet illisible":"无法读取的对象","type inconnu de BPO, objet écarté":"BPO 未知的类型，对象已舍弃","réglage inconnu écarté : {0}":"已舍弃未知设置：{0}","valeur non numérique écartée : {0}":"已舍弃非数值：{0}","{0} = {1} hors bornes, ramené à {2}":"{0} = {1} 超出范围，已调整为 {2}","valeur hors liste écartée : {0} = {1}":"已舍弃不在列表中的值：{0} = {1}","valeur d’un autre type écartée : {0}":"已舍弃类型不符的值：{0}","hauteurs d’étage vides, écartées":"楼层高度为空，已舍弃","réglage écarté : {0}":"已舍弃设置：{0}","nombre de niveaux aligné sur les hauteurs : {0}":"楼层数已按层高对齐：{0}","objet à fabriquer":"待制作对象","Scène décrite":"描述的场景","À fabriquer : ":"待制作： ","Scène":"场景","Fermer":"关闭","Décrire une scène":"描述场景","Exemple : une maison de plain-pied de 14 × 10 m au milieu d’un terrain de 30 × 40 m clos d’un grillage vert, une piscine de 8 × 4 au sud, deux places de stationnement près du portail.":"示例：一栋 14 × 10 m 的平房，位于一块 30 × 40 m、以绿色铁丝网围合的地块中央，南侧有一个 8 × 4 的泳池，大门附近有两个停车位。","Joindre une photo, un plan ou un PDF":"附加照片、平面图或 PDF","Composer":"生成","Annuler":"取消","Composition en cours… {0} s":"正在生成… {0} s","{0} caractères reçus":"已接收 {0} 个字符","{0} images au plus.":"最多 {0} 张图片。","Joindre une photo (JPG, PNG) ou un PDF.":"请附加照片（JPG、PNG）或 PDF。","Fichier illisible : {0}":"无法读取的文件：{0}","Retirer":"移除","Connectez-vous à votre compte pour décrire une scène.":"请登录您的账户以描述场景。","« Décrire une scène » est réservé aux comptes.":"“描述场景”仅限注册账户使用。","Créer mon compte gratuit":"创建我的免费账户","Abonnement ou essai en cours requis.":"需要订阅或正在进行的试用。","Quota atteint : {0} scènes par {1} jours.":"已达配额：每 {1} 天 {0} 个场景。","Prochaine scène possible le {0}.":"下一个场景可于 {0} 生成。","Cette scène a épuisé ses appels : recommencez une composition.":"此场景的调用次数已用完：请重新生成。","Trop d’appels ces 30 derniers jours : réessayez plus tard.":"过去 30 天调用次数过多：请稍后再试。","Service saturé : réessayez dans quelques heures.":"服务繁忙：请几小时后再试。","Service pas encore ouvert.":"服务尚未开放。","Demande refusée : {0}":"请求被拒绝：{0}","Échec du service ({0}). Réessayez dans un instant.":"服务故障（{0}）。请稍后再试。","Le modèle n’a pas abouti : simplifiez la description, puis relancez. Cet essai ne compte pas dans votre quota.":"模型未能完成：请简化描述后重新运行。此次尝试不计入您的配额。","Le modèle n’a pas abouti : simplifiez la description, puis relancez.":"模型未能完成：请简化描述后重新运行。","Le modèle a refusé la demande.":"模型拒绝了该请求。","Scène trop longue : décrivez-en une partie, puis complétez par « Modifier ».":"场景过长：请先描述其中一部分，再通过“修改”补充。","Réponse du modèle illisible.":"模型响应无法读取。","Erreur du service de génération : réessayez dans un instant.":"生成服务出错：请稍后再试。","Composition annulée.":"已取消生成。","Service injoignable : pas encore ouvert, ou réseau indisponible.":"无法连接服务：尚未开放，或网络不可用。","Le flux s’est interrompu avant la fin.":"数据流在结束前中断。","Décrivez la scène en quelques phrases.":"请用几句话描述场景。","La scène composée n’est pas gardée : une nouvelle composition la remplace. Continuer ?":"生成的场景尚未保存：新的生成将替换它。是否继续？","Réponse illisible : nouvelle tentative…":"响应无法读取：正在重试…","Aucun objet posable : correction automatique…":"没有可放置的对象：正在自动修正…","Plan — ":"平面图 — ","scène":"场景","Le plan n’a pas pu être posé sous la scène (stockage du navigateur ?).":"无法将平面图放置在场景下方（浏览器存储？）。","Plan joint":"附加平面图","Plans joints":"附加平面图","« Décrire un objet » est indisponible.":"“描述对象”不可用。","hors tout {0} × {1} × {2} cm":"外形尺寸 {0} × {1} × {2} cm","« Décrire un objet » est ouvert : « Fabriquer », puis « Garder dans Ma bibliothèque ». La boîte sera remplacée par l’objet.":"“描述对象”已打开：先点“制作”，再点“保存到我的库”。该方块将被替换为对象。","objet décrit":"描述的对象","Avant composition — ":"生成前 — ","Sauvegarde impossible : stockage du navigateur plein.":"无法保存：浏览器存储已满。","Scène gardée dans vos scènes enregistrées.":"场景已加入您的已保存场景。","Composition annulée : la scène d’avant est revenue.":"已撤销生成：已恢复之前的场景。","{0} objets posés":"已放置 {0} 个对象","{0} à fabriquer":"{0} 个待制作","{0} réglages corrigés":"已修正 {0} 项设置","{0} objets écartés":"已舍弃 {0} 个对象","{0} chevauchements":"{0} 处重叠","Hypothèses du modèle ({0})":"模型的假设（{0}）","chevauchement de {0} m² au sol : {1} / {2}":"地面重叠 {0} m²：{1} / {2}","Demander une correction":"请求修正","Contrôle":"检查","À fabriquer (absent de BPO) :":"待制作（BPO 中没有）：","En cours…":"进行中…","Fabriquer":"制作","fabriqué":"已制作","Plan joint posé sous la scène, à l’échelle lue":"附加平面图已放置在场景下方，按识别出的比例","Modifier : « agrandis la piscine à 10 × 5 m et décale-la vers l’ouest »":"修改：“将泳池扩大到 10 × 5 m 并向西移动”","Modifier":"修改","Garder dans mes scènes":"保存到我的场景","Gardée ✓":"已保存 ✓","Annuler la composition":"撤销生成","Revenir à la scène d’avant ? La scène composée est perdue.":"返回之前的场景？生成的场景将丢失。","Scènes : {0} sur {1} par {2} jours.":"场景：{0} / {1}，每 {2} 天。","Garder la scène composée dans vos scènes ? (Annuler : revenir à la scène d’avant)":"将生成的场景保存到您的场景中？（取消：返回之前的场景）","1 objet posé":"已放置 1 个对象","1 réglage corrigé":"已修正 1 项设置","1 objet écarté":"已舍弃 1 个对象","1 chevauchement":"1 处重叠","Scène composée en {0} s.":"场景已在 {0} 秒内生成。","Scène trop grande pour être envoyée au modèle : composez-en une partie à la fois.":"场景过大，无法发送给模型：请分部分生成。","tableau attendu, écarté : {0}":"应为数组，已舍弃：{0}","Ce qui part chez Anthropic (Claude) : la description, les images jointes et, pour une modification, la scène affichée (ses objets, leurs réglages, leurs noms). Rien de Ma bibliothèque. Chaque scène compte dans votre quota.":"发送给 Anthropic (Claude) 的内容：描述、附加的图片，以及修改时当前显示的场景（其中的对象、对象的设置和名称）。不发送我的库中的任何内容。每个场景都计入您的配额。","Image trop lourde, même réduite : {0}":"图片过大，缩小后仍超限：{0}","Prochain appel possible le {0}.":"下一次调用可于 {0} 进行。","La scène composée n’est plus affichée : rouvrez « {0} » dans vos scènes enregistrées, puis relancez.":"生成的场景已不再显示：请在已保存场景中重新打开“{0}”，然后重试。","Aucun objet posable dans la réponse du modèle : la scène reste telle quelle.":"模型的回答中没有可放置的对象：场景保持不变。","La scène d’avant est enregistrée sous « {0} ».":"之前的场景已保存为“{0}”。","Une autre scène est ouverte : la composition non gardée est abandonnée.":"已打开另一个场景：未保存的生成已放弃。","Scène gardée sous « {0} », pas affichée : rouvrez-la dans vos scènes enregistrées pour la modifier.":"场景已保存为“{0}”，当前未显示：请在已保存场景中重新打开后再修改。"},"ja":{"plus de {0} objets : les suivants sont écartés":"オブジェクトが {0} 個を超えています：以降は除外されます","objet illisible":"読み取れないオブジェクト","type inconnu de BPO, objet écarté":"BPO にない種類のため、オブジェクトを除外","réglage inconnu écarté : {0}":"不明な設定を除外：{0}","valeur non numérique écartée : {0}":"数値でない値を除外：{0}","{0} = {1} hors bornes, ramené à {2}":"{0} = {1} は範囲外のため {2} に補正","valeur hors liste écartée : {0} = {1}":"リストにない値を除外：{0} = {1}","valeur d’un autre type écartée : {0}":"型の異なる値を除外：{0}","hauteurs d’étage vides, écartées":"空の階高を除外","réglage écarté : {0}":"設定を除外：{0}","nombre de niveaux aligné sur les hauteurs : {0}":"階数を階高に合わせました：{0}","objet à fabriquer":"作成するオブジェクト","Scène décrite":"説明されたシーン","À fabriquer : ":"作成待ち： ","Scène":"シーン","Fermer":"閉じる","Décrire une scène":"シーンを説明する","Exemple : une maison de plain-pied de 14 × 10 m au milieu d’un terrain de 30 × 40 m clos d’un grillage vert, une piscine de 8 × 4 au sud, deux places de stationnement près du portail.":"例：緑のフェンスで囲った 30 × 40 m の敷地の中央に 14 × 10 m の平屋、南側に 8 × 4 のプール、門の近くに駐車スペース 2 台分。","Joindre une photo, un plan ou un PDF":"写真・図面・PDF を添付","Composer":"生成","Annuler":"キャンセル","Composition en cours… {0} s":"生成中… {0} s","{0} caractères reçus":"{0} 文字を受信","{0} images au plus.":"画像は最大 {0} 枚です。","Joindre une photo (JPG, PNG) ou un PDF.":"写真（JPG、PNG）または PDF を添付してください。","Fichier illisible : {0}":"読み取れないファイル：{0}","Retirer":"削除","Connectez-vous à votre compte pour décrire une scène.":"シーンを説明するには、アカウントにログインしてください。","« Décrire une scène » est réservé aux comptes.":"「シーンを説明する」はアカウントをお持ちの方専用です。","Créer mon compte gratuit":"無料アカウントを作成","Abonnement ou essai en cours requis.":"サブスクリプションまたは試用期間中である必要があります。","Quota atteint : {0} scènes par {1} jours.":"利用枠の上限に達しました：{1} 日あたり {0} シーン。","Prochaine scène possible le {0}.":"次のシーンは {0} から可能です。","Cette scène a épuisé ses appels : recommencez une composition.":"このシーンは呼び出し回数を使い切りました：新しく生成し直してください。","Trop d’appels ces 30 derniers jours : réessayez plus tard.":"過去 30 日間の呼び出しが多すぎます：後でもう一度お試しください。","Service saturé : réessayez dans quelques heures.":"サービスが混雑しています：数時間後にもう一度お試しください。","Service pas encore ouvert.":"サービスはまだ開始されていません。","Demande refusée : {0}":"リクエストが拒否されました：{0}","Échec du service ({0}). Réessayez dans un instant.":"サービスエラー（{0}）。しばらくしてからもう一度お試しください。","Le modèle n’a pas abouti : simplifiez la description, puis relancez. Cet essai ne compte pas dans votre quota.":"モデルが完了できませんでした：説明を簡潔にしてから再実行してください。今回の試行は利用枠に計上されません。","Le modèle n’a pas abouti : simplifiez la description, puis relancez.":"モデルが完了できませんでした：説明を簡潔にしてから再実行してください。","Le modèle a refusé la demande.":"モデルがリクエストを拒否しました。","Scène trop longue : décrivez-en une partie, puis complétez par « Modifier ».":"シーンが長すぎます：一部を説明してから「変更」で補ってください。","Réponse du modèle illisible.":"モデルの応答を読み取れません。","Erreur du service de génération : réessayez dans un instant.":"生成サービスのエラー：しばらくしてからもう一度お試しください。","Composition annulée.":"生成をキャンセルしました。","Service injoignable : pas encore ouvert, ou réseau indisponible.":"サービスに接続できません：未開始か、ネットワークが利用できません。","Le flux s’est interrompu avant la fin.":"ストリームが途中で中断されました。","Décrivez la scène en quelques phrases.":"シーンを数文で説明してください。","La scène composée n’est pas gardée : une nouvelle composition la remplace. Continuer ?":"生成したシーンは保存されていません：新たに生成すると置き換えられます。続行しますか？","Réponse illisible : nouvelle tentative…":"応答を読み取れません：再試行中…","Aucun objet posable : correction automatique…":"配置できるオブジェクトがありません：自動修正中…","Plan — ":"図面 — ","scène":"シーン","Le plan n’a pas pu être posé sous la scène (stockage du navigateur ?).":"図面をシーンの下に配置できませんでした（ブラウザのストレージ？）。","Plan joint":"添付図面","Plans joints":"添付図面","« Décrire un objet » est indisponible.":"「オブジェクトを説明する」は利用できません。","hors tout {0} × {1} × {2} cm":"外形寸法 {0} × {1} × {2} cm","« Décrire un objet » est ouvert : « Fabriquer », puis « Garder dans Ma bibliothèque ». La boîte sera remplacée par l’objet.":"「オブジェクトを説明する」を開きました：「作成」、次に「マイライブラリに保存」。ボックスはオブジェクトに置き換えられます。","objet décrit":"説明されたオブジェクト","Avant composition — ":"生成前 — ","Sauvegarde impossible : stockage du navigateur plein.":"保存できません：ブラウザのストレージがいっぱいです。","Scène gardée dans vos scènes enregistrées.":"シーンを保存済みシーンに追加しました。","Composition annulée : la scène d’avant est revenue.":"生成を取り消しました：前のシーンに戻りました。","{0} objets posés":"{0} 個のオブジェクトを配置","{0} à fabriquer":"作成待ち {0} 件","{0} réglages corrigés":"{0} 件の設定を修正","{0} objets écartés":"{0} 個のオブジェクトを除外","{0} chevauchements":"{0} 件の重なり","Hypothèses du modèle ({0})":"モデルの仮定（{0}）","chevauchement de {0} m² au sol : {1} / {2}":"床面で {0} m² の重なり：{1} / {2}","Demander une correction":"修正を依頼","Contrôle":"チェック","À fabriquer (absent de BPO) :":"作成待ち（BPO にないもの）：","En cours…":"処理中…","Fabriquer":"作成","fabriqué":"作成済み","Plan joint posé sous la scène, à l’échelle lue":"添付図面をシーンの下に配置しました（読み取った縮尺）","Modifier : « agrandis la piscine à 10 × 5 m et décale-la vers l’ouest »":"変更：「プールを 10 × 5 m に広げて西へずらす」","Modifier":"変更","Garder dans mes scènes":"マイシーンに保存","Gardée ✓":"保存済み ✓","Annuler la composition":"生成を取り消す","Revenir à la scène d’avant ? La scène composée est perdue.":"前のシーンに戻しますか？生成したシーンは失われます。","Scènes : {0} sur {1} par {2} jours.":"シーン：{2} 日あたり {1} 件中 {0} 件。","Garder la scène composée dans vos scènes ? (Annuler : revenir à la scène d’avant)":"生成したシーンをマイシーンに保存しますか？（キャンセル：前のシーンに戻る）","1 objet posé":"1 個のオブジェクトを配置","1 réglage corrigé":"1 件の設定を修正","1 objet écarté":"1 個のオブジェクトを除外","1 chevauchement":"重なり 1 件","Scène composée en {0} s.":"シーンを {0} 秒で構成しました。","Scène trop grande pour être envoyée au modèle : composez-en une partie à la fois.":"シーンが大きすぎてモデルに送れません。部分ごとに構成してください。","tableau attendu, écarté : {0}":"配列が必要なため除外：{0}","Ce qui part chez Anthropic (Claude) : la description, les images jointes et, pour une modification, la scène affichée (ses objets, leurs réglages, leurs noms). Rien de Ma bibliothèque. Chaque scène compte dans votre quota.":"Anthropic (Claude) に送信される内容：説明文、添付画像、変更時は表示中のシーン（オブジェクト、その設定と名前）。マイライブラリの内容は送信されません。各シーンは利用枠に計上されます。","Image trop lourde, même réduite : {0}":"縮小しても画像が大きすぎます：{0}","Prochain appel possible le {0}.":"次の呼び出しは {0} から可能です。","La scène composée n’est plus affichée : rouvrez « {0} » dans vos scènes enregistrées, puis relancez.":"生成したシーンは表示されていません：保存済みシーンから「{0}」を開き直してから、もう一度お試しください。","Aucun objet posable dans la réponse du modèle : la scène reste telle quelle.":"モデルの回答に配置できるオブジェクトがありません：シーンはそのままです。","La scène d’avant est enregistrée sous « {0} ».":"前のシーンは「{0}」として保存されています。","Une autre scène est ouverte : la composition non gardée est abandonnée.":"別のシーンが開かれています：保存していない生成は破棄されます。","Scène gardée sous « {0} », pas affichée : rouvrez-la dans vos scènes enregistrées pour la modifier.":"シーンは「{0}」として保存済みで、表示されていません：変更するには保存済みシーンから開き直してください。"},"hi":{"plus de {0} objets : les suivants sont écartés":"{0} से अधिक ऑब्जेक्ट: बाकी हटा दिए गए","objet illisible":"अपठनीय ऑब्जेक्ट","type inconnu de BPO, objet écarté":"BPO के लिए अज्ञात प्रकार, ऑब्जेक्ट हटाया गया","réglage inconnu écarté : {0}":"अज्ञात सेटिंग हटाई गई: {0}","valeur non numérique écartée : {0}":"गैर-संख्यात्मक मान हटाया गया: {0}","{0} = {1} hors bornes, ramené à {2}":"{0} = {1} सीमा से बाहर, {2} पर लाया गया","valeur hors liste écartée : {0} = {1}":"सूची से बाहर का मान हटाया गया: {0} = {1}","valeur d’un autre type écartée : {0}":"दूसरे प्रकार का मान हटाया गया: {0}","hauteurs d’étage vides, écartées":"खाली मंज़िल ऊँचाइयाँ हटाई गईं","réglage écarté : {0}":"सेटिंग हटाई गई: {0}","nombre de niveaux aligné sur les hauteurs : {0}":"स्तरों की संख्या ऊँचाइयों के अनुसार की गई: {0}","objet à fabriquer":"बनाया जाने वाला ऑब्जेक्ट","Scène décrite":"वर्णित सीन","À fabriquer : ":"बनाना है: ","Scène":"सीन","Fermer":"बंद करें","Décrire une scène":"सीन का वर्णन करें","Exemple : une maison de plain-pied de 14 × 10 m au milieu d’un terrain de 30 × 40 m clos d’un grillage vert, une piscine de 8 × 4 au sud, deux places de stationnement près du portail.":"उदाहरण: हरी जाली की बाड़ से घिरे 30 × 40 m के भूखंड के बीच में 14 × 10 m का एक-मंज़िला घर, दक्षिण में 8 × 4 का स्विमिंग पूल, गेट के पास दो पार्किंग स्थान।","Joindre une photo, un plan ou un PDF":"फ़ोटो, प्लान या PDF संलग्न करें","Composer":"रचना करें","Annuler":"रद्द करें","Composition en cours… {0} s":"रचना जारी है… {0} s","{0} caractères reçus":"{0} वर्ण प्राप्त हुए","{0} images au plus.":"अधिकतम {0} छवियाँ।","Joindre une photo (JPG, PNG) ou un PDF.":"फ़ोटो (JPG, PNG) या PDF संलग्न करें।","Fichier illisible : {0}":"अपठनीय फ़ाइल: {0}","Retirer":"हटाएँ","Connectez-vous à votre compte pour décrire une scène.":"सीन का वर्णन करने के लिए अपने खाते में साइन इन करें।","« Décrire une scène » est réservé aux comptes.":"“सीन का वर्णन करें” केवल खाताधारकों के लिए है।","Créer mon compte gratuit":"मेरा निःशुल्क खाता बनाएँ","Abonnement ou essai en cours requis.":"सदस्यता या चालू ट्रायल आवश्यक है।","Quota atteint : {0} scènes par {1} jours.":"कोटा पूरा हुआ: हर {1} दिनों में {0} सीन।","Prochaine scène possible le {0}.":"अगला सीन {0} से संभव है।","Cette scène a épuisé ses appels : recommencez une composition.":"इस सीन की कॉल समाप्त हो गई हैं: नई रचना शुरू करें।","Trop d’appels ces 30 derniers jours : réessayez plus tard.":"पिछले 30 दिनों में बहुत अधिक कॉल: बाद में फिर प्रयास करें।","Service saturé : réessayez dans quelques heures.":"सेवा व्यस्त है: कुछ घंटों बाद फिर प्रयास करें।","Service pas encore ouvert.":"सेवा अभी शुरू नहीं हुई है।","Demande refusée : {0}":"अनुरोध अस्वीकृत: {0}","Échec du service ({0}). Réessayez dans un instant.":"सेवा विफल ({0})। कुछ क्षण बाद फिर प्रयास करें।","Le modèle n’a pas abouti : simplifiez la description, puis relancez. Cet essai ne compte pas dans votre quota.":"मॉडल पूरा नहीं कर सका: विवरण सरल करें, फिर दोबारा चलाएँ। यह प्रयास आपके कोटे में नहीं गिना जाता।","Le modèle n’a pas abouti : simplifiez la description, puis relancez.":"मॉडल पूरा नहीं कर सका: विवरण सरल करें, फिर दोबारा चलाएँ।","Le modèle a refusé la demande.":"मॉडल ने अनुरोध अस्वीकार कर दिया।","Scène trop longue : décrivez-en une partie, puis complétez par « Modifier ».":"सीन बहुत लंबा है: उसका एक भाग बताएँ, फिर “बदलें” से पूरा करें।","Réponse du modèle illisible.":"मॉडल का उत्तर अपठनीय है।","Erreur du service de génération : réessayez dans un instant.":"जनरेशन सेवा में त्रुटि: कुछ क्षण बाद फिर प्रयास करें।","Composition annulée.":"रचना रद्द की गई।","Service injoignable : pas encore ouvert, ou réseau indisponible.":"सेवा तक पहुँच नहीं: अभी शुरू नहीं हुई, या नेटवर्क उपलब्ध नहीं।","Le flux s’est interrompu avant la fin.":"स्ट्रीम अंत से पहले रुक गई।","Décrivez la scène en quelques phrases.":"सीन का वर्णन कुछ वाक्यों में करें।","La scène composée n’est pas gardée : une nouvelle composition la remplace. Continuer ?":"रचा गया सीन सहेजा नहीं गया है: नई रचना इसे बदल देगी। जारी रखें?","Réponse illisible : nouvelle tentative…":"उत्तर अपठनीय: फिर से प्रयास…","Aucun objet posable : correction automatique…":"रखने योग्य कोई ऑब्जेक्ट नहीं: स्वचालित सुधार…","Plan — ":"प्लान — ","scène":"सीन","Le plan n’a pas pu être posé sous la scène (stockage du navigateur ?).":"प्लान को सीन के नीचे नहीं रखा जा सका (ब्राउज़र स्टोरेज?)।","Plan joint":"संलग्न प्लान","Plans joints":"संलग्न प्लान","« Décrire un objet » est indisponible.":"“ऑब्जेक्ट का वर्णन करें” उपलब्ध नहीं है।","hors tout {0} × {1} × {2} cm":"कुल आयाम {0} × {1} × {2} cm","« Décrire un objet » est ouvert : « Fabriquer », puis « Garder dans Ma bibliothèque ». La boîte sera remplacée par l’objet.":"“ऑब्जेक्ट का वर्णन करें” खुला है: “बनाएँ”, फिर “मेरी लाइब्रेरी में सहेजें”। बॉक्स की जगह ऑब्जेक्ट आ जाएगा।","objet décrit":"वर्णित ऑब्जेक्ट","Avant composition — ":"रचना से पहले — ","Sauvegarde impossible : stockage du navigateur plein.":"सहेजना संभव नहीं: ब्राउज़र स्टोरेज भरा हुआ है।","Scène gardée dans vos scènes enregistrées.":"सीन आपके सहेजे गए सीन में रख दिया गया।","Composition annulée : la scène d’avant est revenue.":"रचना पूर्ववत की गई: पिछला सीन वापस आ गया।","{0} objets posés":"{0} ऑब्जेक्ट रखे गए","{0} à fabriquer":"{0} बनाने हैं","{0} réglages corrigés":"{0} सेटिंग सुधारी गईं","{0} objets écartés":"{0} ऑब्जेक्ट हटाए गए","{0} chevauchements":"{0} ओवरलैप","Hypothèses du modèle ({0})":"मॉडल की मान्यताएँ ({0})","chevauchement de {0} m² au sol : {1} / {2}":"ज़मीन पर {0} m² का ओवरलैप: {1} / {2}","Demander une correction":"सुधार का अनुरोध करें","Contrôle":"जाँच","À fabriquer (absent de BPO) :":"बनाना है (BPO में नहीं):","En cours…":"जारी है…","Fabriquer":"बनाएँ","fabriqué":"बन गया","Plan joint posé sous la scène, à l’échelle lue":"संलग्न प्लान सीन के नीचे रखा गया, पढ़े गए स्केल पर","Modifier : « agrandis la piscine à 10 × 5 m et décale-la vers l’ouest »":"बदलें: “पूल को 10 × 5 m तक बड़ा करो और उसे पश्चिम की ओर खिसकाओ”","Modifier":"बदलें","Garder dans mes scènes":"मेरे सीन में सहेजें","Gardée ✓":"सहेजा गया ✓","Annuler la composition":"रचना पूर्ववत करें","Revenir à la scène d’avant ? La scène composée est perdue.":"पिछले सीन पर लौटें? रचा गया सीन खो जाएगा।","Scènes : {0} sur {1} par {2} jours.":"सीन: हर {2} दिनों में {1} में से {0}।","Garder la scène composée dans vos scènes ? (Annuler : revenir à la scène d’avant)":"रचे गए सीन को अपने सीन में सहेजें? (रद्द करें: पिछले सीन पर लौटें)","1 objet posé":"1 वस्तु रखी गई","1 réglage corrigé":"1 सेटिंग सुधारी गई","1 objet écarté":"1 वस्तु हटाई गई","1 chevauchement":"1 ओवरलैप","Scène composée en {0} s.":"दृश्य {0} सेकंड में बना।","Scène trop grande pour être envoyée au modèle : composez-en une partie à la fois.":"दृश्य मॉडल को भेजने के लिए बहुत बड़ा है: इसे एक-एक भाग करके बनाएँ।","tableau attendu, écarté : {0}":"ऐरे अपेक्षित, हटाया गया: {0}","Ce qui part chez Anthropic (Claude) : la description, les images jointes et, pour une modification, la scène affichée (ses objets, leurs réglages, leurs noms). Rien de Ma bibliothèque. Chaque scène compte dans votre quota.":"Anthropic (Claude) को क्या भेजा जाता है: विवरण, संलग्न छवियाँ और, बदलाव के समय, प्रदर्शित सीन (उसके ऑब्जेक्ट, उनकी सेटिंग्स, उनके नाम)। मेरी लाइब्रेरी से कुछ नहीं। हर सीन आपके कोटे में गिना जाता है।","Image trop lourde, même réduite : {0}":"छवि बहुत भारी है, छोटी करने पर भी: {0}","Prochain appel possible le {0}.":"अगला अनुरोध {0} से संभव है।","La scène composée n’est plus affichée : rouvrez « {0} » dans vos scènes enregistrées, puis relancez.":"रचा गया सीन अब प्रदर्शित नहीं है: अपने सहेजे गए सीन से “{0}” फिर से खोलें, फिर दोबारा प्रयास करें।","Aucun objet posable dans la réponse du modèle : la scène reste telle quelle.":"मॉडल के उत्तर में रखने योग्य कोई ऑब्जेक्ट नहीं: सीन जैसा है वैसा ही रहेगा।","La scène d’avant est enregistrée sous « {0} ».":"पिछला सीन “{0}” नाम से सहेजा गया है।","Une autre scène est ouverte : la composition non gardée est abandonnée.":"दूसरा सीन खुला है: बिना सहेजी रचना छोड़ दी गई।","Scène gardée sous « {0} », pas affichée : rouvrez-la dans vos scènes enregistrées pour la modifier.":"सीन “{0}” नाम से सहेजा गया, प्रदर्शित नहीं: बदलने के लिए उसे अपने सहेजे गए सीन से फिर खोलें।"},"ru":{"plus de {0} objets : les suivants sont écartés":"более {0} объектов: остальные отброшены","objet illisible":"нечитаемый объект","type inconnu de BPO, objet écarté":"тип, неизвестный BPO, объект отброшен","réglage inconnu écarté : {0}":"неизвестный параметр отброшен: {0}","valeur non numérique écartée : {0}":"нечисловое значение отброшено: {0}","{0} = {1} hors bornes, ramené à {2}":"{0} = {1} вне допустимых пределов, приведено к {2}","valeur hors liste écartée : {0} = {1}":"значение не из списка отброшено: {0} = {1}","valeur d’un autre type écartée : {0}":"значение другого типа отброшено: {0}","hauteurs d’étage vides, écartées":"пустые высоты этажей отброшены","réglage écarté : {0}":"параметр отброшен: {0}","nombre de niveaux aligné sur les hauteurs : {0}":"число уровней приведено в соответствие с высотами: {0}","objet à fabriquer":"объект для изготовления","Scène décrite":"Описанная сцена","À fabriquer : ":"Изготовить: ","Scène":"Сцена","Fermer":"Закрыть","Décrire une scène":"Описать сцену","Exemple : une maison de plain-pied de 14 × 10 m au milieu d’un terrain de 30 × 40 m clos d’un grillage vert, une piscine de 8 × 4 au sud, deux places de stationnement près du portail.":"Пример: одноэтажный дом 14 × 10 m посреди участка 30 × 40 m, огороженного зелёной сеткой, бассейн 8 × 4 с южной стороны, два парковочных места у ворот.","Joindre une photo, un plan ou un PDF":"Прикрепить фото, план или PDF","Composer":"Скомпоновать","Annuler":"Отмена","Composition en cours… {0} s":"Компоновка… {0} s","{0} caractères reçus":"Получено символов: {0}","{0} images au plus.":"Не более {0} изображений.","Joindre une photo (JPG, PNG) ou un PDF.":"Прикрепите фото (JPG, PNG) или PDF.","Fichier illisible : {0}":"Нечитаемый файл: {0}","Retirer":"Убрать","Connectez-vous à votre compte pour décrire une scène.":"Войдите в свою учётную запись, чтобы описать сцену.","« Décrire une scène » est réservé aux comptes.":"«Описать сцену» доступно только при наличии учётной записи.","Créer mon compte gratuit":"Создать бесплатную учётную запись","Abonnement ou essai en cours requis.":"Требуется подписка или действующий пробный период.","Quota atteint : {0} scènes par {1} jours.":"Квота исчерпана: {0} сцен за {1} дн.","Prochaine scène possible le {0}.":"Следующая сцена возможна с {0}.","Cette scène a épuisé ses appels : recommencez une composition.":"У этой сцены закончились вызовы: начните компоновку заново.","Trop d’appels ces 30 derniers jours : réessayez plus tard.":"Слишком много вызовов за последние 30 дней: повторите попытку позже.","Service saturé : réessayez dans quelques heures.":"Сервис перегружен: повторите попытку через несколько часов.","Service pas encore ouvert.":"Сервис ещё не открыт.","Demande refusée : {0}":"Запрос отклонён: {0}","Échec du service ({0}). Réessayez dans un instant.":"Сбой сервиса ({0}). Повторите попытку чуть позже.","Le modèle n’a pas abouti : simplifiez la description, puis relancez. Cet essai ne compte pas dans votre quota.":"Модель не довела работу до конца: упростите описание и запустите снова. Эта попытка не учитывается в вашей квоте.","Le modèle n’a pas abouti : simplifiez la description, puis relancez.":"Модель не довела работу до конца: упростите описание и запустите снова.","Le modèle a refusé la demande.":"Модель отклонила запрос.","Scène trop longue : décrivez-en une partie, puis complétez par « Modifier ».":"Сцена слишком длинная: опишите её часть, затем дополните через «Изменить».","Réponse du modèle illisible.":"Нечитаемый ответ модели.","Erreur du service de génération : réessayez dans un instant.":"Ошибка сервиса генерации: повторите попытку чуть позже.","Composition annulée.":"Компоновка отменена.","Service injoignable : pas encore ouvert, ou réseau indisponible.":"Сервис недоступен: ещё не открыт или нет сети.","Le flux s’est interrompu avant la fin.":"Поток прервался до завершения.","Décrivez la scène en quelques phrases.":"Опишите сцену в нескольких предложениях.","La scène composée n’est pas gardée : une nouvelle composition la remplace. Continuer ?":"Скомпонованная сцена не сохранена: новая компоновка её заменит. Продолжить?","Réponse illisible : nouvelle tentative…":"Нечитаемый ответ: новая попытка…","Aucun objet posable : correction automatique…":"Нет объектов для размещения: автоматическое исправление…","Plan — ":"План — ","scène":"сцена","Le plan n’a pas pu être posé sous la scène (stockage du navigateur ?).":"Не удалось положить план под сцену (хранилище браузера?).","Plan joint":"Прикреплённый план","Plans joints":"Прикреплённые планы","« Décrire un objet » est indisponible.":"«Описать объект» недоступно.","hors tout {0} × {1} × {2} cm":"габариты {0} × {1} × {2} cm","« Décrire un objet » est ouvert : « Fabriquer », puis « Garder dans Ma bibliothèque ». La boîte sera remplacée par l’objet.":"«Описать объект» открыто: «Изготовить», затем «Сохранить в Мою библиотеку». Коробка будет заменена объектом.","objet décrit":"описанный объект","Avant composition — ":"До компоновки — ","Sauvegarde impossible : stockage du navigateur plein.":"Сохранение невозможно: хранилище браузера заполнено.","Scène gardée dans vos scènes enregistrées.":"Сцена добавлена в ваши сохранённые сцены.","Composition annulée : la scène d’avant est revenue.":"Компоновка отменена: прежняя сцена восстановлена.","{0} objets posés":"Размещено объектов: {0}","{0} à fabriquer":"к изготовлению: {0}","{0} réglages corrigés":"исправлено параметров: {0}","{0} objets écartés":"отброшено объектов: {0}","{0} chevauchements":"наложений: {0}","Hypothèses du modèle ({0})":"Допущения модели ({0})","chevauchement de {0} m² au sol : {1} / {2}":"наложение {0} m² в плане: {1} / {2}","Demander une correction":"Запросить исправление","Contrôle":"Проверка","À fabriquer (absent de BPO) :":"К изготовлению (нет в BPO):","En cours…":"Выполняется…","Fabriquer":"Изготовить","fabriqué":"изготовлено","Plan joint posé sous la scène, à l’échelle lue":"Прикреплённый план положен под сцену в распознанном масштабе","Modifier : « agrandis la piscine à 10 × 5 m et décale-la vers l’ouest »":"Изменить: «увеличь бассейн до 10 × 5 m и сдвинь его на запад»","Modifier":"Изменить","Garder dans mes scènes":"Сохранить в мои сцены","Gardée ✓":"Сохранена ✓","Annuler la composition":"Отменить компоновку","Revenir à la scène d’avant ? La scène composée est perdue.":"Вернуться к прежней сцене? Скомпонованная сцена будет потеряна.","Scènes : {0} sur {1} par {2} jours.":"Сцены: {0} из {1} за {2} дн.","Garder la scène composée dans vos scènes ? (Annuler : revenir à la scène d’avant)":"Сохранить скомпонованную сцену в ваши сцены? (Отмена: вернуться к прежней сцене)","1 objet posé":"Размещён 1 объект","1 réglage corrigé":"Исправлена 1 настройка","1 objet écarté":"Отклонён 1 объект","1 chevauchement":"1 пересечение","Scène composée en {0} s.":"Сцена составлена за {0} с.","Scène trop grande pour être envoyée au modèle : composez-en une partie à la fois.":"Сцена слишком велика для отправки модели: составляйте её по частям.","tableau attendu, écarté : {0}":"ожидался массив, отброшено: {0}","Ce qui part chez Anthropic (Claude) : la description, les images jointes et, pour une modification, la scène affichée (ses objets, leurs réglages, leurs noms). Rien de Ma bibliothèque. Chaque scène compte dans votre quota.":"Что передаётся в Anthropic (Claude): описание, прикреплённые изображения и, при изменении, отображаемая сцена (её объекты, их настройки, их названия). Ничего из Моей библиотеки. Каждая сцена учитывается в вашей квоте.","Image trop lourde, même réduite : {0}":"Изображение слишком тяжёлое даже после уменьшения: {0}","Prochain appel possible le {0}.":"Следующий запрос возможен с {0}.","La scène composée n’est plus affichée : rouvrez « {0} » dans vos scènes enregistrées, puis relancez.":"Скомпонованная сцена больше не отображается: снова откройте «{0}» в сохранённых сценах и повторите.","Aucun objet posable dans la réponse du modèle : la scène reste telle quelle.":"В ответе модели нет объектов для размещения: сцена остаётся без изменений.","La scène d’avant est enregistrée sous « {0} ».":"Прежняя сцена сохранена как «{0}».","Une autre scène est ouverte : la composition non gardée est abandonnée.":"Открыта другая сцена: несохранённая компоновка отброшена.","Scène gardée sous « {0} », pas affichée : rouvrez-la dans vos scènes enregistrées pour la modifier.":"Сцена сохранена как «{0}» и не отображается: чтобы изменить её, снова откройте её в сохранённых сценах."},"uk":{"plus de {0} objets : les suivants sont écartés":"понад {0} об’єктів: решту відкинуто","objet illisible":"нечитабельний об’єкт","type inconnu de BPO, objet écarté":"тип, невідомий BPO, об’єкт відкинуто","réglage inconnu écarté : {0}":"невідомий параметр відкинуто: {0}","valeur non numérique écartée : {0}":"нечислове значення відкинуто: {0}","{0} = {1} hors bornes, ramené à {2}":"{0} = {1} поза межами, зведено до {2}","valeur hors liste écartée : {0} = {1}":"значення не зі списку відкинуто: {0} = {1}","valeur d’un autre type écartée : {0}":"значення іншого типу відкинуто: {0}","hauteurs d’étage vides, écartées":"порожні висоти поверхів відкинуто","réglage écarté : {0}":"параметр відкинуто: {0}","nombre de niveaux aligné sur les hauteurs : {0}":"кількість рівнів узгоджено з висотами: {0}","objet à fabriquer":"об’єкт для виготовлення","Scène décrite":"Описана сцена","À fabriquer : ":"Виготовити: ","Scène":"Сцена","Fermer":"Закрити","Décrire une scène":"Описати сцену","Exemple : une maison de plain-pied de 14 × 10 m au milieu d’un terrain de 30 × 40 m clos d’un grillage vert, une piscine de 8 × 4 au sud, deux places de stationnement près du portail.":"Приклад: одноповерховий будинок 14 × 10 m посеред ділянки 30 × 40 m, обгородженої зеленою сіткою, басейн 8 × 4 з південного боку, два паркувальні місця біля воріт.","Joindre une photo, un plan ou un PDF":"Прикріпити фото, план або PDF","Composer":"Скомпонувати","Annuler":"Скасувати","Composition en cours… {0} s":"Компонування… {0} s","{0} caractères reçus":"Отримано символів: {0}","{0} images au plus.":"Не більше {0} зображень.","Joindre une photo (JPG, PNG) ou un PDF.":"Прикріпіть фото (JPG, PNG) або PDF.","Fichier illisible : {0}":"Нечитабельний файл: {0}","Retirer":"Прибрати","Connectez-vous à votre compte pour décrire une scène.":"Увійдіть у свій обліковий запис, щоб описати сцену.","« Décrire une scène » est réservé aux comptes.":"«Описати сцену» доступно лише з обліковим записом.","Créer mon compte gratuit":"Створити безкоштовний обліковий запис","Abonnement ou essai en cours requis.":"Потрібна підписка або чинний пробний період.","Quota atteint : {0} scènes par {1} jours.":"Квоту вичерпано: {0} сцен за {1} дн.","Prochaine scène possible le {0}.":"Наступна сцена можлива з {0}.","Cette scène a épuisé ses appels : recommencez une composition.":"Для цієї сцени вичерпано виклики: почніть компонування заново.","Trop d’appels ces 30 derniers jours : réessayez plus tard.":"Забагато викликів за останні 30 днів: спробуйте пізніше.","Service saturé : réessayez dans quelques heures.":"Сервіс перевантажено: спробуйте через кілька годин.","Service pas encore ouvert.":"Сервіс ще не відкрито.","Demande refusée : {0}":"Запит відхилено: {0}","Échec du service ({0}). Réessayez dans un instant.":"Збій сервісу ({0}). Спробуйте ще раз за мить.","Le modèle n’a pas abouti : simplifiez la description, puis relancez. Cet essai ne compte pas dans votre quota.":"Модель не довела роботу до кінця: спростіть опис і запустіть знову. Ця спроба не враховується у вашій квоті.","Le modèle n’a pas abouti : simplifiez la description, puis relancez.":"Модель не довела роботу до кінця: спростіть опис і запустіть знову.","Le modèle a refusé la demande.":"Модель відхилила запит.","Scène trop longue : décrivez-en une partie, puis complétez par « Modifier ».":"Сцена задовга: опишіть її частину, потім доповніть через «Змінити».","Réponse du modèle illisible.":"Нечитабельна відповідь моделі.","Erreur du service de génération : réessayez dans un instant.":"Помилка сервісу генерації: спробуйте ще раз за мить.","Composition annulée.":"Компонування скасовано.","Service injoignable : pas encore ouvert, ou réseau indisponible.":"Сервіс недоступний: ще не відкрито або немає мережі.","Le flux s’est interrompu avant la fin.":"Потік перервався до завершення.","Décrivez la scène en quelques phrases.":"Опишіть сцену кількома реченнями.","La scène composée n’est pas gardée : une nouvelle composition la remplace. Continuer ?":"Скомпоновану сцену не збережено: нове компонування її замінить. Продовжити?","Réponse illisible : nouvelle tentative…":"Нечитабельна відповідь: нова спроба…","Aucun objet posable : correction automatique…":"Немає об’єктів для розміщення: автоматичне виправлення…","Plan — ":"План — ","scène":"сцена","Le plan n’a pas pu être posé sous la scène (stockage du navigateur ?).":"Не вдалося покласти план під сцену (сховище браузера?).","Plan joint":"Прикріплений план","Plans joints":"Прикріплені плани","« Décrire un objet » est indisponible.":"«Описати об’єкт» недоступно.","hors tout {0} × {1} × {2} cm":"габарити {0} × {1} × {2} cm","« Décrire un objet » est ouvert : « Fabriquer », puis « Garder dans Ma bibliothèque ». La boîte sera remplacée par l’objet.":"«Описати об’єкт» відкрито: «Виготовити», потім «Зберегти в Мою бібліотеку». Коробку буде замінено об’єктом.","objet décrit":"описаний об’єкт","Avant composition — ":"До компонування — ","Sauvegarde impossible : stockage du navigateur plein.":"Збереження неможливе: сховище браузера заповнене.","Scène gardée dans vos scènes enregistrées.":"Сцену додано до ваших збережених сцен.","Composition annulée : la scène d’avant est revenue.":"Компонування скасовано: попередню сцену відновлено.","{0} objets posés":"Розміщено об’єктів: {0}","{0} à fabriquer":"до виготовлення: {0}","{0} réglages corrigés":"виправлено параметрів: {0}","{0} objets écartés":"відкинуто об’єктів: {0}","{0} chevauchements":"накладань: {0}","Hypothèses du modèle ({0})":"Припущення моделі ({0})","chevauchement de {0} m² au sol : {1} / {2}":"накладання {0} m² у плані: {1} / {2}","Demander une correction":"Запросити виправлення","Contrôle":"Перевірка","À fabriquer (absent de BPO) :":"До виготовлення (немає в BPO):","En cours…":"Виконується…","Fabriquer":"Виготовити","fabriqué":"виготовлено","Plan joint posé sous la scène, à l’échelle lue":"Прикріплений план покладено під сцену в розпізнаному масштабі","Modifier : « agrandis la piscine à 10 × 5 m et décale-la vers l’ouest »":"Змінити: «збільш басейн до 10 × 5 m і зсунь його на захід»","Modifier":"Змінити","Garder dans mes scènes":"Зберегти в мої сцени","Gardée ✓":"Збережено ✓","Annuler la composition":"Скасувати компонування","Revenir à la scène d’avant ? La scène composée est perdue.":"Повернутися до попередньої сцени? Скомпоновану сцену буде втрачено.","Scènes : {0} sur {1} par {2} jours.":"Сцени: {0} з {1} за {2} дн.","Garder la scène composée dans vos scènes ? (Annuler : revenir à la scène d’avant)":"Зберегти скомпоновану сцену у ваші сцени? (Скасувати: повернутися до попередньої сцени)","1 objet posé":"Розміщено 1 об’єкт","1 réglage corrigé":"Виправлено 1 параметр","1 objet écarté":"Відхилено 1 об’єкт","1 chevauchement":"1 перетин","Scène composée en {0} s.":"Сцену складено за {0} с.","Scène trop grande pour être envoyée au modèle : composez-en une partie à la fois.":"Сцена завелика для надсилання моделі: складайте її частинами.","tableau attendu, écarté : {0}":"очікувався масив, відкинуто: {0}","Ce qui part chez Anthropic (Claude) : la description, les images jointes et, pour une modification, la scène affichée (ses objets, leurs réglages, leurs noms). Rien de Ma bibliothèque. Chaque scène compte dans votre quota.":"Що передається до Anthropic (Claude): опис, прикріплені зображення та, у разі зміни, відображувана сцена (її об’єкти, їхні параметри, їхні назви). Нічого з Моєї бібліотеки. Кожна сцена враховується у вашій квоті.","Image trop lourde, même réduite : {0}":"Зображення завелике навіть після зменшення: {0}","Prochain appel possible le {0}.":"Наступний запит можливий з {0}.","La scène composée n’est plus affichée : rouvrez « {0} » dans vos scènes enregistrées, puis relancez.":"Скомпоновану сцену більше не показано: знову відкрийте «{0}» у збережених сценах і повторіть.","Aucun objet posable dans la réponse du modèle : la scène reste telle quelle.":"У відповіді моделі немає об’єктів для розміщення: сцена лишається без змін.","La scène d’avant est enregistrée sous « {0} ».":"Попередню сцену збережено як «{0}».","Une autre scène est ouverte : la composition non gardée est abandonnée.":"Відкрито іншу сцену: незбережене компонування відкинуто.","Scène gardée sous « {0} », pas affichée : rouvrez-la dans vos scènes enregistrées pour la modifier.":"Сцену збережено як «{0}», її не показано: щоб змінити, знову відкрийте її у збережених сценах."},"ar":{"plus de {0} objets : les suivants sont écartés":"أكثر من {0} عنصر: تم استبعاد العناصر التالية","objet illisible":"عنصر غير مقروء","type inconnu de BPO, objet écarté":"نوع غير معروف في BPO، تم استبعاد العنصر","réglage inconnu écarté : {0}":"تم استبعاد إعداد غير معروف: {0}","valeur non numérique écartée : {0}":"تم استبعاد قيمة غير رقمية: {0}","{0} = {1} hors bornes, ramené à {2}":"{0} = {1} خارج الحدود، أُعيد إلى {2}","valeur hors liste écartée : {0} = {1}":"تم استبعاد قيمة خارج القائمة: {0} = {1}","valeur d’un autre type écartée : {0}":"تم استبعاد قيمة من نوع آخر: {0}","hauteurs d’étage vides, écartées":"تم استبعاد ارتفاعات طوابق فارغة","réglage écarté : {0}":"تم استبعاد إعداد: {0}","nombre de niveaux aligné sur les hauteurs : {0}":"تمت مواءمة عدد المستويات مع الارتفاعات: {0}","objet à fabriquer":"عنصر للتصنيع","Scène décrite":"مشهد موصوف","À fabriquer : ":"للتصنيع: ","Scène":"مشهد","Fermer":"إغلاق","Décrire une scène":"وصف مشهد","Exemple : une maison de plain-pied de 14 × 10 m au milieu d’un terrain de 30 × 40 m clos d’un grillage vert, une piscine de 8 × 4 au sud, deux places de stationnement près du portail.":"مثال: منزل من طابق واحد بأبعاد 14 × 10 m في وسط أرض بأبعاد 30 × 40 m محاطة بسياج شبكي أخضر، ومسبح 8 × 4 في الجهة الجنوبية، وموقفان للسيارات قرب البوابة.","Joindre une photo, un plan ou un PDF":"إرفاق صورة أو مخطط أو ملف PDF","Composer":"تركيب","Annuler":"إلغاء","Composition en cours… {0} s":"جارٍ التركيب… {0} s","{0} caractères reçus":"تم استلام {0} حرف","{0} images au plus.":"{0} صور كحد أقصى.","Joindre une photo (JPG, PNG) ou un PDF.":"أرفق صورة (JPG، PNG) أو ملف PDF.","Fichier illisible : {0}":"ملف غير مقروء: {0}","Retirer":"إزالة","Connectez-vous à votre compte pour décrire une scène.":"سجّل الدخول إلى حسابك لوصف مشهد.","« Décrire une scène » est réservé aux comptes.":"«وصف مشهد» متاح لأصحاب الحسابات فقط.","Créer mon compte gratuit":"إنشاء حسابي المجاني","Abonnement ou essai en cours requis.":"يلزم اشتراك أو فترة تجريبية سارية.","Quota atteint : {0} scènes par {1} jours.":"تم بلوغ الحصة: {0} مشاهد كل {1} يومًا.","Prochaine scène possible le {0}.":"المشهد التالي ممكن اعتبارًا من {0}.","Cette scène a épuisé ses appels : recommencez une composition.":"استنفد هذا المشهد طلباته: ابدأ تركيبًا جديدًا.","Trop d’appels ces 30 derniers jours : réessayez plus tard.":"طلبات كثيرة جدًا خلال آخر 30 يومًا: أعد المحاولة لاحقًا.","Service saturé : réessayez dans quelques heures.":"الخدمة مزدحمة: أعد المحاولة بعد بضع ساعات.","Service pas encore ouvert.":"الخدمة لم تُفتح بعد.","Demande refusée : {0}":"تم رفض الطلب: {0}","Échec du service ({0}). Réessayez dans un instant.":"تعذّرت الخدمة ({0}). أعد المحاولة بعد لحظات.","Le modèle n’a pas abouti : simplifiez la description, puis relancez. Cet essai ne compte pas dans votre quota.":"لم يتمكن النموذج من الإكمال: بسّط الوصف ثم أعد التشغيل. لا تُحتسب هذه المحاولة ضمن حصتك.","Le modèle n’a pas abouti : simplifiez la description, puis relancez.":"لم يتمكن النموذج من الإكمال: بسّط الوصف ثم أعد التشغيل.","Le modèle a refusé la demande.":"رفض النموذج الطلب.","Scène trop longue : décrivez-en une partie, puis complétez par « Modifier ».":"المشهد طويل جدًا: صِف جزءًا منه، ثم أكمله عبر «تعديل».","Réponse du modèle illisible.":"رد النموذج غير مقروء.","Erreur du service de génération : réessayez dans un instant.":"خطأ في خدمة التوليد: أعد المحاولة بعد لحظات.","Composition annulée.":"تم إلغاء التركيب.","Service injoignable : pas encore ouvert, ou réseau indisponible.":"تعذّر الوصول إلى الخدمة: لم تُفتح بعد، أو الشبكة غير متاحة.","Le flux s’est interrompu avant la fin.":"انقطع التدفق قبل النهاية.","Décrivez la scène en quelques phrases.":"صِف المشهد في بضع جمل.","La scène composée n’est pas gardée : une nouvelle composition la remplace. Continuer ?":"المشهد المركّب غير محفوظ: سيحل محله تركيب جديد. هل تريد المتابعة؟","Réponse illisible : nouvelle tentative…":"رد غير مقروء: محاولة جديدة…","Aucun objet posable : correction automatique…":"لا يوجد عنصر قابل للوضع: تصحيح تلقائي…","Plan — ":"مخطط — ","scène":"مشهد","Le plan n’a pas pu être posé sous la scène (stockage du navigateur ?).":"تعذّر وضع المخطط تحت المشهد (تخزين المتصفح؟).","Plan joint":"مخطط مرفق","Plans joints":"مخططات مرفقة","« Décrire un objet » est indisponible.":"«وصف عنصر» غير متاح.","hors tout {0} × {1} × {2} cm":"الأبعاد الكلية {0} × {1} × {2} cm","« Décrire un objet » est ouvert : « Fabriquer », puis « Garder dans Ma bibliothèque ». La boîte sera remplacée par l’objet.":"«وصف عنصر» مفتوح: «تصنيع» ثم «حفظ في مكتبتي». سيُستبدل الصندوق بالعنصر.","objet décrit":"عنصر موصوف","Avant composition — ":"قبل التركيب — ","Sauvegarde impossible : stockage du navigateur plein.":"تعذّر الحفظ: تخزين المتصفح ممتلئ.","Scène gardée dans vos scènes enregistrées.":"تمت إضافة المشهد إلى مشاهدك المحفوظة.","Composition annulée : la scène d’avant est revenue.":"تم التراجع عن التركيب: عاد المشهد السابق.","{0} objets posés":"تم وضع {0} عنصر","{0} à fabriquer":"{0} للتصنيع","{0} réglages corrigés":"تم تصحيح {0} إعداد","{0} objets écartés":"تم استبعاد {0} عنصر","{0} chevauchements":"{0} تداخل","Hypothèses du modèle ({0})":"افتراضات النموذج ({0})","chevauchement de {0} m² au sol : {1} / {2}":"تداخل بمساحة {0} m² على الأرض: {1} / {2}","Demander une correction":"طلب تصحيح","Contrôle":"التحقق","À fabriquer (absent de BPO) :":"للتصنيع (غير موجود في BPO):","En cours…":"جارٍ التنفيذ…","Fabriquer":"تصنيع","fabriqué":"تم التصنيع","Plan joint posé sous la scène, à l’échelle lue":"تم وضع المخطط المرفق تحت المشهد، بالمقياس المقروء","Modifier : « agrandis la piscine à 10 × 5 m et décale-la vers l’ouest »":"تعديل: «كبّر المسبح إلى 10 × 5 m وأزِحه نحو الغرب»","Modifier":"تعديل","Garder dans mes scènes":"حفظ في مشاهدي","Gardée ✓":"تم الحفظ ✓","Annuler la composition":"التراجع عن التركيب","Revenir à la scène d’avant ? La scène composée est perdue.":"العودة إلى المشهد السابق؟ سيُفقد المشهد المركّب.","Scènes : {0} sur {1} par {2} jours.":"المشاهد: {0} من {1} كل {2} يومًا.","Garder la scène composée dans vos scènes ? (Annuler : revenir à la scène d’avant)":"حفظ المشهد المركّب في مشاهدك؟ (إلغاء: العودة إلى المشهد السابق)","1 objet posé":"تم وضع عنصر واحد","1 réglage corrigé":"تم تصحيح إعداد واحد","1 objet écarté":"تم استبعاد عنصر واحد","1 chevauchement":"تداخل واحد","Scène composée en {0} s.":"تم تكوين المشهد في {0} ث.","Scène trop grande pour être envoyée au modèle : composez-en une partie à la fois.":"المشهد أكبر من أن يُرسل إلى النموذج: كوّنه جزءًا جزءًا.","tableau attendu, écarté : {0}":"كان المتوقع مصفوفة، تم الاستبعاد: {0}","Ce qui part chez Anthropic (Claude) : la description, les images jointes et, pour une modification, la scène affichée (ses objets, leurs réglages, leurs noms). Rien de Ma bibliothèque. Chaque scène compte dans votre quota.":"ما يُرسَل إلى Anthropic (Claude): الوصف والصور المرفقة، وعند التعديل المشهد المعروض (عناصره وإعداداتها وأسماؤها). لا شيء من مكتبتي. كل مشهد يُحتسب ضمن حصتك.","Image trop lourde, même réduite : {0}":"الصورة كبيرة جدًا حتى بعد التصغير: {0}","Prochain appel possible le {0}.":"الطلب التالي ممكن اعتبارًا من {0}.","La scène composée n’est plus affichée : rouvrez « {0} » dans vos scènes enregistrées, puis relancez.":"لم يعد المشهد المركّب معروضًا: أعد فتح «{0}» من مشاهدك المحفوظة، ثم أعد المحاولة.","Aucun objet posable dans la réponse du modèle : la scène reste telle quelle.":"لا يوجد عنصر قابل للوضع في إجابة النموذج: يبقى المشهد كما هو.","La scène d’avant est enregistrée sous « {0} ».":"تم حفظ المشهد السابق باسم «{0}».","Une autre scène est ouverte : la composition non gardée est abandonnée.":"تم فتح مشهد آخر: تم التخلي عن التركيب غير المحفوظ.","Scène gardée sous « {0} », pas affichée : rouvrez-la dans vos scènes enregistrées pour la modifier.":"تم حفظ المشهد باسم «{0}» وهو غير معروض: أعد فتحه من مشاهدك المحفوظة لتعديله."},"pl":{"plus de {0} objets : les suivants sont écartés":"ponad {0} obiektów: kolejne zostały pominięte","objet illisible":"nieczytelny obiekt","type inconnu de BPO, objet écarté":"typ nieznany w BPO, obiekt pominięty","réglage inconnu écarté : {0}":"pominięto nieznane ustawienie: {0}","valeur non numérique écartée : {0}":"pominięto wartość nienumeryczną: {0}","{0} = {1} hors bornes, ramené à {2}":"{0} = {1} poza zakresem, sprowadzono do {2}","valeur hors liste écartée : {0} = {1}":"pominięto wartość spoza listy: {0} = {1}","valeur d’un autre type écartée : {0}":"pominięto wartość innego typu: {0}","hauteurs d’étage vides, écartées":"puste wysokości kondygnacji, pominięte","réglage écarté : {0}":"pominięto ustawienie: {0}","nombre de niveaux aligné sur les hauteurs : {0}":"liczbę poziomów dopasowano do wysokości: {0}","objet à fabriquer":"obiekt do wykonania","Scène décrite":"Opisana scena","À fabriquer : ":"Do wykonania: ","Scène":"Scena","Fermer":"Zamknij","Décrire une scène":"Opisz scenę","Exemple : une maison de plain-pied de 14 × 10 m au milieu d’un terrain de 30 × 40 m clos d’un grillage vert, une piscine de 8 × 4 au sud, deux places de stationnement près du portail.":"Przykład: parterowy dom 14 × 10 m na środku działki 30 × 40 m ogrodzonej zieloną siatką, basen 8 × 4 od południa, dwa miejsca parkingowe przy bramie.","Joindre une photo, un plan ou un PDF":"Dołącz zdjęcie, plan lub PDF","Composer":"Skomponuj","Annuler":"Anuluj","Composition en cours… {0} s":"Komponowanie… {0} s","{0} caractères reçus":"Odebrano znaków: {0}","{0} images au plus.":"Maksymalnie {0} obrazów.","Joindre une photo (JPG, PNG) ou un PDF.":"Dołącz zdjęcie (JPG, PNG) lub PDF.","Fichier illisible : {0}":"Nieczytelny plik: {0}","Retirer":"Usuń","Connectez-vous à votre compte pour décrire une scène.":"Zaloguj się na swoje konto, aby opisać scenę.","« Décrire une scène » est réservé aux comptes.":"„Opisz scenę” jest dostępne tylko dla zarejestrowanych kont.","Créer mon compte gratuit":"Utwórz moje darmowe konto","Abonnement ou essai en cours requis.":"Wymagana subskrypcja lub trwający okres próbny.","Quota atteint : {0} scènes par {1} jours.":"Osiągnięto limit: {0} scen na {1} dni.","Prochaine scène possible le {0}.":"Następna scena możliwa od {0}.","Cette scène a épuisé ses appels : recommencez une composition.":"Ta scena wyczerpała swoje wywołania: zacznij nowe komponowanie.","Trop d’appels ces 30 derniers jours : réessayez plus tard.":"Zbyt wiele wywołań w ostatnich 30 dniach: spróbuj ponownie później.","Service saturé : réessayez dans quelques heures.":"Usługa przeciążona: spróbuj ponownie za kilka godzin.","Service pas encore ouvert.":"Usługa nie jest jeszcze otwarta.","Demande refusée : {0}":"Żądanie odrzucone: {0}","Échec du service ({0}). Réessayez dans un instant.":"Błąd usługi ({0}). Spróbuj ponownie za chwilę.","Le modèle n’a pas abouti : simplifiez la description, puis relancez. Cet essai ne compte pas dans votre quota.":"Model nie dokończył zadania: uprość opis, a następnie uruchom ponownie. Ta próba nie wlicza się do Twojego limitu.","Le modèle n’a pas abouti : simplifiez la description, puis relancez.":"Model nie dokończył zadania: uprość opis, a następnie uruchom ponownie.","Le modèle a refusé la demande.":"Model odrzucił żądanie.","Scène trop longue : décrivez-en une partie, puis complétez par « Modifier ».":"Scena zbyt długa: opisz jej część, a potem uzupełnij przez „Zmień”.","Réponse du modèle illisible.":"Nieczytelna odpowiedź modelu.","Erreur du service de génération : réessayez dans un instant.":"Błąd usługi generowania: spróbuj ponownie za chwilę.","Composition annulée.":"Komponowanie anulowane.","Service injoignable : pas encore ouvert, ou réseau indisponible.":"Usługa nieosiągalna: jeszcze nieotwarta lub brak sieci.","Le flux s’est interrompu avant la fin.":"Strumień przerwał się przed końcem.","Décrivez la scène en quelques phrases.":"Opisz scenę w kilku zdaniach.","La scène composée n’est pas gardée : une nouvelle composition la remplace. Continuer ?":"Skomponowana scena nie jest zachowana: nowe komponowanie ją zastąpi. Kontynuować?","Réponse illisible : nouvelle tentative…":"Nieczytelna odpowiedź: ponowna próba…","Aucun objet posable : correction automatique…":"Brak obiektów do ustawienia: automatyczna korekta…","Plan — ":"Plan — ","scène":"scena","Le plan n’a pas pu être posé sous la scène (stockage du navigateur ?).":"Nie udało się umieścić planu pod sceną (pamięć przeglądarki?).","Plan joint":"Dołączony plan","Plans joints":"Dołączone plany","« Décrire un objet » est indisponible.":"„Opisz obiekt” jest niedostępne.","hors tout {0} × {1} × {2} cm":"wymiary całkowite {0} × {1} × {2} cm","« Décrire un objet » est ouvert : « Fabriquer », puis « Garder dans Ma bibliothèque ». La boîte sera remplacée par l’objet.":"„Opisz obiekt” jest otwarte: „Wykonaj”, a potem „Zachowaj w Mojej bibliotece”. Pudełko zostanie zastąpione obiektem.","objet décrit":"opisany obiekt","Avant composition — ":"Przed komponowaniem — ","Sauvegarde impossible : stockage du navigateur plein.":"Zapis niemożliwy: pamięć przeglądarki jest pełna.","Scène gardée dans vos scènes enregistrées.":"Scena dodana do zapisanych scen.","Composition annulée : la scène d’avant est revenue.":"Komponowanie cofnięte: przywrócono poprzednią scenę.","{0} objets posés":"Ustawione obiekty: {0}","{0} à fabriquer":"do wykonania: {0}","{0} réglages corrigés":"poprawione ustawienia: {0}","{0} objets écartés":"pominięte obiekty: {0}","{0} chevauchements":"nakładania: {0}","Hypothèses du modèle ({0})":"Założenia modelu ({0})","chevauchement de {0} m² au sol : {1} / {2}":"nakładanie {0} m² w rzucie: {1} / {2}","Demander une correction":"Poproś o korektę","Contrôle":"Kontrola","À fabriquer (absent de BPO) :":"Do wykonania (brak w BPO):","En cours…":"W toku…","Fabriquer":"Wykonaj","fabriqué":"wykonano","Plan joint posé sous la scène, à l’échelle lue":"Dołączony plan umieszczony pod sceną, w odczytanej skali","Modifier : « agrandis la piscine à 10 × 5 m et décale-la vers l’ouest »":"Zmień: „powiększ basen do 10 × 5 m i przesuń go na zachód”","Modifier":"Zmień","Garder dans mes scènes":"Zachowaj w moich scenach","Gardée ✓":"Zachowano ✓","Annuler la composition":"Cofnij komponowanie","Revenir à la scène d’avant ? La scène composée est perdue.":"Wrócić do poprzedniej sceny? Skomponowana scena zostanie utracona.","Scènes : {0} sur {1} par {2} jours.":"Sceny: {0} z {1} na {2} dni.","Garder la scène composée dans vos scènes ? (Annuler : revenir à la scène d’avant)":"Zachować skomponowaną scenę w Twoich scenach? (Anuluj: powrót do poprzedniej sceny)","1 objet posé":"Umieszczono 1 obiekt","1 réglage corrigé":"Poprawiono 1 ustawienie","1 objet écarté":"Odrzucono 1 obiekt","1 chevauchement":"1 nakładanie","Scène composée en {0} s.":"Scenę skomponowano w {0} s.","Scène trop grande pour être envoyée au modèle : composez-en une partie à la fois.":"Scena jest zbyt duża, by wysłać ją do modelu: komponuj ją częściami.","tableau attendu, écarté : {0}":"oczekiwano tablicy, pominięto: {0}","Ce qui part chez Anthropic (Claude) : la description, les images jointes et, pour une modification, la scène affichée (ses objets, leurs réglages, leurs noms). Rien de Ma bibliothèque. Chaque scène compte dans votre quota.":"Co trafia do Anthropic (Claude): opis, dołączone obrazy oraz, przy zmianie, wyświetlana scena (jej obiekty, ich ustawienia, ich nazwy). Nic z Mojej biblioteki. Każda scena wlicza się do Twojego limitu.","Image trop lourde, même réduite : {0}":"Obraz zbyt duży, nawet po zmniejszeniu: {0}","Prochain appel possible le {0}.":"Następne wywołanie możliwe od {0}.","La scène composée n’est plus affichée : rouvrez « {0} » dans vos scènes enregistrées, puis relancez.":"Skomponowana scena nie jest już wyświetlana: otwórz ponownie „{0}” z zapisanych scen i spróbuj jeszcze raz.","Aucun objet posable dans la réponse du modèle : la scène reste telle quelle.":"W odpowiedzi modelu brak obiektów do ustawienia: scena pozostaje bez zmian.","La scène d’avant est enregistrée sous « {0} ».":"Poprzednia scena została zapisana jako „{0}”.","Une autre scène est ouverte : la composition non gardée est abandonnée.":"Otwarta jest inna scena: niezachowane komponowanie zostało porzucone.","Scène gardée sous « {0} », pas affichée : rouvrez-la dans vos scènes enregistrées pour la modifier.":"Scena zapisana jako „{0}”, niewyświetlana: aby ją zmienić, otwórz ją ponownie z zapisanych scen."}};

/* ------------------------------------------------------------------------------------------------------------------ */
/*  Outils                                                                                                             */
/* ------------------------------------------------------------------------------------------------------------------ */
function langue() { const l = String(W.LANG || 'fr'); return /^[a-z]{2}$/.test(l) ? l : 'fr'; }
function T(s) { const l = langue(); if (l === 'fr') return s; const d = I18N_SCENE[l]; if (d && d[s]) return d[s]; try { if (W.trI18N) return W.trI18N(s); } catch (e) { /* français */ } return s; }   /* sv da fi no ro : data/i18n-plus */
function F(s) { let t = T(s); for (let i = 1; i < arguments.length; i++) t = t.split('{' + (i - 1) + '}').join(String(arguments[i])); return t; }
function propre(s, n) { return String(s == null ? '' : s).replace(/[<>]/g, '').slice(0, n || 120); }
function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase(); }
function copie(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
function enJson(o) { return JSON.stringify(o, W._scnRep || null); }   /* comme l'application enregistre : sans les caches « _ » */
function num(x, d, lim) { x = +x; if (!Number.isFinite(x)) return d; return Math.max(-lim, Math.min(lim, x)); }
function dors(ms) { return new Promise((r) => setTimeout(r, ms)); }
function nouvelId() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
function uuid() {
  try { if (W.crypto && W.crypto.randomUUID) return W.crypto.randomUUID(); } catch (e) { /* repli plus bas */ }
  const b = new Uint8Array(16); W.crypto.getRandomValues(b); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
}
function el(tag, props, kids) {
  const e = document.createElement(tag);
  if (props) for (const k in props) {
    if (k === 'txt') e.textContent = props[k];
    else if (k === 'cls') e.className = props[k];
    else if (k === 'css') e.style.cssText = props[k];
    else if (k.slice(0, 2) === 'on') e[k] = props[k];
    else e.setAttribute(k, props[k]);
  }
  (kids || []).forEach((c) => { if (c) e.appendChild(c); });
  return e;
}
function attendre(test, ms) {
  return new Promise((res) => { const t0 = Date.now(); (function boucle() { let v = null; try { v = test(); } catch (e) { v = null; }
    if (v) return res(v); if (Date.now() - t0 > ms) return res(null); setTimeout(boucle, 120); })(); });
}
function sansCaches(p) { const o = copie(p) || {}; Object.keys(o).forEach((k) => { if (k.charAt(0) === '_') delete o[k]; }); return o; }
/* JSON aux clés triées : deux réglages égaux s'écrivent pareil, quel que soit l'ordre de leurs clés */
function canon(v) { return JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x)) ? Object.keys(x).sort().reduce((o, kk) => { o[kk] = x[kk]; return o; }, {}) : x); }

/* ------------------------------------------------------------------------------------------------------------------ */
/*  Réglages de base et contrôle d'une réponse (§ 4.3)                                                                 */
/* ------------------------------------------------------------------------------------------------------------------ */
function voc(type) { return (typeof type === 'string' && own(VOCAB, type)) ? VOCAB[type] : null; }
/* le jeu de base d'un type : les réglages d'usine du mode, le préréglage maison, ou celui de la fiche ; sans clé « _ » (caches) */
function base(type) {
  const v = voc(type); if (!v) return null;
  try { if (typeof W.paramUsineSnap === 'function') W.paramUsineSnap(); } catch (e) { /* la photo d'usine existe déjà */ }
  const D = W.PARAM_DEFAULTS || {}, U = W.PARAM_USINE || {};
  let p = null;
  if (type === 'maison') {
    p = copie(D.immeuble || U.immeuble);
    if (p) { const M = W.MAISON_PRESET || {}; for (const k in M) p[k] = copie(M[k]); p.toitFac = {}; p.facSeg = {}; p.kind = 'maison'; }
  } else if (type === 'immeuble') { p = copie(D.immeuble || U.immeuble); if (p) p.kind = 'immeuble'; }
  else {
    p = copie(D[v.m] || U[v.m] || (typeof W.paramObjFor === 'function' ? W.paramObjFor(v.m) : null));
    if (p && v.s) for (const k in v.s) p[k] = copie(v.s[k]);
  }
  if (!p) return null;
  return { mode: v.m, params: sansCaches(p) };
}
/* le type du vocabulaire d'un objet posé : celui qu'il porte, sinon déduit de son mode (et du préréglage d'une fiche) ; null : hors vocabulaire */
function typeDe(it) {
  if (!it || it.group) return null;
  const vi = voc(it.iaType); if (vi && vi.m === it.mode) return it.iaType;
  if (it.mode === 'immeuble') return (it.params && it.params.kind === 'maison' && voc('maison')) ? 'maison' : (voc('immeuble') ? 'immeuble' : null);
  const vm = voc(it.mode); if (vm && !vm.f && vm.m === it.mode) return it.mode;
  let premier = null;
  for (const id in VOCAB) {
    if (!own(VOCAB, id)) continue;
    const v = VOCAB[id]; if (v.m !== it.mode || !v.f) continue;
    if (!premier) premier = id;
    let ok = true; if (v.s && it.params) for (const k in v.s) if (it.params[k] !== undefined && JSON.stringify(it.params[k]) !== JSON.stringify(v.s[k])) ok = false;
    if (ok) return id;
  }
  return premier;
}
const TABLEAUX = { heights: 1, imOpenings: 1, ouv: 1 };
function ouvertureFacade(x) {
  const pv = (x.pov && typeof x.pov === 'object') ? x.pov : {}, porte = x.kind === 'porte';
  return { kind: porte ? 'porte' : 'fenetre', cfgId: '', fac: (['N', 'S', 'E', 'O'].indexOf(x.fac) >= 0 ? x.fac : 'S'), floor: Math.max(1, Math.min(60, Math.round(+x.floor || 1))),
    pos: Math.max(0, Math.min(100, num(x.pos, 50, 100))), sill: Math.max(0, Math.min(600, num(x.sill, 0, 600))), off: porte ? 2 : -2, flip: 0,
    bayW: Math.max(30, Math.min(1200, num(x.bayW, 100, 1200))), bayH: Math.max(30, Math.min(600, num(x.bayH, 120, 600))),
    pov: { type: (['simple', 'double', 'sectionnelle', 'battant', 'coulissant', 'fixe'].indexOf(pv.type) >= 0 ? pv.type : (porte ? 'simple' : 'battant')), nv: Math.max(1, Math.min(6, Math.round(+pv.nv || 1))) } };
}
/* l'empreinte d'une ouverture ou d'un portail telle que le contrat les porte (ecartsReglages) : un élément rendu tel qu'envoyé se reconnaît */
function cleOuverture(o) { const pv = (o && o.pov && typeof o.pov === 'object') ? o.pov : {}; return o ? [o.kind, o.fac, +o.floor, +o.pos, +o.sill, +o.bayW, +o.bayH, pv.type, +pv.nv].join('|') : ''; }
function clePortail(o) { return o ? [o.kind, o.type, +o.edge, +o.pos, +o.w, +o.h, +o.vantaux].join('|') : ''; }
function portail(x, modele) {
  const o = copie(modele) || {};
  o.kind = (x.kind === 'portillon') ? 'portillon' : 'portail';
  o.type = (['battant', 'coulissant', 'portillon'].indexOf(x.type) >= 0) ? x.type : (o.kind === 'portillon' ? 'portillon' : 'battant');
  o.edge = Math.max(0, Math.min(400, Math.round(+x.edge || 0))); o.pos = Math.max(0, Math.min(100, num(x.pos, 50, 100)));
  o.w = Math.max(60, Math.min(1200, num(x.w, o.kind === 'portillon' ? 100 : 350, 1200))); o.h = Math.max(60, Math.min(400, num(x.h, 160, 400)));
  o.vantaux = (+x.vantaux === 1) ? 1 : 2;
  return o;
}
/* rep (format § 2) → {insts, manquants, notes, plan, nom, hypotheses}. Rien n'est posé ici. refs (modification) : {ref: {type, inst}},
   les objets de la scène envoyée ; un objet rendu avec sa ref part de son état d'avant (réglages hors vocabulaire, finitions, lien) */
function controler(rep, refs) {
  const notes = [], insts = [];
  const note = (niveau, quoi, qui) => notes.push({ niveau, quoi, qui: qui || '' });
  rep = (rep && typeof rep === 'object' && !Array.isArray(rep)) ? rep : {};
  let objets = Array.isArray(rep.objets) ? rep.objets : [];
  if (objets.length > MAX_OBJETS) { note('erreur', F('plus de {0} objets : les suivants sont écartés', MAX_OBJETS), String(objets.length)); objets = objets.slice(0, MAX_OBJETS); }
  objets.forEach((o, i) => {
    if (!o || typeof o !== 'object' || Array.isArray(o)) { note('erreur', T('objet illisible'), '#' + (i + 1)); return; }
    const qui = propre(o.type, 40) + ' « ' + propre(o.nom, 60) + ' »';
    const B = base(o.type);
    if (!B) { note('erreur', T('type inconnu de BPO, objet écarté'), qui); return; }
    const v = voc(o.type), R = (o.reglages && typeof o.reglages === 'object' && !Array.isArray(o.reglages)) ? o.reglages : {};
    const ref = (refs && typeof o.ref === 'string' && own(refs, o.ref) && refs[o.ref].type === o.type) ? refs[o.ref] : null;
    if (ref) Object.assign(B.params, sansCaches(ref.inst.params));
    const avant = copie(B.params), poses = [], envoye = (ref && ref.reglages) || {};
    Object.keys(R).forEach((k) => {
      const val = R[k];
      /* un réglage rendu tel qu'il a été envoyé laisse l'état d'avant (ouvertures façonnées dans l'application, valeur d'une config de
         la bibliothèque hors des bornes du vocabulaire…) : l'objet que la demande ne touche pas reste lui-même, lien compris */
      if (ref && own(envoye, k) && canon(val) === canon(envoye[k])) return;
      /* seules les clés du vocabulaire (curseurs, choix, tableaux connus) : un nom de clé interne du moteur n'est jamais écrit */
      if (k.charAt(0) === '_' || !own(B.params, k) || !(own(v.b, k) || own(v.v, k) || own(TABLEAUX, k))) { note('corrige', F('réglage inconnu écarté : {0}', k), qui); return; }
      const cur = B.params[k];
      if (typeof cur === 'number') {
        let n = (typeof val === 'string') ? parseFloat(val.replace(',', '.')) : val;
        if (typeof n !== 'number' || !Number.isFinite(n)) { note('corrige', F('valeur non numérique écartée : {0}', k), qui); return; }
        const bo = own(v.b, k) ? v.b[k] : null;
        if (bo && (n < bo[0] || n > bo[1])) { const n2 = Math.max(bo[0], Math.min(bo[1], n)); note('corrige', F('{0} = {1} hors bornes, ramené à {2}', k, n, n2), qui); n = n2; }
        if (own(v.v, k) && v.v[k].indexOf(n) < 0) { note('corrige', F('valeur hors liste écartée : {0} = {1}', k, n), qui); return; }
        B.params[k] = n; poses.push(k); return;
      }
      if (typeof cur === 'string' || typeof cur === 'boolean') {
        if (typeof val !== typeof cur) { note('corrige', F('valeur d’un autre type écartée : {0}', k), qui); return; }
        if (!own(v.v, k) || v.v[k].indexOf(val) < 0) { note('corrige', F('valeur hors liste écartée : {0} = {1}', k, propre(val, 40)), qui); return; }
        B.params[k] = val; poses.push(k); return;
      }
      if (Array.isArray(cur) && own(TABLEAUX, k)) {
        if (!Array.isArray(val)) { note('corrige', F('tableau attendu, écarté : {0}', k), qui); return; }
        if (k === 'heights') {
          const h = val.map(Number).filter((x) => Number.isFinite(x)).slice(0, 60).map((x) => Math.max(20, Math.min(1000, Math.round(x))));
          if (!h.length) { note('corrige', T('hauteurs d’étage vides, écartées'), qui); return; }
          B.params.heights = h; poses.push(k); return;
        }
        /* ouvertures et portails : un élément rendu tel qu'envoyé reprend l'élément d'avant (forme, config, sens, affleurement…) ;
           un portail neuf prend pour modèle un portail d'avant de la même sorte */
        const repris = (liste, cle) => { const env = Array.isArray(envoye[k]) ? envoye[k].map(cle) : [], pris = new Set();
          return (x) => { const c = cle(x), i = env.findIndex((e, n) => !pris.has(n) && e === c); if (i >= 0 && liste[i] && typeof liste[i] === 'object') { pris.add(i); return copie(liste[i]); } return null; }; };
        if (k === 'imOpenings') { const r = repris(cur, cleOuverture); B.params.imOpenings = val.slice(0, 60).filter((x) => x && typeof x === 'object').map((x) => r(x) || ouvertureFacade(x)); poses.push(k); return; }
        if (k === 'ouv') { const r = repris(cur, clePortail);
          B.params.ouv = val.slice(0, 12).filter((x) => x && typeof x === 'object').map((x) => r(x) || portail(x, cur.filter((o) => o && typeof o === 'object' && o.kind === (x.kind === 'portillon' ? 'portillon' : 'portail'))[0] || (cur[0] && typeof cur[0] === 'object' ? cur[0] : {}))); poses.push(k); return; }
      }
      note('corrige', F('réglage écarté : {0}', k), qui);
    });
    /* les clés qu'un choix de l'application pose d'un même geste (façades S, E, O avec la façade N ; modèle avec le type d'un véhicule ;
       épaisseur avec le type de cloison), quand la réponse change ce choix sans les régler elle-même */
    if (v.a) poses.forEach((k) => {
      if (!own(v.a, k) || JSON.stringify(B.params[k]) === JSON.stringify(avant[k])) return;
      const t = v.a[k][JSON.stringify(B.params[k])]; if (!t) return;
      Object.keys(t).forEach((k2) => { if (!own(R, k2) && own(B.params, k2) && typeof t[k2] === typeof B.params[k2]) B.params[k2] = t[k2]; });
    });
    if (B.mode === 'immeuble' && typeof B.params.nFloors === 'number') B.params.nFloors = Math.max(1, Math.min(60, Math.round(B.params.nFloors)));
    if (B.mode === 'immeuble' && Array.isArray(B.params.heights) && B.params.nFloors !== B.params.heights.length) {
      if (R.nFloors !== undefined && R.heights === undefined) {
        const hh = B.params.heights, nn = B.params.nFloors; while (hh.length < nn) hh.push(hh[hh.length - 1] || 300); hh.length = nn;
      } else { note('corrige', F('nombre de niveaux aligné sur les hauteurs : {0}', B.params.heights.length), qui); B.params.nFloors = B.params.heights.length; }
    }
    const inst = { mode: B.mode, name: propre(o.nom || o.type, 120), label: propre(o.type, 40), params: B.params, finish: null,
      x: Math.round(num(o.x, 0, 200000)), z: Math.round(num(o.z, 0, 200000)), y: Math.round(num(o.y, 0, 100000)),
      rotY: ((num(o.rotY, 0, 1e6) % 360) + 360) % 360, libre: true, iaType: o.type };
    if (ref) {
      /* l'objet repris garde ce que le contrat ne porte pas (finitions, config d'origine, verrous…) ; s'il n'est pas changé, son lien à
         Ma bibliothèque aussi (libre tel qu'avant) ; changé, il est détaché pour que scnResync ne défasse pas la modification */
      const p0 = ref.inst;
      Object.keys(p0).forEach((k) => { if (k.charAt(0) !== '_' && !own(inst, k)) inst[k] = copie(p0[k]); });
      inst.finish = copie(p0.finish) || null;
      if (typeof p0.label === 'string') inst.label = p0.label;
      inst.libre = (JSON.stringify(B.params) === JSON.stringify(avant)) ? !!p0.libre : true;
    }
    insts.push(inst);
  });
  const manquants = (Array.isArray(rep.manquants) ? rep.manquants : []).slice(0, MAX_MANQUANTS).filter((m) => m && typeof m === 'object').map((m, i) => ({
    id: 'm' + i + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), description: propre(m.description, 400) || T('objet à fabriquer'),
    x: Math.round(num(m.x, 0, 200000)), z: Math.round(num(m.z, 0, 200000)), rotY: ((num(m.rotY, 0, 1e6) % 360) + 360) % 360,
    L: Math.max(10, Math.min(5000, Math.round(num(m.L, 100, 5000)))), P: Math.max(10, Math.min(5000, Math.round(num(m.P, 100, 5000)))),
    H: Math.max(10, Math.min(3000, Math.round(num(m.H, 100, 3000)))), etat: 'a_faire' }));
  let plan = null;
  if (rep.plan && typeof rep.plan === 'object') {
    const L = +rep.plan.largeur_m;
    if (Number.isFinite(L) && L > 1 && L < 5000) plan = { image: Math.max(1, Math.min(MAX_IMAGES, Math.round(+rep.plan.image || 1))), largeur_m: L, nord: ((num(rep.plan.nord, 0, 1e6) % 360) + 360) % 360 };
  }
  return { insts, manquants, notes, plan, nom: propre(rep.nom, 120) || T('Scène décrite'),
    hypotheses: (Array.isArray(rep.hypotheses) ? rep.hypotheses : []).filter((h) => typeof h === 'string').slice(0, 40).map((h) => propre(h, 500)).filter(Boolean), chev: [] };
}
/* une boîte « à fabriquer » (§ 4.6) : une Forme cube ocre aux cotes du manquant */
function boiteAFabriquer(m) {
  const D = W.PARAM_DEFAULTS || {}, U = W.PARAM_USINE || {};
  const p = sansCaches(D.forme || U.forme || {});
  p.shape = 'cube'; p.w = m.L; p.h = m.H; p.d = m.P; p.ops = [];
  return { mode: 'forme', name: propre(T('À fabriquer : ') + m.description, 120), label: 'forme', params: p,
    finish: { col: { forme: OCRE.slice() }, set: { forme: true }, on: { forme: true } },
    x: m.x, z: m.z, y: 0, rotY: m.rotY, libre: true, aFabriquer: { id: m.id, description: m.description, L: m.L, P: m.P, H: m.H } };
}
/* chevauchements AU SOL (ce qui touche le sol : tronc, fondations, roues ; les clôtures, des traits, n'y entrent pas) */
function chevauchements(insts) {
  const sol = insts.map((it) => {
    if (!it || it.mode === 'cloture' || it.planJoint) return null;
    try {
      const f = W.scnFootprint(it); if (!f || f.gx0 === undefined) return W.scnBBox(it);
      const r = (it.rotY || 0) * Math.PI / 180, co = Math.cos(r), si = Math.sin(r), tx = (it.x || 0) / 100, tz = (it.z || 0) / 100, o = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 };
      [[f.gx0, f.gz0], [f.gx1, f.gz0], [f.gx1, f.gz1], [f.gx0, f.gz1]].forEach((p) => { const wx = tx + p[0] * co - p[1] * si, wz = tz + p[0] * si + p[1] * co;
        o.x0 = Math.min(o.x0, wx); o.x1 = Math.max(o.x1, wx); o.z0 = Math.min(o.z0, wz); o.z1 = Math.max(o.z1, wz); });
      return o;
    } catch (e) { return null; }
  });
  const out = [];
  for (let i = 0; i < insts.length; i++) for (let j = i + 1; j < insts.length; j++) {
    const a = sol[i], b = sol[j]; if (!a || !b) continue;
    const ix = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), iz = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0); if (ix <= 0.05 || iz <= 0.05) continue;
    const A = (a.x1 - a.x0) * (a.z1 - a.z0), Bq = (b.x1 - b.x0) * (b.z1 - b.z0), I = ix * iz;
    if (I < 0.25 || I >= 0.8 * Math.min(A, Bq)) continue;   /* l'un posé dans ou sur l'autre : permis */
    out.push({ a: insts[i].name, b: insts[j].name, m2: Math.round(I * 10) / 10 });
  }
  return out;
}
/* le rapport renvoyé au modèle (mode corriger) : ce que le contrôle a écarté, ramené ou trouvé */
function rapportTexte(ctrl) {
  const L = [];
  ctrl.notes.forEach((n) => L.push('- ' + (n.qui ? n.qui + ' : ' : '') + n.quoi));
  ctrl.chev.forEach((c) => L.push('- chevauchement de ' + c.m2 + ' m² au sol entre « ' + c.a + ' » et « ' + c.b + ' »'));
  if (!ctrl.insts.length) L.push('- aucun objet posable : la réponse ne contenait aucun objet du vocabulaire');
  return L.join('\n').slice(0, 6000);
}
/* la scène affichée au format du contrat (§ 4.7) : réglages = ce qui diffère du jeu de base ; hors vocabulaire → fixes */
function ecartsReglages(params, b, type) {
  const v = voc(type), out = {};
  for (const k in params) {
    if (!own(params, k) || k.charAt(0) === '_' || !own(b, k)) continue;
    if (!(own(v.b, k) || own(v.v, k) || own(TABLEAUX, k))) continue;
    if (JSON.stringify(params[k]) === JSON.stringify(b[k])) continue;
    out[k] = (k === 'imOpenings') ? params[k].map((o) => ({ kind: o.kind, fac: o.fac, floor: o.floor, pos: o.pos, sill: o.sill, bayW: o.bayW, bayH: o.bayH, pov: o.pov ? { type: o.pov.type, nv: o.pov.nv } : undefined }))
      : (k === 'ouv') ? params[k].map((o) => ({ kind: o.kind, type: o.type, edge: o.edge, pos: o.pos, w: o.w, h: o.h, vantaux: o.vantaux })) : copie(params[k]);
  }
  return out;
}
/* → {scene (format du contrat), refs ({ref: {type, inst}} : l'état de chaque objet envoyé, pour reprendre ce que le modèle rend)} */
function sceneActuelle() {
  const objets = [], fixes = [], manquants = [], refs = {};
  let n = 0;
  (W.SCENE.instances || []).forEach((it) => {
    if (!it || it.planJoint) return;
    if (it.aFabriquer) { const a = it.aFabriquer; manquants.push({ description: a.description, x: it.x || 0, z: it.z || 0, rotY: it.rotY || 0, L: a.L, P: a.P, H: a.H }); return; }
    const type = typeDe(it);
    if (type) {
      const B = base(type);
      if (B) { const ref = 'o' + (++n), reglages = ecartsReglages(it.params || {}, B.params, type);
        refs[ref] = { type, inst: JSON.parse(enJson(it)), reglages: JSON.parse(JSON.stringify(reglages)) };
        objets.push({ ref, type, nom: propre(it.name || type, 120), x: it.x || 0, z: it.z || 0, rotY: it.rotY || 0, y: it.y || 0, reglages }); return; }
    }
    let bb = null; try { bb = W.scnBBox(it); } catch (e) { bb = null; } let yb = null; try { yb = W.scnYbounds(it); } catch (e) { yb = null; }
    fixes.push({ nom: propre(it.name || it.label || 'objet', 120), x: it.x || 0, z: it.z || 0, rotY: it.rotY || 0,
      L: bb ? Math.round((bb.x1 - bb.x0) * 100) : 100, P: bb ? Math.round((bb.z1 - bb.z0) * 100) : 100, H: yb ? Math.round((yb.mx - yb.mn) * 100) : 100 });
  });
  const r = { nom: E.ctrl ? E.ctrl.nom : T('Scène'), hypotheses: E.ctrl ? E.ctrl.hypotheses : [], objets, manquants };
  if (fixes.length) r.fixes = fixes;
  if (E.ctrl && E.ctrl.plan && E.planPid) r.plan = E.ctrl.plan;
  return { scene: r, refs };
}

/* ------------------------------------------------------------------------------------------------------------------ */
/*  État                                                                                                               */
/* ------------------------------------------------------------------------------------------------------------------ */
let P = null;                 /* le panneau (éléments) */
let E = etatNeuf();
let verrou = false;           /* un appel est en route, du clic à la pose de sa réponse : un second clic n'en lance pas un autre */
let veilleId = 0;             /* la veille de l'aperçu (une autre scène ouverte l'abandonne) */
const PLANS = new Set();      /* les plans figés par ce module depuis le chargement de la page */
const PRIS = new Set();       /* les objets décrits déjà posés à la place d'une boîte */
const ORPHELINS = [];         /* fabrications en cours d'une scène gardée que le module a quittée : {m, sceneId} */
let orphId = 0;
function etatNeuf() {
  /* liste : le tableau d'objets que le module a posé (SCENE.instances tant que c'est sa scène qui est affichée) */
  return { session: null, description: '', images: [], enCours: false, ctrl: null, derniere: null, mise: null, sceneId: null, liste: null,
    planPid: null, planCle: '', sansPlan: false, manquants: [], t0: 0, minuterie: 0, recu: 0, abandon: null, quota: null, guet: 0 };
}
/* un état neuf ; les images jointes et le dernier quota lu restent */
function remettre() {
  clearInterval(E.guet); clearInterval(E.minuterie);
  if (E.sceneId) E.manquants.forEach((m) => { if (m.etat === 'attente') ORPHELINS.push({ m, sceneId: E.sceneId }); });
  const images = E.images, quota = E.quota; E = etatNeuf(); E.images = images; E.quota = quota;
  if (ORPHELINS.length) guetterOrphelins();
}
/* la scène affichée est-elle celle du module ? L'aperçu : le même tableau d'objets. La scène gardée : le même tableau, ou la scène
   rouverte depuis Mes scènes (SCN_CUR), dont le tableau est alors repris. */
function aMoi() {
  const S = W.SCENE; if (!S || !E.liste || !Array.isArray(S.instances)) return false;
  if (S.instances === E.liste) {
    /* la scène du module enregistrée par l'application sous une autre entrée (« Enregistrer », « Partager ») : le module suit cette
       entrée, il ne garde pas une seconde copie et n'écrit plus dans l'ancienne */
    const cur = W.SCN_CUR || null;
    if (cur && cur !== E.sceneId && !(E.mise && cur === E.mise.scnCur)) E.sceneId = cur;
    return true;
  }
  if (!E.mise && E.sceneId && W.SCN_CUR === E.sceneId) { E.liste = S.instances; return true; }
  /* un objet importé retiré de la bibliothèque (BPO_import.retirer) refiltre le tableau : les mêmes objets, moins le retiré, sans
     autre scène ouverte (SCN_CUR inchangé) — c'est encore la sienne */
  const L = S.instances, cur = E.mise ? null : E.sceneId;
  if (L.length && L.length < E.liste.length && (W.SCN_CUR || null) === cur && L.every((it) => E.liste.indexOf(it) >= 0)) { E.liste = L; return true; }
  return false;
}
function veiller() {
  if (veilleId) return;
  veilleId = setInterval(() => {
    if (E.enCours || verrou || !E.mise || !E.liste || !W.SCENE) return;
    if (!aMoi()) abandonner();
  }, 1500);
}
function nomGarde() { try { const s = W.scnLoad().filter((x) => x.id === E.sceneId)[0]; if (s && s.name) return s.name; } catch (e) { /* rien */ } return E.ctrl ? E.ctrl.nom : ''; }

/* ------------------------------------------------------------------------------------------------------------------ */
/*  Panneau (§ 4.2)                                                                                                    */
/* ------------------------------------------------------------------------------------------------------------------ */
const CSS = [
  '.bpo-sc-pan{position:fixed;z-index:9001;left:250px;top:60px;width:430px;max-width:calc(100vw - 16px);max-height:calc(100vh - 120px);display:flex;flex-direction:column;background:var(--pn,#20242c);color:var(--tx,#e8e9ec);border:1px solid var(--ln,#343a45);border-radius:10px;box-shadow:0 12px 40px rgba(0,0,0,.45);font:12px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;box-sizing:border-box}',
  '.bpo-sc-pan *{box-sizing:border-box}',
  '.bpo-sc-titre{display:flex;align-items:center;gap:8px;padding:9px 12px;border-bottom:1px solid var(--ln,#343a45);cursor:move;user-select:none;font-weight:600;font-size:13px}',
  '.bpo-sc-titre span{flex:1}',
  '.bpo-sc-titre button{padding:1px 8px;font-size:12px}',
  '.bpo-sc-corps{padding:10px 12px;overflow:auto;display:flex;flex-direction:column;gap:8px}',
  '.bpo-sc-pan textarea,.bpo-sc-pan input[type=text]{width:100%;background:var(--p2,#262b34);color:var(--tx,#e8e9ec);border:1px solid var(--ln,#343a45);border-radius:6px;padding:6px 8px;font:inherit;resize:vertical}',
  '.bpo-sc-pan textarea{min-height:74px}',
  '.bpo-sc-pan button{font:inherit;font-size:11px;padding:6px 10px;border-radius:6px;border:1px solid var(--ln,#343a45);background:var(--p2,#262b34);color:var(--tx,#e8e9ec);cursor:pointer}',
  '.bpo-sc-pan button:hover{background:var(--ln,#343a45)}',
  '.bpo-sc-pan button:disabled{opacity:.45;cursor:default}',
  '.bpo-sc-pan button.bpo-sc-prim{background:var(--am,#ff8a3d);border-color:var(--am,#ff8a3d);color:#151515;font-weight:600}',
  '.bpo-sc-ligne{display:flex;gap:6px;align-items:center;flex-wrap:wrap}',
  '.bpo-sc-note{font-size:10.5px;color:var(--dm,#9aa3b2);line-height:1.4}',
  '.bpo-sc-etat{font-size:11px;min-height:16px}',
  '.bpo-sc-etat.err{color:#ff8a65}',
  '.bpo-sc-barre{height:4px;border-radius:2px;background:var(--p2,#262b34);overflow:hidden}',
  '.bpo-sc-barre div{height:100%;width:0;background:var(--am,#ff8a3d);transition:width .5s}',
  '.bpo-sc-vign{display:flex;gap:6px;flex-wrap:wrap}',
  '.bpo-sc-vign figure{margin:0;position:relative;width:64px;height:64px;border:1px solid var(--ln,#343a45);border-radius:5px;overflow:hidden;background:#111}',
  '.bpo-sc-vign img{width:100%;height:100%;object-fit:cover}',
  '.bpo-sc-vign button{position:absolute;top:0;right:0;padding:0 5px;font-size:11px;line-height:16px;border:0;border-radius:0 0 0 4px;background:rgba(0,0,0,.6);color:#fff}',
  '.bpo-sc-res{border-top:1px solid var(--ln,#343a45);padding-top:8px;display:flex;flex-direction:column;gap:7px}',
  '.bpo-sc-res h4{margin:0;font-size:12.5px}',
  '.bpo-sc-res ul{margin:0;padding-left:16px}',
  '.bpo-sc-res li{margin:1px 0}',
  '.bpo-sc-res details summary{cursor:pointer;font-weight:600}',
  '.bpo-sc-manq{display:flex;gap:6px;align-items:flex-start}',
  '.bpo-sc-manq span{flex:1}',
  '.bpo-sc-ok{color:#7bd389}'
].join('\n');
function construire() {
  if (!document.getElementById('bpo-sc-styles')) document.head.appendChild(el('style', { id: 'bpo-sc-styles', txt: CSS }));
  const pan = el('div', { cls: 'bpo-sc-pan', role: 'dialog', id: 'bpoScenePan' });
  const bX = el('button', { txt: '✕', title: T('Fermer') });
  const titre = el('div', { cls: 'bpo-sc-titre' }, [el('span', { txt: '✨ ' + T('Décrire une scène') }), bX]);
  const desc = el('textarea', { rows: '4', maxlength: String(PLAFOND_DESCRIPTION), id: 'bpoSceneDesc',
    placeholder: T('Exemple : une maison de plain-pied de 14 × 10 m au milieu d’un terrain de 30 × 40 m clos d’un grillage vert, une piscine de 8 × 4 au sud, deux places de stationnement près du portail.') });
  const fichier = el('input', { type: 'file', accept: 'image/png,image/jpeg,application/pdf', multiple: 'multiple', css: 'display:none' });
  const bJoin = el('button', { txt: '📎 ' + T('Joindre une photo, un plan ou un PDF'), id: 'bpoSceneJoindre' });
  const vign = el('div', { cls: 'bpo-sc-vign' });
  const bComp = el('button', { cls: 'bpo-sc-prim', txt: T('Composer'), id: 'bpoSceneComposer' });
  const bAnn = el('button', { txt: T('Annuler'), css: 'display:none', id: 'bpoSceneArreter' });
  const barre = el('div', { cls: 'bpo-sc-barre', css: 'display:none' }, [el('div')]);
  const etat = el('div', { cls: 'bpo-sc-etat', id: 'bpoSceneEtat' });
  const avis = el('div', { cls: 'bpo-sc-note', txt: T('Ce qui part chez Anthropic (Claude) : la description, les images jointes et, pour une modification, la scène affichée (ses objets, leurs réglages, leurs noms). Rien de Ma bibliothèque. Chaque scène compte dans votre quota.') });
  const res = el('div', { cls: 'bpo-sc-res', css: 'display:none', id: 'bpoSceneResultat' });
  const corps = el('div', { cls: 'bpo-sc-corps' }, [desc, el('div', { cls: 'bpo-sc-ligne' }, [bJoin, fichier]), vign,
    el('div', { cls: 'bpo-sc-ligne' }, [bComp, bAnn]), barre, etat, res, avis]);
  pan.appendChild(titre); pan.appendChild(corps);
  document.body.appendChild(pan);
  bX.onclick = fermer;
  bJoin.onclick = () => fichier.click();
  fichier.onchange = () => { joindre(Array.from(fichier.files || [])); fichier.value = ''; };
  pan.addEventListener('dragover', (e) => { e.preventDefault(); });
  pan.addEventListener('drop', (e) => { e.preventDefault(); joindre(Array.from((e.dataTransfer && e.dataTransfer.files) || [])); });
  desc.addEventListener('paste', (e) => { const f = Array.from((e.clipboardData && e.clipboardData.files) || []); if (f.length) { e.preventDefault(); joindre(f); } });
  bComp.onclick = () => composer();
  bAnn.onclick = () => { if (E.abandon) E.abandon.abort(); };
  /* le panneau se déplace par son titre */
  let g = null;
  titre.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; const r = pan.getBoundingClientRect(); g = { dx: e.clientX - r.left, dy: e.clientY - r.top }; try { titre.setPointerCapture(e.pointerId); } catch (er) { /* rien */ } });
  titre.addEventListener('pointermove', (e) => { if (!g) return; pan.style.left = Math.max(0, Math.min(innerWidth - 120, e.clientX - g.dx)) + 'px'; pan.style.top = Math.max(0, Math.min(innerHeight - 60, e.clientY - g.dy)) + 'px'; });
  titre.addEventListener('pointerup', () => { g = null; });
  P = { pan, desc, fichier, bJoin, vign, bComp, bAnn, barre, etat, res, avis, lang: langue() };
}
function etatTexte(t, erreur, lien) {
  if (!P) return;
  P.etat.className = 'bpo-sc-etat' + (erreur ? ' err' : '');
  P.etat.textContent = t || '';
  if (lien) { P.etat.appendChild(document.createTextNode(' ')); P.etat.appendChild(el('a', { href: lien.href, target: '_blank', rel: 'noopener', txt: lien.txt, css: 'color:var(--am,#ff8a3d)' })); }
}
function occupe(oui) {
  E.enCours = oui;
  if (!P) return;
  P.bComp.disabled = oui; P.bJoin.disabled = oui; P.desc.disabled = oui;
  P.bAnn.style.display = oui ? '' : 'none'; P.barre.style.display = oui ? '' : 'none';
  P.res.querySelectorAll('button,input').forEach((b) => { b.disabled = oui; });
  clearInterval(E.minuterie);
  if (oui) {
    E.t0 = Date.now(); E.recu = 0;
    const maj = () => { const s = Math.round((Date.now() - E.t0) / 1000);
      P.barre.firstChild.style.width = Math.min(95, 3 + s / DUREE_ATTENDUE_S * 92) + '%';
      etatTexte(F('Composition en cours… {0} s', s) + (E.recu ? ' · ' + F('{0} caractères reçus', E.recu.toLocaleString(langue())) : '')); };
    maj(); E.minuterie = setInterval(maj, 1000);
  } else if (E.ctrl) afficherResultat();   /* les boutons du résultat reprennent leur état propre */
}

/* ------------------------------------------------------------------------------------------------------------------ */
/*  Images jointes                                                                                                     */
/* ------------------------------------------------------------------------------------------------------------------ */
function chargerPdfJs() {
  if (W.pdfjsLib) return Promise.resolve(W.pdfjsLib);
  return new Promise((res, rej) => { const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    s.onload = () => { try { W.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; } catch (e) { /* rien */ } res(W.pdfjsLib); };
    s.onerror = () => rej(new Error('pdf.js')); document.head.appendChild(s); });
}
/* reduire : la qualité baisse jusqu'à tenir sous MAX_BASE64 (l'image envoyée au modèle) ; la grande image (vignette, plan figé) ne part pas */
function versJpeg(source, l, h, cote, qualite, reduire) {
  const k = Math.min(1, cote / Math.max(l, h)), cw = Math.max(1, Math.round(l * k)), ch = Math.max(1, Math.round(h * k));
  const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, cw, ch); g.drawImage(source, 0, 0, cw, ch);
  let q = qualite, url = c.toDataURL('image/jpeg', q);
  if (reduire) while (url.length - 23 > MAX_BASE64 && q > 0.4) { q -= 0.1; url = c.toDataURL('image/jpeg', q); }
  return { url, l: cw, h: ch };
}
async function lireFichier(f) {
  if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) {
    /* isEvalSupported : pdf.js 3.11 n'évalue jamais de code tiré du fichier (polices Type 3, CVE-2024-4367) */
    const lib = await chargerPdfJs(), doc = await lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false }).promise, page = await doc.getPage(1);
    const v0 = page.getViewport({ scale: 1 }), k = COTE_PLAN / Math.max(v0.width, v0.height), v = page.getViewport({ scale: k });
    const c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: g, viewport: v }).promise;
    return { source: c, l: c.width, h: c.height, nom: f.name + ' (p. 1)' };
  }
  const url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(f); });
  const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('image illisible')); i.src = url; });
  return { source: im, l: im.naturalWidth, h: im.naturalHeight, nom: f.name };
}
async function joindre(fichiers) {
  if (E.enCours || verrou) return;
  for (const f of fichiers) {
    if (E.images.length >= MAX_IMAGES) { etatTexte(F('{0} images au plus.', MAX_IMAGES), true); break; }
    if (!/^(image\/(png|jpeg)|application\/pdf)$/.test(f.type || '') && !/\.(png|jpe?g|pdf)$/i.test(f.name || '')) { etatTexte(T('Joindre une photo (JPG, PNG) ou un PDF.'), true); continue; }
    try {
      const L = await lireFichier(f), petit = versJpeg(L.source, L.l, L.h, COTE_IMAGE, 0.85, true), grand = versJpeg(L.source, L.l, L.h, COTE_PLAN, 0.85, false);
      if (petit.url.length - 23 > MAX_BASE64) { etatTexte(F('Image trop lourde, même réduite : {0}', propre(f.name, 60)), true); continue; }
      E.images.push({ type: 'image/jpeg', data: petit.url.slice(petit.url.indexOf(',') + 1), grand: grand.url, l: grand.l, h: grand.h, nom: propre(L.nom, 80) });
      etatTexte('');
    } catch (e) { etatTexte(F('Fichier illisible : {0}', propre(f.name, 60)), true); }
  }
  rendreVignettes();
}
function rendreVignettes() {
  if (!P) return;
  P.vign.innerHTML = '';
  E.images.forEach((im, i) => { const x = el('button', { txt: '✕', title: T('Retirer') }); x.onclick = () => { if (E.enCours || verrou) return; E.images.splice(i, 1); rendreVignettes(); };
    P.vign.appendChild(el('figure', { title: im.nom }, [el('img', { src: im.grand, alt: im.nom }), x])); });
}

/* ------------------------------------------------------------------------------------------------------------------ */
/*  Appel à la fonction scene-ia (flux SSE, § 3.3)                                                                     */
/* ------------------------------------------------------------------------------------------------------------------ */
function dateTexte(iso) { const d = new Date(iso); return Number.isFinite(d.getTime()) ? d.toLocaleDateString(langue()) : ''; }
function messageErreur(statut, j) {
  const code = j && j.code, q = j && j.quota;
  if (statut === 401) return { t: T('Connectez-vous à votre compte pour décrire une scène.') };
  if (code === 'anonyme') return { t: T('« Décrire une scène » est réservé aux comptes.'), lien: { href: 'compte.html', txt: T('Créer mon compte gratuit') } };
  if (code === 'abonnement') return { t: T('Abonnement ou essai en cours requis.') };
  if (code === 'quota' && q) return { t: F('Quota atteint : {0} scènes par {1} jours.', q.plafond, q.fenetre_jours || 30) + (q.reinit && dateTexte(q.reinit) ? ' ' + F('Prochaine scène possible le {0}.', dateTexte(q.reinit)) : '') };
  if (code === 'appels_session') return { t: T('Cette scène a épuisé ses appels : recommencez une composition.') };
  if (code === 'appels') return { t: T('Trop d’appels ces 30 derniers jours : réessayez plus tard.') + (j.reinit && dateTexte(j.reinit) ? ' ' + F('Prochain appel possible le {0}.', dateTexte(j.reinit)) : '') };
  if (code === 'sature') return { t: T('Service saturé : réessayez dans quelques heures.') };
  if (code === 'cle_absente' || statut === 404) return { t: T('Service pas encore ouvert.') };
  if (code === 'corps' || code === 'session') return { t: F('Demande refusée : {0}', propre(j && j.error, 200)) };
  return { t: F('Échec du service ({0}). Réessayez dans un instant.', statut) };
}
function messageFlux(ev) {
  const c = ev && ev.code;
  if (c === 'vide' || c === 'delai') return ev.ne_compte_pas ? T('Le modèle n’a pas abouti : simplifiez la description, puis relancez. Cet essai ne compte pas dans votre quota.') : T('Le modèle n’a pas abouti : simplifiez la description, puis relancez.');
  if (c === 'refus') return T('Le modèle a refusé la demande.');
  if (c === 'trop_long') return T('Scène trop longue : décrivez-en une partie, puis complétez par « Modifier ».');
  if (c === 'scene_refusee') return T('Réponse du modèle illisible.');
  return T('Erreur du service de génération : réessayez dans un instant.');
}
async function appeler(corps) {
  const s = (typeof W.scnPartSession === 'function') ? await W.scnPartSession() : null;
  if (!s) { etatTexte(T('Connectez-vous à votre compte pour décrire une scène.'), true); return null; }
  if (s.anon) { const m = messageErreur(403, { code: 'anonyme' }); etatTexte(m.t, true, m.lien); return null; }
  /* le corps hors images, échappement JSON compris, comme le serveur le mesure (100 000 caractères au plus) */
  const corpsTexte = JSON.stringify(corps), images = (corps.images || []).reduce((a, i) => a + String(i.data || '').length, 0);
  if (corpsTexte.length - images > PLAFOND_CORPS) { etatTexte(T('Scène trop grande pour être envoyée au modèle : composez-en une partie à la fois.'), true); return null; }
  occupe(true);
  E.abandon = new AbortController();
  let fin = null;
  const debut = Date.now();
  try {
    let r;
    try {
      r = await fetch(s.url + '/functions/v1/' + FONCTION, { method: 'POST', headers: { 'Authorization': 'Bearer ' + s.jeton, 'Content-Type': 'application/json' },
        body: corpsTexte, signal: E.abandon.signal });
    } catch (e) {
      if (e && e.name === 'AbortError') { etatTexte(T('Composition annulée.')); return null; }
      etatTexte(T('Service injoignable : pas encore ouvert, ou réseau indisponible.'), true); return null;
    }
    if (!r.ok || !/event-stream/.test(r.headers.get('content-type') || '')) {
      let j = null; try { j = await r.json(); } catch (e) { j = null; }
      const m = messageErreur(r.status, j); etatTexte(m.t, true, m.lien); return null;
    }
    const lect = r.body.getReader(), dec = new TextDecoder(); let tampon = '', erreur = null;
    for (;;) {
      let pas;
      try { pas = await lect.read(); } catch (e) { if (e && e.name === 'AbortError') { etatTexte(T('Composition annulée.')); return null; } break; }
      if (pas.done) break;
      tampon += dec.decode(pas.value, { stream: true });
      let k;
      while ((k = tampon.indexOf('\n\n')) >= 0) {
        const bloc = tampon.slice(0, k); tampon = tampon.slice(k + 2);
        let nom = 'message', data = '';
        bloc.split('\n').forEach((l) => { if (l.charAt(0) === ':') return; if (l.slice(0, 6) === 'event:') nom = l.slice(6).trim(); else if (l.slice(0, 5) === 'data:') data += l.slice(5).trim(); });
        if (!data) continue;
        let ev = null; try { ev = JSON.parse(data); } catch (e) { continue; }
        if (nom === 'debut') { if (ev.quota) E.quota = ev.quota; }
        else if (nom === 'delta') { E.recu += String(ev.t || '').length; }
        else if (nom === 'fin') fin = ev;
        else if (nom === 'erreur') { erreur = ev; if (ev.quota) E.quota = ev.quota; }
      }
    }
    if (erreur) { etatTexte(messageFlux(erreur), true); return { erreur }; }
    if (!fin || typeof fin.scene !== 'string') { etatTexte(T('Le flux s’est interrompu avant la fin.'), true); return null; }
    if (fin.quota) E.quota = fin.quota;
    return { fin, duree: Date.now() - debut };
  } finally { occupe(false); E.abandon = null; }
}

/* ------------------------------------------------------------------------------------------------------------------ */
/*  Composer, corriger, modifier                                                                                       */
/* ------------------------------------------------------------------------------------------------------------------ */
/* n : la demande en route — sa session, sa description, les images telles qu'envoyées (le rang du plan s'y lit), les refs */
function demande(session, description, refs) {
  const images = E.images.slice();
  return { session, description, images, envoi: images.map((i) => ({ type: i.type, data: i.data })), refs: refs || null };
}
/* un seul appel à la fois, du clic à la pose : le verrou se prend avant tout await ; à la fin, le panneau revient (même fermé entre-temps) */
async function sousVerrou(fn) {
  if (verrou || E.enCours) return;
  verrou = true;
  try { await fn(); }
  finally { verrou = false; if (P) { P.pan.style.display = ''; if (E.ctrl) afficherResultat(); } }
}
/* la scène composée n'est plus à l'écran : l'aperçu non gardé est abandonné ; la scène gardée attend d'être rouverte */
function horsEcran() {
  if (E.mise) { abandonner(); return; }
  etatTexte(F('La scène composée n’est plus affichée : rouvrez « {0} » dans vos scènes enregistrées, puis relancez.', nomGarde()), true);
  afficherResultat();
}
function composer() {
  return sousVerrou(async () => {
    const d = String((P && P.desc.value) || '').trim().slice(0, PLAFOND_DESCRIPTION);
    if (!d) { etatTexte(T('Décrivez la scène en quelques phrases.'), true); if (P) P.desc.focus(); return; }
    if (E.mise && !aMoi()) abandonner();
    if (E.ctrl && E.mise && !confirm(T('La scène composée n’est pas gardée : une nouvelle composition la remplace. Continuer ?'))) return;
    /* l'état de la composition affichée ne change qu'à la première réponse posable : un refus (quota, service saturé) laisse l'aperçu
       et ses boutons tels quels */
    const n = demande(uuid(), d);
    const r = await appeler({ session: n.session, mode: 'creer', description: d, images: n.envoi, lang: langue() });
    await traiterReponse(r, 'creer', n);
  });
}
function modifier(instruction) {
  return sousVerrou(async () => {
    instruction = String(instruction || '').trim().slice(0, PLAFOND_INSTRUCTION);
    if (!instruction || !E.session || !E.ctrl) return;
    if (!aMoi()) { horsEcran(); return; }
    const a = sceneActuelle(), scene = JSON.stringify(a.scene);
    if (scene.length > PLAFOND_SCENE) { etatTexte(T('Scène trop grande pour être envoyée au modèle : composez-en une partie à la fois.'), true); return; }
    const n = demande(E.session, E.description, a.refs);
    const r = await appeler({ session: n.session, mode: 'modifier', description: n.description, scene, instruction, images: n.envoi, lang: langue() });
    await traiterReponse(r, 'modifier', n);
  });
}
/* « Demander une correction » : la scène telle qu'elle est à l'écran (retouches comprises), avec le rapport du contrôle */
function demanderCorrection() {
  return sousVerrou(async () => {
    if (!E.session || !E.ctrl) return;
    if (!aMoi()) { horsEcran(); return; }
    const a = sceneActuelle(), scene = JSON.stringify(a.scene);
    if (scene.length > PLAFOND_SCENE) { etatTexte(T('Scène trop grande pour être envoyée au modèle : composez-en une partie à la fois.'), true); return; }
    const n = demande(E.session, E.description, a.refs);
    const r = await appeler({ session: n.session, mode: 'corriger', description: n.description, scene, rapport: rapportTexte(E.ctrl), images: n.envoi, lang: langue() });
    await traiterReponse(r, 'corriger', n);
  });
}
/* nouvelle session, nouvelle scène à garder ; la scène d'avant reste mise de côté si l'aperçu n'a pas été gardé */
function nouvelleComposition(n) {
  const mise = E.mise; remettre(); E.mise = mise;
  E.session = n.session; E.description = n.description;
}
async function traiterReponse(r, mode, n) {
  if (!r) return;
  if (r.erreur) {
    /* une réponse illisible à une composition : une nouvelle tentative, une fois, sur la même session */
    if (r.erreur.code === 'scene_refusee' && mode === 'creer' && !n.retente) {
      n.retente = true; etatTexte(T('Réponse illisible : nouvelle tentative…'));
      await traiterReponse(await appeler({ session: n.session, mode: 'creer', description: n.description, images: n.envoi, lang: langue() }), 'creer', n);
    }
    return;
  }
  let rep = null; try { rep = JSON.parse(r.fin.scene); } catch (e) { rep = null; }
  if (!rep) { etatTexte(T('Réponse du modèle illisible.'), true); return; }
  const ctrl = controler(rep, mode === 'creer' ? null : n.refs);
  /* une composition sans objet posable : une correction automatique, une fois, sur la session de la demande (rien n'est encore posé) */
  if (mode === 'creer' && !ctrl.insts.length && !n.autoCorrige && r.fin.scene.length <= PLAFOND_SCENE) {
    n.autoCorrige = true; etatTexte(T('Aucun objet posable : correction automatique…'));
    await traiterReponse(await appeler({ session: n.session, mode: 'corriger', description: n.description, scene: r.fin.scene, rapport: rapportTexte(ctrl), images: n.envoi, lang: langue() }), 'creer', n);
    return;
  }
  if (!ctrl.insts.length && !ctrl.manquants.length) { etatTexte(T('Aucun objet posable dans la réponse du modèle : la scène reste telle quelle.'), true); return; }
  let nomAvant = '';
  if (mode === 'creer') { if (E.mise && !aMoi()) nomAvant = abandonner(); nouvelleComposition(n); }
  else if (!aMoi()) { horsEcran(); return; }   /* une autre scène a été ouverte pendant l'appel : la réponse n'est pas posée */
  E.derniere = r.fin.scene;
  /* une réponse à une modification ou à une correction garde les objets hors vocabulaire de la scène et son plan */
  await poser(ctrl, mode !== 'creer', n.images);
  const fait = F('Scène composée en {0} s.', Math.max(1, Math.round((r.duree || 0) / 1000)));
  if (nomAvant === null) etatTexte(fait + ' ' + T('Sauvegarde impossible : stockage du navigateur plein.'), true);
  else etatTexte(fait + (nomAvant ? ' ' + F('La scène d’avant est enregistrée sous « {0} ».', nomAvant) : ''));
  afficherResultat();
}

/* ------------------------------------------------------------------------------------------------------------------ */
/*  Aperçu, plan dessous, boîtes à fabriquer (§ 4.4 à 4.6)                                                             */
/* ------------------------------------------------------------------------------------------------------------------ */
function mettreDeCote() {
  if (E.mise) return;
  const S = W.SCENE;
  E.mise = { instances: JSON.parse(enJson(S.instances || [])), lights: copie(S.lights || []), film: copie(S.film || null),
    north: (W.SITE ? W.SITE.north : 0), scnCur: W.SCN_CUR || null };
}
function rafraichir(cadrer) {
  if (W.MODE !== 'scene' && typeof W.enterSceneMode === 'function') W.enterSceneMode();
  if (cadrer) W._rvNbPrec = 0;
  W.SCENE.sel = -1; W.SCENE.selSet = [];
  try { W.refreshView(); } catch (e) { /* la vue se refera au prochain geste */ }
}
async function poser(ctrl, modification, images) {
  mettreDeCote();
  const S = W.SCENE, gardes = [];
  /* une modification garde les objets hors vocabulaire (fixes) et le plan ; les objets du vocabulaire et les boîtes viennent de la réponse */
  if (modification) (S.instances || []).forEach((it) => { if (it && !it.aFabriquer && !it.planJoint && !typeDe(it)) gardes.push(it); });
  /* le modèle peut omettre le plan en modifiant : celui de la composition reste */
  if (modification && !ctrl.plan && E.ctrl && E.ctrl.plan) { ctrl.plan = E.ctrl.plan; ctrl.planRepris = true; }
  if (modification) {
    /* les manquants suivent par leur description : un manquant en cours de fabrication garde son guet (et sa boîte, son identifiant) ;
       les manquants fabriqués (devenus des objets, envoyés en fixes) restent listés ; un manquant rendu de même description est une
       autre boîte (deux abris vélos, un deuxième demandé) */
    const faits = E.manquants.filter((o) => o.etat === 'fait'), enCours = E.manquants.filter((o) => o.etat === 'attente');
    ctrl.manquants.forEach((m) => { const i = enCours.findIndex((o) => norm(o.description) === norm(m.description));
      if (i >= 0) { const o = enCours.splice(i, 1)[0]; m.id = o.id; m.etat = 'attente'; m.avant = o.avant; m.t = o.t; } });
    ctrl.manquants = ctrl.manquants.concat(faits);
  }
  const planAvant = (modification && E.ctrl) ? E.ctrl.plan : null;
  E.ctrl = ctrl;
  E.manquants = ctrl.manquants;
  const liste = ctrl.insts.concat(ctrl.manquants.filter((m) => m.etat !== 'fait').map(boiteAFabriquer), gardes);
  S.instances = liste; E.liste = liste;
  if (!modification) { S.lights = []; S.film = null; }
  W.SCN_CUR = null;   /* aperçu : l'autosauvegarde n'écrit rien tant que la scène n'est pas gardée */
  veiller();
  await poserPlan(ctrl, images, planAvant);
  /* une autre scène ouverte pendant que le plan se fige : rien n'y est écrit (ni plan, ni nord) ; la veille abandonnera l'aperçu */
  if (!aMoi()) return;
  if (W.SITE) W.SITE.north = ctrl.plan ? ctrl.plan.nord : (modification ? W.SITE.north : 0);
  rafraichir(!modification);
  await dors(60);
  ctrl.chev = chevauchements(W.SCENE.instances);
  nettoyerPlans();
  if (E.manquants.some((m) => m.etat === 'attente')) guetter();
}
function retirerPlanDe(liste) { for (let i = (liste || []).length - 1; i >= 0; i--) if (liste[i] && liste[i].planJoint) liste.splice(i, 1); }
/* le plan joint FIGÉ en objet importé : un quad texturé à l'échelle lue par le modèle, centré, juste au-dessus du sol (§ 4.5) ; la liste
   d'objets est changée EN PLACE (le module reconnaît sa scène à son tableau) */
async function poserPlan(ctrl, images, planAvant) {
  const plan = ctrl.plan;
  retirerPlanDe(E.liste);
  if (!plan) { E.planPid = null; E.planCle = ''; return; }
  const im = (images || [])[plan.image - 1], cle = (im && im.grand) ? plan.largeur_m + '|' + im.grand.length + ':' + im.grand.slice(-32) : '';
  /* le plan figé de la composition sert encore : le modèle l'a omis ou rendu tel quel, ou son image n'est plus jointe (il reste alors
     à son échelle d'avant) */
  if (E.planPid && planAvant && (ctrl.planRepris || !cle || cle === E.planCle)) {
    if (!cle) ctrl.plan = planAvant;
    if (!E.sansPlan) E.liste.unshift(instancePlan()); return;
  }
  if (!cle || !W.BPO_import || typeof W.BPO_import.bake !== 'function') { E.planPid = null; E.planCle = ''; return; }
  if (!E.planPid || E.planCle !== cle) {
    const Lm = plan.largeur_m, Hm = Lm * im.h / im.l, y = -0.006, x0 = -Lm / 2, x1 = Lm / 2, z0 = -Hm / 2, z1 = Hm / 2;
    const pos = new Float32Array([x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1]);
    const idx = new Uint32Array([0, 2, 1, 0, 3, 2]);   /* normales vers le haut */
    const uv = new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]);   /* le haut de la feuille au nord (−z) : v = 1 en haut, vu au banc WebGL */
    const tid = 'pln_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), nom = propre(T('Plan — ') + (E.ctrl ? E.ctrl.nom : T('scène')), 120);
    let avaitImport = true; try { avaitImport = (W.cfgFoldLoad() || []).some((f) => f && f.id === DOSSIER_IMPORT); } catch (e) { avaitImport = true; }
    let pid = null;
    try { pid = await W.BPO_import.bake(nom, pos, idx, [{ start: 0, count: 6, col: null, tex: tid, name: 'Plan' }], { uv, tex: { [tid]: im.grand } }); }
    catch (e) { pid = null; }
    if (!pid) { E.planPid = null; E.planCle = ''; etatTexte(T('Le plan n’a pas pu être posé sous la scène (stockage du navigateur ?).'), true); return; }
    PLANS.add(pid);
    rangerPlan(pid, nom);
    if (!avaitImport) retirerDossierVide(DOSSIER_IMPORT);   /* « Objets importés », créé par bake pour ce seul plan rangé ailleurs */
    if (!aMoi()) return;   /* une autre scène est à l'écran : le plan n'y entre pas (il sera retiré avec l'aperçu) */
    E.planPid = pid; E.planCle = cle;
  }
  if (!E.sansPlan) E.liste.unshift(instancePlan());
}
function instancePlan() { return { mode: 'fabprod', prod: E.planPid, name: T('Plan joint'), label: T('Plan joint'), x: 0, z: 0, y: 0, rotY: 0, libre: true, planJoint: true }; }
function rangerPlan(pid, nom) {
  try {
    const fo = W.cfgFoldLoad();
    if (!fo.some((f) => f.id === DOSSIER_PLANS)) { fo.unshift({ id: DOSSIER_PLANS, name: T('Plans joints'), parent: null, open: false }); W.cfgFoldStore(fo); }
    const list = W.cfgLoad(), c = list.filter((x) => x.prod === pid)[0];
    if (c) { c.parent = DOSSIER_PLANS; c.name = nom; c.label = 'plan joint'; W.cfgStore(list); }
    if (typeof W.cfgRender === 'function') W.cfgRender();
  } catch (e) { /* le plan reste dans « Objets importés » */ }
}
function retirerDossierVide(id) {
  try {
    if ((W.cfgLoad() || []).some((c) => c && c.parent === id)) return;
    const fo = W.cfgFoldLoad() || [];
    if (fo.some((f) => f && f.parent === id) || !fo.some((f) => f && f.id === id)) return;
    W.cfgFoldStore(fo.filter((f) => !(f && f.id === id)));
    if (typeof W.cfgRender === 'function') W.cfgRender();
  } catch (e) { /* le dossier reste */ }
}
/* un plan sert encore : celui de la composition, ou un plan présent dans la scène affichée, la scène mise de côté ou une scène enregistrée */
function enUsage(pid) {
  if (pid === E.planPid) return true;
  const q = '"' + pid + '"';
  try {
    if (enJson((W.SCENE && W.SCENE.instances) || []).indexOf(q) >= 0) return true;
    if (E.mise && JSON.stringify(E.mise.instances).indexOf(q) >= 0) return true;
    return W.scnLoad().some((sc) => JSON.stringify(sc.instances || []).indexOf(q) >= 0);
  } catch (e) { return true; }
}
/* les plans figés par ce module qui ne servent plus (aperçu abandonné, annulé, plan remplacé) sont retirés, avec leur maillage */
function nettoyerPlans() {
  let retire = false;
  PLANS.forEach((pid) => { if (enUsage(pid)) return; try { W.BPO_import.retirer(pid); } catch (e) { /* déjà retiré */ } PLANS.delete(pid); retire = true; });
  if (retire) retirerDossierVide(DOSSIER_PLANS);
}
/* « Fabriquer » : « Décrire un objet » s'ouvre sur la description du manquant ; à l'objet gardé, la boîte devient l'objet */
async function fabriquer(m) {
  if (!m || m.etat !== 'a_faire' || E.enCours || verrou) return;
  m.avant = new Set(W.cfgLoad().filter((c) => c.type === 'import').map((c) => c.id));
  m.etat = 'attente'; m.t = Date.now();
  const b = document.getElementById('iaObjBtn');
  try { if (b) b.click(); else (await import(TOKEN_OBJET_IA)).ouvrir(); }
  catch (e) { m.etat = 'a_faire'; etatTexte(T('« Décrire un objet » est indisponible.'), true); afficherResultat(); return; }
  const t = await attendre(() => { const x = document.querySelector('.bpo-ia-pan textarea'); return (x && x.offsetParent) ? x : null; }, 6000);
  if (t && !t.disabled) {
    t.value = (m.description + ' — ' + F('hors tout {0} × {1} × {2} cm', m.L, m.P, m.H)).slice(0, 1500);
    t.dispatchEvent(new Event('input', { bubbles: true })); try { t.focus(); } catch (e) { /* rien */ }
  }
  etatTexte(T('« Décrire un objet » est ouvert : « Fabriquer », puis « Garder dans Ma bibliothèque ». La boîte sera remplacée par l’objet.'));
  afficherResultat(); guetter();
}
/* l'objet décrit d'un manquant : une fiche importée portant ia, née après le clic « Fabriquer », pas encore prise par une autre boîte,
   dont la description commence par celle du manquant (« Fabriquer » l'a écrite ainsi) */
function objetFabrique(m, list) {
  const debut = norm(m.description).slice(0, 60);
  return list.filter((x) => x && x.type === 'import' && x.ia && x.prod && !(m.avant && m.avant.has(x.id)) && !PRIS.has(x.prod)
    && norm(x.ia.description).indexOf(debut) === 0)[0] || null;
}
function objetDecrit(m, c, b) {
  return { mode: 'fabprod', prod: c.prod, name: propre(c.name || m.description, 120), label: T('objet décrit'),
    x: b ? (b.x || 0) : m.x, z: b ? (b.z || 0) : m.z, y: b ? (b.y || 0) : 0, rotY: b ? (b.rotY || 0) : m.rotY, libre: true };
}
/* la boîte du manquant devient l'objet, là où elle se trouve (déplacée ou non) ; vrai si la boîte était dans la liste */
function remplacerBoite(liste, m, c) {
  const i = (liste || []).findIndex((it) => it && it.aFabriquer && it.aFabriquer.id === m.id);
  if (i >= 0) liste[i] = objetDecrit(m, c, liste[i]);
  return i >= 0;
}
function remplacerDansEnregistrement(sceneId, m, c) {
  try { const L = W.scnLoad(), sc = L.filter((x) => x.id === sceneId)[0]; if (sc && remplacerBoite(sc.instances, m, c)) W.scnStore(L); } catch (e) { /* rien */ }
}
/* le guet : l'objet décrit remplace sa boîte — dans la scène affichée si c'est celle du module, sinon dans l'enregistrement de la scène
   gardée (jamais dans une autre scène) */
function guetter() {
  if (E.guet) return;
  E.guet = setInterval(() => {
    const att = E.manquants.filter((m) => m.etat === 'attente').sort((a, b) => a.t - b.t);
    if (!att.length) { clearInterval(E.guet); E.guet = 0; return; }
    let list; try { list = W.cfgLoad(); } catch (e) { return; }
    let change = false;
    att.forEach((m) => {
      if (Date.now() - m.t > 30 * 60000) { m.etat = 'a_faire'; change = true; return; }
      const c = objetFabrique(m, list); if (!c) return;
      PRIS.add(c.prod); m.prodFait = c.prod; m.etat = 'fait'; change = true;
      if (aMoi()) {
        if (!remplacerBoite(W.SCENE.instances, m, c)) W.SCENE.instances.push(objetDecrit(m, c, null));
        rafraichir(false);
        if (E.sceneId && !E.mise) majSceneGardee();
      } else {
        remplacerBoite(E.liste, m, c);
        if (E.sceneId && !E.mise) remplacerDansEnregistrement(E.sceneId, m, c);
      }
    });
    if (change && !E.enCours) afficherResultat();
  }, 2000);
}
/* les fabrications en cours d'une scène gardée que le module quitte (nouvelle composition, annulation d'une modification, aperçu
   abandonné) : leur objet va encore à sa boîte — dans la scène affichée si c'est elle (SCN_CUR), sinon dans son enregistrement */
function guetterOrphelins() {
  if (orphId) return;
  orphId = setInterval(() => {
    for (let i = ORPHELINS.length - 1; i >= 0; i--) if (Date.now() - ORPHELINS[i].m.t > 30 * 60000) ORPHELINS.splice(i, 1);
    if (!ORPHELINS.length) { clearInterval(orphId); orphId = 0; return; }
    let list; try { list = W.cfgLoad(); } catch (e) { return; }
    ORPHELINS.slice().forEach((o) => {
      const c = objetFabrique(o.m, list); if (!c) return;
      PRIS.add(c.prod); o.m.prodFait = c.prod; o.m.etat = 'fait'; ORPHELINS.splice(ORPHELINS.indexOf(o), 1);
      if (W.SCN_CUR === o.sceneId && W.SCENE && remplacerBoite(W.SCENE.instances, o.m, c)) { try { W.refreshView(); } catch (e) { /* rien */ } return; }
      remplacerDansEnregistrement(o.sceneId, o.m, c);
    });
  }, 2000);
}

/* ------------------------------------------------------------------------------------------------------------------ */
/*  Garder, annuler, abandonner                                                                                        */
/* ------------------------------------------------------------------------------------------------------------------ */
function maintenantTexte() { const d = new Date(); return d.toLocaleDateString('fr-FR') + ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }
function nomLibre(nom, list) { let n = nom, k = 2; while (list.some((x) => x.name === n)) n = nom + ' (' + (k++) + ')'; return n; }
/* écrit une entrée de Mes scènes ; vrai si elle se relit avec les mêmes objets (le stockage plein ne laisse pas une écriture à moitié prise pour faite) */
function enregistrer(entree) {
  const list = W.scnLoad(), i = list.findIndex((x) => x.id === entree.id);
  if (i >= 0) list[i] = Object.assign(list[i], entree); else list.unshift(entree);
  W.scnStore(list);
  const lu = W.scnLoad().filter((x) => x.id === entree.id)[0];
  return !!lu && enJson(lu.instances || []) === enJson(entree.instances || []);
}
function photoScene() { const S = W.SCENE; return { instances: JSON.parse(enJson(S.instances || [])), lights: copie(S.lights || []), film: copie(S.film || null) || undefined, north: W.SITE ? W.SITE.north : 0, date: new Date().toLocaleDateString('fr-FR') }; }
/* la scène gardée suit la scène affichée (la sienne) ; retirée de Mes scènes entre-temps, elle n'est pas recréée */
function majSceneGardee() {
  if (!E.sceneId || !W.scnLoad().some((x) => x.id === E.sceneId)) return false;
  return enregistrer(Object.assign({ id: E.sceneId }, photoScene()));
}
/* la scène d'avant, pas enregistrée et pas vide, est enregistrée sous « Avant composition — … » : son nom ; '' sans objet ; null si
   le stockage refuse. Une fois enregistrée, elle ne l'est plus une seconde fois. */
function enregistrerAvant(M) {
  if (!M || M.scnCur || !M.instances.length) return '';
  const id = nouvelId(), name = nomLibre(T('Avant composition — ') + maintenantTexte(), W.scnLoad());
  if (!enregistrer({ id, name, instances: M.instances, lights: M.lights, film: M.film || undefined, north: M.north, date: new Date().toLocaleDateString('fr-FR') })) return null;
  M.scnCur = id;
  return name;
}
function garder() {
  if (!E.ctrl || !E.mise || E.enCours || verrou) return false;
  if (!aMoi()) { abandonner(); return false; }
  const nomAvant = enregistrerAvant(E.mise);
  if (nomAvant === null) { etatTexte(T('Sauvegarde impossible : stockage du navigateur plein.'), true); return false; }
  if (!E.sceneId || !W.scnLoad().some((x) => x.id === E.sceneId)) {
    E.sceneId = nouvelId();
    if (!enregistrer(Object.assign({ id: E.sceneId, name: nomLibre(E.ctrl.nom, W.scnLoad()) }, photoScene()))) { E.sceneId = null; etatTexte(T('Sauvegarde impossible : stockage du navigateur plein.'), true); return false; }
  } else if (!majSceneGardee()) { etatTexte(T('Sauvegarde impossible : stockage du navigateur plein.'), true); return false; }
  E.mise = null;
  W.SCN_CUR = E.sceneId;
  try { if (typeof W.buildSceneUI === 'function' && W.MODE === 'scene') W.buildSceneUI(); } catch (e) { /* rien */ }
  nettoyerPlans();
  etatTexte(T('Scène gardée dans vos scènes enregistrées.') + (nomAvant ? ' ' + F('La scène d’avant est enregistrée sous « {0} ».', nomAvant) : ''));
  afficherResultat();
  return true;
}
function annuler() {
  if (E.enCours || verrou) return;
  const M = E.mise, S = W.SCENE;
  if (M && !aMoi()) { abandonner(); return; }   /* une autre scène est à l'écran : elle n'est pas remplacée par celle d'avant */
  if (M) { S.instances = M.instances; S.lights = M.lights; S.film = M.film || null; if (W.SITE) W.SITE.north = M.north; W.SCN_CUR = M.scnCur; rafraichir(true); }
  remettre(); nettoyerPlans();
  if (P) { P.res.style.display = 'none'; P.res.innerHTML = ''; etatTexte(M ? T('Composition annulée : la scène d’avant est revenue.') : ''); }
}
/* l'aperçu non gardé a quitté l'écran (une autre scène ouverte, « Nouvelle scène », un lien reçu) : il est abandonné ; la scène d'avant,
   pas enregistrée, l'est ; la scène affichée n'est pas touchée. Rend le nom sous lequel la scène d'avant est enregistrée. */
function abandonner() {
  const nom = enregistrerAvant(E.mise);
  remettre(); nettoyerPlans();
  if (P) {
    P.res.style.display = 'none'; P.res.innerHTML = '';
    etatTexte(T('Une autre scène est ouverte : la composition non gardée est abandonnée.') + (nom ? ' ' + F('La scène d’avant est enregistrée sous « {0} ».', nom)
      : (nom === null ? ' ' + T('Sauvegarde impossible : stockage du navigateur plein.') : '')), nom === null);
  }
  return nom;
}

/* ------------------------------------------------------------------------------------------------------------------ */
/*  Résultat                                                                                                           */
/* ------------------------------------------------------------------------------------------------------------------ */
function afficherResultat() {
  if (!P || !E.ctrl) return;
  const C = E.ctrl, R = P.res, affichee = aMoi(); R.innerHTML = ''; R.style.display = '';
  const nC = C.notes.filter((n) => n.niveau === 'corrige').length, nE = C.notes.filter((n) => n.niveau === 'erreur').length;
  const nVoc = ((affichee ? W.SCENE.instances : E.liste) || []).filter((it) => it && it.iaType).length;
  const aFaire = C.manquants.filter((m) => m.etat !== 'fait').length;
  R.appendChild(el('h4', { txt: C.nom }));
  const nCh = C.chev.length;
  R.appendChild(el('div', { txt: (nVoc === 1 ? T('1 objet posé') : F('{0} objets posés', nVoc)) + (aFaire ? ' · ' + F('{0} à fabriquer', aFaire) : '')
    + (nC ? ' · ' + (nC === 1 ? T('1 réglage corrigé') : F('{0} réglages corrigés', nC)) : '') + (nE ? ' · ' + (nE === 1 ? T('1 objet écarté') : F('{0} objets écartés', nE)) : '')
    + (nCh ? ' · ' + (nCh === 1 ? T('1 chevauchement') : F('{0} chevauchements', nCh)) : '') }));
  if (!affichee && E.sceneId && !E.mise) R.appendChild(el('div', { cls: 'bpo-sc-note', txt: F('Scène gardée sous « {0} », pas affichée : rouvrez-la dans vos scènes enregistrées pour la modifier.', nomGarde()) }));
  if (C.hypotheses.length) { const d = el('details', {}, [el('summary', { txt: F('Hypothèses du modèle ({0})', C.hypotheses.length) }), el('ul', {}, C.hypotheses.map((h) => el('li', { txt: h })))]); R.appendChild(d); }
  if (C.notes.length || C.chev.length) {
    const lis = C.notes.map((n) => el('li', { txt: (n.qui ? n.qui + ' : ' : '') + n.quoi })).concat(C.chev.map((c) => el('li', { txt: F('chevauchement de {0} m² au sol : {1} / {2}', String(c.m2).replace('.', ','), c.a, c.b) })));
    const bCor = el('button', { txt: T('Demander une correction'), id: 'bpoSceneCorriger' }); bCor.onclick = () => demanderCorrection(); bCor.disabled = !affichee;
    R.appendChild(el('details', {}, [el('summary', { txt: T('Contrôle') }), el('ul', {}, lis), bCor]));
  }
  if (C.manquants.length) {
    R.appendChild(el('div', { txt: T('À fabriquer (absent de BPO) :'), css: 'font-weight:600' }));
    C.manquants.forEach((m) => {
      const b = el('button', { txt: m.etat === 'attente' ? T('En cours…') : T('Fabriquer') }); b.disabled = (m.etat !== 'a_faire'); b.onclick = () => fabriquer(m);
      R.appendChild(el('div', { cls: 'bpo-sc-manq' }, [el('span', { txt: m.description + ' (' + m.L + ' × ' + m.P + ' × ' + m.H + ' cm)' }),
        m.etat === 'fait' ? el('span', { cls: 'bpo-sc-ok', txt: '✓ ' + T('fabriqué'), css: 'flex:0 0 auto' }) : b]));
    });
  }
  if (E.planPid) {
    const cb = el('input', { type: 'checkbox', id: 'bpoScenePlan' }); cb.checked = !E.sansPlan; cb.disabled = !affichee;
    cb.onchange = () => {
      if (!aMoi()) { cb.checked = !E.sansPlan; horsEcran(); return; }
      E.sansPlan = !cb.checked; const S = W.SCENE; retirerPlanDe(S.instances); if (cb.checked) S.instances.unshift(instancePlan());
      rafraichir(false); if (E.sceneId && !E.mise) majSceneGardee();
    };
    R.appendChild(el('label', { cls: 'bpo-sc-ligne' }, [cb, document.createTextNode(T('Plan joint posé sous la scène, à l’échelle lue'))]));
  }
  const inp = el('input', { type: 'text', maxlength: String(PLAFOND_INSTRUCTION), id: 'bpoSceneModif', placeholder: T('Modifier : « agrandis la piscine à 10 × 5 m et décale-la vers l’ouest »') });
  const bMod = el('button', { txt: T('Modifier'), id: 'bpoSceneModifier' }); bMod.onclick = () => modifier(inp.value);
  inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); modifier(inp.value); } };
  inp.disabled = bMod.disabled = !affichee;
  R.appendChild(el('div', { cls: 'bpo-sc-ligne', css: 'flex-wrap:nowrap' }, [inp, bMod]));
  const bG = el('button', { cls: 'bpo-sc-prim', txt: E.mise ? T('Garder dans mes scènes') : T('Gardée ✓'), id: 'bpoSceneGarder' }); bG.disabled = !E.mise; bG.onclick = garder;
  const bA = el('button', { txt: T('Annuler la composition'), id: 'bpoSceneAnnuler' }); bA.onclick = () => { if (!E.mise || confirm(T('Revenir à la scène d’avant ? La scène composée est perdue.'))) annuler(); };
  bA.style.display = E.mise ? '' : 'none';
  R.appendChild(el('div', { cls: 'bpo-sc-ligne' }, [bG, bA]));
  if (E.quota) R.appendChild(el('div', { cls: 'bpo-sc-note', txt: F('Scènes : {0} sur {1} par {2} jours.', E.quota.utilises, E.quota.plafond, E.quota.fenetre_jours || 30) }));
  if (E.enCours) R.querySelectorAll('button,input').forEach((b) => { b.disabled = true; });
}

/* ------------------------------------------------------------------------------------------------------------------ */
/*  Exports                                                                                                            */
/* ------------------------------------------------------------------------------------------------------------------ */
export function ouvrir() {
  /* l'aperçu a quitté l'écran pendant que le panneau était fermé : il est abandonné d'abord (la scène d'avant est enregistrée) */
  if (E.mise && E.liste && !E.enCours && !verrou && W.SCENE && !aMoi()) abandonner();
  /* la langue de l'interface a changé depuis la construction : le panneau se reconstruit (hors appel), description et résultat compris */
  if (P && P.lang !== langue() && !E.enCours && !verrou) { const d = P.desc.value, g = P.pan.style.left, h = P.pan.style.top, et = P.etat.textContent, er = P.etat.className.indexOf('err') >= 0;
    P.pan.remove(); P = null; construire(); P.desc.value = d; P.pan.style.left = g; P.pan.style.top = h; rendreVignettes(); etatTexte(et, er); }
  if (!P) construire();
  if (E.ctrl) afficherResultat();
  P.pan.style.display = '';
  if (W.MODE !== 'scene' && typeof W.enterSceneMode === 'function') W.enterSceneMode();
  if (!E.ctrl) setTimeout(() => { try { P.desc.focus(); } catch (e) { /* rien */ } }, 30);
  return P.pan;
}
export function fermer() {
  if (!P) return;
  if (E.enCours || verrou) { P.pan.style.display = 'none'; return; }   /* l'appel continue ; le panneau revient à la réponse */
  if (E.mise) {
    if (!aMoi()) abandonner();
    else if (E.ctrl && confirm(T('Garder la scène composée dans vos scènes ? (Annuler : revenir à la scène d’avant)'))) { if (!garder()) return; }
    else annuler();
  }
  P.pan.style.display = 'none';
}
export async function disponible() { try { const s = await W.scnPartSession(); return !!(s && !s.anon); } catch (e) { return false; } }
export const _essai = { VERSION, VOCAB, controler, chevauchements, rapportTexte, sceneActuelle: () => sceneActuelle().scene, refsActuelles: () => sceneActuelle().refs,
  typeDe, base, poser, garder, annuler, fabriquer, aMoi, abandonner, plans: () => Array.from(PLANS), orphelins: () => ORPHELINS.length,
  refPour: (it) => { const type = typeDe(it), B = type ? base(type) : null; return B ? { type, inst: JSON.parse(enJson(it)), reglages: JSON.parse(JSON.stringify(ecartsReglages(it.params || {}, B.params, type))) } : null; },
  etat: () => ({ ctrl: E.ctrl, manquants: E.manquants, mise: !!E.mise, sceneId: E.sceneId, planPid: E.planPid, images: E.images.length, enCours: E.enCours,
    occupe: verrou || E.enCours, session: E.session, quota: E.quota, liste: !!E.liste, aMoi: aMoi() }),
  joindreDonnees: (liste) => { E.images = liste.slice(0, MAX_IMAGES); if (P) rendreVignettes(); } };
