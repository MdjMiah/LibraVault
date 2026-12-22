/**
 * Admin tab: seo — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 */
import { esc, icon } from './shared.js?v=20261222a';
import { showToast } from '../../components/ui.js?v=20261222a';
import { SEO_PAGES, sanitizeSeoOverrides, setSeoOverrides, effectiveSeoTitle, SEO_TITLE_MAX, SEO_DESCRIPTION_MAX } from '../../utils/seo.js?v=20261222a';

/* ---------- SEO tab ---------- */
const seoCountClass = (kind, len) => kind === 'title'
  ? (len >= 30 && len <= 60 ? 'ok' : len <= 70 ? 'warn' : 'over')
  : (len >= 120 && len <= 160 ? 'ok' : len <= 180 ? 'warn' : 'over');
const seoPage = (state) => SEO_PAGES.find((x) => x.key === state.seoKey) || SEO_PAGES[0];
const seoResolved = (state, page) => {
  const entry = state.settings.seoPages[page.key] || {};
  return { title: entry.title || page.title,
    description: entry.description || page.description,
    customized: Boolean(entry.title || entry.description) };
};

/* Responsive fixes scoped to this tab (shell CSS lives in adminPage.js):
   the form/preview grid stacks earlier (the 260px sidebar leaves the
   two columns cramped well above the shell's 900px breakpoint), the
   chip strip fades at the edge so its scrollability is visible, and
   sitemap rows wrap their long file names instead of squeezing. */
const CSS = `<style>
.lv5-seo{min-width:0}
.lv5-seo .adm-card>.sub{overflow-wrap:anywhere}
.lv5-seo .adm-seo-chips{scroll-padding-inline:2px;
  -webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 28px),transparent);
  mask-image:linear-gradient(90deg,#000 calc(100% - 28px),transparent)}
.lv5-seo .adm-method>div{min-width:0;flex:1 1 220px}
.lv5-seo .adm-method b,.lv5-seo .adm-method p{overflow-wrap:anywhere}
.lv5-seo .adm-btn{max-width:100%;text-align:center}
@media (max-width:1150px){.lv5-seo .adm-seo-grid{grid-template-columns:minmax(0,1fr)}}
@media (max-width:560px){
  .lv5-seo .adm-form-actions .adm-btn{flex:1 1 150px}
  .lv5-seo .adm-seo-snip{padding:14px}
  .lv5-seo .adm-seo-snip .t{font-size:1.05rem}
  .lv5-seo .adm-seo-labelrow{flex-wrap:wrap}
}
</style>`;

