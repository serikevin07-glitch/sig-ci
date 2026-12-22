// IGTMAPSIG : la carte sans connexion (phase 8.5).
// Le service worker (sw.js) garde le fond « Plan » (OpenStreetMap) que tu regardes avec internet, 7 jours au plus,
// et le ressert quand le réseau manque. Ici : le panneau « 📶 Carte sans connexion » (en bas du menu des couches),
// les zones gardées montrées en violet sur la carte, et le message quand le réseau manque.
// A besoin de carte.js, mesures.js et app.js, chargés avant lui.

const CACHE_PLAN = 'sig-ci-plan';      // le même nom que TUILES dans sw.js
const ZOOM_MIN_ZONES = 13;             // les zones gardées montrées en violet : à partir du zoom 13
const coucheGardee = L.layerGroup();   // les zones gardées, en violet
const croixHL = L.marker([0, 0], {icon: L.divIcon({className: 'hl-croix', iconSize: [28, 28], iconAnchor: [14, 14]}), interactive: false, keyboard: false});
let tuilesGardees = [];                // [{z, x, y, gardee, duree, octets}] : les tuiles gardées encore valables
let annonceA = 0, attenteHL = null;

// Les tuiles gardées de moins de 7 jours, lues dans la copie du service worker (null : ce navigateur ne sait pas).
async function lireTuilesGardees() {
  if (!('caches' in window)) return null;
  try {
    if (!(await caches.has(CACHE_PLAN))) return [];
    const reps = await (await caches.open(CACHE_PLAN)).matchAll();
    const maintenant = Date.now();
    return reps.map(r => {
      const [z, x, y] = (r.headers.get('x-tuile') || '').split('/').map(Number);
      return {z, x, y, gardee: Number(r.headers.get('x-gardee')) || 0, duree: Number(r.headers.get('x-duree')) || 604800,
        octets: Number(r.headers.get('x-octets')) || 0};
    }).filter(t => Number.isInteger(t.z) && Number.isInteger(t.x) && Number.isInteger(t.y) && maintenant - t.gardee <= t.duree * 1000);
  } catch (e) { return null; }
}

// Les tuiles de la carte : leur numéro à un zoom, et leurs bords en degrés
const tuileDe = (lat, lng, z) => [Math.floor((lng + 180) / 360 * 2 ** z),
  Math.floor((1 - Math.log(Math.tan(lat * RAD) + 1 / Math.cos(lat * RAD)) / Math.PI) / 2 * 2 ** z)];
const lngTuile = (x, z) => x / 2 ** z * 360 - 180;
const latTuile = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z))) / RAD;

// Le point visé par la croix violette : le centre de la partie de la carte que le panneau ne cache pas
function pointVise() {
  const taille = map.getSize(), r = $('panneau-horsligne').getBoundingClientRect();
  const cache = document.body.classList.contains('horsligne') && r.left <= taille.x / 2 && r.right >= taille.x / 2;
  return map.containerPointToLatLng([taille.x / 2, Math.max(90, (cache ? Math.min(taille.y, r.top) : taille.y) / 2)]);
}
// [13, 14, 15, 17] → « 13 à 15 et 17 » ; [16, 17] → « 16 et 17 »
function texteZooms(zs) {
  const morceaux = [];
  for (let i = 0; i < zs.length; i++) {
    let j = i;
    while (j + 1 < zs.length && zs[j + 1] === zs[j] + 1) j++;
    if (j - i >= 2) { morceaux.push(zs[i] + ' à ' + zs[j]); i = j; } else morceaux.push(String(zs[i]));
  }
  return morceaux.length > 1 ? morceaux.slice(0, -1).join(', ') + ' et ' + morceaux[morceaux.length - 1] : morceaux[0];
}
// Les zooms gardés à la croix, et ce qu'on verra sans réseau au zoom actuel
function texteCentre() {
  const p = pointVise(), z = map.getZoom(), ici = new Set(tuilesGardees.map(t => t.z + '/' + t.x + '/' + t.y));
  const zs = [];
  for (let n = 0; n <= 19; n++) { const [x, y] = tuileDe(p.lat, p.lng, n); if (ici.has(n + '/' + x + '/' + y)) zs.push(n); }
  if (!zs.length) return 'À la croix violette : rien n\'est gardé.';
  let t = 'À la croix violette, le Plan est gardé pour ' + (zs.length > 1 ? 'les zooms ' : 'le zoom ') + texteZooms(zs) + ' (zoom actuel : ' + z + ').';
  if (!zs.includes(z)) {
    const plusPetit = zs.filter(v => v < z && z - v <= 6).pop();
    t += plusPetit !== undefined ? ' Sans réseau, à ce zoom, tu verras le zoom ' + plusPetit + ' agrandi (flou).' : ' Sans réseau, à ce zoom, la carte sera hachurée.';
  }
  return t;
}
const deux = n => String(n).padStart(2, '0');
const texteOctets = o => o < 1e6 ? nombreFr(Math.max(1, Math.round(o / 1e3)), 0) + ' Ko' : nombreFr(o / 1e6, 1) + ' Mo';
function texteEtat(liste) {
  if (liste === null) return 'Ce navigateur ne peut pas garder la carte pour quand le réseau manque.';
  if (!liste.length) return 'Rien n\'est gardé pour le moment. Regarde une zone avec le fond Plan et internet : elle sera gardée.';
  const octets = liste.reduce((s, t) => s + t.octets, 0), fin = new Date(Math.min(...liste.map(t => t.gardee + t.duree * 1000)));
  return 'Gardé sur cet appareil : ' + nombreFr(liste.length, 0) + (liste.length > 1 ? ' morceaux' : ' morceau') + ' de carte (' + texteOctets(octets) + '). ' +
    'Chacun reste 7 jours après la dernière fois que tu l\'as regardé avec internet : les plus anciens partiront le ' +
    deux(fin.getDate()) + '/' + deux(fin.getMonth() + 1) + ' à ' + deux(fin.getHours()) + ' h ' + deux(fin.getMinutes()) + '.';
}

