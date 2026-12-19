/**
 * Route loading skeletons for item routes (/item, /book, /software,
 * /read, /watch, /audio, /image).
 *
 * One shared markup source for every stage of the load, so the page
 * never flashes a "checking" card between skeletons:
 *   index.html boot swap (inline copy of this markup, first paint)
 *   -> adultGate / safeModeGuard while metadata is verified
 *   -> the page handler itself while its metadata call resolves
 *   -> final page.
 * Guard and handler render byte-identical skeleton DOM, and each
 * skeleton reuses the final layout's own classes (.detail-hero,
 * .detail-cover-box, .shelf-rail, .watch-grid, .studio-audio-page,
 * .reader-shell, .lightbox-layout) so geometry — cover box, title /
 * meta bars, action buttons, Similar rail — matches the loaded page
 * at every width and in both themes (shimmer vars are theme-scoped).
 * No visible loading text: a screen-reader-only status line only.
 * On waits over ~300ms a small branded badge (book -> video -> audio
 * CSS cycle, css/components.css .lv-brand-loader) fades in over the
 * skeleton; skeleton roots carry data-lv-loading so the badge timer
 * below can follow boot -> gate -> handler repaints without ever
 * restarting the animation or shifting layout.
 * Real failures still get the friendly error / retry cards in the
 * gate and page modules — this file is loading state only.
 *
 * Pure string builders, no imports: the guards load eagerly with
 * app.js, so this must stay tiny and dependency-free. Card markup
 * mirrors components/ui.js renderSkeletonCards (same classes/bars);
 * keep the two in sync if card geometry changes.
 */

const srStatus = (label) =>
  `<p class="sr-only" role="status" aria-live="polite">${label}</p>`;

/** Skeleton media cards — identical geometry to ui.js renderSkeletonCards. */
export function skeletonCardsHtml(count = 6, mediatype = 'texts') {
  const typeClass = {
    movies: 'is-video', video: 'is-video',
    audio: 'is-audio', etree: 'is-audio',
    image: 'is-image', software: 'is-software'
  }[mediatype] || '';
  return Array.from({ length: count }).map(() => `
    <div class="media-card ${typeClass}" aria-hidden="true">
      <div class="media-thumb-wrap skeleton"></div>
      <div class="media-card-body">
        <div class="skeleton" style="height:38px;width:86%"></div>
        <div class="skeleton" style="height:14px;width:58%;margin-top:4px"></div>
        <div class="skeleton" style="height:14px;width:42%;margin-top:6px"></div>
      </div>
    </div>`).join('');
}

/**
 * Item details (/item, /book, /software): hero (cover left, title /
 * meta / primary action / quick tiles / collection bars — heights in
 * css/components.css .detail-skeleton-info) + Similar Works section
 * in its final position, with the real static head text (exact
 * geometry) and a shelf rail of skeleton cards, so the loaded hero
 * and rail land exactly where the skeleton already sits (CLS 0).
 */
export function itemDetailsSkeletonHtml(mediatype = 'texts') {
  return `
    ${srStatus('Loading this work…')}
    <div class="detail-hero" data-lv-loading aria-hidden="true">
      <div class="detail-cover-box skeleton"></div>
      <div class="detail-info detail-skeleton-info">
        <div class="skeleton sk-top" style="width:150px;max-width:100%;border-radius:999px"></div>
        <div class="skeleton sk-title" style="width:82%"></div>
        <div class="skeleton sk-creator" style="width:220px;max-width:100%;border-radius:999px"></div>
        <div class="skeleton sk-follow" style="width:110px;max-width:100%;border-radius:999px"></div>
        <div class="skeleton sk-chips" style="width:min(420px,100%);border-radius:999px"></div>
        <div class="skeleton sk-primary" style="width:min(380px,100%)"></div>
        ${mediatype === 'software' ? '' : '<div class="skeleton sk-affiliate" aria-hidden="true"></div>'}
        <div class="skeleton sk-tiles" style="width:min(520px,100%)"></div>
        <div class="skeleton sk-collection" style="width:min(440px,100%)"></div>
      </div>
    </div>
    <section class="detail-similar" aria-hidden="true">
      <div class="section-head">
        <div>
          <div class="section-eyebrow">Continue Discovering</div>
          <h2 class="section-title">Similar Works</h2>
        </div>
      </div>
      <div class="shelf-rail">${skeletonCardsHtml(6, mediatype)}</div>
    </section>`;
}

