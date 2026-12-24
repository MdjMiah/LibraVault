/**
 * Force-download proxy — /dl/<itemId>/<file...>
 *
 * archive.org serves PDF/MP3/etc. inline (Content-Type only, no
 * Content-Disposition), so navigating to the file OPENS it in the browser
 * instead of downloading. This same-origin proxy streams the file from
 * https://archive.org/download/<itemId>/<file...> and adds
 * Content-Disposition: attachment, so the download actually starts.
 *
 * SECURITY: only an item id + file path are accepted — the upstream host is
 * hardcoded to archive.org, traversal/credentials/control chars are
 * rejected, so this can never become an open proxy/redirect.
 * Range requests pass through (resumable downloads, media seeking).
 *
 * SAFE MODE: when the server switch in functions/_safeMode.js is on
 * (deployed constant, SAFE_MODE=true env var, or Firebase
 * settings/site), the item's license is verified from its archive.org
 * metadata BEFORE anything streams. Unlicensed -> 403 friendly page;
 * metadata unreachable -> 503 friendly page (fail closed, retryable).
 * When Safe Mode is off this proxy behaves exactly as before.
 */
import { fetchItemLicensed, isServerSafeModeOn } from '../_safeMode.js';

const ITEM_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function badRequest(message) {
  return new Response(message, {
    status: 400,
    headers: { 'content-type': 'text/plain; charset=UTF-8', 'cache-control': 'no-store' }
  });
}

/** Validate + decode path segments after /dl/. Returns null when invalid. */
export function parseDlPath(segments) {
  if (!Array.isArray(segments) || segments.length < 2) return null;
  const decoded = [];
  for (const seg of segments) {
    let s;
    try { s = decodeURIComponent(String(seg)); } catch { return null; }
    if (!s || s === '.' || s === '..') return null;
    if (/[\\/\u0000-\u001f\u007f]/.test(s)) return null;
    decoded.push(s);
  }
  if (!ITEM_ID_RE.test(decoded[0])) return null;
  return decoded;
}

