/**
 * Adult warning gate for item routes (/book/:id, /item/:id,
 * /software/:id, /read/:id, /image/:id, /watch/:id, /audio/:id).
 * app.js wraps each handler with withAdultGate(); the download page
 * reuses renderAdultGate() directly.
 *
 * Behaviour by effective adult mode (services/adultContent.js;
 * Safe Mode always resolves to 'hide'):
 *  - 'show':    pass through untouched — no metadata fetch, no gate.
 *  - 'warning': adult-tagged items show the 18+ warning gate (blurred
 *               cover, confirm / go-back) BEFORE the page handler
 *               runs, so no reader/player/stream/download UI or
 *               history entry happens before confirmation. Confirming
 *               is remembered for the browser session only
 *               (sessionStorage); a new session asks again.
 *  - 'hide' (incl. Safe Mode): adult-tagged items are blocked with a
 *               notice + Explore / Go back — never a dead end.
 *  - Metadata check fails in warning/hide mode: fail CLOSED with a
 *    "couldn't verify" notice + Retry / Explore / Go back.
 * Non-adult items always fall through to the unchanged page;
 * getItemMetadata is cached/inflight-deduped, so the page's own
 * metadata call is then a cache hit.
 */
import { getItemMetadata, getSafeSettings } from '../services/archiveApi.js?v=20261221a';
import {
  isAdultMetadata, resolveAdultMode,
  hasAdultConfirmation, confirmAdultSession
} from '../services/adultContent.js?v=20261221a';
import { escapeHtml, icon } from '../utils/format.js?v=20261221a';
import { updatePageSeo } from '../utils/seo.js?v=20261221a';
import { renderRouteSkeleton, itemDetailsSkeletonHtml } from './itemSkeleton.js?v=20261221a';

const KIND_LABEL = {
  watch: 'video',
  audio: 'audio work',
  read: 'book',
  image: 'image',
  item: 'work'
};

/**
 * Decide access for one item. Injectable deps keep this testable in
 * node without a DOM. Returns one of:
 *   { status: 'open', mode, item? }  show the page (item when fetched)
 *   { status: 'gate', mode, item }   warning mode, adult, unconfirmed
 *   { status: 'hidden', mode, item } hide mode / Safe Mode, adult
 *   { status: 'error', mode, error } check failed — caller fails closed
 */
export async function checkAdultAccess(id, deps = {}) {
  const loadMetadata = deps.getItemMetadata || getItemMetadata;
  const readSettings = deps.getSafeSettings || getSafeSettings;
  const confirmed = deps.hasAdultConfirmation || hasAdultConfirmation;
  let settings = {};
  try { settings = readSettings() || {}; } catch { settings = {}; }
  const mode = resolveAdultMode(settings);
  // Fast paths: no fetch when nothing can be gated.
  if (mode === 'show') return { status: 'open', mode };
  if (mode === 'warning' && confirmed()) return { status: 'open', mode };
  let item;
  try {
    item = await loadMetadata(id);
  } catch (error) {
    return { status: 'error', mode, error };
  }
  if (!isAdultMetadata(item)) return { status: 'open', mode, item };
  return mode === 'hide'
    ? { status: 'hidden', mode, item }
    : { status: 'gate', mode, item };
}

/* Shared card shell — same design language as the Safe Mode notice
   (surface-card, gold kicker, pill buttons), inline styles only so
   both themes and mobile behave identically. */
function gateCard(inner) {
  return `
    <section class="surface-card fade-in-up" style="max-width:560px;margin:32px auto;text-align:center;padding:32px 24px;box-sizing:border-box">
      ${inner}
    </section>`;
}

function goBack(navigate) {
  if (window.history.length > 1) window.history.back();
  else if (typeof navigate === 'function') navigate('/');
  else window.location.href = '/';
}

function bindBack(root, navigate) {
  root.querySelector('[data-adult-back]')?.addEventListener('click', () => goBack(navigate));
}

const BTN = 'min-height:52px;display:inline-flex;align-items:center;justify-content:center;padding:0 24px;box-sizing:border-box;max-width:100%';

/**
 * The 18+ warning gate. onConfirm runs after the session confirmation
 * is stored (the caller then renders the real page/download).
 * Cancel goes back (history, else Explore) — never a dead end.
 */