/**
 * Watch (/watch): mirrors the final watch-grid children one-for-one
 * (stage / badge+title / creator row / action pills / description
 * card, aside > Up Next card) so the <=1024px flex reorder in
 * players.css (display:contents + order) places every skeleton block
 * exactly where its final block lands. The old single title card +
 * bare .surface-card aside collapsed under display:contents (aside
 * height 0) and left Up Next ~91px too high on mobile. Bar heights
 * in players.css (.watch-skel-*); Up Next rows reuse .upnext-skel,
 * the same reserve the final page's own loading rows use.
 */
export function watchSkeletonHtml() {
  return `
    ${srStatus('Loading video…')}
    <div class="watch-grid" data-lv-loading aria-hidden="true">
      <div style="min-width:0">
        <div class="cinema-stage skeleton"></div>
        <div style="margin-top:16px">
          <div class="skeleton" style="height:25px;width:150px;max-width:100%;margin-bottom:6px;border-radius:999px"></div>
          <div class="skeleton watch-skel-title" style="width:82%"></div>
        </div>
        <div style="height:73px;display:flex;align-items:center"><div class="skeleton" style="height:44px;width:min(420px,100%);border-radius:999px"></div></div>
        <div class="skeleton watch-skel-pills" style="width:min(520px,100%);border-radius:999px"></div>
        <section class="surface-card">
          <div class="skeleton" style="height:28px;width:120px;margin-bottom:12px"></div>
          <div class="skeleton" style="height:25px;width:92%"></div>
        </section>
      </div>
      <aside style="min-width:0">
        <section class="surface-card">
          <div class="skeleton" style="height:28px;width:120px;margin-bottom:12px"></div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <div class="skeleton upnext-skel"></div>
            <div class="skeleton upnext-skel"></div>
            <div class="skeleton upnext-skel"></div>
          </div>
        </section>
      </aside>
    </div>`;
}

/** Audio (/audio, full-bleed): studio stage + chapters panel. */
export function audioSkeletonHtml() {
  return `
    ${srStatus('Loading audio…')}
    <div class="studio-audio-page" data-lv-loading aria-hidden="true">
      <div class="studio-audio-stage skeleton" style="min-height:540px">
        <div class="skeleton" style="width:min(280px,78vw);aspect-ratio:1/1;border-radius:50%"></div>
        <div class="skeleton" style="height:28px;width:min(380px,86%)"></div>
        <div class="skeleton" style="height:18px;width:min(240px,64%)"></div>
        <div class="skeleton" style="height:56px;width:min(420px,92%);border-radius:999px"></div>
      </div>
      <div class="audio-chapters-panel skeleton" style="min-height:540px">
        <div class="skeleton" style="height:22px;width:150px;margin-bottom:14px"></div>
        <div class="skeleton" style="height:54px;margin-bottom:8px"></div>
        <div class="skeleton" style="height:54px;margin-bottom:8px"></div>
        <div class="skeleton" style="height:54px;margin-bottom:8px"></div>
        <div class="skeleton" style="height:54px"></div>
      </div>
    </div>`;
}

/** Reader (/read, full-bleed): reader bar + page frame. */
export function readerSkeletonHtml() {
  return `
    ${srStatus('Loading book…')}
    <div class="reader-shell" data-lv-loading aria-hidden="true">
      <div class="reader-bar">
        <div class="skeleton" style="height:40px;width:min(320px,58vw);border-radius:999px"></div>
        <div class="skeleton" style="height:40px;width:min(300px,52vw);border-radius:999px"></div>
      </div>
      <div class="reader-frame-wrap">
        <div class="skeleton" style="flex:1;min-height:0;border-radius:var(--radius-md)"></div>
      </div>
    </div>`;
}

