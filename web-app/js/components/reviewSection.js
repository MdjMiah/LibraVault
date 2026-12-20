/**
 * LibraVault unified Reviews section for the single-item page.
 *
 * ONE mixed list (user order 2026-12-19): real archive.org community
 * reviews (from the metadata payload the page already fetched — no
 * extra request) + LibraVault's own reviews (this device's reviews
 * and the clearly-labelled seeded Demo reviews from
 * js/services/reviewService.js), newest first, each card carrying a
 * source badge ("archive.org" / "LibraVault"). One combined average
 * + count in the summary header. The write-a-review form sits above
 * the list and keeps its exact previous behaviour (local storage;
 * Firebase-ready shape in reviewService).
 *
 * Request optimisation (user order 2026-12-19):
 * - Lazy: the list/summary render only when the section nears the
 *   viewport (IntersectionObserver, 600px root margin). Avatar
 *   images are loading="lazy" on top of that.
 * - Limit: first 10 cards render; "আরো review দেখো" adds batches of
 *   10. The whole collection is never rendered at once, and when
 *   site reviews move to Firebase the same page size is the fetch
 *   limit (see loadMergedReviews — the single seam to swap).
 * - Cache: the archive.org review snapshot is cached per item in
 *   localStorage for 1 day (key below), so repeat views do not
 *   re-read it. The reader's own reviews always merge fresh from
 *   reviewService, so a just-written review appears instantly and
 *   is never hidden by the cache.
 * - Bots: a bot/crawler user-agent skips the lazy load entirely
 *   (reviews are not needed for SEO); functions/ bot rendering
 *   never calls Firebase or this code at all.
 */
import { escapeHtml, getInitials } from '../utils/format.js?v=20261220b';
import { authStore } from '../store/authStore.js?v=20261220b';
import { showToast } from './ui.js?v=20261220b';
import {
  listReviews, addReview, deleteLocalReview,
  REVIEW_MAX_BODY, REVIEW_MAX_TITLE, REVIEW_MAX_NAME
} from '../services/reviewService.js?v=20261220b';

export const REVIEW_FIRST_PAGE = 10;
export const REVIEW_PAGE_SIZE = 10;
export const REVIEW_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 1 day
export const reviewCacheKey = (identifier) =>
  `libravault_reviews_cache_v1:${String(identifier || '')}`;

/* ---------------- pure helpers (unit-tested) ---------------- */

/** Bot / crawler / preview user-agents never trigger a review load. */
export function isBotUserAgent(ua) {
  return /bot|crawler|spider|crawling|slurp|bingpreview|facebookexternalhit|whatsapp|telegrambot|discordbot|twitterbot|linkedinbot|embedly|quora link preview|pinterest|vkshare|headlesschrome|lighthouse|pagespeed/i
    .test(String(ua || ''));
}

/** Cache entry is usable only inside its 1-day TTL. */
export function isReviewCacheFresh(entry, now = Date.now()) {
  return Boolean(entry && Number(entry.savedAt) > 0
    && now - Number(entry.savedAt) < REVIEW_CACHE_TTL_MS
    && Array.isArray(entry.archive));
}

/**
 * Archive username for the profile picture, or '' for initials.
 * Authoritative source is reviewer_itemname ("@name", present on
 * newer reviews). Older reviews carry only the reviewer screen
 * name; a single username-shaped token is tried as the username
 * (the generic-placeholder check then falls back to initials).
 * Display names with spaces and email-shaped names never guess.
 */
export function reviewerAvatarUsername(review) {
  const itemname = String(review?.reviewerItemname || review?.reviewer_itemname || '').trim();
  const fromItem = /^@([A-Za-z0-9][A-Za-z0-9_.-]*)$/.exec(itemname)?.[1];
  if (fromItem) return fromItem;
  const name = String(review?.reviewer || review?.name || '').trim();
  if (/^[A-Za-z0-9][A-Za-z0-9_.-]{2,}$/.test(name)) return name;
  return '';
}

