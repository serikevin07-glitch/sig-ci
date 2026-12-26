// IGTMAPSIG : le compte et la sauvegarde en ligne (phase 9, version 3.3).
// Avec un compte (adresse e-mail + mot de passe), tes projets, tes points, lignes, zones et leurs photos sont copiés en ligne
// (Supabase, serveurs en Europe). Connecte-toi avec le même compte sur un autre appareil, par exemple l'ordinateur : tout y revient.
// Sans réseau, rien ne change : les changements attendent sur l'appareil et partent tout seuls quand la connexion revient.
// Chaque compte ne voit que ses propres données : la base en ligne le vérifie à chaque demande (règles RLS),
// et les photos sont rangées dans un espace privé. Les fichiers importés (📂) et la carte gardée hors ligne restent sur l'appareil.
// La bibliothèque js/supabase.js (supabase-js 2.119.2, licence MIT) n'est chargée que si on a un compte ou qu'on ouvre ce panneau.
// Comment ça marche : chaque projet et chaque élément reçoit un identifiant universel (uid), le même sur tous les appareils.
// À chaque échange, une « empreinte » (un résumé de son contenu) est gardée : si l'empreinte change, il est à renvoyer.
// Version 3.16 : si un projet ou un élément a changé à la fois ici et sur un autre appareil, les deux versions sont gardées : la version
// en ligne reste, et celle d'ici devient une copie « … (copie en conflit du …) » ; IGTMAPSIG prévient. Pour cela, chaque projet et
// élément garde l'heure d'écriture (donnée par le serveur) de la version en ligne qu'il connaît, sa « base » : un envoi ne remplace
// la version en ligne que si elle est encore celle-là. Une suppression ne gagne jamais contre un changement plus récent fait ailleurs.
// Version 3.12 : chaque compte a un statut (EN_ATTENTE, APPROUVE, REFUSE, SUSPENDU, EXCLU) et un rôle, gardés dans la table « profiles ».
// Un nouveau compte est « EN_ATTENTE » : rien ne part en ligne et rien n'en arrive
// tant que l'administrateur ne l'a pas approuvé (la base en ligne le refuse de toute façon). Ses données restent sur l'appareil.
// Version 3.13 : pendant la demande, on envoie sa carte (étudiant ou professionnelle) ; les notifications arrivent dans
// « ☁ Mon compte » ; l'administrateur y trouve le bouton « 🛡 Administration » (admin.js). C'est toujours la base qui décide.
// Version 3.14 : IGTMAPSIG s'ouvre seulement pour un compte approuvé. Sinon, ce panneau devient la page d'entrée (connexion,
// demande de compte, statut). Sans réseau, on se fie au dernier statut connu sur l'appareil ; il est revérifié au retour du réseau.
// Version 3.15 : la fiche (« 🗂 Ma fiche »), et le bouton « 👩‍🏫 Espace professionnel » (pro.js) pour les professionnels approuvés.
// A besoin de carte.js, db.js, app.js, projets.js et horsligne.js, chargés avant lui.

