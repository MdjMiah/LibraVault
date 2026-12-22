/**
 * Personal Library (/library) + Studio Tools & Settings (/tools, /settings)
 * - Library tabs: Saved Bookmarks, Watch Later, Following Creators, History
 * - Studio Tools: Daily Reading Goal Ring & Streak, Quick Citation Builder,
 *   API Cache Manager, Zero-Cloud JSON Backup Export/Import, Theme & Auto-Play Settings.
 */
import { libraryStore } from '../store/libraryStore.js?v=20261222a';
import { clearApiCache } from '../services/archiveApi.js?v=20261222a';
import { escapeHtml, getInitials, deterministicFollowerCount, buildCitations, icon, formatBytes, downloadWaitHref, isArchiveDownloadUrl } from '../utils/format.js?v=20261222a';
import { updatePageSeo } from '../utils/seo.js?v=20261222a';
import { renderMediaCard, bindImageFallbacks, showToast } from '../components/ui.js?v=20261222a';
import { notificationCardHtml, bindNotificationCard } from '../components/notificationCard.js?v=20261222a';
import { getCachedStreak } from '../services/activityService.js?v=20261222a';
import { listOfflineBooks, deleteOfflineBook, offlineStorageBytes } from '../services/offlineService.js?v=20261222a';
import { authStore } from '../store/authStore.js?v=20261222a';
import { listWishlist, demoPriceFor } from '../services/commerceService.js?v=20261222a';
import { taxonomySlug } from '../services/slug.js?v=20261222a';

