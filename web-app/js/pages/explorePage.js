/**
 * Explore Home Page (/)
 * Hero Spotlight Carousel, Continue Rail (localStorage), 4 Live Curated Shelves,
 * and Subject Collections Grid.
 */
import { searchArchive, isSafeModeOn, getSafeSettings, getItemMetadata } from '../services/archiveApi.js?v=20261222a';
import { adultCardState } from '../services/adultContent.js?v=20261222a';
import { t } from '../i18n.js?v=20261222a';
import { mountDailyCard } from '../components/dailyCard.js?v=20261222a';
import { libraryStore } from '../store/libraryStore.js?v=20261222a';
import { escapeHtml, icon, mediaTypeMeta } from '../utils/format.js?v=20261222a';
import { updatePageSeo } from '../utils/seo.js?v=20261222a';
import {
  renderMediaCard,
  renderSkeletonCards,
  bindImageFallbacks,
  getItemRoute
} from '../components/ui.js?v=20261222a';
import { taxonomySlug } from '../services/slug.js?v=20261222a';

const SUBJECT_COLLECTIONS = [
  { titleKey: 'subjectSciFi', subKey: 'subjectSciFiSub', kind: 'tag', value: 'science fiction', type: 'texts' },
  { titleKey: 'subjectPhilosophy', subKey: 'subjectPhilosophySub', kind: 'tag', value: 'philosophy', type: 'texts' },
  { titleKey: 'subjectLibrivox', subKey: 'subjectLibrivoxSub', kind: 'archive-collection', value: 'librivoxaudio', type: 'audio' },
  { titleKey: 'subjectCinema', subKey: 'subjectCinemaSub', kind: 'archive-collection', value: 'feature_films', type: 'movies' },
  { titleKey: 'subjectHistory', subKey: 'subjectHistorySub', kind: 'tag', value: 'history', type: 'texts' },
  { titleKey: 'subjectNasa', subKey: 'subjectNasaSub', kind: 'archive-collection', value: 'nasa', type: 'image' },
  { titleKey: 'subjectPosters', subKey: 'subjectPostersSub', kind: 'tag', value: 'posters', type: 'image' },
  { titleKey: 'subjectClassical', subKey: 'subjectClassicalSub', kind: 'tag', value: 'classical music', type: 'audio' }
];

