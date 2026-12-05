// SIG CI : service worker.
// Il garde une copie de l'application pour qu'elle s'ouvre sans connexion.
const VERSION = 'sig-ci-v2';
const FICHIERS = [
  './',
  './css/style.css',
  './js/carte.js',
  './js/db.js',
  './js/app.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/layers.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/layers-2x.png'
];

// 1. Installation : on met une copie des fichiers de côté.
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VERSION)
      .then(c => Promise.all(FICHIERS.map(f => c.add(f).catch(() => null))))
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
  // Les tuiles des fonds de carte ne passent pas par ici.
  if (url.origin !== self.location.origin && url.hostname !== 'unpkg.com') return;
  const accueil = req.mode === 'navigate' && /\/(index\.html)?$/.test(url.pathname);
  const cle = accueil ? './' : req;
  e.respondWith(
    limite(fetch(req), 6000)
      .then(rep => {
        if (rep.ok) {
          const copie = rep.clone();
          caches.open(VERSION).then(c => c.put(cle, copie));
        }
        return rep;
      })
      .catch(() => caches.match(cle, { ignoreSearch: true }).then(r => r || fetch(req)))
  );
});

// Abandonne le réseau s'il ne répond pas assez vite (connexion très lente).
function limite(promesse, ms) {
  return new Promise((ok, ko) => {
    const t = setTimeout(() => ko(new Error('trop lent')), ms);
    promesse.then(r => { clearTimeout(t); ok(r); }, err => { clearTimeout(t); ko(err); });
  });
}
