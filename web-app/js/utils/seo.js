/**
 * Dynamic SEO Head Manager: title, description, canonical, OpenGraph, and JSON-LD
 *
 * Admin SEO overrides (Admin → SEO tab): per-main-route title/description
 * edits are stored in the data layer as `settings.seoPages`
 * ({ [pageKey]: { title?, description? } }, only fields that differ from
 * the defaults below). They are applied on every route change by app.js
 * (applyRouteSeo) AND honoured inside updatePageSeo itself, so a page's
 * own hardcoded updatePageSeo() call can never clobber an admin override
 * for its exact route. Detail routes (/item/:id, /blog/:slug, …) are not
 * in the registry and always keep their item-specific titles.
 *
 * This module deliberately does not import dataService (it is loaded by
 * nearly every page, including the home page): app.js pushes the
 * authoritative settings in via setSeoOverrides() after its dynamic
 * dataService import, and until then overrides are read synchronously
 * from the settings cache dataService maintains in localStorage.
 */

/** Main public routes editable in Admin → SEO. Defaults = current titles. */
export const SEO_PAGES = [
  { key: 'home', path: '/', label: 'Home / Explore',
    title: 'LibraVault — Open Books, Audiobooks, Cinema & Visual Archives',
    description: 'Explore millions of public domain books, classic audiobooks, cinema films, and high-resolution historical images streamed directly from the Internet Archive.' },
  { key: 'books', path: '/books', label: 'Books',
    title: 'Books & Literary Archives | LibraVault',
    description: 'Public domain classics, historical manuscripts, science, philosophy, and illustrated editions.' },
  { key: 'audio', path: '/audio', label: 'Audio',
    title: 'Audiobooks & Sound Studio | LibraVault',
    description: 'Human-read LibriVox audiobooks, vintage radio dramas, lectures, and classical recordings.' },
  { key: 'video', path: '/video', label: 'Video / Cinema',
    title: 'Cinema & Moving Image Vault | LibraVault',
    description: 'Classic feature films, noir cinema, historical documentaries, animation, and open movies.' },
  { key: 'images', path: '/images', label: 'Images',
    title: 'High-Res Visual Gallery | LibraVault',
    description: 'Museum artworks, botanical illustrations, NASA astronomy photography, maps, and vintage posters.' },
  { key: 'software', path: '/software', label: 'Software',
    title: 'Software & Retro Computing Vault | LibraVault',
    description: 'Preserved programs and games for MS-DOS, Apple II, Commodore 64, Amiga, and classic platforms.' },
  { key: 'search', path: '/search', label: 'Search',
    title: 'Search Open Archives | LibraVault',
    description: 'Search millions of books, audiobooks, cinema films, and high-res images directly from the Internet Archive.' },
  { key: 'bengali', path: '/bengali', label: 'Bengali Collection',
    title: 'বাংলা সংগ্রহ · Bengali Collection | LibraVault',
    description: 'Bengali books, audiobooks and films from the Internet Archive — বাংলা বই, অডিও ও ভিডিও এক জায়গায়, free to read, listen and watch on LibraVault.' },
  { key: 'blog', path: '/blog', label: 'Blog',
    title: 'Blog | LibraVault',
    description: 'Guides, reading lists and news from LibraVault — making the most of free books, audiobooks and classic cinema from the Internet Archive.' },
  { key: 'products', path: '/products', label: 'Products / Shop',
    title: 'Shop | LibraVault',
    description: 'The LibraVault shop — reading gear, bundles and supporter goodies that help keep the open archive free for everyone.' },
  { key: 'pro', path: '/pro', label: 'Pro',
    title: 'LibraVault Pro | LibraVault',
    description: 'Go Pro: instant downloads with no countdown, an ad-free waiting page, a gold Pro badge and priority support — while keeping the whole open archive free for everyone.' },
  { key: 'donate', path: '/donate', label: 'Donate',
    title: 'Donate | LibraVault',
    description: 'Support LibraVault with a donation of any size. Your contribution keeps the open library of books, audiobooks and cinema free for every reader.' },
  { key: 'about', path: '/about', label: 'About',
    title: 'About | LibraVault',
    description: 'LibraVault is a free, local-first library for open books, audiobooks, classic cinema and images from the Internet Archive — no account needed.' },
  { key: 'faq', path: '/faq', label: 'FAQ',
    title: 'FAQ | LibraVault',
    description: 'LibraVault frequently asked questions: downloads, Pro, Safe Mode, copyright and licences, accounts and privacy.' },
  { key: 'features', path: '/features', label: 'Features',
    title: 'Features | LibraVault',
    description: 'Everything LibraVault can do today — books, audiobooks, cinema, reader, players, library, PWA — and what is coming next.' },
  { key: 'updates', path: '/updates', label: 'Updates',
    title: 'Updates & Version History | LibraVault',
    description: 'Every LibraVault release on one public timeline — new features, improvements and fixes, version by version.' },
  { key: 'leaderboard', path: '/leaderboard', label: 'Leaderboard',
    title: 'Reading Leaderboard | LibraVault',
    description: 'Daily reading streaks and points — see who is keeping the flame alive on LibraVault.' },
  { key: 'library', path: '/library', label: 'My Library',
    title: 'My Library | LibraVault',
    description: 'Your personal bookmarks, watch later queue, followed creators, and browsing history stored privately in your browser.' },
  { key: 'tools', path: '/tools', label: 'Studio Tools',
    title: 'Studio Tools & JSON Backup | LibraVault',
    description: 'Track your daily reading goal, generate academic citations, customize Dark/Light theme, and export/import local JSON backups.' },
  { key: 'contact', path: '/contact', label: 'Contact',
    title: 'Contact | LibraVault',
    description: 'Contact the LibraVault team — questions, bug reports, feedback and copyright requests. Email contact@ebookmela.co.in.' },
  { key: 'privacy', path: '/privacy', label: 'Privacy Policy',
    title: 'Privacy Policy | LibraVault',
    description: 'LibraVault privacy policy: local-first storage, no data sale, what archive.org receives, cookies, ads, and your choices.' },
  { key: 'terms', path: '/terms', label: 'Terms of Use',
    title: 'Terms of Use | LibraVault',
    description: 'LibraVault terms of use: the service, archive.org content and licences, acceptable use, downloads, Pro and donations.' },
  { key: 'dmca', path: '/dmca', label: 'Copyright & DMCA',
    title: 'Copyright & DMCA Removal | LibraVault',
    description: 'How rights holders request removal from LibraVault: what to send, where to send it, and how we review and act on copyright notices.' }
];

