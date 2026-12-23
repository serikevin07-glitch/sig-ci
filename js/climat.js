// IGTMAPSIG : le climat : la carte de la pluie annuelle, le climat en mode Info et le diagramme ombrothermique.
// Données : TerraClimate v1.1 (J. T. Abatzoglou et al., 2026, University of California Merced), licence CC BY 4.0.
// Moyennes de 1991 à 2020, calculées pour IGTMAPSIG à partir des 30 années de données mensuelles.
// La température d'un mois est la moyenne de sa maximale et de sa minimale.
// A besoin de carte.js, mesures.js, app.js, regions.js et analyses.js, chargés avant lui.

const SOURCE_CLIMAT = 'Climat : <a href="https://www.climatologylab.org/terraclimate.html">TerraClimate v1.1</a> (<a href="https://creativecommons.org/licenses/by/4.0/deed.fr">CC BY 4.0</a>)';
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const somme = liste => liste.reduce((a, b) => a + b, 0);

// ---------- La carte de la pluie annuelle ----------
// Une image préparée à l'avance (donnees/pluie.png) : chaque couleur est une classe de pluie par an.
// Couleurs du plus clair au plus foncé (palette « YlGnBu » de ColorBrewer), et les limites des classes (mm par an).
const COULEURS_PLUIE = ['#ffffcc', '#d9f0a3', '#addd8e', '#78c679', '#41ab5d', '#1d91c0', '#225ea8', '#081d58'];
const BORNES_PLUIE = [1100, 1200, 1300, 1400, 1600, 1800, 2000];
const couchePluie = L.imageOverlay(adresseDonnee('pluie.png'), [[4.3606, -8.5841], [10.7457, -2.4941]],
  {pane: 'limites', opacity: 0.75, interactive: false, attribution: SOURCE_CLIMAT}); // pane : voir regions.js
controleCouches.addOverlay(couchePluie, 'Pluie annuelle (1991-2020)');
couchePluie.on('error', () => {
  map.removeLayer(couchePluie);
  alert('La carte de la pluie n\'est pas encore sur ce téléphone. Ouvre l\'application une fois avec internet.');
});

const LegendePluie = L.Control.extend({
  options: {position: 'topleft'},
  onAdd() {
    const div = L.DomUtil.create('div', 'legende');
    L.DomEvent.disableClickPropagation(div);
    replier(div); // dans regions.js
    const mm = x => nombreFr(x, 0);
    const textes = COULEURS_PLUIE.map((c, i) => i === 0 ? 'moins de ' + mm(BORNES_PLUIE[0])
      : i === BORNES_PLUIE.length ? 'plus de ' + mm(BORNES_PLUIE[i - 1])
      : mm(BORNES_PLUIE[i - 1]) + ' à ' + mm(BORNES_PLUIE[i]));
    div.innerHTML = '<b>Pluie par an (mm)</b>' +
      textes.map((t, i) => '<div><i style="background:' + COULEURS_PLUIE[i] + '"></i>' + t + '</div>').join('') +
      '<small>Moyenne de 1991 à 2020 (TerraClimate v1.1). En mode Info, touche la carte pour voir le diagramme ombrothermique.</small>';
    return div;
  }
});
const legendePluie = new LegendePluie();
map.on('overlayadd', e => { if (e.layer === couchePluie) legendePluie.addTo(map); });
map.on('overlayremove', e => { if (e.layer === couchePluie) legendePluie.remove(); });

// ---------- Le climat d'un lieu ----------
// donnees/climat.json : une grille de carrés de 0,2° de côté (environ 22 km). Chaque carré donne
// les 12 pluies mensuelles (mm) puis les 12 températures moyennes (en dixièmes de °C), ou 0 hors du pays.
let climat = null;

