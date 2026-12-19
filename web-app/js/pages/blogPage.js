/**
 * Blog (/blog) + Article (/blog/:slug)
 * Data comes from js/services/dataService.js (listPosts / getPostBySlug).
 * Post shape: { id, slug, title, excerpt, body, date, tag, gradient }
 * `body` is plain text: blank lines separate paragraphs, a line starting
 * with "## " becomes a sub-heading, lines starting with "- " form a list.
 * `gradient` may be a CSS gradient string or a [from, to] colour pair;
 * anything else falls back to a built-in cover gradient.
 */
import { listPosts, getPostBySlug } from '../services/dataService.js?v=20261219q';
import { escapeHtml, icon } from '../utils/format.js?v=20261219q';
import { updatePageSeo } from '../utils/seo.js?v=20261219q';
import { showToast } from '../components/ui.js?v=20261219q';
import { mountNewsletter } from '../components/commerceWidgets.js?v=20261219q';
import { commentsSectionHtml, bindCommentsSection } from '../components/commentSection.js?v=20261219q';

/* Guards against a slow fetch painting over a newer page. */
let renderToken = 0;

const FALLBACK_GRADIENTS = [
  'linear-gradient(150deg,#3a2a12,#171006)',
  'linear-gradient(150deg,#12283a,#060f17)',
  'linear-gradient(150deg,#12352c,#061713)',
  'linear-gradient(150deg,#331a2e,#150a13)',
  'linear-gradient(150deg,#2c1a3a,#10061a)',
  'linear-gradient(150deg,#3a1a1a,#170707)'
];

