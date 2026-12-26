// IGTMAPSIG : les couches thématiques : les cours d'eau et les lacs, et les bassins versants.
// Cours d'eau : © contributeurs OpenStreetMap (licence ODbL), simplifiés pour rester légers sur le téléphone.
// Bassins versants : HydroBASINS (HydroSHEDS, Lehner et Grill 2013), niveau 8, simplifiés à 500 m près.
// A besoin de carte.js, mesures.js, app.js et regions.js, chargés avant lui.

const SOURCE_EAU = 'Cours d\'eau © <a href="https://www.openstreetmap.org/copyright">contributeurs OpenStreetMap</a>';
const BLEU_EAU = '#1565c0';
const coucheEau = L.geoJSON(null, {
  renderer: renduVecteurs, bubblingMouseEvents: false, attribution: SOURCE_EAU, // renduVecteurs est dans app.js
  style: f => f.geometry.type.endsWith('Polygon')
    ? {color: BLEU_EAU, weight: 1, fillColor: '#64b5f6', fillOpacity: 0.7}
    : {color: BLEU_EAU, weight: f.properties.grand ? 3 : 1.5, opacity: 0.9},
  // Un toucher : sa bulle en mode Info, sinon comme un toucher sur la carte (dans dessin.js).
  onEachFeature: (f, calque) => calque.on('click', e => toucherReference(e, ll => htmlEau(f, ll), null, calque, coucheEau))
});
controleCouches.addOverlay(coucheEau, 'Cours d\'eau et lacs');

// La bulle d'un cours d'eau ou d'un lac (en mode Info).
function htmlEau(f, latlng) {
  const p = f.properties;
  let html = '<b>' + esc(p.nom) + '</b><br>' + esc(p.genre);
  if (p.longueur_km) html += '<br>Longueur du tracé (en orange) : ' + nombreFr(p.longueur_km, 0) + ' km';
  if (p.surface_km2) html += '<br>Surface du tracé (en orange) : ' + texteSurface(p.surface_km2 * 1e6);
  return html + "<br><small>Mesuré sur les tracés d'OpenStreetMap : les chiffres officiels peuvent être différents.</small>" + htmlIci(latlng) + // dans regions.js
    Guide.bouton(latlng.lat, latlng.lng, p.nom); // version 3.33, dans guide.js
}

// Le fichier n'est lu que la première fois qu'on coche la couche (il est déjà gardé pour fonctionner sans connexion).
let chargementEau = null;
map.on('overlayadd', e => {
  if (e.layer !== coucheEau) return;
  if (!chargementEau) chargementEau = lireDonnee('eau.geojson')
    .then(rep => { if (!rep.ok) throw new Error('erreur ' + rep.status); return rep.json(); })
    .then(g => coucheEau.addData(g))
    .catch(err => {
      chargementEau = null;
      console.warn('Cours d\'eau indisponibles :', err);
      map.removeLayer(coucheEau);
      alert('Les cours d\'eau ne sont pas encore sur ce téléphone. Ouvre l\'application une fois avec internet.');
    });
  chargementEau.then(() => { if (map.hasLayer(coucheEau)) coucheEau.bringToBack(); }); // sous tout le reste
});

// ---------- Les bassins versants ----------
// Un bassin versant : toutes les terres dont l'eau s'écoule vers le même fleuve, jusqu'à la mer.
// Les petits fleuves côtiers ont tous la même couleur ; en mode Info, la bulle donne le nom du bassin.
const SOURCE_BASSINS = 'Bassins versants © <a href="https://www.hydrosheds.org">HydroSHEDS</a>';
const COULEURS_BASSINS = {'Bandama': '#80b1d3', 'Sassandra': '#b3de69', 'Comoé': '#fdb462', 'Bassins côtiers': '#fccde5',
  'Niger': '#fb8072', 'Cavally': '#bc80bd', 'Volta': '#ffed6f', 'Cestos (Nuon)': '#d9d9d9'};
const familleBassin = p => p.genre === 'cotier' ? 'Bassins côtiers' : p.nom;
const coucheBassins = L.geoJSON(null, {pane: 'limites', interactive: false, attribution: SOURCE_BASSINS, // pane : voir regions.js
  style: f => ({color: '#555', weight: 1, fillColor: COULEURS_BASSINS[familleBassin(f.properties)], fillOpacity: 0.55})});
controleCouches.addOverlay(coucheBassins, 'Bassins versants');
let bassins = []; // les 16 bassins (ou morceaux de bassins) de la Côte d'Ivoire

// Le bassin versant d'un lieu, ou null. dansRegion et cadreDe sont dans regions.js.
function bassinA(lat, lng) {
  const b = bassins.find(f => dansRegion(lat, lng, f));
  return b ? b.properties : null;
}
// Par exemple « Sassandra (66 800 km² en Côte d'Ivoire, sur 75 300 km² en tout) ».
function texteBassin(p) {
  if (p.nom === 'Petits bassins côtiers') return 'petit bassin côtier';
  const km2 = x => nombreFr(Math.round(x / 100) * 100, 0) + ' km²';
  const dehors = p.surface_totale_km2 > p.surface_ci_km2 * 1.05; // une bonne partie du bassin est dans un pays voisin
  return esc(p.nom) + (p.genre === 'cotier' ? ', bassin côtier' : '') + ' (' + km2(p.surface_ci_km2) +
    (dehors ? " en Côte d'Ivoire, sur " + km2(p.surface_totale_km2) + ' en tout' : '') + ')';
}

// La légende : la part de la Côte d'Ivoire occupée par chaque bassin.
const LegendeBassins = L.Control.extend({
  options: {position: 'topleft'},
  onAdd() {
    const div = L.DomUtil.create('div', 'legende');
    L.DomEvent.disableClickPropagation(div);
    replier(div);
    const surfaces = {}, total = bassins.reduce((s, f) => s + f.properties.surface_ci_km2, 0);
    bassins.forEach(f => { const k = familleBassin(f.properties); surfaces[k] = (surfaces[k] || 0) + f.properties.surface_ci_km2; });
    div.innerHTML = '<b>Bassins versants</b>' + Object.keys(COULEURS_BASSINS).map(k => '<div><i style="background:' + COULEURS_BASSINS[k] + '"></i>' + k +
      (surfaces[k] ? ' · ' + nombreFr(surfaces[k] / total * 100, 1) + ' %' : '') + '</div>').join('') +
      "<small>Part de la Côte d'Ivoire. En mode Info, touche la carte pour connaître le bassin.</small>";
    return div;
  }
});
const legendeBassins = new LegendeBassins();
map.on('overlayadd', e => { if (e.layer === coucheBassins) legendeBassins.addTo(map); });
map.on('overlayremove', e => { if (e.layer === coucheBassins) legendeBassins.remove(); });

// Chargé dès l'ouverture : le mode Info en a besoin, même quand la couche est cachée.
lireDonnee('bassins.geojson')
  .then(rep => { if (!rep.ok) throw new Error('erreur ' + rep.status); return rep.json(); })
  .then(g => {
    g.features.forEach(f => { f.cadre = cadreDe(f.geometry); });
    bassins = g.features;
    coucheBassins.addData(g);
  })
  .catch(e => console.warn('Bassins versants indisponibles :', e));
