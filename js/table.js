// IGTMAPSIG : la table attributaire (phase 7) : tous les éléments collectés dans un tableau, à trier et à filtrer.
// Toucher une ligne du tableau ferme le panneau, centre la carte sur l'élément et ouvre sa bulle.
// Depuis la version 3.28, le même panneau montre aussi ces éléments en graphiques (graphiques.js), avec les mêmes filtres.
// A besoin de carte.js, mesures.js, app.js et regions.js, chargés avant lui.

// Le nom est la première colonne : elle reste visible à gauche quand on fait glisser le tableau (voir style.css).
const COLONNES_TABLE = [
  {cle: 'nom', titre: 'Nom'},
  {cle: 'type', titre: 'Type'},
  {cle: 'cat', titre: 'Catégorie'},
  {cle: 'mesure', titre: 'Mesure'},
  {cle: 'region', titre: 'Région'},
  {cle: 'departement', titre: 'Département'},
  {cle: 'date', titre: 'Date'},
  {cle: 'desc', titre: 'Description'},
  {cle: 'lieu', titre: 'Coordonnées'},
  {cle: 'utm', titre: 'UTM'},          // phase 8 : fuseau, X et Y en mètres (points)
  {cle: 'origine', titre: 'Position'}  // phase 8 : GPS (avec sa précision), carte, recherche ou coordonnées ;
                                       // une ligne ou une zone : GPS (précision moyenne de ses sommets) ou carte
];
// Pour trier la colonne Position : les éléments du GPS du plus précis au moins précis, puis la carte, la recherche, les coordonnées
const ORDRE_ORIGINES = {carte: 1e6, lieu: 2e6, coordonnees: 3e6};
// Une origine connue : pour un point, l'une des quatre ; pour une ligne ou une zone, GPS ou carte (avant la version 2.9 : aucune)
const aOrigine = el => typeDe(el) === 'point' ? Boolean(ORIGINES_COURTES[el.origine]) : el.origine === 'gps' || el.origine === 'carte';
const NOMS_TYPES = {point: 'Point', ligne: 'Ligne', zone: 'Zone'};
const ORDRE_TYPES = {point: 0, ligne: 1, zone: 2};
let lignesTable = [];                   // une ligne par élément : ses textes et ses clés de tri
let triTable = {cle: 'date', sens: -1}; // au départ, les plus récents d'abord
let colonnesTable = COLONNES_TABLE;     // avec une colonne par question du projet ouvert
let vueTable = 'tableau';               // version 3.28 : « tableau » ou « graphiques »
let filtreGraphique = null;             // version 3.28 : les éléments d'une barre touchée dans un graphique : {libelle, garde, projet, question}

// Les questions du projet ouvert (formulaires.js) ont chacune leur colonne, juste après la catégorie.
function calculerColonnes() {
  const qs = typeof questionsDuProjet === 'function' ? questionsDuProjet() : [];
  const i = COLONNES_TABLE.findIndex(c => c.cle === 'cat') + 1;
  colonnesTable = COLONNES_TABLE.slice(0, i)
    .concat(qs.map(q => ({cle: 'q-' + q.id, titre: q.libelle, q, classe: 'ta-q' + (q.type === 'nombre' ? ' ta-nb' : '')})), COLONNES_TABLE.slice(i));
}

// Pour chercher et trier sans tenir compte des accents ni des majuscules : « Marché » = « marche »
const sansAccents = t => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
// « 06/12/2026 14:05:33 » (la date enregistrée avec l'élément) → 20261206140533, un nombre qu'on peut trier
function cleDate(el) {
  const m = String(el.date || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\D*(\d{1,2})?\D?(\d{1,2})?\D?(\d{1,2})?/);
  if (!m) return 0;
  const deux = x => String(x || 0).padStart(2, '0');
  return Number(m[3] + deux(m[2]) + deux(m[1]) + deux(m[4]) + deux(m[5]) + deux(m[6]));
}

