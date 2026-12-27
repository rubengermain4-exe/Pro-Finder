// Palette de commandes / Recherche rapide accessible partout via Ctrl+K / Cmd+K.
import { html } from '../lib/html.js';
import { icon } from './icons.js';
import { buildQuery } from '../lib/router.js';

const QUICK_METIERS = [
  ['Plombier', 'wrench'],
  ['Électricien', 'zap'],
  ['Frigoriste', 'snowflake'],
  ['Mécanicien', 'car'],
  ['Nounou', 'baby'],
  ['Nettoyage', 'spray'],
  ['Informatique', 'laptop'],
  ['Peintre', 'paintbrush'],
];

const QUICK_LINKS = [
  { href: '/annuaire', label: 'Parcourir tout l’annuaire', meta: 'Métiers & localités', ic: 'grid' },
  { href: '/annuaire?kind=entreprise', label: 'Entreprises locales', meta: 'Structures & agences', ic: 'home' },
  { href: '/inscription?role=professionnel', label: 'Inscrire mon activité', meta: 'Devenir visible', ic: 'plus' },
  { href: '/contact', label: 'Contacter l’équipe', meta: 'Support & questions', ic: 'mail' },
];

let overlayEl = null;

export function closeCommandPalette() {
  if (!overlayEl) return;
  overlayEl.classList.remove('is-open');
  const el = overlayEl;
  overlayEl = null;
  window.setTimeout(() => el.remove(), 190);
}

export function openCommandPalette(navigate) {
  if (overlayEl) {
    closeCommandPalette();
    return;
  }

  const wrap = document.createElement('div');
  wrap.className = 'cmdk-backdrop';
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-modal', 'true');
  wrap.setAttribute('aria-label', 'Recherche rapide Pro Finder');

  wrap.innerHTML = html`
    <div class="cmdk">
      <form class="cmdk__form" id="cmdk-form" role="search">
        <span class="cmdk__icon">${icon('search', 19)}</span>
        <input class="cmdk__input" id="cmdk-input" type="search" placeholder="Chercher un métier, une ville ou une page…" autocomplete="off" maxlength="80" />
        <button class="cmdk__esc" type="button" data-cmdk-close aria-label="Fermer">Échap</button>
      </form>
      <div class="cmdk__body">
        <div class="cmdk__group">
          <p class="cmdk__label">Métiers populaires au Gabon</p>
          <div class="cmdk__chips">
            ${QUICK_METIERS.map(([name, ic]) => html`
              <a class="cmdk__chip" href="/annuaire${buildQuery({ q: name })}" data-cmdk-link>
                ${icon(ic, 15)} <span>${name}</span>
              </a>
            `)}
          </div>
        </div>
        <div class="cmdk__group">
          <p class="cmdk__label">Accès direct</p>
          <div class="cmdk__list">
            ${QUICK_LINKS.map((item) => html`
              <a class="cmdk__item" href="${item.href}" data-cmdk-link>
                <span class="cmdk__item-icon">${icon(item.ic, 17)}</span>
                <span class="cmdk__item-copy"><strong>${item.label}</strong><small>${item.meta}</small></span>
                <span class="cmdk__item-arrow">${icon('arrowRight', 15)}</span>
              </a>
            `)}
          </div>
        </div>
      </div>
      <footer class="cmdk__foot">
        <span><kbd>↵</kbd> Rechercher</span>
        <span><kbd>Échap</kbd> Fermer</span>
      </footer>
    </div>
  `.toString();

  document.body.appendChild(wrap);
  overlayEl = wrap;
  requestAnimationFrame(() => wrap.classList.add('is-open'));

  const input = wrap.querySelector('#cmdk-input');
  input?.focus();

  const go = (path) => {
    closeCommandPalette();
    navigate(path);
  };

  wrap.querySelector('#cmdk-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value.trim();
    go(q ? `/annuaire${buildQuery({ q })}` : '/annuaire');
  });

  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.closest('[data-cmdk-close]')) {
      closeCommandPalette();
      return;
    }
    const link = e.target.closest('[data-cmdk-link]');
    if (link) {
      e.preventDefault();
      go(link.getAttribute('href'));
    }
  });
}

/** Branche le raccourci clavier Ctrl+K / Cmd+K et Échap. */
export function initCommandPaletteShortcut(navigate) {
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openCommandPalette(navigate);
    } else if (e.key === 'Escape' && overlayEl) {
      e.preventDefault();
      closeCommandPalette();
    }
  });
}
