/** Dashboard section: Bookmarks. */
import { icon } from '../../utils/format.js?v=20261224b';
import { itemCard, sectionBlock } from './shared.js?v=20261224b';

/* Scoped responsive fixes (specialist audit 2026-12-19): long unbroken
   titles spilled past the card edge; shortcut pills wrapped ragged
   (2 + 1, different widths) on phones. */
const STYLE = `<style>
#dash-bookmarks .dash-item>span{min-width:0}
#dash-bookmarks .dash-item .t{overflow-wrap:anywhere}
#dash-bookmarks .dash-empty a{display:inline-block;padding:4px 2px}
.dash-bookmarks-shortcuts .dash-btn{min-height:44px;justify-content:center;text-align:center}
@media (max-width:560px){
  #dash-bookmarks .dash-item img{flex-basis:44px;width:44px;height:62px}
  .dash-bookmarks-shortcuts{display:grid;grid-template-columns:1fr 1fr}
  .dash-bookmarks-shortcuts .dash-btn:first-child{grid-column:1/-1}
  .dash-bookmarks-shortcuts .dash-btn{padding-inline:8px;font-size:.84rem;gap:5px}
  .dash-bookmarks-shortcuts .dash-btn svg{width:14px;height:14px;flex:0 0 auto}
}
</style>`;

export function render({ st }) {
  const bookmarks = Array.isArray(st.bookmarks) ? st.bookmarks : [];
  const items = bookmarks.slice(0, 6).map((b) => itemCard(b)).join('');
  const sub = `Saved to your library in this browser.${bookmarks.length > 6 ? ` Showing 6 of ${bookmarks.length} — open My Library for all.` : ''}`;
  return `
    ${STYLE}
    ${sectionBlock(icon('bookmark', 20), 'Bookmarks', sub, items,
      'No bookmarks yet. Tap the bookmark button on any item to save it here, or browse <a href="/books" data-nav>books</a>, <a href="/audio" data-nav>audiobooks</a> and <a href="/video" data-nav>films</a>.', 'dash-bookmarks')}
    <div class="dash-shortcuts dash-bookmarks-shortcuts" style="margin-top:18px">
      <a class="dash-btn gold" href="/library" data-nav>${icon('bookmark', 15)} Open My Library</a>
      <a class="dash-btn" href="/collections" data-nav>${icon('files', 15)} Collections</a>
      <a class="dash-btn" href="/offline" data-nav>${icon('download', 15)} Offline downloads</a>
    </div>`;
}
