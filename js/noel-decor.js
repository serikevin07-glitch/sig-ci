// Les décorations de Noël d'IGTMAPSIG : le Père Noël, son traîneau, ses rennes, la guirlande, la neige et les cadeaux.
// Ce fichier n'est lu qu'à Noël (js/noel.js) ; il est le même pour l'application et pour le site officiel.
// Tout est décoratif : rien ne reçoit les touchers, rien n'est lu par les lecteurs d'écran. Dessins faits pour IGTMAPSIG.
const NoelDecor = (() => {
  const RENNE = '<g class="patte p3"><path d="M34 60 C30 70 24 74 17 78" fill="none" stroke="#74472A" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M17 78 L12.5 82" fill="none" stroke="#3B2417" stroke-width="6.4" stroke-linecap="round"/></g><g class="patte p4"><path d="M74 60 C82 66 90 66 97 64" fill="none" stroke="#74472A" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M97 64 L102 67" fill="none" stroke="#3B2417" stroke-width="6.4" stroke-linecap="round"/></g><path d="M21 47 C15 45 11 40 11 35 C17 35 23 39 27 44 Z" fill="#E3C09A"/><path d="M18 52 C18 42 29 38.5 44 40 C56 41 64 39 71 34 C77 29 80 22 83 15 L97 21 C95 34 92 47 85 56 C79 64.5 68 66.5 56 65.5 L34 66.5 C23 66.5 18 61 18 52 Z" fill="#9A633B"/><path d="M88 30 C89 42 85 54 76 61 C82 60 90 50 93 38 C94 33 95 28 95.5 24 Z" fill="#E3C09A"/><g class="patte p1"><path d="M28 61 C24 72 15 74 7 74" fill="none" stroke="#9A633B" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 74 L1.5 76" fill="none" stroke="#3B2417" stroke-width="6.4" stroke-linecap="round"/></g><g class="patte p2"><path d="M72 61 C80 72 90 74 92 82" fill="none" stroke="#9A633B" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M92 82 L90 87.5" fill="none" stroke="#3B2417" stroke-width="6.4" stroke-linecap="round"/></g><path d="M85 13 C80 5 73 4 69 6 C71 12 77 17 84 18 Z" fill="#74472A"/><path d="M83 13 C87 7 96 7 102 11 C109 15 117 18 117.5 23 C118 28 111 28.5 104 28 C96 28 85 27 82.5 21 Z" fill="#9A633B"/><path d="M104 28 C111 28.5 118 28 117.5 23 C117.4 20.5 114.5 18.5 111 16.7 C108.5 20 105.5 24.5 104 28 Z" fill="#E3C09A"/><ellipse cx="116" cy="21.2" rx="3" ry="2.5" fill="#3B2417"/><circle cx="99.5" cy="15.6" r="1.9" fill="#24150D"/><circle cx="100.2" cy="15" r=".6" fill="#fff"/><path d="M93 9 C94 -1 89 -9 80 -14 M92.5 1 C97 -2 99 -7 98.5 -13 M87.5 -8 C90 -12 90 -17 88 -21" fill="none" stroke="#6A4327" stroke-width="3.2" stroke-linecap="round"/><path d="M88 9 C86 1 80 -5 71 -7 M85 1.5 C87 -3 87 -8 85 -13" fill="none" stroke="#8A5A36" stroke-width="3" stroke-linecap="round"/><path d="M66 36.5 C72 44 73 56 69 66" fill="none" stroke="#F08A24" stroke-width="4.6" stroke-linecap="round"/><path d="M80 25 C86 28 92 30 96 29" fill="none" stroke="#F08A24" stroke-width="4.2" stroke-linecap="round"/><circle cx="89" cy="32.5" r="3" fill="#FFC857"/><circle cx="71.5" cy="52" r="2.6" fill="#FFC857"/>';
  const TRAINEAU = '<g class="traineau"><g class="hotte"><path d="M22 52 C6 34 8 6 34 -6 C44 -11 62 -10 70 0 C84 16 84 38 74 58 Z" fill="#D9A866"/><path d="M30 -3 C40 3 58 3 69 -1" fill="none" stroke="#A97B40" stroke-width="4" stroke-linecap="round"/><path d="M20 20 C24 34 30 44 40 50" fill="none" stroke="#C39351" stroke-width="3" stroke-linecap="round"/></g><g class="paquets"><g transform="translate(52 -23) rotate(13)"><rect width="17" height="20" rx="2.5" fill="#F08A24"/><path d="M8.5 0 V20" stroke="#F6F4EE" stroke-width="2.7"/><path d="M0 7.2 H17" stroke="#F6F4EE" stroke-width="2.6"/><path d="M8.5 0 c-3 -7 -10 -6 -8 -1.5 c1 2 5 2 8 1.5 c3 -7 10 -6 8 -1.5 c-1 2 -5 2 -8 1.5" fill="none" stroke="#F6F4EE" stroke-width="2.2"/></g><g transform="translate(12 -19) rotate(-16)"><rect width="21" height="22" rx="2.5" fill="#F6F4EE"/><path d="M10.5 0 V22" stroke="#D62F3A" stroke-width="3.4"/><path d="M0 7.9 H21" stroke="#D62F3A" stroke-width="2.6"/><path d="M10.5 0 c-3 -7 -10 -6 -8 -1.5 c1 2 5 2 8 1.5 c3 -7 10 -6 8 -1.5 c-1 2 -5 2 -8 1.5" fill="none" stroke="#D62F3A" stroke-width="2.2"/></g><g transform="translate(43 -19)"><circle r="15" fill="#1F7A55"/><path d="M-3 -12.9 C5.25 -10.5 7.5 -7.5 6.3 -3 C9.3 -0.75 7.5 3 4.5 6.3 C2.6999999999999997 10.5 -0.3 10.799999999999999 -0.8999999999999999 6 C-1.5 3 -3.3 0.8999999999999999 -7.5 0.75 C-11.700000000000001 -1.5 -10.5 -7.5 -3 -12.9 Z" fill="#F6F4EE"/><circle cx="-6.3" cy="-0.3" r="2.5500000000000003" fill="#F08A24"/><path d="M-11.25 -6.75 A13.2 13.2 0 0 1 -3 -12.9" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.7999999999999998" stroke-linecap="round"/><circle r="15" fill="none" stroke="#0B3B2D" stroke-width="1.4"/></g></g><path d="M22 -4 C34 5 58 5 72 -1 C76 4 74 9 70 10 C54 15 34 14 22 8 C18 5 18 -2 22 -4 Z" fill="#D9A866"/><g class="pere-noel"><path d="M86 60 C80 38 88 18 106 16 C126 15 136 32 134 58 Z" fill="#D62F3A"/><path d="M107 18 C106 30 107 44 109 58" fill="none" stroke="#F6F4EE" stroke-width="7"/><path d="M84 49 C98 55 120 55 135 48 L135 57 L85 59 Z" fill="#24150D"/><rect x="103" y="49" width="12" height="9" rx="2" fill="#FFC857"/><g class="bras-salut"><path d="M98 29 C88 27 80 20 77 9" fill="none" stroke="#A81F2B" stroke-width="12" stroke-linecap="round"/><path d="M76.2 5 L75 -.5" stroke="#F6F4EE" stroke-width="12.5" stroke-linecap="round"/><circle cx="73.5" cy="-7.5" r="7.2" fill="#2FA36B"/><path d="M78.5 -8.5 L83 -12" stroke="#2FA36B" stroke-width="5.2" stroke-linecap="round"/></g><path d="M97 -2 C94 14 100 30 114 34 C128 32 134 17 130 0 Z" fill="#fff"/><circle cx="114" cy="-3" r="13.5" fill="#F2B48C"/><path d="M99 -1 C98 12 104 26 115 30 C127 26 132 12 129 1 C125 8 120 5.5 117.5 5 C113 9 108 8 105 5 C102 6 100 3 99 -1 Z" fill="#fff"/><path d="M107 6.5 C111 3 115 4 117.5 6 C120 4 124 4 126.5 7 C123 11 119 10 117.5 8 C115 11 110 11 107 6.5 Z" fill="#EDE7DB"/><circle cx="119.5" cy="1.5" r="3.2" fill="#E08E6B"/><circle cx="112.5" cy="-4" r="1.7" fill="#24150D"/><circle cx="122" cy="-4" r="1.7" fill="#24150D"/><path d="M109.5 -8 L114 -8.6 M120 -8.6 L124 -8" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><g class="bonnet"><path d="M99 -11 C101 -29 116 -36 128 -27 C131 -24 130.5 -16 129 -11 Z" fill="#D62F3A"/><path d="M124 -30 C108 -42 88 -36 76 -26 C88 -28 96 -24 101 -14 Z" fill="#D62F3A"/><path d="M104 -31 C98 -27 95 -24 101 -14" fill="none" stroke="#A81F2B" stroke-width="2.4" stroke-linecap="round"/><circle cx="74" cy="-25" r="6.2" fill="#fff"/><path d="M98 -11 C106 -15 122 -15 130.5 -11" fill="none" stroke="#fff" stroke-width="8.5" stroke-linecap="round"/></g></g><path d="M10 14 C22 12 30 22 35 38 C39 50 49 54 63 54 L122 54 C137 54 145 48 149 37 C153 26 164 22 173 27 C166 31 164 40 162 51 C157 74 140 85 117 85 L56 85 C28 85 11 62 10 14 Z" fill="#D62F3A"/><path d="M13 40 C18 68 34 85 56 85 L117 85 C140 85 157 74 162 51 C152 66 138 72 117 72 L58 72 C36 72 22 62 13 40 Z" fill="#A81F2B"/><path d="M10 14 C22 12 30 22 35 38 C39 50 49 54 63 54 L122 54 C137 54 145 48 149 37 C153 26 164 22 173 27" fill="none" stroke="#FFC857" stroke-width="4.6" stroke-linecap="round"/><g transform="translate(92 66) scale(0.2) translate(-80 -67)"><path d="M80 24c-24.3 0-44 19.2-44 43 0 31.5 44 69 44 69s44-37.5 44-69c0-23.8-19.7-43-44-43z" fill="#F08A24"/><path d="M54 70c-3-15 10-28 27-28 16 0 27 10 26 24-1 14-13 23-28 23-13 0-23-8-25-19z" fill="none" stroke="#0E4D3A" stroke-width="6"/><circle cx="81" cy="65" r="8" fill="#0E4D3A"/></g><path d="M52 85 L47 101 M116 85 L121 101" stroke="#FFC857" stroke-width="4.6" stroke-linecap="round"/><path d="M18 101 L140 101 C165 101 181 90 181 73 C181 63 170 62 170 71" fill="none" stroke="#FFC857" stroke-width="5.4" stroke-linecap="round"/><g class="bras-renes"><path d="M124 28 C134 34 142 34 150 31" fill="none" stroke="#D62F3A" stroke-width="12.5" stroke-linecap="round"/><path d="M152 30.5 L156 29.5" stroke="#fff" stroke-width="13" stroke-linecap="round"/><circle cx="163" cy="28" r="6.8" fill="#2FA36B"/></g></g>';
  const TRAIT = '<path class="trait" d="M172 52 Q 192 90 266 86 Q 302 82 376 78 Q 412 74 486 70" fill="none" stroke="#5B3A22" stroke-width="2.4"/>', RENES = '<path class="renes" d="M163 27 Q 216 64 265 73 Q 326 56 375 65 Q 436 48 485 57" fill="none" stroke="#5B3A22" stroke-width="2.2"/>', LARGEUR = 548;
  const REPERE = '<rect width="160" height="160" rx="36" fill="#0E4D3A"/><path d="M80 24c-24.3 0-44 19.2-44 43 0 31.5 44 69 44 69s44-37.5 44-69c0-23.8-19.7-43-44-43z" fill="#F08A24"/><path d="M54 70c-3-15 10-28 27-28 16 0 27 10 26 24-1 14-13 23-28 23-13 0-23-8-25-19z" fill="none" stroke="#0E4D3A" stroke-width="5"/><path d="M68 66c-1-8 6-14 14-14 9 0 14 6 13 13-1 8-7 12-14 12s-12-4-13-11z" fill="none" stroke="#0E4D3A" stroke-width="5"/><circle cx="82" cy="64" r="4.5" fill="#0E4D3A"/>'; // le logo d'IGTMAPSIG
  const BONNET = '<g class="bonnet-logo" transform="rotate(-9 80 40)"><path d="M46 41 C48 18 64 6 84 8 C108 10 124 24 131 47 C122 37 112 34 104 36 C108 38 111 40 113 42 Z" fill="#D62F3A"/><path d="M104 36 C99 27 93 22 85 20" fill="none" stroke="#A81F2B" stroke-width="3" stroke-linecap="round"/><circle cx="131" cy="52" r="9.5" fill="#fff"/><path d="M45 43 C62 34 98 34 115 43" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round"/></g>';
  const LOGO = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">' + REPERE + BONNET + '</svg>'); // avec son bonnet
  const SAPINS = ['<svg viewBox="-33 -101 66 102"><g transform="translate(0 0)"><rect x="-4.5" y="-12" width="9" height="13" fill="#7A5230"/><path d="M0 -52 L31 -10 Q0 -3 -31 -10Z" fill="#14614A"/><path d="M0 -52 L-31 -10 Q-11.2 -5 0 -6.5Z" fill="#0E4D3A"/><path d="M0 -52 L12.4 -35.2 Q6.2 -38.1 0 -32.7 Q-6.2 -38.1 -12.4 -35.2Z" fill="#fff"/><path d="M0 -76 L24.2 -34 Q0 -27 -24.2 -34Z" fill="#14614A"/><path d="M0 -76 L-24.2 -34 Q-8.7 -29 0 -30.5Z" fill="#0E4D3A"/><path d="M0 -76 L9.7 -59.2 Q4.8 -62.1 0 -56.7 Q-4.8 -62.1 -9.7 -59.2Z" fill="#fff"/><path d="M0 -100 L16.7 -60 Q0 -53 -16.7 -60Z" fill="#14614A"/><path d="M0 -100 L-16.7 -60 Q-6 -55 0 -56.5Z" fill="#0E4D3A"/><path d="M0 -100 L6.7 -84 Q3.3 -86.8 0 -81.6 Q-3.3 -86.8 -6.7 -84Z" fill="#fff"/></g></svg>', '<svg viewBox="-33 -101 66 102"><g transform="translate(0 0)"><rect x="-4.5" y="-12" width="9" height="13" fill="#7A5230"/><path d="M0 -52 L31 -10 Q0 -3 -31 -10Z" fill="#3E8A70"/><path d="M0 -52 L-31 -10 Q-11.2 -5 0 -6.5Z" fill="#2F765E"/><path d="M0 -52 L12.4 -35.2 Q6.2 -38.1 0 -32.7 Q-6.2 -38.1 -12.4 -35.2Z" fill="#fff"/><path d="M0 -76 L24.2 -34 Q0 -27 -24.2 -34Z" fill="#3E8A70"/><path d="M0 -76 L-24.2 -34 Q-8.7 -29 0 -30.5Z" fill="#2F765E"/><path d="M0 -76 L9.7 -59.2 Q4.8 -62.1 0 -56.7 Q-4.8 -62.1 -9.7 -59.2Z" fill="#fff"/><path d="M0 -100 L16.7 -60 Q0 -53 -16.7 -60Z" fill="#3E8A70"/><path d="M0 -100 L-16.7 -60 Q-6 -55 0 -56.5Z" fill="#2F765E"/><path d="M0 -100 L6.7 -84 Q3.3 -86.8 0 -81.6 Q-3.3 -86.8 -6.7 -84Z" fill="#fff"/></g></svg>']; // devant, derrière
  const NEIGE_AU_SOL = '<svg viewBox="0 0 400 170" preserveAspectRatio="none"><path d="M0 92C60 62 120 66 180 88 250 112 320 74 400 70V170H0Z" fill="#D3E6DE"/><path d="M0 124C70 96 150 104 214 122 280 140 340 116 400 108V170H0Z" fill="#EAF4F0"/><path d="M0 146C90 126 200 134 270 146 320 154 360 148 400 142V170H0Z" fill="#fff"/><path d="M0 146C90 126 200 134 270 146 320 154 360 148 400 142" fill="none" stroke="#D3E6DE" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>';
  const COULEURS = ['#E5383B', '#FFC857', '#2FA36B', '#F08A24', '#F6F4EE'];
  const OBJETS = {
    etoile: '<path d="M0-15 4.4-5 15-4 7 3.2 9.3 14 0 8.4-9.3 14-7 3.2-15-4-4.4-5Z" fill="#FFC857"/><path d="M0-15V8.4L-9.3 14-7 3.2-15-4-4.4-5Z" fill="#fff" fill-opacity=".28"/>',
    boule: '<rect x="-4" y="-17" width="8" height="6" rx="1.5" fill="#FFC857"/><circle r="12.5" fill="#D62F3A"/><path d="M-12-2.5Q0 4 12-2.5M-12 3.5Q0 10 12 3.5" fill="none" stroke="#F6F4EE" stroke-width="2.2"/><circle cx="-4.5" cy="-6" r="2.4" fill="#fff" fill-opacity=".7"/>',
    globe: '<rect x="-4" y="-18" width="8" height="6" rx="1.5" fill="#FFC857"/><circle r="13.5" fill="#1F7A55"/><path d="M-2.7-11.6C4.7-9.4 6.7-6.7 5.7-2.7 8.4-.7 6.7 2.7 4 5.7 2.4 9.4-.3 9.7-.8 5.4-1.3 2.7-3 .8-6.7.7-10.5-1.3-9.4-6.7-2.7-11.6Z" fill="#F6F4EE"/><circle cx="-5.7" cy="-.3" r="2.5" fill="#F08A24"/>',
    cadeau: '<rect x="-12" y="-9" width="24" height="21" rx="2.5" fill="#F08A24"/><path d="M0-9V12M-12-1.5H12" stroke="#F6F4EE" stroke-width="4"/><path d="M0-9c-4-9-13-7-10-2 1 2 6 3 10 2 4-9 13-7 10-2-1 2-6 3-10 2" fill="none" stroke="#F6F4EE" stroke-width="2.6"/>',
    paquet: '<rect x="-14" y="-6" width="28" height="18" rx="2.5" fill="#D62F3A"/><path d="M0-6V12M-14 1H14" stroke="#FFC857" stroke-width="4"/><path d="M0-6c-4-9-13-7-10-2 1 2 6 3 10 2 4-9 13-7 10-2-1 2-6 3-10 2" fill="none" stroke="#FFC857" stroke-width="2.6"/>',
    flocon: '<path d="M0-14V14M-12.1-7 12.1 7M-12.1 7 12.1-7M-3.5-11.5 0-8 3.5-11.5M-3.5 11.5 0 8 3.5 11.5M-11.7-2.7-6.9-4-8.2-8.8M11.7 2.7 6.9 4 8.2 8.8M-11.7 2.7-6.9 4-8.2 8.8M11.7-2.7 6.9-4 8.2-8.8" fill="none" stroke="#DDF0F7" stroke-width="2.2" stroke-linecap="round"/>'
  };
  const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches; // l'appareil demande moins d'animations
  const creer = (classe, parent, html, avant) => {
    const d = document.createElement('div');
    d.className = classe;
    d.setAttribute('aria-hidden', 'true');
    if (html) d.innerHTML = html; // toujours un dessin fixe de ce fichier
    if (parent) parent.insertBefore(d, avant || null);
    return d;
  };
  const objet = (nom, taille) => '<svg width="' + taille + '" height="' + taille + '" viewBox="-20-22 40 40">' + OBJETS[nom] + '</svg>';
  const visible = e => e.isConnected && e.getClientRects().length > 0;

  const attelage = (parent, avant) => creer('noel-attelage', parent, '<svg viewBox="-4-50 ' + LARGEUR + ' 172">' + TRAIT + [0, 1, 2].map(i =>
    '<g transform="translate(' + (196 + 110 * i) + ' ' + (28 - 8 * i) + ')"><g class="noel-renne r' + i + '">' + RENNE + '</g></g>').join('') + RENES + TRAINEAU + '</svg>', avant);

  // ---------- La guirlande : un fil en vagues ; ses ampoules s'allument quand le traîneau passe ----------
  function guirlande(parent, o) {
    const boite = creer('noel-guirlande', parent);
    let L = 0, places = [], lampes = [], k = 0, x = o.allumee ? 1e9 : -1, phase = 0;
    const clignoter = o.allumee ? 0 : setInterval(() => { if (visible(boite)) boite.dataset.phase = phase = (phase + 1) % 4; }, 550); // des à-coups, pas une animation continue : trois fois rien à calculer
    const avancer = nx => {
      x = nx;
      boite.style.clipPath = x >= L ? 'none' : 'inset(-20px ' + Math.max(0, L - x).toFixed(0) + 'px -40px -20px)';
      while (k < places.length && places[k] < x - 14) lampes[k++].classList.add('allumee');
    };
    const dessiner = () => {
      if (parent.clientWidth === L) return;
      L = parent.clientWidth; places = []; k = 0;
      const n = Math.max(3, Math.round(L / 118)), p = L / n, f = o.fleche || 17;
      let fil = 'M0 0', amp = '';
      for (let i = 0; i < n; i++) {
        fil += 'Q' + (p * (i + .5)).toFixed(1) + ' ' + f * 2 + ' ' + (p * (i + 1)).toFixed(1) + ' 0';
        for (const t of [.12, .37, .63, .88]) { // un point de la courbe, et sa pente
          const px = p * (i + t), py = 4 * f * t * (1 - t), pente = Math.atan2(4 * f * (1 - 2 * t), p) * 34, c = COULEURS[places.length % 5];
          amp += '<g transform="translate(' + px.toFixed(1) + ' ' + py.toFixed(1) + ') rotate(' + pente.toFixed(1) + ')"><g class="noel-lampe t' + places.length % 3 + '"><circle class="lueur" cy="9" r="11" fill="' + c + '"/>' +
            '<path d="M0 3.5C4.3 3.5 4.9 8 3.7 11.2 2.7 14 1.2 15.6 0 16.4-1.2 15.6-2.7 14-3.7 11.2-4.9 8-4.3 3.5 0 3.5Z" fill="' + c + '"/></g><rect x="-2.2" y="-.5" width="4.4" height="4.6" rx="1" fill="' + o.fil + '"/></g>';
          places.push(px);
        }
      }
      boite.innerHTML = '<svg width="' + L + '" height="' + (f * 2 + 26) + '"><path d="' + fil + '" fill="none" stroke="' + o.fil + '" stroke-width="1.7"/>' + amp + '</svg>';
      lampes = [...boite.querySelectorAll('.noel-lampe')];
      avancer(x);
    };
    dessiner();
    addEventListener('resize', dessiner);
    const poser = () => { clearInterval(clignoter); delete boite.dataset.phase; };
    return {avancer, poser, retirer: () => { poser(); removeEventListener('resize', dessiner); boite.remove(); }};
  }
  // Une décoration pendue à un fil : elle tombe du traîneau, rebondit, puis se balance doucement
  function pendant(parent, x, longueur, nom, pose) {
    const p = creer('noel-pendant' + (pose ? '' : ' cache'), parent, '<div class="fil"></div>' + objet(nom, 40));
    p.style.left = x + '%';
    p.style.setProperty('--l', longueur + 'px');
    p.style.setProperty('--d', -(longueur % 7) * .6 + 's');
    return p;
  }
  // Le bas de la page d'entrée : collines enneigées, sapins, et les cadeaux qui y tombent
  function collines(parent, large, pose) {
    const c = creer('noel-collines', parent, NEIGE_AU_SOL);
    const S = large ? [[7, 80, 70, 1], [15, 84, 52, 1], [86, 84, 58, 1], [94, 82, 66, 1], [3, 42, 104, 0], [11, 44, 82, 0], [90, 42, 92, 0], [97.5, 42, 110, 0]]
      : [[12, 82, 56, 1], [20.5, 90, 42, 1], [79.5, 82, 50, 1], [93, 86, 62, 1], [6, 42, 74, 0], [88, 40, 84, 0], [98, 40, 62, 0]];
    for (const [x, bas, h, k] of S) { const s = creer('noel-sapin', c, SAPINS[k]); s.style.left = x + '%'; s.style.bottom = bas + 'px'; s.style.width = Math.round(h * .66) + 'px'; }
    const cadeaux = [[27, 20, 'cadeau'], [40, 27, 'boule'], [52, 16, 'paquet'], [66, 17, 'globe']].map(([x, bas, nom]) => {
      const g = creer('noel-pose' + (pose ? '' : ' cache'), c, objet(nom, 42)); g.style.left = x + '%'; g.style.bottom = bas + 'px'; return {x, d: g}; });
    return {boite: c, cadeaux};
  }

  // Le petit logo du bas de la carte (version 3.25) : le Père Noël lui laisse tomber son bonnet en passant
  function repere(parent, pose) {
    const r = creer('noel-repere', parent, '<svg viewBox="0 0 160 160">' + REPERE + '</svg><svg class="bonnet' + (pose ? '' : ' cache') + '" viewBox="0 0 160 160">' + BONNET + '</svg>');
    return {x: 50, boite: r, d: r.lastChild};
  }

  // ---------- La neige et les étincelles du traîneau : une seule toile, 30 images par seconde au plus ----------
  function neige(parent, o) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), ech = Math.min(1.5, devicePixelRatio || 1), flocons = [];
    c.className = 'noel-neige';
    c.setAttribute('aria-hidden', 'true');
    parent.insertBefore(c, o.avant || null);
    let L = 0, H = 0, eclats = [], avant = 0, raf = 0, temps = 0, force = 1;
    const taille = () => { L = parent.clientWidth; H = parent.clientHeight; c.width = L * ech; c.height = H * ech; c.style.width = L + 'px'; c.style.height = H + 'px'; };
    const flocon = haut => ({x: Math.random() * L, y: haut ? -8 : Math.random() * H, r: 1 + Math.random() * 2.200, v: 14 + Math.random() * 26, a: Math.random() * 6.300, b: 6 + Math.random() * 14});
    const retirer = () => { cancelAnimationFrame(raf); removeEventListener('resize', taille); c.remove(); };
    const tic = t => {
      raf = requestAnimationFrame(tic);
      if (t - avant < 30) return;
      const dt = Math.min(.1, (t - avant) / 1000);
      avant = t;
      if (!visible(c)) return;
      temps += dt;
      if (o.duree && temps > o.duree && (force -= dt * .5) <= 0) return retirer(); // sur la carte, la neige s'arrête vite
      x.setTransform(ech, 0, 0, ech, 0, 0);
      x.clearRect(0, 0, L, H);
      x.fillStyle = o.couleur || '#fff'; x.strokeStyle = o.contour || ''; x.lineWidth = .8;
      for (const f of flocons) {
        f.y += f.v * dt; f.a += dt;
        if (f.y > H + 8) Object.assign(f, flocon(true));
        x.globalAlpha = force * .85 * (.45 + .17 * f.r);
        x.beginPath(); x.arc(f.x + Math.sin(f.a) * f.b, f.y, f.r, 0, 6.300); x.fill();
        if (o.contour) x.stroke();
      }
      eclats = eclats.filter(e => (e.vie -= dt) > 0);
      for (const e of eclats) { // une petite étoile à quatre branches
        e.x += e.vx * dt; e.y += e.vy * dt; e.vy += 46 * dt;
        const s = e.r * (1.300 + .9 * Math.sin(e.vie * 17));
        x.globalAlpha = Math.min(1, e.vie); x.fillStyle = e.c;
        x.beginPath(); x.moveTo(e.x, e.y - s);
        for (const [a, b] of [[s, 0], [0, s], [-s, 0], [0, -s]]) x.quadraticCurveTo(e.x, e.y, e.x + a, e.y + b);
        x.fill();
      }
      x.globalAlpha = 1;
    };
    taille();
    addEventListener('resize', taille);
    for (let i = 0; i < o.nombre; i++) flocons.push(flocon(false));
    raf = requestAnimationFrame(tic);
    return {retirer, briller: (px, py) => { if (eclats.length < 160) for (let i = 0; i < 2; i++) eclats.push({x: px + Math.random() * 16 - 8, y: py + Math.random() * 12 - 6, vx: -24 - Math.random() * 40, vy: Math.random() * 26,
      r: 1.600 + Math.random() * 2.200, vie: .8 + Math.random() * 1.100, c: Math.random() < .6 ? '#FFC857' : o.eclat || '#fff'}); }};
  }

  // ---------- Un passage du traîneau, de gauche à droite ; « passe » reçoit la place de la hotte à chaque image ----------
  function passage(parent, o) {
    const a = attelage(parent, o.avant), W = o.largeur, L = parent.clientWidth;
    let debut = null, raf = 0;
    a.style.width = W + 'px';
    const tic = t => {
      if (debut === null) debut = t;
      const p = (t - debut) / o.duree;
      if (p >= 1 || !a.isConnected) { a.remove(); if (p >= 1 && o.fini) o.fini(); return; }
      const x = -W + (L + W * 1.05) * p, y = o.y + Math.sin(p * 9.4) * (o.vague || 10);
      a.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + (Math.cos(p * 9.4) * 2.4 - 2).toFixed(2) + 'deg)';
      o.passe(x + W * .1, y + W * .1);
      raf = requestAnimationFrame(tic);
    };
    raf = requestAnimationFrame(tic);
    return () => { cancelAnimationFrame(raf); a.remove(); };
  }
  // ---------- En orbite autour de la planète du site : il passe devant de gauche à droite, et revient par derrière ----------
  function orbite(scene, planete) {
    const a = attelage(scene, planete.nextSibling);
    a.classList.add('orbite');
    scene.classList.add('noel-scene');
    let debut = null, raf = 0;
    const tic = t => {
      if (!a.isConnected) return;
      raf = requestAnimationFrame(tic);
      if (debut === null) debut = t;
      const th = (t - debut) / 15000 * 2 * Math.PI + 3.05, c = Math.cos(th), s = Math.sin(th), devant = s < 0, sens = Math.max(-1, Math.min(1, -s * 5));
      const X = 280 + 262 * c, Y = 292 - s * 74 - c * 44, k = .74 - s * .2;
      a.style.zIndex = devant ? '' : '-1';
      a.style.transform = 'translate(' + X.toFixed(1) + 'px,' + Y.toFixed(1) + 'px) translate(-50%,-50%) rotate(' + ((devant ? -9 : 9) * Math.abs(sens)).toFixed(1) + 'deg) scale(' + (k * sens).toFixed(3) + ',' + k.toFixed(3) + ')';
    };
    raf = requestAnimationFrame(tic);
    return () => { cancelAnimationFrame(raf); a.remove(); };
  }

  // ---------- Une scène : le traîneau passe et apporte la guirlande, les pendants, les cadeaux et la neige ----------
  // o : y (hauteur du passage, un nombre ou une fonction), avant (tout se range derrière cet élément), devant (sauf le traîneau),
  //     encore (secondes entre deux passages), repos (secondes avant que tout s'immobilise), fini (après le premier passage)
  function scene(parent, o) {
    const L = parent.clientWidth, large = L > 760, tout = calme(), fins = [], minuteries = [];
    const g = guirlande(parent, {...o.guirlande, allumee: tout});
    fins.push(g.retirer);
    const arrivees = ((large ? o.pendants : o.pendantsTel) || []).map(([x, l, nom]) => ({x, d: pendant(parent, x, l, nom, tout)}));
    if (o.collines) { const c = collines(parent, large, tout); arrivees.push(...c.cadeaux); fins.push(() => c.boite.remove()); }
    if (o.repere) { const r = repere(parent, tout); arrivees.push(r); fins.push(() => r.boite.remove()); }
    fins.push(() => arrivees.forEach(p => p.d.remove()));
    const arriver = jusque => arrivees.forEach(p => { if (jusque > p.x * L / 100) p.d.classList.remove('cache'); });
    if (tout) { if (o.fini) o.fini(); return {retirer: () => fins.forEach(f => f())}; } // sans animation : tout est déjà en place
    const n = neige(parent, {...o.neige, avant: o.avant});
    fins.push(n.retirer);
    let dernier = null, premier = true, images = 0, debut = 0, lent = false;
    const passer = () => {
      dernier = passage(parent, {avant: o.devant ? null : o.avant, largeur: o.largeur || (large ? 430 : 250), duree: o.duree || (large ? 9000 : 7000), vague: o.vague, y: typeof o.y === 'function' ? o.y() : o.y,
        passe: (x, y) => { if (premier) { if (!images++) debut = performance.now(); g.avancer(x + 30); arriver(x); } n.briller(x, y); },
        fini: () => {
          if (premier) { // moins de 20 images par seconde : l'appareil peine, on garde seulement ce qui ne bouge pas
            premier = false; lent = images / (performance.now() - debut) * 1000 < 20;
            g.avancer(1e9); arriver(1e9);
            if (lent) { n.retirer(); g.poser(); }
            if (o.fini) o.fini(lent);
          }
          if (o.encore && !lent) minuteries.push(setTimeout(passer, o.encore * 1000));
        }});
    };
    passer();
    if (o.repos) minuteries.push(setTimeout(g.poser, o.repos * 1000));
    return {retirer: () => { minuteries.forEach(clearTimeout); if (dernier) dernier(); fins.forEach(f => f()); }};
  }
  return {scene, orbite, calme, LOGO};
})();
