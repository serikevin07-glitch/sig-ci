// IGTMAPSIG : rechercher un lieu par son nom (phase 7) : une ville, un village, un cours d'eau, une montagne, une forêt classée,
// ou une région, un département, un district. Toucher un résultat centre la carte sur le lieu et y pose un repère rouge.
// On peut aussi écrire des coordonnées (phase 8) : degrés, degrés minutes secondes ou UTM.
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
    chargementLieux = lireDonnee('lieux.json')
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
    if (!c.feature.properties.nom.startsWith('District autonome')) liste.push({nom: c.feature.properties.nom, type: 'Ancien district', importance: 1, f: c.feature});
  });
  liste.forEach(l => { l.cle = normaliser(l.nom); l.pop = 0; });
  return liste;
}

// ---------- Des coordonnées écrites dans la recherche (phase 8) ----------
// Degrés décimaux « 7.6939, -5.0306 », degrés minutes secondes « 7°41'38" N 5°1'50" O », ou UTM « 30N 276020 850990 ».
// Sans lettre N, S, E, O (ou W), le premier nombre est la latitude ; si les deux sont clairement inversés (le lieu tomberait
// hors de la Côte d'Ivoire, et dedans dans l'autre ordre), on les remet dans l'ordre.
const enCoteDIvoire = (lat, lng) => lat > 4 && lat < 11 && lng > -9 && lng < -2.3;
const nombreDe = t => Number(String(t).replace(',', '.'));
// Un nombre de degrés, avec ou sans minutes (') et secondes (") ; la lettre est après (« 7.69 N ») ou avant (« N 7.69 »).
const DEGRES = '([-+]?\\d{1,3}(?:[.,]\\d+)?)\\s*(?:°\\s*(?:(\\d{1,2}(?:[.,]\\d+)?)\\s*\'\\s*(?:(\\d{1,2}(?:[.,]\\d+)?)\\s*")?)?)?';
const LETTRE_APRES = DEGRES + '\\s*([NSEWO])?', LETTRE_AVANT = '([NSEWO])\\s*' + DEGRES;
const deuxCoordonnees = un => new RegExp('^' + un + '\\s*[,;/]?\\s*' + un + '$', 'i');
const COORDONNEES_LETTRE_APRES = deuxCoordonnees(LETTRE_APRES), COORDONNEES_LETTRE_AVANT = deuxCoordonnees(LETTRE_AVANT);
// Une coordonnée en degrés : sa valeur (négative au sud et à l'ouest) et son axe d'après sa lettre ('lat', 'lng' ou '')
function lireDegres(d, mn, sec, lettreDonnee) {
  const lettre = (lettreDonnee || '').toUpperCase(), m = mn ? nombreDe(mn) : 0, s = sec ? nombreDe(sec) : 0;
  if (m >= 60 || s >= 60) return null;
  let v = Math.abs(nombreDe(d)) + m / 60 + s / 3600;
  if (String(d).startsWith('-') || (lettre && 'SWO'.includes(lettre))) v = -v;
  return {v, axe: !lettre ? '' : 'NS'.includes(lettre) ? 'lat' : 'lng'};
}
// Renvoie {lat, lng} (avec utm si on a écrit de l'UTM, inverse si on a remis dans l'ordre), ou null.
function lireCoordonnees(texte) {
  const t = String(texte || '').trim().replace(/[′’]/g, "'").replace(/[″”]/g, '"').replace(/''/g, '"').replace(/\s+/g, ' ');
  if (!/\d/.test(t)) return null;
  // UTM : le fuseau (1 à 60), N ou P (hémisphère nord), puis X et Y en mètres
  let m = t.match(/^(?:utm\s*)?(\d{1,2})\s*([np])?\s*[,;:]?\s*(?:x\s*=?\s*)?(\d{5,7}(?:[.,]\d+)?)\s*m?\s*[,;]?\s*(?:y\s*=?\s*)?(\d{5,8}(?:[.,]\d+)?)\s*m?$/i);
  if (m) {
    const fuseau = Number(m[1]), x = nombreDe(m[3]), y = nombreDe(m[4]);
    if (fuseau < 1 || fuseau > 60 || x < 100000 || x > 900000 || y > 9400000) return null;
    const [lat, lng] = depuisUTM(fuseau, x, y); // dans mesures.js
    return {lat, lng, utm: {fuseau, x, y}};
  }
  let a, b;
  if ((m = t.match(COORDONNEES_LETTRE_APRES))) { a = lireDegres(m[1], m[2], m[3], m[4]); b = lireDegres(m[5], m[6], m[7], m[8]); }
  else if ((m = t.match(COORDONNEES_LETTRE_AVANT))) { a = lireDegres(m[2], m[3], m[4], m[1]); b = lireDegres(m[6], m[7], m[8], m[5]); }
  if (!a || !b) return null;
  let lat = a.v, lng = b.v, inverse = false;
  if (a.axe === 'lng' || b.axe === 'lat') { // la longitude est écrite en premier
    if (a.axe === 'lat' || b.axe === 'lng') return null; // deux latitudes, ou deux longitudes
    [lat, lng] = [b.v, a.v];
  }
  if (!a.axe && !b.axe && !enCoteDIvoire(lat, lng) && enCoteDIvoire(lng, lat)) { [lat, lng] = [lng, lat]; inverse = true; }
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return {lat, lng, inverse};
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
    if (l.type === 'Département') return p.region.startsWith('District autonome') ? p.region : 'Région ' + p.region;
    if (l.type === 'Région') return 'Ancien district ' + p.district;
    return '';
  }
  const d = departementA(l.lat, l.lng);
  if (!d) return regions.length ? 'Près de la frontière ou de la côte' : '';
  const p = d.properties;
  return 'Département ' + de(p.nom) + (p.region.startsWith('District autonome') ? '' : ', région ' + p.region);
}

