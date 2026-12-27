// Animation d'ouverture vectorielle 60fps inspirée du splash Monday.com :
// Logo morphing -> Point unique -> Pause -> Reconstruction avec rebond -> Point décalé -> Expansion circulaire émeraude -> Révélation du site.

export function playIntro() {
  if (typeof document === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  if (document.querySelector('.pf-intro')) return;

  const wrap = document.createElement('div');
  wrap.className = 'pf-intro';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = `
    <div class="pf-intro__stage">
      <div class="pf-intro__shapes">
        <span class="pf-shape pf-shape--mint"></span>
        <span class="pf-shape pf-shape--gold"></span>
        <span class="pf-shape pf-shape--teal"></span>
        <span class="pf-shape pf-shape--core"></span>
      </div>
      <div class="pf-intro__brand">
        <span class="pf-intro__word"><b>PRO</b> FINDER</span>
      </div>
      <span class="pf-intro__flood"></span>
    </div>
  `;

  document.body.appendChild(wrap);
  document.documentElement.classList.add('is-intro-active');

  let dismissed = false;
  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    wrap.classList.add('is-done');
    document.documentElement.classList.remove('is-intro-active');
    window.setTimeout(() => wrap.remove(), 520);
  };

  // Clic pour passer immédiatement si pressé
  wrap.addEventListener('click', dismiss, { once: true });

  // Démarre la séquence chorégraphiée (~3.45s fluide à 60fps)
  requestAnimationFrame(() => wrap.classList.add('is-running'));
  window.setTimeout(dismiss, 3450);
}
