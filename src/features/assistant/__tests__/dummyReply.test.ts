import { describe, expect, it } from 'bun:test';

import { buildDummyAssistantReply, streamDummyAssistantReply } from '../dummyReply';

describe('dummyReply', () => {
  it('returns topic-aware dummy replies for wallet, swap, predict, meme, staking, and offramp prompts', () => {
    expect(buildDummyAssistantReply('Check my SOL balance')).toContain('Seed Vault');
    expect(buildDummyAssistantReply('Swap 1 SOL to USDC')).toContain('liquidity pools');
    expect(buildDummyAssistantReply('Show Panta prediction market odds')).toContain('Panta prediction markets');
    expect(buildDummyAssistantReply('Show trending Solana meme coins')).toContain('meme coins');
    expect(buildDummyAssistantReply('How can I stake my SOL for yield?')).toContain('APY');
    expect(buildDummyAssistantReply('Help me offramp USDC to my bank account')).toContain('offramp');
  });

  it('includes the prompt in general fallback dummy replies', () => {
    const reply = buildDummyAssistantReply('What time is the next epoch?');

    expect(reply).toContain('What time is the next epoch?');
  });

  it('acknowledges uploaded screenshot, photo, camera, and file attachments in dummy replies', () => {
    const reply = buildDummyAssistantReply('Check this chart', [
      {
        kind: 'screen',
        name: 'screen_123.png',
        mediaType: 'image/png',
        dataUrl: 'data:image/png;base64,AAAA',
      },
    ]);

    expect(reply).toContain('screenshot (screen_123.png)');
    expect(reply).toContain('Check this chart');
  });

  it('streams chunks sequentially and finishes with isFinal=true', async () => {
    const controller = new AbortController();
    const updates: Array<{ text: string; isFinal: boolean }> = [];

    const result = await streamDummyAssistantReply({
      prompt: 'Check SOL balance',
      signal: controller.signal,
      initialDelayMs: 5,
      chunkDelayMs: 5,
      onUpdate: (text, isFinal) => {
        updates.push({ text, isFinal });
      },
    });

    expect(updates.length).toBeGreaterThan(1);
    expect(updates[updates.length - 1]?.isFinal).toBe(true);
    expect(updates[updates.length - 1]?.text).toBe(result);
  });

  it('aborts cleanly during the initial delay without emitting updates', async () => {
    const controller = new AbortController();
    const updates: Array<{ text: string; isFinal: boolean }> = [];

    const pending = streamDummyAssistantReply({
      prompt: 'Hello Otaku',
      signal: controller.signal,
      initialDelayMs: 100,
      chunkDelayMs: 10,
      onUpdate: (text, isFinal) => {
        updates.push({ text, isFinal });
      },
    });

    controller.abort();
    const result = await pending;

    expect(result).toBe('');
    expect(updates).toHaveLength(0);
  });
});
