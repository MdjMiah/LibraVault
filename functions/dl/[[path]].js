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
 */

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

export async function onRequest(context) {
  const { request, params } = context;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
  }

  // Pages catch-all param is an array; fall back to parsing the URL.
  let segments = params && params.path;
  if (!Array.isArray(segments)) {
    const { pathname } = new URL(request.url);
    segments = pathname.replace(/^\/dl\//, '').split('/').filter(Boolean);
  }
  const parts = parseDlPath(segments);
  if (!parts) return badRequest('Invalid download path.');

  const upstreamUrl = 'https://archive.org/download/' + parts.map(encodeURIComponent).join('/');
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
  headers.set('x-content-type-options', 'nosniff');

  return new Response(request.method === 'HEAD' ? null : upstream.body, {
    status: upstream.status,
    headers
  });
}
