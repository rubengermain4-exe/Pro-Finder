// Applique le mode Jour/Nuit avant l'affichage (évite un flash blanc). Fichier externe à cause de la CSP.
(function () {
  try {
    if (localStorage.getItem('pf-theme') === 'night') {
      document.documentElement.dataset.theme = 'night';
      document.querySelector('meta[name="theme-color"]').content = '#0A1020';
    }
  } catch (e) { /* stockage bloqué : on reste en mode Jour */ }
})();
