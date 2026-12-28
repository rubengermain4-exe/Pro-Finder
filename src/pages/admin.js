import { html, setHtml, raw } from '../lib/html.js';
import { icon, ICON_NAMES } from '../components/icons.js';
import { emptyState, loader, options, badge, businessStatusBadge, confirmDialog, openModal, pagination } from '../components/ui.js';
import * as adm from '../services/admin.js';
import { resetCategories, resetLocations, LEVEL_LABELS } from '../services/catalog.js';
import { supabase } from '../lib/supabase.js';
import { getAuth } from '../state/auth.js';
import { validateImageFile } from '../lib/image.js';
import { formValues, withBusy, on, debounce } from '../lib/dom.js';
import { toastSuccess, toastError, friendlyError } from '../lib/toast.js';
import { formatDate, formatDateTime, initials } from '../lib/format.js';

const SECTIONS = [
  ['', "Vue d'ensemble", 'chart'],
  ['utilisateurs', 'Utilisateurs', 'user'],
  ['professionnels', 'Professionnels', 'tool'],
  ['categories', 'Catégories', 'grid'],
  ['localites', 'Localités', 'pin'],
  ['signalements', 'Signalements', 'flag'],
  ['avis', 'Modération des avis', 'star'],
  ['publicites', 'Publicités', 'image'],
  ['contacts', 'Messages de contact', 'mail'],
  ['journal', "Journal d'audit", 'eye'],
];

const STATUS_LABELS = { open: 'Ouvert', reviewing: 'En cours', resolved: 'Résolu', dismissed: 'Rejeté' };
const REASON_LABELS = { fraude: 'Fraude', contenu_inapproprie: 'Contenu inapproprié', usurpation: 'Usurpation', faux_avis: 'Faux avis', metier_sensible: 'Métier sensible', autre: 'Autre' };
const PLACEMENT_LABELS = { home_banner: "Bannière d'accueil", directory_top: "Haut de l'annuaire" };

const head = (title, subtitle = '', extra = '') => html`
  <header class="adm-head">
    <div>
      <h1>${title}</h1>
      ${subtitle ? html`<p class="adm-head__sub">${subtitle}</p>` : ''}
    </div>
    ${extra ? html`<div class="adm-head__actions">${extra}</div>` : ''}
  </header>`;

const table = (cols, rows) => html`
  <div class="adm-card adm-card--table">
    <div class="adm-table-scroll">
      <table class="adm-table">
        <thead><tr>${cols.map((h) => html`<th>${h}</th>`)}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </div>`;

const statusPill = (label, tone = 'neutral') =>
  html`<span class="adm-pill adm-pill--${tone}"><i aria-hidden="true"></i>${label}</span>`;

const rolePill = (role) => {
  const tone = role === 'admin' ? 'gold' : role === 'professionnel' ? 'mint' : 'neutral';
  return html`<span class="adm-pill adm-pill--${tone}">${role}</span>`;
};

const kpiCard = (value, label, ic, tone = 'mint', href = '') => {
  const body = html`
    <div class="adm-kpi__top">
      <span class="adm-kpi__icon adm-kpi__icon--${tone}">${icon(ic, 19)}</span>
      <span class="adm-kpi__label">${label}</span>
    </div>
    <strong class="adm-kpi__value">${value}</strong>`;
  return href
    ? html`<a class="adm-kpi adm-kpi--link ${tone === 'warn' && Number(value) > 0 ? 'is-alert' : ''}" href="${href}" data-spotlight>${body}</a>`
    : html`<div class="adm-kpi" data-spotlight>${body}</div>`;
};

export async function render({ root, params, navigate }) {
  const section = params.section || '';
  if (!SECTIONS.some(([k]) => k === section)) { navigate('/admin', { replace: true }); return undefined; }
  setHtml(root, html`
    <div class="container adm-shell">
      <aside class="adm-side" aria-label="Administration">
        <div class="adm-side__brand">
          <span class="adm-side__badge">${icon('shieldCheck', 16)}</span>
          <div>
            <strong>Administration</strong>
            <small>Console Pro Finder</small>
          </div>
        </div>
        <nav class="adm-nav">
          ${SECTIONS.map(([k, l, ic]) => html`
            <a href="/admin${k ? `/${k}` : ''}" ${k === section ? html`aria-current="page"` : ''}>
              ${icon(ic, 17)}
              <span>${l}</span>
            </a>`)}
        </nav>
      </aside>
      <section class="adm-main" id="main">${loader()}</section>
    </div>`);
  const main = root.querySelector('#main');
  const offs = [];
  const again = () => navigate(window.location.pathname, { replace: true });
  const guard = (fn) => async (...a) => { try { await fn(...a); } catch (x) { toastError(friendlyError(x)); } };
  const ctx = { main, offs, again, guard };
  const handlers = {
    '': overview,
    utilisateurs: users,
    professionnels: businesses,
    categories,
    localites: locations,
    signalements: reports,
    avis: reviews,
    publicites: ads,
    contacts,
    journal: logs,
  };
  await handlers[section](ctx);
  return () => offs.forEach((f) => f());
}

