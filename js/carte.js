// SIG CI : la carte et ses fonds de carte.

// Numéro de version, affiché en bas à droite de la carte.
// À augmenter à chaque mise à jour : 1.1, 1.2...
const VERSION_APP = '1.0';

const map = L.map('map').setView([7.54, -5.55], 7);

const fonds = {
  'Plan': L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19, attribution: '© OpenStreetMap'}),
  'Relief': L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {maxZoom: 17, attribution: '© OpenStreetMap, SRTM | © OpenTopoMap (CC-BY-SA)'}),
  'Satellite': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {maxZoom: 19, attribution: '© Esri'})
};
fonds['Plan'].addTo(map);
L.control.layers(fonds).addTo(map);

map.attributionControl.setPrefix('SIG CI v' + VERSION_APP + ' | ' + map.attributionControl.options.prefix);
