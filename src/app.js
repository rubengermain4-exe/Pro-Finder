import { routes } from './routes.js';
import { matchRoute, parseQuery, checkGuard, safeInternalPath } from './lib/router.js';
import { html, setHtml } from './lib/html.js';
import { getAuth, subscribe, signOut } from './state/auth.js';
import { renderHeader, renderFooter } from './components/shell.js';
import { loader, errorState, emptyState } from './components/ui.js';
import { unreadTotal, subscribeToInbox } from './services/messaging.js';
import { unreadNotifications } from './services/account.js';
import { toastError, friendlyError } from './lib/toast.js';
import { resetSeo, setSeo, setNoIndex } from './lib/seo.js';
import { initScrollProgress, initStickyHeader, observeReveals, bindSpotlightCards, bindMagneticButtons, runPageEnter } from './lib/motion.js';
import { playIntro } from './lib/intro.js';
import { openCommandPalette, initCommandPaletteShortcut } from './components/commandPalette.js';

let headerEl; let viewEl; let footerEl;
let renderToken = 0;
let cleanup = null;
let stopMotion = null;
let counts = { unread: 0, notifications: 0 };
let stopInbox = null;

export function navigate(path, { replace = false } = {}) {
  const target = safeInternalPath(path, '/');
  if (target === window.location.pathname + window.location.search) { route(); return; }
  window.history[replace ? 'replaceState' : 'pushState']({}, '', target);
  route();
}

function drawHeader() {
  setHtml(headerEl, renderHeader({ auth: getAuth(), path: window.location.pathname, ...counts }));
}

async function refreshCounts() {
  if (!getAuth().user) { counts = { unread: 0, notifications: 0 }; drawHeader(); return; }
  const [unread, notifications] = await Promise.all([unreadTotal(), unreadNotifications().catch(() => 0)]);
  counts = { unread, notifications };
  drawHeader();
}
export { refreshCounts };

