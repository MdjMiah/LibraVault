/**
 * Collection + reading-goal widgets (Section B).
 *
 *  - "Add to collection" picker modal (item page + media cards)
 *  - "Mark finished" toggle button (item page)
 *  - Yearly reading-goal widget with progress ring (dashboard):
 *    set the goal, see finished books, mark library books finished
 *  - Card enhancer: a small ＋ button injected on every media card
 *
 * Data: js/services/collectionService.js + js/services/goalService.js
 * (local/demo, this browser only). Styles are scoped `.lvcol-*` /
 * `.lvgoal-*` and injected once, so no shared CSS file is touched.
 */
import { escapeHtml, icon } from '../utils/format.js?v=20261222b';
import { openModal, closeModal, showToast, getItemRoute } from './ui.js?v=20261222b';
import { libraryStore } from '../store/libraryStore.js?v=20261222b';
import {
  listCollections, createCollection, addItemToCollection,
  removeItemFromCollection, collectionsForItem
} from '../services/collectionService.js?v=20261222b';
import {
  goalProgress, setYearlyGoal, isFinished, toggleFinished,
  markFinished, unmarkFinished, GOAL_PRESETS
} from '../services/goalService.js?v=20261222b';

export const COLLECTION_WIDGET_CSS = `
.lvcol-btn{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 18px;border-radius:999px;
  border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-primary);
  font-weight:700;font-size:.9rem;cursor:pointer;text-decoration:none}
.lvcol-btn:hover{border-color:var(--brand-gold-border);color:var(--brand-gold)}
.lvcol-btn.is-on{border-color:var(--brand-gold-border);background:var(--brand-gold-soft);color:var(--brand-gold)}
/* Item-page collection actions share the hero action grid (same
   520px width / 44px height / 8px gap as the primary row and
   quick tiles in components.css) so Add to collection, Mark
   finished and My collections line up as equal compact columns.
   Narrow info column (<=559px stacked mobile, 768-899px tablet
   icon-rail): Add to collection spans the top row, the other two
   share the row below. Pill style itself is unchanged. */
.lvcol-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;width:min(520px,100%)}
.lvcol-actions:has(> :nth-child(2):last-child){grid-template-columns:repeat(2,minmax(0,1fr))}
.lvcol-actions .lvcol-btn{min-height:44px;padding:0 12px;gap:7px;justify-content:center;
  font-size:.84rem;min-width:0;white-space:nowrap}
.lvcol-actions .lvcol-btn svg{width:16px;height:16px;flex:0 0 auto}
.lvcol-btn-label{min-width:0;overflow:hidden;text-overflow:ellipsis}
@media (max-width:559px),(min-width:768px) and (max-width:899px){
  .lvcol-actions{grid-template-columns:repeat(2,minmax(0,1fr))}
  .lvcol-actions:has(> :nth-child(3)) > :first-child{grid-column:1/-1}
  .lvcol-actions .lvcol-btn{padding:0 10px;font-size:.82rem}
}
@media (max-width:380px){
  .lvcol-actions .lvcol-btn{padding:0 7px;gap:5px;font-size:.79rem}
  .lvcol-actions .lvcol-btn svg{width:15px;height:15px}
  /* Two-button case (no Mark finished): "Add to collection" does
     not fit a half column at 320px, so the pair stacks. */
  .lvcol-actions:has(> :nth-child(2):last-child){grid-template-columns:1fr}
}
.lvcol-row{display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:12px 14px;border-radius:14px;
  border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-primary);cursor:pointer;font-size:.95rem}
.lvcol-row:hover{border-color:var(--brand-gold-border)}
.lvcol-row .grow{flex:1;min-width:0}
.lvcol-row .nm{font-weight:800;overflow-wrap:anywhere}
.lvcol-row .mt{color:var(--text-muted);font-size:.82rem;margin-top:2px}
.lvcol-check{flex:0 0 26px;width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;
  border:1px solid var(--card-border);color:transparent}
.lvcol-row.is-in .lvcol-check{background:var(--brand-gold);border-color:var(--brand-gold);color:var(--text-inverse,#14100a)}
.lvcol-list{display:flex;flex-direction:column;gap:9px;margin:14px 0}
.lvcol-form{display:flex;gap:9px;flex-wrap:wrap}
.lvcol-input{flex:1 1 200px;min-width:0;box-sizing:border-box;min-height:48px;padding:12px 13px;border-radius:12px;
  font-size:16px;font-weight:600;color:var(--text-primary);background:var(--input-bg,var(--pill-bg));
  border:1px solid var(--card-border);outline:none}
.lvcol-input:focus{border-color:var(--brand-gold-border)}
.lvcol-note{color:var(--text-muted);font-size:.86rem;line-height:1.6;margin:12px 0 0}
.lvcol-note a{color:var(--brand-gold);font-weight:700}
.lvcol-card-add{position:absolute;top:10px;right:10px;z-index:3;width:36px;height:36px;border-radius:50%;
  display:flex;align-items:center;justify-content:center;border:1px solid rgba(255,255,255,.22);
  background:rgba(10,13,20,.82);backdrop-filter:blur(8px);color:#F3EFE6;cursor:pointer;font-size:1.15rem;line-height:1}
.lvcol-card-add:hover,.lvcol-card-add.is-in{background:var(--brand-gold);color:var(--text-inverse,#14100a);border-color:var(--brand-gold)}
.lvgoal-wrap{display:flex;flex-wrap:wrap;gap:20px;align-items:center}
.lvgoal-ring{position:relative;flex:0 0 132px;width:132px;height:132px}
.lvgoal-ring svg{transform:rotate(-90deg)}
.lvgoal-ring .mid{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.lvgoal-ring .big{font-size:1.55rem;font-weight:800;color:var(--text-primary);line-height:1}
.lvgoal-ring .small{font-size:.72rem;color:var(--text-muted);margin-top:4px;text-transform:uppercase;letter-spacing:.06em}
.lvgoal-main{flex:1 1 260px;min-width:0}
.lvgoal-main p{color:var(--text-secondary);line-height:1.65;margin:0 0 12px}
.lvgoal-presets{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 10px}
.lvgoal-preset{padding:8px 14px;border-radius:999px;border:1px solid var(--card-border);background:var(--pill-bg);
  color:var(--text-primary);font-weight:700;cursor:pointer}
.lvgoal-preset.is-on{border-color:var(--brand-gold-border);background:var(--brand-gold-soft);color:var(--brand-gold)}
.lvgoal-books{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:10px;margin-top:14px}
.lvgoal-book{display:flex;gap:11px;align-items:center;padding:10px 12px;border-radius:14px;
  border:1px solid var(--card-border);background:var(--pill-bg);min-width:0}
.lvgoal-book img{width:38px;height:52px;object-fit:cover;object-position:center;border-radius:7px;flex:0 0 auto;background:var(--bg-surface-low,transparent)}
.lvgoal-book .grow{flex:1;min-width:0}
.lvgoal-book .t{display:block;font-weight:700;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lvgoal-book .m{display:block;color:var(--text-muted);font-size:.8rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lvgoal-book a{color:inherit;text-decoration:none}
.lvgoal-mini{flex:0 0 auto;min-height:38px;padding:0 13px;border-radius:999px;border:1px solid var(--card-border);
  background:transparent;color:var(--text-primary);font-weight:700;font-size:.82rem;cursor:pointer}
.lvgoal-mini:hover{border-color:var(--brand-gold-border);color:var(--brand-gold)}
.lvgoal-mini.is-on{border-color:var(--brand-gold-border);background:var(--brand-gold-soft);color:var(--brand-gold)}
.lvgoal-h{margin:20px 0 4px;font-size:.95rem;color:var(--text-primary)}
`;

