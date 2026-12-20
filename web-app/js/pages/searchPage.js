/**
 * Unified Archive Search Page (/search)
 * Organized compact panel: search + Filters button, one-line media format
 * chips with icons (horizontal scroll, never wraps), compact license row,
 * removable active-filter chips, and a right-side filter drawer
 * (license / sort / language / year) so everything is at hand.
 */
import { searchArchive } from '../services/archiveApi.js?v=20261220b';
import { trackEvent } from '../services/analytics.js?v=20261220b';
import { libraryStore } from '../store/libraryStore.js?v=20261220b';
import { escapeHtml, icon } from '../utils/format.js?v=20261220b';
import { updatePageSeo } from '../utils/seo.js?v=20261220b';
import { renderMediaCard, renderSkeletonCards, bindImageFallbacks } from '../components/ui.js?v=20261220b';

const MEDIA_TABS = [
  { id: 'all', label: 'All', icon: 'explore' },
  { id: 'texts', label: 'Books', icon: 'books' },
  { id: 'audio', label: 'Audio', icon: 'audio' },
  { id: 'movies', label: 'Video', icon: 'video' },
  { id: 'image', label: 'Images', icon: 'images' },
  { id: 'software', label: 'Software', icon: 'software' }
];
const LICENSE_OPTS = [
  { id: '', label: 'All', full: 'All Licenses (default)' },
  { id: 'cc', label: 'CC', full: 'Creative Commons' },
  { id: 'pd', label: 'CC0 · Public Domain', full: 'CC0 & Public Domain' }
];
const SORT_OPTS = [
  ['downloads desc', 'Most Popular'],
  // publicdate = when archive.org added it (the /recent landing);
  // date = the work's own publication year. Both are "newest".
  ['publicdate desc', 'Recently Added'],
  ['date desc', 'Newest First'],
  ['avg_rating desc', 'Highest Rated'],
  ['date asc', 'Oldest First']
];

