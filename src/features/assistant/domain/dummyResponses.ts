/**
 * Instant dummy response generator for Otaku AI Assistant overlay.
 */
export function getDummyResponse(query: string): string {
  const q = query.toLowerCase().trim();

  if (q.includes('noun')) {
    return (
      `**A noun** is a word that names a person, place, thing, or idea.\n\n` +
      `Here are the main types:\n\n` +
      `• **Common Nouns**: General names for items (e.g., *city*, *developer*, *token*).\n\n` +
      `• **Proper Nouns**: Specific names that are capitalized (e.g., *Otaku*, *Solana*, *Seeker*).\n\n` +
      `• **Concrete Nouns**: Physical things you can interact with through the senses (e.g., *laptop*, *coffee*, *ocean*).\n\n` +
      `• **Abstract Nouns**: Concepts, qualities, or ideas (e.g., *freedom*, *code*, *speed*).\n\n` +
      `• **Collective Nouns**: Groups of individuals or items (e.g., *team*, *cluster*, *crowd*).`
    );
  }

  if (q.includes('swap') || q.includes('trade')) {
    return (
      `### Token Swap Route\n\n` +
      `• **Route**: 0.5 SOL → ~75.25 USDC\n` +
      `• **Best Execution**: Raydium / Whirlpools via Jupiter\n` +
      `• **Estimated Network Fee**: <0.00001 SOL\n` +
      `• **Slippage**: 0.5% (Protected)\n\n` +
      `Hardware Seed Vault biometrics required before on-chain execution.`
    );
  }

  if (q.includes('balance') || q.includes('portfolio') || q.includes('sol')) {
    return (
      `### Portfolio Overview\n\n` +
      `• **SOL Balance**: 4.85 SOL (~$727.50 USD)\n` +
      `• **USDC Balance**: 250.00 USDC\n` +
      `• **Seed Vault**: Custody locked & secure on dedicated Seeker hardware.\n` +
      `• **24h Change**: +5.2% (+$48.10 USD)`
    );
  }

  if (q.includes('agent') || q.includes('bot') || q.includes('strategy')) {
    return (
      `### Otaku AI Agent\n\n` +
      `• **Status**: Active (Auto-rebalance)\n` +
      `• **Strategy**: Momentum & Yield Aggregation\n` +
      `• **Allocations**: 60% SOL / 30% USDC / 10% Jup\n` +
      `• **Uptime**: 99.98% across 14 trading cycles`
    );
  }

  if (q.includes('hey') || q.includes('hi') || q.includes('hello')) {
    return (
      `Hey! How can I help you out today?\n\n` +
      `I'm Otaku, your agentic AI assistant on Solana Seeker.\n\n` +
      `You can ask me to:\n` +
      `• Check token balances and portfolio stats\n` +
      `• Simulate token swaps and transfers\n` +
      `• Track automated AI trading agents\n` +
      `• Answer general knowledge and crypto questions`
    );
  }

  return (
    `### Otaku Assistant\n\n` +
    `I processed your query: **"${query}"**.\n\n` +
    `• **Intent**: Understood on-device with zero cloud latency.\n` +
    `• **Ecosystem**: Connected to Solana Seeker hardware layer.\n` +
    `• **Seed Vault**: Custody remains 100% locked and safe on your device.\n\n` +
    `Feel free to ask follow-up questions!`
  );
}
