// SIG CI : la carte, ses fonds de carte et le menu des couches.

// Numéro de version, affiché en bas à droite de la carte.
// À augmenter à chaque mise à jour : 1.1, 1.2...
const VERSION_APP = '2.7';

const map = L.map('map').setView([7.54, -5.55], 7);

// Les bulles d'information ne se cachent pas sous les boutons : si besoin, la carte se décale.
// Sur un téléphone étroit, elles sont un peu moins larges pour tenir entre les boutons de droite et le bord.
L.Popup.mergeOptions({
  maxWidth: Math.max(200, Math.min(300, window.innerWidth - 120)),
  autoPanPaddingTopLeft: L.point(10, 100), // sous le nom du projet ouvert
  autoPanPaddingBottomRight: L.point(60, 100)
});

const fonds = {
  'Plan': L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19, attribution: '© OpenStreetMap'}),
  'Relief': L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {maxZoom: 17, attribution: '© OpenStreetMap, SRTM | © OpenTopoMap (CC-BY-SA)'}),
  'Satellite': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {maxZoom: 19, attribution: '© Esri'})
};
fonds['Plan'].addTo(map);

// Le menu des couches (en haut à droite). app.js y ajoute les points, lignes et zones.
const controleCouches = L.control.layers(fonds).addTo(map);

map.attributionControl.setPrefix('SIG CI v' + VERSION_APP + ' | ' + map.attributionControl.options.prefix);
