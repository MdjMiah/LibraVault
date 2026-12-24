/**
 * Tag / Archive Collection / Uploader single pages
 * (/tag/:name, /archive-collection/:id, /uploader/:name)
 *
 * One shared page in the creatorPage pattern (header card, live
 * Archive.org grid, Load More) with the searchPage filter pattern:
 * compact panel, Filters button with active-count badge, removable
 * active-filter chips, and a right-side filter drawer — on mobile
 * the drawer is the filter UI, exactly as on /search.
 *
 * Stats: total item count is archive.org's live numFound for the
 * current query/filters. Total downloads has no exact-sum API, so it
 * is the sum of the top 100 items by downloads, labelled approximate
 * (≈, "top N items") unless every matching item fit in that fetch.
 *
 * Filter options are automatic facets aggregated from the loaded
 * results (every doc this page has fetched, deduped): media type,
 * language and subject-tag checkboxes with counts, tags sorted
 * top-first with a "আরো দেখো / Show more" expand. Year is a range,
 * sort is popular/newest (+ rated/oldest, as search/hubs).
 *
 * Filters live in the URL query (?type=&year=&lang=&tag=&sort=,
 * replaceState like search) but the canonical always points at the
 * bare page, so filtered variants never index as duplicates.
 *
 * All three kinds are one searchArchive() query each —
 * subject:"…", collection:…, uploader:"…" — so the mediatype
 * allowlist, Safe Mode licence clause, adult filter and admin item
 * filters in archiveApi.js apply exactly as on search/hubs/creator.
 *
 * Route names: the user-shelf routes /collections and
 * /collection/:id?d= (share) already exist, so an Internet Archive
 * collection lives at /archive-collection/:id to avoid any clash.
 *
 * Clean-slug routing (slug.js, creatorPage pattern): links carry
 * taxonomySlug(kind, exactValue) — /tag/science-fiction,
 * /uploader/tracey_pooh, /archive-collection/feature_films (archive
 * collection/uploader ids are canonical exact, lowercased, even
 * when isCleanSlug() is false for '_'/'@'). A legacy encoded value
 * (/tag/Science%20Fiction, /uploader/Foo%40Bar.COM) is
 * replaceState-redirected to the canonical slug, query preserved,
 * and the exact value it carried drives the query. A clean
 * multi-token slug is reverse-resolved (field-token probe + facet
 * candidates from the returned docs, metadata for uploader) to the
 * exact catalogue value whose slug reproduces it; unresolved slugs
 * fall back to a token-AND clause under a humanized heading, never
 * a dead end. Canonical is always the canonical slug path.
 *
 * Email uploaders (user-approved): the page still opens direct and
 * searches by the exact address internally, but the address is
 * never shown — heading/title/description use the masked display
 * name (uploaderDisplayName: name part, or titled local part) and
 * the page carries a client-side robots noindex (tagged
 * data-lv-uploader-noindex, the 404 pattern in app.js: removed on
 * every route change there, and by this page's own cleanup).
 */
import { searchArchive, sanitizeSolrClause } from '../services/archiveApi.js?v=20261224a';
import { escapeHtml, getInitials, stripHtml, icon, formatCount, uploaderDisplayName, cleanSubjectTags } from '../utils/format.js?v=20261224a';
import { updatePageSeo } from '../utils/seo.js?v=20261224a';
import { renderMediaCard, renderSkeletonCards, bindImageFallbacks } from '../components/ui.js?v=20261224a';
import { taxonomySlug, humanizeSlug, isCleanSlug, slugTokens } from '../services/slug.js?v=20261224a';

const TYPE_OPTS = [
  { id: 'texts', label: 'Books', icon: 'books' },
  { id: 'audio', label: 'Audio', icon: 'audio' },
  { id: 'movies', label: 'Video', icon: 'video' },
  { id: 'image', label: 'Images', icon: 'images' },
  { id: 'software', label: 'Software', icon: 'software' }
];
// URL sort keys (?sort=popular|newest) mapped to Solr sorts; the
// drawer offers the same four orders as search/hubs.
const SORT_OPTS = [
  ['popular', 'downloads desc', 'Most Popular'],
  ['newest', 'date desc', 'Newest First'],
  ['rated', 'avg_rating desc', 'Highest Rated'],
  ['oldest', 'date asc', 'Oldest First']
];
const sortSolr = (key) => (SORT_OPTS.find(([k]) => k === key) || SORT_OPTS[0])[1];
const sortLabel = (key) => (SORT_OPTS.find(([k]) => k === key) || SORT_OPTS[0])[2];
// Accept both the friendly key and a raw Solr value on read.
const normalizeSortKey = (raw) => {
  const v = String(raw || '').trim().toLowerCase();
  const hit = SORT_OPTS.find(([k, solr]) => k === v || solr === v);
  return hit ? hit[0] : 'popular';
};
// ?year=1920 (single year) or ?year=1900-1950 (range); ?from=&to=
// (the search page's spelling) is also honoured on read.
const parseYearParam = (query) => {
  const clean = (v) => (/^\d{3,4}$/.test(String(v || '').trim()) ? String(v).trim() : '');
  const raw = String(query.get('year') || '').trim();
  const m = /^(\d{3,4})(?:\s*[-–]\s*(\d{3,4}))?$/.exec(raw);
  if (m) return { yearFrom: m[1], yearTo: m[2] || m[1] };
  return { yearFrom: clean(query.get('from')), yearTo: clean(query.get('to')) };
};
const LANG_NAMES = {
  ben: 'Bengali', eng: 'English', hin: 'Hindi', spa: 'Spanish', ara: 'Arabic',
  urd: 'Urdu', fre: 'French', fra: 'French', deu: 'German', san: 'Sanskrit',
  tam: 'Tamil', tel: 'Telugu', mar: 'Marathi', guj: 'Gujarati', pan: 'Punjabi',
  kan: 'Kannada', mal: 'Malayalam', ori: 'Odia', asm: 'Assamese', por: 'Portuguese',
  rus: 'Russian', ita: 'Italian', jpn: 'Japanese', kor: 'Korean', chi: 'Chinese'
};
const JUNK_SUBJECTS = new Set(['book', 'books', 'pdf', 'ebook', 'e-book', 'epub', 'text', 'texts', 'archive', 'internet archive', 'opensource', 'community', 'download', 'free', 'read online']);
const TAG_FACET_TOP = 10;
const LANG_FACET_TOP = 12;

/* ------------------------------------------------------------------ */
/* Clean-slug resolution (shared taxonomy pattern, creatorPage)        */
/* ------------------------------------------------------------------ */

/** Replace the path with the canonical slug, keeping ?filters and the
 *  router's history state (lvEntry) intact. Hash-mode (file://)
 *  keeps the query inside the hash, where the router reads it. */