export function renderLibraryPage({ root, query }) {
  let activeTab = query.get('tab') || 'bookmarks';
  // Offline books load async (IndexedDB); null = still loading.
  let offlineBooks = null;
  let offlineBytes = 0;
  const loadOffline = () => Promise.all([listOfflineBooks(), offlineStorageBytes()])
    .then(([books, bytes]) => { offlineBooks = books; offlineBytes = bytes; })
    .catch(() => { offlineBooks = []; offlineBytes = 0; });

  updatePageSeo({
    title: 'My Library | LibraVault',
    description: 'Your personal bookmarks, watch later queue, followed creators, and browsing history stored privately in your browser.'
  });

  const draw = () => {
    const st = libraryStore.getState();
    const downloads = Array.isArray(st.downloadHistory) ? st.downloadHistory : [];
    const continueReading = libraryStore.getContinueReading(8);
    const tabs = [
      { id: 'bookmarks', label: `Saved (${st.bookmarks.length})` },
      { id: 'watchlater', label: `Watch Later (${st.watchLater.length})` },
      { id: 'following', label: `Following (${st.followedCreators.length})` },
      { id: 'downloads', label: `Downloads (${downloads.length})` },
      { id: 'offline', label: `Offline${offlineBooks ? ` (${offlineBooks.length})` : ''}` },
      { id: 'wishlist', label: `Wishlist (${listWishlist(authStore.currentUser()?.id || 'guest').length})` },
      { id: 'history', label: `History (${st.history.length})` }
    ];
    if (!tabs.some((t) => t.id === activeTab)) activeTab = 'bookmarks';

    const fmtDate = (ts) => {
      const d = new Date(Number(ts) || 0);
      return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, {
        day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit'
      });
    };

    const continueHtml = continueReading.length ? `
      <section aria-label="Continue reading" style="margin-bottom:22px">
        <div class="section-eyebrow" style="margin-bottom:10px">Continue Reading</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px">
          ${continueReading.map((p) => {
            const pct = Math.round((Number(p.scrollRatio) || 0) * 100);
            const note = p.mode === 'txt' && pct > 0 ? `${pct}% through the text`
              : p.mode === 'pdf' ? 'Direct PDF' : 'BookReader';
            return `
            <div class="surface-card" style="margin:0;display:flex;gap:12px;align-items:center;padding:14px">
              <img src="${escapeHtml(p.thumbnail || `https://archive.org/services/img/${encodeURIComponent(p.identifier)}`)}" alt="" width="46" height="64" loading="lazy" decoding="async" onerror="this.style.visibility='hidden'" style="width:46px;height:64px;object-fit:contain;object-position:center;border-radius:8px;flex-shrink:0;background:linear-gradient(160deg,var(--bg-surface-high),var(--bg-surface-low))" />
              <div style="min-width:0;flex:1">
                <div class="text-truncate" style="font-weight:700">${escapeHtml(p.title || p.identifier)}</div>
                <div style="font-size:0.8rem;color:var(--text-muted)">${escapeHtml(note)}${p.updatedAt ? ` • ${escapeHtml(fmtDate(p.updatedAt))}` : ''}</div>
                ${p.mode === 'txt' && pct > 0 ? `<div style="height:6px;border-radius:99px;background:var(--pill-bg);margin-top:8px;overflow:hidden"><i style="display:block;height:100%;width:${pct}%;background:var(--brand-gold)"></i></div>` : ''}
                <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
                  <a href="/read/${encodeURIComponent(p.identifier)}" class="btn-gold" style="min-height:38px;padding:0 16px" data-nav>${icon('books', 16)} Resume</a>
                  <button type="button" class="btn-glass" style="min-height:38px;padding:0 14px" data-remove-reading="${escapeHtml(p.identifier)}" aria-label="Remove ${escapeHtml(p.title || p.identifier)} from Continue Reading">Remove</button>
                </div>
              </div>
            </div>`;
          }).join('')}
        </div>
      </section>` : '';

    let bodyHtml = '';
    if (activeTab === 'bookmarks') {
      bodyHtml = st.bookmarks.length
        ? `<div class="media-grid">${st.bookmarks.map((d) => renderMediaCard(d)).join('')}</div>`
        : `<div class="empty-state"><h3>No saved bookmarks yet</h3><p>Tap Save on any book, audiobook, film, or image to build your personal vault.</p><a href="/" class="btn-gold" data-nav>Explore Archives</a></div>`;
    } else if (activeTab === 'watchlater') {
      bodyHtml = st.watchLater.length
        ? `<div class="media-grid video-grid">${st.watchLater.map((d) => renderMediaCard(d)).join('')}</div>`
        : `<div class="empty-state"><h3>Watch Later is empty</h3><p>Queue films and documentaries from any Video Watch page.</p><a href="/video" class="btn-gold" data-nav>Browse Cinema</a></div>`;
    } else if (activeTab === 'following') {
      bodyHtml = st.followedCreators.length
        ? `<div class="subject-grid">${st.followedCreators.map((c) => `
            <a href="/creator/${taxonomySlug('creator', c.name)}" class="subject-tile" data-nav>
              <div style="display:flex;align-items:center;gap:12px">
                <span class="avatar-circle lg">${escapeHtml(getInitials(c.name))}</span>
                <div style="min-width:0">
                  <div class="subject-tile-title text-truncate">${escapeHtml(c.name)}</div>
                  <div class="subject-tile-sub mono-tabular">${deterministicFollowerCount(c.name, 1)}</div>
                </div>
              </div>
            </a>
          `).join('')}</div>`
        : `<div class="empty-state"><h3>Not following any creators yet</h3><p>Follow authors, LibriVox readers, and film archives to find their catalogs fast.</p><a href="/" class="btn-gold" data-nav>Discover Creators</a></div>`;
    } else if (activeTab === 'downloads') {
      bodyHtml = downloads.length
        ? `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">
            <p style="margin:0;font-size:0.86rem;color:var(--text-muted)">Files you downloaded, saved only in this browser.</p>
            <button type="button" class="btn-glass" id="lib-clear-downloads" style="min-height:40px">Clear Download History</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px">
            ${downloads.map((d) => {
              const valid = isArchiveDownloadUrl(d.url);
              const size = formatBytes(d.size);
              return `
              <div class="surface-card" style="margin:0;display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:14px">
                <span class="avatar-circle" aria-hidden="true">${icon('download', 18)}</span>
                <div style="min-width:0;flex:1 1 220px">
                  <div style="font-weight:700;overflow-wrap:anywhere">${escapeHtml(d.name || 'file')}</div>
                  <div style="font-size:0.8rem;color:var(--text-muted)">
                    ${d.identifier ? `<a href="/item/${encodeURIComponent(d.identifier)}" data-nav style="color:var(--brand-gold)">${escapeHtml(d.identifier)}</a> • ` : ''}${escapeHtml(fmtDate(d.downloadedAt))}${size ? ` • ${escapeHtml(size)}` : ''}
                  </div>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  ${valid ? `<a class="btn-gold" style="min-height:40px;padding:0 16px" href="${escapeHtml(d.url)}" target="_blank" rel="noopener noreferrer" download data-download-wait data-dl-name="${escapeHtml(d.name || '')}" data-dl-size="${Number(d.size) || ''}">${icon('download', 16)} Re-download</a>
                  <button type="button" class="btn-glass" style="min-height:40px;padding:0 14px" data-copy-download="${escapeHtml(d.url)}" data-copy-name="${escapeHtml(d.name || '')}" data-copy-size="${Number(d.size) || ''}" aria-label="Copy download link for ${escapeHtml(d.name || 'file')}">${icon('copy', 16)} Copy link</button>` : ''}
                  ${d.identifier ? `<a class="btn-glass" style="min-height:40px;padding:0 14px" href="/item/${encodeURIComponent(d.identifier)}" data-nav>View item</a>` : ''}
                  <button type="button" class="btn-glass" style="min-height:40px;padding:0 14px" data-remove-download="${escapeHtml(d.url || '')}" aria-label="Remove ${escapeHtml(d.name || 'file')} from download history">Remove</button>
                </div>
              </div>`;
            }).join('')}
          </div>
        `
        : `<div class="empty-state"><h3>No downloads yet</h3><p>Files you download from any book, audiobook, film, or image page will be listed here for quick re-download.</p><a href="/" class="btn-gold" data-nav>Explore Archives</a></div>`;
    } else if (activeTab === 'offline') {
      bodyHtml = offlineBooks === null
        ? `<p class="sr-only" role="status">Loading offline books…</p>
          <div aria-hidden="true" style="display:flex;flex-direction:column;gap:10px">${Array.from({ length: 3 }).map(() => `
            <div class="surface-card" style="margin:0;display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:14px">
              <span class="skeleton" style="width:46px;height:64px;border-radius:8px;flex-shrink:0"></span>
              <div style="min-width:0;flex:1 1 220px">
                <div class="skeleton" style="height:18px;width:min(280px,78%)"></div>
                <div class="skeleton" style="height:14px;width:min(340px,92%);margin-top:8px"></div>
              </div>
              <span class="skeleton" style="width:150px;max-width:60vw;height:40px;border-radius:999px"></span>
            </div>`).join('')}
          </div>`
        : offlineBooks.length
        ? `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">
            <p style="margin:0;font-size:0.86rem;color:var(--text-muted)">
              Saved on this device — readable with no internet.
              <strong class="mono-tabular">${escapeHtml(formatBytes(offlineBytes) || '0 B')}</strong> used.
            </p>
            <a href="/offline" class="btn-glass" style="min-height:40px" data-nav>Open Offline Shelf</a>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px">
            ${offlineBooks.map((b) => `
              <div class="surface-card" style="margin:0;display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:14px">
                ${b.thumbnail ? `<img src="${escapeHtml(b.thumbnail)}" alt="" width="46" height="64" loading="lazy" decoding="async" onerror="this.style.visibility='hidden'" style="width:46px;height:64px;object-fit:contain;object-position:center;border-radius:8px;flex-shrink:0;background:linear-gradient(160deg,var(--bg-surface-high),var(--bg-surface-low))" />` : `<span aria-hidden="true" style="width:46px;height:64px;border-radius:8px;flex-shrink:0;background:linear-gradient(160deg,var(--bg-surface-high),var(--bg-surface-low))"></span>`}
                <div style="min-width:0;flex:1 1 220px">
                  <div style="font-weight:700;overflow-wrap:anywhere">${escapeHtml(b.title)}</div>
                  <div style="font-size:0.8rem;color:var(--text-muted)">
                    ${escapeHtml(b.creator)} • Saved ${escapeHtml(fmtDate(b.savedAt))}
                    • <span class="mono-tabular">${escapeHtml(formatBytes(b.sizeBytes) || '0 B')}</span>${b.truncated ? ' • first part only' : ''}
                  </div>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  <a class="btn-gold" style="min-height:40px;padding:0 16px" href="/offline/${encodeURIComponent(b.identifier)}" data-nav>${icon('books', 16)} Read Offline</a>
                  <a class="btn-glass" style="min-height:40px;padding:0 14px" href="/item/${encodeURIComponent(b.identifier)}" data-nav>Details</a>
                  <button type="button" class="btn-glass" style="min-height:40px;padding:0 14px" data-delete-offline="${escapeHtml(b.identifier)}" aria-label="Delete offline copy of ${escapeHtml(b.title)}">Delete</button>
                </div>
              </div>`).join('')}
          </div>
        `
        : `<div class="empty-state"><h3>No offline books yet</h3><p>Open any book and tap <strong>Save Offline</strong> in the reader — it will live here, readable with no connection.</p><a href="/books" class="btn-gold" data-nav>Browse Books</a></div>`;
    } else if (activeTab === 'wishlist') {
      const wish = listWishlist(authStore.currentUser()?.id || 'guest');
      bodyHtml = wish.length
        ? `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">
            <p style="margin:0;font-size:0.86rem;color:var(--text-muted)">Products you hearted in the shop, with price-drop alerts.</p>
            <a href="/wishlist" class="btn-gold" style="min-height:40px" data-nav>${icon('heart', 16)} Open Wishlist</a>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px">
            ${wish.map((w) => {
              const demo = demoPriceFor(w.id);
              return `
              <div class="surface-card" style="margin:0;display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:14px">
                <span class="avatar-circle" aria-hidden="true">${icon('heart', 18)}</span>
                <div style="min-width:0;flex:1 1 220px">
                  <div style="font-weight:700;overflow-wrap:anywhere">${escapeHtml(w.name)}</div>
                  <div style="font-size:0.8rem;color:var(--text-muted)">
                    ${escapeHtml(w.category || 'Shop')} • ₹${(Number(w.price) || 0).toLocaleString('en-IN')}
                    ${demo ? `• <span style="color:var(--brand-emerald);font-weight:700">Demo price ₹${demo.toLocaleString('en-IN')}</span>` : ''}
                    • Added ${escapeHtml(fmtDate(w.addedAt))}
                  </div>
                </div>
                <a class="btn-gold" style="min-height:40px;padding:0 16px" href="/product/${encodeURIComponent(w.id)}" data-nav>View / buy</a>
              </div>`;
            }).join('')}
          </div>
        `
        : `<div class="empty-state"><h3>Your wishlist is empty</h3><p>Tap the heart on any product in the shop and it will wait for you here — with price-drop alerts when you want them.</p><a href="/products" class="btn-gold" data-nav>Browse the Shop</a></div>`;
    } else {
      bodyHtml = st.history.length
        ? `
          <div style="display:flex;justify-content:flex-end;margin-bottom:12px">
            <button type="button" class="btn-glass" id="lib-clear-history" style="min-height:40px">Clear History</button>
          </div>
          <div class="media-grid">${st.history.map((d) => renderMediaCard(d)).join('')}</div>
        `
        : `<div class="empty-state"><h3>No recent history</h3><p>Works you open, read, listen to, or watch appear here automatically.</p><a href="/" class="btn-gold" data-nav>Explore Archives</a></div>`;
    }

    root.innerHTML = `
      <div class="section-head" style="margin-top:4px">
        <div>
          <div class="section-eyebrow">100% Local-First Personal Vault</div>
          <h1 class="section-title">My Library</h1>
        </div>
        <a href="/tools" class="btn-glass" style="min-height:42px" data-nav>${icon('tools', 17)} Backup &amp; Goals</a>
      </div>

      ${continueHtml}

      <div class="pill-strip" id="lib-tabs" style="margin-bottom:18px">
        ${tabs.map((t) => `<button type="button" class="chip-pill ${t.id === activeTab ? 'active' : ''}" data-tab="${t.id}">${t.label}</button>`).join('')}
      </div>

      <div class="fade-in-up">${bodyHtml}</div>
    `;

    bindImageFallbacks(root);
    root.querySelectorAll('#lib-tabs button').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.tab;
        draw();
      });
    });
    root.querySelector('#lib-clear-history')?.addEventListener('click', () => {
      libraryStore.clearHistory();
      showToast('Browsing history cleared');
      draw();
    });
    root.querySelector('#lib-clear-downloads')?.addEventListener('click', () => {
      libraryStore.clearDownloadHistory();
      showToast('Download history cleared');
      draw();
    });
    root.querySelectorAll('[data-remove-download]').forEach((btn) => {
      btn.addEventListener('click', () => {
        libraryStore.removeDownload(btn.dataset.removeDownload);
        showToast('Removed from download history');
        draw();
      });
    });
    root.querySelectorAll('[data-remove-reading]').forEach((btn) => {
      btn.addEventListener('click', () => {
        libraryStore.removeReadingPosition(btn.dataset.removeReading);
        showToast('Removed from Continue Reading');
        draw();
      });
    });
    root.querySelectorAll('[data-delete-offline]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        await deleteOfflineBook(btn.dataset.deleteOffline);
        showToast('Offline copy deleted from this device');
        await loadOffline();
        draw();
      });
    });
    root.querySelectorAll('[data-copy-download]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const shareUrl = 'https://ebookmela.co.in'
          + downloadWaitHref(btn.dataset.copyDownload, btn.dataset.copyName || '', btn.dataset.copySize || '');
        try {
          await navigator.clipboard.writeText(shareUrl);
          showToast('Download link copied');
        } catch {
          showToast('Ready to share: ' + shareUrl);
        }
      });
    });
  };

  draw();
  loadOffline().then(() => { if (root.isConnected) draw(); });
}

