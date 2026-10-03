# Architecture

Otaku is an Expo (managed) React Native app for dedicated Solana Seeker hardware.
This document is the source of truth for how the codebase is organized and why,
and is written to be readable by contributors and agents.

It is validated against current Expo guidance
(<https://docs.expo.dev/agents.md>, <https://docs.expo.dev/llms.txt>) and the
React Native best-practices notes in `.agents/skills/react-native-best-practices`.

The previous Otaku app let route files become ownership boundaries, so this
project is organized feature-first with explicit service boundaries.

## Principles

1. **Thin routes.** `src/app` declares navigation and composes screens. No data
   fetching, no business logic, no direct platform calls.
2. **Feature-first.** Each product area owns its screens, components, hooks,
   domain logic, and data access. Features never import from other features.
3. **Services are platform boundaries.** RPC, Seed Vault, storage, connectivity,
   notifications, and the offline queue live in `src/services` behind typed
   interfaces. They are the only place native modules and I/O are touched.
4. **Domain logic is React-free.** Validation, parsing, formatting, cache keys,
   and transforms are plain TypeScript, unit-testable without a renderer.
5. **Design tokens are law.** Colors, spacing, radii, type, and motion come from
   `src/design`; screens never hardcode them.
6. **Config is explicit.** Build-time values and environment access live in
   `src/config`; nothing else reads `process.env`.
7. **No fast-changing global context.** Slot, balance, market, and connection
   state use focused stores/hooks, never an app-wide context that re-renders the tree.
8. **One screen, one home.** A route exists once, in the most appropriate group;
   gate availability with `Stack.Protected`/`Tabs.Protected`, not duplicate routes.

## Directory layout (current)

```text
.
├── app.json                  # Expo config (splash, icon, plugins, EAS projectId)
├── bun.lock                  # Bun lockfile — the only lockfile
├── codebase-memory.md        # Living changelog + decisions (keep updated)
├── AGENTS.md                 # Agent rules (Bun, security, memory upkeep)
├── assets/
│   ├── animations/           # Lottie onboarding animation
│   ├── fonts/                # Onest + Rubik (embedded via expo-font plugin)
│   ├── logo/                 # Brand assets (PNG + SVG sources)
│   ├── mascot/               # Notification artwork
│   └── jail-break/           # Notification icon
├── modules/
│   └── seed-vault/           # Local Expo module (Android) wrapping the Seed Vault SDK
├── plugins/                  # Expo config plugins (Android build/network/theme)
├── scripts/lint.mjs          # Oxlint wrapper (Node type-stripping for the TS plugin)
├── tools/oxlint/anti-slop/   # Vendored lint ruleset (do not edit; upstream)
├── global.d.ts               # Ambient module declarations (e.g. *.css)
├── src/
│   ├── app/                  # Expo Router routes ONLY
│   ├── config/               # app.ts, environment.ts, solana.ts
│   ├── design/               # foundations/, components/, brand/, hooks/
│   ├── features/             # product areas (feature-first)
│   ├── services/             # platform boundaries
│   ├── shared/               # cross-cutting hooks/, providers/, utils/, types/
│   └── global.css            # web-only CSS custom properties
└── tsconfig.json             # aliases: @/* -> src/*, @/assets/* -> assets/*
```

Expo Router supports a top-level `src/app` directory
(<https://docs.expo.dev/router/reference/src-directory.md>); we use it so all
product code sits under `src`.

## Routing (`src/app`)

- File-based via Expo Router. Every file is a route and is deep-linkable; keep
  non-route code out of `src/app`.
- **Route groups:** `(auth)` for onboarding, `(app)` for the authenticated app
  (containing `(tabs)`), `+not-found` for unmatched routes. Groups do not affect URLs.
- **Protected routes:** gate the authenticated area with `Stack.Protected` (SDK 53+)
  instead of manual redirects — when the guard flips, Expo Router removes the
  protected history and redirects to the anchor/first available screen
  (<https://docs.expo.dev/router/advanced/protected.md>).
- **Layouts:** the root `_layout.tsx` is the former `App.jsx` — providers, splash,
  system bars, notifications handler. Keep it light for low TTI.
- **Deep links:** `scheme` (`otakufinance`) maps to routes automatically; read
  params with `useLocalSearchParams`. Treat inbound params as untrusted input.
- Typed routes are enabled (`experiments.typedRoutes`); keep route files present so
  hrefs type-check.
- Prefer `router.navigate`; use `<Link prefetch>` for expensive targets.

### Target routing shape

```text
src/app/
  _layout.tsx              # root: providers, splash, system bars, notifications
  (auth)/
    _layout.tsx            # Stack: onboarding steps
    index.tsx              # "/" start (current)
    create-wallet.tsx      # Seed Vault create  (re-add)
    import-wallet.tsx      # Seed Vault import  (re-add)
    referral.tsx           # referral code step
    notifications.tsx      # push permission step
    biometrics.tsx         # app-lock opt-in
  (app)/
    _layout.tsx            # Stack.Protected guard={hasWallet}
    (tabs)/
      _layout.tsx          # tab navigator
      portfolio.tsx
      settings.tsx
      ...
  +not-found.tsx
```

`hasWallet`/session state comes from `services/wallet` (authorized Seed Vault
seeds) — never from secrets.

## Design system (`src/design`)

- `foundations/` holds framework-agnostic tokens (colors, spacing, radius, fonts,
  typography, motion). Import them directly (no barrel) for tree-shaking.
- `components/` holds primitives (`AppText`, `AppScreen`, `AppButton`, `AppCard`,
  `AppToast`). New shared UI goes here, not in features.
- `brand/` holds brand-only visuals (`BrandSplash.tsx` / `.web.tsx` via
  platform-specific resolution).
- `useTheme()` returns the semantic color map for the active scheme; read semantic
  keys (`background`, `text`, `tint`), never raw palette values.
- Font family names live only in `foundations/fonts.ts`. Faces are embedded via the
  `expo-font` config plugin and selected by preset — never `fontWeight` (synthetic
  bolding).

## Config (`src/config`)

- `app.ts` mirrors identity values in `app.json` (name, slug, scheme, splash, links).
- `environment.ts` is the only module that reads `process.env`; values are public
  (`EXPO_PUBLIC_*`) and inlined at build time — never put secrets here.
- `solana.ts` exposes declarative cluster/RPC config; the RPC client is created
  lazily in `src/services/solana`.
- EAS `projectId` must live in `app.json` `extra.eas.projectId` so
  `expo-notifications` and `expo-constants` can resolve it.

## Services (`src/services`)

| Module | Responsibility | Status |
| --- | --- | --- |
| `wallet/` | Seed Vault custody/signing boundary (only signing path) | implemented |
| `storage/` | Non-secret MMKV storage + key registry | implemented |
| `browser/` | In-app browser (`expo-web-browser`) | implemented |
| `notifications/` | Push permission, token, channels, handler | planned |
| `referral/` | Validate/submit referral codes | planned |
| `solana/` | RPC client, simulation, sending, slot helpers | planned |
| `mwa/` | Mobile Wallet Adapter sessions + dapp identity | planned |
| `cache/` | TTL cache + cache-key policy | planned |
| `queue/` | Offline queue, retry, idempotent replay | planned |
| `network/` | Reachability + connection quality | planned |

Rules: no React imports, no cyclic cross-service imports, typed results, async
stays async.

## Features (`src/features`)

```text
features/<name>/
├── screens/      # screen components (layout + UI state only)
├── components/   # feature-scoped presentation
├── hooks/        # orchestration: call domain/data, expose screen-ready state
├── domain/       # pure TypeScript logic (no React)
└── data/         # repositories that call services and normalize results
```

- Screens must not call services/repositories directly — they call hooks.
- Domain never imports React / React Native.
- A feature imports from `design`, `config`, `services`, `shared` — never another feature.

Implemented: `onboarding`. Planned: `portfolio`, `wallet`, `activity`, `dapp`,
`browser`, `trading`, `settings`, `agent`.

> Current gap: the placeholder `(tabs)/portfolio.tsx` and `(tabs)/settings.tsx`
> contain UI inline. Move them to `features/portfolio/screens` and
> `features/settings/screens` so routes stay thin.

## Shared (`src/shared`)

Generic, dependency-free helpers reused across features (`hooks/`, `providers/`,
`utils/`, `types/`). `NotificationProvider` + `AppToast` live here today.

## Data & state

- **Storage:** `react-native-mmkv` for non-secret, synchronous key-value data
  (preferences, cache metadata, feature flags, queue state, referral code). Never
  store seeds, keys, PINs, auth tokens, or signing material.
- **Lists:** `@legendapp/list` for activity, token, collectible, and other long
  lists. Never `ScrollView` for unbounded lists.
- **Network/async data:** TanStack Query (or a TTL cache) keyed by account and
  invalidation event (slot, submission). No broad context for fast-changing data.

## Notifications

- `expo-notifications` + `expo-constants`; dev build required (not Expo Go).
- Request permission and read `projectId` from `Constants.expoConfig.extra.eas.projectId`
  (<https://docs.expo.dev/push-notifications/push-notifications-setup.md>).
- Android: create a `default` channel; Android 13+ needs `POST_NOTIFICATIONS`.
- `Notifications.setNotificationHandler` belongs in the root layout / a provider,
  not a screen.
- Android push needs **FCM V1** credentials (service account key) configured on EAS;
  `google-services.json` is already present.
- All of this is wrapped by `services/notifications`.

## Referrals & deep linking

- `scheme` is `otakufinance`. Expo Router resolves deep links to routes
  automatically; read params via `useLocalSearchParams`.
- Referral entry: a route such as `/(auth)/referral` accepting `?code=`, plus a
  deep link like `otakufinance://referral?code=ABC`.
- Validate/normalize codes in `features/onboarding/domain` (pure) and submit via
  `services/referral`. Store only the non-secret code locally.
- For shareable `https://` links, Android App Links require an `intentFilters`
  entry + `/.well-known/assetlinks.json` (<https://docs.expo.dev/linking/android-app-links.md>).

## Navigation (tabs)

Two supported options; decide deliberately:

- **Native tabs** — `expo-router/unstable-native-tabs` on SDK 55–57
  (`expo-router/native-tabs` on SDK 58+). Platform-native look, automatic bottom
  safe area, scroll-to-top, Material/SF Symbols. Render eagerly and need a nested
  `<Stack>` per tab for headers/pushes
  (<https://docs.expo.dev/router/advanced/native-tabs.md>).
- **JavaScript tabs** — `Tabs` from `expo-router`, fully themeable with our tokens.

Current scaffold uses JS `Tabs` for full brand control; revisit once the tab set
is final.

## Security

- Seed Vault is the sole custody source; app state holds public keys/display metadata only.
- Never store/log/serialize seed phrases, private keys, PINs, biometric prompts,
  Seed Vault auth tokens, or raw signing material.
- Signing requires explicit user intent and a human-readable preview before Seed Vault.
- Treat deep links, QR payloads, browser bridge messages, and dapp requests as
  untrusted input; parse in `domain`, never trust in a screen.
- Clipboard use is explicit and never for secrets.

## Performance

- Hermes + New Architecture; React Compiler enabled (`experiments.reactCompiler`).
- Embedded fonts (no async gate); native splash on first frame.
- Animate on the UI thread (Reanimated worklets; `scheduleOnRN`, not deprecated `runOnJS`).
- Keep routes thin; move I/O and transforms into services/hooks.
- Batch balance/token-account refreshes; cache RPC reads with TTLs.
- Profiling baseline is release builds on Seeker hardware, never dev mode.

## Testing

- `domain/`: unit tests for pure validation/parsing/transforms.
- `data/`: cache hit/miss, TTL, invalidation, offline behavior with mocks.
- `services/wallet/`: mock Seed Vault; assert preview/intent before signing.
- Screens: shallow smoke tests only. (Test runner not yet configured — add
  `jest-expo`.)

## Tooling

- **Bun** is the only package manager/runner; only `bun.lock` exists.
- `bun install`, `bun start`, `bun run android`, `bun run typecheck`, `bunx expo-doctor`.
- Lint: Oxlint + vendored anti-slop (`tools/oxlint/anti-slop`, `.oxlintrc.json`).
  `scripts/lint.mjs` wraps oxlint with Node type-stripping. Do not edit the vendored plugin.
- Native config changes (`app.json`, plugins, embedded assets) require a rebuild
  (`bunx expo prebuild -p android` then `bun run android`). Config plugins do not
  run in Expo Go or on web.
- For better agent context, Expo recommends installing Expo Skills + MCP and
  keeping `AGENTS.md` (we maintain `AGENTS.md`).

## Migration from the old app

| Old route group | New home |
| --- | --- |
| `(auth)` | `features/onboarding` + Seed Vault create/import |
| `(tabs)` portfolio | `features/portfolio` |
| `(wallet)` | `features/wallet` |
| `(dapp)` | `features/dapp` + `services/mwa` |
| `(browser)` | `features/browser` |
| `(trading)` | `features/trading` |
| `(agent)` | `features/agent` (not wallet-critical) |
| `settings` | `features/settings` |

Seed-phrase and private-key entry screens are intentionally not ported; custody
delegates to Seed Vault.

## Roadmap (next slices)

1. **Onboarding, complete:** `(auth)` stack + `(app)` protected group
   (`Stack.Protected`), referral step, notifications step, biometrics step, and a
   session hook backed by `services/wallet`.
2. **Push notifications:** `services/notifications` + handler in root layout +
   `extra.eas.projectId`, FCM V1 credentials.
3. **Referrals:** deep link + `features/onboarding/referral` + `services/referral`.
4. **Navigator tabs:** finalize tab set; move screens into features
   (`features/portfolio/screens`, …); decide native vs JS tabs.
5. **Portfolio:** `services/solana` + `features/portfolio/{data,domain,hooks}`
   with TTL cache and `@legendapp/list`.
6. Offline queue processor (retry + idempotency).
7. Dapp/MWA request preview pipeline.
8. Release-build performance checkpoints on Seeker hardware.