export async function renderSearchPage({ root, query, navigate }) {
  let q = query.get('q') || '';
  let type = MEDIA_TABS.some((t) => t.id === query.get('type')) ? query.get('type') : 'all';
  let sort = query.get('sort') || 'downloads desc';
  let language = query.get('lang') || '';
  let license = ['cc', 'pd'].includes(query.get('license') || query.get('lic')) ? (query.get('license') || query.get('lic')) : '';
  let yearFrom = query.get('from') || '';
  let yearTo = query.get('to') || '';
  let page = 1;
  let debounceTimer = null;
  // Analytics: the initial run (arriving from the topbar submit or a
  // shared /search link) is not a new search; user-driven runs after
  // it (typing, recent pill, type/license/filter change) are.
  let firstSearchRun = true;

  updatePageSeo({
    title: q ? `Search "${q}" | LibraVault` : 'Search Open Archives | LibraVault',
    description: 'Search millions of books, audiobooks, cinema films, and high-res images directly from the Internet Archive.'
  });

  const renderRecentPills = () => {
    const recents = libraryStore.getState().recentSearches || [];
    if (!recents.length) return '';
    return `
      <div style="margin-bottom:14px">
        <div class="mono-tabular" style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;margin-bottom:6px">Recent Searches</div>
        <div class="pill-strip">
          ${recents.map((term) => `<button type="button" class="chip-pill" data-recent="${escapeHtml(term)}">${icon('clock', 14)} ${escapeHtml(term)}</button>`).join('')}
        </div>
      </div>
    `;
  };

  root.innerHTML = `
    <style>
      /* Organized compact search panel (v1.7.6) */
      .search-panel{padding:14px 16px !important}
      .search-head-row{display:flex;gap:8px;align-items:center;flex-wrap:nowrap}
      .search-head-row .topbar-search-form{flex:1 1 auto;min-width:0;max-width:none;order:0 !important}
      .search-head-row #search-filter-btn{order:1}
      #search-filter-btn{flex:0 0 auto;min-height:44px;position:relative;white-space:nowrap}
      .filter-count-badge{display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:var(--brand-gold);color:var(--text-inverse);font-size:.72rem;font-weight:700;line-height:1}
      .filter-count-badge[hidden]{display:none}
      .search-chip-row{display:flex;flex-wrap:nowrap;gap:8px;max-width:100%;min-width:0;overflow-x:auto;overflow-y:hidden;padding:2px 14px 6px 2px;margin-top:10px;scrollbar-width:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;touch-action:pan-x pan-y;cursor:grab;scroll-snap-type:x proximity;-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 26px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 26px),transparent)}
      .search-chip-row::-webkit-scrollbar{display:none}
      .search-chip-row.dragging{cursor:grabbing;scroll-snap-type:none}
      .search-chip-row .chip-pill{flex:0 0 auto;white-space:nowrap;min-height:38px;padding:0 13px;gap:6px;touch-action:pan-x pan-y;scroll-snap-align:start;-webkit-user-drag:none;user-select:none}
      .search-chip-row .chip-pill svg{flex:0 0 auto;pointer-events:none}
      .search-license-row{margin-top:2px;align-items:center}
      #search-active-filters{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
      #search-active-filters:empty{display:none}
      .active-filter-chip{display:inline-flex;align-items:center;gap:7px;min-height:34px;padding:0 8px 0 12px;border-radius:999px;border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);color:var(--text-primary);font-size:.82rem;cursor:pointer}
      .active-filter-chip .af-x{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:var(--pill-bg)}
      .active-filter-chip:hover .af-x{background:var(--pill-bg-hover)}
      /* Reserve the results-count line from first render (CLS): empty, its
         margins collapsed through and the grid sat 33.84px too high
         (19.84px line at inherited 1.55 + 14px margin-bottom), then jumped
         down when the count landed. min-height:1.55em = exactly one final
         line at this element's 0.8rem, so skeleton and loaded grid align. */
      #search-status{overflow-wrap:anywhere;min-height:1.55em}
      /* Filter drawer (right sidebar) */
      .filter-drawer-backdrop{position:fixed;inset:0;background:var(--scrim-dark);backdrop-filter:blur(3px);z-index:1200;opacity:0;pointer-events:none;transition:opacity .25s ease}
      .filter-drawer-backdrop.open{opacity:1;pointer-events:auto}
      .filter-drawer{position:fixed;top:0;right:0;height:100dvh;width:min(360px,92vw);z-index:1201;background:linear-gradient(180deg,var(--card-top),var(--card-bottom));border-left:1px solid var(--card-border);box-shadow:var(--card-shadow);transform:translateX(105%);transition:transform .28s ease;display:flex;flex-direction:column;color:var(--text-primary)}
      .filter-drawer.open{transform:translateX(0)}
      .filter-drawer-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:16px 18px 12px;border-bottom:1px solid var(--divider-subtle)}
      .filter-drawer-head h3{margin:0;font-size:1.05rem;display:flex;align-items:center;gap:8px}
      .filter-drawer-close{width:40px;height:40px;border-radius:50%;border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-primary);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:0 0 auto}
      .filter-drawer-body{flex:1;overflow-y:auto;padding:16px 18px;display:flex;flex-direction:column;gap:20px}
      .filter-section-title{font-size:.72rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:.07em;margin:0 0 9px}
      .filter-radio{display:flex;align-items:center;gap:10px;min-height:42px;padding:0 12px;border:1px solid var(--card-border);border-radius:12px;cursor:pointer;font-size:.92rem;background:var(--pill-bg)}
      .filter-radio:has(input:checked){border-color:var(--brand-gold-border);background:var(--brand-gold-soft)}
      .filter-radio input{width:18px;height:18px;accent-color:var(--brand-gold);flex:0 0 auto}
      .filter-stack{display:flex;flex-direction:column;gap:8px}
      .filter-drawer select,.filter-drawer input[type="text"],.filter-drawer input[type="number"]{width:100%;min-height:44px;box-sizing:border-box}
      .filter-year-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
      .filter-drawer-foot{display:flex;gap:10px;padding:14px 18px calc(14px + env(safe-area-inset-bottom));border-top:1px solid var(--divider-subtle)}
      .filter-drawer-foot .btn-glass,.filter-drawer-foot .btn-gold{flex:1 1 0;min-width:0;min-height:48px;padding:0 18px;justify-content:center;white-space:nowrap}
      @media (prefers-reduced-motion:reduce){.filter-drawer,.filter-drawer-backdrop{transition:none}}
    </style>
    <div class="surface-card search-panel fade-in-up">
      <div class="search-head-row">
        <div class="topbar-search-form">
          <span class="topbar-search-icon">${icon('search', 18)}</span>
          <input id="search-page-input" type="search" class="topbar-search-input" value="${escapeHtml(q)}" placeholder="Search books, authors, films, LibriVox, NASA…" aria-label="Search Internet Archive" />
        </div>
        <button type="button" id="search-filter-btn" class="btn-glass" aria-haspopup="dialog">${icon('filter', 18)} Filters <span class="filter-count-badge" id="search-filter-count" hidden>0</span></button>
      </div>

      <div class="search-chip-row" id="search-type-tabs" role="group" aria-label="Media format">
        ${MEDIA_TABS.map((t) => `<button type="button" class="chip-pill ${t.id === type ? 'active' : ''}" data-type="${t.id}">${icon(t.icon, 16)} ${t.label}</button>`).join('')}
      </div>

      <div class="search-chip-row search-license-row" id="search-license-tabs" role="group" aria-label="License filter">
        ${LICENSE_OPTS.map((o) => `<button type="button" class="chip-pill ${o.id === license ? 'active' : ''}" data-license="${o.id}" title="${o.full}" aria-label="License: ${o.full}">${icon('lock', 14)} ${o.label}</button>`).join('')}
      </div>

      <div id="search-active-filters" aria-label="Active filters"></div>
    </div>

    <div id="search-recents-slot">${renderRecentPills()}</div>
    <div id="search-status" class="mono-tabular" style="font-size:0.8rem;color:var(--text-muted);margin-bottom:14px"></div>
    <div id="search-results" class="media-grid ${type === 'movies' ? 'video-grid' : ''}"></div>

    <div style="display:flex;justify-content:center;margin-top:26px">
      <button type="button" id="search-load-more" class="btn-glass hidden">Load More Results</button>
    </div>

    <div class="filter-drawer-backdrop" id="filter-backdrop"></div>
    <aside class="filter-drawer" id="filter-drawer" role="dialog" aria-modal="true" aria-label="Search filters" aria-hidden="true">
      <div class="filter-drawer-head">
        <h3>${icon('filter', 18)} Filters</h3>
        <button type="button" class="filter-drawer-close" id="filter-close" aria-label="Close filters">${icon('close', 18)}</button>
      </div>
      <div class="filter-drawer-body">
        <section>
          <p class="filter-section-title">License</p>
          <div class="filter-stack" id="flt-license-group">
            ${LICENSE_OPTS.map((o) => `<label class="filter-radio"><input type="radio" name="flt-license" value="${o.id}" /> ${o.full}</label>`).join('')}
          </div>
        </section>
        <section>
          <p class="filter-section-title">Sort By</p>
          <select id="flt-sort" class="hub-sort-select">
            ${SORT_OPTS.map(([v, lbl]) => `<option value="${v}">${lbl}</option>`).join('')}
          </select>
        </section>
        <section>
          <p class="filter-section-title">Language</p>
          <input id="flt-lang" type="text" class="topbar-search-input" style="padding:0 14px" list="flt-lang-list" placeholder="Any language (e.g. ben, eng, hin)" />
          <datalist id="flt-lang-list">
            <option value="ben">Bengali</option><option value="eng">English</option>
            <option value="hin">Hindi</option><option value="spa">Spanish</option>
            <option value="ara">Arabic</option><option value="urd">Urdu</option>
            <option value="fre">French</option><option value="deu">German</option>
          </datalist>
        </section>
        <section>
          <p class="filter-section-title">Year</p>
          <div class="filter-year-grid">
            <input id="flt-from" type="number" class="topbar-search-input" style="padding:0 14px" placeholder="From e.g. 1900" aria-label="Year from" />
            <input id="flt-to" type="number" class="topbar-search-input" style="padding:0 14px" placeholder="To e.g. 2025" aria-label="Year to" />
          </div>
        </section>
      </div>
      <div class="filter-drawer-foot">
        <button type="button" class="btn-glass" id="flt-clear">Clear All</button>
        <button type="button" class="btn-gold" id="flt-apply">Apply Filters</button>
      </div>
    </aside>
  `;

  const input = root.querySelector('#search-page-input');
  const resultsEl = root.querySelector('#search-results');
  const statusEl = root.querySelector('#search-status');
  const loadMoreBtn = root.querySelector('#search-load-more');
  const recentsSlot = root.querySelector('#search-recents-slot');
  const drawer = root.querySelector('#filter-drawer');
  const backdrop = root.querySelector('#filter-backdrop');
  const activeFiltersEl = root.querySelector('#search-active-filters');
  const filterCountEl = root.querySelector('#search-filter-count');

  const syncUrl = () => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (type !== 'all') p.set('type', type);
    if (sort !== 'downloads desc') p.set('sort', sort);
    if (language) p.set('lang', language);
    if (license) p.set('license', license);
    if (yearFrom) p.set('from', yearFrom);
    if (yearTo) p.set('to', yearTo);
    const qs = p.toString();
    if (window.location.protocol.startsWith('http')) {
      window.history.replaceState({}, '', `/search${qs ? `?${qs}` : ''}`);
    }
  };

  const activeFilterList = () => {
    const list = [];
    if (license) list.push({ key: 'license', label: `License: ${LICENSE_OPTS.find((o) => o.id === license)?.full || license}` });
    if (language) list.push({ key: 'language', label: `Language: ${language}` });
    if (yearFrom || yearTo) list.push({ key: 'years', label: `Years: ${yearFrom || '…'}–${yearTo || '…'}` });
    if (sort !== 'downloads desc') list.push({ key: 'sort', label: `Sort: ${SORT_OPTS.find(([v]) => v === sort)?.[1] || sort}` });
    return list;
  };

  const syncLicenseChips = () => {
    root.querySelectorAll('#search-license-tabs button').forEach((b) => b.classList.toggle('active', b.dataset.license === license));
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
        if (key === 'license') { license = ''; syncLicenseChips(); }
        if (key === 'language') language = '';
        if (key === 'years') { yearFrom = ''; yearTo = ''; }
        if (key === 'sort') sort = 'downloads desc';
        runSearch(true);
      });
    });
  };

  const bindRecents = () => {
    recentsSlot.querySelectorAll('[data-recent]').forEach((btn) => {
      btn.addEventListener('click', () => {
        q = btn.dataset.recent;
        input.value = q;
        runSearch(true);
      });
    });
  };

  const runSearch = async (reset = true) => {
    const isInitialRun = firstSearchRun;
    firstSearchRun = false;
    // Analytics: query length + media category only, never query text.
    if (reset && !isInitialRun && q.trim()) {
      try { trackEvent('search', { query_length: q.trim().length, category: type, source: 'search_page' }); } catch { /* analytics never blocks search */ }
    }
    syncUrl();
    renderActiveFilters();
    if (reset) {
      page = 1;
      resultsEl.className = `media-grid ${type === 'movies' ? 'video-grid' : ''}`;
      resultsEl.innerHTML = renderSkeletonCards(12, type);
      loadMoreBtn.classList.add('hidden');
      if (q.trim()) {
        libraryStore.addRecentSearch(q.trim());
        recentsSlot.innerHTML = renderRecentPills();
        bindRecents();
      }
    } else {
      loadMoreBtn.textContent = 'Loading…';
      loadMoreBtn.disabled = true;
    }

    try {
      const res = await searchArchive({
        query: q.trim() || '*:*',
        mediatype: type,
        sort,
        language,
        license,
        yearFrom,
        yearTo,
        rows: 24,
        page
      });

      statusEl.textContent = `${res.numFound.toLocaleString()} results${q ? ` for "${q}"` : ''}`;

      const html = res.docs.map((d) => renderMediaCard(d)).join('');
      if (reset) {
        resultsEl.innerHTML = html || `
          <div class="empty-state" style="grid-column:1/-1">
            <h3>No matching archive items</h3>
            <p>Try broader keywords, switch media type to All, or clear license/year/language filters.</p>
            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:12px">
              <a href="/search" class="btn-gold" data-nav>Clear Search</a>
              <a href="/" class="btn-glass" data-nav>Explore Archives</a>
            </div>
          </div>
        `;
      } else {
        resultsEl.insertAdjacentHTML('beforeend', html);
      }
      bindImageFallbacks(resultsEl);

      const loaded = resultsEl.querySelectorAll('.media-card').length;
      if (loaded < res.numFound && res.docs.length >= 20) {
        loadMoreBtn.classList.remove('hidden');
        loadMoreBtn.textContent = 'Load More Results';
        loadMoreBtn.disabled = false;
      } else {
        loadMoreBtn.classList.add('hidden');
      }
    } catch {
      if (reset) {
        resultsEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><h3>Search unavailable</h3><p>Could not query archive.org right now.</p><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:12px"><button type="button" class="btn-gold" id="search-retry-btn">Retry Search</button><a href="/" class="btn-glass" data-nav>Explore Archives</a></div></div>`;
        resultsEl.querySelector('#search-retry-btn')?.addEventListener('click', () => runSearch(true));
      }
    }
  };

  input?.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      q = input.value;
      runSearch(true);
    }, 380);
  });

  /* Chip rows: native touch swipe (touch-action pan-x) + mouse drag-to-scroll
     + vertical wheel translated sideways, so the rows scroll everywhere
     (real phone, desktop, Device Preview iframe). Click after a real drag
     is suppressed so dragging never triggers a chip. */
  root.querySelectorAll('.search-chip-row').forEach((row) => {
    let down = false, startX = 0, startScroll = 0, dragged = false;
    row.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; dragged = false; startX = e.clientX; startScroll = row.scrollLeft;
    });
    row.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 6) { dragged = true; row.classList.add('dragging'); }
      if (dragged) row.scrollLeft = startScroll - dx;
    });
    const endDrag = () => { down = false; row.classList.remove('dragging'); };
    row.addEventListener('pointerup', endDrag);
    row.addEventListener('pointercancel', endDrag);
    row.addEventListener('pointerleave', endDrag);
    row.addEventListener('click', (e) => {
      if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; }
    }, true);
    row.addEventListener('wheel', (e) => {
      if (row.scrollWidth <= row.clientWidth) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!delta) return;
      const atStart = row.scrollLeft <= 0 && delta < 0;
      const atEnd = row.scrollLeft >= row.scrollWidth - row.clientWidth - 1 && delta > 0;
      if (atStart || atEnd) return;
      e.preventDefault();
      row.scrollLeft += delta;
    }, { passive: false });
  });

  root.querySelectorAll('#search-type-tabs button').forEach((btn) => {
    btn.addEventListener('click', () => {
      type = btn.dataset.type;
      root.querySelectorAll('#search-type-tabs button').forEach((b) => b.classList.toggle('active', b === btn));
      btn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
      runSearch(true);
    });
  });

  root.querySelectorAll('#search-license-tabs button').forEach((btn) => {
    btn.addEventListener('click', () => {
      license = btn.dataset.license;
      syncLicenseChips();
      runSearch(true);
    });
  });

  /* ---- Filter drawer ---- */
  const onDrawerKey = (e) => { if (e.key === 'Escape') closeDrawer(); };
  const openDrawer = () => {
    drawer.querySelectorAll('input[name="flt-license"]').forEach((r) => { r.checked = r.value === license; });
    drawer.querySelector('#flt-sort').value = sort;
    drawer.querySelector('#flt-lang').value = language;
    drawer.querySelector('#flt-from').value = yearFrom;
    drawer.querySelector('#flt-to').value = yearTo;
    drawer.classList.add('open');
    backdrop.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onDrawerKey);
    drawer.querySelector('#filter-close')?.focus();
  };
  const closeDrawer = () => {
    drawer.classList.remove('open');
    backdrop.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    document.removeEventListener('keydown', onDrawerKey);
    root.querySelector('#search-filter-btn')?.focus();
  };

  root.querySelector('#search-filter-btn')?.addEventListener('click', openDrawer);
  backdrop?.addEventListener('click', closeDrawer);
  drawer.querySelector('#filter-close')?.addEventListener('click', closeDrawer);
  drawer.querySelector('#flt-clear')?.addEventListener('click', () => {
    sort = 'downloads desc';
    license = '';
    syncLicenseChips();
    language = '';
    yearFrom = '';
    yearTo = '';
    closeDrawer();
    runSearch(true);
  });
  drawer.querySelector('#flt-apply')?.addEventListener('click', () => {
    sort = drawer.querySelector('#flt-sort').value;
    license = drawer.querySelector('input[name="flt-license"]:checked')?.value || '';
    syncLicenseChips();
    language = drawer.querySelector('#flt-lang').value.trim();
    yearFrom = drawer.querySelector('#flt-from').value.trim();
    yearTo = drawer.querySelector('#flt-to').value.trim();
    closeDrawer();
    runSearch(true);
  });

  loadMoreBtn?.addEventListener('click', () => {
    page++;
    runSearch(false);
  });

  bindRecents();
  await runSearch(true);

  return () => {
    clearTimeout(debounceTimer);
    document.removeEventListener('keydown', onDrawerKey);
    document.body.style.overflow = '';
  };
}
