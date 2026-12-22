// IGTMAPSIG : tracer une ligne (un trajet) ou une zone (le tour d'un champ) au GPS, en marchant (phase 8.4).
// Le téléphone suit sa position : un sommet s'ajoute tout seul tous les 5 à 25 m (selon la précision du GPS),
// ou seulement quand on touche « 📍 Sommet ici ». La longueur, la surface et le périmètre se calculent en direct (mesures.js).
// Le tracé en cours est gardé sur le téléphone : si l'application se ferme, on le retrouve en la rouvrant.
// A besoin de carte.js, mesures.js, app.js et dessin.js, chargés avant lui.

const CLE_PARCOURS = 'parcours-gps';               // le tracé en cours, gardé sur le téléphone
const CLE_REGLAGES_PARCOURS = 'parcours-reglages'; // les derniers réglages choisis
const SEUILS_PARCOURS = [10, 20, 50];              // la précision demandée au GPS, en mètres
const PAS_MIN = 5, PAS_MAX = 25;                   // en marchant : un sommet tous les 5 à 25 m (au moins la précision du GPS)
const VITESSE_MAX = 60;                            // en m/s (216 km/h) : un saut plus rapide est une erreur du GPS
const POSITION_PERIMEE = 15000;                    // en ms : une position plus ancienne ne sert plus pour « 📍 Sommet ici »

// parcours : {type: 'ligne' ou 'zone', auto (les sommets s'ajoutent tout seuls), seuil (la précision demandée, en m),
//   sommets [[lat, lng]…], precisions (la précision du GPS à chaque sommet, en m), duree (ms enregistrées avant la dernière reprise),
//   pause, reprise (le moment de la dernière reprise), tDernier (l'heure du GPS au dernier sommet)}
let parcours = null;
let gpsParcours = null;       // la dernière position du GPS : {lat, lng, acc, alt, altAcc, t (heure du GPS), recu (heure de réception)}
let suiviParcours = null;     // le numéro du suivi de position (watchPosition)
let erreurParcours = '';      // ce que dit le GPS quand il ne répond pas
let verrouEcran = null, demandeEcran = false; // l'écran gardé allumé pendant l'enregistrement (Wake Lock)
let suivreParcours = true;    // la carte suit la position, jusqu'à ce qu'on la déplace à la main
let minuterieParcours = null, ticsParcours = 0, relanceParcours = null;
const OPTIONS_SUIVI = {enableHighAccuracy: true, maximumAge: 0, timeout: 30000};
const traceParcours = L.layerGroup().addTo(map);    // le tracé et ses sommets
const positionParcours = L.layerGroup().addTo(map); // la position du téléphone : le point bleu et son cercle
const dureeParcours = () => parcours.duree + (parcours.pause ? 0 : Date.now() - parcours.reprise); // en ms
const messageParcours = t => { $('pa-message').textContent = t; };
// « 340 m » pour une ligne, « 1,2 ha » pour une zone
const mesureCourteParcours = () => parcours.type === 'zone' && parcours.sommets.length > 2
  ? texteSurface(surfaceM2(parcours.sommets)) : texteLongueur(longueurM(parcours.sommets));

// ---------- 1. Les réglages, avant de commencer (bouton « 🚶 Ou tracer au GPS » du dessin d'une ligne ou d'une zone) ----------
function ouvrirReglagesParcours(type) {
  choisirMode('point'); // le dessin à la main s'arrête (dessin.js)
  let r = {};
  try { r = JSON.parse(localStorage.getItem(CLE_REGLAGES_PARCOURS) || '{}') || {}; } catch (e) {}
  $('pa-mode').value = r.auto === false ? 'coins' : 'auto';
  $('pa-seuil').value = String(SEUILS_PARCOURS.includes(r.seuil) ? r.seuil : 20);
  $('panneau-parcours').dataset.type = type;
  $('pa-titre').textContent = type === 'zone' ? 'Zone au GPS' : 'Ligne au GPS';
  $('pa-explication').textContent = type === 'zone'
    ? 'Fais le tour du champ à pied, bien sur sa limite : la zone se dessine pendant que tu marches, avec sa surface et son périmètre, et se referme à la fin.'
    : 'Marche (ou roule) le long du trajet : la ligne se dessine pendant que tu avances, avec sa longueur.';
  document.body.classList.add('parcours', 'pa-reglages');
}
function fermerReglagesParcours() {
  document.body.classList.remove('parcours', 'pa-reglages');
  choisirMode($('panneau-parcours').dataset.type === 'zone' ? 'zone' : 'ligne'); // retour au dessin à la main
}
function commencerParcours() {
  const type = $('panneau-parcours').dataset.type === 'zone' ? 'zone' : 'ligne';
  const auto = $('pa-mode').value !== 'coins', seuil = SEUILS_PARCOURS.includes(Number($('pa-seuil').value)) ? Number($('pa-seuil').value) : 20;
  try { localStorage.setItem(CLE_REGLAGES_PARCOURS, JSON.stringify({auto, seuil})); } catch (e) {}
  parcours = {type, auto, seuil, sommets: [], precisions: [], duree: 0, pause: true, reprise: 0, tDernier: 0};
  document.body.classList.remove('pa-reglages');
  suivreParcours = true;
  dessinerTraceParcours();
  reprendreParcours();
}

