/**
 * Item-description auto-translation (no API key, browser-direct).
 *
 * Route choice (verified by curl 2026-12-19, Origin header sent):
 *  - Primary: Google Translate "gtx" endpoint
 *    (translate.googleapis.com/translate_a/single?client=gtx).
 *    No key, `Access-Control-Allow-Origin: *`, source-language
 *    auto-detect (detected code returned), ~2000-char GET verified,
 *    bn/hi/ar/ur/pa/ml/zh all verified. It is an UNOFFICIAL endpoint:
 *    no published quota, Google can rate-limit (429) or change it
 *    without notice — hence the fallback + cache + original-text
 *    behaviour below. Nothing here may ever blank a description.
 *  - Fallback: MyMemory free API (api.mymemory.translated.net).
 *    No key, CORS `*`, but hard limits: max 500 chars per query
 *    (verified: longer returns responseStatus 403 in the body) and
 *    an anonymous quota of ~1000 words/day per visitor IP
 *    (~10000 with a registered email, which we do not send).
 *    Only used when the primary fails outright.
 *  - Rejected after testing: LibreTranslate public instances
 *    (libretranslate.com needs a key; argosopentech/vern/libretranslate.de
 *    unreachable), Lingva public instances (Cloudflare challenge).
 *  - If every route fails the caller keeps showing the ORIGINAL
 *    description — never an error, never a dead end.
 *
 * Results are cached in localStorage per item + target language
 * (with a hash of the source text, so an edited description
 * re-translates), failures are negative-cached for 10 minutes so a
 * dead route is not hammered on every page view.
 */

const CACHE_PREFIX = 'lv_desc_tr_v1:';
const CACHE_MAX_ENTRIES = 120;
const FAIL_TTL_MS = 10 * 60 * 1000;
const MAX_TRANSLATE_CHARS = 10000; // beyond this the tail stays original
const GTX_CHUNK = 1500;
const MYMEMORY_CHUNK = 450; // API hard limit is 500 chars
const REQUEST_TIMEOUT_MS = 12000;

/** Strip HTML/tags/entities to plain text (descriptions are already
 *  stripped in archiveApi; this is defence in depth before sending). */
