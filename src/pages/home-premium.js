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
import { bindHeroTilt, startWordRotator } from '../lib/motion.js';

const FAQ = [
  ['Est-ce gratuit pour les clients ?', 'Oui. Chercher, comparer et contacter un professionnel est entièrement gratuit pour les particuliers et les entreprises.'],
  ['Comment sont choisis les professionnels affichés ?', "Chaque fiche est validée par l'équipe avant sa publication. Les avis sont réservés aux clients ayant réellement échangé avec le professionnel."],
  ['Comment contacter un professionnel ?', 'Depuis sa fiche, par appel, WhatsApp ou messagerie privée. Vous échangez directement, sans intermédiaire ni commission.'],
  ['Puis-je signaler un problème ?', 'Oui. Chaque fiche comporte un bouton pour envoyer un signalement à notre équipe.'],
  ['Je suis professionnel : que dois-je faire ?', 'Créez un compte professionnel, complétez votre fiche, puis activez votre abonnement pour être visible.'],
];

const ROTATING_WORDS = [
  'un plombier',
  'un électricien',
  'un frigoriste',
  'un mécanicien',
  'une nounou',
  'un peintre',
  'un expert IT',
];

const MARQUEE_ITEMS = [
  { label: 'Libreville', q: 'Libreville' },
  { label: 'Plomberie', q: 'Plombier' },
  { label: 'Port-Gentil', q: 'Port-Gentil' },
  { label: 'Climatisation', q: 'Frigoriste' },
  { label: 'Franceville', q: 'Franceville' },
  { label: 'Électricité', q: 'Électricien' },
  { label: 'Oyem', q: 'Oyem' },
  { label: 'Mécanique auto', q: 'Mécanicien' },
  { label: 'Moanda', q: 'Moanda' },
  { label: 'Garde d’enfants', q: 'Nounou' },
  { label: 'Lambaréné', q: 'Lambaréné' },
  { label: 'Informatique', q: 'Informatique' },
  { label: 'Mouila', q: 'Mouila' },
  { label: 'Nettoyage', q: 'Nettoyage' },
];

// Catégories de secours pour la recherche par mot-clé lorsque Supabase n'est pas encore branché.
const FALLBACK_CATEGORIES = [
  { name: 'Plomberie', icon: 'wrench', q: 'Plombier' },
  { name: 'Électricité', icon: 'zap', q: 'Électricien' },
  { name: 'Froid & Clim', icon: 'snowflake', q: 'Frigoriste' },
  { name: 'Mécanique', icon: 'car', q: 'Mécanicien' },
  { name: 'Maison & Travaux', icon: 'hammer', q: 'Maçon' },
  { name: 'Peinture & Déco', icon: 'paintbrush', q: 'Peintre' },
  { name: 'Garde d’enfants', icon: 'baby', q: 'Nounou' },
  { name: 'Nettoyage', icon: 'spray', q: 'Nettoyage' },
  { name: 'Informatique', icon: 'laptop', q: 'Informatique' },
  { name: 'Coiffure & Beauté', icon: 'scissors', q: 'Coiffeur' },
  { name: 'Transport & Livraison', icon: 'truck', q: 'Transport' },
  { name: 'Jardinage', icon: 'leaf', q: 'Jardinier' },
];

const GABON_PROVINCES = [
  'Estuaire',
  'Haut-Ogooué',
  'Moyen-Ogooué',
  'Ngounié',
  'Nyanga',
  'Ogooué-Ivindo',
  'Ogooué-Lolo',
  'Ogooué-Maritime',
  'Woleu-Ntem',
];

const safe = (promise, fallback) => promise.catch((error) => {
  console.error(error);
  return fallback;
});

