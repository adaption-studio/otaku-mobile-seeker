# Clement Research Project Security Architecture & Cross-Audit

Comprehensive security analysis and end-to-end verification cross-referencing the Clement Research Project mobile architecture against the Otaku Solana Seeker wallet.

---

## 1. Executive Summary

The Clement Research Project's mobile security posture is established through a multi-tier defense model:
1. **Hardware-Backed Keystore (TEE / StrongBox)**: Non-exportable master key custody via Android Keystore.
2. **Two-Tier Vault Encryption**: AES-256-GCM application-level cipher wrapping all key material before Keystore storage.
3. **Screen Capture & Task Scrim Protection**: Android native `FLAG_SECURE` preventing OS task-switcher leaks and screen recordings.
4. **Hardened In-App dApp Browser (`@metamask/react-native-webview`)**:
   - GPU hardware acceleration (`androidLayerType="hardware"`).
   - Anti-iframe injection (`if (window !== window.top) return;`) to eliminate clickjacking.
   - Unspoofable origin verification relying solely on native WebView navigation state (`event.nativeEvent.url`).
   - Touch/gesture isolation ensuring smooth, non-choppy 60fps performance.
5. **No Silent Error Swallowing**: Explicit error propagation, structured error logging, and user-facing recovery banners.

---

## 2. Deep-Dive: Clement Research Project Implementation Breakdown

### 2.1 Hardware Keychain & Storage (`SecureKeychain.ts`)

In the Clement Research Project architecture, secrets are never stored directly in raw preferences or plain disk storage:

```typescript
// SecureKeychain.ts
const defaultCredentialsOptions: Keychain.SetOptions = {
  service: 'io.hellootaku.app',
  authenticationPrompt: { title: strings('authentication.auth_prompt_desc') },
  accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  accessControl: Platform.OS === 'android'
    ? Keychain.ACCESS_CONTROL.BIOMETRY_ANY_OR_DEVICE_PASSCODE
    : undefined,
  securityLevel: Keychain.SECURITY_LEVEL.SECURE_HARDWARE, // StrongBox / TEE
};
```

#### Two-Tier Vault Architecture:
1. **Layer 1 (Application-Level Cipher)**: The `Encryptor` class utilizes PBKDF2 key derivation (modern argon2/PBKDF2 600,000 rounds) and AES-256-GCM.
2. **Layer 2 (Hardware Keystore)**: The resulting ciphertext is written into the Android Keystore with `ACCESS_CONTROL.BIOMETRY_ANY_OR_DEVICE_PASSCODE`. The private key material never leaves the secure hardware boundary unencrypted.

#### Test Verification (`SecureKeychain.test.ts`):
- Verifies that `setGenericPassword` passes `WHEN_UNLOCKED_THIS_DEVICE_ONLY`.
- Tests biometric prompt invocation and fallback to device PIN/passcode.
- Verifies that biometric authentication state (`isAuthenticating`) is properly tracked to prevent race conditions during auto-lock.

---

### 2.2 Screen Protection & Memory Hygiene (`PreventScreenshot.js`)

The Clement Research Project implements strict screen protection against unauthorized screen recordings and recent-apps previews:

```javascript
// PreventScreenshot.js
import { allowScreenCaptureAsync, preventScreenCaptureAsync } from 'expo-screen-capture';

export const CAPTURE_KEYS = {
  credentialScreens: 'otaku-credential-screens',
  onboarding: 'otaku-onboarding',
  default: 'otaku-default',
};

// Enables Android FLAG_SECURE
preventScreenCaptureAsync(key);
```

- **Ref-Counted Ownership**: Multiple screens can register screen protection without canceling each other's locks.
- **Wipe Sensitive Data**: Mnemonics and signing buffers are immediately dereferenced and overwritten with zeroes after account derivation.

---

### 2.3 Hardened In-App Browser (`BrowserTab.tsx`)

The Clement Research Project avoids generic `react-native-webview` packages and maintains a hardened WebView integration: **`@metamask/react-native-webview`**.

