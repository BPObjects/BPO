/* bpo-animaux.js — ANIMAUX 3D (30/12/2026, AL : « des animaux pour completer » les personnages).
   Une categorie « Animaux » : chiens, chats, ferme, sauvages, oiseaux. Objets immobiles, a leur vraie taille.
   Modeles CC0 convertis hors ligne, voir data/animaux/LICENCES.md. Un paquet par animal (data/animaux/<id>.js,
   meme format que data/vehicules) et une tuile (data/animaux/tex/<id>.webp), charges a la premiere demande.
   app.html n'a que les accroches : categorie, mode, PANI, construction, fiche, icone. */
(function () {
'use strict';
var G = window, PACKS = {}, CACHE = {}, TX = {}, TXGEN = 0, DERNIER = null;
var VER = '20261230a', DIR = 'data/animaux/', FAM = [['chien', 'Chiens'], ['chat', 'Chats'], ['ferme', 'Animaux de ferme'], ['sauvage', 'Sauvages'], ['oiseau', 'Oiseaux']];
/* h : hauteur du modele en cm, a la taille 100 % */
var L = [
  { id: "an-chien-01", f: "chien", l: "Golden retriever", h: 75 },
  { id: "an-chien-02", f: "chien", l: "Labrador noir, assis", h: 74 },
  { id: "an-chien-03", f: "chien", l: "Berger allemand", h: 86 },
  { id: "an-chien-04", f: "chien", l: "Border collie", h: 70 },
  { id: "an-chien-05", f: "chien", l: "Beagle", h: 60 },
  { id: "an-chien-06", f: "chien", l: "Jack Russell", h: 48 },
  { id: "an-chien-07", f: "chien", l: "Bouledogue français, assis", h: 42 },
  { id: "an-chat-01", f: "chat", l: "Chat roux, assis", h: 45 },
  { id: "an-chat-02", f: "chat", l: "Chat noir, assis", h: 47 },
  { id: "an-chat-03", f: "chat", l: "Siamois, assis", h: 45 },
  { id: "an-chat-04", f: "chat", l: "Chat noir et blanc", h: 38 },
  { id: "an-ferme-01", f: "ferme", l: "Cheval bai", h: 215 },
  { id: "an-ferme-02", f: "ferme", l: "Cheval blanc", h: 215 },
  { id: "an-ferme-03", f: "ferme", l: "Poney", h: 125 },
  { id: "an-ferme-04", f: "ferme", l: "Âne", h: 155 },
  { id: "an-ferme-05", f: "ferme", l: "Vache noire et blanche", h: 165 },
  { id: "an-ferme-06", f: "ferme", l: "Vache brune", h: 148 },
  { id: "an-ferme-07", f: "ferme", l: "Taureau charolais", h: 155 },
  { id: "an-ferme-08", f: "ferme", l: "Mouton", h: 95 },
  { id: "an-ferme-09", f: "ferme", l: "Mouton à tête noire", h: 92 },
  { id: "an-ferme-10", f: "ferme", l: "Chèvre", h: 108 },
  { id: "an-ferme-11", f: "ferme", l: "Cochon", h: 85 },
  { id: "an-ferme-12", f: "ferme", l: "Poule", h: 42 },
  { id: "an-ferme-13", f: "ferme", l: "Coq", h: 58 },
  { id: "an-ferme-14", f: "ferme", l: "Oie", h: 80 },
  { id: "an-sauvage-01", f: "sauvage", l: "Cerf sika", h: 158 },
  { id: "an-sauvage-02", f: "sauvage", l: "Biche", h: 155 },
  { id: "an-sauvage-11", f: "sauvage", l: "Daim", h: 155 },
  { id: "an-sauvage-03", f: "sauvage", l: "Chevreuil", h: 112 },
  { id: "an-sauvage-04", f: "sauvage", l: "Renard", h: 55 },
  { id: "an-sauvage-05", f: "sauvage", l: "Loup", h: 95 },
  { id: "an-sauvage-06", f: "sauvage", l: "Sanglier", h: 88 },
  { id: "an-sauvage-07", f: "sauvage", l: "Chamois", h: 112 },
  { id: "an-sauvage-08", f: "sauvage", l: "Lièvre", h: 55 },
  { id: "an-sauvage-09", f: "sauvage", l: "Écureuil", h: 24 },
  { id: "an-sauvage-10", f: "sauvage", l: "Hérisson", h: 18 },
  { id: "an-oiseau-01", f: "oiseau", l: "Pigeon", h: 27 },
  { id: "an-oiseau-02", f: "oiseau", l: "Goéland", h: 46 },
  { id: "an-oiseau-03", f: "oiseau", l: "Corneille", h: 36 },
  { id: "an-oiseau-04", f: "oiseau", l: "Pie", h: 27 },
  { id: "an-oiseau-05", f: "oiseau", l: "Rouge-gorge", h: 13 },
  { id: "an-oiseau-06", f: "oiseau", l: "Moineau", h: 13 },
  { id: "an-oiseau-07", f: "oiseau", l: "Canard colvert", h: 40 },
  { id: "an-oiseau-08", f: "oiseau", l: "Cygne, sur l'eau", h: 101 },
  { id: "an-oiseau-09", f: "oiseau", l: "Héron cendré", h: 95 },
  { id: "an-oiseau-10", f: "oiseau", l: "Cigogne", h: 102 }
];

function modele(id) { for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
function parFamille(f) { return L.filter(function (m) { return m.f === f; }); }
function rafraichit() {
  if (typeof staffRefresh === 'function') { staffRefresh(); return; }
  try { build(); } catch (e) {} DIRTY = true; try { frame(); } catch (e) {}
}
G.BPO_ANPACK = function (id, o) { PACKS[id] = o; };

/* ---- tuile : meme depot que les vehicules et les humains (TEX_IMAGES, sans retournement) ---- */
function nomTuile(id) { return 'an_' + id; }
function tuile(id) {
  var nom = nomTuile(id), e = TX[id]; if (e) return e.pret ? nom : null;
  e = TX[id] = { pret: false, ech: 0 };
  var im = new Image(); im.crossOrigin = 'anonymous';
  im.onload = function () {
    try {
      var c = document.createElement('canvas'), x; c.width = im.width; c.height = im.height; x = c.getContext('2d'); x.drawImage(im, 0, 0);
      TEX_IMAGES[nom] = { data: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height }; e.pret = true;
    } catch (_e) { return; }
    ['txt', 'txt2'].forEach(function (k) { try { var T = G.WGL && WGL[k]; if (T && T[nom]) { if (WGL.gl && T[nom].tex) WGL.gl.deleteTexture(T[nom].tex); delete T[nom]; } } catch (_e) {} });
    TXGEN++; rafraichit();
  };
  im.onerror = function () { if (++e.ech < 3) setTimeout(function () { im.src = DIR + 'tex/' + id + '.webp?v=' + VER + '&r=' + e.ech; }, 900 * e.ech); };
  im.src = DIR + 'tex/' + id + '.webp?v=' + VER; return null;
}

/* ---- paquet ---- */
function charge(id, cb) {
  var e = CACHE[id];
  function fin(ok) { e.loading = false; e.ready = !!ok; e.echec = !ok; var L0 = e.cbs; e.cbs = []; L0.forEach(function (f) { try { f(); } catch (_e) {} }); if (!ok) setTimeout(function () { delete CACHE[id]; }, 8000); }
  function decode() {
    var D = PACKS[id]; if (!D || typeof DecompressionStream === 'undefined') { fin(false); return; }
    WGL.gunzip(WGL.b64ToBytes(D.geo)).then(function (raw) {
      var m = D.meta, o = 0, q = new Uint16Array(raw.slice(o, o += m.plen).buffer), n = new Int8Array(raw.slice(o, o += m.nlen).buffer),
          u = new Uint16Array(raw.slice(o, o += m.ulen).buffer), I = new Uint32Array(raw.slice(o, o += m.ilen).buffer), b = m.bb, uv = m.uvbb || [0, 0, 1, 1], F = [], t;
      function V(k) { return [b[0] + q[3 * k] / 65535 * (b[3] - b[0]), b[1] + q[3 * k + 1] / 65535 * (b[4] - b[1]), b[2] + q[3 * k + 2] / 65535 * (b[5] - b[2])]; }
      function N(k) { return [n[3 * k] / 127, n[3 * k + 1] / 127, n[3 * k + 2] / 127]; }
      function U(k) { return [uv[0] + u[2 * k] / 65535 * (uv[2] - uv[0]), uv[1] + u[2 * k + 1] / 65535 * (uv[3] - uv[1])]; }
      for (t = 0; t < I.length; t += 3) { var a = I[t], c = I[t + 1], d = I[t + 2]; F.push({ v: [V(a), V(c), V(d)], vn: [N(a), N(c), N(d)], uv: [U(a), U(c), U(d)] }); }
      e.faces = F; e.dims = m.dim; e.col = D.col || [150, 135, 120]; fin(true);
    }).catch(function () { fin(false); });
  }
  if (e && e.ready) { if (cb) cb(); return; } if (e && e.loading) { if (cb) e.cbs.push(cb); return; } if (e) return;
  e = CACHE[id] = { ready: false, loading: true, faces: [], cbs: cb ? [cb] : [] };
  if (PACKS[id]) decode(); else bpoCharge(DIR + id + '.js?v=' + VER, (modele(id) || {}).l || 'Animal', function (ok) { if (ok) decode(); else fin(false); });
}

/* ---- construction : le modele, a l'echelle, pose au sol ; en attendant, le dernier animal montre ou une ombre au sol ---- */
function attente(m) {
  var h = (m && m.h || 60) / 100 * ech(), r = Math.max(.08, h * .35), k, n = 16;
  for (k = 0; k < n; k++) { var a = k / n * 6.28318, c = (k + 1) / n * 6.28318; face([[0, .01, 0], [r * Math.cos(c), .01, r * Math.sin(c)], [r * Math.cos(a), .01, r * Math.sin(a)]], [0, 1, 0], [170, 165, 158], .45); }
  return { w: 2 * r, h: h, d: 2 * r, cy: h / 2 };
}
function ech() { return Math.max(30, Math.min(200, +PANI.taille || 100)) / 100; }
G.buildAnimal = function () {
  var m = modele(PANI.modele) || parFamille(PANI.type)[0] || L[0], e, i, s, fl, f0 = FC.length, tx;
  if (!m) return DIMS = attente(null);
  e = CACHE[m.id]; if (!e || !e.ready) { charge(m.id, rafraichit); if (MODE === 'scene' || !DERNIER) return DIMS = attente(m); e = DERNIER; } else { e.id = m.id; DERNIER = e; }
  s = ech(); fl = PANI.flip ? -1 : 1; tx = tuile(e.id);
  function P(v) { return [v[0] * s * fl, v[1] * s, v[2] * s]; } function Q(v) { return [v[0] * fl, v[1], v[2]]; }
  for (i = 0; i < e.faces.length; i++) {
    var F = e.faces[i], o = fl < 0 ? [2, 1, 0] : [0, 1, 2], w = [P(F.v[o[0]]), P(F.v[o[1]]), P(F.v[o[2]])], n = [Q(F.vn[o[0]]), Q(F.vn[o[1]]), Q(F.vn[o[2]])];
    if (tx) FC.push({ verts: w, n: n[0], col: [255, 255, 255], al: 1, vn: n, tex: tx, uv: [F.uv[o[0]], F.uv[o[1]], F.uv[o[2]]], txm: 1, rgh: .93, met: 0, opq: 1 });
    else face(w, n[0], e.col, 1, n);
  }
  for (i = f0; i < FC.length; i++) FC[i].hd = 1;
  return DIMS = { w: e.dims[0] * s, h: e.dims[1] * s, d: e.dims[2] * s, cy: e.dims[1] * s / 2 };
};

/* ---- fiche ---- */
G.buildAnimalUI = function () {
  var m = modele(PANI.modele);
  if (!m || m.f !== PANI.type) { m = PANI._f !== PANI.type || !m ? parFamille(PANI.type)[0] || L[0] : m; if (m && m.id !== PANI.modele) { PANI.modele = m.id; try { build(); if (typeof updateDims === 'function') updateDims(); } catch (e) {} } }
  PANI._f = PANI.type;
  buildObjUI(PANI, [{ title: 'Animal', fields: [
    { type: 'choice', label: 'Famille', key: 'type', options: FAM.map(function (f) { return { id: f[0], l: f[1] }; }) },
    { type: 'choice', label: 'Modèle', key: 'modele', options: parFamille(PANI.type).map(function (x) { return { id: x.id, l: x.l }; }) },
    { type: 'slider', label: 'Taille', key: 'taille', min: 50, max: 150, step: 1, unit: '%' },
    { type: 'choice', label: 'Miroir', key: 'flip', options: [{ id: 0, l: 'Non' }, { id: 1, l: 'Oui' }] }] }], G.buildAnimalUI);
};

/* ---- la scene se redessine quand le modele puis sa tuile arrivent ---- */
function sig(it) { if (!it || it.mode !== 'animal') return ''; var id = it.params && it.params.modele; return '|an' + (CACHE[id] && CACHE[id].ready ? 1 : 0) + (TX[id] && TX[id].pret ? 1 : 0); }

/* ---- langues : ordre en es it de pt hu zh ja hi ru uk ar pl da sv no fi ro ---- */
var T = {
  "Animaux": "Animals|Animales|Animali|Tiere|Animais|Állatok|动物|動物|जानवर|Животные|Тварини|حيوانات|Zwierzęta|Dyr|Djur|Dyr|Eläimet|Animale",
  "Animal": "Animal|Animal|Animale|Tier|Animal|Állat|动物|動物|जानवर|Животное|Тварина|حيوان|Zwierzę|Dyr|Djur|Dyr|Eläin|Animal",
  "Famille": "Family|Familia|Famiglia|Familie|Família|Család|类别|種類|परिवार|Группа|Група|الفئة|Rodzina|Familie|Familj|Familie|Ryhmä|Familie",
  "Chiens": "Dogs|Perros|Cani|Hunde|Cães|Kutyák|狗|犬|कुत्ते|Собаки|Собаки|كلاب|Psy|Hunde|Hundar|Hunder|Koirat|Câini",
  "Chats": "Cats|Gatos|Gatti|Katzen|Gatos|Macskák|猫|猫|बिल्लियाँ|Кошки|Коти|قطط|Koty|Katte|Katter|Katter|Kissat|Pisici",
  "Sauvages": "Wild|Salvajes|Selvatici|Wildtiere|Selvagens|Vadállatok|野生动物|野生動物|जंगली|Дикие|Дикі|برية|Dzikie|Vilde|Vilda|Ville|Villieläimet|Sălbatice",
  "Oiseaux": "Birds|Aves|Uccelli|Vögel|Aves|Madarak|鸟类|鳥|पक्षी|Птицы|Птахи|طيور|Ptaki|Fugle|Fåglar|Fugler|Linnut|Păsări",
  "Animaux de ferme": "Farm animals|Animales de granja|Animali da fattoria|Bauernhoftiere|Animais de quinta|Haszonállatok|农场动物|家畜|पालतू पशु|Сельские животные|Свійські тварини|حيوانات المزرعة|Zwierzęta gospodarskie|Husdyr|Lantdjur|Husdyr|Kotieläimet|Animale de fermă",
  "Golden retriever": "Golden retriever|Golden retriever|Golden retriever|Golden Retriever|Golden retriever|Golden retriever|金毛寻回犬|ゴールデン・レトリバー|गोल्डन रिट्रीवर|Золотистый ретривер|Золотистий ретривер|غولدن ريتريفر|Golden retriever|Golden retriever|Golden retriever|Golden retriever|Kultainennoutaja|Golden retriever",
  "Labrador noir, assis": "Black Labrador, sitting|Labrador negro, sentado|Labrador nero, seduto|Schwarzer Labrador, sitzend|Labrador preto, sentado|Fekete labrador, ülő|黑色拉布拉多，坐姿|黒ラブラドール、お座り|काला लैब्राडोर, बैठा हुआ|Чёрный лабрадор, сидит|Чорний лабрадор, сидить|لابرادور أسود جالس|Czarny labrador, siedzący|Sort labrador, siddende|Svart labrador, sittande|Svart labrador, sittende|Musta labradorinnoutaja, istuva|Labrador negru, așezat",
  "Berger allemand": "German shepherd|Pastor alemán|Pastore tedesco|Deutscher Schäferhund|Pastor alemão|Németjuhász|德国牧羊犬|ジャーマン・シェパード|जर्मन शेफर्ड|Немецкая овчарка|Німецька вівчарка|الراعي الألماني|Owczarek niemiecki|Schæferhund|Schäfer|Schæferhund|Saksanpaimenkoira|Ciobănesc german",
  "Border collie": "Border collie|Border collie|Border collie|Border Collie|Border collie|Border collie|边境牧羊犬|ボーダー・コリー|बॉर्डर कॉली|Бордер-колли|Бордер-колі|بوردر كولي|Border collie|Border collie|Border collie|Border collie|Bordercollie|Border collie",
  "Beagle": "Beagle|Beagle|Beagle|Beagle|Beagle|Beagle|比格犬|ビーグル|बीगल|Бигль|Бігль|بيغل|Beagle|Beagle|Beagle|Beagle|Beagle|Beagle",
  "Jack Russell": "Jack Russell|Jack Russell|Jack Russell|Jack Russell|Jack Russell|Jack Russell|杰克罗素梗|ジャック・ラッセル|जैक रसेल|Джек-рассел|Джек-рассел|جاك راسل|Jack Russell|Jack Russell|Jack Russell|Jack Russell|Jackrussellinterrieri|Jack Russell",
  "Bouledogue français, assis": "French bulldog, sitting|Bulldog francés, sentado|Bulldog francese, seduto|Französische Bulldogge, sitzend|Buldogue francês, sentado|Francia bulldog, ülő|法国斗牛犬，坐姿|フレンチ・ブルドッグ、お座り|फ्रेंच बुलडॉग, बैठा हुआ|Французский бульдог, сидит|Французький бульдог, сидить|بولدوغ فرنسي جالس|Buldog francuski, siedzący|Fransk bulldog, siddende|Fransk bulldogg, sittande|Fransk bulldog, sittende|Ranskanbulldoggi, istuva|Buldog francez, așezat",
  "Chat roux, assis": "Ginger cat, sitting|Gato pelirrojo, sentado|Gatto rosso, seduto|Rote Katze, sitzend|Gato ruivo, sentado|Vörös macska, ülő|橘猫，坐姿|茶トラ猫、お座り|नारंगी बिल्ली, बैठी हुई|Рыжий кот, сидит|Рудий кіт, сидить|قط برتقالي جالس|Rudy kot, siedzący|Rød kat, siddende|Röd katt, sittande|Rød katt, sittende|Punainen kissa, istuva|Pisică roșcată, așezată",
  "Chat noir, assis": "Black cat, sitting|Gato negro, sentado|Gatto nero, seduto|Schwarze Katze, sitzend|Gato preto, sentado|Fekete macska, ülő|黑猫，坐姿|黒猫、お座り|काली बिल्ली, बैठी हुई|Чёрный кот, сидит|Чорний кіт, сидить|قط أسود جالس|Czarny kot, siedzący|Sort kat, siddende|Svart katt, sittande|Svart katt, sittende|Musta kissa, istuva|Pisică neagră, așezată",
  "Siamois, assis": "Siamese cat, sitting|Gato siamés, sentado|Gatto siamese, seduto|Siamkatze, sitzend|Gato siamês, sentado|Sziámi macska, ülő|暹罗猫，坐姿|シャム猫、お座り|सियामी बिल्ली, बैठी हुई|Сиамский кот, сидит|Сіамський кіт, сидить|قط سيامي جالس|Kot syjamski, siedzący|Siameser, siddende|Siames, sittande|Siameser, sittende|Siamilainen, istuva|Pisică siameză, așezată",
  "Chat noir et blanc": "Black and white cat|Gato blanco y negro|Gatto bianco e nero|Schwarz-weiße Katze|Gato preto e branco|Fekete-fehér macska|黑白猫|白黒猫|काली-सफ़ेद बिल्ली|Чёрно-белый кот|Чорно-білий кіт|قط أبيض وأسود|Kot czarno-biały|Sort og hvid kat|Svartvit katt|Svart og hvit katt|Mustavalkoinen kissa|Pisică alb-negru",
  "Cheval bai": "Bay horse|Caballo castaño|Cavallo baio|Braunes Pferd|Cavalo castanho|Pej ló|枣红马|鹿毛の馬|भूरा घोड़ा|Гнедая лошадь|Гнідий кінь|حصان كميت|Koń gniady|Brun hest|Brun häst|Brun hest|Ruskea hevonen|Cal murg",
  "Cheval blanc": "White horse|Caballo blanco|Cavallo bianco|Weißes Pferd|Cavalo branco|Fehér ló|白马|白馬|सफ़ेद घोड़ा|Белая лошадь|Білий кінь|حصان أبيض|Koń biały|Hvid hest|Vit häst|Hvit hest|Valkoinen hevonen|Cal alb",
  "Poney": "Pony|Poni|Pony|Pony|Pónei|Póni|矮种马|ポニー|टट्टू|Пони|Поні|مهر قزم|Kucyk|Pony|Ponny|Ponni|Poni|Ponei",
  "Âne": "Donkey|Burro|Asino|Esel|Burro|Szamár|驴|ロバ|गधा|Осёл|Віслюк|حمار|Osioł|Æsel|Åsna|Esel|Aasi|Măgar",
  "Vache noire et blanche": "Black and white cow|Vaca blanca y negra|Mucca bianca e nera|Schwarzbunte Kuh|Vaca preta e branca|Fekete-fehér tehén|黑白奶牛|白黒の乳牛|काली-सफ़ेद गाय|Чёрно-белая корова|Чорно-біла корова|بقرة بيضاء وسوداء|Krowa czarno-biała|Sortbroget ko|Svartvit ko|Svart og hvit ku|Mustavalkoinen lehmä|Vacă alb-negru",
  "Vache brune": "Brown cow|Vaca marrón|Mucca marrone|Braune Kuh|Vaca castanha|Barna tehén|棕色奶牛|茶色の牛|भूरी गाय|Коричневая корова|Коричнева корова|بقرة بنية|Krowa brązowa|Brun ko|Brun ko|Brun ku|Ruskea lehmä|Vacă maro",
  "Taureau charolais": "Charolais bull|Toro charolés|Toro charolais|Charolais-Bulle|Touro charolês|Charolais bika|夏洛莱公牛|シャロレー種の雄牛|शारोले साँड़|Шаролезский бык|Шаролезький бик|ثور شاروليه|Byk charolais|Charolais-tyr|Charolaistjur|Charolais-okse|Charolais-sonni|Taur charolais",
  "Mouton": "Sheep|Oveja|Pecora|Schaf|Ovelha|Juh|绵羊|羊|भेड़|Овца|Вівця|خروف|Owca|Får|Får|Sau|Lammas|Oaie",
  "Mouton à tête noire": "Black-faced sheep|Oveja de cara negra|Pecora dalla testa nera|Schwarzkopfschaf|Ovelha de cabeça preta|Feketefejű juh|黑脸绵羊|黒顔の羊|काले मुँह वाली भेड़|Черноголовая овца|Чорноголова вівця|خروف أسود الرأس|Owca czarnogłowa|Får med sort hoved|Får med svart huvud|Sau med svart hode|Mustapäinen lammas|Oaie cu cap negru",
  "Chèvre": "Goat|Cabra|Capra|Ziege|Cabra|Kecske|山羊|ヤギ|बकरी|Коза|Коза|ماعز|Koza|Ged|Get|Geit|Vuohi|Capră",
  "Cochon": "Pig|Cerdo|Maiale|Schwein|Porco|Malac|猪|豚|सूअर|Свинья|Свиня|خنزير|Świnia|Gris|Gris|Gris|Sika|Porc",
  "Poule": "Hen|Gallina|Gallina|Henne|Galinha|Tyúk|母鸡|めんどり|मुर्गी|Курица|Курка|دجاجة|Kura|Høne|Höna|Høne|Kana|Găină",
  "Coq": "Rooster|Gallo|Gallo|Hahn|Galo|Kakas|公鸡|おんどり|मुर्गा|Петух|Півень|ديك|Kogut|Hane|Tupp|Hane|Kukko|Cocoș",
  "Oie": "Goose|Oca|Oca|Gans|Ganso|Liba|鹅|ガチョウ|हंस|Гусь|Гуска|إوزة|Gęś|Gås|Gås|Gås|Hanhi|Gâscă",
  "Cerf sika": "Sika deer|Ciervo sika|Cervo sika|Sikahirsch|Veado-sika|Szikaszarvas|梅花鹿|ニホンジカ|सिका हिरण|Пятнистый олень|Плямистий олень|أيل سيكا|Jeleń sika|Sikahjort|Sikahjort|Sikahjort|Japaninpeura|Cerb sika",
  "Biche": "Hind|Cierva|Cerva|Hirschkuh|Corça|Szarvastehén|母鹿|雌鹿|हिरणी|Олениха|Олениця|أنثى الأيل|Łania|Hind|Hind|Hind|Naaraspeura|Ciută",
  "Daim": "Fallow deer|Gamo|Daino|Damhirsch|Gamo|Dámszarvas|黇鹿|ダマジカ|फ़ैलो हिरण|Лань|Лань|أيل أسمر|Daniel|Dådyr|Dovhjort|Dåhjort|Kuusipeura|Cerb lopătar",
  "Chevreuil": "Roe deer|Corzo|Capriolo|Reh|Corço|Őz|狍子|ノロジカ|रो हिरण|Косуля|Козуля|يحمور|Sarna|Rådyr|Rådjur|Rådyr|Metsäkauris|Căprior",
  "Renard": "Fox|Zorro|Volpe|Fuchs|Raposa|Róka|狐狸|キツネ|लोमड़ी|Лиса|Лисиця|ثعلب|Lis|Ræv|Räv|Rev|Kettu|Vulpe",
  "Loup": "Wolf|Lobo|Lupo|Wolf|Lobo|Farkas|狼|オオカミ|भेड़िया|Волк|Вовк|ذئب|Wilk|Ulv|Varg|Ulv|Susi|Lup",
  "Sanglier": "Wild boar|Jabalí|Cinghiale|Wildschwein|Javali|Vaddisznó|野猪|イノシシ|जंगली सूअर|Кабан|Кабан|خنزير بري|Dzik|Vildsvin|Vildsvin|Villsvin|Villisika|Mistreț",
  "Chamois": "Chamois|Rebeco|Camoscio|Gämse|Camurça|Zerge|岩羚羊|シャモア|शैमॉय|Серна|Сарна|شمواه|Kozica|Gemse|Gems|Gemse|Gemssi|Capră neagră",
  "Lièvre": "Hare|Liebre|Lepre|Hase|Lebre|Mezei nyúl|野兔|野ウサギ|खरहा|Заяц|Заєць|أرنب بري|Zając|Hare|Hare|Hare|Jänis|Iepure",
  "Écureuil": "Squirrel|Ardilla|Scoiattolo|Eichhörnchen|Esquilo|Mókus|松鼠|リス|गिलहरी|Белка|Білка|سنجاب|Wiewiórka|Egern|Ekorre|Ekorn|Orava|Veveriță",
  "Hérisson": "Hedgehog|Erizo|Riccio|Igel|Ouriço|Sündisznó|刺猬|ハリネズミ|काँटाचूहा|Ёж|Їжак|قنفذ|Jeż|Pindsvin|Igelkott|Pinnsvin|Siili|Arici",
  "Pigeon": "Pigeon|Paloma|Piccione|Taube|Pombo|Galamb|鸽子|ハト|कबूतर|Голубь|Голуб|حمامة|Gołąb|Due|Duva|Due|Pulu|Porumbel",
  "Goéland": "Seagull|Gaviota|Gabbiano|Möwe|Gaivota|Sirály|海鸥|カモメ|समुद्री चिड़िया|Чайка|Чайка|نورس|Mewa|Måge|Mås|Måke|Lokki|Pescăruș",
  "Corneille": "Crow|Corneja|Cornacchia|Krähe|Gralha|Varjú|乌鸦|カラス|कौआ|Ворона|Ворона|غراب|Wrona|Krage|Kråka|Kråke|Varis|Cioară",
  "Pie": "Magpie|Urraca|Gazza|Elster|Pega|Szarka|喜鹊|カササギ|मैगपाई|Сорока|Сорока|عقعق|Sroka|Skade|Skata|Skjære|Harakka|Coțofană",
  "Rouge-gorge": "Robin|Petirrojo|Pettirosso|Rotkehlchen|Pisco-de-peito-ruivo|Vörösbegy|知更鸟|ヨーロッパコマドリ|रॉबिन|Зарянка|Вільшанка|أبو الحناء|Rudzik|Rødhals|Rödhake|Rødstrupe|Punarinta|Măcăleandru",
  "Moineau": "Sparrow|Gorrión|Passero|Spatz|Pardal|Veréb|麻雀|スズメ|गौरैया|Воробей|Горобець|عصفور دوري|Wróbel|Gråspurv|Gråsparv|Gråspurv|Varpunen|Vrabie",
  "Canard colvert": "Mallard|Ánade real|Germano reale|Stockente|Pato-real|Tőkés réce|绿头鸭|マガモ|जंगली बत्तख|Кряква|Крижень|بط بري|Krzyżówka|Gråand|Gräsand|Stokkand|Sinisorsa|Rață mare",
  "Cygne, sur l'eau": "Swan, on water|Cisne, en el agua|Cigno, sull'acqua|Schwan, auf dem Wasser|Cisne, na água|Hattyú, vízen|天鹅，水面|白鳥、水面|हंस, पानी पर|Лебедь, на воде|Лебідь, на воді|بجعة على الماء|Łabędź, na wodzie|Svane, på vandet|Svan, på vattnet|Svane, på vannet|Joutsen, vedessä|Lebădă, pe apă",
  "Héron cendré": "Grey heron|Garza real|Airone cenerino|Graureiher|Garça-real|Szürke gém|苍鹭|アオサギ|धूसर बगुला|Серая цапля|Сіра чапля|بلشون رمادي|Czapla siwa|Fiskehejre|Gråhäger|Gråhegre|Harmaahaikara|Stârc cenușiu",
  "Cigogne": "Stork|Cigüeña|Cicogna|Storch|Cegonha|Gólya|鹳|コウノトリ|सारस|Аист|Лелека|لقلق|Bocian|Stork|Stork|Stork|Haikara|Barză"
};
var LG = ['en', 'es', 'it', 'de', 'pt', 'hu', 'zh', 'ja', 'hi', 'ru', 'uk', 'ar', 'pl', 'da', 'sv', 'no', 'fi', 'ro'], E = G.BPO_I18N_EXT = G.BPO_I18N_EXT || {};
Object.keys(T).forEach(function (fr) { var d = E[fr] || (E[fr] = {}); T[fr].split('|').forEach(function (v, i) { if (d[LG[i]] === undefined) d[LG[i]] = v; }); }); /* lu par app.html, qui ne remplace jamais une traduction existante */
G.BPO_animaux = { liste: L, charge: charge, etat: function (id) { return { pret: !!(CACHE[id] && CACHE[id].ready), tuile: !!(TX[id] && TX[id].pret) }; }, sig: sig };
/* ce module est lu AVANT le script principal : le branchement attend que la page soit prete */
function branche() {
  if (branche.fait) return; if (typeof PANI === 'undefined' || typeof ASSET_SIGS === 'undefined') { console.warn('[animaux] accroches absentes'); return; } branche.fait = 1; ASSET_SIGS.push(sig);
  try { if (SCENE && SCENE.instances && JSON.stringify(SCENE.instances).indexOf('"animal"') >= 0) rafraichit(); } catch (e) {}
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', branche); else branche();
})();
