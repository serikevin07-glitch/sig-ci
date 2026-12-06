# SIG CI

Application SIG (système d'information géographique) pour la Côte d'Ivoire : carte, GPS, collecte de points, de lignes et de zones avec photo, mesure des longueurs et des surfaces, couches à afficher ou masquer, districts, régions et départements avec leur population, carte des points par région, carte de la densité de population, analyses (zone tampon, point le plus proche, carte de chaleur), cours d'eau et lacs, bassins versants, import de fichiers GeoJSON et CSV, et export GeoJSON. Elle s'installe sur le téléphone et fonctionne aussi sans connexion.

**Application en ligne :** https://serikevin07-glitch.github.io/sig-ci/

## Les fichiers

| Fichier | Rôle |
| --- | --- |
| `index.html` | La page : la carte, les boutons, le panneau de dessin et le formulaire |
| `css/style.css` | L'apparence |
| `js/carte.js` | La carte, les fonds de carte, le menu des couches et le numéro de version |
| `js/mesures.js` | Le calcul des longueurs, des surfaces et des périmètres |
| `js/db.js` | La base de données du téléphone (IndexedDB) |
| `js/app.js` | Les couches, les couleurs, le formulaire, le GPS et l'export |
| `js/regions.js` | Les districts, les régions et les départements, leur population, le mode Info, la carte des points par région et la carte de la densité |
| `js/analyses.js` | Les analyses : zone tampon, point le plus proche et carte de chaleur |
| `js/themes.js` | Les couches thématiques : cours d'eau et lacs, bassins versants |
| `js/imports.js` | L'import de fichiers GeoJSON et CSV (bouton 📂) |
| `js/dessin.js` | Le dessin des lignes et des zones, et ce que fait un toucher sur la carte |
| `donnees/regions.geojson` | Les 31 régions et les 2 districts autonomes |
| `donnees/districts.geojson` | Les 14 districts |
| `donnees/departements.geojson` | Les 108 départements |
| `donnees/eau.geojson` | Les principaux cours d'eau, lacs et lagunes |
| `donnees/population.json` | La population des régions et des départements (recensements 2014 et 2021) |
| `donnees/bassins.geojson` | Les bassins versants (Bandama, Sassandra, Comoé, Cavally, Niger, Volta, bassins côtiers) |
| `sw.js` | La copie pour fonctionner sans connexion (service worker) |
| `manifest.json` | La carte d'identité de l'application installable |
| `icon-192.png`, `icon-512.png` | Les icônes de l'application |

## Sources des données

- Fonds de carte : © OpenStreetMap, OpenTopoMap, Esri.
- Bibliothèques : [Leaflet](https://leafletjs.com) et son extension [Leaflet.heat](https://github.com/Leaflet/Leaflet.heat) pour la carte de chaleur (licences libres BSD et MIT).
- Limites des districts, régions et départements : CNTIG et OCHA, publiées sur [HDX](https://data.humdata.org/dataset/cod-ab-civ) (limites de 2018), licence CC BY-IGO. Les contours sont simplifiés à 250 m près. Les surfaces affichées sont calculées sur les contours d'origine. Quelques noms de départements ont été corrigés (accents, traits d'union), par exemple Odienné, Tengréla ou San-Pédro.
- Population : recensements de l'INS (RGPH 2014 et 2021), d'après [citypopulation.de](https://www.citypopulation.de/de/ivorycoast/sub/admin). La population des départements est la somme de leurs sous-préfectures, d'après les limites de 2018 : la sous-préfecture de Gnanmangui est comptée avec Soubré.
- Bassins versants : [HydroBASINS](https://www.hydrosheds.org/products/hydrobasins) (HydroSHEDS, B. Lehner et G. Grill, 2013), niveau 8, simplifiés à 500 m près. Chaque bassin regroupe les sous-bassins qui ont la même sortie vers la mer. La Mé, que HydroBASINS relie à la Comoé par la lagune Ébrié, est comptée à part.
- Cours d'eau et lacs : © [contributeurs OpenStreetMap](https://www.openstreetmap.org/copyright). Le fichier `donnees/eau.geojson` est tiré d'OpenStreetMap : il reste sous licence ODbL. Les tracés sont simplifiés ; les longueurs et les surfaces affichées sont celles des tracés, pas des chiffres officiels.

## Importer ses fichiers

Le bouton 📂 ajoute un fichier comme nouvelle couche (en violet), gardée sur le téléphone :

- un fichier **GeoJSON** (par exemple exporté de QGIS ou de KoboToolbox), avec des coordonnées en degrés (SCR EPSG:4326 - WGS 84) ;
- un tableau **CSV** (par exemple enregistré depuis Excel) avec une colonne `latitude` et une colonne `longitude`.

En mode Info, toucher un élément importé montre ses informations et le bouton « Retirer ce fichier ».

## Publier une modification

1. Augmenter `VERSION_APP` dans `js/carte.js`.
2. Dans `index.html`, mettre le même numéro après `?v=` (par exemple `js/app.js?v=1.8`).
3. Changer `VERSION` dans `sw.js` (par exemple `sig-ci-v10`). Si un nouveau fichier est ajouté, l'ajouter aussi à la liste `FICHIERS`.
4. Dans GitHub Desktop : écrire un résumé, cliquer sur **Commit to main**, puis sur **Push origin**.
