// L'onglet « Site officiel » de l'administration (version 3.19) : les textes, les fonctionnalités, les versions, les accès,
// les coordonnées et les messages du site officiel d'IGTMAPSIG, qui reste privé.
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
  let donnees = null, erreur = '', sous = 'textes', edition = null, photo = null, O = null, zoneActuelle = null;

  // ---------- Lire la base ----------
  async function charger(client) {
    const lire = q => q.then(r => { if (r.error) throw r.error; return r.data; });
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
    zone.appendChild(el('p', donnees.public ? '🌍 Le site est public : tout le monde voit les textes validés.'
      : '🔒 Le site est privé : seules les personnes autorisées verront les textes validés.', 'si-etat'));
    const voir = el('div', null, 'si-voir');
    voir.appendChild(bouton('👁 Voir comme un visiteur', () => apercu(false)));
    voir.appendChild(bouton('📝 Voir tout, brouillons compris', () => apercu(true)));
    zone.appendChild(voir);
    const barre = el('div', null, 'si-onglets');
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

  // ---------- Les textes des sections ----------
  function dessinerTextes(z) {
    const {el, bouton} = O;
    z.appendChild(el('small', 'Un texte en brouillon reste dans l\'administration. Validé, il devient visible pour les personnes autorisées.', 'cp-explication'));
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
    const [lt, titre] = champ('Titre', s.titre, 120);
    const [ls, sousTitre] = champ('Sous-titre (facultatif)', s.sous_titre, 200);
    const [lc, contenu] = champ('Texte', s.contenu, 20000, true);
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
      if (etat === 'valide' && !confirm('Valider « ' + (SECTIONS[s.cle] || s.cle) + ' » ? Les personnes autorisées le verront.')) return;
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
        etat === 'valide' && s.etat !== 'valide' ? '✓ Texte validé : les personnes autorisées le verront.'
        : etat === 'brouillon' && s.etat === 'valide' ? '✓ Texte remis en brouillon : il n\'est plus visible.' : '✓ Texte enregistré.');
      if (!ok) return;
      if ('image' in champs && ancienne && ancienne !== champs.image) await O.client().storage.from('site').remove([ancienne]); // l'ancienne photo ne reste pas
      edition = null; photo = null;
      dessiner(zoneActuelle, O);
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
        + ' ? Son bouton de téléchargement apparaîtra pour les personnes autorisées.')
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
    z.appendChild(el('small', 'Seules ces adresses (et toi, avec la double authentification) verront le site privé, entre la date de début et la date de fin. '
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
      if (!confirm('Donner l\'accès au site privé à ' + adresse + ', du ' + jour(d) + ' au ' + jour(fi) + ' ?')) return;
      agir(O.client().from('site_acces').insert({email: adresse, nom: nom.value.trim() || null, debut: d, fin: fi}),
        '✓ Accès donné à ' + adresse + '. La connexion au site arrivera avec le site lui-même.');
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

  // ---------- L'aperçu : le contenu du site, comme un visiteur autorisé le verra (ou tout, brouillons compris) ----------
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
    tete.appendChild(el('b', tout ? '📝 Aperçu : tout, brouillons compris' : '👁 Aperçu : comme un visiteur autorisé'));
    tete.appendChild(bouton(tout ? '👁 Comme un visiteur' : '📝 Tout voir', () => apercu(!tout)));
    tete.appendChild(bouton('✕ Fermer', () => { fond.hidden = true; fond.textContent = ''; }));
    fond.appendChild(tete);
    fond.appendChild(el('small', 'Le contenu tel qu\'il est dans la base. La vraie mise en page du site arrivera avec le site lui-même.', 'si-ap-note'));
    const page = el('article', null, 'si-ap-page');
    fond.appendChild(page);
    const garde = s => tout || s.etat === 'valide';
    const sections = donnees.sections.filter(s => garde(s) && s.cle !== 'pied');
    if (!sections.length) page.appendChild(el('p', 'Aucun texte validé pour l\'instant : un visiteur autorisé ne verrait encore rien.', 'si-ap-vide'));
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
      if (s.cle === 'contact' && donnees.contact) {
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
        sec.appendChild(el('small', 'Le formulaire de contact arrivera avec le site.', 'si-ap-note'));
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
    etat: () => ({charge: !!donnees, erreur, sous, edition: edition && edition.cle, nonLus: nonLus(), public: !!(donnees && donnees.public),
      sections: donnees ? donnees.sections.length : 0})};
})();