export function renderAdultGate(root, { item, navigate, onConfirm } = {}) {
  updatePageSeo({
    title: '18+ Adult Content | LibraVault',
    description: 'This work is tagged as adult content. Confirm you are 18 or older to view it on LibraVault.'
  });
  root.classList?.remove('full-bleed');
  const title = item?.title ? escapeHtml(item.title) : 'This work';
  const creator = item?.creator && item.creator !== 'Internet Archive'
    ? ` by ${escapeHtml(item.creator)}` : '';
  const thumb = item?.thumbnail
    || (item?.identifier
      ? `https://archive.org/services/img/${encodeURIComponent(item.identifier)}` : '');
  root.innerHTML = gateCard(`
      ${thumb ? `
      <div style="position:relative;width:min(180px,56vw);aspect-ratio:3/4;margin:0 auto 18px;border-radius:16px;overflow:hidden;background:var(--pill-bg)">
        <img src="${escapeHtml(thumb)}" alt="" aria-hidden="true" width="180" height="240" loading="lazy" decoding="async"
          style="width:100%;height:100%;object-fit:cover;filter:blur(24px) saturate(0.7);transform:scale(1.25)" />
        <span aria-hidden="true" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center">
          <span style="background:#B4232E;color:#fff;font-weight:800;font-size:1.05rem;padding:6px 14px;border-radius:999px;letter-spacing:0.04em">18+</span>
        </span>
      </div>` : `
      <div style="width:64px;height:64px;margin:0 auto 14px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--pill-bg);color:var(--brand-crimson,#c0392b);font-weight:800;font-size:1.05rem">18+</div>`}
      <p style="margin:0 0 6px;font-size:0.7rem;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:var(--brand-crimson,#c0392b)">18+ Adult Content</p>
      <h1 style="margin:0 0 10px;font-size:clamp(1.25rem,3vw,1.6rem);overflow-wrap:anywhere">প্রাপ্তবয়স্কদের জন্য সতর্কতা</h1>
      <p style="margin:0 auto 8px;color:var(--text-secondary);line-height:1.65;max-width:460px">
        <strong style="color:var(--text-primary,inherit)">${title}</strong>${creator}
        — এই কাজটি adult (18+) হিসেবে tagged। এতে প্রাপ্তবয়স্কদের উপযোগী
        বিষয়বস্তু থাকতে পারে।
      </p>
      <p style="margin:0 auto 22px;color:var(--text-muted);font-size:0.88rem;line-height:1.6;max-width:460px">
        This work is tagged as adult content and may contain material
        suitable only for viewers aged 18 and over.
      </p>
      <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
        <button type="button" class="btn-gold" data-adult-confirm style="${BTN};cursor:pointer">আমি 18+ — দেখতে চাই</button>
        <button type="button" class="btn-glass" data-adult-back style="${BTN};cursor:pointer">না, ফিরে যাই</button>
      </div>
      <p style="margin:16px auto 0;color:var(--text-muted);font-size:0.82rem;line-height:1.6">
        <a href="/" data-nav>Explore other works</a>
      </p>`);
  bindBack(root, navigate);
  root.querySelector('[data-adult-confirm]')?.addEventListener('click', () => {
    confirmAdultSession();
    if (typeof onConfirm === 'function') onConfirm();
  });
  // Focus the safe choice so an accidental Enter never confirms.
  root.querySelector('[data-adult-back]')?.focus();
}

/** Hide mode / Safe Mode: adult item blocked, with working exits. */
export function renderAdultHidden(root, { item, kind = 'item', navigate, safeMode = false } = {}) {
  const noun = KIND_LABEL[kind] || 'work';
  updatePageSeo({
    title: safeMode ? 'Removed in Safe Mode | LibraVault' : 'Adult content hidden | LibraVault',
    description: 'This adult-tagged work is hidden on LibraVault under the current content settings.'
  });
  root.classList?.remove('full-bleed');
  root.innerHTML = gateCard(`
      <div style="width:64px;height:64px;margin:0 auto 14px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--pill-bg);color:var(--brand-gold)">
        ${icon('lock', 28)}
      </div>
      <p style="margin:0 0 6px;font-size:0.7rem;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:var(--brand-gold)">${safeMode ? 'Safe Mode' : '18+ Adult Content'}</p>
      <h1 style="margin:0 0 10px;font-size:clamp(1.25rem,3vw,1.6rem);overflow-wrap:anywhere">This ${noun} is hidden</h1>
      <p style="margin:0 auto 22px;color:var(--text-secondary);line-height:1.65;max-width:460px">
        This work is tagged as adult content, so it is not shown
        ${safeMode ? 'while Safe Mode is on' : 'under the current adult-content setting'}.
        You can keep exploring the rest of the archive.
      </p>
      <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
        <a href="/" class="btn-gold" data-nav style="${BTN};text-decoration:none">Explore works</a>
        <a href="/search" class="btn-glass" data-nav style="${BTN};text-decoration:none">Search the archive</a>
        <button type="button" class="btn-glass" data-adult-back style="${BTN};cursor:pointer">Go back</button>
      </div>`);
  bindBack(root, navigate);
}

