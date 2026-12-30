# Provenance et licences — data/humains/

Personnages 3D générés hors-ligne avec **MPFB2 v2.0.17** (Blender 4.5.12),
à partir exclusivement d'assets **CC0 1.0 Universal**
(tous les paquets `hm-*` ; **les paquets `mh-*` font exception, voir en fin de page**) :

- Maillage de base, morphs (macro targets) et rig : livrés avec MPFB2
  (github.com/makehumancommunity/mpfb2 — LICENSE.md section C : assets CC0 ;
  le projet ne revendique aucun droit sur les sorties, section D).
- Cheveux, vêtements, chaussures, yeux : pack officiel
  `makehuman_system_assets_cc0.zip`
  (static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html —
  chaque entrée du pack est étiquetée CC0).

Les maillages `hm-*` publiés ici (positions quantifiées, normales, indices — format
BPO_HMPACK) sont donc redistribuables sans restriction ni attribution.
« MakeHuman » est une marque du projet MakeHuman : mentionnée ici comme
provenance uniquement (la CC0 ne cède pas les marques, §4a).

Tous les paquets : base MPFB2 + sourcils eyebrow001 + yeux low-poly +
shoes01, peaux young_lightskinned_* / old_caucasian_* + *_african_* (m/f
selon modèle). ~17 500 tris chacun.

| Paquet | Contenu | Tenue / coiffure |
|---|---|---|
| hm-adulte-01 | Homme, marche | male_casualsuit06 / short01 |
| hm-adulte-02 | Homme, debout | male_casualsuit06 / short01 |
| hm-homme-03 | Homme, costume | male_elegantsuit01 / short03 |
| hm-homme-04 | Homme, chantier | male_worksuit01 / short02 |
| hm-homme-05 | Homme, assis | male_casualsuit01 / short04 |
| hm-homme-06 | Homme, pointant | male_casualsuit06 / short01 |
| hm-femme-01 | Femme, marche | female_elegantsuit01 / long01 |
| hm-femme-02 | Femme, debout | female_elegantsuit01 / long01 |
| hm-femme-03 | Femme, assise | female_elegantsuit01 / bob01 |
| hm-femme-04 | Femme, marche 2 | female_elegantsuit01 / ponytail01 |
| hm-femme-05 | Femme, conversation | female_elegantsuit01 / afro01 |
| hm-homme-07 | Homme âgé, marche (âge ~0,85) | male_elegantsuit01 / short02 (tuile grisée) |
| hm-homme-08 | Homme, téléphone (+ combiné) | male_elegantsuit01 / short02 |
| hm-homme-09 | Homme, corpulent (poids ~0,85) | male_casualsuit06 / short02 |
| hm-femme-06 | Femme âgée, marche (âge ~0,85) | female_elegantsuit01 / bob02 |
| hm-femme-07 | Femme, téléphone (+ combiné) | female_elegantsuit01 / long01 |
| hm-enfant-01 | Garçon, debout (âge ~0,2) | male_casualsuit06 / short02 |
| hm-enfant-02 | Fille, marche (âge ~0,2) | female_sportsuit01 / braid01 |
| hm-enfant-03 | Garçon, course (âge ~0,2) | male_casualsuit06 / short03 |
| hm-conduite-01 | Conducteur assis (véhicules, hors catalogue) | male_casualsuit06 / short01 |
| hm-conduite-02 | Conducteur, volant mi-haut (variante de bras) | male_casualsuit06 / short01 (tuiles de -01) |
| hm-conduite-03 | Conducteur, grand volant (variante de bras) | male_casualsuit06 / short01 (tuiles de -01) |

Depuis le 28/08 les paquets portent la peau en POSITION DE REPOS, le squelette
(os, hiérarchie, matrices) et les poids d'influence : la pose est appliquée à
l'affichage, ce qui rend les membres articulables. Le squelette vient du rig
« default » de MPFB2, CC0 comme le reste.

