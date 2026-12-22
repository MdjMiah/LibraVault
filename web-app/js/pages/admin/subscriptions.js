/**
 * Admin tab: subscriptions — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 */
import { esc, icon, money, num, idOf, isProUser, fmtDate } from './shared.js?v=20261222b';
import { showToast } from '../../components/ui.js?v=20261222b';
import { listUsers, updateUser } from '../../services/dataService.js?v=20261222b';

const planBenefits = (pl) => Array.isArray(pl?.benefits) ? pl.benefits
  : String(pl?.benefits || '').split('\n').map((x) => x.trim()).filter(Boolean);
function currentPlans(state) {
  if (state.plans !== null) return state.plans;
  const s = state.settings;
  const ben = [s.proBenefits.noCountdown && 'No download countdown',
    s.proBenefits.adFree && 'Ad-free experience'].filter(Boolean);
  return [
    { id: 'monthly', name: 'Pro Monthly', price: s.proMonthly, durationDays: 30,
      benefits: ben, active: s.proPlansActive.monthly, fallback: true },
    { id: 'yearly', name: 'Pro Yearly', price: s.proYearly, durationDays: 365,
      benefits: ben, active: s.proPlansActive.yearly, fallback: true }
  ];
}
const subEnd = (x) => x?.endAt ?? x?.proUntil ?? x?.expiresAt ?? null;
const subStart = (x) => x?.startedAt ?? x?.startAt ?? x?.proSince ?? x?.createdAt ?? null;
function subStatus(x) {
  if (String(x?.status || '').toLowerCase() === 'cancelled') return 'cancelled';
  const end = subEnd(x);
  const ms = end && typeof end === 'object' && end.seconds ? end.seconds * 1000 : end;
  if (ms && new Date(ms).getTime() < Date.now()) return 'expired';
  return 'active';
}
function currentSubscribers(state) {
  if (state.subscriptions !== null) return state.subscriptions.map((x) => {
    const u = state.users.find((y) => idOf(y) === String(x.userId ?? ''));
    return { ...x, userId: String(x.userId ?? idOf(u)), name: x.name || u?.name || 'User',
      email: x.email || u?.email || '', planName: x.planName || x.plan || 'Pro' };
  });
  return state.users.filter((u) => isProUser(u) || u.proUntil).map((u) => ({
    id: idOf(u), userId: idOf(u), name: u.name, email: u.email,
    planName: u.proPlan || 'Pro', startAt: u.proSince ?? u.createdAt,
    endAt: u.proUntil ?? null, status: u.subscriptionStatus || '' }));
}

