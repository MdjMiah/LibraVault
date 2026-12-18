/**
 * Updates / Version History (/updates)
 * Public timeline (line-map) of every release. Data: js/data/updates.js —
 * append one entry there and this page updates itself.
 */
import { UPDATES, APP_VERSION } from '../data/updates.js?v=20261219c';
import { escapeHtml } from '../utils/format.js?v=20261219c';
import { updatePageSeo } from '../utils/seo.js?v=20261219c';

const TAG_CLASS = { New: 'is-new', Improved: 'is-improved', Fixed: 'is-fixed' };

export function renderUpdatesPage({ root }) {
  updatePageSeo({
    title: 'Updates & Version History | LibraVault',
    description: 'Every LibraVault release on one public timeline — new features, improvements and fixes, version by version.'
  });

  const cards = (UPDATES || []).map((u, i) => `
    <article class="upd-card${i === 0 ? ' is-current' : ''}">
      <span class="upd-dot" aria-hidden="true"></span>
      <header class="upd-head">
        <span class="upd-version mono-tabular">v${escapeHtml(u.version)}</span>
        ${i === 0 ? '<span class="upd-current-badge">CURRENT</span>' : ''}
        <span class="upd-date mono-tabular">${escapeHtml(u.date)}${u.time ? ` • ${escapeHtml(u.time)}` : ''}</span>
      </header>
      <h2 class="upd-title">${escapeHtml(u.title)}</h2>
      ${u.summary ? `<p class="upd-summary">${escapeHtml(u.summary)}</p>` : ''}
      <ul class="upd-items">
        ${(u.items || []).map((it) => `
          <li>
            <span class="upd-tag ${TAG_CLASS[it.tag] || ''}">${escapeHtml(it.tag)}</span>
            <span>${escapeHtml(it.text)}</span>
          </li>`).join('')}
      </ul>
    </article>`).join('');

  root.innerHTML = `
    <style>
      .upd-wrap{max-width:820px;margin:0 auto;padding:8px 0 24px}
      .upd-hero{text-align:center;padding:18px 12px 8px}
      .upd-eyebrow{letter-spacing:.22em;font-size:.72rem;font-weight:700;color:var(--brand-gold);text-transform:uppercase}
      .upd-hero h1{margin:10px 0 8px;font-size:clamp(1.7rem,4.5vw,2.5rem);color:var(--text-primary)}
      .upd-hero p{color:var(--text-secondary);line-height:1.65;max-width:560px;margin:0 auto}
      .upd-now{display:inline-flex;gap:8px;align-items:center;margin-top:16px;padding:8px 16px;border:1px solid var(--brand-gold-border);border-radius:999px;background:var(--brand-gold-soft);color:var(--text-primary);font-weight:700}
      .upd-now b{color:var(--brand-gold)}
      .upd-timeline{position:relative;margin:34px 0 0;padding-left:34px}
      .upd-timeline::before{content:"";position:absolute;left:10px;top:8px;bottom:8px;width:2px;border-radius:2px;background:linear-gradient(180deg,var(--brand-gold),var(--brand-gold-border) 55%,transparent)}
      .upd-card{position:relative;margin:0 0 22px;padding:20px 22px;border:1px solid var(--brand-gold-border);border-radius:18px;background:var(--bg-surface);box-shadow:0 14px 36px rgba(0,0,0,.22)}
      .upd-card.is-current{border-color:var(--brand-gold);background:linear-gradient(160deg,var(--brand-gold-soft),var(--bg-surface) 55%)}
      .upd-dot{position:absolute;left:-32px;top:26px;width:14px;height:14px;border-radius:50%;background:var(--bg-canvas);border:3px solid var(--brand-gold);box-sizing:border-box}
      .upd-card.is-current .upd-dot{background:var(--brand-gold);box-shadow:0 0 0 5px var(--brand-gold-soft)}
      .upd-head{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
      .upd-version{font-weight:800;font-size:1.05rem;color:var(--brand-gold)}
      .upd-current-badge{font-size:.62rem;font-weight:800;letter-spacing:.14em;padding:3px 8px;border-radius:999px;background:var(--brand-gold);color:var(--text-inverse)}
      .upd-date{margin-left:auto;font-size:.8rem;color:var(--text-muted)}
      .upd-title{margin:10px 0 6px;font-size:1.22rem;color:var(--text-primary)}
      .upd-summary{margin:0 0 14px;color:var(--text-secondary);line-height:1.65}
      .upd-items{list-style:none;margin:0;padding:0;display:grid;gap:10px}
      .upd-items li{display:flex;gap:10px;align-items:flex-start;color:var(--text-secondary);line-height:1.6}
      .upd-tag{flex:0 0 auto;margin-top:2px;font-size:.64rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase;padding:3px 8px;border-radius:999px;border:1px solid var(--brand-gold-border);color:var(--brand-gold)}
      .upd-tag.is-fixed{color:#7dd87d;border-color:rgba(125,216,125,.4)}
      .upd-tag.is-improved{color:#8ab8ff;border-color:rgba(138,184,255,.4)}
      @media (max-width:560px){.upd-timeline{padding-left:26px}.upd-dot{left:-24px}.upd-card{padding:16px}.upd-date{margin-left:0;width:100%}}
      .upd-items li>span:last-child{min-width:0;overflow-wrap:anywhere}
    </style>
    <div class="upd-wrap">
      <div class="upd-hero">
        <div class="upd-eyebrow">Version Control</div>
        <h1>Updates &amp; Release History</h1>
        <p>Everything that changed in LibraVault, version by version — new features, improvements and fixes, in one public timeline.</p>
        <span class="upd-now">Current version <b class="mono-tabular">v${escapeHtml(APP_VERSION)}</b></span>
      </div>
      <div class="upd-timeline">${cards}</div>
    </div>`;
}
