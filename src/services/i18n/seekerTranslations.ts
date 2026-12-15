export type SupportedLanguage =
  | 'en'
  | 'ar'
  | 'de'
  | 'es'
  | 'fr'
  | 'hi'
  | 'ko'
  | 'pt'
  | 'ru'
  | 'tr'
  | 'ur'
  | 'vi'
  | 'zh';

export type SeekerLocaleStrings = {
  tabs: {
    home: string;
    agent: string;
    discover: string;
    profile: string;
  };
  profileSettings: {
    tabs: {
      general: string;
      notifications: string;
      display: string;
    };
    username: {
      title: string;
      subtitle: string;
      placeholder: string;
    };
    language: {
      title: string;
      subtitle: string;
      modalTitle: string;
    };
    currency: {
      title: string;
      subtitle: string;
      modalTitle: string;
    };
    autoRefresh: {
      title: string;
      subtitle: string;
    };
    soundEffects: {
      title: string;
      subtitle: string;
    };
    hapticFeedback: {
      title: string;
      subtitle: string;
    };
    pushNotifications: {
      title: string;
      subtitle: string;
    };
    transactionAlerts: {
      title: string;
      subtitle: string;
    };
    marketAlerts: {
      title: string;
      subtitle: string;
    };
    securityAlerts: {
      title: string;
      subtitle: string;
    };
    hideSmallBalances: {
      title: string;
      subtitle: string;
    };
    compactMode: {
      title: string;
      subtitle: string;
    };
  };
};

