/** Dashboard section: Continue where you left off (+ resume, watch/listen later). */
import { icon, formatTimecode } from '../../utils/format.js?v=20261219n';
import { itemCard, sectionBlock, fmtDate } from './shared.js?v=20261219n';

/* Scoped responsive fixes (specialist audit 2026-12-19): a long unbroken
   title/identifier in a card spilled past the card edge (and into the next
   card on desktop) because the text column could not shrink. */
const STYLE = `<style>
#dash-continue .dash-item>span,#dash-resume .dash-item>span,#dash-later .dash-item>span{min-width:0}
#dash-continue .dash-item .t,#dash-resume .dash-item .t,#dash-later .dash-item .t{overflow-wrap:anywhere}
#dash-continue .dash-empty a,#dash-later .dash-empty a{display:inline-block;padding:4px 2px}
@media (max-width:560px){
  #dash-continue .dash-item img,#dash-resume .dash-item img,#dash-later .dash-item img{flex-basis:44px;width:44px;height:62px}
  #dash-continue>h2,#dash-resume>h2,#dash-later>h2{overflow-wrap:anywhere}
}
</style>`;

const showing = (total) => (total > 6 ? ` Showing 6 of ${total}.` : '');

export function render({ st }) {
  const history = Array.isArray(st.history) ? st.history : [];
  const watchLater = Array.isArray(st.watchLater) ? st.watchLater : [];
  const bookmarks = Array.isArray(st.bookmarks) ? st.bookmarks : [];
  const continueItems = history.slice(0, 6)
    .map((h) => itemCard(h, h.progressNote || `Last opened ${fmtDate(h.updatedAt)}`)).join('');
  const resumeEntries = Object.entries(st.audioResume || {})
    .filter(([, r]) => r && typeof r === 'object')
    .sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0)).slice(0, 6);
  const resumeHtml = resumeEntries.map(([id, r]) => {
    const known = [...history, ...bookmarks].find((x) => x.identifier === id);
    const item = known || { identifier: id, title: id.replace(/[-_]+/g, ' '), mediatype: 'audio' };
    return itemCard(item, `Resume track ${(r.trackIndex || 0) + 1} at ${formatTimecode(r.timeSec || 0)}`);
  }).join('');
  const laterItems = watchLater.slice(0, 6).map((w) => itemCard(w)).join('');
  return `
    ${STYLE}
    ${sectionBlock(icon('clock', 20), 'Continue where you left off',
      `Your most recently opened books, audio and films.${showing(history.length)}`, continueItems,
      'Nothing here yet. Open a <a href="/books" data-nav>book</a>, <a href="/audio" data-nav>audiobook</a> or <a href="/video" data-nav>film</a> and it will appear here.',
      'dash-continue')}
    ${resumeHtml ? sectionBlock(icon('audio', 20), 'Continue listening',
      'Audiobooks with a saved resume position.', resumeHtml, '', 'dash-resume') : ''}
    ${sectionBlock(icon('play', 20), 'Watch / Listen Later',
      `Your queue for later.${showing(watchLater.length)}`, laterItems,
      'Your later queue is empty. Add films and audiobooks from their pages, or browse <a href="/video" data-nav>films</a> and <a href="/audio" data-nav>audiobooks</a> now.', 'dash-later')}`;
}
