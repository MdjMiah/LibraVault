/**
 * Important static pages: /about /contact /privacy /terms /dmca /faq
 * One shared shell (hero + card sections + cross-links) so every page
 * matches the featuresPage design, works in both themes, and never ends
 * in a dead end. Footer links to these routes are wired by the coordinator.
 *
 * NOTE for the site owner: CONTACT_EMAIL below is the public inbox shown on
 * Contact / Privacy / Terms / DMCA. Confirm that mailbox exists (or change
 * it here, in this one place) before relying on it for AdSense / DMCA mail.
 */
import { escapeHtml, icon } from '../utils/format.js?v=20261224b';
import { updatePageSeo } from '../utils/seo.js?v=20261224b';
import { showToast } from '../components/ui.js?v=20261224b';

const CONTACT_EMAIL = 'contact@ebookmela.co.in';
const LAST_UPDATED = '19 December 2026';
const mailto = (subject = '', body = '') =>
  `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ''}`;

const STYLE = `
<style>
  .sp-hero{text-align:center;padding:34px 18px 6px}
  .sp-hero .eyebrow{color:var(--brand-gold);letter-spacing:.18em;text-transform:uppercase;font-size:.72rem;font-weight:700}
  .sp-hero h1{font-size:clamp(1.7rem,4.5vw,2.6rem);margin:10px 0 8px;color:var(--text-primary)}
  .sp-hero p{color:var(--text-secondary);max-width:660px;margin:0 auto;line-height:1.65}
  .sp-updated{display:inline-block;margin-top:14px;color:var(--text-muted);font-size:.82rem;
    border:1px solid var(--card-border);border-radius:999px;padding:4px 12px;background:var(--pill-bg)}
  .sp-wrap{max-width:860px;margin:26px auto 8px;padding:0 4px}
  .sp-jump{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:0 0 20px}
  .sp-jump button{min-height:40px;padding:8px 15px;border-radius:999px;border:1px solid var(--card-border);
    background:var(--pill-bg);color:var(--text-secondary);font-weight:600;font-size:.84rem;cursor:pointer}
  .sp-jump button:hover{color:var(--brand-gold);border-color:var(--brand-gold-border)}
  .sp-card{padding:clamp(18px,3.5vw,28px);border-radius:18px;border:1px solid var(--card-border);margin:0 0 16px;
    background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow);scroll-margin-top:90px}
  .sp-card h2{display:flex;align-items:center;gap:10px;margin:0 0 12px;font-size:1.18rem;color:var(--text-primary)}
  .sp-card h2 .sp-ic{flex:0 0 38px;width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;
    color:var(--brand-gold);background:var(--brand-gold-soft);border:1px solid var(--brand-gold-border)}
  .sp-card h3{margin:18px 0 6px;font-size:1rem;color:var(--text-primary)}
  .sp-card p{margin:0 0 12px;color:var(--text-secondary);line-height:1.75}
  .sp-card p:last-child{margin-bottom:0}
  .sp-card ul,.sp-card ol{margin:0 0 12px;padding-left:22px;color:var(--text-secondary);line-height:1.75;display:grid;gap:7px}
  .sp-card li::marker{color:var(--brand-gold)}
  .sp-card a{color:var(--brand-gold);font-weight:600}
  .sp-card a:hover{text-decoration:underline}
  .sp-card strong{color:var(--text-primary)}
  .sp-callout{border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);border-radius:14px;
    padding:16px 18px;margin:0 0 14px;color:var(--text-secondary);line-height:1.7}
  .sp-callout strong{color:var(--text-primary)}
  .sp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(240px,100%),1fr));gap:14px;margin:4px 0 6px}
  .sp-tile{display:block;padding:18px;border-radius:16px;border:1px solid var(--card-border);background:var(--bg-surface);
    text-decoration:none;transition:border-color .2s,transform .2s}
  a.sp-tile:hover{border-color:var(--card-border-hover);transform:translateY(-2px);text-decoration:none}
  .sp-tile .sp-ic{width:42px;height:42px;border-radius:13px;display:flex;align-items:center;justify-content:center;
    color:var(--brand-gold);background:var(--brand-gold-soft);border:1px solid var(--brand-gold-border);margin-bottom:12px}
  .sp-tile h3{margin:0 0 6px;font-size:1rem;color:var(--text-primary)}
  .sp-tile p{margin:0;font-size:.9rem}
  .sp-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
  .sp-cross{text-align:center;color:var(--text-muted);margin:26px auto 10px;font-size:.9rem;line-height:2}
  .sp-cross a{color:var(--brand-gold);font-weight:600;padding:6px 2px}
  .sp-cross a:hover{text-decoration:underline}
  /* Contact form */
  .sp-form{display:grid;gap:14px;margin-top:4px}
  .sp-form label{display:grid;gap:6px;font-weight:600;color:var(--text-primary);font-size:.9rem}
  .sp-form input,.sp-form select,.sp-form textarea{width:100%;padding:12px 14px;border-radius:12px;
    border:1px solid var(--card-border);background:var(--input-bg);color:var(--text-primary);font:inherit;font-weight:400}
  .sp-form textarea{min-height:150px;resize:vertical;line-height:1.6}
  .sp-form input:focus,.sp-form select:focus,.sp-form textarea:focus{outline:2px solid var(--brand-gold);outline-offset:1px}
  .sp-form-row{display:grid;grid-template-columns:1fr 1fr;gap:14px}
  .sp-form-note{font-size:.85rem;color:var(--text-muted);line-height:1.6;margin:0}
  .sp-template{white-space:pre-wrap;word-break:break-word;font-family:var(--font-mono);font-size:.84rem;line-height:1.65;
    color:var(--text-secondary);background:var(--input-bg);border:1px solid var(--card-border);border-radius:14px;padding:16px 18px;margin:0 0 14px}
  /* FAQ accordion */
  .sp-faq-group{margin:0 0 22px}
  .sp-faq-group>h2{display:flex;align-items:center;gap:10px;font-size:1.15rem;color:var(--text-primary);margin:0 0 12px}
  .sp-faq{border:1px solid var(--card-border);border-radius:14px;margin:0 0 10px;overflow:hidden;
    background:linear-gradient(160deg,var(--card-top),var(--card-bottom))}
  .sp-faq summary{display:flex;align-items:center;gap:10px;min-height:52px;padding:14px 18px;cursor:pointer;
    font-weight:700;color:var(--text-primary);list-style:none}
  .sp-faq summary::-webkit-details-marker{display:none}
  .sp-faq summary .sp-chev{margin-left:auto;flex:0 0 auto;color:var(--brand-gold);transition:transform .2s;display:flex}
  .sp-faq[open ] summary .sp-chev{transform:rotate(90deg)}
  .sp-faq summary:hover{color:var(--brand-gold)}
  .sp-faq-body{padding:0 18px 16px;color:var(--text-secondary);line-height:1.75}
  .sp-faq-body p{margin:0 0 10px}.sp-faq-body p:last-child{margin-bottom:0}
  .sp-faq-body a{color:var(--brand-gold);font-weight:600}
  .sp-faq-body a:hover{text-decoration:underline}
  @media (max-width:560px){.sp-form-row{grid-template-columns:1fr}}
</style>`;