export function descriptionPlainText(raw) {
  if (!raw) return '';
  let text = Array.isArray(raw) ? raw.join('\n\n') : String(raw);
  if (typeof DOMParser !== 'undefined' && /<[a-z][\s\S]*>/i.test(text)) {
    try {
      const doc = new DOMParser().parseFromString(text, 'text/html');
      text = doc.body?.textContent || text;
    } catch { /* fall through to regex strip */ }
  }
  return text
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Split into chunks of at most `max` chars, preferring paragraph,
 *  then sentence, then word boundaries. Paragraph breaks survive as
 *  '\n\n' inside/between chunks. */
export function chunkText(text, max) {
  const chunks = [];
  let current = '';
  const push = () => { if (current.trim()) chunks.push(current.trim()); current = ''; };
  const addPiece = (piece, joiner) => {
    if (!piece) return;
    if (current && current.length + joiner.length + piece.length > max) push();
    if (piece.length > max) {
      // Single over-long piece: hard-split on word boundaries.
      let rest = piece;
      while (rest.length > max) {
        let cut = rest.lastIndexOf(' ', max);
        if (cut < max * 0.4) cut = max;
        addPiece(rest.slice(0, cut).trim(), joiner);
        rest = rest.slice(cut).trim();
        joiner = ' ';
      }
      if (rest) addPiece(rest, joiner);
      return;
    }
    current = current ? current + joiner + piece : piece;
  };
  for (const para of String(text).split(/\n{2,}/)) {
    const clean = para.replace(/\n/g, ' ').trim();
    if (!clean) continue;
    if (clean.length <= max) { addPiece(clean, '\n\n'); continue; }
    const sentences = clean.match(/[^.!?…।]+[.!?…।]+["'”’)]*\s*|[^.!?…।]+$/g) || [clean];
    sentences.forEach((s, i) => addPiece(s.trim(), i === 0 ? '\n\n' : ' '));
  }
  push();
  return chunks;
}

/** Dominant-script guess, used only to (a) skip translation when the
 *  description is already in the target script and (b) avoid feeding
 *  MyMemory a wrong source language. Returns a lang code or null. */
const SCRIPT_RANGES = [
  ['bn', /[\u0980-\u09FF]/g],
  ['hi', /[\u0900-\u097F]/g], // Devanagari: hi + mr share it
  ['ar', /[\u0600-\u06FF\u0750-\u077F]/g], // Arabic script: ar + ur
  ['ta', /[\u0B80-\u0BFF]/g],
  ['te', /[\u0C00-\u0C7F]/g],
  ['kn', /[\u0C80-\u0CFF]/g],
  ['ml', /[\u0D00-\u0D7F]/g],
  ['gu', /[\u0A80-\u0AFF]/g],
  ['pa', /[\u0A00-\u0A7F]/g],
  ['ru', /[\u0400-\u04FF]/g],
  ['zh', /[\u4E00-\u9FFF]/g],
  ['ja', /[\u3040-\u30FF]/g],
  ['ko', /[\uAC00-\uD7AF]/g]
];
const SCRIPT_SIBLINGS = { hi: ['hi', 'mr'], mr: ['hi', 'mr'], ar: ['ar', 'ur'], ur: ['ar', 'ur'] };

export function dominantScriptLang(text) {
  const sample = String(text).slice(0, 2000);
  const letters = (sample.match(/\p{L}/gu) || []).length;
  if (!letters) return null;
  let best = null;
  let bestCount = 0;
  for (const [code, re] of SCRIPT_RANGES) {
    const count = (sample.match(re) || []).length;
    if (count > bestCount) { best = code; bestCount = count; }
  }
  return best && bestCount / letters > 0.5 ? best : null;
}

function hashText(text) {
  let h = 5381;
  for (let i = 0; i < text.length; i += 1) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

function cacheKey(identifier, lang, text) {
  const id = identifier ? String(identifier).slice(0, 120) : `h${hashText(text)}`;
  return `${CACHE_PREFIX}${lang}:${id}`;
}

function readCache(key, text) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (entry.h !== hashText(text)) return null; // description changed
    if (entry.fail) {
      return Date.now() - entry.ts < FAIL_TTL_MS ? { failed: true } : null;
    }
    if (entry.t) return { text: entry.t, sourceLang: entry.src || null, provider: entry.p || 'cache' };
    return null;
  } catch { return null; }
}

function writeCache(key, text, entry) {
  try {
    localStorage.setItem(key, JSON.stringify({ h: hashText(text), ts: Date.now(), ...entry }));
  } catch {
    // Quota: drop our oldest entries and retry once; cache is a
    // nicety, never let it break the page.
    try {
      pruneCache(Math.floor(CACHE_MAX_ENTRIES / 2));
      localStorage.setItem(key, JSON.stringify({ h: hashText(text), ts: Date.now(), ...entry }));
    } catch { /* give up silently */ }
  }
  pruneCache(CACHE_MAX_ENTRIES);
}

function pruneCache(maxEntries) {
  try {
    const mine = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(CACHE_PREFIX)) continue;
      let ts = 0;
      try { ts = JSON.parse(localStorage.getItem(k))?.ts || 0; } catch { /* corrupt = oldest */ }
      mine.push([k, ts]);
    }
    if (mine.length <= maxEntries) return;
    mine.sort((a, b) => a[1] - b[1]);
    mine.slice(0, mine.length - maxEntries).forEach(([k]) => localStorage.removeItem(k));
  } catch { /* storage unavailable */ }
}

