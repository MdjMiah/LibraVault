/**
 * Language mega panel — one panel, two clearly separate jobs:
 *
 *   1. Browse a collection: each card's main area links to
 *      /language/<archive-code> (the same kind of page the sidebar's
 *      Bengali Collection entry opens).
 *   2. Switch the interface language: each card's footer button
 *      ("Use as interface" / "✓ Interface language") calls setLang().
 *
 * Opened by any [data-lang-open] trigger — the sidebar language row
 * (desktop mega menu), the topbar globe pill (header), the mobile
 * drawer language row and the user-menu language row. Triggers are
 * rendered in the initial shell markup (no async insertion, so no
 * layout shift); the panel itself is a fixed overlay appended to
 * <body> on first open.
 *
 * UI language codes (i18n.js LANGS) differ from archive.org language
 * codes, so ARCHIVE_CODE maps every UI code to the code the
 * /language/:code route queries with. All 23 UI languages have a
 * matching entry in languagePage.js LANGUAGE_NAMES.
 */
import { LANGS, getLang, setLang, t } from '../i18n.js?v=20261219n';
import { icon, escapeHtml } from '../utils/format.js?v=20261219n';

/** UI code (i18n.js) → archive.org language code (/language/:code). */
export const ARCHIVE_CODE = {
  en: 'eng', bn: 'ben', hi: 'hin', ar: 'ara', ur: 'urd', es: 'spa',
  fr: 'fra', de: 'deu', pt: 'por', it: 'ita', id: 'ind', tr: 'tur',
  ru: 'rus', ta: 'tam', te: 'tel', mr: 'mar', gu: 'guj', pa: 'pan',
  kn: 'kan', ml: 'mal', ja: 'jpn', ko: 'kor', zh: 'chi'
};

/**
 * Top language categories for the sidebar / drawer "Categories"
 * section (browse-by-language, kept separate from the media-type
 * nav). Bengali keeps its curated /bengali page; the rest link to
 * /language/<archive-code>. "All languages" opens the mega panel.
 */
export const LANGUAGE_CATEGORY_CODES = ['bn', 'hi', 'en', 'ur', 'ar', 'es'];

export function languageCategoryItems() {
  return LANGUAGE_CATEGORY_CODES.map((code) => {
    const lang = LANGS.find((l) => l.code === code);
    const archive = ARCHIVE_CODE[code];
    return {
      code,
      archive,
      href: code === 'bn' ? '/bengali' : `/language/${archive}`,
      label: lang.english !== lang.label ? `${lang.label} · ${lang.english}` : lang.label,
      match: (p) => p === (code === 'bn' ? '/bengali' : `/language/${archive}`)
        || p === `/language/${archive}`
    };
  });
}

/** The language the interface is currently in (LANGS entry). */
export function currentLanguage() {
  return LANGS.find((l) => l.code === getLang()) || LANGS[0];
}

const triggerAttrs = () => {
  const cur = currentLanguage();
  const label = `${t('language')}: ${cur.label}`;
  return `type="button" data-lang-open aria-haspopup="dialog" aria-expanded="false" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}"`;
};

/** Header globe pill (replaces the old native <select>; sized to the
 *  boot skeleton's .lv-boot-lang placeholder: 118×44). */
export function languageTopButtonHtml() {
  const cur = currentLanguage();
  return `<button ${triggerAttrs()} class="lv-lang-topbtn">
      ${icon('globe', 19)}
      <span class="lv-lang-topbtn-name" lang="${cur.code}" dir="${cur.dir || 'ltr'}">${escapeHtml(cur.label)}</span>
      ${icon('chevronDown', 15)}
    </button>`;
}

