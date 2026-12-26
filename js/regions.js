// IGTMAPSIG : les districts, les régions et les départements de Côte d'Ivoire, leur population, le mode Info,
// la carte des points par région et la carte de la densité de population.
// La bulle du mode Info donne aussi le bassin versant (themes.js), l'altitude (relief.js) et le climat (climat.js) du lieu touché.
// A besoin de carte.js, mesures.js et app.js, chargés avant lui.
// Limites : CNTIG et OCHA, publiées sur HDX (limites de 2018, licence CC BY-IGO).
// Population : recensements de l'INS (RGPH 2014 et 2021), d'après citypopulation.de.
// Les contours sont simplifiés (à 250 m près) pour rester légers sur le téléphone.

const SOURCE_LIMITES = 'Limites © <a href="https://data.humdata.org/dataset/cod-ab-civ">CNTIG / OCHA</a>';

// Les limites sont dessinées sous les points, lignes et zones collectés.
map.createPane('limites');
map.getPane('limites').style.zIndex = 350;
const optionsLimites = {pane: 'limites', interactive: false, attribution: SOURCE_LIMITES};

const coucheRegions = L.geoJSON(null, {...optionsLimites, style: {color: '#555', weight: 1.5, fill: false}});
const coucheDistricts = L.geoJSON(null, {...optionsLimites, style: {color: '#222', weight: 3, fill: false}});
const coucheDepartements = L.geoJSON(null, {...optionsLimites, style: {color: '#666', weight: 1, dashArray: '4 4', fill: false}});
const coucheComptage = L.geoJSON(null, {...optionsLimites, style: styleComptage});
const SOURCE_POPULATION = 'Population : INS (RGPH 2021)';
const coucheDensite = L.geoJSON(null, {...optionsLimites, attribution: SOURCE_POPULATION, style: styleDensite});
// La région touchée en mode Info (en bleu), et son département (en pointillés).
const surbrillance = L.geoJSON(null, {...optionsLimites, style: f => f.properties.region
  ? {color: '#1a73e8', weight: 2, dashArray: '6 4', fill: false}
  : {color: '#1a73e8', weight: 3, fillColor: '#1a73e8', fillOpacity: 0.1}}).addTo(map);
controleCouches.addOverlay(coucheDistricts, 'Districts (jusqu\'en 2026)');
controleCouches.addOverlay(coucheRegions, 'Régions');
controleCouches.addOverlay(coucheDepartements, 'Départements');
controleCouches.addOverlay(coucheComptage, 'Points par région');
controleCouches.addOverlay(coucheDensite, 'Densité de population');

let regions = [];      // les 33 régions (31 régions et 2 districts autonomes), au format GeoJSON
let departements = []; // les 108 départements
// Les limites de l'application datent de 2018. Depuis (versions 3.32 et après) :
// - trois départements ont été créés en septembre 2020 (il y en a 111) : ils sont comptés avec celui dont ils viennent ;
// - les 12 districts de l'intérieur ont été supprimés par le décret 2026-05/2 du 7 janvier 2026 ; restent Abidjan et Yamoussoukro ;
// - Toumodi est le chef-lieu du Bélier (son préfet y est depuis 2017), et non Yamoussoukro.
const DEPARTEMENTS_2020 = {'Bouaflé': 'Bonon', 'Zuénoula': 'Gohitafla', 'Daoukro': 'Ouellé'};
let population = null; // {pays, regions, departements} : [population 2014, population 2021]

// ---------- Dans quelle région et quel département se trouve un lieu ? ----------
const polygonesDe = g => g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
// Méthode du rayon : on compte combien de fois une ligne partant du lieu traverse le contour.
// Un nombre impair veut dire que le lieu est à l'intérieur. (En GeoJSON, la longitude vient en premier.)
function dansAnneau(x, y, anneau) {
  let dedans = false;
  for (let i = 0, j = anneau.length - 1; i < anneau.length; j = i++) {
    const [xi, yi] = anneau[i], [xj, yj] = anneau[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) dedans = !dedans;
  }
  return dedans;
}
function dansRegion(lat, lng, r) { // r : une région ou un département
  const [x1, y1, x2, y2] = r.cadre; // test rapide : le rectangle qui l'entoure
  if (lng < x1 || lng > x2 || lat < y1 || lat > y2) return false;
  return polygonesDe(r.geometry).some(p => dansAnneau(lng, lat, p[0]) && !p.slice(1).some(trou => dansAnneau(lng, lat, trou)));
}
function cadreDe(g) {
  let x1 = 180, y1 = 90, x2 = -180, y2 = -90;
  polygonesDe(g).forEach(p => p[0].forEach(([x, y]) => {
    x1 = Math.min(x1, x); x2 = Math.max(x2, x); y1 = Math.min(y1, y); y2 = Math.max(y2, y);
  }));
  return [x1, y1, x2, y2];
}
const regionA = (lat, lng) => regions.find(r => dansRegion(lat, lng, r)) || null;
const departementA = (lat, lng) => departements.find(d => dansRegion(lat, lng, d)) || null;

