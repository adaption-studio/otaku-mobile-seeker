import { useCallback } from 'react';

import {
  convertUsdToCurrency,
  formatCurrencyAmount,
  formatMarketCapCurrency,
  getCurrencyMultiplier,
  getCurrencySymbol,
} from '@/services/rates';
import { usePreferencesContext } from '@/shared/providers/PreferencesProvider';

/**
 * Reactive currency preference + USD-to-selected-currency conversion & formatting.
 */
export function useCurrency() {
  const {
    currency,
    setCurrency,
    rates,
    ratesLoading,
    ratesError,
    refreshRates,
    solPriceUsd,
    setSolPriceUsd,
  } = usePreferencesContext();

  const symbol = getCurrencySymbol(currency);
  const multiplier = getCurrencyMultiplier(currency, rates, solPriceUsd);

  const convertAmount = useCallback(
    (usdAmount: number): number =>
      convertUsdToCurrency(usdAmount, currency, rates, solPriceUsd),
    [currency, rates, solPriceUsd],
  );

  const formatAmount = useCallback(
    (usdAmount: number, fractionDigits?: number): string =>
      formatCurrencyAmount(usdAmount, currency, rates, {
        fractionDigits,
        solPriceUsdOverride: solPriceUsd,
      }),
    [currency, rates, solPriceUsd],
  );

  const formatMarketCap = useCallback(
    (usdMarketCap: number): string =>
      formatMarketCapCurrency(usdMarketCap, currency, rates, solPriceUsd),
    [currency, rates, solPriceUsd],
  );

  return {
    currency,
    setCurrency,
    symbol,
    multiplier,
    rates,
    isLoading: ratesLoading,
    error: ratesError,
    refetch: refreshRates,
    setSolPriceUsd,
    convertAmount,
    formatAmount,
    formatMarketCap,
  };
}
