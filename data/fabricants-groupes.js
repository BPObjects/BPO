/* CATÉGORIES DE FABRICANTS (28/12/2026) — UNE seule définition, lue par app.html (mur « Nos fabricants », liste de
   gauche, recherche) et par marques.html, où AL range ses marques. Source : CODE/marques-reglages/fabricants-groupes.js.
   Hors de data/fabricants.js, dont les outils de marque réécrivent des lignes entières.

   Rang d'une marque, dans l'ordre : 1. le choix d'AL (table Supabase `marques_groupes`) ; 2. la liste `m` ci-dessous ;
   3. « Autres marques » : une marque neuve ne disparaît jamais.
   Le choix est l'id d'une catégorie d'ici (« mobilier ») ou le NOM d'une catégorie neuve (« Bureaux et salles »).
   Une catégorie neuve n'a pas d'autre existence que ses marques : elle naît avec la première, s'efface avec la dernière.
   Écrire en ES5. */
var FAB_GROUPES=[
  {id:'mobilier',  label:'Mobilier', m:['al_design','arnal','vitra','mara','haworth','hushoffice','fermob','collett_victor','northdeco']},
  {id:'batiment',  label:'Bâtiment', m:['lallemant','arcelormittal','tellier','dampere','technal','velux','geberit','siedle']},
  {id:'eclairage', label:'Éclairage', m:['flos','ragni']},
  {id:'exterieur', label:'Extérieur et sécurité', m:['area','dirickx','automatic_systems','rebloc','glissieres_beton','bennes_dechets']},
  {id:'industrie', label:'Industrie et logistique', m:['mecalux','kardex','simai','cat_lift','toyota_mh','mora','verlinde','palettes_bois','cuves_fioul','armoires_outillage','tables_roulantes','snapon','anjou_tolerie']},
  {id:'communs',   label:'Locaux communs', m:['fontaines_reseau','distributeurs_auto','rossignol']},
  {id:'autres',    label:'Autres marques', m:[]}
];
var FAB_GROUPE_CHOISI={};   /* id de marque -> catégorie choisie par AL */
/* Nom propre (espaces simples) d'une catégorie, ou '' s'il n'est pas admis : 2 à 40 caractères, ni < ni >. */
function fabNomGroupe(v){
  v=typeof v==='string'?v.replace(/\s+/g,' ').replace(/^ | $/g,''):'';
  return (v.length>=2 && v.length<=40 && !/[<>\x00-\x1f]/.test(v))?v:'';
}
/* La catégorie déjà connue sous ce nom ou cet id, sans tenir compte des accents ni des majuscules. */
function fabGroupeNomme(v){
  var plat=function(t){ t=t.toLowerCase(); return t.normalize?t.normalize('NFD').replace(/[\u0300-\u036f]/g,''):t; };
  for(var i=0;i<FAB_GROUPES.length;i++) if(FAB_GROUPES[i].id===v || plat(FAB_GROUPES[i].label)===plat(v) || plat(FAB_GROUPES[i].id)===plat(v)) return FAB_GROUPES[i];
  return null;
}
/* Applique les lignes {id, groupe} de la table. Rejouable : repart à chaque fois de la liste ci-dessus.
   Les catégories neuves se rangent par ordre alphabétique, juste avant « Autres marques ». */
function fabGroupesRegles(rows){
  for(var i=FAB_GROUPES.length-1;i>=0;i--) if(FAB_GROUPES[i].neuf) FAB_GROUPES.splice(i,1);
  FAB_GROUPE_CHOISI={}; var neufs=[], n=0;
  (Array.isArray(rows)?rows:[]).forEach(function(r){
    var nom=r && typeof r.id==='string' ? fabNomGroupe(r.groupe) : ''; if(!nom) return;
    var g=fabGroupeNomme(nom);
    if(!g){ g={id:'n:'+encodeURIComponent(nom.toLowerCase()), label:nom, m:[], neuf:true}; FAB_GROUPES.push(g); neufs.push(g); }
    FAB_GROUPE_CHOISI[r.id]=g; n++;
  });
  if(neufs.length){
    neufs.sort(function(a,b){ return a.label.localeCompare(b.label,'fr'); });
    var fixes=FAB_GROUPES.filter(function(g){ return !g.neuf; }), autres=fixes.pop();
    FAB_GROUPES.length=0; Array.prototype.push.apply(FAB_GROUPES, fixes.concat(neufs,[autres]));
  }
  return n;
}
/* La catégorie d'origine d'une marque, avant tout choix d'AL ; puis celle qui vaut. */
function fabGroupeOrigine(c){
  for(var i=0;i<FAB_GROUPES.length;i++) if(FAB_GROUPES[i].m.indexOf(c.id)>=0) return FAB_GROUPES[i];
  return FAB_GROUPES[FAB_GROUPES.length-1];
}
function fabGroupeDe(c){ return FAB_GROUPE_CHOISI.hasOwnProperty(c.id)?FAB_GROUPE_CHOISI[c.id]:fabGroupeOrigine(c); }
