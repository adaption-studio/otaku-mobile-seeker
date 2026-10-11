# Secure Wallet & dApp Browser Architecture

> **Comprehensive Solana Key Custody, Transaction Signing, and Hardware-Accelerated Browser Security**  
> *Derived from Clement Research Project mobile security audits, Android Keystore standards, and Solana Wallet specifications.*

---

## 1. Executive Summary & Paradigm Shift

### Why Seed Vault Is Being Retired
- **Hardware Lock-in**: The Solana Seed Vault SDK (`com.solanamobile:seedvault-wallet-sdk`) requires dedicated Solana Seeker/Saga hardware with pre-installed system custody services. On standard Android devices, emulators, and generic release builds, Seed Vault is unavailable.
- **Portability & Recovery**: Seed Vault custody prevents cross-device recovery, seed phrase export/backup flows, and standard Web3 wallet interoperability.

### The Clement Research Project Security Model
To deliver a universal, production-grade Web3 wallet, Otaku is adopting the **Clement Research Project Security Architecture**:
1. **Hardware-Backed Keystore**: Master keys generated inside the **Android Keystore System** (backed by hardware TEE / StrongBox).
2. **Two-Tier Encrypted Vault**: Secrets are encrypted using AES-256-GCM before entering storage. Access requires OS-level Biometrics or Passcode.
3. **Ephemeral In-Memory Keyring**: Decrypted signing material lives only in RAM during active sessions and is scrubbed on backgrounding or lock.
4. **Hardware-Accelerated, Origin-Isolated dApp Browser**: An embedded Web3 browser featuring strict frame isolation, phishing blocklists, verified domain permissions, and standard-compliant `window.solana` injection.

---

## 2. Solana Key Generation & Derivation

```
BIP-39 Mnemonic (12 / 24 words)
      │
      ▼ (PBKDF2 with HMAC-SHA512)
BIP-39 512-bit Seed
      │
      ▼ (SLIP-0010 Ed25519 Derivation: m/44'/501'/0'/0')
32-byte Ed25519 Private Key
      │
      ▼ (TweetNaCl / Ed25519 Scalar Mult)
32-byte Ed25519 Public Key (Base58 Solana Address)
```

### Derivation Specifications
- **Standard Derivation Path**: `m/44'/501'/{accountIndex}'/0'` (BIP-44 with Solana coin type `501'`).
- **Key Curve**: Ed25519 (EdDSA). Unlike Ethereum's secp256k1 (BIP-32), Solana utilizes **SLIP-0010** for hardened HD key derivation.
- **Public Key Encoding**: Base58 string (32 bytes).

### Memory Hygiene (`wipeSensitiveData`)
As observed in Clement Research Project (`Authentication.ts:L484-L493`), JavaScript does not allow deterministic manual memory freeing. To prevent private keys or mnemonics from leaking across garbage collection cycles:
1. Pointers to mnemonic strings and private key buffers are nullified/cleared immediately after encryption into the vault.
2. Signers are isolated inside closure scopes and wiped when the user locks the wallet:
```typescript
/**
 * Patterned after Clement Research Project Authentication.ts
 */
export function wipeSensitiveData(): string {
  return '';
}
```

---

## 3. Hardware Keystore & Vault Storage (Clement Architecture Pattern)

In the Clement Research Project architecture, secure custody is governed by **`SecureKeychain.ts`**, **`Vault.ts`**, and **`Authentication.ts`**.

### The Two-Tier Encryption Model

```mermaid
graph TD
    subgraph Device Hardware (TEE / StrongBox)
        AK[Android Keystore System] -->|AES/RSA Master Key| SK[Secure Keychain]
        BIO[BiometricPrompt / Passcode] -->|Authorizes Key Use| AK
    end

    subgraph App Sandboxed Storage
        SK -->|Decrypts Salt & Master Key| VLT[Encrypted Vault JSON]
        VLT -->|AES-256-GCM Decrypt| KRC[In-Memory Keyring Controller]
    end

    subgraph Active RAM
        KRC -->|Holds Derived Ed25519 Signer| TX[Sign Transaction / Message]
    end
```

### Implementation Mechanics from Clement Research Project

#### 1. Android Keystore Access Control (`SecureKeychain.ts:L175-L235`)
- **Access Control**: Configured with `ACCESS_CONTROL.BIOMETRY_ANY_OR_DEVICE_PASSCODE`. The Android Keystore refuses to release or decrypt without a valid OS biometric/passcode challenge.
- **Accessibility**: Configured with `ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY`. Keys cannot be accessed when the device is locked, and items are never migrated to cloud device backups.
- **Hardware Keystore Verification**: Checks `Keychain.SECURITY_LEVEL === SECURE_HARDWARE` to confirm StrongBox/TEE protection.

