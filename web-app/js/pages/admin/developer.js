/**
 * Admin tab: developer — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 *
 * Sitemap control centre + manual filter lists + Developer Help.
 * The server generates a VAST sitemap set by default
 * (sitemap-index.xml → per-type partition files, up to 5,000 URLs
 * each) on the query route /sitemap-items.xml?type=<key>&part=<n>.
 * The toggles/partition counts and the manual filter lists here are
 * an OVERRIDE saved through the normal settings path
 * (persistSettings → dataService.saveSettings): Firebase connected
 * → Firestore settings/site, which the server sitemap and search
 * honour; demo → this browser's local demo DB only, and the live
 * server keeps its own defaults. The tab says so plainly instead of
 * pretending a demo save is live.
 *
 * Saved shape (exact — server helper reads settings/site):
 *   persistSettings({
 *     sitemap: { types: { <key>: { enabled, partitions }, … } },
 *     filters: { blockIdentifiers: [], blockCollections: [],
 *                featuredIdentifiers: [] }
 *   (an existing filters.minDownloads is preserved untouched)
 *   })
 * Read back via dataService.getSettings() (mergeSettings keeps
 * unknown keys; other tabs' saves merge over the settings cache).
 * Legacy saved {pages} values are still read as partitions.
 */
import { esc, icon } from './shared.js?v=20261224b';
import { showToast } from '../../components/ui.js?v=20261224b';
import { getSettings } from '../../services/dataService.js?v=20261224b';

const SITE = 'https://ebookmela.co.in';
const INDEX_URL = `${SITE}/sitemap-index.xml`;
const URLS_PER_FILE = 10000;
const MAX_PARTITIONS = 1000; // per type → up to 5,000,000 URLs per type
const PREVIEW_LINKS = 3; // paged links shown per type (+ the last one)

/* Partition-model defaults. These are ESTIMATES for the UI only —
   the real catalogue size (and therefore the real file count in
   the index) is whatever the server actually has; Live count
   check below shows the real numbers. Software is the roughest
   estimate until the server count settles. */
const TYPES = [
  { key: 'books', label: 'Books', icon: 'books', partitions: 10, urls: 56050,
    note: 'Project Gutenberg book pages (/book/…).' },
  { key: 'bengali', label: 'Bengali books', icon: 'bookmark', partitions: 8, urls: 48158,
    note: 'Bengali-language book pages (/book/…), listed separately for Bengali search.' },
  { key: 'popular', label: 'Popular books', icon: 'books', partitions: 18, urls: 114854,
    note: 'Open-source books with 1,000+ downloads (/book/…) — junk tail বাদ।' },
  { key: 'audio', label: 'Audio (LibriVox)', icon: 'audio', partitions: 5, urls: 22008,
    note: 'LibriVox audiobook pages (/audio/…).' },
  { key: 'audiobooks', label: 'Audiobooks & poetry', icon: 'audio', partitions: 9, urls: 53734,
    note: 'Non-LibriVox audiobook pages (/audio/…).' },
  { key: 'video', label: 'Video / films', icon: 'video', partitions: 5, urls: 30696,
    note: 'Watch pages (/watch/…) for feature films.' },
  { key: 'images', label: 'Images (Met)', icon: 'images', partitions: 19, urls: 140923,
    note: 'Met Museum image pages (/image/…). Safe Mode-এ license না থাকায় hub fallback।' },
  { key: 'software', label: 'Software', icon: 'software', partitions: 2, urls: 15685,
    note: 'Software pages (/software/…) — 1,000+ download classic program/game।' },
  { key: 'weekly-books', label: 'Weekly popular books', icon: 'books', partitions: 7, urls: 43540,
    note: 'এই সপ্তাহে 100+ download, all-time sitemap-এ নেই এমন book (/book/…)।' },
  { key: 'weekly-audio', label: 'Weekly popular audio', icon: 'audio', partitions: 4, urls: 21791,
    note: 'এই সপ্তাহে 100+ download, LibriVox/audiobooks-এর বাইরের audio (/audio/…)।' },
  { key: 'weekly-video', label: 'Weekly popular films', icon: 'video', partitions: 5, urls: 31303,
    note: 'এই সপ্তাহে 100+ download, feature_films-এর বাইরের film (/watch/…)।' },
  { key: 'weekly-images', label: 'Weekly popular images', icon: 'images', partitions: 2, urls: 9028,
    note: 'এই সপ্তাহে 100+ download, Met-এর বাইরের image (/image/…)।' },
  { key: 'weekly-software', label: 'Weekly popular software', icon: 'software', partitions: 2, urls: 10381,
    note: 'এই সপ্তাহে 100+ download, all-time software sitemap-এর বাইরের software (/software/…)।' },
  { key: 'creators', label: 'Creators', icon: 'users', partitions: 1, urls: 5000,
    note: 'Creator page (/creator/…) — top 5,000 creator।' },
  { key: 'tags', label: 'Tags', icon: 'bookmark', partitions: 1, urls: 58,
    note: 'Subject/tag page (/tag/…)।' },
  { key: 'collections', label: 'Collections', icon: 'files', partitions: 1, urls: 32,
    note: 'Archive collection page (/archive-collection/…)।' },
  { key: 'languages', label: 'Languages', icon: 'explore', partitions: 1, urls: 27,
    note: 'Language page (/language/…) + /bengali।' },
  { key: 'years', label: 'Years', icon: 'clock', partitions: 1, urls: 250,
    note: 'Year + decade page (/year/1800–2026, /year/1910s…)।' },
  { key: 'publishers', label: 'Publishers', icon: 'books', partitions: 1, urls: 600,
    note: 'Publisher page (/publisher/…) — top 600।' }
];

const clampPartitions = (v, fallback) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.min(MAX_PARTITIONS, Math.max(1, n)) : fallback;
};
const fmt = (n) => Number(n || 0).toLocaleString('en-IN');
const pagedUrl = (key, part) => `${SITE}/sitemap-items.xml?type=${key}&part=${part}`;

/** Saved override merged over the vast defaults (never throws). */
function readConfig(state) {
  let saved = null;
  try {
    const all = getSettings();
    saved = all?.sitemap?.types || all?.sitemapConfig || null;
  } catch { saved = null; }
  if (!saved) saved = state?.settings?.sitemap?.types
    || state?.settings?.sitemapConfig || null;
  const cfg = {};
  for (const t of TYPES) {
    const s = saved && typeof saved === 'object' ? saved[t.key] : null;
    cfg[t.key] = {
      enabled: s?.enabled !== false,
      partitions: clampPartitions(s?.partitions ?? s?.pages, t.partitions)
    };
  }
  return { cfg, hasOverride: Boolean(saved && typeof saved === 'object'
    && TYPES.some((t) => saved[t.key])) };
}
const typeUrls = (t, partitions) => Math.round((t.urls || partitions * URLS_PER_FILE)
  * Math.min(partitions, t.partitions) / t.partitions);
const estimate = (cfg) => TYPES.reduce((sum, t) =>
  sum + (cfg[t.key].enabled ? typeUrls(t, cfg[t.key].partitions) : 0), 0);
const fileCount = (cfg) => TYPES.reduce((sum, t) =>
  sum + (cfg[t.key].enabled ? cfg[t.key].partitions : 0), 0);

/* ── Manual filter lists ───────────────────────────────────────────
   blockIdentifiers / blockCollections hide specific items or whole
   archive.org collections; featuredIdentifiers pin items to the
   front (allowlist). Saved in the same settings write as sitemap. */
const FILTER_LISTS = [
  { key: 'blockIdentifiers', icon: 'lock',
    title: 'Blocklist — item identifier',
    hint: 'এই identifier-এর item search, sitemap আর featured থেকে বাদ যাবে।',
    placeholder: 'যেমন: item-identifier-123' },
  { key: 'blockCollections', icon: 'filter',
    title: 'Blocklist — collection',
    hint: 'এই archive.org collection-এর সব item বাদ যাবে।',
    placeholder: 'যেমন: collection_name' },
  { key: 'featuredIdentifiers', icon: 'like',
    title: 'Featured pin — identifier (allowlist)',
    hint: 'Allowlist — এই item আগে (pin) দেখাবে, blocklist থাকলেও বাদ যাবে না।',
    placeholder: 'যেমন: priyo-boi-identifier' }
];
const cleanList = (v) => [...new Set((Array.isArray(v) ? v : [])
  .map((x) => String(x || '').trim()).filter(Boolean))];
function readFilters(state) {
  let fromCache = null;
  try { fromCache = getSettings()?.filters || null; } catch { fromCache = null; }
  const fromState = state?.settings?.filters || null;
  const hasAny = (f) => Boolean(f && (cleanList(f.blockIdentifiers).length
    || cleanList(f.blockCollections).length
    || cleanList(f.featuredIdentifiers).length || Number(f.minDownloads) > 0));
  const saved = hasAny(fromCache) ? fromCache
    : (hasAny(fromState) ? fromState : (fromCache || fromState));
  const min = Math.floor(Number(saved?.minDownloads));
  return {
    blockIdentifiers: cleanList(saved?.blockIdentifiers),
    blockCollections: cleanList(saved?.blockCollections),
    featuredIdentifiers: cleanList(saved?.featuredIdentifiers),
    /* Preserved untouched on save (set elsewhere / future UI) so a
       list edit here never silently resets the threshold. */
    minDownloads: Number.isFinite(min) && min > 0 ? min : 0
  };
}
/** Accept a bare identifier/collection, or a pasted archive.org
    /details/<id> or collection:<name> value. */
