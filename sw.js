// IGTMAPSIG : service worker.
// Il garde une copie de l'application pour qu'elle s'ouvre sans connexion.
// Une page ne mélange jamais deux versions : tous ses fichiers sont de la version de la page, qu'elle vienne
// d'internet ou de la copie gardée sur le téléphone (depuis la version 2.7.1).
const APP = '3.34';             // la version de l'application : la même que VERSION_APP (js/carte.js) et VERSION_PAGE (index.html)
const VERSION = 'sig-ci-' + APP; // le nom de la copie gardée sur le téléphone
const FICHIERS = [
  './',
  './css/style.css',
  './css/noel.css',
  './js/cle-esri.js',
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
  './js/pdf.js',
  './js/graphiques.js',
  './js/dessin.js',
  './js/parcours.js',
  './js/guide.js',
  './js/horsligne.js',
  './js/installer.js',
  './js/export.js',
  './js/rapport.js',
  './js/fiche.js',
  './js/compte.js',
  './js/site.js',
  './js/admin.js',
  './js/pro.js',
  './js/revision.js',
  './js/semiologie.js',
  './js/comparaison.js',
  './js/tuto.js',
  './js/noel.js',
  './js/noel-decor.js',
  './js/supabase.js',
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
  './tuto/awa.jpg',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './lib/leaflet-1.9.4/leaflet.css',
  './lib/leaflet-1.9.4/leaflet.js',
  './lib/leaflet.heat-0.2.0/leaflet-heat.js',
  './lib/leaflet-1.9.4/images/marker-icon.png',
  './lib/leaflet-1.9.4/images/marker-icon-2x.png',
  './lib/leaflet-1.9.4/images/marker-shadow.png',
  './lib/leaflet-1.9.4/images/layers.png',
  './lib/leaflet-1.9.4/images/layers-2x.png'
];
// Version 3.22 : l'empreinte (SHA-256, 16 premiers caractères) des fichiers qui ne changent presque jamais. À chaque
// publication, GitHub présente tous les fichiers comme neufs : sans empreinte, chaque mise à jour les retéléchargeait.
// Pour les données, la même liste est dans index.html : la page demande « donnees/climat.json?e=32a2… », donc exactement
// ce qu'elle attend. Une donnée changée : recalculer son empreinte dans les deux fichiers.
const EMPREINTES = {
  "./donnees/altitude.json": "8959e3bd0fb3a94f",
  "./donnees/bassins.geojson": "76153d680866f465",
  "./donnees/climat.json": "32a26746fed0c07a",
  "./donnees/departements.geojson": "30a21b5553ec7927",
  "./donnees/districts.geojson": "083b1785a51b708f",
  "./donnees/eau.geojson": "f24124ed7c3b0f9b",
  "./donnees/geologie.geojson": "97d8d0ba499cb57e",
  "./donnees/lieux.json": "457effe83baa78ad",
  "./donnees/pluie.png": "cabaa4f0e110a835",
  "./donnees/population.json": "87342d37c6560b03",
  "./donnees/regions.geojson": "37fd5ea7198f4da6",
  "./donnees/relief.png": "a8f7a8c91f6b2dc5",
  "./tuto/awa.jpg": "a0f479ee0817cb56",
  "./icon-192.png": "0e0e6d257f157470",
  "./icon-512.png": "0fb951f97be61e06",
  "./icon-maskable-512.png": "023d94c8064c4f34",
  "./apple-touch-icon.png": "8ae4a1d5db10f7ed",
  "./lib/leaflet-1.9.4/leaflet.css": "337bfca5cabd03b3",
  "./lib/leaflet-1.9.4/leaflet.js": "db49d009c841f5ca",
  "./lib/leaflet.heat-0.2.0/leaflet-heat.js": "eb952aae5806a110",
  "./lib/leaflet-1.9.4/images/marker-icon.png": "2a2a002b8a66b5dd",
  "./lib/leaflet-1.9.4/images/marker-icon-2x.png": "b1f96c35cdd364a8",
  "./lib/leaflet-1.9.4/images/marker-shadow.png": "bf04629ef6c820ed",
  "./lib/leaflet-1.9.4/images/layers.png": "c19196c6afd72dfa",
  "./lib/leaflet-1.9.4/images/layers-2x.png": "375f3430d4231a1a"
};
const deLib = f => f.startsWith('./lib/'); // la bibliothèque de cartes (version 3.23) : sa version est dans le nom du dossier, ses fichiers ne changent jamais
const aEmpreinte = f => !deLib(f) && !!EMPREINTES[f]; // les données et les icônes
const COPIES = /^sig-ci-\d/; // les copies de l'application (« sig-ci-plan », le fond de carte gardé, n'en est pas une)
const BASE = new URL('./', self.location).pathname;
// La page, sa présentation et son code : sans eux, l'application ne s'ouvre pas.
const essentiel = f => f === './' || /\.(js|css)$/.test(f);

