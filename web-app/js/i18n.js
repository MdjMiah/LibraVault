/**
 * LibraVault UI internationalisation (EN / বাংলা / हिन्दी).
 *
 * Scope (deliberate): the main UI chrome only — sidebar, mobile drawer,
 * topbar, user menu, footer headings/links, home/explore section
 * headings, the daily quote/book card and common buttons. Page bodies
 * (admin, static pages, item details, reader/player controls, blog,
 * products…) are NOT machine-translated; they stay English until a
 * human translation pass covers them. Adding a string = add the same
 * key to all three dictionaries below (a completeness test enforces
 * identical key sets) and call t('key') at the render site.
 *
 * Language choice persists in localStorage ('libravault_lang').
 * First visit: stored choice > browser language (bn/hi) > English.
 * setLang() re-renders the shell in place (app.js listens for the
 * 'libravault-lang' event) — no page reload. Unknown keys fall back
 * to English, then to the key itself, so a missing translation can
 * never blank out the UI.
 */

export const LANG_STORAGE_KEY = 'libravault_lang';

export const LANGS = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'bn', label: 'বাংলা', short: 'বাং' },
  { code: 'hi', label: 'हिन्दी', short: 'हिं' }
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
    copied: 'Copied'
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
    copied: 'কপি হয়েছে'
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
    copied: 'कॉपी हो गया'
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

function ensureLangStyles() {
  if (typeof document === 'undefined' || document.getElementById('lv-i18n-styles')) return;
  const style = document.createElement('style');
  style.id = 'lv-i18n-styles';
  // Bengali / Devanagari need their Noto faces (loaded in index.html);
  // Latin display fonts stay first so brand numerals keep their look.
  style.textContent = `
    html[lang="bn"]{--font-display:'Outfit','Noto Sans Bengali',system-ui,sans-serif;--font-body:'Plus Jakarta Sans','Noto Sans Bengali',system-ui,sans-serif;--font-editorial:'Fraunces','Noto Sans Bengali',Georgia,serif}
    html[lang="hi"]{--font-display:'Outfit','Noto Sans Devanagari',system-ui,sans-serif;--font-body:'Plus Jakarta Sans','Noto Sans Devanagari',system-ui,sans-serif;--font-editorial:'Fraunces','Noto Sans Devanagari',Georgia,serif}
    .lv-lang-select{height:40px;max-width:104px;padding:0 8px;border-radius:999px;border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-secondary);font-family:var(--font-display);font-size:.82rem;font-weight:700;cursor:pointer}
    .lv-lang-select:hover,.lv-lang-select:focus-visible{color:var(--brand-gold);border-color:var(--brand-gold-border);outline:none}
    @media (max-width:900px){.topbar .lv-lang-select{display:none}}`;
  document.head.appendChild(style);
}

/** Reflect the language on <html lang> + the skip link. */
export function applyDocumentLang() {
  if (typeof document === 'undefined') return;
  ensureLangStyles();
  document.documentElement.setAttribute('lang', currentLang);
  const skip = document.querySelector('.skip-link');
  if (skip) skip.textContent = t('skipToContent');
}

/**
 * Switch language: persist, update <html lang>, notify subscribers
 * (app.js re-renders the shell; the daily card re-renders itself).
 * No reload. Returns the language now in effect.
 */
export function setLang(code) {
  if (!isLang(code) || code === currentLang) {
    applyDocumentLang();
    return currentLang;
  }
  currentLang = code;
  try { localStorage.setItem(LANG_STORAGE_KEY, code); } catch { /* keep in-memory */ }
  applyDocumentLang();
  for (const fn of [...listeners]) {
    try { fn(code); } catch { /* one bad listener must not break the switch */ }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('libravault-lang', { detail: { lang: code } }));
  }
  return currentLang;
}

/** Call once at boot (app.js) so <html lang> matches the stored choice. */
export function initI18n() {
  applyDocumentLang();
  return currentLang;
}

/**
 * Three-option language switcher markup (same pill pattern as the
 * user-menu theme picker). `bindLanguageSwitcher(root)` wires it.
 * Reused by the user menu and the mobile drawer; Settings can mount
 * the same pair — no extra code needed there.
 */
export function languageSwitcherHtml() {
  return `
    <div class="lv-lang-opts" role="radiogroup" aria-label="${t('language')}" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">
      ${LANGS.map((l) => `
        <button type="button" class="user-menu-theme-opt lv-lang-opt" role="radio"
          data-lang-code="${l.code}" lang="${l.code}"
          aria-checked="${currentLang === l.code}">${l.label}</button>`).join('')}
    </div>`;
}

export function bindLanguageSwitcher(root) {
  root?.querySelectorAll('[data-lang-code]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      // The shell re-renders on switch; keep this click from reaching
      // document-level "click outside to close" handlers, which would
      // see the old button as outside the freshly rendered menu.
      e.stopPropagation();
      setLang(btn.dataset.langCode);
      root.querySelectorAll('[data-lang-code]').forEach((b) =>
        b.setAttribute('aria-checked', String(b.dataset.langCode === currentLang)));
    });
  });
}