// Le lieu d'un élément : le point lui-même, ou le centre des sommets d'une ligne ou d'une zone.
function centreDe(el) {
  if (!el.coords) return [el.lat, el.lng];
  const n = el.coords.length;
  return [el.coords.reduce((s, c) => s + c[0], 0) / n, el.coords.reduce((s, c) => s + c[1], 0) / n];
}
// La région d'un élément : {nom, district, chef_lieu, surface_km2}, ou null (hors de la Côte d'Ivoire).
function regionDeElement(el) {
  const r = regionA(...centreDe(el));
  return r ? r.properties : null;
}
// Le département d'un élément : {nom, region, district, surface_km2}, ou null.
function departementDeElement(el) {
  const d = departementA(...centreDe(el));
  return d ? d.properties : null;
}
const estAutonome = p => p.nom.startsWith('District autonome');
// Par exemple « Gbêkê (Vallée du Bandama) » ou « District autonome d'Abidjan ».
const texteRegion = p => estAutonome(p) ? p.nom : p.nom + ' (' + p.district + ')';
// « Ici : région Gbêkê, département Béoumi » : le lieu touché, dans les bulles des cours d'eau et des fichiers importés.
function htmlIci(latlng) {
  const r = regionA(latlng.lat, latlng.lng), d = departementA(latlng.lat, latlng.lng);
  if (!r) return '';
  return '<div class="ici">Ici : ' + (estAutonome(r.properties) ? '' : 'région ') + esc(r.properties.nom) +
    (d ? ', département ' + esc(d.properties.nom) : '') + '</div>';
}

