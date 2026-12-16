// SIG CI — Comparer deux dates avec des images satellite (version 3.9).
// Les images : EOxCloudless (mosaïques Sentinel-2 sans nuages, une par année, 10 m par pixel) d'EOX IT Services GmbH,
// servies par EOX::Maps. Licence CC BY-NC-SA 4.0 : usage non commercial, avec l'attribution ci-dessous.
// Deux façons de comparer : le rideau (une barre à faire glisser, une année de chaque côté) ou le bouton qui bascule
// d'une année à l'autre. Les images ne sont jamais gardées sans connexion : le service d'EOX est un service de démonstration.
const Comparaison = (() => {
  // 2017 n'existe pas sur la Côte d'Ivoire (tuiles vides), d'où le trou entre 2016 et 2018
  const ANNEES = [2016, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];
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

  // Les deux images, au-dessus des couches (pluie, géologie…) mais sous les points collectés
  map.createPane('compA').style.zIndex = 450;
  map.createPane('compB').style.zIndex = 451;

  let actif = false, mode = 'rideau', position = 0.5, vueB = false, erreurs = 0;
  let a = 2016, b = 2025, coucheA = null, coucheB = null;

  // Le rideau : une ligne blanche et une poignée ronde, avec l'année de chaque côté
  const rideau = L.DomUtil.create('div', '', map.getContainer());
  rideau.id = 'cmp-rideau';
  rideau.innerHTML = '<span class="cmp-etiquette" id="cmp-etiquette-a"></span><div id="cmp-poignee" tabindex="0" role="slider" aria-label="Rideau de comparaison" aria-valuemin="0" aria-valuemax="100">↔</div><span class="cmp-etiquette" id="cmp-etiquette-b"></span>';
  const vue = L.DomUtil.create('div', 'cmp-etiquette', map.getContainer());
  vue.id = 'cmp-annee-vue';
  [rideau, vue].forEach(el => { L.DomEvent.disableClickPropagation(el); L.DomEvent.disableScrollPropagation(el); });

  function nouvelleCouche(annee, pane) {
    const c = L.tileLayer(urlDe(annee), {pane, maxNativeZoom: 15, maxZoom: 19, attribution: attributionDe(annee)});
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

  function majTextes() {
    $('cmp-etiquette-a').textContent = a;
    $('cmp-etiquette-b').textContent = b;
    $('cmp-poignee').setAttribute('aria-valuenow', Math.round(position * 100));
    vue.textContent = vueB ? b : a;
    $('cmp-basculer').textContent = 'Voir ' + (vueB ? a : b);
    $('cmp-titre-a').textContent = mode === 'rideau' ? 'À gauche' : 'Année 1';
    $('cmp-titre-b').textContent = mode === 'rideau' ? 'À droite' : 'Année 2';
    $('cmp-aide').textContent = mode === 'rideau' ? 'Fais glisser la barre blanche pour comparer les deux années.'
      : 'Touche le bouton pour passer d\'une année à l\'autre, au même endroit.';
    $('cmp-mode-rideau').classList.toggle('actif', mode === 'rideau');
    $('cmp-mode-bascule').classList.toggle('actif', mode === 'bascule');
    $('panneau-comparaison').dataset.mode = mode;
  }

  function changerAnnee(cote, annee) {
    annee = Number(annee);
    if (cote === 'a') { a = annee; coucheA.remove(); coucheA = nouvelleCouche(a, 'compA'); }
    else { b = annee; coucheB.remove(); coucheB = nouvelleCouche(b, 'compB'); }
    majTextes();
    // les nouvelles couches n'ont leur conteneur qu'une fois ajoutées : on recoupe tout de suite
    majRideau();
  }

  function choisirMode(m) {
    mode = m;
    vueB = false;
    document.body.classList.toggle('cmp-bascule', m === 'bascule');
    majTextes();
    majRideau();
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
  }

  function fermer() {
    if (!actif) return;
    actif = false;
    coucheA.remove();
    coucheB.remove();
    coucheA = coucheB = null;
    document.body.classList.remove('comparaison', 'cmp-bascule');
    $('cmp-conseil').hidden = true;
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

  // Le panneau
  ['a', 'b'].forEach(cote => {
    const s = $('cmp-annee-' + cote);
    s.innerHTML = ANNEES.map(x => '<option value="' + x + '">' + x + '</option>').join('');
    s.value = cote === 'a' ? a : b;
    s.addEventListener('change', () => changerAnnee(cote, s.value));
  });
  $('cmp-lieux').innerHTML = LIEUX.map((l, i) => '<button type="button" data-i="' + i + '">' + esc(l.nom) + '</button>').join('');
  $('cmp-lieux').addEventListener('click', e => { const bt = e.target.closest('button'); if (bt) allerA(LIEUX[Number(bt.dataset.i)]); });
  $('cmp-mode-rideau').onclick = () => choisirMode('rideau');
  $('cmp-mode-bascule').onclick = () => choisirMode('bascule');
  $('cmp-basculer').onclick = () => { vueB = !vueB; majTextes(); majRideau(); };
  $('cmp-fermer').onclick = fermer;
  window.addEventListener('offline', () => { if (actif) message("Pas de connexion : les images satellite ont besoin d'internet."); });
  window.addEventListener('online', () => { if (actif) message(''); });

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

  return {ouvrir, fermer, ANNEES, LIEUX, urlDe,
    etat: () => ({actif, mode, a, b, position, vueB,
      urlA: coucheA && coucheA._url, urlB: coucheB && coucheB._url})};
})();
