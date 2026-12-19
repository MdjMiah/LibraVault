/**
 * Item Details Page (/item/:identifier)
 * 1:1 Match with Android Luxury Layout: Atmospheric blurred cover hero, Fraunces title,
 * clickable Creator chip, Primary CTA, 4 Uniform Glass-Bevel Quick-Action Tiles
 * (Download, Save, Share, Files), Compact 3-Dot Overflow Menu (Save, Share, Archive, Copy, Cite),
 * Grouped Files & Formats, Real Community Reviews, and Similar Classics.
 */
import { getItemMetadata, getRelatedItems, getArchiveDetailsUrl, isLicensedMetadata } from '../services/archiveApi.js?v=20261219k';
import { getSettings } from '../services/dataService.js?v=20261219k';
import { getCleanFormatLabel } from '../utils/fileGrouper.js?v=20261219k';
import { libraryStore } from '../store/libraryStore.js?v=20261219k';
import { licenseLabel, escapeHtml, formatBytes, getInitials, icon, limitCreatorName, mediaTypeMeta } from '../utils/format.js?v=20261219k';
import { updatePageSeo } from '../utils/seo.js?v=20261219k';
import {
  renderMediaCard,
  renderSkeletonCards,
  bindImageFallbacks,
  openCitationModal,
  shareItem,
  showToast
} from '../components/ui.js?v=20261219k';
import { reviewsSectionHtml, bindReviewsSection } from '../components/reviewSection.js?v=20261219k';
import { listReviews, reviewSummary } from '../services/reviewService.js?v=20261219k';
import { itemCollectionActionsHtml, bindItemCollectionActions } from '../components/collectionWidgets.js?v=20261219k';
import { commentsSectionHtml, bindCommentsSection } from '../components/commentSection.js?v=20261219k';
import { followButtonHtml, bindFollowButtons } from '../components/followButton.js?v=20261219k';

/** Safe Mode from settings, guarded — any failure means Full mode. */
function safeModeOn() {
  try { return getSettings()?.safeMode === true; } catch { return false; }
}

/**
 * "Buy on Amazon" search link (title + creator). The admin-set
 * Associates tag (Settings → Amazon affiliate tag) is appended only
 * when it looks like a real tag; empty/invalid means a plain,
 * untagged Amazon search link. Returns null for media Amazon does
 * not sell this way (images, software).
 */
function amazonBuyUrl(item) {
  if (!['texts', 'audio', 'etree', 'movies'].includes(item.mediatype)) return null;
  const creator = item.creator && !['internet archive', 'unknown'].includes(item.creator.trim().toLowerCase())
    ? item.creator.trim() : '';
  const q = `${item.title || ''} ${creator}`.replace(/\s+/g, ' ').trim().slice(0, 140);
  if (!q) return null;
  const params = new URLSearchParams({ k: q });
  let tag = '';
  try { tag = String(getSettings()?.amazonAffiliateTag || '').trim(); } catch { tag = ''; }
  if (/^[A-Za-z0-9._-]{1,64}$/.test(tag)) params.set('tag', tag);
  return `https://www.amazon.in/s?${params.toString()}`;
}

