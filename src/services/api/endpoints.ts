/**
 * Otaku backend endpoint paths (extracted from the legacy app contract).
 *
 * Auth endpoints implement wallet-keyless sessions: the client proves ownership
 * of a Solana public key by signing a server-issued challenge, then receives a
 * short-lived access token plus a rotating refresh token.
 */
export const Endpoints = {
  auth: {
    /** Request a signing nonce for a public key. */
    challenge: '/api/v1/auth/challenge',
    /** Verify the signed nonce and issue session tokens (returning user). */
    verify: '/api/v1/auth/verify',
    /** Request a canonical Solana Mobile SIWS payload (1-tap Seeker sign-in). */
    siwsChallenge: '/api/v1/auth/siws/challenge',
    /** Verify a 1-tap Solana Mobile SIWS proof (find-or-create wallet + tokens). */
    siwsVerify: '/api/v1/auth/siws/verify',
    /** First-time registration; same proof, creates the wallet profile. */
    register: '/api/v1/wallet/register',
    /** Rotate an expired access token using a refresh token. */
    refresh: '/api/v1/auth/refresh',
    /** Blacklist the current refresh token. */
    logout: '/api/v1/auth/logout',
    /** Permanently delete the account and all server-side data. */
    deleteAccount: '/api/v1/auth/delete-account',
    /** Issue or revoke a hardware-sealed device Voice API key for the Android system overlay. */
    voiceKey: '/api/v1/auth/voice-key',
  },
  push: {
    /** Register an Expo push token for the authenticated wallet. */
    register: '/api/v1/push/register',
    /** Remove an Expo push token for the authenticated wallet. */
    unregister: '/api/v1/push/unregister',
  },
  wallet: {
    /** Resolve the backend-proxied Solana RPC URL (authenticated). */
    rpcUrl: '/api/v1/wallet/rpc-url',
    /** Resolve a Solana domain (e.g. `.sol`) to a public key (authenticated). */
    resolveDomain: '/api/v1/wallet/resolve-domain',
    /** Enriched transaction history (authenticated). */
    transactions: '/api/v1/wallet/transactions',
  },
  dapps: {
    /** Tiered explore feed (preferred, geo, global). */
    explore: '/api/v1/dapps/explore',
    /** Catalog list with search and categories. */
    list: '/api/v1/dapps/list',
    /** All available dApp categories. */
    categories: '/api/v1/dapps/categories',
    /** Record dApp visit for ranking analytics (fire-and-forget). */
    visit: '/api/v1/dapps/visit',
  },
  prediction: {
    /** Panta prediction markets list. */
    markets: '/api/v1/prediction-markets',
    /** Active user prediction positions. */
    positions: '/api/v1/prediction-markets/positions',
    /** Quote order for prediction outcome. */
    quote: '/api/v1/prediction-markets/orders/quote',
    /** Build unsigned Solana transaction for prediction order. */
    build: '/api/v1/prediction-markets/orders/build',
    /** Submit signed prediction order. */
    submit: '/api/v1/prediction-markets/orders/submit',
  },
  portfolio: {
    /** Unified wallet portfolio: tokens, collectibles, totals (authenticated). */
    get: '/api/v1/portfolio',
    /** 7-day balance history series (authenticated). */
    balanceHistory: '/api/v1/portfolio/balance-history',
  },
  token: {
    /** Jupiter swap quote (authenticated). */
    quote: '/api/v1/token/quote',
    /** Build an unsigned swap transaction from a quote (authenticated). */
    swap: '/api/v1/token/swap',
    /** Submit a signed transaction (swap or transfer) for broadcast (authenticated). */
    submit: '/api/v1/token/submit-transaction',
  },
  studio: {
    /** Prepare unsigned Jupiter Studio bonding curve launch tx + metadata upload (authenticated). */
    prepare: '/api/v1/studio/tokens/prepare',
    /** Submit signed Jupiter Studio launch tx to index & broadcast via Studio API (authenticated). */
    submit: '/api/v1/studio/tokens/submit',
    /** Query unclaimed and total creator fees for a Jupiter Studio token mint or pool (authenticated). */
    fees: '/api/v1/studio/fees',
    /** Prepare unsigned Jupiter Studio creator fee claim tx (authenticated). */
    claimFees: '/api/v1/studio/fees/claim',
  },
  cleanup: {
    /** Scan SPL Token / Token-2022 accounts for locked rent SOL & burnable dust (authenticated). */
    accounts: '/api/v1/wallet/cleanup/accounts',
    /** Prepare unsigned native CloseAccount / BurnChecked+CloseAccount batches (authenticated). */
    prepare: '/api/v1/wallet/cleanup/prepare',
  },
  market: {
    /** Trending tokens (authenticated). */
    trending: '/api/v1/market/trending',
    /** Top gainers (authenticated). */
    gainers: '/api/v1/market/gainers',
    /** Highest 24h volume (authenticated). */
    volume: '/api/v1/market/volume',
    /** Tokenized stocks & ETFs (authenticated). */
    stocks: '/api/v1/market/stocks',
    /** Highest market-cap tokens (authenticated). */
    marketCap: '/api/v1/market/market-cap',
    /** Newly launched tokens (authenticated). */
    newTokens: '/api/v1/new-tokens',
    /** Live token search by name, ticker, or Solana mint address (authenticated). */
    search: '/api/v1/market/search',
    /** Detailed token metrics + OHLCV candles (authenticated). */
    tokenDetails: '/api/v1/market/tokens',
  },
  perps: {
    /** Phoenix perpetual markets overview (authenticated). */
    markets: '/api/v1/perps/markets',
    /** Build unsigned Solana transaction for 1-time Phoenix trader PDA onboarding (authenticated). */
    registerBuild: '/api/v1/perps/register/build',
    /** Co-sign (as Phoenix onboarder) and broadcast user-signed trader registration tx (authenticated). */
    registerSubmit: '/api/v1/perps/register/submit',
    /** Build unsigned Solana transaction for market perp order (authenticated). */
    marketOrder: '/api/v1/perps/orders/market',
    /** Build unsigned Solana transaction for limit perp order (authenticated). */
    limitOrder: '/api/v1/perps/orders/limit',
    /** Build unsigned Solana transaction for stop-loss conditional perp order (authenticated). */
    stopLossOrder: '/api/v1/perps/orders/stop-loss',
    /** Authenticated trader state / open positions. */
    traderState: '/api/v1/perps/trader/state',
  },
  ai: {
    /** Streaming AI chat (authenticated). */
    chat: '/api/v1/chat',
    /** Live speech-to-speech Zoom Voice Agent WebSocket proxy (authenticated). */
    voice: '/api/v1/ai/voice',
    /** Chat session collection: list (GET) / create (POST). */
    chats: '/api/v1/chats',
    /** AI memory: read (GET) / clear (DELETE). */
    memory: '/api/v1/ai/memory',
  },
  agents: {
    /** Agent collection: list (GET) / create (POST at /create). */
    base: '/api/v1/agents',
    create: '/api/v1/agents/create',
  },
  gamification: {
    /** Full user gamification stats (points, tier, rank). */
    stats: '/api/v1/gamification/stats',
    /** User rank + total players (public). */
    rank: '/api/v1/gamification/rank',
    /** Global leaderboard (public). */
    leaderboard: '/api/v1/gamification/leaderboard',
  },
  rates: {
    /** Latest USD-to-fiat exchange rates (authenticated). */
    latest: '/api/v1/rates',
  },
  user: {
    /** Authenticated user profile GET / PATCH. */
    profile: '/api/v1/user/profile',
    /** Unique username availability check. */
    checkUsername: '/api/v1/user/username/check',
  },
  bookmarks: {
    /** List (GET) or upsert (POST) user token bookmarks (authenticated). */
    base: '/api/v1/bookmarks',
    /** Merge local and backend token bookmarks atomically (PUT, authenticated). */
    sync: '/api/v1/bookmarks/sync',
    /** Remove a single bookmarked token by mint address (DELETE, authenticated). */
    remove: (mintAddress: string) =>
      `/api/v1/bookmarks/${encodeURIComponent(mintAddress)}`,
  },
  trigger: {
    /** Trigger V2 connection status for the authenticated wallet. */
    session: '/api/v1/trigger/session',
    /** Request Jupiter Trigger V2 SIWS challenge message. */
    authChallenge: '/api/v1/trigger/auth/challenge',
    /** Verify signed Trigger V2 challenge and store encrypted session. */
    authVerify: '/api/v1/trigger/auth/verify',
    /** List open/past Trigger V2 limit/TP/SL/OCO orders. */
    priceOrders: '/api/v1/trigger/orders/price',
    /** Prepare unsigned vault deposit transaction for a limit/TP/SL/OCO order. */
    preparePriceOrder: '/api/v1/trigger/orders/price/prepare',
    /** Submit signed deposit tx to register price order with Trigger V2. */
    confirmPriceOrder: '/api/v1/trigger/orders/price/confirm',
    /** Prepare unsigned withdrawal tx to cancel a limit order. */
    cancelPriceOrder: (orderId: string) =>
      `/api/v1/trigger/orders/price/${encodeURIComponent(orderId)}/cancel`,
    /** Submit signed cancellation tx to confirm price order removal. */
    confirmCancelPriceOrder: (orderId: string) =>
      `/api/v1/trigger/orders/price/${encodeURIComponent(orderId)}/confirm-cancel`,
    /** List active/past Trigger V2 DCA schedules. */
    dcaOrders: '/api/v1/trigger/orders/dca',
    /** Prepare unsigned vault deposit transaction for a DCA schedule. */
    prepareDcaOrder: '/api/v1/trigger/orders/dca/prepare',
    /** Submit signed deposit tx to register DCA schedule with Trigger V2. */
    confirmDcaOrder: '/api/v1/trigger/orders/dca/confirm',
    /** Prepare unsigned withdrawal tx to cancel an active DCA schedule. */
    cancelDcaOrder: (orderId: string) =>
      `/api/v1/trigger/orders/dca/${encodeURIComponent(orderId)}/cancel`,
    /** Submit signed cancellation tx to confirm DCA schedule removal. */
    confirmCancelDcaOrder: (orderId: string) =>
      `/api/v1/trigger/orders/dca/${encodeURIComponent(orderId)}/confirm-cancel`,
  },
  yield: {
    /** List curated Solana staking and DeFi earn yield opportunities. */
    opportunities: '/api/v1/yield/opportunities',
    /** List preferred Solana validators for a native staking yield. */
    validators: (yieldId: string) =>
      `/api/v1/yield/opportunities/${encodeURIComponent(yieldId)}/validators`,
    /** Fetch authenticated wallet's active/exiting/claimable Solana yield positions. */
    positions: '/api/v1/yield/positions',
    /** Prepare unsigned staking/deposit transactions. */
    enter: '/api/v1/yield/actions/enter',
    /** Prepare unsigned unstake/withdraw transactions. */
    exit: '/api/v1/yield/actions/exit',
    /** Prepare unsigned pending manage actions (CLAIM_REWARDS, WITHDRAW, etc.). */
    manage: '/api/v1/yield/actions/manage',
    /** Report signed Solana tx hash back to Yield.xyz lifecycle tracker. */
    submitHash: (transactionId: string) =>
      `/api/v1/yield/transactions/${encodeURIComponent(transactionId)}/submit-hash`,
  },
  plugins: {
    /** Curated MCP plugin catalog (Google Sheets, Notion, PayBox, DefiLlama, Birdeye, Custom). */
    catalog: '/api/v1/plugins/catalog',
    /** List authenticated user's connected MCP plugins and cached tools. */
    list: '/api/v1/plugins',
    /** Connect an MCP plugin via API key / bearer token (sealed in Terminal 3 TEE). */
    connect: '/api/v1/plugins/connect',
    /** Start OAuth 2.1 + PKCE sign-in for an OAuth-enabled MCP plugin. */
    oauthStart: '/api/v1/plugins/oauth/start',
    /** Re-discover remote MCP tools and check for schema drift. */
    sync: (pluginId: string) => `/api/v1/plugins/${encodeURIComponent(pluginId)}/sync`,
    /** Toggle enabled state, approve schema drift, or configure tool approval overrides. */
    update: (pluginId: string) => `/api/v1/plugins/${encodeURIComponent(pluginId)}`,
    /** Revoke Terminal 3 TEE secret and disconnect the plugin. */
    disconnect: (pluginId: string) => `/api/v1/plugins/${encodeURIComponent(pluginId)}`,
    /** Fetch Terminal 3 Merkle-signed plugin audit trail. */
    auditLog: '/api/v1/plugins/audit-log',
  },
} as const;