let cssInjected = false;
export function injectCollectionWidgetCss() {
  if (cssInjected || typeof document === 'undefined') return;
  cssInjected = true;
  const style = document.createElement('style');
  style.id = 'lv-collection-widget-css';
  style.textContent = COLLECTION_WIDGET_CSS;
  document.head.appendChild(style);
}

/* ---------------- Add-to-collection picker ---------------- */

/**
 * Open the picker for an item: toggle it in/out of each collection,
 * or create a new collection and add it in one step.
 * onChange(identifier) fires after any change (e.g. refresh card ＋).
 */
export function openCollectionPicker(item, onChange = null) {
  injectCollectionWidgetCss();
  const renderBody = () => {
    const cols = listCollections();
    const inIds = new Set(collectionsForItem(item.identifier).map((c) => c.id));
    return `
      <p style="margin:0;color:var(--text-secondary);line-height:1.6">
        Add <b style="color:var(--text-primary)">${escapeHtml(item.title || item.identifier)}</b>
        to a playlist-style collection.</p>
      ${cols.length ? `<div class="lvcol-list">${cols.map((c) => `
        <button type="button" class="lvcol-row ${inIds.has(c.id) ? 'is-in' : ''}"
          data-lvcol-toggle="${escapeHtml(c.id)}" aria-pressed="${inIds.has(c.id)}">
          <span class="grow"><span class="nm">${escapeHtml(c.name)}</span>
            <span class="mt" style="display:block">${c.items.length} item${c.items.length === 1 ? '' : 's'} • ${c.public ? 'Public' : 'Private'}</span></span>
          <span class="lvcol-check">${icon('check', 15)}</span>
        </button>`).join('')}</div>`
      : '<p class="lvcol-note">No collections yet — create your first one below.</p>'}
      <form class="lvcol-form" data-lvcol-create>
        <input class="lvcol-input" name="name" maxlength="80" required
          placeholder="New collection name — e.g. Weekend Reads" aria-label="New collection name" />
        <button type="submit" class="btn-gold" style="min-height:48px">Create &amp; add</button>
      </form>
      <p class="lvcol-note">Collections live in this browser. Make one public on the
        <a href="/collections" data-nav data-lvcol-nav>Collections page</a> to get a share link.</p>`;
  };

  openModal('Add to collection', renderBody(), (modalRoot) => {
    const refresh = () => {
      const body = modalRoot.querySelector('.modal-body');
      if (body) { body.innerHTML = renderBody(); bind(); }
      onChange?.(item.identifier);
    };
    const bind = () => {
      modalRoot.querySelectorAll('[data-lvcol-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const colId = btn.dataset.lvcolToggle;
          const wasIn = btn.classList.contains('is-in');
          if (wasIn) {
            removeItemFromCollection(colId, item.identifier);
            showToast('Removed from collection');
          } else {
            const { collection } = addItemToCollection(colId, item);
            showToast(collection ? `Added to “${collection.name}”` : 'Could not add');
          }
          refresh();
        });
      });
      modalRoot.querySelector('[data-lvcol-create]')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = new FormData(e.currentTarget).get('name');
        try {
          const col = createCollection({ name });
          addItemToCollection(col.id, item);
          showToast(`Created “${col.name}” and added this item`);
          refresh();
        } catch (err) { showToast(err?.message || 'Could not create collection'); }
      });
      modalRoot.querySelector('[data-lvcol-nav]')?.addEventListener('click', () => closeModal());
    };
    bind();
  });
}