// Les zones gardées, en violet : plus le violet est foncé, plus il y a de zooms gardés
function dessinerZonesGardees() {
  coucheGardee.clearLayers();
  tuilesGardees.filter(t => t.z >= ZOOM_MIN_ZONES).forEach(t => L.rectangle(
    [[latTuile(t.y + 1, t.z), lngTuile(t.x, t.z)], [latTuile(t.y, t.z), lngTuile(t.x + 1, t.z)]],
    {renderer: renduVecteurs, stroke: false, fillColor: '#8e24aa', fillOpacity: 0.12, interactive: false}).addTo(coucheGardee));
}

// ---------- Le panneau ----------
async function majHorsLigne() {
  const liste = await lireTuilesGardees();
  tuilesGardees = liste || [];
  $('hl-etat').textContent = texteEtat(liste);
  const ouvert = document.body.classList.contains('horsligne');
  if (ouvert) { croixHL.setLatLng(pointVise()); if (!map.hasLayer(croixHL)) croixHL.addTo(map); }
  $('hl-centre').textContent = ouvert && tuilesGardees.length ? texteCentre() : '';
  $('hl-effacer').disabled = !tuilesGardees.length;
  if (map.hasLayer(coucheGardee)) dessinerZonesGardees();
}
function ouvrirHorsLigne() {
  map.closePopup();
  document.body.classList.remove('table', 'thematique', 'miseenpage', 'recherche', 'projets', 'questions');
  document.body.classList.add('horsligne');
  return majHorsLigne();
}
function fermerHorsLigne() {
  document.body.classList.remove('horsligne');
  map.removeLayer(croixHL);
}

// Le bouton, en bas du menu des couches (là où on choisit Plan, Relief ou Satellite)
const blocHL = L.DomUtil.create('div', 'hl-bloc', controleCouches.getContainer().querySelector('.leaflet-control-layers-list'));
blocHL.innerHTML = '<button type="button" id="btn-horsligne">📶 Carte sans connexion</button>';
$('btn-horsligne').onclick = e => { e.preventDefault(); controleCouches.collapse(); ouvrirHorsLigne(); };
$('hl-fermer').onclick = fermerHorsLigne;
['btn-table', 'btn-thematique', 'btn-miseenpage', 'btn-recherche', 'btn-projet'].forEach(id => $(id).addEventListener('click', fermerHorsLigne));
$('hl-voir').onchange = async () => {
  if ($('hl-voir').checked) { map.addLayer(coucheGardee); await majHorsLigne(); }
  else map.removeLayer(coucheGardee);
};
$('hl-effacer').onclick = async () => {
  const n = tuilesGardees.length;
  if (!n || !confirm('Effacer ' + (n > 1 ? 'les ' + nombreFr(n, 0) + ' morceaux de carte gardés' : 'le morceau de carte gardé') +
    ' ? Sans réseau, le Plan sera hachuré jusqu\'à ce que tu le regardes à nouveau avec internet.')) return;
  try { await caches.delete(CACHE_PLAN); } catch (e) {}
  await majHorsLigne();
};
// La carte bouge : la croix, les zooms et les zones en violet se mettent à jour (le Plan regardé vient d'être gardé).
map.on('moveend', () => {
  if (!document.body.classList.contains('horsligne') && !map.hasLayer(coucheGardee)) return;
  if (document.body.classList.contains('horsligne')) croixHL.setLatLng(pointVise());
  clearTimeout(attenteHL);
  attenteHL = setTimeout(majHorsLigne, 800);
});

// ---------- Le message quand le réseau manque (le service worker prévient : sw.js) ----------
function annoncer(texte) {
  const a = $('annonce');
  a.textContent = texte;
  a.classList.add('visible');
  clearTimeout(annoncer.minuterie);
  annoncer.minuterie = setTimeout(() => a.classList.remove('visible'), 7000);
}
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => {
  if (!e.data || e.data.type !== 'plan-sans-reseau' || Date.now() - annonceA < 5 * 60000) return;
  annonceA = Date.now();
  annoncer('Pas de réseau pour le fond de carte : le Plan vient de ce que tu as regardé ces 7 derniers jours. Ailleurs, il est hachuré.');
});

// Version 3.18 : SIG CI devient IGTMAPSIG. Un message, une seule fois par appareil, jusqu'au 31 mars 2027.
// Il a sa propre bulle (pas celle des annonces) : rien ne peut l'effacer avant qu'il soit lu, et il ne bloque aucun bouton.
setTimeout(() => {
  try {
    if (localStorage.getItem('nouveau-nom-vu') || Date.now() >= Date.parse('2027-04-01')) return;
    localStorage.setItem('nouveau-nom-vu', '1');
  } catch (e) { return; }
  const bulle = document.createElement('div');
  bulle.id = 'nouveau-nom';
  bulle.setAttribute('role', 'status');
  bulle.textContent = '✨ SIG CI s’appelle maintenant IGTMAPSIG : nouveau nom, nouvelle icône. Tes projets et ton compte ne changent pas.';
  document.body.appendChild(bulle);
  requestAnimationFrame(() => bulle.classList.add('visible'));
  setTimeout(() => { bulle.classList.remove('visible'); setTimeout(() => bulle.remove(), 400); }, 12000);
}, 1500);
