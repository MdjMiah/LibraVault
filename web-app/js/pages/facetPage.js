/**
 * Year & Publisher single pages (/year/:yyyy, /year/:yyyy s, /publisher/:name)
 *
 * One shared facet page in the creatorPage/taxonomyPage pattern (header
 * card, media-type chips, live Archive.org grid, Load More) plus the
 * searchPage organised filter UI: compact chip row + Filters button with
 * an active-filter count, removable active-filter chips, and a right-side
 * filter drawer (also the mobile drawer). Drawer filters are checkbox
 * style and multi-select (media type / language / tag), sort is
 * popular/newest. Facet options are automatic: media-type and language
 * options carry live counts (rows=0 count queries against the other
 * active filters — archive.org advancedsearch has no facet API), and
 * tag options are aggregated from the subjects of the 100 most
 * downloaded works, top tags first with a "show more" expander.
 * Filters live in the URL query (?type=texts,audio&lang=ben,eng&
 * tag=history,poetry&sort=newest) so a filtered view is shareable,
 * while the canonical always points at the bare facet page.
 *
 * Header stats: total item count is the real archive.org numFound.
 * Total downloads has no archive.org field, so it is shown honestly as
 * an approximation: the summed downloads of the top 100 works
 * ("≈ … downloads · top 100 works combined"), exact only when the
 * facet holds 100 or fewer works.
 *
 * Query fields (verified live against archive.org advancedsearch
 * 2026-12-19): `year:1915` → 151,073 items, `date:1915` → 150,936,
 * `publicdate:[1915…]` → 0. So the year facet uses the `year:` field
 * (the same field archiveApi's yearFrom/yearTo range clause uses), and
 * decades are a range: /year/1910s → year:[1910 TO 1919].
 * Publisher uses publisher:("<name>") with the creator pattern's
 * sanitizeSolrClause round-trip.
 *
 * Clean-slug routing (slug.js, creatorPage pattern): publisher
 * links carry taxonomySlug('publisher', exactName) —
 * /publisher/penguin-books. A legacy encoded name
 * (/publisher/Penguin%20Books) is replaceState-redirected to the
 * clean slug, query preserved, exact name used as-is. A clean
 * multi-token slug is reverse-resolved (publisher-token probe +
 * facet candidates, item metadata where docs carry no publisher)
 * to the exact publisher whose slug reproduces it; unresolved
 * slugs fall back to a token-AND clause under a humanized heading.
 * Year/decade slugs are already clean (/year/1915, /year/1910s);
 * variants (1913s, 01915) replace-redirect to the canonical label.
 * Canonical is always the clean slug path.
 */
import { searchArchive, sanitizeSolrClause } from '../services/archiveApi.js?v=20261222a';
import { escapeHtml, getInitials, icon, formatCount } from '../utils/format.js?v=20261222a';
import { updatePageSeo } from '../utils/seo.js?v=20261222a';
import { renderMediaCard, renderSkeletonCards, bindImageFallbacks } from '../components/ui.js?v=20261222a';
import { taxonomySlug, isCleanSlug, slugTokens } from '../services/slug.js?v=20261222a';
import {
  replaceUrlPath, provisionalSlugName, slugTokenClause, resolveTaxonomySlug
} from './taxonomyPage.js?v=20261222a';

const TYPE_TABS = [
  { id: 'all', label: 'All Works', icon: 'explore' },
  { id: 'texts', label: 'Books', icon: 'books' },
  { id: 'audio', label: 'Audio', icon: 'audio' },
  { id: 'movies', label: 'Video', icon: 'video' },
  { id: 'image', label: 'Images', icon: 'images' },
  { id: 'software', label: 'Software', icon: 'software' }
];
const MEDIA_TYPES = TYPE_TABS.filter((t) => t.id !== 'all');
// User spec: popular / newest. URL values stay short (?sort=newest);
// the Solr sort strings match searchPage/taxonomyPage.
const SORT_OPTS = [
  { id: 'popular', label: 'Most Popular', solr: 'downloads desc' },
  { id: 'newest', label: 'Newest First', solr: 'date desc' }
];
const LANG_NAMES = {
  ben: 'Bengali', eng: 'English', hin: 'Hindi', urd: 'Urdu', ara: 'Arabic',
  spa: 'Spanish', fre: 'French', fra: 'French', deu: 'German', ger: 'German',
  san: 'Sanskrit', tam: 'Tamil', tel: 'Telugu', mar: 'Marathi', guj: 'Gujarati',
  pan: 'Punjabi', kan: 'Kannada', mal: 'Malayalam', ori: 'Odia', asm: 'Assamese',
  per: 'Persian', fas: 'Persian', tur: 'Turkish', ind: 'Indonesian', ita: 'Italian',
  jpn: 'Japanese', kor: 'Korean', chi: 'Chinese', zho: 'Chinese', por: 'Portuguese',
  rus: 'Russian', lat: 'Latin', dut: 'Dutch', nld: 'Dutch', tag: 'Tagalog',
  tgl: 'Tagalog', wel: 'Welsh', cym: 'Welsh', gle: 'Irish', heb: 'Hebrew',
  gre: 'Greek', ell: 'Greek', cze: 'Czech', ces: 'Czech', pol: 'Polish',
  hun: 'Hungarian', fin: 'Finnish', dan: 'Danish', swe: 'Swedish', nor: 'Norwegian'
};
// archive.org language values mix codes and names ("eng" and "English"
// are the same facet) — canonicalise known names to their code so the
// checkbox list never shows the same language twice.
const LANG_ALIASES = {};
Object.entries(LANG_NAMES).forEach(([code, name]) => {
  const key = name.toLowerCase();
  if (!(key in LANG_ALIASES)) LANG_ALIASES[key] = code;
});
const TAG_JUNK = new Set([
  'internet archive', 'inlibrary', 'printdisabled', 'lending', 'openlibrary',
  'books', 'text', 'texts', 'audio', 'video', 'image', 'images', 'software',
  'unknown', 'general', 'miscellaneous', 'other'
]);
const CURRENT_YEAR = new Date().getFullYear();
// archive.org carries real works well before 1800 (year:1500 → ~2.5k
// items, year:1000 → ~1.5k), so accept any plausible 3–4 digit year up
// to next year (announced releases). Anything else is a friendly
// not-a-year page with decade links, never a dead end.
const MIN_YEAR = 100;
const MAX_YEAR = CURRENT_YEAR + 1;
const STATS_SAMPLE = 100;

