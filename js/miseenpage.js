// IGTMAPSIG : la mise en page de la carte (phase 6) : titre, carte, légende, échelle, flèche du nord, sources et auteur,
// sur une page A4 à l'horizontale, à télécharger en image (PNG) ou en PDF, ou à partager.
// La carte est redessinée à partir des données : les limites, la carte thématique (bouton 🗺) et, si on veut, les noms
// et les points, lignes et zones collectés. Les fonds de carte (Plan, Relief, Satellite), les autres couches et les
// fichiers importés ne sont pas repris.
// A besoin de carte.js, mesures.js, app.js, regions.js et cartes.js, chargés avant lui.

const PAGE = {l: 1123, h: 794};                // A4 à l'horizontale, en pixels à 96 par pouce (1 pixel = 0,2646 mm)
const CADRE = {x: 30, y: 92, l: 720, h: 672};  // le cadre de la carte
const COLONNE = {x: 778, l: 315};              // la colonne de droite : la légende et les sources
const MM_PAR_PIXEL = 25.4 / 96;
const RAYON_TERRE = 6371008.8;                 // le rayon moyen de la Terre, en mètres

// La projection de Mercator, comme la carte à l'écran : longitude et latitude → coordonnées sur le plan (en radians)
const mercX = lng => lng * Math.PI / 180;
const mercY = lat => Math.log(Math.tan(Math.PI / 4 + Math.max(-85, Math.min(85, lat)) * Math.PI / 360));

// Le contour du pays : les côtés de région qui n'appartiennent qu'à une seule région (une limite intérieure est partagée par deux).
let contourPays = null;
function segmentsContour() {
  if (contourPays) return contourPays;
  const vus = new Map();
  regions.forEach(f => polygonesDe(f.geometry).forEach(p => p.forEach(a => {
    for (let i = 1; i < a.length; i++) {
      const k1 = a[i - 1].join(), k2 = a[i].join(), k = k1 < k2 ? k1 + '|' + k2 : k2 + '|' + k1;
      vus.set(k, vus.has(k) ? null : [a[i - 1], a[i]]);
    }
  })));
  return (contourPays = [...vus.values()].filter(Boolean));
}

