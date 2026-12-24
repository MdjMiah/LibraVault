/**
 * Flagship YouTube-Style Cinema Video Watch Page (/watch/:identifier)
 * - Always defaults to Fit (object-contain) on load; toggle Fit/Fill/Stretch
 * - Live 24x14 Canvas Ambient Top-Edge Glow (auto-skips black letterbox bars, cover fallback)
 * - Unified In-Player Settings Overlay (Quality + Speed, timestamp-preserving switch)
 * - Media Session API lock-screen & OS media controls
 * - Conditional Multi-Episode Playlist (NEVER shown for same-video quality variants!)
 * - 4-Tier Up Next Discovery + 5-Second Auto-Play Next Countdown
 */
import { getItemMetadata, getRelatedItems, getArchiveDetailsUrl } from '../services/archiveApi.js?v=20261224a';
import {
  getVideoQualityLabel,
  getShortQualityTag,
  getCleanFormatLabel,
  isBrowserPlayableVideo
} from '../utils/fileGrouper.js?v=20261224a';
import { libraryStore } from '../store/libraryStore.js?v=20261224a';
import { audioEngine } from '../components/audioEngine.js?v=20261224a';
import {
  escapeHtml,
  formatTimecode,
  formatCount,
  getInitials,
  limitCreatorName,
  deterministicFollowerCount,
  icon,
  cleanSubjectTags
} from '../utils/format.js?v=20261224a';
import { updatePageSeo, reviewJsonLd, isoDurationFromSeconds, siteOrigin } from '../utils/seo.js?v=20261224a';
import { openCitationModal, shareItem, showToast } from '../components/ui.js?v=20261224a';
import { bindDescriptionTranslate } from '../components/descriptionTranslate.js?v=20261224a';
import { watchSkeletonHtml } from './itemSkeleton.js?v=20261224a';
import { trackEvent } from '../services/analytics.js?v=20261224a';
import { taxonomySlug } from '../services/slug.js?v=20261224a';

const SPEEDS = [0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0];
const ASPECTS = [
  { id: 'fit', label: 'Fit', cls: '' },
  { id: 'fill', label: 'Fill', cls: 'aspect-fill' },
  { id: 'stretch', label: 'Stretch', cls: 'aspect-stretch' }
];


