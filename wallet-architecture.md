# Wallet Architecture

This document defines the Seeker-only wallet creation, account management, and signing architecture for Otaku Mobile Seeker. The app is a high-performance React Native UX layer over Solana Mobile Seed Vault custody.

The target is simple: no secret material in React Native, no slow wallet startup path, no avoidable bridge churn, no signing without clear user intent.

## Hard Requirements

- Seed Vault is the only custody layer.
- React Native must never receive seed phrases, private keys, Seed Vault PINs, passwords, biometric data, or raw signing material.
- All Seed Vault SDK calls must stay behind `src/services/wallet/seedVaultWallet.ts` and the Android native `seedvault` module.
- The JS app may store public metadata only.
- Signing must be user-initiated, previewed, confirmed in-app, then approved by Seed Vault biometric/PIN UI.
- Startup must render wallet shell from cached public metadata first, then refresh Seed Vault and RPC data asynchronously.
- Wallet list, token list, activity list, collectible list, and dapp list must use virtualization.
- Fast-changing balances, slots, prices, and activity state must not live in broad React contexts.

## Custody Model

Seed Vault owns:

- Seed creation.
- Seed import.
- Seed encryption at rest.
- Password, PIN, and biometric handling.
- Private key derivation.
- Public key derivation.
- Transaction and message signing.

The app owns:

- Wallet UX.
- Account selection.
- Portfolio display.
- Activity display.
- Dapp connection UX.
- Trading and swap UX.
- Transaction construction.
- Transaction simulation.
- Human-readable transaction preview.
- Solana RPC submission.
- Public, non-secret cache and queue state.

Seed Vault is not a key-value store and the app must not try to write secrets into it. The app asks Seed Vault to create, import, authorize, derive public keys, and sign.

## Seed Vault SDK Model

Seed Vault access uses Android intents and a content provider.

Intent flows:

- `Wallet.createSeed(context, PURPOSE_SIGN_SOLANA_TRANSACTION)` creates a seed inside Seed Vault UI and returns an `authToken`.
- `Wallet.importSeed(context, PURPOSE_SIGN_SOLANA_TRANSACTION)` imports a recovery phrase inside Seed Vault UI and returns an `authToken`.
- `Wallet.authorizeSeed(context, PURPOSE_SIGN_SOLANA_TRANSACTION)` authorizes this app to use an existing Seed Vault seed and returns an `authToken`.
- `Wallet.signTransactions(...)` launches Seed Vault approval UI and returns signatures.
- `Wallet.signMessages(...)` launches Seed Vault approval UI and returns signatures.
- `Wallet.requestPublicKeys(...)` requests public keys for derivation paths.

Content provider reads:

- `authorizedseeds`: seeds this app is authorized to use.
- `unauthorizedseeds`: whether more seeds exist that this app can request authorization for.
- `accounts`: public keys, derivation paths, account names, user-wallet flags, and validity flags.
- `implementationlimits`: Seed Vault limits for signing requests, requested signatures, and requested public keys.

## Signing UI Flow

Signing is not an invisible API call. It opens Seed Vault approval UI over the app through an Android activity result flow.

Expected flow:

1. User starts a send, swap, dapp approval, or message signing action.
2. App builds the transaction or message payload.
3. App simulates the transaction when applicable.
4. App shows a human-readable preview in React Native.
5. User confirms in app UI.
6. Native module calls `Wallet.signTransactions` or `Wallet.signMessages`.
7. Seed Vault UI appears over the app and asks for biometric/PIN/password approval.
8. Seed Vault signs internally and returns signatures to native code.
9. Native module maps signatures into stable JS response shapes.
10. JS inserts signatures and submits to Solana RPC.
11. App updates caches, optimistic state, and activity tracking.

Seed Vault approval is the final custody confirmation. It is not a replacement for our transaction preview.

The in-app preview must include:

- Sender.
- Recipient.
- Amount.
- Token.
- Fee payer.
- Estimated fee.
- Cluster.
- Dapp origin for dapp requests.
- Simulation result.
- Balance delta.
- Token account creation warning.
- Unknown instruction warning.
- Address lookup table warning when relevant.

## Product Decisions

