/**
 * Dedicated 5 Media Hubs (/books, /audio, /video, /images, /software)
 * Domain accent styling, curated sub-topic chips, Sort selector, and Load More pagination.
 */
import { searchArchive } from '../services/archiveApi.js?v=20261219m';
import { escapeHtml, icon } from '../utils/format.js?v=20261219m';
import { updatePageSeo } from '../utils/seo.js?v=20261219m';
import { renderMediaCard, renderSkeletonCards, bindImageFallbacks } from '../components/ui.js?v=20261219m';

const HUB_CONFIG = {
  books: {
    mediatype: 'texts',
    title: 'Books & Literary Archives',
    subtitle: 'Public domain classics, historical manuscripts, science, philosophy, and illustrated editions.',
    accent: 'var(--accent-books)',
    topics: [
      { label: 'All Classics', q: '*:*' },
      { label: 'Literature', q: 'subject:"literature" OR subject:"fiction"' },
      { label: 'Science Fiction', q: 'subject:"science fiction"' },
      { label: 'History', q: 'subject:"history"' },
      { label: 'Philosophy', q: 'subject:"philosophy"' },
      { label: 'Science & Math', q: 'subject:"science" OR subject:"mathematics"' },
      { label: 'Poetry', q: 'subject:"poetry"' },
      { label: 'Art & Design', q: 'subject:"art"' }
    ]
  },
  audio: {
    mediatype: 'audio',
    title: 'Audiobooks & Sound Studio',
    subtitle: 'Human-read LibriVox audiobooks, vintage radio dramas, lectures, and classical recordings.',
    accent: 'var(--accent-audio)',
    topics: [
      { label: 'LibriVox Classics', q: 'collection:librivoxaudio' },
      { label: 'Old Time Radio', q: 'collection:oldtimeradio' },
      { label: 'Classical Music', q: 'subject:"classical"' },
      { label: 'Jazz & Blues', q: 'subject:"jazz" OR subject:"blues"' },
      { label: 'Philosophy & Talks', q: 'subject:"lecture" OR subject:"philosophy"' },
      { label: 'Poetry Readings', q: 'subject:"poetry"' },
      { label: 'Ambient & Nature', q: 'subject:"ambient" OR subject:"nature"' }
    ]
  },
  video: {
    mediatype: 'movies',
    title: 'Cinema & Moving Image Vault',
    subtitle: 'Classic feature films, noir cinema, historical documentaries, animation, and open movies.',
    accent: 'var(--accent-video)',
    topics: [
      { label: 'Featured Cinema', q: 'collection:feature_films' },
      { label: 'Film Noir', q: 'subject:"film noir" OR subject:"noir"' },
      { label: 'Sci-Fi & Horror', q: 'subject:"science fiction" OR subject:"horror"' },
      { label: 'Classic Cartoons', q: 'collection:classic_cartoons' },
      { label: 'Documentaries', q: 'subject:"documentary"' },
      { label: 'Prelinger Archives', q: 'collection:prelinger' },
      { label: 'Open Movies', q: 'collection:opensource_movies' }
    ]
  },
  images: {
    mediatype: 'image',
    title: 'High-Res Visual Gallery',
    subtitle: 'Museum artworks, botanical illustrations, NASA astronomy photography, maps, and vintage posters.',
    accent: 'var(--accent-images)',
    topics: [
      { label: 'Featured Art', q: 'collection:(metropolitanmuseumofart-gallery OR brooklynmuseum OR nasa)' },
      { label: 'NASA Space', q: 'collection:nasa' },
      { label: 'Museum Paintings', q: 'collection:metropolitanmuseumofart-gallery' },
      { label: 'Vintage Posters', q: 'subject:"posters"' },
      { label: 'Historical Maps', q: 'subject:"maps"' },
      { label: 'Botanical Plates', q: 'subject:"botany" OR subject:"natural history"' },
      { label: 'Photography', q: 'subject:"photography"' }
    ]
  },
  software: {
    mediatype: 'software',
    title: 'Software & Retro Computing Vault',
    subtitle: 'Preserved programs and games for MS-DOS, Apple II, Commodore 64, Amiga, and classic platforms.',
    // --accent-software is not in tokens.css yet; hex fallback keeps the hub
    // themed until the token lands (then it takes over automatically).
    accent: 'var(--accent-software, #2FA8C9)',
    defaultSort: 'downloads desc',
    // Cards use getItemRoute(): software items open their typed
    // canonical page (/software/:id), same details layout as /item/:id.
    topics: [
      { label: 'Software Library', q: 'collection:softwarelibrary' },
      { label: 'MS-DOS Games', q: 'collection:softwarelibrary_msdos_games' },
      { label: 'MS-DOS', q: 'collection:softwarelibrary_msdos' },
      { label: 'Apple II', q: 'collection:softwarelibrary_apple' },
      { label: 'Commodore 64', q: 'collection:softwarelibrary_c64' },
      { label: 'Amiga', q: 'collection:softwarelibrary_amiga' },
      { label: 'Emulation', q: 'subject:"emulation" OR subject:"emulator"' },
      { label: 'All Software', q: '*:*' }
    ]
  }
};

