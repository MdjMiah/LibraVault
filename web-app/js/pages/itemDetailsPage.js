/**
 * Item Details Page (/item/:identifier, /book/:identifier, /software/:identifier)
 * 1:1 Match with Android Luxury Layout: Atmospheric blurred cover hero, Fraunces title,
 * clickable Creator chip, Primary CTA, 4 Uniform Glass-Bevel Quick-Action Tiles
 * (Download, Save, Share, Files), Compact 3-Dot Overflow Menu (Save, Share, Archive, Copy, Cite),
 * Grouped Files & Formats, Real Community Reviews, and Similar Classics.
 */
import { getItemMetadata, getRelatedItems, getArchiveDetailsUrl, isLicensedMetadata, searchArchive, sanitizeSolrClause } from '../services/archiveApi.js?v=20261220a';
import { getSettings } from '../services/dataService.js?v=20261220a';
import { trackEvent } from '../services/analytics.js?v=20261220a';
import { getCleanFormatLabel } from '../utils/fileGrouper.js?v=20261220a';
import { classifyItemFiles, sortBookFiles, fileExtension, cleanFileDisplayName } from '../utils/fileFormatFilter.js?v=20261220a';
import { libraryStore } from '../store/libraryStore.js?v=20261220a';
import { licenseLabel, escapeHtml, formatBytes, formatCount, getInitials, icon, limitCreatorName, mediaTypeMeta } from '../utils/format.js?v=20261220a';
import { updatePageSeo, reviewJsonLd } from '../utils/seo.js?v=20261220a';
import {
  getItemRoute,
  renderMediaCard,
  renderSkeletonCards,
  bindImageFallbacks,
  openCitationModal,
  shareItem,
  showToast
} from '../components/ui.js?v=20261220a';
import { reviewsSectionHtml, bindReviewsSection, peekCombinedSummary } from '../components/reviewSection.js?v=20261220a';
import { itemCollectionActionsHtml, bindItemCollectionActions } from '../components/collectionWidgets.js?v=20261220a';
import { followButtonHtml, bindFollowButtons } from '../components/followButton.js?v=20261220a';
import { bindDescriptionTranslate } from '../components/descriptionTranslate.js?v=20261220a';
import { itemDetailsSkeletonHtml } from './itemSkeleton.js?v=20261220a';

/** Safe Mode from settings, guarded — any failure means Full mode. */
function safeModeOn() {
  try { return getSettings()?.safeMode === true; } catch { return false; }
}

/**
 * MAIN COVER eager load (user order 2026-12-19: the main item cover
 * loads FIRST — reversing the v1.10.2 lazy main cover; similar
 * items and every grid/rail/card stay loading="lazy").
 *
 * The cover <img> renders WITH src in the markup below,
 * loading="eager" fetchpriority="high" decoding="async", so the
 * fetch starts the moment the hero is inserted — no
 * IntersectionObserver / requestIdleCallback / rAF deferral. On a
 * direct load the server has already preloaded the same URL
 * (functions/[[path]].js, services/img/<id>), so these bytes are
 * normally in flight or cached before metadata even lands; on SPA
 * navigation the eager img is the first cover fetch. The blurred
 * hero backdrop shares the cover URL and is set inline in the
 * markup too (same bytes, no second download).
 *
 * The instant gradient + initials placeholder stays behind the img
 * inside the reserved .detail-cover-box (uniform aspect-ratio, so
 * zero CLS; object-fit per cover-uniform rule in the markup) and
 * the cover fades in over it — this binder only flips
 * .is-loaded/.is-error for that fade, including the already-cached
 * case (complete before listeners attach).
 *
 * Error: bindImageFallbacks (ui.js) retries once, then swaps in the
 * procedural cover; until/unless that lands the placeholder stays.
 * Adult items never reach here unconfirmed (adultGate wraps the
 * route, and this handler only runs after confirmation), and Safe
 * Mode unlicensed items return before this markup, so no adult /
 * unlicensed cover is rendered through this path. (The server
 * preload is pattern-based with no metadata fetch; see
 * functions/[[path]].js for that trade-off.)
 * Returns a no-op cleanup for route teardown symmetry.
 */
