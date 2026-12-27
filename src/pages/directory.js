import { html, setHtml } from '../lib/html.js';
import { icon } from '../components/icons.js';
import { businessGrid } from '../components/businessCard.js';
import { options, pagination, mountLocationPicker } from '../components/ui.js';
import { locationChain, getCategories, getLocations, searchBusinesses, getAds } from '../services/catalog.js';
import { isConfigured } from '../lib/supabase.js';
import { buildQuery } from '../lib/router.js';
import { debounce, on } from '../lib/dom.js';
import { config } from '../config.js';
import { safeUrl } from '../lib/format.js';

const SORTS = [
  { value: 'relevance', label: 'Pertinence' },
  { value: 'popular', label: 'Les plus consultés' },
  { value: 'rating', label: 'Les mieux notés' },
  { value: 'recent', label: 'Les plus récents' },
];

const QUICK_TRADES = [
  { label: 'Plombier', icon: 'wrench' },
  { label: 'Électricien', icon: 'zap' },
  { label: 'Frigoriste', icon: 'snowflake' },
  { label: 'Mécanicien', icon: 'car' },
  { label: 'Nounou', icon: 'baby' },
  { label: 'Informatique', icon: 'laptop' },
  { label: 'Nettoyage', icon: 'spray' },
];

const QUICK_CITIES = ['Libreville', 'Port-Gentil', 'Franceville', 'Oyem', 'Moanda'];

const safe = (promise, fallback) => promise.catch((err) => {
  console.error(err);
  return fallback;
});

