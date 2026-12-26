// IGTMAPSIG : « 🧭 Me guider ici » (version 3.33). Une flèche, la distance et la direction emmènent jusqu'à un point, une ligne,
// une zone, un lieu de la recherche, des coordonnées ou un endroit touché en mode Info. Tout se calcule sur l'appareil, même sans connexion.
// La flèche va tout droit : elle suit la marche (le GPS) dès qu'on avance, et la boussole du téléphone à l'arrêt.
// A besoin de carte.js, mesures.js, app.js, regions.js, dessin.js et parcours.js, chargés avant lui.

const Guide = (() => {
  const PAS = 4000 / 60;             // une marche sur le terrain : 4 km/h, en mètres par minute
  const PERDU = 20000;               // en ms : sans nouvelle position depuis ce temps, le GPS est dit perdu
  const LOIN = 1500;                 // en m : au-delà, on propose aussi la route (Google Maps)
  const OPTIONS = {enableHighAccuracy: true, maximumAge: 1000, timeout: 30000};
  const couche = L.layerGroup().addTo(map);

  // cible : {nom, id et type (un élément), coords (une ligne ou une zone), lat, lng, photo, marge (une position approchée, en m)}
  let cible = null, but = null;      // but : l'endroit visé ; pour une ligne ou une zone, le plus proche de nous
  let ici = null, depart = null;     // {lat, lng, acc, t} : la dernière position, et la première (pour le retour)
  let boussole = null, marche = null, ancre = null; // {cap, t} : où regarde le téléphone, où l'on va ; ancre : la position d'avant
  let suivi = null, relance = null, minuterie = null, image = null, verrou = null;
  let suivre = true, nous = false;   // la carte nous garde en vue tous les deux ; nous : c'est l'application qui la bouge
  let arrive = false, erreur = '', traits = null;
  const angles = {fleche: 0, rose: 0, cone: 0};
  const vus = new Set();             // les éléments déjà atteints, pour proposer le suivant

  // ---------- Les calculs ----------
  const entre = (x, a, b) => Math.max(a, Math.min(b, x));
  const tour = a => ((a % 360) + 360) % 360;           // de 0 à 360
  const ecart = a => tour(a + 180) - 180;              // de -180 à 180 : à gauche ou à droite
  // L'azimut d'un lieu à l'autre : l'angle avec le nord, dans le sens des aiguilles d'une montre
  function azimut(a, b) {
    const la = a.lat * RAD, lb = b.lat * RAD, dl = (b.lng - a.lng) * RAD;
    return tour(Math.atan2(Math.sin(dl) * Math.cos(lb), Math.cos(la) * Math.sin(lb) - Math.sin(la) * Math.cos(lb) * Math.cos(dl)) / RAD);
  }
  const distance = (a, b) => distanceM([a.lat, a.lng], [b.lat, b.lng]);
  // L'endroit d'une ligne, ou du bord d'une zone, le plus proche d'une position
  function plusProche(p, coords, ferme) {
    const k = Math.cos(p.lat * RAD) * (1 - WGS84_E2 * Math.sin(p.lat * RAD) ** 2) / (1 - WGS84_E2), xy = c => [(c[1] - p.lng) * k, c[0] - p.lat], n = coords.length;
    let mieux = null;
    for (let i = 0; i < Math.max(1, ferme ? n : n - 1); i++) {
      const a = xy(coords[i]), b = xy(coords[(i + 1) % n]), dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
      const t = l2 ? entre(-(a[0] * dx + a[1] * dy) / l2, 0, 1) : 0, x = a[0] + t * dx, y = a[1] + t * dy, d = x * x + y * y;
      if (!mieux || d < mieux.d) mieux = {d, lat: p.lat + y, lng: p.lng + x / k};
    }
    return {lat: mieux.lat, lng: mieux.lng};
  }
  const dansZone = (p, coords) => dansAnneau(p.lng, p.lat, coords.map(c => [c[1], c[0]])); // dans regions.js
  // Où regarde le téléphone (angles de l'événement deviceorientationabsolute). À plat ou penché, c'est son haut qui montre
  // la direction ; debout (au-delà de 75°), c'est son dos, comme pour une photo ; entre les deux, on passe de l'un à l'autre.
  function capDuTelephone(alpha, beta, gamma) {
    const a = alpha * RAD, b = (beta || 0) * RAD, g = (gamma || 0) * RAD, sa = Math.sin(a), ca = Math.cos(a);
    const debout = entre((Math.abs(beta || 0) - 50) / 25, 0, 1);
    const x = -(ca * Math.sin(g) + sa * Math.sin(b) * Math.cos(g)), y = -(sa * Math.sin(g) - ca * Math.sin(b) * Math.cos(g)), n = Math.hypot(x, y) || 1;
    return tour(Math.atan2(-sa * (1 - debout) + x / n * debout, ca * (1 - debout) + y / n * debout) / RAD);
  }
  // Un angle qui tremble moins : on avance d'une part de l'écart, par le plus court chemin
  const lisser = (avant, cap, part) => avant === null ? cap : tour(avant + ecart(cap - avant) * part);

  // ---------- Où l'on regarde : la marche d'abord (une boussole peut être faussée par un étui aimanté), la boussole à l'arrêt ----------
  function orientation() {
    const t = Date.now();
    if (marche && t - marche.t < 4000) return {cap: marche.cap, par: 'marche'};
    if (boussole && t - boussole.t < 3000) return {cap: boussole.cap, par: 'boussole'};
    if (marche && t - marche.t < 30000) return {cap: marche.cap, par: 'marche'}; // sans boussole : la dernière marche, un moment
    return null;
  }
  function recevoirBoussole(e) {
    let cap = null;
    if (typeof e.webkitCompassHeading === 'number' && e.webkitCompassHeading >= 0) cap = e.webkitCompassHeading; // iPhone
    else if (e.absolute === true && typeof e.alpha === 'number') cap = capDuTelephone(e.alpha, e.beta, e.gamma);
    if (cap === null) return;
    const ecran = screen.orientation && typeof screen.orientation.angle === 'number' ? screen.orientation.angle : Number(window.orientation) || 0;
    const t = Date.now(), vieux = !boussole || t - boussole.t > 1000;
    boussole = {cap: lisser(vieux ? null : boussole.cap, tour(cap + ecran), 0.2), t}; // ecran : le téléphone tenu couché
    if (vieux) maj(); // la boussole vient de répondre : le conseil change
    if (!image) image = requestAnimationFrame(() => { image = null; tourner(); });
  }
  function recevoirPosition(p) {
    if (!cible) return;
    const c = p.coords, t = Date.now(), neuve = {lat: c.latitude, lng: c.longitude, acc: c.accuracy, t};
    clearTimeout(relance);
    erreur = '';
    if (c.speed >= 1 && typeof c.heading === 'number' && isFinite(c.heading)) {
      marche = {cap: lisser(marche && t - marche.t < 5000 ? marche.cap : null, c.heading, 0.6), t};
      ancre = neuve;
    } else if (!ancre || t - ancre.t > 45000) ancre = neuve;
    else if (distance(ancre, neuve) > Math.max(12, 1.5 * Math.max(ancre.acc, neuve.acc))) { // le GPS ne dit pas où l'on va : on compare deux positions
      marche = {cap: azimut(ancre, neuve), t};
      ancre = neuve;
    }
    ici = neuve;
    if (!depart && neuve.acc <= 100) depart = neuve;
    maj();
  }
  function recevoirErreur(e) {
    if (!cible) return;
    if (e && e.code === 1) erreur = 'Le téléphone refuse de donner ta position. Autorise la localisation pour ce site dans les réglages du navigateur, puis recommence.';
    else {
      erreur = 'Le GPS ne répond pas. Va à l\'air libre : la flèche revient dès qu\'il répond.';
      clearTimeout(relance); // certains téléphones ne reprennent pas tout seuls après une erreur
      relance = setTimeout(() => { if (cible && suivi !== null) { navigator.geolocation.clearWatch(suivi); suivre1(); } }, 5000);
    }
    maj();
  }
  // La boussole. Certains téléphones (iPhone, et peut-être bientôt Android) demandent d'abord la permission, juste après le toucher.
  const NORD = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
  function ecouterBoussole() {
    const D = window.DeviceOrientationEvent;
    addEventListener(NORD, recevoirBoussole);
    if (D && typeof D.requestPermission === 'function') D.requestPermission(true).then(r => {
      if (r !== 'granted' || !cible) return;
      removeEventListener(NORD, recevoirBoussole);
      addEventListener(NORD, recevoirBoussole);
    }).catch(() => {});
  }
  const suivre1 = () => { suivi = navigator.geolocation.watchPosition(recevoirPosition, recevoirErreur, OPTIONS); };

  // ---------- Commencer et arrêter ----------
  function commencer(c) {
    if (parcours) return alert('Un tracé au GPS est en cours. Termine-le d\'abord, puis recommence.');
    if ($('form').style.display === 'block') return alert('Termine d\'abord le formulaire ouvert.');
    if (enDessin()) return alert('Termine d\'abord ton dessin, ou annule-le.');
    if (!navigator.geolocation) return alert('Cet appareil ne donne pas sa position : impossible de te guider.');
    const deja = Boolean(cible);
    cible = c;
    but = null;
    arrive = false;
    erreur = '';
    suivre = true;
    map.closePopup();
    effacerAnalyse(); // dans analyses.js
    if (!deja) {
      ici = depart = boussole = marche = ancre = null;
      ecouterBoussole();
      suivre1();
      minuterie = setInterval(maj, 1000);
    }
    document.body.classList.add('guide');
    garderEcran();
    dessiner();
    maj();
    cadrer(true);
  }
  function arreter() {
    if (!cible) return;
    cible = but = null;
    if (suivi !== null) navigator.geolocation.clearWatch(suivi);
    suivi = null;
    clearInterval(minuterie);
    clearTimeout(relance);
    removeEventListener(NORD, recevoirBoussole);
    if (verrou) verrou.release().catch(() => {});
    verrou = traits = null;
    couche.clearLayers();
    document.body.classList.remove('guide', 'gu-arrive');
  }
  // L'écran reste allumé pendant qu'on marche
  async function garderEcran() {
    if (verrou || !navigator.wakeLock || document.visibilityState !== 'visible') return;
    try {
      const v = await navigator.wakeLock.request('screen');
      if (!cible || verrou) { v.release().catch(() => {}); return; }
      verrou = v;
      v.addEventListener('release', () => { if (verrou === v) verrou = null; });
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => { if (cible && !document.hidden) { garderEcran(); maj(); } });

  // Vers un élément : {id…} devient la cible. Une ligne ou une zone garde son tracé : on vise l'endroit le plus proche.
  const cibleDe = el => {
    const [lat, lng] = centreDe(el), type = typeDe(el);
    return {id: el.id, type, nom: el.nom || {point: 'ce point', ligne: 'cette ligne', zone: 'cette zone'}[type], lat, lng, coords: type === 'point' ? null : el.coords,
      photo: String(el.photo || '').startsWith('data:image/') ? el.photo : '', marge: type === 'point' && el.precision > 0 ? Math.min(20, el.precision) : 0};
  };
  function versElement(id) {
    const el = tousLesElements.find(x => x.id === id);
    if (el) commencer(cibleDe(el));
  }
  // Vers un lieu : un village de la recherche (sa position est approchée), des coordonnées, un endroit touché
  const versLieu = (lat, lng, nom, approche) => commencer({nom: nom || 'le lieu touché', lat, lng, lieu: true, marge: approche ? 200 : 0});
  // Le bouton des bulles : la recherche, le mode Info, un fichier importé, un cours d'eau
  const bouton = (lat, lng, nom, approche) => '<br><button class="bouton-bulle bulle-guide" data-nom="' + esc(nom) + '" onclick="Guide.versLieu(' + Number(lat) + ', ' + Number(lng) +
    ', this.dataset.nom, ' + Boolean(approche) + ')">🧭 Me guider ici</button>';
  // L'élément visé a bougé, a changé de nom ou a été supprimé (ici, ou par un autre membre de l'équipe)
  map.on('elementschange', () => {
    if (!cible || !cible.id) return;
    const el = tousLesElements.find(x => x.id === cible.id);
    if (!el) { arreter(); annoncer('🧭 L\'élément vers lequel tu allais a été supprimé.'); return; }
    cible = cibleDe(el);
    maj();
  });

  // ---------- Le panneau ----------
  const COTES = [[20, 'tout droit'], [60, 'un peu à '], [135, 'à '], [181, 'derrière toi']];
  function cote(a) {
    const [, mot] = COTES.find(([max]) => Math.abs(a) <= max);
    return mot.endsWith('à ') ? mot + (a > 0 ? 'droite' : 'gauche') : mot;
  }
  // « environ 4 min à pied », « environ 1 h 20 à pied »
  function aPied(d) {
    const m = Math.round(d / PAS);
    if (m < 2 || d > 15000) return '';
    const cinq = m < 60 ? m : Math.round(m / 5) * 5;
    return 'environ ' + (cinq < 60 ? cinq + ' min' : Math.floor(cinq / 60) + ' h' + (cinq % 60 ? ' ' + String(cinq % 60).padStart(2, '0') : '')) + ' à pied';
  }
  const texteDistance = d => d < 10000 ? texteLongueur(d) : nombreFr(d / 1000, 0) + ' km'; // « 240 m », « 2,35 km », « 493 km »
  const texteCible = () => 'Vers ' + (cible.lieu ? cible.nom : '« ' + cible.nom + ' »');
  function maj() {
    if (!cible) return;
    const perdu = Boolean(ici) && Date.now() - ici.t > PERDU, gps = ici && !perdu;
    but = cible.coords && ici ? plusProche(ici, cible.coords, cible.type === 'zone') : {lat: cible.lat, lng: cible.lng};
    const dedans = Boolean(cible.coords && ici && cible.type === 'zone' && dansZone(ici, cible.coords));
    const d = ici ? dedans ? 0 : distance(ici, but) : null;
    // Arrivé : à la précision du GPS près. On ne « repart » que nettement plus loin, sinon le message clignoterait.
    const rayon = ici ? Math.max(cible.marge, entre(ici.acc, 6, 25)) : 0, avant = arrive;
    if (gps && ici.acc <= 60) arrive = d <= (arrive ? rayon * 2 + 5 : rayon);
    if (arrive && !avant) {
      if (cible.id) vus.add(cible.id);
      if (navigator.vibrate) try { navigator.vibrate([200, 100, 200]); } catch (e) {}
    }
    document.body.classList.toggle('gu-arrive', arrive);
    $('gu-titre').textContent = arrive ? '✓ Tu y es !' : texteCible();
    $('gu-distance').textContent = d === null ? '…' : arrive && dedans ? cible.nom : texteDistance(d);
    const az = ici && !dedans ? azimut(ici, but) : null;
    $('gu-azimut').textContent = arrive ? (dedans ? 'Tu es dans la zone.' : cible.nom) : az === null ? '' : 'vers ' + DIRECTIONS[Math.round(az / 45) % 8] + ' · azimut ' + Math.round(az) % 360 + '°';
    $('gu-gps').innerHTML = !ici ? '' : perdu ? '<span class="gps-faible">📡 GPS perdu</span>'
      : '<span class="gps-' + qualiteGPS(ici.acc) + '">📡 GPS ± ' + nombreFr(ici.acc, 0) + ' m</span>' + (!arrive && aPied(d) ? ' · ' + aPied(d) : '');
    const o = orientation();
    $('gu-conseil').textContent = erreur || (!ici ? 'Je cherche ta position. À l\'air libre, c\'est plus rapide.'
      : perdu ? 'Le GPS ne répond plus. Va à l\'air libre : la flèche revient dès qu\'il répond.'
      : arrive ? (cible.lieu && cible.marge ? 'La position des villages est approchée : tu es tout près.' : dedans ? '' : 'C\'est à ' + nombreFr(Math.max(ici.acc, cible.marge), 0) + ' m près : regarde autour de toi' + (cible.photo ? ', et compare avec la photo.' : '.'))
      : ici.acc > 60 && d < 3 * ici.acc ? 'Le GPS n\'est pas encore précis. Attends un peu, à l\'air libre.'
      : (!o ? 'Le haut du cadran est le nord. Marche un peu : la flèche suivra ta marche.'
        : o.par === 'marche' ? 'La flèche suit ta marche.' : 'Tiens ton téléphone à plat. Si la flèche se trompe, marche un peu : elle suivra ta marche.') +
        ' Elle va tout droit : attention aux routes, à l\'eau et aux murs.');
    const photo = arrive && cible.photo ? cible.photo : '';
    if ($('gu-photo').getAttribute('src') !== photo) { if (photo) $('gu-photo').src = photo; else $('gu-photo').removeAttribute('src'); }
    $('gu-photo').hidden = !photo;
    // Arrivé : le point suivant le plus proche, un nouveau point ici (pour un lieu), ou le retour au départ
    const s = arrive && cible.id ? suivant() : null, retour = arrive && depart && distance(ici, depart) > 60 ? distance(ici, depart) : 0;
    $('gu-suivant').hidden = !s;
    if (s) { $('gu-suivant').textContent = '➜ Suivant (' + texteDistance(s.d) + ') : ' + (s.el.nom || 'point sans nom'); $('gu-suivant').dataset.id = s.el.id; }
    $('gu-point').hidden = !(arrive && cible.lieu && !cible.depart);
    $('gu-retour').hidden = !retour;
    if (retour) $('gu-retour').textContent = '↩ Revenir au départ (' + texteDistance(retour) + ')';
    $('gu-route').hidden = !(d > LOIN && navigator.onLine);
    if (d > LOIN) $('gu-route').href = 'https://www.google.com/maps/dir/?api=1&destination=' + but.lat.toFixed(6) + '%2C' + but.lng.toFixed(6);
    $('gu-cadrer').hidden = suivre || !ici;
    $('gu-arreter').textContent = arrive ? '✓ Terminer' : '✕ Arrêter';
    tourner();
    placer();
    cadrer();
  }
  // Le point du projet ouvert le plus proche, parmi ceux qu'on n'a pas encore atteints
  function suivant() {
    let mieux = null;
    elements.forEach(el => {
      if (typeDe(el) !== 'point' || el.id === cible.id || vus.has(el.id)) return;
      const d = distance(ici, el);
      if (!mieux || d < mieux.d) mieux = {el, d};
    });
    return mieux;
  }
  // La flèche, le nord et notre regard sur la carte. Chaque angle tourne par le plus court chemin.
  function poser(quoi, el, angle) {
    angles[quoi] += ecart(angle - angles[quoi]);
    if (el) el.style.transform = 'rotate(' + angles[quoi].toFixed(1) + 'deg)';
  }
  function tourner() {
    if (!cible) return;
    const o = orientation(), cap = o ? o.cap : 0, az = ici && but ? azimut(ici, but) : null, a = az === null ? 0 : ecart(az - cap);
    poser('rose', $('gu-rose'), -cap);
    $('gu-fleche').style.visibility = az === null || arrive ? 'hidden' : '';
    if (az !== null) poser('fleche', $('gu-fleche'), az - cap);
    const mot = !ici || arrive ? '' : o ? cote(a) : '';
    if ($('gu-sens').textContent !== mot) $('gu-sens').textContent = mot;
    $('panneau-guide').classList.toggle('gu-droit', mot === 'tout droit');
    const cone = traits && traits.moi && traits.moi.getElement() && traits.moi.getElement().querySelector('.gu-cone');
    if (cone) { cone.style.visibility = o ? '' : 'hidden'; poser('cone', cone, cap); }
  }

  // ---------- La carte : le trait jusqu'au but, nous, et la vue qui nous garde tous les deux ----------
  const MOI = '<svg viewBox="-30 -30 60 60" width="60" height="60"><path class="gu-cone" d="M0 0 L-14 -27 A30 30 0 0 1 14 -27 Z" fill="#1a73e8" fill-opacity=".35"/><circle r="9" fill="#1a73e8" stroke="#fff" stroke-width="3"/></svg>';
  function dessiner() {
    couche.clearLayers();
    const rien = {interactive: false}, la = [cible.lat, cible.lng];
    traits = {
      fond: L.polyline([], {...rien, color: '#fff', weight: 7, opacity: 0.9}).addTo(couche),
      trait: L.polyline([], {...rien, color: '#0E4D3A', weight: 4, dashArray: '2 9', lineCap: 'round'}).addTo(couche),
      anneau: L.circleMarker(la, {...rien, radius: 15, color: '#d93025', weight: 4, fill: false}).addTo(couche),
      cercle: L.circle(la, {...rien, radius: 0, color: '#1a73e8', weight: 1, opacity: 0, fillOpacity: 0}).addTo(couche),
      moi: null
    };
  }
  function placer() {
    if (!traits || !but) return;
    traits.anneau.setLatLng([but.lat, but.lng]);
    if (!ici) return;
    const p = [ici.lat, ici.lng], ligne = [p, [but.lat, but.lng]];
    traits.fond.setLatLngs(ligne);
    traits.trait.setLatLngs(ligne);
    traits.cercle.setLatLng(p).setRadius(ici.acc).setStyle({opacity: 1, fillOpacity: 0.1});
    if (traits.moi) traits.moi.setLatLng(p);
    else { traits.moi = L.marker(p, {interactive: false, keyboard: false, zIndexOffset: 900, icon: L.divIcon({className: 'gu-moi', html: MOI, iconSize: [60, 60], iconAnchor: [30, 30]})}).addTo(couche); tourner(); }
  }
  // On reste en vue tous les deux, au-dessus du panneau. La carte ne bouge que s'il le faut : l'un des deux sort, ou ils sont devenus tout petits.
  const aire = ([x1, y1, x2, y2]) => Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  function cadrer(force) {
    if (!cible || !suivre || !but) return;
    const t = map.getSize(), c = map.getContainer().getBoundingClientRect(), p = $('panneau-guide').getBoundingClientRect(), droite = t.x - (t.y <= 470 ? 112 : 66);
    // La place libre : au-dessus du panneau, ou à sa droite (un ordinateur, un téléphone couché)
    const place = [[50, 52, droite, p.top - c.top - 34], [p.right - c.left + 24, 30, droite, t.y - 60]].sort((a, b) => aire(b) - aire(a))[0].map(Math.round);
    if (place[3] - place[1] < 70) { place[1] = 20; place[3] = Math.max(place[3], 90); }
    const [x1, y1, x2, y2] = place, ou = (ici ? [ici, but] : [but]).map(q => map.latLngToContainerPoint([q.lat, q.lng]));
    const dehors = ou.some(q => q.x < x1 || q.x > x2 || q.y < y1 || q.y > y2);
    const petit = ou.length > 1 && Math.max(Math.abs(ou[0].x - ou[1].x) / (x2 - x1), Math.abs(ou[0].y - ou[1].y) / (y2 - y1)) < 0.3 && map.getZoom() < 18;
    if (!force && !dehors && !petit) return;
    const marges = {paddingTopLeft: [x1 + 12, y1 + 12], paddingBottomRight: [t.x - x2 + 12, t.y - y2 + 12], maxZoom: 18, animate: false};
    nous = true;
    if (ici) map.fitBounds([[ici.lat, ici.lng], [but.lat, but.lng]], marges);
    else if (dehors) map.panInside([but.lat, but.lng], marges);
    nous = false;
  }
  // La carte bougée à la main ne revient pas toute seule : « 🎯 Recentrer » la ramène
  map.on('dragstart zoomstart', () => { if (cible && suivre && !nous && ici) { suivre = false; $('gu-cadrer').hidden = false; } });

  // ---------- Les boutons ----------
  $('gu-rose').innerHTML = Array.from({length: 24}, (_, i) => '<path d="M0 -51V' + (i % 6 ? -47 : -44) + '" transform="rotate(' + i * 15 + ')"/>').join('') +
    [['N', 0, -31], ['E', 35, 5], ['S', 0, 40], ['O', -35, 5]].map(([l, x, y]) => '<text x="' + x + '" y="' + y + '"' + (l === 'N' ? ' class="gu-nord"' : '') + '>' + l + '</text>').join('');
  $('gu-arreter').onclick = arreter;
  $('gu-cadrer').onclick = () => { suivre = true; cadrer(true); maj(); };
  $('gu-suivant').onclick = () => versElement(Number($('gu-suivant').dataset.id));
  $('gu-retour').onclick = () => { const d = depart; commencer({nom: 'ton point de départ', lat: d.lat, lng: d.lng, lieu: true, depart: true, marge: 0}); };
  $('gu-point').onclick = () => { // un nouveau point à notre position, avec la précision du GPS
    const p = ici;
    arreter();
    ouvrirFormulaire('point', L.latLng(p.lat, p.lng), null, positionGPS({accuracy: p.acc})); // dans app.js
  };

  return {versElement, versLieu, bouton, arreter, etat: () => ({cible, but, ici, depart, arrive, orientation: orientation(), suivre, ecran: Boolean(verrou), vus: [...vus]}), calculs: {azimut, plusProche, capDuTelephone, cote, aPied, ecart}};
})();
