/**
 * Language Collection (/language/:slug)
 * Clean SEO name slug (/language/english, /language/bengali)
 * resolving to the archive.org language code(s) for the query
 * (language:("eng" OR "English") — archive values mix codes and
 * names). Old code URLs (/language/eng, /language/ben, alias codes
 * like /language/fre) replaceState-redirect to the name slug,
 * query preserved; the server mirror 301s the same forms.
 * Every work in one archive.org language with the
 * organized compact filter UI from search (searchPage.js): one-line
 * media-type chips (All / Books / Audio / Video / Images / Software),
 * a Filters button opening a right-side drawer (sort / year / tag),
 * removable active-filter chips, sort select and Load More. Filters
 * live in the URL query (?type=&sort=&from=&to=&tag=) so a filtered
 * view is shareable, but the canonical always points at the plain
 * collection page. Safe Mode and the adult filter need no code here:
 * searchArchive() applies both from settings on every query.
 *
 * Duplicate control: /bengali stays the curated Bengali page, so
 * /language/bengali canonicalises to /bengali (client SEO here, bot
 * SEO in functions/[[path]].js) — filtered or not, while still
 * rendering the all-works language page. Every other language
 * canonicalises to its name slug. Unknown codes/names still render
 * — humanized display, token/code query, empty result links into
 * search, so no /language/<anything> URL is ever a dead end.
 */
import { searchArchive, sanitizeSolrClause } from '../services/archiveApi.js?v=20261224b';
import { escapeHtml, icon, cleanSubjectTags } from '../utils/format.js?v=20261224b';
import { updatePageSeo } from '../utils/seo.js?v=20261224b';
import { renderMediaCard, renderSkeletonCards, bindImageFallbacks } from '../components/ui.js?v=20261224b';
import { taxonomySlug, slugTokens } from '../services/slug.js?v=20261224b';
import { replaceUrlPath, provisionalSlugName, slugTokenClause } from './taxonomyPage.js?v=20261224b';
import {
  aggregateFacetValues, facetCheckboxListHtml, bindFacetExpand, readFacetSelection,
  facetClause, parseMultiParam, withCustomValue, renderCollectionStats
} from '../components/facetFilter.js?v=20261224b';

/** archive.org / ISO 639 language codes → display names. */
export const LANGUAGE_NAMES = {
  ben: 'Bengali',
  hin: 'Hindi',
  eng: 'English',
  urd: 'Urdu',
  ara: 'Arabic',
  spa: 'Spanish',
  fra: 'French',
  deu: 'German',
  por: 'Portuguese',
  rus: 'Russian',
  tam: 'Tamil',
  tel: 'Telugu',
  mar: 'Marathi',
  guj: 'Gujarati',
  pan: 'Punjabi',
  kan: 'Kannada',
  mal: 'Malayalam',
  ori: 'Odia',
  asm: 'Assamese',
  san: 'Sanskrit',
  per: 'Persian',
  fas: 'Persian',
  tur: 'Turkish',
  ind: 'Indonesian',
  ita: 'Italian',
  jpn: 'Japanese',
  kor: 'Korean',
  chi: 'Chinese',
  zho: 'Chinese'
};

/**
 * Alias archive/ISO codes -> canonical code in LANGUAGE_NAMES
 * (bibliographic vs terminological ISO 639-2, ISO 639-1 short
 * codes). Query values include the 3-letter aliases + the English
 * name, because archive.org language values mix all three forms.
 */
export const LANGUAGE_ALIASES = {
  bn: 'ben', hi: 'hin', en: 'eng', ur: 'urd', ar: 'ara', es: 'spa',
  fr: 'fra', fre: 'fra', de: 'deu', ger: 'deu', pt: 'por', ru: 'rus',
  ta: 'tam', te: 'tel', mr: 'mar', gu: 'guj', pa: 'pan', kn: 'kan',
  ml: 'mal', or: 'ori', ory: 'ori', as: 'asm', sa: 'san', fa: 'fas',
  per: 'fas', tr: 'tur', id: 'ind', it: 'ita', ja: 'jpn', ko: 'kor',
  zh: 'zho', chi: 'zho'
};