async function route() {
  const token = ++renderToken;
  resetSeo();
  if (cleanup) { try { cleanup(); } catch { /* ignore */ } cleanup = null; }
  if (stopMotion) { try { stopMotion(); } catch { /* ignore */ } stopMotion = null; }

  const url = new URL(window.location.href);
  const match = matchRoute(routes, url.pathname);
  drawHeader();
  footerEl.hidden = false;

  if (!match) {
    document.title = 'Page introuvable · Pro Finder';
    setHtml(viewEl, html`<div class="container section center">${emptyState('Page introuvable', "L'adresse demandée n'existe pas ou a été déplacée.", html`<p><a class="btn" href="/">Retour à l'accueil</a></p>`)}</div>`);
    return;
  }

  const { route: r, params } = match;
  const auth = getAuth();
  const guard = checkGuard(r.guard, auth.user, auth.profile);
  if (!guard.ok) {
    if (guard.reason === 'login') { navigate(`/connexion?next=${encodeURIComponent(url.pathname + url.search)}`, { replace: true }); return; }
    document.title = 'Accès refusé · Pro Finder';
    const text = guard.reason === 'suspended' ? 'Votre compte est suspendu. Contactez-nous pour plus d\'informations.' : "Vous n'avez pas accès à cette page avec votre type de compte.";
    setHtml(viewEl, html`<div class="container section center">${emptyState('Accès refusé', text, html`<p><a class="btn" href="/">Retour à l'accueil</a></p>`)}</div>`);
    return;
  }

  document.title = `${r.title} · Pro Finder`;
  if (r.noindex) setNoIndex(true);
  else if (r.description) setSeo({ title: `${r.title} · Pro Finder`, description: r.description, url: `${window.location.origin}${url.pathname}` });
  // N'affiche le spinner que si le chargement dépasse 140 ms (navigation locale instantanée)
  const loaderTimer = window.setTimeout(() => {
    if (token === renderToken) setHtml(viewEl, loader());
  }, 140);
  try {
    const mod = await r.load();
    window.clearTimeout(loaderTimer);
    if (token !== renderToken) return;
    const ctx = { root: viewEl, params, query: parseQuery(url.search), route: r, navigate, auth };
    const result = await mod.render(ctx);
    if (token !== renderToken) { if (typeof result === 'function') result(); return; }
    cleanup = typeof result === 'function' ? result : null;
    if (!url.hash) window.scrollTo({ top: 0, behavior: 'instant' });
    runPageEnter(viewEl);
    const stopReveal = observeReveals(viewEl);
    const stopMag = bindMagneticButtons(viewEl);
    stopMotion = () => { stopReveal(); stopMag(); };
    drawHeader();
  } catch (err) {
    window.clearTimeout(loaderTimer);
    if (token !== renderToken) return;
    console.error(err);
    setHtml(viewEl, errorState(friendlyError(err)));
  }
}

function onGlobalClick(e) {
  const a = e.target.closest('a[href]');
  if (a && !a.target && !a.hasAttribute('download') && !e.defaultPrevented && e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) {
    const href = a.getAttribute('href');
    if (href.startsWith('/') && !href.startsWith('//')) {
      e.preventDefault();
      if (href.includes('#') && !href.split('#')[0]) return;
      navigate(href);
      return;
    }
  }
  const nav = document.getElementById('main-nav');
  const menu = e.target.closest('[data-action]');
  const action = menu?.dataset.action;
  if (action === 'toggle-nav') {
    const open = nav.dataset.open !== 'true';
    nav.dataset.open = String(open);
    menu.setAttribute('aria-expanded', String(open));
  } else if (action === 'open-cmdk') {
    openCommandPalette(navigate);
  } else if (action === 'toggle-theme') {
    const night = document.documentElement.dataset.theme !== 'night';
    if (night) document.documentElement.dataset.theme = 'night';
    else delete document.documentElement.dataset.theme;
    menu.setAttribute('aria-checked', String(night));
    document.querySelector('meta[name="theme-color"]').content = night ? '#0A1020' : '#0B1640';
    try { localStorage.setItem('pf-theme', night ? 'night' : 'day'); } catch { /* stockage bloqué */ }
  } else if (action === 'toggle-user') {
    const wrap = menu.closest('.user-menu');
    const open = wrap.dataset.open !== 'true';
    wrap.dataset.open = String(open);
    menu.setAttribute('aria-expanded', String(open));
  } else if (action === 'logout') {
    signOut().then(() => navigate('/', { replace: true })).catch((err) => toastError(friendlyError(err)));
  } else if (!e.target.closest('.user-menu')) {
    document.querySelectorAll('.user-menu[data-open="true"]').forEach((m) => { m.dataset.open = 'false'; });
  }
  if (a && nav) nav.dataset.open = 'false';
}

export function startApp(root) {
  root.innerHTML = '<div id="site-header"></div><main id="view" tabindex="-1"></main><div id="site-footer"></div>';
  headerEl = root.querySelector('#site-header');
  viewEl = root.querySelector('#view');
  footerEl = root.querySelector('#site-footer');
  setHtml(footerEl, renderFooter());

  const toTop = document.createElement('button');
  toTop.type = 'button'; toTop.className = 'to-top'; toTop.hidden = true; toTop.setAttribute('aria-label', 'Remonter en haut de la page');
  toTop.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  document.body.append(toTop);
  window.addEventListener('scroll', () => { toTop.hidden = window.scrollY < 700; }, { passive: true });

  document.addEventListener('click', onGlobalClick);
  // Précharge le module de route dès le survol d'un lien interne (navigation instantanée)
  const prefetched = new Set();
  document.addEventListener('pointerover', (e) => {
    const a = e.target.closest?.('a[href]');
    if (!a) return;
    const href = a.getAttribute('href');
    if (!href || !href.startsWith('/') || href.startsWith('//')) return;
    const path = href.split('?')[0].split('#')[0];
    if (prefetched.has(path)) return;
    const m = matchRoute(routes, path);
    if (m) { prefetched.add(path); m.route.load().catch(() => {}); }
  }, { passive: true });
  window.addEventListener('popstate', route);
  window.addEventListener('pf:navigate', (e) => navigate(e.detail));

  initScrollProgress();
  initStickyHeader();
  initCommandPaletteShortcut(navigate);
  bindSpotlightCards(document);
  playIntro();

  let lastUserId = getAuth().user?.id || null;
  subscribe((auth) => {
    const id = auth.user?.id || null;
    if (id === lastUserId) return;
    lastUserId = id;
    if (stopInbox) { stopInbox(); stopInbox = null; }
    if (id) stopInbox = subscribeToInbox(() => refreshCounts());
    refreshCounts();
    const guarded = matchRoute(routes, window.location.pathname)?.route.guard;
    if (guarded || ['/connexion', '/inscription'].includes(window.location.pathname)) route();
  });
  if (lastUserId) { stopInbox = subscribeToInbox(() => refreshCounts()); refreshCounts(); }
  route();
}
