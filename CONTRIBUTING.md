# Contributing

Thanks for helping build Otaku. Please read this before opening a pull request.

## Setup

```sh
bun install
bun start
```

Bun is the only package manager and script runner. Never commit
`package-lock.json`, `yarn.lock`, or `pnpm-lock.yaml`; only `bun.lock` is used.

## Before you push

Run all of these and make sure they pass:

```sh
bun run typecheck
bun run lint
bunx expo-doctor
```

## Code conventions

Read [STRUCTURE.md](./STRUCTURE.md) first. The essentials:

- **Routes stay thin.** `src/app` declares navigation and composes screens only.
- **Feature-first.** New product code goes in `src/features/<name>` with
  `screens/`, `components/`, `hooks/`, `domain/`, `data/`. Features never import
  from other features.
- **Services own I/O.** Native modules, RPC, storage, and the network live in
  `src/services` behind typed interfaces.
- **Domain is React-free.** Parsing, validation, formatting, and transforms are
  plain TypeScript in `domain/` and unit-testable without a renderer.
- **Use the design system.** `AppText`, `AppScreen`, `AppButton`, `AppCard`, and
  tokens from `src/design`. Never hardcode colors, spacing, radii, or family names.
- **Typed everywhere.** `strict` TypeScript; no `any` without a comment.
- **Imports.** Use the `@/` alias; avoid deep relative paths and barrel files.
- **Lint.** Oxlint runs with the vendored anti-slop ruleset (`.oxlintrc.json`).
  Run `bun run lint:fix` for the spacing autofix, then re-run `bun run lint`.
  Do not edit `tools/oxlint/anti-slop/**`.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(wallet): add recipient resolution
fix(design): correct dark background token
docs: clarify service boundaries
```

## Pull requests

- Keep PRs focused; one logical change per PR.
- Describe the change, the reasoning, and how you verified it.
- Include screenshots or recordings for UI changes.
- Add or update tests for `domain/` and `data/` changes.
- Update `STRUCTURE.md` or `AGENTS.md` if you change conventions.

## Security

Do not open a public issue for security problems. Report them privately to the
maintainers. Never include secrets, seed phrases, private keys, or signing
material in issues, PRs, logs, or test fixtures.