function bindEagerMainCover(root) {
  const box = root.querySelector('.detail-cover-box.cover-lazy-box');
  const img = box?.querySelector('img.cover-lazy-img');
  if (!box || !img) return () => {};
  const backdrop = root.querySelector('.hero-backdrop.cover-lazy-backdrop');
  const markLoaded = () => {
    box.classList.remove('is-error');
    box.classList.add('is-loaded');
    backdrop?.classList.add('is-loaded');
  };
  img.addEventListener('load', markLoaded);
  img.addEventListener('error', () => {
    // Placeholder stays visible; a successful retry (bindImageFallbacks)
    // fires 'load' and clears this. Final failure swaps in the
    // procedural cover over the placeholder.
    if (!box.classList.contains('is-loaded')) box.classList.add('is-error');
  });
  // Preloaded/cached cover may already be complete before this
  // binder runs (same synchronous render) — fade it in now.
  if (img.complete && img.naturalWidth > 0) markLoaded();
  return () => {};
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

export async function renderItemDetailsPage({ root, params, navigate, pathname }) {
  const id = params.id;
  // Skeleton mirrors the final page (hero cover/title/meta/actions +
  // Similar Works rail, same classes — see itemSkeleton.js and
  // .detail-skeleton-info in css/components.css) so nothing grows or
  // shifts when metadata lands. Identical to the skeleton the adult
  // gate already painted while verifying, so there is no flash or
  // "checking" card between the two.
  root.classList?.remove('full-bleed');
  root.innerHTML = itemDetailsSkeletonHtml(
    String(pathname || '').startsWith('/software/') ? 'software' : 'texts');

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
  // Analytics: item id + media type only, never title/creator/user data.
  // Fires only once the item actually renders (not on not-found or
  // Safe Mode-removed states above).
  try { trackEvent('item_view', { item_id: item.identifier || id, item_type: item.mediatype || 'unknown' }); } catch { /* analytics never blocks the page */ }
  const meta = mediaTypeMeta(item.mediatype);
  // Google-detectable / review-snippet-eligible types only:
  // Movie (not bare VideoObject here — the watch page carries
  // that), Audiobook/MusicRecording (not AudioObject, which
  // detects as "No items"), Book, ImageObject, SoftwareApplication.
  const schemaType = item.mediatype === 'movies' ? 'Movie'
    : item.mediatype === 'etree' ? 'MusicRecording'
    : item.mediatype === 'audio' ? 'Audiobook'
    : item.mediatype === 'image' ? 'ImageObject'
    : item.mediatype === 'software' ? 'SoftwareApplication'
    : 'Book';
  const cleanIsbn = String(item.isbn || '').replace(/[^0-9Xx]/g, '').toUpperCase();
  const isbn = (cleanIsbn.length === 10 || cleanIsbn.length === 13) ? cleanIsbn : '';
  const osSubject = (item.subjects || []).find((t) =>
    /ms-dos|windows|macintosh|apple|commodore|amiga|linux|android/i.test(t));
  // Typed canonical (software -> /software/:id, data/collection/web ->
  // /item/:id): /item/:id stays a working alias for every type, but the
  // canonical tag, og:url, JSON-LD url and share/copy links all point at
  // the one typed URL Google indexes.
  const canonicalPath = getItemRoute(item);
  const canonicalUrl = window.location.protocol.startsWith('http')
    ? `${window.location.origin}${canonicalPath}`
    : window.location.href;

  updatePageSeo({
    title: `${item.title} — ${item.creator}`,
    description: item.description || `${item.title} by ${item.creator} on LibraVault Open Archive.`,
    image: item.thumbnail,
    type: 'article',
    canonicalPath,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': schemaType,
      '@id': `${canonicalUrl}#item`,
      name: item.title,
      ...(schemaType === 'MusicRecording'
        ? { byArtist: { '@type': 'Person', name: item.creator } }
        : schemaType === 'Movie'
          ? { director: { '@type': 'Person', name: item.creator } }
          : schemaType === 'SoftwareApplication' || schemaType === 'ImageObject'
            ? { creator: { '@type': 'Person', name: item.creator } }
            : { author: { '@type': 'Person', name: item.creator } }),
      datePublished: item.year || undefined,
      description: item.description?.slice(0, 500) || undefined,
      image: item.thumbnail,
      url: canonicalUrl,
      sameAs: getArchiveDetailsUrl(item.identifier),
      ...(item.publisher && (schemaType === 'Book' || schemaType === 'Audiobook')
        ? { publisher: { '@type': 'Organization', name: item.publisher } } : {}),
      // Book: real ISBN/pages only; workExample edition only when
      // an ISBN really exists (Google's Book-actions edition
      // requires isbn + bookFormat + potentialAction).
      ...(schemaType === 'Book' && isbn ? {
        isbn,
        bookFormat: 'https://schema.org/EBook',
        workExample: {
          '@type': 'Book',
          '@id': `${canonicalUrl}#edition`,
          isbn,
          bookFormat: 'https://schema.org/EBook',
          ...(item.language ? { inLanguage: item.language } : {}),
          ...(item.year ? { datePublished: item.year } : {}),
          potentialAction: {
            '@type': 'ReadAction',
            target: {
              '@type': 'EntryPoint',
              urlTemplate: `${canonicalUrl.replace(/\/book\//, '/read/')}`
            }
          }
        }
      } : {}),
      ...(schemaType === 'Book' && item.pages > 0
        ? { numberOfPages: item.pages } : {}),
      ...(schemaType === 'Audiobook'
        ? { bookFormat: 'https://schema.org/AudiobookFormat',
            ...(isbn ? { isbn } : {}) } : {}),
      // SoftwareApplication: offers.price is required by Google's
      // software-app rich result; the download is genuinely free.
      ...(schemaType === 'SoftwareApplication' ? {
        ...(osSubject ? { operatingSystem: osSubject } : {}),
        // Only a category the subjects actually support — no guess.
        ...((item.subjects || []).some((t) => /\bgames?\b/i.test(t))
          ? { applicationCategory: 'GameApplication' }
          : (item.subjects || []).some((t) => /education|educational/i.test(t))
            ? { applicationCategory: 'EducationalApplication' } : {}),
        offers: {
          '@type': 'Offer', price: 0, priceCurrency: 'USD',
          availability: 'https://schema.org/InStock', url: canonicalUrl
        }
      } : {}),
      ...(schemaType === 'ImageObject'
        ? { contentUrl: item.thumbnail, thumbnailUrl: item.thumbnail,
            creditText: item.creator } : {}),
      ...reviewJsonLd(item.reviews)
    }
  });

  // --- Files format filter (user order 2026-12-19) ---
  // The Files section shows only usable formats for this media type
  // (book: PDF/EPUB/MOBI/TXT/DJVU/CBZ/DOC/RTF/FB2…; video/audio/
  // image/software likewise). Metadata/junk files are hidden behind
  // a small collapsed "Show all files" toggle, and an item with no
  // usable format gets a clear notice + similar works — never a
  // junk-list fallback. See utils/fileFormatFilter.js.
  const allVariants = item.groupedFiles.flatMap((g) => g.variants.map((v) => ({ ...v, group: g.displayName, category: g.category })));
  const classifiedFiles = classifyItemFiles(item.mediatype, allVariants);
  const mainFiles = classifiedFiles.kind === 'book'
    ? sortBookFiles(classifiedFiles.main)
    : classifiedFiles.main;
  const otherFiles = classifiedFiles.other;

  // Best direct-download file = first usable-format file (book list
  // is PDF-first; audio/video keep chapter/episode order; software
  // prefers an installable/archive file over a stray .cue/.bin).
  // No usable file -> null, so the Download tile / software CTA fall
  // back to Archive.org details instead of handing the visitor a
  // metadata junk file.
  const SOFTWARE_PICK_PRIORITY = ['exe', 'apk', 'dmg', 'msi', 'pkg', 'deb', 'rpm', 'iso', 'zip', '7z', 'rar', 'tar.gz', 'tgz', 'tar', 'gz'];
  const bestDownloadFile = classifiedFiles.kind === 'software' && mainFiles.length
    ? [...mainFiles].sort((a, b) => {
        const pa = SOFTWARE_PICK_PRIORITY.indexOf(fileExtension(a.name));
        const pb = SOFTWARE_PICK_PRIORITY.indexOf(fileExtension(b.name));
        const rankA = pa === -1 ? SOFTWARE_PICK_PRIORITY.length : pa;
        const rankB = pb === -1 ? SOFTWARE_PICK_PRIORITY.length : pb;
        return rankA !== rankB ? rankA - rankB : (b.size || 0) - (a.size || 0);
      })[0]
    : (mainFiles[0] || null);

  // Determine Primary CTA route
  const encId = encodeURIComponent(item.identifier);
  let primaryHref = `/read/${encId}`;
  let primaryLabel = 'Read Book';
  let primaryIcon = 'books';
  let primaryAttrs = 'data-nav';

  if (item.mediatype === 'movies' || (item.videos.length && !item.documents.length && item.mediatype !== 'texts' && item.mediatype !== 'software')) {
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
  } else if (item.mediatype !== 'texts') {
    // Software (and data/collection/web): there is no reader — the primary
    // action is downloading the program/file itself, via the same waiting
    // page as every other download button. No file -> Archive.org details,
    // never a dead end and never a misleading 'Read Book'.
    primaryLabel = 'Download';
    primaryIcon = 'download';
    primaryHref = bestDownloadFile?.url || getArchiveDetailsUrl(item.identifier);
    primaryAttrs = bestDownloadFile
      ? `target="_blank" rel="noopener noreferrer" download data-download-wait data-dl-name="${escapeHtml(bestDownloadFile.name || '')}" data-dl-size="${bestDownloadFile.size || ''}"`
      : 'target="_blank" rel="noopener noreferrer"';
  }

  const buyUrl = amazonBuyUrl(item);
  let isSaved = libraryStore.isBookmarked(item.identifier);
  let menuOpen = false;


  // --- About: never show junk descriptions ("book", "pdf"...) ---
  const JUNK = new Set(['book','books','pdf','ebook','e-book','epub','text','texts','archive','internet archive','opensource','community','download','free','read online']);
  const cleanSubjects = (item.subjects || []).filter((x) => {
    const v = String(x).trim().toLowerCase();
    return v.length >= 3 && !JUNK.has(v) && !v.startsWith('fav-');
  });
  // Internal taxonomy links (About chips below): real Archive
  // collections only — fav-* shelves and infrastructure collections
  // are not browse destinations. Uploader comes from metadata.
  const JUNK_COLLECTIONS = new Set(['opensource', 'community', 'additional_collections', 'deemphasize', 'loggedin', 'no-preview', 'stream_only']);
  const cleanCollections = [...new Map((item.collections || [])
    .map((x) => String(x).trim())
    .filter((v) => v.length >= 3 && !v.toLowerCase().startsWith('fav-') && !JUNK_COLLECTIONS.has(v.toLowerCase()))
    .map((v) => [v.toLowerCase(), v])).values()];
  const uploaderName = String(item.uploader || '').trim();
  const desc = String(item.description || '').trim();
  const descIsJunk = desc.length < 40 || JUNK.has(desc.toLowerCase()) || desc.split(/\s+/).length < 5;
  const aboutText = descIsJunk
    ? `${item.title}${item.creator && item.creator !== 'Internet Archive' ? ` by ${item.creator}` : ''}${item.year ? ` (${item.year})` : ''} — preserved in the Internet Archive${item.language ? `, language: ${item.language}` : ''}.${cleanSubjects.length ? ` Topics: ${cleanSubjects.slice(0, 5).join(', ')}.` : ''} ${item.mediatype === 'texts' ? 'Read it in the browser or download a format below.' : 'Download a format below.'}`
    : desc;

  // --- Files section labels per media type (BN + EN, site style;
  // the i18n dictionary is owned by another specialist, so these
  // strings stay inline like the rest of this page) ---
  const FILES_UI = {
    book: {
      countLabel: 'readable format',
      noticeTitle: 'এই বইটিতে পড়ার মতো কোনো file নেই',
      noticeBody: 'No readable file (PDF, EPUB, MOBI, TXT…) is available for this item in the Internet Archive. নিচে একই ধরনের বই দেখুন — similar books below may have a copy you can read.',
      browseHref: '/books', browseLabel: 'Browse Books'
    },
    video: {
      countLabel: 'video format',
      noticeTitle: 'এই item-এ দেখার মতো কোনো video file নেই',
      noticeBody: 'No video file (MP4, MKV, WebM…) is available for this item in the Internet Archive. নিচে একই ধরনের video দেখুন — similar videos below may be watchable.',
      browseHref: '/video', browseLabel: 'Browse Cinema'
    },
    audio: {
      countLabel: 'audio format',
      noticeTitle: 'এই item-এ শোনার মতো কোনো audio file নেই',
      noticeBody: 'No audio file (MP3, M4A, OGG…) is available for this item in the Internet Archive. নিচে একই ধরনের audio দেখুন — similar audio below may be listenable.',
      browseHref: '/audio', browseLabel: 'Browse Audio'
    },
    image: {
      countLabel: 'image format',
      noticeTitle: 'এই item-এ দেখার মতো কোনো image file নেই',
      noticeBody: 'No image file (JPG, PNG, WebP…) is available for this item in the Internet Archive. নিচে একই ধরনের ছবি দেখুন — similar images below may be viewable.',
      browseHref: '/images', browseLabel: 'Browse Images'
    },
    software: {
      countLabel: 'software file',
      noticeTitle: 'এই item-এ download করার মতো কোনো software file নেই',
      noticeBody: 'No software file (ZIP, EXE, APK, ISO…) is available for this item in the Internet Archive. নিচে একই ধরনের software দেখুন — similar software below may be downloadable.',
      browseHref: '/software', browseLabel: 'Browse Software'
    },
    unknown: {
      countLabel: 'file',
      noticeTitle: 'এই item-এ download করার মতো কোনো file নেই',
      noticeBody: 'No downloadable file is available for this item in the Internet Archive. নিচে একই ধরনের কাজ দেখুন — similar works below may have what you need.',
      browseHref: '/', browseLabel: 'Explore LibraVault'
    }
  };
  const filesUi = FILES_UI[classifiedFiles.kind] || FILES_UI.unknown;
  const MAIN_FILES_FIRST = 12;
  const OTHER_FILES_FIRST = 60;
  let mainFilesShown = Math.min(MAIN_FILES_FIRST, mainFiles.length);
  let otherFilesShown = Math.min(OTHER_FILES_FIRST, otherFiles.length);

  const FMT_LABEL_OVERRIDES = { txt: 'TXT', text: 'TXT', djvu: 'DJVU', djv: 'DJVU', 'fb2.zip': 'FB2' };
  const fmtOf = (v) => {
    const ext = fileExtension(v.name);
    if (FMT_LABEL_OVERRIDES[ext]) return FMT_LABEL_OVERRIDES[ext];
    const clean = getCleanFormatLabel(v) || '';
    // Short quality labels (64K MP3, VBR MP3, 512K MP4…) stay;
    // long Archive format names ("Text PDF") give way to the ext.
    if (clean && clean.length <= 10 && !/^(File|Document|Audio|Video|Image)$/.test(clean)) return clean.toUpperCase();
    return (ext || clean || 'File').toUpperCase();
  };
  // Card display name is cleaned for reading (underscores/%20/
  // symbols removed, sensible capitalisation) with format badge +
  // size shown separately. DISPLAY ONLY: href and data-dl-name
  // keep the original filename byte-for-byte so the download,
  // /dl/ proxy and waiting-page URL never break; the tooltip
  // (title) shows the original filename for power users.
  // Per-format icon from the existing icon system (format.js):
  // book/audio/video/image/software glyphs, document/archive
  // fallbacks for text and compressed formats.
  const fmtIconOf = (v) => {
    const ext = fileExtension(v.name);
    if (['pdf', 'epub', 'mobi', 'azw', 'azw3', 'azw4', 'kfx', 'prc', 'djvu', 'djv', 'fb2'].includes(ext)) return 'books';
    if (['cbz', 'cbr', 'cb7', 'cbt'].includes(ext)) return 'images';
    if (['txt', 'text', 'doc', 'docx', 'rtf'].includes(ext)) return 'files';
    if (['mp3', 'm4a', 'm4b', 'm4p', 'ogg', 'oga', 'opus', 'flac', 'wav', 'wave', 'aac', 'wma', 'aiff', 'aif', 'mid', 'midi', 'amr', 'ape', 'shn', 'ra', 'ram'].includes(ext)) return 'audio';
    if (['mp4', 'm4v', 'mkv', 'webm', 'avi', 'mov', 'ogv', 'mpg', 'mpeg', 'mp2', 'mpe', 'wmv', 'asf', 'flv', 'f4v', '3gp', '3g2', 'ts', 'mts', 'm2ts', 'vob', 'divx', 'rm', 'rmvb', 'swf', 'mxf', 'qt'].includes(ext)) return 'video';
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'tif', 'tiff', 'bmp', 'svg', 'jp2', 'j2k', 'ico', 'avif', 'heic', 'heif'].includes(ext)) return 'images';
    if (['exe', 'apk', 'dmg', 'msi', 'pkg', 'deb', 'rpm', 'iso', 'img', 'appimage', 'bin', 'run', 'jar', 'com'].includes(ext)) return 'software';
    if (['zip', '7z', 'rar', 'tar', 'gz', 'tgz', 'bz2', 'xz', 'zst', 'tar.gz', 'tar.bz2', 'tar.xz', 'tar.zst', 'cab', 'sit', 'sitx'].includes(ext)) return 'files';
    // Extensionless/odd names: fall back to the item's media kind.
    return { book: 'books', video: 'video', audio: 'audio', image: 'images', software: 'software' }[classifiedFiles.kind] || 'files';
  };
  const fileCard = (v) => {
    const fmt = fmtOf(v);
    const baseName = String(v.name || '').split('/').pop();
    const displayName = cleanFileDisplayName(v.name) || baseName;
    return `
    <a class="dl-card" href="${escapeHtml(v.url)}" target="_blank" rel="noopener noreferrer" download data-download-wait data-dl-name="${escapeHtml(v.name || '')}" data-dl-size="${v.size || ''}" aria-label="Download ${escapeHtml(displayName)}" title="${escapeHtml(baseName)}">
      <span class="dl-fmt">${icon(fmtIconOf(v), 20)}<span>${escapeHtml(fmt)}</span></span>
      <span class="dl-meta"><strong>${escapeHtml(displayName)}</strong><small>${v.size ? formatBytes(v.size) : 'Direct download'}</small></span>
      <span class="dl-btn" aria-hidden="true">${icon('download', 20)}</span>
    </a>`;
  };
  const techRow = (v) => {
    const baseName = String(v.name || v.group || '').split('/').pop();
    const ext = fileExtension(v.name);
    const displayName = cleanFileDisplayName(v.name) || baseName;
    return `
    <a class="tech-row" href="${escapeHtml(v.url)}" target="_blank" rel="noopener noreferrer" download data-download-wait data-dl-name="${escapeHtml(v.name || v.group || '')}" data-dl-size="${v.size || ''}" title="${escapeHtml(baseName)}">
      <span class="text-truncate">${escapeHtml(displayName)}${ext ? ` <span style="color:var(--text-muted)">(${escapeHtml(ext.toUpperCase())})</span>` : ''}</span>
      <span class="mono-tabular">${v.size ? formatBytes(v.size) : ''} ${icon('download', 13)}</span>
    </a>`;
  };

  root.innerHTML = `
    <section class="detail-hero fade-in-up">
      <!-- Main cover loads FIRST: backdrop + cover img share the
           archive.org cover URL, both set immediately in markup
           (server preloads the same URL on direct load). The
           gradient + initials placeholder paints instantly behind
           it in the reserved aspect-ratio box — no CLS. -->
      <div class="hero-backdrop cover-lazy-backdrop" style="background-image:url(&quot;${escapeHtml(item.thumbnail)}&quot;)"></div>
      <div class="hero-scrim"></div>

      <div class="detail-cover-box cover-lazy-box">
        <div class="cover-placeholder" aria-hidden="true">
          <span class="cover-placeholder-initials">${escapeHtml(getInitials(item.creator && item.creator !== 'Internet Archive' ? item.creator : item.title))}</span>
          <span class="cover-placeholder-title">${escapeHtml(item.title)}</span>
        </div>
        <img
          class="cover-lazy-img"
          src="${escapeHtml(item.thumbnail)}"
          alt="${escapeHtml(item.title)}"
          width="300" height="400"
          loading="eager" decoding="async" fetchpriority="high"
          data-fallback-id="${escapeHtml(item.identifier)}"
          data-fallback-title="${escapeHtml(item.title)}"
          data-fallback-creator="${escapeHtml(item.creator)}"
          data-fallback-type="${escapeHtml(item.mediatype)}"
          style="object-fit:${['texts','image','software'].includes(String(item.mediatype || '').toLowerCase()) ? 'contain' : 'cover'};object-position:center"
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
          ${item.language ? (() => { const langCode = String(item.language).trim().toLowerCase().split(/[^a-z]+/)[0]; return /^[a-z]{2,3}$/.test(langCode) ? `<a href="/language/${langCode}" class="chip-pill" data-nav style="min-height:32px;font-size:0.76rem;text-decoration:none" title="Browse more works in this language">Lang: ${escapeHtml(item.language)}</a>` : `<span class="chip-pill" style="min-height:32px;font-size:0.76rem">Lang: ${escapeHtml(item.language)}</span>`; })() : ''}
          <span class="chip-pill mono-tabular" id="detail-downloads-chip" style="min-height:32px;font-size:0.76rem;display:inline-flex;visibility:${Number(item.downloads) > 0 ? 'visible' : 'hidden'};align-items:center;gap:5px" title="${Number(item.downloads) > 0 ? `${Number(item.downloads).toLocaleString()} downloads on archive.org` : ''}">${icon('download', 13)}<span id="detail-downloads-count">${Number(item.downloads) > 0 ? `${formatCount(item.downloads)} downloads` : '000K downloads'}</span></span>
          ${/^\d{3,4}$/.test(String(item.year || '').trim()) ? `<a href="/year/${String(item.year).trim()}" class="chip-pill mono-tabular" data-nav style="min-height:32px;font-size:0.76rem;text-decoration:none" title="Browse more works from ${escapeHtml(String(item.year).trim())}">Year: ${escapeHtml(String(item.year).trim())}</a>` : ''}
          ${item.publisher && String(item.publisher).trim().length >= 2 && String(item.publisher).trim().length <= 100 ? `<a href="/publisher/${encodeURIComponent(String(item.publisher).trim())}" class="chip-pill" data-nav style="min-height:32px;font-size:0.76rem;text-decoration:none;max-width:min(320px,80vw);overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="Browse more from this publisher">Publisher: ${escapeHtml(String(item.publisher).trim())}</a>` : ''}
          ${item.runtime ? `<span class="chip-pill mono-tabular" style="min-height:32px;font-size:0.76rem">${escapeHtml(item.runtime)}</span>` : ''}
          ${item.groupedFiles.length ? `<span class="chip-pill mono-tabular" style="min-height:32px;font-size:0.76rem">${item.groupedFiles.length} grouped files</span>` : ''}
          ${(() => { const rs = peekCombinedSummary(item); return rs.count ? `<button type="button" class="chip-pill mono-tabular" id="detail-rating-chip" style="min-height:32px;font-size:0.76rem;cursor:pointer" aria-label="Rating ${rs.average.toFixed(1)} from ${rs.count} reviews — jump to reviews">★ ${rs.average.toFixed(1)} (${rs.count})</button>` : ''; })()}
        </div>

        <div class="detail-primary-row">
          <a href="${escapeHtml(primaryHref)}" class="btn-gold" ${primaryAttrs}>${icon(primaryIcon, 19)} ${primaryLabel}</a>
          ${item.audios.length && primaryHref !== `/audio/${encId}` ? `<a href="/audio/${encId}" class="btn-glass" data-nav>${icon('audio', 18)} Audio Edition</a>` : ''}
          ${item.videos.length && primaryHref !== `/watch/${encId}` ? `<a href="/watch/${encId}" class="btn-glass" data-nav>${icon('video', 18)} Watch Stream</a>` : ''}
          ${buyUrl ? `<a href="${escapeHtml(buyUrl)}" class="btn-glass" target="_blank" rel="sponsored noopener noreferrer" aria-label="Buy on Amazon (opens in a new tab)">${icon('external', 18)} Buy on Amazon</a>` : ''}
        </div>
        ${buyUrl ? `<p class="detail-affiliate-note" style="margin:-6px 0 0;font-size:0.74rem;line-height:1.5;color:var(--text-muted)">Affiliate link — LibraVault may earn a small commission on qualifying Amazon purchases, at no extra cost to you.</p>` : ''}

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

    <!-- Similar Works (user order 2026-12-19): immediately after the
         main info / download hero, before About/Files/Reviews, so it
         is seen without scrolling to the page bottom. Full-width
         swipeable shelf rail (existing .shelf-rail); hidden by the
         loader below when no related work renders. -->
    <section id="detail-similar-section" class="detail-similar" aria-label="Similar Works">
      <div class="section-head">
        <div>
          <div class="section-eyebrow">Continue Discovering</div>
          <h2 class="section-title">Similar Works</h2>
        </div>
      </div>
      <div id="detail-similar-rail" class="shelf-rail">${renderSkeletonCards(6, item.mediatype)}</div>
    </section>

    <section class="surface-card detail-about-card">
      <h3>About This Work</h3>
      <p id="detail-about-text" style="margin:0;color:var(--text-secondary);white-space:pre-line;line-height:1.7">${escapeHtml(aboutText)}</p>
      ${cleanSubjects.length ? `
        <div class="pill-strip" style="margin-top:16px" aria-label="Tags">
          ${cleanSubjects.slice(0, 12).map((s) => `
            <a href="/tag/${encodeURIComponent(s)}" class="chip-pill" style="font-size:0.78rem" data-nav>#${escapeHtml(s)}</a>
          `).join('')}
        </div>
      ` : ''}
      ${cleanCollections.length ? `
        <div class="pill-strip" style="margin-top:10px" aria-label="Archive collections">
          <span style="font-size:0.72rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.07em;align-self:center">Collections</span>
          ${cleanCollections.slice(0, 8).map((c) => `
            <a href="/archive-collection/${encodeURIComponent(c)}" class="chip-pill" style="font-size:0.78rem" data-nav>${icon('files', 13)} ${escapeHtml(c)}</a>
          `).join('')}
        </div>
      ` : ''}
      ${uploaderName.length >= 3 ? `
        <div class="pill-strip" style="margin-top:10px" aria-label="Uploader">
          <span style="font-size:0.72rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.07em;align-self:center">Uploaded by</span>
          <a href="/uploader/${encodeURIComponent(uploaderName)}" class="chip-pill" style="font-size:0.78rem" data-nav>${icon('users', 13)} ${escapeHtml(uploaderName)}</a>
        </div>
      ` : ''}
    </section>

    <section class="surface-card" id="detail-files-section">
      <style>
        /* Desktop (>1024px): 2 columns. Tablet + mobile: 1 column
           (user order 2026-12-19 — tablet must not get the big
           2-column layout either). */
        .dl-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
        @media (min-width:1025px){.dl-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
        .dl-card{display:flex;align-items:center;gap:12px;min-height:72px;box-sizing:border-box;padding:12px 14px;border:1px solid var(--card-border);border-radius:16px;background:var(--surface-2,transparent);text-decoration:none;color:inherit;transition:transform .15s,border-color .15s}
        .dl-card:hover{transform:translateY(-2px);border-color:var(--brand-gold)}
        .dl-fmt{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;flex:0 0 auto;min-width:58px;padding:8px 6px;border:1px solid var(--brand-gold);border-radius:12px;color:var(--brand-gold);font-weight:800;font-size:.64rem;letter-spacing:.05em;text-align:center;white-space:nowrap}
        .dl-meta{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
        .dl-meta small{color:var(--text-muted)}
        /* Icon-only download button, 44px tap target; the card's
           aria-label carries "Download <clean name>". */
        .dl-btn{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;width:44px;height:44px;border-radius:50%;border:1px solid var(--brand-gold);color:var(--brand-gold)}
        .dl-card:hover .dl-btn{background:var(--brand-gold);color:var(--on-gold,#1a1405)}
        /* Copy-link icon (injected by app.js) stays beside the card;
           enlarge its tap target to 44px in this section. */
        .copy-dl-wrap:has(> .dl-card) > .dl-card{padding-right:64px}
        .copy-dl-wrap:has(> .dl-card) > .copy-dl-btn{top:50%;right:8px;transform:translateY(-50%);width:44px;height:44px}
        .copy-dl-wrap:has(> .dl-card) > .copy-dl-btn:hover{transform:translateY(-50%) scale(1.06)}
        .copy-dl-wrap:has(> .tech-row) > .copy-dl-btn{width:44px;height:44px}
        .tech-list[hidden]{display:none!important}.tech-list{display:flex;flex-direction:column;gap:6px;margin-top:10px}
        .tech-row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px;box-sizing:border-box;padding:9px 12px;border-radius:10px;background:var(--surface-2,transparent);color:var(--text-secondary);font-size:.82rem;text-decoration:none}
        .tech-row:hover{color:var(--brand-gold)}
        .dl-meta strong{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.3;overflow-wrap:anywhere}
        .dl-meta small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .tech-row .mono-tabular{flex-shrink:0;white-space:nowrap}
        .files-notice{border:1px solid var(--card-border);border-left:4px solid var(--brand-gold);border-radius:16px;background:var(--surface-2,transparent);padding:18px}
        .files-notice h4{margin:0 0 8px;font-size:1.02rem;line-height:1.45;overflow-wrap:anywhere}
        .files-notice p{margin:0 0 14px;color:var(--text-secondary);font-size:.9rem;line-height:1.65;overflow-wrap:anywhere}
        .files-notice-actions{display:flex;gap:10px;flex-wrap:wrap}
        .files-notice-actions .btn-gold,.files-notice-actions .btn-glass{min-height:44px;display:inline-flex;align-items:center;gap:7px;padding:0 18px;text-decoration:none}
        .files-toggle-row{margin-top:14px;display:flex;gap:10px;flex-wrap:wrap;align-items:center}
        .files-toggle{font-size:.8rem;color:var(--text-muted);min-height:38px;padding:6px 14px}
        .files-toggle:hover{color:var(--brand-gold)}
        html[data-theme="light"] .dl-card:hover .dl-btn{color:#fff}
        @media (max-width:430px){
          .dl-card{gap:10px;padding:10px 12px}
          .dl-fmt{min-width:50px;padding:7px 4px}
        }
      </style>
      <h3>
        <span>Files &amp; Direct Downloads</span>
        <span class="mono-tabular" style="font-size:0.76rem;color:var(--text-muted);white-space:nowrap">${mainFiles.length} ${filesUi.countLabel}${mainFiles.length === 1 ? '' : 's'}</span>
      </h3>
      ${mainFiles.length ? `
        <div class="dl-grid" id="main-files-grid">${mainFiles.slice(0, mainFilesShown).map(fileCard).join('')}</div>
        ${mainFiles.length > mainFilesShown ? `
          <div class="files-toggle-row">
            <button type="button" class="btn-glass files-toggle" id="show-more-main-files">
              আরো দেখো / Show more files (${mainFiles.length - mainFilesShown} more) ▾
            </button>
          </div>
        ` : ''}
      ` : `
        <div class="files-notice" role="status">
          <h4>${escapeHtml(filesUi.noticeTitle)}</h4>
          <p>${escapeHtml(filesUi.noticeBody)}</p>
          <div class="files-notice-actions">
            <button type="button" class="btn-gold" id="files-notice-similar-btn">${icon('books', 17)} Similar Works / একই ধরনের কাজ</button>
            <a href="${filesUi.browseHref}" class="btn-glass" data-nav>${escapeHtml(filesUi.browseLabel)}</a>
            <a href="${getArchiveDetailsUrl(item.identifier)}" class="btn-glass" target="_blank" rel="noopener noreferrer">${icon('external', 16)} View on Archive.org</a>
          </div>
        </div>
      `}
      ${otherFiles.length ? `
        <div class="files-toggle-row">
          <button type="button" class="btn-glass files-toggle" id="toggle-all-files" aria-expanded="false" aria-controls="all-files-list">
            সব file দেখো / Show all files (${otherFiles.length} more) ▾
          </button>
        </div>
        <div class="tech-list" id="all-files-list" hidden>
          ${otherFiles.slice(0, otherFilesShown).map(techRow).join('')}
          ${otherFiles.length > otherFilesShown ? `
            <button type="button" class="btn-glass files-toggle" id="show-more-other-files" style="align-self:flex-start">
              আরো দেখো / Show more (${otherFiles.length - otherFilesShown} more) ▾
            </button>
          ` : ''}
        </div>
      ` : ''}
    </section>

    ${reviewsSectionHtml(item)}

  `;

  const cancelEagerCover = bindEagerMainCover(root);
  bindImageFallbacks(root);
  // Downloads chip: metadata usually omits the count, so fill it from
  // advancedsearch (identifier lookup). Stays hidden if no data / error.
  if (!(Number(item.downloads) > 0)) {
    (async () => {
      try {
        const res = await searchArchive({
          query: `identifier:("${sanitizeSolrClause(item.identifier)}")`,
          rows: 1,
          page: 1
        });
        const doc = res.docs.find((d) => d.identifier === item.identifier) || res.docs[0];
        const chip = root.querySelector('#detail-downloads-chip');
        if (chip && Number(doc?.downloads) > 0) {
          chip.title = `${Number(doc.downloads).toLocaleString()} downloads on archive.org`;
          chip.querySelector('#detail-downloads-count').textContent = `${formatCount(doc.downloads)} downloads`;
          chip.style.visibility = 'visible';
        }
      } catch { /* chip stays hidden */ }
    })();
  }
  // Non-English UI: auto-translate the real description (title stays
  // original for SEO). Junk/synthesised About text is not translated.
  const cleanupDescTranslate = descIsJunk ? () => {} : bindDescriptionTranslate(root, {
    selector: '#detail-about-text',
    identifier: item.identifier,
    text: desc
  });
  const cleanupReviews = bindReviewsSection(root, item);
  bindItemCollectionActions(root, item);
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
  root.querySelector('#tile-share-btn')?.addEventListener('click', () => shareItem({ title: item.title, url: canonicalUrl }));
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
      else if (action === 'share') shareItem({ title: item.title, url: canonicalUrl });
      else if (action === 'copy') {
        try {
          await navigator.clipboard.writeText(canonicalUrl);
          showToast('Page link copied');
        } catch { showToast('Copy unavailable'); }
      } else if (action === 'cite') openCitationModal(item);
    });
  });

  // Files section: show-more for long main lists (chapters/pages),
  // discreet collapsed "Show all files" for everything the format
  // filter hid, and the no-usable-format notice's Similar jump.
  // Cards/rows appended here keep working download + copy-link via
  // the global delegation/MutationObserver in app.js.
  root.querySelector('#show-more-main-files')?.addEventListener('click', (e) => {
    const grid = root.querySelector('#main-files-grid');
    if (!grid) return;
    const next = Math.min(mainFilesShown + 24, mainFiles.length);
    grid.insertAdjacentHTML('beforeend', mainFiles.slice(mainFilesShown, next).map(fileCard).join(''));
    mainFilesShown = next;
    if (mainFilesShown >= mainFiles.length) e.currentTarget.closest('.files-toggle-row')?.remove();
    else e.currentTarget.textContent = `আরো দেখো / Show more files (${mainFiles.length - mainFilesShown} more) ▾`;
  });
  root.querySelector('#toggle-all-files')?.addEventListener('click', (e) => {
    const list = root.querySelector('#all-files-list');
    if (!list) return;
    const open = list.hidden;
    list.hidden = !open;
    e.currentTarget.setAttribute('aria-expanded', String(open));
    e.currentTarget.textContent = open
      ? 'সব file লুকাও / Hide extra files ▴'
      : `সব file দেখো / Show all files (${otherFiles.length} more) ▾`;
  });
  root.querySelector('#show-more-other-files')?.addEventListener('click', (e) => {
    const next = Math.min(otherFilesShown + 200, otherFiles.length);
    e.currentTarget.insertAdjacentHTML('beforebegin', otherFiles.slice(otherFilesShown, next).map(techRow).join(''));
    otherFilesShown = next;
    if (otherFilesShown >= otherFiles.length) e.currentTarget.remove();
    else e.currentTarget.textContent = `আরো দেখো / Show more (${otherFiles.length - otherFilesShown} more) ▾`;
  });
  root.querySelector('#files-notice-similar-btn')?.addEventListener('click', () => {
    root.querySelector('#detail-similar-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // Load Similar Works asynchronously. Empty result, every card
  // filtered out (e.g. adult hide mode), or a failed request hides
  // the whole section — no empty gap, no forever-skeleton, and the
  // no-usable-format notice's Similar jump button hides with it so
  // it can never scroll to a hidden dead end (Browse/Archive.org
  // actions in that notice remain).
  const hideSimilarSection = () => {
    // Inline display:none, not just [hidden]: the notice button's
    // .btn-gold display:inline-flex would override the UA [hidden]
    // rule and leave a visible dead-end button (caught in harness).
    const section = root.querySelector('#detail-similar-section');
    if (section) { section.hidden = true; section.style.display = 'none'; }
    const jumpBtn = root.querySelector('#files-notice-similar-btn');
    if (jumpBtn) { jumpBtn.hidden = true; jumpBtn.style.display = 'none'; }
  };
  getRelatedItems(item, { mediatype: item.mediatype, limit: 10 }).then((related) => {
    const rail = root.querySelector('#detail-similar-rail');
    if (!rail) return;
    const cardsHtml = (Array.isArray(related) ? related : [])
      .map((d) => renderMediaCard(d)).join('');
    if (!cardsHtml.trim()) { hideSimilarSection(); return; }
    rail.innerHTML = cardsHtml;
    bindImageFallbacks(rail);
  }).catch(hideSimilarSection);

  return () => {
    cancelEagerCover();
    cleanupReviews?.();
    cleanupDescTranslate();
    document.removeEventListener('click', onDocClick);
  };
}
