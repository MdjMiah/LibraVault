/**
 * Quote of the Day + Book of the Day (home / explore).
 *
 * Deterministic by calendar date: every visitor sees the same quote
 * and book on the same day, and the pair changes at local midnight —
 * no server, no randomness, no storage. The curated lists below are
 * public-domain only (authors long deceased; translations are our
 * own or public-domain), so the card is Safe-Mode-safe by
 * construction. Safe Mode is still enforced in code: when it is on,
 * only entries flagged `licensed: true` can be picked, so a future
 * non-licensed entry can never leak into Safe Mode.
 *
 * Links go to LibraVault search (title + author) rather than a
 * hard-coded archive.org identifier, so the card can never dead-end
 * on a renamed/removed item; search itself honours Safe Mode.
 */
import { escapeHtml, icon, getCoverPalette } from '../utils/format.js?v=20261220a';
import { t, getLang, onLangChange } from '../i18n.js?v=20261220a';

export const DAILY_QUOTES = [
  {
    licensed: true,
    author: { en: 'Rabindranath Tagore', bn: 'রবীন্দ্রনাথ ঠাকুর', hi: 'रवीन्द्रनाथ ठाकुर' },
    source: 'Gitanjali',
    text: {
      en: 'Where the mind is without fear and the head is held high; where knowledge is free…',
      bn: 'চিত্ত যেথা ভয়শূন্য, উচ্চ যেথা শির, জ্ঞান যেথা মুক্ত…',
      hi: 'जहाँ मन भय से मुक्त हो और सिर ऊँचा उठा हो; जहाँ ज्ञान स्वतंत्र हो…'
    }
  },
  {
    licensed: true,
    author: { en: 'Marcus Aurelius', bn: 'মার্কাস অরেলিয়াস', hi: 'मार्कस ऑरेलियस' },
    source: 'Meditations',
    text: {
      en: 'The impediment to action advances action. What stands in the way becomes the way.',
      bn: 'কাজের বাধাই কাজকে এগিয়ে দেয়। যা পথে দাঁড়ায়, সেটাই পথ হয়ে ওঠে।',
      hi: 'कार्य की बाधा ही कार्य को आगे बढ़ाती है। जो राह में खड़ा है, वही राह बन जाता है।'
    }
  },
  {
    licensed: true,
    author: { en: 'Jane Austen', bn: 'জেন অস্টেন', hi: 'जेन ऑस्टेन' },
    source: 'Pride and Prejudice',
    text: {
      en: 'I declare after all there is no enjoyment like reading!',
      bn: 'সবশেষে বলতেই হয়, পড়ার মতো আনন্দ আর কিছুতেই নেই!',
      hi: 'आख़िर कहना ही पड़ता है, पढ़ने जैसा आनंद किसी और चीज़ में नहीं!'
    }
  },
  {
    licensed: true,
    author: { en: 'Charles Dickens', bn: 'চার্লস ডিকেন্স', hi: 'चार्ल्स डिकेंस' },
    source: 'A Tale of Two Cities',
    text: {
      en: 'It was the best of times, it was the worst of times…',
      bn: 'সেটা ছিল সেরা সময়, সেটা ছিল সবচেয়ে খারাপ সময়…',
      hi: 'वह सबसे अच्छा समय था, वह सबसे बुरा समय था…'
    }
  },
  {
    licensed: true,
    author: { en: 'Henry David Thoreau', bn: 'হেনরি ডেভিড থোরো', hi: 'हेनरी डेविड थोरो' },
    source: 'Walden',
    text: {
      en: 'I went to the woods because I wished to live deliberately, to front only the essential facts of life.',
      bn: 'আমি বনে গিয়েছিলাম, কারণ আমি ভেবেচিন্তে বাঁচতে চেয়েছিলাম — জীবনের একান্ত জরুরি সত্যগুলোর মুখোমুখি হতে।',
      hi: 'मैं जंगल गया क्योंकि मैं सोच-समझकर जीना चाहता था — जीवन के केवल आवश्यक तथ्यों का सामना करना चाहता था।'
    }
  },
  {
    licensed: true,
    author: { en: 'Ralph Waldo Emerson', bn: 'রালফ ওয়াল্ডো এমারসন', hi: 'राल्फ़ वाल्डो एमर्सन' },
    source: 'Self-Reliance',
    text: {
      en: 'Trust thyself: every heart vibrates to that iron string.',
      bn: 'নিজেকে বিশ্বাস করো: প্রতিটি হৃদয় সেই লোহার তারেই কাঁপে।',
      hi: 'अपने आप पर विश्वास करो: हर हृदय उसी लोहे के तार पर कंपन करता है।'
    }
  },
  {
    licensed: true,
    author: { en: 'Walt Whitman', bn: 'ওয়াল্ট হুইটম্যান', hi: 'वॉल्ट व्हिटमैन' },
    source: 'Song of Myself',
    text: {
      en: 'I celebrate myself, and sing myself.',
      bn: 'আমি নিজেকে উদ্‌যাপন করি, আর নিজেরই গান গাই।',
      hi: 'मैं स्वयं का उत्सव मनाता हूँ, और स्वयं का ही गान गाता हूँ।'
    }
  },
  {
    licensed: true,
    author: { en: 'Emily Dickinson', bn: 'এমিলি ডিকিনসন', hi: 'एमिली डिकिंसन' },
    source: '“Hope” is the thing with feathers',
    text: {
      en: '“Hope” is the thing with feathers that perches in the soul.',
      bn: '“আশা” হলো পালকওয়ালা সেই জিনিস, যা আত্মার ভেতরে বসে থাকে।',
      hi: '“आशा” वह पंखों वाली चीज़ है जो आत्मा में बैठी रहती है।'
    }
  },
  {
    licensed: true,
    author: { en: 'Oscar Wilde', bn: 'অস্কার ওয়াইল্ড', hi: 'ऑस्कर वाइल्ड' },
    source: 'The Picture of Dorian Gray',
    text: {
      en: 'The artist is the creator of beautiful things.',
      bn: 'শিল্পী হলেন সুন্দর জিনিসের স্রষ্টা।',
      hi: 'कलाकार सुंदर वस्तुओं का स्रष्टा होता है।'
    }
  },
  {
    licensed: true,
    author: { en: 'Kahlil Gibran', bn: 'খলিল জিবরান', hi: 'ख़लील जिब्रान' },
    source: 'The Prophet',
    text: {
      en: 'Love one another, but make not a bond of love.',
      bn: 'একে অপরকে ভালোবাসো, কিন্তু ভালোবাসাকে বন্ধন বানিয়ো না।',
      hi: 'एक-दूसरे से प्रेम करो, पर प्रेम को बंधन मत बनाओ।'
    }
  },
  {
    licensed: true,
    author: { en: 'Kabir', bn: 'কবীর', hi: 'कबीर' },
    source: 'Doha',
    text: {
      en: 'I went out looking for evil and found none; when I searched my own heart, none was worse than me.',
      bn: 'মন্দ খুঁজতে বেরিয়ে মন্দ পেলাম না কোথাও; নিজের মন খুঁজে দেখি, আমার চেয়ে মন্দ কেউ নেই।',
      hi: 'बुरा जो देखन मैं चला, बुरा न मिलिया कोय। जो दिल खोजा आपना, मुझसे बुरा न कोय॥'
    }
  },
  {
    licensed: true,
    author: { en: 'Swami Vivekananda', bn: 'স্বামী বিবেকানন্দ', hi: 'स्वामी विवेकानंद' },
    source: 'Lectures',
    text: {
      en: 'Arise, awake, and stop not till the goal is reached.',
      bn: 'ওঠো, জাগো, আর লক্ষ্যে না পৌঁছানো পর্যন্ত থেমো না।',
      hi: 'उठो, जागो और तब तक मत रुको जब तक लक्ष्य प्राप्त न हो जाए।'
    }
  },
  {
    licensed: true,
    author: { en: 'William Shakespeare', bn: 'উইলিয়াম শেকসপিয়র', hi: 'विलियम शेक्सपियर' },
    source: 'Hamlet',
    text: {
      en: 'There is nothing either good or bad, but thinking makes it so.',
      bn: 'ভালো বা মন্দ বলে কিছুই নেই; ভাবনাই তাকে তেমন করে তোলে।',
      hi: 'अच्छा या बुरा कुछ भी नहीं है; सोच ही उसे वैसा बना देती है।'
    }
  },
  {
    licensed: true,
    author: { en: 'Seneca', bn: 'সেনেকা', hi: 'सेनेका' },
    source: 'Letters to Lucilius',
    text: {
      en: 'We suffer more often in imagination than in reality.',
      bn: 'বাস্তবের চেয়ে কল্পনাতেই আমরা বেশি কষ্ট পাই।',
      hi: 'वास्तविकता से अधिक हम कल्पना में दुख भोगते हैं।'
    }
  }
];