export function reviewerAvatarUrl(review) {
  const username = reviewerAvatarUsername(review);
  return username
    ? `https://archive.org/services/img/@${encodeURIComponent(username)}`
    : '';
}

/** archive.org serves these generic silhouettes when an account has
 *  no photo (verified by curl 2026-12-19: person2.png for older
 *  accounts, person2x.png for newer ones) — both mean "initials". */
export function isGenericAvatarSrc(src) {
  return /\/person2x?\.png(?:[?#]|$)/.test(String(src || ''));
}

/** "2023-08-10 04:44:28" / epoch ms -> timestamp, or 0 when unknown. */
export function reviewTimestamp(value) {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
  const raw = String(value || '').trim();
  if (!raw) return 0;
  const t = Date.parse(raw.replace(' ', 'T') + (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(raw) ? 'Z' : ''));
  return Number.isNaN(t) ? 0 : t;
}

/** Human date: "10 Aug 2023". Empty string when unknown. */
export function formatReviewDate(value) {
  const t = reviewTimestamp(value);
  if (!t) return '';
  return new Date(t).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
  });
}

/** Filled/empty stars + numeric rating. 0 stars = "No star rating"
 *  (17 of 111 Voynich reviews carry stars:"0" — real data). */
export function reviewStarsHtml(rating) {
  const n = Math.min(5, Math.max(0, Math.round(Number(rating) || 0)));
  if (!n) {
    return '<span class="lv-cr-nostars">No star rating</span>';
  }
  return `<span class="lv-cr-stars" role="img" aria-label="${n} out of 5 stars">`
    + `${'★'.repeat(n)}<span class="lv-cr-stars-empty" aria-hidden="true">${'★'.repeat(5 - n)}</span>`
    + `<span class="lv-cr-stars-num mono-tabular">${n}.0</span></span>`;
}

/** Normalise one archive.org review (archiveApi shape) for the list. */
export function normalizeArchiveReview(r, index = 0) {
  const rawName = String(r?.reviewer || 'Archive Reader').trim() || 'Archive Reader';
  // Email-shaped reviewer: show only the local part, initials avatar.
  const name = rawName.includes('@') ? rawName.split('@')[0] : rawName;
  return {
    id: `ia-${index}-${reviewTimestamp(r?.date) || index}`,
    source: 'archive',
    name,
    username: reviewerAvatarUsername(r),
    avatarUrl: reviewerAvatarUrl(r),
    rating: Math.min(5, Math.max(0, Math.round(Number(r?.stars) || 0))),
    title: String(r?.title || '').trim(),
    body: String(r?.body || '').trim(),
    createdAt: reviewTimestamp(r?.date),
    demo: false
  };
}

/** Normalise one LibraVault review (reviewService shape). */
export function normalizeSiteReview(r) {
  return {
    id: String(r?.id || ''),
    source: 'libravault',
    name: String(r?.name || 'Reader').trim() || 'Reader',
    username: '',
    avatarUrl: '',
    rating: Math.min(5, Math.max(0, Math.round(Number(r?.rating) || 0))),
    title: String(r?.title || '').trim(),
    body: String(r?.body || '').trim(),
    createdAt: reviewTimestamp(r?.createdAt),
    demo: Boolean(r?.demo)
  };
}

/**
 * The one mixed list: both sources together, newest first;
 * reviews without a date go last (stable within each group).
 */
export function mergeReviews(siteReviews, archiveReviews) {
  const rows = [
    ...(Array.isArray(siteReviews) ? siteReviews.map(normalizeSiteReview) : []),
    ...(Array.isArray(archiveReviews)
      ? archiveReviews.map((r, i) => (r && r.source === 'archive' ? r : normalizeArchiveReview(r, i)))
      : [])
  ];
  return rows
    .map((r, i) => ({ r, i }))
    .sort((a, b) => {
      const ta = a.r.createdAt || 0;
      const tb = b.r.createdAt || 0;
      if (ta !== tb) return tb - ta;
      return a.i - b.i;
    })
    .map(({ r }) => r);
}

/**
 * Combined summary over the mixed list: count = every review,
 * average/distribution over the rated ones only (stars:0 reviews
 * still count as reviews, they just carry no rating).
 */
