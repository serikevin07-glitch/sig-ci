// IGTMAPSIG : la base de données du téléphone (IndexedDB).
// « points » garde tout ce qui est collecté (points, lignes, zones et leurs photos) ;
// « imports » garde les fichiers importés (GeoJSON ou CSV) ;
// « projets » garde la liste des projets (un par enquête), depuis la version 2.6.

const DB = (() => {
  let ouverture = null;

  function ouvrir() {
    if (!ouverture) ouverture = new Promise((ok, ko) => {
      const req = indexedDB.open('sig-ci', 3); // version 2 : ajout de « imports » ; version 3 : ajout de « projets »
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('points')) db.createObjectStore('points', {keyPath: 'id', autoIncrement: true});
        if (!db.objectStoreNames.contains('imports')) db.createObjectStore('imports', {keyPath: 'id', autoIncrement: true});
        if (!db.objectStoreNames.contains('projets')) db.createObjectStore('projets', {keyPath: 'id', autoIncrement: true});
      };
      req.onsuccess = () => {
        // Si une version plus récente de l'application a besoin de la base, on la lui laisse.
        req.result.onversionchange = () => req.result.close();
        ok(req.result);
      };
      // Une ancienne version encore ouverte dans un autre onglet empêche la mise à jour de la base.
      req.onblocked = () => alert("Ferme les autres onglets ou fenêtres d’IGTMAPSIG pour terminer la mise à jour, puis rouvre l'application.");
      req.onerror = () => ko(req.error);
    });
    return ouverture;
  }

  function operation(magasin, mode, action) {
    return ouvrir().then(db => new Promise((ok, ko) => {
      const t = db.transaction(magasin, mode);
      const demande = action(t.objectStore(magasin));
      t.oncomplete = () => ok(demande ? demande.result : undefined);
      t.onerror = () => ko(t.error);
      t.onabort = () => ko(t.error);
    }));
  }

  return {
    tous: () => operation('points', 'readonly', s => s.getAll()),
    ajouter: p => operation('points', 'readwrite', s => s.add(p)),
    supprimer: id => operation('points', 'readwrite', s => s.delete(id)),
    importer: liste => operation('points', 'readwrite', s => { liste.forEach(p => s.add(p)); return null; }),
    imports: () => operation('imports', 'readonly', s => s.getAll()),
    ajouterImport: f => operation('imports', 'readwrite', s => s.add(f)),
    supprimerImport: id => operation('imports', 'readwrite', s => s.delete(id)),
    modifier: p => operation('points', 'readwrite', s => s.put(p)), // un élément changé de projet
    projets: () => operation('projets', 'readonly', s => s.getAll()),
    ajouterProjet: p => operation('projets', 'readwrite', s => s.add(p)),
    modifierProjet: p => operation('projets', 'readwrite', s => s.put(p)),
    // Un projet et ses éléments partent ensemble : si une suppression échoue, rien n'est supprimé.
    supprimerProjet: (id, idsElements) => ouvrir().then(db => new Promise((ok, ko) => {
      const t = db.transaction(['projets', 'points'], 'readwrite');
      t.objectStore('projets').delete(id);
      idsElements.forEach(i => t.objectStore('points').delete(i));
      t.oncomplete = () => ok();
      t.onerror = () => ko(t.error);
      t.onabort = () => ko(t.error);
    })),
    // Version 3.3 (compte.js, la sauvegarde en ligne) : lire un seul élément ou projet ; donner un identifiant universel (uid)
    // à ceux qui n'en ont pas encore, sans toucher au reste ; tout retirer de l'appareil à la déconnexion (tout reste en ligne).
    element: id => operation('points', 'readonly', s => s.get(id)),
    projet: id => operation('projets', 'readonly', s => s.get(id)),
    donnerUids: (magasin, fabrique) => operation(magasin, 'readwrite', s => {
      const curseur = s.openCursor();
      curseur.onsuccess = () => {
        const c = curseur.result;
        if (!c) return;
        if (!c.value.uid) { const v = c.value; v.uid = fabrique(v); c.update(v); }
        c.continue();
      };
      return null;
    }),
    toutEffacer: () => ouvrir().then(db => new Promise((ok, ko) => {
      const t = db.transaction(['projets', 'points'], 'readwrite');
      t.objectStore('projets').clear();
      t.objectStore('points').clear();
      t.oncomplete = () => ok();
      t.onerror = () => ko(t.error);
      t.onabort = () => ko(t.error);
    }))
  };
})();