export async function renderItemDetailsPage({ root, params, navigate }) {
  const id = params.id;
  root.innerHTML = `
    <div class="detail-hero">
      <div class="detail-cover-box skeleton"></div>
      <div class="detail-info">
        <div class="skeleton" style="width:120px;height:28px;border-radius:999px"></div>
        <div class="skeleton" style="width:80%;height:40px"></div>
        <div class="skeleton" style="width:200px;max-width:100%;height:38px;border-radius:999px"></div>
        <div class="skeleton" style="width:260px;max-width:100%;height:48px;border-radius:999px;margin-top:8px"></div>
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

  // Safe Mode: an item without a Creative Commons / public-domain
  // license URL is removed from LibraVault — no read/watch/listen/
  // download/stream controls are rendered at all. Licensed items and
  // Full mode fall through to the unchanged page below.
  if (safeModeOn() && !isLicensedMetadata(item)) {
    updatePageSeo({
      title: 'Removed in Safe Mode | LibraVault',
      description: 'This work is not available in LibraVault Safe Mode because it has no Creative Commons or public-domain license.'
    });
    root.innerHTML = `
      <section class="surface-card fade-in-up" style="max-width:680px;margin:32px auto;text-align:center;padding:36px 24px">
        <div style="width:64px;height:64px;margin:0 auto 14px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--pill-bg);color:var(--brand-gold)">
          ${icon('lock', 28)}
        </div>
        <p style="margin:0 0 6px;font-size:0.7rem;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:var(--brand-gold)">Safe Mode</p>
        <h1 style="margin:0 0 10px;font-size:clamp(1.3rem,3vw,1.7rem);overflow-wrap:anywhere">This work is removed in Safe Mode</h1>
        <p style="margin:0 auto 8px;color:var(--text-secondary);line-height:1.65;max-width:540px">
          <strong style="color:var(--text-primary,inherit)">${escapeHtml(item.title)}</strong>${item.creator && item.creator !== 'Internet Archive' ? ` by ${escapeHtml(item.creator)}` : ''}
          has no Creative Commons or public-domain license in its Internet Archive
          metadata, so LibraVault cannot offer it for reading, watching, listening
          or download while Safe Mode is on. This protects creators' copyright —
          Safe Mode only shows works that are clearly licensed for open sharing.
        </p>
        <p style="margin:0 auto 22px;color:var(--text-muted);font-size:0.88rem;line-height:1.6;max-width:540px">
          Think this is a mistake, or are you the rights holder?
          See our copyright / DMCA page. You can also switch Safe Mode off
          in Settings to browse the full archive.
        </p>
        <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
          <a href="/" class="btn-gold" data-nav style="min-height:50px;display:inline-flex;align-items:center;padding:0 26px;text-decoration:none">Explore licensed works</a>
          <a href="/search?license=cc" class="btn-glass" data-nav style="min-height:50px;display:inline-flex;align-items:center;padding:0 22px;text-decoration:none">Search Creative Commons</a>
          <a href="/dmca" class="btn-glass" data-nav style="min-height:50px;display:inline-flex;align-items:center;padding:0 22px;text-decoration:none">Copyright / DMCA</a>
        </div>
      </section>
    `;
    return undefined;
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

  const buyUrl = amazonBuyUrl(item);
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
            <strong style="font-size:0.9rem;min-width:0;overflow-wrap:anywhere">${escapeHtml(r.reviewer)}</strong>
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


  // --- About: never show junk descriptions ("book", "pdf"...) ---
  const JUNK = new Set(['book','books','pdf','ebook','e-book','epub','text','texts','archive','internet archive','opensource','community','download','free','read online']);
  const cleanSubjects = (item.subjects || []).filter((x) => {
    const v = String(x).trim().toLowerCase();
    return v.length >= 3 && !JUNK.has(v) && !v.startsWith('fav-');
  });
  const desc = String(item.description || '').trim();
  const descIsJunk = desc.length < 40 || JUNK.has(desc.toLowerCase()) || desc.split(/\s+/).length < 5;
  const aboutText = descIsJunk
    ? `${item.title}${item.creator && item.creator !== 'Internet Archive' ? ` by ${item.creator}` : ''}${item.year ? ` (${item.year})` : ''} — preserved in the Internet Archive${item.language ? `, language: ${item.language}` : ''}.${cleanSubjects.length ? ` Topics: ${cleanSubjects.slice(0, 5).join(', ')}.` : ''} Read it in the browser or download a format below.`
    : desc;

  // --- Files: primary formats first, technical files collapsed ---
  const PRIMARY_RE = /\.(pdf|epub|mobi|azw3?|txt|docx?|rtf|mp3|m4a|m4b|ogg|flac|wav|mp4|m4v|webm|ogv|mov|jpe?g|png|gif|webp)$/i;
  const TECH_RE = /(daisy|jp2|_files\.xml|_meta\.|_scandata|abbyy|chocr|djvu|\.gz$|\.zip$|\.tar$|torrent|\.sqlite$|\.json$|_thumb|__ia_)/i;
  const allVariants = item.groupedFiles.flatMap((g) => g.variants.map((v) => ({ ...v, group: g.displayName })));
  const primaryFiles = allVariants.filter((v) => PRIMARY_RE.test(v.name || '') && !TECH_RE.test(v.name || ''));
  const techFiles = allVariants.filter((v) => !primaryFiles.includes(v));
  const fmtOf = (v) => (getCleanFormatLabel(v) || (v.name || '').split('.').pop() || 'File').toUpperCase();
  const fileCard = (v) => `
    <a class="dl-card" href="${escapeHtml(v.url)}" target="_blank" rel="noopener noreferrer" download data-download-wait data-dl-name="${escapeHtml(v.name || '')}" data-dl-size="${v.size || ''}" aria-label="Download ${escapeHtml(fmtOf(v))} file">
      <span class="dl-fmt">${escapeHtml(fmtOf(v))}</span>
      <span class="dl-meta"><strong>${escapeHtml(fmtOf(v))} file</strong><small>${v.size ? formatBytes(v.size) : 'Direct download'}</small></span>
      <span class="dl-btn">${icon('download', 16)} <span class="dl-btn-lbl">Download</span></span>
    </a>`;
  const techRow = (v) => `
    <a class="tech-row" href="${escapeHtml(v.url)}" target="_blank" rel="noopener noreferrer" download data-download-wait data-dl-name="${escapeHtml(v.name || v.group || '')}" data-dl-size="${v.size || ''}">
      <span class="text-truncate">${escapeHtml(v.name || v.group)}</span>
      <span class="mono-tabular">${v.size ? formatBytes(v.size) : ''} ${icon('download', 13)}</span>
    </a>`;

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
        ${followButtonHtml(item.creator, { compact: true, label: 'Follow' })}

        <div class="pill-strip" style="padding:0">
          ${licenseLabel(item.licenseUrl) ? `<a href="${escapeHtml(item.licenseUrl)}" target="_blank" rel="noopener noreferrer" class="license-badge is-${licenseLabel(item.licenseUrl).kind}" style="margin-top:0;min-height:32px;font-size:0.76rem" title="View license">✓ ${escapeHtml(licenseLabel(item.licenseUrl).text)}</a>` : ''}
          ${item.language ? `<span class="chip-pill" style="min-height:32px;font-size:0.76rem">Lang: ${escapeHtml(item.language)}</span>` : ''}
          ${item.runtime ? `<span class="chip-pill mono-tabular" style="min-height:32px;font-size:0.76rem">${escapeHtml(item.runtime)}</span>` : ''}
          ${item.groupedFiles.length ? `<span class="chip-pill mono-tabular" style="min-height:32px;font-size:0.76rem">${item.groupedFiles.length} grouped files</span>` : ''}
          ${(() => { const rs = reviewSummary(listReviews(item.identifier)); return rs.count ? `<button type="button" class="chip-pill mono-tabular" id="detail-rating-chip" style="min-height:32px;font-size:0.76rem;cursor:pointer" aria-label="LibraVault rating ${rs.average.toFixed(1)} from ${rs.count} reviews — jump to reviews">★ ${rs.average.toFixed(1)} (${rs.count})</button>` : ''; })()}
        </div>

        <div class="detail-primary-row">
          <a href="${primaryHref}" class="btn-gold" data-nav>${icon(primaryIcon, 19)} ${primaryLabel}</a>
          ${item.audios.length && primaryHref !== `/audio/${encId}` ? `<a href="/audio/${encId}" class="btn-glass" data-nav>${icon('audio', 18)} Audio Edition</a>` : ''}
          ${item.videos.length && primaryHref !== `/watch/${encId}` ? `<a href="/watch/${encId}" class="btn-glass" data-nav>${icon('video', 18)} Watch Stream</a>` : ''}
          ${buyUrl ? `<a href="${escapeHtml(buyUrl)}" class="btn-glass" target="_blank" rel="sponsored noopener noreferrer" aria-label="Buy on Amazon (opens in a new tab)">${icon('external', 18)} Buy on Amazon</a>` : ''}
        </div>
        ${buyUrl ? `<p style="margin:-6px 0 0;font-size:0.74rem;line-height:1.5;color:var(--text-muted)">Affiliate link — LibraVault may earn a small commission on qualifying Amazon purchases, at no extra cost to you.</p>` : ''}

        <!-- 4 Uniform Glass-Bevel Quick-Action Tiles -->
        <div class="quick-tiles-grid">
          <a class="quick-tile" href="${bestDownloadFile ? escapeHtml(bestDownloadFile.url) : getArchiveDetailsUrl(item.identifier)}" target="_blank" rel="noopener noreferrer" ${bestDownloadFile ? `download data-download-wait data-dl-name="${escapeHtml(bestDownloadFile.name || '')}" data-dl-size="${bestDownloadFile.size || ''}"` : ''}>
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
        ${itemCollectionActionsHtml(item)}
      </div>
    </section>

    <section class="surface-card">
      <h3>About This Work</h3>
      <p style="margin:0;color:var(--text-secondary);white-space:pre-line;line-height:1.7">${escapeHtml(aboutText)}</p>
      ${cleanSubjects.length ? `
        <div class="pill-strip" style="margin-top:16px">
          ${cleanSubjects.slice(0, 12).map((s) => `
            <a href="/search?q=${encodeURIComponent(`subject:"${s}"`)}" class="chip-pill" style="font-size:0.78rem" data-nav>#${escapeHtml(s)}</a>
          `).join('')}
        </div>
      ` : ''}
    </section>

    <section class="surface-card" id="detail-files-section">
      <style>
        .dl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(240px,100%),1fr));gap:12px}
        .dl-card{display:flex;align-items:center;gap:12px;padding:14px;border:1px solid var(--card-border);border-radius:16px;background:var(--surface-2,transparent);text-decoration:none;color:inherit;transition:transform .15s,border-color .15s}
        .dl-card:hover{transform:translateY(-2px);border-color:var(--brand-gold)}
        .dl-fmt{font-weight:800;font-size:.72rem;letter-spacing:.06em;color:var(--brand-gold);border:1px solid var(--brand-gold);border-radius:8px;padding:6px 8px;min-width:52px;text-align:center}
        .dl-meta{flex:1;min-width:0;display:flex;flex-direction:column}
        .dl-meta small{color:var(--text-muted)}
        .dl-btn{display:inline-flex;align-items:center;gap:6px;font-weight:700;font-size:.82rem;color:var(--brand-gold);white-space:nowrap}
        .tech-list[hidden]{display:none!important}.tech-list{display:flex;flex-direction:column;gap:6px;margin-top:10px}
        .tech-row{display:flex;justify-content:space-between;gap:12px;padding:9px 12px;border-radius:10px;background:var(--surface-2,transparent);color:var(--text-secondary);font-size:.82rem;text-decoration:none}
        .tech-row:hover{color:var(--brand-gold)}
        .dl-meta strong{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .dl-meta small{white-space:nowrap}
        .tech-row .mono-tabular{flex-shrink:0;white-space:nowrap}
        @media (max-width:430px){
          /* Icon-only download keeps format+size on one line at 320px */
          .dl-card{gap:10px;padding:12px}
          .dl-fmt{min-width:46px;padding:6px 5px}
          .dl-btn-lbl{display:none}
          .dl-btn{padding:6px}
        }
      </style>
      <h3>
        <span>Files &amp; Direct Downloads</span>
        <span class="mono-tabular" style="font-size:0.76rem;color:var(--text-muted);white-space:nowrap">${primaryFiles.length} main format${primaryFiles.length === 1 ? '' : 's'}</span>
      </h3>
      ${primaryFiles.length ? `<div class="dl-grid">${primaryFiles.slice(0, 12).map(fileCard).join('')}</div>`
        : `<p style="color:var(--text-secondary);margin:0">No direct main-format file — use the reader/player above or the technical files below.</p>`}
      ${techFiles.length ? `
        <button type="button" class="btn-glass" id="toggle-tech-files" style="margin-top:14px;min-height:40px" aria-expanded="false">
          More files (${techFiles.length} technical) ▾
        </button>
        <div class="tech-list" id="tech-files-list" hidden>${techFiles.slice(0, 60).map(techRow).join('')}</div>
      ` : ''}
    </section>

    ${reviewsSectionHtml(item)}

    ${commentsSectionHtml({ type: 'item', targetId: item.identifier })}

    <section class="surface-card">
      <h3>
        <span>Internet Archive Community Reviews</span>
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
  bindReviewsSection(root, item);
  bindItemCollectionActions(root, item);
  bindCommentsSection(root, { type: 'item', targetId: item.identifier, title: item.title, href: `/item/${encId}` });
  bindFollowButtons(root);
  root.querySelector('#detail-rating-chip')?.addEventListener('click', () => {
    root.querySelector('#lv-reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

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
  root.querySelector('#toggle-tech-files')?.addEventListener('click', (e) => {
    const list = root.querySelector('#tech-files-list');
    const open = list.hidden;
    list.hidden = !open;
    e.currentTarget.setAttribute('aria-expanded', String(open));
    e.currentTarget.textContent = open ? 'Hide technical files ▴' : `More files (${techFiles.length} technical) ▾`;
  });
    });
  };
  bindReviewsToggle();
  root.querySelector('#toggle-tech-files')?.addEventListener('click', (e) => {
    const list = root.querySelector('#tech-files-list');
    const open = list.hidden;
    list.hidden = !open;
    e.currentTarget.setAttribute('aria-expanded', String(open));
    e.currentTarget.textContent = open ? 'Hide technical files ▴' : `More files (${techFiles.length} technical) ▾`;
  });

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
