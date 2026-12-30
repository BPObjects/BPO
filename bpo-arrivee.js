/* BPO - ARRIVEE (30/12/2026, demande d'AL) : l'app s'ouvre sur une scene vide, au bord de la mer, et non plus sur l'immeuble.
   REGLES
   - c'est l'onglet Scene ordinaire (enterSceneMode) : l'onglet Objet ramene a l'immeuble. La scene a allume WebGL ; le premier objet ouvert
     apres elle retrouve la vue d'avant (« Lisse », avec ses cotes), comme quand l'app s'ouvrait sur lui ;
   - le bord de mer est prete a cette scene vide : le decor habituel de l'utilisateur n'est pas reecrit, et il revient des qu'il ouvre une
     scene enregistree, partagee ou de demonstration. S'il choisit lui-meme un decor, c'est le sien. « Classique » (decor naturel eteint) reste eteint ;
   - rien ne change pour qui arrive pour autre chose : lien de scene partagee, apercu d'une marque, page d'une brique, SketchUp, vieux moteur,
     scene reprise apres un rechargement (bpo-affichage.js) ; ni sans WebGL, ou la scene vide ne serait qu'une grille.
   Se charge apres bpo-ambiance.js et avant bpo-cockpit.js : il passe avant le Cockpit au DOMContentLoaded. */
(function () {
'use strict';
var W = window, D = document;
function ailleurs() {
  if (W.BPO_BRIQUE || W.BPO_OLD_ENGINE || W.BPO_APERCU_ARRIVEE) return true;
  if (/[?&]scene=[0-9a-f]{32}(?:&|$)/.test(location.search)) return true;
  if (/SketchUp/i.test(navigator.userAgent) || W.sketchup || (W.chrome && W.chrome.webview)) return true;
  try { return !!sessionStorage.getItem('bpo_reprise_scene'); } catch (e) { return false; }
}
function arrive() {
  var A = W.BPO_ambiance;
  if (!A || !A.arrivee || typeof W.enterSceneMode !== 'function' || W.MODE !== 'immeuble' || W.SCENE.instances.length || ailleurs()) return;
  var moteur = W.ENGINE, cadre, choisit;
  W.enterSceneMode();
  if (!W.WGL.gActive) { W.selectCat('immeuble'); W.buildCatList(); W.refreshView(); return; }
  A.arrivee(); W.BPO_ARRIVEE = 1;   /* bpo-visite.js : la petite intro ne se joue que d'ici */
  cadre = W.scnCadreOuverte;   /* toute scene ouverte passe par la */
  W.scnCadreOuverte = function () { A.decorHabituel(); return cadre.apply(this, arguments); };
  choisit = W.selectCat;
  W.selectCat = function (id) {
    if (moteur && id !== 'scene' && W.MODE === 'scene') {
      if (W.ENGINE !== moteur) { W.ENGINE = moteur; if (W.WGL.gActive) W.WGL.hideGeneric(); W.buildRenderRow(); W.buildRenderBanner(); }
      moteur = null;
    }
    return choisit.apply(this, arguments);
  };
}
function essaie() { try { arrive(); } catch (e) { console.warn('BPO arrivee :', e); } }
if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', essaie); else essaie();
})();