// Le fond de carte « Plan » (OpenStreetMap) déjà regardé, pour quand le réseau manque (version 3.0, voir la fin du fichier).
// Il est gardé à part : une mise à jour de l'application ne l'efface pas.
const TUILES = 'sig-ci-plan';
const MAX_TUILES = 2000;                       // environ 40 à 60 Mo
const DUREE_DEFAUT = 7 * 24 * 3600;            // en secondes, si le serveur ne donne pas de durée
const TUILE_PLAN = /^https:\/\/tile\.openstreetmap\.org\/(\d+)\/(\d+)\/(\d+)\.png$/;
// Version 3.31 : les vidéos du tuto (dossier tuto/, js/tuto.js). C'est la page qui garde celles qu'on a regardées, dans une copie à
// part : elles ne sont ni téléchargées d'avance, ni effacées par une mise à jour, et ne passent pas par ici.
const TUTO = 'sig-ci-tuto';

// 1. Installation : on met une copie des fichiers de côté.
//    D'abord, ce qui n'a pas changé est repris de la copie d'avant, sans rien télécharger (version 3.22) : les fichiers
//    dont le contenu a exactement l'empreinte attendue.
//    Le reste est téléchargé, avec deux essais par fichier :
//    - « no-cache » : le navigateur demande toujours au serveur si son exemplaire est encore le bon. Ce que la page vient
//      de recevoir n'est donc pas téléchargé une deuxième fois, et une vieille copie ne passe jamais ;
//    - « reload », au deuxième essai : tout reprendre sur le serveur.
//    S'il manque un fichier essentiel, la nouvelle version n'est pas installée : l'ancienne reste, entière,
//    et l'installation sera refaite à la prochaine ouverture.
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    const noms = (await caches.keys()).filter(n => n !== VERSION && COPIES.test(n)).reverse(); // la plus récente d'abord
    const avant = await Promise.all(noms.map(n => caches.open(n)));
    await Promise.all(FICHIERS.map(f => {
      const essais = reprendre(c, avant, f).catch(() => false).then(repris => repris
        || telecharger(c, f, 'no-cache').catch(() => telecharger(c, f, 'reload')));
      return essentiel(f) ? essais : essais.catch(() => null);
    }));
    await self.skipWaiting();
  })());
});

