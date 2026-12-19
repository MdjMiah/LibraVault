/**
 * Bengali Collection (/bengali)
 * Every Bengali-language work in the archive (language:ben) with
 * Books / Audio / Video chips, sort and Load More — same layout
 * pattern as the media hubs (hubPage.js). Safe Mode and the adult
 * filter need no code here: searchArchive() applies both from
 * settings on every query, exactly as on the hubs and search.
 */
import { searchArchive } from '../services/archiveApi.js?v=20261219n';
import { escapeHtml, icon } from '../utils/format.js?v=20261219n';
import { updatePageSeo } from '../utils/seo.js?v=20261219n';
import { renderMediaCard, renderSkeletonCards, bindImageFallbacks } from '../components/ui.js?v=20261219n';

const TYPES = [
  { id: 'all', label: 'সব · All', mediatype: '' },
  { id: 'books', label: 'বই · Books', mediatype: 'texts' },
  { id: 'audio', label: 'অডিও · Audio', mediatype: 'audio' },
  { id: 'video', label: 'ভিডিও · Video', mediatype: 'movies' }
];

export async function renderBengaliPage({ root, query }) {
  const wanted = query?.get('type');
  let activeIdx = Math.max(0, TYPES.findIndex((t) => t.id === wanted));
  let sort = 'downloads desc';
  let page = 1;
  let totalFound = 0;
  let loading = false;

  updatePageSeo({
    title: 'বাংলা সংগ্রহ · Bengali Collection | LibraVault',
    description: 'Bengali books, audiobooks and films from the Internet Archive — বাংলা বই, অডিও ও ভিডিও এক জায়গায়, free to read, listen and watch on LibraVault.'
  });

  root.innerHTML = `
    <section class="hub-banner fade-in-up" style="--hub-accent:var(--accent-books)">
      <div>
        <div class="section-eyebrow" style="color:var(--accent-books)">Collection • বাংলা · Bengali</div>
        <h1 class="section-title" style="font-size:clamp(1.34rem, 2.8vw, 2.1rem)">বাংলা সংগ্রহ · Bengali Collection</h1>
        <p style="margin:6px 0 0;color:var(--text-secondary);max-width:620px;font-size:0.92rem">Bengali books, audio and video from the Internet Archive — বাংলা বই, অডিওবুক আর ভিডিও, সব এক জায়গায়।</p>
        <p style="margin:8px 0 0;font-size:0.88rem"><a href="/language/ben" data-nav>All Bengali works, including images &amp; software →</a></p>
      </div>
      <div style="display:flex;align-items:center;gap:10px">
        <label for="bengali-sort" class="sr-only">Sort works</label>
        <select id="bengali-sort" class="hub-sort-select">
          <option value="downloads desc" selected>Most Popular</option>
          <option value="date desc">Newest First</option>
          <option value="avg_rating desc">Highest Rated</option>
          <option value="date asc">Oldest Archival</option>
        </select>
      </div>
    </section>

    <div class="pill-strip" id="bengali-types" style="margin-bottom:18px" role="group" aria-label="Bengali media type">
      ${TYPES.map((t, i) => `
        <button type="button" class="chip-pill ${i === activeIdx ? 'active' : ''}" data-type="${i}" aria-pressed="${i === activeIdx}">${escapeHtml(t.label)}</button>
      `).join('')}
    </div>

    <div id="bengali-count" class="mono-tabular" style="font-size:0.78rem;color:var(--text-muted);margin-bottom:14px"></div>
    <div id="bengali-grid" class="media-grid"></div>

    <div style="display:flex;justify-content:center;margin-top:28px">
      <button type="button" id="bengali-load-more" class="btn-glass hidden">Load More Works</button>
    </div>
  `;

  const grid = root.querySelector('#bengali-grid');
  const countEl = root.querySelector('#bengali-count');
  const loadMoreBtn = root.querySelector('#bengali-load-more');
  const sortEl = root.querySelector('#bengali-sort');

  const fetchItems = async (reset = false) => {
    if (loading) return;
    loading = true;
    const type = TYPES[activeIdx];
    grid.classList.toggle('video-grid', type.mediatype === 'movies');
    if (reset) {
      page = 1;
      grid.innerHTML = renderSkeletonCards(12, type.mediatype === 'movies');
      loadMoreBtn.classList.add('hidden');
    } else {
      loadMoreBtn.textContent = 'Loading…';
      loadMoreBtn.disabled = true;
    }

    try {
      const res = await searchArchive({
        // "All" still means the three chip types, not images/software.
        query: type.mediatype ? 'language:ben' : 'language:ben AND mediatype:(texts OR audio OR movies)',
        mediatype: type.mediatype,
        sort,
        rows: 24,
        page
      });
      totalFound = res.numFound;
      countEl.textContent = `${totalFound.toLocaleString()} Bengali works available`;

      const html = res.docs.map((d) => renderMediaCard(d)).join('');
      if (reset) {
        grid.innerHTML = html || `
          <div class="empty-state" style="grid-column:1/-1">
            <h3>No Bengali works found</h3>
            <p>Nothing matched this filter right now — in Safe Mode only Creative Commons / public-domain works are shown. Try another type, or search the full archive.</p>
            <p style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin:0">
              <a href="/search?lang=ben" class="btn-gold" data-nav style="text-decoration:none">Search Bengali works</a>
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
            <button type="button" class="btn-gold" id="bengali-retry-btn">${icon('explore', 18)} Retry</button>
          </div>
        `;
        grid.querySelector('#bengali-retry-btn')?.addEventListener('click', () => fetchItems(true));
      } else {
        loadMoreBtn.textContent = 'Load More Works';
        loadMoreBtn.disabled = false;
      }
    } finally {
      loading = false;
    }
  };

  root.querySelectorAll('#bengali-types button').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeIdx = Number(btn.dataset.type);
      root.querySelectorAll('#bengali-types button').forEach((b) => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });
      fetchItems(true);
    });
  });

  sortEl?.addEventListener('change', () => {
    sort = sortEl.value;
    fetchItems(true);
  });

  loadMoreBtn?.addEventListener('click', () => {
    page++;
    fetchItems(false);
  });

  await fetchItems(true);
}
