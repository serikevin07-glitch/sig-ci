// L'espace d'administration d’IGTMAPSIG (version 3.13), pour le seul compte administrateur.
// Tout ce qu'il montre vient de la base, qui vérifie elle-même le rôle admin ET la double authentification (aal2) :
// le code de l'application est public, la sécurité ne repose jamais sur un bouton caché.
// Les cartes (justificatifs) ne s'ouvrent que par un lien signé de 2 minutes ; elles sont supprimées
// 30 jours après la décision, à chaque ouverture de cet espace (par le service de stockage de Supabase).
// A besoin de compte.js, chargé avant lui, et de site.js (version 3.19 : l'onglet « Site officiel »).
const Admin = (() => {
  const $ = id => document.getElementById(id);
  const I = () => Compte.interne;
  const AUTRES = ['compte', 'table', 'thematique', 'miseenpage', 'recherche', 'projets', 'questions', 'export', 'fiche', 'horsligne', 'pro'];
  let comptes = [], journal = [], onglet = 'demandes', facteur = null, ficheId = null;
  let listes = {institutions: [], departements: [], promotions: [], groupes: []}, affectations = []; // version 3.15

  const dire = t => { $('ad-message').textContent = t || ''; };
  const jour = s => (s ? new Date(s).toLocaleDateString('fr-FR') : '');
  const heure = s => new Date(s).toLocaleString('fr-FR', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'});
  // Tout le texte vient de la base (noms, adresses, motifs écrits par des gens) : toujours en texte, jamais en HTML
  const el = (tag, texte, classe) => {
    const e = document.createElement(tag);
    if (texte != null) e.textContent = texte;
    if (classe) e.className = classe;
    return e;
  };
  const bouton = (texte, action, classe) => { const b = el('button', texte, classe); b.type = 'button'; b.onclick = action; return b; };
  const nomDe = c => [c.prenom, c.nom].filter(Boolean).join(' ') || 'Sans nom';
  const STATUTS = {EN_ATTENTE: '⏳ en attente', APPROUVE: '✅ approuvé', REFUSE: '⛔ refusé', SUSPENDU: '⏸️ suspendu', EXCLU: '🚫 exclu'};
  const ROLES = {etudiant: 'étudiant', professionnel: 'professionnel de l\'éducation', admin: 'administrateur'};
  const CARTES = {carte_etudiant: 'Carte d\'étudiant', carte_professionnelle: 'Carte professionnelle', carte_identite: 'Carte d\'identité'};
  const ETATS = {a_examiner: '⏳ à examiner', accepte: '✅ acceptée', refuse: '⛔ refusée'};

  // ---------- Ouvrir : d'abord la double authentification ----------
  async function ouvrir() {
    if (typeof map !== 'undefined') map.closePopup();
    document.body.classList.remove(...AUTRES);
    document.body.classList.add('admin');
    $('ad-espace').hidden = true;
    $('ad-mfa').hidden = true;
    const p = I().profil();
    if (!p || p.role !== 'admin' || p.statut !== 'APPROUVE') return dire('Réservé au compte administrateur.'); // la base le vérifie aussi
    dire('Vérification…');
    try {
      await I().charger();
      const auth = I().client().auth;
      const niveau = await auth.mfa.getAuthenticatorAssuranceLevel();
      if (niveau.error) throw niveau.error;
      if (niveau.data.currentLevel === 'aal2') return entrer();
      const f = await auth.mfa.listFactors();
      if (f.error) throw f.error;
      const verifie = (f.data.totp || [])[0];
      if (verifie) { facteur = verifie.id; return montrerCode(null); }
      // Pas encore de double authentification : on l'enregistre (un essai inachevé est d'abord retiré)
      for (const x of (f.data.all || []).filter(x => x.status !== 'verified')) await auth.mfa.unenroll({factorId: x.id});
      const e = await auth.mfa.enroll({factorType: 'totp', friendlyName: 'IGTMAPSIG administration', issuer: 'IGTMAPSIG'});
      if (e.error) throw e.error;
      facteur = e.data.id;
      montrerCode(e.data.totp);
    } catch (e) { dire('⚠ ' + (e.message || e)); }
  }
  function montrerCode(totp) {
    $('ad-mfa').hidden = false;
    $('ad-mfa-titre').textContent = totp
      ? 'Première fois : protège l\'administration avec la double authentification. 1. Installe une application d\'authentification '
        + '(par exemple Google Authenticator ou Microsoft Authenticator). 2. Scanne ce code avec elle, et avec un 2e appareil si tu peux. '
        + '3. Écris le code à 6 chiffres qu\'elle affiche.'
      : 'Écris le code à 6 chiffres affiché par ton application d\'authentification.';
    $('ad-qr').hidden = !totp;
    if (totp) {
      // supabase-js donne « data:image/svg+xml;utf-8,<svg…> » sans l'encoder : un « # » dans le dessin couperait l'image
      const qr = totp.qr_code || '', i = qr.indexOf(',');
      $('ad-qr').src = qr.startsWith('data:image/svg+xml') && i > 0 ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(qr.slice(i + 1)) : qr;
    } else $('ad-qr').removeAttribute('src');
    $('ad-secret').textContent = totp ? 'Si tu ne peux pas scanner, entre cette clé à la main dans l\'application : ' + totp.secret : '';
    $('ad-code').value = '';
    dire('');
    $('ad-code').focus();
  }
  async function valider() {
    const code = $('ad-code').value.replace(/\s/g, '');
    if (!/^\d{6}$/.test(code)) return dire('Écris les 6 chiffres du code.');
    dire('Vérification du code…');
    const {error} = await I().client().auth.mfa.challengeAndVerify({factorId: facteur, code});
    if (error) return dire(/invalid|expired|verification/i.test(error.code || error.message || '')
      ? '⚠ Code faux ou expiré : réessaie avec le code affiché maintenant.' : '⚠ ' + error.message);
    $('ad-code').value = '';
    $('ad-qr').removeAttribute('src'); // le code QR et la clé ne restent pas affichés
    $('ad-qr').hidden = true;
    $('ad-secret').textContent = '';
    entrer();
  }

  // ---------- L'espace, une fois vérifié ----------
  async function entrer() {
    $('ad-mfa').hidden = true;
    $('ad-espace').hidden = false;
    dire('Chargement…');
    const purge = await purger();
    await charger();
    if (purge) dire(purge);
  }
  // Les cartes décidées depuis plus de 30 jours, et les fichiers restés sans fiche depuis plus d'un jour (envoi interrompu) :
  // le service de stockage supprime les fichiers, puis la base note les cartes supprimées
  async function purger() {
    const client = I().client();
    const liste = await client.rpc('cartes_a_supprimer');
    if (liste.error || !liste.data || !liste.data.length) return '';
    const lot = liste.data.slice(0, 500);
    const r = await client.storage.from('justificatifs').remove(lot.map(x => x.chemin));
    if (r.error) return '⚠ Les anciennes cartes ne se suppriment pas : ' + r.error.message;
    const docs = lot.filter(x => x.doc).map(x => x.doc), abandons = lot.length - docs.length;
    const n = docs.length ? await client.rpc('cartes_supprimees', {docs}) : {data: 0};
    if (n.error) return '⚠ ' + n.error.message;
    const bouts = [];
    if (n.data) bouts.push(n.data + (n.data > 1 ? ' cartes supprimées' : ' carte supprimée') + ' (30 jours après la décision)');
    if (abandons) bouts.push(abandons + (abandons > 1 ? ' fichiers abandonnés supprimés' : ' fichier abandonné supprimé'));
    return bouts.length ? '🗑 ' + bouts.join(' · ') + '.' : '';
  }
  async function charger() {
    const client = I().client();
    const [c, j, l, a] = await Promise.all([
      client.rpc('admin_comptes'),
      client.from('audit_logs').select('id,created_at,action,resource_type,resource_id,reason,metadata').order('id', {ascending: false}).limit(50),
      I().lireListes(client).catch(() => null), // version 3.15
      client.from('professional_assignments').select('*')
    ]);
    if (c.error) return dire('⚠ ' + c.error.message);
    comptes = c.data || [];
    journal = j.data || [];
    if (l) listes = l;
    affectations = a.error ? [] : a.data || [];
    dire('');
    dessiner();
    chargerSite(); // version 3.19 : le site se charge à part, sans retarder les comptes
  }
  // ---------- Le site officiel (version 3.19) : ses données, et le chiffre rouge des messages non lus ----------
  const outilsSite = () => ({el, bouton, dire, client: () => I().client(), majPastille});
  function majPastille() {
    const n = typeof SiteAdmin === 'undefined' ? 0 : SiteAdmin.nonLus();
    $('ad-nb-messages').textContent = n ? String(n) : '';
    $('ad-nb-messages').title = n ? n + (n > 1 ? ' messages non lus' : ' message non lu') : '';
  }
  async function chargerSite() {
    if (typeof SiteAdmin === 'undefined') return;
    try { await SiteAdmin.charger(I().client()); } catch (e) { return; }
    majPastille();
    if (onglet === 'site' && !ficheId && document.body.classList.contains('admin')) dessiner();
  }
  function dessiner() {
    const demandes = comptes.filter(c => c.statut === 'EN_ATTENTE');
    $('ad-nb-demandes').textContent = demandes.length ? '(' + demandes.length + ')' : '';
    document.querySelectorAll('#panneau-admin .ad-onglets button').forEach(b => b.classList.toggle('actif', b.dataset.onglet === onglet));
    const zone = $('ad-liste');
    zone.textContent = '';
    zone.hidden = !!ficheId;
    $('ad-fiche').hidden = !ficheId;
    if (ficheId) return;
    if (onglet === 'journal') return dessinerJournal(zone);
    if (onglet === 'listes') return dessinerListes(zone);
    if (onglet === 'site') return typeof SiteAdmin === 'undefined' ? zone.appendChild(el('p', 'L\'onglet du site ne s\'est pas chargé.', 'ad-vide'))
      : SiteAdmin.dessiner(zone, outilsSite()); // version 3.19
    const liste = onglet === 'demandes' ? demandes : comptes.filter(c => c.role !== 'admin');
    if (!liste.length) return zone.appendChild(el('p', onglet === 'demandes' ? 'Aucune demande en attente.' : 'Aucun compte.', 'ad-vide'));
    const ul = el('ul', null, 'ad-comptes');
    for (const c of liste) {
      const li = el('li');
      const b = bouton(nomDe(c), () => fiche(c.id), 'ad-compte');
      li.appendChild(b);
      li.appendChild(el('small', ' ' + (STATUTS[c.statut] || c.statut) + ' · ' + (c.email || '') + ' · '
        + (c.role ? ROLES[c.role] || c.role : 'demande : ' + (ROLES[c.categorie] || 'sans catégorie')) + ' · ' + jour(c.cree_le)
        + (c.cartes_a_examiner > 0 ? ' · 🪪 ' + c.cartes_a_examiner + ' à examiner' : '')));
      ul.appendChild(li);
    }
    zone.appendChild(ul);
  }
  function dessinerJournal(zone) {
    const noms = {};
    for (const c of comptes) noms[c.id] = nomDe(c);
    const ACTIONS = {inscription: 'Inscription', carte_envoyee: 'Carte envoyée', carte_accepte: 'Carte acceptée', carte_refuse: 'Carte refusée',
      carte_supprimee: 'Carte supprimée (30 jours)', approbation_initiale: 'Approbation initiale', promotion_admin: 'Administrateur nommé',
      liste_insert: 'Liste : ajout', liste_update: 'Liste : renommée', liste_delete: 'Liste : supprimée', fiche_insert: 'Fiche remplie par l\'administrateur',
      fiche_update: 'Fiche corrigée par l\'administrateur', fiche_delete: 'Fiche supprimée', affectation_ajoutee: 'Affectation ajoutée',
      affectation_retiree: 'Affectation retirée', site_message: 'Site : nouveau message', site_rendu_public: 'Site rendu public',
      site_rendu_prive: 'Site remis en privé'};
    const SITE_T = {site_sections: 'texte', site_fonctionnalites: 'fonctionnalité', site_versions: 'version', site_acces: 'accès',
      site_contact: 'coordonnées', site_messages: 'message'}; // version 3.19
    const SITE_V = {site_insert: 'ajout', site_update: 'changement', site_delete: 'suppression'};
    const siteQuoi = (j, m) => 'Site : ' + SITE_V[j.action] + ' (' + (SITE_T[j.resource_type] || j.resource_type)
      + (m.email ? ' ' + m.email : m.nom ? ' « ' + m.nom + ' »' : j.resource_type === 'site_sections' ? ' « ' + j.resource_id + ' »' : '')
      + (m.plateforme ? ' ' + m.plateforme + ' ' + (m.numero || '') : '') + (m.etat ? ', ' + m.etat : '') + ')';
    const ul = el('ul', null, 'ad-journal');
    for (const j of journal) {
      const m = j.metadata || {};
      const qui = noms[j.resource_type === 'compte' ? j.resource_id : m.compte] || '';
      const quoi = (j.action === 'statut' ? 'Statut : ' + (m.avant || '?') + ' → ' + (m.apres || '?') : SITE_V[j.action] ? siteQuoi(j, m) : ACTIONS[j.action] || j.action)
        + (m.libelle ? ' : ' + m.libelle : /^liste_/.test(j.action) && m.nom ? ' : ' + m.nom + (m.avant ? ' (avant : ' + m.avant + ')' : '') : '');
      ul.appendChild(el('li', heure(j.created_at) + ' — ' + quoi + (qui ? ' — ' + qui : '') + (j.reason ? ' — motif : ' + j.reason : '')));
    }
    if (!journal.length) ul.appendChild(el('li', 'Le journal est vide.'));
    zone.appendChild(ul);
  }

  // ---------- La fiche d'un compte : ses cartes et les décisions ----------
  async function fiche(id) {
    ficheId = id;
    const c = comptes.find(x => x.id === id);
    const zone = $('ad-fiche');
    zone.textContent = '';
    dessiner();
    if (!c) return;
    zone.appendChild(bouton('← Retour à la liste', () => { ficheId = null; dessiner(); }, 'cp-lien'));
    zone.appendChild(el('p', nomDe(c), 'ad-titre'));
    zone.appendChild(el('small', (c.email || '') + ' · ' + (STATUTS[c.statut] || c.statut)
      + (c.role ? ' · ' + (ROLES[c.role] || c.role) : ' · demande : ' + (ROLES[c.categorie] || 'sans catégorie'))
      + ' · inscrit le ' + jour(c.cree_le) + (c.motif ? ' · motif : ' + c.motif : ''), 'cp-explication'));
    const r = await I().client().from('documents').select('id,type,chemin,etat,motif,envoye_le,decide_le,fichier_supprime_le')
      .eq('user_id', id).order('envoye_le');
    if (ficheId !== id) return;
    const docs = r.data || [];
    zone.appendChild(el('b', '🪪 Cartes'));
    const ul = el('ul', null, 'ad-cartes');
    for (const d of docs) {
      const li = el('li', (CARTES[d.type] || d.type) + ' — ' + (ETATS[d.etat] || d.etat) + (d.motif ? ' : ' + d.motif : '')
        + ' — envoyée le ' + jour(d.envoye_le) + (d.fichier_supprime_le ? ' — fichier supprimé le ' + jour(d.fichier_supprime_le) : ''));
      const actions = el('span', null, 'ad-actions');
      if (!d.fichier_supprime_le) actions.appendChild(bouton('👁 Voir', () => voir(d.chemin)));
      if (d.etat === 'a_examiner' && c.statut === 'EN_ATTENTE') {
        actions.appendChild(bouton('✅ Accepter', () => decider('examiner_document', {doc: d.id, decision: 'accepte', motif: null},
          'Accepter la ' + (CARTES[d.type] || 'carte').toLowerCase() + ' de ' + nomDe(c) + ' ?')));
        actions.appendChild(bouton('⛔ Refuser', () => decider('examiner_document', {doc: d.id, decision: 'refuse', motif: motif()},
          'Refuser cette carte ?', true)));
      }
      li.appendChild(actions);
      ul.appendChild(li);
    }
    if (!docs.length) ul.appendChild(el('li', 'Aucune carte envoyée.'));
    zone.appendChild(ul);
    if (c.role !== 'admin') await dessinerFicheCompte(zone, c); // version 3.15
    if (ficheId !== id) return;
    if (c.role === 'professionnel' && c.statut === 'APPROUVE') dessinerPerimetre(zone, c);
    // Le motif, obligatoire pour refuser, suspendre ou exclure : la personne le lira
    const m = el('input');
    m.id = 'ad-motif';
    m.maxLength = 300;
    m.placeholder = 'Motif (obligatoire pour refuser, suspendre ou exclure)';
    zone.appendChild(m);
    const actions = el('div', null, 'row ad-decisions');
    if (c.statut === 'EN_ATTENTE') {
      actions.appendChild(bouton('✅ Approuver (étudiant)', () => decider('approuver_inscription', {compte: id, role_donne: 'etudiant'},
        'Approuver ' + nomDe(c) + ' comme étudiant ?')));
      actions.appendChild(bouton('✅ Approuver (professionnel)', () => decider('approuver_inscription', {compte: id, role_donne: 'professionnel'},
        'Approuver ' + nomDe(c) + ' comme professionnel de l\'éducation ?')));
      actions.appendChild(bouton('⛔ Refuser la demande', () => decider('refuser_inscription', {compte: id, motif: motif()},
        'Refuser la demande de ' + nomDe(c) + ' ?', true)));
    } else if (c.statut === 'APPROUVE' && c.role !== 'admin') {
      actions.appendChild(bouton('⏸️ Suspendre', () => decider('suspendre_compte', {compte: id, motif: motif()}, 'Suspendre ' + nomDe(c) + ' ?', true)));
      actions.appendChild(bouton('🚫 Exclure', () => decider('exclure_compte', {compte: id, motif: motif()}, 'Exclure ' + nomDe(c) + ' ? C\'est définitif.', true)));
    } else if (c.statut === 'SUSPENDU') {
      actions.appendChild(bouton('✅ Réactiver', () => decider('reactiver_compte', {compte: id}, 'Réactiver ' + nomDe(c) + ' ?')));
      actions.appendChild(bouton('🚫 Exclure', () => decider('exclure_compte', {compte: id, motif: motif()}, 'Exclure ' + nomDe(c) + ' ? C\'est définitif.', true)));
    } else {
      m.hidden = true;
      actions.appendChild(el('small', 'Aucune décision possible pour ce compte.', 'cp-explication'));
    }
    zone.appendChild(actions);
  }
  // ---------- Les listes (version 3.15) : institutions → départements → promotions → groupes ----------
  function dessinerListes(zone) {
    zone.appendChild(el('small', 'Les étudiants choisissent leur institution, leur département, leur promotion et leur groupe dans ces listes ; '
      + 'les affectations des professionnels s\'en servent aussi.', 'cp-explication'));
    zone.appendChild(bouton('＋ Institution', () => ajouterListe('institutions', {}, 'Nom de la nouvelle institution :')));
    const ul = el('ul', null, 'ad-listes');
    for (const i of listes.institutions) {
      const li = ligneListe('🏛', i, 'institutions', ['＋ Département', () => ajouterListe('departments', {institution_id: i.id}, 'Nouveau département de « ' + i.nom + ' » :')]);
      const ud = el('ul');
      for (const d of listes.departements.filter(x => x.institution_id === i.id)) {
        const ld = ligneListe('📚', d, 'departments', ['＋ Promotion', () => ajouterListe('promotions', {department_id: d.id}, 'Nouvelle promotion de « ' + d.nom + ' » :')]);
        const up = el('ul');
        for (const p of listes.promotions.filter(x => x.department_id === d.id)) {
          const lp = ligneListe('🎓', p, 'promotions', ['＋ Groupe', () => ajouterListe('study_groups', {promotion_id: p.id}, 'Nouveau groupe de « ' + p.nom + ' » :')]);
          const ug = el('ul');
          for (const g of listes.groupes.filter(x => x.promotion_id === p.id)) ug.appendChild(ligneListe('👥', g, 'study_groups', null));
          lp.appendChild(ug);
          up.appendChild(lp);
        }
        ld.appendChild(up);
        ud.appendChild(ld);
      }
      li.appendChild(ud);
      ul.appendChild(li);
    }
    if (!listes.institutions.length) ul.appendChild(el('li', 'Aucune institution pour l\'instant.'));
    zone.appendChild(ul);
  }
  function ligneListe(icone, item, table, ajout) {
    const li = el('li');
    li.appendChild(el('span', icone + ' ' + item.nom + ' ', 'ad-nom-liste'));
    if (ajout) li.appendChild(bouton(ajout[0], ajout[1], 'ad-petit'));
    li.appendChild(bouton('✏', () => renommerListe(table, item), 'ad-petit'));
    li.appendChild(bouton('🗑', () => supprimerListe(table, item), 'ad-petit'));
    return li;
  }
  async function ajouterListe(table, parent, question) {
    const nom = (prompt(question) || '').trim();
    if (!nom) return;
    const {error} = await I().client().from(table).insert(Object.assign({}, parent, {nom}));
    await apresListe(error, '✓ « ' + nom + ' » ajouté.');
  }
  async function renommerListe(table, item) {
    const nom = (prompt('Nouveau nom de « ' + item.nom + ' » :', item.nom) || '').trim();
    if (!nom || nom === item.nom) return;
    const {error} = await I().client().from(table).update({nom}).eq('id', item.id);
    await apresListe(error, '✓ Renommé en « ' + nom + ' ».');
  }
  async function supprimerListe(table, item) {
    if (!confirm('Supprimer « ' + item.nom + ' » ?')) return;
    const {error} = await I().client().from(table).delete().eq('id', item.id);
    await apresListe(error, '✓ « ' + item.nom + ' » supprimé.');
  }
  async function apresListe(error, message) {
    if (error) return dire('⚠ ' + (error.code === '23505' ? 'Ce nom existe déjà à cet endroit.'
      : error.code === '23503' ? (/affectation/.test(error.message || '') ? error.message : 'Encore utilisé (par une fiche ou une sous-liste) : on ne peut pas le supprimer.')
      : error.code === '23514' ? 'Ce nom est trop court ou trop long.' : error.message));
    await charger();
    dire(message);
  }

  // ---------- Les affectations (version 3.15) : ce qu'un professionnel voit ----------
  const PORTEES = {groupe: 'Groupe', promotion: 'Promotion', departement: 'Département', institution: 'Institution', etudiant: 'Étudiant'};
  const nomListe = (t, id) => (t.find(x => x.id === id) || {}).nom || '?';
  function ciblesDe(type) {
    const l = listes;
    if (type === 'institution') return l.institutions.map(i => [i.id, i.nom]);
    if (type === 'departement') return l.departements.map(d => [d.id, d.nom + ' (' + nomListe(l.institutions, d.institution_id) + ')']);
    if (type === 'promotion') return l.promotions.map(p => [p.id, p.nom + ' (' + nomListe(l.departements, p.department_id) + ')']);
    if (type === 'groupe') return l.groupes.map(g => [g.id, g.nom + ' (' + nomListe(l.promotions, g.promotion_id) + ')']);
    return comptes.filter(c => c.role === 'etudiant').map(c => [c.id, nomDe(c) + ' — ' + (c.email || '')]);
  }
  function libellePortee(type, id) {
    if (type === 'etudiant') { const c = comptes.find(x => x.id === id); return 'Étudiant ' + (c ? nomDe(c) : '?'); }
    if (type === 'projet') return 'Projet (affecté à part)';
    const cible = ciblesDe(type).find(x => x[0] === id);
    return (PORTEES[type] || type) + ' ' + (cible ? cible[1] : '?');
  }
  function dessinerPerimetre(zone, c) {
    zone.appendChild(el('p', '👩‍🏫 Périmètre : ce que ce professionnel voit, en lecture seule', 'ad-sous-titre'));
    const ul = el('ul', null, 'ad-cartes');
    for (const a of affectations.filter(x => x.professional_id === c.id)) {
      const li = el('li', libellePortee(a.scope_type, a.target_id));
      const actions = el('span', null, 'ad-actions');
      actions.appendChild(bouton('Retirer', () => decider('retirer_affectation', {affectation: a.id}, 'Retirer cette affectation ? ' + nomDe(c) + ' ne verra plus ces étudiants.')));
      li.appendChild(actions);
      ul.appendChild(li);
    }
    if (!ul.children.length) ul.appendChild(el('li', 'Aucune affectation : ce professionnel ne voit aucun étudiant.'));
    zone.appendChild(ul);
    const type = el('select'), cible = el('select');
    type.id = 'ad-portee'; cible.id = 'ad-cible';
    type.setAttribute('aria-label', 'Type d\'affectation'); cible.setAttribute('aria-label', 'Cible');
    for (const [v, t] of Object.entries(PORTEES)) { const o = el('option', t); o.value = v; type.appendChild(o); }
    const remplir = () => {
      cible.textContent = '';
      const cibles = ciblesDe(type.value);
      for (const [v, t] of cibles) { const o = el('option', t); o.value = v; cible.appendChild(o); }
      if (!cibles.length) { const o = el('option', '— rien dans cette liste —'); o.value = ''; cible.appendChild(o); }
    };
    type.onchange = remplir;
    remplir();
    const ligne = el('div', null, 'ad-affecter');
    ligne.appendChild(type);
    ligne.appendChild(cible);
    ligne.appendChild(bouton('Affecter', () => cible.value
      ? decider('definir_affectation', {professionnel: c.id, type_portee: type.value, cible: cible.value}, 'Affecter à ' + nomDe(c) + ' : ' + libellePortee(type.value, cible.value) + ' ?')
      : dire('Choisis d\'abord la cible.')));
    zone.appendChild(ligne);
  }
  // La fiche d'un étudiant ou d'un professionnel : l'administrateur la remplit ou la corrige
  async function dessinerFicheCompte(zone, c) {
    const pro = c.role === 'professionnel' || (!c.role && c.categorie === 'professionnel');
    const table = pro ? 'professional_profiles' : 'student_profiles';
    const r = await I().client().from(table).select('*').eq('user_id', c.id).maybeSingle();
    if (r.error || ficheId !== c.id) return;
    zone.appendChild(el('b', '🗂 Fiche'));
    const champs = el('div', null, 'ad-fiche-champs');
    zone.appendChild(champs);
    const lireChamps = I().formulaireFiche(champs, pro, r.data, listes, true);
    const ligne = el('div', null, 'ad-enregistrer');
    ligne.appendChild(bouton('💾 Enregistrer la fiche', async () => {
      const {error} = await I().client().from(table).upsert(Object.assign({user_id: c.id}, lireChamps()));
      dire(error ? '⚠ ' + error.message : '✓ Fiche enregistrée.');
    }));
    zone.appendChild(ligne);
  }
  const motif = () => ($('ad-motif') ? $('ad-motif').value.trim() : '');
  // Une décision : confirmée, envoyée à la base (qui vérifie tout), puis la liste et la fiche se rechargent
  async function decider(fonction, parametres, question, motifObligatoire) {
    if (motifObligatoire && !parametres.motif) { dire('Écris d\'abord le motif : la personne le lira.'); $('ad-motif').focus(); return; }
    if (!confirm(question)) return;
    dire('Enregistrement…');
    const {error} = await I().client().rpc(fonction, parametres);
    if (error) return dire('⚠ ' + error.message);
    const garde = ficheId;
    await charger();
    if (garde) await fiche(garde);
    dire('✓ Enregistré. La personne est prévenue dans l\'application.');
  }
  // Une carte s'ouvre par un lien signé de 2 minutes, dans un nouvel onglet
  async function voir(chemin) {
    const fenetre = window.open('', '_blank');
    const {data, error} = await I().client().storage.from('justificatifs').createSignedUrl(chemin, 120);
    if (error || !data) { if (fenetre) fenetre.close(); return dire('⚠ La carte ne s\'ouvre pas : ' + (error ? error.message : '')); }
    if (fenetre) { fenetre.opener = null; fenetre.location = data.signedUrl; } else location.assign(data.signedUrl);
  }

  // ---------- Les boutons ----------
  $('ad-valider').onclick = valider;
  $('ad-code').onkeydown = e => { if (e.key === 'Enter') valider(); };
  $('ad-fermer').onclick = () => { document.body.classList.remove('admin'); ficheId = null; };
  $('ad-actualiser').onclick = () => { dire('Chargement…'); charger(); };
  document.querySelectorAll('#panneau-admin .ad-onglets button[data-onglet]').forEach(b => {
    b.onclick = () => { onglet = b.dataset.onglet; ficheId = null; dessiner(); };
  });
  // Un autre panneau s'ouvre : celui-ci se ferme (ils sont au même endroit)
  new MutationObserver(() => {
    const c = document.body.classList;
    if (c.contains('admin') && AUTRES.some(x => c.contains(x))) c.remove('admin');
  }).observe(document.body, {attributes: true, attributeFilter: ['class']});

  return {ouvrir, etat: () => ({onglet, ficheId, comptes: comptes.length, journal: journal.length, listes: listes.institutions.length, affectations: affectations.length, site: typeof SiteAdmin === 'undefined' ? null : SiteAdmin.etat()})};
})();