async function empreinte(octets) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', octets));
  return Array.from(h.slice(0, 8), o => o.toString(16).padStart(2, '0')).join('');
}
// Mettre un fichier dans la copie. Les données et les icônes y sont gardées avec l'empreinte de ce qui a vraiment été
// reçu (« x-empreinte »).
async function garder(c, f, rep) {
  if (!aEmpreinte(f)) return c.put(f, rep);
  const octets = await rep.arrayBuffer();
  return c.put(f, new Response(octets, { headers: {
    'content-type': rep.headers.get('content-type') || 'application/octet-stream', 'x-empreinte': await empreinte(octets) } }));
}
async function reprendre(c, avant, f) {
  if (!EMPREINTES[f]) return false;
  for (const a of avant) {
    const r = await a.match(f);
    if (!r || await empreinte(await r.clone().arrayBuffer()) !== EMPREINTES[f]) continue;
    await garder(c, f, r);
    return true;
  }
  return false;
}
// La même adresse que dans la page (avec la version du code ou l'empreinte de la donnée) : c'est donc le même exemplaire.
async function telecharger(c, f, cache) {
  const adresse = aEmpreinte(f) ? f + '?e=' + EMPREINTES[f] : !deLib(f) && /^\.\/.+\.(js|css)$/.test(f) ? f + '?v=' + APP : f;
  const rep = await fetch(new Request(adresse, { cache }));
  if (!rep.ok) throw new Error(f + ' : ' + rep.status);
  await garder(c, f, rep);
}

// 2. Activation : on efface les copies des anciennes versions (le fond de carte gardé et les vidéos du tuto restent).
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(noms => Promise.all(noms.filter(n => n !== VERSION && n !== TUILES && n !== TUTO).map(n => caches.delete(n))))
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
  // Le fond « Plan » : gardé pour quand le réseau manque (4.)
  const tuile = req.url.match(TUILE_PLAN);
  if (tuile) { e.respondWith(tuilePlan(e, Number(tuile[1]), Number(tuile[2]), Number(tuile[3]))); return; }
  // Le reste ne passe pas par ici et n'est pas gardé : les autres fonds de carte (Relief, Satellite), Supabase...
  if (!memeSite) return;
  // Version 3.34 : le site officiel est à la racine de la même adresse. Ce n'est pas l'application : sans cette ligne, lire sa page
  // depuis l'application la rangerait à la place de la page gardée pour le hors-ligne.
  if (!url.pathname.startsWith(BASE)) return;
  if (/^tuto\/\d+\.mp4$/.test(url.pathname.slice(BASE.length))) return; // les vidéos du tuto : gardées par la page (js/tuto.js)
  // Version 3.25 : à Noël, l'icône de l'application porte un bonnet (Chrome propose alors de la changer, puis de la remettre)
  if (url.pathname === BASE + 'manifest.json' && noel(new Date())) { e.respondWith(manifesteDeNoel()); return; }
  if (req.mode === 'navigate' && /\/(index\.html)?$/.test(url.pathname)) e.respondWith(page(e));
  else e.respondWith(fichier(e, url));
});

// Du 24 décembre au 2 janvier, comme dans js/noel.js. Le fichier manifest.json reste le même toute l'année : seule la réponse
// change, et l'icône redevient normale toute seule. En cas de souci, c'est l'original qui est donné.
function noel(d) { return (d.getMonth() === 11 && d.getDate() >= 24) || (d.getMonth() === 0 && d.getDate() <= 2); }
async function manifesteDeNoel() {
  const rep = (await (await caches.open(VERSION)).match('./manifest.json')) || await fetch('./manifest.json', { cache: 'no-cache' });
  try {
    const m = await rep.clone().json();
    m.icons.forEach(i => { i.src = i.src.replace(/^icon-/, 'icon-noel-'); });
    return new Response(JSON.stringify(m), { headers: { 'content-type': 'application/manifest+json' } });
  } catch (err) { return rep; }
}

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

