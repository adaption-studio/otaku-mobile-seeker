# Services

Services are the app's platform boundaries. Every native module, network call,
and persistent write is hidden behind a typed interface in one of these modules,
so features and hooks never touch platform APIs directly.

```text
services/
├── wallet/   # Seed Vault custody/signing — the only signing path
├── solana/   # RPC client, transaction simulation, sending
├── mwa/      # Mobile Wallet Adapter sessions and dapp identity
├── storage/  # Non-secret MMKV storage + secret policy guards
├── cache/    # TTL cache and cache-key policy
├── queue/    # Offline queue, retry policy, idempotent replay
└── network/  # Reachability and connection-quality snapshots
```

Rules:

- No React imports.
- Async and native work stays async.
- No secrets in storage, logs, or caches.
- Public functions return typed results.

See [STRUCTURE.md](../../STRUCTURE.md) for the full architecture.
