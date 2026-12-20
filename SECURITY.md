# Security Policy

## Architecture & Scope

`otaku-mobile-seeker` is the open-source, 100% non-custodial Solana Seeker mobile wallet client:

- **On-Device Key Custody Only**: Private keys, BIP-39 mnemonics, and Seed Vault signing buffers stay strictly on-device inside Android StrongBox / TEE / Seed Vault and are never transmitted to any backend server.
- **Explicit Transaction Signing**: Every on-chain transaction requires local authentication and explicit user approval on-device.

## Supported Versions

Only the latest release built from the `master` branch is actively supported with security updates.

| Version / Branch | Supported |
| :--- | :--- |
| `master` (latest) | Yes |
| Older builds / forks | No |

## Reporting a Vulnerability

**Please do not open a public GitHub issue for security vulnerabilities.**

Report vulnerabilities privately through GitHub Private Vulnerability Reporting:

- **GitHub Security Advisories**: https://github.com/adaption-studio/otaku-mobile-seeker/security/advisories/new

Please include:
1. A clear description of the vulnerability and affected screen, native module, or signing flow.
2. Minimal reproduction steps (never include real seed phrases or mainnet private keys).
3. Impact assessment and any suggested remediation.

### Response Timeline

- **Acknowledgement**: Within 48 hours.
- **Triage & Severity Assessment**: Within 5 business days.
- **Remediation & Coordinated Disclosure**: Critical/high issues are prioritized for immediate patching on `master` and a new signed release build, followed by a published security advisory.

## Out of Scope

- Attacks requiring a rooted/bootloader-unlocked device with physical access.
- Social engineering or phishing outside the application.
- Vulnerabilities solely in upstream third-party dApps or external RPC/API services without an Otaku client flaw.
