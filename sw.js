// SIG CI : service worker.
// Il garde une copie de l'application pour qu'elle s'ouvre sans connexion.
// Une page ne mélange jamais deux versions : tous ses fichiers sont de la version de la page, qu'elle vienne
// d'internet ou de la copie gardée sur le téléphone (depuis la version 2.7.1).
const APP = '2.9';             // la version de l'application : la même que VERSION_APP (js/carte.js) et VERSION_PAGE (index.html)
const VERSION = 'sig-ci-' + APP; // le nom de la copie gardée sur le téléphone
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
  './js/parcours.js',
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
// La page, sa présentation et son code : sans eux, l'application ne s'ouvre pas.
const essentiel = f => f === './' || /\.(js|css)$/.test(f);

// 1. Installation : on met une copie des fichiers de côté (deux essais par fichier).
//    « reload » : on prend les fichiers sur le serveur, jamais une vieille copie du navigateur.
//    S'il manque un fichier essentiel, la nouvelle version n'est pas installée : l'ancienne reste, entière,
//    et l'installation sera refaite à la prochaine ouverture.
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VERSION)
      .then(c => Promise.all(FICHIERS.map(f => {
        const prendre = () => c.add(new Request(f, { cache: 'reload' }));
        const essais = prendre().catch(prendre);
        return essentiel(f) ? essais : essais.catch(() => null);
      })))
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

// 3. Chaque demande.
const versionDesPages = new Map(); // pour chaque page ouverte : la version qu'elle affiche

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const memeSite = url.origin === self.location.origin;
  // Les tuiles des fonds de carte ne passent pas par ici.
  if (!memeSite && url.hostname !== 'unpkg.com') return;
  if (req.mode === 'navigate' && memeSite && /\/(index\.html)?$/.test(url.pathname)) e.respondWith(page(e));
  else e.respondWith(fichier(e, url, memeSite));
});

// La page : celle d'internet (la dernière version) si elle arrive en entier en moins de 6 secondes,
// sinon la copie gardée sur le téléphone. On note sa version, pour lui donner ensuite les fichiers de la même version.
async function page(e) {
  try {
    const { rep, texte } = await limite(fetch(e.request, { cache: 'no-cache' })
      .then(rep => rep.clone().text().then(texte => ({ rep, texte }))), 6000);
    if (rep.ok) {
      const m = texte.match(/VERSION_PAGE = '([^']+)'/);
      noter(e.resultingClientId, m ? m[1] : '?');
      return rep;
    }
  } catch (err) {}
  const copie = await (await caches.open(VERSION)).match('./');
  if (copie) { noter(e.resultingClientId, APP); return copie; }
  return fetch(e.request); // pas encore de copie : on attend internet
}
function noter(page, version) { if (page) versionDesPages.set(page, version); }

// Les autres fichiers. La version voulue est écrite dans l'adresse (?v=2.9), sinon c'est celle de la page.
// - Même version que la copie : la copie (tout de suite, même avec une connexion lente).
//   Les fichiers de unpkg ont leur version dans l'adresse (leaflet@1.9.4) : la copie aussi.
// - Autre version (une mise à jour qui vient d'être publiée) : internet, sans limite de temps,
//   pour que la page reçoive les fichiers de sa version et pas ceux de la copie.
// - Sans connexion du tout : la copie.
async function fichier(e, url, memeSite) {
  const copie = await caches.open(VERSION);
  const voulue = url.searchParams.get('v') || versionDesPages.get(e.clientId);
  const memeVersion = !memeSite || voulue === APP;
  if (memeVersion) {
    const r = await copie.match(e.request, { ignoreSearch: memeSite });
    if (r) return r;
  }
  try {
    const rep = await fetch(e.request, memeSite ? { cache: 'no-cache' } : undefined);
    // Un fichier de la version de la copie qui y manquait (téléchargement raté pendant l'installation) : on l'y ajoute.
    if (memeVersion && rep.ok) {
      const ajout = copie.put(memeSite ? url.origin + url.pathname : e.request, rep.clone()).catch(() => {});
      try { e.waitUntil(ajout); } catch (x) {}
    }
    return rep;
  } catch (err) {
    const r = await copie.match(e.request, { ignoreSearch: memeSite });
    if (r) return r;
    throw err;
  }
}

// Abandonne le réseau s'il ne répond pas assez vite (connexion très lente).
function limite(promesse, ms) {
  return new Promise((ok, ko) => {
    const t = setTimeout(() => ko(new Error('trop lent')), ms);
    promesse.then(r => { clearTimeout(t); ok(r); }, err => { clearTimeout(t); ko(err); });
  });
}
