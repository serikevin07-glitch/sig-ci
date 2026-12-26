// IGTMAPSIG : écrire un document PDF de plusieurs pages, sans bibliothèque (version 3.29) : textes, traits, formes, photos,
// et les graphiques de graphiques.js. Tout est dessiné en vrais textes et en vraies lignes : le document reste net quand on
// agrandit, ses mots se cherchent et se copient, et il pèse peu.
// Les mesures sont en points (1/72 de pouce) depuis le coin en haut à gauche d'une page A4 (595 × 842).
// Les polices Helvetica et Helvetica grasse sont dans tous les lecteurs de PDF : on n'a pas à les joindre. Elles ont les
// lettres du français ; une lettre qu'elles n'ont pas (ɛ, ɔ, ŋ…) est remplacée par la plus proche, celle d'une autre écriture par « ? »,
// et un emoji est laissé de côté.

// La largeur de chaque lettre, en millièmes de la taille, du code 32 au code 255 (tables publiées par Adobe avec ces polices)
const LARGEURS_PDF = {
  normal: '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584 350 556 350 222 556 333 1000 556 556 333 1000 667 333 1000 350 611 350 350 222 222 333 333 350 556 1000 333 1000 500 333 944 350 500 667 278 333 556 556 556 556 260 556 333 737 370 556 584 333 737 333 400 584 333 333 333 556 537 278 333 333 365 556 834 834 834 611 667 667 667 667 667 667 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 500 556 556 556 556 278 278 278 278 556 556 556 556 556 556 556 584 611 556 556 556 556 500 556 500',
  gras: '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584 350 556 350 278 556 500 1000 556 556 333 1000 667 333 1000 350 611 350 350 278 278 500 500 350 556 1000 333 1000 556 333 944 350 500 667 278 333 556 556 556 556 280 556 333 737 370 556 584 333 737 333 400 584 333 333 333 611 556 278 333 333 365 556 834 834 834 611 722 722 722 722 722 722 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 556 556 556 556 556 278 278 278 278 611 611 611 611 611 611 611 584 611 611 611 611 611 556 611 556'
};
for (const k in LARGEURS_PDF) LARGEURS_PDF[k] = LARGEURS_PDF[k].split(' ').map(Number);
const CP1252 = '€\0‚ƒ„…†‡ˆ‰Š‹Œ\0Ž\0\0‘’“”•–—˜™š›œ\0žŸ'; // les codes 128 à 159
const LETTRES_PROCHES = {'ɛ': 'e', 'Ɛ': 'E', 'ɔ': 'o', 'Ɔ': 'O', 'ŋ': 'n', 'Ŋ': 'N', 'ɲ': 'n', 'Ɲ': 'N', 'ɩ': 'i', 'Ɩ': 'I', 'ʋ': 'v', 'Ʋ': 'V', 'ɓ': 'b', 'Ɓ': 'B', 'ɗ': 'd', 'Ɗ': 'D', 'ƙ': 'k',
  '\u202f': '\u00a0', '\u2009': '\u00a0', '\u2011': '-', '−': '-', '′': '\'', '″': '"', '≤': '<=', '≥': '>=', '→': '->', '\t': ' '};
function codesPDF(texte) {
  const r = [];
  for (const lettre of String(texte).normalize('NFC')) for (const c of LETTRES_PROCHES[lettre] || lettre) {
    const n = c.codePointAt(0), i = n > 127 ? CP1252.indexOf(c) : -1;
    if ((n >= 32 && n < 127) || (n >= 160 && n <= 255)) r.push(n);
    else if (i >= 0 && n) r.push(128 + i);
    else {
      const base = c.normalize('NFD').replace(/\p{M}/gu, '');
      if (base && base !== c) r.push(...codesPDF(base)); // « ạ » : sans son point, c'est un « a »
      else if (/[\p{L}\p{N}]/u.test(c)) r.push(63);       // une lettre d'une autre écriture : « ? », pour qu'on voie qu'il manque quelque chose
    }
  }
  return r;
}
const largeurPDF = (texte, px, gras) => { const l = LARGEURS_PDF[gras ? 'gras' : 'normal']; return codesPDF(texte).reduce((s, n) => s + l[n - 32], 0) * px / 1000; };
// Un texte coupé en lignes de la largeur voulue ; un mot trop long est coupé aussi. Au-delà de « max » lignes, « … »
function couperPDF(texte, largeur, px, gras, max = Infinity) {
  const lignes = [], tient = t => largeurPDF(t, px, gras) <= largeur;
  // En français, l'espace qui précède « ? ! : ; % » (ou un guillemet fermant) ne se coupe pas, ni celui qui suit un guillemet ouvrant.
  String(texte).replace(/ (?=[?!:;%»])/g, '\u00a0').replace(/« /g, '«\u00a0').split(/\r?\n/).forEach(paragraphe => {
    let l = '';
    paragraphe.split(/[ \t]+/).filter(mot => !mot || codesPDF(mot).length).forEach(mot => { // un emoji seul ne laisse pas deux espaces
      if (tient(l ? l + ' ' + mot : mot)) { l = l ? l + ' ' + mot : mot; return; }
      if (l) lignes.push(l);
      while (!tient(mot)) { let n = mot.length - 1; while (n > 1 && !tient(mot.slice(0, n))) n--; lignes.push(mot.slice(0, n)); mot = mot.slice(n); }
      l = mot;
    });
    lignes.push(l);
  });
  if (lignes.length <= max) return lignes;
  let d = lignes[max - 1]; while (d && !tient(d + '…')) d = d.slice(0, -1);
  return lignes.slice(0, max - 1).concat(d.trimEnd() + '…');
}