export const replaceUrlPath = (path) => {
  try {
    if (window.location.protocol.startsWith('http')) {
      window.history.replaceState(window.history.state, '', `${path}${window.location.search}`);
    } else {
      const h = window.location.hash.replace(/^#/, '');
      const qs = h.includes('?') ? h.slice(h.indexOf('?')) : '';
      window.history.replaceState(window.history.state, '', `#${path}${qs}`);
    }
  } catch { /* URL cosmetics must never break the page */ }
};

/** Provisional (humanized) heading for a slug before exact resolution. */
export const provisionalSlugName = (slug, kind) => {
  try {
    // Dotted ids (john.doe) humanize as words too; emails stay whole
    // for uploaderDisplayName to handle at the call site.
    const shaped = String(slug || '').includes('@')
      ? slug : String(slug || '').replace(/\./g, '-');
    const h = humanizeSlug(shaped, kind);
    if (h && String(h).trim()) return String(h).trim();
  } catch { /* fall through */ }
  return slugTokens(slug)
    .map((t) => (/^\d+$/.test(t) ? t : t.charAt(0).toUpperCase() + t.slice(1)))
    .join(' ') || String(slug || '');
};

const SLUG_STOP = new Set(['and', 'the', 'of', 'for', 'in', 'on', 'a', 'an', 'to']);
const strongSlugTokens = (slug) => {
  const tokens = slugTokens(slug);
  const strong = tokens.filter((t) => (t.length >= 2 || /^\d+$/.test(t)) && !SLUG_STOP.has(t));
  return strong.length ? strong : tokens;
};

/**
 * Field token clause for a slug. AND form is the working fallback
 * query (a trailing-s token also tries its singular, so
 * childrens-books still matches a "Children's Books" subject whose
 * tokens are children/s/books); OR form is the wide probe used only
 * to gather exact-value candidates, never as the catalog query.
 */
export const slugTokenClause = (field, slug, joiner = 'AND') => {
  const parts = strongSlugTokens(slug).map((t) => {
    const clean = sanitizeSolrClause(t);
    if (!clean) return '';
    if (joiner === 'AND' && t.length > 4 && t.endsWith('s') && !t.endsWith('ss')) {
      const singular = sanitizeSolrClause(t.slice(0, -1));
      if (singular && singular !== clean) return `(${clean} OR ${singular})`;
    }
    return clean;
  }).filter(Boolean);
  return parts.length ? `${field}:(${parts.join(` ${joiner} `)})` : '';
};

/** Facet candidates straight from advancedsearch (best-effort:
 *  archive.org may ignore facet params, then docs/metadata carry). */
async function fetchFacetCandidates(field, clause) {
  try {
    const params = new URLSearchParams();
    params.set('q', `(${clause}) AND mediatype:(texts OR audio OR movies OR image OR software)`);
    params.set('facet', 'true');
    params.append('facet.field', field);
    params.set('facet.limit', '50');
    params.set('facet.mincount', '1');
    params.set('rows', '0');
    params.set('output', 'json');
    const res = await fetch(`https://archive.org/advancedsearch.php?${params.toString()}`);
    if (!res.ok) return [];
    const json = await res.json();
    const flat = json?.facet_counts?.facet_fields?.[field];
    if (Array.isArray(flat)) {
      const out = [];
      for (let i = 0; i + 1 < flat.length; i += 2) {
        if (flat[i]) out.push({ name: String(flat[i]), count: Number(flat[i + 1]) || 0 });
      }
      return out;
    }
    const shaped = json?.facets?.[field];
    if (Array.isArray(shaped)) {
      return shaped.map((f) => ({
        name: String(f?.value ?? f?.name ?? ''), count: Number(f?.count) || 0
      })).filter((f) => f.name);
    }
    if (shaped && typeof shaped === 'object') {
      return Object.entries(shaped).map(([name, count]) => ({
        name, count: Number(count) || 0
      }));
    }
  } catch { /* facet route is best-effort */ }
  return [];
}

/** Exact-value candidates carried by one search doc for a field. */
const docCandidates = (doc, field) => {
  if (field === 'subject') {
    const raw = (doc.subjects || []).flatMap((v) => String(v).split(/[;|]/));
    return [...raw, ...cleanSubjectTags(doc.subjects)];
  }
  if (field === 'collection') return doc.collections || [];
  const v = doc[field];
  return Array.isArray(v) ? v : (v ? [v] : []);
};

/**
 * Reverse-resolve a clean multi-token taxonomy slug to its exact
 * archive value. A candidate verifies only when its own canonical
 * slug reproduces the incoming slug (collection/uploader ids also
 * match their hyphenated form, so feature-films can recover the
 * exact id feature_films — the caller then canonicalises to it).
 * Candidates: field facet + returned docs, then item metadata for
 * fields search docs do not carry (publisher/uploader). Unresolved
 * slugs return the token-AND clause + humanized name.
 * Returns { exactName, clause, resolved, docs }.
 */
export async function resolveTaxonomySlug({ kind, field, slug }) {
  const fallback = {
    exactName: provisionalSlugName(slug, kind),
    clause: slugTokenClause(field, slug, 'AND'),
    resolved: false,
    docs: []
  };
  if (slugTokens(slug).length < 2 || !fallback.clause) return fallback;
  const probeClause = slugTokenClause(field, slug, 'OR');
  const byName = new Map();
  const addCandidate = (name, count, downloads) => {
    const clean = String(name || '').trim();
    if (!clean) return;
    const prev = byName.get(clean) || { name: clean, count: 0, downloads: 0 };
    prev.count = Math.max(prev.count, Number(count) || 0);
    prev.downloads += Number(downloads) || 0;
    byName.set(clean, prev);
  };
  const verifies = (name) => {
    const candSlug = taxonomySlug(kind, name);
    return Boolean(candSlug) && (candSlug === slug ||
      candSlug.replace(/[_ .]+/g, '-') === slug);
  };
  const pickExact = () => [...byName.values()]
    .filter((c) => verifies(c.name))
    .sort((a, b) => (b.count - a.count) || (b.downloads - a.downloads) ||
      (a.name.length - b.name.length))[0] || null;
  const exactClause = (name) => (field === 'collection' &&
      /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name)
    ? `collection:${name.toLowerCase()}`
    : `${field}:("${sanitizeSolrClause(name)}")`);

  let docs = [];
  try {
    const [docsRes, facetCands] = await Promise.all([
      searchArchive({ query: probeClause, sort: 'downloads desc', rows: 100, page: 1 })
        .catch(() => ({ docs: [] })),
      fetchFacetCandidates(field, probeClause)
    ]);
    docs = docsRes.docs || [];
    facetCands.forEach((c) => addCandidate(c.name, c.count, 0));
    docs.forEach((d) => docCandidates(d, field)
      .forEach((v) => addCandidate(v, 1, d.downloads)));
  } catch { /* probe failure: token fallback below */ }

  let best = pickExact();
  if (!best && (field === 'publisher' || field === 'uploader') && docs.length) {
    // Search docs carry no publisher/uploader field — read it from
    // the top probe items' metadata instead (bounded, parallel).
    const metas = await Promise.all(docs.slice(0, 8).map((d) =>
      fetch(`https://archive.org/metadata/${encodeURIComponent(d.identifier)}`)
        .then((r) => (r.ok ? r.json() : null)).catch(() => null)));
    metas.forEach((data) => {
      const v = data?.metadata?.[field];
      (Array.isArray(v) ? v : [v]).forEach((name) => addCandidate(name, 1, 0));
    });
    best = pickExact();
  }
  if (best) {
    return { exactName: best.name, clause: exactClause(best.name), resolved: true, docs };
  }
  return { ...fallback, docs };
}

/* ------------------------------------------------------------------ */
/* Email-uploader privacy: masked display + client-side noindex       */
/* ------------------------------------------------------------------ */

/** Plain address or the catalogue 'Name <address>' spelling. A
 *  leading-'@' profile username ('@john.doe') is NOT an email. */