const SEO_BY_KEY = new Map(SEO_PAGES.map((p) => [p.key, p]));
const SEO_BY_PATH = new Map(SEO_PAGES.map((p) => [p.path, p]));

/** Length caps for stored overrides (meta description is cut at 160). */
export const SEO_TITLE_MAX = 140;
export const SEO_DESCRIPTION_MAX = 320;

/**
 * Keep only known page keys with non-empty string fields that actually
 * differ from the default — a stored override therefore always means
 * "customised", and resetting a page is just deleting its key.
 */
export function sanitizeSeoOverrides(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [key, value] of Object.entries(raw)) {
    const page = SEO_BY_KEY.get(key);
    if (!page || !value || typeof value !== 'object') continue;
    const entry = {};
    const title = String(value.title || '').replace(/\s+/g, ' ').trim().slice(0, SEO_TITLE_MAX);
    const description = String(value.description || '').replace(/\s+/g, ' ').trim().slice(0, SEO_DESCRIPTION_MAX);
    if (title && title !== page.title) entry.title = title;
    if (description && description !== page.description) entry.description = description;
    if (entry.title || entry.description) out[key] = entry;
  }
  return out;
}

/* In-memory overrides pushed by app.js / the Admin SEO tab. Null means
   "not pushed yet — fall back to the localStorage settings cache". */
let pushedOverrides = null;

export function setSeoOverrides(raw) {
  pushedOverrides = sanitizeSeoOverrides(raw);
  return { ...pushedOverrides };
}

function readStoredOverrides() {
  try {
    // dataService writes this cache on every saveSettings() in both demo
    // and Firebase mode, so a present seoPages (even {}) is authoritative.
    const cache = JSON.parse(localStorage.getItem('libravault_settings_cache_v1') || 'null');
    if (cache && typeof cache === 'object' && 'seoPages' in cache) {
      return sanitizeSeoOverrides(cache.seoPages);
    }
    const db = JSON.parse(localStorage.getItem('libravault_db_v1') || 'null');
    return sanitizeSeoOverrides(db?.settings?.seoPages);
  } catch {
    return {};
  }
}

export function getSeoOverrides() {
  return pushedOverrides ? { ...pushedOverrides } : readStoredOverrides();
}

const normalizePath = (pathname) => {
  const p = String(pathname || '/').split('?')[0];
  return p.length > 1 ? p.replace(/\/+$/, '') : '/';
};