// Un texte coupé en lignes d'au plus n caractères (à peu près la largeur de la colonne)
function couperTexte(texte, n) {
  const lignes = [];
  texte.split(' ').forEach(mot => {
    const derniere = lignes[lignes.length - 1];
    if (derniere !== undefined && (derniere + ' ' + mot).length <= n) lignes[lignes.length - 1] = derniere + ' ' + mot;
    else lignes.push(mot);
  });
  return lignes;
}
// « District autonome d'Abidjan » s'écrit « Abidjan » sur la carte
const nomCourt = nom => nom.replace(/^District autonome d(e |')/, '');
// La barre d'échelle mesure une longueur ronde, en mètres
const LONGUEURS_RONDES = [10, 20, 50, 100, 200, 250, 500, 1e3, 2e3, 5e3, 1e4, 2e4, 25e3, 5e4, 1e5, 2e5, 25e4, 5e5, 1e6];

// o : {titre, auteur, etendue ('pays' ou 'vue'), noms (écrire les noms des unités), elements (ajouter les relevés), nomsReleves (écrire leurs noms)}
// Rend {svg, echelle (1/echelle sur la page A4 imprimée à 100 %), metresParPixel, barre: {metres, pixels}}
function construireMiseEnPage(o) {
  const e = etatThematique, dep = !!e && e.r.niveau === 'departements', unites = dep ? departements : regions;
  // 1. L'étendue : tout le pays (avec une petite marge), ou ce que montre l'écran
  let O, S, E, N;
  if (o.etendue === 'vue') { const b = map.getBounds(); [O, S, E, N] = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]; }
  else [O, S, E, N] = regions.reduce(([a, b, c, d], f) => [Math.min(a, f.cadre[0]), Math.min(b, f.cadre[1]),
    Math.max(c, f.cadre[2]), Math.max(d, f.cadre[3])], [180, 90, -180, -90]);
  let X1 = mercX(O), X2 = mercX(E), Y1 = mercY(S), Y2 = mercY(N);
  const marge = o.etendue === 'vue' ? 0 : 0.03 * Math.max(X2 - X1, Y2 - Y1);
  X1 -= marge; X2 += marge; Y1 -= marge; Y2 += marge;
  const k = Math.min(CADRE.l / (X2 - X1), CADRE.h / (Y2 - Y1)); // pixels de la page par radian
  const x0 = CADRE.x + (CADRE.l - (X2 - X1) * k) / 2 - X1 * k, y0 = CADRE.y + (CADRE.h - (Y2 - Y1) * k) / 2 + Y2 * k;
  const px = (lat, lng) => [x0 + mercX(lng) * k, y0 - mercY(lat) * k];
  const xy = (lat, lng) => px(lat, lng).map(v => v.toFixed(1)).join(',');
  const chemin = g => polygonesDe(g).map(p => p.map(a => 'M' + a.map(c => xy(c[1], c[0])).join('L') + 'Z').join('')).join('');
  // L'échelle : la longueur au sol d'un pixel de la page, à la latitude du centre de la carte
  const latCentre = Math.atan(Math.sinh((Y1 + Y2) / 2));
  const metresParPixel = RAYON_TERRE * Math.cos(latCentre) / k;
  const echelle = Number((metresParPixel / (MM_PAR_PIXEL / 1000)).toPrecision(2));

  let s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + PAGE.l + '" height="' + PAGE.h + '" viewBox="0 0 ' + PAGE.l + ' ' + PAGE.h +
    '" font-family="Arial, Helvetica, sans-serif"><rect width="' + PAGE.l + '" height="' + PAGE.h + '" fill="#fff"/>';
  // 2. Le titre (plus petit s'il est long)
  const titre = o.titre.trim() || 'Carte de la Côte d\'Ivoire';
  s += '<text class="page-titre" x="' + PAGE.l / 2 + '" y="57" text-anchor="middle" font-weight="bold" font-size="' +
    Math.min(26, Math.floor(1060 / (0.55 * titre.length))) + '" fill="#111">' + esc(titre) + '</text>';
  // 3. La carte, coupée au bord du cadre
  const rect = '<rect x="' + CADRE.x + '" y="' + CADRE.y + '" width="' + CADRE.l + '" height="' + CADRE.h + '"';
  s += '<defs><clipPath id="cadre-carte">' + rect + '/></clipPath></defs><g clip-path="url(#cadre-carte)">' + rect + ' fill="#e9edf0"/>';
  // les régions ou les départements, colorés selon la carte thématique (blancs sinon)
  s += '<g class="page-unites" fill-rule="evenodd" stroke="' + (dep ? '#a0a0a0' : '#555') + '" stroke-width="' + (dep ? 0.5 : 1) + '" stroke-linejoin="round">' +
    unites.map(f => '<path d="' + chemin(f.geometry) + '" fill="' + ((e && e.couleurDe && e.couleurDe(f)) || '#fff') + '" data-nom="' + esc(f.properties.nom) + '"/>').join('') + '</g>';
  if (dep) s += '<g class="page-limites-regions" fill="none" stroke="#555" stroke-width="1" stroke-linejoin="round">' +
    regions.map(f => '<path d="' + chemin(f.geometry) + '"/>').join('') + '</g>';
  s += '<path class="page-contour" d="' + segmentsContour().map(([a, b]) => 'M' + xy(a[1], a[0]) + 'L' + xy(b[1], b[0])).join('') +
    '" fill="none" stroke="#222" stroke-width="2.2" stroke-linecap="round"/>';
  // les cercles proportionnels, du plus grand au plus petit (les petits restent visibles par-dessus)
  const R = e && e.R ? e.R * 1.5 : 0;
  if (R) s += '<g class="page-cercles" fill="' + e.couleur + '" fill-opacity=".8" stroke="#fff" stroke-width="1">' +
    [...e.vals].filter(([, x]) => x > 0).sort((a, b) => b[1] - a[1]).map(([f, x]) => {
      const [cx, cy] = px(...pointInterieur(f));
      return '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + (R * Math.sqrt(x / e.vmax)).toFixed(2) + '" data-nom="' + esc(f.properties.nom) + '"/>';
    }).join('') + '</g>';
  // les relevés : les zones, puis les lignes, puis les points, dans leurs couleurs
  const releves = o.elements ? elements : [], parType = t => releves.filter(el => typeDe(el) === t);
  if (releves.length) s += '<g class="page-releves">' +
    parType('zone').map(el => '<path d="M' + el.coords.map(c => xy(c[0], c[1])).join('L') + 'Z" fill="' + couleurs.zones + '" fill-opacity=".3" stroke="' + couleurs.zones + '" stroke-width="2"/>').join('') +
    parType('ligne').map(el => '<path d="M' + el.coords.map(c => xy(c[0], c[1])).join('L') + '" fill="none" stroke="' + couleurs.lignes + '" stroke-width="2.5" stroke-linejoin="round"/>').join('') +
    parType('point').map(el => { const [x, y] = px(el.lat, el.lng); return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="4" fill="' + couleurs.points + '" stroke="#fff" stroke-width="1.2"/>'; }).join('') + '</g>';
  // les noms, avec un halo blanc pour rester lisibles sur les couleurs. Un nom ne doit pas en toucher un autre :
  // chaque nom essaie plusieurs places, dans l'ordre, et prend la première qui est libre.
  const placees = [];
  const placer = (texte, t, places) => { // places : [x, y de la ligne d'écriture, ancrage ('start', 'middle' ou 'end')]
    const l = 0.55 * t * texte.length + 2;
    const boite = ([x, y, a]) => { const x1 = a === 'start' ? x : a === 'end' ? x - l : x - l / 2; return {x1, x2: x1 + l, y1: y - 0.8 * t - 1, y2: y + 0.25 * t + 1}; };
    const libre = b => !placees.some(p => b.x1 < p.x2 && p.x1 < b.x2 && b.y1 < p.y2 && p.y1 < b.y2);
    const p = places.find(q => libre(boite(q))) || places[0];
    placees.push(boite(p));
    return '<text x="' + p[0].toFixed(1) + '" y="' + p[1].toFixed(1) + '"' + (p[2] === 'middle' ? '' : ' text-anchor="' + p[2] + '"') + '>' + esc(texte) + '</text>';
  };
  const halo = t => ' font-size="' + t + '" text-anchor="middle" fill="#222" stroke="#fff" stroke-width="' + (t / 4) + '" stroke-linejoin="round" paint-order="stroke"';
  if (o.noms) { // les noms des plus grandes unités d'abord ; les autres se décalent un peu plus haut ou plus bas
    const t = dep ? 7 : 11, d = t + 2;
    s += '<g class="page-noms"' + halo(t) + '>' + unites.slice().sort((a, b) => (b.properties.surface_km2 || 0) - (a.properties.surface_km2 || 0)).map(f => {
      const [x, y] = px(...pointInterieur(f)), b = y + t / 3;
      return placer(nomCourt(f.properties.nom), t, [[x, b, 'middle'], [x, b - d, 'middle'], [x, b + d, 'middle'], [x, b - 2 * d, 'middle'], [x, b + 2 * d, 'middle']]);
    }).join('') + '</g>';
  }
  const nommes = o.nomsReleves ? releves.filter(el => (el.nom || '').trim()) : [];
  if (nommes.length) s += '<g class="page-noms-releves"' + halo(10) + '>' + nommes.map(el => {
    const nom = el.nom.trim(), type = typeDe(el);
    if (type === 'point') { const [x, y] = px(el.lat, el.lng); return placer(nom, 10, [[x + 7, y + 3.5, 'start'], [x - 7, y + 3.5, 'end'], [x, y - 7, 'middle'], [x, y + 14, 'middle']]); }
    if (type === 'ligne') { const [x, y] = px(...el.coords[Math.floor(el.coords.length / 2)]); return placer(nom, 10, [[x, y - 6, 'middle'], [x, y + 14, 'middle'], [x + 6, y + 3.5, 'start'], [x - 6, y + 3.5, 'end']]); }
    const [x, y] = px(el.coords.reduce((a, c) => a + c[0], 0) / el.coords.length, el.coords.reduce((a, c) => a + c[1], 0) / el.coords.length);
    return placer(nom, 10, [[x, y + 3.5, 'middle'], [x, y - 8, 'middle'], [x, y + 15, 'middle']]);
  }).join('') + '</g>';
  s += '</g>' + rect + ' fill="none" stroke="#333" stroke-width="1.2"/>';
  // 4. La colonne de droite : la légende…
  let y = CADRE.y + 14;
  const ligne = (texte, taille, options = '') => { const r = '<text x="' + COLONNE.x + '" y="' + y + '" font-size="' + taille + '"' + options + '>' + esc(texte) + '</text>'; y += taille + 6; return r; };
  const trait = (texte, couleur, epaisseur) => { const r = '<line x1="' + COLONNE.x + '" x2="' + (COLONNE.x + 24) + '" y1="' + (y - 4) + '" y2="' + (y - 4) +
    '" stroke="' + couleur + '" stroke-width="' + epaisseur + '"/><text x="' + (COLONNE.x + 32) + '" y="' + y + '" font-size="12">' + esc(texte) + '</text>'; y += 19; return r; };
  s += '<g class="page-legende" fill="#222">' + ligne('Légende', 18, ' font-weight="bold"');
  y += 4;
  if (e) {
    couperTexte(e.titre, 34).forEach(t => { s += ligne(t, 15, ' font-weight="bold"'); });
    s += ligne(e.sousTitre, 12, ' fill="#555"');
    y += 2;
    if (R) {
      const cercles = svgCerclesLegende(e, R, 12), h = Number(cercles.match(/height="(\d+)"/)[1]);
      s += '<g transform="translate(' + COLONNE.x + ',' + (y - 12) + ')" font-size="12">' + cercles.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '') + '</g>';
      y += h - 4;
    } else e.classes.forEach(c => {
      s += '<rect x="' + COLONNE.x + '" y="' + (y - 12) + '" width="24" height="15" fill="' + c.couleur + '" stroke="#888" stroke-width=".6"/>' +
        '<text x="' + (COLONNE.x + 32) + '" y="' + y + '" font-size="13">' + esc(c.texte) + (c.vide ? '' : ' <tspan fill="#888">(' + c.effectif + ')</tspan>') + '</text>';
      y += 21;
    });
    couperTexte(e.note, 52).forEach(t => { s += ligne(t, 11, ' fill="#555"'); });
    y += 10;
  }
  s += trait('Contour de la Côte d\'Ivoire', '#222', 2.2) + trait('Limite de région', '#555', 1);
  if (dep) s += trait('Limite de département', '#a0a0a0', 0.8);
  const nombre = t => parType(t).length;
  if (nombre('zone')) { s += '<rect x="' + COLONNE.x + '" y="' + (y - 11) + '" width="24" height="13" fill="' + couleurs.zones + '" fill-opacity=".3" stroke="' + couleurs.zones + '" stroke-width="1.5"/>' +
    '<text x="' + (COLONNE.x + 32) + '" y="' + y + '" font-size="12">' + pluriel(nombre('zone'), 'zone') + ' relevée' + (nombre('zone') > 1 ? 's' : '') + '</text>'; y += 19; }
  if (nombre('ligne')) s += trait(pluriel(nombre('ligne'), 'ligne') + ' relevée' + (nombre('ligne') > 1 ? 's' : ''), couleurs.lignes, 2.5);
  if (nombre('point')) { s += '<circle cx="' + (COLONNE.x + 12) + '" cy="' + (y - 4) + '" r="4" fill="' + couleurs.points + '"/>' +
    '<text x="' + (COLONNE.x + 32) + '" y="' + y + '" font-size="12">' + pluriel(nombre('point'), 'point') + ' relevé' + (nombre('point') > 1 ? 's' : '') + '</text>'; y += 19; }
  s += '</g>';
  // … en bas de la colonne, les sources et l'auteur…
  const auteur = o.auteur.trim(), sources = [
    e ? 'Données : ' + (e.r.donnee === 'points' ? 'relevés de terrain' : e.source) + '.' : '',
    'Limites administratives : CNTIG / OCHA (2018), licence CC BY-IGO.',
    'Projection de Mercator (WGS 84).',
    'Réalisation : ' + (auteur ? auteur + ', ' : '') + new Date().toLocaleDateString('fr-FR') + ', avec IGTMAPSIG.'
  ].filter(Boolean).flatMap(t => couperTexte(t, 52));
  const hautSources = CADRE.y + CADRE.h - 15 * (sources.length - 1) - 4;
  y = hautSources;
  s += '<g class="page-sources" font-size="11" fill="#444">' + sources.map(t => { const r = '<text x="' + COLONNE.x + '" y="' + y + '">' + esc(t) + '</text>'; y += 15; return r; }).join('') + '</g>';
  // … et, juste au-dessus, l'échelle : la barre mesure la plus grande longueur ronde qui tient dans 180 pixels (4,8 cm)
  const metres = LONGUEURS_RONDES.filter(l => l / metresParPixel <= 180).pop() || LONGUEURS_RONDES[0], lg = metres / metresParPixel;
  const enKm = metres >= 1000, bx = COLONNE.x + 6, by = hautSources - 48;
  s += '<g class="page-echelle" font-size="12" fill="#222">' +
    '<rect x="' + bx + '" y="' + by + '" width="' + (lg / 2).toFixed(1) + '" height="6" fill="#222"/>' +
    '<rect x="' + (bx + lg / 2).toFixed(1) + '" y="' + by + '" width="' + (lg / 2).toFixed(1) + '" height="6" fill="#fff" stroke="#222"/>' +
    '<text x="' + bx + '" y="' + (by - 6) + '" text-anchor="middle">0</text>' +
    '<text x="' + (bx + lg / 2).toFixed(1) + '" y="' + (by - 6) + '" text-anchor="middle">' + (enKm ? nombreFr(metres / 2000, 1) : nombreFr(metres / 2, 0)) + '</text>' +
    '<text x="' + (bx + lg).toFixed(1) + '" y="' + (by - 6) + '" text-anchor="middle">' + (enKm ? nombreFr(metres / 1000, 0) + ' km' : nombreFr(metres, 0) + ' m') + '</text>' +
    '<text x="' + COLONNE.x + '" y="' + (by + 24) + '" font-size="12">Échelle : 1/' + nombreFr(echelle, 0) + ' <tspan fill="#666" font-size="11">(page A4 imprimée à 100 %)</tspan></text></g>';
  // 5. La flèche du nord, à droite de la barre d'échelle (la carte de Mercator a toujours le nord en haut)
  const nx = COLONNE.x + COLONNE.l - 22, ny = by - 40;
  s += '<g class="page-nord"><text x="' + nx + '" y="' + (ny + 14) + '" text-anchor="middle" font-size="16" font-weight="bold" fill="#222">N</text>' +
    '<polygon points="' + nx + ',' + (ny + 19) + ' ' + (nx - 10) + ',' + (ny + 47) + ' ' + nx + ',' + (ny + 40) + '" fill="#222"/>' +
    '<polygon points="' + nx + ',' + (ny + 19) + ' ' + (nx + 10) + ',' + (ny + 47) + ' ' + nx + ',' + (ny + 40) + '" fill="#fff" stroke="#222"/></g>';
  return {svg: s + '</svg>', echelle, metresParPixel, barre: {metres, pixels: lg}};
}

// ---------- Les fichiers ----------
// La page dessinée sur un canevas, zoom fois plus fine que l'écran, en PNG ou en JPEG
async function imageDeMiseEnPage(svg, zoom, type = 'image/png', qualite) {
  const url = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'}));
  try {
    const img = new Image();
    await new Promise((ok, ko) => { img.onload = ok; img.onerror = () => ko(new Error('le dessin de la page a échoué')); img.src = url; });
    const cv = document.createElement('canvas');
    cv.width = PAGE.l * zoom; cv.height = PAGE.h * zoom;
    const cx = cv.getContext('2d');
    cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
    cx.drawImage(img, 0, 0, cv.width, cv.height);
    const fichier = await new Promise(ok => cv.toBlob(ok, type, qualite));
    if (!fichier) throw new Error('l\'image est trop grande pour cet appareil');
    return fichier;
  } finally { URL.revokeObjectURL(url); }
}
// Un PDF d'une page A4 à l'horizontale qui contient l'image de la page en JPEG, 3 fois plus fine que l'écran (288 points par pouce).
// Le fichier PDF est écrit ici, à la main : 6 objets, la table de leurs positions (xref) et la fin du fichier.
async function pdfDeMiseEnPage(svg, o) {
  const zoom = 3, jpeg = new Uint8Array(await (await imageDeMiseEnPage(svg, zoom, 'image/jpeg', 0.92)).arrayBuffer());
  const morceaux = [], positions = [], encodeur = new TextEncoder();
  let taille = 0;
  const ajouter = m => { const b = typeof m === 'string' ? encodeur.encode(m) : m; morceaux.push(b); taille += b.length; };
  const objet = (n, texte) => { positions[n] = taille; ajouter(n + ' 0 obj\n' + texte + '\nendobj\n'); };
  const texteUtf16 = t => { let h = '<FEFF'; for (let i = 0; i < t.length; i++) h += t.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0'); return h + '>'; };
  const d = new Date(), deux = n => String(n).padStart(2, '0');
  const dessin = 'q 841.89 0 0 595.28 0 0 cm /Im0 Do Q'; // l'image couvre toute la page (297 × 210 mm = 841,89 × 595,28 points)
  ajouter('%PDF-1.4\n');
  ajouter(new Uint8Array([37, 226, 227, 207, 211, 10])); // un commentaire en octets non ASCII : il annonce un fichier binaire
  objet(1, '<< /Type /Catalog /Pages 2 0 R >>');
  objet(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  objet(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 841.89 595.28] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
  positions[4] = taille;
  ajouter('4 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + PAGE.l * zoom + ' /Height ' + PAGE.h * zoom +
    ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n');
  ajouter(jpeg);
  ajouter('\nendstream\nendobj\n');
  objet(5, '<< /Length ' + dessin.length + ' >>\nstream\n' + dessin + '\nendstream');
  objet(6, '<< /Title ' + texteUtf16(o.titre.trim() || 'Carte de la Côte d\'Ivoire') + (o.auteur.trim() ? ' /Author ' + texteUtf16(o.auteur.trim()) : '') +
    ' /Creator (IGTMAPSIG) /Producer (IGTMAPSIG) /CreationDate (D:' + d.getFullYear() + deux(d.getMonth() + 1) + deux(d.getDate()) +
    deux(d.getHours()) + deux(d.getMinutes()) + deux(d.getSeconds()) + ') >>');
  const debutTable = taille;
  ajouter('xref\n0 7\n0000000000 65535 f \n' + positions.slice(1).map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('') +
    'trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n' + debutTable + '\n%%EOF\n');
  return new Blob(morceaux, {type: 'application/pdf'});
}
function telechargerFichier(fichier, nom) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(fichier); a.download = nom;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
// « Population en 2021 par région » → « carte-population-en-2021-par-region.png »
function nomFichierCarte(titre, ext) {
  const nom = titre.normalize('NFD').replace(/['’]/g, ' ').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').toLowerCase().slice(0, 50).replace(/-+$/, '');
  return (/^carte\b/.test(nom) ? nom : 'carte-' + (nom || 'sig-ci')) + '.' + ext;
}

// ---------- Le bouton 🖨 et le panneau de la mise en page ----------
const ControleMiseEnPage = L.Control.extend({
  options: {position: 'topright'},
  onAdd() {
    const div = L.DomUtil.create('div', 'leaflet-bar controle-import');
    div.innerHTML = '<a href="#" id="btn-miseenpage" title="Mise en page et export de la carte" role="button">🖨</a>';
    L.DomEvent.disableClickPropagation(div);
    return div;
  }
});
new ControleMiseEnPage().addTo(map);
// Le partage (WhatsApp, e-mail…) n'existe que sur certains appareils, surtout les téléphones
const partagePossible = (() => { try { return !!(navigator.canShare && navigator.canShare({files: [new File(['x'], 'carte.png', {type: 'image/png'})]})); } catch (e) { return false; } })();
$('mp-partager').style.display = partagePossible ? '' : 'none';
try { $('mp-auteur').value = localStorage.getItem('auteur') || ''; } catch (e) {}

const reglagesMiseEnPage = () => ({titre: $('mp-titre').value, auteur: $('mp-auteur').value, etendue: $('mp-etendue').value,
  noms: $('mp-noms').checked, elements: $('mp-elements').checked && !$('mp-elements').disabled, nomsReleves: $('mp-noms-releves').checked});
function majApercu() {
  $('mp-astuce').style.display = $('mp-etendue').value === 'vue' ? '' : 'none';
  $('mp-noms-releves').disabled = !$('mp-elements').checked || $('mp-elements').disabled;
  $('mp-noms-releves').parentNode.style.display = $('mp-elements').disabled ? 'none' : ''; // rien à nommer tant qu'il n'y a pas de relevés
  if (!regions.length) { $('mp-apercu').textContent = 'Les régions ne sont pas encore chargées : ouvre l\'application une fois avec internet.'; return null; }
  const m = construireMiseEnPage(reglagesMiseEnPage());
  $('mp-apercu').innerHTML = m.svg;
  return m;
}
let cleThematique; // la carte thématique lors de la dernière ouverture du panneau
$('btn-miseenpage').onclick = ev => {
  ev.preventDefault();
  map.closePopup();
  document.body.classList.remove('thematique');
  if (!document.body.classList.toggle('miseenpage')) return;
  const e = etatThematique, cle = e ? JSON.stringify(e.r) : '';
  // Les réglages par défaut, seulement si la carte thématique a changé : un titre tapé par l'élève est gardé
  if (cle !== cleThematique || !$('mp-titre').value.trim()) {
    cleThematique = cle;
    $('mp-titre').value = e ? e.titre + ' ' + NIVEAUX[e.r.niveau] + ' en Côte d\'Ivoire' : 'Carte de la Côte d\'Ivoire';
    $('mp-noms').checked = !e || e.r.niveau === 'regions';
    $('mp-elements').checked = elements.length > 0 && (!e || e.r.donnee === 'points');
    $('mp-noms-releves').checked = elements.filter(el => el.nom).length <= 30; // au-delà, les noms chargeraient trop la carte
  }
  $('mp-noms-texte').textContent = 'Écrire les noms des ' + (e && e.r.niveau === 'departements' ? 'départements' : 'régions');
  $('mp-elements').disabled = !elements.length;
  $('mp-elements-texte').textContent = 'Ajouter mes points, lignes et zones' + (elements.length ? ' (' + elements.length + ')' : ' (tu n\'en as pas encore)');
  $('mp-info').innerHTML = e ? 'La page reprend ta carte thématique : <b>' + esc(e.titre) + '</b>, ' + NIVEAUX[e.r.niveau] + '.'
    : 'Pas de carte thématique : la page montre les régions. Pour colorer la carte selon une donnée, utilise d\'abord le bouton 🗺.';
  majApercu();
};
$('btn-thematique').addEventListener('click', () => document.body.classList.remove('miseenpage'));
let attente;
['mp-titre', 'mp-auteur'].forEach(id => $(id).addEventListener('input', () => { clearTimeout(attente); attente = setTimeout(majApercu, 250); }));
['mp-etendue', 'mp-noms', 'mp-elements', 'mp-noms-releves'].forEach(id => $(id).addEventListener('change', majApercu));
$('mp-auteur').addEventListener('change', () => { try { localStorage.setItem('auteur', $('mp-auteur').value.trim()); } catch (e) {} });
$('mp-fermer').onclick = () => document.body.classList.remove('miseenpage');

// Pendant la préparation d'un fichier, le bouton touché montre ⏳ et les autres attendent
async function preparer(bouton, travail) {
  const m = majApercu();
  if (!m) return;
  const boutons = [$('mp-image'), $('mp-pdf'), $('mp-partager')], texte = bouton.textContent;
  boutons.forEach(b => { b.disabled = true; });
  bouton.textContent = '⏳';
  try { await travail(m, reglagesMiseEnPage()); }
  catch (err) { alert('Le fichier n\'a pas pu être préparé : ' + err.message); }
  finally { boutons.forEach(b => { b.disabled = false; }); bouton.textContent = texte; }
}
$('mp-image').onclick = () => preparer($('mp-image'), async (m, o) => telechargerFichier(await imageDeMiseEnPage(m.svg, 2), nomFichierCarte(o.titre, 'png')));
$('mp-pdf').onclick = () => preparer($('mp-pdf'), async (m, o) => telechargerFichier(await pdfDeMiseEnPage(m.svg, o), nomFichierCarte(o.titre, 'pdf')));
$('mp-partager').onclick = () => preparer($('mp-partager'), async (m, o) => {
  const fichier = new File([await imageDeMiseEnPage(m.svg, 2)], nomFichierCarte(o.titre, 'png'), {type: 'image/png'});
  try { await navigator.share({files: [fichier], title: o.titre}); }
  catch (err) { if (err.name !== 'AbortError') telechargerFichier(fichier, fichier.name); } // partage refusé : on télécharge l'image
});
