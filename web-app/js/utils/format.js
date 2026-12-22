/**
 * Core formatting, XSS-safe sanitization, deterministic visual helpers,
 * academic citation generator, and crisp inline SVG icons.
 */

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function stripHtml(raw) {
  if (!raw) return '';
  const text = Array.isArray(raw) ? raw.join('\n\n') : String(raw);
  const doc = new DOMParser().parseFromString(text, 'text/html');
  return (doc.body.textContent || '').replace(/\s+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function normalizeField(value, fallback = '') {
  if (Array.isArray(value)) {
    const first = value.find((v) => v && String(v).trim());
    return first ? String(first).trim() : fallback;
  }
  if (value === null || value === undefined) return fallback;
  const str = String(value).trim();
  return str || fallback;
}

export function normalizeArray(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  return [String(value).trim()].filter(Boolean);
}

/**
 * Clean Archive subject metadata into displayable tag chips.
 * Uploaders often stuff one subject field with a whole keyword list
 * ("#Skand Puran;Gita_Press_Puran", "hinduism, purana #gita"), which
 * used to render as one messy, over-wide chip. Split such lists on
 * ; | • , / and hashtag boundaries, strip leading '#'s and wrapping
 * punctuation, turn underscores into spaces, collapse whitespace,
 * and dedupe case/punctuation-insensitively ("Skand Puran" and
 * "skand_puran" are one tag). Sentence-length, URL and email junk
 * is dropped. Display text only — callers build /tag/ or subject:
 * links from the cleaned tag, which Solr tokenises the same way.
 */
export function cleanSubjectTags(subjects) {
  const seen = new Set();
  const tags = [];
  for (const raw of normalizeArray(subjects)) {
    const pieces = raw
      .replace(/\s+#(?=\S)/g, ';')
      .split(/[;|•\n\r,]+|\s+\/\s+/)
      .map((piece) => piece
        .replace(/_+/g, ' ')
        .replace(/^[\s#"'“”‘’([{<]+/, '')
        .replace(/[\s#"'“”‘’)\]}>.:;!-]+$/, '')
        .replace(/\s+/g, ' ')
        .trim())
      .filter(Boolean);
    for (const tag of pieces) {
      if (tag.length < 3 || tag.length > 80) continue;
      if (/[@]/.test(tag) || /https?:|www\./i.test(tag)) continue;
      if (!/[\p{L}\p{N}]/u.test(tag)) continue;
      const key = tag.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
      if (!key || seen.has(key)) continue;
      seen.add(key);
      tags.push(tag);
    }
  }
  return tags;
}

/**
 * Display name for an Archive uploader value — never a raw email.
 * Metadata uploader is often an email address; showing it verbatim
 * in the "Uploaded by" chip exposes the address and overflows the
 * row on mobile. Email -> cleaned local-part name only
 * ("john.doe_707@…" -> "John Doe 707"); "Name <mail@…>" -> "Name";
 * a plain username/handle passes through unchanged. Link hrefs and
 * uploader: queries must keep using the ORIGINAL value — this is
 * display text only.
 */
export function uploaderDisplayName(raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  const named = /^(.+?)\s*<[^<>@\s]+@[^<>\s]+>$/.exec(value);
  if (named && named[1].trim().length >= 2) return named[1].trim().slice(0, 48);
  const email = /^([^@\s]+)@[^\s@]+\.[^\s@]+$/.exec(value);
  if (!email) {
    // Malformed email-ish value (foo@bar, foo@bar.com (extra)): mask
    // to local part rather than leaking the raw address-like text.
    if (value.includes('@') && !value.startsWith('@')) {
      const local = value.split('@')[0].replace(/[._+-]+/g, ' ').trim();
      if (local.length >= 2 && /\p{L}/u.test(local)) return local.slice(0, 48);
      return 'Archive contributor';
    }
    return value.slice(0, 48);
  }
  const local = email[1]
    .replace(/[._+-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (local.length < 2 || !/\p{L}/u.test(local)) return 'Archive contributor';
  const titled = local === local.toLowerCase() || local === local.toUpperCase()
    ? local.toLowerCase().replace(/(^|\s)(\p{L})/gu, (m, sp, ch) => sp + ch.toUpperCase())
    : local;
  return titled.slice(0, 48);
}

export function parseDurationSeconds(duration) {
  if (duration === null || duration === undefined) return null;
  const raw = String(duration).trim();
  if (!raw) return null;
  const numeric = Number(raw);
  if (Number.isFinite(numeric) && numeric > 0) return numeric;
  const parts = raw.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n))) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

export function formatTimecode(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatBytes(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let idx = 0;
  let val = n;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val >= 100 || idx === 0 ? Math.round(val) : val.toFixed(1)} ${units[idx]}`;
}

export function formatCount(num) {
  const n = Number(num);
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(Math.round(n));
}

export function hashString(str) {
  let h = 2166136261;
  const input = String(str || 'libravault');
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function deterministicFollowerCount(creatorName, baseBoost = 0) {
  const h = hashString((creatorName || 'Archive Creator').toLowerCase());
  const base = 1800 + (h % 420000) + baseBoost;
  return `${formatCount(base)} followers`;
}

export function getInitials(name) {
  const clean = (name || 'LV').replace(/[^a-zA-Z0-9\s]/g, '').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return (clean.slice(0, 2) || 'LV').toUpperCase();
}

export function limitCreatorName(name, max = 28) {
  const clean = normalizeField(name, 'Internet Archive');
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

export function cleanTrackTitle(rawTitle, index = 0) {
  if (!rawTitle) return `Chapter ${index + 1}`;
  let text = String(rawTitle)
    .replace(/^.*\//, '')
    .replace(/\.(mp3|ogg|flac|wav|m4a|m4b|mp4|webm|ogv|mkv)$/i, '')
    .replace(/[_]+/g, ' ')
    .replace(/\b(64kb|128kb|192kb|256kb|512kb|vbr|abr|librivox|ia)\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!text) return `Chapter ${index + 1}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function getCoverPalette(seed) {
  const palettes = [
    ['#1B2338', '#0D1322'],
    ['#2A1E2F', '#140F1A'],
    ['#1A2C2A', '#0D1817'],
    ['#312217', '#19110B'],
    ['#212538', '#101320'],
    ['#2D1C22', '#170E12']
  ];
  return palettes[hashString(seed) % palettes.length];
}

export function mediaTypeMeta(mediatype) {
  const mt = String(mediatype || '').toLowerCase();
  if (mt === 'movies' || mt === 'video') {
    return { label: 'Video', accent: 'var(--accent-video)', cardClass: 'is-video', routePrefix: '/watch' };
  }
  if (mt === 'audio' || mt === 'etree') {
    return { label: 'Audio', accent: 'var(--accent-audio)', cardClass: 'is-audio', routePrefix: '/audio' };
  }
  if (mt === 'image') {
    return { label: 'Image', accent: 'var(--accent-images)', cardClass: 'is-image', routePrefix: '/image' };
  }
  if (mt === 'software') {
    return { label: 'Software', accent: 'var(--accent-software)', cardClass: 'is-software', routePrefix: '/software' };
  }
  return { label: 'Book', accent: 'var(--accent-books)', cardClass: 'is-book', routePrefix: '/item' };
}

export function buildCitations(item) {
  const title = normalizeField(item.title, item.identifier);
  const creator = normalizeField(item.creator, 'Unknown Author');
  const year = normalizeField(item.year || (item.date ? String(item.date).slice(0, 4) : ''), 'n.d.');
  const url = `https://archive.org/details/${encodeURIComponent(item.identifier)}`;
  const key = (item.identifier || 'archive_item').replace(/[^a-zA-Z0-9_]/g, '_');

  return {
    APA: `${creator} (${year}). ${title}. Internet Archive. ${url}`,
    MLA: `${creator}. "${title}." Internet Archive, ${year}, ${url}.`,
    BibTeX: `@misc{${key},\n  author = {${creator}},\n  title = {${title}},\n  year = {${year}},\n  publisher = {Internet Archive},\n  url = {${url}}\n}`
  };
}


/** Human label for an archive.org licenseurl; null when unknown/absent. */
export function licenseLabel(url) {
  const u = String(url || '').toLowerCase();
  if (!u) return null;
  if (u.includes('publicdomain/zero')) return { text: 'CC0', kind: 'pd' };
  if (u.includes('publicdomain/mark') || u.includes('licenses/publicdomain')) return { text: 'Public Domain', kind: 'pd' };
  const m = u.match(/licenses\/([a-z-]+)\/([0-9.]+)/);
  if (m) return { text: `CC ${m[1].toUpperCase()} ${m[2]}`, kind: 'cc' };
  if (u.includes('creativecommons')) return { text: 'Creative Commons', kind: 'cc' };
  return null;
}

export function icon(name, size = 20) {
  const paths = {
    explore: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
    books: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    audio: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>',
    video: '<rect x="2" y="4" width="20" height="16" rx="3"/><polygon points="10 9 15 12 10 15 10 9"/>',
    images: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    bookmarkFill: '<path fill="currentColor" d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    tools: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    sun: '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    play: '<polygon fill="currentColor" points="6 4 20 12 6 20 6 4"/>',
    pause: '<rect fill="currentColor" x="6" y="4" width="4" height="16" rx="1"/><rect fill="currentColor" x="14" y="4" width="4" height="16" rx="1"/>',
    prev: '<polygon fill="currentColor" points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5"/>',
    next: '<polygon fill="currentColor" points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/>',
    rewind10: '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>',
    forward10: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
    files: '<path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/>',
    dots: '<circle cx="12" cy="5" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="19" r="1.5" fill="currentColor"/>',
    close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    back: '<polyline points="15 18 9 12 15 6"/>',
    chevronRight: '<polyline points="9 18 15 12 9 6"/>',
    chevronDown: '<polyline points="6 9 12 15 18 9"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
    volume: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>',
    mute: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>',
    fullscreen: '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>',
    aspect: '<rect x="3" y="5" width="18" height="14" rx="2"/><polyline points="7 9 7 9.01"/><polyline points="17 15 17 15.01"/>',
    wave: '<line x1="4" y1="10" x2="4" y2="14"/><line x1="8" y1="6" x2="8" y2="18"/><line x1="12" y1="3" x2="12" y2="21"/><line x1="16" y1="7" x2="16" y2="17"/><line x1="20" y1="10" x2="20" y2="14"/>',
    like: '<path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/>',
    dislike: '<path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h2.67A2.31 2.31 0 0 1 22 4v7a2.31 2.31 0 0 1-2.33 2H17"/>',
    autoplay: '<polygon fill="currentColor" stroke="none" points="10 8.5 15.5 12 10 15.5 10 8.5"/><path d="M20.4 12a8.4 8.4 0 1 1-2.4-5.9"/><polyline points="18.6 2.4 18.1 6.4 14.1 5.9"/>',
    loop: '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    quote: '<path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z"/>',
    menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
    panelLeft: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>',
    panelLeftClose: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/><path d="m16 15-3-3 3-3"/>',
    panelLeftOpen: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/><path d="m14 9 3 3-3 3"/>',
    software: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="m9.5 16-2-2 2-2"/><path d="m14.5 12 2 2-2 2"/>',
    login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
    zoomIn: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/>',
    zoomOut: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    heartFill: '<path fill="currentColor" d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.explore}</svg>`;
}

/** Only archive.org file-download URLs may pass through the waiting page. */
export function isArchiveDownloadUrl(raw) {
  try {
    const u = new URL(String(raw || ''));
    if (u.protocol !== 'https:' || u.username || u.password) return false;
    if (u.hostname !== 'archive.org' && u.hostname !== 'www.archive.org') return false;
    const parts = u.pathname.split('/').filter(Boolean);
    return parts[0] === 'download' && parts.length >= 3;
  } catch { return false; }
}

/** Waiting-page href for a download; non-archive URLs pass through unchanged. */
export function downloadWaitHref(url, name = '', size = '') {
  if (!isArchiveDownloadUrl(url)) return url;
  const q = new URLSearchParams({ url });
  if (name) q.set('name', String(name).slice(0, 180));
  if (size) q.set('size', String(size));
  return `/download?${q.toString()}`;
}
