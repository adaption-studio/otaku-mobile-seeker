import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  detectBestSystemLanguage,
  resolveLocaleToLanguage,
  type SupportedLanguage,
} from '@/services/i18n';
import {
  type CurrencyCode,
  type FiatRatesSnapshot,
  isCurrencyCode,
  ratesService,
} from '@/services/rates';
import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage } from '@/services/storage/nonSecretStorage';

type PreferencesContextValue = {
  language: SupportedLanguage;
  setLanguage: (language: SupportedLanguage) => void;
  currency: CurrencyCode;
  setCurrency: (currency: CurrencyCode) => void;
  rates: FiatRatesSnapshot | null;
  ratesLoading: boolean;
  ratesError: string | null;
  refreshRates: (force?: boolean) => Promise<void>;
  solPriceUsd: number | null;
  setSolPriceUsd: (priceUsd: number | null) => void;
};

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function loadInitialLanguage(): SupportedLanguage {
  const stored = nonSecretStorage.getString(StorageKeys.settingsLanguage);

  if (stored) {
    const resolved = resolveLocaleToLanguage(stored);

    if (resolved) {
      return resolved;
    }
  }

  return detectBestSystemLanguage();
}

function loadInitialCurrency(): CurrencyCode {
  const stored = nonSecretStorage.getString(StorageKeys.settingsCurrency);

  if (stored) {
    const upper = stored.trim().toUpperCase();

    if (isCurrencyCode(upper)) {
      return upper;
    }
  }

  return 'USD';
}

type PreferencesProviderProps = {
  children: ReactNode;
  isAuthenticated: boolean;
  isOnboarded: boolean;
};

export function PreferencesProvider({
  children,
  isAuthenticated,
  isOnboarded,
}: PreferencesProviderProps) {
  const [language, setLanguageState] = useState<SupportedLanguage>(loadInitialLanguage);
  const [currency, setCurrencyState] = useState<CurrencyCode>(loadInitialCurrency);
  const [rates, setRates] = useState<FiatRatesSnapshot | null>(() => ratesService.getCachedRates());
  const [ratesLoading, setRatesLoading] = useState(false);
  const [ratesError, setRatesError] = useState<string | null>(null);
  const [solPriceUsd, setSolPriceUsd] = useState<number | null>(null);

  const setLanguage = useCallback((next: SupportedLanguage) => {
    setLanguageState(next);
    nonSecretStorage.setString(StorageKeys.settingsLanguage, next);
  }, []);

  const setCurrency = useCallback((next: CurrencyCode) => {
    setCurrencyState(next);
    nonSecretStorage.setString(StorageKeys.settingsCurrency, next);
  }, []);

  const refreshRates = useCallback(async (force = false) => {
    setRatesLoading(true);
    setRatesError(null);

    try {
      const snapshot = await ratesService.fetchLatestRates(force);

      setRates(snapshot);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load exchange rates.';

      setRatesError(message);
      console.warn('[PreferencesProvider] Failed to refresh rates:', err);
    } finally {
      setRatesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !isOnboarded) {
      return;
    }

    if (ratesService.isFresh(rates)) {
      return;
    }

    void refreshRates(false);
  }, [isAuthenticated, isOnboarded, rates, refreshRates]);

  useEffect(() => {
    if (!isAuthenticated || !isOnboarded) {
      return;
    }

    if (currency !== 'USD' && currency !== 'SOL' && !ratesService.isFresh(rates)) {
      void refreshRates(false);
    }
  }, [currency, isAuthenticated, isOnboarded, rates, refreshRates]);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      language,
      setLanguage,
      currency,
      setCurrency,
      rates,
      ratesLoading,
      ratesError,
      refreshRates,
      solPriceUsd,
      setSolPriceUsd,
    }),
    [
      currency,
      language,
      rates,
      ratesError,
      ratesLoading,
      refreshRates,
      setCurrency,
      setLanguage,
      solPriceUsd,
    ],
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferencesContext(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);

  if (!ctx) {
    throw new Error('usePreferencesContext must be used inside PreferencesProvider');
  }

  return ctx;
}
