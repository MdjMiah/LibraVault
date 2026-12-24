/**
 * Playlists / Collections (/collections, /collection/:id).
 *
 * Named shelves mixing books, audiobooks, films and images.
 * Local/demo data (collectionService): shelves live in this browser;
 * a PUBLIC shelf's share link encodes the whole shelf in `?d=`, so
 * it opens on any device. Private shelves have no share link.
 *
 * Clean-slug routing (slug.js): the shelf id is the canonical slug
 * segment — generated ids (c-…) are already clean and kept exact;
 * a legacy id keeps its exact canonical form (lowercased, '_'
 * included, per slug.js collection rule). Links/share URLs carry
 * taxonomySlug('collection', id) as-is, an old non-canonical
 * segment replaceState-redirects to it (?d= preserved), and a
 * slug segment resolves back to the local shelf by slug match.
 * The shelf NAME is display text, never the lookup key.
 */
import { escapeHtml, icon } from '../utils/format.js?v=20261224a';
import { updatePageSeo } from '../utils/seo.js?v=20261224a';
import { renderMediaCard, bindImageFallbacks, showToast } from '../components/ui.js?v=20261224a';
import {
  listCollections, getCollection, createCollection, updateCollection,
  deleteCollection, removeItemFromCollection, decodeCollectionShare,
  collectionShareUrl, importSharedCollection
} from '../services/collectionService.js?v=20261224a';
import { isFinished, toggleFinished } from '../services/goalService.js?v=20261224a';
import {
  injectCollectionWidgetCss, enhanceCardCollectionButtons
} from '../components/collectionWidgets.js?v=20261224a';
import { taxonomySlug, isCleanSlug } from '../services/slug.js?v=20261224a';
import { replaceUrlPath } from './taxonomyPage.js?v=20261224a';

