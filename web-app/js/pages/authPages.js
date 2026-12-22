/**
 * Login / Signup pages (/login, /signup) — LOCAL accounts only.
 * There is no backend: accounts live in this browser's localStorage.
 * Studio split layout: brand/visual panel + form panel.
 * Google button: real Firebase Google sign-in when Firebase is
 * configured; in demo mode it signs in a clearly-labelled demo Google
 * account (nothing leaves the browser). Facebook/GitHub are UI only
 * (coming-soon toast) — never fake auth.
 */
import { authStore } from '../store/authStore.js?v=20261222c';
import {
  isDemoMode, getSettings, findReferrerByCode, applyReferral, normalizeReferralCode
} from '../services/dataService.js?v=20261222c';
import { icon, escapeHtml } from '../utils/format.js?v=20261222c';
import { updatePageSeo } from '../utils/seo.js?v=20261222c';
import { showToast } from '../components/ui.js?v=20261222c';
import { ACCOUNT_CSS } from './accountStyles.js?v=20261222c';

const REMEMBER_KEY = 'libravault_remember_email_v1';

/* Analytics: fire-and-forget, NO PII — never send email, name, or
   user id, only the event name and sign-in method. The shared
   analytics service is lazy-loaded so a missing/blocked module can
   never break login/signup. */
let analyticsPromise = null;
function trackEvent(name, params = {}) {
  try {
    const globalTrack = globalThis.LibraVaultAnalytics?.trackEvent || globalThis.trackEvent;
    if (typeof globalTrack === 'function') {
      Promise.resolve(globalTrack(name, params)).catch(() => {});
      return;
    }
    if (!analyticsPromise) {
      analyticsPromise = import('../services/analyticsService.js?v=20261222c')
        .catch(() => import('../services/analytics.js?v=20261222c'))
        .catch(() => null);
    }
    analyticsPromise.then((mod) => {
      try {
        const fn = mod?.trackEvent || mod?.default?.trackEvent;
        if (typeof fn === 'function') Promise.resolve(fn(name, params)).catch(() => {});
      } catch { /* analytics must never break auth */ }
    });
  } catch { /* analytics must never break auth */ }
}

