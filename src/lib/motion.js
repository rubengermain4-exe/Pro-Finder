// Moteur de motion design ultra-fluide (0 layout thrash, GPU-first, respecte prefers-reduced-motion).
// Aucune dépendance externe, compatible CSP stricte.

const prefersReduced = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

let scrollBarEl = null;
let scrollRaf = 0;
let cachedMaxScroll = 0;

function measureMaxScroll() {
  cachedMaxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
}

/** Initialise la barre de progression de lecture (hauteur mise en cache = 0 reflow au scroll). */
export function initScrollProgress() {
  if (scrollBarEl || typeof document === 'undefined') return;
  scrollBarEl = document.createElement('div');
  scrollBarEl.className = 'scroll-progress';
  scrollBarEl.setAttribute('aria-hidden', 'true');
  document.body.prepend(scrollBarEl);

  measureMaxScroll();
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(measureMaxScroll).observe(document.body);
  }
  window.addEventListener('resize', measureMaxScroll, { passive: true });

  const update = () => {
    scrollRaf = 0;
    const pct = cachedMaxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / cachedMaxScroll)) : 0;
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

  const vh = window.innerHeight * 0.98;
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        const delay = Number(el.dataset.revealDelay) || 0;
        if (delay > 0) el.style.transitionDelay = `${Math.min(delay, 180)}ms`;
        el.classList.add('is-revealed');
        io.unobserve(el);
      }
    },
    { threshold: 0.08, rootMargin: '0px 0px -24px 0px' },
  );

  for (const el of nodes) {
    const rect = el.getBoundingClientRect();
    if (rect.top < vh) {
      el.classList.add('is-revealed');
    } else {
      io.observe(el);
    }
  }

  return () => io.disconnect();
}

/** Effet projecteur radial (DOMRect mis en cache par carte = 0 layout thrash). */
export function bindSpotlightCards(container = document) {
  if (prefersReduced() || typeof window === 'undefined') return () => {};
  if (!window.matchMedia?.('(pointer: fine)').matches) return () => {};

  let active = null;
  let activeRect = null;
  let raf = 0;
  let lastX = 0;
  let lastY = 0;

  const paint = () => {
    raf = 0;
    if (!active || !activeRect) return;
    active.style.setProperty('--mx', `${(lastX - activeRect.left).toFixed(0)}px`);
    active.style.setProperty('--my', `${(lastY - activeRect.top).toFixed(0)}px`);
  };

  const invalidate = () => {
    if (active) activeRect = active.getBoundingClientRect();
  };

  const onMove = (e) => {
    const card = e.target.closest?.('[data-spotlight]');
    if (!card) {
      if (active) {
        active.removeAttribute('data-spot-active');
        active = null;
        activeRect = null;
      }
      return;
    }
    if (active !== card) {
      active?.removeAttribute('data-spot-active');
      active = card;
      activeRect = card.getBoundingClientRect();
      active.setAttribute('data-spot-active', 'true');
    }
    lastX = e.clientX;
    lastY = e.clientY;
    if (!raf) raf = requestAnimationFrame(paint);
  };

  const onLeave = () => {
    active?.removeAttribute('data-spot-active');
    active = null;
    activeRect = null;
  };

  container.addEventListener('pointermove', onMove, { passive: true });
  container.addEventListener('pointerleave', onLeave, { passive: true });
  window.addEventListener('scroll', invalidate, { passive: true });
  window.addEventListener('resize', invalidate, { passive: true });

  return () => {
    container.removeEventListener('pointermove', onMove);
    container.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('scroll', invalidate);
    window.removeEventListener('resize', invalidate);
    if (raf) cancelAnimationFrame(raf);
  };
}

