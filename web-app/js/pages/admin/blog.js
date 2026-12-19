/**
 * Admin tab: blog — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 */
import { esc, icon, idOf, fmtDate, slugify } from './shared.js';
import { showToast } from '../../components/ui.js?v=20261219i';
import { listPosts, savePost, deletePost } from '../../services/dataService.js?v=20261219i';

function postForm(state, p = {}) {
  const editing = !!state.editingPostId;
  return `<form class="adm-form" id="adm-post-form">
    <div class="adm-field"><label for="bf-title">Title *</label>
      <input id="bf-title" required maxlength="160" placeholder="e.g. 10 public-domain classics to read free"
        value="${esc(p.title || '')}" /></div>
    <div class="adm-field"><label for="bf-slug">Slug (URL)</label>
      <input id="bf-slug" maxlength="90" placeholder="auto from title if left empty" value="${esc(p.slug || '')}" /></div>
    <div class="adm-field"><label for="bf-tag">Tag / category</label>
      <input id="bf-tag" maxlength="50" placeholder="e.g. Guides, News, Reading list" value="${esc(p.tag || '')}" /></div>
    <div class="adm-field"><label for="bf-excerpt">Excerpt</label>
      <input id="bf-excerpt" maxlength="240" placeholder="One-line summary for cards &amp; search"
        value="${esc(p.excerpt || '')}" /></div>
    <div class="adm-field full"><label for="bf-body">Body</label>
      <textarea id="bf-body" style="min-height:170px" placeholder="Write the post… blank line = new paragraph.">${esc(p.body ?? p.content ?? '')}</textarea></div>
    <div class="adm-form-actions full">
      <button type="submit" class="adm-btn gold">${editing ? 'Save changes' : 'Publish post'}</button>
      ${editing ? '<button type="button" class="adm-btn" id="bf-cancel">Cancel editing</button>' : ''}
    </div></form>`;
}

export function view(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  const editing = state.posts.find((p) => idOf(p) === state.editingPostId) || {};
  const list = state.posts.length ? `<div class="adm-table-wrap"><table class="adm-table">
    <thead><tr><th>Post</th><th>Tag</th><th>Date</th><th>Actions</th></tr></thead>
    <tbody>${state.posts.map((p) => `<tr>
      <td data-label="Post"><span class="cell"><b>${esc(p.title || 'Untitled')}</b>
        <br/>/${esc(p.slug || slugify(p.title))}${p.excerpt ? `<br/>${esc(String(p.excerpt).slice(0, 110))}` : ''}</span></td>
      <td data-label="Tag"><span class="cell">${esc(p.tag || '—')}</span></td>
      <td data-label="Date"><span class="cell">${fmtDate(p.createdAt ?? p.date)}</span></td>
      <td data-label="Actions"><span class="cell">
        <button type="button" class="adm-mini" data-post-edit="${esc(idOf(p))}">Edit</button>
        <button type="button" class="adm-mini danger" data-post-del="${esc(idOf(p))}">Delete</button>
      </span></td></tr>`).join('')}</tbody></table></div>`
    : `<div class="adm-empty"><b>No blog posts yet.</b><br/>Write your first post with the form above —
       good posts bring search traffic to the library.</div>`;
  return `${demoBanner()}${errorBanner()}
  <section class="adm-card"><h2><span class="ic">${icon('books', 19)}</span>
    ${state.editingPostId ? 'Edit blog post' : 'Write a blog post'}</h2>
    <p class="sub">Posts appear on the public blog. Slug becomes the post URL.</p>
    ${postForm(state, editing)}</section>
  <section class="adm-card"><h2><span class="ic">${icon('files', 19)}</span>All posts
    <span class="adm-pill">${state.posts.length}</span></h2>${list}</section>`;
}

export function bind(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  /* Blog */
  panel.querySelector('#adm-post-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = panel.querySelector('#bf-title').value.trim();
    if (!title) { showToast('Post title is required.'); return; }
    const slug = slugify(panel.querySelector('#bf-slug').value) || slugify(title);
    const body = panel.querySelector('#bf-body').value.trim();
    const btn = e.target.querySelector('[type="submit"]'); btn.disabled = true;
    try {
      await savePost({
        ...(state.editingPostId ? { id: state.editingPostId } : {}),
        title, slug, body, content: body,
        tag: panel.querySelector('#bf-tag').value.trim(),
        excerpt: panel.querySelector('#bf-excerpt').value.trim()
      });
      showToast(state.editingPostId ? 'Blog post updated' : 'Blog post published');
      state.editingPostId = '';
      await refreshList('posts', listPosts);
    } catch (err) { showToast(err?.message || 'Could not save this post.'); }
    if (alive()) renderPanel();
  });
  panel.querySelector('#bf-cancel')?.addEventListener('click', () => {
    state.editingPostId = ''; renderPanel();
  });
  panel.querySelectorAll('[data-post-edit]').forEach((btn) =>
    btn.addEventListener('click', () => {
      state.editingPostId = btn.dataset.postEdit; renderPanel();
      panel.querySelector('#bf-title')?.focus();
      panel.scrollIntoView({ block: 'start' });
    }));
  panel.querySelectorAll('[data-post-del]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const id = btn.dataset.postDel;
      const p = state.posts.find((x) => idOf(x) === id);
      if (!await confirmBox('Delete this blog post?',
        `“${p?.title || 'This post'}” will be removed from the blog. This cannot be undone.`)) return;
      btn.disabled = true;
      try {
        await deletePost(id);
        if (state.editingPostId === id) state.editingPostId = '';
        showToast('Blog post deleted');
        await refreshList('posts', listPosts);
      } catch (err) { showToast(err?.message || 'Could not delete this post.'); }
      if (alive()) renderPanel();
    }));
}
