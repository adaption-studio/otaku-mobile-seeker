export type RaccoonForm = 'squircle' | 'boxy' | 'roundy' | 'wide' | 'cloud';

export type RaccoonExpression =
  | 'idle'
  | 'thinking'
  | 'happy'
  | 'wink'
  | 'hearts'
  | 'sparkles'
  | 'angry'
  | 'squeezed'
  | 'sleepy'
  | 'sleeping'
  | 'xx'
  | 'dots';

export const RACCOON_FORMS: readonly { readonly id: RaccoonForm; readonly label: string }[] = [
  { id: 'squircle', label: 'Squircle' },
  { id: 'boxy', label: 'Boxy' },
  { id: 'roundy', label: 'Roundy' },
  { id: 'wide', label: 'Wide' },
  { id: 'cloud', label: 'Cloud' },
];

export const AGENT_MARK_COLORS = [
  { id: 'gray', label: 'Silver', value: '#D9D9D9' },
  { id: 'purple', label: 'Purple', value: '#CB30E0' },
  { id: 'blue', label: 'Blue', value: '#0088FF' },
  { id: 'yellow', label: 'Yellow', value: '#FFCC00' },
  { id: 'red', label: 'Red', value: '#FF383C' },
  { id: 'green', label: 'Green', value: '#34C759' },
] as const;

export const DEFAULT_AGENT_COLOR = AGENT_MARK_COLORS[3].value;

export const DEFAULT_AGENT_FORM: RaccoonForm = 'squircle';

export interface AgentStrategyPreset {
  readonly instructions: string;
  readonly xHandles: readonly string[];
  readonly wallets: readonly string[];
}

export const DEFAULT_STRATEGIES = {
  'DeFi Sniper': {
    instructions:
      'Scan newly initialized liquidity pools on Raydium with minimum $20k initial liquidity. Automatically check dev wallet history and mint authority freeze. Max buy 1.5 SOL with 15% trailing stop-loss.',
    xHandles: ['@dexscreener', '@RaydiumProtocol', '@solana'],
    wallets: ['7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU'],
  },
  'Meme Scalper': {
    instructions:
      'Real-time Solana pool scalp bot targeting momentum breakouts. Enter on >30% 5m volume spike with verified liquidity, take profit at 2x and stop loss at -15%.',
    xHandles: ['@pumpdotfun', '@dexscreener'],
    wallets: ['5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1'],
  },
  'Whale Tracker': {
    instructions:
      'Alerts and mirrors high-conviction trades when tracked smart wallets move funds into liquid Solana tokens. Cap position size at 10% of portfolio with strict stop-loss.',
    xHandles: ['@whale_alert', '@solscan_io'],
    wallets: ['85bvhEvbFf3q2yqY1L3vJqJtD5o4M3j7k1R902kdLaPs'],
  },
  'Yield Farmer': {
    instructions:
      'Auto-compound Solana staking and lending yields across Kamino, Marinade, and Meteora while keeping at least 20% liquid SOL reserves for gas and opportunities.',
    xHandles: ['@KaminoFinance', '@MeteoraAG', '@Orca_so'],
    wallets: [],
  },
} satisfies Record<string, AgentStrategyPreset>;

export interface AgentCreateTemplate {
  readonly id: string;
  readonly title: string;
  readonly blurb: string;
  readonly instructions: string;
}

export const AGENT_CREATE_TEMPLATES: readonly AgentCreateTemplate[] = [
  {
    id: 'safe-stocks',
    title: 'SAFE Stocks',
    blurb: 'Explore established tokenized stocks',
    instructions:
      'Prioritize capital preservation, diversification, and liquidity while seeking modest long-term growth through established tokenized assets. Use a target allocation of 40% liquid stablecoin reserves, 30% tokenized gold, 20% broad-market equities, and 10% established companies. Avoid leverage and microcaps, rebalance monthly when allocations drift >5%, and pause new entries if liquidity weakens.',
  },
  {
    id: 'token-500',
    title: 'Token 500',
    blurb: 'Explore the top 500 crypto assets',
    instructions:
      'Stay inside the top 500 crypto assets by market cap. Prefer deep liquidity, skip microcaps outside that set, and rotate toward leaders when a holding falls out of the set.',
  },
  {
    id: 'lucky-10x',
    title: 'Lucky 10X',
    blurb: 'Scout high-risk tokens with 10X potential',
    instructions:
      'Scout early tokens with asymmetric upside. Size entries small, require visible liquidity, and exit when a position reaches 10x or the thesis breaks.',
  },
  {
    id: 'daily-plus-2',
    title: 'Daily +2%',
    blurb: 'Target 2% daily gains, with lower risk support',
    instructions:
      'Target about 2% daily gains with a bias toward lower-risk, liquid pairs. Cut losers quickly and stop new entries after the daily target is met.',
  },
  {
    id: 'daily-2x',
    title: 'Daily 2X',
    blurb: 'Explore high-risk daily 2X strategies',
    instructions:
      'Look for high-risk setups that can double in a day. Use tight invalidation, small size, and do not average down.',
  },
  {
    id: 'promising-projects',
    title: 'Promising Projects',
    blurb: 'Discover early projects with potential',
    instructions:
      'Discover early projects with a working product, an identifiable team or community, and real liquidity. Pass on anonymous copies and tokens with a frozen mint authority.',
  },
];

export function randomAgentStrategy(): AgentStrategyPreset {
  const fromTemplates: AgentStrategyPreset[] = AGENT_CREATE_TEMPLATES.map((template) => ({
    instructions: template.instructions,
    xHandles: [],
    wallets: [],
  }));

  const pool: AgentStrategyPreset[] = [...Object.values(DEFAULT_STRATEGIES), ...fromTemplates];
  const index = Math.floor(Math.random() * pool.length);

  return pool[index] ?? fromTemplates[0];
}