async function overview({ main }) {
  const o = await adm.overview();
  const b = o.businesses || {};
  const u = o.users || {};
  const totalUsers = Object.values(u).reduce((a, n) => a + n, 0);
  const pending = Number(b.pending || 0);
  const openReports = Number(o.open_reports || 0);
  const unhandledContacts = Number(o.unhandled_contacts || 0);

  setHtml(main, html`
    ${head("Vue d'ensemble", 'Pilotage en temps réel des comptes, fiches et demandes de modération.')}

    ${pending > 0 || openReports > 0 || unhandledContacts > 0 ? html`
      <div class="adm-alerts">
        ${pending > 0 ? html`<a class="adm-alert adm-alert--warn" href="/admin/professionnels">${icon('tool', 16)} <span><strong>${pending}</strong> fiche(s) professionnelle(s) en attente de validation</span> ${icon('arrowRight', 15)}</a>` : ''}
        ${openReports > 0 ? html`<a class="adm-alert adm-alert--danger" href="/admin/signalements">${icon('flag', 16)} <span><strong>${openReports}</strong> signalement(s) ouvert(s) à examiner</span> ${icon('arrowRight', 15)}</a>` : ''}
        ${unhandledContacts > 0 ? html`<a class="adm-alert adm-alert--info" href="/admin/contacts">${icon('mail', 16)} <span><strong>${unhandledContacts}</strong> message(s) de contact non traité(s)</span> ${icon('arrowRight', 15)}</a>` : ''}
      </div>` : ''}

    <div class="adm-kpis">
      ${kpiCard(totalUsers, 'Comptes totaux', 'user', 'mint', '/admin/utilisateurs')}
      ${kpiCard(u.professionnel || 0, 'Professionnels inscrits', 'tool', 'teal', '/admin/professionnels')}
      ${kpiCard(pending, 'Fiches à valider', 'clock', 'warn', '/admin/professionnels')}
      ${kpiCard(o.public_businesses || 0, 'Fiches publiques', 'checkBadge', 'mint', '/admin/professionnels')}
      ${kpiCard(openReports, 'Signalements ouverts', 'flag', 'warn', '/admin/signalements')}
      ${kpiCard(unhandledContacts, 'Contacts non traités', 'mail', 'info', '/admin/contacts')}
      ${kpiCard(o.conversations || 0, 'Conversations actives', 'message', 'neutral')}
    </div>

    <div class="adm-quick-grid">
      <a class="adm-quick-card" href="/admin/professionnels" data-spotlight>
        <span class="adm-quick-card__icon">${icon('checkBadge', 20)}</span>
        <div><strong>Valider les fiches</strong><p>Examinez et approuvez les nouveaux professionnels.</p></div>
        ${icon('arrowRight', 16)}
      </a>
      <a class="adm-quick-card" href="/admin/categories" data-spotlight>
        <span class="adm-quick-card__icon">${icon('grid', 20)}</span>
        <div><strong>Gérer les catégories</strong><p>Ajoutez ou modifiez les métiers et sous-catégories.</p></div>
        ${icon('arrowRight', 16)}
      </a>
      <a class="adm-quick-card" href="/admin/localites" data-spotlight>
        <span class="adm-quick-card__icon">${icon('mapPin', 20)}</span>
        <div><strong>Gérer les localités</strong><p>Structurez provinces, communes, villes et quartiers.</p></div>
        ${icon('arrowRight', 16)}
      </a>
      <a class="adm-quick-card" href="/admin/journal" data-spotlight>
        <span class="adm-quick-card__icon">${icon('eye', 20)}</span>
        <div><strong>Consulter l'audit</strong><p>Historique automatique des actions d'administration.</p></div>
        ${icon('arrowRight', 16)}
      </a>
    </div>`);
}

