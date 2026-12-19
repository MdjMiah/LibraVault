/**
 * Admin tab: comments — moderation UI lives in
 * js/components/commentSection.js; this module is its admin-shell adapter.
 *
 * Responsive notes (scoped .lv-c styles below; commentSection.js and the
 * shell CSS are untouched): the moderation buttons ship at 36px inline,
 * so they are raised to a 44px tap target here, the thread-title link
 * gets a padded hit area, and long names/URLs wrap inside the card at
 * every width in both themes.
 */
import { adminCommentsTabHtml, bindAdminCommentsTab } from '../../components/commentSection.js?v=20261219m';

const STYLE = `<style>
.lv-c .adm-card{min-width:0}
.lv-c [data-cm-mod]{min-height:44px!important;padding:0 20px!important;font-size:.86rem!important}
.lv-c div:has(> [data-cm-mod]){gap:10px!important}
.lv-c a[data-nav]{display:inline-block;padding:13px 2px;margin:-13px -2px;overflow-wrap:anywhere}
.lv-c p,.lv-c strong{overflow-wrap:anywhere}
@media (max-width:719px){
  .lv-c [data-cm-mod]{flex:1 1 130px;max-width:240px}
}
@media (max-width:380px){
  .lv-c [data-cm-mod]{flex:1 1 0;max-width:none}
}
</style>`;

export function view() {
  return `${STYLE}<div class="lv-c">${adminCommentsTabHtml()}</div>`;
}

export function bind(ctx) {
  bindAdminCommentsTab(ctx.panel, { confirmBox: ctx.confirmBox, rerender: ctx.renderPanel });
}
