/**
 * Safe Mode direct-route guard for /watch/:id, /audio/:id,
 * /read/:id and /image/:id.
 *
 * Search/browse already hide unlicensed items in Safe Mode, and
 * /item/:id + /download already block them — but a direct/bookmarked/
 * shared player or reader link used to open the work anyway. This
 * wrapper closes that gap without touching the four page modules:
 * app.js wraps each route handler with withSafeModeGuard().
 *
 * Behaviour:
 *  - Full Mode: pass through untouched (no extra fetch, page renders
 *    exactly as before).
 *  - Safe Mode: the item's license is checked from its archive.org
 *    metadata BEFORE the page handler runs, so no stream, embed,
 *    reader, download link, history entry or audio-engine load ever
 *    happens for an unlicensed item. Licensed items fall through to
 *    the unchanged page; getItemMetadata is cached/inflight-deduped,
 *    so the page's own metadata call is then a cache hit.
 *  - Unlicensed: "removed in Safe Mode" notice (same card as the
 *    /item/:id removal page) with Explore licensed works, Search
 *    Creative Commons, Go back and Copyright/DMCA actions.
 *  - Metadata check fails: fail CLOSED with a "couldn't verify"
 *    notice + Retry / Explore / Back — never a dead end, and the
 *    work is never shown on a failed check.
 */
import {
  getItemMetadata, isLicensedMetadata, isSafeModeOn
} from '../services/archiveApi.js?v=20261219l';
import { escapeHtml, icon } from '../utils/format.js?v=20261219l';
import { updatePageSeo } from '../utils/seo.js?v=20261219l';

const KIND_LABEL = {
  watch: 'video',
  audio: 'audio work',
  read: 'book',
  image: 'image'
};

/**
 * Decide access for one item. Injectable deps keep this testable in
 * node without a DOM. Returns one of:
 *   { status: 'full' }              Safe Mode off — no check made
 *   { status: 'licensed', item }    Safe Mode on, CC/PD license found
 *   { status: 'blocked', item }     Safe Mode on, no CC/PD license
 *   { status: 'error', error }      check failed — caller fails closed
 */
export async function checkSafeModeAccess(id, deps = {}) {
  const safeModeOn = deps.isSafeModeOn || isSafeModeOn;
  const loadMetadata = deps.getItemMetadata || getItemMetadata;
  const isLicensed = deps.isLicensedMetadata || isLicensedMetadata;
  let on = false;
  try { on = safeModeOn() === true; } catch { on = false; }
  if (!on) return { status: 'full' };
  try {
    const item = await loadMetadata(id);
    return isLicensed(item)
      ? { status: 'licensed', item }
      : { status: 'blocked', item };
  } catch (error) {
    return { status: 'error', error };
  }
}

/* Notice card — mirrors the /item/:id Safe Mode removal card so the
   design language (surface-card, gold kicker, pill buttons) and both
   themes/mobile behaviour stay identical. Inline styles only, like
   the original; no new CSS file needed. */
function noticeCard({ heading, body, extraActions = '' }) {
  return `
    <section class="surface-card fade-in-up" style="max-width:680px;margin:32px auto;text-align:center;padding:36px 24px">
      <div style="width:64px;height:64px;margin:0 auto 14px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--pill-bg);color:var(--brand-gold)">
        ${icon('lock', 28)}
      </div>
      <p style="margin:0 0 6px;font-size:0.7rem;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:var(--brand-gold)">Safe Mode</p>
      <h1 style="margin:0 0 10px;font-size:clamp(1.3rem,3vw,1.7rem);overflow-wrap:anywhere">${heading}</h1>
      ${body}
      <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
        <a href="/" class="btn-gold" data-nav style="min-height:50px;display:inline-flex;align-items:center;padding:0 26px;text-decoration:none">Explore licensed works</a>
        ${extraActions}
        <button type="button" class="btn-glass" data-safe-back style="min-height:50px;display:inline-flex;align-items:center;padding:0 22px;cursor:pointer">Go back</button>
      </div>
    </section>`;
}

function bindBack(root, navigate) {
  root.querySelector('[data-safe-back]')?.addEventListener('click', () => {
    if (window.history.length > 1) window.history.back();
    else if (typeof navigate === 'function') navigate('/');
    else window.location.href = '/';
  });
}

