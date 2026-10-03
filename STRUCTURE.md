# Architecture

Otaku is an Expo (managed) React Native app for dedicated Solana Seeker hardware.
This document is the source of truth for how the codebase is organized and why.
It is written to be readable by contributors, so the conventions below are rules,
not suggestions.

The previous Otaku app let route files become ownership boundaries: one screen
owned data reads, formatting, analytics, navigation, and UI at once. That does not
scale and is why this project is organized feature-first with explicit service
boundaries.

## Principles

1. **Thin routes.** Files in `src/app` only declare navigation and compose
   screens. No data fetching, no business logic, no direct platform calls.
2. **Feature-first.** Each product area owns its screens, components, hooks,
   domain logic, and data access. Features may not import from other features.
3. **Services are platform boundaries.** RPC, Seed Vault, storage, connectivity,
   and the offline queue live in `src/services` behind typed interfaces.
4. **Domain logic is React-free.** Validation, parsing, formatting, cache keys,
   and transforms are plain TypeScript that can be unit tested without a renderer.
5. **Design tokens are law.** Colors, spacing, radii, type, and motion come from
   `src/design`. Screens never hardcode them.
6. **Config is explicit.** Build-time values and environment access live in
   `src/config`; nothing reads `process.env` outside of it.
7. **No fast-changing global context.** Slot, balance, market, and connection
   state use focused stores/hooks, never an app-wide context that re-renders the
   tree.

## Directory layout

```text
.
├── app.json                 # Expo config (native splash, icon, plugins)
├── bun.lock                 # Bun lockfile — the only lockfile
├── assets/
│   ├── fonts/               # Onest + Rubik, embedded via expo-font
│   ├── logo/                # Otaku brand assets (PNG + SVG sources)
│   └── jail-break/          # Notification icon
├── global.d.ts              # Ambient module declarations (e.g. *.css)
├── src/
│   ├── app/                 # Expo Router routes ONLY
│   │   ├── _layout.tsx      # Root layout: providers, splash, system bars
│   │   ├── index.tsx        # Initial route
│   │   └── +not-found.tsx   # Unmatched route
│   ├── config/              # Build-time configuration and environment
│   │   ├── app.ts           # App identity (name, slug, scheme, splash)
│   │   ├── environment.ts   # Typed EXPO_PUBLIC_* access
│   │   └── solana.ts        # Cluster / RPC configuration
│   ├── design/              # Design system
│   │   ├── foundations/     # colors, spacing, radius, fonts, typography, motion
│   │   ├── components/      # AppText, AppScreen, AppButton, AppCard
│   │   ├── brand/           # Splash overlay + animated brand mark
│   │   └── theme.ts         # Token entry point
│   ├── features/            # Product areas (see below)
│   ├── services/            # Platform boundaries (see below)
│   ├── shared/              # Cross-cutting hooks, utils, types
│   └── global.css           # Web-only CSS custom properties
└── tsconfig.json            # Path aliases: @/* -> src/*, @/assets/* -> assets/*
```

## Routing (`src/app`)

Routing is file-based via Expo Router. Rules:

- Every file in `src/app` is a route; every route has a URL and is deep-linkable.
  Do not put non-route code here — components, hooks, and helpers live outside.
- Use route groups (`(auth)`, `(tabs)`) to organize without affecting the URL.
- Use dynamic segments (`[id].tsx`) for parameterized routes and read them with
  `useLocalSearchParams`.
- The root `_layout.tsx` is the former `App.jsx`: providers, splash, and system
  bars only. Keep it light so time-to-interactive stays minimal.
- Wrap the tree in `<ThemeProvider>` so native stack transitions use the app's
  background and there is no white flash between screens.
- Prefer `router.navigate` for in-app navigation; use `<Link>` for declarative
  links and add `prefetch` when the target is expensive to mount.

## Design system (`src/design`)

- `foundations/` holds framework-agnostic tokens. Import them directly (no
  barrel) so bundles stay tree-shakeable. `global.css` holds the web-only custom
  properties and is imported once in the root layout.
- `components/` holds primitives (`AppText`, `AppScreen`, `AppButton`,
  `AppCard`). New shared UI goes here, not in features.
- `brand/` holds brand-only visuals. `BrandSplash.tsx` / `BrandSplash.web.tsx`
  use platform-specific module resolution.
- `useTheme()` returns the semantic color map for the active scheme. Read
  semantic keys (`background`, `text`, `tint`), never raw palette values.
- Font families are declared only in `foundations/fonts.ts`. Faces are embedded
  natively via the `expo-font` config plugin and selected by preset (never by
  `fontWeight`, which would cause synthetic bolding).

## Config (`src/config`)

- `app.ts` mirrors identity values in `app.json` (which cannot import TypeScript).
- `environment.ts` is the only module that reads `process.env`. Values are public
  (`EXPO_PUBLIC_*`) and inlined at build time — **never** put secrets here.
- `solana.ts` exposes declarative cluster/RPC config; the RPC client itself is
  created lazily in `src/services/solana`.

## Services (`src/services`)

