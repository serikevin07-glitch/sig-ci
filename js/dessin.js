// IGTMAPSIG : ce que fait un toucher sur la carte, et le dessin des lignes et des zones.
// A besoin de carte.js, mesures.js, app.js, regions.js et analyses.js, chargés avant lui.

let mode = 'point';   // 'point', 'ligne', 'zone' ou 'info'
let sommets = [];     // les sommets déjà placés : [[lat, lng], ...]
let bulleFermeeA = 0; // le moment où la dernière bulle d'information s'est fermée
const brouillon = L.layerGroup().addTo(map);
const enDessin = () => mode === 'ligne' || mode === 'zone';

function choisirMode(nouveau) {
  mode = nouveau;
  sommets = [];
  map.closePopup();
  effacerAnalyse(); // dans analyses.js
  document.querySelectorAll('#modes button').forEach(b => b.classList.toggle('actif', b.dataset.mode === mode));
  document.body.classList.toggle('dessin', enDessin());
  // Pendant le dessin, deux touchers rapides ne doivent pas zoomer.
  if (enDessin()) map.doubleClickZoom.disable(); else map.doubleClickZoom.enable();
  dessinerBrouillon();
}

function ajouterSommet(latlng) {
  if ($('form').style.display === 'block') return; // le formulaire est ouvert : le dessin est fini
  sommets.push([latlng.lat, latlng.lng]);
  dessinerBrouillon();
}

// Le tracé en pointillés et la mesure, mis à jour à chaque sommet.
function dessinerBrouillon() {
  brouillon.clearLayers();
  const couleur = mode === 'zone' ? couleurs.zones : couleurs.lignes;
  const style = {color: couleur, weight: 3, dashArray: '6 6', interactive: false};
  if (mode === 'zone' && sommets.length > 2) L.polygon(sommets, {...style, fillOpacity: 0.15}).addTo(brouillon);
  else if (sommets.length > 1) L.polyline(sommets, style).addTo(brouillon);
  sommets.forEach(s => L.circleMarker(s, {radius: 6, color: couleur, weight: 2, fillColor: '#fff', fillOpacity: 1, interactive: false}).addTo(brouillon));

  const n = sommets.length;
  let texte = (mode === 'zone' ? 'Zone' : 'Ligne') + ' : ' + n + ' sommet' + (n > 1 ? 's' : '');
  if (mode === 'ligne' && n > 1) texte += ' · ' + texteLongueur(longueurM(sommets));
  if (mode === 'zone' && n > 2) texte += ' · ' + texteSurface(surfaceM2(sommets)) + ' · périmètre ' + texteLongueur(perimetreM(sommets));
  if (n === 0) texte = 'Touche la carte pour placer le premier sommet.';
  $('mesure-dessin').textContent = texte;
  // Avant le premier sommet : on peut aussi tracer la ligne ou la zone au GPS, en marchant (parcours.js)
  $('dessin-gps').style.display = n ? 'none' : '';
}

// Un toucher sur la carte : un point en mode Point, un sommet en mode Ligne ou Zone,
// la région touchée en mode Info. En mode Point, un toucher qui vient de fermer une bulle ne fait rien d'autre.
map.on('popupclose', () => { bulleFermeeA = Date.now(); });
map.on('click', e => {
  if (toucherFermeCouches) { toucherFermeCouches = false; return; } // ce toucher a seulement fermé la liste des couches (carte.js)
  if (document.body.classList.contains('revision')) return; // le mode révision (revision.js) : le toucher sert au quiz
  if (document.body.classList.contains('pa-reglages')) return; // les réglages du tracé au GPS sont ouverts (parcours.js)
  if (document.body.classList.contains('guide') && !deplacement) return; // on marche vers un point (guide.js) : un toucher par erreur n'ajoute rien
  if (deplacement) { placerDeplacement(e.latlng); return; } // un point est en cours de déplacement (plus bas)
  if (mode === 'info') { ouvrirInfo(e.latlng); return; } // ouvrirInfo est dans regions.js
  if (Date.now() - bulleFermeeA < 100) return;
  if (enCours && enCours.el && $('form').style.display === 'block') return; // un élément en cours de modification : on ne le perd pas
  if (mode === 'point') ouvrirFormulaire('point', e.latlng, null, {origine: 'carte'}); // un point placé à la main sur la carte
  else ajouterSommet(e.latlng);
});

