// IGTMAPSIG : les cartes thématiques (phase 6) : colorer les régions ou les départements selon une valeur
// (carte choroplèthe), ou y dessiner des cercles proportionnels, avec une légende qui se fait toute seule.
// Le bouton 🗺, sous le bouton 📂, ouvre le panneau des réglages (voir index.html).
// A besoin de carte.js, mesures.js, app.js et regions.js, chargés avant lui.

// ---------- Les données qu'on peut cartographier ----------
// genre : « quantite » (un stock, qu'on additionne : population, surface…) ou « taux » (un rapport : densité, évolution).
const popDe = (f, niveau) => population && population[niveau][f.properties.nom];
const DONNEES_CARTE = {
  pop21: {nom: 'Population en 2021', unite: 'hab.', genre: 'quantite', decimales: 0, source: 'INS, RGPH 2021',
    valeur: (f, n) => { const p = popDe(f, n); return p ? p[1] : null; }},
  pop14: {nom: 'Population en 2014', unite: 'hab.', genre: 'quantite', decimales: 0, source: 'INS, RGPH 2014',
    valeur: (f, n) => { const p = popDe(f, n); return p ? p[0] : null; }},
  evol: {nom: 'Évolution de la population de 2014 à 2021', unite: '%', genre: 'taux', decimales: 1, source: 'INS, RGPH 2014 et 2021',
    valeur: (f, n) => { const p = popDe(f, n); return p ? (p[1] / p[0] - 1) * 100 : null; }},
  densite: {nom: 'Densité de population en 2021', unite: 'hab./km²', genre: 'taux', decimales: 0, source: 'INS, RGPH 2021',
    valeur: (f, n) => { const p = popDe(f, n); return p ? p[1] / f.properties.surface_km2 : null; }},
  surface: {nom: 'Surface', unite: 'km²', genre: 'quantite', decimales: 0, source: 'limites CNTIG / OCHA (2018)',
    valeur: f => f.properties.surface_km2},
  points: {nom: 'Points collectés', unite: 'points', unite1: 'point', genre: 'quantite', decimales: 0, source: 'tes relevés',
    valeur: f => elements.filter(el => typeDe(el) === 'point' && dansRegion(el.lat, el.lng, f)).length}
};
const NIVEAUX = {regions: 'par région', departements: 'par département'};

// ---------- Les couleurs (palettes de ColorBrewer, du plus clair au plus foncé, pour 3 à 7 classes) ----------
const PALETTES = {
  oranges: {nom: 'Oranges', 3: ['#fee6ce', '#fdae6b', '#e6550d'], 4: ['#feedde', '#fdbe85', '#fd8d3c', '#d94701'],
    5: ['#feedde', '#fdbe85', '#fd8d3c', '#e6550d', '#a63603'], 6: ['#feedde', '#fdd0a2', '#fdae6b', '#fd8d3c', '#e6550d', '#a63603'],
    7: ['#feedde', '#fdd0a2', '#fdae6b', '#fd8d3c', '#f16913', '#d94801', '#8c2d04']},
  verts: {nom: 'Verts', 3: ['#e5f5e0', '#a1d99b', '#31a354'], 4: ['#edf8e9', '#bae4b3', '#74c476', '#238b45'],
    5: ['#edf8e9', '#bae4b3', '#74c476', '#31a354', '#006d2c'], 6: ['#edf8e9', '#c7e9c0', '#a1d99b', '#74c476', '#31a354', '#006d2c'],
    7: ['#edf8e9', '#c7e9c0', '#a1d99b', '#74c476', '#41ab5d', '#238b45', '#005a32']},
  bleus: {nom: 'Bleus', 3: ['#deebf7', '#9ecae1', '#3182bd'], 4: ['#eff3ff', '#bdd7e7', '#6baed6', '#2171b5'],
    5: ['#eff3ff', '#bdd7e7', '#6baed6', '#3182bd', '#08519c'], 6: ['#eff3ff', '#c6dbef', '#9ecae1', '#6baed6', '#3182bd', '#08519c'],
    7: ['#eff3ff', '#c6dbef', '#9ecae1', '#6baed6', '#4292c6', '#2171b5', '#084594']},
  violets: {nom: 'Violets', 3: ['#efedf5', '#bcbddc', '#756bb1'], 4: ['#f2f0f7', '#cbc9e2', '#9e9ac8', '#6a51a3'],
    5: ['#f2f0f7', '#cbc9e2', '#9e9ac8', '#756bb1', '#54278f'], 6: ['#f2f0f7', '#dadaeb', '#bcbddc', '#9e9ac8', '#756bb1', '#54278f'],
    7: ['#f2f0f7', '#dadaeb', '#bcbddc', '#9e9ac8', '#807dba', '#6a51a3', '#4a1486']},
  rouges: {nom: 'Rouges', 3: ['#fee0d2', '#fc9272', '#de2d26'], 4: ['#fee5d9', '#fcae91', '#fb6a4a', '#cb181d'],
    5: ['#fee5d9', '#fcae91', '#fb6a4a', '#de2d26', '#a50f15'], 6: ['#fee5d9', '#fcbba1', '#fc9272', '#fb6a4a', '#de2d26', '#a50f15'],
    7: ['#fee5d9', '#fcbba1', '#fc9272', '#fb6a4a', '#ef3b2c', '#cb181d', '#99000d']}
};
// k couleurs d'une palette (pour 1 ou 2 classes, les plus foncées de la palette à 3 classes)
const couleursDe = (palette, k) => k >= 3 ? PALETTES[palette][k] : PALETTES[palette][3].slice(3 - k);

