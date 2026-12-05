# SIG CI

Application SIG (système d'information géographique) pour la Côte d'Ivoire : carte, GPS, collecte de points, de lignes et de zones avec photo, mesure des longueurs et des surfaces, couches à afficher ou masquer, et export GeoJSON. Elle s'installe sur le téléphone et fonctionne aussi sans connexion.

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
| `js/dessin.js` | Le dessin des lignes et des zones, et ce que fait un toucher sur la carte |
| `sw.js` | La copie pour fonctionner sans connexion (service worker) |
| `manifest.json` | La carte d'identité de l'application installable |
| `icon-192.png`, `icon-512.png` | Les icônes de l'application |

## Publier une modification

1. Augmenter `VERSION_APP` dans `js/carte.js`.
2. Dans `index.html`, mettre le même numéro après `?v=` (par exemple `js/app.js?v=1.2`).
3. Changer `VERSION` dans `sw.js` (par exemple `sig-ci-v4`). Si un nouveau fichier est ajouté, l'ajouter aussi à la liste `FICHIERS`.
4. Dans GitHub Desktop : écrire un résumé, cliquer sur **Commit to main**, puis sur **Push origin**.
