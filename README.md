<p align="center">
  <img src="./assets/logo/splash-icon-light.png" alt="Otaku Logo" width="96" />
</p>

<h1 align="center">Otaku</h1>

<p align="center">
  <strong>Non-custodial Solana mobile wallet &amp; agentic DeFi interface — powered by CoinGecko API, Jupiter, Phoenix, and Helius.</strong>
</p>

<p align="center">
  <a href="https://mobile-app.otakufinance.trade/mobile-app/otaku-release.apk"><strong>Download Android APK</strong></a> ·
  <a href="https://otaku.finance/">Website</a> ·
  <a href="https://x.com/otaku_finance">X (@otaku_finance)</a> ·
  <a href="https://github.com/adaption-studio/otaku-app-backend">Backend Repo (otaku-app-backend)</a>
</p>

<p align="center">
  <a href="https://mobile-app.otakufinance.trade/mobile-app/otaku-release.apk">
    <img src="https://img.shields.io/badge/Android%20APK-Download%20v1.0.0%20(arm64--v8a)-FF383C?logo=android&logoColor=white" alt="Download Android Release APK" />
  </a>
  <img src="https://img.shields.io/badge/Solana-Mainnet%20%7C%20Seeker-9945FF?logo=solana&logoColor=white" alt="Solana" />
  <img src="https://img.shields.io/badge/Data-Powered%20by%20CoinGecko%20API-8DC63F?logo=coingecko&logoColor=white" alt="Powered by CoinGecko API" />
  <img src="https://img.shields.io/badge/Expo%2058-React%20Native%200.88.2-000020?logo=expo&logoColor=white" alt="Expo 58 + React Native 0.88.2" />
  <img src="https://img.shields.io/badge/Backend-Pure%20Bun%20%E2%89%A51.3.13-f472b6?logo=bun&logoColor=white" alt="Pure Bun >= 1.3.13" />
  <img src="https://img.shields.io/badge/Custody-100%25%20Non--Custodial-16a34a" alt="100% Non-Custodial" />
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT License" />
  </a>
</p>

---

## Why Otaku?

