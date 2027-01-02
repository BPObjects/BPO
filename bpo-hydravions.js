/* Hydravions du catalogue des vehicules (type avion) : credits des modeles sous licence CC BY 4.0 et traductions de leurs noms.
   Leur tenue sur l'eau est dans bpo-ambiance.js (HYDR), leur vol dans bpo-roule.js. */
(function (G) {
'use strict';
function C(titre, auteur, uid) { var l = 'https://sketchfab.com/3d-models/' + uid, a = '© ' + auteur + ', CC BY 4.0'; return { court: titre + ' ' + a, mini: a, quoi: 'Véhicule 3D', imprime: '« ' + titre + ' » ' + a + ' (creativecommons.org/licenses/by/4.0), modified',
  texte: '"' + titre + '" by ' + auteur + ', CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ - ' + l + ' - modified by BPO (scale, lighter mesh and textures, materials sorted)', lien: l }; }
var CREDITS = { 'vhavi-12': C('Canadair CL-215', 'AlessioPassera', '85a01bcfe0834228bd5261ad5754ecca'), 'vhavi-13': C('SeaPlane Cessna 172', 'KOG_THORNS', '3924196d2ccf42c0ac8458d8f16a7910'), 'vhavi-14': C('de Havilland Canada Dhc 3 "Otter" amphibius', 'helijah', '6e6c26831efe4ccb87042d4777a2c347') };
function id(mode, p) { return mode === 'vehicule' && p && CREDITS[p.modele] && p.type === 'avion' ? p.modele : null; }
function modeles() { var o = [], m = function (k) { if (k && o.indexOf(k) < 0) o.push(k); }; if (MODE !== 'scene') { m(id(MODE, PVH)); return o; } (function va(L) { (L || []).forEach(function (i) { if (!i) return; if (i.group) va(i.children); else m(id(i.mode, i.params)); }); })(SCENE.instances); return o; }
function credite(o, L) { if (o && o.ids && L.length) { L.forEach(function (k) { bpoSrcAjoute(o.ids, k); }); bpoSrcTrie(o.ids); } return o; }
function branche() { if (branche.fait || typeof BPO_SOURCES === 'undefined' || typeof vhMesh !== 'function') return; branche.fait = 1; for (var k in CREDITS) BPO_SOURCES[k] = CREDITS[k];
  var m0 = G.vhMesh, g0 = G.bpoCreditsSig, v0 = G.bpoSourcesVue, e0 = G.bpoSourcesExport;
  /* chaque face porte le nom de son modele : un export qui la contient cite l'auteur */
  G.vhMesh = function () { var n = FC.length, r = m0.apply(this, arguments), c = id('vehicule', PVH); if (c) for (; n < FC.length; n++) FC[n].cred = c; return r; };
  G.bpoCreditsSig = function () { return g0.apply(this, arguments) + '|' + modeles().join(); }; G.bpoSourcesVue = function () { return credite(v0.apply(this, arguments), modeles()); };
  G.bpoSourcesExport = function (F) { var L = []; for (var i = 0; F && i < F.length; i++) { var c = F[i] && F[i].cred; if (c && CREDITS[c] && L.indexOf(c) < 0) L.push(c); } return credite(e0.apply(this, arguments), L); }; }
var H = 'Seaplane|Hidroavión|Idrovolante|Wasserflugzeug|Hidroavião|Hidroplán|水上飞机|水上飛行機|समुद्री विमान|Гидросамолёт|Гідролітак|طائرة مائية|Wodnosamolot|Vandfly|Sjöflygplan|Sjøfly|Vesitaso|Hidroavion', T = {
  'Véhicule 3D': '3D vehicle|Vehículo 3D|Veicolo 3D|3D-Fahrzeug|Veículo 3D|3D jármű|三维车辆|3D乗り物|3D वाहन|3D-транспорт|3D-транспорт|مركبة ثلاثية الأبعاد|Pojazd 3D|3D-køretøj|3D-fordon|3D-kjøretøy|3D-ajoneuvo|Vehicul 3D',
  'Livrée': 'Livery|Librea|Livrea|Lackierung|Pintura|Festés|涂装|塗装|रंग-रोगन|Ливрея|Ліврея|طلاء الطائرة|Malowanie|Bemaling|Målning|Lakkering|Maalaus|Livrea',
  'Moteurs et détails': 'Engines and details|Motores y detalles|Motori e dettagli|Motoren und Details|Motores e detalhes|Motorok és részletek|发动机与细节|エンジンと細部|इंजन और विवरण|Двигатели и детали|Двигуни та деталі|المحركات والتفاصيل|Silniki i detale|Motorer og detaljer|Motorer och detaljer|Motorer og detaljer|Moottorit ja yksityiskohdat|Motoare și detalii',
  'Flotteurs': 'Floats|Flotadores|Galleggianti|Schwimmer|Flutuadores|Úszótalpak|浮筒|フロート|फ़्लोट|Поплавки|Поплавці|العوامات|Pływaki|Pontoner|Flottörer|Flottører|Kellukkeet|Flotoare',
  'Habillage': 'Cabin lining|Revestimiento interior|Rivestimento interno|Innenverkleidung|Revestimento interior|Belső burkolat|内饰|内装|भीतरी आवरण|Внутренняя обшивка|Внутрішня обшивка|الكسوة الداخلية|Wykończenie kabiny|Kabinebeklædning|Kabinklädsel|Kabinkledning|Sisäverhoilu|Căptușeala cabinei',
  'Hélice': 'Propeller|Hélice|Elica|Propeller|Hélice|Légcsavar|螺旋桨|プロペラ|प्रोपेलर|Воздушный винт|Повітряний гвинт|المروحة|Śmigło|Propel|Propeller|Propell|Potkuri|Elice',
  'Hélices': 'Propellers|Hélices|Eliche|Propeller|Hélices|Légcsavarok|螺旋桨|プロペラ|प्रोपेलर|Воздушные винты|Повітряні гвинти|المراوح|Śmigła|Propeller|Propellrar|Propeller|Potkurit|Elice',
  'hydravion': 'seaplane|hidroavión|idrovolante|Wasserflugzeug|hidroavião|hidroplán|水上飞机|水上飛行機|समुद्री विमान|гидросамолёт|гідролітак|طائرة مائية|wodnosamolot|vandfly|sjöflygplan|sjøfly|vesitaso|hidroavion',
  'hydravions': 'seaplanes|hidroaviones|idrovolanti|Wasserflugzeuge|hidroaviões|hidroplán|水上飞机|水上飛行機|समुद्री विमान|гидросамолётов|гідролітаків|طائرات مائية|wodnosamoloty|vandfly|sjöflygplan|sjøfly|vesitasoa|hidroavioane',
  'Feux': 'Lights|Luces|Luci|Lichter|Luzes|Fények|航行灯|灯火|बत्तियाँ|Огни|Вогні|الأضواء|Światła|Lys|Ljus|Lys|Valot|Lumini' };
[['Hydravion Canadair CL-215', 'Canadair CL-215'], ['Hydravion Cessna 172', 'Cessna 172'], ['Hydravion DHC-3 Otter', 'DHC-3 Otter']].forEach(function (x) { T[x[0]] = H.split('|').map(function (h) { return h + ' ' + x[1]; }).join('|'); });
var LG = ['en', 'es', 'it', 'de', 'pt', 'hu', 'zh', 'ja', 'hi', 'ru', 'uk', 'ar', 'pl', 'da', 'sv', 'no', 'fi', 'ro'], X = G.BPO_I18N_EXT = G.BPO_I18N_EXT || {};
Object.keys(T).forEach(function (fr) { var d = X[fr] || (X[fr] = {}); T[fr].split('|').forEach(function (v, i) { if (d[LG[i]] === undefined) d[LG[i]] = v; }); });
G.BPO_hydravions = { CREDITS: CREDITS, modeles: modeles };
document.addEventListener('DOMContentLoaded', branche); addEventListener('load', branche); if (document.readyState !== 'loading') branche();
})(window);