async function fetchJson(url) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS) : null;
  try {
    const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const normalizeLang = (code) => String(code || '').toLowerCase().split('-')[0];

/** Primary route. Returns {text, sourceLang} or throws. */
async function translateViaGtx(text, targetLang) {
  const chunks = chunkText(text, GTX_CHUNK);
  const out = [];
  let sourceLang = null;
  for (const chunk of chunks) {
    const url = 'https://translate.googleapis.com/translate_a/single'
      + `?client=gtx&sl=auto&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(chunk)}`;
    const data = await fetchJson(url);
    const segments = Array.isArray(data?.[0]) ? data[0] : null;
    if (!segments) throw new Error('gtx: unexpected response');
    const joined = segments.map((s) => (Array.isArray(s) ? s[0] || '' : '')).join('');
    if (!joined.trim()) throw new Error('gtx: empty translation');
    out.push(joined.trim());
    if (!sourceLang && data[2]) sourceLang = normalizeLang(data[2]);
  }
  return { text: out.join('\n\n'), sourceLang };
}

/** Fallback route (source assumed English — see dominantScriptLang
 *  guard in translateDescription). Returns {text} or throws. */
async function translateViaMyMemory(text, targetLang) {
  const chunks = chunkText(text, MYMEMORY_CHUNK);
  const out = [];
  for (const chunk of chunks) {
    const url = 'https://api.mymemory.translated.net/get'
      + `?q=${encodeURIComponent(chunk)}&langpair=${encodeURIComponent(`en|${targetLang}`)}`;
    const data = await fetchJson(url);
    const translated = data?.responseData?.translatedText || '';
    // MyMemory reports quota/length problems in the body with HTTP 200.
    if (String(data?.responseStatus) !== '200' || data?.quotaFinished
      || /QUERY LENGTH LIMIT|MYMEMORY WARNING|INVALID (SOURCE|TARGET) LANGUAGE/i.test(translated)
      || !translated.trim()) {
      throw new Error(`mymemory: ${data?.responseDetails || data?.responseStatus || 'empty'}`);
    }
    out.push(translated.trim());
  }
  return { text: out.join('\n\n'), sourceLang: 'en' };
}

/**
 * Translate `rawText` into `targetLang` (UI language code).
 * Resolves to one of:
 *  { status: 'translated', text, sourceLang, provider, cached }
 *  { status: 'already', sourceLang }   — already in the UI language
 *  { status: 'failed' }                — caller keeps the original
 * Never rejects.
 */
export async function translateDescription(rawText, targetLang, { identifier = '' } = {}) {
  const lang = normalizeLang(targetLang);
  const full = descriptionPlainText(rawText);
  if (!full || !lang || lang === 'en') return { status: 'failed' };

  const scriptLang = dominantScriptLang(full);
  if (scriptLang && (SCRIPT_SIBLINGS[lang] || [lang]).includes(scriptLang)) {
    return { status: 'already', sourceLang: scriptLang };
  }

  const key = cacheKey(identifier, lang, full);
  const cached = readCache(key, full);
  if (cached?.failed) return { status: 'failed', cached: true };
  if (cached?.text) {
    return { status: 'translated', text: cached.text, sourceLang: cached.sourceLang, provider: cached.provider, cached: true };
  }

  const head = full.slice(0, MAX_TRANSLATE_CHARS);
  const tail = full.slice(MAX_TRANSLATE_CHARS).trim();
  const finish = (result, provider) => {
    const text = tail ? `${result.text}\n\n${tail}` : result.text;
    if (normalizeLang(result.sourceLang) === lang) return { status: 'already', sourceLang: lang };
    if (!text.trim() || text.trim() === full) return { status: 'failed' };
    writeCache(key, full, { t: text, src: result.sourceLang || null, p: provider });
    return { status: 'translated', text, sourceLang: result.sourceLang || null, provider, cached: false };
  };

  try {
    return finish(await translateViaGtx(head, lang), 'gtx');
  } catch { /* fall through to MyMemory */ }

  // MyMemory fallback assumes an English source; if the text is
  // clearly in another script (and not the target's), a wrong-source
  // translation would be worse than the original — skip it.
  if (!scriptLang) {
    try {
      return finish(await translateViaMyMemory(head, lang), 'mymemory');
    } catch { /* fall through to failure */ }
  }

  writeCache(key, full, { fail: 1 });
  return { status: 'failed' };
}
