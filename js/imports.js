// IGTMAPSIG : importer ses propres fichiers : un GeoJSON (par exemple exporté de QGIS ou de KoboToolbox),
// ou un tableau CSV (par exemple enregistré depuis Excel) avec une colonne latitude et une colonne longitude.
// Chaque fichier devient une couche violette du menu des couches, gardée sur le téléphone.
// A besoin de carte.js, mesures.js, db.js, app.js et regions.js, chargés avant lui.

const VIOLET = '#8e24aa';
const couchesImportees = new Map(); // numéro du fichier → sa couche sur la carte

// ---------- Le bouton 📂, sous le bouton 🎨 ----------
const ControleImport = L.Control.extend({
  options: {position: 'topright'},
  onAdd() {
    const div = L.DomUtil.create('div', 'leaflet-bar controle-import');
    // Pas de filtre « accept » : sur Android, il rend parfois les fichiers .geojson impossibles à choisir.
    div.innerHTML = '<a href="#" id="btn-import" title="Importer un fichier GeoJSON ou CSV" role="button">📂</a>' +
      '<input type="file" id="fichier-import" hidden>';
    L.DomEvent.disableClickPropagation(div);
    return div;
  }
});
new ControleImport().addTo(map);
$('btn-import').onclick = e => { e.preventDefault(); $('fichier-import').click(); };
$('fichier-import').onchange = () => {
  const fichier = $('fichier-import').files[0];
  $('fichier-import').value = '';
  if (fichier) importerFichier(fichier);
};

// Les formats qu'on reconnaît mais qu'on ne sait pas lire, avec le conseil pour les convertir.
const CONSEILS = {
  xlsx: 'Dans Excel, enregistre ton tableau au format CSV (Fichier > Enregistrer sous > CSV), puis importe le fichier CSV.',
  shp: 'Dans QGIS, exporte la couche au format GeoJSON (clic droit sur la couche > Exporter > Sauvegarder les entités sous).',
  kml: 'Les fichiers KML et GPX ne sont pas encore pris en charge : dans QGIS, ouvre-le puis exporte-le au format GeoJSON.'
};
const FORMATS = {xlsx: 'xlsx', xls: 'xlsx', ods: 'xlsx', shp: 'shp', shx: 'shp', dbf: 'shp', zip: 'shp', kml: 'kml', kmz: 'kml', gpx: 'kml'};

async function importerFichier(fichier) {
  const extension = (fichier.name.split('.').pop() || '').toLowerCase();
  if (FORMATS[extension]) { alert('Import impossible : ' + CONSEILS[FORMATS[extension]]); return; }
  if (fichier.size > 30e6) { alert('Import impossible : ce fichier est trop gros pour le téléphone (plus de 30 Mo).'); return; }
  try {
    const texte = await lireTexte(fichier);
    const debut = texte.trimStart()[0];
    const {geojson, ignores} = debut === '{' || debut === '[' ? lireGeoJSON(texte) : lireCSV(texte);
    if (!geojson.features.length) throw new Error("aucun élément avec des coordonnées n'a été trouvé.");
    verifierDegres(geojson);
    const imp = {nom: fichier.name, date: new Date().toLocaleString('fr-FR'), geojson};
    const couche = creerCouche(imp); // avant l'enregistrement : vérifie aussi que la carte sait dessiner le fichier
    imp.id = await DB.ajouterImport(imp);
    montrerCouche(imp, couche);
    if (couche.getBounds().isValid()) map.fitBounds(couche.getBounds(), {padding: [30, 30], maxZoom: 16});
    let message = '« ' + fichier.name + ' » importé : ' + pluriel(geojson.features.length, 'élément') + '.';
    if (ignores) message += '\n' + pluriel(ignores, 'élément') + ' sans coordonnées valables ' + (ignores > 1 ? 'ont été ignorés.' : 'a été ignoré.');
    if (regions.length && !geojson.features.some(f => { const c = premierPoint(f.geometry); return c && regionA(c[1], c[0]); })) {
      message += "\nAttention : aucun élément n'est en Côte d'Ivoire. Si c'est une erreur, vérifie que la latitude et la longitude ne sont pas inversées.";
    }
    message += '\nPour voir les informations d\'un élément : mode Info, puis touche-le.';
    alert(message);
  } catch (e) {
    alert('Import impossible : ' + e.message);
  }
}

// ---------- Lire les fichiers ----------
// Le texte du fichier : en UTF-8, ou sinon dans l'ancien format d'Excel sous Windows (accents).
async function lireTexte(fichier) {
  const octets = await fichier.arrayBuffer();
  try { return new TextDecoder('utf-8', {fatal: true}).decode(octets); }
  catch (e) { return new TextDecoder('windows-1252').decode(octets); }
}

