/** Shared helpers for user-dashboard section modules (js/pages/dashboard/*). */
import { escapeHtml } from '../../utils/format.js?v=20261219s';
import { getItemRoute } from '../../components/ui.js?v=20261219s';
import { adultCardState } from '../../services/adultContent.js?v=20261219s';
import { getSettings } from '../../services/dataService.js?v=20261219s';

export const fmtDate = (ts) => ts
  ? new Date(ts).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
  : '—';

export const typeLabel = (mt) => ({
  texts: 'Book', audio: 'Audio', etree: 'Audio',
  movies: 'Film', video: 'Video', image: 'Image'
}[String(mt || '').toLowerCase()] || 'Item');

export function itemCard(item, extra = '') {
  // Adult items: hidden in hide mode / Safe Mode, blurred + badged
  // in warning mode — same rule as grid cards.
  let settings = {};
  try { settings = getSettings() || {}; } catch { settings = {}; }
  const adult = adultCardState(item, settings);
  if (adult.hidden) return '';
  const thumb = item.thumbnail ||
    `https://archive.org/services/img/${encodeURIComponent(item.identifier)}`;
  return `
    <a class="dash-item" href="${getItemRoute(item)}" data-nav>
      <span style="position:relative;flex:0 0 52px;display:block;width:52px;height:72px;border-radius:9px;overflow:hidden;background:linear-gradient(160deg,var(--bg-surface-high),var(--bg-surface-low))">
        <img src="${escapeHtml(thumb)}" alt="" width="52" height="72" loading="lazy" decoding="async"
          style="width:100%;height:100%;object-fit:${['texts','image'].includes(String(item.mediatype || '').toLowerCase()) ? 'contain' : 'cover'};object-position:center${adult.blur ? ';filter:blur(10px) saturate(0.7);transform:scale(1.25)' : ''}"
          onerror="this.style.visibility='hidden'" />
        ${adult.badge ? '<span class="adult-badge" style="bottom:4px;left:4px;padding:1px 5px;font-size:0.62rem" aria-label="Adult content, 18 plus">18+</span>' : ''}
      </span>
      <span>
        <span class="t">${escapeHtml(item.title || item.identifier)}</span>
        <span class="m">${typeLabel(item.mediatype)} • ${escapeHtml(item.creator || 'Internet Archive')}${item.year ? ` • ${escapeHtml(item.year)}` : ''}${extra ? `<br/>${escapeHtml(extra)}` : ''}</span>
      </span>
    </a>`;
}

/** Standard section block: heading + sub + grid of cards (or empty state). */
export function sectionBlock(iconHtml, title, sub, itemsHtml, emptyHtml, id = '') {
  return `
    <section class="dash-section"${id ? ` id="${id}"` : ''}>
      <h2><span class="ic">${iconHtml}</span>${title}</h2>
      <p class="sub">${sub}</p>
      ${itemsHtml ? `<div class="dash-grid">${itemsHtml}</div>` : `<div class="dash-empty">${emptyHtml}</div>`}
    </section>`;
}
