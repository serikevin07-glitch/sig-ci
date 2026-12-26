// IGTMAPSIG : le rapport de terrain (version 3.29) : un document PDF prêt à imprimer ou à envoyer, fait à partir du projet ouvert
// (« ⬇ Exporter », ou en bas des graphiques). Il se fait sur l'appareil, sans connexion :
//   - le résumé (combien d'éléments, où, quand) et, si on veut, une présentation et une conclusion écrites par l'élève ;
//   - la carte des éléments, avec la légende, l'échelle, le nord et la situation dans le pays ;
//   - les graphiques de graphiques.js ;
//   - les tableaux : les éléments et leurs coordonnées, puis les réponses aux questions ;
//   - les fiches, avec les photos.
// Chaque élément a un numéro, le même sur la carte, dans les tableaux et sur sa fiche.
// Ouvert depuis des graphiques filtrés (une catégorie, une région, une barre touchée), il peut ne garder que ces éléments.
// A besoin de mesures.js, app.js, regions.js, miseenpage.js, table.js, recherche.js, projets.js, formulaires.js, pdf.js,
// graphiques.js, dessin.js et export.js, chargés avant lui.
const Rapport = (() => {
  const MG = 42, LU = 595.28 - 2 * MG, HAUT = 46, BAS = 790; // la marge, la largeur utile, le haut et le bas du texte (en points)
  const LC = (LU - 14) / 2;                                  // la largeur d'une colonne, quand il y en a deux
  const VERT = '#0E4D3A', ENCRE = '#1f2a26', GRIS = '#55615c', TRAIT = '#d5ddd9', PALE = '#f1f5f3';
  // Les points : une forme et une couleur par catégorie, pour que la carte se lise aussi imprimée en noir et blanc
  const SIGNES = [['rond', '#257de0'], ['carre', '#e8601c'], ['triangle', '#008a17'], ['losange', '#6a4ce2'], ['envers', '#a87400'], ['croix', '#c2185b']];
  const AUTRE_SIGNE = ['cercle', '#6b7772'];
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  let doc, y; // le document en cours, et la hauteur où l'on écrit

  // ---------- Écrire ----------
  function place(h) { if (y + h <= BAS) return false; doc.page(); y = HAUT; return true; }
  // Le titre d'une partie, jamais seul en bas d'une page : « suite » est la hauteur de ce qui vient dessous
  function section(t, suite = 40) {
    if (y > HAUT) y += 14;
    place(32 + suite);
    doc.texte(MG, y + 12, t, {px: 14, gras: true, coul: VERT});
    doc.ligne(MG, y + 19, MG + LU, y + 19, {trait: VERT, ep: 0.8});
    y += 32;
  }
  function paragraphe(t, px = 10, coul = ENCRE) {
    couperPDF(t, LU, px).forEach(l => { place(px * 1.45); doc.texte(MG, y + px, l, {px, coul}); y += px * 1.45; });
  }
  function sousTitre(t) { // au-dessus d'un tableau, jamais seul en bas d'une page
    y += 10;
    place(90);
    doc.texte(MG, y + 10, t, {px: 10.5, gras: true});
    y += 18;
  }
  const jour = el => (String(el.date || '').match(/\d{1,2}\/\d{1,2}\/\d{4}/) || [''])[0];
  const heure = el => { const m = String(el.date || '').match(/ (\d{1,2}):(\d{2})/); return m ? Number(m[1]) + ' h ' + m[2] : ''; };
  // « d'Abidjan » et « d'Oumé », mais « de Yamoussoukro » et « de Ouaninou » : devant ces sons-là, pas d'apostrophe (version 3.30)
  const deDep = nom => (/^(?!ou[aeéi])[aeiouéèêâîô]/i.test(nom) ? 'd\'' : 'de ') + nom;
  const regionEcrite = nom => nom.startsWith('District') ? nom : 'région ' + nom;

  // ---------- Le résumé ----------
  function resume(ls, total, filtre) {
    const n = ls.length, de = t => ls.filter(l => l.type === t), somme = (l, champ) => l.reduce((s, x) => s + (x.el[champ] || 0), 0);
    const jours = [...new Set(ls.map(l => Math.floor(cleDate(l.el) / 1e6)).filter(Boolean))].sort((a, b) => a - b);
    const ecrit = j => String(j % 100).padStart(2, '0') + '/' + String(Math.floor(j / 100) % 100).padStart(2, '0') + '/' + Math.floor(j / 1e4);
    const mesure = (l, texte) => ' (' + texte + (l.length > 1 ? ' au total)' : ')');
    const points = de('point'), lignes = de('ligne'), zones = de('zone');
    const quoi = [points.length && pluriel(points.length, 'point'), lignes.length && pluriel(lignes.length, 'ligne') + mesure(lignes, texteLongueur(somme(lignes, 'longueur'))),
      zones.length && pluriel(zones.length, 'zone') + mesure(zones, texteSurface(somme(zones, 'surface')))].filter(Boolean);
    const seul = quoi.length === 1, feminin = seul && !points.length, s = n > 1 ? 's' : '', phrases = [];
    if (n < total) phrases.push('Ce rapport porte sur ' + n + ' des ' + total + ' éléments du projet' + (filtre ? ' (' + filtre + ')' : '') + '.');
    phrases.push((seul ? quoi[0] : n + ' éléments') + (n > 1 ? ' ont' : ' a') + ' été relevé' + (feminin ? 'e' : '') + s +
      (jours.length > 1 ? ' en ' + jours.length + ' jours de collecte, du ' + ecrit(jours[0]) + ' au ' + ecrit(jours[jours.length - 1]) : jours.length ? ' le ' + ecrit(jours[0]) : '') + (seul ? '' : ' : ' + enumerer(quoi)) + '.');
    // Où : les régions, ou les départements quand tout est dans la même région
    const compter = cle => { const m = new Map(); ls.forEach(l => { const v = l.lieux[cle]; if (v) m.set(v, (m.get(v) || 0) + 1); }); return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')); };
    const reg = compter('region'), dep = compter('departement'), ils = (feminin ? 'Elle' : 'Il') + s + (n > 1 ? ' se trouvent dans ' : ' se trouve dans ');
    const dire = l => enumerer(l.slice(0, 8).map(([v, k]) => nomCourt(v) + ' (' + k + ')').concat(l.length > 8 ? [(l.length - 8) + ' de plus'] : []));
    if (reg.length > 1) phrases.push(ils + reg.length + ' régions : ' + dire(reg) + '.');
    else if (reg.length && dep.length > 1) phrases.push(ils + 'la même région (' + nomCourt(reg[0][0]) + '), dans ' + dep.length + ' départements : ' + dire(dep) + '.');
    else if (reg.length && dep.length) phrases.push(ils + 'le département ' + deDep(dep[0][0]) + ' (' + regionEcrite(reg[0][0]) + ').');
    const gps = points.filter(l => l.el.origine === 'gps' && typeof l.el.precision === 'number'), precision = nombreFr(somme(gps, 'precision') / (gps.length || 1), 0);
    if (gps.length) phrases.push((n === 1 ? 'Il a été pris au GPS' : gps.length === n ? 'Tous ont été pris au GPS' : gps.length > 1 ? gps.length + ' points ont été pris au GPS' : 'Un point a été pris au GPS') +
      ', avec une précision ' + (gps.length > 1 ? 'moyenne ' : '') + 'de ± ' + precision + ' m.');
    const lieu = reg.length > 1 ? [reg.length, 'régions'] : [dep.length, dep.length > 1 ? 'départements' : 'département'], photos = ls.filter(l => aPhoto(l.el)).length;
    return {texte: phrases.join(' '), cases: [[n, n > 1 ? 'éléments' : 'élément'], lieu, [jours.length, jours.length > 1 ? 'jours de collecte' : 'jour de collecte'], [photos, photos > 1 ? 'photos' : 'photo']]};
  }

  // ---------- La carte ----------
  // Un polygone ou une ligne coupé au bord d'un rectangle [x1, y1, x2, y2] : ce qui ne se voit pas n'est pas écrit dans le fichier.
  function couperPolygone(p, [x1, y1, x2, y2]) {
    for (const [i, v, s] of [[0, x1, 1], [0, x2, -1], [1, y1, 1], [1, y2, -1]]) {
      const r = [];
      p.forEach((b, k) => {
        const a = p[(k + p.length - 1) % p.length], da = (a[i] - v) * s, db = (b[i] - v) * s;
        if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); r.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
        if (db >= 0) r.push(b);
      });
      p = r;
    }
    return p;
  }
  function couperLigne(p, [x1, y1, x2, y2]) {
    const morceaux = [];
    let enCours = null;
    for (let k = 1; k < p.length; k++) {
      const a = p[k - 1], b = p[k], dx = b[0] - a[0], dy = b[1] - a[1];
      let t0 = 0, t1 = 1;
      for (const [q, r] of [[-dx, a[0] - x1], [dx, x2 - a[0]], [-dy, a[1] - y1], [dy, y2 - a[1]]]) {
        if (!q) { if (r < 0) t1 = -1; } else if (q < 0) t0 = Math.max(t0, r / q); else t1 = Math.min(t1, r / q);
      }
      if (t0 > t1) { enCours = null; continue; }
      const point = t => [a[0] + dx * t, a[1] + dy * t];
      if (!enCours || t0 > 0) morceaux.push(enCours = [point(t0)]);
      enCours.push(point(t1));
      if (t1 < 1) enCours = null;
    }
    return morceaux;
  }
  // Les sommets trop proches pour se voir sont laissés de côté.
  function alleger(p) {
    const r = [];
    p.forEach((a, i) => { const b = r[r.length - 1]; if (!b || i === p.length - 1 || Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.35) r.push(a); });
    return r;
  }
  const enChemin = (p, ferme) => p.map((a, i) => [i ? 'L' : 'M', a[0], a[1]]).concat(ferme ? [['Z']] : []);
  function signe(x, v, [forme, coul], r) {
    const o = {fond: coul, trait: '#ffffff', ep: 0.8}, poly = (...p) => doc.chemin(enChemin(p.map(([a, b]) => [x + a * r, v + b * r]), true), o);
    if (forme === 'rond') doc.cercle(x, v, r, o);
    else if (forme === 'cercle') doc.cercle(x, v, r * 0.85, {fond: '#ffffff', trait: coul, ep: 1.3});
    else if (forme === 'carre') poly([-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]);
    else if (forme === 'triangle') poly([0, -1.15], [1.1, 0.85], [-1.1, 0.85]);
    else if (forme === 'envers') poly([0, 1.15], [1.1, -0.85], [-1.1, -0.85]);
    else if (forme === 'losange') poly([0, -1.25], [1.1, 0], [0, 1.25], [-1.1, 0]);
    else poly([-0.4, -1.1], [0.4, -1.1], [0.4, -0.4], [1.1, -0.4], [1.1, 0.4], [0.4, 0.4], [0.4, 1.1], [-0.4, 1.1], [-0.4, 0.4], [-1.1, 0.4], [-1.1, -0.4], [-0.4, -0.4]);
  }
  // Les 6 catégories de points les plus fréquentes ont leur signe ; les autres sont réunies sous un cercle gris.
  const SANS = 'Sans catégorie', catDe = l => l.el.cat || SANS;
  function categoriesPoints(ls) {
    const m = new Map();
    ls.filter(l => l.type === 'point').forEach(l => m.set(catDe(l), (m.get(catDe(l)) || 0) + 1));
    const t = [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')), reste = t.splice(SIGNES.length);
    return {signeDe: new Map(t.map(([c], i) => [c, SIGNES[i]])), legende: t.map(([c, n], i) => [SIGNES[i], c, n])
      .concat(reste.length ? [[AUTRE_SIGNE, reste.length > 1 ? reste.length + ' autres catégories' : reste[0][0], reste.reduce((s, x) => s + x[1], 0)]] : [])};
  }
  const degres = (v, cote) => { const s = Math.round(Math.abs(v) * 3600), m = Math.floor(s % 3600 / 60), q = s % 60; return Math.floor(s / 3600) + '°' + String(m).padStart(2, '0') + '\'' + (q ? String(q).padStart(2, '0') + '"' : '') + cote; };
  const LCARTE = 344, HCARTE = 330; // la largeur et la hauteur de la carte
  // Les échelles rondes : la carte prend la première où tout tient. L'échelle écrite est exacte : on peut mesurer à la règle.
  const ECHELLES = [5e3, 1e4, 15e3, 2e4, 25e3, 3e4, 4e4, 5e4, 75e3, 1e5, 125e3, 15e4, 2e5, 25e4, 3e5, 4e5, 5e5, 6e5, 75e4, 1e6, 125e4, 15e5, 2e6, 25e5, 3e6, 4e6, 5e6, 6e6];
  const AVEC_PLAN = 1e5;            // jusqu'à 1/100 000, le fond est le Plan (OpenStreetMap), s'il est disponible
  const NOMMES = /^(Capitale|Ville|Village|Quartier)$/, BLEU = '#8dbcdc';
  const latDe = v => Math.atan(Math.sinh(v)) * 180 / Math.PI; // la latitude d'une ordonnée de Mercator

  // Ce que montre la carte : son cadre (x, y, l, h), son échelle, et px(lat, lng), la place d'un lieu sur la page.
  // Tous les éléments y tiennent, avec une marge. Un élément seul est montré avec 8 km autour de lui.
  function preparerVue(ls, x, y) {
    const pts = ls.flatMap(l => l.el.coords || [[l.el.lat, l.el.lng]]).map(([lat, lng]) => [mercX(lng), mercY(lat)]), l = LCARTE, h = HCARTE;
    const [x1, x2, y1, y2] = pts.reduce((b, p) => [Math.min(b[0], p[0]), Math.max(b[1], p[0]), Math.min(b[2], p[1]), Math.max(b[3], p[1])], [Infinity, -Infinity, Infinity, -Infinity]);
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, metres = RAYON_TERRE * Math.cos(latDe(cy) * Math.PI / 180); // metres : par radian, au centre
    const besoin = Math.max((x2 - x1) * 1.2 / l, (y2 - y1) * 1.2 / h) * metres;                              // en mètres par point de la page
    const voulue = (besoin * l < 60 ? 8000 / l : besoin) * 72 / 0.0254;                                      // un point : 1/72 de pouce (0,0254 m)
    const echelle = ECHELLES.find(e => e >= voulue) || Math.ceil(voulue / 1e6) * 1e6, k = metres * 72 / 0.0254 / echelle; // k : les points par radian
    return {x, y, l, h, cx, cy, k, echelle, metresParPoint: metres / k, px: (lat, lng) => [x + l / 2 + (mercX(lng) - cx) * k, y + h / 2 - (mercY(lat) - cy) * k],
      lng1: (cx - l / 2 / k) * 180 / Math.PI, lng2: (cx + l / 2 / k) * 180 / Math.PI, lat1: latDe(cy - h / 2 / k), lat2: latDe(cy + h / 2 / k)};
  }

  // Le fond « Plan » : les rues et les bâtiments, pour une petite étendue. Ses morceaux viennent d'internet ou, sans connexion,
  // de ce que le téléphone a gardé (sw.js). S'il en manque un, la carte se fait sans lui. Renvoie le numéro de l'image, ou null.
  async function fondPlan(v) {
    const parRadian = z => 256 * 2 ** z / (2 * Math.PI);
    let z = 1;
    while (z < 19 && parRadian(z) / v.k < 1.2) z++; // au moins 1,2 pixel par point : les noms des rues restent lisibles sur le papier
    const r = parRadian(z), l = Math.round(v.l * r / v.k), h = Math.round(v.h * r / v.k), x0 = (v.cx + Math.PI) * r - l / 2, y0 = (Math.PI - v.cy) * r - h / 2;
    const cv = document.createElement('canvas'), ctx = cv.getContext('2d'), morceaux = [], arret = new AbortController(), minuterie = setTimeout(() => arret.abort(), 15000);
    cv.width = l; cv.height = h;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, l, h);
    ctx.globalAlpha = 0.75; // un peu pâle : les éléments relevés se voient d'abord
    for (let x = Math.floor(x0 / 256); x * 256 < x0 + l; x++) for (let y = Math.floor(y0 / 256); y * 256 < y0 + h; y++) morceaux.push([x, y]);
    try {
      await Promise.all(morceaux.map(async ([x, y]) => {
        const rep = await fetch('https://tile.openstreetmap.org/' + z + '/' + x + '/' + y + '.png', {signal: arret.signal});
        if (!rep.ok || rep.headers.get('x-sig-ci') === 'hachures') throw new Error('un morceau manque');
        ctx.drawImage(await createImageBitmap(await rep.blob()), Math.round(x * 256 - x0), Math.round(y * 256 - y0));
      }));
      const blob = await new Promise((ok, ko) => cv.toBlob(b => b ? ok(b) : ko(new Error('image impossible')), 'image/jpeg', 0.85));
      return doc.ajouterImage(new Uint8Array(await blob.arrayBuffer()), l, h);
    } catch (e) { arret.abort(); return null; }
    finally { clearTimeout(minuterie); }
  }

  // Le fond dessiné, avec ce qui est sur l'appareil : les limites, les cours d'eau et les plans d'eau.
  // Renvoie ce qui se voit (pour la légende) et le plus long morceau visible de chaque grand cours d'eau (pour écrire son nom).
  function fondDessine(v, eau) {
    const bord = [v.x - 6, v.y - 6, v.x + v.l + 6, v.y + v.h + 6], vus = {region: false, departement: false, eau: false}, fleuves = new Map();
    const visible = f => { const b = f.cadre || (f.cadre = cadreDe(f.geometry)); return b[0] <= v.lng2 && b[2] >= v.lng1 && b[1] <= v.lat2 && b[3] >= v.lat1; };
    const aire = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2);
    // Dessine un polygone ; renvoie vrai si son bord se voit, donc s'il ne couvre pas tout le cadre.
    const polygone = (f, o) => {
      const anneaux = polygonesDe(f.geometry).flat().map(a => alleger(couperPolygone(a.slice(0, -1).map(([lng, lat]) => v.px(lat, lng)), bord))).filter(a => a.length > 2);
      doc.chemin(anneaux.flatMap(a => enChemin(a, true)), o);
      return anneaux.some(a => aire(a) < 0.995 * (v.l + 12) * (v.h + 12));
    };
    const regs = regions.filter(visible), eaux = eau ? eau.features : [];
    doc.rect(v.x, v.y, v.l, v.h, {fond: '#e6ebee'}); // hors du pays
    regs.forEach(f => polygone(f, {fond: '#ffffff'}));
    eaux.filter(f => f.geometry.type.endsWith('Polygon') && visible(f)).forEach(f => { if (polygone(f, {fond: '#c9e2f2', trait: BLEU, ep: 0.4})) vus.eau = true; });
    eaux.filter(f => f.geometry.type.endsWith('LineString')).forEach(f => {
      const {nom, grand} = f.properties;
      (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates).forEach(l => {
        if (!l.some(([lng, lat]) => lng > v.lng1 && lng < v.lng2 && lat > v.lat1 && lat < v.lat2)) return;
        couperLigne(l.map(([lng, lat]) => v.px(lat, lng)), bord).map(alleger).forEach(m => {
          doc.chemin(enChemin(m), {trait: BLEU, ep: grand ? 1.5 : 0.8});
          vus.eau = true;
          if (grand && nom && m.length > (fleuves.get(nom) || []).length) fleuves.set(nom, m);
        });
      });
    });
    departements.filter(visible).forEach(f => { if (polygone(f, {trait: '#b9b9b9', ep: 0.5})) vus.departement = true; });
    regs.forEach(f => { if (polygone(f, {trait: '#6e6e6e', ep: 1})) vus.region = true; });
    return {vus, fleuves};
  }

  // Les éléments relevés, puis les textes : une place n'est prise qu'une fois. D'abord les grandes villes, puis les numéros,
  // les cours d'eau et les autres villes. Renvoie le nombre de villes et de villages écrits.
  function dessinerElements(v, ls, signeDe, avecNumeros, plan, fleuves) {
    const deType = t => ls.filter(l => l.type === t), prises = [], r = ls.length > 200 ? 2.6 : 3.8; // r : la taille des signes
    const libre = b => b[0] > v.x + 2 && b[2] < v.x + v.l - 2 && b[1] > v.y + 2 && b[3] < v.y + v.h - 2 && !prises.some(p => b[0] < p[2] && p[0] < b[2] && b[1] < p[3] && p[1] < b[3]);
    // Écrire un nom à la première place libre parmi des places [x, y] ; renvoie faux s'il n'y en a pas.
    const nommer = (t, essais, o) => {
      const w = largeurPDF(t, o.px, o.gras), b = essais(w).find(([a, d]) => libre([a - 0.5, d - o.px * 0.78, a + w + 0.5, d + o.px * 0.2]));
      if (!b) return false;
      prises.push([b[0] - 0.5, b[1] - o.px * 0.78, b[0] + w + 0.5, b[1] + o.px * 0.2]);
      doc.texte(b[0], b[1], t, {halo: 2, ...o});
      return true;
    };
    deType('zone').forEach(l => doc.chemin(enChemin(l.el.coords.map(p => v.px(p[0], p[1])), true), {fond: couleurs.zones, trait: couleurs.zones, ep: 1.2, alpha: 0.3}));
    deType('ligne').forEach(l => doc.chemin(enChemin(l.el.coords.map(p => v.px(p[0], p[1]))), {trait: couleurs.lignes, ep: 2}));
    const places = ls.map(l => {
      const [x, y] = l.type === 'ligne' ? v.px(...l.el.coords[Math.floor(l.el.coords.length / 2)]) : v.px(...centreDe(l.el));
      if (l.type === 'point') prises.push([x - r, y - r, x + r, y + r]);
      return {l, x, y};
    });
    if (plan) { // le Plan a déjà ses noms ; ses auteurs sont cités sur la carte
      const t = '© les contributeurs d\'OpenStreetMap', w = largeurPDF(t, 6);
      prises.push([v.x + v.l - w - 6, v.y + v.h - 11, v.x + v.l, v.y + v.h]);
      doc.texte(v.x + v.l - w - 3, v.y + v.h - 3.5, t, {px: 6, coul: '#444444', halo: 2});
    }
    const villes = plan ? [] : (lieux || []).filter(p => NOMMES.test(p.type) && p.lat > v.lat1 && p.lat < v.lat2 && p.lng > v.lng1 && p.lng < v.lng2)
      .sort((a, b) => b.pop - a.pop || a.importance - b.importance).slice(0, 80).map(p => ({nom: p.nom, p: v.px(p.lat, p.lng)}))
      .filter(({p: [x, y]}) => x > v.x + 4 && x < v.x + v.l - 4 && y > v.y + 4 && y < v.y + v.h - 4);
    let nb = 0;
    const ecrireVilles = (liste, distances) => liste.forEach(({nom, p: [x, y]}) => { // distances : celles essayées, de la ville à son nom
      const essais = w => distances.flatMap(d => [[x + 3 + d, y + 2.6], [x - 3 - d - w, y + 2.6], [x - w / 2, y - 3.5 - d], [x - w / 2, y + 8.5 + d]]);
      if (nb >= 18 || !nommer(nom, essais, {px: 7.5, coul: '#444444'})) return;
      nb++;
      prises.push([x - 1.5, y - 1.5, x + 1.5, y + 1.5]);
      doc.rect(x - 1.3, y - 1.3, 2.6, 2.6, {fond: '#444444'});
    });
    ecrireVilles(villes.slice(0, 8), [0.5, 4, 8, 12]);
    places.filter(p => p.l.type === 'point').forEach(p => signe(p.x, p.y, signeDe.get(catDe(p.l)) || AUTRE_SIGNE, r));
    if (avecNumeros) places.forEach(({l, x, y}) => {
      const e = l.type === 'point' ? r + 1.5 : 1;
      nommer(String(l.numero), w => [[x + e, y + 2.5], [x - e - w, y + 2.5], [x - w / 2, y - e - 0.5], [x - w / 2, y + e + 5.5], [x + e - 1, y - e + 1], [x - e - w + 1, y - e + 1]], {px: 7, gras: true});
    });
    fleuves.forEach((t, nom) => nommer(nom, w => [0.5, 0.35, 0.65, 0.2, 0.8].map(p => t[Math.floor(p * (t.length - 1))]).flatMap(([x, y]) => [[x + 4, y + 2.5], [x - 4 - w, y + 2.5]]), {px: 7, coul: '#2f7ca8'}));
    ecrireVilles(villes.slice(8), [0.5]);
    return nb;
  }

  // Le cadre et ses graduations, en degrés, minutes et secondes
  function dessinerCadre(v) {
    const pas = [5, 2, 1, 1 / 2, 1 / 4, 1 / 6, 1 / 12, 1 / 30, 1 / 60, 1 / 120, 1 / 360].find(p => (v.lng2 - v.lng1) / p >= 2.4) || 1 / 720, trait = {trait: '#333333', ep: 0.8}, bas = v.y + v.h;
    doc.rect(v.x, v.y, v.l, v.h, trait);
    for (let i = Math.ceil(v.lng1 / pas); i * pas < v.lng2; i++) {
      const x = v.px(0, i * pas)[0];
      if (x < v.x + 14 || x > v.x + v.l - 14) continue;
      doc.ligne(x, bas, x, bas + 4, trait);
      doc.texte(x, bas + 11, degres(i * pas, i < 0 ? 'O' : i ? 'E' : ''), {px: 6.5, coul: GRIS, ancre: 'middle'});
    }
    for (let i = Math.ceil(v.lat1 / pas); i * pas < v.lat2; i++) {
      const y = v.px(i * pas, 0)[1];
      if (y < v.y + 5 || y > bas - 5) continue;
      doc.ligne(v.x - 4, y, v.x, y, trait);
      doc.texte(v.x - 5.5, y + 2.2, degres(i * pas, i < 0 ? 'S' : 'N'), {px: 6.5, coul: GRIS, ancre: 'end'});
    }
  }

  // À droite de la carte : la situation dans le pays (le cadre rouge), la légende, l'échelle et le nord
  function dessinerCote(v, ls, legende, vus) {
    const x = v.x + v.l + 14, l = MG + LU - x, h = 108, bas = v.y + v.h, nb = t => ls.filter(e => e.type === t).length;
    const p = regions.reduce((b, f) => [Math.min(b[0], f.cadre[0]), Math.min(b[1], f.cadre[1]), Math.max(b[2], f.cadre[2]), Math.max(b[3], f.cadre[3])], [180, 90, -180, -90]);
    const k = Math.min(l / (mercX(p[2]) - mercX(p[0])), h / (mercY(p[3]) - mercY(p[1])));
    const X = lng => x + l / 2 + (mercX(lng) - mercX((p[0] + p[2]) / 2)) * k, Y = lat => v.y + h / 2 - (mercY(lat) - (mercY(p[1]) + mercY(p[3])) / 2) * k;
    doc.chemin(regions.flatMap(f => polygonesDe(f.geometry).flatMap(q => enChemin(alleger(q[0].slice(0, -1).map(([lng, lat]) => [X(lng), Y(lat)])), true))), {fond: '#cfe0d7', trait: '#ffffff', ep: 0.4});
    // Le cadre rouge : au moins 5 points de côté, pour se voir, et jamais plus grand que le petit pays
    const cote = (a, b, min, max) => { const m = (a + b) / 2, d = Math.max(2.5, (b - a) / 2); return [Math.max(min, m - d), Math.min(max, m + d)]; };
    const [a1, a2] = cote(X(v.lng1), X(v.lng2), x, x + l), [b1, b2] = cote(Y(v.lat2), Y(v.lat1), v.y, v.y + h);
    doc.rect(a1, b1, a2 - a1, b2 - b1, {trait: '#d32f2f', ep: 1.4});
    let y = v.y + h + 14;
    doc.texte(x, y + 8, 'Légende', {px: 10, gras: true});
    y += 20;
    const ligne = (dessin, t) => couperPDF(t, l - 18, 8, false, 2).forEach((m, i) => { if (!i) dessin(x + 6, y + 3); doc.texte(x + 18, y + 6, m, {px: 8}); y += 11; });
    const trait = (coul, ep) => (a, b) => doc.ligne(a - 6, b, a + 6, b, {trait: coul, ep});
    legende.forEach(([s, t, n]) => ligne((a, b) => signe(a, b, s, 3.8), t + ' (' + n + ')'));
    if (nb('ligne')) ligne(trait(couleurs.lignes, 2), 'Lignes relevées (' + nb('ligne') + ')');
    if (nb('zone')) ligne((a, b) => doc.rect(a - 6, b - 4, 12, 8, {fond: couleurs.zones, trait: couleurs.zones, ep: 1, alpha: 0.3}), 'Zones relevées (' + nb('zone') + ')');
    y += 3;
    if (vus.region) ligne(trait('#6e6e6e', 1), 'Limite de région');
    if (vus.departement) ligne(trait('#b9b9b9', 0.8), 'Limite de département');
    if (vus.eau) ligne(trait(BLEU, 1.5), 'Cours d\'eau, plan d\'eau');
    dessinerEchelle(v, x, l, bas);
  }
  // L'échelle (une barre et des chiffres) et la flèche du nord, en bas d'une colonne de largeur l
  function dessinerEchelle(v, x, l, bas) {
    const metres = LONGUEURS_RONDES.filter(m => m / v.metresParPoint <= l - 34).pop() || LONGUEURS_RONDES[0], lg = metres / v.metresParPoint;
    doc.rect(x, bas - 20, lg / 2, 4, {fond: ENCRE});
    doc.rect(x, bas - 20, lg, 4, {trait: ENCRE, ep: 0.6});
    doc.texte(x, bas - 24, '0', {px: 7.5});
    doc.texte(x + lg, bas - 24, metres >= 1000 ? nombreFr(metres / 1000, 1) + ' km' : metres + ' m', {px: 7.5, ancre: 'middle'});
    doc.texte(x, bas - 2, 'Échelle : 1/' + nombreFr(v.echelle, 0), {px: 8, coul: GRIS});
    const a = x + l - 10, b = bas - 24;
    doc.texte(a, b, 'N', {px: 10, gras: true, ancre: 'middle'});
    doc.chemin(enChemin([[a, b + 3], [a - 6, b + 22], [a, b + 18]], true), {fond: ENCRE, trait: ENCRE, ep: 0.6});
    doc.chemin(enChemin([[a, b + 3], [a + 6, b + 22], [a, b + 18]], true), {fond: '#ffffff', trait: ENCRE, ep: 0.6});
  }

  // Renvoie {plan : le fond est le Plan ; sansPlan : il aurait dû l'être, mais il manquait}.
  async function carte(ls) {
    const v = preparerVue(ls, MG + 28, y), avecNumeros = ls.length <= 90, {signeDe, legende} = categoriesPoints(ls); // 28 points à gauche pour écrire les latitudes
    const plan = v.echelle <= AVEC_PLAN ? await fondPlan(v) : null;
    // Les cours d'eau et les villes sont déjà gardés sur l'appareil. S'ils manquent, la carte se fait sans eux.
    const eau = plan ? null : await lireDonnee('eau.geojson').then(r => r.json()).catch(() => null);
    await chargerLieux().catch(() => {});
    let nb = 0, fond = {vus: {}, fleuves: new Map()};
    doc.couper(v.x, v.y, v.l, v.h, () => {
      if (plan) doc.image(plan, v.x, v.y, v.l, v.h); else fond = fondDessine(v, eau);
      nb = dessinerElements(v, ls, signeDe, avecNumeros, plan, fond.fleuves);
    });
    dessinerCadre(v);
    dessinerCote(v, ls, legende, fond.vus);
    // Une carte sans aucun nom de lieu : on dit au moins où est le village le plus proche.
    const centre = [latDe(v.cy), v.cx * 180 / Math.PI];
    const proche = nb || plan ? null : (lieux || []).filter(l => NOMMES.test(l.type)).reduce((m, l) => { const d = distanceM(centre, [l.lat, l.lng]); return !m || d < m.d ? {l, d} : m; }, null);
    y = v.y + v.h + 20;
    paragraphe('Localisation ' + (ls.length > 1 ? 'des éléments relevés' : 'de l\'élément relevé') + '. Projection de Mercator, WGS 84 ; échelle juste sur une page A4 imprimée à 100 %. ' +
      (proche ? 'Le lieu habité connu le plus proche est ' + proche.l.nom + ', à ' + texteLongueur(proche.d) + ' du centre de la carte, vers ' + directionVers({lat: centre[0], lng: centre[1]}, proche.l) + '. ' : '') +
      (!avecNumeros ? 'Il y a trop d\'éléments pour écrire leurs numéros sur la carte.' : ls.length > 1 ? 'Les numéros sont ceux des tableaux et des fiches ; quand les éléments sont trop serrés, certains ne sont pas écrits.' : ''), 8.5, GRIS);
    return {plan: Boolean(plan), sansPlan: v.echelle <= AVEC_PLAN && !plan};
  }

  // ---------- Deux colonnes de cadres : les graphiques, les fiches ----------
  // cadres : [{h, dessiner(x, y)}]. Chacun va dans la colonne la moins remplie ou, « enOrdre », une fois à gauche, une fois à droite.
  function deuxColonnes(cadres, enOrdre) {
    let bas = [y, y], i = 1;
    cadres.forEach(c => {
      i = enOrdre ? 1 - i : bas[1] < bas[0] - 1 ? 1 : 0;
      if (!enOrdre && bas[i] + c.h > BAS) i = 1 - i;
      if (bas[i] + c.h > BAS) { doc.page(); bas = [HAUT, HAUT]; i = 0; }
      const x = MG + i * (LC + 14);
      doc.rect(x, bas[i], LC, c.h, {trait: TRAIT, ep: 0.8, rayon: 5});
      c.dessiner(x + 10, bas[i]);
      bas[i] += c.h + 12;
    });
    y = Math.max(...bas);
  }

  // ---------- Les graphiques ----------
  function graphiques(ls) {
    const l = LC - 20, B = 330, k = l / B, qs = questionsDuProjet(), fs = Graphiques.preparer(ls); // B : la largeur du dessin, réduit k fois
    const ecrites = fs.filter(f => f.genre === 'note' && qs.some(q => q.id === f.question && q.type === 'texte')), vides = fs.filter(f => f.genre === 'vide');
    const cadres = fs.filter(f => !ecrites.includes(f) && !vides.includes(f)).map(f => {
      const t = couperPDF(f.titre, l, 10.5, true, 4), s = couperPDF(f.sousTitre, l, 8.5), d = Graphiques.dessinRapport(f, B), n = f.note ? couperPDF(f.note, l, 8) : [], h0 = 16 + t.length * 13 + s.length * 11;
      return {h: h0 + d.h * k + (n.length ? n.length * 10 + 5 : 0) + 9, dessiner: (x, v) => {
        t.forEach((m, i) => doc.texte(x, v + 19 + i * 13, m, {px: 10.5, gras: true}));
        s.forEach((m, i) => doc.texte(x, v + 16 + t.length * 13 + i * 11, m, {px: 8.5, coul: GRIS}));
        doc.svg(d.s, x, v + h0, k);
        n.forEach((m, i) => doc.texte(x, v + h0 + d.h * k + 11 + i * 10, m, {px: 8, coul: GRIS}));
      }};
    });
    if (!cadres.length && !ecrites.length && !vides.length) return; // rien ne change d'un élément à l'autre : pas de graphique
    section('Résultats', cadres.length ? cadres[0].h : 40);
    deuxColonnes(cadres);
    // Les réponses écrites, presque toutes différentes, sont données telles quelles.
    ecrites.forEach(f => {
      const rep = ls.map(x => [x.numero, x.texte['q-' + f.question]]).filter(x => x[1] && x[1] !== '—');
      place(44);
      couperPDF(f.titre, LU, 10.5, true).forEach(m => { doc.texte(MG, y + 11, m, {px: 10.5, gras: true}); y += 14; });
      doc.texte(MG, y + 9, f.sousTitre, {px: 8.5, coul: GRIS});
      y += 16;
      rep.slice(0, 25).forEach(([n, t]) => couperPDF(t, LU - 34, 9, false, 6).forEach((m, i) => { place(12.5); if (!i) doc.texte(MG, y + 9, 'N° ' + n, {px: 9, coul: GRIS}); doc.texte(MG + 34, y + 9, m, {px: 9}); y += 12.5; }));
      if (rep.length > 25) paragraphe('Et ' + (rep.length > 26 ? rep.length - 25 + ' autres réponses' : 'une autre réponse') + ', à lire dans l\'application.', 8.5, GRIS);
      y += 8;
    });
    if (vides.length) paragraphe((vides.length > 1 ? 'Questions restées sans réponse : ' : 'Question restée sans réponse : ') + enumerer(vides.map(f => guillemets(f.titre))) + '.', 9, GRIS);
  }

  // ---------- Les tableaux ----------
  // cols : [{titre, l (largeur relative), droite, max (lignes de texte par case)}] ; lignes : [[texte, …]]
  function tableau(cols, lignes) {
    const P = 8, somme = cols.reduce((s, c) => s + c.l, 0);
    let x0 = MG;
    cols = cols.map(c => { const l = c.l * LU / somme, r = {...c, l, x: x0}; x0 += l; return r; });
    const ecrire = (textes, o) => cols.forEach((c, i) => textes[i].forEach((m, j) => doc.texte(c.droite ? c.x + c.l - 4 : c.x + 4, y + 11 + j * 10, m, {px: P, ancre: c.droite ? 'end' : 'start', ...o})));
    const titres = cols.map(c => couperPDF(c.titre, c.l - 8, P, true, 4)), ht = Math.max(...titres.map(t => t.length)) * 10 + 6;
    const entete = () => { doc.rect(MG, y, LU, ht, {fond: VERT}); ecrire(titres, {gras: true, coul: '#ffffff'}); y += ht; };
    place(ht + 40);
    entete();
    lignes.forEach((ligne, n) => {
      const t = ligne.map((v, i) => couperPDF(v, cols[i].l - 8, P, false, cols[i].max || 3)), h = Math.max(...t.map(a => a.length)) * 10 + 6;
      if (place(h)) entete();
      if (n % 2) doc.rect(MG, y, LU, h, {fond: PALE});
      ecrire(t);
      y += h;
      doc.ligne(MG, y, MG + LU, y, {trait: TRAIT, ep: 0.4});
    });
    y += 6;
  }
  function tableaux(ls, avecFiche) { // avecFiche : les éléments qui ont une fiche, où leur description est déjà écrite
    const mesures = ls.some(l => l.type !== 'point'), qs = questionsDuProjet().filter(q => ls.some(l => !['', '—'].includes(l.texte['q-' + q.id]))); // sans les questions restées sans réponse
    section('Éléments relevés', 60);
    tableau([{titre: 'N°', l: 24, droite: true}, {titre: 'Nom', l: 100}, {titre: 'Catégorie', l: 72}, {titre: 'Département', l: 72}, {titre: 'Date', l: 54}, {titre: 'Latitude', l: 48, droite: true}, {titre: 'Longitude', l: 50, droite: true}]
      .concat(mesures ? [{titre: 'Mesure', l: 54, droite: true}] : []),
    ls.map(l => { const [lat, lng] = centreDe(l.el); return [String(l.numero), l.el.nom || '', l.el.cat || '', l.lieux.departement, jour(l.el), lat.toFixed(5), lng.toFixed(5)].concat(mesures ? [l.type === 'point' ? '' : l.texte.mesure] : []); }));
    if (mesures) paragraphe('Pour une ligne ou une zone, la latitude et la longitude sont celles de son centre.', 8.5, GRIS);
    const decrits = ls.filter(l => String(l.el.desc || '').trim() && !avecFiche.includes(l));
    if (decrits.length) {
      sousTitre('Descriptions');
      tableau([{titre: 'N°', l: 24, droite: true}, {titre: 'Nom', l: 100}, {titre: 'Description', l: 380, max: 12}], decrits.map(l => [String(l.numero), l.el.nom || '', l.el.desc]));
    }
    // Les réponses : 6 questions par tableau, pour que les colonnes restent lisibles
    for (let i = 0; i < qs.length; i += 6) {
      const g = qs.slice(i, i + 6);
      sousTitre(qs.length <= 6 ? 'Réponses aux questions' : 'Réponses aux questions (' + (i / 6 + 1) + ' sur ' + Math.ceil(qs.length / 6) + ')');
      tableau([{titre: 'N°', l: 24, droite: true}, {titre: 'Nom', l: 70}].concat(g.map(q => ({titre: q.libelle, l: q.type === 'texte' || q.type === 'choix_multiples' ? 88 : q.type === 'choix' ? 68 : 54, droite: q.type === 'nombre', max: 4}))),
        ls.map(l => [String(l.numero), l.el.nom || ''].concat(g.map(q => l.texte['q-' + q.id]))));
    }
  }

  // ---------- Les fiches ----------
  // L'en-tête d'un JPEG : sa taille, son nombre de couleurs, et s'il porte des informations d'appareil photo (EXIF), qui peuvent
  // dire de le tourner : un PDF ne le ferait pas.
  function lireJPEG(o) {
    let exif = false;
    for (let i = 2; o[0] === 0xFF && o[1] === 0xD8 && i < o.length - 9 && o[i] === 0xFF;) {
      const m = o[i + 1];
      if (m === 0xE1 && o[i + 4] === 0x45 && o[i + 5] === 0x78) exif = true;
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) return {h: o[i + 5] * 256 + o[i + 6], l: o[i + 7] * 256 + o[i + 8], couleurs: o[i + 9], exif};
      i += 2 + o[i + 2] * 256 + o[i + 3];
    }
    return null;
  }
  // La photo d'un élément : son fichier JPEG tel quel ou, s'il ne convient pas, redessiné
  async function photo(el) {
    if (/^data:image\/jpe?g;base64,/i.test(el.photo)) {
      const octets = Uint8Array.from(atob(el.photo.slice(el.photo.indexOf(',') + 1)), c => c.charCodeAt(0)), i = lireJPEG(octets);
      if (i && i.couleurs === 3 && !i.exif && i.l && i.h && Math.max(i.l, i.h) <= 1200) return {n: doc.ajouterImage(octets, i.l, i.h), l: i.l, h: i.h};
    }
    const img = new Image();
    await new Promise((ok, ko) => { img.onload = ok; img.onerror = () => ko(new Error('photo illisible')); img.src = el.photo; });
    const r = Math.min(1, 1000 / Math.max(img.naturalWidth, img.naturalHeight)), cv = document.createElement('canvas'), cx = cv.getContext('2d');
    cv.width = Math.max(1, Math.round(img.naturalWidth * r));
    cv.height = Math.max(1, Math.round(img.naturalHeight * r));
    cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
    const blob = await new Promise((ok, ko) => cv.toBlob(b => b ? ok(b) : ko(new Error('photo illisible')), 'image/jpeg', 0.75));
    return {n: doc.ajouterImage(new Uint8Array(await blob.arrayBuffer()), cv.width, cv.height), l: cv.width, h: cv.height};
  }
  async function fiches(ls, titre, avancer) {
    const l = LC - 20, cadres = [];
    for (const [i, x] of ls.entries()) {
      const el = x.el, h = heure(el);
      let ph = null, textes = [];
      if (i % 5 === 0) await avancer('Les fiches : ' + (i + 1) + ' sur ' + ls.length + '…');
      if (aPhoto(el)) try { ph = await photo(el); } catch (e) { /* une photo illisible : la fiche reste, sans elle */ }
      const dire = (t, o = {}) => { if (t) couperPDF(t, l, o.px || 8.5, o.gras, o.max).forEach((m, j) => textes.push({t: m, px: 8.5, avant: 0, ...o, ...(j ? {avant: 0} : {})})); };
      dire(x.numero + '. ' + (el.nom || 'Sans nom'), {px: 10.5, gras: true, max: 3});
      dire([el.cat, jour(el) + (h ? ' à ' + h : '')].filter(Boolean).join(' · '), {coul: GRIS});
      dire([x.lieux.departement && 'Département ' + deDep(x.lieux.departement), x.lieux.region && regionEcrite(x.lieux.region)].filter(Boolean).join(', '), {coul: GRIS});
      if (x.type === 'point') { dire(el.lat.toFixed(5) + ', ' + el.lng.toFixed(5) + (aOrigine(el) ? ' (' + x.texte.origine + ')' : ''), {coul: GRIS}); dire('UTM ' + texteUTMCourt(el.lat, el.lng), {coul: GRIS}); }
      else dire(NOMS_TYPES[x.type] + ' : ' + x.texte.mesure + (el.perimetre ? ', périmètre ' + texteLongueur(el.perimetre) : ''), {coul: GRIS});
      dire(el.desc, {avant: 3});
      questionsDuProjet(x.type).forEach(q => { // la question en gris, sa réponse en noir
        const t = x.texte['q-' + q.id], nom = q.libelle.trim().replace(/\s+/g, ' ').replace(/([^?:!.])$/, '$1 :'), debut = textes.length;
        if (!t || t === '—') return;
        dire(nom + ' ' + t, {avant: 2});
        let reste = nom.length;
        textes.slice(debut).forEach(m => { m.gris = Math.max(0, Math.min(reste, m.t.length)); reste -= m.t.length + 1; });
      });
      const r = ph ? Math.min(1, l / ph.l, 125 / ph.h) : 0, hp = ph ? ph.h * r + 7 : 0; // la photo : 125 points de haut au plus, et 7 dessous
      const hauteur = () => hp + textes.reduce((s, m) => s + m.px * 1.32 + m.avant, 0);
      if (hauteur() > 700) { // plus haut qu'une page
        while (hauteur() > 688) textes.pop();
        textes.push({t: '… (la suite est dans l\'application)', px: 8.5, avant: 0, coul: GRIS});
      }
      cadres.push({h: 18 + hauteur(), dessiner: (gx, v) => {
        let t = v + 10;
        if (ph) { doc.image(ph.n, gx + (l - ph.l * r) / 2, t, ph.l * r, ph.h * r); t += hp; }
        textes.forEach(m => {
          t += m.avant + m.px * 1.32;
          const gris = m.t.slice(0, m.gris || 0);
          if (gris) doc.texte(gx, t - 2, gris, {px: m.px, coul: GRIS});
          doc.texte(gx + largeurPDF(gris, m.px), t - 2, m.t.slice(gris.length), m);
        });
      }});
    }
    section(titre, cadres[0].h);
    deuxColonnes(cadres, true);
  }

  // ---------- Le document ----------
  // o : {titre, auteur, presentation, conclusion, carte, graphiques, tableaux, fiches ('photos', 'toutes' ou 'aucune'), ids, filtre}
  // ids : les numéros des éléments à garder (tous, s'il n'y en a pas). Renvoie {blob, pages, sansPlan (les rues manquaient)}.
  async function creer(o, avancer = async () => {}) {
    preparerTable(); // les lignes de table.js : chaque élément avec sa région, son département et ses textes
    const ls = lignesTable.filter(l => !o.ids || o.ids.has(l.el.id)).sort((a, b) => cleDate(a.el) - cleDate(b.el) || a.el.id - b.el.id).map((l, i) => ({...l, numero: i + 1}));
    const nom = nomProjetActif(), d = new Date();
    doc = new DocumentPDF({titre: o.titre, auteur: o.auteur});
    doc.page();
    // L'en-tête de la première page
    const t = couperPDF(o.titre, LU, 23, true, 3), hb = 84 + t.length * 27;
    doc.rect(0, 0, doc.l, hb, {fond: VERT});
    doc.rect(0, hb, doc.l, 4, {fond: '#f4c153'});
    doc.texte(MG, 42, 'RAPPORT DE TERRAIN', {px: 9.5, gras: true, coul: '#bfe0d1'});
    t.forEach((m, i) => doc.texte(MG, 68 + i * 27, m, {px: 23, gras: true, coul: '#ffffff'}));
    const qui = [o.auteur, (d.getDate() === 1 ? '1er' : d.getDate()) + ' ' + MOIS[d.getMonth()] + ' ' + d.getFullYear(), nom !== o.titre && 'projet ' + guillemets(nom)].filter(Boolean).join(' \u00a0·\u00a0 ');
    doc.texte(MG, hb - 18, couperPDF(qui, LU, 10, false, 1)[0], {px: 10, coul: '#dff0e8'});
    y = hb + 24;
    const r = resume(ls, lignesTable.length, o.filtre), lc = (LU - 30) / 4;
    r.cases.forEach(([v, m], i) => {
      const x = MG + i * (lc + 10);
      doc.rect(x, y, lc, 46, {fond: PALE, rayon: 6});
      doc.texte(x + lc / 2, y + 24, nombreFr(v, 0), {px: 18, gras: true, ancre: 'middle'});
      doc.texte(x + lc / 2, y + 38, m, {px: 8.5, coul: GRIS, ancre: 'middle'});
    });
    y += 60;
    paragraphe(r.texte);
    if (o.presentation) { section('Présentation'); paragraphe(o.presentation); }
    let fond = null;
    if (o.carte && regions.length) { await avancer('La carte…'); section('Carte', HCARTE + 60); fond = await carte(ls); }
    if (o.graphiques) { await avancer('Les graphiques…'); graphiques(ls); }
    if (o.conclusion) { section('Conclusion'); paragraphe(o.conclusion); }
    const f = o.fiches === 'toutes' ? ls : o.fiches === 'photos' ? ls.filter(l => aPhoto(l.el)) : [];
    if (o.tableaux) { await avancer('Les tableaux…'); tableaux(ls, f); }
    if (f.length) await fiches(f, o.fiches === 'photos' ? 'Fiches des éléments photographiés' : 'Fiches des éléments', avancer);
    y += 12;
    place(38);
    paragraphe('Sources : relevés de terrain du projet ' + guillemets(nom) + ', collectés avec IGTMAPSIG.' + (!fond ? '' : (fond.plan ? ' Fond de carte : © les contributeurs d\'OpenStreetMap, licence ODbL.' : ' Cours d\'eau : © les contributeurs d\'OpenStreetMap, licence ODbL. Villes et villages : GeoNames, licence CC BY 4.0.') +
      ' Limites administratives : CNTIG et OCHA (2018), licence CC BY-IGO.'), 8.5, GRIS);
    // Le bas de chaque page : le titre et le numéro
    const np = doc.pages.length, titre = couperPDF(o.titre, LU - 160, 8, false, 1)[0];
    doc.pages.forEach((p, i) => {
      doc.s = p;
      doc.ligne(MG, 806, MG + LU, 806, {trait: TRAIT, ep: 0.6});
      doc.texte(MG, 819, titre, {px: 8, coul: GRIS});
      doc.texte(MG + LU, 819, 'IGTMAPSIG  ·  page ' + (i + 1) + ' sur ' + np, {px: 8, coul: GRIS, ancre: 'end'});
    });
    await avancer('Le fichier…');
    const blob = await doc.fichier();
    doc = null;
    return {blob, pages: np, sansPlan: Boolean(fond && fond.sansPlan)};
  }

  // ---------- Le panneau ----------
  let choisis = null; // ouvert depuis des graphiques filtrés : {ids, texte}
  let pret = null;    // le dernier rapport fait : {cle, fichier, message} ; « Partager » l'envoie sans le refaire
  // Le titre et les deux textes sont gardés sur cet appareil, projet par projet (compte.js les efface à la déconnexion).
  const cleProjet = p => String(p.uid || p.id), projetOuvert = () => projets.find(p => p.id === projetActif) || {id: projetActif};
  const textesGardes = () => { try { return JSON.parse(localStorage.getItem('rapport-textes')) || {}; } catch (e) { return {}; } };
  const valeur = id => $(id).value.trim();
  function garder() {
    const t = textesGardes(), la = new Set(projets.map(cleProjet));
    // Le titre proposé (le nom du projet) n'est pas gardé : il suivra si le projet change de nom.
    t[cleProjet(projetOuvert())] = {titre: valeur('rt-titre') === nomProjetActif() ? '' : valeur('rt-titre'), presentation: valeur('rt-presentation'), conclusion: valeur('rt-conclusion')};
    Object.keys(t).forEach(k => { if (!la.has(k) || !Object.values(t[k]).some(Boolean)) delete t[k]; }); // rien d'écrit, ou un projet supprimé
    try { localStorage.setItem('rapport-textes', JSON.stringify(t)); localStorage.setItem('auteur', valeur('rt-auteur')); } catch (e) {}
    $('mp-auteur').value = valeur('rt-auteur'); // le même nom que sous les cartes (miseenpage.js)
  }
  const reglages = () => ({titre: valeur('rt-titre').replace(/\s+/g, ' ') || nomProjetActif(), auteur: valeur('rt-auteur'), presentation: valeur('rt-presentation'), conclusion: valeur('rt-conclusion'),
    carte: $('rt-carte').checked, graphiques: $('rt-graphiques').checked, tableaux: $('rt-tableaux').checked, fiches: $('rt-fiches').value, filtre: choisis && $('rt-filtre').checked ? choisis.texte : ''});
  // Les nombres écrits dans le panneau suivent la case « Seulement… ».
  function compter() {
    const seulement = choisis && $('rt-filtre').checked, els = seulement ? elements.filter(el => choisis.ids.has(el.id)) : elements;
    const n = els.length, photos = els.filter(aPhoto).length, liste = $('rt-fiches');
    $('rt-resume').textContent = !n ? 'Ce projet est vide : ajoute d\'abord des points, des lignes ou des zones.'
      : 'Un document prêt à imprimer, avec ' + (seulement ? (n > 1 ? n + ' éléments choisis' : 'un élément choisi') + ' dans le' : (n > 1 ? 'les ' + n + ' éléments' : 'l\'élément') + ' du') + ' projet « ' + nomProjetActif() + ' ».';
    liste.options[0].textContent = 'Seulement ' + (photos > 1 ? 'les ' + photos + ' avec une photo' : 'celui avec une photo');
    liste.options[0].hidden = liste.options[0].disabled = !photos;
    liste.options[1].textContent = n > 1 ? 'Les ' + n + ' éléments' : 'L\'élément';
    if (!photos && liste.value === 'photos') liste.value = 'aucune';
    ['rt-pdf', 'rt-partager'].forEach(id => { $(id).disabled = !n; });
  }
  function ouvrir(depuisGraphiques) {
    const montrees = depuisGraphiques ? Graphiques.montrees() : [], t = textesGardes()[cleProjet(projetOuvert())] || {};
    map.closePopup();
    fermerExport();
    document.body.classList.remove('table', 'thematique', 'miseenpage', 'recherche', 'projets', 'questions');
    document.body.classList.add('rapport');
    choisis = montrees.length && montrees.length < elements.length ? {ids: new Set(montrees.map(l => l.el.id)), texte: Graphiques.texteFiltre()} : null;
    pret = null;
    $('rt-zone-filtre').style.display = choisis ? '' : 'none';
    $('rt-filtre').checked = Boolean(choisis);
    $('rt-filtre-texte').textContent = choisis ? 'Seulement ' + (montrees.length > 1 ? 'les ' + montrees.length + ' éléments choisis' : 'l\'élément choisi') + ' dans les graphiques' + (choisis.texte ? ' : ' + choisis.texte : '') : '';
    $('rt-titre').value = t.titre || nomProjetActif();
    try { $('rt-auteur').value = localStorage.getItem('auteur') || ''; } catch (e) {}
    $('rt-presentation').value = t.presentation || '';
    $('rt-conclusion').value = t.conclusion || '';
    $('rt-fiches').options[0].hidden = $('rt-fiches').options[0].disabled = false;
    $('rt-fiches').value = 'photos';
    compter();
    $('rt-message').textContent = '';
    $('panneau-rapport').scrollTop = 0;
  }
  function fermer() { if (document.body.classList.contains('rapport')) { garder(); document.body.classList.remove('rapport'); } }

  async function faire(partager) {
    if (!elements.length) return;
    garder();
    const o = reglages(), ids = choisis && $('rt-filtre').checked ? choisis.ids : null, cle = JSON.stringify([projetActif, elements.length, ids && [...ids], o]);
    const boutons = [$('rt-pdf'), $('rt-partager')], message = $('rt-message');
    boutons.forEach(b => { b.disabled = true; });
    try {
      if (!pret || pret.cle !== cle) {
        const {blob, pages, sansPlan} = await creer({...o, ids}, async t => { message.textContent = '⏳ ' + t; await new Promise(ok => setTimeout(ok)); });
        const nom = 'rapport-' + (enSlug(o.titre).slice(0, 60).replace(/-+$/, '') || 'de-terrain') + '.pdf', poids = blob.size >= 1e6 ? nombreFr(blob.size / 1e6, 1) + ' Mo' : Math.ceil(blob.size / 1000) + ' Ko';
        pret = {cle, fichier: new File([blob], nom, {type: 'application/pdf'}), message: nom + ' (' + pluriel(pages, 'page') + ', ' + poids + ')', plus: sansPlan ? ' Sans connexion, les rues ne sont pas sur la carte.' : ''};
      }
      if (!partager) {
        telechargerFichier(pret.fichier, pret.fichier.name);
        message.textContent = '✓ ' + pret.message + ' : regarde dans tes téléchargements.' + pret.plus;
        return;
      }
      message.textContent = '✓ ' + pret.message + '.' + pret.plus;
      await navigator.share({files: [pret.fichier], title: o.titre});
    } catch (e) {
      // Un long rapport : le navigateur n'accepte plus le partage, demandé depuis trop longtemps. Le fichier est prêt, un second toucher suffit.
      if (pret && pret.cle === cle && e.name === 'NotAllowedError') message.textContent = '✓ Le rapport est prêt. Touche encore « 📤 Partager le PDF ».';
      else if (e.name !== 'AbortError') message.textContent = 'Le rapport n\'a pas pu être fait : ' + e.message;
    } finally { boutons.forEach(b => { b.disabled = false; }); }
  }

  $('ex-rapport').onclick = () => ouvrir(false);
  $('gr-rapport').onclick = () => ouvrir(true);
  $('rt-pdf').onclick = () => faire(false);
  $('rt-partager').onclick = () => faire(true);
  $('rt-filtre').onchange = compter;
  $('rt-fermer').onclick = fermer;
  ['rt-titre', 'rt-auteur', 'rt-presentation', 'rt-conclusion'].forEach(id => $(id).addEventListener('change', garder));
  $('rt-partager').style.display = (() => { try { return navigator.canShare({files: [new File(['x'], 'r.pdf', {type: 'application/pdf'})]}); } catch (e) { return false; } })() ? '' : 'none';
  ['btn-table', 'btn-thematique', 'btn-miseenpage', 'btn-recherche', 'btn-projet', 'btn-horsligne', 'export'].forEach(id => $(id).addEventListener('click', fermer));
  // Un panneau plein écran qui s'ouvre (le compte, l'administration, l'espace professionnel, la révision) ferme celui-ci.
  new MutationObserver(() => { if (['compte', 'admin', 'pro', 'revision', 'verrou'].some(c => document.body.classList.contains(c))) fermer(); }).observe(document.body, {attributes: true, attributeFilter: ['class']});

  // Pour la fiche d'une région (fiche.js, version 3.32) : les mêmes outils, sur son document. sur(d, h) : écrire dans d,
  // à partir de la hauteur h ; renvoie ce qu'il y avait avant, à remettre ensuite (un rapport est peut-être en train de se faire).
  const outils = {MG, LU, HAUT, BAS, LC, VERT, ENCRE, GRIS, TRAIT, PALE, BLEU, MOIS, NOMMES, latDe, deDep, place, section, paragraphe, couperPolygone, couperLigne, alleger, enChemin,
    dessinerCadre, dessinerEchelle, sur(d, h) { const avant = [doc, y]; doc = d; y = h; return avant; }, get y() { return y; }, set y(v) { y = v; }};
  return {creer, ouvrir, outils};
})();
