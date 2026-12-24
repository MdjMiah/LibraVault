/**
 * LibraVault Comments section (blog posts + item pages) and the admin
 * moderation tab. Data: js/services/commentService.js (local/demo —
 * this device's comments + clearly-labelled seeded demo comments).
 *
 * Reader section:
 *   root.innerHTML += commentsSectionHtml({ type, targetId, title, href })
 *   bindCommentsSection(root, { type, targetId, title, href })
 * Admin tab (adminPage):
 *   VIEWS.comments = () => adminCommentsTabHtml()
 *   bindAdminCommentsTab(panel, { confirmBox, rerender })
 */
import { escapeHtml, getInitials, icon } from '../utils/format.js?v=20261224a';
import { authStore } from '../store/authStore.js?v=20261224a';
import { showToast } from './ui.js?v=20261224a';
import {
  commentThreadKey, registerCommentThread, listComments, addComment,
  deleteOwnComment, isOwnComment, moderateComment,
  listAllCommentsForAdmin, COMMENT_MAX_BODY, COMMENT_MAX_NAME
} from '../services/commentService.js?v=20261224a';

const fmtDate = (ts) => {
  const d = new Date(Number(ts) || 0);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, {
    day: 'numeric', month: 'short', year: 'numeric'
  });
};

const inputStyle = 'width:100%;box-sizing:border-box;padding:11px 14px;border-radius:12px;'
  + 'border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-primary);'
  + 'font:inherit;font-size:.92rem';

const demoBadge = '<span style="font-size:.62rem;font-weight:800;letter-spacing:.08em;padding:2px 7px;'
  + 'border-radius:999px;color:var(--brand-gold);border:1px solid var(--brand-gold-border,rgba(201,162,39,.45))">DEMO</span>';

export function commentsSectionHtml({ type = 'item', targetId = '' } = {}) {
  const user = authStore.currentUser();
  const heading = type === 'blog' ? 'Comments' : 'Reader Comments';
  return `
  <section class="surface-card" id="lv-comments" aria-label="${heading}" data-comment-thread="${escapeHtml(commentThreadKey(type, targetId))}">
    <style>
      .lv-cm-item{display:flex;gap:12px;padding:14px 0;border-top:1px solid var(--divider-subtle,var(--card-border))}
      .lv-cm-item:first-child{border-top:0}
      .lv-cm-del{min-height:34px;padding:0 12px;margin-top:8px;font-size:.8rem}
    </style>
    <h3>
      <span>${heading}</span>
      <span class="mono-tabular" id="lv-cm-count" style="font-size:0.8rem;color:var(--brand-gold)"></span>
    </h3>
    <div id="lv-cm-list"></div>
    <form id="lv-cm-form" novalidate style="margin-top:16px;padding-top:16px;border-top:1px solid var(--divider-subtle,var(--card-border))">
      <div style="font-weight:700;margin-bottom:4px">Join the conversation</div>
      <p style="margin:0 0 10px;font-size:.82rem;color:var(--text-muted);line-height:1.55">
        ${user
          ? `Commenting as <strong style="color:var(--text-primary)">${escapeHtml(user.name)}</strong>. Your comment is saved on this device.`
          : 'Commenting as a guest — add your name, or <a href="/login" data-nav style="color:var(--brand-gold)">log in</a> to comment as yourself. Saved on this device.'}
        Sample comments marked <strong>Demo</strong> show how this section looks.
      </p>
      ${user ? '' : `
      <div style="margin-bottom:12px">
        <label for="lv-cm-name" style="display:block;font-size:.84rem;font-weight:600;margin-bottom:6px">Your name</label>
        <input id="lv-cm-name" type="text" maxlength="${COMMENT_MAX_NAME}" autocomplete="name"
          placeholder="e.g. Priya Sharma" style="${inputStyle}" />
      </div>`}
      <div>
        <label for="lv-cm-body" style="display:block;font-size:.84rem;font-weight:600;margin-bottom:6px">Your comment</label>
        <textarea id="lv-cm-body" rows="3" maxlength="${COMMENT_MAX_BODY}"
          placeholder="${type === 'blog' ? 'What did you think of this article?' : 'What did you think of this work?'}"
          style="${inputStyle};resize:vertical;line-height:1.6"></textarea>
      </div>
      <p id="lv-cm-error" role="alert" style="display:none;margin:10px 0 0;color:var(--brand-crimson,#b3261e);font-size:.88rem"></p>
      <button type="submit" class="btn-gold" id="lv-cm-submit" style="margin-top:14px;min-height:46px;padding:0 24px">Post Comment</button>
    </form>
  </section>`;
}

