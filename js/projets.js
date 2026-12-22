// IGTMAPSIG : les projets (phase 7) : un projet par enquête, par exemple « Marché de Bouaké » ou « TP hydrologie ».
// Chaque point, ligne ou zone appartient à un projet. La carte, la table, les analyses, les cartes thématiques,
// la mise en page et l'export ne montrent que le projet ouvert. Les fichiers importés (📂) restent communs à tous les projets.
// La liste des projets et le projet ouvert sont dans app.js (projets, projetActif) ; la base dans db.js.
// Les questions du formulaire de chaque projet sont dans formulaires.js (bouton « 📝 Questions du formulaire »).
// A besoin de carte.js, db.js, app.js et analyses.js, chargés avant lui.

// Le nom du projet ouvert, toujours visible sous les boutons Point / Ligne / Zone / Info ; le toucher ouvre « Mes projets ».
function majPilule() {
  $('btn-projet').textContent = '🗂 ' + nomProjetActif();
  $('btn-projet').title = 'Projet ouvert : ' + nomProjetActif() + '. Touche pour changer de projet.';
  if ($('ta-projet')) $('ta-projet').textContent = 'Projet : ' + nomProjetActif(); // dans la table attributaire
}

// « 12 points · 2 lignes · 1 zone », ou « vide »
function contenuProjet(id) {
  const n = {point: 0, ligne: 0, zone: 0};
  tousLesElements.forEach(el => { if (projetDe(el) === id) n[typeDe(el)]++; });
  const morceaux = [];
  if (n.point) morceaux.push(pluriel(n.point, 'point'));
  if (n.ligne) morceaux.push(pluriel(n.ligne, 'ligne'));
  if (n.zone) morceaux.push(pluriel(n.zone, 'zone'));
  return morceaux.length ? morceaux.join(' · ') : 'vide';
}

// Le nombre de questions du formulaire d'un projet (formulaires.js)
const nbQuestions = p => (p.questions || []).length;

function dessinerProjets() {
  const tries = [...projets].sort((a, b) => a.nom.localeCompare(b.nom, 'fr', {numeric: true}));
  $('pr-liste').innerHTML = tries.map(p => '<li data-id="' + Number(p.id) + '"' + (p.id === projetActif ? ' class="ouvert"' : '') + '>' +
    '<b>' + esc(p.nom) + '</b>' + (p.equipe || p.proprietaire ? ' <span class="pr-partage" title="Projet partagé avec une équipe">👥</span>' : '') +
    (p.id === projetActif ? ' <span class="pr-ouvert">✓ ouvert</span>' : '') +
    '<small>' + esc(contenuProjet(p.id) + (nbQuestions(p) ? ' · formulaire : ' + pluriel(nbQuestions(p), 'question') : '')) + '</small></li>').join('');
  $('pr-actuel').textContent = nomProjetActif();
  const ouvert = projets.find(p => p.id === projetActif), n = ouvert ? nbQuestions(ouvert) : 0;
  $('pr-questions').textContent = '📝 Questions du formulaire' + (n ? ' (' + n + ')' : '');
  $('pr-supprimer').disabled = projets.length < 2;
  if (typeof Compte !== 'undefined') Compte.dessinerPartage(); // le partage avec une équipe (compte.js)
}

// Ouvrir un projet : la carte ne montre plus que ses éléments, et se cadre sur eux.
function ouvrirProjet(id) {
  projetActif = id;
  try { localStorage.setItem('projet-actif', String(id)); } catch (e) {}
  map.closePopup();
  if (typeof effacerAnalyse === 'function') effacerAnalyse(); // une zone tampon d'un autre projet n'a plus de sens
  filtrerProjet();
  afficher();
  majPilule();
  const bornes = L.latLngBounds([]);
  elements.forEach(el => { if (el.coords) el.coords.forEach(c => bornes.extend(c)); else bornes.extend([el.lat, el.lng]); });
  if (bornes.isValid()) map.fitBounds(bornes, {padding: [50, 50], maxZoom: 15, animate: false});
}

const nomPris = (nom, sauf) => projets.some(p => p.id !== sauf && normaliserNomProjet(p.nom) === normaliserNomProjet(nom));
const normaliserNomProjet = t => String(t).trim().replace(/\s+/g, ' ').toLowerCase();