export async function renderExplorePage({ root, navigate }) {
  updatePageSeo({
    title: 'LibraVault — Open Books, Audiobooks, Cinema & Visual Archives',
    description: 'Explore millions of public domain books, classic audiobooks, cinema films, and high-resolution historical images streamed directly from the Internet Archive.'
  });

  const history = libraryStore.getState().history || [];
  // Continue rail: adult items hide in hide mode / Safe Mode and
  // blur + badge in warning mode, same as grid cards.
  const continueItems = history
    .map((item) => ({ item, adult: adultCardState(item, getSafeSettings()) }))
    .filter(({ adult }) => !adult.hidden)
    .slice(0, 8);
  let heroTimer = null;

  root.innerHTML = `
    <section id="explore-hero-slot">
      <div class="hero-spotlight">
        <div class="hero-copy">
          <div class="skeleton" style="width:140px;height:28px;border-radius:999px"></div>
          <div class="skeleton" style="width:82%;height:76px"></div>
          <div class="skeleton" style="width:68%;height:36px"></div>
          <div style="display:flex;gap:12px;margin-top:8px">
            <div class="skeleton" style="width:150px;height:48px;border-radius:999px"></div>
            <div class="skeleton" style="width:130px;height:48px;border-radius:999px"></div>
          </div>
        </div>
        <div class="hero-visual">
          <div class="hero-cover-frame skeleton"></div>
        </div>
      </div>
    </section>

    <div id="daily-card-slot"></div>

    ${continueItems.length ? `
      <section class="fade-in-up">
        <div class="section-head">
          <div>
            <div class="section-eyebrow" data-i18n="pickUpWhere">${t('pickUpWhere')}</div>
            <h2 class="section-title" data-i18n="continueExploring">${t('continueExploring')}</h2>
          </div>
          <a href="/library?tab=history" class="section-more" data-nav><span data-i18n="history">${t('history')}</span> ${icon('chevronRight', 16)}</a>
        </div>
        <div class="pill-strip continue-strip" style="gap:12px">
          ${continueItems.map(({ item, adult }) => {
            const meta = mediaTypeMeta(item.mediatype);
            return `
              <a href="${getItemRoute(item)}" class="continue-card" data-nav>
                <span style="position:relative;flex-shrink:0;display:block;width:58px;height:58px;border-radius:10px;overflow:hidden;background:linear-gradient(160deg,var(--bg-surface-high),var(--bg-surface-low))">
                  <img class="continue-thumb" src="${escapeHtml(item.thumbnail)}" alt="${escapeHtml(item.title)}" width="58" height="58" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:${['texts','image'].includes(String(item.mediatype || '').toLowerCase()) ? 'contain' : 'cover'};object-position:center${adult.blur ? ';filter:blur(10px) saturate(0.7);transform:scale(1.25)' : ''}" />
                  ${adult.badge ? '<span class="adult-badge" style="bottom:4px;left:4px;padding:1px 5px;font-size:0.62rem" aria-label="Adult content, 18 plus">18+</span>' : ''}
                </span>
                <div class="continue-info">
                  <div class="mono-tabular" style="font-size:0.68rem;color:${meta.accent};text-transform:uppercase">${escapeHtml(meta.label)}</div>
                  <div class="text-truncate" style="font-family:var(--font-display);font-weight:700;font-size:0.9rem">${escapeHtml(item.title)}</div>
                  <div class="text-truncate" style="font-size:0.76rem;color:var(--text-muted)">${escapeHtml(item.creator)}</div>
                </div>
              </a>
            `;
          }).join('')}
        </div>
      </section>
    ` : ''}

    <section>
      <div class="section-head">
        <div>
          <div class="section-eyebrow" style="color:var(--accent-books)" data-i18n="curatedReadingRoom">${t('curatedReadingRoom')}</div>
          <h2 class="section-title" data-i18n="trendingBooks">${t('trendingBooks')}</h2>
        </div>
        <a href="/books" class="section-more" data-nav><span data-i18n="browseAll">${t('browseAll')}</span> ${icon('chevronRight', 16)}</a>
      </div>
      <div id="shelf-books" class="shelf-rail">${renderSkeletonCards(6)}</div>
    </section>

    <section>
      <div class="section-head">
        <div>
          <div class="section-eyebrow" style="color:var(--accent-audio)" data-i18n="librivoxSpoken">${t('librivoxSpoken')}</div>
          <h2 class="section-title" data-i18n="classicAudiobooks">${t('classicAudiobooks')}</h2>
        </div>
        <a href="/audio" class="section-more" data-nav><span data-i18n="listenAll">${t('listenAll')}</span> ${icon('chevronRight', 16)}</a>
      </div>
      <div id="shelf-audio" class="shelf-rail">${renderSkeletonCards(6, 'audio')}</div>
    </section>

    <section>
      <div class="section-head">
        <div>
          <div class="section-eyebrow" style="color:var(--accent-video)" data-i18n="cinemaVault">${t('cinemaVault')}</div>
          <h2 class="section-title" data-i18n="featuredCinema">${t('featuredCinema')}</h2>
        </div>
        <a href="/video" class="section-more" data-nav><span data-i18n="watchAll">${t('watchAll')}</span> ${icon('chevronRight', 16)}</a>
      </div>
      <div id="shelf-video" class="shelf-rail landscape-rail">${renderSkeletonCards(5, 'movies')}</div>
    </section>

    <section>
      <div class="section-head">
        <div>
          <div class="section-eyebrow" style="color:var(--accent-images)" data-i18n="galleryPlates">${t('galleryPlates')}</div>
          <h2 class="section-title" data-i18n="vintageVisual">${t('vintageVisual')}</h2>
        </div>
        <a href="/images" class="section-more" data-nav><span data-i18n="exploreGallery">${t('exploreGallery')}</span> ${icon('chevronRight', 16)}</a>
      </div>
      <div id="shelf-images" class="shelf-rail">${renderSkeletonCards(6, 'image')}</div>
    </section>

    <section>
      <div class="section-head">
        <div>
          <div class="section-eyebrow" data-i18n="curatedTopics">${t('curatedTopics')}</div>
          <h2 class="section-title" data-i18n="browseBySubject">${t('browseBySubject')}</h2>
        </div>
      </div>
      <div class="subject-grid">
        ${SUBJECT_COLLECTIONS.map((s) => `
          <button type="button" class="subject-tile" data-taxonomy-kind="${escapeHtml(s.kind)}" data-taxonomy-value="${escapeHtml(s.value)}" data-subject-type="${escapeHtml(s.type)}">
            <span class="subject-tile-title" data-i18n="${s.titleKey}">${escapeHtml(t(s.titleKey))}</span>
            <span class="subject-tile-sub" data-i18n="${s.subKey}">${escapeHtml(t(s.subKey))}</span>
          </button>
        `).join('')}
      </div>
    </section>
  `;

  const unmountDaily = mountDailyCard(root.querySelector('#daily-card-slot'), { safeMode: isSafeModeOn() });

  root.querySelectorAll('[data-taxonomy-kind]').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigate(`/${btn.dataset.taxonomyKind}/${taxonomySlug(btn.dataset.taxonomyKind, btn.dataset.taxonomyValue)}?type=${encodeURIComponent(btn.dataset.subjectType)}`);
    });
  });

  // Admin featured allowlist (settings.filters.featuredIdentifiers,
  // Developer tab): pinned into the hero below. Fetched in parallel
  // with the shelves; with an empty list (the default) this is a
  // no-op and home costs exactly what it cost before. A featured id
  // that fails to load is skipped silently — never a broken hero.
  const featuredIds = getSafeSettings().filters.featuredIdentifiers.slice(0, 3);
  const featuredPromise = featuredIds.length
    ? Promise.allSettled(featuredIds.map((id) => getItemMetadata(id)))
      .then((settled) => settled
        .filter((s) => s.status === 'fulfilled' && s.value?.identifier)
        .map((s) => s.value))
      .catch(() => [])
    : Promise.resolve([]);

  // Fetch all 4 live Archive.org shelves in parallel (direct browser -> Archive.org)
  const [booksRes, audioRes, videoRes, imagesRes] = await Promise.allSettled([
    searchArchive({ query: 'collection:americana OR subject:classic', mediatype: 'texts', rows: 12, sort: 'downloads desc' }),
    searchArchive({ query: 'collection:librivoxaudio', mediatype: 'audio', rows: 12, sort: 'downloads desc' }),
    searchArchive({ query: 'collection:(feature_films OR classic_cartoons OR opensource_movies)', mediatype: 'movies', rows: 10, sort: 'downloads desc' }),
    searchArchive({ query: 'collection:(nasa OR metropolitanmuseumofart-gallery OR brooklynmuseum)', mediatype: 'image', rows: 12, sort: 'downloads desc' })
  ]);

  const fillShelf = (id, settled) => {
    const el = root.querySelector(`#${id}`);
    if (!el) return [];
    if (settled.status === 'fulfilled' && settled.value.docs.length) {
      el.innerHTML = settled.value.docs.map((d) => renderMediaCard(d)).join('');
      bindImageFallbacks(el);
      return settled.value.docs;
    }
    el.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><p data-i18n="shelfError">${t('shelfError')}</p><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:10px"><button type="button" class="btn-gold" onclick="location.reload()" data-i18n="retry">${t('retry')}</button><a href="/search" class="btn-glass" data-nav data-i18n="searchArchives">${t('searchArchives')}</a></div></div>`;
    return [];
  };

  const books = fillShelf('shelf-books', booksRes);
  const audios = fillShelf('shelf-audio', audioRes);
  const videos = fillShelf('shelf-video', videoRes);
  fillShelf('shelf-images', imagesRes);

  // Build Hero Spotlight Carousel: admin-featured items first, then
  // top live items across Books, Audio, Video (deduped by identifier).
  const featuredItems = await featuredPromise;
  const heroSeen = new Set();
  const heroItems = [...featuredItems, books[0], videos[0], audios[0], books[1]]
    .filter((item) => {
      if (!item?.identifier || heroSeen.has(item.identifier)) return false;
      // The hero shows a large unblurred cover + description, so an
      // adult item never spotlights in warning/hide mode (it still
      // appears blurred in its shelf). Show mode may spotlight it.
      const adult = adultCardState(item, getSafeSettings());
      if (adult.hidden || adult.blur) return false;
      heroSeen.add(item.identifier);
      return true;
    })
    .slice(0, 6);
  let activeSlide = 0;

  const renderHero = () => {
    const slot = root.querySelector('#explore-hero-slot');
    if (!slot) return;
    if (!heroItems.length) {
      // All shelves failed: replace the skeleton with a usable hero instead
      // of leaving it shimmering forever (shelves below show their own
      // retry states).
      slot.innerHTML = `
        <div class="hero-spotlight fade-in-up">
          <div class="hero-copy">
            <span class="hero-pill" data-i18n="openArchiveFree">${t('openArchiveFree')}</span>
            <h1 class="hero-title" data-i18n="heroFallbackTitle">${t('heroFallbackTitle')}</h1>
            <p class="hero-meta" data-i18n="heroFallbackMeta">${t('heroFallbackMeta')}</p>
            <div class="hero-actions">
              <a href="/books" class="btn-gold" data-nav>${icon('books', 18)} <span data-i18n="browseBooks">${t('browseBooks')}</span></a>
              <a href="/search" class="btn-glass" data-nav>${icon('search', 18)} <span data-i18n="searchArchives">${t('searchArchives')}</span></a>
            </div>
          </div>
        </div>
      `;
      return;
    }
    const item = heroItems[activeSlide];
    const meta = mediaTypeMeta(item.mediatype);
    const primaryKey = item.mediatype === 'movies' ? 'watchNow' : item.mediatype === 'audio' ? 'listenNow' : 'openWork';

    slot.innerHTML = `
      <div class="hero-spotlight fade-in-up">
        <div class="hero-backdrop" style="background-image:url('${escapeHtml(item.thumbnail)}')"></div>
        <div class="hero-scrim"></div>
        <div class="hero-copy">
          <span class="hero-pill" data-i18n="featured" data-i18n-type="${escapeHtml(meta.label)}">${escapeHtml(t('featured', { type: meta.label }))}</span>
          <h1 class="hero-title line-clamp-2">${escapeHtml(item.title)}</h1>
          <p class="hero-meta line-clamp-2">
            ${escapeHtml(item.description || `Curated from the Internet Archive by ${item.creator}. Stream directly with zero tracking.`)}
          </p>
          <div class="hero-actions">
            <a href="${getItemRoute(item)}" class="btn-gold" data-nav>${icon('play', 18)} <span data-i18n="${primaryKey}">${t(primaryKey)}</span></a>
            <a href="/item/${encodeURIComponent(item.identifier)}" class="btn-glass" data-nav>${icon('files', 18)} <span data-i18n="detailsFiles">${t('detailsFiles')}</span></a>
          </div>
        </div>
        <div class="hero-visual">
          <a href="${getItemRoute(item)}" class="hero-cover-frame" data-nav style="background:linear-gradient(160deg,var(--bg-surface-high),var(--bg-surface-low))">
            ${activeSlide === 0
              ? `<img src="${escapeHtml(item.thumbnail)}" alt="${escapeHtml(item.title)}" width="300" height="400" style="width:100%;height:100%;object-fit:${['texts','image'].includes(String(item.mediatype || '').toLowerCase()) ? 'contain' : 'cover'};object-position:center" loading="eager" decoding="async" fetchpriority="high" />`
              : `<img src="${escapeHtml(item.thumbnail)}" alt="${escapeHtml(item.title)}" width="300" height="400" style="width:100%;height:100%;object-fit:${['texts','image'].includes(String(item.mediatype || '').toLowerCase()) ? 'contain' : 'cover'};object-position:center" loading="lazy" decoding="async" />`}
          </a>
        </div>
        <div class="hero-dots" aria-label="Spotlight slides">
          ${heroItems.map((_, idx) => `<button type="button" class="hero-dot ${idx === activeSlide ? 'active' : ''}" data-slide="${idx}" aria-label="Slide ${idx + 1}"></button>`).join('')}
        </div>
      </div>
    `;

    slot.querySelectorAll('[data-slide]').forEach((dot) => {
      dot.addEventListener('click', () => {
        activeSlide = Number(dot.dataset.slide);
        renderHero();
      });
    });
  };

  renderHero();
  if (heroItems.length > 1) {
    heroTimer = setInterval(() => {
      activeSlide = (activeSlide + 1) % heroItems.length;
      renderHero();
    }, 7000);
  }

  return () => {
    if (heroTimer) clearInterval(heroTimer);
    unmountDaily();
  };
}