async function users({ main, offs, guard }) {
  let page = 1;
  let search = '';
  setHtml(main, html`
    ${head('Utilisateurs', 'Gérez les comptes clients, professionnels et administrateurs.', html`<span class="adm-count" id="u-count">—</span>`)}
    <div class="adm-toolbar">
      <div class="adm-search">
        ${icon('search', 16)}
        <label class="sr-only" for="us">Rechercher (nom ou e-mail)</label>
        <input id="us" type="search" placeholder="Rechercher par nom ou e-mail…" />
      </div>
    </div>
    <div id="t"></div>`);
  const t = main.querySelector('#t');
  const countEl = main.querySelector('#u-count');

  const load = async () => {
    const { rows, total } = await adm.listUsers({ search, page });
    countEl.textContent = `${total} compte${total > 1 ? 's' : ''}`;
    setHtml(t, rows.length ? html`
      ${table(
        ['Utilisateur', 'E-mail', 'Rôle', 'Inscrit le', 'Statut', 'Action'],
        rows.map((r) => html`
          <tr>
            <td>
              <div class="adm-person">
                <span class="adm-avatar">${initials(r.full_name || r.email || 'U')}</span>
                <div>
                  <strong class="adm-cell-title">${r.full_name || '—'}</strong>
                  ${r.phone ? html`<span class="adm-cell-sub">${r.phone}</span>` : ''}
                </div>
              </div>
            </td>
            <td class="adm-cell-muted">${r.email}</td>
            <td>${rolePill(r.role)}</td>
            <td class="adm-cell-muted adm-nowrap">${formatDate(r.created_at)}</td>
            <td>${r.is_suspended ? statusPill('Suspendu', 'bad') : statusPill('Actif', 'mint')}</td>
            <td class="adm-cell-actions">
              ${r.role === 'admin'
                ? html`<span class="adm-cell-sub">Protégé</span>`
                : html`<button class="adm-btn ${r.is_suspended ? 'adm-btn--ghost' : 'adm-btn--danger'}" data-id="${r.id}" data-susp="${!r.is_suspended}">${r.is_suspended ? 'Réactiver' : 'Suspendre'}</button>`}
            </td>
          </tr>`),
      )}
      ${pagination({ page, total, size: 25 })}` : html`<div class="adm-card">${emptyState('Aucun utilisateur trouvé', 'Essayez un autre nom ou une autre adresse e-mail.')}</div>`);
  };

  main.querySelector('#us').addEventListener('input', debounce((e) => { search = e.target.value.trim(); page = 1; guard(load)(); }, 350));
  offs.push(on(t, 'click', '[data-page]', (e, b) => { page = Number(b.dataset.page); guard(load)(); }));
  offs.push(on(t, 'click', '[data-susp]', guard(async (e, b) => {
    const s = b.dataset.susp === 'true';
    if (s && !(await confirmDialog('Suspendre ce compte ? Il ne pourra plus écrire ni publier.', 'Suspendre'))) return;
    await adm.setUserSuspended(b.dataset.id, s);
    toastSuccess(s ? 'Compte suspendu.' : 'Compte réactivé.');
    await load();
  })));
  await load();
}

async function businesses({ main, offs, guard }) {
  let status = 'pending';
  const draw = async () => {
    const rows = await adm.listBusinesses(status);
    setHtml(main, html`
      ${head('Professionnels', 'Validez, refusez ou suspendez les fiches professionnelles.', html`<span class="adm-count">${rows.length} fiche${rows.length > 1 ? 's' : ''}</span>`)}
      <div class="adm-toolbar">
        <div class="adm-tabs" role="tablist">
          ${[['pending', 'À valider'], ['approved', 'Validés'], ['rejected', 'Refusés'], ['suspended', 'Suspendus'], ['', 'Tous']].map(([k, l]) =>
            html`<button type="button" data-tab="${k}" aria-pressed="${k === status}">${l}</button>`)}
        </div>
      </div>
      ${rows.length
        ? table(
          ['Fiche', 'Catégorie & lieu', 'Statut', 'Actions'],
          rows.map((b) => html`
            <tr>
              <td>
                <div class="adm-person">
                  <span class="adm-avatar">${initials(b.name || 'P')}</span>
                  <div>
                    <a class="adm-link" href="/pro/${b.slug}"><strong>${b.name}</strong></a>
                    <span class="adm-cell-sub">${b.kind === 'entreprise' ? 'Entreprise' : 'Indépendant'} · ${formatDate(b.created_at)}</span>
                  </div>
                </div>
              </td>
              <td>
                <strong class="adm-cell-title">${b.category?.name || '—'}</strong>
                ${b.location?.name ? html`<span class="adm-cell-sub">${b.location.name}</span>` : ''}
              </td>
              <td>
                ${businessStatusBadge(b.status)}
                ${b.rejection_reason ? html`<span class="adm-cell-sub adm-reason">${b.rejection_reason}</span>` : ''}
              </td>
              <td class="adm-cell-actions">
                <div class="adm-actions">
                  ${b.status !== 'approved' ? html`<button class="adm-btn adm-btn--primary" data-st="approved" data-id="${b.id}">Valider</button>` : ''}
                  ${b.status !== 'rejected' ? html`<button class="adm-btn adm-btn--ghost" data-st="rejected" data-id="${b.id}">Refuser</button>` : ''}
                  ${b.status === 'approved' ? html`<button class="adm-btn adm-btn--danger" data-st="suspended" data-id="${b.id}">Suspendre</button>` : ''}
                </div>
              </td>
            </tr>`),
        )
        : html`<div class="adm-card">${emptyState('Aucune fiche dans cette catégorie', 'Les fiches correspondant à ce statut apparaîtront ici.')}</div>`}`);
  };

  offs.push(on(main, 'click', '[data-tab]', guard(async (e, b) => { status = b.dataset.tab; await draw(); })));
  offs.push(on(main, 'click', '[data-st]', guard(async (e, b) => {
    const st = b.dataset.st;
    let reason = null;
    if (st === 'rejected' || st === 'suspended') {
      reason = await new Promise((resolve) => {
        const { el, close } = openModal(html`
          <h3>Motif (visible par le professionnel)</h3>
          <form>
            <div class="field"><textarea class="textarea" name="r" maxlength="500" placeholder="Expliquez brièvement la raison…" required></textarea></div>
            <div class="row"><button class="btn" type="submit">Confirmer</button><button class="btn btn--ghost" type="button" data-close>Annuler</button></div>
          </form>`);
        el.querySelector('form').addEventListener('submit', (ev) => {
          ev.preventDefault();
          const v = el.querySelector('textarea').value.trim();
          if (v.length < 3) return;
          close();
          resolve(v);
        });
        el.parentElement.addEventListener('click', (ev) => { if (ev.target === el.parentElement || ev.target.closest('[data-close]')) resolve(null); });
      });
      if (!reason) return;
    }
    await adm.setBusinessStatus(b.dataset.id, st, reason);
    toastSuccess('Statut mis à jour.');
    await draw();
  })));
  await draw();
}

