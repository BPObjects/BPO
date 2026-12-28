/* bpo-stock.js : la mémoire de l'atelier compte juste sur iPhone, iPad et Safari (28/12/2026).
   Chargé tout en haut d'app.html, avant tout accès à localStorage.
   CONSTAT (AL, « je ne peux pas enregistrer ») : WebKit mesure localStorage en OCTETS (5 Mo) et range un texte sur deux octets par
   caractère dès qu'UN SEUL sort du latin-1 (— ’ œ €, emoji...). 1,7 M de configs et de scènes y pesaient 3,5 Mo.
   REMÈDE : ces caractères sont écrits \uXXXX dans le JSON, et rétablis à la lecture. L'app et bpo-sync.js relisent exactement ce
   qu'ils ont écrit. Rangé, le texte RESTE du JSON valide : une page ou un onglet sans ce module le lit sans rien perdre.
   Hors du remède : BPO_PLOT_v1 (planches, « dernier écrit gagne », comparée au caractère près par un onglet pas rechargé). */
(function () {
  'use strict';
  if (window.BPO_STOCK) return;
  var ua = navigator.userAgent || '';
  if (!/AppleWebKit\//.test(ua) || /Chrome\/|Chromium\/|Edg\/|Android/.test(ua)) return;
  var P, get, set, LS, cache = {};
  try { LS = window.localStorage; P = Storage.prototype; get = P.getItem; set = P.setItem; if (!LS) return; } catch (e) { return; }
  var suivi = function (k) { return /^BPO_/.test(k) && k !== 'BPO_PLOT_v1'; };
  var hex = function (c) { return '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4); };
  function serre(v) { return v.replace(/[^\x00-\xff]/g, hex); }
  /* \uXXXX précédé d'un nombre PAIR de barres : une vraie séquence. Un demi-caractère isolé reste écrit \ud8xx, comme le fait JSON.stringify. */
  function rend(s) {
    if (s.indexOf('\\u') < 0) return s;
    return s.replace(/\\(?:u([0-9a-fA-F]{4})(?:\\u([0-9a-fA-F]{4}))?|[^u])/g, function (m, a, b) {
      if (!a) return m;
      var x = parseInt(a, 16), y = b ? parseInt(b, 16) : -1;
      if (x >= 0xd800 && x < 0xdc00 && y >= 0xdc00 && y < 0xe000) return String.fromCharCode(x, y);
      var un = function (n, t) { return n < 0x100 || (n >= 0xd800 && n < 0xe000) ? '\\u' + t : String.fromCharCode(n); };
      if (!b) return un(x, a);
      return un(x, a) + (y >= 0xd800 && y < 0xdc00 ? '\\u' + b : un(y, b));
    });
  }
  /* ce qui sera rangé pour v : la forme serrée si elle est plus légère ET se relit à l'identique, sinon v */
  function range(v) {
    if (v.length < 200 || !/^[\[{]/.test(v) || !/[^\x00-\xff]/.test(v)) return v;
    var s = serre(v);
    return s.length < 2 * v.length && rend(s) === v ? s : v;
  }
  P.setItem = function (k, v) {
    if (this !== LS || arguments.length < 2) return set.apply(this, arguments);
    k = String(k); v = String(v); return set.call(this, k, suivi(k) ? range(v) : v);
  };
  P.getItem = function (k) {
    var s = get.apply(this, arguments);
    if (this !== LS || s === null || !suivi(String(k)) || !/^[\[{]/.test(s) || s.indexOf('\\u') < 0) return s;
    var c = cache[k]; if (c && c.s === s) return c.v;
    var v = rend(s); if (range(v) !== s) v = s;   /* pas écrit par nous : rendu tel quel */
    cache[k] = { s: s, v: v }; return v;
  };
  /* ce qui était déjà là est resserré une fois, sur place */
  var n = 0, i, K = [];
  try { for (i = 0; i < LS.length; i++) K.push(LS.key(i)); } catch (e) {}
  K.forEach(function (k) { try { if (!suivi(k)) return; var v = get.call(LS, k), s = v === null ? v : range(v); if (s !== v) { set.call(LS, k, s); n += 2 * v.length - s.length; } } catch (e) {} });
  window.BPO_STOCK = { gagne: n, _serre: serre, _rend: rend };
})();
