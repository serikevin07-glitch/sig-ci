// IGTMAPSIG : la carte, ses fonds de carte et le menu des couches.

// Numéro de version, affiché en bas à droite de la carte.
// À augmenter à chaque mise à jour, avec VERSION_PAGE (index.html) et APP (sw.js) : 3.30, 3.31...
const VERSION_APP = '3.31';

// La page (index.html) et les fichiers js/ doivent être de la même version. Juste après une mise à jour, avec une
// connexion lente, un téléphone pouvait montrer l'ancienne page gardée sans connexion avec les nouveaux fichiers :
// l'application ne démarrait qu'à moitié (version 2.7). Dans ce cas, on le dit, et la page se recharge dès que la
// nouvelle version est prête sur le téléphone. Une seule fois en 2 minutes, pour ne jamais recharger en boucle.
function miseAJourIncomplete() {
  if (document.getElementById('maj-incomplete')) return;
  let dejaEssaye = false;
  try {
    dejaEssaye = Date.now() - Number(sessionStorage.getItem('maj-incomplete') || 0) < 120000;
    if (!dejaEssaye) sessionStorage.setItem('maj-incomplete', String(Date.now()));
  } catch (e) {}
  const fond = document.createElement('div');
  fond.id = 'maj-incomplete';
  fond.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.5);font:16px/1.45 sans-serif';
  fond.innerHTML = '<div style="background:#fff;border-radius:12px;padding:20px;margin:16px;max-width:340px;text-align:center">' + (dejaEssaye
    ? '<b>La mise à jour n\'a pas fini de se charger.</b><br>Vérifie ta connexion, puis ferme complètement l\'application et rouvre-la.'
    : '<b>Mise à jour en cours…</b><br>La nouvelle version se télécharge. L\'application va redémarrer toute seule.') + '</div>';
  document.body.appendChild(fond);
  if (dejaEssaye) return;
  const recharger = () => location.reload();
  if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) { setTimeout(recharger, 1500); return; }
  // La nouvelle version prend la main (sw.js) : on recharge. Au bout de 2 minutes, on recharge quand même.
  navigator.serviceWorker.addEventListener('controllerchange', recharger);
  setTimeout(recharger, 120000);
  navigator.serviceWorker.getRegistration()
    .then(r => r ? r.update().then(() => r) : null)
    .then(r => { if (!r || !(r.installing || r.waiting)) setTimeout(recharger, 1500); }) // rien à télécharger : on recharge tout de suite
    .catch(() => setTimeout(recharger, 1500));
}
if (typeof VERSION_PAGE === 'undefined' || VERSION_PAGE !== VERSION_APP) miseAJourIncomplete();

const map = L.map('map').setView([7.54, -5.55], 7);

// Les bulles d'information ne se cachent pas sous les boutons : si besoin, la carte se décale.
// Sur un téléphone étroit, elles sont un peu moins larges pour tenir entre les boutons de droite et le bord.
L.Popup.mergeOptions({
  maxWidth: Math.max(200, Math.min(300, window.innerWidth - 120)),
  // sous le nom du projet ouvert et, depuis la 3.27, sous la loupe 🔍 (sauf sur un écran très bas, comme un téléphone couché)
  autoPanPaddingTopLeft: L.point(10, window.innerHeight < 560 ? 100 : 128),
  autoPanPaddingBottomRight: L.point(window.innerHeight <= 470 ? 104 : 60, 100) // sur un téléphone couché, deux colonnes de boutons (version 3.31)
});

// Le fond Satellite (version 3.10) : les photos d'Esri (World Imagery), avec la clé d’IGTMAPSIG (js/cle-esri.js),
// comme le demandent les règles d'Esri. Sans clé, ou si Esri la refuse (clé expirée…), on montre à la place
// la mosaïque Sentinel-2 de 2025 d'EOX : moins nette (10 m par pixel), mais sans clé.
const CLE_ESRI_OK = typeof CLE_ESRI === 'string' && CLE_ESRI.trim().length > 20;
const SATELLITE_ESRI = 'https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer';
const POWERED_BY_ESRI = 'Powered by <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a>';
const SATELLITE_SECOURS = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/{z}/{y}/{x}.jpg';
const ATTRIBUTION_SECOURS = '<a href="https://cloudless.eox.at" target="_blank" rel="noopener">EOxCloudless</a> 2025 par EOX IT Services GmbH ' +
  '(données Copernicus Sentinel modifiées), via <a href="https://maps.eox.at" target="_blank" rel="noopener">EOX::Maps</a>';