function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Friendly standalone block page (both colour schemes, no dead end). */
export function safeModeBlockResponse({ status, heading, message, itemId }) {
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escHtml(heading)} | LibraVault</title>
<style>
  :root{color-scheme:light dark;--bg:#F5EFE3;--card:#FFFDF9;--text:#241A08;--muted:#6B5B3E;--gold:#A85A06;--border:rgba(194,108,8,.34)}
  @media (prefers-color-scheme:dark){:root{--bg:#0A0D14;--card:#111622;--text:#F3EFE6;--muted:#A79E8C;--gold:#F5B749;--border:rgba(245,183,73,.36)}}
  *{box-sizing:border-box}body{margin:0;min-height:100dvh;display:flex;align-items:center;justify-content:center;
    background:var(--bg);color:var(--text);font-family:system-ui,-apple-system,"Segoe UI",sans-serif;padding:20px}
  main{max-width:560px;width:100%;background:var(--card);border:1px solid var(--border);
    border-radius:22px;padding:36px 28px;text-align:center}
  .kicker{margin:0 0 6px;font-size:.7rem;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:var(--gold)}
  h1{margin:0 0 12px;font-size:clamp(1.3rem,4vw,1.7rem);line-height:1.25}
  p{margin:0 auto 22px;color:var(--muted);line-height:1.65;max-width:460px;overflow-wrap:anywhere}
  .actions{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}
  a{display:inline-flex;align-items:center;min-height:50px;padding:0 24px;border-radius:999px;
    text-decoration:none;font-weight:700;color:var(--text);border:1px solid var(--border)}
  a.primary{background:var(--gold);border-color:transparent;color:#1A1206}
  @media (prefers-color-scheme:dark){a.primary{color:#1A1206}}
</style></head><body><main>
  <p class="kicker">LibraVault · Safe Mode</p>
  <h1>${escHtml(heading)}</h1>
  <p>${escHtml(message)}</p>
  <div class="actions">
    <a class="primary" href="/">Explore licensed works</a>
    <a href="/search?license=cc">Search Creative Commons</a>
    <a href="/dmca">Copyright / DMCA</a>
  </div>
</main></body></html>`;
  return new Response(html, {
    status,
    headers: {
      'content-type': 'text/html; charset=UTF-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...(itemId ? { 'x-libravault-safe-mode': 'blocked' } : {})
    }
  });
}

export async function onRequest(context) {
  const { request, params, env } = context;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
  }

  // Pages catch-all param is an array; fall back to parsing the URL.
  let segments = params && params.path;
  if (!Array.isArray(segments)) {
    const { pathname } = new URL(request.url);
    segments = pathname.replace(/^\/dl\//, '').split('/').filter(Boolean);
  }
  const parts = parseDlPath(segments);
  if (!parts) return badRequest('Invalid download path.');

  // Safe Mode gate: verify the item license before streaming a byte.
  if (await isServerSafeModeOn({ env })) {
    let licensed;
    try {
      licensed = await fetchItemLicensed(parts[0]);
    } catch {
      return safeModeBlockResponse({
        status: 503,
        heading: "We couldn't verify this download",
        message: 'Safe Mode checks each work\'s license before downloading, but '
          + 'archive.org didn\'t answer the check just now. To stay safe, nothing '
          + 'was downloaded. Please try again in a moment, or explore licensed works.',
        itemId: parts[0]
      });
    }
    if (!licensed) {
      return safeModeBlockResponse({
        status: 403,
        heading: 'This download is blocked in Safe Mode',
        message: `The work "${parts[0]}" has no Creative Commons or public-domain `
          + 'license in its Internet Archive metadata, so LibraVault cannot offer '
          + 'it for download while Safe Mode is on. This protects creators\' '
          + 'copyright — Safe Mode only allows clearly licensed works. Nothing was downloaded.',
        itemId: parts[0]
      });
    }
  }

  const upstreamUrl = 'https://archive.org/download/' + parts.map(encodeURIComponent).join('/');
  // Quota hybrid: non-renderable files are saved by the browser
  // anyway, so 302 to archive.org caps cost at 1 invocation and
  // Range/manager chunks bypass us. Renderable types keep proxy
  // attachment. Safe gate above already ran. no-store so a cached
  // redirect can never bypass a later Safe Mode flip.
  const NON_RENDERABLE = /\.(epub|mobi|azw3?|djvu|cbz|cbr|zip|rar|7z|tar|gz|bz2|xz|iso|exe|msi|apk|dmg|mkv|avi|flac|ogg|opus|bin|deb|rpm)$/i;
  if (NON_RENDERABLE.test(parts[parts.length - 1])) {
    return new Response(null, { status: 302, headers: {
      location: upstreamUrl, 'cache-control': 'no-store',
      'x-robots-tag': 'noindex' } });
  }
  const upstreamHeaders = { 'user-agent': 'LibraVault/1.0 (+https://ebookmela.co.in)' };
  const range = request.headers.get('range');
  if (range) upstreamHeaders.range = range;
  const ifRange = request.headers.get('if-range');
  if (ifRange) upstreamHeaders['if-range'] = ifRange;

  let upstream;
  try {
    upstream = await fetch(upstreamUrl, {
      method: request.method,
      headers: upstreamHeaders,
      redirect: 'follow'
    });
  } catch {
    return new Response('Download source unreachable. Please retry, or open the file directly on archive.org.', {
      status: 502,
      headers: { 'content-type': 'text/plain; charset=UTF-8', 'cache-control': 'no-store' }
    });
  }

  if (!upstream.ok && upstream.status !== 206) {
    return new Response(`Download source returned ${upstream.status}.`, {
      status: upstream.status === 404 ? 404 : 502,
      headers: { 'content-type': 'text/plain; charset=UTF-8', 'cache-control': 'no-store' }
    });
  }

  const fileName = parts[parts.length - 1];
  const asciiName = fileName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_') || 'download';
  const headers = new Headers();
  headers.set('content-disposition',
    `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`);
  for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges', 'etag', 'last-modified']) {
    const v = upstream.headers.get(h);
    if (v) headers.set(h, v);
  }
  if (!headers.has('content-type')) headers.set('content-type', 'application/octet-stream');
  headers.set('cache-control', 'private, no-store');
  headers.set('x-robots-tag', 'noindex');
  headers.set('x-content-type-options', 'nosniff');

  return new Response(request.method === 'HEAD' ? null : upstream.body, {
    status: upstream.status,
    headers
  });
}
