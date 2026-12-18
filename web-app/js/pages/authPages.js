/**
 * Login / Signup pages (/login, /signup) — LOCAL accounts only.
 * There is no backend: accounts live in this browser's localStorage.
 * The UI says so plainly; never present this as server security.
 */
import { authStore } from '../store/authStore.js?v=20261218d';
import { icon } from '../utils/format.js?v=20261218d';
import { updatePageSeo } from '../utils/seo.js?v=20261218d';
import { showToast } from '../components/ui.js?v=20261218d';
import { ACCOUNT_CSS } from './accountStyles.js?v=20261218d';

const LOCAL_NOTE = `
  <div class="acct-note" role="note">
    <b>Local account — this browser only.</b>
    LibraVault has no account server, so your account is stored only in
    this browser (localStorage). It will not sync to other devices, there
    is no email verification or password recovery, and clearing browser
    data deletes it. Your password is stored salted &amp; hashed
    (SHA-256), never in plain text — still, <b>do not reuse an important
    password here</b>.
  </div>`;

function safeNext(query) {
  const next = query?.get?.('next') || '';
  return next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard';
}

function renderAuthPage({ root, navigate, query }, mode) {
  const isSignup = mode === 'signup';
  const next = safeNext(query);

  if (authStore.currentUser()) { navigate('/dashboard', { replace: true }); return; }

  updatePageSeo({
    title: `${isSignup ? 'Create local account' : 'Log in'} | LibraVault`,
    description: 'LibraVault local account — stored only in your browser, no server, no tracking.'
  });

  const firstAccount = isSignup && !authStore.hasAnyUser();

  root.innerHTML = `
  <style>${ACCOUNT_CSS}</style>
  <div class="acct-wrap">
    <div class="acct-hero">
      <div class="eyebrow">${icon('lock', 14)} Local Account</div>
      <h1>${isSignup ? 'Create your account' : 'Welcome back'}</h1>
      <p>${isSignup
        ? 'One local account for your dashboard — bookmarks, watch later, history and reading goal, all in one place.'
        : 'Log in to your local LibraVault account on this browser.'}</p>
      ${LOCAL_NOTE}
      ${firstAccount ? `<div class="acct-note"><b>First account on this browser becomes the local admin</b> and can open the Admin Dashboard at <b>/admin</b>.</div>` : ''}
    </div>

    <form class="acct-card" id="auth-form" novalidate>
      <div class="acct-error" id="auth-error" role="alert"></div>
      ${isSignup ? `
      <div class="acct-field">
        <label for="auth-name">Your name</label>
        <input id="auth-name" name="name" type="text" autocomplete="name" placeholder="e.g. Jahanur Miah" required />
      </div>` : ''}
      <div class="acct-field">
        <label for="auth-email">Email</label>
        <input id="auth-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" required />
      </div>
      <div class="acct-field">
        <label for="auth-password">Password</label>
        <input id="auth-password" name="password" type="password"
          autocomplete="${isSignup ? 'new-password' : 'current-password'}"
          placeholder="${isSignup ? 'At least 6 characters' : 'Your local password'}" required />
      </div>
      <button class="acct-submit" id="auth-submit" type="submit">
        ${isSignup ? 'Create local account' : 'Log in'}
      </button>
      <p class="acct-switch">
        ${isSignup
          ? `Already have a local account? <a href="/login?next=${encodeURIComponent(next)}" data-nav>Log in</a>`
          : `New here? <a href="/signup?next=${encodeURIComponent(next)}" data-nav>Create a local account</a>`}
      </p>
    </form>
  </div>`;

  const form = root.querySelector('#auth-form');
  const errorBox = root.querySelector('#auth-error');
  const submit = root.querySelector('#auth-submit');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBox.classList.remove('show');
    submit.disabled = true;
    submit.textContent = isSignup ? 'Creating…' : 'Logging in…';
    try {
      const email = root.querySelector('#auth-email').value;
      const password = root.querySelector('#auth-password').value;
      const user = isSignup
        ? await authStore.signup({ name: root.querySelector('#auth-name').value, email, password })
        : await authStore.login({ email, password });
      showToast(`Welcome${isSignup ? '' : ' back'}, ${user.name}`);
      navigate(next, { replace: true });
    } catch (err) {
      errorBox.textContent = err?.message || 'Something went wrong. Please try again.';
      errorBox.classList.add('show');
      submit.disabled = false;
      submit.textContent = isSignup ? 'Create local account' : 'Log in';
    }
  });
}

export function renderLoginPage(ctx) { renderAuthPage(ctx, 'login'); }
export function renderSignupPage(ctx) { renderAuthPage(ctx, 'signup'); }
