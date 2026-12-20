/**
 * Files-section format filter (user order 2026-12-19).
 *
 * The "Files & Direct Downloads" section shows ONLY the formats a
 * visitor can actually use for that media type:
 *   book (texts)  -> readable formats (PDF, EPUB, MOBI/Kindle, TXT,
 *                    DJVU, CBZ/CBR, DOC/DOCX, RTF, FB2, …)
 *   video         -> video formats only
 *   audio         -> audio formats only
 *   image         -> image formats only
 *   software      -> program/archive formats only
 *   unknown type  -> everything except obvious metadata junk
 *                    (no basis to filter, but _meta/_files/scandata
 *                    style system files still never help a visitor)
 *
 * Everything else (metadata XML/JSON, scandata, jp2 zips, torrent,
 * thumbnails, OCR sidecars, cover images on a book, …) is "other":
 * never rendered or counted in the Files section (items can carry
 * 16,500+ such files). The details page links to the complete raw
 * file list on Archive.org instead, so nothing is unreachable.
 *
 * When an item has NO usable format at all, the page must not fall
 * back to dumping the junk list: it shows a clear notice plus
 * similar-item suggestions instead (handled by the details page;
 * this module just reports hasMain === false).
 *
 * Classification order (per file):
 *   1. Obvious metadata/system junk  -> other (always)
 *   2. Extension in the type's list  -> main
 *   3. Archive `format` field matches the type -> main
 *      (extensionless / oddly named files, e.g. "book.fb2.zip"
 *      with format "FB2", or a stream named without extension)
 *   4. Known extension that is not a main format for this type
 *      (jpg on a book, zip on a book, html, srt, …) -> other
 *   5. No/unknown extension and unknown format -> main.
 *      Doubt leans towards showing the file: hiding a file the
 *      visitor actually needs is the worst outcome.
 *
 * Pure module (no imports) so node unit tests can import it
 * directly: tests/file-format-filter-test.mjs
 */

/** Mediatype -> filter kind. Unknown types get 'unknown'. */
export function fileFilterKind(mediatype) {
  switch (String(mediatype || '').toLowerCase()) {
    case 'texts': return 'book';
    case 'movies': return 'video';
    case 'audio':
    case 'etree': return 'audio';
    case 'image': return 'image';
    case 'software': return 'software';
    default: return 'unknown';
  }
}

/**
 * Main-format extensions per kind (lowercase, no dot; compound
 * archive extensions like 'tar.gz' are matched as a whole).
 */
export const MAIN_FORMAT_EXTENSIONS = {
  book: [
    'pdf', 'epub', 'mobi', 'azw', 'azw3', 'azw4', 'kfx', 'prc',
    'txt', 'text', 'djvu', 'djv', 'cbz', 'cbr', 'cb7', 'cbt',
    'doc', 'docx', 'rtf', 'fb2'
  ],
  video: [
    'mp4', 'm4v', 'mkv', 'webm', 'avi', 'mov', 'ogv', 'mpg', 'mpeg',
    'mp2', 'mpe', 'wmv', 'asf', 'flv', 'f4v', '3gp', '3g2', 'ts',
    'mts', 'm2ts', 'vob', 'divx', 'rm', 'rmvb', 'swf', 'mxf', 'qt'
  ],
  audio: [
    'mp3', 'm4a', 'm4b', 'm4p', 'ogg', 'oga', 'opus', 'flac', 'wav',
    'wave', 'aac', 'wma', 'aiff', 'aif', 'aifc', 'mid', 'midi',
    'amr', 'ape', 'shn', 'mp2', 'ra', 'ram'
  ],
  image: [
    'jpg', 'jpeg', 'png', 'gif', 'webp', 'tif', 'tiff', 'bmp',
    'svg', 'jp2', 'j2k', 'jpf', 'ico', 'avif', 'heic', 'heif',
    'ppm', 'pgm', 'pbm', 'xbm', 'xpm'
  ],
  software: [
    'zip', 'exe', 'dmg', 'iso', 'apk', 'tar', 'gz', 'tgz', 'bz2',
    'xz', 'zst', '7z', 'rar', 'deb', 'rpm', 'msi', 'pkg', 'appimage',
    'bin', 'run', 'img', 'toast', 'sit', 'sitx', 'hqx', 'cab',
    'jar', 'war', 'com', 'bat', 'sh', 'ps1', 'dsk', 'adf', 'rom',
    'nes', 'smc', 'sfc', 'gb', 'gbc', 'gba', 'n64', 'z64', 'v64',
    'nds', 'cia', 'wbfs', 'chd', 'cue', 'ccd', 'nrg', 'vhd', 'vmdk',
    'ova', 'ovf', 'tar.gz', 'tar.bz2', 'tar.xz', 'tar.zst'
  ]
};