/** Image (/image): lightbox stage + metadata aside. */
export function imageSkeletonHtml() {
  return `
    ${srStatus('Loading image…')}
    <div class="lightbox-layout" data-lv-loading aria-hidden="true">
      <div style="min-width:0">
        <div class="lightbox-stage skeleton"></div>
      </div>
      <aside class="surface-card" style="margin:0;align-self:start">
        <div class="skeleton" style="height:14px;width:46%"></div>
        <div class="skeleton" style="height:30px;width:88%;margin-top:12px"></div>
        <div class="skeleton" style="height:44px;width:200px;max-width:100%;margin-top:14px;border-radius:999px"></div>
        <div class="skeleton" style="height:14px;width:96%;margin-top:18px"></div>
        <div class="skeleton" style="height:14px;width:92%;margin-top:8px"></div>
        <div class="skeleton" style="height:14px;width:70%;margin-top:8px"></div>
        <div class="skeleton" style="height:50px;margin-top:18px;border-radius:999px"></div>
        <div class="skeleton" style="height:50px;margin-top:10px;border-radius:999px"></div>
      </aside>
    </div>`;
}

/**
 * Skeleton for an item route pathname, or null for non-item routes.
 * Pathname (not gate kind) decides: /book is item details while
 * /read is the reader, though both gates call them kind 'read'.
 */
