# Otaku

A React Native wallet for dedicated Solana Seeker hardware. Custody is delegated
to the Seed Vault; the app holds public keys and display metadata only.

> Status: early foundation. The onboarding start screen is implemented under
> `src/features/onboarding`; wallet, portfolio, dapp, and trading follow. See
> [STRUCTURE.md](./STRUCTURE.md).

## Stack

- Expo (managed) + Expo Router, React Native new architecture, Hermes.
- Bun as the only package manager and script runner.
- Onest (UI) and Rubik (display/numeric) fonts, embedded natively.
- Solana Mobile Wallet Adapter + Seed Vault for custody and signing.

## Requirements

- Bun (`bun --version`)
- Android Studio / Xcode for native builds
- A Solana Seeker device or emulator for Seed Vault flows

## Getting started

```sh
bun install
bun start
```

Build to a device or emulator:

```sh
bun run android
bun run ios
```

Native config changes (`app.json`, plugins, embedded assets) require a rebuild —
config plugins do not run in Expo Go or on web.

## Scripts

| Command | Description |
| --- | --- |
| `bun install` | Install dependencies |
| `bun start` | Start Metro |
| `bun run android` / `bun run ios` | Build and run on device |
| `bun run lint` | Lint |
| `bun run typecheck` | Type-check without emitting |
| `bunx expo-doctor` | Validate project health |

## Project structure

```
src/
├── app/        # Expo Router routes only
├── config/     # Build-time config and environment
├── design/     # Design system (foundations, components, brand)
├── features/   # Product areas (feature-first)
├── services/   # Platform boundaries (wallet, solana, storage, ...)
└── shared/     # Cross-cutting hooks, utils, types
```

Read [STRUCTURE.md](./STRUCTURE.md) before adding code. The short version: thin
routes, feature-first modules, services for all I/O, domain logic as pure
TypeScript, and tokens from `src/design`.

## Security

Never store, log, or transmit private keys, seed phrases, PINs, or raw signing
material. Seed Vault is the source of truth for custody. Report vulnerabilities
privately (see [CONTRIBUTING.md](./CONTRIBUTING.md)).

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) and
[CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md).

## License

[MIT](./LICENSE)