const fonds = {
  // crossOrigin : le service worker (sw.js) peut lire la réponse, pour garder le Plan déjà regardé 7 jours (carte sans connexion).
  'Plan': L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19, attribution: '© OpenStreetMap', crossOrigin: 'anonymous'}),
  'Relief': L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {maxZoom: 17, attribution: '© OpenStreetMap, SRTM | © OpenTopoMap (CC-BY-SA)'}),
  'Satellite': CLE_ESRI_OK
    ? L.tileLayer(SATELLITE_ESRI + '/tile/{z}/{y}/{x}?token=' + encodeURIComponent(CLE_ESRI.trim()),
        {maxZoom: 19, attribution: POWERED_BY_ESRI + ' | Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community'})
    : L.tileLayer(SATELLITE_SECOURS, {maxZoom: 19, maxNativeZoom: 15, attribution: ATTRIBUTION_SECOURS})
};
fonds['Plan'].addTo(map);

// La première fois qu'on choisit Satellite, on demande à Esri si la clé est acceptée.
// Esri demande aussi d'afficher ses sources telles que son service les donne : on prend ce texte à jour.
// Pas de réponse (pas de connexion) : on n'en conclut rien, on redemandera la prochaine fois.
let cleEsriVerifiee = false;
function changerFondSatellite(url, attribution, maxNativeZoom) {
  const c = fonds['Satellite'], affiche = map.hasLayer(c);
  if (affiche) map.attributionControl.removeAttribution(c.options.attribution);
  c.options.attribution = attribution;
  if (maxNativeZoom) c.options.maxNativeZoom = maxNativeZoom;
  if (affiche) map.attributionControl.addAttribution(attribution);
  if (url) c.setUrl(url);
}
fonds['Satellite'].on('add', () => {
  if (!CLE_ESRI_OK || cleEsriVerifiee || navigator.onLine === false) return;
  cleEsriVerifiee = true;
  fetch(SATELLITE_ESRI + '?f=json&token=' + encodeURIComponent(CLE_ESRI.trim()), {cache: 'no-store'})
    .then(r => r.json())
    .then(j => {
      if (j && j.error) {
        changerFondSatellite(SATELLITE_SECOURS, ATTRIBUTION_SECOURS, 15);
        if (typeof annoncer === 'function') annoncer("🛰 Esri refuse la clé d’IGTMAPSIG (elle a peut-être expiré) : le fond Satellite montre les images Sentinel-2, moins nettes.");
      } else if (j && typeof j.copyrightText === 'string' && j.copyrightText.trim()) {
        const sources = j.copyrightText.trim().replace(/[<>&"]/g, x => ({'<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;'})[x]);
        changerFondSatellite(null, POWERED_BY_ESRI + ' | ' + sources);
      }
    })
    .catch(() => { cleEsriVerifiee = false; });
});

// Le menu des couches (en haut à droite). app.js y ajoute les points, lignes et zones.
const controleCouches = L.control.layers(fonds).addTo(map);
// Version 3.26 : sur un petit écran, la liste ouverte prend la place de la barre des modes et du nom du projet, qui la cachaient
// en partie (style.css). Et le toucher qui la ferme ne fait rien d'autre : il n'ajoute pas un point (voir dessin.js).
const boiteCouches = controleCouches.getContainer();
const couchesOuvertes = () => boiteCouches.classList.contains('leaflet-control-layers-expanded');
new MutationObserver(() => document.body.classList.toggle('couches', couchesOuvertes())).observe(boiteCouches, {attributes: true, attributeFilter: ['class']});
let toucherFermeCouches = false;
map.getContainer().addEventListener('pointerdown', e => { toucherFermeCouches = couchesOuvertes() && !boiteCouches.contains(e.target); }, true);

map.attributionControl.setPrefix('IGTMAPSIG v' + VERSION_APP + ' | ' + map.attributionControl.options.prefix);

// Les boutons et les panneaux du bas restent au-dessus des mentions des sources (version 3.11) : sur un téléphone,
// celles du fond Satellite prennent plusieurs lignes, et Esri demande que « Powered by Esri » ne soit jamais caché.
// La hauteur des mentions est suivie, et donnée aux boutons par la variable CSS --bas (40 px au moins, comme avant).
const mentions = map.attributionControl.getContainer();
function placerAuDessusDesMentions() {
  document.documentElement.style.setProperty('--bas', Math.max(40, Math.ceil(mentions.offsetHeight) + 8) + 'px');
}
if (window.ResizeObserver) new ResizeObserver(placerAuDessusDesMentions).observe(mentions);
placerAuDessusDesMentions();