// Le climat d'un lieu : {pluie: [12 mois, en mm], temp: [12 mois, en °C]}, ou null.
// Au bord de la mer ou de la frontière, si le carré du lieu est vide, on prend le carré voisin le plus proche.
function climatA(lat, lng) {
  if (!climat) return null;
  const y = (climat.nord - lat) / climat.pas, x = (lng - climat.ouest) / climat.pas;
  let choisi = null, dmin = Infinity;
  for (let i = Math.floor(y) - 1; i <= Math.floor(y) + 1; i++) {
    for (let j = Math.floor(x) - 1; j <= Math.floor(x) + 1; j++) {
      const carre = climat.grille[i] && climat.grille[i][j];
      if (!carre) continue;
      const d = (i + 0.5 - y) ** 2 + (j + 0.5 - x) ** 2; // distance au centre du carré
      if (d < dmin) { dmin = d; choisi = carre; }
    }
  }
  return choisi && {pluie: choisi.slice(0, 12), temp: choisi.slice(12).map(t => t / 10)};
}
// « 1 239 mm de pluie par an, 26,6 °C en moyenne » : pour la bulle du mode Info (dans regions.js).
// (&nbsp; : une espace qui ne coupe pas la ligne entre un nombre et son unité.)
const texteClimat = c => nombreFr(somme(c.pluie), 0) + '&nbsp;mm de pluie par an, ' + nombreFr(somme(c.temp) / 12, 1) + '&nbsp;°C en moyenne';

// Chargé dès l'ouverture : le mode Info en a besoin, même quand la carte de la pluie est cachée.
lireDonnee('climat.json')
  .then(rep => { if (!rep.ok) throw new Error('erreur ' + rep.status); return rep.json(); })
  .then(c => { climat = c; })
  .catch(e => console.warn('Climat indisponible :', e));

// ---------- Le diagramme ombrothermique (de Gaussen) ----------
// Les barres : la pluie de chaque mois (P, en mm). La courbe : la température moyenne (T, en °C).
// L'échelle des températures est le double de celle des pluies (10 °C à la hauteur de 20 mm) :
// un mois est sec quand sa barre ne dépasse pas la courbe, c'est-à-dire quand P ≤ 2T.
const estSec = (c, k) => c.pluie[k] <= 2 * c.temp[k];

function svgDiagramme(c) {
  const W = 320, H = 190, G = 36, D = 30, HAUT = 20, BAS = 22; // taille du dessin et marges
  const pmax = Math.max(100, Math.ceil(Math.max(...c.pluie) / 100) * 100);
  const lm = (W - G - D) / 12; // largeur d'un mois
  const y = mm => +(H - BAS - mm / pmax * (H - HAUT - BAS)).toFixed(1); // hauteur sur le dessin d'une pluie en mm
  let s = '<svg class="diagramme" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Diagramme ombrothermique">';
  // Graduations des pluies (à gauche) et des températures (à droite, T = P / 2)
  const pasP = pmax > 200 ? 100 : 50;
  for (let v = 0; v <= pmax; v += pasP) {
    s += '<line class="grille" x1="' + G + '" x2="' + (W - D) + '" y1="' + y(v) + '" y2="' + y(v) + '"/>' +
      '<text x="' + (G - 4) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>';
  }
  const pasT = [5, 10, 20, 25, 50].find(p => y(0) - y(2 * p) >= 15) || 50;
  for (let v = 0; v <= 50; v += pasT) s += '<text class="t" x="' + (W - D + 4) + '" y="' + (y(2 * v) + 4) + '">' + v + '</text>';
  s += '<text x="2" y="12">mm</text><text class="t" x="' + (W - 2) + '" y="12" text-anchor="end">°C</text>';
  // Les barres de pluie : en orange pour les mois secs
  c.pluie.forEach((p, k) => {
    s += '<rect class="' + (estSec(c, k) ? 'sec' : 'pluie') + '" x="' + (G + k * lm + 2).toFixed(1) + '" y="' + y(p) +
      '" width="' + (lm - 4).toFixed(1) + '" height="' + (y(0) - y(p)).toFixed(1) + '"/>';
  });
  // La courbe des températures, et l'initiale de chaque mois
  const pts = c.temp.map((t, k) => [(G + (k + 0.5) * lm).toFixed(1), y(2 * t)]);
  s += '<polyline class="temp" points="' + pts.map(p => p.join(',')).join(' ') + '"/>' +
    pts.map(([x, yt]) => '<circle cx="' + x + '" cy="' + yt + '" r="2.5"/>').join('') +
    'JFMAMJJASOND'.split('').map((m, k) => '<text x="' + pts[k][0] + '" y="' + (H - BAS + 15) + '" text-anchor="middle">' + m + '</text>').join('');
  return s + '</svg>';
}