export function combinedReviewSummary(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let total = 0;
  let rated = 0;
  for (const r of list) {
    const n = Math.min(5, Math.max(0, Math.round(Number(r?.rating) || 0)));
    if (!n) continue;
    distribution[n] += 1;
    total += n;
    rated += 1;
  }
  return {
    count: list.length,
    ratedCount: rated,
    average: rated ? Math.round((total / rated) * 10) / 10 : 0,
    distribution,
    archiveCount: list.filter((r) => r.source === 'archive').length,
    siteCount: list.filter((r) => r.source === 'libravault').length
  };
}

/** Long reviews clamp with an expand control; nothing is cut off. */
export const REVIEW_CLAMP_CHARS = 420;
export function isLongReview(body) {
  const text = String(body || '');
  return text.length > REVIEW_CLAMP_CHARS || text.split('\n').length > 7;
}

/** One professional review card. All archive/user text is escaped. */
export function reviewCardHtml(r, { highlight = false } = {}) {
  const initials = escapeHtml(getInitials(r.name || 'Reader') || 'R');
  const date = formatReviewDate(r.createdAt);
  const long = isLongReview(r.body);
  const sourceBadge = r.source === 'archive'
    ? '<span class="lv-cr-badge is-archive">archive.org</span>'
    : '<span class="lv-cr-badge is-site">LibraVault</span>';
  const extraBadges = [
    r.demo ? '<span class="lv-cr-badge is-demo">Demo</span>' : '',
    r.source === 'libravault' && !r.demo
      ? '<span class="lv-cr-badge is-you">Your review</span>' : ''
  ].join('');
  const usernameHtml = r.username && r.username.toLowerCase() !== String(r.name).toLowerCase()
    ? `<a class="lv-cr-username" href="https://archive.org/details/@${encodeURIComponent(r.username)}"
        target="_blank" rel="noopener noreferrer">@${escapeHtml(r.username)}</a>`
    : '';
  return `
  <article class="lv-cr-card${highlight ? ' is-new' : ''}" data-review-id="${escapeHtml(r.id)}">
    <div class="lv-cr-avatar" aria-hidden="true">
      <span class="avatar-circle">${initials}</span>
      ${r.avatarUrl ? `<img data-lv-avatar src="${escapeHtml(r.avatarUrl)}" alt="" width="46" height="46" loading="lazy" decoding="async" referrerpolicy="no-referrer" />` : ''}
    </div>
    <div class="lv-cr-main">
      <div class="lv-cr-top">
        <strong class="lv-cr-name">${escapeHtml(r.name)}</strong>
        ${usernameHtml}
        ${sourceBadge}${extraBadges}
        ${date ? `<time class="lv-cr-date" datetime="${escapeHtml(new Date(r.createdAt).toISOString().slice(0, 10))}">${escapeHtml(date)}</time>` : ''}
      </div>
      <div class="lv-cr-rating">${reviewStarsHtml(r.rating)}</div>
      ${r.title ? `<div class="lv-cr-title">${escapeHtml(r.title)}</div>` : ''}
      ${r.body ? `<p class="lv-cr-body${long ? ' is-clamped' : ''}">${escapeHtml(r.body)}</p>` : ''}
      ${long ? `<button type="button" class="lv-cr-expand" data-lv-expand aria-expanded="false">আরো পড়ো / Read more ▾</button>` : ''}
      ${r.source === 'libravault' && !r.demo ? `<button type="button" class="btn-glass lv-cr-delete" data-del-review="${escapeHtml(r.id)}"
        aria-label="Delete your review">Delete my review</button>` : ''}
    </div>
  </article>`;
}

/* ---------------- cache + data seam ---------------- */

function readReviewCache(identifier) {
  try {
    const entry = JSON.parse(localStorage.getItem(reviewCacheKey(identifier)) || 'null');
    return isReviewCacheFresh(entry) ? entry : null;
  } catch { return null; }
}

