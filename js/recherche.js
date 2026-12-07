// SIG CI : rechercher un lieu par son nom (phase 7) : une ville, un village, un cours d'eau, une montagne, une forêt classée,
// ou une région, un département, un district. Toucher un résultat centre la carte sur le lieu et y pose un repère rouge.
// Les lieux viennent de GeoNames (licence CC BY 4.0, donnees/lieux.json) ; les régions, départements et districts viennent
// des limites de l'application. Tout marche sans connexion.
// A besoin de carte.js, mesures.js, app.js, regions.js et cartes.js, chargés avant lui.

const coucheRecherche = L.featureGroup().addTo(map); // le repère du lieu choisi
const MAX_RESULTATS = 30;
let lieux = null;          // les lieux de GeoNames, prêts pour la recherche
let chargementLieux = null;
let lieuChoisi = null;     // le dernier lieu choisi, pour « Ajouter un point ici »
let resultatsRecherche = [];

// « Grand-Bassam » → « grand bassam » : sans accents ni majuscules ; tirets et apostrophes comptent comme des espaces.
const normaliser = t => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// « de Bouaké », « d'Abidjan »
const de = nom => (/^[aeiouyh]/.test(normaliser(nom)) ? "d'" : 'de ') + nom;

// La liste de GeoNames n'est lue qu'à la première recherche (elle est déjà gardée sur le téléphone pour le hors-ligne).
function chargerLieux() {
  if (!chargementLieux) {
    chargementLieux = fetch('donnees/lieux.json')
      .then(rep => { if (!rep.ok) throw new Error('erreur ' + rep.status); return rep.json(); })
      .then(d => {
        lieux = d.lieux.map(([nom, t, lat, lng, pop]) => ({nom, type: d.types[t], importance: d.importance[t], lat, lng, pop: pop || 0, cle: normaliser(nom)}));
      })
      .catch(e => { chargementLieux = null; throw e; });
  }
  return chargementLieux;
}

// Les régions, les départements et les districts : leurs limites sont déjà sur la carte (regions.js).
function lieuxAdministratifs() {
  const liste = [];
  regions.forEach(f => liste.push({nom: f.properties.nom, type: estAutonome(f.properties) ? 'District autonome' : 'Région', importance: 1, f}));
  departements.forEach(f => liste.push({nom: f.properties.nom, type: 'Département', importance: 1, f}));
  coucheDistricts.eachLayer(c => {
    if (!c.feature.properties.nom.startsWith('District autonome')) liste.push({nom: c.feature.properties.nom, type: 'District', importance: 1, f: c.feature});
  });
  liste.forEach(l => { l.cle = normaliser(l.nom); l.pop = 0; });
  return liste;
}

// 0 : le nom entier ; 1 : le début du nom ou d'un de ses mots ; 2 : ailleurs dans le nom ; -1 : rien
function correspondance(cle, q) {
  if (cle === q) return 0;
  if (cle.startsWith(q) || cle.includes(' ' + q)) return 1;
  return cle.includes(q) ? 2 : -1;
}

function chercherLieux(texte) {
  const q = normaliser(texte);
  if (q.length < 2) return [];
  const trouves = [];
  for (const l of lieuxAdministratifs().concat(lieux || [])) {
    const s = correspondance(l.cle, q);
    if (s >= 0) trouves.push({l, s});
  }
  // Le nom le plus proche d'abord, puis les villes et les limites, puis les villages, puis la nature ; les plus peuplés d'abord.
  trouves.sort((a, b) => a.s - b.s || a.l.importance - b.l.importance || b.l.pop - a.l.pop || a.l.nom.localeCompare(b.l.nom, 'fr'));
  return trouves.map(t => t.l);
}

// « Département de Béoumi, région Gbêkê » : où se trouve un lieu de GeoNames (calculé seulement pour les résultats affichés).
function ouSeTrouve(l) {
  if (l.f) {
    const p = l.f.properties;
    if (l.type === 'Département') return p.region.startsWith('District autonome') ? p.region : 'Région ' + p.region + ', district ' + p.district;
    if (l.type === 'Région') return 'District ' + p.district;
    return '';
  }
  const d = departementA(l.lat, l.lng);
  if (!d) return regions.length ? 'Près de la frontière ou de la côte' : '';
  const p = d.properties;
  return 'Département ' + de(p.nom) + (p.region.startsWith('District autonome') ? '' : ', région ' + p.region);
}

function afficherResultats() {
  const texte = $('re-texte').value, q = normaliser(texte);
  const liste = q.length < 2 ? [] : chercherLieux(texte);
  resultatsRecherche = liste.slice(0, MAX_RESULTATS);
  $('re-resultats').innerHTML = resultatsRecherche.map((l, i) => '<li data-i="' + i + '"><b>' + esc(l.nom) + '</b> <span class="re-type">' + esc(l.type) +
    '</span><small>' + esc(ouSeTrouve(l)) + '</small></li>').join('');
  let info = '';
  if (q.length < 2) info = 'Écris au moins 2 lettres du nom. Par exemple : Korhogo, Bandama, Mont Nimba, Taï.';
  else if (!liste.length) info = 'Aucun lieu trouvé pour « ' + texte.trim() + ' ». Vérifie l\'orthographe, ou écris seulement le début du nom.';
  else if (liste.length > MAX_RESULTATS) info = 'Les ' + MAX_RESULTATS + ' plus proches sur ' + nombreFr(liste.length, 0) + ' lieux trouvés : écris plus de lettres pour préciser.';
  else info = liste.length + (liste.length > 1 ? ' lieux trouvés.' : ' lieu trouvé.');
  if (!lieux) info += chargementLieux ? ' Chargement de la liste des villes et villages…' : ' La liste des villes et villages n\'a pas pu être chargée : ouvre l\'application une fois avec internet.';
  $('re-info').textContent = info;
}

