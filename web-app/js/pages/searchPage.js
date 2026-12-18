/**
 * Unified Archive Search Page (/search)
 * Debounced instant query, Media Type filter tabs, Language/Year/Sort filter drawer,
 * Recent Search pills, and rich paginated results.
 */
import { searchArchive } from '../services/archiveApi.js?v=20261218r';
import { libraryStore } from '../store/libraryStore.js?v=20261218r';
import { escapeHtml, icon } from '../utils/format.js?v=20261218r';
import { updatePageSeo } from '../utils/seo.js?v=20261218r';
import { renderMediaCard, renderSkeletonCards, bindImageFallbacks, openModal } from '../components/ui.js?v=20261218r';

const MEDIA_TABS = [
  { id: 'all', label: 'All Archives' },
  { id: 'texts', label: 'Books' },
  { id: 'audio', label: 'Audio' },
  { id: 'movies', label: 'Video' },
  { id: 'image', label: 'Images' }
];

export async function renderSearchPage({ root, query, navigate }) {
  let q = query.get('q') || '';
  let type = query.get('type') || 'all';
  let sort = query.get('sort') || 'downloads desc';
  let language = query.get('lang') || '';
  let license = ['cc', 'pd'].includes(query.get('license') || query.get('lic')) ? (query.get('license') || query.get('lic')) : '';
  let yearFrom = query.get('from') || '';
  let yearTo = query.get('to') || '';
  let page = 1;
  let debounceTimer = null;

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
      /* Mobile (Section D audit): input first full-width, Filters below it —
         previously Filters wrapped ABOVE the input at 320px. */
      @media (max-width:560px){
        .search-head-row .topbar-search-form{flex:1 1 100% !important;min-width:0 !important;order:1}
        .search-head-row #search-filter-btn{order:2;min-height:44px}
      }
      #search-status{overflow-wrap:anywhere}
    </style>
    <div class="surface-card fade-in-up">
      <div class="search-head-row" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:14px">
        <div class="topbar-search-form" style="max-width:none;flex:1;min-width:220px">
          <span class="topbar-search-icon">${icon('search', 18)}</span>
          <input id="search-page-input" type="search" class="topbar-search-input" value="${escapeHtml(q)}" placeholder="Search books, authors, films, LibriVox, NASA…" aria-label="Search Internet Archive" />
        </div>
        <button type="button" id="search-filter-btn" class="btn-glass">${icon('filter', 18)} Filters</button>
      </div>

      <div class="pill-strip" id="search-type-tabs">
        ${MEDIA_TABS.map((t) => `<button type="button" class="chip-pill ${t.id === type ? 'active' : ''}" data-type="${t.id}">${t.label}</button>`).join('')}
      </div>

      <div class="pill-strip" id="search-license-tabs" role="group" aria-label="License filter" style="margin-top:8px;align-items:center;flex-wrap:wrap;overflow:visible">
        <span class="mono-tabular" style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:.06em">License</span>
        <button type="button" class="chip-pill ${license === '' ? 'active' : ''}" data-license="">All</button>
        <button type="button" class="chip-pill ${license === 'cc' ? 'active' : ''}" data-license="cc">Creative Commons</button>
        <button type="button" class="chip-pill ${license === 'pd' ? 'active' : ''}" data-license="pd">CC0 &amp; Public Domain</button>
      </div>
    </div>

    <div id="search-recents-slot">${renderRecentPills()}</div>
    <div id="search-status" class="mono-tabular" style="font-size:0.8rem;color:var(--text-muted);margin-bottom:14px"></div>
    <div id="search-results" class="media-grid ${type === 'movies' ? 'video-grid' : ''}"></div>

    <div style="display:flex;justify-content:center;margin-top:26px">
      <button type="button" id="search-load-more" class="btn-glass hidden">Load More Results</button>
    </div>
  `;

  const input = root.querySelector('#search-page-input');
  const resultsEl = root.querySelector('#search-results');
  const statusEl = root.querySelector('#search-status');
  const loadMoreBtn = root.querySelector('#search-load-more');
  const recentsSlot = root.querySelector('#search-recents-slot');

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
    syncUrl();
    if (reset) {
      page = 1;
      resultsEl.className = `media-grid ${type === 'movies' ? 'video-grid' : ''}`;
      resultsEl.innerHTML = renderSkeletonCards(12, type === 'movies');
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

      const licLabel = license === 'cc' ? 'Creative Commons' : license === 'pd' ? 'CC0 & Public Domain' : '';
      const activeFilters = [licLabel && `License: ${licLabel}`, language && `Lang: ${language}`, (yearFrom || yearTo) && `Years: ${yearFrom || '…'}–${yearTo || '…'}`].filter(Boolean);
      statusEl.textContent = `${res.numFound.toLocaleString()} results${q ? ` for "${q}"` : ''}${activeFilters.length ? ` • ${activeFilters.join(' • ')}` : ''}`;

      const html = res.docs.map((d) => renderMediaCard(d)).join('');
      if (reset) {
        resultsEl.innerHTML = html || `
          <div class="empty-state" style="grid-column:1/-1">
            <h3>No matching archive items</h3>
            <p>Try broader keywords, switch media type to All Archives, or clear license/year/language filters.</p>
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

  root.querySelectorAll('#search-type-tabs button').forEach((btn) => {
    btn.addEventListener('click', () => {
      type = btn.dataset.type;
      root.querySelectorAll('#search-type-tabs button').forEach((b) => b.classList.toggle('active', b === btn));
      runSearch(true);
    });
  });

  const syncLicenseChips = () => {
    root.querySelectorAll('#search-license-tabs button').forEach((b) => b.classList.toggle('active', b.dataset.license === license));
  };
  root.querySelectorAll('#search-license-tabs button').forEach((btn) => {
    btn.addEventListener('click', () => {
      license = btn.dataset.license;
      syncLicenseChips();
      runSearch(true);
    });
  });

  root.querySelector('#search-filter-btn')?.addEventListener('click', () => {
    openModal('Search Filters', `
      <div style="display:flex;flex-direction:column;gap:14px">
        <label style="display:flex;flex-direction:column;gap:6px">
          <span style="font-size:0.84rem;color:var(--text-secondary)">Sort By</span>
          <select id="flt-sort" class="hub-sort-select" style="width:100%">
            <option value="downloads desc" ${sort === 'downloads desc' ? 'selected' : ''}>Most Popular</option>
            <option value="date desc" ${sort === 'date desc' ? 'selected' : ''}>Newest First</option>
            <option value="avg_rating desc" ${sort === 'avg_rating desc' ? 'selected' : ''}>Highest Rated</option>
            <option value="date asc" ${sort === 'date asc' ? 'selected' : ''}>Oldest First</option>
          </select>
        </label>

        <fieldset style="border:1px solid var(--card-border);border-radius:14px;padding:12px 14px;margin:0;display:flex;flex-direction:column;gap:8px">
          <legend style="font-size:0.84rem;color:var(--text-secondary);padding:0 6px">License</legend>
          ${[['', 'All Licenses (default)'], ['cc', 'Creative Commons'], ['pd', 'CC0 & Public Domain']].map(([v, lbl]) => `
            <label style="display:flex;align-items:center;gap:9px;font-size:0.92rem;cursor:pointer;min-height:32px">
              <input type="radio" name="flt-license" value="${v}" ${license === v ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--brand-gold)" /> ${lbl}
            </label>`).join('')}
        </fieldset>

        <label style="display:flex;flex-direction:column;gap:6px">
          <span style="font-size:0.84rem;color:var(--text-secondary)">Language (optional, e.g. eng, fre, ben)</span>
          <input id="flt-lang" type="text" class="topbar-search-input" style="padding:0 14px" value="${escapeHtml(language)}" placeholder="Any language" />
        </label>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <label style="display:flex;flex-direction:column;gap:6px">
            <span style="font-size:0.84rem;color:var(--text-secondary)">Year From</span>
            <input id="flt-from" type="number" class="topbar-search-input" style="padding:0 14px" value="${escapeHtml(yearFrom)}" placeholder="e.g. 1900" />
          </label>
          <label style="display:flex;flex-direction:column;gap:6px">
            <span style="font-size:0.84rem;color:var(--text-secondary)">Year To</span>
            <input id="flt-to" type="number" class="topbar-search-input" style="padding:0 14px" value="${escapeHtml(yearTo)}" placeholder="e.g. 2025" />
          </label>
        </div>

        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:6px">
          <button type="button" class="btn-glass" id="flt-clear">Clear</button>
          <button type="button" class="btn-gold" id="flt-apply">Apply Filters</button>
        </div>
      </div>
    `, (modalEl, close) => {
      modalEl.querySelector('#flt-clear')?.addEventListener('click', () => {
        sort = 'downloads desc';
        license = '';
        syncLicenseChips();
        language = '';
        yearFrom = '';
        yearTo = '';
        close();
        runSearch(true);
      });
      modalEl.querySelector('#flt-apply')?.addEventListener('click', () => {
        sort = modalEl.querySelector('#flt-sort').value;
        license = modalEl.querySelector('input[name="flt-license"]:checked')?.value || '';
        syncLicenseChips();
        language = modalEl.querySelector('#flt-lang').value.trim();
        yearFrom = modalEl.querySelector('#flt-from').value.trim();
        yearTo = modalEl.querySelector('#flt-to').value.trim();
        close();
        runSearch(true);
      });
    });
  });

  loadMoreBtn?.addEventListener('click', () => {
    page++;
    runSearch(false);
  });

  bindRecents();
  await runSearch(true);

  return () => clearTimeout(debounceTimer);
}
