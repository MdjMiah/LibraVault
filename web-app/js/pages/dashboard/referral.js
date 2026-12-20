/** Dashboard section: Invite friends, earn Pro (referral). */
import { icon, escapeHtml } from '../../utils/format.js?v=20261220a';
import { showToast } from '../../components/ui.js?v=20261220a';
import {
  getSettings, ensureReferralCode, buildReferralLink, listReferralsForUser
} from '../../services/dataService.js?v=20261220a';
import { fmtDate } from './shared.js?v=20261220a';

/* Scoped polish: visible focus ring on the readonly inputs (inline
   outline:none needs the shadow to show focus), copy/share buttons
   share the row evenly when they wrap under the input on phones, and
   referral cards are not links so they must not lift on hover. */
const REFERRAL_CSS = `
#dash-referral .dash-btn{min-height:48px}
#dash-referral input:focus{border-color:var(--brand-gold)!important;
  box-shadow:0 0 0 3px var(--brand-gold-soft)}
#dash-referral button:focus-visible,#dash-referral a:focus-visible{
  outline:2px solid var(--brand-gold);outline-offset:2px}
#dash-referral .ref-label{display:block;margin:0 0 6px;font-size:.8rem;
  font-weight:700;color:var(--text-secondary)}
#dash-referral .dash-item{min-width:0}
#dash-referral .dash-item>span{min-width:0}
#dash-referral .dash-item:hover{transform:none;border-color:var(--card-border)}
@media (max-width:560px){
  #dash-referral .ref-actions .dash-btn{flex:1 1 42%;justify-content:center;text-align:center}
}`;

export function render() {
  return `
    <section class="dash-section" id="dash-referral">
      <style>${REFERRAL_CSS}</style>
      <h2><span class="ic">${icon('users', 20)}</span>Invite friends, earn Pro</h2>
      <p class="sub" data-ref-sub>Share your referral link — when a friend signs up through it,
        you both get bonus Pro days.</p>
      <div data-ref-body>
        <div class="dash-empty">Loading your referral link…</div>
      </div>
    </section>`;
}

export function bind(root, { user, reloadSection }) {
  // Referral link/code + invited list fill in async; the rest of the
  // dashboard stays usable if the fetch ever fails.
  (async () => {
    const body = root.querySelector('[data-ref-body]');
    if (!body) return;
    const maskEmail = (email) => {
      const [name, domain] = String(email || '').split('@');
      if (!domain) return '';
      return `${(name || '?').charAt(0)}***@${domain}`;
    };
    const copyText = async (text, label) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(`${label} copied — share it with a friend!`);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); showToast(`${label} copied — share it with a friend!`); }
        catch { showToast(`Copy this ${label.toLowerCase()}: ${text}`); }
        ta.remove();
      }
    };
    try {
      const bonusDays = Math.max(0, Number(getSettings().referralBonusDays) || 0);
      const [code, referrals] = await Promise.all([
        ensureReferralCode(user),
        listReferralsForUser(user.id).catch(() => [])
      ]);
      if (!body.isConnected) return;
      const link = buildReferralLink(code, window.location.origin);
      const earned = referrals.reduce(
        (sum, r) => sum + (r.status === 'rewarded' ? Number(r.bonusDays) || 0 : 0), 0);
      const sub = root.querySelector('[data-ref-sub]');
      if (sub) {
        sub.textContent = bonusDays > 0
          ? `Share your referral link — when a friend signs up through it, you both get ${bonusDays} days of Pro free.`
          : 'Share your referral link — friends who sign up through it are listed here.';
      }
      const inputStyle = 'flex:1 1 220px;min-width:0;box-sizing:border-box;min-height:48px;' +
        'padding:12px 13px;border-radius:12px;font-size:16px;font-weight:700;' +
        'color:var(--text-primary);background:var(--input-bg);border:1px solid var(--card-border);outline:none';
      body.innerHTML = `
        <div style="display:grid;gap:14px">
          <div>
            <label class="ref-label" for="ref-link-input">Your referral link</label>
            <div class="ref-actions" style="display:flex;gap:9px;flex-wrap:wrap;align-items:stretch">
              <input id="ref-link-input" readonly value="${escapeHtml(link)}" style="${inputStyle}" />
              <button type="button" class="dash-btn gold" data-ref-copy-link>
                ${icon('copy', 15)} Copy link</button>
              <button type="button" class="dash-btn" data-ref-share>
                ${icon('share', 15)} Share</button>
            </div>
          </div>
          <div>
            <label class="ref-label" for="ref-code-input">Your referral code</label>
            <div class="ref-actions" style="display:flex;gap:9px;flex-wrap:wrap;align-items:stretch">
              <input id="ref-code-input" readonly value="${escapeHtml(code)}"
                style="${inputStyle};letter-spacing:.08em" />
              <button type="button" class="dash-btn" data-ref-copy-code>
                ${icon('copy', 15)} Copy code</button>
            </div>
          </div>
          <p style="margin:0;color:var(--text-secondary);font-size:.92rem;line-height:1.6;overflow-wrap:anywhere">
            <b style="color:var(--brand-gold)">${referrals.length}</b>
            friend${referrals.length === 1 ? '' : 's'} invited •
            <b style="color:var(--brand-gold)">${earned}</b> bonus Pro day${earned === 1 ? '' : 's'} earned
            ${user.proUntil && user.proUntil > Date.now()
              ? `• Pro active until <b>${fmtDate(user.proUntil)}</b>` : ''}
          </p>
          ${referrals.length ? `
          <div class="dash-grid">
            ${referrals.map((r) => `
            <div class="dash-item" style="cursor:default">
              <span>
                <span class="t">${escapeHtml(r.referredName || 'New reader')}</span>
                <span class="m">${escapeHtml(maskEmail(r.referredEmail))} • joined ${fmtDate(r.createdAt)}<br/>
                ${r.status === 'rewarded'
                  ? `🎁 +${Number(r.bonusDays) || 0} Pro days for both of you`
                  : 'Referral recorded'}</span>
              </span>
            </div>`).join('')}
          </div>` : `
          <div class="dash-empty">No referrals yet. Copy your link above and send it to a friend —
            your bonus Pro days land as soon as they create their account.</div>`}
        </div>`;
      body.querySelector('[data-ref-copy-link]')?.addEventListener('click', () => copyText(link, 'Referral link'));
      body.querySelector('[data-ref-copy-code]')?.addEventListener('click', () => copyText(code, 'Referral code'));
      body.querySelector('[data-ref-share]')?.addEventListener('click', async () => {
        const text = bonusDays > 0
          ? `Join me on LibraVault and we both get ${bonusDays} days of Pro free:`
          : 'Join me on LibraVault — books, audiobooks and cinema in one place:';
        if (navigator.share) {
          try { await navigator.share({ title: 'LibraVault', text, url: link }); }
          catch { /* user closed the share sheet */ }
        } else {
          copyText(link, 'Referral link');
        }
      });
      body.querySelectorAll('input[readonly]').forEach((input) =>
        input.addEventListener('click', () => input.select()));
    } catch {
      if (body.isConnected) {
        body.innerHTML = `<div class="dash-empty">Your referral link couldn't load just now.
          <br/><button type="button" class="dash-btn" data-ref-retry style="margin-top:12px;min-height:48px">Try again</button></div>`;
        body.querySelector('[data-ref-retry]')?.addEventListener('click', reloadSection);
      }
    }
  })();
}
