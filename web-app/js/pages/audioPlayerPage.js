/**
 * Full-Bleed Studio Audiobook & Audio Player (/audio/:identifier)
 * Connects directly to persistent global audioEngine so audio stays alive when navigating away!
 * Features:
 * - Frosted top bar: Minimize, NOW PLAYING • X/Y, Voice-Reactive Wave Toggle, Download, Share
 * - Cover art rotates very slowly (48s/rev) ONLY while audio is actually
 *   playing; paused/ended/buffering/reduced-motion = perfectly still
 * - Real-Time Circular Voice-Reactive Canvas Visualizer
 * - Scrubber, -10s, Prev, Play/Pause, Next, +10s, Speed Selector, Sleep Timer Modal
 * - High-Craft Cleaned Chapters & Tracks Drawer
 */
import { getItemMetadata, getArchiveDetailsUrl } from '../services/archiveApi.js?v=20261222c';
import { getCleanFormatLabel, isBrowserPlayableAudio } from '../utils/fileGrouper.js?v=20261222c';
import { audioEngine } from '../components/audioEngine.js?v=20261222c';
import { libraryStore } from '../store/libraryStore.js?v=20261222c';
import { escapeHtml, formatTimecode, getInitials, icon } from '../utils/format.js?v=20261222c';
import { updatePageSeo, reviewJsonLd, isoDurationFromSeconds, siteOrigin } from '../utils/seo.js?v=20261222c';
import { openModal, shareItem, showToast } from '../components/ui.js?v=20261222c';
import { bindDescriptionTranslate } from '../components/descriptionTranslate.js?v=20261222c';
import { audioSkeletonHtml } from './itemSkeleton.js?v=20261222c';
import { trackEvent } from '../services/analytics.js?v=20261222c';
import { taxonomySlug } from '../services/slug.js?v=20261222c';


const AUDIO_SPEEDS = [0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0];
const SLEEP_OPTIONS = [
  { v: '5', l: '5 Minutes' }, { v: '10', l: '10 Minutes' },
  { v: '15', l: '15 Minutes' }, { v: '30', l: '30 Minutes' },
  { v: '60', l: '60 Minutes' }, { v: 'track', l: 'End of Chapter' },
  { v: 'off', l: 'Turn Off Timer' }
];
/**
 * MAIN COVER eager load (user order 2026-12-19: the main cover
 * loads FIRST — reversing the v1.10.2 lazy main cover; everything
 * else stays loading="lazy") — same pattern as
 * itemDetailsPage.js bindEagerMainCover, for the vinyl disc.
 *
 * The cover <img> renders WITH src in the markup below,
 * loading="eager" fetchpriority="high" decoding="async", so the
 * fetch starts the moment the stage is inserted — no
 * IntersectionObserver / requestIdleCallback / rAF deferral. On a
 * direct load the server has already preloaded the same URL
 * (functions/[[path]].js, services/img/<id>). The blurred stage
 * backdrop shares the cover URL and is set inline in the markup
 * too (same bytes, no second download).
 *
 * The disc is fixed-size, so the gradient + initials placeholder
 * behind the img paints instantly with zero CLS and the cover
 * fades in over it — this binder only flips .is-loaded/.is-error
 * for that fade, including the already-cached case.
 * Error: one retry, then the placeholder (initials) stays as the
 * disc art — never a broken-image icon.
 * Adult items never reach here unconfirmed (adultGate wraps the
 * route; safeModeGuard wraps it too), so no adult cover is
 * rendered through this path. (The server preload is
 * pattern-based with no metadata fetch; see functions/[[path]].js.)
 * Returns a no-op cleanup for route teardown symmetry.
 */
function bindEagerMainCover(root, identifier) {
  const box = root.querySelector('.vinyl-disc.cover-lazy-box');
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
    // Retry the real cover once (transient network error must not
    // hide a cover that exists); after that the placeholder stays.
    if (!img.dataset.retriedCover && identifier) {
      img.dataset.retriedCover = '1';
      img.src = `https://archive.org/services/img/${encodeURIComponent(identifier)}?retry=1`;
    } else if (!box.classList.contains('is-loaded')) {
      box.classList.add('is-error');
    }
  });
  // Preloaded/cached cover may already be complete before this
  // binder runs (same synchronous render) — fade it in now.
  if (img.complete && img.naturalWidth > 0) markLoaded();
  return () => {};
}

