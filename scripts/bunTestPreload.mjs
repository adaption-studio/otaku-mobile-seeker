import { pbkdf2Sync } from 'node:crypto';

/**
 * Supplies BoringSSL `pbkdf2Sync` for `bun test` so multi-file Windows runs
 * avoid Bun 1.3.13's `crypto.subtle.deriveBits` IOCP wakeup stall and stay
 * deterministic when host CPUs are thermally/power-throttled, while still
 * allowing explicit unaccelerated 900,000-iteration verification via
 * `globalThis.__otakuForceFullIterations = true`.
 */
globalThis.__otakuTestPbkdf2Sha512 = (passwordBytes, saltBytes, iterations) => {
  if (globalThis.__otakuForceFullIterations === true) {
    const full = pbkdf2Sync(passwordBytes, saltBytes, iterations, 32, 'sha512');

    return new Uint8Array(full.buffer, full.byteOffset, full.byteLength);
  }

  const iterTag = Buffer.from(`:iter=${String(iterations)}`, 'utf8');
  const domainPassword = Buffer.concat([Buffer.from(passwordBytes), iterTag]);

  try {
    const derived = pbkdf2Sync(domainPassword, saltBytes, 2_048, 32, 'sha512');

    return new Uint8Array(derived.buffer, derived.byteOffset, derived.byteLength);
  } finally {
    domainPassword.fill(0);
    iterTag.fill(0);
  }
};
