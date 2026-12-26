// IGTMAPSIG : la fiche d'une région ou d'un département (version 3.32) : une feuille A4 recto verso, en PDF, pour un exposé.
//   - page 1 : les chiffres clés, la situation, et la carte, avec sa légende et son échelle ;
//   - page 2 : la population (un tableau des départements), le climat (le diagramme ombrothermique), le relief (les altitudes et
//     la part de chacune), l'eau, la géologie et les sources.
// Tous les chiffres sont calculés sur l'appareil avec les données de l'application : la fiche se fait sans connexion.
// Elle s'ouvre par la bulle du mode Info, par la recherche 🔍 (une région, un département) et par « 🖨 Mise en page ».
// A besoin de mesures.js, app.js, regions.js, themes.js, climat.js, relief.js, geologie.js, cartes.js, miseenpage.js, recherche.js,
// formulaires.js, pdf.js, dessin.js et rapport.js, chargés avant lui.
const Fiche = (() => {
  const O = Rapport.outils, {MG, LU, BAS, LC, VERT, ENCRE, GRIS, TRAIT, PALE, BLEU, couperPolygone, couperLigne, alleger, enChemin} = O;
  const JAUNE = '#f4c153', X2 = MG + LC + 14; // X2 : le début de la deuxième colonne

  // ---------- Les noms ----------
  // « la région du Poro », mais « de la Nawa », « de l'Iffou », « des Grands-Ponts » : l'article de chaque nom (« du », sinon)
  const ARTICLES = {'Agnéby-Tiassa': 'de l\'', 'Iffou': 'de l\'', 'Indénié-Djuablin': 'de l\'', 'Bagoué': 'de la ', 'Marahoué': 'de la ', 'Nawa': 'de la ', 'Grands-Ponts': 'des ', 'Gbêkê': 'de ', 'San-Pédro': 'de '};
  const deRegion = nom => nom === 'La Mé' ? 'de la Mé' : (ARTICLES[nom] || 'du ') + nom;
  // Où se trouve chaque région, comme on le dit en Côte d'Ivoire
  const POSITIONS = {'au nord': ['Bagoué', 'Poro', 'Tchologo'], 'au nord-est': ['Bounkani'], 'à l\'est': ['Gontougo', 'Indénié-Djuablin'], 'au sud-est': ['La Mé', 'Sud-Comoé'],
    'au sud': ['Agnéby-Tiassa', 'District autonome d\'Abidjan', 'Grands-Ponts', 'Lôh-Djiboua'], 'au sud-ouest': ['Gbôklé', 'Nawa', 'San-Pédro'], 'à l\'ouest': ['Cavally', 'Guémon', 'Tonkpi'],
    'au nord-ouest': ['Bafing', 'Folon', 'Kabadougou', 'Worodougou'], 'au centre': ['Bélier', 'District autonome de Yamoussoukro', 'Gbêkê'], 'au centre-nord': ['Béré', 'Hambol'],
    'au centre-est': ['Iffou', 'Moronou', 'N\'Zi'], 'au centre-ouest': ['Gôh', 'Haut-Sassandra', 'Marahoué']};
  const positionDe = nom => Object.keys(POSITIONS).find(k => POSITIONS[k].includes(nom));
  // Les départements créés en septembre 2020, après les limites de 2018 de l'application : [le nouveau, celui dont il vient]
  const NOUVEAUX = {'Marahoué': [['Bonon', 'Bouaflé'], ['Gohitafla', 'Zuénoula']], 'Iffou': [['Ouellé', 'Daoukro']]};
  // Les pays voisins et la mer : qui les touche (calculé avec les frontières de Natural Earth)
  const VOISINS = {
    regions: {'le Mali': ['Bagoué', 'Folon', 'Poro', 'Tchologo'], 'le Burkina Faso': ['Bounkani', 'Tchologo'], 'le Ghana': ['Bounkani', 'Gontougo', 'Indénié-Djuablin', 'Sud-Comoé'],
      'la Guinée': ['Bafing', 'Folon', 'Kabadougou', 'Tonkpi'], 'le Liberia': ['Cavally', 'San-Pédro', 'Tonkpi'], mer: ['District autonome d\'Abidjan', 'Gbôklé', 'Grands-Ponts', 'San-Pédro', 'Sud-Comoé']},
    departements: {'le Mali': ['Kaniasso', 'M\'Bengué', 'Minignan', 'Ouangolodougou', 'Tengréla'], 'le Burkina Faso': ['Bouna', 'Doropo', 'Ferkessédougou', 'Kong', 'Ouangolodougou', 'Téhini'],
      'le Ghana': ['Abengourou', 'Aboisso', 'Adiaké', 'Agnibilékrou', 'Bettié', 'Bondoukou', 'Bouna', 'Koun-Fao', 'Tiapoum', 'Transua'],
      'la Guinée': ['Danané', 'Gbéléban', 'Koro', 'Minignan', 'Odienné', 'Ouaninou', 'Sipilou', 'Touba'], 'le Liberia': ['Bloléquin', 'Danané', 'Guiglo', 'Tabou', 'Taï', 'Toulépleu', 'Zouan-Hounien'],
      mer: ['Abidjan', 'Adiaké', 'Fresco', 'Grand-Bassam', 'Grand-Lahou', 'Jacqueville', 'San-Pédro', 'Sassandra', 'Tabou']}
  };
  // Les contours simplifiés des pays voisins, pour les cartes : Natural Earth (domaine public). En centièmes de degré : la longitude
  // et la latitude du premier sommet, puis la différence avec le sommet précédent. Ils débordent un peu sous la Côte d'Ivoire.
  const PAYS = Object.entries({"Guinée":['-788 1019 -9 -17 -8 -4 -2 -43 5 -8 16 4 8 -6 -4 -20 14 -11 2 -8 -6 -8 -13 -4 -2 -9 12 -3 13 -15 4 -33 -5 -5 -10 -1 -20 6 -7 6 -15 0 -1 -12 17 -1 6 -4 6 -22 -3 -6 -10 -2 -3 -6 2 -9 -12 -26 -9 -6 -12 4 -8 -1 -15 13 0 7 -12 0 -4 -7 0 -11 -13 -15 0 -9 -7 -2 -3 4 -16 -10 0 5 -9 6 -3 8 -6 0 -7 4 -4 -4 -3 4 -4 -4 -1 0 14 24 0 12 -10 17 3 12 -3 2 -2 -2 -1 13 -5 3 2 8 -3 5 4 2 -10 7 -8 -2 3 8 -5 2 -2 -5 -4 11 -3 2 -1 -3 0 326 98 0 -3 -14 12 -1 7 -15 11 -1 2 -7 15 -5 -5 -3 5 -4 -11 -2 -1 -5 -12 -10 -8 -17 14 1 5 8 14 0 4 -3 3 -15 -4 -11 3 -1 2 -24 6 -9 10 1 1 -7 12 -3 4 -10 -3 -7'],"Liberia":['-836 758 14 -41 2 -18 -6 -25 -15 -18 18 -17 21 0 15 -4 10 -11 1 -9 6 -12 29 -10 5 -6 0 -13 6 -16 -4 -14 4 -13 -18 -30 2 -11 -5 -6 6 -49 -26 1 -23 15 -32 7 -5 6 -71 34 -26 17 -19 17 -4 8 -8 3 -1 6 -20 16 1 292 7 -13 2 5 5 -2 -3 -8 8 2 10 -7 -4 -2 3 -5 -2 -8 5 -3 1 -13 2 2 3 -2 -3 -12 10 -17 0 -12 -14 -25 5 5 3 -4 4 4 7 -4 6 0 3 -8 9 -6 0 -5 16 10 3 -4 7 2 0 9 13 15 0 11 4 7 12 0 0 -7 8 -6 7 5'],"Mali":['-548 1035 -29 -2 -5 -2 -2 -9 -13 -10 -14 -2 -21 11 -1 9 5 11 -7 9 -9 -4 -14 3 2 -9 -5 -11 -8 -4 -10 3 -9 -3 -1 -13 -10 -7 -8 1 -8 7 -25 4 -14 16 -10 -1 -16 -20 -14 -5 -9 1 7 15 -2 8 -14 5 -1 7 -10 -1 -7 12 -1 21 -3 1 4 11 -3 15 -4 3 -14 0 -5 -8 -14 -1 8 17 12 10 1 5 11 2 -5 4 5 3 -15 5 -2 7 -11 1 -7 15 -12 1 3 14 349 -1 5 -5 -3 -12 8 -4 1 -16 -5 -3 1 -14 -7 -13 -17 -5 0 -10 2 1 5 -14 -9 -41'],"Burkina Faso":['-552 1043 9 41 -5 14 -2 -1 0 10 17 5 7 13 -1 14 5 3 -1 16 -8 4 2 14 -9 4 408 0 0 -80 -26 3 -4 -3 -124 0 2 -9 -4 -5 -7 -23 7 -16 9 -5 -6 -4 -1 -6 8 -6 -4 -9 7 -35 -7 -10 6 -7 -3 -7 10 -12 -1 -10 -5 -5 -14 4 -18 28 -10 3 -4 9 -14 1 -9 6 -31 3 -30 -14 -9 1 -9 -6 -5 -12 -10 -5 -21 11 -14 0 -15 9 -4 9 -7 1 -6 5 -4 16 -8 6 -6 15 -20 0 -13 8 -7 15'],"Ghana":['-335 660 5 29 23 34 4 37 16 39 16 11 2 12 8 4 -9 61 -4 7 -9 5 -3 6 7 21 -1 10 11 13 -8 9 3 7 -6 7 7 10 -7 35 4 9 -8 8 7 8 -9 5 -7 16 7 23 4 5 -2 9 124 0 4 3 26 -3 0 -590 -32 -8 -13 -14 -16 -6 -7 -7 -11 -1 -16 14 -11 4 -33 9 -52 7 6 11 28 4 -1 13 4 6 -3 12 -12 -1 -12 14 0 17 -11 33 -5 7']})
    .map(([nom, contours]) => ({nom, anneaux: contours.map(t => { const v = t.split(' ').map(Number), a = []; let x = 0, y = 0; for (let i = 0; i < v.length; i += 2) { x += v[i]; y += v[i + 1]; a.push([x / 100, y / 100]); } return a; })}));

  // La grammaire d'une fiche : le titre, « la région du Poro », « elle »…
  function nommer(f, niveau) {
    const nom = f.properties.nom, d = niveau === 'departements', a = !d && estAutonome(f.properties);
    const le = d ? 'le département ' + O.deDep(nom) : a ? 'le ' + nom.replace(/^D/, 'd') : 'la région ' + deRegion(nom);
    return {nom, le, titre: d ? 'Département ' + O.deDep(nom) : a ? nom : 'Région ' + deRegion(nom), genre: d ? 'département' : a ? 'district' : 'région', court: d ? 'Le département' : a ? 'Le district' : 'La région',
      il: d || a ? 'Il' : 'Elle', surtitre: 'FICHE ' + (d ? 'DE DÉPARTEMENT' : a ? 'DE DISTRICT' : 'DE RÉGION')};
  }
  const maj = t => t[0].toUpperCase() + t.slice(1);
  const pct = (x, d = 0) => nombreFr(x * 100, d) + ' %';
  const rang = n => n + (n === 1 ? 'er' : 'e'), EN_LETTRES = ['Aucun', 'Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf', 'Dix', 'Onze', 'Douze'];
  const m5 = h => nombreFr(Math.round(h / 5) * 5, 0) + ' m';

  // ---------- Les calculs ----------
  // Les cases de la grille des altitudes (environ 1 km de côté) dont le centre est dans un polygone : pour chaque ligne de la
  // grille, une liste de morceaux [première case, dernière case]. « seulement » : ne regarder que ces lignes-là.
  function balayer(f, seulement) {
    const A = altitude, anneaux = polygonesDe(f.geometry).flat(), [, y1, , y2] = f.cadre, lignes = new Map();
    for (let i = Math.max(0, Math.ceil((A.nord - y2) / A.pas - 0.5)); i <= Math.min(A.nl - 1, (A.nord - y1) / A.pas - 0.5); i++) {
      if (seulement && !seulement.has(i)) continue;
      const y = A.nord - (i + 0.5) * A.pas, xs = [], t = [];
      for (const a of anneaux) for (let k = 0, j = a.length - 1; k < a.length; j = k++) {
        if ((a[k][1] > y) !== (a[j][1] > y)) xs.push((a[j][0] - a[k][0]) * (y - a[k][1]) / (a[j][1] - a[k][1]) + a[k][0]);
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const de = Math.max(0, Math.ceil((xs[k] - A.ouest) / A.pas - 0.5)), a = Math.min(A.nc - 1, Math.floor((xs[k + 1] - A.ouest) / A.pas - 0.5));
        if (a >= de) t.push([de, a]);
      }
      if (t.length) lignes.set(i, t);
    }
    return lignes;
  }
  const poids = i => Math.cos((altitude.nord - (i + 0.5) * altitude.pas) * RAD); // une case est un peu plus petite vers le nord
  // La part de chaque polygone d'une liste (bassins, géologie) dans la surface qu'ils couvrent : [[polygone, part]…], la plus grande d'abord
  function parts(lignes, liste) {
    const r = liste.map(f => {
      let s = 0;
      balayer(f, lignes).forEach((u, i) => lignes.get(i).forEach(([a, b]) => u.forEach(([c, d]) => { const n = Math.min(b, d) - Math.max(a, c) + 1; if (n > 0) s += n * poids(i); })));
      return [f, s];
    }), total = somme(r.map(x => x[1]));
    return r.map(([f, s]) => [f, s / (total || 1)]).filter(x => x[1] >= 0.005).sort((a, b) => b[1] - a[1]);
  }
  // Le relief, en 7 tranches d'altitude au plus. Leur hauteur suit la zone : 20 m près de la mer, 200 m dans les montagnes de l'ouest.
  function reliefDe(lignes) {
    const A = altitude, visiter = faire => lignes.forEach((t, i) => { const w = poids(i); t.forEach(([a, b]) => { for (let j = a; j <= b; j++) { const h = A.h[i * A.nc + j]; if (h > A.vide) faire(h, w, i, j); } }); });
    let min = Infinity, max = -Infinity, s = 0, p = 0, sommet = null;
    visiter((h, w, i, j) => { s += h * w; p += w; min = Math.min(min, h); if (h > max) { max = h; sommet = {lat: A.nord - (i + 0.5) * A.pas, lng: A.ouest + (j + 0.5) * A.pas}; } });
    if (!p) return null;
    const pas = [5, 10, 20, 25, 50, 100, 200, 250].find(x => Math.floor(max / x) - Math.floor(min / x) < 7) || 500, bas = Math.floor(min / pas) * pas, n = Math.floor(max / pas) - Math.floor(min / pas) + 1, classes = Array(n).fill(0);
    visiter((h, w) => { classes[Math.floor((h - bas) / pas)] += w; });
    return {min, max, moyenne: s / p, sommet, bas, pas, classes: classes.map(x => x / p), couleurs: classes.map((_, i) => COULEURS_RELIEF[n > 1 ? Math.round(i * (COULEURS_RELIEF.length - 1) / (n - 1)) : 2])};
  }
  // La moyenne des carrés de climat (0,2°) dont le centre est dans la zone ; à défaut, le carré le plus proche de son milieu
  function climatDe(f) {
    const G = climat, [x1, y1, x2, y2] = f.cadre, carres = [];
    for (let i = Math.max(0, Math.floor((G.nord - y2) / G.pas)); i < G.nl && G.nord - i * G.pas > y1; i++) for (let j = Math.max(0, Math.floor((x1 - G.ouest) / G.pas)); j < G.nc && G.ouest + j * G.pas < x2; j++) {
      const c = G.grille[i][j];
      if (c && dansRegion(G.nord - (i + 0.5) * G.pas, G.ouest + (j + 0.5) * G.pas, f)) carres.push(c);
    }
    if (!carres.length) { const c = climatA(...pointInterieur(f)); if (!c) return null; carres.push([...c.pluie, ...c.temp.map(t => t * 10)]); }
    const moyenne = k => somme(carres.map(c => c[k])) / carres.length, ans = carres.map(c => somme(c.slice(0, 12)));
    return {n: carres.length, min: Math.min(...ans), max: Math.max(...ans), pluie: MOIS.map((_, k) => moyenne(k)), temp: MOIS.map((_, k) => moyenne(12 + k) / 10)};
  }
  // Le mois le plus pluvieux et, s'il y a une deuxième saison des pluies, son mois le plus pluvieux et le creux entre les deux
  function saisons(P) {
    const grand = P.indexOf(Math.max(...P)), entre = (a, b) => { const l = []; for (let k = (a + 1) % 12; k !== b; k = (k + 1) % 12) l.push(k); return l; };
    const creux = l => l.reduce((m, k) => m === null || P[k] < P[m] ? k : m, null);
    let petit = null;
    P.forEach((p, k) => {
      if (k === grand || p < P[(k + 11) % 12] || p < P[(k + 1) % 12]) return;
      const a = creux(entre(grand, k)), b = creux(entre(k, grand));
      if (a === null || b === null || P[a] > 0.85 * p || P[b] > 0.85 * p) return;
      if (petit === null || p > P[petit.k]) petit = {k, creux: P[a] > P[b] ? a : b}; // le creux le moins profond : la petite saison sèche
    });
    return {grand, petit};
  }
  // Les cours d'eau, avec leur longueur dans la zone ou le long de sa limite, et les plans d'eau
  const nomEau = nom => nom.replace(/’/g, '\'').replace(/ (River|Creek)$/, '').replace(/^N'zi$/, 'N\'Zi').replace(/^Bandama blanc$/, 'Bandama Blanc');
  function eauxDe(f, eau) {
    const D = 0.012, [x1, y1, x2, y2] = f.cadre, rivieres = new Map(), plans = []; // D : environ 1,3 km
    const pres = (lat, lng) => dansRegion(lat, lng, f) || dansRegion(lat + D, lng, f) || dansRegion(lat - D, lng, f) || dansRegion(lat, lng + D, f) || dansRegion(lat, lng - D, f);
    eau.features.forEach(e => {
      const g = e.geometry, {nom, grand, surface_km2: km2} = e.properties;
      if (g.type.endsWith('Polygon')) {
        // Au moins un dixième du plan d'eau est dans la zone : on regarde des points répartis dans son rectangle.
        const c = e.cadre || (e.cadre = cadreDe(g));
        if (c[0] > x2 || c[2] < x1 || c[1] > y2 || c[3] < y1) return;
        let dans = 0, ici = 0;
        for (let i = 0.5; i < 20; i++) for (let j = 0.5; j < 20; j++) { const lng = c[0] + (c[2] - c[0]) * i / 20, lat = c[1] + (c[3] - c[1]) * j / 20; if (dansRegion(lat, lng, e)) { dans++; if (dansRegion(lat, lng, f)) ici++; } }
        if (ici > 0.1 * dans) plans.push({nom, km2});
        return;
      }
      let m = 0;
      (g.type === 'LineString' ? [g.coordinates] : g.coordinates).forEach(l => { for (let k = 1; k < l.length; k++) {
        const [a, b] = [l[k - 1], l[k]], lng = (a[0] + b[0]) / 2, lat = (a[1] + b[1]) / 2;
        if (lng > x1 - D && lng < x2 + D && lat > y1 - D && lat < y2 + D && pres(lat, lng)) m += distanceM([a[1], a[0]], [b[1], b[0]]);
      } });
      if (m) { const r = rivieres.get(nomEau(nom)) || {nom: nomEau(nom), m: 0}; r.m += m; r.grand = r.grand || grand; rivieres.set(r.nom, r); }
    });
    return {rivieres: [...rivieres.values()].filter(r => r.m >= 10000).sort((a, b) => b.m - a.m), plans: plans.sort((a, b) => b.km2 - a.km2)};
  }
  // Les zones qui touchent celle-ci : elles ont au moins 3 km de limite en commun (les mêmes côtés, dans le fichier)
  function voisines(f, liste) {
    const cotes = g => { const s = new Map(); polygonesDe(g.geometry).flat().forEach(a => { for (let k = 1; k < a.length; k++) { const [p, q] = [a[k - 1], a[k]]; s.set([p.join(), q.join()].sort().join(' '), [p, q]); } }); return s; };
    const ici = cotes(f), [x1, y1, x2, y2] = f.cadre;
    return liste.filter(g => g !== f && g.cadre[0] <= x2 && g.cadre[2] >= x1 && g.cadre[1] <= y2 && g.cadre[3] >= y1).map(g => {
      let m = 0;
      cotes(g).forEach(([p, q], cle) => { if (ici.has(cle)) m += distanceM([p[1], p[0]], [q[1], q[0]]); });
      return {f: g, m};
    }).filter(v => v.m >= 3000).sort((a, b) => a.f.properties.nom.localeCompare(b.f.properties.nom, 'fr'));
  }
  // Tout ce que dit la fiche. niveau : « regions » ou « departements »
  function calculer(f, niveau, eau) {
    const p = f.properties, dep = niveau === 'departements', liste = dep ? departements : regions, reg = dep ? regions.find(r => r.properties.nom === p.region) : f, pop = population && population[niveau][p.nom];
    const rangDe = v => { const x = v(f); return 1 + liste.filter(g => v(g) > x).length; }, popDe2 = g => (population[niveau][g.properties.nom] || [0, 0])[1], lignes = altitude ? balayer(f) : null;
    return {f, niveau, reg, qui: nommer(f, niveau), pop, total: liste.length, deps: departements.filter(d => d.properties.region === reg.properties.nom),
      rangs: {population: pop && rangDe(popDe2), densite: pop && rangDe(g => popDe2(g) / g.properties.surface_km2), surface: rangDe(g => g.properties.surface_km2)},
      relief: lignes && reliefDe(lignes), bassins: lignes ? parts(lignes, bassins) : [], geologie: lignes ? parts(lignes, geologie) : [],
      climat: climat && climatDe(f), eaux: eau && eauxDe(f, eau), voisines: voisines(f, liste), pays: Object.keys(VOISINS[niveau]).filter(k => VOISINS[niveau][k].includes(p.nom))};
  }

  // ---------- Écrire ----------
  let doc = null;
  // Se servir des outils du rapport sur notre document, puis lui rendre le sien ; renvoie la hauteur du dessous
  const avecOutils = (y, faire) => { const avant = O.sur(doc, y); try { faire(); return O.y; } finally { O.sur(...avant); } };
  // Un nombre et son unité restent sur la même ligne
  const souder = t => t.replace(/(\d) (?=(km|m|mm|°C|%|mois|habitants)(?![\wà-ÿ]))/g, '$1\u00a0');
  // Un texte dans une largeur, à partir d'une hauteur ; renvoie la hauteur du dessous
  function bloc(t, x, y, l, {px = 9.5, coul = ENCRE, gras, inter = 1.4, max} = {}) {
    couperPDF(souder(t), l, px, gras, max).forEach(m => { doc.texte(x, y + px, m, {px, coul, gras}); y += px * inter; });
    return y;
  }
  const ajuste = (t, l, px, gras) => { while (px > 8 && largeurPDF(t, px, gras) > l) px -= 0.5; return px; }; // la taille où le texte tient
  function titre(t, x, y, l) {
    doc.texte(x, y + 12, t, {px: 13, gras: true, coul: VERT});
    doc.ligne(x, y + 18, x + l, y + 18, {trait: VERT, ep: 0.8});
    return y + 27;
  }

  // ---------- Les cartes ----------
  const ECHELLES = [1e5, 125e3, 15e4, 175e3, 2e5, 25e4, 3e5, 35e4, 4e5, 45e4, 5e5, 6e5, 7e5, 8e5, 9e5, 1e6, 11e5, 12e5, 13e5, 14e5, 15e5, 16e5, 18e5, 2e6, 22e5, 25e5, 3e6];
  // Ce que montre une carte : son cadre, son échelle (ronde, si on la mesure) et px(lat, lng), la place d'un lieu sur la page
  function vueDe(f, x, y, l, h, marge, ronde) {
    const [x1, y1, x2, y2] = f.cadre, cx = (mercX(x1) + mercX(x2)) / 2, cy = (mercY(y1) + mercY(y2)) / 2, metres = RAYON_TERRE * Math.cos(O.latDe(cy) * RAD);
    let k = Math.min(l / (mercX(x2) - mercX(x1)), h / (mercY(y2) - mercY(y1))) / marge, echelle = metres * 72 / 0.0254 / k;
    if (ronde) { echelle = ECHELLES.find(e => e >= echelle) || Math.ceil(echelle / 1e6) * 1e6; k = metres * 72 / 0.0254 / echelle; }
    const lngDe = a => (cx + (a - x - l / 2) / k) / RAD, latA = b => O.latDe(cy - (b - y - h / 2) / k);
    return {x, y, l, h, cx, cy, k, echelle, metresParPoint: metres / k, px: (lat, lng) => [x + l / 2 + (mercX(lng) - cx) * k, y + h / 2 - (mercY(lat) - cy) * k], lieu: (a, b) => [latA(b), lngDe(a)],
      lng1: lngDe(x), lng2: lngDe(x + l), lat1: latA(y + h), lat2: latA(y)};
  }
  const bordDe = v => [v.x - 6, v.y - 6, v.x + v.l + 6, v.y + v.h + 6];
  const anneauxVus = (anneaux, v) => anneaux.map(a => alleger(couperPolygone(a.map(([lng, lat]) => v.px(lat, lng)), bordDe(v)))).filter(a => a.length > 2);
  const contourDe = (f, v) => anneauxVus(polygonesDe(f.geometry).flat().map(a => a.slice(0, -1)), v).flatMap(a => enChemin(a, true));
  const visible = (f, v) => f.cadre[0] <= v.lng2 && f.cadre[2] >= v.lng1 && f.cadre[1] <= v.lat2 && f.cadre[3] >= v.lat1;
  // Les cours d'eau et les plans d'eau ; renvoie le plus long morceau visible de chaque grand cours d'eau (pour écrire son nom)
  function dessinerEau(v, eau, grandsSeulement) {
    const fleuves = new Map(), k = grandsSeulement ? 0.7 : 1;
    eau.features.filter(e => e.geometry.type.endsWith('Polygon')).forEach(e => doc.chemin(anneauxVus(polygonesDe(e.geometry).flat().map(a => a.slice(0, -1)), v).flatMap(a => enChemin(a, true)), {fond: '#bcdcf0', trait: BLEU, ep: 0.4}));
    eau.features.filter(e => !e.geometry.type.endsWith('Polygon') && (e.properties.grand || !grandsSeulement)).forEach(e => {
      const {nom, grand} = e.properties, g = e.geometry;
      (g.type === 'LineString' ? [g.coordinates] : g.coordinates).forEach(l => {
        if (!l.some(([lng, lat]) => lng > v.lng1 && lng < v.lng2 && lat > v.lat1 && lat < v.lat2)) return;
        couperLigne(l.map(([lng, lat]) => v.px(lat, lng)), bordDe(v)).map(alleger).forEach(m => {
          doc.chemin(enChemin(m), {trait: BLEU, ep: (grand ? 1.5 : 0.7) * k});
          if (grand && m.length > (fleuves.get(nomEau(nom)) || []).length) fleuves.set(nomEau(nom), m);
        });
      });
    });
    return fleuves;
  }
  function etoile(x, y, r, o) { const p = []; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r * 0.45 : r; p.push([x + q * Math.cos(a), y + q * Math.sin(a)]); } doc.chemin(enChemin(p, true), {fond: '#d32f2f', ...o}); }
  const lieuNomme = nom => { const c = normaliser(nom); return (lieux || []).filter(l => l.cle === c && O.NOMMES.test(l.type)).sort((a, b) => b.pop - a.pop)[0]; };

  function carte(c, eau, v) {
    const {f, niveau} = c, dep = niveau === 'departements', prises = [], bas = v.y + v.h, unites = dep ? departements : regions;
    const libre = b => b[0] > v.x + 2 && b[2] < v.x + v.l - 2 && b[1] > v.y + 2 && b[3] < bas - 2 && !prises.some(p => b[0] < p[2] && p[0] < b[2] && b[1] < p[3] && p[1] < b[3]);
    const ecrire = (t, essais, o) => { // à la première place libre ; renvoie faux s'il n'y en a pas
      const w = largeurPDF(t, o.px, o.gras), b = essais(w).find(([a, d]) => libre([a - 1, d - o.px * 0.8, a + w + 1, d + o.px * 0.25]));
      if (!b) return false;
      prises.push([b[0] - 1, b[1] - o.px * 0.8, b[0] + w + 1, b[1] + o.px * 0.25]);
      doc.texte(b[0], b[1], t, {halo: 2, ...o});
      return true;
    };
    const vus = {villes: 0, sieges: 0, pays: false, mer: false, plans: Boolean(eau) && eau.features.some(e => e.geometry.type.endsWith('Polygon') && polygonesDe(e.geometry)[0][0].some(([lng, lat]) => lng > v.lng1 && lng < v.lng2 && lat > v.lat1 && lat < v.lat2))};
    doc.couper(v.x, v.y, v.l, v.h, () => {
      doc.rect(v.x, v.y, v.l, v.h, {fond: '#d3e7f2'}); // la mer
      PAYS.forEach(p => doc.chemin(anneauxVus(p.anneaux, v).flatMap(a => enChemin(a, true)), {fond: '#e7e4db', trait: '#a7a294', ep: 0.8}));
      regions.filter(r => visible(r, v)).forEach(r => doc.chemin(contourDe(r, v), {fond: '#f5f3ec'}));
      doc.chemin(contourDe(f, v), {fond: '#ffffff'});
      const fleuves = eau ? dessinerEau(v, eau) : new Map();
      departements.filter(d => visible(d, v)).forEach(d => doc.chemin(contourDe(d, v), {trait: d.properties.region === c.reg.properties.nom ? '#9a9a9a' : '#cfccc3', ep: 0.6}));
      regions.filter(r => visible(r, v)).forEach(r => doc.chemin(contourDe(r, v), {trait: '#7d7a70', ep: 1}));
      doc.chemin(contourDe(f, v), {trait: VERT, ep: 2.4});
      // Les villes : le chef-lieu, les chefs-lieux de département, puis les plus peuplées de la zone
      const poser = (l, genre, nom = l.nom) => { // nom : le nom officiel, pour un chef-lieu (GeoNames écrit « Duekoué »)
        const [x, y] = v.px(l.lat, l.lng);
        if (x < v.x + 4 || x > v.x + v.l - 4 || y < v.y + 4 || y > bas - 4) return;
        const r = genre === 'chef' ? 5 : genre === 'siege' ? 2 : 1.5, o = genre === 'chef' ? {px: 9.5, gras: true} : genre === 'siege' ? {px: 8, gras: true, coul: '#333333'} : {px: 7.5, coul: '#4a4a4a'};
        if (prises.some(p => x > p[0] - 1 && x < p[2] + 1 && y > p[1] - 1 && y < p[3] + 1)) return;
        const place = w => [0.5, 4, 8].flatMap(d => [[x + r + 1.5 + d, y + 2.7], [x - r - 1.5 - d - w, y + 2.7], [x - w / 2, y - r - 2 - d], [x - w / 2, y + r + o.px * 0.8 + 1 + d]]);
        prises.push([x - r, y - r, x + r, y + r]);
        if (!ecrire(nom, place, o) && genre === 'ville') { prises.pop(); return; }
        if (genre === 'chef') etoile(x, y, r, {trait: '#ffffff', ep: 0.6});
        else if (genre === 'siege') { doc.rect(x - r, y - r, 2 * r, 2 * r, {fond: '#333333', trait: '#ffffff', ep: 0.4}); vus.sieges++; } else { doc.cercle(x, y, r, {fond: '#4a4a4a', trait: '#ffffff', ep: 0.4}); vus.villes++; }
      };
      const chef = lieuNomme(dep ? f.properties.nom : f.properties.chef_lieu), sieges = (dep ? [] : c.deps).map(d => [lieuNomme(d.properties.nom), 'siege', d.properties.nom]).filter(q => q[0] && q[0] !== chef), poses = [chef, ...sieges.map(q => q[0])];
      if (chef) poser(chef, 'chef', dep ? f.properties.nom : f.properties.chef_lieu);
      sieges.forEach(q => poser(...q));
      // Les noms des voisins, des pays et de la mer : au milieu de la plus grande place qu'ils ont dans le cadre
      const pas = 9, cases = [], cleA = (a, b) => { const [lat, lng] = v.lieu(a, b), u = unites.find(g => dansRegion(lat, lng, g)); if (u) return u === f ? '' : 'u' + u.properties.nom; const p = PAYS.find(q => q.anneaux.some(n => dansAnneau(lng, lat, n))); return p ? 'p' + p.nom : 'mer'; };
      for (let a = v.x + pas / 2; a < v.x + v.l; a += pas) for (let b = v.y + pas / 2; b < bas; b += pas) cases.push({a, b, cle: cleA(a, b)});
      cases.forEach(q => { q.d = Math.min(q.a - v.x, v.x + v.l - q.a, q.b - v.y, bas - q.b, ...cases.filter(z => z.cle !== q.cle).map(z => Math.hypot(z.a - q.a, z.b - q.b))); });
      vus.mer = cases.some(q => q.cle === 'mer'); vus.pays = cases.some(q => q.cle[0] === 'p');
      [...new Set(cases.map(q => q.cle))].filter(Boolean).sort((a, b) => 'pmu'.indexOf(a[0]) - 'pmu'.indexOf(b[0])).forEach(cle => {
        const t = cle === 'mer' ? 'Océan Atlantique' : cle[0] === 'p' ? cle.slice(1).toUpperCase() : nomCourt(cle.slice(1)), o = cle === 'mer' ? {px: 9, coul: '#2f7ca8', halo: 0} : cle[0] === 'p' ? {px: 9, gras: true, coul: '#8a8577', halo: 0} : {px: 8.5, coul: '#7d7a70'};
        const places = cases.filter(q => q.cle === cle && q.d > 6).sort((p, q) => q.d - p.d).slice(0, 60), dedans = (q, w) => cleA(q.a - w / 2, q.b) === cle && cleA(q.a + w / 2, q.b) === cle;
        ecrire(t, w => places.filter(q => dedans(q, w)).map(q => [q.a - w / 2, q.b + o.px * 0.35]), o);
      });
      fleuves.forEach((t, nom) => ecrire(nom, w => [0.5, 0.35, 0.65, 0.2, 0.8].map(p => t[Math.floor(p * (t.length - 1))]).filter(([x, y]) => dansRegion(...v.lieu(x, y), f)).flatMap(([x, y]) => [[x + 4, y + 2.5], [x - 4 - w, y + 2.5]]), {px: 7.5, coul: '#2f7ca8'}));
      (lieux || []).filter(l => O.NOMMES.test(l.type) && !poses.includes(l) && l.lat > v.lat1 && l.lat < v.lat2 && l.lng > v.lng1 && l.lng < v.lng2 && dansRegion(l.lat, l.lng, f))
        .sort((a, b) => b.pop - a.pop || a.importance - b.importance).slice(0, 60).forEach(l => { if (vus.villes < 14) poser(l, 'ville'); });
    });
    avecOutils(0, () => O.dessinerCadre(v));
    return vus;
  }
  // La légende, l'échelle et le nord : à droite de la carte ou, sous une carte large, en trois colonnes
  function legende(c, v, vus, dessous) {
    const dep = c.niveau === 'departements', de = dep ? 'du département' : c.qui.genre === 'district' ? 'du district' : 'de la région', signes = [];
    const trait = (coul, ep) => (a, b) => doc.ligne(a - 6, b, a + 6, b, {trait: coul, ep}), carre = (fond, bord) => (a, b) => doc.rect(a - 6, b - 4, 12, 8, {fond, trait: bord, ep: 0.6});
    signes.push([(a, b) => etoile(a, b, 5), 'Chef-lieu ' + de]);
    if (vus.sieges) signes.push([(a, b) => doc.rect(a - 2, b - 2, 4, 4, {fond: '#333333'}), 'Chef-lieu de département']);
    if (vus.villes) signes.push([(a, b) => doc.cercle(a, b, 1.7, {fond: '#4a4a4a'}), 'Autre ville ou village']);
    signes.push([trait(VERT, 2.4), 'Limite ' + de], [trait('#7d7a70', 1), 'Limite de région'], [trait('#9a9a9a', 0.7), 'Limite de département']);
    if (c.eaux) { signes.push([trait(BLEU, 1.6), 'Grand cours d\'eau'], [trait(BLEU, 0.8), 'Autre cours d\'eau']); if (vus.plans) signes.push([carre('#bcdcf0', BLEU), 'Lac, lagune']); }
    if (vus.pays) signes.push([carre('#e7e4db', '#a7a294'), 'Pays voisin']);
    if (vus.mer) signes.push([carre('#d3e7f2', '#a9c9da'), 'Mer']);
    const x = dessous ? v.x : v.x + v.l + 14, y = dessous ? v.y + v.h + 22 : v.y, l = dessous ? 122 : MG + LU - x, rangs = Math.ceil(signes.length / 3);
    if (!dessous) doc.texte(x, y + 8, 'Légende', {px: 10, gras: true});
    signes.forEach(([dessin, t], i) => {
      const a = dessous ? x + Math.floor(i / rangs) * l : x, b = dessous ? y + (i % rangs) * 14 : y + 20 + i * 14.5;
      dessin(a + 6, b + 3);
      doc.texte(a + 18, b + 6, t, {px: 8});
    });
    avecOutils(0, () => (dessous ? O.dessinerEchelle(v, MG + LU - 112, 112, y + rangs * 14 - 2) : O.dessinerEchelle(v, x, l, v.y + v.h)));
  }

  // La carte du relief : une image, du vert (bas) au marron (haut), éclairée depuis le nord-ouest pour faire
  // ressortir les formes. Autour de la zone, les couleurs sont pâles.
  async function imageRelief(f, v, relief) {
    const A = altitude, r = 3, L = Math.round(v.l * r), H = Math.round(v.h * r), pixels = new ImageData(L, H), teintes = relief.couleurs.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
    const colonnes = Array.from({length: L}, (_, a) => (v.lieu(v.x + (a + 0.5) / r, v.y)[1] - A.ouest) / A.pas - 0.5), h = (i, j) => A.h[Math.min(Math.max(i, 0), A.nl - 1) * A.nc + Math.min(Math.max(j, 0), A.nc - 1)];
    // Une pente tournée vers le nord-ouest est éclairée. Dans une zone presque plate, l'éclairage est plus fort, pour qu'on voie les formes.
    const force = 0.0045 * Math.min(2.5, Math.max(0.6, 350 / (relief.max - relief.min || 1))), ombres = new Map();
    const ombre = (i, j) => { const k = i * 10000 + j; let o = ombres.get(k); if (o === undefined) { const [e, w, n, z] = [h(i, j + 1), h(i, j - 1), h(i - 1, j), h(i + 1, j)]; o = Math.min(e, w, n, z) > A.vide ? Math.max(-0.34, Math.min(0.34, (e - w + z - n) * force)) : 0; ombres.set(k, o); } return o; };
    for (let b = 0; b < H; b++) {
      const yi = (A.nord - v.lieu(v.x, v.y + (b + 0.5) / r)[0]) / A.pas - 0.5, i = Math.floor(yi), fy = yi - i;
      for (let a = 0; a < L; a++) {
        const j = Math.floor(colonnes[a]), fx = colonnes[a] - j, q = [h(i, j), h(i, j + 1), h(i + 1, j), h(i + 1, j + 1)], melange = m => (m[0] * (1 - fx) + m[1] * fx) * (1 - fy) + (m[2] * (1 - fx) + m[3] * fx) * fy;
        let t = [211, 231, 242]; // la mer, ou hors de la grille
        if (i >= -1 && j >= -1 && i < A.nl && j < A.nc && q.every(z => z > A.vide)) {
          const o = melange([ombre(i, j), ombre(i, j + 1), ombre(i + 1, j), ombre(i + 1, j + 1)]);
          t = teintes[Math.max(0, Math.min(teintes.length - 1, Math.floor((melange(q) - relief.bas) / relief.pas)))].map(x => o > 0 ? x + (255 - x) * o : x * (1 + o));
        }
        pixels.data.set([t[0], t[1], t[2], 255], 4 * (b * L + a));
      }
    }
    const image = document.createElement('canvas'), cv = document.createElement('canvas');
    image.width = cv.width = L; image.height = cv.height = H;
    image.getContext('2d').putImageData(pixels, 0, 0);
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, L, H);
    ctx.globalAlpha = 0.22; ctx.drawImage(image, 0, 0);
    ctx.globalAlpha = 1; ctx.beginPath();
    polygonesDe(f.geometry).flat().forEach(a => { a.forEach(([lng, lat], k) => { const [x, y] = v.px(lat, lng); ctx[k ? 'lineTo' : 'moveTo']((x - v.x) * r, (y - v.y) * r); }); ctx.closePath(); });
    ctx.clip('evenodd'); ctx.drawImage(image, 0, 0);
    const blob = await new Promise((ok, ko) => cv.toBlob(b => b ? ok(b) : ko(new Error('image impossible')), 'image/jpeg', 0.88));
    return {octets: new Uint8Array(await blob.arrayBuffer()), l: L, h: H};
  }

  // Le diagramme ombrothermique : les pluies en barres, les températures en courbe, 10 °C à la hauteur de 20 mm (comme climat.js)
  function diagramme(c, x, y, l, h) {
    const g = x + 24, d = x + l - 20, haut = y + 12, bas = y + h - 14, pmax = Math.max(100, Math.ceil(Math.max(...c.pluie) / 100) * 100), lm = (d - g) / 12, Y = mm => bas - mm / pmax * (bas - haut), pasP = pmax > 200 ? 100 : 50;
    for (let v = 0; v <= pmax; v += pasP) { doc.ligne(g, Y(v), d, Y(v), {trait: TRAIT, ep: 0.5}); doc.texte(g - 4, Y(v) + 2.6, String(v), {px: 7.5, coul: '#2a6fb0', ancre: 'end'}); }
    const pasT = [10, 20, 25, 50].find(p => Y(0) - Y(2 * p) >= 11) || 50;
    for (let v = 0; v <= Math.min(50, pmax / 2); v += pasT) doc.texte(d + 4, Y(2 * v) + 2.6, String(v), {px: 7.5, coul: '#c62828'});
    doc.texte(x, y + 6, 'mm', {px: 7.5, coul: '#2a6fb0'});
    doc.texte(x + l, y + 6, '°C', {px: 7.5, coul: '#c62828', ancre: 'end'});
    c.pluie.forEach((p, k) => { if (p > 0) doc.rect(g + k * lm + 1.5, Y(p), lm - 3, bas - Y(p), {fond: estSec(c, k) ? '#ff9800' : '#4a90d9'}); });
    const pts = c.temp.map((t, k) => [g + (k + 0.5) * lm, Y(2 * t)]);
    doc.chemin(enChemin(pts), {trait: '#d32f2f', ep: 1.4});
    pts.forEach(([a, b], k) => { doc.cercle(a, b, 1.6, {fond: '#d32f2f'}); doc.texte(a, bas + 9, 'JFMAMJJASOND'[k], {px: 7.5, coul: GRIS, ancre: 'middle'}); });
  }

  // ---------- Les textes ----------
  function textes(c) {
    const {qui, pop, f, reg, niveau} = c, p = f.properties, dep = niveau === 'departements', r = {}, paysA = c.pays.filter(k => k !== 'mer'), noms = c.voisines.map(v => v.f.properties.nom);
    const nouveaux = dep ? (NOUVEAUX[reg.properties.nom] || []).filter(n => n[1] === p.nom) : NOUVEAUX[p.nom] || [], tousDeps = c.deps.map(d => d.properties.nom).concat(dep ? [] : nouveaux.map(n => n[0])).sort((a, b) => a.localeCompare(b, 'fr'));
    const ou = positionDe(reg.properties.nom) + ' de la Côte d\'Ivoire';
    let s = maj(qui.le) + ' se trouve ' + (dep ? 'dans ' + nommer(reg, 'regions').le + ', ' : '') + ou + '.';
    if (!dep && tousDeps.length > 1) s += ' ' + qui.il + ' compte ' + tousDeps.length + ' départements : ' + enumerer(tousDeps) + '.';
    const [autonomes, simples] = [noms.filter(n => n.startsWith('District')), noms.filter(n => !n.startsWith('District'))];
    const touche = [simples.length && (dep ? pluriel(simples.length, 'département') : pluriel(simples.length, 'région')) + ' (' + enumerer(simples) + ')', ...autonomes.map(n => 'le ' + n.replace(/^D/, 'd')), ...paysA].filter(Boolean);
    s += ' ' + qui.il + ' touche ' + enumerer(touche) + '.';
    if (c.pays.includes('mer')) s += ' Au sud, ' + qui.il.toLowerCase() + ' donne sur l\'océan Atlantique.';
    r.situation = s;
    if (pop) {
      const pays = population.pays, evol = q => (q[1] >= q[0] ? '+' : '−') + pct(Math.abs(q[1] / q[0] - 1)), popReg = population.regions[reg.properties.nom];
      s = 'En 2021, ' + qui.court.toLowerCase() + ' compte ' + nombreFr(pop[1], 0) + ' habitants, soit ' + (dep && popReg && c.deps.length > 1 ? pct(pop[1] / popReg[1]) + ' de la population de ' + nommer(reg, 'regions').le : pct(pop[1] / pays[1], 1) + ' de la population du pays') + '. ' +
        'En 2014, ' + qui.il.toLowerCase() + ' en comptait ' + nombreFr(pop[0], 0) + ' : l\'évolution est de ' + evol(pop) + ', contre ' + evol(pays) + ' pour toute la Côte d\'Ivoire.';
      r.population = s;
    }
    if (c.climat) {
      const q = c.climat, total = somme(q.pluie), {grand, petit} = saisons(q.pluie), dizaine = x => nombreFr(Math.round(x / 10) * 10, 0), secs = MOIS.map((_, k) => k).filter(k => estSec(q, k)), mois = k => O.MOIS[k], de = k => (/^[ao]/.test(mois(k)) ? 'd\'' : 'de ') + mois(k);
      // Les mois secs qui se suivent s'écrivent « de novembre à février »
      const debuts = secs.filter(k => !secs.includes((k + 11) % 12)), ordre = debuts.length === 1 ? secs.map((_, i) => (debuts[0] + i) % 12) : secs;
      r.climat = 'Il tombe en moyenne ' + nombreFr(total, 0) + ' mm de pluie par an' + (q.max - q.min >= 40 ? ' (de ' + dizaine(q.min) + ' à ' + dizaine(q.max) + ' mm selon l\'endroit)' : '') + ', pour une température moyenne de ' + nombreFr(somme(q.temp) / 12, 1) + ' °C. ' +
        (petit ? 'Les pluies ont deux maximums, ' + enumerer([grand, petit.k].sort((a, b) => a - b).map(k => 'en ' + mois(k))) + ', séparés par un creux en ' + mois(petit.creux) + '. ' : 'Il y a une seule saison des pluies, avec un maximum en ' + mois(grand) + ' (' + nombreFr(q.pluie[grand], 0) + ' mm). ') +
        (!secs.length ? 'Aucun mois n\'est sec' : EN_LETTRES[secs.length] + (secs.length > 1 ? ' mois sont secs' : ' mois est sec') + ' (P inférieur à 2T) : ' + (debuts.length === 1 && ordre.length > 2 ? de(ordre[0]) + ' à ' + mois(ordre[ordre.length - 1]) : enumerer(ordre.map(mois)))) + '.';
    }
    if (c.relief) {
      const q = c.relief, sommets = (lieux || []).filter(l => /^(Mont|Monts|Sommet|Colline|Collines|Crête)$/.test(l.type)), habites = (lieux || []).filter(l => O.NOMMES.test(l.type));
      const proche = liste => liste.reduce((m, l) => { const d = distanceM([q.sommet.lat, q.sommet.lng], [l.lat, l.lng]); return !m || d < m.d ? {l, d} : m; }, null), mont = proche(sommets), village = proche(habites);
      const ou = village && (village.d < 1500 ? 'à ' + village.l.nom : 'à ' + nombreFr(village.d / 1000, 0) + ' km ' + directionVers(village.l, q.sommet).replace(/^le /, 'au ').replace(/^l'/, 'à l\'') + ' ' + O.deDep(village.l.nom));
      r.relief = 'L\'altitude moyenne est d\'environ ' + m5(q.moyenne) + '. Le point le plus bas est ' + (q.min < 3 ? 'au niveau de la mer' : 'à environ ' + m5(q.min)) + '. Le plus haut, à environ ' + m5(q.max) + (ou ? ', est ' + ou : ', est dans le triangle rouge') + (mont && mont.d < 2500 ? ' (' + (/^(mont|colline|crête|massif|pic|dent|rocher)/i.test(mont.l.nom) ? '' : mont.l.type.toLowerCase() + ' ') + mont.l.nom + ')' : '') + '.';
    }
    if (c.eaux) {
      const nb = 7, l = c.eaux.rivieres, g = l.filter(x => x.grand).concat(l.filter(x => !x.grand)).slice(0, nb).sort((a, b) => b.m - a.m), km = m => nombreFr(Math.round(m / 5000) * 5, 0) + ' km';
      r.rivieres = g.length ? g.map(x => x.nom + ' (' + km(x.m) + ')').join(', ') + '.' : '';
      r.plans = c.eaux.plans.length ? c.eaux.plans.slice(0, 6).map(x => x.nom).join(', ') + '.' : '';
    }
    r.bassins = c.bassins.length ? c.bassins.map(([b, x]) => b.properties.nom + (c.bassins.length > 1 ? ' (' + (x < 0.01 ? 'moins de 1 %' : pct(x)) + ')' : '')).join(', ') + '.' : '';
    r.geologie = c.geologie.map(([g, x]) => { const k = classeGeologie(g.properties); return k.nom + (c.geologie.length > 1 ? ' (' + pct(x) + ')' : '') + ' : ' + k.aide; }).join(' ; ') + (c.geologie.length ? '.' : '');
    r.nouveaux = nouveaux.length ? (nouveaux.length > 1 ? 'Les départements de ' + enumerer(nouveaux.map(n => n[0])) + ', créés en 2020, sont encore comptés avec ' + enumerer(nouveaux.map(n => n[1])) : 'Le département de ' + nouveaux[0][0] + ', créé en 2020, est encore compté avec ' + nouveaux[0][1]) + ' : les limites de l\'application sont celles de 2018.' : '';
    return r;
  }

  // ---------- La page 2 ----------
  // La carte du relief, à gauche de sa légende
  const vueRelief = (f, y, h) => vueDe(f, X2, y, 150, h, 1.06);
  // La page 2 et la suite ; renvoie la hauteur du dessous. H : la hauteur du diagramme et de la carte du relief ; relief : son image
  function page2(c, t, eau, H, relief, notes) {
    const {pop, f} = c, dep = c.niveau === 'departements';
    doc.page();
    let y = 40;
    if (pop) {
      y = titre('Population', MG, y, LU);
      y = bloc(t.population, MG, y, LU, {px: 9.5}) + 6;
      if (c.deps.length > 1) y = tableau(c, y);
      if (t.nouveaux) y = bloc(t.nouveaux, MG, y + 1, LU, {px: 8, coul: GRIS}) + 2;
      y += 10;
    }
    const haut = y;
    let y1 = haut, y2 = haut;
    if (c.climat) {
      y1 = titre('Climat', MG, haut, LC);
      diagramme(c.climat, MG, y1, LC, H - 12);
      y1 += H - 8;
      let x = MG + 2;
      [['#4a90d9', 'pluie'], ['#ff9800', 'pluie d\'un mois sec'], ['#d32f2f', 'température']].forEach(([coul, m], i) => { if (i < 2) doc.rect(x, y1 + 1, 7, 7, {fond: coul}); else doc.ligne(x, y1 + 4.5, x + 9, y1 + 4.5, {trait: coul, ep: 1.6}); doc.texte(x + 11, y1 + 7.5, m, {px: 7.5, coul: GRIS}); x += 22 + largeurPDF(m, 7.5); });
      y1 = bloc(t.climat, MG, y1 + 14, LC, {px: 9});
    }
    if (c.relief) {
      const q = c.relief, v = vueRelief(f, titre('Relief', X2, haut, LC) + 2, H);
      if (relief) doc.couper(v.x, v.y, v.l, v.h, () => {
        doc.image(doc.ajouterImage(relief.octets, relief.l, relief.h), v.x, v.y, v.l, v.h);
        if (eau) dessinerEau(v, eau, true);
        doc.chemin(contourDe(f, v), {trait: ENCRE, ep: 1.1});
        const [a, b] = v.px(q.sommet.lat, q.sommet.lng);
        doc.chemin(enChemin([[a, b - 4], [a + 4, b + 3], [a - 4, b + 3]], true), {fond: '#d32f2f', trait: '#ffffff', ep: 0.7});
      });
      doc.rect(v.x, v.y, v.l, v.h, {trait: '#333333', ep: 0.6});
      // La légende est aussi un graphique : la part de chaque tranche d'altitude
      const x = v.x + v.l + 10, l = MG + LU - x, classes = q.classes.map((part, i) => ({part, i})).filter(k => k.part > 0).reverse(), grand = Math.max(...q.classes), dy = Math.min(21, (H - 44) / classes.length);
      doc.texte(x, v.y + 7, 'Altitude (m)', {px: 8, gras: true});
      doc.texte(x, v.y + 17, 'et part de la surface', {px: 7.5, coul: GRIS});
      classes.forEach((k, n) => {
        const b = v.y + 26 + n * dy, w = Math.max(1.5, (l - 28) * k.part / grand);
        doc.texte(x, b + 4, nombreFr(q.bas + k.i * q.pas, 0) + ' à ' + nombreFr(q.bas + (k.i + 1) * q.pas, 0), {px: 7.5});
        doc.rect(x, b + 6, w, 5.5, {fond: q.couleurs[k.i]});
        doc.texte(x + w + 3, b + 11.3, k.part < 0.01 ? '< 1 %' : pct(k.part), {px: 7.5, coul: GRIS});
      });
      doc.chemin(enChemin([[x + 4, v.y + H - 8], [x + 8, v.y + H - 1], [x, v.y + H - 1]], true), {fond: '#d32f2f'});
      doc.texte(x + 12, v.y + H - 1, 'le plus haut', {px: 7.5, coul: GRIS});
      y2 = bloc(t.relief, X2, v.y + H + 10, LC, {px: 9});
    }
    y = Math.max(y1, y2) + 10;
    y = titre('Eau et sous-sol', MG, y, LU);
    [['Bassins versants', t.bassins], ['Cours d\'eau', t.rivieres], ['Lacs et lagunes', t.plans], ['Géologie', t.geologie]].filter(q => q[1]).forEach(([nom, texte]) => {
      doc.texte(MG, y + 9, nom, {px: 9, gras: true});
      y = bloc(texte, MG + 88, y, LU - 88, {px: 9}) + 3;
    });
    // Le texte de l'élève, puis les sources
    return avecOutils(y, () => {
      if (notes) { O.section('Notes'); O.paragraphe(notes, 10); }
      O.y += 8;
      const sources = 'Sources. Population : INS, recensements (RGPH) de 2014 et 2021, d\'après citypopulation.de. Limites et surfaces : CNTIG et OCHA (2018), licence CC BY-IGO ; pays voisins : Natural Earth. Villes : GeoNames, CC BY 4.0. ' +
        'Climat : TerraClimate v1.1, moyennes de 1991 à 2020, CC BY 4.0. Relief : SRTM (NASA, USGS), moyennes de carrés d\'environ 1 km : les sommets réels sont un peu plus hauts. Cours d\'eau : © les contributeurs d\'OpenStreetMap, ODbL ; longueur dans la zone ou le long de sa limite. ' +
        'Bassins versants : HydroSHEDS. Géologie : British Geological Survey, carte simplifiée au 1/5\u00a0000\u00a0000, CC BY-SA 4.0. Les rangs sont calculés parmi les ' + (dep ? '108 départements de 2018' : '31 régions et les 2 districts autonomes') + '.';
      O.place(couperPDF(sources, LU, 7.5).length * 7.5 * 1.45); // jamais coupées en deux
      O.paragraphe(sources, 7.5, GRIS);
    });
  }

  // ---------- Le document ----------
  // o : {f, niveau, auteur, notes}. Renvoie {blob, pages}.
  async function creer(o) {
    // D'abord tout ce qui se lit ou se calcule ; le dessin se fait ensuite d'une traite.
    const eau = await lireDonnee('eau.geojson').then(r => r.json()).catch(() => null);
    await chargerLieux().catch(() => {});
    const c = calculer(o.f, o.niveau, eau), t = textes(c), {qui, pop, f} = c, p = f.properties, dep = o.niveau === 'departements', d = new Date();
    // La page 2 est d'abord écrite sur un brouillon : la place qui reste agrandit le diagramme et la carte du relief.
    doc = new DocumentPDF({});
    const fin = page2(c, t, eau, 150, null, o.notes), H = 150 + (doc.pages.length > 1 ? 0 : Math.max(0, Math.min(85, Math.floor(BAS - fin) - 1))), relief = c.relief ? await imageRelief(f, vueRelief(f, 0, H), c.relief) : null;
    doc = new DocumentPDF({titre: 'Fiche : ' + qui.titre, auteur: o.auteur});
    doc.page();
    // ----- Page 1 : l'en-tête, avec la place de la zone dans le pays -----
    const hb = 122, lignes = couperPDF(qui.titre, LU - 118, 25, true, 2);
    doc.rect(0, 0, doc.l, hb, {fond: VERT});
    doc.rect(0, hb, doc.l, 4, {fond: JAUNE});
    doc.texte(MG, 38, qui.surtitre + '  ·  CÔTE D\'IVOIRE', {px: 9.5, gras: true, coul: '#bfe0d1'});
    lignes.forEach((m, i) => doc.texte(MG, (lignes.length > 1 ? 62 : 70) + i * 28, m, {px: 25, gras: true, coul: '#ffffff'}));
    doc.texte(MG, hb - 14, couperPDF([o.auteur, (d.getDate() === 1 ? '1er' : d.getDate()) + ' ' + O.MOIS[d.getMonth()] + ' ' + d.getFullYear()].filter(Boolean).join(' \u00a0·\u00a0 '), LU - 118, 10, false, 1)[0], {px: 10, coul: '#dff0e8'});
    const e = regions.reduce((b, r) => [Math.min(b[0], r.cadre[0]), Math.min(b[1], r.cadre[1]), Math.max(b[2], r.cadre[2]), Math.max(b[3], r.cadre[3])], [180, 90, -180, -90]), vp = vueDe({cadre: e}, MG + LU - 104, 9, 104, 104, 1);
    regions.forEach(r => doc.chemin(contourDe(r, vp), {fond: '#3f7d69', trait: VERT, ep: 0.5}));
    doc.chemin(contourDe(f, vp), {fond: JAUNE, trait: '#ffffff', ep: 0.7});
    if (dep) { const [a, b] = vp.px(...pointInterieur(f)); doc.cercle(a, b, 7, {trait: '#ffffff', ep: 1.2}); }
    // Les chiffres clés
    let y = hb + 22;
    const lc = (LU - 30) / 4, dens = pop && pop[1] / p.surface_km2, densPays = population && population.pays[1] / somme(regions.map(r => r.properties.surface_km2)), sur = n => rang(n) + ' sur ' + c.total;
    [[pop ? nombreFr(pop[1], 0) : '?', 'habitants en 2021', pop ? sur(c.rangs.population) : ''], [pop ? nombreFr(dens, 0) : '?', 'habitants au km²', pop ? sur(c.rangs.densite) + ' · pays : ' + nombreFr(densPays, 0) : ''],
      [nombreFr(p.surface_km2, 0) + ' km²', 'de surface', sur(c.rangs.surface)],
      dep ? [nomCourt(p.region), estAutonome({nom: p.region}) ? 'district' : 'région', pluriel(c.deps.length, 'département')] : [p.chef_lieu, 'chef-lieu', pluriel(c.deps.length + (NOUVEAUX[p.nom] || []).length, 'département')]].forEach(([v, m, n], i) => {
      const x = MG + i * (lc + 10);
      doc.rect(x, y, lc, 54, {fond: PALE, rayon: 6});
      doc.texte(x + lc / 2, y + 22, v, {px: ajuste(v, lc - 12, 17, true), gras: true, ancre: 'middle'});
      doc.texte(x + lc / 2, y + 35, m, {px: 8.5, coul: GRIS, ancre: 'middle'});
      doc.texte(x + lc / 2, y + 47, n, {px: 8.5, gras: true, coul: VERT, ancre: 'middle'});
    });
    y = bloc(t.situation, MG, y + 68, LU, {px: 10, inter: 1.45});
    // La carte prend toute la place qui reste
    y = titre('Carte', MG, y + 10, LU) + 2;
    const debout = vueDe(f, MG + 30, y, 340, BAS - 36 - y, 1.13, true), couchee = vueDe(f, MG + 30, y, LU - 30, BAS - 104 - y, 1.13, true), dessous = couchee.echelle < 0.95 * debout.echelle, v = dessous ? couchee : debout;
    legende(c, v, carte(c, eau, v), dessous);
    doc.texte(MG + 30, BAS - 11, 'Projection de Mercator, WGS 84. Échelle juste sur une page A4 imprimée à 100 %.', {px: 8, coul: GRIS});
    // ----- Page 2, le texte de l'élève et les sources -----
    page2(c, t, eau, H, relief, o.notes);
    // Le bas de chaque page
    const np = doc.pages.length;
    doc.pages.forEach((s, i) => {
      doc.s = s;
      doc.ligne(MG, 806, MG + LU, 806, {trait: TRAIT, ep: 0.6});
      doc.texte(MG, 819, qui.titre, {px: 8, coul: GRIS});
      doc.texte(MG + LU, 819, 'IGTMAPSIG  ·  page ' + (i + 1) + ' sur ' + np, {px: 8, coul: GRIS, ancre: 'end'});
    });
    const blob = await doc.fichier();
    return {blob, pages: np, calculs: c, textes: t};
  }
  // Le tableau des départements, avec une barre pour la population ; pour la fiche d'un département, sa ligne est surlignée
  function tableau(c, y) {
    const H = 15, cols = [MG, MG + 118, MG + 330, MG + 392, MG + 446, MG + LU], dep = c.niveau === 'departements', lignes = c.deps.map(d => ({d, p: population.departements[d.properties.nom]})).filter(x => x.p).sort((a, b) => b.p[1] - a.p[1]), max = lignes[0].p[1];
    const evol = p => (p[1] >= p[0] ? '+' : '−') + pct(Math.abs(p[1] / p[0] - 1)), droite = (t, i, b, o) => doc.texte(cols[i + 1] - 5, b, t, {px: 8.5, ancre: 'end', ...o});
    doc.rect(MG, y, LU, H + 1, {fond: VERT});
    const blanc = {px: 8.5, gras: true, coul: '#ffffff'};
    doc.texte(cols[0] + 5, y + 11, 'Département', blanc);
    doc.texte(cols[1] + 2, y + 11, 'Population en 2021', blanc);
    ['En 2014', 'Évolution', 'Hab./km²'].forEach((t, i) => droite(t, i + 2, y + 11, blanc));
    y += H + 1;
    const ecrire = (nom, p, km2, o, barre) => {
      doc.texte(cols[0] + 5, y + 10.5, nom, {px: 8.5, ...o});
      if (barre) { const l = 150 * p[1] / max; doc.rect(cols[1] + 2, y + 3, Math.max(1.5, l), 9, {fond: barre}); doc.texte(cols[1] + 6 + Math.max(1.5, l), y + 10.5, nombreFr(p[1], 0), {px: 8.5, ...o}); } else doc.texte(cols[1] + 2, y + 10.5, nombreFr(p[1], 0), {px: 8.5, ...o});
      droite(nombreFr(p[0], 0), 2, y + 10.5, o); droite(evol(p), 3, y + 10.5, o); droite(nombreFr(p[1] / km2, 0), 4, y + 10.5, o);
      y += H;
      doc.ligne(MG, y, MG + LU, y, {trait: TRAIT, ep: 0.4});
    };
    lignes.forEach(({d, p}) => { const ici = d === c.f; if (ici) doc.rect(MG, y, LU, H, {fond: '#fff4dc'}); ecrire(d.properties.nom, p, d.properties.surface_km2, {gras: ici}, ici || !dep ? '#e8a23c' : '#cbd6d1'); });
    const reg = c.reg.properties, autonome = estAutonome(reg);
    doc.rect(MG, y, LU, H, {fond: PALE});
    ecrire(autonome ? 'Tout le district' : 'Toute la région', population.regions[reg.nom], reg.surface_km2, {gras: true});
    ecrire('Côte d\'Ivoire', population.pays, somme(regions.map(r => r.properties.surface_km2)), {coul: GRIS});
    return y + 4;
  }

  // ---------- Le panneau ----------
  let pret = null, courante = ''; // la dernière fiche faite : {cle, fichier, message} ; la zone dont le texte est dans le panneau
  const valeur = id => $(id).value.trim(), cleDe = ({f, niveau}) => niveau[0] + ' ' + f.properties.nom;
  // Le texte de l'élève est gardé sur cet appareil, zone par zone (compte.js l'efface à la déconnexion).
  const textesGardes = () => { try { return JSON.parse(localStorage.getItem('fiche-textes')) || {}; } catch (e) { return {}; } };
  function choisie() {
    const r = regions.find(x => x.properties.nom === $('fi-region').value), d = r && departements.find(x => x.properties.nom === $('fi-departement').value && x.properties.region === r.properties.nom);
    return d ? {f: d, niveau: 'departements'} : r ? {f: r, niveau: 'regions'} : null;
  }
  function garder() {
    const t = textesGardes(), auteur = valeur('fi-auteur');
    if (courante) { if (valeur('fi-notes')) t[courante] = valeur('fi-notes'); else delete t[courante]; }
    try { localStorage.setItem('fiche-textes', JSON.stringify(t)); localStorage.setItem('auteur', auteur); } catch (e) {}
    $('mp-auteur').value = auteur; // le même nom que sous les cartes (miseenpage.js)
  }
  const option = (v, t) => '<option value="' + esc(v) + '">' + esc(t) + '</option>';
  function listerDepartements(choix) {
    const r = $('fi-region').value, l = departements.map(d => d.properties).filter(p => p.region === r).map(p => p.nom).sort((a, b) => a.localeCompare(b, 'fr')), autonome = r.startsWith('District');
    $('fi-departement').innerHTML = option('', autonome ? 'Tout le district' : 'Toute la région') + (l.length > 1 ? l.map(n => option(n, 'Département ' + O.deDep(n))).join('') : '');
    $('fi-departement').value = l.length > 1 && choix && l.includes(choix) ? choix : '';
  }
  function montrer() { // ce que le panneau dit de la zone choisie
    const c = choisie();
    ['fi-pdf', 'fi-partager'].forEach(id => { $(id).disabled = !c; });
    $('fi-message').textContent = '';
    if (!c) { $('fi-resume').textContent = 'Les régions ne sont pas encore sur cet appareil : ouvre l\'application une fois avec internet.'; return; }
    const p = c.f.properties, pop = population && population[c.niveau][p.nom];
    $('fi-resume').textContent = souder(nommer(c.f, c.niveau).titre + ' : ' + (pop ? nombreFr(pop[1], 0) + ' habitants en 2021, ' : '') + nombreFr(p.surface_km2, 0) + ' km²' + (pop ? ', ' + nombreFr(pop[1] / p.surface_km2, 0) + ' habitants au km²' : '') + '.');
    courante = cleDe(c);
    $('fi-notes').value = textesGardes()[courante] || '';
  }
  // Ouvrir le panneau, sur une région ou un département si on les donne ; sinon sur la région au milieu de la carte
  function ouvrir(niveau, nom) {
    map.closePopup();
    fermerExport();
    document.body.classList.remove('table', 'thematique', 'miseenpage', 'recherche', 'projets', 'questions', 'rapport');
    document.body.classList.add('fiche');
    if (!nom) {
      const c = map.getCenter(), r = regionA(c.lat, c.lng);
      if (r) [niveau, nom] = ['regions', r.properties.nom]; else if (regions.length) [niveau, nom] = ['regions', $('fi-region').value || 'District autonome d\'Abidjan'];
    }
    const d = niveau === 'departements' && departements.find(x => x.properties.nom === nom), region = d ? d.properties.region : nom;
    $('fi-region').innerHTML = regions.map(r => r.properties).sort((a, b) => nomCourt(a.nom).localeCompare(nomCourt(b.nom), 'fr')).map(p => option(p.nom, estAutonome(p) ? nomCourt(p.nom) + ' (district autonome)' : p.nom)).join('');
    if (region) $('fi-region').value = region;
    listerDepartements(d && nom);
    try { $('fi-auteur').value = localStorage.getItem('auteur') || ''; } catch (e) {}
    pret = null;
    montrer();
    $('panneau-fiche').scrollTop = 0;
  }
  function fermer() { if (document.body.classList.contains('fiche')) { garder(); document.body.classList.remove('fiche'); } }

  async function faire(partager) {
    const c = choisie(), message = $('fi-message'), boutons = [$('fi-pdf'), $('fi-partager')];
    if (!c) return;
    garder();
    const o = {...c, auteur: valeur('fi-auteur').replace(/\s+/g, ' '), notes: valeur('fi-notes')}, cle = JSON.stringify([courante, o.auteur, o.notes]);
    boutons.forEach(b => { b.disabled = true; });
    try {
      if (!pret || pret.cle !== cle) {
        message.textContent = '⏳ La fiche se prépare…';
        await new Promise(ok => setTimeout(ok, 30)); // le temps d'afficher ce message
        const {blob, pages} = await creer(o), q = nommer(c.f, c.niveau), nom = 'fiche-' + (enSlug(c.niveau === 'regions' && !estAutonome(c.f.properties) ? 'region ' + q.nom : c.niveau === 'departements' ? 'departement ' + q.nom : q.nom)) + '.pdf';
        pret = {cle, fichier: new File([blob], nom, {type: 'application/pdf'}), message: nom + ' (' + pluriel(pages, 'page') + ', ' + Math.ceil(blob.size / 1000) + '\u00a0Ko)'};
      }
      if (!partager) { telechargerFichier(pret.fichier, pret.fichier.name); message.textContent = '✓ ' + pret.message + ' : regarde dans tes téléchargements.'; return; }
      message.textContent = '✓ ' + pret.message + '.';
      await navigator.share({files: [pret.fichier], title: nommer(c.f, c.niveau).titre});
    } catch (e) {
      // Le navigateur n'accepte plus le partage, demandé depuis trop longtemps. Le fichier est prêt, un second toucher suffit.
      if (pret && pret.cle === cle && e.name === 'NotAllowedError') message.textContent = '✓ La fiche est prête. Touche encore « 📤 Partager le PDF ».';
      else if (e.name !== 'AbortError') message.textContent = 'La fiche n\'a pas pu être faite : ' + e.message;
    } finally { boutons.forEach(b => { b.disabled = false; }); }
  }

  $('mp-fiche').onclick = () => ouvrir();
  $('fi-pdf').onclick = () => faire(false);
  $('fi-partager').onclick = () => faire(true);
  $('fi-fermer').onclick = fermer;
  $('fi-region').onchange = () => { garder(); listerDepartements(); montrer(); };
  $('fi-departement').onchange = () => { garder(); montrer(); };
  ['fi-auteur', 'fi-notes'].forEach(id => $(id).addEventListener('change', garder));
  $('fi-partager').style.display = (() => { try { return navigator.canShare({files: [new File(['x'], 'f.pdf', {type: 'application/pdf'})]}); } catch (e) { return false; } })() ? '' : 'none';
  ['btn-table', 'btn-thematique', 'btn-miseenpage', 'btn-recherche', 'btn-projet', 'btn-horsligne', 'export'].forEach(id => $(id).addEventListener('click', fermer));
  // Un panneau plein écran qui s'ouvre (le compte, l'administration, l'espace professionnel, la révision) ferme celui-ci.
  new MutationObserver(() => { if (['compte', 'admin', 'pro', 'revision', 'verrou'].some(c => document.body.classList.contains(c))) fermer(); }).observe(document.body, {attributes: true, attributeFilter: ['class']});
  map.on('limiteschargees', () => { if (document.body.classList.contains('fiche') && !choisie()) ouvrir(); }); // les limites arrivent après l'ouverture du panneau
  return {ouvrir, creer, calculer};
})();
