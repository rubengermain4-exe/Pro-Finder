// Moteur de motion design léger (GPU-first, respecte prefers-reduced-motion).
// Aucune dépendance externe, compatible CSP stricte.

const prefersReduced = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

let scrollBarEl = null;
let scrollRaf = 0;

/** Initialise la barre de progression de lecture en haut de la fenêtre. */
export function initScrollProgress() {
  if (scrollBarEl || typeof document === 'undefined') return;
  scrollBarEl = document.createElement('div');
  scrollBarEl.className = 'scroll-progress';
  scrollBarEl.setAttribute('aria-hidden', 'true');
  document.body.prepend(scrollBarEl);

  const update = () => {
    scrollRaf = 0;
    const h = document.documentElement.scrollHeight - window.innerHeight;
    const pct = h > 0 ? Math.min(1, Math.max(0, window.scrollY / h)) : 0;
    scrollBarEl.style.transform = `scaleX(${pct.toFixed(4)})`;
  };
  window.addEventListener(
    'scroll',
    () => {
      if (!scrollRaf) scrollRaf = requestAnimationFrame(update);
    },
    { passive: true },
  );
  update();
}

/** Révèle progressivement les éléments [data-reveal] au défilement. */
export function observeReveals(container = document) {
  const nodes = [...container.querySelectorAll('[data-reveal]')];
  if (!nodes.length) return () => {};

  if (prefersReduced() || typeof IntersectionObserver === 'undefined') {
    nodes.forEach((el) => el.classList.add('is-revealed'));
    return () => {};
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        const delay = el.dataset.revealDelay || '0';
        if (delay !== '0') el.style.transitionDelay = `${delay}ms`;
        el.classList.add('is-revealed');
        io.unobserve(el);
      }
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
  );

  for (const el of nodes) {
    // Évite que les éléments déjà visibles au chargement restent invisibles
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96) {
      const delay = el.dataset.revealDelay || '0';
      if (delay !== '0') el.style.transitionDelay = `${delay}ms`;
      requestAnimationFrame(() => el.classList.add('is-revealed'));
    } else {
      io.observe(el);
    }
  }

  return () => io.disconnect();
}

/** Effet projecteur radial (spotlight) qui suit le curseur sur les cartes. */
export function bindSpotlightCards(container = document) {
  if (prefersReduced() || typeof window === 'undefined') return () => {};
  if (!window.matchMedia?.('(pointer: fine)').matches) return () => {};

  let active = null;
  let raf = 0;
  let lastX = 0;
  let lastY = 0;

  const paint = () => {
    raf = 0;
    if (!active) return;
    const rect = active.getBoundingClientRect();
    active.style.setProperty('--mx', `${(lastX - rect.left).toFixed(1)}px`);
    active.style.setProperty('--my', `${(lastY - rect.top).toFixed(1)}px`);
  };

  const onMove = (e) => {
    const card = e.target.closest?.('[data-spotlight]');
    if (!card) {
      if (active) { active.removeAttribute('data-spot-active'); active = null; }
      return;
    }
    if (active !== card) {
      active?.removeAttribute('data-spot-active');
      active = card;
      active.setAttribute('data-spot-active', 'true');
    }
    lastX = e.clientX;
    lastY = e.clientY;
    if (!raf) raf = requestAnimationFrame(paint);
  };

  const onLeave = () => {
    active?.removeAttribute('data-spot-active');
    active = null;
  };

  container.addEventListener('pointermove', onMove, { passive: true });
  container.addEventListener('pointerleave', onLeave, { passive: true });

  return () => {
    container.removeEventListener('pointermove', onMove);
    container.removeEventListener('pointerleave', onLeave);
    if (raf) cancelAnimationFrame(raf);
  };
}

/** Effet magnétique subtil sur les boutons principaux [data-magnetic]. */
export function bindMagneticButtons(container = document) {
  if (prefersReduced() || typeof window === 'undefined') return () => {};
  if (!window.matchMedia?.('(pointer: fine)').matches) return () => {};

  const handlers = [];
  for (const btn of container.querySelectorAll('[data-magnetic]')) {
    const strength = Number(btn.dataset.magnetic) || 0.22;
    const onMove = (e) => {
      const r = btn.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) * strength;
      const dy = (e.clientY - (r.top + r.height / 2)) * strength;
      btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    };
    const onLeave = () => {
      btn.style.transform = '';
    };
    btn.addEventListener('pointermove', onMove, { passive: true });
    btn.addEventListener('pointerleave', onLeave, { passive: true });
    handlers.push(() => {
      btn.removeEventListener('pointermove', onMove);
      btn.removeEventListener('pointerleave', onLeave);
    });
  }
  return () => handlers.forEach((fn) => fn());
}

/** Effet parallaxe / tilt 3D fluide sur la vitrine du hero. */
export function bindHeroTilt(container) {
  if (!container || prefersReduced()) return () => {};
  if (!window.matchMedia?.('(pointer: fine)').matches) return () => {};

  const frame = container.querySelector('[data-tilt]');
  if (!frame) return () => {};

  let raf = 0;
  let tx = 0;
  let ty = 0;

  const apply = () => {
    raf = 0;
    frame.style.setProperty('--rx', `${ty.toFixed(2)}deg`);
    frame.style.setProperty('--ry', `${tx.toFixed(2)}deg`);
    frame.style.setProperty('--px', `${(tx * 2.2).toFixed(1)}px`);
    frame.style.setProperty('--py', `${(-ty * 2.2).toFixed(1)}px`);
  };

  const onMove = (e) => {
    const r = container.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width - 0.5;
    const ny = (e.clientY - r.top) / r.height - 0.5;
    tx = nx * 8;
    ty = -ny * 7;
    if (!raf) raf = requestAnimationFrame(apply);
  };

  const onLeave = () => {
    tx = 0;
    ty = 0;
    if (!raf) raf = requestAnimationFrame(apply);
  };

  container.addEventListener('pointermove', onMove, { passive: true });
  container.addEventListener('pointerleave', onLeave, { passive: true });
  return () => {
    container.removeEventListener('pointermove', onMove);
    container.removeEventListener('pointerleave', onLeave);
    if (raf) cancelAnimationFrame(raf);
  };
}

/** Rotation animée d'un mot clé (métier) dans le titre principal. */
export function startWordRotator(el, words, intervalMs = 2600) {
  if (!el || !words?.length || prefersReduced()) return () => {};
  let idx = 0;
  const id = window.setInterval(() => {
    el.classList.add('is-swapping');
    window.setTimeout(() => {
      idx = (idx + 1) % words.length;
      el.textContent = words[idx];
      el.classList.remove('is-swapping');
    }, 240);
  }, intervalMs);
  return () => window.clearInterval(id);
}

/** Déclenche l'animation d'entrée de page (plus View Transitions API si disponible). */
export function runPageEnter(el) {
  if (!el || prefersReduced()) return;
  el.classList.remove('page-enter');
  // Force reflow pour relancer la transition CSS proprement
  void el.offsetWidth;
  el.classList.add('page-enter');
}

/** Initialise l'effet d'en-tête sticky (ombre + flou au scroll). */
export function initStickyHeader() {
  if (typeof window === 'undefined') return;
  let raf = 0;
  const update = () => {
    raf = 0;
    const header = document.querySelector('.site-header');
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 18);
  };
  window.addEventListener(
    'scroll',
    () => {
      if (!raf) raf = requestAnimationFrame(update);
    },
    { passive: true },
  );
  update();
}