export function bindCommentsSection(root, { type = 'item', targetId = '', title = '', href = '' } = {}) {
  const section = root.querySelector('#lv-comments');
  if (!section || !String(targetId).trim()) return;
  const thread = registerCommentThread({ type, targetId, title, href });
  const user = authStore.currentUser();
  let showAll = false;

  const draw = () => {
    const comments = listComments(thread);
    const countEl = section.querySelector('#lv-cm-count');
    if (countEl) countEl.textContent = comments.length ? `(${comments.length})` : '';
    const visible = showAll ? comments : comments.slice(0, 5);
    section.querySelector('#lv-cm-list').innerHTML = comments.length ? `
      <div>
      ${visible.map((c) => `
        <article class="lv-cm-item">
          <span class="avatar-circle" aria-hidden="true" style="flex-shrink:0">${escapeHtml(getInitials(c.name || 'Reader'))}</span>
          <div style="min-width:0;flex:1">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <strong style="font-size:.92rem;overflow-wrap:anywhere">${escapeHtml(c.name || 'Reader')}</strong>
              ${c.demo ? demoBadge : '<span style="font-size:.72rem;color:var(--text-muted)">on this device</span>'}
              <span style="margin-left:auto;font-size:.76rem;color:var(--text-muted)">${escapeHtml(fmtDate(c.createdAt))}</span>
            </div>
            <p style="margin:4px 0 0;color:var(--text-secondary);font-size:.9rem;line-height:1.65;overflow-wrap:anywhere">${escapeHtml(c.body)}</p>
            ${isOwnComment(c, user) ? `<button type="button" class="btn-glass lv-cm-del" data-del-comment="${escapeHtml(c.id)}"
              aria-label="Delete your comment">Delete my comment</button>` : ''}
          </div>
        </article>`).join('')}
      </div>
      ${comments.length > 5 ? `<button type="button" class="btn-glass" id="lv-cm-toggle" style="margin-top:12px;min-height:40px">
        ${showAll ? 'Show fewer comments' : `Show all ${comments.length} comments`}</button>` : ''}`
      : '<p style="margin:0;color:var(--text-secondary);font-size:.9rem">No comments yet — be the first to share your thoughts below.</p>';
    section.querySelector('#lv-cm-toggle')?.addEventListener('click', () => { showAll = !showAll; draw(); });
    section.querySelectorAll('[data-del-comment]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (deleteOwnComment(thread, btn.dataset.delComment, user)) {
          showToast('Your comment was deleted');
          draw();
        } else showToast('Could not delete that comment');
      });
    });
  };

  section.querySelector('#lv-cm-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const err = section.querySelector('#lv-cm-error');
    err.style.display = 'none';
    try {
      addComment({
        type, targetId, title, href,
        body: section.querySelector('#lv-cm-body').value,
        name: section.querySelector('#lv-cm-name')?.value || '',
        user
      });
      showAll = true;
      section.querySelector('#lv-cm-body').value = '';
      draw();
      showToast('Thanks — your comment is posted on this device');
    } catch (ex) {
      err.textContent = ex?.message || 'Could not post your comment.';
      err.style.display = 'block';
    }
  });

  draw();
}

/* ------------------------------------------------------------------ */
/* Admin moderation tab                                                */
/* ------------------------------------------------------------------ */

/**
 * Admin Comments tab body: every comment moderatable on this device
 * (reader comments + demo comments of opened threads), with
 * hide / unhide / delete. Pair with bindAdminCommentsTab().
 */
