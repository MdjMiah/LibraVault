/**
 * Creator Profile & Media Hub (/creator/:name)
 * Gradient initials avatar, deterministic follower count, synced + Follow/Following toggle,
 * organized compact filter UI (same pattern as /search): media-type chips,
 * Filters button with active-count badge, removable active-filter chips, and
 * a right-side filter drawer (sort / language / year / tag) that works as a
 * mobile drawer. Filter state lives in the URL query (?type=&sort=&lang=
 * &from=&to=&tag=) so filtered views are shareable, while the canonical
 * always points at the plain /creator/<name> page.
 */
import { searchArchive, sanitizeSolrClause } from '../services/archiveApi.js?v=20261220b';
import { libraryStore } from '../store/libraryStore.js?v=20261220b';
import { escapeHtml, getInitials, deterministicFollowerCount, icon, cleanSubjectTags } from '../utils/format.js?v=20261220b';
import { updatePageSeo } from '../utils/seo.js?v=20261220b';
import { renderMediaCard, renderSkeletonCards, bindImageFallbacks } from '../components/ui.js?v=20261220b';
import { followButtonHtml, bindFollowButtons } from '../components/followButton.js?v=20261220b';
import {
  aggregateFacetValues, facetCheckboxListHtml, bindFacetExpand, readFacetSelection,
  facetClause, parseMultiParam, withCustomValue, renderCollectionStats
} from '../components/facetFilter.js?v=20261220b';
import { languageName } from './languagePage.js?v=20261220b';

const CREATOR_TABS = [
  { id: 'all', label: 'All Works', icon: 'explore' },
  { id: 'texts', label: 'Books', icon: 'books' },
  { id: 'audio', label: 'Audio', icon: 'audio' },
  { id: 'movies', label: 'Video', icon: 'video' },
  { id: 'image', label: 'Images', icon: 'images' },
  { id: 'software', label: 'Software', icon: 'software' }
];
// URL-friendly sort keys (raw Solr sorts from /search links also accepted).
const SORT_OPTS = [
  ['popular', 'downloads desc', 'Most Popular'],
  ['newest', 'date desc', 'Newest First'],
  ['rated', 'avg_rating desc', 'Highest Rated'],
  ['oldest', 'date asc', 'Oldest First']
];
const sortKeyFromQuery = (v) =>
  SORT_OPTS.find(([key, raw]) => key === v || raw === v)?.[0] || 'popular';
const cleanYear = (v) => {
  const y = String(v || '').replace(/\D/g, '').slice(0, 4);
  return y.length === 4 ? y : '';
};