const EMAIL_VALUE_RE = /^(?:[^<>]+<\s*)?[^<>\s@]+@[^<>\s@]+\.[^<>\s@]+(?:\s*>)?$/;
const isEmailValue = (value) => EMAIL_VALUE_RE.test(String(value || '').trim());
/** The address inside a 'Name <address>' value, else ''. */
const namedEmailAddress = (value) =>
  (/^[^<>]+<\s*([^<>\s@]+@[^<>\s@]+\.[^<>\s@]+)\s*>$/
    .exec(String(value || '').trim())?.[1] || '').toLowerCase();
/** Hand-typed email slug ('john-doe-gmail-com') before resolution:
 *  returns the local-part slug so the provisional heading/title can
 *  stay masked (no domain words) until the exact value resolves. */
const EMAIL_SLUG_RE = /^(.+)-(?:gmail|googlemail|yahoo|hotmail|outlook|live|msn|icloud|aol|protonmail|proton|rediffmail|yandex|gmx|zoho|mail)-(?:com|net|org|in|co-in|co-uk|com-au|de|ru)$/;
const emailSlugLocalPart = (slug) => EMAIL_SLUG_RE.exec(String(slug || ''))?.[1] || '';

/* Ownership token for the tagged robots meta: each taxonomy render
 * claims a fresh token, so a slow page resolving after the visitor
 * has moved on can never set/remove the meta under the new page
 * (the router also drops the tagged meta on every route change —
 * app.js, beside the 404 tag — and the page cleanup removes it). */
let uploaderRobotsSeq = 0;
const syncUploaderRobots = (token, noindex) => {
  if (token !== uploaderRobotsSeq) return; // a newer page owns the head
  try {
    if (!noindex) {
      document.querySelector('meta[name="robots"][data-lv-uploader-noindex]')?.remove();
      return;
    }
    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement('meta');
      robots.name = 'robots';
      document.head.appendChild(robots);
    }
    robots.content = 'noindex,follow';
    robots.dataset.lvUploaderNoindex = '1';
  } catch { /* meta cosmetics must never break the page */ }
};

const KIND = {
  tag: {
    route: 'tag',
    eyebrow: 'Subject Tag • Open Archive',
    heading: (name) => `#${name}`,
    title: (name) => `${name} — Books, Audio & Films`,
    description: (name) =>
      `Explore books, audiobooks, films and images tagged “${name}” in the Internet Archive, free on LibraVault.`,
    query: (name) => `subject:("${sanitizeSolrClause(name)}")`,
    countLabel: (name) => `archived works tagged “${name}”`,
    emptyText: (name) => `No works are tagged “${name}” yet — try a related search or browse a media hub instead.`,
    tagFilterLabel: 'Narrow by another tag'
  },
  'archive-collection': {
    route: 'archive-collection',
    eyebrow: 'Internet Archive Collection',
    heading: (name) => name,
    title: (name) => `${name} — Archive Collection`,
    description: (name) =>
      `Browse the Internet Archive collection “${name}” — books, audiobooks, films and images, free on LibraVault.`,
    // Collection ids are slugs (librivoxaudio, feature_films): query
    // them bare as collection:<id>; anything unusual falls back to a
    // quoted, sanitised clause so the Solr query can never break out.
    query: (name) => (/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name)
      ? `collection:${name}`
      : `collection:("${sanitizeSolrClause(name)}")`),
    countLabel: (name) => `archived works in the “${name}” collection`,
    emptyText: (name) => `The “${name}” collection has no works LibraVault can show — try search or a media hub instead.`,
    tagFilterLabel: 'Filter by tag'
  },
  uploader: {
    route: 'uploader',
    eyebrow: 'Archive Uploader',
    heading: (name) => name,
    title: (name) => `Uploads by ${name}`,
    description: (name) =>
      `Books, audiobooks, films and images uploaded to the Internet Archive by ${name}, free on LibraVault.`,
    query: (name) => `uploader:("${sanitizeSolrClause(name)}")`,
    countLabel: (name) => `archived works uploaded by ${name}`,
    emptyText: (name) => `No works uploaded by “${name}” were found — try search or a media hub instead.`,
    tagFilterLabel: 'Filter by tag'
  }
};

