/**
 * Admin tab: blog — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 *
 * Responsive notes (scoped .lv-b styles below, shell CSS untouched):
 * mobile list cards read left-aligned (title/slug/excerpt), the date
 * never wraps, inputs are 16px so iOS does not auto-zoom on focus,
 * every tap target is at least 44px, and the slug field shows a live
 * /blog/<slug> preview so the URL is never a surprise.
 */
import { esc, icon, idOf, fmtDate, slugify } from './shared.js?v=20261219r';
import { showToast } from '../../components/ui.js?v=20261219r';
import { listPosts, savePost, deletePost } from '../../services/dataService.js?v=20261219r';

const STYLE = `<style>
.lv-b .adm-card{scroll-margin-top:96px}
.lv-b .adm-mini{min-height:44px}
.lv-b .adm-table td.lv-b-date,.lv-b .adm-table td.lv-b-date .cell{white-space:nowrap;overflow-wrap:normal}
.lv-b .lv-b-slug{color:var(--brand-gold);overflow-wrap:anywhere}
.lv-b .lv-count{text-align:right;font-variant-numeric:tabular-nums}
.lv-b #bf-slug-preview{overflow-wrap:anywhere}
@media (max-width:719px){
  .lv-b .adm-field input,.lv-b .adm-field select,.lv-b .adm-field textarea{font-size:16px;min-height:48px}
  .lv-b .adm-form-actions .adm-btn{flex:1 1 150px;min-height:48px}
  .lv-b .adm-table td:first-child{flex-direction:column;align-items:flex-start;gap:5px;text-align:left}
  .lv-b .adm-table td:first-child .cell{overflow-wrap:anywhere;line-height:1.55}
  .lv-b .adm-table td.lv-b-actions::before{display:none}
  .lv-b .adm-table td.lv-b-actions .cell{display:flex;flex-wrap:wrap;gap:8px;width:100%}
  .lv-b .adm-table td.lv-b-actions .adm-mini{flex:1 1 0;margin:0}
}
</style>`;

function postForm(state, p = {}) {
  const editing = !!state.editingPostId;
  return `<form class="adm-form" id="adm-post-form">
    <div class="adm-field"><label for="bf-title">Title *</label>
      <input id="bf-title" required maxlength="160" autocomplete="off" enterkeyhint="next"
        placeholder="e.g. 10 public-domain classics to read free" value="${esc(p.title || '')}" />
      <div class="hint lv-count" data-count-for="bf-title"></div></div>
    <div class="adm-field"><label for="bf-slug">Slug (URL)</label>
      <input id="bf-slug" maxlength="90" autocomplete="off" autocapitalize="none"
        autocorrect="off" spellcheck="false" inputmode="url" enterkeyhint="next"
        placeholder="auto from title if left empty" value="${esc(p.slug || '')}" />
      <div class="hint" id="bf-slug-preview"></div></div>
    <div class="adm-field"><label for="bf-tag">Tag / category</label>
      <input id="bf-tag" maxlength="50" autocomplete="off" enterkeyhint="next"
        placeholder="e.g. Guides, News, Reading list" value="${esc(p.tag || '')}" /></div>
    <div class="adm-field"><label for="bf-excerpt">Excerpt</label>
      <textarea id="bf-excerpt" rows="2" maxlength="240"
        placeholder="One-line summary for cards &amp; search">${esc(p.excerpt || '')}</textarea>
      <div class="hint lv-count" data-count-for="bf-excerpt"></div></div>
    <div class="adm-field full"><label for="bf-body">Body</label>
      <textarea id="bf-body" style="min-height:170px" placeholder="Write the post… blank line = new paragraph.">${esc(p.body ?? p.content ?? '')}</textarea>
      <div class="hint lv-count" id="bf-body-count"></div></div>
    <div class="adm-form-actions full">
      <button type="submit" class="adm-btn gold">${editing ? 'Save changes' : 'Publish post'}</button>
      ${editing ? '<button type="button" class="adm-btn" id="bf-cancel">Cancel editing</button>' : ''}
    </div></form>`;
}

