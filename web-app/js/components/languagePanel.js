/**
 * Language mega panel — the lazy half (see languageTriggers.js for
 * the shell buttons). Loaded on the first [data-lang-open] click.
 *
 * Simple mega menu, one job only: pick a language and the whole
 * site interface switches to it (setLang() persists the choice and
 * the shell re-renders via onLangChange in app.js). There is no
 * collection/browse action here — browsing by language lives in
 * the separate sidebar/drawer "Categories" section. Panel styles
 * inject on first open.
 */
import { LANGS, getLang, setLang, loadLangStrings, t } from '../i18n.js?v=20261219r';
import { icon, escapeHtml } from '../utils/format.js?v=20261219r';

function ensureStyles() {
  if (typeof document === 'undefined' || document.getElementById('lv-lang-panel-styles')) return;
  const style = document.createElement('style');
  style.id = 'lv-lang-panel-styles';
  style.textContent = `
    /* ---- Mega panel ---- */
    .lv-lang-panel-root{position:fixed;inset:0;z-index:90;display:flex;align-items:flex-start;justify-content:center;padding:24px 16px;box-sizing:border-box}
    .lv-lang-panel-root[hidden]{display:none}
    .lv-lang-panel-backdrop{position:absolute;inset:0;background:var(--scrim-dark);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);opacity:0;transition:opacity .22s var(--ease-studio)}
    /* Solid surface (not glass): page content must never ghost
       through the header and read as text overlapping the globe /
       close icons, which the translucent blurred panel allowed. */
    .lv-lang-panel{position:relative;width:min(920px,100%);max-height:calc(100dvh - 48px);display:flex;flex-direction:column;background:var(--bg-surface);border:1px solid var(--card-border);border-radius:22px;box-shadow:var(--card-shadow);color:var(--text-primary);opacity:0;transform:translateY(10px) scale(.99);transition:opacity .22s var(--ease-studio),transform .22s var(--ease-studio);overflow:hidden}
    .lv-lang-panel-root.is-open .lv-lang-panel-backdrop{opacity:1}
    .lv-lang-panel-root.is-open .lv-lang-panel{opacity:1;transform:none}
    /* Fixed icon columns + minmax(0,1fr) text column: the title /
       subtitle can only wrap inside their own column, never under
       the globe or the close button, at any width or direction. */
    .lv-lang-panel-head{display:grid;grid-template-columns:42px minmax(0,1fr) 40px;align-items:start;column-gap:13px;padding:18px 20px 14px;border-bottom:1px solid var(--divider-subtle);flex-shrink:0;box-sizing:border-box}
    .lv-lang-panel-globe{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold),var(--brand-gold-deep));color:#0B0E16;box-shadow:0 4px 16px rgba(245,183,73,.3)}
    .lv-lang-panel-globe svg,.lv-lang-panel-close svg{display:block;flex-shrink:0}
    .lv-lang-panel-headtext{min-width:0;padding-top:1px}
    /* Generous line-height + wrap/clamp: Bengali / Devanagari /
       Arabic glyphs (matra, descenders, tall ascenders) were
       clipped by the old 1.2 / 1.45 line boxes. */
    .lv-lang-panel-title{font-family:var(--font-display);font-size:1.18rem;font-weight:800;line-height:1.4;margin:0;overflow-wrap:break-word;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
    .lv-lang-panel-hint{color:var(--text-muted);font-size:.86rem;line-height:1.55;margin:4px 0 0;overflow-wrap:break-word;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
    .lv-lang-panel-title:lang(bn),.lv-lang-panel-title:lang(hi){line-height:1.5}
    .lv-lang-panel-hint:lang(bn),.lv-lang-panel-hint:lang(hi){line-height:1.7}
    .lv-lang-panel-title:lang(ar){line-height:1.95}
    .lv-lang-panel-hint:lang(ar){line-height:1.9}
    .lv-lang-panel-close{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;color:var(--text-secondary);background:var(--pill-bg);border:1px solid var(--card-border);cursor:pointer;transition:background var(--transition-fast),color var(--transition-fast),border-color var(--transition-fast)}
    .lv-lang-panel-close:hover,.lv-lang-panel-close:focus-visible{background:var(--brand-gold-soft);border-color:var(--brand-gold-border);color:var(--brand-gold);outline:none}
    .lv-lang-panel-search{padding:14px 20px 4px;flex-shrink:0}
    .lv-lang-panel-search input{width:100%;height:44px;padding:0 14px;border-radius:12px;border:1px solid var(--card-border);background:var(--input-bg,var(--pill-bg));color:var(--text-primary);font-family:var(--font-body);font-size:.95rem;box-sizing:border-box}
    .lv-lang-panel-search input:focus{outline:none;border-color:var(--brand-gold)}
    .lv-lang-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(196px,1fr));grid-auto-rows:max-content;align-content:start;gap:10px;padding:14px 20px 20px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;min-height:0}
    .lv-lang-card{display:flex;align-items:center;gap:10px;width:100%;min-height:64px;padding:12px 14px;border:1px solid var(--card-border);border-radius:16px;background:var(--pill-bg);color:var(--text-primary);font-family:inherit;text-align:start;cursor:pointer;box-sizing:border-box;transition:border-color var(--transition-fast),background var(--transition-fast)}
    .lv-lang-card:hover{border-color:var(--brand-gold-border);background:var(--pill-bg-hover)}
    .lv-lang-card:focus-visible{outline:2px solid var(--brand-gold);outline-offset:-2px}
    .lv-lang-card.is-current{background:var(--brand-gold-soft);border-color:var(--brand-gold)}
    .lv-lang-card[hidden],.lv-lang-panel-none[hidden]{display:none}
    .lv-lang-card-text{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0}
    .lv-lang-card-native{font-family:var(--font-display);font-size:1.12rem;font-weight:800;line-height:1.3;overflow-wrap:anywhere}
    .lv-lang-card-english{color:var(--text-muted);font-size:.8rem;font-weight:600}
    .lv-lang-card-check{width:26px;height:26px;border-radius:50%;display:none;place-items:center;flex-shrink:0;background:var(--brand-gold);color:#0B0E16}
    .lv-lang-card.is-current .lv-lang-card-check{display:grid}
    .lv-lang-panel-none{grid-column:1/-1;padding:22px;color:var(--text-muted);text-align:center;font-size:.92rem}
    @media (max-width:767px){
      .lv-lang-panel-root{padding:max(10px,env(safe-area-inset-top)) max(10px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left))}
      .lv-lang-panel{width:100%;max-height:calc(100dvh - 20px - env(safe-area-inset-top) - env(safe-area-inset-bottom));border-radius:20px}
      .lv-lang-panel-head{grid-template-columns:38px minmax(0,1fr) 40px;column-gap:11px;padding:16px 16px 13px}
      .lv-lang-panel-globe{width:38px;height:38px}
      .lv-lang-panel-title{font-size:1.12rem}
      .lv-lang-panel-hint{font-size:.84rem;-webkit-line-clamp:4}
      .lv-lang-panel-search{padding:12px 16px 2px}
      .lv-lang-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:12px 16px 16px}
      .lv-lang-card{min-height:58px;padding:10px 12px}
      .lv-lang-card-native{font-size:1.02rem}
    }
    @media (max-width:360px){
      /* Narrow phones: shrink the icon columns and padding so the
         text column keeps a readable width instead of squeezing
         the subtitle between the globe and the close button. */
      .lv-lang-panel-head{grid-template-columns:36px minmax(0,1fr) 38px;column-gap:10px;padding:14px 14px 12px}
      .lv-lang-panel-globe{width:36px;height:36px}
      .lv-lang-panel-close{width:38px;height:38px}
      .lv-lang-panel-title{font-size:1.08rem}
      .lv-lang-panel-hint{font-size:.83rem}
    }
    @media (prefers-reduced-motion:reduce){
      .lv-lang-panel,.lv-lang-panel-backdrop{transition:none}
    }`;
  document.head.appendChild(style);
}