// ---------- 2. L'enregistrement : le GPS suit la position ----------
function reprendreParcours() {
  if (!parcours || !parcours.pause) return;
  if (!navigator.geolocation) { messageParcours('Ce téléphone ne donne pas sa position : impossible d\'enregistrer au GPS.'); majPanneauParcours(); return; }
  messageParcours('');
  parcours.pause = false;
  parcours.reprise = Date.now();
  parcours.cadre = false; // à la première position, la carte s'approche
  gpsParcours = null;
  erreurParcours = '';
  suiviParcours = navigator.geolocation.watchPosition(recevoirPositionParcours, erreurPositionParcours, OPTIONS_SUIVI);
  clearInterval(minuterieParcours);
  minuterieParcours = setInterval(ticParcours, 1000);
  garderEcranAllume();
  garderParcours();
  majPanneauParcours();
}
function pauseParcours() {
  if (!parcours || parcours.pause) return;
  parcours.duree = dureeParcours();
  parcours.pause = true;
  arreterSuiviParcours();
  garderParcours();
  majPanneauParcours();
}
function arreterSuiviParcours() {
  if (suiviParcours !== null && navigator.geolocation) navigator.geolocation.clearWatch(suiviParcours);
  suiviParcours = null;
  clearInterval(minuterieParcours);
  clearTimeout(relanceParcours);
  minuterieParcours = null;
  libererEcran();
  gpsParcours = null;
  positionParcours.clearLayers();
}
// Chaque seconde : la durée avance ; elle est gardée sur le téléphone toutes les 10 secondes.
function ticParcours() {
  if (!parcours || parcours.pause) return;
  majMesureParcours();
  if (++ticsParcours % 10 === 0) garderParcours();
}

// Une nouvelle position du GPS. Elle devient un sommet si elle est assez précise et assez loin du dernier sommet
// (au moins la précision du GPS, entre 5 et 25 m : à l'arrêt, le GPS bouge un peu, et ces petits mouvements ne comptent pas).
function recevoirPositionParcours(p) {
  if (!parcours || parcours.pause) return;
  const c = p.coords;
  gpsParcours = {lat: c.latitude, lng: c.longitude, acc: c.accuracy, alt: c.altitude, altAcc: c.altitudeAccuracy,
    t: p.timestamp || Date.now(), recu: Date.now()};
  erreurParcours = '';
  clearTimeout(relanceParcours);
  if (parcours.auto && gpsParcours.acc <= parcours.seuil) {
    const s = parcours.sommets, dernier = s[s.length - 1];
    if (!dernier) ajouterSommetGPS();
    else {
      const d = distanceM(dernier, [gpsParcours.lat, gpsParcours.lng]);
      const dt = (gpsParcours.t - parcours.tDernier) / 1000; // en secondes, depuis le dernier sommet
      const saut = parcours.tDernier > 0 && dt > 0 && d / dt > VITESSE_MAX; // trop rapide pour être vrai : on l'ignore
      if (d >= Math.min(PAS_MAX, Math.max(PAS_MIN, gpsParcours.acc)) && !saut) ajouterSommetGPS();
    }
  }
  suivrePositionParcours();
  dessinerPositionParcours();
  majPanneauParcours();
}
function erreurPositionParcours(err) {
  if (!parcours || parcours.pause) return;
  if (err && err.code === 1) { // le téléphone refuse de donner sa position
    pauseParcours();
    messageParcours('Le téléphone refuse de donner ta position à l\'application. Autorise la localisation pour ce site dans les réglages du navigateur, puis touche « ▶ Reprendre ».');
    return;
  }
  erreurParcours = 'Le GPS ne répond pas' + (err && err.message ? ' (' + err.message + ')' : '') + '. Va à l\'air libre : l\'enregistrement continue dès qu\'il répond.';
  // Le suivi est relancé 5 secondes plus tard : certains téléphones ne reprennent pas tout seuls après une erreur.
  clearTimeout(relanceParcours);
  relanceParcours = setTimeout(() => {
    if (!parcours || parcours.pause || suiviParcours === null) return;
    navigator.geolocation.clearWatch(suiviParcours);
    suiviParcours = navigator.geolocation.watchPosition(recevoirPositionParcours, erreurPositionParcours, OPTIONS_SUIVI);
  }, 5000);
  majPanneauParcours();
}
function ajouterSommetGPS() {
  parcours.sommets.push([gpsParcours.lat, gpsParcours.lng]);
  parcours.precisions.push(arrondi1(gpsParcours.acc));
  parcours.tDernier = gpsParcours.t;
  garderParcours();
  dessinerTraceParcours();
}

