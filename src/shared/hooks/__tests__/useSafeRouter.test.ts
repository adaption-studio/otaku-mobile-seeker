import { beforeEach, describe, expect, it } from 'bun:test';
import {
  isNavigationAllowed,
  resetNavigationLock,
} from '../../utils/navigationLock';

describe('navigationLock', () => {
  beforeEach(() => {
    resetNavigationLock();
  });

  it('allows the first navigation action immediately', () => {
    expect(isNavigationAllowed(500)).toBe(true);
  });

  it('drops rapid duplicate navigation attempts within cooldown', () => {
    expect(isNavigationAllowed(500)).toBe(true);
    // Rapid duplicate tap (e.g. user double clicks agent card)
    expect(isNavigationAllowed(500)).toBe(false);
    expect(isNavigationAllowed(500)).toBe(false);
  });

  it('allows navigation after cooldown has elapsed', async () => {
    expect(isNavigationAllowed(50)).toBe(true);
    expect(isNavigationAllowed(50)).toBe(false);

    await new Promise((resolve) => setTimeout(resolve, 60));

    expect(isNavigationAllowed(50)).toBe(true);
  });

  it('resets lock explicitly when resetNavigationLock is invoked', () => {
    expect(isNavigationAllowed(500)).toBe(true);
    expect(isNavigationAllowed(500)).toBe(false);

    resetNavigationLock();

    expect(isNavigationAllowed(500)).toBe(true);
  });
});