> In the early days, information was scattered all over the web → **Google** indexed and aggregated it into one search layer → **ChatGPT** gave users instant answers through a conversational interface.
>
> Protocols are fragmented and scattered everywhere onchain → **[@JupiterExchange](https://x.com/JupiterExchange)** aggregates that liquidity and routing into one layer → **[@otaku_finance](https://x.com/otaku_finance)** gives users instant access and execution across those protocols through an agentic interface.

Onchain users shouldn't have to juggle ten dashboards, block explorers, DEX tabs, and jargon just to check if a token is safe or execute a trade. **Otaku** brings the long tail of Solana markets, swaps, prediction markets, perpetuals, NFTs, and pre-trade safety checks into one consumer mobile interface — with a multimodal **Chat + Live Voice** assistant that proposes transactions signed strictly on-device with hardware biometrics.

- **Clear Everyday UX**: View holdings and live market feeds in **11 local currencies** (`USD`, `SOL`, `EUR`, `GBP`, `JPY`, `NGN`, `INR`, `BRL`, `VND`, `PHP`, `PKR`), inspect plain-language token security audits, and compare assets without tab overload.
- **Agentic Discovery & Execution**: Ask by text, live speech-to-speech voice, or screenshot/camera image; receive structured interactive UI cards (`token_overview`, `token_list`, `token_comparison`, `portfolio_snapshot`, `swap_preview`, `prediction_market`, `perp_market`, and more); and confirm proposed swaps, transfers, prediction bets, or perp orders locally with biometrics.
- **100% Non-Custodial**: Private keys, BIP-39 mnemonics, and Seed Vault material never leave the device. Every transaction proposed by the backend or AI passes through an on-device **Static Instruction Firewall** and RPC simulation before biometric signing.

---

## Screenshots & Product Showcase

### Hero Showcase

| Live Speech-to-Speech Voice & Trending Tokens | Token Details (`$TWO`), OHLCV & Quick AI Review |
| :---: | :---: |
| <img src="./assets/app-screens/Screenshot_1797372037.png" alt="Live Speech-to-Speech Voice Overlay and Trending Solana Tokens" width="260" /> | <img src="./assets/app-screens/Screenshot_1797375408.png" alt="Token Details Skia OHLCV Candlesticks and Quick AI Review" width="260" /> |
| *System-wide Android voice assistant with crimson FluidOrb, screen-capture tool, and CoinGecko-backed trending tokens with subscript micro-prices.* | *Skia GPU candlesticks (`1H`–`ALL`), token overview, and plain-English Quick AI Review citing mint/freeze authorities and liquidity risk.* |

| Discover Feed (Tokens, Predictions, Perps, Stocks) | Native Tokenized Stocks (RWA) Android Widget |
| :---: | :---: |
| <img src="./assets/app-screens/Screenshot_1797375308.png" alt="Discover Feed with CoinGecko Trending Solana Tokens" width="260" /> | <img src="./assets/app-screens/Screenshot_1797371716.png" alt="Native Tokenized Stocks RWA Home-Screen Widget" width="260" /> |
| *Ranked CoinGecko Solana pools (`Trending`, `Volume`, `Stocks`, `Market Cap`, `New`) powered by recycled `@legendapp/list` scrolling.* | *Real-time tokenized stocks on Solana (`ANT`, `SPCX`, `NVDAx`, `SPYx`, `MU`) accessible directly from the Android home screen.* |

### Full App Tour (Expandable)

<details>
<summary><strong>Wallet Core — Home Portfolio, Swap, Send &amp; Receive (4 screens)</strong></summary>

<br />

| Portfolio Home | Jupiter v2 Swap (`$SOL` → `$OTAKU`) | Send & `.sol` Domains | Receive QR |
| :---: | :---: | :---: | :---: |
| <img src="./assets/app-screens/Screenshot_1797375209.png" alt="Portfolio Home" width="220" /> | <img src="./assets/app-screens/Screenshot_1797375220.png" alt="Swap Screen" width="220" /> | <img src="./assets/app-screens/Screenshot_1797375216.png" alt="Send Screen" width="220" /> | <img src="./assets/app-screens/Screenshot_1797375212.png" alt="Receive QR Screen" width="220" /> |
| Unified `Tokens`, `Collectibles`, `Perps`, & `Predictions` tabs with instant actions. | Non-custodial swap quoting via Jupiter Swap v2 with auto fee display. | Direct SPL / SOL transfers with pure-Bun Bonfida `.sol` SNS domain resolution. | Branded Solana address QR code with one-tap copy. |

</details>

<details>
<summary><strong>Agentic AI &amp; Voice Assistant — Overlay Analysis, Chat Structured Cards &amp; Synced History (3 screens)</strong></summary>

<br />

| Overlay Wallet Analysis | Chat `token_list` Card | Synced Chat & Agent History |
| :---: | :---: | :---: |
| <img src="./assets/app-screens/Screenshot_1797368375.png" alt="Overlay Wallet Analysis" width="220" /> | <img src="./assets/app-screens/Screenshot_1797375287.png" alt="Chat Structured Card" width="220" /> | <img src="./assets/app-screens/Screenshot_1797375231.png" alt="Synced Chat History" width="220" /> |
| *On-screen `wallet_preview` card (`CiQ5...sSwG`) with live SPL/SOL valuations and plain-English summary.* | *Vercel AI SDK streaming `data-otaku-card` (`token_list`) hydrated server-side from CoinGecko.* | *PostgreSQL-persisted chat sessions & auto-generated titles (`gpt-4.1-nano`), synced across Voice & Chat.* |

</details>

<details>
<summary><strong>Predictions, Perpetuals, Curated dApps &amp; Preferences (8 screens)</strong></summary>

<br />

| Predictions Feed | French Election Market Details | Perpetual Markets | BTC-PERP Chart & Details |
| :---: | :---: | :---: | :---: |
| <img src="./assets/app-screens/Screenshot_1797375320.png" alt="Prediction Markets Feed" width="220" /> | <img src="./assets/app-screens/Screenshot_1797375392.png" alt="Prediction Market Details" width="220" /> | <img src="./assets/app-screens/Screenshot_1797375351.png" alt="Perpetuals Feed" width="220" /> | <img src="./assets/app-screens/Screenshot_1797375373.png" alt="BTC-PERP Details" width="220" /> |
| Live & Trending Jupiter Prediction Markets (`Politics`, `Crypto`, `Sports`, `Culture`, `Esports`). | Multi-outcome probability curve (`1H`–`MAX`), candidate images & Polymarket Gamma resolution. | Phoenix Trade isolated perpetuals across crypto & tokenized equities with funding & OI. | `40x` leverage perpetual market overview with real-time price updates & timeframe controls. |

| BTC-PERP Live L2 Order Book | Perps Auto-Close (TP / SL) | Curated dApp Directory | Profile & 11-Currency Settings |
| :---: | :---: | :---: | :---: |
| <img src="./assets/app-screens/Screenshot_1797375375.png" alt="BTC-PERP Live L2 Order Book" width="220" /> | <img src="./assets/app-screens/Screenshot_1797352758.png" alt="Perps Auto Close TP SL" width="220" /> | <img src="./assets/app-screens/Screenshot_1797375356.png" alt="Solana dApp Directory" width="220" /> | <img src="./assets/app-screens/Screenshot_1797375361.png" alt="Profile & Settings" width="220" /> |
| Live Phoenix `l2Book` WebSocket depth & real-time bid/ask spread. | Interactive Skia visual Take Profit & Stop Loss builder (`%` / `$` toggle). | 46 curated Solana DeFi, Tools, Marketplace & Trading dApps for in-app browsing. | Display currency (`11` fiat/SOL modes), username, language, notifications & haptics. |

</details>

---

## What Was Built From 1 Dec 2026 Onwards

**Prior baseline (Oct–Nov 2026)**: Early Expo / React Native wallet foundation with initial onboarding flow, encrypted vault storage scaffold, base navigation shell, and initial design-system tokens.

**Built from 1 Dec 2026 onwards for the CoinGecko Long Tail Hackathon**:

- **CoinGecko-Powered Consumer Discovery & Valuation**:
  - Live FX conversion and portfolio valuation across **11 currencies** (`USD`, `SOL`, `EUR`, `GBP`, `JPY`, `NGN`, `INR`, `BRL`, `VND`, `PHP`, `PKR`) backed by shared CoinGecko Pro Redis caching.
  - Discover feeds (`Trending`, `Volume`, `Stocks` RWA, `Market Cap`, `New`), token search by name / `$ticker` / mint address, Token Details with `@shopify/react-native-skia` OHLCV candlesticks (`1H`–`ALL`), NFT collection floor prices, and native Android home-screen widgets (`expo-widgets`).
- **Agentic AI Chat & Live Speech-to-Speech Voice Assistant**:
  - Vercel AI SDK (`ai` + `@ai-sdk/react`) streaming **12 typed structured output UI cards** (`conversation`, `token_overview`, `token_list`, `token_comparison`, `portfolio_snapshot`, `wallet_preview`, `wallet_tx_history`, `nft_collection`, `nft_item`, `swap_preview`, `prediction_market`, `perp_market`).
  - Native Android system overlay & Zoom Speech-to-Speech live voice assistant with crimson `FluidOrb` feedback, persistent PostgreSQL chat sync, multimodal camera/gallery/screenshot capture, and **16 shared non-custodial tools**.
  - **On-device biometric transaction proposals** (`swap`, `transfer`, `prediction`, `perp`) streamed over Chat SSE (`tx-proposal`) and Live Voice WebSockets (`tx.proposal`).
- **Pre-Swap Rug Checker, Trading & Hardware Security**:
  - Pre-trade token safety audit combining CoinGecko pool/liquidity metrics, Helius DAS mint/freeze authority & top-holder concentration, and RugCheck insider/rug signals.
  - Local **Static Instruction Firewall** (`src/services/tx-firewall/`), biometric `tx-enclave` signing, hardened MWA / WalletConnect v2 SIWS authentication, Jupiter Swap v2, Jupiter Prediction Markets v1 (with Polymarket Gamma parent-event resolution), Phoenix Trade isolated Perpetuals (with live L2 WebSocket orderbook & Auto-Close TP/SL), and unified Home positions.
- **Companion Pure-Bun Open-Source Backend ([`otaku-app-backend`](https://github.com/adaption-studio/otaku-app-backend))**:
  - Engineered from scratch starting **13 Dec 2026** on pure Bun (`Bun.serve`, `Bun.SQL`, `Bun.RedisClient`, `Bun.S3Client`, `Bun.cron`) with zero `any`/`unknown` TypeScript cheating and full OWASP Top 10 (2025) security controls.

---

## System Architecture

### End-to-End Platform Architecture

```mermaid
flowchart LR
  Mobile["Otaku Mobile App\n(Expo 58 / React Native 0.88.2\nBiometric Enclave + Tx Firewall)"] -->|HTTPS Bearer JWT| API["otaku-api\n(Pure Bun.serve HTTP + WS)"]
  Mobile -->|WSS otaku.jwt| API
  Mobile -.->|Direct SigV4 PUT| R2["Cloudflare R2\n(user-avatar)"]

  API -->|Bun.SQL| PG["PostgreSQL 17\n(pgvector)"]
  API -->|Bun.RedisClient| RCache["Redis-Cache\n(allkeys-lru)"]
  API -->|Bun.RedisClient| RQueue["Redis-Queue\n(noeviction + AOF)"]
  Worker["otaku-worker\n(Bun.cron + Redis Streams)"] -->|Bun.SQL + Redis| PG
  Worker --> RQueue
  API -->|Bun.S3Client Presign| R2

  API -->|Prices, FX, Pools, OHLCV, NFTs| CG["CoinGecko API\n(Pro + Onchain Solana)"]
  API -->|DAS, History, Webhooks, RPC| Helius["Helius & Solana RPC"]
  API -->|Swap v2 + Prediction v1 + Tokens v2| Jup["Jupiter API"]
  API -->|Perps REST + Shared WS Relay| Phx["Phoenix Trade"]
  API -->|Safety & Insiders| Rug["RugCheck API"]
  API -->|Chat SSE Tools| Azure["Azure AI Foundry\n(gpt-4.1-mini / nano)"]
  API -->|Speech-to-Speech WS| Zoom["Zoom Voice Agent"]
  Worker -->|Notifications| Expo["Expo Push API"]
```

### Non-Custodial Agentic Execution Sequence

Even when a trade starts inside a natural-language chat or live voice session, the server **never** touches private keys or signs transactions. It returns an **unsigned** serialized transaction checked independently on-device:

```mermaid
sequenceDiagram
  participant User as User (Voice or Chat)
  participant Mobile as Otaku Mobile + Tx Firewall
  participant API as otaku-app-backend (Bun)
  participant Data as CoinGecko / RugCheck / Jupiter
  participant Solana as Solana Mainnet & Helius

  User->>Mobile: Ask to audit or swap a token
  Mobile->>API: POST /api/v1/chat or WS /api/v1/ai/voice
  API->>Data: Execute tools (token check, OHLCV, Jupiter quote + unsigned tx)
  Data-->>API: Metrics + unsigned txBase64 (JWT-bound taker)
  API-->>Mobile: Structured UI Card + tx-proposal / tx.proposal
  Mobile->>Mobile: Resolve v0 ALTs + Static Instruction Firewall + RPC simulate
  Mobile->>User: Prompt hardware Biometric / Seed Vault signature
  User-->>Mobile: Approved & signed locally
  Mobile->>Solana: Broadcast signed transaction
  Solana-->>API: Helius Enhanced Webhook event
  API-->>Mobile: WSS wallet.portfolio.invalidate (instant balance refresh)
```

---

## Backend Architecture (`otaku-app-backend`)

The open-source backend ([`adaption-studio/otaku-app-backend`](https://github.com/adaption-studio/otaku-app-backend)) is engineered under a **Pure Bun Mandate** designed to run an entire production cluster (`otaku-api`, `otaku-worker`, PostgreSQL 17, dual Redis, S3/R2) under **< 4 GB total RAM** with **only 3 runtime npm dependencies** (`ai`, `@ai-sdk/openai`, `zod`).

### Pure-Bun Native Primitives (Zero Framework Bloat)

| Layer / Concern | Native Bun Primitive Used | Eliminated Node Bloat |
| :--- | :--- | :--- |
| HTTP, Routing & SSE | `Bun.serve({ routes, fetch, error })` + `BunRequest` | `express`, `fastify`, `koa`, `nestjs` |
| WebSockets & Pub/Sub | `Bun.serve({ websocket })`, `server.upgrade()`, `server.publish()` | `ws`, `socket.io`, `uWebSockets.js` |
| PostgreSQL 17 (`pgvector`) | `Bun.SQL` tagged templates & `sql.begin()` transactions | `pg`, `prisma`, `typeorm`, `sequelize` |
| Redis `7.2+` | `Bun.RedisClient` (`Redis-Cache` + `Redis-Queue`) | `ioredis`, `node-redis`, `bullmq` |
| Object Storage | `Bun.S3Client` native SigV4 `.presign()` (`120s` TTL) | `@aws-sdk/client-s3`, `minio` SDK |
| Cron & Queues | `Bun.cron(schedule, handler, { tz: "UTC" })` + Redis Streams | `node-cron`, `cron` |
| Crypto & Hashing | WebCrypto `crypto.subtle` (Ed25519, HMAC-SHA256), `Bun.CryptoHasher`, `Bun.randomUUIDv7()` | `jsonwebtoken`, `bcrypt`, `uuid`, `axios` |

### Hexagonal Clean Architecture & Migrations

Strict inward dependency direction (`transport` → `application` → `domain` ← `infrastructure`) ensures vendor DTOs and transport quirks never leak into business rules:

- **`src/transport/`** (`http/`, `ws/`): Route handlers, Zod request decoding, SSE chat streaming, Realtime Wallet/Perps WebSocket hub, Zoom Voice Agent WS proxy, and OWASP security headers.
- **`src/application/`** (`13` modules): `ai`, `auth`, `dapps`, `health`, `market`, `perps`, `portfolio`, `prediction`, `profile`, `push`, `referral`, `rpc`, `swap`.
- **`src/domain/`** (`15` pure port/VO contracts): Zero I/O imports; returns discriminated `Result<T, E>` / `Option<T>` values.
- **`src/infrastructure/`** (`11` concrete adapters): `postgres/` (with `4` SHA-256 checksum-verified SQL migrations: `001_phase1_auth_and_referrals.sql`, `002_phase3_portfolio_and_webhooks.sql`, `003_dapps_and_push_notifications.sql`, `004_ai_chat_and_memory.sql`), `redis/`, `storage/`, `solana/`, `jupiter/`, `phoenix/`, `market/`, `ai/`, `memory/`, `push/`, `logging/`.
- **`src/security/` & Mechanical Enforcement**: `tsc --noEmit` (TypeScript `7.0.2`), Oxlint + `anti-slop` + custom `strict-types` plugin enforcing **zero** `any`, `unknown`, `as`, `!`, or suppression comments, plus Semgrep SAST (`p/owasp-top-ten` + custom `.semgrep.yml`) and `bun audit` on every push.

---

## What Makes Otaku Fast

Performance in a mobile financial app comes from both zero-jank UI thread rendering and eliminating redundant network round-trips:

### Mobile Speed & Rendering Engineering

| Technique | Library & Scope | Performance Impact |
| :--- | :--- | :--- |
| **React Native New Architecture + Hermes** | `react-native 0.88.2`, `react 19.3.0`, `expo 58` | Fabric synchronous layout & TurboModules eliminate bridge serialization bottlenecks across screens. |
| **Recycled High-Density Lists** | `@legendapp/list` v3.6 (`8` screens) | Powers `PortfolioScreen`, `DiscoverScreen`, `DiscoverMoreScreen`, `ChatScreen`, `HistoryScreen`, `AgentScreen`, `AgentDetailsScreen`, and `TokenPickerModal` with view recycling for smooth scrolling on long token & prediction lists. |
| **GPU-Accelerated Charts** | `@shopify/react-native-skia` v2.14 (`11` modules) | Draws OHLCV candlesticks, live line charts, multi-outcome prediction probability curves, and interactive Auto-Close TP/SL sheets directly on GPU canvas at 60–120 FPS. |
| **UI-Thread Gestures & Animations** | `react-native-reanimated` v4.7 (`24` files), `react-native-worklets` 0.13, `react-native-gesture-handler` v3.3 | Skeleton shimmer transitions (`AppSkeleton` / `AppListSkeleton`), bottom-sheet springs, and interactive chart scrubbing execute purely on the UI thread worklet runtime. |
| **Synchronous JSI Cold-Start Storage** | `react-native-mmkv` v4.3 (`5` storage adapters) | Synchronous C++ JSI reads/writes for non-secret caches, MWA/WC state, and dApp permissions eliminate async `AsyncStorage` splash waterfalls. |
| **Disk + Memory Image Caching** | `expo-image` v58 (`49` usages) | Aggressive memory and disk caching for hundreds of token icons, NFT thumbnails, and candidate avatars during fast scrolling. |
| **Incremental AI Card Streaming** | `ai` v7 + `@ai-sdk/react` v4 + `react-native-streamdown` | Streams text deltas and typed `data-otaku-card` parts incrementally without re-mounting completed message nodes. |

### Backend Caching, Coalescing & Push Architecture

- **Zero-Polling Portfolio Indexing**: Wallets auto-register on Helius Enhanced Webhooks (sharded cleanly up to `100,000` addresses per webhook). Helius DAS `getAssetsByOwner` caches for `60m` and only invalidates on real onchain activity — pushing `wallet.portfolio.invalidate` straight to the app over WebSockets.
- **Cross-User Shared CoinGecko Caching**: A single global Redis key serves FX rates for all **11 app currencies**; batch token valuation handles up to `500` mints per CoinGecko Pro call on a `90s` shared TTL with a `15m` stale-on-error fallback if upstream rate limits spike.
- **Dual-Redis Isolation**: Volatile market/quote/orderbook data lives in `Redis-Cache` (`allkeys-lru`), completely isolated from security-critical `Redis-Queue` (`noeviction` + AOF) holding SIWS nonces, rate limits, `Idempotency-Key` locks, and JWT `jti` revocations.
- **Single-Flight RPC Blockhash Coalescing (`<= 400ms`)**: Burst swap/transfer builders share one `getLatestBlockhash` call per `400ms` window (`<= 30s` max cache age per `solana-dev` rules), with primary → fallback RPC failover under `10s` timeouts.
- **Shared Ref-Counted Perps WebSocket Relay**: `otaku-api` maintains a single upstream WebSocket to `wss://perp-api.phoenix.trade/v1/ws` and fans out `l2Book`, `fills`, `candles`, `allMids`, `marketStatsV2`, and JWT-bound `traderState` topics using native `Bun.serve` Pub/Sub.
- **Server-Side AI Card Hydration**: When the AI emits a `token_list` or `token_overview` card, the backend hydrates fresh CoinGecko OHLCV candle arrays and Jupiter v2 audit stats in parallel on the server before streaming `data-otaku-card` to mobile — cutting extra client follow-up fetches.

---

## Tech Stack & Libraries Reference

### Mobile App (`otaku-mobile-seeker`)

| Category | Verified Libraries & Versions |
| :--- | :--- |
| **Core Framework** | `expo` `58`, `expo-router` `~58.1.0`, `react` `19.3.0`, `react-native` `0.88.2`, `zod` `^4.6.7`, Bun `1.3.13` |
| **Solana & Custody** | `@solana/kit` `^8.4.0`, `@noble/curves` `^2.4.0`, `@noble/ciphers` `^2.4.0`, `@scure/bip39` `^2.5.0`, `bs58` `^6.0.0`, `@reown/walletkit` `^1.4.1`, `@walletconnect/core` `^2.23.0`, `expo-local-authentication` `~58.0.3`, `expo-secure-store` `~58.0.4`, `./plugins/withMobileWalletAdapter` |
| **UI, Charts & Performance** | `@legendapp/list` `^3.6.0`, `@shopify/react-native-skia` `^2.14.0`, `react-native-reanimated` `4.7.1`, `react-native-worklets` `0.13.0`, `react-native-gesture-handler` `~3.3.0`, `react-native-mmkv` `^4.3.2`, `expo-image` `~58.0.19`, `expo-blur`, `react-native-liquid-glassmorphism` `^1.2.1`, `expo-squircle-view`, `lottie-react-native`, Onest + Rubik fonts |
| **AI, Voice & Rich Output** | `ai` `^7.0.136`, `@ai-sdk/react` `^4.0.139`, `react-native-streamdown` `^0.3.0`, `react-native-enriched-markdown` `^1.1.1`, `remend`, `expo-audio`, `expo-camera`, `expo-image-picker`, `./plugins/withVoiceAssistant` |
| **Native Capabilities & Tooling** | `expo-widgets` `~58.0.33`, `expo-notifications`, `@metamask/react-native-webview`, `qrcode`, `oxlint` `1.78.0`, `@oxlint/plugins` `1.78.0`, `typescript` `~6.0.3` |

### Backend Repo (`otaku-app-backend`)

| Category | Verified Libraries & Primitives |
| :--- | :--- |
| **Runtime & Native APIs** | Pure **Bun `>= 1.3.13`** (`Bun.serve`, `Bun.SQL`, `Bun.RedisClient`, `Bun.S3Client`, `Bun.cron`, `Bun.CryptoHasher`, WebCrypto `crypto.subtle`) |
| **Runtime Dependencies (`3` total)** | `ai` `^7.1.1`, `@ai-sdk/openai` `^4.0.130`, `zod` `4.6.7` |
| **Quality & SAST Tooling** | `typescript` `7.0.2`, `oxlint` `1.97.0`, `@oxlint/plugins` `1.97.0`, vendored `anti-slop` + `strict-types`, Semgrep (`p/owasp-top-ten` + `.semgrep.yml`), `bun audit` |

---

## How CoinGecko API Is Used

CoinGecko API data powers token pricing, multi-currency FX normalization, long-tail DEX pool discovery, historical & intraday OHLCV charts, NFT floor valuation, and AI agent market intelligence across both native mobile screens and conversational workflows.

To keep credentials secure (`COINGECKO_API_KEY` never ships inside the mobile app bundle), all CoinGecko API calls run server-side through `otaku-app-backend` with shared Redis caching and stale-on-error resilience:

| CoinGecko Endpoint | Caching & Usage Across Otaku |
| :--- | :--- |
| `GET /simple/price` | Global FX rates across **11 currencies** (`USD`, `SOL`, `EUR`, `GBP`, `JPY`, `NGN`, `INR`, `BRL`, `VND`, `PHP`, `PKR`) + SOL / USDC / USDT market cap & 24h change hydration |
| `GET /simple/token_price/solana` | Batched SPL portfolio token prices (up to `500` mints), 24h change, and market caps (`90s` shared cache) |
| `GET /onchain/simple/networks/solana/token_price/{addresses}` | Long-tail Solana DEX token pricing fallback with `mcap_fdv_fallback=true` |
| `GET /onchain/networks/solana/trending_pools` | Live trending Solana DEX pools (`include=base_token`) powering Discover **Trending** and AI `getMarketData` |
| `GET /onchain/networks/solana/new_pools` | Newly deployed Solana DEX pools powering Discover **New** and early-stage discovery |
| `GET /onchain/search/pools` | Onchain Solana pool search (`network=solana&include=base_token`) powering search by name, `$ticker`, or mint address |
| `GET /onchain/networks/solana/tokens/{address}` | Token price, market cap, FDV, 24h volume, total reserve liquidity, and top DEX pools (`include=top_pools`) |
| `GET /onchain/networks/solana/tokens/{address}/info` | Token project descriptions and official links (website, X, Telegram, Discord) on Token Details |
| `GET /onchain/networks/solana/pools/{pool_address}/ohlcv/{timeframe}` | Candlestick OHLCV series (`minute` / `hour` / `day`) powering Skia Token Details charts and server-hydrated AI `token_overview` cards |
| `GET /nfts/list` & `GET /nfts/{id}` | Solana NFT collection lookup, floor prices, 24h volume, market caps, and artwork for Portfolio & AI `getNftCollection` |

> **Attribution**: Market prices, FX rates, onchain pool analytics, OHLCV charts, and NFT collection metrics are **Powered by [CoinGecko API](https://www.coingecko.com/en/api)** in accordance with the [CoinGecko Attribution Guide](https://brand.coingecko.com/resources/attribution-guide).

---

## How Solana & External APIs Are Used

### Solana Custody, Security & Onchain Flows

- **Hardware Seed Vault & Keystore (`@solana/kit`, MWA, WalletConnect v2)**: Private keys stay inside Android StrongBox / Solana Seeker Seed Vault (`expo-local-authentication`, `expo-secure-store`), paired with Mobile Wallet Adapter (`./plugins/withMobileWalletAdapter`) and WalletConnect v2 (`@reown/walletkit`).
- **On-Device Static Instruction Firewall ([`instructionFirewall.ts`](./src/services/tx-firewall/instructionFirewall.ts))**: Independently resolves v0 Address Lookup Tables, validates every top-level program against `ASSISTANT_ALLOWED_PROGRAMS` (`System`, `SPL Token`, `Token-2022`, `Associated Token`, `ComputeBudget`, `Memo` v1/v2, `Jupiter v6`, `Phoenix`), hard-blocks `Assign`, `AssignWithSeed`, `AdvanceNonceAccount`, `SetAuthority`, `Approve` / `ApproveChecked`, and external `CloseAccount`, simulates via RPC, and enforces fresh biometric verification.
- **SIWS Ed25519 Auth & SIMD-0385 v1**: Domain-bound Sign-In With Solana authentication with single-use `128`-bit challenges and enforced `maxSupportedTransactionVersion: 1` across the scoped RPC gateway.

### Full External API Integration Matrix

| Provider | Role in Otaku |
| :--- | :--- |
| **CoinGecko API** (`Pro` + `Onchain`) | 11-currency FX, portfolio batch valuation, trending/new DEX pools, pool search, token metadata/socials, OHLCV candles, NFT floors |
| **Helius** (`DAS`, `Parsed Events`, `Webhooks`, `RPC`) | Wallet holdings (`getAssetsByOwner`), token metadata/authorities (`getAsset`), supply & largest accounts, decoded tx history, `100k`-sharded Enhanced Webhooks, primary Solana RPC |
| **Jupiter API** (`Swap v2`, `Prediction v1`, `Tokens v2`) | Cached swap quotes (`/swap/v2/order`), unsigned swaps & execution, prediction markets discovery/orders/claims, curated lists (`toptrending/24h`, `stocks`, `toptraded/24h`, `v2/search`) |
| **Polymarket Gamma API** | Fallback event/market resolver & multi-outcome metadata when child prediction market IDs map back to full Polymarket events |
| **Phoenix Trade** (`REST` + `WSS`) | Isolated perpetuals markets, live L2 orderbooks, candles, funding rates, trader state/margin, unsigned order builders |
| **RugCheck API** | Pre-swap token risk score, rugged flag, insider graph detection, LP lock percentage, and warning summary |
| **Bonfida SNS (Onchain RPC)** | Pure-Bun PDA derivation resolving `.sol` domains (`vitalik.sol`) in Send & AI tools |
| **Azure AI Foundry + Vercel AI SDK** | Chat + tool orchestration (`gpt-4.1-mini`) and automatic session titling (`gpt-4.1-nano`) streaming typed `data-otaku-card` responses |
| **Zoom AI Services** | Low-latency Speech-to-Speech Voice Agent WebSocket proxied server-side (`x-api-key` never reaches mobile) sharing the exact AI toolkit |
| **Cloudflare R2 & Expo Push** | `Bun.S3Client` `120s` presigned `PUT` avatar uploads + authenticated transaction & alert push notifications via Expo |

### Shared AI Toolkit (`16` Tools) & Structured UI (`12` Cards)

Both **Streaming Chat** (`POST /api/v1/chat`) and **Live Voice** (`WS /api/v1/ai/voice`) share **16 non-custodial tools** and emit **12 typed UI card schemas**:

- **Market & Discovery (`6`)**: `getMarketData`, `getTokenDetails`, `searchTokens`, `getNftCollection`, `searchPredictionMarkets`, `getPerpMarkets`
- **Wallet, Safety & Memory (`6`)**: `checkTokenSafety`, `analyzeWallet`, `getWalletTransactionHistory`, `resolveSolanaDomain`, `quoteSwap`, `agentMemory`
- **Unsigned Tx Proposals (`4`)**: `prepareSwapTransaction`, `prepareTransferTransaction`, `preparePredictionOrder`, `preparePerpOrder`
- **Structured Card Schemas (`12`)**: `conversation`, `token_overview`, `token_list`, `token_comparison`, `portfolio_snapshot`, `wallet_preview`, `wallet_tx_history`, `nft_collection`, `nft_item`, `swap_preview`, `prediction_market`, `perp_market`

---

## Download Android Release APK

Install the pre-built production `arm64-v8a` APK directly on a **Solana Seeker** or modern Android device:

- **Direct Download:** [otaku-release.apk](https://mobile-app.otakufinance.trade/mobile-app/otaku-release.apk) (`74.52 MB`, `arm64-v8a`)
- **SHA-256:** `96b111928fe363230ccb12dd9897e857fb3b2dfce17e8f2fb31e1fa7354a6c57`

```bash
curl -fL -o otaku-release.apk https://mobile-app.otakufinance.trade/mobile-app/otaku-release.apk
adb install -r otaku-release.apk
```

---

## Running the App Locally

### Prerequisites

- [Bun](https://bun.sh) `>= 1.3.13`
- **Android / Solana Seeker builds**: Android Studio, Android SDK, and JDK 17 (or Xcode on macOS for iOS builds)
- Native config plugins (`MWA`, `VoiceAssistant`, `Skia`, `expo-widgets`, biometrics) require a native development build (`bun run android`), not Expo Go or Web.

### 1. Clone & Install

```bash
git clone https://github.com/adaption-studio/otaku-mobile-seeker.git
cd otaku-mobile-seeker
bun install
```

### 2. Configure Environment

Copy `.env.example` to `.env` (contains build-time `EXPO_PUBLIC_*` settings only — **never** place API secrets, private keys, or Seed Vault material in `.env`):

```bash
cp .env.example .env
```

| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `EXPO_PUBLIC_APP_ENV` | Runtime mode (`development` \| `production`) | `development` |
| `EXPO_PUBLIC_SOLANA_CLUSTER` | Target Solana cluster (`mainnet` \| `devnet`) | `mainnet` |
| `EXPO_PUBLIC_SOLANA_RPC_URL` | Optional custom client Solana RPC URL (defaults to authenticated backend RPC gateway) | `""` |
| `EXPO_PUBLIC_API_BASE_URL` | Otaku backend base URL (hosted API or your local `otaku-app-backend` URL) | `https://api.otakufinance.trade` |
| `EXPO_PUBLIC_WALLETCONNECT_PROJECT_ID` | Reown / WalletConnect project ID for dApp pairing | `""` |

### 3. Build & Run on Device or Emulator

```bash
bun run android   # Compile native Android / Solana Seeker dev client and launch
bun start         # Start Metro bundler for an already-installed dev build
```

### 4. (Optional) Run the Open-Source Backend Locally

The companion backend repository ([`otaku-app-backend`](https://github.com/adaption-studio/otaku-app-backend)) is open source. To run your own instance locally against PostgreSQL 17 + Redis `7.2+` and point `EXPO_PUBLIC_API_BASE_URL` to it:

```bash
git clone https://github.com/adaption-studio/otaku-app-backend.git
cd otaku-app-backend
bun install && cp .env.example .env
bun run db:migrate && bun run dev:api
```

### Scripts & Verification

| Command | Description |
| :--- | :--- |
| `bun install` | Install dependencies with Bun |
| `bun start` | Start Metro bundler |
| `bun run android` / `bun run ios` | Build and run native Android / iOS dev client |
| `bun run lint` | Run Oxlint + anti-slop rules |
| `bun run lint:fix` | Autofix spacing & formatting issues |
| `bun run typecheck` | Run TypeScript check (`tsc --noEmit`) |
| `bun test` | Run unit tests with Bun test runner |
| `bunx expo-doctor` | Validate Expo project configuration |

---

## Project Structure

```text
src/
├── app/        # Expo Router routes only (thin route wrappers)
├── config/     # Build-time config & EXPO_PUBLIC_* environment access
├── design/     # Design system foundations, UI primitives, typography (Onest / Rubik)
├── features/   # Feature-first modules (portfolio, discover, token-details, swap, predict, perps, assistant, chat, profile, onboarding, browser, ...)
├── services/   # I/O & security boundaries (tx-firewall, tx-enclave, vault, siws, mwa, walletconnect, solana, realtime, api, ...)
└── shared/     # Shared hooks, currency formatting, token utilities & types
```

See [STRUCTURE.md](./STRUCTURE.md) for architecture boundaries and dependency conventions.

---

## Security & Responsible Disclosure

- Private keys, BIP-39 recovery phrases, PINs, and raw signing payloads never leave the device.
- Every backend- or AI-proposed transaction must pass the on-device Static Instruction Firewall and user biometric prompt before signing.
- Never commit `.env` files, keystores, `google-services.json` credentials, or API secrets. See [CONTRIBUTING.md](./CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md).

---

## License & Attribution

- Licensed under the **[MIT License](./LICENSE)**.
- Market prices, FX rates, onchain pool analytics, OHLCV charts, and NFT collection data **Powered by [CoinGecko API](https://www.coingecko.com/en/api)** ([Attribution Guide](https://brand.coingecko.com/resources/attribution-guide)).