/** Sidebar (mega menu) language row, pinned above the user card. */
export function languageSidebarButtonHtml() {
  const cur = currentLanguage();
  return `<button ${triggerAttrs()} class="lv-lang-sidebtn">
      <span class="lv-lang-sidebtn-icon">${icon('globe', 19)}</span>
      <span class="lv-lang-sidebtn-text">
        <span class="lv-lang-sidebtn-label">${t('language')}</span>
        <span class="lv-lang-sidebtn-name" lang="${cur.code}" dir="${cur.dir || 'ltr'}">${escapeHtml(cur.label)}</span>
      </span>
      <span class="lv-lang-sidebtn-chev">${icon('chevronRight', 16)}</span>
    </button>`;
}

/** Mobile drawer language row (fixed under the drawer head). */
export function languageDrawerButtonHtml() {
  const cur = currentLanguage();
  return `<button ${triggerAttrs()} class="lv-lang-drawerbtn">
      <span class="lv-lang-sidebtn-icon">${icon('globe', 19)}</span>
      <span class="lv-lang-sidebtn-text">
        <span class="lv-lang-sidebtn-label">${t('language')}</span>
        <span class="lv-lang-sidebtn-name" lang="${cur.code}" dir="${cur.dir || 'ltr'}">${escapeHtml(cur.label)}</span>
      </span>
      <span class="lv-lang-sidebtn-chev">${icon('chevronRight', 16)}</span>
    </button>`;
}

/** User-menu language row. */
export function languageMenuButtonHtml() {
  const cur = currentLanguage();
  return `<button ${triggerAttrs()} class="user-menu-item lv-lang-menubtn" role="menuitem">
      ${icon('globe', 18)}<span>${t('language')}</span>
      <span class="user-menu-meta lv-lang-menu-meta" lang="${cur.code}" dir="${cur.dir || 'ltr'}">${escapeHtml(cur.label)}</span>
    </button>`;
}

