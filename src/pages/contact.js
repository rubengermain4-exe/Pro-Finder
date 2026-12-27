import { html, setHtml } from '../lib/html.js';
import { icon } from '../components/icons.js';
import { config } from '../config.js';
import { sendContactMessage } from '../services/catalog.js';
import { validateContact } from '../lib/validators.js';
import { formValues, showFieldErrors, withBusy } from '../lib/dom.js';
import { toastSuccess, toastError, friendlyError } from '../lib/toast.js';

const TOPICS = [
  { label: 'Question générale', ic: 'message' },
  { label: 'Inscription pro', ic: 'checkBadge' },
  { label: 'Signaler un problème', ic: 'flag' },
  { label: 'Partenariat', ic: 'globe' },
];

export async function render({ root }) {
  setHtml(root, html`
    <section class="pf-subhero" aria-labelledby="contact-title">
      <div class="pf-aurora" aria-hidden="true"><span></span><span></span><span></span></div>
      <div class="pf-hero__grid-bg" aria-hidden="true"></div>
      <div class="container pf-subhero__inner">
        <div class="pf-subhero__copy" data-reveal>
          <p class="pf-eyebrow">
            <span class="pf-eyebrow__dot" aria-hidden="true"></span>
            Support & échanges
          </p>
          <h1 id="contact-title">Parlons de votre <span>projet</span>.</h1>
          <p class="pf-subhero__lead">Une question, une suggestion, un besoin d’aide sur votre fiche ? Notre équipe vous répond directement par e-mail.</p>
        </div>
      </div>
    </section>

    <div class="container pf-section" style="padding-top:clamp(30px, 4.5vw, 52px)">
      <div class="pf-contact-grid">
        <form class="pf-contact-form" id="contact-form" novalidate data-spotlight data-reveal>
          <div class="pf-contact-form__head">
            <h2>Envoyer un message</h2>
            <p>Sélectionnez un sujet ou écrivez-nous librement.</p>
          </div>

          <div class="pf-topic-chips" role="group" aria-label="Sujets rapides">
            ${TOPICS.map((t) => html`
              <button type="button" class="pf-topic-chip" data-topic="${t.label}">
                ${icon(t.ic, 14)} ${t.label}
              </button>
            `)}
          </div>

          <div class="form-grid">
            <div class="field">
              <label for="c-n">Votre nom</label>
              <input class="input" id="c-n" name="name" autocomplete="name" maxlength="120" placeholder="Ex. Marc Ondo" />
              <span class="field__error" data-error-for="name"></span>
            </div>
            <div class="field">
              <label for="c-e">Votre e-mail</label>
              <input class="input" id="c-e" name="email" type="email" autocomplete="email" maxlength="254" placeholder="marc@exemple.com" />
              <span class="field__error" data-error-for="email"></span>
            </div>
          </div>
          <div class="field">
            <label for="c-s">Objet</label>
            <input class="input" id="c-s" name="subject" maxlength="150" placeholder="De quoi souhaitez-vous parler ?" />
            <span class="field__error" data-error-for="subject"></span>
          </div>
          <div class="field">
            <label for="c-b">Message</label>
            <textarea class="textarea" id="c-b" name="body" rows="5" maxlength="3000" placeholder="Décrivez votre demande avec quelques détails…"></textarea>
            <span class="field__error" data-error-for="body"></span>
          </div>
          <div class="honeypot" aria-hidden="true">
            <label>Ne pas remplir <input name="website" tabindex="-1" autocomplete="off" /></label>
          </div>
          <button class="pf-search__btn" type="submit" data-magnetic="0.16">
            Envoyer le message ${icon('arrowRight', 17)}
          </button>
        </form>

        <aside class="pf-contact-side">
          <div class="pf-contact-card" data-spotlight data-reveal data-reveal-delay="60">
            <span class="pf-contact-card__icon">${icon('mail', 20)}</span>
            <h3>Coordonnées directes</h3>
            ${config.contactEmail ? html`<p class="pf-contact-card__line">${icon('mail', 15)} <a href="mailto:${config.contactEmail}">${config.contactEmail}</a></p>` : ''}
            ${config.contactPhone ? html`<p class="pf-contact-card__line">${icon('phone', 15)} ${config.contactPhone}</p>` : ''}
            <p>Pour contacter un artisan ou une entreprise, passez directement par les boutons d’appel, WhatsApp ou messagerie de sa fiche.</p>
          </div>

          <div class="pf-contact-card" data-spotlight data-reveal data-reveal-delay="120">
            <span class="pf-contact-card__icon">${icon('search', 20)}</span>
            <h3>Vous cherchez un pro ?</h3>
            <p>Explorez l’annuaire par métier et par quartier, ou appuyez sur <kbd>Ctrl+K</kbd> n’importe où sur le site.</p>
            <a class="pf-more-link" href="/annuaire">Ouvrir l’annuaire ${icon('arrowRight', 14)}</a>
          </div>

          <div class="pf-contact-card pf-contact-card--dark" data-spotlight data-reveal data-reveal-delay="180">
            <span class="pf-contact-card__icon">${icon('shieldCheck', 20)}</span>
            <h3>Vous êtes professionnel ?</h3>
            <p>Présentez vos services, vos réalisations et vos disponibilités à des clients près de chez vous — 0 % de commission.</p>
            <a class="pf-cta__btn" href="/inscription?role=professionnel" data-magnetic="0.14">Créer ma fiche ${icon('arrowRight', 15)}</a>
          </div>
        </aside>
      </div>
    </div>
  `);

  const form = root.querySelector('#contact-form');
  const subjectInput = form.querySelector('#c-s');

  root.querySelectorAll('[data-topic]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-topic]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      subjectInput.value = btn.dataset.topic;
      subjectInput.focus();
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = formValues(form);
    if (!showFieldErrors(form, validateContact(v))) return;
    if (v.website) { toastSuccess('Message envoyé.'); form.reset(); return; }
    await withBusy(form.querySelector('button[type=submit]'), async () => {
      try {
        await sendContactMessage(v);
        toastSuccess('Message envoyé. Nous vous répondrons par e-mail.');
        form.reset();
        root.querySelectorAll('[data-topic]').forEach((b) => b.classList.remove('is-active'));
      } catch (err) {
        toastError(friendlyError(err));
      }
    });
  });
  return undefined;
}