export function routeSkeletonHtml(pathname = '') {
  const p = String(pathname || '').split('?')[0];
  if (/^\/watch\//.test(p)) return watchSkeletonHtml();
  if (/^\/audio\//.test(p)) return audioSkeletonHtml();
  if (/^\/read\//.test(p)) return readerSkeletonHtml();
  if (/^\/image\//.test(p)) return imageSkeletonHtml();
  if (/^\/software\//.test(p)) return itemDetailsSkeletonHtml('software');
  if (/^\/(item|book)\//.test(p)) return itemDetailsSkeletonHtml('texts');
  return null;
}

/** Full-bleed routes size their own shell (audio stage / reader). */
export function isFullBleedRoute(pathname = '') {
  return /^\/(audio|read)\//.test(String(pathname || '').split('?')[0]);
}

/**
 * Paint the route skeleton into #page-root. Returns false when the
 * pathname is not an item route (caller keeps its own fallback).
 */
export function renderRouteSkeleton(root, pathname) {
  const html = routeSkeletonHtml(pathname);
  if (!html || !root) return false;
  root.classList?.toggle('full-bleed', isFullBleedRoute(pathname));
  root.innerHTML = html;
  return true;
}

/* ------------------------------------------------------------------ *
 * Branded loading badge: book opens + pages flip, then (longer waits)
 * video, then audio, looping — pure CSS cycle in css/components.css
 * (.lv-brand-loader). This module only times it:
 *   - skeleton present for >300ms  -> badge fades in (no flash on
 *     fast loads; content that lands sooner never shows it)
 *   - skeleton replaced by content / gate / error card -> badge
 *     fades out and is removed, so the next wait restarts at the book
 * The badge lives on <body>, outside #page-root, so the boot -> gate
 * -> handler skeleton repaints (identical innerHTML swaps) never
 * restart the animation or the 300ms timer. Fixed position +
 * pointer-events none + opacity/transform only: CLS 0, and the
 * skeleton underneath stays fully visible around it.
 * Download preparing carries the same data-lv-loading marker
 * (js/pages/downloadPage.js), so it gets the badge too.
 * ------------------------------------------------------------------ */

const LOADER_SHOW_DELAY_MS = 300;
const LOADER_FADE_MS = 380;

const brandLoaderHtml = () => `
  <div class="lv-load-stage">
    <div class="lv-load-shadow"></div>
    <div class="lv-load-scene lv-load-book">
      <div class="lv-book">
        <div class="lv-book-board"></div>
        <div class="lv-book-page-base is-left"></div>
        <div class="lv-book-page-base is-right"></div>
        <div class="lv-page lv-page-1"><div class="lv-page-face"></div><div class="lv-page-face is-back"></div></div>
        <div class="lv-page lv-page-2"><div class="lv-page-face"></div><div class="lv-page-face is-back"></div></div>
        <div class="lv-page lv-page-3"><div class="lv-page-face"></div><div class="lv-page-face is-back"></div></div>
        <div class="lv-book-spine"></div>
        <div class="lv-book-cover">
          <div class="lv-book-cover-face"><b>L</b></div>
          <div class="lv-book-cover-face is-back"></div>
        </div>
      </div>
    </div>
    <div class="lv-load-scene lv-load-video">
      <div class="lv-film">
        <div class="lv-film-play"></div>
        <div class="lv-film-progress"><i></i></div>
      </div>
    </div>
    <div class="lv-load-scene lv-load-audio">
      <div class="lv-audio-row">
        <div class="lv-vinyl"></div>
        <div class="lv-wave"><i></i><i></i><i></i><i></i><i></i></div>
      </div>
    </div>
  </div>
  <div class="lv-load-brand">
    <span class="lv-load-mark">L</span>
    <span class="lv-load-wordmark">LIBRAVAULT</span>
  </div>
  <div class="lv-load-dots"><i></i><i></i><i></i></div>`;

let loaderEl = null;
let loaderOn = false;
let loaderShowTimer = 0;
let loaderRemoveTimer = 0;

function positionLoader(root) {
  if (!loaderEl || !root) return;
  // Centre on the content column (not the viewport) so the badge sits
  // over the skeleton on desktop too, sidebar included.
  const rect = root.getBoundingClientRect();
  if (rect.width > 0) loaderEl.style.left = `${rect.left + rect.width / 2}px`;
}

function showLoader(root) {
  if (!root?.querySelector('[data-lv-loading]')) return;
  if (!loaderEl) {
    loaderEl = document.createElement('div');
    loaderEl.className = 'lv-brand-loader';
    loaderEl.setAttribute('aria-hidden', 'true');
    loaderEl.innerHTML = brandLoaderHtml();
    document.body.appendChild(loaderEl);
  }
  positionLoader(root);
  // Next frame so the fade/scale transition runs from the hidden state.
  requestAnimationFrame(() => {
    if (!loaderEl) return;
    // Content may have landed between the timer and this frame.
    if (!root.querySelector('[data-lv-loading]')) {
      loaderEl.remove();
      loaderEl = null;
      return;
    }
    loaderOn = true;
    loaderEl.classList.add('is-on');
  });
}

function syncLoader(initialWaitMs = LOADER_SHOW_DELAY_MS) {
  const root = document.getElementById('page-root');
  if (!root) return;
  if (root.querySelector('[data-lv-loading]')) {
    clearTimeout(loaderRemoveTimer);
    loaderRemoveTimer = 0;
    if (loaderOn || loaderShowTimer) return;
    // Reappearing during fade-out: come straight back, cycle intact.
    const wait = loaderEl ? 0 : initialWaitMs;
    loaderShowTimer = setTimeout(() => {
      loaderShowTimer = 0;
      showLoader(root);
    }, wait);
  } else {
    clearTimeout(loaderShowTimer);
    loaderShowTimer = 0;
    if (loaderEl && loaderOn) {
      loaderOn = false;
      loaderEl.classList.remove('is-on');
      loaderRemoveTimer = setTimeout(() => {
        loaderRemoveTimer = 0;
        loaderEl?.remove();
        loaderEl = null;
      }, LOADER_FADE_MS);
    }
  }
}

try {
  const root = document.getElementById('page-root');
  if (root && typeof MutationObserver === 'function') {
    // childList only: every skeleton/content/gate swap replaces
    // #page-root's direct children, so subtree watching is unneeded.
    new MutationObserver(() => syncLoader()).observe(root, { childList: true });
    window.addEventListener('resize', () => {
      if (loaderOn) positionLoader(root);
    }, { passive: true });
    // A marker already present at module load is the index.html boot
    // skeleton; its wait started at navigation, so only the remainder
    // of the 300ms is owed.
    const bootWait = Math.max(0, LOADER_SHOW_DELAY_MS - performance.now());
    syncLoader(bootWait);
  }
} catch { /* loading badge is decorative — never break the page */ }
