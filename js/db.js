// SIG CI : la base de données du téléphone (IndexedDB).
// « points » garde tout ce qui est collecté (points, lignes, zones et leurs photos) ;
// « imports » garde les fichiers importés (GeoJSON ou CSV).

const DB = (() => {
  let ouverture = null;

  function ouvrir() {
    if (!ouverture) ouverture = new Promise((ok, ko) => {
      const req = indexedDB.open('sig-ci', 2); // version 2 : ajout de « imports »
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('points')) db.createObjectStore('points', {keyPath: 'id', autoIncrement: true});
        if (!db.objectStoreNames.contains('imports')) db.createObjectStore('imports', {keyPath: 'id', autoIncrement: true});
      };
      req.onsuccess = () => {
        // Si une version plus récente de l'application a besoin de la base, on la lui laisse.
        req.result.onversionchange = () => req.result.close();
        ok(req.result);
      };
      // Une ancienne version encore ouverte dans un autre onglet empêche la mise à jour de la base.
      req.onblocked = () => alert("Ferme les autres onglets ou fenêtres de SIG CI pour terminer la mise à jour, puis rouvre l'application.");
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
    supprimerImport: id => operation('imports', 'readwrite', s => s.delete(id))
  };
})();
