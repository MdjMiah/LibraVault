/**
 * Smart Archive File & Video Quality Variant Grouper
 * Direct 1:1 port of Android ArchiveFileGrouper so duplicate quality/format
 * variants collapse cleanly and NEVER create fake duplicate playlists.
 */
import { parseDurationSeconds, cleanTrackTitle } from './format.js?v=20261218z';

const TRAILING_QUALITY_REGEX = /([_.\-\s]+|\()(?:ia|archive|vbr|abr|hq|lq|hi|lo|high|low|med|medium|small|large|full|mobile|web|stream|hd|sd|fhd|uhd|4k|2k|2160p|1440p|1080p|720p|540p|480p|360p|240p|\d{2,5}k(?:b|bps)?|\d+(?:\.\d+)?mbps|h\.?26[45]|x26[45]|hevc|mpeg[124]?|mp4|webm|ogv|vp[89]|av1|divx|xvid|quicktime|spectrogram|waveform|text|djvu|ocr|chp|thumb|itemimage)\)?$/i;

const EP_NUM_REGEX = /(?:ep|episode|part|pt|ch|chapter|vol|disc|reel|track|clip)[_.\-\s]*(\d+)|\b(\d{1,3})$/i;

export function detectFileCategory(file) {
  const name = String(file.name || '').toLowerCase();
  const fmt = String(file.format || '').toLowerCase();

  if (/\.(mp4|webm|ogv|mkv|mov|avi|m4v|mpeg|mpg|mp2|mpe|flv|f4v|wmv|asf|divx|rm|rmvb|3gp|3g2|ts|mts|m2ts|vob|swf)$/.test(name) || /h\.?264|h\.?265|hevc|mpeg[124]|webm|ogg video|matroska|quicktime|windows media|flash video|divx|xvid|real ?media|cinepak|sorenson|indeo|3gp|av1|vp[89]/.test(fmt)) {
    return 'VIDEO';
  }
  if (/\.(mp3|ogg|oga|flac|wav|m4a|m4b|aac|opus)$/.test(name) || /mp3|ogg vorbis|flac|wave|m4a|m4b|audio/.test(fmt)) {
    return 'AUDIO';
  }
  if (/\.(pdf|epub|mobi|djvu|txt|rtf|cbz|cbr)$/.test(name) || /pdf|epub|kindle|djvu|text/.test(fmt)) {
    return 'DOCUMENTS';
  }
  if (/\.(jpg|jpeg|png|webp|gif|tif|tiff|jp2|bmp|svg)$/.test(name) || /jpeg|png|webp|gif|tiff|jp2|image/.test(fmt)) {
    return 'IMAGES';
  }
  return 'OTHER';
}

export function isSystemJunkFile(file) {
  const lowerName = String(file.name || '').toLowerCase();
  const fileNameOnly = lowerName.includes('/') ? lowerName.slice(lowerName.lastIndexOf('/') + 1) : lowerName;
  const lowerFormat = String(file.format || '').toLowerCase();

  if (fileNameOnly.startsWith('__ia')) return true;
  if (lowerName.includes('.thumbs/') || lowerName.includes('/thumbs/')) return true;
  if (/_thumb\.(jpg|jpeg|png)$/.test(fileNameOnly)) return true;
  if (/_itemimage\.(jpg|jpeg|png)$/.test(fileNameOnly)) return true;
  if (/_(spectrogram|waveform)\.png$/.test(fileNameOnly)) return true;
  if (fileNameOnly.includes('_hocr_searchtext') || fileNameOnly.includes('_hocr_pageindex') || fileNameOnly.endsWith('_hocr.html') || fileNameOnly.endsWith('_chocr.html.gz')) return true;
  if (/_(page_numbers\.json|scandata\.xml|abbyy\.gz|djvu\.xml|meta\.xml|files\.xml|reviews\.xml)$/.test(fileNameOnly)) return true;
  if (lowerName.endsWith('.torrent') || lowerName.endsWith('.sqlite')) return true;
  if (lowerFormat.includes('item tile') || lowerFormat === 'thumbnail' || lowerFormat.includes('spectrogram')) return true;
  if (lowerFormat.includes('ocr search text') || lowerFormat.includes('page index') || lowerFormat === 'hocr' || lowerFormat === 'chocr' || lowerFormat.includes('scandata') || lowerFormat.includes('djvu xml') || lowerFormat === 'metadata') return true;
  if (String(file.source || '').toLowerCase() === 'metadata' && file.category === 'IMAGES') return true;
  return false;
}