- Do not implement seed phrase input screens in React Native.
- Do not implement private-key import screens.
- Do not store pending seed phrases or private keys in `SecureStore`, `AsyncStorage`, memory stores, logs, navigation params, crash reports, or analytics.
- Support new wallet creation through Seed Vault UI.
- Support recovery phrase import through Seed Vault UI.
- Support existing Seeker wallet authorization through Seed Vault UI.
- Use Seed Vault account names, validity flags, and user-wallet flags where possible.
- Treat Seed Vault as the source of truth for custody.
- Treat the app as a public metadata, transaction intelligence, and performance UX layer.

## User-Facing Onboarding

The app exposes three choices:

- `Create new wallet`: creates a new seed inside Seed Vault.
- `Import with Seed Vault`: imports an existing recovery phrase inside Seed Vault UI.
- `Use existing Seeker wallet`: authorizes an existing Seed Vault seed.

Copy must be explicit that sensitive input happens in Seed Vault, not in Otaku Mobile Seeker.

Good copy:

```text
Your recovery phrase is entered into Seed Vault, not Otaku Mobile Seeker.
```

Avoid copy that implies this app imports, stores, or sees the seed.

## Android Permission Model

The app requests standard Seed Vault access:

```xml
<uses-permission android:name="com.solanamobile.seedvault.ACCESS_SEED_VAULT" />
```

Do not assume privileged access.

Privileged access uses `com.solanamobile.seedvault.ACCESS_SEED_VAULT_PRIVILEGED`, requires signature-level trust, and can reduce authentication UI for permissioned accounts. It must not be used unless Solana Mobile explicitly grants and documents that path for this app.

## Native Boundary

All Android Seed Vault code lives behind a small native module.

```text
android/app/src/main/java/.../seedvault
├── SeedVaultModule.kt
├── SeedVaultActivityResultHandler.kt
├── SeedVaultMapper.kt
├── SeedVaultQueries.kt
├── SeedVaultSigning.kt
└── SeedVaultTypes.kt
```

Responsibilities:

- `SeedVaultModule.kt`: React Native native module entry point.
- `SeedVaultActivityResultHandler.kt`: launches Seed Vault intents and resolves one pending request at a time.
- `SeedVaultMapper.kt`: maps cursors, responses, and result codes into stable native models.
- `SeedVaultQueries.kt`: contains content provider reads and cursor handling.
- `SeedVaultSigning.kt`: validates signing inputs and builds SDK signing requests.
- `SeedVaultTypes.kt`: Kotlin response and error models.

Native performance rules:

- Never run content provider reads on the UI thread.
- Never parse large payloads on the UI thread.
- Close every cursor in `use`/`try-finally`.
- Batch cursor reads into one native response before crossing the React Native bridge.
- Return compact primitives and arrays, not raw Android objects.
- Permit only one active Seed Vault intent request at a time.
- Reject concurrent signing requests with a normalized `requestAlreadyPending` error.
- Keep native payload validation cheap and deterministic before launching Seed Vault UI.

## JS Boundary

All JS access goes through `src/services/wallet`.

```text
src/services/wallet
├── seedVaultWallet.ts
├── seedVaultTypes.ts
├── seedVaultErrors.ts
├── walletTypes.ts
├── signingPreview.ts
└── accountDiscovery.ts
```

Responsibilities:

- `seedVaultWallet.ts`: app-facing Seed Vault wallet implementation.
- `seedVaultTypes.ts`: stable TypeScript types returned by native code.
- `seedVaultErrors.ts`: normalized error codes.
- `walletTypes.ts`: generic app wallet interfaces used by features.
- `signingPreview.ts`: preview contract and safety checks before native signing.
- `accountDiscovery.ts`: derivation path selection and public account discovery policy.

JS performance rules:

- Do not call Seed Vault APIs from components directly.
- Do not store wallet data in broad global contexts if it changes often.
- Use query/cache stores with selectors for balances, token accounts, and activity.
- Keep render state small: active public key, selected account ID, loading/error state.
- Move RPC IO, decoding, sorting, filtering, and token transforms out of render paths.
- Memoize derived wallet view models at repository/hook boundaries, not inside every component.
- Use list virtualization for wallet-heavy screens.