export function seoPageForPath(pathname) {
  return SEO_BY_PATH.get(normalizePath(pathname)) || null;
}

/** Effective title/description for a registry page (override or default). */
export function resolveSeoPage(page, overrides = getSeoOverrides()) {
  if (!page) return null;
  const entry = overrides[page.key] || {};
  return {
    ...page,
    title: entry.title || page.title,
    description: entry.description || page.description,
    customized: Boolean(entry.title || entry.description)
  };
}

/** The exact document.title updatePageSeo will produce for a title. */
export function effectiveSeoTitle(title) {
  const t = String(title || '').trim();
  return t.includes('LibraVault') ? t : `${t} | LibraVault`;
}

function currentPathname() {
  try {
    if (window.location.protocol === 'file:') {
      return window.location.hash.replace(/^#/, '').split('?')[0] || '/';
    }
    return window.location.pathname || '/';
  } catch {
    return '/';
  }
}

/* ── structured-data helpers ─────────────────────────────────────
 * Google's Rich Results Test renders JS, so the client graph below
 * REPLACES the server-injected graph (functions/_botBody.js) in the
 * rendered DOM. It must therefore carry the same detectable items:
 * a valid BreadcrumbList on every non-home page (the one rich
 * result every page type here qualifies for) plus the page's own
 * typed node(s). AudioObject/FAQPage/CollectionPage alone detect
 * as "No items" — Google only reports supported rich-result types.
 */

const SITE_ORIGIN = 'https://ebookmela.co.in';

export function siteOrigin() {
  try {
    return window.location.protocol.startsWith('http')
      ? window.location.origin : SITE_ORIGIN;
  } catch { return SITE_ORIGIN; }
}

/** Seconds → ISO 8601 duration (PT1H2M3S), or undefined. */
export function isoDurationFromSeconds(seconds) {
  const total = Math.round(Number(seconds));
  if (!Number.isFinite(total) || total <= 0) return undefined;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `PT${h ? `${h}H` : ''}${m ? `${m}M` : ''}${s || (!h && !m) ? `${s}S` : ''}`;
}

/**
 * aggregateRating + review nodes from REAL archive.org reviews
 * only (item.reviews from getItemMetadata). Returns {} when there
 * is no star-rated review — ratings are never fabricated. Attach
 * to a Google review-snippet-eligible type (Book, Movie,
 * MusicRecording, MediaObject subtype incl. Audiobook/ImageObject,
 * SoftwareApplication).
 */
export function reviewJsonLd(reviews) {
  const rated = (Array.isArray(reviews) ? reviews : [])
    .filter((r) => Number(r?.stars) >= 1 && Number(r?.stars) <= 5);
  if (!rated.length) return {};
  const avg = rated.reduce((a, r) => a + Number(r.stars), 0) / rated.length;
  return {
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: Math.round(avg * 10) / 10,
      reviewCount: rated.length,
      bestRating: 5,
      worstRating: 1
    },
    review: rated.slice(0, 3).map((r) => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: String(r.reviewer || 'Archive reader').slice(0, 90) },
      reviewRating: {
        '@type': 'Rating', ratingValue: Number(r.stars), bestRating: 5, worstRating: 1
      },
      ...(r.title ? { name: String(r.title).slice(0, 140) } : {}),
      ...(r.body ? { reviewBody: String(r.body).slice(0, 500) } : {}),
      ...(/^\d{4}-\d{2}-\d{2}/.test(String(r.date || ''))
        ? { datePublished: String(r.date).slice(0, 10) } : {})
    }))
  };
}

/** Route segment → hub crumb [path, label] for typed item pages. */
const CRUMB_HUBS = {
  book: ['/books', 'Books'], read: ['/books', 'Books'],
  watch: ['/video', 'Cinema & Video'],
  audio: ['/audio', 'Audiobooks & Audio'],
  image: ['/images', 'Images'], software: ['/software', 'Software'],
  item: ['/books', 'Books'], creator: ['/books', 'Books'],
  blog: ['/blog', 'Blog']
};
const CRUMB_LABELS = {
  books: 'Books', audio: 'Audiobooks', video: 'Cinema & Films',
  images: 'Images', software: 'Software', bengali: 'Bengali Collection',
  collections: 'Collections', search: 'Search', blog: 'Blog',
  about: 'About', faq: 'FAQ', features: 'Features', updates: 'Updates',
  products: 'Shop', pro: 'Pro', donate: 'Donate', contact: 'Contact',
  privacy: 'Privacy Policy', terms: 'Terms of Use', dmca: 'Copyright & DMCA'
};