/**
 * Archive `format` field patterns per kind — used when the file
 * name has no (or a misleading) extension. Junk formats are
 * already excluded before these are consulted.
 */
const MAIN_FORMAT_FIELD_RE = {
  book: /\bpdf\b|epub|kindle|mobi|djvu(?!\s*xml)|\bfb2\b|cbz|cbr|comic book|rich text|\brtf\b|word document|djvutxt|full text|plain text/i,
  video: /h\.?264|h\.?265|hevc|mpeg[124]|matroska|webm|ogg video|quicktime|windows media|flash video|divx|xvid|real ?media|cinepak|sorenson|indeo|3gp|av1|vp[89]|512kb|video/i,
  audio: /mp3|ogg vorbis|flac|wave|m4a|m4b|aac|opus|wma|aiff|audio/i,
  image: /jpeg|png|gif|webp|tiff|bitmap|svg|jp2|image/i,
  software: /zip|executable|disk image|iso image|android|apk|tar\b|gzip|debian|rpm|installer|msi|dmg|software|application|rom image|emulator/i
};

/**
 * Known extensions that are never a main format on their own
 * (sidecars, subtitles, office sheets, web files, archives on
 * non-software items, …). A file with one of these only becomes
 * "main" if its Archive format field says it really is a main
 * format (step 3 above, e.g. book.fb2.zip).
 */
const KNOWN_OTHER_EXTENSIONS = new Set([
  'html', 'htm', 'xhtml', 'xml', 'json', 'yaml', 'yml', 'toml',
  'ini', 'cfg', 'conf', 'dat', 'db', 'bak', 'tmp', 'part',
  'crdownload', 'srt', 'vtt', 'ass', 'ssa', 'sub', 'idx', 'nfo',
  'diz', 'md', 'markdown', 'odt', 'ods', 'odp', 'ppt', 'pptx',
  'xls', 'xlsx', 'csv', 'tsv', 'ps', 'eps', 'ai', 'indd', 'opf',
  'ncx', 'smil', 'css', 'js', 'mjs', 'php', 'py', 'log', 'torrent',
  'sqlite', 'zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'tgz',
  'zst', 'daisy', 'chm', 'lit', 'pdb', 'url', 'lnk', 'cue', 'm3u',
  'm3u8', 'pls', 'sfv', 'md5', 'sha1', 'sha256', 'asc', 'sig'
]);

const COMPOUND_EXTENSIONS = ['tar.gz', 'tar.bz2', 'tar.xz', 'tar.zst', 'fb2.zip'];