export async function renderVideoWatchPage({ root, params, query, navigate }) {
  const id = params.id;
  // Pause persistent background audio if user starts watching video
  try {
    if (audioEngine.getSnapshot().isPlaying) audioEngine.togglePlay();
  } catch {}

  root.classList?.remove('full-bleed');
  root.innerHTML = watchSkeletonHtml();

  let item;
  try {
    item = await getItemMetadata(id);
  } catch (err) {
    root.innerHTML = `
      <div class="empty-state">
        <h3>Video unavailable</h3>
        <p>${escapeHtml(err.message || 'Could not load video metadata from archive.org.')}</p>
        <a href="/video" class="btn-gold" data-nav>Browse Cinema Vault</a>
      </div>
    `;
    return;
  }

  // Group logical video episodes (same-video quality variants already merged!)
  const groupedVideos = (item.videos || [])
    .map((g) => {
      const playable = g.variants.filter(isBrowserPlayableVideo);
      return {
        ...g,
        variants: playable.length ? playable : g.variants,
        defaultFile: (playable.length ? playable : g.variants)[0]
      };
    })
    .filter((g) => g.variants.length > 0);

  let upNextList = [];
  const hasPlayable = groupedVideos.some((g) => g.variants.some(isBrowserPlayableVideo));
  // Analytics 'watch' dedup: last counted play key (identifier:episode)
  // so pause/resume and quality switches never re-count a play.
  let lastWatchKey = null;

  // Up Next loader shared by the full player AND the embed fallback, so
  // neither state can dead-end on a lone card / forever-skeleton.
  const loadUpNext = () => {
    getRelatedItems(item, { mediatype: 'movies', limit: 10 }).then((related) => {
      upNextList = Array.isArray(related) ? related : [];
      const listEl = root.querySelector('#watch-upnext-list');
      if (!listEl) return;
      listEl.innerHTML = upNextList.map((v) => `
        <a href="/watch/${encodeURIComponent(v.identifier)}" class="upnext-row" data-nav>
          <img class="upnext-thumb" src="${escapeHtml(v.thumbnail)}" alt="${escapeHtml(v.title)}" width="320" height="180" loading="lazy" decoding="async" onerror="this.style.visibility='hidden'" />
          <div style="min-width:0">
            <div class="line-clamp-2" style="font-family:var(--font-display);font-weight:700;font-size:0.86rem;line-height:1.3">${escapeHtml(v.title)}</div>
            <div class="text-truncate" style="font-size:0.76rem;color:var(--text-secondary);margin-top:4px">${escapeHtml(v.creator)}</div>
            <div class="mono-tabular" style="font-size:0.7rem;color:var(--text-muted);margin-top:2px">${escapeHtml(v.year || 'Cinema')}${v.downloads ? ` • ${formatCount(v.downloads)} views` : ''}</div>
          </div>
        </a>
      `).join('') || `<p style="color:var(--text-muted);font-size:0.86rem">No related videos found. <a href="/video" data-nav style="color:var(--brand-gold);text-decoration:underline">Browse Cinema</a></p>`;
    }).catch(() => {
      const listEl = root.querySelector('#watch-upnext-list');
      if (listEl) listEl.innerHTML = `<p style="color:var(--text-muted);font-size:0.86rem">Could not load related videos. <a href="/video" data-nav style="color:var(--brand-gold);text-decoration:underline">Browse Cinema</a></p>`;
    });
  };

  // Embed fallback: archive.org's own player for formats the browser
  // cannot stream directly (mkv/avi/wmv/flv-only items) or when the
  // direct stream errors. MUST render the full watch UI around the
  // embed — title/meta/creator/actions/description/Up Next — never a
  // lone card with three buttons (user-reported "elements removed").
  const renderEmbedFallback = (reason = '') => {
    libraryStore.recordHistory(item, 'Video');
    // Cross-origin embed: the play press inside the iframe cannot be
    // observed, so count the embed render once (flagged via player/
    // detected) — unless the native player already counted this item
    // (stream-error path), to avoid double-counting one watch.
    if (!lastWatchKey || !lastWatchKey.startsWith(`${item.identifier}:`)) {
      lastWatchKey = `${item.identifier}:embed`;
      try {
        trackEvent('video_play', {
          item_id: item.identifier, item_type: item.mediatype || 'movies',
          player: 'archive-embed', detected: 'render'
        });
      } catch { /* analytics never blocks playback */ }
    }
    updatePageSeo({
      title: `${item.title} — Watch`,
      description: item.description || `Watch ${item.title} on LibraVault.`,
      image: item.thumbnail, type: 'video.other',
      jsonLd: {
        '@context': 'https://schema.org', '@type': 'VideoObject',
        name: item.title,
        description: (item.description || '').slice(0, 500)
          || `Watch ${item.title} on LibraVault.`,
        thumbnailUrl: item.thumbnail,
        uploadDate: (String(item.addedDate || '').slice(0, 10)
          || String(item.date || '').slice(0, 10) || item.year || undefined),
        embedUrl: `https://archive.org/embed/${encodeURIComponent(item.identifier)}`,
        url: `${siteOrigin()}/watch/${encodeURIComponent(item.identifier)}`
      }
    });
    let fbSaved = libraryStore.isBookmarked(item.identifier);
    let fbWatchLater = libraryStore.isWatchLater(item.identifier);
    let fbFollowing = libraryStore.isFollowing(item.creator);
    root.innerHTML = `
    <div class="watch-shell">
      <div class="watch-grid">
        <div style="min-width:0">
          <div class="cinema-stage" style="aspect-ratio:16/9;background:#000;border-radius:18px;overflow:hidden">
            <iframe src="https://archive.org/embed/${encodeURIComponent(item.identifier)}" title="${escapeHtml(item.title)}" style="width:100%;height:100%;border:0;display:block" allowfullscreen loading="eager"></iframe>
          </div>
          <div style="margin-top:16px">
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:6px">
              <span class="footer-badge">Archive.org Player</span>
              ${item.year ? `<span class="mono-tabular" style="font-size:0.78rem;color:var(--text-muted)">${escapeHtml(item.year)}</span>` : ''}
              ${item.runtime ? `<span class="mono-tabular" style="font-size:0.78rem;color:var(--text-muted)">• ${escapeHtml(item.runtime)}</span>` : ''}
            </div>
            <h1 style="margin:0;font-family:var(--font-editorial);font-size:clamp(1.28rem,2.3vw,1.72rem);line-height:1.25">${escapeHtml(item.title)}</h1>
            <p style="color:var(--text-muted);margin:8px 0 0;font-size:0.88rem">${escapeHtml(reason || "Playing via the Internet Archive player — this item's files are not in a directly streamable format.")}</p>
          </div>
          <div class="watch-creator-row">
            <div class="watch-creator-left">
              <a href="/creator/${taxonomySlug('creator', item.creator)}" class="avatar-circle lg" data-nav aria-label="${escapeHtml(item.creator)}">${escapeHtml(getInitials(item.creator))}</a>
              <div style="min-width:0">
                <a href="/creator/${taxonomySlug('creator', item.creator)}" class="watch-creator-name" data-nav>
                  <span class="text-truncate">${escapeHtml(limitCreatorName(item.creator, 30))}</span>
                  ${icon('external', 14)}
                </a>
                <div class="mono-tabular" id="fb-follower-lbl" style="font-size:0.76rem;color:var(--text-muted)">${deterministicFollowerCount(item.creator, fbFollowing ? 1 : 0)}</div>
              </div>
            </div>
            <button type="button" class="follow-pill ${fbFollowing ? 'following' : ''}" id="fb-follow-btn">${fbFollowing ? 'Following' : '+ Follow'}</button>
          </div>
          <div class="pill-strip" style="margin:12px 0 16px">
            <button type="button" class="chip-pill ${fbSaved ? 'active' : ''}" id="fb-save">${icon(fbSaved ? 'bookmarkFill' : 'bookmark', 16)} <span id="fb-save-lbl">${fbSaved ? 'Saved' : 'Save'}</span></button>
            <button type="button" class="chip-pill ${fbWatchLater ? 'active' : ''}" id="fb-wl">${icon('clock', 16)} <span id="fb-wl-lbl">${fbWatchLater ? 'In Watch Later' : 'Watch Later'}</span></button>
            <button type="button" class="chip-pill" id="fb-share">${icon('share', 16)} Share</button>
            <button type="button" class="chip-pill" id="fb-cite">${icon('quote', 16)} Cite</button>
            <a class="chip-pill" href="/item/${encodeURIComponent(item.identifier)}" data-nav>${icon('files', 16)} Open Item Details</a>
            <a class="chip-pill" href="${getArchiveDetailsUrl(item.identifier)}" target="_blank" rel="noopener noreferrer">${icon('external', 16)} View on Archive.org</a>
            <a class="chip-pill" href="/video" data-nav>${icon('video', 16)} Browse Cinema</a>
          </div>
          <section class="surface-card">
            <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;font-family:var(--font-mono);font-size:0.74rem;color:var(--brand-gold)">
              ${item.year ? `<span>YEAR ${escapeHtml(item.year)}</span>` : ''}
              ${item.language ? `<span>• LANG ${escapeHtml(item.language)}</span>` : ''}
              <span>• ${escapeHtml(item.rights || 'Open Archive')}</span>
            </div>
            <p id="watch-fb-desc-text" style="margin:0;color:var(--text-secondary);font-size:0.9rem;white-space:pre-line;line-height:1.65">${escapeHtml(item.description || 'Streamed directly from the Internet Archive public cinema repository.')}</p>
            ${cleanSubjectTags(item.subjects).length ? `<div class="pill-strip detail-chip-row" style="margin-top:12px">${cleanSubjectTags(item.subjects).slice(0, 10).map((sub) => `<a href="/tag/${taxonomySlug('tag', sub)}?type=movies" class="chip-pill" style="min-height:32px;font-size:0.75rem" data-nav>#${escapeHtml(sub)}</a>`).join('')}</div>` : ''}
          </section>
        </div>
        <aside style="min-width:0">
          <section class="surface-card">
            <h3><span>Up Next</span></h3>
            <div id="watch-upnext-list" style="display:flex;flex-direction:column;gap:8px">
              <div class="skeleton upnext-skel"></div>
              <div class="skeleton upnext-skel"></div>
              <div class="skeleton upnext-skel"></div>
            </div>
          </section>
        </aside>
      </div>
    </div>`;
    root.querySelector('#fb-follow-btn')?.addEventListener('click', (e) => {
      fbFollowing = libraryStore.toggleFollow(item.creator);
      e.currentTarget.classList.toggle('following', fbFollowing);
      e.currentTarget.textContent = fbFollowing ? 'Following' : '+ Follow';
      const lbl = root.querySelector('#fb-follower-lbl');
      if (lbl) lbl.textContent = deterministicFollowerCount(item.creator, fbFollowing ? 1 : 0);
      showToast(fbFollowing ? `Following ${item.creator}` : `Unfollowed ${item.creator}`);
    });
    root.querySelector('#fb-save')?.addEventListener('click', (e) => {
      fbSaved = libraryStore.toggleBookmark(item);
      e.currentTarget.classList.toggle('active', fbSaved);
      const lbl = root.querySelector('#fb-save-lbl'); if (lbl) lbl.textContent = fbSaved ? 'Saved' : 'Save';
      showToast(fbSaved ? 'Saved to Bookmarks' : 'Removed from Bookmarks');
    });
    root.querySelector('#fb-wl')?.addEventListener('click', (e) => {
      fbWatchLater = libraryStore.toggleWatchLater(item);
      e.currentTarget.classList.toggle('active', fbWatchLater);
      const lbl = root.querySelector('#fb-wl-lbl'); if (lbl) lbl.textContent = fbWatchLater ? 'In Watch Later' : 'Watch Later';
      showToast(fbWatchLater ? 'Added to Watch Later' : 'Removed from Watch Later');
    });
    root.querySelector('#fb-share')?.addEventListener('click', () => shareItem({ title: item.title }));
    root.querySelector('#fb-cite')?.addEventListener('click', () => openCitationModal(item));
    // Non-English UI: auto-translate description (title stays original).
    bindDescriptionTranslate(root, {
      selector: '#watch-fb-desc-text',
      identifier: item.identifier,
      text: item.description || ''
    });
    loadUpNext();
  };

  if (!groupedVideos.length || !hasPlayable) {
    renderEmbedFallback();
    return;
  }

  libraryStore.recordHistory(item, 'Video');
  updatePageSeo({
    title: `${item.title} — Watch`,
    description: item.description || `Watch ${item.title} by ${item.creator} directly on LibraVault.`,
    image: item.thumbnail,
    type: 'video.other',
    // VideoObject is the detectable rich result (name, description,
    // thumbnailUrl, uploadDate required); Movie carries the real
    // archive.org reviews for the review snippet. uploadDate is the
    // real archive.org addeddate when present, else the metadata
    // date/year — never invented. Duration from the real file length.
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'VideoObject',
          name: item.title,
          description: (item.description || '').slice(0, 500)
            || `Watch ${item.title} by ${item.creator} on LibraVault.`,
          thumbnailUrl: item.thumbnail,
          uploadDate: (String(item.addedDate || '').slice(0, 10)
            || String(item.date || '').slice(0, 10) || item.year || undefined),
          ...(isoDurationFromSeconds(groupedVideos[0].defaultFile?.durationSec)
            ? { duration: isoDurationFromSeconds(groupedVideos[0].defaultFile.durationSec) } : {}),
          contentUrl: groupedVideos[0].defaultFile.url,
          embedUrl: `https://archive.org/embed/${encodeURIComponent(item.identifier)}`,
          url: `${siteOrigin()}/watch/${encodeURIComponent(item.identifier)}`
        },
        {
          '@type': 'Movie',
          name: item.title,
          description: (item.description || '').slice(0, 500) || undefined,
          image: item.thumbnail,
          url: `${siteOrigin()}/watch/${encodeURIComponent(item.identifier)}`,
          ...(item.year ? { datePublished: item.year } : {}),
          ...(item.creator && item.creator !== 'Internet Archive'
            ? { director: { '@type': 'Person', name: item.creator } } : {}),
          ...reviewJsonLd(item.reviews)
        }
      ]
    }
  });

  // Playback state (episode deep-link: /watch/:id?ep=2)
  const epParam = Number.parseInt(query?.get('ep') || '1', 10);
  let episodeIdx = Number.isFinite(epParam)
    ? Math.max(0, Math.min(groupedVideos.length - 1, epParam - 1))
    : 0;
  let activeVariant = groupedVideos[episodeIdx].defaultFile;
  let speed = 1.0;
  let aspectIdx = 0; // ALWAYS defaults to Fit (0) on video load
  let loopEnabled = false;
  let autoPlayNext = libraryStore.getState().settings?.autoPlayNext !== false;
  let settingsMode = null; // null | 'root' | 'quality' | 'speed'
  let hudTimer = null;
  let ambientTimer = null;
  let autoNextTimer = null;
  let isScrubbing = false;
  let descExpanded = false;
  let showAllReviews = false;

  const isMultiEpisode = groupedVideos.length > 1;
  let isFollowing = libraryStore.isFollowing(item.creator);
  let isSaved = libraryStore.isBookmarked(item.identifier);
  let isWatchLater = libraryStore.isWatchLater(item.identifier);
  let reaction = libraryStore.getReaction(item.identifier);

  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = 24;
  sampleCanvas.height = 14;
  const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

  root.innerHTML = `
    <div class="watch-shell">
      <div class="watch-ambient-glow" id="watch-ambient-glow" style="background:radial-gradient(ellipse at top, rgba(245,183,73,0.34), transparent 72%)"></div>

      <div class="watch-grid">
        <!-- Left Primary Column: Cinema Player + Metadata + Reviews -->
        <div style="min-width:0">
          <div class="cinema-stage" id="cinema-stage">
            <video
              id="cinema-video"
              class="cinema-video"
              playsinline
              preload="metadata"
              poster="${escapeHtml(item.thumbnail)}"
            ></video>

            <div class="cinema-hud" id="cinema-hud">

              <div class="cinema-center-controls">
                ${isMultiEpisode ? `<button type="button" class="cinema-ctrl-btn" id="vid-prev-ep" aria-label="Previous video">${icon('prev', 20)}</button>` : ''}
                <button type="button" class="cinema-ctrl-btn" id="vid-rew10" aria-label="Rewind 10 seconds">${icon('rewind10', 22)}</button>
                <button type="button" class="cinema-play-main" id="vid-play-main" aria-label="Play or pause">${icon('play', 28)}</button>
                <button type="button" class="cinema-ctrl-btn" id="vid-fwd10" aria-label="Forward 10 seconds">${icon('forward10', 22)}</button>
                ${isMultiEpisode ? `<button type="button" class="cinema-ctrl-btn" id="vid-next-ep" aria-label="Next video">${icon('next', 20)}</button>` : ''}
              </div>

              <div class="cinema-bottom-bar">
                <div class="cinema-scrubber-wrap">
                  <div class="cinema-scrubber-rail">
                    <div class="cinema-scrubber-buffered" id="vid-buf-bar"></div>
                    <div class="cinema-scrubber-played" id="vid-play-bar"></div>
                  </div>
                  <input type="range" id="vid-scrubber" class="cinema-scrubber-range" min="0" max="1000" value="0" aria-label="Video timeline" />
                  <div class="cinema-seek-preview hidden" id="vid-seek-preview">00:00</div>
                </div>

                <div class="cinema-controls-row">
                  <div class="cinema-left-btns">
                    <button type="button" class="cinema-mini-btn" id="vid-play-btn" title="Play / Pause" aria-label="Play or pause">${icon('play', 19)}</button>
                    <span class="cinema-timecode" id="vid-timecode">00:00 / 00:00</span>
                    <span class="cinema-volume-wrap" id="vid-volume-wrap">
                      <button type="button" class="cinema-mini-btn" id="vid-mute-btn" title="Mute / Unmute" aria-label="Toggle mute">${icon('volume', 19)}</button>
                      <span class="cinema-volume-pop">
                        <input type="range" id="vid-volume" class="cinema-volume-range" min="0" max="100" value="100" aria-label="Volume" />
                      </span>
                    </span>
                  </div>
                  <div class="cinema-right-btns">
                    <button type="button" class="cinema-mini-btn autoplay-toggle ${autoPlayNext ? 'active' : 'is-off'}" id="vid-autoplay-btn" title="Autoplay next video: ${autoPlayNext ? 'On' : 'Off'}" aria-label="Toggle autoplay next video" aria-pressed="${autoPlayNext}">${icon('autoplay', 19)}</button>
                    <button type="button" class="cinema-mini-btn" id="vid-settings-btn" title="Quality & Speed Settings" aria-label="Video settings">${icon('settings', 19)}</button>
                    <button type="button" class="cinema-mini-btn" id="vid-aspect-btn" title="Aspect Ratio: Fit" aria-label="Toggle aspect ratio">${icon('aspect', 19)}</button>
                    <button type="button" class="cinema-mini-btn" id="vid-fs-btn" title="Fullscreen" aria-label="Toggle fullscreen">${icon('fullscreen', 19)}</button>
                  </div>
                </div>
              </div>
            </div>

            <!-- Unified In-Player Settings Overlay (Quality + Speed) -->
            <div class="player-settings-overlay hidden" id="vid-settings-overlay" role="menu"></div>

            <!-- Double-Tap Seek Feedback -->
            <div class="seek-feedback-pill left hidden" id="seek-fb-left">-10s</div>
            <div class="seek-feedback-pill right hidden" id="seek-fb-right">+10s</div>

            <!-- 5-Second Auto-Play Next Countdown Overlay -->
            <div class="autonext-overlay hidden" id="autonext-overlay"></div>
          </div>

          <!-- Video Title & Format Meta -->
          <div style="margin-top:16px">
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:6px">
              <span class="footer-badge" id="watch-format-badge">${escapeHtml(getCleanFormatLabel(activeVariant))} • ${escapeHtml(getShortQualityTag(activeVariant))}</span>
              ${item.year ? `<span class="mono-tabular" style="font-size:0.78rem;color:var(--text-muted)">${escapeHtml(item.year)}</span>` : ''}
              ${item.runtime ? `<span class="mono-tabular" style="font-size:0.78rem;color:var(--text-muted)">• ${escapeHtml(item.runtime)}</span>` : ''}
            </div>
            <h1 id="watch-title" style="margin:0;font-family:var(--font-editorial);font-size:clamp(1.28rem,2.3vw,1.72rem);line-height:1.25">${escapeHtml(isMultiEpisode ? groupedVideos[episodeIdx].displayName : item.title)}</h1>
          </div>

          <!-- YouTube-Style Creator Row -->
          <div class="watch-creator-row">
            <div class="watch-creator-left">
              <a href="/creator/${taxonomySlug('creator', item.creator)}" class="avatar-circle lg" data-nav aria-label="${escapeHtml(item.creator)}">
                ${escapeHtml(getInitials(item.creator))}
              </a>
              <div style="min-width:0">
                <a href="/creator/${taxonomySlug('creator', item.creator)}" class="watch-creator-name" data-nav>
                  <span class="text-truncate">${escapeHtml(limitCreatorName(item.creator, 30))}</span>
                  ${icon('external', 14)}
                </a>
                <div class="mono-tabular" id="watch-follower-lbl" style="font-size:0.76rem;color:var(--text-muted)">
                  ${deterministicFollowerCount(item.creator, isFollowing ? 1 : 0)}
                </div>
              </div>
            </div>
            <button type="button" class="follow-pill ${isFollowing ? 'following' : ''}" id="watch-follow-btn">
              ${isFollowing ? 'Following' : '+ Follow'}
            </button>
          </div>

          <!-- Action Pill Strip -->
          <div class="pill-strip" style="margin:12px 0 16px">
            <div class="segmented-like">
              <button type="button" id="act-like" class="${reaction === 'like' ? 'active' : ''}">${icon('like', 16)} Like</button>
              <button type="button" id="act-dislike" class="${reaction === 'dislike' ? 'active' : ''}" aria-label="Dislike">${icon('dislike', 16)}</button>
            </div>
            <button type="button" class="chip-pill ${isSaved ? 'active' : ''}" id="act-save">${icon(isSaved ? 'bookmarkFill' : 'bookmark', 16)} <span id="act-save-lbl">${isSaved ? 'Saved' : 'Save'}</span></button>
            <button type="button" class="chip-pill ${isWatchLater ? 'active' : ''}" id="act-wl">${icon('clock', 16)} <span id="act-wl-lbl">${isWatchLater ? 'In Watch Later' : 'Watch Later'}</span></button>
            <button type="button" class="chip-pill" id="act-loop">${icon('loop', 16)} Loop</button>
            <a class="chip-pill" id="act-download" href="${escapeHtml(activeVariant.url)}" download target="_blank" rel="noopener noreferrer" data-download-wait data-dl-name="${escapeHtml(activeVariant.name || '')}" data-dl-size="${activeVariant.size || ''}" >${icon('download', 16)} Download</a>
            <button type="button" class="chip-pill" id="act-share">${icon('share', 16)} Share</button>
            <button type="button" class="chip-pill" id="act-cite">${icon('quote', 16)} Cite</button>
          </div>

          <!-- Expandable Description Card -->
          <section class="surface-card">
            <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;font-family:var(--font-mono);font-size:0.74rem;color:var(--brand-gold)">
              ${item.year ? `<span>YEAR ${escapeHtml(item.year)}</span>` : ''}
              ${item.language ? `<span>• LANG ${escapeHtml(item.language)}</span>` : ''}
              <span>• ${escapeHtml(item.rights || 'Open Archive')}</span>
            </div>
            <p id="watch-desc-text" class="line-clamp-3" style="margin:0;color:var(--text-secondary);font-size:0.9rem;white-space:pre-line;line-height:1.65">
              ${escapeHtml(item.description || 'Streamed directly from the Internet Archive public cinema repository.')}
            </p>
            ${(item.description || '').length > 180 ? `<button type="button" id="watch-desc-toggle" style="margin-top:8px;color:var(--brand-gold);font-weight:700;font-size:0.84rem">Show more</button>` : ''}
            ${cleanSubjectTags(item.subjects).length ? `
              <div class="pill-strip detail-chip-row" style="margin-top:12px">
                ${cleanSubjectTags(item.subjects).slice(0, 10).map((s) => `<a href="/tag/${taxonomySlug('tag', s)}?type=movies" class="chip-pill" style="min-height:32px;font-size:0.75rem" data-nav>#${escapeHtml(s)}</a>`).join('')}
              </div>
            ` : ''}
          </section>

          <!-- Real Archive.org Community Reviews Card -->
          <section class="surface-card">
            <h3>
              <span>Community Reviews</span>
              ${item.reviewsSummary?.count ? `<span class="mono-tabular" style="font-size:0.8rem;color:var(--brand-gold)">★ ${(item.reviewsSummary.avg || 0).toFixed(1)} (${item.reviewsSummary.count})</span>` : ''}
            </h3>
            <div id="watch-reviews-slot"></div>
          </section>
        </div>

        <!-- Right Column: Conditional Multi-Episode Playlist + Up Next Feed -->
        <aside style="min-width:0">
          ${isMultiEpisode ? `
            <section class="surface-card" id="watch-playlist-card">
              <h3>
                <span>Playlist Videos</span>
                <span class="mono-tabular" style="font-size:0.76rem;color:var(--brand-gold)">${groupedVideos.length} episodes</span>
              </h3>
              <div id="watch-playlist-list" style="display:flex;flex-direction:column;gap:6px;max-height:340px;overflow-y:auto"></div>
            </section>
          ` : ''}

          <section class="surface-card">
            <h3>
              <span>Up Next</span>
              <label style="display:inline-flex;align-items:center;gap:7px;font-size:0.78rem;color:var(--text-secondary);cursor:pointer;font-weight:600">
                <input type="checkbox" id="watch-autoplay-toggle" ${autoPlayNext ? 'checked' : ''} />
                Auto-Play
              </label>
            </h3>
            <div id="watch-upnext-list" style="display:flex;flex-direction:column;gap:8px">
              <div class="skeleton upnext-skel"></div>
              <div class="skeleton upnext-skel"></div>
              <div class="skeleton upnext-skel"></div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  `;

  // DOM refs
  const stage = root.querySelector('#cinema-stage');
  const video = root.querySelector('#cinema-video');
  const ambientGlow = root.querySelector('#watch-ambient-glow');
  const playMainBtn = root.querySelector('#vid-play-main');
  const playBtn = root.querySelector('#vid-play-btn');
  const scrubber = root.querySelector('#vid-scrubber');
  const playBar = root.querySelector('#vid-play-bar');
  const bufBar = root.querySelector('#vid-buf-bar');
  const timecodeEl = root.querySelector('#vid-timecode');
  const settingsBtn = root.querySelector('#vid-settings-btn');
  const settingsOverlay = root.querySelector('#vid-settings-overlay');
  const muteBtn = root.querySelector('#vid-mute-btn');
  const volumeWrap = root.querySelector('#vid-volume-wrap');
  const volumeRange = root.querySelector('#vid-volume');
  const seekPreview = root.querySelector('#vid-seek-preview');
  const aspectBtn = root.querySelector('#vid-aspect-btn');
  const autoNextEl = root.querySelector('#autonext-overlay');

  // HUD rule: visible whenever paused/ended/buffering/settings/scrubbing/
  // volume-open; auto-hides ONLY while actually playing after idle.
  // The hide timer re-checks state at fire time — a timer armed while
  // playing must never hide the HUD after a pause (keyboard/media-session
  // pause, ended, buffering) or mid-scrub.
  const hudBlocked = () => Boolean(settingsMode) || isScrubbing
    || volumeWrap?.classList.contains('open')
    || !autoNextEl.classList.contains('hidden');
  const scheduleHudHide = () => {
    clearTimeout(hudTimer);
    if (video.paused || video.ended) return;
    hudTimer = setTimeout(() => {
      if (video.paused || video.ended) return; // stay visible, do not re-arm
      if (hudBlocked()) { scheduleHudHide(); return; }
      stage.classList.add('hud-hidden');
    }, 3200);
  };
  const showHud = () => {
    stage.classList.remove('hud-hidden');
    scheduleHudHide();
  };
  const pinHud = () => { // paused/ended/buffering: show + cancel any pending hide
    clearTimeout(hudTimer);
    stage.classList.remove('hud-hidden');
  };

  const flashSeek = (side) => {
    const el = root.querySelector(side === 'left' ? '#seek-fb-left' : '#seek-fb-right');
    if (!el) return;
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 650);
  };

  const updateMediaSession = () => {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: isMultiEpisode ? groupedVideos[episodeIdx].displayName : item.title,
        artist: item.creator,
        album: item.title,
        artwork: [{ src: item.thumbnail, sizes: '512x512', type: 'image/jpeg' }]
      });
      navigator.mediaSession.playbackState = video.paused ? 'paused' : 'playing';
      navigator.mediaSession.setActionHandler('play', () => video.play());
      navigator.mediaSession.setActionHandler('pause', () => video.pause());
      navigator.mediaSession.setActionHandler('seekbackward', () => { video.currentTime = Math.max(0, video.currentTime - 10); });
      navigator.mediaSession.setActionHandler('seekforward', () => { video.currentTime = Math.min(video.duration || 0, video.currentTime + 10); });
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        if (isMultiEpisode && episodeIdx < groupedVideos.length - 1) loadEpisode(episodeIdx + 1);
        else if (upNextList[0]) navigate(`/watch/${encodeURIComponent(upNextList[0].identifier)}`);
      });
    } catch {}
  };

  // Sample video top visible edge every ~550ms (auto-skipping black letterbox bars!)
  const sampleAmbientColor = () => {
    if (!video || video.paused || video.readyState < 2 || !sampleCtx) return;
    try {
      sampleCtx.drawImage(video, 0, 0, 24, 14);
      const { data } = sampleCtx.getImageData(0, 0, 24, 14);
      let rSum = 0, gSum = 0, bSum = 0, count = 0;
      for (let y = 0; y < 14; y++) {
        for (let x = 2; x < 22; x++) {
          const i = (y * 24 + x) * 4;
          const r = data[i], g = data[i + 1], b = data[i + 2];
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;
          if (luma > 22) { // Skip black letterbox bars
            rSum += r; gSum += g; bSum += b; count++;
          }
        }
        if (count >= 16) break;
      }
      if (count > 0) {
        const r = Math.round(rSum / count);
        const g = Math.round(gSum / count);
        const b = Math.round(bSum / count);
        ambientGlow.style.background = `radial-gradient(ellipse at top, rgba(${r},${g},${b},0.65), transparent 74%)`;
      }
    } catch {
      // CORS fallback: warm blurred cover glow
      ambientGlow.style.background = `radial-gradient(ellipse at top, rgba(245,183,73,0.36), transparent 72%)`;
    }
  };

  const renderSettingsOverlay = () => {
    if (!settingsMode) {
      settingsOverlay.classList.add('hidden');
      settingsBtn.classList.remove('active');
      return;
    }
    settingsOverlay.classList.remove('hidden');
    settingsBtn.classList.add('active');
    const ep = groupedVideos[episodeIdx];

    if (settingsMode === 'root') {
      settingsOverlay.innerHTML = `
        <button type="button" class="settings-row" data-sub="quality">
          <span>Quality</span>
          <span class="sub-val">${escapeHtml(getShortQualityTag(activeVariant))} ${icon('chevronRight', 15)}</span>
        </button>
        <button type="button" class="settings-row" data-sub="speed">
          <span>Playback Speed</span>
          <span class="sub-val">${speed === 1 ? 'Normal' : `${speed}x`} ${icon('chevronRight', 15)}</span>
        </button>
      `;
      settingsOverlay.querySelectorAll('[data-sub]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          settingsMode = b.dataset.sub;
          renderSettingsOverlay();
        });
      });
    } else if (settingsMode === 'quality') {
      settingsOverlay.innerHTML = `
        <button type="button" class="settings-row" data-back="root" style="border-bottom:1px solid rgba(255,255,255,0.1);margin-bottom:4px">
          <span style="display:inline-flex;align-items:center;gap:6px">${icon('back', 16)} Quality</span>
        </button>
        ${ep.variants.map((v, i) => `
          <button type="button" class="settings-row ${v.url === activeVariant.url ? 'selected' : ''}" data-qidx="${i}">
            <span>${escapeHtml(getVideoQualityLabel(v))}</span>
            ${v.url === activeVariant.url ? icon('check', 16) : ''}
          </button>
        `).join('')}
      `;
      settingsOverlay.querySelector('[data-back]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        settingsMode = 'root';
        renderSettingsOverlay();
      });
      settingsOverlay.querySelectorAll('[data-qidx]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const chosen = ep.variants[Number(b.dataset.qidx)];
          if (chosen && chosen.url !== activeVariant.url) {
            const wasPlaying = !video.paused;
            const curSec = video.currentTime || 0;
            activeVariant = chosen;
            applySource(chosen, curSec, wasPlaying);
            showToast(`Switched quality to ${getVideoQualityLabel(chosen)}`);
          }
          settingsMode = null;
          renderSettingsOverlay();
          showHud();
        });
      });
    } else if (settingsMode === 'speed') {
      settingsOverlay.innerHTML = `
        <button type="button" class="settings-row" data-back="root" style="border-bottom:1px solid rgba(255,255,255,0.1);margin-bottom:4px">
          <span style="display:inline-flex;align-items:center;gap:6px">${icon('back', 16)} Playback Speed</span>
        </button>
        ${SPEEDS.map((r) => `
          <button type="button" class="settings-row ${r === speed ? 'selected' : ''}" data-rate="${r}">
            <span>${r === 1 ? 'Normal (1.0x)' : `${r}x`}</span>
            ${r === speed ? icon('check', 16) : ''}
          </button>
        `).join('')}
      `;
      settingsOverlay.querySelector('[data-back]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        settingsMode = 'root';
        renderSettingsOverlay();
      });
      settingsOverlay.querySelectorAll('[data-rate]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          speed = Number(b.dataset.rate);
          video.playbackRate = speed;
          showToast(`Speed set to ${speed === 1 ? 'Normal' : `${speed}x`}`);
          settingsMode = null;
          renderSettingsOverlay();
          showHud();
        });
      });
    }
  };

  const applySource = (variant, seekTo = 0, autoPlay = true) => {
    activeVariant = variant;
    // Enforce Fit default whenever loading a new video
    aspectIdx = 0;
    video.className = 'cinema-video';
    aspectBtn.title = 'Aspect Ratio: Fit';

    video.src = variant.url;
    video.playbackRate = speed;
    video.loop = loopEnabled;
    video.load();

    const tag = `${getCleanFormatLabel(variant)} • ${getShortQualityTag(variant)}`;
    const badgeEl = root.querySelector('#watch-format-badge');
    if (badgeEl) badgeEl.textContent = tag;
    const dl = root.querySelector('#act-download');
    if (dl) { dl.href = variant.url; dl.dataset.dlName = variant.name || ''; dl.dataset.dlSize = variant.size || ''; }

    if (seekTo > 0) {
      video.addEventListener('loadedmetadata', () => {
        try { video.currentTime = seekTo; } catch {}
      }, { once: true });
    }
    if (seekTo === 0) {
      if (scrubber) scrubber.value = '0';
      if (playBar) playBar.style.width = '0%';
      if (bufBar) bufBar.style.width = '0%';
      if (timecodeEl) timecodeEl.textContent = '00:00 / 00:00';
    }
    showHud();
    if (autoPlay) {
      video.play().catch(() => pinHud());
    }
    updateMediaSession();
  };

  const renderPlaylist = () => {
    if (!isMultiEpisode) return;
    const listEl = root.querySelector('#watch-playlist-list');
    if (!listEl) return;
    listEl.innerHTML = groupedVideos.map((ep, idx) => `
      <button type="button" class="chapter-row ${idx === episodeIdx ? 'active' : ''}" data-ep="${idx}">
        <span class="chapter-num">${idx + 1}</span>
        <div style="min-width:0;flex:1">
          <div class="text-truncate" style="font-weight:700;font-size:0.86rem">${escapeHtml(ep.displayName)}</div>
          <div class="mono-tabular" style="font-size:0.7rem;color:var(--text-muted)">
            ${ep.defaultFile.durationSec ? formatTimecode(ep.defaultFile.durationSec) : 'Video'} • ${ep.variants.length} ${ep.variants.length === 1 ? 'quality' : 'qualities'}
          </div>
        </div>
        ${idx === episodeIdx ? '<span class="eq-bars"><i></i><i></i><i></i></span>' : icon('play', 16)}
      </button>
    `).join('');

    listEl.querySelectorAll('[data-ep]').forEach((btn) => {
      btn.addEventListener('click', () => loadEpisode(Number(btn.dataset.ep)));
    });
  };

  const loadEpisode = (idx) => {
    clearInterval(autoNextTimer);
    autoNextEl.classList.add('hidden');
    episodeIdx = Math.max(0, Math.min(groupedVideos.length - 1, idx));
    const ep = groupedVideos[episodeIdx];
    // URL + page title must reflect the episode now playing (shareable,
    // back-button friendly: router popstate re-renders from ?ep=)
    try {
      const base = window.location.protocol === 'file:'
        ? `#/watch/${encodeURIComponent(item.identifier)}`
        : `/watch/${encodeURIComponent(item.identifier)}`;
      window.history.pushState(window.history.state, '', `${base}?ep=${episodeIdx + 1}`);
    } catch {}
    const titleEl = root.querySelector('#watch-title');
    if (titleEl) titleEl.textContent = ep.displayName;
    document.title = `${ep.displayName} — Watch | LibraVault`;
    applySource(ep.defaultFile, 0, true);
    renderPlaylist();
  };

  const startAutoNextCountdown = () => {
    if (!autoPlayNext || loopEnabled) return;
    const hasNextEp = isMultiEpisode && episodeIdx < groupedVideos.length - 1;
    const nextTarget = hasNextEp
      ? { title: groupedVideos[episodeIdx + 1].displayName, go: () => loadEpisode(episodeIdx + 1) }
      : (upNextList[0] ? { title: upNextList[0].title, go: () => navigate(`/watch/${encodeURIComponent(upNextList[0].identifier)}`) } : null);

    if (!nextTarget) return;
    let remaining = 5;
    autoNextEl.classList.remove('hidden');

    const draw = () => {
      autoNextEl.innerHTML = `
        <div class="mono-tabular" style="color:var(--brand-gold);font-size:0.78rem;letter-spacing:0.12em">UP NEXT IN ${remaining}s</div>
        <h3 style="margin:0;font-family:var(--font-editorial);max-width:420px" class="line-clamp-2">${escapeHtml(nextTarget.title)}</h3>
        <div style="display:flex;gap:10px;margin-top:6px">
          <button type="button" class="btn-glass" id="autonext-cancel" style="min-height:42px">Cancel</button>
          <button type="button" class="btn-gold" id="autonext-go" style="min-height:42px">${icon('play', 16)} Play Now</button>
        </div>
      `;
      autoNextEl.querySelector('#autonext-cancel')?.addEventListener('click', () => {
        clearInterval(autoNextTimer);
        autoNextEl.classList.add('hidden');
      });
      autoNextEl.querySelector('#autonext-go')?.addEventListener('click', () => {
        clearInterval(autoNextTimer);
        autoNextEl.classList.add('hidden');
        nextTarget.go();
      });
    };
    draw();
    autoNextTimer = setInterval(() => {
      remaining--;
      if (remaining <= 0) {
        clearInterval(autoNextTimer);
        autoNextEl.classList.add('hidden');
        nextTarget.go();
      } else {
        draw();
      }
    }, 1000);
  };

  // Video event bindings
  video.addEventListener('play', () => {
    // Analytics: count a real play start once per episode (the 'play'
    // event also fires on resume/quality-switch — deduped by key).
    const watchKey = `${item.identifier}:${episodeIdx}`;
    if (watchKey !== lastWatchKey) {
      lastWatchKey = watchKey;
      try {
        trackEvent('video_play', {
          item_id: item.identifier, item_type: item.mediatype || 'movies',
          player: 'native', episode: episodeIdx + 1
        });
      } catch { /* analytics never blocks playback */ }
    }
    playMainBtn.innerHTML = icon('pause', 28);
    if (playBtn) playBtn.innerHTML = icon('pause', 19);
    updateMediaSession();
    showHud();
  });

  video.addEventListener('pause', () => {
    playMainBtn.innerHTML = icon('play', 28);
    if (playBtn) playBtn.innerHTML = icon('play', 19);
    updateMediaSession();
    pinHud();
  });
  video.addEventListener('waiting', pinHud);
  video.addEventListener('playing', showHud);
  let streamErrorHandled = false;
  video.addEventListener('error', () => {
    // Direct stream failed (unsupported codec/container, dead derivative):
    // never leave a black stage with vanishing controls — full embed UI.
    if (streamErrorHandled || !video.getAttribute('src')) return;
    streamErrorHandled = true;
    clearTimeout(hudTimer);
    clearInterval(ambientTimer);
    clearInterval(autoNextTimer);
    window.removeEventListener('keydown', onKeyDown);
    renderEmbedFallback('The direct stream could not play in this browser, so this video is playing via the Internet Archive player.');
  });

  video.addEventListener('timeupdate', () => {
    const dur = Number.isFinite(video.duration) ? video.duration : 0;
    const cur = video.currentTime || 0;
    timecodeEl.textContent = `${formatTimecode(cur)} / ${formatTimecode(dur)}`;
    if (dur > 0 && !isScrubbing) {
      const pct = (cur / dur) * 100;
      playBar.style.width = `${pct}%`;
      scrubber.value = String(Math.round((cur / dur) * 1000));
    }
    if (video.buffered.length > 0 && dur > 0) {
      const bufEnd = video.buffered.end(video.buffered.length - 1);
      bufBar.style.width = `${Math.min(100, (bufEnd / dur) * 100)}%`;
    }
  });

  const showEndedSuggestion = () => {
    if (loopEnabled) return;
    const hasNextEp = isMultiEpisode && episodeIdx < groupedVideos.length - 1;
    const nextTarget = hasNextEp
      ? { title: groupedVideos[episodeIdx + 1].displayName, go: () => loadEpisode(episodeIdx + 1) }
      : (upNextList[0] ? { title: upNextList[0].title, go: () => navigate(`/watch/${encodeURIComponent(upNextList[0].identifier)}`) } : null);
    autoNextEl.classList.remove('hidden');
    autoNextEl.innerHTML = `
      <div class="mono-tabular" style="color:var(--brand-gold);font-size:0.78rem;letter-spacing:0.12em">VIDEO ENDED</div>
      ${nextTarget ? `<h3 style="margin:0;font-family:var(--font-editorial);max-width:420px" class="line-clamp-2">${escapeHtml(nextTarget.title)}</h3>` : ''}
      <div style="display:flex;gap:10px;margin-top:6px;flex-wrap:wrap;justify-content:center">
        <button type="button" class="btn-glass" id="ended-replay" style="min-height:42px">${icon('rewind10', 16)} Replay</button>
        ${nextTarget ? `<button type="button" class="btn-gold" id="ended-next" style="min-height:42px">${icon('play', 16)} Play Next</button>` : ''}
        <button type="button" class="btn-glass" id="ended-close" style="min-height:42px">Close</button>
      </div>
    `;
    autoNextEl.querySelector('#ended-replay')?.addEventListener('click', () => {
      autoNextEl.classList.add('hidden');
      video.currentTime = 0;
      video.play().catch(() => {});
    });
    autoNextEl.querySelector('#ended-next')?.addEventListener('click', () => {
      autoNextEl.classList.add('hidden');
      nextTarget.go();
    });
    autoNextEl.querySelector('#ended-close')?.addEventListener('click', () => autoNextEl.classList.add('hidden'));
  };

  video.addEventListener('ended', () => {
    pinHud();
    if (autoPlayNext) startAutoNextCountdown();
    else showEndedSuggestion();
  });

  // Player controls
  const togglePlay = (e) => {
    e.stopPropagation();
    if (video.paused) video.play().catch(() => {});
    else video.pause();
    showHud();
  };
  playMainBtn.addEventListener('click', togglePlay);
  playBtn?.addEventListener('click', togglePlay);

  root.querySelector('#vid-rew10')?.addEventListener('click', (e) => {
    e.stopPropagation();
    video.currentTime = Math.max(0, (video.currentTime || 0) - 10);
    flashSeek('left');
    showHud();
  });

  root.querySelector('#vid-fwd10')?.addEventListener('click', (e) => {
    e.stopPropagation();
    video.currentTime = Math.min(video.duration || 0, (video.currentTime || 0) + 10);
    flashSeek('right');
    showHud();
  });

  root.querySelector('#vid-prev-ep')?.addEventListener('click', (e) => { e.stopPropagation(); showHud(); if (episodeIdx > 0) loadEpisode(episodeIdx - 1); });
  root.querySelector('#vid-next-ep')?.addEventListener('click', (e) => { e.stopPropagation(); showHud(); if (episodeIdx < groupedVideos.length - 1) loadEpisode(episodeIdx + 1); });

  const seekFromScrubber = () => {
    const dur = Number.isFinite(video.duration) ? video.duration : 0;
    if (dur <= 0) return;
    const t = (Number(scrubber.value) / 1000) * dur;
    video.currentTime = t;
    playBar.style.width = `${(Number(scrubber.value) / 10)}%`;
    timecodeEl.textContent = `${formatTimecode(t)} / ${formatTimecode(dur)}`;
    if (seekPreview) {
      seekPreview.textContent = formatTimecode(t);
      seekPreview.style.left = `${Math.min(96, Math.max(4, Number(scrubber.value) / 10))}%`;
      seekPreview.classList.remove('hidden');
    }
  };
  scrubber.addEventListener('pointerdown', (e) => { isScrubbing = true; volumeWrap?.classList.remove('open'); scrubber.setPointerCapture?.(e.pointerId); seekFromScrubber(); showHud(); });
  scrubber.addEventListener('input', () => { seekFromScrubber(); showHud(); });
  const endScrub = () => { isScrubbing = false; seekPreview?.classList.add('hidden'); showHud(); };
  scrubber.addEventListener('pointerup', endScrub);
  scrubber.addEventListener('pointercancel', endScrub);
  scrubber.addEventListener('change', endScrub);

  settingsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    settingsMode = settingsMode ? null : 'root';
    renderSettingsOverlay();
    showHud();
  });

  // Volume: persisted, slider synced with mute
  // localStorage can throw (privacy mode / blocked storage); an unguarded
  // throw here would abort every binding below + applySource (no video!).
  let savedVolRaw = null;
  try { savedVolRaw = localStorage.getItem('libravault_volume'); } catch {}
  const savedVol = Number(savedVolRaw);
  if (savedVolRaw !== null && Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1) video.volume = savedVol;
  const syncVolumeUI = () => {
    const v = video.muted ? 0 : video.volume;
    if (volumeRange) { volumeRange.value = String(Math.round(v * 100)); volumeRange.style.setProperty('--vol-pct', `${v * 100}%`); }
    muteBtn.innerHTML = icon(video.muted || video.volume === 0 ? 'mute' : 'volume', 19);
  };
  syncVolumeUI();
  let volPopTimer = null;
  muteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    video.muted = !video.muted;
    if (!video.muted && video.volume === 0) video.volume = 0.5;
    syncVolumeUI();
    volumeWrap?.classList.add('open');
    clearTimeout(volPopTimer);
    volPopTimer = setTimeout(() => { volumeWrap?.classList.remove('open'); showHud(); }, 3500);
    showHud();
  });
  volumeRange?.addEventListener('input', (e) => {
    e.stopPropagation();
    video.volume = Number(volumeRange.value) / 100;
    video.muted = video.volume === 0;
    try { localStorage.setItem('libravault_volume', String(video.volume)); } catch {}
    syncVolumeUI();
    clearTimeout(volPopTimer);
    volPopTimer = setTimeout(() => { volumeWrap?.classList.remove('open'); showHud(); }, 3500);
    showHud();
  });
  volumeRange?.addEventListener('click', (e) => e.stopPropagation());
  video.addEventListener('volumechange', syncVolumeUI);

  aspectBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    aspectIdx = (aspectIdx + 1) % ASPECTS.length;
    const mode = ASPECTS[aspectIdx];
    video.className = `cinema-video ${mode.cls}`.trim();
    aspectBtn.title = `Aspect Ratio: ${mode.label}`;
    showToast(`Aspect Ratio: ${mode.label}`);
    showHud();
  });

  const toggleFullscreen = () => {
    showHud();
    try {
      if (!document.fullscreenElement) {
        if (stage.requestFullscreen) Promise.resolve(stage.requestFullscreen()).catch(() => {});
        else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen(); // iOS Safari
      } else {
        Promise.resolve(document.exitFullscreen?.()).catch(() => {});
      }
    } catch {}
  };
  root.querySelector('#vid-fs-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleFullscreen();
  });

  // Tap/Double-tap gesture & mouse move HUD wake
  let lastTapTime = 0;
  stage.addEventListener('mousemove', showHud);
  stage.addEventListener('pointerdown', showHud, { passive: true });
  stage.addEventListener('touchstart', showHud, { passive: true });
  stage.addEventListener('click', (e) => {
    if (e.target.closest('button') || e.target.closest('input') || e.target.closest('.player-settings-overlay')) return;
    if (settingsMode) {
      settingsMode = null;
      renderSettingsOverlay();
      showHud();
      return;
    }
    const now = Date.now();
    const rect = stage.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    if (now - lastTapTime < 280) {
      if (relX < 0.35) {
        video.currentTime = Math.max(0, (video.currentTime || 0) - 10);
        flashSeek('left');
      } else if (relX > 0.65) {
        video.currentTime = Math.min(video.duration || 0, (video.currentTime || 0) + 10);
        flashSeek('right');
      }
      lastTapTime = 0;
      showHud();
    } else {
      lastTapTime = now;
      // Single tap/click only wakes the HUD; it hides again after idle
      // while playing (instant hide made controls feel "removed").
      showHud();
    }
  });

  // Desktop keyboard shortcuts
  const onKeyDown = (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'k') { e.preventDefault(); if (video.paused) video.play().catch(() => {}); else video.pause(); showHud(); }
    else if (k === 'j' || e.key === 'ArrowLeft') { e.preventDefault(); video.currentTime = Math.max(0, (video.currentTime || 0) - 10); flashSeek('left'); }
    else if (k === 'l' || e.key === 'ArrowRight') { e.preventDefault(); video.currentTime = Math.min(video.duration || 0, (video.currentTime || 0) + 10); flashSeek('right'); }
    else if (k === 'm') { video.muted = !video.muted; syncVolumeUI(); showHud(); }
    else if (k === 'f') { toggleFullscreen(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); video.volume = Math.min(1, video.volume + 0.1); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); video.volume = Math.max(0, video.volume - 0.1); }
  };
  window.addEventListener('keydown', onKeyDown);

  // Feed Interactions (Follow, Like/Dislike, Save, Watch Later, Loop, Share, Cite)
  root.querySelector('#watch-follow-btn')?.addEventListener('click', (e) => {
    isFollowing = libraryStore.toggleFollow(item.creator);
    e.currentTarget.classList.toggle('following', isFollowing);
    e.currentTarget.textContent = isFollowing ? 'Following' : '+ Follow';
    const followerLbl = root.querySelector('#watch-follower-lbl');
    if (followerLbl) followerLbl.textContent = deterministicFollowerCount(item.creator, isFollowing ? 1 : 0);
    showToast(isFollowing ? `Following ${item.creator}` : `Unfollowed ${item.creator}`);
  });

  const syncLikes = () => {
    root.querySelector('#act-like')?.classList.toggle('active', reaction === 'like');
    root.querySelector('#act-dislike')?.classList.toggle('active', reaction === 'dislike');
  };
  root.querySelector('#act-like')?.addEventListener('click', () => { reaction = libraryStore.setReaction(item.identifier, 'like'); syncLikes(); });
  root.querySelector('#act-dislike')?.addEventListener('click', () => { reaction = libraryStore.setReaction(item.identifier, 'dislike'); syncLikes(); });

  root.querySelector('#act-save')?.addEventListener('click', (e) => {
    isSaved = libraryStore.toggleBookmark(item);
    e.currentTarget.classList.toggle('active', isSaved);
    const saveLbl = root.querySelector('#act-save-lbl'); if (saveLbl) saveLbl.textContent = isSaved ? 'Saved' : 'Save';
    showToast(isSaved ? 'Saved to Bookmarks' : 'Removed from Bookmarks');
  });

  root.querySelector('#act-wl')?.addEventListener('click', (e) => {
    isWatchLater = libraryStore.toggleWatchLater(item);
    e.currentTarget.classList.toggle('active', isWatchLater);
    const wlLbl = root.querySelector('#act-wl-lbl'); if (wlLbl) wlLbl.textContent = isWatchLater ? 'In Watch Later' : 'Watch Later';
    showToast(isWatchLater ? 'Added to Watch Later' : 'Removed from Watch Later');
  });

  root.querySelector('#act-loop')?.addEventListener('click', (e) => {
    loopEnabled = !loopEnabled;
    video.loop = loopEnabled;
    e.currentTarget.classList.toggle('active', loopEnabled);
    showToast(loopEnabled ? 'Loop enabled' : 'Loop disabled');
  });

  root.querySelector('#act-share')?.addEventListener('click', () => shareItem({ title: item.title }));
  root.querySelector('#act-cite')?.addEventListener('click', () => openCitationModal(item));

  root.querySelector('#watch-desc-toggle')?.addEventListener('click', (e) => {
    descExpanded = !descExpanded;
    root.querySelector('#watch-desc-text')?.classList.toggle('line-clamp-3', !descExpanded);
    e.currentTarget.textContent = descExpanded ? 'Show less' : 'Show more';
  });

  // Non-English UI: auto-translate description (title stays original).
  const cleanupDescTranslate = bindDescriptionTranslate(root, {
    selector: '#watch-desc-text',
    identifier: item.identifier,
    text: item.description || ''
  });

  const syncAutoPlayUI = () => {
    const btn = root.querySelector('#vid-autoplay-btn');
    if (btn) {
      btn.classList.toggle('active', autoPlayNext);
      btn.classList.toggle('is-off', !autoPlayNext);
      btn.setAttribute('aria-pressed', String(autoPlayNext));
      btn.title = `Autoplay next video: ${autoPlayNext ? 'On' : 'Off'}`;
    }
    const chk = root.querySelector('#watch-autoplay-toggle');
    if (chk) chk.checked = autoPlayNext;
  };
  const setAutoPlayNext = (val, announce = true) => {
    autoPlayNext = val;
    libraryStore.updateSettings({ autoPlayNext });
    syncAutoPlayUI();
    if (!autoPlayNext) { clearInterval(autoNextTimer); autoNextEl.classList.add('hidden'); }
    if (announce) showToast(autoPlayNext ? 'Autoplay on — next video will play automatically' : 'Autoplay off');
  };
  root.querySelector('#vid-autoplay-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    setAutoPlayNext(!autoPlayNext);
    showHud();
  });
  root.querySelector('#watch-autoplay-toggle')?.addEventListener('change', (e) => {
    setAutoPlayNext(e.target.checked, false);
  });

  // Render Reviews
  const drawReviews = () => {
    const slot = root.querySelector('#watch-reviews-slot');
    if (!slot) return;
    if (!(item.reviews || []).length) {
      slot.innerHTML = `<p style="margin:0;color:var(--text-secondary);font-size:0.88rem">No community reviews yet. <a href="${getArchiveDetailsUrl(item.identifier)}" target="_blank" rel="noopener noreferrer" style="color:var(--brand-gold);text-decoration:underline">Read on Archive.org</a></p>`;
      return;
    }
    const list = showAllReviews ? item.reviews : item.reviews.slice(0, 3);
    slot.innerHTML = `
      ${list.map((r) => `
        <div class="review-item">
          <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:4px">
            <strong style="font-size:0.88rem">${escapeHtml(r.reviewer)}</strong>
            ${r.stars ? `<span class="review-stars">${'★'.repeat(Math.min(5, r.stars))}</span>` : ''}
          </div>
          ${r.title ? `<div style="font-weight:600;font-size:0.85rem;margin-bottom:4px">${escapeHtml(r.title)}</div>` : ''}
          <p style="margin:0;color:var(--text-secondary);font-size:0.84rem;line-height:1.5">${escapeHtml(r.body)}</p>
        </div>
      `).join('')}
      ${item.reviews.length > 3 ? `<button type="button" class="btn-glass" id="watch-reviews-more" style="min-height:38px;margin-top:10px">${showAllReviews ? 'Show fewer' : `Show all ${item.reviews.length} reviews`}</button>` : ''}
    `;
    slot.querySelector('#watch-reviews-more')?.addEventListener('click', () => {
      showAllReviews = !showAllReviews;
      drawReviews();
    });
  };
  // Start playback first — reviews/related must never block the player.
  renderPlaylist();
  applySource(activeVariant, 0, true);
  showHud();
  ambientTimer = setInterval(sampleAmbientColor, 550);
  drawReviews();
  loadUpNext();

  return () => {
    cleanupDescTranslate();
    clearTimeout(hudTimer);
    clearInterval(ambientTimer);
    clearInterval(autoNextTimer);
    window.removeEventListener('keydown', onKeyDown);
    video.pause();
    video.removeAttribute('src');
    video.load();
  };
}