/** Item-page buttons: Add to collection + Mark finished. */
export function itemCollectionActionsHtml(item) {
  injectCollectionWidgetCss();
  const inCount = collectionsForItem(item.identifier).length;
  const finished = isFinished(item.identifier);
  const finishable = ['texts', 'audio', 'etree'].includes(
    String(item.mediatype || 'texts').toLowerCase());
  return `
    <div class="lvcol-actions" data-lvcol-actions>
      <button type="button" class="lvcol-btn ${inCount ? 'is-on' : ''}" data-lvcol-add>
        ${icon('bookmark', 16)} <span class="lvcol-btn-label">${inCount ? `In ${inCount} collection${inCount === 1 ? '' : 's'}` : 'Add to collection'}</span>
      </button>
      ${finishable ? `
      <button type="button" class="lvcol-btn ${finished ? 'is-on' : ''}" data-lvcol-finish aria-pressed="${finished}">
        ${icon('check', 16)} <span class="lvcol-btn-label">${finished ? 'Finished ✓' : 'Mark finished'}</span>
      </button>` : ''}
      <a class="lvcol-btn" href="/collections" data-nav>${icon('files', 16)} <span class="lvcol-btn-label">My collections</span></a>
    </div>`;
}

export function bindItemCollectionActions(root, item) {
  const wrap = root.querySelector('[data-lvcol-actions]');
  if (!wrap) return;
  const rerender = () => {
    const tmp = document.createElement('div');
    tmp.innerHTML = itemCollectionActionsHtml(item);
    wrap.replaceWith(tmp.firstElementChild);
    bindItemCollectionActions(root, item);
  };
  wrap.querySelector('[data-lvcol-add]')?.addEventListener('click', () =>
    openCollectionPicker(item, rerender));
  wrap.querySelector('[data-lvcol-finish]')?.addEventListener('click', () => {
    const now = toggleFinished(item);
    const p = goalProgress();
    showToast(now
      ? (p.target ? `Finished! ${p.done} of ${p.target} books this year 🎉` : 'Marked finished — set a yearly goal on your dashboard')
      : 'Removed from finished books');
    rerender();
  });
}