/** Metadata check failed: fail closed, with retry — never a dead end. */
export function renderAdultVerifyError(root, { kind = 'item', navigate, onRetry } = {}) {
  const noun = KIND_LABEL[kind] || 'work';
  updatePageSeo({
    title: 'Could not verify this work | LibraVault',
    description: 'LibraVault could not verify this work just now. Please retry, or explore other works.'
  });
  root.classList?.remove('full-bleed');
  root.innerHTML = gateCard(`
      <div style="width:64px;height:64px;margin:0 auto 14px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--pill-bg);color:var(--brand-gold)">
        ${icon('lock', 28)}
      </div>
      <p style="margin:0 0 6px;font-size:0.7rem;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:var(--brand-gold)">18+ Adult Content</p>
      <h1 style="margin:0 0 10px;font-size:clamp(1.25rem,3vw,1.6rem);overflow-wrap:anywhere">We couldn't verify this ${noun}</h1>
      <p style="margin:0 auto 22px;color:var(--text-secondary);line-height:1.65;max-width:460px">
        LibraVault checks each work's tags before showing it, but
        archive.org didn't answer the check just now. To stay safe,
        nothing was shown. Please try again in a moment.
      </p>
      <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
        <button type="button" class="btn-gold" data-adult-retry style="${BTN};cursor:pointer">Retry the check</button>
        <a href="/" class="btn-glass" data-nav style="${BTN};text-decoration:none">Explore works</a>
        <button type="button" class="btn-glass" data-adult-back style="${BTN};cursor:pointer">Go back</button>
      </div>`);
  bindBack(root, navigate);
  if (typeof onRetry === 'function') {
    root.querySelector('[data-adult-retry]')?.addEventListener('click', onRetry);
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
 * with the adult gate for params.id.
 */
export function withAdultGate(handler, kind = 'item') {
  return async function adultGatedHandler(ctx) {
    const { root, params, pathname, navigate } = ctx;
    // Fast path first so 'show' mode / confirmed sessions never paint
    // a loading state or wait on metadata they do not need.
    let settings = {};
    try { settings = getSafeSettings() || {}; } catch { settings = {}; }
    const mode = resolveAdultMode(settings);
    if (mode === 'show') return handler(ctx);
    if (mode === 'warning' && hasAdultConfirmation()) return handler(ctx);

    // Loading state = the destination page's own skeleton (cover,
    // title/meta, actions, Similar rail), identical to what the page
    // handler paints next — no "checking" card, no flash,
    // no layout shift. The gate/hidden/error cards below are the
    // only states that replace it, and only on a real verdict.
    if (!renderRouteSkeleton(root, pathname)) {
      root.classList?.remove('full-bleed');
      root.innerHTML = itemDetailsSkeletonHtml();
    }

    const result = await checkAdultAccess(params.id);
    // User navigated away while checking: the new page owns #page-root.
    if (pathname && !stillOnRoute(pathname)) return undefined;

    if (result.status === 'gate') {
      renderAdultGate(root, {
        item: result.item,
        navigate,
        onConfirm: () => { handler(ctx); }
      });
      return undefined;
    }
    if (result.status === 'hidden') {
      renderAdultHidden(root, {
        item: result.item, kind, navigate,
        safeMode: settings.safeMode === true
      });
      return undefined;
    }
    if (result.status === 'error') {
      renderAdultVerifyError(root, {
        kind, navigate,
        onRetry: () => { adultGatedHandler(ctx); }
      });
      return undefined;
    }
    return handler(ctx);
  };
}
