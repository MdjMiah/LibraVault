/**
 * Optional Cloudflare Pages Function — Bot-Only Dynamic SEO & OpenGraph Injector ($0 Cost)
 *
 * - Normal users receive the static SPA directly (zero extra latency).
 * - Search engines & social link previews (Googlebot, Bingbot, WhatsApp, Twitterbot,
 *   facebookexternalhit, TelegramBot, LinkedInBot) hitting /item/:id, /watch/:id,
 *   /audio/:id, /read/:id, or /image/:id get dynamic <title>, <meta description>,
 *   OpenGraph image, and JSON-LD injected into index.html with 24h edge caching.
 * - NEVER proxies videos, audio, PDFs, or images.
 */

const BOT_UA_REGEX = /googlebot|bingbot|duckduckbot|yandex|slurp|baiduspider|facebookexternalhit|twitterbot|whatsapp|telegrambot|linkedinbot|discordbot|applebot/i;
const ITEM_ROUTE_REGEX = /^\/(item|book|watch|audio|read|image)\/([^/?#]+)/i;

function escAttr(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function onRequest(context) {
  const { request, next, env } = context;
  const ua = request.headers.get('user-agent') || '';
  const url = new URL(request.url);
  const match = ITEM_ROUTE_REGEX.exec(url.pathname);

  // Non-item routes go straight to static assets
  if (!match) {
    return next();
  }

  const routeKind = match[1].toLowerCase();
  const identifier = decodeURIComponent(match[2]);

  // Canonical route control (2026-12-18): a wrong-type URL (e.g. a book id
  // under /watch/) 301-redirects to the item's real page, for every visitor
  // and bot, so each item has exactly one canonical URL. /item/:id stays
  // valid for every type — it is the universal Details & Files page.
  try {
    const metaCheck = await fetch(`https://archive.org/metadata/${encodeURIComponent(identifier)}`, {
      cf: { cacheTtl: 86400, cacheEverything: true }
    });
    if (metaCheck.ok) {
      const checkData = await metaCheck.json();
      const mt = String(checkData?.metadata?.mediatype || '').toLowerCase();
      const primary = (mt === 'movies' || mt === 'video') ? 'watch'
        : (mt === 'audio' || mt === 'etree') ? 'audio'
        : mt === 'image' ? 'image'
        : 'book';
      const allowed = routeKind === primary
        || (routeKind === 'item' && primary !== 'book')
        || (routeKind === 'read' && primary === 'book');
      if (mt && !allowed) {
        return Response.redirect(`${url.origin}/${primary}/${encodeURIComponent(identifier)}`, 301);
      }
    }
  } catch { /* metadata unreachable: serve the page as before */ }
  if (!BOT_UA_REGEX.test(ua)) return next();

  try {
    const assetRes = await env.ASSETS.fetch(new URL('/index.html', url.origin));
    let html = await assetRes.text();

    const metaRes = await fetch(`https://archive.org/metadata/${encodeURIComponent(identifier)}`, {
      cf: { cacheTtl: 86400, cacheEverything: true }
    });
    if (!metaRes.ok) return new Response(html, { headers: { 'content-type': 'text/html; charset=UTF-8' } });

    const data = await metaRes.json();
    const m = data?.metadata;
    if (!m) return new Response(html, { headers: { 'content-type': 'text/html; charset=UTF-8' } });

    const titleRaw = Array.isArray(m.title) ? m.title[0] : (m.title || identifier);
    const creatorRaw = Array.isArray(m.creator) ? m.creator[0] : (m.creator || 'Internet Archive');
    const descRaw = (Array.isArray(m.description) ? m.description.join(' ') : String(m.description || ''))
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 160) || `${titleRaw} by ${creatorRaw} on LibraVault Open Archive.`;

    const fullTitle = `${titleRaw} — ${creatorRaw} | LibraVault`;
    const thumb = `https://archive.org/services/img/${encodeURIComponent(identifier)}`;
    const schemaType = routeKind === 'watch' ? 'VideoObject'
      : routeKind === 'audio' ? 'AudioObject'
      : routeKind === 'image' ? 'ImageObject'
      : 'Book';

    const jsonLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': schemaType,
      name: titleRaw,
      author: { '@type': 'Person', name: creatorRaw },
      description: descRaw,
      image: thumb,
      url: url.href
    });

    html = html
      .replace(/<title>[^<]*<\/title>/i, `<title>${escAttr(fullTitle)}</title>`)
      .replace(/<meta name="description" content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escAttr(descRaw)}" />`)
      .replace(/<meta property="og:title" content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escAttr(fullTitle)}" />`)
      .replace(/<meta property="og:description" content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escAttr(descRaw)}" />`)
      .replace(/<meta property="og:image" content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${escAttr(thumb)}" />`)
      .replace(/<link rel="canonical" href="[^"]*" id="canonical-link"\s*\/?>/i, `<link rel="canonical" href="${escAttr(url.href)}" id="canonical-link" />`)
      .replace(/<script type="application\/ld\+json" id="ld-json-root">[\s\S]*?<\/script>/i, `<script type="application/ld+json" id="ld-json-root">${jsonLd}</script>`);

    return new Response(html, {
      headers: {
        'content-type': 'text/html; charset=UTF-8',
        'cache-control': 'public, max-age=3600, s-maxage=86400'
      }
    });
  } catch {
    return next();
  }
}