async function categories({ main, offs, guard }) {
  let editing = null;
  const draw = async () => {
    const all = await adm.listAllCategories();
    const tops = all.filter((c) => !c.parent_id);
    const e = editing || {};
    const name = (id) => all.find((c) => c.id === id)?.name || '—';

    setHtml(main, html`
      ${head(
        'Catégories',
        'Organisez les métiers principaux et leurs sous-catégories dans l’annuaire.',
        html`<span class="adm-count">${all.length} catégorie${all.length > 1 ? 's' : ''}</span><button class="adm-btn adm-btn--primary" type="button" id="cat-add">${icon('plus', 15)} Ajouter</button>`,
      )}
      ${table(
        ['Catégorie', 'Parent', 'Icône', 'Sensible', 'Statut', 'Actions'],
        all.map((c) => html`
          <tr>
            <td>
              <strong class="adm-cell-title">${c.name}</strong>
              <span class="adm-cell-sub adm-mono">${c.slug}</span>
            </td>
            <td class="adm-cell-muted">${c.parent_id ? html`<span class="adm-tag">${name(c.parent_id)}</span>` : '—'}</td>
            <td>
              <span class="adm-icon-pill">${icon(c.icon, 16)} <span>${c.icon}</span></span>
            </td>
            <td>${c.is_sensitive ? statusPill('Sensible', 'gold') : html`<span class="adm-cell-muted">Non</span>`}</td>
            <td>${c.is_active ? statusPill('Active', 'mint') : statusPill('Inactive', 'neutral')}</td>
            <td class="adm-cell-actions">
              <div class="adm-actions">
                <button class="adm-btn adm-btn--ghost" data-edit="${c.id}">Modifier</button>
                <button class="adm-btn adm-btn--danger" data-del="${c.id}">Supprimer</button>
              </div>
            </td>
          </tr>`),
      )}
      <form class="adm-card adm-form" id="cf">
        <div class="adm-form__head">
          <h2>${editing ? 'Modifier la catégorie' : 'Ajouter une catégorie'}</h2>
          <p>${editing ? `Édition de « ${editing.name} »` : 'Créez une catégorie principale ou une spécialité rattachée.'}</p>
        </div>
        <div class="form-grid">
          <div class="field"><label>Nom<input class="input" name="name" maxlength="100" required value="${e.name || ''}" placeholder="Ex. Plomberie" /></label></div>
          <div class="field"><label>Identifiant (slug)<input class="input" name="slug" maxlength="80" value="${e.slug || ''}" placeholder="Ex. plomberie" /></label></div>
          <div class="field"><label>Catégorie parente<select class="select" name="parent_id">${options(tops.filter((t) => t.id !== e.id).map((t) => ({ value: t.id, label: t.name })), e.parent_id || '', 'Aucune (catégorie principale)')}</select></label></div>
          <div class="field"><label>Icône<select class="select" name="icon">${options(ICON_NAMES.map((n) => ({ value: n, label: n })), e.icon || 'tool')}</select></label></div>
          <div class="field"><label>Ordre<input class="input" name="sort_order" type="number" value="${e.sort_order ?? 100}" /></label></div>
        </div>
        <div class="adm-checks">
          <label class="check"><input type="checkbox" name="is_sensitive" ${e.is_sensitive ? raw('checked') : ''} /> <span>Métier sensible (avertissement affiché)</span></label>
          <label class="check"><input type="checkbox" name="is_active" ${e.is_active !== false ? raw('checked') : ''} /> <span>Active dans l’annuaire</span></label>
        </div>
        <div class="adm-form__foot">
          <button class="adm-btn adm-btn--primary adm-btn--lg" type="submit">${icon('check', 16)} Enregistrer</button>
          ${editing ? html`<button class="adm-btn adm-btn--ghost adm-btn--lg" type="button" id="cc">Annuler</button>` : ''}
        </div>
      </form>`);

    main.querySelector('#cat-add')?.addEventListener('click', () => main.querySelector('#cf')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    main.querySelector('#cc')?.addEventListener('click', () => { editing = null; guard(draw)(); });
    main.querySelector('#cf').addEventListener('submit', guard(async (ev) => {
      ev.preventDefault();
      const f = ev.target;
      const v = formValues(f);
      v.is_sensitive = f.is_sensitive.checked;
      v.is_active = f.is_active.checked;
      await adm.saveCategory(v, editing?.id);
      resetCategories();
      toastSuccess('Catégorie enregistrée.');
      editing = null;
      await draw();
    }));
  };

  offs.push(on(main, 'click', '[data-edit]', guard(async (e, b) => {
    editing = (await adm.listAllCategories()).find((c) => c.id === b.dataset.edit);
    await draw();
    main.querySelector('#cf')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  })));
  offs.push(on(main, 'click', '[data-del]', guard(async (e, b) => {
    if (await confirmDialog('Supprimer cette catégorie ? (impossible si elle a des sous-catégories)', 'Supprimer')) {
      await adm.deleteCategory(b.dataset.del);
      resetCategories();
      toastSuccess('Catégorie supprimée.');
      await draw();
    }
  })));
  await draw();
}

async function locations({ main, offs, guard }) {
  let editing = null;
  let filter = '';
  const draw = async () => {
    const all = await adm.listAllLocations();
    const byId = new Map(all.map((l) => [l.id, l]));
    const e = editing || {};
    const path = (l) => {
      const p = [];
      let c = l;
      while (c) { p.unshift(c.name); c = c.parent_id ? byId.get(c.parent_id) : null; }
      return p.join(' › ');
    };
    const shown = all
      .filter((l) => !filter || path(l).toLowerCase().includes(filter.toLowerCase()))
      .sort((a, b) => path(a).localeCompare(path(b), 'fr'))
      .slice(0, 300);

    setHtml(main, html`
      ${head(
        'Localités',
        'Administrez provinces, départements, communes, arrondissements, villes et quartiers.',
        html`<span class="adm-count">${all.length} localité${all.length > 1 ? 's' : ''}</span><button class="adm-btn adm-btn--primary" type="button" id="loc-add">${icon('plus', 15)} Ajouter</button>`,
      )}
      <div class="adm-toolbar">
        <div class="adm-search">
          ${icon('search', 16)}
          <label class="sr-only" for="lf">Filtrer les localités</label>
          <input id="lf" type="search" value="${filter}" placeholder="Filtrer par ville, province ou quartier…" />
        </div>
      </div>
      ${table(
        ['Chemin géographique', 'Niveau', 'Statut', 'Actions'],
        shown.map((l) => html`
          <tr>
            <td><span class="adm-loc-path">${icon('mapPin', 14)} ${path(l)}</span></td>
            <td><span class="adm-tag">${LEVEL_LABELS[l.level] || l.level}</span></td>
            <td>${l.is_active ? statusPill('Active', 'mint') : statusPill('Inactive', 'neutral')}</td>
            <td class="adm-cell-actions">
              <div class="adm-actions">
                <button class="adm-btn adm-btn--ghost" data-edit="${l.id}">Modifier</button>
                <button class="adm-btn adm-btn--danger" data-del="${l.id}">Supprimer</button>
              </div>
            </td>
          </tr>`),
      )}
      <form class="adm-card adm-form" id="lfm">
        <div class="adm-form__head">
          <h2>${editing ? 'Modifier la localité' : 'Ajouter une localité'}</h2>
          <p>${editing ? `Édition de « ${editing.name} »` : 'Rattachez chaque nouvelle zone à son échelon parent.'}</p>
        </div>
        <div class="form-grid">
          <div class="field"><label>Nom<input class="input" name="name" maxlength="120" required value="${e.name || ''}" placeholder="Ex. Akanda" /></label></div>
          <div class="field"><label>Niveau<select class="select" name="level">${options(Object.entries(LEVEL_LABELS).map(([value, label]) => ({ value, label })), e.level || 'quartier')}</select></label></div>
          <div class="field"><label>Rattachée à<select class="select" name="parent_id">${options(all.filter((l) => l.id !== e.id).sort((a, b) => path(a).localeCompare(path(b), 'fr')).map((l) => ({ value: l.id, label: path(l) })), e.parent_id || '', 'Aucune (province)')}</select></label></div>
        </div>
        <div class="adm-checks">
          <label class="check"><input type="checkbox" name="is_active" ${e.is_active !== false ? raw('checked') : ''} /> <span>Active dans les filtres</span></label>
        </div>
        <div class="adm-form__foot">
          <button class="adm-btn adm-btn--primary adm-btn--lg" type="submit">${icon('check', 16)} Enregistrer</button>
          ${editing ? html`<button class="adm-btn adm-btn--ghost adm-btn--lg" type="button" id="cc">Annuler</button>` : ''}
        </div>
      </form>`);

    const lf = main.querySelector('#lf');
    lf.addEventListener('input', debounce((ev) => { filter = ev.target.value.trim(); guard(draw)(); }, 350));
    if (filter) { lf.focus(); const len = lf.value.length; lf.setSelectionRange(len, len); }
    main.querySelector('#loc-add')?.addEventListener('click', () => main.querySelector('#lfm')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    main.querySelector('#cc')?.addEventListener('click', () => { editing = null; guard(draw)(); });
    main.querySelector('#lfm').addEventListener('submit', guard(async (ev) => {
      ev.preventDefault();
      const f = ev.target;
      const v = formValues(f);
      v.is_active = f.is_active.checked;
      await adm.saveLocation(v, editing?.id);
      resetLocations();
      toastSuccess('Localité enregistrée.');
      editing = null;
      await draw();
    }));
  };

  offs.push(on(main, 'click', '[data-edit]', guard(async (e, b) => {
    editing = (await adm.listAllLocations()).find((l) => l.id === b.dataset.edit);
    await draw();
    main.querySelector('#lfm')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  })));
  offs.push(on(main, 'click', '[data-del]', guard(async (e, b) => {
    if (await confirmDialog('Supprimer cette localité ? (impossible si elle contient des sous-localités)', 'Supprimer')) {
      await adm.deleteLocation(b.dataset.del);
      resetLocations();
      toastSuccess('Localité supprimée.');
      await draw();
    }
  })));
  await draw();
}

async function reports({ main, offs, guard }) {
  let status = 'open';
  const draw = async () => {
    const rows = await adm.listReports(status);
    setHtml(main, html`
      ${head('Signalements', 'Suivez et traitez les signalements envoyés par la communauté.', html`<span class="adm-count">${rows.length} signalement${rows.length > 1 ? 's' : ''}</span>`)}
      <div class="adm-toolbar">
        <div class="adm-tabs" role="tablist">
          ${[['open', 'Ouverts'], ['reviewing', 'En cours'], ['resolved', 'Résolus'], ['dismissed', 'Rejetés'], ['', 'Tous']].map(([k, l]) =>
            html`<button type="button" data-tab="${k}" aria-pressed="${k === status}">${l}</button>`)}
        </div>
      </div>
      ${rows.length
        ? table(
          ['Date', 'Cible', 'Motif', 'Détails', 'Statut', 'Action'],
          rows.map((r) => html`
            <tr>
              <td class="adm-cell-muted adm-nowrap">${formatDateTime(r.created_at)}</td>
              <td>
                <span class="adm-tag">${r.target_type}</span>
                <span class="adm-cell-sub adm-mono">${r.target_id.slice(0, 8)}…</span>
              </td>
              <td><strong class="adm-cell-title">${REASON_LABELS[r.reason] || r.reason}</strong></td>
              <td class="adm-cell-wrap">
                ${r.details || '—'}
                ${r.resolution_note ? html`<span class="adm-cell-sub">Note : ${r.resolution_note}</span>` : ''}
              </td>
              <td>${statusPill(STATUS_LABELS[r.status] || r.status, r.status === 'open' ? 'gold' : r.status === 'resolved' ? 'mint' : 'neutral')}</td>
              <td class="adm-cell-actions">
                <button class="adm-btn adm-btn--ghost" data-rep="${r.id}">Traiter</button>
              </td>
            </tr>`),
        )
        : html`<div class="adm-card">${emptyState('Aucun signalement', 'Tout est calme pour ce statut.')}</div>`}`);
  };

  offs.push(on(main, 'click', '[data-tab]', guard(async (e, b) => { status = b.dataset.tab; await draw(); })));
  offs.push(on(main, 'click', '[data-rep]', (e, b) => {
    const { el, close } = openModal(html`
      <h3>Traiter le signalement</h3>
      <form>
        <div class="field"><label>Statut<select class="select" name="status">${options(Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })), 'resolved')}</select></label></div>
        <div class="field"><label>Note interne<textarea class="textarea" name="note" maxlength="500"></textarea></label></div>
        <p class="small muted">Pour agir sur la fiche (suspension…), utilisez la section Professionnels.</p>
        <div class="row"><button class="btn" type="submit">Enregistrer</button><button class="btn btn--ghost" type="button" data-close>Annuler</button></div>
      </form>`);
    el.querySelector('form').addEventListener('submit', guard(async (ev) => {
      ev.preventDefault();
      const v = formValues(ev.target);
      await adm.updateReport(b.dataset.rep, v.status, v.note, getAuth().user.id);
      toastSuccess('Signalement mis à jour.');
      close();
      await draw();
    }));
  }));
  await draw();
}

async function reviews({ main, offs, guard }) {
  const draw = async () => {
    const rows = await adm.listReviews();
    setHtml(main, html`
      ${head('Modération des avis', 'Publiez ou masquez les avis clients laissés sur les fiches.', html`<span class="adm-count">${rows.length} avis</span>`)}
      ${rows.length
        ? table(
          ['Date', 'Fiche', 'Note', 'Commentaire', 'Statut', 'Action'],
          rows.map((r) => html`
            <tr>
              <td class="adm-cell-muted adm-nowrap">${formatDate(r.created_at)}</td>
              <td><strong class="adm-cell-title">${r.business?.name || '—'}</strong></td>
              <td><span class="adm-rating">${icon('star', 13, { filled: true })} ${r.rating}/5</span></td>
              <td class="adm-cell-wrap">${r.comment || html`<span class="adm-cell-muted">—</span>`}</td>
              <td>${r.status === 'published' ? statusPill('Publié', 'mint') : statusPill('Masqué', 'gold')}</td>
              <td class="adm-cell-actions">
                <button class="adm-btn ${r.status === 'published' ? 'adm-btn--danger' : 'adm-btn--primary'}" data-id="${r.id}" data-to="${r.status === 'published' ? 'hidden' : 'published'}">
                  ${r.status === 'published' ? 'Masquer' : 'Republier'}
                </button>
              </td>
            </tr>`),
        )
        : html`<div class="adm-card">${emptyState('Aucun avis', 'Les avis publiés après échange apparaîtront ici.')}</div>`}`);
  };

  offs.push(on(main, 'click', '[data-to]', guard(async (e, b) => {
    await adm.setReviewStatus(b.dataset.id, b.dataset.to);
    toastSuccess('Avis mis à jour.');
    await draw();
  })));
  await draw();
}

async function ads({ main, offs, guard }) {
  let editing = null;
  let imageUrl = '';
  const draw = async () => {
    const rows = await adm.listAds();
    const e = editing || {};
    imageUrl = e.image_url || '';
    const dt = (v) => (v ? new Date(v).toISOString().slice(0, 10) : '');

    setHtml(main, html`
      ${head(
        'Publicités',
        "Elles s'affichent toujours avec la mention « Sponsorisé ».",
        html`<span class="adm-count">${rows.length} campagne${rows.length > 1 ? 's' : ''}</span><button class="adm-btn adm-btn--primary" type="button" id="ad-add">${icon('plus', 15)} Ajouter</button>`,
      )}
      ${rows.length
        ? table(
          ['Campagne', 'Emplacement', 'Période', 'Statut', 'Actions'],
          rows.map((a) => html`
            <tr>
              <td>
                <div class="adm-person">
                  ${a.image_url ? html`<img class="adm-thumb" src="${a.image_url}" alt="" loading="lazy" />` : html`<span class="adm-avatar">${icon('image', 16)}</span>`}
                  <div>
                    <strong class="adm-cell-title">${a.title}</strong>
                    <span class="adm-cell-sub">${a.advertiser || '—'}</span>
                  </div>
                </div>
              </td>
              <td><span class="adm-tag">${PLACEMENT_LABELS[a.placement] || a.placement}</span></td>
              <td class="adm-cell-muted adm-nowrap">${a.starts_at ? formatDate(a.starts_at) : '…'} → ${a.ends_at ? formatDate(a.ends_at) : '…'}</td>
              <td>${a.is_active ? statusPill('Active', 'mint') : statusPill('Inactive', 'neutral')}</td>
              <td class="adm-cell-actions">
                <div class="adm-actions">
                  <button class="adm-btn adm-btn--ghost" data-edit="${a.id}">Modifier</button>
                  <button class="adm-btn adm-btn--danger" data-del="${a.id}">Supprimer</button>
                </div>
              </td>
            </tr>`),
        )
        : html`<div class="adm-card">${emptyState('Aucune publicité', 'Créez votre première bannière sponsorisée ci-dessous.')}</div>`}

      <form class="adm-card adm-form" id="af">
        <div class="adm-form__head">
          <h2>${editing ? 'Modifier la publicité' : 'Ajouter une publicité'}</h2>
          <p>Formats acceptés : JPG, PNG ou WebP (2 Mo maximum).</p>
        </div>
        <div class="form-grid">
          <div class="field"><label>Titre<input class="input" name="title" maxlength="120" required value="${e.title || ''}" /></label></div>
          <div class="field"><label>Annonceur<input class="input" name="advertiser" maxlength="120" value="${e.advertiser || ''}" /></label></div>
          <div class="field"><label>Lien de destination (https://…)<input class="input" name="link_url" maxlength="500" required value="${e.link_url || ''}" /></label></div>
          <div class="field"><label>Emplacement<select class="select" name="placement">${options([{ value: 'home_banner', label: "Bannière d'accueil" }, { value: 'directory_top', label: "Haut de l'annuaire" }], e.placement || 'home_banner')}</select></label></div>
          <div class="field"><label>Début<input class="input" type="date" name="starts_at" value="${dt(e.starts_at)}" /></label></div>
          <div class="field"><label>Fin<input class="input" type="date" name="ends_at" value="${dt(e.ends_at)}" /></label></div>
        </div>
        <div class="field">
          <label for="ad-img">Image (JPG/PNG/WebP, 2 Mo max)</label>
          <input class="input" id="ad-img" type="file" accept="image/jpeg,image/png,image/webp" />
          ${e.image_url ? html`<span class="hint">Image actuelle conservée si vous n'en choisissez pas une nouvelle.</span>` : ''}
        </div>
        <div class="adm-checks">
          <label class="check"><input type="checkbox" name="is_active" ${e.is_active !== false ? raw('checked') : ''} /> <span>Active</span></label>
        </div>
        <div class="adm-form__foot">
          <button class="adm-btn adm-btn--primary adm-btn--lg" type="submit">${icon('check', 16)} Enregistrer</button>
          ${editing ? html`<button class="adm-btn adm-btn--ghost adm-btn--lg" type="button" id="cc">Annuler</button>` : ''}
        </div>
      </form>`);

    main.querySelector('#ad-add')?.addEventListener('click', () => main.querySelector('#af')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    main.querySelector('#cc')?.addEventListener('click', () => { editing = null; guard(draw)(); });
    main.querySelector('#af').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const f = ev.target;
      const v = formValues(f);
      v.is_active = f.is_active.checked;
      await withBusy(f.querySelector('button[type=submit]'), guard(async () => {
        const file = main.querySelector('#ad-img').files[0];
        if (file) {
          const chk = await validateImageFile(file);
          if (!chk.ok) throw new Error(chk.error);
          const path = `${getAuth().user.id}/ad-${Date.now()}.${chk.ext}`;
          const up = await supabase.storage.from('business-media').upload(path, file, { contentType: chk.type });
          if (up.error) throw up.error;
          imageUrl = supabase.storage.from('business-media').getPublicUrl(path).data.publicUrl;
        }
        if (!imageUrl) { toastError('Ajoutez une image.'); return; }
        if (!/^https?:\/\//i.test(v.link_url)) { toastError('Le lien doit commencer par https://'); return; }
        v.image_url = imageUrl;
        v.starts_at = v.starts_at ? new Date(v.starts_at).toISOString() : null;
        v.ends_at = v.ends_at ? new Date(`${v.ends_at}T23:59:59`).toISOString() : null;
        await adm.saveAd(v, getAuth().user.id, editing?.id);
        toastSuccess('Publicité enregistrée.');
        editing = null;
        await draw();
      }));
    });
  };

  offs.push(on(main, 'click', '[data-edit]', guard(async (e, b) => {
    editing = (await adm.listAds()).find((a) => a.id === b.dataset.edit);
    await draw();
    main.querySelector('#af')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  })));
  offs.push(on(main, 'click', '[data-del]', guard(async (e, b) => {
    if (await confirmDialog('Supprimer cette publicité ?', 'Supprimer')) {
      await adm.deleteAd(b.dataset.del);
      toastSuccess('Publicité supprimée.');
      await draw();
    }
  })));
  await draw();
}

async function contacts({ main, offs, guard }) {
  const draw = async () => {
    const rows = await adm.listContacts();
    const unread = rows.filter((c) => !c.is_handled).length;
    setHtml(main, html`
      ${head('Messages de contact', 'Demandes envoyées depuis le formulaire de contact public.', html`<span class="adm-count">${unread} non traité${unread > 1 ? 's' : ''}</span>`)}
      ${rows.length
        ? html`<div class="adm-msg-list">${rows.map((c) => html`
            <article class="adm-msg-card ${c.is_handled ? 'is-handled' : ''}" data-spotlight>
              <div class="adm-msg-card__top">
                <div class="adm-msg-card__title">
                  <strong>${c.subject}</strong>
                  ${c.is_handled ? statusPill('Traité', 'neutral') : statusPill('Nouveau', 'mint')}
                </div>
                <span class="adm-cell-sub adm-nowrap">${formatDateTime(c.created_at)}</span>
              </div>
              <p class="adm-msg-card__meta">
                <span>${icon('user', 14)} ${c.name}</span>
                <a class="adm-link" href="mailto:${c.email}">${icon('mail', 14)} ${c.email}</a>
              </p>
              <div class="adm-msg-card__body">${c.body}</div>
              <div class="adm-msg-card__foot">
                <a class="adm-btn adm-btn--ghost" href="mailto:${c.email}?subject=Re%3A%20${encodeURIComponent(c.subject || '')}">${icon('mail', 14)} Répondre</a>
                <button class="adm-btn ${c.is_handled ? 'adm-btn--ghost' : 'adm-btn--primary'}" data-id="${c.id}" data-h="${!c.is_handled}">
                  ${icon('check', 14)} ${c.is_handled ? 'Marquer non traité' : 'Marquer traité'}
                </button>
              </div>
            </article>`)}</div>`
        : html`<div class="adm-card">${emptyState('Aucun message', 'Les messages envoyés depuis la page Contact apparaîtront ici.')}</div>`}`);
  };

  offs.push(on(main, 'click', '[data-h]', guard(async (e, b) => {
    await adm.setContactHandled(b.dataset.id, b.dataset.h === 'true');
    await draw();
  })));
  await draw();
}

async function logs({ main }) {
  const rows = await adm.listLogs();
  setHtml(main, html`
    ${head("Journal d'audit", "Actions d'administration enregistrées automatiquement (200 dernières).", html`<span class="adm-count">${rows.length} entrée${rows.length > 1 ? 's' : ''}</span>`)}
    ${rows.length
      ? table(
        ['Date', 'Action', 'Cible', 'Détails'],
        rows.map((l) => html`
          <tr>
            <td class="adm-cell-muted adm-mono adm-nowrap">${formatDateTime(l.created_at)}</td>
            <td><code class="adm-code">${l.action}</code></td>
            <td>
              ${l.target_type ? html`<span class="adm-tag">${l.target_type}</span>` : '—'}
              ${l.target_id ? html`<span class="adm-cell-sub adm-mono">${String(l.target_id).slice(0, 12)}</span>` : ''}
            </td>
            <td class="adm-cell-wrap"><code class="adm-code adm-code--muted">${JSON.stringify(l.details).slice(0, 220)}</code></td>
          </tr>`),
      )
      : html`<div class="adm-card">${emptyState('Journal vide', 'Aucune action enregistrée pour le moment.')}</div>`}`);
}
