// SIG CI : la base de données du téléphone (IndexedDB).
// Elle garde les points et leurs photos, avec beaucoup plus de place que localStorage.

const DB = (() => {
  let ouverture = null;

  function ouvrir() {
    if (!ouverture) ouverture = new Promise((ok, ko) => {
      const req = indexedDB.open('sig-ci', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('points', {keyPath: 'id', autoIncrement: true});
      req.onsuccess = () => ok(req.result);
      req.onerror = () => ko(req.error);
    });
    return ouverture;
  }

  function operation(mode, action) {
    return ouvrir().then(db => new Promise((ok, ko) => {
      const t = db.transaction('points', mode);
      const demande = action(t.objectStore('points'));
      t.oncomplete = () => ok(demande ? demande.result : undefined);
      t.onerror = () => ko(t.error);
      t.onabort = () => ko(t.error);
    }));
  }

  return {
    tous: () => operation('readonly', s => s.getAll()),
    ajouter: p => operation('readwrite', s => s.add(p)),
    supprimer: id => operation('readwrite', s => s.delete(id)),
    importer: liste => operation('readwrite', s => { liste.forEach(p => s.add(p)); return null; })
  };
})();
