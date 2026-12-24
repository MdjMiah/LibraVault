/**
 * Language triggers — the small shell half of the language mega panel.
 *
 * Sidebar/topbar/drawer/user-menu buttons + the sidebar Categories
 * items render at boot, so they live here; the panel itself
 * (components/languagePanel.js: grid, search, panel styles) is
 * lazy-loaded on the first [data-lang-open] click, keeping ~12KB
 * of panel code off first paint. Trigger styles inject at import
 * (the shell buttons need them immediately, no layout shift).
 *
 * UI language codes (i18n.js LANGS) differ from archive.org language
 * codes, so ARCHIVE_CODE maps every UI code to the code the
 * /language/:code route queries with.
 */
import { LANGS, getLang, t } from '../i18n.js?v=20261224b';
import { icon, escapeHtml } from '../utils/format.js?v=20261224b';
import { taxonomySlug } from '../services/slug.js?v=20261224b';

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
      href: code === 'bn' ? '/bengali' : `/language/${taxonomySlug('language', archive)}`,
      label: lang.english !== lang.label ? `${lang.label} · ${lang.english}` : lang.label,
      match: (p) => p === (code === 'bn' ? '/bengali' : `/language/${taxonomySlug('language', archive)}`)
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

function ensureTriggerStyles() {
  if (typeof document === 'undefined' || document.getElementById('lv-lang-trigger-styles')) return;
  const style = document.createElement('style');
  style.id = 'lv-lang-trigger-styles';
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
  `;
  document.head.appendChild(style);
}

// Any [data-lang-open] trigger anywhere (sidebar, header, drawer,
// user menu) opens the panel — delegation survives shell re-renders.
// The panel module loads on first click (then stays cached).
if (typeof document !== 'undefined') {
  ensureTriggerStyles();
  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-lang-open]');
    if (!trigger) return;
    import('./languagePanel.js?v=20261224b')
      .then((m) => m.openLanguagePanel(trigger))
      .catch(() => {});
  });
}
