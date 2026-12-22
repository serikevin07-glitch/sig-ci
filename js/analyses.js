// IGTMAPSIG : les analyses : zone tampon, point le plus proche et carte de chaleur.
// A besoin de carte.js, mesures.js, app.js et regions.js, chargés avant lui.
// Les distances sont « à vol d'oiseau » (en ligne droite), pas par la route.

const coucheAnalyse = L.layerGroup().addTo(map); // ce que dessine la dernière analyse
const ORANGE = '#ff6d00';

// ---------- Le résultat, dans un panneau en bas de l'écran ----------
function montrerResultat(html) {
  $('resultat-analyse').innerHTML = html;
  document.body.classList.add('analyse');
}
function effacerAnalyse() { // aussi appelée par dessin.js quand on change de mode
  coucheAnalyse.clearLayers();
  document.body.classList.remove('analyse', 'grand');
}
$('effacer-analyse').onclick = effacerAnalyse;
const entourer = ll => L.circleMarker(ll, {radius: 16, color: ORANGE, weight: 3, fill: false, interactive: false}).addTo(coucheAnalyse);
const cadrer = bornes => map.fitBounds(bornes, {paddingTopLeft: [40, 80], paddingBottomRight: [40, 220], maxZoom: 16});

// ---------- Distance entre un lieu et un élément ----------
// Renvoie {distance (m), lieu} : lieu est l'endroit de l'élément le plus proche de p.
// Un lieu situé dans une zone est à 0 m de cette zone.
function procheDeElement(el, p) {
  if (!el.coords) { const q = [el.lat, el.lng]; return {distance: distanceM(p, q), lieu: q}; }
  const c = el.coords, zone = typeDe(el) === 'zone';
  if (zone && dansZone(p, c)) return {distance: 0, lieu: p};
  let meilleur = null;
  for (let i = 0; i < (zone ? c.length : c.length - 1); i++) {
    const q = procheSurSegment(p, c[i], c[(i + 1) % c.length]), d = distanceM(p, q);
    if (!meilleur || d < meilleur.distance) meilleur = {distance: d, lieu: q};
  }
  return meilleur;
}
function dansZone(p, c) { // méthode du rayon, comme pour les régions
  let dedans = false;
  for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
    if ((c[i][0] > p[0]) !== (c[j][0] > p[0]) &&
        p[1] < (c[j][1] - c[i][1]) * (p[0] - c[i][0]) / (c[j][0] - c[i][0]) + c[i][1]) dedans = !dedans;
  }
  return dedans;
}

// ---------- Zone tampon ----------
// Le dessin : un cercle autour de chaque sommet et une bande le long de chaque côté.
// Remplis ensemble (règle « nonzero »), ils dessinent leur union, sans traits à l'intérieur.
function anneauxTampon(el, d) {
  const pts = el.coords || [[el.lat, el.lng]], zone = typeDe(el) === 'zone';
  const anneaux = pts.map(s => cercleAutour(s, d));
  for (let i = 0; i < (zone ? pts.length : pts.length - 1); i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const [bx, by] = versPlan(a, b), l = Math.hypot(bx, by);
    if (!l) continue;
    const nx = -by / l * d, ny = bx / l * d;
    anneaux.push([[nx, ny], [bx + nx, by + ny], [bx - nx, by - ny], [-nx, -ny]].map(xy => depuisPlan(a, xy)));
  }
  if (zone) anneaux.push(pts.slice());
  return anneaux.map(r => sensDe(r) < 0 ? r.reverse() : r); // tous dans le même sens
}
function sensDe(r) { // positif ou négatif selon le sens de parcours de l'anneau
  let s = 0;
  for (let i = 0; i < r.length; i++) { const [y1, x1] = r[i], [y2, x2] = r[(i + 1) % r.length]; s += x1 * y2 - x2 * y1; }
  return s;
}
function faireTampon(id, bouton) { // appelée par le bouton OK de la bulle
  const el = elements.find(e => e.id === id);
  const d = parseFloat(String(bouton.parentNode.querySelector('input').value).replace(',', '.'));
  if (!el) return;
  if (!(d >= 1 && d <= 200000)) { alert('Choisis une distance entre 1 m et 200 000 m (200 km).'); return; }
  effacerAnalyse();
  map.closePopup();
  const tampon = L.polygon(anneauxTampon(el, d), {fillRule: 'nonzero', stroke: false, fillColor: '#1a73e8', fillOpacity: 0.25, smoothFactor: 0.25, interactive: false}).addTo(coucheAnalyse);
  const dedans = elements.filter(e => e !== el && typeDe(e) === 'point')
    .map(e => ({e, distance: procheDeElement(el, [e.lat, e.lng]).distance}))
    .filter(x => x.distance <= d)
    .sort((x, y) => x.distance - y.distance);
  dedans.forEach(x => entourer([x.e.lat, x.e.lng]));
  let html = '<b>Zone tampon de ' + texteLongueur(d) + '</b> autour de « ' + esc(el.nom) + ' » : ' + pluriel(dedans.length, 'point') + ' dedans.';
  if (dedans.length) html += '<ul>' + dedans.slice(0, 8).map(x => '<li>' + esc(x.e.nom) + ' : ' +
    (x.distance ? texteLongueur(x.distance) : 'dans la zone') + '</li>').join('') + '</ul>';
  if (dedans.length > 8) html += 'Et ' + pluriel(dedans.length - 8, 'autre') + '.';
  montrerResultat(html);
  cadrer(tampon.getBounds());
}

