// SIG CI : ce que fait un toucher sur la carte, et le dessin des lignes et des zones.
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
}

// Un toucher sur la carte : un point en mode Point, un sommet en mode Ligne ou Zone,
// la région touchée en mode Info. En mode Point, un toucher qui vient de fermer une bulle ne fait rien d'autre.
map.on('popupclose', () => { bulleFermeeA = Date.now(); });
map.on('click', e => {
  if (mode === 'info') { ouvrirInfo(e.latlng); return; } // ouvrirInfo est dans regions.js
  if (Date.now() - bulleFermeeA < 100) return;
  if (mode === 'point') ouvrirFormulaire('point', e.latlng);
  else ajouterSommet(e.latlng);
});

// Un toucher sur un élément existant : sa bulle d'information, ou un sommet pendant le dessin.
function clicElement(el, e) {
  if (enDessin()) { ajouterSommet(e.latlng); return; }
  ouvrirBulle(el, e.latlng);
}

document.querySelectorAll('#modes button').forEach(b => { b.onclick = () => choisirMode(b.dataset.mode); });
$('retirer').onclick = () => { sommets.pop(); dessinerBrouillon(); };
$('annuler-dessin').onclick = () => choisirMode('point');
$('terminer').onclick = () => {
  const minimum = mode === 'zone' ? 3 : 2;
  if (sommets.length < minimum) { alert('Place au moins ' + minimum + ' sommets.'); return; }
  ouvrirFormulaire(mode, sommets.slice());
};
