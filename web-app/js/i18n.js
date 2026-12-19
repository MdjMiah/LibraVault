/**
 * LibraVault UI internationalisation — 23 languages.
 *
 * Scope (deliberate): the main UI chrome only — sidebar, mobile drawer,
 * topbar, user menu, footer headings/links, home/explore section
 * headings, the daily quote/book card and common buttons. Page bodies
 * (admin, static pages, item details, reader/player controls, blog,
 * products…) are NOT machine-translated; they stay English until a
 * human translation pass covers them. Every language carries the same
 * 147 shell keys (a completeness check enforces identical key sets).
 * Adding a string = add the key to en/bn/hi below AND to every
 * js/i18n-strings/<code>.js (team/i18n-strings-gen.py regenerates
 * those), then call t('key') at the render site.
 *
 * EN/BN/HI dictionaries ship inline; the other 20 lazy-load from
 * js/i18n-strings/<code>.js only when chosen, so first paint never
 * pays for languages nobody picked. setLang() therefore switches
 * synchronously for en/bn/hi (and any already-loaded language) and
 * right after the dictionary arrives for the rest — the shell
 * re-renders in place either way (app.js listens for onLangChange /
 * the 'libravault-lang' event), no page reload. If a dictionary
 * cannot load (offline first pick), the current language stays.
 *
 * Arabic and Urdu are RTL: applyDocumentLang() sets dir="rtl" on
 * <html> and the injected stylesheet mirrors the shell (sidebar,
 * drawer, topbar search, user menu, dashboard shell, mini player).
 * The LibraVault wordmark, version and numerals stay LTR-isolated.
 * Script fonts (Noto Arabic/Nastaliq/Tamil/…) load on demand from
 * Google Fonts; offline they fall back to system fonts.
 *
 * Language choice persists in localStorage ('libravault_lang').
 * First visit: stored choice > browser language > English.
 * Unknown keys fall back to English, then to the key itself, so a
 * missing translation can never blank out the UI.
 */

export const LANG_STORAGE_KEY = 'libravault_lang';

/** label = the language's own name; english = its English name. */
export const LANGS = [
  { code: 'en', label: 'English', english: 'English', short: 'EN' },
  { code: 'bn', label: 'বাংলা', english: 'Bengali', short: 'বাং' },
  { code: 'hi', label: 'हिन्दी', english: 'Hindi', short: 'हिं' },
  { code: 'ar', label: 'العربية', english: 'Arabic', short: 'ع', dir: 'rtl' },
  { code: 'ur', label: 'اردو', english: 'Urdu', short: 'اردو', dir: 'rtl' },
  { code: 'es', label: 'Español', english: 'Spanish', short: 'ES' },
  { code: 'fr', label: 'Français', english: 'French', short: 'FR' },
  { code: 'de', label: 'Deutsch', english: 'German', short: 'DE' },
  { code: 'pt', label: 'Português', english: 'Portuguese', short: 'PT' },
  { code: 'it', label: 'Italiano', english: 'Italian', short: 'IT' },
  { code: 'id', label: 'Bahasa Indonesia', english: 'Indonesian', short: 'ID' },
  { code: 'tr', label: 'Türkçe', english: 'Turkish', short: 'TR' },
  { code: 'ru', label: 'Русский', english: 'Russian', short: 'RU' },
  { code: 'ta', label: 'தமிழ்', english: 'Tamil', short: 'த' },
  { code: 'te', label: 'తెలుగు', english: 'Telugu', short: 'తె' },
  { code: 'mr', label: 'मराठी', english: 'Marathi', short: 'मरा' },
  { code: 'gu', label: 'ગુજરાતી', english: 'Gujarati', short: 'ગુ' },
  { code: 'pa', label: 'ਪੰਜਾਬੀ', english: 'Punjabi', short: 'ਪੰ' },
  { code: 'kn', label: 'ಕನ್ನಡ', english: 'Kannada', short: 'ಕ' },
  { code: 'ml', label: 'മലയാളം', english: 'Malayalam', short: 'മ' },
  { code: 'ja', label: '日本語', english: 'Japanese', short: '日' },
  { code: 'ko', label: '한국어', english: 'Korean', short: '한' },
  { code: 'zh', label: '中文', english: 'Chinese', short: '中' }
];

const isLang = (code) => LANGS.some((l) => l.code === code);

