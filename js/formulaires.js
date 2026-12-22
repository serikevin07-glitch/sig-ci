// IGTMAPSIG : les formulaires personnalisés (phase 8), comme dans KoboToolbox : chaque projet a ses propres questions,
// qui s'ajoutent au formulaire de ses points, lignes et zones. Une question a un type de réponse (texte, nombre,
// un ou plusieurs choix dans une liste, oui ou non, date), peut être obligatoire, et vaut pour tous les éléments
// ou seulement pour les points, les lignes ou les zones.
// Les questions sont gardées avec le projet (projet.questions), les réponses avec chaque élément (element.reponses),
// rangées par numéro de question. Les réponses apparaissent dans la bulle, dans la table attributaire et dans l'export.
// A besoin de carte.js, mesures.js, db.js, app.js et projets.js, chargés avant lui.

const TYPES_QUESTION = {texte: 'Texte', nombre: 'Nombre', choix: 'Un choix dans une liste', choix_multiples: 'Plusieurs choix dans une liste', oui_non: 'Oui ou non', date: 'Date'};
const TYPES_COURTS = {texte: 'Texte', nombre: 'Nombre', choix: 'Un choix', choix_multiples: 'Plusieurs choix', oui_non: 'Oui ou non', date: 'Date'};
const POUR_QUESTION = {tous: 'Points, lignes et zones', point: 'Seulement les points', ligne: 'Seulement les lignes', zone: 'Seulement les zones'};
const POUR_COURT = {tous: '', point: 'points seulement', ligne: 'lignes seulement', zone: 'zones seulement'};
const avecChoix = type => type === 'choix' || type === 'choix_multiples';
const reponseVide = v => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
const guillemets = t => '« ' + t + ' »';
const enumerer = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1] : l.join(''); // « A », « A et B », « A, B et C »

// Les questions d'un projet (le projet ouvert si on n'en donne pas) ; avec un type d'élément, seulement celles qui le concernent.
function questionsDuProjet(type, idProjet = projetActif) {
  const p = projets.find(x => x.id === idProjet), qs = (p && p.questions) || [];
  return type ? qs.filter(q => q.pour === 'tous' || q.pour === type) : qs;
}
const questionsDe = el => questionsDuProjet(typeDe(el), projetDe(el));

// « 3,5 », « 1 250 » ou « 12 » → un nombre ; '' pour une case vide ; NaN si ce n'est pas un nombre
function lireNombre(texte) {
  const t = String(texte).replace(/\s/g, '').replace(',', '.');
  if (!t) return '';
  return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
}
const ecrireNombre = v => String(v).replace('.', ','); // 3.5 → « 3,5 », pour la case du formulaire

// La réponse écrite pour être lue : « 12,5 », « Oui », « 08/12/2026 », « Igname, Manioc »
function texteReponse(q, v) {
  if (reponseVide(v)) return '';
  if (q.type === 'nombre' && typeof v === 'number' && isFinite(v)) return nombreFr(v, 6);
  if (q.type === 'oui_non' && typeof v === 'boolean') return v ? 'Oui' : 'Non';
  if (q.type === 'date') { const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})$/); if (m) return m[3] + '/' + m[2] + '/' + m[1]; }
  return Array.isArray(v) ? v.join(', ') : String(v);
}
// Pour trier une colonne de la table attributaire : les nombres comme des nombres, les dates dans l'ordre du calendrier.
function cleTriReponse(q, v) {
  if (reponseVide(v)) return null;
  if (q.type === 'nombre' && typeof v === 'number') return v;
  if (q.type === 'oui_non' && typeof v === 'boolean') return v ? 1 : 0;
  if (q.type === 'date') return String(v);
  return sansAccents(texteReponse(q, v)); // sansAccents est dans table.js
}

// Les réponses dans la bulle d'un élément (appelée par app.js) : seulement les questions qui ont une réponse.
function htmlReponses(el) {
  const rep = el.reponses || {};
  return questionsDe(el).map(q => {
    const t = texteReponse(q, rep[q.id]);
    return t ? '<br>' + esc(q.libelle) + ' : <b>' + esc(t) + '</b>' : '';
  }).join('');
}