function safeGradient(post) {
  const g = post?.gradient;
  if (Array.isArray(g) && g.length >= 2) {
    const [a, b] = g.map((c) => String(c).trim());
    if (/^#[0-9a-f]{3,8}$/i.test(a) && /^#[0-9a-f]{3,8}$/i.test(b)) {
      return `linear-gradient(150deg,${a},${b})`;
    }
  }
  if (typeof g === 'string') {
    const s = g.trim();
    /* Only plain gradients with hex/rgb(a) stops — nothing that could
       break out of the style attribute or load a resource. */
    if (/^(linear|radial)-gradient\([\w\s#.,%()/-]+\)$/i.test(s) && !/url|expression|;/i.test(s)) return s;
    if (/^#[0-9a-f]{3,8}$/i.test(s)) return `linear-gradient(150deg,${s},#0b0e16)`;
  }
  const seed = String(post?.slug || post?.title || 'libravault');
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return FALLBACK_GRADIENTS[h % FALLBACK_GRADIENTS.length];
}

function formatDate(raw) {
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function readingMinutes(post) {
  const text = Array.isArray(post?.body) ? post.body.join(' ') : String(post?.body || post?.excerpt || '');
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

const postHref = (post) => `/blog/${encodeURIComponent(post.slug || post.id || '')}`;

const BLOG_STYLE = `
<style>
  .blog-hero{text-align:center;padding:34px 18px 6px}
  .blog-hero .eyebrow{color:var(--brand-gold);letter-spacing:.18em;text-transform:uppercase;font-size:.72rem;font-weight:700}
  .blog-hero h1{font-size:clamp(1.7rem,4.5vw,2.6rem);margin:10px 0 8px;color:var(--text-primary)}
  .blog-hero p{color:var(--text-secondary);max-width:620px;margin:0 auto;line-height:1.65}
  .blog-tags{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:22px auto 4px;max-width:900px;padding:0 4px}
  .blog-tag-chip{min-height:40px;padding:8px 16px;border-radius:999px;border:1px solid var(--card-border);
    background:var(--pill-bg);color:var(--text-secondary);font-weight:600;font-size:.85rem;cursor:pointer}
  .blog-tag-chip:hover{color:var(--text-primary);border-color:var(--card-border-hover)}
  .blog-tag-chip.active{background:var(--brand-gold-soft);border-color:var(--brand-gold);color:var(--brand-gold)}
  .blog-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr));gap:18px;
    max-width:1180px;margin:24px auto 8px;padding:0 4px}
  .blog-card{display:flex;flex-direction:column;border-radius:18px;overflow:hidden;border:1px solid var(--card-border);
    background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow);
    text-decoration:none;transition:border-color .2s,transform .2s}
  .blog-card:hover{border-color:var(--card-border-hover);transform:translateY(-2px)}
  .blog-cover{position:relative;height:132px;padding:18px;display:flex;align-items:flex-end}
  .blog-cover-tag{position:relative;z-index:1;font-size:.66rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase;
    color:#fff;background:rgba(0,0,0,.42);border:1px solid rgba(255,255,255,.35);border-radius:999px;padding:4px 10px}
  .blog-cover-mark{position:absolute;right:14px;bottom:6px;font-family:var(--font-brand);font-size:3.4rem;line-height:1;
    color:rgba(255,255,255,.16);pointer-events:none}
  .blog-card-body{padding:18px;display:flex;flex-direction:column;gap:8px;flex:1}
  .blog-card-meta{display:flex;flex-wrap:wrap;gap:6px 12px;color:var(--text-muted);font-size:.8rem}
  .blog-card h2{margin:0;font-size:1.12rem;line-height:1.35;color:var(--text-primary)}
  .blog-card p{margin:0;color:var(--text-secondary);line-height:1.6;font-size:.92rem;flex:1}
  .blog-read{display:inline-flex;align-items:center;gap:4px;color:var(--brand-gold);font-weight:700;font-size:.88rem}
  .blog-state{max-width:640px;margin:34px auto;padding:30px 24px;text-align:center;border-radius:18px;
    border:1px solid var(--card-border);background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow)}
  .blog-state h2{margin:0 0 8px;color:var(--text-primary);font-size:1.25rem}
  .blog-state p{margin:0 0 18px;color:var(--text-secondary);line-height:1.65}
  .blog-state-actions{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
  .blog-skel{border-radius:18px;border:1px solid var(--card-border);overflow:hidden;background:var(--bg-surface)}
  .blog-skel-cover{height:132px}
  .blog-skel-body{padding:18px;display:grid;gap:10px}
  /* Article */
  .post-wrap{max-width:820px;margin:0 auto;padding:10px 4px 20px}
  .post-back{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:8px 4px;
    color:var(--brand-gold);font-weight:700;font-size:.9rem;text-decoration:none}
  .post-back:hover{text-decoration:underline}
  .post-banner{position:relative;border-radius:22px;padding:clamp(24px,5vw,44px);overflow:hidden;margin:6px 0 26px}
  .post-banner-mark{position:absolute;right:16px;bottom:-14px;font-family:var(--font-brand);font-size:7rem;line-height:1;
    color:rgba(255,255,255,.14);pointer-events:none}
  .post-banner .blog-cover-tag{margin-bottom:16px;display:inline-block}
  .post-banner h1{position:relative;z-index:1;margin:0 0 12px;color:#fff;font-size:clamp(1.6rem,4.6vw,2.5rem);line-height:1.22;max-width:640px}
  .post-banner-meta{position:relative;z-index:1;display:flex;flex-wrap:wrap;gap:6px 14px;color:rgba(255,255,255,.85);font-size:.86rem}
  .post-lead{font-size:1.08rem;line-height:1.75;color:var(--text-primary);margin:0 0 20px}
  .post-body{color:var(--text-secondary);line-height:1.85;font-size:1rem}
  .post-body p{margin:0 0 18px}
  .post-body h2{color:var(--text-primary);font-size:1.3rem;margin:30px 0 12px;line-height:1.35}
  .post-body ul{margin:0 0 18px;padding-left:22px;display:grid;gap:8px}
  .post-actions{display:flex;flex-wrap:wrap;gap:10px;margin:30px 0 6px;padding-top:22px;border-top:1px solid var(--divider-subtle)}
  .post-related{max-width:1180px;margin:34px auto 8px;padding:0 4px}
  .post-related>h2{color:var(--text-primary);font-size:1.25rem;margin:0 0 16px}
  @media (max-width:480px){.blog-cover{height:112px}.blog-skel-cover{height:112px}.post-banner-mark{font-size:4.6rem}}
</style>`;

function cardHtml(post) {
  return `
  <a class="blog-card fade-in-up" href="${postHref(post)}" data-nav>
    <div class="blog-cover" style="background:${escapeHtml(safeGradient(post))}">
      ${post.tag ? `<span class="blog-cover-tag">${escapeHtml(post.tag)}</span>` : ''}
      <span class="blog-cover-mark" aria-hidden="true">L</span>
    </div>
    <div class="blog-card-body">
      <div class="blog-card-meta">
        ${post.date ? `<span>${escapeHtml(formatDate(post.date))}</span>` : ''}
        <span>${readingMinutes(post)} min read</span>
      </div>
      <h2>${escapeHtml(post.title || 'Untitled post')}</h2>
      ${post.excerpt ? `<p>${escapeHtml(post.excerpt)}</p>` : ''}
      <span class="blog-read">Read article ${icon('chevronRight', 14)}</span>
    </div>
  </a>`;
}

function stateHtml(title, text, actionsHtml) {
  return `${BLOG_STYLE}
  <div class="blog-state fade-in-up" role="status">
    <h2>${escapeHtml(title)}</h2>
    <p>${escapeHtml(text)}</p>
    <div class="blog-state-actions">${actionsHtml}</div>
  </div>`;
}

export async function renderBlogPage({ root }) {
  const token = ++renderToken;
  updatePageSeo({
    title: 'Blog | LibraVault',
    description: 'Guides, reading lists and news from LibraVault — making the most of free books, audiobooks and classic cinema from the Internet Archive.'
  });

  root.innerHTML = `${BLOG_STYLE}
  <section class="blog-hero fade-in-up">
    <div class="eyebrow">LibraVault Blog</div>
    <h1>Stories, guides &amp; reading lists</h1>
    <p>How to find great free books, audiobooks and classic films in the open archive — plus news about what is new in LibraVault.</p>
  </section>
  <div class="blog-grid" aria-busy="true" aria-label="Loading blog posts">
    ${Array.from({ length: 6 }).map(() => `
      <div class="blog-skel"><div class="blog-skel-cover skeleton"></div>
      <div class="blog-skel-body"><div class="skeleton" style="height:14px;width:45%"></div>
      <div class="skeleton" style="height:20px;width:88%"></div>
      <div class="skeleton" style="height:14px;width:96%"></div></div></div>`).join('')}
  </div>`;

  let posts;
  try {
    posts = await listPosts();
  } catch {
    if (token !== renderToken) return;
    root.innerHTML = stateHtml(
      'The blog could not load',
      'Something went wrong while fetching the latest posts. Check your connection and try again — the library itself is still open.',
      `<button type="button" class="btn-gold" id="blog-retry">${icon('loop', 17)} Try again</button>
       <a class="btn-glass" href="/books" data-nav>${icon('books', 17)} Browse books</a>
       <a class="btn-glass" href="/" data-nav>Go home</a>`
    );
    root.querySelector('#blog-retry')?.addEventListener('click', () => renderBlogPage({ root }));
    return;
  }
  if (token !== renderToken) return;

  const list = (Array.isArray(posts) ? posts : []).filter((p) => p && (p.slug || p.id));
  if (!list.length) {
    root.innerHTML = stateHtml(
      'No posts yet',
      'The first LibraVault articles are on their way. In the meantime, the shelves are full — start with a book, an audiobook or a classic film.',
      `<a class="btn-gold" href="/books" data-nav>${icon('books', 17)} Browse books</a>
       <a class="btn-glass" href="/features" data-nav>See features</a>
       <a class="btn-glass" href="/" data-nav>Go home</a>`
    );
    return;
  }

  const tags = [...new Set(list.map((p) => String(p.tag || '').trim()).filter(Boolean))];
  let activeTag = '';

  const paint = () => {
    const shown = activeTag ? list.filter((p) => String(p.tag || '').trim() === activeTag) : list;
    root.innerHTML = `${BLOG_STYLE}
    <section class="blog-hero fade-in-up">
      <div class="eyebrow">LibraVault Blog</div>
      <h1>Stories, guides &amp; reading lists</h1>
      <p>How to find great free books, audiobooks and classic films in the open archive — plus news about what is new in LibraVault.</p>
    </section>
    ${tags.length > 1 ? `
    <div class="blog-tags" role="group" aria-label="Filter posts by topic">
      <button type="button" class="blog-tag-chip${activeTag === '' ? ' active' : ''}" data-blog-tag="">All posts</button>
      ${tags.map((t) => `<button type="button" class="blog-tag-chip${activeTag === t ? ' active' : ''}" data-blog-tag="${escapeHtml(t)}">${escapeHtml(t)}</button>`).join('')}
    </div>` : ''}
    ${shown.length
      ? `<div class="blog-grid">${shown.map(cardHtml).join('')}</div>`
      : `<div class="blog-state"><h2>Nothing under this topic yet</h2>
         <p>There are no posts tagged “${escapeHtml(activeTag)}” right now.</p>
         <div class="blog-state-actions"><button type="button" class="btn-gold" data-blog-tag="">Show all posts</button></div></div>`}
    <div data-blog-newsletter style="max-width:720px;margin:30px auto 6px"></div>`;
    mountNewsletter(root.querySelector('[data-blog-newsletter]'), { source: 'blog' });
    root.querySelectorAll('[data-blog-tag]').forEach((btn) => {
      btn.addEventListener('click', () => { activeTag = btn.dataset.blogTag || ''; paint(); });
    });
  };
  paint();
}

/* Plain-text body -> safe HTML (paragraphs, "## " headings, "- " lists). */
function bodyHtml(body) {
  const blocks = Array.isArray(body) ? body : String(body || '').split(/\n{2,}/);
  return blocks.map((raw) => {
    const block = String(raw || '').trim();
    if (!block) return '';
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length && lines.every((l) => l.startsWith('- '))) {
      return `<ul>${lines.map((l) => `<li>${escapeHtml(l.slice(2))}</li>`).join('')}</ul>`;
    }
    if (lines.length === 1 && lines[0].startsWith('## ')) {
      return `<h2>${escapeHtml(lines[0].slice(3))}</h2>`;
    }
    return lines.map((l) => (l.startsWith('## ')
      ? `<h2>${escapeHtml(l.slice(3))}</h2>`
      : `<p>${escapeHtml(l)}</p>`)).join('');
  }).join('');
}

async function copyLink(url) {
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch { return false; }
  }
}

export async function renderBlogPostPage({ root, params } = {}) {
  const token = ++renderToken;
  const slug = String(params?.slug || '').trim();

  root.innerHTML = `${BLOG_STYLE}
  <div class="post-wrap" aria-busy="true" aria-label="Loading article">
    <div class="skeleton" style="height:180px;border-radius:22px"></div>
    <div style="display:grid;gap:12px;margin-top:26px">
      <div class="skeleton" style="height:16px;width:96%"></div>
      <div class="skeleton" style="height:16px;width:92%"></div>
      <div class="skeleton" style="height:16px;width:70%"></div>
    </div>
  </div>`;

  let post = null;
  let loadFailed = false;
  if (slug) {
    try { post = await getPostBySlug(slug); } catch { loadFailed = true; }
  }
  if (token !== renderToken) return;

  if (!post) {
    updatePageSeo({
      title: 'Post not found | LibraVault Blog',
      description: 'That LibraVault blog post could not be found. Browse the latest guides and reading lists instead.'
    });
    /* Offer recent posts so a stale link is never a dead end. */
    let recent = [];
    try { recent = (await listPosts()) || []; } catch { /* fallback links below still work */ }
    if (token !== renderToken) return;
    const recentCards = (Array.isArray(recent) ? recent : [])
      .filter((p) => p && (p.slug || p.id)).slice(0, 3);
    root.innerHTML = `
    ${stateHtml(
      loadFailed ? 'This article could not load' : 'We could not find that post',
      loadFailed
        ? 'Something went wrong while fetching this article. Try again, or head back to the blog for the latest posts.'
        : 'The link may be old, or the post may have moved. The latest articles are below — or browse the full blog.',
      `${loadFailed ? `<button type="button" class="btn-gold" id="post-retry">${icon('loop', 17)} Try again</button>` : ''}
       <a class="btn-gold" href="/blog" data-nav>${icon('back', 17)} Back to blog</a>
       <a class="btn-glass" href="/" data-nav>Go home</a>`
    )}
    ${recentCards.length ? `
    <section class="post-related" aria-labelledby="post-recent">
      <h2 id="post-recent">Latest from the blog</h2>
      <div class="blog-grid" style="margin-top:0">${recentCards.map(cardHtml).join('')}</div>
    </section>` : ''}`;
    root.querySelector('#post-retry')?.addEventListener('click', () => renderBlogPostPage({ root, params }));
    return;
  }

  updatePageSeo({
    title: `${post.title || 'Blog post'} | LibraVault Blog`,
    description: post.excerpt || 'A guide from the LibraVault blog — free books, audiobooks and classic cinema from the Internet Archive.',
    type: 'article',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: String(post.title || ''),
      description: String(post.excerpt || ''),
      datePublished: Number.isNaN(new Date(post.date).getTime()) ? '' : new Date(post.date).toISOString(),
      ...(post.updated && !Number.isNaN(new Date(post.updated).getTime())
        ? { dateModified: new Date(post.updated).toISOString() } : {}),
      image: 'https://ebookmela.co.in/icons/icon-512.png',
      author: { '@type': 'Organization', name: 'LibraVault', url: 'https://ebookmela.co.in/' },
      publisher: { '@type': 'Organization', name: 'LibraVault', url: 'https://ebookmela.co.in/',
        logo: { '@type': 'ImageObject', url: 'https://ebookmela.co.in/icons/icon-512.png' } },
      mainEntityOfPage: `https://ebookmela.co.in${postHref(post)}`
    }
  });

  /* Related: same tag first, then the rest; never blocks the article. */
  let related = [];
  try {
    const all = (await listPosts()) || [];
    const others = (Array.isArray(all) ? all : [])
      .filter((p) => p && (p.slug || p.id) && String(p.slug || p.id) !== String(post.slug || post.id));
    related = [
      ...others.filter((p) => post.tag && p.tag === post.tag),
      ...others.filter((p) => !post.tag || p.tag !== post.tag)
    ].slice(0, 3);
  } catch { related = []; }
  if (token !== renderToken) return;

  const articleBody = bodyHtml(post.body);
  root.innerHTML = `${BLOG_STYLE}
  <article class="post-wrap fade-in-up">
    <a class="post-back" href="/blog" data-nav>${icon('back', 16)} Back to blog</a>
    <header class="post-banner" style="background:${escapeHtml(safeGradient(post))}">
      <span class="post-banner-mark" aria-hidden="true">L</span>
      ${post.tag ? `<span class="blog-cover-tag">${escapeHtml(post.tag)}</span>` : ''}
      <h1>${escapeHtml(post.title || 'Untitled post')}</h1>
      <div class="post-banner-meta">
        ${post.date ? `<span>${escapeHtml(formatDate(post.date))}</span>` : ''}
        <span>${readingMinutes(post)} min read</span>
        <span>LibraVault Blog</span>
      </div>
    </header>
    ${post.excerpt ? `<p class="post-lead">${escapeHtml(post.excerpt)}</p>` : ''}
    ${articleBody
      ? `<div class="post-body">${articleBody}</div>`
      : '<div class="post-body"><p>This post has no body text yet — explore the library while it is being written.</p></div>'}
    <div class="post-actions">
      <button type="button" class="btn-gold" id="post-share">${icon('share', 17)} Share article</button>
      <button type="button" class="btn-glass" id="post-copy">${icon('copy', 17)} Copy link</button>
      <a class="btn-glass" href="/blog" data-nav>${icon('back', 17)} All posts</a>
      <a class="btn-glass" href="/books" data-nav>${icon('books', 17)} Browse books</a>
    </div>
  </article>
  <div style="max-width:820px;margin:26px auto 6px;padding:0 4px">
    ${commentsSectionHtml({ type: 'blog', targetId: post.slug || post.id })}
  </div>
  ${related.length ? `
  <section class="post-related" aria-labelledby="post-related-h">
    <h2 id="post-related-h">Keep reading</h2>
    <div class="blog-grid" style="margin-top:0">${related.map(cardHtml).join('')}</div>
  </section>` : ''}
  <div data-post-newsletter style="max-width:720px;margin:30px auto 6px"></div>`;
  mountNewsletter(root.querySelector('[data-post-newsletter]'), { source: 'blog-post' });
  bindCommentsSection(root, { type: 'blog', targetId: post.slug || post.id, title: post.title || 'Blog post', href: postHref(post) });

  const shareUrl = `${window.location.origin}${postHref(post)}`;
  root.querySelector('#post-copy')?.addEventListener('click', async () => {
    showToast(await copyLink(shareUrl) ? 'Article link copied' : `Copy this link: ${shareUrl}`);
  });
  root.querySelector('#post-share')?.addEventListener('click', async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: post.title || 'LibraVault Blog', text: post.excerpt || '', url: shareUrl });
        return;
      } catch { /* cancelled or unsupported — fall through to copy */ }
    }
    showToast(await copyLink(shareUrl) ? 'Article link copied — share it anywhere' : `Copy this link: ${shareUrl}`);
  });
}