// « 📍 Sommet ici » : un sommet à la position du moment (aux coins d'un champ, aux virages d'un trajet), si le GPS est assez précis.
function sommetIci() {
  if (!parcours || parcours.pause) return;
  const g = gpsParcours, s = parcours.sommets;
  if (!g || Date.now() - g.recu > POSITION_PERIMEE) { messageParcours('Pas de sommet : le GPS n\'a pas encore donné ta position. Attends quelques secondes.'); return; }
  if (g.acc > parcours.seuil) {
    messageParcours('Pas de sommet : le GPS est à ± ' + nombreFr(g.acc, 0) + ' m, moins précis que les ± ' + parcours.seuil + ' m demandés. Attends un peu, à l\'air libre.');
    return;
  }
  if (s.length && distanceM(s[s.length - 1], [g.lat, g.lng]) < 1) { messageParcours('Tu es encore sur le dernier sommet : avance un peu.'); return; }
  ajouterSommetGPS();
  messageParcours('Sommet ' + s.length + ' ajouté (± ' + nombreFr(g.acc, 0) + ' m).');
  dessinerPositionParcours();
  majPanneauParcours();
}
// Toucher le point bleu : un nouveau point (puits, école…) là où est le téléphone, avec la précision du GPS. Le tracé continue.
function pointIci() {
  const g = gpsParcours;
  if (!g || $('form').style.display === 'block') return;
  ouvrirFormulaire('point', L.latLng(g.lat, g.lng), null, positionGPS({accuracy: g.acc, altitude: g.alt, altitudeAccuracy: g.altAcc})); // dans app.js
}
function retirerSommetParcours() {
  if (!parcours || !parcours.sommets.length) return;
  parcours.sommets.pop();
  parcours.precisions.pop();
  parcours.tDernier = 0;
  garderParcours();
  dessinerTraceParcours();
  dessinerPositionParcours();
  messageParcours('Dernier sommet retiré.');
  majPanneauParcours();
}

// ---------- 3. La fin : le formulaire de la ligne ou de la zone, ou tout effacer ----------
// La ligne ou la zone garde comment elle a été tracée : au GPS, avec la précision moyenne de ses sommets et la durée.
function terminerParcours() {
  if (!parcours) return;
  const zone = parcours.type === 'zone', min = zone ? 3 : 2, n = parcours.sommets.length;
  if (n < min) { messageParcours('Il faut au moins ' + min + ' sommets pour ' + (zone ? 'une zone' : 'une ligne') + ' (tu en as ' + n + ').'); return; }
  pauseParcours();
  const precisions = parcours.precisions.filter(x => typeof x === 'number' && isFinite(x));
  const position = {origine: 'gps'};
  if (precisions.length) position.precision = arrondi1(precisions.reduce((a, b) => a + b, 0) / precisions.length);
  position.duree = Math.round(dureeParcours() / 1000);
  ouvrirFormulaire(parcours.type, parcours.sommets.map(s => s.slice()), null, position); // dans app.js
  enCours.parcours = true; // app.js : « Annuler » revient au tracé, « Enregistrer » le termine
}
function annulerParcours() {
  if (!parcours) return;
  const n = parcours.sommets.length;
  if (n && !confirm('Effacer ce tracé ? ' + (n > 1 ? 'Ses ' + n + ' sommets seront perdus.' : 'Son sommet sera perdu.'))) return;
  fermerParcours();
}
function fermerParcours() {
  arreterSuiviParcours();
  parcours = null;
  garderParcours(); // efface le tracé gardé sur le téléphone
  traceParcours.clearLayers();
  messageParcours('');
  document.body.classList.remove('parcours', 'pa-reglages');
}
// Appelées par app.js : le formulaire du tracé est enregistré, ou annulé (le tracé reste alors, en pause).
function parcoursEnregistre() { fermerParcours(); }
function revenirAuParcours() {
  if (!parcours) return;
  messageParcours('Le tracé est gardé. Touche « ▶ Reprendre » pour continuer, ou « ✓ Terminer » pour l\'enregistrer.');
  majPanneauParcours();
}