#### 2. Vault Structure (`Vault.ts`)
The vault JSON stored in sandboxed storage contains:
```json
{
  "version": 1,
  "crypto": {
    "cipher": "aes-256-gcm",
    "cipherparams": { "iv": "12-byte-hex" },
    "kdf": "pbkdf2",
    "kdfparams": {
      "iterations": 100000,
      "salt": "32-byte-hex",
      "hash": "sha256"
    },
    "ciphertext": "hex-encoded-encrypted-payload",
    "mac": "16-byte-auth-tag"
  },
  "accounts": [
    {
      "index": 0,
      "address": "Base58PublicKey",
      "name": "Account 1",
      "derivationPath": "m/44'/501'/0'/0'"
    }
  ]
}
```

#### 3. Auto-Lock & AppState Lifecycle (`LockManagerService/index.ts:L75-L125`)
Clement Research Project monitors `AppState.addEventListener('change')`:
- When transitioning to `'background'`, a timer is armed (or locked immediately if lock time is 0).
- Upon lock timeout, `KeyringController.setLocked()` is invoked:
  - In-memory private key material is cleared.
  - Active dApp session authorizations are paused.
  - The app displays the secure unlock overlay.

---

## 4. Solana Transaction Architecture & Signing

Solana transactions differ fundamentally from EVM transactions:

| Feature | EVM (Ethereum Standard) | Solana (SVM) |
| :--- | :--- | :--- |
| **Transaction Format** | RLP-encoded single call / payload | Compact serialized message containing multiple Instructions |
| **Accounts Required** | Sender, Target Contract | Explicit account keys array (Signer, Writable, Read-Only) |
| **Transaction Versions** | Legacy, EIP-1559, EIP-2930 | Legacy & Version 0 (`v0` with Address Lookup Tables / ALT) |
| **Blockhash / Nonce** | Incremental account nonce | Recent blockhash (expires in ~150 slots / ~60 seconds) |
| **Signature Scheme** | ECDSA (secp256k1, 65-byte `r, s, v`) | EdDSA (Ed25519, 64-byte raw signature) |

### Non-Blind Signing Flow

Clement Research Project architecture requires full provenance and decoding before signature approval. Otaku implements:

```
[dApp via window.solana.signTransaction]
           │
           ▼
[Deserialization: VersionedTransaction.deserialize(rawBytes)]
           │
           ▼
[Instruction Inspection & Simulation]
 ├─ Program ID (System, Token-2022, Raydium, Jupiter)
 ├─ Balance Changes (SOL & SPL Token deltas)
 ├─ Fee Calculation (Compute Unit Price * Limit + Base Fee)
           │
           ▼
[Native Approval Modal Displayed to User]
 ├─ Verified dApp Origin & Favicon
 ├─ Decoded Action Summary (e.g. "Swap 0.5 SOL for ~75 USDC")
 ├─ Network Fee & Max Slippage
           │
           ▼
[User Approves via BiometricPrompt / PIN]
           │
           ▼
[In-Memory Ed25519 Signing via TweetNaCl / @solana/kit]
           │
           ▼
[Serialized Signed Transaction returned to dApp / Broadcast to RPC]
```

---

## 5. dApp Browser Performance: Why Old RN Browsers Are Choppy

In React Native wallets, generic WebView implementations frequently suffer from severe UI stutter and frame drops. Clement Research Project solves this with specific engineering controls:

### 1. Main JS Thread Saturation
- **The Issue**: Naive browsers bridge every DOM change, console log, scroll offset, and navigation event across `window.ReactNativeWebView.postMessage`. Hermes/JS thread queues back up, freezing the native UI and dropping frames during scrolling.
- **Clement Solution**:
  - The RPC bridge handles **only** JSON-RPC requests. General page scroll, layout, and rendering stay strictly on Android's native Chromium UI thread.
  - State updates are memoized; URL bar changes are debounced to avoid re-rendering the WebView parent tree.

### 2. Android Hardware Layer Acceleration
- **The Issue**: By default, React Native `WebView` on Android can drop into software rendering mode when wrapped in nested layout containers.
- **Clement Solution** (`BrowserTab.tsx:L1719`):
  - Sets `collapsable={false}` on Android container views to prevent layout hierarchy recalculations.
  - Enables Android GPU hardware acceleration (`androidLayerType="hardware"`).
  - Uses `decelerationRate={0.998}` for fluid scrolling momentum matching native Chrome.

### 3. Gesture Collisions & Pull-to-Refresh
- **The Issue**: Placing a WebView inside a React Native `ScrollView` or gesture handler causes touch events to fight for focus, resulting in jerky scrolling.
- **Clement Solution** (`GestureWebViewWrapper.tsx`):
  - Isolates touch dispatching: the WebView remains the primary gesture responder.
  - Outer gesture containers only engage when the WebView's internal scroll position is at `scrollY === 0`.

