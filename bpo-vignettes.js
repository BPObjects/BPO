/* ============================================================================
   BPO — vignettes des choix (02/01/2027)
   ----------------------------------------------------------------------------
   Une petite image au-dessus du mot, dans les choix des configurateurs : plantes,
   toitures, portes, garde-corps... Les images sont des photos des objets de BPO
   eux-mêmes, prises d'avance dans le studio blanc (CODE/vignettes-choix).
   Rien n'est changé dans les panneaux : ce module regarde les grilles de choix
   (.mat-grid) du panneau, reconnaît chaque option à son texte FRANÇAIS (gardé par
   translateDOM dans __fr, donc dans toutes les langues) et y glisse l'image.
   Une option sans image garde son bouton d'avant. Une planche d'images par
   configurateur, chargée seulement quand son panneau s'affiche.
   Images et table : data/vignettes/ ; table : data/vignettes/table.js (BPO_VIGN).
   Retrait : supprimer les deux balises <script> de app.html.
   ============================================================================ */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_vignettes) return;
var D = document;
/* texte français d'un nœud, même quand l'application l'a traduit */
function fr(e) { var s = ''; for (var n = e.firstChild; n; n = n.nextSibling) s += n.nodeType === 3 ? (n.__fr !== undefined ? n.__fr : n.nodeValue) : n.nodeType === 1 && n.className !== 'vgn' ? fr(n) : ''; return s.replace(/’/g, "'").replace(/\s+/g, ' ').trim(); }
function court(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
/* le titre écrit juste au-dessus de la grille, s'il y en a un */
function titre(g) { var p = g.previousElementSibling; return p && /(^| )slbl( |$)/.test(p.className) ? fr(p) : ''; }
function boutons(g) { return [].filter.call(g.children, function (b) { return b.tagName === 'BUTTON'; }); }
/* la rubrique repliable où se trouve la grille */
function rubrique(g) { var c = g.closest('.grp-bd'), p = c && c.previousElementSibling; return p && /(^| )grp-hd( |$)/.test(p.className) ? fr(p).replace(/^[^0-9A-Za-zÀ-ÿ]+/, '') : ''; }
function groupe(g) { var B = boutons(g); return B.length ? rubrique(g)+'|'+titre(g)+'|'+fr(B[0]) : ''; }
function cle(gr, b) { return court(gr+'|'+fr(b)); }
/* la table du configurateur affiché : celle de sa catégorie (maison et immeuble partagent un mode), sinon celle du mode */
function table(mode) { var T = window.BPO_VIGN, t = T && (typeof CAT !== 'undefined' && T[CAT] && T[CAT].s ? T[CAT] : T[mode]); return t && t.alias ? T[t.alias] : t; }
function image(b, t, x) { if (b.querySelector('.vgn') || !x || !t.s[x[0]]) return 0; var p = t.s[x[0]], i = x[1], e = D.createElement('i'), c = p[1], l = Math.ceil(p[2]/c); e.className = 'vgn'; e.setAttribute('aria-hidden', 'true'); e.style.cssText = 'background-image:url("data/vignettes/'+p[0]+'?v='+(window.BPO_VIGN.v || 1)+'");background-size:'+c*100+'% '+l*100+'%;background-position:'+(c > 1 ? i%c/(c-1)*100 : 0)+'% '+(l > 1 ? (i/c|0)/(l-1)*100 : 0)+'%'; b.insertBefore(e, b.firstChild); return 1; }
function plante(b, id) { var V = window.BPO_VIGN && BPO_VIGN.vegetation; return V && V.p[id] ? image(b, V, V.p[id]) : 0; }
function pose(g, mode) { var t = table(mode), B = boutons(g), n = 0, gr, V = window.BPO_VIGN.vegetation;
  if (mode === 'vegetation' && V && B.length > 1) { var parNom = {}, parFam = {};
    (typeof VEG_ESSENCES !== 'undefined' ? VEG_ESSENCES : []).forEach(function (v) { parNom[String(v.l).replace(/’/g, "'")] = v.id; });
    (window.BPO_flore && BPO_flore.FAM || []).forEach(function (f) { parFam[String(f[1]).replace(/’/g, "'")] = V.fam[f[0]]; });
    var N = B.every(function (b) { return parNom[fr(b)]; }) ? parNom : B.every(function (b) { return parFam[fr(b)]; }) ? parFam : null;
    if (N) B.forEach(function (b) { n += plante(b, N[fr(b)]); }); }
  if (!n && t && t.o) { gr = groupe(g); B.forEach(function (b) { n += image(b, t, t.o[cle(gr, b)]); }); }
  if (n) g.classList.add('vg'); }
function passe() { var h = D.getElementById('params'); if (!h || typeof MODE === 'undefined' || !window.BPO_VIGN) return;
  [].forEach.call(h.querySelectorAll('.mat-grid:not([data-vg])'), function (g) { g.setAttribute('data-vg', '1'); try { pose(g, MODE); } catch (e) {} });
  /* panneau de la scène : les plantes à poser */
  [].forEach.call(h.querySelectorAll('button[data-veg]:not([data-vg])'), function (b) { b.setAttribute('data-vg', '1'); if (plante(b, b.getAttribute('data-veg'))) b.parentNode.classList.add('vg', 'vgs'); }); }
var S = D.createElement('style'); S.textContent = [
  '#params .vg{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(84px,1fr))!important;gap:6px!important}',
  '#params .vg>button{display:flex!important;flex-direction:column;align-items:stretch;justify-content:flex-start;gap:5px;padding:4px 4px 6px!important;text-align:center;line-height:1.2;min-width:0;overflow-wrap:anywhere}',
  '#params .vgn{display:block;width:100%;aspect-ratio:1/1;border-radius:4px;background-color:#ececea;background-repeat:no-repeat;flex:none}',
  '#params .vg>button:not(:has(.vgn)){justify-content:center}',
  '#params .vg>button.on .vgn{box-shadow:0 0 0 1px var(--am)}'
].join('\n'); D.head.appendChild(S);
function demarre() { var h = D.getElementById('params'); if (!h) return; new MutationObserver(passe).observe(h, { childList: true, subtree: true }); passe(); }
if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', demarre); else demarre();
window.BPO_vignettes = { passe: passe, rubrique: rubrique, fr: fr, court: court, titre: titre, groupe: groupe, cle: cle, boutons: boutons };
})();