/** Canonical URL segment for a shelf id (exact if already clean). */
const collectionSlug = (id) => {
  const raw = String(id || '').trim();
  if (isCleanSlug(raw)) return raw;
  return taxonomySlug('collection', raw) || encodeURIComponent(raw);
};
const collectionPath = (id) => `/collection/${collectionSlug(id)}`;
/** Share URL with its path segment canonicalised (?d= untouched). */
const cleanShareUrl = (url, id) => (url
  ? String(url).replace(/\/collection\/[^/?#]+/, collectionPath(id))
  : url);

const PAGE_CSS = `
.lvc-hero{padding:26px 4px 6px}
.lvc-hero .eyebrow{color:var(--brand-gold);letter-spacing:.18em;text-transform:uppercase;font-size:.72rem;font-weight:700}
.lvc-hero h1{font-size:clamp(1.7rem,4.5vw,2.5rem);margin:10px 0 8px;color:var(--text-primary);overflow-wrap:anywhere}
.lvc-hero p{color:var(--text-secondary);max-width:680px;margin:0;line-height:1.65}
.lvc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:16px;margin-top:20px}
.lvc-card{border-radius:20px;border:1px solid var(--card-border);overflow:hidden;display:flex;flex-direction:column;
  background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow)}
.lvc-collage{display:grid;grid-template-columns:repeat(4,1fr);grid-auto-rows:1fr;aspect-ratio:16/7;background:linear-gradient(160deg,var(--bg-surface-high),var(--bg-surface-low))}
.lvc-collage img{width:100%;height:100%;min-height:0;object-fit:cover;object-position:center;display:block}
.lvc-collage .ph{display:flex;align-items:center;justify-content:center;min-height:0;color:var(--text-muted);font-size:1.4rem}
.lvc-card-body{padding:16px;display:flex;flex-direction:column;gap:8px;flex:1}
.lvc-card-body h2{margin:0;font-size:1.12rem;color:var(--text-primary);overflow-wrap:anywhere}
.lvc-card-body h2 a{color:inherit;text-decoration:none}
.lvc-card-body h2 a:hover{color:var(--brand-gold)}
.lvc-desc{color:var(--text-secondary);font-size:.9rem;line-height:1.55;margin:0;overflow-wrap:anywhere}
.lvc-meta{display:flex;gap:8px;flex-wrap:wrap;align-items:center;color:var(--text-muted);font-size:.82rem}
.lvc-badge{display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:999px;font-size:.68rem;
  font-weight:800;letter-spacing:.07em;text-transform:uppercase;border:1px solid var(--card-border);color:var(--text-muted)}
.lvc-badge.pub{border-color:var(--brand-gold-border);background:var(--brand-gold-soft);color:var(--brand-gold)}
.lvc-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;padding-top:8px}
.lvc-mini{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 14px;border-radius:999px;
  border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-primary);
  font-weight:700;font-size:.85rem;cursor:pointer;text-decoration:none}
.lvc-mini:hover{border-color:var(--brand-gold-border);color:var(--brand-gold)}
.lvc-mini.danger:hover{border-color:#e0655a;color:#e0655a}
.lvc-form{display:grid;gap:10px}
.lvc-form .row{display:flex;gap:9px;flex-wrap:wrap}
.lvc-check{display:inline-flex;align-items:center;gap:8px;color:var(--text-secondary);font-size:.92rem;cursor:pointer;min-height:44px}
.lvc-check input{width:20px;height:20px;accent-color:var(--brand-gold)}
.lvc-switch{display:inline-flex;align-items:center;gap:10px;cursor:pointer;color:var(--text-primary);font-weight:700;min-height:44px}
.lvc-switch input{width:22px;height:22px;accent-color:var(--brand-gold)}
.lvc-share{display:flex;gap:9px;flex-wrap:wrap;margin-top:12px}
.lvc-empty{text-align:center;padding:44px 20px;border-radius:20px;border:1px dashed var(--card-border);margin-top:20px}
.lvc-empty h2{margin:0 0 8px;color:var(--text-primary)}
.lvc-empty p{color:var(--text-secondary);line-height:1.65;max-width:520px;margin:0 auto 18px}
.lvc-item-wrap{display:flex;flex-direction:column;gap:8px;min-width:0}
.lvc-item-actions{display:flex;gap:8px;flex-wrap:wrap}
.lvc-banner{margin-top:18px;padding:14px 16px;border-radius:14px;border:1px solid var(--brand-gold-border);
  background:var(--brand-gold-soft);color:var(--text-secondary);font-size:.9rem;line-height:1.65}
.lvc-banner b{color:var(--brand-gold)}
details.lvc-edit{margin-top:4px}
details.lvc-edit summary{cursor:pointer;color:var(--text-muted);font-size:.85rem;font-weight:700;min-height:32px}
`;

async function copyText(text, okMsg) {
  try { await navigator.clipboard.writeText(text); showToast(okMsg); return true; }
  catch {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    showToast(ok ? okMsg : `Copy this link: ${text}`);
    return ok;
  }
}

const collageHtml = (col) => {
  const thumbs = col.items.slice(0, 4);
  const cells = thumbs.map((it) =>
    `<img src="${escapeHtml(it.thumbnail)}" alt="" width="80" height="140" loading="lazy" decoding="async" onerror="this.style.visibility='hidden'" style="object-fit:${['texts','image'].includes(String(it.mediatype || '').toLowerCase()) ? 'contain' : 'cover'}" />`);
  while (cells.length < 4) cells.push('<span class="ph" aria-hidden="true">♪</span>');
  return `<div class="lvc-collage" aria-hidden="true">${cells.join('')}</div>`;
};

const badgeHtml = (col) => col.public
  ? `<span class="lvc-badge pub">${icon('share', 11)} Public</span>`
  : `<span class="lvc-badge">${icon('lock', 11)} Private</span>`;

const fmtDay = (ts) => new Date(ts).toLocaleDateString(
  undefined, { month: 'short', day: 'numeric', year: 'numeric' });

/* ---------------- /collections ---------------- */

export function renderCollectionsPage({ root, navigate }) {
  injectCollectionWidgetCss();
  updatePageSeo({
    title: 'My Collections | LibraVault',
    description: 'Your LibraVault playlists — named shelves of books, audiobooks and films, with public share links.',
    canonicalPath: '/collections'
  });

  const render = () => {
    const cols = listCollections();
    root.innerHTML = `
    <style>${PAGE_CSS}</style>
    <section class="lvc-hero">
      <div class="eyebrow">Playlists</div>
      <h1>My Collections</h1>
      <p>Build named shelves — “Weekend Reads”, “Study List”, “Film Nights” — mixing books,
        audiobooks, films and images. Add items from any item page or the ＋ button on a card.
        Make a collection <b>public</b> to get a share link that opens anywhere.</p>
    </section>

    <section class="surface-card" style="margin-top:20px">
      <h3>Create a collection</h3>
      <form class="lvc-form" data-lvc-create>
        <div class="row">
          <input class="lvcol-input" name="name" maxlength="80" required
            placeholder="Collection name — e.g. Weekend Reads" aria-label="Collection name" />
          <button type="submit" class="btn-gold" style="min-height:48px">Create collection</button>
        </div>
        <div class="row">
          <input class="lvcol-input" name="description" maxlength="240"
            placeholder="Short description (optional)" aria-label="Collection description" />
          <label class="lvc-check"><input type="checkbox" name="isPublic" /> Public — anyone with the share link can view</label>
        </div>
      </form>
    </section>

    ${cols.length ? `
    <div class="lvc-grid">${cols.map((col) => `
      <article class="lvc-card">
        <a href="${collectionPath(col.id)}" data-nav aria-label="Open ${escapeHtml(col.name)}">${collageHtml(col)}</a>
        <div class="lvc-card-body">
          <h2><a href="${collectionPath(col.id)}" data-nav>${escapeHtml(col.name)}</a></h2>
          ${col.description ? `<p class="lvc-desc">${escapeHtml(col.description)}</p>` : ''}
          <div class="lvc-meta">${badgeHtml(col)}
            <span>${col.items.length} item${col.items.length === 1 ? '' : 's'}</span>
            <span>Updated ${fmtDay(col.updatedAt)}</span></div>
          <div class="lvc-actions">
            <a class="lvc-mini" href="${collectionPath(col.id)}" data-nav>${icon('files', 15)} Open</a>
            <button type="button" class="lvc-mini" data-lvc-share="${escapeHtml(col.id)}">${icon('share', 15)} Share</button>
            <button type="button" class="lvc-mini" data-lvc-toggle="${escapeHtml(col.id)}">
              ${col.public ? 'Make private' : 'Make public'}</button>
            <button type="button" class="lvc-mini danger" data-lvc-delete="${escapeHtml(col.id)}">Delete</button>
          </div>
          <details class="lvc-edit">
            <summary>Rename / edit</summary>
            <form class="lvc-form" data-lvc-edit="${escapeHtml(col.id)}" style="margin-top:10px">
              <input class="lvcol-input" name="name" maxlength="80" required value="${escapeHtml(col.name)}" aria-label="Collection name" />
              <input class="lvcol-input" name="description" maxlength="240" value="${escapeHtml(col.description)}"
                placeholder="Short description (optional)" aria-label="Collection description" />
              <div><button type="submit" class="btn-gold" style="min-height:44px">Save changes</button></div>
            </form>
          </details>
        </div>
      </article>`).join('')}
    </div>` : `
    <div class="lvc-empty">
      <h2>No collections yet</h2>
      <p>Create your first shelf above, then add books, audiobooks or films from their
        pages — or tap the ＋ button on any card while browsing.</p>
      <a class="btn-gold" href="/books" data-nav style="min-height:48px;display:inline-flex;align-items:center;padding:0 24px;text-decoration:none">Explore books</a>
      <a class="btn-glass" href="/search" data-nav style="min-height:48px;display:inline-flex;align-items:center;padding:0 22px;text-decoration:none;margin-left:8px">Search the archive</a>
    </div>`}
    <p class="lvcol-note" style="margin-top:18px">Collections are stored in this browser (demo/local).
      A public share link carries the shelf inside the link itself, so it works on any device.</p>`;

    root.querySelector('[data-lvc-create]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      try {
        const col = createCollection({
          name: fd.get('name'), description: fd.get('description'),
          isPublic: fd.get('isPublic') === 'on'
        });
        showToast(`Collection “${col.name}” created`);
        navigate(collectionPath(col.id));
      } catch (err) { showToast(err?.message || 'Could not create collection'); }
    });
    root.querySelectorAll('[data-lvc-share]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const col = getCollection(btn.dataset.lvcShare);
        const url = col && cleanShareUrl(collectionShareUrl(col), col.id);
        if (url) copyText(url, 'Share link copied — anyone with it can view this collection');
        else showToast('This collection is private — make it public to get a share link');
      }));
    root.querySelectorAll('[data-lvc-toggle]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const col = getCollection(btn.dataset.lvcToggle);
        if (!col) return;
        updateCollection(col.id, { isPublic: !col.public });
        showToast(col.public ? 'Collection is now private' : 'Collection is now public — share link ready');
        render();
      }));
    root.querySelectorAll('[data-lvc-delete]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const col = getCollection(btn.dataset.lvcDelete);
        if (!col) return;
        if (!window.confirm(`Delete “${col.name}”? The items themselves stay in the archive.`)) return;
        deleteCollection(col.id);
        showToast('Collection deleted');
        render();
      }));
    root.querySelectorAll('[data-lvc-edit]').forEach((form) =>
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        try {
          updateCollection(form.dataset.lvcEdit, {
            name: fd.get('name'), description: fd.get('description')
          });
          showToast('Collection updated');
          render();
        } catch (err) { showToast(err?.message || 'Could not update collection'); }
      }));
  };
  render();
}

