# AGENTS.md

## Product Direction

This project is a React Native wallet application for dedicated Solana Seeker hardware. Priorities are performance, Seed Vault-backed security, excellent UX, and scalable offline behavior.

## Engineering Rules

- **Android only.** This app targets Android/Seeker. Never add `Platform.OS` checks, iOS/web branches, `.ios.tsx`/`.web.tsx` variants, or iOS-only APIs (e.g. `DynamicColorIOS`, SF Symbols). Write Android code unconditionally.
- Maintain `codebase-memory.md`: add an entry for every change (what/why/how/tests/performance) and keep its Current Snapshot, Native Build, and Open Items sections up to date.
- Follow `STRUCTURE.md` for module boundaries: thin routes in `src/app`, feature-first modules in `src/features`, and all I/O behind `src/services`. Features must not import from other features.
- Never store, log, cache, or serialize private keys, seed phrases, raw signing material, biometric prompts, or PIN data.
- Keep Seed Vault SDK calls behind `src/services/wallet/seedVaultWallet.ts`.
- Use `react-native-mmkv` for non-secret, synchronous key-value data: onboarding state, user preferences, cache metadata, feature flags, and queue state. It is fast and synchronous; access it through small storage modules, never directly from screens.
- Never store secrets, Seed Vault auth tokens, PINs, seed phrases, private keys, or raw signing material in MMKV or any other app storage.
- Prefer small modules with explicit boundaries over broad global state.
- Keep render paths lean. Avoid expensive work in components; move IO and transforms into services/hooks.
- Favor native/JSI-capable modules when latency matters, but keep native integration isolated behind TypeScript interfaces.
- Any transaction-signing path must require explicit user intent and must present clear transaction context before invoking Seed Vault.
- Do not add analytics to wallet addresses, transaction payloads, balances, or signing flows without explicit privacy review.
- Lint with `bun run lint` (Oxlint + the vendored anti-slop ruleset). Use `bun run lint:fix` for the spacing autofix. Never edit `tools/oxlint/anti-slop/**`; it is upstream source.

## Performance Baseline

- Use Hermes and release builds for realistic profiling.
- Minimize initial bundle work; defer network calls until the first screen is interactive.
- Cache RPC reads with TTLs and invalidate by account/slot-sensitive events.
- Batch balance/token account refreshes where possible.
- Use `@legendapp/list` for activity, token, collectible, and other long wallet lists.
- Avoid re-render-heavy global contexts for fast-changing market, slot, or balance data.

## Security Baseline

- Seed Vault is the source of truth for custody.
- App state may hold public keys and display metadata only.
- Signing functions should accept fully prepared transaction objects and return signed/sent results; they must not expose secrets.
- Transaction simulation and human-readable previews should happen before biometric/PIN approval.
- Clipboard use should be explicit, temporary, and never used for secrets.

## Design System & Fonts

- UI primitives and tokens live under `src/design` (`foundations/`, `components/`, `theme.ts`).
- Use `AppText`, `AppButton`, `AppCard`, and `AppScreen` with `theme` tokens. Do not hardcode colors, spacing, radii, or font families in screens.
- Fonts: **Onest** is the primary UI font; **Rubik** is the display/numeric font. Both are embedded with the `expo-font` config plugin in `app.json` (no runtime `useFonts` gate).
- Font files live under `assets/fonts/<Family>/static` and are named after their PostScript names so Android (file name) and iOS (PostScript name) agree.
- Runtime font family names live only in `src/design/foundations/fonts.ts`. Feature code must not import font files or hardcode family names.
- After adding, renaming, or removing font files, update `app.json` and rebuild the native app (config plugins do not run in Expo Go or on web).
- Each embedded face is a single weight; do not combine it with `fontWeight` (synthetic bolding). Pick the weight with its `Fonts.*` token.

## Commands

Bun is the only package manager and script runner. Never use npm, npx, yarn, or pnpm; `package-lock.json` must not exist (only `bun.lock`).

- Install dependencies: `bun install`
- Add a dependency: `bun expo install <pkg>`
- Start Metro: `bun start`
- Android: `bun run android`
- Test: `bun test`
- Lint: `bun run lint`
- Typecheck: `bun run typecheck`
- Rebuild native after `app.json` changes: `bun run android`

## External References

- Mobile Wallet Adapter spec: https://solana-mobile.github.io/mobile-wallet-adapter/spec/spec.html
- Seed Vault SDK: https://github.com/solana-mobile/seed-vault-sdk
- Solana Mobile React Native setup: https://docs.solanamobile.com/get-started/react-native/installation.md