function montrerDiagramme(lat, lng) { // appelée par le bouton de la bulle du mode Info
  const c = climatA(lat, lng);
  if (!c) return;
  const d = departementA(lat, lng); // dans regions.js
  effacerAnalyse(); // dans analyses.js
  map.closePopup();
  entourer([lat, lng]);
  const secs = MOIS.filter((m, k) => estSec(c, k));
  const kPluie = c.pluie.indexOf(Math.max(...c.pluie)), kChaud = c.temp.indexOf(Math.max(...c.temp));
  const degres = t => t.toFixed(1).replace('.', ',');
  const html = '<b>Diagramme ombrothermique</b>' +
    '<div class="sous-titre">Lieu entouré en orange' + (d ? ' (département : ' + esc(d.properties.nom) + ')' : '') +
    '. Moyennes de 1991 à 2020 sur un carré d\'environ 22 km (TerraClimate v1.1).</div>' +
    '<div class="resume">' + texteClimat(c) +
    '<br>' + (secs.length ? 'Mois secs (P ≤ 2T) : ' + secs.length + ' (' + secs.join(', ') + ')' : 'Aucun mois sec (P ≤ 2T)') +
    '<br>Plus pluvieux : ' + MOIS[kPluie] + ' (' + c.pluie[kPluie] + '&nbsp;mm) · plus chaud : ' + MOIS[kChaud] + ' (' + degres(c.temp[kChaud]) + '&nbsp;°C)' +
    ' · amplitude thermique : ' + degres(Math.max(...c.temp) - Math.min(...c.temp)) + '&nbsp;°C</div>' +
    svgDiagramme(c) +
    '<div class="cles"><i style="background:#4a90d9"></i>pluie (P, mm)<i style="background:#ff9800"></i>mois sec<i class="cle-temp" style="background:#d32f2f"></i>température (T, °C)</div>' +
    // Le tableau des valeurs : de quoi refaire le diagramme à la main.
    '<details><summary>Valeurs de chaque mois</summary><table class="tableau-climat">' +
    '<tr><th>Mois</th><th>P (mm)</th><th>T (°C)</th><th>2T</th><th>Sec ?</th></tr>' +
    MOIS.map((m, k) => '<tr><td>' + m + '</td><td>' + c.pluie[k] + '</td><td>' + degres(c.temp[k]) + '</td><td>' + degres(2 * c.temp[k]) +
      '</td><td>' + (estSec(c, k) ? '<b class="oui">oui</b>' : 'non') + '</td></tr>').join('') +
    '<tr class="total"><td>Année</td><td>' + nombreFr(somme(c.pluie), 0) + '</td><td>' + degres(somme(c.temp) / 12) + '</td><td></td><td>' + secs.length + ' mois</td></tr>' +
    '</table></details>';
  montrerResultat(html);
  document.body.classList.add('grand'); // un panneau plus haut que pour les autres analyses (voir style.css)
  // Si le panneau cache le lieu, la carte se décale pour le montrer au milieu de la partie restée visible.
  const haut = document.getElementById('panneau-analyse').getBoundingClientRect().top, pt = map.latLngToContainerPoint([lat, lng]);
  if (haut > 140 && (pt.y > haut - 30 || pt.y < 80)) map.panBy(pt.subtract(L.point(map.getSize().x / 2, (60 + haut) / 2)));
}
