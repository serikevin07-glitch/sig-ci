// IGTMAPSIG : le relief : la carte des altitudes, l'altitude en mode Info et le profil topographique des lignes.
// Données : SRTM (NASA / USGS), d'après les Terrain Tiles sur AWS. Chaque valeur est l'altitude moyenne
// d'un carré de 30 secondes d'arc (environ 925 m de côté) : les sommets réels sont un peu plus hauts.
// A besoin de carte.js, mesures.js, app.js, regions.js et analyses.js, chargés avant lui.

const SOURCE_RELIEF = 'Altitude : SRTM (NASA / USGS), <a href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles</a>';

// ---------- La carte des altitudes ----------
// Une image préparée à l'avance (donnees/relief.png) : chaque couleur est une classe d'altitude,
// du vert (les plaines) au marron (les montagnes), comme dans un atlas.
const COULEURS_RELIEF = ['#2e7d32', '#66a84a', '#a9cf73', '#e6e69a', '#e9cf8a', '#cfa36a', '#a8723f', '#734a24'];
const BORNES_RELIEF = [100, 200, 300, 400, 500, 700, 1000];
const coucheRelief = L.imageOverlay(adresseDonnee('relief.png'), [[4.3606, -8.5841], [10.7457, -2.4941]],
  {pane: 'limites', opacity: 0.75, interactive: false, attribution: SOURCE_RELIEF}); // pane : voir regions.js
controleCouches.addOverlay(coucheRelief, 'Altitude (relief)');
coucheRelief.on('error', () => {
  map.removeLayer(coucheRelief);
  alert('La carte des altitudes n\'est pas encore sur ce téléphone. Ouvre l\'application une fois avec internet.');
});

const LegendeRelief = L.Control.extend({
  options: {position: 'topleft'},
  onAdd() {
    const div = L.DomUtil.create('div', 'legende');
    L.DomEvent.disableClickPropagation(div);
    replier(div); // dans regions.js
    const m = x => nombreFr(x, 0);
    const textes = COULEURS_RELIEF.map((c, i) => i === 0 ? 'moins de ' + m(BORNES_RELIEF[0])
      : i === BORNES_RELIEF.length ? 'plus de ' + m(BORNES_RELIEF[i - 1])
      : m(BORNES_RELIEF[i - 1]) + ' à ' + m(BORNES_RELIEF[i]));
    div.innerHTML = '<b>Altitude (m)</b>' +
      textes.map((t, i) => '<div><i style="background:' + COULEURS_RELIEF[i] + '"></i>' + t + '</div>').join('') +
      '<small>SRTM (NASA). Moyennes de carrés d\'environ 1 km. Le bouton ⛰ d\'une ligne donne son profil topographique.</small>';
    return div;
  }
});
const legendeRelief = new LegendeRelief();
map.on('overlayadd', e => { if (e.layer === coucheRelief) legendeRelief.addTo(map); });
map.on('overlayremove', e => { if (e.layer === coucheRelief) legendeRelief.remove(); });

// ---------- L'altitude d'un lieu ----------
// donnees/altitude.json : pour chaque ligne de la grille (du nord au sud), la première altitude,
// puis la différence avec la case précédente (le fichier est ainsi plus léger).
let altitude = null; // {nord, ouest, pas, nl, nc, vide, h : toutes les altitudes, ligne après ligne}
lireDonnee('altitude.json')
  .then(rep => { if (!rep.ok) throw new Error('erreur ' + rep.status); return rep.json(); })
  .then(a => {
    const h = new Int16Array(a.nl * a.nc);
    a.lignes.forEach((ligne, i) => { let v = 0; ligne.forEach((d, j) => { v += d; h[i * a.nc + j] = v; }); });
    altitude = {nord: a.nord, ouest: a.ouest, pas: a.pas, nl: a.nl, nc: a.nc, vide: a.vide, h};
  })
  .catch(e => console.warn('Altitudes indisponibles :', e));