## Native Module API

The JS API stays small and explicit.

```ts
type SeedVaultNativeModule = {
  isAvailable(allowSimulated: boolean): Promise<boolean>;
  getAccessType(): Promise<'none' | 'standard' | 'privileged'>;

  createSeed(): Promise<SeedVaultSeed>;
  importSeed(): Promise<SeedVaultSeed>;
  authorizeSeed(): Promise<SeedVaultSeed>;

  listAuthorizedSeeds(): Promise<SeedVaultSeed[]>;
  hasUnauthorizedSeeds(): Promise<boolean>;
  listAccounts(authToken: string): Promise<SeedVaultAccount[]>;

  requestPublicKeys(
    authToken: string,
    derivationPaths: string[],
  ): Promise<SeedVaultPublicKey[]>;

  signTransactions(
    authToken: string,
    requests: SeedVaultSigningRequest[],
  ): Promise<SeedVaultSigningResponse[]>;

  signMessages(
    authToken: string,
    requests: SeedVaultSigningRequest[],
  ): Promise<SeedVaultSigningResponse[]>;

  updateAccountName(
    authToken: string,
    accountId: string,
    name: string | null,
  ): Promise<void>;

  markAccountValid(
    authToken: string,
    accountId: string,
    isValid: boolean,
  ): Promise<void>;

  markAccountUserWallet(
    authToken: string,
    accountId: string,
    isUserWallet: boolean,
  ): Promise<void>;

  deauthorizeSeed(authToken: string): Promise<void>;
  getImplementationLimits(): Promise<SeedVaultImplementationLimits>;
};
```

## Safe Storage Policy

Safe to persist:

- Selected public key.
- Selected account ID.
- Account display name.
- Derivation path.
- Public key.
- Cached balances.
- Cached token accounts.
- Cached activity.
- Dapp authorization metadata.
- Token metadata.
- UI preferences.
- Cache timestamps and slots.

Do not persist:

- Seed phrases.
- Private keys.
- PINs.
- Biometric data.
- Raw signing secrets.
- Seed Vault passwords.
- Seed Vault auth tokens unless a future security review explicitly permits it.
- Transaction payloads unless explicitly approved for offline recovery.
- Message signatures.
- Transaction signatures unless needed for visible transaction tracking.

Default policy: do not persist Seed Vault `authToken` in `AsyncStorage`. On startup, query `authorizedseeds`, keep active auth tokens in memory, and cache only public account metadata.

## Startup Performance Strategy

Startup must prioritize first interactive render.

Cold start sequence:

1. Render app shell immediately.
2. Load cached public wallet metadata from non-secret storage.
3. Show last selected public account optimistically if available.
4. Defer Seed Vault availability and authorized seed queries until after first screen mount.
5. Refresh authorized seeds and accounts in a background native call.
6. Refresh balances and token accounts with batched RPC reads.
7. Reconcile cache by slot and account.

Rules:

- Do not block initial navigation on RPC.
- Do not block initial navigation on full account discovery.
- Do not scan deep derivation paths during app startup.
- Do not fetch prices before the first wallet screen is interactive.
- Do not run transaction history indexing during startup.
- Use TTL and slot-aware invalidation for RPC cache.
- Batch `getMultipleAccounts`, token account reads, and balance requests.

## Wallet Creation Flow

1. User taps `Create wallet`.
2. React Native calls `seedVaultWallet.createSeed()`.
3. Native module calls `Wallet.createSeed(context, PURPOSE_SIGN_SOLANA_TRANSACTION)`.
4. Seed Vault UI handles seed generation, password/PIN, biometric setup, and secure storage.
5. Seed Vault returns an `authToken`.
6. Native module maps result into `SeedVaultSeed`.
7. App calls `listAccounts(authToken)`.
8. App displays known accounts immediately.
9. App runs lightweight account discovery for the first few paths.
10. App marks accounts as valid or user wallets when balance, token accounts, history, or user selection proves use.
11. App selects the first active discovered account.

## Existing Seed Import Flow