// ---------- La discrétisation : découper les valeurs en classes ----------
// Chaque méthode reçoit les valeurs triées (de la plus petite à la plus grande) et le nombre de classes, et rend
// la borne haute de chaque classe sauf la dernière (la dernière s'arrête au maximum). Une valeur égale à une borne
// va dans la classe du dessous.
const DISCRETISATIONS = {
  quantiles: {nom: 'effectifs égaux (quantiles)', bornes: (v, k) => Array.from({length: k - 1}, (_, i) => v[Math.ceil((i + 1) * v.length / k) - 1])},
  egales: {nom: 'amplitudes égales', bornes: (v, k) => Array.from({length: k - 1}, (_, i) => v[0] + (i + 1) * (v[v.length - 1] - v[0]) / k)},
  jenks: {nom: 'seuils naturels (Jenks)', bornes: (v, k) => jenks(v, k)}
};
// Seuils naturels de Jenks (méthode de Fisher) : les classes qui rendent les valeurs d'une même classe les plus proches
// possible les unes des autres (la plus petite somme des carrés des écarts à la moyenne de chaque classe).
function jenks(v, k) {
  const n = v.length;
  if (k >= n) return v.slice(0, n - 1);
  const bas = Array.from({length: n + 1}, () => new Array(k + 1).fill(0));
  const cout = Array.from({length: n + 1}, () => new Array(k + 1).fill(Infinity));
  for (let j = 1; j <= k; j++) { bas[1][j] = 1; cout[1][j] = 0; }
  for (let l = 2; l <= n; l++) {
    let s1 = 0, s2 = 0, w = 0, ecart = 0;
    for (let m = 1; m <= l; m++) {
      const i3 = l - m + 1, x = v[i3 - 1];
      s1 += x; s2 += x * x; w++;
      ecart = s2 - s1 * s1 / w;
      if (i3 > 1) for (let j = 2; j <= k; j++) {
        if (cout[l][j] >= ecart + cout[i3 - 1][j - 1]) { bas[l][j] = i3; cout[l][j] = ecart + cout[i3 - 1][j - 1]; }
      }
    }
    bas[l][1] = 1; cout[l][1] = ecart;
  }
  const bornes = [];
  let fin = n;
  for (let j = k; j >= 2; j--) { fin = bas[fin][j] - 1; bornes.unshift(v[fin - 1]); }
  return bornes;
}
// Les classes d'une liste de valeurs : {bornes, couleurs}. Quand il y a des baisses et des hausses (une évolution),
// une borne sépare toujours les valeurs négatives (en bleu) des autres (dans la palette choisie).
function classerValeurs(valeurs, k, methode, palette) {
  const v = valeurs.slice().sort((a, b) => a - b), f = DISCRETISATIONS[methode].bornes;
  const propres = b => [...new Set(b)].filter(x => x < v[v.length - 1]); // sans bornes en double ni de classe vide au bout
  if (v[0] < 0 && v[v.length - 1] > 0) {
    const neg = v.filter(x => x < 0), pos = v.filter(x => x >= 0);
    const kNeg = neg.length > 3 && k >= 5 ? 2 : 1, kPos = Math.max(1, k - kNeg);
    const bNeg = kNeg > 1 ? [...new Set(f(neg, kNeg))].filter(x => x < neg[neg.length - 1]) : [];
    const bPos = pos.length > 1 && kPos > 1 ? [...new Set(f(pos, kPos))].filter(x => x < pos[pos.length - 1]) : [];
    const bleus = palette === 'bleus' ? ['#54278f', '#9e9ac8'] : ['#2171b5', '#9ecae1'];
    return {bornes: [...bNeg, neg[neg.length - 1], ...bPos],
      couleurs: [...(bNeg.length ? bleus : [bleus[1]]), ...couleursDe(palette, bPos.length + 1)]};
  }
  const bornes = methode === 'egales' ? f(v, k) : propres(f(v, k));
  return {bornes, couleurs: couleursDe(palette, bornes.length + 1)};
}
const classeDe = (x, bornes) => bornes.filter(b => x > b).length;