Le combiné des poses « téléphone » est une géométrie BPO (12 triangles générés
par hm-gen.py, calée sur la main et l'oreille du modèle) : aucun asset tiers,
donc aucune contrainte de licence supplémentaire.

Les tuiles `tx/*.webp` sont dérivées des textures diffuses CC0 de ces mêmes
assets (recalibrées 1024/512/256). Chaîne de génération : CODE/humains/outils
(hm-gen.py, hm-decimate.py, hm-tex.py, hm-encode.py) — pose et séparation
haut/bas faites à la génération ; les rôles (peau/cheveux/haut/bas/
chaussures/yeux) sont portés par les groupes du paquet, les teintes
paramétriques sont cuites dans les tuiles au runtime.

## Exception : les paquets `mh-*`, sous le contrat d'Epic Games

Fichiers concernés : `mh-*.js` et `tx/mh-*.webp`.

| Paquet | Contenu | Tenue (pack officiel MakeHuman, CC0) | Remplacé à l'export par |
|---|---|---|---|
| mh-homme-01 | Homme, veste | male_casualsuit05 | hm-adulte-01 |
| mh-homme-02 | Homme, costume sombre | male_elegantsuit01 | hm-homme-03 |
| mh-homme-03 | Homme, salopette | male_worksuit01 | hm-homme-04 |
| mh-homme-04 | Homme âgé, pull | male_casualsuit02 | hm-homme-07 |
| mh-homme-05 | Homme, tee-shirt | male_casualsuit04 (haut), male_casualsuit02 (bas) | hm-homme-09 |
| mh-homme-06 | Homme, chemise | male_casualsuit01 | hm-adulte-01 |
| mh-homme-07 | Homme, tresses | male_casualsuit02 | hm-adulte-01 |
| mh-homme-08 | Homme, costume bleu | male_elegantsuit01 | hm-homme-03 |
| mh-homme-09 | Homme, chemise blanche | male_casualsuit03 | hm-homme-09 |
| mh-homme-10 | Homme mûr, moustache | male_casualsuit05 | hm-adulte-01 |
| mh-homme-11 | Homme, tee-shirt blanc | male_casualsuit06 (haut), male_casualsuit02 (bas) | hm-adulte-01 |
| mh-homme-12 | Homme, chemise claire | male_casualsuit03 (haut), male_casualsuit02 (bas) | hm-adulte-01 |
| mh-homme-13 | Homme, pull gris | male_casualsuit02 | hm-adulte-01 |
| mh-homme-14 | Homme, barbe | male_casualsuit01 | hm-adulte-01 |
| mh-homme-15 | Homme, tenue de chantier | male_worksuit01 | hm-homme-04 |
| mh-homme-16 | Homme âgé, chemise | male_casualsuit03 (haut), male_casualsuit02 (bas) | hm-homme-07 |
| mh-homme-17 | Homme, short turquoise | maillot de bain BPO, sans pièce du pack (voir dessous) | hm-homme-09 |
| mh-homme-18 | Homme, short corail | maillot de bain BPO, sans pièce du pack (voir dessous) | hm-adulte-01 |
| mh-homme-19 | Homme, short à motifs | maillot de bain BPO, sans pièce du pack (voir dessous) | hm-adulte-01 |
| mh-homme-20 | Homme, short noir | maillot de bain BPO, sans pièce du pack (voir dessous) | hm-adulte-01 |
| mh-homme-21 | Homme mûr, short bordeaux | maillot de bain BPO, sans pièce du pack (voir dessous) | hm-adulte-01 |
| mh-homme-22 | Homme âgé, short rayé | maillot de bain BPO, sans pièce du pack (voir dessous) | hm-homme-07 |
| mh-femme-01 | Femme, chemisier | female_elegantsuit01 (haut), female_casualsuit01 (bas) | hm-femme-01 |
| mh-femme-02 | Femme âgée, pull | male_casualsuit02 (haut), female_elegantsuit01 (bas) | hm-femme-06 |
| mh-femme-03 | Femme, pull ocre | male_casualsuit02 (haut), female_casualsuit01 (bas) | hm-femme-01 |
| mh-femme-04 | Femme, tee-shirt | female_casualsuit01 | hm-femme-04 |
| mh-femme-05 | Femme, short | female_casualsuit01 (haut), female_casualsuit02 (bas) | hm-femme-04 |
| mh-femme-06 | Femme, cheveux longs | female_elegantsuit01 (haut), female_casualsuit01 (bas) | hm-femme-01 |
| mh-femme-07 | Femme, pull et jupe | male_casualsuit02 (haut), female_elegantsuit01 (bas) | hm-femme-01 |
| mh-femme-08 | Femme, sport | female_sportsuit01 | hm-femme-04 |
| mh-femme-09 | Femme mûre, chemisier | female_elegantsuit01 (haut), female_casualsuit01 (bas) | hm-femme-01 |
| mh-femme-10 | Femme âgée, veste | male_casualsuit05 | hm-femme-06 |
| mh-femme-11 | Femme, queue de cheval | female_elegantsuit01 (haut), female_casualsuit01 (bas) | hm-femme-01 |
| mh-femme-12 | Femme, veste | male_casualsuit05 | hm-femme-04 |
| mh-femme-13 | Femme, jupe | female_elegantsuit01 | hm-femme-01 |
| mh-femme-14 | Femme, maillot bleu | maillot de bain BPO, sans pièce du pack (voir dessous) | hm-femme-01 |
| mh-femme-15 | Femme, maillot rouge | maillot de bain BPO, sans pièce du pack (voir dessous) | hm-femme-01 |
| mh-femme-16 | Femme, maillot jaune | maillot de bain BPO, sans pièce du pack (voir dessous) | hm-femme-01 |
| mh-femme-17 | Femme, maillot noir | maillot de bain BPO, sans pièce du pack (voir dessous) | hm-femme-04 |
| mh-femme-18 | Femme mûre, maillot vert | maillot de bain BPO, sans pièce du pack (voir dessous) | hm-femme-01 |
| mh-femme-19 | Femme âgée, maillot rayé | maillot de bain BPO, sans pièce du pack (voir dessous) | hm-femme-06 |

- **Corps, visage, yeux, cils, cheveux, barbe** : dérivés de personnages **MetaHuman** fournis avec Unreal® Engine 5.9
  (Epic Games, Inc.), réduits et convertis au format BPO_HMPACK. Ils ne sont **pas** libres de droits et ne relèvent
  ni de la CC0, ni du fichier LICENSE du dépôt : ils restent soumis au contrat de licence d'Epic,
  <https://www.unrealengine.com/eula/unrealengine>. Leur présence ici ne donne aucun droit de les extraire,
  de les réutiliser ou de les redistribuer.
- **Vêtements** : pack officiel MakeHuman, **CC0 1.0** ; ajustés et recolorés.
- **Chaussures** : images de `shoes01` et `shoes02`, **CC0 1.0**, recolorées.
- **Maillots de bain** : coupe, dessin et tissu de BPO ; leur forme est tirée de la surface du corps **MetaHuman** et reste
  donc soumise, comme lui, au contrat de licence d'Epic.

BPO n'écrit aucun de ces personnages dans un fichier exporté (OBJ, DAE, IFC, GSM) : un personnage `hm-*` prend sa place.

BPO uses Unreal® Engine. Unreal® is a trademark or registered trademark of Epic Games, Inc. in the United States of
America and elsewhere. Unreal® Engine, Copyright 1998 – 2026, Epic Games, Inc. All rights reserved.
Epic Games ne parraine pas BPO et n'y est pas associé.