export function view(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  const page = seoPage(state);
  const cur = seoResolved(state, page);
  const customCount = Object.keys(state.settings.seoPages).length;
  const crumb = page.path === '/' ? 'ebookmela.co.in'
    : `ebookmela.co.in › ${page.path.slice(1)}`;
  const sm = state.seoSitemaps;
  const smRow = (id, name, href, note) => `
    <div class="adm-method"><div><b>${name}</b>
      <p id="adm-seo-${id}-note">${note}</p></div>
      <span style="display:inline-flex;gap:8px;align-items:center;flex-wrap:wrap">
        <span class="adm-pill" id="adm-seo-${id}-pill" style="margin-top:0">${sm ? '' : 'Checking…'}</span>
        <a class="adm-mini" id="adm-seo-${id}-link" href="${href}" target="_blank" rel="noopener"
          ${sm && !sm[id].ok ? 'hidden' : ''}>Open ${icon('external', 13)}</a>
      </span></div>`;
  return `${CSS}<div class="lv5-seo">${demoBanner()}${errorBanner()}
  <section class="adm-card"><h2><span class="ic">${icon('search', 19)}</span>Page titles &amp; descriptions
    <span class="adm-pill ${customCount ? 'on' : ''}" style="margin-top:0">${customCount} customised</span></h2>
    <p class="sub">Edit the Google title and description for each main page. Changes apply on the
    site immediately (browser tab, meta description and social-share tags) and search engines pick
    them up on their next crawl. Book, film and blog-post pages keep their own item titles.
    ${state.demo ? 'In demo mode edits are saved in this browser only — connect Firebase (Settings tab) to publish them for every visitor.'
      : 'Edits are saved in Firebase and apply for every visitor.'}
    A green dot marks pages you have customised.</p>
    <div class="adm-seo-chips" role="group" aria-label="Choose a page to edit">
      ${SEO_PAGES.map((x) => `<button type="button" class="adm-seo-chip" data-seo-key="${x.key}"
        aria-pressed="${x.key === page.key}" title="${esc(x.path)}"
        aria-label="${esc(x.label)}${state.settings.seoPages[x.key] ? ' (customised)' : ''}">${state.settings.seoPages[x.key]
          ? '<span class="adm-seo-dot" aria-hidden="true"></span>' : ''}${esc(x.label)}</button>`).join('')}
    </div>
    <div class="adm-seo-grid">
      <form id="adm-seo-form">
        <p style="margin:0 0 14px"><b style="color:var(--text-primary)">${esc(page.label)}</b>
          <span class="adm-seo-path">${esc(page.path)}</span>
          ${cur.customized ? '<span class="adm-pill on" style="margin:0 0 0 6px">Customised</span>'
            : '<span class="adm-pill" style="margin:0 0 0 6px">Default</span>'}</p>
        <div class="adm-field" style="margin-bottom:14px">
          <div class="adm-seo-labelrow"><label for="adm-seo-title">Title</label>
            <span class="adm-seo-count ${seoCountClass('title', effectiveSeoTitle(cur.title).length)}"
              id="adm-seo-title-count">${effectiveSeoTitle(cur.title).length} / 60 ideal</span></div>
          <input id="adm-seo-title" maxlength="${SEO_TITLE_MAX}" value="${esc(cur.title)}"
            autocomplete="off" />
          <div class="hint">Aim for 50–60 characters. “| LibraVault” is added automatically if you leave it out.</div>
        </div>
        <div class="adm-field" style="margin-bottom:16px">
          <div class="adm-seo-labelrow"><label for="adm-seo-desc">Description</label>
            <span class="adm-seo-count ${seoCountClass('desc', cur.description.length)}"
              id="adm-seo-desc-count">${cur.description.length} / 160 ideal</span></div>
          <textarea id="adm-seo-desc" maxlength="${SEO_DESCRIPTION_MAX}" rows="4">${esc(cur.description)}</textarea>
          <div class="hint">Aim for 150–160 characters — anything past 160 is cut off in the meta tag.</div>
        </div>
        <div class="adm-form-actions">
          <button type="submit" class="adm-btn gold">${icon('check', 15)} Save SEO for ${esc(page.label)}</button>
          ${cur.customized ? `<button type="button" class="adm-btn danger" id="adm-seo-reset">Reset to default</button>` : ''}
          <a class="adm-btn" href="${esc(page.path)}" target="_blank" rel="noopener">Open page ${icon('external', 14)}</a>
        </div>
      </form>
      <div>
        <p style="margin:0 0 10px;color:var(--text-muted);font-size:.82rem;font-weight:700;
          letter-spacing:.06em;text-transform:uppercase">Google preview</p>
        <div class="adm-seo-snip" aria-label="Search result preview">
          <div class="site"><span class="fav" aria-hidden="true">L</span>
            <div><b>LibraVault</b><span>${esc(crumb)}</span></div></div>
          <div class="t" id="adm-seo-prev-title">${esc(effectiveSeoTitle(cur.title))}</div>
          <div class="d" id="adm-seo-prev-desc">${esc(cur.description)}</div>
        </div>
        <p class="hint" style="margin-top:10px;color:var(--text-muted);font-size:.8rem;line-height:1.55">
          Preview only — Google may rewrite titles/descriptions to match a search.
          Default title: “${esc(page.title)}”</p>
        ${customCount ? `<div class="adm-form-actions" style="margin-top:12px">
          <button type="button" class="adm-btn danger" id="adm-seo-reset-all">
            Reset all ${customCount} customised page${customCount === 1 ? '' : 's'}</button></div>` : ''}
      </div>
    </div>
  </section>
  <section class="adm-card"><h2><span class="ic">${icon('files', 19)}</span>Sitemaps &amp; robots</h2>
    <p class="sub">The files search engines use to discover LibraVault. Submit
    <b>only the sitemap index</b> in Google Search Console — Google discovers every
    per-type file from it. Control lives in the Developer tab.</p>
    ${smRow('index', 'Sitemap index — /sitemap-index.xml', '/sitemap-index.xml',
      'The one link to submit: points to every per-type sitemap file (~4.9 lakh URLs).')}
    ${smRow('main', 'Main sitemap — /sitemap.xml', '/sitemap.xml',
      'Every main page (home, hubs, blog, shop, legal pages).')}
    ${smRow('items', 'Item sitemap — /sitemap-items.xml', '/sitemap-items.xml',
      'Index of per-filter partition files (same as sitemap index); each filter owns its file(s), no duplicate item links.') }
    ${smRow('robots', 'Robots rules — /robots.txt', '/robots.txt',
      'Crawler rules; it points crawlers at the sitemap index first.')}
  </section></div>`;
}