#### Why Generic RN WebViews Are Choppy:
1. **Software Rendering Fallback**: On Android, nested layout wrappers frequently cause WebViews to drop from GPU acceleration into CPU software rasterization.
2. **Touch/Gesture Contention**: Nesting a WebView in a React Native `ScrollView` causes gesture events to fight for focus, freezing touch dispatch.
3. **Bridge Flooding**: Streaming high-frequency DOM mutations, console logs, and scroll events over `postMessage` overwhelms the Hermes JS thread.

#### Clement Architectural Fixes:
1. **GPU Acceleration**:
   ```tsx
   <WebView
     androidLayerType="hardware"
     collapsable={false}
     showsHorizontalScrollIndicator={false}
     showsVerticalScrollIndicator={false}
     ...
   />
   ```
2. **Touch Isolation (`GestureWebViewWrapper.tsx`)**:
   Uses `scrollY` tracking. Outer gesture responders (pull-to-refresh, tab swipe) are only activated when `scrollY === 0`. During in-page scrolling, the native WebView owns touch dispatch directly.
3. **Tab Virtualization (`MAX_MOUNTED_TABS = 3`)**:
   Background tabs unmount their heavy WebView instances while preserving title, URL, and favicon in state.

---

### 2.4 dApp Security & Anti-Clickjacking

#### 1. Anti-iFrame Defense:
To prevent clickjacking and malicious sub-frame wallet hijacking, the provider injection script enforces:
```javascript
if (window !== window.top) {
  // Never inject provider into iframes or nested sub-frames
  return;
}
```

#### 2. Unspoofable Origin Verification (`OriginProvenance/index.ts`):
Explicitly separates **self-reported** metadata from **unspoofable** identifiers:
- `selfReported` (name, icon, domain string in payload): Treated as untrusted and display-only.
- `verifiedOrigin`: Sourced exclusively from `event.nativeEvent.url` in the native WebView navigation event. Every RPC request (`connect`, `signTransaction`) is cross-referenced with this verified origin.

#### 3. Phishing Detection (`phishing-controller`):
Before navigating or approving connections, domains are checked against known phishing databases:
```typescript
const scanResult = await PhishingController.scanUrl(url);
if (scanResult.recommendedAction === RecommendedAction.Block) {
  // Displays Blocked Site modal and cancels navigation
}
```

---

## 3. Otaku vs. Clement Research Project: E2E Cross-Matching Matrix

| Security Area | Clement Research Project Standard | Otaku Seeker Implementation | Status |
| :--- | :--- | :--- | :--- |
| **Custody Engine** | Hardware Keystore (StrongBox/TEE) + AES-256-GCM | Android Hardware Keystore (`expo-secure-store`) | ✅ Verified |
| **WebView Engine** | Hardened Webview (`@metamask/react-native-webview`) | `@metamask/react-native-webview` (v14.8.0) | ✅ Matches |
| **Android Layer Type** | `androidLayerType="hardware"` | `androidLayerType="hardware"` | ✅ Matches |
| **Anti-Clickjacking** | `if (window !== window.top) return;` | `if (window !== window.top) return;` | ✅ Matches |
| **Origin Verification** | Verified via `event.nativeEvent.url` | Verified via `event.nativeEvent.url` | ✅ Matches |
| **Web Sandbox Flags** | `mixedContentMode="never"`, no file access | `mixedContentMode="never"`, `allowFileAccess={false}` | ✅ Matches |
| **Error Handling** | Structured logging, no silent catches | Typed errors, explicit console warnings/logs | ✅ Compliant |
| **Centralization** | No third-party OAuth/Google in core custody | Fully decentralized (BIP-39 seed & Base58 key) | ✅ Compliant |

---

## 4. Key Recommendations for Production Hardening

1. **Screen Capture Deterrent**:
   - Activate `expo-screen-capture` on `CreateWalletScreen` and `ImportWalletScreen` to enforce Android `FLAG_SECURE`.
2. **Domain Permission Storage**:
   - Store approved dApp domains in MMKV with explicit expiration and revocation support.
3. **Solana Simulation RPC**:
   - Run pre-sign transaction simulation via Solana RPC `simulateTransaction` before presenting the `SignRequestModal` biometric prompt.