// ---------- Le mode Info : toucher la carte pour connaître la région ----------
function ouvrirInfo(latlng) { // appelée par dessin.js
  map.closePopup();
  surbrillance.clearLayers();
  const r = regionA(latlng.lat, latlng.lng);
  // Les coordonnées du lieu touché, en degrés et en UTM (phase 8)
  const ici = '<br><small class="info-coords">Lat ' + latlng.lat.toFixed(5) + ' · Lng ' + latlng.lng.toFixed(5) + '<br>' + esc(texteUTM(latlng.lat, latlng.lng)) + '</small>';
  const guider = Guide.bouton(latlng.lat, latlng.lng); // version 3.33, dans guide.js
  let html;
  if (!regions.length) html = "Les régions ne sont pas encore chargées. Ouvre l'application une fois avec internet." + ici + guider;
  else if (!r) html = "<b>Hors de la Côte d'Ivoire</b>" + ici + guider;
  else {
    const p = r.properties, n = {point: 0, ligne: 0, zone: 0}, d = departementA(latlng.lat, latlng.lng);
    elements.forEach(el => { if (dansRegion(...centreDe(el), r)) n[typeDe(el)]++; });
    const popR = population && population.regions[p.nom], popD = d && population && population.departements[d.properties.nom];
    const b = typeof bassinA === 'function' ? bassinA(latlng.lat, latlng.lng) : null; // dans themes.js
    const c = typeof climatA === 'function' ? climatA(latlng.lat, latlng.lng) : null; // dans climat.js
    const alt = typeof altitudeA === 'function' ? altitudeA(latlng.lat, latlng.lng) : null; // dans relief.js
    const geo = typeof geologieA === 'function' ? geologieA(latlng.lat, latlng.lng) : null; // dans geologie.js
    const sources = [popR ? "population : recensements de l'INS (RGPH 2014 et 2021)" : '', b ? 'bassins : HydroSHEDS' : '',
      alt !== null ? 'altitude : SRTM' : '', geo ? 'géologie : BGS' : '', c ? 'climat : TerraClimate v1.1' : ''].filter(Boolean).join(' · ');
    html = '<b>' + esc(p.nom) + '</b>' +
      (d ? '<br>Département : ' + esc(d.properties.nom) + ' (' + nombreFr(d.properties.surface_km2, 0) + ' km²' +
        (popD ? ', ' + nombreFr(popD[1], 0) + ' hab.' : '') + (DEPARTEMENTS_2020[d.properties.nom] ? ', avec ' + DEPARTEMENTS_2020[d.properties.nom] + ', créé en 2020' : '') + ')' : '') +
      (estAutonome(p) ? '' : '<br>District (supprimé en 2026) : ' + esc(p.district)) +
      '<br>Chef-lieu : ' + esc(p.chef_lieu) +
      '<br>Surface : ' + nombreFr(p.surface_km2, 0) + ' km²' +
      (popR ? '<br>Population : ' + nombreFr(popR[1], 0) + ' hab. en 2021 (' + nombreFr(popR[0], 0) + ' en 2014, ' + texteEvolution(popR) + ')' +
        '<br>Densité : ' + nombreFr(popR[1] / p.surface_km2, 0) + ' hab./km²' : '') +
      (b ? '<br>Bassin versant : ' + texteBassin(b) : '') +
      (alt !== null ? '<br>Altitude : ' + texteAltitude(alt) + ' <small>(moyenne sur 1 km²)</small>' : '') +
      (geo ? '<br>Géologie : ' + geo.nom + ' <small>(' + geo.aide + ')</small>' : '') +
      (c ? '<br>Climat (1991-2020) : ' + texteClimat(c) : '') +
      '<br>Collecté dans la région : ' + pluriel(n.point, 'point') + ', ' + pluriel(n.ligne, 'ligne') + ', ' + pluriel(n.zone, 'zone') + ici +
      (sources ? '<br><small>Sources : ' + sources + '</small>' : '') +
      (c ? '<br><button class="bouton-bulle" onclick="montrerDiagramme(' + latlng.lat + ', ' + latlng.lng + ')">📊 Diagramme ombrothermique</button>' : '') +
      '<br><button class="bouton-bulle" onclick="Fiche.ouvrir(\'regions\', this.dataset.nom)" data-nom="' + esc(p.nom) + '">📄 Fiche ' + (estAutonome(p) ? 'du district' : 'de la région') + ' (PDF)</button>' + guider; // version 3.32, dans fiche.js
    surbrillance.addData(r);
    if (d) surbrillance.addData(d);
  }
  // Sur un petit écran, une longue bulle défile (version 3.33)
  L.popup({maxHeight: Math.max(150, map.getSize().y - 275)}).setLatLng(latlng).setContent(html).openOn(map);
}
map.on('popupclose', () => surbrillance.clearLayers());

// ---------- La carte des points par région ----------
// Couleurs du plus clair au plus foncé (palette « Oranges » de ColorBrewer).
const COULEURS_COMPTAGE = ['#fdbe85', '#fd8d3c', '#e6550d', '#a63603'];
let comptes = new Map(), bornes = [];

// Jusqu'à 4 classes, de largeurs égales entre 1 et le maximum. Par exemple, pour 10 au maximum : 1-3, 4-5, 6-8, 9-10.
function majComptage() {
  if (!regions.length) return;
  comptes = new Map(regions.map(r => [r, 0]));
  elements.forEach(el => {
    if (typeDe(el) !== 'point') return;
    const r = regionA(el.lat, el.lng);
    if (r) comptes.set(r, comptes.get(r) + 1);
  });
  const max = Math.max(...comptes.values());
  bornes = max ? [...new Set([1, 2, 3, 4].map(k => Math.ceil(max * k / 4)))] : [];
  coucheComptage.setStyle(styleComptage);
  majLegende();
}
const couleurClasse = i => COULEURS_COMPTAGE[bornes.length === 1 ? 2 : Math.round(i * 3 / (bornes.length - 1))];
function styleComptage(region) {
  const n = comptes.get(region) || 0;
  if (!n) return {color: '#777', weight: 1, fillOpacity: 0};
  return {color: '#777', weight: 1, fillColor: couleurClasse(bornes.findIndex(b => n <= b)), fillOpacity: 0.65};
}