1. User taps `Import with Seed Vault`.
2. React Native calls `seedVaultWallet.importSeed()`.
3. Native module calls `Wallet.importSeed(context, PURPOSE_SIGN_SOLANA_TRANSACTION)`.
4. Recovery phrase input happens inside Seed Vault UI.
5. Seed Vault stores the seed securely and returns an `authToken`.
6. App lists accounts and runs account discovery.

React Native must not show, process, log, cache, or validate the recovery phrase.

Private-key import is not supported in the first architecture. If migration is required later, it must be handled by Seed Vault or a reviewed secure system flow, never by React Native fields.

## Existing Seed Authorization Flow

1. On startup, app eventually calls `listAuthorizedSeeds()` after shell render.
2. If authorized seeds exist, app lists accounts and restores selected public account.
3. If none exist, show onboarding choices.
4. If unauthorized seeds exist, show `Use existing Seeker wallet`.
5. Native module calls `Wallet.authorizeSeed(context, PURPOSE_SIGN_SOLANA_TRANSACTION)`.
6. Seed Vault approval UI appears.
7. Seed Vault returns an `authToken`.
8. App enumerates accounts and refreshes public metadata.

## Account Discovery Strategy

Seed Vault pre-derives common Solana account paths, but the app controls discovery depth and RPC cost.

Initial candidate paths:

```text
m/44'/501'/0'
m/44'/501'/1'
m/44'/501'/2'
m/44'/501'/3'
m/44'/501'/4'
```

Discovery rules:

- Query Seed Vault accounts first.
- Request missing public keys only when needed.
- Discover shallow paths first.
- Batch RPC balance and token account reads.
- Stop early when enough active accounts are found for first render.
- Continue deeper discovery only from explicit user action or idle background work.
- Mark account as `isUserWallet` when balance, token accounts, transaction history, or user selection indicates use.
- Mark account as `isValid` when user explicitly selects, names, or adds it.

Account is active if:

- It has SOL balance.
- It has token accounts.
- It has transaction history.
- It was manually selected by the user.

## Signing Policy

Signing must always be explicit and foregrounded.

Rules:

- Never sign during app startup.
- Never sign from a background task.
- Never sign only because a dapp requested it.
- Never call Seed Vault signing before preview confirmation.
- Never ask Seed Vault to sign unknown payloads without warning the user.
- Never queue Seed Vault signing for later automatic execution.
- Enforce Seed Vault implementation limits before launching the signing intent.
- Verify that requested derivation paths match known accounts or a user-approved account selection.

Transaction signing steps:

1. Build unsigned transaction.
2. Resolve address lookup tables if used.
3. Simulate transaction.
4. Decode instructions into a preview.
5. Show warnings for unknown, high-risk, or failed simulation states.
6. User confirms.
7. Launch Seed Vault signing.
8. Insert returned signatures.
9. Submit to RPC.
10. Track signature and invalidate account cache.

Message signing steps:

1. Show requesting app or feature origin.
2. Show exact human-readable message.
3. Show domain/origin binding when available.
4. Warn for opaque binary messages.
5. User confirms.
6. Launch Seed Vault signing.
7. Return signature to the requesting flow.

## Performance Architecture

Wallet data is split by volatility.

Stable public metadata:

- Authorized seed display metadata.
- Account IDs.
- Public keys.
- Derivation paths.
- Account names.
- User-wallet flags.
- Validity flags.

Volatile data:

- SOL balances.
- Token balances.
- Token prices.
- Recent activity.
- Slot height.
- Pending transaction statuses.

Rules:

- Stable metadata can be cached in persistent non-secret storage.
- Volatile data uses TTL and slot-aware caches.
- Volatile data must be subscribed to with selectors to prevent broad re-renders.
- Lists must render with `@legendapp/list`.
- Heavy transforms run in repositories/services, not components.
- Account cards receive already-shaped props.
- Avoid serializing large binary transaction payloads through JS state.
- Prefer base64 or byte-array bridge payloads only at the native module boundary.

## Security Architecture

Security rules:

- No private key, seed phrase, PIN, password, biometric prompt result, or raw signing material crosses into JS.
- No secret material goes into logs.
- No secret material goes into crash reports.
- No wallet addresses, transaction payloads, balances, or signing flows go into analytics without privacy review.
- Clipboard is never used for secrets by this app.
- Dapp requests must show origin and requested action.
- Unknown transaction instructions must be shown as unknown, not hidden.
- Simulation failure blocks signing unless user enters an explicit advanced override flow approved by product/security.
- Any future auth-token persistence requires security review.

## Seed Management Features

Supported in app:

- List authorized seeds.
- List accounts.
- Select active account.
- Rename account.
- Deauthorize seed.
- Refresh account discovery.
- Mark account valid.
- Mark account as user wallet.
- Show Seed Vault settings only if SDK/device permission supports it.

Not supported in app:

- Reveal seed phrase.
- Export private key.
- Delete seed directly.
- Change Seed Vault password directly.
- Backup seed directly.
- Import private key in React Native.

Sensitive operations belong to Seed Vault or trusted system UI.

## Error Handling

Normalize native result codes into stable JS errors.

Error cases:

- `seedVaultUnavailable`
- `permissionDenied`
- `userCancelled`
- `authenticationFailed`
- `invalidAuthToken`
- `invalidPayload`
- `invalidDerivationPath`
- `noAvailableSeeds`
- `invalidPurpose`
- `implementationLimitExceeded`
- `requestAlreadyPending`
- `unknownNativeError`

UI rules:

- User cancellation is not a failure toast.
- Authentication failure should explain that Seed Vault rejected approval.
- Invalid auth token should trigger wallet refresh.
- Implementation limit errors should reduce batch size or show actionable copy.
- Unknown native errors should include a safe diagnostic code, not raw payloads.

## Offline and Queue Policy

Never queue secret material.

Safe queue entries:

- Unsigned user intent metadata.
- Public recipient address.
- Token mint.
- Amount.
- Slippage settings.
- Dapp request metadata.
- Draft transaction parameters.

Avoid queueing:

- Seed Vault auth token.
- Signed transaction payload.
- Message signatures.
- Transaction signatures unless needed for visible transaction tracking.
- Serialized transaction payloads unless an offline recovery policy is approved.

If offline when user wants to send, save a draft intent and rebuild the transaction when online. Do not request Seed Vault signing until the app can submit or intentionally persist a signed transaction under a reviewed policy.

## Feature Module Placement

```text
src/features/wallet
├── data
│   ├── walletRepository.ts
│   ├── accountDiscoveryRepository.ts
│   ├── balanceRepository.ts
│   └── activityRepository.ts
├── domain
│   ├── accountDiscovery.ts
│   ├── derivationPaths.ts
│   ├── walletSelection.ts
│   ├── signingPolicy.ts
│   └── transactionPreview.ts
├── hooks
│   ├── useWallets.ts
│   ├── useActiveAccount.ts
│   ├── useSeedVaultStatus.ts
│   └── useWalletBalances.ts
└── screens
    ├── WalletsScreen.tsx
    ├── CreateWalletScreen.tsx
    ├── AccountPickerScreen.tsx
    └── SigningPreviewScreen.tsx
```

## Recommended First Implementation Slice

1. Add Seed Vault SDK dependency to Android Gradle.
2. Add standard Seed Vault permission to Android manifest.
3. Build native `SeedVaultModule` with availability, access type, create seed, import seed, authorize seed, list authorized seeds, unauthorized seed status, and list accounts.
4. Implement native activity result handling with a single pending request guard.
5. Wire `src/services/wallet/seedVaultWallet.ts` to the native module.
6. Build cached public wallet metadata hydration for fast startup.
7. Replace placeholder wallet shell with Seed Vault availability and onboarding state.
8. Implement shallow account discovery and batched balance refresh.
9. Implement transaction preview contract before signing.
10. Add tests for JS error mapping, account discovery, signing policy, and cache invalidation.

## Open Decisions

- Final derivation scan depth for first release.
- Whether first release supports multiple authorized seeds or one active seed with multiple accounts.
- Whether signed transaction recovery is needed or signing only happens when online.
- Whether Seed Vault auth tokens remain memory-only forever or receive future reviewed persistence.
- Whether dapp message signing requires an additional anti-phishing domain binding policy.
