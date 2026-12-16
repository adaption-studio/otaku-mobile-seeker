const LEGACY_SUPABASE_AVATAR_PATTERN =
  /^https:\/\/mksgmowfilwndzebojup\.supabase\.co\/storage\/v1\/object\/public\/profile\/p([1-6])\.png$/u;

export const DEFAULT_AVATARS = [
  'https://mobile-app.otakufinance.trade/avatars/default/p1.png',
  'https://mobile-app.otakufinance.trade/avatars/default/p2.png',
  'https://mobile-app.otakufinance.trade/avatars/default/p3.png',
  'https://mobile-app.otakufinance.trade/avatars/default/p4.png',
  'https://mobile-app.otakufinance.trade/avatars/default/p5.png',
  'https://mobile-app.otakufinance.trade/avatars/default/p6.png',
] as const;

export function pickDeterministicDefaultAvatar(seed: string): string {
  if (seed.length === 0) {
    return DEFAULT_AVATARS[0];
  }

  let hash = 0;

  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }

  return DEFAULT_AVATARS[hash % DEFAULT_AVATARS.length] ?? DEFAULT_AVATARS[0];
}

export function resolveUserAvatarUri(
  avatarUrl: string | null | undefined,
  walletAddress?: string | null,
): string {
  const seed = walletAddress?.trim() ?? 'otaku-seeker';
  const trimmed = avatarUrl?.trim() ?? '';

  if (trimmed.length === 0) {
    return pickDeterministicDefaultAvatar(seed);
  }

  const legacyMatch = LEGACY_SUPABASE_AVATAR_PATTERN.exec(trimmed);

  if (legacyMatch !== null) {
    const slot = Number(legacyMatch[1]) - 1;

    return DEFAULT_AVATARS[slot] ?? pickDeterministicDefaultAvatar(seed);
  }

  try {
    const parsed = new URL(trimmed);

    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return pickDeterministicDefaultAvatar(seed);
  }

  return pickDeterministicDefaultAvatar(seed);
}