export function renderSafeModeRemoved(root, { item, kind = 'watch', navigate } = {}) {
  const noun = KIND_LABEL[kind] || 'work';
  updatePageSeo({
    title: 'Removed in Safe Mode | LibraVault',
    description: 'This work is not available in LibraVault Safe Mode because it has no Creative Commons or public-domain license.'
  });
  root.classList?.remove('full-bleed');
  const title = item?.title ? escapeHtml(item.title) : `This ${noun}`;
  const creator = item?.creator && item.creator !== 'Internet Archive'
    ? ` by ${escapeHtml(item.creator)}` : '';
  root.innerHTML = noticeCard({
    heading: 'This work is removed in Safe Mode',
    body: `
      <p style="margin:0 auto 8px;color:var(--text-secondary);line-height:1.65;max-width:540px">
        <strong style="color:var(--text-primary,inherit)">${title}</strong>${creator}
        has no Creative Commons or public-domain license in its Internet Archive
        metadata, so LibraVault cannot offer it for watching, listening, reading
        or download while Safe Mode is on. This protects creators' copyright —
        Safe Mode only shows works that are clearly licensed for open sharing.
      </p>
      <p style="margin:0 auto 22px;color:var(--text-muted);font-size:0.88rem;line-height:1.6;max-width:540px">
        Think this is a mistake, or are you the rights holder?
        See our <a href="/dmca" data-nav>copyright / DMCA page</a>.
      </p>`,
    extraActions: '<a href="/search?license=cc" class="btn-glass" data-nav style="min-height:50px;display:inline-flex;align-items:center;padding:0 22px;text-decoration:none">Search Creative Commons</a>'
  });
  bindBack(root, navigate);
}

export function renderSafeModeVerifyError(root, { kind = 'watch', navigate, onRetry } = {}) {
  const noun = KIND_LABEL[kind] || 'work';
  updatePageSeo({
    title: 'Could not verify in Safe Mode | LibraVault',
    description: 'LibraVault Safe Mode could not verify this work\'s license. Please retry, or explore licensed works.'
  });
  root.classList?.remove('full-bleed');
  root.innerHTML = noticeCard({
    heading: 'We couldn\'t verify this work',
    body: `
      <p style="margin:0 auto 22px;color:var(--text-secondary);line-height:1.65;max-width:540px">
        Safe Mode checks each ${noun}'s license before showing it, but archive.org
        didn't answer the check just now. To stay safe, nothing was shown.
        Please try again in a moment.
      </p>`,
    extraActions: '<button type="button" class="btn-glass" data-safe-retry style="min-height:50px;display:inline-flex;align-items:center;padding:0 22px;cursor:pointer">Retry the check</button>'
  });
  bindBack(root, navigate);
  if (typeof onRetry === 'function') {
    root.querySelector('[data-safe-retry]')?.addEventListener('click', onRetry);
  }
}

/** True while the browser is still on the route this guard started for. */
function stillOnRoute(pathname) {
  try {
    if (window.location.protocol === 'file:') {
      return (window.location.hash.replace(/^#/, '') || '/').split('?')[0] === pathname;
    }
    return window.location.pathname === pathname;
  } catch {
    return true;
  }
}

/**
 * Wrap a page handler ({ root, params, query, pathname, navigate })
 * with the Safe Mode license check for params.id.
 */
export function withSafeModeGuard(handler, kind) {
  return async function safeModeGuardedHandler(ctx) {
    const { root, params, pathname, navigate } = ctx;
    // Fast path check first so Full Mode never paints a checking
    // state or waits on metadata it does not need.
    let on = false;
    try { on = isSafeModeOn() === true; } catch { on = false; }
    if (!on) return handler(ctx);

    root.classList?.remove('full-bleed');
    root.innerHTML = `
      <section class="surface-card" style="max-width:680px;margin:32px auto;text-align:center;padding:36px 24px" aria-busy="true">
        <p style="margin:0 0 6px;font-size:0.7rem;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:var(--brand-gold)">Safe Mode</p>
        <p role="status" aria-live="polite" style="margin:0;color:var(--text-secondary);line-height:1.65">Checking this work's license…</p>
      </section>`;

    const result = await checkSafeModeAccess(params.id);
    // User navigated away while checking: the new page owns #page-root
    // now — never clobber it with this route's notice or page.
    if (pathname && !stillOnRoute(pathname)) return undefined;

    if (result.status === 'blocked') {
      renderSafeModeRemoved(root, { item: result.item, kind, navigate });
      return undefined;
    }
    if (result.status === 'error') {
      renderSafeModeVerifyError(root, {
        kind,
        navigate,
        onRetry: () => { safeModeGuardedHandler(ctx); }
      });
      return undefined;
    }
    // Licensed (or Safe Mode was switched off mid-check): unchanged page.
    return handler(ctx);
  };
}
