/**
 * Dynamic SEO Head Manager: title, description, canonical, OpenGraph, and JSON-LD
 */

function setMeta(attr, key, value) {
  if (!value) return;
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', value);
}

export function updatePageSeo({
  title = 'LibraVault — Open Books, Audiobooks, Cinema & Visual Archives',
  description = 'Explore millions of public domain books, audiobooks, cinema films, and high-resolution historical images directly from the Internet Archive.',
  image = 'https://archive.org/services/img/librivoxaudio',
  type = 'website',
  jsonLd = null
} = {}) {
  const fullTitle = title.includes('LibraVault') ? title : `${title} | LibraVault`;
  document.title = fullTitle;

  const cleanDesc = String(description || '').replace(/\s+/g, ' ').slice(0, 160);
  setMeta('name', 'description', cleanDesc);
  setMeta('property', 'og:title', fullTitle);
  setMeta('property', 'og:description', cleanDesc);
  setMeta('property', 'og:type', type);
  setMeta('property', 'og:image', image);
  setMeta('name', 'twitter:title', fullTitle);
  setMeta('name', 'twitter:description', cleanDesc);
  setMeta('name', 'twitter:image', image);

  const canonical = document.getElementById('canonical-link');
  if (canonical && window.location.protocol.startsWith('http')) {
    canonical.setAttribute('href', window.location.origin + window.location.pathname);
  }

  const ldEl = document.getElementById('ld-json-root');
  if (ldEl) {
    const schema = jsonLd || {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'LibraVault',
      description: cleanDesc
    };
    ldEl.textContent = JSON.stringify(schema);
  }
}
