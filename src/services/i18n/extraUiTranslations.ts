import type { SupportedLanguage } from './seekerTranslations';

export type ExtraUiLocaleStrings = {
  agentHeader: {
    agentsTab: string;
    chatsTab: string;
    searchConversations: string;
    fund: string;
    withdraw: string;
    deleteTitle: string;
    deleteBody: string;
  };
  chatScreen: {
    untitledChat: string;
    thinking: string;
    retryLoading: string;
    retryResponse: string;
    retrySaving: string;
  };
  swapUi: {
    title: string;
    makeSwap: string;
    fees: string;
  };
  sendUi: {
    title: string;
    privateSend: string;
    soon: string;
    recipientPlaceholder: string;
    paste: string;
  };
  networkActions: {
    checking: string;
    retry: string;
  };
};

export const EXTRA_UI_TRANSLATIONS: Record<SupportedLanguage, ExtraUiLocaleStrings> = {
  en: {
    agentHeader: {
      agentsTab: 'Agents',
      chatsTab: 'Chats',
      searchConversations: 'Search conversations...',
      fund: 'Fund',
      withdraw: 'Withdraw',
      deleteTitle: 'Delete Agent',
      deleteBody: 'Are you sure you want to delete {{name}}? Any remaining funds will be returned to your main wallet.',
    },
    chatScreen: {
      untitledChat: 'Untitled Chat',
      thinking: 'Thinking...',
      retryLoading: 'Retry loading',
      retryResponse: 'Retry response',
      retrySaving: 'Retry saving',
    },
    swapUi: { title: 'Swap', makeSwap: 'Make swap', fees: 'fees 0.1%' },
    sendUi: { title: 'Send', privateSend: 'Private Send', soon: 'Soon', recipientPlaceholder: 'To: Solana address or .sol domain...', paste: 'Paste' },
    networkActions: { checking: 'Checking...', retry: 'Retry' },
  },
  ar: {
    agentHeader: {
      agentsTab: 'الوكلاء',
      chatsTab: 'المحادثات',
      searchConversations: 'ابحث في المحادثات...',
      fund: 'تمويل',
      withdraw: 'سحب',
      deleteTitle: 'حذف الوكيل',
      deleteBody: 'هل أنت متأكد من حذف {{name}}؟ سيتم إرجاع أي أموال متبقية إلى محفظتك الرئيسية.',
    },
    chatScreen: {
      untitledChat: 'محادثة جديدة',
      thinking: 'جارٍ التفكير...',
      retryLoading: 'إعادة التحميل',
      retryResponse: 'إعادة المحاولة',
      retrySaving: 'إعادة الحفظ',
    },
    swapUi: { title: 'مبادلة', makeSwap: 'إجراء المبادلة', fees: 'الرسوم 0.1%' },
    sendUi: { title: 'إرسال', privateSend: 'إرسال خاص', soon: 'قريباً', recipientPlaceholder: 'إلى: عنوان Solana أو نطاق .sol...', paste: 'لصق' },
    networkActions: { checking: 'جارٍ التحقق...', retry: 'إعادة المحاولة' },
  },
  de: {
    agentHeader: {
      agentsTab: 'Agenten',
      chatsTab: 'Chats',
      searchConversations: 'Unterhaltungen durchsuchen...',
      fund: 'Einzahlen',
      withdraw: 'Abheben',
      deleteTitle: 'Agent löschen',
      deleteBody: 'Möchtest du {{name}} wirklich löschen? Verbleibende Mittel werden an deine Haupt-Wallet zurückgesendet.',
    },
    chatScreen: {
      untitledChat: 'Neuer Chat',
      thinking: 'Denkt nach...',
      retryLoading: 'Erneut laden',
      retryResponse: 'Erneut versuchen',
      retrySaving: 'Erneut speichern',
    },
    swapUi: { title: 'Tauschen', makeSwap: 'Tausch ausführen', fees: 'Gebühr 0,1%' },
    sendUi: { title: 'Senden', privateSend: 'Privates Senden', soon: 'Bald', recipientPlaceholder: 'An: Solana-Adresse oder .sol-Domain...', paste: 'Einfügen' },
    networkActions: { checking: 'Prüfen...', retry: 'Wiederholen' },
  },
  es: {
    agentHeader: {
      agentsTab: 'Agentes',
      chatsTab: 'Chats',
      searchConversations: 'Buscar conversaciones...',
      fund: 'Depositar',
      withdraw: 'Retirar',
      deleteTitle: 'Eliminar agente',
      deleteBody: '¿Seguro que deseas eliminar a {{name}}? Los fondos restantes se devolverán a tu billetera principal.',
    },
    chatScreen: {
      untitledChat: 'Chat sin título',
      thinking: 'Pensando...',
      retryLoading: 'Reintentar carga',
      retryResponse: 'Reintentar respuesta',
      retrySaving: 'Reintentar guardado',
    },
    swapUi: { title: 'Intercambiar', makeSwap: 'Intercambiar', fees: 'comisión 0.1%' },
    sendUi: { title: 'Enviar', privateSend: 'Envío privado', soon: 'Pronto', recipientPlaceholder: 'Para: dirección Solana o dominio .sol...', paste: 'Pegar' },
    networkActions: { checking: 'Comprobando...', retry: 'Reintentar' },
  },
  fr: {
    agentHeader: {
      agentsTab: 'Agents',
      chatsTab: 'Chats',
      searchConversations: 'Rechercher des discussions...',
      fund: 'Alimenter',
      withdraw: 'Retirer',
      deleteTitle: "Supprimer l'agent",
      deleteBody: 'Voulez-vous vraiment supprimer {{name}} ? Les fonds restants seront renvoyés vers votre portefeuille principal.',
    },
    chatScreen: {
      untitledChat: 'Nouveau chat',
      thinking: 'Réflexion...',
      retryLoading: 'Réessayer',
      retryResponse: 'Réessayer',
      retrySaving: 'Réessayer',
    },
    swapUi: { title: 'Échanger', makeSwap: 'Effectuer le swap', fees: 'frais 0,1%' },
    sendUi: { title: 'Envoyer', privateSend: 'Envoi privé', soon: 'Bientôt', recipientPlaceholder: 'À : adresse Solana ou domaine .sol...', paste: 'Coller' },
    networkActions: { checking: 'Vérification...', retry: 'Réessayer' },
  },
  hi: {
    agentHeader: {
      agentsTab: 'एजेंट्स',
      chatsTab: 'चैट्स',
      searchConversations: 'बातचीत खोजें...',
      fund: 'जमा करें',
      withdraw: 'निकालें',
      deleteTitle: 'एजेंट हटाएं',
      deleteBody: 'क्या आप वाकई {{name}} को हटाना चाहते हैं? शेष राशि आपके मुख्य वॉलेट में वापस भेज दी जाएगी।',
    },
    chatScreen: {
      untitledChat: 'नई चैट',
      thinking: 'सोच रहा है...',
      retryLoading: 'पुनः लोड करें',
      retryResponse: 'पुनः प्रयास करें',
      retrySaving: 'पुनः सहेजें',
    },
    swapUi: { title: 'स्वैप', makeSwap: 'स्वैप करें', fees: 'शुल्क 0.1%' },
    sendUi: { title: 'भेजें', privateSend: 'निजी भेजें', soon: 'जल्द', recipientPlaceholder: 'प्रति: Solana पता या .sol डोमेन...', paste: 'पेस्ट' },
    networkActions: { checking: 'जांच हो रही है...', retry: 'पुनः प्रयास' },
  },
  ko: {
    agentHeader: {
      agentsTab: '에이전트',
      chatsTab: '채팅',
      searchConversations: '대화 검색...',
      fund: '입금',
      withdraw: '출금',
      deleteTitle: '에이전트 삭제',
      deleteBody: '{{name}}을(를) 삭제하시겠습니까? 남은 자금은 기본 지갑으로 반환됩니다.',
    },
    chatScreen: {
      untitledChat: '새 채팅',
      thinking: '생각 중...',
      retryLoading: '다시 불러오기',
      retryResponse: '응답 다시 시도',
      retrySaving: '저장 다시 시도',
    },
    swapUi: { title: '스왑', makeSwap: '스왑하기', fees: '수수료 0.1%' },
    sendUi: { title: '보내기', privateSend: '프라이빗 전송', soon: '예정', recipientPlaceholder: '받는 사람: Solana 주소 또는 .sol 도메인...', paste: '붙여넣기' },
    networkActions: { checking: '확인 중...', retry: '다시 시도' },
  },
  pt: {
    agentHeader: {
      agentsTab: 'Agentes',
      chatsTab: 'Chats',
      searchConversations: 'Buscar conversas...',
      fund: 'Depositar',
      withdraw: 'Sacar',
      deleteTitle: 'Excluir agente',
      deleteBody: 'Tem certeza de que deseja excluir {{name}}? Qualquer saldo restante será devolvido à sua carteira principal.',
    },
    chatScreen: {
      untitledChat: 'Novo chat',
      thinking: 'Pensando...',
      retryLoading: 'Tentar novamente',
      retryResponse: 'Tentar novamente',
      retrySaving: 'Salvar novamente',
    },
    swapUi: { title: 'Trocar', makeSwap: 'Fazer troca', fees: 'taxa 0,1%' },
    sendUi: { title: 'Enviar', privateSend: 'Envio privado', soon: 'Em breve', recipientPlaceholder: 'Para: endereço Solana ou domínio .sol...', paste: 'Colar' },
    networkActions: { checking: 'Verificando...', retry: 'Tentar' },
  },
  ru: {
    agentHeader: {
      agentsTab: 'Агенты',
      chatsTab: 'Чаты',
      searchConversations: 'Поиск диалогов...',
      fund: 'Пополнить',
      withdraw: 'Вывести',
      deleteTitle: 'Удалить агента',
      deleteBody: 'Удалить {{name}}? Оставшиеся средства будут возвращены на ваш основной кошелёк.',
    },
    chatScreen: {
      untitledChat: 'Новый чат',
      thinking: 'Думаю...',
      retryLoading: 'Повторить загрузку',
      retryResponse: 'Повторить ответ',
      retrySaving: 'Повторить сохранение',
    },
    swapUi: { title: 'Обмен', makeSwap: 'Обменять', fees: 'комиссия 0,1%' },
    sendUi: { title: 'Отправить', privateSend: 'Приватный перевод', soon: 'Скоро', recipientPlaceholder: 'Кому: адрес Solana или домен .sol...', paste: 'Вставить' },
    networkActions: { checking: 'Проверка...', retry: 'Повторить' },
  },
  tr: {
    agentHeader: {
      agentsTab: 'Ajanlar',
      chatsTab: 'Sohbetler',
      searchConversations: 'Sohbetlerde ara...',
      fund: 'Yatır',
      withdraw: 'Çek',
      deleteTitle: 'Ajanı Sil',
      deleteBody: '{{name}} silinsin mi? Kalan fonlar ana cüzdanınıza iade edilecektir.',
    },
    chatScreen: {
      untitledChat: 'Yeni Sohbet',
      thinking: 'Düşünüyor...',
      retryLoading: 'Tekrar yükle',
      retryResponse: 'Tekrar dene',
      retrySaving: 'Tekrar kaydet',
    },
    swapUi: { title: 'Takas', makeSwap: 'Takas yap', fees: 'ücret %0,1' },
    sendUi: { title: 'Gönder', privateSend: 'Gizli Gönderim', soon: 'Yakında', recipientPlaceholder: 'Alıcı: Solana adresi veya .sol alan adı...', paste: 'Yapıştır' },
    networkActions: { checking: 'Kontrol ediliyor...', retry: 'Tekrar dene' },
  },
  ur: {
    agentHeader: {
      agentsTab: 'ایجنٹس',
      chatsTab: 'چیٹس',
      searchConversations: 'گفتگو تلاش کریں...',
      fund: 'فنڈ',
      withdraw: 'نکالیں',
      deleteTitle: 'ایجنٹ حذف کریں',
      deleteBody: 'کیا آپ واقعی {{name}} کو حذف کرنا چاہتے ہیں؟ باقی رقم آپ کے مرکزی والٹ میں واپس کر دی جائے گی۔',
    },
    chatScreen: {
      untitledChat: 'نئی چیٹ',
      thinking: 'سوچ رہا ہے...',
      retryLoading: 'دوبارہ لوڈ کریں',
      retryResponse: 'دوبارہ کوشش کریں',
      retrySaving: 'دوبارہ محفوظ کریں',
    },
    swapUi: { title: 'سویپ', makeSwap: 'سویپ کریں', fees: 'فیس 0.1%' },
    sendUi: { title: 'بھیجیں', privateSend: 'نجی ارسال', soon: 'جلد', recipientPlaceholder: 'بنام: Solana پتہ یا .sol ڈومین...', paste: 'پیسٹ' },
    networkActions: { checking: 'جانچ ہو رہی ہے...', retry: 'دوبارہ کوشش' },
  },
  vi: {
    agentHeader: {
      agentsTab: 'Tác nhân',
      chatsTab: 'Trò chuyện',
      searchConversations: 'Tìm cuộc trò chuyện...',
      fund: 'Nạp tiền',
      withdraw: 'Rút tiền',
      deleteTitle: 'Xóa tác nhân',
      deleteBody: 'Bạn có chắc muốn xóa {{name}}? Mọi số dư còn lại sẽ được hoàn về ví chính của bạn.',
    },
    chatScreen: {
      untitledChat: 'Trò chuyện mới',
      thinking: 'Đang suy nghĩ...',
      retryLoading: 'Thử tải lại',
      retryResponse: 'Thử lại',
      retrySaving: 'Thử lưu lại',
    },
    swapUi: { title: 'Hoán đổi', makeSwap: 'Hoán đổi', fees: 'phí 0,1%' },
    sendUi: { title: 'Gửi', privateSend: 'Gửi riêng tư', soon: 'Sắp có', recipientPlaceholder: 'Đến: địa chỉ Solana hoặc tên miền .sol...', paste: 'Dán' },
    networkActions: { checking: 'Đang kiểm tra...', retry: 'Thử lại' },
  },
  zh: {
    agentHeader: {
      agentsTab: '代理',
      chatsTab: '聊天',
      searchConversations: '搜索对话...',
      fund: '充值',
      withdraw: '提现',
      deleteTitle: '删除代理',
      deleteBody: '确定要删除 {{name}} 吗？剩余资金将退回您的主钱包。',
    },
    chatScreen: {
      untitledChat: '新对话',
      thinking: '思考中...',
      retryLoading: '重新加载',
      retryResponse: '重试回复',
      retrySaving: '重试保存',
    },
    swapUi: { title: '兑换', makeSwap: '立即兑换', fees: '手续费 0.1%' },
    sendUi: { title: '发送', privateSend: '隐私发送', soon: '即将推出', recipientPlaceholder: '接收方：Solana 地址或 .sol 域名...', paste: '粘贴' },
    networkActions: { checking: '检查中...', retry: '重试' },
  },
};
