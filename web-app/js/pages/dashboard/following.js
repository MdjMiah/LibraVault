/** Dashboard section: Authors you follow. */
import { icon } from '../../utils/format.js?v=20261224b';
import { followingListHtml, bindFollowingList } from '../../components/followButton.js?v=20261224b';

/* Scoped polish for the shared following list (followButton.js owns the
   markup): 44px tap targets (its inline min-height is 38px, hence
   !important), bigger hit area on author/alert text links without
   shifting layout, visible keyboard focus, and full-width action
   buttons on phones so rows never end in dead space. */
const FOLLOWING_CSS = `
#dash-following .btn-glass,#dash-following .follow-pill,#dash-following .dash-btn{
  min-height:44px!important}
#dash-following a[data-nav]{display:inline-block;padding:7px 2px;margin:-7px -2px}
#dash-following a:focus-visible,#dash-following button:focus-visible{
  outline:2px solid var(--brand-gold);outline-offset:2px}
#dash-following .dash-empty{overflow-wrap:anywhere}
@media (max-width:560px){
  #dash-following .dash-btn{flex:1 1 auto;justify-content:center;text-align:center}
  #dash-following [data-follow-wrap]{flex:1 1 100%}
  #dash-following [data-follow-wrap] .btn-glass,
  #dash-following [data-follow-wrap] .follow-pill{flex:1 1 auto;justify-content:center}
}`;

export function render() {
  return `
    <section class="dash-section" id="dash-following">
      <style>${FOLLOWING_CSS}</style>
      <h2><span class="ic">${icon('users', 20)}</span>Authors you follow</h2>
      <p class="sub">New-book alerts for followed authors — check archive.org for fresh uploads, or send a demo alert to test notifications on this device.</p>
      ${followingListHtml()}
      <div class="dash-shortcuts" style="margin-top:16px">
        <a class="dash-btn" href="/books" data-nav>${icon('books', 15)} Browse books</a>
        <a class="dash-btn" href="/search" data-nav>${icon('search', 15)} Search authors</a>
      </div>
    </section>`;
}
export function bind(root, { reloadSection }) {
  bindFollowingList(root, { rerender: reloadSection });
}
