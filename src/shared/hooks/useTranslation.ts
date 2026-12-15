import { useCallback } from 'react';

import { translate, type TranslationParams } from '@/services/i18n';
import { usePreferencesContext } from '@/shared/providers/PreferencesProvider';

/**
 * Reactive translation hook bound to the user's selected display language.
 */
export function useTranslation() {
  const { language, setLanguage } = usePreferencesContext();

  const t = useCallback(
    (key: string, params?: TranslationParams): string =>
      translate(language, key, params),
    [language],
  );

  return {
    t,
    language,
    setLanguage,
  };
}
