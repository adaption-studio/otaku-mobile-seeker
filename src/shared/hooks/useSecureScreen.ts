import { useEffect } from 'react';

import { ScreenSecurityService } from '@/services/security/screenSecurity';

/**
 * Enforces Android `FLAG_SECURE` and Recents screenshot blanking while the
 * enclosing sensitive screen is mounted (or while `enabled` is true).
 */
export function useSecureScreen(enabled = true): void {
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    return ScreenSecurityService.acquire();
  }, [enabled]);
}
