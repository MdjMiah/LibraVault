/**
 * Admin tab: users — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 */
import { esc, icon, idOf, isProUser, fmtDate } from './shared.js?v=20261224b';
import { showToast } from '../../components/ui.js?v=20261224b';
import { listUsers, updateUser, deleteUser } from '../../services/dataService.js?v=20261224b';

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
<style>
/* Responsive fixes scoped to this tab (shell CSS lives in adminPage.js). */
.adm-users .adm-pill{margin-top:0}
.adm-users>h2{row-gap:6px}
.adm-users .adm-mini{min-height:44px;white-space:nowrap}
.adm-users .adm-switch.sm{width:64px;height:44px}
.adm-users .adm-switch.sm::after{width:32px;height:32px}
.adm-users .adm-switch.sm[aria-checked="true"]::after{transform:translateX(24px)}
.adm-users .adm-table select{min-height:44px;font-size:16px;min-width:124px}
.adm-users .adm-field input,.adm-users .adm-field select,.adm-users .adm-field textarea{
  min-height:48px;font-size:16px}
.adm-users .adm-mini:focus-visible,.adm-users .adm-switch:focus-visible,
.adm-users .adm-btn:focus-visible{outline:2px solid var(--brand-gold);outline-offset:2px}

.adm-users .adm-table{min-width:740px}
.adm-users .adm-table td:nth-child(4),.adm-users .adm-table td:nth-child(5){white-space:nowrap}
.adm-users .adm-search{max-width:560px}


@media (max-width:1150px){
  .adm-users .adm-table-wrap{overflow:visible;border:0;border-radius:0}
  .adm-users .adm-table{min-width:0;background:none}
  .adm-users .adm-table thead{display:none}
  .adm-users .adm-table,.adm-users .adm-table tbody,.adm-users .adm-table tr,.adm-users .adm-table td{display:block;width:100%}
  .adm-users .adm-table tr{margin-bottom:12px;padding:6px 14px;border-radius:16px;border:1px solid var(--card-border);
    background:linear-gradient(160deg,var(--card-top),var(--card-bottom))}
  .adm-users .adm-table td{display:flex;align-items:center;justify-content:space-between;gap:14px;
    padding:9px 0;border-bottom:1px solid var(--divider-subtle);text-align:right}
  .adm-users .adm-table td:last-child{border-bottom:0}
  .adm-users .adm-table td::before{content:attr(data-label);flex:0 0 auto;text-align:left;color:var(--text-muted);
    font-size:.7rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
  .adm-users .adm-table td .cell{min-width:0}
  /* Identity / title cell reads as the card heading, not a right-aligned value */
  .adm-users .adm-table td:first-child{flex-direction:column;align-items:flex-start;gap:3px;text-align:left;padding-top:12px}
  .adm-users .adm-table td:first-child .cell{overflow-wrap:anywhere;line-height:1.5}
  /* Actions: full-width tap row, buttons share the space and never crush */
  .adm-users .adm-table td:last-child .cell{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;flex:1 1 auto}
  .adm-users .adm-table td:last-child .adm-mini{flex:1 1 96px;min-width:0;margin:0}
}

@media (min-width:720px) and (max-width:1150px){
  .adm-users .adm-table tbody{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}
  .adm-users .adm-table tr{margin-bottom:0}
}
@media (max-width:719px){
  .adm-users .adm-form-actions .adm-btn{flex:1 1 100%}
  .adm-users .adm-empty{padding:20px 14px}
}

</style>
  <section class="adm-card adm-users"><h2><span class="ic">${icon('users', 19)}</span>Users
    <span class="adm-pill">${state.users.length} total • ${state.users.filter(isProUser).length} Pro</span></h2>
    <p class="sub">Change a role (User / Pro / Admin), switch Pro membership on or off, or delete an account.
    Changes save immediately.</p>
    <div class="adm-field adm-search"><label for="adm-user-q">Search users</label>
      <input id="adm-user-q" type="search" autocomplete="off" enterkeyhint="search" placeholder="Name or email…" value="${esc(state.userQuery)}" /></div>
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
