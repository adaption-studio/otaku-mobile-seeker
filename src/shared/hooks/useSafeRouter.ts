import { type Href, useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';

import {
  DEFAULT_NAVIGATION_COOLDOWN_MS,
  isNavigationAllowed,
} from '../utils/navigationLock';

export {
  DEFAULT_NAVIGATION_COOLDOWN_MS,
  isNavigationAllowed,
  resetNavigationLock,
} from '../utils/navigationLock';

/**
 * Standard hook for idempotent navigation in Expo Router.
 *
 * Prevents rapid double taps from pushing duplicate screens onto the navigation stack
 * or executing conflicting navigation actions in parallel.
 *
 * @param cooldownMs Minimum time in ms between navigation actions (defaults to 600ms, matching native screen transitions).
 */
export function useSafeRouter(
  cooldownMs: number = DEFAULT_NAVIGATION_COOLDOWN_MS,
) {
  const router = useRouter();

  const push = useCallback(
    (href: Href, options?: any) => {
      if (!isNavigationAllowed(cooldownMs)) {
        return;
      }

      // SAFETY: Expo Router generic href pass-through
      router.push(href as any, options);
    },
    [router, cooldownMs],
  );

  const navigate = useCallback(
    (href: Href, options?: any) => {
      if (!isNavigationAllowed(cooldownMs)) {
        return;
      }

      // SAFETY: Expo Router generic href pass-through
      router.navigate(href as any, options);
    },
    [router, cooldownMs],
  );

  const replace = useCallback(
    (href: Href, options?: any) => {
      if (!isNavigationAllowed(cooldownMs)) {
        return;
      }

      // SAFETY: Expo Router generic href pass-through
      router.replace(href as any, options);
    },
    [router, cooldownMs],
  );

  return useMemo(
    () => ({
      ...router,
      push,
      navigate,
      replace,
    }),
    [router, push, navigate, replace],
  );
}