// Un toucher sur un élément existant : sa bulle d'information, ou un sommet pendant le dessin.
function clicElement(el, e) {
  // Pendant un déplacement : l'ancienne épingle remet le point à sa place, un autre élément compte comme la carte
  if (deplacement) { placerDeplacement(el.id === deplacement.el.id ? deplacement.depuis : map.mouseEventToLatLng(e.originalEvent)); return; }
  if (enDessin()) { ajouterSommet(e.latlng); return; }
  ouvrirBulle(el, e.latlng);
}

// Un toucher sur une couche de référence (cours d'eau, fichier importé) : en mode Info, sa bulle d'information,
// et l'élément touché passe en orange tant que la bulle est ouverte (calque : l'élément, groupe : sa couche).
// Dans les autres modes, il compte comme un toucher sur la carte : on peut ajouter un point ou un sommet par-dessus.
function toucherReference(e, contenu, ancre, calque, groupe) {
  if (mode !== 'info' || deplacement) { map.fire('click', {latlng: e.latlng, layerPoint: e.layerPoint, containerPoint: e.containerPoint, originalEvent: e.originalEvent}); return; }
  const lieu = ancre || e.latlng;
  const bulle = L.popup({maxHeight: 300}).setLatLng(lieu).setContent(contenu(lieu)).openOn(map);
  calque.setStyle({color: '#ff6d00', weight: 5, opacity: 1});
  bulle.once('remove', () => groupe.resetStyle(calque));
}

document.querySelectorAll('#modes button').forEach(b => { b.onclick = () => choisirMode(b.dataset.mode); });
$('retirer').onclick = () => { sommets.pop(); dessinerBrouillon(); };
$('annuler-dessin').onclick = () => choisirMode('point');
$('terminer').onclick = () => {
  const minimum = mode === 'zone' ? 3 : 2;
  if (sommets.length < minimum) { alert('Place au moins ' + minimum + ' sommets.'); return; }
  ouvrirFormulaire(mode, sommets.slice(), null, {origine: 'carte'}); // une ligne ou une zone dessinée à la main sur la carte
};

