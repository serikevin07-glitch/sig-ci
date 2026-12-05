# SIG CI

Application SIG (système d'information géographique) pour la Côte d'Ivoire : carte, GPS, collecte de points avec photo et export GeoJSON. Elle s'installe sur le téléphone et fonctionne aussi sans connexion.

**Application en ligne :** https://serikevin07-glitch.github.io/sig-ci/

## Les fichiers

| Fichier | Rôle |
| --- | --- |
| `index.html` | La page : la carte, les boutons et le formulaire |
| `css/style.css` | L'apparence |
| `js/carte.js` | La carte, les fonds de carte et le numéro de version |
| `js/db.js` | La base de données du téléphone (IndexedDB) |
| `js/app.js` | La collecte de points, le GPS et l'export |
| `sw.js` | La copie pour fonctionner sans connexion (service worker) |
| `manifest.json` | La carte d'identité de l'application installable |
| `icon-192.png`, `icon-512.png` | Les icônes de l'application |

## Publier une modification

1. Augmenter `VERSION_APP` dans `js/carte.js`.
2. Si un nouveau fichier est ajouté, l'ajouter à la liste `FICHIERS` de `sw.js` et changer `VERSION` dans ce même fichier.
3. Dans GitHub Desktop : écrire un résumé, cliquer sur **Commit to main**, puis sur **Push origin**.
