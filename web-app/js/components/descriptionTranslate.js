/**
 * Auto-translated item description (book / watch / audio / image /
 * software / item details).
 *
 * When the UI language (i18n getLang()) is not English, the item
 * description is machine-translated into that language and shown
 * with an honest "Auto-translated" label plus an Original/Translation
 * toggle. The TITLE is never touched (SEO + recognition). If the
 * description is already in the UI language, or every translate
 * route fails, the original text simply stays — no error UI, no
 * blank space, no dead end (see services/translateService.js for
 * routes, limits and caching).
 *
 * Usage: the page renders its description <p> as today, then calls
 *   const cleanup = bindDescriptionTranslate(root, {
 *     selector: '#detail-about-text',
 *     identifier: item.identifier,
 *     text: item.description
 *   });
 * and invokes cleanup() from its route cleanup. Switching the UI
 * language while the page is open re-translates (or restores the
 * original for English) in place.
 *
 * Toggle/label strings live here, not in i18n.js, so this feature
 * does not collide with dictionary work there; they can move into
 * STRINGS later. Unknown languages fall back to English labels.
 */
import { getLang, onLangChange } from '../i18n.js?v=20261219o';
import { translateDescription, descriptionPlainText } from '../services/translateService.js?v=20261219o';

const LABELS = {
  en: { auto: 'Auto-translated', original: 'Show original', translation: 'Show translation', loading: 'Translating…' },
  bn: { auto: 'স্বয়ংক্রিয় অনুবাদ', original: 'Original দেখো', translation: 'অনুবাদ দেখো', loading: 'অনুবাদ হচ্ছে…' },
  hi: { auto: 'स्वचालित अनुवाद', original: 'मूल देखें', translation: 'अनुवाद देखें', loading: 'अनुवाद हो रहा है…' },
  ar: { auto: 'ترجمة تلقائية', original: 'عرض الأصلي', translation: 'عرض الترجمة', loading: 'جارٍ الترجمة…' },
  ur: { auto: 'خودکار ترجمہ', original: 'اصل دیکھیں', translation: 'ترجمہ دیکھیں', loading: 'ترجمہ ہو رہا ہے…' },
  es: { auto: 'Traducción automática', original: 'Ver original', translation: 'Ver traducción', loading: 'Traduciendo…' },
  fr: { auto: 'Traduction automatique', original: 'Voir l’original', translation: 'Voir la traduction', loading: 'Traduction…' },
  de: { auto: 'Automatisch übersetzt', original: 'Original anzeigen', translation: 'Übersetzung anzeigen', loading: 'Übersetze…' },
  pt: { auto: 'Tradução automática', original: 'Ver original', translation: 'Ver tradução', loading: 'Traduzindo…' },
  it: { auto: 'Traduzione automatica', original: 'Mostra originale', translation: 'Mostra traduzione', loading: 'Traduzione…' },
  id: { auto: 'Terjemahan otomatis', original: 'Lihat asli', translation: 'Lihat terjemahan', loading: 'Menerjemahkan…' },
  tr: { auto: 'Otomatik çeviri', original: 'Orijinali göster', translation: 'Çeviriyi göster', loading: 'Çevriliyor…' },
  ru: { auto: 'Автоперевод', original: 'Показать оригинал', translation: 'Показать перевод', loading: 'Перевод…' },
  ta: { auto: 'தானியங்கு மொழிபெயர்ப்பு', original: 'மூலத்தைக் காண்க', translation: 'மொழிபெயர்ப்பைக் காண்க', loading: 'மொழிபெயர்க்கிறது…' },
  te: { auto: 'స్వయంచాలక అనువాదం', original: 'అసలు చూడండి', translation: 'అనువాదం చూడండి', loading: 'అనువదిస్తోంది…' },
  mr: { auto: 'स्वयं अनुवाद', original: 'मूळ पहा', translation: 'अनुवाद पहा', loading: 'अनुवाद होत आहे…' },
  gu: { auto: 'સ્વચાલિત અનુવાદ', original: 'મૂળ જુઓ', translation: 'અનુવાદ જુઓ', loading: 'અનુવાદ થઈ રહ્યો છે…' },
  pa: { auto: 'ਆਟੋਮੈਟਿਕ ਅਨੁਵਾਦ', original: 'ਅਸਲ ਵੇਖੋ', translation: 'ਅਨੁਵਾਦ ਵੇਖੋ', loading: 'ਅਨੁਵਾਦ ਹੋ ਰਿਹਾ ਹੈ…' },
  kn: { auto: 'ಸ್ವಯಂಚಾಲಿತ ಅನುವಾದ', original: 'ಮೂಲ ನೋಡಿ', translation: 'ಅನುವಾದ ನೋಡಿ', loading: 'ಅನುವಾದಿಸಲಾಗುತ್ತಿದೆ…' },
  ml: { auto: 'യാന്ത്രിക വിവർത്തനം', original: 'യഥാർത്ഥം കാണുക', translation: 'വിവർത്തനം കാണുക', loading: 'വിവർത്തനം ചെയ്യുന്നു…' },
  ja: { auto: '自動翻訳', original: '原文を表示', translation: '翻訳を表示', loading: '翻訳中…' },
  ko: { auto: '자동 번역', original: '원문 보기', translation: '번역 보기', loading: '번역 중…' },
  zh: { auto: '自动翻译', original: '查看原文', translation: '查看译文', loading: '翻译中…' }
};
const labelsFor = (lang) => LABELS[lang] || LABELS.en;