// ---------- Le tracé gardé sur le téléphone : on le retrouve si l'application se ferme ----------
function garderParcours() {
  try {
    if (!parcours) { localStorage.removeItem(CLE_PARCOURS); return; }
    const {type, auto, seuil, sommets, precisions} = parcours;
    localStorage.setItem(CLE_PARCOURS, JSON.stringify({type, auto, seuil, sommets, precisions, duree: Math.round(dureeParcours())}));
  } catch (e) {}
}
function retrouverParcours() {
  let p = null;
  try { p = JSON.parse(localStorage.getItem(CLE_PARCOURS) || 'null'); } catch (e) {}
  const valide = p && (p.type === 'ligne' || p.type === 'zone') && Array.isArray(p.sommets) && p.sommets.length > 0 &&
    p.sommets.every(s => Array.isArray(s) && s.length === 2 && s.every(x => typeof x === 'number' && isFinite(x)));
  if (!valide) { try { localStorage.removeItem(CLE_PARCOURS); } catch (e) {} return; }
  const n = p.sommets.length;
  parcours = {type: p.type, auto: p.auto !== false, seuil: SEUILS_PARCOURS.includes(p.seuil) ? p.seuil : 20, sommets: p.sommets,
    precisions: Array.isArray(p.precisions) && p.precisions.length === n ? p.precisions : p.sommets.map(() => null),
    duree: Number(p.duree) > 0 ? Number(p.duree) : 0, pause: true, reprise: 0, tDernier: 0};
  document.body.classList.add('parcours');
  messageParcours('Un tracé au GPS n\'était pas fini (' + pluriel(n, 'sommet') + ', ' + mesureCourteParcours() + '). Pour le continuer, retourne là où il s\'est arrêté et touche « ▶ Reprendre ». Sinon, « ✓ Terminer » l\'enregistre et « ✕ Annuler » l\'efface.');
  majPanneauParcours();
  dessinerTraceParcours();
  map.fitBounds(L.latLngBounds(p.sommets), {paddingTopLeft: L.point(30, 110), paddingBottomRight: L.point(30, $('panneau-parcours').offsetHeight + 50), maxZoom: 17, animate: false});
}

// ---------- L'écran reste allumé pendant l'enregistrement (s'il s'éteint, le GPS s'arrête) ----------
async function garderEcranAllume() {
  if (verrouEcran || demandeEcran || !navigator.wakeLock || document.visibilityState !== 'visible') { majPanneauParcours(); return; }
  demandeEcran = true;
  try {
    const v = await navigator.wakeLock.request('screen');
    if (!parcours || parcours.pause) v.release().catch(() => {}); // mis en pause entre-temps
    else {
      verrouEcran = v;
      v.addEventListener('release', () => { if (verrouEcran === v) { verrouEcran = null; majPanneauParcours(); } });
    }
  } catch (e) { verrouEcran = null; }
  demandeEcran = false;
  majPanneauParcours();
}
function libererEcran() {
  const v = verrouEcran;
  verrouEcran = null;
  if (v) v.release().catch(() => {});
}
// L'application cachée (écran éteint, autre application) : le GPS ne donne plus rien. Au retour, on le dit.
document.addEventListener('visibilitychange', () => {
  if (!parcours || parcours.pause) return;
  if (document.visibilityState === 'hidden') { parcours.cacheA = Date.now(); garderParcours(); return; }
  const absence = parcours.cacheA ? Date.now() - parcours.cacheA : 0;
  parcours.cacheA = 0;
  garderEcranAllume();
  if (absence > 20000) messageParcours('L\'application était cachée pendant ' + texteDuree(absence / 1000) +
    ' (écran éteint ou autre application) : rien n\'a été enregistré pendant ce temps. Le tracé reprend en ligne droite depuis le dernier sommet.');
  majPanneauParcours();
});
addEventListener('pagehide', () => { if (parcours) garderParcours(); });