let rootEl = null;
let panelEl = null;
let isOpen = false;
let lastTrigger = null;
let prevBodyOverflow = '';

function cardHtml(lang) {
  const isCurrent = getLang() === lang.code;
  const search = `${lang.label} ${lang.english} ${lang.code}`.toLowerCase();
  return `
    <button type="button" class="lv-lang-card${isCurrent ? ' is-current' : ''}"
      data-lang-card data-lang-use="${lang.code}" data-lang-search="${escapeHtml(search)}"
      aria-pressed="${isCurrent}" aria-label="${escapeHtml(lang.english)}">
      <span class="lv-lang-card-text">
        <span class="lv-lang-card-native" lang="${lang.code}" dir="${lang.dir || 'ltr'}">${escapeHtml(lang.label)}</span>
        ${lang.english !== lang.label ? `<span class="lv-lang-card-english" lang="en" dir="ltr">${escapeHtml(lang.english)}</span>` : ''}
      </span>
      <span class="lv-lang-card-check" aria-hidden="true">${icon('check', 15)}</span>
    </button>`;
}

function renderPanel() {
  panelEl.innerHTML = `
    <div class="lv-lang-panel-head">
      <span class="lv-lang-panel-globe" aria-hidden="true">${icon('globe', 21)}</span>
      <div class="lv-lang-panel-headtext">
        <h2 class="lv-lang-panel-title" id="lv-lang-panel-title" title="${escapeHtml(t('language'))}">${t('language')}</h2>
        <p class="lv-lang-panel-hint" title="${escapeHtml(t('languagePanelHint'))}">${t('languagePanelHint')}</p>
      </div>
      <button type="button" class="lv-lang-panel-close" data-lang-close aria-label="${t('closeMenu')}">${icon('close', 19)}</button>
    </div>
    <div class="lv-lang-panel-search">
      <input type="search" data-lang-panel-search placeholder="${t('searchLanguages')}"
        aria-label="${t('searchLanguages')}" autocomplete="off" />
    </div>
    <div class="lv-lang-grid">${LANGS.map(cardHtml).join('')}
      <div class="lv-lang-panel-none" data-lang-panel-none hidden>${t('noLanguagesFound')}</div>
    </div>`;

  const search = panelEl.querySelector('[data-lang-panel-search]');
  search.addEventListener('input', () => {
    const query = search.value.trim().toLowerCase();
    let visible = 0;
    panelEl.querySelectorAll('[data-lang-card]').forEach((card) => {
      const show = !query || card.dataset.langSearch.includes(query);
      card.hidden = !show;
      if (show) visible += 1;
    });
    panelEl.querySelector('[data-lang-panel-none]').hidden = visible > 0;
  });
  search.addEventListener('keydown', (e) => e.stopPropagation());
}