/** Canonical name slug for a canonical code: ben -> bengali. */
export const languageSlug = (code) => {
  const c = LANGUAGE_ALIASES[String(code || '').trim().toLowerCase()] ||
    String(code || '').trim().toLowerCase();
  return taxonomySlug('language', LANGUAGE_NAMES[c] || c);
};

const CODE_BY_NAME_SLUG = {};
Object.entries(LANGUAGE_NAMES).forEach(([code, name]) => {
  if (code === 'per' || code === 'chi') return; // alias spellings
  CODE_BY_NAME_SLUG[taxonomySlug('language', name)] = code;
});
// Common alternate names for the same language.
CODE_BY_NAME_SLUG.bangla = 'ben';
CODE_BY_NAME_SLUG.farsi = 'fas';
CODE_BY_NAME_SLUG.oriya = 'ori';

/**
 * Resolve any /language/<value> form — name slug (english), code
 * (eng), alias code (fre), legacy name (English) or unknown value —
 * to { code, name, slug, clause, known }. Known languages query
 * every archive spelling (canonical code, 3-letter aliases, name);
 * unknown values query their code/token form, never a dead end.
 */
export function resolveLanguage(value) {
  const raw = String(value || '').trim();
  const lower = raw.toLowerCase();
  const rawSlug = taxonomySlug('language', raw);
  const code = LANGUAGE_ALIASES[lower] ||
    (LANGUAGE_NAMES[lower] ? lower : '') ||
    CODE_BY_NAME_SLUG[lower] || CODE_BY_NAME_SLUG[rawSlug] || '';
  if (code) {
    const name = LANGUAGE_NAMES[code];
    const queryValues = [...new Set([
      code,
      ...Object.entries(LANGUAGE_ALIASES)
        .filter(([alias, target]) => target === code && alias.length === 3)
        .map(([alias]) => alias),
      name
    ])];
    return {
      code,
      name,
      slug: taxonomySlug('language', name),
      clause: `language:(${queryValues
        .map((v) => `"${sanitizeSolrClause(v)}"`).join(' OR ')})`,
      known: true
    };
  }
  const slug = rawSlug || lower;
  const name = provisionalSlugName(slug, 'language');
  return {
    code: /^[a-z]{2,3}$/.test(lower) ? lower : slug,
    name,
    slug,
    clause: slugTokens(slug).length > 1
      ? slugTokenClause('language', slug, 'AND')
      : `language:("${sanitizeSolrClause(lower || slug)}")`,
    known: false
  };
}

/** Display name for a code/name/slug; unknown codes humanize. */
export function languageName(code) {
  const raw = String(code || '').trim();
  if (!raw) return 'Language';
  return resolveLanguage(raw).name;
}

const TYPES = [
  { id: 'all', label: 'All', icon: 'explore', mediatype: '' },
  { id: 'books', label: 'Books', icon: 'books', mediatype: 'texts' },
  { id: 'audio', label: 'Audio', icon: 'audio', mediatype: 'audio' },
  { id: 'video', label: 'Video', icon: 'video', mediatype: 'movies' },
  { id: 'images', label: 'Images', icon: 'images', mediatype: 'image' },
  { id: 'software', label: 'Software', icon: 'software', mediatype: 'software' }
];
const SORT_OPTS = [
  ['downloads desc', 'Most Popular'],
  ['date desc', 'Newest First'],
  ['avg_rating desc', 'Highest Rated'],
  ['date asc', 'Oldest First']
];
const TAG_SUGGESTIONS = ['literature', 'history', 'philosophy', 'poetry', 'religion', 'science', 'music', 'film', 'children', 'education'];