function lireGeoJSON(texte) {
  let g;
  try { g = JSON.parse(texte); } catch (e) { throw new Error("ce n'est pas un fichier GeoJSON valide."); }
  let liste;
  if (g && g.type === 'FeatureCollection' && Array.isArray(g.features)) liste = g.features;
  else if (g && g.type === 'Feature') liste = [g];
  else if (g && g.type && (g.coordinates || g.geometries)) liste = [{type: 'Feature', properties: {}, geometry: g}];
  else throw new Error("ce n'est pas un fichier GeoJSON valide.");
  const features = liste.filter(f => f && f.geometry && f.geometry.type);
  return {geojson: {type: 'FeatureCollection', features}, ignores: liste.length - features.length};
}

// Un tableau CSV : une ligne de titres, puis une ligne par lieu.
// Séparateur « ; » (Excel en français), « , » ou tabulation ; nombres avec une virgule ou un point.
function lireCSV(texte) {
  texte = texte.replace(/\r\n?/g, '\n'); // fins de ligne de Windows ou de Mac
  const fin = texte.indexOf('\n'), premiere = fin < 0 ? texte : texte.slice(0, fin);
  const sep = [';', ',', '\t'].map(s => [s, premiere.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const lignes = tableauCSV(texte, sep);
  if (lignes.length < 2) throw new Error('le tableau est vide.');
  const titres = lignes[0].map(t => t.trim());
  const iLat = trouverColonne(titres, ['lat', 'latitude', 'y'], 'latitude');
  const iLng = trouverColonne(titres, ['lon', 'lng', 'long', 'longitude', 'x'], 'longitude');
  if (iLat < 0 || iLng < 0) throw new Error('il faut une colonne « latitude » et une colonne « longitude » (la première ligne du tableau donne le nom des colonnes).');
  let ignores = 0, horsLimites = 0;
  const features = [];
  lignes.slice(1).forEach(v => {
    const lat = nombre(v[iLat]), lng = nombre(v[iLng]);
    if (isNaN(lat) || isNaN(lng)) { ignores++; return; }
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) { ignores++; horsLimites++; return; }
    const properties = {};
    titres.forEach((t, i) => { if (i !== iLat && i !== iLng && t) properties[t] = (v[i] || '').trim(); });
    features.push({type: 'Feature', properties, geometry: {type: 'Point', coordinates: [lng, lat]}});
  });
  if (!features.length && horsLimites) throw new Error(MESSAGE_DEGRES);
  return {geojson: {type: 'FeatureCollection', features}, ignores};
}
// Découpe le tableau en lignes et en cases, en respectant les guillemets ("Marché, Bouaké").
function tableauCSV(texte, sep) {
  const lignes = [[]];
  let cur = '', guillemets = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (guillemets) {
      if (c === '"' && texte[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') guillemets = false;
      else cur += c;
    } else if (c === '"') guillemets = true;
    else if (c === sep) { lignes[lignes.length - 1].push(cur); cur = ''; }
    else if (c === '\n') {
      lignes[lignes.length - 1].push(cur); cur = '';
      lignes.push([]);
    } else cur += c;
  }
  lignes[lignes.length - 1].push(cur);
  return lignes.filter(l => l.some(v => v.trim()));
}
// Le nom d'une colonne sans accents, majuscules, espaces ni signes : « Latitude (°) » → « latitude ».
const simplifier = t => String(t).toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
function trouverColonne(titres, noms, fin) {
  const simples = titres.map(simplifier);
  const i = simples.findIndex(t => noms.includes(t));
  return i >= 0 ? i : simples.findIndex(t => t.endsWith(fin)); // par exemple « _gps_latitude » (KoboToolbox)
}
// Un nombre écrit « 5,3612 » ou « 5.3612 ». Le reste (case vide, 5°21'N...) ne compte pas.
function nombre(v) {
  const s = String(v === undefined ? '' : v).trim().replace(',', '.');
  return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(s) ? parseFloat(s) : NaN;
}
// Les coordonnées doivent être en degrés (WGS84), comme celles du GPS.
const MESSAGE_DEGRES = 'les coordonnées ne sont pas en degrés (latitude et longitude). Dans QGIS, exporte la couche avec le SCR « EPSG:4326 - WGS 84 ».';
function verifierDegres(g) {
  let bon = true;
  const voir = c => {
    if (!Array.isArray(c)) return;
    if (typeof c[0] === 'number') { if (!(Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90)) bon = false; }
    else c.forEach(voir);
  };
  const geometries = g => g.type === 'GeometryCollection' ? (g.geometries || []).flatMap(geometries) : [g];
  g.features.forEach(f => geometries(f.geometry).forEach(x => voir(x.coordinates)));
  if (!bon) throw new Error(MESSAGE_DEGRES);
}
function premierPoint(g) { // [longitude, latitude] du premier sommet
  let c = g.type === 'GeometryCollection' ? ((g.geometries || [])[0] || {}).coordinates : g.coordinates;
  while (Array.isArray(c) && Array.isArray(c[0])) c = c[0];
  return Array.isArray(c) && typeof c[0] === 'number' ? c : null;
}

// ---------- Afficher un fichier importé ----------
function creerCouche(imp) {
  const options = {renderer: renduVecteurs, bubblingMouseEvents: false}; // renduVecteurs est dans app.js
  const couche = L.geoJSON(imp.geojson, {
    ...options,
    // Les points : des ronds violets bordés de blanc ; les lignes et les zones : un trait violet.
    style: f => /Point/.test(f.geometry.type) ? {radius: 7, color: '#fff', weight: 2, fillColor: VIOLET, fillOpacity: 0.9}
      : {color: VIOLET, weight: 3, fillOpacity: 0.15},
    pointToLayer: (f, ll) => L.circleMarker(ll, options),
    // Un toucher : sa bulle en mode Info (sur le rond pour un point), sinon comme un toucher sur la carte (dessin.js).
    onEachFeature: (f, calque) => calque.on('click', e => toucherReference(e, ll => htmlImport(imp, f, ll), calque.getLatLng ? calque.getLatLng() : null, calque, couche))
  });
  return couche;
}
function montrerCouche(imp, couche) {
  couche.addTo(map).bringToBack(); // sous les points, lignes et zones collectés
  couchesImportees.set(imp.id, couche);
  controleCouches.addOverlay(couche, '📂 ' + esc(imp.nom));
}
// Quand on la réaffiche depuis le menu des couches, la couche repasse sous les éléments collectés.
map.on('overlayadd', e => { if ([...couchesImportees.values()].includes(e.layer)) e.layer.bringToBack(); });

// La bulle d'un élément importé (en mode Info) : son nom, sa longueur ou sa surface, ses informations.
function htmlImport(imp, f, latlng) {
  const infos = Object.entries(f.properties || {}).filter(([k, v]) => v !== null && v !== '' && typeof v !== 'object');
  const nom = infos.find(([k]) => ['nom', 'name', 'libelle'].includes(simplifier(k)));
  let html = '<b>' + esc(nom ? String(nom[1]) : imp.nom) + '</b><br><small>Fichier importé : ' + esc(imp.nom) + '</small>';
  const m = mesuresGeometrie(f.geometry);
  if (m.longueur) html += '<br>Longueur : ' + texteLongueur(m.longueur);
  if (m.surface) html += '<br>Surface : ' + texteSurface(m.surface);
  if (infos.length) html += '<table class="attributs">' + infos.slice(0, 15).map(([k, v]) =>
    '<tr><td>' + esc(k) + '</td><td>' + esc(String(v)) + '</td></tr>').join('') + '</table>';
  if (infos.length > 15) html += '<small>Et ' + pluriel(infos.length - 15, 'autre information') + '.</small>';
  return html + htmlIci(latlng) + // dans regions.js
    Guide.bouton(latlng.lat, latlng.lng, /Point/.test(f.geometry.type) ? nom ? String(nom[1]) : imp.nom : '') + // version 3.33, dans guide.js
    '<div class="bouton-bulle"><button onclick="retirerImport(' + Number(imp.id) + ')">Retirer ce fichier</button></div>';
}
// Longueur des lignes et surface des zones (en GeoJSON, la longitude vient en premier).
function mesuresGeometrie(g) {
  const ll = anneau => anneau.map(c => [c[1], c[0]]);
  const surface = p => surfaceM2(ll(p[0])) - p.slice(1).reduce((s, trou) => s + surfaceM2(ll(trou)), 0);
  const m = {longueur: 0, surface: 0};
  if (g.type === 'LineString') m.longueur = longueurM(ll(g.coordinates));
  if (g.type === 'MultiLineString') g.coordinates.forEach(l => { m.longueur += longueurM(ll(l)); });
  if (g.type === 'Polygon') m.surface = surface(g.coordinates);
  if (g.type === 'MultiPolygon') g.coordinates.forEach(p => { m.surface += surface(p); });
  return m;
}
async function retirerImport(id) {
  if (!confirm('Retirer ce fichier importé de la carte ?')) return;
  try { await DB.supprimerImport(id); }
  catch (e) { alert('Impossible de retirer le fichier : ' + e.message); return; }
  const couche = couchesImportees.get(id);
  if (couche) { map.removeLayer(couche); controleCouches.removeLayer(couche); couchesImportees.delete(id); }
  map.closePopup();
}

// Au démarrage : réafficher les fichiers déjà importés.
DB.imports().then(liste => liste.forEach(imp => {
  try { montrerCouche(imp, creerCouche(imp)); } catch (e) { console.warn('Fichier importé illisible :', imp.nom, e); }
})).catch(e => console.warn('Fichiers importés illisibles :', e));
