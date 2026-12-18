/**
 * Item Details Page (/item/:identifier)
 * 1:1 Match with Android Luxury Layout: Atmospheric blurred cover hero, Fraunces title,
 * clickable Creator chip, Primary CTA, 4 Uniform Glass-Bevel Quick-Action Tiles
 * (Download, Save, Share, Files), Compact 3-Dot Overflow Menu (Save, Share, Archive, Copy, Cite),
 * Grouped Files & Formats, Real Community Reviews, and Similar Classics.
 */
import { getItemMetadata, getRelatedItems, getArchiveDetailsUrl } from '../services/archiveApi.js?v=20261218z';
import { getCleanFormatLabel, getShortQualityTag } from '../utils/fileGrouper.js?v=20261218z';
import { libraryStore } from '../store/libraryStore.js?v=20261218z';
import { licenseLabel, escapeHtml, formatBytes, getInitials, icon, limitCreatorName, mediaTypeMeta } from '../utils/format.js?v=20261218z';
import { updatePageSeo } from '../utils/seo.js?v=20261218z';
import {
  renderMediaCard,
  renderSkeletonCards,
  bindImageFallbacks,
  openCitationModal,
  shareItem,
  showToast
} from '../components/ui.js?v=20261218z';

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

  // --- Files: ONLY necessary files for this media type ---
  // Audio -> complete audiobook/ZIP + best-format chapters (no 64K/OGG/PNG/PDF
  // duplicates); book -> one card per reading format; film -> quality variants;
  // image -> originals; software -> executables/archives. Everything else is
  // collapsed under "More files" (hidden by default).
  const allVariants = item.groupedFiles.flatMap((g) => g.variants.map((v) => ({ ...v, group: g.displayName, groupId: g.id })));
  const extOf = (v) => ((v.name || '').toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1] || '';
  const fmtOf = (v) => (getCleanFormatLabel(v) || extOf(v) || 'File').toUpperCase();
  const byName = (a, b) => String(a.name).localeCompare(String(b.name), undefined, { numeric: true });
  const entries = []; // {kind:'card',file,label,fmt} | {kind:'group',label,fmt,files}
  const curated = new Set();
  const addCard = (file, label, fmt) => { if (file && !curated.has(file)) { curated.add(file); entries.push({ kind: 'card', file, label, fmt: fmt || fmtOf(file) }); } };
  const addGroup = (files, label, fmt) => {
    const list = [...new Map(files.filter(Boolean).map((f) => [f.url, f])).values()].sort(byName);
    if (!list.length) return;
    if (list.length === 1) { addCard(list[0], label, fmt); return; }
    list.forEach((f) => curated.add(f));
    entries.push({ kind: 'group', files: list, label, fmt });
  };
  const kind = item.mediatype === 'audio' || item.mediatype === 'etree' ? 'audio'
    : item.mediatype === 'movies' ? 'video'
    : item.mediatype === 'image' ? 'image'
    : item.mediatype === 'software' ? 'software'
    : item.mediatype === 'texts' ? 'book'
    : item.audios.length >= item.videos.length && item.audios.length >= item.documents.length && item.audios.length ? 'audio'
    : item.videos.length ? 'video' : item.documents.length ? 'book' : item.images.length ? 'image' : 'other';

  if (kind === 'audio') {
    const audios = allVariants.filter((v) => v.category === 'AUDIO');
    addCard(audios.find((v) => extOf(v) === 'm4b'), 'Complete Audiobook', 'M4B');
    addCard(allVariants.find((v) => extOf(v) === 'zip' && /mp3|audio|64kb|128kb/i.test(v.name)), 'All Chapters (ZIP)', 'ZIP');
    const tierOf = (v) => {
      const n = (v.name || '').toLowerCase(), f = (v.format || '').toLowerCase();
      if (f.includes('vbr') || n.includes('_vbr')) return 'VBR MP3';
      if (n.includes('64kb') || f.includes('64kbps')) return '64K MP3';
      if (n.includes('128kb') || f.includes('128kbps')) return '128K MP3';
      return fmtOf(v);
    };
    const chapters = audios.filter((v) => extOf(v) !== 'm4b');
    for (const tier of ['VBR MP3', 'MP3', '128K MP3', 'M4A', 'OGG', 'OPUS', 'FLAC', 'WAV', 'AAC', '64K MP3']) {
      const list = chapters.filter((v) => tierOf(v) === tier);
      if (list.length) { addGroup(list, `${tier} Chapters`, tier); break; }
    }
    if (!entries.length && chapters.length) addGroup(chapters, 'Audio Files', 'AUDIO');
  } else if (kind === 'book') {
    const order = ['pdf', 'epub', 'txt', 'mobi', 'azw3', 'azw', 'djvu', 'cbz', 'cbr', 'docx', 'doc', 'rtf'];
    const docs = allVariants.filter((v) => v.category === 'DOCUMENTS' && order.includes(extOf(v)));
    for (const ext of order) {
      const list = docs.filter((v) => extOf(v) === ext)
        .sort((a, b) => (b.source === 'original') - (a.source === 'original') || (b.size || 0) - (a.size || 0));
      if (list.length) addCard(list[0], ext === 'txt' ? 'Plain Text' : fmtOf(list[0]), fmtOf(list[0]));
    }
  } else if (kind === 'video') {
    const playableExt = ['mp4', 'm4v', 'webm', 'mkv', 'mov', 'ogv'];
    if (item.videos.length > 1) {
      const bests = item.videos.map((g) => ({ ...g.defaultFile, group: g.displayName }));
      if (bests.length > 6) addGroup(bests, `Videos`, 'VIDEO');
      else bests.forEach((v) => addCard(v, `${v.group} · ${getShortQualityTag(v)}`, fmtOf(v)));
    } else {
      const vids = allVariants.filter((v) => v.category === 'VIDEO');
      const pool = vids.some((v) => playableExt.includes(extOf(v))) ? vids.filter((v) => playableExt.includes(extOf(v))) : vids;
      const seen = new Set();
      pool.sort((a, b) => (b.height || 0) - (a.height || 0) || (b.size || 0) - (a.size || 0))
        .forEach((v) => {
          const key = `${getShortQualityTag(v)}|${extOf(v)}`;
          if (!seen.has(key) && entries.length < 6) { seen.add(key); addCard(v, `${getShortQualityTag(v)} Video`, fmtOf(v)); }
        });
    }
    allVariants.filter((v) => ['srt', 'vtt'].includes(extOf(v))).slice(0, 2)
      .forEach((v) => addCard(v, 'Subtitles', extOf(v).toUpperCase()));
  } else if (kind === 'image') {
    const imgs = allVariants.filter((v) => v.category === 'IMAGES' && ['jpg', 'jpeg', 'png', 'tif', 'tiff', 'webp', 'gif'].includes(extOf(v)));
    const bestByGroup = [...new Map(imgs.map((v) => [v.groupId, v])).values()];
    if (bestByGroup.length > 6) addGroup(bestByGroup, 'Original Images', 'IMAGE');
    else bestByGroup.forEach((v) => addCard(v, fmtOf(v) + ' Image', fmtOf(v)));
  } else if (kind === 'software') {
    const swExt = ['zip', '7z', 'rar', 'tar', 'iso', 'img', 'exe', 'msi', 'dmg', 'deb', 'rpm', 'apk', 'dsk', 'rom', 'nes', 'sfc', 'smc', 'gb', 'gbc', 'gba', 'bin', 'cue', 'chd', 'adf', 'd64', 'gz'];
    const sw = allVariants.filter((v) => swExt.includes(extOf(v)) && !/jp2|daisy/i.test(v.name));
    const bestByGroup = [...new Map(sw.map((v) => [v.groupId, v])).values()]
      .sort((a, b) => swExt.indexOf(extOf(a)) - swExt.indexOf(extOf(b)));
    if (bestByGroup.length > 6) addGroup(bestByGroup, 'Software Files', 'SOFTWARE');
    else bestByGroup.forEach((v) => addCard(v, v.group || fmtOf(v), extOf(v).toUpperCase()));
    const manual = allVariants.find((v) => extOf(v) === 'pdf');
    if (manual) addCard(manual, 'Manual (PDF)', 'PDF');
  } else {
    item.groupedFiles.slice(0, 6).forEach((g) => addCard({ ...g.defaultFile, group: g.displayName }, g.displayName, fmtOf(g.defaultFile)));
  }
  // Fallback: never a dead end — if curation found nothing, show best per group.
  if (!entries.length) item.groupedFiles.slice(0, 6).forEach((g) => addCard({ ...g.defaultFile, group: g.displayName }, g.displayName, fmtOf(g.defaultFile)));

  const techFiles = allVariants.filter((v) => !curated.has(v));
  const curatedFileCount = curated.size;
  const totalSize = (files) => files.reduce((a, f) => a + (f.size || 0), 0);
  const fileCard = (e) => `
    <a class="dl-card" href="${escapeHtml(e.file.url)}" target="_blank" rel="noopener noreferrer" download aria-label="Download ${escapeHtml(e.label)}">
      <span class="dl-fmt">${escapeHtml(e.fmt)}</span>
      <span class="dl-meta"><strong>${escapeHtml(e.label)}</strong><small>${e.file.size ? formatBytes(e.file.size) : 'Direct download'}</small></span>
      <span class="dl-btn">${icon('download', 16)} <span class="dl-btn-lbl">Download</span></span>
    </a>`;
  const chapterRow = (v) => `
    <a class="tech-row" href="${escapeHtml(v.url)}" target="_blank" rel="noopener noreferrer" download>
      <span class="text-truncate">${escapeHtml(v.title && v.title !== v.name ? v.title : (v.group || v.name))}</span>
      <span class="mono-tabular">${v.size ? formatBytes(v.size) : ''} ${icon('download', 13)}</span>
    </a>`;
  const groupCard = (e, i) => `
    <div class="dl-group">
      <button type="button" class="dl-card dl-group-btn" data-dl-toggle="dl-group-${i}" aria-expanded="false">
        <span class="dl-fmt">${escapeHtml(e.fmt)}</span>
        <span class="dl-meta"><strong>${escapeHtml(e.label)} (${e.files.length})</strong><small>${formatBytes(totalSize(e.files))} total · tap to expand</small></span>
        <span class="dl-btn">▾</span>
      </button>
      <div class="tech-list" id="dl-group-${i}" hidden>${e.files.map(chapterRow).join('')}</div>
    </div>`;
  const techRow = (v) => `
    <a class="tech-row" href="${escapeHtml(v.url)}" target="_blank" rel="noopener noreferrer" download>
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

        <div class="pill-strip" style="padding:0">
          ${licenseLabel(item.licenseUrl) ? `<a href="${escapeHtml(item.licenseUrl)}" target="_blank" rel="noopener noreferrer" class="license-badge is-${licenseLabel(item.licenseUrl).kind}" style="margin-top:0;min-height:32px;font-size:0.76rem" title="View license">✓ ${escapeHtml(licenseLabel(item.licenseUrl).text)}</a>` : ''}
          ${item.language ? `<span class="chip-pill" style="min-height:32px;font-size:0.76rem">Lang: ${escapeHtml(item.language)}</span>` : ''}
          ${item.runtime ? `<span class="chip-pill mono-tabular" style="min-height:32px;font-size:0.76rem">${escapeHtml(item.runtime)}</span>` : ''}
          ${curatedFileCount ? `<span class="chip-pill mono-tabular" style="min-height:32px;font-size:0.76rem">${curatedFileCount} download${curatedFileCount===1?'':'s'}</span>` : ''}
        </div>

        <div class="detail-primary-row">
          <a href="${primaryHref}" class="btn-gold" data-nav>${icon(primaryIcon, 19)} ${primaryLabel}</a>
          ${item.audios.length && primaryHref !== `/audio/${encId}` ? `<a href="/audio/${encId}" class="btn-glass" data-nav>${icon('audio', 18)} Audio Edition</a>` : ''}
          ${item.videos.length && primaryHref !== `/watch/${encId}` ? `<a href="/watch/${encId}" class="btn-glass" data-nav>${icon('video', 18)} Watch Stream</a>` : ''}
        </div>

        <!-- 4 Uniform Glass-Bevel Quick-Action Tiles -->
        <div class="quick-tiles-grid">
          <a class="quick-tile" href="${entries[0] ? escapeHtml((entries[0].file || entries[0].files[0]).url) : getArchiveDetailsUrl(item.identifier)}" target="_blank" rel="noopener noreferrer" ${entries[0] ? 'download' : ''}>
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
        .dl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:12px}
        .dl-card{display:flex;align-items:center;gap:12px;padding:14px;border:1px solid var(--card-border);border-radius:16px;background:var(--surface-2,transparent);text-decoration:none;color:inherit;transition:transform .15s,border-color .15s}
        .dl-card:hover{transform:translateY(-2px);border-color:var(--brand-gold)}
        .dl-fmt{font-weight:800;font-size:.72rem;letter-spacing:.06em;color:var(--brand-gold);border:1px solid var(--brand-gold);border-radius:8px;padding:6px 8px;min-width:52px;text-align:center}
        .dl-meta{flex:1;min-width:0;display:flex;flex-direction:column}
        .dl-meta small{color:var(--text-muted)}
        .dl-btn{display:inline-flex;align-items:center;gap:6px;font-weight:700;font-size:.82rem;color:var(--brand-gold);white-space:nowrap}
        .dl-group{grid-column:1/-1}.dl-group-btn{width:100%;text-align:left;cursor:pointer;font:inherit}.tech-list[hidden]{display:none!important}.tech-list{display:flex;flex-direction:column;gap:6px;margin-top:10px}
        .tech-row{display:flex;justify-content:space-between;gap:12px;padding:9px 12px;border-radius:10px;background:var(--surface-2,transparent);color:var(--text-secondary);font-size:.82rem;text-decoration:none}
        .tech-row:hover{color:var(--brand-gold)}
        .dl-meta strong{white-space:normal;line-height:1.25;overflow-wrap:anywhere}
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
        <span class="mono-tabular" style="font-size:0.76rem;color:var(--text-muted);white-space:nowrap">${entries.length} curated download${entries.length === 1 ? '' : 's'}</span>
      </h3>
      <p style="color:var(--text-muted);font-size:0.82rem;margin:0 0 12px">Only the necessary files for this ${kind} — duplicates and technical files are tucked below.</p>
      ${entries.length ? `<div class="dl-grid">${entries.map((e, i) => e.kind === 'group' ? groupCard(e, i) : fileCard(e)).join('')}</div>`
        : `<p style="color:var(--text-secondary);margin:0">No direct download — use the reader/player above or the files below.</p>`}
      ${techFiles.length ? `
        <button type="button" class="btn-glass" id="toggle-tech-files" style="margin-top:14px;min-height:40px" aria-expanded="false">
          More files (${techFiles.length} technical) ▾
        </button>
        <div class="tech-list" id="tech-files-list" hidden>${techFiles.slice(0, 100).map(techRow).join('')}${techFiles.length > 100 ? `<a class="tech-row" href="${getArchiveDetailsUrl(item.identifier)}" target="_blank" rel="noopener noreferrer"><span>+ ${techFiles.length - 100} more files on Archive.org</span><span>↗</span></a>` : ''}</div>
      ` : ''}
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
  root.querySelectorAll('[data-dl-toggle]').forEach((btn) => btn.addEventListener('click', () => {
    const list = root.querySelector('#' + btn.dataset.dlToggle);
    if (!list) return;
    list.hidden = !list.hidden;
    btn.setAttribute('aria-expanded', String(!list.hidden));
    btn.querySelector('.dl-btn').textContent = list.hidden ? '▾' : '▴';
  }));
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