export function getCanonicalStem(filename) {
  const base = String(filename || '').replace(/^.*\//, '');
  const lastDot = base.lastIndexOf('.');
  const rawStem = lastDot > 0 ? base.slice(0, lastDot) : base;
  let key = rawStem.trim();
  let guard = 0;
  let prev;
  do {
    prev = key;
    key = key.replace(TRAILING_QUALITY_REGEX, '').replace(/[_\-.\s]+$/, '');
    guard++;
  } while (key !== prev && key.length > 0 && guard < 6);
  return key || rawStem;
}

function normalizedComparisonKey(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function areSameVideoContent(firstFiles, secondFiles) {
  const a = firstFiles[0];
  const b = secondFiles[0];
  if (!a || !b) return false;

  const aStemKey = normalizedComparisonKey(getCanonicalStem(a.name));
  const bStemKey = normalizedComparisonKey(getCanonicalStem(b.name));
  if (aStemKey && aStemKey === bStemKey) return true;

  const aTitleKey = a.title ? normalizedComparisonKey(getCanonicalStem(a.title)) : '';
  const bTitleKey = b.title ? normalizedComparisonKey(getCanonicalStem(b.title)) : '';
  if (aTitleKey && aTitleKey === bTitleKey) return true;

  const durA = firstFiles.map((f) => parseDurationSeconds(f.length)).find((d) => d !== null);
  const durB = secondFiles.map((f) => parseDurationSeconds(f.length)).find((d) => d !== null);
  if (durA !== null && durB !== null && durA >= 5 && durB >= 5 && Math.abs(durA - durB) <= 2.5) {
    const prefixOverlap = aStemKey.length >= 4 && bStemKey.length >= 4 &&
      (aStemKey.startsWith(bStemKey.slice(0, 6)) || bStemKey.startsWith(aStemKey.slice(0, 6)));
    if (prefixOverlap) return true;

    const epA = (EP_NUM_REGEX.exec(getCanonicalStem(a.name)) || []).slice(1).find(Boolean) || null;
    const epB = (EP_NUM_REGEX.exec(getCanonicalStem(b.name)) || []).slice(1).find(Boolean) || null;
    if (epA === epB) return true;
  }

  return false;
}

export function getFormatScore(file) {
  const lowerName = String(file.name || '').toLowerCase();
  const lowerFormat = String(file.format || '').toLowerCase();
  const height = Number(file.height || 0);

  if (file.category === 'VIDEO') {
    let base = 20;
    if (lowerName.endsWith('.mp4') && !lowerName.includes('512kb')) base = 100;
    else if (lowerFormat.includes('h.264') || lowerFormat.includes('mpeg4')) base = 95;
    else if (lowerName.endsWith('.webm') || lowerFormat.includes('webm')) base = 85;
    else if (lowerName.endsWith('.ogv') || lowerFormat.includes('ogv')) base = 65;
    else if (lowerName.includes('512kb') || lowerFormat.includes('512kbps')) base = 55;
    else if (lowerName.endsWith('.mkv')) base = 40;

    let bonus = 0;
    if (height >= 1080) bonus = 16;
    else if (height >= 720) bonus = 14;
    else if (height >= 480) bonus = 8;
    return base + bonus;
  }

  if (file.category === 'AUDIO') {
    if (lowerFormat.includes('vbr mp3') || lowerName.includes('_vbr')) return 100;
    if (lowerName.endsWith('.mp3') && !lowerName.includes('64kb') && !lowerName.includes('128kb')) return 92;
    if (lowerName.endsWith('.m4a') || lowerName.endsWith('.m4b')) return 85;
    if (lowerName.endsWith('.ogg') || lowerFormat.includes('ogg')) return 78;
    if (lowerName.includes('128kb') || lowerFormat.includes('128kbps')) return 70;
    if (lowerName.endsWith('.flac') || lowerName.endsWith('.wav')) return 65;
    if (lowerName.includes('64kb') || lowerFormat.includes('64kbps')) return 50;
    return 25;
  }

  if (file.category === 'DOCUMENTS') {
    if (lowerName.endsWith('.pdf') && !lowerName.includes('_text')) return 100;
    if (lowerName.endsWith('.pdf')) return 95;
    if (lowerName.endsWith('.epub')) return 90;
    if (lowerName.endsWith('.txt')) return 75;
    if (lowerName.endsWith('.mobi')) return 65;
    if (lowerName.endsWith('.djvu')) return 55;
    return 25;
  }

  if (file.category === 'IMAGES') {
    if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 100;
    if (lowerName.endsWith('.png')) return 95;
    if (lowerName.endsWith('.webp')) return 90;
    return 40;
  }

  return 10;
}

export function getVideoQualityLabel(file) {
  const height = Number(file.height || 0);
  const lowerName = String(file.name || '').toLowerCase();
  const ext = lowerName.endsWith('.webm') ? 'WebM' : lowerName.endsWith('.ogv') ? 'OGV' : 'MP4';

  if (height >= 2160) return `2160p 4K (${ext})`;
  if (height >= 1440) return `1440p (${ext})`;
  if (height >= 1080) return `1080p HD (${ext})`;
  if (height >= 720) return `720p HD (${ext})`;
  if (height >= 480) return `480p (${ext})`;
  if (height >= 360) return `360p (${ext})`;
  if (height > 0) return `${height}p (${ext})`;

  const match = lowerName.match(/(2160|1440|1080|720|540|480|360|240)p/);
  if (match) return `${match[1]}p (${ext})`;
  if (lowerName.includes('512kb')) return `360p • 512K (${ext})`;
  return `${ext} Standard`;
}

export function getShortQualityTag(file) {
  const height = Number(file.height || 0);
  const lowerName = String(file.name || '').toLowerCase();
  if (height >= 1080) return '1080p';
  if (height >= 720) return '720p';
  if (height >= 480) return '480p';
  if (height >= 360) return '360p';
  if (height > 0) return `${height}p`;
  const match = lowerName.match(/(2160|1440|1080|720|540|480|360|240)p/);
  if (match) return `${match[1]}p`;
  if (lowerName.includes('512kb')) return '512K';
  return getCleanFormatLabel(file);
}

export function getCleanFormatLabel(file) {
  const lowerName = String(file.name || '').toLowerCase();
  const lowerFormat = String(file.format || '').toLowerCase();

  if (file.category === 'AUDIO') {
    if (lowerName.includes('64kb') || lowerFormat.includes('64kbps')) return '64K MP3';
    if (lowerName.includes('128kb') || lowerFormat.includes('128kbps')) return '128K MP3';
    if (lowerFormat.includes('vbr mp3') || lowerName.includes('_vbr')) return 'VBR MP3';
    if (lowerName.endsWith('.mp3')) return 'MP3';
    if (lowerName.endsWith('.ogg') || lowerFormat.includes('ogg')) return 'OGG';
    if (lowerName.endsWith('.flac')) return 'FLAC';
    if (lowerName.endsWith('.wav')) return 'WAV';
    if (lowerName.endsWith('.m4b')) return 'M4B';
    if (lowerName.endsWith('.m4a')) return 'M4A';
    return file.format || 'Audio';
  }
  if (file.category === 'DOCUMENTS') {
    if (lowerName.endsWith('.epub')) return 'EPUB';
    if (lowerName.endsWith('.pdf')) return 'PDF';
    if (lowerName.endsWith('.mobi')) return 'MOBI';
    if (lowerName.endsWith('.djvu')) return 'DjVu';
    if (lowerName.endsWith('.txt')) return 'Text';
    return file.format || 'Document';
  }
  if (file.category === 'VIDEO') {
    if (lowerName.includes('512kb')) return '512K MP4';
    if (lowerName.endsWith('.mp4')) return 'MP4';
    if (lowerName.endsWith('.webm')) return 'WebM';
    if (lowerName.endsWith('.ogv')) return 'OGV';
    if (lowerName.endsWith('.mkv')) return 'MKV';
    return file.format || 'Video';
  }
  if (file.category === 'IMAGES') {
    if (/\.jpe?g$/.test(lowerName)) return 'JPEG';
    if (lowerName.endsWith('.png')) return 'PNG';
    if (lowerName.endsWith('.webp')) return 'WebP';
    return file.format || 'Image';
  }
  return file.format || 'File';
}

export function groupArchiveFiles(identifier, rawFiles = []) {
  const enriched = rawFiles
    .filter((f) => f && f.name)
    .map((f) => {
      const category = detectFileCategory(f);
      return {
        ...f,
        category,
        size: Number(f.size || 0),
        height: Number(f.height || 0),
        width: Number(f.width || 0),
        durationSec: parseDurationSeconds(f.length),
        url: `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeURIComponent(f.name).replace(/%2F/g, '/')}`
      };
    });

  const cleaned = enriched.filter((f) => !isSystemJunkFile(f));
  const working = cleaned.length ? cleaned : enriched;
  const groupedMap = new Map();

  for (const file of working) {
    const stem = getCanonicalStem(file.name);
    const normKey = file.category === 'VIDEO'
      ? (normalizedComparisonKey(stem) || stem.toLowerCase())
      : stem.toLowerCase();
    const key = `${file.category}:${normKey}`;
    if (!groupedMap.has(key)) groupedMap.set(key, []);
    groupedMap.get(key).push(file);
  }

  // Secondary merge for VIDEO groups that share identical video content
  const mergedEntries = [];
  for (const [key, list] of groupedMap.entries()) {
    const isVideo = list[0]?.category === 'VIDEO';
    if (isVideo) {
      const match = mergedEntries.find(([, existing]) =>
        existing[0]?.category === 'VIDEO' && areSameVideoContent(existing, list)
      );
      if (match) {
        match[1].push(...list);
        continue;
      }
    }
    mergedEntries.push([key, list]);
  }

  return mergedEntries.map(([key, fileList], idx) => {
    const seenUrls = new Set();
    const sortedVariants = fileList
      .filter((f) => {
        if (seenUrls.has(f.url)) return false;
        seenUrls.add(f.url);
        return true;
      })
      .sort((a, b) => {
        const diff = getFormatScore(b) - getFormatScore(a);
        if (diff !== 0) return diff;
        if ((b.height || 0) !== (a.height || 0)) return (b.height || 0) - (a.height || 0);
        return (b.size || 0) - (a.size || 0);
      });

    const defaultFile = sortedVariants[0];
    const stem = getCanonicalStem(defaultFile.name);
    const rawTitle = (defaultFile.title && defaultFile.title !== defaultFile.name && !/\.(mp3|ogg|mp4)$/i.test(defaultFile.title))
      ? defaultFile.title.trim()
      : stem;

    return {
      id: key,
      stem,
      displayName: cleanTrackTitle(rawTitle, idx),
      category: defaultFile.category,
      defaultFile,
      variants: sortedVariants
    };
  });
}

// Capability probe for containers whose support varies by browser.
// Verified on this VM's Chrome (2026-12-19): x-matroska+h264 = "probably",
// quicktime = "" and ogg/theora = "" — so .mkv-only popular items (e.g.
// pmovie-20hin_20221006, ps-19trlr in the Explore cinema rail) CAN stream
// in Chrome and must get the full watch UI there, while .mov/.ogv-only
// items must fall back in Chrome but play in Safari/Firefox. Asking the
// browser is the only correct test; extension alone got both wrong.
const _canPlayCache = new Map();
function browserCanPlay(mime) {
  if (typeof document === 'undefined') return null; // node/tests: unknown
  if (!_canPlayCache.has(mime)) {
    let ok = false;
    try { ok = Boolean(document.createElement('video').canPlayType(mime)); } catch { ok = false; }
    _canPlayCache.set(mime, ok);
  }
  return _canPlayCache.get(mime);
}

export function isBrowserPlayableVideo(file) {
  const n = String(file.name || '').toLowerCase().split(/[?#]/)[0];
  const fmt = String(file.format || '').toLowerCase();
  // Universally streamable containers
  if (/\.(mp4|m4v|webm)$/.test(n)) return true;
  // Browser-dependent containers: playable only where the browser says so.
  // Unknown environment (node/tests) keeps the legacy .ogv/.mov verdict and
  // treats .mkv as unplayable, so server-side checks stay conservative.
  if (/\.mkv$/.test(n) || fmt.includes('matroska')) {
    return browserCanPlay('video/x-matroska; codecs="avc1.640028, mp4a.40.2"') === true;
  }
  if (/\.mov$/.test(n)) {
    const can = browserCanPlay('video/quicktime');
    return can === null ? true : can;
  }
  if (/\.(ogv|ogg)$/.test(n)) {
    const can = browserCanPlay('video/ogg; codecs="theora, vorbis"');
    return can === null ? true : can;
  }
  if (/\.(3gp|3g2)$/.test(n)) {
    const can = browserCanPlay('video/3gpp');
    return can === null ? false : can;
  }
  // h.264/MPEG4 derivatives sometimes carry odd names (e.g. "film.h264" or
  // no extension); playable unless the name is a known unstreamable
  // container (avi/wmv/flv/mpeg/divx/rm/vob/ts/swf).
  if (/h\.?264|mpeg4|512kb/.test(fmt)
    && !/\.(avi|wmv|asf|flv|f4v|mpeg|mpg|mp2|mpe|divx|rm|rmvb|vob|ts|mts|m2ts|swf)$/.test(n)) {
    return true;
  }
  return false;
}

export function isBrowserPlayableAudio(file) {
  const n = String(file.name || '').toLowerCase();
  return n.endsWith('.mp3') || n.endsWith('.ogg') || n.endsWith('.oga') || n.endsWith('.m4a') || n.endsWith('.m4b') || n.endsWith('.wav') || n.endsWith('.flac') || n.endsWith('.opus');
}
