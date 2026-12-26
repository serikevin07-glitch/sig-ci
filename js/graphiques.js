// IGTMAPSIG : les graphiques des éléments collectés (version 3.28), dans le panneau de la table attributaire (bouton 📋,
// ou « 📊 Graphiques » dans « Mes projets »). Rien à régler : chaque question du projet donne le graphique qui lui convient.
//   - Un choix, plusieurs choix, un texte souvent répété : des barres, de la plus grande à la plus petite.
//   - Un nombre : la moyenne, la médiane, le minimum et le maximum, puis un histogramme en classes de même taille.
//   - Oui ou non : une barre partagée en deux. Une date : des colonnes par jour, par mois ou par année.
//   - Et sans aucune question : la catégorie, la région ou le département, le jour de collecte, la longueur, la surface.
// Les graphiques montrent les mêmes éléments que le tableau : la recherche et les deux listes du haut servent aux deux.
// Toucher une barre dit son chiffre exact, et propose de ne garder que ces éléments, dans le tableau ou dans les graphiques :
// on croise ainsi deux questions. Tout est calculé sur l'appareil : les graphiques marchent sans connexion.
// Le rapport de terrain (rapport.js, version 3.29) reprend ces mêmes graphiques dans un document PDF.
// A besoin de mesures.js, app.js, table.js, projets.js, formulaires.js, miseenpage.js et pdf.js, chargés avant lui.
const Graphiques = (() => {
  // Une seule couleur pour les quantités : la longueur des barres dit déjà tout. Le gris est pour « Non » et « Sans catégorie ».
  const VERT = '#1B8A5A', GRIS = '#87938E', ENCRE = '#1f2a26', ENCRE2 = '#55615c', TRAIT = '#dfe5e2';
  const MAX_BARRES = 12;          // au-delà, les plus petites sont comptées ensemble sur la dernière ligne (bouton « Tout voir »)
  const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const SANS = 'Sans catégorie', AILLEURS = 'Hors des régions connues';
  let pourcent = false;           // les barres disent un nombre d'éléments, ou un pourcentage
  try { pourcent = localStorage.getItem('graphiques-pourcent') === '1'; } catch (e) {}
  const deplies = new Set();      // les graphiques dont on voit les chiffres en tableau
  const entiers = new Set();      // ceux dont on voit toutes les barres
  const ordreListe = new Set();   // les questions à choix rangées dans l'ordre de leur liste (« Faible, Moyen, Fort »)
  let choisie = null;             // la barre touchée : {cle, i}
  let fiches = [];                // les graphiques affichés
  let enRapport = false;          // version 3.29 : le dessin est pour le PDF : le nombre et le pourcentage ensemble, et la largeur des lettres du PDF

  // ---------- Compter ----------
  const reponseDe = (l, q) => (l.el.reponses || {})[q.id];
  const posee = (l, q) => q.pour === 'tous' || q.pour === l.type;
  const partDe = (n, total) => { const p = total ? 100 * n / total : 0; return n && p < 1 ? 'moins de 1 %' : nombreFr(p, 0) + ' %'; };
  const deux = x => String(x).padStart(2, '0');

  // Des groupes : lire(ligne) donne les noms des groupes d'un élément (aucun s'il n'a pas répondu)
  function compter(lignes, lire) {
    const groupes = new Map();
    let total = 0;
    lignes.forEach(l => {
      const noms = lire(l);
      if (!noms.length) return;
      total++;
      new Set(noms).forEach(nom => groupes.set(nom, (groupes.get(nom) || 0) + 1));
    });
    return {total, donnees: [...groupes].map(([nom, n]) => ({nom, n, garde: l => lire(l).includes(nom)}))};
  }
  const plusGrandes = (a, b) => b.n - a.n || a.nom.localeCompare(b.nom, 'fr', {numeric: true});

  // Le résumé d'une série de nombres
  function resumer(valeurs) {
    const v = valeurs.slice().sort((a, b) => a - b), n = v.length, somme = v.reduce((s, x) => s + x, 0), moyenne = somme / n;
    return {n, somme, moyenne, min: v[0], max: v[n - 1], mediane: n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2,
      ecart: Math.sqrt(v.reduce((s, x) => s + (x - moyenne) ** 2, 0) / n), entiers: v.every(Number.isInteger)};
  }
  // Un pas « rond » : 1, 2, 5, 10, 20, 50… (et 2,5 ou 25 pour des nombres à virgule ou assez grands)
  function pasRond(brut, entier) {
    const p = 10 ** Math.floor(Math.log10(brut)), pas = [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x >= brut * 0.999 && (!entier || Number.isInteger(x))) || 10 * p;
    return entier ? Math.max(1, Math.ceil(pas)) : pas;
  }
  // Les classes d'un histogramme, toutes de même taille : [debut ; debut + pas[, … Le nombre de classes suit la règle de Sturges.
  function classer(r) {
    if (r.entiers && r.max - r.min <= 11) return {debut: r.min, pas: 1, nb: r.max - r.min + 1, unites: true}; // peu de valeurs : une colonne par valeur
    const voulu = borner(Math.ceil(1 + 3.322 * Math.log10(r.n)), 4, 9), pas = pasRond((r.max - r.min) / voulu, r.entiers);
    const debut = Math.floor(r.min / pas + 1e-9) * pas, nb = Math.floor((r.max - debut) / pas + 1e-9) + 1;
    return {debut, pas, nb, unites: false};
  }
  const borner = (x, a, b) => Math.max(a, Math.min(b, x));
  const ecrireNb = (x, d = 2) => nombreFr(Math.abs(x) < 1e-9 ? 0 : x, d);

  // Le graphique d'un nombre. lire(ligne) : un nombre, ou null
  function ficheNombre(cle, titre, lignes, lire, sousTitre, unite = '') {
    const avec = lignes.map(l => [l, lire(l)]).filter(x => x[1] !== null);
    if (!avec.length) return {cle, titre, sousTitre: sousTitre(0), genre: 'vide'};
    const r = resumer(avec.map(x => x[1])), d = r.entiers ? 1 : r.max >= 100 ? 1 : 2, u = unite ? ' ' + unite : '';
    // Des années s'écrivent « 1995 », pas « 1 995 »
    const annees = r.entiers && r.min >= 1000 && r.max <= 2200 && /ann[ée]e/i.test(titre), ecrire = (x, k = 2) => annees ? String(Math.round(x)) : ecrireNb(x, k);
    const f = {cle, titre, sousTitre: sousTitre(r.n), total: r.n, resume: r,
      cases: [['Moyenne', ecrire(r.moyenne, d) + u], ['Médiane', ecrire(r.mediane, d) + u], ['Minimum', ecrire(r.min) + u], ['Maximum', ecrire(r.max) + u]],
      chiffres: [['Total', ecrire(r.somme) + u], ['Écart type', ecrire(r.ecart) + u]]};
    if (r.n < 2 || r.min === r.max) return {...f, genre: 'nombre-seul', note: r.n < 2 ? 'Une seule réponse : il en faut au moins 2 pour un graphique.' : 'Toutes les réponses sont égales à ' + ecrire(r.min) + u + '.'};
    const c = classer(r), dans = (x, i) => c.unites ? x === c.debut + i : x >= c.debut + i * c.pas - 1e-9 && x < c.debut + (i + 1) * c.pas - 1e-9;
    f.donnees = Array.from({length: c.nb}, (_, i) => {
      const a = c.debut + i * c.pas, nom = c.unites ? ecrire(a) + u : 'de ' + ecrire(a) + ' à moins de ' + ecrire(a + c.pas) + u;
      return {nom, n: avec.filter(x => dans(x[1], i)).length, garde: l => { const x = lire(l); return x !== null && dans(x, i); }};
    });
    return {...f, genre: 'colonnes', classes: c, ecrire, moyenne: {valeur: r.moyenne, texte: 'moyenne ' + ecrire(r.moyenne, d)}};
  }

  // Le graphique de dates. lire(ligne) : 20261206 (un nombre), ou null
  function ficheDates(cle, titre, lignes, lire, sousTitre) {
    const jours = lignes.map(lire).filter(Boolean).sort((a, b) => a - b), n = jours.length;
    if (!n) return {cle, titre, sousTitre: sousTitre(0), genre: 'vide'};
    const date = j => new Date(Math.floor(j / 1e4), Math.floor(j / 100) % 100 - 1, j % 100, 12), ecrit = j => deux(j % 100) + '/' + deux(Math.floor(j / 100) % 100) + '/' + Math.floor(j / 1e4);
    const a = date(jours[0]), b = date(jours[n - 1]), duree = Math.round((b - a) / 864e5);
    if (!duree) return {cle, titre, sousTitre: sousTitre(n), genre: 'note', note: (n > 1 ? 'Tout est du ' : 'C\'est le ') + ecrit(jours[0]) + '.'};
    const mois = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth(), donnees = [];
    const ajouter = (nom, court, garde) => donnees.push({nom, court, n: jours.filter(garde).length, garde: l => { const j = lire(l); return Boolean(j) && garde(j); }});
    let pas = 'jour';
    if (duree <= 31) for (let i = 0; i <= duree; i++) { const x = new Date(a.getFullYear(), a.getMonth(), a.getDate() + i, 12), k = x.getFullYear() * 1e4 + (x.getMonth() + 1) * 100 + x.getDate(); ajouter('le ' + ecrit(k), deux(x.getDate()) + '/' + deux(x.getMonth() + 1), j => j === k); }
    else if (mois <= 24) { pas = 'mois'; for (let i = 0; i <= mois; i++) { const x = new Date(a.getFullYear(), a.getMonth() + i, 1, 12), k = x.getFullYear() * 100 + x.getMonth() + 1; ajouter(MOIS_COURTS[x.getMonth()] + ' ' + x.getFullYear(), MOIS_COURTS[x.getMonth()] + (i === 0 || x.getMonth() === 0 ? ' ' + String(x.getFullYear()).slice(2) : ''), j => Math.floor(j / 100) === k); } }
    else { pas = 'année'; for (let y = a.getFullYear(); y <= b.getFullYear(); y++) ajouter('en ' + y, String(y), j => Math.floor(j / 1e4) === y); }
    return {cle, titre: titre.replace('{pas}', pas), sousTitre: sousTitre(n) + ', du ' + ecrit(jours[0]) + ' au ' + ecrit(jours[n - 1]), genre: 'colonnes', total: n, donnees};
  }

  // Une question du projet
  function ficheQuestion(q, lignes) {
    const concernes = lignes.filter(l => posee(l, q)), m = concernes.length, cle = 'q-' + q.id, titre = q.libelle;
    const sousTitre = n => n + (n > 1 ? ' réponses' : ' réponse') + ' sur ' + (q.pour === 'tous' ? pluriel(m, 'élément') : pluriel(m, q.pour));
    if (!m) return null; // une question « zones seulement » quand on ne regarde que les points
    if (q.type === 'nombre') return ficheNombre(cle, titre, concernes, l => { const v = reponseDe(l, q); return typeof v === 'number' && isFinite(v) ? v : null; }, sousTitre);
    if (q.type === 'date') return ficheDates(cle, titre, concernes, l => { const x = String(reponseDe(l, q) || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return x ? Number(x[1] + x[2] + x[3]) : null; }, sousTitre);
    if (q.type === 'oui_non') {
      const c = compter(concernes, l => { const v = reponseDe(l, q); return typeof v === 'boolean' ? [v ? 'Oui' : 'Non'] : []; }), un = nom => c.donnees.find(d => d.nom === nom) || {nom, n: 0, garde: () => false};
      return c.total ? {cle, titre, sousTitre: sousTitre(c.total), genre: 'partage', total: c.total, donnees: [un('Oui'), un('Non')]} : {cle, titre, sousTitre: sousTitre(0), genre: 'vide'};
    }
    if (avecChoix(q.type)) {
      const c = compter(concernes, l => { const v = reponseDe(l, q); return reponseVide(v) ? [] : (Array.isArray(v) ? v : [v]).map(String); });
      if (!c.total) return {cle, titre, sousTitre: sousTitre(0), genre: 'vide'};
      // Un choix que personne n'a pris compte aussi : c'est un résultat.
      const liste = q.choix.map(nom => c.donnees.find(d => d.nom === nom) || {nom, n: 0, garde: () => false}).concat(c.donnees.filter(d => !q.choix.includes(d.nom)));
      const enOrdre = ordreListe.has(cle);
      return {cle, titre, sousTitre: sousTitre(c.total), genre: 'barres', total: c.total, donnees: enOrdre ? liste : liste.slice().sort(plusGrandes), triable: true, enOrdre,
        note: q.type === 'choix_multiples' ? 'Plusieurs réponses possibles : le total peut dépasser 100 %.' : ''};
    }
    // Un texte : « Igname » et « igname » sont la même réponse, écrite de la façon la plus fréquente (sinon, avec sa majuscule)
    const brut = l => String(reponseDe(l, q) || '').trim().replace(/\s+/g, ' '), ecritures = {}, retenue = {};
    concernes.forEach(l => { const v = brut(l), k = sansAccents(v); if (v) { ecritures[k] = ecritures[k] || {}; ecritures[k][v] = (ecritures[k][v] || 0) + 1; } });
    Object.entries(ecritures).forEach(([k, e]) => { retenue[k] = Object.keys(e).sort((a, b) => e[b] - e[a] || (a < b ? -1 : 1))[0]; });
    const nomDe = l => { const v = brut(l); return v ? [retenue[sansAccents(v)] || v] : []; };
    const c = compter(concernes, nomDe);
    if (!c.total) return {cle, titre, sousTitre: sousTitre(0), genre: 'vide'};
    const repetees = c.donnees.some(d => d.n > 1) && c.donnees.length <= Math.max(6, c.total * 0.6);
    return repetees ? {cle, titre, sousTitre: sousTitre(c.total), genre: 'barres', total: c.total, donnees: c.donnees.sort(plusGrandes)}
      : {cle, titre, sousTitre: sousTitre(c.total), genre: 'note', note: 'Des réponses écrites, presque toutes différentes : lis‑les dans le tableau.'};
  }

  // Tous les graphiques des éléments montrés
  function preparer(lignes) {
    const n = lignes.length, tous = () => pluriel(n, 'élément'), l = [];
    const cat = compter(lignes, x => [x.el.cat || SANS]);
    if (cat.donnees.length > 1) l.push({cle: 'cat', titre: 'Par catégorie', sousTitre: tous(), genre: 'barres', total: n, donnees: cat.donnees.sort(plusGrandes)});
    questionsDuProjet().forEach(q => { const f = ficheQuestion(q, lignes); if (f) l.push({...f, question: q.id}); });
    // Le lieu : par région, ou par département quand tout est dans la même région
    const reg = compter(lignes, x => [x.lieux.region || AILLEURS]), dep = compter(lignes, x => [x.lieux.departement || AILLEURS]);
    if (reg.donnees.length > 1) l.push({cle: 'region', titre: 'Par région', sousTitre: tous(), genre: 'barres', total: n, donnees: reg.donnees.sort(plusGrandes)});
    else if (dep.donnees.length > 1) l.push({cle: 'departement', titre: 'Par département', sousTitre: tous() + ' · ' + reg.donnees[0].nom, genre: 'barres', total: n, donnees: dep.donnees.sort(plusGrandes)});
    const dates = ficheDates('date', 'Par {pas} de collecte', lignes, x => Math.floor(cleDate(x.el) / 1e6) || null, tous);
    if (dates.genre === 'colonnes') l.push(dates);
    // Les longueurs et les surfaces, à partir de 3 lignes ou de 3 zones
    const mesure = (type, champ, titre, unites) => {
      const ls = lignes.filter(x => x.type === type && x.el[champ] > 0);
      if (ls.length < 3) return;
      const max = Math.max(...ls.map(x => x.el[champ])), [seuil, unite] = unites.find(u => max >= u[0]);
      l.push(ficheNombre(champ, titre + ' (' + unite + ')', ls, x => x.type === type && x.el[champ] > 0 ? x.el[champ] / (seuil || 1) : null, k => pluriel(k, type), unite));
    };
    mesure('ligne', 'longueur', 'Longueur des lignes', [[1000, 'km'], [0, 'm']]);
    mesure('zone', 'surface', 'Surface des zones', [[1e6, 'km²'], [1e4, 'ha'], [0, 'm²']]);
    return l;
  }

  // ---------- Dessiner (en SVG : le même dessin sert à l'écran et à l'image) ----------
  const regle = document.createElement('canvas').getContext('2d');
  const largeurTexte = (t, px, gras) => { if (enRapport) return largeurPDF(t, px, gras); regle.font = (gras ? 'bold ' : '') + px + 'px sans-serif'; return regle.measureText(t).width; };
  function tailler(t, l, px, gras) { // un nom trop long finit par « … »
    if (largeurTexte(t, px, gras) <= l) return t;
    let n = t.length;
    while (n > 1 && largeurTexte(t.slice(0, n) + '…', px, gras) > l) n--;
    return t.slice(0, n).trimEnd() + '…';
  }
  const texteSVG = (x, y, t, o = {}) => '<text x="' + arr(x) + '" y="' + arr(y) + '" font-size="' + (o.px || 13) + '" fill="' + (o.coul || ENCRE) + '"' + (o.gras ? ' font-weight="bold"' : '') + (o.ancre ? ' text-anchor="' + o.ancre + '"' : '') + '>' + esc(t) + '</text>';
  const arr = x => Math.round(x * 10) / 10;
  const barreH = (x, y, l, h) => l < 5 ? '<rect x="' + x + '" y="' + arr(y) + '" width="' + arr(l) + '" height="' + h + '"' : '<path d="M' + x + ' ' + arr(y) + 'h' + arr(l - 4) + 'a4 4 0 0 1 4 4v' + (h - 8) + 'a4 4 0 0 1 -4 4h' + arr(4 - l) + 'z"';
  const barreV = (x, bas, l, h) => h < 5 || l < 9 ? '<rect x="' + arr(x) + '" y="' + arr(bas - h) + '" width="' + arr(l) + '" height="' + arr(h) + '"' : '<path d="M' + arr(x) + ' ' + arr(bas) + 'v' + arr(4 - h) + 'a4 4 0 0 1 4 -4h' + arr(l - 8) + 'a4 4 0 0 1 4 4v' + arr(h - 4) + 'z"';
  const dire = (d, total, court) => enRapport ? nombreFr(d.n, 0) + (court ? '' : ' (' + partDe(d.n, total) + ')') : pourcent ? partDe(d.n, total) : nombreFr(d.n, 0);
  const direAxe = (x, total) => pourcent && !enRapport ? partDe(x, total) : nombreFr(x, 0);
  const phrase = (d, total) => d.nom + ' : ' + pluriel(d.n, 'élément') + ', ' + partDe(d.n, total);
  const marque = (f, i, d, dessin) => '<g class="gr-marque' + (choisie && choisie.cle === f.cle ? (choisie.i === i ? ' choisie' : ' autre') : '') + '" data-i="' + i + '"' +
    (d.n && !d.autres ? ' tabindex="0" role="button"' : '') + ' aria-label="' + esc(phrase(d, f.total)) + '"><title>' + esc(phrase(d, f.total)) + '</title>' + dessin + '</g>';
  const neutre = nom => nom === SANS || nom === AILLEURS;

  // Les barres montrées : au plus 12. Les plus petites sont comptées ensemble, sans barre : elle écraserait les autres.
  function barresMontrees(f) {
    if (f.donnees.length <= MAX_BARRES || (entiers.has(f.cle) && !enRapport)) return f.donnees;
    const garde = f.donnees.slice(0, MAX_BARRES - 1), reste = f.donnees.slice(MAX_BARRES - 1);
    return garde.concat({nom: 'Les ' + reste.length + ' autres, ensemble', n: reste.reduce((s, d) => s + d.n, 0), autres: true});
  }
  function dessinBarres(f, L) {
    const ds = barresMontrees(f), max = Math.max(1, ...ds.map(d => d.autres ? 0 : d.n)), H = 42, place = Math.max(...ds.map(d => largeurTexte(dire(d, f.total), 13, true))) + 8;
    const s = ds.map((d, i) => { const y = i * H, l = (L - place) * d.n / max;
      return marque(f, i, d, '<rect x="0" y="' + y + '" width="' + L + '" height="' + H + '" fill="transparent"/>' + texteSVG(0, y + 14, tailler(d.nom, L, 13.5), {px: 13.5}) +
        (d.n && !d.autres ? barreH(0, y + 20, Math.max(2, l), 14) + ' fill="' + (neutre(d.nom) ? GRIS : VERT) + '"/>' : '') + texteSVG((d.n && !d.autres ? Math.max(2, l) + 6 : 0), y + 31.5, dire(d, f.total), {gras: true})); }).join('');
    return {s, h: ds.length * H};
  }

  // Les graduations de l'axe : 0, 5, 10… (jamais une fraction d'élément)
  function graduations(max) { const pas = pasRond(max / 4, true), g = []; for (let x = 0; x <= max + 1e-9; x += pas) g.push(x); return g; }
  function dessinColonnes(f, L) {
    const ds = f.donnees, n = ds.length, max = Math.max(...ds.map(d => d.n)), haut = f.moyenne ? 34 : 18, P = 130, bas = haut + P;
    // Si chaque colonne a la place d'écrire son chiffre, l'axe des nombres ne sert à rien.
    const place = Math.max(...ds.map(d => largeurTexte(dire(d, f.total, true), 12.5, true))) + 4, chiffres = L / n >= place;
    const g = chiffres ? 0 : Math.max(...graduations(max).map(x => largeurTexte(direAxe(x, f.total), 11.5))) + 8;
    const pas = (L - g) / n, large = f.classes && !f.classes.unites ? pas - 2 : Math.min(28, pas - 2), hauteur = x => P * x / max;
    let s = '';
    if (!chiffres) graduations(max).forEach(x => { s += '<line x1="' + g + '" x2="' + L + '" y1="' + arr(bas - hauteur(x)) + '" y2="' + arr(bas - hauteur(x)) + '" stroke="' + TRAIT + '"/>' + texteSVG(g - 6, bas - hauteur(x) + 4, direAxe(x, f.total), {px: 11.5, coul: ENCRE2, ancre: 'end'}); });
    s += '<line x1="' + g + '" x2="' + L + '" y1="' + bas + '" y2="' + bas + '" stroke="#b9c3be"/>';
    s += ds.map((d, i) => { const x = g + i * pas, h = d.n ? Math.max(2, hauteur(d.n)) : 0;
      return marque(f, i, d, '<rect x="' + arr(x) + '" y="' + haut + '" width="' + arr(pas) + '" height="' + (P + 22) + '" fill="transparent"/>' + (h ? barreV(x + (pas - large) / 2, bas, large, h) + ' fill="' + VERT + '"/>' : '') +
        (d.n && chiffres ? texteSVG(x + pas / 2, bas - h - 5, dire(d, f.total, true), {px: 12.5, gras: true, ancre: 'middle'}) : '')); }).join('');
    // Sous l'axe : les limites des classes, les valeurs ou les dates ; quand elles sont trop serrées, une sur deux, une sur trois…
    const noms = f.classes && !f.classes.unites ? Array.from({length: n + 1}, (_, i) => [g + i * pas, f.ecrire(f.classes.debut + i * f.classes.pas)])
      : ds.map((d, i) => [g + (i + 0.5) * pas, d.court || f.ecrire(f.classes.debut + i)]);
    const places = noms.map(([x, t]) => { const l = largeurTexte(t, 11.5); return {t, l, x: borner(x, l / 2, L - l / 2)}; });
    const serres = saut => { const v = places.filter((_, i) => i % saut === 0); return v.some((a, i) => i && a.x - a.l / 2 < v[i - 1].x + v[i - 1].l / 2 + 6); };
    let saut = 1; while (saut < n && serres(saut)) saut++;
    places.forEach((a, i) => { if (i % saut === 0) s += texteSVG(a.x, bas + 16, a.t, {px: 11.5, coul: ENCRE2, ancre: 'middle'}); });
    if (f.moyenne) { // la moyenne : un trait pointillé, avec son nom et son chiffre
      const c = f.classes, x = g + (f.moyenne.valeur - c.debut + (c.unites ? 0.5 : 0)) / (c.pas * c.nb) * (L - g), l = largeurTexte(f.moyenne.texte, 11.5);
      // Le trait s'arrête autour du chiffre d'une colonne, pour ne pas le barrer.
      const i = borner(Math.floor((x - g) / pas), 0, n - 1), d = ds[i], sommet = bas - (d.n ? Math.max(2, hauteur(d.n)) : 0);
      const gene = d.n && chiffres && Math.abs(x - g - (i + 0.5) * pas) < largeurTexte(dire(d, f.total, true), 12.5, true) / 2 + 4;
      const trait = (a, b) => b - a < 4 ? '' : '<line x1="' + arr(x) + '" x2="' + arr(x) + '" y1="' + arr(a) + '" y2="' + arr(b) + '" stroke="' + ENCRE + '" stroke-width="1.5" stroke-dasharray="6 4" pointer-events="none"/>';
      s += (gene ? trait(16, sommet - 18) + trait(sommet, bas) : trait(16, bas)) + texteSVG(borner(x, l / 2, L - l / 2), 11, f.moyenne.texte, {px: 11.5, coul: ENCRE2, ancre: 'middle'});
    }
    return {s, h: bas + 24};
  }
  function dessinPartage(f, L) {
    const [oui, non] = f.donnees, vides = [oui, non].filter(d => !d.n).length, utile = L - (vides ? 0 : 2);
    let x = 0, s = '', lx = 0;
    [oui, non].forEach((d, i) => { // la légende d'abord : un nom qui ne tient pas dans son bloc y garde son chiffre
      const l = utile * d.n / f.total, t = dire(d, f.total), tient = largeurTexte(t, 13, true) + 14 <= l, nom = d.nom + (tient ? '' : enRapport ? ' : ' + t : ' (' + t + ')');
      s += '<rect x="' + arr(lx) + '" y="2" width="12" height="12" rx="3" fill="' + (i ? GRIS : VERT) + '"/>' + texteSVG(lx + 17, 13, nom, {px: 13.5}); lx += 17 + largeurTexte(nom, 13.5) + 18;
      if (d.n) s += marque(f, i, d, '<rect x="' + arr(x) + '" y="16" width="' + arr(l) + '" height="44" fill="transparent"/><rect x="' + arr(x) + '" y="24" width="' + arr(l) + '" height="28" rx="4" fill="' + (i ? GRIS : VERT) + '"/>' +
        (tient ? texteSVG(x + 8, 43, t, {gras: true, coul: i ? '#111' : '#fff'}) : ''));
      x += l + (d.n && !vides ? 2 : 0);
    });
    return {s, h: 60};
  }
  const cases = (f, L) => f.cases.map(([nom, v], i) => texteSVG(i % 4 * L / 4, 12, tailler(nom, L / 4 - 4, 11.5), {px: 11.5, coul: ENCRE2}) + texteSVG(i % 4 * L / 4, 32, tailler(v, L / 4 - 4, 16, true), {px: 16, gras: true})).join('');
  function dessin(f, L) {
    const d = f.genre === 'barres' ? dessinBarres(f, L) : f.genre === 'colonnes' ? dessinColonnes(f, L) : f.genre === 'partage' ? dessinPartage(f, L) : {s: '', h: 0};
    return f.cases ? {s: cases(f, L) + (d.s ? '<g transform="translate(0,48)">' + d.s + '</g>' : ''), h: d.h ? d.h + 48 : 38} : d;
  }

  // Le même dessin pour le rapport PDF (rapport.js), sans la barre touchée
  function dessinRapport(f, L) { const avant = choisie; choisie = null; enRapport = true; try { return dessin(f, L); } finally { enRapport = false; choisie = avant; } }
  // Ce qui est choisi en haut du tableau : le type, la catégorie, les mots cherchés, la barre touchée
  const texteFiltre = () => [$('ta-type').value && $('ta-type').selectedOptions[0].textContent, $('ta-cat').value, $('ta-recherche').value.trim() && '« ' + $('ta-recherche').value.trim() + ' »', filtreGraphique && filtreGraphique.libelle].filter(Boolean).join(' · ');

  // ---------- L'image d'un graphique, pour un rapport ou un mémoire ----------
  function imageSVG(f) {
    const L = 560, M = 24, l = L - 2 * M, lignes = couperTexte(f.titre, 46).slice(0, 3), avant = choisie;
    choisie = null; // l'image montre toutes les barres
    const d = dessin(f, l); choisie = avant;
    const y0 = 20 + lignes.length * 24 + 26, note = f.note ? couperTexte(f.note, 78) : [], h = y0 + d.h + note.length * 16 + 44, date = new Date();
    let auteur = ''; try { auteur = localStorage.getItem('auteur') || ''; } catch (e) {}
    const filtre = texteFiltre(), pied = 'Projet « ' + nomProjetActif() + ' »' + (filtre ? ' (' + filtre + ')' : '') + (auteur ? ' · ' + auteur : '') + ' · IGTMAPSIG, ' + deux(date.getDate()) + '/' + deux(date.getMonth() + 1) + '/' + date.getFullYear();
    return {l: L, h, svg: '<svg xmlns="http://www.w3.org/2000/svg" width="' + L + '" height="' + h + '" viewBox="0 0 ' + L + ' ' + h + '" font-family="sans-serif"><rect width="100%" height="100%" fill="#fff"/>' +
      lignes.map((t, i) => texteSVG(M, 36 + i * 24, t, {px: 19, gras: true})).join('') + texteSVG(M, 36 + lignes.length * 24 - 4, f.sousTitre, {px: 13, coul: ENCRE2}) +
      '<g transform="translate(' + M + ',' + y0 + ')">' + d.s + '</g>' + note.map((t, i) => texteSVG(M, y0 + d.h + 16 + i * 16, t, {px: 12, coul: ENCRE2})).join('') +
      texteSVG(M, h - 14, tailler(pied, l, 11.5), {px: 11.5, coul: ENCRE2}) + '</svg>'};
  }
  async function image(f, bouton, partager) {
    const texte = bouton.textContent, nom = 'graphique-' + (enSlug(f.titre).slice(0, 50).replace(/-+$/, '') || 'igtmapsig') + '.png';
    bouton.disabled = true; bouton.textContent = '⏳';
    let url;
    try {
      const o = imageSVG(f), zoom = 3, img = new Image(), cv = document.createElement('canvas');
      url = URL.createObjectURL(new Blob([o.svg], {type: 'image/svg+xml'}));
      await new Promise((ok, ko) => { img.onload = ok; img.onerror = () => ko(new Error('le dessin a échoué')); img.src = url; });
      cv.width = o.l * zoom; cv.height = o.h * zoom;
      const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
      const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'));
      if (!blob) throw new Error('l\'image est trop grande pour cet appareil');
      const fichier = new File([blob], nom, {type: 'image/png'});
      if (!partager) telechargerFichier(fichier, nom);
      else try { await navigator.share({files: [fichier], title: f.titre}); } catch (err) { if (err.name !== 'AbortError') telechargerFichier(fichier, nom); }
    } catch (err) { alert('L\'image n\'a pas pu être préparée : ' + err.message); }
    finally { if (url) URL.revokeObjectURL(url); bouton.disabled = false; bouton.textContent = texte; }
  }

  // ---------- Le panneau ----------
  const TITRES_CHIFFRES = {cat: 'Catégorie', region: 'Région', departement: 'Département', date: 'Date'};
  const tableauChiffres = f => '<table class="gr-chiffres">' + (f.chiffres ? f.chiffres.map(([a, b]) => '<tr><td>' + esc(a) + '</td><td colspan="2">' + esc(b) + '</td></tr>').join('') : '') +
    '<tr><th>' + (f.classes ? 'Valeur' : TITRES_CHIFFRES[f.cle] || 'Réponse') + '</th><th>Nombre</th><th>%</th></tr>' + f.donnees.map(d => '<tr><td>' + esc(d.nom) + '</td><td>' + nombreFr(d.n, 0) + '</td><td>' + esc(partDe(d.n, f.total)) + '</td></tr>').join('') + '</table>';
  function htmlFiche(f, L) {
    const d = dessin(f, L), c = choisie && choisie.cle === f.cle && f.donnees ? barresMontrees(f)[choisie.i] : null, plein = f.genre !== 'vide' && f.genre !== 'note', b = (a, t, plus = '') => '<button type="button" data-action="' + a + '"' + plus + '>' + t + '</button>';
    return '<section class="gr-fiche" data-cle="' + esc(f.cle) + '"><h3>' + esc(f.titre) + '</h3><small>' + esc(f.genre === 'vide' ? 'Personne n\'a encore répondu à cette question.' : f.sousTitre) + '</small>' +
      (d.h ? '<svg class="gr-dessin" width="' + L + '" height="' + arr(d.h) + '" viewBox="0 0 ' + L + ' ' + arr(d.h) + '" role="group" aria-label="' + esc('Graphique : ' + f.titre + ', ' + f.sousTitre) + '">' + d.s + '</svg>' : '') +
      (f.note ? '<p class="gr-note">' + esc(f.note) + '</p>' : '') +
      (c ? '<div class="gr-choix"><b>' + esc(phrase(c, f.total)) + '</b><div>' + b('voir', '📋 Voir ces éléments') + b('garder', '📊 Graphiques de ce groupe') + '</div></div>' : '') +
      (f.donnees && deplies.has(f.cle) ? tableauChiffres(f) : '') +
      '<div class="gr-boutons">' + (f.genre === 'note' && f.question ? b('tableau', '📋 Voir le tableau') : '') + (f.donnees ? b('chiffres', deplies.has(f.cle) ? 'Cacher les chiffres' : 'Chiffres') : '') +
      (f.donnees && f.genre === 'barres' && f.donnees.length > MAX_BARRES ? b('entier', entiers.has(f.cle) ? 'Réduire' : 'Tout voir (' + f.donnees.length + ')') : '') +
      (f.triable ? b('ordre', f.enOrdre ? '↕ Du plus grand' : '↕ Ordre de la liste') : '') +
      (plein ? b('image', '🖼 Image', ' title="Télécharger ce graphique en image"') + (partagePossible ? b('partager', '📤', ' title="Partager ce graphique" aria-label="Partager ce graphique"') : '') : '') + '</div></section>';
  }

  let montrees = []; // les lignes montrées au dernier dessin
  function dessiner(lignes = montrees) {
    montrees = lignes;
    const boite = $('gr-conteneur'), liste = $('gr-liste'), haut = boite.scrollTop, n = lignes.length;
    boite.style.display = n ? '' : 'none';
    if (!n) { liste.innerHTML = ''; return; }
    fiches = preparer(lignes);
    if (choisie && !fiches.some(f => f.cle === choisie.cle && f.donnees && choisie.i < barresMontrees(f).length)) choisie = null;
    const regionsVues = new Set(lignes.map(l => l.lieux.region).filter(Boolean)).size, jours = new Set(lignes.map(l => Math.floor(cleDate(l.el) / 1e6)).filter(Boolean)).size, photos = lignes.filter(l => l.el.photo).length;
    $('gr-resume').innerHTML = [[n, n > 1 ? 'éléments' : 'élément'], [regionsVues, regionsVues > 1 ? 'régions' : 'région'], [jours, jours > 1 ? 'jours de collecte' : 'jour de collecte'], [photos, photos > 1 ? 'photos' : 'photo']]
      .map(([v, t]) => '<div><b>' + nombreFr(v, 0) + '</b><span>' + t + '</span></div>').join('');
    [['gr-nombre', !pourcent], ['gr-pourcent', pourcent]].forEach(([id, oui]) => { $(id).classList.toggle('actif', oui); $(id).setAttribute('aria-pressed', String(oui)); });
    // Deux colonnes sur un écran large. La largeur d'une fiche donne celle du dessin : les textes gardent leur taille.
    const large = boite.clientWidth >= 620, L = Math.max(200, Math.floor((boite.clientWidth - (large ? 12 : 0)) / (large ? 2 : 1)) - 28);
    liste.classList.toggle('deux', large);
    liste.innerHTML = fiches.map(f => htmlFiche(f, L)).join('');
    $('gr-nombre').parentNode.style.display = fiches.some(f => f.donnees) ? '' : 'none'; // rien à compter en pourcentage
    const qs = questionsDuProjet(), p = projets.find(x => x.id === projetActif);
    $('gr-aide').textContent = !fiches.length ? 'Il n\'y a pas encore assez de différences entre tes éléments pour faire un graphique.' + (qs.length ? '' : ' Ajoute des questions à ton projet (🗂, puis « 📝 Questions du formulaire ») : chacune aura son graphique.')
      : 'Touche une barre pour voir son chiffre et les éléments qu\'elle compte.' + (qs.length || (p && p.proprietaire) ? '' : ' Ajoute des questions à ton projet (🗂, puis « 📝 Questions du formulaire ») : chacune aura son graphique.');
    boite.scrollTop = haut;
  }

  // Ne garder que les éléments d'une barre : dans le tableau, ou dans les graphiques
  function garder(f, d, vue) {
    filtreGraphique = {libelle: f.titre + ' : ' + d.nom, garde: d.garde, projet: projetActif, question: f.question || null};
    choisie = null; vueTable = vue;
    $(vue === 'graphiques' ? 'gr-conteneur' : 'ta-conteneur').scrollTop = 0;
    dessinerTable(); // dans table.js : le filtre s'ajoute à la recherche et aux deux listes
  }
  function toucher(cible) {
    const g = cible.closest('.gr-marque[tabindex]'), fiche = cible.closest('.gr-fiche'), f = fiche && fiches.find(x => x.cle === fiche.dataset.cle);
    if (!g || !f) return false;
    const i = Number(g.dataset.i);
    choisie = choisie && choisie.cle === f.cle && choisie.i === i ? null : {cle: f.cle, i};
    dessiner();
    const x = document.querySelector('.gr-fiche[data-cle="' + CSS.escape(f.cle) + '"] .gr-choix'); if (x) x.scrollIntoView({block: 'nearest'});
    return true;
  }
  $('gr-liste').addEventListener('click', e => {
    const b = e.target.closest('button[data-action]'), fiche = e.target.closest('.gr-fiche'), f = fiche && fiches.find(x => x.cle === fiche.dataset.cle);
    if (!b || !f) { toucher(e.target); return; }
    const a = b.dataset.action, basculer = s => { if (!s.delete(f.cle)) s.add(f.cle); if (choisie && choisie.cle === f.cle) choisie = null; dessiner(); };
    if (a === 'chiffres') basculer(deplies);
    else if (a === 'entier') basculer(entiers);
    else if (a === 'ordre') basculer(ordreListe);
    else if (a === 'image' || a === 'partager') image(f, b, a === 'partager');
    else if (a === 'tableau') { vueTable = 'tableau'; dessinerTable(); }
    else if (choisie) garder(f, barresMontrees(f)[choisie.i], a === 'voir' ? 'tableau' : 'graphiques');
  });
  $('gr-liste').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && toucher(e.target)) e.preventDefault(); });
  [['gr-nombre', false], ['gr-pourcent', true]].forEach(([id, oui]) => { $(id).onclick = () => { pourcent = oui; try { localStorage.setItem('graphiques-pourcent', oui ? '1' : '0'); } catch (e) {} dessiner(); }; });
  // Le téléphone tourné ou la fenêtre agrandie : les dessins reprennent la bonne largeur.
  let attente; addEventListener('resize', () => { clearTimeout(attente); attente = setTimeout(() => { if (document.body.classList.contains('table') && vueTable === 'graphiques') dessiner(); }, 150); });
  // « 📊 Graphiques », dans « Mes projets »
  $('pr-graphiques').onclick = () => { map.closePopup(); document.body.classList.remove('projets', 'thematique', 'miseenpage', 'recherche', 'questions'); document.body.classList.add('table'); ouvrirTable('graphiques'); };
  return {dessiner, preparer, imageSVG, dessinRapport, texteFiltre, montrees: () => montrees};
})();
