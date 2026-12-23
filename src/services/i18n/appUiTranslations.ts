import type { SupportedLanguage } from './seekerTranslations';

export type AppUiLocaleStrings = {
  portfolioUi: {
    receive: string;
    send: string;
    swap: string;
    tokens: string;
    collectibles: string;
    predictions: string;
    walletUnavailableTitle: string;
    walletUnavailableMessage: string;
    noCollectiblesTitle: string;
    noCollectiblesSubtitle: string;
    noPredictionsTitle: string;
    noPredictionsSubtitle: string;
    noTokensTitle: string;
    noTokensSubtitle: string;
  };
  discoverUi: {
    searchPlaceholder: string;
    trending: string;
    nothingToShow: string;
    noResultsMatching: string;
    noTokensFound: string;
    noPerpsFound: string;
    noPredictionsFound: string;
    noDappsFound: string;
    sections: {
      tokens: string;
      predict: string;
      perps: string;
      dapps: string;
    };
    tokenTabs: {
      trending: string;
      bookmarked: string;
      volume: string;
      stocks: string;
      marketCap: string;
      new: string;
    };
    dappCategories: {
      all: string;
      defi: string;
      tools: string;
      marketplace: string;
      trading: string;
    };
    predictCategories: {
      all: string;
      politics: string;
      crypto: string;
      sports: string;
      culture: string;
      esports: string;
      economics: string;
      tech: string;
      finance: string;
      weather: string;
      mentions: string;
    };
  };
  agentUi: {
    assets: string;
    activity: string;
    couldNotLoad: string;
    noAgentsYet: string;
    tapToCreate: string;
    noChatsYet: string;
    startNewChat: string;
  };
  chatUi: {
    placeholder: string;
    stop: string;
    imageAttachError: string;
  };
  tokenDetailsUi: {
    askAi: string;
    trade: string;
    mcap: string;
    dex: string;
    top10: string;
    liq: string;
    snipper: string;
    holders: string;
    dev: string;
    risk: string;
  };
  receiveUi: {
    walletUnavailableTitle: string;
    walletUnavailableBody: string;
    returnToPortfolio: string;
    bankOrCard: string;
    bridge: string;
  };
  networkUi: {
    title: string;
    body: string;
  };
};