const fmtCountdown = (sec) => {
  const t = Math.max(0, Math.round(Number(sec) || 0));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), ss = t % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? `${h}:` : ''}${mm}:${String(ss).padStart(2, '0')}`;
};

export async function renderAudioPlayerPage({ root, params, navigate }) {
  const id = params.id;
  root.classList.add('full-bleed');
  root.innerHTML = audioSkeletonHtml();

  let item;
  try {
    item = await getItemMetadata(id);
  } catch (err) {
    root.classList.remove('full-bleed');
    root.innerHTML = `<div class="empty-state" style="margin:32px auto;max-width:520px"><h3>Audio unavailable</h3><p>${escapeHtml(err.message)}</p><a href="/audio" class="btn-gold" data-nav>Browse Audio</a></div>`;
    return;
  }

  // Whole-book .m4b duplicates (no duration, octet-stream) sit ahead of
  // chapter MP3s and do not play — drop when chapter tracks exist.
  const chapterGroups = item.audios.filter((g) => !g.variants.every((f) => /\.m4b$/i.test(f.name || '')));
  const tracks = (chapterGroups.length ? chapterGroups : item.audios)
    .map((g) => {
      const playable = g.variants.filter(isBrowserPlayableAudio);
      return {
        ...g,
        variants: playable.length ? playable : g.variants,
        defaultFile: (playable.length ? playable : g.variants)[0]
      };
    })
    .filter((g) => g.variants.length > 0);

  if (!tracks.length) {
    root.classList.remove('full-bleed');
    root.innerHTML = `
      <div style="max-width:760px;margin:0 auto">
        <div style="border-radius:18px;overflow:hidden;background:#000;aspect-ratio:16/9">
          <iframe src="https://archive.org/embed/${encodeURIComponent(item.identifier)}" title="${escapeHtml(item.title)}" style="width:100%;height:100%;border:0" allowfullscreen loading="eager"></iframe>
        </div>
        <h1 style="font-family:var(--font-editorial);font-size:1.35rem;margin:18px 0 6px">${escapeHtml(item.title)}</h1>
        <p style="color:var(--text-muted);margin:0 0 16px">Playing via the Internet Archive player — no directly streamable tracks were found.</p>
        ${(item.description || '').trim().length >= 20 ? `<p id="aud-fb-desc-text" style="color:var(--text-secondary);font-size:0.9rem;white-space:pre-line;line-height:1.7;margin:0 0 16px">${escapeHtml(item.description)}</p>` : ''}
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <a href="/item/${encodeURIComponent(item.identifier)}" class="btn-gold" data-nav>Open Item Details</a>
          <a href="${getArchiveDetailsUrl(item.identifier)}" target="_blank" rel="noopener noreferrer" class="btn-glass">View on Archive.org</a>
          <a href="/audio" class="btn-glass" data-nav>Browse Audio</a>
        </div>
      </div>
    `;
    // Analytics: cross-origin embed play cannot be observed, so count
    // the embed render once, flagged via player/detected (the native
    // path is counted in audioEngine's 'play' listener instead).
    try {
      trackEvent('audio_play', {
        item_id: item.identifier, item_type: item.mediatype || 'audio',
        player: 'archive-embed', detected: 'render'
      });
    } catch { /* analytics never blocks playback */ }
    // Non-English UI: auto-translate description (title stays original).
    bindDescriptionTranslate(root, {
      selector: '#aud-fb-desc-text',
      identifier: item.identifier,
      text: item.description || ''
    });
    return;
  }

  updatePageSeo({
    title: `${item.title} — Studio Audio`,
    description: item.description || `Listen to ${item.title} by ${item.creator} on LibraVault.`,
    image: item.thumbnail,
    // Audiobook (a MediaObject subtype, so real archive.org
    // reviews are review-snippet eligible) — plain AudioObject
    // alone is not a Google rich-result type and the rendered
    // page reported "No items detected". updatePageSeo adds the
    // BreadcrumbList. Duration = sum of real track lengths.
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': item.mediatype === 'etree' ? 'MusicRecording' : 'Audiobook',
      name: item.title,
      description: (item.description || '').slice(0, 500)
        || `Listen to ${item.title} by ${item.creator} on LibraVault.`,
      url: `${siteOrigin()}/audio/${encodeURIComponent(item.identifier)}`,
      image: item.thumbnail,
      ...(item.mediatype === 'etree'
        ? { byArtist: { '@type': 'Person', name: item.creator } }
        : { author: { '@type': 'Person', name: item.creator },
            bookFormat: 'https://schema.org/AudiobookFormat' }),
      ...(item.publisher ? { publisher: { '@type': 'Organization', name: item.publisher } } : {}),
      ...(item.year ? { datePublished: item.year } : {}),
      ...(isoDurationFromSeconds(tracks.reduce(
        (a, t) => a + (Number(t.defaultFile?.durationSec) || 0), 0))
        ? { duration: isoDurationFromSeconds(tracks.reduce(
            (a, t) => a + (Number(t.defaultFile?.durationSec) || 0), 0)) } : {}),
      contentUrl: tracks[0].defaultFile.url,
      ...reviewJsonLd(item.reviews)
    }
  });

  // Start or attach to persistent global audio engine
  audioEngine.loadItem(item, tracks, null, true);

  let isSaved = libraryStore.isBookmarked(item.identifier);
  let rafId = null;

  root.innerHTML = `
    <div class="studio-audio-page fade-in-up">
      <!-- Left: Rotating Vinyl & Voice-Reactive Studio Stage -->
      <section class="studio-audio-stage">
        <!-- Main cover loads FIRST: backdrop + vinyl cover share the
             cover URL, both set immediately in markup (server
             preloads the same URL on direct load). -->
        <div class="hero-backdrop cover-lazy-backdrop" style="background-image:url(&quot;${escapeHtml(item.thumbnail)}&quot;)"></div>

        <div class="studio-top-strip">
          <button type="button" class="icon-btn" id="aud-minimize" title="Minimize to Mini Player" aria-label="Minimize player">${icon('back', 20)}</button>
          <span class="mono-tabular" id="aud-counter" style="font-size:0.74rem;letter-spacing:0.12em;color:var(--brand-gold);font-weight:700">NOW PLAYING • 1/${tracks.length}</span>
          <div style="display:flex;gap:6px">
            <button type="button" class="icon-btn" id="aud-wave-toggle" title="Toggle Voice-Reactive Wave" aria-label="Toggle audio wave visualizer">${icon('wave', 19)}</button>
            <a class="icon-btn" id="aud-dl-btn" href="${escapeHtml(tracks[0].defaultFile.url)}" download target="_blank" rel="noopener noreferrer" data-download-wait data-dl-name="${escapeHtml(tracks[0].defaultFile.name || '')}" data-dl-size="${tracks[0].defaultFile.size || ''}" title="Download chapter" aria-label="Download chapter">${icon('download', 19)}</a>
            <button type="button" class="icon-btn" id="aud-share-btn" title="Share audiobook" aria-label="Share">${icon('share', 19)}</button>
          </div>
        </div>

        <div class="vinyl-visualizer-stage">
          <canvas id="aud-vis-canvas" class="visualizer-canvas" width="280" height="280"></canvas>
          <div class="vinyl-disc cover-lazy-box" id="aud-vinyl-disc">
            <div class="cover-placeholder" aria-hidden="true">
              <span class="cover-placeholder-initials">${escapeHtml(getInitials(item.creator && item.creator !== 'Internet Archive' ? item.creator : item.title))}</span>
              <span class="cover-placeholder-title">${escapeHtml(item.title)}</span>
            </div>
            <img class="cover-lazy-img" src="${escapeHtml(item.thumbnail)}" alt="${escapeHtml(item.title)}" width="400" height="400" loading="eager" decoding="async" fetchpriority="high" />
          </div>
        </div>

        <div style="text-align:center;max-width:460px;z-index:2;width:100%">
          <h1 id="aud-track-title" class="line-clamp-2 audio-track-title" style="margin:0 0 6px;font-family:var(--font-editorial);font-size:1.35rem;line-height:1.25"></h1>
          <a href="/creator/${taxonomySlug('creator', item.creator)}" data-nav class="audio-creator-link" style="color:var(--brand-gold);font-family:var(--font-display);font-weight:600;font-size:0.9rem">
            ${escapeHtml(item.creator)} • ${escapeHtml(item.title)}
          </a>
        </div>

        <!-- Scrubber & Timecode -->
        <div style="width:100%;max-width:480px;z-index:2">
          <div class="cinema-scrubber-wrap">
            <div class="cinema-scrubber-rail">
              <div class="cinema-scrubber-played" id="aud-play-bar"></div>
            </div>
            <input type="range" id="aud-scrubber" class="cinema-scrubber-range" min="0" max="1000" value="0" aria-label="Audio timeline" />
          </div>
          <div style="display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:0.75rem;color:var(--text-secondary)">
            <span id="aud-cur-time">00:00</span>
            <span id="aud-dur-time">00:00</span>
          </div>
        </div>

        <!-- Transport Controls -->
        <div class="audio-controls-row">
          <button type="button" class="icon-btn" id="aud-rew10" aria-label="Rewind 10 seconds">${icon('rewind10', 20)}</button>
          <button type="button" class="icon-btn" id="aud-prev" aria-label="Previous track">${icon('prev', 20)}</button>
          <button type="button" class="cinema-play-main" id="aud-play-btn" aria-label="Play or pause">${icon('play', 26)}</button>
          <button type="button" class="icon-btn" id="aud-next" aria-label="Next track">${icon('next', 20)}</button>
          <button type="button" class="icon-btn" id="aud-fwd10" aria-label="Forward 10 seconds">${icon('forward10', 20)}</button>
        </div>

        <!-- Secondary Studio Strip: Speed, Sleep Timer, Bookmark, Item Details -->
        <div class="pill-strip" style="z-index:2;width:100%">
          <button type="button" class="chip-pill mono-tabular" id="aud-speed-btn" title="Playback speed (tap to change, saved on this device)" aria-label="Playback speed">1x Speed</button>
          <button type="button" class="chip-pill" id="aud-sleep-btn">${icon('clock', 15)} <span id="aud-sleep-lbl">Sleep Timer</span></button>
          <button type="button" class="chip-pill ${isSaved ? 'active' : ''}" id="aud-save-btn">${icon(isSaved ? 'bookmarkFill' : 'bookmark', 15)} <span id="aud-save-lbl">${isSaved ? 'Saved' : 'Save'}</span></button>
          <a href="/item/${encodeURIComponent(item.identifier)}" class="chip-pill" data-nav>${icon('files', 15)} Details</a>
        </div>
      </section>

      <!-- Right: High-Craft Chapters & Tracks Drawer -->
      <aside class="audio-chapters-panel">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
          <div>
            <div class="section-eyebrow" style="color:var(--accent-audio)">Studio Chapters</div>
            <h2 style="margin:0;font-family:var(--font-display);font-size:1.12rem">${tracks.length} ${tracks.length === 1 ? 'Track' : 'Chapters & Tracks'}</h2>
          </div>
          <a href="${getArchiveDetailsUrl(item.identifier)}" target="_blank" rel="noopener noreferrer" class="icon-btn" title="Open on Archive.org" aria-label="Open on Archive.org">${icon('external', 18)}</a>
        </div>
        <div class="chapter-list" id="aud-chapter-list"></div>
      </aside>
    </div>
    ${(item.description || '').trim().length >= 20 ? `
    <div style="max-width:var(--content-max);margin:0 auto;padding:0 var(--gutter,24px) 28px">
      <section class="surface-card" style="margin:0">
        <h3>About This Work</h3>
        <p id="aud-desc-text" style="margin:0;color:var(--text-secondary);font-size:0.9rem;white-space:pre-line;line-height:1.7">${escapeHtml(item.description)}</p>
      </section>
    </div>` : ''}
  `;

  const cancelEagerCover = bindEagerMainCover(root, item.identifier);
  const canvas = root.querySelector('#aud-vis-canvas');
  const ctx = canvas.getContext('2d');
  const vinyl = root.querySelector('#aud-vinyl-disc');
  const playBtn = root.querySelector('#aud-play-btn');
  const waveBtn = root.querySelector('#aud-wave-toggle');
  const scrubber = root.querySelector('#aud-scrubber');
  const playBar = root.querySelector('#aud-play-bar');
  const curTimeEl = root.querySelector('#aud-cur-time');
  const durTimeEl = root.querySelector('#aud-dur-time');
  const counterEl = root.querySelector('#aud-counter');
  const trackTitleEl = root.querySelector('#aud-track-title');
  const dlBtn = root.querySelector('#aud-dl-btn');
  const speedBtn = root.querySelector('#aud-speed-btn');
  const sleepLbl = root.querySelector('#aud-sleep-lbl');
  const chapterListEl = root.querySelector('#aud-chapter-list');

  const renderChapters = (snap) => {
    chapterListEl.innerHTML = tracks.map((t, idx) => {
      const isActive = snap.item?.identifier === item.identifier && snap.trackIndex === idx;
      return `
        <button type="button" class="chapter-row ${isActive ? 'active' : ''}" data-tidx="${idx}">
          <span class="chapter-num">${idx + 1}</span>
          <div style="min-width:0;flex:1">
            <div class="text-truncate" style="font-weight:700;font-size:0.88rem">${escapeHtml(t.displayName)}</div>
            <div class="mono-tabular" style="font-size:0.72rem;color:var(--text-muted)">
              ${escapeHtml(getCleanFormatLabel(t.defaultFile))}${t.defaultFile.durationSec ? ` • ${formatTimecode(t.defaultFile.durationSec)}` : ''}
            </div>
          </div>
          ${isActive && snap.isActuallyPlaying ? '<span class="eq-bars"><i></i><i></i><i></i></span>' : icon('play', 16)}
        </button>
      `;
    }).join('');

    chapterListEl.querySelectorAll('[data-tidx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audioEngine.loadItem(item, tracks, Number(btn.dataset.tidx), true);
      });
    });
  };

  let lastRenderedTrackIdx = -1;
  let lastPlayingState = null;

  const syncUi = (snap) => {
    if (!snap.item || snap.item.identifier !== item.identifier) return;
    counterEl.innerHTML = `<span class="aud-counter-label">NOW PLAYING • </span>${snap.trackIndex + 1}/${tracks.length}`;
    trackTitleEl.textContent = snap.currentTrack ? snap.currentTrack.displayName : item.title;
    if (snap.currentTrack) { dlBtn.href = snap.currentTrack.defaultFile.url; dlBtn.dataset.dlName = snap.currentTrack.defaultFile.name || ''; dlBtn.dataset.dlSize = snap.currentTrack.defaultFile.size || ''; }

    // Spin only while sound is actually playing (not paused/ended/buffering)
    vinyl.classList.toggle('playing', snap.isActuallyPlaying);
    playBtn.innerHTML = icon(snap.isPlaying ? 'pause' : 'play', 26);
    waveBtn.classList.toggle('active', snap.visualizerEnabled);
    speedBtn.textContent = `${snap.speed}x Speed`;
    speedBtn.setAttribute('aria-label', `Playback speed ${snap.speed}x — tap to change`);

    if (snap.sleepEndOfTrack) sleepLbl.textContent = 'Sleep: End of Chapter';
    else if (snap.sleepEndAt) {
      sleepLbl.textContent = `Sleep ${fmtCountdown(snap.sleepRemainingSec)}`;
    } else sleepLbl.textContent = 'Sleep Timer';
    root.querySelector('#aud-sleep-btn')?.classList.toggle('active',
      Boolean(snap.sleepEndAt || snap.sleepEndOfTrack));

    curTimeEl.textContent = formatTimecode(snap.currentTime);
    durTimeEl.textContent = formatTimecode(snap.duration);
    const pct = snap.duration > 0 ? Math.min(100, (snap.currentTime / snap.duration) * 100) : 0;
    playBar.style.width = `${pct}%`;
    scrubber.value = String(Math.round((pct / 100) * 1000));

    if (lastRenderedTrackIdx !== snap.trackIndex || lastPlayingState !== snap.isActuallyPlaying) {
      lastRenderedTrackIdx = snap.trackIndex;
      lastPlayingState = snap.isActuallyPlaying;
      renderChapters(snap);
    }
  };

  // Real-time circular Voice-Reactive Visualizer around the cover art.
  // No motion at all for reduced-motion users, and only while truly playing.
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const drawVisualizer = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const snap = audioEngine.getSnapshot();
    if (!reducedMotion.matches && snap.visualizerEnabled && snap.isActuallyPlaying && snap.item?.identifier === item.identifier) {
      const bars = 40;
      const levels = audioEngine.sampleVisualizerLevels(bars);
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const baseR = 104;
      for (let i = 0; i < bars; i++) {
        const angle = (i / bars) * Math.PI * 2 - Math.PI / 2;
        const len = 8 + levels[i] * 28;
        const x1 = cx + Math.cos(angle) * baseR;
        const y1 = cy + Math.sin(angle) * baseR;
        const x2 = cx + Math.cos(angle) * (baseR + len);
        const y2 = cy + Math.sin(angle) * (baseR + len);
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(245, 183, 73, 0.88)' : 'rgba(79, 209, 165, 0.72)';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }
    rafId = requestAnimationFrame(drawVisualizer);
  };
  rafId = requestAnimationFrame(drawVisualizer);

  // Control bindings
  root.querySelector('#aud-minimize')?.addEventListener('click', () => {
    navigate('/audio');
  });
  waveBtn.addEventListener('click', () => {
    audioEngine.toggleVisualizer();
    showToast(audioEngine.visualizerEnabled ? 'Voice-reactive wave ON' : 'Voice-reactive wave OFF');
  });
  root.querySelector('#aud-share-btn')?.addEventListener('click', () => shareItem({ title: item.title }));
  playBtn.addEventListener('click', () => audioEngine.togglePlay());
  root.querySelector('#aud-rew10')?.addEventListener('click', () => audioEngine.seekBy(-10));
  root.querySelector('#aud-fwd10')?.addEventListener('click', () => audioEngine.seekBy(10));
  root.querySelector('#aud-prev')?.addEventListener('click', () => audioEngine.prevTrack());
  root.querySelector('#aud-next')?.addEventListener('click', () => audioEngine.nextTrack());

  scrubber.addEventListener('input', () => {
    const snap = audioEngine.getSnapshot();
    if (snap.duration > 0) {
      audioEngine.seekTo((Number(scrubber.value) / 1000) * snap.duration);
    }
  });

  speedBtn.addEventListener('click', () => {
    const cur = audioEngine.getSnapshot().speed;
    const idx = AUDIO_SPEEDS.indexOf(cur);
    const next = AUDIO_SPEEDS[(idx >= 0 ? idx + 1 : AUDIO_SPEEDS.indexOf(1.0)) % AUDIO_SPEEDS.length];
    audioEngine.setSpeed(next);
    showToast(`Audio speed: ${next}x (saved on this device)`);
  });

  root.querySelector('#aud-sleep-btn')?.addEventListener('click', () => {
    const snap = audioEngine.getSnapshot();
    const activeVal = snap.sleepEndOfTrack ? 'track'
      : snap.sleepMinutes ? String(snap.sleepMinutes) : 'off';
    openModal('Sleep Timer', `
      <p style="margin:0 0 12px;font-size:.88rem;color:var(--text-secondary);line-height:1.6">
        ${snap.sleepEndAt
          ? `Timer running — pauses in <strong class="mono-tabular">${fmtCountdown(snap.sleepRemainingSec)}</strong>, fading out over the last 10 seconds.`
          : snap.sleepEndOfTrack
            ? 'Timer running — fades out and stops at the end of this chapter.'
            : 'Playback fades out gently, then pauses. Pick a time:'}
      </p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        ${SLEEP_OPTIONS.map((opt) => `
        <button type="button" class="btn-glass" data-sleep="${opt.v}"
          aria-pressed="${opt.v === activeVal}"
          style="${opt.v === activeVal && opt.v !== 'off' ? 'border-color:var(--brand-gold);color:var(--brand-gold);font-weight:800' : ''}${opt.v === 'off' ? ';grid-column:1/-1' : ''}">
          ${opt.l}${opt.v === activeVal && opt.v !== 'off' ? ' ✓' : ''}
        </button>`).join('')}
      </div>
    `, (modalEl, close) => {
      modalEl.querySelectorAll('[data-sleep]').forEach((b) => {
        b.addEventListener('click', () => {
          audioEngine.setSleepTimer(b.dataset.sleep);
          close();
        });
      });
    });
  });
  root.querySelector('#aud-save-btn')?.addEventListener('click', (e) => {
    isSaved = libraryStore.toggleBookmark(item);
    e.currentTarget.classList.toggle('active', isSaved);
    root.querySelector('#aud-save-lbl').textContent = isSaved ? 'Saved' : 'Save';
    showToast(isSaved ? 'Saved to My Library' : 'Removed from Saved');
  });

  const unsub = audioEngine.subscribe(syncUi);
  syncUi(audioEngine.getSnapshot());
  audioEngine.renderMiniPlayer();

  // Non-English UI: auto-translate description (title stays original).
  const cleanupDescTranslate = bindDescriptionTranslate(root, {
    selector: '#aud-desc-text',
    identifier: item.identifier,
    text: item.description || ''
  });

  return () => {
    cancelEagerCover();
    cleanupDescTranslate();
    cancelAnimationFrame(rafId);
    unsub();
    root.classList.remove('full-bleed');
    setTimeout(() => audioEngine.renderMiniPlayer(), 0);
  };
}