// ---------- Un point bien à l'intérieur de chaque région, pour y placer son cercle ----------
function aireAnneau(a) { let s = 0; for (let i = 0, j = a.length - 1; i < a.length; j = i++) s += (a[j][0] - a[i][0]) * (a[j][1] + a[i][1]); return s / 2; }
function pointInterieur(f) {
  if (f.pointInterieur) return f.pointInterieur;
  // Le centre de gravité du plus grand morceau…
  const anneau = polygonesDe(f.geometry).map(p => p[0]).sort((a, b) => Math.abs(aireAnneau(b)) - Math.abs(aireAnneau(a)))[0];
  let sx = 0, sy = 0, s = 0;
  for (let i = 0, j = anneau.length - 1; i < anneau.length; j = i++) {
    const c = anneau[j][0] * anneau[i][1] - anneau[i][0] * anneau[j][1];
    sx += (anneau[j][0] + anneau[i][0]) * c; sy += (anneau[j][1] + anneau[i][1]) * c; s += c;
  }
  let lng = sx / (3 * s), lat = sy / (3 * s);
  // … ou, s'il tombe dehors (une région en forme de croissant), le point de la grille le plus loin des bords.
  if (!dansRegion(lat, lng, f)) {
    const [x1, y1, x2, y2] = f.cadre, distBord = (x, y) => Math.min(...anneau.slice(1).map((q, i) => {
      const p = anneau[i], dx = q[0] - p[0], dy = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(x - p[0] - t * dx, y - p[1] - t * dy);
    }));
    let meilleur = -1;
    for (let a = 0.5; a < 15; a++) for (let b = 0.5; b < 15; b++) {
      const x = x1 + (x2 - x1) * a / 15, y = y1 + (y2 - y1) * b / 15;
      if (!dansRegion(y, x, f)) continue;
      const d = distBord(x, y);
      if (d > meilleur) { meilleur = d; lng = x; lat = y; }
    }
  }
  return (f.pointInterieur = [lat, lng]);
}

// ---------- La carte thématique sur la carte, et sa légende ----------
// etatThematique décrit ce qui est dessiné (réglages, valeurs, classes ou cercles, légende) : la mise en page
// (miseenpage.js) s'en sert pour redessiner la même carte sur une page A4.
let coucheThematique = null, legendeThematique = null, etatThematique = null;
function effacerThematique() {
  if (coucheThematique) map.removeLayer(coucheThematique);
  if (legendeThematique) legendeThematique.remove();
  coucheThematique = legendeThematique = etatThematique = null;
}
// « 2,5 % », « −14,9 % » ou « 1 234 567 »
const valeurFr = (x, d) => nombreFr(x, d.decimales).replace('-', '−') + (d.unite === '%' ? ' %' : '');
const arrondiJoli = x => { const p = 10 ** (Math.floor(Math.log10(x)) - 1); return Math.round(x / p) * p; }; // 2 chiffres significatifs

// Les cercles de référence de la légende, emboîtés, en SVG. R : le rayon du plus grand cercle de la carte, en pixels.
// Les étiquettes restent séparées d'au moins 14 pixels, même quand les cercles sont presque de la même taille.
function svgCerclesLegende(e, R, taillePolice = 11) {
  const rayon = x => R * Math.sqrt(x / e.vmax), cx = R + 3, haut = 8, bas = haut + 2 * R;
  let y = -Infinity;
  const refs = e.refs.map(x => { const r = rayon(x), sommet = bas - 2 * r; y = Math.max(sommet, y + taillePolice + 3); return {x, r, sommet, y}; });
  const H = Math.max(bas, refs[refs.length - 1].y + 6) + 3, W = 2 * R + 8 + 9 * taillePolice;
  let svg = '<svg class="cercles-legende" width="' + W + '" height="' + H.toFixed(0) + '" viewBox="0 0 ' + W + ' ' + H.toFixed(0) + '" font-size="' + taillePolice + '">';
  refs.forEach(c => {
    svg += '<circle cx="' + cx + '" cy="' + (bas - c.r).toFixed(1) + '" r="' + c.r.toFixed(1) + '" fill="' + e.couleur + '" fill-opacity=".35" stroke="#555"/>' +
      '<polyline points="' + cx + ',' + c.sommet.toFixed(1) + ' ' + (2 * R + 4) + ',' + c.sommet.toFixed(1) + ' ' + (2 * R + 10) + ',' + c.y.toFixed(1) + '" fill="none" stroke="#999" stroke-dasharray="2 2"/>' +
      '<text x="' + (2 * R + 13) + '" y="' + (c.y + taillePolice * 0.35).toFixed(1) + '" fill="#333">' + valeurFr(c.x, e.d) +
      (e.d.unite === '%' ? '' : ' ' + (c.x < 2 && e.d.unite1 ? e.d.unite1 : e.d.unite)) + '</text>';
  });
  return svg + '</svg>';
}

