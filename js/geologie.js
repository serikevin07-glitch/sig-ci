// IGTMAPSIG : la géologie : les grands ensembles géologiques de la Côte d'Ivoire et la ligne « Géologie » du mode Info.
// Données : British Geological Survey, Africa Groundwater Atlas Country Hydrogeology Maps (2019/2021), échelle 1:5 000 000,
// licence CC BY-SA 4.0. Modifications pour IGTMAPSIG : unités regroupées par classe, tracés simplifiés, noms traduits.
// A besoin de carte.js, app.js et regions.js, chargés avant lui.

const SOURCE_GEOLOGIE = 'Géologie : <a href="https://www.bgs.ac.uk/africagroundwateratlas/">BGS</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr">CC BY-SA 4.0</a>)';
// Les noms en français, la couleur et une courte explication de chaque classe du fichier
const CLASSES_GEOLOGIE = {
  'Precambrian Basement': {nom: 'Socle précambrien', couleur: '#e78ac3',
    aide: 'roches cristallines très anciennes (plus de 540 millions d\'années) : granites, gneiss, schistes'},
  'Sedimentary: Cretaceous to Quaternary': {nom: 'Bassin sédimentaire côtier', couleur: '#ffd92f',
    aide: 'sables, argiles et grès déposés du Crétacé au Quaternaire (moins de 145 millions d\'années)'},
  'Igneous': {nom: 'Roches magmatiques', couleur: '#e41a1c', aide: 'roches issues d\'un magma, plus jeunes que le Précambrien'},
  'Surface water': {nom: 'Eau de surface', couleur: '#80b1d3', aide: 'lagunes'}
};
const classeGeologie = p => CLASSES_GEOLOGIE[p.classe] || {nom: p.classe, couleur: '#cccccc', aide: ''};
const coucheGeologie = L.geoJSON(null, {pane: 'limites', interactive: false, attribution: SOURCE_GEOLOGIE, // pane : voir regions.js
  style: f => ({color: '#555', weight: 1, fillColor: classeGeologie(f.properties).couleur, fillOpacity: 0.6})});
controleCouches.addOverlay(coucheGeologie, 'Géologie');
let geologie = [];

// La classe géologique d'un lieu, ou null. dansRegion est dans regions.js.
function geologieA(lat, lng) {
  const f = geologie.find(f => dansRegion(lat, lng, f));
  return f ? classeGeologie(f.properties) : null;
}

const LegendeGeologie = L.Control.extend({
  options: {position: 'topleft'},
  onAdd() {
    const div = L.DomUtil.create('div', 'legende');
    L.DomEvent.disableClickPropagation(div);
    replier(div); // dans regions.js
    div.innerHTML = '<b>Géologie</b>' + Object.values(CLASSES_GEOLOGIE).map(c =>
      '<div><i style="background:' + c.couleur + '"></i>' + c.nom + '</div>').join('') +
      '<small>Carte simplifiée au 1/5 000 000 (BGS). En mode Info, touche la carte pour en savoir plus.</small>';
    return div;
  }
});
const legendeGeologie = new LegendeGeologie();
map.on('overlayadd', e => { if (e.layer === coucheGeologie) legendeGeologie.addTo(map); });
map.on('overlayremove', e => { if (e.layer === coucheGeologie) legendeGeologie.remove(); });

fetch('donnees/geologie.geojson')
  .then(rep => { if (!rep.ok) throw new Error('erreur ' + rep.status); return rep.json(); })
  .then(g => { g.features.forEach(f => { f.cadre = cadreDe(f.geometry); }); geologie = g.features; coucheGeologie.addData(g); }) // cadreDe : dans regions.js
  .catch(e => console.warn('Géologie indisponible :', e));