export const SEEKER_TRANSLATIONS: Record<SupportedLanguage, SeekerLocaleStrings> = {
  en: {
    tabs: {
      home: 'Home',
      agent: 'Agent',
      discover: 'Discover',
      profile: 'Profile',
    },
    profileSettings: {
      tabs: {
        general: 'General',
        notifications: 'Notifications',
        display: 'Display',
      },
      username: {
        title: 'Username',
        subtitle: 'Your display name in the app',
        placeholder: 'Enter username',
      },
      language: {
        title: 'Language',
        subtitle: 'Choose your preferred display language',
        modalTitle: 'Language',
      },
      currency: {
        title: 'Default Currency',
        subtitle: 'Display balances and prices in your currency',
        modalTitle: 'Currency',
      },
      autoRefresh: {
        title: 'Auto-refresh Data',
        subtitle: 'Automatically fetch latest market and portfolio data',
      },
      soundEffects: {
        title: 'Sound Effects',
        subtitle: 'Play sounds for notifications and actions',
      },
      hapticFeedback: {
        title: 'Haptic Feedback',
        subtitle: 'Tactile vibration for actions and interactions',
      },
      pushNotifications: {
        title: 'Notifications',
        subtitle: 'Receive notifications for key wallet events',
      },
      transactionAlerts: {
        title: 'Transaction Alerts',
        subtitle: 'Get notified when transfers and swaps are confirmed',
      },
      marketAlerts: {
        title: 'Market Alerts',
        subtitle: 'Alerts for high volatility and trending tokens',
      },
      securityAlerts: {
        title: 'Security Alerts',
        subtitle: 'Instant alerts for authorization and Seed Vault activity',
      },
      hideSmallBalances: {
        title: 'Hide Small Balances',
        subtitle: 'Hide tokens and dust accounts under $1.00',
      },
      compactMode: {
        title: 'Compact Mode',
        subtitle: 'Reduce card heights to fit more content on screen',
      },
    },
  },
  ar: {
    tabs: {
      home: 'الرئيسية',
      agent: 'الوكيل',
      discover: 'استكشف',
      profile: 'ملفي',
    },
    profileSettings: {
      tabs: {
        general: 'عام',
        notifications: 'الإشعارات',
        display: 'العرض',
      },
      username: {
        title: 'اسم المستخدم',
        subtitle: 'اسم العرض الخاص بك في التطبيق',
        placeholder: 'أدخل اسم المستخدم',
      },
      language: {
        title: 'اللغة',
        subtitle: 'اختر لغة العرض المفضلة لديك',
        modalTitle: 'اللغة',
      },
      currency: {
        title: 'العملة الافتراضية',
        subtitle: 'اعرض الأرصدة والأسعار بعملتك',
        modalTitle: 'العملة',
      },
      autoRefresh: {
        title: 'تحديث تلقائي للبيانات',
        subtitle: 'جلب أحدث بيانات السوق والمحفظة تلقائياً',
      },
      soundEffects: {
        title: 'المؤثرات الصوتية',
        subtitle: 'تشغيل الأصوات للإشعارات والإجراءات',
      },
      hapticFeedback: {
        title: 'الاهتزاز التفاعلي',
        subtitle: 'اهتزاز لمسي للإجراءات والتفاعلات',
      },
      pushNotifications: {
        title: 'الإشعارات',
        subtitle: 'تلقي إشعارات لأحداث المحفظة الرئيسية',
      },
      transactionAlerts: {
        title: 'تنبيهات المعاملات',
        subtitle: 'احصل على إشعار عند تأكيد التحويلات والمبادلات',
      },
      marketAlerts: {
        title: 'تنبيهات السوق',
        subtitle: 'تنبيهات للتقلبات العالية والرموز الرائجة',
      },
      securityAlerts: {
        title: 'تنبيهات الأمان',
        subtitle: 'تنبيهات فورية لنشاط التفويض و Seed Vault',
      },
      hideSmallBalances: {
        title: 'إخفاء الأرصدة الصغيرة',
        subtitle: 'إخفاء الرموز والحسابات الأقل من $1.00',
      },
      compactMode: {
        title: 'الوضع المضغوط',
        subtitle: 'تقليل ارتفاع البطاقات لعرض محتوى أكثر',
      },
    },
  },
  de: {
    tabs: {
      home: 'Start',
      agent: 'Agent',
      discover: 'Entdecken',
      profile: 'Profil',
    },
    profileSettings: {
      tabs: {
        general: 'Allgemein',
        notifications: 'Mitteilungen',
        display: 'Anzeige',
      },
      username: {
        title: 'Benutzername',
        subtitle: 'Dein Anzeigename in der App',
        placeholder: 'Benutzernamen eingeben',
      },
      language: {
        title: 'Sprache',
        subtitle: 'Wähle deine bevorzugte Anzeigesprache',
        modalTitle: 'Sprache',
      },
      currency: {
        title: 'Standardwährung',
        subtitle: 'Guthaben und Preise in deiner Währung anzeigen',
        modalTitle: 'Währung',
      },
      autoRefresh: {
        title: 'Daten automatisch aktualisieren',
        subtitle: 'Neueste Markt- und Portfoliodaten automatisch abrufen',
      },
      soundEffects: {
        title: 'Soundeffekte',
        subtitle: 'Töne für Benachrichtigungen und Aktionen abspielen',
      },
      hapticFeedback: {
        title: 'Haptisches Feedback',
        subtitle: 'Taktile Vibration bei Aktionen und Interaktionen',
      },
      pushNotifications: {
        title: 'Mitteilungen',
        subtitle: 'Benachrichtigungen für wichtige Wallet-Ereignisse erhalten',
      },
      transactionAlerts: {
        title: 'Transaktionswarnungen',
        subtitle: 'Benachrichtigung bei bestätigten Transfers und Swaps',
      },
      marketAlerts: {
        title: 'Marktwarnungen',
        subtitle: 'Hinweise bei hoher Volatilität und Trend-Tokens',
      },
      securityAlerts: {
        title: 'Sicherheitswarnungen',
        subtitle: 'Sofortige Warnungen bei Autorisierung und Seed Vault',
      },
      hideSmallBalances: {
        title: 'Kleine Guthaben ausblenden',
        subtitle: 'Tokens und Restbeträge unter $1.00 ausblenden',
      },
      compactMode: {
        title: 'Kompaktmodus',
        subtitle: 'Kartenhöhen verringern, um mehr Inhalt anzuzeigen',
      },
    },
  },
  es: {
    tabs: {
      home: 'Inicio',
      agent: 'Agente',
      discover: 'Descubrir',
      profile: 'Perfil',
    },
    profileSettings: {
      tabs: {
        general: 'General',
        notifications: 'Notificaciones',
        display: 'Pantalla',
      },
      username: {
        title: 'Nombre de usuario',
        subtitle: 'Tu nombre visible en la aplicación',
        placeholder: 'Ingresa usuario',
      },
      language: {
        title: 'Idioma',
        subtitle: 'Elige tu idioma de visualización preferido',
        modalTitle: 'Idioma',
      },
      currency: {
        title: 'Moneda predeterminada',
        subtitle: 'Muestra saldos y precios en tu moneda',
        modalTitle: 'Moneda',
      },
      autoRefresh: {
        title: 'Actualizar datos automáticamente',
        subtitle: 'Obtener automáticamente los últimos datos de mercado y portafolio',
      },
      soundEffects: {
        title: 'Efectos de sonido',
        subtitle: 'Reproducir sonidos para notificaciones y acciones',
      },
      hapticFeedback: {
        title: 'Vibración háptica',
        subtitle: 'Vibración táctil para acciones e interacciones',
      },
      pushNotifications: {
        title: 'Notificaciones',
        subtitle: 'Recibe notificaciones de eventos clave de la billetera',
      },
      transactionAlerts: {
        title: 'Alertas de transacciones',
        subtitle: 'Recibe avisos cuando se confirmen envíos e intercambios',
      },
      marketAlerts: {
        title: 'Alertas de mercado',
        subtitle: 'Alertas de alta volatilidad y tokens en tendencia',
      },
      securityAlerts: {
        title: 'Alertas de seguridad',
        subtitle: 'Alertas instantáneas de autorización y Seed Vault',
      },
      hideSmallBalances: {
        title: 'Ocultar saldos pequeños',
        subtitle: 'Ocultar tokens y cuentas menores a $1.00',
      },
      compactMode: {
        title: 'Modo compacto',
        subtitle: 'Reducir la altura de las tarjetas para ver más contenido',
      },
    },
  },
  fr: {
    tabs: {
      home: 'Accueil',
      agent: 'Agent',
      discover: 'Découvrir',
      profile: 'Profil',
    },
    profileSettings: {
      tabs: {
        general: 'Général',
        notifications: 'Notifications',
        display: 'Affichage',
      },
      username: {
        title: "Nom d'utilisateur",
        subtitle: "Votre nom affiché dans l'application",
        placeholder: "Entrer un nom d'utilisateur",
      },
      language: {
        title: 'Langue',
        subtitle: "Choisissez votre langue d'affichage préférée",
        modalTitle: 'Langue',
      },
      currency: {
        title: 'Devise par défaut',
        subtitle: 'Afficher les soldes et prix dans votre devise',
        modalTitle: 'Devise',
      },
      autoRefresh: {
        title: 'Actualisation automatique',
        subtitle: 'Récupérer automatiquement les dernières données du marché',
      },
      soundEffects: {
        title: 'Effets sonores',
        subtitle: 'Jouer des sons pour les notifications et actions',
      },
      hapticFeedback: {
        title: 'Retour haptique',
        subtitle: 'Vibration tactile pour les actions et interactions',
      },
      pushNotifications: {
        title: 'Notifications',
        subtitle: 'Recevoir des alertes pour les événements clés du portefeuille',
      },
      transactionAlerts: {
        title: 'Alertes de transaction',
        subtitle: 'Être averti lors de la confirmation des transferts et swaps',
      },
      marketAlerts: {
        title: 'Alertes de marché',
        subtitle: 'Alertes pour forte volatilité et jetons tendance',
      },
      securityAlerts: {
        title: 'Alertes de sécurité',
        subtitle: "Alertes instantanées d'autorisation et d'activité Seed Vault",
      },
      hideSmallBalances: {
        title: 'Masquer les petits soldes',
        subtitle: 'Masquer les jetons et comptes sous $1.00',
      },
      compactMode: {
        title: 'Mode compact',
        subtitle: 'Réduire la hauteur des cartes pour afficher plus de contenu',
      },
    },
  },
  hi: {
    tabs: {
      home: 'होम',
      agent: 'एजेंट',
      discover: 'खोजें',
      profile: 'प्रोफ़ाइल',
    },
    profileSettings: {
      tabs: {
        general: 'सामान्य',
        notifications: 'सूचनाएं',
        display: 'डिस्प्ले',
      },
      username: {
        title: 'यूज़रनेम',
        subtitle: 'ऐप में आपका प्रदर्शित नाम',
        placeholder: 'यूज़रनेम दर्ज करें',
      },
      language: {
        title: 'भाषा',
        subtitle: 'अपनी पसंदीदा प्रदर्शन भाषा चुनें',
        modalTitle: 'भाषा',
      },
      currency: {
        title: 'डिफ़ॉल्ट मुद्रा',
        subtitle: 'अपनी मुद्रा में बैलेंस और कीमतें देखें',
        modalTitle: 'मुद्रा',
      },
      autoRefresh: {
        title: 'डेटा स्वतः रीफ़्रेश',
        subtitle: 'नवीनतम बाज़ार और पोर्टफोलियो डेटा अपने आप लाएं',
      },
      soundEffects: {
        title: 'ध्वनि प्रभाव',
        subtitle: 'सूचनाओं और कार्यों के लिए ध्वनि चलाएं',
      },
      hapticFeedback: {
        title: 'हैप्टिक फ़ीडबैक',
        subtitle: 'कार्यों और इंटरैक्शन के लिए स्पर्श कंपन',
      },
      pushNotifications: {
        title: 'सूचनाएं',
        subtitle: 'प्रमुख वॉलेट ईवेंट के लिए सूचनाएं प्राप्त करें',
      },
      transactionAlerts: {
        title: 'लेनदेन अलर्ट',
        subtitle: 'ट्रांसफर और स्वैप की पुष्टि होने पर सूचना पाएं',
      },
      marketAlerts: {
        title: 'मार्केट अलर्ट',
        subtitle: 'उच्च अस्थिरता और ट्रेंडिंग टोकन के लिए अलर्ट',
      },
      securityAlerts: {
        title: 'सुरक्षा अलर्ट',
        subtitle: 'अधिकार और Seed Vault गतिविधि के लिए तुरंत अलर्ट',
      },
      hideSmallBalances: {
        title: 'छोटे बैलेंस छिपाएं',
        subtitle: '$1.00 से कम के टोकन और खाते छिपाएं',
      },
      compactMode: {
        title: 'कॉम्पैक्ट मोड',
        subtitle: 'स्क्रीन पर अधिक सामग्री दिखाने के लिए कार्ड की ऊँचाई कम करें',
      },
    },
  },
  ko: {
    tabs: {
      home: '홈',
      agent: '에이전트',
      discover: '탐색',
      profile: '프로필',
    },
    profileSettings: {
      tabs: {
        general: '일반',
        notifications: '알림',
        display: '화면',
      },
      username: {
        title: '사용자 이름',
        subtitle: '앱에 표시되는 이름',
        placeholder: '사용자 이름 입력',
      },
      language: {
        title: '언어',
        subtitle: '원하는 표시 언어를 선택하세요',
        modalTitle: '언어',
      },
      currency: {
        title: '기본 통화',
        subtitle: '선택한 통화로 잔액과 가격을 표시합니다',
        modalTitle: '통화',
      },
      autoRefresh: {
        title: '데이터 자동 새로고침',
        subtitle: '최신 시장 및 포트폴리오 데이터를 자동으로 가져옵니다',
      },
      soundEffects: {
        title: '효과음',
        subtitle: '알림 및 작업 시 사운드를 재생합니다',
      },
      hapticFeedback: {
        title: '햅틱 피드백',
        subtitle: '작업 및 상호작용에 촉각 진동을 제공합니다',
      },
      pushNotifications: {
        title: '알림',
        subtitle: '주요 지갑 이벤트에 대한 알림을 받습니다',
      },
      transactionAlerts: {
        title: '거래 알림',
        subtitle: '전송 및 스왑이 확인되면 알림을 받습니다',
      },
      marketAlerts: {
        title: '시장 알림',
        subtitle: '변동성이 큰 토큰 및 인기 토큰 알림',
      },
      securityAlerts: {
        title: '보안 알림',
        subtitle: '권한 부여 및 Seed Vault 활동에 대한 즉시 알림',
      },
      hideSmallBalances: {
        title: '소액 잔액 숨기기',
        subtitle: '$1.00 미만의 토큰 및 잔액 숨기기',
      },
      compactMode: {
        title: '컴팩트 모드',
        subtitle: '카드 높이를 줄여 화면에 더 많은 정보를 표시합니다',
      },
    },
  },
  pt: {
    tabs: {
      home: 'Início',
      agent: 'Agente',
      discover: 'Descobrir',
      profile: 'Perfil',
    },
    profileSettings: {
      tabs: {
        general: 'Geral',
        notifications: 'Notificações',
        display: 'Exibição',
      },
      username: {
        title: 'Nome de usuário',
        subtitle: 'Seu nome de exibição no aplicativo',
        placeholder: 'Digite o usuário',
      },
      language: {
        title: 'Idioma',
        subtitle: 'Escolha seu idioma de exibição preferido',
        modalTitle: 'Idioma',
      },
      currency: {
        title: 'Moeda padrão',
        subtitle: 'Exiba saldos e preços na sua moeda',
        modalTitle: 'Moeda',
      },
      autoRefresh: {
        title: 'Atualizar dados automaticamente',
        subtitle: 'Buscar automaticamente os dados mais recentes do mercado',
      },
      soundEffects: {
        title: 'Efeitos sonoros',
        subtitle: 'Reproduzir sons para notificações e ações',
      },
      hapticFeedback: {
        title: 'Resposta tátil',
        subtitle: 'Vibração tátil para ações e interações',
      },
      pushNotifications: {
        title: 'Notificações',
        subtitle: 'Receba notificações de eventos importantes da carteira',
      },
      transactionAlerts: {
        title: 'Alertas de transação',
        subtitle: 'Seja notificado quando transferências e swaps forem confirmados',
      },
      marketAlerts: {
        title: 'Alertas de mercado',
        subtitle: 'Alertas para alta volatilidade e tokens em alta',
      },
      securityAlerts: {
        title: 'Alertas de segurança',
        subtitle: 'Alertas instantâneos para autorização e atividade do Seed Vault',
      },
      hideSmallBalances: {
        title: 'Ocultar saldos pequenos',
        subtitle: 'Ocultar tokens e contas abaixo de $1.00',
      },
      compactMode: {
        title: 'Modo compacto',
        subtitle: 'Reduzir a altura dos cartões para caber mais conteúdo',
      },
    },
  },
  ru: {
    tabs: {
      home: 'Главная',
      agent: 'Агент',
      discover: 'Обзор',
      profile: 'Профиль',
    },
    profileSettings: {
      tabs: {
        general: 'Общие',
        notifications: 'Уведомления',
        display: 'Экран',
      },
      username: {
        title: 'Имя пользователя',
        subtitle: 'Ваше отображаемое имя в приложении',
        placeholder: 'Введите имя',
      },
      language: {
        title: 'Язык',
        subtitle: 'Выберите предпочтительный язык интерфейса',
        modalTitle: 'Язык',
      },
      currency: {
        title: 'Валюта по умолчанию',
        subtitle: 'Отображать балансы и цены в вашей валюте',
        modalTitle: 'Валюта',
      },
      autoRefresh: {
        title: 'Автообновление данных',
        subtitle: 'Автоматически загружать актуальные данные рынка и портфеля',
      },
      soundEffects: {
        title: 'Звуковые эффекты',
        subtitle: 'Воспроизводить звуки для уведомлений и действий',
      },
      hapticFeedback: {
        title: 'Тактильный отклик',
        subtitle: 'Вибрация при действиях и взаимодействиях',
      },
      pushNotifications: {
        title: 'Уведомления',
        subtitle: 'Получать уведомления о ключевых событиях кошелька',
      },
      transactionAlerts: {
        title: 'Оповещения о транзакциях',
        subtitle: 'Уведомлять о подтверждении переводов и обменов',
      },
      marketAlerts: {
        title: 'Рыночные оповещения',
        subtitle: 'Уведомления о высокой волатильности и трендовых токенах',
      },
      securityAlerts: {
        title: 'Оповещения безопасности',
        subtitle: 'Мгновенные оповещения об авторизации и активности Seed Vault',
      },
      hideSmallBalances: {
        title: 'Скрывать мелкие балансы',
        subtitle: 'Скрывать токены и счета меньше $1.00',
      },
      compactMode: {
        title: 'Компактный режим',
        subtitle: 'Уменьшить высоту карточек для большего количества контента',
      },
    },
  },
  tr: {
    tabs: {
      home: 'Ana Sayfa',
      agent: 'Ajan',
      discover: 'Keşfet',
      profile: 'Profil',
    },
    profileSettings: {
      tabs: {
        general: 'Genel',
        notifications: 'Bildirimler',
        display: 'Görünüm',
      },
      username: {
        title: 'Kullanıcı Adı',
        subtitle: 'Uygulamada görünen adınız',
        placeholder: 'Kullanıcı adı girin',
      },
      language: {
        title: 'Dil',
        subtitle: 'Tercih ettiğiniz görüntüleme dilini seçin',
        modalTitle: 'Dil',
      },
      currency: {
        title: 'Varsayılan Para Birimi',
        subtitle: 'Bakiyeleri ve fiyatları kendi para biriminizde görün',
        modalTitle: 'Para Birimi',
      },
      autoRefresh: {
        title: 'Verileri Otomatik Yenile',
        subtitle: 'En güncel piyasa ve portföy verilerini otomatik al',
      },
      soundEffects: {
        title: 'Ses Efektleri',
        subtitle: 'Bildirimler ve işlemler için ses çal',
      },
      hapticFeedback: {
        title: 'Dokunsal Geri Bildirim',
        subtitle: 'İşlemler ve etkileşimler için titreşim',
      },
      pushNotifications: {
        title: 'Bildirimler',
        subtitle: 'Önemli cüzdan olayları için bildirim alın',
      },
      transactionAlerts: {
        title: 'İşlem Uyarıları',
        subtitle: 'Transferler ve takaslar onaylandığında bildirim alın',
      },
      marketAlerts: {
        title: 'Piyasa Uyarıları',
        subtitle: 'Yüksek oynaklık ve trend token uyarıları',
      },
      securityAlerts: {
        title: 'Güvenlik Uyarıları',
        subtitle: 'Yetkilendirme ve Seed Vault etkinliği için anlık uyarılar',
      },
      hideSmallBalances: {
        title: 'Küçük Bakiyeleri Gizle',
        subtitle: '$1.00 altındaki token ve bakiyeleri gizle',
      },
      compactMode: {
        title: 'Kompakt Mod',
        subtitle: 'Ekrana daha fazla içerik sığdırmak için kartları küçült',
      },
    },
  },
  ur: {
    tabs: {
      home: 'ہوم',
      agent: 'ایجنٹ',
      discover: 'دریافت',
      profile: 'پروفائل',
    },
    profileSettings: {
      tabs: {
        general: 'عمومی',
        notifications: 'اطلاعات',
        display: 'ڈسپلے',
      },
      username: {
        title: 'صارف نام',
        subtitle: 'ایپ میں آپ کا دکھائی دینے والا نام',
        placeholder: 'صارف نام درج کریں',
      },
      language: {
        title: 'زبان',
        subtitle: 'اپنی پسندیدہ زبان منتخب کریں',
        modalTitle: 'زبان',
      },
      currency: {
        title: 'ڈیفالٹ کرنسی',
        subtitle: 'اپنی کرنسی میں بیلنس اور قیمتیں دیکھیں',
        modalTitle: 'کرنسی',
      },
      autoRefresh: {
        title: 'ڈیٹا خودکار ریفریش',
        subtitle: 'مارکیٹ اور پورٹ فولیو کا تازہ ڈیٹا خودکار حاصل کریں',
      },
      soundEffects: {
        title: 'صوتی اثرات',
        subtitle: 'اطلاعات اور اعمال کے لیے آواز چلائیں',
      },
      hapticFeedback: {
        title: 'ہیپٹک فیڈبیک',
        subtitle: 'اعمال اور تعاملات کے لیے ہلکی تھرتھراہٹ',
      },
      pushNotifications: {
        title: 'اطلاعات',
        subtitle: 'اہم والٹ سرگرمیوں کے لیے اطلاعات حاصل کریں',
      },
      transactionAlerts: {
        title: 'لین دین الرٹس',
        subtitle: 'ٹرانسفر اور سویپ کی تصدیق پر اطلاع حاصل کریں',
      },
      marketAlerts: {
        title: 'مارکیٹ الرٹس',
        subtitle: 'زیادہ اتار چڑھاؤ اور ٹرینڈنگ ٹوکنز کے الرٹس',
      },
      securityAlerts: {
        title: 'سیکیورٹی الرٹس',
        subtitle: 'اجازت اور Seed Vault سرگرمی پر فوری الرٹس',
      },
      hideSmallBalances: {
        title: 'چھوٹے بیلنس چھپائیں',
        subtitle: '$1.00 سے کم ٹوکنز اور اکاؤنٹس چھپائیں',
      },
      compactMode: {
        title: 'کمپیکٹ موڈ',
        subtitle: 'اسکرین پر زیادہ مواد دکھانے کے لیے کارڈ کی اونچائی کم کریں',
      },
    },
  },
  vi: {
    tabs: {
      home: 'Trang chủ',
      agent: 'Tác nhân',
      discover: 'Khám phá',
      profile: 'Hồ sơ',
    },
    profileSettings: {
      tabs: {
        general: 'Chung',
        notifications: 'Thông báo',
        display: 'Hiển thị',
      },
      username: {
        title: 'Tên người dùng',
        subtitle: 'Tên hiển thị của bạn trong ứng dụng',
        placeholder: 'Nhập tên người dùng',
      },
      language: {
        title: 'Ngôn ngữ',
        subtitle: 'Chọn ngôn ngữ hiển thị ưa thích của bạn',
        modalTitle: 'Ngôn ngữ',
      },
      currency: {
        title: 'Tiền tệ mặc định',
        subtitle: 'Hiển thị số dư và giá theo tiền tệ của bạn',
        modalTitle: 'Tiền tệ',
      },
      autoRefresh: {
        title: 'Tự động làm mới dữ liệu',
        subtitle: 'Tự động tải dữ liệu thị trường và danh mục mới nhất',
      },
      soundEffects: {
        title: 'Hiệu ứng âm thanh',
        subtitle: 'Phát âm thanh cho thông báo và thao tác',
      },
      hapticFeedback: {
        title: 'Phản hồi xúc giác',
        subtitle: 'Rung nhẹ khi thực hiện thao tác và tương tác',
      },
      pushNotifications: {
        title: 'Thông báo',
        subtitle: 'Nhận thông báo cho các sự kiện ví quan trọng',
      },
      transactionAlerts: {
        title: 'Cảnh báo giao dịch',
        subtitle: 'Nhận thông báo khi chuyển khoản và hoán đổi được xác nhận',
      },
      marketAlerts: {
        title: 'Cảnh báo thị trường',
        subtitle: 'Cảnh báo biến động mạnh và token thịnh hành',
      },
      securityAlerts: {
        title: 'Cảnh báo bảo mật',
        subtitle: 'Cảnh báo tức thì cho ủy quyền và hoạt động Seed Vault',
      },
      hideSmallBalances: {
        title: 'Ẩn số dư nhỏ',
        subtitle: 'Ẩn token và tài khoản dưới $1.00',
      },
      compactMode: {
        title: 'Chế độ thu gọn',
        subtitle: 'Giảm chiều cao thẻ để hiển thị nhiều nội dung hơn',
      },
    },
  },
  zh: {
    tabs: {
      home: '首页',
      agent: '代理',
      discover: '发现',
      profile: '个人',
    },
    profileSettings: {
      tabs: {
        general: '常规',
        notifications: '通知',
        display: '显示',
      },
      username: {
        title: '用户名',
        subtitle: '您在应用中的显示名称',
        placeholder: '输入用户名',
      },
      language: {
        title: '语言',
        subtitle: '选择您的首选显示语言',
        modalTitle: '语言',
      },
      currency: {
        title: '默认货币',
        subtitle: '以您选择的货币显示余额和价格',
        modalTitle: '货币',
      },
      autoRefresh: {
        title: '自动刷新数据',
        subtitle: '自动获取最新市场和资产组合数据',
      },
      soundEffects: {
        title: '音效',
        subtitle: '为通知和操作播放提示音',
      },
      hapticFeedback: {
        title: '触觉反馈',
        subtitle: '操作和交互时提供触觉振动',
      },
      pushNotifications: {
        title: '通知',
        subtitle: '接收重要钱包事件的通知',
      },
      transactionAlerts: {
        title: '交易提醒',
        subtitle: '转账和兑换确认时接收通知',
      },
      marketAlerts: {
        title: '市场提醒',
        subtitle: '高波动和热门代币提醒',
      },
      securityAlerts: {
        title: '安全提醒',
        subtitle: '授权和 Seed Vault 活动的即时提醒',
      },
      hideSmallBalances: {
        title: '隐藏小额余额',
        subtitle: '隐藏低于 $1.00 的代币和账户',
      },
      compactMode: {
        title: '紧凑模式',
        subtitle: '减小卡片高度以在屏幕上显示更多内容',
      },
    },
  },
};
