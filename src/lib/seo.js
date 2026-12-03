// Métadonnées dynamiques (description, Open Graph, URL canonique, données structurées JSON-LD).
let defaults = null;

function meta(attr, name) {
  let el = document.head.querySelector(`meta[${attr}="${name}"]`);
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, name); document.head.append(el); }
  return el;
}
function readMeta(attr, name) {
  return document.head.querySelector(`meta[${attr}="${name}"]`)?.content || '';
}
// Mémorise les valeurs par défaut de index.html pour pouvoir les restaurer à chaque changement de page.
function remember() {
  if (defaults) return;
  defaults = {
    description: readMeta('name', 'description'),
    ogTitle: readMeta('property', 'og:title'),
    ogImage: readMeta('property', 'og:image'),
  };
}

export function setSeo({ title, description, image, url = window.location.href, type = 'website' } = {}) {
  remember();
  if (title) { document.title = title; meta('property', 'og:title').content = title; }
  if (description) {
    const d = description.replace(/\s+/g, ' ').trim().slice(0, 160);
    meta('name', 'description').content = d; meta('property', 'og:description').content = d;
  }
  if (image) meta('property', 'og:image').content = image;
  meta('property', 'og:type').content = type;
  meta('property', 'og:url').content = url;
  meta('property', 'og:site_name').content = 'Pro Finder';
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.append(link); }
  link.href = url.split('#')[0];
}

export function jsonLdString(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
export function setJsonLd(data) {
  let el = document.getElementById('pf-jsonld');
  if (!el) { el = document.createElement('script'); el.type = 'application/ld+json'; el.id = 'pf-jsonld'; document.head.append(el); }
  el.textContent = jsonLdString(data);
}

/** Demande aux moteurs de recherche de ne pas indexer la page (espaces privés, connexion…). */
export function setNoIndex(on = true) {
  const existing = document.head.querySelector('meta[name="robots"]');
  if (!on) { existing?.remove(); return; }
  meta('name', 'robots').content = 'noindex, nofollow';
}

/** À appeler à chaque changement de page : restaure les valeurs par défaut et retire ce qui est propre à la page précédente. */
export function resetSeo() {
  remember();
  document.getElementById('pf-jsonld')?.remove();
  document.head.querySelector('link[rel="canonical"]')?.remove();
  document.head.querySelector('meta[name="robots"]')?.remove();
  meta('name', 'description').content = defaults.description;
  meta('property', 'og:description').content = defaults.description;
  if (defaults.ogTitle) meta('property', 'og:title').content = defaults.ogTitle;
  if (defaults.ogImage) meta('property', 'og:image').content = defaults.ogImage;
  meta('property', 'og:type').content = 'website';
  meta('property', 'og:url').content = window.location.href.split('#')[0];
}