/* ---------------- /collection/:id ---------------- */

export function renderCollectionPage({ root, params, query, navigate }) {
  injectCollectionWidgetCss();
  const rawId = String(params.id || '').trim();
  const local = getCollection(rawId) ||
    listCollections().find((c) => collectionSlug(c.id) === rawId ||
      collectionSlug(c.id) === taxonomySlug('collection', rawId)) || null;
  const shared = query.get('d') ? decodeCollectionShare(query.get('d'), rawId) : null;
  // Owner opening their own shelf sees the live local copy; a visitor
  // (or another device) sees the shelf carried inside the share link.
  const col = local || shared;
  const isOwner = Boolean(local);

  if (!col) {
    updatePageSeo({ title: 'Collection not found | LibraVault' });
    root.innerHTML = `
    <style>${PAGE_CSS}</style>
    <div class="lvc-empty" style="margin-top:40px">
      <h2>This collection isn't here</h2>
      <p>It may be private, deleted, or the share link may be incomplete — a public
        share link carries the whole shelf, so please use the full link you were sent.</p>
      <a class="btn-gold" href="/collections" data-nav style="min-height:48px;display:inline-flex;align-items:center;padding:0 24px;text-decoration:none">My collections</a>
      <a class="btn-glass" href="/" data-nav style="min-height:48px;display:inline-flex;align-items:center;padding:0 22px;text-decoration:none;margin-left:8px">Explore LibraVault</a>
    </div>`;
    return;
  }

  const canonicalPath = collectionPath(col.id);
  // Old non-canonical segment -> canonical slug, client replace,
  // share payload (?d=) preserved by replaceUrlPath.
  if (rawId && rawId !== collectionSlug(col.id)) replaceUrlPath(canonicalPath);
  updatePageSeo({
    title: `${col.name} — Collection | LibraVault`,
    description: col.description ||
      `${col.name}: ${col.items.length} books, audiobooks and films collected on LibraVault.`,
    canonicalPath
  });

  const render = () => {
    const current = isOwner ? (getCollection(col.id) || col) : col;
    const shareUrl = isOwner
      ? cleanShareUrl(collectionShareUrl(current), current.id)
      : cleanShareUrl(window.location.href, current.id);
    root.innerHTML = `
    <style>${PAGE_CSS}</style>
    <section class="lvc-hero">
      <div class="eyebrow">${isOwner ? 'My collection' : 'Shared collection'}</div>
      <h1>${escapeHtml(current.name)}</h1>
      ${current.description ? `<p>${escapeHtml(current.description)}</p>` : ''}
      <div class="lvc-meta" style="margin-top:12px">${badgeHtml(current)}
        <span>${current.items.length} item${current.items.length === 1 ? '' : 's'}</span>
        <a href="/collections" data-nav style="color:var(--brand-gold);font-weight:700">All my collections</a></div>
    </section>

    ${!isOwner ? `
    <div class="lvc-banner">Someone shared this shelf with you. Browse it freely, or
      <b>save your own copy</b> to keep editing it on this device.
      <div class="lvc-actions"><button type="button" class="lvc-mini" data-lvc-import>
        ${icon('bookmark', 15)} Save a copy to my collections</button></div>
    </div>` : `
    <section class="surface-card" style="margin-top:18px">
      <label class="lvc-switch">
        <input type="checkbox" data-lvc-public ${current.public ? 'checked' : ''} />
        Public collection ${current.public ? '— anyone with the share link can view it' : '— only you, on this device'}
      </label>
      ${shareUrl ? `
      <div class="lvc-share">
        <input class="lvcol-input" readonly value="${escapeHtml(shareUrl)}" aria-label="Share link" data-lvc-share-input />
        <button type="button" class="btn-gold" data-lvc-copy style="min-height:48px">${icon('copy', 16)} Copy share link</button>
      </div>
      <p class="lvcol-note">The link carries the shelf inside it, so it opens on any device.
        Re-copy it after adding or removing items.</p>`
      : '<p class="lvcol-note">Switch Public on to get a share link for this collection.</p>'}
      <details class="lvc-edit" style="margin-top:14px">
        <summary>Rename / edit / delete</summary>
        <form class="lvc-form" data-lvc-edit style="margin-top:10px">
          <input class="lvcol-input" name="name" maxlength="80" required value="${escapeHtml(current.name)}" aria-label="Collection name" />
          <input class="lvcol-input" name="description" maxlength="240" value="${escapeHtml(current.description)}"
            placeholder="Short description (optional)" aria-label="Collection description" />
          <div class="row">
            <button type="submit" class="btn-gold" style="min-height:44px">Save changes</button>
            <button type="button" class="lvc-mini danger" data-lvc-delete>Delete collection</button>
          </div>
        </form>
      </details>
    </section>`}

    ${current.items.length ? `
    <div class="media-grid" style="margin-top:22px">${current.items.map((item) => `
      <div class="lvc-item-wrap">
        ${renderMediaCard(item)}
        <div class="lvc-item-actions">
          ${['texts', 'audio', 'etree'].includes(item.mediatype) ? `
          <button type="button" class="lvc-mini" data-lvc-finish="${escapeHtml(item.identifier)}"
            aria-pressed="${isFinished(item.identifier)}">
            ${icon('check', 14)} ${isFinished(item.identifier) ? 'Finished ✓' : 'Mark finished'}</button>` : ''}
          ${isOwner ? `<button type="button" class="lvc-mini danger"
            data-lvc-remove="${escapeHtml(item.identifier)}">Remove</button>` : ''}
        </div>
      </div>`).join('')}
    </div>` : `
    <div class="lvc-empty">
      <h2>This shelf is empty</h2>
      <p>Add books, audiobooks or films from their pages with “Add to collection”,
        or tap the ＋ button on any card while browsing.</p>
      <a class="btn-gold" href="/books" data-nav style="min-height:48px;display:inline-flex;align-items:center;padding:0 24px;text-decoration:none">Explore books</a>
      <a class="btn-glass" href="/video" data-nav style="min-height:48px;display:inline-flex;align-items:center;padding:0 22px;text-decoration:none;margin-left:8px">Explore cinema</a>
    </div>`}`;

    bindImageFallbacks(root);
    enhanceCardCollectionButtons(root);

    root.querySelector('[data-lvc-public]')?.addEventListener('change', (e) => {
      updateCollection(current.id, { isPublic: e.target.checked });
      showToast(e.target.checked
        ? 'Collection is public — share link ready below'
        : 'Collection is private — share link switched off');
      render();
    });
    root.querySelector('[data-lvc-copy]')?.addEventListener('click', () =>
      copyText(shareUrl, 'Share link copied'));
    root.querySelector('[data-lvc-share-input]')?.addEventListener('click', (e) =>
      e.currentTarget.select());
    root.querySelector('[data-lvc-import]')?.addEventListener('click', () => {
      const saved = importSharedCollection(current);
      if (saved) {
        showToast(`Saved “${saved.name}” to your collections`);
        navigate(collectionPath(saved.id));
      } else showToast('Could not save this collection');
    });
    root.querySelector('[data-lvc-edit]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      try {
        updateCollection(current.id, { name: fd.get('name'), description: fd.get('description') });
        showToast('Collection updated');
        render();
      } catch (err) { showToast(err?.message || 'Could not update collection'); }
    });
    root.querySelector('[data-lvc-delete]')?.addEventListener('click', () => {
      if (!window.confirm(`Delete “${current.name}”? The items themselves stay in the archive.`)) return;
      deleteCollection(current.id);
      showToast('Collection deleted');
      navigate('/collections');
    });
    root.querySelectorAll('[data-lvc-remove]').forEach((btn) =>
      btn.addEventListener('click', () => {
        removeItemFromCollection(current.id, btn.dataset.lvcRemove);
        showToast('Removed from collection');
        render();
      }));
    root.querySelectorAll('[data-lvc-finish]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const item = current.items.find((it) => it.identifier === btn.dataset.lvcFinish);
        if (!item) return;
        showToast(toggleFinished(item) ? 'Marked finished 🎉' : 'Moved back to unfinished');
        render();
      }));
  };
  render();
}