const section = (id, iconName, heading, html) => `
  <section class="sp-card" id="${id}" aria-labelledby="${id}-h">
    <h2 id="${id}-h"><span class="sp-ic">${icon(iconName, 19)}</span>${escapeHtml(heading)}</h2>
    ${html}
  </section>`;

const tile = (href, iconName, title, text, external = false) => `
  <a class="sp-tile" href="${href}"${external ? ' target="_blank" rel="noopener noreferrer"' : ' data-nav'}>
    <span class="sp-ic">${icon(iconName, 20)}</span>
    <h3>${escapeHtml(title)}</h3><p>${escapeHtml(text)}</p>
  </a>`;

const CROSS_LINKS = `
  <nav class="sp-cross" aria-label="More about LibraVault">
    <a href="/about" data-nav>About</a> ·
    <a href="/contact" data-nav>Contact</a> ·
    <a href="/faq" data-nav>FAQ</a> ·
    <a href="/blog" data-nav>Blog</a> ·
    <a href="/features" data-nav>Features</a> ·
    <a href="/privacy" data-nav>Privacy Policy</a> ·
    <a href="/terms" data-nav>Terms of Use</a> ·
    <a href="/dmca" data-nav>Copyright / DMCA</a>
  </nav>`;

function mount(root, { eyebrow, title, lead, updated = false, jump = [], body }) {
  root.innerHTML = `${STYLE}
  <section class="sp-hero fade-in-up">
    <div class="eyebrow">${escapeHtml(eyebrow)}</div>
    <h1>${escapeHtml(title)}</h1>
    <p>${lead}</p>
    ${updated ? `<span class="sp-updated">Last updated: ${LAST_UPDATED}</span>` : ''}
  </section>
  <div class="sp-wrap fade-in-up">
    ${jump.length ? `<div class="sp-jump" role="group" aria-label="On this page">
      ${jump.map(([id, label]) => `<button type="button" data-sp-jump="${id}">${escapeHtml(label)}</button>`).join('')}
    </div>` : ''}
    ${body}
    ${CROSS_LINKS}
  </div>`;
  root.querySelectorAll('[data-sp-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelector(`#${btn.dataset.spJump}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

async function copyText(text, okMsg) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(okMsg);
  } catch {
    showToast(`Copy this: ${text}`);
  }
}

