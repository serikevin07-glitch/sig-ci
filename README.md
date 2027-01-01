# IGTMAPSIG

IGTMAPSIG s’appelait SIG CI jusqu’à la version 3.17.

Application SIG (système d'information géographique) pour la Côte d'Ivoire : carte, GPS (avec sa précision), coordonnées UTM (fuseaux 29N et 30N), collecte de points, de lignes et de zones avec photo, tracé des lignes et des zones au GPS en marchant (un trajet, le tour d'un champ), mesure des longueurs et des surfaces, couches à afficher ou masquer, districts, régions et départements avec leur population, carte des points par région, carte de la densité de population, analyses (zone tampon, point le plus proche, carte de chaleur), cours d'eau et lacs, bassins versants, climat (carte de la pluie annuelle et diagramme ombrothermique), relief (carte des altitudes et profil topographique), géologie (grands ensembles), cartes thématiques (couleurs ou cercles proportionnels, avec légende automatique), mise en page de la carte (titre, légende, échelle, flèche du nord, sources) et export en image PNG ou en PDF, table attributaire (tous les éléments collectés dans un tableau, à trier et à filtrer), recherche de lieu par son nom (villes, villages, cours d'eau, montagnes, forêts classées, régions et départements) ou par ses coordonnées, projets séparés (un par enquête), formulaires personnalisés (les questions de chaque projet, comme dans KoboToolbox), modification des éléments déjà collectés, import de fichiers GeoJSON et CSV, et export du projet ouvert en GeoJSON, avec les photos en fichiers JPEG géolocalisés (ZIP). Elle s'installe sur le téléphone et fonctionne aussi sans connexion : le fond de carte « Plan » déjà regardé reste affiché 7 jours quand le réseau manque.

**Application en ligne :** https://serikevin07-glitch.github.io/sig-ci/

## Les fichiers

| Fichier | Rôle |
| --- | --- |
| `index.html` | La page : la carte, les boutons, les panneaux et le formulaire |
| `css/style.css` | L'apparence |
| `css/noel.css`, `js/noel.js`, `js/noel-decor.js` | Les décorations de Noël, du 24 décembre au 2 janvier |
| `js/carte.js` | La carte, les fonds de carte, le menu des couches et le numéro de version |
| `js/cle-esri.js` | La clé Esri d’IGTMAPSIG, pour le fond Satellite (voir « La clé Esri ») |
| `js/comparaison.js` | Comparer deux dates avec des images satellite (bouton 🛰) : photos d'Esri très nettes ou images Sentinel-2 |
| `js/mesures.js` | Le calcul des longueurs, des surfaces et des périmètres, et les coordonnées UTM |
| `js/db.js` | La base de données du téléphone (IndexedDB) |
| `js/app.js` | Les couches, les couleurs, le formulaire (nouvel élément ou modification), le GPS et sa précision, et l'export |
| `js/regions.js` | Les districts, les régions et les départements, leur population, le mode Info, la carte des points par région et la carte de la densité |
| `js/analyses.js` | Les analyses : zone tampon, point le plus proche et carte de chaleur |
| `js/themes.js` | Les couches thématiques : cours d'eau et lacs, bassins versants |
| `js/climat.js` | Le climat : la carte de la pluie annuelle, le climat en mode Info et le diagramme ombrothermique |
| `js/cartes.js` | Les cartes thématiques : couleurs (carte choroplèthe) ou cercles proportionnels, discrétisation et légende automatique |
| `js/miseenpage.js` | La mise en page de la carte sur une page A4 et son export en image (PNG) ou en PDF (bouton 🖨) |
| `js/table.js` | La table attributaire : tous les éléments collectés dans un tableau, à trier et à filtrer (bouton 📋) |
| `js/recherche.js` | La recherche d'un lieu par son nom : ville, village, cours d'eau, région… (bouton 🔍) |
| `js/projets.js` | Les projets : un par enquête, à ouvrir, créer, renommer ou supprimer (bouton 🗂 en haut) |
| `js/formulaires.js` | Les formulaires : les questions de chaque projet, leurs réponses dans le formulaire, la bulle, la table et l'export |
| `js/graphiques.js` | Les graphiques des éléments collectés, dans le panneau de la table attributaire (version 3.28) |
| `js/rapport.js` | Le rapport de terrain : la carte, les graphiques, les tableaux et les photos dans un document PDF (version 3.29) |
| `js/fiche.js` | La fiche d'une région ou d'un département, un document PDF pour un exposé (version 3.32) |
| `js/tuto.js` | Le tuto : quinze petites vidéos et leurs étapes écrites, pour apprendre à se servir de l'application (version 3.31) |
| `tuto/` | Les vidéos du tuto (12 Mo en tout) et la photo d'Awa. Une vidéo n'est téléchargée que si on la demande |
| `js/pdf.js` | Écrire un document PDF de plusieurs pages, sans bibliothèque (pour le rapport) |
| `js/geologie.js` | La géologie : les grands ensembles géologiques et la ligne « Géologie » du mode Info |
| `js/relief.js` | Le relief : la carte des altitudes, l'altitude en mode Info et le profil topographique des lignes |
| `js/imports.js` | L'import de fichiers GeoJSON et CSV (bouton 📂) |
| `js/dessin.js` | Le dessin des lignes et des zones, et ce que fait un toucher sur la carte |
| `js/parcours.js` | Le tracé d'une ligne ou d'une zone au GPS, en marchant, avec les mesures en direct |
| `js/guide.js` | « 🧭 Me guider ici » : une flèche, la distance et la direction jusqu'à un point ou un lieu (version 3.33) |
| `js/export.js` | L'export du projet ouvert (bouton « ⬇ Exporter ») : GeoJSON + photos en fichiers JPEG avec leur position GPS (ZIP), ou GeoJSON seul |
| `js/compte.js` | Le compte et la sauvegarde en ligne : connexion par e-mail et mot de passe, envoi et réception des projets, des éléments et des photos (bouton « ☁ Mon compte » dans 🗂), et les équipes pour collecter à plusieurs |
| `js/supabase.js` | La bibliothèque Supabase (supabase-js 2.119.2, licence MIT), chargée seulement pour le compte |
| `js/horsligne.js` | La carte sans connexion : le panneau « 📶 Carte sans connexion », les zones gardées en violet, le message quand le réseau manque |
| `donnees/regions.geojson` | Les 31 régions et les 2 districts autonomes |
| `donnees/districts.geojson` | Les 14 districts |
| `donnees/departements.geojson` | Les 108 départements |
| `donnees/eau.geojson` | Les principaux cours d'eau, lacs et lagunes |
| `donnees/population.json` | La population des régions et des départements (recensements 2014 et 2021) |
| `donnees/bassins.geojson` | Les bassins versants (Bandama, Sassandra, Comoé, Cavally, Niger, Volta, bassins côtiers) |
| `donnees/climat.json` | La pluie et la température moyennes de chaque mois (1991-2020), par carrés d'environ 22 km |
| `donnees/pluie.png` | La carte de la pluie annuelle (1991-2020), en classes |
| `donnees/altitude.json` | Les altitudes, par carrés d'environ 925 m (30 secondes d'arc) |
| `donnees/relief.png` | La carte des altitudes, en classes |
| `donnees/geologie.geojson` | Les grands ensembles géologiques (licence CC BY-SA 4.0, voir les sources) |
| `donnees/lieux.json` | Les 18 853 lieux de la recherche : villes, villages, cours d'eau, montagnes, forêts… (GeoNames, licence CC BY 4.0) |
| `sw.js` | La copie pour fonctionner sans connexion (service worker), les fichiers de la bonne version pour chaque page, et le fond Plan déjà regardé (gardé 7 jours) |
| `manifest.json` | La carte d'identité de l'application installable |
| `icon-192.png`, `icon-512.png` | Les icônes de l'application |

## Sources des données

- Fonds de carte : © OpenStreetMap, OpenTopoMap. Satellite : World Imagery d'Esri, avec la clé d’IGTMAPSIG (Powered by Esri ; Source : Esri, Vantor, Earthstar Geographics, and the GIS User Community). Sans clé valable : EOxCloudless 2025 d'EOX (voir « Comparer deux dates »).
- Bibliothèques : [Leaflet](https://leafletjs.com) et son extension [Leaflet.heat](https://github.com/Leaflet/Leaflet.heat) pour la carte de chaleur (licences libres BSD et MIT).
- Limites des districts, régions et départements : CNTIG et OCHA, publiées sur [HDX](https://data.humdata.org/dataset/cod-ab-civ) (limites de 2018), licence CC BY-IGO. Les contours sont simplifiés à 250 m près. Les surfaces affichées sont calculées sur les contours d'origine. Quelques noms de départements ont été corrigés (accents, traits d'union), par exemple Odienné, Tengréla ou San-Pédro.
- Contours des pays voisins, sur les cartes de la fiche d'une région : [Natural Earth](https://www.naturalearthdata.com), domaine public, très simplifiés.
- Population : recensements de l'INS (RGPH 2014 et 2021), d'après [citypopulation.de](https://www.citypopulation.de/de/ivorycoast/sub/admin). La population des départements est la somme de leurs sous-préfectures, d'après les limites de 2018 : la sous-préfecture de Gnanmangui est comptée avec Soubré.
- Bassins versants : [HydroBASINS](https://www.hydrosheds.org/products/hydrobasins) (HydroSHEDS, B. Lehner et G. Grill, 2013), niveau 8, simplifiés à 500 m près. Chaque bassin regroupe les sous-bassins qui ont la même sortie vers la mer. La Mé, que HydroBASINS relie à la Comoé par la lagune Ébrié, est comptée à part.
- Climat : [TerraClimate v1.1](https://www.climatologylab.org/terraclimate.html) (J. T. Abatzoglou, K. C. Hegewisch, C. Yin et D. A. Kalashnikov, 2026, *Scientific Data*, University of California Merced), licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fr). Données modifiées pour IGTMAPSIG : les moyennes de 1991 à 2020 sont calculées à partir des 30 années de données mensuelles (pluie, températures maximales et minimales), en gardant une valeur sur trois de la grille d'origine (une valeur tous les 11 km environ). La température d'un mois est la moyenne de sa maximale et de sa minimale. Le mode Info donne la moyenne d'un carré d'environ 22 km ; la carte de la pluie est légèrement lissée. Ce sont des estimations calculées sur une grille, pas les mesures d'une station météo.
- Géologie : British Geological Survey, *Africa Groundwater Atlas Country Hydrogeology Maps* (2019/2021), échelle 1:5 000 000, licence [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.fr). Données modifiées pour IGTMAPSIG : unités regroupées en 4 classes, tracés simplifiés, noms traduits en français. Le fichier `donnees/geologie.geojson` est publié sous la même licence CC BY-SA 4.0.
- Altitudes : SRTM (Shuttle Radar Topography Mission, NASA ; données fournies par l'U.S. Geological Survey), d'après les [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) de Mapzen sur AWS (niveau de zoom 10, environ 150 m). Les données SRTM sont libres de droits. IGTMAPSIG en a tiré l'altitude moyenne de carrés de 30 secondes d'arc (environ 925 m) : les sommets réels sont plus hauts que sur la carte (le mont Nimba culmine à 1 752 m). Quelques pixels faux et isolés ont été retirés.
- Lieux de la recherche (villes, villages, quartiers, cours d'eau, lacs, lagunes, montagnes, collines, îles, forêts classées, parcs, aéroports, barrages, ruines) : [GeoNames](https://www.geonames.org), extrait pour la Côte d'Ivoire du 7 décembre 2026, licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fr). Données modifiées pour IGTMAPSIG : 18 853 lieux gardés sur 19 254 (les limites administratives viennent des contours de l'application), coordonnées arrondies à 4 décimales, type traduit en français ; un village d'au moins 5 000 habitants (chiffre GeoNames) est appelé « Ville ». GeoNames fournit ces données « telles quelles » : certaines positions sont approchées, et un même nom peut désigner plusieurs villages.
- Cours d'eau et lacs : © [contributeurs OpenStreetMap](https://www.openstreetmap.org/copyright). Le fichier `donnees/eau.geojson` est tiré d'OpenStreetMap : il reste sous licence ODbL. Les tracés sont simplifiés ; les longueurs et les surfaces affichées sont celles des tracés, pas des chiffres officiels.

## Importer ses fichiers

Le bouton 📂 ajoute un fichier comme nouvelle couche (en violet), gardée sur le téléphone :

- un fichier **GeoJSON** (par exemple exporté de QGIS ou de KoboToolbox), avec des coordonnées en degrés (SCR EPSG:4326 - WGS 84) ;
- un tableau **CSV** (par exemple enregistré depuis Excel) avec une colonne `latitude` et une colonne `longitude`.

En mode Info, toucher un élément importé montre ses informations et le bouton « Retirer ce fichier ».

## Le climat

En mode Info, la bulle donne la pluie par an et la température moyenne du lieu touché. Le bouton 📊 ouvre son **diagramme ombrothermique** : les barres sont les pluies de chaque mois (P, en mm), la courbe rouge les températures (T, en °C), avec 10 °C à la hauteur de 20 mm (P = 2T). Un mois est sec quand P ≤ 2T : sa barre est alors en orange, sous la courbe. Les valeurs de chaque mois sont dans le tableau sous le diagramme.

## Le relief

En mode Info, la bulle donne l'altitude du lieu touché. Dans la bulle d'une ligne, le bouton ⛰ **Profil topographique** dessine la coupe du terrain le long de la ligne, de A (le premier point dessiné) à B, avec le point le plus haut, le point le plus bas, le dénivelé et l'exagération verticale (combien de fois les hauteurs sont agrandies par rapport aux longueurs).

## Les cartes thématiques

Le bouton 🗺 ouvre le panneau des cartes thématiques. On choisit le découpage (régions ou départements), la donnée, puis la représentation :

- **couleurs** (carte choroplèthe), pour les taux et les densités : on choisit le nombre de classes et la discrétisation (effectifs égaux, amplitudes égales ou seuils naturels de Jenks) ;
- **cercles proportionnels**, pour les quantités (population, surface, nombre de points) : la surface de chaque cercle est proportionnelle à la valeur.

La légende se fait toute seule. Pour une évolution, les baisses sont en bleu. Les couleurs viennent de ColorBrewer (Cynthia Brewer, Penn State).

## La mise en page et l'export

Le bouton 🖨 met la carte sur une page A4 à l'horizontale, avec tout ce qu'une carte doit avoir : le titre, la légende, l'échelle (une barre et une échelle en chiffres, juste si la page est imprimée à 100 %), la flèche du nord, les sources, le nom de l'auteur et la date. On choisit le titre, l'étendue (toute la Côte d'Ivoire ou ce que montre l'écran), les noms des régions ou des départements et les éléments collectés. Un aperçu montre la page avant de la télécharger :

- **🖼 Image** : un fichier PNG de 2 246 × 1 588 pixels, à mettre dans un devoir (Word) ou à envoyer ;
- **📄 PDF** : une page A4 à imprimer (l'image de la page, à 288 points par pouce) ;
- **📤 Partager l'image** (sur les téléphones qui le permettent) : WhatsApp, e-mail…

La page reprend la carte thématique (bouton 🗺) et les limites. Les fonds de carte (Plan, Relief, Satellite), les autres couches et les fichiers importés n'y sont pas repris.

## Les projets

Chaque point, ligne ou zone appartient à un projet, par exemple « Marché de Bouaké » ou « TP hydrologie ». Le nom du projet ouvert est écrit en haut de la carte, sous les boutons Point, Ligne, Zone et Info ; le toucher ouvre « Mes projets ».

- Toucher un projet l'ouvre : la carte ne montre plus que ses éléments et se cadre sur eux. La table attributaire, les analyses, les cartes thématiques, la mise en page et l'export ne prennent aussi que le projet ouvert.
- Ce qu'on ajoute (point, ligne, zone) va dans le projet ouvert. Pour ranger un élément dans un autre projet, on le touche sur la carte : sa bulle a une liste « Projet ».
- « ➕ Créer » ajoute un projet vide et l'ouvre. « ✏️ Renommer » change le nom du projet ouvert. « 🗑 Supprimer » efface le projet ouvert avec ses éléments, après confirmation ; le dernier projet ne peut pas être supprimé.
- « ⬇ Exporter » enregistre le projet ouvert, dans un fichier qui porte son nom (par exemple `sig-ci-marche-de-bouake.zip` ou `.geojson`) : voir « L'export et les photos ».
- Les fichiers importés (📂) sont communs à tous les projets.
- À la mise à jour vers la version 2.6, tout ce qui était déjà collecté est rangé dans un premier projet, « Mon projet ».

## Les formulaires

Comme dans KoboToolbox, chaque projet peut avoir ses propres questions. Elles s'ajoutent au formulaire de chaque point, ligne ou zone du projet, sous la description. Pour les écrire : toucher le nom du projet en haut de la carte, puis « 📝 Questions du formulaire ».

- Une question a un **type de réponse** : texte, nombre, un choix dans une liste, plusieurs choix dans une liste, oui ou non, date.
- Elle peut être **obligatoire** (une étoile rouge dans le formulaire) : l'élément ne s'enregistre pas tant qu'elle est sans réponse.
- Elle peut être posée pour tous les éléments, ou seulement pour les points, les lignes ou les zones.
- Les boutons ↑ et ↓ changent l'ordre des questions, ✏️ en modifie une, 🗑 la supprime. Quand des éléments ont déjà répondu, le type de réponse ne peut plus changer ; une question supprimée n'est plus affichée, mais ses réponses restent gardées.
- « Copier les questions d'un autre projet » reprend les questions déjà écrites pour un autre projet.
- Les réponses apparaissent dans la bulle de l'élément, dans la table attributaire (une colonne par question) et dans l'export GeoJSON (une propriété par question, au nom de la question : les nombres restent des nombres pour QGIS, les dates sont écrites AAAA-MM-JJ, plusieurs choix sont séparés par « ; »).

## Modifier un élément

Dans la bulle d'un point, d'une ligne ou d'une zone, le bouton « ✏️ Modifier » rouvre son formulaire avec ce qui est déjà écrit : on peut changer le nom, la catégorie, la description, la photo (« ✕ Retirer la photo » l'enlève) et les réponses aux questions. La position et le tracé ne changent pas. La date de collecte reste la même ; la date de la modification s'ajoute dans la bulle et dans l'export (propriété `modifie`).

### Déplacer un point (version 3.26)

Un point tombé au mauvais endroit n’est plus à refaire. Dans sa bulle, « ✋ Déplacer » : touche le bon endroit, ou fais glisser l’épingle orange, puis « ✓ Enregistrer ». L’ancienne place reste visible en attendant, avec la distance et la direction du déplacement. Le point garde son nom, sa photo et ses réponses. Sa position devient « touchée sur la carte » : la précision et l’altitude d’un point pris au GPS sont retirées, et l’application le dit avant. Seuls l’auteur du point et le chef du projet peuvent le déplacer, comme pour le modifier.

Dans la même version, sur un téléphone : la liste des couches n’est plus cachée par la barre « Point, Ligne, Zone, Info », et la fermer en touchant la carte n’ouvre plus « Nouveau point ». Depuis la 3.27, la croix d’une bulle est plus grande, et la bulle s’ouvre sous la loupe, qui en cachait un coin.

## La position des points et les coordonnées UTM

Chaque point garde la façon dont sa position a été obtenue : au GPS (« 📍 Ma position »), en touchant la carte, depuis un lieu de la recherche, ou depuis des coordonnées écrites dans la recherche.

- **Au GPS**, le point garde aussi la précision (le rayon du cercle bleu, en mètres) et l'altitude quand le téléphone la donne. Dans le formulaire, la précision est en vert jusqu'à 10 m (bonne), en orange jusqu'à 30 m (moyenne), en rouge au-delà (faible). Le bouton « 🎯 Préciser » redemande la position au GPS et garde la plus précise ; ce qui est déjà écrit dans le formulaire reste.
- **Les coordonnées UTM** (WGS 84) s'affichent dans le formulaire, dans la bulle des points, en mode Info et dans la table : X et Y en mètres, dans le fuseau 29N à l'ouest de la longitude 6° Ouest (Man, Odienné, San-Pédro) ou 30N à l'est (Bouaké, Abidjan, Korhogo). Elles sont calculées comme dans QGIS (EPSG:32629 et EPSG:32630), au millimètre près.
- **L'export** ajoute pour chaque point : `origine` (gps, carte, lieu ou coordonnees), `precision_m` et `altitude_m` (au GPS), `utm_zone`, `utm_x` et `utm_y`.

## Tracer une ligne ou une zone au GPS, en marchant

Pour mesurer un trajet ou un champ sur le terrain : choisir **Ligne** (un trajet, une route, une piste) ou **Zone** (un champ, un quartier), puis toucher « 🚶 Ou tracer au GPS, en marchant ».

- **Les réglages** : les sommets s'ajoutent tout seuls pendant qu'on avance (un sommet tous les 5 à 25 m, selon la précision du GPS), ou seulement quand on touche « 📍 Sommet ici » (à chaque coin d'un champ). On choisit aussi la précision demandée au GPS (± 10, 20 ou 50 m) : tant que le GPS est moins précis, rien n'est enregistré.
- **Pendant la marche**, le panneau donne en direct la longueur (ligne), ou la surface et le périmètre (zone), le nombre de sommets, la durée et la précision du GPS. Pour une zone, il dit à quelle distance est le point de départ. La carte suit la position. « ⏸ Pause » arrête l'enregistrement, « ↶ Retirer » enlève le dernier sommet. Toucher le point bleu ajoute un point (puits, école…) à l'endroit où l'on est, sans arrêter le tracé.
- **« ✓ Terminer »** ouvre le formulaire de la ligne ou de la zone (« Annuler » y revient au tracé, sans le perdre). Elle garde comment elle a été tracée : au GPS, avec la précision moyenne de ses sommets et la durée. C'est écrit dans sa bulle, dans la table (colonne Position) et dans l'export (`origine`, `precision_m`, `duree_s`). Une ligne ou une zone dessinée à la main garde `origine` = carte.
- **L'écran doit rester allumé et l'application ouverte** : un téléphone arrête le GPS d'une page cachée. Pendant l'enregistrement, l'application demande au téléphone de garder l'écran allumé (s'il le permet). Si l'application se ferme quand même, le tracé n'est pas perdu : on le retrouve en la rouvrant, en pause.
- **La précision** : le GPS d'un téléphone se trompe de quelques mètres, et l'erreur compte plus sur un petit champ. Avec un GPS à ± 4 m, compter environ 3 % d'erreur sur la surface d'un champ d'1 ha (100 m × 100 m), 5 à 6 % pour 50 m × 50 m, 10 à 15 % pour 20 m × 20 m ; l'erreur double avec un GPS à ± 8 m (estimations par simulation). Il faut aussi marcher bien sur la limite : marcher à 1 m à l'intérieur d'un champ d'1 ha fait perdre 4 % de sa surface.

## Me guider vers un point (version 3.33)

Le bouton « 🧭 Me guider ici » est dans la bulle d'un point, d'une ligne ou d'une zone, d'un lieu trouvé par la recherche 🔍 (un village, des coordonnées), d'un point d'un fichier importé, et de l'endroit touché en mode Info. Un panneau montre alors un cadran avec une flèche, la distance, la direction et l'azimut ; la carte garde en vue la personne et son but (`js/guide.js`). Tout se calcule sur l'appareil, sans connexion.

- **La flèche** suit la marche (le cap donné par le GPS, à partir de 1 m/s, ou deux positions assez éloignées) ; à l'arrêt, elle suit la boussole du téléphone (`deviceorientationabsolute`, `webkitCompassHeading` sur iPhone). Une boussole peut être faussée par un étui aimanté : c'est pour cela que la marche passe d'abord. Sans boussole ni marche, le haut du cadran est le nord.
- **La boussole montre le nord magnétique**, et l'azimut est compté depuis le nord géographique. L'écart, de quelques degrés en Côte d'Ivoire, est plus petit que l'erreur d'une boussole de téléphone : il n'est pas corrigé.
- **« Tu y es ! »** s'affiche à la précision du GPS près (entre 6 et 25 m ; 200 m pour un village de GeoNames, dont la position est approchée), avec une vibration et la photo du point. Au-delà de ± 60 m de précision, l'application attend.
- **Ensuite** : le point suivant le plus proche dans le projet ouvert (les points déjà atteints ne sont plus proposés), un nouveau point ici (pour un lieu), ou le retour au point de départ.
- **Une ligne ou une zone** : on vise son endroit le plus proche ; dans la zone, on est arrivé.
- À plus de 1,5 km, avec internet, « 🚗 Par la route » ouvre l'itinéraire dans Google Maps. Seule la position du but est envoyée, et seulement si on touche ce bouton.

La flèche va tout droit : elle ne connaît ni les routes, ni l'eau, ni les murs. Pendant le trajet, l'écran reste allumé et un toucher sur la carte n'ajoute pas de point.

## La carte sans connexion

Sur le terrain, le réseau manque souvent. Le fond de carte **Plan** (OpenStreetMap) que tu as regardé avec internet est gardé sur le téléphone, et s'affiche quand le réseau ne répond pas (ou pas en 6 secondes) :

- **Ce qui est gardé** : seulement les morceaux de carte (tuiles) que tu as vraiment regardés, avec le fond Plan, à chaque zoom. Rien n'est jamais téléchargé à l'avance ni en plus.
- **Combien de temps** : 7 jours après la dernière fois que tu les as regardés avec internet. C'est la durée que le serveur d'OpenStreetMap autorise (`stale-if-error=604800`) : ses règles interdisent de télécharger la carte à l'avance pour s'en servir sans connexion ([operations.osmfoundation.org/policies/tiles](https://operations.osmfoundation.org/policies/tiles/)). Au plus 2 000 morceaux sont gardés (environ 40 à 60 Mo) : au-delà, les plus anciens partent.
- **Sans réseau** : là où la carte a été regardée, elle s'affiche normalement. Si tu zoomes plus près que ce que tu as regardé, tu vois la carte d'un zoom plus petit, agrandie et floue. Ailleurs, la carte est hachurée, et un message le dit.
- **Le panneau « 📶 Carte sans connexion »**, en bas du menu des couches (là où on choisit Plan, Relief ou Satellite), dit combien de morceaux sont gardés et jusqu'à quand, et pour quels zooms à l'endroit de la croix violette. La case « Montrer en violet les zones gardées » les dessine sur la carte (zooms 13 et plus). « 🗑 Effacer » libère la place.
- **Pour préparer le terrain** : avec internet, regarde ta zone avec le fond Plan, en zoomant jusqu'au niveau dont tu auras besoin (17 ou 18 pour voir les maisons), dans les 7 jours avant d'y aller.
- Les fonds **Relief** (OpenTopoMap) et **Satellite** (Esri) ne sont pas gardés.

## L'export et les photos

Le bouton « ⬇ Exporter » ouvre un panneau qui résume le projet ouvert (nombre de points, de lignes, de zones et de photos) et propose cinq fichiers :

- **📄 Rapport de terrain (.pdf)**, prêt à imprimer ou à envoyer : la carte, les graphiques, les tableaux et les photos (voir « Le rapport de terrain »).
- **🗂 GeoJSON + photos (.zip)**, le plus complet : le GeoJSON, un dossier `photos` avec chaque photo en vrai fichier JPEG, et un mode d'emploi `LISEZMOI.txt`. Chaque photo porte la position de son élément dans ses données EXIF, comme une photo d'appareil photo : la latitude et la longitude (pour une ligne ou une zone, son centre), l'altitude et la précision du GPS quand elles sont connues, et la date. C'est aussi la meilleure sauvegarde.
- **🗺 GeoJSON seul (.geojson)** : le même GeoJSON, sans les photos.
- **📊 Tableau CSV (.csv)**, pour Excel : une ligne par élément, avec les mêmes informations que le GeoJSON, plus `latitude` et `longitude` (pour une ligne ou une zone : son centre) et, en dernière colonne, `wkt` : la forme complète en texte WKT, que QGIS sait lire (« Ajouter une couche de texte délimité »). Le tableau suit la langue du téléphone : en français, des points-virgules entre les cases et une virgule dans les nombres, comme l'attend Excel en français ; dans une autre langue, des virgules et un point. Il se réimporte dans IGTMAPSIG avec le bouton 📂 (les lignes et les zones reviennent alors comme des points, à leur centre).
- **🌍 Google Earth (.kml)** : chaque élément devient un repère avec son nom, sa description et ses informations, aux couleurs choisies dans l'application. Le fichier KML ne contient pas les photos.

Dans le GeoJSON, la propriété `photo` donne le nom du fichier de la photo (par exemple `photos/12-marche-central.jpg`), ou reste vide. Avant la version 3.1, la photo elle-même y était écrite en texte (illisible dans QGIS).

Dans QGIS : décompresser le ZIP dans un dossier, glisser le `.geojson` dans QGIS (s'il demande quelles couches ajouter, Point, LineString et Polygon sont déjà choisies : cliquer « Ajouter une couche »), puis lancer l'outil « Importer des photos géolocalisées » (« Import geotagged photos » en anglais ; Boîte à outils de traitements, chercher « photos ») sur le dossier `photos`. QGIS crée une couche de points « Photos ». Pour voir une photo : outil « Identifier les entités », clic sur un point de cette couche, puis clic droit sur le résultat et « Afficher le formulaire de l'entité ». Une photo d'un autre format (PNG) est enregistrée en JPEG.

## La recherche de lieu

Le bouton 🔍, sous les boutons + et −, cherche un lieu par son nom, avec ou sans accents : une ville, un village, un quartier, un cours d'eau, un lac, une montagne, une forêt classée, un parc national, ou une région, un département, un district.

- Il suffit d'écrire le début du nom : « grand bas » trouve Grand-Bassam, « nimba » trouve le mont Nimba.
- Chaque résultat dit ce qu'est le lieu et où il se trouve (département et région), pour distinguer les villages qui portent le même nom.
- Toucher un résultat centre la carte sur le lieu et y pose un repère rouge. Pour une région, un département ou un district, son contour s'affiche en rouge.
- Dans la bulle du repère, « Ajouter un point ici » ouvre le formulaire d'un nouveau point à cet endroit, avec le nom déjà écrit.
- On peut aussi écrire des **coordonnées** : en degrés (« 7.6939, -5.0306 » ou « 7°41'38" N 5°1'50" O ») ou en UTM (« 30N 276020 850990 »). Le résultat montre le lieu, avec « Ajouter un point ici ». Si la latitude et la longitude sont clairement inversées, elles sont remises dans l'ordre.
- La recherche marche sans connexion : la liste des lieux est gardée sur le téléphone.

## La table attributaire

Le bouton 📋 montre tous les points, lignes et zones collectés dans un tableau, comme la table attributaire de QGIS : le nom, le type, la catégorie, les réponses aux questions du projet (une colonne par question), la mesure (longueur ou surface), la région, le département, la date, la description, les coordonnées, les coordonnées UTM et l'origine de la position (GPS avec sa précision, carte, recherche ou coordonnées ; pour une ligne ou une zone : GPS avec la précision moyenne, ou carte). Sur un téléphone, le tableau glisse sur le côté et la colonne du nom reste visible à gauche.

- Toucher un titre de colonne trie le tableau ; le toucher encore inverse l'ordre. Au départ, les plus récents sont en haut. Les numéros sont rangés dans l'ordre (« Point 2 » avant « Point 10 »).
- La recherche trouve un nom, une catégorie, une description, une réponse, une région, un district ou un département, avec ou sans accents (« korhogo » trouve « Korhogo », « gbeke » trouve « Gbêkê »).
- Les deux listes ne gardent qu'un type (points, lignes ou zones) ou qu'une catégorie.
- Une recherche ou une liste qui cache des éléments apparaît en bleu, et le bouton « Tout afficher » remet tout. Si rien ne correspond, le panneau dit pourquoi (par exemple « Tu n'as encore aucune ligne. »).
- Sous le tableau, le résumé donne le nombre d'éléments affichés, la longueur totale des lignes et la surface totale des zones.
- Toucher une ligne ferme le panneau, montre l'élément sur la carte et ouvre sa bulle.
- Le tableau montre seulement les relevés faits dans l'application, pas les fichiers importés avec le bouton 📂.

### Les graphiques (version 3.28)

Dans le même panneau, « 📊 Graphiques » (ou le bouton du même nom dans « Mes projets ») montre les éléments du projet ouvert en graphiques. Rien à régler :

- Un choix, plusieurs choix ou un texte souvent répété : des barres, de la plus grande à la plus petite (« ↕ Ordre de la liste » garde l’ordre des choix, par exemple « Faible, Moyen, Fort »). « Igname » et « igname » comptent ensemble. Au-delà de 12, les plus petites sont réunies sur une ligne ; « Tout voir » les montre.
- Un nombre : la moyenne, la médiane, le minimum et le maximum, puis un histogramme. Ses classes ont toutes la même taille, un nombre rond ; leur nombre suit la règle de Sturges. Chaque classe contient sa limite basse, pas sa limite haute.
- Oui ou non : une barre partagée en deux. Une date : des colonnes par jour, par mois ou par année.
- Sans aucune question : la catégorie, la région (ou le département quand tout est dans la même région), le jour de collecte, et la longueur des lignes ou la surface des zones à partir de trois.

Sous chaque titre : le nombre de réponses, et le nombre d’éléments à qui la question est posée. Les pourcentages se comptent sur les réponses ; avec plusieurs choix possibles, leur total peut dépasser 100 %.

Les graphiques montrent les mêmes éléments que le tableau : la recherche et les deux listes servent aux deux. Toucher une barre dit son chiffre exact ; « 📋 Voir ces éléments » les montre dans le tableau, « 📊 Graphiques de ce groupe » refait tous les graphiques avec eux seulement, pour croiser deux questions. « Chiffres » donne le tableau des valeurs, avec le total et l’écart type (calculé sur tous les éléments, sans correction). « 🖼 Image » télécharge le graphique en PNG, avec le nom du projet et la date, pour un rapport ou un mémoire.

Tout est calculé sur l’appareil : les graphiques marchent sans connexion, et rien de plus n’est envoyé en ligne.

### Le rapport de terrain (version 3.29)

« ⬇ Exporter » puis « 📄 Rapport de terrain (.pdf) », ou le bouton en bas des graphiques, fait un document PDF au format A4, prêt à imprimer ou à envoyer :

- **Le résumé** : le nombre d’éléments, de régions, de jours de collecte et de photos, les longueurs, les surfaces et la précision moyenne du GPS. On peut y ajouter son nom, une présentation et une conclusion.
- **La carte** : une forme et une couleur par catégorie (les 6 plus fréquentes), la légende, l’échelle, le nord, les coordonnées et la situation dans le pays. L’échelle est toujours un nombre rond (1/25 000, 1/100 000…), exact sur une page imprimée à 100 %. Jusqu’à 1/100 000, le fond est le Plan (OpenStreetMap), s’il est disponible : en ligne, ou déjà gardé sur l’appareil. Sinon, et pour une grande étendue, ce sont les limites, les cours d’eau, les villes et les villages.
- **Les graphiques**, avec le nombre et le pourcentage. Les réponses écrites, presque toutes différentes, sont données en liste (les 25 premières).
- **Les tableaux** : les éléments avec leurs coordonnées, leurs descriptions, puis les réponses aux questions, 6 par tableau. Une question à laquelle personne n’a répondu n’y prend pas de place.
- **Les fiches** : une par élément, avec sa photo, sa position (degrés et UTM), sa description et ses réponses. Au choix : seulement les éléments avec une photo, tous, ou aucun.

Chaque élément a un numéro, dans l’ordre de la collecte : le même sur la carte, dans les tableaux et sur sa fiche. Ouvert depuis des graphiques filtrés (une catégorie, une recherche, une barre touchée), le rapport peut ne garder que ces éléments.

Le rapport se fait sur l’appareil, même sans connexion. Le titre, la présentation et la conclusion restent sur l’appareil, projet par projet ; ils sont effacés à la déconnexion. Le document utilise les polices Helvetica, présentes dans tous les lecteurs de PDF : une lettre qu’elles n’ont pas est remplacée par la plus proche (ɛ → e), celle d’une autre écriture par « ? », et un emoji est laissé de côté.

## La fiche d'une région (version 3.32)

Le bouton « 📄 Fiche d'une région (.pdf) », en haut de « 🖨 Mise en page et export », fait une feuille A4 recto verso pour un exposé, sur une région, un district autonome ou un département. On l'ouvre aussi depuis la bulle du mode Info et depuis la recherche 🔍. Elle se fait sur l'appareil, sans connexion (`js/fiche.js`) :

- **page 1** : la population, la densité, la surface et leur rang ; la situation (les régions et les pays voisins, la mer) ; une carte à une échelle ronde, avec les départements, les villes, les cours d'eau et les pays voisins ;
- **page 2** : la population de chaque département (2014 et 2021) ; le diagramme ombrothermique moyen de la zone ; la carte du relief et la part de chaque tranche d'altitude ; les bassins versants, les cours d'eau, les lacs, la géologie ; les sources.

L'élève peut ajouter son nom et son propre texte (histoire, économie, culture…). Ce texte reste sur son appareil et il est effacé à la déconnexion.

Comment les chiffres sont calculés :

- le relief, les bassins et la géologie : sur la grille des altitudes, avec les cases d'environ 1 km dont le centre est dans la zone ;
- le climat : la moyenne des carrés de 0,2° dont le centre est dans la zone. Un mois est sec quand P est inférieur ou égal à 2T ;
- les cours d'eau : la longueur dans la zone, ou à moins de 1,3 km de sa limite (un fleuve sert souvent de limite) ;
- les voisins : les zones qui ont au moins 3 km de limite en commun. Les pays voisins et la mer sont dans une liste, calculée avec Natural Earth (domaine public).

**Trois faits mis à jour avec cette version.** Les limites des cartes datent de 2018. Depuis :

- trois départements ont été créés en septembre 2020 : Bonon (pris sur Bouaflé), Gohitafla (sur Zuénoula) et Ouellé (sur Daoukro). Il y a donc 111 départements ; ces trois-là sont encore comptés avec ceux dont ils viennent ;
- les 12 districts de l'intérieur ont été supprimés par le décret n° 2026-05/2 du 7 janvier 2026. Seuls Abidjan et Yamoussoukro restent des districts autonomes ;
- le chef-lieu de la région du Bélier est Toumodi (corrigé dans `donnees/regions.geojson`, où il y avait Yamoussoukro).

## Mon compte et la sauvegarde en ligne

Dans 🗂 (Mes projets), le bouton « ☁ Mon compte » ouvre le panneau du compte (depuis la version 3.3).

- **Créer un compte** : toucher « Créer un compte », dire qui on est (étudiant ou professionnel de l'éducation), écrire son prénom et son nom, son adresse e-mail et un mot de passe (au moins 10 caractères, avec une minuscule, une majuscule, un chiffre et un symbole), puis toucher encore « Créer un compte ». Un e-mail arrive : toucher son lien confirme l'adresse et ouvre IGTMAPSIG, connecté.
- Une fois le compte approuvé (voir plus bas), les projets, les points, les lignes, les zones et leurs photos sont **copiés en ligne** tout seuls, quelques secondes après chaque changement. Sur un autre appareil (l'ordinateur), se connecter avec le même compte : tout y revient, photos comprises.
- **Sans réseau**, tout marche comme avant : les changements attendent sur l'appareil (le panneau dit combien) et partent dès que la connexion revient.
- Chaque compte ne voit que ses propres données : la base en ligne (Supabase, serveurs en Europe) le vérifie à chaque demande, et les photos sont dans un espace privé. Un élément supprimé est aussi effacé en ligne, avec sa photo.
- Si un même projet ou élément est changé sur deux appareils (par exemple sans réseau), **les deux versions sont gardées** (version 3.16, voir plus bas).
- **Se déconnecter** retire les projets et les éléments de l'appareil (utile sur un ordinateur partagé) ; ils restent en ligne et reviennent à la prochaine connexion. Les fichiers importés (📂) et la carte gardée hors ligne restent sur l'appareil et ne partent pas en ligne.
- **Mot de passe oublié ?** : écrire son adresse e-mail, toucher le lien, puis le lien de l'e-mail reçu, et choisir un nouveau mot de passe.

### Les demandes de compte (version 3.12)

- Chaque compte a un **statut** : en attente, approuvé, refusé, suspendu ou exclu. Un nouveau compte est **en attente** : l'administrateur d’IGTMAPSIG doit l'approuver.
- Tant que le compte n'est pas approuvé, **rien ne part en ligne et rien n'en arrive**, et (depuis la version 3.14) la carte reste fermée : les données déjà sur l'appareil y restent, et partent toutes seules dès l'approbation. La base en ligne le vérifie elle-même (règles RLS) : un compte non approuvé n'y lit et n'y écrit rien.
- Dans « ☁ Mon compte », **Ma demande** montre le statut, avec le motif d'un refus ou d'une suspension. Le bouton de « Mes projets » le dit aussi (par exemple « ☁ ⏳ En attente »). Le statut est revérifié à chaque synchronisation.
- Les équipes sont réservées aux comptes approuvés.
- Se déconnecter d'un compte non approuvé ne retire rien de l'appareil : rien n'est en ligne, ce serait perdu.
- La catégorie, le prénom et le nom ne donnent aucun droit : c'est l'administrateur qui approuve et choisit le rôle. Les comptes créés avant la version 3.12 sont approuvés comme étudiants.

### L'administration et les cartes (version 3.13)

- Pendant sa demande, chacun envoie sa **carte** depuis « ☁ Mon compte » : la carte d'étudiant (étudiants) ou la carte professionnelle (professionnels) est obligatoire, la carte d'identité facultative. Une photo nette ou un PDF, 5 Mo au plus. Elle va dans un espace privé de Supabase : seuls la personne et l'administrateur peuvent l'ouvrir, et aucun numéro n'est recopié.
- Le compte **administrateur** est nommé par un petit script SQL (jamais publié). L'espace « 🛡 Administration » demande la **double authentification** (un code à 6 chiffres d'une application comme Google Authenticator) ; la base la vérifie elle-même.
- L'administrateur examine les cartes, approuve (étudiant ou professionnel : seulement avec la carte obligatoire acceptée), refuse, suspend, réactive ou exclut, avec un motif que la personne lit. Chaque décision va au **journal**, que personne ne peut modifier. Suspendre ou exclure ferme aussi les sessions de la personne.
- Les **notifications** arrivent dans « ☁ Mon compte » (et sur le bouton : « 🔔 »).
- Les cartes sont **supprimées 30 jours après la décision**, à chaque ouverture de l'espace d'administration. Un fichier resté sans fiche (envoi coupé) est supprimé au bout d'un jour. Chacun envoie 10 fichiers au plus.

### La page d'entrée (version 3.14)

- IGTMAPSIG s'ouvre seulement pour un **compte approuvé**. Sans lui, une page d'entrée remplace la carte : se connecter, ou demander un compte (« Créer un compte »).
- Un compte en attente, refusé, suspendu ou exclu voit cette page avec son statut, le motif éventuel et ses notifications ; pendant la demande, il y envoie sa carte. La carte s'ouvre dès l'approbation.
- **Sans réseau**, IGTMAPSIG se fie au dernier statut connu sur l'appareil : un compte approuvé continue à travailler hors ligne. Le statut est revérifié dès que la connexion revient : un compte suspendu entre-temps voit alors la carte se fermer.
- La première connexion sur un appareil demande du réseau, et un projet Supabase actif (pendant une pause du projet, personne ne peut se connecter pour la première fois).
- À l'inscription, les étudiants sont prévenus que les enseignants qui leur seront affectés pourront voir leurs projets.
- Ce n'est qu'une porte d'entrée : la vraie protection reste la base en ligne, qui ne donne et n'accepte rien sans compte approuvé. Les fichiers de l'application (fonds de carte, couches publiques) restent publics, comme avant.

### Les fiches, les listes et l'espace professionnel (version 3.15)

- **🗂 Ma fiche**, dans « ☁ Mon compte » : l'étudiant y écrit son numéro, son institution, son département, sa promotion et son groupe ; le professionnel, son titre, son statut, son institution et son département. Elle se remplit pendant la demande ; ensuite, seul l'administrateur la change.
- **Les listes** (onglet « Listes » de l'administration) : les institutions, leurs départements, leurs promotions et leurs groupes, tenus par l'administrateur.
- **Les affectations** (dans la fiche d'un professionnel, dans l'administration) : un groupe, une promotion, un département, une institution ou un étudiant. Le professionnel est prévenu dans l'application.
- **👩‍🏫 Espace professionnel** (dans « ☁ Mon compte », pour les professionnels approuvés) : ses étudiants affectés, avec quelques chiffres (projets, points, lignes, zones, dernière activité), et leurs projets **en lecture seule** : « 👁 Voir sur la carte » (une couche violette à part, qui ne touche pas aux projets de l'appareil) et « ⬇ Exporter (GeoJSON) ».
- C'est la base qui décide : un professionnel ne lit que les projets, les éléments et les photos des étudiants de son périmètre, et ne peut rien y modifier ; il ne voit ni les fiches complètes ni les adresses des étudiants. Les migrations : `migration-003.sql` et son retour `retour-003.sql` (jamais publiés).

### Collecter en équipe (version 3.4)

- Dans « ☁ Mon compte », **créer une équipe** (son nom et son prénom) : elle reçoit un **code de 6 caractères**, à donner aux camarades. Ils écrivent ce code et leur prénom, puis touchent « Rejoindre ».
- Dans 🗂 Mes projets, **« 👥 Partager avec l'équipe »** : tous les membres voient ce projet, ses éléments et leurs photos, et y ajoutent les leurs. Le projet garde ses questions de formulaire.
- Chacun ne modifie ou ne supprime que ses propres éléments ; le chef du projet (celui qui l'a partagé) peut tout corriger. Seul le chef renomme le projet, le supprime ou change ses questions. Dans la bulle d'un élément, « 👤 Ajouté par » dit qui l'a ajouté.
- Un membre peut quitter l'équipe ; le chef peut retirer un membre, arrêter le partage d'un projet ou supprimer l'équipe. Les projets partagés quittent alors les appareils de ceux qui ne doivent plus les voir.
- La base en ligne vérifie tout cela à chaque demande (règles RLS) : personne hors de l'équipe ne voit ses projets ni ses photos.

### Plusieurs onglets ouverts (version 3.5)

- IGTMAPSIG peut être ouvert dans plusieurs onglets ou fenêtres du même appareil : une seule synchronisation a lieu à la fois, et chaque onglet relit ce que les autres ont changé (il affiche la même chose et ne réécrit jamais une version dépassée).
- Une déconnexion dans un onglet recharge les autres (l'appareil vient d'être vidé).
- À la première synchronisation après la mise à jour, IGTMAPSIG relit une fois tout le compte en ligne et répare ce qui manquait sur l'appareil (par exemple « 👤 Ajouté par » sur un élément reçu par une ancienne version restée ouverte).

### Deux appareils, la même chose changée (version 3.16)

- Si un projet ou un élément a été changé sur deux appareils avant qu'ils se synchronisent (sans réseau, par exemple), **les deux versions sont gardées** : la version déjà en ligne reste, et celle de l'autre appareil devient une copie, au même endroit, nommée « … (copie en conflit du 22/12 à 14:05) ». Une annonce le dit. Il reste à garder la bonne version et à supprimer l'autre. Pour un projet, la copie garde son nom et ses questions ; ses éléments restent dans le projet d'origine.
- Une suppression ne gagne jamais contre un changement plus récent : un élément supprimé ici mais changé sur un autre appareil revient (un projet revient en entier) ; un élément supprimé sur un autre appareil mais changé ici est gardé. Une annonce le dit aussi.
- Comment : l'appareil retient l'heure d'écriture (donnée par le serveur) de chaque version en ligne qu'il connaît. Un envoi ne remplace la version en ligne que si elle est toujours celle-là : sinon, rien n'est écrasé. Rien ne change dans la base (pas de migration).
- À la première synchronisation après la mise à jour, IGTMAPSIG relit une fois tout le compte en ligne, pour connaître ces heures.

### Le panneau « Mes projets » sur un petit téléphone (version 3.17)

- Sur un petit écran, le panneau « Mes projets » laisse libre la colonne de boutons à droite de la carte (📋, 🎨, 🖨…), comme sur un grand écran. On peut donc ouvrir la table attributaire sans fermer d'abord le panneau.

### Le nouveau nom : IGTMAPSIG (version 3.18)

SIG CI devient IGTMAPSIG : le titre, le nom de l’application installée, la version en bas de la carte, les messages, les exports et les icônes changent. L’icône vient du logo « Repère » : un repère de carte orange rempli de courbes de niveau, sur fond vert forêt. Un message prévient une seule fois chaque appareil, jusqu’au 31 mars 2027.

Les noms internes ne changent pas : l’adresse /sig-ci/, le dépôt sig-ci, la base gardée dans le téléphone et la copie hors ligne. Les données de chaque appareil restent donc là où elles étaient.

### Le site officiel dans l’administration (version 3.19)

L’administration a un nouvel onglet, « 🌐 Site ». Il tient le contenu du site officiel d’IGTMAPSIG, qui reste privé : les textes des sections (en brouillon ou validés), les fonctionnalités, les versions à télécharger, les accès au site, les coordonnées et les messages du formulaire. Comme tout l’espace d’administration, il demande la double authentification, et la base vérifie elle-même chaque lecture et chaque changement.

- Un texte validé est visible pour les personnes autorisées ; un brouillon reste dans l’administration. « Voir comme un visiteur » montre les textes validés.
- Une photo ajoutée est réduite à 1 600 pixels au plus et réenregistrée : elle est plus légère, et sa position GPS cachée disparaît.
- Une version à télécharger part avec son empreinte SHA-256 ; la base ne la valide que si son fichier est bien dans l’espace « site ».
- Un chiffre rouge, sur l’onglet, compte les messages du site non lus.
- Les titres et les boutons prennent le vert du logo.

### Rendre le site public, ou le remettre en privé (version 3.34)

En haut de l’onglet « 🌐 Site », un encadré dit si le site est privé ou public.

- « 🌍 Rendre le site public… » ouvre un panneau, sans rien changer. Il montre ce que tout le monde verra et ce que personne ne verra, puis signale les phrases qui seraient fausses pour un visiteur : le formulaire de contact, par exemple, est réservé aux personnes autorisées. « ✏ Corriger » propose la correction quand il reconnaît la phrase ; rien n’est enregistré sans l’administrateur.
- Le bouton vert ne s’allume qu’avec les quatre cases cochées et la phrase « RENDRE LE SITE PUBLIC ». Les cases sont un pense-bête : elles ne sont gardées nulle part.
- « 🔒 Remettre le site en privé » marche d’un seul geste, tout de suite.
- C’est la base qui décide (`site_changer_visibilite`, migration 005) : administrateur seulement, double authentification, phrase exacte, et une ligne dans le journal à chaque changement. L’écran montre toujours l’état que la base vient de donner, même si la réponse s’est perdue en route.
- Public, le site ne montre jamais les coordonnées, les messages, les accès ni les brouillons : la base les refuse aux visiteurs.
- L’application lit aussi la page du site pour dire si les moteurs de recherche en sont encore écartés (« noindex ») : cette consigne s’enlève par une publication sur GitHub. Pour cela, `sw.js` laisse passer tout ce qui n’est pas sous `/sig-ci/` : sans cette règle, la page du site aurait pris la place de la page de l’application dans la copie hors ligne.

### Installer l’application en un geste (version 3.20)

Sur Chrome et Edge (Android, Windows), quand le navigateur signale qu’IGTMAPSIG peut s’installer, une bulle propose « Installer » ou « Plus tard », et le bouton « 📲 Installer IGTMAPSIG sur cet appareil » apparaît dans « Mes projets ». Un seul geste ouvre la fenêtre d’installation du navigateur : plus besoin de chercher l’icône dans la barre d’adresse.

- « Plus tard » range la bulle pour 30 jours ; sans réponse, elle se range seule au bout de 20 secondes. Le bouton de « Mes projets » reste là.
- Sur iPhone et iPad, Safari n’a pas ce geste : « Mes projets » rappelle ses étapes (Partager, puis « Sur l’écran d’accueil »).
- Une fois l’application installée (fenêtre à part, APK Android, icône de l’écran d’accueil), rien de tout cela ne s’affiche.
- Version 3.21 : l’invitation est gardée dès le tout début du chargement, car Edge pouvait la donner avant la fin du chargement de la page au tout premier passage (essai réel du 23 décembre 2026) ; la bulle apparaît donc dès la première visite. Sur l’écran d’entrée, avant la connexion, la bulle était visible mais ne recevait pas les clics (l’écran d’entrée rendait tout le reste « inerte ») : « Installer » ne faisait rien dans Edge. Elle reste maintenant cliquable. Et si le navigateur n’ouvre pas sa fenêtre, un message le dit et renvoie vers l’icône d’installation de la barre d’adresse.
- Le manifeste a maintenant un identifiant stable, « /sig-ci/ », le même que celui que les navigateurs calculaient déjà : rien ne change pour ceux qui l’ont installée.

### Des mises à jour légères (version 3.22)

À chaque publication, GitHub présente tous les fichiers comme neufs : l’application retéléchargeait donc 2,5 Mo à chaque nouvelle version, surtout des données qui ne changent pas (limites, relief, lieux). Depuis la 3.22 :

- chaque fichier de données a une empreinte (SHA-256), écrite dans `index.html` et dans `sw.js`. La page demande par exemple `donnees/climat.json?e=…` : si le téléphone a déjà exactement cette donnée, rien n’est téléchargé, ni pendant une mise à jour, ni plus tard ;
- à la première visite, ce que la page vient de recevoir n’est plus téléchargé une deuxième fois pour la copie hors ligne ;
- au démarrage, les données attendent que tout le code de la page soit chargé : à la première visite avec une 3G lente (400 kbit/s), la page d’entrée répond en 7,5 s au lieu de 14,8 s (mesure du 23 décembre 2026, sur une connexion simulée) ;
- si une donnée change, il faut recalculer son empreinte dans les deux fichiers : sinon, les téléphones qui ont déjà l’application gardent l’ancienne donnée. Le script de construction le fait, et un essai vérifie que les empreintes sont celles des fichiers publiés ;

### La bibliothèque de cartes et l’affichage (version 3.23)

- Leaflet 1.9.4 et leaflet.heat 0.2.0 sont rangés avec l’application, dans `lib/`, avec leurs licences. Plus rien ne vient de unpkg.com : une panne de ce service ne bloque plus une première visite, et il ne voit plus les adresses des utilisateurs. Pour changer de version, on ajoute un nouveau dossier (`lib/leaflet-…`), sans toucher à l’ancien.
- Sur un téléphone, Chrome peut afficher la « version pour ordinateur » : la page croit avoir 980 px de large et tout est trop petit. Une bulle dit comment revenir à la version mobile ; « Compris » la range pour 30 jours.

### Noël (versions 3.24 et 3.25)

- Du 24 décembre au 2 janvier, chaque année, le Père Noël passe en traîneau et apporte les décorations : une guirlande, de la neige, des cadeaux, et un bonnet sur le logo. Le reste de l’année, rien n’est lu ni affiché.
- En bas de la carte, entre les deux grands boutons, le logo reçoit son bonnet quand le traîneau passe (version 3.25).
- L’icône de l’application installée avec Chrome ou Edge porte aussi un bonnet (`icon-noel-*.png`) : le service worker donne alors un autre `manifest.json`. Après le 2 janvier, le navigateur propose de remettre l’icône normale. L’icône du fichier APK ne change pas.
- Rien ne reçoit les touchers. Sur la carte, le traîneau passe une fois par ouverture ; tout se cache pendant un dessin, un tracé au GPS, une révision ou une comparaison, et s’immobilise au bout de 30 secondes.
- « Mes projets » a un bouton pour couper ou remettre les décorations sur l’appareil. Si l’appareil demande moins d’animations, rien ne bouge.
- Les dessins sont faits pour IGTMAPSIG. Le site officiel a les mêmes.

## Réviser la carte (version 3.6)

Le bouton 🎓 ouvre un quiz sur la carte de la Côte d'Ivoire, qui marche aussi sans connexion.

- La carte s'affiche sans fond, sans noms et sans tes éléments. Cinq thèmes : les 33 régions (31 régions et 2 districts autonomes), les 14 districts (jusqu'en 2026), les 108 départements, les 33 chefs-lieux de région, et 20 fleuves, rivières, lacs et lagunes.
- Deux genres de questions : **« Touche sur la carte »** (une ville compte à moins de 25 km) et **« Choix du nom »** parmi 4 (pour les villes, aussi « Quel est le chef-lieu de la région … ? »).
- Après chaque réponse, la bonne est en vert avec son nom, l'erreur en rouge. À la fin : le score, la liste des erreurs et « Revoir mes erreurs ». Le meilleur score de chaque thème reste sur l'appareil.
- Fermer le quiz rend la carte comme avant. Sources : limites CNTIG / OCHA, cours d'eau © contributeurs OpenStreetMap, villes GeoNames (CC BY 4.0).

### La sémiologie graphique (version 3.7)

Dans 🎓, l'onglet **📐 Sémiologie graphique** :

- **📖 Les règles**, d'après le cours de Théorie des SIG (B. Mericskay, 2024) et Jacques Bertin (1967) : la nature des données (qualitative nominale ou ordonnée, quantitative absolue ou relative), l'implantation (ponctuelle, linéaire, zonale), les 6 variables visuelles, le tableau de synthèse, la discrétisation, les erreurs à éviter, les 8 étapes de la construction d'une carte et son habillage.
- **🎮 Le jeu, niveau 1** : 8 sujets sur la Côte d'Ivoire (districts, barrages et aéroports, hiérarchie des villes, fleuves, population, densité, géologie, pluies). Pour chacun : la nature des données, l'implantation, puis la variable visuelle ; ensuite la bonne carte se dessine avec sa légende, et on peut voir l'erreur à éviter.
- **🎯 Le jeu, niveau 2** (version 3.8) : 4 sujets (géologie, hiérarchie des villes, densité des districts, population des régions). Pour chacun : choisir ses symboles (la légende), les poser sur la carte, écrire le titre et cocher l'habillage ; puis la correction, notée sur 10 (sémiologie, position, titre, habillage), et le corrigé. Les zones à colorier sont dessinées en blanc avec leur contour (le fond de carte) ; les toutes petites zones (roches magmatiques, eau de surface) ont un contour épais et se prennent aussi en touchant juste à côté.

## Comparer deux dates avec des images satellite (versions 3.9 et 3.10)

Le bouton 🛰 ouvre la comparaison : deux images satellite de la même zone, à deux années différentes, pour voir la croissance des villes ou la déforestation.

- **🔍 Esri, très nettes** (version 3.10, choisi au départ) : [World Imagery Wayback](https://livingatlas.arcgis.com/wayback/) d'Esri, les versions successives de son fond World Imagery, gardées depuis 2014 (moins de 1 m par pixel : on voit les maisons et les routes). Une version par année, de 2014 à 2026 (la toute première de février 2014, puis la dernière de chaque année). Une version peut reprendre une photo plus ancienne : sous chaque année, le panneau écrit la **vraie date de la photo** au centre de la carte, son fournisseur (Maxar, Vantor…) et sa résolution. Si les deux côtés montrent la même photo, le panneau le dit. Powered by Esri, selon les conditions d'utilisation d'Esri. Ces images n'ont pas besoin de la clé Esri.
- **🌍 Sentinel-2, 10 m** : EOxCloudless d'EOX IT Services GmbH, des mosaïques Sentinel-2 sans nuages (une par année, 10 m par pixel), à partir de données Copernicus Sentinel modifiées, servies par EOX::Maps. Années : 2016 et 2018 à 2025 (2017 n'a pas d'image sur la Côte d'Ivoire). Licence CC BY-NC-SA 4.0 : **usage non commercial seulement**, avec l'attribution affichée sous la carte et dans le panneau.
- **Deux façons de comparer** : le **rideau** (une barre blanche à faire glisser, une année de chaque côté) ou **Basculer** (un bouton passe d'une année à l'autre, en plein écran).
- **6 lieux en raccourci**, avec ce qu'il faut regarder : Abidjan, Parc national de Taï, Mont Péko, Marahoué, San-Pédro, Lac de Kossou.
- Les points collectés restent visibles par-dessus les images ; les autres couches (pluie, géologie…) passent dessous.
- **Il faut internet** : ces images ne sont jamais gardées sur l'appareil. Le service d'EOX est un service de démonstration : il peut être lent ou changer sans prévenir.
- De loin, Esri montre des images moins nettes (par exemple 15 m par pixel, de 1999) : il faut zoomer sur un quartier pour voir les photos nettes, et le panneau le rappelle. La date écrite sous chaque année est toujours celle de l'image qu'on voit à ce zoom.
- Le choix de la source (Esri ou Sentinel-2) est gardé sur l'appareil pour la fois suivante. Quand le panneau est ouvert, les mentions des sources passent au-dessus de lui (téléphone) ou à sa gauche (ordinateur), pour rester lisibles.

## Le tuto en vidéos (version 3.31)

Quinze petites vidéos (de 8 à 23 secondes) montrent comment se servir de l'application, une fonction à la fois. On ouvre le tuto :

- sur la page d'entrée, avec « 🎬 Voir comment ça marche » : même sans compte ;
- sur la carte, avec le bouton 🎬, sous 🛰 ;
- dans les panneaux (projets, tableau, rapport, carte thématique, comparaison, révision…), avec le petit 🎬 à côté du titre : il ouvre directement la vidéo de ce panneau.

Ce qu'il faut savoir :

- **Peu d'internet** : une vidéo (environ 1 Mo) n'est téléchargée que si on touche « Regarder », et une seule fois. Elle est gardée sur l'appareil dans une copie à part (`sig-ci-tuto`) et marche ensuite sans connexion. Une mise à jour de l'application ne l'efface pas. « Tout garder » les télécharge toutes (12,4 Mo), « Effacer » rend la place.
- **Les étapes écrites** sont sous chaque vidéo : elles marchent sans connexion et sans le son.
- Une vidéo coupée, ou remplacée par la page d'un wifi, n'est jamais gardée : on vérifie qu'elle est entière et que c'est bien une vidéo.
- **Pour changer une vidéo** : mettre le nouveau fichier dans `tuto/` (MP4, H.264 et AAC), puis écrire dans `js/tuto.js` sa durée, son poids et le début de son empreinte SHA-256. Ne jamais y montrer de vraies données : dans ces vidéos, le compte, les points et les noms sont inventés.
- Crédits : cartes © les contributeurs d'OpenStreetMap et © OpenTopoMap (CC-BY-SA) ; images satellite EOxCloudless 2016 et 2025, EOX IT Services GmbH (données Copernicus Sentinel modifiées, CC BY-NC-SA 4.0 : pas d'usage commercial) ; voix de synthèse [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (licence Apache 2.0), corpus SIWIS (CC BY 4.0) ; dessins et musique faits pour IGTMAPSIG.

Depuis cette version, sur un téléphone couché, les boutons de droite se rangent en deux colonnes : avant, les derniers passaient sous « Exporter » ou sous l'écran.

## La clé Esri (version 3.10)

Esri demande une clé pour afficher son fond World Imagery dans une application comme IGTMAPSIG. Elle est dans `js/cle-esri.js`.

- Elle a été créée avec le compte gratuit ArcGIS Location Platform d’IGTMAPSIG, seulement pour les fonds de carte. Une clé de ce type est faite pour être écrite dans une page web : tout le monde peut la lire. Ses réglages la limitent au site d’IGTMAPSIG (« Référents » : `https://serikevin07-glitch.github.io`), mais Esri ne vérifie pas ce réglage pour le fond Satellite (essai du 16 décembre 2026 depuis un autre site : accepté). Un autre site pourrait donc s'en servir ; le risque reste limité (voir le point suivant).
- Le compte gratuit donne 2 millions de morceaux de carte (tuiles) par mois. Le paiement à l'usage est désactivé : au-delà, le fond s'arrête jusqu'au mois suivant, rien n'est jamais payé.
- Une clé dure au plus 1 an : **la clé actuelle expire le 17 novembre 2027**. Si Esri la refuse (expirée, supprimée…), le fond Satellite montre à la place les images Sentinel-2 de 2025 (moins nettes) et un message le dit.
- **Pour la remplacer** : créer une nouvelle clé sur [location.arcgis.com](https://location.arcgis.com/), la coller entre les deux apostrophes de `js/cle-esri.js`, puis publier une nouvelle version (voir « Publier une modification ») : le téléphone garde une copie des fichiers, il ne prend la nouvelle clé qu'avec un nouveau numéro de version.
- Ne jamais mettre dans ce fichier (ni ailleurs dans le dépôt) un mot de passe ou une clé secrète : seulement cette clé publique.
- Esri demande que « Powered by Esri » ne soit jamais caché : depuis la version 3.11, les boutons et les panneaux du bas (« Ma position », « Exporter », dessin, analyse, parcours) se placent toujours au-dessus des mentions des sources, même quand elles prennent plusieurs lignes sur un téléphone.

## Les mises à jour et le mode sans connexion

Le téléphone garde une copie complète de l'application (service worker `sw.js`). À chaque ouverture :

- si la page arrive d'internet en moins de 6 secondes, c'est la dernière version publiée ;
- sinon (pas de connexion, ou connexion trop lente), c'est la version gardée sur le téléphone ;
- dans les deux cas, tous les fichiers de la page sont de la même version : jamais une ancienne page avec de nouveaux fichiers ;
- une nouvelle version se télécharge en arrière-plan, et sert dès l'ouverture suivante ;
- le fond Plan déjà regardé est gardé à part (voir « La carte sans connexion ») : une mise à jour ne l'efface pas.

Si une page et ses fichiers ne sont quand même pas de la même version, le message « Mise à jour en cours… » s'affiche et l'application redémarre toute seule quand la nouvelle version est prête. Si ça recommence dans les 2 minutes, le message demande de vérifier la connexion, puis de fermer et rouvrir l'application.

## Publier une modification

1. Augmenter `VERSION_APP` dans `js/carte.js`.
2. Dans `index.html`, mettre le même numéro dans `VERSION_PAGE` et après chaque `?v=` (par exemple `js/app.js?v=3.5`).
3. Dans `sw.js`, mettre le même numéro dans `APP` (par exemple `3.5`). Si un nouveau fichier est ajouté, l'ajouter aussi à la liste `FICHIERS`.
4. Dans GitHub Desktop : écrire un résumé, cliquer sur **Commit to main**, puis sur **Push origin**.