// L'altitude d'un lieu en mètres, ou null (hors de la grille, ou en mer).
// Elle est calculée à partir des 4 cases les plus proches, selon la distance à leur centre.
function altitudeA(lat, lng) {
  const A = altitude;
  if (!A || lat > A.nord || lat < A.nord - A.nl * A.pas || lng < A.ouest || lng > A.ouest + A.nc * A.pas) return null;
  const y = (A.nord - lat) / A.pas - 0.5, x = (lng - A.ouest) / A.pas - 0.5;
  const i = Math.floor(y), j = Math.floor(x), fy = y - i, fx = x - j;
  let somme = 0, poids = 0;
  [[0, 0, (1 - fy) * (1 - fx)], [0, 1, (1 - fy) * fx], [1, 0, fy * (1 - fx)], [1, 1, fy * fx]].forEach(([di, dj, p]) => {
    const v = A.h[Math.min(Math.max(i + di, 0), A.nl - 1) * A.nc + Math.min(Math.max(j + dj, 0), A.nc - 1)];
    if (v > A.vide) { somme += v * p; poids += p; }
  });
  return poids > 0.25 ? somme / poids : null;
}
// « environ 375 m » (à 5 m près : ce sont des moyennes, pas des mesures précises).
const arrondi5 = h => Math.round(h / 5) * 5;
const texteAltitude = h => 'environ ' + nombreFr(arrondi5(h), 0) + '&nbsp;m';

// ---------- Le profil topographique d'une ligne ----------
// On lit l'altitude tous les 100 m le long de la ligne (au plus 400 points).
function profilDe(coords) {
  const longs = coords.slice(1).map((c, k) => distanceM(coords[k], c)), total = longs.reduce((a, b) => a + b, 0);
  const n = Math.max(2, Math.min(400, Math.ceil(total / 100) + 1));
  const pts = [];
  let seg = 0, debut = 0; // le côté de la ligne où l'on se trouve, et la distance à son début
  for (let k = 0; k < n; k++) {
    const d = total * k / (n - 1);
    while (seg < longs.length - 1 && d > debut + longs[seg]) { debut += longs[seg]; seg++; }
    const t = longs[seg] ? Math.min(1, (d - debut) / longs[seg]) : 0, a = coords[seg], b = coords[seg + 1];
    const lat = a[0] + (b[0] - a[0]) * t, lng = a[1] + (b[1] - a[1]) * t;
    pts.push({d, lat, lng, h: altitudeA(lat, lng)});
  }
  return {total, pts};
}

const kmFr = m => nombreFr(m / 1000, m < 10000 ? 1 : 0) + '&nbsp;km';

function svgProfil(p, plusHaut) {
  const W = 320, H = 180, G = 40, D = 14, HAUT = 16, BAS = 30; // taille du dessin et marges
  const ok = p.pts.filter(q => q.h !== null), hs = ok.map(q => q.h);
  const hmin = Math.min(...hs), hmax = Math.max(...hs);
  const pasH = [10, 20, 25, 50, 100, 200, 250, 500].find(s => Math.max(hmax - hmin, 30) / s <= 4) || 500;
  const bas = Math.floor(hmin / pasH) * pasH, haut = Math.max(Math.ceil(hmax / pasH) * pasH, bas + pasH);
  const x = d => +(G + d / p.total * (W - G - D)).toFixed(1);
  const y = h => +(H - BAS - (h - bas) / (haut - bas) * (H - HAUT - BAS)).toFixed(1);
  let s = '<svg class="profil" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Profil topographique">';
  for (let v = bas; v <= haut; v += pasH) {
    s += '<line class="grille" x1="' + G + '" x2="' + (W - D) + '" y1="' + y(v) + '" y2="' + y(v) + '"/>' +
      '<text x="' + (G - 4) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + nombreFr(v, 0) + '</text>';
  }
  const pasD = [100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000].find(t => p.total / t <= 6) || 200000;
  for (let d = 0; d <= p.total + 1; d += pasD) {
    s += '<text x="' + x(d) + '" y="' + (H - BAS + 14) + '" text-anchor="middle">' + nombreFr(d / 1000, pasD < 1000 ? 1 : 0) + '</text>';
  }
  s += '<text x="2" y="11">m</text><text x="' + (G + W - D) / 2 + '" y="' + (H - 3) + '" text-anchor="middle">distance (km)</text>';
  // Le sol (en brun clair) et la ligne du profil ; un trou là où il n'y a pas d'altitude (en mer, hors de la grille)
  const morceaux = [];
  p.pts.forEach((q, k) => { if (q.h === null) return; if (!k || p.pts[k - 1].h === null) morceaux.push([]); morceaux[morceaux.length - 1].push(q); });
  morceaux.forEach(m => {
    const ligne = m.map(q => x(q.d) + ',' + y(q.h)).join(' ');
    s += '<polygon class="sol" points="' + x(m[0].d) + ',' + y(bas) + ' ' + ligne + ' ' + x(m[m.length - 1].d) + ',' + y(bas) + '"/>' +
      '<polyline class="trait" points="' + ligne + '"/>';
  });
  s += '<circle cx="' + x(plusHaut.d) + '" cy="' + y(plusHaut.h) + '" r="4"/>' +
    '<text class="lettre" x="' + G + '" y="' + (H - 3) + '" text-anchor="middle">A</text>' +
    '<text class="lettre" x="' + (W - D) + '" y="' + (H - 3) + '" text-anchor="middle">B</text>';
  return {svg: s + '</svg>', exageration: (p.total / (W - G - D)) / ((haut - bas) / (H - HAUT - BAS))};
}