const Compte = (() => {
  const URL_BASE = 'https://euaqjitdvgijcsuzzwjj.supabase.co';
  // La clé « publishable » est publique par nature : elle est faite pour être dans l'application.
  // Ce qui protège les données, ce sont les règles de sécurité de la base (RLS) et le mot de passe de chacun.
  const CLE = 'sb_publishable_t5Dv92z4W5YtJ9qoN2gCIw_PI_6NTzC';
  const CLE_SESSION = 'sb-euaqjitdvgijcsuzzwjj-auth-token'; // la session que supabase-js garde sur l'appareil
  const LOT = 50;          // éléments envoyés par demande
  const PAGE = 1000;       // lignes reçues par demande (le maximum du serveur)
  const MARGE = 60000;     // on relit toujours la dernière minute, au cas où deux appareils écrivent en même temps
  const AUTRES_PANNEAUX = ['table', 'thematique', 'miseenpage', 'recherche', 'projets', 'questions', 'export', 'fiche', 'horsligne', 'admin', 'pro'];

  const brut = {...DB}; // les fonctions d'origine de db.js ; celles de DB (plus bas) préviennent aussi la synchronisation
  let client = null, chargement = null, utilisateur = null, recuperation = false;
  let enCours = null, encore = false, aEnvoyer = true, minuterie = null;
  let derniere = 0, probleme = '', horsLigne = false, refuses = 0, progression = '';

  // ---------- Petits outils ----------
  const lire = (cle, defaut) => { try { const v = localStorage.getItem(cle); return v == null ? defaut : JSON.parse(v); } catch (e) { return defaut; } };
  const ecrire = (cle, v) => { try { if (v == null) localStorage.removeItem(cle); else localStorage.setItem(cle, JSON.stringify(v)); } catch (e) {} };
  let emp = lire('sync-empreintes', {}), photos = lire('sync-photos', {}), touches = new Set(lire('sync-touches', []));
  // Version 3.16 : pour chaque uid, l'heure d'écriture (donnée par le serveur) de la version en ligne connue ici (sa « base »).
  let bases = lire('sync-bases', {}), aRefaire = false;
  let equipes = lire('sync-equipes', []); // les équipes du compte et leurs membres, gardées pour s'en servir sans réseau
  // Version 3.12 : le profil du compte (statut, rôle, catégorie demandée, prénom, nom, motif), relu à chaque synchronisation
  // et gardé sur l'appareil. Inconnu (null) : base en ligne d'avant la 3.12, la synchronisation marche alors comme avant.
  let profil = lire('sync-profil', null);
  const monProfil = () => (profil && utilisateur && profil.uid === utilisateur.id ? profil : null);
  const approuve = () => { const p = monProfil(); return !p || p.statut === 'APPROUVE'; };
  // Version 3.14 : la carte s'ouvre seulement pour un compte approuvé (et rien ne s'ouvre sans compte). Sans réseau, on se fie au
  // dernier statut connu sur cet appareil, même si la session ne peut pas être renouvelée ; il est revérifié dès que la connexion revient.
  // Ce n'est qu'une porte d'entrée : la vraie protection reste la base en ligne, qui ne donne et n'accepte rien sans compte approuvé.
  let premierEtat = false; // la bibliothèque a dit au moins une fois s'il y a une session
  const sessionGardee = () => { const s = lire(CLE_SESSION, null); return s && s.user && s.user.id ? s.user : null; };
  function carteOuverte() {
    const qui = utilisateur || sessionGardee();
    if (!qui || recuperation) return false;
    if (lire('sync-sans-profils', null) === qui.id) return true; // base en ligne d'avant la 3.12 : pas de statut, comme avant
    return !!profil && profil.uid === qui.id && profil.statut === 'APPROUVE';
  }
  let verrouille = null;
  function majVerrou() {
    const ferme = !carteOuverte();
    document.documentElement.classList.remove('verrou-tot');
    if (ferme === verrouille) return;
    verrouille = ferme;
    document.body.classList.toggle('verrou', ferme);
    // La carte et ses boutons deviennent inactifs (ni clic, ni clavier) : seuls ce panneau et les annonces restent.
    for (const el of document.body.children) if (el.id !== 'panneau-compte' && el.id !== 'annonce' && el.id !== 'installer-bulle' && el.id !== 'ordi-bulle') el.inert = ferme; // 3.21 et 3.23 : ces bulles restent cliquables
    if (!ferme) return;
    if (typeof map !== 'undefined' && map.closePopup) map.closePopup();
    document.body.classList.remove(...AUTRES_PANNEAUX);
    document.body.classList.add('compte');
  }
  let annonceStatut = ''; // ce qui vient de changer dans le statut, annoncé avec ce que la même synchronisation reçoit
  // Version 3.13 : les dernières notifications et les cartes envoyées, gardées pour les montrer sans réseau
  let notifs = lire('sync-notifs', []), cartes = lire('sync-cartes', []);
  // Version 3.5 : IGTMAPSIG peut être ouvert dans plusieurs onglets ou fenêtres du même appareil. Ils partagent la même base locale
  // et ces petites listes : chaque synchronisation les relit avant de commencer, et une seule synchronisation a lieu à la fois.
  const FORMAT = 3;        // 2 : version 3.5 (une relecture complète, une seule fois, pour réparer) ;
                           // 3 : version 3.16 (une relecture complète, une seule fois, pour connaître la « base » de chaque ligne)
  const PARALLELE = 4;     // version 3.16 : les lignes déjà en ligne partent une par une, 4 à la fois
  const ATTENTE = 30000;   // attente maximale de la synchronisation d'un autre onglet
  const garder = () => { ecrire('sync-empreintes', emp); ecrire('sync-photos', photos); ecrire('sync-bases', bases); };
  const relire = () => { emp = lire('sync-empreintes', {}); photos = lire('sync-photos', {}); bases = lire('sync-bases', {}); touches = new Set(lire('sync-touches', [])); };
  function majTouches(plus, moins) { // les changements « à envoyer », comptés pour tout l'appareil
    const t = new Set(lire('sync-touches', []));
    plus.forEach(c => t.add(c));
    moins.forEach(c => t.delete(c));
    touches = t;
    ecrire('sync-touches', [...t]);
  }
  const autreQue = (r, moi) => (r.user_id && r.user_id !== moi ? r.user_id : null); // l'auteur (ou le chef) quand ce n'est pas moi
  const suppressions = () => { const s = lire('sync-suppressions', null) || {}; return {p: s.p || [], e: s.e || []}; };
  const enAttente = () => { const s = suppressions(); return touches.size + s.p.length + s.e.length + refuses; };
  const coupure = () => Object.assign(new Error('Pas de connexion Internet.'), {reseau: true});
  const sessionFinie = () => new Error('Ta session a expiré : déconnecte-toi, puis reconnecte-toi.');
  const heure = ms => new Date(ms).toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit'});
  const adresseApp = () => location.origin + location.pathname.replace(/index\.html$/, '');

  function nouvelUid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const o = crypto.getRandomValues(new Uint8Array(16));
    o[6] = (o[6] & 15) | 64; o[8] = (o[8] & 63) | 128;
    const h = [...o].map(x => x.toString(16).padStart(2, '0')).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }
  // Un résumé court d'un texte (53 bits) : deux textes différents donnent (presque) toujours deux résumés différents.
  function hacher(t) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  // Comme JSON.stringify, mais les clés toujours dans le même ordre (la base en ligne ne garde pas leur ordre).
  function stable(v) {
    if (Array.isArray(v)) return '[' + v.map(x => (x === undefined || typeof x === 'function' ? 'null' : stable(x))).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().filter(k => v[k] !== undefined && typeof v[k] !== 'function').map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
    return JSON.stringify(v);
  }
  // La signature d'une photo : sa longueur et quelques morceaux pris à différents endroits (rapide, même pour beaucoup de photos).
  const sigPhoto = s => (!s ? '' : s.length + ':' + [0.1, 0.3, 0.5, 0.7, 0.9, 1].map(f => s.substr(Math.floor(f * (s.length - 12)), 12)).join(''));

  // Ce qui part en ligne : un élément sans son numéro local, son uid, son projet (envoyé à part) et sa photo (envoyée à part).
  const donneesDe = el => { const {id, uid, projet, photo, auteur, ...d} = el; return d; };
  const cleDonnees = (d, uidProjet) => hacher(stable(d)) + '|' + (uidProjet || '');
  const empElement = (el, uidDe) => cleDonnees(donneesDe(el), uidDe(projetDe(el))) + '|' + sigPhoto(el.photo);
  const empProjet = p => { const {id, uid, nom, equipe, proprietaire, ...d} = p; return hacher(stable({...d, nom: nom || '', equipe: equipe || null})); };
  const empProjetEnLigne = r => hacher(stable({...(r.donnees || {}), nom: r.nom || '', equipe: r.equipe_id || null}));
  // Version 3.4, les équipes : un projet partagé par un autre membre garde son chef (« proprietaire ») ; un élément ajouté
  // par un autre membre garde son auteur. On y ajoute ses éléments, mais seuls le chef du projet et l'auteur les modifient.
  const ecrivable = (el, ps, moi) => !el.auteur || el.auteur === moi || !(ps.find(p => p.id === projetDe(el)) || {}).proprietaire;
  const COLS_P = 'id,nom,donnees,supprime,modifie_le,user_id,equipe_id';
  const COLS_E = 'id,projet_id,type,donnees,photo,supprime,modifie_le,user_id';

  // ---------- Version 3.16 : les conflits entre appareils ----------
  // Deux heures d'écriture du serveur (6 chiffres après la seconde) sont-elles la même ?
  const heureMicro = s => { const m = /\.(\d+)/.exec(s || ''); return Date.parse(s) + ':' + ((m ? m[1] : '') + '000000').slice(3, 6); };
  const memeHeure = (a, b) => !!a && !!b && heureMicro(a) === heureMicro(b);
  // Les lignes renvoyées par le serveur après un envoi : leur heure d'écriture devient leur « base ».
  const noterBases = r => (Array.isArray(r.data) ? r.data : []).forEach(x => { if (x && x.id && x.modifie_le) bases[x.id] = x.modifie_le; });
  // La version en ligne d'un élément est-elle celle déjà connue ici (même contenu, même photo) ?
  const commeConnu = r => emp[r.id] !== undefined && emp[r.id].startsWith(cleDonnees(r.donnees || {}, r.projet_id) + '|') && (photos[r.id] || null) === (r.photo || null);
  const NOMS_TYPE = {point: 'Point', ligne: 'Ligne', zone: 'Zone'};
  const nomElement = el => String(el.nom || '').trim() || NOMS_TYPE[typeDe(el)] || 'Élément';
  const nomEnLigne = r => String((r.donnees || {}).nom || '').trim() || NOMS_TYPE[r.type] || 'Élément';
  const nomCopie = nom => { const d = new Date(), z = n => String(n).padStart(2, '0');
    return nom + ' (copie en conflit du ' + z(d.getDate()) + '/' + z(d.getMonth() + 1) + ' à ' + z(d.getHours()) + ':' + z(d.getMinutes()) + ')'; };
  const guillemets = noms => '« ' + noms.slice(0, 3).join(' », « ') + ' »' + (noms.length > 3 ? ' et ' + (noms.length - 3) + (noms.length > 4 ? ' autres' : ' autre') : '');
  // Ce qu'on dit quand deux appareils ont changé la même chose.
  function avertissements(conflits, gardes, revenus) {
    const t = [];
    if (conflits.length === 1) t.push('⚠ Changé ici et sur un autre appareil : les deux versions sont gardées. Celle de cet appareil s\'appelle ' + guillemets(conflits) + '.');
    else if (conflits.length) t.push('⚠ ' + conflits.length + ' changements faits ici et sur un autre appareil : les deux versions sont gardées. '
      + 'Celles de cet appareil s\'appellent ' + guillemets(conflits) + '.');
    if (gardes.length) t.push('⚠ ' + guillemets(gardes) + (gardes.length > 1 ? ' : supprimés sur un autre appareil, mais changés ici, ils sont gardés.'
      : ' : supprimé sur un autre appareil, mais changé ici, il est gardé.'));
    if (revenus.length) t.push('⚠ ' + guillemets(revenus) + (revenus.length > 1 ? ' : supprimés ici, mais changés sur un autre appareil, ils reviennent.'
      : ' : supprimé ici, mais changé sur un autre appareil, il revient.'));
    return t.join(' ');
  }
  // Une annonce de conflit reste 15 secondes (au lieu de 7).
  const prolongerAnnonce = () => { clearTimeout(annoncer.minuterie); annoncer.minuterie = setTimeout(() => $('annonce').classList.remove('visible'), 15000); };

  // La forme de l'élément en GeoJSON (longitude d'abord), comme dans l'export : lisible directement depuis la base en ligne.
  function geometrie(el) {
    const lngLat = c => [c[1], c[0]], type = typeDe(el), c = el.coords || [];
    if (type === 'point') return {type: 'Point', coordinates: [el.lng, el.lat]};
    if (type === 'ligne') return {type: 'LineString', coordinates: c.map(lngLat)};
    return {type: 'Polygon', coordinates: [c.length ? [...c, c[0]].map(lngLat) : []]};
  }
  const ligneProjet = (p, maintenant) => { const {id, uid, nom, equipe, proprietaire, ...d} = p;
    return {id: uid, nom: nom || '', equipe_id: equipe || null, donnees: d, supprime: false, modifie_le: maintenant}; };
  const ligneElement = (el, uidProjet, chemin, maintenant) => ({id: el.uid, projet_id: uidProjet || null, type: typeDe(el), geometrie: geometrie(el),
    donnees: donneesDe(el), photo: chemin || null, supprime: false, modifie_le: maintenant});

  // Une photo de l'application (texte « data:image/jpeg;base64,… ») en octets JPEG, et l'inverse.
  function octets(dataURL) {
    const bin = atob(dataURL.slice(dataURL.indexOf(',') + 1)), o = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i);
    return o;
  }
  async function versDataURL(blob) {
    const o = new Uint8Array(await blob.arrayBuffer());
    let s = '';
    for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode.apply(null, o.subarray(i, i + 32768));
    return 'data:image/jpeg;base64,' + btoa(s);
  }

  // Les listes affichées par l'application (app.js) suivent la base : même objet modifié sur place, ou ajouté.
  function memoire(nom, rec) {
    const liste = nom === 'projets' ? projets : tousLesElements;
    const o = liste.find(x => x.id === rec.id);
    if (!o) { liste.push(rec); return; }
    Object.keys(o).forEach(k => { if (!(k in rec)) delete o[k]; });
    Object.assign(o, rec);
  }

  // ---------- La bibliothèque Supabase, chargée seulement quand il faut ----------
  function charger() {
    if (!chargement) chargement = new Promise((ok, ko) => {
      if (window.supabase && window.supabase.createClient) return ok();
      const s = document.createElement('script');
      s.src = 'js/supabase.js?v=' + VERSION_PAGE;
      s.onload = ok;
      s.onerror = () => ko(new Error('Le module du compte ne se charge pas.'));
      document.head.appendChild(s);
    }).then(() => {
      client = window.supabase.createClient(URL_BASE, CLE, {auth: {flowType: 'implicit', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true}});
      // On laisse la bibliothèque finir son travail avant de réagir (conseil de sa documentation).
      client.auth.onAuthStateChange((evenement, session) => setTimeout(() => surSession(evenement, session), 0));
      return client;
    }).catch(e => { chargement = null; throw e; });
    return chargement;
  }

  async function surSession(evenement, session) {
    const avant = utilisateur;
    utilisateur = session ? session.user : null;
    premierEtat = true;
    if (evenement === 'PASSWORD_RECOVERY') { recuperation = true; ouvrir(); dire('Choisis ton nouveau mot de passe.'); }
    if (utilisateur && (!avant || avant.id !== utilisateur.id)) {
      const lie = lire('sync-compte', null);
      if (lie && lie !== utilisateur.id) {
        // Les données de cet appareil appartiennent à un autre compte : on ne les mélange jamais.
        if (confirm('Cet appareil garde les données d\'un autre compte.\n\nLes retirer de cet appareil pour utiliser ce compte ? Ce qui avait été envoyé en ligne reste dans l\'autre compte.')) {
          await effacerAppareil();
          ecrire('sync-compte', utilisateur.id);
        } else {
          await client.auth.signOut({scope: 'local'}).catch(() => {});
          try { localStorage.removeItem(CLE_SESSION); } catch (e) {}
        }
        location.reload();
        return;
      }
      if (!lie) ecrire('sync-compte', utilisateur.id); // première connexion : ce qui est déjà sur l'appareil part dans ce compte
      aEnvoyer = true;
      planifier(300);
    }
    majPanneau();
    dessinerPartage();
  }

  // ---------- Le statut du compte (version 3.12) ----------
  const ANNONCES = {
    APPROUVE: '✅ Ton compte IGTMAPSIG est approuvé : tes données partent en ligne.',
    EN_ATTENTE: '⏳ Ton compte IGTMAPSIG attend la validation de l\'administrateur.',
    REFUSE: '⛔ Ta demande de compte IGTMAPSIG est refusée.',
    SUSPENDU: '⏸️ Ton compte IGTMAPSIG est suspendu : la carte est fermée pour l\'instant.',
    EXCLU: '🚫 Ton compte IGTMAPSIG est exclu.'
  };
  async function lireProfil() {
    if (!client || !utilisateur) return;
    const moi = utilisateur.id;
    const r = await client.from('profiles').select('account_status,role,requested_category,first_name,last_name,status_reason').eq('id', moi).maybeSingle();
    if (r.error) {
      if (!r.status) throw coupure();
      if (r.status === 401) throw sessionFinie();
      if (r.status === 404) { profil = null; ecrire('sync-profil', null); ecrire('sync-sans-profils', moi); return; } // base en ligne d'avant la 3.12 : pas encore de profils
      throw new Error(r.error.message || 'Erreur du serveur');
    }
    if (!utilisateur || utilisateur.id !== moi) return; // déconnecté pendant la lecture
    const d = r.data || {}, avant = monProfil();
    profil = {uid: moi, statut: d.account_status || 'EN_ATTENTE', role: d.role || null, categorie: d.requested_category || null,
      prenom: d.first_name || '', nom: d.last_name || '', motif: d.status_reason || ''};
    ecrire('sync-profil', profil);
    ecrire('sync-sans-profils', null);
    if (!avant || avant.statut !== profil.statut) dessinerPartage(); // « Mes projets » : le partage avec une équipe s'ouvre ou se ferme
    if (avant && avant.statut !== profil.statut) { // le statut vient de changer : on le dit, et on renvoie ce qui a été dit
      const texte = ANNONCES[profil.statut] || ANNONCES.EN_ATTENTE;
      if (typeof annoncer === 'function') annoncer(texte);
      return texte;
    }
    return '';
  }

  // ---------- Les notifications (version 3.13) : les 20 dernières, écrites par la base ----------
  async function lireNotifs() {
    if (!client || !utilisateur) return;
    const r = await client.from('notifications').select('id,type,message,read_at,created_at').order('id', {ascending: false}).limit(20);
    if (r.error) return; // base d'avant la 3.12, ou panne : on garde ce qu'on avait
    notifs = r.data || [];
    ecrire('sync-notifs', notifs);
    const vue = lire('sync-notif-vue', null), dernier = Math.max(0, ...notifs.map(n => n.id));
    const nouvelle = vue !== null && notifs.find(n => !n.read_at && n.id > vue);
    if (nouvelle && !annonceStatut && typeof annoncer === 'function') annoncer('🔔 ' + nouvelle.message);
    if (vue === null || dernier > vue) ecrire('sync-notif-vue', dernier);
    dessinerNotifs();
  }
  function dessinerNotifs() {
    const liste = $('cp-liste-notifs'), nonLues = notifs.filter(n => !n.read_at).length;
    $('cp-notifs').hidden = !utilisateur || !notifs.length;
    $('cp-notifs-nb').textContent = nonLues ? '(' + nonLues + (nonLues > 1 ? ' nouvelles)' : ' nouvelle)') : '';
    $('cp-notifs-lues').hidden = !nonLues;
    liste.textContent = '';
    for (const n of notifs.slice(0, 10)) {
      const li = document.createElement('li');
      li.textContent = n.message; // écrit par la base (parfois avec un motif écrit par l'administrateur) : du texte, jamais du HTML
      if (!n.read_at) li.className = 'cp-nouvelle';
      const quand = document.createElement('small');
      quand.textContent = ' — ' + new Date(n.created_at).toLocaleDateString('fr-FR');
      li.appendChild(quand);
      liste.appendChild(li);
    }
  }

  // ---------- Les cartes, pendant la demande (version 3.13) ----------
  const CARTES = {carte_etudiant: 'Carte d\'étudiant', carte_professionnelle: 'Carte professionnelle', carte_identite: 'Carte d\'identité (facultative)'};
  const ETATS_CARTE = {a_examiner: '⏳ à examiner', accepte: '✅ acceptée', refuse: '⛔ refusée'};
  async function lireCartes() {
    if (!client || !utilisateur) return;
    const r = await client.from('documents').select('id,type,etat,motif,envoye_le').order('envoye_le', {ascending: false});
    if (r.error) return; // base d'avant la 3.13 : pas encore de cartes
    cartes = r.data || [];
    ecrire('sync-cartes', cartes);
    dessinerCartes();
  }
  function dessinerCartes() {
    const p = monProfil(), zone = $('cp-cartes');
    zone.hidden = !p || p.statut !== 'EN_ATTENTE';
    if (zone.hidden) return;
    const obligatoire = p.categorie === 'professionnel' ? 'carte_professionnelle' : 'carte_etudiant';
    $('cp-cartes-aide').textContent = (p.categorie
      ? 'Envoie ta ' + CARTES[obligatoire].toLowerCase() + ' : elle est obligatoire pour que ta demande soit approuvée. '
      : 'Envoie ta carte d\'étudiant ou ta carte professionnelle : l\'une des deux est obligatoire. ')
      + 'Une photo nette ou un PDF, 5 Mo au plus. La carte d\'identité est facultative. '
      + 'Tes cartes sont supprimées 30 jours après la décision, et aucun numéro n\'est recopié.';
    const choix = $('cp-type-carte'), avant = choix.value;
    const ordre = [obligatoire, obligatoire === 'carte_etudiant' ? 'carte_professionnelle' : 'carte_etudiant', 'carte_identite'];
    choix.textContent = '';
    for (const t of ordre) { const o = document.createElement('option'); o.value = t; o.textContent = CARTES[t]; choix.appendChild(o); }
    if (avant && ordre.includes(avant)) choix.value = avant;
    const liste = $('cp-liste-cartes');
    liste.textContent = '';
    for (const c of cartes) {
      const li = document.createElement('li');
      li.textContent = (CARTES[c.type] || c.type).replace(' (facultative)', '') + ' — ' + (ETATS_CARTE[c.etat] || c.etat)
        + (c.etat === 'refuse' && c.motif ? ' : ' + c.motif : '') + ' (envoyée le ' + new Date(c.envoye_le).toLocaleDateString('fr-FR') + ')';
      liste.appendChild(li);
    }
  }
  // ---------- La fiche (version 3.15) ----------
  // L'étudiant : son numéro, son institution, son département, sa promotion et son groupe ; le professionnel : son titre,
  // son statut, son institution et son département. Remplie pendant la demande ; ensuite, seul l'administrateur la change
  // (la promotion et le groupe décident des enseignants qui voient les projets d'un étudiant). La base vérifie tout.
  const STATUTS_PRO = {enseignant: 'Enseignant(e)', encadreur: 'Encadreur(e)', chercheur: 'Chercheur(se)', autre: 'Autre'};
  let listes = null, maFiche, lireChampsFiche = null; // maFiche : undefined tant qu'elle n'est pas lue, null s'il n'y en a pas
  async function lireListes(c) {
    const r = await Promise.all(['institutions', 'departments', 'promotions', 'study_groups'].map(t => c.from(t).select('*').order('nom')));
    if (r[0].error) throw r[0].error;
    return {institutions: r[0].data || [], departements: r[1].data || [], promotions: r[2].data || [], groupes: r[3].data || []};
  }
  const estPro = p => p.role === 'professionnel' || (!p.role && p.categorie === 'professionnel');
  async function lireFiche() {
    const p = monProfil();
    if (!client || !utilisateur || !p || p.role === 'admin' || !['EN_ATTENTE', 'APPROUVE'].includes(p.statut)) return;
    const table = estPro(p) ? 'professional_profiles' : 'student_profiles';
    const [l, f] = await Promise.all([lireListes(client).catch(() => null), client.from(table).select('*').eq('user_id', utilisateur.id).maybeSingle()]);
    if (!l || f.error) return; // base d'avant la 3.15 : pas encore de fiches
    listes = l;
    maFiche = f.data || null;
    dessinerFiche();
  }
  // Le formulaire d'une fiche, aussi utilisé par l'administration : les listes s'enchaînent (institution → département →
  // promotion → groupe). Il rend une fonction qui lit les champs.
  function formulaireFiche(zone, pro, fiche, l, modifiable) {
    zone.textContent = '';
    const f = fiche || {};
    let premier = true;
    const champ = (etiquette, element) => {
      const lab = document.createElement('label');
      lab.className = 'fiche-champ';
      lab.textContent = etiquette;
      lab.appendChild(element);
      element.disabled = !modifiable;
      zone.appendChild(lab);
      return element;
    };
    const texte = (valeur, max, indice) => { const i = document.createElement('input'); i.maxLength = max; i.value = valeur || ''; i.placeholder = indice; return i; };
    const remplir = (s, items, valeur, vide) => {
      s.textContent = '';
      const o = document.createElement('option'); o.value = ''; o.textContent = vide; s.appendChild(o);
      for (const it of items) { const x = document.createElement('option'); x.value = it.id; x.textContent = it.nom; s.appendChild(x); }
      s.value = items.some(it => it.id === valeur) ? valeur : '';
    };
    const c = {};
    if (pro) {
      c.titre = champ('Titre', texte(f.professional_title, 80, 'Par exemple : Maître-assistant(e)'));
      c.statut = champ('Statut', document.createElement('select'));
      remplir(c.statut, Object.entries(STATUTS_PRO).map(([id, nom]) => ({id, nom})), f.professional_status, '— Choisis —');
    } else {
      c.numero = champ('Numéro d\'étudiant', texte(f.student_number, 40, 'Le numéro écrit sur ta carte d\'étudiant'));
    }
    c.institution = champ('Institution', document.createElement('select'));
    c.departement = champ('Département', document.createElement('select'));
    if (!pro) { c.promotion = champ('Promotion', document.createElement('select')); c.groupe = champ('Groupe (facultatif)', document.createElement('select')); }
    const val = (s, garde) => premier ? garde : s.value;
    const enchainer = () => {
      remplir(c.departement, l.departements.filter(d => d.institution_id === c.institution.value), val(c.departement, f.department_id), '— Choisis —');
      if (!pro) {
        remplir(c.promotion, l.promotions.filter(p => p.department_id === c.departement.value), val(c.promotion, f.promotion_id), '— Choisis —');
        remplir(c.groupe, l.groupes.filter(g => g.promotion_id === c.promotion.value), val(c.groupe, f.group_id), '— Aucun —');
      }
      premier = false;
    };
    remplir(c.institution, l.institutions, f.institution_id, '— Choisis —');
    enchainer();
    c.institution.onchange = c.departement.onchange = enchainer;
    if (!pro) c.promotion.onchange = enchainer;
    return () => pro
      ? {professional_title: c.titre.value.trim() || null, professional_status: c.statut.value || null,
         institution_id: c.institution.value || null, department_id: c.departement.value || null}
      : {student_number: c.numero.value.trim() || null, institution_id: c.institution.value || null, department_id: c.departement.value || null,
         promotion_id: c.promotion.value || null, group_id: c.groupe.value || null};
  }
  function dessinerFiche() {
    const p = monProfil();
    if (!p || !listes || maFiche === undefined) return;
    const modifiable = p.statut === 'EN_ATTENTE';
    $('cp-fiche-aide').textContent = modifiable
      ? (estPro(p) ? 'Ton titre, ton statut et ton institution aident l\'administrateur à vérifier ta carte professionnelle.'
         : 'Ton numéro et ta promotion aident l\'administrateur à vérifier ta carte d\'étudiant. Ta promotion et ton groupe décident aussi des enseignants qui verront tes projets.')
        + (listes.institutions.length ? '' : ' La liste des institutions n\'est pas encore prête : remplis ce que tu peux.')
      : 'Ta fiche est vérifiée. Pour la changer, demande-le à l\'administrateur d’IGTMAPSIG.';
    lireChampsFiche = formulaireFiche($('cp-fiche-champs'), estPro(p), maFiche, listes, modifiable);
    $('cp-fiche-enregistrer').hidden = !modifiable;
    montrerFiche();
  }
  function montrerFiche() {
    const p = utilisateur && monProfil();
    $('cp-fiche').hidden = !p || p.role === 'admin' || !listes || maFiche === undefined || !['EN_ATTENTE', 'APPROUVE'].includes(p.statut);
  }
  $('cp-fiche-enregistrer').onclick = async () => {
    const p = monProfil();
    if (!client || !utilisateur || !p || !lireChampsFiche) return;
    const ligne = Object.assign({user_id: utilisateur.id}, lireChampsFiche());
    dire('Enregistrement de ta fiche…');
    const {error} = await client.from(estPro(p) ? 'professional_profiles' : 'student_profiles').upsert(ligne);
    if (error) return dire('⚠ ' + (/row-level security/.test(error.message || '') ? 'Ta fiche ne peut plus être changée : demande-le à l\'administrateur.' : error.message || 'La fiche ne s\'enregistre pas.'));
    maFiche = ligne;
    dire('✓ Fiche enregistrée.');
  };
  // Une photo de carte est réduite (2000 pixels au plus) avant l'envoi : plus léger, et toujours lisible
  function reduireImage(fichier) {
    return new Promise((ok, ko) => {
      const img = new Image();
      img.onload = () => {
        const r = Math.min(1, 2000 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        c.toBlob(b => b ? ok(b) : ko(new Error('Impossible de lire cette photo.')), 'image/jpeg', 0.85);
      };
      img.onerror = () => { URL.revokeObjectURL(img.src); ko(new Error('Impossible de lire cette photo.')); };
      img.src = URL.createObjectURL(fichier);
    });
  }

  // ---------- La synchronisation ----------
  function verifier(r) {
    if (!r.error) return r;
    if (!r.status) throw coupure();
    if (r.status === 401) throw sessionFinie();
    throw new Error(r.error.message || 'Erreur du serveur');
  }
  async function lireTout(table, colonnes, depuis, filtre) {
    const lignes = [];
    for (let debut = 0; ; debut += PAGE) {
      let q = client.from(table).select(colonnes).order('modifie_le').order('id').range(debut, debut + PAGE - 1);
      if (depuis) q = q.gt('modifie_le', depuis);
      if (filtre) q = filtre(q);
      const r = verifier(await q);
      lignes.push(...r.data);
      if (r.data.length < PAGE) return lignes;
    }
  }
  // Envoie des lignes (projets ou éléments) ; renvoie les numéros de celles qui sont passées.
  // Si le serveur en refuse une, les autres partent quand même, une par une.
  async function inserer(table, lignes) {
    if (!lignes.length) return [];
    // Version 3.16 : le serveur renvoie l'heure d'écriture de chaque ligne : c'est sa nouvelle « base ».
    const r = await client.from(table).upsert(lignes, {onConflict: 'id'}).select('id,modifie_le');
    if (!r.error) { noterBases(r); return lignes.map((x, i) => i); }
    verifierEnvoi(r);
    if (lignes.length === 1) { console.warn('IGTMAPSIG : envoi refusé', table, r.error.message); return []; }
    const ok = [];
    for (let i = 0; i < lignes.length; i++) {
      const u = await client.from(table).upsert([lignes[i]], {onConflict: 'id'}).select('id,modifie_le');
      if (!u.error) { noterBases(u); ok.push(i); } else { verifierEnvoi(u); console.warn('IGTMAPSIG : envoi refusé', table, u.error.message); }
    }
    return ok;
  }
  // Version 3.16 : envoie des lignes. Une ligne déjà en ligne (avec une « base ») ne remplace la version en ligne que si celle-ci est
  // toujours la version connue ici. Sinon, une autre version est arrivée entre-temps (un autre appareil) : la ligne est « rejetée »,
  // rien n'est écrasé, et la version en ligne sera reçue (avec une copie « en conflit » si les deux ont changé).
  // Les nouvelles lignes partent ensemble, comme avant ; celles déjà en ligne, une par une (4 à la fois).
  async function envoyerLignes(table, lignes) {
    const ok = [], rejetes = [], nouvelles = [], connues = [];
    lignes.forEach((l, i) => (bases[l.id] ? connues : nouvelles).push(i));
    (await inserer(table, nouvelles.map(i => lignes[i]))).forEach(k => ok.push(nouvelles[k]));
    for (let i = 0; i < connues.length; i += PARALLELE) {
      await Promise.all(connues.slice(i, i + PARALLELE).map(async k => {
        const l = lignes[k], r = await client.from(table).update(l).eq('id', l.id).eq('modifie_le', bases[l.id]).select('id,modifie_le');
        if (r.error) { verifierEnvoi(r); console.warn('IGTMAPSIG : envoi refusé', table, r.error.message); return; }
        if (Array.isArray(r.data) && r.data.length) { bases[l.id] = r.data[0].modifie_le; ok.push(k); } else rejetes.push(k);
      }));
    }
    return {ok: ok.sort((a, b) => a - b), rejetes};
  }
  function verifierEnvoi(r) {
    if (!r.status) throw coupure();
    if (r.status === 401) throw sessionFinie();
  }
  async function telecharger(chemin) {
    const {data, error} = await client.storage.from('photos').download(chemin);
    if (!error) return versDataURL(data);
    if (!error.status) throw coupure();
    if (error.status === 400 || error.status === 404) { console.warn('IGTMAPSIG : photo absente en ligne', chemin); return ''; }
    if (error.status === 401) throw sessionFinie();
    throw new Error(error.message || 'Photo impossible à recevoir');
  }

  // Version 3.16 : ce qui a été supprimé ici (pas encore envoyé) mais a changé en ligne depuis (sur un autre appareil) n'est pas supprimé :
  // la suppression est annulée et la version en ligne revient ici. Un projet supprimé ici revient en entier, avec tous ses éléments,
  // si lui ou l'un de ses éléments a changé en ligne. Renvoie les noms de ce qui revient (pour prévenir).
  async function annulerSuppressions(rp, re, s) {
    if (!s.p.length && !s.e.length) return [];
    const sp = new Set(s.p), se = new Set(s.e);
    const changeE = r => !r.supprime && !commeConnu(r);
    const projetsA = new Set([...rp.filter(r => sp.has(r.id) && !r.supprime && emp[r.id] !== empProjetEnLigne(r)).map(r => r.id),
      ...re.filter(r => r.projet_id && sp.has(r.projet_id) && changeE(r)).map(r => r.projet_id)]);
    const elementsA = new Set(re.filter(r => se.has(r.id) && changeE(r) && !(r.projet_id && sp.has(r.projet_id))).map(r => r.id));
    if (!projetsA.size && !elementsA.size) return [];
    const dejaP = new Set(rp.map(r => r.id)), dejaE = new Set(re.map(r => r.id));
    for (const id of projetsA) { // le projet et tous ses éléments, tels qu'ils sont en ligne
      if (!dejaP.has(id)) verifier(await client.from('projets').select(COLS_P).in('id', [id])).data.forEach(r => { dejaP.add(r.id); rp.push(r); });
      (await lireTout('elements', COLS_E, null, q => q.eq('projet_id', id))).forEach(r => { if (!dejaE.has(r.id)) { dejaE.add(r.id); re.push(r); } });
    }
    const rendus = re.filter(r => elementsA.has(r.id) || (r.projet_id && projetsA.has(r.projet_id)));
    // Sans empreinte, ils sont reçus comme nouveaux : ils retrouvent leur place ici.
    projetsA.forEach(id => { delete emp[id]; });
    rendus.forEach(r => { delete emp[r.id]; delete photos[r.id]; });
    const retires = new Set(rendus.map(r => r.id));
    const enlever = x => { x.p = x.p.filter(u => !projetsA.has(u)); x.e = x.e.filter(u => !retires.has(u)); return x; };
    enlever(s);
    ecrire('sync-suppressions', enlever(suppressions())); // relue : une suppression faite entre-temps reste dans la file
    garder();
    return [...rp.filter(r => projetsA.has(r.id)).map(r => r.nom || 'Mon projet'), ...re.filter(r => elementsA.has(r.id)).map(nomEnLigne)];
  }

  // Recevoir : ce qui a changé en ligne depuis la dernière fois (un autre appareil, par exemple).
  async function recevoir() {
    const moi = utilisateur.id, s = suppressions(), curseur = lire('sync-curseur', null), format = lire('sync-format', 0);
    const t = curseur ? Date.parse(curseur) : NaN;
    // Sans date lisible, ou une seule fois après la mise à jour 3.5 (pour réparer ce qui doit l'être) : on relit tout.
    const depuis = format >= FORMAT && isFinite(t) ? new Date(t - MARGE).toISOString() : null;
    const rp = await lireTout('projets', COLS_P, depuis);
    const re = await lireTout('elements', COLS_E, depuis);
    const plusTard = [...rp, ...re].reduce((m, r) => (r.modifie_le > m ? r.modifie_le : m), curseur || '');
    // Les projets partagés : ceux qui viennent d'arriver (équipe rejointe, projet partagé) arrivent en entier, avec tous
    // leurs éléments ; ceux qu'on ne voit plus (équipe quittée, projet plus partagé) quittent cet appareil.
    const visibles = verifier(await client.from('projets').select('id,user_id').eq('supprime', false)).data;
    const vus = new Set(visibles.map(v => v.id)), locaux = await brut.projets();
    const connus = new Set(locaux.map(p => p.uid).filter(Boolean));
    const arrives = visibles.filter(v => v.user_id !== moi && !connus.has(v.id) && !s.p.includes(v.id)).map(v => v.id);
    const perdus = locaux.filter(p => p.proprietaire && p.uid && !vus.has(p.uid));
    if (arrives.length) {
      const dejaP = new Set(rp.map(r => r.id)), dejaE = new Set(re.map(r => r.id));
      verifier(await client.from('projets').select(COLS_P).in('id', arrives)).data.forEach(r => { if (!dejaP.has(r.id)) rp.push(r); });
      for (const id of arrives) {
        (await lireTout('elements', COLS_E, null, q => q.eq('projet_id', id))).forEach(r => { if (!dejaE.has(r.id)) { dejaE.add(r.id); re.push(r); } });
      }
    }
    // Version 3.16 : supprimé ici, mais changé en ligne depuis : la suppression est annulée (la version en ligne revient).
    const revenus = await annulerSuppressions(rp, re, s);
    // Version 3.16 : la version en ligne déjà connue ici (même contenu) : on retient son heure d'écriture pour les prochains envois.
    rp.forEach(r => { if (!r.supprime && emp[r.id] !== undefined && emp[r.id] === empProjetEnLigne(r)) bases[r.id] = r.modifie_le; });
    re.forEach(r => { if (!r.supprime && commeConnu(r)) bases[r.id] = r.modifie_le; });
    // Ce qui est déjà pareil ici (par exemple ce que cet appareil vient d'envoyer) est laissé de côté, sans rien relire.
    const aVoir = r => (r.supprime ? emp[r.id] !== undefined : true);
    // Réparation (version 3.5) : un élément d'un autre membre arrivé ici sans son auteur, ou un projet partagé arrivé sans son chef
    // (par exemple reçu par une ancienne version d’IGTMAPSIG restée ouverte dans un autre onglet), est reçu à nouveau.
    const elIci = new Map(tousLesElements.filter(x => x.uid).map(x => [x.uid, x])), pIci = new Map(projets.filter(x => x.uid).map(x => [x.uid, x]));
    const faux = (ici, r, champ) => { const l = ici.get(r.id); return !!l && !r.supprime && (l[champ] || null) !== autreQue(r, moi); };
    const projetsRecus = rp.filter(r => !s.p.includes(r.id) && aVoir(r) && (r.supprime || emp[r.id] !== empProjetEnLigne(r) || faux(pIci, r, 'proprietaire')));
    const elementsRecus = re.filter(r => !s.e.includes(r.id) && aVoir(r) && (r.supprime || emp[r.id] === undefined
      || !emp[r.id].startsWith(cleDonnees(r.donnees || {}, r.projet_id) + '|') || (photos[r.id] || null) !== (r.photo || null) || faux(elIci, r, 'auteur')));
    if (projetsRecus.length || elementsRecus.length || perdus.length || revenus.length) await appliquer(moi, rp, projetsRecus, elementsRecus, perdus, revenus);
    garder(); // version 3.16 : les « bases » notées ici
    if (plusTard) ecrire('sync-curseur', plusTard);
    if (format < FORMAT) ecrire('sync-format', FORMAT);
  }

  async function appliquer(moi, rp, projetsRecus, elementsRecus, perdus, revenus = []) {
    let ps = await brut.projets();
    const parUid = new Map(), parId = new Map();
    (await brut.tous()).forEach(el => { parId.set(el.id, el); if (el.uid) parUid.set(el.uid, el); });
    const uidDe = id => (ps.find(p => p.id === id) || {}).uid;
    // L'élément d'un autre membre, dans un projet dont on n'est pas le chef, n'est jamais « à renvoyer » : la version en ligne gagne.
    const sale = el => ecrivable(el, ps, moi) && (!el.uid || emp[el.uid] !== empElement(el, uidDe));
    // La même photo : le même fichier en ligne, ou un fichier dont le nom porte le résumé de cette photo (version 3.5).
    const memePhoto = (el, r) => !!el.photo && !!r.photo && (photos[r.id] === r.photo || r.photo.endsWith('-' + hacher(el.photo) + '.jpg'));
    // Déjà la même chose ici et en ligne : rien d'ici ne peut se perdre en recevant la version en ligne.
    const pareil = (el, r) => cleDonnees(donneesDe(el), uidDe(projetDe(el))) === cleDonnees(r.donnees || {}, r.projet_id) && (el.photo ? memePhoto(el, r) : !r.photo);
    const effaces = new Set(rp.filter(r => r.supprime).map(r => r.id)); // projets supprimés en ligne
    let changes = 0, recus = 0;
    const partis = [], conflits = [], gardes = []; // version 3.16 : les copies « en conflit », et ce qui est gardé malgré une suppression ailleurs

    async function retirerProjet(local) { // de cet appareil seulement
      const siens = [...parId.values()].filter(el => projetDe(el) === local.id);
      await brut.supprimerProjet(local.id, siens.map(el => el.id));
      siens.forEach(el => { parId.delete(el.id); if (el.uid) { parUid.delete(el.uid); delete emp[el.uid]; delete photos[el.uid]; delete bases[el.uid]; } });
      delete emp[local.uid]; delete bases[local.uid];
      ps = ps.filter(p => p !== local);
      const ids = new Set(siens.map(el => el.id));
      projets = projets.filter(p => p.id !== local.id);
      tousLesElements = tousLesElements.filter(el => !ids.has(el.id));
      changes++;
    }
    for (const p of perdus) {
      const local = ps.find(x => x.id === p.id);
      if (local) { await retirerProjet(local); partis.push(local.nom); }
    }

    // Version 3.16 : la version d'ici d'un élément changé aussi en ligne devient un nouvel élément, au même endroit,
    // nommé « … (copie en conflit du …) ». Elle part en ligne comme un nouvel élément : rien n'est perdu.
    async function copieEnConflit(el) {
      const {id, uid, auteur, ...reste} = el;
      const copie = {...reste, nom: nomCopie(nomElement(el)), uid: nouvelUid()};
      copie.id = await brut.ajouter(copie);
      parId.set(copie.id, copie); parUid.set(copie.uid, copie);
      memoire('elements', copie);
      majTouches(['e:' + copie.id], []); aEnvoyer = true;
      conflits.push(copie.nom);
      changes++;
    }

    async function appliquerProjet(r) {
      const local = ps.find(p => p.uid === r.id) || (r.id === moi ? ps.find(p => p.id === 1 && !p.uid) : null);
      const lie = !!(local && local.uid && emp[local.uid] !== undefined); // déjà échangé au moins une fois
      const aMoi = !r.user_id || r.user_id === moi;
      // Changé ici depuis (et pas déjà la même chose qu'en ligne).
      const changeIci = aMoi && lie && emp[local.uid] !== empProjet(local) && empProjet(local) !== empProjetEnLigne(r);
      if (r.supprime) {
        if (!lie) return; // jamais échangé : on ne supprime rien
        const siens = [...parId.values()].filter(el => projetDe(el) === local.id);
        // Lui ou des éléments de son projet ont changé ici : le projet revient en ligne avec eux, plutôt que de les perdre
        // (version 3.16 : on prévient).
        if (aMoi && (changeIci || siens.some(sale))) {
          delete emp[local.uid]; bases[local.uid] = r.modifie_le; majTouches(['p:' + local.id], []); aEnvoyer = true;
          gardes.push(local.nom || 'Mon projet');
          return;
        }
        await retirerProjet(local);
        return;
      }
      // Version 3.16 : changé ici et en ligne. La version en ligne est reçue ; celle d'ici est gardée dans un nouveau projet,
      // « … (copie en conflit du …) », avec son nom et ses questions (ses éléments restent dans le projet d'origine).
      if (changeIci) {
        const {id, uid, equipe, proprietaire, ...reste} = local;
        const copie = {...reste, nom: nomCopie(local.nom || 'Mon projet'), uid: nouvelUid()};
        copie.id = await brut.ajouterProjet(copie);
        ps.push(copie);
        memoire('projets', copie);
        majTouches(['p:' + copie.id], []); aEnvoyer = true;
        conflits.push(copie.nom);
        changes++;
      }
      // Le premier projet (« Mon projet ») de chaque appareil devient le même projet en ligne : son uid est celui du compte.
      const rec = {...(r.donnees || {}), nom: r.nom || '', uid: r.id};
      if (r.equipe_id) rec.equipe = r.equipe_id;
      if (!aMoi) rec.proprietaire = r.user_id;
      if (local) { rec.id = local.id; await brut.modifierProjet(rec); ps = ps.map(p => (p === local ? rec : p)); }
      else { rec.id = await brut.ajouterProjet(rec); ps.push(rec); }
      emp[r.id] = empProjet(rec); bases[r.id] = r.modifie_le;
      memoire('projets', rec);
      changes++;
    }

    for (const r of projetsRecus) await appliquerProjet(r);
    // Un élément dont le projet n'est pas encore arrivé ici (rare) : on va chercher ce projet.
    const s = suppressions();
    const manquants = [...new Set(elementsRecus.filter(r => !r.supprime && r.projet_id && !effaces.has(r.projet_id) && !s.p.includes(r.projet_id)
      && !ps.some(p => p.uid === r.projet_id)).map(r => r.projet_id))];
    if (manquants.length) {
      const r = verifier(await client.from('projets').select('id,nom,donnees,supprime,modifie_le').in('id', manquants));
      for (const x of r.data) { if (x.supprime) effaces.add(x.id); else await appliquerProjet(x); }
    }
    if (!ps.length) { // il faut toujours au moins un projet
      const premier = {id: 1, nom: 'Mon projet', date: new Date().toLocaleString('fr-FR')};
      await brut.modifierProjet(premier);
      ps.push(premier);
      memoire('projets', premier);
    }

    let n = 0;
    for (const r of elementsRecus) {
      if (++n % 10 === 0) { progression = 'Réception : ' + n + ' sur ' + elementsRecus.length; majPanneau(); garder(); }
      const local = parUid.get(r.id);
      // Changé ici depuis, cet appareil peut l'envoyer (son auteur est celui connu en ligne), et ce n'est pas déjà la même chose
      // qu'en ligne (sinon, on corrige seulement ce qui manque ici, son auteur par exemple).
      const auteur = autreQue(r, moi) || undefined;
      const aGarderIci = el => sale({...el, auteur}) && !pareil(el, r);
      const projet = ps.find(p => p.uid === r.projet_id);
      const efface = r.supprime || effaces.has(r.projet_id) || (r.projet_id && !projet);
      // Supprimé en ligne (sur un autre appareil) mais changé ici : il est gardé, et revient en ligne (version 3.16 : on prévient).
      if (local && efface && aGarderIci(local)) { bases[r.id] = r.modifie_le; gardes.push(nomElement(local)); continue; }
      if (efface) {
        // Son élément supprimé par le chef du projet : sa photo, rangée dans son dossier, est effacée d'ici.
        if (local && photos[r.id] && photos[r.id].startsWith(moi + '/')) await client.storage.from('photos').remove([photos[r.id]]).catch(() => {});
        if (local) {
          await brut.supprimer(local.id);
          parUid.delete(r.id); parId.delete(local.id); delete emp[r.id]; delete photos[r.id]; delete bases[r.id];
          tousLesElements = tousLesElements.filter(el => el.id !== local.id);
          changes++;
        }
        continue;
      }
      const rec = {...(r.donnees || {}), uid: r.id, projet: projet ? projet.id : ps[0].id};
      if (r.user_id && r.user_id !== moi) rec.auteur = r.user_id;
      if (local) rec.id = local.id;
      rec.photo = !r.photo ? '' : local && memePhoto(local, r) ? local.photo : await telecharger(r.photo);
      if (local) {
        const frais = await brut.element(local.id); // juste avant d'écrire : a-t-il changé ici entre-temps ?
        if (!frais) continue;
        // Version 3.16 : changé ici et en ligne. La version en ligne est reçue ; celle d'ici devient une copie « en conflit ».
        if (aGarderIci(frais)) await copieEnConflit(frais);
        await brut.modifier(rec);
      } else rec.id = await brut.ajouter(rec);
      // Sa photo changée par un autre membre : l'ancien fichier, rangé dans son dossier, est effacé d'ici.
      if (photos[r.id] && photos[r.id] !== r.photo && photos[r.id].startsWith(moi + '/')) await client.storage.from('photos').remove([photos[r.id]]).catch(() => {});
      parUid.set(r.id, rec); parId.set(rec.id, rec);
      emp[r.id] = empElement(rec, uidDe); bases[r.id] = r.modifie_le;
      if (r.photo) photos[r.id] = r.photo; else delete photos[r.id];
      memoire('elements', rec);
      changes++;
      if (!local) recus++;
    }
    progression = '';
    garder();
    const avertis = avertissements(conflits, gardes, revenus); // version 3.16
    if (!changes && !avertis) return;
    if (changes) {
      marquerChangement(); // les autres onglets d’IGTMAPSIG relisent la base locale
      majVue();
    }
    const avec = annonceStatut ? annonceStatut + ' ' : '';
    if (avertis) { annoncer(avec + avertis); prolongerAnnonce(); }
    else if (partis.length) annoncer(avec + '👥 ' + (partis.length > 1 ? 'Les projets « ' + partis.join(' », « ') + ' » ne sont plus partagés' : 'Le projet « ' + partis[0] + ' » n\'est plus partagé')
      + ' avec toi : ' + (partis.length > 1 ? 'ils ont été retirés' : 'il a été retiré') + ' de cet appareil.');
    else if (recus) annoncer(avec + '☁ ' + pluriel(recus, 'élément') + ' reçu' + (recus > 1 ? 's' : '') + ' de ton compte en ligne.');
  }

  // Les suppressions faites ici : en ligne, l'élément devient une « tombe » vide (pour prévenir les autres appareils),
  // ses informations sont effacées et sa photo supprimée. Les personnes enquêtées n'y restent pas.
  // Version 3.16 : une ligne n'est supprimée en ligne que si sa version en ligne n'a pas changé depuis. Sinon (changée sur un autre
  // appareil), la suppression est annulée et la version en ligne revient ici ; un élément qui revient garde aussi son projet.
  async function envoyerSuppressions(maintenant) {
    const s = suppressions();
    const refusE = await tomber('elements', 'e', {donnees: {}, geometrie: {}, photo: null}, s, maintenant);
    const re = refusE.length ? verifier(await client.from('elements').select(COLS_E).in('id', refusE)).data : [];
    const gardesP = new Set(re.filter(r => !r.supprime && r.projet_id && s.p.includes(r.projet_id) && !memeHeure(r.modifie_le, bases[r.id])).map(r => r.projet_id));
    if (gardesP.size) {
      s.p = s.p.filter(u => !gardesP.has(u));
      const actuel = suppressions(); // relue : une suppression faite pendant l'envoi reste dans la file
      actuel.p = actuel.p.filter(u => !gardesP.has(u));
      ecrire('sync-suppressions', actuel);
    }
    const refusP = await tomber('projets', 'p', {nom: '', donnees: {}}, s, maintenant);
    if (refusP.length || re.length || gardesP.size) await rendre(refusP, gardesP, re);
  }
  // Une file de suppressions (éléments ou projets) : chaque ligne devient une « tombe » en ligne. Renvoie les uids rejetés (version 3.16).
  async function tomber(table, cle, vide, s, maintenant) {
    const rejetes = [], tombe = {...vide, supprime: true, modifie_le: maintenant};
    while (s[cle].length) {
      const lot = s[cle].slice(0, LOT), refus = [];
      const sansBase = lot.filter(u => !bases[u]), avecBase = lot.filter(u => bases[u]);
      if (sansBase.length) { // version en ligne inconnue ici (rare) : comme avant
        const r = await client.from(table).update(tombe).in('id', sansBase);
        if (r.error) { verifierEnvoi(r); console.warn('IGTMAPSIG : suppression refusée', table, r.error.message); }
      }
      for (let i = 0; i < avecBase.length; i += PARALLELE) {
        await Promise.all(avecBase.slice(i, i + PARALLELE).map(async u => {
          const r = await client.from(table).update(tombe).eq('id', u).eq('modifie_le', bases[u]).select('id');
          if (r.error) { verifierEnvoi(r); console.warn('IGTMAPSIG : suppression refusée', table, r.error.message); }
          else if (!Array.isArray(r.data) || !r.data.length) refus.push(u);
        }));
      }
      const partis = lot.filter(u => !refus.includes(u));
      if (cle === 'e') {
        const chemins = partis.map(u => photos[u]).filter(Boolean);
        if (chemins.length) await client.storage.from('photos').remove(chemins);
      }
      partis.forEach(u => { delete emp[u]; delete photos[u]; delete bases[u]; });
      rejetes.push(...refus);
      s[cle] = s[cle].slice(lot.length);
      const actuel = suppressions(); // relue : une suppression faite pendant l'envoi reste dans la file
      actuel[cle] = actuel[cle].filter(u => !lot.includes(u));
      ecrire('sync-suppressions', actuel);
      garder();
    }
    return rejetes;
  }
  // Version 3.16 : des suppressions rejetées, car la version en ligne a changé depuis (sur un autre appareil) : elle revient ici.
  // Une ligne rejetée qui n'a pas changé (refusée par la base), ou déjà supprimée en ligne, est oubliée, comme avant.
  async function rendre(uidsP, forcesP, re) {
    const tousP = [...new Set([...uidsP, ...forcesP])];
    const rp = tousP.length ? verifier(await client.from('projets').select(COLS_P).in('id', tousP)).data : [];
    const change = r => !r.supprime && !memeHeure(r.modifie_le, bases[r.id]);
    const rpV = rp.filter(r => !r.supprime && (forcesP.has(r.id) || change(r))), reV = re.filter(change);
    [...tousP, ...re.map(r => r.id)].forEach(u => { delete emp[u]; delete photos[u]; delete bases[u]; });
    garder();
    if (rpV.length || reV.length) await appliquer(utilisateur.id, rpV, rpV, reV, [], [...rpV.map(r => r.nom || 'Mon projet'), ...reV.map(nomEnLigne)]);
  }

  // Envoyer : ce qui a changé sur cet appareil depuis le dernier envoi.
  async function envoyer() {
    const moi = utilisateur.id, maintenant = new Date().toISOString();
    await envoyerSuppressions(maintenant);
    if (!aEnvoyer) return;
    aEnvoyer = false; // une écriture pendant l'envoi le remettra à vrai
    const vus = new Set(touches);
    const dejaMoi = (await brut.projets()).some(p => p.uid === moi);
    await brut.donnerUids('projets', p => (p.id === 1 && !dejaMoi ? moi : nouvelUid()));
    await brut.donnerUids('points', () => nouvelUid());
    const ps = await brut.projets(), els = await brut.tous();
    // Les objets affichés reçoivent aussi leur uid (sinon une modification l'effacerait).
    [[projets, ps], [tousLesElements, els]].forEach(([liste, recs]) => {
      const m = new Map(recs.map(x => [x.id, x.uid]));
      liste.forEach(o => { if (!o.uid && m.get(o.id)) o.uid = m.get(o.id); });
    });
    const uidDe = id => (ps.find(p => p.id === id) || {}).uid;
    let refusesIci = 0;
    const psSales = ps.filter(p => !p.proprietaire && emp[p.uid] !== empProjet(p)); // le projet d'un autre chef ne part jamais d'ici
    // Version 3.16 : une ligne déjà en ligne ne la remplace que si elle n'a pas changé depuis ; sinon, elle est « rejetée » (plus bas).
    const envoiP = await envoyerLignes('projets', psSales.map(p => ligneProjet(p, maintenant)));
    envoiP.ok.forEach(k => { emp[psSales[k].uid] = empProjet(psSales[k]); });
    const rejetesP = envoiP.rejetes.map(k => psSales[k].uid), rejetesE = [];
    refusesIci += psSales.length - envoiP.ok.length - envoiP.rejetes.length;
    garder();
    const sales = els.filter(el => ecrivable(el, ps, moi) && emp[el.uid] !== empElement(el, uidDe));
    for (let i = 0; i < sales.length; i += LOT) {
      progression = 'Envoi : ' + Math.min(i + LOT, sales.length) + ' sur ' + sales.length;
      majPanneau();
      const prets = [];
      for (const el of sales.slice(i, i + LOT)) {
        const ancien = photos[el.uid] || null;
        let chemin = null;
        if (el.photo) {
          // Le nom du fichier change avec la photo : un autre appareil voit tout de suite qu'elle a changé.
          // La même photo garde son fichier, même s'il est rangé dans le dossier d'un autre membre de l'équipe.
          const h = hacher(el.photo);
          chemin = ancien && ancien.endsWith('-' + h + '.jpg') ? ancien : moi + '/' + el.uid + '-' + h + '.jpg';
          if (chemin !== ancien) {
            const {error} = await client.storage.from('photos').upload(chemin, octets(el.photo), {contentType: 'image/jpeg', upsert: true});
            if (error) {
              if (!error.status) throw coupure();
              if (error.status === 401) throw sessionFinie();
              console.warn('IGTMAPSIG : photo refusée', chemin, error.message);
              refusesIci++;
              continue;
            }
          }
        }
        prets.push({el, chemin, vieux: ancien && ancien !== chemin ? ancien : null});
      }
      const envoi = await envoyerLignes('elements', prets.map(x => ligneElement(x.el, uidDe(projetDe(x.el)), x.chemin, maintenant)));
      const vieux = [];
      envoi.ok.forEach(k => {
        const {el, chemin} = prets[k];
        emp[el.uid] = empElement(el, uidDe);
        if (chemin) photos[el.uid] = chemin; else delete photos[el.uid];
        if (prets[k].vieux) vieux.push(prets[k].vieux);
      });
      // Version 3.16 : rejeté (une autre version est arrivée en ligne) : sa nouvelle photo, envoyée pour rien, est retirée.
      const inutiles = envoi.rejetes.map(k => prets[k]).filter(x => x.chemin && x.chemin !== (photos[x.el.uid] || null)).map(x => x.chemin);
      if (inutiles.length) await client.storage.from('photos').remove(inutiles).catch(() => {});
      rejetesE.push(...envoi.rejetes.map(k => prets[k].el.uid));
      refusesIci += prets.length - envoi.ok.length - envoi.rejetes.length;
      garder();
      if (vieux.length) await client.storage.from('photos').remove(vieux); // l'ancienne photo d'un élément dont la photo a changé
    }
    progression = '';
    majTouches([], [...vus]); // ce qui a été noté pendant l'envoi (ici ou dans un autre onglet) reste à envoyer
    // Version 3.16 : des lignes rejetées : une autre version est arrivée en ligne entre-temps. On la reçoit tout de suite.
    if (rejetesP.length || rejetesE.length) refusesIci += await resoudre(moi, rejetesP, rejetesE);
    refuses = refusesIci;
    if (refuses) aEnvoyer = true; // on réessaiera à la prochaine synchronisation
    garder();
  }

  // Version 3.16 : des envois rejetés : une autre version est arrivée en ligne entre-temps (un autre appareil). On la reçoit tout de suite :
  // appliquer() garde les deux versions (copie « en conflit ») et prévient ; les copies partent juste après (aRefaire).
  // Renvoie le nombre de lignes vraiment refusées (la même version en ligne, ou plus visibles en ligne).
  async function resoudre(moi, uidsP, uidsE) {
    const rp = uidsP.length ? verifier(await client.from('projets').select(COLS_P).in('id', uidsP)).data : [];
    const re = uidsE.length ? verifier(await client.from('elements').select(COLS_E).in('id', uidsE)).data : [];
    const change = r => !memeHeure(r.modifie_le, bases[r.id]);
    const rpC = rp.filter(change), reC = re.filter(change);
    if (rpC.length || reC.length) { await appliquer(moi, rpC, rpC, reC, [], []); aRefaire = true; }
    return uidsP.length + uidsE.length - rpC.length - reC.length;
  }

  function planifier(delai) {
    clearTimeout(minuterie);
    minuterie = setTimeout(synchroniser, delai);
  }

  // Une seule synchronisation à la fois sur l'appareil, même avec IGTMAPSIG ouvert dans plusieurs onglets ou fenêtres (version 3.5).
  // Si un autre onglet synchronise trop longtemps, on abandonne cette fois-ci (« occupe ») et on réessaiera plus tard.
  function verrou(action) {
    if (!navigator.locks || !navigator.locks.request) return action(); // navigateur ancien : sans verrou, comme avant
    let lance = false;
    const arret = new AbortController(), minuteur = setTimeout(() => arret.abort(), ATTENTE);
    return navigator.locks.request('sig-ci-synchro', {signal: arret.signal}, () => { lance = true; clearTimeout(minuteur); return action(); })
      .catch(e => {
        clearTimeout(minuteur);
        if (lance) throw e; // l'erreur vient de la synchronisation elle-même
        if (arret.signal.aborted) throw Object.assign(new Error('Un autre onglet d’IGTMAPSIG synchronise.'), {occupe: true});
        return action(); // verrou refusé par le navigateur (cas très rare) : comme avant, sans verrou
      });
  }

  // Une synchronisation : d'abord recevoir, puis envoyer. Une seule à la fois.
  function synchroniser() {
    if (!client || !utilisateur) return Promise.resolve(false);
    if (enCours) { encore = true; return enCours; }
    clearTimeout(minuterie);
    enCours = (async () => {
      majPanneau();
      let occupe = false;
      try {
        if (typeof demarrage !== 'undefined') await Promise.resolve(demarrage).catch(() => {});
        if (navigator.onLine === false) throw coupure();
        await verrou(async () => {
          // Ce compte a été déconnecté dans un autre onglet (l'appareil a alors été vidé) : cette page se recharge, sans rien recevoir.
          if (lire('sync-compte', null) !== utilisateur.id) { location.reload(); throw Object.assign(new Error('Compte changé.'), {occupe: true}); }
          // Version 3.12 : d'abord le statut du compte. Pas approuvé : on ne reçoit et on n'envoie rien, les données restent ici
          // (sinon, la base en ligne ne montrant plus rien à ce compte, les projets partagés quitteraient l'appareil).
          annonceStatut = (await lireProfil()) || '';
          await lireNotifs().catch(() => {}); // version 3.13
          if ((monProfil() || {}).statut === 'EN_ATTENTE') await lireCartes().catch(() => {});
          if (maFiche === undefined || annonceStatut) await lireFiche().catch(() => {}); // version 3.15
          if (!approuve()) return;
          relire(); // ce qu'un autre onglet a reçu ou envoyé entre-temps
          if (touches.size) aEnvoyer = true; // des changements notés dans un autre onglet, peut-être fermé depuis
          aRefaire = false;
          await recevoir();
          await envoyer();
          // Version 3.16 : les copies « en conflit » (et ce qui est gardé) faites pendant l'envoi partent tout de suite.
          if (aRefaire) { aRefaire = false; await envoyer(); if (aRefaire) encore = true; } // encore un conflit : on recommence bientôt
        });
        if (approuve()) await chargerEquipes().catch(() => {});
        derniere = Date.now(); probleme = ''; horsLigne = false;
      } catch (e) {
        occupe = !!e.occupe;
        horsLigne = !!e.reseau;
        probleme = e.reseau || e.occupe ? '' : e.message || String(e);
        if (!e.reseau && !e.occupe) console.warn('IGTMAPSIG : synchronisation impossible', e);
      }
      progression = '';
      enCours = null;
      annonceStatut = '';
      majPanneau();
      if (encore || occupe) { encore = false; planifier(occupe ? 20000 : 1500); }
      rafraichirSiBesoin();
      return !probleme && !horsLigne && !occupe && approuve();
    })();
    return enCours;
  }

  // ---------- Plusieurs onglets ouverts (version 3.5) ----------
  // Un autre onglet (ou fenêtre) d’IGTMAPSIG a changé la base locale : cette page relit ses listes, pour afficher la même chose
  // et ne jamais réécrire une version dépassée. On attend qu'aucune bulle ne soit ouverte et qu'aucun enregistrement ne soit en cours ici.
  let aRafraichir = false, relecture = false, derniereEcriture = 0, minuterieR = null;
  const marquerChangement = () => ecrire('sync-changements', Date.now() + Math.random());
  const reessayer = (delai = 1500) => { clearTimeout(minuterieR); minuterieR = setTimeout(rafraichirSiBesoin, delai); };
  const fusion = (liste, recs) => { // les mêmes objets, mis à jour sur place : les bulles et les formulaires gardent les leurs
    const m = new Map(liste.map(o => [o.id, o]));
    return recs.map(r => { const o = m.get(r.id); if (!o) return r; Object.keys(o).forEach(k => { if (!(k in r)) delete o[k]; }); return Object.assign(o, r); });
  };
  async function rafraichirSiBesoin() {
    if (!aRafraichir || relecture || document.hidden || enCours) return; // page cachée : à son retour ; synchronisation : à sa fin
    if (document.querySelector('.leaflet-popup') || Date.now() - derniereEcriture < 1500) return reessayer();
    aRafraichir = false;
    relecture = true;
    const debut = Date.now();
    try {
      const [ps, els] = await Promise.all([brut.projets(), brut.tous()]);
      // Un enregistrement fait ici pendant la lecture, ou une synchronisation commencée : on recommencera un peu plus tard.
      if (derniereEcriture >= debut || enCours || !ps.length) aRafraichir = true;
      else {
        projets = fusion(projets, ps);
        tousLesElements = fusion(tousLesElements, els);
        majVue();
      }
    } catch (e) { console.warn('IGTMAPSIG : relecture impossible', e); }
    relecture = false;
    if (aRafraichir) reessayer();
  }
  function majVue() {
    if (!projets.some(p => p.id === projetActif)) ouvrirProjet([...projets].sort((a, b) => a.nom.localeCompare(b.nom, 'fr', {numeric: true}))[0].id);
    else { filtrerProjet(); afficher(); majPilule(); }
    if (document.body.classList.contains('projets') && typeof dessinerProjets === 'function') dessinerProjets();
  }

  // ---------- Les équipes (version 3.4) ----------
  // Une équipe a un nom, un code de 6 caractères à donner aux camarades, un chef (celui qui l'a créée) et des membres.
  // Un projet partagé avec une équipe est vu et complété par tous ses membres : la base en ligne le vérifie (règles RLS).
  // Créer, rejoindre, quitter une équipe et retirer un membre passent par 4 fonctions de la base (creer_equipe…).
  const echec = r => (!r.status ? 'Pas de connexion Internet : réessaie quand tu as du réseau.' : '⚠ ' + (r.error.message || 'Erreur du serveur.'));
  async function chargerEquipes() {
    if (!client || !utilisateur || !approuve()) return; // version 3.12 : les équipes, pour les comptes approuvés seulement
    const [e, m] = await Promise.all([client.from('equipes').select('id,nom,code,chef'), client.from('membres').select('equipe_id,user_id,pseudo')]);
    if (e.error || m.error) return; // sans réseau : on garde la liste connue
    equipes = e.data.map(q => ({...q, membres: m.data.filter(x => x.equipe_id === q.id).map(x => ({user_id: x.user_id, pseudo: x.pseudo}))
      .sort((a, b) => (a.user_id === q.chef ? -1 : b.user_id === q.chef ? 1 : a.pseudo.localeCompare(b.pseudo, 'fr')))}))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr', {numeric: true}));
    ecrire('sync-equipes', equipes);
    dessinerEquipes();
    dessinerPartage();
  }
  const nomEquipe = id => (equipes.find(q => q.id === id) || {}).nom || 'ton équipe';
  function pseudo(id) {
    for (const q of equipes) { const m = q.membres.find(x => x.user_id === id); if (m) return m.pseudo; }
    return 'un autre membre';
  }
  // Un élément ajouté par un autre membre : seuls son auteur et le chef de son projet peuvent le modifier ou le supprimer.
  function peutModifier(el) {
    if (!el || !el.auteur) return true;
    const moi = utilisateur ? utilisateur.id : lire('sync-compte', null);
    return el.auteur === moi || !(projets.find(p => p.id === projetDe(el)) || {}).proprietaire;
  }

  function dessinerEquipes() {
    const ul = $('cp-liste-equipes'), moi = utilisateur && utilisateur.id;
    ul.innerHTML = !equipes.length ? '<li class="cp-vide">Aucune équipe pour l\'instant.</li>' : equipes.map(q => {
      const chef = q.chef === moi;
      return '<li><b>' + esc(q.nom) + '</b> · code <code>' + esc(q.code) + '</code>' + (chef ? ' · tu es le chef' : '')
        + '<br><small>' + pluriel(q.membres.length, 'membre') + ' : ' + q.membres.map(m => esc(m.pseudo) + (m.user_id === q.chef ? ' (chef)' : '')
          + (chef && m.user_id !== moi ? ' <button type="button" class="cp-retirer" data-retirer="' + esc(q.id + '|' + m.user_id) + '" title="Retirer de l\'équipe">✕</button>' : '')).join(', ')
        + '</small><br><button type="button" data-quitter="' + esc(q.id) + '">' + (chef ? '🗑 Supprimer l\'équipe' : 'Quitter l\'équipe') + '</button></li>';
    }).join('');
  }

  // Dans « Mes projets » : partager le projet ouvert avec une équipe, ou savoir à quelle équipe il appartient.
  function dessinerPartage() {
    const zone = $('pr-equipe'), p = projets.find(x => x.id === projetActif);
    if (!utilisateur || !p) { zone.innerHTML = ''; return; }
    if (p.proprietaire) zone.innerHTML = '👥 Projet de l\'équipe « ' + esc(nomEquipe(p.equipe)) + ' », créé par ' + esc(pseudo(p.proprietaire))
      + '. Tu y ajoutes tes éléments ; seul son chef peut le renommer, le supprimer ou changer ses questions.';
    else if (p.equipe) zone.innerHTML = '👥 Partagé avec l\'équipe « ' + esc(nomEquipe(p.equipe)) + ' ». <button type="button" id="pr-departager">Ne plus partager</button>';
    else if (!approuve()) zone.innerHTML = '<small>Le partage avec une équipe s\'ouvrira quand ton compte sera approuvé.</small>';
    else if (equipes.length) zone.innerHTML = '<button type="button" id="pr-partager">👥 Partager avec l\'équipe</button>' + (equipes.length > 1
      ? '<select id="pr-choix-equipe">' + equipes.map(q => '<option value="' + esc(q.id) + '">' + esc(q.nom) + '</option>').join('') + '</select>'
      : ' « ' + esc(equipes[0].nom) + ' »');
    else zone.innerHTML = '<small>Pour collecter à plusieurs, crée ou rejoins une équipe dans « ☁ Mon compte ».</small>';
  }
  async function partager(equipe) {
    const p = projets.find(x => x.id === projetActif);
    if (!p || p.proprietaire) return;
    if (!confirm(equipe
      ? 'Partager « ' + p.nom + ' » avec l\'équipe « ' + nomEquipe(equipe) + ' » ?\n\nTous ses membres verront ce projet, ses éléments et leurs photos, et pourront y ajouter les leurs.'
      : 'Ne plus partager « ' + p.nom + ' » ?\n\nLes membres de l\'équipe ne le verront plus. Ce qu\'ils y ont ajouté reste dans ton projet.')) return;
    const {equipe: avant, ...reste} = p;
    try { await DB.modifierProjet(equipe ? {...reste, equipe} : reste); }
    catch (e) { alert('Impossible : ' + e.message); return; }
    if (equipe) p.equipe = equipe; else delete p.equipe;
    dessinerProjets();
    synchroniser();
  }
  $('pr-equipe').addEventListener('click', e => {
    if (e.target.id === 'pr-partager') partager($('pr-choix-equipe') ? $('pr-choix-equipe').value : equipes[0].id);
    if (e.target.id === 'pr-departager') partager(null);
  });

  function lirePseudo() {
    const p = $('cp-pseudo').value.trim().replace(/\s+/g, ' ');
    if (!p) { dire('Écris d\'abord ton prénom : c\'est ce que ton équipe verra.'); $('cp-pseudo').focus(); return null; }
    ecrire('sync-pseudo', p);
    return p;
  }
  $('cp-creer-equipe').onclick = () => agir(async () => {
    const nom = $('cp-nom-equipe').value.trim().replace(/\s+/g, ' '), moi = lirePseudo();
    if (!moi) return;
    if (!nom) { dire('Écris le nom de la nouvelle équipe, par exemple « Groupe TP Bouaké ».'); $('cp-nom-equipe').focus(); return; }
    const r = await client.rpc('creer_equipe', {nom_equipe: nom, mon_pseudo: moi});
    if (r.error) return dire(echec(r));
    $('cp-nom-equipe').value = '';
    await chargerEquipes();
    dire('✓ Équipe « ' + r.data.nom + ' » créée. Donne ce code à tes camarades : ' + r.data.code + '. Ensuite, partage un projet avec elle dans 🗂 Mes projets.');
  });
  $('cp-rejoindre').onclick = () => agir(async () => {
    const code = $('cp-code').value.toUpperCase().replace(/\s/g, ''), moi = lirePseudo();
    if (!moi) return;
    if (!/^[A-Z0-9]{6}$/.test(code)) { dire('Le code d\'une équipe a 6 caractères, par exemple K7M2QX.'); $('cp-code').focus(); return; }
    dire('Recherche de l\'équipe…');
    const r = await client.rpc('rejoindre_equipe', {code_equipe: code, mon_pseudo: moi});
    if (r.error) return dire(echec(r));
    if (!r.data) return dire('Aucune équipe n\'a ce code. Vérifie-le avec ton chef d\'équipe.');
    $('cp-code').value = '';
    await chargerEquipes();
    dire('✓ Tu as rejoint l\'équipe « ' + r.data.nom + ' ». Ses projets partagés arrivent sur cet appareil.');
    aEnvoyer = true;
    await synchroniser();
  });
  $('cp-liste-equipes').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.quitter) agir(async () => {
      const q = equipes.find(x => x.id === b.dataset.quitter), chef = q && q.chef === utilisateur.id;
      if (!q || !confirm(chef
        ? 'Supprimer l\'équipe « ' + q.nom + ' » ?\n\nSes membres ne verront plus les projets que tu as partagés avec elle. Tes projets et leurs éléments restent à toi.'
        : 'Quitter l\'équipe « ' + q.nom + ' » ?\n\nSes projets partagés seront retirés de cet appareil. Ce que tu y as ajouté reste dans le projet de l\'équipe.')) return;
      const r = await client.rpc('quitter_equipe', {e: q.id});
      if (r.error) return dire(echec(r));
      await chargerEquipes();
      dire(chef ? '✓ Équipe « ' + q.nom + ' » supprimée.' : '✓ Tu as quitté l\'équipe « ' + q.nom + ' ».');
      aEnvoyer = true;
      await synchroniser();
    });
    if (b.dataset.retirer) agir(async () => {
      const [id, membre] = b.dataset.retirer.split('|'), q = equipes.find(x => x.id === id), nom = pseudo(membre);
      if (!q || !confirm('Retirer ' + nom + ' de l\'équipe « ' + q.nom + ' » ?\n\n' + nom + ' ne verra plus les projets partagés avec elle.')) return;
      const r = await client.rpc('retirer_membre', {e: id, membre});
      if (r.error) return dire(echec(r));
      await chargerEquipes();
      dire('✓ ' + nom + ' ne fait plus partie de l\'équipe « ' + q.nom + ' ».');
    });
  });
  $('cp-pseudo').value = lire('sync-pseudo', '') || '';

  // ---------- Effacer l'appareil (déconnexion) ----------
  async function effacerAppareil() {
    const effacer = async () => {
      await brut.toutEffacer();
      ['sync-compte', 'sync-empreintes', 'sync-photos', 'sync-touches', 'sync-curseur', 'sync-suppressions', 'sync-equipes', 'sync-pseudo', 'sync-format', 'sync-profil', 'sync-sans-profils', 'sync-notifs', 'sync-notif-vue', 'sync-cartes', 'projet-actif', 'sync-bases', 'rapport-textes', 'fiche-textes']
        .forEach(k => ecrire(k, null));
      emp = {}; photos = {}; bases = {}; touches = new Set(); equipes = []; profil = null; notifs = []; cartes = [];
    };
    // Jamais pendant la synchronisation d'un autre onglet (elle remettrait des données dans l'appareil vidé).
    await verrou(effacer).catch(e => { if (e && e.occupe) return effacer(); throw e; });
  }

  async function deconnecter() {
    if (!utilisateur) return;
    await synchroniser();
    if (!approuve()) { // version 3.12 : rien n'est en ligne, donc rien n'est retiré de l'appareil (ce serait perdu)
      if (!confirm('Te déconnecter ?\n\nTon compte n\'est pas approuvé : tes projets et tes éléments ne sont pas en ligne. '
        + 'Ils restent donc sur cet appareil (ils ne sont pas effacés).')) return;
      await client.auth.signOut({scope: 'local'}).catch(() => {});
      try { localStorage.removeItem(CLE_SESSION); } catch (e) {}
      ['sync-profil', 'sync-sans-profils', 'sync-notifs', 'sync-notif-vue', 'sync-cartes'].forEach(k => ecrire(k, null));
      location.reload();
      return;
    }
    const n = enAttente();
    const message = n
      ? '⚠ ' + pluriel(n, 'changement') + (n > 1 ? ' ne sont' : ' n\'est') + ' pas encore en ligne (pas de connexion ?).\n\nSi tu te déconnectes maintenant, '
        + (n > 1 ? 'ils seront perdus' : 'il sera perdu') + '. Te déconnecter quand même ?'
      : 'Te déconnecter ?\n\nTes projets, tes éléments et leurs photos restent dans ton compte en ligne. Ils seront retirés de cet appareil, '
        + 'et reviendront quand tu te reconnecteras. (Les fichiers importés et la carte gardée hors ligne restent.)';
    if (!confirm(message)) return;
    await client.auth.signOut({scope: 'local'}).catch(() => {});
    try { localStorage.removeItem(CLE_SESSION); } catch (e) {} // même sans réseau
    await effacerAppareil();
    location.reload();
  }

  // ---------- Le panneau « ☁ Mon compte » ----------
  // Version 3.12 : les mêmes règles que celles réglées dans Supabase (10 caractères au moins, minuscule, majuscule, chiffre, symbole).
  const SYMBOLES = '!@#$%^&*()_+-=[]{};\'\\:"|<>?,./`~';
  const REGLE_MDP = 'au moins 10 caractères, avec une minuscule, une majuscule, un chiffre et un symbole (par exemple - ! ? @ #)';
  const mdpSolide = m => [...m].length >= 10 && /[a-z]/.test(m) && /[A-Z]/.test(m) && /[0-9]/.test(m) && [...m].some(c => SYMBOLES.includes(c));
  const MESSAGES = {
    invalid_credentials: 'E-mail ou mot de passe incorrect.',
    email_not_confirmed: 'Ton adresse n\'est pas encore confirmée : ouvre l\'e-mail reçu et touche le lien (regarde aussi dans les spams).',
    user_already_exists: 'Ce compte existe déjà : touche « Se connecter ».',
    email_exists: 'Ce compte existe déjà : touche « Se connecter ».',
    weak_password: 'Mot de passe trop faible : il faut ' + REGLE_MDP + '.',
    same_password: 'C\'est déjà ton mot de passe : choisis-en un autre.',
    over_email_send_rate_limit: 'Trop d\'e-mails envoyés pour le moment. Attends une heure, puis réessaie.',
    over_request_rate_limit: 'Trop d\'essais d\'un coup. Attends quelques minutes, puis réessaie.',
    email_address_invalid: 'Cette adresse e-mail n\'est pas acceptée.',
    email_address_not_authorized: 'Le serveur ne peut pas encore envoyer d\'e-mail à cette adresse (pour l\'instant, seule l\'adresse du compte Supabase en reçoit).',
    signup_disabled: 'La création de comptes est fermée pour le moment.'
  };
  function traduire(e) {
    if (!e) return '';
    if (MESSAGES[e.code]) return MESSAGES[e.code];
    if (/not authorized/i.test(e.message || '')) return MESSAGES.email_address_not_authorized;
    if (e.reseau || !e.status) return 'Pas de connexion Internet : réessaie quand tu as du réseau.';
    return 'Erreur : ' + (e.message || e);
  }
  const dire = t => { $('cp-message').textContent = t || ''; };

  // « Ma demande » (version 3.12) : le statut du compte, avec ce que ça change. Le motif est écrit par l'administrateur (textContent).
  const STATUTS = {
    EN_ATTENTE: ['⏳ Demande en attente de validation', '⏳ En attente'],
    REFUSE: ['⛔ Demande refusée', '⛔ Refusé'],
    SUSPENDU: ['⏸️ Compte suspendu', '⏸️ Suspendu'],
    EXCLU: ['🚫 Compte exclu', '🚫 Exclu']
  };
  const ROLES = {etudiant: 'étudiant', professionnel: 'professionnel de l\'éducation', admin: 'administrateur'};
  function dessinerDemande() {
    const p = monProfil();
    $('cp-demande').style.display = p ? '' : 'none';
    $('cp-equipes').style.display = approuve() ? '' : 'none';
    if (!p) return;
    const nom = [p.prenom, p.nom].filter(Boolean).join(' ');
    if (p.statut === 'APPROUVE') {
      $('cp-statut').textContent = '✅ Compte approuvé' + (ROLES[p.role] ? ' : ' + ROLES[p.role] : '');
      $('cp-statut-detail').textContent = nom;
      return;
    }
    const motif = p.motif ? 'Motif : ' + p.motif + (/[.!?…]$/.test(p.motif) ? ' ' : '. ') : '';
    $('cp-statut').textContent = (STATUTS[p.statut] || STATUTS.EN_ATTENTE)[0];
    $('cp-statut-detail').textContent = p.statut === 'REFUSE' ? motif + 'Avec ce compte, la carte reste fermée. Ce qui est sur cet appareil y reste.'
      : p.statut === 'SUSPENDU' ? motif + 'Pendant la suspension, la carte est fermée, et rien ne part en ligne ni n\'en arrive. Tes données sont gardées, ici et en ligne.'
      : p.statut === 'EXCLU' ? motif + 'Ce compte ne peut plus ouvrir IGTMAPSIG. Ce qui est sur cet appareil y reste.'
      : 'Demande de compte' + (ROLES[p.categorie] ? ' ' + ROLES[p.categorie] : '') + (nom ? ', au nom de ' + nom : '') + '. '
        + 'L\'administrateur d’IGTMAPSIG doit l\'approuver : la carte s\'ouvrira dès que ton compte sera approuvé, et tu seras prévenu ici. '
        + 'Ce qui est déjà sur cet appareil y reste, et partira en ligne après l\'approbation.';
  }

  function majPanneau() {
    const dedans = !!utilisateur, n = enAttente();
    const attente = !dedans && !premierEtat && !!sessionGardee(); // la session gardée sur l'appareil se prépare
    const p = dedans && monProfil(), court = p && p.statut !== 'APPROUVE' ? (STATUTS[p.statut] || STATUTS.EN_ATTENTE)[1] : '';
    $('cp-dehors').style.display = dedans || recuperation || attente ? 'none' : '';
    $('cp-dedans').style.display = dedans && !recuperation ? '' : 'none';
    $('cp-recup').style.display = recuperation ? '' : 'none';
    $('cp-qui').textContent = dedans ? utilisateur.email || '' : '';
    $('cp-etat').textContent = attente ? '🔄 Préparation de ton compte…' : !dedans || recuperation ? ''
      : enCours ? '🔄 ' + (progression || 'Synchronisation en cours…')
      : probleme ? '⚠ La synchronisation n\'a pas marché : ' + probleme
      : !p && !carteOuverte() ? (horsLigne ? '📵 Pas de réseau : connecte-toi à Internet pour vérifier ton compte une première fois.' : '')
      : court ? (horsLigne ? '📵 Pas de réseau : ton statut sera revérifié au retour de la connexion.' : derniere ? 'Statut vérifié à ' + heure(derniere) + '.' : '')
      : (n ? '⏳ ' + pluriel(n, 'changement') + (horsLigne ? (n > 1 ? ' attendent' : ' attend') + ' le réseau pour partir.' : ' à envoyer.')
        : '✓ Tout est en ligne.') + (derniere ? ' Dernière synchronisation : ' + heure(derniere) + '.' : '');
    const nonLues = dedans ? notifs.filter(x => !x.read_at).length : 0;
    $('pr-compte').textContent = (!dedans ? '☁ Mon compte' : court ? '☁ ' + court : n ? '☁ ' + n + ' à envoyer' : '☁ En ligne ✓')
      + (nonLues ? ' · 🔔' + nonLues : '');
    $('cp-admin').hidden = !(p && p.role === 'admin' && p.statut === 'APPROUVE'); // la base vérifie de son côté (rôle + double authentification)
    $('cp-pro').hidden = !(p && p.role === 'professionnel' && p.statut === 'APPROUVE'); // version 3.15 : la base décide de ce qu'il voit
    montrerFiche();
    dessinerDemande();
    dessinerNotifs();
    dessinerCartes();
    $('cp-entree-texte').hidden = dedans || attente || recuperation;
    majVerrou();
  }

  async function ouvrir() {
    map.closePopup();
    if (typeof fermerHorsLigne === 'function') fermerHorsLigne();
    document.body.classList.remove(...AUTRES_PANNEAUX);
    document.body.classList.add('compte');
    majPanneau();
    dessinerEquipes();
    if (client) {
      lireProfil().catch(() => {})
        .then(() => Promise.all([lireNotifs().catch(() => {}), (monProfil() || {}).statut === 'EN_ATTENTE' ? lireCartes().catch(() => {}) : null,
          maFiche === undefined ? lireFiche().catch(() => {}) : null]))
        .then(() => { majPanneau(); return chargerEquipes(); }).catch(() => {});
      return;
    }
    dire('Préparation…');
    try { await charger(); await client.auth.getSession(); dire(''); }
    catch (e) { dire('Le compte ne se prépare pas : vérifie ta connexion à Internet, puis rouvre ce panneau.'); }
    majPanneau();
  }

  // Un bouton du panneau : les boutons attendent la fin de l'action (pas de double envoi).
  async function agir(action) {
    const boutons = [...document.querySelectorAll('#panneau-compte button')];
    boutons.forEach(b => { b.disabled = true; });
    try { await charger(); await action(); }
    catch (e) { dire(traduire(e)); }
    finally { boutons.forEach(b => { b.disabled = false; }); majPanneau(); }
  }
  function lireChamps(pourCreer) {
    const email = $('cp-email').value.trim(), password = $('cp-mdp').value;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { dire('Écris ton adresse e-mail en entier (par exemple kouame@gmail.com).'); $('cp-email').focus(); return null; }
    if (pourCreer ? !mdpSolide(password) : !password) {
      dire(pourCreer ? 'Choisis un mot de passe que toi seul connais, avec ' + REGLE_MDP + '.' : 'Écris ton mot de passe.');
      $('cp-mdp').focus();
      return null;
    }
    return {email, password};
  }
  // Version 3.12 : la demande de compte (catégorie, prénom, nom). Elle part avec l'inscription ; la base en ligne la range dans
  // « profiles », avec le statut EN_ATTENTE. Elle ne donne aucun droit : c'est l'administrateur qui approuve et choisit le rôle.
  function lireDemande() {
    const choix = document.querySelector('input[name="cp-categorie"]:checked');
    const prenom = $('cp-prenom').value.trim().replace(/\s+/g, ' '), nom = $('cp-nom').value.trim().replace(/\s+/g, ' ');
    if (!choix) { dire('Dis qui tu es : étudiant ou professionnel de l\'éducation.'); $('cp-cat-etudiant').focus(); return null; }
    if (!prenom) { dire('Écris ton prénom.'); $('cp-prenom').focus(); return null; }
    if (!nom) { dire('Écris ton nom.'); $('cp-nom').focus(); return null; }
    return {categorie: choix.value, prenom, nom};
  }

  $('pr-compte').onclick = ouvrir;
  $('cp-fermer').onclick = () => { if (!document.body.classList.contains('verrou')) document.body.classList.remove('compte'); };
  $('cp-connexion').onclick = () => agir(async () => {
    const champs = lireChamps(false);
    if (!champs) return;
    dire('Connexion…');
    const {data, error} = await client.auth.signInWithPassword(champs);
    if (error) return dire(traduire(error));
    $('cp-mdp').value = '';
    dire('✓ Connecté.' + (data && data.weakPassword
      ? ' Ton mot de passe ne suit plus les règles d’IGTMAPSIG (' + REGLE_MDP + ') : pense à en choisir un nouveau avec « Mot de passe oublié ? ».' : ''));
  });
  $('cp-creer').onclick = () => agir(async () => {
    if ($('cp-creation').hidden) { // premier appui : ce qu'il faut en plus pour une demande de compte (version 3.12)
      $('cp-creation').hidden = false;
      $('cp-mdp').autocomplete = 'new-password';
      dire('Pour créer ton compte, dis qui tu es, écris ton prénom et ton nom, puis touche encore « Créer un compte ».');
      return;
    }
    const champs = lireChamps(true);
    if (!champs) return;
    const demande = lireDemande();
    if (!demande) return;
    dire('Création du compte…');
    const {data, error} = await client.auth.signUp({...champs, options: {emailRedirectTo: adresseApp(), data: demande}});
    if (error) return dire(traduire(error));
    if (data.user && Array.isArray(data.user.identities) && !data.user.identities.length) return dire(MESSAGES.user_already_exists);
    $('cp-mdp').value = '';
    dire(data.session ? '✓ Compte créé : tu es connecté. Ta demande va être examinée par l\'administrateur : la carte s\'ouvrira dès qu\'elle sera approuvée.'
      : '✓ Compte créé. Ouvre l\'e-mail envoyé à ' + champs.email + ' et touche le lien pour confirmer ton adresse : IGTMAPSIG s\'ouvrira, connecté. '
        + '(Regarde aussi dans les spams.) Ta demande sera ensuite examinée par l\'administrateur.');
  });
  $('cp-oubli').onclick = () => agir(async () => {
    const email = $('cp-email').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { dire('Écris d\'abord ton adresse e-mail, puis touche « Mot de passe oublié ? ».'); $('cp-email').focus(); return; }
    const {error} = await client.auth.resetPasswordForEmail(email, {redirectTo: adresseApp()});
    dire(error ? traduire(error) : 'Si un compte existe avec cette adresse, un e-mail vient de partir : ouvre-le et touche le lien pour choisir un nouveau mot de passe. (Regarde aussi dans les spams.)');
  });
  $('cp-changer').onclick = () => agir(async () => {
    const password = $('cp-nouveau').value;
    if (!mdpSolide(password)) { dire('Le mot de passe doit avoir ' + REGLE_MDP + '.'); return; }
    const {error} = await client.auth.updateUser({password});
    if (error) return dire(traduire(error));
    recuperation = false;
    $('cp-nouveau').value = '';
    dire('✓ Mot de passe changé. Tu es connecté.');
  });
  $('cp-synchro').onclick = () => agir(async () => { dire(''); aEnvoyer = true; await synchroniser(); });
  // Version 3.13 : envoyer sa carte (pendant la demande) : le fichier va dans son dossier privé, puis la base l'enregistre
  $('cp-envoyer-carte').onclick = () => agir(async () => {
    const fichier = $('cp-fichier-carte').files[0], type = $('cp-type-carte').value;
    if (!fichier) return dire('Choisis d\'abord la photo ou le PDF de ta carte.');
    let corps = fichier, genre = fichier.type, ext = 'pdf';
    if (genre !== 'application/pdf') {
      if (!/^image\/(jpeg|png)$/.test(genre) && !/\.(jpe?g|png)$/i.test(fichier.name)) return dire('Envoie une photo (JPEG ou PNG) ou un PDF.');
      try { corps = await reduireImage(fichier); } catch (e) { return dire(e.message); }
      genre = 'image/jpeg'; ext = 'jpg';
    }
    if (corps.size > 5 * 1024 * 1024) return dire('Le fichier dépasse 5 Mo : envoie une photo plus légère ou un PDF plus petit.');
    dire('Envoi de la carte…');
    const chemin = utilisateur.id + '/' + crypto.randomUUID() + '.' + ext;
    const octetsCarte = new Uint8Array(await corps.arrayBuffer()); // envoyés tels quels, avec leur type (PDF, JPEG)
    const envoi = await client.storage.from('justificatifs').upload(chemin, octetsCarte, {contentType: genre, upsert: false});
    if (envoi.error) return dire(envoi.error.statusCode ? '⚠ L\'envoi est refusé : ' + envoi.error.message : traduire(envoi.error));
    const {error} = await client.rpc('ajouter_justificatif', {type_doc: type, chemin_fichier: chemin});
    if (error) return dire('⚠ ' + error.message);
    $('cp-fichier-carte').value = '';
    await lireCartes();
    dire('✓ Carte envoyée. L\'administrateur va l\'examiner : tu seras prévenu ici.');
  });
  $('cp-notifs-lues').onclick = () => agir(async () => {
    const {error} = await client.from('notifications').update({read_at: new Date().toISOString()}).is('read_at', null);
    if (error) return dire('⚠ ' + error.message);
    await lireNotifs();
  });
  $('cp-admin').onclick = () => { if (typeof Admin !== 'undefined') Admin.ouvrir(); }; // admin.js (const Admin n'est pas dans window)
  $('cp-pro').onclick = () => { if (typeof Pro !== 'undefined') Pro.ouvrir(); }; // pro.js (version 3.15)
  $('cp-deconnexion').onclick = () => agir(deconnecter);

  // Un autre panneau s'ouvre : celui-ci se ferme (ils sont au même endroit).
  new MutationObserver(() => {
    const c = document.body.classList;
    if (c.contains('compte') && AUTRES_PANNEAUX.some(x => c.contains(x))) c.remove('compte');
  }).observe(document.body, {attributes: true, attributeFilter: ['class']});

  // ---------- Les changements faits dans l'application (db.js) préviennent la synchronisation ----------
  function signaler(plus, moins = []) {
    aEnvoyer = true;
    derniereEcriture = Date.now();
    marquerChangement(); // les autres onglets d’IGTMAPSIG relisent la base locale
    if (!lire('sync-compte', null)) return; // pas encore de compte sur cet appareil : rien à compter
    majTouches(plus, moins);
    if (utilisateur) { planifier(4000); majPanneau(); }
  }
  // Une modification garde toujours l'uid déjà donné, et l'auteur (ou le chef) venu du compte en ligne,
  // même si l'objet modifié vient d'un onglet qui ne les connaissait pas encore (version 3.5).
  async function retrouverUid(magasin, p) {
    const champ = magasin === 'projets' ? 'proprietaire' : 'auteur';
    if (p.id == null || (p.uid && p[champ])) return;
    const ancien = await (magasin === 'projets' ? brut.projet(p.id) : brut.element(p.id)).catch(() => null);
    if (!ancien) return;
    if (!p.uid && ancien.uid) p.uid = ancien.uid;
    if (!p[champ] && ancien[champ]) p[champ] = ancien[champ];
  }
  async function uidElement(id) {
    const o = tousLesElements.find(x => x.id === id);
    if (o && o.uid) return o.uid;
    const r = await brut.element(id).catch(() => null);
    return r && r.uid;
  }
  function noterSuppressions(uidProjet, uids) { // seulement ce qui est déjà en ligne
    const s = suppressions(), e = lire('sync-empreintes', {}); // relue : un autre onglet a pu l'envoyer entre-temps
    const enLigne = u => !!u && (emp[u] !== undefined || e[u] !== undefined);
    uids.forEach(u => { if (enLigne(u) && !s.e.includes(u)) s.e.push(u); });
    if (enLigne(uidProjet) && !s.p.includes(uidProjet)) s.p.push(uidProjet);
    ecrire('sync-suppressions', s);
  }
  DB.ajouter = p => { if (!p.uid) p.uid = nouvelUid(); return brut.ajouter(p).then(r => { signaler(['e:' + r]); return r; }); };
  DB.importer = liste => { liste.forEach(p => { if (!p.uid) p.uid = nouvelUid(); }); return brut.importer(liste).then(r => { signaler([]); return r; }); };
  DB.modifier = p => retrouverUid('points', p).then(() => brut.modifier(p)).then(r => { signaler(['e:' + p.id]); return r; });
  DB.supprimer = async id => {
    const u = await uidElement(id);
    const r = await brut.supprimer(id);
    noterSuppressions(null, [u]);
    signaler([], ['e:' + id]);
    return r;
  };
  DB.ajouterProjet = p => { if (!p.uid) p.uid = nouvelUid(); return brut.ajouterProjet(p).then(r => { signaler(['p:' + r]); return r; }); };
  DB.modifierProjet = p => retrouverUid('projets', p).then(() => brut.modifierProjet(p)).then(r => { signaler(['p:' + p.id]); return r; });
  DB.supprimerProjet = async (id, ids) => {
    const p = projets.find(x => x.id === id) || await brut.projet(id).catch(() => null);
    const uids = await Promise.all(ids.map(uidElement));
    const r = await brut.supprimerProjet(id, ids);
    noterSuppressions(p && p.uid, uids);
    signaler([], ['p:' + id, ...ids.map(i => 'e:' + i)]);
    return r;
  };

  // ---------- Au démarrage ----------
  const retour = location.hash; // un lien reçu par e-mail ramène ici avec des informations après « # »
  if (/error_description=/.test(retour)) {
    // Lien périmé ou déjà utilisé : on l'explique, et on retire ces informations de l'adresse.
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    ouvrir().then(() => dire('Ce lien n\'est plus valable (il a expiré ou a déjà servi). Connecte-toi avec ton e-mail et ton mot de passe, '
      + 'ou touche « Mot de passe oublié ? » pour recevoir un nouveau lien.'));
  } else if (/access_token=/.test(retour)) {
    charger().then(() => client.auth.getSession()).then(({data}) => {
      if (!data.session || recuperation || /type=recovery/.test(retour)) return;
      ouvrir();
      dire(/type=signup/.test(retour) ? '✓ Ton adresse est confirmée : tu es connecté.' : '✓ Tu es connecté.');
    }).catch(() => {});
  } else if (lire(CLE_SESSION, null)) charger().catch(() => {}); // déjà connecté : on prépare la synchronisation
  window.addEventListener('online', () => { if (utilisateur) planifier(1000); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    rafraichirSiBesoin();
    if (utilisateur && Date.now() - derniere > 60000) planifier(500);
  });
  // Ce qu'un autre onglet (ou fenêtre) d’IGTMAPSIG vient de changer sur cet appareil (version 3.5).
  window.addEventListener('storage', e => {
    if (e.storageArea !== localStorage) return;
    if (e.key === 'sync-changements') { aRafraichir = true; reessayer(300); }
    else if (e.key === 'sync-touches') { touches = new Set(lire('sync-touches', [])); majPanneau(); }
    else if (e.key === 'sync-equipes') { equipes = lire('sync-equipes', []); dessinerEquipes(); dessinerPartage(); }
    else if (e.key === 'sync-profil' || e.key === 'sync-sans-profils') { profil = lire('sync-profil', null); majPanneau(); dessinerPartage(); }
    else if (e.key === 'sync-notifs' || e.key === 'sync-cartes') { notifs = lire('sync-notifs', []); cartes = lire('sync-cartes', []); majPanneau(); }
    else if (e.key === 'sync-compte' && e.oldValue && e.newValue !== e.oldValue) location.reload(); // déconnexion (ou autre compte) dans un autre onglet
  });
  setInterval(() => { if (utilisateur && !document.hidden && navigator.onLine !== false && !enCours) synchroniser(); }, 2 * 60000);
  majPanneau();

  // Pour admin.js (version 3.13) : le même client Supabase et le même profil
  const interne = {client: () => client, charger, profil: () => monProfil(), utilisateur: () => utilisateur, lireListes, formulaireFiche, STATUTS_PRO};
  return {synchroniser, ouvrir, peutModifier, pseudo, dessinerPartage, interne, etat: () => ({connecte: !!utilisateur, email: utilisateur && utilisateur.email, enAttente: enAttente(), enCours: !!enCours, probleme, horsLigne, derniere,
    statut: (monProfil() || {}).statut || null, approuve: approuve(), notifs: notifs.length, cartes: cartes.length, ouverte: carteOuverte()})};
})();