// Toucher une légende la replie (il ne reste que son titre) ou la déplie : utile sur un petit écran.
function replier(div) {
  div.title = 'Toucher pour replier ou déplier la légende';
  div.addEventListener('click', () => div.classList.toggle('repliee'));
}
// La légende, affichée en haut à gauche quand la couche « Points par région » est cochée.
const Legende = L.Control.extend({
  options: {position: 'topleft'},
  onAdd() {
    const div = L.DomUtil.create('div', 'legende');
    L.DomEvent.disableClickPropagation(div);
    replier(div);
    return div;
  }
});
const legende = new Legende();
function majLegende() {
  const div = legende.getContainer();
  if (!div) return;
  const total = [...comptes.values()].reduce((a, b) => a + b, 0);
  let html = '<b>Points par région</b><div><i></i>0</div>';
  bornes.forEach((b, i) => {
    const bas = i === 0 ? 1 : bornes[i - 1] + 1;
    html += '<div><i style="background:' + couleurClasse(i) + '"></i>' + (bas === b ? b : bas + ' à ' + b) + '</div>';
  });
  div.innerHTML = html + "<small>Total : " + pluriel(total, 'point') + " en Côte d'Ivoire</small>";
}
map.on('overlayadd', e => { if (e.layer === coucheComptage) { legende.addTo(map); majLegende(); } });
map.on('overlayremove', e => { if (e.layer === coucheComptage) legende.remove(); });
map.on('elementschange', majComptage); // envoyé par app.js à chaque mise à jour des éléments

// ---------- La carte de la densité de population (habitants par km², par département) ----------
// Couleurs du plus clair au plus foncé (palette « YlOrRd » de ColorBrewer), et les limites des classes.
const COULEURS_DENSITE = ['#ffffb2', '#fed976', '#feb24c', '#fd8d3c', '#f03b20', '#bd0026'];
const BORNES_DENSITE = [25, 50, 100, 200, 500];
// « +43 % » : l'évolution de la population entre les recensements de 2014 et de 2021.
const texteEvolution = pop => (pop[1] >= pop[0] ? '+' : '−') + nombreFr(Math.abs(pop[1] / pop[0] - 1) * 100, 0) + ' %';
function styleDensite(dep) {
  const pop = population && population.departements[dep.properties.nom];
  if (!pop) return {color: '#777', weight: 1, fillOpacity: 0};
  const classe = BORNES_DENSITE.filter(b => pop[1] / dep.properties.surface_km2 >= b).length;
  return {color: '#fff', weight: 1, fillColor: COULEURS_DENSITE[classe], fillOpacity: 0.75};
}
const LegendeDensite = L.Control.extend({
  options: {position: 'topleft'},
  onAdd() {
    const div = L.DomUtil.create('div', 'legende');
    L.DomEvent.disableClickPropagation(div);
    replier(div);
    const textes = ['moins de 25', '25 à 50', '50 à 100', '100 à 200', '200 à 500', 'plus de 500'];
    div.innerHTML = '<b>Habitants par km²</b>' +
      textes.map((t, i) => '<div><i style="background:' + COULEURS_DENSITE[i] + '"></i>' + t + '</div>').join('') +
      "<small>Par département, recensement de 2021 (INS). Côte d'Ivoire : " +
      (population ? nombreFr(population.pays[1], 0) : '…') + ' habitants.</small>';
    return div;
  }
});
const legendeDensite = new LegendeDensite();
map.on('overlayadd', e => { if (e.layer === coucheDensite) legendeDensite.addTo(map); });
map.on('overlayremove', e => { if (e.layer === coucheDensite) legendeDensite.remove(); });
// Sur un petit écran, les légendes s'effacent pendant qu'une bulle est ouverte, pour ne pas la cacher (voir style.css).
map.on('popupopen', () => document.body.classList.add('bulle'));
map.on('popupclose', () => document.body.classList.remove('bulle'));

// ---------- Chargement des limites ----------
async function chargerLimites() {
  try {
    const lire = fichier => lireDonnee(fichier).then(rep => { if (!rep.ok) throw new Error('erreur ' + rep.status); return rep.json(); });
    const [reg, dis, dep] = await Promise.all(['regions', 'districts', 'departements'].map(nom => lire(nom + '.geojson')));
    // Sans les chiffres de population, le reste marche quand même.
    population = await lire('population.json').catch(e => { console.warn('Population indisponible :', e); return null; });
    reg.features.concat(dep.features).forEach(f => { f.cadre = cadreDe(f.geometry); });
    regions = reg.features;
    departements = dep.features;
    coucheRegions.addData(reg);
    coucheDistricts.addData(dis);
    coucheDepartements.addData(dep);
    coucheComptage.addData(reg);
    coucheDensite.addData(dep);
    majComptage();
    map.fire('limiteschargees'); // prévient table.js : la table attributaire peut écrire les régions et les départements
  } catch (e) {
    console.warn('Limites des régions indisponibles :', e);
  }
}
chargerLimites();