// ---------- La carte : le tracé, la position, et la carte qui suit ----------
function dessinerTraceParcours() {
  traceParcours.clearLayers();
  if (!parcours) return;
  const s = parcours.sommets, zone = parcours.type === 'zone';
  const style = {renderer: renduVecteurs, color: zone ? couleurs.zones : couleurs.lignes, interactive: false};
  if (zone && s.length > 2) L.polygon(s, {...style, weight: 3, fillOpacity: 0.2}).addTo(traceParcours);
  else if (s.length > 1) L.polyline(s, {...style, weight: 4}).addTo(traceParcours);
  // Le départ en grand ; les autres sommets seulement quand on les place soi-même (aux coins)
  s.forEach((p, i) => {
    if (i === 0 || !parcours.auto) L.circleMarker(p, {...style, radius: i === 0 ? 7 : 5, weight: 2, fillColor: '#fff', fillOpacity: 1}).addTo(traceParcours);
  });
}
function dessinerPositionParcours() {
  positionParcours.clearLayers();
  if (!parcours || !gpsParcours) return;
  const g = gpsParcours, ici = [g.lat, g.lng], s = parcours.sommets;
  // En pointillés, du dernier sommet à la position : la suite du tracé
  if (s.length) L.polyline([s[s.length - 1], ici], {renderer: renduVecteurs, color: parcours.type === 'zone' ? couleurs.zones : couleurs.lignes,
    weight: 2, dashArray: '4 6', interactive: false}).addTo(positionParcours);
  L.circle(ici, {radius: g.acc, color: '#1a73e8', weight: 1, fillOpacity: 0.12, interactive: false}).addTo(positionParcours);
  L.circleMarker(ici, {renderer: renduVecteurs, radius: 8, color: '#fff', weight: 3, fillColor: '#1a73e8', fillOpacity: 1, bubblingMouseEvents: false})
    .on('click', pointIci).addTo(positionParcours);
}
// La carte garde la position en vue, au-dessus du panneau. Si on la déplace à la main, elle ne suit plus :
// le bouton « 🎯 Revenir sur ma position » la fait suivre à nouveau.
function suivrePositionParcours() {
  if (!gpsParcours || !suivreParcours) return;
  const ici = L.latLng(gpsParcours.lat, gpsParcours.lng);
  if (!parcours.cadre) { parcours.cadre = true; if (map.getZoom() < 16) map.setView(ici, 17, {animate: false}); }
  const taille = map.getSize(), haut = 110, bas = Math.max(haut + 60, taille.y - $('panneau-parcours').offsetHeight - 60);
  const p = map.latLngToContainerPoint(ici);
  if (p.x < 40 || p.x > taille.x - 40 || p.y < haut || p.y > bas) map.panBy(p.subtract(L.point(taille.x / 2, (haut + bas) / 2)), {animate: false});
}
map.on('dragstart', () => {
  if (!parcours || parcours.pause || !suivreParcours) return;
  suivreParcours = false;
  majPanneauParcours();
});