export const STRINGS = {
  en: {
    skipToContent: 'Skip to content',
    explore: 'Explore',
    books: 'Books',
    audio: 'Audio',
    video: 'Video',
    images: 'Images',
    software: 'Software',
    bengaliCollection: 'Bengali Collection',
    myLibrary: 'My Library',
    studioTools: 'Studio Tools',
    settings: 'Settings',
    adminDashboard: 'Admin Dashboard',
    leaderboard: 'Leaderboard',
    blog: 'Blog',
    products: 'Products',
    wishlist: 'My Wishlist',
    dailyQuiz: 'Daily Quiz',
    giftRedeem: 'Gift Pro / Redeem',
    goPro: 'Go Pro',
    donate: 'Donate',
    versionUpdates: 'Version & Updates',
    features: 'Features',
    openArchives: 'Open Archives',
    personalVault: 'Personal Vault',
    app: 'App',
    guest: 'Guest',
    browsingAsGuest: 'Browsing as guest',
    logIn: 'Log In',
    logOut: 'Log Out',
    signUp: 'Sign Up',
    myDashboard: 'My Dashboard',
    dashboard: 'Dashboard',
    account: 'Account',
    accountMenu: 'Account menu',
    accountMenuFor: 'Account menu for {name}',
    accountAndTools: 'Account and tools',
    welcome: 'Welcome to LibraVault',
    localAccountNote: 'Local account — stored only in this browser.',
    savedLibrary: 'Saved / My Library',
    theme: 'Theme',
    themeDark: 'Dark',
    themeLight: 'Light',
    themeSystem: 'System',
    language: 'Language',
    languageChanged: 'Language changed',
    languageCategories: 'Categories',
    allLanguages: 'All languages',
    browseCollection: 'Browse collection',
    useInterfaceLanguage: 'Use as interface',
    interfaceLanguage: 'Interface language',
    languagePanelHint: 'Open a language collection, or switch the interface language.',
    searchPlaceholder: 'Search books, audio, films…',
    globalSearch: 'Global archive search',
    searchArchive: 'Search the archive',
    searchArchives: 'Search Archives',
    openMenu: 'Open navigation menu',
    closeMenu: 'Close navigation menu',
    navigationMenu: 'Navigation menu',
    home: 'LibraVault Home',
    expandSidebar: 'Expand sidebar',
    collapseSidebar: 'Collapse sidebar',
    currentVersion: 'Current version',
    switchTheme: 'Switch Dark / Light Theme',
    toggleTheme: 'Toggle dark and light theme',
    studioToolsGoal: 'Studio Tools & Reading Goal',
    footerTagline: 'Open Knowledge Atelier',
    footerDesc: 'Books, audiobooks, cinema, images and software streamed straight from the Internet Archive — 100% browser-direct, local-first, zero tracking.',
    badgeDirect: 'DIRECT ARCHIVE.ORG',
    badgeLocalFirst: 'LOCAL-FIRST PRIVACY',
    badgeZeroTracking: 'ZERO TRACKING',
    shareLibraVault: 'Share LibraVault',
    browse: 'Browse',
    booksTexts: 'Books & Texts',
    audiobooksAudio: 'Audiobooks & Audio',
    cinemaVideo: 'Cinema & Video',
    highResImages: 'High-Res Images',
    libraryTools: 'Library & Tools',
    watchLater: 'Watch Later',
    studioToolsBackup: 'Studio Tools & Backup',
    appearanceSettings: 'Appearance & Settings',
    advancedSearch: 'Advanced Search',
    about: 'About LibraVault',
    contact: 'Contact',
    faq: 'FAQ',
    privacy: 'Privacy',
    terms: 'Terms of Use',
    dmca: 'DMCA / Copyright',
    poweredBy: 'Powered by',
    footerCopyright: '© {year} LibraVault — Open Knowledge Atelier.',
    dailyQuote: 'Quote of the Day',
    bookOfTheDay: 'Book of the Day',
    dailyKicker: 'Today in the Vault',
    readThisBook: 'Find & Read',
    moreByAuthor: 'More by {author}',
    publicDomain: 'Public domain',
    safeModePick: 'Safe Mode pick · licensed work',
    newPickTomorrow: 'A new quote and book arrive tomorrow.',
    continueExploring: 'Continue Exploring',
    pickUpWhere: 'Pick Up Where You Left Off',
    history: 'History',
    curatedReadingRoom: 'Curated Reading Room',
    trendingBooks: 'Trending Books & Classics',
    browseAll: 'Browse All',
    librivoxSpoken: 'LibriVox & Spoken Word',
    classicAudiobooks: 'Classic Audiobooks & Sound',
    listenAll: 'Listen All',
    cinemaVault: 'Cinema Vault',
    featuredCinema: 'Featured Cinema & Short Films',
    watchAll: 'Watch All',
    galleryPlates: 'Gallery & Plates',
    vintageVisual: 'Vintage Visual Archives',
    exploreGallery: 'Explore Gallery',
    curatedTopics: 'Curated Topics',
    browseBySubject: 'Browse by Subject Collection',
    shelfError: 'Could not load this shelf from Internet Archive right now.',
    retry: 'Retry',
    featured: 'Featured {type} • Open Archive',
    openArchiveFree: 'Open Archive • Free Forever',
    heroFallbackTitle: 'Open Books, Audio & Cinema',
    heroFallbackMeta: 'Explore millions of public domain works streamed directly from the Internet Archive.',
    browseBooks: 'Browse Books',
    watchNow: 'Watch Now',
    listenNow: 'Listen Now',
    openWork: 'Open Work',
    detailsFiles: 'Details & Files',
    subjectSciFi: 'Science Fiction',
    subjectSciFiSub: 'Classic futures & pulp',
    subjectPhilosophy: 'Philosophy & Ethics',
    subjectPhilosophySub: 'Stoics to Enlightenment',
    subjectLibrivox: 'LibriVox Audiobooks',
    subjectLibrivoxSub: 'Human-read classics',
    subjectCinema: 'Classic Cinema',
    subjectCinemaSub: 'Golden Age & Noir',
    subjectHistory: 'World History',
    subjectHistorySub: 'Chronicles & manuscripts',
    subjectNasa: 'NASA & Astronomy',
    subjectNasaSub: 'Space imagery & films',
    subjectPosters: 'Vintage Posters',
    subjectPostersSub: 'Retro art & illustration',
    subjectClassical: 'Classical Symphonies',
    subjectClassicalSub: 'Orchestral recordings',
    notFoundTitle: '404 — Page not found',
    notFoundBody: '“{path}” does not exist in LibraVault. The link may be old or mistyped.',
    backToExplore: 'Back to Explore',
    search: 'Search',
    close: 'Close',
    download: 'Download',
    share: 'Share',
    copyLink: 'Copy link',
    copied: 'Copied',
    collections: 'Collections',
    searchLanguages: 'Search languages…',
    noLanguagesFound: 'No language found'
  },
  bn: {
    skipToContent: 'মূল বিষয়ে যান',
    explore: 'অন্বেষণ',
    books: 'বই',
    audio: 'অডিও',
    video: 'ভিডিও',
    images: 'ছবি',
    software: 'সফটওয়্যার',
    bengaliCollection: 'বাংলা সংগ্রহ',
    myLibrary: 'আমার লাইব্রেরি',
    studioTools: 'স্টুডিও টুলস',
    settings: 'সেটিংস',
    adminDashboard: 'অ্যাডমিন ড্যাশবোর্ড',
    leaderboard: 'লিডারবোর্ড',
    blog: 'ব্লগ',
    products: 'পণ্য',
    wishlist: 'আমার উইশলিস্ট',
    dailyQuiz: 'প্রতিদিনের কুইজ',
    giftRedeem: 'প্রো উপহার / রিডিম',
    goPro: 'প্রো হোন',
    donate: 'দান করুন',
    versionUpdates: 'সংস্করণ ও আপডেট',
    features: 'ফিচারসমূহ',
    openArchives: 'উন্মুক্ত আর্কাইভ',
    personalVault: 'ব্যক্তিগত ভল্ট',
    app: 'অ্যাপ',
    guest: 'অতিথি',
    browsingAsGuest: 'অতিথি হিসেবে দেখছেন',
    logIn: 'লগ ইন',
    logOut: 'লগ আউট',
    signUp: 'সাইন আপ',
    myDashboard: 'আমার ড্যাশবোর্ড',
    dashboard: 'ড্যাশবোর্ড',
    account: 'অ্যাকাউন্ট',
    accountMenu: 'অ্যাকাউন্ট মেনু',
    accountMenuFor: '{name}-এর অ্যাকাউন্ট মেনু',
    accountAndTools: 'অ্যাকাউন্ট ও টুলস',
    welcome: 'LibraVault-এ স্বাগতম',
    localAccountNote: 'লোকাল অ্যাকাউন্ট — শুধু এই ব্রাউজারেই সংরক্ষিত।',
    savedLibrary: 'সংরক্ষিত / আমার লাইব্রেরি',
    theme: 'থিম',
    themeDark: 'ডার্ক',
    themeLight: 'লাইট',
    themeSystem: 'সিস্টেম',
    language: 'ভাষা',
    languageChanged: 'ভাষা বদলানো হয়েছে',
    languageCategories: 'ভাষা অনুযায়ী',
    allLanguages: 'সব ভাষা',
    browseCollection: 'কালেকশন দেখুন',
    useInterfaceLanguage: 'ইন্টারফেসে নিন',
    interfaceLanguage: 'ইন্টারফেসের ভাষা',
    languagePanelHint: 'ভাষার কালেকশন খুলুন, অথবা ইন্টারফেসের ভাষা বদলান।',
    searchPlaceholder: 'বই, অডিও, সিনেমা খুঁজুন…',
    globalSearch: 'পুরো আর্কাইভে খুঁজুন',
    searchArchive: 'আর্কাইভে খুঁজুন',
    searchArchives: 'আর্কাইভে খুঁজুন',
    openMenu: 'নেভিগেশন মেনু খুলুন',
    closeMenu: 'নেভিগেশন মেনু বন্ধ করুন',
    navigationMenu: 'নেভিগেশন মেনু',
    home: 'LibraVault হোম',
    expandSidebar: 'সাইডবার বড় করুন',
    collapseSidebar: 'সাইডবার ছোট করুন',
    currentVersion: 'বর্তমান সংস্করণ',
    switchTheme: 'ডার্ক / লাইট থিম বদলান',
    toggleTheme: 'ডার্ক ও লাইট থিম বদলান',
    studioToolsGoal: 'স্টুডিও টুলস ও পড়ার লক্ষ্য',
    footerTagline: 'মুক্ত জ্ঞানের আঙিনা',
    footerDesc: 'বই, অডিওবই, সিনেমা, ছবি ও সফটওয়্যার সরাসরি Internet Archive থেকে — সম্পূর্ণ ব্রাউজার-নির্ভর, লোকাল-প্রথম, কোনো ট্র্যাকিং নেই।',
    badgeDirect: 'সরাসরি ARCHIVE.ORG',
    badgeLocalFirst: 'লোকাল-প্রথম গোপনীয়তা',
    badgeZeroTracking: 'কোনো ট্র্যাকিং নেই',
    shareLibraVault: 'LibraVault শেয়ার করুন',
    browse: 'ঘুরে দেখুন',
    booksTexts: 'বই ও পাঠ্য',
    audiobooksAudio: 'অডিওবই ও অডিও',
    cinemaVideo: 'সিনেমা ও ভিডিও',
    highResImages: 'উচ্চ-রেজোলিউশন ছবি',
    libraryTools: 'লাইব্রেরি ও টুলস',
    watchLater: 'পরে দেখুন',
    studioToolsBackup: 'স্টুডিও টুলস ও ব্যাকআপ',
    appearanceSettings: 'রূপ ও সেটিংস',
    advancedSearch: 'বিস্তারিত অনুসন্ধান',
    about: 'LibraVault সম্পর্কে',
    contact: 'যোগাযোগ',
    faq: 'সাধারণ জিজ্ঞাসা',
    privacy: 'গোপনীয়তা',
    terms: 'ব্যবহারের শর্ত',
    dmca: 'DMCA / কপিরাইট',
    poweredBy: 'সহযোগিতায়',
    footerCopyright: '© {year} LibraVault — মুক্ত জ্ঞানের আঙিনা।',
    dailyQuote: 'আজকের উক্তি',
    bookOfTheDay: 'আজকের বই',
    dailyKicker: 'আজ ভল্টে',
    readThisBook: 'খুঁজে পড়ুন',
    moreByAuthor: '{author}-এর আরও লেখা',
    publicDomain: 'পাবলিক ডোমেইন',
    safeModePick: 'Safe Mode পছন্দ · লাইসেন্সপ্রাপ্ত কাজ',
    newPickTomorrow: 'আগামীকাল আসবে নতুন উক্তি ও নতুন বই।',
    continueExploring: 'যেখানে থেমেছিলেন, সেখান থেকে',
    pickUpWhere: 'আবার শুরু করুন',
    history: 'ইতিহাস',
    curatedReadingRoom: 'বাছাই করা পাঠকক্ষ',
    trendingBooks: 'জনপ্রিয় বই ও ক্লাসিক',
    browseAll: 'সব দেখুন',
    librivoxSpoken: 'LibriVox ও আবৃত্তি',
    classicAudiobooks: 'ক্লাসিক অডিওবই ও শব্দ',
    listenAll: 'সব শুনুন',
    cinemaVault: 'সিনেমা ভল্ট',
    featuredCinema: 'বাছাই করা সিনেমা ও স্বল্পদৈর্ঘ্য ছবি',
    watchAll: 'সব দেখুন',
    galleryPlates: 'গ্যালারি ও প্লেট',
    vintageVisual: 'পুরনো দিনের দৃশ্য-আর্কাইভ',
    exploreGallery: 'গ্যালারি দেখুন',
    curatedTopics: 'বাছাই করা বিষয়',
    browseBySubject: 'বিষয়ভিত্তিক সংগ্রহ দেখুন',
    shelfError: 'এই মুহূর্তে Internet Archive থেকে এই তাকটি লোড করা যাচ্ছে না।',
    retry: 'আবার চেষ্টা করুন',
    featured: 'বাছাই করা {type} • উন্মুক্ত আর্কাইভ',
    openArchiveFree: 'উন্মুক্ত আর্কাইভ • চিরদিন ফ্রি',
    heroFallbackTitle: 'উন্মুক্ত বই, অডিও ও সিনেমা',
    heroFallbackMeta: 'Internet Archive থেকে সরাসরি স্ট্রিম হওয়া লক্ষ লক্ষ পাবলিক ডোমেইন কাজ দেখুন।',
    browseBooks: 'বই দেখুন',
    watchNow: 'এখনই দেখুন',
    listenNow: 'এখনই শুনুন',
    openWork: 'কাজটি খুলুন',
    detailsFiles: 'বিবরণ ও ফাইল',
    subjectSciFi: 'বিজ্ঞান কল্পকাহিনি',
    subjectSciFiSub: 'ক্লাসিক ভবিষ্যৎ ও পাল্প',
    subjectPhilosophy: 'দর্শন ও নীতিশাস্ত্র',
    subjectPhilosophySub: 'স্টোয়িক থেকে জ্ঞানালোক',
    subjectLibrivox: 'LibriVox অডিওবই',
    subjectLibrivoxSub: 'মানুষের কণ্ঠে ক্লাসিক',
    subjectCinema: 'ক্লাসিক সিনেমা',
    subjectCinemaSub: 'সোনালি যুগ ও নোয়ার',
    subjectHistory: 'বিশ্ব ইতিহাস',
    subjectHistorySub: 'ইতিবৃত্ত ও পাণ্ডুলিপি',
    subjectNasa: 'NASA ও জ্যোতির্বিজ্ঞান',
    subjectNasaSub: 'মহাকাশের ছবি ও চলচ্চিত্র',
    subjectPosters: 'পুরনো পোস্টার',
    subjectPostersSub: 'রেট্রো শিল্প ও অলংকরণ',
    subjectClassical: 'ক্লাসিক্যাল সিম্ফনি',
    subjectClassicalSub: 'অর্কেস্ট্রার রেকর্ডিং',
    notFoundTitle: '৪০৪ — পৃষ্ঠাটি পাওয়া যায়নি',
    notFoundBody: '“{path}” LibraVault-এ নেই। লিংকটি পুরনো বা ভুল টাইপ করা হতে পারে।',
    backToExplore: 'অন্বেষণে ফিরুন',
    search: 'খুঁজুন',
    close: 'বন্ধ করুন',
    download: 'ডাউনলোড',
    share: 'শেয়ার করুন',
    copyLink: 'লিংক কপি করুন',
    copied: 'কপি হয়েছে',
    collections: 'সংগ্রহসমূহ',
    searchLanguages: 'ভাষা খুঁজুন…',
    noLanguagesFound: 'কোনো ভাষা পাওয়া যায়নি'
  },
  hi: {
    skipToContent: 'मुख्य सामग्री पर जाएँ',
    explore: 'एक्सप्लोर',
    books: 'किताबें',
    audio: 'ऑडियो',
    video: 'वीडियो',
    images: 'तस्वीरें',
    software: 'सॉफ़्टवेयर',
    bengaliCollection: 'बंगाली संग्रह',
    myLibrary: 'मेरी लाइब्रेरी',
    studioTools: 'स्टूडियो टूल्स',
    settings: 'सेटिंग्स',
    adminDashboard: 'एडमिन डैशबोर्ड',
    leaderboard: 'लीडरबोर्ड',
    blog: 'ब्लॉग',
    products: 'उत्पाद',
    wishlist: 'मेरी विशलिस्ट',
    dailyQuiz: 'दैनिक क्विज़',
    giftRedeem: 'प्रो गिफ़्ट / रिडीम',
    goPro: 'प्रो बनें',
    donate: 'दान करें',
    versionUpdates: 'संस्करण और अपडेट',
    features: 'फ़ीचर्स',
    openArchives: 'खुला अभिलेखागार',
    personalVault: 'निजी वॉल्ट',
    app: 'ऐप',
    guest: 'अतिथि',
    browsingAsGuest: 'अतिथि के रूप में देख रहे हैं',
    logIn: 'लॉग इन',
    logOut: 'लॉग आउट',
    signUp: 'साइन अप',
    myDashboard: 'मेरा डैशबोर्ड',
    dashboard: 'डैशबोर्ड',
    account: 'खाता',
    accountMenu: 'खाता मेनू',
    accountMenuFor: '{name} का खाता मेनू',
    accountAndTools: 'खाता और टूल्स',
    welcome: 'LibraVault में स्वागत है',
    localAccountNote: 'स्थानीय खाता — केवल इसी ब्राउज़र में सहेजा गया।',
    savedLibrary: 'सहेजा गया / मेरी लाइब्रेरी',
    theme: 'थीम',
    themeDark: 'डार्क',
    themeLight: 'लाइट',
    themeSystem: 'सिस्टम',
    language: 'भाषा',
    languageChanged: 'भाषा बदल दी गई है',
    languageCategories: 'भाषा के अनुसार',
    allLanguages: 'सभी भाषाएँ',
    browseCollection: 'संग्रह देखें',
    useInterfaceLanguage: 'इंटरफ़ेस में लें',
    interfaceLanguage: 'इंटरफ़ेस भाषा',
    languagePanelHint: 'भाषा संग्रह खोलें, या इंटरफ़ेस की भाषा बदलें।',
    searchPlaceholder: 'किताबें, ऑडियो, फ़िल्में खोजें…',
    globalSearch: 'पूरे अभिलेखागार में खोजें',
    searchArchive: 'अभिलेखागार में खोजें',
    searchArchives: 'अभिलेखागार में खोजें',
    openMenu: 'नेविगेशन मेनू खोलें',
    closeMenu: 'नेविगेशन मेनू बंद करें',
    navigationMenu: 'नेविगेशन मेनू',
    home: 'LibraVault होम',
    expandSidebar: 'साइडबार फैलाएँ',
    collapseSidebar: 'साइडबार समेटें',
    currentVersion: 'वर्तमान संस्करण',
    switchTheme: 'डार्क / लाइट थीम बदलें',
    toggleTheme: 'डार्क और लाइट थीम बदलें',
    studioToolsGoal: 'स्टूडियो टूल्स और पढ़ने का लक्ष्य',
    footerTagline: 'खुला ज्ञान आँगन',
    footerDesc: 'किताबें, ऑडियोबुक, सिनेमा, तस्वीरें और सॉफ़्टवेयर सीधे Internet Archive से — पूरी तरह ब्राउज़र-आधारित, स्थानीय-पहले, कोई ट्रैकिंग नहीं।',
    badgeDirect: 'सीधा ARCHIVE.ORG',
    badgeLocalFirst: 'स्थानीय-पहले गोपनीयता',
    badgeZeroTracking: 'कोई ट्रैकिंग नहीं',
    shareLibraVault: 'LibraVault साझा करें',
    browse: 'ब्राउज़ करें',
    booksTexts: 'किताबें और पाठ',
    audiobooksAudio: 'ऑडियोबुक और ऑडियो',
    cinemaVideo: 'सिनेमा और वीडियो',
    highResImages: 'हाई-रिज़ॉल्यूशन तस्वीरें',
    libraryTools: 'लाइब्रेरी और टूल्स',
    watchLater: 'बाद में देखें',
    studioToolsBackup: 'स्टूडियो टूल्स और बैकअप',
    appearanceSettings: 'रूप और सेटिंग्स',
    advancedSearch: 'उन्नत खोज',
    about: 'LibraVault के बारे में',
    contact: 'संपर्क',
    faq: 'सामान्य प्रश्न',
    privacy: 'गोपनीयता',
    terms: 'उपयोग की शर्तें',
    dmca: 'DMCA / कॉपीराइट',
    poweredBy: 'सहयोग से',
    footerCopyright: '© {year} LibraVault — खुला ज्ञान आँगन।',
    dailyQuote: 'आज का विचार',
    bookOfTheDay: 'आज की किताब',
    dailyKicker: 'आज वॉल्ट में',
    readThisBook: 'खोजकर पढ़ें',
    moreByAuthor: '{author} की और रचनाएँ',
    publicDomain: 'पब्लिक डोमेन',
    safeModePick: 'Safe Mode पसंद · लाइसेंस प्राप्त रचना',
    newPickTomorrow: 'कल नया विचार और नई किताब आएगी।',
    continueExploring: 'जहाँ छोड़ा था, वहीं से आगे',
    pickUpWhere: 'फिर से शुरू करें',
    history: 'इतिहास',
    curatedReadingRoom: 'चुना हुआ पठन-कक्ष',
    trendingBooks: 'लोकप्रिय किताबें और क्लासिक',
    browseAll: 'सभी देखें',
    librivoxSpoken: 'LibriVox और वाचन',
    classicAudiobooks: 'क्लासिक ऑडियोबुक और ध्वनि',
    listenAll: 'सभी सुनें',
    cinemaVault: 'सिनेमा वॉल्ट',
    featuredCinema: 'चुनी हुई फ़िल्में और लघु फ़िल्में',
    watchAll: 'सभी देखें',
    galleryPlates: 'गैलरी और प्लेटें',
    vintageVisual: 'पुराने दृश्य अभिलेख',
    exploreGallery: 'गैलरी देखें',
    curatedTopics: 'चुने हुए विषय',
    browseBySubject: 'विषय संग्रह देखें',
    shelfError: 'इस समय Internet Archive से यह शेल्फ़ लोड नहीं हो सकी।',
    retry: 'फिर कोशिश करें',
    featured: 'चुना हुआ {type} • खुला अभिलेखागार',
    openArchiveFree: 'खुला अभिलेखागार • हमेशा मुफ़्त',
    heroFallbackTitle: 'खुली किताबें, ऑडियो और सिनेमा',
    heroFallbackMeta: 'Internet Archive से सीधे स्ट्रीम होने वाली लाखों पब्लिक डोमेन रचनाएँ देखें।',
    browseBooks: 'किताबें देखें',
    watchNow: 'अभी देखें',
    listenNow: 'अभी सुनें',
    openWork: 'रचना खोलें',
    detailsFiles: 'विवरण और फ़ाइलें',
    subjectSciFi: 'विज्ञान कथा',
    subjectSciFiSub: 'क्लासिक भविष्य और पल्प',
    subjectPhilosophy: 'दर्शन और नीतिशास्त्र',
    subjectPhilosophySub: 'स्टोइक से ज्ञानोदय तक',
    subjectLibrivox: 'LibriVox ऑडियोबुक',
    subjectLibrivoxSub: 'मानव आवाज़ में क्लासिक',
    subjectCinema: 'क्लासिक सिनेमा',
    subjectCinemaSub: 'स्वर्ण युग और न्वार',
    subjectHistory: 'विश्व इतिहास',
    subjectHistorySub: 'इतिवृत्त और पांडुलिपियाँ',
    subjectNasa: 'NASA और खगोल विज्ञान',
    subjectNasaSub: 'अंतरिक्ष की तस्वीरें और फ़िल्में',
    subjectPosters: 'पुराने पोस्टर',
    subjectPostersSub: 'रेट्रो कला और चित्रण',
    subjectClassical: 'क्लासिकल सिम्फ़नी',
    subjectClassicalSub: 'ऑर्केस्ट्रा रिकॉर्डिंग',
    notFoundTitle: '404 — पृष्ठ नहीं मिला',
    notFoundBody: '“{path}” LibraVault में नहीं है। लिंक पुराना या गलत टाइप किया गया हो सकता है।',
    backToExplore: 'एक्सप्लोर पर वापस जाएँ',
    search: 'खोजें',
    close: 'बंद करें',
    download: 'डाउनलोड',
    share: 'साझा करें',
    copyLink: 'लिंक कॉपी करें',
    copied: 'कॉपी हो गया',
    collections: 'संग्रह',
    searchLanguages: 'भाषा खोजें…',
    noLanguagesFound: 'कोई भाषा नहीं मिली'
  }
};

