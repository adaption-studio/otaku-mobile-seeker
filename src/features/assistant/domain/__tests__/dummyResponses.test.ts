import { describe, expect, it } from 'bun:test';

import { getDummyResponse } from '../dummyResponses';

describe('getDummyResponse', () => {
  it('returns formatted noun definition when query mentions noun', () => {
    const res = getDummyResponse('what is a noun');
    expect(res).toContain('**A noun** is a word');
    expect(res).toContain('Common Nouns');
    expect(res).toContain('Proper Nouns');
    expect(res).toContain('Concrete Nouns');
    expect(res).toContain('Abstract Nouns');
    expect(res).toContain('Collective Nouns');
  });

  it('returns portfolio balance when query mentions balance or sol', () => {
    const res = getDummyResponse('check my sol balance');
    expect(res).toContain('Portfolio Overview');
    expect(res).toContain('4.85 SOL');
    expect(res).toContain('250.00 USDC');
    expect(res).toContain('Seed Vault');
  });

  it('returns swap route when query mentions swap or trade', () => {
    const res = getDummyResponse('swap 0.5 sol to usdc');
    expect(res).toContain('Token Swap Route');
    expect(res).toContain('Raydium / Whirlpools');
    expect(res).toContain('Seed Vault');
  });

  it('returns AI agent status when query mentions agent or bot', () => {
    const res = getDummyResponse('what is the agent doing');
    expect(res).toContain('Otaku AI Agent');
    expect(res).toContain('Active');
    expect(res).toContain('Momentum & Yield Aggregation');
  });

  it('returns friendly greeting when query says hi or hey', () => {
    const res = getDummyResponse('hey');
    expect(res).toContain('How can I help you out today?');
    expect(res).toContain('Solana Seeker');
  });

  it('returns default on-device response for unknown query', () => {
    const res = getDummyResponse('what is quantum computing');
    expect(res).toContain('Otaku Assistant');
    expect(res).toContain('what is quantum computing');
    expect(res).toContain('zero cloud latency');
  });
});