function ensurePanel() {
  if (rootEl) return;
  ensureStyles();
  rootEl = document.createElement('div');
  rootEl.className = 'lv-lang-panel-root';
  rootEl.hidden = true;
  rootEl.innerHTML = `
    <div class="lv-lang-panel-backdrop" data-lang-backdrop aria-hidden="true"></div>
    <div class="lv-lang-panel" role="dialog" aria-modal="true" aria-labelledby="lv-lang-panel-title"></div>`;
  document.body.appendChild(rootEl);
  panelEl = rootEl.querySelector('.lv-lang-panel');

  // Warm the dictionary on hover/focus so the click switches
  // synchronously (no half-translated pause, shift stays inside
  // the input window).
  const warm = (e) => {
    const btn = e.target.closest?.('[data-lang-use]');
    if (btn) loadLangStrings(btn.dataset.langUse);
  };
  rootEl.addEventListener('pointerover', warm);
  rootEl.addEventListener('focusin', warm);

  rootEl.addEventListener('click', (e) => {
    if (e.target.closest('[data-lang-backdrop]') || e.target.closest('[data-lang-close]')) {
      closeLanguagePanel();
      return;
    }
    // The one action in this panel: switch the whole interface to
    // the picked language (persisted by setLang; shell re-renders
    // via onLangChange in app.js, lazy dictionaries switch when
    // they land). Picking the current language just closes.
    const useBtn = e.target.closest('[data-lang-use]');
    if (useBtn) {
      const code = useBtn.dataset.langUse;
      closeLanguagePanel({ refocus: false });
      if (code !== getLang()) setLang(code);
    }
  });

  // Capture phase so Escape closes the panel before the mobile
  // drawer's own Escape handler can also close the drawer beneath it.
  document.addEventListener('keydown', (e) => {
    if (!isOpen) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      closeLanguagePanel();
    } else if (e.key === 'Tab') {
      const focusables = panelEl.querySelectorAll('button:not([disabled]), input');
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }, true);
}

export function openLanguagePanel(trigger) {
  ensurePanel();
  renderPanel();
  lastTrigger = trigger || null;
  lastTrigger?.setAttribute('aria-expanded', 'true');
  prevBodyOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  rootEl.hidden = false;
  isOpen = true;
  // Next frame so the open transition runs from the closed state.
  requestAnimationFrame(() => rootEl.classList.add('is-open'));
  // Desktop: type-to-search straight away. Mobile: focusing the
  // search would pop the keyboard over the grid, so focus close.
  const focusTarget = window.innerWidth > 767
    ? panelEl.querySelector('[data-lang-panel-search]')
    : panelEl.querySelector('[data-lang-close]');
  focusTarget?.focus({ preventScroll: true });
  // Keep the current language in view inside the scrollable grid.
  panelEl.querySelector('.lv-lang-card.is-current')
    ?.scrollIntoView({ block: 'nearest' });
}

export function closeLanguagePanel({ refocus = true } = {}) {
  if (!isOpen) return;
  isOpen = false;
  rootEl.classList.remove('is-open');
  rootEl.hidden = true;
  document.body.style.overflow = prevBodyOverflow;
  lastTrigger?.setAttribute('aria-expanded', 'false');
  if (refocus && lastTrigger?.isConnected) lastTrigger.focus({ preventScroll: true });
  lastTrigger = null;
}