// ---------- Le point le plus proche ----------
function chercherProche(id, bouton) { // appelée par le bouton OK de la bulle
  const el = elements.find(e => e.id === id);
  if (!el) return;
  const cat = bouton.parentNode.querySelector('select').value; // '' = tous les points
  effacerAnalyse();
  map.closePopup();
  let meilleur = null;
  elements.filter(e => e !== el && typeDe(e) === 'point' && (!cat || e.cat === cat)).forEach(e => {
    const r = procheDeElement(el, [e.lat, e.lng]);
    if (!meilleur || r.distance < meilleur.distance) meilleur = {...r, e};
  });
  if (!meilleur) { montrerResultat('Aucun autre point' + (cat ? ' dans la catégorie « ' + esc(cat) + ' »' : '') + '.'); return; }
  const cible = [meilleur.e.lat, meilleur.e.lng];
  L.polyline([meilleur.lieu, cible], {color: ORANGE, weight: 3, dashArray: '8 6', interactive: false}).addTo(coucheAnalyse);
  entourer(cible);
  montrerResultat('<b>Le plus proche</b> de « ' + esc(el.nom) + ' »' + (cat ? ' (' + esc(cat) + ')' : '') + ' : « ' + esc(meilleur.e.nom) + ' », ' +
    (meilleur.distance ? 'à ' + texteLongueur(meilleur.distance) + " à vol d'oiseau." : 'qui se trouve dans la zone.'));
  cadrer(L.latLngBounds([meilleur.lieu, cible]));
}

// ---------- Les commandes d'analyse, dans la bulle de chaque élément ----------
// Pour une ligne, il y a aussi le bouton du profil topographique (dans relief.js).
function htmlAnalyses(el) { // appelée par app.js
  const categories = [...new Set(elements.filter(e => typeDe(e) === 'point').map(e => e.cat))].sort((a, b) => a.localeCompare(b, 'fr'));
  return '<div class="analyses">' +
    '<div>Zone tampon : <input type="number" value="500" min="1" inputmode="decimal"> m ' +
    '<button onclick="faireTampon(' + Number(el.id) + ', this)">OK</button></div>' +
    '<div>Le plus proche : <select><option value="">Tous les points</option>' +
    categories.map(c => '<option>' + esc(c) + '</option>').join('') + '</select> ' +
    '<button onclick="chercherProche(' + Number(el.id) + ', this)">OK</button></div>' +
    (typeDe(el) === 'ligne' && typeof montrerProfil === 'function'
      ? '<div><button onclick="montrerProfil(' + Number(el.id) + ')">⛰ Profil topographique</button></div>' : '') + '</div>';
}

// ---------- La carte de chaleur des points (dans le menu des couches) ----------
// Elle utilise l'extension Leaflet.heat (licence MIT). Si elle n'a pas pu être téléchargée, on s'en passe.
const coucheChaleur = L.heatLayer ? L.heatLayer([], {radius: 25, blur: 18, maxZoom: 12, minOpacity: 0.35}) : null;
if (coucheChaleur) controleCouches.addOverlay(coucheChaleur, 'Carte de chaleur');
function majChaleur() {
  if (coucheChaleur) coucheChaleur.setLatLngs(elements.filter(e => typeDe(e) === 'point').map(e => [e.lat, e.lng]));
}
map.on('elementschange', majChaleur); // envoyé par app.js à chaque mise à jour des éléments
majChaleur();