function normaliseEntry(raw) {
  let v = String(raw || '').trim();
  const details = v.match(/archive\.org\/(?:details|download)\/([^/?#\s]+)/i);
  if (details) v = decodeURIComponent(details[1]);
  const coll = v.match(/collection:([A-Za-z0-9._-]+)/i);
  if (coll) v = coll[1];
  return v.replace(/^\/+|\/+$/g, '');
}
const validEntry = (v) => /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/.test(v);

/* Responsive fixes scoped to this tab (shell CSS lives in adminPage.js):
   type cards stack on mobile, long sitemap URLs wrap instead of
   overflowing, and every tap target is at least 44px tall. Colours come
   only from the shell's CSS variables, so dark/light both work. */
const CSS = `<style>
.lv5-dev{min-width:0}
.lv5-dev .adm-card>.sub,.lv5-dev .adm-banner{overflow-wrap:anywhere}
.lv5-dev .adm-mini{min-height:44px}
.lv5-dev .adm-btn{max-width:100%;min-height:44px}
.lv5-dev .adm-switch{min-width:44px;min-height:44px}
.lv5-dev select{min-height:44px;max-width:100%}
.lv5-dev .dev-url{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 12px}
.lv5-dev .dev-url code{flex:1 1 240px;min-width:0;overflow-wrap:anywhere;
  font-family:var(--font-mono);font-size:.86rem;color:var(--brand-gold);
  padding:11px 13px;border-radius:12px;border:1px solid var(--card-border);
  background:var(--input-bg)}
.lv5-dev .dev-steps{margin:0;padding-left:20px;color:var(--text-secondary);
  line-height:1.75;font-size:.92rem}
.lv5-dev .dev-steps b{color:var(--text-primary)}
.lv5-dev .dev-total{text-align:center;padding:8px 0 2px}
.lv5-dev .dev-total .n{font-size:clamp(2rem,7vw,3rem);font-weight:800;line-height:1.1;
  color:var(--brand-gold);overflow-wrap:anywhere}
.lv5-dev .dev-total .l{margin-top:6px;color:var(--text-secondary);font-size:.92rem;line-height:1.6}
.lv5-dev .dev-grid{display:grid;gap:14px;margin-top:16px;
  grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))}
.lv5-dev .dev-type{padding:16px;border-radius:16px;border:1px solid var(--card-border);
  background:var(--bg-surface-low);min-width:0}
.lv5-dev .dev-type.off{opacity:.72}
.lv5-dev .dev-type-head{display:flex;gap:12px;align-items:flex-start;
  justify-content:space-between;flex-wrap:wrap}
.lv5-dev .dev-type-head h3{margin:0;font-size:1rem;color:var(--text-primary);
  display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.lv5-dev .dev-type-head h3 .ic{color:var(--brand-gold);display:inline-flex;flex:0 0 auto}
.lv5-dev .dev-type .note{margin:8px 0 0;color:var(--text-muted);font-size:.86rem;
  line-height:1.6;overflow-wrap:anywhere}
.lv5-dev .dev-type .adm-field{margin-top:14px}
.lv5-dev .dev-type .adm-field input{min-height:44px}
.lv5-dev .dev-est{margin:12px 0 0;color:var(--text-secondary);font-size:.9rem;line-height:1.6}
.lv5-dev .dev-est b{color:var(--text-primary)}
.lv5-dev .dev-links{margin-top:12px;display:grid;gap:6px}
.lv5-dev .dev-link{display:flex;gap:8px;align-items:center;min-width:0}
.lv5-dev .dev-link code{flex:1 1 auto;min-width:0;overflow-wrap:anywhere;
  font-family:var(--font-mono);font-size:.78rem;color:var(--text-secondary)}
.lv5-dev .dev-link .adm-mini{flex:0 0 auto;margin:0}
.lv5-dev .dev-more{color:var(--text-muted);font-size:.84rem;line-height:1.6}
.lv5-dev .dev-live{margin-top:14px;display:grid;gap:8px;color:var(--text-secondary);
  font-size:.92rem;line-height:1.65;overflow-wrap:anywhere}
.lv5-dev .dev-live b{color:var(--text-primary)}
.lv5-dev .dev-live .err{color:var(--brand-crimson)}
@media (max-width:560px){
  .lv5-dev .adm-card{padding:16px}
  .lv5-dev .adm-form-actions .adm-btn{flex:1 1 150px}
  .lv5-dev .dev-url .adm-btn{flex:1 1 130px}
}
/* Developer Help — collapsible manual-task guides (Bengali). */
.lv5-dev .dev-help{display:grid;gap:10px;margin-top:14px}
.lv5-dev .dev-help details{border:1px solid var(--card-border);border-radius:14px;
  background:var(--bg-surface-low);min-width:0;overflow:hidden}
.lv5-dev .dev-help summary{display:flex;align-items:center;gap:10px;min-height:44px;
  padding:12px 14px;cursor:pointer;list-style:none;color:var(--text-primary);
  font-weight:700;font-size:.96rem;line-height:1.5;overflow-wrap:anywhere}
.lv5-dev .dev-help summary::-webkit-details-marker{display:none}
.lv5-dev .dev-help summary .ic{color:var(--brand-gold);display:inline-flex;flex:0 0 auto}
.lv5-dev .dev-help summary .chev{margin-left:auto;flex:0 0 auto;color:var(--text-muted);
  transition:transform .2s ease}
.lv5-dev .dev-help details[open] summary .chev{transform:rotate(180deg)}
.lv5-dev .dev-help .body{padding:2px 14px 14px;min-width:0}
.lv5-dev .dev-help .body p{margin:0 0 10px;color:var(--text-secondary);
  font-size:.92rem;line-height:1.7;overflow-wrap:anywhere}
.lv5-dev .dev-help .body p b,.lv5-dev .dev-help .dev-steps b{color:var(--text-primary)}
.lv5-dev .dev-help code{font-family:var(--font-mono);font-size:.85em;
  color:var(--brand-gold);overflow-wrap:anywhere}
.lv5-dev .dev-help a{color:var(--brand-gold);overflow-wrap:anywhere}
.lv5-dev .dev-warn{margin:10px 0 0;padding:11px 13px;border-radius:12px;
  border:1px solid var(--brand-crimson);color:var(--text-secondary);
  font-size:.9rem;line-height:1.65;overflow-wrap:anywhere}
.lv5-dev .dev-warn b{color:var(--brand-crimson)}
.lv5-dev .dev-copyrow{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}
.lv5-dev .dev-copyrow code{flex:1 1 220px;min-width:0;overflow-wrap:anywhere;
  font-family:var(--font-mono);font-size:.84rem;color:var(--brand-gold);
  padding:10px 12px;border-radius:12px;border:1px solid var(--card-border);
  background:var(--input-bg)}
.lv5-dev .dev-copyrow .adm-mini{flex:0 0 auto;margin:0}
.lv5-dev .dev-help-search{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:12px}
.lv5-dev .dev-help-search input{flex:1 1 240px;min-width:0;min-height:44px;
  padding:10px 13px;border-radius:12px;border:1px solid var(--card-border);
  background:var(--input-bg);color:var(--text-primary);font-size:.95rem}
.lv5-dev .dev-help-count{color:var(--text-muted);font-size:.86rem}
.lv5-dev .dev-cat{margin:18px 0 2px;font-size:.92rem;letter-spacing:.02em;
  color:var(--brand-gold);overflow-wrap:anywhere}
.lv5-dev .dev-guide[hidden],.lv5-dev .dev-cat[hidden]{display:none}
/* Manual filter lists */
.lv5-dev .dev-filter-grid{display:grid;gap:14px;margin-top:16px;
  grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))}
.lv5-dev .dev-filter{padding:16px;border-radius:16px;border:1px solid var(--card-border);
  background:var(--bg-surface-low);min-width:0}
.lv5-dev .dev-filter h3{margin:0;font-size:1rem;color:var(--text-primary);
  display:flex;align-items:center;gap:8px;flex-wrap:wrap;overflow-wrap:anywhere}
.lv5-dev .dev-filter h3 .ic{color:var(--brand-gold);display:inline-flex;flex:0 0 auto}
.lv5-dev .dev-filter .hint{margin:8px 0 0;color:var(--text-muted);font-size:.86rem;
  line-height:1.6;overflow-wrap:anywhere}
.lv5-dev .dev-filter-add{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.lv5-dev .dev-filter-add input{flex:1 1 180px;min-width:0;min-height:44px;
  padding:10px 13px;border-radius:12px;border:1px solid var(--card-border);
  background:var(--input-bg);color:var(--text-primary);font-size:.95rem}
.lv5-dev .dev-filter-add .adm-btn{min-height:44px;flex:0 0 auto}
.lv5-dev .dev-chips{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 0;padding:0;list-style:none}
.lv5-dev .dev-chip{display:inline-flex;align-items:center;gap:6px;max-width:100%;
  min-height:44px;padding:6px 6px 6px 12px;border-radius:999px;
  border:1px solid var(--card-border);background:var(--input-bg);
  color:var(--text-primary);font-size:.88rem}
.lv5-dev .dev-chip code{font-family:var(--font-mono);font-size:.84rem;
  color:var(--brand-gold);overflow-wrap:anywhere;min-width:0}
.lv5-dev .dev-chip button{flex:0 0 auto;min-width:44px;min-height:44px;border:0;
  border-radius:999px;background:transparent;color:var(--brand-crimson);
  font-size:1rem;cursor:pointer}
.lv5-dev .dev-filter-empty{margin:12px 0 0;color:var(--text-muted);font-size:.88rem;line-height:1.6}
/* Guide troubleshooting block */
.lv5-dev .dev-fix{margin:12px 0 2px;padding:12px 14px;border-radius:12px;
  border:1px dashed var(--brand-gold);background:var(--bg-surface-low)}
.lv5-dev .dev-fix h4{margin:0 0 8px;font-size:.92rem;color:var(--brand-gold)}
.lv5-dev .dev-fix ul{margin:0;padding-left:18px;color:var(--text-secondary);
  font-size:.9rem;line-height:1.7}
.lv5-dev .dev-fix li{overflow-wrap:anywhere}
.lv5-dev .dev-fix b{color:var(--text-primary)}
</style>`;

function typeCard(t, c) {
  const urls = c.enabled ? typeUrls(t, c.partitions) : 0;
  const shown = [];
  if (c.enabled) {
    for (let p = 1; p <= Math.min(PREVIEW_LINKS, c.partitions); p++) shown.push(p);
    if (c.partitions > PREVIEW_LINKS + 1) shown.push('…', c.partitions);
    else if (c.partitions === PREVIEW_LINKS + 1) shown.push(c.partitions);
  }
  const linkRow = (p) => p === '…'
    ? '<div class="dev-more" aria-hidden="true">…</div>'
    : `<div class="dev-link"><code>${esc(pagedUrl(t.key, p))}</code>
       <button type="button" class="adm-mini" data-copy="${esc(pagedUrl(t.key, p))}"
         aria-label="Copy sitemap link ${esc(t.label)} part ${p}">${icon('copy', 14)} Copy</button></div>`;
  return `<div class="dev-type ${c.enabled ? '' : 'off'}" data-type-card="${t.key}">
    <div class="dev-type-head">
      <h3><span class="ic">${icon(t.icon, 19)}</span>${esc(t.label)}
        <span class="adm-pill ${c.enabled ? 'on' : 'off'}" style="margin-top:0"
          data-type-pill>${c.enabled ? 'Included' : 'Excluded'}</span></h3>
      <button type="button" class="adm-switch" role="switch" data-type-toggle="${t.key}"
        aria-checked="${c.enabled}" aria-label="Include ${esc(t.label)} in the sitemap"></button>
    </div>
    <p class="note">${esc(t.note)}</p>
    <div class="adm-field">
      <label for="adm-dev-partitions-${t.key}">Sitemap files (partitions) for ${esc(t.label)}</label>
      <input id="adm-dev-partitions-${t.key}" data-type-partitions="${t.key}" type="number"
        inputmode="numeric" min="1" max="${MAX_PARTITIONS}" step="1" value="${c.partitions}"
        ${c.enabled ? '' : 'disabled'} />
      <div class="hint">Estimate — each partition file lists up to ${fmt(URLS_PER_FILE)} URLs
      (downloads-based slices). 1–${fmt(MAX_PARTITIONS)} files. Live count check shows the real number.</div>
    </div>
    <p class="dev-est" data-type-est>${c.enabled
      ? `≈ <b>${fmt(c.partitions)}</b> file${c.partitions === 1 ? '' : 's'} × ${fmt(URLS_PER_FILE)} = up to <b>${fmt(urls)} URLs</b> (estimate)`
      : 'Not included — 0 URLs from this type.'}</p>
    <div class="dev-links" data-type-links>
      ${c.enabled ? shown.map(linkRow).join('') : ''}
      ${c.enabled ? `<p class="dev-more">≈${fmt(c.partitions)} sitemap file${c.partitions === 1 ? '' : 's'} in total
        for ${esc(t.label)} (estimate) — the index above lists every one of them; you never submit these one by one.</p>
        <div><button type="button" class="adm-mini" data-copy-all="${t.key}">
          ${icon('copy', 14)} Copy all ≈${fmt(c.partitions)} ${esc(t.label)} links</button></div>` : ''}
    </div>
  </div>`;
}


/* ── Manual filter UI ──────────────────────────────────────────────
   Three list editors (block identifier / block collection /
   featured pin). Working copy lives in bind(); Save persists the
   exact {sitemap, filters} shape. */
function filterListCard(list, entries) {
  const chips = entries.map((v) => `<li class="dev-chip"><code>${esc(v)}</code>
      <button type="button" data-filter-remove="${list.key}" data-value="${esc(v)}"
        aria-label="Remove ${esc(v)} from ${esc(list.title)}">✕</button></li>`).join('');
  return `<div class="dev-filter" data-filter-card="${list.key}">
    <h3><span class="ic">${icon(list.icon, 18)}</span>${esc(list.title)}
      <span class="adm-pill ${entries.length ? 'warn' : 'off'}" style="margin-top:0"
        data-filter-count>${fmt(entries.length)}টি</span></h3>
    <p class="hint">${esc(list.hint)}</p>
    <div class="dev-filter-add">
      <input type="text" id="adm-dev-filter-${list.key}" data-filter-input="${list.key}"
        autocomplete="off" autocapitalize="none" spellcheck="false"
        placeholder="${esc(list.placeholder)}" aria-label="${esc(list.title)} — নতুন entry" />
      <button type="button" class="adm-btn gold" data-filter-add="${list.key}">
        ${icon('check', 15)} যোগ করো</button>
    </div>
    <ul class="dev-chips" data-filter-chips>${chips}</ul>
    <p class="dev-filter-empty" data-filter-empty ${entries.length ? 'hidden' : ''}>
      এখনো কিছু নেই — উপরে identifier/collection লিখে “যোগ করো” চাপো।
      archive.org-এর <code>/details/&lt;id&gt;</code> link paste করলেও চলবে।</p>
  </div>`;
}

function filterSection(state, filters) {
  return `<section class="adm-card">
    <h2><span class="ic">${icon('filter', 19)}</span>Manual filter — blocklist ও featured pin</h2>
    <p class="sub">${state.demo
      ? '<b>সৎ অবস্থা:</b> Firebase connect নেই, তাই এখানে save করলে list গুলো '
        + '<b>শুধু এই browser-এ (local/demo)</b> থাকবে — live server/search এখনো এগুলো মানবে না। '
        + 'Firebase connect হলে save যাবে <code>settings/site</code>-এ, তখন server sitemap আর '
        + 'search দুটোই এই list মানবে।'
      : '<b>সৎ অবস্থা:</b> Firebase connect আছে — save করলে list গুলো '
        + '<code>settings/site</code>-এ যাবে এবং server sitemap ও search দুটোই মানবে।'}</p>
    <p class="sub"><b>Automatic filter (সবসময় চালু, হাতে কিছু না):</b> শুধু curated
    collection/mediatype থেকে item আসে; <code>web</code>/<code>data</code>/<code>collection</code>
    ধরনের junk বাদ, adult-tagged item বাদ, ফাঁকা (zero-file) item বাদ, আর sitemap downloads
    অনুযায়ী partition-এ ভাগ হয় — জনপ্রিয় item আগের partition-এ। Manual list হলো তার উপর
    তোমার নিজের হাতে বাদ/আগে-রাখার control; featured pin হলো allowlist, block থাকলেও বাঁচে।</p>
    <div class="dev-filter-grid">
      ${FILTER_LISTS.map((l) => filterListCard(l, filters[l.key])).join('')}
    </div>
    <div class="adm-form-actions" style="margin-top:16px">
      <button type="button" class="adm-btn gold" id="adm-dev-filters-save">
        ${icon('check', 15)} Save filter lists</button>
      <span class="adm-pill warn" id="adm-dev-filters-dirty" style="margin-top:0" hidden>Unsaved changes</span>
    </div>
  </section>`;
}

/* ── Developer Help guidebook ──────────────────────────────────────
   Every technical feature + every manual-only task, in simple
   Bengali: কী করে, কোথায় control, সতর্কতা। Search box filters by
   title + keywords + body text; categories hide when empty. */
const copyRow = (value, label) => `<div class="dev-copyrow"><code>${esc(value)}</code>
  <button type="button" class="adm-mini" data-copy="${esc(value)}"
    data-copy-label="${esc(label)}">${icon('copy', 14)} Copy</button></div>`;
const warn = (html) => `<p class="dev-warn">⚠️ ${html}</p>`;
const ext = (href, label) =>
  `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(label)} ${icon('external', 13)}</a>`;

const HELP = [
  { cat: '🌐 Sitemap ও SEO', guides: [
    { icon: 'tools', title: 'Cloudflare quota (100k/day) + Cache Rules — manual setup',
      kw: 'cloudflare quota workers pages functions limit cache rule transform rule paid 100k invocation',
      body: `<p><b>সমস্যা:</b> Free plan-এ Pages Functions দিনে <b>100,000 request</b>। Google ~8 lakh sitemap URL crawl করলে এটা শেষ হয়ে যায়; তখন site মানুষের জন্য খোলে কিন্তু bot SEO/sitemap/legacy redirect বন্ধ হয়ে যায় (fail-open)। Reset প্রতিদিন <b>সকাল 5:30 IST</b>।</p>
      <p><b>Code-এ করা আছে:</b> utility page static, legacy 301 edge-cacheable header, bot page s-maxage 1 দিন, sitemap s-maxage 1 দিন, duplicate /item/+/read/ bot link বাদ, robots-এ duplicate বন্ধ। <b>কিন্তু header একাই cache করে না</b> — নিচের dashboard rule লাগবে।</p>
      <p><b>Manual ১ — Cache Rule (bot):</b> Cloudflare dashboard → ebookmela.co.in → Caching → Cache Rules → Create: User-Agent-এ googlebot/bingbot/duckduckbot/applebot/yandex/baiduspider/slurp/facebookexternalhit/twitterbot/whatsapp/telegrambot/linkedinbot/discordbot থাকলে → <b>Eligible for cache</b>, Edge TTL <b>Respect origin</b>, query string ignore (থাকলে)। <b>সাবধান:</b> সব visitor-এর জন্য cache-everything কখনো নয় — bot HTML মানুষকে / shell Google-কে চলে যাবে।</p>
      <p><b>Manual ২ — Cache Rule (sitemap):</b> path = /sitemap-index.xml বা /sitemap-items.xml → Eligible, Respect origin, query string <b>রাখতে হবে</b> (type/part আলাদা file)।</p>
      <p><b>Manual ৩ (ঐচ্ছিক) — Transform Rule:</b> bot নয় এমন visitor-এর hub/taxonomy page /index.html-এ rewrite করলে human quota বাঁচে। Expression-এ bot token বাদ দিতে হবে, live test ছাড়া চালু নয়।</p>
      <p><b>Safe Mode flip / বড় deploy-এর পর:</b> Cloudflare → Caching → <b>Purge Everything</b> — নইলে পুরনো cached bot page 1 দিন পর্যন্ত থাকতে পারে।</p>
      <p><b>তবু quota শেষ হলে:</b> Workers Paid <b>$5/month = 10 million/month</b>। প্রথম crawl-এর সময় এটাই নিরাপদ; crawl শান্ত হলে Free-তে ফেরা যায়।</p>` },
    { icon: 'files', title: 'Sitemap system + Search Console-এ submit',
      kw: 'sitemap google search console bing index submit xml disjoint priority dedupe duplicate filter partition count bengali popular librivox',
      body: `<p><b>কী করে:</b> server নিজে থেকেই বড় sitemap বানায় — একটা index file (<code>sitemap-index.xml</code>), তার ভেতরে <b>প্রতিটা filter-এর নিজের আলাদা sitemap file</b>। Filter মানে type: books, bengali, popular, audio, audiobooks, video, images, software, creators, tags, collections, languages, years, publishers — মোট ১৪টা filter, প্রতিটার নিজের <b>partition</b> file সেট (<code>/sitemap-items.xml?type=&lt;key&gt;&amp;part=&lt;n&gt;</code>)। কোনো filter-এর link অন্য filter-এর file-এ মেশে না। বড় filter downloads-range অনুযায়ী কয়েকটা partition-এ ভাগ হয় (প্রতি file-এ সর্বোচ্চ ৯,৫০০ URL (hard cap), জনপ্রিয় item আগের partition-এ — archive.org-এর deep-paging সীমা এড়াতে)। এর বাইরে hub/static page-এর জন্য আলাদা <code>sitemap.xml</code>। Default কাঠামোতে index-এ ≈৮৩টা file (৮২ partition + ১ static)। নতুন item এলে নিজে থেকেই ঠিক filter-এর file-এ আসে, হাতে কিছু করতে হয় না।</p>
      <p><b>Disjoint priority — এক item, সারা sitemap-এ ঠিক একবার:</b> কিছু filter একে অপরের উপর পড়ে (যেমন বাংলা বই bengali, books আর popular — তিনটাতেই পড়তে পারে, আর তিনটারই link একই <code>/book/&lt;id&gt;</code>)। তাই priority ঠিক করা আছে — item যাবে সবচেয়ে উপরের যে filter-এ সে পড়ে, শুধু সেখানেই:</p>
      <ul>
        <li><b>বই (সবই <code>/book/&lt;id&gt;</code>):</b> ১) <b>bengali</b> — বাংলা ভাষার সব বই এখানেই; ২) <b>books</b> — Project Gutenberg বই, বাংলাগুলো বাদে বাকি; ৩) <b>popular</b> — open-source বই (১,০০০+ downloads), উপরের দুটোতে যাওয়াগুলো বাদে শুধু বাকিটুকু (remainder)।</li>
        <li><b>Audio (সবই <code>/audio/&lt;id&gt;</code>):</b> ১) <b>audio</b> — LibriVox; ২) <b>audiobooks</b> — বাকি audiobook/poetry, LibriVox বাদ দিয়ে।</li>
        <li><b>video / images / software:</b> আলাদা mediatype, আলাদা route (<code>/watch/</code>, <code>/image/</code>, <code>/software/</code>) — নিজের file-এই থাকে, অন্য কারো সঙ্গে মেশে না।</li>
        <li><b>creators / tags / collections / languages / years / publishers:</b> এগুলো item নয়, facet page — প্রতিটার নিজের একটা করে file। <code>/language/bengali</code>-এর বদলে শুধু canonical <code>/bengali</code>-ই languages file-এ যায়, duplicate হয় না।</li>
      </ul>
      <p><b>Dedupe নিয়ম:</b> একই canonical link কোনো দুটো sitemap file-এ থাকবে না — এটা শুধু এক file-এর ভেতরের হিসাব নয়, সারা sitemap জুড়ে। প্রতিটা partition আলাদা request-এ তৈরি হয় বলে cross-file dedupe memory দিয়ে হয় না; নিয়মটা <b>query-তেই</b> বসানো — নিচের priority-র filter উপরের filter-এর item <code>NOT</code> দিয়ে বাদ দিয়ে খোঁজে। এক file-এর ভেতরেও একই link দুবার এলে একটাই থাকে। ফলে Google প্রতিটা page-এর link ঠিক একবারই পায়, কোন filter থেকে পেল সেটা priority দিয়েই বোঝা যায়।</p>
      <p><b>Filter — কোন item sitemap-এ যাবে না:</b></p>
      <ul>
        <li><b>Automatic (সবসময়):</b> শুধু curated collection + ঠিক mediatype; <code>web</code>/<code>data</code> ধরনের junk বাদ। <b>Adult-tagged item কখনো নয়</b> — adult mode যাই হোক। ফাঁকা (zero-file) movie/audio stub বাদ। popular আর software-এ <b>১,০০০ downloads-এর নিচের item বাদ</b> (junk tail কাটতে)।</li>
        <li><b>Safe Mode ON থাকলে:</b> শুধু CC/Public Domain license-ওয়ালা item; license না থাকলে বাদ। Met images-এ প্রায় কোনো license-ই নেই, তাই Safe Mode-এ images partition-এ item-এর বদলে hub link আসা <b>স্বাভাবিক</b>।</li>
        <li><b>Manual (এই tab-এর filter list):</b> block identifier/collection বাদ যায়; featured pin (allowlist) block থেকে বাঁচে — কিন্তু featured হলেও adult/Safe Mode/disjoint priority পেরোনো যায় না, আর কোনো filter-এর query-তেই না পড়লে জোর করে sitemap-এ ঢোকে না। Firebase connect না থাকলে manual list শুধু এই browser-এ থাকে, live server মানে না।</li>
      </ul>
      <p><b>Count কিভাবে পড়বে:</b> উপরের control-এর সংখ্যাগুলো <b>আনুমানিক (estimate)</b> — আগের মাপা সংখ্যা, যেখানে overlap-ও ধরা ছিল (সব যোগ করলে ≈৪,৮৮,০০০ হতো)। Disjoint নিয়মের পর নিচের priority-র filter-গুলোর (bengali/popular) আসল সংখ্যা তার চেয়ে <b>কম হবে — এটা ভুল নয়, duplicate বাদ যাওয়ারই ফল</b>। আসল মোট = সব file-এর live count-এর যোগফল, আর সেটাই unique URL-এর সংখ্যা; যাচাই করতে <b>Live count check</b> চালাও। কোনো downloads-band ৯,৫০০ ছাড়িয়ে গেলে file-এ সবচেয়ে জনপ্রিয় ৯,৫০০টাই থাকে, error হয় না।</p>
      ${warn('<b>Filter বন্ধ করলে সাবধান:</b> উপরের priority-র filter (যেমন bengali) বন্ধ করলে তার item নিচের filter-এ (popular) নেমে আসে <b>না</b> — exclusion স্থির, তাই সেই URL গুলো sitemap থেকে পুরোপুরি বাদ যাবে। Partition সংখ্যা কমালে সবচেয়ে বেশি downloads-এর partition গুলো থাকে, কম downloads-এর গুলো বাদ যায়। Default (সব চালু) রাখাই ভালো।')}
      <p><b>তোমার কাজ শুধু একবার:</b></p>
      <ol class="dev-steps">
        <li>${ext('https://search.google.com/search-console', 'Google Search Console')} খুলে <b>ebookmela.co.in</b> property নাও।</li>
        <li><b>Indexing → Sitemaps</b>-এ যাও।</li>
        <li>“Add a new sitemap” ঘরে শুধু নিচের নামটা বসিয়ে <b>Submit</b> করো।</li>
        <li>ব্যস — Google index পড়ে প্রতিটা filter-এর সব partition file নিজে খুঁজে নেয়। একই কাজ <b>Bing Webmaster Tools</b>-এও একবার করো।</li>
      </ol>
      ${copyRow('sitemap-index.xml', 'Sitemap index name')}
      ${copyRow(INDEX_URL, 'Sitemap index link')}
      ${warn('<b>আলাদা আলাদা filter/partition file কখনো submit কোরো না</b> — শুধু index-টাই যথেষ্ট, বাকি সব file index থেকেই পাওয়া যায়।')}` },
    { icon: 'search', title: 'SEO tab + Analytics',
      kw: 'seo analytics title meta description traffic visitor report',
      body: `<p><b>কী করে:</b> Admin-এর <b>SEO</b> tab থেকে page-এর title/description-এর মতো search-এ দেখানোর তথ্য ঠিক করা যায়; <b>Analytics</b> tab-এ visitor, page view ইত্যাদি সংখ্যা দেখা যায়।</p>
      <p><b>কোথায় control:</b> Admin sidebar → <b>SEO</b> / <b>Analytics</b>। Title-এ মূল keyword আগে রাখো, description ছোট ও পরিষ্কার রাখো।</p>
      ${warn('SEO বদলালে Google-এ ফল দেখতে <b>কয়েক দিন থেকে কয়েক সপ্তাহ</b> লাগতে পারে — বারবার বদলিও না। আসল search অবস্থা দেখতে Search Console-ই ভরসা।')}` },
    { icon: 'explore', title: 'Analytics (GA4) — visitor হিসাব, measurementId, report',
      kw: 'analytics ga4 google analytics measurementid g- visitor traffic report realtime firebase page_view event privacy dnt consent cookie',
      body: `<p><b>কী করে:</b> <b>Google Analytics 4 (GA4)</b> দিয়ে visitor হিসাব রাখে — কতজন এলো, কোন page দেখল, কোথা থেকে এলো (Google search / Facebook / সরাসরি), কোন দেশ/শহর, phone না computer। এটা <b>Firebase Analytics</b> পথে চালু আছে: আলাদা gtag.js snippet <code>index.html</code>-এ <b>নেই, বসাবেও না</b> — দুটো বসালে প্রতিটা visit দুবার গোনা হবে।</p>
      <p><b>কোথায় বসানো (measurementId):</b> <code>web-app/js/config/firebase.js</code>-এর <code>FIREBASE_CONFIG.measurementId</code>-তে। বর্তমান ID:</p>
      ${copyRow('G-7NFF04CMKD', 'GA4 measurementId')}
      ${copyRow('web-app/js/config/firebase.js', 'Firebase config file path')}
      <p><b>কীভাবে চালু হয়:</b> <code>web-app/js/services/dataService.js</code>-এর <code>initAnalyticsGuarded()</code> — Firebase connect (Auth + Firestore probe) সফল হওয়ার <b>পরেই</b> analytics script load হয়, browser support আছে কিনা check করে। Fail হলে চুপচাপ বন্ধ থাকে, page কখনো ভাঙে না। অবস্থা তিন রকম হতে পারে: <b>on</b> (চলছে), <b>off</b> (measurementId খালি), <b>unsupported</b> (browser/blocker আটকেছে)। পুরোপুরি বন্ধ করতে measurementId খালি করে deploy করলেই হবে।</p>
      <p><b>কোন event যায়:</b> code-এ এখনো <b>custom event একটাও নেই</b> (কোনো <code>logEvent</code> call নেই) — শুধু automatic গুলো যায়: <code>first_visit</code>, <code>session_start</code>, <code>user_engagement</code>, <code>page_view</code> (প্রথম page load-এ)। GA4-এর <b>Enhanced measurement</b> চালু থাকলে আরও আসতে পারে: <code>scroll</code>, বাইরের link-এ <code>click</code>, <code>file_download</code>, site <code>search</code> — এগুলো GA admin-এর setting, code-এর নয়। সতর্কতা: site-টা SPA, তাই ভেতরে page বদলালে নতুন <code>page_view</code> যাবে কিনা নির্ভর করে Enhanced measurement-এর “page changes based on browser history events” setting-এর উপর — GA-তে একবার check করে নাও।</p>
      <p><b>Admin-এর Analytics tab ≠ GA4:</b> ওই tab-এর সংখ্যা শুধু <b>নিজের browser-এ</b> জমা download হিসাব (localStorage) — সব visitor-এর হিসাব নয়। আসল visitor হিসাব শুধু GA4 report-এই।</p>
      <p><b>Report কোথায় দেখবে:</b></p>
      <ol class="dev-steps">
        <li>${ext('https://analytics.google.com', 'Google Analytics')} খোলো — <b>Firebase project-এর একই Google account</b> দিয়ে login করো, না হলে property দেখবে না।</li>
        <li><b>Reports → Realtime</b>: এখন কে আছে (কয়েক মিনিটের মধ্যে আসে) — চালু আছে কিনা যাচাইয়ের সেরা জায়গা।</li>
        <li><b>Reports → Acquisition</b>: visitor কোথা থেকে এলো। <b>Engagement → Pages and screens</b>: কোন page কতবার দেখা হলো।</li>
        <li>অথবা ${ext('https://console.firebase.google.com', 'Firebase Console')} → project <code>ebookmela-91093</code> → <b>Analytics</b> অংশ থেকেও একই data দেখা যায়।</li>
      </ol>
      <p><b>Privacy / DNT — সৎ অবস্থা:</b> code-এ এখনো <b>Do Not Track (DNT) check নেই, consent banner-ও নেই</b>; GA4 visitor-এর browser-এ <code>_ga</code> cookie বসায় (IP address GA4-তে জমা হয় না, এটা default)। Visitor চাইলে browser setting / Google-এর opt-out add-on দিয়ে বন্ধ করতে পারে।</p>
      ${warn('<b>গুরুত্বপূর্ণ অসঙ্গতি:</b> Privacy page-এ এখনো লেখা আছে “We do not run our own tracking or analytics” — অথচ GA4 চালু আছে। <b>Privacy page আপডেট না করে এটা এভাবে রেখো না</b> — GA4-এর কথা, cookie-র কথা সেখানে লিখতে হবে, আর AdSense চালুর সময় আইন অনুযায়ী consent choice লাগতে পারে (Safe Mode guide দেখো)।')}
      <p><b>Quota / performance নোট:</b> GA4 standard free — সাধারণ traffic-এ quota ছোঁয়ার কথা নয়। কিন্তু <b>data retention default মাত্র ২ মাস</b> (user/event-level) — GA → Admin → Data settings → Data retention-এ গিয়ে <b>১৪ মাস</b> করে রাখো, না হলে পুরোনো তুলনা হারাবে। Performance: analytics script Firebase connect-এর পরে async load হয়, page আটকায় না; তবু এটা বাড়তি JS/request — guarded load-টাই রেখো, <code>index.html</code>-এ সরাসরি snippet বসিয়ে ভারী কোরো না। Report-এ ছোট সংখ্যা মাঝে মাঝে লুকানো (thresholding) থাকতে পারে — data নেই মানে নয়।</p>`,
      fix: `<ul>
        <li><b>কোনো data আসছে না:</b> পরপর check করো — (১) Firebase আসলেই connect হচ্ছে তো? Probe fail হলে analytics চালুই হয় না। (২) measurementId ঠিক বসানো আছে তো (উপরের ID-র সঙ্গে মেলাও)? (৩) নিজে site খুলে <b>Realtime</b> report দেখো — ad-blocker চালু থাকলে নিজের visit গোনা হবে না, অন্য browser/phone দিয়ে চেষ্টা করো। (৪) সঠিক Google account/property-তে আছো তো?</li>
        <li><b>আজকের data report-এ নেই:</b> স্বাভাবিক — standard report আসতে <b>২৪–৪৮ ঘণ্টা</b> লাগতে পারে; তাড়া থাকলে Realtime দেখো।</li>
        <li><b>Page view অর্ধেক মনে হচ্ছে:</b> SPA-র ভেতরের page বদল গোনা হচ্ছে কিনা Enhanced measurement-এর history setting check করো (উপরে বলা আছে)।</li>
        <li><b>সংখ্যা হঠাৎ দ্বিগুণ:</b> কেউ <code>index.html</code>-এ আলাদা gtag snippet বসিয়েছে কিনা দেখো — থাকলে সরাও, একটাই পথ থাকবে (Firebase)।</li>
        <li><b>নিজের visit বাদ দিতে চাইলে:</b> GA → Admin → Data streams → Configure tag settings → internal traffic define করে নিজের IP বাদ দাও, অথবা test করার সময় blocker/incognito ব্যবহার করো।</li>
      </ul>` },
    { icon: 'explore', title: 'Canonical URL system (typed link)',
      kw: 'canonical url book watch audio image software item link duplicate',
      body: `<p><b>কী করে:</b> প্রতিটা item-এর একটাই আসল (canonical) link থাকে, type অনুযায়ী — বই <code>/book/&lt;id&gt;</code>, film/video <code>/watch/&lt;id&gt;</code>, audio <code>/audio/&lt;id&gt;</code>, ছবি <code>/image/&lt;id&gt;</code>, software <code>/software/&lt;id&gt;</code>। সব ধরনের item-এর details page হলো <code>/item/&lt;id&gt;</code> (data/collection/web-এর canonical-ও সেটাই)।</p>
      <p><b>কেন দরকার:</b> একই জিনিসের অনেক link থাকলে Google দ্বিধায় পড়ে; একটা আসল link থাকলে ranking এক জায়গায় জমে। Sitemap-এও এই typed link-ই যায়, তাই কোনো sitemap link redirect খায় না।</p>
      ${warn('Share করার সময় সবসময় <b>typed link</b> (book/watch/audio/image/software) ব্যবহার করো। Link-এর গঠন নিজে বদলিও না — বদলালে পুরোনো indexed page হারিয়ে যাবে।')}` },
    { icon: 'search', title: 'Single page SEO — bot body, schema, OG (Google যা দেখে)',
      kw: 'seo schema json-ld book movie audiobook breadcrumb faq aggregate rating og twitter hreflang robots bot googlebot body',
      body: `<p><b>কী করে:</b> Googlebot (বা Facebook/WhatsApp preview bot) page খুললে server শুধু head meta নয়, <b>body-তেও আসল content</b> পাঠায় — h1 title, description, cover ছবি (alt text সহ), creator/tag/language/year/publisher/collection link, uploader-এর masked নাম (username হলে link, email হলে link ছাড়া plain text — email URL-এ প্রকাশ হয় না), downloads/rating, read/download link। আসল visitor JS app-ই দেখে, দ্বিগুণ কিছু নয়।</p>
      <p><b>যা যা বসানো আছে:</b></p>
      <ul>
        <li><b>Schema (JSON-LD):</b> type অনুযায়ী Book / Movie / Audiobook / MusicRecording / SoftwareApplication / ImageObject + BreadcrumbList + FAQPage; facet page-এ CollectionPage + ItemList। Author, publisher, datePublished, inLanguage, genre, isbn, pages, duration — metadata-তে থাকলেই, ভুয়া data নয়।</li>
        <li><b>Rating/review:</b> শুধু আসল archive.org review থাকলে aggregateRating + review (body-তেও দৃশ্যমান)। Review না থাকলে rating বসে না।</li>
        <li><b>OG/Twitter:</b> og:type/title/description/image/image:alt/url + twitter summary_large_image card।</li>
        <li><b>Canonical:</b> typed URL-ই; filter query canonical-এ যায় না।</li>
        <li><b>hreflang:</b> UI ২৩ ভাষা হলেও URL ভাষা অনুযায়ী আলাদা নয়, তাই ভুয়া ভাষা-alternate দেওয়া হয়নি — শুধু সত্যি x-default, আর /bengali-তে bn।</li>
        <li><b>Robots:</b> স্বাভাবিক index,follow; Safe Mode unlicensed, adult, thin/fallback page-এ noindex,follow।</li>
        <li><b>Internal links:</b> breadcrumb + সব facet link আসল route-এ। Bot পথে Firebase request যায় না।</li>
      </ul>
      ${warn('সৎ কথা: FAQ rich result Google বন্ধ করে দিয়েছে, আর তৃতীয়-পক্ষ (archive.org) rating-এ Google star নাও দিতে পারে — schema সৎভাবে বসানো আছে, rich result-এর গ্যারান্টি নেই।')}`,
      fix: `<ul>
        <li>Google-এ page <b>index না হলে</b> Search Console → URL Inspection-এ canonical আর robots দেখো; Safe Mode ON থাকলে unlicensed page ইচ্ছে করেই noindex।</li>
        <li>Share preview-তে <b>ছবি না এলে</b> cover আছে কিনা আর link typed কিনা দেখো; Facebook cache পুরোনো হতে পারে।</li>
      </ul>` },
    { icon: 'software', title: 'Software route (/software/<id>)',
      kw: 'software route item program game dos emulator canonical',
      body: `<p><b>কী করে:</b> software item-এর আসল (canonical) page হলো <code>/software/&lt;id&gt;</code> — যেমন পুরোনো program, DOS game, preserved software। Software hub হলো <code>/software</code>, আর sitemap-এ software type-এর partition file-এ এই <code>/software/&lt;id&gt;</code> link-ই যায়।</p>
      <p><b>কোথায় control:</b> হাতে কিছু না — card, search, sitemap সব জায়গা থেকে একই typed link বের হয়। Share করলে এই link-ই দাও।</p>
      ${copyRow('https://ebookmela.co.in/software', 'Software hub link')}
      ${warn('Software item-এর link <code>/item/&lt;id&gt;</code> বা <code>/book/&lt;id&gt;</code> দিয়ে share কোরো না — canonical একটাই, <code>/software/&lt;id&gt;</code>।')}`,
      fix: `<ul>
        <li>Link খুলে <b>/item/ বা /book/-এ redirect</b> হলে বুঝবে software canonical mapping deploy হয়নি — latest version live আছে কিনা check করো।</li>
        <li>Page খোলে কিন্তু <b>file/play আসে না</b> হলে archive.org-এ item-টা আছে কিনা সরাসরি দেখো; source না থাকলে আমাদের page-ও কিছু দেখাতে পারবে না।</li>
        <li>Sitemap-এ software না এলে উপরের control-এ <b>Software type Included</b> আছে কিনা আর Live count check-এ software partition আসছে কিনা দেখো।</li>
      </ul>` },
    { icon: 'loop', title: 'Legacy redirect (পুরোনো link বাঁচানো)',
      kw: 'legacy redirect old url items details 301 dead link purono',
      body: `<p><b>কী করে:</b> পুরোনো site-এর link (যেমন <code>/items/…</code>, <code>/details/…</code>, পুরোনো slug) কেউ খুললে site তাকে ফেলে দেয় না — item চেনা গেলে সরাসরি নতুন typed page-এ পাঠায় (301 redirect), না চেনা গেলে কাছাকাছি <b>search page</b>-এ নিয়ে যায়। কোনো page-like link-ই dead 404 হয় না।</p>
      <p><b>কোথায় control:</b> হাতে কিছু করতে হয় না, server-এ নিজে চলে (<code>functions/_legacy.js</code>)।</p>
      ${warn('এটা পুরোনো Google-indexed link বাঁচানোর ব্যবস্থা — <b>বন্ধ বা বদল কোরো না</b>, তাহলে পুরোনো traffic হারাবে।')}` },
    { icon: 'explore', title: 'Facet page — creator / tag / collection / uploader / language / year / publisher',
      kw: 'creator tag collection uploader language year publisher facet page filter stats',
      body: `<p><b>কী করে:</b> প্রতিটা metadata-র নিজস্ব page আছে — <code>/creator/&lt;name&gt;</code>, <code>/tag/&lt;subject&gt;</code>, <code>/archive-collection/&lt;id&gt;</code>, <code>/uploader/&lt;name&gt;</code> (আসল avatar সহ), <code>/language/&lt;code&gt;</code>, <code>/year/&lt;yyyy&gt;</code> ও <code>/year/1910s</code>, <code>/publisher/&lt;name&gt;</code>। প্রতিটায় item grid, মোট item count, ≈download (approx label সহ), checkbox filter (media type / year / language / tag, count সহ), sort — mobile-এ drawer। Item page থেকে tag/collection/language/year/publisher link যায় (internal linking); uploader username হলে তার page-এও link যায়, কিন্তু email uploader-এর ক্ষেত্রে masked নাম plain text হিসেবে থাকে — /uploader/&lt;email&gt; link দেওয়া হয় না (page সরাসরি খুললে খোলে, কিন্তু noindex)।</p>
      <p><b>SEO:</b> প্রতিটার bot title/description/canonical আছে; filter query (?type=…&amp;tag=…) canonical মূল page-এই যায়, duplicate index হয় না। Sitemap-এ creators/tags/collections/languages/years/publishers type হিসেবে আছে — উপরের control থেকে on/off করা যায়। <code>/language/bengali</code>-এর canonical <code>/bengali</code>; সব taxonomy URL clean slug (<code>/creator/salomone-trismosin</code>, <code>/tag/science-fiction</code>, <code>/language/english</code>), পুরনো encoded URL 301 হয়ে clean slug-এ যায়, item/collection ID অপরিবর্তিত।</p>
      ${warn('License/format-এর আলাদা page <b>ইচ্ছে করে বানানো হয়নি</b> (thin/duplicate) — ওগুলো শুধু filter হিসেবে আছে।')}`,
      fix: `<ul>
        <li>Facet page <b>খালি</b> দেখালে নামের বানান archive.org-এর সঙ্গে মিলছে কিনা দেখো; filter চালু থাকলে Clear Filters করো।</li>
        <li>Download সংখ্যা <b>approx</b> — archive.org মোট যোগফল দেয় না, top item গুলোর যোগ; এটা ভুল নয়।</li>
        <li>Uploader-এর ছবি না এলে initials দেখাবে — archive.org-এ photo না থাকলে এমনই হয়।</li>
      </ul>` },
    { icon: 'explore', title: 'Site language (UI ভাষা) — কোন ভাষা, কতটা',
      kw: 'language ui bhasha arabic urdu rtl spanish hindi bengali picker',
      body: `<p><b>কী করে:</b> site-এর UI <b>২৩ ভাষায়</b> বদলানো যায় searchable language picker থেকে (নিজের ভাষায় নাম + English নাম): English, বাংলা, हिन्दी, العربية (Arabic, RTL), اردو (Urdu, RTL), Español, Français, Deutsch, Português, Italiano, Bahasa Indonesia, Türkçe, Русский, தமிழ், తెలుగు, मराठी, ગુજરાતી, ਪੰਜਾਬੀ, ಕನ್ನಡ, മലയാളം, 日本語, 한국어, 中文। Arabic/Urdu-তে পুরো layout ডান-থেকে-বাম (RTL) mirror হয়। Brand name <b>LibraVault</b> সব ভাষায় একই থাকে — international brand, domain ebookmela.co.in হলেও SEO-তে সমস্যা নেই, title-এ brand ঠিক থাকে।</p>
      <p><b>সৎ অবস্থা:</b> shell/menu/button/footer/home heading-এর ১৪৭টা লেখা সব ২৩ ভাষাতেই অনুবাদ করা; কিন্তু <b>page body</b> (admin, item details, player, blog, legal page-এর ভেতরের লেখা) এখনো মূলত English — অনুবাদ না থাকা লেখা English-এ দেখায়, ভাঙা অনুবাদ দেখায় না। Item description-এর জন্য আলাদা auto-translate আছে (পরের guide)। ভাষার dictionary শুধু বাছলেই load হয়, তাই site ধীর হয় না।</p>
      ${warn('Developer note: নতুন UI string যোগ করলে <code>i18n.js</code> (en) + সব <code>js/i18n-strings/*.js</code> (bn/hi সহ)-এ একই key দিতে হবে, না হলে ওই ভাষায় English fallback দেখাবে। Deploy-এ <code>js/i18n-strings/</code> folder-টা যেতেই হবে।')}
      ${warn('ভাষা বদলালে <b>item-এর নিজের ভাষা বদলায় না</b> — বইয়ের ভাষা অনুযায়ী খুঁজতে /language/ page বা search filter ব্যবহার করো।')}`,
      fix: `<ul>
        <li>কোনো লেখা <b>English-এই রয়ে গেলে</b> সেটা ওই ভাষায় এখনো অনুবাদ হয়নি — ভাঙা নয়, fallback।</li>
        <li>Arabic/Urdu-তে layout উল্টো দিকে মনে হলে সেটাই <b>RTL</b> — ঠিক আছে।</li>
      </ul>` },
    { icon: 'explore', title: 'Description auto-translate (item-এর বর্ণনা অনুবাদ)',
      kw: 'translate description auto onubad original toggle google mymemory',
      body: `<p><b>কী করে:</b> UI ভাষা English না হলে item page-এর (book/watch/audio/image/software) description নিজে থেকে ওই ভাষায় অনুবাদ হয়ে দেখায়, “স্বয়ংক্রিয় অনুবাদ / Auto-translated” label সহ। <b>Original দেখো</b> toggle দিয়ে আসল লেখা দেখা যায়। <b>Title সবসময় original</b> থাকে (SEO-র জন্য)। Description আগে থেকেই UI ভাষায় থাকলে অনুবাদ হয় না।</p>
      <p><b>কীভাবে (free route, key লাগে না):</b> primary Google Translate-এর free endpoint, সেটা fail হলে MyMemory free API fallback। অনুবাদ browser-এ cache থাকে (একই item আবার খুললে call হয় না)।</p>
      ${warn('<b>সৎ limit:</b> দুটোই free/unofficial route — Google যেকোনো সময় rate-limit বা বন্ধ করে দিতে পারে; MyMemory-তে প্রতি visitor-এর দৈনিক ছোট quota (~১০০০ শব্দ) আছে। কোনোটাই কাজ না করলে <b>original description-ই দেখায়</b> — page ভাঙে না, error দেখায় না। লম্বা description-এর প্রথম ~১০,০০০ অক্ষর অনুবাদ হয়।')}`,
      fix: `<ul>
        <li>অনুবাদ <b>না এলে</b> original দেখাচ্ছে কিনা দেখো — সেটাই স্বাভাবিক fallback; কিছুক্ষণ পর (১০ মিনিট) আবার চেষ্টা হবে।</li>
        <li>অনুবাদ <b>ভুল/অদ্ভুত</b> হলে Original toggle দেখো — machine translation, সাহিত্যিক মান আশা কোরো না।</li>
        <li>UI ভাষা English থাকলে অনুবাদ হবে না — এটা ইচ্ছে করেই।</li>
      </ul>` },
    { icon: 'lock', title: 'Bot crawl control — পরে করবে, এখন নয় (traffic বাড়লে)',
      kw: 'bot crawl control robots crawl-delay disallow junk bots cloudflare bot fight waf search console crawl rate functions limit 100k pagespeed',
      body: `<p><b>এখন অবস্থা (2026-12-19):</b> Indexing-ই এখন মূল লক্ষ্য — প্রায় ৪.৮৮ লাখ URL-এর sitemap Google-কে দেওয়া হয়েছে, তাই <b>এখন crawl আটকানো যাবে না</b>। Bot control হলো <b>পরে করার to-do</b>: traffic/crawl অনেক বেড়ে গেলে, junk bot-এ server চাপ পড়লে, বা Cloudflare Functions-এর free limit (দিনে <b>1,00,000 request</b>) ছুঁয়ে গেলে তখন।</p>
      <p><b>ARD manifest (AI agent discovery):</b> <code>/.well-known/ard.json</code> (+ legacy mirror <code>ai-catalog.json</code>) — Lighthouse Agentic Browsing এটা check করে; SPA HTML fallback গেলে “doctype is not valid JSON” red আসে। Entries-এ sitemap index, llms.txt আর library search আছে (identifier <code>urn:air:ebookmela.co.in:…</code>, representativeQueries সহ)। File বদলালে JSON valid কিনা আর <code>entries</code> array ঠিক আছে কিনা check করবে; <code>index.html</code>-এ <code>rel=ard</code> link আর robots.txt-তে <code>Agentmap:</code> line আছে।</p>
      <p><b>PageSpeed মাপা score (v1.10.1, 2026-12-19, book page):</b> Desktop Performance <b>91</b>, Mobile <b>78</b>, CLS দুটোতেই <b>0</b>, SEO <b>100</b>, Agentic Browsing <b>3/4</b>। Mobile LCP archive.org cover ছবির গতির উপর নির্ভর করে — ওটা আমাদের হাতে পুরোপুরি নেই।</p>
      <ol class="dev-steps">
        <li><b>Monitor আগে:</b> Cloudflare dashboard-এ Pages Functions request সংখ্যা মাঝে মাঝে দেখো — দিনে 1,00,000-এর কাছে গেলেই ব্যবস্থা নেওয়ার সময়।</li>
        <li><b>robots.txt:</b> junk/অপ্রয়োজনীয় bot-এর জন্য <code>Disallow</code> আর দরকার হলে <code>Crawl-delay</code> যোগ করো — কিন্তু <b>Googlebot/Bingbot কখনো আটকাবে না</b>, indexing বন্ধ হয়ে যাবে।</li>
        <li><b>Cloudflare Bot Fight Mode / WAF rules:</b> dashboard → Security থেকে চালু করা যায়; চালুর পর নিজে site খুলে + Googlebot view check করে নিশ্চিত হও আসল visitor/search bot আটকাচ্ছে না।</li>
        <li><b>Search Console crawl rate:</b> Google-এর crawl বেশি চাপ দিলে Search Console settings থেকে crawl rate কমানো যায় — শুধু সত্যিই দরকার হলে, নইলে indexing ধীর হয়ে যাবে।</li>
      </ol>
      ${warn('<b>এখন এগুলো চালু কোরো না।</b> Indexing চলার সময় crawl আটকালে ৪.৮৮ লাখ page index হওয়াই ধীর/বন্ধ হয়ে যেতে পারে। আগে index হোক, traffic বাড়ুক, তারপর monitor করে সিদ্ধান্ত।')}`,
      fix: `<ul>
        <li>Functions limit ছুঁয়ে গেলে প্রথমে দেখো <b>কোন bot/route</b> বেশি request খাচ্ছে (Cloudflare analytics) — অন্ধভাবে সব bot আটকাবে না।</li>
        <li>Bot Fight চালুর পর <b>নিজের site নিজেই খুলছে কিনা</b> আর sitemap fetch হচ্ছে কিনা check করো।</li>
        <li>Index সংখ্যা হঠাৎ কমে গেলে robots.txt / WAF rule-এ <b>Googlebot আটকে গেছে কিনা</b> সবার আগে দেখো।</li>
      </ul>` }
  ] },
  { cat: '🛡️ Safe Mode ও নিরাপত্তা', guides: [
    { icon: 'lock', title: 'Safe Mode — কী, কখন, global ON, AdSense',
      kw: 'safe mode adsense license copyright cc public domain global on',
      body: `<p><b>কী করে:</b> Safe Mode ON থাকলে site-এ শুধু <b>Creative Commons / Public Domain license</b> আছে এমন item-ই দেখা, শোনা, পড়া ও download করা যায়। License নেই এমন item search, page, sitemap, download — সব জায়গা থেকে বাদ।</p>
      <p><b>কখন লাগে:</b> AdSense review-এর সময় এবং ads চলাকালীন সবসময়।</p>
      <p><b>সবার জন্য (global) ON করার পদ্ধতি:</b></p>
      <ol class="dev-steps">
        <li><code>web-app/js/config/siteMode.js</code>-এ <code>SAFE_MODE_DEFAULT = true</code> করো।</li>
        <li><code>functions/_safeMode.js</code>-এ <code>SAFE_MODE_SERVER_DEFAULT = true</code> করো।</li>
        <li>Push/deploy করো — দুটোই বদলাতে হবে, একটা বদলালে হবে না।</li>
        <li>Firebase connect থাকলে Admin → Site Mode toggle দিয়েও global করা যায়, তবু review-এর জন্য উপরের দুটো flip-ই সবচেয়ে নিশ্চিত।</li>
      </ol>
      ${copyRow('web-app/js/config/siteMode.js', 'Site mode file path')}
      ${copyRow('functions/_safeMode.js', 'Server safe mode file path')}
      <p><b>AdSense আবার যোগ করা:</b> Safe Mode ON → site নিজে ঘুরে দেখো শুধু licensed item আছে কিনা → ${ext('https://adsense.google.com', 'AdSense')}-এ site add করে review-তে দাও → approve হলে ads code বসাও।</p>
      ${warn('<b>Ads চলাকালীন Safe Mode ON রাখতেই হবে।</b> OFF করলে unlicensed content-এ ads দেখাবে — AdSense account বন্ধ হওয়ার ঝুঁকি। Admin panel-এর toggle শুধু নিজের browser-এ কাজ করে (Firebase ছাড়া), সবার জন্য নয়।')}` },
    { icon: 'filter', title: 'Adult mode (Hide / Warning / Show) + Announcement',
      kw: 'adult filter warning blur 18+ announcement banner notice ghoshona',
      body: `<p><b>Adult mode (এই tab-এর উপরে control):</b> <b>Hide</b> = adult-tagged item পুরোপুরি বাদ। <b>Warning</b> (default) = grid-এ cover blur + 18+ badge, item খোলার আগে “আমি 18+” confirm। <b>Show</b> = badge সহ সরাসরি। <b>Safe Mode-এ সবসময় Hide</b> (AdSense), sitemap-এ adult কখনো যায় না — mode যাই হোক।</p>
      <p><b>Announcement:</b> site-এর উপরে সবার জন্য notice/banner দেখানো যায় (Admin settings থেকে লেখা বদলানো/বন্ধ করা যায়)। জরুরি খবর, নতুন feature, maintenance — এসবের জন্য ব্যবহার করো।</p>
      ${warn('Announcement ছোট রাখো আর কাজ শেষ হলে <b>বন্ধ করে দাও</b> — পুরোনো notice ঝুলে থাকলে site অযত্নে আছে মনে হয়।')}` },
    { icon: 'filter', title: 'Filter system — automatic + manual (blocklist / featured pin)',
      kw: 'filter blocklist allowlist featured pin block identifier collection curated adult downloads partition',
      body: `<p><b>Automatic filter (সবসময় চালু):</b> শুধু curated collection থেকে item আসে; <code>web</code>/<code>data</code> ধরনের junk collection বাদ; adult-tagged item বাদ; sitemap downloads অনুযায়ী partition-এ ভাগ হয়। এতে হাতে কিছু করতে হয় না।</p>
      <p><b>Manual filter (এই tab-এর উপরের অংশ):</b> তিনটা list — <b>block identifier</b> (একটা item বাদ), <b>block collection</b> (পুরো collection বাদ), <b>featured pin</b> (identifier আগে দেখানো)। Identifier লিখে বা archive.org-এর <code>/details/&lt;id&gt;</code> link paste করে যোগ করো, ✕ দিয়ে বাদ দাও, শেষে <b>Save filter lists</b> চাপো।</p>
      ${warn('<b>সৎ কথা:</b> Firebase connect থাকলে save <code>settings/site</code>-এ যায় আর server sitemap + search মানে। Demo/local অবস্থায় list শুধু এই browser-এ থাকে — live site তখনো মানে না। Save-এর পর toast-এর লেখাটা পড়ো, সেখানেই বলা থাকে কোনটা হলো।')}`,
      fix: `<ul>
        <li>Block করা item <b>তবু দেখা গেলে</b> আগে check করো: Save চেপেছো তো? Firebase connect আছে তো? Identifier-এর বানান archive.org-এর সঙ্গে হুবহু মিলছে তো?</li>
        <li>Collection block কাজ না করলে <b>collection-এর আসল নাম</b> (title নয়) বসিয়েছো কিনা দেখো — archive.org collection page-এর URL-এ নামটা থাকে।</li>
        <li>Featured pin <b>আগে না এলে</b> identifier-এর বানান হুবহু মিলছে কিনা check করো — pin allowlist, তাই block/automatic filter তাকে বাদ দিতে পারে না; pin শুধু যেখানে item-টা আসে সেখানে আগে দেখায়।</li>
        <li>“ঠিক identifier মনে হচ্ছে না” বললে space/বাংলা অক্ষর সরিয়ে শুধু identifier-টাই বসাও।</li>
      </ul>` }

  ] },
  { cat: '⬇️ Download ও License', guides: [
    { icon: 'download', title: 'Download waiting page + /dl/ proxy + copy-link',
      kw: 'download waiting countdown dl proxy copy link ads',
      body: `<p><b>কী করে:</b> Download চাপলে প্রথমে একটা <b>waiting page</b> আসে (countdown, পাশে ad-এর জায়গা), তারপর আসল file নামে <code>/dl/</code> proxy দিয়ে — মানে file archive.org থেকে এলেও link থাকে আমাদের domain-এর। প্রতিটা download button-এর পাশে <b>copy-link</b> icon আছে, সরাসরি link copy করে share করা যায়।</p>
      <p><b>কোথায় control:</b> waiting page-এর লেখা/সময় Admin settings থেকে; proxy server-এ চলে, হাতে কিছু না। Safe Mode-এ unlicensed item-এর download proxy থেকেও বন্ধ থাকে।</p>
      <p><b>Files list:</b> item page-এ শুধু কাজের format দেখায় — বইয়ে PDF/EPUB/MOBI-Kindle/TXT/DJVU/CBZ/DOC/RTF/FB2, video/audio/image/software-এ নিজ নিজ format; metadata junk লুকানো (ছোট “সব file দেখো” toggle-এ পাওয়া যায়)। পড়ার মতো file একটাও না থাকলে পরিষ্কার notice + similar item suggestion আসে। File-এর নাম clean করে দেখায়, কিন্তু download-এ আসল filename-ই থাকে।</p>
      ${warn('Waiting page-এর ad জায়গাগুলো এখন placeholder — <b>আসল ads বসাতে AdSense approve লাগবে</b> আর Safe Mode ON রাখতে হবে।')}` },
    { icon: 'check', title: 'License filter (All / CC / CC0-PD)',
      kw: 'license filter cc cc0 public domain creative commons',
      body: `<p><b>কী করে:</b> Catalogue/search-এ license অনুযায়ী ছাঁকা যায় — <b>All</b> (সব), <b>CC</b> (Creative Commons), <b>CC0/PD</b> (public domain)। Card-এ license icon দেখে বোঝা যায় কোনটা licensed।</p>
      <p><b>কোথায় control:</b> visitor নিজে filter বেছে নেয়; default All। Safe Mode ON থাকলে filter যাই হোক, শুধু licensed item-ই আসবে।</p>
      ${warn('License তথ্য archive.org-এর metadata থেকে আসে — কোনো item-এ license লেখা না থাকলে সেটা <b>unlicensed ধরা হয়</b> (নিরাপদ দিক)।')}` }
  ] },
  { cat: '🔌 Connect করা (manual কাজ)', guides: [
    { icon: 'settings', title: 'Firebase connect (login + আসল database)',
      kw: 'firebase firestore auth login signup admin rules domain asia-south1',
      body: `<p><b>কী করে:</b> Firebase connect হলে login, user, Pro, settings — সব আসল database-এ থাকে, সব visitor-এর জন্য। Connect না থাকলে site demo/local mode-এ চলে (তথ্য শুধু নিজের browser-এ)।</p>
      <ol class="dev-steps">
        <li>${ext('https://console.firebase.google.com', 'Firebase Console')}-এ project খোলো → <b>Firestore Database</b> তৈরি করো: <b>Production mode</b>, location <b>asia-south1</b> (Mumbai)।</li>
        <li>Firestore → <b>Rules</b> tab-এ repo-র <code>firestore.rules.txt</code> file-এর পুরো লেখা paste করে <b>Publish</b> করো।</li>
        <li><b>Authentication → Sign-in method</b>-এ <b>Google</b> আর <b>Email/Password</b> — দুটোই ON করো।</li>
        <li><b>Authentication → Settings → Authorized domains</b>-এ নিচের তিনটা domain যোগ করো।</li>
        <li>সব শেষে site-এ <b>নিজের email দিয়ে প্রথম signup</b> করো — প্রথম signup-ই admin হয়।</li>
      </ol>
      ${copyRow('firestore.rules.txt', 'Firestore rules file name')}
      ${copyRow('ebookmela.co.in', 'Authorized domain')}
      ${copyRow('www.ebookmela.co.in', 'Authorized domain')}
      ${copyRow('libravault.pages.dev', 'Authorized domain')}
      ${warn('Firestore location <b>একবারই</b> বেছে নেওয়া যায়, পরে বদলানো যায় না — asia-south1-ই নাও। আর connect করার পরপরই নিজে signup করো, <b>অন্য কেউ আগে signup করলে সে-ই admin হয়ে যাবে</b>।')}
      <p><b>Bill / free limit সতর্কতা:</b> Firestore free (Spark) plan-এ দৈনিক read/write-এর limit আছে (প্রায় ৫০,০০০ read / ২০,০০০ write প্রতিদিন) — limit পেরোলে সেদিনের জন্য database থেমে যায়, হঠাৎ বড় bill আসে না (paid Blaze plan-এ গেলেই কেবল ব্যবহার অনুযায়ী bill)। Site-এ request কমানোর ব্যবস্থা আছে: reviews scroll-এ এলে তবেই load হয় (lazy), একবারে অল্প কয়েকটা, ১ দিন browser cache; bot/server page-এ Firebase request যায় না। তবু Firebase Console → Usage মাঝে মাঝে দেখো, আর Blaze-এ গেলে <b>budget alert</b> অবশ্যই বসাও।</p>` },
    { icon: 'gift', title: 'Payment demo→live: Razorpay + Pro subscription + coupon/referral/gift',
      kw: 'razorpay payment pro subscription coupon referral gift key test live',
      body: `<p><b>কী করে:</b> Razorpay দিয়ে Pro subscription-এর payment নেওয়া হয়। Coupon (ছাড়ের code), referral (বন্ধুকে ডাকলে সুবিধা), gift (অন্যকে Pro উপহার) — এগুলো Admin-এর আলাদা tab থেকে control হয়। এখন payment <b>demo/test</b> অবস্থায়; live করতে ধাপগুলো পরপর করো।</p>
      <ol class="dev-steps">
        <li><b>আগে Test:</b> ${ext('https://dashboard.razorpay.com', 'Razorpay Dashboard')}-এ <b>Test Mode</b> → Settings → API Keys → Generate। শুধু <b>Key ID</b> (<code>rzp_test_…</code>) copy করে Admin → <b>Payments</b>-এ বসাও; test payment করে পুরো flow (Pro চালু হওয়া সহ) যাচাই করো।</li>
        <li><b>Server verification (live-এর আগে বাধ্যতামূলক):</b> একটা server Worker লাগবে যেটা Razorpay-তে <b>order তৈরি</b> করবে আর payment শেষে <b>signature যাচাই</b> করে তবেই Pro চালু করবে। এটা ছাড়া live নিরাপদ নয় — frontend-এর কথায় Pro দিলে যে কেউ ফাঁকি দিতে পারে।</li>
        <li><b>তারপর Live:</b> Razorpay KYC শেষ করে <b>Live Mode</b>-এর Key ID (<code>rzp_live_…</code>) Admin → Payments-এ বসাও। Secret শুধু server Worker-এর secret-এ থাকবে।</li>
        <li>নিজের আসল card/UPI দিয়ে ছোট live payment করে Pro চালু হচ্ছে কিনা দেখে তবেই সবার জন্য খোলো।</li>
      </ol>
      ${warn('<b>Secret Key কখনো frontend, admin panel বা chat-এ বসাবে না</b> — secret শুধু server-এর জিনিস। Admin-এ শুধু Key ID-ই বসে। Secret ফাঁস হলে সঙ্গে সঙ্গে Razorpay থেকে নতুন key বানাও।')}` },
    { icon: 'like', title: 'Donation + Affiliate (Amazon tag)',
      kw: 'donation donate affiliate amazon tag commission',
      body: `<p><b>কী করে:</b> Donation page থেকে visitor সাহায্য পাঠাতে পারে (Admin → Donations-এ হিসাব দেখা যায়)। Affiliate মানে বইয়ের পাশে Amazon link — কেউ কিনলে ছোট commission আসে।</p>
      <p><b>কোথায় control:</b> Default tag <b>228309-21</b> code-এ বসানো আছে, সব Buy on Amazon link-এ <code>tag=228309-21</code> যায়। Admin → Settings → <b>Amazon affiliate tag</b> থেকে বদলানো যায়; field খালি করে save করলে default 228309-21 ফিরে আসে।</p>
      ${warn('নিজের affiliate link নিজে click করে কেনাকাটা কোরো না — <b>Amazon account বন্ধ করে দিতে পারে</b>।')}` },
    { icon: 'bell', title: 'Push notification + PWA install',
      kw: 'push notification pwa install app home screen',
      body: `<p><b>কী করে:</b> Site-টা <b>PWA</b> — visitor phone-এর home screen-এ app-এর মতো install করতে পারে, offline-এও কিছু page খোলে। Push notification দিয়ে নতুন বই/খবর জানানো যায় (visitor permission দিলে)।</p>
      <p><b>কোথায় control:</b> install prompt site নিজে দেখায়; notification পাঠানোর control Admin-এর engagement অংশে।</p>
      ${warn('Notification <b>বেশি পাঠিও না</b> — বিরক্ত হয়ে visitor permission বন্ধ করে দিলে আর পৌঁছানো যাবে না। সপ্তাহে ১–২টাই যথেষ্ট।')}` },
  ] },
  { cat: '🗂️ Admin ও Content', guides: [
    { icon: 'quote', title: 'Blog / Products / Comments moderation',
      kw: 'blog products comments moderation approve delete spam',
      body: `<p><b>কী করে:</b> Admin থেকে <b>Blog</b> post লেখা, <b>Products</b> (বিক্রির জিনিস) যোগ করা, আর visitor-দের <b>Comments</b> দেখে approve/delete করা যায়।</p>
      <p><b>কোথায় control:</b> Admin sidebar-এর Blog / Products / Comments tab। Spam বা খারাপ comment দেখলেই delete করো।</p>
      ${warn('Comment moderation নিয়মিত না করলে spam জমে site-এর মান আর <b>AdSense review দুটোই খারাপ</b> হয়।')}` },
    { icon: 'users', title: 'User/Admin dashboard structure',
      kw: 'dashboard sidebar admin user tab structure file',
      body: `<p><b>কী করে:</b> দুটো আলাদা dashboard — সাধারণ <b>user dashboard</b> (নিজের library, wishlist, Pro অবস্থা) আর <b>admin dashboard</b> (সব control)। Admin-এর প্রতিটা tab আলাদা file-এ থাকে (<code>web-app/js/pages/admin/</code> folder-এ, যেমন এই Developer tab-টাই <code>developer.js</code>), shell শুধু দরকারমতো tab load করে — তাই admin panel দ্রুত খোলে।</p>
      <p><b>কোথায় control:</b> Admin login করলেই sidebar-এ সব tab; কোন tab কোন কাজের তা নাম দেখেই বোঝা যায়।</p>
      ${warn('Admin account-এর password <b>কারো সঙ্গে share কোরো না</b> — admin মানেই পুরো site-এর চাবি।')}` },
    { icon: 'download', title: 'Backup / Restore (JSON)',
      kw: 'backup restore json export import password hash data',
      body: `<p><b>কী করে:</b> Admin → <b>Backup</b> tab থেকে site-এর তথ্য (settings, blog, products ইত্যাদি) একটা <b>JSON file</b> হিসেবে download করা যায়, আর দরকারে সেই file দিয়ে restore করা যায়। বড় বদলের আগে backup নেওয়া ভালো অভ্যাস।</p>
      <ol class="dev-steps">
        <li>Admin → Backup → <b>Export/Download</b> চেপে JSON file নামাও।</li>
        <li>File-টা নিরাপদ জায়গায় রাখো (নিজের Drive/computer)।</li>
        <li>Restore করতে একই tab-এ file বেছে <b>Import/Restore</b> করো — আগের তথ্য বদলে যাবে, তাই নিশ্চিত হয়ে করো।</li>
      </ol>
      ${warn('Backup file-এ <b>password hash</b> থাকতে পারে — file কাউকে পাঠিও না, public জায়গায় রেখো না। Restore মানে পুরোনো অবস্থায় ফেরা; ভুল file দিলে নতুন তথ্য হারাবে।')}` },
    { icon: 'lock', title: 'Contact / DMCA page ও removal request',
      kw: 'dmca contact copyright removal takedown email mailbox',
      body: `<p><b>কী করে:</b> <code>/contact</code> আর <code>/dmca</code> page থেকে visitor/rights-holder যোগাযোগ ও copyright removal request পাঠাতে পারে; DMCA page-এ কী পাঠাতে হবে তার checklist আর copy-paste template আছে।</p>
      <p><b>তোমার কাজ:</b> contact mailbox-টা আসলেই চালু আছে কিনা নিশ্চিত রাখো — AdSense আর DMCA দুটোই এই email-এর উপর নির্ভর করে। Removal request এলে identifier-টা উপরের <b>blocklist</b>-এ যোগ করে দিলেই item site থেকে বাদ যাবে (Firebase connect থাকলে server-ও মানবে)।</p>
      ${warn('Mailbox চালু না থাকলে request <b>হারিয়ে যাবে</b> আর তুমি জানতেও পারবে না — মাঝে মাঝে নিজে test mail পাঠিয়ে দেখো।')}`,
      fix: `<ul>
        <li>Mail আসছে না মনে হলে <b>spam/junk folder</b> আর mailbox-এর forwarding check করো; নিজে একটা test mail পাঠাও।</li>
        <li>Removal request অসম্পূর্ণ হলে DMCA page-এর <b>checklist ধরে</b> বাকি তথ্য চাও — অনুমানে item বাদ/রেখো না।</li>
        <li>Block করার পরও item দেখা গেলে filter guide-এর check গুলো (save, Firebase, বানান) দেখো।</li>
      </ul>` }

  ] },
  { cat: '🏗️ Hosting, Domain ও Deploy', guides: [
    { icon: 'explore', title: 'Site এখন যেভাবে live আছে (পুরো ছবি, খরচ, limit)',
      kw: 'live architecture github cloudflare pages ebookmela archive firebase cost zero limit functions builds',
      body: `<p><b>পুরো ছবি:</b> code থাকে <b>GitHub</b>-এ (<code>MdjMiah/LibraVault</code>) → push হলেই <b>Cloudflare Pages</b> নিজে deploy করে → visitor দেখে <b>ebookmela.co.in</b>-এ। বই/ছবি/film-এর আসল file আমাদের server-এ থাকে না — browser সরাসরি <b>archive.org</b> থেকে আনে (browser-direct)। Login/user/settings-এর জন্য <b>Firebase config বসানো আছে</b>; connect সম্পূর্ণ হলে সেটাই আসল database।</p>
      <p><b>খরচ:</b> প্রায় <b>zero</b> — শুধু domain renewal-এর খরচ। Cloudflare Pages Free plan, Firebase free tier।</p>
      <p><b>Limit (Free plan):</b> server Functions <b>দিনে 100k request</b>, builds <b>মাসে 500</b>। সাধারণ traffic-এ এগুলো ছোঁয়ার কথা নয়; ছুঁলে Cloudflare dashboard-এ দেখা যাবে।</p>
      ${warn('খরচ zero মানেই যত্ন zero নয় — domain renewal ভুলে গেলে <b>পুরো site বন্ধ</b> হয়ে যাবে। Renewal তারিখ calendar-এ রেখো।')}`,
      fix: `<ul>
        <li>Site খুলছে না হলে পরপর check করো: <b>domain expiry</b> → Cloudflare Pages-এ latest deploy <b>Success</b> কিনা → <code>libravault.pages.dev</code> খোলে কিনা (খুললে সমস্যা DNS/domain-এ, না খুললে deploy-এ)।</li>
        <li>Page খোলে কিন্তু বই/ছবি আসে না হলে <b>archive.org</b> নিজে খুলে দেখো — source down থাকলে আমাদের কিছু করার নেই, অপেক্ষা করো।</li>
        <li>Login কাজ না করলে Firebase guide-এর check গুলো দেখো (authorized domain, sign-in method)।</li>
        <li>Functions limit ছুঁয়ে গেলে sitemap/download proxy ধীর/বন্ধ হতে পারে — Cloudflare dashboard → Workers/Pages usage দেখো।</li>
      </ul>` },
    { icon: 'tools', title: 'Cloudflare Pages deploy setup (repo, branch, output)',
      kw: 'cloudflare pages deploy github repo branch preset build command output web-app free push auto',
      body: `<p><b>কী করে:</b> GitHub repo-তে push হলেই Cloudflare Pages নিজে থেকে নতুন version live করে দেয় (auto deploy) — আলাদা upload লাগে না।</p>
      <p><b>সঠিক setting (এভাবেই থাকবে):</b></p>
      <ol class="dev-steps">
        <li>Repo: <code>MdjMiah/LibraVault</code>, branch: <code>main</code>।</li>
        <li>Framework preset: <b>None</b>।</li>
        <li>Build command: <b>empty</b> (কিছু না) — site static, build লাগে না।</li>
        <li>Build output directory: <code>web-app</code>। Root directory: <b>empty</b>।</li>
        <li>Plan: <b>Free</b>। Push = auto deploy; deploy শেষ হলে live site-এ নিজে check করো।</li>
      </ol>
      ${copyRow('web-app', 'Pages output directory')}
      ${warn('Output directory ভুল হলে deploy “Success” দেখালেও site <b>খালি/404</b> আসবে। Setting বদলালে একটা ছোট push দিয়ে live check না করে নিশ্চিন্ত হোয়ো না।')}`,
      fix: `<ul>
        <li>Push-এর পর deploy শুরু না হলে Cloudflare Pages → project → <b>Deployments</b> দেখো; GitHub connection ছিন্ন হলে আবার authorize করো।</li>
        <li>Deploy fail হলে log-এর <b>প্রথম error line</b>-টাই আসল কারণ — সাধারণত output directory বা root ভুল।</li>
        <li>Deploy success কিন্তু পুরোনো page দেখালে <b>version stamp</b> বদলেছে কিনা আর browser cache hard-refresh করে দেখো।</li>
        <li>মাসে 500 build শেষ হয়ে গেলে নতুন deploy আটকে যাবে — অকারণে বারবার push কোরো না।</li>
      </ul>` },
    { icon: 'tools', title: 'Minify (CSS/JS ছোট করা) — Auto Minify নেই, নিরাপদ উপায়',
      kw: 'minify css js pagespeed cloudflare auto minify deprecated esbuild dist brotli unused css performance speed',
      body: `<p><b>সৎ অবস্থা:</b> Cloudflare-এর <b>Auto Minify আর নেই</b> — 2024-08-05-এ Cloudflare সেটা deprecated/remove করে দিয়েছে (dashboard toggle আর API দুটোই গেছে)। পুরোনো tutorial দেখে toggle খুঁজো না; Cloudflare নিজেই বলে minify করতে হলে <b>build-এর সময়</b> করো। Brotli compression আলাদা জিনিস — সেটা Cloudflare এমনিতেই দেয়, minify তার উপরেও কিছুটা বাঁচায়।</p>
      <p><b>আমাদের নিয়ম: source কখনো minify করা যাবে না।</b> <code>web-app/</code>-এর পড়া-যায় এমন code-ই আসল source — agent-রা ওখানেই edit করে। ওটা minify করে ফেললে পরের প্রতিটা edit অপঠনীয় হয়ে যাবে। তার বদলে <code>tools/minify.mjs</code> script <code>web-app/</code>-এর <b>minified copy</b> বানায় <code>dist/</code>-এ — একই file path, একই <code>?v=</code> stamp, একই import। Source-এ হাত পড়ে না।</p>
      <ol class="dev-steps">
        <li>শুধু হিসাব দেখতে: <code>node tools/minify.mjs --check</code> (কিছু লেখে না)।</li>
        <li><code>dist/</code> বানাতে: <code>node tools/minify.mjs</code>। esbuild পেলে সেটা ব্যবহার করে (JS-এ identifier বদলায় না, শুধু whitespace/syntax), না পেলে নিজের zero-dependency fallback — network/install লাগে না।</li>
        <li>প্রতিটা file-এ guard check হয়: <code>node --check</code>, stamp/import অপরিবর্তিত, CSS brace ঠিক। একটা fail করলে script <b>exit 1</b> দেয় আর ওই file-এর original copy রাখে — ভাঙা file চুপচাপ যাবে না।</li>
        <li><b>Live করার দুই উপায়:</b> (ক) <code>dist/</code>-এর file গুলো একই <code>web-app/...</code> path-এ push করা — Pages setting বদলাতে হয় না, কিন্তু GitHub-এর copy তখন minified হয়ে যায়; (খ) স্থায়ী উপায় — Pages-এ build command <code>node tools/minify.mjs</code> আর output directory <code>dist</code> বসানো, যাতে repo-তে readable source-ই থাকে। (খ) করতে হলে dashboard setting বদলে <b>আগে একটা test deploy</b> দিয়ে যাচাই করতে হবে।</li>
      </ol>
      ${copyRow('node tools/minify.mjs --check', 'Minify হিসাব (কিছু লেখে না)')}
      <p><b>মাপা সাশ্রয় (2026-12-19):</b> CSS 164→113 KiB, সব JS 1959→1570 KiB; প্রথম load-এর CSS+JS raw 667→466 KiB, Brotli-র পরেও প্রায় <b>58 KiB</b> কম। PageSpeed-এর “unused CSS” আলাদা সমস্যা — minify সেটা সারায় না, আর না বুঝে CSS মুছলে অন্য page ভাঙতে পারে।</p>
      ${warn('<b>প্রতিটা push-এ minify বাধ্যতামূলক কোরো না</b> যতক্ষণ না উপরের (খ) build-step উপায়টা test করে চালু হচ্ছে — নইলে readable source আর live copy-র মধ্যে drift হবে। আর esbuild হাতে চালালে <code>--charset=utf8</code> অবশ্যই দেবে, নইলে বাংলা/Hindi লেখা <code>\\uXXXX</code> হয়ে file উল্টো বড় হয়ে যায়।')}`,
      fix: `<ul>
        <li>Script “guard failed” বললে ওই file-টা <b>original-ই যাবে</b> — error line-টা পড়ো, জোর করে minified বসিয়ো না।</li>
        <li><code>dist/</code> পুরোনো মনে হলে আবার <code>node tools/minify.mjs</code> চালাও — <code>dist/</code> হাতে edit করা যাবে না, ওটা সবসময় <code>web-app/</code> থেকে তৈরি।</li>
        <li>Minify-র পর site ভাঙলে আগের (unminified) push-এ ফিরে যাও — stamp বদলালেই visitor নতুন file পাবে।</li>
        <li>Cloudflare dashboard-এ Auto Minify toggle না পেলে সেটাই স্বাভাবিক — ওটা 2024-এই উঠে গেছে, account-এর দোষ নয়।</li>
      </ul>` },
    { icon: 'explore', title: 'Domain connect (ebookmela.co.in + www, CNAME, SSL)',
      kw: 'domain connect dns cname proxied ssl https www ebookmela dkim txt verification',
      body: `<p><b>কী করে:</b> <code>ebookmela.co.in</code> আর <code>www.ebookmela.co.in</code> — দুটোই Cloudflare Pages project-এর custom domain। DNS-এ দুটোরই <b>CNAME</b> record <code>libravault.pages.dev</code>-এর দিকে, <b>Proxied</b> (orange cloud) অবস্থায়। SSL certificate Cloudflare নিজে দেয় ও renew করে — হাতে কিছু না।</p>
      <ol class="dev-steps">
        <li>Cloudflare Pages → project → <b>Custom domains</b> → domain যোগ করো (root আর www আলাদা করে)।</li>
        <li>DNS-এ CNAME ঠিক আছে কিনা দেখো: নাম <code>@</code> / <code>www</code>, target <code>libravault.pages.dev</code>, Proxy <b>ON</b>।</li>
        <li>কিছুক্ষণ অপেক্ষা করে দুটো domain-ই https-এ খুলে দেখো।</li>
      </ol>
      ${copyRow('libravault.pages.dev', 'CNAME target')}
      ${warn('<b>DKIM আর verification TXT record কখনো ছোঁবে না</b> — মুছলে email যাওয়া/আসা আর domain verification ভেঙে যাবে। DNS বদলালে ফল আসতে কিছুক্ষণ থেকে কয়েক ঘণ্টা লাগতে পারে।')}`,
      fix: `<ul>
        <li>Domain খুলছে না কিন্তু <code>libravault.pages.dev</code> খুলছে হলে সমস্যা <b>DNS/custom domain</b>-এ — CNAME target আর Proxied অবস্থা check করো।</li>
        <li>SSL error দেখালে custom domain-এর status <b>Active</b> হয়েছে কিনা দেখো; certificate তৈরি হতে সময় লাগতে পারে।</li>
        <li>শুধু www বা শুধু root কাজ করলে বুঝবে <b>একটা custom domain যোগ করা বাকি</b> — দুটোই আলাদা করে যোগ করতে হয়।</li>
        <li>Email বন্ধ হয়ে গেলে প্রথমেই দেখো DKIM/TXT record <b>মুছে গেছে কিনা</b>।</li>
      </ul>` },
    { icon: 'loop', title: 'Hosting switch (অন্য host-এ নেওয়া)',
      kw: 'hosting switch move migrate static functions worker redirects headers dns server',
      body: `<p><b>কী করে:</b> Site-এর মূল অংশ static (<code>web-app/</code>) — এটা যেকোনো static host-এ চলবে। কিন্তু <code>functions/</code> অংশটা server-side: <b>/dl/ download proxy, sitemap, bot SEO, legacy redirect</b> — এগুলোর জন্য নতুন host-এও <b>server function</b> (Worker/serverless) লাগবে, শুধু static upload-এ এগুলো চলবে না।</p>
      <ol class="dev-steps">
        <li>নতুন host-এ <code>web-app/</code> static হিসেবে তোলো, SPA fallback/route ঠিক করো।</li>
        <li><code>functions/</code>-এর প্রতিটা কাজ নতুন host-এর function হিসেবে বসাও (dl proxy, sitemap-index/items, bot SEO, legacy redirect)।</li>
        <li><code>_redirects</code> / <code>_headers</code>-এর <b>equivalent</b> নিয়ম নতুন host-এ বানাও।</li>
        <li>সব test করে (download, sitemap, পুরোনো link, typed route) শেষে <b>DNS বদলে</b> domain নতুন host-এ দাও। Firebase authorized domain একই থাকবে, domain না বদলালে।</li>
      </ol>
      ${warn('শুধু static অংশ তুলে DNS বদলে দিলে site দেখা যাবে, কিন্তু <b>download/sitemap/legacy link ভেঙে যাবে</b> — functions ছাড়া switch সম্পূর্ণ নয়। পুরোনো host সঙ্গে সঙ্গে বন্ধ কোরো না, কয়েক দিন রেখে দাও।')}`,
      fix: `<ul>
        <li>নতুন host-এ page খোলে কিন্তু <b>refresh-এ 404</b> হলে SPA fallback নিয়ম বসেনি।</li>
        <li>Download/sitemap কাজ না করলে বুঝবে <b>functions অংশ</b> বসেনি বা route মিলছে না — একটা একটা করে test করো।</li>
        <li>DNS বদলের পরও পুরোনো site এলে <b>propagation</b>-এর জন্য অপেক্ষা করো, TTL কমিয়ে রাখলে দ্রুত হয়।</li>
        <li>Login ভাঙলে Firebase <b>authorized domains</b>-এ নতুন domain যোগ করেছো কিনা দেখো।</li>
      </ul>` },
    { icon: 'lock', title: 'Repo private করা (GitHub visibility)',
      kw: 'github repo private visibility danger zone deploy authorize',
      body: `<p><b>কী করে:</b> Repo private করলে code শুধু তুমি (আর যাদের access দেবে) দেখতে পাবে; live site আগের মতোই চলবে, যদি Cloudflare-এর GitHub connection ঠিক থাকে।</p>
      <ol class="dev-steps">
        <li>${ext('https://github.com/MdjMiah/LibraVault/settings', 'GitHub repo Settings')} → একদম নিচে <b>Danger Zone</b> → Change visibility → <b>Private</b>।</li>
        <li>Private করার পর একটা ছোট push দিয়ে দেখো <b>Cloudflare deploy এখনো চলছে কিনা</b>।</li>
        <li>Deploy বন্ধ হলে Cloudflare Pages-এ GitHub connection আবার authorize করতে হবে।</li>
      </ol>
      ${warn('Private করার আগে নিশ্চিত হও অন্য কোনো service (badge, raw link) public repo-র উপর নির্ভর করছে না — করলে সেগুলো ভাঙবে।')}`,
      fix: `<ul>
        <li>Private-এর পর <b>deploy বন্ধ</b> হলে Cloudflare Pages → Settings → Git connection আবার authorize করো, তারপর ছোট push দিয়ে test করো।</li>
        <li>নিজেই repo খুলতে না পারলে <b>ঠিক GitHub account</b>-এ login আছো কিনা check করো।</li>
        <li>কাউকে code দেখাতে হলে public না করে <b>collaborator</b> হিসেবে যোগ করো।</li>
      </ul>` }
  ] },
  { cat: '🚀 Publish করা', guides: [
    { icon: 'check', title: 'Version publish process (stamp, updates, push, verify)',
      kw: 'version publish stamp updates push deploy verify release',
      body: `<p><b>কী করে:</b> প্রতিটা update-এর একটা version stamp থাকে (file link-এর শেষে <code>?v=…</code>) — stamp বদলালে visitor-এর browser নতুন file নেয়, পুরোনো cache আটকে থাকে না।</p>
      <ol class="dev-steps">
        <li>সব import-এ <b>একই নতুন stamp</b> বসাও (একটা বাদ গেলেই পুরোনো file চলতে পারে)।</li>
        <li><code>web-app/js/data/updates.js</code>-এ নতুন version-এর entry যোগ করো — কী বদলালো সহজ ভাষায়।</li>
        <li><b>Push</b> করো — Cloudflare Pages নিজে deploy করে।</li>
        <li>Live site খুলে <b>নিজে check</b> করো: বদলানো page গুলো, mobile view, কোনো ভাঙা link আছে কিনা।</li>
        <li>সব ঠিক থাকলে ✅ list আকারে report — কী কী live হলো, version নম্বর, live link।</li>
      </ol>
      ${copyRow('web-app/js/data/updates.js', 'Updates file path')}
      ${warn('<b>Check না করে live বোলো না।</b> Deploy শেষ হওয়ার আগেই report দিলে visitor পুরোনো/ভাঙা page দেখতে পারে।')}` }
  ] }
];


/* Troubleshooting for guides without an inline fix — every guide
   renders a "হচ্ছে না হলে কী check করবে" block (inline fix wins). */
const FIX = {
  'Sitemap system + Search Console-এ submit': `<ul>
    <li>Search Console “Couldn’t fetch” বললে আগে browser-এ <b>sitemap-index.xml নিজে খুলে</b> দেখো আসল XML (<code>&lt;sitemapindex&gt;</code>) আসছে কিনা। XML-এর বদলে <b>HTML page এলে submit কোরো না</b> — server sitemap route deploy/routing ঠিক না হওয়া পর্যন্ত অপেক্ষা করো, ঠিক হলে আবার check করে submit করো। XML ঠিক এলে কয়েক ঘণ্টা অপেক্ষা করে আবার submit করো।</li>
    <li><b>একই item দুই file-এ (duplicate) দেখালে:</b> কোন দুটো file আর identifier-টা নোট করো। Priority অনুযায়ী item-টা শুধু উপরের filter-এ থাকার কথা (বাংলা বই → bengali, LibriVox → audio); নিচের file-এও থাকলে বুঝবে exclusion-সহ নতুন version deploy হয়নি, অথবা পুরোনো cache চলছে — deploy শেষ হওয়ার পর ~৩০ মিনিট অপেক্ষা করে আবার দেখো।</li>
    <li><b>Item sitemap-এ খুঁজে না পেলে</b> আগে ঠিক filter-এ খোঁজো — বাংলা বই popular-এ পাবে না, bengali-তে পাবে; LibriVox audiobooks-এ নয়, audio-তে। তারপর পরপর check করো: adult-tagged কিনা, blocklist-এ আছে কিনা, zero-file stub কিনা, popular/software হলে downloads ১,০০০-এর নিচে কিনা, Safe Mode ON থাকলে license আছে কিনা, আর ওই filter control-এ <b>Excluded</b> বা partition কমানো আছে কিনা।</li>
    <li><b>Count আগের চেয়ে কম দেখালে</b> প্রথমে disjoint নিয়মটাই মনে করো — duplicate বাদ গেলে নিচের priority-র filter-এর সংখ্যা কমবেই, মোট unique URL ঠিক থাকে। Control-এর সংখ্যা estimate; আসলটা <b>Live count check</b>-এ মেলাও। Safe Mode ON থাকলেও count অনেক কম হবে (শুধু licensed)।</li>
    <li>কোনো partition file-এ <b>শুধু hub link</b> (কয়েকটা মাত্র) এলে সেটা fallback — archive.org সাময়িক fail, ওই downloads-band ফাঁকা, অথবা Safe Mode-এ images/creators/tags/collections। File-টা তবু valid XML, Google-এর কাছে ভাঙা নয়; কিছুক্ষণ পর আবার দেখো। একই partition বারবার hub-only হলে ওই filter-এর band আবার মাপা দরকার।</li>
    <li>Index-এ file কম দেখালে এই tab-এর <b>Live count check</b> চালাও আর control-এ কোনো filter Excluded/partition-কমানো আছে কিনা দেখো। <code>part=</code> নম্বর range-এর বাইরে দিলে 404 নয়, hub fallback আসে — নম্বরটা index-এর সঙ্গে মেলাও।</li>
    <li>Submit-এর পরও index না হলে মনে রেখো sitemap মানেই index হওয়া নয় — <b>কয়েক দিন-সপ্তাহ</b> লাগতে পারে, Google নিজে ঠিক করে কোন page কখন নেবে।</li></ul>`,
  'SEO tab + Analytics': `<ul>
    <li>Title/description বদল <b>search-এ দেখা না গেলে</b> কয়েক দিন অপেক্ষা করো; Google নিজে ঠিক করে কখন আবার পড়বে।</li>
    <li>Analytics-এ সংখ্যা <b>শূন্য</b> দেখালে Firebase/demo অবস্থা check করো — demo-তে আসল visitor data থাকে না।</li>
    <li>ভুল তথ্য দেখালে save হয়েছে কিনা আর <b>ঠিক page-এর</b> SEO বদলেছো কিনা যাচাই করো।</li></ul>`,
  'Canonical URL system (typed link)': `<ul>
    <li>Typed link খুলে <b>অন্য route-এ redirect</b> হলে latest version deploy হয়েছে কিনা check করো।</li>
    <li>Google-এ একই item-এর <b>দুটো link</b> দেখালে share/sitemap সব জায়গায় typed link যাচ্ছে কিনা দেখো; পুরোনোটা সময়ে মিলিয়ে যাবে।</li>
    <li>Link-এ <b>404</b> এলে identifier-এর বানান আর item archive.org-এ আছে কিনা check করো।</li></ul>`,
  'Legacy redirect (পুরোনো link বাঁচানো)': `<ul>
    <li>পুরোনো link <b>404</b> দিলে link-টা হুবহু copy করে test করো — মাঝখানে space/ভাঙা অক্ষর থাকলে চেনা যায় না।</li>
    <li>ভুল item-এ গেলে identifier মিলছে কিনা দেখো; চেনা না গেলে <b>search page</b>-এ যাওয়াই ঠিক আচরণ।</li>
    <li>সব legacy link একসঙ্গে ভাঙলে <b>functions deploy</b> হয়েছে কিনা check করো।</li></ul>`,
  'Safe Mode — কী, কখন, global ON, AdSense': `<ul>
    <li>ON করার পরও unlicensed item দেখালে <b>দুটো flip-ই</b> (siteMode.js + _safeMode.js) হয়েছে কিনা আর deploy শেষ হয়েছে কিনা check করো; browser cache hard-refresh করো।</li>
    <li>শুধু নিজের browser-এ ON, অন্যের কাছে OFF হলে বুঝবে <b>admin toggle</b> ব্যবহার হয়েছে, global flip হয়নি।</li>
    <li>AdSense reject করলে কারণটা পড়ো — সাধারণত কোথাও <b>unlicensed item রয়ে গেছে</b> (direct download/watch link সহ সব route ঘুরে দেখো)।</li>
    <li>Licensed item-ও বাদ গেলে item-এর <b>license metadata</b> archive.org-এ আছে কিনা দেখো; না থাকলে unlicensed ধরাই নিয়ম।</li></ul>`,
  'Adult filter + Announcement': `<ul>
    <li>Adult item চোখে পড়লে তার <b>identifier blocklist</b>-এ যোগ করো (এই tab-এর manual filter) — automatic filter শব্দ ধরে, সবসময় ধরা পড়ে না।</li>
    <li>Announcement দেখা না গেলে <b>save</b> হয়েছে কিনা, লেখা খালি কিনা, আর demo/local অবস্থায় আছো কিনা check করো।</li>
    <li>পুরোনো announcement রয়ে গেলে settings থেকে <b>বন্ধ</b> করে save করো।</li></ul>`,
  'Download waiting page + /dl/ proxy + copy-link': `<ul>
    <li>Download শুরু না হলে <b>countdown শেষ</b> পর্যন্ত অপেক্ষা করো, তারপর archive.org-এ file-টা সরাসরি আছে কিনা দেখো।</li>
    <li>/dl/ link <b>403/404</b> দিলে Safe Mode-এ item-টা unlicensed কিনা check করো — তখন বন্ধ থাকাই ঠিক।</li>
    <li>Copy-link কাজ না করলে browser-এর <b>clipboard permission</b> দেখো; link long-press করে manually copy করো।</li>
    <li>সব download একসঙ্গে ভাঙলে <b>functions (dl proxy) deploy</b> আর Functions daily limit check করো।</li></ul>`,
  'License filter (All / CC / CC0-PD)': `<ul>
    <li>CC filter-এ <b>কম item</b> এলে সেটা স্বাভাবিক হতে পারে — বেশিরভাগ item-এ license লেখা থাকে না।</li>
    <li>Licensed জানা item না এলে তার <b>metadata-তে license</b> সত্যিই আছে কিনা archive.org-এ দেখো।</li>
    <li>Safe Mode ON থাকলে filter <b>All দিলেও</b> শুধু licensed আসবে — এটা ভুল নয়, নিয়ম।</li></ul>`,
  'Firebase connect (login + আসল database)': `<ul>
    <li>Login popup <b>error</b> দিলে Authorized domains-এ ঠিক domain (www সহ) যোগ আছে কিনা প্রথমে check করো।</li>
    <li>Signup হয় কিন্তু data save হয় না হলে <b>Firestore Rules publish</b> হয়েছে কিনা দেখো।</li>
    <li>Google login আসছে না হলে Sign-in method-এ <b>Google ON</b> আছে কিনা check করো।</li>
    <li>Admin হতে না পারলে বুঝবে <b>প্রথম signup অন্য কেউ</b> করে ফেলেছে — Firestore-এ user record দেখে ঠিক করতে হবে।</li></ul>`,
  'Payment demo→live: Razorpay + Pro subscription + coupon/referral/gift': `<ul>
    <li>Payment window খুলছে না হলে Admin → Payments-এ <b>Key ID বসানো</b> আছে কিনা আর test/live mode মিলছে কিনা check করো।</li>
    <li>Payment সফল কিন্তু <b>Pro চালু হয়নি</b> হলে server verification Worker-এর log দেখো — signature মিলছে না হলে Pro চালু হবে না, এটাই নিরাপত্তা।</li>
    <li>Coupon কাজ না করলে code-এর <b>মেয়াদ/বানান</b> আর কোন plan-এ চলবে সেটা check করো।</li>
    <li>Live-এ test key রয়ে গেলে আসল টাকা আসবে না — Key ID <code>rzp_live_</code> দিয়ে শুরু কিনা দেখো।</li></ul>`,
  'Donation + Affiliate (Amazon tag)': `<ul>
    <li>Amazon link-এ <b>tag দেখা না গেলে</b> Admin settings-এ tag save হয়েছে কিনা check করো।</li>
    <li>Commission আসছে না হলে Amazon Associates account <b>active</b> আছে কিনা আর tag হুবহু মিলছে কিনা দেখো।</li>
    <li>Donation হিসাব না মিললে Admin → Donations-এর <b>তারিখ range</b> ঠিক করে দেখো।</li></ul>`,
  'Push notification + PWA install': `<ul>
    <li>Install prompt আসছে না হলে browser <b>HTTPS</b>-এ আছে কিনা আর আগেই install করা কিনা check করো; menu থেকে “Install app”ও থাকে।</li>
    <li>Notification যাচ্ছে না হলে visitor-এর <b>permission</b> আর phone-এর notification setting check করো।</li>
    <li>Offline-এ page না খুললে একবার online-এ page-টা খুলে তারপর test করো — cache আগে তৈরি হতে হয়।</li></ul>`,
  'Blog / Products / Comments moderation': `<ul>
    <li>Post publish হচ্ছে না হলে <b>title/body খালি</b> কিনা আর save-এর toast কী বলল পড়ো।</li>
    <li>Comment দেখা না গেলে moderation-এ <b>pending</b> আছে কিনা check করো।</li>
    <li>Spam বেশি এলে comment <b>approve ছাড়া দেখানো</b> বন্ধ আছে কিনা যাচাই করো।</li></ul>`,
  'User/Admin dashboard structure': `<ul>
    <li>Admin tab খুলছে না হলে <b>hard-refresh</b> করে দেখো; তবু না হলে latest deploy Success কিনা check করো।</li>
    <li>কোনো tab-এ পুরোনো তথ্য দেখালে <b>demo/local</b> অবস্থা কিনা বোঝো — Firebase ছাড়া তথ্য শুধু এই browser-এর।</li>
    <li>Login করেও admin না এলে account-টা <b>admin হিসেবে চিহ্নিত</b> কিনা Firebase guide ধরে check করো।</li></ul>`,
  'Backup / Restore (JSON)': `<ul>
    <li>Export file <b>নামছে না</b> হলে browser-এর download permission/pop-up blocker check করো।</li>
    <li>Restore-এ error হলে file-টা <b>এই site-এরই backup JSON</b> কিনা আর মাঝপথে কাটা পড়েনি তো দেখো।</li>
    <li>Restore-এর পর তথ্য পুরোনো মনে হলে <b>কোন তারিখের backup</b> দিলে সেটাই কারণ — নতুন backup থাকলে সেটা দাও।</li></ul>`,
  'Version publish process (stamp, updates, push, verify)': `<ul>
    <li>Live-এ বদল দেখা না গেলে <b>deploy শেষ</b> হয়েছে কিনা আর সব import-এ <b>একই নতুন stamp</b> আছে কিনা check করো।</li>
    <li>একটা page পুরোনো, বাকি নতুন হলে সেই page-এর file-এ <b>stamp বাদ</b> পড়েছে।</li>
    <li>Deploy fail হলে Cloudflare log-এর <b>প্রথম error</b> পড়ো; push আদৌ গেছে কিনা GitHub-এ দেখো।</li>
    <li>ভাঙা version live গেলে আগের ভালো commit-এ <b>revert করে push</b> করো, তারপর ধীরে ঠিক করো।</li></ul>`
};

function helpSection() {
  const total = HELP.reduce((n, c) => n + c.guides.length, 0);
  const guide = (g, cat) => {
    const fix = g.fix || FIX[g.title] || '';
    return `<details class="dev-guide" data-cat="${esc(cat)}"
      data-search="${esc((g.title + ' ' + g.kw).toLowerCase())}">
    <summary><span class="ic">${icon(g.icon, 18)}</span>${esc(g.title)}
      <span class="chev" aria-hidden="true">▾</span></summary>
    <div class="body">${g.body}${fix
      ? `<div class="dev-fix"><h4>🔧 হচ্ছে না হলে কী check করবে</h4>${fix}</div>` : ''}</div>
  </details>`;
  };
  return `<section class="adm-card">
    <h2><span class="ic">${icon('tools', 19)}</span>Developer Help — সব feature-এর guidebook</h2>
    <p class="sub">Site-এর প্রতিটা technical feature কিভাবে কাজ করে, কোথা থেকে control করতে হয়,
    আর যেসব কাজ হাতে (manual) না করলে হয় না — সব এখানে সহজ বাংলায়, ধাপে ধাপে।
    প্রতিটা guide-এর শেষে <b>“হচ্ছে না হলে কী check করবে”</b> অংশও আছে।
    দরকারি guide খুঁজতে search করো, তারপর title-এ click করে খোলো।</p>
    <div class="dev-help-search">
      <input type="search" id="adm-dev-help-search" autocomplete="off"
        placeholder="Guide খুঁজো… যেমন: firebase, sitemap, safe mode, backup"
        aria-label="Search developer help guides" />
      <span class="dev-help-count" id="adm-dev-help-count">${total}টি guide</span>
    </div>
    <div class="dev-help" id="adm-dev-help">
      ${HELP.map((c) => `<h3 class="dev-cat" data-cat="${esc(c.cat)}">${esc(c.cat)}</h3>`
        + c.guides.map((g) => guide(g, c.cat)).join('')).join('')}
      <p class="dev-more" id="adm-dev-help-none" hidden>কোনো guide মিলল না — অন্য শব্দে খুঁজে দেখো
        (যেমন: payment, domain, download)।</p>
    </div>
  </section>`;
}

export function view(ctx) {
  const { state, demoBanner, errorBanner } = ctx;
  const { cfg, hasOverride } = readConfig(state);
  const filters = readFilters(state);
  const total = estimate(cfg);
  const files = fileCount(cfg);
  return `${CSS}<div class="lv5-dev">${demoBanner()}${errorBanner()}
  <section class="adm-card adm-mode-hero">
    <h2><span class="ic">${icon('files', 19)}</span>Sitemap — submit only this one link
      <span class="adm-pill ${hasOverride ? 'warn' : 'on'}" style="margin-top:0">
      ${hasOverride ? 'Override saved' : 'Server default (vast)'}</span></h2>
    <p class="sub">LibraVault generates a vast sitemap set on the server: one index file that
    points to every per-type partition sitemap
    (<code>/sitemap-items.xml?type=&lt;key&gt;&amp;part=&lt;n&gt;</code>, up to
    ${fmt(URLS_PER_FILE)} URLs per file). At the estimated defaults below that is
    <b>≈${fmt(files)} files, up to ≈${fmt(total)} URLs</b> across ${TYPES.length} types —
    an estimate; Live count check shows the real numbers. Search engines follow
    the index themselves — <b>submit only this single index link</b>, never the individual files.</p>
    <div class="dev-url">
      <code id="adm-dev-index-url">${esc(INDEX_URL)}</code>
      <button type="button" class="adm-btn gold" data-copy="${esc(INDEX_URL)}">
        ${icon('copy', 15)} Copy link</button>
      <a class="adm-btn" href="${esc(INDEX_URL)}" target="_blank" rel="noopener">
        Open ${icon('external', 14)}</a>
    </div>
    <ol class="dev-steps">
      <li>Open <b>Google Search Console</b> → your <b>ebookmela.co.in</b> property.</li>
      <li>Go to <b>Indexing → Sitemaps</b>.</li>
      <li>Paste <b>sitemap-index.xml</b> in the “Add a new sitemap” box and press <b>Submit</b>.</li>
      <li>That is all — Google reads the index and discovers every paged file on its own.
      Do the same once in <b>Bing Webmaster Tools</b> if you use it.</li>
    </ol>
  </section>

  <section class="adm-card">
    <h2><span class="ic">${icon('tools', 19)}</span>Sitemap size control</h2>
    <p class="sub">${state.demo
      ? '<b>Honest status:</b> Firebase is not connected yet, so saving here stores the override '
        + '<b>only in this browser (local/demo)</b> — the live server keeps running its own '
        + 'default config, and the vast sitemap stays exactly as it is. Once Firebase is '
        + 'connected, the saved setting goes to <code>settings/site</code> and the server '
        + 'sitemap will follow it.'
      : '<b>Honest status:</b> Firebase is connected, so saving here writes the override to '
        + '<code>settings/site</code> in Firestore and the server sitemap follows it. '
        + 'With no override saved, the server default (vast) config runs.'}
    Toggles are only an override — the default is always the full, vast sitemap.</p>
    <div class="dev-total" aria-live="polite">
      <div class="n" id="adm-dev-total">${fmt(total)}</div>
      <div class="l">estimated URLs in total (estimate), across
        <b id="adm-dev-files">≈${fmt(files)}</b> sitemap file${files === 1 ? '' : 's'}
        (${fmt(URLS_PER_FILE)} URLs per partition file). Actual counts depend on how much
        catalogue each type really has — use Live count check below for real numbers.</div>
    </div>
    <div class="dev-grid">${TYPES.map((t) => typeCard(t, cfg[t.key])).join('')}</div>
    <div class="adm-form-actions" style="margin-top:16px">
      <button type="button" class="adm-btn gold" id="adm-dev-save">
        ${icon('check', 15)} Save sitemap settings</button>
      <button type="button" class="adm-btn" id="adm-dev-reset">
        Reset to vast defaults</button>
      <span class="adm-pill warn" id="adm-dev-dirty" style="margin-top:0" hidden>Unsaved changes</span>
    </div>
  </section>

  ${filterSection(state, filters)}

  <section class="adm-card">
    <h2><span class="ic">${icon('lock', 19)}</span>Adult content mode — 18+</h2>
    <p class="sub">Adult-tagged item কিভাবে দেখাবে (Full Mode-এ)। <b>Safe Mode-এ সবসময়
    পুরোপুরি hidden</b> — এই setting যাই হোক, AdSense-এর জন্য। Sitemap-এ adult
    কখনো যায় না।</p>
    <div class="adm-form-actions" role="group" aria-label="Adult content mode">
      ${[['hide','Hide — পুরোপুরি বাদ'],['warning','Warning — blur + 18+ confirm (default)'],['show','Show — badge সহ সরাসরি']]
        .map(([v,label]) => `<button type="button" class="adm-btn" data-adult-mode="${v}"
          aria-pressed="${(state.settings?.adultMode || 'warning') === v}">${label}</button>`).join('')}
    </div>
    <p class="sub" id="adm-dev-adult-status">এখন: <b>${esc(state.settings?.adultMode || 'warning')}</b>
    ${state.demo ? '· demo/local — Firebase connect হলে settings/site-এ save হবে।' : '· settings/site-এ save হয়।'}</p>
  </section>

  <section class="adm-card">
    <h2><span class="ic">${icon('search', 19)}</span>Live count check</h2>
    <p class="sub">Fetches the real sitemap files from this site right now and counts what is
    actually inside — the index first, then one partition file you choose. Nothing is changed;
    this is a read-only check, and it shows the <b>real</b> counts behind the estimates above.</p>
    <form class="adm-form" id="adm-dev-live-form">
      <div class="adm-field">
        <label for="adm-dev-live-type">Partition sitemap to check</label>
        <select id="adm-dev-live-type">
          ${TYPES.map((t) => `<option value="${t.key}">${esc(t.label)} — sitemap-items.xml?type=${t.key}&amp;part=1</option>`).join('')}
        </select>
        <div class="hint">Partition 1 of the chosen type is fetched and its URLs counted.</div>
      </div>
      <div class="adm-field" style="align-self:end">
        <div class="adm-form-actions">
          <button type="submit" class="adm-btn gold" id="adm-dev-live-btn">
            ${icon('loop', 15)} Live count check</button>
          <a class="adm-btn" href="${esc(INDEX_URL)}" target="_blank" rel="noopener">
            Open index ${icon('external', 14)}</a>
        </div>
      </div>
    </form>
    <div class="dev-live" id="adm-dev-live-out" aria-live="polite">
      <span>Not checked yet — press <b>Live count check</b> to count the real files.</span>
    </div>
  </section>
  ${helpSection()}</div>`;
}

async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(`${label} copied`);
    return;
  } catch { /* clipboard API unavailable/blocked — fall back below */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    showToast(ok ? `${label} copied` : 'Copy failed — long-press / select the link and copy it manually.');
  } catch {
    showToast('Copy failed — long-press / select the link and copy it manually.');
  }
}

/** Fetch one sitemap (same-origin path) and count its entries. */
async function fetchSitemap(path) {
  const r = await fetch(path, { cache: 'no-store',
    signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined });
  if (!r.ok) return { ok: false, status: r.status, count: 0, locs: [] };
  const text = await r.text();
  const isIndex = /<sitemapindex[\s>]/.test(text);
  const isUrlset = /<urlset[\s>]/.test(text);
  if (!isIndex && !isUrlset) return { ok: false, status: r.status, count: 0, locs: [],
    notXml: true };
  const locs = [...text.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)]
    .map((m) => m[1].replaceAll('&amp;', '&'));
  return { ok: true, status: r.status, isIndex,
    count: isIndex ? (text.match(/<sitemap>/g) || []).length
      : (text.match(/<url>/g) || []).length,
    locs };
}

