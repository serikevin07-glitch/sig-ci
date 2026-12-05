# SIG CI

Application SIG (système d'information géographique) pour la Côte d'Ivoire : carte, GPS, collecte de points, de lignes et de zones avec photo, mesure des longueurs et des surfaces, couches à afficher ou masquer, régions et districts, carte des points par région, analyses (zone tampon, point le plus proche, carte de chaleur) et export GeoJSON. Elle s'installe sur le téléphone et fonctionne aussi sans connexion.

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
| `js/regions.js` | Les régions et les districts, le mode Info et la carte des points par région |
| `js/analyses.js` | Les analyses : zone tampon, point le plus proche et carte de chaleur |
| `js/dessin.js` | Le dessin des lignes et des zones, et ce que fait un toucher sur la carte |
| `donnees/regions.geojson` | Les 31 régions et les 2 districts autonomes |
| `donnees/districts.geojson` | Les 14 districts |
| `sw.js` | La copie pour fonctionner sans connexion (service worker) |
| `manifest.json` | La carte d'identité de l'application installable |
| `icon-192.png`, `icon-512.png` | Les icônes de l'application |

## Sources des données

- Fonds de carte : © OpenStreetMap, OpenTopoMap, Esri.
- Bibliothèques : [Leaflet](https://leafletjs.com) et son extension [Leaflet.heat](https://github.com/Leaflet/Leaflet.heat) pour la carte de chaleur (licences libres BSD et MIT).
- Limites des régions et des districts : [geoBoundaries](https://www.geoboundaries.org), d'après la Banque mondiale (limites de 2016), licence CC BY 4.0. Les contours sont simplifiés à 250 m près. Les surfaces affichées sont calculées sur les contours d'origine.

## Publier une modification

1. Augmenter `VERSION_APP` dans `js/carte.js`.
2. Dans `index.html`, mettre le même numéro après `?v=` (par exemple `js/app.js?v=1.4`).
3. Changer `VERSION` dans `sw.js` (par exemple `sig-ci-v6`). Si un nouveau fichier est ajouté, l'ajouter aussi à la liste `FICHIERS`.
4. Dans GitHub Desktop : écrire un résumé, cliquer sur **Commit to main**, puis sur **Push origin**.
