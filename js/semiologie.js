// ---------- La sémiologie graphique (version 3.7) : les règles et le jeu « choisir la bonne représentation » ----------
// Dans le panneau 🎓 (revision.js). La fiche des règles est écrite dans index.html (#rv-regles).
// Le jeu (niveau 1) : 8 sujets sur la Côte d'Ivoire. Pour chacun, on choisit la nature des données, l'implantation, puis la
// variable visuelle ; ensuite la bonne carte est dessinée avec sa légende, et on peut voir « l'erreur à éviter ».
// Règles : Jacques Bertin, Sémiologie graphique (1967), avec les mots du cours de Kevin (B. Mericskay, Théorie des SIG, 2024) :
// données qualitatives nominales ou ordonnées, quantitatives absolues ou relatives ; implantation ponctuelle, linéaire ou
// zonale ; les variables dans l'ordre du cours, et son tableau de synthèse (Zanin et Trémélo, 2003) pour les bonnes réponses.
// Données déjà dans SIG CI : limites (CNTIG / OCHA), population (INS, RGPH 2021), cours d'eau (OpenStreetMap),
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
  const zones = (features, couleurDe) => L.geoJSON({type: 'FeatureCollection', features},
    options({style: f => ({color: '#ffffff', weight: 0.8, fillColor: couleurDe(f), fillOpacity: 0.92})})).addTo(dessin);
  const rond = (latlng, rayon, couleur) => L.circleMarker(latlng, options({radius: rayon, color: '#ffffff', weight: 1, fillColor: couleur, fillOpacity: 0.85})).addTo(dessin);
  function svgForme(forme, couleur, t) {
    if (forme === 'avion') return '<svg width="' + t + '" height="' + t + '" viewBox="0 0 20 20"><g fill="' + couleur + '" stroke="#ffffff" stroke-width="0.5">'
      + '<polygon points="2,11 10,6.5 18,11 18,13 10,10 2,13"/><polygon points="6,17.5 10,15 14,17.5 14,19 10,17.5 6,19"/><rect x="8.6" y="1" width="2.8" height="17.5" rx="1.4"/></g></svg>';
    const m = t / 2, d = forme === 'triangle' ? '<polygon points="' + m + ',1 ' + (t - 1) + ',' + (t - 1) + ' 1,' + (t - 1) + '"'
      : forme === 'carre' ? '<rect x="1.5" y="1.5" width="' + (t - 3) + '" height="' + (t - 3) + '"' : '<circle cx="' + m + '" cy="' + m + '" r="' + (m - 1) + '"';
    return '<svg width="' + t + '" height="' + t + '" viewBox="0 0 ' + t + ' ' + t + '">' + d + ' fill="' + couleur + '" stroke="#ffffff" stroke-width="1"/></svg>';
  }
  const symbole = (latlng, forme, couleur, t) => L.marker(latlng, {pane: 'revision', interactive: false, keyboard: false,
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
    {titre: 'Les 14 districts de Côte d\'Ivoire', texte: 'Montrer à quel district appartient chaque partie du pays.',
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
      variables: ['forme', 'couleur'], regle: 'Une donnée nominale en implantation ponctuelle → la forme : deux formes bien différentes, de même taille (✈ aéroport, ■ barrage). La couleur marche aussi. Évite d\'associer cercle, carré et triangle : l\'œil les sépare mal.',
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
        zones(fs, couleur);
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
  function cacherLegende() { $('rv-s-legende').classList.remove('visible'); $('rv-s-legende').innerHTML = ''; }
  function montrerLegende(l, faux) {
    $('rv-s-legende').innerHTML = (faux ? '<div class="rv-l-faux">❌ À éviter</div>' : '') + '<b>' + esc(l.titre) + '</b>'
      + '<div class="rv-l-lignes' + (l.lignes.length > 6 ? ' rv-l-colonnes' : '') + '">'
      + l.lignes.map(([s, t]) => '<div class="rv-l-ligne">' + s + '<span>' + esc(t) + '</span></div>').join('') + '</div>'
      + '<small>Source : ' + esc(l.source) + '</small>';
    $('rv-s-legende').classList.add('visible');
  }
  async function accueil() { // l'onglet « Sémiologie graphique » du choix
    await R.attendreLimites().catch(() => {});
    cacherLegende();
    if (regions.length) { fondPays(); vueDuPays(); }
    const r = R.lireRecords()['semio|1'];
    $('rv-record-semio').textContent = r ? 'Ton record au niveau 1 : ' + r : '';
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
      console.warn('SIG CI : carte du sujet impossible', e);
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
  R.surFermeture(() => { dessin.clearLayers(); cacherLegende(); });

  return {accueil, etat: () => ({sujet: rang, etape, score, total: total(), repondu, vue, titre: SUJETS[rang] && SUJETS[rang].titre}),
    reponses: () => { const s = SUJETS[rang]; return etape === 0 ? [s.type] : etape === 1 ? [s.implantation] : s.variables; }, nombreSujets: SUJETS.length};
})();