export async function renderHubPage({ root, hubKey }) {
  const cfg = HUB_CONFIG[hubKey] || HUB_CONFIG.books;
  let activeTopicIdx = 0;
  let sort = cfg.defaultSort || 'downloads desc';
  let page = 1;
  let totalFound = 0;
  let loading = false;

  updatePageSeo({
    title: `${cfg.title} | LibraVault`,
    description: cfg.subtitle
  });

  root.innerHTML = `
    <section class="hub-banner fade-in-up" style="--hub-accent:${cfg.accent}">
      <div>
        <div class="section-eyebrow" style="color:${cfg.accent}">Media Hub • Direct Archive.org</div>
        <h1 class="section-title" style="font-size:clamp(1.34rem, 2.8vw, 2.1rem)">${escapeHtml(cfg.title)}</h1>
        <p style="margin:6px 0 0;color:var(--text-secondary);max-width:620px;font-size:0.92rem">${escapeHtml(cfg.subtitle)}</p>
      </div>
      <div style="display:flex;align-items:center;gap:10px">
        <label for="hub-sort" class="sr-only">Sort works</label>
        <select id="hub-sort" class="hub-sort-select">
          <option value="downloads desc" ${sort === 'downloads desc' ? 'selected' : ''}>Most Popular</option>
          <option value="date desc" ${sort === 'date desc' ? 'selected' : ''}>Newest First</option>
          <option value="avg_rating desc" ${sort === 'avg_rating desc' ? 'selected' : ''}>Highest Rated</option>
          <option value="date asc" ${sort === 'date asc' ? 'selected' : ''}>Oldest Archival</option>
        </select>
      </div>
    </section>

    <div class="pill-strip" id="hub-topics" style="margin-bottom:18px">
      ${cfg.topics.map((t, i) => `
        <button type="button" class="chip-pill ${i === 0 ? 'active' : ''}" data-topic="${i}">${escapeHtml(t.label)}</button>
      `).join('')}
    </div>

    <div id="hub-count" class="mono-tabular" style="font-size:0.78rem;color:var(--text-muted);margin-bottom:14px"></div>
    <div id="hub-grid" class="media-grid ${cfg.mediatype === 'movies' ? 'video-grid' : ''}"></div>

    <div style="display:flex;justify-content:center;margin-top:28px">
      <button type="button" id="hub-load-more" class="btn-glass hidden">Load More Works</button>
    </div>
  `;

  const grid = root.querySelector('#hub-grid');
  const countEl = root.querySelector('#hub-count');
  const loadMoreBtn = root.querySelector('#hub-load-more');
  const sortEl = root.querySelector('#hub-sort');

  const fetchItems = async (reset = false) => {
    if (loading) return;
    loading = true;
    if (reset) {
      page = 1;
      grid.innerHTML = renderSkeletonCards(12, cfg.mediatype === 'movies');
      loadMoreBtn.classList.add('hidden');
    } else {
      loadMoreBtn.textContent = 'Loading…';
      loadMoreBtn.disabled = true;
    }

    try {
      const topic = cfg.topics[activeTopicIdx];
      const res = await searchArchive({
        query: topic.q,
        mediatype: cfg.mediatype,
        sort,
        rows: 24,
        page
      });
      totalFound = res.numFound;
      countEl.textContent = `${totalFound.toLocaleString()} archived works available`;

      const html = res.docs.map((d) => renderMediaCard(d, { forceDetails: Boolean(cfg.forceDetails) })).join('');
      if (reset) {
        grid.innerHTML = html || `<div class="empty-state" style="grid-column:1/-1"><h3>No works found</h3><p>Try switching topic or sort order.</p></div>`;
      } else {
        grid.insertAdjacentHTML('beforeend', html);
      }
      bindImageFallbacks(grid);

      const loadedCount = grid.querySelectorAll('.media-card').length;
      if (loadedCount < totalFound && res.docs.length >= 20) {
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
            <button type="button" class="btn-gold" id="hub-retry-btn">${icon('explore', 18)} Retry</button>
          </div>
        `;
        grid.querySelector('#hub-retry-btn')?.addEventListener('click', () => fetchItems(true));
      }
    } finally {
      loading = false;
    }
  };

  root.querySelectorAll('#hub-topics button').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTopicIdx = Number(btn.dataset.topic);
      root.querySelectorAll('#hub-topics button').forEach((b) => b.classList.toggle('active', b === btn));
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
