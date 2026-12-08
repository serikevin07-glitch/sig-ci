// SIG CI : service worker.
// Il garde une copie de l'application pour qu'elle s'ouvre sans connexion.
const VERSION = 'sig-ci-v19';
const FICHIERS = [
  './',
  './css/style.css',
  './js/carte.js',
  './js/mesures.js',
  './js/db.js',
  './js/app.js',
  './js/regions.js',
  './js/analyses.js',
  './js/themes.js',
  './js/climat.js',
  './js/relief.js',
  './js/geologie.js',
  './js/imports.js',
  './js/cartes.js',
  './js/miseenpage.js',
  './js/table.js',
  './js/recherche.js',
  './js/projets.js',
  './js/formulaires.js',
  './js/dessin.js',
  './donnees/regions.geojson',
  './donnees/districts.geojson',
  './donnees/departements.geojson',
  './donnees/eau.geojson',
  './donnees/population.json',
  './donnees/bassins.geojson',
  './donnees/climat.json',
  './donnees/pluie.png',
  './donnees/altitude.json',
  './donnees/relief.png',
  './donnees/geologie.geojson',
  './donnees/lieux.json',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://unpkg.com/leaflet.heat@0.2.0/dist/leaflet-heat.js',
  'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/layers.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/layers-2x.png'
];

// 1. Installation : on met une copie des fichiers de côté.
//    « reload » : on prend les fichiers sur le serveur, jamais une vieille copie du navigateur.
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VERSION)
      .then(c => Promise.all(FICHIERS.map(f => c.add(new Request(f, { cache: 'reload' })).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

// 2. Activation : on efface les copies des anciennes versions.
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(noms => Promise.all(noms.filter(n => n !== VERSION).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// 3. Chaque demande : le réseau d'abord (pour avoir la dernière version),
//    la copie de secours s'il n'y a pas de connexion.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const memeSite = url.origin === self.location.origin;
  // Les tuiles des fonds de carte ne passent pas par ici.
  if (!memeSite && url.hostname !== 'unpkg.com') return;
  const accueil = req.mode === 'navigate' && /\/(index\.html)?$/.test(url.pathname);
  const cle = accueil ? './' : req;
  // Pour nos propres fichiers, on demande toujours au serveur s'il y a du nouveau.
  e.respondWith(
    limite(memeSite ? fetch(req, { cache: 'no-cache' }) : fetch(req), 6000)
      .then(rep => {
        if (rep.ok) {
          const copie = rep.clone();
          caches.open(VERSION).then(c => c.put(cle, copie));
        }
        return rep;
      })
      // Sans connexion : la copie exacte (même ?v=), sinon la copie du même fichier.
      .catch(() => caches.match(cle)
        .then(r => r || caches.match(cle, { ignoreSearch: true }))
        .then(r => r || fetch(req)))
  );
});

// Abandonne le réseau s'il ne répond pas assez vite (connexion très lente).
function limite(promesse, ms) {
  return new Promise((ok, ko) => {
    const t = setTimeout(() => ko(new Error('trop lent')), ms);
    promesse.then(r => { clearTimeout(t); ok(r); }, err => { clearTimeout(t); ko(err); });
  });
}