// Le zoom qui convient : un village de près, une ville un peu moins, un cours d'eau ou une forêt de plus loin.
const ZOOM_TYPE = {Capitale: 12, Ville: 13, Village: 15, Quartier: 15, 'Localité': 15, "Cours d'eau": 12, "Cours d'eau temporaire": 13,
  Lac: 11, Lagune: 11, 'Parc national': 10, 'Forêt classée': 11, 'Réserve': 11, 'Réserve de faune': 11, 'Forêt': 12, Monts: 12};

function allerAuLieu(l) {
  document.body.classList.remove('recherche');
  map.closePopup();
  coucheRecherche.clearLayers();
  lieuChoisi = l;
  if (l.f) { // une région, un département, un district : son contour en rouge
    const contour = L.geoJSON(l.f, {style: {color: '#d93025', weight: 3, fill: false}, interactive: false}).addTo(coucheRecherche);
    map.fitBounds(contour.getBounds(), {padding: [30, 30], animate: false});
    const [lat, lng] = l.f.cadre ? pointInterieur(l.f) : [contour.getBounds().getCenter().lat, contour.getBounds().getCenter().lng];
    L.popup().setLatLng([lat, lng]).setContent(htmlLieu(l)).openOn(map);
    return;
  }
  const repere = L.circleMarker([l.lat, l.lng], {radius: 9, color: '#fff', weight: 3, fillColor: '#d93025', fillOpacity: 1}).addTo(coucheRecherche);
  repere.bindPopup(() => htmlLieu(l));
  map.setView([l.lat, l.lng], ZOOM_TYPE[l.type] || 14, {animate: false});
  repere.openPopup();
}

function htmlLieu(l) {
  const ou = ouSeTrouve(l);
  let html = '<b>' + esc(l.nom) + '</b><br>' + esc(l.type) + (ou ? '<br>' + esc(ou) : '');
  if (l.f) {
    const p = l.f.properties, pop = population && (l.type === 'Département' ? population.departements[p.nom] : population.regions[p.nom]);
    if (p.chef_lieu) html += '<br>Chef-lieu : ' + esc(p.chef_lieu);
    if (p.surface_km2) html += '<br>Surface : ' + nombreFr(p.surface_km2, 0) + ' km²';
    if (pop) html += '<br>Population : ' + nombreFr(pop[1], 0) + ' hab. en 2021';
    html += '<br><small>Limites : CNTIG et OCHA' + (pop ? ' · population : INS (RGPH 2021)' : '') + '</small>';
  } else {
    html += '<br>' + l.lat.toFixed(4) + ', ' + l.lng.toFixed(4) + '<br><small>Source : GeoNames (position parfois approchée)</small>' +
      '<br><button class="bouton-bulle" onclick="ajouterPointAuLieu()">➕ Ajouter un point ici</button>';
  }
  return html + '<br><button class="bouton-bulle" onclick="retirerRepere()">✕ Retirer le repère</button>';
}

// « Ajouter un point ici » : le formulaire d'un nouveau point s'ouvre à cet endroit, avec le nom du lieu déjà écrit.
function ajouterPointAuLieu() {
  if (!lieuChoisi || lieuChoisi.f) return;
  map.closePopup();
  ouvrirFormulaire('point', L.latLng(lieuChoisi.lat, lieuChoisi.lng)); // dans app.js
  $('nom').value = lieuChoisi.nom;
}
function retirerRepere() {
  map.closePopup();
  coucheRecherche.clearLayers();
  lieuChoisi = null;
}

// ---------- Le bouton 🔍, sous les boutons + et − ----------
const ControleRecherche = L.Control.extend({
  options: {position: 'topleft'},
  onAdd() {
    const div = L.DomUtil.create('div', 'leaflet-bar controle-import');
    div.innerHTML = '<a href="#" id="btn-recherche" title="Rechercher un lieu par son nom" role="button">🔍</a>';
    L.DomEvent.disableClickPropagation(div);
    return div;
  }
});
new ControleRecherche().addTo(map);
$('btn-recherche').onclick = e => {
  e.preventDefault();
  map.closePopup();
  document.body.classList.remove('table', 'thematique', 'miseenpage');
  if (!document.body.classList.toggle('recherche')) return;
  if (!lieux) chargerLieux().then(afficherResultats, afficherResultats);
  afficherResultats();
  $('re-texte').focus();
};
['btn-table', 'btn-thematique', 'btn-miseenpage'].forEach(id => $(id).addEventListener('click', () => document.body.classList.remove('recherche')));
$('re-fermer').onclick = () => document.body.classList.remove('recherche');
$('re-texte').addEventListener('input', afficherResultats);
// Entrée : le premier résultat
$('re-texte').addEventListener('keydown', e => { if (e.key === 'Enter' && resultatsRecherche.length) { e.preventDefault(); allerAuLieu(resultatsRecherche[0]); } });
$('re-resultats').addEventListener('click', e => {
  const li = e.target.closest('li[data-i]');
  if (li) allerAuLieu(resultatsRecherche[Number(li.dataset.i)]);
});
// Les limites qui finissent de se charger (connexion lente) : les régions et départements entrent dans la recherche.
map.on('limiteschargees', () => { if (document.body.classList.contains('recherche')) afficherResultats(); });