/* ------------------------------------------------------------------ About */
export function renderAboutPage({ root }) {
  updatePageSeo({
    title: 'About | LibraVault',
    description: 'LibraVault is a free, local-first library for open books, audiobooks, classic cinema and images from the Internet Archive — no account needed.'
  });
  mount(root, {
    eyebrow: 'About LibraVault',
    title: 'Open knowledge, beautifully within reach',
    lead: 'LibraVault (ebookmela.co.in) is a free library and cinema for the open web: millions of public-domain and openly licensed books, audiobooks, films, images and software from the <strong>Internet Archive</strong>, organised so anyone can find, read, listen, watch and download in a few taps.',
    body: `
    ${section('about-what', 'books', 'What LibraVault is', `
      <p>The Internet Archive preserves an enormous public collection — classic literature, LibriVox audiobooks, public-domain cinema, historical images, old software and more. It is a treasure, but finding and enjoying something in it can feel like searching a warehouse. LibraVault is the reading room built in front of that warehouse: curated shelves, one clean search, an in-browser book reader, a chapter-by-chapter audio player, a cinema-style watch page, and honest licence badges on every work.</p>
      <div class="sp-grid">
        ${tile('/books', 'books', 'Books & Texts', 'Classic literature, history, science and more — read in the browser or download.')}
        ${tile('/audio', 'audio', 'Audiobooks & Audio', 'LibriVox classics and open audio, with chapters, speed control and a sleep timer.')}
        ${tile('/video', 'video', 'Cinema & Video', 'Public-domain films and open video collections in a proper watch page.')}
        ${tile('/images', 'images', 'Images & Software', 'High-resolution historical images and preserved software from the archive.')}
      </div>`)}
    ${section('about-how', 'explore', 'How it works', `
      <p>LibraVault does not host the books, films or audio itself. Your browser talks <strong>directly to archive.org</strong>: search results, covers, pages, streams and download files all come from the Internet Archive's public servers. LibraVault provides the interface — shelves, search filters, reader, players, your library and tools — on top of that open collection.</p>
      <ul>
        <li><strong>No account needed.</strong> Browse, read, listen, watch and download straight away.</li>
        <li><strong>Local-first.</strong> Bookmarks, Watch Later, history, reading goals and playback positions are saved privately in your own browser — see our <a href="/privacy" data-nav>Privacy Policy</a>.</li>
        <li><strong>Every device.</strong> Phones, tablets and desktops, in a dark “Obsidian” or light “Parchment” theme, and installable as an app (PWA).</li>
        <li><strong>Licences up front.</strong> Each work shows its licence (public domain, CC0, Creative Commons…) so you know what you may do with it before you download.</li>
      </ul>`)}
    ${section('about-principles', 'check', 'What we stand for', `
      <ul>
        <li><strong>Free access to open culture.</strong> Works that belong to everyone should be easy for everyone to reach — students, teachers, researchers and curious readers alike.</li>
        <li><strong>Respect for creators and rights holders.</strong> We surface licence information, link back to the source, and act on valid removal requests — see <a href="/dmca" data-nav>Copyright / DMCA</a>.</li>
        <li><strong>Privacy by design.</strong> Your library lives on your device. We do not sell personal data, ever.</li>
        <li><strong>No dead ends.</strong> Every page should lead somewhere useful; if something is missing, we would rather show you the next best shelf than an error.</li>
      </ul>
      <p>LibraVault is an independent project and is <strong>not affiliated with or endorsed by the Internet Archive</strong>. All archive content remains the property of its respective creators and rights holders, under each work's own licence.</p>`)}
    ${section('about-more', 'share', 'Explore more', `
      <p>See everything the app can do on the <a href="/features" data-nav>Features</a> page, follow each release on <a href="/updates" data-nav>Version &amp; Updates</a>, and read guides and reading lists on the <a href="/blog" data-nav>Blog</a>. If LibraVault helps you, you can support its upkeep via <a href="/donate" data-nav>Donate</a> or <a href="/pro" data-nav>LibraVault Pro</a> — the library itself stays free.</p>
      <div class="sp-actions">
        <a class="btn-gold" href="/" data-nav>${icon('explore', 17)} Start exploring</a>
        <a class="btn-glass" href="/contact" data-nav>Contact us</a>
        <a class="btn-glass" href="/faq" data-nav>Read the FAQ</a>
      </div>`)}`
  });
}

/* ---------------------------------------------------------------- Contact */
export function renderContactPage({ root }) {
  updatePageSeo({
    title: 'Contact | LibraVault',
    description: 'Contact the LibraVault team — questions, bug reports, feedback and copyright requests. Email contact@ebookmela.co.in.'
  });
  mount(root, {
    eyebrow: 'Contact',
    title: 'Talk to LibraVault',
    lead: 'Questions, bug reports, feature ideas or a copyright concern — write to us and a human will read it. The fastest route for most things is email.',
    body: `
    <div class="sp-grid" style="margin-bottom:16px">
      <div class="sp-tile">
        <span class="sp-ic">${icon('share', 20)}</span>
        <h3>Email us</h3>
        <p><a href="${mailto('LibraVault — hello')}">${CONTACT_EMAIL}</a><br>We aim to reply within 2–3 business days.</p>
        <div class="sp-actions"><button type="button" class="btn-glass" id="contact-copy-email">${icon('copy', 16)} Copy email</button></div>
      </div>
      ${tile('/dmca', 'lock', 'Copyright / removal', 'Rights holders: how to request removal of a work, and exactly what to send us.')}
      ${tile('/faq', 'search', 'Check the FAQ first', 'Downloads, Pro, Safe Mode and licences are answered there in seconds.')}
    </div>
    ${section('contact-form', 'share', 'Send a message', `
      <p>Fill this in and press send — it opens your own email app with the message ready, so nothing is uploaded to a server. If no email app opens, copy the address above and write to us directly.</p>
      <form class="sp-form" id="contact-form-el" novalidate>
        <div class="sp-form-row">
          <label>Your name
            <input id="cf-name" name="name" type="text" autocomplete="name" placeholder="e.g. Ayesha Rahman" required>
          </label>
          <label>Your email
            <input id="cf-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" required>
          </label>
        </div>
        <label>Topic
          <select id="cf-topic" name="topic">
            <option>General question</option>
            <option>Bug report</option>
            <option>Feature idea</option>
            <option>Copyright / DMCA removal</option>
            <option>Pro, products or donation</option>
            <option>Content request</option>
            <option>Other</option>
          </select>
        </label>
        <label>Message
          <textarea id="cf-message" name="message" placeholder="How can we help? For a bug, please include the page link, your device/browser, and what happened." required></textarea>
        </label>
        <p class="sp-form-note">For copyright removal, please read the <a href="/dmca" data-nav>DMCA page</a> first — requests missing the required details take longer. Never send passwords; we will never ask for one.</p>
        <div class="sp-actions" style="margin-top:0">
          <button type="submit" class="btn-gold">${icon('share', 17)} Open in my email app</button>
          <a class="btn-glass" href="${mailto('LibraVault — hello')}">Write email manually</a>
        </div>
        <p class="sp-form-note" id="cf-status" role="status" aria-live="polite"></p>
      </form>`)}
    ${section('contact-tips', 'check', 'Help us help you faster', `
      <ul>
        <li><strong>Bug reports:</strong> the exact page link, what you tapped, what you expected, what happened, and your device + browser (a screenshot helps a lot).</li>
        <li><strong>A book/film problem:</strong> the LibraVault link and, if you can see it, the archive.org identifier — some issues live in the source file itself.</li>
        <li><strong>Pro / payment questions:</strong> the email used at checkout and the date of purchase. Never send full card numbers.</li>
        <li><strong>Copyright:</strong> follow the checklist on the <a href="/dmca" data-nav>DMCA page</a> so we can act without a round of follow-up questions.</li>
      </ul>`)}`
  });

  root.querySelector('#contact-copy-email')?.addEventListener('click', () => copyText(CONTACT_EMAIL, 'Email address copied'));
  root.querySelector('#contact-form-el')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = root.querySelector('#cf-name')?.value.trim() || '';
    const email = root.querySelector('#cf-email')?.value.trim() || '';
    const topic = root.querySelector('#cf-topic')?.value || 'General question';
    const message = root.querySelector('#cf-message')?.value.trim() || '';
    const status = root.querySelector('#cf-status');
    if (!name || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (status) status.textContent = 'Please add your name, a valid email address, and a message — then press send again.';
      showToast('Please complete name, email and message');
      return;
    }
    const subject = `LibraVault — ${topic}`;
    const body = `${message}\n\n— ${name} (${email})\nSent from the LibraVault contact page`;
    if (status) {
      status.innerHTML = `Opening your email app… If nothing opened, email us directly at <a href="${mailto(subject, body)}">${CONTACT_EMAIL}</a> with the subject “${escapeHtml(subject)}”.`;
    }
    showToast('Opening your email app…');
    window.location.href = mailto(subject, body);
  });
}

/* ---------------------------------------------------------------- Privacy */
export function renderPrivacyPage({ root }) {
  updatePageSeo({
    title: 'Privacy Policy | LibraVault',
    description: 'LibraVault privacy policy: local-first storage, no data sale, Google Analytics (GA4) disclosed, what archive.org and Firebase receive, cookies, ads, Do Not Track, and your choices.'
  });
  mount(root, {
    eyebrow: 'Privacy Policy',
    title: 'Your library stays yours',
    lead: 'LibraVault is built local-first: as a guest, your bookmarks, history and reading life are stored in your own browser. An account is optional. This policy explains plainly what is stored, what leaves your device, and the choices you have.',
    updated: true,
    jump: [['privacy-summary', 'Summary'], ['privacy-local', 'Stored on your device'], ['privacy-shared', 'What leaves your device'], ['privacy-cookies', 'Cookies, analytics & ads'], ['privacy-choices', 'Your choices'], ['privacy-contact', 'Contact']],
    body: `
    ${section('privacy-summary', 'lock', 'The short version', `
      <div class="sp-callout"><strong>We do not sell personal data, and we run no advertising trackers.</strong> We do use Google Analytics (GA4) to count visits and usage, as disclosed under “Cookies, analytics and advertising” below — with Do Not Track / Global Privacy Control honoured and bots excluded. As a guest, your library, history, goals and settings live in your browser's storage on your device. If you choose to create an account, the account details described below are stored with our authentication/database provider (Google Firebase). The books, audio and films themselves are served by the Internet Archive (archive.org), which necessarily receives your requests for them.</div>
      <p>This policy covers the LibraVault website at ebookmela.co.in. It does not cover archive.org or any other site you visit through a link — each of those has its own privacy policy.</p>`)}
    ${section('privacy-local', 'bookmark', 'Information stored on your device', `
      <p>To make the library work, LibraVault saves the following in your browser's local storage (<em>localStorage</em> and the app cache). This data stays on your device unless you export it yourself:</p>
      <ul>
        <li><strong>Your library:</strong> bookmarks, Watch Later, Following, browsing/reading history and playback positions.</li>
        <li><strong>Preferences:</strong> theme (dark/light/system), reader and player settings, Safe Mode / content-filter choices, and similar options.</li>
        <li><strong>Reading goals:</strong> daily goal, streak and minutes you log in Studio Tools.</li>
        <li><strong>Download history:</strong> when a download starts, its title/file name and the time are noted in your browser (the most recent 500) so your download history and the admin analytics view on this browser can show them. This list never leaves your device; clear it from <a href="/tools" data-nav>Studio Tools &amp; Backup</a> or by clearing site data.</li>
        <li><strong>Reading streak (guests):</strong> the days you visit, read, play or download are noted in your browser to show your streak and a guest leaderboard entry. Signed-in readers' streak activity is stored with their account instead (see below).</li>
        <li><strong>Optional account:</strong> browsing needs no account. If you sign up, see “Accounts (Google Firebase)” below for what is stored on the server side.</li>
      </ul>
      <p>You can export a backup of your library, or delete everything, at any time from <a href="/tools" data-nav>Studio Tools &amp; Backup</a>. Clearing your browser's site data also removes it — permanently, so export first if it matters to you.</p>`)}
    ${section('privacy-shared', 'external', 'Information that leaves your device', `
      <h3>The Internet Archive (archive.org)</h3>
      <p>Searches, covers, book pages, audio/video streams and downloads are requested by your browser directly from archive.org. Like any website, the Internet Archive receives your IP address, browser type and the items you request, under its own privacy policy. LibraVault does not send archive.org your library, profile or history.</p>
      <h3>Accounts (Google Firebase)</h3>
      <p>Accounts are optional. If you sign up with email/password or Google, authentication and account data are handled by <strong>Google Firebase</strong> (Firebase Authentication and Cloud Firestore): your name, email address, account role, and the activity tied to your account — such as reading-streak days, reviews, comments, referrals, Pro/subscription status and purchases. Your password is handled by Firebase Authentication; LibraVault never sees or stores it. If you never sign up, none of this account data exists. Google processes this data under its own privacy terms as our provider.</p>
      <h3>Fonts and translation</h3>
      <p>Page fonts are loaded from Google Fonts, so Google receives your IP address and browser type with the font request, as with any web font. If you use the description-translate feature, the description text is sent to a translation service (Google Translate, with MyMemory as fallback) to be translated; your library and profile are not sent with it.</p>
      <h3>Hosting and delivery</h3>
      <p>Our hosting/CDN provider serves the LibraVault pages themselves and may keep standard, short-lived server logs (such as IP address, page requested and browser type) for security and reliability, as virtually all web hosts do.</p>
      <h3>Email you send us</h3>
      <p>If you contact us (for example via the <a href="/contact" data-nav>Contact page</a>, which opens your own email app), we receive your email address and whatever you write. We use it only to reply and to handle your request, and we do not add you to marketing lists.</p>
      <h3>Payments (Pro, products, donations)</h3>
      <p>If you buy <a href="/pro" data-nav>LibraVault Pro</a>, a product, or <a href="/donate" data-nav>donate</a>, payment is handled by the third-party payment provider shown at checkout. Card details go to that provider, not to LibraVault; we receive only the confirmation needed to fulfil your purchase or thank you for your support.</p>`)}
    ${section('privacy-cookies', 'settings', 'Cookies, analytics and advertising', `
      <p>LibraVault itself uses browser storage (described above) to remember your library and preferences — not advertising cookies, and not cross-site tracking. The installable app (PWA) also caches app files so it opens quickly and works more reliably. Signing in uses Firebase Authentication storage in your browser to keep you signed in.</p>
      <h3>Analytics</h3>
      <p><strong>We use Google Analytics 4 (GA4)</strong>, provided by Google, to understand how many people visit and which parts of the library are used. GA4 sets analytics cookies (such as <em>_ga</em>) in your browser and receives: the page path you view (without query strings), basic usage events (for example an item viewed, a book opened, audio/video played, a download clicked, a search performed — the length of the search, never the search terms — language chosen, and sign-in method), your browser/device type, and approximate location derived from your IP address (GA4 does not store IP addresses). We never send GA4 your name, email address, account ID, library or history, and advertising storage, ad personalisation and Google Signals are switched off. Separately, the admin analytics charts inside LibraVault are demonstration data merged with the download history stored in that same browser; they are not measurements of other visitors.</p>
      <p><strong>Do Not Track, Global Privacy Control and bots:</strong> if your browser sends a Do Not Track or Global Privacy Control signal, analytics does not load for you at all. Known crawlers, bots and headless/audit browsers are likewise excluded from analytics. You can also opt out at any time by blocking cookies in your browser, using Google's Analytics opt-out browser add-on, or turning on Do Not Track / Global Privacy Control. There are no advertising pixels and no session recording.</p>
      <p>Some pages, such as the download waiting page, contain reserved spaces where advertising may appear in the future. <strong>If advertising (for example Google AdSense) is enabled, the ad provider may use cookies or similar technologies to serve and measure ads</strong>, including, where permitted, ads personalised from your visits to this and other sites. If that happens we will update this policy before or when ads go live, and show a consent choice before ad cookies are set where the law requires one, and honour Do Not Track / Global Privacy Control signals as a “no”. You can always control cookies in your browser settings, and Google explains its own ad settings and opt-outs in its privacy materials.</p>`)}
    ${section('privacy-choices', 'check', 'Your choices and rights', `
      <ul>
        <li><strong>See, export or delete your data:</strong> use <a href="/tools" data-nav>Studio Tools &amp; Backup</a>, or clear this site's data in your browser settings. For guest data, deleting it there deletes it — there is no copy on our servers to request. Account data is covered by the account bullet below.</li>
        <li><strong>Email correspondence:</strong> write to us to ask what we hold from your emails, or to have it deleted, and we will do so unless we must keep it for a legal reason (for example, a copyright notice).</li>
        <li><strong>Cookies:</strong> block or delete cookies and site storage in your browser; note that clearing storage also clears your saved library.</li>
        <li><strong>Do Not Track / Global Privacy Control:</strong> turn either signal on in your browser and we will treat it as an opt-out of analytics and advertising tracking (see “Analytics” above).</li>
        <li><strong>Account data:</strong> if you created an account, email us to ask what account data we hold or to have your account and its data deleted; we will do so unless we must keep part of it for a legal reason.</li>
        <li><strong>Children:</strong> LibraVault is a general-audience library. We do not knowingly collect personal information from children; parents can remove guest data by clearing site storage, and can contact us to delete an account. Safe Mode (see the <a href="/faq" data-nav>FAQ</a>) can reduce adult material in browsing shelves, but it is a filter, not a guarantee — supervision is still recommended.</li>
      </ul>
      <p>Depending on where you live, you may have additional rights under laws such as the GDPR or India's DPDP Act. Contact us and we will honour applicable rights over the limited data we actually hold.</p>`)}
    ${section('privacy-changes', 'clock', 'Changes to this policy', `
      <p>If we change how LibraVault handles data — for example by enabling advertising or changing our analytics — we will update this page and its “last updated” date, and note significant changes on the <a href="/updates" data-nav>Updates</a> page. Continued use of LibraVault after a change means you accept the updated policy.</p>`)}
    ${section('privacy-contact', 'share', 'Privacy questions', `
      <p>Email <a href="${mailto('LibraVault — privacy question')}">${CONTACT_EMAIL}</a> with the subject “Privacy”, or use the <a href="/contact" data-nav>Contact page</a>. For copyright matters, please use the <a href="/dmca" data-nav>Copyright / DMCA</a> process instead.</p>
      <div class="sp-actions">
        <a class="btn-gold" href="/contact" data-nav>${icon('share', 17)} Contact us</a>
        <a class="btn-glass" href="/terms" data-nav>Terms of Use</a>
      </div>`)}`
  });
}

/* ------------------------------------------------------------------ Terms */
export function renderTermsPage({ root }) {
  updatePageSeo({
    title: 'Terms of Use | LibraVault',
    description: 'LibraVault terms of use: the service, archive.org content and licences, acceptable use, downloads, Pro and donations.'
  });
  mount(root, {
    eyebrow: 'Terms of Use',
    title: 'The rules of the reading room',
    lead: 'By using LibraVault you agree to these terms. They are written to be read: what the service is, what you may do with the works in it, and where responsibility lies.',
    updated: true,
    jump: [['terms-service', 'The service'], ['terms-content', 'Content & licences'], ['terms-use', 'Acceptable use'], ['terms-paid', 'Pro & donations'], ['terms-liability', 'Disclaimers']],
    body: `
    ${section('terms-service', 'explore', '1. The service', `
      <p>LibraVault (ebookmela.co.in) is a free web interface for discovering, reading, listening to, watching and downloading openly available material hosted by the <strong>Internet Archive (archive.org)</strong>. LibraVault does not host the books, audiobooks, films, images or software itself, and is not affiliated with or endorsed by the Internet Archive. Availability of any work depends on archive.org and may change or end without notice.</p>
      <p>No account is required. The optional profile and library features store data locally in your browser (see the <a href="/privacy" data-nav>Privacy Policy</a>); you are responsible for your device and browser, and clearing site data will delete that local information.</p>`)}
    ${section('terms-content', 'books', '2. Content and licences', `
      <p>Works in the archive have different rights statuses. Many are in the <strong>public domain</strong> or released under <strong>CC0 / Creative Commons</strong> licences; others are shared under conditions set by their creators or uploaders. LibraVault shows a licence badge where the archive provides one, and every item links to its archive.org details page.</p>
      <ul>
        <li>Before reusing, redistributing or using a work commercially, <strong>check its licence badge and archive.org page</strong> and follow those terms. “Free to download” does not automatically mean “free of all restrictions”.</li>
        <li>Your use of archive.org material is also subject to the Internet Archive's own terms of use.</li>
        <li>The LibraVault name, design and original text (including this site's guides and blog) belong to LibraVault; archive content belongs to its respective owners.</li>
        <li>If you believe a work infringes your rights, follow the <a href="/dmca" data-nav>Copyright / DMCA</a> process and we will review it promptly.</li>
      </ul>`)}
    ${section('terms-use', 'check', '3. Acceptable use', `
      <p>You agree to use LibraVault lawfully and considerately. In particular, you must not:</p>
      <ul>
        <li>Use the service to infringe copyright or other rights, or to obtain material you are not entitled to access.</li>
        <li>Scrape, bulk-download or hammer the service or archive.org in a way that degrades it for others, or attempt to bypass download, safety or access controls.</li>
        <li>Upload, post or transmit anything unlawful through any LibraVault feature, or impersonate another person.</li>
        <li>Interfere with the security or operation of the site, or probe it for vulnerabilities without permission.</li>
      </ul>
      <p>Downloads are provided for your personal reading, listening, viewing, study and research, and for any further use the work's own licence allows. We may restrict or end access to the service for misuse.</p>`)}
    ${section('terms-paid', 'share', '4. Pro, products and donations', `
      <p>The core library is free. Optional paid offerings — such as <a href="/pro" data-nav>LibraVault Pro</a> or products in the <a href="/products" data-nav>Products</a> section — and voluntary <a href="/donate" data-nav>donations</a> help cover hosting and development. Prices, benefits, billing period and any refund terms are stated on the relevant page before you pay, and payments are processed by the third-party provider shown at checkout under its own terms. If anything on a checkout page conflicts with this section, the checkout page governs that purchase. Donations are voluntary support, not payment for archive content, which remains available under its own licences.</p>`)}
    ${section('terms-liability', 'lock', '5. Disclaimers and liability', `
      <p>LibraVault is provided <strong>“as is” and “as available”</strong>. We work to keep shelves accurate and links working, but we do not guarantee that any work is complete, accurate, correctly licensed by its uploader, or always available, and metadata (titles, dates, licence labels) comes from the archive and its contributors.</p>
      <p>To the fullest extent permitted by law, LibraVault is not liable for indirect or consequential loss arising from use of the service or of archive content, including loss of locally stored library data. Nothing in these terms limits liability that cannot be limited by law, or your statutory consumer rights.</p>`)}
    ${section('terms-changes', 'clock', '6. Changes and contact', `
      <p>We may update these terms as the service grows — for example when new paid features launch. The “last updated” date above will change, and significant changes will be noted on the <a href="/updates" data-nav>Updates</a> page. Continuing to use LibraVault after a change means you accept the new terms.</p>
      <p>Questions about these terms: email <a href="${mailto('LibraVault — terms question')}">${CONTACT_EMAIL}</a> or use the <a href="/contact" data-nav>Contact page</a>.</p>
      <div class="sp-actions">
        <a class="btn-gold" href="/" data-nav>${icon('explore', 17)} Back to the library</a>
        <a class="btn-glass" href="/privacy" data-nav>Privacy Policy</a>
        <a class="btn-glass" href="/dmca" data-nav>Copyright / DMCA</a>
      </div>`)}`
  });
}

/* ------------------------------------------------------------------- DMCA */
const DMCA_TEMPLATE = `Subject: Copyright removal request — [title of the work]

Hello LibraVault team,

I am requesting removal of material that infringes my copyright.

1. Work I own / represent: [title, author, and any registration or
   publication details that help identify it]
2. Where it appears on LibraVault: [full ebookmela.co.in link(s)]
3. Source on the Internet Archive (if known): [archive.org link or
   identifier]
4. My name and role: [your name; owner / authorised agent of the owner]
5. Contact email: [email we can reply to]

I have a good-faith belief that the use of this material is not
authorised by the copyright owner, its agent, or the law. The
information in this notice is accurate, and under penalty of perjury
I am the copyright owner or am authorised to act on the owner's behalf.

Signed: [your full name]
Date: [date]`;

export function renderDmcaPage({ root }) {
  updatePageSeo({
    title: 'Copyright & DMCA Removal | LibraVault',
    description: 'How rights holders request removal from LibraVault: what to send, where to send it, and how we review and act on copyright notices.'
  });
  mount(root, {
    eyebrow: 'Copyright / DMCA',
    title: 'Rights holders: request a removal',
    lead: 'LibraVault respects creators and rights holders. If a work shown here infringes your copyright, tell us — this page explains exactly what to send and what happens next, so valid requests can be acted on quickly.',
    updated: true,
    jump: [['dmca-how', 'How LibraVault works'], ['dmca-send', 'What to send'], ['dmca-template', 'Template'], ['dmca-process', 'Our process'], ['dmca-counter', 'Counter-notice']],
    body: `
    ${section('dmca-how', 'explore', 'First, how LibraVault works', `
      <div class="sp-callout"><strong>LibraVault does not host the files.</strong> Books, audio, films and images are hosted by the <strong>Internet Archive (archive.org)</strong> and streamed or downloaded by your browser directly from there. LibraVault provides the catalogue interface — shelves, search, reader and players — that links to that material.</div>
      <p>That means there are two places a removal can happen, and for complete removal you may want both:</p>
      <ol>
        <li><strong>LibraVault (us):</strong> we can remove or hide the work's listing, links and download routes on ebookmela.co.in so it no longer appears here.</li>
        <li><strong>The Internet Archive (the host):</strong> only archive.org can remove the source files themselves. Rights holders should also submit a request to the Internet Archive through <a href="https://archive.org" target="_blank" rel="noopener noreferrer">archive.org ${icon('external', 13)}</a> — removing the source automatically removes it everywhere that links to it, including here.</li>
      </ol>
      <p>Most material in the archive is public-domain or openly licensed (CC0 / Creative Commons), and we display the licence where the archive provides one. If a licence label looks wrong, say so in your notice — that helps us fix the catalogue as well as the listing.</p>`)}
    ${section('dmca-send', 'share', 'What to send us', `
      <p>Email your notice to <a href="${mailto('Copyright removal request — [title of the work]')}">${CONTACT_EMAIL}</a> with the subject <strong>“Copyright removal request — [title of the work]”</strong>, or use the <a href="/contact" data-nav>Contact page</a> and choose the “Copyright / DMCA removal” topic. A complete notice includes:</p>
      <ol>
        <li><strong>The work you own or represent</strong> — title, author/creator, and anything that identifies it (publisher, year, registration number if you have one).</li>
        <li><strong>The exact LibraVault link(s)</strong> where the material appears (copy the full ebookmela.co.in address from your browser), and the archive.org link or identifier if you know it. We cannot act on a title alone — the archive holds many editions with similar names.</li>
        <li><strong>Who you are</strong> — your name, and whether you are the rights owner or an agent authorised to act for them.</li>
        <li><strong>A contact email</strong> we can reply to about this request.</li>
        <li><strong>A good-faith statement</strong> that you believe the use is not authorised by the owner, its agent, or the law.</li>
        <li><strong>An accuracy statement</strong> that the information in your notice is accurate and, under penalty of perjury, that you are the owner or are authorised to act for them.</li>
        <li><strong>Your signature</strong> — a typed full name is fine for email notices.</li>
      </ol>
      <p>Please send one notice per work (or list each work and its links clearly). Do not send identity documents or other sensitive files unless we ask — the details above are normally enough.</p>`)}
    ${section('dmca-template', 'copy', 'Copy-paste template', `
      <p>Use this template so nothing is missed. Replace the parts in [brackets].</p>
      <pre class="sp-template" id="dmca-template-text">${escapeHtml(DMCA_TEMPLATE)}</pre>
      <div class="sp-actions" style="margin-top:0">
        <button type="button" class="btn-gold" id="dmca-copy-template">${icon('copy', 16)} Copy template</button>
        <a class="btn-glass" href="${mailto('Copyright removal request — [title of the work]', DMCA_TEMPLATE)}">Open pre-filled email</a>
      </div>`)}
    ${section('dmca-process', 'clock', 'What happens after you write', `
      <ol>
        <li><strong>Acknowledgement.</strong> We aim to acknowledge complete notices within <strong>3 business days</strong>. If details are missing, we will reply asking for them — the clock restarts once we have what we need.</li>
        <li><strong>Review.</strong> We check the link(s), the work's licence information on archive.org, and your statement of ownership or authority.</li>
        <li><strong>Action.</strong> For a valid notice, we remove or disable the listing and its download routes on LibraVault promptly, and confirm to you by email what was done. Remember to also request removal from archive.org itself for the source files.</li>
        <li><strong>If we cannot act</strong> — for example the work is clearly public-domain, the licence permits the use, or the link does not show your work — we will explain why and what additional information would change the outcome.</li>
      </ol>
      <p>Knowingly sending a false or misleading notice can carry legal consequences, and may be shared with the affected uploader or the Internet Archive where appropriate. If you are unsure whether you hold the rights, consider taking legal advice before submitting.</p>`)}
    ${section('dmca-counter', 'back', 'Counter-notice and other rights', `
      <p>If your material was removed from LibraVault and you believe this was a mistake — for example, the work is yours, is public-domain, or is used under a valid licence — email <a href="${mailto('Copyright counter-notice — [title of the work]')}">${CONTACT_EMAIL}</a> with the subject “Copyright counter-notice”, identifying the removed listing, explaining the basis for your belief, and confirming your contact details. We will review it, may forward it to the original complainant, and will restore the listing where appropriate and lawful.</p>
      <p>For other concerns — trademark, privacy, or a work that is lawful but mislabelled — use the <a href="/contact" data-nav>Contact page</a> and describe the issue; the same care applies.</p>
      <div class="sp-actions">
        <a class="btn-gold" href="${mailto('Copyright removal request — [title of the work]')}">${icon('share', 17)} Email a removal request</a>
        <a class="btn-glass" href="/terms" data-nav>Terms of Use</a>
        <a class="btn-glass" href="/faq" data-nav>Copyright FAQ</a>
      </div>`)}`
  });
  root.querySelector('#dmca-copy-template')?.addEventListener('click', () => copyText(DMCA_TEMPLATE, 'DMCA template copied'));
}

/* -------------------------------------------------------------------- FAQ */
const faq = (q, a, open = false) => `
  <details class="sp-faq"${open ? ' open' : ''}>
    <summary>${escapeHtml(q)}<span class="sp-chev">${icon('chevronRight', 18)}</span></summary>
    <div class="sp-faq-body">${a}</div>
  </details>`;

const faqGroup = (iconName, heading, items) => `
  <section class="sp-faq-group" aria-label="${escapeHtml(heading)}">
    <h2><span class="sp-ic" style="flex:0 0 38px;width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;color:var(--brand-gold);background:var(--brand-gold-soft);border:1px solid var(--brand-gold-border)">${icon(iconName, 19)}</span>${escapeHtml(heading)}</h2>
    ${items.join('')}
  </section>`;

export function renderFaqPage({ root }) {
  updatePageSeo({
    title: 'FAQ | LibraVault',
    description: 'LibraVault frequently asked questions: downloads, Pro, Safe Mode, copyright and licences, accounts and privacy.'
  });
  mount(root, {
    eyebrow: 'FAQ',
    title: 'Questions, answered',
    lead: 'Downloads, Pro, Safe Mode, copyright and your data — the things readers ask us most. Still stuck? The <a href="/contact" data-nav>Contact page</a> reaches a human.',
    body: `
    ${faqGroup('explore', 'Getting started', [
      faq('What is LibraVault, and is it free?',
        `<p>LibraVault is a free library and cinema for open material hosted by the Internet Archive — books, audiobooks, classic films, images and software. Browsing, reading, listening, watching and downloading are free, with no account required. Optional <a href="/pro" data-nav>Pro</a> extras and <a href="/donate" data-nav>donations</a> help cover running costs; the library itself stays free.</p>`, true),
      faq('Do I need an account?',
        `<p>No. Everything works without signing up, and as a guest your library is stored <strong>locally in your browser</strong> — clearing site data removes it, so export a backup from <a href="/tools" data-nav>Studio Tools</a> if it matters to you. An account is optional; if you create one, account details are stored with Google Firebase (see the <a href="/privacy" data-nav>Privacy Policy</a>).</p>`),
      faq('Where does the content come from?',
        `<p>From the <strong>Internet Archive (archive.org)</strong>, a non-profit digital library. Your browser streams and downloads directly from archive.org; LibraVault provides the shelves, search, reader and players. Every item links back to its archive.org details page. See <a href="/about" data-nav>About LibraVault</a>.</p>`),
      faq('Can I install LibraVault as an app?',
        `<p>Yes — LibraVault is an installable web app (PWA). In Chrome/Edge use “Install app” in the address bar or menu; on iPhone/iPad use Share → “Add to Home Screen”. It then opens full-screen with shortcuts to Books, Audiobooks and Cinema.</p>`)
    ])}
    ${faqGroup('download', 'Downloads', [
      faq('How do I download a book, audiobook or film?',
        `<p>Open the item and use its <strong>Download</strong> options to choose a format (for books, PDF or EPUB where available; for audio/video, the file sizes are listed). You will pass through a short download waiting page, then the file saves to your device. The copy-link icon beside a download copies a shareable link to that file.</p>`),
      faq('Why is there a waiting page before my download?',
        `<p>The brief countdown prepares your direct archive.org download and helps support the free service. When it finishes, the download starts automatically — or tap “Download now”. If it ever fails to start, the waiting page also offers the direct archive.org file link, so you are never stuck.</p>`),
      faq('My download did not start. What should I try?',
        `<p>Check that your browser is not blocking downloads or pop-ups for this site, that you have enough free storage, and try the “direct archive.org file” link on the waiting page. Large films can also fail on slow connections — a smaller format of the same item usually succeeds. Still failing? Tell us the item link via <a href="/contact" data-nav>Contact</a>.</p>`),
      faq('Which format should I choose?',
        `<p>For reading on a phone or e-reader, <strong>EPUB</strong> reflows to your screen; <strong>PDF</strong> keeps the original scanned pages and suits study and printing. For audio, MP3 plays everywhere; for film, the smaller MP4 options stream and save fastest, while larger files look better on a TV. The in-browser reader and players need no download at all.</p>`)
    ])}
    ${faqGroup('check', 'Pro, products & supporting LibraVault', [
      faq('What is LibraVault Pro?',
        `<p>Pro is an optional supporter tier with extra conveniences for heavy readers and listeners. Current benefits, pricing and billing are listed on the <a href="/pro" data-nav>Pro page</a> — that page is the source of truth, so check it before subscribing. The free library is not reduced to make Pro look better.</p>`),
      faq('How do I cancel Pro or ask about a payment?',
        `<p>Manage or cancel through the payment provider shown at checkout (your receipt email links to it), and keep the confirmation. For billing questions, email us from the address used at checkout via the <a href="/contact" data-nav>Contact page</a> — never send full card numbers.</p>`),
      faq('What is the difference between Pro, Products and Donate?',
        `<p><a href="/pro" data-nav>Pro</a> is an ongoing supporter plan with benefits; <a href="/products" data-nav>Products</a> are one-off items; <a href="/donate" data-nav>Donate</a> is a voluntary contribution with nothing owed in return. All three simply help keep a free library online — none of them buys the archive content, which belongs to its creators and the public domain.</p>`)
    ])}
    ${faqGroup('lock', 'Safe Mode & content', [
      faq('What is Safe Mode?',
        `<p>Safe Mode (the content filter) reduces adult or explicit material in the default browsing shelves and search results — useful on family devices and in classrooms. Look for the Safe Mode / content-filter option in <a href="/settings" data-nav>Settings</a> or the search filters, and your choice is remembered on that device.</p>`),
      faq('Does Safe Mode guarantee nothing unsuitable appears?',
        `<p>No filter can promise that. The Internet Archive is a vast, community-contributed collection, and metadata is imperfect, so Safe Mode is a strong reducer, not a guarantee. For children, we still recommend supervision. If something unsuitable slips through, send us the link via <a href="/contact" data-nav>Contact</a> and we will look at the listing.</p>`),
      faq('A book or film will not play, or looks wrong. Why?',
        `<p>Occasionally a source file on archive.org is damaged, mislabelled, or in a format your browser cannot play. Try another format of the same item, or open its archive.org details page from the item screen. If the listing itself is wrong, report the link to us and we will review how it appears here.</p>`)
    ])}
    ${faqGroup('books', 'Copyright & licences', [
      faq('Can I reuse or sell what I download?',
        `<p>It depends on each work's licence — check the <strong>licence badge</strong> on the item and its archive.org page before reusing anything. <strong>Public domain / CC0</strong> works can generally be used freely, including commercially. <strong>Creative Commons</strong> works can be reused under their stated conditions (for example, crediting the creator, or non-commercial use only). If there is no clear licence, assume normal copyright applies and ask the rights holder.</p>`),
      faq('I own the rights to a work shown here. How do I remove it?',
        `<p>Follow the <a href="/dmca" data-nav>Copyright / DMCA page</a>: it lists exactly what to send (including the precise LibraVault link), provides a copy-paste template, and explains our review process. Because files are hosted by the Internet Archive, also submit a request to archive.org to remove the source itself.</p>`),
      faq('Why is a copyrighted-looking work in the archive at all?',
        `<p>The archive contains everything from centuries-old public-domain classics to modern works uploaded by their creators under open licences — and occasionally material uploaded without permission. Licence badges and source links help you tell the difference, and rights holders can use the <a href="/dmca" data-nav>removal process</a> at any time.</p>`)
    ])}
    ${faqGroup('settings', 'Privacy & your data', [
      faq('What data does LibraVault keep about me?',
        `<p>As a guest, your library, history, goals and settings are stored <strong>in your own browser</strong>. An account is optional; if you create one, your account details and account activity are stored with Google Firebase. We sell no personal data; Google Analytics (GA4) visit counting is disclosed in the Privacy Policy, with Do Not Track honoured. Requests for books and films go directly to archive.org. The full, plain-language details are in the <a href="/privacy" data-nav>Privacy Policy</a>.</p>`),
      faq('How do I back up or delete my library?',
        `<p>Open <a href="/tools" data-nav>Studio Tools &amp; Backup</a> to export your library as a JSON file, import it on another device, or clear your history. Deleting the site's data in your browser settings removes everything local — export first if you want to keep it.</p>`)
    ])}
    <div class="sp-card" style="text-align:center">
      <h2 style="justify-content:center"><span class="sp-ic">${icon('share', 19)}</span>Still need help?</h2>
      <p>Write to us with the page link and what happened — bug reports with a screenshot get fixed fastest.</p>
      <div class="sp-actions" style="justify-content:center">
        <a class="btn-gold" href="/contact" data-nav>${icon('share', 17)} Contact LibraVault</a>
        <a class="btn-glass" href="/features" data-nav>See all features</a>
        <a class="btn-glass" href="/blog" data-nav>Read the blog</a>
      </div>
    </div>`
  });
}