function storedLang() {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (isLang(saved)) return saved;
  } catch { /* storage unavailable (private mode etc.) */ }
  try {
    const nav = String(navigator.language || '').slice(0, 2).toLowerCase();
    if (isLang(nav)) return nav;
  } catch { /* non-browser (tests) */ }
  return 'en';
}

let currentLang = storedLang();
const listeners = new Set();

export function getLang() {
  return currentLang;
}

/** 'rtl' for Arabic/Urdu, 'ltr' for everything else. */
export function getLangDir(code = currentLang) {
  return LANGS.find((l) => l.code === code)?.dir === 'rtl' ? 'rtl' : 'ltr';
}

/** Translate `key` in the current language; English is the fallback. */
export function t(key, vars = {}) {
  let text = STRINGS[currentLang]?.[key] ?? STRINGS.en[key] ?? key;
  for (const [name, value] of Object.entries(vars)) {
    text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

/** Subscribe to language changes. Returns an unsubscribe function. */
export function onLangChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/* ------------------------------------------------------------------ */
/* Lazy dictionaries (every language except the inline en/bn/hi)       */
/* ------------------------------------------------------------------ */

const dictLoads = new Map();

/**
 * Load a language's dictionary into STRINGS. Resolves true when the
 * strings are ready (already inline counts), false when the module
 * could not be fetched — callers then keep the current language
 * instead of switching to an untranslated shell.
 */
export function loadLangStrings(code) {
  if (STRINGS[code]) return Promise.resolve(true);
  if (!isLang(code)) return Promise.resolve(false);
  if (!dictLoads.has(code)) {
    dictLoads.set(code, import(`./i18n-strings/${code}.js?v=20261219n`)
      .then((mod) => {
        if (!mod?.default || typeof mod.default !== 'object') return false;
        STRINGS[code] = mod.default;
        return true;
      })
      .catch(() => {
        dictLoads.delete(code); // a later pick may retry (back online)
        return false;
      }));
  }
  return dictLoads.get(code);
}

/* ------------------------------------------------------------------ */
/* Script fonts + shell styles (picker, RTL mirroring)                 */
/* ------------------------------------------------------------------ */

// Google Fonts family per script; Latin/Cyrillic display faces already
// ship in index.html, these load only when their language is chosen.
const SCRIPT_FONTS = {
  ar: 'Noto Sans Arabic', ur: 'Noto Nastaliq Urdu', ru: 'Noto Sans',
  ta: 'Noto Sans Tamil', te: 'Noto Sans Telugu', mr: 'Noto Sans Devanagari',
  gu: 'Noto Sans Gujarati', pa: 'Noto Sans Gurmukhi', kn: 'Noto Sans Kannada',
  ml: 'Noto Sans Malayalam', ja: 'Noto Sans JP', ko: 'Noto Sans KR',
  zh: 'Noto Sans SC'
};

function ensureScriptFont(code) {
  const family = SCRIPT_FONTS[code];
  if (!family || typeof document === 'undefined') return;
  const id = `lv-font-${code}`;
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${family.replaceAll(' ', '+')}:wght@400;600;700&display=swap`;
  document.head.appendChild(link);
}

function ensureLangStyles() {
  if (typeof document === 'undefined' || document.getElementById('lv-i18n-styles')) return;
  const style = document.createElement('style');
  style.id = 'lv-i18n-styles';
  // Per-script font stacks: Latin display faces stay first so the
  // brand and numerals keep their look; script glyphs fall through
  // to the matching Noto face (bn/hi ship in index.html, the rest
  // load on demand via ensureScriptFont).
  const stack = (code, family) => `
    html[lang="${code}"]{--font-display:'Outfit','${family}',system-ui,sans-serif;--font-body:'Plus Jakarta Sans','${family}',system-ui,sans-serif;--font-editorial:'Fraunces','${family}',Georgia,serif}`;
  style.textContent = `
    ${stack('bn', 'Noto Sans Bengali')}
    ${stack('hi', 'Noto Sans Devanagari')}
    ${stack('mr', 'Noto Sans Devanagari')}
    ${Object.entries(SCRIPT_FONTS).filter(([c]) => c !== 'mr').map(([c, f]) => stack(c, f)).join('')}
    /* Nastaliq needs generous line-height or ascenders clip. */
    html[lang="ur"] body{line-height:1.85}
    html[lang="ur"] .sidebar-link,html[lang="ur"] .lv-drawer-link,html[lang="ur"] .user-menu-item,html[lang="ur"] .dash-nav-link{line-height:1.9}
    /* Letter-spacing breaks Arabic-script joining — never track it.
       Brand/version (Latin) keep their designed tracking. */
    html[lang="ar"] *:not(.brand-wordmark):not(.brand-version):not(.footer-brand-name):not(.lv-drawer-version):not(.footer-version-pill),
    html[lang="ur"] *:not(.brand-wordmark):not(.brand-version):not(.footer-brand-name):not(.lv-drawer-version):not(.footer-version-pill){letter-spacing:normal!important}
    /* Brand, version and numerals stay LTR in RTL layouts. */
    .brand-wordmark,.brand-version,.footer-brand-name,.footer-version-pill,.lv-drawer-version,.brand-mark{direction:ltr;unicode-bidi:isolate}
    html[dir="rtl"] .nav-badge,html[dir="rtl"] .lv-drawer-badge,html[dir="rtl"] .user-menu-meta{direction:ltr;unicode-bidi:isolate}
    /* Topbar language select (native picker; options read
       "native · English"). */
    .lv-lang-select{height:40px;max-width:168px;padding:0 8px;border-radius:999px;border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-secondary);font-family:var(--font-display);font-size:.82rem;font-weight:700;cursor:pointer;text-overflow:ellipsis}
    .lv-lang-select:hover,.lv-lang-select:focus-visible{color:var(--brand-gold);border-color:var(--brand-gold-border);outline:none}
    @media (max-width:900px){.topbar .lv-lang-select{display:none}}
    /* Searchable language picker (user menu + mobile drawer). */
    .lv-lang-picker{display:flex;flex-direction:column;gap:8px;min-width:0}
    .lv-lang-search{width:100%;height:40px;padding:0 12px;border-radius:10px;border:1px solid var(--card-border);background:var(--input-bg,var(--pill-bg));color:var(--text-primary);font-family:var(--font-body);font-size:.88rem;box-sizing:border-box}
    .lv-lang-search:focus{outline:none;border-color:var(--brand-gold)}
    .lv-lang-opts{display:flex;flex-direction:column;gap:2px;max-height:264px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;padding-inline-end:2px}
    .lv-lang-opt{display:flex;align-items:center;gap:8px;width:100%;min-height:42px;padding:7px 10px;border:1px solid transparent;border-radius:10px;background:none;color:var(--text-secondary);font-family:var(--font-body);font-size:.9rem;font-weight:600;text-align:start;cursor:pointer;box-sizing:border-box}
    .lv-lang-opt[hidden],.lv-lang-none[hidden]{display:none}
    .lv-lang-opt:hover,.lv-lang-opt:focus-visible{background:var(--pill-bg);color:var(--text-primary);outline:none}
    .lv-lang-opt[aria-checked="true"]{background:var(--brand-gold-soft);border-color:var(--brand-gold-border);color:var(--brand-gold)}
    .lv-lang-opt.is-loading{opacity:.55;pointer-events:none}
    .lv-lang-native{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .lv-lang-english{margin-inline-start:auto;color:var(--text-muted);font-size:.76rem;font-weight:600;white-space:nowrap}
    .lv-lang-check{flex-shrink:0;width:16px;text-align:center;color:var(--brand-gold);font-weight:800}
    .lv-lang-none{padding:10px;color:var(--text-muted);font-size:.86rem;text-align:center}
    /* ---- RTL shell mirroring (Arabic / Urdu) ----
       Physical properties in layout.css / component styles are
       mirrored here for the shell only; flex/grid page bodies flip
       automatically with dir=rtl. Breakpoints replicate layout.css
       (sidebar hidden <=767px, icon rail 768-1100px, dashboard
       fixed sidebar >=861px) because these selectors outrank the
       single-class rules inside its media queries. */
    html[dir="rtl"] .sidebar{left:auto;right:0;border-right:0;border-left:1px solid var(--divider-subtle)}
    html[dir="rtl"] .main-column{margin-left:0;margin-right:var(--sidebar-width)}
    html[dir="rtl"] .app-shell.sidebar-collapsed .main-column{margin-left:0;margin-right:var(--sidebar-collapsed)}
    html[dir="rtl"] .sidebar-brand{padding:0 14px 0 8px}
    html[dir="rtl"] .sidebar-collapse-btn{margin-left:0;margin-right:auto}
    html[dir="rtl"] .sidebar-link .nav-badge{margin-left:0;margin-right:auto}
    html[dir="rtl"] .topbar-search-icon{left:auto;right:15px}
    html[dir="rtl"] .topbar-search-input{padding:0 44px 0 46px}
    html[dir="rtl"] .topbar-search-clear{right:auto;left:2px}
    html[dir="rtl"] .mini-audio-bar{left:24px;right:calc(var(--sidebar-width) + 24px)}
    html[dir="rtl"] .app-shell.sidebar-collapsed ~ .mini-audio-bar{left:24px;right:calc(var(--sidebar-collapsed) + 24px)}
    html[dir="rtl"] .mini-audio-open{text-align:right}
    html[dir="rtl"] .section-more svg{transform:scaleX(-1)}
    html[dir="rtl"] .user-menu{right:auto;left:0}
    html[dir="rtl"] .user-menu-item{text-align:right}
    html[dir="rtl"] .user-menu-item .user-menu-meta{margin-left:0;margin-right:auto}
    html[dir="rtl"] .lv-drawer{left:auto;right:0;border-right:0;border-left:1px solid var(--divider-subtle);box-shadow:-24px 0 56px rgba(0,0,0,.42);transform:translateX(105%);padding-left:0;padding-right:env(safe-area-inset-right,0px)}
    html[dir="rtl"] .lv-drawer-root.is-open .lv-drawer{transform:translateX(0)}
    html[dir="rtl"] .lv-drawer-head{padding:calc(12px + env(safe-area-inset-top,0px)) 16px 12px 12px}
    html[dir="rtl"] .lv-drawer-close{margin-left:0;margin-right:auto}
    html[dir="rtl"] .lv-drawer-badge{margin-left:0;margin-right:auto}
    html[dir="rtl"] .dash-side{border-right:0;border-left:1px solid var(--divider-subtle)}
    html[dir="rtl"] .dash-nav-link{text-align:right}
    html[dir="rtl"] .dash-nav-link.active,html[dir="rtl"] .dash-nav-link[aria-current="page"]{box-shadow:inset -3px 0 0 var(--brand-gold)}
    html[dir="rtl"].dashboard-route #mini-audio-bar{left:24px;right:calc(260px + 24px)}
    @media (min-width:768px) and (max-width:1100px){
      html[dir="rtl"] .main-column,html[dir="rtl"] .app-shell.sidebar-collapsed .main-column{margin-left:0;margin-right:var(--sidebar-collapsed)}
      html[dir="rtl"] .sidebar-collapse-btn{margin-right:0}
      html[dir="rtl"] .mini-audio-bar{left:20px;right:calc(var(--sidebar-collapsed) + 20px)}
    }
    @media (max-width:767px){
      html[dir="rtl"] .main-column,html[dir="rtl"] .app-shell.sidebar-collapsed .main-column{margin-left:0;margin-right:0}
      html[dir="rtl"] .topbar-search-icon{right:12px}
      html[dir="rtl"] .topbar-search-input{padding:0 36px 0 12px}
      html[dir="rtl"] .mini-audio-bar,html[dir="rtl"] .app-shell.sidebar-collapsed ~ .mini-audio-bar{left:12px;right:12px}
      html[dir="rtl"].dashboard-route #mini-audio-bar{left:12px;right:12px}
    }
    @media (min-width:861px){
      html[dir="rtl"] .dash-shell{padding-left:0;padding-right:260px}
      html[dir="rtl"].dashboard-route .dash-shell.dash-shell--guard{padding-left:0;padding-right:0}
      html[dir="rtl"] .dash-side{left:auto;right:0}
      html[dir="rtl"] .dash-nav{padding-right:0;margin-right:0;padding-left:2px;margin-left:-2px}
    }
    @media (max-width:860px){
      html[dir="rtl"] .dash-side{border-left:0}
    }`;
  document.head.appendChild(style);
}

/** Reflect the language on <html lang/dir> + the skip link. */
export function applyDocumentLang() {
  if (typeof document === 'undefined') return;
  ensureLangStyles();
  ensureScriptFont(currentLang);
  document.documentElement.setAttribute('lang', currentLang);
  document.documentElement.setAttribute('dir', getLangDir());
  const skip = document.querySelector('.skip-link');
  if (skip) skip.textContent = t('skipToContent');
}

function notifyLangChange(meta) {
  for (const fn of [...listeners]) {
    try { fn(currentLang, meta); } catch { /* one bad listener must not break the switch */ }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('libravault-lang', { detail: { lang: currentLang } }));
  }
}

let pendingLang = null;

/**
 * Switch language: persist, update <html lang/dir>, notify subscribers
 * (app.js re-renders the shell; the daily card re-renders itself).
 * No reload. Inline/loaded dictionaries switch synchronously; a lazy
 * dictionary switches as soon as it arrives, and only if it is still
 * the latest pick. Returns the language in effect right now (for a
 * lazy pick, the previous language until the dictionary lands).
 */
export function setLang(code) {
  if (!isLang(code)) {
    applyDocumentLang();
    return currentLang;
  }
  if (code === currentLang && STRINGS[code]) {
    applyDocumentLang();
    return currentLang;
  }
  const apply = () => {
    currentLang = code;
    try { localStorage.setItem(LANG_STORAGE_KEY, code); } catch { /* keep in-memory */ }
    applyDocumentLang();
    notifyLangChange();
  };
  if (STRINGS[code]) {
    pendingLang = null;
    apply();
    return currentLang;
  }
  pendingLang = code;
  loadLangStrings(code).then((ready) => {
    if (!ready || pendingLang !== code) return; // failed, or a newer pick won
    pendingLang = null;
    apply();
  });
  return currentLang;
}

/**
 * Call once at boot (app.js awaits it) so <html lang/dir> matches the
 * stored choice and a stored lazy dictionary is in before first
 * render — no English flash in the page body. The wait is capped:
 * if the dictionary is slower than 1.5s (or fails), boot proceeds in
 * English and the shell re-renders via onLangChange { initial: true }
 * when it lands (app.js skips the toast then).
 */
export async function initI18n() {
  applyDocumentLang();
  if (!STRINGS[currentLang]) {
    const bootLang = currentLang;
    const load = loadLangStrings(bootLang);
    const ready = await Promise.race([
      load,
      new Promise((resolve) => setTimeout(() => resolve(false), 1500))
    ]);
    if (ready) {
      applyDocumentLang();
    } else {
      load.then((landed) => {
        if (landed && currentLang === bootLang) {
          applyDocumentLang();
          notifyLangChange({ initial: true });
        }
      });
    }
  }
  return currentLang;
}

/**
 * Searchable language picker markup: every language by its own name
 * plus its English name, current one checked. Reused by the user
 * menu and the mobile drawer; `bindLanguageSwitcher(root)` wires it.
 */
export function languageSwitcherHtml() {
  const options = LANGS.map((l) => `
        <button type="button" class="lv-lang-opt" role="radio"
          data-lang-code="${l.code}" lang="${l.code}" dir="${l.dir || 'ltr'}"
          data-lang-search="${`${l.label} ${l.english} ${l.code}`.toLowerCase()}"
          aria-checked="${currentLang === l.code}">
          <span class="lv-lang-check" aria-hidden="true">${currentLang === l.code ? '✓' : ''}</span>
          <span class="lv-lang-native">${l.label}</span>
          ${l.english !== l.label ? `<span class="lv-lang-english" lang="en" dir="ltr">${l.english}</span>` : ''}
        </button>`).join('');
  return `
    <div class="lv-lang-picker">
      <input type="search" class="lv-lang-search" data-lang-search-input
        placeholder="${t('searchLanguages')}" aria-label="${t('searchLanguages')}"
        autocomplete="off" />
      <div class="lv-lang-opts" role="radiogroup" aria-label="${t('language')}">${options}
        <div class="lv-lang-none" data-lang-none hidden>${t('noLanguagesFound')}</div>
      </div>
    </div>`;
}

export function bindLanguageSwitcher(root) {
  if (!root) return;
  const search = root.querySelector('[data-lang-search-input]');
  search?.addEventListener('input', () => {
    const query = search.value.trim().toLowerCase();
    let visible = 0;
    root.querySelectorAll('[data-lang-code]').forEach((btn) => {
      const show = !query || btn.dataset.langSearch.includes(query);
      btn.hidden = !show;
      if (show) visible += 1;
    });
    const none = root.querySelector('[data-lang-none]');
    if (none) none.hidden = visible > 0;
  });
  // Typing in the search box must not trigger menu/drawer shortcuts.
  search?.addEventListener('keydown', (e) => e.stopPropagation());
  root.querySelectorAll('[data-lang-code]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      // The shell re-renders on switch; keep this click from reaching
      // document-level "click outside to close" handlers, which would
      // see the old button as outside the freshly rendered menu.
      e.stopPropagation();
      btn.classList.add('is-loading');
      setLang(btn.dataset.langCode);
      root.querySelectorAll('[data-lang-code]').forEach((b) => {
        const active = b.dataset.langCode === currentLang;
        b.setAttribute('aria-checked', String(active));
        const check = b.querySelector('.lv-lang-check');
        if (check) check.textContent = active ? '✓' : '';
      });
    });
  });
}