async function creerProjet() {
  const nom = $('pr-nom').value.trim().replace(/\s+/g, ' ');
  if (!nom) { alert('Écris d\'abord le nom du nouveau projet (par exemple « TP hydrologie »).'); $('pr-nom').focus(); return; }
  if (nomPris(nom)) { alert('Tu as déjà un projet qui s\'appelle « ' + nom + ' ». Choisis un autre nom.'); return; }
  const p = {nom, date: new Date().toLocaleString('fr-FR')};
  try { p.id = await DB.ajouterProjet(p); }
  catch (e) { alert('Impossible de créer le projet : ' + e.message); return; }
  projets.push(p);
  $('pr-nom').value = '';
  document.body.classList.remove('projets');
  ouvrirProjet(p.id); // le nouveau projet est vide : la carte reste où elle est
}

async function renommerProjet() {
  const p = projets.find(x => x.id === projetActif);
  if (p.proprietaire) { alert('« ' + p.nom + ' » est le projet de ton équipe : seul son chef peut le renommer.'); return; }
  const nom = (prompt('Nouveau nom du projet « ' + p.nom + ' » :', p.nom) || '').trim().replace(/\s+/g, ' ');
  if (!nom || nom === p.nom) return;
  if (nomPris(nom, p.id)) { alert('Tu as déjà un projet qui s\'appelle « ' + nom + ' ».'); return; }
  try { await DB.modifierProjet({...p, nom}); }
  catch (e) { alert('Impossible de renommer le projet : ' + e.message); return; }
  p.nom = nom;
  majPilule();
  dessinerProjets();
}

async function supprimerProjet() {
  const p = projets.find(x => x.id === projetActif);
  if (p.proprietaire) { alert('« ' + p.nom + ' » est le projet de ton équipe : seul son chef peut le supprimer. Pour ne plus le voir, quitte l\'équipe (☁ Mon compte).'); return; }
  if (projets.length < 2) { alert('C\'est ton seul projet. Crée d\'abord un autre projet si tu veux supprimer celui-ci.'); return; }
  const ids = tousLesElements.filter(el => projetDe(el) === p.id).map(el => el.id);
  const message = ids.length
    ? 'Supprimer le projet « ' + p.nom + ' » et ses ' + pluriel(ids.length, 'élément') + ' (' + contenuProjet(p.id) + ') ?\n\nC\'est définitif. Si tu veux garder ses données, ferme cette fenêtre et touche d\'abord « ⬇ Exporter ».'
    : 'Supprimer le projet vide « ' + p.nom + ' » ?';
  if (!confirm(message)) return;
  try { await DB.supprimerProjet(p.id, ids); }
  catch (e) { alert('Suppression impossible : ' + e.message); return; }
  projets = projets.filter(x => x.id !== p.id);
  tousLesElements = tousLesElements.filter(el => projetDe(el) !== p.id);
  ouvrirProjet([...projets].sort((a, b) => a.nom.localeCompare(b.nom, 'fr', {numeric: true}))[0].id);
  dessinerProjets();
}

// Ranger un élément dans un autre projet (la liste « Projet » de sa bulle, dans app.js).
async function deplacerElement(id, idProjet) {
  const el = tousLesElements.find(x => x.id === id), cible = projets.find(p => p.id === Number(idProjet));
  if (!el || !cible || projetDe(el) === cible.id) return;
  if (typeof Compte !== 'undefined' && !Compte.peutModifier(el)) { alert('Seuls son auteur et le chef du projet peuvent déplacer cet élément.'); return; }
  const avant = el.projet;
  el.projet = cible.id;
  try { await DB.modifier(el); }
  catch (e) { el.projet = avant; alert('Impossible de changer de projet : ' + e.message); return; }
  map.closePopup();
  filtrerProjet();
  afficher();
  alert('« ' + el.nom + ' » est maintenant dans le projet « ' + cible.nom + ' ». Pour le voir, ouvre ce projet (touche 🗂 en haut).');
}

// ---------- Le bouton du projet ouvert et le panneau « Mes projets » ----------
$('btn-projet').onclick = () => {
  map.closePopup();
  document.body.classList.remove('table', 'thematique', 'miseenpage', 'recherche');
  if (!document.body.classList.toggle('projets')) return;
  dessinerProjets();
};
['btn-table', 'btn-thematique', 'btn-miseenpage', 'btn-recherche'].forEach(id => $(id).addEventListener('click', () => document.body.classList.remove('projets')));
$('pr-fermer').onclick = () => document.body.classList.remove('projets');
$('pr-creer').onclick = creerProjet;
$('pr-nom').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); creerProjet(); } });
$('pr-renommer').onclick = renommerProjet;
$('pr-supprimer').onclick = supprimerProjet;
$('pr-liste').addEventListener('click', e => {
  const li = e.target.closest('li[data-id]');
  if (!li) return;
  const id = Number(li.dataset.id);
  document.body.classList.remove('projets');
  if (id !== projetActif) ouvrirProjet(id);
});
map.on('projetschange', majPilule); // envoyé par app.js au démarrage
majPilule();
