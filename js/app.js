// SIG CI : les éléments collectés (points, lignes, zones), le formulaire, les couleurs, le GPS et l'export.
// A besoin de carte.js, mesures.js et db.js, chargés avant lui.

const $ = id => document.getElementById(id);

// ---------- Les trois couches, à afficher ou masquer dans le menu des couches ----------
const couchePoints = L.layerGroup().addTo(map);
const coucheLignes = L.layerGroup().addTo(map);
const coucheZones = L.layerGroup().addTo(map);
controleCouches.addOverlay(couchePoints, 'Points');
controleCouches.addOverlay(coucheLignes, 'Lignes');
controleCouches.addOverlay(coucheZones, 'Zones');
const coucheDe = {point: couchePoints, ligne: coucheLignes, zone: coucheZones};

// Les lignes et les zones sont dessinées avec une marge de 12 pixels autour du trait,
// pour qu'on puisse les toucher facilement avec le doigt.
const renduVecteurs = L.canvas({tolerance: 12});

// ---------- La couleur de chaque couche (gardée sur l'appareil) ----------
const COULEURS_DEFAUT = {points: '#1a73e8', lignes: '#e8710a', zones: '#188038'};
let couleurs = {...COULEURS_DEFAUT};
try {
  const gardees = JSON.parse(localStorage.getItem('couleurs') || '{}');
  for (const k in COULEURS_DEFAUT) if (/^#[0-9a-f]{6}$/i.test(gardees[k])) couleurs[k] = gardees[k];
} catch (e) {}

// L'épingle d'un point, dessinée dans la couleur choisie.
function iconePoint(couleur) {
  return L.divIcon({
    className: 'epingle',
    html: '<svg width="27" height="42" viewBox="-1 -1 27 42"><path d="M12.5 0C5.6 0 0 5.6 0 12.5 0 21.9 12.5 40 12.5 40S25 21.9 25 12.5C25 5.6 19.4 0 12.5 0z" fill="' +
      couleur + '" stroke="#fff" stroke-width="1.5"/><circle cx="12.5" cy="12.5" r="4.5" fill="#fff"/></svg>',
    iconSize: [27, 42], iconAnchor: [13.5, 41]
  });
}

const CATEGORIES = {
  point: ['École', 'Marché', "Point d'eau", 'Centre de santé', 'Lieu de culte', 'Autre'],
  ligne: ['Route', 'Piste', 'Rivière', 'Trajet', 'Limite', 'Autre'],
  zone: ['Champ', 'Quartier', 'Forêt', 'Zone inondable', "Plan d'eau", 'Autre']
};
const TITRES = {point: 'Nouveau point', ligne: 'Nouvelle ligne', zone: 'Nouvelle zone'};
const TITRES_MODIF = {point: 'Modifier le point', ligne: 'Modifier la ligne', zone: 'Modifier la zone'};
const EXEMPLES = {point: 'Ex : Marché central', ligne: 'Ex : Route de Bouaké', zone: 'Ex : Champ de cacao'};

// La base s'appelle « points » depuis la première version, mais elle garde aussi les lignes et les zones.
// Un élément sans type est un point d'une ancienne version.
// tousLesElements : tout ce qui est collecté ; elements : seulement le projet ouvert (ce que montrent la carte,
// la table, les analyses, les cartes thématiques, la mise en page et l'export). Les projets sont gérés par projets.js.
let tousLesElements = [], elements = [], enCours = null, cercle = null, photoEnCours = '';
let projets = [], projetActif = 1;
const typeDe = el => el.type || 'point';
const projetDe = el => el.projet || 1; // un élément d'avant la version 2.6 est dans le premier projet
const filtrerProjet = () => { elements = tousLesElements.filter(el => projetDe(el) === projetActif); };
const nomProjetActif = () => { const p = projets.find(x => x.id === projetActif); return p ? p.nom : ''; };

// ---------- Afficher les éléments ----------
function esc(t) {
  return String(t || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
const pluriel = (n, mot) => n + ' ' + mot + (n > 1 ? 's' : ''); // « 0 point », « 1 point », « 2 points »
function htmlBulle(el) {
  let html = '<b>' + esc(el.nom) + '</b><br>' + esc(el.cat);
  const region = typeof regionDeElement === 'function' ? regionDeElement(el) : null; // dans regions.js
  if (region) html += '<br>Région : ' + esc(texteRegion(region));
  const dep = typeof departementDeElement === 'function' ? departementDeElement(el) : null; // dans regions.js
  if (dep) html += '<br>Département : ' + esc(dep.nom);
  if (el.desc) html += '<br>' + esc(el.desc);
  if (typeof htmlReponses === 'function') html += htmlReponses(el); // les réponses aux questions du projet (formulaires.js)
  if (typeDe(el) === 'ligne') html += '<br>Longueur : ' + texteLongueur(el.longueur);
  if (typeDe(el) === 'zone') html += '<br>Surface : ' + texteSurface(el.surface) + '<br>Périmètre : ' + texteLongueur(el.perimetre);
  html += '<br><small>' + esc(el.date) + (el.modifie ? ' · modifié le ' + esc(el.modifie) : '') + '</small>';
  if (el.photo && String(el.photo).startsWith('data:image/')) html += '<br><img class="popup-photo" src="' + esc(el.photo) + '">';
  if (typeof htmlAnalyses === 'function') html += htmlAnalyses(el); // dans analyses.js
  // Avec plusieurs projets : la liste pour ranger l'élément dans un autre projet (deplacerElement est dans projets.js).
  if (projets.length > 1) html += '<br><label class="bulle-projet">Projet : <select onchange="deplacerElement(' + Number(el.id) + ', this.value)">' +
    projets.map(p => '<option value="' + Number(p.id) + '"' + (p.id === projetDe(el) ? ' selected' : '') + '>' + esc(p.nom) + '</option>').join('') + '</select></label>';
  html += '<br><button onclick="modifierElement(' + Number(el.id) + ')">✏️ Modifier</button> <button onclick="supprimer(' + Number(el.id) + ')">Supprimer</button>';
  return html;
}
// La bulle d'information : au-dessus de l'épingle pour un point, là où on a touché pour une ligne ou une zone.
function ouvrirBulle(el, latlng) {
  const point = typeDe(el) === 'point';
  L.popup({offset: point ? L.point(0, -27) : L.point(0, 7)})
    .setLatLng(point ? [el.lat, el.lng] : latlng)
    .setContent(htmlBulle(el))
    .openOn(map);
}
function afficher() {
  Object.values(coucheDe).forEach(c => c.clearLayers());
  elements.forEach(el => {
    const type = typeDe(el);
    const calque = type === 'ligne'
      ? L.polyline(el.coords, {renderer: renduVecteurs, color: couleurs.lignes, weight: 4, bubblingMouseEvents: false})
      : type === 'zone'
      ? L.polygon(el.coords, {renderer: renduVecteurs, color: couleurs.zones, weight: 2, fillOpacity: 0.25, bubblingMouseEvents: false})
      : L.marker([el.lat, el.lng], {icon: iconePoint(couleurs.points)});
    calque.on('click', e => clicElement(el, e)); // clicElement est dans dessin.js
    calque.addTo(coucheDe[type]);
  });
  map.fire('elementschange'); // prévient regions.js : les comptages par région sont à refaire
}
async function supprimer(id) {
  if (!confirm('Supprimer cet élément ?')) return;
  try { await DB.supprimer(id); }
  catch (e) { alert('Suppression impossible : ' + e.message); return; }
  tousLesElements = tousLesElements.filter(el => el.id !== id);
  filtrerProjet();
  map.closePopup();
  afficher();
}

// ---------- Le choix des couleurs (bouton 🎨 en haut à droite) ----------
const ControleCouleurs = L.Control.extend({
  options: {position: 'topright'},
  onAdd() {
    const div = L.DomUtil.create('div', 'leaflet-bar controle-couleurs');
    div.innerHTML = '<a href="#" id="btn-couleurs" title="Couleurs des couches" role="button">🎨</a>' +
      '<div id="panneau-couleurs">' +
      '<label>Points <input type="color" id="couleur-points"></label>' +
      '<label>Lignes <input type="color" id="couleur-lignes"></label>' +
      '<label>Zones <input type="color" id="couleur-zones"></label></div>';
    L.DomEvent.disableClickPropagation(div);
    return div;
  }
});
new ControleCouleurs().addTo(map);
$('btn-couleurs').onclick = e => { e.preventDefault(); $('panneau-couleurs').classList.toggle('ouvert'); };
Object.keys(COULEURS_DEFAUT).forEach(k => {
  const champ = $('couleur-' + k);
  champ.value = couleurs[k];
  champ.oninput = () => {
    couleurs[k] = champ.value;
    try { localStorage.setItem('couleurs', JSON.stringify(couleurs)); } catch (e) {}
    afficher();
    dessinerBrouillon(); // dans dessin.js : le tracé en cours prend aussi la nouvelle couleur
  };
});

// ---------- Le formulaire ----------
// type : 'point', 'ligne' ou 'zone' ; geom : une position (point) ou la liste des sommets ;
// el : l'élément à modifier (bouton « ✏️ Modifier » de sa bulle), ou rien pour un nouvel élément.
// Les questions du projet (formulaires.js) s'ajoutent sous la description.
function ouvrirFormulaire(type, geom, el) {
  const projet = el ? projetDe(el) : projetActif;
  const questions = typeof questionsDuProjet === 'function' ? questionsDuProjet(type, projet) : [];
  enCours = {type, geom, el: el || null, projet, questions};
  photoEnCours = el && String(el.photo || '').startsWith('data:image/') ? el.photo : '';
  $('titre-form').textContent = el ? TITRES_MODIF[type] : TITRES[type];
  // Une catégorie qui n'est plus dans la liste reste proposée à l'élément qui l'a.
  const cats = CATEGORIES[type].concat(el && el.cat && !CATEGORIES[type].includes(el.cat) ? [el.cat] : []);
  $('cat').innerHTML = cats.map(c => '<option>' + esc(c) + '</option>').join('');
  if (type === 'point') $('coords').textContent = 'Lat ' + geom.lat.toFixed(5) + ' , Lng ' + geom.lng.toFixed(5);
  else if (type === 'ligne') $('coords').textContent = 'Longueur : ' + texteLongueur(longueurM(geom));
  else $('coords').textContent = 'Surface : ' + texteSurface(surfaceM2(geom)) + ' · Périmètre : ' + texteLongueur(perimetreM(geom));
  const region = typeof regionDeElement === 'function' ? regionDeElement(type === 'point' ? {lat: geom.lat, lng: geom.lng} : {coords: geom}) : null;
  if (region) $('coords').textContent += ' · Région : ' + texteRegion(region);
  const dep = typeof departementDeElement === 'function' ? departementDeElement(type === 'point' ? {lat: geom.lat, lng: geom.lng} : {coords: geom}) : null;
  if (dep) $('coords').textContent += ' · Département : ' + dep.nom;
  $('nom').value = el ? el.nom || '' : ''; $('nom').placeholder = EXEMPLES[type];
  if (el && el.cat) $('cat').value = el.cat;
  $('desc').value = el ? el.desc || '' : ''; $('photo').value = '';
  montrerPhoto();
  $('questions-form').innerHTML = questions.length ? htmlChampsQuestions(questions, el && el.reponses) : '';
  $('form').style.display = 'block';
  $('form').scrollTop = 0;
}
// Le bouton « ✏️ Modifier » de la bulle : le formulaire s'ouvre avec ce qui est déjà écrit.
// On peut changer le nom, la catégorie, la description, la photo et les réponses ; la position ne change pas.
function modifierElement(id) {
  const el = tousLesElements.find(x => x.id === id);
  if (!el) return;
  map.closePopup();
  const type = typeDe(el);
  ouvrirFormulaire(type, type === 'point' ? {lat: el.lat, lng: el.lng} : el.coords, el);
}
// L'aperçu de la photo, et le bouton pour la retirer
function montrerPhoto() {
  if (photoEnCours) $('apercu').src = photoEnCours;
  $('apercu').style.display = photoEnCours ? 'block' : 'none';
  $('retirer-photo').style.display = photoEnCours ? 'inline-block' : 'none';
}
$('retirer-photo').onclick = () => { photoEnCours = ''; $('photo').value = ''; montrerPhoto(); };
$('photo').onchange = () => {
  const fichier = $('photo').files[0];
  if (!fichier) return;
  const img = new Image();
  img.onload = () => {
    // On réduit la photo à 800 pixels maximum pour économiser de la place.
    const r = Math.min(1, 800 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    photoEnCours = c.toDataURL('image/jpeg', 0.6);
    montrerPhoto();
    URL.revokeObjectURL(img.src);
  };
  img.onerror = () => alert('Impossible de lire cette photo.');
  img.src = URL.createObjectURL(fichier);
};
$('annuler').onclick = () => {
  $('form').style.display = 'none';
  if (enCours && !enCours.el && enCours.type !== 'point') choisirMode('point'); // choisirMode est dans dessin.js
};
$('enregistrer').onclick = async () => {
  const nom = $('nom').value.trim();
  if (!nom) { alert('Donne un nom à cet élément.'); return; }
  const {type, geom, el: ancien, projet, questions} = enCours;
  const reponses = questions.length ? reponsesDuFormulaire(questions) : {}; // dans formulaires.js
  if (!reponses) return; // une question obligatoire sans réponse, ou un nombre mal écrit : le formulaire reste ouvert
  const champs = {nom, cat: $('cat').value, desc: $('desc').value.trim(), photo: photoEnCours};
  if (ancien) { enregistrerModification(ancien, champs, reponses, questions); return; }
  const el = {type, ...champs, reponses, date: new Date().toLocaleString('fr-FR'), projet};
  if (type === 'point') { el.lat = geom.lat; el.lng = geom.lng; }
  else {
    el.coords = geom;
    if (type === 'ligne') el.longueur = longueurM(geom);
    else { el.surface = surfaceM2(geom); el.perimetre = perimetreM(geom); }
  }
  $('enregistrer').disabled = true;
  try { el.id = await DB.ajouter(el); }
  catch (e) { alert("Impossible d'enregistrer : " + e.message); return; }
  finally { $('enregistrer').disabled = false; }
  tousLesElements.push(el);
  filtrerProjet();
  // Si la couche de ce type était masquée, on la réaffiche pour voir le nouvel élément.
  if (!map.hasLayer(coucheDe[type])) map.addLayer(coucheDe[type]);
  afficher();
  $('form').style.display = 'none';
  if (type !== 'point') choisirMode('point');
};
// Un élément modifié : sa date de collecte ne change pas, la date de la modification est ajoutée.
// Les réponses aux questions du formulaire sont remplacées ; les autres (question supprimée depuis) sont gardées.
async function enregistrerModification(ancien, champs, reponses, questions) {
  const gardees = {...(ancien.reponses || {})};
  questions.forEach(q => { delete gardees[q.id]; });
  const modifie = {...ancien, ...champs, reponses: {...gardees, ...reponses}, modifie: new Date().toLocaleString('fr-FR')};
  $('enregistrer').disabled = true;
  try { await DB.modifier(modifie); }
  catch (e) { alert("Impossible d'enregistrer : " + e.message); return; }
  finally { $('enregistrer').disabled = false; }
  Object.assign(ancien, modifie);
  afficher();
  $('form').style.display = 'none';
  // La bulle se rouvre, avec ce qui vient d'être changé.
  const type = typeDe(ancien);
  ouvrirBulle(ancien, type === 'ligne' ? ancien.coords[Math.floor(ancien.coords.length / 2)] : centreDe(ancien)); // centreDe est dans regions.js
}

// ---------- GPS ----------
$('gps').onclick = () => map.locate({setView: true, maxZoom: 17, enableHighAccuracy: true});
map.on('locationfound', e => {
  if (cercle) map.removeLayer(cercle);
  cercle = L.circle(e.latlng, {radius: e.accuracy, interactive: false}).addTo(map);
  ouvrirFormulaire('point', e.latlng);
});
map.on('locationerror', e => alert('Position impossible : ' + e.message));

// ---------- Export GeoJSON (points, lignes et zones du projet ouvert) ----------
$('export').onclick = () => {
  if (!elements.length) { alert('Rien à exporter pour le moment dans le projet « ' + nomProjetActif() + ' ».'); return; }
  const lngLat = c => [c[1], c[0]]; // le GeoJSON met la longitude en premier
  const geo = {type: 'FeatureCollection', features: elements.map(el => {
    const type = typeDe(el);
    const geometry = type === 'point' ? {type: 'Point', coordinates: [el.lng, el.lat]}
      : type === 'ligne' ? {type: 'LineString', coordinates: el.coords.map(lngLat)}
      : {type: 'Polygon', coordinates: [[...el.coords, el.coords[0]].map(lngLat)]};
    // Les réponses aux questions du projet viennent après la description, une propriété par question (formulaires.js).
    const properties = {type, nom: el.nom, categorie: el.cat, description: el.desc};
    if (typeof proprietesReponses === 'function') Object.assign(properties, proprietesReponses(el));
    Object.assign(properties, {date: el.date, projet: nomProjetActif(), photo: el.photo || ''});
    if (el.modifie) properties.modifie = el.modifie;
    if (type === 'ligne') properties.longueur_m = Math.round(el.longueur);
    if (type === 'zone') { properties.surface_m2 = Math.round(el.surface); properties.perimetre_m = Math.round(el.perimetre); }
    const region = typeof regionDeElement === 'function' ? regionDeElement(el) : null;
    if (region) { properties.region = region.nom; properties.district = region.district; }
    const dep = typeof departementDeElement === 'function' ? departementDeElement(el) : null;
    if (dep) properties.departement = dep.nom;
    return {type: 'Feature', geometry, properties};
  })};
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(geo, null, 2)], {type: 'application/geo+json'}));
  // Le nom du fichier dit de quel projet il vient : « sig-ci-marche-de-bouake.geojson »
  const nomFichier = nomProjetActif().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  a.download = 'sig-ci-' + (nomFichier || 'projet') + '.geojson';
  a.click();
};

// ---------- Démarrage ----------
async function demarrer() {
  // Une seule fois : récupérer les points de la toute première version (rangés dans localStorage).
  try {
    if (!localStorage.getItem('points-migres')) {
      const anciens = JSON.parse(localStorage.getItem('points') || '[]');
      if (anciens.length) await DB.importer(anciens);
      localStorage.setItem('points-migres', 'oui');
    }
  } catch (e) { console.warn('Récupération des anciens points impossible :', e); }
  // Les projets : au premier lancement de la version 2.6, un premier projet « Mon projet » reçoit tout ce qui existe déjà.
  try {
    projets = await DB.projets();
    if (!projets.length) {
      const premier = {id: 1, nom: 'Mon projet', date: new Date().toLocaleString('fr-FR')};
      await DB.modifierProjet(premier);
      projets = [premier];
    }
  } catch (e) {
    console.warn('Projets indisponibles :', e);
    projets = [{id: 1, nom: 'Mon projet'}];
  }
  let garde = null;
  try { garde = Number(localStorage.getItem('projet-actif')); } catch (e) {}
  projetActif = projets.some(p => p.id === garde) ? garde : projets[0].id;
  map.fire('projetschange'); // prévient projets.js : le nom du projet ouvert s'affiche tout de suite
  try { tousLesElements = await DB.tous(); }
  catch (e) { alert('Impossible de lire tes données : ' + e.message); }
  filtrerProjet();
  afficher();
  // Demande au navigateur de ne jamais effacer ces données tout seul.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}
demarrer();