function ensureStyles() {
  if (typeof document === 'undefined' || document.getElementById('lv-lang-panel-styles')) return;
  const style = document.createElement('style');
  style.id = 'lv-lang-panel-styles';
  style.textContent = `
    /* ---- Triggers ---- */
    .lv-lang-topbtn{display:inline-flex;align-items:center;gap:7px;width:118px;height:44px;padding:0 12px;border-radius:999px;border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-secondary);font-family:var(--font-display);font-size:.85rem;font-weight:700;cursor:pointer;flex-shrink:0;transition:background var(--transition-fast),color var(--transition-fast),border-color var(--transition-fast)}
    .lv-lang-topbtn svg{flex-shrink:0}
    .lv-lang-topbtn svg:first-child{color:var(--brand-gold)}
    .lv-lang-topbtn-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:start;color:var(--text-primary)}
    .lv-lang-topbtn:hover,.lv-lang-topbtn:focus-visible{border-color:var(--brand-gold-border);background:var(--brand-gold-soft);outline:none}
    @media (max-width:767px){.lv-lang-topbtn{display:none}}
    .lv-lang-sidebtn,.lv-lang-drawerbtn{display:flex;align-items:center;gap:11px;width:100%;min-height:52px;padding:6px 12px;margin-bottom:8px;border-radius:14px;border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);color:var(--text-primary);font-family:var(--font-display);cursor:pointer;text-align:start;box-sizing:border-box;transition:background var(--transition-fast),border-color var(--transition-fast)}
    .lv-lang-drawerbtn{margin-bottom:0}
    .lv-lang-sidebtn:hover,.lv-lang-sidebtn:focus-visible,.lv-lang-drawerbtn:hover,.lv-lang-drawerbtn:focus-visible{background:var(--pill-bg-hover);outline:none}
    .lv-lang-sidebtn-icon{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;flex-shrink:0;background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold),var(--brand-gold-deep));color:#0B0E16;box-shadow:0 4px 14px rgba(245,183,73,.28)}
    .lv-lang-sidebtn-text{display:flex;flex-direction:column;gap:0;min-width:0;flex:1;line-height:1.25}
    .lv-lang-sidebtn-label{font-family:var(--font-mono);font-size:.62rem;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .lv-lang-sidebtn-name{font-size:.95rem;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .lv-lang-sidebtn-chev{flex-shrink:0;color:var(--text-muted);display:grid;place-items:center}
    html[dir="rtl"] .lv-lang-sidebtn-chev{transform:scaleX(-1)}
    .lv-lang-menu-meta{color:var(--brand-gold)!important;font-size:.85rem!important}
    /* Collapsed rail + tablet icon rail: globe only, like nav links */
    .app-shell.sidebar-collapsed .lv-lang-sidebtn-text,.app-shell.sidebar-collapsed .lv-lang-sidebtn-chev{display:none}
    .app-shell.sidebar-collapsed .lv-lang-sidebtn{justify-content:center;padding:6px 0;min-height:48px}
    @media (min-width:768px) and (max-width:1100px){
      .lv-lang-sidebtn-text,.lv-lang-sidebtn-chev{display:none}
      .lv-lang-sidebtn{justify-content:center;padding:6px 0;min-height:48px}
    }
    /* ---- Categories section (browse by language) ---- */
    .sidebar-section-categories .sidebar-link{min-height:40px;font-size:.9rem}
    .lv-lang-cat-code{flex-shrink:0;min-width:32px;text-align:center;font-family:var(--font-mono);font-size:.62rem;font-weight:700;letter-spacing:.06em;padding:4px 2px;border-radius:6px;background:var(--pill-bg);color:var(--text-muted);box-sizing:border-box}
    .sidebar-link.active .lv-lang-cat-code,.lv-drawer-link.active .lv-lang-cat-code{background:var(--brand-gold-soft);color:var(--brand-gold)}
    .lv-lang-allbtn{width:100%;background:none;cursor:pointer;text-align:start;font-family:inherit}
    .lv-lang-allbtn svg{color:var(--brand-gold)}
    /* Collapsed/tablet rail hides link text spans; keep the code chip */
    .app-shell.sidebar-collapsed .sidebar-link .lv-lang-cat-code{display:block}
    @media (min-width:768px) and (max-width:1100px){
      .sidebar-section-categories .sidebar-link{min-height:48px}
      .sidebar-section-categories .lv-lang-cat-code{display:block}
    }
    /* Long nav labels ellipsis, never clip */
    .sidebar-link span:not(.nav-badge),.lv-drawer-link span:not(.lv-drawer-badge){min-width:0;overflow:hidden;text-overflow:ellipsis}
    /* ---- Mega panel ---- */
    .lv-lang-panel-root{position:fixed;inset:0;z-index:90;display:flex;align-items:flex-start;justify-content:center;padding:24px 16px;box-sizing:border-box}
    .lv-lang-panel-root[hidden]{display:none}
    .lv-lang-panel-backdrop{position:absolute;inset:0;background:var(--scrim-dark);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);opacity:0;transition:opacity .22s var(--ease-studio)}
    .lv-lang-panel{position:relative;width:min(920px,100%);max-height:calc(100dvh - 48px);display:flex;flex-direction:column;background:var(--bg-glass-strong);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);border:1px solid var(--card-border);border-radius:22px;box-shadow:var(--card-shadow);color:var(--text-primary);opacity:0;transform:translateY(10px) scale(.99);transition:opacity .22s var(--ease-studio),transform .22s var(--ease-studio);overflow:hidden}
    .lv-lang-panel-root.is-open .lv-lang-panel-backdrop{opacity:1}
    .lv-lang-panel-root.is-open .lv-lang-panel{opacity:1;transform:none}
    .lv-lang-panel-head{display:flex;align-items:flex-start;gap:13px;padding:18px 20px 14px;border-bottom:1px solid var(--divider-subtle);flex-shrink:0}
    .lv-lang-panel-globe{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;flex-shrink:0;background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold),var(--brand-gold-deep));color:#0B0E16;box-shadow:0 4px 16px rgba(245,183,73,.3)}
    .lv-lang-panel-headtext{flex:1;min-width:0}
    .lv-lang-panel-title{font-family:var(--font-display);font-size:1.18rem;font-weight:800;line-height:1.2;margin:0}
    .lv-lang-panel-hint{color:var(--text-muted);font-size:.86rem;line-height:1.45;margin:3px 0 0}
    .lv-lang-panel-legend{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}
    .lv-lang-panel-legend span{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-secondary);font-size:.74rem;font-weight:700}
    .lv-lang-panel-legend svg{color:var(--brand-gold);flex-shrink:0}
    .lv-lang-panel-close{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;flex-shrink:0;color:var(--text-secondary);background:var(--pill-bg);border:1px solid var(--card-border);cursor:pointer;transition:background var(--transition-fast),color var(--transition-fast),border-color var(--transition-fast)}
    .lv-lang-panel-close:hover,.lv-lang-panel-close:focus-visible{background:var(--brand-gold-soft);border-color:var(--brand-gold-border);color:var(--brand-gold);outline:none}
    .lv-lang-panel-search{padding:14px 20px 4px;flex-shrink:0}
    .lv-lang-panel-search input{width:100%;height:44px;padding:0 14px;border-radius:12px;border:1px solid var(--card-border);background:var(--input-bg,var(--pill-bg));color:var(--text-primary);font-family:var(--font-body);font-size:.95rem;box-sizing:border-box}
    .lv-lang-panel-search input:focus{outline:none;border-color:var(--brand-gold)}
    .lv-lang-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(196px,1fr));grid-auto-rows:max-content;align-content:start;gap:10px;padding:14px 20px 20px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;min-height:0}
    .lv-lang-card{display:flex;flex-direction:column;border:1px solid var(--card-border);border-radius:16px;background:var(--pill-bg);overflow:hidden;transition:border-color var(--transition-fast),background var(--transition-fast)}
    .lv-lang-card:hover{border-color:var(--brand-gold-border)}
    .lv-lang-card.is-current{background:var(--brand-gold-soft);border-color:var(--brand-gold)}
    .lv-lang-card[hidden],.lv-lang-panel-none[hidden]{display:none}
    .lv-lang-card-main{display:flex;flex-direction:column;gap:2px;flex:1;padding:13px 14px 11px;text-decoration:none;color:var(--text-primary);min-width:0}
    .lv-lang-card-main:focus-visible{outline:2px solid var(--brand-gold);outline-offset:-2px}
    .lv-lang-card-native{font-family:var(--font-display);font-size:1.12rem;font-weight:800;line-height:1.3;overflow-wrap:anywhere}
    .lv-lang-card-english{color:var(--text-muted);font-size:.8rem;font-weight:600}
    .lv-lang-card-browse{display:inline-flex;align-items:center;gap:6px;margin-top:8px;color:var(--brand-gold);font-size:.8rem;font-weight:700}
    .lv-lang-card-browse svg{flex-shrink:0}
    html[dir="rtl"] .lv-lang-card-browse .lv-lang-browse-chev{transform:scaleX(-1)}
    .lv-lang-card-use{display:flex;align-items:center;justify-content:center;gap:7px;width:100%;min-height:44px;padding:8px 10px;border:0;border-top:1px solid var(--divider-subtle);background:none;color:var(--text-secondary);font-family:var(--font-display);font-size:.82rem;font-weight:700;cursor:pointer;text-align:center;transition:background var(--transition-fast),color var(--transition-fast)}
    .lv-lang-card-use{box-sizing:border-box}
    .lv-lang-card-use svg{flex-shrink:0}
    .lv-lang-card-use span{min-width:0;overflow-wrap:anywhere}
    .lv-lang-card-use:hover,.lv-lang-card-use:focus-visible{background:var(--pill-bg-hover);color:var(--text-primary);outline:none}
    .lv-lang-card.is-current .lv-lang-card-use{background:var(--brand-gold);color:#0B0E16}
    .lv-lang-panel-none{grid-column:1/-1;padding:22px;color:var(--text-muted);text-align:center;font-size:.92rem}
    @media (max-width:767px){
      .lv-lang-panel-root{padding:10px}
      .lv-lang-panel{width:100%;max-height:calc(100dvh - 20px);border-radius:20px}
      .lv-lang-panel-head{padding:15px 16px 12px}
      .lv-lang-panel-search{padding:12px 16px 2px}
      .lv-lang-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:12px 16px 16px}
      .lv-lang-card-main{padding:11px 12px 9px}
      .lv-lang-card-native{font-size:1.02rem}
      .lv-lang-card-use{font-size:.78rem;padding:8px 6px}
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
  const archive = ARCHIVE_CODE[lang.code];
  const isCurrent = getLang() === lang.code;
  const search = `${lang.label} ${lang.english} ${lang.code} ${archive || ''}`.toLowerCase();
  return `
    <div class="lv-lang-card${isCurrent ? ' is-current' : ''}" data-lang-card data-lang-search="${escapeHtml(search)}">
      <a class="lv-lang-card-main" href="/language/${archive}" data-nav
         aria-label="${escapeHtml(`${lang.english} — ${t('browseCollection')}`)}">
        <span class="lv-lang-card-native" lang="${lang.code}" dir="${lang.dir || 'ltr'}">${escapeHtml(lang.label)}</span>
        ${lang.english !== lang.label ? `<span class="lv-lang-card-english" lang="en" dir="ltr">${escapeHtml(lang.english)}</span>` : ''}
        <span class="lv-lang-card-browse">${icon('books', 15)}<span>${t('browseCollection')}</span><span class="lv-lang-browse-chev">${icon('chevronRight', 14)}</span></span>
      </a>
      <button type="button" class="lv-lang-card-use" data-lang-use="${lang.code}"
        aria-pressed="${isCurrent}"
        aria-label="${escapeHtml(`${t(isCurrent ? 'interfaceLanguage' : 'useInterfaceLanguage')}: ${lang.english}`)}">
        ${isCurrent ? icon('check', 15) : icon('globe', 15)}
        <span>${t(isCurrent ? 'interfaceLanguage' : 'useInterfaceLanguage')}</span>
      </button>
    </div>`;
}

function renderPanel() {
  panelEl.innerHTML = `
    <div class="lv-lang-panel-head">
      <span class="lv-lang-panel-globe" aria-hidden="true">${icon('globe', 21)}</span>
      <div class="lv-lang-panel-headtext">
        <h2 class="lv-lang-panel-title" id="lv-lang-panel-title">${t('language')}</h2>
        <p class="lv-lang-panel-hint">${t('languagePanelHint')}</p>
        <div class="lv-lang-panel-legend" aria-hidden="true">
          <span>${icon('books', 13)}${t('browseCollection')}</span>
          <span>${icon('globe', 13)}${t('useInterfaceLanguage')}</span>
        </div>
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

  rootEl.addEventListener('click', (e) => {
    if (e.target.closest('[data-lang-backdrop]') || e.target.closest('[data-lang-close]')) {
      closeLanguagePanel();
      return;
    }
    const useBtn = e.target.closest('[data-lang-use]');
    if (useBtn) {
      const code = useBtn.dataset.langUse;
      closeLanguagePanel({ refocus: false });
      // Shell re-renders via onLangChange (app.js); lazy dictionaries
      // switch when they land. Picking the current language just closes.
      if (code !== getLang()) setLang(code);
      return;
    }
    // Collection link: router intercepts data-nav; we just close.
    if (e.target.closest('a[data-nav]')) closeLanguagePanel({ refocus: false });
  });

  // Capture phase so Escape closes the panel before the mobile
  // drawer's own Escape handler can also close the drawer beneath it.
  document.addEventListener('keydown', (e) => {
    if (!isOpen) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      closeLanguagePanel();
    } else if (e.key === 'Tab') {
      const focusables = panelEl.querySelectorAll('a[href], button:not([disabled]), input');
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

// Any [data-lang-open] trigger anywhere (sidebar, header, drawer,
// user menu) opens the panel — delegation survives shell re-renders.
if (typeof document !== 'undefined') {
  ensureStyles();
  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-lang-open]');
    if (trigger) openLanguagePanel(trigger);
  });
}