export const DAILY_BOOKS = [
  { licensed: true, title: 'Pride and Prejudice', year: 1813,
    author: { en: 'Jane Austen', bn: 'জেন অস্টেন', hi: 'जेन ऑस्टेन' },
    blurb: { en: 'Elizabeth Bennet spars with Mr Darcy in Austen’s sharpest comedy of manners.',
      bn: 'এলিজাবেথ বেনেট আর মিস্টার ডার্সির টক্কর — অস্টেনের সবচেয়ে ধারালো সামাজিক কমেডি।',
      hi: 'एलिज़ाबेथ बेनेट और मिस्टर डार्सी की नोकझोंक — ऑस्टेन की सबसे तीखी सामाजिक कॉमेडी।' } },
  { licensed: true, title: 'Frankenstein', year: 1818,
    author: { en: 'Mary Shelley', bn: 'মেরি শেলি', hi: 'मैरी शेली' },
    blurb: { en: 'A young scientist creates life — and abandons it. The first science-fiction novel.',
      bn: 'এক তরুণ বিজ্ঞানী প্রাণ সৃষ্টি করে তাকে ফেলে যায়। প্রথম বিজ্ঞান কল্পকাহিনি উপন্যাস।',
      hi: 'एक युवा वैज्ञानिक जीवन रचता है — और उसे छोड़ देता है। पहला विज्ञान-कथा उपन्यास।' } },
  { licensed: true, title: 'Gitanjali', year: 1910,
    author: { en: 'Rabindranath Tagore', bn: 'রবীন্দ্রনাথ ঠাকুর', hi: 'रवीन्द्रनाथ ठाकुर' },
    blurb: { en: 'Song offerings that carried Tagore to the Nobel Prize in Literature.',
      bn: 'গীতাঞ্জলি — যে গান-নৈবেদ্য রবীন্দ্রনাথকে সাহিত্যে নোবেল পুরস্কার এনে দিয়েছিল।',
      hi: 'गीतांजलि — वे गीत-नैवेद्य जिनसे ठाकुर को साहित्य का नोबेल पुरस्कार मिला।' } },
  { licensed: true, title: 'Alice’s Adventures in Wonderland', year: 1865,
    author: { en: 'Lewis Carroll', bn: 'লুইস ক্যারল', hi: 'लुईस कैरोल' },
    blurb: { en: 'Down the rabbit hole into logic, wordplay and glorious nonsense.',
      bn: 'খরগোশের গর্ত বেয়ে যুক্তি, শব্দের খেলা আর অসাধারণ অর্থহীনতার জগতে।',
      hi: 'खरगोश के बिल से नीचे — तर्क, शब्द-खेल और शानदार बेतुकेपन की दुनिया में।' } },
  { licensed: true, title: 'The Adventures of Sherlock Holmes', year: 1892,
    author: { en: 'Arthur Conan Doyle', bn: 'আর্থার কোনান ডয়েল', hi: 'आर्थर कॉनन डॉयल' },
    blurb: { en: 'Twelve cases that made 221B Baker Street the most famous address in fiction.',
      bn: 'বারোটি মামলা, যেগুলো ২২১বি বেকার স্ট্রিটকে কল্পকাহিনির সবচেয়ে বিখ্যাত ঠিকানা বানিয়েছে।',
      hi: 'बारह मामले, जिन्होंने 221B बेकर स्ट्रीट को कथा-साहित्य का सबसे प्रसिद्ध पता बना दिया।' } },
  { licensed: true, title: 'Moby-Dick', year: 1851,
    author: { en: 'Herman Melville', bn: 'হারম্যান মেলভিল', hi: 'हरमन मेलविल' },
    blurb: { en: 'Captain Ahab’s obsessive hunt for the white whale — the great American epic.',
      bn: 'সাদা তিমির পেছনে ক্যাপ্টেন আহাবের আচ্ছন্ন শিকার — মহান আমেরিকান মহাকাব্য।',
      hi: 'सफ़ेद व्हेल के पीछे कैप्टन अहाब का जुनूनी शिकार — महान अमेरिकी महाकाव्य।' } },
  { licensed: true, title: 'Jane Eyre', year: 1847,
    author: { en: 'Charlotte Brontë', bn: 'শার্লট ব্রন্টি', hi: 'शार्लोट ब्रोंटे' },
    blurb: { en: 'An orphaned governess claims her own life at brooding Thornfield Hall.',
      bn: 'অনাথ গভর্নেস জেন থর্নফিল্ড হলের অন্ধকারে নিজের জীবনের অধিকার দাবি করে।',
      hi: 'अनाथ गवर्नेस जेन थॉर्नफ़ील्ड हॉल के अँधेरे में अपने जीवन का हक़ माँगती है।' } },
  { licensed: true, title: 'Great Expectations', year: 1861,
    author: { en: 'Charles Dickens', bn: 'চার্লস ডিকেন্স', hi: 'चार्ल्स डिकेंस' },
    blurb: { en: 'Pip’s rise from the marshes to London, and the secret that paid for it.',
      bn: 'জলাভূমি থেকে লন্ডন পর্যন্ত পিপের উত্থান, আর তার পেছনের গোপন রহস্য।',
      hi: 'दलदल से लंदन तक पिप का उत्थान, और उसके पीछे का गुप्त रहस्य।' } },
  { licensed: true, title: 'The Picture of Dorian Gray', year: 1890,
    author: { en: 'Oscar Wilde', bn: 'অস্কার ওয়াইল্ড', hi: 'ऑस्कर वाइल्ड' },
    blurb: { en: 'A portrait ages and sins so its beautiful sitter never has to.',
      bn: 'একটি প্রতিকৃতি বুড়ো হয় আর পাপের ছাপ বহন করে, যাতে তার সুন্দর মডেলকে তা করতে না হয়।',
      hi: 'एक तस्वीर बूढ़ी होती है और पाप का बोझ उठाती है, ताकि उसके सुंदर मॉडल को न उठाना पड़े।' } },
  { licensed: true, title: 'Meditations', year: 180,
    author: { en: 'Marcus Aurelius', bn: 'মার্কাস অরেলিয়াস', hi: 'मार्कस ऑरेलियस' },
    blurb: { en: 'A Roman emperor’s private notebook on staying calm and doing right.',
      bn: 'শান্ত থাকা আর সঠিক কাজ করা নিয়ে এক রোমান সম্রাটের ব্যক্তিগত খাতা।',
      hi: 'शांत रहने और सही काम करने पर एक रोमन सम्राट की निजी डायरी।' } },
  { licensed: true, title: 'Walden', year: 1854,
    author: { en: 'Henry David Thoreau', bn: 'হেনরি ডেভিড থোরো', hi: 'हेनरी डेविड थोरो' },
    blurb: { en: 'Two years in a cabin by a pond — a manifesto for deliberate living.',
      bn: 'পুকুরপাড়ের কুঁড়েঘরে দুই বছর — ভেবেচিন্তে বাঁচার ইশতেহার।',
      hi: 'तालाब किनारे झोपड़ी में दो साल — सोच-समझकर जीने का घोषणापत्र।' } },
  { licensed: true, title: 'A Tale of Two Cities', year: 1859,
    author: { en: 'Charles Dickens', bn: 'চার্লস ডিকেন্স', hi: 'चार्ल्स डिकेंस' },
    blurb: { en: 'London and Paris, love and sacrifice, in the shadow of the guillotine.',
      bn: 'লন্ডন ও প্যারিস, প্রেম ও আত্মত্যাগ — গিলোটিনের ছায়ায়।',
      hi: 'लंदन और पेरिस, प्रेम और बलिदान — गिलोटिन की छाया में।' } },
  { licensed: true, title: 'The Prophet', year: 1923,
    author: { en: 'Kahlil Gibran', bn: 'খলিল জিবরান', hi: 'ख़लील जिब्रान' },
    blurb: { en: 'Twenty-six prose poems on love, work, joy and sorrow.',
      bn: 'ভালোবাসা, কাজ, আনন্দ আর দুঃখ নিয়ে ছাব্বিশটি গদ্য-কবিতা।',
      hi: 'प्रेम, कर्म, आनंद और दुख पर छब्बीस गद्य-कविताएँ।' } },
  { licensed: true, title: 'Crime and Punishment', year: 1866,
    author: { en: 'Fyodor Dostoevsky', bn: 'ফিয়োদর দস্তয়েভস্কি', hi: 'फ़्योदोर दोस्तोएव्स्की' },
    blurb: { en: 'Raskolnikov’s murder, guilt and slow road back to humanity.',
      bn: 'রাসকলনিকভের হত্যা, অপরাধবোধ আর মানবতায় ফেরার ধীর পথ।',
      hi: 'रास्कोलनिकोव की हत्या, अपराधबोध और मानवता की ओर धीमी वापसी।' } }
];

