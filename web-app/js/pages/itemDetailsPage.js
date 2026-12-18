/**
 * Item Details Page (/item/:identifier)
 * 1:1 Match with Android Luxury Layout: Atmospheric blurred cover hero, Fraunces title,
 * clickable Creator chip, Primary CTA, 4 Uniform Glass-Bevel Quick-Action Tiles
 * (Download, Save, Share, Files), Compact 3-Dot Overflow Menu (Save, Share, Archive, Copy, Cite),
 * Grouped Files & Formats, Real Community Reviews, and Similar Classics.
 */
import { getItemMetadata, getRelatedItems, getArchiveDetailsUrl } from '../services/archiveApi.js?v=20261218f';
import { getCleanFormatLabel } from '../utils/fileGrouper.js?v=20261218f';
import { libraryStore } from '../store/libraryStore.js?v=20261218f';
import { escapeHtml, formatBytes, getInitials, icon, limitCreatorName, mediaTypeMeta } from '../utils/format.js?v=20261218f';
import { updatePageSeo } from '../utils/seo.js?v=20261218f';
import {
  renderMediaCard,
  renderSkeletonCards,
  bindImageFallbacks,
  openCitationModal,
  shareItem,
  showToast
} from '../components/ui.js?v=20261218f';

export async function renderItemDetailsPage({ root, params, navigate }) {
  const id = params.id;
  root.innerHTML = `
    <div class="detail-hero">
      <div class="detail-cover-box skeleton"></div>
      <div class="detail-info">
        <div class="skeleton" style="width:120px;height:28px;border-radius:999px"></div>
        <div class="skeleton" style="width:80%;height:40px"></div>
        <div class="skeleton" style="width:200px;height:38px;border-radius:999px"></div>
        <div class="skeleton" style="width:260px;height:48px;border-radius:999px;margin-top:8px"></div>
      </div>
    </div>
  `;

  let item;
  try {
    item = await getItemMetadata(id);
  } catch (err) {
    root.innerHTML = `
      <div class="empty-state">
        <h3>Work not found</h3>
        <p>${escapeHtml(err.message || 'Could not load metadata from archive.org.')}</p>
        <a href="/" class="btn-gold" data-nav>Return to Explore</a>
      </div>
    `;
    return;
  }

  libraryStore.recordHistory(item);
  const meta = mediaTypeMeta(item.mediatype);
  const schemaType = item.mediatype === 'movies' ? 'VideoObject'
    : item.mediatype === 'audio' ? 'AudioObject'
    : item.mediatype === 'image' ? 'ImageObject'
    : 'Book';

  updatePageSeo({
    title: `${item.title} — ${item.creator}`,
    description: item.description || `${item.title} by ${item.creator} on LibraVault Open Archive.`,
    image: item.thumbnail,
    type: 'article',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': schemaType,
      name: item.title,
      author: { '@type': 'Person', name: item.creator },
      datePublished: item.year || undefined,
      description: item.description?.slice(0, 300) || undefined,
      image: item.thumbnail,
      sameAs: getArchiveDetailsUrl(item.identifier)
    }
  });

  // Determine Primary CTA route
  const encId = encodeURIComponent(item.identifier);
  let primaryHref = `/read/${encId}`;
  let primaryLabel = 'Read Book';
  let primaryIcon = 'books';

  if (item.mediatype === 'movies' || (item.videos.length && !item.documents.length && item.mediatype !== 'texts')) {
    primaryHref = `/watch/${encId}`;
    primaryLabel = 'Watch Video';
    primaryIcon = 'play';
  } else if (item.mediatype === 'audio' || item.mediatype === 'etree') {
    primaryHref = `/audio/${encId}`;
    primaryLabel = 'Listen Now';
    primaryIcon = 'audio';
  } else if (item.mediatype === 'image') {
    primaryHref = `/image/${encId}`;
    primaryLabel = 'View Gallery';
    primaryIcon = 'images';
  }

  const bestDownloadFile =
    item.documents[0]?.defaultFile ||
    item.audios[0]?.defaultFile ||
    item.videos[0]?.defaultFile ||
    item.images[0]?.defaultFile ||
    item.groupedFiles[0]?.defaultFile ||
    null;

  let isSaved = libraryStore.isBookmarked(item.identifier);
  let menuOpen = false;
  let showAllReviews = false;

  const renderReviewsHtml = () => {
    if (!item.reviews.length) {
      return `<p style="color:var(--text-secondary);font-size:0.9rem;margin:0">No community reviews on Internet Archive yet. <a href="${getArchiveDetailsUrl(item.identifier)}" target="_blank" rel="noopener noreferrer" style="color:var(--brand-gold);text-decoration:underline">View on Archive.org</a></p>`;
    }
    const visible = showAllReviews ? item.reviews : item.reviews.slice(0, 3);
    return `
      ${visible.map((r) => `
        <div class="review-item">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px">
            <strong style="font-size:0.9rem">${escapeHtml(r.reviewer)}</strong>
            ${r.stars > 0 ? `<span class="review-stars" aria-label="${r.stars} out of 5 stars">${'★'.repeat(Math.min(5, r.stars))}${'☆'.repeat(Math.max(0, 5 - r.stars))}</span>` : ''}
          </div>
          ${r.title ? `<div style="font-weight:600;font-size:0.88rem;margin-bottom:4px">${escapeHtml(r.title)}</div>` : ''}
          <p style="margin:0;color:var(--text-secondary);font-size:0.86rem;line-height:1.55">${escapeHtml(r.body)}</p>
        </div>
      `).join('')}
      ${item.reviews.length > 3 ? `
        <button type="button" class="btn-glass" id="toggle-reviews-btn" style="margin-top:10px;min-height:40px">
          ${showAllReviews ? 'Show Fewer Reviews' : `Show All ${item.reviews.length} Reviews`}
        </button>
      ` : ''}
    `;
  };

  root.innerHTML = `
    <section class="detail-hero fade-in-up">
      <div class="hero-backdrop" style="background-image:url('${escapeHtml(item.thumbnail)}')"></div>
      <div class="hero-scrim"></div>

      <div class="detail-cover-box">
        <img
          src="${escapeHtml(item.thumbnail)}"
          alt="${escapeHtml(item.title)}"
          style="width:100%;height:100%;object-fit:cover" decoding="async" fetchpriority="high"
          data-fallback-id="${escapeHtml(item.identifier)}"
          data-fallback-title="${escapeHtml(item.title)}"
          data-fallback-creator="${escapeHtml(item.creator)}"
          data-fallback-type="${escapeHtml(item.mediatype)}"
        />
      </div>

      <div class="detail-info">
        <div class="detail-top-bar">
          <span class="hero-pill" style="border-color:${meta.accent};color:${meta.accent}">${escapeHtml(meta.label)} • ${escapeHtml(item.year || 'Archive')}</span>
          <div class="overflow-wrap">
            <button type="button" class="icon-btn" id="detail-overflow-btn" aria-label="More options" aria-expanded="false">
              ${icon('dots', 20)}
            </button>
            <div class="overflow-menu hidden" id="detail-overflow-menu" role="menu">
              <button type="button" class="overflow-menu-item" data-menu="save">${icon(isSaved ? 'bookmarkFill' : 'bookmark', 17)} <span id="menu-save-label">${isSaved ? 'Saved' : 'Save'}</span></button>
              <button type="button" class="overflow-menu-item" data-menu="share">${icon('share', 17)} Share</button>
              <a class="overflow-menu-item" href="${getArchiveDetailsUrl(item.identifier)}" target="_blank" rel="noopener noreferrer">${icon('external', 17)} Archive</a>
              <button type="button" class="overflow-menu-item" data-menu="copy">${icon('copy', 17)} Copy Link</button>
              <button type="button" class="overflow-menu-item" data-menu="cite">${icon('quote', 17)} Cite</button>
            </div>
          </div>
        </div>

        <h1 class="detail-title">${escapeHtml(item.title)}</h1>

        <a href="/creator/${encodeURIComponent(item.creator)}" class="creator-chip" data-nav>
          <span class="avatar-circle">${escapeHtml(getInitials(item.creator))}</span>
          <span>${escapeHtml(limitCreatorName(item.creator, 36))}</span>
          ${icon('external', 14)}
        </a>

        <div class="pill-strip" style="padding:0">
          ${item.language ? `<span class="chip-pill" style="min-height:32px;font-size:0.76rem">Lang: ${escapeHtml(item.language)}</span>` : ''}
          ${item.runtime ? `<span class="chip-pill mono-tabular" style="min-height:32px;font-size:0.76rem">${escapeHtml(item.runtime)}</span>` : ''}
          ${item.groupedFiles.length ? `<span class="chip-pill mono-tabular" style="min-height:32px;font-size:0.76rem">${item.groupedFiles.length} grouped files</span>` : ''}
        </div>

        <div class="detail-primary-row">
          <a href="${primaryHref}" class="btn-gold" data-nav>${icon(primaryIcon, 19)} ${primaryLabel}</a>
          ${item.audios.length && primaryHref !== `/audio/${encId}` ? `<a href="/audio/${encId}" class="btn-glass" data-nav>${icon('audio', 18)} Audio Edition</a>` : ''}
          ${item.videos.length && primaryHref !== `/watch/${encId}` ? `<a href="/watch/${encId}" class="btn-glass" data-nav>${icon('video', 18)} Watch Stream</a>` : ''}
        </div>

        <!-- 4 Uniform Glass-Bevel Quick-Action Tiles -->
        <div class="quick-tiles-grid">
          <a class="quick-tile" href="${bestDownloadFile ? escapeHtml(bestDownloadFile.url) : getArchiveDetailsUrl(item.identifier)}" target="_blank" rel="noopener noreferrer" ${bestDownloadFile ? 'download' : ''}>
            ${icon('download', 20)}
            <span>Download</span>
          </a>
          <button type="button" class="quick-tile ${isSaved ? 'active' : ''}" id="tile-save-btn">
            ${icon(isSaved ? 'bookmarkFill' : 'bookmark', 20)}
            <span id="tile-save-lbl">${isSaved ? 'Saved' : 'Save'}</span>
          </button>
          <button type="button" class="quick-tile" id="tile-share-btn">
            ${icon('share', 20)}
            <span>Share</span>
          </button>
          <button type="button" class="quick-tile" id="tile-files-btn">
            ${icon('files', 20)}
            <span>Files</span>
          </button>
        </div>
      </div>
    </section>

    <section class="surface-card">
      <h3>About This Work</h3>
      <p style="margin:0;color:var(--text-secondary);white-space:pre-line;line-height:1.7">
        ${escapeHtml(item.description || 'Archived in the Internet Archive public repository. Open the reader or download files directly below.')}
      </p>
      ${item.subjects.length ? `
        <div class="pill-strip" style="margin-top:16px">
          ${item.subjects.slice(0, 12).map((s) => `
            <a href="/search?q=${encodeURIComponent(`subject:"${s}"`)}" class="chip-pill" style="font-size:0.78rem" data-nav>#${escapeHtml(s)}</a>
          `).join('')}
        </div>
      ` : ''}
    </section>

    <section class="surface-card" id="detail-files-section">
      <h3>
        <span>Files &amp; Direct Downloads</span>
        <span class="mono-tabular" style="font-size:0.76rem;color:var(--text-muted)">${item.groupedFiles.length} items</span>
      </h3>
      ${item.groupedFiles.length ? item.groupedFiles.slice(0, 40).map((g) => `
        <div class="file-row">
          <div style="min-width:0;flex:1">
            <div style="font-weight:600;font-size:0.9rem" class="text-truncate">${escapeHtml(g.displayName)}</div>
            <div class="file-variants">
              ${g.variants.slice(0, 6).map((v) => `
                <a class="format-chip" href="${escapeHtml(v.url)}" target="_blank" rel="noopener noreferrer" download>
                  ${icon('download', 13)} ${escapeHtml(getCleanFormatLabel(v))}${v.size ? ` • ${formatBytes(v.size)}` : ''}
                </a>
              `).join('')}
            </div>
          </div>
        </div>
      `).join('') : `<p style="color:var(--text-secondary);margin:0">No downloadable derivative files exposed for this item.</p>`}
    </section>

    <section class="surface-card">
      <h3>
        <span>Community Reviews</span>
        ${item.reviewsSummary.count ? `<span class="mono-tabular" style="font-size:0.8rem;color:var(--brand-gold)">★ ${item.reviewsSummary.avg.toFixed(1)} (${item.reviewsSummary.count})</span>` : ''}
      </h3>
      <div id="detail-reviews-slot">${renderReviewsHtml()}</div>
    </section>

    <section>
      <div class="section-head">
        <div>
          <div class="section-eyebrow">Continue Discovering</div>
          <h2 class="section-title">Similar Works</h2>
        </div>
      </div>
      <div id="detail-similar-rail" class="shelf-rail">${renderSkeletonCards(6)}</div>
    </section>
  `;

  bindImageFallbacks(root);

  const toggleSave = () => {
    isSaved = libraryStore.toggleBookmark(item);
    const tile = root.querySelector('#tile-save-btn');
    const lbl = root.querySelector('#tile-save-lbl');
    const menuLbl = root.querySelector('#menu-save-label');
    if (tile) tile.classList.toggle('active', isSaved);
    if (lbl) lbl.textContent = isSaved ? 'Saved' : 'Save';
    if (menuLbl) menuLbl.textContent = isSaved ? 'Saved' : 'Save';
    showToast(isSaved ? 'Saved to My Library' : 'Removed from Saved');
  };

  root.querySelector('#tile-save-btn')?.addEventListener('click', toggleSave);
  root.querySelector('#tile-share-btn')?.addEventListener('click', () => shareItem({ title: item.title }));
  root.querySelector('#tile-files-btn')?.addEventListener('click', () => {
    root.querySelector('#detail-files-section')?.scrollIntoView({ behavior: 'smooth' });
  });

  // 3-Dot Overflow Menu
  const overflowBtn = root.querySelector('#detail-overflow-btn');
  const overflowMenu = root.querySelector('#detail-overflow-menu');
  const closeMenu = () => {
    menuOpen = false;
    overflowMenu?.classList.add('hidden');
    overflowBtn?.setAttribute('aria-expanded', 'false');
  };
  overflowBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    menuOpen = !menuOpen;
    overflowMenu?.classList.toggle('hidden', !menuOpen);
    overflowBtn.setAttribute('aria-expanded', String(menuOpen));
  });
  const onDocClick = () => { if (menuOpen) closeMenu(); };
  document.addEventListener('click', onDocClick);

  overflowMenu?.querySelectorAll('[data-menu]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const action = btn.dataset.menu;
      closeMenu();
      if (action === 'save') toggleSave();
      else if (action === 'share') shareItem({ title: item.title });
      else if (action === 'copy') {
        try {
          await navigator.clipboard.writeText(window.location.href);
          showToast('Page link copied');
        } catch { showToast('Copy unavailable'); }
      } else if (action === 'cite') openCitationModal(item);
    });
  });

  const bindReviewsToggle = () => {
    root.querySelector('#toggle-reviews-btn')?.addEventListener('click', () => {
      showAllReviews = !showAllReviews;
      root.querySelector('#detail-reviews-slot').innerHTML = renderReviewsHtml();
      bindReviewsToggle();
    });
  };
  bindReviewsToggle();

  // Load Similar Works asynchronously
  getRelatedItems(item, { mediatype: item.mediatype, limit: 10 }).then((related) => {
    const rail = root.querySelector('#detail-similar-rail');
    if (!rail) return;
    rail.innerHTML = related.map((d) => renderMediaCard(d)).join('') || `<p style="color:var(--text-muted)">No related works found.</p>`;
    bindImageFallbacks(rail);
  });

  return () => {
    document.removeEventListener('click', onDocClick);
  };
}