function writeReviewCache(identifier, archiveRows) {
  try {
    localStorage.setItem(reviewCacheKey(identifier), JSON.stringify({
      savedAt: Date.now(),
      archive: archiveRows
    }));
  } catch { /* storage full/blocked: reviews still render uncached */ }
}

/**
 * Build the merged list. Archive reviews ride the metadata payload
 * the details page already fetched (item.reviews) — zero extra
 * requests; the 1-day cache snapshot is preferred when fresh so
 * repeat views skip even re-normalising. Site reviews merge fresh
 * every time (local read today; when they move to Firebase this is
 * the one function that becomes a limited query — first page
 * REVIEW_FIRST_PAGE, then REVIEW_PAGE_SIZE per "show more" — and
 * the cache above is what keeps repeat views at 0 reads).
 */
export function loadMergedReviews(item) {
  const identifier = item?.identifier || '';
  const cached = readReviewCache(identifier);
  const archiveRows = cached
    ? cached.archive
    : (Array.isArray(item?.reviews) ? item.reviews : [])
      .map((r, i) => normalizeArchiveReview(r, i));
  if (!cached && identifier) writeReviewCache(identifier, archiveRows);
  return mergeReviews(listReviews(identifier), archiveRows);
}

/** Combined summary without rendering (hero rating chip). */
export function peekCombinedSummary(item) {
  try { return combinedReviewSummary(loadMergedReviews(item)); }
  catch { return combinedReviewSummary([]); }
}

/* ---------------- section markup ---------------- */

const inputStyle = 'width:100%;box-sizing:border-box;padding:11px 14px;border-radius:12px;'
  + 'border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-primary);'
  + 'font:inherit;font-size:.92rem';

