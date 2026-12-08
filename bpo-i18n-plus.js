/* ============================================================================
   bpo-i18n-plus.js — complément de traduction, une langue à la fois
   ----------------------------------------------------------------------------
   Les tables d'app.html ne savent traduire qu'un texte ÉGAL à une clé, et les 18
   langues sont chargées chez tout le monde. Ce module ajoute deux choses :
   1. data/i18n-plus/<langue>.js, chargé seulement quand cette langue est active
      (descriptifs des fabricants, réglages des objets de marque, messages) ;
   2. BPO_TRAD(texte, langue), appelé par translateDOM, T() et trI18N() quand la
      clé exacte n'existe pas. Dans l'ordre :
        a. les nombres deviennent des repères : « Course ramenée à 3,20 m » est
           cherché sous « Course ramenée à {0} m » ;
        b. idem, plus les noms entre guillemets : « {0} » ;
        c. phrase par phrase (descriptifs), toutes traduites ou aucune ;
        d. de part et d'autre de « · », puis de « — » ;
        e. élément par élément d'une énumération, tous traduits ou aucun.
      Entre b et c : les clés à repères de TEXTE. {t0} = un morceau qui doit lui-même
      se traduire (« Colonne de commande à {t0} ») ; {x0} = libre (nom, message d'erreur).
      Rend null si rien ne convient : le français reste, jamais un mélange.
      BPO_TRAD(nom, langue, true) : un NOM saisi par l'utilisateur (élément data-nom). Connu en entier, ou null :
      ni phrases, ni « · », ni « — », ni virgules.
   Même découpage côté fabrication : CODE/i18n/plus/ exécute CE fichier.
   Sans ce module ou sans le fichier de langue, l'app tourne comme avant.
   ========================================================================== */