function dessinerThematique(r) { // r : {niveau, donnee, mode, classes, methode, palette}
  effacerThematique();
  const d = DONNEES_CARTE[r.donnee], unites = r.niveau === 'regions' ? regions : departements;
  const vals = new Map();
  unites.forEach(f => { const x = d.valeur(f, r.niveau); if (x !== null && isFinite(x)) vals.set(f, x); });
  if (!vals.size) return 'Pas de données à cartographier.';
  if (r.donnee === 'points' && ![...vals.values()].some(x => x > 0)) return 'Tu n\'as encore collecté aucun point en Côte d\'Ivoire : rien à cartographier.';
  const e = {r, d, unites, vals, titre: d.nom, sousTitre: (d.unite === '%' ? 'en %' : 'en ' + d.unite) + ', ' + NIVEAUX[r.niveau], source: d.source};
  if (r.mode === 'cercles') {
    e.R = r.niveau === 'regions' ? 30 : 20;
    e.vmax = Math.max(...vals.values());
    e.couleur = couleursDe(r.palette, 5)[3];
    // Les valeurs des cercles de la légende, arrondies ; pour un nombre de points, des nombres entiers (pas de « 0,25 point »)
    e.refs = [...new Set([e.vmax, e.vmax / 4, e.vmax / 16].map(x => d.decimales ? arrondiJoli(x) : Math.round(arrondiJoli(x))))].filter(x => x > 0 && x <= e.vmax * 1.05);
    e.note = 'La surface des cercles est proportionnelle à la valeur.';
    const cercles = [...vals].filter(([, x]) => x > 0).sort((a, b) => b[1] - a[1]).map(([f, x]) =>
      L.circleMarker(pointInterieur(f), {pane: 'limites', interactive: false, radius: e.R * Math.sqrt(x / e.vmax), color: '#fff', weight: 1,
        fillColor: e.couleur, fillOpacity: 0.75}));
    coucheThematique = L.layerGroup([L.geoJSON({type: 'FeatureCollection', features: unites},
      {pane: 'limites', interactive: false, style: {color: '#888', weight: 1, fill: false}}), ...cercles]).addTo(map);
  } else {
    const {bornes, couleurs} = classerValeurs([...vals.values()], r.classes, r.methode, r.palette);
    const k = bornes.length + 1, toutes = [...vals.values()];
    e.couleurDe = f => vals.has(f) ? couleurs[classeDe(vals.get(f), bornes)] : null;
    // Une ligne par classe, de la plus forte à la plus faible, avec le nombre d'unités de la classe
    e.classes = [];
    for (let c = k - 1; c >= 0; c--) {
      const dans = toutes.filter(x => classeDe(x, bornes) === c), intervalles = r.methode === 'egales' && bornes.every(b => b >= 0) || !dans.length;
      const de = intervalles ? (c ? bornes[c - 1] : Math.min(...toutes)) : Math.min(...dans);
      const a = intervalles ? (c < k - 1 ? bornes[c] : Math.max(...toutes)) : Math.max(...dans);
      e.classes.push({couleur: couleurs[c], texte: de === a ? valeurFr(de, d) : valeurFr(de, d) + ' à ' + valeurFr(a, d), effectif: dans.length});
    }
    if (vals.size < unites.length) e.classes.push({couleur: '#fff', texte: 'pas de donnée', vide: true});
    e.note = pluriel(k, 'classe') + ', ' + DISCRETISATIONS[r.methode].nom + '. Entre parenthèses : le nombre de ' + (r.niveau === 'regions' ? 'régions' : 'départements') + '.';
    coucheThematique = L.geoJSON({type: 'FeatureCollection', features: unites}, {pane: 'limites', interactive: false,
      style: f => vals.has(f) ? {color: '#fff', weight: 1, fillColor: e.couleurDe(f), fillOpacity: 0.8}
        : {color: '#999', weight: 1, fillColor: '#fff', fillOpacity: 0.6}}).addTo(map);
  }
  etatThematique = e;
  const html = '<b>' + e.titre + '</b><br><small>' + e.sousTitre + '</small>' +
    (r.mode === 'cercles' ? svgCerclesLegende(e, e.R)
      : e.classes.map(c => '<div><i style="background:' + c.couleur + (c.vide ? ';border:1px solid #999' : '') + '"></i>' + c.texte +
        (c.vide ? '' : ' <span class="effectif">(' + c.effectif + ')</span>') + '</div>').join('')) +
    '<small>' + e.note + '</small><small>Source : ' + e.source + '.</small>';
  const Legende = L.Control.extend({
    options: {position: 'topleft'},
    onAdd() { const div = L.DomUtil.create('div', 'legende legende-thematique'); L.DomEvent.disableClickPropagation(div); replier(div); div.innerHTML = html; return div; }
  });
  legendeThematique = new Legende().addTo(map);
  return null;
}
map.on('elementschange', () => { if (etatThematique && etatThematique.r.donnee === 'points') dessinerThematique(etatThematique.r); });

