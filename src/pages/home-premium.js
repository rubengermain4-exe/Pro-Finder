import { html, setHtml } from '../lib/html.js';
import { icon } from '../components/icons.js';
import { businessGrid, avatar } from '../components/businessCard.js';
import { emptyState } from '../components/ui.js';
import { getCategories, getLocations, getSettings, searchBusinesses, getAds } from '../services/catalog.js';
import { isConfigured } from '../lib/supabase.js';
import { formatXAF, safeUrl } from '../lib/format.js';
import { buildQuery } from '../lib/router.js';
import { getRecent, clearRecent } from '../lib/recent.js';
import { setJsonLd } from '../lib/seo.js';

const FAQ = [
  ['Est-ce gratuit pour les clients ?', 'Oui. Chercher, comparer et contacter un professionnel est entièrement gratuit pour les particuliers et les entreprises.'],
  ['Comment sont choisis les professionnels affichés ?', "Chaque fiche est validée par l'équipe avant sa publication. Les avis sont réservés aux clients ayant réellement échangé avec le professionnel."],
  ['Comment contacter un professionnel ?', 'Depuis sa fiche, par appel, WhatsApp ou messagerie privée. Vous échangez directement, sans intermédiaire ni commission.'],
  ['Puis-je signaler un problème ?', 'Oui. Chaque fiche comporte un bouton pour envoyer un signalement à notre équipe.'],
  ['Je suis professionnel : que dois-je faire ?', 'Créez un compte professionnel, complétez votre fiche, puis activez votre abonnement pour être visible.'],
];

const safe = (promise, fallback) => promise.catch((error) => {
  console.error(error);
  return fallback;
});