export function adminCommentsTabHtml() {
  const rows = listAllCommentsForAdmin();
  const hidden = rows.filter((c) => c.status === 'hidden').length;
  const local = rows.filter((c) => !c.demo).length;
  const rowHtml = (c) => {
    const where = c.threadTitle || c.targetId || c.thread;
    const whereHtml = c.threadHref
      ? `<a href="${escapeHtml(c.threadHref)}" data-nav style="color:var(--brand-gold)">${escapeHtml(where)}</a>`
      : escapeHtml(where);
    return `
    <div style="display:flex;gap:12px;padding:14px 0;border-top:1px solid var(--divider-subtle,var(--card-border));${c.status === 'hidden' ? 'opacity:.62' : ''}">
      <span class="avatar-circle" aria-hidden="true" style="flex-shrink:0">${escapeHtml(getInitials(c.name || 'Reader'))}</span>
      <div style="min-width:0;flex:1">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <strong style="font-size:.92rem;overflow-wrap:anywhere">${escapeHtml(c.name || 'Reader')}</strong>
          ${c.demo ? demoBadge : '<span style="font-size:.72rem;color:var(--text-muted)">reader · this device</span>'}
          ${c.status === 'hidden' ? '<span style="font-size:.62rem;font-weight:800;letter-spacing:.08em;padding:2px 7px;border-radius:999px;color:var(--brand-crimson,#b3261e);border:1px solid var(--brand-crimson,#b3261e)">HIDDEN</span>' : ''}
          <span style="margin-left:auto;font-size:.76rem;color:var(--text-muted)">${escapeHtml(fmtDate(c.createdAt))}</span>
        </div>
        <p style="margin:4px 0 0;color:var(--text-secondary);font-size:.9rem;line-height:1.6;overflow-wrap:anywhere">${escapeHtml(c.body)}</p>
        <p style="margin:6px 0 0;font-size:.78rem;color:var(--text-muted)">
          ${c.type === 'blog' ? 'Blog' : 'Item'} · ${whereHtml}
        </p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
          ${c.status === 'hidden'
            ? `<button type="button" class="btn-glass" data-cm-mod="unhide" data-cm-thread="${escapeHtml(c.thread)}" data-cm-id="${escapeHtml(c.id)}" style="min-height:36px;padding:0 14px;font-size:.82rem">Unhide</button>`
            : `<button type="button" class="btn-glass" data-cm-mod="hide" data-cm-thread="${escapeHtml(c.thread)}" data-cm-id="${escapeHtml(c.id)}" style="min-height:36px;padding:0 14px;font-size:.82rem">Hide</button>`}
          <button type="button" class="btn-glass" data-cm-mod="delete" data-cm-thread="${escapeHtml(c.thread)}" data-cm-id="${escapeHtml(c.id)}"
            style="min-height:36px;padding:0 14px;font-size:.82rem;color:var(--brand-crimson,#b3261e)">Delete</button>
        </div>
      </div>
    </div>`;
  };
  return `
  <section class="adm-card">
    <h2><span class="ic">${icon('quote', 19)}</span>Comment moderation</h2>
    <p class="sub">Reader comments from blog posts and item pages on this device, plus the
      clearly-labelled demo comments of pages opened here. Hide keeps a comment stored but
      invisible to readers; delete removes it. When Firebase is connected this tab moderates
      the live <b>comments</b> collection instead.</p>
    <p class="sub" style="margin-top:6px"><b>${rows.length}</b> comment${rows.length === 1 ? '' : 's'} ·
      <b>${local}</b> from readers on this device · <b>${rows.length - local}</b> demo ·
      <b>${hidden}</b> hidden</p>
    ${rows.length
      ? `<div style="margin-top:8px">${rows.map(rowHtml).join('')}</div>`
      : `<div class="dash-empty" style="margin-top:14px">No comments to moderate yet on this device.
          Open a <a href="/blog" data-nav style="color:var(--brand-gold);font-weight:700">blog post</a>
          or any book/film page — its comments (and demo samples) will appear here for moderation.</div>`}
  </section>`;
}

/**
 * Bind hide/unhide/delete in the admin tab. `confirmBox(title, body,
 * label)` is the admin page's confirm dialog (optional — falls back to
 * window.confirm); `rerender()` repaints the panel after a change.
 */
export function bindAdminCommentsTab(panel, { confirmBox = null, rerender = null } = {}) {
  if (!panel) return;
  panel.querySelectorAll('[data-cm-mod]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const action = btn.dataset.cmMod;
      if (action === 'delete') {
        const ok = confirmBox
          ? await confirmBox('Delete this comment?', 'The comment is removed permanently from this device. Readers will no longer see it.', 'Delete')
          : window.confirm('Delete this comment permanently?');
        if (!ok) return;
      }
      if (moderateComment(btn.dataset.cmThread, btn.dataset.cmId, action)) {
        showToast(action === 'hide' ? 'Comment hidden from readers'
          : action === 'unhide' ? 'Comment is visible again' : 'Comment deleted');
        rerender?.();
      } else showToast('Could not moderate that comment');
    });
  });
}
