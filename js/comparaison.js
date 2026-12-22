// IGTMAPSIG — Comparer deux dates avec des images satellite (versions 3.9 et 3.10).
// Deux sources d'images, au choix :
// - Esri (3.10) : World Imagery Wayback, les versions successives du fond World Imagery d'Esri, gardées depuis 2014.
//   Des photos très nettes (moins de 1 m par pixel). Chaque version reprend la meilleure photo connue à sa date :
//   d'une version à l'autre, un endroit peut garder la même photo. On montre donc la vraie date de la photo,
//   au centre de la carte, grâce au service de métadonnées de Wayback. Conditions d'Esri ; « Powered by Esri ».
// - Sentinel-2 (3.9) : EOxCloudless, mosaïques Sentinel-2 sans nuages, une par année, 10 m par pixel, d'EOX IT Services
//   GmbH, servies par EOX::Maps. Licence CC BY-NC-SA 4.0 : usage non commercial, avec l'attribution ci-dessous.
// Deux façons de comparer : le rideau (une barre à faire glisser, une date de chaque côté) ou le bouton qui bascule
// d'une date à l'autre. Les images ne sont jamais gardées sans connexion.
const Comparaison = (() => {
  // Sentinel-2 : 2017 n'existe pas sur la Côte d'Ivoire (tuiles vides), d'où le trou entre 2016 et 2018
  const ANNEES = [2016, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];
  // Esri : la toute première version de Wayback (20 février 2014), puis la dernière version de chaque année.
  // num : le numéro de la version dans l'adresse des tuiles ; meta : le service qui donne la date de ses photos.
  const ARCHIVES = [
    {an: 2014, num: 10, meta: '2014_r01'}, {an: 2015, num: 28163, meta: '2015_r23'},
    {an: 2016, num: 18966, meta: '2016_r22'}, {an: 2017, num: 25521, meta: '2017_r19'},
    {an: 2018, num: 23448, meta: '2018_r17'}, {an: 2019, num: 4756, meta: '2019_r16'},
    {an: 2020, num: 29260, meta: '2020_r16'}, {an: 2021, num: 26120, meta: '2021_r17'},
    {an: 2022, num: 45134, meta: '2022_r15'}, {an: 2023, num: 56102, meta: '2023_r11'},
    {an: 2024, num: 16453, meta: '2024_r13'}, {an: 2025, num: 13192, meta: '2025_r12'},
    {an: 2026, num: 3692, meta: '2026_r11'}
  ];
  const LIEUX = [
    {nom: 'Abidjan', cadre: [[5.22, -4.17], [5.52, -3.83]],
      aide: "Regarde les bords de la ville : là où le vert devient gris ou beige, de nouveaux quartiers ont été construits."},
    {nom: 'Parc national de Taï', cadre: [[5.10, -7.45], [6.15, -6.80]],
      aide: "Autour du parc, les taches claires dans le vert sont des forêts défrichées, souvent pour des plantations."},
    {nom: 'Mont Péko', cadre: [[6.93, -7.40], [7.23, -7.05]],
      aide: "Les taches claires dans la forêt sont des zones défrichées. Compare leur étendue d'une année à l'autre."},
    {nom: 'Marahoué', cadre: [[6.90, -6.25], [7.30, -5.80]],
      aide: "Le parc national de la Marahoué, à l'ouest de Bouaflé : cherche où la forêt a reculé."},
    {nom: 'San-Pédro', cadre: [[4.70, -6.72], [4.80, -6.57]],
      aide: "Regarde le port et les quartiers autour : ce qui a été construit ou agrandi."},
    {nom: 'Lac de Kossou', cadre: [[6.99, -5.80], [7.76, -5.35]],
      aide: "Le lac du barrage change de taille selon les pluies et le niveau de l'eau retenue."}
  ];
  const coucheEox = a => a === 2016 ? 's2cloudless_3857' : 's2cloudless-' + a + '_3857';
  const urlDe = a => 'https://tiles.maps.eox.at/wmts/1.0.0/' + coucheEox(a) + '/default/g/{z}/{y}/{x}.jpg';
  const attributionDe = a => '<a href="https://cloudless.eox.at" target="_blank" rel="noopener">EOxCloudless</a> ' + a +
    ' par EOX IT Services GmbH (données Copernicus Sentinel modifiées), via <a href="https://maps.eox.at" target="_blank" rel="noopener">EOX::Maps</a>';
  const archive = an => ARCHIVES.find(x => x.an === an) || ARCHIVES[ARCHIVES.length - 1];
  const urlEsri = an => 'https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/' +
    archive(an).num + '/{z}/{y}/{x}';
  const ATTRIBUTION_ESRI = POWERED_BY_ESRI + ' | <a href="https://livingatlas.arcgis.com/wayback/" target="_blank" rel="noopener">World Imagery Wayback</a>' +
    ' | Source: Esri, Maxar, Vantor, Earthstar Geographics, and the GIS User Community';

  // La date d'une photo d'Esri à un endroit : le service de métadonnées de la version a une couche par niveau de zoom
  // (couche 0 pour le zoom 23… couche 13 pour le zoom 10 et moins), comme dans l'application Wayback d'Esri.
  function urlPhoto(an, ll, zoom) {
    const p = new URLSearchParams({f: 'json', where: '1=1', outFields: 'SRC_DATE2,NICE_DESC,SAMP_RES',
      geometry: JSON.stringify({spatialReference: {wkid: 4326}, x: Number(ll.lng.toFixed(5)), y: Number(ll.lat.toFixed(5))}),
      geometryType: 'esriGeometryPoint', spatialRel: 'esriSpatialRelIntersects', returnGeometry: 'false'});
    return 'https://metadata.maptiles.arcgis.com/arcgis/rest/services/World_Imagery_Metadata_' + archive(an).meta +
      '/MapServer/' + Math.min(23 - zoom, 13) + '/query?' + p;
  }
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const texteDate = ms => { const d = new Date(ms); return d.getUTCDate() + (d.getUTCDate() === 1 ? 'er' : '') + ' ' + MOIS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };

  // Les deux images, au-dessus des couches (pluie, géologie…) mais sous les points collectés
  map.createPane('compA').style.zIndex = 450;
  map.createPane('compB').style.zIndex = 451;

  // La source choisie la dernière fois est gardée (sur cet appareil seulement)
  let source = 'esri';
  try { if (localStorage.getItem('comparaison-source') === 'eox') source = 'eox'; } catch (e) {}
  const choix = {eox: {a: 2016, b: 2025}, esri: {a: 2014, b: 2026}};
  let actif = false, mode = 'rideau', position = 0.5, vueB = false, erreurs = 0;
  let a = choix[source].a, b = choix[source].b, coucheA = null, coucheB = null;
  let photos = {a: null, b: null}, minuteriePhotos = null, demandePhotos = null;

  // Le rideau : une ligne blanche et une poignée ronde, avec la date de chaque côté
  const rideau = L.DomUtil.create('div', '', map.getContainer());
  rideau.id = 'cmp-rideau';
  rideau.innerHTML = '<span class="cmp-etiquette" id="cmp-etiquette-a"></span><div id="cmp-poignee" tabindex="0" role="slider" aria-label="Rideau de comparaison" aria-valuemin="0" aria-valuemax="100">↔</div><span class="cmp-etiquette" id="cmp-etiquette-b"></span>';
  const vue = L.DomUtil.create('div', 'cmp-etiquette', map.getContainer());
  vue.id = 'cmp-annee-vue';
  [rideau, vue].forEach(el => { L.DomEvent.disableClickPropagation(el); L.DomEvent.disableScrollPropagation(el); });

  function nouvelleCouche(annee, pane) {
    const c = source === 'esri'
      ? L.tileLayer(urlEsri(annee), {pane, maxNativeZoom: 18, maxZoom: 19, attribution: ATTRIBUTION_ESRI})
      : L.tileLayer(urlDe(annee), {pane, maxNativeZoom: 15, maxZoom: 19, attribution: attributionDe(annee)});
    c.on('tileerror', () => { if (++erreurs === 4) message("Certaines images ne se chargent pas : vérifie ta connexion internet."); });
    c.on('load', () => { erreurs = 0; if (navigator.onLine !== false) message(''); });
    return c.addTo(map);
  }
  function message(t) { $('cmp-etat').textContent = t; $('cmp-etat').hidden = !t; }

  // Le rideau coupe les deux images à la position de la barre (en coordonnées de la carte, pour suivre les déplacements)
  function majRideau() {
    if (!actif) return;
    const t = map.getSize(), nw = map.containerPointToLayerPoint([0, 0]), se = map.containerPointToLayerPoint([t.x, t.y]);
    const ca = coucheA.getContainer(), cb = coucheB.getContainer();
    if (!ca || !cb) return;
    if (mode === 'rideau') {
      const x = nw.x + position * t.x;
      ca.style.clip = 'rect(' + nw.y + 'px, ' + x + 'px, ' + se.y + 'px, ' + nw.x + 'px)';
      cb.style.clip = 'rect(' + nw.y + 'px, ' + se.x + 'px, ' + se.y + 'px, ' + x + 'px)';
      ca.style.visibility = cb.style.visibility = '';
      rideau.style.left = (position * 100) + '%';
    } else {
      ca.style.clip = cb.style.clip = '';
      ca.style.visibility = vueB ? 'hidden' : '';
      cb.style.visibility = vueB ? '' : 'hidden';
    }
  }

  // Sur la carte : l'année (Sentinel-2) ou l'année de la photo au centre (Esri), sinon celle de la version
  function etiquette(cote) {
    const an = cote === 'a' ? a : b, p = photos[cote];
    if (source === 'eox') return String(an);
    return p && p.date ? 'Photo ' + new Date(p.date).getUTCFullYear() : 'Version ' + an;
  }
  function textePhoto(p) {
    if (p === null) return 'Date de la photo : recherche…';
    if (p === 'loin') return 'Rapproche-toi pour voir la date de la photo.';
    if (p === 'inconnue') return 'Date de la photo inconnue ici.';
    if (p === 'erreur') return 'Date de la photo : pas de réponse.';
    const res = Number(p.resolution) > 0 ? String(Math.round(p.resolution * 100) / 100).replace('.', ',') + ' m' : '';
    const details = [p.fournisseur, res].filter(Boolean).join(', ');
    return 'Photo du ' + texteDate(p.date) + (details ? ' (' + details + ')' : '');
  }

  function majTextes() {
    $('cmp-etiquette-a').textContent = etiquette('a');
    $('cmp-etiquette-b').textContent = etiquette('b');
    $('cmp-poignee').setAttribute('aria-valuenow', Math.round(position * 100));
    vue.textContent = etiquette(vueB ? 'b' : 'a');
    $('cmp-basculer').textContent = 'Voir ' + (vueB ? a : b);
    $('cmp-titre-a').textContent = mode === 'rideau' ? 'À gauche' : 'Année 1';
    $('cmp-titre-b').textContent = mode === 'rideau' ? 'À droite' : 'Année 2';
    $('cmp-aide').textContent = mode === 'rideau' ? 'Fais glisser la barre blanche pour comparer les deux années.'
      : 'Touche le bouton pour passer d\'une année à l\'autre, au même endroit.';
    $('cmp-mode-rideau').classList.toggle('actif', mode === 'rideau');
    $('cmp-mode-bascule').classList.toggle('actif', mode === 'bascule');
    $('cmp-src-esri').classList.toggle('actif', source === 'esri');
    $('cmp-src-eox').classList.toggle('actif', source === 'eox');
    $('cmp-src-aide').textContent = source === 'esri'
      ? 'Photos très nettes (moins de 1 m), une version par année depuis 2014 : zoome sur un quartier pour les voir (de loin, les images sont moins nettes). Sous chaque année : la vraie date de la photo, au centre de la carte.'
      : 'Une image par année (2016 à 2025), 10 m par pixel : pour les grands changements (forêts, lacs, villes).';
    $('cmp-source-esri').hidden = source !== 'esri';
    $('cmp-source-eox').hidden = source !== 'eox';
    $('panneau-comparaison').dataset.mode = mode;
    $('panneau-comparaison').dataset.source = source;
    $('cmp-photo-a').textContent = source === 'esri' ? textePhoto(photos.a) : '';
    $('cmp-photo-b').textContent = source === 'esri' ? textePhoto(photos.b) : '';
    // La même photo des deux côtés : rien ne peut changer, on le dit
    const pa = photos.a, pb = photos.b;
    const meme = source === 'esri' && a !== b && pa && pb && pa.date && pa.date === pb.date && pa.fournisseur === pb.fournisseur;
    $('cmp-meme-photo').textContent = meme ? 'Ici, les deux dates montrent la même photo (du ' + texteDate(pa.date) +
      ') : choisis deux années plus éloignées, ou déplace la carte.' : '';
    $('cmp-meme-photo').hidden = !meme;
  }

  // Le centre de la partie de la carte qu'on voit (le panneau cache le bas sur téléphone, la droite sur ordinateur)
  function pointVisible() {
    const c = map.getContainer().getBoundingClientRect(), r = $('panneau-comparaison').getBoundingClientRect();
    let x = c.width / 2, y = c.height / 2;
    if (r.width && r.width > c.width * 0.6 && r.top > c.top + c.height * 0.3) y = (r.top - c.top) / 2;
    else if (r.width && r.left > c.left + c.width * 0.3) x = (r.left - c.left) / 2;
    return map.containerPointToLatLng([x, y]);
  }

  // Les dates des deux photos d'Esri, un peu après chaque déplacement de la carte
  function chercherPhotos() {
    clearTimeout(minuteriePhotos);
    if (demandePhotos) { demandePhotos.abort(); demandePhotos = null; }
    photos = {a: null, b: null};
    if (!actif || source !== 'esri') { majTextes(); return; }
    const zoom = Math.round(map.getZoom());
    if (zoom < 10) { photos = {a: 'loin', b: 'loin'}; majTextes(); return; }
    majTextes();
    minuteriePhotos = setTimeout(() => {
      const ctrl = demandePhotos = new AbortController(), ll = pointVisible();
      ['a', 'b'].forEach(cote => {
        fetch(urlPhoto(cote === 'a' ? a : b, ll, zoom), {signal: ctrl.signal})
          .then(r => r.json())
          .then(j => {
            if (ctrl.signal.aborted) return;
            const f = j && j.features && j.features[0], at = f && f.attributes;
            photos[cote] = at && at.SRC_DATE2 ? {date: at.SRC_DATE2, fournisseur: at.NICE_DESC || '', resolution: at.SAMP_RES} : (j && j.error ? 'erreur' : 'inconnue');
            majTextes();
          })
          .catch(() => { if (!ctrl.signal.aborted) { photos[cote] = 'erreur'; majTextes(); } });
      });
    }, 400);
  }

  // Les mentions des sources (en bas à droite de la carte) ne doivent pas être cachées par le panneau :
  // sur téléphone, elles passent au-dessus du panneau ; sur ordinateur, à sa gauche.
  function placerMentions() {
    const coin = map.getContainer().querySelector('.leaflet-bottom.leaflet-right');
    if (!coin) return;
    coin.style.bottom = coin.style.right = '';
    if (!actif) return;
    const c = map.getContainer().getBoundingClientRect(), r = $('panneau-comparaison').getBoundingClientRect();
    if (!r.width) return;
    if (r.width > c.width * 0.6) coin.style.bottom = Math.max(0, Math.round(c.bottom - r.top + 4)) + 'px';
    else coin.style.right = Math.max(0, Math.round(c.right - r.left + 4)) + 'px';
  }

  function remplirAnnees() {
    const liste = source === 'esri' ? ARCHIVES.map(x => x.an) : ANNEES;
    ['a', 'b'].forEach(cote => {
      const s = $('cmp-annee-' + cote);
      s.innerHTML = liste.map(x => '<option value="' + x + '">' + x + '</option>').join('');
      s.value = cote === 'a' ? a : b;
    });
  }

  function changerAnnee(cote, annee) {
    annee = Number(annee);
    if (cote === 'a') { a = annee; if (actif) { coucheA.remove(); coucheA = nouvelleCouche(a, 'compA'); } }
    else { b = annee; if (actif) { coucheB.remove(); coucheB = nouvelleCouche(b, 'compB'); } }
    choix[source] = {a, b};
    majTextes();
    // les nouvelles couches n'ont leur conteneur qu'une fois ajoutées : on recoupe tout de suite
    majRideau();
    chercherPhotos();
  }

  function changerSource(s) {
    if ((s !== 'esri' && s !== 'eox') || s === source) return;
    choix[source] = {a, b};
    source = s;
    a = choix[s].a;
    b = choix[s].b;
    try { localStorage.setItem('comparaison-source', s); } catch (e) {}
    remplirAnnees();
    if (actif) {
      erreurs = 0;
      coucheA.remove();
      coucheB.remove();
      coucheA = nouvelleCouche(a, 'compA');
      coucheB = nouvelleCouche(b, 'compB');
    }
    majTextes();
    majRideau();
    placerMentions();
    chercherPhotos();
  }

  function choisirMode(m) {
    mode = m;
    vueB = false;
    document.body.classList.toggle('cmp-bascule', m === 'bascule');
    majTextes();
    majRideau();
    placerMentions();
  }

  function ouvrir() {
    if (actif || document.body.classList.contains('revision')) return;
    actif = true;
    erreurs = 0;
    coucheA = nouvelleCouche(a, 'compA');
    coucheB = nouvelleCouche(b, 'compB');
    document.body.classList.add('comparaison');
    document.body.classList.toggle('cmp-bascule', mode === 'bascule');
    message(navigator.onLine === false ? "Pas de connexion : les images satellite ont besoin d'internet." : '');
    majTextes();
    // de loin, les changements ne se voient pas : on commence par Abidjan
    if (map.getZoom() < 9) allerA(LIEUX[0]);
    majRideau();
    placerMentions();
    chercherPhotos();
  }

  function fermer() {
    if (!actif) return;
    actif = false;
    coucheA.remove();
    coucheB.remove();
    coucheA = coucheB = null;
    document.body.classList.remove('comparaison', 'cmp-bascule');
    $('cmp-conseil').hidden = true;
    chercherPhotos();
    placerMentions();
  }

  function allerA(lieu) {
    map.fitBounds(lieu.cadre, {animate: false, paddingBottomRight: [0, window.innerWidth < 700 ? Math.round(window.innerHeight * 0.4) : 0]});
    $('cmp-conseil').textContent = lieu.nom + ' : ' + lieu.aide;
    $('cmp-conseil').hidden = false;
    majRideau();
  }

  // Le glisser de la poignée (souris, doigt ou flèches du clavier), sans déplacer la carte
  const poignee = $('cmp-poignee');
  function placer(clientX) {
    const r = map.getContainer().getBoundingClientRect();
    position = Math.min(0.98, Math.max(0.02, (clientX - r.left) / r.width));
    majTextes();
    majRideau();
  }
  poignee.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    poignee.setPointerCapture(e.pointerId);
    map.dragging.disable();
  });
  poignee.addEventListener('pointermove', e => { if (poignee.hasPointerCapture(e.pointerId)) placer(e.clientX); });
  const lacher = e => { if (poignee.hasPointerCapture(e.pointerId)) poignee.releasePointerCapture(e.pointerId); map.dragging.enable(); };
  poignee.addEventListener('pointerup', lacher);
  poignee.addEventListener('pointercancel', lacher);
  poignee.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    position = Math.min(0.98, Math.max(0.02, position + (e.key === 'ArrowLeft' ? -0.05 : 0.05)));
    majTextes();
    majRideau();
  });
  map.on('move zoom viewreset resize zoomend moveend', majRideau);
  map.on('moveend', () => { if (actif && source === 'esri') chercherPhotos(); });
  window.addEventListener('resize', placerMentions);
  // le panneau grandit quand son texte change (conseil, même photo…) : les mentions suivent
  if (window.ResizeObserver) new ResizeObserver(() => placerMentions()).observe($('panneau-comparaison'));

  // Le panneau
  remplirAnnees();
  ['a', 'b'].forEach(cote => { const s = $('cmp-annee-' + cote); s.addEventListener('change', () => changerAnnee(cote, s.value)); });
  $('cmp-lieux').innerHTML = LIEUX.map((l, i) => '<button type="button" data-i="' + i + '">' + esc(l.nom) + '</button>').join('');
  $('cmp-lieux').addEventListener('click', e => { const bt = e.target.closest('button'); if (bt) allerA(LIEUX[Number(bt.dataset.i)]); });
  $('cmp-src-esri').onclick = () => changerSource('esri');
  $('cmp-src-eox').onclick = () => changerSource('eox');
  $('cmp-mode-rideau').onclick = () => choisirMode('rideau');
  $('cmp-mode-bascule').onclick = () => choisirMode('bascule');
  $('cmp-basculer').onclick = () => { vueB = !vueB; majTextes(); majRideau(); };
  $('cmp-fermer').onclick = fermer;
  window.addEventListener('offline', () => { if (actif) message("Pas de connexion : les images satellite ont besoin d'internet."); });
  window.addEventListener('online', () => { if (actif) { message(''); chercherPhotos(); } });
  majTextes();

  const ControleComparaison = L.Control.extend({
    options: {position: 'topright'},
    onAdd() {
      const div = L.DomUtil.create('div', 'leaflet-bar controle-import');
      div.innerHTML = '<a href="#" id="btn-comparaison" title="Comparer deux dates : images satellite (croissance des villes, déforestation)" role="button">🛰</a>';
      L.DomEvent.disableClickPropagation(div);
      return div;
    }
  });
  new ControleComparaison().addTo(map);
  $('btn-comparaison').onclick = e => { e.preventDefault(); actif ? fermer() : ouvrir(); };
  // Le mode révision prend toute la carte : on ferme la comparaison avant
  if ($('btn-revision')) $('btn-revision').addEventListener('click', fermer, true);

  return {ouvrir, fermer, changerSource, ANNEES, ARCHIVES, LIEUX, urlDe, urlEsri, urlPhoto,
    etat: () => ({actif, source, mode, a, b, position, vueB, photos: JSON.parse(JSON.stringify(photos)),
      urlA: coucheA && coucheA._url, urlB: coucheB && coucheB._url})};
})();