export function view(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  const s = state.settings;
  const plans = currentPlans(state);
  const plansFallback = state.plans === null;
  const subs = currentSubscribers(state);
  const editing = plans.find((pl) => idOf(pl) === state.editingPlanId) || {};
  const statusPill = (st) => st === 'active'
    ? '<span class="adm-pill on">Active</span>'
    : st === 'cancelled' ? '<span class="adm-pill off">Cancelled — reverted to Free</span>'
    : '<span class="adm-pill warn">Expired — reverted to Free</span>';
  const planRows = plans.length ? `<div class="adm-table-wrap"><table class="adm-table">
    <thead><tr><th>Plan</th><th>Price</th><th>Duration</th><th>Active</th><th>Actions</th></tr></thead>
    <tbody>${plans.map((pl) => `<tr>
      <td data-label="Plan"><span class="cell"><b>${esc(pl.name || 'Untitled plan')}</b>
        ${planBenefits(pl).length ? `<br/>${planBenefits(pl).map(esc).join(' • ')}` : ''}</span></td>
      <td data-label="Price"><span class="cell"><b>${money(pl.price)}</b></span></td>
      <td data-label="Duration"><span class="cell">${esc(pl.durationDays ?? '—')} days</span></td>
      <td data-label="Active"><span class="cell"><button type="button" class="adm-switch sm"
        data-plan-active="${esc(idOf(pl))}" role="switch" aria-checked="${pl.active !== false}"
        aria-label="Plan ${esc(pl.name || '')} active"></button></span></td>
      <td data-label="Actions"><span class="cell">
        <button type="button" class="adm-mini" data-plan-edit="${esc(idOf(pl))}">Edit</button>
        <button type="button" class="adm-mini danger" data-plan-del="${esc(idOf(pl))}"
          ${pl.fallback ? 'disabled title="Built-in plan — switch it inactive instead"' : ''}>Delete</button>
      </span></td></tr>`).join('')}</tbody></table></div>`
    : `<div class="adm-empty"><b>No plans yet.</b><br/>Create your first subscription plan with the form above.</div>`;
  const subRows = subs.length ? `<div class="adm-table-wrap"><table class="adm-table">
    <thead><tr><th>Subscriber</th><th>Plan</th><th>Start</th><th>End</th><th>Status</th><th>Actions</th></tr></thead>
    <tbody>${subs.map((x) => { const st = subStatus(x); return `<tr class="${st === 'active' ? '' : 'adm-expired'}">
      <td data-label="Subscriber"><span class="cell"><b>${esc(x.name || 'User')}</b>
        ${x.email ? `<br/>${esc(x.email)}` : ''}</span></td>
      <td data-label="Plan"><span class="cell">${esc(x.planName || 'Pro')}</span></td>
      <td data-label="Start"><span class="cell">${fmtDate(subStart(x))}</span></td>
      <td data-label="End"><span class="cell">${subEnd(x) ? fmtDate(subEnd(x)) : 'No expiry set'}</span></td>
      <td data-label="Status"><span class="cell">${statusPill(st)}</span></td>
      <td data-label="Actions"><span class="cell">
        <button type="button" class="adm-mini" data-sub-extend="${esc(x.userId)}">Extend +30d</button>
        ${st === 'active' ? `<button type="button" class="adm-mini danger" data-sub-cancel="${esc(x.userId)}">Cancel Pro</button>` : ''}
      </span></td></tr>`; }).join('')}</tbody></table></div>`
    : `<div class="adm-empty"><b>No subscribers yet.</b><br/>Grant Pro manually with the form above,
       or subscribers will appear here when users buy a plan.</div>`;
  return `${demoBanner()}${errorBanner()}
<style>
/* Responsive fixes scoped to this tab (shell CSS lives in adminPage.js). */
.adm-subs .adm-pill{margin-top:0}
.adm-subs>h2{row-gap:6px}
.adm-subs .adm-mini{min-height:44px;white-space:nowrap}
.adm-subs .adm-switch.sm{width:64px;height:44px}
.adm-subs .adm-switch.sm::after{width:32px;height:32px}
.adm-subs .adm-switch.sm[aria-checked="true"]::after{transform:translateX(24px)}
.adm-subs .adm-table select{min-height:44px;font-size:16px;min-width:124px}
.adm-subs .adm-field input,.adm-subs .adm-field select,.adm-subs .adm-field textarea{
  min-height:48px;font-size:16px}
.adm-subs .adm-mini:focus-visible,.adm-subs .adm-switch:focus-visible,
.adm-subs .adm-btn:focus-visible{outline:2px solid var(--brand-gold);outline-offset:2px}

.adm-subs .adm-table{min-width:840px}
.adm-subs .adm-table td:nth-child(2),.adm-subs .adm-table td:nth-child(3),
.adm-subs .adm-table td:nth-child(4),.adm-subs .adm-table td:nth-child(6){white-space:nowrap}
.adm-subs .adm-pill{white-space:normal;text-align:center;line-height:1.4}
.adm-subs .adm-method>div{min-width:0;flex:1 1 200px}
.adm-subs .adm-form-actions{align-items:flex-end}
@media (min-width:1151px){
  .adm-subs #adm-plan-form{grid-template-columns:1.4fr .7fr .7fr 1.2fr}
  .adm-subs #adm-grant-form{grid-template-columns:1.5fr 1.3fr .8fr auto}
  .adm-subs #adm-trial-form{grid-template-columns:minmax(0,320px) auto;justify-content:start}
}


@media (max-width:1150px){
  .adm-subs .adm-table-wrap{overflow:visible;border:0;border-radius:0}
  .adm-subs .adm-table{min-width:0;background:none}
  .adm-subs .adm-table thead{display:none}
  .adm-subs .adm-table,.adm-subs .adm-table tbody,.adm-subs .adm-table tr,.adm-subs .adm-table td{display:block;width:100%}
  .adm-subs .adm-table tr{margin-bottom:12px;padding:6px 14px;border-radius:16px;border:1px solid var(--card-border);
    background:linear-gradient(160deg,var(--card-top),var(--card-bottom))}
  .adm-subs .adm-table td{display:flex;align-items:center;justify-content:space-between;gap:14px;
    padding:9px 0;border-bottom:1px solid var(--divider-subtle);text-align:right}
  .adm-subs .adm-table td:last-child{border-bottom:0}
  .adm-subs .adm-table td::before{content:attr(data-label);flex:0 0 auto;text-align:left;color:var(--text-muted);
    font-size:.7rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
  .adm-subs .adm-table td .cell{min-width:0}
  /* Identity / title cell reads as the card heading, not a right-aligned value */
  .adm-subs .adm-table td:first-child{flex-direction:column;align-items:flex-start;gap:3px;text-align:left;padding-top:12px}
  .adm-subs .adm-table td:first-child .cell{overflow-wrap:anywhere;line-height:1.5}
  /* Actions: full-width tap row, buttons share the space and never crush */
  .adm-subs .adm-table td:last-child .cell{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;flex:1 1 auto}
  .adm-subs .adm-table td:last-child .adm-mini{flex:1 1 96px;min-width:0;margin:0}
}

@media (min-width:720px) and (max-width:1150px){
  .adm-subs .adm-table tbody{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}
  .adm-subs .adm-table tr{margin-bottom:0}
}
@media (max-width:719px){
  .adm-subs .adm-form-actions .adm-btn{flex:1 1 100%}
  .adm-subs .adm-empty{padding:20px 14px}
}

</style>
  <section class="adm-card adm-subs"><h2><span class="ic">${icon('bookmark', 19)}</span>Subscription plans
    <span class="adm-pill">${plans.filter((pl) => pl.active !== false).length} active</span></h2>
    <p class="sub">${plansFallback
      ? 'Showing the two built-in plans from Settings (Pro Monthly / Pro Yearly) — a plans database is not connected yet, so custom plans cannot be added. Price and active state still save.'
      : 'Plans users can buy. Inactive plans stay hidden from checkout.'}</p>
    <form class="adm-form" id="adm-plan-form">
      <div class="adm-field"><label for="pl-name">Plan name *</label>
        <input id="pl-name" required maxlength="80" placeholder="e.g. Pro Monthly" value="${esc(editing.name || '')}"
          ${editing.fallback ? 'readonly' : ''} /></div>
      <div class="adm-field"><label for="pl-price">Price (${esc(s.currency)}) *</label>
        <input id="pl-price" type="number" inputmode="numeric" min="0" step="1" required placeholder="99" value="${esc(editing.price ?? '')}" /></div>
      <div class="adm-field"><label for="pl-days">Duration (days) *</label>
        <input id="pl-days" type="number" inputmode="numeric" min="1" step="1" required placeholder="30" value="${esc(editing.durationDays ?? '')}"
          ${editing.fallback ? 'readonly' : ''} /></div>
      <div class="adm-field"><label for="pl-active">Status</label>
        <select id="pl-active">
          <option value="1" ${editing.active !== false ? 'selected' : ''}>Active — shown at checkout</option>
          <option value="0" ${editing.active === false ? 'selected' : ''}>Inactive — hidden</option>
        </select></div>
      <div class="adm-field full"><label for="pl-benefits">Benefits (one per line)</label>
        <textarea id="pl-benefits" placeholder="No download countdown&#10;Ad-free experience&#10;Priority support">${esc(planBenefits(editing).join('\n'))}</textarea>
        ${editing.fallback ? '<div class="hint">Built-in plan: name/duration are fixed; price, status and benefits save to Settings.</div>' : ''}</div>
      <div class="adm-form-actions full">
        <button type="submit" class="adm-btn gold">${state.editingPlanId ? 'Save plan' : 'Add plan'}</button>
        ${state.editingPlanId ? '<button type="button" class="adm-btn" id="pl-cancel">Cancel editing</button>' : ''}
      </div></form>
    ${planRows}</section>
  <section class="adm-card adm-subs"><h2><span class="ic">${icon('users', 19)}</span>Subscribers
    <span class="adm-pill on">${subs.filter((x) => subStatus(x) === 'active').length} active</span>
    <span class="adm-pill warn">${subs.filter((x) => subStatus(x) !== 'active').length} expired/cancelled</span></h2>
    <p class="sub">${state.subscriptions === null
      ? 'Derived from users with Pro / a Pro expiry date — a subscriptions database is not connected yet.'
      : 'Every subscription on record.'}
    When a subscription expires or is cancelled, the user is shown reverted to Free and Pro benefits stop.</p>
    <form class="adm-form" id="adm-grant-form">
      <div class="adm-field"><label for="gr-user">User</label>
        <select id="gr-user" required>
          <option value="">Choose a user…</option>
          ${state.users.map((u) => `<option value="${esc(idOf(u))}">${esc(u.name || 'Unnamed')} — ${esc(u.email || '')}${isProUser(u) ? ' (Pro)' : ''}</option>`).join('')}
        </select></div>
      <div class="adm-field"><label for="gr-plan">Plan</label>
        <select id="gr-plan">${plans.map((pl) =>
          `<option value="${esc(idOf(pl))}" data-days="${esc(pl.durationDays ?? 30)}" data-name="${esc(pl.name || 'Pro')}">${esc(pl.name || 'Pro')} — ${money(pl.price)} / ${esc(pl.durationDays ?? 30)}d</option>`).join('')}
          <option value="custom" data-days="30" data-name="Pro (manual)">Custom days…</option></select></div>
      <div class="adm-field"><label for="gr-days">Days to grant / extend</label>
        <input id="gr-days" type="number" inputmode="numeric" min="1" step="1" value="${esc(plans[0]?.durationDays ?? 30)}" required />
        <div class="hint">Extends from the current expiry if still active, otherwise from today.</div></div>
      <div class="adm-form-actions">
        <button type="submit" class="adm-btn gold">Grant / extend Pro</button></div>
    </form>
    ${subRows}</section>
  <section class="adm-card adm-subs"><h2><span class="ic">${icon('settings', 19)}</span>Trial &amp; Pro benefits</h2>
    <p class="sub">Free-trial length for new Pro users, and what Pro actually unlocks.</p>
    <form class="adm-form" id="adm-trial-form">
      <div class="adm-field"><label for="tr-days">Trial days</label>
        <input id="tr-days" type="number" inputmode="numeric" min="0" step="1" value="${esc(s.trialDays)}" />
        <div class="hint">0 = no free trial.</div></div>
      <div class="adm-form-actions">
        <button type="submit" class="adm-btn gold">Save trial days</button></div>
    </form>
    <div class="adm-method"><div><b>No download countdown</b>
      <p>Pro users skip the download waiting-page countdown.</p></div>
      <button type="button" class="adm-switch sm" data-benefit="noCountdown" role="switch"
        aria-checked="${s.proBenefits.noCountdown}" aria-label="No download countdown benefit"></button></div>
    <div class="adm-method"><div><b>Ad-free</b>
      <p>Pro users see no ads / ad placeholders anywhere.</p></div>
      <button type="button" class="adm-switch sm" data-benefit="adFree" role="switch"
        aria-checked="${s.proBenefits.adFree}" aria-label="Ad-free benefit"></button></div>
  </section>`;
}