// ---------- Le bouton 🗺 et le panneau des réglages ----------
const ControleThematique = L.Control.extend({
  options: {position: 'topright'},
  onAdd() {
    const div = L.DomUtil.create('div', 'leaflet-bar controle-import');
    div.innerHTML = '<a href="#" id="btn-thematique" title="Carte thématique" role="button">🗺</a>';
    L.DomEvent.disableClickPropagation(div);
    return div;
  }
});
new ControleThematique().addTo(map);
$('th-donnee').innerHTML = Object.entries(DONNEES_CARTE).map(([k, d]) => '<option value="' + k + '">' + d.nom + '</option>').join('');
$('th-palette').innerHTML = Object.entries(PALETTES).map(([k, p]) => '<option value="' + k + '">' + p.nom + '</option>').join('');
$('th-methode').innerHTML = Object.entries(DISCRETISATIONS).map(([k, m]) => '<option value="' + k + '">' + m.nom[0].toUpperCase() + m.nom.slice(1) + '</option>').join('');
$('th-classes').innerHTML = [3, 4, 5, 6, 7].map(k => '<option' + (k === 5 ? ' selected' : '') + '>' + k + '</option>').join('');
// Les conseils de cartographe, selon la donnée et la représentation choisies
function majPanneauThematique() {
  const d = DONNEES_CARTE[$('th-donnee').value];
  $('th-mode').options[1].disabled = d.genre === 'taux';
  if (d.genre === 'taux') $('th-mode').value = 'couleurs';
  const cercles = $('th-mode').value === 'cercles';
  $('th-options-couleurs').style.display = cercles ? 'none' : '';
  $('th-conseil').innerHTML = d.genre === 'taux'
    ? 'Un taux ou une densité se représente par des <b>couleurs</b> : les cercles proportionnels sont réservés aux quantités.' +
      (d.unite === '%' ? ' Les baisses sont en bleu, les hausses dans la couleur choisie.' : '')
    : cercles ? 'Bon choix : une quantité se représente par des <b>cercles proportionnels</b>.'
    : 'Conseil de cartographe : une quantité (comme une population) se représente plutôt par des <b>cercles proportionnels</b>. ' +
      'Avec des couleurs, une grande région paraît plus importante qu\'elle ne l\'est.';
}
['th-donnee', 'th-mode'].forEach(id => $(id).addEventListener('change', majPanneauThematique));
majPanneauThematique();
$('btn-thematique').onclick = e => { e.preventDefault(); map.closePopup(); document.body.classList.toggle('thematique'); };
$('th-fermer').onclick = () => document.body.classList.remove('thematique');
$('th-effacer').onclick = () => { effacerThematique(); document.body.classList.remove('thematique'); };
$('th-afficher').onclick = () => {
  if (!regions.length) { alert('Les régions ne sont pas encore chargées. Ouvre l\'application une fois avec internet.'); return; }
  const r = {niveau: $('th-niveau').value, donnee: $('th-donnee').value, mode: $('th-mode').value,
    classes: Number($('th-classes').value), methode: $('th-methode').value, palette: $('th-palette').value};
  const erreur = dessinerThematique(r);
  if (erreur) { alert(erreur); return; }
  document.body.classList.remove('thematique');
  map.fitBounds(L.geoJSON({type: 'FeatureCollection', features: regions}).getBounds(), {padding: [10, 10]});
};
