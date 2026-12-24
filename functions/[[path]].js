/**
 * Optional Cloudflare Pages Function — Bot-Only Dynamic SEO & OpenGraph Injector ($0 Cost)
 *
 * - Normal users receive the static SPA directly. The ONE human-path
 *   exception is the LCP cover preload below: a human GET on an item
 *   page whose hero is the archive.org cover (/book/ /watch/ /audio/
 *   /software/ /item/ :id) gets the same shell with a pattern-based
 *   <link rel="preload" as="image" fetchpriority="high"> for
 *   https://archive.org/services/img/<id> injected into <head> — the
 *   exact URL the client later renders (archiveApi getThumbnailUrl),
 *   derived from the URL alone with NO metadata fetch, so the cover
 *   download starts at HTML-parse time instead of after JS + the
 *   client metadata round-trip. Humans no longer wait on a server
 *   metadata fetch (canonical-type check) before first byte; that
 *   check + 301 now runs for bots only, where indexing needs it.
 *   /image/:id is deliberately excluded: its LCP image is the first
 *   gallery file, not services/img (thumbnail is only a no-files
 *   fallback), so preloading it would waste mobile bandwidth.
 *   /read/:id likewise (reader embed, no cover hero). Server Safe
 *   Mode on (constant/env) skips the preload entirely.
 * - Search engines & social link previews (Googlebot, Bingbot, WhatsApp, Twitterbot,
 *   facebookexternalhit, TelegramBot, LinkedInBot) hitting /item/:id, /watch/:id,
 *   /audio/:id, /read/:id, /image/:id, or /software/:id get dynamic <title>,
 *   OpenGraph image, and JSON-LD injected into index.html with 24h edge caching.
 * - Bots hitting /creator/:name get a dynamic creator <title>/description/
 *   canonical + CollectionPage/Person JSON-LD (no archive.org fetch needed —
 *   the name is in the URL). Human visitors are never touched.
 * - Bots hitting /language/:code get the same treatment (CollectionPage
 *   JSON-LD); /language/ben canonicalises to the curated /bengali page.
 * - Bots hitting /year/:yyyy (or /year/:yyyy s decade) and
 *   /publisher/:name get the same CollectionPage treatment; filter
 *   query strings (?type=&lang=&tag=&sort=) canonicalise to the bare
 *   facet page. Invalid years get no injected SEO (SPA shows a
 *   friendly browse-by-decade page instead).
 * - Bots hitting /tag/:name, /archive-collection/:id and
 *   /uploader/:name get the same CollectionPage treatment; filter
 *   query strings canonicalise to the bare taxonomy page. An
 *   email-shaped /uploader/<value> (contains '@' after decoding)
 *   still opens direct with 200 for bots and humans alike, but
 *   both responses carry X-Robots-Tag: noindex plus a robots
 *   noindex meta (canonical stays the self slug) so a raw email
 *   address is never invited into the index; username uploaders
 *   stay indexable exactly as before.
 * - Every bot response above ALSO carries server-rendered visible
 *   body content inside <main id="page-root"> (h1, description,
 *   facet links, popular-item lists — functions/_botBody.js), so a
 *   crawler that does not execute JS still sees real page text and
 *   internal links, not just head meta. Hub/static pages (home,
 *   /books, /about, …) get the same body treatment plus their own
 *   title/canonical. Human visitors are never touched: the app
 *   replaces page-root on render, so nothing ever shows twice.
 * - Safe Mode on the bot path is the deployed constant / env var
 *   ONLY (botSafeModeOn below) — no Firebase/Firestore request is
 *   ever made for a bot. Unlicensed items and non-licence-checked
 *   taxonomy pages get a generic body (h1 + browse links, no item
 *   description/download/cover leak); adult items get a generic
 *   18+ notice body. A bot never receives an empty body.
 * - Taxonomy URLs are clean slugs (functions/_slug.js): every old
 *   encoded/non-canonical creator/tag/language/year/publisher/
 *   uploader/archive-collection URL 301s to /<kind>/<slug> with
 *   the query dropped, bots get that slug as canonical with a
 *   humanized title ('Salomone Trismosin'), and bot internal
 *   links are clean. Humans on the clean slug get the shell.
 *   A hyphen alias of an underscore item ID 301s to the canonical
 *   underscore ID only when the hyphen form is verifiably absent
 *   and the underscore form verifiably exists.
 * - NEVER proxies videos, audio, PDFs, or images.
 */

import { SAFE_MODE_SERVER_DEFAULT, isLicensedLicense } from './_safeMode.js';
import { legacyRedirect } from './_legacy.js';
import { onRequest as sitemapIndexRequest } from './sitemap-index.xml.js';
import { onRequest as sitemapItemsRequest } from './sitemap-items.xml.js';
import {
  buildCollectionJsonLd, buildFacetBody, buildGenericBody, buildHubBody,
  buildItemBody, buildItemFaqs, buildItemFallbackBody, buildItemJsonLd,
  buildSiteJsonLd,
  facetQueryFor, fetchFacetItems, fetchItemStats, fetchJsonTimeout,
  injectBotBody, isAdultMeta, languageCodes, primaryRoute,
  taxonomyDisplay, taxonomySlugTarget
} from './_botBody.js';
import { itemSlugAlias } from './_slug.js';