export function bind(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  /* Subscriptions */
  async function refreshSubs() {
    await refreshList('users', listUsers);
    try {
      if (typeof dsExtra.listPlans === 'function') {
        const pl = await dsExtra.listPlans(); if (Array.isArray(pl)) state.plans = pl;
      }
      if (typeof dsExtra.listSubscriptions === 'function') {
        const sb = await dsExtra.listSubscriptions();
        if (Array.isArray(sb)) state.subscriptions = sb;
      }
    } catch { /* keep current */ }
  }
  async function grantPro(userId, days, planName, planId = '', amount = 0) {
    const user = state.users.find((u) => idOf(u) === userId);
    if (!user) throw new Error('Choose a user first.');
    const curEnd = user.proUntil ? new Date(
      typeof user.proUntil === 'object' && user.proUntil.seconds
        ? user.proUntil.seconds * 1000 : user.proUntil).getTime() : 0;
    const startAt = Date.now();
    const endAt = Math.max(startAt, curEnd || 0) + days * 86400000;
    await updateUser(userId, {
      role: user.role === 'admin' ? 'admin' : 'pro', isPro: true,
      proUntil: endAt, proSince: user.proSince || startAt,
      proPlan: planName, subscriptionStatus: 'active'
    });
    if (typeof dsExtra.saveSubscription === 'function') {
      const existing = (state.subscriptions || []).find((x) => String(x.userId) === userId);
      await dsExtra.saveSubscription({
        ...(existing && idOf(existing) ? { id: idOf(existing) } : {}),
        userId, name: user.name || '', email: user.email || '',
        planId, planName, amount, currency: state.settings.currency,
        mode: state.settings.razorpayMode,
        startedAt: startAt, expiresAt: endAt, status: 'active'
      });
    }
    return endAt;
  }
  panel.querySelector('#adm-plan-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = panel.querySelector('#pl-name').value.trim();
    const price = num(panel.querySelector('#pl-price').value, NaN);
    const durationDays = num(panel.querySelector('#pl-days').value, NaN);
    const active = panel.querySelector('#pl-active').value === '1';
    const benefits = panel.querySelector('#pl-benefits').value
      .split('\n').map((x) => x.trim()).filter(Boolean);
    if (!name || !Number.isFinite(price) || price < 0 ||
        !Number.isFinite(durationDays) || durationDays < 1) {
      showToast('Plan needs a name, a valid price and duration of 1+ days.'); return;
    }
    const btn = e.target.querySelector('[type="submit"]'); btn.disabled = true;
    try {
      if (state.plans === null) {
        if (!['monthly', 'yearly'].includes(state.editingPlanId)) {
          showToast('Custom plans need the plans database — edit Pro Monthly/Yearly, or connect Firebase first.');
          btn.disabled = false; return;
        }
        const key = state.editingPlanId;
        const ok = await persistSettings({
          [key === 'monthly' ? 'proMonthly' : 'proYearly']: price,
          proPlansActive: { ...state.settings.proPlansActive, [key]: active },
          proBenefits: {
            noCountdown: benefits.some((b) => /countdown/i.test(b)),
            adFree: benefits.some((b) => /ad[- ]?free/i.test(b))
          }
        }, 'Plan saved to Settings');
        if (!ok) { btn.disabled = false; return; }
      } else {
        if (typeof dsExtra.savePlan !== 'function') throw new Error('savePlan is not available in dataService yet.');
        await dsExtra.savePlan({
          ...(state.editingPlanId ? { id: state.editingPlanId } : {}),
          name, price, durationDays, benefits, active
        });
        showToast(state.editingPlanId ? 'Plan updated' : 'Plan added');
        await refreshSubs();
      }
      state.editingPlanId = '';
    } catch (err) { showToast(err?.message || 'Could not save this plan.'); }
    if (alive()) renderPanel();
  });
  panel.querySelector('#pl-cancel')?.addEventListener('click', () => {
    state.editingPlanId = ''; renderPanel();
  });
  panel.querySelectorAll('[data-plan-edit]').forEach((btn) =>
    btn.addEventListener('click', () => {
      state.editingPlanId = btn.dataset.planEdit; renderPanel();
      panel.querySelector('#pl-name')?.focus();
      panel.scrollIntoView({ block: 'start' });
    }));
  panel.querySelectorAll('[data-plan-active]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const id = btn.dataset.planActive;
      const plan = currentPlans(state).find((pl) => idOf(pl) === id);
      if (!plan) return;
      btn.disabled = true;
      try {
        if (state.plans === null) {
          await persistSettings({
            proPlansActive: { ...state.settings.proPlansActive, [id]: plan.active === false }
          }, `Plan ${plan.active === false ? 'activated' : 'deactivated'}`);
        } else {
          if (typeof dsExtra.savePlan !== 'function') throw new Error('savePlan is not available in dataService yet.');
          await dsExtra.savePlan({ ...plan, active: plan.active === false });
          showToast(`Plan ${plan.active === false ? 'activated' : 'deactivated'}`);
          await refreshSubs();
        }
      } catch (err) { showToast(err?.message || 'Could not update this plan.'); }
      if (alive()) renderPanel();
    }));
  panel.querySelectorAll('[data-plan-del]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const id = btn.dataset.planDel;
      const plan = currentPlans(state).find((pl) => idOf(pl) === id);
      if (!await confirmBox('Delete this plan?',
        `“${plan?.name || 'This plan'}” will no longer be offered. Existing subscribers keep Pro until their expiry.`)) return;
      btn.disabled = true;
      try {
        if (typeof dsExtra.deletePlan !== 'function') throw new Error('deletePlan is not available in dataService yet.');
        await dsExtra.deletePlan(id);
        if (state.editingPlanId === id) state.editingPlanId = '';
        showToast('Plan deleted');
        await refreshSubs();
      } catch (err) { showToast(err?.message || 'Could not delete this plan.'); }
      if (alive()) renderPanel();
    }));
  const grPlan = panel.querySelector('#gr-plan');
  grPlan?.addEventListener('change', () => {
    const opt = grPlan.selectedOptions[0];
    const daysEl = panel.querySelector('#gr-days');
    if (opt && daysEl) daysEl.value = opt.dataset.days || 30;
  });
  panel.querySelector('#adm-grant-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const userId = panel.querySelector('#gr-user').value;
    const days = num(panel.querySelector('#gr-days').value, NaN);
    const planOpt = grPlan?.selectedOptions[0];
    const planName = planOpt?.dataset.name || 'Pro';
    const planObj = currentPlans(state).find((pl) => idOf(pl) === grPlan?.value);
    if (!userId) { showToast('Choose a user to grant Pro.'); return; }
    if (!Number.isFinite(days) || days < 1) { showToast('Enter days (1 or more).'); return; }
    const btn = e.target.querySelector('[type="submit"]'); btn.disabled = true;
    try {
      const endAt = await grantPro(userId, days, planName, planObj ? idOf(planObj) : '', planObj?.price || 0);
      showToast(`Pro granted until ${fmtDate(endAt)}`);
      await refreshSubs();
    } catch (err) { showToast(err?.message || 'Could not grant Pro.'); }
    if (alive()) renderPanel();
  });
  panel.querySelectorAll('[data-sub-extend]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      try {
        const sub = currentSubscribers(state).find((x) => x.userId === btn.dataset.subExtend);
        const endAt = await grantPro(btn.dataset.subExtend, 30, sub?.planName || 'Pro', sub?.planId || '', sub?.amount || 0);
        showToast(`Pro extended until ${fmtDate(endAt)}`);
        await refreshSubs();
      } catch (err) { showToast(err?.message || 'Could not extend Pro.'); }
      if (alive()) renderPanel();
    }));
  panel.querySelectorAll('[data-sub-cancel]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const userId = btn.dataset.subCancel;
      const user = state.users.find((u) => idOf(u) === userId);
      if (!await confirmBox('Cancel Pro for this user?',
        `${user?.name || 'This user'} (${user?.email || ''}) will immediately revert to Free and lose Pro benefits.`, 'Cancel Pro')) return;
      btn.disabled = true;
      try {
        await updateUser(userId, {
          role: user?.role === 'admin' ? 'admin' : 'user', isPro: false,
          proUntil: Date.now(), subscriptionStatus: 'cancelled'
        });
        if (typeof dsExtra.saveSubscription === 'function') {
          const existing = (state.subscriptions || []).find((x) => String(x.userId) === userId);
          await dsExtra.saveSubscription({
            ...(existing && idOf(existing) ? { id: idOf(existing) } : {}),
            userId, name: user?.name || '', email: user?.email || '',
            planId: existing?.planId || '', planName: existing?.planName || user?.proPlan || 'Pro',
            amount: existing?.amount || 0, currency: state.settings.currency,
            startedAt: existing ? subStart(existing) : (user?.proSince ?? Date.now()),
            expiresAt: Date.now(), status: 'cancelled'
          });
        }
        showToast('Pro cancelled — user reverted to Free');
        await refreshSubs();
      } catch (err) { showToast(err?.message || 'Could not cancel Pro.'); }
      if (alive()) renderPanel();
    }));
  panel.querySelector('#adm-trial-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const days = Math.max(0, num(panel.querySelector('#tr-days').value, 0));
    const ok = await persistSettings({ trialDays: days },
      days ? `Free trial set to ${days} days` : 'Free trial switched off');
    if (ok && alive()) renderPanel();
  });
  panel.querySelectorAll('[data-benefit]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const key = btn.dataset.benefit;
      const next = !state.settings.proBenefits[key];
      btn.disabled = true;
      await persistSettings(
        { proBenefits: { ...state.settings.proBenefits, [key]: next } },
        `${key === 'noCountdown' ? 'No-countdown' : 'Ad-free'} benefit ${next ? 'ON' : 'OFF'}`);
      if (alive()) renderPanel();
    }));
}
