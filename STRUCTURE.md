# Architecture

Otaku is a high-performance, non-custodial Solana wallet targeting Android and dedicated Solana Seeker hardware.
This document is the authoritative source of truth for codebase organization, architectural boundaries, security invariants, and performance engineering standards.

It is validated against current Expo guidance (<https://docs.expo.dev/agents.md>, <https://docs.expo.dev/llms.txt>), the React Native best-practices guidelines in `.agents/skills/react-native-best-practices`, and the audited security & performance architecture of the Clement Research Project.

---

## 1. Product Direction & Custody Model

Otaku operates as a 100% decentralized Web3 wallet. It delegates custody to hardware-isolated storage and gives users full sovereignty over their cryptographic keys.

### 1.1 Non-Custodial Hardware Keyring

- **Hardware-Backed Keystore**: Master keys and secrets are protected via the **Android Keystore System** (`expo-secure-store`) backed by hardware TEE / StrongBox.
- **Solana Key Derivation**: Standard BIP-39 mnemonic phrase generation (12 or 24 words) with SLIP-0010 Ed25519 derivation (`m/44'/501'/0'/0'`).
- **Flexible Private Key Import**: Full support for importing existing Solana accounts via 12/24-word recovery phrases, Base58 private keys, or raw 64-byte Hex private keys.
- **Ephemeral In-Memory Keyring**: Decrypted private keys exist only transiently in RAM during signing execution and are wiped immediately upon completion, app lock, or backgrounding (`wipeSensitiveData`).
- **Zero Centralized Identity**: Zero Google Auth, zero third-party custody servers, zero remote backup of private keys. Custody remains exclusively on-device.

### 1.2 Solana Seeker Integration

- Tailored for the Solana Mobile ecosystem, providing high-speed transaction execution, low-latency RPC synchronization, and hardware-accelerated dApp interactions.

---

## 2. Core Architectural Principles

1. **Thin routes.** `src/app` declares navigation and composes screen layouts. No data fetching, no business logic, and no direct native I/O in route files.
2. **Feature-first.** Each product domain owns its screens, components, hooks, domain models, and data access. Features **never** import from other features.
3. **Services are platform boundaries.** RPC, hardware keystore storage, biometrics, notifications, voice assistant, and the offline queue live in `src/services` behind typed interfaces. They are the only layer touching native modules, storage, and network I/O.
4. **Domain logic is React-free.** Validation, parsing, key derivation, formatting, cache keys, and data transforms are pure TypeScript functions, testable without a React renderer.
5. **Design tokens are law.** Colors, spacing, radii, typography, and motion tokens come exclusively from `src/design`; components and screens never hardcode ad-hoc styling primitives.
6. **Config is explicit.** Build-time constants and environment variables live in `src/config`; nothing else reads `process.env`.
7. **No fast-changing global context.** Slot, balance, market, and connection states use focused stores/hooks, never an app-wide context that re-renders the component tree.
8. **One screen, one home.** A route exists once in its appropriate group; gate availability with `Stack.Protected` instead of manual redirect loops.
9. **Zero silent failures.** In a financial application securing user assets, swallowing exceptions in empty `catch {}` blocks is strictly forbidden. All errors must be typed (`(err: unknown)`), logged with contextual prefixes, and surfaced via user-facing error states or toasts.
10. **Hardware-isolated custody.** Seed phrases and private keys never touch MMKV, plain disk, or unencrypted storage. Key material is stored exclusively in Android Keystore / SecureStore.
11. **Anti-clickjacking & provenance-verified dApp browser.** Injected Web3 providers (`window.solanaProvider`) must verify top-level frame execution (`if (window !== window.top) return;`) to prevent iframe clickjacking. dApp origin verification derives strictly from native WebView navigation events (`event.nativeEvent.url`), never from untrusted message payloads.
12. **60/120 FPS RenderThread navigation.** Heavy JavaScript operations (RPC synchronization, crypto transforms, large list parsing) are deferred until route transitions settle using `InteractionManager.runAfterInteractions` and native stack transitions.

---

## 3. Directory Layout

```text
.
├── app.json                  # Expo config (splash, icon, plugins, EAS projectId)
├── bun.lock                  # Bun lockfile — the only lockfile
├── codebase-memory.md        # Living changelog + decisions (keep updated)
├── AGENTS.md                 # Agent rules (Bun, security, memory upkeep)
├── clement-security.md       # Clement Research Project security audit & cross-reference
├── secure-wallet-architecture.md # Technical Solana & browser security specification
├── assets/
│   ├── animations/           # Lottie animations
│   ├── fonts/                # Onest (primary UI) + Rubik (display/numeric)
│   ├── logo/                 # Brand assets (PNG + SVG sources)
│   ├── mascot/               # Notification artwork
│   └── jail-break/           # Notification icon
├── modules/
│   ├── mobile-wallet-adapter/# Local Expo module for Solana Mobile Wallet Adapter 2.0 (`walletlib:2.1.1`) & Digital Asset Links
│   ├── native-assistant/     # Local Expo module for audio wake-word detection
│   └── native-vault-security/# Local Expo module for native BoringSSL PBKDF2, StrongBox AES-GCM sealing & FLAG_SECURE
├── plugins/                  # Expo config plugins (Android build/network/theme)
├── scripts/lint.mjs          # Oxlint wrapper (Node type-stripping for TS plugin)
├── tools/oxlint/anti-slop/   # Vendored lint ruleset (do not edit; upstream)
├── src/
│   ├── app/                  # Expo Router routes ONLY
│   ├── config/               # app.ts, environment.ts, solana.ts
│   ├── design/               # foundations/, components/, brand/, hooks/
│   ├── features/             # Feature-first product modules
│   ├── services/             # Platform boundaries (I/O, hardware keystore, network)
│   └── shared/               # Cross-cutting providers, hooks, utils, types
└── tsconfig.json             # Aliases: @/* -> src/*, @/assets/* -> assets/*
```

---

## 4. Routing (`src/app`)

Navigation is file-based via Expo Router. Every route is deep-linkable. Non-route code is forbidden in `src/app`.

### 4.1 Route Structure

```text
src/app/
  _layout.tsx                 # Root layout: providers, splash overlay, system bars, AppLockGate
  (auth)/
    _layout.tsx               # Auth stack layout
    index.tsx                 # Onboarding landing / welcome screen ("/")
    create-wallet.tsx         # Non-custodial BIP-39 mnemonic creation
    import-wallet.tsx         # Recovery phrase & private key import
    referral.tsx              # Referral code entry
    notifications.tsx         # Push notifications & voice assistant permissions
    wake-word.tsx             # Personal on-device openWakeWord ("Hey Otaku") training
    assistant.tsx             # Assistant camera permissions
    lock.tsx                  # Biometric / Passcode security selection
    pin.tsx                   # PIN entry & verification setup
  (app)/
    _layout.tsx               # Authenticated stack layout (slide_from_right & modals)
    (tabs)/
      _layout.tsx             # Main bottom tab navigator (AppTabBar)
      portfolio.tsx           # Portfolio balances, token accounts, collectibles
      ai.tsx                  # AI agents & thought streaming
      discover.tsx            # Curated ecosystem dApps & protocols
      profile.tsx             # User settings, network configuration, security options
    token/
      [id].tsx                # Token detail view with charts and stats
    chat/
      index.tsx               # AI conversation history
      [id].tsx                # Active AI chat stream
    agent/
      deploy.tsx              # Deploy autonomous on-chain agent
      thought.tsx             # Agent thought trace viewer
      [id].tsx                # Individual agent dashboard
    swap.tsx                  # Token swap modal
    send.tsx                  # Transfer & send modal
    receive.tsx               # Receive QR code & public address modal
    browser.tsx               # In-app Web3 dApp browser
    dapp/
      connect.tsx             # dApp connection approval modal (WebView + WalletConnect v2)
      sign.tsx                # SIWS, message, & transaction signing confirmation modal
      scan.tsx                # WalletConnect v2 QR scanner & wc: link pairing modal
  +not-found.tsx              # Unmatched route fallback
```

### 4.2 Route Guards (`Stack.Protected`)

- Root `_layout.tsx` gates navigation using `Stack.Protected`:
  - `(auth)` is mounted when `!isOnboarded`.
  - `(app)` is mounted when `isOnboarded`.
- Session lock is enforced at the root level via `AppLockGate`, prompting for Biometrics or PIN on resume without teardown of navigation state.

---

## 5. Design System (`src/design`)

- **Foundations (`src/design/foundations`)**: Framework-agnostic design tokens:
  - `colors.ts`: Semantic color maps and palette (`palette.ink` `#1A1A1A` base).
  - `spacing.ts`: Uniform spacing tokens.
  - `radius.ts`: Standard border radii.
  - `fonts.ts`: PostScript font family bindings (`Onest` and `Rubik`).
  - `typography.ts`: Pre-configured text styles.
  - `motion.ts`: Spring and timing presets for Reanimated.
- **Primitives (`src/design/components`)**: Shared, reusable UI components:
  - `AppScreen`: SafeArea-aware container with default background color.
  - `AppText`: Typography component bound to font tokens (never uses `fontWeight` synthetic bolding).
  - `AppButton`: Tactile pressable with haptic feedback and spring animations.
  - `AppCard`: Elevated, rounded container with token borders.
  - `AppToast`: Mascot-branded, interactive gesture-dismissable toasts.
  - `AppSquircle`: Continuous-curvature squircle containers.
- **Brand Visuals (`src/design/brand`)**: Brand splash screen overlay (`BrandSplashOverlay.tsx`).

---

## 6. Services Layer (`src/services`)

The services layer represents the strict platform boundary. Native modules, hardware keystores, storage, and network I/O are isolated here behind typed contracts.

| Service          | Responsibility                                                                                                                                                                      | Status     |
| :--------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------- |
| `wallet/`        | `@scure/bip39` key derivation, SLIP-0010 Ed25519 derivation, zeroed RAM signing                                                                                                     | **Active** |
| `vault/`         | 900k PBKDF2-SHA512 + AES-GCM, StrongBox sealing, kernel `CryptoObject` `SecureKeychain`, PIN rate limit                                                                             | **Active** |
| `security/`      | Native StrongBox HMAC/Biometric/Window bridge (`nativeVaultSecurity`), `ScreenSecurityService`, `runtimeLockdown`                                                                   | **Active** |
| `siws/`          | Official `@solana/wallet-standard-util` SIWS preparation, `verifySignIn` self-check, & disguised-tx smuggling guard                                                                 | **Active** |
| `dapp/`          | StrongBox/TEE-sealed Web3 origin permission controller (`dappPermissionsService`, per-account HTTPS scoping, 30-day TTL & revocation)                                               | **Active** |
| `mwa/`           | Official Solana Mobile Wallet Adapter 2.0 (`solana-wallet://` / `walletlib:2.1.1`) responder, Digital Asset Links client trust, 1-tap MWA SIWS, & StrongBox-sealed `mwaAuthStorage` | **Active** |
| `walletconnect/` | Reown `WalletKit` v2 (`session_proposal`, CAIP-122 `session_authenticate`, Solana RPC), `OriginProvenance`, StrongBox-sealed `wcSecureStorage`                                      | **Active** |
| `auth/`          | OS Biometric availability (`deviceAuth`) & session token management                                                                                                                 | **Active** |
| `storage/`       | Synchronous MMKV non-secret storage (`nonSecretStorage.ts`, `keys.ts`)                                                                                                              | **Active** |
| `browser/`       | System browser utilities (`expo-web-browser`)                                                                                                                                       | **Active** |
| `assistant/`     | Local openWakeWord ("Hey Otaku") training & voice assistant processing (0% cloud)                                                                                                   | **Active** |
| `assistant/`     | System VoiceInteraction gesture assistant overlay, screenshot/photo/camera/file attachment bridge                                                                                   | **Active** |
| `notifications/` | Push permissions, APNs/FCM tokens, notification handlers                                                                                                                            | **Active** |
| `referral/`      | Referral code submission & verification                                                                                                                                             | **Active** |
| `network/`       | `@react-native-community/netinfo` reachability adapter, exponential retry + jitter                                                                                                  | **Active** |
| `queue/`         | MMKV offline transaction queue, Solana blockhash expiry (90s window)                                                                                                                | **Active** |
| `solana/`        | RPC client, transaction simulation, priority fee calculation, sending                                                                                                               | Planned    |
| `cache/`         | In-memory TTL cache with slot-sensitive invalidation                                                                                                                                | Planned    |

**Service Rules:**

1. Zero React hooks or components inside `src/services`.
2. Async operations must remain strictly asynchronous with typed returns.
3. No cross-service cyclic dependencies.
4. No secrets or private keys in MMKV storage.

---

## 7. Features Layer (`src/features`)

Every feature module is encapsulated and follows a strict internal structure:

```text
features/<name>/
├── screens/      # Screen layouts (presentation & UI state orchestration)
├── components/   # Feature-scoped UI components
├── hooks/        # Screen-ready state hooks (consumes data/domain)
├── domain/       # Pure TypeScript logic, parsing, formatting, validation (NO React)
└── data/         # Repositories calling services and normalizing responses
```

### Implemented Feature Modules:

1. **`onboarding`**: 100% decentralized wallet creation (BIP-39 mnemonic generation, copy validation), wallet import (Base58/Hex/Mnemonic), PIN/Passcode & Biometrics security setup, and referral entry.
2. **`browser`**: In-app Web3 browser built on `@metamask/react-native-webview`. Hardware-accelerated (`androidLayerType="hardware"`), secure URL bar, SSL status, tab navigation, and anti-clickjacking protection.
3. **`dapp`**: Web3 bridge handler, Solana Wallet Standard provider injection (`solanaProviderScript.ts`), origin permissions approval (`ConnectWalletModal`), and explicit transaction/message signing confirmation (`SignRequestModal`).
4. **`portfolio`**: Account balance display, token accounts, collectibles, and high-performance `@legendapp/list` recycling.
5. **`token-details`**: Interactive price charts, historical metrics, token actions (Buy, Sell, Swap, Send).
6. **`swap`**: Token swap interface with route selection, slippage management, and execution preview.
7. **`send`**: Recipient validation (Base58 address), amount input, fee preview, and transfer execution.
8. **`receive`**: Public key display, QR code rendering (`qrcode`), and address sharing.
9. **`agent`**: Autonomous on-chain AI agent deployment, thought trace stream, and action history.
10. **`chat`**: Interactive AI chatbot with real-time text streaming and tools.
11. **`assistant`**: Hands-free voice assistant overlay powered by on-device wake-word detection.
12. **`assistant`**: System assistant overlay with Screen, Photos, Camera, and File attachment actions.
13. **`discover`**: Curated ecosystem directory of Solana dApps, DeFi, and tools.
14. **`profile`**: User preferences, network switcher (Mainnet / Devnet), and security toggles.
15. **`network`**: Real-time connectivity awareness (`useConnectivity`), floating offline warning pill (`InternetIssueWarning`), and blurred backdrop modal alert with retry actions.

---

## 8. Performance Architecture (React Native Standards)

ultra-responsive 60/120 FPS feel is achieved through deliberate native rendering patterns. Otaku mirrors these exact optimizations:

### 8.1 Native Stack Transitions on the RenderThread

- Navigation transitions are executed using Native Stack (`createNativeStackNavigator` / Expo Router Native Stack).
- Screen animations run completely on Android's native RenderThread via fragments, ensuring zero frame drops even during intense JS execution.

### 8.2 Native Window Pre-Tinting (`contentStyle`)

- To eliminate the white/blank flash when opening screens, all stack navigators pre-tint the native window background:
  ```typescript
  screenOptions={{
    contentStyle: { backgroundColor: '#1A1A1A' }, // Pre-tints native window
    animation: 'slide_from_right',
  }}
  ```
- The native Android SurfaceView is painted in `#1A1A1A` (`palette.ink`) before React Native mounts the first component.

### 8.3 Deferred Execution (`InteractionManager.runAfterInteractions`)

- During route navigation, the JS thread must remain 100% available to schedule frames and handle gesture physics.
- Heavy operations (crypto derivation, RPC reads, token parsing, large state updates) are deferred until screen transitions finish:
  ```typescript
  InteractionManager.runAfterInteractions(() => {
    // Perform intensive calculations or network fetching
  });
  ```

### 8.4 Tab Memory Management (`UnmountOnTabBlur`)

- Offscreen tabs are throttled or unmounted to prevent memory bloat and keep Android GPU texture caches lean.

### 8.5 Direct JSI Native Module Acceleration

- Traditional React Native bridge serialization creates severe latency during cryptographic operations.
- Otaku utilizes direct C++ JSI modules:
  - `react-native-mmkv`: Microsecond synchronous storage.
  - `@craftzdog/react-native-buffer` & `react-native-quick-base64`: High-speed binary manipulation directly in C++ memory.

### 8.6 Recycled Virtualized Lists (`@legendapp/list`)

- Unbounded lists (token holdings, transaction activity, dApp directory) use `@legendapp/list`.
- Views are recycled at the native layer, keeping memory constant regardless of list size.

---

## 9. Security Invariants & Screen Protection

### 9.1 Android `FLAG_SECURE` (`expo-screen-capture`)

- Sensitive screens displaying recovery phrases, private keys, PIN setup, or signing payloads enforce `FLAG_SECURE`.
- Prevents:
  - Android OS system screenshots.
  - Background screen recording malware.
  - Sensitive data leaking into Android's Recent Apps / Task Switcher snapshot previews.

### 9.2 Zero Silent Failures

- In a financial app, silent exceptions create lost state, unrecoverable locks, or stuck funds.
- **Rule**: No empty `catch {}` blocks anywhere in the codebase.
- **Implementation**:
  - Catch clauses must type the error: `catch (err: unknown)`.
  - Errors must be logged with structured tags: `console.error('[Module] Context:', err)`.
  - User-facing failures must provide recovery feedback via `AppToast` or contextual banners.

### 9.3 In-App dApp Browser Security

- **Hardened WebView Engine**: Powered by `@metamask/react-native-webview` with `androidLayerType="hardware"` for GPU acceleration.
- **Anti-Iframe Injection (Clickjacking Defense)**:
  ```javascript
  if (window !== window.top) {
    return; // Block execution in embedded iframes
  }
  ```
- **Unspoofable Origin Provenance**: The dApp origin is derived directly from the native WebView navigation event (`event.nativeEvent.url`), never from an untrusted postMessage payload.
- **Explicit Consent Gate**: The wallet standard provider never auto-signs. Every `connect`, `signTransaction`, `signAllTransactions`, and `signMessage` request opens a native confirmation modal (`ConnectWalletModal` / `SignRequestModal`) presenting full transaction context and requiring explicit user authorization.

---

## 10. Data & State Management

- **Non-Secret Synchronous Storage**: `react-native-mmkv` for preferences, onboarding progress, feature flags, and referral codes via `src/services/storage/nonSecretStorage.ts`.
- **Secret Storage**: Android Keystore via `expo-secure-store` for encrypted credentials and app PIN hashes.
- **Async Cache**: Account balance and token holdings use TTL caches invalidated by slot updates and transaction submissions.

---

## 11. Testing & Code Quality

- **Unit Testing**: Pure domain validation, parsing, and cryptographic transforms tested via `bun test`.
- **Static Analysis**: Oxlint + vendored anti-slop ruleset (`bun run lint`).
- **Type Checking**: Strict TypeScript validation with zero errors (`bun run typecheck`).
- **Package Manager**: **Bun is the only package manager and script runner.** `package-lock.json` must not exist.

---

## 12. Migration Map & Next Milestones

| Old Route / Feature       | New Destination                                                       | Status          |
| :------------------------ | :-------------------------------------------------------------------- | :-------------- |
| `(auth)` / Onboarding     | `features/onboarding` (Decentralized BIP-39 + Private Key Import)     | **Completed**   |
| `(auth)` / Security       | `features/onboarding/screens/LockScreen`, `PinScreen`                 | **Completed**   |
| `(browser)`               | `features/browser` (Clement Research Project secure webview standard) | **Completed**   |
| `(dapp)` Bridge           | `features/dapp` (`ConnectWalletModal`, `SignRequestModal`)            | **Completed**   |
| `(tabs)` Portfolio        | `features/portfolio` (`@legendapp/list`)                              | **Completed**   |
| Trading & Swaps           | `features/swap`, `features/send`, `features/receive`                  | **Completed**   |
| AI Assistant              | `features/chat`, `features/agent`, `features/assistant`               | **Completed**   |
| `services/solana`         | Full RPC client, simulation, and transaction sender                   | **In Progress** |
| Offline Transaction Queue | `services/queue` with retry and idempotency                           | Planned         |