export function renderToolsSettingsPage({ root, mode = 'tools' }) {
  updatePageSeo({
    title: mode === 'settings' ? 'Appearance & Settings | LibraVault' : 'Studio Tools & JSON Backup | LibraVault',
    description: 'Track your daily reading goal, generate academic citations, customize Dark/Light theme, and export/import local JSON backups.'
  });

  const draw = () => {
    const st = libraryStore.getState();
    const goal = st.readingGoal;
    const pct = Math.min(100, Math.round((goal.todayMinutes / Math.max(1, goal.dailyMinutesTarget)) * 100));
    const deg = Math.round((pct / 100) * 360);

    root.innerHTML = `
      <style>
        /* Mobile (Section D audit): 13px checkboxes -> 20px, taller rows */
        #pref-autoplay,#pref-visualizer{width:20px;height:20px;flex-shrink:0;accent-color:var(--brand-gold);margin:0}
        @media (max-width:430px){
          .tools-backup-row .btn-gold,.tools-backup-row .btn-glass{flex:1 1 140px;justify-content:center}
          #goal-target-sel{max-width:100%}
        }
      </style>
      <div class="section-head" style="margin-top:4px">
        <div>
          <div class="section-eyebrow">Zero-Cloud Utility Atelier</div>
          <h1 class="section-title">${mode === 'settings' ? 'Appearance & Settings' : 'Studio Tools & Backup'}</h1>
        </div>
      </div>

      <div class="tools-grid fade-in-up">
        <!-- Daily Reading Goal Card -->
        <section class="surface-card" style="margin:0">
          <h3><span>Daily Reading Goal</span><span class="footer-badge">🔥 ${getCachedStreak() || goal.streakDays}d Streak</span></h3>
          <div class="goal-ring-wrap">
            <div class="goal-ring" style="background:conic-gradient(var(--brand-gold) ${deg}deg, var(--pill-bg) ${deg}deg)">
              <div class="goal-ring-inner">
                <strong class="mono-tabular" style="font-size:1.15rem">${pct}%</strong>
                <span style="font-size:0.65rem;color:var(--text-muted)">TODAY</span>
              </div>
            </div>
            <div>
              <div style="font-family:var(--font-display);font-weight:700;font-size:1.05rem">${goal.todayMinutes.toFixed(0)} / ${goal.dailyMinutesTarget} min</div>
              <p style="margin:4px 0 8px;font-size:0.82rem;color:var(--text-secondary)">Total lifetime reading tracked: ${goal.totalMinutes.toFixed(0)} min</p>
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                <button type="button" class="chip-pill" id="goal-add-5" style="">+5 min</button>
                <a class="chip-pill" href="/leaderboard" data-nav style="text-decoration:none;display:inline-flex;align-items:center;gap:5px">${icon('trophy', 14)} Leaderboard</a>
                <select id="goal-target-sel" class="hub-sort-select" style="font-size:0.8rem">
                  ${[10, 15, 20, 30, 45, 60].map((m) => `<option value="${m}" ${goal.dailyMinutesTarget === m ? 'selected' : ''}>Target: ${m}m/day</option>`).join('')}
                </select>
              </div>
            </div>
          </div>
        </section>

        <!-- Zero-Cloud JSON Backup Card -->
        <section class="surface-card" style="margin:0">
          <h3><span>Zero-Cloud JSON Backup</span></h3>
          <p style="margin:0 0 14px;font-size:0.88rem;color:var(--text-secondary);line-height:1.6">
            Move your Bookmarks (${st.bookmarks.length}), Watch Later (${st.watchLater.length}), Following (${st.followedCreators.length}), and Reading Goals across devices without any cloud account.
          </p>
          <div class="tools-backup-row" style="display:flex;flex-wrap:wrap;gap:10px">
            <button type="button" class="btn-gold" id="btn-export-json">${icon('download', 18)} Export Backup (.json)</button>
            <label class="btn-glass" style="cursor:pointer">
              ${icon('files', 18)} Import Backup
              <input type="file" id="input-import-json" accept="application/json" class="sr-only" />
            </label>
          </div>
        </section>

        <!-- Appearance & Playback Settings Card -->
        <section class="surface-card" style="margin:0">
          <h3><span>Appearance &amp; Preferences</span></h3>
          <div style="display:flex;flex-direction:column;gap:14px">
            <div>
              <div style="font-size:0.84rem;color:var(--text-secondary);margin-bottom:8px">Studio Theme</div>
              <div class="pill-strip" style="padding:0">
                ${[
                  { id: 'dark', label: 'Obsidian Dark' },
                  { id: 'light', label: 'Parchment Light' },
                  { id: 'system', label: 'System Auto' }
                ].map((t) => `<button type="button" class="chip-pill ${st.settings.themeMode === t.id ? 'active' : ''}" data-theme-set="${t.id}">${t.label}</button>`).join('')}
              </div>
            </div>

            <div>
              <div style="font-size:0.84rem;color:var(--text-secondary);margin-bottom:8px">Header Style (mobile)</div>
              <div class="pill-strip" style="padding:0;flex-wrap:wrap;overflow:visible">
                ${[
                  { id: 'compact', label: 'Compact' },
                  { id: 'hide-on-scroll', label: 'Hide on Scroll' },
                  { id: 'classic', label: 'Classic Two-Row' }
                ].map((t) => `<button type="button" class="chip-pill ${(st.settings.headerStyle || 'hide-on-scroll') === t.id ? 'active' : ''}" data-header-style-set="${t.id}">${t.label}</button>`).join('')}
              </div>
            </div>

            <div>
              <div style="font-size:0.84rem;color:var(--text-secondary);margin-bottom:8px">Reading Theme (book reader)</div>
              <div class="pill-strip" style="padding:0" role="group" aria-label="Reading theme">
                ${[
                  { id: 'paper', label: 'Paper' },
                  { id: 'sepia', label: 'Sepia' },
                  { id: 'night', label: 'Night' }
                ].map((t) => `<button type="button" class="chip-pill ${(st.settings.readerTheme || 'night') === t.id ? 'active' : ''}" data-reader-theme-set="${t.id}" aria-pressed="${(st.settings.readerTheme || 'night') === t.id}">${t.label}</button>`).join('')}
              </div>
              <div style="display:flex;align-items:center;gap:8px;margin-top:10px">
                <span style="font-size:0.84rem;color:var(--text-secondary)">Reader Font Size</span>
                <button type="button" class="btn-glass" style="min-height:38px;padding:0 14px" id="reader-font-dec-set" aria-label="Decrease reader font size" ${(st.settings.readerFontSize || 18) <= 14 ? 'disabled' : ''}>A−</button>
                <span class="mono-tabular" aria-live="polite">${st.settings.readerFontSize || 18}px</span>
                <button type="button" class="btn-glass" style="min-height:38px;padding:0 14px" id="reader-font-inc-set" aria-label="Increase reader font size" ${(st.settings.readerFontSize || 18) >= 28 ? 'disabled' : ''}>A+</button>
              </div>
            </div>

            <label style="display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer">
              <span style="font-size:0.9rem;font-weight:600">Auto-Play Next Video (5s countdown)</span>
              <input type="checkbox" id="pref-autoplay" ${st.settings.autoPlayNext !== false ? 'checked' : ''} />
            </label>

            <label style="display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer">
              <span style="font-size:0.9rem;font-weight:600">Studio Audio Voice-Reactive Wave</span>
              <input type="checkbox" id="pref-visualizer" ${st.settings.visualizerEnabled !== false ? 'checked' : ''} />
            </label>

            <div style="padding-top:6px;border-top:1px solid var(--divider-subtle);display:flex;align-items:center;justify-content:space-between">
              <span style="font-size:0.84rem;color:var(--text-secondary)">Session API Cache (10-min TTL)</span>
              <button type="button" class="btn-glass" id="btn-clear-cache" style="min-height:38px;padding:0 14px;font-size:0.82rem">Clear Cache</button>
            </div>
          </div>
        </section>

        <!-- Notifications opt-in (local Notification API; no server push yet) -->
        ${notificationCardHtml()}

        <!-- Quick Academic Citation Generator -->
        <section class="surface-card" style="margin:0">
          <h3><span>Quick Citation Generator</span></h3>
          <div style="display:flex;flex-direction:column;gap:8px">
            <input id="cite-title" class="topbar-search-input" style="padding:0 14px;height:40px" placeholder="Work Title (e.g. Meditations)" />
            <div style="display:grid;grid-template-columns:1fr 110px;gap:8px">
              <input id="cite-author" class="topbar-search-input" style="padding:0 14px;height:40px" placeholder="Author" />
              <input id="cite-year" class="topbar-search-input" style="padding:0 14px;height:40px" placeholder="Year" />
            </div>
            <input id="cite-id" class="topbar-search-input" style="padding:0 14px;height:40px" placeholder="Archive.org Identifier (optional)" />
            <button type="button" class="btn-glass" id="btn-gen-cite" style="min-height:42px;margin-top:4px">${icon('quote', 17)} Generate APA / MLA / BibTeX</button>
            <pre id="quick-cite-out" class="cite-box hidden" style="margin:6px 0 0"></pre>
          </div>
        </section>
      </div>
    `;

    bindNotificationCard(root);

    root.querySelector('#goal-add-5')?.addEventListener('click', () => {
      libraryStore.addReadingMinutes(5);
      showToast('+5 reading minutes logged!');
      draw();
    });

    root.querySelector('#goal-target-sel')?.addEventListener('change', (e) => {
      libraryStore.setReadingGoalTarget(Number(e.target.value));
      showToast(`Daily reading goal updated to ${e.target.value} min`);
      draw();
    });

    root.querySelector('#btn-export-json')?.addEventListener('click', () => {
      const blob = new Blob([libraryStore.exportJson()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `libravault-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Backup JSON exported');
    });

    root.querySelector('#input-import-json')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        libraryStore.importJson(text);
        showToast('Library backup restored successfully!');
        draw();
      } catch {
        showToast('Invalid JSON backup file');
      }
    });

    root.querySelectorAll('[data-theme-set]').forEach((btn) => {
      btn.addEventListener('click', () => {
        libraryStore.applyTheme(btn.dataset.themeSet);
        draw();
      });
    });

    root.querySelectorAll('[data-header-style-set]').forEach((btn) => {
      btn.addEventListener('click', () => {
        libraryStore.updateSettings({ headerStyle: btn.dataset.headerStyleSet });
        showToast('Header style saved');
        draw();
      });
    });

    root.querySelectorAll('[data-reader-theme-set]').forEach((btn) => {
      btn.addEventListener('click', () => {
        libraryStore.updateReaderPrefs({ readerTheme: btn.dataset.readerThemeSet });
        showToast(`Reading theme: ${btn.textContent.trim()}`);
        draw();
      });
    });

    const stepReaderFont = (delta) => {
      const cur = libraryStore.getState().settings.readerFontSize || 18;
      libraryStore.updateReaderPrefs({ readerFontSize: cur + delta });
      draw();
    };
    root.querySelector('#reader-font-dec-set')?.addEventListener('click', () => stepReaderFont(-1));
    root.querySelector('#reader-font-inc-set')?.addEventListener('click', () => stepReaderFont(1));

    root.querySelector('#pref-autoplay')?.addEventListener('change', (e) => {
      libraryStore.updateSettings({ autoPlayNext: e.target.checked });
      showToast('Auto-play preference saved');
    });

    root.querySelector('#pref-visualizer')?.addEventListener('change', (e) => {
      libraryStore.updateSettings({ visualizerEnabled: e.target.checked });
      showToast('Audio wave visualizer preference saved');
    });

    root.querySelector('#btn-clear-cache')?.addEventListener('click', () => {
      clearApiCache();
      showToast('Session API cache cleared');
    });

    root.querySelector('#btn-gen-cite')?.addEventListener('click', () => {
      const title = root.querySelector('#cite-title').value.trim() || 'Untitled Archive Work';
      const creator = root.querySelector('#cite-author').value.trim() || 'Unknown Author';
      const year = root.querySelector('#cite-year').value.trim() || 'n.d.';
      const identifier = root.querySelector('#cite-id').value.trim() || title.toLowerCase().replace(/[^a-z0-9]+/g, '_');
      const cites = buildCitations({ title, creator, year, identifier });
      const out = root.querySelector('#quick-cite-out');
      out.classList.remove('hidden');
      out.textContent = `APA:\n${cites.APA}\n\nMLA:\n${cites.MLA}\n\nBibTeX:\n${cites.BibTeX}`;
    });
  };

  draw();
}
