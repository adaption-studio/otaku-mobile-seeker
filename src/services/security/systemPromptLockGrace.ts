/**
 * Scoped, short-lived lock-grace guard strictly for explicit user-initiated
 * OS runtime permission dialogs and system media/document pickers.
 *
 * Security invariants (OWASP A01 / A07 / A10):
 * - Never suppresses the Recents privacy shield (`isPrivacyShieldVisible` still hides UI).
 * - Strictly bounded by `MAX_GRACE_MS` (30s ceiling); if the app remains non-active
 *   when the ceiling expires, registered expiry listeners immediately fail closed
 *   and lock the vault (`vaultService.lock()`).
 */
const DEFAULT_MAX_GRACE_MS = 30_000;

let activeTokenCounter = 0;

const activeDeadlines = new Map<number, number>();

const expiryTimers = new Map<number, ReturnType<typeof setTimeout>>();

const expiryListeners = new Set<() => void>();

function pruneExpired(nowMs: number): void {
  for (const [token, deadline] of activeDeadlines) {
    if (deadline <= nowMs) {
      activeDeadlines.delete(token);
      const timer = expiryTimers.get(token);

      if (timer !== undefined) {
        clearTimeout(timer);
        expiryTimers.delete(token);
      }
    }
  }
}

export function isSystemPromptLockGraceActive(nowMs = Date.now()): boolean {
  pruneExpired(nowMs);

  return activeDeadlines.size > 0;
}

export function subscribeSystemPromptLockGraceExpired(listener: () => void): () => void {
  expiryListeners.add(listener);

  return () => {
    expiryListeners.delete(listener);
  };
}

export async function withSystemPromptLockGrace<T>(
  task: () => Promise<T>,
  maxDurationMs = DEFAULT_MAX_GRACE_MS,
): Promise<T> {
  const boundedMs = Math.max(1_000, Math.min(DEFAULT_MAX_GRACE_MS, maxDurationMs));
  const token = ++activeTokenCounter;
  activeDeadlines.set(token, Date.now() + boundedMs);

  const timer = setTimeout(() => {
    activeDeadlines.delete(token);
    expiryTimers.delete(token);

    if (activeDeadlines.size === 0) {
      for (const listener of expiryListeners) {
        listener();
      }
    }
  }, boundedMs);

  expiryTimers.set(token, timer);

  try {
    return await task();
  } finally {
    activeDeadlines.delete(token);
    const existingTimer = expiryTimers.get(token);

    if (existingTimer !== undefined) {
      clearTimeout(existingTimer);
      expiryTimers.delete(token);
    }
  }
}