// Les autres fichiers. La version voulue est écrite dans l'adresse (?v=3.8), sinon c'est celle de la page.
// - Même version que la copie : la copie (tout de suite, même avec une connexion lente).
//   Les fichiers de lib/ ont leur version dans l'adresse (leaflet-1.9.4) : la copie aussi, quelle que soit la page.
// - Autre version (une mise à jour qui vient d'être publiée) : internet, sans limite de temps,
//   pour que la page reçoive les fichiers de sa version et pas ceux de la copie.
// - Une donnée (version 3.22) : son adresse porte l'empreinte que la page attend (?e=…). La copie a exactement ce contenu :
//   la copie, quelle que soit la version de la page. Sinon, internet.
// - Sans connexion du tout : la copie.
async function fichier(e, url) {
  const copie = await caches.open(VERSION);
  const nom = './' + url.pathname.slice(BASE.length); // le nom du fichier dans la copie
  const attendue = url.searchParams.get('e');
  const memeVersion = deLib(nom) || (attendue ? attendue === EMPREINTES[nom]
    : (url.searchParams.get('v') || versionDesPages.get(e.clientId)) === APP);
  const gardee = await copie.match(e.request, { ignoreSearch: true });
  if (gardee && (attendue ? gardee.headers.get('x-empreinte') === attendue : memeVersion)) return gardee;
  try {
    const rep = await fetch(e.request, { cache: 'no-cache' });
    // Un fichier de la version de la copie qui y manquait (téléchargement raté pendant l'installation) : on l'y ajoute.
    if (memeVersion && rep.ok) {
      const ajout = garder(copie, nom, rep.clone()).catch(() => {});
      try { e.waitUntil(ajout); } catch (x) {}
    }
    return rep;
  } catch (err) {
    const r = await copie.match(e.request, { ignoreSearch: true });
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

// 4. Le fond de carte « Plan » quand le réseau manque.
// Les règles d'OpenStreetMap (operations.osmfoundation.org/policies/tiles) interdisent de télécharger la carte
// à l'avance pour s'en servir sans connexion : on ne demande jamais une tuile que la carte n'affiche pas.
// Elles demandent aussi de respecter les durées de conservation que donne le serveur. Il envoie
// « stale-if-error=604800 » : une tuile déjà reçue peut resservir pendant 7 jours quand le serveur ne répond pas.
// Donc : chaque tuile regardée avec internet est gardée, avec l'heure. Le réseau passe toujours d'abord ;
// s'il ne répond pas (ou pas en 6 secondes), on ressert la tuile gardée tant qu'elle a moins de 7 jours.
// Sinon, la tuile d'un zoom plus petit, agrandie (floue) ; sinon, des hachures.
let ajoutsTuiles = 0, tuilesRangees = false, prevenuA = 0;

async function tuilePlan(e, z, x, y) {
  const url = e.request.url;
  if (!tuilesRangees) { tuilesRangees = true; try { e.waitUntil(caches.has(TUILES).then(oui => oui ? caches.open(TUILES).then(ranger) : null).catch(() => {})); } catch (x) {} }
  // Une demande « cors » pour pouvoir lire la réponse et sa durée (la carte la fait déjà ainsi : crossOrigin dans carte.js).
  const req = e.request.mode === 'cors' ? e.request : new Request(url, { mode: 'cors', credentials: 'omit' });
  const reseau = fetch(req).then(rep => {
    if (rep.status >= 500) throw new Error('serveur en panne'); // « stale-if-error » : comme sans réseau
    if (rep.ok && rep.type === 'cors') {
      const garde = garderTuile(url, z, x, y, rep.clone()).catch(() => {});
      try { e.waitUntil(garde); } catch (x) {}
    }
    return rep;
  });
  reseau.catch(() => {});
  try { return await limite(reseau, 6000); } catch (err) {}
  // Le réseau ne répond pas, ou trop lentement : la tuile gardée, si elle a moins de 7 jours.
  const gardee = await tuileGardee(url);
  if (gardee) { prevenir(e); return gardee; }
  try { return await reseau; } catch (err) {} // rien de gardé : on attend encore le réseau, s'il finit par répondre
  prevenir(e);
  return (await tuileAgrandie(z, x, y)) || hachures();
}

// Garder une tuile reçue, avec l'heure et la durée donnée par le serveur (stale-if-error, sinon max-age, sinon 7 jours).
async function garderTuile(url, z, x, y, rep) {
  const cc = rep.headers.get('cache-control') || '';
  const m = cc.match(/stale-if-error=(\d+)/) || cc.match(/max-age=(\d+)/);
  const duree = m ? Number(m[1]) : DUREE_DEFAUT;
  const corps = await rep.blob();
  const c = await caches.open(TUILES);
  await c.delete(url); // elle passe en dernier : les plus anciennes partent d'abord
  await c.put(url, new Response(corps, { headers: {
    'content-type': rep.headers.get('content-type') || 'image/png',
    'x-tuile': z + '/' + x + '/' + y, 'x-gardee': String(Date.now()), 'x-duree': String(duree), 'x-octets': String(corps.size)
  } }));
  if (++ajoutsTuiles % 50 === 0) await ranger(c);
}
const encoreValable = r => Date.now() - Number(r.headers.get('x-gardee') || 0) <= Number(r.headers.get('x-duree') || DUREE_DEFAUT) * 1000;

// (caches.match avec cacheName : chercher sans créer la copie du fond de carte quand rien n'a encore été gardé)
async function tuileGardee(url) {
  const r = await caches.match(url, { cacheName: TUILES });
  if (!r) return null;
  if (encoreValable(r)) return r;
  await (await caches.open(TUILES)).delete(url); // plus de 7 jours : elle ne sert plus
  return null;
}

// Ranger : effacer les tuiles de plus de 7 jours, puis les plus anciennes au-delà de MAX_TUILES.
async function ranger(c) {
  const cles = await c.keys(), restantes = [];
  for (const k of cles) {
    const r = await c.match(k);
    if (r && encoreValable(r)) restantes.push(k); else await c.delete(k);
  }
  for (let i = 0; i < restantes.length - MAX_TUILES; i++) await c.delete(restantes[i]);
}

// Une tuile jamais regardée à ce zoom : la tuile gardée d'un zoom plus petit (jusqu'à 6 de moins), agrandie.
async function tuileAgrandie(z, x, y) {
  if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') return null;
  for (let d = 1; d <= 6 && d <= z; d++) {
    const xp = x >> d, yp = y >> d;
    const r = await caches.match('https://tile.openstreetmap.org/' + (z - d) + '/' + xp + '/' + yp + '.png', { cacheName: TUILES });
    if (!r || !encoreValable(r)) continue;
    try {
      const image = await createImageBitmap(await r.blob());
      const part = image.width / (1 << d); // la part de la tuile parente, en pixels
      const toile = new OffscreenCanvas(256, 256), ctx = toile.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(image, (x - (xp << d)) * part, (y - (yp << d)) * part, part, part, 0, 0, 256, 256);
      const blob = await toile.convertToBlob({ type: 'image/png' });
      return new Response(blob, { headers: { 'content-type': 'image/png', 'x-sig-ci': 'agrandie-depuis-' + (z - d) } });
    } catch (err) {}
  }
  return null;
}

// Rien de gardé ici : des hachures grises (elles se raccordent d'une tuile à l'autre).
function hachures() {
  let traits = '';
  for (let k = 0; k <= 8; k++) traits += 'M' + (64 * k + 8) + ' -8L-8 ' + (64 * k + 8);
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#ebe8e3"/>' +
    '<path d="' + traits + '" stroke="#d9d4cc" stroke-width="12"/></svg>';
  return new Response(svg, { headers: { 'content-type': 'image/svg+xml', 'x-sig-ci': 'hachures' } });
}

// Prévenir la page (au plus une fois par minute) : elle affiche « Pas de réseau pour le fond de carte… » (horsligne.js).
function prevenir(e) {
  if (Date.now() - prevenuA < 60000) return;
  prevenuA = Date.now();
  self.clients.get(e.clientId).then(c => { if (c) c.postMessage({ type: 'plan-sans-reseau' }); }).catch(() => {});
}
