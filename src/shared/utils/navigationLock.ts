export const DEFAULT_NAVIGATION_COOLDOWN_MS = 600;

let lastNavigationTimestamp = 0;

/**
 * Resets the navigation lock (useful for testing or programmatic resets).
 */
export function resetNavigationLock(): void {
  lastNavigationTimestamp = 0;
}

/**
 * Checks whether a navigation action is allowed under the current cooldown window.
 * Returns true and updates the lock timestamp if allowed, false if dropped.
 */
export function isNavigationAllowed(
  cooldownMs: number = DEFAULT_NAVIGATION_COOLDOWN_MS,
): boolean {
  const now = Date.now();

  if (now - lastNavigationTimestamp < cooldownMs) {
    return false;
  }

  lastNavigationTimestamp = now;

  return true;
}