/** Parse /year/<param>: "1915" → single year, "1910s" → decade range. */
export function parseYearParam(raw) {
  const text = String(raw || '').trim().toLowerCase();
  const decade = /^(\d{3,4})s$/.exec(text);
  if (decade) {
    const start = Math.floor(Number(decade[1]) / 10) * 10;
    if (start >= MIN_YEAR && start <= MAX_YEAR) {
      return { kind: 'decade', start, end: Math.min(start + 9, MAX_YEAR), label: `${start}s` };
    }
    return null;
  }
  if (/^\d{3,4}$/.test(text)) {
    const year = Number(text);
    if (year >= MIN_YEAR && year <= MAX_YEAR) {
      return { kind: 'year', start: year, end: year, label: String(year) };
    }
  }
  return null;
}

const decadeLinksHtml = (activeStart = null) => {
  const links = [];
  for (let d = 1800; d <= CURRENT_YEAR; d += 10) {
    links.push(`<a href="/year/${d}s" class="chip-pill ${d === activeStart ? 'active' : ''}" data-nav aria-current="${d === activeStart}">${d}s</a>`);
  }
  return links.join('');
};

function invalidYearHtml(raw) {
  return `
    <section class="surface-card fade-in-up">
      <div class="section-eyebrow">Browse by Year</div>
      <h1 style="margin:0 0 8px;font-family:var(--font-editorial);font-size:clamp(1.4rem,2.6vw,2rem)">“${escapeHtml(String(raw || ''))}” is not a year we can browse</h1>
      <p style="margin:0;color:var(--text-secondary);line-height:1.6;max-width:620px">
        LibraVault year pages look like <a href="/year/1915" data-nav>/year/1915</a> for a single
        year or <a href="/year/1910s" data-nav>/year/1910s</a> for a whole decade
        (${MIN_YEAR}–${MAX_YEAR}). Pick a decade below, or search the archive instead.
      </p>
      <div class="pill-strip" style="margin-top:16px" aria-label="Browse by decade">${decadeLinksHtml()}</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px">
        <a href="/search" class="btn-gold" data-nav>Search the Archive</a>
        <a href="/books" class="btn-glass" data-nav>Browse Books</a>
        <a href="/" class="btn-glass" data-nav>Explore Archives</a>
      </div>
    </section>`;
}

const parseListParam = (value, maxItems, maxLen) => [...new Set(
  String(value || '').split(',').map((s) => s.trim().slice(0, maxLen)).filter(Boolean)
)].slice(0, maxItems);