const GLOBE_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>';

function ensureStyles() {
  if (typeof document === 'undefined' || document.getElementById('lv-desc-tr-styles')) return;
  const style = document.createElement('style');
  style.id = 'lv-desc-tr-styles';
  style.textContent = `
    .lv-desc-tr{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin-top:10px;font-size:0.78rem;color:var(--text-muted)}
    .lv-desc-tr[hidden]{display:none!important}
    .lv-desc-tr-label{display:inline-flex;align-items:center;gap:5px;font-weight:600}
    .lv-desc-tr-label svg{color:var(--brand-gold);flex-shrink:0}
    .lv-desc-tr-toggle{color:var(--brand-gold);font-weight:700;font-size:0.78rem;padding:4px 2px;min-height:32px;cursor:pointer;background:none;border:0}
    .lv-desc-tr-toggle:hover,.lv-desc-tr-toggle:focus-visible{text-decoration:underline;outline:none}
    .lv-desc-tr-spin{width:12px;height:12px;border-radius:50%;border:2px solid var(--card-border);border-top-color:var(--brand-gold);animation:lv-desc-tr-rot .8s linear infinite;flex-shrink:0}
    @keyframes lv-desc-tr-rot{to{transform:rotate(360deg)}}
    @media (prefers-reduced-motion:reduce){.lv-desc-tr-spin{animation:none}}`;
  document.head.appendChild(style);
}

/**
 * Bind auto-translation to an already-rendered description element.
 * Returns a cleanup function (unsubscribes the language listener).
 * Safe no-op when the element or a real description is missing.
 */
export function bindDescriptionTranslate(root, { selector, identifier = '', text = '' } = {}) {
  const el = selector ? root?.querySelector(selector) : null;
  const original = descriptionPlainText(text);
  if (!el || original.length < 20) return () => {};
  ensureStyles();

  const controls = document.createElement('div');
  controls.className = 'lv-desc-tr';
  controls.hidden = true;
  controls.innerHTML = `
    <span class="lv-desc-tr-label"></span>
    <button type="button" class="lv-desc-tr-toggle" hidden></button>`;
  el.insertAdjacentElement('afterend', controls);
  const labelEl = controls.querySelector('.lv-desc-tr-label');
  const toggleBtn = controls.querySelector('.lv-desc-tr-toggle');

  let disposed = false;
  let requestSeq = 0;
  let translatedText = null;
  let showingTranslated = false;
  let touched = false; // English UI stays byte-identical until we act
  let currentLang = getLang();

  const showOriginal = () => {
    showingTranslated = false;
    if (!touched) return;
    el.textContent = original;
    el.removeAttribute('lang');
    el.setAttribute('dir', 'auto');
  };
  const showTranslated = () => {
    if (!translatedText) return;
    showingTranslated = true;
    el.textContent = translatedText;
    el.setAttribute('lang', currentLang);
    el.setAttribute('dir', 'auto');
  };
  const renderControls = (state) => {
    const labels = labelsFor(currentLang);
    if (state === 'hidden') { controls.hidden = true; return; }
    controls.hidden = false;
    if (state === 'loading') {
      labelEl.innerHTML = `<span class="lv-desc-tr-spin" aria-hidden="true"></span>${labels.loading}`;
      toggleBtn.hidden = true;
      return;
    }
    labelEl.innerHTML = `${GLOBE_SVG}${labels.auto}`;
    toggleBtn.hidden = false;
    toggleBtn.textContent = showingTranslated ? labels.original : labels.translation;
    toggleBtn.setAttribute('aria-pressed', String(showingTranslated));
  };

  toggleBtn.addEventListener('click', () => {
    if (showingTranslated) showOriginal();
    else showTranslated();
    renderControls('ready');
  });

  const run = async () => {
    const seq = ++requestSeq;
    currentLang = getLang();
    translatedText = null;
    if (!currentLang || currentLang === 'en') {
      showOriginal();
      renderControls('hidden');
      return;
    }
    // Original stays readable while the translation loads.
    touched = true;
    showOriginal();
    renderControls('loading');
    const result = await translateDescription(original, currentLang, { identifier });
    if (disposed || seq !== requestSeq || !el.isConnected) return;
    if (result.status === 'translated') {
      translatedText = result.text;
      showTranslated();
      renderControls('ready');
    } else {
      // Already in the UI language, or every route failed:
      // original text, no controls, no error — never a dead end.
      showOriginal();
      renderControls('hidden');
    }
  };

  const unsubscribe = onLangChange(() => {
    if (disposed || !el.isConnected) { unsubscribe(); return; }
    run();
  });
  run();

  return () => {
    disposed = true;
    requestSeq += 1;
    unsubscribe();
  };
}