function montrerProfil(id) { // appelée par le bouton de la bulle d'une ligne (analyses.js)
  const el = elements.find(e => e.id === id);
  if (!el || !el.coords || el.coords.length < 2) return;
  effacerAnalyse(); // dans analyses.js
  map.closePopup();
  if (!altitude) { montrerResultat('Les altitudes ne sont pas encore sur ce téléphone. Ouvre l\'application une fois avec internet.'); return; }
  const p = profilDe(el.coords), ok = p.pts.filter(q => q.h !== null);
  if (ok.length < 2) { montrerResultat('Pas d\'altitude pour cette ligne : elle est en dehors de la zone couverte (la Côte d\'Ivoire et ses abords).'); return; }
  let monte = 0, descend = 0;
  ok.forEach((q, k) => { if (k) { const dh = q.h - ok[k - 1].h; if (dh > 0) monte += dh; else descend -= dh; } });
  const plusHaut = ok.reduce((a, q) => q.h > a.h ? q : a), plusBas = ok.reduce((a, q) => q.h < a.h ? q : a);
  const dessin = svgProfil(p, plusHaut), e = dessin.exageration;
  const m = h => nombreFr(arrondi5(h), 0) + '&nbsp;m';
  const html = '<b>Profil topographique</b> de « ' + esc(el.nom) + ' »' +
    '<div class="sous-titre">De A (le premier point dessiné) à B. Altitudes SRTM, moyennes de carrés d\'environ 1 km : les petits reliefs n\'apparaissent pas.</div>' +
    '<div class="resume">Longueur : ' + kmFr(p.total) + ' · départ (A) : ' + (p.pts[0].h !== null ? m(p.pts[0].h) : '?') +
    ' · arrivée (B) : ' + (p.pts[p.pts.length - 1].h !== null ? m(p.pts[p.pts.length - 1].h) : '?') +
    '<br>Point le plus haut : ' + m(plusHaut.h) + ' (à ' + kmFr(plusHaut.d) + ' de A) · le plus bas : ' + m(plusBas.h) + ' (à ' + kmFr(plusBas.d) + ')' +
    '<br>Dénivelé : +' + m(monte) + ' en montée, −' + m(descend) + ' en descente' +
    '<br>Exagération verticale : ×' + nombreFr(e < 20 ? Math.round(e) : Math.round(e / 5) * 5, 0) + ' environ</div>' +
    dessin.svg;
  montrerResultat(html);
  document.body.classList.add('grand'); // le même panneau, plus haut, que le diagramme ombrothermique (voir style.css)
  // Sur la carte : la ligne en orange, ses deux bouts A et B, et son point le plus haut entouré
  L.polyline(el.coords, {color: ORANGE, weight: 6, opacity: 0.6, interactive: false}).addTo(coucheAnalyse);
  [[el.coords[0], 'A'], [el.coords[el.coords.length - 1], 'B']].forEach(([c, lettre]) =>
    L.circleMarker(c, {radius: 6, color: ORANGE, weight: 3, fillColor: '#fff', fillOpacity: 1, interactive: false})
      .bindTooltip(lettre, {permanent: true, direction: 'top', offset: [0, -6], className: 'etiquette-profil'}).addTo(coucheAnalyse));
  entourer([plusHaut.lat, plusHaut.lng]);
  const bas = document.getElementById('panneau-analyse').getBoundingClientRect().height + 60;
  // (les marges laissent de la place aux boutons de la carte, à gauche et à droite, et au panneau du bas)
  if (bas + 160 < map.getSize().y) map.fitBounds(L.latLngBounds(el.coords), {paddingTopLeft: [55, 95], paddingBottomRight: [75, bas], maxZoom: 15});
}