/* ---------------- Media-card ＋ button ---------------- */

function itemFromCard(card) {
  const img = card.querySelector('img[data-fallback-id]');
  const hrefId = decodeURIComponent((card.getAttribute('href') || '').split('/').pop() || '');
  const identifier = img?.dataset.fallbackId || hrefId;
  if (!identifier) return null;
  return {
    identifier,
    title: img?.dataset.fallbackTitle ||
      card.querySelector('.media-card-title')?.textContent?.trim() || identifier,
    creator: img?.dataset.fallbackCreator ||
      card.querySelector('.media-card-creator')?.textContent?.trim() || 'Internet Archive',
    mediatype: img?.dataset.fallbackType || 'texts',
    thumbnail: img?.currentSrc || img?.src ||
      `https://archive.org/services/img/${encodeURIComponent(identifier)}`
  };
}

/**
 * Inject a ＋ (add to collection) button on every media card in scope.
 * Safe to call repeatedly / from a MutationObserver.
 */
export function enhanceCardCollectionButtons(scope = document) {
  injectCollectionWidgetCss();
  // Include scope itself: app.js scopes observer work to added nodes,
  // and an added node can BE the card.
  const cards = [
    ...(scope.matches?.('a.media-card:not([data-lvcol-card])') ? [scope] : []),
    ...(scope.querySelectorAll?.('a.media-card:not([data-lvcol-card])') || [])
  ];
  cards.forEach((card) => {
    const item = itemFromCard(card);
    if (!item) return;
    card.dataset.lvcolCard = '1';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lvcol-card-add';
    btn.textContent = '+';
    btn.title = 'Add to collection';
    btn.setAttribute('aria-label', `Add ${item.title} to a collection`);
    const sync = () => btn.classList.toggle(
      'is-in', collectionsForItem(item.identifier).length > 0);
    sync();
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openCollectionPicker(itemFromCard(card) || item, sync);
    });
    card.appendChild(btn);
  });
}

/* ---------------- Yearly reading-goal widget ---------------- */

const fmtDay = (ts) => new Date(ts).toLocaleDateString(
  undefined, { month: 'short', day: 'numeric', year: 'numeric' });

function ringHtml(p) {
  const r = 56;
  const circ = 2 * Math.PI * r;
  const filled = circ * (p.pct / 100);
  return `
    <div class="lvgoal-ring" role="img"
      aria-label="${p.target ? `${p.done} of ${p.target} books finished, ${p.pct} percent` : 'No yearly goal set yet'}">
      <svg width="132" height="132" viewBox="0 0 132 132">
        <circle cx="66" cy="66" r="${r}" fill="none" stroke="var(--pill-bg)" stroke-width="11"/>
        <circle cx="66" cy="66" r="${r}" fill="none" stroke="var(--brand-gold)" stroke-width="11"
          stroke-linecap="round" stroke-dasharray="${filled.toFixed(1)} ${circ.toFixed(1)}"/>
      </svg>
      <div class="mid">
        <span class="big">${p.target ? `${p.done}/${p.target}` : p.done}</span>
        <span class="small">${p.target ? `${p.pct}% of goal` : 'books finished'}</span>
      </div>
    </div>`;
}

function libraryBooks() {
  const st = libraryStore.getState();
  const seen = new Set();
  return [...st.bookmarks, ...st.history]
    .filter((it) => it?.identifier && !seen.has(it.identifier) && seen.add(it.identifier))
    .filter((it) => ['texts', 'audio', 'etree'].includes(
      String(it.mediatype || 'texts').toLowerCase()));
}