const sectionCss = `
  .lv-cr-head{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
  .lv-cr-head-avg{font-size:.82rem;color:var(--brand-gold);font-weight:700}
  .lv-cr-summary{display:flex;gap:22px;flex-wrap:wrap;align-items:center;margin:4px 0 2px}
  .lv-cr-avg{text-align:center;min-width:104px}
  .lv-cr-avg-num{font-size:2.2rem;font-weight:800;line-height:1}
  .lv-cr-bars{flex:1;min-width:min(240px,100%)}
  .lv-cr-bar-row{display:flex;align-items:center;gap:8px;font-size:.78rem;color:var(--text-muted)}
  .lv-cr-bar{flex:1;height:7px;border-radius:99px;background:var(--pill-bg);overflow:hidden}
  .lv-cr-bar i{display:block;height:100%;background:var(--brand-gold);border-radius:99px}
  .lv-cr-avg-stars{position:relative;display:inline-block;color:var(--text-muted);opacity:.55;
    font-size:1rem;letter-spacing:2px;line-height:1}
  .lv-cr-avg-stars-fill{position:absolute;left:0;top:0;overflow:hidden;white-space:nowrap;
    color:var(--brand-gold);opacity:1}
  .lv-cr-src-note{font-size:.78rem;color:var(--text-muted);margin-top:6px;line-height:1.55}
  .lv-cr-form{margin:16px 0 4px;padding:16px;border:1px solid var(--card-border);
    border-radius:16px;background:var(--pill-bg)}
  .lv-cr-stars-input{display:inline-flex;gap:2px;align-items:center;flex-wrap:wrap}
  .lv-cr-star-btn{background:none;border:0;cursor:pointer;font-size:1.7rem;line-height:1;
    min-width:44px;min-height:44px;padding:4px 3px;color:var(--text-muted);opacity:.45;
    transition:transform .12s,opacity .12s,color .12s}
  .lv-cr-star-btn.on{color:var(--brand-gold);opacity:1}
  .lv-cr-star-btn:hover{transform:scale(1.12)}
  .lv-cr-star-btn:focus-visible,.lv-cr-expand:focus-visible,.lv-cr-more:focus-visible{
    outline:2px solid var(--brand-gold);outline-offset:2px;border-radius:8px}
  .lv-cr-list{display:flex;flex-direction:column;gap:12px;margin-top:16px}
  .lv-cr-card{display:flex;gap:13px;padding:16px;border:1px solid var(--card-border);
    border-radius:16px;background:var(--pill-bg);min-width:0}
  .lv-cr-card.is-new{border-color:var(--brand-gold-border)}
  .lv-cr-avatar{position:relative;width:46px;height:46px;flex:0 0 auto}
  .lv-cr-avatar .avatar-circle{position:absolute;inset:0;width:46px;height:46px;font-size:.92rem}
  .lv-cr-avatar img{position:absolute;inset:0;width:46px;height:46px;border-radius:50%;
    object-fit:cover;border:2px solid var(--brand-gold-border);background:var(--pill-bg)}
  .lv-cr-main{flex:1;min-width:0}
  .lv-cr-top{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
  .lv-cr-name{font-size:.94rem;overflow-wrap:anywhere}
  .lv-cr-username{font-size:.78rem;color:var(--text-muted);text-decoration:none;overflow-wrap:anywhere}
  .lv-cr-username:hover{color:var(--brand-gold);text-decoration:underline}
  .lv-cr-badge{font-size:.62rem;font-weight:800;letter-spacing:.07em;text-transform:uppercase;
    padding:3px 8px;border-radius:999px;white-space:nowrap}
  .lv-cr-badge.is-archive{color:var(--brand-sapphire,#72b8ff);
    border:1px solid var(--brand-sapphire,#72b8ff)}
  .lv-cr-badge.is-site{color:var(--brand-gold);border:1px solid var(--brand-gold-border)}
  .lv-cr-badge.is-demo{color:var(--text-muted);border:1px solid var(--card-border)}
  .lv-cr-badge.is-you{color:var(--brand-emerald,#4fd1a5);
    border:1px solid var(--brand-emerald,#4fd1a5)}
  .lv-cr-date{margin-left:auto;font-size:.76rem;color:var(--text-muted);white-space:nowrap}
  .lv-cr-rating{margin:4px 0 2px}
  .lv-cr-stars{color:var(--brand-gold);font-size:.95rem;letter-spacing:2px;
    display:inline-flex;align-items:center;gap:1px}
  .lv-cr-stars-empty{opacity:.32}
  .lv-cr-stars-num{font-size:.8rem;font-weight:700;letter-spacing:0;margin-left:7px}
  .lv-cr-nostars{font-size:.78rem;color:var(--text-muted);font-style:italic}
  .lv-cr-title{font-weight:700;font-size:.92rem;margin:4px 0 3px;overflow-wrap:anywhere;line-height:1.45}
  .lv-cr-body{margin:0;color:var(--text-secondary);font-size:.9rem;line-height:1.68;
    overflow-wrap:anywhere;white-space:pre-line}
  .lv-cr-body.is-clamped{display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden}
  .lv-cr-expand{background:none;border:0;cursor:pointer;color:var(--brand-gold);
    font:inherit;font-size:.84rem;font-weight:700;min-height:44px;padding:6px 4px;margin-top:2px}
  .lv-cr-delete{min-height:44px;padding:0 14px;margin-top:8px;font-size:.8rem}
  .lv-cr-more{margin-top:14px;min-height:46px;width:100%}
  .lv-cr-empty{padding:20px 16px;border:1px dashed var(--card-border);border-radius:16px;
    text-align:center;color:var(--text-secondary);font-size:.9rem;line-height:1.65}
  .lv-cr-loading{padding:18px 4px;color:var(--text-muted);font-size:.88rem}
  @media (max-width:430px){
    .lv-cr-summary{gap:14px}.lv-cr-avg{min-width:88px}
    .lv-cr-card{padding:13px;gap:11px}
    .lv-cr-avatar,.lv-cr-avatar .avatar-circle,.lv-cr-avatar img{width:40px;height:40px}
    .lv-cr-date{margin-left:0;width:100%}
  }
  @media (prefers-reduced-motion:reduce){.lv-cr-star-btn{transition:none}}
`;