const BOT_UA_REGEX = /googlebot|bingbot|duckduckbot|yandex|slurp|baiduspider|facebookexternalhit|twitterbot|whatsapp|telegrambot|linkedinbot|discordbot|applebot/i;
const ITEM_ROUTE_REGEX = /^\/(item|book|watch|audio|read|image|software)\/([^/?#]+)/i;
// Human LCP cover preload: only routes whose hero/poster IS the
// services/img cover (details cover + backdrop, watch poster, audio
// cover). Strict end anchor — /book/<id>/extra is not an item page
// and must not waste a preload. /image/ and /read/ excluded (above).
const HUMAN_COVER_PRELOAD_REGEX = /^\/(book|watch|audio|software|item)\/([^/?#]+)\/?$/i;
// Every taxonomy kind shares one clean-slug route shape. These are
// exactly the taxonomy wildcards already in web-app/_routes.json
// (/creator/* /tag/* /language/* /year/* /publisher/* /uploader/*
// /archive-collection/*), so the 301/canonical logic below spends
// no Function quota on any new route family.
const TAXONOMY_ROUTE_REGEX =
  /^\/(creator|tag|language|year|publisher|uploader|archive-collection)\/([^/?#]+)\/?$/i;
// Placeholder creator names never get indexed SEO (mirrors followButton.js).
const CREATOR_PLACEHOLDERS = new Set(['unknown', 'unknown author', 'internet archive', 'anonymous']);
const CREATOR_PLACEHOLDER_SLUGS = new Set(
  ['unknown', 'unknown-author', 'internet-archive', 'anonymous']);
// Mirrors LANGUAGE_NAMES in web-app/js/pages/languagePage.js.
const LANGUAGE_NAMES = {
  ben: 'Bengali', hin: 'Hindi', eng: 'English', urd: 'Urdu', ara: 'Arabic',
  spa: 'Spanish', fra: 'French', deu: 'German', por: 'Portuguese', rus: 'Russian',
  tam: 'Tamil', tel: 'Telugu', mar: 'Marathi', guj: 'Gujarati', pan: 'Punjabi',
  kan: 'Kannada', mal: 'Malayalam', ori: 'Odia', asm: 'Assamese', san: 'Sanskrit',
  per: 'Persian', fas: 'Persian', tur: 'Turkish', ind: 'Indonesian', ita: 'Italian',
  jpn: 'Japanese', kor: 'Korean', chi: 'Chinese', zho: 'Chinese'
};

function escAttr(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Safe Mode for bot responses: deployed constant or SAFE_MODE env
 * var only. Deliberately NOT isServerSafeModeOn() — that helper may
 * read Firestore, and no Firebase request may happen on the bot
 * path (user instruction). Turning Safe Mode on for bots therefore
 * needs the constant/env flip + deploy, exactly as _safeMode.js
 * documents for the site-wide switch.
 */
function botSafeModeOn(env) {
  return SAFE_MODE_SERVER_DEFAULT === true
    || String(env?.SAFE_MODE || '').toLowerCase() === 'true';
}

const BOT_CACHE = 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600, stale-if-error=86400';
const BOT_CACHE_SHORT = 'public, max-age=300, s-maxage=3600, stale-while-revalidate=300';

// Email-uploader privacy (user-approved): /uploader/<value> whose
// decoded value contains '@' is an email address, not a public
// username. The page itself stays live and direct (200, canonical
// = self slug, display masked client/bot-side), but neither the
// bot nor the human server response may invite indexing it:
// X-Robots-Tag: noindex header + robots noindex meta in <head>.
// Detection is on the raw route segment decoded once, so the
// plain (a@b.com), encoded (a%40b.com) and malformed-encoding
// forms are all caught before any slug/301 logic runs.
const UPLOADER_EMAIL_ROBOTS = 'noindex,follow';
function isEmailUploaderValue(kind, rawSegment) {
  if (kind !== 'uploader') return false;
  const raw = String(rawSegment || '');
  try {
    return decodeURIComponent(raw).includes('@');
  } catch {
    // Malformed percent-encoding: a literal '@' or an encoded
    // '%40' still marks the value as email-shaped — noindex is
    // the safe side for a value we cannot fully decode.
    return raw.includes('@') || /%40/i.test(raw);
  }
}

/**
 * Set exactly one robots meta in <head>: replace any robots tag
 * the shell already carries (its value must never override the
 * per-page decision — e.g. an index,follow shell default would
 * silently re-index an email uploader), else insert before
 * </head>. No </head> -> HTML returned untouched.
 */
function withRobotsMeta(html, robots) {
  const tag = `<meta name="robots" content="${robots}" />`;
  if (/<meta\b[^>]*\bname=["']robots["'][^>]*>/i.test(html)) {
    return html.replace(/<meta\b[^>]*\bname=["']robots["'][^>]*>/i, tag);
  }
  if (/<\/head>/i.test(html)) {
    return html.replace(/<\/head>/i, `  ${tag}\n</head>`);
  }
  return html;
}

/**
 * Final head extras for every bot response, derived from the
 * canonical already in the HTML:
 *  - robots meta (index,follow normally; noindex,follow for Safe
 *    Mode generic / adult / thin fallback pages — links still
 *    crawlable, page itself not invited into the index);
 *  - hreflang: the UI has 23 languages but URLs do not vary by
 *    language, so per-language hreflang alternates would be fake.
 *    The only truthful entries are x-default -> canonical, plus
 *    bn -> /bengali on the Bengali page itself (its content really
 *    is Bengali). Item language lives in JSON-LD inLanguage, which
 *    describes the work, not the page UI language.
 *  - twitter:card summary_large_image (cover-led cards).
 */
function finalizeBotHead(html, robots) {
  let out = html.replace(
    /<meta name="twitter:card" content="[^"]*"\s*\/?>/i,
    '<meta name="twitter:card" content="summary_large_image" />');
  // Exactly one robots meta, always the per-page value: an
  // existing shell tag is replaced, never left to contradict it
  // (email-uploader / Safe Mode / adult noindex must win).
  out = withRobotsMeta(out, robots);
  const canonical = /<link rel="canonical" href="([^"]*)"/i.exec(out)?.[1] || '';
  // Idempotent: never duplicate a hreflang tag the shell (or a
  // previous pass) already carries.
  const extras = [];
  if (canonical && !/hreflang="x-default"/i.test(out)) {
    extras.push(`<link rel="alternate" hreflang="x-default" href="${canonical}" />`);
    if (/\/bengali\/?$/.test(canonical) && !/hreflang="bn"/i.test(out)) {
      extras.push(`<link rel="alternate" hreflang="bn" href="${canonical}" />`);
    }
  }
  if (extras.length && /<\/head>/i.test(out)) {
    out = out.replace(/<\/head>/i, `  ${extras.join('\n  ')}\n</head>`);
  }
  return out;
}

function botHtmlResponse(html, cacheControl = BOT_CACHE, { robots = 'index,follow,max-image-preview:large' } = {}) {
  const headers = {
    'content-type': 'text/html; charset=UTF-8',
    'cache-control': cacheControl,
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    // Agent discovery only — no preload/preconnect here: the
    // shell already carries exactly 4 preconnects and its CSS
    // preloads; repeating hints in the header duplicates them.
    link: '</.well-known/ard.json>; rel="ard"; type="application/json", ' +
      '</.well-known/ai-catalog.json>; rel="ai-catalog"; type="application/json"',
    // Bot HTML differs from the human shell at the same URL.
    vary: 'User-Agent'
  };
  // A noindex page says so in the header too, not only the meta:
  // header + meta agree even if a crawler reads just one of them
  // (email uploaders, Safe Mode generic, adult, thin fallbacks).
  if (/\bnoindex\b/i.test(robots)) headers['x-robots-tag'] = 'noindex';
  return new Response(finalizeBotHead(html, robots), { headers });
}

async function shellHtml(env, url) {
  const assetRes = await env.ASSETS.fetch(new URL('/index.html', url.origin));
  return assetRes.text();
}

/**
 * Branded 404 + explicit SPA shell (2026-12-21).
 * web-app/404.html is Cloudflare Pages' custom-404 file: unmatched
 * static paths (unknown routes outside _routes.json, missing assets)
 * are served it WITH a real 404 status — no Function quota spent.
 * The flip side: next() on a known SPA route would now also land on
 * 404.html (no static file matches /creator/:name etc.), so every
 * known-route human/bot fallback below serves the shell explicitly
 * via shellResponse(), and unknown Function-routed paths return
 * notFoundResponse() — real 404, noindex, search + shelves, never a
 * soft-200 and never a dead end. Legacy aliases redirect BEFORE
 * either (legacyRedirect runs first in onRequest).
 */
async function shellResponse(env, url, next) {
  try {
    const res = await env.ASSETS.fetch(new URL('/index.html', url.origin));
    if (res && res.ok) {
      const headers = new Headers(res.headers);
      headers.set('cache-control', 'no-cache');
      headers.set('vary', 'User-Agent');
      return new Response(res.body, { status: res.status, headers });
    }
  } catch { /* fall through */ }
  return next();
}

/**
 * Human email-uploader shell: the plain SPA shell (the page opens
 * direct, 200, client renders/masks as usual) with the privacy
 * signals a crawler that fetches as a human would still see —
 * X-Robots-Tag: noindex header, robots noindex meta in <head>,
 * and the canonical pointed at this page itself instead of the
 * shell's home canonical. Asset headers are preserved; only the
 * stale body validators (content-length/etag) are dropped.
 * Any failure still falls back to next() — never a dead end —
 * with the noindex header/meta applied to that response too.
 */
async function noindexShellResponse(env, url, next) {
  const canonicalUrl = `${url.origin}${url.pathname}`;
  const applyNoindex = (html) => withRobotsMeta(html, UPLOADER_EMAIL_ROBOTS)
    .replace(/<link rel="canonical" href="[^"]*" id="canonical-link"\s*\/?>/i,
      `<link rel="canonical" href="${escAttr(canonicalUrl)}" id="canonical-link" />`)
    .replace(/<meta property="og:url" content="[^"]*"\s*\/?>/i,
      `<meta property="og:url" content="${escAttr(canonicalUrl)}" />`);
  try {
    const res = await env.ASSETS.fetch(new URL('/index.html', url.origin));
    if (res && res.ok) {
      const headers = new Headers(res.headers);
      headers.delete('content-length');
      headers.delete('etag');
      if (!headers.has('content-type')) {
        headers.set('content-type', 'text/html; charset=UTF-8');
      }
      headers.set('x-robots-tag', 'noindex');
      headers.set('vary', 'User-Agent');
      return new Response(applyNoindex(await res.text()),
        { status: 200, headers });
    }
  } catch { /* fall through to next() below */ }
  const fallback = await next();
  try {
    const headers = new Headers(fallback.headers);
    headers.delete('content-length');
    headers.delete('etag');
    headers.set('x-robots-tag', 'noindex');
    headers.set('vary', 'User-Agent');
    headers.set('cache-control', 'no-cache');
    const isHtml = /text\/html/i.test(headers.get('content-type') || '');
    return new Response(
      isHtml ? applyNoindex(await fallback.text()) : fallback.body,
      { status: fallback.status, headers });
  } catch {
    return fallback;
  }
}

async function notFoundResponse(env, url) {
  const headers = {
    'content-type': 'text/html; charset=UTF-8',
    'cache-control': 'public, max-age=300, s-maxage=600, stale-while-revalidate=3600',
    'x-robots-tag': 'noindex, follow',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin'
  };
  try {
    const res = await env.ASSETS.fetch(new URL('/404.html', url.origin));
    if (res && res.ok) {
      return new Response(await res.text(), { status: 404, headers });
    }
  } catch { /* inline fallback below */ }
  return new Response(
    '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" />' +
    '<title>404 — Page not found | LibraVault</title>' +
    '<meta name="robots" content="noindex,follow" /></head><body>' +
    '<h1>404 — Page not found</h1><p><a href="/">Home</a> · ' +
    '<a href="/books">Books</a> · <a href="/video">Video</a> · ' +
    '<a href="/audio">Audio</a> · <a href="/bengali">Bengali</a> · ' +
    '<a href="/search">Search</a></p></body></html>',
    { status: 404, headers });
}

// Real SPA routes (mirror web-app/js/app.js router.add list): these
// get the shell with 200; anything else the Function sees that legacy
// rescue did not claim is a genuine unknown -> branded 404.
const KNOWN_SPA_ROUTE = new RegExp(
  '^/(?:books|audio|video|images|software|bengali|search|collections|' +
  'library|offline|tools|settings|features|updates|login|signup|' +
  'dashboard|leaderboard|admin|download|pro|donate|products|blog|' +
  'about|contact|privacy|terms|dmca|faq|wishlist|quiz|redeem|gift)/?$' +
  '|^/(?:language|creator|tag|archive-collection|uploader|year|' +
  'publisher|collection|product|blog|offline)/[^/]+/?$', 'i');
const EXACT_ITEM_ROUTE = /^\/(item|book|watch|audio|read|image|software)\/[^/?#]+\/?$/i;

/**
 * Human item page: static shell + cover resource hints, zero
 * metadata fetch.
 *
 * MAIN COVER eager load (user order 2026-12-19, reversing the
 * v1.10.2 lazy main cover): on /book/ /audio/ /software/ /item/
 * (and /watch/, whose poster preload never went away) the main
 * cover loads FIRST. This response injects
 * <link rel="preload" as="image" fetchpriority="high"> for the
 * cover so its download starts at HTML-parse time, before JS and
 * before the client metadata round-trip; the client then renders
 * the cover <img src> immediately with loading="eager"
 * fetchpriority="high" (itemDetailsPage.js / audioPlayerPage.js),
 * reusing the preloaded bytes. Everything else (similar items,
 * grids, rails, cards) stays loading="lazy" client-side.
 * /image/ stays excluded (HUMAN_COVER_PRELOAD_REGEX): its main
 * image is the first gallery file, not services/img, and that
 * <img> already renders eager/high client-side.
 *
 * The preload href must match the client's cover URL byte-for-byte
 * or the preload is wasted: web-app/js/services/archiveApi.js
 * getThumbnailUrl(cleanId) = services/img/<encodeURIComponent(id)>,
 * where cleanId is the router-decoded param, trimmed
 * (getItemMetadata); item.thumbnail is exactly that string and is
 * what the client puts in <img src> (and the hero backdrop).
 * Mirror that exactly below, including the router's
 * malformed-encoding fallback (raw segment, router.js).
 * Any failure falls back to next() — the plain SPA shell, never a
 * dead end. Headers mirror web-app/_headers /* (function responses
 * ignore that file): HTML revalidates so a new release stamp is
 * picked up at once; Vary because bot HTML differs at the same URL.
 *
 * Adult / Safe Mode: server Safe Mode on (constant/env) skips this
 * response entirely (onRequest gate), so no cover is preloaded
 * ahead of the client's guard. A per-browser Safe Mode toggle or
 * an adult-tagged item is invisible server-side without a metadata
 * fetch (deliberately not done — it would delay first byte), so
 * the preload may fetch cover bytes the client guard then never
 * displays unblurred: preload is not rendered, the adult gate
 * still runs before the page handler, and the gate's own blurred
 * cover uses this same URL. No unblurred adult cover can show
 * before confirmation through this path.
 */
async function humanItemPreloadResponse({ url, env, next }, rawId) {
  let identifier;
  try {
    identifier = decodeURIComponent(rawId).trim();
  } catch {
    identifier = String(rawId || '').trim();
  }
  if (!identifier || identifier.length > 255) return shellResponse(env, url, next);
  try {
    const assetRes = await env.ASSETS.fetch(new URL('/index.html', url.origin));
    if (!assetRes || !assetRes.ok) return shellResponse(env, url, next);
    let html = await assetRes.text();
    const cover = `https://archive.org/services/img/${encodeURIComponent(identifier)}`;
    const hints = [];
    // Preconnects already ship in index.html (plain for no-cors
    // cover <img>, crossorigin for CORS API fetches); re-add only if
    // a future shell edit drops them, never duplicate.
    if (!/rel="preconnect" href="https:\/\/archive\.org"\s*\/>/i.test(html)) {
      hints.push('<link rel="preconnect" href="https://archive.org" />');
    }
    if (!/rel="preconnect" href="https:\/\/archive\.org" crossorigin/i.test(html)) {
      hints.push('<link rel="preconnect" href="https://archive.org" crossorigin />');
    }
    // Main-cover preload for every route this handler serves
    // (/book/ /watch/ /audio/ /software/ /item/ — the caller has
    // already matched HUMAN_COVER_PRELOAD_REGEX): the cover is the
    // LCP element and loads first, ahead of JS + metadata.
    if (!html.includes(`rel="preload" as="image"`) || !html.includes(escAttr(cover))) {
      hints.push(`<link rel="preload" as="image" fetchpriority="high" href="${escAttr(cover)}" />`);
    }
    const injection = `\n  ${hints.join('\n  ')}`;
    // As early in <head> as possible (right after viewport, before
    // fonts/CSS) so the preload scanner starts the cover first.
    if (/<meta name="viewport"[^>]*>/i.test(html)) {
      html = html.replace(/<meta name="viewport"[^>]*>/i,
        (m) => m + injection);
    } else if (/<\/head>/i.test(html)) {
      html = html.replace(/<\/head>/i, `${injection}\n</head>`);
    } else {
      return shellResponse(env, url, next);
    }
    return new Response(html, {
      headers: {
        'content-type': 'text/html; charset=UTF-8',
        'cache-control': 'no-cache',
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'strict-origin-when-cross-origin',
        // Same hints as the injected <link> tags, as a Link header:
        // browsers start the cover/CSS from the headers before the
        // body parses, and Cloudflare can cache + replay these as a
        // 103 Early Hints response on repeat requests for this URL
        // (custom domain needs the zone Early Hints toggle on).
        // CSS stamp must match index.html (see web-app/_headers).
        // No preconnect entries: index.html already ships exactly
        // 4 (archive.org plain+crossorigin, fonts.googleapis.com,
        // fonts.gstatic.com crossorigin) — header repeats made 6
        // preconnect hints on item pages (>4). Cover/CSS preloads
        // stay: starting them from headers/103 is their purpose,
        // and the matching <link> tags are deduped by the browser.
        link: `<${cover}>; rel=preload; as=image; fetchpriority=high, </css/tokens.css?v=20261224b>; rel=preload; as=style, </css/layout.css?v=20261224b>; rel=preload; as=style, </css/components.css?v=20261224b>; rel=preload; as=style, </.well-known/ard.json>; rel="ard"; type="application/json", </.well-known/ai-catalog.json>; rel="ai-catalog"; type="application/json"`,
        vary: 'User-Agent'
      }
    });
  } catch {
    return shellResponse(env, url, next);
  }
}

/**
 * Generic bot body (h1 + intro + section links, head untouched)
 * for pages whose real content must not be exposed to bots or
 * cannot be derived: Safe Mode unlicensed items/taxonomies,
 * placeholder names, malformed/invalid facet values. Never an
 * empty body, never a dead end.
 */
async function genericBotResponse({ url, env, next }, heading, intro, { robots = 'noindex,follow' } = {}) {
  try {
    const html = await shellHtml(env, url);
    return botHtmlResponse(
      injectBotBody(html, buildGenericBody({ heading, intro })),
      BOT_CACHE_SHORT, { robots });
  } catch {
    return shellResponse(env, url, next);
  }
}

const GENERIC_INTRO = 'LibraVault is a free open library of public-domain ' +
  'and openly licensed books, audiobooks, films, images and software ' +
  'from the Internet Archive. Browse a section below to keep exploring.';

/** Replace the ld-json-root script with a CollectionPage graph. */
function withCollectionJsonLd(html, opts) {
  const jsonLd = JSON.stringify(buildCollectionJsonLd(opts))
    .replace(/</g, '\\u003c');
  return html.replace(
    /<script type="application\/ld\+json" id="ld-json-root">[\s\S]*?<\/script>/i,
    `<script type="application/ld+json" id="ld-json-root">${jsonLd}</script>`);
}

/** Head injection shared by hub/static bot pages. */
function applyHead(html, { title, desc, canonicalUrl, ogType = 'website' }) {
  // Home carries WebSite + Organization; hubs/static pages carry
  // CollectionPage + BreadcrumbList (the detectable item there).
  const origin = new URL(canonicalUrl).origin;
  const isHome = new URL(canonicalUrl).pathname === '/';
  const jsonLd = JSON.stringify(isHome
    ? buildSiteJsonLd({ origin, description: desc })
    : buildCollectionJsonLd({
        name: title.replace(/ \| LibraVault$/, ''),
        description: desc,
        canonicalUrl,
        origin
      })).replace(/</g, '\\u003c');
  return html
    .replace(/<title>[^<]*<\/title>/i, `<title>${escAttr(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escAttr(desc)}" />`)
    .replace(/<meta property="og:type" content="[^"]*"\s*\/?>/i, `<meta property="og:type" content="${escAttr(ogType)}" />`)
    .replace(/<meta property="og:title" content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escAttr(title)}" />`)
    .replace(/<meta property="og:description" content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escAttr(desc)}" />`)
    .replace(/<meta property="og:url" content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${escAttr(canonicalUrl)}" />`)
    .replace(/<meta name="twitter:title" content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${escAttr(title)}" />`)
    .replace(/<meta name="twitter:description" content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${escAttr(desc)}" />`)
    .replace(/<link rel="canonical" href="[^"]*" id="canonical-link"\s*\/?>/i, `<link rel="canonical" href="${escAttr(canonicalUrl)}" id="canonical-link" />`)
    .replace(/<script type="application\/ld\+json" id="ld-json-root">[\s\S]*?<\/script>/i, `<script type="application/ld+json" id="ld-json-root">${jsonLd}</script>`);
}

/**
 * Bot-only SEO for /creator/:slug. Links carry the clean slug
 * (taxonomySlug in functions/_slug.js: 'Trismosin, Salomone' ->
 * /creator/salomone-trismosin); onRequest 301s every old encoded /
 * non-canonical form to it. Title/meta use the humanized slug
 * ('Salomone Trismosin'); the body also lists the creator's
 * popular works (one cached advancedsearch request, token-AND so
 * catalogue order does not matter). Safe Mode: generic body only,
 * same as unlicensed items.
 */
async function creatorSeoResponse({ url, env, next }, target) {
  // Clean slug in (onRequest 301s every non-canonical form here):
  // /creator/salomone-trismosin, display 'Salomone Trismosin'.
  const name = target.display;
  if (!name || name.length > 120
    || CREATOR_PLACEHOLDER_SLUGS.has(target.slug)
    || CREATOR_PLACEHOLDERS.has(target.decoded.toLowerCase())) {
    return genericBotResponse({ url, env, next }, 'Creators on LibraVault', GENERIC_INTRO);
  }
  if (botSafeModeOn(env)) {
    // Safe Mode: generic shell body only (creator pages are not
    // licence-checked as a whole) — no item list, no dynamic head.
    return genericBotResponse({ url, env, next }, name, GENERIC_INTRO);
  }

  try {
    let html = await shellHtml(env, url);

    const fullTitle = `${name} — Books, Audio & Films | LibraVault`;
    const desc = `Explore books, audiobooks, films and visual archives by ${name} on LibraVault — free public-domain works from the Internet Archive.`.slice(0, 160);
    const canonicalUrl = `${url.origin}/creator/${target.slug}`;

    html = html
      .replace(/<title>[^<]*<\/title>/i, `<title>${escAttr(fullTitle)}</title>`)
      .replace(/<meta name="description" content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escAttr(desc)}" />`)
      .replace(/<meta property="og:type" content="[^"]*"\s*\/?>/i, '<meta property="og:type" content="profile" />')
      .replace(/<meta property="og:title" content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escAttr(fullTitle)}" />`)
      .replace(/<meta property="og:description" content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escAttr(desc)}" />`)
      .replace(/<meta property="og:url" content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${escAttr(canonicalUrl)}" />`)
      .replace(/<meta name="twitter:title" content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${escAttr(fullTitle)}" />`)
      .replace(/<meta name="twitter:description" content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${escAttr(desc)}" />`)
      .replace(/<link rel="canonical" href="[^"]*" id="canonical-link"\s*\/?>/i, `<link rel="canonical" href="${escAttr(canonicalUrl)}" id="canonical-link" />`);

    const { numFound, docs } = await fetchFacetItems(
      facetQueryFor('creator', name), { safeMode: false });
    html = withCollectionJsonLd(html, {
      name: fullTitle.replace(/ \| LibraVault$/, ''), description: desc,
      canonicalUrl, origin: url.origin, docs,
      about: { '@type': 'Person', name }
    });
    html = injectBotBody(html, buildFacetBody({
      kind: 'creator', value: name, heading: name,
      intro: `Books, audiobooks, films and visual archives by ${name}, ` +
        'preserved in the Internet Archive and free to read, listen, ' +
        'watch and download on LibraVault.',
      numFound, docs
    }));
    return botHtmlResponse(html, docs.length ? BOT_CACHE : BOT_CACHE_SHORT);
  } catch {
    return shellResponse(env, url, next);
  }
}

/**
 * Bot-only SEO for /language/:code. Title/meta derive from the code
 * itself; the body lists popular works in that language (Safe Mode
 * restricts the list to licensed items). Unknown codes display as
 * matching the client page. /language/ben canonicalises to /bengali —
 * the curated Bengali page is the one indexed URL for Bengali works.
 * Safe Mode: the body list is licence-restricted in the query and
 * re-checked per item, matching the client's own Safe Mode filter.
 */
async function languageSeoResponse({ url, env, next }, target) {
  // Slug is the code ('eng', 'pt-br'); a language-name slug
  // ('english', 'bengali' — the old encoded name, slugified)
  // resolves to its code for the query. Bengali canonicalises to
  // the curated /bengali page either way.
  const slug = target.slug;
  const nameBySlug = Object.entries(LANGUAGE_NAMES)
    .find(([, name]) => name.toLowerCase() === slug)?.[0];
  const code = LANGUAGE_NAMES[slug] ? slug : (nameBySlug || slug);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 20
    || (!LANGUAGE_NAMES[code] && !/^[a-z]{2,3}(?:-[a-z]{2})?$/.test(code))) {
    return genericBotResponse({ url, env, next }, 'Languages on LibraVault', GENERIC_INTRO);
  }

  try {
    let html = await shellHtml(env, url);

    const name = LANGUAGE_NAMES[code]
      || (code.length <= 3 ? code.toUpperCase() : target.display);
    const fullTitle = `${name} Books, Audio & Films | LibraVault`;
    const desc = `${name} books, audiobooks, films, images and software from the Internet Archive — free to read, listen, watch and download on LibraVault.`.slice(0, 160);
    const canonicalUrl = code === 'ben'
      ? `${url.origin}/bengali`
      : `${url.origin}/language/${slug}`;

    html = html
      .replace(/<title>[^<]*<\/title>/i, `<title>${escAttr(fullTitle)}</title>`)
      .replace(/<meta name="description" content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escAttr(desc)}" />`)
      .replace(/<meta property="og:title" content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escAttr(fullTitle)}" />`)
      .replace(/<meta property="og:description" content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escAttr(desc)}" />`)
      .replace(/<meta property="og:url" content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${escAttr(canonicalUrl)}" />`)
      .replace(/<meta name="twitter:title" content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${escAttr(fullTitle)}" />`)
      .replace(/<meta name="twitter:description" content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${escAttr(desc)}" />`)
      .replace(/<link rel="canonical" href="[^"]*" id="canonical-link"\s*\/?>/i, `<link rel="canonical" href="${escAttr(canonicalUrl)}" id="canonical-link" />`);

    const { numFound, docs } = await fetchFacetItems(
      facetQueryFor('language', code), { safeMode: botSafeModeOn(env) });
    html = withCollectionJsonLd(html, {
      name: `${name} Books, Audio & Films`, description: desc,
      canonicalUrl, origin: url.origin, docs,
      inLanguage: languageCodes([code])[0] || code
    });
    html = injectBotBody(html, buildFacetBody({
      kind: 'language', value: code,
      heading: `${name} Books, Audio & Films`,
      intro: `${name} books, audiobooks, films, images and software ` +
        'from the Internet Archive — free to read, listen, watch and ' +
        'download on LibraVault.',
      numFound, docs,
      extraLinks: code === 'ben'
        ? [['/bengali', 'বাংলা সংগ্রহ · Bengali Collection']] : []
    }));
    return botHtmlResponse(html, docs.length ? BOT_CACHE : BOT_CACHE_SHORT);
  } catch {
    return shellResponse(env, url, next);
  }
}

/**
 * Bot-only SEO for /year/:yyyy, /year/:yyyy s (decade) and
 * /publisher/:name. Title/meta derive from the URL itself, matching
 * web-app/js/pages/facetPage.js; the body lists popular works for
 * the facet (Safe Mode restricts the list to licensed items). Filter
 * query strings never enter the canonical — one indexed URL per year /
 * decade / publisher. Invalid years and placeholder publishers get the
 * generic shell (the SPA renders a friendly non-dead-end page).
 * Safe Mode: the body list is licence-restricted in the query and
 * re-checked per item, matching the client's own Safe Mode filter.
 */
async function facetSeoResponse({ url, env, next }, kind, target) {
  const value = target.slug;
  const display = target.display;

  let fullTitle;
  let heading;
  let intro;
  let desc;
  let canonicalUrl;
  let about;
  let queryValue;
  if (kind === 'year') {
    const maxYear = new Date().getFullYear() + 1;
    const decade = /^(\d{3,4})s$/.exec(value);
    const range = /^(\d{3,4})-(\d{3,4})$/.exec(value);
    if (decade) {
      const start = Math.floor(Number(decade[1]) / 10) * 10;
      if (start < 100 || start > maxYear) {
        return genericBotResponse({ url, env, next }, 'Browse by Year', GENERIC_INTRO);
      }
      heading = `Books, Audio & Films from the ${start}s`;
      intro = `Books, audiobooks, films, images and software published ` +
        `in the ${start}s, preserved in the Internet Archive and free ` +
        'to read, listen, watch and download on LibraVault.';
      fullTitle = `Books, Audio & Films from the ${start}s | LibraVault`;
      desc = `Explore books, audiobooks, films, images and software published in the ${start}s, preserved in the Internet Archive and free on LibraVault.`.slice(0, 160);
      canonicalUrl = `${url.origin}/year/${start}s`;
      queryValue = `${start}s`;
      about = { temporalCoverage: `${start}/${Math.min(start + 9, maxYear)}` };
    } else if (range) {
      const from = Number(range[1]);
      const to = Number(range[2]);
      if (from < 100 || to > maxYear || to < from) {
        return genericBotResponse({ url, env, next }, 'Browse by Year', GENERIC_INTRO);
      }
      heading = `Books, Audio & Films from ${from}–${to}`;
      intro = `Books, audiobooks, films, images and software published ` +
        `between ${from} and ${to}, preserved in the Internet Archive ` +
        'and free to read, listen, watch and download on LibraVault.';
      fullTitle = `Books, Audio & Films from ${from}–${to} | LibraVault`;
      desc = `Explore books, audiobooks, films, images and software published between ${from} and ${to}, preserved in the Internet Archive and free on LibraVault.`.slice(0, 160);
      canonicalUrl = `${url.origin}/year/${from}-${to}`;
      queryValue = `${from}-${to}`;
      about = { temporalCoverage: `${from}/${to}` };
    } else if (/^\d{3,4}$/.test(value)) {
      const year = Number(value);
      if (year < 100 || year > maxYear) {
        return genericBotResponse({ url, env, next }, 'Browse by Year', GENERIC_INTRO);
      }
      heading = `Books, Audio & Films from ${year}`;
      intro = `Books, audiobooks, films, images and software published ` +
        `in ${year}, preserved in the Internet Archive and free to ` +
        'read, listen, watch and download on LibraVault.';
      fullTitle = `Books, Audio & Films from ${year} | LibraVault`;
      desc = `Explore books, audiobooks, films, images and software published in ${year}, preserved in the Internet Archive and free on LibraVault.`.slice(0, 160);
      canonicalUrl = `${url.origin}/year/${year}`;
      queryValue = String(year);
      about = { temporalCoverage: String(year) };
    } else {
      return genericBotResponse({ url, env, next }, 'Browse by Year', GENERIC_INTRO);
    }
  } else {
    if (!display || display.length < 2 || display.length > 120
      || CREATOR_PLACEHOLDER_SLUGS.has(value)) {
      return genericBotResponse({ url, env, next }, 'Publishers on LibraVault', GENERIC_INTRO);
    }
    heading = `${display} — Books & Publications`;
    intro = `Books and publications from ${display} in the Internet ` +
      'Archive — free to read, listen and download on LibraVault.';
    fullTitle = `${display} — Books & Publications | LibraVault`;
    desc = `Explore books and publications from ${display} in the Internet Archive — free to read, listen and download on LibraVault.`.slice(0, 160);
    canonicalUrl = `${url.origin}/publisher/${value}`;
    queryValue = display;
    about = { about: { '@type': 'Organization', name: display } };
  }

  try {
    let html = await shellHtml(env, url);

    html = html
      .replace(/<title>[^<]*<\/title>/i, `<title>${escAttr(fullTitle)}</title>`)
      .replace(/<meta name="description" content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escAttr(desc)}" />`)
      .replace(/<meta property="og:title" content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escAttr(fullTitle)}" />`)
      .replace(/<meta property="og:description" content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escAttr(desc)}" />`)
      .replace(/<meta property="og:url" content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${escAttr(canonicalUrl)}" />`)
      .replace(/<meta name="twitter:title" content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${escAttr(fullTitle)}" />`)
      .replace(/<meta name="twitter:description" content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${escAttr(desc)}" />`)
      .replace(/<link rel="canonical" href="[^"]*" id="canonical-link"\s*\/?>/i, `<link rel="canonical" href="${escAttr(canonicalUrl)}" id="canonical-link" />`);

    const { numFound, docs } = await fetchFacetItems(
      facetQueryFor(kind, queryValue), { safeMode: botSafeModeOn(env) });
    html = withCollectionJsonLd(html, {
      name: fullTitle.replace(/ \| LibraVault$/, ''), description: desc,
      canonicalUrl, origin: url.origin, docs,
      about: about.about || null,
      temporalCoverage: about.temporalCoverage || ''
    });
    html = injectBotBody(html, buildFacetBody({
      kind, value: queryValue, heading, intro, numFound, docs
    }));
    return botHtmlResponse(html, docs.length ? BOT_CACHE : BOT_CACHE_SHORT);
  } catch {
    return shellResponse(env, url, next);
  }
}

/**
 * Bot-only SEO for /tag/:name, /archive-collection/:id and
 * /uploader/:name (web-app/js/pages/taxonomyPage.js). Tag/uploader
 * title/meta derive from the URL itself; an archive collection's real
 * title/description come from its metadata item (edge-cached 24h),
 * falling back to the id. Filter query strings
 * (?type=&year=&lang=&tag=&sort=) never enter the canonical — one
 * indexed URL per tag/collection/uploader.
 * Safe Mode: generic body only, same as /creator/:name and
 * unlicensed items — a taxonomy page is not licence-checked as a
 * whole, so Safe Mode does not invite indexing it.
 * Email uploader (slug/decoded value contains '@'): same 200 page
 * and self canonical, but noindex header + meta — the raw email
 * in the URL must never be indexed. Username uploader: indexable
 * exactly as before.
 */
async function taxonomySeoResponse({ url, env, next }, kind, target) {
  const slug = target.slug;
  const emailUploader = kind === 'uploader'
    && (slug.includes('@') || String(target.decoded || '').includes('@'));
  // Display: humanized slug for tag/collection; uploader keeps its
  // exact id in the slug/query and shows a humanized, email-safe
  // label (taxonomyDisplay) in title/heading.
  const display = kind === 'uploader'
    ? taxonomyDisplay('uploader', slug)
    : target.display;
  if (!display || display.length > 120) {
    return genericBotResponse({ url, env, next }, 'Browse LibraVault', GENERIC_INTRO);
  }
  if (botSafeModeOn(env)) {
    // Safe Mode: generic body only — no item list, no dynamic head.
    return genericBotResponse({ url, env, next }, display, GENERIC_INTRO);
  }

  let fullTitle;
  let desc;
  let heading;
  let intro;
  let queryValue;
  if (kind === 'tag') {
    fullTitle = `${display} — Books, Audio & Films | LibraVault`;
    desc = `Explore books, audiobooks, films and images tagged “${display}” in the Internet Archive, free on LibraVault.`.slice(0, 160);
    heading = `#${display}`;
    intro = `Books, audiobooks, films and images tagged “${display}” ` +
      'in the Internet Archive, free to read, listen, watch and ' +
      'download on LibraVault.';
    queryValue = display;
  } else if (kind === 'uploader') {
    fullTitle = `Uploads by ${display} | LibraVault`;
    desc = `Books, audiobooks, films and images uploaded to the Internet Archive by ${display}, free on LibraVault.`.slice(0, 160);
    heading = `Uploads by ${display}`;
    intro = `Books, audiobooks, films and images uploaded to the ` +
      `Internet Archive by ${display}, free on LibraVault.`;
    queryValue = slug;
  } else {
    fullTitle = `${display} — Archive Collection | LibraVault`;
    desc = `Browse the Internet Archive collection “${display}” — books, audiobooks, films and images, free on LibraVault.`.slice(0, 160);
    heading = display;
    intro = `Browse the Internet Archive collection “${display}” — ` +
      'books, audiobooks, films and images, free on LibraVault.';
    queryValue = slug;
    // Real collection title/description from its metadata item.
    // A hyphenated slug may be the display form of an underscore
    // id, so that exact variant is tried second — the canonical
    // URL stays the slug either way.
    const idCandidates = slug.includes('-')
      ? [slug, slug.replace(/-/g, '_')] : [slug];
    for (const candidate of idCandidates) {
      try {
        const metaRes = await fetchJsonTimeout(
          `https://archive.org/metadata/${encodeURIComponent(candidate)}`);
        const m = metaRes?.ok ? metaRes.json?.metadata : null;
        const mt = String(Array.isArray(m?.mediatype) ? m.mediatype[0] : (m?.mediatype || '')).toLowerCase();
        const realTitle = String(Array.isArray(m?.title) ? m.title[0] : (m?.title || '')).trim();
        if (mt === 'collection' && realTitle) {
          fullTitle = `${realTitle} — Archive Collection | LibraVault`;
          heading = realTitle;
          const realDesc = String(Array.isArray(m.description) ? m.description.join(' ') : (m.description || ''))
            .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
          if (realDesc) { desc = realDesc; intro = realDesc; }
          break;
        }
      } catch { /* keep the slug-derived title/description */ }
    }
  }
  const canonicalUrl = `${url.origin}/${kind}/${slug}`;
  // Uploader profile picture (verified pattern: services/img/@<username>
  // serves the account photo; no-photo accounts get a generic image,
  // still a valid og:image). Username-shaped slugs only, as client.
  const avatarUsername = kind === 'uploader'
    ? (/^@([A-Za-z0-9][A-Za-z0-9_.-]*)$/.exec(slug)?.[1]
      || (/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(slug) ? slug : ''))
    : '';
  const avatarUrl = avatarUsername
    ? `https://archive.org/services/img/@${encodeURIComponent(avatarUsername)}`
    : '';

  try {
    let html = await shellHtml(env, url);

    html = html
      .replace(/<title>[^<]*<\/title>/i, `<title>${escAttr(fullTitle)}</title>`)
      .replace(/<meta name="description" content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escAttr(desc)}" />`)
      .replace(/<meta property="og:title" content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escAttr(fullTitle)}" />`)
      .replace(/<meta property="og:description" content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escAttr(desc)}" />`)
      .replace(/<meta property="og:url" content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${escAttr(canonicalUrl)}" />`)
      .replace(/<meta name="twitter:title" content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${escAttr(fullTitle)}" />`)
      .replace(/<meta name="twitter:description" content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${escAttr(desc)}" />`)
      .replace(/<link rel="canonical" href="[^"]*" id="canonical-link"\s*\/?>/i, `<link rel="canonical" href="${escAttr(canonicalUrl)}" id="canonical-link" />`);
    if (avatarUrl) {
      html = html
        .replace(/<meta property="og:image" content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${escAttr(avatarUrl)}" />`)
        .replace(/<meta name="twitter:image" content="[^"]*"\s*\/?>/i, `<meta name="twitter:image" content="${escAttr(avatarUrl)}" />`);
    }

    const { numFound, docs } = await fetchFacetItems(
      facetQueryFor(kind, queryValue), { safeMode: false });
    html = withCollectionJsonLd(html, {
      name: fullTitle.replace(/ \| LibraVault$/, ''), description: desc,
      canonicalUrl, origin: url.origin, docs, image: avatarUrl
    });
    html = injectBotBody(html, buildFacetBody({
      kind, value: queryValue, heading, intro, numFound, docs
    }));
    return botHtmlResponse(html, docs.length ? BOT_CACHE : BOT_CACHE_SHORT,
      emailUploader ? { robots: UPLOADER_EMAIL_ROBOTS } : {});
  } catch {
    // Even the degraded shell keeps the email-uploader noindex.
    return emailUploader
      ? noindexShellResponse(env, url, next)
      : shellResponse(env, url, next);
  }
}

/**
 * Bot-only body (+ own title/canonical) for hub and public static
 * pages. Headings/intros mirror the client pages (hubPage.js,
 * bengaliPage.js, staticPages.js). /bengali also lists popular
 * Bengali works (it is the canonical Bengali facet page); other
 * hubs/static pages carry h1 + description + section links, which
 * is enough for a crawler to reach every shelf. Private/app routes
 * (admin, dashboard, login, library, …) are deliberately absent:
 * bots keep the plain shell there.
 */
const HUB_PAGES = {
  '/': {
    title: 'LibraVault — Open Books, Audiobooks, Cinema & Visual Archives',
    heading: 'LibraVault — Open Books, Audiobooks, Cinema & Visual Archives',
    intro: 'Explore millions of public-domain books, classic audiobooks, ' +
      'cinema films and high-resolution historical images streamed ' +
      'directly from the Internet Archive. Free to read, listen, watch ' +
      'and download, with no account needed.'
  },
  '/books': {
    title: 'Books & Literary Archives | LibraVault',
    heading: 'Books & Literary Archives',
    intro: 'Public-domain classics, historical manuscripts, science, ' +
      'philosophy and illustrated editions from the Internet Archive — ' +
      'free to read online and download on LibraVault.',
    links: [['/tag/literature', 'Literature'], ['/tag/history', 'History'],
      ['/tag/philosophy', 'Philosophy'], ['/tag/poetry', 'Poetry'],
      ['/bengali', 'বাংলা বই · Bengali Books']]
  },
  '/audio': {
    title: 'Audiobooks & Sound Studio | LibraVault',
    heading: 'Audiobooks & Sound Studio',
    intro: 'Human-read LibriVox audiobooks, vintage radio dramas, ' +
      'lectures and classical recordings from the Internet Archive — ' +
      'free to listen and download on LibraVault.',
    links: [['/archive-collection/librivoxaudio', 'LibriVox Audiobooks'],
      ['/archive-collection/oldtimeradio', 'Old Time Radio']]
  },
  '/video': {
    title: 'Cinema & Moving Image Vault | LibraVault',
    heading: 'Cinema & Moving Image Vault',
    intro: 'Classic feature films, film noir, historical documentaries, ' +
      'animation and open movies from the Internet Archive — free to ' +
      'watch and download on LibraVault.',
    links: [['/archive-collection/feature_films', 'Feature Films'],
      ['/tag/film-noir', 'Film Noir'],
      ['/archive-collection/classic_cartoons', 'Classic Cartoons']]
  },
  '/images': {
    title: 'High-Res Visual Gallery | LibraVault',
    heading: 'High-Res Visual Gallery',
    intro: 'Museum artworks, botanical illustrations, NASA astronomy ' +
      'photography, maps and vintage posters from the Internet ' +
      'Archive — free to view and download on LibraVault.',
    links: [['/archive-collection/nasa', 'NASA Images'],
      ['/tag/posters', 'Vintage Posters'], ['/tag/maps', 'Historical Maps']]
  },
  '/software': {
    title: 'Software & Retro Computing Vault | LibraVault',
    heading: 'Software & Retro Computing Vault',
    intro: 'Preserved programs and games for MS-DOS, Apple II, ' +
      'Commodore 64, Amiga and classic platforms from the Internet ' +
      'Archive — free on LibraVault.',
    links: [['/archive-collection/softwarelibrary', 'Software Library'],
      ['/archive-collection/softwarelibrary_msdos_games', 'MS-DOS Games']]
  },
  '/bengali': {
    title: 'বাংলা সংগ্রহ · Bengali Collection | LibraVault',
    heading: 'বাংলা সংগ্রহ · Bengali Collection',
    intro: 'Bengali books, audiobooks and films from the Internet ' +
      'Archive — বাংলা বই, অডিওবুক আর ভিডিও, সব এক জায়গায়, free to ' +
      'read, listen and watch on LibraVault.',
    facet: 'bengali'
  },
  '/collections': {
    title: 'Collections | LibraVault',
    heading: 'Collections',
    intro: 'Curated shelves of books, audiobooks, films and images ' +
      'from the Internet Archive, organised on LibraVault.'
  },
  '/search': {
    title: 'Search the Open Archive | LibraVault',
    heading: 'Search the Open Archive',
    intro: 'Search millions of public-domain and openly licensed ' +
      'books, audiobooks, films, images and software from the ' +
      'Internet Archive on LibraVault.'
  },
  '/about': {
    title: 'About | LibraVault',
    heading: 'Open knowledge, beautifully within reach',
    intro: 'LibraVault is a free, local-first library for open books, ' +
      'audiobooks, classic cinema and images from the Internet ' +
      'Archive — no account needed.'
  },
  '/contact': {
    title: 'Contact | LibraVault',
    heading: 'Talk to LibraVault',
    intro: 'Contact the LibraVault team — questions, bug reports, ' +
      'feedback and copyright requests.'
  },
  '/privacy': {
    title: 'Privacy Policy | LibraVault',
    heading: 'Your library stays yours',
    intro: 'LibraVault privacy policy: local-first storage, no data ' +
      'sale, what archive.org receives, cookies, ads and your choices.'
  },
  '/terms': {
    title: 'Terms of Use | LibraVault',
    heading: 'The rules of the reading room',
    intro: 'LibraVault terms of use: the service, archive.org content ' +
      'and licences, acceptable use, downloads, Pro and donations.'
  },
  '/dmca': {
    title: 'Copyright & DMCA Removal | LibraVault',
    heading: 'Rights holders: request a removal',
    intro: 'How rights holders request removal from LibraVault: what ' +
      'to send, where to send it, and how we review and act on ' +
      'copyright notices.'
  },
  '/faq': {
    title: 'FAQ | LibraVault',
    heading: 'Questions, answered',
    intro: 'LibraVault frequently asked questions: downloads, Pro, ' +
      'Safe Mode, copyright and licences, accounts and privacy.'
  },
  '/features': {
    title: 'Features | LibraVault',
    heading: 'LibraVault Features',
    intro: 'Reading, listening and watching tools for the open ' +
      'archive: in-browser reader and players, downloads, collections ' +
      'and offline shelves on LibraVault.'
  },
  '/blog': {
    title: 'Blog | LibraVault',
    heading: 'LibraVault Blog',
    intro: 'News, reading guides and collection highlights from ' +
      'LibraVault, the free open-archive library.'
  },
  '/leaderboard': {
    title: 'Leaderboard | LibraVault',
    heading: 'LibraVault Leaderboard',
    intro: 'Top readers and contributors in the LibraVault community.'
  },
  '/pro': {
    title: 'LibraVault Pro | LibraVault',
    heading: 'LibraVault Pro',
    intro: 'LibraVault Pro membership: support the free open-archive ' +
      'library and unlock Pro reading features.'
  },
  '/donate': {
    title: 'Donate | LibraVault',
    heading: 'Support LibraVault',
    intro: 'Donate to keep LibraVault free: open books, audiobooks, ' +
      'cinema and images for everyone, with no account needed.'
  },
  '/products': {
    title: 'Products | LibraVault',
    heading: 'LibraVault Products',
    intro: 'Products and supporter items from LibraVault, the free ' +
      'open-archive library.'
  },
  '/quiz': {
    title: 'Quiz | LibraVault',
    heading: 'LibraVault Quiz',
    intro: 'Test your knowledge with LibraVault quizzes drawn from ' +
      'the open archive.'
  },
  '/updates': {
    title: 'Updates | LibraVault',
    heading: 'LibraVault Updates',
    intro: 'Release notes and new features for LibraVault, the free ' +
      'open-archive library.'
  }
};

async function hubSeoResponse({ url, env, next }, page) {
  try {
    let html = await shellHtml(env, url);
    const canonicalUrl = `${url.origin}${url.pathname === '/' ? '/' : url.pathname.replace(/\/+$/, '')}`;
    html = applyHead(html, {
      title: page.title,
      desc: page.intro.slice(0, 160),
      canonicalUrl
    });
    let docs = [];
    let numFound = null;
    if (page.facet) {
      ({ numFound, docs } = await fetchFacetItems(
        facetQueryFor(page.facet, ''), { safeMode: botSafeModeOn(env) }));
      html = withCollectionJsonLd(html, {
        name: page.heading, description: page.intro.slice(0, 160),
        canonicalUrl, origin: url.origin, docs, inLanguage: 'bn'
      });
      html = injectBotBody(html, buildFacetBody({
        kind: page.facet, value: 'ben', heading: page.heading,
        intro: page.intro, numFound, docs,
        extraLinks: [['/language/bengali', 'All Bengali works, including images & software']]
      }));
    } else {
      html = injectBotBody(html, buildHubBody({
        heading: page.heading, intro: page.intro, links: page.links || []
      }));
    }
    return botHtmlResponse(html,
      page.facet && !docs.length ? BOT_CACHE_SHORT : BOT_CACHE);
  } catch {
    return shellResponse(env, url, next);
  }
}

export async function onRequest(context) {
  const { request, next, env } = context;
  const ua = request.headers.get('user-agent') || '';
  const url = new URL(request.url);
  // Sitemap XML must never fall through to the SPA shell. The
  // dedicated function files exist, but routing them through this
  // catch-all too guarantees XML even if file-route matching for
  // dotted filenames changes.
  if (url.pathname === '/sitemap-index.xml') return sitemapIndexRequest(context);
  if (url.pathname === '/sitemap-items.xml') return sitemapItemsRequest(context);
  const match = ITEM_ROUTE_REGEX.exec(url.pathname);

  // Non-item routes: taxonomy pages (clean-slug 301, bot SEO /
  // human SPA), rescue legacy indexed URLs, else static assets.
  if (!match) {
    const taxonomyMatch = TAXONOMY_ROUTE_REGEX.exec(url.pathname);
    if (taxonomyMatch) {
      // Real SPA routes — never let the legacy rescue see them
      // (these kinds are missing from _legacy.js KNOWN, so a direct
      // load/refresh/share would 301/302 away without this guard).
      const kind = taxonomyMatch[1].toLowerCase();
      const target = taxonomySlugTarget(kind, taxonomyMatch[2]);
      // Email-shaped uploader value (decoded segment contains
      // '@'): page stays direct/200 at its canonical slug, but
      // every response below — slug 301, bot SEO, human shell —
      // carries the noindex signal. Username uploaders: false,
      // completely unchanged.
      const emailUploader = isEmailUploaderValue(kind, taxonomyMatch[2]);
      if (target && kind === 'language') {
        // Canonical language URL is the NAME slug (/language/english,
        // /language/bengali) — matching client, internal links and
        // sitemap. Codes/aliases (/language/eng, /fre, /bn) 301 to it.
        // Bengali page renders at /language/bengali; its bot canonical
        // points at the curated /bengali hub.
        const aliases = { bn:'ben', hi:'hin', en:'eng', ur:'urd', ar:'ara',
          es:'spa', fr:'fra', fre:'fra', de:'deu', ger:'deu', pt:'por',
          ru:'rus', ta:'tam', te:'tel', mr:'mar', gu:'guj', pa:'pan',
          kn:'kan', ml:'mal', or:'ori', ory:'ori', as:'asm', sa:'san',
          fa:'fas', per:'fas', tr:'tur', id:'ind', it:'ita', ja:'jpn',
          ko:'kor', zh:'zho', chi:'zho', bangla:'ben', farsi:'fas', oriya:'ori' };
        const byName = Object.entries(LANGUAGE_NAMES)
          .find(([, name]) => name.toLowerCase() === target.slug)?.[0];
        const code = aliases[target.slug] ||
          (LANGUAGE_NAMES[target.slug] ? target.slug : byName);
        if (code && LANGUAGE_NAMES[code]) {
          target.slug = LANGUAGE_NAMES[code].toLowerCase();
        }
      }
      if (target && kind === 'year') {
        // Normalise decade/leading-zero forms to the canonical
        // year slug the bot head already emits (1925s -> 1920s).
        const decade = /^(\d{3,4})s$/.exec(target.slug);
        const range = /^(\d{3,4})-(\d{3,4})$/.exec(target.slug);
        if (decade) {
          target.slug = `${Math.floor(Number(decade[1]) / 10) * 10}s`;
        } else if (range) {
          target.slug = `${Number(range[1])}-${Number(range[2])}`;
        } else if (/^0*\d{3,4}$/.test(target.slug)) {
          target.slug = String(Number(target.slug));
        }
      }
      if (target
        && (request.method === 'GET' || request.method === 'HEAD')
        && url.pathname !== `/${kind}/${target.slug}`) {
        // Old encoded / non-canonical taxonomy URL (uppercase,
        // %20/%2C forms, trailing slash, capitalised kind, …) ->
        // one 301 to the clean slug. Query is dropped entirely:
        // tracking params must not survive, and the canonical page
        // is the bare slug (filtered views canonicalise to it).
        // An email uploader's 301 also carries X-Robots-Tag:
        // noindex (a redirect has no head for the meta; the 200
        // canonical page it lands on carries both).
        if (emailUploader) {
          return new Response(null, {
            status: 301,
            headers: {
              location: `${url.origin}/${kind}/${target.slug}`,
              'x-robots-tag': 'noindex'
            }
          });
        }
        return new Response(null, { status: 301, headers: {
          location: `${url.origin}/${kind}/${target.slug}`,
          'cache-control': 'public, max-age=86400, s-maxage=604800'
        } });
      }
      if (BOT_UA_REGEX.test(ua)) {
        if (!target) {
          // Malformed encoding / unslugifiable value: generic bot
          // body (noindex), never an empty shell or a dead end.
          return genericBotResponse({ url, env, next },
            'Browse LibraVault', GENERIC_INTRO);
        }
        if (kind === 'creator') {
          return creatorSeoResponse({ url, env, next }, target);
        }
        if (kind === 'language') {
          return languageSeoResponse({ url, env, next }, target);
        }
        if (kind === 'year' || kind === 'publisher') {
          return facetSeoResponse({ url, env, next }, kind, target);
        }
        return taxonomySeoResponse({ url, env, next }, kind, target);
      }
      // Human clean-slug URL: plain SPA shell (client resolves the
      // slug). Human non-canonical forms were 301'd above. An
      // email uploader gets the same shell direct (200) plus the
      // noindex header/meta — never blocked, never redirected.
      return emailUploader
        ? noindexShellResponse(env, url, next)
        : shellResponse(env, url, next);
    }
    if (BOT_UA_REGEX.test(ua)) {
      const hubPath = url.pathname === '/'
        ? '/' : url.pathname.replace(/\/+$/, '').toLowerCase();
      const hubPage = HUB_PAGES[hubPath];
      if (hubPage) return hubSeoResponse({ url, env, next }, hubPage);
      // /blog/:slug — post content lives client-side; give bots a
      // real h1 + section links instead of an empty shell.
      if (/^\/blog\/[^/?#]+\/?$/i.test(url.pathname)) {
        return genericBotResponse({ url, env, next },
          'LibraVault Blog',
          'News, reading guides and collection highlights from ' +
          'LibraVault, the free open-archive library. ' + GENERIC_INTRO,
          { robots: 'index,follow,max-image-preview:large' });
      }
    }
    const legacy = await legacyRedirect(url);
    if (legacy) return legacy;
    // Known SPA route -> shell 200. Unknown extensionless route ->
    // branded 404 with a REAL 404 status (was soft-200 shell).
    // Asset-like paths keep next(): Pages serves 404.html with 404.
    if (request.method === 'GET' && !/\.[a-z0-9]{2,8}$/i.test(url.pathname)) {
      if (url.pathname === '/' || KNOWN_SPA_ROUTE.test(url.pathname)) {
        return shellResponse(env, url, next);
      }
      return notFoundResponse(env, url);
    }
    return next();
  }

  if (!EXACT_ITEM_ROUTE.test(url.pathname)) {
    const legacy = await legacyRedirect(url);
    if (legacy) return legacy;
    return notFoundResponse(env, url);
  }
  const routeKind = match[1].toLowerCase();
  const isBot = BOT_UA_REGEX.test(ua);

  // Hyphen alias of an underscore identifier -> 301 to the
  // canonical underscore ID, ONLY when unambiguous and safe:
  // the exact hyphenated ID must be verifiably absent AND the
  // all-hyphens->underscores candidate must verifiably exist
  // (metadata.identifier byte-exact), with itemSlugAlias()
  // confirming the candidate's alias is exactly the requested
  // segment. A real hyphenated item always wins; a fetch failure
  // or a mixed hyphen/underscore form never redirects. The
  // canonical ID itself is never rewritten — internal links and
  // canonicals keep the underscore form; this is inbound-only.
  // Item routes are already in _routes.json, so no new quota.
  let prefetchedMetaCheck = null;
  if (request.method === 'GET' || request.method === 'HEAD') {
    let requestedId = '';
    try { requestedId = decodeURIComponent(match[2]).trim(); }
    catch { requestedId = ''; }
    const candidateId = requestedId.replace(/-/g, '_');
    const aliasKind = routeKind === 'read' ? 'book' : routeKind;
    if (requestedId && requestedId.length <= 200
      && candidateId !== requestedId
      && itemSlugAlias(aliasKind, candidateId) === requestedId) {
      const [origCheck, candCheck] = await Promise.all([
        fetchJsonTimeout(
          `https://archive.org/metadata/${encodeURIComponent(requestedId)}`,
          { timeoutMs: 2000 }),
        fetchJsonTimeout(
          `https://archive.org/metadata/${encodeURIComponent(candidateId)}`,
          { timeoutMs: 2000 })
      ]);
      prefetchedMetaCheck = origCheck;
      const origAbsent = Boolean(origCheck?.ok && origCheck.json
        && typeof origCheck.json === 'object'
        && !origCheck.json.metadata);
      const candMeta = candCheck?.ok ? candCheck.json?.metadata : null;
      if (origAbsent && candMeta?.identifier === candidateId) {
        let targetKind = routeKind;
        if (isBot) {
          // Land bots directly on the typed canonical, no chain.
          const rawMt = candMeta.mediatype;
          const mt = String(Array.isArray(rawMt)
            ? (rawMt[0] || '') : (rawMt || '')).toLowerCase();
          const primary = primaryRoute(mt);
          const allowed = routeKind === primary
            || routeKind === 'item'
            || (routeKind === 'read' && primary === 'book');
          if (mt && !allowed) targetKind = primary;
        }
        const keep = new URLSearchParams();
        for (const [key, value] of url.searchParams) {
          if (/^utm_/i.test(key)
            || ['fbclid', 'gclid', 'dclid', 'msclkid'].includes(key)) {
            continue;
          }
          keep.append(key, value);
        }
        const qs = keep.toString() ? `?${keep.toString()}` : '';
        return Response.redirect(
          `${url.origin}/${targetKind}/${encodeURIComponent(candidateId)}${qs}`,
          301);
      }
    }
  }

  // Human item page: shell + pattern-based LCP cover preload, with
  // NO server metadata fetch before first byte (mobile LCP: the old
  // canonical check made every human item load wait on archive.org
  // metadata, then the client fetched the same metadata again
  // before the cover could even start). Trade-off, deliberate: a
  // hand-typed wrong-type human URL (/watch/<book-id>) no longer
  // 301s server-side; the SPA page for that route still renders
  // with its own fallbacks, internal links are always typed
  // correctly, and bots keep the canonical 301 below so indexing
  // still sees exactly one URL per item. Server Safe Mode on
  // (constant/env, the cheap check) skips the preload — an
  // unlicensed cover is never fetched ahead of the client's guard.
  // A per-browser Safe Mode toggle is invisible server-side; there
  // the preload may fetch cover bytes the guard then never displays
  // (preload is not rendered, so nothing leaks visually).
  if (!isBot) {
    if (request.method === 'GET' && !botSafeModeOn(env)) {
      const preloadMatch = HUMAN_COVER_PRELOAD_REGEX.exec(url.pathname);
      if (preloadMatch) {
        return humanItemPreloadResponse({ url, env, next }, preloadMatch[2]);
      }
    }
    return shellResponse(env, url, next);
  }

  let identifier;
  try {
    identifier = decodeURIComponent(match[2]);
  } catch {
    // Malformed percent-encoding: branded 404, never a 500.
    return notFoundResponse(env, url);
  }

  // Canonical route control (2026-12-18): a wrong-type URL (e.g. a book id
  // under /watch/) 301-redirects to the item's real page for bots, so
  // each item has exactly one indexed canonical URL. /item/:id stays
  // valid for every type — it is the universal Details & Files page.
  let checkedMetadata = null;
  let checkedData = null;
  try {
    const metaCheck = prefetchedMetaCheck || await fetchJsonTimeout(
      `https://archive.org/metadata/${encodeURIComponent(identifier)}`,
      { timeoutMs: 3000 });
    if (metaCheck?.ok) {
      const checkData = metaCheck.json;
      checkedData = checkData || null;
      checkedMetadata = checkData?.metadata || null;
      const rawMt = checkData?.metadata?.mediatype;
      const mt = String(Array.isArray(rawMt) ? (rawMt[0] || '') : (rawMt || '')).toLowerCase();
      // Only real books canonicalise to /book/, software to /software/.
      // Data/collection/web/unknown types keep the universal /item/ page —
      // the old fallback sent them to /book/ (verified live 2026-12-19:
      // /watch/vidmate_201912 and /item/ccmnews both 301'd to /book/...).
      const primary = primaryRoute(mt);
      // /item/:id is the universal Details & Files page for EVERY type
      // (every "Open Item Details" button links there), so it must never
      // redirect away — the old rule bounced /item/<book> to /book/<book>.
      const allowed = routeKind === primary
        || routeKind === 'item'
        || (routeKind === 'read' && primary === 'book');
      // Safe Mode: unlicensed items get no bot SEO injection. Bots
      // receive a generic body (no title/description/cover/download
      // leak). Humans never reach here (handled above); the SPA's
      // own guard handles them.
      if (checkedMetadata && botSafeModeOn(env)
        && !isLicensedLicense(checkedMetadata)) {
        return genericBotResponse({ url, env, next },
          'Not available in Safe Mode',
          'This item is not part of the Safe Mode catalogue, which ' +
          'lists only Creative Commons and public-domain works. ' +
          GENERIC_INTRO);
      }
      if (mt && !allowed) {
        // Preserve the query string (e.g. /book/<film>?ep=2 -> /watch/<film>?ep=2)
        return Response.redirect(`${url.origin}/${primary}/${encodeURIComponent(identifier)}${url.search}`, 301);
      }
    }
  } catch { /* metadata unreachable: serve the page as before */ }

  try {
    let html = await shellHtml(env, url);

    // Reuse the canonical-check metadata; only refetch if that
    // check could not run. Fetch failure still yields a fallback
    // body (h1 from the identifier + working links), never empty.
    let m = checkedMetadata;
    let itemData = checkedData;
    if (!m) {
      const metaRes = await fetchJsonTimeout(
        `https://archive.org/metadata/${encodeURIComponent(identifier)}`);
      itemData = metaRes?.ok ? (metaRes.json || null) : null;
      m = itemData?.metadata || null;
    }
    if (!m) {
      // Thin/unknown page: useful fallback body, but noindex —
      // there is no verified item content to index yet.
      return botHtmlResponse(
        injectBotBody(html, buildItemFallbackBody({ identifier, routeKind })),
        BOT_CACHE_SHORT, { robots: 'noindex,follow' });
    }
    // Safe Mode re-check for the refetch path (checked path above
    // already returned): unlicensed => generic body, nothing leaks.
    if (botSafeModeOn(env) && !isLicensedLicense(m)) {
      return botHtmlResponse(injectBotBody(html, buildGenericBody({
        heading: 'Not available in Safe Mode',
        intro: 'This item is not part of the Safe Mode catalogue, ' +
          'which lists only Creative Commons and public-domain ' +
          'works. ' + GENERIC_INTRO
      })), BOT_CACHE_SHORT, { robots: 'noindex,follow' });
    }

    const titleRaw = Array.isArray(m.title) ? m.title[0] : (m.title || identifier);
    const creatorRaw = Array.isArray(m.creator) ? m.creator[0] : (m.creator || 'Internet Archive');
    const descRaw = (Array.isArray(m.description) ? m.description.join(' ') : String(m.description || ''))
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 160) || `${titleRaw} by ${creatorRaw} on LibraVault Open Archive.`;

    const fullTitle = `${titleRaw} — ${creatorRaw} | LibraVault`;
    // Google indexes ONE URL per item: the typed canonical (/book/ /watch/
    // /audio/ /image/ /software/), never the universal /item/ page (2026-12-19).
    const primary2 = primaryRoute(m.mediatype);
    const canonicalUrl = `${url.origin}/${primary2}/${encodeURIComponent(identifier)}`;
    const thumb = `https://archive.org/services/img/${encodeURIComponent(identifier)}`;
    const adult = isAdultMeta(m);
    // Schema follows the item's real type, not the URL the bot
    // happened to hit — /item/<software> is still a
    // SoftwareApplication. @graph: typed item + BreadcrumbList +
    // FAQPage, honest fields only (see _botBody.js).
    const reviews = Array.isArray(itemData?.reviews) ? itemData.reviews : [];
    const files = Array.isArray(itemData?.files) ? itemData.files : [];
    const jsonLd = JSON.stringify(buildItemJsonLd({
      identifier, metadata: m, reviews, files,
      canonicalUrl, origin: url.origin
    })).replace(/</g, '\\u003c');
    const ogType = primary2 === 'book' ? 'book'
      : primary2 === 'watch' ? 'video.movie'
      : primary2 === 'audio' ? 'music.song'
      : 'article';
    const coverAlt = `${titleRaw} — ${creatorRaw}`;

    html = html
      .replace(/<title>[^<]*<\/title>/i, `<title>${escAttr(fullTitle)}</title>`)
      .replace(/<meta name="description" content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escAttr(descRaw)}" />`)
      .replace(/<meta property="og:type" content="[^"]*"\s*\/?>/i, `<meta property="og:type" content="${ogType}" />`)
      .replace(/<meta property="og:title" content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escAttr(fullTitle)}" />`)
      .replace(/<meta property="og:description" content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escAttr(descRaw)}" />`)
      .replace(/<meta property="og:image" content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${escAttr(thumb)}" />\n  <meta property="og:image:alt" content="${escAttr(coverAlt)}" />`)
      .replace(/<meta property="og:url" content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${escAttr(canonicalUrl)}" />`)
      .replace(/<meta name="twitter:title" content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${escAttr(fullTitle)}" />`)
      .replace(/<meta name="twitter:description" content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${escAttr(descRaw)}" />`)
      .replace(/<meta name="twitter:image" content="[^"]*"\s*\/?>/i, `<meta name="twitter:image" content="${escAttr(thumb)}" />\n  <meta name="twitter:image:alt" content="${escAttr(coverAlt)}" />`)
      .replace(/<link rel="canonical" href="[^"]*" id="canonical-link"\s*\/?>/i, `<link rel="canonical" href="${escAttr(canonicalUrl)}" id="canonical-link" />`)
      .replace(/<script type="application\/ld\+json" id="ld-json-root">[\s\S]*?<\/script>/i, `<script type="application/ld+json" id="ld-json-root">${jsonLd}</script>`);

    const stats = await fetchItemStats(identifier);
    html = injectBotBody(html, buildItemBody({
      identifier, metadata: m, stats,
      faqs: buildItemFaqs({ identifier, metadata: m, files }),
      reviews
    }));
    // Adult items: sitemap already excludes them; noindex keeps
    // the explicit page out of the index while links stay crawlable.
    return botHtmlResponse(html, BOT_CACHE,
      adult ? { robots: 'noindex,follow' } : {});
  } catch {
    return shellResponse(env, url, next);
  }
}