export async function render({ root, navigate }) {
  const [categories, locations, settings, popular, recent, ads] = isConfigured
    ? await Promise.all([
        safe(getCategories(), []),
        safe(getLocations(), []),
        safe(getSettings(), { price: 1000, days: 90 }),
        safe(searchBusinesses({ sort: 'popular', limit: 6 }), { rows: [] }),
        safe(searchBusinesses({ sort: 'recent', limit: 6 }), { rows: [] }),
        safe(getAds('home_banner'), []),
      ])
    : [[], [], { price: 1000, days: 90 }, { rows: [] }, { rows: [] }, []];

  const planPrice = settings?.plan_price ?? settings?.price ?? 1000;
  const planDays = settings?.plan_days ?? settings?.days ?? 90;

  const topCategories = categories.filter((item) => !item.parent_id);
  const provinces = locations.filter((item) => !item.parent_id);
  const ad = ads[0];
  const viewed = getRecent();

  const categoryItems = topCategories.length
    ? topCategories.map((c) => ({ name: c.name, icon: c.icon, href: `/annuaire${buildQuery({ cat: c.id })}` }))
    : FALLBACK_CATEGORIES.map((c) => ({ name: c.name, icon: c.icon, href: `/annuaire${buildQuery({ q: c.q })}` }));

  const quickChips = topCategories.length
    ? topCategories.slice(0, 5).map((c) => ({ label: c.name, href: `/annuaire${buildQuery({ cat: c.id })}` }))
    : FALLBACK_CATEGORIES.slice(0, 5).map((c) => ({ label: c.name, href: `/annuaire${buildQuery({ q: c.q })}` }));

  const provinceLinks = provinces.length
    ? provinces.map((p) => ({ name: p.name, href: `/annuaire${buildQuery({ loc: p.id })}` }))
    : GABON_PROVINCES.map((name) => ({ name, href: `/annuaire${buildQuery({ q: name })}` }));

  const recentBlock = viewed.length ? html`
    <section class="pf-section" id="recent-block" aria-labelledby="seen-title">
      <div class="container">
        <div class="pf-section__head" data-reveal>
          <div>
            <p class="pf-kicker">Votre sélection</p>
            <h2 id="seen-title">Reprendre votre visite</h2>
          </div>
          <button type="button" class="link-btn small" id="clear-recent">Effacer l’historique</button>
        </div>
        <div class="recent-row">
          ${viewed.map((item, i) => html`
            <a class="recent-item" href="${item.kind === 'entreprise' ? '/entreprise' : '/pro'}/${item.slug}" data-spotlight data-reveal data-reveal-delay="${i * 45}">
              ${avatar(item.name, item.logo_path)}
              <span>
                <strong>${item.name}</strong>
                <small>${[item.category_name, item.location_name].filter(Boolean).join(' · ')}</small>
              </span>
            </a>`)}
        </div>
      </div>
    </section>` : '';

  setHtml(root, html`
    <section class="pf-hero" aria-labelledby="hero-title" id="pf-hero">
      <div class="pf-aurora" aria-hidden="true"><span></span><span></span><span></span></div>
      <div class="pf-hero__grid-bg" aria-hidden="true"></div>

      <div class="container">
        <div class="pf-hero__inner">
          <div>
            <p class="pf-eyebrow">
              <span class="pf-eyebrow__dot" aria-hidden="true"></span>
              L’annuaire professionnel du Gabon
            </p>
            <h1 id="hero-title">
              Trouvez<br>
              <span class="pf-hero__rotator-wrap">
                <span class="pf-hero__rotator" id="hero-rotator">${ROTATING_WORDS[0]}</span>
              </span><br>
              près de chez vous.
            </h1>
            <p class="pf-hero__lead">
              Artisans, experts et entreprises locales : recherchez par métier et par quartier, comparez en toute transparence et contactez directement, sans commission.
            </p>

            <form class="pf-search" id="hero-search" role="search" aria-label="Rechercher un professionnel">
              <div class="pf-search__field">
                ${icon('search', 19)}
                <label class="sr-only" for="hs-q">Métier ou service</label>
                <input class="pf-search__input" id="hs-q" name="q" type="search" placeholder="Ex. plombier, électricien…" autocomplete="off" maxlength="80">
              </div>
              <div class="pf-search__field pf-search__field--loc">
                ${icon('mapPin', 18)}
                <label class="sr-only" for="hs-loc">Province</label>
                <select class="pf-search__select" id="hs-loc" name="loc">
                  <option value="">Tout le Gabon</option>
                  ${provinces.map((p) => html`<option value="${p.id}">${p.name}</option>`)}
                </select>
              </div>
              <button class="pf-search__btn" type="submit" data-magnetic="0.18">
                Trouver un pro ${icon('arrowRight', 17)}
              </button>
            </form>

            <div class="pf-hero__chips">
              <span class="pf-hero__chips-label">Populaire</span>
              ${quickChips.map((chip) => html`<a class="pf-chip" href="${chip.href}">${chip.label}</a>`)}
            </div>
          </div>

          <div class="pf-hero__visual" aria-label="Un professionnel prêt à intervenir">
            <div class="pf-stage" data-tilt>
              <div class="pf-stage__ring" aria-hidden="true"></div>
              <img class="pf-stage__img" src="/assets/profinder-professional.webp" alt="Professionnel équipé de ses outils, prêt à intervenir" width="1145" height="1374" fetchpriority="high" decoding="async">
              <div class="pf-float pf-float--top">
                <span class="pf-float__icon">${icon('shieldCheck', 18)}</span>
                <span><strong>Fiches vérifiées</strong><small>Validées avant publication</small></span>
              </div>
              <div class="pf-float pf-float--bottom">
                <span class="pf-float__icon pf-float__icon--gold">${icon('whatsapp', 18)}</span>
                <span><strong>Contact direct</strong><small>Appel · WhatsApp · Message</small></span>
              </div>
            </div>
          </div>
        </div>

        <div class="pf-proof-bar" aria-label="Les engagements Pro Finder">
          <div class="pf-proof">
            <span class="pf-proof__icon">${icon('checkBadge', 20)}</span>
            <span><strong>0 % de commission</strong><small>Vous traitez directement avec le pro</small></span>
          </div>
          <div class="pf-proof">
            <span class="pf-proof__icon">${icon('mapPin', 20)}</span>
            <span><strong>9 provinces couvertes</strong><small>De la province jusqu’au quartier</small></span>
          </div>
          <div class="pf-proof">
            <span class="pf-proof__icon">${icon('star', 20, { filled: true })}</span>
            <span><strong>Avis authentiques</strong><small>Réservés aux échanges réels</small></span>
          </div>
        </div>
      </div>
    </section>

    <div class="pf-marquee" aria-label="Métiers et villes du Gabon">
      <div class="pf-marquee__track">
        ${[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item) => html`
          <a class="pf-marquee__item" href="/annuaire${buildQuery({ q: item.q })}">
            <span class="pf-marquee__dot" aria-hidden="true"></span>
            ${item.label}
          </a>
        `)}
      </div>
    </div>

    ${ad ? html`<div class="container pf-section" style="padding-bottom:0"><a class="ad-banner" href="${safeUrl(ad.link_url)}" target="_blank" rel="sponsored noopener noreferrer"><span class="badge badge--sponsor">Sponsorisé</span><img src="${ad.image_url}" alt="${ad.title}" loading="lazy"></a></div>` : ''}
    ${recentBlock}

    <section class="pf-section" aria-labelledby="cat-title">
      <div class="container">
        <div class="pf-section__head" data-reveal>
          <div>
            <p class="pf-kicker">Explorer par métier</p>
            <h2 id="cat-title">De quoi avez-vous besoin ?</h2>
          </div>
          <a class="pf-more-link" href="/annuaire">Tout l’annuaire ${icon('arrowRight', 15)}</a>
        </div>
        <div class="pf-cats">
          ${categoryItems.map((cat, i) => html`
            <a class="pf-cat" href="${cat.href}" data-spotlight data-reveal data-reveal-delay="${(i % 6) * 45}">
              <span class="pf-cat__icon">${icon(cat.icon, 23)}</span>
              <span class="pf-cat__name">${cat.name}</span>
              <span class="pf-cat__foot">Découvrir ${icon('arrowRight', 13)}</span>
            </a>
          `)}
        </div>
      </div>
    </section>

    <section class="pf-section pf-section--alt" aria-labelledby="pop-title">
      <div class="container">
        <div class="pf-section__head" data-reveal>
          <div>
            <p class="pf-kicker">Des profils approuvés</p>
            <h2 id="pop-title">Professionnels à découvrir</h2>
          </div>
          <a class="pf-more-link" href="/annuaire?sort=popular">Explorer ${icon('arrowRight', 15)}</a>
        </div>
        ${popular.rows.length
          ? businessGrid(popular.rows)
          : isConfigured
            ? html`<div data-reveal="zoom">${emptyState('Les premiers professionnels arrivent', "Aucun professionnel n'est encore publié dans l'annuaire. Vous exercez un métier ? Soyez parmi les premiers visibles.", html`<p><a class="pf-cta__btn" href="/inscription?role=professionnel" data-magnetic="0.16">Présenter mon activité ${icon('arrowRight', 16)}</a></p>`)}</div>`
            : html`<div data-reveal="zoom">${emptyState('Aucun faux profil affiché', "Par principe de transparence, Pro Finder n'affiche aucun profil ni avis fictif. Connectez Supabase pour charger les fiches réelles.", html`<p><a class="pf-cta__btn" href="/annuaire" data-magnetic="0.16">Explorer l’annuaire ${icon('arrowRight', 16)}</a></p>`)}</div>`}
      </div>
    </section>

    ${recent.rows.length ? html`
      <section class="pf-section" aria-labelledby="new-title">
        <div class="container">
          <div class="pf-section__head" data-reveal>
            <div>
              <p class="pf-kicker">Dernières fiches validées</p>
              <h2 id="new-title">Récemment inscrits</h2>
            </div>
            <a class="pf-more-link" href="/annuaire?sort=recent">Voir tout ${icon('arrowRight', 15)}</a>
          </div>
          ${businessGrid(recent.rows)}
        </div>
      </section>` : ''}

    <section class="pf-section" aria-labelledby="why-title">
      <div class="container">
        <div class="pf-section__head" data-reveal>
          <div>
            <p class="pf-kicker">Le concept Pro Finder</p>
            <h2 id="why-title">Pensé pour le terrain,<br>bâti pour la confiance.</h2>
          </div>
        </div>
        <div class="pf-bento">
          <article class="pf-bento__card pf-bento__card--wide" data-spotlight data-reveal>
            <span class="pf-bento__badge">${icon('phone', 14)} Contact direct</span>
            <h3>Appelez, écrivez sur WhatsApp ou échangez en messagerie privée</h3>
            <p>Zéro intermédiaire, zéro commission sur vos prestations. Vous choisissez librement votre professionnel et discutez directement de votre besoin, de vos horaires et de votre budget.</p>
            <div class="pf-bento__channels">
              <span class="pf-pill">${icon('whatsapp', 15)} WhatsApp</span>
              <span class="pf-pill">${icon('phone', 15)} Appel direct</span>
              <span class="pf-pill">${icon('message', 15)} Messagerie temps réel</span>
              <span class="pf-pill">${icon('clock', 15)} Horaires UTC+1 Gabon</span>
            </div>
          </article>

          <article class="pf-bento__card pf-bento__card--tall" data-spotlight data-reveal data-reveal-delay="80">
            <span class="pf-bento__badge">${icon('mapPin', 14)} Maillage territorial</span>
            <h3>De la province jusqu’au quartier</h3>
            <p>Recherche en cascade : Province → Département → Commune → Arrondissement → Ville → Quartier.</p>
            <div class="pf-provinces">
              ${provinceLinks.slice(0, 9).map((p) => html`<a class="pf-province" href="${p.href}">${p.name}</a>`)}
            </div>
          </article>

          <article class="pf-bento__card" data-spotlight data-reveal data-reveal-delay="60">
            <span class="pf-bento__badge">${icon('shieldCheck', 14)} Validation</span>
            <h3>Fiches vérifiées avant mise en ligne</h3>
            <p>Chaque demande est examinée par notre équipe avant d’être visible dans l’annuaire public.</p>
          </article>

          <article class="pf-bento__card" data-spotlight data-reveal data-reveal-delay="120">
            <span class="pf-bento__badge">${icon('star', 14, { filled: true })} Avis réels</span>
            <h3>Uniquement après échange</h3>
            <p>Seuls les utilisateurs ayant réellement échangé avec un pro peuvent publier un avis. Fini les faux commentaires.</p>
          </article>

          <article class="pf-bento__card" data-spotlight data-reveal data-reveal-delay="180">
            <span class="pf-bento__badge">${icon('palette', 14)} Vitrine pro</span>
            <h3>Une page personnalisée par métier</h3>
            <p>Services, tarifs indicatifs, galerie de réalisations, disponibilités et liens réseaux sociaux au même endroit.</p>
          </article>
        </div>
      </div>
    </section>

    <section class="pf-section pf-section--alt" aria-labelledby="how-title">
      <div class="container">
        <div class="pf-section__head" data-reveal>
          <div>
            <p class="pf-kicker">Simple et rapide</p>
            <h2 id="how-title">Comment ça marche ?</h2>
          </div>
        </div>
        <div class="pf-steps">
          <div class="pf-step" data-spotlight data-reveal>
            <span class="pf-step__num">01</span>
            <h3>Cherchez</h3>
            <p>Tapez un métier, appuyez sur <kbd>Ctrl+K</kbd> n’importe où ou filtrez par catégorie et localité.</p>
          </div>
          <div class="pf-step" data-spotlight data-reveal data-reveal-delay="90">
            <span class="pf-step__num">02</span>
            <h3>Comparez</h3>
            <p>Parcourez les prestations, la galerie, l’état d’ouverture à l’heure du Gabon et les avis clients.</p>
          </div>
          <div class="pf-step" data-spotlight data-reveal data-reveal-delay="180">
            <span class="pf-step__num">03</span>
            <h3>Contactez</h3>
            <p>Appelez, envoyez un message WhatsApp ou ouvrez une conversation privée sécurisée en un clic.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="pf-section" aria-labelledby="faq-title">
      <div class="container pf-faq-wrap">
        <div data-reveal="left">
          <p class="pf-kicker">Questions fréquentes</p>
          <h2 id="faq-title">Besoin d’une précision ?</h2>
          <p class="muted" style="margin-top:12px;line-height:1.65">Tout ce qu’il faut savoir pour trouver un prestataire ou publier votre activité sur Pro Finder.</p>
        </div>
        <div class="pf-faq" data-reveal="right">
          ${FAQ.map(([q, a]) => html`<details><summary>${q}</summary><p>${a}</p></details>`)}
        </div>
      </div>
    </section>

    <section class="pf-section" id="abonnement" aria-labelledby="pro-title" style="padding-top:0">
      <div class="container">
        <div class="pf-cta" data-spotlight data-reveal="zoom">
          <div>
            <p class="pf-eyebrow" style="margin-bottom:16px">
              <span class="pf-eyebrow__dot" aria-hidden="true"></span>
              Vous êtes professionnel ?
            </p>
            <h2 id="pro-title">Votre savoir-faire mérite d’être trouvé.</h2>
            <p>Créez votre vitrine complète, présentez vos réalisations et recevez des demandes directes de clients près de chez vous — sans commission.</p>
            <a class="pf-cta__btn" href="/inscription?role=professionnel" data-magnetic="0.18">
              Créer ma fiche pro ${icon('arrowRight', 17)}
            </a>
          </div>
          <div class="pf-price-card">
            <span class="pf-price-card__tag">Visibilité professionnelle</span>
            <strong class="pf-price-card__val">${formatXAF(planPrice)}</strong>
            <span class="pf-price-card__dur">pour ${planDays} jours</span>
            <small>Votre fiche reste publique tant que l’abonnement est actif. Aucune commission sur vos chantiers.</small>
          </div>
        </div>
      </div>
    </section>
  `);

  root.querySelector('#clear-recent')?.addEventListener('click', () => {
    clearRecent();
    root.querySelector('#recent-block')?.remove();
  });

  setJsonLd({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ.map(([q, a]) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  });

  const form = root.querySelector('#hero-search');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    navigate(`/annuaire${buildQuery({ q: String(data.get('q')).trim(), loc: data.get('loc') })}`);
  });

  const stopTilt = bindHeroTilt(root.querySelector('#pf-hero'));
  const stopRotator = startWordRotator(root.querySelector('#hero-rotator'), ROTATING_WORDS, 2600);

  return () => {
    stopTilt();
    stopRotator();
  };
}