export const APP_UI_TRANSLATIONS: Record<SupportedLanguage, AppUiLocaleStrings> = {
  en: {
    portfolioUi: {
      receive: 'Receive',
      send: 'Send',
      swap: 'Swap',
      tokens: 'Tokens',
      collectibles: 'Collectibles',
      predictions: 'Predictions',
      walletUnavailableTitle: 'Wallet Unavailable',
      walletUnavailableMessage: 'No active wallet address found. Please initialize or unlock your wallet.',
      noCollectiblesTitle: 'No collectibles found',
      noCollectiblesSubtitle: 'NFTs and collectibles you own will appear here.',
      noPredictionsTitle: 'No prediction positions',
      noPredictionsSubtitle: 'Your active prediction market positions will appear here.',
      noTokensTitle: 'No tokens found',
      noTokensSubtitle: 'Tokens you own will appear here.',
    },
    discoverUi: {
      searchPlaceholder: 'Search',
      trending: 'Trending',
      nothingToShow: 'Nothing to show right now.',
      noResultsMatching: 'No results matching "{{query}}".',
      noTokensFound: 'No tokens found',
      noPerpsFound: 'No perp markets found',
      noPredictionsFound: 'No prediction markets found',
      noDappsFound: 'No dApps found',
      sections: { tokens: 'Tokens', predict: 'Prediction Markets', perps: 'Perps', dapps: 'dApps' },
      tokenTabs: { trending: 'Trending', bookmarked: 'Bookmarked', volume: 'Volume', stocks: 'Stocks', marketCap: 'Market Cap', new: 'New' },
      dappCategories: { all: 'All', defi: 'DeFi', tools: 'Tools', marketplace: 'Marketplace', trading: 'Trading' },
      predictCategories: { all: 'All', politics: 'Politics', crypto: 'Crypto', sports: 'Sports', culture: 'Culture', esports: 'Esports', economics: 'Economics', tech: 'Tech', finance: 'Finance', weather: 'Weather', mentions: 'Mentions' },
    },
    agentUi: {
      assets: 'Assets',
      activity: 'Activity',
      couldNotLoad: 'Could not load agents',
      noAgentsYet: 'No agents yet',
      tapToCreate: 'Tap + to create your first trading agent.',
      noChatsYet: 'No chats yet',
      startNewChat: 'Start a new chat with Otaku AI.',
    },
    chatUi: {
      placeholder: 'Ask Sensei anything...',
      stop: 'Stop',
      imageAttachError: 'This image could not be attached. Please try again.',
    },
    tokenDetailsUi: {
      askAi: 'Ask AI',
      trade: 'Trade',
      mcap: 'Mcap',
      dex: 'Dex',
      top10: 'Top 10',
      liq: 'Liq',
      snipper: 'Snipper',
      holders: 'Holders',
      dev: 'Dev',
      risk: 'Risk',
    },
    receiveUi: {
      walletUnavailableTitle: 'Wallet Address Unavailable',
      walletUnavailableBody: 'No active Solana wallet address was found. Please unlock or create your wallet before attempting to receive funds.',
      returnToPortfolio: 'Return to Portfolio',
      bankOrCard: 'Bank or Card',
      bridge: 'Bridge',
    },
    networkUi: {
      title: 'Internet issue detected',
      body: 'No internet connection. Please check your network or switch to a stable connection (for example Wi-Fi or VPN) and try again.',
    },
  },
  ar: {
    portfolioUi: {
      receive: 'استلام',
      send: 'إرسال',
      swap: 'مبادلة',
      tokens: 'الرموز',
      collectibles: 'المقتنيات',
      predictions: 'التوقعات',
      walletUnavailableTitle: 'المحفظة غير متوفرة',
      walletUnavailableMessage: 'لم يتم العثور على عنوان محفظة نشط. يرجى تهيئة المحفظة أو فتح قفلها.',
      noCollectiblesTitle: 'لم يتم العثور على مقتنيات',
      noCollectiblesSubtitle: 'ستظهر الرموز غير القابلة للاستبدال والمقتنيات التي تملكها هنا.',
      noPredictionsTitle: 'لا توجد مراكز توقعات',
      noPredictionsSubtitle: 'ستظهر مراكزك النشطة في أسواق التوقعات هنا.',
      noTokensTitle: 'لم يتم العثور على رموز',
      noTokensSubtitle: 'ستظهر الرموز التي تملكها هنا.',
    },
    discoverUi: {
      searchPlaceholder: 'بحث',
      trending: 'رائج',
      nothingToShow: 'لا يوجد شيء لعرضه الآن.',
      noResultsMatching: 'لا توجد نتائج مطابقة لـ "{{query}}".',
      noTokensFound: 'لم يتم العثور على رموز',
      noPerpsFound: 'لم يتم العثور على أسواق دائمة',
      noPredictionsFound: 'لم يتم العثور على أسواق توقعات',
      noDappsFound: 'لم يتم العثور على تطبيقات',
      sections: { tokens: 'الرموز', predict: 'أسواق التوقعات', perps: 'العقود الدائمة', dapps: 'التطبيقات' },
      tokenTabs: { trending: 'رائج', bookmarked: 'المحفوظات', volume: 'الحجم', stocks: 'الأسهم', marketCap: 'القيمة السوقية', new: 'جديد' },
      dappCategories: { all: 'الكل', defi: 'التمويل اللامركزي', tools: 'الأدوات', marketplace: 'السوق', trading: 'التداول' },
      predictCategories: { all: 'الكل', politics: 'السياسة', crypto: 'العملات الرقمية', sports: 'الرياضة', culture: 'الثقافة', esports: 'الرياضات الإلكترونية', economics: 'الاقتصاد', tech: 'التقنية', finance: 'المالية', weather: 'الطقس', mentions: 'الإشارات' },
    },
    agentUi: {
      assets: 'الأصول',
      activity: 'النشاط',
      couldNotLoad: 'تعذر تحميل الوكلاء',
      noAgentsYet: 'لا يوجد وكلاء بعد',
      tapToCreate: 'اضغط + لإنشاء أول وكيل تداول لك.',
      noChatsYet: 'لا توجد محادثات بعد',
      startNewChat: 'ابدأ محادثة جديدة مع Otaku AI.',
    },
    chatUi: {
      placeholder: 'اسأل سينسي أي شيء...',
      stop: 'إيقاف',
      imageAttachError: 'تعذر إرفاق هذه الصورة. يرجى المحاولة مرة أخرى.',
    },
    tokenDetailsUi: {
      askAi: 'اسأل الذكاء الاصطناعي',
      trade: 'تداول',
      mcap: 'القيمة السوقية',
      dex: 'المنصة',
      top10: 'أعلى 10',
      liq: 'السيولة',
      snipper: 'القناص',
      holders: 'الحاملون',
      dev: 'المطور',
      risk: 'المخاطر',
    },
    receiveUi: {
      walletUnavailableTitle: 'عنوان المحفظة غير متوفر',
      walletUnavailableBody: 'لم يتم العثور على عنوان محفظة Solana نشط. يرجى فتح قفل المحفظة أو إنشائها قبل استلام الأموال.',
      returnToPortfolio: 'العودة إلى المحفظة',
      bankOrCard: 'بنك أو بطاقة',
      bridge: 'جسر',
    },
    networkUi: {
      title: 'تم اكتشاف مشكلة في الإنترنت',
      body: 'لا يوجد اتصال بالإنترنت. يرجى التحقق من الشبكة أو التبديل إلى اتصال مستقر والمحاولة مرة أخرى.',
    },
  },
  de: {
    portfolioUi: {
      receive: 'Empfangen',
      send: 'Senden',
      swap: 'Tauschen',
      tokens: 'Tokens',
      collectibles: 'Sammlerstücke',
      predictions: 'Prognosen',
      walletUnavailableTitle: 'Wallet nicht verfügbar',
      walletUnavailableMessage: 'Keine aktive Wallet-Adresse gefunden. Bitte initialisiere oder entsperre deine Wallet.',
      noCollectiblesTitle: 'Keine Sammlerstücke gefunden',
      noCollectiblesSubtitle: 'Deine NFTs und Sammlerstücke erscheinen hier.',
      noPredictionsTitle: 'Keine Prognose-Positionen',
      noPredictionsSubtitle: 'Deine aktiven Jupiter-Prognosemarktpositionen erscheinen hier.',
      noTokensTitle: 'Keine Tokens gefunden',
      noTokensSubtitle: 'Deine Tokens erscheinen hier.',
    },
    discoverUi: {
      searchPlaceholder: 'Suchen',
      trending: 'Beliebt',
      nothingToShow: 'Derzeit nichts anzuzeigen.',
      noResultsMatching: 'Keine Ergebnisse für "{{query}}".',
      noTokensFound: 'Keine Tokens gefunden',
      noPerpsFound: 'Keine Perp-Märkte gefunden',
      noPredictionsFound: 'Keine Prognosemärkte gefunden',
      noDappsFound: 'Keine dApps gefunden',
      sections: { tokens: 'Tokens', predict: 'Prognosemärkte', perps: 'Perps', dapps: 'dApps' },
      tokenTabs: { trending: 'Beliebt', bookmarked: 'Gespeichert', volume: 'Volumen', stocks: 'Aktien', marketCap: 'Marktkap.', new: 'Neu' },
      dappCategories: { all: 'Alle', defi: 'DeFi', tools: 'Tools', marketplace: 'Marktplatz', trading: 'Trading' },
      predictCategories: { all: 'Alle', politics: 'Politik', crypto: 'Krypto', sports: 'Sport', culture: 'Kultur', esports: 'Esports', economics: 'Wirtschaft', tech: 'Technik', finance: 'Finanzen', weather: 'Wetter', mentions: 'Erwähnungen' },
    },
    agentUi: {
      assets: 'Vermögen',
      activity: 'Aktivität',
      couldNotLoad: 'Agenten konnten nicht geladen werden',
      noAgentsYet: 'Noch keine Agenten',
      tapToCreate: 'Tippe auf +, um deinen ersten Trading-Agenten zu erstellen.',
      noChatsYet: 'Noch keine Chats',
      startNewChat: 'Starte einen neuen Chat mit Otaku AI.',
    },
    chatUi: {
      placeholder: 'Frag Sensei alles...',
      stop: 'Stopp',
      imageAttachError: 'Dieses Bild konnte nicht angehängt werden. Bitte erneut versuchen.',
    },
    tokenDetailsUi: {
      askAi: 'KI fragen',
      trade: 'Handeln',
      mcap: 'Mcap',
      dex: 'Dex',
      top10: 'Top 10',
      liq: 'Liq',
      snipper: 'Sniper',
      holders: 'Halter',
      dev: 'Dev',
      risk: 'Risiko',
    },
    receiveUi: {
      walletUnavailableTitle: 'Wallet-Adresse nicht verfügbar',
      walletUnavailableBody: 'Keine aktive Solana-Wallet-Adresse gefunden. Bitte entsperre oder erstelle deine Wallet, bevor du Gelder empfängst.',
      returnToPortfolio: 'Zurück zum Portfolio',
      bankOrCard: 'Bank oder Karte',
      bridge: 'Bridge',
    },
    networkUi: {
      title: 'Internetproblem erkannt',
      body: 'Keine Internetverbindung. Bitte überprüfe dein Netzwerk oder wechsle zu einer stabilen Verbindung und versuche es erneut.',
    },
  },
  es: {
    portfolioUi: {
      receive: 'Recibir',
      send: 'Enviar',
      swap: 'Intercambiar',
      tokens: 'Tokens',
      collectibles: 'Coleccionables',
      predictions: 'Predicciones',
      walletUnavailableTitle: 'Billetera no disponible',
      walletUnavailableMessage: 'No se encontró una dirección de billetera activa. Inicializa o desbloquea tu billetera.',
      noCollectiblesTitle: 'No se encontraron coleccionables',
      noCollectiblesSubtitle: 'Los NFT y coleccionables que poseas aparecerán aquí.',
      noPredictionsTitle: 'Sin posiciones de predicción',
      noPredictionsSubtitle: 'Tus posiciones activas en mercados de predicción aparecerán aquí.',
      noTokensTitle: 'No se encontraron tokens',
      noTokensSubtitle: 'Los tokens que poseas aparecerán aquí.',
    },
    discoverUi: {
      searchPlaceholder: 'Buscar',
      trending: 'Tendencias',
      nothingToShow: 'Nada que mostrar por ahora.',
      noResultsMatching: 'Sin resultados para "{{query}}".',
      noTokensFound: 'No se encontraron tokens',
      noPerpsFound: 'No se encontraron mercados perp',
      noPredictionsFound: 'No se encontraron mercados de predicción',
      noDappsFound: 'No se encontraron dApps',
      sections: { tokens: 'Tokens', predict: 'Mercados de Predicción', perps: 'Perps', dapps: 'dApps' },
      tokenTabs: { trending: 'Tendencias', bookmarked: 'Guardados', volume: 'Volumen', stocks: 'Acciones', marketCap: 'Cap. Mercado', new: 'Nuevo' },
      dappCategories: { all: 'Todo', defi: 'DeFi', tools: 'Herramientas', marketplace: 'Mercado', trading: 'Trading' },
      predictCategories: { all: 'Todo', politics: 'Política', crypto: 'Cripto', sports: 'Deportes', culture: 'Cultura', esports: 'Esports', economics: 'Economía', tech: 'Tecnología', finance: 'Finanzas', weather: 'Clima', mentions: 'Menciones' },
    },
    agentUi: {
      assets: 'Activos',
      activity: 'Actividad',
      couldNotLoad: 'No se pudieron cargar los agentes',
      noAgentsYet: 'Aún no hay agentes',
      tapToCreate: 'Toca + para crear tu primer agente de trading.',
      noChatsYet: 'Aún no hay chats',
      startNewChat: 'Inicia un nuevo chat con Otaku AI.',
    },
    chatUi: {
      placeholder: 'Pregunta a Sensei lo que sea...',
      stop: 'Detener',
      imageAttachError: 'No se pudo adjuntar esta imagen. Inténtalo de nuevo.',
    },
    tokenDetailsUi: {
      askAi: 'Preguntar a IA',
      trade: 'Operar',
      mcap: 'Cap.',
      dex: 'Dex',
      top10: 'Top 10',
      liq: 'Liq.',
      snipper: 'Sniper',
      holders: 'Titulares',
      dev: 'Dev',
      risk: 'Riesgo',
    },
    receiveUi: {
      walletUnavailableTitle: 'Dirección de billetera no disponible',
      walletUnavailableBody: 'No se encontró una dirección de billetera Solana activa. Desbloquea o crea tu billetera antes de recibir fondos.',
      returnToPortfolio: 'Volver al portafolio',
      bankOrCard: 'Banco o Tarjeta',
      bridge: 'Puente',
    },
    networkUi: {
      title: 'Problema de conexión detectado',
      body: 'Sin conexión a internet. Verifica tu red o cambia a una conexión estable e inténtalo de nuevo.',
    },
  },
  fr: {
    portfolioUi: {
      receive: 'Recevoir',
      send: 'Envoyer',
      swap: 'Échanger',
      tokens: 'Jetons',
      collectibles: 'Objets',
      predictions: 'Prédictions',
      walletUnavailableTitle: 'Portefeuille indisponible',
      walletUnavailableMessage: 'Aucune adresse de portefeuille active trouvée. Veuillez initialiser ou déverrouiller votre portefeuille.',
      noCollectiblesTitle: 'Aucun objet trouvé',
      noCollectiblesSubtitle: 'Vos NFT et objets de collection apparaîtront ici.',
      noPredictionsTitle: 'Aucune position de prédiction',
      noPredictionsSubtitle: 'Vos positions actives sur les marchés de prédiction apparaîtront ici.',
      noTokensTitle: 'Aucun jeton trouvé',
      noTokensSubtitle: 'Les jetons que vous possédez apparaîtront ici.',
    },
    discoverUi: {
      searchPlaceholder: 'Rechercher',
      trending: 'Tendances',
      nothingToShow: 'Rien à afficher pour le moment.',
      noResultsMatching: 'Aucun résultat pour "{{query}}".',
      noTokensFound: 'Aucun jeton trouvé',
      noPerpsFound: 'Aucun marché perp trouvé',
      noPredictionsFound: 'Aucun marché de prédiction trouvé',
      noDappsFound: 'Aucune dApp trouvée',
      sections: { tokens: 'Jetons', predict: 'Marchés de Prédiction', perps: 'Perps', dapps: 'dApps' },
      tokenTabs: { trending: 'Tendances', bookmarked: 'Favoris', volume: 'Volume', stocks: 'Actions', marketCap: 'Cap. Boursière', new: 'Nouveau' },
      dappCategories: { all: 'Tout', defi: 'DeFi', tools: 'Outils', marketplace: 'Marché', trading: 'Trading' },
      predictCategories: { all: 'Tout', politics: 'Politique', crypto: 'Crypto', sports: 'Sports', culture: 'Culture', esports: 'Esports', economics: 'Économie', tech: 'Tech', finance: 'Finance', weather: 'Météo', mentions: 'Mentions' },
    },
    agentUi: {
      assets: 'Actifs',
      activity: 'Activité',
      couldNotLoad: 'Impossible de charger les agents',
      noAgentsYet: "Pas encore d'agents",
      tapToCreate: 'Appuyez sur + pour créer votre premier agent de trading.',
      noChatsYet: 'Pas encore de discussions',
      startNewChat: 'Démarrez une nouvelle discussion avec Otaku AI.',
    },
    chatUi: {
      placeholder: 'Demandez anything à Sensei...',
      stop: 'Arrêter',
      imageAttachError: "Cette image n'a pas pu être jointe. Veuillez réessayer.",
    },
    tokenDetailsUi: {
      askAi: "Demander à l'IA",
      trade: 'Échanger',
      mcap: 'Mcap',
      dex: 'Dex',
      top10: 'Top 10',
      liq: 'Liq',
      snipper: 'Sniper',
      holders: 'Détenteurs',
      dev: 'Dev',
      risk: 'Risque',
    },
    receiveUi: {
      walletUnavailableTitle: 'Adresse du portefeuille indisponible',
      walletUnavailableBody: 'Aucune adresse Solana active trouvée. Veuillez déverrouiller ou créer votre portefeuille avant de recevoir des fonds.',
      returnToPortfolio: 'Retour au portefeuille',
      bankOrCard: 'Banque ou Carte',
      bridge: 'Pont',
    },
    networkUi: {
      title: 'Problème internet détecté',
      body: 'Aucune connexion internet. Vérifiez votre réseau ou passez à une connexion stable et réessayez.',
    },
  },
  hi: {
    portfolioUi: {
      receive: 'प्राप्त करें',
      send: 'भेजें',
      swap: 'स्वैप',
      tokens: 'टोकन',
      collectibles: 'संग्रहणीय',
      predictions: 'भविष्यवाणियां',
      walletUnavailableTitle: 'वॉलेट अनुपलब्ध',
      walletUnavailableMessage: 'कोई सक्रिय वॉलेट पता नहीं मिला। कृपया अपना वॉलेट अनलॉक या शुरू करें।',
      noCollectiblesTitle: 'कोई संग्रहणीय नहीं मिला',
      noCollectiblesSubtitle: 'आपके पास मौजूद NFT और संग्रहणीय यहां दिखाई देंगे।',
      noPredictionsTitle: 'कोई भविष्यवाणी स्थिति नहीं',
      noPredictionsSubtitle: 'आपकी सक्रिय भविष्यवाणी बाज़ार स्थितियां यहां दिखाई देंगी।',
      noTokensTitle: 'कोई टोकन नहीं मिला',
      noTokensSubtitle: 'आपके पास मौजूद टोकन यहां दिखाई देंगे।',
    },
    discoverUi: {
      searchPlaceholder: 'खोजें',
      trending: 'ट्रेंडिंग',
      nothingToShow: 'अभी दिखाने के लिए कुछ नहीं है।',
      noResultsMatching: '"{{query}}" से मेल खाने वाला कोई परिणाम नहीं।',
      noTokensFound: 'कोई टोकन नहीं मिला',
      noPerpsFound: 'कोई पप बाज़ार नहीं मिला',
      noPredictionsFound: 'कोई भविष्यवाणी बाज़ार नहीं मिला',
      noDappsFound: 'कोई dApp नहीं मिला',
      sections: { tokens: 'टोकन', predict: 'भविष्यवाणी बाज़ार', perps: 'पर्प्स', dapps: 'dApps' },
      tokenTabs: { trending: 'ट्रेंडिंग', bookmarked: 'बुकमार्क', volume: 'वॉल्यूम', stocks: 'स्टॉक्स', marketCap: 'मार्केट कैप', new: 'नया' },
      dappCategories: { all: 'सभी', defi: 'DeFi', tools: 'टूल्स', marketplace: 'मार्केटप्लेस', trading: 'ट्रेडिंग' },
      predictCategories: { all: 'सभी', politics: 'राजनीति', crypto: 'क्रिप्टो', sports: 'खेल', culture: 'संस्कृति', esports: 'ई-स्पोर्ट्स', economics: 'अर्थशास्त्र', tech: 'टेक', finance: 'वित्त', weather: 'मौसम', mentions: 'उल्लेख' },
    },
    agentUi: {
      assets: 'संपत्ति',
      activity: 'गतिविधि',
      couldNotLoad: 'एजेंट लोड नहीं हो सके',
      noAgentsYet: 'अभी कोई एजेंट नहीं',
      tapToCreate: 'अपना पहला ट्रेडिंग एजेंट बनाने के लिए + टैप करें।',
      noChatsYet: 'अभी कोई चैट नहीं',
      startNewChat: 'Otaku AI के साथ नई चैट शुरू करें।',
    },
    chatUi: {
      placeholder: 'सेंसेई से कुछ भी पूछें...',
      stop: 'रोकें',
      imageAttachError: 'यह छवि संलग्न नहीं हो सकी। कृपया पुनः प्रयास करें।',
    },
    tokenDetailsUi: {
      askAi: 'AI से पूछें',
      trade: 'ट्रेड',
      mcap: 'Mcap',
      dex: 'Dex',
      top10: 'शीर्ष 10',
      liq: 'तरलता',
      snipper: 'स्नाइपर',
      holders: 'धारक',
      dev: 'डेव',
      risk: 'जोखिम',
    },
    receiveUi: {
      walletUnavailableTitle: 'वॉलेट पता अनुपलब्ध',
      walletUnavailableBody: 'कोई सक्रिय Solana वॉलेट पता नहीं मिला। फंड प्राप्त करने से पहले कृपया अपना वॉलेट अनलॉक या बनाएं।',
      returnToPortfolio: 'पोर्टफोलियो पर लौटें',
      bankOrCard: 'बैंक या कार्ड',
      bridge: 'ब्रिज',
    },
    networkUi: {
      title: 'इंटरनेट समस्या का पता चला',
      body: 'कोई इंटरनेट कनेक्शन नहीं है। कृपया अपना नेटवर्क जांचें या स्थिर कनेक्शन पर स्विच करें।',
    },
  },
  ko: {
    portfolioUi: {
      receive: '받기',
      send: '보내기',
      swap: '스왑',
      tokens: '토큰',
      collectibles: '수집품',
      predictions: '예측',
      walletUnavailableTitle: '지갑 사용 불가',
      walletUnavailableMessage: '활성 지갑 주소를 찾을 수 없습니다. 지갑을 초기화하거나 잠금을 해제하세요.',
      noCollectiblesTitle: '수집품이 없습니다',
      noCollectiblesSubtitle: '보유한 NFT 및 수집품이 여기에 표시됩니다.',
      noPredictionsTitle: '예측 포지션 없음',
      noPredictionsSubtitle: '활성 Jupiter 예측 시장 포지션이 여기에 표시됩니다.',
      noTokensTitle: '토큰이 없습니다',
      noTokensSubtitle: '보유한 토큰이 여기에 표시됩니다.',
    },
    discoverUi: {
      searchPlaceholder: '검색',
      trending: '인기',
      nothingToShow: '지금 표시할 내용이 없습니다.',
      noResultsMatching: '"{{query}}"에 대한 검색 결과가 없습니다.',
      noTokensFound: '토큰을 찾을 수 없습니다',
      noPerpsFound: '무기한 선물 시장을 찾을 수 없습니다',
      noPredictionsFound: '예측 시장을 찾을 수 없습니다',
      noDappsFound: 'dApp을 찾을 수 없습니다',
      sections: { tokens: '토큰', predict: '예측 시장', perps: '선물', dapps: 'dApps' },
      tokenTabs: { trending: '인기', bookmarked: '북마크', volume: '거래량', stocks: '주식', marketCap: '시가총액', new: '신규' },
      dappCategories: { all: '전체', defi: 'DeFi', tools: '도구', marketplace: '마켓플레이스', trading: '거래' },
      predictCategories: { all: '전체', politics: '정치', crypto: '크립토', sports: '스포츠', culture: '문화', esports: '이스포츠', economics: '경제', tech: '테크', finance: '금융', weather: '날씨', mentions: '언급' },
    },
    agentUi: {
      assets: '자산',
      activity: '활동',
      couldNotLoad: '에이전트를 불러올 수 없습니다',
      noAgentsYet: '아직 에이전트가 없습니다',
      tapToCreate: '+ 를 눌러 첫 번째 트레이딩 에이전트를 만드세요.',
      noChatsYet: '아직 채팅이 없습니다',
      startNewChat: 'Otaku AI와 새 채팅을 시작하세요.',
    },
    chatUi: {
      placeholder: '센세이에게 무엇이든 물어보세요...',
      stop: '중지',
      imageAttachError: '이 이미지를 첨부할 수 없습니다. 다시 시도해주세요.',
    },
    tokenDetailsUi: {
      askAi: 'AI에게 묻기',
      trade: '거래',
      mcap: '시가총액',
      dex: 'Dex',
      top10: '상위 10',
      liq: '유동성',
      snipper: '스나이퍼',
      holders: '보유자',
      dev: '개발자',
      risk: '위험도',
    },
    receiveUi: {
      walletUnavailableTitle: '지갑 주소 사용 불가',
      walletUnavailableBody: '활성 Solana 지갑 주소를 찾을 수 없습니다. 자금을 받기 전에 지갑을 잠금 해제하거나 생성하세요.',
      returnToPortfolio: '포트폴리오로 돌아가기',
      bankOrCard: '은행 또는 카드',
      bridge: '브릿지',
    },
    networkUi: {
      title: '인터넷 연결 문제 감지됨',
      body: '인터넷 연결이 없습니다. 네트워크를 확인하거나 안정적인 연결로 전환한 후 다시 시도하세요.',
    },
  },
  pt: {
    portfolioUi: {
      receive: 'Receber',
      send: 'Enviar',
      swap: 'Trocar',
      tokens: 'Tokens',
      collectibles: 'Colecionáveis',
      predictions: 'Previsões',
      walletUnavailableTitle: 'Carteira indisponível',
      walletUnavailableMessage: 'Nenhum endereço de carteira ativo encontrado. Inicialize ou desbloqueie sua carteira.',
      noCollectiblesTitle: 'Nenhum colecionável encontrado',
      noCollectiblesSubtitle: 'Seus NFTs e colecionáveis aparecerão aqui.',
      noPredictionsTitle: 'Sem posições de previsão',
      noPredictionsSubtitle: 'Suas posições ativas em mercados de previsão aparecerão aqui.',
      noTokensTitle: 'Nenhum token encontrado',
      noTokensSubtitle: 'Os tokens que você possui aparecerão aqui.',
    },
    discoverUi: {
      searchPlaceholder: 'Buscar',
      trending: 'Em alta',
      nothingToShow: 'Nada para mostrar no momento.',
      noResultsMatching: 'Nenhum resultado para "{{query}}".',
      noTokensFound: 'Nenhum token encontrado',
      noPerpsFound: 'Nenhum mercado perp encontrado',
      noPredictionsFound: 'Nenhum mercado de previsão encontrado',
      noDappsFound: 'Nenhum dApp encontrado',
      sections: { tokens: 'Tokens', predict: 'Mercados de Previsão', perps: 'Perps', dapps: 'dApps' },
      tokenTabs: { trending: 'Em alta', bookmarked: 'Salvos', volume: 'Volume', stocks: 'Ações', marketCap: 'Cap. Mercado', new: 'Novo' },
      dappCategories: { all: 'Tudo', defi: 'DeFi', tools: 'Ferramentas', marketplace: 'Mercado', trading: 'Trading' },
      predictCategories: { all: 'Tudo', politics: 'Política', crypto: 'Cripto', sports: 'Esportes', culture: 'Cultura', esports: 'Esports', economics: 'Economia', tech: 'Tech', finance: 'Finanças', weather: 'Clima', mentions: 'Menções' },
    },
    agentUi: {
      assets: 'Ativos',
      activity: 'Atividade',
      couldNotLoad: 'Não foi possível carregar os agentes',
      noAgentsYet: 'Nenhum agente ainda',
      tapToCreate: 'Toque em + para criar seu primeiro agente de trading.',
      noChatsYet: 'Nenhum chat ainda',
      startNewChat: 'Inicie um novo chat com a Otaku AI.',
    },
    chatUi: {
      placeholder: 'Pergunte qualquer coisa ao Sensei...',
      stop: 'Parar',
      imageAttachError: 'Não foi possível anexar esta imagem. Tente novamente.',
    },
    tokenDetailsUi: {
      askAi: 'Perguntar à IA',
      trade: 'Negociar',
      mcap: 'Mcap',
      dex: 'Dex',
      top10: 'Top 10',
      liq: 'Liq',
      snipper: 'Sniper',
      holders: 'Detentores',
      dev: 'Dev',
      risk: 'Risco',
    },
    receiveUi: {
      walletUnavailableTitle: 'Endereço da carteira indisponível',
      walletUnavailableBody: 'Nenhum endereço Solana ativo encontrado. Desbloqueie ou crie sua carteira antes de receber fundos.',
      returnToPortfolio: 'Voltar ao portfólio',
      bankOrCard: 'Banco ou Cartão',
      bridge: 'Ponte',
    },
    networkUi: {
      title: 'Problema de internet detectado',
      body: 'Sem conexão com a internet. Verifique sua rede ou mude para uma conexão estável e tente novamente.',
    },
  },
  ru: {
    portfolioUi: {
      receive: 'Получить',
      send: 'Отправить',
      swap: 'Обмен',
      tokens: 'Токены',
      collectibles: 'Коллекции',
      predictions: 'Прогнозы',
      walletUnavailableTitle: 'Кошелёк недоступен',
      walletUnavailableMessage: 'Активный адрес кошелька не найден. Инициализируйте или разблокируйте кошелёк.',
      noCollectiblesTitle: 'Коллекционные предметы не найдены',
      noCollectiblesSubtitle: 'Ваши NFT и коллекционные предметы появятся здесь.',
      noPredictionsTitle: 'Нет позиций прогнозов',
      noPredictionsSubtitle: 'Ваши активные позиции на рынках прогнозов появятся здесь.',
      noTokensTitle: 'Токены не найдены',
      noTokensSubtitle: 'Ваши токены появятся здесь.',
    },
    discoverUi: {
      searchPlaceholder: 'Поиск',
      trending: 'В тренде',
      nothingToShow: 'Сейчас нечего показать.',
      noResultsMatching: 'Нет результатов для "{{query}}".',
      noTokensFound: 'Токены не найдены',
      noPerpsFound: 'Бессрочные рынки не найдены',
      noPredictionsFound: 'Рынки прогнозов не найдены',
      noDappsFound: 'dApps не найдены',
      sections: { tokens: 'Токены', predict: 'Рынки прогнозов', perps: 'Перпы', dapps: 'dApps' },
      tokenTabs: { trending: 'В тренде', bookmarked: 'Избранное', volume: 'Объём', stocks: 'Акции', marketCap: 'Капитализация', new: 'Новые' },
      dappCategories: { all: 'Все', defi: 'DeFi', tools: 'Инструменты', marketplace: 'Маркет', trading: 'Трейдинг' },
      predictCategories: { all: 'Все', politics: 'Политика', crypto: 'Крипто', sports: 'Спорт', culture: 'Культура', esports: 'Киберспорт', economics: 'Экономика', tech: 'Технологии', finance: 'Финансы', weather: 'Погода', mentions: 'Упоминания' },
    },
    agentUi: {
      assets: 'Активы',
      activity: 'Активность',
      couldNotLoad: 'Не удалось загрузить агентов',
      noAgentsYet: 'Агентов пока нет',
      tapToCreate: 'Нажмите +, чтобы создать первого торгового агента.',
      noChatsYet: 'Чатов пока нет',
      startNewChat: 'Начните новый чат с Otaku AI.',
    },
    chatUi: {
      placeholder: 'Спросите Сэнсэя о чём угодно...',
      stop: 'Стоп',
      imageAttachError: 'Не удалось прикрепить изображение. Попробуйте снова.',
    },
    tokenDetailsUi: {
      askAi: 'Спросить ИИ',
      trade: 'Торговать',
      mcap: 'Кап.',
      dex: 'Dex',
      top10: 'Топ 10',
      liq: 'Ликв.',
      snipper: 'Снайпер',
      holders: 'Держатели',
      dev: 'Разраб.',
      risk: 'Риск',
    },
    receiveUi: {
      walletUnavailableTitle: 'Адрес кошелька недоступен',
      walletUnavailableBody: 'Активный адрес Solana не найден. Разблокируйте или создайте кошелёк перед получением средств.',
      returnToPortfolio: 'Вернуться в портфель',
      bankOrCard: 'Банк или карта',
      bridge: 'Мост',
    },
    networkUi: {
      title: 'Обнаружена проблема с интернетом',
      body: 'Нет подключения к интернету. Проверьте сеть или переключитесь на стабильное соединение и повторите попытку.',
    },
  },
  tr: {
    portfolioUi: {
      receive: 'Al',
      send: 'Gönder',
      swap: 'Takas',
      tokens: 'Tokenlar',
      collectibles: 'Koleksiyonlar',
      predictions: 'Tahminler',
      walletUnavailableTitle: 'Cüzdan Kullanılamıyor',
      walletUnavailableMessage: 'Aktif cüzdan adresi bulunamadı. Lütfen cüzdanınızı başlatın veya kilidini açın.',
      noCollectiblesTitle: 'Koleksiyon bulunamadı',
      noCollectiblesSubtitle: 'Sahip olduğunuz NFT ve koleksiyonlar burada görünür.',
      noPredictionsTitle: 'Tahmin pozisyonu yok',
      noPredictionsSubtitle: 'Aktif tahmin piyasası pozisyonlarınız burada görünür.',
      noTokensTitle: 'Token bulunamadı',
      noTokensSubtitle: 'Sahip olduğunuz tokenlar burada görünür.',
    },
    discoverUi: {
      searchPlaceholder: 'Ara',
      trending: 'Trend',
      nothingToShow: 'Şu anda gösterilecek bir şey yok.',
      noResultsMatching: '"{{query}}" ile eşleşen sonuç yok.',
      noTokensFound: 'Token bulunamadı',
      noPerpsFound: 'Perp piyasası bulunamadı',
      noPredictionsFound: 'Tahmin piyasası bulunamadı',
      noDappsFound: 'dApp bulunamadı',
      sections: { tokens: 'Tokenlar', predict: 'Tahmin Piyasaları', perps: 'Perps', dapps: 'dApps' },
      tokenTabs: { trending: 'Trend', bookmarked: 'Kayıtlı', volume: 'Hacim', stocks: 'Hisseler', marketCap: 'Piyasa Değeri', new: 'Yeni' },
      dappCategories: { all: 'Tümü', defi: 'DeFi', tools: 'Araçlar', marketplace: 'Pazar', trading: 'Alım Satım' },
      predictCategories: { all: 'Tümü', politics: 'Siyaset', crypto: 'Kripto', sports: 'Spor', culture: 'Kültür', esports: 'Espor', economics: 'Ekonomi', tech: 'Teknoloji', finance: 'Finans', weather: 'Hava Durumu', mentions: 'Bahsetmeler' },
    },
    agentUi: {
      assets: 'Varlıklar',
      activity: 'Etkinlik',
      couldNotLoad: 'Ajanlar yüklenemedi',
      noAgentsYet: 'Henüz ajan yok',
      tapToCreate: 'İlk ticaret ajanınızı oluşturmak için + dokunun.',
      noChatsYet: 'Henüz sohbet yok',
      startNewChat: 'Otaku AI ile yeni bir sohbet başlatın.',
    },
    chatUi: {
      placeholder: 'Sensei’ye her şeyi sor...',
      stop: 'Durdur',
      imageAttachError: 'Bu görsel eklenemedi. Lütfen tekrar deneyin.',
    },
    tokenDetailsUi: {
      askAi: 'AI’ya Sor',
      trade: 'İşlem Yap',
      mcap: 'Piyasa D.',
      dex: 'Dex',
      top10: 'İlk 10',
      liq: 'Likidite',
      snipper: 'Sniper',
      holders: 'Sahipler',
      dev: 'Geliştirici',
      risk: 'Risk',
    },
    receiveUi: {
      walletUnavailableTitle: 'Cüzdan Adresi Kullanılamıyor',
      walletUnavailableBody: 'Aktif Solana cüzdan adresi bulunamadı. Fon almadan önce cüzdanınızın kilidini açın veya oluşturun.',
      returnToPortfolio: 'Portföye Dön',
      bankOrCard: 'Banka veya Kart',
      bridge: 'Köprü',
    },
    networkUi: {
      title: 'İnternet sorunu algılandı',
      body: 'İnternet bağlantısı yok. Lütfen ağınızı kontrol edin veya kararlı bir bağlantıya geçip tekrar deneyin.',
    },
  },
  ur: {
    portfolioUi: {
      receive: 'وصول کریں',
      send: 'بھیجیں',
      swap: 'سویپ',
      tokens: 'ٹوکنز',
      collectibles: 'کلیکٹیبلز',
      predictions: 'پیش گوئیاں',
      walletUnavailableTitle: 'والٹ دستیاب نہیں',
      walletUnavailableMessage: 'کوئی فعال والٹ پتہ نہیں ملا۔ براہ کرم اپنا والٹ کھولیں یا شروع کریں۔',
      noCollectiblesTitle: 'کوئی کلیکٹیبلز نہیں ملے',
      noCollectiblesSubtitle: 'آپ کے NFTs اور کلیکٹیبلز یہاں ظاہر ہوں گے۔',
      noPredictionsTitle: 'کوئی پیش گوئی پوزیشن نہیں',
      noPredictionsSubtitle: 'آپ کی فعال پیش گوئی مارکیٹ پوزیشنز یہاں ظاہر ہوں گی۔',
      noTokensTitle: 'کوئی ٹوکنز نہیں ملے',
      noTokensSubtitle: 'آپ کے ٹوکنز یہاں ظاہر ہوں گے۔',
    },
    discoverUi: {
      searchPlaceholder: 'تلاش کریں',
      trending: 'ٹرینڈنگ',
      nothingToShow: 'اس وقت دکھانے کے لیے کچھ نہیں ہے۔',
      noResultsMatching: '"{{query}}" سے میل کھاتا کوئی نتیجہ نہیں۔',
      noTokensFound: 'کوئی ٹوکنز نہیں ملے',
      noPerpsFound: 'کوئی پرپ مارکیٹس نہیں ملیں',
      noPredictionsFound: 'کوئی پیش گوئی مارکیٹس نہیں ملیں',
      noDappsFound: 'کوئی dApps نہیں ملیں',
      sections: { tokens: 'ٹوکنز', predict: 'پیش گوئی مارکیٹس', perps: 'پرپس', dapps: 'dApps' },
      tokenTabs: { trending: 'ٹرینڈنگ', bookmarked: 'محفوظ شدہ', volume: 'حجم', stocks: 'اسٹاکس', marketCap: 'مارکیٹ کیپ', new: 'نیا' },
      dappCategories: { all: 'سب', defi: 'DeFi', tools: 'ٹولز', marketplace: 'مارکیٹ پلیس', trading: 'ٹریڈنگ' },
      predictCategories: { all: 'سب', politics: 'سیاست', crypto: 'کرپٹو', sports: 'کھیل', culture: 'ثقافت', esports: 'ای اسپورٹس', economics: 'معیشت', tech: 'ٹیک', finance: 'مالیات', weather: 'موسم', mentions: 'تذکرے' },
    },
    agentUi: {
      assets: 'اثاثے',
      activity: 'سرگرمی',
      couldNotLoad: 'ایجنٹس لوڈ نہیں ہو سکے',
      noAgentsYet: 'ابھی کوئی ایجنٹ نہیں',
      tapToCreate: 'اپنا پہلا ٹریڈنگ ایجنٹ بنانے کے لیے + دبائیں۔',
      noChatsYet: 'ابھی کوئی چیٹ نہیں',
      startNewChat: 'Otaku AI کے ساتھ نئی چیٹ شروع کریں۔',
    },
    chatUi: {
      placeholder: 'سینسی سے کچھ بھی پوچھیں...',
      stop: 'روکیں',
      imageAttachError: 'یہ تصویر منسلک نہیں ہو سکی۔ براہ کرم دوبارہ کوشش کریں۔',
    },
    tokenDetailsUi: {
      askAi: 'AI سے پوچھیں',
      trade: 'ٹریڈ',
      mcap: 'مارکیٹ کیپ',
      dex: 'Dex',
      top10: 'ٹاپ 10',
      liq: 'لیکویڈیٹی',
      snipper: 'سنائپر',
      holders: 'ہولڈرز',
      dev: 'ڈیولپر',
      risk: 'خطرہ',
    },
    receiveUi: {
      walletUnavailableTitle: 'والٹ پتہ دستیاب نہیں',
      walletUnavailableBody: 'کوئی فعال Solana والٹ پتہ نہیں ملا۔ فنڈز وصول کرنے سے پہلے والٹ کھولیں یا بنائیں۔',
      returnToPortfolio: 'پورٹ فولیو پر واپس جائیں',
      bankOrCard: 'بینک یا کارڈ',
      bridge: 'برج',
    },
    networkUi: {
      title: 'انٹرنیٹ کا مسئلہ معلوم ہوا',
      body: 'کوئی انٹرنیٹ کنکشن نہیں ہے۔ براہ کرم اپنا نیٹ ورک چیک کریں یا مستحکم کنکشن پر سوئچ کریں۔',
    },
  },
  vi: {
    portfolioUi: {
      receive: 'Nhận',
      send: 'Gửi',
      swap: 'Hoán đổi',
      tokens: 'Token',
      collectibles: 'Bộ sưu tập',
      predictions: 'Dự đoán',
      walletUnavailableTitle: 'Ví không khả dụng',
      walletUnavailableMessage: 'Không tìm thấy địa chỉ ví hoạt động. Vui lòng khởi tạo hoặc mở khóa ví của bạn.',
      noCollectiblesTitle: 'Không tìm thấy bộ sưu tập',
      noCollectiblesSubtitle: 'NFT và vật phẩm sưu tầm bạn sở hữu sẽ hiển thị ở đây.',
      noPredictionsTitle: 'Không có vị thế dự đoán',
      noPredictionsSubtitle: 'Các vị thế thị trường dự đoán đang hoạt động của bạn sẽ hiển thị ở đây.',
      noTokensTitle: 'Không tìm thấy token',
      noTokensSubtitle: 'Các token bạn sở hữu sẽ hiển thị ở đây.',
    },
    discoverUi: {
      searchPlaceholder: 'Tìm kiếm',
      trending: 'Thịnh hành',
      nothingToShow: 'Hiện không có gì để hiển thị.',
      noResultsMatching: 'Không có kết quả cho "{{query}}".',
      noTokensFound: 'Không tìm thấy token',
      noPerpsFound: 'Không tìm thấy thị trường perp',
      noPredictionsFound: 'Không tìm thấy thị trường dự đoán',
      noDappsFound: 'Không tìm thấy dApp',
      sections: { tokens: 'Token', predict: 'Thị trường dự đoán', perps: 'Perps', dapps: 'dApps' },
      tokenTabs: { trending: 'Thịnh hành', bookmarked: 'Đã lưu', volume: 'Khối lượng', stocks: 'Cổ phiếu', marketCap: 'Vốn hóa', new: 'Mới' },
      dappCategories: { all: 'Tất cả', defi: 'DeFi', tools: 'Công cụ', marketplace: 'Chợ', trading: 'Giao dịch' },
      predictCategories: { all: 'Tất cả', politics: 'Chính trị', crypto: 'Crypto', sports: 'Thể thao', culture: 'Văn hóa', esports: 'Esports', economics: 'Kinh tế', tech: 'Công nghệ', finance: 'Tài chính', weather: 'Thời tiết', mentions: 'Đề cập' },
    },
    agentUi: {
      assets: 'Tài sản',
      activity: 'Hoạt động',
      couldNotLoad: 'Không thể tải tác nhân',
      noAgentsYet: 'Chưa có tác nhân nào',
      tapToCreate: 'Nhấn + để tạo tác nhân giao dịch đầu tiên của bạn.',
      noChatsYet: 'Chưa có cuộc trò chuyện',
      startNewChat: 'Bắt đầu cuộc trò chuyện mới với Otaku AI.',
    },
    chatUi: {
      placeholder: 'Hỏi Sensei bất cứ điều gì...',
      stop: 'Dừng',
      imageAttachError: 'Không thể đính kèm hình ảnh này. Vui lòng thử lại.',
    },
    tokenDetailsUi: {
      askAi: 'Hỏi AI',
      trade: 'Giao dịch',
      mcap: 'Vốn hóa',
      dex: 'Dex',
      top10: 'Top 10',
      liq: 'Thanh khoản',
      snipper: 'Sniper',
      holders: 'Người nắm giữ',
      dev: 'Dev',
      risk: 'Rủi ro',
    },
    receiveUi: {
      walletUnavailableTitle: 'Địa chỉ ví không khả dụng',
      walletUnavailableBody: 'Không tìm thấy địa chỉ ví Solana hoạt động. Vui lòng mở khóa hoặc tạo ví trước khi nhận tiền.',
      returnToPortfolio: 'Quay lại danh mục',
      bankOrCard: 'Ngân hàng hoặc Thẻ',
      bridge: 'Cầu nối',
    },
    networkUi: {
      title: 'Phát hiện sự cố internet',
      body: 'Không có kết nối internet. Vui lòng kiểm tra mạng hoặc chuyển sang kết nối ổn định rồi thử lại.',
    },
  },
  zh: {
    portfolioUi: {
      receive: '接收',
      send: '发送',
      swap: '兑换',
      tokens: '代币',
      collectibles: '藏品',
      predictions: '预测',
      walletUnavailableTitle: '钱包不可用',
      walletUnavailableMessage: '未找到活跃的钱包地址。请初始化或解锁您的钱包。',
      noCollectiblesTitle: '未找到藏品',
      noCollectiblesSubtitle: '您拥有的 NFT 和藏品将显示在这里。',
      noPredictionsTitle: '暂无预测持仓',
      noPredictionsSubtitle: '您活跃的预测市场持仓将显示在这里。',
      noTokensTitle: '未找到代币',
      noTokensSubtitle: '您拥有的代币将显示在这里。',
    },
    discoverUi: {
      searchPlaceholder: '搜索',
      trending: '热门',
      nothingToShow: '暂无内容显示。',
      noResultsMatching: '没有匹配 "{{query}}" 的结果。',
      noTokensFound: '未找到代币',
      noPerpsFound: '未找到永续合约市场',
      noPredictionsFound: '未找到预测市场',
      noDappsFound: '未找到 dApp',
      sections: { tokens: '代币', predict: '预测市场', perps: '永续合约', dapps: 'dApps' },
      tokenTabs: { trending: '热门', bookmarked: '收藏', volume: '交易量', stocks: '股票', marketCap: '市值', new: '最新' },
      dappCategories: { all: '全部', defi: 'DeFi', tools: '工具', marketplace: '市场', trading: '交易' },
      predictCategories: { all: '全部', politics: '政治', crypto: '加密', sports: '体育', culture: '文化', esports: '电竞', economics: '经济', tech: '科技', finance: '金融', weather: '天气', mentions: '提及' },
    },
    agentUi: {
      assets: '资产',
      activity: '活动',
      couldNotLoad: '无法加载代理',
      noAgentsYet: '暂无代理',
      tapToCreate: '点击 + 创建您的第一个交易代理。',
      noChatsYet: '暂无对话',
      startNewChat: '与 Otaku AI 开始新对话。',
    },
    chatUi: {
      placeholder: '向 Sensei 提问任何问题...',
      stop: '停止',
      imageAttachError: '无法附加此图片，请重试。',
    },
    tokenDetailsUi: {
      askAi: '询问 AI',
      trade: '交易',
      mcap: '市值',
      dex: 'Dex',
      top10: '前 10',
      liq: '流动性',
      snipper: '狙击',
      holders: '持有者',
      dev: '开发者',
      risk: '风险',
    },
    receiveUi: {
      walletUnavailableTitle: '钱包地址不可用',
      walletUnavailableBody: '未找到活跃的 Solana 钱包地址。接收资金前请先解锁或创建钱包。',
      returnToPortfolio: '返回资产组合',
      bankOrCard: '银行卡或信用卡',
      bridge: '跨链桥',
    },
    networkUi: {
      title: '检测到网络问题',
      body: '没有网络连接。请检查您的网络或切换到稳定连接后重试。',
    },
  },
};