export function reviewsSectionHtml(item) {
  const user = authStore.currentUser();
  return `
  <section class="surface-card" id="lv-reviews" aria-label="Reader reviews">
    <style>${sectionCss}</style>
    <h3 class="lv-cr-head">
      <span>Reviews</span>
      <span class="mono-tabular lv-cr-head-avg" id="lv-rev-head-avg"></span>
    </h3>
    <div id="lv-rev-summary">
      <p class="sr-only" role="status">Loading reviews…</p>
      <div aria-hidden="true" style="display:flex;gap:22px;align-items:center;flex-wrap:wrap;padding:6px 0">
        <div>
          <div class="skeleton" style="height:44px;width:92px"></div>
          <div class="skeleton" style="height:16px;width:110px;margin-top:10px;border-radius:999px"></div>
        </div>
        <div style="flex:1;min-width:min(260px,100%)">
          ${[82, 64, 46, 30, 18].map((w) => `<div class="skeleton" style="height:12px;width:${w}%;margin-bottom:9px;border-radius:999px"></div>`).join('')}
        </div>
      </div>
    </div>
    <form id="lv-rev-form" class="lv-cr-form" novalidate>
      <div style="font-weight:700;margin-bottom:4px">Rate this work</div>
      <p style="margin:0 0 10px;font-size:.82rem;color:var(--text-muted);line-height:1.55">
        ${user
          ? `Reviewing as <strong style="color:var(--text-primary)">${escapeHtml(user.name)}</strong>. Your review is saved on this device and appears in the list below.`
          : 'Reviewing as a guest — add your name, or <a href="/login" data-nav style="color:var(--brand-gold)">log in</a> to review as yourself. Saved on this device; it appears in the list below.'}
        Reviews marked <strong>archive.org</strong> are real community reviews from the Internet Archive;
        <strong>Demo</strong> marks sample LibraVault reviews.
      </p>
      <div class="lv-cr-stars-input" role="radiogroup" aria-label="Your star rating" id="lv-rev-star-row">
        ${[1, 2, 3, 4, 5].map((n) => `
        <button type="button" class="lv-cr-star-btn" data-star="${n}" role="radio" aria-checked="false"
          aria-label="${n} star${n === 1 ? '' : 's'}">★</button>`).join('')}
        <span id="lv-rev-star-lbl" style="margin-left:8px;font-size:.86rem;color:var(--text-secondary)" aria-live="polite">Tap to rate</span>
      </div>
      ${user ? '' : `
      <div style="margin-top:12px">
        <label for="lv-rev-name" style="display:block;font-size:.84rem;font-weight:600;margin-bottom:6px">Your name</label>
        <input id="lv-rev-name" type="text" maxlength="${REVIEW_MAX_NAME}" autocomplete="name"
          placeholder="e.g. Priya Sharma" style="${inputStyle}" />
      </div>`}
      <div style="margin-top:12px">
        <label for="lv-rev-title" style="display:block;font-size:.84rem;font-weight:600;margin-bottom:6px">Headline <span style="color:var(--text-muted);font-weight:400">(optional)</span></label>
        <input id="lv-rev-title" type="text" maxlength="${REVIEW_MAX_TITLE}"
          placeholder="Sum it up in a line" style="${inputStyle}" />
      </div>
      <div style="margin-top:12px">
        <label for="lv-rev-body" style="display:block;font-size:.84rem;font-weight:600;margin-bottom:6px">Your review</label>
        <textarea id="lv-rev-body" rows="4" maxlength="${REVIEW_MAX_BODY}"
          placeholder="What did you love? Who should read, watch or listen to this?"
          style="${inputStyle};resize:vertical;line-height:1.6"></textarea>
      </div>
      <p id="lv-rev-error" role="alert" style="display:none;margin:10px 0 0;color:var(--brand-crimson,#b3261e);font-size:.88rem"></p>
      <button type="submit" class="btn-gold" id="lv-rev-submit" style="margin-top:14px;min-height:46px;padding:0 24px">Post Review</button>
    </form>
    <div id="lv-rev-list"></div>
  </section>`;
}

/**
 * Bind the section. The form works immediately; the summary + list
 * load lazily near the viewport (bots skip the load entirely).
 * Returns a cleanup function for the page router.
 */