export async function render({ root, query, navigate }) {
  const [cats, locs, ads] = isConfigured
    ? await Promise.all([
        safe(getCategories(), []),
        safe(getLocations(), []),
        safe(getAds('directory_top'), []),
      ])
    : [[], [], []];

  const tops = cats.filter((c) => !c.parent_id);
  const parentOf = (id) => cats.find((c) => c.id === id)?.parent_id || null;

  const st = {
    q: query.q || '',
    cat: query.cat || '',
    loc: query.loc || '',
    kind: query.kind || '',
    sort: query.sort || 'relevance',
    page: Math.max(1, Number(query.page) || 1),
  };

  const isEntreprise = st.kind === 'entreprise';
  let catParent = st.cat ? (parentOf(st.cat) || st.cat) : '';
  let catChild = st.cat && parentOf(st.cat) ? st.cat : '';
  const ad = ads[0];

  const kidsOf = (id) => cats.filter((c) => c.parent_id === id);
  const childSelect = () => {
    const kids = catParent ? kidsOf(catParent) : [];
    return kids.length
      ? html`<div class="field"><label for="f-child">Spécialité</label><select class="select" id="f-child" name="child"><option value="">Toutes</option>${options(kids.map((k) => ({ value: k.id, label: k.name })), catChild)}</select></div>`
      : '';
  };

  setHtml(root, html`
    <section class="pf-subhero ${isEntreprise ? 'pf-subhero--biz' : ''}" aria-labelledby="dir-title">
      <div class="pf-aurora" aria-hidden="true"><span></span><span></span><span></span></div>
      <div class="pf-hero__grid-bg" aria-hidden="true"></div>
      <div class="container pf-subhero__inner">
        <div class="pf-subhero__copy" data-reveal>
          <p class="pf-eyebrow">
            <span class="pf-eyebrow__dot" aria-hidden="true"></span>
            ${isEntreprise ? 'Structures & agences au Gabon' : 'Annuaire officiel · 9 provinces'}
          </p>
          <h1 id="dir-title">
            ${isEntreprise
              ? html`Les <span>entreprises</span> près de vous.`
              : html`Trouvez le <span>bon professionnel</span>.`}
          </h1>
          <p class="pf-subhero__lead">
            ${isEntreprise
              ? 'Découvrez les sociétés, ateliers et agences locales vérifiés, prêts à répondre à vos besoins particuliers ou professionnels.'
              : 'Filtrez par métier, spécialité et localité — de la province jusqu’au quartier — puis contactez directement sans commission.'}
          </p>
        </div>

        <div class="pf-seg-tabs" role="tablist" aria-label="Type de profil" data-reveal data-reveal-delay="80">
          <a class="pf-seg-tab ${!st.kind ? 'is-active' : ''}" href="/annuaire${buildQuery({ q: st.q, cat: st.cat, loc: st.loc })}" role="tab" aria-selected="${!st.kind ? 'true' : 'false'}">
            ${icon('grid', 16)} Tous
          </a>
          <a class="pf-seg-tab ${st.kind === 'independant' ? 'is-active' : ''}" href="/annuaire${buildQuery({ q: st.q, cat: st.cat, loc: st.loc, kind: 'independant' })}" role="tab" aria-selected="${st.kind === 'independant' ? 'true' : 'false'}">
            ${icon('user', 16)} Indépendants
          </a>
          <a class="pf-seg-tab ${isEntreprise ? 'is-active' : ''}" href="/annuaire${buildQuery({ q: st.q, cat: st.cat, loc: st.loc, kind: 'entreprise' })}" role="tab" aria-selected="${isEntreprise ? 'true' : 'false'}">
            ${icon('home', 16)} Entreprises
          </a>
        </div>
      </div>
    </section>

    <div class="container pf-section" style="padding-top:clamp(28px, 4vw, 44px)">
      ${ad ? html`<a class="ad-banner" style="margin-bottom:24px" href="${safeUrl(ad.link_url)}" target="_blank" rel="sponsored noopener noreferrer"><span class="badge badge--sponsor">Sponsorisé</span><img src="${ad.image_url}" alt="${ad.title}" loading="lazy" /></a>` : ''}

      <div class="pf-quick-strip" data-reveal>
        <span class="pf-quick-strip__label">${icon('search', 14)} Raccourcis</span>
        ${QUICK_TRADES.map((t) => html`
          <a class="pf-quick-chip ${st.q.toLowerCase() === t.label.toLowerCase() ? 'is-active' : ''}" href="/annuaire${buildQuery({ q: t.label, kind: st.kind })}">
            ${icon(t.icon, 14)} ${t.label}
          </a>
        `)}
        ${QUICK_CITIES.slice(0, 3).map((city) => html`
          <a class="pf-quick-chip pf-quick-chip--city ${st.q.toLowerCase() === city.toLowerCase() ? 'is-active' : ''}" href="/annuaire${buildQuery({ q: city, kind: st.kind })}">
            ${icon('mapPin', 13)} ${city}
          </a>
        `)}
      </div>

      <div class="pf-dir-layout">
        <aside class="pf-dir-sidebar" aria-label="Filtres de recherche" data-spotlight data-reveal>
          <div class="pf-dir-sidebar__head">
            <h2>${icon('settings', 17)} Filtres</h2>
            <button class="btn btn--ghost btn--sm filters__toggle" type="button" id="f-toggle" aria-expanded="false">${icon('search', 15)} Afficher</button>
          </div>
          <form id="filters" class="filters__body" data-collapsed="true" style="margin-top:16px" novalidate>
            <div class="field">
              <label for="f-q">Mot-clé</label>
              <input class="input" id="f-q" name="q" type="search" value="${st.q}" maxlength="80" placeholder="Ex. climatiseur, nounou…" />
            </div>
            <div class="field">
              <label for="f-kind">Type de structure</label>
              <select class="select" id="f-kind" name="kind">${options([{ value: 'independant', label: 'Indépendants' }, { value: 'entreprise', label: 'Entreprises' }], st.kind, 'Tous')}</select>
            </div>
            <div class="field">
              <label for="f-parent">Catégorie</label>
              <select class="select" id="f-parent" name="parent">${options(tops.map((c) => ({ value: c.id, label: c.name })), catParent, 'Toutes les catégories')}</select>
            </div>
            <div id="child-slot">${childSelect()}</div>
            <div id="loc-picker"></div>
            <div class="field">
              <label for="f-sort">Trier par</label>
              <select class="select" id="f-sort" name="sort">${options(SORTS, st.sort)}</select>
            </div>
            <div class="pf-dir-sidebar__actions">
              <button class="pf-search__btn" style="width:100%" type="submit" data-magnetic="0.14">Rechercher ${icon('arrowRight', 16)}</button>
              <button class="btn btn--ghost btn--block" type="button" id="f-reset">Réinitialiser</button>
            </div>
          </form>
        </aside>

        <section aria-label="Résultats">
          <div id="active-filters" class="active-filters"></div>
          <div id="results" aria-live="polite"></div>
        </section>
      </div>
    </div>
  `);

  const form = root.querySelector('#filters');
  const results = root.querySelector('#results');
  let token = 0;

  const picker = mountLocationPicker(root.querySelector('#loc-picker'), {
    locations: locs,
    value: st.loc,
    idPrefix: 'dir-loc',
    onChange: (id) => { st.loc = id; st.page = 1; load(); },
  });

  const SORT_LABEL = Object.fromEntries(SORTS.map((o) => [o.value, o.label]));
  function drawActive() {
    const items = [];
    if (st.q) items.push(['q', `« ${st.q} »`]);
    if (st.cat) items.push(['cat', cats.find((c) => c.id === st.cat)?.name || 'Catégorie']);
    if (st.loc) items.push(['loc', locationChain(locs, st.loc).map((l) => l.name).reverse().join(', ') || 'Localité']);
    if (st.kind) items.push(['kind', st.kind === 'entreprise' ? 'Entreprises' : 'Indépendants']);
    if (st.sort && st.sort !== 'relevance') items.push(['sort', `Tri : ${SORT_LABEL[st.sort] || st.sort}`]);
    setHtml(
      root.querySelector('#active-filters'),
      items.length
        ? html`${items.map(([k, label]) => html`<button type="button" class="filter-chip" data-clear="${k}" aria-label="Retirer le filtre : ${label}">${label} ${icon('x', 14)}</button>`)}<button type="button" class="link-btn small" data-clear="all">Tout effacer</button>`
        : '',
    );
  }

  function renderEmpty() {
    const title = !isConfigured
      ? (isEntreprise ? 'Les entreprises apparaîtront ici' : 'Les fiches réelles apparaîtront ici')
      : (isEntreprise ? 'Aucune entreprise trouvée' : 'Aucun professionnel trouvé');
    const text = !isConfigured
      ? 'Aucun profil fictif n’est affiché. Connectez Supabase pour charger les fiches réelles validées au Gabon.'
      : 'Essayez avec moins de filtres, une autre localité ou un mot-clé plus général.';
    return html`
      <div class="pf-empty-lux" data-spotlight>
        <div class="pf-empty-lux__icon">${icon(isEntreprise ? 'home' : 'search', 28)}</div>
        <h3>${title}</h3>
        <p>${text}</p>
        <div class="pf-empty-lux__actions">
          ${st.q || st.cat || st.loc || st.kind
            ? html`<button class="btn btn--ghost" type="button" data-action="reset">Réinitialiser les filtres</button>`
            : ''}
          <a class="pf-cta__btn" href="/inscription?role=professionnel" data-magnetic="0.14">
            ${isEntreprise ? 'Inscrire mon entreprise' : 'Présenter mon activité'} ${icon('arrowRight', 16)}
          </a>
        </div>
      </div>`;
  }

  async function load() {
    const my = ++token;
    st.cat = catChild || catParent || '';
    drawActive();
    window.history.replaceState({}, '', `/annuaire${buildQuery({ q: st.q, cat: st.cat, loc: st.loc, kind: st.kind, sort: st.sort === 'relevance' ? '' : st.sort, page: st.page > 1 ? st.page : '' })}`);

    if (!isConfigured) {
      setHtml(results, renderEmpty());
      return;
    }

    setHtml(results, html`<div class="biz-grid">${[1, 2, 3, 4, 5, 6].map(() => html`<div class="skeleton"></div>`)}</div>`);
    try {
      const { rows, total } = await searchBusinesses(st);
      if (my !== token) return;
      setHtml(
        results,
        rows.length
          ? html`
            <div class="pf-results-bar">
              <span class="pf-results-count">${total} résultat${total > 1 ? 's' : ''}</span>
            </div>
            ${businessGrid(rows)}
            ${pagination({ page: st.page, total, size: config.pageSize })}`
          : renderEmpty(),
      );
    } catch (err) {
      if (my !== token) return;
      console.error(err);
      setHtml(results, html`<div class="alert alert--bad" role="alert">La recherche a échoué. Vérifiez votre connexion puis réessayez.</div>`);
    }
  }

  const readForm = () => {
    st.q = form.q.value.trim();
    st.kind = form.kind.value;
    st.sort = form.sort.value;
    st.page = 1;
  };
  form.addEventListener('submit', (e) => { e.preventDefault(); readForm(); load(); });
  form.q.addEventListener('input', debounce(() => { readForm(); load(); }, 450));
  form.addEventListener('change', (e) => {
    if (e.target.name === 'parent') {
      catParent = e.target.value;
      catChild = '';
      setHtml(root.querySelector('#child-slot'), childSelect());
    } else if (e.target.name === 'child') {
      catChild = e.target.value;
    } else if (e.target.name === 'q') return;
    if (e.target.name && !e.target.closest('#loc-picker')) { readForm(); load(); }
  });

  const reset = () => {
    Object.assign(st, { q: '', cat: '', loc: '', kind: '', sort: 'relevance', page: 1 });
    catParent = '';
    catChild = '';
    navigate('/annuaire');
  };
  root.querySelector('#f-reset').addEventListener('click', reset);
  root.querySelector('#f-toggle').addEventListener('click', (e) => {
    const body = root.querySelector('#filters');
    const collapsed = body.dataset.collapsed === 'true';
    body.dataset.collapsed = String(!collapsed);
    e.currentTarget.setAttribute('aria-expanded', String(collapsed));
    e.currentTarget.lastChild.textContent = collapsed ? ' Masquer' : ' Afficher';
  });

  const off1 = on(results, 'click', '[data-page]', (e, el) => {
    st.page = Number(el.dataset.page);
    load();
    document.querySelector('.pf-dir-sidebar')?.scrollIntoView({ behavior: 'smooth' });
  });
  const off2 = on(results, 'click', '[data-action="reset"]', reset);
  const off3 = on(root.querySelector('#active-filters'), 'click', '[data-clear]', (e, el) => {
    const k = el.dataset.clear;
    if (k === 'all') { reset(); return; }
    const next = { q: st.q, cat: st.cat, loc: st.loc, kind: st.kind, sort: st.sort === 'relevance' ? '' : st.sort };
    next[k] = '';
    navigate(`/annuaire${buildQuery(next)}`);
  });

  load();
  void picker;
  return () => { off1(); off2(); off3(); token += 1; };
}