class DocumentPDF {
  constructor(infos) { Object.assign(this, {l: 595.28, h: 841.89, pages: [], images: [], infos, t: {x: 0, y: 0, k: 1}}); }
  page() { this.s = []; this.pages.push(this.s); return this.pages.length; }
  n(v) { return String(Math.round(v * 100) / 100); }
  X(x) { return this.n(this.t.x + x * this.t.k); }
  Y(y) { return this.n(this.h - this.t.y - y * this.t.k); }
  couleur(hex) { return [1, 3, 5].map(i => this.n(parseInt(hex.slice(i, i + 2), 16) / 255)).join(' '); }
  // Un chemin : [['M', x, y], ['L', x, y], ['C', x1, y1, x2, y2, x, y], ['Z']], rempli (fond) et tracé (trait)
  chemin(c, {fond, trait, ep = 1, tirets, alpha, rond = true} = {}) {
    if (!c.length || (!fond && !trait)) return;
    const p = c.map(([o, ...v]) => { let r = ''; for (let i = 0; i < v.length; i += 2) r += this.X(v[i]) + ' ' + this.Y(v[i + 1]) + ' '; return r + {M: 'm', L: 'l', C: 'c', Z: 'h'}[o]; }).join('\n');
    this.s.push('q' + (alpha ? ' /A' + Math.round(alpha * 10) + ' gs' : '') + (fond ? ' ' + this.couleur(fond) + ' rg' : '') +
      (trait ? ' ' + this.couleur(trait) + ' RG ' + this.n(ep * this.t.k) + ' w' + (rond ? ' 1 J 1 j' : '') + (tirets ? ' [' + tirets.map(x => this.n(x * this.t.k)).join(' ') + '] 0 d' : '') : ''), p, (fond && trait ? 'B*' : fond ? 'f*' : 'S') + ' Q');
  }
  rect(x, y, l, h, o) {
    const r = Math.min((o && o.rayon) || 0, l / 2, h / 2), k = r * 0.4477;
    this.chemin(!r ? [['M', x, y], ['L', x + l, y], ['L', x + l, y + h], ['L', x, y + h], ['Z']]
      : [['M', x + r, y], ['L', x + l - r, y], ['C', x + l - k, y, x + l, y + k, x + l, y + r], ['L', x + l, y + h - r], ['C', x + l, y + h - k, x + l - k, y + h, x + l - r, y + h],
        ['L', x + r, y + h], ['C', x + k, y + h, x, y + h - k, x, y + h - r], ['L', x, y + r], ['C', x, y + k, x + k, y, x + r, y], ['Z']], {rond: false, ...o});
  }
  ligne(x1, y1, x2, y2, o) { this.chemin([['M', x1, y1], ['L', x2, y2]], {rond: false, ...o}); }
  cercle(x, y, r, o) { const k = r * 0.5523; this.chemin([['M', x + r, y], ['C', x + r, y + k, x + k, y + r, x, y + r], ['C', x - k, y + r, x - r, y + k, x - r, y], ['C', x - r, y - k, x - k, y - r, x, y - r], ['C', x + k, y - r, x + r, y - k, x + r, y], ['Z']], o); }
  // y : la ligne d'écriture ; ancre : 'start', 'middle' ou 'end' ; halo : un tour blanc, pour un texte posé sur la carte
  texte(x, y, t, {px = 10, gras, coul = '#1f2a26', ancre, halo} = {}) {
    const codes = codesPDF(t);
    if (!codes.length) return;
    const l = largeurPDF(t, px, gras), x0 = ancre === 'middle' ? x - l / 2 : ancre === 'end' ? x - l : x, hex = codes.map(n => n.toString(16).padStart(2, '0')).join('');
    const ecrire = mode => 'BT /F' + (gras ? 2 : 1) + ' ' + this.n(px * this.t.k) + ' Tf ' + mode + ' Tr ' + this.X(x0) + ' ' + this.Y(y) + ' Td <' + hex + '> Tj ET';
    if (halo) this.s.push('q 1 1 1 RG ' + this.n(halo * this.t.k) + ' w 1 J 1 j ' + ecrire(1) + ' Q');
    this.s.push('q ' + this.couleur(coul) + ' rg ' + ecrire(0) + ' Q');
  }
  // Tout ce que dessine faire() est coupé au bord d'un rectangle
  couper(x, y, l, h, faire) { this.s.push('q ' + this.X(x) + ' ' + this.Y(y + h) + ' ' + this.n(l * this.t.k) + ' ' + this.n(h * this.t.k) + ' re W n'); faire(); this.s.push('Q'); }
  image(n, x, y, l, h) { this.s.push('q ' + this.n(l * this.t.k) + ' 0 0 ' + this.n(h * this.t.k) + ' ' + this.X(x) + ' ' + this.Y(y + h) + ' cm /Im' + n + ' Do Q'); }
  ajouterImage(octets, l, h) { this.images.push({octets, l, h}); return this.images.length; } // une photo JPEG
  // Un graphique de graphiques.js (du SVG avec seulement g, rect, path, line et text), posé en (x, y) et agrandi k fois
  svg(source, x, y, k) {
    const racine = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">' + source + '</svg>', 'image/svg+xml').documentElement;
    const nb = (e, a) => Number(e.getAttribute(a)) || 0, vrai = c => (c && c[0] === '#' ? (c.length === 4 ? '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3] : c) : null);
    const dessiner = (e, dx, dy) => [...e.children].forEach(n => {
      const nom = n.nodeName, fond = vrai(n.getAttribute('fill'));
      if (nom === 'g') { const t = (n.getAttribute('transform') || '').match(/translate\(([-\d.]+)[ ,]+([-\d.]+)\)/); dessiner(n, dx + (t ? Number(t[1]) : 0), dy + (t ? Number(t[2]) : 0)); }
      else if (nom === 'rect' && fond) this.rect(dx + nb(n, 'x'), dy + nb(n, 'y'), nb(n, 'width'), nb(n, 'height'), {fond, rayon: nb(n, 'rx')});
      else if (nom === 'line') this.ligne(dx + nb(n, 'x1'), dy + nb(n, 'y1'), dx + nb(n, 'x2'), dy + nb(n, 'y2'), {trait: vrai(n.getAttribute('stroke')), ep: nb(n, 'stroke-width') || 1, tirets: n.getAttribute('stroke-dasharray') ? n.getAttribute('stroke-dasharray').split(/[ ,]+/).map(Number) : null});
      else if (nom === 'text') this.texte(dx + nb(n, 'x'), dy + nb(n, 'y'), n.textContent, {px: nb(n, 'font-size') || 13, gras: n.getAttribute('font-weight') === 'bold', coul: fond || '#1f2a26', ancre: n.getAttribute('text-anchor')});
      else if (nom === 'path' && fond) this.chemin(cheminSVG(n.getAttribute('d'), dx, dy), {fond});
    });
    const avant = this.t;
    this.t = {x: avant.x + x * avant.k, y: avant.y + y * avant.k, k: avant.k * k};
    dessiner(racine, 0, 0);
    this.t = avant;
  }
  // Le fichier : les objets, la table de leurs positions (xref) et la fin. Les dessins des pages sont compressés si l'appareil sait le faire.
  async fichier() {
    const morceaux = [], positions = [0], enc = new TextEncoder(), im = this.images.length, np = this.pages.length, premierePage = 7 + im;
    let taille = 0;
    const ajouter = m => { const b = typeof m === 'string' ? enc.encode(m) : m; morceaux.push(b); taille += b.length; };
    const objet = (n, texte, flux) => { positions[n] = taille; ajouter(n + ' 0 obj\n' + texte + '\n'); if (flux) { ajouter('stream\n'); ajouter(flux); ajouter('\nendstream\n'); } ajouter('endobj\n'); };
    const u16 = t => { let h = '<FEFF'; for (let i = 0; i < t.length; i++) h += t.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0'); return h + '>'; };
    const d = new Date(), deux = x => String(x).padStart(2, '0'), police = nom => '<< /Type /Font /Subtype /Type1 /BaseFont /' + nom + ' /Encoding /WinAnsiEncoding >>';
    ajouter('%PDF-1.5\n'); ajouter(new Uint8Array([37, 226, 227, 207, 211, 10]));
    objet(1, '<< /Type /Catalog /Pages 2 0 R /Lang (fr-FR) /ViewerPreferences << /DisplayDocTitle true >> >>');
    objet(2, '<< /Type /Pages /Count ' + np + ' /Kids [' + this.pages.map((_, i) => premierePage + 2 * i + ' 0 R').join(' ') + '] >>');
    objet(3, '<< /Title ' + u16(this.infos.titre || '') + (this.infos.auteur ? ' /Author ' + u16(this.infos.auteur) : '') + ' /Creator (IGTMAPSIG) /Producer (IGTMAPSIG) /CreationDate (D:' + d.getFullYear() + [d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()].map(deux).join('') + ') >>');
    objet(4, police('Helvetica')); objet(5, police('Helvetica-Bold'));
    objet(6, '<< /Font << /F1 4 0 R /F2 5 0 R >> /ExtGState << ' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => '/A' + i + ' << /ca .' + i + ' >>').join(' ') + ' >>' + (im ? ' /XObject << ' + this.images.map((_, i) => '/Im' + (i + 1) + ' ' + (7 + i) + ' 0 R').join(' ') + ' >>' : '') + ' >>');
    this.images.forEach((x, i) => objet(7 + i, '<< /Type /XObject /Subtype /Image /Width ' + x.l + ' /Height ' + x.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + x.octets.length + ' >>', x.octets));
    for (let i = 0; i < np; i++) {
      const brut = enc.encode(this.pages[i].join('\n')), court = await compresserPDF(brut), n = premierePage + 2 * i;
      objet(n, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + this.l + ' ' + this.h + '] /Resources 6 0 R /Contents ' + (n + 1) + ' 0 R >>');
      objet(n + 1, '<< ' + (court ? '/Filter /FlateDecode ' : '') + '/Length ' + (court || brut).length + ' >>', court || brut);
    }
    const table = taille, total = positions.length;
    ajouter('xref\n0 ' + total + '\n0000000000 65535 f \n' + positions.slice(1).map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + total + ' /Root 1 0 R /Info 3 0 R >>\nstartxref\n' + table + '\n%%EOF\n');
    return new Blob(morceaux, {type: 'application/pdf'});
  }
}
// La compression des navigateurs récents (« deflate ») ; null s'ils ne l'ont pas : le fichier est alors plus lourd, mais bon.
async function compresserPDF(octets) {
  if (typeof CompressionStream === 'undefined') return null;
  try { return new Uint8Array(await new Response(new Blob([octets]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); } catch (e) { return null; }
}
// Un chemin SVG des graphiques : M, h, v, z et des quarts de cercle « a » → le chemin de chemin()
function cheminSVG(d, dx, dy) {
  const c = [], K = 0.5523;
  let x = 0, y = 0, sens = 'h';
  for (const [, o, v] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const n = (v.match(/-?[\d.]+/g) || []).map(Number);
    if (o === 'M') { [x, y] = n; c.push(['M', dx + x, dy + y]); }
    else if (o === 'h') { x += n[0]; sens = 'h'; c.push(['L', dx + x, dy + y]); }
    else if (o === 'v') { y += n[0]; sens = 'v'; c.push(['L', dx + x, dy + y]); }
    else if (o === 'a') { const ex = n[5], ey = n[6], h = sens === 'h'; c.push(['C', dx + x + (h ? ex * K : 0), dy + y + (h ? 0 : ey * K), dx + x + ex - (h ? 0 : ex * K), dy + y + ey - (h ? ey * K : 0), dx + x + ex, dy + y + ey]); x += ex; y += ey; }
    else if (o === 'z' || o === 'Z') c.push(['Z']);
  }
  return c;
}
