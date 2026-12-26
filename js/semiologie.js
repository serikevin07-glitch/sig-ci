// ---------- La sémiologie graphique (versions 3.7 et 3.8) : les règles, et le jeu en deux niveaux ----------
// Dans le panneau 🎓 (revision.js). La fiche des règles est écrite dans index.html (#rv-regles).
// Le niveau 2 (version 3.8) : 4 sujets où l'on choisit, puis pose soi-même les symboles, avant la correction.
// Le jeu (niveau 1) : 8 sujets sur la Côte d'Ivoire. Pour chacun, on choisit la nature des données, l'implantation, puis la
// variable visuelle ; ensuite la bonne carte est dessinée avec sa légende, et on peut voir « l'erreur à éviter ».
// Règles : Jacques Bertin, Sémiologie graphique (1967), avec les mots du cours de Kevin (B. Mericskay, Théorie des SIG, 2024) :
// données qualitatives nominales ou ordonnées, quantitatives absolues ou relatives ; implantation ponctuelle, linéaire ou
// zonale ; les variables dans l'ordre du cours, et son tableau de synthèse (Zanin et Trémélo, 2003) pour les bonnes réponses.
// Données déjà dans IGTMAPSIG : limites (CNTIG / OCHA), population (INS, RGPH 2021), cours d'eau (OpenStreetMap),
// barrages et aéroports (GeoNames), géologie (BGS), pluies (TerraClimate).
const Semiologie = (() => {
  const R = Revision.interne;
  const TYPES = {nominale: 'Qualitative nominale (aucun ordre)', ordonnee: 'Qualitative ordonnée (un classement)',
    absolue: 'Quantitative absolue (un total)', relative: 'Quantitative relative (un rapport : densité, taux)'};
  const NOM_TYPE = {nominale: 'une donnée qualitative nominale', ordonnee: 'une donnée qualitative ordonnée',
    absolue: 'une donnée quantitative absolue', relative: 'une donnée quantitative relative'};
  const IMPLANTATIONS = {point: 'Ponctuelle (des lieux précis)', ligne: 'Linéaire (des traits)', zone: 'Zonale (des surfaces)'};
  const NOM_IMPLANTATION = {point: 'ponctuelle', ligne: 'linéaire', zone: 'zonale'};
  const VARIABLES = {forme: 'Forme', couleur: 'Couleur', valeur: 'Valeur (clair → foncé)', grain: 'Grain (trame)', orientation: 'Orientation', taille: 'Taille'};
  const NOM_VARIABLE = {forme: 'la forme', couleur: 'la couleur', valeur: 'la valeur', grain: 'le grain', orientation: 'l\'orientation', taille: 'la taille'};
  const QUESTIONS = ['1. Quelle est la nature des données ?', '2. Quelle est l\'implantation ?', '3. Quelle variable visuelle choisis-tu ?'];
  // Les couleurs : un dégradé (la valeur) n'a qu'une teinte ; des teintes différentes ne montrent aucun ordre.
  const ROUGES = ['#fee5d9', '#fcae91', '#fb6a4a', '#de2d26', '#a50f15'];
  const BLEUS = ['#eff3ff', '#bdd7e7', '#6baed6', '#3182bd', '#08519c'];
  const ARC = ['#1b9e77', '#d95f02', '#7570b3', '#e7298a', '#e6ab02'];
  const TEINTES = ['#8dd3c7', '#ffffb3', '#bebada', '#fb8072', '#80b1d3', '#fdb462', '#b3de69', '#fccde5', '#d9d9d9', '#bc80bd', '#ccebc5', '#ffed6f', '#a6cee3', '#b2df8a'];
  const BRUNS = ['#f6e8c3', '#dfc27d', '#bf812d', '#8c510a', '#543005'];
  // Les chefs-lieux de district (découpage de 2011), parmi les chefs-lieux de région de revision.js
  const CHEFS_DISTRICT = ['San-Pédro', 'Abengourou', 'Odienné', 'Gagnoa', 'Dimbokro', 'Dabou', 'Man', 'Daloa', 'Korhogo', 'Bouaké', 'Séguéla', 'Bondoukou'];
  const FLEUVES = ['Cavally', 'Sassandra', 'Bandama', 'Bandama blanc', 'Comoé'];

  // ---------- Les données (déjà dans l'application, donc aussi sans connexion) ----------
  const fichiers = {};
  const lire = nom => fichiers[nom] || (fichiers[nom] = R.lireFichier(nom).catch(e => { delete fichiers[nom]; throw e; }));
  async function featuresGeologie() {
    if (geologie.length) return geologie;
    const g = await lire('geologie.geojson');
    g.features.forEach(f => { f.cadre = f.cadre || cadreDe(f.geometry); });
    return g.features;
  }
  const grilleClimat = async () => climat || lire('climat.json');

  // ---------- Petits outils de dessin ----------
  const dessin = L.layerGroup();  // la carte du sujet en cours
  let pays = null;                // le pays en fond clair, sous la carte du sujet
  const options = extra => ({pane: 'revision', renderer: R.rendu, interactive: false, ...extra});
  // L'aire d'une zone en degrés carrés, sans ses trous. Une toute petite zone (les roches magmatiques : moins de 0,05)
  // reçoit un contour épais de sa couleur, sinon elle ne se verrait pas sur la carte du pays.
  const aireAnneau = a => Math.abs(a.reduce((s, p, i) => s + (i ? a[i - 1][0] * p[1] - p[0] * a[i - 1][1] : 0), 0)) / 2;
  const aireDe = f => (f.aireDeg !== undefined ? f.aireDeg : (f.aireDeg = polygonesDe(f.geometry)
    .reduce((s, anneaux) => s + aireAnneau(anneaux[0]) - anneaux.slice(1).reduce((t, a) => t + aireAnneau(a), 0), 0)));
  const PETITE = 0.05;
  const zones = (features, couleurDe) => L.geoJSON({type: 'FeatureCollection', features},
    options({style: f => { const petite = aireDe(f) < PETITE;
      return {color: petite ? couleurDe(f) : '#ffffff', weight: petite ? 3 : 0.8, fillColor: couleurDe(f), fillOpacity: 0.92}; }})).addTo(dessin);
  const rond = (latlng, rayon, couleur) => L.circleMarker(latlng, options({radius: rayon, color: '#ffffff', weight: 1, fillColor: couleur, fillOpacity: 0.85})).addTo(dessin);
  function svgForme(forme, couleur, t) {
    if (forme === 'avion') return '<svg width="' + t + '" height="' + t + '" viewBox="0 0 20 20"><g fill="' + couleur + '" stroke="#ffffff" stroke-width="0.5">'
      + '<polygon points="2,11 10,6.5 18,11 18,13 10,10 2,13"/><polygon points="6,17.5 10,15 14,17.5 14,19 10,17.5 6,19"/><rect x="8.6" y="1" width="2.8" height="17.5" rx="1.4"/></g></svg>';
    if (forme === 'etoile') { // une étoile à 5 branches
      const m = t / 2, pts = [];
      for (let k = 0; k < 10; k++) { const r = k % 2 ? (m - 1) * 0.45 : m - 1, a = -Math.PI / 2 + k * Math.PI / 5; pts.push((m + r * Math.cos(a)).toFixed(1) + ',' + (m + r * Math.sin(a)).toFixed(1)); }
      return '<svg width="' + t + '" height="' + t + '" viewBox="0 0 ' + t + ' ' + t + '"><polygon points="' + pts.join(' ') + '" fill="' + couleur + '" stroke="#ffffff" stroke-width="1"/></svg>';
    }
    const m = t / 2, d = forme === 'triangle' ? '<polygon points="' + m + ',1 ' + (t - 1) + ',' + (t - 1) + ' 1,' + (t - 1) + '"'
      : forme === 'carre' ? '<rect x="1.5" y="1.5" width="' + (t - 3) + '" height="' + (t - 3) + '"' : '<circle cx="' + m + '" cy="' + m + '" r="' + (m - 1) + '"';
    return '<svg width="' + t + '" height="' + t + '" viewBox="0 0 ' + t + ' ' + t + '">' + d + ' fill="' + couleur + '" stroke="#ffffff" stroke-width="1"/></svg>';
  }
  // zIndexOffset : toujours au-dessus des zones dessinées (sinon Leaflet en cache certains, selon leur hauteur sur l'écran)
  const symbole = (latlng, forme, couleur, t) => L.marker(latlng, {pane: 'revision', interactive: false, keyboard: false, zIndexOffset: 100000,
    icon: L.divIcon({className: 'rv-symbole', html: svgForme(forme, couleur, t), iconSize: [t, t]})}).addTo(dessin);
  // Les symboles de la légende
  const carre = c => '<i class="rv-l-carre" style="background:' + c + '"></i>';
  const trait = (c, e) => '<i class="rv-l-trait" style="border-top:' + e + 'px solid ' + c + '"></i>';
  const disque = (c, r) => '<i class="rv-l-disque" style="width:' + 2 * r + 'px;height:' + 2 * r + 'px;background:' + c + '"></i>';
  const forme = (f, c, t) => '<i class="rv-l-forme">' + svgForme(f, c, t) + '</i>';
  // Des classes de même effectif (quantiles), du plus petit au plus grand
  function classes(valeurs, n) {
    const v = [...valeurs].sort((a, b) => a - b), seuils = [];
    for (let k = 1; k < n; k++) seuils.push(v[Math.floor(k * v.length / n)]);
    return {index: x => seuils.filter(s => x >= s).length,
      bornes: k => [k === 0 ? v[0] : seuils[k - 1], k === n - 1 ? v[v.length - 1] : seuils[k]]};
  }
  // Le centre d'une région : le centre de gravité de son plus grand morceau (ou un point bien à l'intérieur)
  function centre(f) {
    let anneau = null, plusGrande = 0;
    polygonesDe(f.geometry).forEach(p => {
      let a = 0;
      for (let i = 0; i < p[0].length - 1; i++) a += p[0][i][0] * p[0][i + 1][1] - p[0][i + 1][0] * p[0][i][1];
      if (Math.abs(a) > plusGrande) { plusGrande = Math.abs(a); anneau = p[0]; }
    });
    let a = 0, x = 0, y = 0;
    for (let i = 0; i < anneau.length - 1; i++) {
      const [x0, y0] = anneau[i], [x1, y1] = anneau[i + 1], c = x0 * y1 - x1 * y0;
      a += c; x += (x0 + x1) * c; y += (y0 + y1) * c;
    }
    x /= 3 * a; y /= 3 * a;
    if (dansRegion(y, x, f)) return L.latLng(y, x);
    const [x1, y1, x2, y2] = f.cadre;
    let meilleur = null, dmin = Infinity;
    for (let i = 1; i < 20; i++) for (let j = 1; j < 20; j++) {
      const la = y1 + (y2 - y1) * i / 20, ln = x1 + (x2 - x1) * j / 20;
      const d = (la - y) ** 2 + (ln - x) ** 2;
      if (d < dmin && dansRegion(la, ln, f)) { dmin = d; meilleur = L.latLng(la, ln); }
    }
    return meilleur;
  }
  const nombre = x => nombreFr(Math.round(x), 0);

  // ---------- Les 8 sujets ----------
  const SUJETS = [
    {titre: 'Les 14 districts de Côte d\'Ivoire', texte: 'Montrer à quel district appartenait chaque partie du pays (découpage de 2011 ; 12 des 14 districts ont été supprimés en janvier 2026).',
      type: 'nominale', raisonType: 'les districts sont des catégories différentes, sans aucun ordre entre elles.',
      implantation: 'zone', raisonImplantation: 'chaque district est une surface.',
      variables: ['couleur', 'grain'], regle: 'Une donnée nominale en implantation zonale → la couleur (des teintes différentes) : chaque district se distingue, aucun ne paraît plus important. Le grain (des trames différentes) est aussi possible, mais avec 14 districts la couleur est bien plus lisible.',
      erreur: 'Un dégradé du clair au foncé invente un ordre : le district le plus foncé semble « plus » que les autres.',
      async dessiner(juste) {
        const fs = (await lire('districts.geojson')).features;
        const c = juste ? TEINTES : fs.map((f, k) => degrade(k / (fs.length - 1)));
        zones(fs, f => c[fs.indexOf(f)]);
        return {titre: 'Les districts de Côte d\'Ivoire', source: 'CNTIG / OCHA', lignes: fs.map((f, k) => [carre(c[k]), f.properties.nom])};
      }},
    {titre: 'Les barrages et les aéroports', texte: 'Localiser deux sortes d\'équipements : les aéroports et les barrages hydroélectriques.',
      type: 'nominale', raisonType: 'ce sont deux sortes d\'équipements différentes, sans ordre entre elles.',
      implantation: 'point', raisonImplantation: 'un aéroport ou un barrage est un lieu précis.',
      variables: ['forme', 'couleur'], regle: 'Une donnée nominale en implantation ponctuelle → la forme : deux formes bien différentes, de même taille (un avion pour les aéroports, un carré bleu pour les barrages). La couleur marche aussi. Évite d\'associer cercle, carré et triangle : l\'œil les sépare mal.',
      erreur: 'Deux tailles différentes font croire que les aéroports sont « plus » importants que les barrages.',
      async dessiner(juste) {
        const l = await lire('lieux.json'), T = l.types;
        const aeroports = l.lieux.filter(x => T[x[1]] === 'Aéroport'), barrages = l.lieux.filter(x => T[x[1]] === 'Barrage');
        if (juste) {
          aeroports.forEach(x => symbole([x[2], x[3]], 'avion', '#263238', 20));
          barrages.forEach(x => symbole([x[2], x[3]], 'carre', '#1565c0', 15));
          return {titre: 'Les aéroports et les barrages hydroélectriques', source: 'GeoNames (CC BY 4.0)',
            lignes: [[forme('avion', '#263238', 20), 'Aéroport (' + aeroports.length + ')'], [forme('carre', '#1565c0', 15), 'Barrage hydroélectrique (' + barrages.length + ')']]};
        }
        aeroports.forEach(x => symbole([x[2], x[3]], 'rond', '#6a1b9a', 20));
        barrages.forEach(x => symbole([x[2], x[3]], 'rond', '#6a1b9a', 9));
        return {titre: 'Les aéroports et les barrages hydroélectriques', source: 'GeoNames (CC BY 4.0)',
          lignes: [[forme('rond', '#6a1b9a', 20), 'Aéroport'], [forme('rond', '#6a1b9a', 9), 'Barrage hydroélectrique']]};
      }},
    {titre: 'La hiérarchie des villes', texte: 'Montrer le rang des villes : les 2 capitales, les 12 chefs-lieux de district, puis les autres chefs-lieux de région.',
      type: 'ordonnee', raisonType: 'les villes sont classées par rang (une hiérarchie) : capitale, puis chef-lieu de district, puis chef-lieu de région.',
      implantation: 'point', raisonImplantation: 'une ville est un lieu précis.',
      variables: ['taille', 'valeur'], regle: 'Une donnée ordonnée en implantation ponctuelle → la taille : des symboles de plus en plus gros, dans une même couleur, le plus gros pour le rang le plus élevé. La valeur (du clair au foncé) marche aussi.',
      erreur: 'Trois couleurs différentes de même taille : on ne voit plus quelles villes sont les plus importantes.',
      async dessiner(juste) {
        const rangDe = nom => (nom === 'Abidjan' || nom === 'Yamoussoukro' ? 0 : CHEFS_DISTRICT.includes(nom) ? 1 : 2);
        const tailles = [12, 7.5, 4], c = juste ? ['#b71c1c', '#b71c1c', '#b71c1c'] : ARC.slice(0, 3);
        Object.entries(R.VILLES).sort((a, b) => rangDe(b[0]) - rangDe(a[0]))
          .forEach(([nom, ll]) => rond(ll, juste ? tailles[rangDe(nom)] : 6, c[rangDe(nom)]));
        const noms = ['Capitale (Abidjan, Yamoussoukro)', 'Chef-lieu de district', 'Autre chef-lieu de région'];
        return {titre: 'La hiérarchie des villes de Côte d\'Ivoire', source: 'CNTIG / OCHA, positions GeoNames',
          lignes: noms.map((n, k) => [disque(c[k], juste ? tailles[k] : 6), n])};
      }},
    {titre: 'Les fleuves et les grandes rivières', texte: 'Montrer les principaux cours d\'eau, en distinguant les 4 grands fleuves des rivières.',
      type: 'ordonnee', raisonType: 'un fleuve est plus important qu\'une rivière : c\'est un classement (une hiérarchie).',
      implantation: 'ligne', raisonImplantation: 'un cours d\'eau est un trait.',
      variables: ['taille', 'valeur'], regle: 'Une donnée ordonnée en implantation linéaire → la taille, c\'est-à-dire l\'épaisseur du trait, dans le même bleu (un code couleur familier pour l\'eau) : les fleuves en trait épais, les rivières en trait fin. Un bleu plus foncé pour les fleuves marche aussi (la valeur).',
      erreur: 'Une couleur différente par cours d\'eau, de même épaisseur : on ne voit plus quels sont les grands fleuves.',
      async dessiner(juste) {
        const fs = (await lire('eau.geojson')).features.filter(f => f.properties.genre === 'Cours d\'eau' && f.properties.grand);
        const noms = [...new Set(fs.map(f => f.properties.nom))];
        L.geoJSON({type: 'FeatureCollection', features: fs}, options({style: f => {
          const fleuve = FLEUVES.includes(f.properties.nom);
          return juste ? {color: '#1565c0', weight: fleuve ? 4.5 : 1.6} : {color: ARC[noms.indexOf(f.properties.nom) % ARC.length], weight: 2.5};
        }})).addTo(dessin);
        return {titre: 'Les fleuves et les grandes rivières de Côte d\'Ivoire', source: 'contributeurs OpenStreetMap',
          lignes: juste ? [[trait('#1565c0', 4.5), 'Fleuve (Cavally, Sassandra, Bandama, Comoé)'], [trait('#1565c0', 1.6), 'Rivière']]
            : ARC.map((c, k) => [trait(c, 2.5), k < 4 ? noms[k] : 'Les autres : d\'autres couleurs encore'])};
      }},
    {titre: 'La population des régions en 2021', texte: 'Le nombre d\'habitants de chaque région et des 2 districts autonomes (recensement de 2021).',
      type: 'absolue', raisonType: 'c\'est le nombre total d\'habitants de chaque région (un dénombrement), que l\'on peut additionner.',
      implantation: 'zone', raisonImplantation: 'le nombre est donné pour chaque région, c\'est-à-dire pour une surface.',
      variables: ['taille'], regle: 'Une donnée quantitative absolue → la taille, la seule variable possible : des cercles proportionnels placés sur le centroïde de chaque région (la surface du cercle suit le nombre d\'habitants).',
      erreur: 'Un total en aplats de couleur, l\'erreur classique : une grande région peu peuplée paraît aussi importante qu\'une petite région très peuplée, et l\'on ne voit pas qu\'Abidjan a plus de 6 millions d\'habitants.',
      async dessiner(juste) {
        const p = (await lire('population.json')).regions, hab = f => (p[f.properties.nom] || [0, 0])[1];
        if (juste) {
          const max = Math.max(...regions.map(hab)), rayon = v => Math.max(2, 26 * Math.sqrt(v / max));
          [...regions].sort((a, b) => hab(b) - hab(a)).forEach(f => { const c = centre(f); if (c) rond(c, rayon(hab(f)), '#d95f02'); });
          return {titre: 'La population des régions de Côte d\'Ivoire en 2021', source: 'INS (RGPH 2021)',
            lignes: [6000000, 1000000, 200000].map(v => [disque('#d95f02', rayon(v)), nombre(v) + ' habitants'])};
        }
        const k = classes(regions.map(hab), 5);
        zones(regions, f => ROUGES[k.index(hab(f))]);
        return {titre: 'La population des régions de Côte d\'Ivoire en 2021', source: 'INS (RGPH 2021)',
          lignes: ROUGES.map((c, i) => [carre(c), k.bornes(i).map(nombre).join(' à ') + ' hab.'])};
      }},
    {titre: 'La densité de population des régions en 2021', texte: 'Le nombre d\'habitants par km² de chaque région et des 2 districts autonomes.',
      type: 'relative', raisonType: 'une densité est un rapport (des habitants divisés par des km²), pas un total.',
      implantation: 'zone', raisonImplantation: 'la densité est calculée pour chaque région, une surface.',
      variables: ['valeur', 'grain'], regle: 'Une donnée quantitative relative en implantation zonale → la valeur : un dégradé d\'une même couleur, en 5 classes (quantiles : autant de régions dans chaque classe) ; clair = peu dense, foncé = très dense. C\'est une carte choroplèthe. Le grain est aussi possible, mais moins lisible.',
      erreur: 'Cinq couleurs différentes, comme un arc-en-ciel : l\'œil ne sait pas quelle couleur est « plus dense » qu\'une autre.',
      async dessiner(juste) {
        const p = (await lire('population.json')).regions;
        const densite = f => (p[f.properties.nom] || [0, 0])[1] / f.properties.surface_km2;
        const k = classes(regions.map(densite), 5), c = juste ? ROUGES : ARC;
        zones(regions, f => c[k.index(densite(f))]);
        return {titre: 'La densité de population des régions en 2021', source: 'INS (RGPH 2021), CNTIG / OCHA',
          lignes: c.map((x, i) => [carre(x), k.bornes(i).map(nombre).join(' à ') + ' hab./km²'])};
      }},
    {titre: 'Les grands ensembles géologiques', texte: 'Montrer les grandes familles de roches du sous-sol.',
      type: 'nominale', raisonType: 'ce sont des familles de roches différentes, sans ordre entre elles.',
      implantation: 'zone', raisonImplantation: 'chaque ensemble couvre une surface.',
      variables: ['couleur', 'grain'], regle: 'Une donnée nominale en implantation zonale → la couleur (ou le grain) : chaque ensemble se distingue sans paraître « plus » qu\'un autre.',
      erreur: 'Un dégradé du clair au foncé fait croire qu\'un ensemble de roches est « plus » qu\'un autre.',
      async dessiner(juste) {
        const fs = await featuresGeologie(), noms = [...new Set(fs.map(f => classeGeologie(f.properties).nom))];
        const couleur = f => (juste ? classeGeologie(f.properties).couleur : BRUNS[noms.indexOf(classeGeologie(f.properties).nom) + 1]);
        const aire = f => { const c = f.cadre || cadreDe(f.geometry); return (c[2] - c[0]) * (c[3] - c[1]); };
        zones([...fs].sort((a, b) => aire(b) - aire(a)), couleur); // les grandes zones d'abord, les petites par-dessus
        return {titre: 'Les grands ensembles géologiques de Côte d\'Ivoire', source: 'BGS (CC BY-SA 4.0)',
          lignes: noms.map(n => [carre(couleur(fs.find(f => classeGeologie(f.properties).nom === n))), n])};
      }},
    {titre: 'Les pluies moyennes annuelles', texte: 'La hauteur moyenne de pluie tombée en un an (en millimètres), de 1991 à 2020, sur tout le pays.',
      type: 'relative', raisonType: 'c\'est une mesure continue (des millimètres par an en chaque lieu), pas un total que l\'on additionne : elle se traite comme une donnée relative, en classes.',
      implantation: 'zone', raisonImplantation: 'la pluie tombe sur tout le territoire : c\'est une surface continue.',
      variables: ['valeur', 'grain'], regle: 'Une donnée quantitative relative en implantation zonale → la valeur : un dégradé de bleu (un code couleur familier pour l\'eau), du clair (peu de pluie) au foncé (beaucoup), en 5 classes. Le grain est aussi possible, mais moins lisible.',
      erreur: 'Des couleurs différentes, comme un arc-en-ciel : on ne voit plus où il pleut le plus.',
      async dessiner(juste) {
        const g = await grilleClimat(), carres = [];
        g.grille.forEach((ligne, i) => ligne.forEach((c, j) => { if (c) carres.push({i, j, mm: c.slice(0, 12).reduce((s, x) => s + x, 0)}); }));
        const k = classes(carres.map(c => c.mm), 5), couleurs = juste ? BLEUS : ARC;
        carres.forEach(c => L.rectangle([[g.nord - (c.i + 1) * g.pas, g.ouest + c.j * g.pas], [g.nord - c.i * g.pas, g.ouest + (c.j + 1) * g.pas]],
          options({stroke: false, fillColor: couleurs[k.index(c.mm)], fillOpacity: 0.92})).addTo(dessin));
        return {titre: 'Les pluies moyennes annuelles (1991-2020)', source: 'TerraClimate (CC BY 4.0)',
          lignes: couleurs.map((x, i) => [carre(x), k.bornes(i).map(nombre).join(' à ') + ' mm'])};
      }}
  ];
  function degrade(t) { // un bleu, du clair (0) au foncé (1)
    const a = [222, 235, 247], b = [8, 48, 107];
    return 'rgb(' + a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(',') + ')';
  }

  // Pourquoi une variable ne convient pas à ce sujet (les règles du cours)
  function pourquoiPas(v, s) {
    if (v === 'forme' && s.implantation !== 'point') return 'La forme s\'utilise surtout en implantation ponctuelle : sur des ' + (s.implantation === 'zone' ? 'surfaces' : 'traits') + ', elle se lit mal.';
    const raisons = {
      nominale: {taille: 'La taille traduit un ordre ou des quantités : elle ferait croire que certains éléments « comptent plus ».',
        valeur: 'La valeur (du clair au foncé) traduit un ordre : elle inventerait une hiérarchie qui n\'existe pas.',
        grain: 'Le grain se voit mal sur de petits symboles : il sert surtout pour des surfaces.',
        orientation: 'L\'orientation ne sépare que 3 ou 4 catégories, et se lit mal.'},
      ordonnee: {couleur: 'La couleur est uniquement différenciatrice : l\'œil ne peut pas y voir d\'ordre.',
        forme: 'La forme est uniquement différenciatrice : elle ne traduit jamais un ordre.',
        orientation: 'L\'orientation montre des différences, pas un ordre.',
        grain: 'Le grain se lit mal sur des points ou des traits fins : la taille ou la valeur traduisent mieux l\'ordre.'},
      absolue: {valeur: 'La valeur traduit un ordre, pas des quantités : pour un total, la seule variable possible est la taille.',
        couleur: 'Un total en aplats de couleur, c\'est l\'erreur classique : pour une quantité absolue, la seule variable possible est la taille.',
        grain: 'Le grain ne traduit pas des quantités : pour un total, la seule variable possible est la taille.',
        orientation: 'L\'orientation ne traduit pas des quantités : pour un total, la seule variable possible est la taille.'},
      relative: {taille: 'La taille (les cercles proportionnels) est réservée aux quantités absolues ; un rapport (densité, taux) se traduit par la valeur, en classes.',
        couleur: 'Des couleurs différentes ne montrent pas d\'ordre : il faut un dégradé du clair au foncé (la valeur).',
        orientation: 'L\'orientation ne traduit pas d\'ordre.'}
    };
    return (raisons[s.type] && raisons[s.type][v]) || 'Cette variable ne convient pas ici.';
  }

  // ---------- Le jeu ----------
  let rang = 0, etape = 0, score = 0, ratees = [], repondu = false, vue = 'juste';
  const total = () => SUJETS.length * 3;
  function fondPays() {
    if (!pays) pays = L.geoJSON({type: 'FeatureCollection', features: regions}, options({style: R.STYLE.fondLeger, attribution: SOURCE_LIMITES}));
    R.calques.clearLayers();
    pays.addTo(R.calques);
    dessin.clearLayers();
    dessin.addTo(R.calques);
  }
  const vueDuPays = () => R.vueEnsemble(pays && pays.getBounds());
  // La légende de la carte du sujet, dans le panneau : son titre, ses symboles et sa source (l'habillage)
  function cacherLegende(cible = 'rv-s-legende') { $(cible).classList.remove('visible'); $(cible).innerHTML = ''; }
  function montrerLegende(l, faux, cible = 'rv-s-legende') {
    $(cible).innerHTML = (faux ? '<div class="rv-l-faux">❌ À éviter</div>' : '') + '<b>' + esc(l.titre) + '</b>'
      + '<div class="rv-l-lignes' + (l.lignes.length > 6 ? ' rv-l-colonnes' : '') + '">'
      + l.lignes.map(([s, t]) => '<div class="rv-l-ligne">' + s + '<span>' + esc(t) + '</span></div>').join('') + '</div>'
      + '<small>Source : ' + esc(l.source) + '</small>';
    $(cible).classList.add('visible');
  }
  async function accueil() { // l'onglet « Sémiologie graphique » du choix
    await R.attendreLimites().catch(() => {});
    cacherLegende();
    if (regions.length) { fondPays(); vueDuPays(); }
    const r = R.lireRecords();
    $('rv-record-semio').textContent = (r['semio|1'] ? 'Ton record au niveau 1 : ' + r['semio|1'] : '') + (r['semio|1'] && r['semio|2'] ? ' · ' : '')
      + (r['semio|2'] ? 'au niveau 2 : ' + r['semio|2'] : '');
  }
  function commencer() {
    rang = 0; etape = 0; score = 0; ratees = [];
    R.etat('semio');
    fondPays();
    poser();
  }
  function poser() {
    const s = SUJETS[rang];
    repondu = false;
    dessin.clearLayers();
    cacherLegende();
    $('panneau-revision').classList.remove('rv-carte-sujet');
    $('rv-s-progres').textContent = 'Sujet ' + (rang + 1) + ' sur ' + SUJETS.length;
    $('rv-s-score').textContent = 'Score : ' + score + ' / ' + total();
    $('rv-s-titre').textContent = s.titre;
    $('rv-s-texte').textContent = s.texte;
    $('rv-s-question').textContent = QUESTIONS[etape];
    const choix = etape === 0 ? TYPES : etape === 1 ? IMPLANTATIONS : VARIABLES;
    $('rv-s-choix').className = etape === 2 ? 'rv-s-variables' : '';
    $('rv-s-choix').innerHTML = Object.entries(choix).map(([cle, texte]) => '<button type="button" data-cle="' + cle + '">'
      + (etape === 2 ? '<span class="rv-picto rv-picto-' + cle + '"></span>' : '') + esc(texte) + '</button>').join('');
    $('rv-s-retour').textContent = '';
    $('rv-s-retour').className = '';
    $('rv-s-suivant').style.display = 'none';
    $('rv-s-erreur').style.display = 'none';
    vueDuPays();
  }
  $('rv-s-choix').addEventListener('click', e => {
    const b = e.target.closest('button[data-cle]');
    if (!b || repondu) return;
    repondu = true;
    const s = SUJETS[rang], choisi = b.dataset.cle;
    const bonnes = etape === 0 ? [s.type] : etape === 1 ? [s.implantation] : s.variables, juste = bonnes.includes(choisi);
    $('rv-s-choix').querySelectorAll('button').forEach(x => {
      x.disabled = true;
      if (bonnes.includes(x.dataset.cle)) x.classList.add('juste');
      else if (x === b) x.classList.add('faux');
    });
    if (juste) score++;
    else ratees.push({rang, etape});
    $('rv-s-score').textContent = 'Score : ' + score + ' / ' + total();
    let texte;
    if (etape === 0) texte = (juste ? '✓ Oui : c\'est ' : '✗ Non : c\'est ') + NOM_TYPE[s.type] + ', car ' + esc(s.raisonType);
    else if (etape === 1) texte = (juste ? '✓ Oui, ' : '✗ Non : l\'implantation est ') + NOM_IMPLANTATION[s.implantation] + ', car ' + esc(s.raisonImplantation);
    else texte = juste ? '✓ Bien choisi : ' + NOM_VARIABLE[choisi] + '.' : '✗ ' + esc(pourquoiPas(choisi, s)) + ' Ici : <b>' + bonnes.map(v => NOM_VARIABLE[v]).join('</b> ou <b>') + '</b>.';
    $('rv-s-retour').innerHTML = texte;
    $('rv-s-retour').className = juste ? 'juste' : 'faux';
    $('rv-s-suivant').textContent = etape < 2 ? 'Continuer' : 'Voir la carte';
    $('rv-s-suivant').style.display = '';
  });
  async function montrerCarte() {
    const s = SUJETS[rang];
    dessin.clearLayers();
    $('rv-s-question').textContent = vue === 'juste' ? '🗺 La bonne carte' : '❌ L\'erreur à éviter';
    $('panneau-revision').classList.add('rv-carte-sujet'); // sur téléphone : moins de texte, plus de carte
    $('rv-s-choix').innerHTML = '';
    try {
      const l = await s.dessiner(vue === 'juste');
      if (SUJETS[rang] !== s) return; // un autre sujet entre-temps
      montrerLegende(l, vue !== 'juste');
    } catch (e) {
      console.warn('IGTMAPSIG : carte du sujet impossible', e);
      $('rv-s-retour').textContent = 'Impossible de dessiner cette carte (' + e.message + ').';
      return;
    }
    $('rv-s-retour').innerHTML = vue === 'juste' ? '📌 ' + esc(s.regle) : '❌ ' + esc(s.erreur);
    $('rv-s-retour').className = vue === 'juste' ? 'juste' : 'faux';
    $('rv-s-erreur').textContent = vue === 'juste' ? 'Voir l\'erreur à éviter' : 'Revoir la bonne carte';
    $('rv-s-erreur').style.display = '';
    $('rv-s-suivant').textContent = rang < SUJETS.length - 1 ? 'Sujet suivant' : 'Voir mon résultat';
    $('rv-s-suivant').style.display = '';
    vueDuPays();
  }
  function suivant() {
    if (etape < 2 && repondu) { etape++; poser(); return; }
    if (etape === 2 && repondu) { etape = 3; vue = 'juste'; montrerCarte(); return; }
    if (etape === 3) {
      if (rang < SUJETS.length - 1) { rang++; etape = 0; poser(); } else terminer();
    }
  }
  function terminer() {
    dessin.clearLayers();
    cacherLegende();
    const records = R.lireRecords(), ancien = records['semio|1'] ? Number(records['semio|1'].split('/')[0]) : -1;
    let record = '';
    if (score > ancien) {
      records['semio|1'] = score + '/' + total();
      try { localStorage.setItem('revision-records', JSON.stringify(records)); } catch (e) {}
      if (ancien >= 0) record = ' Nouveau record !';
    } else record = ' Ton record : ' + records['semio|1'] + '.';
    const part = score / total();
    $('rv-s-resultat').textContent = 'Score : ' + score + ' sur ' + total();
    $('rv-s-message').textContent = (part === 1 ? 'Parfait, tu maîtrises les règles !' : part >= 0.8 ? 'Très bien !' : part >= 0.5 ? 'Pas mal : relis les règles de tes erreurs.'
      : 'Relis la fiche des règles, puis recommence.') + record;
    const sujetsRates = [...new Set(ratees.map(x => x.rang))];
    $('rv-s-erreurs').innerHTML = sujetsRates.map(r => '<li><b>' + esc(SUJETS[r].titre) + '</b> : '
      + ratees.filter(x => x.rang === r).map(x => ['la nature des données', 'l\'implantation', 'la variable visuelle'][x.etape]).join(', ') + '</li>').join('');
    $('rv-s-titre-erreurs').style.display = sujetsRates.length ? '' : 'none';
    R.etat('semio-fin');
    vueDuPays();
  }

  // ---------- Le jeu, niveau 2 : choisir et poser soi-même les symboles (version 3.8) ----------
  // Pour chaque sujet : 1. sa légende (les symboles), 2. les poser sur la carte, 3. le titre et l'habillage ; puis la
  // correction, sur 10 points : la sémiologie (4), la position des symboles (3), le titre (2) et l'habillage (1).
  const FAMILLES_ZONES = { // des familles de couleur (une teinte chacune), en 4 valeurs, du clair au foncé
    rouge: ['#fee5d9', '#fcae91', '#fb6a4a', '#cb181d'], orange: ['#feedde', '#fdbe85', '#fd8d3c', '#d94701'],
    vert: ['#edf8e9', '#bae4b3', '#74c476', '#238b45'], bleu: ['#eff3ff', '#bdd7e7', '#6baed6', '#2171b5'],
    violet: ['#f2f0f7', '#cbc9e2', '#9e9ac8', '#6a51a3']};
  const FAMILLES_POINTS = {rouge: ['#fcbba1', '#fb6a4a', '#a50f15'], vert: ['#c7e9c0', '#74c476', '#006d2c'],
    bleu: ['#c6dbef', '#6baed6', '#08519c'], gris: ['#d9d9d9', '#969696', '#252525']};
  const FORMES2 = {rond: 'Rond', carre: 'Carré', triangle: 'Triangle', etoile: 'Étoile'};
  const TAILLES2 = {petit: 9, moyen: 14, grand: 20};
  const NOMS_TAILLES = {petit: 'Petit', moyen: 'Moyen', grand: 'Grand'};
  const RANGS = ['Capitale', 'Chef-lieu de district', 'Chef-lieu de région'];
  const SEUILS_DENSITE = [50, 100, 150];
  const CLASSES_DENSITE = ['Moins de 50 hab./km²', '50 à 100 hab./km²', '100 à 150 hab./km²', '150 hab./km² et plus'];
  const REPRESENTATIONS = {cercles: 'Cercles proportionnels', aplats: 'Aplats de couleur (dégradé)', symboles: 'Symboles de même taille'};
  const ICI = /c[ôo]te[\s-]*d.?ivoire|ivoirien/i;
  const N2 = [
    {cle: 'geologie', titre: 'Les grands ensembles géologiques', nature: 'nominale', type: 'zones', theme: /g[ée]olog|roche|sous-sol|socle/i,
      consigne: 'Donnée qualitative nominale, implantation zonale. Choisis une couleur pour chaque ensemble, colorie les 4 zones sur la carte, puis fais le titre et l\'habillage. Deux ensembles sont de toutes petites zones (au contour épais) : agrandis la carte pour bien les voir.'},
    {cle: 'villes', titre: 'La hiérarchie des villes', nature: 'ordonnee', type: 'points', theme: /ville|hi[ée]rarch|urbain|capitale|chef/i,
      consigne: 'Donnée qualitative ordonnée, implantation ponctuelle. Choisis un symbole pour chaque rang, place les 7 villes demandées, puis fais le titre et l\'habillage.',
      aPlacer: [['Abidjan', 0], ['Yamoussoukro', 0], ['Bouaké', 1], ['Korhogo', 1], ['San-Pédro', 1], ['Divo', 2], ['Agboville', 2]]},
    {cle: 'densite', titre: 'La densité de population des districts en 2021', nature: 'relative', type: 'zones', theme: /densit/i,
      consigne: 'Donnée quantitative relative, implantation zonale, déjà mise en 4 classes (seuils fixes : 50, 100 et 150 hab./km²). Choisis une couleur pour chaque classe, colorie chaque district selon sa densité (regarde les données), puis fais le titre et l\'habillage.'},
    {cle: 'population', titre: 'La population des régions en 2021', nature: 'absolue', type: 'representation', theme: /population|habitant/i,
      consigne: 'Donnée quantitative absolue (des habitants). Choisis ta représentation et sa couleur, touche les 6 régions demandées, puis fais le titre et l\'habillage.',
      aPlacer: ['District autonome d\'Abidjan', 'Gbêkê', 'Poro', 'Haut-Sassandra', 'San-Pédro', 'Bafing']}
  ];
  let n2 = null, score2 = 0, notes2 = [];
  const sujet2 = () => N2[n2.i];
  const couleurZone = c => (c ? FAMILLES_ZONES[c.famille][c.valeur] : '#ffffff');
  const couleurPoint = c => FAMILLES_POINTS[c.famille][c.valeur];

  async function preparer2(i) { // les zones à colorier, ou ce qu'il faut placer
    const s = N2[i], d = {i, etape: 1, actif: 0, zones: [], places: [], titre: '', habillage: {echelle: false, nord: false, source: false},
      representation: null, famille: null, vue: 'moi', note: null};
    if (s.cle === 'geologie') {
      const fs = await featuresGeologie(), noms = Object.values(CLASSES_GEOLOGIE).map(c => c.nom);
      d.entrees = noms.map(nom => ({nom, couleur: null}));
      d.zones = fs.map(f => ({f, nom: classeGeologie(f.properties).nom, bonne: noms.indexOf(classeGeologie(f.properties).nom), choisie: null}));
    } else if (s.cle === 'densite') {
      const fs = (await lire('districts.geojson')).features, p = (await lire('population.json')).regions, cumul = {};
      fs.forEach(f => { f.cadre = f.cadre || cadreDe(f.geometry); });
      regions.forEach(r => { const c = cumul[r.properties.district] = cumul[r.properties.district] || [0, 0]; c[0] += (p[r.properties.nom] || [0, 0])[1]; c[1] += r.properties.surface_km2; });
      d.entrees = CLASSES_DENSITE.map(nom => ({nom, couleur: null}));
      d.zones = fs.map(f => {
        const c = cumul[f.properties.nom] || [0, 1], densite = c[0] / c[1];
        return {f, nom: f.properties.nom, densite, bonne: SEUILS_DENSITE.filter(x => densite >= x).length, choisie: null};
      });
    } else if (s.cle === 'villes') {
      d.entrees = RANGS.map(nom => ({nom, forme: null, taille: null, couleur: null}));
    } else {
      d.pop = (await lire('population.json')).regions;
    }
    // Un toucher choisit la plus petite zone qui le contient (une zone peut en entourer une autre)
    d.zones.forEach(z => { z.f.cadre = z.f.cadre || cadreDe(z.f.geometry); });
    const aire = z => (z.f.cadre[2] - z.f.cadre[0]) * (z.f.cadre[3] - z.f.cadre[1]);
    d.ordreZones = [...d.zones].sort((a, b) => aire(a) - aire(b));
    return d;
  }

  async function commencer2() {
    score2 = 0; notes2 = [];
    R.etat('semio2');
    fondPays();
    await ouvrirSujet2(0);
  }
  async function ouvrirSujet2(i) {
    $('rv-n2-contenu').innerHTML = '<small>Préparation…</small>';
    try { n2 = await preparer2(i); } catch (e) {
      console.warn('IGTMAPSIG : sujet impossible', e);
      $('rv-n2-contenu').textContent = 'Impossible de préparer ce sujet (' + e.message + ').';
      return;
    }
    cacherLegende('rv-n2-legende');
    redessiner2();
    afficher2();
    vueDuPays();
  }

  // ---------- La carte de l'élève (redessinée à chaque changement) ----------
  function redessiner2() {
    dessin.clearLayers();
    const s = sujet2();
    // Les grandes zones d'abord, les petites par-dessus. Une zone pas encore coloriée reste blanche avec son contour :
    // c'est le fond de carte à colorier.
    if (s.type === 'zones') [...n2.ordreZones].reverse().forEach(z => {
      if (z.choisie !== null) zones([z.f], () => couleurZone(n2.entrees[z.choisie].couleur));
      else L.geoJSON(z.f, options({style: {color: '#8d7b68', weight: aireDe(z.f) < PETITE ? 2.5 : 1, fillColor: '#ffffff', fillOpacity: 0.6}})).addTo(dessin);
    });
    else if (s.type === 'points') n2.places.forEach(p => { const e = n2.entrees[p.rang]; symbole(p.latlng, e.forme, couleurPoint(e.couleur), TAILLES2[e.taille]); });
    else {
      const habitants = f => (n2.pop[f.properties.nom] || [0, 0])[1], max = Math.max(...regions.map(habitants));
      const k = classes(regions.map(habitants), 4), teinte = FAMILLES_ZONES[n2.famille || 'orange'];
      n2.places.forEach(p => {
        const f = p.region;
        if (!f) return;
        if (n2.representation === 'aplats') zones([f], () => teinte[k.index(habitants(f))]);
        else { const c = centre(f); if (c) rond(c, n2.representation === 'cercles' ? Math.max(2, 26 * Math.sqrt(habitants(f) / max)) : 7, teinte[3]); }
      });
    }
  }

  // ---------- Le panneau, selon l'étape ----------
  const pastille = (couleur, vide) => '<i class="rv-l-carre' + (vide ? ' rv-vide' : '') + '" style="background:' + couleur + '"></i>';
  function apercu(e) { // le symbole d'un élément de la légende, ou un « ? » s'il n'est pas encore choisi
    if (sujet2().type === 'points') return e.forme && e.taille && e.couleur ? forme(e.forme, couleurPoint(e.couleur), TAILLES2[e.taille]) : '<i class="rv-l-carre rv-vide">?</i>';
    return e.couleur ? pastille(couleurZone(e.couleur)) : '<i class="rv-l-carre rv-vide">?</i>';
  }
  const listeEntrees = () => '<div class="rv-n2-entrees">' + n2.entrees.map((e, k) => '<button type="button" class="rv-n2-entree' + (k === n2.actif ? ' actif' : '')
    + '" data-entree="' + k + '">' + apercu(e) + '<span>' + esc(e.nom) + '</span></button>').join('') + '</div>';
  function afficher2() {
    const s = sujet2(), c = $('rv-n2-contenu'), act = n2.entrees && n2.entrees[n2.actif] || {};
    const choisie = (fam, k) => (act.couleur && act.couleur.famille === fam && act.couleur.valeur === k ? ' actif' : '');
    $('rv-n2-progres').textContent = 'Niveau 2 · Sujet ' + (n2.i + 1) + ' sur ' + N2.length;
    $('rv-n2-score').textContent = 'Score : ' + score2 + ' / ' + N2.length * 10;
    $('rv-n2-titre').textContent = s.titre;
    $('rv-n2-consigne').textContent = s.consigne;
    $('rv-n2-retour').textContent = '';
    $('rv-n2-retour').className = '';
    $('rv-n2-suivant').style.display = '';
    $('rv-n2-annuler').style.display = 'none';
    $('rv-n2-voir').style.display = 'none';
    if (n2.etape === 1) {
      $('rv-n2-etape').textContent = 'Étape 1 sur 3 : ta légende';
      if (s.type === 'zones') c.innerHTML = '<small>Touche un élément de la légende, puis sa couleur.</small>' + listeEntrees()
        + '<div class="rv-n2-palette">' + Object.entries(FAMILLES_ZONES).map(([fam, vs]) => '<div class="rv-n2-famille">' + vs.map((v, k) =>
          '<button type="button" class="rv-n2-nuance' + choisie(fam, k) + '" data-famille="' + fam + '" data-valeur="' + k + '" style="background:' + v + '" aria-label="' + fam + ' ' + (k + 1) + '"></button>').join('') + '</div>').join('') + '</div>';
      else if (s.type === 'points') c.innerHTML = '<small>Touche un rang, puis choisis sa forme, sa taille et sa couleur.</small>' + listeEntrees()
        + '<div class="rv-n2-ligne"><span>Forme</span>' + Object.keys(FORMES2).map(f => '<button type="button" class="rv-n2-forme' + (act.forme === f ? ' actif' : '') + '" data-forme="' + f + '" aria-label="' + FORMES2[f] + '">' + svgForme(f, '#555', 16) + '</button>').join('') + '</div>'
        + '<div class="rv-n2-ligne"><span>Taille</span>' + Object.keys(TAILLES2).map(t => '<button type="button" class="rv-n2-taille' + (act.taille === t ? ' actif' : '') + '" data-taille="' + t + '">' + NOMS_TAILLES[t] + '</button>').join('') + '</div>'
        + '<div class="rv-n2-ligne rv-n2-couleurs"><span>Couleur</span><div class="rv-n2-palette">' + Object.entries(FAMILLES_POINTS).map(([fam, vs]) => '<div class="rv-n2-famille">' + vs.map((v, k) =>
          '<button type="button" class="rv-n2-nuance' + choisie(fam, k) + '" data-famille="' + fam + '" data-valeur="' + k + '" style="background:' + v + '" aria-label="' + fam + ' ' + (k + 1) + '"></button>').join('') + '</div>').join('') + '</div></div>';
      else c.innerHTML = '<small>Ta représentation :</small><div class="rv-n2-entrees">' + Object.entries(REPRESENTATIONS).map(([k, t]) => '<button type="button" class="rv-n2-repr'
          + (n2.representation === k ? ' actif' : '') + '" data-repr="' + k + '"><span>' + t + '</span></button>').join('') + '</div>'
        + '<div class="rv-n2-ligne"><span>Couleur</span>' + Object.entries(FAMILLES_ZONES).map(([fam, vs]) => '<button type="button" class="rv-n2-nuance' + (n2.famille === fam ? ' actif' : '')
          + '" data-famille="' + fam + '" style="background:' + vs[3] + '" aria-label="' + fam + '"></button>').join('') + '</div>';
      $('rv-n2-suivant').textContent = 'Continuer : poser sur la carte';
    } else if (n2.etape === 2) {
      $('rv-n2-etape').textContent = 'Étape 2 sur 3 : pose tes symboles sur la carte';
      if (s.type === 'zones') {
        const faites = n2.zones.filter(z => z.choisie !== null).length;
        c.innerHTML = '<small>Touche un élément de ta légende, puis les zones de la carte à colorier avec lui. ' + pluriel(faites, 'zone') + ' coloriée' + (faites > 1 ? 's' : '') + ' sur ' + n2.zones.length + '.</small>'
          + listeEntrees() + (s.cle === 'densite' ? '<details class="rv-n2-donnees"' + (n2.donneesOuvertes ? ' open' : '') + '><summary>Voir les données (densité de chaque district)</summary><table>'
            + [...n2.zones].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map(z => '<tr><td>' + esc(z.nom) + '</td><td>' + nombreFr(z.densite, 1) + ' hab./km²</td></tr>').join('') + '</table></details>' : '');
      } else {
        const aPlacer = s.aPlacer, n = n2.places.length;
        if (n < aPlacer.length) {
          const [nom, rang] = s.type === 'points' ? aPlacer[n] : [aPlacer[n], null];
          c.innerHTML = '<p class="rv-n2-demande">📍 Touche sur la carte : <b>' + esc(nom) + '</b>' + (rang !== null ? ' (' + RANGS[rang].toLowerCase() + ')' : '') + '</p><small>' + n + ' sur ' + aPlacer.length + ' placé' + (n > 1 ? 's' : '') + '.</small>';
        } else c.innerHTML = '<p class="rv-n2-demande">✓ Tout est placé.</p>';
        $('rv-n2-annuler').style.display = '';
        $('rv-n2-annuler').disabled = !n;
      }
      $('rv-n2-suivant').textContent = 'Continuer : titre et habillage';
    } else if (n2.etape === 3) {
      $('rv-n2-etape').textContent = 'Étape 3 sur 3 : le titre et l\'habillage';
      c.innerHTML = '<label class="rv-n2-champ">Titre de ta carte<input id="rv-n2-titre-carte" type="text" maxlength="120" placeholder="Quoi, où, quand ?" value="' + esc(n2.titre) + '"></label>'
        + '<small>Ce que ta carte doit aussi avoir :</small>'
        + [['echelle', 'Une échelle'], ['nord', 'L\'orientation (la flèche du nord)'], ['source', 'La source des données']].map(([k, t]) =>
          '<label class="rv-n2-case"><input type="checkbox" data-habit="' + k + '"' + (n2.habillage[k] ? ' checked' : '') + '> ' + t + '</label>').join('');
      $('rv-n2-suivant').textContent = 'Corriger ma carte';
    } else {
      $('rv-n2-etape').textContent = '✅ La correction';
      c.innerHTML = '<ul class="rv-n2-notes">' + n2.note.lignes.map(([juste, texte]) => '<li class="' + (juste ? 'juste' : 'faux') + '">' + (juste ? '✓ ' : '✗ ') + texte + '</li>').join('')
        + '</ul><p class="rv-n2-total">Ta note : <b>' + n2.note.total + ' / 10</b></p>';
      $('rv-n2-voir').textContent = n2.vue === 'moi' ? 'Voir le corrigé' : 'Revoir ma carte';
      $('rv-n2-voir').style.display = '';
      $('rv-n2-suivant').textContent = n2.i < N2.length - 1 ? 'Sujet suivant' : 'Voir mon résultat';
    }
  }

  // Les choix de l'étape 1, et le « pinceau » de l'étape 2
  $('rv-n2-contenu').addEventListener('click', e => {
    if (!n2) return;
    const b = e.target.closest('button');
    if (!b) return;
    const s = sujet2(), entree = n2.entrees && n2.entrees[n2.actif];
    if (b.dataset.entree !== undefined) n2.actif = Number(b.dataset.entree);
    else if (n2.etape !== 1) return;
    else if (b.dataset.repr) n2.representation = b.dataset.repr;
    else if (b.dataset.famille && s.type === 'representation') n2.famille = b.dataset.famille;
    else if (b.dataset.famille) entree.couleur = {famille: b.dataset.famille, valeur: Number(b.dataset.valeur)};
    else if (b.dataset.forme) entree.forme = b.dataset.forme;
    else if (b.dataset.taille) entree.taille = b.dataset.taille;
    // Le rang suivant devient actif quand celui-ci est complet (forme, taille et couleur)
    if (n2.etape === 1 && entree && !b.dataset.entree && (s.type === 'zones' ? entree.couleur : entree.forme && entree.taille && entree.couleur)
      && n2.actif < n2.entrees.length - 1 && (s.type === 'zones' || b.dataset.famille)) n2.actif++;
    redessiner2();
    afficher2();
  });
  // Les données ouvertes restent ouvertes, et la carte se replace au-dessus du panneau qui a grandi
  $('rv-n2-contenu').addEventListener('toggle', e => { if (n2 && e.target.matches('details')) { n2.donneesOuvertes = e.target.open; vueDuPays(); } }, true);
  $('rv-n2-contenu').addEventListener('input', e => {
    if (!n2) return;
    if (e.target.id === 'rv-n2-titre-carte') n2.titre = e.target.value;
    if (e.target.dataset.habit) n2.habillage[e.target.dataset.habit] = e.target.checked;
  });

  // La zone que prend un toucher : la plus petite qui le contient. Une toute petite zone se prend aussi
  // en touchant juste à côté d'elle (jusqu'à 14 pixels), car un doigt est plus gros qu'elle.
  function zoneTouchee(ll) {
    const c = map.latLngToContainerPoint(ll), px = p => map.latLngToContainerPoint([p[1], p[0]]);
    const pres = f => dansRegion(ll.lat, ll.lng, f) || polygonesDe(f.geometry).some(anneaux => anneaux.some(a =>
      a.some((p, i) => i > 0 && L.LineUtil.pointToSegmentDistance(c, px(a[i - 1]), px(p)) <= 14)));
    return n2.ordreZones.find(x => aireDe(x.f) < PETITE && pres(x.f)) || n2.ordreZones.find(x => dansRegion(ll.lat, ll.lng, x.f));
  }
  // Un toucher sur la carte, à l'étape 2
  map.on('click', e => {
    if (!n2 || n2.etape !== 2 || $('panneau-revision').dataset.etat !== 'semio2' || n2.vue !== 'moi') return;
    const s = sujet2(), ll = e.latlng;
    if (s.type === 'zones') {
      const z = zoneTouchee(ll);
      if (!z) { $('rv-n2-retour').textContent = 'Touche à l\'intérieur du pays.'; return; }
      z.choisie = n2.actif;
    } else {
      if (n2.places.length >= s.aPlacer.length) return;
      if (s.type === 'points') n2.places.push({latlng: ll, rang: s.aPlacer[n2.places.length][1]});
      else {
        const f = regions.find(r => dansRegion(ll.lat, ll.lng, r));
        if (!f) { $('rv-n2-retour').textContent = 'Touche à l\'intérieur du pays.'; return; }
        n2.places.push({region: f, latlng: ll});
      }
    }
    redessiner2();
    afficher2();
  });

  // ---------- La correction ----------
  function corriger2() {
    const s = sujet2(), lignes = [];
    let semio = 0, place = 0;
    const ligne = (ok, points, max, texte) => { lignes.push([ok, texte + ' (' + points + ' / ' + max + ')']); return points; };
    if (s.cle === 'geologie') {
      const c = n2.entrees.map(x => x.couleur), familles = new Set(c.map(x => x.famille));
      const differentes = new Set(c.map(x => x.famille + x.valeur)).size === c.length;
      semio += ligne(differentes, differentes ? 2 : 0, 2, differentes ? 'Chaque ensemble a sa couleur.' : 'Deux ensembles ont la même couleur : on ne peut plus les distinguer.');
      semio += ligne(familles.size > 1, familles.size > 1 ? 1 : 0, 1, familles.size > 1 ? 'Des teintes différentes, sans ordre : c\'est juste pour une donnée nominale.'
        : 'Un dégradé d\'une seule couleur invente un ordre entre les roches : pour une donnée nominale, il faut des teintes différentes.');
      const eau = n2.entrees.findIndex(x => /eau/i.test(x.nom)), bleu = eau < 0 || c[eau].famille === 'bleu';
      semio += ligne(bleu, bleu ? 1 : 0, 1, bleu ? 'L\'eau est en bleu : un code couleur familier.' : 'L\'eau devrait être en bleu : c\'est un code couleur familier que tout le monde comprend.');
    } else if (s.cle === 'villes') {
      const e = n2.entrees, t = e.map(x => TAILLES2[x.taille]), v = e.map(x => x.couleur.valeur);
      const memeForme = new Set(e.map(x => x.forme)).size === 1, memeFamille = new Set(e.map(x => x.couleur.famille)).size === 1;
      const parTaille = t[0] > t[1] && t[1] > t[2], parValeur = memeFamille && t[0] === t[1] && t[1] === t[2] && v[0] > v[1] && v[1] > v[2];
      semio += ligne(memeForme, memeForme ? 1 : 0, 1, memeForme ? 'La même forme pour tous les rangs.' : 'Des formes différentes : la forme montre des différences, jamais un ordre.');
      semio += ligne(parTaille || parValeur, parTaille || parValeur ? 2 : 0, 2, parTaille ? 'L\'ordre se voit par la taille : le plus gros symbole pour la capitale.'
        : parValeur ? 'L\'ordre se voit par la valeur : le plus foncé pour la capitale.' : 'L\'ordre ne se voit pas : la capitale doit avoir le plus gros symbole (taille) ou le plus foncé (valeur), puis on descend rang par rang.');
      semio += ligne(memeFamille, memeFamille ? 1 : 0, 1, memeFamille ? 'Une seule famille de couleur.' : 'Des couleurs différentes ajoutent des différences sans ordre : garde une seule famille de couleur.');
    } else if (s.cle === 'densite') {
      const c = n2.entrees.map(x => x.couleur), memeFamille = new Set(c.map(x => x.famille)).size === 1;
      const croissant = memeFamille && c.every((x, k) => k === 0 || x.valeur > c[k - 1].valeur);
      semio += ligne(memeFamille, memeFamille ? 2 : 0, 2, memeFamille ? 'Une seule couleur pour les 4 classes : un dégradé.' : 'Des couleurs différentes ne montrent pas d\'ordre : pour une donnée relative, il faut un dégradé d\'une même couleur.');
      semio += ligne(croissant, croissant ? 2 : 0, 2, croissant ? 'Du clair (peu dense) au foncé (très dense) : la variable valeur.' : 'Les classes doivent aller du plus clair (faible densité) au plus foncé (forte densité).');
    } else {
      const ok = n2.representation === 'cercles';
      semio += ligne(ok, ok ? 4 : 0, 4, ok ? 'Des cercles proportionnels : la taille, la seule variable possible pour une quantité absolue.'
        : n2.representation === 'aplats' ? 'Des aplats de couleur pour un total : c\'est l\'erreur classique. Il fallait des cercles proportionnels (la taille).'
          : 'Des symboles de même taille ne montrent pas les quantités : il fallait des cercles proportionnels (la taille).');
    }
    // La position des symboles
    let justes = 0, total = 0;
    if (s.type === 'zones') { total = n2.zones.length; justes = n2.zones.filter(z => z.choisie === z.bonne).length; }
    else if (s.type === 'points') {
      total = s.aPlacer.length;
      n2.places.forEach((p, k) => {
        const vrai = L.latLng(R.VILLES[s.aPlacer[k][0]]);
        const px = map.latLngToContainerPoint(p.latlng).distanceTo(map.latLngToContainerPoint(vrai));
        p.juste = map.distance(p.latlng, vrai) / 1000 <= 30 || px <= 28;
        if (p.juste) justes++;
      });
    } else {
      total = s.aPlacer.length;
      n2.places.forEach((p, k) => { p.juste = p.region && p.region.properties.nom === s.aPlacer[k]; if (p.juste) justes++; });
    }
    place = Math.round(3 * justes / total);
    ligne(justes === total, place, 3, (s.type === 'zones' ? 'Zones bien coloriées' : s.type === 'points' ? 'Villes bien placées' : 'Régions bien touchées') + ' : ' + justes + ' sur ' + total);
    // Le titre et l'habillage
    const titre = n2.titre.trim(), theme = s.theme.test(titre), lieu = ICI.test(titre);
    const pTitre = (theme ? 1 : 0) + (lieu ? 1 : 0);
    ligne(pTitre === 2, pTitre, 2, !titre ? 'Ta carte n\'a pas de titre : il doit dire quoi, où et quand.'
      : theme && lieu ? 'Le titre dit de quoi parle la carte et où.' : !theme ? 'Le titre doit dire de quoi parle la carte.' : 'Le titre doit dire où : en Côte d\'Ivoire.');
    const manque = [['echelle', 'l\'échelle'], ['nord', 'l\'orientation'], ['source', 'la source']].filter(([k]) => !n2.habillage[k]).map(([, t]) => t);
    ligne(!manque.length, manque.length ? 0 : 1, 1, manque.length ? 'Il manque à l\'habillage : ' + manque.join(', ') + '.' : 'L\'habillage est complet : échelle, orientation et source.');
    const totalSujet = semio + place + pTitre + (manque.length ? 0 : 1);
    return {lignes, total: totalSujet};
  }
  async function voir2() { // « Voir le corrigé » ou « Revoir ma carte »
    n2.vue = n2.vue === 'moi' ? 'corrige' : 'moi';
    if (n2.vue === 'moi') { cacherLegende('rv-n2-legende'); redessiner2(); afficher2(); return; }
    dessin.clearLayers();
    const s = sujet2();
    let l;
    if (s.cle === 'densite') {
      const t = FAMILLES_ZONES.rouge;
      n2.zones.forEach(z => zones([z.f], () => t[z.bonne]));
      l = {titre: 'La densité de population des districts de Côte d\'Ivoire en 2021', source: 'INS (RGPH 2021), CNTIG / OCHA', lignes: CLASSES_DENSITE.map((n, k) => [carre(t[k]), n])};
    } else l = await SUJETS.find(x => x.titre === s.titre || (s.cle === 'geologie' && x.titre === 'Les grands ensembles géologiques')).dessiner(true);
    montrerLegende({...l, titre: 'Corrigé : ' + l.titre}, false, 'rv-n2-legende');
    afficher2();
    vueDuPays();
  }
  function suivant2() {
    const s = sujet2();
    if (n2.etape === 1) {
      const manque = s.type === 'representation' ? (!n2.representation || !n2.famille) : n2.entrees.some(e => (s.type === 'zones' ? !e.couleur : !(e.forme && e.taille && e.couleur)));
      if (manque) { $('rv-n2-retour').textContent = s.type === 'representation' ? 'Choisis ta représentation et sa couleur.' : 'Choisis d\'abord un symbole pour chaque élément de la légende.'; $('rv-n2-retour').className = 'faux'; return; }
      n2.etape = 2; n2.actif = 0;
    } else if (n2.etape === 2) n2.etape = 3;
    else if (n2.etape === 3) {
      n2.note = corriger2();
      score2 += n2.note.total;
      notes2.push([s.titre, n2.note.total]);
      n2.etape = 4;
    } else {
      if (n2.vue !== 'moi') cacherLegende('rv-n2-legende');
      if (n2.i < N2.length - 1) { ouvrirSujet2(n2.i + 1); return; }
      terminer2();
      return;
    }
    redessiner2();
    afficher2();
    vueDuPays();
  }
  function terminer2() {
    dessin.clearLayers();
    cacherLegende('rv-n2-legende');
    const total = N2.length * 10, records = R.lireRecords(), ancien = records['semio|2'] ? Number(records['semio|2'].split('/')[0]) : -1;
    let record = '';
    if (score2 > ancien) {
      records['semio|2'] = score2 + '/' + total;
      try { localStorage.setItem('revision-records', JSON.stringify(records)); } catch (e) {}
      if (ancien >= 0) record = ' Nouveau record !';
    } else record = ' Ton record : ' + records['semio|2'] + '.';
    const part = score2 / total;
    $('rv-n2-resultat').textContent = 'Score : ' + score2 + ' sur ' + total;
    $('rv-n2-message').textContent = (part >= 0.9 ? 'Excellent, tu sais faire une carte !' : part >= 0.7 ? 'Très bien !' : part >= 0.5 ? 'Pas mal : relis les corrections.'
      : 'Relis la fiche des règles, puis recommence.') + record;
    $('rv-n2-notes').innerHTML = notes2.map(([t, n]) => '<li>' + esc(t) + ' : <b>' + n + ' / 10</b></li>').join('');
    n2 = null;
    R.etat('semio2-fin');
    vueDuPays();
  }

  // ---------- Les boutons ----------
  $('rv-lire-regles').onclick = () => { cacherLegende(); R.etat('regles'); $('rv-regles').scrollTop = 0; $('panneau-revision').scrollTop = 0; };
  $('rv-regles-retour').onclick = () => { R.etat('choix'); accueil(); };
  $('rv-regles-jeu').onclick = commencer;
  $('rv-jeu-semio').onclick = commencer;
  $('rv-s-suivant').onclick = suivant;
  $('rv-s-erreur').onclick = () => { vue = vue === 'juste' ? 'erreur' : 'juste'; montrerCarte(); };
  $('rv-s-arreter').onclick = () => { R.etat('choix'); accueil(); };
  $('rv-s-rejouer').onclick = commencer;
  $('rv-s-menu').onclick = () => { R.etat('choix'); accueil(); };
  $('rv-jeu-semio2').onclick = commencer2;
  $('rv-n2-suivant').onclick = suivant2;
  $('rv-n2-voir').onclick = voir2;
  $('rv-n2-annuler').onclick = () => { if (n2 && n2.places.length) { n2.places.pop(); redessiner2(); afficher2(); } };
  $('rv-n2-arreter').onclick = () => { n2 = null; cacherLegende('rv-n2-legende'); R.etat('choix'); accueil(); };
  $('rv-n2-rejouer').onclick = commencer2;
  $('rv-n2-menu').onclick = () => { R.etat('choix'); accueil(); };
  R.surFermeture(() => { dessin.clearLayers(); cacherLegende(); cacherLegende('rv-n2-legende'); n2 = null; });

  return {accueil, etat: () => ({sujet: rang, etape, score, total: total(), repondu, vue, titre: SUJETS[rang] && SUJETS[rang].titre}),
    reponses: () => { const s = SUJETS[rang]; return etape === 0 ? [s.type] : etape === 1 ? [s.implantation] : s.variables; }, nombreSujets: SUJETS.length,
    // Pour les essais automatiques du niveau 2 : où en est le sujet, et ses zones
    niveau2: () => n2 && {sujet: N2[n2.i].cle, etape: n2.etape, actif: n2.actif, places: n2.places.length, note: n2.note && n2.note.total,
      zones: n2.zones.map(z => ({nom: z.nom, bonne: z.bonne, choisie: z.choisie})), aPlacer: N2[n2.i].aPlacer || null, score: score2},
    zoneNiveau2: k => n2.zones[k].f, zoneTouchee: ll => n2.zones.indexOf(zoneTouchee(L.latLng(ll)))};
})();
