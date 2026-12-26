// ---------- Le mode révision (bouton 🎓, version 3.6) ----------
// Un quiz sur la carte de la Côte d'Ivoire, qui marche sans connexion. La carte s'affiche sans fond, sans noms et sans
// tes éléments : on retrouve les régions, les districts, les départements, les chefs-lieux de région, les fleuves,
// les lacs et les lagunes, en touchant le bon endroit ou en choisissant le bon nom parmi 4.
// Les limites viennent de regions.js (CNTIG / OCHA), les cours d'eau de donnees/eau.geojson (OpenStreetMap),
// la position des villes de GeoNames (licence CC BY 4.0, comme donnees/lieux.json) : le panneau cite ces sources.
const Revision = (() => {
  const TOLERANCE_PX = 28;  // un toucher à moins de 28 pixels d'un cours d'eau, d'un lac ou d'une ville compte
  const TOLERANCE_KM = 25;  // pour une ville, un toucher à moins de 25 km compte aussi
  const SOURCE_VILLES = 'Villes : <a href="https://www.geonames.org/">GeoNames</a> (CC BY 4.0)';
  // Les chefs-lieux de région, écrits comme dans les limites (regions.js), à leur position GeoNames.
  const VILLES = {'Abengourou': [6.7297, -3.4964], 'Abidjan': [5.3544, -4.0017], 'Aboisso': [5.4678, -3.2071], 'Adzopé': [6.1069, -3.8619],
    'Agboville': [5.928, -4.2132], 'Bondoukou': [8.0402, -2.8], 'Bongouanou': [6.6517, -4.2041], 'Bouaflé': [6.9904, -5.7442],
    'Bouaké': [7.6939, -5.0303], 'Bouna': [9.2693, -2.9951], 'Boundiali': [9.5217, -6.4869], 'Dabou': [5.3256, -4.3769],
    'Daloa': [6.8773, -6.4502], 'Daoukro': [7.0591, -3.9631], 'Dimbokro': [6.6468, -4.7052], 'Divo': [5.8374, -5.3572],
    'Duékoué': [6.742, -7.3492], 'Ferkessédougou': [9.5928, -5.1945], 'Gagnoa': [6.1319, -5.9506], 'Guiglo': [6.5437, -7.4935],
    'Katiola': [8.1373, -5.101], 'Korhogo': [9.458, -5.6296], 'Man': [7.4125, -7.5538], 'Mankono': [8.0586, -6.1897],
    'Minignan': [9.9974, -7.8359], 'Odienné': [9.5051, -7.5643], 'San-Pédro': [4.7485, -6.6363], 'Sassandra': [4.9538, -6.0853],
    'Soubré': [5.7838, -6.5939], 'Séguéla': [7.9611, -6.6731], 'Touba': [8.2833, -7.6833], 'Toumodi': [6.558, -5.0177], 'Yamoussoukro': [6.8205, -5.2767]};
  // Les cours d'eau et plans d'eau du quiz : le nom affiché, puis leurs noms dans donnees/eau.geojson.
  const EAUX = [['Cavally', ['Cavally']], ['Sassandra', ['Sassandra']], ['Bandama', ['Bandama', 'Bandama blanc']], ['Comoé', ['Comoé']],
    ['N\'Zi', ['N\'zi']], ['Marahoué (Bandama rouge)', ['La Marahoué', 'Bandama Rouge']], ['Bagoé', ['Bagoé']], ['Agnéby', ['Agnéby']],
    ['Mé', ['Mé']], ['Bia', ['Bia']], ['Lobo', ['Lobo']], ['Davo', ['Davo']], ['Bou', ['Bou']], ['N\'Zo', ['N’Zo']],
    ['Lac de Kossou', ['Lac de Kossou']], ['Lac de Buyo', ['Lac de Buyo']], ['Lac de Taabo', ['Lac de Taabo']], ['Lac d\'Ayamé', ['Lac d\'Ayamé']],
    ['Lagune Ébrié', ['Lagune Ébrié']], ['Lagune Aby', ['Lagune Aby']]];
  const THEMES = [
    {cle: 'regions', titre: 'Les régions', genre: 'région', question: 'Comment s\'appelle la région (ou le district autonome) en orange ?'},
    {cle: 'districts', titre: 'Les districts (jusqu\'en 2026)', genre: 'district', question: 'Comment s\'appelle le district en orange ?'},
    {cle: 'departements', titre: 'Les départements', genre: 'département', question: 'Comment s\'appelle le département en orange ?'},
    {cle: 'villes', titre: 'Les chefs-lieux de région'},
    {cle: 'eaux', titre: 'Fleuves, rivières, lacs et lagunes'}
  ];
  const STYLE = {
    fond: {color: '#a99c7c', weight: 1, fillColor: '#f4ecd8', fillOpacity: 1},
    fondFin: {color: '#a99c7c', weight: 0.7, fillColor: '#f4ecd8', fillOpacity: 1},
    fondLeger: {color: '#d3c7aa', weight: 0.8, fillColor: '#f4ecd8', fillOpacity: 1},
    eau: {color: '#3b82c4', weight: 2.5, fillColor: '#3b82c4', fillOpacity: 0.55},
    question: {color: '#e65100', weight: 4, fillColor: '#ff9800', fillOpacity: 0.8},
    juste: {color: '#1b5e20', weight: 4, fillColor: '#43a047', fillOpacity: 0.75},
    faux: {color: '#b71c1c', weight: 4, fillColor: '#e53935', fillOpacity: 0.6}
  };
  map.createPane('revision').style.zIndex = 450;
  map.createPane('revisionNoms').style.zIndex = 460;
  const rendu = L.svg({pane: 'revision', padding: 0.5});
  const calques = L.layerGroup();   // le dessin du thème et les marques de la question en cours
  const marques = [];               // ce qui est retiré à chaque question : marqueurs, traits, noms affichés
  const donnees = {};               // par thème, une fois préparé : {fond, items}
  let theme = THEMES[0], tour = null, question = null, repondu = false, minuteur = null, vueAvant = null, partieChoisie = 'carte';
  const aFermer = [];               // ce que les autres parties (semiologie.js) rangent à la fermeture

  const lireRecords = () => { try { return JSON.parse(localStorage.getItem('revision-records')) || {}; } catch (e) { return {}; } };
  const cleRecord = () => theme.cle + '|' + $('rv-type').value + '|' + $('rv-nombre').value;
  const melanger = liste => { const t = [...liste]; for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; } return t; };
  const etat = e => { $('panneau-revision').dataset.etat = e; };
  const hauteurPanneau = () => (window.innerWidth >= 700 ? 0 : $('panneau-revision').offsetHeight);
  function vueEnsemble(cadre) { // tout le pays (ou le cadre donné), au-dessus du panneau
    const fond = donnees[theme.cle] && donnees[theme.cle].fond, b = cadre || (fond && fond.getBounds());
    if (b) map.fitBounds(b, {paddingTopLeft: [10, 10], paddingBottomRight: [window.innerWidth >= 700 ? 430 : 10, hauteurPanneau() + 10], animate: false});
  }

  // ---------- Les données de chaque thème (sans connexion : tout vient de l'application) ----------
  async function attendreLimites() {
    for (let i = 0; i < 60 && !regions.length; i++) await new Promise(ok => setTimeout(ok, 250));
    if (!regions.length) throw new Error('les limites des régions ne sont pas chargées');
  }
  const lireFichier = nom => lireDonnee(nom).then(rep => { if (!rep.ok) throw new Error('erreur ' + rep.status); return rep.json(); });
  const fondDe = (features, style, attribution) => L.geoJSON({type: 'FeatureCollection', features},
    {pane: 'revision', renderer: rendu, interactive: false, style, attribution});

  async function preparer(cle) {
    if (donnees[cle]) return donnees[cle];
    await attendreLimites();
    let fond, items;
    if (cle === 'regions' || cle === 'departements' || cle === 'districts') {
      let features = cle === 'regions' ? regions : departements;
      if (cle === 'districts') {
        features = (await lireFichier('districts.geojson')).features;
        features.forEach(f => { f.cadre = cadreDe(f.geometry); });
      }
      items = [];
      fond = fondDe(features, cle === 'departements' ? STYLE.fondFin : STYLE.fond, SOURCE_LIMITES);
      fond.eachLayer(calque => items.push({nom: calque.feature.properties.nom, f: calque.feature, calque}));
    } else if (cle === 'villes') {
      const pays = fondDe(regions, STYLE.fondLeger, SOURCE_LIMITES), cadre = pays.getBounds();
      fond = L.layerGroup([pays, L.layerGroup([], {attribution: SOURCE_VILLES})]);
      fond.getBounds = () => cadre;
      items = Object.keys(VILLES).map(nom => ({nom, latlng: L.latLng(VILLES[nom]),
        regions: regions.filter(r => r.properties.chef_lieu === nom && !estAutonome(r.properties)).map(r => r.properties.nom)}));
    } else {
      const eau = await lireFichier('eau.geojson');
      const pays = fondDe(regions, STYLE.fondLeger, SOURCE_LIMITES);
      items = EAUX.map(([nom, noms]) => {
        const features = eau.features.filter(f => noms.includes(f.properties.nom));
        if (!features.length) return null;
        const plan = features.some(f => f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon');
        const calque = L.geoJSON({type: 'FeatureCollection', features}, {pane: 'revision', renderer: rendu, interactive: false, style: STYLE.eau, attribution: SOURCE_EAU});
        return {nom, plan, features, calque};
      }).filter(Boolean);
      const cadre = pays.getBounds();
      fond = L.layerGroup([pays, ...items.map(it => it.calque)]);
      fond.getBounds = () => cadre;
    }
    donnees[cle] = {fond, items};
    return donnees[cle];
  }

  // ---------- Ce que la carte montre ----------
  function styler(item, style) {
    if (!item.calque) return;
    if (item.plan === false) item.calque.setStyle({color: style.color, weight: style === STYLE.eau ? 2.5 : 6}); // un cours d'eau : un trait
    else item.calque.setStyle(style);
    if (item.calque.bringToFront) item.calque.bringToFront();
  }
  const styleDeBase = () => (theme.cle === 'departements' ? STYLE.fondFin : theme.cle === 'eaux' ? STYLE.eau : STYLE.fond);
  function nommer(calque, nom) { // le nom écrit sur la carte, après la réponse
    calque.bindTooltip(esc(nom), {permanent: true, direction: 'center', className: 'rv-nom', pane: 'revisionNoms'}).openTooltip();
    marques.push(() => calque.unbindTooltip());
  }
  function ajouter(calque) { calque.addTo(calques); marques.push(() => calques.removeLayer(calque)); return calque; }
  function effacerMarques() {
    marques.splice(0).forEach(f => f());
    if (donnees[theme.cle]) donnees[theme.cle].items.forEach(it => styler(it, styleDeBase()));
  }
  function montrerSiPetit(bounds) { // un petit département ou un petit lac : on s'en approche, avec ses voisins autour
    const taille = map.latLngToContainerPoint(bounds.getNorthEast()).distanceTo(map.latLngToContainerPoint(bounds.getSouthWest()));
    if (taille < 60) map.fitBounds(bounds.pad(2.5), {paddingBottomRight: [0, hauteurPanneau()], maxZoom: 10, animate: false});
  }
  const boundsDe = item => (item.latlng ? L.latLngBounds(item.latlng, item.latlng) : item.calque.getBounds());

  // ---------- Le thème choisi ----------
  function dessinerThemes() {
    const records = lireRecords(), n = $('rv-nombre').value, type = $('rv-type').value;
    $('rv-themes').innerHTML = THEMES.map(t => {
      const r = records[t.cle + '|' + type + '|' + n];
      return '<label><input type="radio" name="rv-theme" value="' + t.cle + '"' + (t === theme ? ' checked' : '') + '> ' + esc(t.titre)
        + (r ? '<small>record : ' + esc(r) + '</small>' : '') + '</label>';
    }).join('');
  }
  async function choisirTheme(cle) {
    theme = THEMES.find(t => t.cle === cle) || THEMES[0];
    calques.clearLayers();
    marques.length = 0;
    $('rv-commencer').disabled = true;
    $('rv-info').textContent = 'Préparation de la carte…';
    try {
      const d = await preparer(theme.cle);
      if (theme.cle !== cle || !document.body.classList.contains('revision')) return; // un autre thème choisi entre-temps, ou fermé
      calques.clearLayers();
      d.fond.addTo(calques);
      d.items.forEach(it => styler(it, styleDeBase()));
      $('rv-info').textContent = d.items.length + ' à retrouver sur la carte.';
      $('rv-commencer').disabled = false;
      vueEnsemble();
    } catch (e) {
      console.warn('IGTMAPSIG : révision impossible', e);
      $('rv-info').textContent = 'Impossible de préparer ce thème (' + e.message + '). Recharge l\'application, puis réessaie.';
    }
  }

  // ---------- Un tour de questions ----------
  function typeDe(item) {
    const choix = $('rv-type').value, t = choix === 'les-deux' ? (Math.random() < 0.5 ? 'carte' : 'nom') : choix;
    if (t === 'nom' && item.regions && item.regions.length && Math.random() < 0.5) return 'chef'; // « Quel est le chef-lieu de… ? »
    return t;
  }
  function commencer(questions, complet) {
    tour = {questions, i: 0, score: 0, erreurs: [], complet, record: cleRecord()};
    etat('jeu');
    poser();
  }
  function nouveauTour() {
    const items = donnees[theme.cle].items, n = $('rv-nombre').value === 'tout' ? items.length : Math.min(Number($('rv-nombre').value), items.length);
    commencer(melanger(items).slice(0, n).map(item => {
      const type = typeDe(item);
      return {item, type, region: type === 'chef' ? melanger(item.regions)[0] : null};
    }), true);
  }
  function choixPour(bonne, autres) {
    return melanger([bonne, ...melanger([...new Set(autres)].filter(x => x !== bonne)).slice(0, 3)]);
  }
  function poser() {
    clearTimeout(minuteur);
    question = tour.questions[tour.i];
    repondu = false;
    effacerMarques();
    const it = question.item, items = donnees[theme.cle].items;
    $('rv-progres').textContent = 'Question ' + (tour.i + 1) + ' sur ' + tour.questions.length;
    $('rv-score').textContent = 'Score : ' + tour.score;
    $('rv-retour').textContent = '';
    $('rv-retour').className = '';
    $('rv-suivant').style.display = 'none';
    let texte, choix = null;
    if (question.type === 'carte') {
      const genre = it.latlng ? 'ville' : it.plan === false ? 'cours d\'eau' : theme.genre && !it.nom.startsWith('District autonome') ? theme.genre : '';
      texte = '📍 Touche sur la carte : <b>' + esc(it.nom) + '</b>' + (genre ? ' (' + genre + ')' : '');
    } else if (question.type === 'chef') {
      const r = regions.find(x => x.properties.nom === question.region);
      ajouter(L.geoJSON(r, {pane: 'revision', renderer: rendu, interactive: false, style: STYLE.question}));
      texte = '❓ Quel est le chef-lieu de la région <b>' + esc(question.region) + '</b> (en orange) ?';
      choix = choixPour(it.nom, items.map(x => x.nom));
    } else {
      if (it.latlng) question.marque = ajouter(L.circleMarker(it.latlng, {pane: 'revision', renderer: rendu, interactive: false, radius: 9, ...STYLE.question, fillOpacity: 1}));
      else styler(it, STYLE.question);
      texte = '❓ ' + (it.latlng ? 'Quelle est la ville en orange ?' : it.plan === false ? 'Quel est le cours d\'eau en orange ?'
        : it.plan ? 'Quel est le plan d\'eau en orange ?' : theme.question);
      choix = choixPour(it.nom, items.filter(x => x.plan === it.plan).map(x => x.nom));
    }
    $('rv-question').innerHTML = texte;
    $('rv-reponses').innerHTML = choix ? choix.map(c => '<button type="button" data-choix="' + esc(c) + '">' + esc(c) + '</button>').join('') : '';
    vueEnsemble();
    if (question.type === 'nom' && !it.latlng) montrerSiPetit(boundsDe(it));
  }
  function repondre(juste, texte) {
    repondu = true;
    if (juste) tour.score++;
    else tour.erreurs.push(question);
    $('rv-score').textContent = 'Score : ' + tour.score;
    $('rv-retour').innerHTML = texte;
    $('rv-retour').className = juste ? 'juste' : 'faux';
    const dernier = tour.i === tour.questions.length - 1;
    $('rv-suivant').textContent = dernier ? 'Voir mon résultat' : 'Suivant';
    $('rv-suivant').style.display = '';
    if (juste) minuteur = setTimeout(suivant, 1400); // une bonne réponse : la question suivante vient toute seule
  }
  function suivant() {
    clearTimeout(minuteur);
    if (!tour) return;
    if (tour.i < tour.questions.length - 1) { tour.i++; poser(); } else terminer();
  }
  // La bonne réponse, en vert et avec son nom (et la mauvaise en rouge).
  function montrerReponse(item) {
    if (item.latlng) nommer(ajouter(L.circleMarker(item.latlng, {pane: 'revision', renderer: rendu, interactive: false, radius: 9, ...STYLE.juste, fillOpacity: 1})), item.nom);
    else { styler(item, STYLE.juste); nommer(item.calque, item.nom); }
  }

  // Une réponse choisie parmi les 4 noms.
  $('rv-reponses').addEventListener('click', e => {
    const b = e.target.closest('button[data-choix]');
    if (!b || repondu || !question) return;
    const it = question.item, bonne = it.nom, juste = b.dataset.choix === bonne;
    $('rv-reponses').querySelectorAll('button').forEach(x => {
      x.disabled = true;
      if (x.dataset.choix === bonne) x.classList.add('juste');
      else if (x === b) x.classList.add('faux');
    });
    // Sur la carte : la bonne réponse en vert, avec son nom ; le nom choisi par erreur en rouge, là où il se trouve.
    const choisi = juste ? null : donnees[theme.cle].items.find(x => x.nom === b.dataset.choix);
    if (choisi && choisi.latlng) nommer(ajouter(L.circleMarker(choisi.latlng, {pane: 'revision', renderer: rendu, interactive: false, radius: 7, ...STYLE.faux, fillOpacity: 1})), choisi.nom);
    else if (choisi) { styler(choisi, STYLE.faux); nommer(choisi.calque, choisi.nom); }
    if (question.type === 'chef') montrerReponse(it);
    else if (it.latlng) { question.marque.setStyle({...STYLE.juste, fillOpacity: 1}); nommer(question.marque, bonne); }
    else { styler(it, STYLE.juste); nommer(it.calque, bonne); }
    repondre(juste, juste ? '✓ Bravo, c\'est bien <b>' + esc(bonne) + '</b> !' : '✗ Non, c\'est <b>' + esc(bonne) + '</b>.');
  });

  // Un toucher sur la carte, pour une question « Touche sur la carte ».
  function distancePx(item, latlng) { // un cours d'eau ou un plan d'eau : la distance du toucher, en pixels (0 : dedans)
    const p = map.latLngToContainerPoint(latlng), px = ([x, y]) => map.latLngToContainerPoint([y, x]);
    let min = Infinity;
    item.features.forEach(f => {
      const g = f.geometry;
      if (g.type === 'Polygon' || g.type === 'MultiPolygon') {
        if (polygonesDe(g).some(poly => dansAnneau(latlng.lng, latlng.lat, poly[0]))) min = 0;
        polygonesDe(g).forEach(poly => poly.forEach(anneau => { min = Math.min(min, distanceTrait(p, anneau.map(px))); }));
      } else (g.type === 'LineString' ? [g.coordinates] : g.coordinates).forEach(l => { min = Math.min(min, distanceTrait(p, l.map(px))); });
    });
    return min;
  }
  function distanceTrait(p, points) {
    let min = Infinity;
    for (let i = 1; i < points.length; i++) min = Math.min(min, L.LineUtil.pointToSegmentDistance(p, points[i - 1], points[i]));
    return points.length === 1 ? p.distanceTo(points[0]) : min;
  }
  map.on('click', e => {
    if (!document.body.classList.contains('revision') || !question || repondu || question.type !== 'carte') return;
    const it = question.item, items = donnees[theme.cle].items, ll = e.latlng;
    if (it.f) { // une région, un district ou un département : celui qui contient le toucher
      const touche = items.find(x => dansRegion(ll.lat, ll.lng, x.f));
      if (touche === it) { montrerReponse(it); repondre(true, '✓ Bravo, c\'est bien <b>' + esc(it.nom) + '</b> !'); return; }
      if (touche) { styler(touche, STYLE.faux); nommer(touche.calque, touche.nom); }
      montrerReponse(it);
      montrerSiPetit(boundsDe(it));
      repondre(false, '✗ Non : tu as touché ' + (touche ? '<b>' + esc(touche.nom) + '</b>' : 'en dehors du pays') + '. <b>' + esc(it.nom) + '</b> est en vert.');
    } else if (it.latlng) { // une ville : assez près en kilomètres, ou du doigt
      const km = map.distance(ll, it.latlng) / 1000, px = map.latLngToContainerPoint(ll).distanceTo(map.latLngToContainerPoint(it.latlng));
      montrerReponse(it);
      if (km <= TOLERANCE_KM || px <= TOLERANCE_PX) { repondre(true, '✓ Bravo, c\'est bien <b>' + esc(it.nom) + '</b> !'); return; }
      ajouter(L.circleMarker(ll, {pane: 'revision', renderer: rendu, interactive: false, radius: 6, ...STYLE.faux, fillOpacity: 1}));
      ajouter(L.polyline([ll, it.latlng], {pane: 'revision', renderer: rendu, interactive: false, color: '#b71c1c', weight: 2, dashArray: '6 6'}));
      repondre(false, '✗ Non : <b>' + esc(it.nom) + '</b> est à ' + nombreFr(km, 0) + ' km de là (en vert).');
    } else { // un cours d'eau ou un plan d'eau : le plus proche du toucher
      const proches = items.map(x => ({x, d: distancePx(x, ll)})).filter(c => c.d <= TOLERANCE_PX).sort((a, b) => a.d - b.d);
      if (proches.some(c => c.x === it)) { montrerReponse(it); repondre(true, '✓ Bravo, c\'est bien <b>' + esc(it.nom) + '</b> !'); return; }
      if (proches.length) { styler(proches[0].x, STYLE.faux); nommer(proches[0].x.calque, proches[0].x.nom); }
      montrerReponse(it);
      montrerSiPetit(boundsDe(it));
      repondre(false, '✗ Non : tu as touché ' + (proches.length ? '<b>' + esc(proches[0].x.nom) + '</b>' : 'loin de tout cours d\'eau') + '. <b>' + esc(it.nom) + '</b> est en vert.');
    }
  });

  // ---------- Le résultat ----------
  function terminer() {
    clearTimeout(minuteur);
    effacerMarques();
    const n = tour.questions.length, s = tour.score, records = lireRecords();
    let record = '';
    if (tour.complet) {
      const ancien = records[tour.record] ? Number(records[tour.record].split('/')[0]) : -1;
      if (s > ancien) {
        records[tour.record] = s + '/' + n;
        try { localStorage.setItem('revision-records', JSON.stringify(records)); } catch (e) {}
        record = ancien >= 0 ? ' Nouveau record !' : '';
      } else record = ' Ton record : ' + records[tour.record] + '.';
    }
    const part = s / n;
    $('rv-resultat').textContent = 'Score : ' + s + ' sur ' + n;
    $('rv-message').textContent = (part === 1 ? 'Parfait, aucune erreur !' : part >= 0.8 ? 'Très bien !' : part >= 0.5 ? 'Pas mal, continue !'
      : 'Continue de t\'entraîner : revois tes erreurs.') + record;
    $('rv-erreurs').innerHTML = tour.erreurs.map(q => '<li>' + (q.type === 'chef' ? 'Chef-lieu de la région ' + esc(q.region) + ' : <b>' + esc(q.item.nom) + '</b>'
      : '<b>' + esc(q.item.nom) + '</b>') + '</li>').join('');
    $('rv-titre-erreurs').style.display = tour.erreurs.length ? '' : 'none';
    $('rv-revoir').style.display = tour.erreurs.length ? '' : 'none';
    question = null;
    etat('fin');
    vueEnsemble();
  }

  // ---------- Les deux parties du choix : « La carte » (le quiz) et « Sémiologie graphique » (semiologie.js) ----------
  function partie(p) {
    partieChoisie = p;
    $('panneau-revision').dataset.partie = p;
    $('rv-onglet-carte').classList.toggle('actif', p === 'carte');
    $('rv-onglet-semio').classList.toggle('actif', p === 'semio');
    if (p === 'carte') choisirTheme(theme.cle);
    else if (typeof Semiologie !== 'undefined') Semiologie.accueil();
  }

  // ---------- Ouvrir et fermer ----------
  async function ouvrir() {
    if ($('form').style.display === 'block') { alert('Termine d\'abord l\'élément en cours : touche « Enregistrer » ou « Annuler ».'); return; }
    map.closePopup();
    document.body.classList.remove('analyse', 'compte', 'export', 'horsligne', 'questions', 'miseenpage', 'projets', 'recherche', 'table', 'thematique');
    vueAvant = {centre: map.getCenter(), zoom: map.getZoom()};
    document.body.classList.add('revision');
    calques.addTo(map);
    etat('choix');
    dessinerThemes();
    partie(partieChoisie);
  }
  function fermer() {
    clearTimeout(minuteur);
    tour = null;
    question = null;
    effacerMarques();
    aFermer.forEach(f => f());
    calques.clearLayers();
    calques.remove();
    document.body.classList.remove('revision');
    if (vueAvant) map.setView(vueAvant.centre, vueAvant.zoom, {animate: false});
    vueAvant = null;
  }

  const ControleRevision = L.Control.extend({
    options: {position: 'topright'},
    onAdd() {
      const div = L.DomUtil.create('div', 'leaflet-bar controle-import');
      div.innerHTML = '<a href="#" id="btn-revision" title="Réviser : un quiz sur la carte (régions, villes, fleuves…)" role="button">🎓</a>';
      L.DomEvent.disableClickPropagation(div);
      return div;
    }
  });
  new ControleRevision().addTo(map);
  $('btn-revision').onclick = e => { e.preventDefault(); ouvrir(); };
  $('rv-onglet-carte').onclick = () => partie('carte');
  $('rv-onglet-semio').onclick = () => partie('semio');
  $('rv-themes').addEventListener('change', e => { if (e.target.name === 'rv-theme') choisirTheme(e.target.value); });
  ['rv-type', 'rv-nombre'].forEach(id => $(id).addEventListener('change', dessinerThemes));
  $('rv-commencer').onclick = () => { if (donnees[theme.cle]) nouveauTour(); };
  $('rv-suivant').onclick = suivant;
  $('rv-arreter').onclick = () => { clearTimeout(minuteur); tour = null; question = null; effacerMarques(); etat('choix'); dessinerThemes(); vueEnsemble(); };
  $('rv-revoir').onclick = () => commencer(melanger(tour.erreurs).map(q => ({...q})), false);
  $('rv-rejouer').onclick = nouveauTour;
  $('rv-autre').onclick = () => { tour = null; etat('choix'); dessinerThemes(); vueEnsemble(); };
  [$('rv-fermer'), $('rv-quitter'), $('rv-fermer-semio')].forEach(b => { b.onclick = fermer; });

  // Pour semiologie.js : le dessin du quiz, le panneau et les données partagées
  const interne = {calques, rendu, STYLE, VILLES, etat, vueEnsemble, attendreLimites, lireFichier, lireRecords, surFermeture: f => aFermer.push(f)};
  return {ouvrir, fermer, interne, etat: () => ({ouvert: document.body.classList.contains('revision'), theme: theme.cle,
    question: question && {type: question.type, nom: question.item.nom, region: question.region}, repondu,
    tour: tour && {i: tour.i, n: tour.questions.length, score: tour.score, erreurs: tour.erreurs.length}})};
})();
