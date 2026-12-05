// SIG CI : les couches thématiques. Pour l'instant : les cours d'eau et les lacs.
// Données : © contributeurs OpenStreetMap (licence ODbL), simplifiées pour rester légères sur le téléphone.
// A besoin de carte.js, mesures.js, app.js et regions.js, chargés avant lui.

const SOURCE_EAU = 'Cours d\'eau © <a href="https://www.openstreetmap.org/copyright">contributeurs OpenStreetMap</a>';
const BLEU_EAU = '#1565c0';
const coucheEau = L.geoJSON(null, {
  renderer: renduVecteurs, bubblingMouseEvents: false, attribution: SOURCE_EAU, // renduVecteurs est dans app.js
  style: f => f.geometry.type.endsWith('Polygon')
    ? {color: BLEU_EAU, weight: 1, fillColor: '#64b5f6', fillOpacity: 0.7}
    : {color: BLEU_EAU, weight: f.properties.grand ? 3 : 1.5, opacity: 0.9},
  // Un toucher : sa bulle en mode Info, sinon comme un toucher sur la carte (dans dessin.js).
  onEachFeature: (f, calque) => calque.on('click', e => toucherReference(e, ll => htmlEau(f, ll), null, calque, coucheEau))
});
controleCouches.addOverlay(coucheEau, 'Cours d\'eau et lacs');

// La bulle d'un cours d'eau ou d'un lac (en mode Info).
function htmlEau(f, latlng) {
  const p = f.properties;
  let html = '<b>' + esc(p.nom) + '</b><br>' + esc(p.genre);
  if (p.longueur_km) html += '<br>Longueur du tracé (en orange) : ' + nombreFr(p.longueur_km, 0) + ' km';
  if (p.surface_km2) html += '<br>Surface du tracé (en orange) : ' + texteSurface(p.surface_km2 * 1e6);
  return html + "<br><small>Mesuré sur les tracés d'OpenStreetMap : les chiffres officiels peuvent être différents.</small>" + htmlIci(latlng); // dans regions.js
}

// Le fichier n'est lu que la première fois qu'on coche la couche (il est déjà gardé pour fonctionner sans connexion).
let chargementEau = null;
map.on('overlayadd', e => {
  if (e.layer !== coucheEau) return;
  if (!chargementEau) chargementEau = fetch('donnees/eau.geojson')
    .then(rep => { if (!rep.ok) throw new Error('erreur ' + rep.status); return rep.json(); })
    .then(g => coucheEau.addData(g))
    .catch(err => {
      chargementEau = null;
      console.warn('Cours d\'eau indisponibles :', err);
      map.removeLayer(coucheEau);
      alert('Les cours d\'eau ne sont pas encore sur ce téléphone. Ouvre l\'application une fois avec internet.');
    });
  chargementEau.then(() => { if (map.hasLayer(coucheEau)) coucheEau.bringToBack(); }); // sous tout le reste
});
