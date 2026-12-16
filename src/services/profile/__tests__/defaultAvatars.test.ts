import { describe, expect, it } from 'bun:test';

import {
  DEFAULT_AVATARS,
  pickDeterministicDefaultAvatar,
  resolveUserAvatarUri,
} from '../defaultAvatars';

describe('defaultAvatars', () => {
  it('stores all six default avatars on Cloudflare R2 CDN', () => {
    expect(DEFAULT_AVATARS).toHaveLength(6);

    for (const uri of DEFAULT_AVATARS) {
      expect(uri).toStartWith('https://mobile-app.otakufinance.trade/avatars/default/p');
    }
  });

  it('picks deterministic fallback avatars and remaps legacy Supabase default URLs', () => {
    const first = pickDeterministicDefaultAvatar('So11111111111111111111111111111111111111112');
    const second = pickDeterministicDefaultAvatar('So11111111111111111111111111111111111111112');

    const avatarList: readonly string[] = DEFAULT_AVATARS;

    expect(first).toBe(second);
    expect(avatarList.includes(first)).toBe(true);

    expect(
      resolveUserAvatarUri(
        'https://mksgmowfilwndzebojup.supabase.co/storage/v1/object/public/profile/p4.png',
        'wallet123',
      ),
    ).toBe(DEFAULT_AVATARS[3]);

    expect(resolveUserAvatarUri('https://mobile-app.otakufinance.trade/avatars/custom/a.png', 'w1')).toBe(
      'https://mobile-app.otakufinance.trade/avatars/custom/a.png',
    );

    expect(resolveUserAvatarUri('javascript:alert(1)', 'wallet123')).toStartWith(
      'https://mobile-app.otakufinance.trade/avatars/default/',
    );
  });
});