export function bindReviewsSection(root, item) {
  const section = root.querySelector('#lv-reviews');
  if (!section) return () => {};
  const user = authStore.currentUser();
  let myRating = 0;
  let shown = REVIEW_FIRST_PAGE;
  let loaded = false;
  let lastAddedId = '';
  const STAR_LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

  const bindCardControls = () => {
    // Avatar fallback: broken image OR archive.org's generic
    // person2/person2x placeholder -> initials underneath show.
    // A broken-image icon must never render.
    section.querySelectorAll('img[data-lv-avatar]').forEach((img) => {
      const drop = () => img.remove();
      img.addEventListener('error', drop);
      img.addEventListener('load', () => {
        if (isGenericAvatarSrc(img.currentSrc || img.src)) drop();
      });
      if (img.complete && (img.naturalWidth === 0 || isGenericAvatarSrc(img.currentSrc || img.src))) drop();
    });
    section.querySelectorAll('[data-lv-expand]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const body = btn.closest('.lv-cr-card')?.querySelector('.lv-cr-body');
        const open = body?.classList.toggle('is-clamped') === false;
        btn.setAttribute('aria-expanded', String(open));
        btn.textContent = open ? 'কম দেখাও / Show less ▴' : 'আরো পড়ো / Read more ▾';
      });
    });
    section.querySelectorAll('[data-del-review]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (deleteLocalReview(item.identifier, btn.dataset.delReview)) {
          showToast('Your review was deleted');
          draw();
        } else showToast('Could not delete that review');
      });
    });
    section.querySelector('#lv-rev-more')?.addEventListener('click', () => {
      shown += REVIEW_PAGE_SIZE;
      draw();
    });
    section.querySelector('#lv-rev-fewer')?.addEventListener('click', () => {
      shown = REVIEW_FIRST_PAGE;
      draw();
      section.querySelector('#lv-rev-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const draw = () => {
    const rows = loadMergedReviews(item);
    const sum = combinedReviewSummary(rows);
    const headAvg = section.querySelector('#lv-rev-head-avg');
    if (headAvg) {
      headAvg.textContent = sum.count
        ? `★ ${sum.average ? sum.average.toFixed(1) : '—'} (${sum.count} review${sum.count === 1 ? '' : 's'})`
        : '';
    }
    // CLS: summary space is reserved in CSS; release it if empty.
    section.querySelector('#lv-rev-summary').style.minHeight = sum.count ? '' : '0';
    section.querySelector('#lv-rev-summary').innerHTML = sum.count ? `
      <div class="lv-cr-summary">
        <div class="lv-cr-avg">
          <div class="lv-cr-avg-num mono-tabular">${sum.average ? sum.average.toFixed(1) : '—'}</div>
          <div style="margin:6px 0 4px"><span class="lv-cr-avg-stars" role="img" aria-label="Average ${sum.average.toFixed(1)} out of 5 stars"><span aria-hidden="true">★★★★★</span><span class="lv-cr-avg-stars-fill" aria-hidden="true" style="width:${Math.round((sum.average / 5) * 100)}%">★★★★★</span></span></div>
          <div style="font-size:.78rem;color:var(--text-muted)">${sum.count} review${sum.count === 1 ? '' : 's'}${sum.ratedCount !== sum.count ? ` · ${sum.ratedCount} rated` : ''}</div>
        </div>
        <div class="lv-cr-bars" aria-hidden="true">
          ${[5, 4, 3, 2, 1].map((n) => `
          <div class="lv-cr-bar-row">
            <span class="mono-tabular" style="width:26px">${n}★</span>
            <span class="lv-cr-bar"><i style="width:${sum.ratedCount ? Math.round((sum.distribution[n] / sum.ratedCount) * 100) : 0}%"></i></span>
            <span class="mono-tabular" style="width:28px;text-align:right">${sum.distribution[n]}</span>
          </div>`).join('')}
        </div>
      </div>
      <p class="lv-cr-src-note">${sum.archiveCount} from archive.org · ${sum.siteCount} from LibraVault readers — one list, newest first.</p>`
      : '';
    const visible = rows.slice(0, shown);
    section.querySelector('#lv-rev-list').innerHTML = rows.length ? `
      <div class="lv-cr-list">
        ${visible.map((r) => reviewCardHtml(r, { highlight: r.id === lastAddedId })).join('')}
      </div>
      ${rows.length > shown ? `<button type="button" class="btn-glass lv-cr-more" id="lv-rev-more">
        আরো review দেখো / Show more reviews (${rows.length - shown} more) ▾</button>` : ''}
      ${shown > REVIEW_FIRST_PAGE && rows.length > REVIEW_FIRST_PAGE
        ? `<button type="button" class="btn-glass lv-cr-more" id="lv-rev-fewer">কম দেখাও / Show fewer reviews ▴</button>` : ''}`
      : `
      <div class="lv-cr-empty" role="status">
        <strong style="color:var(--text-primary)">No reviews yet — be the first.</strong><br />
        এই কাজটি নিয়ে এখনো কোনো review নেই। উপরের form-এ আপনার মতামত লিখুন,
        অথবা <a href="https://archive.org/details/${encodeURIComponent(item.identifier)}"
        target="_blank" rel="noopener noreferrer" style="color:var(--brand-gold)">archive.org-এ দেখুন</a>।
      </div>`;
    bindCardControls();
  };

  const load = () => {
    if (loaded) return;
    loaded = true;
    draw();
  };

  const paintStars = () => {
    section.querySelectorAll('[data-star]').forEach((b) => {
      const on = Number(b.dataset.star) <= myRating;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(Number(b.dataset.star) === myRating));
    });
    const lbl = section.querySelector('#lv-rev-star-lbl');
    if (lbl) lbl.textContent = myRating ? `${myRating} — ${STAR_LABELS[myRating]}` : 'Tap to rate';
  };
  section.querySelectorAll('[data-star]').forEach((b) => {
    b.addEventListener('click', () => { myRating = Number(b.dataset.star); paintStars(); });
  });

  section.querySelector('#lv-rev-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const err = section.querySelector('#lv-rev-error');
    err.style.display = 'none';
    try {
      const added = addReview({
        identifier: item.identifier,
        rating: myRating,
        title: section.querySelector('#lv-rev-title').value,
        body: section.querySelector('#lv-rev-body').value,
        name: section.querySelector('#lv-rev-name')?.value || '',
        user
      });
      // Instant: own review merges fresh (never behind the cache),
      // is newest so it lands at the top of the mixed list.
      lastAddedId = added.id;
      shown = Math.max(shown, REVIEW_FIRST_PAGE);
      loaded = true;
      myRating = 0;
      paintStars();
      section.querySelector('#lv-rev-title').value = '';
      section.querySelector('#lv-rev-body').value = '';
      draw();
      showToast('Thanks — your review is posted on this device');
      section.querySelector(`[data-review-id="${CSS.escape(added.id)}"]`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (ex) {
      err.textContent = ex?.message || 'Could not post your review.';
      err.style.display = 'block';
    }
  });

  // Lazy load near the viewport; bots never trigger it (no SEO need,
  // no Firebase/read cost), no-IntersectionObserver loads at once.
  let observer = null;
  if (isBotUserAgent(navigator.userAgent)) {
    section.querySelector('#lv-rev-summary').style.minHeight = '0';
    section.querySelector('#lv-rev-summary').innerHTML = '';
    section.querySelector('#lv-rev-list').innerHTML = `
      <div class="lv-cr-empty">Reader reviews are available on this page in a web browser,
      and on <a href="https://archive.org/details/${encodeURIComponent(item.identifier)}"
      target="_blank" rel="noopener noreferrer" style="color:var(--brand-gold)">archive.org</a>.</div>`;
  } else if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver((entries) => {
      if (entries.some((en) => en.isIntersecting)) {
        observer?.disconnect();
        load();
      }
    }, { rootMargin: '600px 0px' });
    observer.observe(section);
  } else {
    load();
  }

  return () => observer?.disconnect();
}
