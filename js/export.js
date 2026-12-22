// IGTMAPSIG : l'export du projet ouvert (bouton « ⬇ Exporter », phases 8.6 et 8.7).
// - GeoJSON + photos (.zip) : le GeoJSON, et chaque photo en vrai fichier JPEG dans un dossier « photos ».
//   Chaque photo porte la position de son élément dans ses données EXIF (GPS), comme une photo d'appareil photo :
//   l'outil « Import geotagged photos » de QGIS les place sur la carte et les affiche.
// - GeoJSON seul (.geojson) : le même fichier, sans les photos.
// - Tableau CSV (.csv), pour Excel : une ligne par élément, avec sa latitude, sa longitude et sa forme en texte (WKT).
// - Google Earth (.kml) : un repère par élément, avec ses informations.
// Dans tous, la propriété « photo » donne le nom du fichier de la photo (« photos/12-marche-central.jpg »).
// A besoin de carte.js, mesures.js, app.js, regions.js et horsligne.js (le message en haut), chargés avant lui.

const aPhoto = el => String(el.photo || '').startsWith('data:image/');
// Le nom du fichier de la photo d'un élément : « photos/12-marche-central.jpg » (son numéro, puis son nom)
const cheminPhoto = el => aPhoto(el) ? 'photos/' + Number(el.id) + '-' + (enSlug(el.nom).slice(0, 40).replace(/-+$/, '') || 'photo') + '.jpg' : '';
const enOctets = t => new TextEncoder().encode(t);