export function bind(ctx) {
  const { state, panel, alive, renderPanel, persistSettings } = ctx;
  const { cfg } = readConfig(state);
  const savedFilters = readFilters(state);
  /* Working copies — edits update estimates/lists live; Save persists.
     Each Save writes the exact {sitemap, filters} shape, carrying the
     other half's SAVED value so unsaved edits are never half-saved. */
  const work = JSON.parse(JSON.stringify(cfg));
  const workFilters = JSON.parse(JSON.stringify(savedFilters));
  const dirtyEl = panel.querySelector('#adm-dev-dirty');
  const markDirty = () => {
    const dirty = TYPES.some((t) => work[t.key].enabled !== cfg[t.key].enabled
      || work[t.key].partitions !== cfg[t.key].partitions);
    if (dirtyEl) dirtyEl.hidden = !dirty;
  };
  const paintTotals = () => {
    const totalEl = panel.querySelector('#adm-dev-total');
    const filesEl = panel.querySelector('#adm-dev-files');
    if (totalEl) totalEl.textContent = fmt(estimate(work));
    if (filesEl) filesEl.textContent = `≈${fmt(fileCount(work))}`;
  };
  /* Re-render one type card in place (keeps the other cards' inputs). */
  const repaintCard = (t) => {
    const card = panel.querySelector(`[data-type-card="${t.key}"]`);
    if (!card) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = typeCard(t, work[t.key]);
    card.replaceWith(tmp.firstElementChild);
    wireCard(t);
  };
  const wireCard = (t) => {
    panel.querySelector(`[data-type-toggle="${t.key}"]`)
      ?.addEventListener('click', () => {
        work[t.key].enabled = !work[t.key].enabled;
        repaintCard(t); paintTotals(); markDirty();
      });
    panel.querySelector(`[data-type-partitions="${t.key}"]`)
      ?.addEventListener('input', (e) => {
        work[t.key].partitions = clampPartitions(e.target.value, t.partitions);
        const est = panel.querySelector(`[data-type-card="${t.key}"] [data-type-est]`);
        if (est && work[t.key].enabled) {
          est.innerHTML = `≈ <b>${fmt(work[t.key].partitions)}</b> file${work[t.key].partitions === 1 ? '' : 's'}`
            + ` file = ≈ <b>${fmt(typeUrls(t, work[t.key].partitions))} URLs</b> (estimate)`;
        }
        paintTotals(); markDirty();
      });
    panel.querySelector(`[data-type-partitions="${t.key}"]`)
      ?.addEventListener('change', () => { repaintCard(t); paintTotals(); markDirty(); });
  };
  TYPES.forEach(wireCard);

  panel.querySelectorAll('[data-adult-mode]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const mode = btn.dataset.adultMode;
      const ok = await persistSettings({ adultMode: mode }, 'Adult mode saved');
      if (ok && alive()) renderPanel();
    });
  });

  /* Copy buttons (delegated — cards re-render on toggle/page change). */
  panel.addEventListener('click', (e) => {
    const one = e.target.closest?.('[data-copy]');
    if (one) { copyText(one.dataset.copy, one.dataset.copyLabel || 'Sitemap link'); return; }
    const all = e.target.closest?.('[data-copy-all]');
    if (all) {
      const t = TYPES.find((x) => x.key === all.dataset.copyAll);
      if (!t) return;
      const links = Array.from({ length: work[t.key].partitions },
        (_, i) => pagedUrl(t.key, i + 1)).join('\n');
      copyText(links, `${fmt(work[t.key].partitions)} ${t.label} sitemap links`);
    }
  });

  panel.querySelector('#adm-dev-save')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    const ok = await persistSettings(
      { sitemap: { types: work }, filters: savedFilters },
      state.demo
        ? 'Sitemap override saved in this browser only — connect Firebase to make the server follow it'
        : 'Sitemap settings saved — the server sitemap follows this override');
    if (alive() && ok) renderPanel();
    else if (alive()) btn.disabled = false;
  });
  panel.querySelector('#adm-dev-reset')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    const defaults = {};
    for (const t of TYPES) defaults[t.key] = { enabled: true, partitions: t.partitions };
    const ok = await persistSettings(
      { sitemap: { types: defaults }, filters: savedFilters },
      'Sitemap reset to the vast defaults — every type included');
    if (alive() && ok) renderPanel();
    else if (alive()) btn.disabled = false;
  });


  /* Manual filter lists: add (button or Enter) / remove chips.
     Edits are a working copy until Save filter lists is pressed. */
  const filtersDirtyEl = panel.querySelector('#adm-dev-filters-dirty');
  const markFiltersDirty = () => {
    const dirty = FILTER_LISTS.some((l) =>
      JSON.stringify(workFilters[l.key]) !== JSON.stringify(savedFilters[l.key]));
    if (filtersDirtyEl) filtersDirtyEl.hidden = !dirty;
  };
  const repaintFilterCard = (list) => {
    const card = panel.querySelector(`[data-filter-card="${list.key}"]`);
    if (!card) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = filterListCard(list, workFilters[list.key]);
    card.replaceWith(tmp.firstElementChild);
    wireFilterCard(list);
  };
  const addFilterEntry = (list) => {
    const input = panel.querySelector(`[data-filter-input="${list.key}"]`);
    const value = normaliseEntry(input?.value);
    if (!value) { showToast('আগে identifier/collection লেখো'); input?.focus(); return; }
    if (!validEntry(value)) {
      showToast('ঠিক identifier মনে হচ্ছে না — শুধু letter, number, dot, hyphen, underscore চলবে');
      input?.focus(); return;
    }
    if (workFilters[list.key].some((v) => v.toLowerCase() === value.toLowerCase())) {
      showToast(`“${value}” আগেই list-এ আছে`); input?.focus(); return;
    }
    if (workFilters[list.key].length >= 500) {
      showToast('List পূর্ণ (সর্বোচ্চ ৫০০টি) — আগে কিছু বাদ দাও'); return;
    }
    workFilters[list.key].push(value);
    repaintFilterCard(list); markFiltersDirty();
    panel.querySelector(`[data-filter-input="${list.key}"]`)?.focus();
  };
  const wireFilterCard = (list) => {
    panel.querySelector(`[data-filter-add="${list.key}"]`)
      ?.addEventListener('click', () => addFilterEntry(list));
    panel.querySelector(`[data-filter-input="${list.key}"]`)
      ?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); addFilterEntry(list); }
      });
    panel.querySelectorAll(`[data-filter-remove="${list.key}"]`).forEach((btn) =>
      btn.addEventListener('click', () => {
        workFilters[list.key] = workFilters[list.key]
          .filter((v) => v !== btn.dataset.value);
        repaintFilterCard(list); markFiltersDirty();
      }));
  };
  FILTER_LISTS.forEach(wireFilterCard);
  panel.querySelector('#adm-dev-filters-save')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    const ok = await persistSettings(
      { sitemap: { types: cfg }, filters: workFilters },
      state.demo
        ? 'Filter lists saved in this browser only — connect Firebase so the server and search honour them'
        : 'Filter lists saved — the server sitemap and search follow them');
    if (alive() && ok) renderPanel();
    else if (alive()) btn.disabled = false;
  });

  /* Developer Help search filter: match title/keywords/body, hide
     empty categories, auto-open matches while searching. */
  const helpSearch = panel.querySelector('#adm-dev-help-search');
  helpSearch?.addEventListener('input', () => {
    const q = helpSearch.value.trim().toLowerCase();
    const guides = [...panel.querySelectorAll('.dev-guide')];
    let shown = 0;
    for (const g of guides) {
      const hit = !q || g.dataset.search.includes(q)
        || g.textContent.toLowerCase().includes(q);
      g.hidden = !hit;
      if (hit) { shown++; if (q) g.open = true; }
    }
    if (!q) guides.forEach((g) => { g.open = false; });
    for (const h of panel.querySelectorAll('.dev-cat')) {
      h.hidden = !guides.some((g) => g.dataset.cat === h.dataset.cat && !g.hidden);
    }
    const countEl = panel.querySelector('#adm-dev-help-count');
    if (countEl) countEl.textContent = q ? `${shown}টি guide মিলেছে` : `${guides.length}টি guide`;
    const noneEl = panel.querySelector('#adm-dev-help-none');
    if (noneEl) noneEl.hidden = shown !== 0;
  });

  /* Live count check — read-only fetch of the real files. */
  panel.querySelector('#adm-dev-live-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = panel.querySelector('#adm-dev-live-btn');
    const out = panel.querySelector('#adm-dev-live-out');
    const typeKey = panel.querySelector('#adm-dev-live-type')?.value || 'books';
    const type = TYPES.find((t) => t.key === typeKey) || TYPES[0];
    const pagedPath = `/sitemap-items.xml?type=${type.key}&part=1`;
    if (btn) btn.disabled = true;
    if (out) out.innerHTML = '<span>Checking the live files… the first fetch can take a few '
      + 'seconds while the server builds the sitemap.</span>';
    const [index, paged] = await Promise.allSettled([
      fetchSitemap('/sitemap-index.xml'), fetchSitemap(pagedPath)]);
    if (!alive()) return;
    if (btn) btn.disabled = false;
    if (!out) return;
    const lines = [];
    const ix = index.status === 'fulfilled' ? index.value : null;
    if (ix?.ok && ix.isIndex) {
      const perType = TYPES.map((t) => {
        const n = ix.locs.filter((u) =>
          new RegExp(`[?&]type=${t.key}&part=\\d+$`).test(u)).length;
        return n ? `${esc(t.label)}: <b>${fmt(n)}</b>` : '';
      }).filter(Boolean).join(' · ');
      lines.push(`<span>✅ <b>sitemap-index.xml is live</b> — it lists `
        + `<b>${fmt(ix.count)}</b> sitemap file${ix.count === 1 ? '' : 's'}.`
        + (perType ? `<br/>By type — ${perType}.` : '') + '</span>');
    } else if (ix?.ok) {
      lines.push('<span class="err">⚠️ sitemap-index.xml answered, but it is not a sitemap '
        + 'index (no &lt;sitemapindex&gt; root). Check the server sitemap route, then run '
        + 'this check again.</span>');
    } else {
      lines.push(`<span class="err">⚠️ sitemap-index.xml could not be read`
        + `${ix?.status ? ` (HTTP ${ix.status})` : ' (network error or timeout)'}. `
        + 'If the vast sitemap was just deployed, wait a minute and check again; '
        + `meanwhile you can <a href="${esc(INDEX_URL)}" target="_blank" rel="noopener">open the index directly</a> `
        + 'to see what the server returns.</span>');
    }
    const pg = paged.status === 'fulfilled' ? paged.value : null;
    if (pg?.ok && !pg.isIndex) {
      lines.push(`<span>✅ <b>sitemap-items.xml?type=${type.key}&amp;part=1 is live</b> — partition 1 of ${esc(type.label)} `
        + `lists <b>${fmt(pg.count)}</b> real URL${pg.count === 1 ? '' : 's'}`
        + (pg.locs[0] ? ` (first: <code>${esc(pg.locs[0])}</code>)` : '') + '.</span>');
    } else if (pg?.ok) {
      lines.push(`<span class="err">⚠️ sitemap-items.xml?type=${type.key}&amp;part=1 answered with a sitemap index `
        + 'instead of a URL list — the partition route may be misconfigured.</span>');
    } else {
      lines.push(`<span class="err">⚠️ sitemap-items.xml?type=${type.key}&amp;part=1 could not be read`
        + `${pg?.status ? ` (HTTP ${pg.status})` : ' (network error or timeout)'}. `
        + (work[type.key].enabled
          ? 'This type is included in the settings above, so the file should exist once the '
            + 'server sitemap is deployed.'
          : 'This type is currently excluded in the settings above, so a missing file is expected.')
        + ` You can <a href="${esc(pagedUrl(type.key, 1))}" target="_blank" rel="noopener">open it directly</a> `
        + 'or pick another type and check again.</span>');
    }
    lines.push('<span>Estimates above are the maximum (partition files × '
      + `${fmt(URLS_PER_FILE)}); these live counts are the real numbers search engines actually get.</span>`);
    out.innerHTML = lines.join('');
  });
}
