import { describe, expect, it } from 'bun:test';

import {
  getCurrencySymbol,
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

  describe('getCurrencySymbol', () => {
    it('returns $ for USD and ◎ for SOL', () => {
      expect(getCurrencySymbol('USD')).toBe('$');
      expect(getCurrencySymbol('SOL')).toBe('◎');
    });
  });
});
