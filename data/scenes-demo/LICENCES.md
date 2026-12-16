# Provenance et licences — data/scenes-demo/

Les scènes de démonstration de BPO : `<id>.json` (contenu d'un lien de partage de
scène), `<id>.jpg` (vignette de la carte), `liste.json` (les cartes). Elles relèvent
du fichier LICENSE du dépôt, **sauf les données de tiers ci-dessous, qui restent
sous leur propre licence ou dans le domaine public** et se réutilisent aux
conditions indiquées pour chacune.

Les terrains de la Lever House et de la Farnsworth House en portent aussi un
résumé dans leur fichier (`imports[].orig.meta.licence`), qui renvoie ici : il
suit la scène quand un visiteur l'enregistre ou la repartage.

## lever-house.json, lever-house.jpg — Lever House, Park Avenue, New York

### Bâtiments et voies : OpenStreetMap, ODbL 1.0

Contient des informations issues d'**OpenStreetMap**, © contributeurs
OpenStreetMap, mises à disposition sous **Open Database License 1.0 (ODbL)** :
<https://www.openstreetmap.org/copyright> —
<https://opendatacommons.org/licenses/odbl/1-0/>.

- Partie concernée (base dérivée) : dans l'objet terrain `imp_mxdah0u1chllnyc`,
  `orig.meta.tparams.bats` (709 emprises de bâtiments, avec une hauteur tirée de
  leurs attributs OSM : `height`, ou 3 m par niveau, 9 m à défaut) et
  `orig.meta.tparams.routes` (161 axes de voies, avec une largeur de chaussée
  estimée d'après leurs attributs OSM, 3,50 m au moins), ainsi que les groupes du
  maillage « Bâtiments (OSM) » et « Routes (OSM) » qui en sont tirés.
- Traitements : extraction par l'API Overpass (décembre 2026) des bâtiments et
  parties de bâtiments sur environ 580 × 580 m autour du site, et des voies
  entières passant à moins d'environ 450 m de l'adresse (93 des 161 traversent ce
  carré, les autres passent à côté ; leurs tracés vont jusqu'à environ 1 km du
  centre) ; projection en mètres dans le repère de la scène ; tracés des voies
  simplifiés (écart de 25 cm au plus) ; arrondi au centimètre ; bâtiment de la
  Lever House ôté.
- Cette base dérivée est mise à disposition sous ODbL 1.0 : elle se réutilise, se
  modifie et se redistribue aux conditions de cette licence (mention de la source,
  partage de la base dans les mêmes conditions). Le fichier publié la contient en
  entier, sous une forme lisible par machine.
- Le reste de la scène (la maquette de la Lever House, qui prend la place du
  bâtiment OSM ôté, la végétation, les réglages) est une œuvre
  indépendante, réunie avec cette base sans en dériver (base collective, ODbL
  § 4.5). Il relève du fichier LICENSE du dépôt.

### Photo du sol : Ville de New York, CC BY 4.0

Orthophotographie 2016 © **City of New York** (Office of Technology and
Innovation), issue du New York State Statewide Digital Orthoimagery Program 2016,
sous licence **Creative Commons Attribution 4.0 International** :
<https://creativecommons.org/licenses/by/4.0/>.

- Source : <https://data.cityofnewyork.us/d/xuek-2su9> (orthophotos 2016 de
  Manhattan, NYC Open Data) ; tuiles « NYC_Orthos_2016 » de la Ville, niveau 19.
- Modifications : extrait recadré sur l'emprise du terrain (environ 579 × 579 m),
  rééchantillonné en 2 048 × 2 048 px et recompressé en JPEG.
- Où : la texture du terrain (clé `tmap_mxdaf57ebnyc`) et le sol de la vignette
  `lever-house.jpg`. Cette image reste sous CC BY 4.0.

### Relief

Terrain Tiles (Mapzen, AWS Open Data). United States 3DEP (formerly NED) and global
GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey (domaine
public). Attributions des Terrain Tiles :
<https://github.com/tilezen/joerd/blob/master/docs/attribution.md>.

## farnsworth.json, farnsworth.jpg — Farnsworth House, Plano, Illinois

### Photo du sol : USDA NAIP 2019, domaine public

**National Agriculture Imagery Program (NAIP)**, USDA FPAC-BC Aerial Photography
Field Office : dalle `m_4108820_se_16_060_20190809` (Illinois, prise de vue du
9 août 2019), domaine public.

- Modifications : extrait recadré sur l'emprise du terrain (environ 571 × 571 m),
  rééchantillonné en 2 048 × 2 048 px ; le toit et la terrasse photographiés,
  décalés par rapport à la maquette, sont effacés autour d'elle ; luminosité et
  saturation ajustées ; recompressé en JPEG.
- Où : la texture du terrain (clé `tmap_mxdeqx7jbnaip`) et le sol de la vignette
  `farnsworth.jpg`.

### Relief

Terrain Tiles (Mapzen, AWS Open Data). United States 3DEP (formerly NED) and global
GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey (domaine
public). Attributions des Terrain Tiles :
<https://github.com/tilezen/joerd/blob/master/docs/attribution.md>.

## maison-provencale.json, maison-provencale.jpg — Maison provençale

Aucune donnée de tiers soumise à condition : ni terrain, ni photo, ni relief. Les
deux personnages sont des modèles de `data/humains/`, sous CC0 (voir le
LICENCES.md de ce dossier).

## st-dalmas.json, st-dalmas.jpg — Saint-Dalmas-le-Selvage

Photo du sol : **© IGN**, BD ORTHO® (Géoplateforme, couche
`ORTHOIMAGERY.ORTHOPHOTOS.BDORTHO`, consultée le 7 décembre 2026 ; source et
date de mise à jour : <https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_BD-ORTHO>),
sous **Licence Ouverte 2.0** (Etalab) :
<https://www.data.gouv.fr/pages/legal/licences/etalab-2-0>.
Couleurs retouchées (niveaux et saturation) ; recompressée en JPEG.

Relief : l'outil de terrain de BPO le demande d'abord à l'IGN (RGE ALTI®, même
licence ; <https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_RGE-ALTI>)
et, si ce service ne répond pas ou ne couvre pas le site, aux Terrain Tiles
(Mapzen, AWS Open Data : « Europe terrain data produced using Copernicus data
and information funded by the European Union - EU-DEM layers » ; « SRTM and
GMTED2010 terrain data courtesy of the U.S. Geological Survey »). Le fichier
n'enregistre pas laquelle des deux sources a servi.
