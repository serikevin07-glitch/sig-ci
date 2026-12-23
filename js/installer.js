// Version 3.20 : installer IGTMAPSIG en un seul geste.
// Chrome et Edge (Android, Windows) annoncent par « beforeinstallprompt » que l'application peut s'installer. On garde
// cette invitation, et deux boutons l'ouvrent : la bulle en bas de l'écran et « 📲 Installer IGTMAPSIG » dans « Mes projets ».
// Sur iPhone et iPad, Safari n'a pas ce geste : « Mes projets » rappelle ses deux étapes (Partager, Sur l'écran d'accueil).
// Rien ne s'affiche quand l'application est déjà installée : fenêtre à part, APK Android, icône de l'écran d'accueil.
// Ce fichier est chargé tôt (juste après carte.js) pour ne pas manquer l'invitation ; il ne touche la page qu'une fois prête.
const Installer = (() => {
  const PLUS_TARD = 'installer-plus-tard';          // la date du dernier « Plus tard » : la bulle revient au bout de 30 jours
  const ATTENTE = 30 * 864e5, DUREE_BULLE = 20000;  // sans réponse, la bulle se range seule au bout de 20 secondes
  let invite = null, minuterie = 0;
  const $i = id => document.getElementById(id);

  function installee() {
    return ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].some(m => matchMedia('(display-mode: ' + m + ')').matches)
      || navigator.standalone === true || document.referrer.startsWith('android-app://');
  }
  function iPhone() {
    return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }
  function plusTardRecent() {
    try { return Date.now() - Number(localStorage.getItem(PLUS_TARD) || 0) < ATTENTE; } catch (e) { return false; }
  }
  function rangerBulle() {
    clearTimeout(minuterie);
    const b = $i('installer-bulle');
    if (b) b.hidden = true;
  }
  // Le bouton de « Mes projets » et l'aide pour iPhone suivent l'état du moment
  function montrer() {
    const bouton = $i('pr-installer'), aide = $i('pr-installer-aide');
    if (!bouton || !aide) return;
    const deja = installee();
    bouton.hidden = deja || !invite;
    aide.hidden = deja || !!invite || !iPhone();
    if (deja || !invite) rangerBulle();
  }
  function montrerBulle() {
    const b = $i('installer-bulle');
    if (!b || !invite || installee() || plusTardRecent()) return;
    const nom = $i('nouveau-nom');                   // la bulle du nouveau nom (3.18) passe d'abord
    if (nom && nom.classList.contains('visible')) { clearTimeout(minuterie); minuterie = setTimeout(montrerBulle, 5000); return; }
    b.hidden = false;
    clearTimeout(minuterie);
    minuterie = setTimeout(rangerBulle, DUREE_BULLE);
  }
  function plusTard() {
    try { localStorage.setItem(PLUS_TARD, String(Date.now())); } catch (e) {}
    rangerBulle();
  }
  async function installer() {
    if (!invite) return;
    const e = invite;
    invite = null;                                   // une invitation ne sert qu'une fois
    rangerBulle();
    montrer();
    try {
      await e.prompt();
      const choix = await e.userChoice;
      if (choix && choix.outcome === 'dismissed') plusTard();
    } catch (er) { /* le navigateur n'a pas ouvert sa fenêtre : le bouton reviendra avec la prochaine invitation */ }
  }

  addEventListener('beforeinstallprompt', e => {
    e.preventDefault();                              // notre bulle remplace la petite barre de Chrome
    invite = e;
    if (document.readyState !== 'loading') { montrer(); montrerBulle(); }
  });
  addEventListener('appinstalled', () => {
    invite = null;
    montrer();
    if (typeof annoncer === 'function') annoncer('✓ IGTMAPSIG est installé : tu le retrouves parmi tes applications.');
  });
  function brancher() {
    $i('pr-installer').onclick = installer;
    $i('ib-installer').onclick = installer;
    $i('ib-plus-tard').onclick = plusTard;
    montrer();
    montrerBulle();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', brancher);
  else brancher();
  return { etat: () => ({ invite: !!invite, installee: installee(), iPhone: iPhone(), plusTard: plusTardRecent() }) };
})();