// Les réponses dans l'export GeoJSON : une propriété par question, au nom de la question (appelée par app.js).
// Les nombres restent des nombres (pour QGIS), les dates sont écrites AAAA-MM-JJ, plusieurs choix sont séparés par « ; ».
const PROPRIETES_RESERVEES = ['type', 'nom', 'categorie', 'description', 'date', 'modifie', 'projet', 'photo', 'origine', 'precision_m', 'altitude_m',
  'precision_altitude_m', 'utm_zone', 'utm_x', 'utm_y', 'duree_s', 'longueur_m', 'surface_m2', 'perimetre_m', 'region', 'district', 'departement'];
function proprietesReponses(el) {
  const props = {}, rep = el.reponses || {};
  questionsDe(el).forEach(q => {
    let cle = q.libelle;
    while (PROPRIETES_RESERVEES.includes(cle) || cle in props) cle += ' (question)';
    const v = rep[q.id];
    props[cle] = reponseVide(v) ? null
      : q.type === 'nombre' && typeof v === 'number' ? v
      : q.type === 'oui_non' && typeof v === 'boolean' ? (v ? 'oui' : 'non')
      : Array.isArray(v) ? v.join('; ')
      : String(v);
  });
  return props;
}

// ---------- Les questions dans le formulaire d'un point, d'une ligne ou d'une zone (ouvrirFormulaire, dans app.js) ----------
function htmlChampsQuestions(questions, reponses) {
  if (!questions.length) return '';
  const rep = reponses || {};
  return '<div class="fq-titre">Questions du projet</div>' + questions.map(q => {
    const v = rep[q.id], id = 'fq-' + esc(q.id);
    const etoile = q.obligatoire ? ' <span class="fq-etoile" title="Réponse obligatoire">*</span>' : '';
    const etiquette = '<label for="' + id + '">' + esc(q.libelle) + etoile + '</label>';
    if (q.type === 'nombre') return etiquette + '<input id="' + id + '" inputmode="decimal" autocomplete="off" placeholder="Un nombre, par exemple 12 ou 3,5" value="' +
      (typeof v === 'number' && isFinite(v) ? esc(ecrireNombre(v)) : '') + '">';
    if (q.type === 'date') return etiquette + '<input id="' + id + '" type="date" value="' + (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '') + '">';
    if (q.type === 'choix') {
      // Un choix retiré de la liste depuis reste proposé à l'élément qui l'avait comme réponse.
      const liste = q.choix.concat(!reponseVide(v) && !q.choix.includes(v) ? [String(v)] : []);
      return etiquette + '<select id="' + id + '"><option value="">— Choisir —</option>' +
        liste.map(c => '<option value="' + esc(c) + '"' + (c === v ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>';
    }
    if (q.type === 'choix_multiples') {
      const vs = Array.isArray(v) ? v : reponseVide(v) ? [] : [String(v)], liste = q.choix.concat(vs.filter(x => !q.choix.includes(x)));
      return '<fieldset class="fq-groupe" id="' + id + '"><legend>' + esc(q.libelle) + etoile + ' <small>(plusieurs réponses possibles)</small></legend>' +
        liste.map(c => '<label class="fq-case"><input type="checkbox" value="' + esc(c) + '"' + (vs.includes(c) ? ' checked' : '') + '><span>' + esc(c) + '</span></label>').join('') + '</fieldset>';
    }
    if (q.type === 'oui_non') return '<fieldset class="fq-groupe fq-oui-non" id="' + id + '"><legend>' + esc(q.libelle) + etoile + '</legend>' +
      [['oui', true, 'Oui'], ['non', false, 'Non']].map(([val, b, t]) =>
        '<label class="fq-case"><input type="radio" name="' + id + '" value="' + val + '"' + (v === b ? ' checked' : '') + '><span>' + t + '</span></label>').join('') + '</fieldset>';
    return etiquette + '<input id="' + id + '" maxlength="500" autocomplete="off" value="' + esc(reponseVide(v) ? '' : Array.isArray(v) ? v.join(', ') : v) + '">';
  }).join('');
}

// Les réponses écrites dans le formulaire, avec les questions obligatoires restées sans réponse et les nombres mal écrits.
function lireReponses(questions) {
  const reponses = {}, manquantes = [], erreurs = [];
  questions.forEach(q => {
    const champ = $('fq-' + q.id);
    if (!champ) return;
    let v;
    if (q.type === 'nombre') { v = lireNombre(champ.value); if (Number.isNaN(v)) { erreurs.push(q); return; } }
    else if (q.type === 'choix_multiples') v = [...champ.querySelectorAll('input:checked')].map(c => c.value);
    else if (q.type === 'oui_non') { const c = champ.querySelector('input:checked'); v = c ? c.value === 'oui' : ''; }
    else v = champ.value.trim();
    if (reponseVide(v)) { if (q.obligatoire) manquantes.push(q); return; }
    reponses[q.id] = v;
  });
  return {reponses, manquantes, erreurs};
}

// Au moment d'enregistrer : les réponses, ou null après avoir dit ce qui manque (les questions en cause passent en rouge).
function reponsesDuFormulaire(questions) {
  const {reponses, manquantes, erreurs} = lireReponses(questions);
  document.querySelectorAll('#questions-form .fq-erreur').forEach(c => c.classList.remove('fq-erreur'));
  if (!manquantes.length && !erreurs.length) return reponses;
  erreurs.concat(manquantes).forEach(q => $('fq-' + q.id).classList.add('fq-erreur'));
  $('fq-' + (erreurs[0] || manquantes[0]).id).scrollIntoView({block: 'center'});
  const noms = l => enumerer(l.map(q => guillemets(q.libelle))), messages = [];
  if (erreurs.length) messages.push((erreurs.length > 1 ? 'Les réponses à ' + noms(erreurs) + ' doivent être des nombres' : 'La réponse à ' + noms(erreurs) + ' doit être un nombre') + ', par exemple 12 ou 3,5.');
  if (manquantes.length) messages.push((manquantes.length > 1 ? 'Réponds aux questions obligatoires ' : 'Réponds à la question obligatoire ') + noms(manquantes) + '.');
  alert(messages.join('\n\n'));
  return null;
}
// Une question corrigée n'est plus en rouge.
['input', 'change'].forEach(t => $('questions-form').addEventListener(t, e => {
  const champ = e.target.closest('.fq-erreur');
  if (champ) champ.classList.remove('fq-erreur');
}));

// ---------- Le panneau « Questions du formulaire » (bouton 📝 de « Mes projets ») ----------
let questionEnEdition = null; // le numéro de la question en cours de modification, ou null pour une nouvelle question

// Combien d'éléments du projet ouvert ont déjà répondu à une question
const nbReponses = q => tousLesElements.filter(el => projetDe(el) === projetActif && !reponseVide((el.reponses || {})[q.id])).length;

function dessinerQuestions() {
  const qs = questionsDuProjet();
  $('fq-projet').textContent = nomProjetActif();
  $('fq-liste').innerHTML = qs.map((q, i) => '<li data-id="' + esc(q.id) + '"' + (q.id === questionEnEdition ? ' class="en-edition"' : '') + '>' +
    '<div class="fq-q"><b>' + esc(q.libelle) + '</b>' + (q.obligatoire ? ' <span class="fq-etoile">*</span>' : '') + '<small>' +
    [TYPES_COURTS[q.type] + (avecChoix(q.type) ? ' : ' + q.choix.join(', ') : ''), q.obligatoire ? 'obligatoire' : '', POUR_COURT[q.pour]].filter(Boolean).map(esc).join(' · ') + '</small></div>' +
    '<div class="fq-boutons"><button data-action="monter" title="Monter"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
    '<button data-action="descendre" title="Descendre"' + (i === qs.length - 1 ? ' disabled' : '') + '>↓</button>' +
    '<button data-action="modifier" title="Modifier">✏️</button><button data-action="supprimer" title="Supprimer">🗑</button></div></li>').join('');
  $('fq-vide').style.display = qs.length ? 'none' : '';
  // « Copier les questions d'un autre projet » : seulement si un autre projet a des questions.
  const sources = projets.filter(p => p.id !== projetActif && (p.questions || []).length).sort((a, b) => a.nom.localeCompare(b.nom, 'fr', {numeric: true}));
  $('fq-source').innerHTML = sources.map(p => '<option value="' + Number(p.id) + '">' + esc(p.nom) + ' (' + pluriel(p.questions.length, 'question') + ')</option>').join('');
  $('fq-copie').style.display = sources.length ? '' : 'none';
}

const majZoneChoix = () => { $('fq-zone-choix').style.display = avecChoix($('fq-type').value) ? '' : 'none'; };

// Le cadre du bas revient à « Nouvelle question », vide.
function viderEdition() {
  questionEnEdition = null;
  $('fq-titre-edition').textContent = 'Nouvelle question';
  $('fq-libelle').value = '';
  $('fq-type').value = 'texte';
  $('fq-type').disabled = false;
  $('fq-type-bloque').textContent = '';
  $('fq-choix').value = '';
  $('fq-pour').value = 'tous';
  $('fq-obligatoire').checked = false;
  $('fq-enregistrer').textContent = '➕ Ajouter la question';
  $('fq-annuler').style.display = 'none';
  majZoneChoix();
  dessinerQuestions();
}

function editerQuestion(q) {
  questionEnEdition = q.id;
  const n = nbReponses(q);
  $('fq-titre-edition').textContent = 'Modifier la question';
  $('fq-libelle').value = q.libelle;
  $('fq-type').value = q.type;
  // Le type ne change plus quand des éléments ont répondu : leurs réponses n'auraient plus de sens.
  $('fq-type').disabled = n > 0;
  $('fq-type-bloque').textContent = n > 0 ? pluriel(n, 'élément') + ' ' + (n > 1 ? 'ont' : 'a') + ' déjà répondu : le type de réponse ne peut plus changer.' : '';
  $('fq-choix').value = (q.choix || []).join('\n');
  $('fq-pour').value = q.pour;
  $('fq-obligatoire').checked = q.obligatoire;
  $('fq-enregistrer').textContent = 'Enregistrer';
  $('fq-annuler').style.display = '';
  majZoneChoix();
  dessinerQuestions();
  $('fq-edition').scrollIntoView({block: 'nearest'});
}

async function sauverQuestions(questions) {
  const p = projets.find(x => x.id === projetActif);
  try { await DB.modifierProjet({...p, questions}); }
  catch (e) { alert('Impossible d\'enregistrer les questions : ' + e.message); return false; }
  p.questions = questions;
  return true;
}

async function enregistrerQuestion() {
  const libelle = $('fq-libelle').value.trim().replace(/\s+/g, ' ');
  if (!libelle) { alert('Écris d\'abord la question, par exemple « Nombre de vendeurs ».'); $('fq-libelle').focus(); return; }
  const qs = questionsDuProjet(), ancienne = qs.find(x => x.id === questionEnEdition);
  if (qs.some(q => q !== ancienne && q.libelle.toLowerCase() === libelle.toLowerCase())) { alert('Ce projet a déjà la question « ' + libelle + ' ».'); return; }
  const type = ancienne && $('fq-type').disabled ? ancienne.type : $('fq-type').value;
  let choix = [];
  if (avecChoix(type)) {
    choix = [...new Set($('fq-choix').value.split('\n').map(c => c.trim().replace(/\s+/g, ' ')).filter(Boolean))];
    if (choix.length < 2) { alert('Écris au moins 2 choix possibles, un par ligne.'); $('fq-choix').focus(); return; }
  }
  const q = {libelle, type, choix, pour: $('fq-pour').value, obligatoire: $('fq-obligatoire').checked};
  // Une nouvelle question reçoit un numéro unique : les réponses ne se mélangent jamais d'une question à l'autre.
  const nouvelles = ancienne ? qs.map(x => x === ancienne ? {...q, id: x.id} : x)
    : qs.concat({...q, id: 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)});
  if (await sauverQuestions(nouvelles)) viderEdition();
}

async function actionQuestion(action, id) {
  const qs = questionsDuProjet(), i = qs.findIndex(q => q.id === id), q = qs[i];
  if (!q) return;
  if (action === 'modifier') { editerQuestion(q); return; }
  if (action === 'supprimer') {
    const n = nbReponses(q);
    if (!confirm('Supprimer la question « ' + q.libelle + ' » ?' + (n ? '\n\n' + (n > 1 ? 'Les ' + n + ' réponses déjà enregistrées ne seront plus affichées.' : 'La réponse déjà enregistrée ne sera plus affichée.') : ''))) return;
    if (!await sauverQuestions(qs.filter(x => x !== q))) return;
    if (questionEnEdition === id) viderEdition(); else dessinerQuestions();
    return;
  }
  const j = action === 'monter' ? i - 1 : i + 1;
  if (j < 0 || j >= qs.length) return;
  const nouvelles = qs.slice();
  [nouvelles[i], nouvelles[j]] = [nouvelles[j], nouvelles[i]];
  if (await sauverQuestions(nouvelles)) dessinerQuestions();
}

// Copier les questions d'un autre projet. Elles gardent leur numéro : un élément rangé plus tard dans ce projet
// depuis l'autre garde ses réponses visibles. Une question que ce projet a déjà (même numéro ou même texte) n'est pas recopiée.
async function copierQuestions() {
  const source = projets.find(p => p.id === Number($('fq-source').value));
  if (!source) return;
  const qs = questionsDuProjet();
  const ajout = (source.questions || []).filter(q => !qs.some(x => x.id === q.id || x.libelle.toLowerCase() === q.libelle.toLowerCase()));
  if (!ajout.length) { alert('Ce projet a déjà toutes les questions du projet « ' + source.nom + ' ».'); return; }
  if (!await sauverQuestions(qs.concat(ajout.map(q => ({...q, choix: (q.choix || []).slice()}))))) return;
  viderEdition();
  const deja = source.questions.length - ajout.length;
  alert(pluriel(ajout.length, 'question') + (ajout.length > 1 ? ' copiées' : ' copiée') + ' depuis « ' + source.nom + ' ».' +
    (deja ? ' ' + (deja > 1 ? deja + ' autres étaient déjà dans ce projet.' : 'Une autre était déjà dans ce projet.') : ''));
}

function ouvrirQuestions() {
  const p = projets.find(x => x.id === projetActif);
  if (p && p.proprietaire) { alert('« ' + p.nom + ' » est le projet de ton équipe : seul son chef peut changer ses questions. Toi, tu y réponds en ajoutant tes éléments.'); return; }
  map.closePopup();
  document.body.classList.remove('projets', 'table', 'thematique', 'miseenpage', 'recherche');
  document.body.classList.add('questions');
  viderEdition();
  $('panneau-questions').scrollTop = 0;
}

$('fq-type').innerHTML = Object.entries(TYPES_QUESTION).map(([k, t]) => '<option value="' + k + '">' + t + '</option>').join('');
$('fq-pour').innerHTML = Object.entries(POUR_QUESTION).map(([k, t]) => '<option value="' + k + '">' + t + '</option>').join('');
$('fq-type').addEventListener('change', majZoneChoix);
$('fq-enregistrer').onclick = enregistrerQuestion;
$('fq-annuler').onclick = viderEdition;
$('fq-copier').onclick = copierQuestions;
$('fq-fermer').onclick = () => document.body.classList.remove('questions');
$('pr-questions').onclick = ouvrirQuestions;
$('fq-liste').addEventListener('click', e => {
  const b = e.target.closest('button[data-action]'), li = e.target.closest('li[data-id]');
  if (b && li) actionQuestion(b.dataset.action, li.dataset.id);
});
['btn-table', 'btn-thematique', 'btn-miseenpage', 'btn-recherche', 'btn-projet'].forEach(id => $(id).addEventListener('click', () => document.body.classList.remove('questions')));
