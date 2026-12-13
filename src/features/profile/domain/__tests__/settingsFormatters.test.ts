import { describe, expect, it } from 'bun:test';

import {
  getCurrencyLabel,
  getCurrencySymbol,
  getLanguageLabel,
  isValidUsername,
  normalizeUsername,
} from '../settingsFormatters';

describe('Settings formatters', () => {
  describe('normalizeUsername', () => {
    it('adds leading @ symbol if missing', () => {
      expect(normalizeUsername('uselesstrader')).toBe('@uselesstrader');
    });

    it('preserves leading @ symbol', () => {
      expect(normalizeUsername('@uselesstrader')).toBe('@uselesstrader');
    });

    it('strips multiple leading @ symbols', () => {
      expect(normalizeUsername('@@@uselesstrader')).toBe('@uselesstrader');
    });

    it('removes spaces and disallowed characters', () => {
      expect(normalizeUsername('useless trader!')).toBe('@uselesstrader');
      expect(normalizeUsername('@trader_01.sol')).toBe('@trader_01.sol');
    });

    it('returns empty string for empty input', () => {
      expect(normalizeUsername('')).toBe('');
      expect(normalizeUsername('   ')).toBe('');
    });
  });

  describe('isValidUsername', () => {
    it('accepts valid usernames between 3 and 20 characters', () => {
      expect(isValidUsername('@uselesstrader')).toBe(true);
      expect(isValidUsername('abc')).toBe(true);
      expect(isValidUsername('@sol_guru')).toBe(true);
    });

    it('rejects usernames that are too short', () => {
      expect(isValidUsername('a')).toBe(false);
      expect(isValidUsername('@ab')).toBe(false);
      expect(isValidUsername('')).toBe(false);
    });

    it('rejects usernames longer than 20 characters', () => {
      expect(isValidUsername('this_handle_is_way_too_long_for_system')).toBe(false);
    });
  });

  describe('getCurrencySymbol & labels', () => {
    it('returns expected currency symbols across supported fiat and SOL options', () => {
      expect(getCurrencySymbol('USD')).toBe('$');
      expect(getCurrencySymbol('SOL')).toBe('◎');
      expect(getCurrencySymbol('EUR')).toBe('€');
      expect(getCurrencySymbol('GBP')).toBe('£');
      expect(getCurrencySymbol('JPY')).toBe('¥');
      expect(getCurrencySymbol('NGN')).toBe('₦');
      expect(getCurrencySymbol('INR')).toBe('₹');
      expect(getCurrencySymbol('BRL')).toBe('R$');
      expect(getCurrencySymbol('VND')).toBe('₫');
      expect(getCurrencySymbol('PHP')).toBe('₱');
      expect(getCurrencySymbol('PKR')).toBe('₨');
    });

    it('formats currency and native language display labels', () => {
      expect(getCurrencyLabel('NGN')).toBe('NGN (₦)');
      expect(getCurrencyLabel('EUR')).toBe('EUR (€)');
      expect(getLanguageLabel('en')).toBe('English');
      expect(getLanguageLabel('es')).toBe('Español');
      expect(getLanguageLabel('zh')).toBe('中文');
    });
  });
});
