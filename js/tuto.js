// IGTMAPSIG : le tuto (version 3.31) : quinze petites vidéos pour apprendre à se servir de l'application, avec leurs étapes écrites.
// - Une vidéo n'est téléchargée que si on la demande, et une seule fois (environ 1 Mo) : elle est gardée sur l'appareil, dans la
//   copie « sig-ci-tuto », et marche ensuite sans connexion. Une mise à jour de l'application ne l'efface pas (voir sw.js).
// - Les étapes écrites sont toujours là, même sans connexion et sans le son.
// - On ouvre le tuto depuis la page d'entrée, le bouton 🎬 de la carte, et le petit 🎬 à côté du titre des panneaux.
// Pour changer une vidéo (dossier tuto/) : mettre le nouveau fichier, puis écrire ici sa durée (s, en secondes), son poids (o, en
// octets) et le début de son empreinte SHA-256 (h) : son adresse change, donc l'ancienne n'est plus jamais montrée.
const Tuto = (() => {
  const COPIE = 'sig-ci-tuto'; // le même nom que TUTO dans sw.js
  const PARTIES = [
    {signe: '👋', titre: 'Bonjour !', s: 13, o: 349105, h: '9c1aad85', etapes: [
      'Crée ton compte et attends la réponse de l\'administrateur.',
      'Prépare ton projet et ses questions.',
      'Sur le terrain, relève tes points, même sans connexion.',
      'De retour, regarde tes résultats et fais ton rapport.']},
    {signe: '🔑', titre: 'Ouvrir l\'application', s: 23, o: 895479, h: '8b9ac5e3', etapes: [
      'Touche « Créer un compte ».',
      'Écris ton e-mail, un mot de passe, ton prénom et ton nom. Dis si tu es étudiant(e) ou professionnel(le) de l\'éducation.',
      'Ouvre l\'e-mail reçu et touche son lien.',
      'Connecte-toi, puis envoie la photo de ta carte.',
      'Quand l\'administrateur accepte ta demande, la carte s\'ouvre.']},
    {signe: '🔍', titre: 'Se repérer sur la carte', s: 20, o: 1176038, h: 'd906131f', etapes: [
      'Approche-toi avec deux doigts, ou avec +\u00a0et\u00a0−.',
      '🔍 : écris le nom d\'une ville, d\'un village ou d\'un cours d\'eau.',
      '« 📍 Ma position » : le GPS te trouve et prépare un point à cet endroit.',
      'La liste des couches, en haut à droite : choisis Plan, Relief ou Satellite.']},
    {signe: '🗂', titre: 'Préparer son projet', s: 18, o: 877719, h: '2d64f24c', etapes: [
      'Touche le nom du projet, en haut de la carte.',
      'Écris le nom du nouveau projet, puis touche « ➕ Créer ».',
      '« 📝 Questions du formulaire » : ajoute tes questions.',
      'Choisis le type de réponse : texte, nombre, date, oui ou non, choix dans une liste.']},
    {signe: '📍', titre: 'Relever un point', s: 20, o: 834504, h: '77c1ae9d', etapes: [
      'En mode « Point », touche l\'endroit sur la carte, ou « 📍 Ma position ».',
      'Remplis le formulaire : nom, catégorie, réponses, photo.',
      'Touche « Enregistrer ».',
      'Une erreur ? Touche le point, puis « Modifier », « Déplacer » ou « Supprimer ».']},
    {signe: '⬠', titre: 'Tracer une ligne ou une zone', s: 17, o: 978369, h: 'd5304dba', etapes: [
      'En haut, choisis « Ligne » (une piste) ou « Zone » (un champ).',
      'Touche la carte à chaque angle, puis « ✓ Terminer ».',
      'Ou marche : touche « 🚶 Ou tracer au GPS, en marchant ».',
      'La longueur ou la surface se calcule toute seule.']},
    {signe: 'ℹ️', titre: 'Interroger la carte', s: 14, o: 659770, h: 'a3e9d3be', etapes: [
      'En haut, choisis « Info ».',
      'Touche un endroit du pays : région, population, altitude, climat, géologie.',
      '« 📊 Diagramme ombrothermique » : la pluie et la température, mois par mois.']},
    {signe: '🎨', titre: 'Ajouter des couches', s: 16, o: 906104, h: 'ad345b08', etapes: [
      'Ouvre la liste des couches, en haut à droite.',
      'Coche ce que tu veux voir : cours d\'eau, bassins versants, pluie, altitude, géologie…',
      '📂 : ajoute un fichier GeoJSON, ou un tableau CSV avec des coordonnées.',
      '🎨 : change la couleur de tes points, lignes et zones.']},
    {signe: '📏', titre: 'Analyser', s: 12, o: 763883, h: 'eeffdf13', etapes: [
      'Touche un point : sa bulle s\'ouvre.',
      '« Zone tampon » : écris une distance, puis touche OK. La carte compte les points autour.',
      '« Le plus proche » : touche OK. La carte montre le point voisin et sa distance.',
      'Pour une ligne : « ⛰ Profil topographique » dessine les montées et les descentes.']},
    {signe: '📋', titre: 'Lire ses résultats', s: 15, o: 771299, h: '74d1c4fd', etapes: [
      '📋 : tes éléments dans un tableau. Touche un titre de colonne pour trier.',
      'Cherche un nom, une catégorie ou une région.',
      '« 📊 Graphiques » : un graphique par question.',
      'Touche une barre, puis « 📋 Voir ces éléments ».']},
    {signe: '📄', titre: 'Faire son rapport', s: 20, o: 983208, h: '4a64f47b', etapes: [
      'Touche « ⬇ Exporter », puis « 📄 Rapport de terrain ».',
      'Écris ton nom, une présentation et une conclusion.',
      'Touche « 📄 Créer le PDF ».',
      'Pour d\'autres logiciels : GeoJSON (QGIS), CSV (Excel) ou KML (Google Earth).']},
    {signe: '🗺', titre: 'Faire une belle carte', s: 13, o: 786264, h: 'c5e94237', etapes: [
      '🗺 : choisis une donnée, par exemple la densité de population, puis touche « Afficher ».',
      '🖨 : écris le titre et regarde l\'aperçu.',
      'Touche « 🖼 Image » ou « 📄 PDF » : ta carte est sur une page A4.']},
    {signe: '🛰', titre: 'Comparer deux dates', s: 8, o: 541671, h: 'ac12d368', etapes: [
      'Touche 🛰, puis choisis un lieu, par exemple Abidjan.',
      'Choisis les deux années.',
      'Glisse la barre blanche : l\'année de gauche d\'un côté, celle de droite de l\'autre.']},
    {signe: '🎓', titre: 'Réviser avant l\'examen', s: 9, o: 473089, h: '1364429e', etapes: [
      '🎓 : choisis un thème (régions, districts, départements, chefs-lieux, cours d\'eau).',
      'Réponds en touchant la carte, ou choisis le bon nom.',
      '« 📐 Sémiologie graphique » : lis les règles, puis joue.']},
    {signe: '📶', titre: 'Sans connexion, et à plusieurs', s: 21, o: 1404524, h: '4df4cebd', etapes: [
      'Avant de partir, regarde ta zone avec le fond Plan : elle reste 7 jours sur ton appareil.',
      'Relève tes points sans réseau : ils partent en ligne quand le réseau revient.',
      'Sur l\'ordinateur, connecte-toi avec le même compte : tu retrouves ton travail.',
      'Pour travailler à plusieurs : crée une équipe dans « ☁ Mon compte », donne son code, puis partage ton projet dans « Mes projets ».',
      'L\'enseignant qui te suit voit tes projets, sans pouvoir les modifier.']}
  ];
  PARTIES.forEach((p, i) => { p.n = i + 1; });
  // Le petit 🎬 à côté du titre d'un panneau ouvre la vidéo de ce panneau : [le titre, le numéro de la vidéo]
  const AIDES = [['#panneau-recherche > b', 3], ['#panneau-projets > b', 4], ['#panneau-questions > b', 4], ['#ta-nom', 10], ['#panneau-export > b', 11],
    ['#panneau-rapport > b', 11], ['#panneau-thematique > b', 12], ['#panneau-miseenpage > b', 12], ['#panneau-comparaison .cmp-tete > b', 13],
    ['#rv-partie-carte > b', 14], ['#rv-partie-semio > b', 14], ['#panneau-horsligne > b', 15]];

  const adresse = p => 'tuto/' + String(p.n).padStart(2, '0') + '.mp4?h=' + p.h;
  const poids = o => (o < 1e6 ? nombreFr(o / 1e3, 0) + '\u00a0Ko' : nombreFr(o / 1e6, 1) + '\u00a0Mo'); // \u00a0 : le nombre et son unité restent ensemble
  const duree = s => (s < 60 ? s + '\u00a0s' : Math.floor(s / 60) + '\u00a0min' + (s % 60 ? '\u00a0' + String(s % 60).padStart(2, '0') : ''));
  const typo = t => t.replace(/« /g, '«\u00a0').replace(/ ([»:;?!])/g, '\u00a0$1'); // un guillemet ou un « : » ne passe pas seul à la ligne
  const total = liste => liste.reduce((n, p) => n + p.o, 0);
  const lire = (cle, defaut) => { try { return JSON.parse(localStorage.getItem(cle)) || defaut; } catch (e) { return defaut; } };
  const ecrire = (cle, v) => { try { localStorage.setItem(cle, JSON.stringify(v)); } catch (e) {} };

  let d = null;                 // la fenêtre du tuto (une <dialog>), faite à la première ouverture
  let courante = null;          // la partie ouverte
  let suite = false;            // « Tout regarder à la suite »
  let gardees = new Set();      // les numéros des vidéos déjà sur cet appareil
  let film = null;              // l'adresse de la vidéo en train d'être regardée (un « blob »)
  let demande = null;           // le téléchargement en cours (AbortController)
  let toutGarder = false;       // « Tout garder » est en cours

  // ---------- Les vidéos gardées sur l'appareil ----------
  async function lireGardees() {
    const trouvees = new Set();
    if ('caches' in window) {
      try {
        if (await caches.has(COPIE)) {
          const c = await caches.open(COPIE), voulues = new Map(PARTIES.map(p => [new URL(adresse(p), location.href).href, p.n]));
          for (const r of await c.keys()) { if (voulues.has(r.url)) trouvees.add(voulues.get(r.url)); else await c.delete(r); } // une vidéo remplacée depuis
        }
      } catch (e) {}
    }
    gardees = trouvees;
  }
  // La vidéo : celle de l'appareil, sinon celle d'internet, qu'on garde. suivi(part) : de 0 à 1.
  async function obtenir(p, suivi, signal) {
    let c = null;
    if ('caches' in window) {
      try { c = await caches.open(COPIE); const r = await c.match(adresse(p)); if (r) return await r.blob(); } catch (e) { c = null; }
    }
    const r = await fetch(adresse(p), {signal});
    if (!r.ok) throw new Error('réponse ' + r.status);
    const lecteur = r.body.getReader(), morceaux = [];
    let recus = 0;
    for (;;) {
      const {done, value} = await lecteur.read();
      if (done) break;
      morceaux.push(value);
      recus += value.length;
      suivi(Math.min(1, recus / p.o));
    }
    // Une coupure, ou la page d'un wifi qui demande de se connecter : ce n'est pas la vidéo entière, rien n'est gardé
    const b = new Blob(morceaux, {type: 'video/mp4'}), prevus = Number(r.headers.get('content-length')) || recus;
    if (recus !== prevus || await b.slice(4, 8).text() !== 'ftyp') throw new Error('vidéo incomplète');
    if (c) try { await c.put(adresse(p), new Response(b, {headers: {'content-type': 'video/mp4'}})); gardees.add(p.n); } catch (e) {} // plus de place : la vidéo se regarde quand même
    return b;
  }

  // ---------- La fenêtre ----------
  const T = id => d.querySelector('#' + id);
  function fabriquer() {
    d = document.createElement('dialog');
    d.id = 'tuto';
    d.setAttribute('aria-labelledby', 'tu-titre');
    d.innerHTML = '<div class="tu-tete"><button id="tu-retour" type="button" aria-label="Toutes les vidéos">‹</button><b id="tu-titre"></b>' +
      '<button id="tu-fermer" type="button" aria-label="Fermer le tuto">✕</button></div>' +
      '<div id="tu-accueil"><div class="tu-presentation"><img src="tuto/awa.jpg?e=a0f479ee0817cb56" alt="" width="84" height="84">' +
      '<p>Awa te montre l\'application, une fonction à la fois. Chaque vidéo se télécharge <b>une seule fois</b> (environ 1\u00a0Mo), puis elle marche sans connexion.</p></div>' +
      '<button id="tu-tout" type="button">▶ Tout regarder à la suite</button><ul id="tu-liste"></ul>' +
      '<p id="tu-etat" role="status"></p><div class="row"><button id="tu-effacer" type="button">🗑 Effacer</button><button id="tu-garder" type="button"></button></div>' +
      '<small id="tu-sources">Awa, les points et les noms sont inventés. Cartes : © les contributeurs d\'OpenStreetMap, © OpenTopoMap (CC-BY-SA). Images satellite : EOxCloudless 2016 et 2025, ' +
      'EOX IT Services GmbH (données Copernicus Sentinel modifiées, CC BY-NC-SA 4.0). Voix de synthèse : Kokoro, corpus SIWIS (CC BY 4.0).</small></div>' +
      '<div id="tu-partie"><button id="tu-regarder" type="button"><span class="tu-image" aria-hidden="true"><img src="tuto/awa.jpg?e=a0f479ee0817cb56" alt="" width="96" height="96"><span class="tu-lecture">▶</span></span><span><b>Regarder la vidéo</b><small id="tu-info"></small></span></button>' +
      '<p id="tu-message" role="status"></p><b class="tu-sous-titre">Les étapes</b><ol id="tu-etapes"></ol>' +
      '<div class="row"><button id="tu-avant" type="button"></button><button id="tu-apres" type="button"></button></div></div>' +
      '<div id="tu-film"><video id="tu-video" controls playsinline></video><div id="tu-attente"><p id="tu-progres" role="status"></p><progress id="tu-barre" max="1" value="0"></progress>' +
      '<button id="tu-annuler" type="button">Annuler</button></div><button id="tu-quitter" type="button" aria-label="Quitter la vidéo">✕</button></div>';
    document.body.append(d);
    T('tu-retour').onclick = () => accueil();
    T('tu-fermer').onclick = fermer;
    T('tu-tout').onclick = () => { suite = true; regarder(PARTIES[0]); };
    T('tu-liste').onclick = e => { const b = e.target.closest('button[data-n]'); if (b) partie(PARTIES[Number(b.dataset.n) - 1]); };
    T('tu-garder').onclick = () => (toutGarder ? demande && demande.abort() : garderTout());
    T('tu-effacer').onclick = effacer;
    T('tu-regarder').onclick = () => { suite = false; regarder(courante); };
    T('tu-avant').onclick = () => partie(PARTIES[courante.n - 2]);
    T('tu-apres').onclick = () => partie(PARTIES[courante.n]);
    T('tu-annuler').onclick = T('tu-quitter').onclick = quitterFilm;
    T('tu-video').addEventListener('ended', finie);
    // La touche Échap, ou le bouton retour d'Android : un pas en arrière (la vidéo, la partie, la liste), puis la fenêtre se ferme
    d.addEventListener('cancel', e => {
      if (d.dataset.etat === 'film') { e.preventDefault(); quitterFilm(); }
      else if (d.dataset.etat === 'partie') { e.preventDefault(); accueil(); }
    });
    d.addEventListener('close', () => { arreter(); if (demande && !toutGarder) demande.abort(); }); // « Tout garder » continue pendant qu'on se sert de la carte
    d.addEventListener('click', e => { if (e.target === d) fermer(); }); // à côté de la fenêtre, sur un ordinateur
  }
  function montrer(etat, titre) {
    d.dataset.etat = etat;
    if (titre) T('tu-titre').textContent = titre;
    d.scrollTop = 0;
  }
  // La liste des quinze vidéos
  function accueil() {
    arreter();
    courante = null;
    montrer('liste', '🎬 Apprendre IGTMAPSIG');
    dessinerListe();
  }
  function dessinerListe() {
    const vues = new Set(lire('tuto-vues', [])), restent = PARTIES.filter(p => !gardees.has(p.n));
    T('tu-liste').innerHTML = PARTIES.map(p => '<li><button type="button" data-n="' + p.n + '"><span class="tu-signe" aria-hidden="true">' + p.signe + '</span><span class="tu-nom"><b>' + p.n + '. ' + esc(p.titre) +
      '</b><small>' + duree(p.s) + ' · ' + (gardees.has(p.n) ? 'sur cet appareil' : poids(p.o)) + '</small></span>' + (vues.has(p.n) ? '<span class="tu-vue">✓ vue</span>' : '') + '</button></li>').join('');
    T('tu-tout').innerHTML = '▶ Tout regarder à la suite <small>' + duree(PARTIES.reduce((n, p) => n + p.s, 0)) + '</small>';
    if (!toutGarder) T('tu-etat').textContent = !gardees.size ? 'Aucune vidéo n\'est encore sur cet appareil.' : gardees.size === PARTIES.length ? 'Toutes les vidéos sont sur cet appareil : elles marchent sans connexion.'
      : pluriel(gardees.size, 'vidéo') + ' sur ' + PARTIES.length + ' sur cet appareil (' + poids(total(PARTIES.filter(p => gardees.has(p.n)))) + ').';
    T('tu-garder').textContent = toutGarder ? 'Arrêter' : '📥 Tout garder (' + poids(total(restent)) + ')';
    T('tu-garder').hidden = !restent.length || !('caches' in window);
    T('tu-effacer').hidden = !gardees.size || toutGarder;
  }
  // Une partie : la vidéo et les étapes écrites
  function partie(p, message) {
    arreter();
    courante = p;
    montrer('partie', p.signe + ' ' + p.titre);
    T('tu-info').textContent = duree(p.s) + ' · ' + (gardees.has(p.n) ? 'sur cet appareil' : poids(p.o) + ' à télécharger');
    T('tu-message').textContent = message || '';
    T('tu-etapes').innerHTML = p.etapes.map(e => '<li>' + esc(typo(e)) + '</li>').join('');
    const avant = PARTIES[p.n - 2], apres = PARTIES[p.n];
    T('tu-avant').style.visibility = avant ? '' : 'hidden';
    T('tu-apres').style.visibility = apres ? '' : 'hidden';
    T('tu-avant').textContent = avant ? '‹ ' + avant.titre : '';
    T('tu-apres').textContent = apres ? apres.titre + ' ›' : '';
  }

  // ---------- Regarder ----------
  async function regarder(p) {
    arreter();
    if (demande) demande.abort();
    courante = p;
    const moi = demande = new AbortController();
    montrer('film', p.signe + ' ' + p.titre);
    d.classList.add('attend');
    const progres = part => { T('tu-progres').textContent = p.n + '. ' + p.titre + '\n' + (part ? 'Téléchargement : ' + Math.round(part * 100) + ' %' : 'Un instant…'); T('tu-barre').value = part; };
    progres(0);
    let b;
    try { b = await obtenir(p, part => { if (moi === demande) progres(part); }, moi.signal); }
    catch (e) {
      if (moi !== demande) return; // annulé, ou une autre vidéo a été demandée
      demande = null;
      if (e.name !== 'AbortError') partie(p, (navigator.onLine === false ? '📶 Pas de connexion : ' : '⚠ La vidéo n\'arrive pas. ') + (navigator.onLine === false ? 'cette vidéo n\'est pas encore sur ton appareil. ' : 'Vérifie ta connexion, puis réessaie. ') + 'Les étapes sont écrites ci-dessous.');
      return;
    }
    if (moi !== demande || !d.open || d.dataset.etat !== 'film') return; // on a quitté la vidéo pendant le téléchargement
    demande = null;
    d.classList.remove('attend');
    const v = T('tu-video');
    film = URL.createObjectURL(b);
    v.src = film;
    v.play().catch(() => {}); // si le navigateur refuse de la lancer tout seul, le bouton ▶ de la vidéo est là
  }
  function arreter() {
    if (!d) return;
    const v = T('tu-video');
    v.pause();
    if (film) { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(film); film = null; }
    d.classList.remove('attend');
  }
  function quitterFilm() {
    if (demande && !toutGarder) { const x = demande; demande = null; x.abort(); }
    suite = false;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    partie(courante);
  }
  function finie() {
    const p = courante;
    ecrire('tuto-vues', [...new Set([...lire('tuto-vues', []), p.n])].sort((a, b) => a - b));
    if (suite && PARTIES[p.n]) return regarder(PARTIES[p.n]);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    const fini = suite;
    suite = false;
    if (fini) accueil(); else partie(p, '✓ Vidéo vue. À toi d\'essayer !');
  }

  // ---------- Tout garder, tout effacer ----------
  async function garderTout() {
    const restent = PARTIES.filter(p => !gardees.has(p.n)), moi = demande = new AbortController();
    let faites = 0, souci = '';
    toutGarder = true;
    dessinerListe();
    for (const p of restent) {
      const dire = part => { if (d.dataset.etat === 'liste') T('tu-etat').textContent = 'Téléchargement : vidéo ' + (faites + 1) + ' sur ' + restent.length + ' (' + Math.round(part * 100) + ' %)…'; };
      dire(0);
      try { await obtenir(p, dire, moi.signal); } catch (e) { souci = e.name === 'AbortError' ? '' : 'La connexion s\'est arrêtée. '; break; }
      if (!gardees.has(p.n)) { souci = 'Il n\'y a plus assez de place sur cet appareil. '; break; }
      faites++;
      if (d.dataset.etat === 'liste') dessinerListe();
    }
    toutGarder = false;
    if (moi === demande) demande = null;
    if (d.dataset.etat === 'liste') { dessinerListe(); if (souci) T('tu-etat').textContent = souci + T('tu-etat').textContent; }
  }
  async function effacer() {
    if (!confirm('Effacer les vidéos du tuto gardées sur cet appareil ?\n\nTu pourras les télécharger à nouveau. Tes points et tes projets ne changent pas.')) return;
    try { await caches.delete(COPIE); } catch (e) {}
    gardees = new Set();
    dessinerListe();
  }

  // ---------- Ouvrir et fermer ----------
  async function ouvrir(n) {
    if (!d) fabriquer();
    if (d.open) return;
    ecrire('tuto-annonce', 1);
    if (n) partie(PARTIES[n - 1]); else accueil();
    if (d.showModal) d.showModal(); else { d.setAttribute('open', ''); d.classList.add('sans-modal'); } // un très vieux navigateur
    await lireGardees();
    if (!d.open) return;
    if (d.dataset.etat === 'liste') dessinerListe(); else if (d.dataset.etat === 'partie') partie(courante, T('tu-message').textContent);
  }
  function fermer() {
    if (d.close) d.close(); else { d.removeAttribute('open'); arreter(); }
  }

  // ---------- Les boutons ----------
  $('cp-tuto').onclick = () => ouvrir();
  const ControleTuto = L.Control.extend({
    options: {position: 'topright'},
    onAdd() {
      const div = L.DomUtil.create('div', 'leaflet-bar controle-import');
      div.innerHTML = '<a href="#" id="btn-tuto" title="Tuto : apprendre à se servir d’IGTMAPSIG, en vidéos" role="button">🎬</a>';
      L.DomEvent.disableClickPropagation(div);
      return div;
    }
  });
  new ControleTuto().addTo(map);
  $('btn-tuto').onclick = e => { e.preventDefault(); map.closePopup(); ouvrir(); };
  AIDES.forEach(([ou, n]) => {
    const titre = document.querySelector(ou);
    if (!titre) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tu-aide';
    b.textContent = '🎬';
    b.title = 'Voir la vidéo : ' + PARTIES[n - 1].titre;
    b.setAttribute('aria-label', b.title);
    b.onclick = e => { e.stopPropagation(); ouvrir(n); };
    if (titre.id === 'ta-nom') titre.after(b); else titre.append(b); // le titre du tableau change (« Graphiques ») : le bouton reste à côté
  });

  const OCCUPEE = ['compte', 'projets', 'questions', 'table', 'recherche', 'thematique', 'miseenpage', 'export', 'rapport', 'fiche', 'horsligne', 'admin', 'pro', 'revision', 'comparaison', 'dessin', 'parcours', 'guide', 'deplacer', 'analyse', 'bulle', 'couches'];
  // Un message montré une seule fois sur cet appareil, quand la carte est ouverte et que rien d'autre ne s'affiche
  function direUneFois(cle, texte) {
    if (lire(cle, 0)) return;
    const attente = setInterval(() => {
      if (lire(cle, 0)) return clearInterval(attente);
      const c = document.body.classList;
      if (document.hidden || (d && d.open) || c.contains('verrou') || $('annonce').classList.contains('visible') || $('form').style.display === 'block' || OCCUPEE.some(x => c.contains(x))) return;
      clearInterval(attente);
      ecrire(cle, 1);
      annoncer(texte);
    }, 8000);
  }
  // Une nouveauté à la fois : la suivante sera dite à une prochaine ouverture
  const NOUVEAU = [['tuto-annonce', '🎬 Nouveau : de petites vidéos t\'apprennent à te servir d’IGTMAPSIG. Touche 🎬, à droite de la carte.'],
    ['fiche-annonce', '📄 Nouveau : la fiche d\'une région, en PDF, pour tes exposés. Touche 🖨, à droite de la carte.'],
    ['guide-annonce', '🧭 Nouveau : une flèche et la distance te guident jusqu\'à un point. Touche le point, puis « Me guider ici ».']].find(([cle]) => !lire(cle, 0));
  if (NOUVEAU) direUneFois(...NOUVEAU);

  return {ouvrir, fermer: () => d && d.open && fermer(), PARTIES, adresse,
    etat: () => ({ouvert: Boolean(d && d.open), etat: d && d.dataset.etat, partie: courante && courante.n, gardees: [...gardees].sort((a, b) => a - b), suite, film: Boolean(film)})};
})();