(function (glob) {
  'use strict';
  var VERSION = '20261207b';              /* à changer à CHAQUE réécriture d'un data/i18n-plus/*.js */
  var DICO = {}, ETAT = {}, ESSAIS = {}, CACHE = {}, MOTIFS = {}, FUSION = {}, NCACHE = 0;
  var POINT = { en: 1, zh: 1, ja: 1, hi: 1, ar: 1 };          /* séparateur décimal : point ; virgule ailleurs */
  var NOMBRE = /\d{1,3}(?:[   ]\d{3})+(?!\d)(?:,\d+)?|\d+(?:[.,]\d+)?/g;
  var GUILL = /«[   ]?[^«»]*[   ]?»/g;

  function propre(s) { return String(s).replace(/’/g, "'").replace(/[  ]/g, ' ').trim(); }
  function nombre(v, lg) { return (POINT[lg] && /^[\d ]+,\d+$/.test(v)) ? v.replace(',', '.') : v; }
  /* gabarit : { k: texte à repères, v: valeurs } */
  function gabarit(s, noms) {
    var v = [], k = s;
    if (noms) k = k.replace(GUILL, function (m) { v.push(m.replace(/^«\s?|\s?»$/g, '')); return '« \u0001' + (v.length - 1) + '\u0002 »'; });
    /* le repère d'un nom contient un chiffre : on ne renumérote que hors repère */
    k = k.split(/(\u0001\d+\u0002)/).map(function (p) {
      if (p.charAt(0) === '\u0001') return '{' + p.slice(1, -1) + '}';
      return p.replace(NOMBRE, function (m) { v.push(m); return '{' + (v.length - 1) + '}'; });
    }).join('');
    return { k: k, v: v };
  }
  function phrases(s) { return s.replace(/([.!?…])\s+(?=[A-ZÀÂÉÈÊËÎÏÔÛÇŒ«(0-9])/g, '$1\u0003').split('\u0003'); }

  function exact(k, lg) {
    var d = DICO[lg]; if (d && Object.prototype.hasOwnProperty.call(d, k)) return d[k];
    try { if (typeof I18N !== 'undefined' && I18N[lg] && I18N[lg][k] != null) return I18N[lg][k]; } catch (e) {}
    return null;
  }
  function simple(s, lg) {
    var r = exact(s, lg), g, i; if (r != null) return r;
    for (i = 0; i < 2; i++) {
      g = gabarit(s, i === 1); if (!g.v.length) continue;
      r = exact(g.k, lg);
      if (r != null) return r.replace(/\{(\d+)\}/g, function (m, n) { return g.v[n] != null ? nombre(g.v[n], lg) : m; });
    }
    if ((g = /^(.*[a-zà-ÿ)]) (\d{1,5})$/i.exec(s)) && (r = exact(g[1], lg)) != null) return r + ' ' + g[2];      /* « Assise 2 » */
    return null;
  }
  /* rien à traduire : chiffres, unités, symboles, références */
  function neutre(s) { return !/[A-Za-zÀ-ÿ]{3}/.test(s.replace(/\b(?:mm|cm|dm|kg|kN|kWh?|lm|LED|RAL|IFC|DXF|GSM|BPO|EUR|IP|IK|PMR|max|min)\b/g, '')); }
  /* puce, tiret ou deux-points collés au texte : « — Titre : » → [« — », « Titre », « : »] */
  function coeur(s) {
    var m = /^([^A-Za-zÀ-ÿ0-9«({≈Ø<>≥≤]*)([\s\S]*?)([\s:;,…→•]*)$/.exec(s);
    return (m && m[2] && m[2] !== s) ? [m[1], m[2], m[3]] : null;
  }
  function motifs(lg) {
    if (MOTIFS[lg]) return MOTIFS[lg];
    var L = [], d = DICO[lg], k;
    for (k in d) if (/\{[tx]\d\}/.test(k)) (function (k) {
      var noms = [], rx = k.split(/(\{[tx]\d\})/).map(function (p) {
        if (!/^\{[tx]\d\}$/.test(p)) return p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        noms.push(p.slice(1, -1)); return p.charAt(1) === 'x' ? '([\\s\\S]+?)' : '([^·—]+?)';
      }).join('');
      L.push({ rx: new RegExp('^' + rx + '$'), noms: noms, t: d[k], n: k.replace(/\{..\}/g, '').length });
    })(k);
    L.sort(function (a, b) { return b.n - a.n; });           /* le plus précis d'abord */
    return (MOTIFS[lg] = L);
  }
  function parMotif(s, lg, niv) {
    var L = motifs(lg), i, j, m, v, r, ok;
    for (i = 0; i < L.length; i++) {
      if (!(m = L[i].rx.exec(s))) continue;
      for (v = {}, ok = true, j = 0; ok && j < L[i].noms.length; j++) {
        r = cherche(m[j + 1], lg, niv + 1);
        if (r == null && neutre(m[j + 1])) r = m[j + 1].replace(NOMBRE, function (x) { return nombre(x, lg); });
        if (r == null && L[i].noms[j].charAt(0) === 'x') r = m[j + 1];
        if (r == null) ok = false; else v[L[i].noms[j]] = r;
      }
      if (ok) return L[i].t.replace(/\{([tx]\d)\}/g, function (x, n) { return v[n] != null ? v[n] : x; });
    }
    return null;
  }
  function morceaux(s, sep, joint, lg, strict, niv) {
    var p = s.split(sep), ok = 0, i, r, t, out = [];
    if (p.length < 2) return null;
    for (i = 0; i < p.length; i++) {
      t = p[i].trim(); if (!t) { out.push(''); continue; }
      r = strict ? simple(t, lg) : cherche(t, lg, niv + 1);
      if (r != null) { ok++; out.push(r); }
      else if (neutre(t)) out.push(t.replace(NOMBRE, function (m) { return nombre(m, lg); }));
      else if (strict) return null;
      else out.push(t);
    }
    return ok ? out.join(joint) : null;
  }
  function cherche(s, lg, niv) {
    var r = simple(s, lg), c, ph, out, i; if (r != null || niv > 6) return r;
    if ((c = /^(.*\S) \((\d+)\)$/.exec(s)) && (r = cherche(c[1], lg, niv + 1)) != null) return r + ' (' + c[2] + ')';      /* « ▸ Gamme (12) » */
    if ((r = parMotif(s, lg, niv)) != null) return r;
    if ((c = coeur(s))) { r = cherche(c[1], lg, niv + 1); return r == null ? null : c[0] + r + c[2].replace(/^ (?=[:;])/, ''); }
    ph = phrases(s);
    if (ph.length > 1) {
      for (out = [], i = 0; i < ph.length; i++) { r = cherche(ph[i], lg, niv + 1); if (r == null) { if (neutre(ph[i])) r = ph[i]; else break; } out.push(r); }
      if (i === ph.length) return out.join(lg === 'zh' || lg === 'ja' ? '' : ' ');
      return null;
    }
    if ((r = morceaux(s, / +· +/, ' · ', lg, false, niv)) != null) return r;
    if ((r = morceaux(s, / +— +/, ' — ', lg, false, niv)) != null) return r;
    return s.indexOf(', ') > 0 ? morceaux(s, /, +/, ', ', lg, true, niv) : null;
  }
  /* un nom saisi : lui-même, son numéro, son compte « (3) », la mention « (reçue…) » de l'app, ou le titre de sa fiche
     (« Objet importé - <nom> », où le nom reste libre) */
  function entier(s, lg, niv) {
    var r = simple(s, lg), c, n; if (r != null || niv > 6) return r;
    if ((c = /^(.*\S) \((\d+)\)$/.exec(s)) && (r = entier(c[1], lg, niv + 1)) != null) return r + ' (' + c[2] + ')';
    if ((c = /^([\s\S]*\S) (\(reçue[^()]*\))$/.exec(s)) && (r = cherche('X ' + c[2], lg, niv + 1)) != null && r.indexOf('X') >= 0) {
      n = entier(c[1], lg, niv + 1); return r.replace('X', function () { return n != null ? n : c[1]; });
    }
    if ((c = /^([^-]+ - )([\s\S]+)$/.exec(s)) && (r = exact(c[1] + '{t0}', lg)) != null) {
      n = entier(c[2], lg, niv + 1); return r.replace('{t0}', function () { return n != null ? n : c[2]; });
    }
    if ((c = coeur(s)) && (r = entier(c[1], lg, niv + 1)) != null) return c[0] + r + c[2];
    return null;
  }
  function trad(texte, lg, nom) {
    if (!lg || lg === 'fr' || !DICO[lg]) return null;
    var s = propre(texte); if (s.length < 2 || !/[A-Za-zÀ-ÿ]{2}|^R\+\d+$/.test(s)) return null;      /* « R+1 » : un niveau */
    var c = CACHE[lg] || (CACHE[lg] = {}); var cle = nom ? '\u0004' + s : s; if (Object.prototype.hasOwnProperty.call(c, cle)) return c[cle];
    if (++NCACHE > 8000) { CACHE = {}; c = CACHE[lg] = {}; NCACHE = 1; }
    var r = null; try { r = nom ? entier(s, lg, 0) : cherche(s, lg, 0); } catch (e) {}
    return (c[cle] = r);
  }

  /* --- chargement : la langue active, et elle seule -------------------------------------------- */
  var LANGUES = /^(en|es|it|de|pt|hu|zh|ja|hi|ru|uk|ar|pl|sv|da|fi|no|ro)$/;
  function active() {
    var l = brute(); return l === 'fr' || LANGUES.test(l) ? l : /^n[bn]$/.test(l) ? 'no' : 'en';      /* même repli que pick() d'app.html */
  }
  function brute() {
    try { if (typeof LANG !== 'undefined' && LANG) return LANG; } catch (e) {}
    try { var m = localStorage.getItem('bpo_lang'); if (m) return m; } catch (e) {}
    try { return (navigator.language || navigator.userLanguage || 'en').slice(0, 2).toLowerCase(); } catch (e) { return 'en'; }
  }
  function charge(lg) {
    if (!lg || lg === 'fr' || ETAT[lg] || !LANGUES.test(lg)) return;
    ETAT[lg] = 1;
    var s = document.createElement('script');
    s.src = 'data/i18n-plus/' + lg + '.js?v=' + VERSION; s.async = true;
    s.onerror = function () {                             /* réseau coupé : trois reprises, puis au prochain changement de langue */
      ETAT[lg] = 0; ESSAIS[lg] = (ESSAIS[lg] || 0) + 1;
      if (ESSAIS[lg] < 4) setTimeout(function () { if (active() === lg) charge(lg); }, 2000 * ESSAIS[lg]);
    };
    (document.head || document.documentElement).appendChild(s);
  }
  /* les entrées rejoignent I18N[lg], et PRIMENT : ce fichier porte aussi les corrections des anciennes tables.
     Appelé en tête de translateDOM : c'est le seul moment où l'on est sûr que toutes les tables sont posées. */
  glob.BPO_I18N_FUSION = function (lg) {
    var d = DICO[lg], k; if (!d || FUSION[lg]) return;
    try { if (typeof I18N === 'undefined') return; if (!I18N[lg]) I18N[lg] = {}; for (k in d) I18N[lg][k] = d[k]; FUSION[lg] = 1; } catch (e) {}
  };
  glob.BPO_I18N_PLUS = function (lg, d) { DICO[lg] = d; ETAT[lg] = 2; CACHE = {}; MOTIFS = {}; FUSION[lg] = 0; NCACHE = 0;
    if (!glob.document) return;
    try { document.dispatchEvent(new CustomEvent('bpo-i18n-plus', { detail: lg })); } catch (e) {}   /* app.html et la Moulinette retraduisent la page */
  };
  /* --- noms de matières portés par les maillages des fabricants ---------------------------------
     Le nom stocké est du CODE (nuanciers « pour », portes DOOR, finitions enregistrées) : on ne change
     que l'affichage. Anglais de l'import → français, que translateDOM traduit ensuite ; nom technique
     (mat_…_IMPORT, GDLM43_…, ::hwx::…) → « Matériau 3 ». Le nom d'origine reste en infobulle. */
  var MATIERE = {
    "shelves": "Étagères", "stages": "Étagères", "structure": "Structure", "table top": "Plateau", "legs": "Pieds", "feet": "Pieds", "foot": "Pied", "seat": "Assise",
    "seeat": "Assise", "seats": "Assises", "arms": "Accoudoirs", "cushion": "Coussin", "cushions": "Coussins", "net": "Filet", "net contour": "Contour du filet",
    "lines": "Lignes", "side": "Côté", "sides": "Côtés", "drawers": "Tiroirs", "top": "Dessus", "bottom": "Dessous", "glass": "Verre", "wheels": "Roulettes",
    "wheel holders": "Supports de roulettes", "wheels cover": "Capots de roulettes", "wheel covers": "Capots de roulettes", "lamp": "Lampe", "lamps": "Lampes",
    "lights": "Éclairages", "fabric": "Tissu", "bukle": "Tissu bouclé", "carpet": "Moquette", "waffle": "Nid d'abeilles", "cable": "Câble", "cables": "Câbles",
    "cable hole": "Passe-câbles", "cable holders": "Supports de câbles", "connection cable": "Câble de raccordement", "connectors": "Connecteurs", "plugs": "Prises",
    "plugs on table": "Prises de table", "red plug": "Prise rouge", "button": "Bouton de commande", "buttons": "Boutons de commande", "knob": "Bouton", "knobs": "Boutons", "handle": "Poignée",
    "door handle": "Poignée de porte", "door handles": "Poignées de porte", "door": "Porte", "front door": "Porte avant", "front doors": "Portes avant",
    "glass door": "Porte vitrée", "door elements": "Éléments de porte", "door decoration": "Décor de porte", "floor": "Sol", "floor structure": "Structure du sol",
    "table structure": "Structure de la table", "table feet": "Pieds de la table", "table legs": "Pieds de la table", "table foot": "Pied de la table",
    "table sides": "Côtés de la table", "table center": "Centre de la table", "table under": "Dessous de la table", "under table elements": "Éléments sous la table",
    "bottom table top": "Plateau bas", "top table top": "Plateau haut", "bottom table under": "Dessous du plateau bas", "top table under": "Dessous du plateau haut",
    "seat structure": "Structure de l'assise", "seat mold": "Coque de l'assise", "seat under": "Dessous de l'assise", "seat rear": "Arrière de l'assise",
    "seat back": "Dossier", "seat legs": "Pieds de l'assise", "seat elements": "Éléments de l'assise", "seat capiton": "Capitonnage de l'assise",
    "seat structure and under table elements": "Structure de l'assise et dessous de la table", "stool seat": "Assise du tabouret",
    "structure table and stools": "Structure de la table et des tabourets", "chair legs": "Pieds de la chaise", "chair axe": "Axe de la chaise",
    "chair seat": "Assise de la chaise", "chair structure": "Structure de la chaise", "chair elements": "Éléments de la chaise",
    "chair back structure": "Structure du dossier", "legs front": "Pieds avant", "feet and back": "Pieds et dossier", "feet and wheels": "Pieds et roulettes",
    "leg junction": "Jonction des pieds", "junction": "Jonction", "structure top": "Haut de la structure", "separator": "Séparateur",
    "separator foot": "Pied du séparateur", "separator feet": "Pieds du séparateur", "tv rear": "Arrière de l'écran", "front panes": "Panneaux avant",
    "wooden panes": "Panneaux en bois", "wooden sides": "Côtés en bois", "shelves structure": "Structure des tablettes", "counter sides": "Côtés du comptoir",
    "counter top": "Plateau du comptoir", "counter back": "Arrière du comptoir", "counter contours": "Contours du comptoir", "cabin": "Cabine acoustique",
    "cabin exterior": "Extérieur de la cabine", "cabin structure": "Structure de la cabine", "back glass": "Vitrage arrière", "back panels": "Panneaux arrière",
    "front side panels": "Panneaux latéraux avant", "front glass panels": "Panneaux vitrés avant", "interior post": "Poteau intérieur",
    "interior column": "Colonne intérieure", "interior frame": "Cadre intérieur", "back column structure": "Structure de la colonne arrière",
    "bottom interior structure": "Structure intérieure basse", "vent": "Ventilation", "vent grids": "Grilles de ventilation",
    "vent grids and plugs": "Grilles de ventilation et prises", "air grid": "Grille d'aération", "grids": "Grilles", "abat jour": "Abat-jour",
    "métal _ chrome": "Métal chromé", "transp _ verre clair": "Verre clair", "peinture _ ocre jaune": "Peinture ocre jaune", "peinture _ jade pâle": "Peinture jade pâle",
    "carrelage _ blanc mat 30x60": "Carrelage blanc mat 30 × 60", "deep black powder-coated": "Époxy noir profond", "black (textured)": "Noir structuré",
    "basic dark powder-coated": "Époxy basic dark", "coffee": "Café", "dark grey": "Gris foncé", "wood black ash": "Frêne noir", "72 natural spruce": "Épicéa naturel 72",
    "osb, natural": "OSB naturel", "stainless steel": "Inox"
  };
  var TECHNIQUE = /_IMPORT\d*$|^GDLM\d|::|^_?auto_|^_auto_|_à partir d_|^(?:mat|glass)_/;
  glob.BPO_NOM_MATIERE = function (nom, rang) {
    var s = String(nom || '').trim(), porte = /^DOOR /.test(s), n = porte ? s.slice(5) : s, m, r;
    if (!s) return 'Matériau ' + rang;
    if (TECHNIQUE.test(n)) { r = /^glass_/.test(n) ? 'Verre' : 'Matériau ' + rang; return porte ? 'Porte · ' + r : r; }
    if (MATIERE[s.toLowerCase()]) return MATIERE[s.toLowerCase()];
    m = /^(.*\S) (\d{1,3})$/.exec(s);
    return m && MATIERE[m[1].toLowerCase()] ? MATIERE[m[1].toLowerCase()] + (/_/.test(m[1]) ? '' : ' ' + m[2]) : s;
  };
  glob.BPO_TRAD = trad;
  glob.BPO_I18N_CHARGE = charge;
  glob.BPO_TRAD_OUTILS = { propre: propre, gabarit: gabarit, phrases: phrases, neutre: neutre, coeur: coeur };
  if (glob.document) {
    charge(active());
    document.addEventListener('bpo-lang', function () { charge(active()); });
  }
})(typeof window !== 'undefined' ? window : this);