/**
 * BreadcrumbList for the current route, or null on the home page.
 * Item routes: Home › Hub › <page title>. Hub/static routes:
 * Home › <label>. Every item URL is absolute, as Google requires.
 */
export function breadcrumbJsonLd(pageTitle, pathname = currentPathname()) {
  const path = normalizePath(pathname);
  if (path === '/') return null;
  const origin = siteOrigin();
  const segments = path.split('/').filter(Boolean);
  const leaf = String(pageTitle || '')
    .replace(/\s*\|\s*LibraVault.*$/i, '')
    .replace(/\s*—\s*(Studio Audio|Watch|High-Res Image)$/i, '')
    .trim();
  const crumbs = [['LibraVault', `${origin}/`]];
  const hub = segments.length > 1 ? CRUMB_HUBS[segments[0]] : null;
  if (hub) crumbs.push([hub[1], `${origin}${hub[0]}`]);
  const leafName = segments.length > 1
    ? (leaf || segments[segments.length - 1])
    : (CRUMB_LABELS[segments[0]] || leaf || segments[0]);
  crumbs.push([leafName, `${origin}${path}`]);
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([name, item], i) => ({
      '@type': 'ListItem', position: i + 1, name, item
    }))
  };
}

/** WebSite + Organization nodes (home page / default graph). */
export function siteJsonLdNodes(description) {
  const origin = siteOrigin();
  return [
    {
      '@type': 'WebSite',
      '@id': `${origin}/#website`,
      name: 'LibraVault',
      url: `${origin}/`,
      ...(description ? { description } : {}),
      publisher: { '@id': `${origin}/#organization` },
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${origin}/search?q={search_term_string}`
        },
        'query-input': 'required name=search_term_string'
      }
    },
    {
      '@type': 'Organization',
      '@id': `${origin}/#organization`,
      name: 'LibraVault',
      url: `${origin}/`,
      logo: `${origin}/icons/icon-512.png`
    }
  ];
}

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
  jsonLd = null,
  // Typed canonical path (e.g. /software/:id) when the page was opened via
  // a non-canonical alias like /item/:id; defaults to the current pathname.
  canonicalPath = null
} = {}) {
  // Admin override for this exact main route wins over the page's own
  // hardcoded title/description (image/type/JSON-LD stay the page's).
  const page = seoPageForPath(currentPathname());
  if (page) {
    const entry = getSeoOverrides()[page.key];
    if (entry?.title) title = entry.title;
    if (entry?.description) description = entry.description;
  }

  const fullTitle = effectiveSeoTitle(title);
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
    const url = window.location.origin + (canonicalPath || window.location.pathname);
    canonical.setAttribute('href', url);
    setMeta('property', 'og:url', url);
  }

  const ldEl = document.getElementById('ld-json-root');
  if (ldEl) {
    // Normalise whatever the page passed (single node or @graph)
    // into one @graph and guarantee a detectable BreadcrumbList
    // on non-home pages — the rendered DOM is what Google's Rich
    // Results Test reads, and unsupported types alone (AudioObject,
    // FAQPage, CollectionPage) report "No items detected".
    let nodes;
    if (jsonLd && Array.isArray(jsonLd['@graph'])) {
      nodes = [...jsonLd['@graph']];
    } else if (jsonLd) {
      const { '@context': _ctx, ...node } = jsonLd;
      nodes = [node];
    } else {
      nodes = siteJsonLdNodes(cleanDesc);
    }
    const crumbPath = canonicalPath || currentPathname();
    if (!nodes.some((n) => n && n['@type'] === 'BreadcrumbList')) {
      const breadcrumb = breadcrumbJsonLd(fullTitle, crumbPath);
      if (breadcrumb) nodes.push(breadcrumb);
    }
    ldEl.textContent = JSON.stringify({
      '@context': 'https://schema.org', '@graph': nodes
    });
  }
}

/**
 * Route-change hook (app.js): apply the registry title/description for a
 * main route immediately, before the page handler runs. The handler's own
 * updatePageSeo() then re-applies the same values (override-aware above),
 * so dynamic titles like Search "query" still win when nothing is customised.
 * Returns true when the path is a registry route.
 */
export function applyRouteSeo(pathname) {
  const page = seoPageForPath(pathname);
  if (!page) return false;
  const resolved = resolveSeoPage(page);
  updatePageSeo({ title: resolved.title, description: resolved.description });
  return true;
}
