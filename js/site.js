// L'onglet « Site officiel » de l'administration (version 3.19) : les textes, les fonctionnalités, les versions, les accès,
// les coordonnées et les messages du site officiel d'IGTMAPSIG. Version 3.34 : rendre le site public, ou le remettre en privé.
// La base vérifie tout elle-même (rôle administrateur ET double authentification) : cet onglet montre et envoie, rien de plus.
// Tout le texte vient de la base (écrit par des gens) : il est toujours mis en texte, jamais en HTML.
// Les photos sont réduites (1600 pixels au plus) et réenregistrées avant l'envoi : leur position GPS cachée disparaît.
// A besoin de admin.js, qui lui donne ses outils (el, bouton, dire, client) et l'affiche dans son onglet.
const SiteAdmin = (() => {
  const SECTIONS = {accueil: 'Accueil', presentation: 'Présentation', education: 'Éducation nationale', pourquoi: 'Pourquoi IGTMAPSIG',
    fonctionnement: 'Comment ça marche', telechargement: 'Télécharger', createur: 'Créateur', contact: 'Contact', pied: 'Pied de page'};
  const GROUPES = {disponible: 'Disponibles', en_developpement: 'En développement', envisagee: 'Envisagées'};
  const PLATEFORMES = {android: 'Android', windows: 'Windows', iphone: 'iPhone et iPad'};
  const ETATS_V = {en_essai: '🧪 en essai', validee: '✅ validée', retiree: '⛔ retirée'};
  const SOUS = [['textes', '📝 Textes'], ['fonctionnalites', '🧩 Fonctionnalités'], ['versions', '📦 Versions'], ['acces', '🔑 Accès'],
    ['contact', '☎️ Coordonnées'], ['messages', '✉️ Messages']];
  const PHOTO_MAX = 1600;
  const ADRESSE = 'https://serikevin07-glitch.github.io/', PHRASE = 'RENDRE LE SITE PUBLIC'; // la phrase est vérifiée par la base
  const AVANT = [['artci', 'La démarche ARTCI est faite (les données personnelles des comptes).'], ['images', 'Les images du site sont à moi, ou j\'ai un accord écrit.'],
    ['chef', 'Le Chef de département est au courant.'], ['relu', 'J\'ai relu tout le site comme un visiteur.']];
  let donnees = null, erreur = '', sous = 'textes', edition = null, photo = null, O = null, zoneActuelle = null;
  let ouverture = null, resultat = '', consigne = null; // version 3.34 : le panneau ouvert, ce qui vient d'être fait, et « noindex » (null : on ne sait pas)

  // ---------- Lire la base ----------
  async function charger(client) {
    const lire = q => q.then(r => { if (r.error) throw r.error; return r.data; });
    resultat = '';
    try {
      const [sections, fonctionnalites, versions, acces, contact, messages, pub] = await Promise.all([
        lire(client.from('site_sections').select('*').order('ordre')),
        lire(client.from('site_fonctionnalites').select('*').order('ordre')),
        lire(client.from('site_versions').select('*').order('created_at', {ascending: false})),
        lire(client.from('site_acces').select('*').order('debut', {ascending: false})),
        lire(client.from('site_contact').select('*')),
        lire(client.from('site_messages').select('*').order('created_at', {ascending: false}).limit(200)),
        lire(client.rpc('site_visibilite'))
      ]);
      donnees = {sections: sections || [], fonctionnalites: fonctionnalites || [], versions: versions || [], acces: acces || [],
        contact: (contact || [])[0] || null, messages: messages || [], public: pub === true};
      erreur = '';
      lireConsigne();
    } catch (e) {
      donnees = null;
      erreur = /PGRST20[25]|does not exist|Could not find/i.test((e.code || '') + ' ' + (e.message || ''))
        ? 'La base du site n\'est pas encore installée (migration 005).' : (e.message || String(e));
    }
  }
  const nonLus = () => (donnees ? donnees.messages.filter(m => !m.lu_le).length : 0);

  // Les messages d'erreur de la base, en mots simples
  function enClair(error) {
    const t = (error.code || '') + ' ' + (error.message || '');
    if (/42501|row-level security|permission denied/i.test(t)) return 'Refusé par la base : reconnecte-toi à l\'administration avec la double authentification.';
    if (/22023/.test(t)) return error.message; // la phrase du site public : le message de la base, déjà en français
    if (/Failed to fetch|NetworkError|Load failed|network/i.test(t)) return 'La base n\'a pas répondu : vérifie ta connexion, puis réessaie.';
    if (/23505/.test(t)) return /site_acces/.test(t) ? 'Cette adresse a déjà un accès : change sa date de fin ou supprime-le d\'abord.'
      : /site_versions/.test(t) ? 'Ce numéro de version existe déjà pour cette plateforme.' : 'Cette valeur existe déjà.';
    if (/23514/.test(t) && /espace « site »/.test(error.message || '')) return error.message; // le message de la base, déjà en français
    if (/23514|22001|check constraint/i.test(t)) return 'Une valeur n\'est pas acceptée (trop longue, trop courte ou mal écrite).';
    return error.message || String(error);
  }
  async function agir(promesse, ok) {
    O.dire('Enregistrement…');
    const r = await promesse;
    if (r && r.error) { O.dire('⚠ ' + enClair(r.error)); return false; }
    await recharger();
    O.dire(ok);
    return true;
  }
  async function recharger() {
    await charger(O.client());
    O.majPastille();
    if (zoneActuelle && zoneActuelle.isConnected) dessiner(zoneActuelle, O);
  }

  // ---------- L'onglet ----------
  function dessiner(zone, outils) {
    O = outils; zoneActuelle = zone;
    const {el, bouton} = O;
    zone.textContent = '';
    if (!donnees) {
      zone.appendChild(el('p', erreur || 'Chargement du site…', 'ad-vide'));
      if (erreur) zone.appendChild(bouton('🔄 Réessayer', () => { O.dire('Chargement…'); recharger().then(() => O.dire('')); }));
      return;
    }
    zone.appendChild(visibilite());
    montrerConsigne();
    const voir = el('div', null, 'si-voir');
    voir.appendChild(bouton('👁 Voir comme un visiteur', () => apercu(false)));
    voir.appendChild(bouton('📝 Voir tout, brouillons compris', () => apercu(true)));
    zone.appendChild(voir);
    const barre = el('div', null, 'si-onglets');
    barre.id = 'si-onglets';
    for (const [id, nom] of SOUS) {
      const b = bouton(nom + (id === 'messages' && nonLus() ? ' (' + nonLus() + ')' : ''), () => { sous = id; edition = null; photo = null; dessiner(zone, O); });
      b.dataset.sous = id;
      b.classList.toggle('actif', sous === id);
      barre.appendChild(b);
    }
    zone.appendChild(barre);
    const corps = el('div', null, 'si-corps');
    zone.appendChild(corps);
    ({textes: dessinerTextes, fonctionnalites: dessinerFonctionnalites, versions: dessinerVersions, acces: dessinerAcces,
      contact: dessinerContact, messages: dessinerMessages})[sous](corps);
  }

  // ---------- Public ou privé (version 3.34) ----------
  // La base garde ce réglage, et ne le change que pour l'administrateur, avec la double authentification et la phrase exacte.
  // Ici, on montre ce que les visiteurs verront, ce qu'il faut corriger avant, et l'état que la base vient de donner.
  const quiVerra = () => donnees.public ? 'Tout le monde le verra.' : 'Les personnes autorisées le verront.';
  const compter = (n, un, plusieurs) => n + ' ' + (n > 1 ? plusieurs || un + 's' : un);
  const fr = t => t.replace(/« /g, '«\u00a0').replace(/ ([»:;!?])/g, '\u00a0$1'); // ces espaces-là ne se coupent pas en fin de ligne
  const elFr = (tag, texte, classe) => O.el(tag, texte == null ? texte : fr(texte), classe);
  function visibilite() {
    const {bouton} = O, el = elFr, pub = donnees.public;
    const d = el('div', null, 'si-visibilite' + (pub ? ' si-public' : ''));
    d.id = 'si-visibilite';
    d.appendChild(el('p', pub ? '🌍 Le site est public : tout le monde voit les textes validés.'
      : '🔒 Le site est privé : seules les personnes autorisées verront les textes validés.', 'si-etat'));
    const r = el('p', resultat, 'si-resultat' + (/^⚠/.test(resultat) ? ' si-rate' : ''));
    r.setAttribute('role', 'status');
    const g = el('small', '', 'cp-explication');
    g.id = 'si-google';
    d.append(r, g);
    if (pub) aCorriger(d, 'À corriger : les visiteurs le lisent');
    const actions = el('div', null, 'si-actions');
    if (!pub && !ouverture) actions.appendChild(bouton('🌍 Rendre le site public…', () => { ouverture = {coches: new Set(), phrase: ''}; resultat = ''; redessiner('si-visibilite'); }));
    const lien = el('a', '↗ Ouvrir le site', 'si-lien');
    lien.href = ADRESSE; lien.target = '_blank'; lien.rel = 'noopener';
    actions.appendChild(lien);
    if (pub) {
      actions.appendChild(bouton('📋 Copier l\'adresse', async () => {
        try { await navigator.clipboard.writeText(ADRESSE); r.textContent = '✓ Adresse copiée : tu peux la coller où tu veux.'; } catch (e) { prompt('L\'adresse du site :', ADRESSE); }
      }));
      actions.appendChild(bouton('🔒 Remettre le site en privé', e => confirm('Remettre le site en privé ? Les visiteurs ne verront plus rien, tout de suite.') && changer(false, e.target)));
    }
    d.appendChild(actions);
    if (!pub && ouverture) d.appendChild(panneauOuverture());
    return d;
  }
  function redessiner(id) { dessiner(zoneActuelle, O); montrer(id); }
  // Amener une partie en haut du panneau, sans faire bouger la carte derrière
  function montrer(id) {
    const e = document.getElementById(id), p = e && e.closest('#panneau-admin');
    if (p) p.scrollTop += e.getBoundingClientRect().top - p.getBoundingClientRect().top - 12;
  }
  function panneauOuverture() {
    const {bouton} = O, el = elFr;
    const d = el('div', null, 'si-ouverture');
    const liste = (titre, lignes) => { d.appendChild(el('p', titre, 'si-groupe')); const ul = el('ul'); for (const l of lignes) ul.appendChild(el('li', l)); d.appendChild(ul); };
    d.appendChild(el('p', 'Rien n\'est encore ouvert : le site devient public seulement quand tu appuies sur le bouton vert, tout en bas.', 'si-info'));
    const textes = donnees.sections.filter(s => s.etat === 'valide'), images = textes.filter(s => s.image).length, brouillons = donnees.sections.length - textes.length;
    const fichiers = donnees.versions.filter(v => v.etat === 'validee' && v.fichier);
    liste('👀 Tout le monde verra', [compter(textes.length, 'texte validé', 'textes validés') + ', ' + compter(donnees.fonctionnalites.filter(x => x.valide).length, 'fonctionnalité') + ', ' + compter(images, 'image'),
      fichiers.length ? compter(fichiers.length, 'fichier') + ' à télécharger : ' + fichiers.map(v => (PLATEFORMES[v.plateforme] || v.plateforme) + ' ' + v.numero).join(', ') : 'aucun fichier à télécharger']);
    liste('🔒 Personne ne verra', ['ton numéro et ton e-mail de l\'onglet « Coordonnées »', 'les messages reçus et la liste des accès' + (brouillons ? ', et ' + compter(brouillons, 'texte en brouillon', 'textes en brouillon') : ''),
      'les comptes, les projets et les relevés de l\'application']);
    aCorriger(d, 'À corriger avant');
    d.appendChild(el('p', '☑ Coche ce qui est fait', 'si-groupe'));
    for (const [cle, texte] of AVANT) {
      const l = el('label', null, 'si-coche'), c = el('input');
      c.type = 'checkbox'; c.id = 'si-coche-' + cle; c.checked = ouverture.coches.has(cle);
      c.onchange = () => { if (c.checked) ouverture.coches.add(cle); else ouverture.coches.delete(cle); maj(); };
      l.append(c, el('span', texte));
      d.appendChild(l);
      if (cle === 'relu') d.appendChild(bouton('👁 Voir comme un visiteur', () => apercu(false), 'ad-petit'));
    }
    const l = el('label', 'Écris ici : ' + PHRASE, 'si-champ'), phrase = el('input');
    phrase.id = 'si-phrase'; phrase.value = ouverture.phrase; phrase.maxLength = 40; phrase.autocomplete = 'off'; phrase.spellcheck = false;
    phrase.setAttribute('autocapitalize', 'characters');
    phrase.oninput = () => { ouverture.phrase = phrase.value; maj(); };
    l.appendChild(phrase);
    d.appendChild(l);
    // La phrase compte, pas la façon de la taper ou de la dicter (minuscules, espace ou point en trop) : la base reçoit la phrase exacte
    const juste = () => ouverture.phrase.trim().replace(/\s+/g, ' ').replace(/ ?[.!]$/, '').toUpperCase() === PHRASE;
    const ouvrir = bouton('🌍 Rendre le site public', e => changer(true, e.target), 'si-ouvrir');
    ouvrir.id = 'si-ouvrir';
    const manque = el('small', '', 'cp-explication');
    manque.id = 'si-manque';
    function maj() {
      const n = AVANT.length - ouverture.coches.size, m = [n ? compter(n, 'case') + ' à cocher' : '', juste() ? '' : 'la phrase'].filter(Boolean);
      ouvrir.disabled = m.length > 0;
      const reste = corrections().length;
      manque.textContent = fr(m.length ? 'Il manque : ' + m.join(' et ') + '.' : (reste ? 'Il reste ' + compter(reste, 'point') + ' à revoir, plus haut. ' : 'Tout est prêt. ')
        + 'Tu pourras remettre le site en privé à tout moment, d\'un seul bouton.');
    }
    maj();
    d.append(ouvrir, bouton('Annuler', () => { ouverture = null; redessiner('si-visibilite'); }, 'cp-lien'), manque);
    return d;
  }
  async function changer(rendrePublic, b) {
    b.disabled = true;
    const r = document.querySelector('#si-visibilite .si-resultat');
    if (r) r.textContent = rendrePublic ? '⏳ Ouverture du site…' : '⏳ Fermeture du site…';
    const {error} = await O.client().rpc('site_changer_visibilite', rendrePublic ? {rendre_public: true, confirmation: PHRASE} : {rendre_public: false});
    // Ce qui s'affiche ensuite est toujours ce que la base vient de répondre, jamais ce qu'on espérait
    await recharger();
    const fait = donnees && donnees.public === rendrePublic;
    resultat = !donnees ? '' : fait ? (rendrePublic ? '✓ C\'est fait : tout le monde peut lire le site.' : '✓ C\'est fait : les visiteurs ne voient plus rien.')
      : '⚠ Rien n\'a changé. ' + (error ? enClair(error) : 'Réessaie.');
    if (fait) ouverture = null;
    if (zoneActuelle && zoneActuelle.isConnected) redessiner('si-visibilite');
  }
  // Ce qui serait faux pour un visiteur : le formulaire et les coordonnées ne sont que pour les personnes autorisées
  function corrections() {
    const r = [], valides = donnees.sections.filter(s => s.etat === 'valide'), prive = /site[^.\n]{0,25}privé/i;
    for (const s of valides) {
      const t = [s.titre, s.sous_titre, s.contenu].filter(Boolean).join('\n'), nom = '« ' + (SECTIONS[s.cle] || s.cle) + ' »', corriger = () => corrigerTexte(s);
      if (s.cle === 'contact' ? /formulaire/i.test(t) : /formulaire[^.\n]{0,60}contact|contact[^.\n]{0,60}formulaire/i.test(t)) r.push([nom + ' parle du formulaire de contact : un visiteur ne l\'a pas.', corriger]);
      else if (s.cle === 'contact' && !/[^@\s]+@[^@\s]+\.[^@\s]+/.test(t)) r.push([nom + ' ne donne aucune adresse e-mail.', corriger]);
      if (prive.test(t)) r.push([nom + ' dit que le site est privé.', corriger]);
      if (/\+?\d(?:[ .()-]?\d){7,}/.test(t)) r.push([nom + ' contient un numéro : tout le monde le verra. Si tu le veux, laisse-le.', corriger]);
    }
    if (!valides.some(s => s.cle === 'contact')) r.push(['« Contact » n\'est pas validé : un visiteur ne saura pas comment t\'écrire.', () => corrigerTexte(donnees.sections.find(s => s.cle === 'contact'))]);
    for (const f of donnees.fonctionnalites) if (f.valide && prive.test(f.nom + ' ' + (f.description || ''))) r.push(['La fonctionnalité « ' + f.nom + ' » dit que le site est privé.', () => corrigerFonctionnalite(f)]);
    return r;
  }
  function aCorriger(d, titre) {
    const {bouton} = O, el = elFr, liste = corrections();
    if (!liste.length) return;
    d.appendChild(el('p', '⚠ ' + titre, 'si-groupe'));
    const ul = el('ul', null, 'si-corrections');
    for (const [texte, corriger] of liste) { const li = el('li', texte + ' '); li.appendChild(bouton('✏ Corriger', corriger, 'ad-petit')); ul.appendChild(li); }
    d.appendChild(ul);
  }
  function corrigerTexte(s) {
    if (!s) return;
    sous = 'textes'; photo = null;
    edition = {cle: s.cle, propose: proposer(s), retour: true};
    redessiner('si-edition');
  }
  // Une correction toute prête, quand la phrase d'aujourd'hui est reconnue. Rien n'est enregistré sans l'administrateur.
  function proposer(s) {
    const adresse = (donnees.contact || {}).email, t = s.contenu || '';
    const n = s.cle === 'contact' && adresse ? t.replace(/Les messages du formulaire arrivent dans l[’']administration du site\./, () => 'Écrivez à ' + adresse + '.')
      : s.cle === 'telechargement' ? t.replace(/, avec le formulaire de la partie « Contact »/, ', par e-mail (voir la partie « Contact »)') : t;
    return n === t ? null : n;
  }
  function corrigerFonctionnalite(f) {
    const nom = f.nom.replace(/\s*privé/i, '').trim();
    if (!nom || nom === f.nom) { sous = 'fonctionnalites'; return redessiner('si-onglets'); }
    if (confirm('Remplacer « ' + f.nom + ' » par « ' + nom + ' », dans « Disponibles » ?'))
      agir(O.client().from('site_fonctionnalites').update({nom, etat: 'disponible'}).eq('id', f.id), '✓ Modifiée.');
  }
  // Les moteurs de recherche : la page du site porte-t-elle encore la consigne « noindex » ? On la lit sur le site lui-même
  // (il est à la même adresse que l'application). La consigne s'enlève par une publication sur GitHub, pas par la base.
  async function lireConsigne() {
    try {
      const t = await fetch('/', {cache: 'no-store'}).then(r => (r.ok ? r.text() : ''));
      consigne = /id="acces"/.test(t) ? /<meta name="robots" content="[^"]*noindex/i.test(t) : null;
    } catch (e) { consigne = null; }
    montrerConsigne();
  }
  function montrerConsigne() {
    const e = document.getElementById('si-google');
    if (!e || !donnees) return;
    e.textContent = fr(consigne === null ? '' : donnees.public ? (consigne ? '🔎 Google ne le montre pas encore : il reste une petite publication à faire sur GitHub.' : '🔎 Google a le droit de le montrer (cela peut prendre quelques semaines).')
      : consigne ? '' : '⚠ Le site est privé, mais sa page n\'écarte plus Google (la consigne « noindex » manque).');
    e.hidden = !e.textContent;
  }

  // ---------- Les textes des sections ----------
  function dessinerTextes(z) {
    const {el, bouton} = O;
    z.appendChild(el('small', 'Un texte en brouillon reste dans l\'administration. Validé, il devient visible pour ' + (donnees.public ? 'tout le monde' : 'les personnes autorisées') + '.', 'cp-explication'));
    const ul = el('ul', null, 'si-liste');
    for (const s of donnees.sections) {
      const li = el('li');
      li.dataset.cle = s.cle;
      li.appendChild(el('b', SECTIONS[s.cle] || s.cle));
      li.appendChild(el('span', ' — ' + (s.etat === 'valide' ? '✅ validé' : '✏️ brouillon') + (s.image ? ' · 🖼 photo' : ''), 'si-info'));
      if (!(edition && edition.cle === s.cle)) li.appendChild(bouton('✏ Modifier', () => { edition = {cle: s.cle}; photo = null; dessiner(zoneActuelle, O); }, 'ad-petit'));
      ul.appendChild(li);
      if (edition && edition.cle === s.cle) ul.appendChild(formulaireSection(s));
    }
    z.appendChild(ul);
  }
  function champ(etiquette, valeur, max, long) {
    const {el} = O;
    const l = el('label', etiquette, 'si-champ');
    const c = el(long ? 'textarea' : 'input');
    if (long) c.rows = 10;
    c.maxLength = max;
    c.value = valeur || '';
    l.appendChild(c);
    return [l, c];
  }
  function formulaireSection(s) {
    const {el, bouton} = O;
    const f = el('li', null, 'si-formulaire');
    f.id = 'si-edition';
    if (edition.propose) f.appendChild(el('p', '✏ La correction est déjà écrite dans le texte, plus bas : relis-la, puis touche « 💾 Enregistrer ».', 'si-conseil'));
    const [lt, titre] = champ('Titre', s.titre, 120);
    const [ls, sousTitre] = champ('Sous-titre (facultatif)', s.sous_titre, 200);
    const [lc, contenu] = champ('Texte', edition.propose || s.contenu, 20000, true);
    titre.id = 'si-titre'; sousTitre.id = 'si-sous-titre'; contenu.id = 'si-contenu';
    f.append(lt, ls, lc, el('small', 'Une ligne vide sépare deux paragraphes. « ### » au début d\'une ligne fait un petit titre, « - » une ligne de liste.', 'cp-explication'));
    // La photo : choisie, réduite tout de suite, envoyée à l'enregistrement
    const zp = el('div', null, 'si-photo');
    const etatPhoto = el('small', photo ? '📷 Nouvelle photo prête : ' + photo.largeur + ' × ' + photo.hauteur + ' pixels, ' + taille(photo.blob.size)
      + ', sans position GPS.' : s.image ? '🖼 Photo actuelle : ' + s.image : 'Pas de photo.', 'cp-explication');
    etatPhoto.id = 'si-etat-photo';
    zp.appendChild(etatPhoto);
    const choix = el('input');
    choix.type = 'file'; choix.accept = 'image/jpeg,image/png,image/webp'; choix.id = 'si-fichier-photo';
    choix.setAttribute('aria-label', 'Choisir une photo');
    choix.onchange = async () => {
      if (!choix.files[0]) return;
      O.dire('Réduction de la photo…');
      try { photo = await reduirePhoto(choix.files[0]); photo.retirer = false; }
      catch (e) { photo = null; return O.dire('⚠ ' + (e.message || e)); }
      etatPhoto.textContent = '📷 Nouvelle photo prête : ' + photo.largeur + ' × ' + photo.hauteur + ' pixels, ' + taille(photo.blob.size) + ', sans position GPS.';
      O.dire('✓ Photo réduite. Elle sera envoyée quand tu enregistreras.');
    };
    zp.appendChild(choix);
    if (s.image) {
      zp.appendChild(bouton('👁 Voir la photo actuelle', () => ouvrirFichier(s.image)));
      zp.appendChild(bouton('🗑 Retirer la photo', () => { photo = {retirer: true}; etatPhoto.textContent = 'La photo sera retirée quand tu enregistreras.'; }));
    }
    f.appendChild(zp);
    const [lcr, credit] = champ('Crédit de la photo (par exemple « Image : IGT, avec autorisation »)', s.credit_image, 200);
    credit.id = 'si-credit';
    f.appendChild(lcr);
    const actions = el('div', null, 'si-actions');
    const enregistrer = etat => async () => {
      if (!titre.value.trim()) return O.dire('Écris d\'abord un titre.');
      if (etat === 'valide' && !confirm('Valider « ' + (SECTIONS[s.cle] || s.cle) + ' » ? ' + quiVerra())) return;
      const champs = {titre: titre.value.trim(), sous_titre: sousTitre.value.trim() || null, contenu: contenu.value.replace(/\r\n?/g, '\n'),
        credit_image: credit.value.trim() || null, etat};
      const ancienne = s.image;
      if (photo && photo.blob) {
        O.dire('Envoi de la photo…');
        const chemin = 'photos/' + s.cle + '-' + Date.now() + '.jpg';
        // envoyée en octets, avec son type : comme les autres fichiers de l'application
        const r = await O.client().storage.from('site').upload(chemin, new Uint8Array(await photo.blob.arrayBuffer()), {contentType: 'image/jpeg', upsert: false});
        if (r.error) return O.dire('⚠ La photo ne part pas : ' + enClair(r.error));
        champs.image = chemin;
      } else if (photo && photo.retirer) champs.image = null;
      const ok = await agir(O.client().from('site_sections').update(champs).eq('cle', s.cle),
        etat === 'valide' && s.etat !== 'valide' ? '✓ Texte validé. ' + quiVerra()
        : etat === 'brouillon' && s.etat === 'valide' ? '✓ Texte remis en brouillon : il n\'est plus visible.' : '✓ Texte enregistré.');
      if (!ok) return;
      if ('image' in champs && ancienne && ancienne !== champs.image) await O.client().storage.from('site').remove([ancienne]); // l'ancienne photo ne reste pas
      const retour = edition && edition.retour; // venu de « À corriger » : on y revient
      edition = null; photo = null;
      dessiner(zoneActuelle, O);
      if (retour) montrer('si-visibilite');
    };
    actions.appendChild(bouton('💾 Enregistrer', enregistrer(s.etat)));
    actions.appendChild(s.etat === 'valide' ? bouton('↩ Remettre en brouillon', enregistrer('brouillon')) : bouton('✅ Enregistrer et valider', enregistrer('valide')));
    actions.appendChild(bouton('Annuler', () => { edition = null; photo = null; dessiner(zoneActuelle, O); }, 'cp-lien'));
    f.appendChild(actions);
    return f;
  }

  // ---------- Les fonctionnalités ----------
  function dessinerFonctionnalites(z) {
    const {el, bouton} = O;
    z.appendChild(el('small', 'N\'écris que ce qui est vrai : « disponible » seulement pour ce qui marche déjà dans l\'application.', 'cp-explication'));
    for (const [g, nom] of Object.entries(GROUPES)) {
      z.appendChild(el('p', nom, 'si-groupe'));
      const ul = el('ul', null, 'si-liste');
      for (const x of donnees.fonctionnalites.filter(y => y.etat === g)) {
        const li = el('li');
        li.appendChild(el('span', x.nom + (x.description ? ' — ' + x.description : '')));
        li.appendChild(el('span', ' ' + (x.valide ? '✅ validée' : '✏️ brouillon'), 'si-info'));
        const actions = el('span', null, 'ad-actions');
        actions.appendChild(x.valide ? bouton('↩ Brouillon', () => agir(O.client().from('site_fonctionnalites').update({valide: false}).eq('id', x.id), '✓ Remise en brouillon.'), 'ad-petit')
          : bouton('✅ Valider', () => agir(O.client().from('site_fonctionnalites').update({valide: true}).eq('id', x.id), '✓ Fonctionnalité validée.'), 'ad-petit'));
        const etat = el('select');
        etat.setAttribute('aria-label', 'État de « ' + x.nom + ' »');
        for (const [v, t] of Object.entries(GROUPES)) { const o = el('option', t); o.value = v; o.selected = v === x.etat; etat.appendChild(o); }
        etat.onchange = () => agir(O.client().from('site_fonctionnalites').update({etat: etat.value}).eq('id', x.id), '✓ Déplacée dans « ' + GROUPES[etat.value] + ' ».');
        actions.appendChild(etat);
        actions.appendChild(bouton('✏', () => {
          const nomN = prompt('Nom :', x.nom);
          if (nomN === null || !nomN.trim()) return;
          const desc = prompt('Description (facultative) :', x.description || '');
          if (desc === null) return;
          agir(O.client().from('site_fonctionnalites').update({nom: nomN.trim(), description: desc.trim()}).eq('id', x.id), '✓ Modifiée.');
        }, 'ad-petit'));
        actions.appendChild(bouton('🗑', () => confirm('Supprimer « ' + x.nom + ' » ?')
          && agir(O.client().from('site_fonctionnalites').delete().eq('id', x.id), '✓ Supprimée.'), 'ad-petit'));
        li.appendChild(actions);
        ul.appendChild(li);
      }
      if (!ul.children.length) ul.appendChild(el('li', 'Aucune.', 'ad-vide'));
      z.appendChild(ul);
    }
    z.appendChild(bouton('＋ Fonctionnalité', () => {
      const nom = (prompt('Nom de la nouvelle fonctionnalité :') || '').trim();
      if (!nom) return;
      const ordre = Math.max(0, ...donnees.fonctionnalites.map(x => x.ordre || 0)) + 1;
      agir(O.client().from('site_fonctionnalites').insert({nom, etat: 'envisagee', ordre}), '✓ Ajoutée dans « Envisagées », en brouillon.');
    }));
  }

  // ---------- Les versions à télécharger ----------
  function dessinerVersions(z) {
    const {el, bouton} = O;
    z.appendChild(el('small', 'Un bouton de téléchargement n\'apparaît que pour une version validée, avec son vrai fichier. '
      + 'Pas de fichier pour l\'iPhone : il passe par « Sur l\'écran d\'accueil ».', 'cp-explication'));
    const ul = el('ul', null, 'si-liste');
    for (const v of donnees.versions) {
      const li = el('li');
      li.appendChild(el('b', (PLATEFORMES[v.plateforme] || v.plateforme) + ' ' + v.numero));
      li.appendChild(el('span', ' — ' + (ETATS_V[v.etat] || v.etat) + (v.taille ? ' · ' + taille(v.taille) : '')
        + (v.empreinte ? ' · empreinte ' + v.empreinte.slice(0, 12) + '…' : '') + (v.notes ? ' · ' + v.notes : ''), 'si-info'));
      const actions = el('span', null, 'ad-actions');
      if (v.fichier) actions.appendChild(bouton('⬇ Fichier', () => ouvrirFichier(v.fichier, true), 'ad-petit'));
      if (v.etat !== 'validee') actions.appendChild(bouton('✅ Valider', () => confirm('Valider ' + (PLATEFORMES[v.plateforme] || '') + ' ' + v.numero
        + ' ? Son bouton de téléchargement apparaîtra pour ' + (donnees.public ? 'tout le monde.' : 'les personnes autorisées.'))
        && agir(O.client().from('site_versions').update({etat: 'validee'}).eq('id', v.id), '✓ Version validée.'), 'ad-petit'));
      if (v.etat === 'validee') actions.appendChild(bouton('⛔ Retirer', () => confirm('Retirer cette version ? Son bouton disparaîtra.')
        && agir(O.client().from('site_versions').update({etat: 'retiree'}).eq('id', v.id), '✓ Version retirée.'), 'ad-petit'));
      if (v.etat !== 'validee') actions.appendChild(bouton('🗑', async () => {
        if (!confirm('Supprimer ' + (PLATEFORMES[v.plateforme] || '') + ' ' + v.numero + (v.fichier ? ' et son fichier' : '') + ' ?')) return;
        if (await agir(O.client().from('site_versions').delete().eq('id', v.id), '✓ Version supprimée.') && v.fichier)
          await O.client().storage.from('site').remove([v.fichier]);
      }, 'ad-petit'));
      li.appendChild(actions);
      ul.appendChild(li);
    }
    if (!donnees.versions.length) ul.appendChild(el('li', 'Aucune version pour l\'instant.', 'ad-vide'));
    z.appendChild(ul);
    // Ajouter une version : le fichier part dans l'espace « site » avec son empreinte SHA-256, en essai
    z.appendChild(el('p', '＋ Ajouter une version', 'si-groupe'));
    const f = el('div', null, 'si-formulaire');
    const plateforme = el('select');
    plateforme.id = 'si-plateforme'; plateforme.setAttribute('aria-label', 'Plateforme');
    for (const [v, t] of Object.entries(PLATEFORMES)) { const o = el('option', t); o.value = v; plateforme.appendChild(o); }
    const [ln, numero] = champ('Numéro (par exemple 3.19.0)', '', 20);
    numero.id = 'si-numero';
    const fichier = el('input');
    fichier.type = 'file'; fichier.id = 'si-fichier-version'; fichier.accept = '.apk,.msix,.msixbundle,.appx,.appxbundle';
    fichier.setAttribute('aria-label', 'Fichier d\'installation');
    const [lno, notes] = champ('Remarque (facultative)', '', 300);
    notes.id = 'si-notes';
    plateforme.onchange = () => { fichier.hidden = plateforme.value === 'iphone'; };
    f.append(plateforme, ln, fichier, lno);
    f.appendChild(bouton('📤 Ajouter, en essai', async () => {
      const num = numero.value.trim();
      if (!/^\d+(\.\d+){1,3}$/.test(num)) return O.dire('Écris un numéro comme 3.19.0.');
      if (donnees.versions.some(v => v.plateforme === plateforme.value && v.numero === num)) return O.dire('Ce numéro de version existe déjà pour cette plateforme.');
      const ligne = {plateforme: plateforme.value, numero: num, notes: notes.value.trim() || null, etat: 'en_essai'};
      if (plateforme.value !== 'iphone') {
        const x = fichier.files[0];
        if (!x) return O.dire('Choisis d\'abord le fichier d\'installation.');
        if (x.size > 50 * 1024 * 1024) return O.dire('⚠ Ce fichier dépasse 50 Mo, la limite de ton espace gratuit.');
        O.dire('Calcul de l\'empreinte…');
        const tampon = await x.arrayBuffer();
        ligne.empreinte = await empreinte(tampon);
        ligne.taille = x.size;
        ligne.fichier = 'installation/' + plateforme.value + '-' + num + '-' + nomPropre(x.name);
        O.dire('Envoi du fichier (' + taille(x.size) + ')…');
        const r = await O.client().storage.from('site').upload(ligne.fichier, new Uint8Array(tampon), {contentType: x.type || 'application/octet-stream', upsert: false});
        if (r.error) return O.dire('⚠ Le fichier ne part pas : ' + enClair(r.error));
      }
      if (!(await agir(O.client().from('site_versions').insert(ligne), '✓ Version ajoutée, en essai.')) && ligne.fichier)
        await O.client().storage.from('site').remove([ligne.fichier]); // la ligne est refusée : le fichier ne reste pas seul
    }));
    z.appendChild(f);
  }

  // ---------- Les accès au site ----------
  function dessinerAcces(z) {
    const {el, bouton} = O;
    z.appendChild(el('small', donnees.public ? 'Le site est public : tout le monde le lit. Ces adresses, une fois connectées, voient en plus tes coordonnées et le formulaire de contact.'
      : 'Seules ces adresses (et toi, avec la double authentification) verront le site privé, entre la date de début et la date de fin. '
      + 'Connaître l\'adresse du site ne suffit pas.', 'cp-explication'));
    const ul = el('ul', null, 'si-liste');
    const maintenant = Date.now();
    for (const a of donnees.acces) {
      const debut = Date.parse(a.debut), fin = Date.parse(a.fin);
      const etat = maintenant < debut ? '⏳ à venir' : maintenant >= fin ? '⚪ terminé' : '🟢 actif';
      const li = el('li');
      li.appendChild(el('b', a.email));
      li.appendChild(el('span', (a.nom ? ' (' + a.nom + ')' : '') + ' — ' + etat + ' — du ' + jour(a.debut) + ' au ' + jour(a.fin), 'si-info'));
      const actions = el('span', null, 'ad-actions');
      if (etat === '🟢 actif') actions.appendChild(bouton('⛔ Fermer maintenant', () => confirm('Fermer l\'accès de ' + a.email + ' maintenant ?')
        && agir(O.client().from('site_acces').update({fin: new Date().toISOString()}).eq('id', a.id), '✓ Accès fermé.'), 'ad-petit'));
      const finN = el('input');
      finN.type = 'date'; finN.className = 'si-date'; finN.value = dateLocale(a.fin);
      finN.setAttribute('aria-label', 'Nouvelle date de fin pour ' + a.email);
      actions.appendChild(finN);
      actions.appendChild(bouton('📅 Changer la fin', () => {
        const f = finDeJour(finN.value);
        if (!f) return O.dire('Choisis une date de fin.');
        if (Date.parse(f) <= debut) return O.dire('La date de fin doit venir après la date de début.');
        agir(O.client().from('site_acces').update({fin: f}).eq('id', a.id), '✓ Nouvelle date de fin : ' + jour(f) + '.');
      }, 'ad-petit'));
      actions.appendChild(bouton('🗑', () => confirm('Supprimer l\'accès de ' + a.email + ' ?')
        && agir(O.client().from('site_acces').delete().eq('id', a.id), '✓ Accès supprimé.'), 'ad-petit'));
      li.appendChild(actions);
      ul.appendChild(li);
    }
    if (!donnees.acces.length) ul.appendChild(el('li', 'Personne pour l\'instant, à part toi.', 'ad-vide'));
    z.appendChild(ul);
    z.appendChild(el('p', '＋ Donner un accès', 'si-groupe'));
    const f = el('div', null, 'si-formulaire');
    const [le, email] = champ('Adresse e-mail', '', 254);
    email.type = 'email'; email.id = 'si-email';
    const [lnom, nom] = champ('Qui est-ce ? (par exemple « Chef de département »)', '', 120);
    nom.id = 'si-nom';
    const [ld, debutC] = champ('Début', dateLocale(new Date().toISOString()), 10);
    debutC.type = 'date'; debutC.id = 'si-debut';
    const [lf, finC] = champ('Fin', dateLocale(new Date(Date.now() + 30 * 864e5).toISOString()), 10);
    finC.type = 'date'; finC.id = 'si-fin';
    f.append(le, lnom, ld, lf);
    f.appendChild(bouton('🔑 Donner l\'accès', () => {
      const adresse = email.value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(adresse)) return O.dire('Écris une adresse e-mail valable.');
      const d = debutDeJour(debutC.value), fi = finDeJour(finC.value);
      if (!d || !fi) return O.dire('Choisis la date de début et la date de fin.');
      if (Date.parse(fi) <= Date.parse(d)) return O.dire('La date de fin doit venir après la date de début.');
      if (!confirm('Donner l\'accès au site à ' + adresse + ', du ' + jour(d) + ' au ' + jour(fi) + ' ?')) return;
      agir(O.client().from('site_acces').insert({email: adresse, nom: nom.value.trim() || null, debut: d, fin: fi}),
        '✓ Accès donné à ' + adresse + '. Sur le site, cette personne écrit son adresse, puis touche « Recevoir un code par e-mail ».');
    }));
    z.appendChild(f);
  }

  // ---------- Les coordonnées ----------
  function dessinerContact(z) {
    const {el, bouton} = O;
    const c = donnees.contact || {};
    z.appendChild(el('small', 'Visibles seulement par les personnes autorisées, même le jour où le site sera public. '
      + 'Ton numéro reste dans la base : il n\'est jamais dans le code du site.', 'cp-explication'));
    const [le, email] = champ('E-mail de contact', c.email, 254);
    email.type = 'email'; email.id = 'si-contact-email';
    const [lt, tel] = champ('Téléphone', c.telephone, 30);
    tel.type = 'tel'; tel.id = 'si-telephone'; tel.placeholder = 'Par exemple +225 07 00 00 00 00';
    z.append(le, lt);
    z.appendChild(bouton('💾 Enregistrer les coordonnées', () => {
      const adresse = email.value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(adresse)) return O.dire('Écris une adresse e-mail valable.');
      if (tel.value.trim() && !/^[+0-9 ().-]{6,30}$/.test(tel.value.trim())) return O.dire('Écris le numéro avec des chiffres (et + au début si besoin).');
      agir(O.client().from('site_contact').update({email: adresse, telephone: tel.value.trim() || null}).eq('id', true), '✓ Coordonnées enregistrées.');
    }));
  }

  // ---------- Les messages du formulaire ----------
  function dessinerMessages(z) {
    const {el, bouton} = O;
    const n = nonLus();
    z.appendChild(el('small', n ? n + (n > 1 ? ' messages non lus.' : ' message non lu.') : 'Tous les messages sont lus.', 'cp-explication'));
    if (n) z.appendChild(bouton('✓ Tout marquer lu', () => agir(O.client().from('site_messages').update({lu_le: new Date().toISOString()}).is('lu_le', null), '✓ Tout est lu.')));
    const ul = el('ul', null, 'si-liste si-messages');
    for (const m of donnees.messages) {
      const li = el('li', null, m.lu_le ? '' : 'si-non-lu');
      li.appendChild(el('b', (m.lu_le ? '' : '🔴 ') + m.nom));
      li.appendChild(el('span', ' <' + m.email + '> — ' + heure(m.created_at), 'si-info'));
      li.appendChild(el('p', m.message, 'si-texte-message'));
      const actions = el('span', null, 'ad-actions');
      if (!m.lu_le) actions.appendChild(bouton('✓ Lu', () => agir(O.client().from('site_messages').update({lu_le: new Date().toISOString()}).eq('id', m.id), '✓ Message marqué lu.'), 'ad-petit'));
      actions.appendChild(bouton('🗑', () => confirm('Supprimer le message de ' + m.nom + ' ?')
        && agir(O.client().from('site_messages').delete().eq('id', m.id), '✓ Message supprimé.'), 'ad-petit'));
      li.appendChild(actions);
      ul.appendChild(li);
    }
    if (!donnees.messages.length) ul.appendChild(el('li', 'Aucun message pour l\'instant.', 'ad-vide'));
    z.appendChild(ul);
  }

  // ---------- L'aperçu : le contenu du site, comme un visiteur le verra (ou tout, brouillons compris) ----------
  async function apercu(tout) {
    const {el, bouton} = O;
    let fond = document.getElementById('si-apercu');
    if (!fond) {
      fond = el('div');
      fond.id = 'si-apercu';
      fond.setAttribute('role', 'dialog');
      fond.setAttribute('aria-label', 'Aperçu du site officiel');
      document.body.appendChild(fond);
    }
    fond.textContent = '';
    fond.hidden = false;
    const tete = el('div', null, 'si-ap-tete');
    tete.appendChild(el('b', tout ? '📝 Aperçu : tout, brouillons compris' : '👁 Aperçu : comme un visiteur'));
    tete.appendChild(bouton(tout ? '👁 Comme un visiteur' : '📝 Tout voir', () => apercu(!tout)));
    tete.appendChild(bouton('✕ Fermer', () => { fond.hidden = true; fond.textContent = ''; }));
    fond.appendChild(tete);
    fond.appendChild(el('small', 'Le contenu tel qu\'il est dans la base' + (donnees.public ? '' : ' (le site est privé : aujourd\'hui, un visiteur sans accès ne voit rien)')
      + '. Pour la vraie mise en page, ouvre le site, connecte-toi, et touche « 👁 Voir comme un visiteur ».', 'si-ap-note'));
    const page = el('article', null, 'si-ap-page');
    fond.appendChild(page);
    const garde = s => tout || s.etat === 'valide';
    const sections = donnees.sections.filter(s => garde(s) && s.cle !== 'pied');
    if (!sections.length) page.appendChild(el('p', 'Aucun texte validé pour l\'instant : un visiteur ne verrait encore rien.', 'si-ap-vide'));
    for (const s of sections) {
      const sec = el('section', null, 'si-ap-section');
      sec.dataset.cle = s.cle;
      if (s.etat !== 'valide') sec.appendChild(el('span', 'BROUILLON', 'si-ap-brouillon'));
      if (s.sous_titre) sec.appendChild(el('small', s.sous_titre, 'si-ap-sur'));
      sec.appendChild(el(s.cle === 'accueil' ? 'h1' : 'h2', s.titre));
      if (s.image) {
        const fig = el('figure');
        const img = el('img');
        img.alt = s.titre;
        fig.appendChild(img);
        if (s.credit_image) fig.appendChild(el('figcaption', s.credit_image));
        sec.appendChild(fig);
        O.client().storage.from('site').createSignedUrl(s.image, 300).then(r => { if (r.data) img.src = r.data.signedUrl; });
      }
      sec.appendChild(rendreTexte(s.contenu));
      if (s.cle === 'fonctionnement') {
        for (const [g, nom] of Object.entries(GROUPES)) {
          const f = donnees.fonctionnalites.filter(x => x.etat === g && (tout || x.valide));
          if (!f.length) continue;
          sec.appendChild(el('h4', nom));
          const ul = el('ul');
          for (const x of f) ul.appendChild(el('li', x.nom + (x.description ? ' — ' + x.description : '') + (x.valide ? '' : ' (brouillon)')));
          sec.appendChild(ul);
        }
      }
      if (s.cle === 'telechargement') {
        const v = donnees.versions.filter(x => tout ? x.etat !== 'retiree' : x.etat === 'validee');
        for (const x of v) {
          const ligne = el('p', null, 'si-ap-version');
          ligne.appendChild(el('b', (PLATEFORMES[x.plateforme] || x.plateforme) + ' ' + x.numero + (x.etat === 'validee' ? '' : ' (' + (ETATS_V[x.etat] || x.etat) + ')') + ' '));
          if (x.fichier) ligne.appendChild(bouton('⬇ Télécharger (' + taille(x.taille) + ')', () => ouvrirFichier(x.fichier, true)));
          if (x.empreinte) ligne.appendChild(el('small', ' Empreinte SHA-256 : ' + x.empreinte));
          sec.appendChild(ligne);
        }
        if (!v.length) sec.appendChild(el('p', 'Aucun fichier validé à télécharger pour l\'instant.', 'si-ap-vide'));
      }
      if (s.cle === 'contact' && !tout) sec.appendChild(el('small', 'Ton e-mail, ton numéro et le formulaire ne s\'affichent que pour les personnes autorisées.', 'si-ap-note'));
      if (s.cle === 'contact' && tout && donnees.contact) {
        const c = donnees.contact;
        const p = el('p', null, 'si-ap-contact');
        const a = el('a', '✉ ' + c.email);
        a.href = 'mailto:' + c.email;
        p.appendChild(a);
        if (c.telephone) {
          p.appendChild(document.createElement('br'));
          const t = el('a', '☎ ' + c.telephone);
          t.href = 'tel:' + c.telephone.replace(/[^+0-9]/g, '');
          p.appendChild(t);
        }
        sec.appendChild(p);
        sec.appendChild(el('small', 'Puis le formulaire de contact. Tout cela, seulement pour les personnes autorisées.', 'si-ap-note'));
      }
      page.appendChild(sec);
    }
    const pied = donnees.sections.find(s => s.cle === 'pied' && garde(s));
    if (pied) {
      const f = el('footer', null, 'si-ap-pied');
      if (pied.etat !== 'valide') f.appendChild(el('span', 'BROUILLON', 'si-ap-brouillon'));
      f.appendChild(rendreTexte(pied.contenu));
      page.appendChild(f);
    }
    fond.scrollTop = 0;
  }
  // Le texte d'une section : paragraphes, petits titres (« ### ») et listes (« - »), toujours mis en texte
  function rendreTexte(texte) {
    const {el} = O;
    const frag = document.createDocumentFragment();
    for (const bloc of String(texte || '').replace(/\r\n?/g, '\n').split(/\n[ \t]*\n/)) {
      const lignes = bloc.split('\n').filter(l => l.trim());
      let liste = null, para = null;
      for (const l of lignes) {
        if (/^###\s+/.test(l)) { frag.appendChild(el('h4', l.replace(/^###\s+/, ''))); liste = para = null; }
        else if (/^-\s+/.test(l)) {
          if (!liste) { liste = el('ul'); frag.appendChild(liste); para = null; }
          liste.appendChild(el('li', l.replace(/^-\s+/, '')));
        } else {
          liste = null;
          if (!para) { para = el('p'); frag.appendChild(para); } else para.appendChild(document.createElement('br'));
          para.appendChild(document.createTextNode(l));
        }
      }
    }
    return frag;
  }

  // ---------- Outils ----------
  // Une photo réduite à 1600 pixels au plus et réenregistrée en JPEG : plus légère, et sans ses informations cachées (position GPS)
  async function reduirePhoto(fichier) {
    if (!/^image\/(jpeg|png|webp)$/.test(fichier.type)) throw new Error('Choisis une photo JPEG, PNG ou WebP.');
    let source, l, h, url = null;
    try {
      source = await createImageBitmap(fichier, {imageOrientation: 'from-image'});
      l = source.width; h = source.height;
    } catch (e) {
      url = URL.createObjectURL(fichier);
      source = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('Cette photo ne se lit pas.')); i.src = url; });
      l = source.naturalWidth; h = source.naturalHeight;
    }
    const k = Math.min(1, PHOTO_MAX / Math.max(l, h));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(l * k)); c.height = Math.max(1, Math.round(h * k));
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; // une image transparente (PNG) reçoit un fond blanc
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(source, 0, 0, c.width, c.height);
    if (source.close) source.close();
    if (url) URL.revokeObjectURL(url);
    const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.82));
    if (!blob) throw new Error('La photo n\'a pas pu être réduite.');
    return {blob, largeur: c.width, hauteur: c.height};
  }
  async function empreinte(tampon) {
    const h = await crypto.subtle.digest('SHA-256', tampon);
    return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  // Un fichier de l'espace « site » s'ouvre par un lien signé de 5 minutes
  async function ouvrirFichier(chemin, telecharger) {
    const fenetre = telecharger ? null : window.open('', '_blank');
    const {data, error} = await O.client().storage.from('site').createSignedUrl(chemin, 300, telecharger ? {download: true} : undefined);
    if (error || !data) { if (fenetre) fenetre.close(); return O.dire('⚠ Le fichier ne s\'ouvre pas : ' + (error ? enClair(error) : '')); }
    if (fenetre) { fenetre.opener = null; fenetre.location = data.signedUrl; } else location.assign(data.signedUrl);
  }
  const nomPropre = n => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(-80) || 'fichier';
  const taille = o => (o >= 1048576 ? (o / 1048576).toFixed(1).replace('.', ',') + ' Mo' : Math.max(1, Math.round(o / 1024)) + ' ko');
  const jour = s => new Date(s).toLocaleDateString('fr-FR');
  const heure = s => new Date(s).toLocaleString('fr-FR', {day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'});
  const deux = n => String(n).padStart(2, '0');
  const dateLocale = s => { const d = new Date(s); return d.getFullYear() + '-' + deux(d.getMonth() + 1) + '-' + deux(d.getDate()); };
  const debutDeJour = v => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); return m ? new Date(+m[1], m[2] - 1, +m[3], 0, 0, 0).toISOString() : null; };
  const finDeJour = v => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); return m ? new Date(+m[1], m[2] - 1, +m[3], 23, 59, 59).toISOString() : null; };

  return {charger, dessiner, nonLus, rendreTexte: t => rendreTexte(t), reduirePhoto,
    etat: () => ({charge: !!donnees, erreur, sous, edition: edition && edition.cle, nonLus: nonLus(), public: !!(donnees && donnees.public), ouverture: !!ouverture, consigne,
      sections: donnees ? donnees.sections.length : 0})};
})();