async function renderFacetPage({ root, params, query, kind }) {
  const isYear = kind === 'year';
  const yearInfo = isYear
    ? parseYearParam(params.year) ||
      parseYearParam(taxonomySlug('year', params.year))
    : null;
  const rawPublisher = isYear ? '' : String(params.name || '').replace(/\s+/g, ' ').trim();
  const publisherSlug = isYear ? '' : taxonomySlug('publisher', rawPublisher);
  // Slug-variant params reverse-resolve; spaces/commas = legacy exact.
  const publisherSlugVariant = Boolean(rawPublisher) &&
    !/[\s,;]/.test(rawPublisher) && isCleanSlug(publisherSlug) &&
    rawPublisher.toLowerCase().replace(/[_+]+/g, '-') === publisherSlug;
  const needsResolve = !isYear && Boolean(publisherSlug) &&
    slugTokens(publisherSlug).length > 1 &&
    (isCleanSlug(rawPublisher) || publisherSlugVariant);
  let publisherName = isYear ? ''
    : needsResolve || isCleanSlug(rawPublisher) || publisherSlugVariant
      ? provisionalSlugName(publisherSlug, 'publisher')
      : rawPublisher;

  if (isYear && !yearInfo) {
    updatePageSeo({
      title: 'Browse by Year',
      description: 'Browse books, audiobooks, films and images by publication year or decade on LibraVault.',
      canonicalPath: '/search'
    });
    root.innerHTML = invalidYearHtml(params.year);
    return;
  }
  if (!isYear && (!publisherSlug || !sanitizeSolrClause(publisherName))) {
    updatePageSeo({
      title: 'Browse by Publisher',
      description: 'Browse books and archives by publisher on LibraVault.',
      canonicalPath: '/search'
    });
    root.innerHTML = `
      <section class="surface-card fade-in-up">
        <div class="section-eyebrow">Browse by Publisher</div>
        <h1 style="margin:0 0 8px;font-family:var(--font-editorial);font-size:clamp(1.4rem,2.6vw,2rem)">That publisher name could not be read</h1>
        <p style="margin:0;color:var(--text-secondary);line-height:1.6;max-width:620px">
          Publisher pages look like <a href="/publisher/macmillan" data-nav>/publisher/macmillan</a>.
          Try a well-known publisher below, or search the archive instead.
        </p>
        <div class="pill-strip" style="margin-top:16px" aria-label="Popular publishers">
          ${['Macmillan', 'Penguin Books', 'Oxford University Press', 'Cambridge University Press', 'Harper & Brothers', 'Charles Scribner\'s Sons']
            .map((n) => `<a href="/publisher/${taxonomySlug('publisher', n)}" class="chip-pill" data-nav>${escapeHtml(n)}</a>`).join('')}
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px">
          <a href="/search" class="btn-gold" data-nav>Search the Archive</a>
          <a href="/books" class="btn-glass" data-nav>Browse Books</a>
          <a href="/" class="btn-glass" data-nav>Explore Archives</a>
        </div>
      </section>`;
    return;
  }

  const yearSlug = isYear ? (taxonomySlug('year', yearInfo.label) || yearInfo.label) : '';
  let slug = isYear ? yearSlug : publisherSlug;
  let canonicalPath = isYear ? `/year/${yearSlug}` : `/publisher/${publisherSlug}`;
  // Old non-clean URL -> canonical slug, client replace, query kept.
  const rawParam = isYear ? String(params.year || '').trim() : rawPublisher;
  if (rawParam && slug && rawParam !== slug) replaceUrlPath(canonicalPath);
  const label = isYear ? yearInfo.label : publisherName;
  let baseQuery = isYear
    ? (yearInfo.kind === 'decade'
      ? `year:[${yearInfo.start} TO ${yearInfo.end}]`
      : `year:${yearInfo.start}`)
    : needsResolve
      ? slugTokenClause('publisher', publisherSlug, 'AND')
      : `publisher:("${sanitizeSolrClause(publisherName)}")`;
  const facetTitle = () => (isYear
    ? (yearInfo.kind === 'decade'
      ? `Books, Audio & Films from the ${yearInfo.label}`
      : `Books, Audio & Films from ${yearInfo.label}`)
    : `${publisherName} — Books & Publications`);
  const facetDescription = () => (isYear
    ? `Explore books, audiobooks, films, images and software published in ${yearInfo.kind === 'decade' ? `the ${yearInfo.label}` : yearInfo.label}, preserved in the Internet Archive and free on LibraVault.`
    : `Explore books and publications from ${publisherName} in the Internet Archive — free to read, listen and download on LibraVault.`);
  const facetCountLabel = () => (isYear
    ? `archived works from ${yearInfo.kind === 'decade' ? `the ${yearInfo.label}` : yearInfo.label}`
    : `archived works published by ${publisherName}`);
  let title = facetTitle();
  let description = facetDescription();
  let countLabel = facetCountLabel();

  // Filter state from the URL query (shareable, comma lists for the
  // checkbox facets); canonical stays bare.
  let selectedTypes = parseListParam(query.get('type'), 5, 20)
    .filter((t) => MEDIA_TYPES.some((m) => m.id === t));
  let sortId = SORT_OPTS.some((s) => s.id === query.get('sort')) ? query.get('sort') : 'popular';
  let selectedLangs = parseListParam(query.get('lang'), 8, 40);
  let selectedTags = parseListParam(query.get('tag'), 8, 80);
  let page = 1;
  let loading = false;
  // Automatic facet options, filled from the top-100 sample + count queries.
  let tagOptions = [];   // [{ value, count }] count = works in top-100 sample
  let langOptions = [];  // [{ value, label, count|null }] count = live rows=0
  let typeCounts = {};   // mediatype -> live rows=0 count
  let tagsExpanded = false;

  const applySeo = () => updatePageSeo({
    title,
    description,
    canonicalPath,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: title,
      description,
      url: window.location.protocol.startsWith('http')
        ? `${window.location.origin}${canonicalPath}`
        : canonicalPath,
      ...(isYear
        ? { temporalCoverage: yearInfo.kind === 'decade' ? `${yearInfo.start}/${yearInfo.end}` : String(yearInfo.start) }
        : { about: { '@type': 'Organization', name: publisherName } }),
      isPartOf: { '@type': 'WebSite', name: 'LibraVault' }
    }
  });
  applySeo();

  const yearNavHtml = isYear ? `
    <nav aria-label="Browse nearby years" style="margin-bottom:14px">
      <div class="pill-strip" style="margin-bottom:8px">
        ${yearInfo.kind === 'year' && yearInfo.start > MIN_YEAR
          ? `<a href="/year/${yearInfo.start - 1}" class="chip-pill" data-nav>← ${yearInfo.start - 1}</a>` : ''}
        ${yearInfo.kind === 'year'
          ? `<a href="/year/${Math.floor(yearInfo.start / 10) * 10}s" class="chip-pill" data-nav>All of the ${Math.floor(yearInfo.start / 10) * 10}s</a>`
          : Array.from({ length: 10 }, (_, i) => yearInfo.start + i)
            .filter((y) => y <= MAX_YEAR)
            .map((y) => `<a href="/year/${y}" class="chip-pill" data-nav>${y}</a>`).join('')}
        ${yearInfo.kind === 'year' && yearInfo.start < MAX_YEAR
          ? `<a href="/year/${yearInfo.start + 1}" class="chip-pill" data-nav>${yearInfo.start + 1} →</a>` : ''}
      </div>
      <div class="pill-strip" aria-label="Browse by decade">
        ${decadeLinksHtml(Math.floor(yearInfo.start / 10) * 10)}
      </div>
    </nav>` : '';

  root.innerHTML = `
    <style>
      /* Organised compact facet filters (searchPage pattern, facet-prefixed) */
      .facet-panel{padding:14px 16px !important;margin-bottom:14px}
      .facet-chip-row{display:flex;flex-wrap:nowrap;gap:8px;max-width:100%;min-width:0;overflow-x:auto;overflow-y:hidden;padding:2px 14px 6px 2px;scrollbar-width:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 26px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 26px),transparent)}
      .facet-chip-row::-webkit-scrollbar{display:none}
      .facet-chip-row .chip-pill{flex:0 0 auto;white-space:nowrap;min-height:38px;padding:0 13px;gap:6px;text-decoration:none}
      .facet-chip-row .chip-pill svg{flex:0 0 auto;pointer-events:none}
      #facet-filter-btn{flex:0 0 auto;min-height:44px;white-space:nowrap}
      .facet-count-badge{display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:var(--brand-gold);color:var(--text-inverse);font-size:.72rem;font-weight:700;line-height:1}
      .facet-count-badge[hidden]{display:none}
      #facet-active-filters{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
      #facet-active-filters:empty{display:none}
      .facet-active-chip{display:inline-flex;align-items:center;gap:7px;min-height:34px;padding:0 8px 0 12px;border-radius:999px;border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);color:var(--text-primary);font-size:.82rem;cursor:pointer;max-width:100%}
      .facet-active-chip span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .facet-active-chip .af-x{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:var(--pill-bg);flex:0 0 auto}
      .facet-stats{display:flex;flex-wrap:wrap;gap:8px 22px;margin-top:12px}
      .facet-stat{min-width:0}
      .facet-stat b{display:block;font-size:1.15rem;line-height:1.2;font-variant-numeric:tabular-nums}
      .facet-stat span{display:block;font-size:.72rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:.06em;margin-top:2px}
      .facet-drawer-backdrop{position:fixed;inset:0;background:var(--scrim-dark);backdrop-filter:blur(3px);z-index:1200;opacity:0;pointer-events:none;transition:opacity .25s ease}
      .facet-drawer-backdrop.open{opacity:1;pointer-events:auto}
      .facet-drawer{position:fixed;top:0;right:0;height:100dvh;width:min(360px,92vw);z-index:1201;background:linear-gradient(180deg,var(--card-top),var(--card-bottom));border-left:1px solid var(--card-border);box-shadow:var(--card-shadow);transform:translateX(105%);transition:transform .28s ease;display:flex;flex-direction:column;color:var(--text-primary)}
      .facet-drawer.open{transform:translateX(0)}
      .facet-drawer-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:16px 18px 12px;border-bottom:1px solid var(--divider-subtle)}
      .facet-drawer-head h3{margin:0;font-size:1.05rem;display:flex;align-items:center;gap:8px}
      .facet-drawer-close{width:40px;height:40px;border-radius:50%;border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-primary);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:0 0 auto}
      .facet-drawer-body{flex:1;overflow-y:auto;padding:16px 18px;display:flex;flex-direction:column;gap:20px}
      .facet-section-title{font-size:.72rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:.07em;margin:0 0 9px}
      .facet-section-note{font-size:.72rem;color:var(--text-muted);margin:8px 0 0;line-height:1.5}
      .facet-check{display:flex;align-items:center;gap:10px;min-height:42px;padding:0 12px;border:1px solid var(--card-border);border-radius:12px;cursor:pointer;font-size:.92rem;background:var(--pill-bg)}
      .facet-check:has(input:checked){border-color:var(--brand-gold-border);background:var(--brand-gold-soft)}
      .facet-check input{width:18px;height:18px;accent-color:var(--brand-gold);flex:0 0 auto}
      .facet-check .facet-opt-label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .facet-check .facet-opt-count{flex:0 0 auto;font-size:.78rem;color:var(--text-muted);font-variant-numeric:tabular-nums}
      .facet-stack{display:flex;flex-direction:column;gap:8px}
      .facet-drawer input[type="text"]{width:100%;min-height:44px;box-sizing:border-box}
      .facet-show-more{width:100%;min-height:42px;justify-content:center}
      .facet-drawer-foot{display:flex;gap:10px;padding:14px 18px calc(14px + env(safe-area-inset-bottom));border-top:1px solid var(--divider-subtle)}
      .facet-drawer-foot .btn-glass,.facet-drawer-foot .btn-gold{flex:1 1 0;min-width:0;min-height:48px;padding:0 18px;justify-content:center;white-space:nowrap}
      @media (prefers-reduced-motion:reduce){.facet-drawer,.facet-drawer-backdrop{transition:none}}
    </style>

    <section class="surface-card fade-in-up" style="display:flex;flex-wrap:wrap;align-items:center;gap:18px">
      <div style="display:flex;align-items:center;gap:16px;min-width:0">
        <div class="avatar-circle xl" id="facet-avatar" aria-hidden="true">${escapeHtml(isYear ? String(yearInfo.start).slice(-2) : getInitials(publisherName))}</div>
        <div style="min-width:0">
          <div class="section-eyebrow">${isYear ? 'Browse by Year • Open Archive' : 'Publisher • Open Archive'}</div>
          <h1 id="facet-heading" style="margin:0;font-family:var(--font-editorial);font-size:clamp(1.4rem,2.6vw,2rem);overflow-wrap:anywhere">${escapeHtml(isYear ? label : publisherName)}</h1>
          <p id="facet-description" style="margin:6px 0 0;color:var(--text-secondary);max-width:620px;font-size:0.92rem;line-height:1.55">${escapeHtml(description)}</p>
          <div class="facet-stats" id="facet-stats" aria-label="Archive statistics">
            <div class="facet-stat"><b id="facet-stat-items">…</b><span>Total works</span></div>
            <div class="facet-stat"><b id="facet-stat-downloads">…</b><span id="facet-stat-downloads-note">Downloads (approx.)</span></div>
          </div>
        </div>
      </div>
    </section>

    ${yearNavHtml}

    <div class="surface-card facet-panel">
      <div style="display:flex;gap:8px;align-items:center">
        <div class="facet-chip-row" id="facet-type-tabs" role="group" aria-label="Media type" style="flex:1 1 auto;min-width:0">
          ${TYPE_TABS.map((t) => `<button type="button" class="chip-pill" data-type="${t.id}" aria-pressed="false">${icon(t.icon, 16)} ${t.label}</button>`).join('')}
        </div>
        <button type="button" id="facet-filter-btn" class="btn-glass" aria-haspopup="dialog">${icon('filter', 18)} Filters <span class="facet-count-badge" id="facet-filter-count" hidden>0</span></button>
      </div>
      <div id="facet-active-filters" aria-label="Active filters"></div>
    </div>

    <div id="facet-count" class="mono-tabular" style="font-size:0.8rem;color:var(--text-muted);margin-bottom:14px"></div>
    <div id="facet-grid" class="media-grid"></div>

    <div style="display:flex;justify-content:center;margin-top:24px">
      <button type="button" id="facet-load-more" class="btn-glass hidden">Load More Works</button>
    </div>

    <div class="facet-drawer-backdrop" id="facet-backdrop"></div>
    <aside class="facet-drawer" id="facet-drawer" role="dialog" aria-modal="true" aria-label="Filters" aria-hidden="true">
      <div class="facet-drawer-head">
        <h3>${icon('filter', 18)} Filters</h3>
        <button type="button" class="facet-drawer-close" id="facet-close" aria-label="Close filters">${icon('close', 18)}</button>
      </div>
      <div class="facet-drawer-body">
        <section>
          <p class="facet-section-title">Media Type</p>
          <div class="facet-stack" id="facet-flt-type"></div>
        </section>
        <section>
          <p class="facet-section-title">Sort By</p>
          <div class="facet-stack" id="facet-flt-sort">
            ${SORT_OPTS.map((s) => `<label class="facet-check"><input type="radio" name="facet-flt-sort" value="${s.id}" /> <span class="facet-opt-label">${s.label}</span></label>`).join('')}
          </div>
        </section>
        <section>
          <p class="facet-section-title">Language</p>
          <div class="facet-stack" id="facet-flt-lang"></div>
          <input id="facet-flt-lang-custom" type="text" class="topbar-search-input" style="padding:0 14px;margin-top:8px" placeholder="Other language code (e.g. ben, eng)" aria-label="Other language filter" />
        </section>
        <section>
          <p class="facet-section-title">Tags</p>
          <div class="facet-stack" id="facet-flt-tag"></div>
          <p class="facet-section-note" id="facet-tag-note"></p>
          <input id="facet-flt-tag-custom" type="text" class="topbar-search-input" style="padding:0 14px;margin-top:8px" placeholder="Other tag (e.g. history, poetry)" aria-label="Other tag filter" />
        </section>
      </div>
      <div class="facet-drawer-foot">
        <button type="button" class="btn-glass" id="facet-flt-clear">Clear All</button>
        <button type="button" class="btn-gold" id="facet-flt-apply">Apply Filters</button>
      </div>
    </aside>
  `;

  const grid = root.querySelector('#facet-grid');
  const countEl = root.querySelector('#facet-count');
  const loadMoreBtn = root.querySelector('#facet-load-more');
  const drawer = root.querySelector('#facet-drawer');
  const backdrop = root.querySelector('#facet-backdrop');
  const activeFiltersEl = root.querySelector('#facet-active-filters');
  const filterCountEl = root.querySelector('#facet-filter-count');

  // Solr clauses for the checkbox facets (multi-select = OR within a
  // facet, AND across facets; tags AND together so each narrows).
  const typeClause = () => (selectedTypes.length && selectedTypes.length < MEDIA_TYPES.length
    ? `mediatype:(${selectedTypes.join(' OR ')})` : '');
  const langClause = () => {
    const parts = selectedLangs.map(sanitizeSolrClause).filter(Boolean);
    return parts.length ? `language:(${parts.map((p) => `"${p}"`).join(' OR ')})` : '';
  };
  const tagClause = () => selectedTags
    .map(sanitizeSolrClause).filter(Boolean)
    .map((t) => `subject:("${t}")`).join(' AND ');
  const filteredQuery = (exclude = '') => [baseQuery,
    exclude !== 'type' ? typeClause() : '',
    exclude !== 'lang' ? langClause() : '',
    exclude !== 'tag' ? tagClause() : ''
  ].filter(Boolean).join(' AND ');

  const syncUrl = () => {
    const p = new URLSearchParams();
    if (selectedTypes.length) p.set('type', selectedTypes.join(','));
    if (sortId !== 'popular') p.set('sort', sortId);
    if (selectedLangs.length) p.set('lang', selectedLangs.join(','));
    if (selectedTags.length) p.set('tag', selectedTags.join(','));
    const qs = p.toString();
    if (window.location.protocol.startsWith('http')) {
      window.history.replaceState({}, '', `${canonicalPath}${qs ? `?${qs}` : ''}`);
    }
  };

  const activeFilterList = () => {
    const list = [];
    selectedTypes.forEach((t) => list.push({
      key: `type:${t}`,
      label: `Type: ${MEDIA_TYPES.find((m) => m.id === t)?.label || t}`
    }));
    if (sortId !== 'popular') list.push({ key: 'sort', label: `Sort: ${SORT_OPTS.find((s) => s.id === sortId)?.label || sortId}` });
    selectedLangs.forEach((l) => list.push({ key: `lang:${l}`, label: `Language: ${LANG_NAMES[l.toLowerCase()] || l}` }));
    selectedTags.forEach((t) => list.push({ key: `tag:${t}`, label: `Tag: ${t}` }));
    return list;
  };

  const renderActiveFilters = () => {
    const list = activeFilterList();
    filterCountEl.textContent = String(list.length);
    filterCountEl.hidden = list.length === 0;
    activeFiltersEl.innerHTML = list.map((f) => `
      <button type="button" class="facet-active-chip" data-remove-filter="${escapeHtml(f.key)}" aria-label="Remove filter ${escapeHtml(f.label)}">
        <span>${escapeHtml(f.label)}</span><span class="af-x" aria-hidden="true">✕</span>
      </button>`).join('');
    activeFiltersEl.querySelectorAll('[data-remove-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [facet, value] = btn.dataset.removeFilter.split(/:(.*)/s).filter(Boolean);
        if (facet === 'type') selectedTypes = selectedTypes.filter((t) => t !== value);
        if (facet === 'lang') selectedLangs = selectedLangs.filter((l) => l !== value);
        if (facet === 'tag') selectedTags = selectedTags.filter((t) => t !== value);
        if (facet === 'sort') sortId = 'popular';
        syncTypeChips();
        renderActiveFilters();
        syncUrl();
        fetchCatalog(true);
        refreshFacetCounts();
      });
    });
  };

  const syncTypeChips = () => {
    root.querySelectorAll('#facet-type-tabs button').forEach((b) => {
      const on = b.dataset.type === 'all'
        ? selectedTypes.length === 0
        : selectedTypes.includes(b.dataset.type);
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
  };

  const checkRow = (name, value, text, count, checked) => `
    <label class="facet-check">
      <input type="checkbox" name="${name}" value="${escapeHtml(value)}" ${checked ? 'checked' : ''} />
      <span class="facet-opt-label">${escapeHtml(text)}</span>
      ${count === null || count === undefined ? '' : `<span class="facet-opt-count">${formatCount(count)}</span>`}
    </label>`;

  const renderDrawerFacets = () => {
    drawer.querySelector('#facet-flt-type').innerHTML = MEDIA_TYPES.map((t) =>
      checkRow('facet-flt-type', t.id, t.label, typeCounts[t.id], selectedTypes.includes(t.id))
    ).join('');
    const langValues = new Map(langOptions.map((o) => [o.value, o]));
    selectedLangs.forEach((l) => {
      if (!langValues.has(l)) langValues.set(l, { value: l, label: LANG_NAMES[l.toLowerCase()] || l, count: null });
    });
    drawer.querySelector('#facet-flt-lang').innerHTML = [...langValues.values()].map((o) =>
      checkRow('facet-flt-lang', o.value, o.label, o.count, selectedLangs.includes(o.value))
    ).join('') || '<p class="facet-section-note">No language data yet — use the code box below.</p>';
    const visibleTags = tagsExpanded ? tagOptions.slice(0, 24) : tagOptions.slice(0, 8);
    const tagValues = new Map(visibleTags.map((o) => [o.value, o]));
    selectedTags.forEach((t) => {
      if (!tagValues.has(t)) tagValues.set(t, { value: t, count: null });
    });
    drawer.querySelector('#facet-flt-tag').innerHTML = [...tagValues.values()].map((o) =>
      checkRow('facet-flt-tag', o.value, o.value, o.count, selectedTags.includes(o.value))
    ).join('')
      + (tagOptions.length > 8
        ? `<button type="button" class="btn-glass facet-show-more" id="facet-tag-more">${tagsExpanded ? 'Show fewer tags' : `Show more tags (${Math.min(tagOptions.length, 24) - 8} more)`}</button>`
        : '');
    drawer.querySelector('#facet-tag-note').textContent = tagOptions.length
      ? `Top tags from the ${STATS_SAMPLE} most downloaded works here; count = works carrying the tag in that top ${STATS_SAMPLE}.`
      : '';
    drawer.querySelector('#facet-tag-more')?.addEventListener('click', () => {
      // Preserve in-drawer checkbox edits across the expand re-render.
      selectedTags = [...drawer.querySelectorAll('input[name="facet-flt-tag"]:checked')]
        .map((i) => i.value);
      tagsExpanded = !tagsExpanded;
      renderDrawerFacets();
    });
  };

  // Live facet counts: rows=0 count queries, each facet counted against
  // the OTHER active filters (disjunctive faceting). searchArchive
  // caches, so re-opening the drawer does not re-hit archive.org.
  let countsSeq = 0;
  const refreshFacetCounts = async () => {
    const seq = ++countsSeq;
    try {
      const typeQuery = filteredQuery('type');
      const langQuery = filteredQuery('lang');
      const [typeResults, langResults] = await Promise.all([
        Promise.all(MEDIA_TYPES.map((t) =>
          searchArchive({ query: typeQuery, mediatype: t.id, rows: 0, page: 1 })
            .then((r) => [t.id, r.numFound]).catch(() => [t.id, null]))),
        Promise.all(langOptions.map((o) =>
          searchArchive({ query: langQuery, language: o.value, rows: 0, page: 1 })
            .then((r) => [o.value, r.numFound]).catch(() => [o.value, null])))
      ]);
      if (seq !== countsSeq || !root.isConnected) return;
      typeCounts = Object.fromEntries(typeResults);
      const langCountMap = Object.fromEntries(langResults);
      langOptions = langOptions.map((o) => ({ ...o, count: langCountMap[o.value] ?? o.count }));
      if (drawer.classList.contains('open')) {
        // Keep the visitor's in-drawer edits while counts land.
        selectedTypes = [...drawer.querySelectorAll('input[name="facet-flt-type"]:checked')].map((i) => i.value);
        selectedLangs = [...drawer.querySelectorAll('input[name="facet-flt-lang"]:checked')].map((i) => i.value);
        selectedTags = [...drawer.querySelectorAll('input[name="facet-flt-tag"]:checked')].map((i) => i.value);
      }
      renderDrawerFacets();
    } catch { /* counts are decoration; filters still work without them */ }
  };

  // Exact publisher resolution for a clean multi-token slug (once,
  // shared by stats + grid). Verified exact name re-canonicalises
  // the URL by replace if its slug differs; unresolved keeps the
  // token-AND clause + humanized heading.
  let resolvePromise = null;
  const ensureResolved = () => {
    if (!needsResolve) return Promise.resolve();
    if (!resolvePromise) {
      resolvePromise = (async () => {
        try {
          const resolved = await resolveTaxonomySlug({
            kind: 'publisher', field: 'publisher', slug
          });
          if (resolved.clause) baseQuery = resolved.clause;
          if (resolved.resolved) {
            publisherName = resolved.exactName;
            const exactSlug = taxonomySlug('publisher', publisherName);
            if (exactSlug && exactSlug !== slug) {
              slug = exactSlug;
              canonicalPath = `/publisher/${slug}`;
              replaceUrlPath(canonicalPath);
            }
          }
          title = facetTitle();
          description = facetDescription();
          countLabel = facetCountLabel();
          const headingEl = root.querySelector('#facet-heading');
          if (headingEl) headingEl.textContent = publisherName;
          const descEl = root.querySelector('#facet-description');
          if (descEl) descEl.textContent = description;
          const avatarEl = root.querySelector('#facet-avatar');
          if (avatarEl) avatarEl.textContent = getInitials(publisherName);
          applySeo();
        } catch { /* provisional token page stays */ }
      })();
    }
    return resolvePromise;
  };

  // Header stats + automatic facet options from one top-100 sample.
  const loadStatsAndFacets = async () => {
    await ensureResolved();
    try {
      const res = await searchArchive({
        query: baseQuery, mediatype: 'all', sort: 'downloads desc',
        rows: STATS_SAMPLE, page: 1
      });
      const itemsEl = root.querySelector('#facet-stat-items');
      const downloadsEl = root.querySelector('#facet-stat-downloads');
      const noteEl = root.querySelector('#facet-stat-downloads-note');
      if (itemsEl) itemsEl.textContent = res.numFound.toLocaleString();
      const topDownloads = res.docs.reduce((sum, d) => sum + (Number(d.downloads) || 0), 0);
      if (downloadsEl) {
        downloadsEl.textContent = res.numFound <= STATS_SAMPLE
          ? formatCount(topDownloads)
          : `≈ ${formatCount(topDownloads)}`;
      }
      if (noteEl) {
        noteEl.textContent = res.numFound <= STATS_SAMPLE
          ? `Downloads · all ${res.numFound.toLocaleString()} works`
          : `Downloads approx. · top ${STATS_SAMPLE} works combined`;
      }
      // Tag options: subjects of the top works, top tags first.
      const tagAgg = new Map();
      const langAgg = new Map();
      res.docs.forEach((d) => {
        const seenTags = new Set();
        (d.subjects || []).forEach((rawSubject) => {
          String(rawSubject).split(';').forEach((part) => {
            const tag = part.replace(/\s+/g, ' ').trim().replace(/\.+$/, '');
            const key = tag.toLowerCase();
            if (tag.length < 2 || tag.length > 45 || TAG_JUNK.has(key)) return;
            if (!/\p{L}/u.test(tag) || /^\d+$/.test(tag) || seenTags.has(key)) return;
            seenTags.add(key);
            const entry = tagAgg.get(key) || { value: tag, count: 0, downloads: 0 };
            entry.count += 1;
            entry.downloads += Number(d.downloads) || 0;
            tagAgg.set(key, entry);
          });
        });
        const rawLang = String(d.language || '').trim();
        const lang = LANG_ALIASES[rawLang.toLowerCase()] || rawLang;
        if (lang && lang.length <= 40) {
          langAgg.set(lang, (langAgg.get(lang) || 0) + 1);
        }
      });
      tagOptions = [...tagAgg.values()]
        .sort((a, b) => b.count - a.count || b.downloads - a.downloads)
        .slice(0, 24);
      langOptions = [...langAgg.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([value]) => ({
          value,
          label: LANG_NAMES[value.toLowerCase()]
            ? `${LANG_NAMES[value.toLowerCase()]} (${value})`
            : value,
          count: null
        }));
      renderDrawerFacets();
      refreshFacetCounts();
    } catch {
      const itemsEl = root.querySelector('#facet-stat-items');
      if (itemsEl) itemsEl.textContent = '—';
      const downloadsEl = root.querySelector('#facet-stat-downloads');
      if (downloadsEl) downloadsEl.textContent = '—';
    }
  };

  const emptyHtml = () => {
    const filtered = activeFilterList().length > 0;
    return `
    <div class="empty-state" style="grid-column:1/-1">
      <h3>Nothing found — কিছু পাওয়া যায়নি</h3>
      <p>${filtered
        ? `No works match these filters ${isYear ? `from ${escapeHtml(label)}` : `from ${escapeHtml(publisherName)}`} — clear a filter or try search instead.`
        : isYear
          ? `No archived works from ${escapeHtml(label)} can be shown here yet — try a nearby year, a decade, or search instead.`
          : `No works from “${escapeHtml(publisherName)}” were found — the publisher name may be catalogued differently. Try search or a media hub instead.`}</p>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:12px">
        ${filtered ? '<button type="button" class="btn-gold" id="facet-clear-filters">Clear Filters</button>' : ''}
        <a href="/search?q=${encodeURIComponent(isYear ? label : publisherName)}" class="btn-gold" data-nav>Search “${escapeHtml(isYear ? label : publisherName)}”</a>
        <a href="/books" class="btn-glass" data-nav>Browse Books</a>
        <a href="/audio" class="btn-glass" data-nav>Browse Audio</a>
        <a href="/" class="btn-glass" data-nav>Explore Archives</a>
      </div>
    </div>`;
  };

  const clearAllFilters = () => {
    selectedTypes = []; sortId = 'popular'; selectedLangs = []; selectedTags = [];
    syncTypeChips(); renderActiveFilters(); syncUrl();
    fetchCatalog(true); refreshFacetCounts();
  };

  const fetchCatalog = async (reset = true) => {
    if (loading) return;
    loading = true;
    if (reset) {
      page = 1;
      grid.className = `media-grid ${selectedTypes.length === 1 && selectedTypes[0] === 'movies' ? 'video-grid' : ''}`;
      grid.innerHTML = renderSkeletonCards(12, selectedTypes.length === 1 ? selectedTypes[0] : '');
      loadMoreBtn.classList.add('hidden');
    } else {
      loadMoreBtn.textContent = 'Loading…';
      loadMoreBtn.disabled = true;
    }
    try {
      await ensureResolved();
      const res = await searchArchive({
        query: filteredQuery(),
        mediatype: 'all',
        sort: SORT_OPTS.find((s) => s.id === sortId)?.solr || 'downloads desc',
        rows: 24,
        page
      });
      countEl.textContent = `${res.numFound.toLocaleString()} ${countLabel}`
        + (activeFilterList().length ? ' · filters applied' : '');
      const html = res.docs.map((d) => renderMediaCard(d)).join('');
      if (reset) {
        grid.innerHTML = html || emptyHtml();
        grid.querySelector('#facet-clear-filters')?.addEventListener('click', clearAllFilters);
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
        grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><h3>Could not load this archive</h3><p>Connection to archive.org was interrupted.</p><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:12px"><button type="button" class="btn-gold" id="facet-retry-btn">Retry</button><a href="/" class="btn-glass" data-nav>Explore Archives</a></div></div>`;
        grid.querySelector('#facet-retry-btn')?.addEventListener('click', () => fetchCatalog(true));
      } else {
        loadMoreBtn.textContent = 'Load More Works';
        loadMoreBtn.disabled = false;
      }
    } finally {
      loading = false;
    }
  };

  // Drawer open/close (searchPage pattern; same drawer on mobile).
  const openDrawer = () => {
    renderDrawerFacets();
    drawer.querySelectorAll('input[name="facet-flt-sort"]').forEach((r) => { r.checked = r.value === sortId; });
    drawer.querySelector('#facet-flt-lang-custom').value = '';
    drawer.querySelector('#facet-flt-tag-custom').value = '';
    drawer.classList.add('open');
    backdrop.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    drawer.querySelector('#facet-close')?.focus();
    refreshFacetCounts();
  };
  const closeDrawer = () => {
    drawer.classList.remove('open');
    backdrop.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    root.querySelector('#facet-filter-btn')?.focus();
  };
  root.querySelector('#facet-filter-btn')?.addEventListener('click', openDrawer);
  root.querySelector('#facet-close')?.addEventListener('click', closeDrawer);
  backdrop.addEventListener('click', closeDrawer);
  const onKeydown = (e) => { if (e.key === 'Escape' && drawer.classList.contains('open')) closeDrawer(); };
  document.addEventListener('keydown', onKeydown);

  const checkedValues = (name) => [...drawer.querySelectorAll(`input[name="${name}"]:checked`)]
    .map((i) => i.value);
  drawer.querySelector('#facet-flt-apply')?.addEventListener('click', () => {
    selectedTypes = checkedValues('facet-flt-type');
    sortId = drawer.querySelector('input[name="facet-flt-sort"]:checked')?.value || 'popular';
    selectedLangs = checkedValues('facet-flt-lang');
    const customLang = drawer.querySelector('#facet-flt-lang-custom').value.trim().slice(0, 40);
    if (customLang && !selectedLangs.includes(customLang)) selectedLangs.push(customLang);
    selectedTags = checkedValues('facet-flt-tag');
    const customTag = drawer.querySelector('#facet-flt-tag-custom').value.trim().slice(0, 80);
    if (customTag && !selectedTags.includes(customTag)) selectedTags.push(customTag);
    closeDrawer();
    syncTypeChips();
    renderActiveFilters();
    syncUrl();
    fetchCatalog(true);
    refreshFacetCounts();
  });
  drawer.querySelector('#facet-flt-clear')?.addEventListener('click', () => {
    closeDrawer();
    clearAllFilters();
  });

  root.querySelectorAll('#facet-type-tabs button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.type;
      if (type === 'all') {
        selectedTypes = [];
      } else if (selectedTypes.includes(type)) {
        selectedTypes = selectedTypes.filter((t) => t !== type);
      } else {
        selectedTypes = [...selectedTypes, type];
      }
      syncTypeChips();
      renderActiveFilters();
      syncUrl();
      fetchCatalog(true);
      refreshFacetCounts();
    });
  });

  loadMoreBtn?.addEventListener('click', () => {
    page++;
    fetchCatalog(false);
  });

  syncTypeChips();
  renderActiveFilters();
  renderDrawerFacets();
  loadStatsAndFacets();
  await fetchCatalog(true);
  return () => document.removeEventListener('keydown', onKeydown);
}

export const renderYearPage = (ctx) => renderFacetPage({ ...ctx, kind: 'year' });
export const renderPublisherPage = (ctx) => renderFacetPage({ ...ctx, kind: 'publisher' });