export async function renderTaxonomyPage({ root, params, query, kind }) {
  const cfg = KIND[kind] || KIND.tag;
  const slugKind = kind === 'archive-collection' ? 'collection' : kind;
  const field = kind === 'tag' ? 'subject'
    : kind === 'archive-collection' ? 'collection' : 'uploader';
  const rawName = String(params.name || params.id || '').trim();
  // Canonical slug segment, inserted as-is (slug.js: percent-encoded
  // non-Latin fallbacks must never be re-encoded; collection/uploader
  // ids keep their exact lowercased form, '_'/'@' included).
  let slug = taxonomySlug(slugKind, rawName);
  let canonicalPath = slug
    ? `/${cfg.route}/${slug}`
    : `/${cfg.route}/${encodeURIComponent(rawName)}`;
  // Old non-clean URL -> canonical slug, client replace (no extra
  // history entry), filter query preserved.
  if (rawName && slug && rawName !== slug) replaceUrlPath(canonicalPath);

  // Slug-variant params (clean, or case/underscore/plus variants of a
  // clean slug) reverse-resolve; anything carrying spaces/commas is a
  // legacy exact value and is used as-is. Collection/uploader ids
  // with '_'/'@'/'.' are canonical exact ids, never slug variants.
  const slugVariant = kind === 'tag' && Boolean(rawName) &&
    !/[\s,;]/.test(rawName) && isCleanSlug(slug) &&
    rawName.toLowerCase().replace(/[_+]+/g, '-') === slug;
  // A legacy collection phrase ("Feature Films") is not an id, so it
  // resolves from its slug exactly like a clean slug does.
  let needsResolve = Boolean(slug) && slugTokens(slug).length > 1 &&
    (isCleanSlug(rawName) || slugVariant ||
      (kind === 'archive-collection' && isCleanSlug(slug)));
  let queryValue = rawName;
  let baseClause = '';
  // Display text only: an email uploader shows as a name, never the
  // raw address; a clean slug shows humanized until exact resolution.
  let displayName = '';
  // Email-uploader privacy state (masked display + noindex below).
  // Claimed for every taxonomy render so a stale uploader page can
  // never touch the robots meta under a newer page.
  const robotsToken = ++uploaderRobotsSeq;
  let emailUploader = false;
  const namedEmail = kind === 'uploader' ? namedEmailAddress(rawName) : '';
  if (namedEmail) {
    // 'Name <address>' catalogue spelling: query the exact address
    // internally, display only the name part, canonicalise the URL
    // to the plain email-uploader form like every other address.
    needsResolve = false;
    emailUploader = true;
    queryValue = namedEmail;
    displayName = uploaderDisplayName(rawName);
    baseClause = cfg.query(namedEmail);
    slug = namedEmail;
    canonicalPath = `/${cfg.route}/${slug}`;
    replaceUrlPath(canonicalPath);
  } else if (!rawName || !slug) {
    displayName = kind === 'uploader' && isEmailValue(rawName)
      ? uploaderDisplayName(rawName) : rawName;
    baseClause = cfg.query(rawName);
  } else if (needsResolve) {
    // A hand-typed email slug (john-doe-gmail-com) is masked from
    // the first paint — local part only, no domain words in the
    // heading/title — and noindexed until resolution proves the
    // exact value is not an address.
    const emailLocal = kind === 'uploader' ? emailSlugLocalPart(slug) : '';
    emailUploader = Boolean(emailLocal);
    displayName = provisionalSlugName(emailLocal || slug, slugKind);
    baseClause = slugTokenClause(field, slug, 'AND');
    queryValue = displayName;
  } else if (isCleanSlug(rawName) || slugVariant) {
    // Single-token clean slug: the token itself is the query value.
    queryValue = slug;
    displayName = provisionalSlugName(slug, slugKind);
    baseClause = cfg.query(slug);
  } else {
    // Legacy exact value, or canonical collection/uploader id
    // (slug is its exact lowercased form). A leading '@' on an
    // uploader is the archive.org profile spelling of the username.
    queryValue = kind === 'tag' ? rawName : slug;
    displayName = kind === 'uploader'
      ? (queryValue.includes('@')
        ? uploaderDisplayName(queryValue)
        : provisionalSlugName(slug, slugKind))
      : kind === 'archive-collection'
        ? provisionalSlugName(slug, slugKind)
        : rawName;
    baseClause = cfg.query(queryValue);
  }
  // Plain-address uploader (canonical /uploader/<address> or a legacy
  // encoded spelling): displayName above is already the masked name;
  // add the client-side noindex before SEO/paint so a JS-rendered
  // read sees masked title + noindex together. The exact address
  // stays only in the internal query clause (and the URL itself).
  if (kind === 'uploader' && !emailUploader) {
    emailUploader = isEmailValue(rawName) || isEmailValue(queryValue);
  }
  if (kind === 'uploader') syncUploaderRobots(robotsToken, emailUploader);
  const q = query || new URLSearchParams();

  // Uploader avatar: archive.org serves a real profile picture at
  // https://archive.org/services/img/@<username> (verified 2026-12-19:
  // @brewster/@tracey_pooh return the account photo as JPEG; accounts
  // without a photo 302 to the generic /images/person2.png, which the
  // onload check below swaps for initials). Only a username-shaped
  // uploader value gets an avatar — an email uploader's local part is
  // NOT assumed to be the username (that could show the wrong person).
  let uploaderUsername = kind === 'uploader' && !needsResolve
    ? (/^@([A-Za-z0-9][A-Za-z0-9_.-]*)$/.exec(queryValue)?.[1]
      || (/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(queryValue) && !queryValue.includes('@')
        ? queryValue : ''))
    : '';
  const uploaderAvatarUrl = () => (uploaderUsername
    ? `https://archive.org/services/img/@${encodeURIComponent(uploaderUsername)}`
    : '');

  // Filter state, seeded from the URL query (shareable filtered views).
  // type/lang are comma lists (codes never contain commas); tag repeats
  // (?tag=a&tag=b) because subject names themselves may contain commas.
  const types = new Set(String(q.get('type') || '').split(',')
    .map((v) => v.trim()).filter((v) => TYPE_OPTS.some((t) => t.id === v)));
  const langs = new Set(String(q.get('lang') || '').split(',')
    .map((v) => v.trim().slice(0, 30)).filter(Boolean));
  const tags = new Set(q.getAll('tag').map((v) => v.trim().slice(0, 80)).filter(Boolean));
  let sortKey = normalizeSortKey(q.get('sort'));
  let { yearFrom, yearTo } = parseYearParam(q);
  let page = 1;
  let loading = false;
  let statsSeq = 0;
  let tagsExpanded = false;
  let langsExpanded = false;

  // Facet pool: every doc this page has loaded (deduped), the source
  // of the automatic checkbox options + counts. It only grows (Load
  // More, filter changes) so options never vanish under the visitor.
  const facetPool = new Map();
  const poolAdd = (docs) => docs.forEach((d) => {
    if (d.identifier && !facetPool.has(d.identifier)) facetPool.set(d.identifier, d);
  });
  const facetCounts = () => {
    const subjects = new Map();
    const languages = new Map();
    const mediatypes = new Map();
    const ownSlug = kind === 'tag' ? slug : '';
    for (const d of facetPool.values()) {
      mediatypes.set(d.mediatype, (mediatypes.get(d.mediatype) || 0) + 1);
      String(d.language || '').split(/[,;\s]+/).map((v) => v.trim().toLowerCase())
        .filter((v) => v.length >= 2)
        .forEach((v) => languages.set(v, (languages.get(v) || 0) + 1));
      cleanSubjectTags(d.subjects).forEach((v) => {
        const low = v.toLowerCase();
        if (v.length < 3 || JUNK_SUBJECTS.has(low) || low.startsWith('fav-') || taxonomySlug('tag', v) === ownSlug) return;
        subjects.set(v, (subjects.get(v) || 0) + 1);
      });
    }
    const sorted = (m) => [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    return { subjects: sorted(subjects), languages: sorted(languages), mediatypes };
  };

  const applySeo = (displayName, description) => updatePageSeo({
    title: cfg.title(displayName),
    description: description || cfg.description(displayName),
    // Canonical is ALWAYS the bare page — ?type=&year=&lang=&tag=&sort=
    // variants are the same collection, never duplicate index entries.
    canonicalPath,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: cfg.title(displayName),
      description: description || cfg.description(displayName),
      url: window.location.protocol.startsWith('http')
        ? `${window.location.origin}${canonicalPath}`
        : canonicalPath,
      isPartOf: { '@type': 'WebSite', name: 'LibraVault' }
    }
  });
  applySeo(displayName);

  root.innerHTML = `
    <style>
      /* Compact filter panel + drawer: same pattern as searchPage */
      .taxonomy-panel{padding:14px 16px !important;margin-bottom:16px}
      .taxonomy-head-row{display:flex;gap:8px;align-items:center;flex-wrap:nowrap}
      .taxonomy-head-row .taxonomy-panel-label{flex:1 1 auto;min-width:0}
      .taxonomy-avatar{position:relative;width:96px;height:96px;flex:0 0 auto}
      .taxonomy-avatar .avatar-circle{position:absolute;inset:0;width:96px;height:96px;font-size:2rem}
      .taxonomy-avatar img{position:absolute;inset:0;width:96px;height:96px;border-radius:50%;object-fit:cover;object-position:center;border:2px solid var(--brand-gold-border);background:var(--pill-bg)}
      @media (max-width:480px){.taxonomy-avatar,.taxonomy-avatar .avatar-circle,.taxonomy-avatar img{width:72px;height:72px}}
      #taxonomy-filter-btn{flex:0 0 auto;min-height:44px;position:relative;white-space:nowrap}
      .filter-count-badge{display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:var(--brand-gold);color:var(--text-inverse);font-size:.72rem;font-weight:700;line-height:1}
      .filter-count-badge[hidden]{display:none}
      #taxonomy-active-filters{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
      #taxonomy-active-filters:empty{display:none}
      .active-filter-chip{display:inline-flex;align-items:center;gap:7px;min-height:34px;padding:0 8px 0 12px;border-radius:999px;border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);color:var(--text-primary);font-size:.82rem;cursor:pointer}
      .active-filter-chip .af-x{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:var(--pill-bg)}
      .active-filter-chip:hover .af-x{background:var(--pill-bg-hover)}
      .filter-drawer-backdrop{position:fixed;inset:0;background:var(--scrim-dark);backdrop-filter:blur(3px);z-index:1200;opacity:0;pointer-events:none;transition:opacity .25s ease}
      .filter-drawer-backdrop.open{opacity:1;pointer-events:auto}
      .filter-drawer{position:fixed;top:0;right:0;height:100dvh;width:min(360px,92vw);z-index:1201;background:linear-gradient(180deg,var(--card-top),var(--card-bottom));border-left:1px solid var(--card-border);box-shadow:var(--card-shadow);transform:translateX(105%);transition:transform .28s ease;display:flex;flex-direction:column;color:var(--text-primary)}
      .filter-drawer.open{transform:translateX(0)}
      .filter-drawer-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:16px 18px 12px;border-bottom:1px solid var(--divider-subtle)}
      .filter-drawer-head h3{margin:0;font-size:1.05rem;display:flex;align-items:center;gap:8px}
      .filter-drawer-close{width:40px;height:40px;border-radius:50%;border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-primary);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:0 0 auto}
      .filter-drawer-body{flex:1;overflow-y:auto;padding:16px 18px;display:flex;flex-direction:column;gap:20px}
      .filter-section-title{font-size:.72rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:.07em;margin:0 0 9px}
      .filter-stack{display:flex;flex-direction:column;gap:8px}
      .filter-check{display:flex;align-items:center;gap:10px;min-height:42px;padding:0 12px;border:1px solid var(--card-border);border-radius:12px;cursor:pointer;font-size:.92rem;background:var(--pill-bg)}
      .filter-check:has(input:checked){border-color:var(--brand-gold-border);background:var(--brand-gold-soft)}
      .filter-check input{width:18px;height:18px;accent-color:var(--brand-gold);flex:0 0 auto}
      .filter-check .fc-label{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}
      .filter-check .fc-count{flex:0 0 auto;font-size:.78rem;color:var(--text-muted)}
      .filter-facet-scroll{max-height:336px;overflow-y:auto;padding-right:2px}
      .filter-expand-btn{margin-top:8px;min-height:40px;width:100%}
      .filter-drawer select,.filter-drawer input[type="text"],.filter-drawer input[type="number"]{width:100%;min-height:44px;box-sizing:border-box}
      .filter-year-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
      .filter-drawer-foot{display:flex;gap:10px;padding:14px 18px calc(14px + env(safe-area-inset-bottom));border-top:1px solid var(--divider-subtle)}
      .filter-drawer-foot .btn-glass,.filter-drawer-foot .btn-gold{flex:1 1 0;min-width:0;min-height:48px;padding:0 18px;justify-content:center;white-space:nowrap}
      @media (prefers-reduced-motion:reduce){.filter-drawer,.filter-drawer-backdrop{transition:none}}
    </style>
    <section class="surface-card fade-in-up" style="display:flex;flex-wrap:wrap;align-items:center;gap:18px">
      <div style="display:flex;align-items:center;gap:18px;min-width:0">
        ${kind === 'uploader' ? `
        <div class="taxonomy-avatar" id="taxonomy-avatar">
          <div class="avatar-circle" id="taxonomy-avatar-initials" aria-hidden="true">${escapeHtml(getInitials(uploaderUsername || displayName))}</div>
          ${uploaderAvatarUrl() ? `<img id="taxonomy-avatar-img" src="${escapeHtml(uploaderAvatarUrl())}" alt="Profile picture of ${escapeHtml(uploaderUsername)}" width="96" height="96" loading="lazy" decoding="async" onerror="this.remove()" />` : ''}
        </div>` : `<div class="avatar-circle xl" aria-hidden="true">${escapeHtml(kind === 'tag' ? '#' : getInitials(displayName))}</div>`}
        <div style="min-width:0">
          <div class="section-eyebrow">${cfg.eyebrow}</div>
          <h1 id="taxonomy-heading" style="margin:0;font-family:var(--font-editorial);font-size:clamp(1.4rem,2.6vw,2rem);overflow-wrap:anywhere">${escapeHtml(cfg.heading(displayName))}</h1>
          ${kind === 'uploader' ? `<div id="taxonomy-uploader-sub" style="margin-top:4px;font-size:0.88rem;color:var(--text-muted)">${uploaderUsername
            ? `@${escapeHtml(uploaderUsername)} · Internet Archive contributor · <a href="https://archive.org/details/@${encodeURIComponent(uploaderUsername)}" target="_blank" rel="noopener noreferrer" style="color:var(--brand-gold)">Archive.org profile ${icon('external', 12)}</a>`
            : 'Internet Archive contributor'}</div>` : ''}
          <p id="taxonomy-subtitle" style="margin:6px 0 0;color:var(--text-secondary);max-width:620px;font-size:0.92rem;line-height:1.55">${escapeHtml(cfg.description(displayName))}</p>
          <div id="taxonomy-stats" class="mono-tabular" style="margin-top:10px;font-size:0.95rem;font-weight:600;color:var(--text-primary)" aria-live="polite"></div>
        </div>
      </div>
    </section>

    <div class="surface-card taxonomy-panel">
      <div class="taxonomy-head-row">
        <div class="taxonomy-panel-label" style="font-size:0.85rem;color:var(--text-muted)">Filter by media type, tag, language, year &amp; sort</div>
        <button type="button" id="taxonomy-filter-btn" class="btn-glass" aria-haspopup="dialog">${icon('filter', 18)} Filters <span class="filter-count-badge" id="taxonomy-filter-count" hidden>0</span></button>
      </div>
      <div id="taxonomy-active-filters" aria-label="Active filters"></div>
    </div>

    <div id="taxonomy-grid" class="media-grid"></div>

    <div style="display:flex;justify-content:center;margin-top:24px">
      <button type="button" id="taxonomy-load-more" class="btn-glass hidden">Load More Works</button>
    </div>

    <div class="filter-drawer-backdrop" id="taxonomy-filter-backdrop"></div>
    <aside class="filter-drawer" id="taxonomy-filter-drawer" role="dialog" aria-modal="true" aria-label="Filters" aria-hidden="true">
      <div class="filter-drawer-head">
        <h3>${icon('filter', 18)} Filters</h3>
        <button type="button" class="filter-drawer-close" id="taxonomy-filter-close" aria-label="Close filters">${icon('close', 18)}</button>
      </div>
      <div class="filter-drawer-body" id="taxonomy-filter-body"></div>
      <div class="filter-drawer-foot">
        <button type="button" class="btn-glass" id="taxonomy-flt-clear">Clear All</button>
        <button type="button" class="btn-gold" id="taxonomy-flt-apply">Apply Filters</button>
      </div>
    </aside>
  `;

  // Avatar fallback: broken image OR archive.org's generic person2.png
  // placeholder (accounts with no photo) -> initials underneath show.
  // A broken-image icon must never render.
  const avatarImg = root.querySelector('#taxonomy-avatar-img');
  if (avatarImg) {
    const dropAvatar = () => avatarImg.remove();
    avatarImg.addEventListener('error', dropAvatar);
    avatarImg.addEventListener('load', () => {
      if (/\/person2x?\.png(?:[?#]|$)/.test(avatarImg.currentSrc || '')) dropAvatar();
    });
    if (avatarImg.complete && avatarImg.naturalWidth === 0) dropAvatar();
  }

  const grid = root.querySelector('#taxonomy-grid');
  const statsEl = root.querySelector('#taxonomy-stats');
  const loadMoreBtn = root.querySelector('#taxonomy-load-more');
  const drawer = root.querySelector('#taxonomy-filter-drawer');
  const drawerBody = root.querySelector('#taxonomy-filter-body');
  const backdrop = root.querySelector('#taxonomy-filter-backdrop');
  const activeFiltersEl = root.querySelector('#taxonomy-active-filters');
  const filterCountEl = root.querySelector('#taxonomy-filter-count');

  // Filter state in the URL (replaceState, like search) so a filtered
  // view is shareable; defaults are omitted and the canonical above
  // stays on the bare page regardless.
  const syncUrl = () => {
    const p = new URLSearchParams();
    if (types.size) p.set('type', [...types].join(','));
    if (yearFrom || yearTo) {
      p.set('year', yearFrom && yearTo
        ? (yearFrom === yearTo ? yearFrom : `${yearFrom}-${yearTo}`)
        : (yearFrom ? `${yearFrom}-${new Date().getFullYear()}` : `1500-${yearTo}`));
    }
    if (langs.size) p.set('lang', [...langs].join(','));
    tags.forEach((t) => p.append('tag', t));
    if (sortKey !== 'popular') p.set('sort', sortKey);
    const qs = p.toString();
    if (window.location.protocol.startsWith('http')) {
      window.history.replaceState({}, '', `${canonicalPath}${qs ? `?${qs}` : ''}`);
    }
  };

  const activeFilterList = () => {
    const list = [];
    types.forEach((t) => list.push({
      key: `type:${t}`,
      label: TYPE_OPTS.find((o) => o.id === t)?.label || t
    }));
    tags.forEach((t) => list.push({ key: `tag:${t}`, label: `Tag: #${t}` }));
    langs.forEach((l) => list.push({ key: `lang:${l}`, label: `Language: ${LANG_NAMES[l] || l}` }));
    if (yearFrom || yearTo) list.push({ key: 'years', label: `Years: ${yearFrom || '…'}–${yearTo || '…'}` });
    if (sortKey !== 'popular') list.push({ key: 'sort', label: `Sort: ${sortLabel(sortKey)}` });
    return list;
  };
  const hasActiveFilters = () => activeFilterList().length > 0;

  const renderActiveFilters = () => {
    const list = activeFilterList();
    filterCountEl.textContent = String(list.length);
    filterCountEl.hidden = list.length === 0;
    activeFiltersEl.innerHTML = list.map((f) => `
      <button type="button" class="active-filter-chip" data-remove-filter="${escapeHtml(f.key)}" aria-label="Remove filter ${escapeHtml(f.label)}">
        ${escapeHtml(f.label)} <span class="af-x">${icon('close', 12)}</span>
      </button>`).join('');
    activeFiltersEl.querySelectorAll('[data-remove-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.removeFilter;
        if (key.startsWith('type:')) types.delete(key.slice(5));
        else if (key.startsWith('tag:')) tags.delete(key.slice(4));
        else if (key.startsWith('lang:')) langs.delete(key.slice(5));
        else if (key === 'years') { yearFrom = ''; yearTo = ''; }
        else if (key === 'sort') sortKey = 'popular';
        fetchCatalog(true);
      });
    });
  };

  // One searchArchive call shape for grid + stats: selected tags AND
  // together (each narrows), languages OR together, media types OR
  // together (single type uses the mediatype param so the allowlist
  // path in archiveApi stays in charge; several types become an
  // explicit mediatype:(…) clause inside the allowlist).
  const buildSearchArgs = () => {
    const parts = [baseClause];
    tags.forEach((t) => {
      const s = sanitizeSolrClause(t);
      if (s && !(kind === 'tag' && taxonomySlug('tag', t) === slug)) {
        parts.push(`subject:("${s}")`);
      }
    });
    if (langs.size) {
      const clauses = [...langs].map(sanitizeSolrClause).filter(Boolean)
        .map((l) => `"${l}"`).join(' OR ');
      if (clauses) parts.push(`language:(${clauses})`);
    }
    let mediatype = 'all';
    if (types.size === 1) mediatype = [...types][0];
    else if (types.size > 1) parts.push(`mediatype:(${[...types].join(' OR ')})`);
    return { query: parts.join(' AND '), mediatype, yearFrom, yearTo };
  };

  // Total downloads: no exact-sum API exists, so sum the top 100 by
  // downloads for the same query/filters and label it approximate —
  // exact only when the fetch covered every matching item.
  const fetchStats = async (numFound) => {
    const seq = ++statsSeq;
    statsEl.textContent = `${numFound.toLocaleString()} ${cfg.countLabel(displayName)}`;
    try {
      const res = await searchArchive({
        ...buildSearchArgs(), sort: 'downloads desc', rows: 100, page: 1
      });
      if (seq !== statsSeq) return;
      poolAdd(res.docs);
      const sum = res.docs.reduce((acc, d) => acc + (Number(d.downloads) || 0), 0);
      const exact = res.docs.length >= numFound && numFound > 0;
      statsEl.textContent = `${numFound.toLocaleString()} ${cfg.countLabel(displayName)}`
        + (sum > 0
          ? exact
            ? ` · ${formatCount(sum)} downloads`
            : ` · ≈ ${formatCount(sum)} downloads (top ${res.docs.length} items)`
          : '');
    } catch { /* count alone stays — never a broken stats line */ }
  };

  // Never a dead end: an empty taxonomy still offers search + hubs,
  // and a filtered-empty view offers clearing the filters first.
  const emptyHtml = () => {
    const filtered = hasActiveFilters();
    return `
    <div class="empty-state" style="grid-column:1/-1">
      <h3>Nothing found — কিছু পাওয়া যায়নি</h3>
      <p>${filtered
        ? 'No works match these filters — clear them or try a broader combination.'
        : escapeHtml(cfg.emptyText(displayName))}</p>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:12px">
        ${filtered ? '<button type="button" class="btn-gold" id="taxonomy-clear-filters">Clear Filters</button>' : ''}
        <a href="/search?q=${encodeURIComponent(displayName)}" class="${filtered ? 'btn-glass' : 'btn-gold'}" data-nav>Search “${escapeHtml(displayName)}”</a>
        <a href="/books" class="btn-glass" data-nav>Browse Books</a>
        <a href="/audio" class="btn-glass" data-nav>Browse Audio</a>
        <a href="/" class="btn-glass" data-nav>Explore Archives</a>
      </div>
    </div>`;
  };

  const clearFilters = () => {
    types.clear();
    langs.clear();
    tags.clear();
    sortKey = 'popular';
    yearFrom = '';
    yearTo = '';
    fetchCatalog(true);
  };

  // Exact-value resolution for a clean multi-token slug (once, shared
  // by grid/stats/metadata). A verified exact value whose canonical
  // slug differs (feature-films -> feature_films) re-canonicalises
  // the URL by replace; unresolved keeps token clause + humanized
  // heading. Any failure leaves the provisional page working.
  let resolvePromise = null;
  const ensureResolved = () => {
    if (!needsResolve) return Promise.resolve();
    if (!resolvePromise) {
      resolvePromise = (async () => {
        try {
          const resolved = await resolveTaxonomySlug({ kind: slugKind, field, slug });
          poolAdd(resolved.docs || []);
          if (resolved.clause) baseClause = resolved.clause;
          if (resolved.resolved) {
            queryValue = resolved.exactName;
            displayName = kind === 'uploader'
              ? (resolved.exactName.includes('@')
                ? uploaderDisplayName(resolved.exactName)
                : provisionalSlugName(
                  taxonomySlug(slugKind, resolved.exactName), slugKind))
              : resolved.exactName;
            const exactSlug = taxonomySlug(slugKind, resolved.exactName);
            if (exactSlug && exactSlug !== slug) {
              slug = exactSlug;
              canonicalPath = `/${cfg.route}/${slug}`;
              replaceUrlPath(canonicalPath);
            }
            if (kind === 'uploader') {
              uploaderUsername = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(resolved.exactName) &&
                  !resolved.exactName.includes('@')
                ? resolved.exactName.toLowerCase() : '';
            }
          }
          if (kind === 'uploader' && resolved.resolved) {
            // Exact value known now: an address keeps masked display
            // (above) + noindex; a proven non-address drops the
            // provisional email-slug noindex. Unresolved keeps the
            // provisional state — masked and noindexed, never shown.
            emailUploader = isEmailValue(resolved.exactName);
            syncUploaderRobots(robotsToken, emailUploader);
          }
          const headingEl = root.querySelector('#taxonomy-heading');
          if (headingEl) headingEl.textContent = cfg.heading(displayName);
          const subtitleEl = root.querySelector('#taxonomy-subtitle');
          if (subtitleEl) subtitleEl.textContent = cfg.description(displayName);
          applySeo(displayName);
          if (kind === 'uploader') {
            const initialsEl = root.querySelector('#taxonomy-avatar-initials');
            if (initialsEl) initialsEl.textContent = getInitials(uploaderUsername || displayName);
            const subEl = root.querySelector('#taxonomy-uploader-sub');
            if (subEl && uploaderUsername) {
              subEl.innerHTML = `@${escapeHtml(uploaderUsername)} · Internet Archive contributor · <a href="https://archive.org/details/@${encodeURIComponent(uploaderUsername)}" target="_blank" rel="noopener noreferrer" style="color:var(--brand-gold)">Archive.org profile ${icon('external', 12)}</a>`;
            }
            const avatarBox = root.querySelector('#taxonomy-avatar');
            if (avatarBox && uploaderAvatarUrl() && !avatarBox.querySelector('img')) {
              const img = document.createElement('img');
              img.id = 'taxonomy-avatar-img';
              img.src = uploaderAvatarUrl();
              img.alt = `Profile picture of ${uploaderUsername}`;
              img.width = 96; img.height = 96;
              img.loading = 'lazy'; img.decoding = 'async';
              img.addEventListener('error', () => img.remove());
              img.addEventListener('load', () => {
                if (/\/person2x?\.png(?:[?#]|$)/.test(img.currentSrc || '')) img.remove();
              });
              avatarBox.appendChild(img);
            }
          }
        } catch { /* provisional token page stays */ }
      })();
    }
    return resolvePromise;
  };

  const fetchCatalog = async (reset = true) => {
    if (loading) return;
    syncUrl();
    renderActiveFilters();
    // A value that slugifies/sanitises to nothing (e.g. /tag/%22%22)
    // cannot form a query — show the empty state, never subject:("").
    if (!slug || !baseClause || !sanitizeSolrClause(displayName)) {
      statsEl.textContent = '';
      grid.innerHTML = emptyHtml();
      loadMoreBtn.classList.add('hidden');
      return;
    }
    loading = true;
    if (reset) {
      page = 1;
      grid.className = `media-grid ${types.size === 1 && types.has('movies') ? 'video-grid' : ''}`;
      grid.innerHTML = renderSkeletonCards(12, types.size === 1 ? [...types][0] : '');
      loadMoreBtn.classList.add('hidden');
    } else {
      loadMoreBtn.textContent = 'Loading…';
      loadMoreBtn.disabled = true;
    }

    try {
      // Clean multi-token slug: reverse-resolve to the exact value
      // (heading/SEO/avatar upgrade inside) before the catalog query,
      // so grid + stats both run the exact clause, not the token one.
      await ensureResolved();
      const res = await searchArchive({
        ...buildSearchArgs(), sort: sortSolr(sortKey), rows: 24, page
      });
      poolAdd(res.docs);
      if (reset) fetchStats(res.numFound);
      const html = res.docs.map((d) => renderMediaCard(d)).join('');
      if (reset) {
        // numFound can be > 0 while every doc is filtered out
        // (Safe Mode / adult hide / admin filters) — same empty state.
        grid.innerHTML = html || emptyHtml();
        grid.querySelector('#taxonomy-clear-filters')?.addEventListener('click', clearFilters);
      } else {
        grid.insertAdjacentHTML('beforeend', html);
      }
      bindImageFallbacks(grid);

      if (grid.querySelectorAll('.media-card').length < res.numFound && res.docs.length >= 20) {
        loadMoreBtn.classList.remove('hidden');
        loadMoreBtn.textContent = 'Load More Works';
        loadMoreBtn.disabled = false;
      } else {
        loadMoreBtn.classList.add('hidden');
      }
    } catch {
      if (reset) {
        grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><h3>Could not load this archive</h3><p>Connection to archive.org was interrupted.</p><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:12px"><button type="button" class="btn-gold" id="taxonomy-retry-btn">Retry</button><a href="/" class="btn-glass" data-nav>Explore Archives</a></div></div>`;
        grid.querySelector('#taxonomy-retry-btn')?.addEventListener('click', () => fetchCatalog(true));
      } else {
        loadMoreBtn.textContent = 'Load More Works';
        loadMoreBtn.disabled = false;
      }
    } finally {
      loading = false;
    }
  };

  /* ---- Filter drawer (searchPage pattern, checkbox facets) ---- */
  const checkRow = (group, value, label, count, checked) => `
    <label class="filter-check">
      <input type="checkbox" data-facet="${group}" value="${escapeHtml(value)}" ${checked ? 'checked' : ''} />
      <span class="fc-label">${escapeHtml(label)}</span>
      ${count !== null && count !== undefined ? `<span class="fc-count mono-tabular">${count.toLocaleString()}</span>` : ''}
    </label>`;

  // Top-N by count, plus any selected option (so a checked filter is
  // never hidden by the collapse), expandable to the full list.
  const facetSection = ({ title, group, entries, selected, top, expanded, labelOf }) => {
    const visible = expanded
      ? entries
      : entries.filter(([v], i) => i < top || selected.has(v));
    const hiddenCount = entries.length - visible.length;
    return `
      <section>
        <p class="filter-section-title">${escapeHtml(title)}</p>
        ${group === 'tag' && entries.length > top
          ? '<input id="taxonomy-tag-search" type="text" class="topbar-search-input" style="padding:0 14px;margin-bottom:8px" placeholder="Search tags…" aria-label="Search tags" />'
          : ''}
        <div class="filter-stack ${expanded ? 'filter-facet-scroll' : ''}" data-facet-list="${group}">
          ${visible.map(([v, c]) => checkRow(group, v, labelOf(v), c, selected.has(v))).join('')
            || '<p style="margin:0;color:var(--text-muted);font-size:.88rem">No options in the loaded results yet.</p>'}
        </div>
        ${hiddenCount > 0 || expanded && entries.length > top
          ? `<button type="button" class="btn-glass filter-expand-btn" data-expand="${group}">${expanded ? 'Show less · কম দেখো' : `আরো দেখো · Show more (${hiddenCount})`}</button>`
          : ''}
      </section>`;
  };

  const renderDrawer = () => {
    // Preserve in-drawer edits across expand re-renders.
    const draft = readDrawerDraft();
    const facets = facetCounts();
    const typeEntries = TYPE_OPTS
      .map((t) => [t.id, facets.mediatypes.get(t.id) || 0])
      .filter(([id, c]) => c > 0 || draft.types.has(id));
    drawerBody.innerHTML = `
      <p style="margin:0;color:var(--text-muted);font-size:.82rem;line-height:1.5">
        Options and counts come from the ${facetPool.size.toLocaleString()} items loaded so far — Load More grows them.
      </p>
      ${facetSection({
        title: 'Media Type', group: 'type', entries: typeEntries,
        selected: draft.types, top: 5, expanded: true,
        labelOf: (id) => TYPE_OPTS.find((t) => t.id === id)?.label || id
      })}
      ${facetSection({
        title: cfg.tagFilterLabel, group: 'tag', entries: facets.subjects,
        selected: draft.tags, top: TAG_FACET_TOP, expanded: tagsExpanded,
        labelOf: (v) => `#${v}`
      })}
      ${facetSection({
        title: 'Language', group: 'lang', entries: facets.languages,
        selected: draft.langs, top: LANG_FACET_TOP, expanded: langsExpanded,
        labelOf: (v) => (LANG_NAMES[v] ? `${LANG_NAMES[v]} (${v})` : v)
      })}
      <section>
        <p class="filter-section-title">Year</p>
        <div class="filter-year-grid">
          <input id="taxonomy-flt-from" type="number" class="topbar-search-input" style="padding:0 14px" placeholder="From e.g. 1900" aria-label="Year from" value="${escapeHtml(draft.yearFrom)}" />
          <input id="taxonomy-flt-to" type="number" class="topbar-search-input" style="padding:0 14px" placeholder="To e.g. 2025" aria-label="Year to" value="${escapeHtml(draft.yearTo)}" />
        </div>
      </section>
      <section>
        <p class="filter-section-title">Sort By</p>
        <div class="filter-stack">
          ${SORT_OPTS.map(([k, , lbl]) => `
            <label class="filter-check">
              <input type="radio" name="taxonomy-flt-sort" value="${k}" ${draft.sortKey === k ? 'checked' : ''} />
              <span class="fc-label">${lbl}</span>
            </label>`).join('')}
        </div>
      </section>
    `;
    drawerBody.querySelectorAll('[data-expand]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.expand === 'tag') tagsExpanded = !tagsExpanded;
        if (btn.dataset.expand === 'lang') langsExpanded = !langsExpanded;
        renderDrawer();
      });
    });
    drawerBody.querySelector('#taxonomy-tag-search')?.addEventListener('input', (e) => {
      const needle = e.target.value.trim().toLowerCase();
      drawerBody.querySelectorAll('[data-facet-list="tag"] .filter-check').forEach((row) => {
        row.style.display = !needle || row.textContent.toLowerCase().includes(needle) ? '' : 'none';
      });
    });
  };

  // Current drawer edits if the drawer is rendered, else live state.
  const readDrawerDraft = () => {
    if (!drawerBody.querySelector('[data-facet]')) {
      return { types: new Set(types), tags: new Set(tags), langs: new Set(langs), yearFrom, yearTo, sortKey };
    }
    const checked = (group) => new Set(
      [...drawerBody.querySelectorAll(`input[data-facet="${group}"]:checked`)].map((i) => i.value));
    // Collapsed facet lists hide unchecked options only (selected are
    // always rendered), so DOM-checked is the complete draft.
    return {
      types: checked('type'),
      tags: checked('tag'),
      langs: checked('lang'),
      yearFrom: drawerBody.querySelector('#taxonomy-flt-from')?.value.trim() || '',
      yearTo: drawerBody.querySelector('#taxonomy-flt-to')?.value.trim() || '',
      sortKey: drawerBody.querySelector('input[name="taxonomy-flt-sort"]:checked')?.value || sortKey
    };
  };

  const onDrawerKey = (e) => { if (e.key === 'Escape') closeDrawer(); };
  const openDrawer = () => {
    drawerBody.innerHTML = ''; // force draft = live state on open
    renderDrawer();
    drawer.classList.add('open');
    backdrop.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onDrawerKey);
    drawer.querySelector('#taxonomy-filter-close')?.focus();
  };
  const closeDrawer = () => {
    drawer.classList.remove('open');
    backdrop.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    document.removeEventListener('keydown', onDrawerKey);
    root.querySelector('#taxonomy-filter-btn')?.focus();
  };

  root.querySelector('#taxonomy-filter-btn')?.addEventListener('click', openDrawer);
  backdrop?.addEventListener('click', closeDrawer);
  drawer.querySelector('#taxonomy-filter-close')?.addEventListener('click', closeDrawer);
  drawer.querySelector('#taxonomy-flt-clear')?.addEventListener('click', () => {
    closeDrawer();
    clearFilters();
  });
  drawer.querySelector('#taxonomy-flt-apply')?.addEventListener('click', () => {
    const draft = readDrawerDraft();
    const cleanYear = (v) => (/^\d{3,4}$/.test(v) ? v : '');
    types.clear(); draft.types.forEach((v) => types.add(v));
    tags.clear(); draft.tags.forEach((v) => tags.add(v));
    langs.clear(); draft.langs.forEach((v) => langs.add(v));
    yearFrom = cleanYear(draft.yearFrom);
    yearTo = cleanYear(draft.yearTo);
    if (yearFrom && yearTo && Number(yearFrom) > Number(yearTo)) {
      [yearFrom, yearTo] = [yearTo, yearFrom];
    }
    sortKey = normalizeSortKey(draft.sortKey);
    closeDrawer();
    fetchCatalog(true);
  });

  loadMoreBtn?.addEventListener('click', () => {
    page++;
    fetchCatalog(false);
  });

  // Archive collections have a real title/description in their own
  // metadata item (librivoxaudio → “The LibriVox Free Audiobook
  // Collection”); upgrade heading + SEO when it resolves. Runs after
  // slug resolution so the metadata id is the exact collection id.
  // Guarded: only a mediatype:collection item counts, any failure
  // keeps the humanized heading.
  if (kind === 'archive-collection' && slug) {
    ensureResolved().then(() => {
      const collectionId = /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(queryValue)
        ? queryValue.toLowerCase() : slug;
      return fetch(`https://archive.org/metadata/${encodeURIComponent(collectionId)}`);
    })
      .then((r) => (r && r.ok ? r.json() : null))
      .then((data) => {
        const m = data?.metadata;
        const headingEl = root.querySelector('#taxonomy-heading');
        if (!m || !headingEl) return;
        const mt = String(Array.isArray(m.mediatype) ? m.mediatype[0] : (m.mediatype || '')).toLowerCase();
        if (mt !== 'collection') return;
        const realTitle = String(Array.isArray(m.title) ? m.title[0] : (m.title || '')).trim();
        const realDesc = stripHtml(m.description).replace(/\s+/g, ' ').trim().slice(0, 320);
        if (realTitle) {
          displayName = realTitle;
          headingEl.textContent = realTitle;
          applySeo(realTitle, realDesc || undefined);
        }
        const subtitleEl = root.querySelector('#taxonomy-subtitle');
        if (subtitleEl && realDesc) subtitleEl.textContent = realDesc;
      })
      .catch(() => { /* keep the humanized heading */ });
  }

  await fetchCatalog(true);

  return () => {
    document.removeEventListener('keydown', onDrawerKey);
    document.body.style.overflow = '';
    // Leaving an email-uploader page: drop its noindex (app.js also
    // drops the tagged meta on every route change, covering the
    // navigate-away-before-this-cleanup-registered race).
    if (kind === 'uploader') syncUploaderRobots(robotsToken, false);
  };
}

export const renderTagPage = (ctx) => renderTaxonomyPage({ ...ctx, kind: 'tag' });
export const renderArchiveCollectionPage = (ctx) =>
  renderTaxonomyPage({ ...ctx, kind: 'archive-collection' });
export const renderUploaderPage = (ctx) => renderTaxonomyPage({ ...ctx, kind: 'uploader' });
