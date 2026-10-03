# anti-slop (vendored)

Opinionated Oxlint rules vendored from <https://github.com/dmmulroy/anti-slop>.

- Upstream commit: `c44ef22ca116d0ba62a3ff663a0bd13a3f3fa40b` (2026-09-10)
- Upstream version: `0.1.2`
- License: MIT (see [LICENSE](./LICENSE)); the vendored ESLint Stylistic code
  keeps its own license at `src/vendor/eslint-stylistic/LICENSE`.

anti-slop is meant to be copied into a repository and edited, so it is vendored
here rather than installed from npm. Only the upstream `src/` tree is copied;
the local `package.json` (`{"type":"module"}`) exists so Node loads the plugin
as ESM.

- Configuration lives in `.oxlintrc.json` at the repository root, which
  registers the plugin and enables the generic rules.
- `oxlint` and `@oxlint/plugins` are pinned to the **same exact version** in the
  root `package.json`; upgrade both together with the plugin.
- To update, diff against a newer upstream commit and port the changes, keeping
  any local edits.
- Everything under this directory is ignored by lint, typecheck, and bundling.