// ---------- Les données EXIF : la position GPS, l'altitude, la précision et la date, dans la photo ----------
// Format TIFF « petit-boutiste » (II) : une liste d'entrées (IFD) pour l'image, une pour la date, une pour le GPS.
const u16 = v => [v & 255, (v >> 8) & 255];
const u32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
const texteExif = t => [...String(t)].map(c => c.charCodeAt(0) & 127).concat(0);
// Une entrée : type 1 octets, 2 texte, 4 entier, 5 fractions [[numérateur, dénominateur]…]
function entreeExif(tag, type, valeurs) {
  const octets = type === 4 ? valeurs.flatMap(u32) : type === 5 ? valeurs.flatMap(([n, d]) => [...u32(n), ...u32(d)]) : valeurs;
  return {tag, type, nombre: type === 4 || type === 5 ? valeurs.length : octets.length, octets};
}
// Une liste d'entrées, placée à « debut » (compté depuis le début du TIFF), suivie de ses valeurs trop longues.
function blocExif(entrees, debut) {
  entrees.sort((a, b) => a.tag - b.tag);
  const taille = 2 + 12 * entrees.length + 4, bloc = [...u16(entrees.length)], valeurs = [];
  for (const e of entrees) {
    bloc.push(...u16(e.tag), ...u16(e.type), ...u32(e.nombre));
    if (e.octets.length <= 4) bloc.push(...e.octets, ...Array(4 - e.octets.length).fill(0));
    else {
      bloc.push(...u32(debut + taille + valeurs.length));
      valeurs.push(...e.octets);
      if (valeurs.length % 2) valeurs.push(0);
    }
  }
  return bloc.concat(u32(0), valeurs);
}
// Des degrés en degrés, minutes et secondes (au dix-millième de seconde, environ 3 mm)
function degresMinutesSecondes(v) {
  let d = Math.floor(Math.abs(v)), m = Math.floor((Math.abs(v) - d) * 60), s = Math.round(((Math.abs(v) - d) * 60 - m) * 600000);
  if (s >= 600000) { s -= 600000; m++; }
  if (m >= 60) { m -= 60; d++; }
  return [[d, 1], [m, 1], [s, 10000]];
}
// Le segment APP1 « Exif » d'un JPEG. p : {lat, lng, altitude, precision, date (« 2026:12:08 17:34:47 »)}
function segmentExif(p) {
  const exif = [], gps = [
    entreeExif(0x0000, 1, [2, 3, 0, 0]),                                   // version des données GPS
    entreeExif(0x0001, 2, texteExif(p.lat >= 0 ? 'N' : 'S')), entreeExif(0x0002, 5, degresMinutesSecondes(p.lat)),
    entreeExif(0x0003, 2, texteExif(p.lng >= 0 ? 'E' : 'W')), entreeExif(0x0004, 5, degresMinutesSecondes(p.lng)),
    entreeExif(0x0012, 2, texteExif('WGS-84'))
  ];
  if (typeof p.altitude === 'number' && isFinite(p.altitude)) gps.push(entreeExif(0x0005, 1, [p.altitude < 0 ? 1 : 0]), entreeExif(0x0006, 5, [[Math.round(Math.abs(p.altitude) * 100), 100]]));
  if (typeof p.precision === 'number' && isFinite(p.precision)) gps.push(entreeExif(0x001F, 5, [[Math.round(p.precision * 100), 100]])); // la précision, en mètres
  const image = [entreeExif(0x0131, 2, texteExif('IGTMAPSIG ' + VERSION_APP))];
  if (p.date) { image.push(entreeExif(0x0132, 2, texteExif(p.date))); exif.push(entreeExif(0x9003, 2, texteExif(p.date))); }
  // On place les trois listes l'une après l'autre ; leurs adresses vont dans la première.
  const avecAdresses = (aExif, aGps) => image.concat(exif.length ? [entreeExif(0x8769, 4, [aExif])] : [], [entreeExif(0x8825, 4, [aGps])]);
  const t0 = blocExif(avecAdresses(0, 0), 8).length;
  const tExif = exif.length ? blocExif(exif, 8 + t0).length : 0;
  const tiff = [0x49, 0x49, 42, 0, ...u32(8), ...blocExif(avecAdresses(8 + t0, 8 + t0 + tExif), 8),
    ...(exif.length ? blocExif(exif, 8 + t0) : []), ...blocExif(gps, 8 + t0 + tExif)];
  const corps = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff]; // « Exif » puis deux zéros
  return new Uint8Array([0xFF, 0xE1, (corps.length + 2) >> 8, (corps.length + 2) & 255, ...corps]);
}
// Le JPEG avec ces données : juste après le début (et après le segment JFIF), à la place d'anciennes données EXIF.
function jpegAvecExif(octets, segment) {
  if (octets[0] !== 0xFF || octets[1] !== 0xD8) return octets;
  const morceaux = [octets.subarray(0, 2)];
  let i = 2, place = false;
  while (i + 4 <= octets.length && octets[i] === 0xFF && octets[i + 1] !== 0xDA && octets[i + 1] !== 0xD9) {
    const marqueur = octets[i + 1], fin = i + 2 + ((octets[i + 2] << 8) | octets[i + 3]);
    const exif = marqueur === 0xE1 && octets[i + 4] === 0x45 && octets[i + 5] === 0x78 && octets[i + 6] === 0x69 && octets[i + 7] === 0x66;
    if (marqueur === 0xE0 && !place) { morceaux.push(octets.subarray(i, fin), segment); place = true; }
    else if (!exif) { if (!place) { morceaux.push(segment); place = true; } morceaux.push(octets.subarray(i, fin)); }
    i = fin;
  }
  if (!place) morceaux.push(segment);
  morceaux.push(octets.subarray(i));
  const resultat = new Uint8Array(morceaux.reduce((s, m) => s + m.length, 0));
  let n = 0;
  for (const m of morceaux) { resultat.set(m, n); n += m.length; }
  return resultat;
}
// « 08/12/2026 17:34:47 » (la date gardée avec l'élément) → « 2026:12:08 17:34:47 » (la date des photos)
function dateExif(t) {
  const m = String(t || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\D+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  const deux = x => String(x || 0).padStart(2, '0');
  return m ? m[3] + ':' + deux(m[2]) + ':' + deux(m[1]) + ' ' + deux(m[4]) + ':' + m[5] + ':' + deux(m[6]) : '';
}

// La photo d'un élément en fichier JPEG, avec sa position (pour une ligne ou une zone : son centre).
async function photoJPEG(el) {
  let octets;
  if (/^data:image\/jpe?g;base64,/i.test(el.photo)) octets = Uint8Array.from(atob(el.photo.slice(el.photo.indexOf(',') + 1)), c => c.charCodeAt(0));
  else octets = await enJPEG(el.photo); // une photo d'un autre format (PNG…) devient un JPEG
  const point = typeDe(el) === 'point', [lat, lng] = point ? [el.lat, el.lng] : centreDe(el); // centreDe est dans regions.js
  return jpegAvecExif(octets, segmentExif({lat, lng, date: dateExif(el.date),
    altitude: point && typeof el.altitude === 'number' ? el.altitude : null,
    precision: point && el.origine === 'gps' && typeof el.precision === 'number' ? el.precision : null}));
}
function enJPEG(url) {
  return new Promise((ok, ko) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); // un fond blanc à la place de la transparence
      ctx.drawImage(img, 0, 0);
      c.toBlob(b => b ? b.arrayBuffer().then(a => ok(new Uint8Array(a)), ko) : ko(new Error('photo illisible')), 'image/jpeg', 0.92);
    };
    img.onerror = () => ko(new Error('photo illisible'));
    img.src = url;
  });
}

