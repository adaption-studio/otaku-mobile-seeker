# Services

Services are the app's platform boundaries. Every native module, network call,
and persistent write is hidden behind a typed interface in one of these modules,
so features and hooks never touch platform APIs directly.

```text
services/
├── wallet/   # Hardware Keystore custody/signing — the only signing path
├── auth/     # App PIN and biometric authentication
├── solana/   # RPC client, transaction simulation, sending
├── storage/  # Non-secret MMKV storage + secret policy guards
├── assistant/# Voice assistant and wake-word processing
├── notifications/ # Push notification permissions and handling
├── referral/ # Referral code submission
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