/** Lowercase extension of a file name ('' when none). */
export function fileExtension(name) {
  const base = String(name || '').split(/[?#]/)[0].split('/').pop().trim().toLowerCase();
  for (const compound of COMPOUND_EXTENSIONS) {
    if (base.endsWith(`.${compound}`)) return compound;
  }
  const dot = base.lastIndexOf('.');
  if (dot <= 0 || dot === base.length - 1) return '';
  const ext = base.slice(dot + 1);
  // "archive.torrent" style and version-y names: a real extension
  // is short and alphanumeric.
  return /^[a-z0-9]{1,10}$/.test(ext) ? ext : '';
}

/**
 * Archive system/metadata files that never help a visitor:
 * _meta/_files XML, scandata, OCR sidecars, jp2 page zips,
 * thumbnails/item tiles, spectrograms, logs, torrent, sqlite…
 * These are "other" for every media type, including unknown.
 */
export function isObviousMetadataJunk(file) {
  const name = String(file?.name || '').toLowerCase();
  const base = name.includes('/') ? name.slice(name.lastIndexOf('/') + 1) : name;
  const format = String(file?.format || '').toLowerCase();

  if (String(file?.source || '').toLowerCase() === 'metadata') return true;
  if (base.startsWith('__ia')) return true;
  if (name.includes('.thumbs/') || name.includes('/thumbs/') || name.startsWith('logs/')) return true;
  if (/_thumb\.[a-z0-9]+$/.test(base) || /_itemimage\.[a-z0-9]+$/.test(base)) return true;
  if (/_(spectrogram|waveform)\.[a-z0-9]+$/.test(base)) return true;
  if (base.includes('_hocr') || base.includes('_chocr')) return true;
  if (/_(scandata|djvu|meta|files|reviews)\.xml$/.test(base)) return true;
  if (/_(page_numbers\.json|abbyy\.gz|cloth_detection\.log|title_detection\.log)$/.test(base)) return true;
  if (/_repub_(final|initial)\.log$/.test(base)) return true;
  if (/_jp2\.(zip|tar)$/.test(base) || /_orig_jp2\.tar$/.test(base)) return true;
  if (/\.(torrent|sqlite|log)$/.test(base)) return true;
  if (base.endsWith('_archive.torrent')) return true;

  if (/metadata|scandata|djvu xml|ocr search text|page index|hocr|chocr/.test(format)) return true;
  if (/item tile|thumbnail|spectrogram|waveform/.test(format)) return true;
  if (/cloth cover detection|title page detection|republisher|abbyy/.test(format)) return true;
  if (/single page (processed|original) jp2/.test(format)) return true;
  if (/archive bittorrent/.test(format)) return true;
  if (format === 'log') return true;
  return false;
}

/** Is this file a main (usable) format for the given media type? */
export function isMainFormatFile(mediatype, file) {
  if (!file || !file.name) return false;
  if (isObviousMetadataJunk(file)) return false;

  const kind = fileFilterKind(mediatype);
  if (kind === 'unknown') return true;

  const ext = fileExtension(file.name);
  if (ext && MAIN_FORMAT_EXTENSIONS[kind].includes(ext)) return true;

  const format = String(file.format || '');
  if (format && MAIN_FORMAT_FIELD_RE[kind].test(format)) return true;

  // Known extension (another kind's main format, or a known
  // sidecar/archive/web extension) that is not main here.
  if (ext) {
    const knownElsewhere = Object.values(MAIN_FORMAT_EXTENSIONS)
      .some((list) => list.includes(ext));
    if (knownElsewhere || KNOWN_OTHER_EXTENSIONS.has(ext)) return false;
  }
  // No/unknown extension and unknown format: lean towards showing
  // it rather than hiding a file the visitor may need.
  return true;
}

/**
 * Split an item's files into { kind, main, other, hasMain }.
 * Input order is preserved in both lists (chapter/episode/page
 * order matters); the caller may re-sort book formats by
 * preference. Files are the grouped-variant objects used by the
 * details page ({ name, format, size, url, … }).
 */
export function classifyItemFiles(mediatype, files = []) {
  const kind = fileFilterKind(mediatype);
  const main = [];
  const other = [];
  for (const file of files || []) {
    if (!file || !file.name) continue;
    (isMainFormatFile(mediatype, file) ? main : other).push(file);
  }
  return { kind, main, other, hasMain: main.length > 0 };
}

/**
 * Book-format preference for card order (PDF first …). Stable:
 * files of the same format keep their original (volume) order.
 */
const BOOK_FORMAT_PRIORITY = [
  'pdf', 'epub', 'mobi', 'azw3', 'azw', 'azw4', 'kfx', 'prc',
  'txt', 'text', 'djvu', 'djv', 'cbz', 'cbr', 'cb7', 'cbt',
  'docx', 'doc', 'rtf', 'fb2'
];

export function sortBookFiles(files = []) {
  return [...files].sort((a, b) => {
    const pa = BOOK_FORMAT_PRIORITY.indexOf(fileExtension(a.name));
    const pb = BOOK_FORMAT_PRIORITY.indexOf(fileExtension(b.name));
    return (pa === -1 ? BOOK_FORMAT_PRIORITY.length : pa)
      - (pb === -1 ? BOOK_FORMAT_PRIORITY.length : pb);
  });
}

/**
 * Clean DISPLAY name for a file card (user addition 2026-12-19).
 * "Alice_in_Wonderland.pdf" -> "Alice in Wonderland",
 * "chapter-01.mp3" -> "Chapter 01", "My%20Book.pdf" -> "My Book".
 * Display only: download URLs / data-dl-name always keep the
 * original filename byte-for-byte; the card tooltip (title)
 * shows the original name for power users.
 *
 * Meaning-preserving rules:
 *   - %XX decoding, underscores/dots/symbol runs -> spaces
 *   - digit-hyphen-digit kept (dates 2024-01-15, ranges, IDs)
 *   - a lone compound hyphen kept when the name also uses
 *     spaces/underscores (Jean-Luc_Picard -> Jean-Luc Picard);
 *     slug-style hyphen chains become spaces
 *     (alice-in-wonderland -> Alice in Wonderland)
 *   - numbers/chapter numbers untouched; letter<->digit splits
 *     only for long words (chapter01 -> Chapter 01, but 1080p,
 *     ch01, v1.2 stay intact)
 *   - CamelCase split only for long left parts (AliceInWonderland
 *     -> Alice In Wonderland; McDonald / iPhone / eBook intact)
 *   - Title Case with small words lowercase mid-title; acronyms
 *     (KT, PDF, USA) and mixed-case words preserved; an
 *     ALL-CAPS filename is normalised to Title Case
 *   - trailing derivative tokens stripped (…_djvu.txt, …_vbr.mp3)
 *   - extension stripped (the card badge already shows format)
 */
const SMALL_WORDS = new Set([
  'a', 'an', 'the', 'in', 'on', 'of', 'and', 'or', 'to', 'for',
  'with', 'by', 'at', 'from', 'vs', 'per', 'en', 'de', 'la', 'le'
]);
const DERIVATIVE_SUFFIX_TOKENS = new Set([
  'djvu', 'vbr', '512kb', '64kb', '128kb', 'text', 'epub', 'pdf',
  'mobi', 'scandata', 'thumb', 'itemimage'
]);

export function cleanFileDisplayName(name) {
  const original = String(name || '').split('/').pop().trim();
  if (!original) return '';
  let s = original;
  try { s = decodeURIComponent(s); } catch { /* keep raw % sequences */ }
  s = s.replace(/%20/gi, ' ');

  // Strip the (compound) extension; badge shows the format.
  const ext = fileExtension(s);
  if (ext && s.toLowerCase().endsWith(`.${ext}`)) {
    s = s.slice(0, s.length - ext.length - 1);
  }

  const hasSpaceOrUnderscore = /[\s_]/.test(s);
  const letterHyphenCount = (s.match(/[A-Za-z]-[A-Za-z]/g) || []).length;
  const keepCompoundHyphens = hasSpaceOrUnderscore
    ? letterHyphenCount <= 2
    : letterHyphenCount === 1;

  // CamelCase split: before an uppercase preceded by lowercase,
  // only when the current word segment is long enough — first
  // split needs 3+ letters (McDonald/eBook/iPhone stay intact),
  // later splits in the same token need 2+ (AliceInWonderland
  // -> Alice In Wonderland).
  s = (() => {
    let out = '';
    let segment = 0;
    let splitsInToken = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (/[A-Z]/.test(ch) && /[a-z]/.test(s[i - 1] || '')
        && (segment >= 3 || (splitsInToken > 0 && segment >= 2))) {
        out += ' ';
        segment = 0;
        splitsInToken++;
      }
      out += ch;
      if (/[A-Za-z]/.test(ch)) segment++;
      else { segment = 0; splitsInToken = 0; }
    }
    return out;
  })();
  s = s
    .replace(/([A-Z]{2,})([A-Z][a-z])/g, '$1 $2')
    // letter<->digit: long word parts only (1080p/ch01 intact)
    .replace(/([A-Za-z]{3,})(\d)/g, '$1 $2')
    .replace(/(\d)([A-Za-z]{3,})/g, '$1 $2')
    // underscores and symbol runs -> space (keep & ' + inside words)
    .replace(/_+/g, ' ')
    .replace(/[\[\](){}<>#@$%^*=~`;:,"\\|/!?]+/g, ' ')
    // dots -> space, except digit.digit (versions like 1.2)
    .replace(/(?<!\d)\.|\.(?!\d)/g, ' ');

  // Hyphens: digit-digit always kept; compound hyphens per above;
  // everything else (chapter-01, slug chains) becomes a space.
  s = s.replace(/-/g, (match, offset, whole) => {
    const before = whole[offset - 1] || '';
    const after = whole[offset + 1] || '';
    if (/\d/.test(before) && /\d/.test(after)) return '-';
    if (keepCompoundHyphens && /[A-Za-z]/.test(before) && /[A-Za-z]/.test(after)) return '-';
    return ' ';
  });

  let words = s.split(/\s+/).filter(Boolean)
    .map((w) => w.replace(/^[-'’+.]+|[-'’+.]+$/g, '') || w)
    .filter(Boolean);
  // Strip trailing derivative/format tokens (…_djvu, …_vbr).
  while (words.length > 1
    && DERIVATIVE_SUFFIX_TOKENS.has(words[words.length - 1].toLowerCase())) {
    words.pop();
  }
  if (!words.length) return original;

  const allCapsTitle = words.length > 2
    && words.filter((w) => /^[A-Z]{2,}$/.test(w)).length / words.length > 0.6;
  const titleWord = (word, isFirst) => word.split('-').map((part, partIdx) => {
    if (!part) return part;
    const lower = part.toLowerCase();
    if (!isFirst && partIdx === 0 && SMALL_WORDS.has(lower)) return lower;
    if (!allCapsTitle && /^[A-Z]{2,5}$/.test(part)) return part; // acronym
    if (/[a-z]/.test(part) && /[A-Z]/.test(part.slice(1))) return part; // McDonald, eBook
    if (/^\d/.test(part)) return part; // numbers, 1080p, 2024-01-15
    return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
  }).join('-');

  return words.map((w, i) => titleWord(w, i === 0)).join(' ') || original;
}