export async function render({ root, navigate }) {
  const [categories, locations, settings, popular, recent, ads] = await Promise.all([
    safe(getCategories(), []),
    safe(getLocations(), []),
    getSettings(),
    safe(searchBusinesses({ sort: 'popular', limit: 6 }), { rows: [] }),
    safe(searchBusinesses({ sort: 'recent', limit: 6 }), { rows: [] }),
    safe(getAds('home_banner'), []),
  ]);
  const topCategories = categories.filter((item) => !item.parent_id);
  const provinces = locations.filter((item) => !item.parent_id);
  const ad = ads[0];
  const viewed = getRecent();

  const recentBlock = viewed.length ? html`
    <section class="section section--tight" id="recent-block" aria-labelledby="seen-title">
      <div class="container">
        <div class="section__head"><div><p class="eyebrow">Votre sélection</p><h2 id="seen-title">Reprendre votre visite</h2></div><button type="button" class="link-btn small" id="clear-recent">Effacer l’historique</button></div>
        <div class="recent-row">${viewed.map((item) => html`<a class="recent-item" href="${item.kind === 'entreprise' ? '/entreprise' : '/pro'}/${item.slug}">${avatar(item.name, item.logo_path)}<span><strong>${item.name}</strong><small>${[item.category_name, item.location_name].filter(Boolean).join(' · ')}</small></span></a>`)}</div>
      </div>
    </section>` : '';

  setHtml(root, html`
    <section class="hero" aria-labelledby="hero-title">
      <div class="container hero__inner">
        <div class="hero__copy">
          <p class="hero__eyebrow"><span></span> Le guide des talents du Gabon</p>
          <h1 id="hero-title">Le bon professionnel.<br><span>Tout près de vous.</span></h1>
          <p class="lead">Artisans, experts et entreprises locales : trouvez la bonne personne pour ce qui compte.</p>
          <form class="search-card" id="hero-search" role="search" aria-label="Rechercher un professionnel">
            <div class="search-field">${icon('search', 20)}<label class="sr-only" for="hs-q">Métier ou service</label><input class="input-clean" id="hs-q" name="q" type="search" placeholder="Ex. plombier, électricien…" autocomplete="off" maxlength="80"></div>
            <div class="search-divider" aria-hidden="true"></div>
            <div class="search-field select-field">${icon('mapPin', 19)}<label class="sr-only" for="hs-loc">Province</label><select class="select-clean" id="hs-loc" name="loc"><option value="">Tout le Gabon</option>${provinces.map((province) => html`<option value="${province.id}">${province.name}</option>`)}</select></div>
            <button class="btn btn--emerald" type="submit">Trouver un pro ${icon('arrowRight', 18)}</button>
          </form>
          ${topCategories.length ? html`<div class="chips-row"><span class="chips-label">Explorer par métier</span>${topCategories.slice(0, 5).map((category) => html`<a class="chip" href="/annuaire${buildQuery({ cat: category.id })}">${category.name}</a>`)}</div>` : ''}
        </div>
        <div class="hero__art" aria-label="Un professionnel à votre service">
          <div class="hero__portrait"><div class="hero__portrait-glow" aria-hidden="true"></div><img src="/assets/profinder-professional.webp" alt="Professionnel équipé de ses outils, prêt à intervenir" width="1145" height="1374" fetchpriority="high" decoding="async"><div class="hero__floating-card"><span class="hero__floating-icon">${icon('shieldCheck', 19)}</span><span><strong>Des profils vérifiés</strong><small>Un contact, en direct</small></span></div><span class="hero__image-caption">Libre à vous de choisir.</span></div>
        </div>
      </div>
      <div class="container hero__assurances" aria-label="Les repères Pro Finder">
        <div class="trust-item"><span class="trust-icon">${icon('checkBadge', 20)}</span><span><strong>Des fiches validées</strong><small>Avant leur publication</small></span></div>
        <div class="trust-item"><span class="trust-icon">${icon('phone', 20)}</span><span><strong>Un contact direct</strong><small>Appelez ou écrivez</small></span></div>
        <div class="trust-item"><span class="trust-icon">${icon('mapPin', 20)}</span><span><strong>Partout au Gabon</strong><small>Du quartier à la province</small></span></div>
      </div>
    </section>

    ${ad ? html`<div class="container section--tight"><a class="ad-banner" href="${safeUrl(ad.link_url)}" target="_blank" rel="sponsored noopener noreferrer"><span class="badge badge--sponsor">Sponsorisé</span><img src="${ad.image_url}" alt="${ad.title}" loading="lazy"></a></div>` : ''}
    ${recentBlock}

    <section class="section" aria-labelledby="cat-title"><div class="container"><div class="section__head"><div><p class="eyebrow">Un bon point de départ</p><h2 id="cat-title">De quoi avez-vous besoin ?</h2></div><a href="/annuaire">Tout l’annuaire ${icon('arrowRight', 16)}</a></div>${topCategories.length ? html`<div class="cat-grid">${topCategories.map((category) => html`<a class="cat-tile" href="/annuaire${buildQuery({ cat: category.id })}"><span class="cat-tile__icon">${icon(category.icon, 23)}</span><span>${category.name}</span><span class="cat-tile__arrow" aria-hidden="true">${icon('arrowRight', 17)}</span></a>`)}</div>` : emptyState('Catégories indisponibles', "Les catégories n'ont pas pu être chargées.")}</div></section>

    <section class="section section--soft" aria-labelledby="pop-title"><div class="container"><div class="section__head"><div><p class="eyebrow">Des profils approuvés</p><h2 id="pop-title">Professionnels à découvrir</h2></div><a href="/annuaire?sort=popular">Explorer l’annuaire ${icon('arrowRight', 16)}</a></div>${popular.rows.length ? businessGrid(popular.rows) : isConfigured ? emptyState('Les premiers professionnels arrivent', "Aucun professionnel n'est encore publié dans l'annuaire. Vous exercez un métier ? Soyez parmi les premiers visibles.", html`<p><a class="btn btn--dark" href="/inscription?role=professionnel">Présenter mon activité</a></p>`) : emptyState('Les profils apparaîtront ici', 'Aucun profil de démonstration n’est affiché. Connectez Supabase pour charger les fiches réelles.')}</div></section>

    ${recent.rows.length ? html`<section class="section section--tight" aria-labelledby="new-title"><div class="container"><div class="section__head"><div><p class="eyebrow">Les dernières fiches validées</p><h2 id="new-title">Récemment inscrits</h2></div><a href="/annuaire?sort=recent">Voir tout ${icon('arrowRight', 16)}</a></div>${businessGrid(recent.rows)}</div></section>` : ''}

    <section class="section" aria-labelledby="why-title"><div class="container value-section"><div class="value-section__intro"><p class="eyebrow">Simple, du début à la fin</p><h2 id="why-title">Le bon geste,<br>au bon endroit.</h2><p class="lead">Pro Finder rassemble les professionnels locaux pour que vous puissiez trouver, comparer et contacter en toute simplicité.</p><a class="text-link" href="/annuaire">Découvrir l’annuaire ${icon('arrowRight', 17)}</a></div><div class="pillars"><div class="pillar"><span class="pillar__number">01</span>${icon('search', 24)}<h3>Une recherche simple</h3><p>Par métier et par localité : province, commune, arrondissement, ville ou quartier.</p></div><div class="pillar"><span class="pillar__number">02</span>${icon('phone', 24)}<h3>Un échange direct</h3><p>Appelez, écrivez sur WhatsApp ou utilisez la messagerie privée.</p></div><div class="pillar"><span class="pillar__number">03</span>${icon('shield', 24)}<h3>Des avis utiles</h3><p>Les avis sont réservés aux clients ayant échangé avec le professionnel.</p></div></div></div></section>

    <section class="section section--soft" aria-labelledby="how-title"><div class="container how-section"><div><p class="eyebrow">Trois étapes</p><h2 id="how-title">À vous de jouer.</h2></div><div class="steps"><div class="step"><span class="step__number">1</span><h3>Cherchez</h3><p>Saisissez un métier ou choisissez une catégorie et une localité.</p></div><div class="step"><span class="step__number">2</span><h3>Comparez</h3><p>Consultez les services, les disponibilités et les avis.</p></div><div class="step"><span class="step__number">3</span><h3>Contactez</h3><p>Appelez ou écrivez directement au professionnel.</p></div></div></div></section>

    <section class="section" aria-labelledby="faq-title"><div class="container faq-section"><div><p class="eyebrow">Besoin d’un détail ?</p><h2 id="faq-title">Questions fréquentes</h2></div><div class="faq">${FAQ.map(([question, answer]) => html`<details><summary>${question}</summary><p>${answer}</p></details>`)}</div></div></section>

    <section class="section section--tight" id="abonnement" aria-labelledby="pro-title"><div class="container"><div class="cta-band"><div class="cta-band__copy"><p class="eyebrow">Vous êtes professionnel ?</p><h2 id="pro-title">Votre savoir-faire mérite d’être trouvé.</h2><p>Présentez votre activité, vos services et vos réalisations aux personnes près de chez vous.</p><a class="btn btn--light" href="/inscription?role=professionnel">Créer ma fiche ${icon('arrowRight', 18)}</a></div><div class="price-tag"><span class="price-tag__label">Visibilité professionnelle</span><strong>${formatXAF(settings.plan_price)}</strong><span>pour ${settings.plan_days} jours</span><p>Votre fiche reste publique tant que l’abonnement est actif.</p></div></div></div></section>`);

  root.querySelector('#clear-recent')?.addEventListener('click', () => {
    clearRecent();
    root.querySelector('#recent-block')?.remove();
  });
  setJsonLd({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([question, answer]) => ({ '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer } })) });
  const form = root.querySelector('#hero-search');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    navigate(`/annuaire${buildQuery({ q: String(data.get('q')).trim(), loc: data.get('loc') })}`);
  });
}
