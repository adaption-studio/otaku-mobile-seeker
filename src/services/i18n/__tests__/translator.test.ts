import { describe, expect, it } from 'bun:test';

import {
  isSupportedLanguage,
  resolveLocaleToLanguage,
  SUPPORTED_LANGUAGES,
  translate,
} from '../translator';

describe('i18n translator', () => {
  it('supports all 13 languages from the legacy app', () => {
    expect(SUPPORTED_LANGUAGES).toHaveLength(13);
    expect(SUPPORTED_LANGUAGES).toEqual([
      'en',
      'ar',
      'de',
      'es',
      'fr',
      'hi',
      'ko',
      'pt',
      'ru',
      'tr',
      'ur',
      'vi',
      'zh',
    ]);
  });

  it('translates both legacy keys and Seeker profile settings keys in every language', () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      expect(isSupportedLanguage(lang)).toBe(true);

      const cancel = translate(lang, 'common.cancel');
      const profileTab = translate(lang, 'tabs.profile');
      const languageTitle = translate(lang, 'profileSettings.language.title');
      const currencyTitle = translate(lang, 'profileSettings.currency.title');

      expect(cancel).not.toBe('common.cancel');
      expect(profileTab).not.toBe('tabs.profile');
      expect(languageTitle).not.toBe('profileSettings.language.title');
      expect(currencyTitle).not.toBe('profileSettings.currency.title');
      expect(translate(lang, 'portfolioUi.receive')).not.toBe('portfolioUi.receive');
      expect(translate(lang, 'discoverUi.sections.predict')).not.toBe('discoverUi.sections.predict');
      expect(translate(lang, 'agentUi.assets')).not.toBe('agentUi.assets');
      expect(translate(lang, 'chatUi.placeholder')).not.toBe('chatUi.placeholder');
      expect(translate(lang, 'tokenDetailsUi.askAi')).not.toBe('tokenDetailsUi.askAi');
      expect(translate(lang, 'receiveUi.bridge')).not.toBe('receiveUi.bridge');
      expect(translate(lang, 'networkUi.title')).not.toBe('networkUi.title');
      expect(translate(lang, 'agentHeader.agentsTab')).not.toBe('agentHeader.agentsTab');
      expect(translate(lang, 'agentHeader.chatsTab')).not.toBe('agentHeader.chatsTab');
      expect(translate(lang, 'chatScreen.untitledChat')).not.toBe('chatScreen.untitledChat');
      expect(translate(lang, 'swapUi.makeSwap')).not.toBe('swapUi.makeSwap');
      expect(translate(lang, 'sendUi.privateSend')).not.toBe('sendUi.privateSend');
      expect(translate(lang, 'networkActions.retry')).not.toBe('networkActions.retry');
      expect(translate(lang, 'onboardingUi.headline')).not.toBe('onboardingUi.headline');
      expect(translate(lang, 'onboardingUi.createWallet')).not.toBe('onboardingUi.createWallet');
      expect(translate(lang, 'onboardingUi.unlockWelcomeBack')).not.toBe('onboardingUi.unlockWelcomeBack');
      expect(translate(lang, 'dappUi.connectWallet')).not.toBe('dappUi.connectWallet');
      expect(translate(lang, 'dappUi.signInWithOtaku')).not.toBe('dappUi.signInWithOtaku');
      expect(translate(lang, 'predictUi.outcomes')).not.toBe('predictUi.outcomes');
      expect(translate(lang, 'agentDeployUi.deployButton')).not.toBe('agentDeployUi.deployButton');
      expect(translate(lang, 'historyUi.title')).not.toBe('historyUi.title');
      expect(translate(lang, 'browserUi.newTab')).not.toBe('browserUi.newTab');
      expect(translate(lang, 'assistantUi.copied')).not.toBe('assistantUi.copied');
    }
  });

  it('interpolates parameters cleanly', () => {
    expect(translate('en', 'chat.thoughtFor', { seconds: 4 })).toBe('Thought for 4s');
    expect(translate('es', 'common.exchanged', { amount: '10 SOL' })).toContain('10 SOL');
  });

  it('falls back to English or returns the key when unknown', () => {
    expect(translate('fr', 'nonexistent.key.path')).toBe('nonexistent.key.path');
  });

  it('resolves regional locale tags and aliases', () => {
    expect(resolveLocaleToLanguage('zh-Hans')).toBe('zh');
    expect(resolveLocaleToLanguage('zh_TW')).toBe('zh');
    expect(resolveLocaleToLanguage('pt-BR')).toBe('pt');
    expect(resolveLocaleToLanguage('es-MX')).toBe('es');
    expect(resolveLocaleToLanguage('xx-INVALID')).toBeNull();
  });
});
