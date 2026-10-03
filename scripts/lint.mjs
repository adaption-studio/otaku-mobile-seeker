import { spawnSync } from 'node:child_process';

/**
 * Runs oxlint.
 *
 * The vendored anti-slop plugin is TypeScript. Node exposes `.ts` imports only
 * from 22.18 / 23.6 onward, so on older runtimes we enable type stripping.
 * On newer runtimes the flag is harmless.
 */
const nodeOptions = process.env.NODE_OPTIONS ?? '';

if (!nodeOptions.includes('--experimental-strip-types')) {
  process.env.NODE_OPTIONS = `${nodeOptions} --experimental-strip-types`.trim();
}

const result = spawnSync('oxlint', process.argv.slice(2), {
  stdio: 'inherit',
  env: process.env,
  shell: process.platform === 'win32',
});

process.exit(result.status ?? 1);