export async function renderLanguagePage({ root, params, query }) {
  const rawParam = String(params.code || '').trim();
  const resolved = resolveLanguage(rawParam);
  const code = resolved.code;
  const name = resolved.name;
  const slug = resolved.slug;
  const cleanPath = `/language/${slug}`;
  // Bengali duplicate control: curated /bengali is canonical, this
  // all-works page still renders at /language/bengali.
  const canonicalPath = code === 'ben' ? '/bengali' : cleanPath;
  // Old code/alias/name URL -> clean name slug, client replace.
  if (rawParam && slug && rawParam !== slug) replaceUrlPath(cleanPath);
  const description = `${name} books, audiobooks, films, images and software from the Internet Archive — free to read, listen, watch and download on LibraVault.`;

  let activeIdx = Math.max(0, TYPES.findIndex((t) => t.id === query?.get('type')));
  let sort = SORT_OPTS.some(([v]) => v === query?.get('sort')) ? query.get('sort') : 'downloads desc';
  let yearFrom = (query?.get('from') || '').replace(/[^0-9]/g, '').slice(0, 4);
  let yearTo = (query?.get('to') || '').replace(/[^0-9]/g, '').slice(0, 4);
  // Multi-value tag facet: repeated params (?tag=a&tag=b); a single
  // legacy ?tag= still parses as a one-value list.
  let tags = parseMultiParam(query, 'tag', { maxLength: 60 });
  let page = 1;
  let totalFound = 0;
  let loading = false;
  let loadedDocs = [];

  updatePageSeo({
    title: `${name} Books, Audio & Films | LibraVault`,
    description,
    canonicalPath,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `${name} Books, Audio & Films`,
      description,
      inLanguage: code,
      url: `${window.location.origin}${canonicalPath}`
    }
  });

  // Cross-links to the other mapped languages (internal linking;
  // alias codes per/chi are skipped so each language appears once).
  const otherLanguages = Object.entries(LANGUAGE_NAMES)
    .filter(([c]) => c !== code && c !== 'per' && c !== 'chi')
    .map(([c, n]) => `<a href="/language/${languageSlug(c)}" class="chip-pill" data-nav style="text-decoration:none">${escapeHtml(n)}</a>`)
    .join('');

  root.innerHTML = `
    <style>
      /* Organized compact filter panel + drawer — same pattern as searchPage.js */
      .lang-filter-panel{padding:12px 16px !important;margin-bottom:16px}
      .lang-filter-head{display:flex;gap:8px;align-items:center;flex-wrap:nowrap}
      .lang-filter-head .search-chip-row{flex:1 1 auto;min-width:0;margin-top:0}
      #lang-filter-btn{flex:0 0 auto;min-height:44px;position:relative;white-space:nowrap}
      .filter-count-badge{display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:var(--brand-gold);color:var(--text-inverse);font-size:.72rem;font-weight:700;line-height:1}
      .filter-count-badge[hidden]{display:none}
      .search-chip-row{display:flex;flex-wrap:nowrap;gap:8px;max-width:100%;min-width:0;overflow-x:auto;overflow-y:hidden;padding:2px 14px 6px 2px;margin-top:10px;scrollbar-width:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;touch-action:pan-x pan-y;scroll-snap-type:x proximity;-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 26px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 26px),transparent)}
      .search-chip-row::-webkit-scrollbar{display:none}
      .search-chip-row .chip-pill{flex:0 0 auto;white-space:nowrap;min-height:38px;padding:0 13px;gap:6px;touch-action:pan-x pan-y;scroll-snap-align:start;-webkit-user-drag:none;user-select:none}
      .search-chip-row .chip-pill svg{flex:0 0 auto;pointer-events:none}
      #lang-active-filters{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
      #lang-active-filters:empty{display:none}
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
      .filter-drawer select,.filter-drawer input[type="text"],.filter-drawer input[type="number"]{width:100%;min-height:44px;box-sizing:border-box}
      .filter-year-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
      .filter-tag-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
      .filter-drawer-foot{display:flex;gap:10px;padding:14px 18px calc(14px + env(safe-area-inset-bottom));border-top:1px solid var(--divider-subtle)}
      .filter-drawer-foot .btn-glass,.filter-drawer-foot .btn-gold{flex:1 1 0;min-width:0;min-height:48px;padding:0 18px;justify-content:center;white-space:nowrap}
      @media (prefers-reduced-motion:reduce){.filter-drawer,.filter-drawer-backdrop{transition:none}}
    </style>
    <section class="hub-banner fade-in-up" style="--hub-accent:var(--accent-books)">
      <div>
        <div class="section-eyebrow" style="color:var(--accent-books)">Collection • Language</div>
        <h1 class="section-title" style="font-size:clamp(1.34rem, 2.8vw, 2.1rem)">${escapeHtml(name)} Collection</h1>
        <p style="margin:6px 0 0;color:var(--text-secondary);max-width:620px;font-size:0.92rem">${escapeHtml(name)} books, audio, video, images and software from the Internet Archive — all in one place.</p>
        <div class="collection-stats" id="language-stats" aria-live="polite"></div>
        ${code === 'ben' ? `<p style="margin:8px 0 0;font-size:0.88rem"><a href="/bengali" data-nav>বাংলা সংগ্রহ · Curated Bengali Collection →</a></p>` : ''}
      </div>
      <div style="display:flex;align-items:center;gap:10px">
        <label for="language-sort" class="sr-only">Sort works</label>
        <select id="language-sort" class="hub-sort-select">
          ${SORT_OPTS.map(([v, lbl]) => `<option value="${v}" ${v === sort ? 'selected' : ''}>${lbl}</option>`).join('')}
        </select>
      </div>
    </section>

    <div class="surface-card lang-filter-panel">
      <div class="lang-filter-head">
        <div class="search-chip-row" id="language-types" role="group" aria-label="${escapeHtml(name)} media type">
          ${TYPES.map((t, i) => `<button type="button" class="chip-pill ${i === activeIdx ? 'active' : ''}" data-type="${i}" aria-pressed="${i === activeIdx}">${icon(t.icon, 16)} ${escapeHtml(t.label)}</button>`).join('')}
        </div>
        <button type="button" id="lang-filter-btn" class="btn-glass" aria-haspopup="dialog">${icon('filter', 18)} Filters <span class="filter-count-badge" id="lang-filter-count" hidden>0</span></button>
      </div>
      <div id="lang-active-filters" aria-label="Active filters"></div>
    </div>

    <div id="language-count" class="mono-tabular" style="font-size:0.78rem;color:var(--text-muted);margin-bottom:14px"></div>
    <div id="language-grid" class="media-grid"></div>

    <div style="display:flex;justify-content:center;margin-top:28px">
      <button type="button" id="language-load-more" class="btn-glass hidden">Load More Works</button>
    </div>

    <section style="margin-top:40px">
      <h2 class="section-title" style="font-size:1.05rem;margin-bottom:12px">Browse by Language</h2>
      <div class="pill-strip" style="flex-wrap:wrap">${otherLanguages}</div>
    </section>

    <div class="filter-drawer-backdrop" id="lang-filter-backdrop"></div>
    <aside class="filter-drawer" id="lang-filter-drawer" role="dialog" aria-modal="true" aria-label="${escapeHtml(name)} filters" aria-hidden="true">
      <div class="filter-drawer-head">
        <h3>${icon('filter', 18)} Filters</h3>
        <button type="button" class="filter-drawer-close" id="lang-filter-close" aria-label="Close filters">${icon('close', 18)}</button>
      </div>
      <div class="filter-drawer-body">
        <section>
          <p class="filter-section-title">Sort By</p>
          <select id="lang-flt-sort" class="hub-sort-select">
            ${SORT_OPTS.map(([v, lbl]) => `<option value="${v}">${lbl}</option>`).join('')}
          </select>
        </section>
        <section>
          <p class="filter-section-title">Year</p>
          <div class="filter-year-grid">
            <input id="lang-flt-from" type="number" class="topbar-search-input" style="padding:0 14px" placeholder="From e.g. 1900" aria-label="Year from" />
            <input id="lang-flt-to" type="number" class="topbar-search-input" style="padding:0 14px" placeholder="To e.g. 2025" aria-label="Year to" />
          </div>
        </section>
        <section>
          <p class="filter-section-title">Tag / Subject</p>
          <p class="facet-note">From the loaded works — counts show how many loaded works carry each tag. Ticking several tags matches any of them.</p>
          <div id="lang-flt-tag-facets"></div>
          <input id="lang-flt-tag" type="text" class="topbar-search-input" style="padding:0 14px" list="lang-flt-tag-list" placeholder="Or type another tag" aria-label="Custom tag or subject" />
          <datalist id="lang-flt-tag-list">
            ${TAG_SUGGESTIONS.map((s) => `<option value="${s}"></option>`).join('')}
          </datalist>
          <div class="filter-tag-chips">
            ${TAG_SUGGESTIONS.map((s) => `<button type="button" class="chip-pill" data-tag-chip="${s}">${escapeHtml(s)}</button>`).join('')}
          </div>
        </section>
      </div>
      <div class="filter-drawer-foot">
        <button type="button" class="btn-glass" id="lang-flt-clear">Clear All</button>
        <button type="button" class="btn-gold" id="lang-flt-apply">Apply Filters</button>
      </div>
    </aside>
  `;

  const grid = root.querySelector('#language-grid');
  const countEl = root.querySelector('#language-count');
  const loadMoreBtn = root.querySelector('#language-load-more');
  const sortEl = root.querySelector('#language-sort');
  const drawer = root.querySelector('#lang-filter-drawer');
  const backdrop = root.querySelector('#lang-filter-backdrop');
  const activeFiltersEl = root.querySelector('#lang-active-filters');
  const filterCountEl = root.querySelector('#lang-filter-count');

  // Filters in the URL query (shareable); canonical stays the plain
  // collection page — updatePageSeo above already set it without query.
  const syncUrl = () => {
    const p = new URLSearchParams();
    if (activeIdx !== 0) p.set('type', TYPES[activeIdx].id);
    if (sort !== 'downloads desc') p.set('sort', sort);
    if (yearFrom) p.set('from', yearFrom);
    if (yearTo) p.set('to', yearTo);
    tags.forEach((v) => p.append('tag', v));
    const qs = p.toString();
    if (window.location.protocol.startsWith('http')) {
      window.history.replaceState(window.history.state, '', `${cleanPath}${qs ? `?${qs}` : ''}`);
    }
  };

  const activeFilterList = () => {
    const list = [];
    tags.forEach((v) => list.push({ key: `tag:${v}`, label: `Tag: ${v}` }));
    if (yearFrom || yearTo) list.push({ key: 'years', label: `Years: ${yearFrom || '…'}–${yearTo || '…'}` });
    if (sort !== 'downloads desc') list.push({ key: 'sort', label: `Sort: ${SORT_OPTS.find(([v]) => v === sort)?.[1] || sort}` });
    return list;
  };

  const renderActiveFilters = () => {
    const list = activeFilterList();
    filterCountEl.textContent = String(list.length);
    filterCountEl.hidden = list.length === 0;
    activeFiltersEl.innerHTML = list.map((f) => `
      <button type="button" class="active-filter-chip" data-remove-filter="${f.key}" aria-label="Remove filter ${escapeHtml(f.label)}">
        ${escapeHtml(f.label)} <span class="af-x">${icon('close', 12)}</span>
      </button>`).join('');
    activeFiltersEl.querySelectorAll('[data-remove-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.removeFilter;
        if (key.startsWith('tag:')) tags = tags.filter((v) => v !== key.slice(4));
        if (key === 'years') { yearFrom = ''; yearTo = ''; }
        if (key === 'sort') { sort = 'downloads desc'; sortEl.value = sort; }
        fetchItems(true);
      });
    });
  };

  // Checkbox tag facet aggregated from the works loaded so far.
  const refreshFacetLists = () => {
    const box = drawer.querySelector('#lang-flt-tag-facets');
    if (box) {
      box.innerHTML = facetCheckboxListHtml({
        name: 'tag',
        items: aggregateFacetValues(loadedDocs, (d) => cleanSubjectTags(d.subjects)),
        selected: tags
      });
    }
  };

  // Header stats: unfiltered live numFound + approx. downloads summed
  // from the top works (deduped with the default catalog fetch).
  const loadStats = async () => {
    try {
      const res = await searchArchive({
        query: resolved.clause,
        sort: 'downloads desc',
        rows: 24,
        page: 1
      });
      renderCollectionStats(root.querySelector('#language-stats'), {
        numFound: res.numFound, docs: res.docs, worksLabel: `${name} works`
      });
    } catch { /* stats are decorative — the grid below reports errors */ }
  };

  const fetchItems = async (reset = false) => {
    if (loading) return;
    loading = true;
    syncUrl();
    renderActiveFilters();
    const type = TYPES[activeIdx];
    grid.classList.toggle('video-grid', type.mediatype === 'movies');
    if (reset) {
      page = 1;
      grid.innerHTML = renderSkeletonCards(12, type.mediatype);
      loadMoreBtn.classList.add('hidden');
    } else {
      loadMoreBtn.textContent = 'Loading…';
      loadMoreBtn.disabled = true;
    }

    try {
      // Ticked tags OR together, AND-ed with language / type / year.
      const tagClause = facetClause('subject', tags, sanitizeSolrClause);
      const res = await searchArchive({
        // "All" = the five surfaced mediatypes: searchArchive adds its
        // ALLOWED_MEDIATYPES allowlist clause when no mediatype is set.
        query: `${resolved.clause}${tagClause ? ` AND ${tagClause}` : ''}`,
        mediatype: type.mediatype,
        sort,
        yearFrom,
        yearTo,
        rows: 24,
        page
      });
      if (reset) {
        loadedDocs = res.docs;
      } else {
        const seen = new Set(loadedDocs.map((d) => d.identifier));
        loadedDocs = [...loadedDocs, ...res.docs.filter((d) => !seen.has(d.identifier))];
      }
      refreshFacetLists();
      totalFound = res.numFound;
      countEl.textContent = `${totalFound.toLocaleString()} ${name} works available`;

      const html = res.docs.map((d) => renderMediaCard(d)).join('');
      if (reset) {
        grid.innerHTML = html || `
          <div class="empty-state" style="grid-column:1/-1">
            <h3>No ${escapeHtml(name)} works found</h3>
            <p>Nothing matched these filters right now — in Safe Mode only Creative Commons / public-domain works are shown. Try clearing a filter, or search the full archive.</p>
            <p style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin:0">
              <a href="/search?lang=${encodeURIComponent(code)}" class="btn-gold" data-nav style="text-decoration:none">Search ${escapeHtml(name)} works</a>
              <a href="${cleanPath}" class="btn-glass" data-nav style="text-decoration:none">Clear filters</a>
              <a href="/books" class="btn-glass" data-nav style="text-decoration:none">Browse all Books</a>
            </p>
          </div>`;
      } else if (html) {
        grid.insertAdjacentHTML('beforeend', html);
      }
      bindImageFallbacks(grid);

      const loadedCount = grid.querySelectorAll('.media-card').length;
      if (loadedCount < totalFound && res.docs.length) {
        loadMoreBtn.classList.remove('hidden');
        loadMoreBtn.textContent = 'Load More Works';
        loadMoreBtn.disabled = false;
      } else {
        loadMoreBtn.classList.add('hidden');
      }
    } catch {
      if (reset) {
        grid.innerHTML = `
          <div class="empty-state" style="grid-column:1/-1">
            <h3>Connection interrupted</h3>
            <p>Unable to reach archive.org right now. Please try again.</p>
            <button type="button" class="btn-gold" id="language-retry-btn">${icon('explore', 18)} Retry</button>
          </div>
        `;
        grid.querySelector('#language-retry-btn')?.addEventListener('click', () => fetchItems(true));
      } else {
        loadMoreBtn.textContent = 'Load More Works';
        loadMoreBtn.disabled = false;
      }
    } finally {
      loading = false;
    }
  };

  root.querySelectorAll('#language-types button').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeIdx = Number(btn.dataset.type);
      root.querySelectorAll('#language-types button').forEach((b) => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });
      btn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
      fetchItems(true);
    });
  });

  sortEl?.addEventListener('change', () => {
    sort = sortEl.value;
    fetchItems(true);
  });

  /* ---- Filter drawer (mobile + desktop, search pattern) ---- */
  const onDrawerKey = (e) => { if (e.key === 'Escape') closeDrawer(); };
  const openDrawer = () => {
    drawer.querySelector('#lang-flt-sort').value = sort;
    drawer.querySelector('#lang-flt-from').value = yearFrom;
    drawer.querySelector('#lang-flt-to').value = yearTo;
    refreshFacetLists(); // ticked state = applied selection
    drawer.querySelector('#lang-flt-tag').value = '';
    drawer.querySelectorAll('[data-tag-chip]').forEach((b) => b.classList.toggle('active', tags.includes(b.dataset.tagChip)));
    drawer.classList.add('open');
    backdrop.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onDrawerKey);
    drawer.querySelector('#lang-filter-close')?.focus();
  };
  const closeDrawer = () => {
    drawer.classList.remove('open');
    backdrop.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    document.removeEventListener('keydown', onDrawerKey);
    root.querySelector('#lang-filter-btn')?.focus();
  };

  root.querySelector('#lang-filter-btn')?.addEventListener('click', openDrawer);
  backdrop?.addEventListener('click', closeDrawer);
  drawer.querySelector('#lang-filter-close')?.addEventListener('click', closeDrawer);
  drawer.querySelectorAll('[data-tag-chip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = drawer.querySelector('#lang-flt-tag');
      input.value = input.value === btn.dataset.tagChip ? '' : btn.dataset.tagChip;
      drawer.querySelectorAll('[data-tag-chip]').forEach((b) => b.classList.toggle('active', b.dataset.tagChip === input.value));
    });
  });
  drawer.querySelector('#lang-flt-clear')?.addEventListener('click', () => {
    sort = 'downloads desc';
    sortEl.value = sort;
    yearFrom = '';
    yearTo = '';
    tags = [];
    closeDrawer();
    fetchItems(true);
  });
  bindFacetExpand(drawer);
  drawer.querySelector('#lang-flt-apply')?.addEventListener('click', () => {
    sort = drawer.querySelector('#lang-flt-sort').value;
    sortEl.value = sort;
    yearFrom = drawer.querySelector('#lang-flt-from').value.replace(/[^0-9]/g, '').slice(0, 4);
    yearTo = drawer.querySelector('#lang-flt-to').value.replace(/[^0-9]/g, '').slice(0, 4);
    tags = withCustomValue(readFacetSelection(drawer, 'tag'), drawer.querySelector('#lang-flt-tag').value, { maxLength: 60 });
    closeDrawer();
    fetchItems(true);
  });

  loadMoreBtn?.addEventListener('click', () => {
    page++;
    fetchItems(false);
  });

  loadStats();
  await fetchItems(true);

  return () => {
    document.removeEventListener('keydown', onDrawerKey);
    document.body.style.overflow = '';
  };
}
