// IGTMAPSIG — l'espace professionnel (version 3.15) : les étudiants affectés à un professionnel approuvé, et leurs projets,
// en lecture seule. C'est la base qui décide de ce qu'il voit (ses affectations, faites par l'administrateur) : ce panneau
// ne montre que ce qu'elle accepte de lui donner, et rien ne peut y être modifié. L'aperçu d'un projet est une couche à part
// sur la carte : il ne touche jamais aux projets de cet appareil.
const Pro = (() => {
  const I = () => Compte.interne;
  const AUTRES = ['compte', 'table', 'thematique', 'miseenpage', 'recherche', 'projets', 'questions', 'export', 'fiche', 'horsligne', 'admin'];
  let etudiants = [], affectations = [], listes = null, projetsAffectes = [], choix = null, projets = [], apercu = null;

  const dire = t => { $('pro-message').textContent = t || ''; };
  const el = (tag, texte, classe) => {
    const e = document.createElement(tag);
    if (texte != null) e.textContent = texte;
    if (classe) e.className = classe;
    return e;
  };
  const bouton = (texte, action, classe) => { const b = el('button', texte, classe); b.type = 'button'; b.onclick = action; return b; };
  const nomDe = c => [c.prenom, c.nom].filter(Boolean).join(' ') || 'Sans nom';
  const jour = s => (s ? new Date(s).toLocaleDateString('fr-FR') : '—');
  const pluriel = (n, mot) => n + ' ' + mot + (n > 1 ? 's' : '');
  const nb = x => Number(x) || 0;

  async function ouvrir() {
    if (typeof map !== 'undefined') map.closePopup();
    document.body.classList.remove(...AUTRES);
    document.body.classList.add('pro');
    choix = null;
    const p = I().profil();
    if (!p || p.role !== 'professionnel' || p.statut !== 'APPROUVE') {
      etudiants = []; affectations = []; dessiner();
      return dire('Réservé aux professionnels de l\'éducation approuvés.');
    }
    await charger();
  }

  async function charger() {
    const client = I().client();
    if (!client) return dire('Connecte-toi d\'abord.');
    dire('Chargement…');
    const [e, a, l] = await Promise.all([
      client.rpc('mes_etudiants'),
      client.from('professional_assignments').select('id,scope_type,target_id'),
      I().lireListes(client).catch(() => null)
    ]);
    if (e.error) return dire('⚠ ' + e.error.message);
    etudiants = e.data || [];
    affectations = a.data || [];
    listes = l;
    projetsAffectes = [];
    if (affectations.some(x => x.scope_type === 'projet')) {
      const r = await client.rpc('projets_affectes');
      projetsAffectes = r.data || [];
    }
    dire('');
    if (choix) choix = etudiants.find(x => x.id === choix.id) || null;
    dessiner();
  }

  // Le nom d'une affectation, lu dans les listes (que les comptes approuvés peuvent lire)
  function libelle(a) {
    const l = listes || {institutions: [], departements: [], promotions: [], groupes: []};
    const nom = (t, id) => (t.find(x => x.id === id) || {}).nom;
    switch (a.scope_type) {
      case 'institution': return '🏛 Institution ' + (nom(l.institutions, a.target_id) || '?');
      case 'departement': return '📚 Département ' + (nom(l.departements, a.target_id) || '?');
      case 'promotion': return '🎓 Promotion ' + (nom(l.promotions, a.target_id) || '?');
      case 'groupe': return '👥 Groupe ' + (nom(l.groupes, a.target_id) || '?');
      case 'etudiant': { const e = etudiants.find(x => x.id === a.target_id); return '🎓 Étudiant ' + (e ? nomDe(e) : '?'); }
      case 'projet': { const p = projetsAffectes.find(x => x.id === a.target_id); return '🗂 Projet ' + (p ? '« ' + p.nom + ' »' : '?'); }
    }
    return a.scope_type;
  }

  function dessiner() {
    const tot = etudiants.reduce((s, x) => ({projets: s.projets + nb(x.projets), elements: s.elements + nb(x.points) + nb(x.lignes) + nb(x.zones)}),
      {projets: 0, elements: 0});
    $('pro-resume').textContent = pluriel(etudiants.length, 'étudiant') + ' · ' + pluriel(tot.projets, 'projet') + ' · ' + pluriel(tot.elements, 'élément');
    const per = $('pro-perimetre');
    per.textContent = '';
    per.appendChild(el('b', 'Mon périmètre'));
    const ul = el('ul', null, 'pro-portees');
    for (const a of affectations) ul.appendChild(el('li', libelle(a)));
    if (!affectations.length) ul.appendChild(el('li', 'Aucune affectation pour l\'instant : l\'administrateur d’IGTMAPSIG te l\'attribuera.'));
    per.appendChild(ul);
    const zone = $('pro-liste');
    zone.textContent = '';
    if (choix) return dessinerEtudiant(zone);
    zone.appendChild(el('b', '🎓 Mes étudiants'));
    const liste = el('ul', null, 'pro-etudiants');
    for (const x of etudiants) {
      const li = el('li');
      li.appendChild(bouton(nomDe(x), () => { choix = x; dessiner(); }, 'pro-nom'));
      li.appendChild(el('small', ' ' + [x.promotion, x.groupe].filter(Boolean).join(' · ')
        + ' — ' + pluriel(nb(x.projets), 'projet') + ' · 📍 ' + nb(x.points) + ' · 〰 ' + nb(x.lignes) + ' · ⬠ ' + nb(x.zones)
        + ' · dernière activité : ' + jour(x.modifie_le)));
      liste.appendChild(li);
    }
    if (!etudiants.length) liste.appendChild(el('li', 'Aucun étudiant dans ton périmètre.'));
    zone.appendChild(liste);
    if (projetsAffectes.length) {
      zone.appendChild(el('b', '🗂 Projets qui te sont affectés'));
      const lp = el('ul', null, 'pro-projets');
      for (const p of projetsAffectes) lp.appendChild(ligneProjet(p, (p.auteur ? ' de ' + p.auteur : '') + ' — ' + pluriel(nb(p.elements), 'élément')));
      zone.appendChild(lp);
    }
  }

  async function dessinerEtudiant(zone) {
    const x = choix;
    zone.appendChild(bouton('← Tous mes étudiants', () => { choix = null; dessiner(); }, 'cp-lien'));
    zone.appendChild(el('p', nomDe(x), 'ad-titre'));
    zone.appendChild(el('small', [x.institution, x.departement, x.promotion, x.groupe].filter(Boolean).join(' · ') || 'Fiche pas encore remplie.', 'cp-explication'));
    const lp = el('ul', null, 'pro-projets');
    lp.appendChild(el('li', 'Chargement des projets…'));
    zone.appendChild(lp);
    // Les projets passent par une fonction de la base (et non par les tables) : la synchronisation de cet appareil ne les reçoit jamais
    const r = await I().client().rpc('projets_de', {etudiant: x.id});
    if (choix !== x) return;
    lp.textContent = '';
    if (r.error) return lp.appendChild(el('li', '⚠ ' + r.error.message));
    projets = (r.data || []).map(p => Object.assign({user_id: x.id}, p));
    for (const p of projets) lp.appendChild(ligneProjet(p, ' — ' + pluriel(nb(p.elements), 'élément')));
    if (!projets.length) lp.appendChild(el('li', 'Aucun projet.'));
  }

  function ligneProjet(p, details) {
    const li = el('li', '« ' + (p.nom || 'Sans nom') + ' »' + details + ' — modifié le ' + jour(p.modifie_le));
    const a = el('span', null, 'ad-actions');
    a.appendChild(bouton('👁 Voir sur la carte', () => voir(p)));
    a.appendChild(bouton('⬇ Exporter (GeoJSON)', () => exporter(p)));
    li.appendChild(a);
    return li;
  }

  async function lireElements(p) {
    const r = await I().client().rpc('elements_de', {projet: p.id});
    if (r.error) throw r.error;
    return (r.data || []).filter(e => e.geometrie && e.geometrie.type);
  }
  const auteur = p => { const e = etudiants.find(x => x.id === p.user_id) || (choix && choix.id === p.user_id ? choix : null); return e ? nomDe(e) : p.auteur || ''; };

  // L'aperçu : une couche à part, en violet, en lecture seule ; « Fermer l'aperçu » l'enlève
  async function voir(p) {
    dire('Chargement du projet…');
    let elements;
    try { elements = await lireElements(p); } catch (e) { return dire('⚠ ' + (e.message || 'Le projet ne se charge pas.')); }
    fermerApercu();
    const couche = L.geoJSON({type: 'FeatureCollection', features: elements.map(e => ({type: 'Feature', geometry: e.geometrie, properties: e}))}, {
      // (le style s'applique aussi aux points, après pointToLayer : chacun garde donc le sien)
      style: f => (f.geometry.type === 'Point' || f.geometry.type === 'MultiPoint'
        ? {color: '#6a1b9a', weight: 2, fillColor: '#ce93d8', fillOpacity: 0.9}
        : {color: '#8e24aa', weight: 3, dashArray: '6 4', fillOpacity: 0.15}),
      pointToLayer: (f, ll) => L.circleMarker(ll, {radius: 7}),
      onEachFeature: (f, couche2) => couche2.bindPopup(() => bulle(f.properties))
    }).addTo(map);
    couche.eachLayer(l => { if (l instanceof L.CircleMarker) l.bringToFront(); }); // les points au-dessus des lignes et des zones
    apercu = couche;
    if (elements.length && couche.getBounds().isValid()) map.fitBounds(couche.getBounds(), {padding: [30, 30], maxZoom: 16});
    document.body.classList.remove('pro');
    $('pro-apercu-texte').textContent = '👁 Aperçu en lecture : « ' + (p.nom || 'Sans nom') + ' »' + (auteur(p) ? ' de ' + auteur(p) : '') + ' — ' + pluriel(elements.length, 'élément');
    $('pro-apercu').hidden = false;
    dire('');
  }
  // La bulle d'un élément : ses informations (en texte, jamais en HTML), et sa photo par un lien de 2 minutes
  function bulle(e) {
    const div = el('div', null, 'pro-bulle');
    const d = e.donnees || {};
    div.appendChild(el('b', String(d.nom || d.titre || ({point: 'Point', ligne: 'Ligne', zone: 'Zone'})[e.type] || 'Élément')));
    for (const [k, v] of Object.entries(d)) {
      if (v == null || v === '' || typeof v === 'object' || k === 'nom') continue;
      div.appendChild(el('div', k + ' : ' + String(v).slice(0, 300)));
    }
    div.appendChild(el('small', 'Modifié le ' + jour(e.modifie_le)));
    if (e.photo) div.appendChild(bouton('📷 Voir la photo', () => photo(e.photo)));
    return div;
  }
  async function photo(chemin) {
    const fenetre = window.open('', '_blank');
    const {data, error} = await I().client().storage.from('photos').createSignedUrl(chemin, 120);
    if (error || !data) { if (fenetre) fenetre.close(); return; }
    if (fenetre) { fenetre.opener = null; fenetre.location = data.signedUrl; } else location.assign(data.signedUrl);
  }
  function fermerApercu() {
    if (apercu) { map.removeLayer(apercu); apercu = null; }
    $('pro-apercu').hidden = true;
  }

  // L'export : le projet en GeoJSON (une copie téléchargée ; le projet de l'étudiant ne change pas)
  async function exporter(p) {
    dire('Préparation de l\'export…');
    let elements;
    try { elements = await lireElements(p); } catch (e) { return dire('⚠ ' + (e.message || 'L\'export n\'a pas marché.')); }
    const geojson = {type: 'FeatureCollection', name: p.nom || 'projet', features: elements.map(e => ({type: 'Feature', geometry: e.geometrie,
      properties: Object.assign({}, e.donnees || {}, {type_sigci: e.type, modifie_le: e.modifie_le}, e.photo ? {photo: e.photo} : {})}))};
    // le même genre de nom que les autres exports (app.js : enSlug), par exemple « sig-ci-releves-du-marche-koffi-kouassi.geojson »
    const nomFichier = 'sig-ci-' + ((enSlug(p.nom) || 'projet') + (auteur(p) ? '-' + enSlug(auteur(p)) : '')).slice(0, 80).replace(/-+$/, '');
    telecharger(new Blob([JSON.stringify(geojson, null, 2)], {type: 'application/geo+json'}), nomFichier + '.geojson'); // export.js
    dire('✓ Export prêt : ' + nomFichier + '.geojson (' + pluriel(elements.length, 'élément') + ').');
  }

  // ---------- Les boutons ----------
  $('pro-fermer').onclick = () => { document.body.classList.remove('pro'); choix = null; };
  $('pro-actualiser').onclick = () => charger();
  $('pro-apercu-fermer').onclick = fermerApercu;
  $('pro-apercu-espace').onclick = () => { fermerApercu(); ouvrir(); };
  // Un autre panneau s'ouvre : celui-ci se ferme (ils sont au même endroit)
  new MutationObserver(() => {
    const c = document.body.classList;
    if (c.contains('pro') && AUTRES.some(x => c.contains(x))) c.remove('pro');
  }).observe(document.body, {attributes: true, attributeFilter: ['class']});

  return {ouvrir, fermerApercu, etat: () => ({etudiants: etudiants.length, affectations: affectations.length, apercu: !!apercu, choix: choix && choix.id})};
})();
