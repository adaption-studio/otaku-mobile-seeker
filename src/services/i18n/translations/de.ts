import { TranslationKeys } from "./en";

export const de: TranslationKeys = {
  common: {
    cancel: "Annuler",
    confirm: "Confirmer",
    save: "Enregistrer",
    delete: "Supprimer",
    loading: "Chargement...",
    error: "Erreur",
    success: "Succès",
    back: "Retour",
    next: "Suivant",
    done: "Terminé",
    copy: "Copier",
    copied: "Copié !",
    share: "Partager",
    close: "Fermer",
    yes: "Oui",
    no: "Non",
    tabs: {
      chat: "Discussion",
      portfolio: "Portefeuille",
      discover: "Découvrir",
      agents: "Agents",
      profile: "Profil",
    },
    goBack: "Retourner",
    exchanged: "Échangé {{amount}}",
    unknown: "Inconnu",
    wait: "Attendez !",
    unknownError: "Une erreur inconnue s'est produite",
    transactionFailed: "Échec de la transaction",
  },
  launchpads: {
    pump: "Pump.fun",
    bonk: "Bonk.fun",
    raydium: "Raydium",
    bags: "Bags.fm",
    undetected: "Non détecté",
  },
  profile: {
    inviteFriends: "Inviter des Amis",
    connectedApps: "Apps Connectées",
    showRecoveryPhrase: "Afficher la Phrase de Récupération",
    showPrivateKey: "Afficher la Clé Privée",
    moreSettings: "Plus de Paramètres",
    changelog: "Journal des Modifications",
    support: "Support",
    termsConditions: "Conditions Générales",
    exportWallet: "Brieftasche exportieren",
    communityResources: "Community & Ressourcen",
    logout: "Déconnexion",
    deleteWallet: "Supprimer le portefeuille",
    topUser: "Top Utilisateur",
    noWallet: "Pas de Portefeuille",
    points: "pts",
    toNextTier: "vers",
    tiers: {
      newcomer: "Débutant",
      explorer: "Explorateur",
      trader: "Trader",
      whale: "Baleine",
      legend: "Légende",
      otaku_og: "Otaku OG",
    },
    avatar: {
      title: "Avatar",
      info: "Vous pouvez toujours changer cela",
      setButton: "Définir comme avatar",
      successTitle: "Profil Mis à Jour",
      successMessage: "Votre avatar a été mis à jour avec succès.",
      errorTitle: "Échec de la Mise à Jour",
      errorMessage: "Impossible de mettre à jour votre profil.",
      invalidTitle: "Avatar Invalide",
      invalidMessage: "L'URL de l'image est invalide ou non sécurisée.",
    },
    success: {
      renamed: "Votre portefeuille a été renommé avec succès",
    },
  },
  chat: {
    greeting: "Salut,",
    greetingSubtitle: "Comment allons-nous\npump aujourd'hui ?",
    thinking: "Réflexion...",
    thinkingLongWait: "thinkingLongWait",
    thoughtFor: "Réfléchi pendant {{seconds}}s",
    newChat: "Nouvelle Discussion",
    uploadImage: "Télécharger une Image",
    imageOnlyPrompt: "imageOnlyPrompt",
    imageAttached: "imageAttached",
    deepResearch: "Recherche Approfondie",
    fromMemory: "Depuis la Mémoire",
    createAgent: "Créer un Agent",
    topKols: "Top KOLs",
    topWhaleWallets: "Top Portefeuilles Baleines",
    hotTokens: "Tokens Populaires",
    performance: "Performance",
    trackPortfolio: "Suivre le Portefeuille",
    placeholder: "Demandez n'importe quoi, / pour les commandes rapides",
    linkOpenFailed: "linkOpenFailed",
    recording: "enregistrement {{duration}}",
    recordingLabel: "Enregistrement",
    hotTokensSubtitle: "Actifs tendance sur Solana en ce moment",
    performanceSubtitle:
      "Suivez votre croissance et votre portefeuille sur une semaine",
    trackPortfolioSubtitle: "Suivre la performance d'un portefeuille",
    tools: {
      default: "Appel de {{toolName}}...",
      finalizing: "Finalisation de {{toolName}}...",
      getMarketData: {
        calling: "Récupération des données du marché...",
        rendering: "Affichage des données du marché...",
      },
      searchTwitter: {
        calling: "Recherche sur Twitter...",
        analyzing: "Analyse de Twitter...",
      },
      getLatestCryptoNews: {
        calling: "Récupération des actualités crypto...",
        rendering: "Affichage des actualités crypto...",
      },
      getTokenInfo: {
        calling: "Analyse du token...",
        rendering: "Affichage du token...",
      },
      getTokenDetails: {
        calling: "Analyse du token...",
        rendering: "Affichage du token...",
      },
      checkTokenSafety: {
        calling: "Vérification de la sécurité du token...",
        rendering: "Affichage de la sécurité du token...",
      },
      analyzeWallet: {
        calling: "Analyse du portefeuille...",
        rendering: "Affichage du portefeuille...",
      },
      getTransactionDetails: {
        calling: "Récupération des détails de la transaction...",
        rendering: "Affichage des détails de la transaction...",
      },
      searchTokens: {
        calling: "Recherche de tokens...",
        rendering: "Affichage des tokens...",
      },
      displayWeather: {
        calling: "Vérification de la météo...",
        rendering: "Affichage de la météo...",
      },
    },
    history: {
      title: "Otaku AI",
      untitled: "Discussion sans titre",
      empty: "Aucun historique de discussion trouvé",
    },
  },

  wallet: {
    send: "Envoyer",
    receive: "Recevoir",
    swap: "Échanger",
    balance: "Solde",
    tokens: "Tokens",
    collectibles: "Collectibles",
    activity: "Activité",
    sendRecipients: {
      title: "Envoyés à",
      empty:
        "Aucune adresse pour l’instant. Les destinataires apparaîtront après vos envois.",
      lastActivity: "Dernière activité ·",
      noActivity: "Pas encore d’activité",
    },
    createWallet: "Créer un Portefeuille",
    importWallet: "Importer un Portefeuille",
    watchWallet: "Surveiller un Portefeuille",
    recoveryPhrase: "Phrase de Récupération",
    privateKey: "Clé Privée",
    walletName: "Nom du Portefeuille",
    renameWallet: "Renommer le Portefeuille",
    add: {
      title: "Ajouter un portefeuille",
      createNew: "Créer un nouveau portefeuille",
      importSeed: "Importer avec phrase de récupération",
      importKey: "Importer avec clé privée",
      watchPublic: "Surveiller une adresse publique",
    },
    common: {
      namePlaceholder: "Nom du portefeuille",
      pasteClipboard: "Coller depuis le presse-papiers",
      sessionExpired: "Session expirée",
      unlockFirst: "Veuillez d'abord déverrouiller votre portefeuille.",
      wait: "Attendez !",
      enterName: "Veuillez entrer un nom pour votre portefeuille.",
      missingInput: "Entrée manquante",
      enterSeedOrKey:
        "Veuillez entrer votre phrase de récupération ou votre clé privée.",
      storageError: "Error de stockage",
      saveKeyFailed: "Échec de l'enregistrement de la clé privée.",
      saveSeedFailed: "Échec de l'enregistrement de la phrase de récupération.",
      invalidInput: "Entrée non valide",
      expectedSeedOrKey:
        "Phrase de récupération de 12/24 mots OU clé privée Solana valide attendue.",
      success: "Succès",
      failed: "Échec",
    },
    create: {
      title: "Nouveau nom de portefeuille",
      description: "",
      done: "Terminé",
      successTitle: "Portefeuille créé",
      readyMessage: "{{name}} est prêt à l'emploi !",
      errorTitle: "Échec de la création",
    },
    importKey: {
      title: "Importer une clé privée",
      keyPlaceholder: "Entrer la clé privée",
      button: "Importer le portefeuille",
      enterKey: "Veuillez entrer votre clé privée.",
      successTitle: "Portefeuille importé",
      successMessage: "{{name}} ajouté !",
      errorTitle: "Échec de l'importation",
      invalidKey: "Clave privée invalide",
    },
    importSeed: {
      title: "Importer une phrase secrète",
      seedPlaceholder: "Entrez ou collez votre phrase de récupération ici",
      button: "Récupérer le compte",
      enterSeed: "Veuillez entrer votre phrase de récupération.",
      successTitle: "Portefeuille importé",
      successMessage: "Compte {{name}} récupéré !",
      errorTitle: "Échec de l'importation",
      invalidSeed: "Phrase de récupération invalide",
    },
    watch: {
      title: "Observer un portefeuille",
      addressPlaceholder: "Entrer l'adresse du portefeuille Solana",
      placeholder: "Portefeuille observé 1",
      button: "Ajouter un portefeuille observé",
      enterAddress: "Veuillez entrer l'adresse du portefeuille.",
      successTitle: "Portefeuille ajouté",
      successMessage: "Vous observez maintenant {{name}} !",
      errorTitle: "Ajout échoué",
      invalidAddress: "Adresse invalide",
    },
  },
  unlock: {
    enterPin: "Entrez votre PIN",
    wrongPin: "PIN Incorrect",
    tryAgain: "Réessayer",
    useBiometrics: "Utiliser la Biométrie",
    forgotPin: "PIN Oublié ?",
  },
  errors: {
    networkError: "Erreur réseau. Veuillez réessayer.",
    somethingWentWrong: "Une erreur est survenue",
    invalidAddress: "Adresse invalide",
    insufficientFunds: "Fonds insuffisants",
    currencyError: "Erreur de devise",
    currencyFetchFailed:
      "Échec de la récupération des taux. Utilisation de l'USD par défaut.",
  },
  portfolio: {
    tabs: {
      tokens: "Tokens",
      collectables: "Collectibles",
      perps: "Perps",
      predict: "Prédire",
      stake: "Stake",
      launch: "Lancer sur Bags",
    },
    actions: {
      receive: "Recevoir",
      swap: "Échanger",
      send: "Envoyer",
    },
    comingSoon: {
      perps: {
        title: "Perpétuels bientôt disponibles",
        description: "Tradez des perps avec un effet de levier jusqu'à 100x",
      },
      predict: {
        title: "Marchés de prédiction bientôt disponibles",
      },
      stake: {
        title: "Staking sur otaku bientôt disponible",
      },
      launch: {
        title: "Lancez des tokens produits via Bags",
        description: "Arrive en mars",
      },
    },
    noTokensWithBalance: "Aucun jeton avec solde disponible",
  },
  discover: {
    title: "Découvrir",
    searchPlaceholder: {
      default: "Rechercher...",
      tokens: "Rechercher des tokens par nom ou symbole...",
      dapps: "Entrez une URL ou recherchez des dApps...",
      agents: "Rechercher des agents IA...",
      lists: "Rechercher des listes...",
    },
    categories: {
      tokens: "Tokens",
      agents: "Agent IA",
      lists: "Listes",
      dapps: "dApps",
      noCategories: "Aucune catégorie",
    },
    tabs: {
      trending: "Tendances",
      topPick: "Meilleurs choix",
      newPairs: "Nouvelles paires",
      stocks: "Actions",
      mcap: "Cap. Marché",
      volume: "Volume",
      priceChange: "Var. Prix",
    },
    webSearch: {
      title: "🌐 Mode Recherche Web",
      description:
        'Entrez une URL comme "jup.ag" pour naviguer directement, ou tapez autre chose pour rechercher sur le web.',
    },
    searchResults: {
      title: "Résultats de recherche",
      clear: "Effacer",
    },
    comingSoon: "Bientôt disponible",
    mcap: "Cap",
    vol: "Vol",
    na: "N/A",
  },
  agents: {
    title: "Agents",
    deploy: "Déployer un nouvel agent",
    empty: "Aucun agent trouvé",
    created: "Créé {{time}}",
    time: {
      justNow: "À l'instant",
      minutesAgo: "il y a {{count}}m",
      hoursAgo: "il y a {{count}}h",
      daysAgo: "il y a {{count}}j",
      weeksAgo: "il y a {{count}}sem",
    },
  },
  settings: {
    notifications: {
      title: "Benachrichtigungen",
      turnOn: "Benachrichtigungen aktivieren",
      telegram: "Telegram-Bot",
      connectTelegram: "Mit Telegram verbinden",
      disconnect: "Trennen",
      openBot: "Telegram-Bot öffnen",
      generateCode: "Verknüpfungscode abrufen",
      linkedAs: "Verknüpft als @{{username}}",
      yourLinkCode: "Ihr Verknüpfungscode",
      codeExpiresIn: "Läuft ab in {{time}}",
      rateLimited: "Warten Sie {{time}}, bevor Sie einen neuen Code anfordern",
      linkingHint:
        "Öffnen Sie den Sensi-Telegram-Bot, senden Sie /start oder /link und fügen Sie dann den 6-stelligen Code ein.",
      telegramWarning:
        "Die Verbindung mit Telegram verknüpft die Wallet-Benachrichtigungen und gibt Ihnen Zugang zu Ihren Agenten über unseren Telegram-Bot.",
    },
    preferences: {
      title: "Préférences",
      language: "Langue d'affichage",
      currency: "Devise",
      appMode: "Mode application",
      hideZero: "Masquer le solde nul",
      modes: {
        research: "Centré sur la recherche",
        portfolio: "Centré sur le portefeuille",
        default: "[Défaut]",
      },
    },
    security: {
      title: "Sécurité et confidentialité",
      resetPin: "Réinitialiser le code PIN",
      analytics: "Partager des analyses anonymes",
      logs: "Télécharger les journaux de l'application",
      warning:
        "Nous n'utilisons pas vos informations personnelles pour les analyses.",
      warningDetail:
        "Les journaux contiennent uniquement des données locales, des rapports de plantage et des adresses de portefeuille public pour nous aider à résoudre les problèmes de support. Aucune donnée comme les phrases secrètes ou les clés privées.",
    },
  },
  tokenInfo: {
    labels: {
      mcap: "Cap. boursière",
      liq: "Liq",
      vol: "Vol",
      dex: "Dex",
      insider: "Initié",
      dev: "Dév",
      top10: "Top 10",
      holders: "Détenteurs",
      audit: "Audit",
    },
    actions: {
      get: "Obtenir",
      swap: "Échanger",
      ask: "Demander",
      save: "Sauvegarder",
      saved: "Sauvegardé",
      share: "Partager",
      shared: "Partagé",
      linkCopied: "Lien copié dans le presse-papiers",
      shareDialogTitle: "{{symbol}} teilen",
      shareUnavailable: "Teilen ist hier nicht verfügbar.",
      shareWebHint:
        "Nutze die iOS- oder Android-App, um die Preiskarte als Bild zu teilen.",
      shareFailed: "Bild konnte nicht geteilt werden.",
      addedMsg: "{{symbol}} ajouté à vos favoris",
      removedMsg: "{{symbol}} supprimé de vos favoris",
      removed: "Supprimé",
    },
    shareCard: {
      currentPrice: "Aktueller Preis",
    },
    tokenSaved: "Jeton enregistré",
    tokenRemoved: "Jeton supprimé",
    failedToLoad: "Échec du chargement des détails du jeton.",
    goBack: "Retourner",
    whaleActivity: "Activité de baleine détectée",
    basics: {
      title: "Informations de base",
      marketCap: "Capitalisation boursière",
      totalSupply: "Offre totale",
      circulatingSupply: "Offre en circulation",
      holders: "Détenteurs",
      created: "Créé le",
    },
    unknown: "Inconnu",
    performance: {
      title: "Performance 24h",
      volume: "Volume",
    },
    security: {
      title: "Sécurité",
      top10Holders: "Top 10 Détenteurs",
      mintable: "Émissible",
      mutableInfo: "Infos mutables",
      launchpad: "Launchpad",
      riskLevel: "Niveau de risque",
    },
    yes: "Oui",
    no: "Non",
    viewOnSolscan: "Voir sur Solscan",
    charts: {
      noData: "Aucune donnée de graphique pour {{timeframe}}",
      comingSoon: "Données de bougies bientôt disponibles",
    },
    errors: {
      loadFailed: "Échec du chargement des détails du jeton.",
    },
  },
  tradeDetails: {
    header: {
      back: "Retour",
      title: "Détails de la transaction",
    },
    status: {
      bought: "ACHETÉ",
      sold: "VENDU",
      swapped: "ÉCHANGÉ",
    },
    actions: {
      viewToken: "Voir le jeton",
      shareSnapshot: "Partager l'instantané",
    },
    sections: {
      notes: {
        title: "Réflexions et notes",
        empty: "Aucune note pour cette transaction.",
      },
      economics: {
        title: "Wirtschaft (Token PnL)",
        entryPrice: "Einstiegspreis",
        exitPrice: "Ausstiegspreis",
        totalInvested: "Total investi",
        totalPnL: "PnL total",
        lastInteraction: "Letzte Interaktion",
        transactionDate: "Transaktionsdatum",
        transactionHash: "Transaktions-Hash",
      },
      psych: {
        title: "Psychologie",
        riskLevel: "Nivel de riesgo",
      },
    },
    share: {
      title: "Détails de la transaction",
      message:
        "Découvrez ma transaction sur Otaku Mobile !\n{{type}} {{token}}\nPnL: {{gain}} ({{percentage}})\nVoir: {{url}}",
      snapshotUnavailable:
        "PnL-Daten sind zum Teilen noch nicht bereit.",
      shareCard: {
        entry: "Einstieg",
        exit: "Ausstieg",
      },
    },
    autoGeneratedNotes:
      "Généré automatiquement à partir des données du portefeuille.",
  },
  transaction: {
    send: "Envoyer des Actifs",
    swap: "Échanger des Jetons",
    receive: "Recevoir des Actifs",
    common: {
      max: "Max",
      continue: "Continuer",
      cancel: "Annuler",
      success: "Succès",
      failed: "Échec",
      error: "Erreur",
      insufficientBalance: "Solde Insuffisant",
      gasFee: "Frais de Gaz",
      sponsored: "Sponsorisé",
      sponsor: "Sponsoriser",
      network: "Réseau Solana",
      walletAddressLabel: "Solana Wallet Address",
      recipientPlaceholder: "adresse solana du destinataire",
      amountPlaceholder: "0.00",
      youPay: "Vous Payez",
      youReceive: "Vous Recevez",
      note: "Note : en forçant l'action, vous échangez manuellement le jeton vers/depuis Solana",
      tokenSelector: "Sélectionner un Jeton",
      transactionSent: "Transaction Envoyée !",
      viewOnSolscan: "Appuyez pour voir sur Solscan",
      swapSuccessful: "Échange Réussi !",
      swappedMsg: "Échangé {{amount}} {{inputSymbol}} en {{outputSymbol}}",
      watchOnlyWarning:
        "Les portefeuilles en lecture seule ne peuvent pas signer de transactions",
      scanning: "Scan en cours...",
      enterAmount: "Entrer le Montant",
      swapExecuted: "Échange Exécuté",
      networkDefault: "Réseau Solana",
    },
    errors: {
      invalidAddress: "Adresse Solana invalide",
      enterRecipient: "Veuillez entrer une adresse de destinataire",
      enterAmount: "Veuillez entrer un montant valide",
      unknown: "Une erreur inconnue s'est produite",
      slippageExceeded:
        "Le prix a trop bougé pendant l'échange. Essayez d'augmenter le slippage ou de réduire le montant.",
      insufficientFunds: "Solde insuffisant pour effectuer cette transaction.",
      insufficientSolForFee:
        "Pas assez de SOL pour couvrir les frais réseau. Gardez un petit solde en SOL.",
      accountNotFound:
        "Un compte de jeton requis est introuvable. Veuillez réessayer.",
      expired:
        "La transaction a expiré avant d'être confirmée. Veuillez réessayer.",
      simulationFailed:
        "La simulation de la transaction a échoué. Les conditions ont peut-être changé — veuillez réessayer.",
      rateLimited:
        "Trop de requêtes. Veuillez patienter un moment et réessayer.",
      networkError: "Erreur réseau. Vérifiez votre connexion et réessayez.",
    },
  },
  onboarding: {
    start: {
      headline: "Portefeuille agéntique pour tout votre intérêt crypto",
      agreePrefix: "J'accepte les ",
      terms: "Conditions Générales",
      createWallet: "Créer un nouveau portefeuille",
      existingWallet: "J'ai déjà un portefeuille",
    },
    notifications: {
      title: "Activez les notifications\npour rester alerte toute la journée",
      label: "Activer les notifications",
    },
    biometrics: {
      title:
        "Configurez une sécurité\nmulticouche pour que vos\nactifs restent privés\nuniquement pour vous",
      localAuthLabel: "Activer l'authentification locale",
      pinLabel: "Activer le code PIN de sécurité",
      setPin: "Définir le PIN",
      confirmPin: "Confirmer le PIN",
      pinSetupLabel: "Créer un code PIN de sécurité à 4 chiffres",
      confirmPinLabel: "Saisissez à nouveau votre code PIN pour confirmer",
      settingUpWallet: "Configuration de votre portefeuille",
    },
    referral: {
      title: "Entrez le code de parrainage\net soyez récompensé",
      placeholder: "Entrez ou collez votre code de parrainage",
    },
  },
  agentWallet: {
    title: "Agent-Wallet",
    tabs: {
      assets: "Actifs",
      timeline: "Chronologie",
      agentAction: "Agent-Aktion",
    },
    agentAction: {
      empty: "Noch keine Agent-Aktionen",
      types: {
        thought: "Gedanke",
        research: "Recherche",
        trade: "Handel",
        saveToMemory: "In Speicher gespeichert",
        scheduleTask: "Geplante Aufgabe",
        taskExecuted: "Aufgabe ausgeführt",
        tokenWatch: "Token-Überwachung",
        unknown: "Aktion",
      },
      savedPrefix: "Gespeichert:",
      viewOnSolscan: "Auf Solscan ansehen",
      runsAt: "Läuft um {{time}}",
      watchRange: "Bereich: {{range}}",
      watchSuffix: "Überwachung",
      metrics: {
        price: "Preis",
        mcap: "Marktkapitalisierung",
        liquidity: "Liquidität",
        priceChange: "Kursänderung",
        volume: "Volumen",
      },
    },
    actions: {
      fund: "Alimenter",
      withdraw: "Retirer",
      destroy: "Détruire",
      publish: "Publier",
    },
    history: {
      received: "Reçu",
      sent: "Envoyé",
      empty: "Aucune transaction trouvée",
      fallback: "Transaction",
      transferFallback: "Transfert de Jeton",
    },
  },
  securityDisplay: {
    privateKey: {
      title: "Clé Privée",
      warningTitle: "Veuillez garder votre clé privée secrète !",
      warningText:
        "Quiconque possède votre clé privée aura accès à vos portefeuilles et un contrôle total sur vos fonds et nous [Otaku] ne pouvons rien y faire.",
    },
    recoveryPhrase: {
      title: "Phrase de Récupération",
      warningTitle: "Veuillez garder votre phrase de récupération secrète !",
      warningText:
        "Quiconque possède votre phrase de récupération aura accès à vos portefeuilles et un contrôle total sur vos fonds et nous [Otaku] ne pouvons rien y faire.",
    },
    actions: {
      show: "Afficher",
    },
    errors: {
      sessionError: "Erreur de Session",
      reloginMessage:
        "Veuillez vous reconnecter pour accéder aux données sensibles.",
      exportFailed: "Échec de l'Exportation",
      decryptKeyFailed: "Impossible de déchiffrer la clé privée.",
      decryptPhraseFailed:
        "Impossible de déchiffrer la phrase de récupération.",
      noPhraseFound:
        "Aucune phrase de récupération trouvée pour ce portefeuille.",
    },
  },
  referral: {
    title: "Code de Parrainage",
    network: "Code de Parrainage",
  },
  collectibleInfo: {
    title: "Info du Collectionnable",
    unknown: "NFT Inconnu",
    noDescription: "Aucune description disponible.",
    actions: {
      send: "Envoyer",
      save: "Enregistrer",
      saved: "Enregistré",
      avatar: "Avatar",
      more: "Plus",
    },
    sections: {
      description: "Description",
      basics: "Bases",
      properties: "Propriétés",
    },
    labels: {
      symbol: "Symbole",
      sellerFee: "Frais de Vente",
      mutable: "Mutable",
    },
    viewOnSolscan: "Voir sur Solscan",
    backButton: "Retour",
    success: {
      savedTitle: "Collectionnable Enregistré",
      removedTitle: "Collectionnable Supprimé",
      addedMsg: "{{name}} ajouté à vos signets",
      removedMsg: "{{name}} supprimé de vos signets",
    },
    error: {
      failedToLoad: "Échec du chargement des détails du NFT.",
      goBack: "Retour",
    },
  },
  collectibleMore: {
    share: "Partager",
    sellOnTensor: "Vendre sur Tensor",
    seeCollectionOnTensor: "Voir la Collection sur Tensor",
    shareMessage: "Je possède cet NFT : {{name}}\n\n{{image}}",
  },
  connectWallet: {
    title: "Se connecter à {{name}}",
    description:
      "La connexion permettra à ce site de voir les soldes et l'activité du compte sélectionné.",
    account: "Compte",
    decline: "Refuser",
    connect: "Connecter",
    mainWallet: "Portefeuille Principal",
  },
  browser: {
    emptyTitle: "Entrez une URL pour commencer à naviguer",
    newTab: "Nouvel Onglet",
  },
  connectedApps: {
    title: "Apps Connectées",
    emptyTitle: "Aucune App Connectée",
    emptySubtitle:
      "Les applications auxquelles vous vous connectez via le navigateur apparaîtront ici",
    time: {
      justNow: "À l'instant",
      hoursAgo: "il y a {{count}}h",
      yesterday: "Hier",
      daysAgo: "il y a {{count}} jours",
    },
  },
  connectedAppDetail: {
    notFound: "Connexion non trouvée",
    notFoundSubtext:
      "Cette application a peut-être été déconnectée ou la connexion a expiré",
    sections: {
      wallet: "Portefeuille Connecté",
      appInfo: "Info de l'App",
      permissions: "Autorisations",
      autoConfirm: "Confirmation Automatique",
    },
    labels: {
      connected: "Connecté",
      url: "URL",
      signMessages: "Signer des Messages",
      signTransactions: "Signer des Transactions",
      active: "Actif",
      allowed: "Autorisé",
      denied: "Refusé",
    },
    warning:
      "Lorsqu'il est actif, Otaku confirmera toutes les demandes de cette application sans vous en informer ni vous demander de confirmation. L'activation peut mettre vos fonds en danger de fraude. N'utilisez cette fonctionnalité qu'avec des applications en lesquelles vous avez confiance.",
    disconnectButton: "Déconnecter l'App",
    disconnectAlert: {
      title: "Déconnecter l'App",
      message:
        "Êtes-vous sûr de vouloir vous déconnecter de {{name}} ? Vous devrez vous reconnecter pour utiliser à nouveau cette application.",
    },
  },
  createWallet: {
    seedless: {
      title: "Ne vous souciez plus de\nla perte de vos actifs",
      features: [
        "Pas besoin de mémoriser des phrases de semence",
        "S'authentifier avec Google",
        "Vos données n'appartiennent qu'à vous",
      ],
      toggle: "Sans graine",
      continueWithGoogle: "Continuer avec Google",
    },
    seedPhrase: {
      title: "Gardez le contrôle total\nde vos portefeuilles",
      features: [
        "Transférez votre portefeuille de et vers n'importe quelle plateforme",
        "Gérez votre sécurité vous-même",
        "Gardez votre phrase de semence en sécurité",
      ],
      toggle: "Utiliser une phrase de semence",
      copyToClipboard: "Copier dans le presse-papiers",
      copied: "Copié",
      continueButton: "Je les ai notées - Continuer",
    },
    import: {
      seedlessTitle: "Importer sans\ntoucher aux phrases de semence",
      seedTitle: "Importer avec\ndes phrases de semence",
      features: {
        seedless: {
          item1: "Récupérer facilement avec Google",
          item2: "Aucune sauvegarde texte nécessaire",
          item3: "Sauvegarde cloud sécurisée",
        },
        seed: {
          item1: "Phrase standard de 12/24 mots",
          item2: "Contrôle total de la garde",
          item3: "Compatible avec d'autres portefeuilles",
        },
      },
      toggle: {
        seedless: "Importation sans semence",
        seed: "Utiliser Semence/Clé",
      },
      googleAction: "Importer avec Google (Bientôt)",
      placeholder: "Entrez la phrase de semence ou la clé privée",
      pasteAction: "Coller depuis le presse-papiers",
      continueAction: "Importer le portefeuille",
    },
    errors: {
      generationFailed: "Échec de la génération",
      generationFailedMsg: "Veuillez vérifier votre connexion et réessayer.",
      setupError: "Erreur de configuration",
      setupErrorMsg: "Échec de la procédure. Réessayez.",
    },
  },
  agentManagement: {
    deploy: {
      title: "Déployer l'Agent",
      fees: {
        warning:
          "Des frais de ${{amount}} seront appliqués pour déployer cet agent.",
        approveButton: "Approuver",
        successTitle: "Frais Payés",
        successMsg:
          "Les frais de déploiement de ${{amount}} ont été envoyés avec succès.",
        errors: {
          failed: "Gebührenzahlung fehlgeschlagen",
          networkError:
            "Server nicht erreichbar. Verbindung oder VPN prüfen und erneut versuchen.",
          rateUnavailable:
            "Gebühr kann derzeit nicht berechnet werden. Bitte gleich erneut versuchen.",
          insufficientBalance:
            "Solde SOL insuffisant. Vous avez besoin de suffisamment de SOL pour couvrir les frais de ${{amount}} plus le gas du réseau.",
          noWallet: "Aucun portefeuille actif trouvé",
          verificationFailed:
            "Transaktion konnte nicht verifiziert werden. Bitte erneut versuchen.",
          pendingConfirm:
            "Zahlung gesendet. Bereitstellung läuft weiter, bis die Bestätigung abgeschlossen ist.",
          retryLoad: "Tippen, um Gebühren neu zu laden",
        },
      },
      namePlaceholder: "Mein erster Agent",
      descriptionPlaceholder:
        "Je n'investis que dans des tokens de produits car ils ont tendance à durer plus longtemps après le cycle de hype, faites de même. Et vérifiez toujours cette adresse",
      followX: "Suivre des comptes sur X",
      followWallets: "Suivre des portefeuilles",
      usernamePlaceholder: "@nomdutilisateur",
      walletPlaceholder: "Adresse du portefeuille Solana",
      addAnother: "+ Ajouter un autre",
      deployButton: "Déployer",
      deploying: "Déploiement de l'agent...",
      preparing: "Préparation du déploiement...",
      errors: {
        enterName: "Veuillez entrer un nom d'agent",
        enterDescription:
          "Bitte Beschreibung/Anweisung für deinen Agenten eingeben",
        failed: "Bereitstellung fehlgeschlagen",
        failedGeneric:
          "Agent konnte nicht bereitgestellt werden. Gebühr wurde ggf. bereits bezahlt — prüfe Agenten oder versuche es erneut.",
        networkError:
          "Server nicht erreichbar. Verbindung oder VPN prüfen und erneut versuchen.",
        infraError:
          "Agent-Dienst hat die Bereitstellung abgelehnt. Erneut versuchen oder Support kontaktieren.",
        infraUnavailable:
          "Agent-Dienst vorübergehend nicht verfügbar. Bitte bald erneut versuchen.",
        rateLimited: "Zu viele Anfragen. Kurz warten und erneut versuchen.",
        unauthorized: "Sitzung abgelaufen. Wallet entsperren und erneut versuchen.",
        serverError: "Serverfehler bei der Bereitstellung. Später erneut versuchen.",
        invalidResponse:
          "Unerwartete Serverantwort. Aktualisieren und erneut versuchen.",
      },
      success: "Agent erfolgreich bereitgestellt!",
      stillDeploying:
        "Der Agent wird noch bereitgestellt. Prüfen Sie den Agents-Tab für den Live-Status.",
    },
    fund: {
      title: "Financer l'Agent",
      inputPlaceholder: "0",
      max: "Max",
      balance: "{{balance}} {{symbol}}",
      success: "Financé avec succès",
      successMsg: "Envoyé {{amount}} {{symbol}} à l'agent.",
      errors: {
        invalidAmount: "Montant invalide",
        invalidAmountMsg: "Veuillez entrer un montant valide",
        addressMissing: "Adresse de l'agent manquante",
        failed: "Échec du financement",
      },
    },
    withdraw: {
      title: "Retirer des fonds",
      inputPlaceholder: "0",
      max: "Max",
      balance: "{{balance}} {{symbol}}",
      success: "Retrait réussi",
      successMsg: "{{amount}} SOL retirés de l'agent.",
      errors: {
        invalidAmount: "Montant invalide",
        invalidAmountMsg: "Veuillez entrer un montant valide",
        addressMissing: "Adresse de l'agent manquante",
        idMissing: "ID de l'agent manquant",
        failed: "Échec du retrait",
      },
    },
    destroy: {
      warning:
        "En détruisant l'agent, vous échangez tous les actifs détenus contre du Solana et les retirez vers votre portefeuille principal, puis vous supprimez l'agent et l'accès à ses données pour toujours.",
      confirmButton: "Oui - Détruire",
      success: "Agent Détruit",
      successMsg: "L'agent et ses ressources ont été supprimés.",
      errors: {
        idMissing: "L'ID de l'agent est manquant",
        failed: "Échec de la destruction",
        failedMsg: "Impossible de détruire l'agent. Veuillez réessayer.",
      },
    },
    publish: {
      warning:
        "En publiant votre agent, il sera rendu public pour que d'autres puissent le découvrir et interagir avec. Cette action est irréversible.",
      confirmButton: "Oui - Publier",
      success: "Agent Publié",
      successMsg: "Votre agent est maintenant public et découvrable.",
      errors: {
        idMissing: "ID de l'agent manquant",
        failed: "Échec de la publication",
        failedMsg: "Impossible de publier l'agent. Veuillez réessayer.",
      },
    },
  },
  transferDetails: {
    header: {
      back: "Retour",
    },
    actions: {
      viewToken: "Voir le jeton",
      share: "Partager",
    },
    transaction: {
      title: "Transaction",
      sentTo: "Envoyé à",
      receivedFrom: "Reçu de",
      time: "Heure",
      networkFee: "Frais de réseau",
      viewOnSolscan: "Voir sur Solscan",
    },
    share: {
      title: "Détails de la transaction",
      message:
        "Découvrez cette transaction sur Otaku Mobile !\n\n{{direction}} {{amount}} {{ticker}}\nAdresse: {{address}}\nVoir sur Solscan: {{url}}",
      sent: "Envoyé",
      received: "Reçu",
    },
  },
  wallets: {
    actions: {
      active: "Actif",
      rename: "Renommer",
      delete: "Supprimer",
    },
    errors: {
      switchFailed: "Échec du changement de portefeuille",
      cannotDeleteLast: "Vous devez avoir au moins un portefeuille.",
      deleteFailed: "Échec de la suppression",
    },
    success: {
      removed: "Portefeuille supprimé",
      removedMsg: "Portefeuille supprimé avec succès",
    },
    deleteModal: {
      title: "Supprimer le compte ?",
      message:
        "Êtes-vous sûr de vouloir supprimer votre compte ? Cela supprimera définitivement tous vos portefeuilles et vos données. Cette action est irréversible.",
      countdown: "countdown",
      cancel: "Annuler",
      confirm: "Supprimer",
      policyLink: "Politique de suppression des données",
    },
  },
  signRequest: {
    header: {
      signMessage: "Signer le Message",
      signTransaction: "Signer la Transaction",
    },
    details: {
      message: "Message",
      type: {
        structured: "JSON",
        text: "Texte",
        hex: "Binaire",
      },
      emptyMessage: "Aucun contenu de message",
      transactionCount: "{{count}} transaction à signer",
      transactionCount_plural: "{{count}} transactions à signer",
      network: "Solana Mainnet",
      warning:
        "Ne signez que les transactions provenant de sites de confiance.",
      account: {
        signingAs: "Signature en tant que",
      },
    },
    actions: {
      decline: "Décliner",
      sign: "Signer",
      approve: "Approuver",
    },
  },
  sendNFT: {
    header: {
      title: "Envoyer un NFT",
    },
    inputs: {
      recipientPlaceholder: "Adresse Solana du destinataire",
    },
    gas: {
      title: "Frais de gaz",
      sponsor: "Sponsoriser",
      sponsored: "Sponsorisé",
    },
    actions: {
      continue: "Continuer",
    },
    success: {
      title: "NFT Envoyé !",
      message: "Appuyez pour voir sur Solscan : {{signature}}",
    },
    errors: {
      recipientRequired: "Veuillez entrer une adresse de destinataire",
      invalidAddress: "Adresse Solana invalide",
    },
  },
  selectToken: {
    header: {
      title: "Sélectionner le Jeton {{mode}}",
      pay: "Payer",
      receive: "Recevoir",
    },
    inputs: {
      searchPlaceholderReceive: "Rechercher par nom ou adresse",
      searchPlaceholderPay: "Rechercher dans le portefeuille...",
    },
  },
  renameWallet: {
    title: "Renommer le Portefeuille",
    inputPlaceholder: "Nom du Portefeuille",
    actions: {
      save: "Enregistrer les Modifications",
    },
    errors: {
      nameRequired: "Veuillez entrer un nom pour votre portefeuille.",
      idMissing: "L'ID du portefeuille est manquant.",
      nameTaken: "Ce nom de portefeuille est déjà utilisé.",
      renameFailed: "Impossible de renommer le portefeuille.",
    },
    success: {
      renamed: "Votre portefeuille a été renommé avec succès",
    },
  },
  referralCode: {
    title: "Entrez le code de parrainage\net soyez récompensé",
    placeholder: "Entrez ou collez votre code de parrainage",
    paste: "Coller depuis le presse-papiers",
    continue: "Continuer",
  },
  modal: {
    title: "Ceci est un modal",
    goHome: "Aller à l'écran d'accueil",
  },
  memory: {
    emptyState: "Aucune mémoire enregistrée pour le moment",
    clearModal: {
      title: "Effacer la Mémoire ?",
      message:
        "Cette action ne peut pas être annulée. Tout le contexte appris et les préférences de l'utilisateur seront définitivement supprimés.",
      cancel: "Annuler",
      confirm: "Effacer la Mémoire",
    },
    errors: {
      loadFailed: "Échec du chargement de la mémoire",
      clearFailed: "Échec de l'effacement de la mémoire",
    },
    success: {
      cleared: "Mémoire effacée.",
    },
  },
  qrScanner: {
    permission: {
      message:
        "Nous avons besoin de votre autorisation pour afficher la caméra",
      grant: "Accorder l'autorisation",
    },
    header: "Scanner le code QR",
    instruction: "Aligner le code dans le cadre pour scanner",
  },
  history: {
    tabs: {
      all: "Tout",
      transfers: "Transferts",
      trades: "Échanges",
    },
    searchPlaceholder: "rechercher des échanges, des transactions...",
    empty: "Aucune transaction trouvée",
    time: {
      justNow: "À l'instant",
      minutesAgo: "il y a {{count}}m",
      hoursAgo: "il y a {{count}}h",
      daysAgo: "il y a {{count}}j",
      recently: "Récemment",
    },
    types: {
      swap: "Échange",
      transfer: "Transfert",
      received: "Reçu",
      sent: "Envoyé",
    },
    unknown: "Inconnu",
    unknownTransaction: "Transaction inconnue",
  },
  notifications: {
    success: {
      title: "Transaction Réussie",
      message: "Appuyez pour en savoir plus",
    },
    error: {
      title: "Échec de la Transaction",
      message: "Appuyez pour en savoir plus",
    },
    warning: {
      title: "Un Problème est Survenu",
      message: "Appuyez pour réessayer",
    },
  },
};