function goalWidgetInnerHtml() {
  const p = goalProgress();
  const finishedIds = new Set(p.finished.map((f) => f.identifier));
  const toFinish = libraryBooks().filter((b) => !finishedIds.has(b.identifier)).slice(0, 6);
  const bookRow = (b, actionHtml, sub) => `
    <div class="lvgoal-book">
      <img src="${escapeHtml(b.thumbnail || `https://archive.org/services/img/${encodeURIComponent(b.identifier)}`)}"
        alt="" width="38" height="52" loading="lazy" decoding="async" onerror="this.style.visibility='hidden'" style="object-fit:${String(b.mediatype || 'texts').toLowerCase() === 'texts' ? 'contain' : 'cover'}" />
      <span class="grow">
        <span class="t"><a href="${getItemRoute(b)}" data-nav>${escapeHtml(b.title || b.identifier)}</a></span>
        <span class="m" style="display:block">${escapeHtml(sub)}</span>
      </span>
      ${actionHtml}
    </div>`;

  return `
    <div class="lvgoal-wrap">
      ${ringHtml(p)}
      <div class="lvgoal-main">
        <p>${p.target
          ? (p.remaining > 0
            ? `You've finished <b>${p.done}</b> of <b>${p.target}</b> books in ${p.year} — <b>${p.remaining}</b> to go. Mark a book finished from its page or below.`
            : `🎉 Goal reached — <b>${p.done}</b> books finished in ${p.year}! Raise the target to keep going.`)
          : `Set a ${p.year} reading goal — how many books will you finish this year? You've finished <b>${p.done}</b> so far.`}</p>
        <div class="lvgoal-presets" role="group" aria-label="Goal presets">
          ${GOAL_PRESETS.map((n) => `
            <button type="button" class="lvgoal-preset ${p.target === n ? 'is-on' : ''}"
              data-lvgoal-preset="${n}">${n} books</button>`).join('')}
        </div>
        <form class="lvcol-form" data-lvgoal-form>
          <input class="lvcol-input" name="target" type="number" min="1" max="1000" step="1"
            value="${p.target || ''}" placeholder="Your goal — e.g. 20"
            aria-label="Books to finish in ${p.year}" style="flex:0 1 190px" />
          <button type="submit" class="btn-gold" style="min-height:48px">${p.target ? 'Update goal' : 'Set goal'}</button>
          <a class="lvcol-btn" href="/collections" data-nav style="min-height:48px">${icon('bookmark', 16)} My collections</a>
        </form>
      </div>
    </div>
    ${p.finished.length ? `
      <h3 class="lvgoal-h">Finished in ${p.year} (${p.finished.length})</h3>
      <div class="lvgoal-books">${p.finished.slice(0, 6).map((b) => bookRow(b,
        `<button type="button" class="lvgoal-mini is-on" data-lvgoal-undo="${escapeHtml(b.identifier)}"
           title="Not finished after all?">Finished ✓</button>`,
        `${b.creator} • finished ${fmtDay(b.finishedAt)}`)).join('')}</div>`
    : ''}
    ${toFinish.length ? `
      <h3 class="lvgoal-h">From your library — mark finished</h3>
      <div class="lvgoal-books">${toFinish.map((b) => bookRow(b,
        `<button type="button" class="lvgoal-mini" data-lvgoal-finish="${escapeHtml(b.identifier)}">Mark finished</button>`,
        b.creator || 'Internet Archive')).join('')}</div>`
    : (p.finished.length ? '' : `
      <p class="lvcol-note">No books in your library yet — <a href="/books" data-nav>explore books</a>,
        save some, then mark them finished here or on the book's page.</p>`)}`;
}

/** Dashboard section body; bind with bindGoalWidget after inserting. */
export function goalWidgetHtml() {
  injectCollectionWidgetCss();
  return `<div data-lv-goal>${goalWidgetInnerHtml()}</div>`;
}

export function bindGoalWidget(root) {
  const wrap = root.querySelector('[data-lv-goal]');
  if (!wrap) return;
  const rerender = () => { wrap.innerHTML = goalWidgetInnerHtml(); bind(); };
  const bind = () => {
    wrap.querySelectorAll('[data-lvgoal-preset]').forEach((btn) =>
      btn.addEventListener('click', () => {
        setYearlyGoal(Number(btn.dataset.lvgoalPreset));
        showToast(`Reading goal set: ${btn.dataset.lvgoalPreset} books this year`);
        rerender();
      }));
    wrap.querySelector('[data-lvgoal-form]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      try {
        const n = setYearlyGoal(new FormData(e.currentTarget).get('target'));
        showToast(`Reading goal set: ${n} books this year`);
        rerender();
      } catch (err) { showToast(err?.message || 'Could not set goal'); }
    });
    wrap.querySelectorAll('[data-lvgoal-finish]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const book = libraryBooks().find((b) => b.identifier === btn.dataset.lvgoalFinish);
        if (book && markFinished(book)) {
          const p = goalProgress();
          showToast(p.target ? `Finished! ${p.done} of ${p.target} this year 🎉` : 'Marked finished');
          rerender();
        }
      }));
    wrap.querySelectorAll('[data-lvgoal-undo]').forEach((btn) =>
      btn.addEventListener('click', () => {
        unmarkFinished(btn.dataset.lvgoalUndo);
        showToast('Moved back to unfinished');
        rerender();
      }));
  };
  bind();
}