// ---------- Le fichier ZIP (sans compression : les photos JPEG le sont déjà) ----------
const TABLE_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(o) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < o.length; i++) c = TABLE_CRC[(c ^ o[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
// fichiers : [{nom, octets}] → un Blob ZIP
function fichierZip(fichiers) {
  const d = new Date(), heure = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const jour = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  const morceaux = [], central = [];
  let position = 0;
  for (const f of fichiers) {
    const nom = enOctets(f.nom), crc = crc32(f.octets), n = f.octets.length;
    const local = new Uint8Array(30 + nom.length), l = new DataView(local.buffer);
    l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); l.setUint16(6, 0x0800, true); // noms en UTF-8
    l.setUint16(10, heure, true); l.setUint16(12, jour, true); l.setUint32(14, crc, true); l.setUint32(18, n, true); l.setUint32(22, n, true);
    l.setUint16(26, nom.length, true); local.set(nom, 30);
    const entree = new Uint8Array(46 + nom.length), c = new DataView(entree.buffer);
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint16(12, heure, true); c.setUint16(14, jour, true); c.setUint32(16, crc, true); c.setUint32(20, n, true); c.setUint32(24, n, true);
    c.setUint16(28, nom.length, true); c.setUint32(42, position, true); entree.set(nom, 46);
    morceaux.push(local, f.octets); central.push(entree);
    position += local.length + n;
  }
  const taille = central.reduce((s, e) => s + e.length, 0), fin = new Uint8Array(22), v = new DataView(fin.buffer);
  v.setUint32(0, 0x06054b50, true); v.setUint16(8, fichiers.length, true); v.setUint16(10, fichiers.length, true);
  v.setUint32(12, taille, true); v.setUint32(16, position, true);
  return new Blob([...morceaux, ...central, fin], {type: 'application/zip'});
}

// Le mode d'emploi mis dans le ZIP (lignes Windows, pour le Bloc-notes)
function lisezMoi(nom, nPhotos) {
  const d = new Date(), deux = x => String(x).padStart(2, '0');
  return ['IGTMAPSIG : export du projet « ' + nomProjetActif() + ' »',
    'Fait le ' + deux(d.getDate()) + '/' + deux(d.getMonth() + 1) + '/' + d.getFullYear() + ' à ' + deux(d.getHours()) + ':' + deux(d.getMinutes()) + ', avec IGTMAPSIG v' + VERSION_APP + '.',
    '', 'CE QUE CONTIENT CE FICHIER',
    '- ' + nom + '.geojson : tes points, lignes et zones, avec leurs informations (à ouvrir dans QGIS).',
    '- photos : ' + (nPhotos > 1 ? 'les ' + nPhotos + ' photos' : 'la photo') + ', en fichiers JPEG. Dans le GeoJSON, la propriété « photo » de chaque élément donne le nom de son fichier.',
    '  Chaque photo contient aussi la position de son élément (données GPS « EXIF ») : pour une ligne ou une zone, son centre.',
    '', 'DANS QGIS',
    '1. Décompresse d\'abord ce fichier ZIP (clic droit > Extraire tout), dans un dossier que tu gardes.',
    '2. Glisse le fichier .geojson dans QGIS : tes éléments s\'affichent sur la carte. Si QGIS demande quelles couches ajouter',
    '   (Point, LineString, Polygon), elles sont déjà toutes choisies : clique sur « Ajouter une couche ».',
    '3. Pour voir les photos sur la carte : ouvre la Boîte à outils de traitements (menu Traitement), cherche « photos »,',
    '   et lance l\'outil « Importer des photos géolocalisées » (en anglais : « Import geotagged photos ») sur le dossier « photos ».',
    '   QGIS crée une couche de points « Photos ». Pour voir une photo : prends l\'outil « Identifier les entités » (le bouton i),',
    '   clique sur un point de cette couche, puis fais un clic droit sur le résultat > « Afficher le formulaire de l\'entité ».',
    '4. Autre façon : enregistre ton projet QGIS dans ce même dossier. Dans les propriétés de la couche GeoJSON,',
    '   onglet « Formulaire d\'attributs », mets le champ « photo » en « Pièce jointe », avec un chemin relatif au projet.',
    ''].join('\r\n');
}

// ---------- Le tableau CSV (pour Excel) ----------
// Une ligne par élément, avec les mêmes informations que le GeoJSON, plus sa latitude et sa longitude (pour une ligne ou
// une zone : son centre) et, en dernière colonne, sa forme complète en texte « WKT », que QGIS sait lire.
// En français (et dans les langues qui écrivent « 1,5 »), des « ; » entre les cases et une virgule dans les nombres,
// comme l'attend Excel en français ; sinon des « , » et un point. Le fichier commence par la marque UTF-8 (les accents).
const arrondi7 = v => Math.round(v * 1e7) / 1e7;            // au dix-millionième de degré, environ 1 cm
const paireWKT = c => arrondi7(c[0]) + ' ' + arrondi7(c[1]); // longitude puis latitude, toujours avec un point
function wktDe(g) {
  if (g.type === 'Point') return 'POINT (' + paireWKT(g.coordinates) + ')';
  if (g.type === 'LineString') return 'LINESTRING (' + g.coordinates.map(paireWKT).join(', ') + ')';
  return 'POLYGON ((' + g.coordinates[0].map(paireWKT).join(', ') + '))';
}
const nombresAVirgule = () => (1.5).toLocaleString(navigator.language || 'fr-FR').includes(',');
function csvDuProjet(francais) {
  const sep = francais ? ';' : ',';
  const lignes = geojsonDuProjet(cheminPhoto).features.map((f, i) => {
    const el = elements[i], p = f.properties;
    const [lat, lng] = p.type === 'point' ? [el.lat, el.lng] : centreDe(el); // centreDe est dans regions.js
    return Object.assign({type: p.type, nom: p.nom, categorie: p.categorie, latitude: arrondi7(lat), longitude: arrondi7(lng)}, p, {wkt: wktDe(f.geometry)});
  });
  const colonnes = [];
  for (const l of lignes) for (const k of Object.keys(l)) if (k !== 'wkt' && !colonnes.includes(k)) colonnes.push(k);
  colonnes.push('wkt');
  // Une case : les nombres avec une virgule en français ; entre guillemets si elle contient le séparateur, un guillemet,
  // un retour à la ligne, ou des espaces au début ou à la fin (un guillemet s'écrit alors deux fois).
  const cellule = v => {
    if (v === undefined || v === null) return '';
    const t = typeof v === 'number' ? (francais ? String(v).replace('.', ',') : String(v)) : String(v);
    return t.includes(sep) || /["\r\n]/.test(t) || /^\s|\s$/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  };
  return String.fromCharCode(0xFEFF) + [colonnes.map(cellule).join(sep), ...lignes.map(l => colonnes.map(k => cellule(l[k])).join(sep))].join('\r\n') + '\r\n';
}

// ---------- Le fichier KML (pour Google Earth) ----------
// Chaque élément devient un repère : son nom, sa description, ses informations (montrées dans la bulle de Google Earth)
// et sa forme, aux couleurs choisies dans l'application pour les points, les lignes et les zones.
const texteXML = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
// « #1a73e8 » → « ffe8731a » : en KML, l'opacité, puis le bleu, le vert et le rouge
const couleurKML = (hex, opacite) => opacite + hex.slice(5, 7) + hex.slice(3, 5) + hex.slice(1, 3);
function kmlDuProjet() {
  const c = Object.assign({}, COULEURS_DEFAUT, typeof couleurs === 'object' ? couleurs : {});
  const coord = p => arrondi7(p[0]) + ',' + arrondi7(p[1]); // longitude,latitude
  const d = new Date(), deux = x => String(x).padStart(2, '0');
  const reperes = geojsonDuProjet(cheminPhoto).features.map(f => {
    const p = f.properties, g = f.geometry;
    const infos = Object.entries(p).filter(([k, v]) => k !== 'nom' && k !== 'description' && v !== '' && v !== undefined && v !== null)
      .map(([k, v]) => '        <Data name="' + texteXML(k) + '"><value>' + texteXML(v) + '</value></Data>');
    const forme = g.type === 'Point' ? '<Point><coordinates>' + coord(g.coordinates) + '</coordinates></Point>'
      : g.type === 'LineString' ? '<LineString><tessellate>1</tessellate><coordinates>' + g.coordinates.map(coord).join(' ') + '</coordinates></LineString>'
      : '<Polygon><tessellate>1</tessellate><outerBoundaryIs><LinearRing><coordinates>' + g.coordinates[0].map(coord).join(' ') + '</coordinates></LinearRing></outerBoundaryIs></Polygon>';
    return ['    <Placemark>', '      <name>' + texteXML(p.nom || '') + '</name>',
      ...(p.description ? ['      <description>' + texteXML(p.description) + '</description>'] : []),
      '      <styleUrl>#' + p.type + '</styleUrl>', '      <ExtendedData>', ...infos, '      </ExtendedData>',
      '      ' + forme, '    </Placemark>'].join('\n');
  });
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<kml xmlns="http://www.opengis.net/kml/2.2">', '  <Document>',
    '    <name>' + texteXML('IGTMAPSIG : ' + nomProjetActif()) + '</name>',
    '    <description>' + texteXML('Exporté le ' + deux(d.getDate()) + '/' + deux(d.getMonth() + 1) + '/' + d.getFullYear() + ' avec IGTMAPSIG v' + VERSION_APP + ' : ' + pluriel(elements.length, 'élément') + '.') + '</description>',
    '    <Style id="point"><IconStyle><color>' + couleurKML(c.points, 'ff') + '</color><scale>1.1</scale><Icon><href>https://maps.google.com/mapfiles/kml/paddle/wht-blank.png</href></Icon></IconStyle></Style>',
    '    <Style id="ligne"><LineStyle><color>' + couleurKML(c.lignes, 'ff') + '</color><width>4</width></LineStyle></Style>',
    '    <Style id="zone"><LineStyle><color>' + couleurKML(c.zones, 'ff') + '</color><width>2</width></LineStyle><PolyStyle><color>' + couleurKML(c.zones, '66') + '</color></PolyStyle></Style>',
    ...reperes, '  </Document>', '</kml>', ''].join('\n');
}

// ---------- Le panneau (bouton « ⬇ Exporter ») ----------
function telecharger(blob, nom) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function ouvrirExport() {
  map.closePopup();
  if (typeof fermerHorsLigne === 'function') fermerHorsLigne();
  document.body.classList.remove('table', 'thematique', 'miseenpage', 'recherche', 'projets', 'questions');
  document.body.classList.add('export');
  const n = elements.length, nPhotos = elements.filter(aPhoto).length, compte = t => elements.filter(el => typeDe(el) === t).length;
  $('ex-projet').textContent = '« ' + nomProjetActif() + ' »';
  $('ex-resume').textContent = !n ? 'Rien à exporter pour le moment dans ce projet.'
    : pluriel(n, 'élément') + ' : ' + [['point', 'point'], ['ligne', 'ligne'], ['zone', 'zone']].filter(([t]) => compte(t)).map(([t, mot]) => pluriel(compte(t), mot)).join(', ') + '. ' +
      (nPhotos ? (nPhotos > 1 ? nPhotos + ' ont une photo.' : '1 a une photo.') : 'Aucun n\'a de photo.');
  $('ex-zip').disabled = !nPhotos;
  $('ex-zip-note').textContent = nPhotos ? 'Le plus complet, pour QGIS : tes éléments, et chaque photo en fichier JPEG, avec sa position GPS. À garder aussi comme sauvegarde.'
    : 'Ce projet n\'a pas encore de photo : prends plutôt le GeoJSON seul.';
  $('ex-geojson').disabled = !n;
  $('ex-csv').disabled = !n;
  $('ex-kml').disabled = !n;
  $('ex-message').textContent = '';
}
function fermerExport() { document.body.classList.remove('export'); }

function exporterGeoJSON() {
  if (!elements.length) return;
  const nom = nomExport() + '.geojson';
  telecharger(new Blob([JSON.stringify(geojsonDuProjet(cheminPhoto), null, 2)], {type: 'application/geo+json'}), nom);
  fermerExport();
  annoncer('⬇ ' + nom + ' : ' + pluriel(elements.length, 'élément') + ', sans les photos. Regarde dans tes téléchargements.'); // dans horsligne.js
}
function exporterCSV() {
  if (!elements.length) return;
  const nom = nomExport() + '.csv';
  telecharger(new Blob([csvDuProjet(nombresAVirgule())], {type: 'text/csv;charset=utf-8'}), nom);
  fermerExport();
  annoncer('⬇ ' + nom + ' : ' + pluriel(elements.length, 'élément') + ', à ouvrir dans Excel. Regarde dans tes téléchargements.');
}
function exporterKML() {
  if (!elements.length) return;
  const nom = nomExport() + '.kml';
  telecharger(new Blob([kmlDuProjet()], {type: 'application/vnd.google-earth.kml+xml'}), nom);
  fermerExport();
  annoncer('⬇ ' + nom + ' : ' + pluriel(elements.length, 'élément') + ', à ouvrir dans Google Earth. Regarde dans tes téléchargements.');
}
async function exporterZip() {
  const avecPhoto = elements.filter(aPhoto);
  if (!avecPhoto.length) return;
  $('ex-zip').disabled = true;
  $('ex-message').textContent = 'Préparation des photos…';
  try {
    const nom = nomExport(), fichiers = [{nom: nom + '.geojson', octets: enOctets(JSON.stringify(geojsonDuProjet(cheminPhoto), null, 2))}];
    for (const el of avecPhoto) fichiers.push({nom: cheminPhoto(el), octets: await photoJPEG(el)});
    fichiers.push({nom: 'LISEZMOI.txt', octets: enOctets(lisezMoi(nom, avecPhoto.length))});
    telecharger(fichierZip(fichiers), nom + '.zip');
    fermerExport();
    annoncer('⬇ ' + nom + '.zip : ' + pluriel(elements.length, 'élément') + ' et ' + pluriel(avecPhoto.length, 'photo') + '. Regarde dans tes téléchargements.');
  } catch (e) {
    $('ex-message').textContent = 'Export impossible : ' + e.message;
  } finally {
    $('ex-zip').disabled = false;
  }
}

$('export').onclick = ouvrirExport;
$('ex-zip').onclick = exporterZip;
$('ex-geojson').onclick = exporterGeoJSON;
$('ex-csv').onclick = exporterCSV;
$('ex-kml').onclick = exporterKML;
$('ex-fermer').onclick = fermerExport;
['btn-table', 'btn-thematique', 'btn-miseenpage', 'btn-recherche', 'btn-projet', 'btn-horsligne'].forEach(id => $(id).addEventListener('click', fermerExport));
