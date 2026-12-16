export const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,14}$/u;

export function normalizeUsernameInput(raw: string): string {
  const withoutAt = raw.trim().replace(/^@+/u, '');

  return withoutAt.slice(0, 14);
}

export function isValidUsername(username: string): boolean {
  return USERNAME_PATTERN.test(username);
}