/* Small inline glyphs not in the shared icon set. */
const glyph = (paths, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const GLYPH = {
  user: glyph('<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'),
  mail: glyph('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>'),
  eye: glyph('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: glyph('<path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 8 10 8a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 8 10 8a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/>'),
  arrow: glyph('<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>', 18)
};

const SOCIAL = [
  {
    name: 'Google',
    svg: `<svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.57-5.16 3.57-8.81z"/><path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.92l-3.87-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.29v3.1A11.99 11.99 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.27 14.27A7.2 7.2 0 0 1 4.89 12c0-.79.14-1.56.38-2.27V6.63H1.29a12 12 0 0 0 0 10.74l3.98-3.1z"/><path fill="#EA4335" d="M12 4.77c1.76 0 3.35.61 4.6 1.8l3.42-3.42A11.98 11.98 0 0 0 12 0 11.99 11.99 0 0 0 1.29 6.63l3.98 3.1C6.22 6.88 8.87 4.77 12 4.77z"/></svg>`
  },
  {
    name: 'Facebook',
    svg: `<svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><path fill="#1877F2" opacity=".16" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z"/><path fill="#1877F2" d="M13.5 21.9v-7.4h2.48l.37-2.88H13.5V9.78c0-.83.23-1.4 1.43-1.4h1.53V5.8c-.27-.04-1.18-.12-2.24-.12-2.21 0-3.73 1.35-3.73 3.83v2.11H8v2.88h2.49v7.4a10 10 0 0 0 3.01 0z"/></svg>`
  },
  {
    name: 'GitHub',
    svg: `<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55v-2.15c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.19 1.76 1.19 1.03 1.75 2.69 1.25 3.34.95.1-.74.4-1.25.72-1.53-2.55-.29-5.23-1.28-5.23-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.25 1.27.41.36 1.08 0 2.15 0 1.55-.01 2.8-.01 3.18 0 .31.21.67.8.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z"/></svg>`
  }
];

function safeNext(query) {
  const next = query?.get?.('next') || '';
  return next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard';
}

function visualPanel(isSignup) {
  const tiles = [
    ['books', 'Books', 'var(--accent-books)'],
    ['audio', 'Audiobooks', 'var(--accent-audio)'],
    ['video', 'Cinema', 'var(--accent-video)'],
    ['images', 'Visuals', 'var(--accent-images)']
  ].map(([ic, label, accent], i) => `
        <div class="auth-tile" style="--tile-accent:${accent};--d:${0.25 + i * 0.09}s">
          <span class="auth-tile-ic">${icon(ic, 20)}</span><span>${label}</span>
        </div>`).join('');
  const feats = [
    'Bookmarks, watch later & history in one place',
    'Pick up every book, film and audiobook where you left off',
    'A reading goal that keeps your streak alive'
  ].map((t, i) => `
        <li style="--d:${0.55 + i * 0.09}s"><span class="auth-feat-ic">${icon('check', 13)}</span>${t}</li>`).join('');
  return `
    <aside class="auth-visual" aria-hidden="true">
      <div class="auth-visual-glow"></div>
      <div class="auth-visual-grid"></div>
      <div class="auth-visual-inner">
        <div class="auth-brand"><span class="auth-brand-mark">L</span><span class="auth-brand-name">Libra<em>Vault</em></span></div>
        <h2 class="auth-visual-title">${isSignup ? 'Your library,<br/><em>beautifully kept.</em>' : 'Welcome back to<br/><em>your vault.</em>'}</h2>
        <p class="auth-visual-sub">Open books, audiobooks, cinema and visual archives — gathered into one quiet, personal shelf.</p>
        <div class="auth-tiles">${tiles}</div>
        <ul class="auth-feats">${feats}</ul>
      </div>
    </aside>`;
}

function renderAuthPage({ root, navigate, query }, mode) {
  const isSignup = mode === 'signup';
  const next = safeNext(query);
  // Referral invite link: /signup?ref=CODE (kept across login↔signup).
  const refCode = normalizeReferralCode(query?.get?.('ref') || '');
  const refQuery = refCode ? `&ref=${encodeURIComponent(refCode)}` : '';

  if (authStore.currentUser()) { navigate('/dashboard', { replace: true }); return; }

  updatePageSeo({
    title: `${isSignup ? 'Create local account' : 'Log in'} | LibraVault`,
    description: 'LibraVault local account — stored only in your browser, no server, no tracking.'
  });

  const firstAccount = isSignup && !authStore.hasAnyUser();
  let remembered = '';
  try { remembered = localStorage.getItem(REMEMBER_KEY) || ''; } catch {}

  root.innerHTML = `
  <style>${ACCOUNT_CSS}</style>
  <div class="auth-shell">
    ${visualPanel(isSignup)}
    <section class="auth-panel">
      <form class="auth-form" id="auth-form" novalidate>
        <div class="auth-head" style="--d:.08s">
          <span class="auth-eyebrow">${icon('lock', 13)} ${isSignup ? 'Create account' : 'Log in'}</span>
          <h1>${isSignup ? 'Create your account' : 'Welcome back'}</h1>
          <p>${isSignup
            ? 'One account for your dashboard — bookmarks, watch later, history and your reading goal.'
            : 'Log in to continue to your LibraVault dashboard.'}</p>
        </div>

        <div class="auth-social" style="--d:.16s">
          ${SOCIAL.map((s) => s.name === 'Google' ? `
          <button type="button" class="auth-social-btn" id="auth-google-btn"
            aria-label="Continue with Google${isDemoMode() ? ' (demo account — Firebase not connected yet)' : ''}">
            <span style="display:inline-flex;flex-shrink:0">${s.svg}</span><span>Google</span>${isDemoMode() ? '<span style="flex-shrink:0;font-size:.62rem;font-weight:800;letter-spacing:.08em;padding:2px 7px;border-radius:999px;color:var(--brand-gold,#9a7b1c);border:1px solid var(--brand-gold-border,rgba(201,162,39,.45))">DEMO</span>' : ''}
          </button>` : `
          <button type="button" class="auth-social-btn" data-social="${s.name}" aria-label="Continue with ${s.name} (coming soon)">
            ${s.svg}<span>${s.name}</span>
          </button>`).join('')}
          ${isDemoMode() ? '<p style="grid-column:1/-1;margin:2px 0 0;font-size:.76rem;line-height:1.5;color:var(--text-muted,#8a7a5c)">Google sign-in needs Firebase connect for real accounts — in demo mode it opens a labelled demo Google account stored only in this browser.</p>' : ''}
        </div>

        <div class="auth-divider" style="--d:.22s" aria-hidden="true"><span>or continue with email</span></div>

        <div class="auth-error" id="auth-error" role="alert"></div>

        ${isSignup && refCode ? '<div data-ref-banner style="margin-top:16px"></div>' : ''}

        ${isSignup ? `
        <div class="auth-field" style="--d:.28s">
          <label for="auth-name">Your name</label>
          <div class="auth-input">
            <span class="auth-input-ic">${GLYPH.user}</span>
            <input id="auth-name" name="name" type="text" autocomplete="name" placeholder="e.g. Jahanur Miah" required />
          </div>
        </div>` : ''}

        <div class="auth-field" style="--d:.34s">
          <label for="auth-email">Email</label>
          <div class="auth-input">
            <span class="auth-input-ic">${GLYPH.mail}</span>
            <input id="auth-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" required />
          </div>
        </div>

        <div class="auth-field" style="--d:.4s">
          <label for="auth-password">Password</label>
          <div class="auth-input">
            <span class="auth-input-ic">${icon('lock', 18)}</span>
            <input id="auth-password" name="password" type="password"
              autocomplete="${isSignup ? 'new-password' : 'current-password'}"
              placeholder="${isSignup ? 'At least 6 characters' : 'Your password'}" required />
            <button type="button" class="auth-eye" id="auth-eye" aria-label="Show password" aria-pressed="false">${GLYPH.eye}</button>
          </div>
          ${isSignup ? `<div class="auth-strength" id="auth-strength" data-score="0" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
          <p class="auth-hint" id="auth-strength-label">Use 6+ characters — a mix of letters and numbers is stronger.</p>` : ''}
        </div>

        <div class="auth-row" style="--d:.46s">
          <label class="auth-check">
            <input type="checkbox" id="auth-remember" ${remembered || !isSignup ? 'checked' : ''} />
            <span class="auth-check-box">${icon('check', 12)}</span>
            <span>Remember me</span>
          </label>
          ${isSignup ? '' : '<button type="button" class="auth-forgot" id="auth-forgot">Forgot password?</button>'}
        </div>

        <button class="auth-submit" id="auth-submit" type="submit" style="--d:.52s">
          <span class="auth-submit-label">${isSignup ? 'Create account' : 'Log in'}</span>
          <span class="auth-submit-arrow">${GLYPH.arrow}</span>
        </button>

        <p class="auth-local-note">${isDemoMode() ? 'Demo mode — accounts are stored only in this browser.' : 'Your account syncs securely across devices.'}${firstAccount ? ' First account becomes the admin (<b>/admin</b>).' : ''}</p>

        ${!isSignup && isDemoMode() ? `
        <div class="auth-demo" style="--d:.58s;margin-top:16px;padding:14px 16px;border-radius:14px;
          border:1px dashed var(--brand-gold-border,rgba(201,162,39,.45));
          background:var(--brand-gold-soft,rgba(201,162,39,.08))">
          <p style="margin:0 0 4px;font-size:.78rem;font-weight:800;letter-spacing:.1em;
            text-transform:uppercase;color:var(--brand-gold,#9a7b1c)">Demo accounts — tap to fill</p>
          <p style="margin:0 0 10px;font-size:.82rem;line-height:1.5;color:var(--text-secondary,#6b5d43)">
            Explore LibraVault instantly. Admin sees the full dashboard, Pro unlocks member benefits.</p>
          ${[
            ['Admin', 'admin@libravault.demo', 'admin123'],
            ['Pro', 'pro@libravault.demo', 'pro123'],
            ['User', 'user@libravault.demo', 'user123']
          ].map(([label, email, pass]) => `
          <button type="button" data-demo-email="${email}" data-demo-pass="${pass}"
            style="display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;
              padding:9px 12px;margin-top:7px;border-radius:10px;cursor:pointer;font:inherit;text-align:left;
              color:var(--text-primary,#221a0d);background:var(--bg-surface,rgba(255,255,255,.6));
              border:1px solid var(--card-border,rgba(127,127,127,.25))">
            <span style="flex:0 0 auto;font-size:.68rem;font-weight:800;letter-spacing:.08em;
              padding:3px 8px;border-radius:999px;color:var(--brand-gold,#9a7b1c);
              border:1px solid var(--brand-gold-border,rgba(201,162,39,.45))">${label.toUpperCase()}</span>
            <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.86rem">${email}</span>
            <span style="margin-left:auto;flex:0 0 auto;font-size:.82rem;color:var(--text-muted,#8a7a5c)">${pass}</span>
          </button>`).join('')}
        </div>` : ''}

        <p class="auth-switch">
          ${isSignup
            ? `Already have an account? <a href="/login?next=${encodeURIComponent(next)}${refQuery}" data-nav>Log in</a>`
            : `New here? <a href="/signup?next=${encodeURIComponent(next)}${refQuery}" data-nav>Create an account</a>`}
        </p>
      </form>
    </section>
  </div>`;

  const form = root.querySelector('#auth-form');
  const errorBox = root.querySelector('#auth-error');
  const submit = root.querySelector('#auth-submit');
  const submitLabel = submit.querySelector('.auth-submit-label');
  const emailInput = root.querySelector('#auth-email');
  const passwordInput = root.querySelector('#auth-password');
  const rememberBox = root.querySelector('#auth-remember');

  if (remembered && !isSignup) emailInput.value = remembered;

  // Referral banner: validate the invite code up front so a bad link
  // is explained before signup, never a dead end after it.
  if (isSignup && refCode) {
    const banner = root.querySelector('[data-ref-banner]');
    const box = (inner, bad = false) => `
      <div style="padding:13px 15px;border-radius:14px;font-size:.88rem;line-height:1.6;
        border:1px dashed ${bad ? 'var(--brand-crimson,#b3261e)' : 'var(--brand-gold-border,rgba(201,162,39,.45))'};
        background:${bad ? 'rgba(179,38,30,.07)' : 'var(--brand-gold-soft,rgba(201,162,39,.08))'};
        color:var(--text-secondary,#6b5d43)">${inner}</div>`;
    if (banner) {
      banner.innerHTML = box(`Checking referral code <b>${escapeHtml(refCode)}</b>…`);
      (async () => {
        try {
          const referrer = await findReferrerByCode(refCode);
          if (!banner.isConnected) return;
          if (!referrer) {
            banner.innerHTML = box(
              `Referral code <b>${escapeHtml(refCode)}</b> wasn't found. ` +
              'You can still create your account — just without the referral bonus.', true);
            return;
          }
          const bonusDays = Math.max(0, Number(getSettings().referralBonusDays) || 0);
          banner.innerHTML = box(bonusDays > 0
            ? `🎁 Invited by <b>${escapeHtml(referrer.name || 'a reader')}</b> — ` +
              `sign up and you <b>both get ${bonusDays} days of Pro free</b>.`
            : `🎁 Invited by <b>${escapeHtml(referrer.name || 'a reader')}</b> — welcome to LibraVault!`);
        } catch {
          if (banner.isConnected) banner.innerHTML = '';
        }
      })();
    }
  }

  root.querySelectorAll('[data-demo-email]').forEach((btn) => {
    btn.addEventListener('click', () => {
      emailInput.value = btn.dataset.demoEmail;
      passwordInput.value = btn.dataset.demoPass;
      errorBox.classList.remove('show');
      submit.focus({ preventScroll: true });
      showToast('Demo credentials filled — tap Log in');
    });
  });

  root.querySelectorAll('[data-social]').forEach((btn) => {
    btn.addEventListener('click', () => {
      showToast(`${btn.dataset.social} sign-in is coming soon — use Google or your local account for now.`);
    });
  });

  root.querySelector('#auth-google-btn')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    if (btn.disabled) return;
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    errorBox.classList.remove('show');
    try {
      const { user, demo } = await authStore.loginWithGoogle();
      let referralNote = '';
      if (refCode) {
        try {
          const ref = await applyReferral({ code: refCode, newUser: user });
          if (ref.ok && ref.bonusDays > 0) {
            referralNote = ` 🎁 Referral bonus: ${ref.bonusDays} days of Pro added!`;
            await authStore.refresh().catch(() => {});
          }
        } catch { /* signed in either way */ }
      }
      // Success only; method only — no email/name/id (no PII).
      trackEvent(isSignup ? 'signup' : 'login', { method: 'google' });
      showToast(demo
        ? `Demo Google sign-in — welcome, ${user.name}. Connect Firebase for real Google accounts.${referralNote}`
        : `Welcome, ${user.name} (Google)${referralNote}`);
      navigate(next, { replace: true });
    } catch (err) {
      errorBox.textContent = err?.message || 'Google sign-in failed. Please try again.';
      errorBox.classList.remove('show');
      void errorBox.offsetWidth;
      errorBox.classList.add('show');
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
    }
  });

  root.querySelector('#auth-forgot')?.addEventListener('click', () => {
    showToast('Password recovery is not available for local accounts.');
  });

  const eyeBtn = root.querySelector('#auth-eye');
  eyeBtn.addEventListener('click', () => {
    const show = passwordInput.type === 'password';
    passwordInput.type = show ? 'text' : 'password';
    eyeBtn.innerHTML = show ? GLYPH.eyeOff : GLYPH.eye;
    eyeBtn.setAttribute('aria-pressed', String(show));
    eyeBtn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    passwordInput.focus({ preventScroll: true });
  });

  if (isSignup) {
    const bars = root.querySelectorAll('#auth-strength span');
    const label = root.querySelector('#auth-strength-label');
    const labels = [
      'Use 6+ characters — a mix of letters and numbers is stronger.',
      'Weak — add more characters.',
      'Fair — add numbers or symbols.',
      'Good password.',
      'Strong password.'
    ];
    passwordInput.addEventListener('input', () => {
      const v = passwordInput.value;
      let score = 0;
      if (v.length >= 6) score++;
      if (v.length >= 10) score++;
      if (/[a-zA-Z]/.test(v) && /\d/.test(v)) score++;
      if (/[^a-zA-Z0-9]/.test(v) && v.length >= 8) score++;
      bars.forEach((b, i) => b.classList.toggle('on', i < score));
      root.querySelector('#auth-strength').dataset.score = String(score);
      label.textContent = v ? labels[score] : labels[0];
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBox.classList.remove('show');
    submit.disabled = true;
    submit.classList.add('is-loading');
    submitLabel.textContent = isSignup ? 'Creating…' : 'Logging in…';
    try {
      const email = emailInput.value;
      const password = passwordInput.value;
      const user = isSignup
        ? await authStore.signup({ name: root.querySelector('#auth-name').value, email, password })
        : await authStore.login({ email, password });
      try {
        if (rememberBox.checked) localStorage.setItem(REMEMBER_KEY, String(email).trim().toLowerCase());
        else localStorage.removeItem(REMEMBER_KEY);
      } catch {}
      // Referral bonus: grants Pro days to BOTH the new account and
      // the referrer. A bad/self code never blocks the signup.
      let referralNote = '';
      if (isSignup && refCode) {
        try {
          const ref = await applyReferral({ code: refCode, newUser: user });
          if (ref.ok && ref.bonusDays > 0) {
            referralNote = ` 🎁 Referral bonus: ${ref.bonusDays} days of Pro added for you and ${ref.referrer?.name || 'your inviter'}!`;
            await authStore.refresh().catch(() => {});
          } else if (!ref.ok) {
            referralNote = ` ${ref.message || ''}`;
          }
        } catch { /* account is created either way */ }
      }
      // Success only; method only — no email/name/id (no PII).
      trackEvent(isSignup ? 'signup' : 'login', { method: 'email' });
      showToast(`Welcome${isSignup ? '' : ' back'}, ${user.name}${referralNote}`);
      navigate(next, { replace: true });
    } catch (err) {
      errorBox.textContent = err?.message || 'Something went wrong. Please try again.';
      errorBox.classList.remove('show');
      void errorBox.offsetWidth; /* restart shake */
      errorBox.classList.add('show');
      submit.disabled = false;
      submit.classList.remove('is-loading');
      submitLabel.textContent = isSignup ? 'Create account' : 'Log in';
    }
  });
}

export function renderLoginPage(ctx) { renderAuthPage(ctx, 'login'); }
export function renderSignupPage(ctx) { renderAuthPage(ctx, 'signup'); }