export function view(ctx) {
  const { state, demoBanner, errorBanner } = ctx;
  const editing = state.posts.find((p) => idOf(p) === state.editingPostId) || {};
  const list = state.posts.length ? `<div class="adm-table-wrap"><table class="adm-table">
    <thead><tr><th>Post</th><th>Tag</th><th>Date</th><th>Actions</th></tr></thead>
    <tbody>${state.posts.map((p) => {
      const slug = p.slug || slugify(p.title);
      return `<tr>
      <td data-label="Post"><span class="cell"><b>${esc(p.title || 'Untitled')}</b>
        <br/><span class="lv-b-slug">/${esc(slug)}</span>${p.excerpt ? `<br/>${esc(String(p.excerpt).slice(0, 110))}` : ''}</span></td>
      <td data-label="Tag"><span class="cell">${esc(p.tag || '—')}</span></td>
      <td data-label="Date" class="lv-b-date"><span class="cell">${fmtDate(p.createdAt ?? p.date)}</span></td>
      <td data-label="Actions" class="lv-b-actions"><span class="cell">
        <a class="adm-mini" href="/blog/${esc(slug)}" data-nav
          aria-label="View ${esc(p.title || 'post')} on the blog">View</a>
        <button type="button" class="adm-mini" data-post-edit="${esc(idOf(p))}"
          aria-label="Edit ${esc(p.title || 'post')}">Edit</button>
        <button type="button" class="adm-mini danger" data-post-del="${esc(idOf(p))}"
          aria-label="Delete ${esc(p.title || 'post')}">Delete</button>
      </span></td></tr>`;
    }).join('')}</tbody></table></div>`
    : `<div class="adm-empty"><b>No blog posts yet.</b><br/>Write your first post with the form above —
       good posts bring search traffic to the library.<br/>
       <button type="button" class="adm-btn gold" data-focus-form>Write a post</button></div>`;
  return `${STYLE}<div class="lv-b">${demoBanner()}${errorBanner()}
  <section class="adm-card" id="lv-b-form-card"><h2><span class="ic">${icon('books', 19)}</span>
    ${state.editingPostId ? 'Edit blog post' : 'Write a blog post'}</h2>
    <p class="sub">Posts appear on the public blog. Slug becomes the post URL.</p>
    ${postForm(state, editing)}</section>
  <section class="adm-card"><h2><span class="ic">${icon('files', 19)}</span>All posts
    <span class="adm-pill">${state.posts.length}</span></h2>${list}</section></div>`;
}

export function bind(ctx) {
  const { state, panel, alive, renderPanel, confirmBox, refreshList } = ctx;

  /* Character counters (maxlength otherwise truncates silently). */
  panel.querySelectorAll('[data-count-for]').forEach((el) => {
    const input = panel.querySelector('#' + el.dataset.countFor);
    if (!input) return;
    const paint = () => {
      el.textContent = `${input.value.length} / ${input.maxLength} characters`;
    };
    input.addEventListener('input', paint);
    paint();
  });
  const bodyEl = panel.querySelector('#bf-body');
  const bodyCount = panel.querySelector('#bf-body-count');
  if (bodyEl && bodyCount) {
    const paint = () => {
      const words = bodyEl.value.trim() ? bodyEl.value.trim().split(/\s+/).length : 0;
      bodyCount.textContent = `${words} words · ${bodyEl.value.length} characters`;
    };
    bodyEl.addEventListener('input', paint);
    paint();
  }

  /* Live slug preview — the exact URL the post will get. */
  const titleEl = panel.querySelector('#bf-title');
  const slugEl = panel.querySelector('#bf-slug');
  const slugPreview = panel.querySelector('#bf-slug-preview');
  if (titleEl && slugEl && slugPreview) {
    const paint = () => {
      const slug = slugify(slugEl.value) || slugify(titleEl.value);
      slugPreview.textContent = slug
        ? `Post URL: /blog/${slug}`
        : 'Post URL: /blog/… (from the title, if slug is empty)';
    };
    titleEl.addEventListener('input', paint);
    slugEl.addEventListener('input', paint);
    paint();
  }

  const focusForm = () => {
    panel.querySelector('#lv-b-form-card')?.scrollIntoView({ block: 'start' });
    titleEl?.focus({ preventScroll: true });
  };
  panel.querySelector('[data-focus-form]')?.addEventListener('click', focusForm);

  /* Blog */
  panel.querySelector('#adm-post-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = titleEl.value.trim();
    if (!title) { showToast('Post title is required.'); titleEl.focus(); return; }
    const slug = slugify(slugEl.value) || slugify(title);
    const body = bodyEl.value.trim();
    const btn = e.target.querySelector('[type="submit"]');
    const btnText = btn.textContent;
    btn.disabled = true; btn.textContent = 'Saving…';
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
      if (alive()) renderPanel();
    } catch (err) {
      /* Keep the typed draft intact so nothing is lost on a failed save. */
      showToast(err?.message || 'Could not save this post.');
      btn.disabled = false; btn.textContent = btnText;
    }
  });
  panel.querySelector('#bf-cancel')?.addEventListener('click', () => {
    state.editingPostId = ''; renderPanel();
  });
  panel.querySelectorAll('[data-post-edit]').forEach((btn) =>
    btn.addEventListener('click', () => {
      state.editingPostId = btn.dataset.postEdit; renderPanel();
      panel.querySelector('#lv-b-form-card')?.scrollIntoView({ block: 'start' });
      panel.querySelector('#bf-title')?.focus({ preventScroll: true });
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