// ---------- Le panneau : l'état, les mesures en direct, le conseil du moment et les boutons ----------
function majPanneauParcours() {
  if (!parcours) return;
  const enMarche = !parcours.pause, g = gpsParcours, n = parcours.sommets.length;
  let etat = enMarche ? '<span class="pa-rec"><span class="pa-point">●</span> Enregistrement</span>' : '<span class="pa-pause">⏸ En pause</span>';
  if (enMarche) etat += ' · ' + (g ? '<span class="gps-' + qualiteGPS(g.acc) + '">📡 GPS ± ' + nombreFr(g.acc, 0) + ' m</span>' : '<span class="pa-attente">📡 Recherche du GPS…</span>');
  $('pa-etat').innerHTML = etat;
  majMesureParcours();
  let conseil;
  if (!enMarche) conseil = 'Rien n\'est enregistré pendant la pause. À la reprise, le tracé repartira en ligne droite depuis le dernier sommet.';
  else if (erreurParcours) conseil = erreurParcours;
  else if (!g) conseil = 'Le GPS cherche ta position. À l\'air libre, c\'est plus rapide.';
  else if (g.acc > parcours.seuil) conseil = 'Le GPS est à ± ' + nombreFr(g.acc, 0) + ' m, moins précis que les ± ' + parcours.seuil +
    ' m demandés : rien n\'est enregistré pour l\'instant. Va à l\'air libre et attends un peu.';
  else conseil = (parcours.auto ? 'Avance : les sommets s\'ajoutent tout seuls. Aux coins, tu peux toucher « 📍 Sommet ici ».'
    : parcours.type === 'zone' ? (n ? 'Va au coin suivant, puis touche « 📍 Sommet ici ».'
      : 'Va au premier coin du champ, puis touche « 📍 Sommet ici ». Recommence à chaque coin.')
    : n ? 'Va au virage suivant (ou à la fin du trajet), puis touche « 📍 Sommet ici ».'
      : 'Va au début du trajet, puis touche « 📍 Sommet ici ». Recommence à chaque virage.') +
    ' Touche le point bleu pour ajouter un point (puits, école…) là où tu es.';
  // Un téléphone qui ne sait pas garder l'écran allumé : on prévient, à part
  const alerte = enMarche && !verrouEcran ? '⚠ L\'écran peut s\'éteindre tout seul : touche-le de temps en temps, sinon l\'enregistrement s\'arrête.' : '';
  $('pa-conseil').innerHTML = esc(conseil) + (alerte ? '<span class="pa-alerte">' + esc(alerte) + '</span>' : '');
  $('pa-suivre').style.display = enMarche && !suivreParcours ? 'block' : 'none';
  $('pa-pause').textContent = enMarche ? '⏸ Pause' : '▶ Reprendre';
  $('pa-pause').classList.toggle('pa-reprendre', !enMarche);
  $('pa-sommet').disabled = !enMarche;
  $('pa-retirer').disabled = !n;
}
// « Surface : 1,2 ha · Périmètre : 452 m », puis « 23 sommets · 6 min 10 s », et pour une zone, la distance jusqu'au départ.
function majMesureParcours() {
  const s = parcours.sommets, n = s.length, zone = parcours.type === 'zone', g = gpsParcours;
  const principal = zone && n > 2 ? ['Surface : ' + texteSurface(surfaceM2(s)), 'Périmètre : ' + texteLongueur(perimetreM(s))]
    : [(zone ? 'Distance : ' : 'Longueur : ') + texteLongueur(longueurM(s))];
  const details = [pluriel(n, 'sommet'), texteDuree(dureeParcours() / 1000)];
  let arrivee = '';
  if (zone && !parcours.pause && g && n >= 4 && longueurM(s) > 40) {
    const d = distanceM([g.lat, g.lng], s[0]);
    if (d <= Math.max(10, g.acc)) arrivee = '<br><b class="pa-depart">🏁 Tu es au point de départ : touche « ✓ Terminer ».</b>';
    else details.push('départ à ' + texteLongueur(d));
  }
  // Chaque mesure reste sur une seule ligne, avec son nom : « Périmètre : 7,26 km »
  $('pa-mesure').innerHTML = '<span class="pa-principal">' + principal.map(m => '<span class="pa-bloc">' + esc(m) + '</span>').join(' · ') + '</span><br>' +
    '<span class="pa-details">' + esc(details.join(' · ')) + '</span>' + arrivee;
}

// ---------- Les boutons ----------
$('dessin-gps').onclick = () => ouvrirReglagesParcours(mode); // mode : 'ligne' ou 'zone' (dessin.js)
$('pa-fermer').onclick = fermerReglagesParcours;
$('pa-commencer').onclick = commencerParcours;
$('pa-pause').onclick = () => { if (parcours) { if (parcours.pause) reprendreParcours(); else pauseParcours(); } };
$('pa-sommet').onclick = sommetIci;
$('pa-retirer').onclick = retirerSommetParcours;
$('pa-annuler').onclick = annulerParcours;
$('pa-terminer').onclick = terminerParcours;
$('pa-suivre').onclick = () => { suivreParcours = true; suivrePositionParcours(); majPanneauParcours(); };
retrouverParcours(); // un tracé pas fini la dernière fois ?