export async function renderCreatorPage({ root, params, query }) {
  const creatorName = params.name || 'Internet Archive';
  const canonicalPath = `/creator/${encodeURIComponent(creatorName)}`;
  let activeType = CREATOR_TABS.some((t) => t.id === query?.get('type')) ? query.get('type') : 'all';
  let sortKey = sortKeyFromQuery(query?.get('sort'));
  // Multi-value facets: repeated params (?tag=a&tag=b&lang=ben&lang=eng);
  // a single legacy ?tag= / ?lang= still parses as a one-value list.
  let languages = parseMultiParam(query, 'lang', { maxLength: 40 }).map((v) => v.toLowerCase());
  let yearFrom = cleanYear(query?.get('from'));
  let yearTo = cleanYear(query?.get('to'));
  let tags = parseMultiParam(query, 'tag', { maxLength: 80 });
  let page = 1;
  let loadedDocs = [];
  let isFollowing = libraryStore.isFollowing(creatorName);

  updatePageSeo({
    title: `${creatorName} — Creator Archive`,
    description: `Explore books, audiobooks, videos, and visual archives by ${creatorName} on LibraVault.`,
    // Filtered views (?type=…&sort=…) canonicalise to the plain creator page.
    canonicalPath
  });

  root.innerHTML = `
    <style>
      /* Organized compact creator filter panel (same pattern as /search) */
      .creator-filter-panel{padding:12px 14px !important;margin-bottom:16px}
      .creator-chip-row{display:flex;flex-wrap:nowrap;gap:8px;max-width:100%;min-width:0;overflow-x:auto;overflow-y:hidden;padding:2px 14px 6px 2px;scrollbar-width:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;touch-action:pan-x pan-y;cursor:grab;scroll-snap-type:x proximity;-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 26px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 26px),transparent)}
      .creator-chip-row::-webkit-scrollbar{display:none}
      .creator-chip-row.dragging{cursor:grabbing;scroll-snap-type:none}
      .creator-chip-row .chip-pill{flex:0 0 auto;white-space:nowrap;min-height:38px;padding:0 13px;gap:6px;touch-action:pan-x pan-y;scroll-snap-align:start;-webkit-user-drag:none;user-select:none}
      .creator-chip-row .chip-pill svg{flex:0 0 auto;pointer-events:none}
      #creator-filter-btn{flex:0 0 auto;min-height:44px;position:relative;white-space:nowrap}
      .filter-count-badge{display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:var(--brand-gold);color:var(--text-inverse);font-size:.72rem;font-weight:700;line-height:1}
      .filter-count-badge[hidden]{display:none}
      #creator-active-filters{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
      #creator-active-filters:empty{display:none}
      .active-filter-chip{display:inline-flex;align-items:center;gap:7px;min-height:34px;padding:0 8px 0 12px;border-radius:999px;border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);color:var(--text-primary);font-size:.82rem;cursor:pointer}
      .active-filter-chip .af-x{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:var(--pill-bg)}
      .active-filter-chip:hover .af-x{background:var(--pill-bg-hover)}
      /* Filter drawer (right sidebar / mobile drawer) */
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
      .filter-drawer-foot{display:flex;gap:10px;padding:14px 18px calc(14px + env(safe-area-inset-bottom));border-top:1px solid var(--divider-subtle)}
      .filter-drawer-foot .btn-glass,.filter-drawer-foot .btn-gold{flex:1 1 0;min-width:0;min-height:48px;padding:0 18px;justify-content:center;white-space:nowrap}
      @media (prefers-reduced-motion:reduce){.filter-drawer,.filter-drawer-backdrop{transition:none}}
    </style>
    <section class="surface-card fade-in-up" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:18px">
      <div style="display:flex;align-items:center;gap:16px;min-width:0">
        <div class="avatar-circle xl">${escapeHtml(getInitials(creatorName))}</div>
        <div style="min-width:0">
          <div class="section-eyebrow">Verified Open Archive Creator</div>
          <h1 style="margin:0;font-family:var(--font-editorial);font-size:clamp(1.4rem,2.6vw,2rem)">${escapeHtml(creatorName)}</h1>
          <div class="mono-tabular" id="creator-followers" style="font-size:0.82rem;color:var(--text-muted);margin-top:4px">
            ${deterministicFollowerCount(creatorName, isFollowing ? 1 : 0)}
          </div>
        </div>
      </div>

      ${followButtonHtml(creatorName, { label: 'Follow Creator' })}
      <div class="collection-stats" id="creator-stats" aria-live="polite" style="flex:1 1 100%;margin-top:-8px"></div>
    </section>

    <div class="surface-card creator-filter-panel fade-in-up">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:nowrap">
        <div class="creator-chip-row" id="creator-tabs" role="group" aria-label="Media type" style="flex:1 1 auto;min-width:0">
          ${CREATOR_TABS.map((t) => `<button type="button" class="chip-pill ${t.id === activeType ? 'active' : ''}" data-type="${t.id}">${icon(t.icon, 16)} ${t.label}</button>`).join('')}
        </div>
        <button type="button" id="creator-filter-btn" class="btn-glass" aria-haspopup="dialog">${icon('filter', 18)} Filters <span class="filter-count-badge" id="creator-filter-count" hidden>0</span></button>
      </div>
      <div id="creator-active-filters" aria-label="Active filters"></div>
    </div>

    <div id="creator-count" class="mono-tabular" style="font-size:0.8rem;color:var(--text-muted);margin-bottom:14px"></div>
    <div id="creator-grid" class="media-grid"></div>

    <div style="display:flex;justify-content:center;margin-top:24px">
      <button type="button" id="creator-load-more" class="btn-glass hidden">Load More Works</button>
    </div>

    <div class="filter-drawer-backdrop" id="creator-filter-backdrop"></div>
    <aside class="filter-drawer" id="creator-filter-drawer" role="dialog" aria-modal="true" aria-label="Creator works filters" aria-hidden="true">
      <div class="filter-drawer-head">
        <h3>${icon('filter', 18)} Filters</h3>
        <button type="button" class="filter-drawer-close" id="creator-filter-close" aria-label="Close filters">${icon('close', 18)}</button>
      </div>
      <div class="filter-drawer-body">
        <section>
          <p class="filter-section-title">Sort By</p>
          <select id="cflt-sort" class="hub-sort-select">
            ${SORT_OPTS.map(([key, , lbl]) => `<option value="${key}">${lbl}</option>`).join('')}
          </select>
        </section>
        <section>
          <p class="filter-section-title">Tag / Subject</p>
          <p class="facet-note">From the loaded works — counts show how many loaded works carry each tag. Ticking several tags matches any of them.</p>
          <div id="cflt-tag-facets"></div>
          <input id="cflt-tag" type="text" class="topbar-search-input" style="padding:0 14px" list="cflt-tag-list" placeholder="Or type another tag" aria-label="Custom tag" />
          <datalist id="cflt-tag-list"></datalist>
        </section>
        <section>
          <p class="filter-section-title">Language</p>
          <p class="facet-note">From the loaded works. Ticking several languages matches any of them.</p>
          <div id="cflt-lang-facets"></div>
          <input id="cflt-lang" type="text" class="topbar-search-input" style="padding:0 14px" list="cflt-lang-list" placeholder="Or type a code (e.g. ben, eng, hin)" aria-label="Custom language code" />
          <datalist id="cflt-lang-list">
            <option value="ben">Bengali</option><option value="eng">English</option>
            <option value="hin">Hindi</option><option value="spa">Spanish</option>
            <option value="ara">Arabic</option><option value="urd">Urdu</option>
            <option value="fre">French</option><option value="deu">German</option>
          </datalist>
        </section>
        <section>
          <p class="filter-section-title">Year</p>
          <div class="filter-year-grid">
            <input id="cflt-from" type="number" class="topbar-search-input" style="padding:0 14px" placeholder="From e.g. 1900" aria-label="Year from" />
            <input id="cflt-to" type="number" class="topbar-search-input" style="padding:0 14px" placeholder="To e.g. 2025" aria-label="Year to" />
          </div>
        </section>
      </div>
      <div class="filter-drawer-foot">
        <button type="button" class="btn-glass" id="cflt-clear">Clear All</button>
        <button type="button" class="btn-gold" id="cflt-apply">Apply Filters</button>
      </div>
    </aside>
  `;

  const grid = root.querySelector('#creator-grid');
  const countEl = root.querySelector('#creator-count');
  const loadMoreBtn = root.querySelector('#creator-load-more');
  const drawer = root.querySelector('#creator-filter-drawer');
  const backdrop = root.querySelector('#creator-filter-backdrop');
  const activeFiltersEl = root.querySelector('#creator-active-filters');
  const filterCountEl = root.querySelector('#creator-filter-count');

  const hasFilters = () =>
    activeType !== 'all' || sortKey !== 'popular' || languages.length || yearFrom || yearTo || tags.length;

  const syncUrl = () => {
    const p = new URLSearchParams();
    if (activeType !== 'all') p.set('type', activeType);
    if (sortKey !== 'popular') p.set('sort', sortKey);
    languages.forEach((v) => p.append('lang', v));
    if (yearFrom) p.set('from', yearFrom);
    if (yearTo) p.set('to', yearTo);
    tags.forEach((v) => p.append('tag', v));
    const qs = p.toString();
    if (window.location.protocol.startsWith('http')) {
      window.history.replaceState({}, '', `${canonicalPath}${qs ? `?${qs}` : ''}`);
    }
  };

  const activeFilterList = () => {
    const list = [];
    tags.forEach((v) => list.push({ key: `tag:${v}`, label: `Tag: ${v}` }));
    languages.forEach((v) => list.push({ key: `language:${v}`, label: `Language: ${languageName(v)}` }));
    if (yearFrom || yearTo) list.push({ key: 'years', label: `Years: ${yearFrom || '…'}–${yearTo || '…'}` });
    if (sortKey !== 'popular') list.push({ key: 'sort', label: `Sort: ${SORT_OPTS.find(([k]) => k === sortKey)?.[2] || sortKey}` });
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
        if (key.startsWith('language:')) languages = languages.filter((v) => v !== key.slice(9));
        if (key === 'years') { yearFrom = ''; yearTo = ''; }
        if (key === 'sort') sortKey = 'popular';
        fetchCatalog(true);
      });
    });
  };

  const clearAllFilters = () => {
    activeType = 'all';
    sortKey = 'popular';
    languages = [];
    yearFrom = '';
    yearTo = '';
    tags = [];
    root.querySelectorAll('#creator-tabs button').forEach((b) => b.classList.toggle('active', b.dataset.type === 'all'));
  };

  // Checkbox facets aggregated from the works loaded so far (counts =
  // loaded works carrying the value). Selected values stay ticked even
  // when they are not in the loaded set. Also feeds the tag datalist.
  const refreshFacetLists = () => {
    const tagItems = aggregateFacetValues(loadedDocs, (d) => cleanSubjectTags(d.subjects));
    const tagBox = drawer.querySelector('#cflt-tag-facets');
    if (tagBox) tagBox.innerHTML = facetCheckboxListHtml({ name: 'tag', items: tagItems, selected: tags });
    const list = drawer.querySelector('#cflt-tag-list');
    if (list) list.innerHTML = tagItems.slice(0, 30).map((i) => `<option value="${escapeHtml(i.value)}"></option>`).join('');
    const langItems = aggregateFacetValues(loadedDocs, (d) => String(d.language || '').toLowerCase());
    const langBox = drawer.querySelector('#cflt-lang-facets');
    if (langBox) {
      langBox.innerHTML = facetCheckboxListHtml({
        name: 'lang', items: langItems, selected: languages,
        labelFor: (v) => (languageName(v) !== v ? `${languageName(v)} (${v})` : v)
      });
    }
  };

  // Header stats: unfiltered live numFound + approx. downloads summed
  // from the top works. Same params as the default catalog fetch, so
  // searchArchive dedupes/caches it; filtered views keep the totals.
  const loadStats = async () => {
    try {
      const res = await searchArchive({
        query: `creator:("${sanitizeSolrClause(creatorName)}")`,
        sort: 'downloads desc',
        rows: 24,
        page: 1
      });
      renderCollectionStats(root.querySelector('#creator-stats'), {
        numFound: res.numFound, docs: res.docs, worksLabel: 'works'
      });
    } catch { /* stats are decorative — the catalog below reports errors */ }
  };

  const fetchCatalog = async (reset = true) => {
    syncUrl();
    renderActiveFilters();
    if (reset) {
      page = 1;
      grid.className = `media-grid ${activeType === 'movies' ? 'video-grid' : ''}`;
      grid.innerHTML = renderSkeletonCards(12, activeType);
      loadMoreBtn.classList.add('hidden');
    } else {
      loadMoreBtn.textContent = 'Loading…';
      loadMoreBtn.disabled = true;
    }

    try {
      const safeCreator = sanitizeSolrClause(creatorName);
      // OR inside each facet, AND across facets / creator / type / year.
      const tagClause = facetClause('subject', tags, sanitizeSolrClause);
      const langClause = facetClause('language', languages, sanitizeSolrClause);
      const res = await searchArchive({
        query: `creator:("${safeCreator}")${tagClause ? ` AND ${tagClause}` : ''}${langClause ? ` AND ${langClause}` : ''}`,
        mediatype: activeType,
        sort: SORT_OPTS.find(([k]) => k === sortKey)?.[1] || 'downloads desc',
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
      countEl.textContent = `${res.numFound.toLocaleString()} archived works by ${creatorName}${hasFilters() ? ' (filtered)' : ''}`;
      const html = res.docs.map((d) => renderMediaCard(d)).join('');
      if (reset) {
        grid.innerHTML = html || `<div class="empty-state" style="grid-column:1/-1"><h3>No works match these filters</h3><p>Try another media type, or clear the year / language / tag filters.</p><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:12px"><button type="button" class="btn-gold" id="creator-clear-filters-btn">Clear Filters</button><a href="/" class="btn-glass" data-nav>Explore Archives</a></div></div>`;
        grid.querySelector('#creator-clear-filters-btn')?.addEventListener('click', () => {
          clearAllFilters();
          fetchCatalog(true);
        });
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
        grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><h3>Could not load creator catalog</h3><p>Connection to archive.org was interrupted.</p><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:12px"><button type="button" class="btn-gold" id="creator-retry-btn">Retry</button><a href="/" class="btn-glass" data-nav>Explore Archives</a></div></div>`;
        grid.querySelector('#creator-retry-btn')?.addEventListener('click', () => fetchCatalog(true));
      }
    }
  };

  bindFollowButtons(root, {
    onChange: (name, nowFollowing) => {
      isFollowing = nowFollowing;
      root.querySelector('#creator-followers').textContent =
        deterministicFollowerCount(creatorName, isFollowing ? 1 : 0);
    }
  });

  /* Media chip row: native touch swipe + mouse drag-to-scroll (search pattern). */
  const chipRow = root.querySelector('#creator-tabs');
  if (chipRow) {
    let down = false, startX = 0, startScroll = 0, dragged = false;
    chipRow.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; dragged = false; startX = e.clientX; startScroll = chipRow.scrollLeft;
    });
    chipRow.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 6) { dragged = true; chipRow.classList.add('dragging'); }
      if (dragged) chipRow.scrollLeft = startScroll - dx;
    });
    const endDrag = () => { down = false; chipRow.classList.remove('dragging'); };
    chipRow.addEventListener('pointerup', endDrag);
    chipRow.addEventListener('pointercancel', endDrag);
    chipRow.addEventListener('pointerleave', endDrag);
    chipRow.addEventListener('click', (e) => {
      if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; }
    }, true);
  }

  root.querySelectorAll('#creator-tabs button').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeType = btn.dataset.type;
      root.querySelectorAll('#creator-tabs button').forEach((b) => b.classList.toggle('active', b === btn));
      btn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
      fetchCatalog(true);
    });
  });

  /* ---- Filter drawer ---- */
  const onDrawerKey = (e) => { if (e.key === 'Escape') closeDrawer(); };
  const openDrawer = () => {
    drawer.querySelector('#cflt-sort').value = sortKey;
    refreshFacetLists(); // ticked state = applied selection
    drawer.querySelector('#cflt-tag').value = '';
    drawer.querySelector('#cflt-lang').value = '';
    drawer.querySelector('#cflt-from').value = yearFrom;
    drawer.querySelector('#cflt-to').value = yearTo;
    drawer.classList.add('open');
    backdrop.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onDrawerKey);
    drawer.querySelector('#creator-filter-close')?.focus();
  };
  const closeDrawer = () => {
    drawer.classList.remove('open');
    backdrop.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    document.removeEventListener('keydown', onDrawerKey);
    root.querySelector('#creator-filter-btn')?.focus();
  };

  root.querySelector('#creator-filter-btn')?.addEventListener('click', openDrawer);
  backdrop?.addEventListener('click', closeDrawer);
  drawer.querySelector('#creator-filter-close')?.addEventListener('click', closeDrawer);
  drawer.querySelector('#cflt-clear')?.addEventListener('click', () => {
    clearAllFilters();
    closeDrawer();
    fetchCatalog(true);
  });
  bindFacetExpand(drawer);
  drawer.querySelector('#cflt-apply')?.addEventListener('click', () => {
    sortKey = sortKeyFromQuery(drawer.querySelector('#cflt-sort').value);
    tags = withCustomValue(readFacetSelection(drawer, 'tag'), drawer.querySelector('#cflt-tag').value);
    languages = withCustomValue(
      readFacetSelection(drawer, 'lang').map((v) => v.toLowerCase()),
      drawer.querySelector('#cflt-lang').value.toLowerCase(),
      { maxLength: 40 }
    );
    yearFrom = cleanYear(drawer.querySelector('#cflt-from').value);
    yearTo = cleanYear(drawer.querySelector('#cflt-to').value);
    if (yearFrom && yearTo && yearFrom > yearTo) [yearFrom, yearTo] = [yearTo, yearFrom];
    closeDrawer();
    fetchCatalog(true);
  });

  loadMoreBtn?.addEventListener('click', () => {
    page++;
    fetchCatalog(false);
  });

  loadStats();
  await fetchCatalog(true);

  return () => {
    document.removeEventListener('keydown', onDrawerKey);
    document.body.style.overflow = '';
  };
}
