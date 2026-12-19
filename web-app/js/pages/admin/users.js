/**
 * Admin tab: users — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 */
import { esc, icon, idOf, isProUser, fmtDate } from './shared.js';
import { showToast } from '../../components/ui.js?v=20261219i';
import { listUsers, updateUser, deleteUser } from '../../services/dataService.js?v=20261219i';

export function view(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  const q = state.userQuery.trim().toLowerCase();
  const rows = state.users.filter((u) => !q ||
    `${u.name || ''} ${u.email || ''}`.toLowerCase().includes(q));
  const body = rows.length ? `<div class="adm-table-wrap"><table class="adm-table">
    <thead><tr><th>User</th><th>Role</th><th>Pro</th><th>Joined</th><th>Actions</th></tr></thead>
    <tbody>${rows.map((u) => {
      const id = idOf(u); const self = id === String(me.id);
      const role = ['admin', 'user', 'pro'].includes(u.role) ? u.role : 'user';
      return `<tr>
        <td data-label="User"><span class="cell"><b>${esc(u.name || 'Unnamed')}</b>${self ? ' (you)' : ''}
          <br/>${esc(u.email || '—')}</span></td>
        <td data-label="Role"><span class="cell"><select data-user-role="${esc(id)}" aria-label="Role for ${esc(u.email || u.name || 'user')}">
          ${['user', 'pro', 'admin'].map((r) =>
            `<option value="${r}" ${r === role ? 'selected' : ''}>${r[0].toUpperCase() + r.slice(1)}</option>`).join('')}
        </select></span></td>
        <td data-label="Pro"><span class="cell"><button type="button" class="adm-switch sm"
          data-user-pro="${esc(id)}" role="switch" aria-checked="${isProUser(u)}"
          aria-label="Pro membership for ${esc(u.email || u.name || 'user')}"></button></span></td>
        <td data-label="Joined"><span class="cell">${fmtDate(u.createdAt)}</span></td>
        <td data-label="Actions"><span class="cell">
          <button type="button" class="adm-mini danger" data-user-del="${esc(id)}" ${self ? 'disabled title="You cannot delete your own account"' : ''}>Delete</button>
        </span></td></tr>`;
    }).join('')}</tbody></table></div>`
    : `<div class="adm-empty"><b>${q ? 'No users match your search.' : 'No users yet.'}</b><br/>
       ${q ? 'Try a different name or email.' : 'When people create accounts, they will appear here for role and Pro management.'}</div>`;
  return `${demoBanner()}${errorBanner()}
  <section class="adm-card"><h2><span class="ic">${icon('users', 19)}</span>Users
    <span class="adm-pill">${state.users.length} total • ${state.users.filter(isProUser).length} Pro</span></h2>
    <p class="sub">Change a role (User / Pro / Admin), switch Pro membership on or off, or delete an account.
    Changes save immediately.</p>
    <div class="adm-field adm-search"><label for="adm-user-q">Search users</label>
      <input id="adm-user-q" type="search" placeholder="Name or email…" value="${esc(state.userQuery)}" /></div>
    ${body}</section>`;
}

export function bind(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  /* Users */
  const q = panel.querySelector('#adm-user-q');
  q?.addEventListener('input', () => {
    state.userQuery = q.value;
    const pos = q.selectionStart;
    renderPanel();
    const nq = panel.querySelector('#adm-user-q');
    if (nq) { nq.focus(); nq.setSelectionRange(pos, pos); }
  });
  panel.querySelectorAll('[data-user-role]').forEach((sel) =>
    sel.addEventListener('change', async () => {
      const id = sel.dataset.userRole; const role = sel.value;
      sel.disabled = true;
      try {
        await updateUser(id, { role, isPro: role === 'pro' });
        showToast(`Role updated to ${role}`);
        await refreshList('users', listUsers);
      } catch (err) { showToast(err?.message || 'Could not update this user.'); }
      if (alive()) renderPanel();
    }));
  panel.querySelectorAll('[data-user-pro]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const id = btn.dataset.userPro;
      const user = state.users.find((u) => idOf(u) === id);
      const next = !isProUser(user);
      btn.disabled = true;
      try {
        await updateUser(id, {
          isPro: next,
          role: next ? (user?.role === 'admin' ? 'admin' : 'pro')
                     : (user?.role === 'pro' ? 'user' : (user?.role || 'user'))
        });
        showToast(next ? 'Pro membership switched ON' : 'Pro membership switched OFF');
        await refreshList('users', listUsers);
      } catch (err) { showToast(err?.message || 'Could not update Pro status.'); }
      if (alive()) renderPanel();
    }));
  panel.querySelectorAll('[data-user-del]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const id = btn.dataset.userDel;
      const user = state.users.find((u) => idOf(u) === id);
      if (!await confirmBox('Delete this user?',
        `${user?.name || 'This user'} (${user?.email || 'no email'}) will lose their account. This cannot be undone.`)) return;
      btn.disabled = true;
      try {
        await deleteUser(id);
        showToast('User deleted');
        await refreshList('users', listUsers);
      } catch (err) { showToast(err?.message || 'Could not delete this user.'); }
      if (alive()) renderPanel();
    }));
}