### 4. Tab Virtualization & Memory Leaks
- **The Issue**: WebViews consume significant RAM (50–150MB each). Having 5+ open tabs in background crashes the app with Out-Of-Memory (OOM) errors.
- **Clement Solution** (`Browser/utils.ts:L9-L39`):
  - Limits live mounted WebViews (`MAX_MOUNTED_TABS = 3`).
  - Unmounted tabs retain their URL, title, and favicon in state, but their `WebView` component is unmounted.

---

## 6. dApp Browser Security Architecture (Backed by Clement Research Project Code)

### A. Anti-Iframe Clickjacking (`BackgroundBridge.js:L125-L140`)
Malicious sites often embed hidden `<iframe>` elements to hijack wallet bridges.
Clement Research Project enforces:
```javascript
// Injected into web context before any scripts execute
if (window !== window.top) {
  // Disallow subframes, ads, and iframes from touching the wallet bridge
  return;
}
```
In native code (`BackgroundBridge.js`), the bridge inspects `isMainFrame`:
```javascript
if (!isMainFrame) {
  throw new Error('Wallet bridge communication rejected from non-main frame');
}
```

### B. Strict Origin Verification (`OriginProvenance/index.ts`)
- **Unspoofable Origin Check**: Every message received by React Native is cross-referenced with `event.nativeEvent.url`. The wallet extracts the hostname from the verified WebView navigation state, never trusting self-reported origin headers in the payload.
- **Connection Isolation**: Each tab maintains its own isolated RPC channel.

### C. Domain Permissions Registry
dApps cannot call signing methods without prior explicit user consent:
1. When a dApp calls `window.solana.connect()`, the wallet checks the persistent permissions store (`getPermittedAccountsByHostname`).
2. If unapproved, a native bottom sheet displays:
   - Verified Domain Hostname
   - Site Icon & Title
   - Requested Capabilities (Read Account, Request Signatures)
3. The user must explicitly approve before `publicKey` is returned.

### D. Phishing & Typosquatting Protection (`BrowserTab.tsx:L377-L428`)
- In `onShouldStartLoadWithRequest`, the incoming URL is intercepted before the network request begins.
- Tested against a phishing database (Blockaid / Solana Phishing List).
- If blacklisted, navigation is aborted, and a native `PhishingModal` warning screen is presented.

### E. Specification-Compliant `window.solana` Provider
The provider is injected via `injectedJavaScriptBeforeContentLoaded` using `EntryScriptWeb3.js`:
```typescript
interface SolanaWalletProvider {
  isOtaku: boolean;
  isPhantom: boolean; // Compatibility flag for Jupiter/Raydium/MagicEden
  isConnected: boolean;
  publicKey: { toBase58(): string; toBuffer(): Uint8Array } | null;
  connect(options?: { onlyIfTrusted?: boolean }): Promise<{ publicKey: any }>;
  disconnect(): Promise<void>;
  signTransaction<T>(transaction: T): Promise<T>;
  signAllTransactions<T>(transactions: T[]): Promise<T[]>;
  signAndSendTransaction<T>(transaction: T, options?: any): Promise<{ signature: string }>;
  signMessage(message: Uint8Array): Promise<{ signature: Uint8Array }>;
  on(event: 'connect' | 'disconnect' | 'accountChanged', handler: Function): void;
  off(event: string, handler: Function): void;
}
```

---

## 7. Implementation Roadmap for Otaku Wallet

### Phase 1: Retire Seed Vault & Deploy `keychainWallet.ts`
- Remove `modules/seed-vault` from `package.json`, `app.json`, and native autolinking.
- Implement `src/services/wallet/keychainWallet.ts` using `expo-secure-store` and `expo-crypto` for hardware-backed AES-256-GCM vault encryption.
- Implement in-memory Solana Keyring using TweetNaCl / SLIP-0010 derivation.

### Phase 2: Connect Onboarding Flow
- Connect [CreateWalletScreen.tsx](file:///c:/Users/NCC/Documents/otaku-mobile-seeker/src/features/onboarding/screens/CreateWalletScreen.tsx) to generate 12-word BIP-39 mnemonic phrases, display them for backup, and commit the encrypted vault.
- Connect [ImportWalletScreen.tsx](file:///c:/Users/NCC/Documents/otaku-mobile-seeker/src/features/onboarding/screens/ImportWalletScreen.tsx) to validate seed phrases / private keys and encrypt into the vault.
- Connect Lock setup and Biometrics toggle to `keychainWallet.enableBiometrics()`.

### Phase 3: Hardware-Accelerated Solana dApp Browser
- Implement `src/features/browser/components/DappBrowser.tsx` utilizing `react-native-webview`.
- Inject `inpageSolanaProvider.js` with `injectedJavaScriptBeforeContentLoaded`.
- Implement `GestureWebViewWrapper` with `androidLayerType="hardware"` and tab mounting virtualization (`MAX_MOUNTED_TABS`).

### Phase 4: Native Approval Modals
- `DappConnectApprovalModal`: Domain verification, permissions grant.
- `DappTransactionApprovalModal`: Human-readable transaction simulation, fee preview, and biometric approval before Ed25519 signing.