/** Effet magnétique subtil sur les boutons principaux (DOMRect mis en cache au survol). */
export function bindMagneticButtons(container = document) {
  if (prefersReduced() || typeof window === 'undefined') return () => {};
  if (!window.matchMedia?.('(pointer: fine)').matches) return () => {};

  const handlers = [];
  for (const btn of container.querySelectorAll('[data-magnetic]')) {
    const strength = Number(btn.dataset.magnetic) || 0.18;
    let rect = null;
    let raf = 0;
    let dx = 0;
    let dy = 0;

    const paint = () => {
      raf = 0;
      btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    };
    const onEnter = () => {
      rect = btn.getBoundingClientRect();
    };
    const onMove = (e) => {
      if (!rect) rect = btn.getBoundingClientRect();
      dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
      dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const onLeave = () => {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      rect = null;
      btn.style.transform = '';
    };
    btn.addEventListener('pointerenter', onEnter, { passive: true });
    btn.addEventListener('pointermove', onMove, { passive: true });
    btn.addEventListener('pointerleave', onLeave, { passive: true });
    handlers.push(() => {
      if (raf) cancelAnimationFrame(raf);
      btn.removeEventListener('pointerenter', onEnter);
      btn.removeEventListener('pointermove', onMove);
      btn.removeEventListener('pointerleave', onLeave);
    });
  }
  return () => handlers.forEach((fn) => fn());
}

/** Effet parallaxe fluide sur le hero (DOMRect mis en cache au survol). */
export function bindHeroTilt(container) {
  if (!container || prefersReduced()) return () => {};
  if (!window.matchMedia?.('(pointer: fine)').matches) return () => {};

  const frame = container.querySelector('[data-tilt]');
  if (!frame) return () => {};

  let rect = null;
  let raf = 0;
  let tx = 0;
  let ty = 0;

  const apply = () => {
    raf = 0;
    frame.style.setProperty('--px', `${(tx * 2).toFixed(1)}px`);
    frame.style.setProperty('--py', `${(-ty * 1.8).toFixed(1)}px`);
  };

  const onEnter = () => { rect = container.getBoundingClientRect(); };
  const onMove = (e) => {
    if (!rect) rect = container.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    tx = nx * 8;
    ty = -ny * 7;
    if (!raf) raf = requestAnimationFrame(apply);
  };

  const onLeave = () => {
    rect = null;
    tx = 0;
    ty = 0;
    if (!raf) raf = requestAnimationFrame(apply);
  };

  const onResize = () => { rect = null; };

  container.addEventListener('pointerenter', onEnter, { passive: true });
  container.addEventListener('pointermove', onMove, { passive: true });
  container.addEventListener('pointerleave', onLeave, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  return () => {
    container.removeEventListener('pointerenter', onEnter);
    container.removeEventListener('pointermove', onMove);
    container.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('resize', onResize);
    if (raf) cancelAnimationFrame(raf);
  };
}

/** Rotation animée d'un mot clé (métier) dans le titre principal. */
export function startWordRotator(el, words, intervalMs = 2600) {
  if (!el || !words?.length || prefersReduced()) return () => {};
  let idx = 0;
  let swapTimer = 0;
  const id = window.setInterval(() => {
    el.classList.add('is-swapping');
    swapTimer = window.setTimeout(() => {
      idx = (idx + 1) % words.length;
      el.textContent = words[idx];
      el.classList.remove('is-swapping');
    }, 200);
  }, intervalMs);
  return () => {
    window.clearInterval(id);
    if (swapTimer) window.clearTimeout(swapTimer);
  };
}

/** Animation d'entrée de page via Web Animations API (0 reflow forcé). */
export function runPageEnter(el) {
  if (!el || prefersReduced() || typeof el.animate !== 'function') return;
  el.animate(
    [
      { opacity: 0, transform: 'translate3d(0, 10px, 0)' },
      { opacity: 1, transform: 'translate3d(0, 0, 0)' },
    ],
    { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  );
}

/** Initialise l'effet d'en-tête sticky (ombre au scroll). */
export function initStickyHeader() {
  if (typeof window === 'undefined') return;
  const header = () => document.querySelector('.site-header');
  let raf = 0;
  let scrolled = false;
  const update = () => {
    raf = 0;
    const next = window.scrollY > 18;
    if (next === scrolled) return;
    scrolled = next;
    header()?.classList.toggle('is-scrolled', next);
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