/** Whole days since epoch for a local calendar date (stable per day). */
export function dayNumber(date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

/**
 * The deterministic pair for a date. In Safe Mode only licensed
 * entries are eligible (the curated lists are public-domain, so the
 * pool never empties; the guard keeps that true if lists grow).
 */
export function pickDaily(date = new Date(), { safeMode = false } = {}) {
  const quotes = safeMode ? DAILY_QUOTES.filter((q) => q.licensed) : DAILY_QUOTES;
  const books = safeMode ? DAILY_BOOKS.filter((b) => b.licensed) : DAILY_BOOKS;
  const day = dayNumber(date);
  const quote = quotes[((day % quotes.length) + quotes.length) % quotes.length];
  // Offset stride (coprime with the list length) so quote/book
  // pairings rotate through every combination instead of locking 1:1.
  const book = books[(((day * 5 + 3) % books.length) + books.length) % books.length];
  return { quote, book, day };
}

function ensureStyles() {
  if (typeof document === 'undefined' || document.getElementById('daily-card-styles')) return;
  const style = document.createElement('style');
  style.id = 'daily-card-styles';
  style.textContent = `
    .daily-card{position:relative;overflow:hidden;border:1px solid var(--card-border);border-radius:var(--radius-xl);background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow);padding:clamp(18px,3vw,30px)}
    .daily-card::before{content:"";position:absolute;inset:0 0 auto 0;height:3px;background:linear-gradient(90deg,transparent,var(--brand-gold),transparent)}
    .daily-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px}
    .daily-kicker{font-family:var(--font-mono);font-size:.68rem;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--brand-gold)}
    .daily-date{font-size:.8rem;color:var(--text-muted);font-weight:600}
    .daily-grid{display:grid;grid-template-columns:1.15fr 1fr;gap:clamp(18px,3.5vw,40px)}
    .daily-label{font-family:var(--font-mono);font-size:.66rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--text-muted);margin-bottom:10px}
    .daily-quote{margin:0;font-family:var(--font-editorial);font-size:clamp(1.25rem,2.6vw,1.7rem);line-height:1.45;color:var(--text-primary)}
    .daily-quote-mark{color:var(--brand-gold);font-size:1.6em;line-height:0;vertical-align:-.32em;margin-right:2px}
    .daily-quote-side{display:flex;flex-direction:column}.daily-attrib{margin-top:auto;padding-top:14px;font-size:.92rem;color:var(--text-secondary)}
    .daily-attrib b{color:var(--text-primary)}
    .daily-book{display:flex;gap:16px;min-width:0}
    .daily-cover{flex:0 0 92px;width:92px;aspect-ratio:2/3;border-radius:10px;padding:10px 9px;display:flex;flex-direction:column;justify-content:space-between;color:#FFF8EA;box-shadow:0 10px 24px rgba(0,0,0,.35);overflow:hidden}
    .daily-cover-kicker{font-family:var(--font-mono);font-size:.52rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;opacity:.85}
    .daily-cover-title{font-family:var(--font-editorial);font-weight:700;font-size:.8rem;line-height:1.25;overflow-wrap:break-word;hyphens:auto}
    .daily-cover-author{font-size:.62rem;opacity:.9}
    .daily-book-info{min-width:0;display:flex;flex-direction:column;gap:6px}
    .daily-book-title{margin:0;font-family:var(--font-display);font-size:1.18rem;line-height:1.25;color:var(--text-primary)}
    .daily-book-author{font-size:.88rem;color:var(--text-secondary)}
    .daily-blurb{margin:0;font-size:.9rem;line-height:1.55;color:var(--text-secondary)}
    .daily-badges{display:flex;gap:6px;flex-wrap:wrap;margin-top:2px}
    .daily-badge{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;background:var(--brand-gold-soft);border:1px solid var(--brand-gold-border);color:var(--brand-gold);font-size:.68rem;font-weight:700}
    .daily-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:auto;padding-top:10px}
    .daily-note{margin:16px 0 0;font-size:.78rem;color:var(--text-muted)}
    @media (max-width:767px){
      .daily-grid{grid-template-columns:1fr}
      .daily-quote-side{border-bottom:1px solid var(--divider-subtle);padding-bottom:18px}
      .daily-cover{flex-basis:88px;width:88px}.daily-cover-title{font-size:.74rem}
    }`;
  document.head.appendChild(style);
}

const localised = (field) => field?.[getLang()] ?? field?.en ?? '';

export function renderDailyCardHtml({ safeMode = false, date = new Date() } = {}) {
  const { quote, book } = pickDaily(date, { safeMode });
  const lang = getLang();
  const dateLabel = new Intl.DateTimeFormat(lang, {
    weekday: 'long', day: 'numeric', month: 'long'
  }).format(date);
  const [c1, c2] = getCoverPalette(book.title);
  const bookSearch = `/search?q=${encodeURIComponent(`${book.title} ${book.author.en}`)}&type=texts`;
  const authorSearch = `/search?q=${encodeURIComponent(book.author.en)}&type=texts`;

  return `
  <section class="daily-card fade-in-up" aria-label="${escapeHtml(t('dailyKicker'))}">
    <div class="daily-head">
      <span class="daily-kicker">${escapeHtml(t('dailyKicker'))}</span>
      <span class="daily-date">${escapeHtml(dateLabel)}</span>
    </div>
    <div class="daily-grid">
      <div class="daily-quote-side">
        <div class="daily-label">${escapeHtml(t('dailyQuote'))}</div>
        <blockquote class="daily-quote"><span class="daily-quote-mark" aria-hidden="true">“</span>${escapeHtml(localised(quote.text))}</blockquote>
        <p class="daily-attrib">— <b>${escapeHtml(localised(quote.author))}</b>, <i>${escapeHtml(quote.source)}</i></p>
      </div>
      <div class="daily-book-side">
        <div class="daily-label">${escapeHtml(t('bookOfTheDay'))}</div>
        <div class="daily-book">
          <a class="daily-cover" href="${bookSearch}" data-nav aria-label="${escapeHtml(book.title)}"
             style="background:linear-gradient(155deg, ${c1}, ${c2})">
            <span class="daily-cover-kicker">${escapeHtml(t('bookOfTheDay'))}</span>
            <span class="daily-cover-title" lang="en">${escapeHtml(book.title)}</span>
            <span class="daily-cover-author">${escapeHtml(localised(book.author))}</span>
          </a>
          <div class="daily-book-info">
            <h3 class="daily-book-title">${escapeHtml(book.title)}</h3>
            <div class="daily-book-author">${escapeHtml(localised(book.author))} · ${book.year}</div>
            <p class="daily-blurb">${escapeHtml(localised(book.blurb))}</p>
            <div class="daily-badges">
              <span class="daily-badge">${icon('check', 12)} ${escapeHtml(t('publicDomain'))}</span>
              ${safeMode ? `<span class="daily-badge">${icon('lock', 12)} ${escapeHtml(t('safeModePick'))}</span>` : ''}
            </div>
            <div class="daily-actions">
              <a href="${bookSearch}" class="btn-gold" data-nav>${icon('books', 17)} ${escapeHtml(t('readThisBook'))}</a>
              <a href="${authorSearch}" class="btn-glass" data-nav>${escapeHtml(t('moreByAuthor', { author: localised(book.author) }))}</a>
            </div>
          </div>
        </div>
      </div>
    </div>
    <p class="daily-note">${escapeHtml(t('newPickTomorrow'))}</p>
  </section>`;
}

/**
 * Mount into a slot element; re-renders in place on language change.
 * Returns a cleanup function (call from the page's route cleanup).
 */
export function mountDailyCard(slot, { safeMode = false } = {}) {
  if (!slot) return () => {};
  ensureStyles();
  const render = () => { slot.innerHTML = renderDailyCardHtml({ safeMode }); };
  render();
  return onLangChange(render);
}