// ---------- Déplacer un point mal placé (version 3.26) ----------
// Dans la bulle d'un point, « ✋ Déplacer » : on touche le bon endroit, ou on fait glisser l'épingle orange, puis « ✓ Enregistrer ».
// L'ancienne place reste visible, en transparence, avec un trait jusqu'à la nouvelle. La variable deplacement est dans app.js.
const coucheDeplacement = L.layerGroup().addTo(map);
const AIDE_DEPLACER = "Touche le bon endroit sur la carte, ou fais glisser l'épingle orange.";
const DIRECTIONS = ['le nord', 'le nord-est', "l'est", 'le sud-est', 'le sud', 'le sud-ouest', "l'ouest", 'le nord-ouest'];
// La direction d'un lieu à l'autre, parmi 8 (bien assez pour un petit déplacement)
function directionVers(a, b) {
  const x = (b.lng - a.lng) * Math.cos((a.lat + b.lat) / 2 * RAD), y = b.lat - a.lat;
  return DIRECTIONS[(Math.round(Math.atan2(x, y) / (Math.PI / 4)) + 8) % 8];
}
function replacerPoint(id) {
  const el = tousLesElements.find(x => x.id === id);
  if (!el || typeDe(el) !== 'point') return;
  if (typeof Compte !== 'undefined' && !Compte.peutModifier(el)) { alert('Seuls son auteur et le chef du projet peuvent déplacer ce point.'); return; }
  if ($('form').style.display === 'block') { alert('Termine d\'abord le formulaire ouvert.'); return; }
  finirDeplacement();
  map.closePopup();
  const depuis = L.latLng(el.lat, el.lng);
  const trait = L.polyline([depuis, depuis], {color: '#F08A24', weight: 3, dashArray: '6 6', interactive: false}).addTo(coucheDeplacement);
  const epingle = L.marker(depuis, {icon: iconePoint('#F08A24'), draggable: true, autoPan: true, zIndexOffset: 1000}).addTo(coucheDeplacement);
  deplacement = {el, depuis, trait, epingle, vers: null};
  epingle.on('drag', () => placerDeplacement(epingle.getLatLng(), true));
  $('dp-titre').textContent = 'Déplacer « ' + (el.nom || 'ce point') + ' »';
  $('dp-texte').textContent = AIDE_DEPLACER;
  // Un point du GPS est souvent plus juste qu'un toucher sur la carte : on le dit avant de le déplacer
  $('dp-note').textContent = el.origine !== 'gps' ? '' : '⚠ Ce point vient du GPS' +
    (typeof el.precision === 'number' ? ' (± ' + nombreFr(el.precision, 0) + ' m)' : '') + '. Déplacé à la main, il perd cette précision.';
  $('dp-valider').disabled = true;
  document.body.classList.add('deplacer');
  // De trop loin, un toucher tombe à côté : on se rapproche. Sinon, l'épingle reste en vue, au-dessus du panneau.
  if (map.getZoom() < 16) map.setView(depuis, 16, {animate: false});
  else map.panInside(depuis, {paddingTopLeft: [30, 60], paddingBottomRight: [70, $('panneau-deplacer').offsetHeight + 70], animate: false});
  afficher();
}
// La nouvelle place : le trait, la distance et la direction suivent. Revenu à sa place de départ, il n'y a rien à enregistrer.
function placerDeplacement(latlng, parGlisser) {
  const d = deplacement, m = distanceM([d.depuis.lat, d.depuis.lng], [latlng.lat, latlng.lng]);
  if (!parGlisser) d.epingle.setLatLng(latlng);
  d.trait.setLatLngs([d.depuis, latlng]);
  d.vers = m < 0.5 ? null : latlng;
  $('dp-valider').disabled = !d.vers;
  $('dp-texte').textContent = d.vers ? 'Déplacé de ' + texteLongueur(m) + ' vers ' + directionVers(d.depuis, latlng) + '.' : AIDE_DEPLACER;
}
function finirDeplacement() {
  if (!deplacement) return;
  deplacement = null;
  coucheDeplacement.clearLayers();
  document.body.classList.remove('deplacer');
}
$('dp-annuler').onclick = () => { finirDeplacement(); afficher(); };
$('dp-valider').onclick = async () => {
  const d = deplacement;
  if (!d || !d.vers) return;
  const el = tousLesElements.find(x => x.id === d.el.id);
  if (!el) { finirDeplacement(); afficher(); return; } // supprimé entre-temps
  // La nouvelle place est touchée sur la carte : la précision et l'altitude du GPS ne valent que pour l'ancienne.
  const {precision, altitude, precisionAltitude, ...reste} = el;
  const modifie = {...reste, lat: d.vers.lat, lng: d.vers.lng, origine: 'carte', modifie: new Date().toLocaleString('fr-FR')};
  $('dp-valider').disabled = true;
  try { await DB.modifier(modifie); }
  catch (e) { $('dp-valider').disabled = false; alert("Impossible d'enregistrer : " + e.message); return; }
  ['precision', 'altitude', 'precisionAltitude'].forEach(k => { delete el[k]; });
  Object.assign(el, modifie);
  finirDeplacement();
  afficher();
  ouvrirBulle(el);
};
