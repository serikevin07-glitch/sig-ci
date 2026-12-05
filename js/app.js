// SIG CI : la collecte de points, le GPS et l'export.
// A besoin de carte.js (la carte) et de db.js (la base de données), chargés avant lui.

const $ = id => document.getElementById(id);
const couche = L.layerGroup().addTo(map);
let points = [], posEnCours = null, cercle = null, photoEnCours = '';

// ---------- Afficher les points ----------
function esc(t) {
  return String(t || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function afficher() {
  couche.clearLayers();
  points.forEach(p => {
    let html = '<b>' + esc(p.nom) + '</b><br>' + esc(p.cat) + '<br>' + esc(p.desc) +
      '<br><small>' + esc(p.date) + '</small>';
    if (p.photo && String(p.photo).startsWith('data:image/')) html += '<br><img class="popup-photo" src="' + esc(p.photo) + '">';
    html += '<br><button onclick="supprimer(' + Number(p.id) + ')">Supprimer</button>';
    L.marker([p.lat, p.lng]).addTo(couche).bindPopup(html);
  });
}
async function supprimer(id) {
  if (!confirm('Supprimer ce point ?')) return;
  try { await DB.supprimer(id); }
  catch (e) { alert('Suppression impossible : ' + e.message); return; }
  points = points.filter(p => p.id !== id);
  map.closePopup();
  afficher();
}

// ---------- Le formulaire de collecte ----------
function ouvrirFormulaire(latlng) {
  posEnCours = latlng;
  photoEnCours = '';
  $('coords').textContent = 'Lat ' + latlng.lat.toFixed(5) + ' , Lng ' + latlng.lng.toFixed(5);
  $('nom').value = ''; $('desc').value = ''; $('photo').value = '';
  $('apercu').style.display = 'none';
  $('form').style.display = 'block';
}
$('photo').onchange = () => {
  const fichier = $('photo').files[0];
  if (!fichier) return;
  const img = new Image();
  img.onload = () => {
    // On réduit la photo à 800 pixels maximum pour économiser de la place.
    const r = Math.min(1, 800 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    photoEnCours = c.toDataURL('image/jpeg', 0.6);
    $('apercu').src = photoEnCours;
    $('apercu').style.display = 'block';
    URL.revokeObjectURL(img.src);
  };
  img.onerror = () => alert('Impossible de lire cette photo.');
  img.src = URL.createObjectURL(fichier);
};
$('annuler').onclick = () => $('form').style.display = 'none';
$('enregistrer').onclick = async () => {
  const nom = $('nom').value.trim();
  if (!nom) { alert('Donne un nom au lieu.'); return; }
  const p = {nom, cat: $('cat').value, desc: $('desc').value.trim(), photo: photoEnCours,
    lat: posEnCours.lat, lng: posEnCours.lng, date: new Date().toLocaleString('fr-FR')};
  $('enregistrer').disabled = true;
  try { p.id = await DB.ajouter(p); }
  catch (e) { alert("Impossible d'enregistrer ce point : " + e.message); return; }
  finally { $('enregistrer').disabled = false; }
  points.push(p);
  afficher();
  $('form').style.display = 'none';
};

// ---------- GPS ----------
map.on('click', e => ouvrirFormulaire(e.latlng));
$('gps').onclick = () => map.locate({setView: true, maxZoom: 17, enableHighAccuracy: true});
map.on('locationfound', e => {
  if (cercle) map.removeLayer(cercle);
  cercle = L.circle(e.latlng, {radius: e.accuracy}).addTo(map);
  ouvrirFormulaire(e.latlng);
});
map.on('locationerror', e => alert('Position impossible : ' + e.message));

// ---------- Export GeoJSON ----------
$('export').onclick = () => {
  if (!points.length) { alert('Aucun point à exporter.'); return; }
  const geo = {type: 'FeatureCollection', features: points.map(p => ({type: 'Feature',
    geometry: {type: 'Point', coordinates: [p.lng, p.lat]},
    properties: {nom: p.nom, categorie: p.cat, description: p.desc, date: p.date, photo: p.photo || ''}}))};
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(geo, null, 2)], {type: 'application/geo+json'}));
  a.download = 'points-sig-ci.geojson';
  a.click();
};

// ---------- Démarrage ----------
async function demarrer() {
  // Une seule fois : récupérer les points de l'ancienne version (rangés dans localStorage).
  try {
    if (!localStorage.getItem('points-migres')) {
      const anciens = JSON.parse(localStorage.getItem('points') || '[]');
      if (anciens.length) await DB.importer(anciens);
      localStorage.setItem('points-migres', 'oui');
    }
  } catch (e) { console.warn('Récupération des anciens points impossible :', e); }
  try { points = await DB.tous(); }
  catch (e) { alert('Impossible de lire tes points : ' + e.message); }
  afficher();
  // Demande au navigateur de ne jamais effacer ces données tout seul.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}
demarrer();
