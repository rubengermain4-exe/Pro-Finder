// Animation d'ouverture 60fps : Vraie carte 3D tricolore du Gabon découpée en 3 bandes (Vert / Jaune / Bleu)
// inspirée du morphing Monday.com :
// Assemblage -> Séparation -> Point vert unique -> Pause pulsante -> Reconstruction rebond -> Point décalé -> Expansion circulaire -> Révélation du site.

export function playIntro() {
  if (typeof document === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  if (document.querySelector('.pf-intro')) return;

  const wrap = document.createElement('div');
  wrap.className = 'pf-intro';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = `
    <div class="pf-intro__stage">
      <div class="pf-intro__map-wrap">
        <div class="pf-gabon-real">
          <img class="pf-gabon-band pf-gabon-band--green" src="/assets/gabon-map.png" alt="" width="545" height="539" decoding="sync" />
          <img class="pf-gabon-band pf-gabon-band--yellow" src="/assets/gabon-map.png" alt="" width="545" height="539" decoding="sync" />
          <img class="pf-gabon-band pf-gabon-band--blue" src="/assets/gabon-map.png" alt="" width="545" height="539" decoding="sync" />
        </div>
        <!-- Loupe Pro Finder (pivot, pause visuelle & transition) -->
        <span class="pf-intro__loupe" aria-hidden="true">
          <svg viewBox="0 0 64 64" width="64" height="64" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="28" cy="27" r="14" stroke="#FFFFFF" stroke-width="7"/>
            <path d="m39 38 13 13" stroke="#3DDC97" stroke-width="8" stroke-linecap="round"/>
            <circle cx="28" cy="27" r="5" fill="#3DDC97"/>
          </svg>
        </span>
      </div>

      <div class="pf-intro__brand">
        <span class="pf-intro__word"><b>PRO</b> FINDER</span>
      </div>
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

  wrap.addEventListener('click', dismiss, { once: true });

  requestAnimationFrame(() => wrap.classList.add('is-running'));
  window.setTimeout(dismiss, 3150);
}