function afficherResultats() {
  const texte = $('re-texte').value, q = normaliser(texte), c = lireCoordonnees(texte);
  if (c) { // des coordonnées : un seul résultat, le lieu qu'elles désignent
    const l = {nom: c.lat.toFixed(5) + ', ' + c.lng.toFixed(5), type: 'Coordonnées', lat: c.lat, lng: c.lng, coordonnees: true, importance: 0, pop: 0};
    resultatsRecherche = [l];
    $('re-resultats').innerHTML = '<li data-i="0"><b>' + esc(l.nom) + '</b> <span class="re-type">Coordonnées</span><small>' +
      esc([texteUTM(c.lat, c.lng), enCoteDIvoire(c.lat, c.lng) ? ouSeTrouve(l) : ''].filter(Boolean).join(' · ')) + '</small></li>';
    $('re-info').textContent = (c.utm ? 'Coordonnées UTM reconnues (fuseau ' + c.utm.fuseau + 'N).' : 'Coordonnées reconnues.') +
      (c.inverse ? ' La latitude et la longitude étaient inversées : elles sont remises dans l\'ordre.' : '') +
      (enCoteDIvoire(c.lat, c.lng) ? '' : ' Attention : ce lieu est hors de la Côte d\'Ivoire.') + ' Touche le résultat pour y aller.';
    return;
  }
  const liste = q.length < 2 ? [] : chercherLieux(texte);
  resultatsRecherche = liste.slice(0, MAX_RESULTATS);
  $('re-resultats').innerHTML = resultatsRecherche.map((l, i) => '<li data-i="' + i + '"><b>' + esc(l.nom) + '</b> <span class="re-type">' + esc(l.type) +
    '</span><small>' + esc(ouSeTrouve(l)) + '</small></li>').join('');
  let info = '';
  if (q.length < 2) info = 'Écris au moins 2 lettres du nom. Par exemple : Korhogo, Bandama, Mont Nimba, Taï. Ou des coordonnées : 7.69, -5.03 ou 30N 276020 850990.';
  else if (!liste.length) info = 'Aucun lieu trouvé pour « ' + texte.trim() + ' ». Vérifie l\'orthographe, ou écris seulement le début du nom.';
  else if (liste.length > MAX_RESULTATS) info = 'Les ' + MAX_RESULTATS + ' plus proches sur ' + nombreFr(liste.length, 0) + ' lieux trouvés : écris plus de lettres pour préciser.';
  else info = liste.length + (liste.length > 1 ? ' lieux trouvés.' : ' lieu trouvé.');
  if (!lieux) info += chargementLieux ? ' Chargement de la liste des villes et villages…' : ' La liste des villes et villages n\'a pas pu être chargée : ouvre l\'application une fois avec internet.';
  $('re-info').textContent = info;
}

// Le zoom qui convient : un village de près, une ville un peu moins, un cours d'eau ou une forêt de plus loin.
const ZOOM_TYPE = {Coordonnées: 15, Capitale: 12, Ville: 13, Village: 15, Quartier: 15, 'Localité': 15, "Cours d'eau": 12, "Cours d'eau temporaire": 13,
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
    if (l.type !== 'Ancien district') html += '<br><button class="bouton-bulle" onclick="Fiche.ouvrir(\'' + (l.type === 'Département' ? 'departements' : 'regions') + '\', this.dataset.nom)" data-nom="' + esc(p.nom) + '">📄 Fiche (PDF)</button>'; // version 3.32, dans fiche.js
  } else {
    html += (l.coordonnees ? '' : '<br>' + l.lat.toFixed(4) + ', ' + l.lng.toFixed(4)) + '<br>' + esc(texteUTM(l.lat, l.lng)) +
      '<br><small>Source : ' + (l.coordonnees ? 'coordonnées écrites dans la recherche' : 'GeoNames (position parfois approchée)') + '</small>' +
      Guide.bouton(l.lat, l.lng, l.nom, !l.coordonnees) + // version 3.33, dans guide.js : la position d'un village est approchée
      '<br><button class="bouton-bulle" onclick="ajouterPointAuLieu()">➕ Ajouter un point ici</button>';
  }
  return html + '<br><button class="bouton-bulle" onclick="retirerRepere()">✕ Retirer le repère</button>';
}

// « Ajouter un point ici » : le formulaire d'un nouveau point s'ouvre à cet endroit, avec le nom du lieu déjà écrit
// (pas pour des coordonnées : on écrit soi-même le nom). Le point garde l'origine de sa position.
function ajouterPointAuLieu() {
  if (!lieuChoisi || lieuChoisi.f) return;
  map.closePopup();
  ouvrirFormulaire('point', L.latLng(lieuChoisi.lat, lieuChoisi.lng), null, {origine: lieuChoisi.coordonnees ? 'coordonnees' : 'lieu'}); // dans app.js
  if (!lieuChoisi.coordonnees) $('nom').value = lieuChoisi.nom;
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
