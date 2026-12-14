// SIG CI : le compte et la sauvegarde en ligne (phase 9, version 3.3).
// Avec un compte (adresse e-mail + mot de passe), tes projets, tes points, lignes, zones et leurs photos sont copiés en ligne
// (Supabase, serveurs en Europe). Connecte-toi avec le même compte sur un autre appareil, par exemple l'ordinateur : tout y revient.
// Sans réseau, rien ne change : les changements attendent sur l'appareil et partent tout seuls quand la connexion revient.
// Chaque compte ne voit que ses propres données : la base en ligne le vérifie à chaque demande (règles RLS),
// et les photos sont rangées dans un espace privé. Les fichiers importés (📂) et la carte gardée hors ligne restent sur l'appareil.
// La bibliothèque js/supabase.js (supabase-js 2.119.2, licence MIT) n'est chargée que si on a un compte ou qu'on ouvre ce panneau.
// Comment ça marche : chaque projet et chaque élément reçoit un identifiant universel (uid), le même sur tous les appareils.
// À chaque échange, une « empreinte » (un résumé de son contenu) est gardée : si l'empreinte change, il est à renvoyer.
// Si un élément a changé à la fois ici et sur un autre appareil, c'est la version de cet appareil qui gagne.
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
  const AUTRES_PANNEAUX = ['table', 'thematique', 'miseenpage', 'recherche', 'projets', 'questions', 'export', 'horsligne'];

  const brut = {...DB}; // les fonctions d'origine de db.js ; celles de DB (plus bas) préviennent aussi la synchronisation
  let client = null, chargement = null, utilisateur = null, recuperation = false;
  let enCours = null, encore = false, aEnvoyer = true, minuterie = null;
  let derniere = 0, probleme = '', horsLigne = false, refuses = 0, progression = '';

  // ---------- Petits outils ----------
  const lire = (cle, defaut) => { try { const v = localStorage.getItem(cle); return v == null ? defaut : JSON.parse(v); } catch (e) { return defaut; } };
  const ecrire = (cle, v) => { try { if (v == null) localStorage.removeItem(cle); else localStorage.setItem(cle, JSON.stringify(v)); } catch (e) {} };
  let emp = lire('sync-empreintes', {}), photos = lire('sync-photos', {}), touches = new Set(lire('sync-touches', []));
  const garder = () => { ecrire('sync-empreintes', emp); ecrire('sync-photos', photos); ecrire('sync-touches', [...touches]); };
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
  const donneesDe = el => { const {id, uid, projet, photo, ...d} = el; return d; };
  const cleDonnees = (d, uidProjet) => hacher(stable(d)) + '|' + (uidProjet || '');
  const empElement = (el, uidDe) => cleDonnees(donneesDe(el), uidDe(projetDe(el))) + '|' + sigPhoto(el.photo);
  const empProjet = p => { const {id, uid, nom, ...d} = p; return hacher(stable({...d, nom: nom || ''})); };
  const empProjetEnLigne = r => hacher(stable({...(r.donnees || {}), nom: r.nom || ''}));

  // La forme de l'élément en GeoJSON (longitude d'abord), comme dans l'export : lisible directement depuis la base en ligne.
  function geometrie(el) {
    const lngLat = c => [c[1], c[0]], type = typeDe(el), c = el.coords || [];
    if (type === 'point') return {type: 'Point', coordinates: [el.lng, el.lat]};
    if (type === 'ligne') return {type: 'LineString', coordinates: c.map(lngLat)};
    return {type: 'Polygon', coordinates: [c.length ? [...c, c[0]].map(lngLat) : []]};
  }
  const ligneProjet = (p, maintenant) => { const {id, uid, nom, ...d} = p; return {id: uid, nom: nom || '', donnees: d, supprime: false, modifie_le: maintenant}; };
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
  }

  // ---------- La synchronisation ----------
  function verifier(r) {
    if (!r.error) return r;
    if (!r.status) throw coupure();
    if (r.status === 401) throw sessionFinie();
    throw new Error(r.error.message || 'Erreur du serveur');
  }
  async function lireTout(table, colonnes, depuis) {
    const lignes = [];
    for (let debut = 0; ; debut += PAGE) {
      let q = client.from(table).select(colonnes).order('modifie_le').order('id').range(debut, debut + PAGE - 1);
      if (depuis) q = q.gt('modifie_le', depuis);
      const r = verifier(await q);
      lignes.push(...r.data);
      if (r.data.length < PAGE) return lignes;
    }
  }
  // Envoie des lignes (projets ou éléments) ; renvoie les numéros de celles qui sont passées.
  // Si le serveur en refuse une, les autres partent quand même, une par une.
  async function inserer(table, lignes) {
    if (!lignes.length) return [];
    const r = await client.from(table).upsert(lignes, {onConflict: 'id'});
    if (!r.error) return lignes.map((x, i) => i);
    verifierEnvoi(r);
    if (lignes.length === 1) { console.warn('SIG CI : envoi refusé', table, r.error.message); return []; }
    const ok = [];
    for (let i = 0; i < lignes.length; i++) {
      const u = await client.from(table).upsert([lignes[i]], {onConflict: 'id'});
      if (!u.error) ok.push(i); else { verifierEnvoi(u); console.warn('SIG CI : envoi refusé', table, u.error.message); }
    }
    return ok;
  }
  function verifierEnvoi(r) {
    if (!r.status) throw coupure();
    if (r.status === 401) throw sessionFinie();
  }
  async function telecharger(chemin) {
    const {data, error} = await client.storage.from('photos').download(chemin);
    if (!error) return versDataURL(data);
    if (!error.status) throw coupure();
    if (error.status === 400 || error.status === 404) { console.warn('SIG CI : photo absente en ligne', chemin); return ''; }
    if (error.status === 401) throw sessionFinie();
    throw new Error(error.message || 'Photo impossible à recevoir');
  }

  // Recevoir : ce qui a changé en ligne depuis la dernière fois (un autre appareil, par exemple).
  async function recevoir() {
    const moi = utilisateur.id, s = suppressions(), curseur = lire('sync-curseur', null);
    const t = curseur ? Date.parse(curseur) : NaN;
    const depuis = isFinite(t) ? new Date(t - MARGE).toISOString() : null; // sans date lisible : on relit tout
    const rp = await lireTout('projets', 'id,nom,donnees,supprime,modifie_le', depuis);
    const re = await lireTout('elements', 'id,projet_id,type,donnees,photo,supprime,modifie_le', depuis);
    const plusTard = [...rp, ...re].reduce((m, r) => (r.modifie_le > m ? r.modifie_le : m), curseur || '');
    // Ce qui est déjà pareil ici (par exemple ce que cet appareil vient d'envoyer) est laissé de côté, sans rien relire.
    const aVoir = r => (r.supprime ? emp[r.id] !== undefined : true);
    const projetsRecus = rp.filter(r => !s.p.includes(r.id) && aVoir(r) && (r.supprime || emp[r.id] !== empProjetEnLigne(r)));
    const elementsRecus = re.filter(r => !s.e.includes(r.id) && aVoir(r) && (r.supprime || emp[r.id] === undefined
      || !emp[r.id].startsWith(cleDonnees(r.donnees || {}, r.projet_id) + '|') || (photos[r.id] || null) !== (r.photo || null)));
    if (projetsRecus.length || elementsRecus.length) await appliquer(moi, rp, projetsRecus, elementsRecus);
    if (plusTard) ecrire('sync-curseur', plusTard);
  }

  async function appliquer(moi, rp, projetsRecus, elementsRecus) {
    let ps = await brut.projets();
    const parUid = new Map(), parId = new Map();
    (await brut.tous()).forEach(el => { parId.set(el.id, el); if (el.uid) parUid.set(el.uid, el); });
    const uidDe = id => (ps.find(p => p.id === id) || {}).uid;
    const sale = el => !el.uid || emp[el.uid] !== empElement(el, uidDe);
    const effaces = new Set(rp.filter(r => r.supprime).map(r => r.id)); // projets supprimés en ligne
    let changes = 0, recus = 0;

    async function appliquerProjet(r) {
      const local = ps.find(p => p.uid === r.id) || (r.id === moi ? ps.find(p => p.id === 1 && !p.uid) : null);
      const lie = !!(local && local.uid && emp[local.uid] !== undefined); // déjà échangé au moins une fois
      if (lie && emp[local.uid] !== empProjet(local)) return; // changé ici depuis : c'est la version d'ici qui partira
      if (r.supprime) {
        if (!lie) return; // jamais échangé : on ne supprime rien
        const siens = [...parId.values()].filter(el => projetDe(el) === local.id);
        // Des éléments de ce projet ont changé ici : le projet revient en ligne avec eux, plutôt que de les perdre.
        if (siens.some(sale)) { delete emp[local.uid]; touches.add('p:' + local.id); aEnvoyer = true; return; }
        await brut.supprimerProjet(local.id, siens.map(el => el.id));
        siens.forEach(el => { parId.delete(el.id); if (el.uid) { parUid.delete(el.uid); delete emp[el.uid]; delete photos[el.uid]; } });
        delete emp[local.uid];
        ps = ps.filter(p => p !== local);
        const ids = new Set(siens.map(el => el.id));
        projets = projets.filter(p => p.id !== local.id);
        tousLesElements = tousLesElements.filter(el => !ids.has(el.id));
        changes++;
        return;
      }
      // Le premier projet (« Mon projet ») de chaque appareil devient le même projet en ligne : son uid est celui du compte.
      const rec = {...(r.donnees || {}), nom: r.nom || '', uid: r.id};
      if (local) { rec.id = local.id; await brut.modifierProjet(rec); ps = ps.map(p => (p === local ? rec : p)); }
      else { rec.id = await brut.ajouterProjet(rec); ps.push(rec); }
      emp[r.id] = empProjet(rec);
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
      if (local && sale(local)) continue; // changé ici depuis : c'est la version d'ici qui partira
      const projet = ps.find(p => p.uid === r.projet_id);
      if (r.supprime || effaces.has(r.projet_id) || (r.projet_id && !projet)) {
        if (local) {
          await brut.supprimer(local.id);
          parUid.delete(r.id); parId.delete(local.id); delete emp[r.id]; delete photos[r.id];
          tousLesElements = tousLesElements.filter(el => el.id !== local.id);
          changes++;
        }
        continue;
      }
      const rec = {...(r.donnees || {}), uid: r.id, projet: projet ? projet.id : ps[0].id};
      if (local) rec.id = local.id;
      rec.photo = !r.photo ? '' : local && local.photo && photos[r.id] === r.photo ? local.photo : await telecharger(r.photo);
      if (local) {
        const frais = await brut.element(local.id); // juste avant d'écrire : a-t-il changé ici entre-temps ?
        if (!frais || sale(frais)) continue;
        await brut.modifier(rec);
      } else rec.id = await brut.ajouter(rec);
      parUid.set(r.id, rec); parId.set(rec.id, rec);
      emp[r.id] = empElement(rec, uidDe);
      if (r.photo) photos[r.id] = r.photo; else delete photos[r.id];
      memoire('elements', rec);
      changes++;
      if (!local) recus++;
    }
    progression = '';
    garder();
    if (!changes) return;
    if (!projets.some(p => p.id === projetActif)) ouvrirProjet([...projets].sort((a, b) => a.nom.localeCompare(b.nom, 'fr', {numeric: true}))[0].id);
    else { filtrerProjet(); afficher(); majPilule(); }
    if (document.body.classList.contains('projets') && typeof dessinerProjets === 'function') dessinerProjets();
    if (recus) annoncer('☁ ' + pluriel(recus, 'élément') + ' reçu' + (recus > 1 ? 's' : '') + ' de ton compte en ligne.');
  }

  // Les suppressions faites ici : en ligne, l'élément devient une « tombe » vide (pour prévenir les autres appareils),
  // ses informations sont effacées et sa photo supprimée. Les personnes enquêtées n'y restent pas.
  async function envoyerSuppressions(maintenant) {
    const s = suppressions();
    for (const [table, cle, vide] of [['elements', 'e', {donnees: {}, geometrie: {}, photo: null}], ['projets', 'p', {nom: '', donnees: {}}]]) {
      while (s[cle].length) {
        const lot = s[cle].slice(0, LOT);
        const r = await client.from(table).update({...vide, supprime: true, modifie_le: maintenant}).in('id', lot);
        if (r.error) { verifierEnvoi(r); console.warn('SIG CI : suppression refusée', table, r.error.message); }
        if (cle === 'e') {
          const chemins = lot.map(u => photos[u]).filter(Boolean);
          if (chemins.length) await client.storage.from('photos').remove(chemins);
        }
        lot.forEach(u => { delete emp[u]; delete photos[u]; });
        s[cle] = s[cle].slice(lot.length);
        const actuel = suppressions(); // relue : une suppression faite pendant l'envoi reste dans la file
        actuel[cle] = actuel[cle].filter(u => !lot.includes(u));
        ecrire('sync-suppressions', actuel);
        garder();
      }
    }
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
    const psSales = ps.filter(p => emp[p.uid] !== empProjet(p));
    const okP = await inserer('projets', psSales.map(p => ligneProjet(p, maintenant)));
    okP.forEach(k => { emp[psSales[k].uid] = empProjet(psSales[k]); });
    refusesIci += psSales.length - okP.length;
    garder();
    const sales = els.filter(el => emp[el.uid] !== empElement(el, uidDe));
    for (let i = 0; i < sales.length; i += LOT) {
      progression = 'Envoi : ' + Math.min(i + LOT, sales.length) + ' sur ' + sales.length;
      majPanneau();
      const prets = [];
      for (const el of sales.slice(i, i + LOT)) {
        const ancien = photos[el.uid] || null;
        let chemin = null;
        if (el.photo) {
          // Le nom du fichier change avec la photo : un autre appareil voit tout de suite qu'elle a changé.
          chemin = moi + '/' + el.uid + '-' + hacher(el.photo) + '.jpg';
          if (chemin !== ancien) {
            const {error} = await client.storage.from('photos').upload(chemin, octets(el.photo), {contentType: 'image/jpeg', upsert: true});
            if (error) {
              if (!error.status) throw coupure();
              if (error.status === 401) throw sessionFinie();
              console.warn('SIG CI : photo refusée', chemin, error.message);
              refusesIci++;
              continue;
            }
          }
        }
        prets.push({el, chemin, vieux: ancien && ancien !== chemin ? ancien : null});
      }
      const ok = await inserer('elements', prets.map(x => ligneElement(x.el, uidDe(projetDe(x.el)), x.chemin, maintenant)));
      const vieux = [];
      ok.forEach(k => {
        const {el, chemin} = prets[k];
        emp[el.uid] = empElement(el, uidDe);
        if (chemin) photos[el.uid] = chemin; else delete photos[el.uid];
        if (prets[k].vieux) vieux.push(prets[k].vieux);
      });
      refusesIci += prets.length - ok.length;
      garder();
      if (vieux.length) await client.storage.from('photos').remove(vieux); // l'ancienne photo d'un élément dont la photo a changé
    }
    progression = '';
    vus.forEach(t => touches.delete(t));
    refuses = refusesIci;
    if (refuses) aEnvoyer = true; // on réessaiera à la prochaine synchronisation
    garder();
  }

  function planifier(delai) {
    clearTimeout(minuterie);
    minuterie = setTimeout(synchroniser, delai);
  }

  // Une synchronisation : d'abord recevoir, puis envoyer. Une seule à la fois.
  function synchroniser() {
    if (!client || !utilisateur) return Promise.resolve(false);
    if (enCours) { encore = true; return enCours; }
    clearTimeout(minuterie);
    enCours = (async () => {
      majPanneau();
      try {
        if (typeof demarrage !== 'undefined') await Promise.resolve(demarrage).catch(() => {});
        if (navigator.onLine === false) throw coupure();
        await recevoir();
        await envoyer();
        derniere = Date.now(); probleme = ''; horsLigne = false;
      } catch (e) {
        horsLigne = !!e.reseau;
        probleme = e.reseau ? '' : e.message || String(e);
        if (!e.reseau) console.warn('SIG CI : synchronisation impossible', e);
      }
      progression = '';
      enCours = null;
      majPanneau();
      if (encore) { encore = false; planifier(1500); }
      return !probleme && !horsLigne;
    })();
    return enCours;
  }

  // ---------- Effacer l'appareil (déconnexion) ----------
  async function effacerAppareil() {
    await brut.toutEffacer();
    ['sync-compte', 'sync-empreintes', 'sync-photos', 'sync-touches', 'sync-curseur', 'sync-suppressions', 'projet-actif'].forEach(k => ecrire(k, null));
    emp = {}; photos = {}; touches = new Set();
  }

  async function deconnecter() {
    if (!utilisateur) return;
    await synchroniser();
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
  const MESSAGES = {
    invalid_credentials: 'E-mail ou mot de passe incorrect.',
    email_not_confirmed: 'Ton adresse n\'est pas encore confirmée : ouvre l\'e-mail reçu et touche le lien (regarde aussi dans les spams).',
    user_already_exists: 'Ce compte existe déjà : touche « Se connecter ».',
    email_exists: 'Ce compte existe déjà : touche « Se connecter ».',
    weak_password: 'Mot de passe trop faible : mets au moins 8 caractères, avec des lettres et des chiffres.',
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

  function majPanneau() {
    const dedans = !!utilisateur, n = enAttente();
    $('cp-dehors').style.display = dedans || recuperation ? 'none' : '';
    $('cp-dedans').style.display = dedans && !recuperation ? '' : 'none';
    $('cp-recup').style.display = recuperation ? '' : 'none';
    $('cp-qui').textContent = dedans ? utilisateur.email || '' : '';
    $('cp-etat').textContent = !dedans || recuperation ? ''
      : enCours ? '🔄 ' + (progression || 'Synchronisation en cours…')
      : probleme ? '⚠ La synchronisation n\'a pas marché : ' + probleme
      : (n ? '⏳ ' + pluriel(n, 'changement') + (horsLigne ? (n > 1 ? ' attendent' : ' attend') + ' le réseau pour partir.' : ' à envoyer.')
        : '✓ Tout est en ligne.') + (derniere ? ' Dernière synchronisation : ' + heure(derniere) + '.' : '');
    $('pr-compte').textContent = !dedans ? '☁ Mon compte' : n ? '☁ ' + n + ' à envoyer' : '☁ En ligne ✓';
  }

  async function ouvrir() {
    map.closePopup();
    if (typeof fermerHorsLigne === 'function') fermerHorsLigne();
    document.body.classList.remove(...AUTRES_PANNEAUX);
    document.body.classList.add('compte');
    majPanneau();
    if (client) return;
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
    if (pourCreer ? password.length < 8 : !password) {
      dire(pourCreer ? 'Choisis un mot de passe d\'au moins 8 caractères, que toi seul connais.' : 'Écris ton mot de passe.');
      $('cp-mdp').focus();
      return null;
    }
    return {email, password};
  }

  $('pr-compte').onclick = ouvrir;
  $('cp-fermer').onclick = () => document.body.classList.remove('compte');
  $('cp-connexion').onclick = () => agir(async () => {
    const champs = lireChamps(false);
    if (!champs) return;
    dire('Connexion…');
    const {error} = await client.auth.signInWithPassword(champs);
    if (error) return dire(traduire(error));
    $('cp-mdp').value = '';
    dire('✓ Connecté. Tes données se synchronisent.');
  });
  $('cp-creer').onclick = () => agir(async () => {
    const champs = lireChamps(true);
    if (!champs) return;
    dire('Création du compte…');
    const {data, error} = await client.auth.signUp({...champs, options: {emailRedirectTo: adresseApp()}});
    if (error) return dire(traduire(error));
    if (data.user && Array.isArray(data.user.identities) && !data.user.identities.length) return dire(MESSAGES.user_already_exists);
    $('cp-mdp').value = '';
    dire(data.session ? '✓ Compte créé : tu es connecté. Tes données partent en ligne.'
      : '✓ Compte créé. Ouvre l\'e-mail envoyé à ' + champs.email + ' et touche le lien pour confirmer ton adresse : SIG CI s\'ouvrira, connecté. '
        + '(Regarde aussi dans les spams.)');
  });
  $('cp-oubli').onclick = () => agir(async () => {
    const email = $('cp-email').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { dire('Écris d\'abord ton adresse e-mail, puis touche « Mot de passe oublié ? ».'); $('cp-email').focus(); return; }
    const {error} = await client.auth.resetPasswordForEmail(email, {redirectTo: adresseApp()});
    dire(error ? traduire(error) : 'Si un compte existe avec cette adresse, un e-mail vient de partir : ouvre-le et touche le lien pour choisir un nouveau mot de passe. (Regarde aussi dans les spams.)');
  });
  $('cp-changer').onclick = () => agir(async () => {
    const password = $('cp-nouveau').value;
    if (password.length < 8) { dire('Le mot de passe doit avoir au moins 8 caractères.'); return; }
    const {error} = await client.auth.updateUser({password});
    if (error) return dire(traduire(error));
    recuperation = false;
    $('cp-nouveau').value = '';
    dire('✓ Mot de passe changé. Tu es connecté.');
  });
  $('cp-synchro').onclick = () => agir(async () => { dire(''); aEnvoyer = true; await synchroniser(); });
  $('cp-deconnexion').onclick = () => agir(deconnecter);

  // Un autre panneau s'ouvre : celui-ci se ferme (ils sont au même endroit).
  new MutationObserver(() => {
    const c = document.body.classList;
    if (c.contains('compte') && AUTRES_PANNEAUX.some(x => c.contains(x))) c.remove('compte');
  }).observe(document.body, {attributes: true, attributeFilter: ['class']});

  // ---------- Les changements faits dans l'application (db.js) préviennent la synchronisation ----------
  function signaler(cles) {
    aEnvoyer = true;
    if (!lire('sync-compte', null)) return; // pas encore de compte sur cet appareil : rien à compter
    cles.forEach(c => touches.add(c));
    ecrire('sync-touches', [...touches]);
    aEnvoyer = true;
    if (utilisateur) { planifier(4000); majPanneau(); }
  }
  async function retrouverUid(magasin, p) { // une modification garde toujours l'uid déjà donné
    if (p.uid || p.id == null) return;
    const ancien = await (magasin === 'projets' ? brut.projet(p.id) : brut.element(p.id)).catch(() => null);
    if (ancien && ancien.uid) p.uid = ancien.uid;
  }
  async function uidElement(id) {
    const o = tousLesElements.find(x => x.id === id);
    if (o && o.uid) return o.uid;
    const r = await brut.element(id).catch(() => null);
    return r && r.uid;
  }
  function noterSuppressions(uidProjet, uids) { // seulement ce qui est déjà en ligne
    const s = suppressions();
    uids.forEach(u => { if (u && emp[u] !== undefined && !s.e.includes(u)) s.e.push(u); });
    if (uidProjet && emp[uidProjet] !== undefined && !s.p.includes(uidProjet)) s.p.push(uidProjet);
    ecrire('sync-suppressions', s);
  }
  DB.ajouter = p => { if (!p.uid) p.uid = nouvelUid(); return brut.ajouter(p).then(r => { signaler(['e:' + r]); return r; }); };
  DB.importer = liste => { liste.forEach(p => { if (!p.uid) p.uid = nouvelUid(); }); return brut.importer(liste).then(r => { signaler([]); return r; }); };
  DB.modifier = p => retrouverUid('points', p).then(() => brut.modifier(p)).then(r => { signaler(['e:' + p.id]); return r; });
  DB.supprimer = async id => {
    const u = await uidElement(id);
    const r = await brut.supprimer(id);
    touches.delete('e:' + id);
    noterSuppressions(null, [u]);
    signaler([]);
    return r;
  };
  DB.ajouterProjet = p => { if (!p.uid) p.uid = nouvelUid(); return brut.ajouterProjet(p).then(r => { signaler(['p:' + r]); return r; }); };
  DB.modifierProjet = p => retrouverUid('projets', p).then(() => brut.modifierProjet(p)).then(r => { signaler(['p:' + p.id]); return r; });
  DB.supprimerProjet = async (id, ids) => {
    const p = projets.find(x => x.id === id) || await brut.projet(id).catch(() => null);
    const uids = await Promise.all(ids.map(uidElement));
    const r = await brut.supprimerProjet(id, ids);
    touches.delete('p:' + id);
    ids.forEach(i => touches.delete('e:' + i));
    noterSuppressions(p && p.uid, uids);
    signaler([]);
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
      dire(/type=signup/.test(retour) ? '✓ Ton adresse est confirmée : tu es connecté. Tes données partent en ligne.' : '✓ Tu es connecté.');
    }).catch(() => {});
  } else if (lire(CLE_SESSION, null)) charger().catch(() => {}); // déjà connecté : on prépare la synchronisation
  window.addEventListener('online', () => { if (utilisateur) planifier(1000); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && utilisateur && Date.now() - derniere > 60000) planifier(500); });
  setInterval(() => { if (utilisateur && !document.hidden && navigator.onLine !== false && !enCours) synchroniser(); }, 2 * 60000);
  majPanneau();

  return {synchroniser, ouvrir, etat: () => ({connecte: !!utilisateur, email: utilisateur && utilisateur.email, enAttente: enAttente(), enCours: !!enCours, probleme, horsLigne, derniere})};
})();