// Les lignes du tableau, recalculées quand les éléments changent ou quand on ouvre le panneau
// (la région et le département ne sont connus qu'une fois les limites chargées).
function preparerTable() {
  calculerColonnes();
  lignesTable = elements.map(el => {
    const type = typeDe(el), region = regionDeElement(el), dep = departementDeElement(el), [lat, lng] = centreDe(el);
    const valeur = type === 'ligne' ? el.longueur || 0 : type === 'zone' ? el.surface || 0 : 0;
    const ligne = {
      el, type, lieux: {region: region ? region.nom : '', departement: dep ? dep.nom : ''},
      texte: {
        type: NOMS_TYPES[type], nom: el.nom || '', cat: el.cat || '',
        mesure: type === 'ligne' ? texteLongueur(valeur) : type === 'zone' ? texteSurface(valeur) : '—',
        region: region ? texteRegion(region) : '—', departement: dep ? dep.nom : '—',
        date: el.date || '', desc: el.desc || '',
        lieu: type === 'point' ? lat.toFixed(5) + ', ' + lng.toFixed(5) : pluriel(el.coords.length, 'sommet'),
        utm: type === 'point' ? texteUTMCourt(lat, lng) : '—',
        origine: !aOrigine(el) ? '—'
          : ORIGINES_COURTES[el.origine] + (el.origine === 'gps' && typeof el.precision === 'number' ? ' ± ' + nombreFr(el.precision, 0) + ' m' : '')
      },
      tri: { // les mesures se trient par type : les points, puis les lignes par longueur, puis les zones par surface
        type: ORDRE_TYPES[type], nom: sansAccents(el.nom), cat: sansAccents(el.cat),
        mesure: ORDRE_TYPES[type] * 1e12 + valeur,
        region: region ? sansAccents(region.nom) : '~', departement: dep ? sansAccents(dep.nom) : '~',
        date: cleDate(el), desc: sansAccents(el.desc),
        lieu: type === 'point' ? lat : 1000 + el.coords.length,
        utm: type === 'point' ? (u => u.fuseau * 1e7 + u.x)(versUTM(lat, lng)) : null,
        origine: !aOrigine(el) ? null
          : el.origine === 'gps' ? (typeof el.precision === 'number' ? el.precision : 999999) : ORDRE_ORIGINES[el.origine]
      },
      recherche: sansAccents([el.nom, el.cat, el.desc, region && region.nom, region && region.district, dep && dep.nom].join(' '))
    };
    // Les réponses : « — » quand l'élément n'a pas répondu, une case vide quand la question n'est pas posée
    // pour ce type d'élément (par exemple une question « points seulement » sur la ligne d'une route).
    const rep = el.reponses || {};
    colonnesTable.forEach(c => {
      if (!c.q) return;
      const posee = c.q.pour === 'tous' || c.q.pour === type, v = rep[c.q.id], t = posee ? texteReponse(c.q, v) : '';
      ligne.texte[c.cle] = posee && !t ? '—' : t;
      ligne.tri[c.cle] = posee ? cleTriReponse(c.q, v) : null;
      if (t) ligne.recherche += ' ' + sansAccents(t);
    });
    return ligne;
  });
  // La liste des catégories présentes, en gardant le choix en cours s'il existe encore
  const choix = $('ta-cat').value, cats = [...new Set(elements.map(el => el.cat).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
  $('ta-cat').innerHTML = '<option value="">Toutes catégories</option>' + cats.map(c => '<option>' + esc(c) + '</option>').join('');
  $('ta-cat').value = cats.includes(choix) ? choix : '';
}

function dessinerTable() {
  const q = sansAccents($('ta-recherche').value.trim()), type = $('ta-type').value, cat = $('ta-cat').value;
  // La barre d'un graphique ne sert plus si on a changé de projet ou supprimé sa question.
  if (filtreGraphique && (filtreGraphique.projet !== projetActif || (filtreGraphique.question && !colonnesTable.some(c => c.q && c.q.id === filtreGraphique.question)))) filtreGraphique = null;
  const barre = filtreGraphique;
  const visibles = lignesTable.filter(l => (!type || l.type === type) && (!cat || l.el.cat === cat) && (!q || l.recherche.includes(q)) && (!barre || barre.garde(l)));
  if (!colonnesTable.some(c => c.cle === triTable.cle)) triTable = {cle: 'date', sens: -1}; // la question triée a été supprimée
  const {cle, sens} = triTable;
  // Les nombres dans les textes sont rangés dans l'ordre : « Point 2 » avant « Point 10 ».
  // Les éléments sans réponse à une question restent à la fin, dans les deux sens de tri.
  visibles.sort((a, b) => {
    const x = a.tri[cle], y = b.tri[cle];
    if ((x === null) !== (y === null)) return x === null ? 1 : -1;
    const d = x === null ? 0 : typeof x === 'string' ? x.localeCompare(y, 'fr', {numeric: true}) : x - y;
    return (d || (a.el.id || 0) - (b.el.id || 0)) * sens;
  });
  $('ta-tete').innerHTML = colonnesTable.map(c => '<th data-cle="' + esc(c.cle) + '" title="Trier par ' + esc(c.q ? '« ' + c.titre + ' »' : c.titre.toLowerCase()) + '"' +
    (c.cle === cle ? ' class="trie"' : '') + '>' + esc(c.titre) + (c.cle === cle ? (sens > 0 ? ' ▲' : ' ▼') : '') + '</th>').join('');
  const pastille = t => '<span class="ta-pastille ta-' + t + '" style="background:' + couleurs[t + 's'] + '"></span>';
  // Devant le nom, une pastille de la couleur de sa couche (point, ligne ou zone)
  $('ta-corps').innerHTML = visibles.map(l => '<tr data-id="' + Number(l.el.id) + '">' + colonnesTable.map(c =>
    '<td class="' + (c.classe || 'ta-' + c.cle) + '">' + (c.cle === 'nom' ? pastille(l.type) : '') + esc(l.texte[c.cle]) + '</td>').join('') + '</tr>').join('');
  // Le nombre d'éléments, et le résumé de ce qui est affiché
  const total = lignesTable.length;
  $('ta-compte').textContent = visibles.length === total ? pluriel(total, 'élément') : visibles.length + ' sur ' + pluriel(total, 'élément');
  const parType = t => visibles.filter(l => l.type === t), lignes = parType('ligne'), zones = parType('zone'), resume = [];
  if (parType('point').length) resume.push(pluriel(parType('point').length, 'point'));
  if (lignes.length) resume.push(pluriel(lignes.length, 'ligne') + ' (' + texteLongueur(lignes.reduce((s, l) => s + (l.el.longueur || 0), 0)) + ')');
  if (zones.length) resume.push(pluriel(zones.length, 'zone') + ' (' + texteSurface(zones.reduce((s, l) => s + (l.el.surface || 0), 0)) + ')');
  $('ta-resume').textContent = resume.join(' · ');
  // Une recherche ou une liste qui cache des éléments se voit : la case est en bleu, et le bouton « Tout afficher » apparaît.
  [['ta-recherche', q], ['ta-type', type], ['ta-cat', cat]].forEach(([id, actif]) => $(id).classList.toggle('actif', Boolean(actif)));
  $('ta-tout').textContent = '✕ Tout afficher (' + pluriel(total, 'élément') + ')';
  $('ta-tout').style.display = total && (q || type || cat) ? 'block' : 'none'; // (la barre d'un graphique a son propre bouton, au-dessus)
  $('ta-filtre').textContent = barre ? '✕ ' + barre.libelle : '';
  $('ta-filtre').style.display = barre ? '' : 'none';
  $('ta-vide').textContent = !total ? 'Tu n\'as encore rien collecté. Touche la carte pour ajouter un point, ou dessine une ligne ou une zone.'
    : !visibles.length ? raisonVide(q, type, cat, barre)
    : !regions.length ? 'Les régions et les départements ne sont pas encore chargés. S\'ils n\'arrivent pas, ouvre l\'application une fois avec internet.' : '';
  const enGraphiques = vueTable === 'graphiques' && typeof Graphiques !== 'undefined';
  $('ta-conteneur').style.display = visibles.length && !enGraphiques ? '' : 'none';
  $('ta-aide').style.display = visibles.length && !enGraphiques ? '' : 'none';
  // Les ronds violets des fichiers importés sont sur la carte, mais pas dans le tableau : on le dit.
  $('ta-imports').style.display = !enGraphiques && typeof couchesImportees !== 'undefined' && couchesImportees.size ? 'block' : 'none';
  // Version 3.28 : le tableau, ou les graphiques des mêmes éléments
  $('ta-nom').textContent = enGraphiques ? 'Graphiques' : 'Table attributaire';
  $('panneau-table').classList.toggle('en-graphiques', enGraphiques);
  [['ta-vue-tableau', !enGraphiques], ['ta-vue-graphiques', enGraphiques]].forEach(([id, oui]) => { $(id).classList.toggle('actif', oui); $(id).setAttribute('aria-pressed', String(oui)); });
  if (enGraphiques) Graphiques.dessiner(visibles); else $('gr-conteneur').style.display = 'none';
}

// Pourquoi le tableau est vide alors qu'il y a des éléments : « Tu n'as encore aucune ligne. »,
// ou ce qui ne correspond pas : « Aucun élément ne correspond au type « Zones » et à la catégorie « École ». »
const AUCUN = {point: 'aucun point', ligne: 'aucune ligne', zone: 'aucune zone'};
function raisonVide(q, type, cat, barre) {
  if (type && !cat && !q && !barre && !lignesTable.some(l => l.type === type)) return 'Tu n\'as encore ' + AUCUN[type] + '.';
  const criteres = [];
  if (type) criteres.push('au type « ' + $('ta-type').selectedOptions[0].textContent + ' »');
  if (cat) criteres.push('à la catégorie « ' + cat + ' »');
  if (q) criteres.push('à la recherche « ' + $('ta-recherche').value.trim() + ' »');
  if (barre) criteres.push('au groupe « ' + barre.libelle + ' »');
  return 'Aucun élément ne correspond ' + (criteres.length > 1 ? criteres.slice(0, -1).join(', ') + ' et ' + criteres[criteres.length - 1] : criteres[0]) + '.';
}

// Toucher une ligne : le panneau se ferme, la carte montre l'élément et sa bulle s'ouvre.
function allerAElement(el) {
  const type = typeDe(el);
  document.body.classList.remove('table');
  if (!map.hasLayer(coucheDe[type])) map.addLayer(coucheDe[type]); // la couche était peut-être masquée
  if (type === 'point') map.setView([el.lat, el.lng], Math.max(map.getZoom(), 16), {animate: false});
  else map.fitBounds(L.latLngBounds(el.coords), {padding: [40, 40], maxZoom: 17, animate: false});
  ouvrirBulle(el, type === 'ligne' ? el.coords[Math.floor(el.coords.length / 2)] : centreDe(el)); // dans app.js
}

// ---------- Le bouton 📋 et le panneau ----------
const ControleTable = L.Control.extend({
  options: {position: 'topright'},
  onAdd() {
    const div = L.DomUtil.create('div', 'leaflet-bar controle-import');
    div.innerHTML = '<a href="#" id="btn-table" title="Table attributaire : tous tes éléments dans un tableau ou en graphiques" role="button">📋</a>';
    L.DomEvent.disableClickPropagation(div);
    return div;
  }
});
new ControleTable().addTo(map);
$('btn-table').onclick = e => {
  e.preventDefault();
  map.closePopup();
  document.body.classList.remove('thematique', 'miseenpage');
  if (!document.body.classList.toggle('table')) return;
  ouvrirTable('tableau');
};
// Le panneau vient de s'ouvrir, sur le tableau ou sur les graphiques (version 3.28)
function ouvrirTable(vue) {
  vueTable = vue;
  $('gr-conteneur').scrollTop = 0;
  preparerTable();
  dessinerTable();
}
[['ta-vue-tableau', 'tableau'], ['ta-vue-graphiques', 'graphiques']].forEach(([id, vue]) => { $(id).onclick = () => { vueTable = vue; dessinerTable(); }; });
$('ta-filtre').onclick = () => { filtreGraphique = null; dessinerTable(); };
$('btn-thematique').addEventListener('click', () => document.body.classList.remove('table'));
$('btn-miseenpage').addEventListener('click', () => document.body.classList.remove('table'));
$('ta-fermer').onclick = () => document.body.classList.remove('table');
$('ta-recherche').addEventListener('input', dessinerTable);
['ta-type', 'ta-cat'].forEach(id => $(id).addEventListener('change', dessinerTable));
// « Tout afficher » : la recherche est vidée et les deux listes reviennent à « tous ».
$('ta-tout').onclick = () => {
  $('ta-recherche').value = '';
  $('ta-type').value = '';
  $('ta-cat').value = '';
  filtreGraphique = null;
  dessinerTable();
};
// Toucher un titre de colonne trie le tableau ; le toucher encore inverse l'ordre.
$('ta-tete').addEventListener('click', e => {
  const th = e.target.closest('th[data-cle]');
  if (!th) return;
  const cle = th.dataset.cle, col = colonnesTable.find(c => c.cle === cle);
  // Au premier toucher : les plus récents, les plus grandes mesures et les plus grands nombres d'abord ; les textes de A à Z.
  const decroissant = cle === 'date' || cle === 'mesure' || Boolean(col && col.q && col.q.type === 'nombre');
  triTable = triTable.cle === cle ? {cle, sens: -triTable.sens} : {cle, sens: decroissant ? -1 : 1};
  dessinerTable();
});
$('ta-corps').addEventListener('click', e => {
  const tr = e.target.closest('tr[data-id]');
  const el = tr && elements.find(x => x.id === Number(tr.dataset.id));
  if (el) allerAElement(el);
});
// Un élément ajouté ou supprimé pendant que le panneau est ouvert, ou les limites qui finissent de se charger
// (connexion lente) : le tableau se met à jour.
map.on('elementschange limiteschargees', () => {
  if (!document.body.classList.contains('table')) return;
  preparerTable();
  dessinerTable();
});
