// Noël sur IGTMAPSIG, du 24 décembre au 2 janvier, chaque année : le Père Noël passe en traîneau et apporte les décorations.
// Le même fichier sert à l'application et au site officiel. Le reste de l'année, il ne lit rien, ne surveille rien et ne montre rien.
//   - Les dessins (js/noel-decor.js, css/noel.css) ne sont lus qu'à Noël, après la page : elle s'ouvre aussi vite qu'avant.
//   - Rien ne reçoit les touchers. Sur la carte, tout se cache pendant un dessin, un tracé au GPS, une révision ou une
//     comparaison, et s'immobilise au bout de 30 secondes pour ménager la batterie.
//   - Un bouton coupe les décorations sur cet appareil. Si l'appareil demande moins d'animations, rien ne bouge ; s'il est
//     trop lent, il garde seulement la guirlande et les cadeaux.
const Noel = (() => {
  const CLE = 'noel-coupe', $n = id => document.getElementById(id), racine = document.documentElement;
  const version = ((document.currentScript && document.currentScript.src.split('?')[1]) || '');
  const enSaison = (d = new Date()) => (d.getMonth() === 11 && d.getDate() >= 24) || (d.getMonth() === 0 && d.getDate() <= 2);
  const coupe = () => { try { return localStorage.getItem(CLE) === '1'; } catch (e) { return false; } };
  let lecture = null, logos = [];
  const lire = () => lecture || (lecture = Promise.all([
    new Promise((ok, ko) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/noel.css?' + version; l.onload = ok; l.onerror = ko; document.head.appendChild(l); }),
    new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'js/noel-decor.js?' + version; s.onload = ok; s.onerror = ko; document.head.appendChild(s); })
  ]).catch(e => { lecture = null; throw e; }));
  // Le logo porte son bonnet ; l'original revient quand on coupe les décorations
  function bonnet(oui, choix) {
    if (oui) document.querySelectorAll(choix + ',link[rel=icon]').forEach(i => { // le logo de la page, et l'icône de l'onglet
      const a = i.tagName === 'LINK' ? 'href' : 'src'; logos.push([i, a, i.getAttribute(a)]); i.setAttribute(a, NoelDecor.LOGO); });
    else { logos.forEach(([i, a, v]) => i.setAttribute(a, v)); logos = []; }
  }
  const voeux = (d = new Date()) => d.getMonth() === 0 || d.getDate() === 31 ? '🎉 Bonne année ' + (d.getMonth() === 0 ? d.getFullYear() : d.getFullYear() + 1) + ' de la part d’IGTMAPSIG !'
    : d.getDate() < 27 ? '🎅 Joyeux Noël de la part d’IGTMAPSIG !' : '🎄 Bonnes fêtes de la part d’IGTMAPSIG !';

  // L'application d'abord : on lui laisse une seconde, et si une mise à jour s'installe, on attend qu'elle soit en place
  const tranquille = () => new Promise(ok => setTimeout(async () => {
    try {
      const r = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
      if (r && r.active && (r.installing || r.waiting)) { navigator.serviceWorker.addEventListener('controllerchange', ok, {once: true}); setTimeout(ok, 6000); return; }
    } catch (e) {}
    ok();
  }, 1200));

  // ---------- L'application : la page d'entrée, puis la carte ----------
  function application() {
    let scene = null, ou = '', passe = false;
    const fermee = () => document.body.classList.contains('verrou') || racine.classList.contains('verrou-tot');
    const occupee = () => ['dessin', 'parcours', 'guide', 'revision', 'comparaison', 'miseenpage', 'analyse', 'table', 'compte', 'admin', 'pro', 'projets', 'export', 'bulle'].some(c => document.body.classList.contains(c));
    const retirer = () => { if (scene) scene.retirer(); scene = null; ou = ''; ['noel-entree', 'noel-carte'].forEach(id => { if ($n(id)) $n(id).remove(); }); };
    const boite = id => { const d = document.createElement('div'); d.id = id; d.className = 'noel-boite'; d.setAttribute('aria-hidden', 'true'); document.body.appendChild(d); return d; };
    // La page d'entrée : le décor est derrière les champs, et s'efface s'ils ont besoin de toute la hauteur
    function entree() {
      const panneau = $n('panneau-compte'), d = boite('noel-entree');
      const bas = () => Math.max(0, ...[...panneau.children].filter(e => e.offsetHeight).map(e => e.getBoundingClientRect().bottom));
      const place = () => d.classList.toggle('etroit', bas() > innerHeight - 190);
      const suivi = new MutationObserver(place);
      suivi.observe(panneau, {subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'style']});
      addEventListener('resize', place);
      const s = NoelDecor.scene(d, {collines: true, encore: 40, guirlande: {fil: '#0E4D3A'}, neige: {nombre: innerWidth > 760 ? 46 : 30, couleur: '#CFE6F0', contour: '#A9CBDA', eclat: '#F08A24'},
        y: () => { const b = bas() + 16, h = innerWidth > 760 ? 250 : 230; return b < innerHeight - h ? Math.round((b + innerHeight - h) / 2) : 30; },
        pendants: [[6, 60, 'etoile'], [13, 110, 'boule'], [21, 46, 'cadeau'], [79, 50, 'globe'], [87, 104, 'etoile'], [94, 62, 'boule']], pendantsTel: [[14, 40, 'boule'], [86, 46, 'etoile']]});
      place();
      return {retirer: () => { suivi.disconnect(); removeEventListener('resize', place); s.retirer(); }};
    }
    // La carte : un seul passage par ouverture, quand elle est libre ; ensuite, seulement la guirlande du haut, la neige des
    // boutons et le logo avec son bonnet (version 3.25 : une personne déjà connectée ne voit pas celui de la page d'entrée)
    const carte = () => NoelDecor.scene(boite('noel-carte'), {repere: true, guirlande: {fil: '#0E4D3A', fleche: 12}, neige: {nombre: 16, contour: '#9DB9C6', duree: 20}, y: 165, largeur: innerWidth > 760 ? 400 : 250, repos: 30,
      fini: () => { if (typeof annoncer === 'function' && !occupee()) annoncer(voeux()); }});
    function suivre() {
      if (!enSaison() || coupe()) { // « contains » d'abord : retirer une classe absente réveillerait l'observateur, sans fin
        if (racine.classList.contains('noel-actif')) { retirer(); bonnet(false); racine.classList.remove('noel-actif'); }
        return;
      }
      if (ou === 'entree' && !fermee()) retirer(); // compte approuvé : le décor de l'entrée part tout de suite
      const but = fermee() ? 'entree' : 'carte';
      if (but === ou || (but === 'carte' && !passe && occupee())) return; // on attend que la carte soit libre
      lire().then(() => {
        const but = fermee() ? 'entree' : 'carte';
        if (but === ou || coupe() || (but === 'carte' && !passe && occupee())) return;
        retirer();
        racine.classList.add('noel-actif');
        if (!logos.length) bonnet(true, '#cp-entree img');
        ou = but;
        if (but === 'carte') passe = true;
        scene = but === 'entree' ? entree() : carte();
      }).catch(() => {}); // sans réseau et jamais lu : pas de décorations, l'application n'en a pas besoin
    }
    const bouton = $n('pr-noel');
    const texte = () => { bouton.hidden = false; bouton.textContent = coupe() ? '🎄 Remettre les décorations de Noël' : '🎄 Couper les décorations de Noël'; };
    bouton.onclick = () => { try { if (coupe()) localStorage.removeItem(CLE); else localStorage.setItem(CLE, '1'); } catch (e) {} passe = false; texte(); suivre(); };
    texte();
    new MutationObserver(suivre).observe(document.body, {attributes: true, attributeFilter: ['class']});
    new MutationObserver(suivre).observe(racine, {attributes: true, attributeFilter: ['class']});
    suivre();
  }

  // ---------- Le site officiel : la page d'accès, puis l'accueil et sa planète ----------
  function site() {
    const acces = $n('acces'), sitePrive = $n('site');
    let scenes = [];
    const retirer = () => { scenes.forEach(s => s.retirer()); scenes = []; };
    const FIL = '#9CC5B2', grand = innerWidth > 760;
    function pageAcces() {
      const devant = acces.querySelector('.acces-centre');
      scenes.push(NoelDecor.scene(acces, {avant: devant, encore: 25, guirlande: {fil: FIL}, neige: {nombre: grand ? 60 : 34}, vague: 8,
        y: () => grand ? 96 : Math.min(acces.querySelector('.carte-acces').getBoundingClientRect().bottom + scrollY - 6, acces.clientHeight - 120),
        pendants: [[5, 70, 'etoile'], [11, 130, 'boule'], [17, 54, 'flocon'], [23, 100, 'cadeau'], [78, 60, 'boule'], [84, 120, 'etoile'], [90, 74, 'globe'], [96, 40, 'flocon']]}));
    }
    function accueil(hero) {
      let arreter = null;
      const zoom = hero.querySelector('.scene .zoom'), planete = hero.querySelector('.scene canvas');
      const s = NoelDecor.scene(hero, {avant: hero.firstChild, devant: grand, guirlande: {fil: FIL}, neige: {nombre: grand ? 48 : 30}, largeur: grand ? 330 : 240, y: grand ? 30 : 24, vague: 5,
        pendants: [[3, 60, 'etoile'], [36, 44, 'boule'], [43, 78, 'flocon'], [50, 40, 'cadeau'], [97, 90, 'etoile']], pendantsTel: [[88, 30, 'etoile']],
        fini: lent => { if (zoom && planete && !lent && !NoelDecor.calme() && hero.isConnected) arreter = NoelDecor.orbite(zoom, planete); }}); // la planète tourne toujours : le Père Noël en fait le tour
      scenes.push({retirer: () => { if (arreter) arreter(); s.retirer(); }});
    }
    function suivre() {
      if (coupe()) return;
      lire().then(() => {
        if (coupe()) return;
        racine.classList.add('noel-actif');
        if (!logos.length) bonnet(true, 'img[src^="img/logo.svg"]');
        const hero = $n('accueil');
        if (!sitePrive.hidden && hero && !hero.querySelector('.noel-guirlande')) { retirer(); accueil(hero); }
        else if (!acces.hidden && !acces.classList.contains('ouvre') && !acces.querySelector('.noel-guirlande')) { retirer(); pageAcces(); } // « ouvre » : la carte d'accès n'est pas encore là
      }).catch(() => {});
    }
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'noel-bouton'; b.textContent = '🎄';
    const texte = () => { b.title = coupe() ? 'Remettre les décorations de Noël' : 'Couper les décorations de Noël'; b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', String(!coupe())); };
    b.onclick = () => {
      try { if (coupe()) localStorage.removeItem(CLE); else localStorage.setItem(CLE, '1'); } catch (e) {}
      texte();
      if (coupe()) { retirer(); bonnet(false); racine.classList.remove('noel-actif'); } else suivre();
    };
    texte();
    lire().then(() => document.body.appendChild(b)).catch(() => {});
    new MutationObserver(suivre).observe(document.body, {subtree: true, attributes: true, attributeFilter: ['hidden']});
    suivre();
  }

  // Après la page elle-même, pour ne jamais la ralentir
  const commencer = () => { if (!enSaison()) return; if ($n('map')) tranquille().then(application); else if ($n('acces')) site(); };
  if (document.readyState === 'complete') setTimeout(commencer, 0);
  else addEventListener('load', () => setTimeout(commencer, 0));
  return {enSaison, coupe, voeux};
})();