Services wrap an external system behind a typed interface. They are the only
place native modules and I/O are touched.

| Module | Responsibility |
| --- | --- |
| `wallet/` | Seed Vault custody/signing boundary. The **only** signing path. |
| `solana/` | RPC client, transaction simulation, sending, slot-aware helpers. |
| `mwa/` | Mobile Wallet Adapter sessions and dapp identity. |
| `storage/` | Non-secret key-value storage (MMKV) + secret policy guards. |
| `cache/` | TTL cache and cache-key policy for RPC reads. |
| `queue/` | Offline queue, retry policy, idempotent replay. |
| `network/` | Reachability and connection-quality snapshots. |

Rules: no React imports, no cross-service imports that create cycles, and every
public function returns typed results. Async/native work stays async.

## Features (`src/features`)

Standard shape for a feature:

```text
features/<name>/
├── screens/      # screen components (layout + UI state only)
├── components/   # feature-scoped presentation
├── hooks/        # orchestration: call domain/data, expose screen-ready state
├── domain/       # pure TypeScript logic (no React)
└── data/         # repositories that call services and normalize results
```

- Screens must not call services or repositories directly — they call hooks.
- Domain modules must not import React or React Native.
- A feature may import from `design`, `config`, `services`, and `shared`, but
  **never** from another feature. Shared logic graduates to `shared` or a service.

Planned features: `onboarding`, `wallet`, `portfolio`, `activity`, `dapp`,
`browser`, `trading`, `settings`, `agent`.

## Shared (`src/shared`)

Small, generic, dependency-free helpers reused across features
(`hooks/`, `utils/`, `types/`). If something is only used by one feature, it
belongs to that feature.

## Data & state

- **Storage:** `react-native-mmkv` for non-secret, synchronous key-value data
  (preferences, cache metadata, feature flags, queue state), accessed through
  `src/services/storage`. Never store seeds, keys, PINs, auth tokens, or signing
  material anywhere in the app.
- **Lists:** `@legendapp/list` for activity, token, collectible, and other long
  lists. Do not use `ScrollView` for unbounded lists.
- **Cache:** TTL-based, keyed by account and invalidation event (slot, submission).
- **State:** focused stores/hooks per concern. No broad context for
  fast-changing data.

## Security

- Seed Vault is the sole custody source. App state holds public keys and display
  metadata only.
- Every signing path requires explicit user intent and a human-readable preview
  before the Seed Vault prompt.
- Treat URL params, deep links, QR payloads, browser bridge messages, and dapp
  requests as untrusted input; parse them in `domain`, never trust them in a screen.
- Clipboard use is explicit and never for secrets.

## Performance

- Import Solana crypto polyfills before app code, before any Solana import.
- Keep the startup shell light; defer network work until the first screen is
  interactive.
- Profiling baseline is Hermes + release builds, never dev mode.
- Animate on the UI thread (Reanimated worklets); keep transitions under ~500 ms.
- Batch balance/token-account refreshes; cache RPC reads with TTLs.
- Prefer native/JSI-capable modules for latency-sensitive work, isolated behind
  services.

## Naming & imports

- Components/components files: `PascalCase.tsx`. Everything else: `camelCase.ts`.
- Use the `@/` alias for all cross-directory imports; no deep relative paths
  (`../../..`).
- Prefer direct imports over barrel files to keep bundles tree-shakeable.
- One concept per module; keep modules small and single-purpose.

## Testing

- `domain/`: unit test pure validation, parsing, and transforms.
- `data/`: test cache hit/miss, TTL expiry, invalidation, and offline behavior.
- `services/wallet/`: mock Seed Vault; assert signing requires preview + intent.
- Screens: shallow smoke tests only; business logic belongs outside screens.

## Tooling

- **Bun** is the only package manager and script runner. Never use npm, npx,
  yarn, or pnpm; only `bun.lock` exists.
- `bun install`, `bun start` / `bun run android`, `bun run typecheck`,
  `bunx expo-doctor`.
- Linting is **Oxlint** with the vendored **anti-slop** ruleset
  (`tools/oxlint/anti-slop`, configured by `.oxlintrc.json`). Run
  `bun run lint`; `bun run lint:fix` applies the spacing autofix.
- `oxlint` and `@oxlint/plugins` are pinned to the same exact version and are
  upgraded together with the vendored plugin. `scripts/lint.mjs` wraps oxlint and
  enables Node type stripping so older Node versions can load the TS plugin.
- Do not edit `tools/oxlint/anti-slop/**`; it is upstream source. See its README
  for provenance and update steps.
- Native config changes (`app.json`) require a rebuild; config plugins do not run
  in Expo Go or on web.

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
flows delegate to Seed Vault.

## Roadmap slices

1. Seed Vault integration (`services/wallet`) + onboarding.
2. `services/solana` (connection, simulator, sender) and `services/storage` (MMKV).
3. Portfolio repository with account-aware cache keys and TTLs.
4. Offline queue processor with retry + idempotency.
5. Wallet send flow split into domain/data.
6. Dapp/MWA request preview pipeline.
7. Release-build performance checkpoints on Seeker hardware.
