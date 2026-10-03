# Features

Each product area is a self-contained module with a consistent shape:

```text
features/<name>/
├── screens/     # screen components — layout and UI state only
├── components/  # feature-scoped presentation
├── hooks/       # orchestration: call domain/data, expose screen-ready state
├── domain/      # pure TypeScript logic (no React, no React Native)
└── data/        # repositories: call services, normalize results
```

Rules:

- Screens do not call services or repositories directly; they call `hooks/`.
- `domain/` and `data/` never import React.
- A feature may import from `design`, `config`, `services`, and `shared`.
- A feature **never** imports from another feature. Shared logic moves to
  `shared/` or a `services/` module.

Planned features: `onboarding`, `wallet`, `portfolio`, `activity`, `dapp`,
`browser`, `trading`, `settings`, `agent`.

See [STRUCTURE.md](../../STRUCTURE.md) for the full architecture.
