/**
 * Creator Profile & Media Hub (/creator/:name)
 * Gradient initials avatar, deterministic follower count, synced + Follow/Following toggle,
 * media-type filter chips, and live Archive.org works catalog.
 */
import { searchArchive, sanitizeSolrClause } from '../services/archiveApi.js?v=20261219c';
import { libraryStore } from '../store/libraryStore.js?v=20261219c';
import { escapeHtml, getInitials, deterministicFollowerCount } from '../utils/format.js?v=20261219c';
import { updatePageSeo } from '../utils/seo.js?v=20261219c';
import { renderMediaCard, renderSkeletonCards, bindImageFallbacks, showToast } from '../components/ui.js?v=20261219c';

const CREATOR_TABS = [
  { id: 'all', label: 'All Works' },
  { id: 'texts', label: 'Books' },
  { id: 'audio', label: 'Audio' },
  { id: 'movies', label: 'Video' },
  { id: 'image', label: 'Images' }
];

export async function renderCreatorPage({ root, params }) {
  const creatorName = params.name || 'Internet Archive';
  let activeType = 'all';
  let page = 1;
  let isFollowing = libraryStore.isFollowing(creatorName);

  updatePageSeo({
    title: `${creatorName} — Creator Archive`,
    description: `Explore books, audiobooks, videos, and visual archives by ${creatorName} on LibraVault.`
  });

  root.innerHTML = `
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

      <button type="button" class="follow-pill ${isFollowing ? 'following' : ''}" id="creator-follow-btn">
        ${isFollowing ? 'Following' : '+ Follow Creator'}
      </button>
    </section>

    <div class="pill-strip" id="creator-tabs" style="margin-bottom:16px">
      ${CREATOR_TABS.map((t) => `<button type="button" class="chip-pill ${t.id === activeType ? 'active' : ''}" data-type="${t.id}">${t.label}</button>`).join('')}
    </div>

    <div id="creator-count" class="mono-tabular" style="font-size:0.8rem;color:var(--text-muted);margin-bottom:14px"></div>
    <div id="creator-grid" class="media-grid"></div>

    <div style="display:flex;justify-content:center;margin-top:24px">
      <button type="button" id="creator-load-more" class="btn-glass hidden">Load More Works</button>
    </div>
  `;

  const grid = root.querySelector('#creator-grid');
  const countEl = root.querySelector('#creator-count');
  const loadMoreBtn = root.querySelector('#creator-load-more');

  const fetchCatalog = async (reset = true) => {
    if (reset) {
      page = 1;
      grid.className = `media-grid ${activeType === 'movies' ? 'video-grid' : ''}`;
      grid.innerHTML = renderSkeletonCards(12, activeType === 'movies');
      loadMoreBtn.classList.add('hidden');
    } else {
      loadMoreBtn.textContent = 'Loading…';
      loadMoreBtn.disabled = true;
    }

    try {
      const safeCreator = sanitizeSolrClause(creatorName);
      const res = await searchArchive({
        query: `creator:("${safeCreator}")`,
        mediatype: activeType,
        sort: 'downloads desc',
        rows: 24,
        page
      });
      countEl.textContent = `${res.numFound.toLocaleString()} archived works by ${creatorName}`;
      const html = res.docs.map((d) => renderMediaCard(d)).join('');
      if (reset) {
        grid.innerHTML = html || `<div class="empty-state" style="grid-column:1/-1"><h3>No works in this category</h3><p>Try switching to All Works.</p></div>`;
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

  root.querySelector('#creator-follow-btn')?.addEventListener('click', (e) => {
    isFollowing = libraryStore.toggleFollow(creatorName);
    e.currentTarget.classList.toggle('following', isFollowing);
    e.currentTarget.textContent = isFollowing ? 'Following' : '+ Follow Creator';
    root.querySelector('#creator-followers').textContent = deterministicFollowerCount(creatorName, isFollowing ? 1 : 0);
    showToast(isFollowing ? `Following ${creatorName}` : `Unfollowed ${creatorName}`);
  });

  root.querySelectorAll('#creator-tabs button').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeType = btn.dataset.type;
      root.querySelectorAll('#creator-tabs button').forEach((b) => b.classList.toggle('active', b === btn));
      fetchCatalog(true);
    });
  });

  loadMoreBtn?.addEventListener('click', () => {
    page++;
    fetchCatalog(false);
  });

  await fetchCatalog(true);
}