function paintSeoSitemaps(ctx) {
  const { state, panel } = ctx;
  const sm = state.seoSitemaps;
  if (!sm) return;
  const paint = (id, pillText, pillClass, note) => {
    const pill = panel.querySelector(`#adm-seo-${id}-pill`);
    if (!pill) return;
    pill.textContent = pillText;
    pill.className = `adm-pill ${pillClass}`;
    pill.style.marginTop = '0';
    const noteEl = panel.querySelector(`#adm-seo-${id}-note`);
    if (noteEl && note) noteEl.textContent = note;
    const link = panel.querySelector(`#adm-seo-${id}-link`);
    if (link) link.hidden = !sm[id].ok;
  };
  paint('index', sm.index.ok ? `${sm.index.count} sitemap files` : 'Not found',
    sm.index.ok ? 'on' : 'off',
    sm.index.ok ? `Live — submit this one index in Search Console; ${sm.index.count} files inside.`
      : 'sitemap-index.xml is missing — redeploy before submitting to Search Console.');
  paint('main', sm.main.ok ? `${sm.main.count} URLs` : 'Not found',
    sm.main.ok ? 'on' : 'off',
    sm.main.ok ? `Live — ${sm.main.count} main-page URLs listed for search engines.`
      : 'sitemap.xml is missing — search engines have no page list. Regenerate and redeploy it.');
  paint('items', sm.items.ok ? `${sm.items.count} item URLs` : 'Not generated yet',
    sm.items.ok ? 'on' : 'warn',
    sm.items.ok ? `Live — ${sm.items.count} individual item URLs listed, so books/films can rank directly.`
      : 'sitemap-items.xml is not on the site yet, but robots.txt already references it — generate it before submitting to Search Console (or remove that robots line until it exists).');
  paint('robots', sm.robots.ok ? 'Live' : 'Not found',
    sm.robots.ok ? 'on' : 'off',
    sm.robots.ok ? 'Live — crawlers are pointed at the sitemaps above.'
      : 'robots.txt is missing — crawlers get no sitemap pointers. Restore it on deploy.');
}
async function loadSeoSitemaps(ctx) {
  const { state, panel, alive } = ctx;
  if (state.seoSitemaps) { paintSeoSitemaps(ctx); return; }
  if (state.seoSitemapLoading) return;
  state.seoSitemapLoading = true;
  const get = async (path) => {
    try {
      const r = await fetch(path, { cache: 'no-store',
        signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
      if (!r.ok) return { ok: false, count: 0 };
      return { ok: true, text: await r.text() };
    } catch { return { ok: false, count: 0 }; }
  };
  const xml = (r) => {
    const isXml = r.ok && /<(urlset|sitemapindex)[\s>]/.test(r.text || '');
    return { ok: isXml,
      count: isXml ? ((r.text.match(/<url>/g) || []).length
        + (r.text.match(/<sitemap>/g) || []).length) : 0 };
  };
  try {
    const [index, main, items, robots] = await Promise.all([
      get('/sitemap-index.xml'), get('/sitemap.xml'),
      get('/sitemap-items.xml'), get('/robots.txt')]);
    state.seoSitemaps = {
      index: xml(index), main: xml(main), items: xml(items),
      robots: { ok: Boolean(robots.ok && /user-agent/i.test(robots.text || '')), count: 0 }
    };
  } finally { state.seoSitemapLoading = false; }
  if (alive() && state.tab === 'seo') paintSeoSitemaps(ctx);
}

export function bind(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  /* SEO */
  const seoTitleInput = panel.querySelector('#adm-seo-title');
  if (seoTitleInput) {
    const page = seoPage(state);
    const descInput = panel.querySelector('#adm-seo-desc');
    const paintSeoPreview = () => {
      const title = effectiveSeoTitle(seoTitleInput.value);
      const desc = descInput.value;
      const prevT = panel.querySelector('#adm-seo-prev-title');
      const prevD = panel.querySelector('#adm-seo-prev-desc');
      if (prevT) prevT.textContent = title;
      if (prevD) prevD.textContent = desc;
      const tc = panel.querySelector('#adm-seo-title-count');
      if (tc) { tc.textContent = `${title.length} / 60 ideal`;
        tc.className = `adm-seo-count ${seoCountClass('title', title.length)}`; }
      const dc = panel.querySelector('#adm-seo-desc-count');
      if (dc) { dc.textContent = `${desc.length} / 160 ideal`;
        dc.className = `adm-seo-count ${seoCountClass('desc', desc.length)}`; }
    };
    seoTitleInput.addEventListener('input', paintSeoPreview);
    descInput.addEventListener('input', paintSeoPreview);
    const seoDirty = () => {
      const cur = seoResolved(state, page);
      return seoTitleInput.value.trim() !== cur.title
        || descInput.value.trim() !== cur.description;
    };
    panel.querySelectorAll('[data-seo-key]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        if (btn.dataset.seoKey === state.seoKey) return;
        if (seoDirty() && !await confirmBox('Discard unsaved SEO edits?',
          `Your changes for ${page.label} have not been saved yet. Switch pages and lose them?`,
          'Discard edits')) return;
        state.seoKey = btn.dataset.seoKey;
        if (alive()) renderPanel();
      }));
    panel.querySelector('#adm-seo-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = seoTitleInput.value.replace(/\s+/g, ' ').trim();
      const description = descInput.value.replace(/\s+/g, ' ').trim();
      if (!title) { showToast('Title cannot be empty — write one, or use Reset to default.'); seoTitleInput.focus(); return; }
      if (!description) { showToast('Description cannot be empty — write one, or use Reset to default.'); descInput.focus(); return; }
      const next = sanitizeSeoOverrides({
        ...state.settings.seoPages, [page.key]: { title, description } });
      const btn = e.target.querySelector('[type="submit"]'); btn.disabled = true;
      const ok = await persistSettings({ seoPages: next },
        next[page.key] ? `SEO saved for ${page.label} — live on the site now`
          : `${page.label} SEO matches the default — nothing customised`);
      if (ok) setSeoOverrides(next);
      if (alive()) renderPanel();
    });
    panel.querySelector('#adm-seo-reset')?.addEventListener('click', async (e) => {
      const resetBtn = e.currentTarget; // currentTarget is null after an await
      if (!await confirmBox(`Reset ${page.label} SEO to default?`,
        `The custom title/description for ${page.path} will be removed and the built-in default (“${page.title}”) will be used again.`,
        'Reset to default')) return;
      const next = { ...state.settings.seoPages };
      delete next[page.key];
      resetBtn.disabled = true;
      const ok = await persistSettings({ seoPages: next }, `${page.label} SEO reset to default`);
      if (ok) setSeoOverrides(next);
      if (alive()) renderPanel();
    });
    panel.querySelector('#adm-seo-reset-all')?.addEventListener('click', async (e) => {
      const resetAllBtn = e.currentTarget;
      if (!await confirmBox('Reset all customised SEO?',
        'Every page will go back to its built-in default title and description.',
        'Reset all')) return;
      resetAllBtn.disabled = true;
      const ok = await persistSettings({ seoPages: {} }, 'All SEO reset to defaults');
      if (ok) setSeoOverrides({});
      if (alive()) renderPanel();
    });
    loadSeoSitemaps(ctx);
  }
}
