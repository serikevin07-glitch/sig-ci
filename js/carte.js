// SIG CI : la carte, ses fonds de carte et le menu des couches.

// Numéro de version, affiché en bas à droite de la carte.
// À augmenter à chaque mise à jour, avec VERSION_PAGE (index.html) et APP (sw.js) : 3.0, 3.1...
const VERSION_APP = '3.0';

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
  autoPanPaddingTopLeft: L.point(10, 100), // sous le nom du projet ouvert
  autoPanPaddingBottomRight: L.point(60, 100)
});

const fonds = {
  // crossOrigin : le service worker (sw.js) peut lire la réponse, pour garder le Plan déjà regardé 7 jours (carte sans connexion).
  'Plan': L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19, attribution: '© OpenStreetMap', crossOrigin: 'anonymous'}),
  'Relief': L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {maxZoom: 17, attribution: '© OpenStreetMap, SRTM | © OpenTopoMap (CC-BY-SA)'}),
  'Satellite': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {maxZoom: 19, attribution: '© Esri'})
};
fonds['Plan'].addTo(map);

// Le menu des couches (en haut à droite). app.js y ajoute les points, lignes et zones.
const controleCouches = L.control.layers(fonds).addTo(map);

map.attributionControl.setPrefix('SIG CI v' + VERSION_APP + ' | ' + map.attributionControl.options.prefix);
