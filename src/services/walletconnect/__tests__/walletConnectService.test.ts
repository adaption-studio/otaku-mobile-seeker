import { EventEmitter } from 'events';

import { afterEach, beforeEach, describe, expect, it } from 'bun:test';

import { ed25519 } from '@noble/curves/ed25519.js';
import type { AuthTypes, PendingRequestTypes, SessionTypes } from '@walletconnect/types';
import { formatMessage } from '@walletconnect/utils';
import bs58 from 'bs58';

import { setNativeVaultSecurityForTests } from '@/services/security/nativeVaultSecurity';
import { dappRequestStore, type DappRequest } from '@/shared/dapp/dappRequestStore';

import {
  clearAllOriginProvenance,
  getOriginProvenance,
  stampOriginProvenance,
} from '../originProvenance';
import {
  SOLANA_MAINNET_CAIP2,
  extractWalletConnectUri,
  setExternalUrlOpenerForTests,
  setWalletConnectRuntimeDepsForTests,
  walletConnectService,
  type WalletKitLike,
} from '../walletConnectService';
import {
  KeyValueStorage,
  setWcCipherBackendForTests,
  setWcMasterKeyStoreForTests,
} from '../wcSecureStorage';

const TEST_PRIVKEY = new Uint8Array(32).fill(11);

const TEST_PUBKEY_BYTES = ed25519.getPublicKey(TEST_PRIVKEY);

const TEST_PUBKEY = bs58.encode(TEST_PUBKEY_BYTES);

const SAMPLE_WC_V2_URI =
  'wc:7f6e504bfad60b485450578e05678ed3e8e8c4751d3c6160be17160d63ec90f9@2?relay-protocol=irn&symKey=587d5484ce2a2a6ee3ba1962fdd7e8588e06200c46823bd18fbd67def96ad303';

type FakeRpcResponsePayload = {
  id: number;
  jsonrpc: string;
  result?: { signature?: string; transaction?: string; transactions?: string[] } | Array<{ pubkey: string }>;
  error?: { code: number; message: string };
};

class FakeWalletKit extends EventEmitter implements WalletKitLike {
  pairedUris: string[] = [];

  approvedProposals: Array<{ id: number; namespaces: SessionTypes.Namespaces }> = [];

  rejectedProposals: number[] = [];

  approvedAuths: Array<{ id: number; auths: AuthTypes.Cacao[] }> = [];

  rejectedAuths: number[] = [];

  responses: Array<{ topic: string; response: FakeRpcResponsePayload }> = [];

  disconnectedTopics: string[] = [];

  activeSessions: Record<string, SessionTypes.Struct> = {};

  pendingRequests: PendingRequestTypes.Struct[] = [];

  async pair({ uri }: { uri: string }): Promise<void> {
    this.pairedUris.push(uri);
  }

  async approveSession(params: { id: number; namespaces: SessionTypes.Namespaces }): Promise<SessionTypes.Struct> {
    this.approvedProposals.push(params);

    const session: SessionTypes.Struct = {
      topic: 'session-topic-jup',
      pairingTopic: '7f6e504bfad60b485450578e05678ed3e8e8c4751d3c6160be17160d63ec90f9',
      relay: { protocol: 'irn' },
      expiry: Math.floor(Date.now() / 1000) + 86_400,
      acknowledged: true,
      controller: 'self-pub',
      namespaces: params.namespaces,
      requiredNamespaces: {},
      optionalNamespaces: {},
      self: {
        publicKey: 'self-pub',
        metadata: {
          name: 'Otaku Wallet',
          description: 'Otaku Wallet',
          url: 'https://otakufinance.trade',
          icons: [],
        },
      },
      peer: {
        publicKey: 'peer-pub',
        metadata: {
          name: 'Jupiter',
          description: 'Jupiter Aggregator',
          url: 'https://jup.ag',
          icons: ['https://jup.ag/favicon.ico'],
          redirect: { native: 'jupiter://callback' },
        },
      },
    };

    this.activeSessions[session.topic] = session;

    return session;
  }

  async rejectSession(params: { id: number }) {
    this.rejectedProposals.push(params.id);
  }

  formatAuthMessage(params: { request: AuthTypes.FormatMessageParams; iss: string }): string {
    return formatMessage(params.request, params.iss);
  }

  async approveSessionAuthenticate(params: { id: number; auths: AuthTypes.Cacao[] }) {
    this.approvedAuths.push(params);

    const session: SessionTypes.Struct = {
      topic: 'session-auth-topic-1',
      pairingTopic: 'auth-pairing-topic-1',
      relay: { protocol: 'irn' },
      expiry: Math.floor(Date.now() / 1000) + 86_400,
      acknowledged: true,
      controller: 'self-pub',
      namespaces: {
        solana: {
          chains: [SOLANA_MAINNET_CAIP2],
          methods: ['solana_signMessage', 'solana_signTransaction'],
          events: ['accountsChanged'],
          accounts: [`${SOLANA_MAINNET_CAIP2}:${TEST_PUBKEY}`],
        },
      },
      requiredNamespaces: {},
      optionalNamespaces: {},
      self: {
        publicKey: 'self-pub',
        metadata: {
          name: 'Otaku Wallet',
          description: 'Otaku Wallet',
          url: 'https://otakufinance.trade',
          icons: [],
        },
      },
      peer: {
        publicKey: 'peer-pub',
        metadata: {
          name: 'Tensor',
          description: 'Tensor NFT',
          url: 'https://tensor.trade',
          icons: [],
          redirect: { universal: 'https://tensor.trade/connected' },
        },
      },
    };

    this.activeSessions[session.topic] = session;

    return { session };
  }

  async rejectSessionAuthenticate(params: { id: number }) {
    this.rejectedAuths.push(params.id);
  }

  async respondSessionRequest(params: {
    topic: string;
    response: FakeRpcResponsePayload;
  }) {
    this.responses.push(params);
  }

  async disconnectSession(params: { topic: string }) {
    this.disconnectedTopics.push(params.topic);
    delete this.activeSessions[params.topic];
  }

  getActiveSessions() {
    return this.activeSessions;
  }

  getPendingSessionRequests() {
    return this.pendingRequests;
  }
}

describe('WalletConnect v2 + Hardware-Sealed Storage + CAIP-122 SIWS E2E', () => {
  let fakeKit: FakeWalletKit;
  let vaultLocked = false;
  let redirectedUrls: string[];
  const cipherMap = new Map<string, string>();
  const masterKeyMap = new Map<string, string>();

  beforeEach(() => {
    vaultLocked = false;
    redirectedUrls = [];
    cipherMap.clear();
    masterKeyMap.clear();
    clearAllOriginProvenance();

    setWcCipherBackendForTests({
      getString: (k) => cipherMap.get(k),
      set: (k, v) => {
        cipherMap.set(k, v);
      },
      remove: (k) => {
        cipherMap.delete(k);
      },
      getAllKeys: () => Array.from(cipherMap.keys()),
      clearAll: () => {
        cipherMap.clear();
      },
    });

    setWcMasterKeyStoreForTests({
      getItemAsync: async (k) => masterKeyMap.get(k) ?? null,
      setItemAsync: async (k, v) => {
        masterKeyMap.set(k, v);
      },
      deleteItemAsync: async (k) => {
        masterKeyMap.delete(k);
      },
    });

    setWalletConnectRuntimeDepsForTests({
      isVaultLocked: () => vaultLocked,
      getActiveAddress: () => TEST_PUBKEY,
    });

    setExternalUrlOpenerForTests(async (url) => {
      redirectedUrls.push(url);
    });

    fakeKit = new FakeWalletKit();
    walletConnectService.setWalletKitForTests(fakeKit);
  });

  afterEach(() => {
    walletConnectService.setWalletKitForTests(null);
    setWalletConnectRuntimeDepsForTests(null);
    setExternalUrlOpenerForTests(null);
    setWcCipherBackendForTests(null);
    setWcMasterKeyStoreForTests(null);
    setNativeVaultSecurityForTests(null);
  });

  it('encrypts WalletConnect symmetric keys with StrongBox-sealed AES-256-GCM, caches unlocked reads, wipes on lock, and refuses downgrades', async () => {
    let hardwareOpenCalls = 0;

    setNativeVaultSecurityForTests({
      derivePbkdf2Sha512Hex: async () => '00'.repeat(32),
      hardwareSeal: async (pt) => `hw1:iv:${btoa(pt)}`,
      hardwareOpen: async (sealed) => {
        hardwareOpenCalls += 1;

        return atob(sealed.split(':')[2] ?? '');
      },
      biometricSeal: async (pt) => `bio1:k:${btoa(pt)}`,
      biometricOpen: async (sealed) => atob(sealed.split(':')[2] ?? ''),
      clearBiometricKey: async () => true,
      getPinLockoutRemainingMs: async () => 0,
      recordPinFailure: async () => ({ failedAttempts: 0, lockoutMs: 0 }),
      resetPinFailures: async () => true,
      setWindowSecure: async () => true,
    });

    const storage = new KeyValueStorage();
    const sensitiveSymKey = 'super-secret-wc2-x25519-symkey-deadbeef9999';

    await storage.setItem('wc@2:crypto:keychain', { topic1: sensitiveSymKey });

    const masterSlot = masterKeyMap.get('otaku.wc2.storage.key.v1') ?? '';
    expect(masterSlot.startsWith('hw1:')).toBe(true);

    const rawCipherBlob = cipherMap.get('wc@2:crypto:keychain') ?? '';
    expect(rawCipherBlob.startsWith('wc1:')).toBe(true);
    expect(rawCipherBlob).not.toContain(sensitiveSymKey);

    const restored1 = await storage.getItem<{ topic1: string }>('wc@2:crypto:keychain');
    const restored2 = await storage.getItem<{ topic1: string }>('wc@2:crypto:keychain');
    expect(restored1?.topic1).toBe(sensitiveSymKey);
    expect(restored2?.topic1).toBe(sensitiveSymKey);
    // Cached while unlocked -> zero StrongBox IPC calls after initial generation
    expect(hardwareOpenCalls).toBe(0);

    // Wiping cache on lock forces fresh StrongBox hardwareOpen on next unlock read
    storage.wipeMemoryCache();
    const restoredAfterLock = await storage.getItem<{ topic1: string }>('wc@2:crypto:keychain');
    expect(restoredAfterLock?.topic1).toBe(sensitiveSymKey);
    expect(hardwareOpenCalls).toBe(1);

    // Downgrade attack: replace `hw1:` master key with unsealed raw hex on hardware-backed device
    masterKeyMap.set('otaku.wc2.storage.key.v1', 'aa'.repeat(32));
    await expect(storage.getItem('wc@2:crypto:keychain')).rejects.toThrow(
      'Refusing unsealed WalletConnect storage key'
    );

    await storage.clearAll();
    expect(cipherMap.size).toBe(0);
    expect(masterKeyMap.size).toBe(0);
  });

  it('isolates OriginProvenance by cryptographic connectionId rather than self-reported dApp URL', () => {
    stampOriginProvenance({
      connectionId: 'topic-real-jup',
      selfReported: { url: 'https://jup.ag', name: 'Jupiter' },
      verify: { validation: 'VALID', verifiedOrigin: 'https://jup.ag', isScam: false },
    });

    stampOriginProvenance({
      connectionId: 'topic-attacker-spoof',
      selfReported: { url: 'https://jup.ag', name: 'Jupiter' },
      verify: { validation: 'INVALID', verifiedOrigin: 'https://evil.xyz', isScam: true },
    });

    expect(getOriginProvenance('topic-real-jup')?.verify.isScam).toBe(false);
    expect(getOriginProvenance('topic-attacker-spoof')?.verify.isScam).toBe(true);
    expect(getOriginProvenance('topic-real-jup')?.isLocallyVerified).toBe(false);
  });

  it('parses wc:, wc://, and otakufinance://wc deep links, deduplicates 5s bursts, and queues while vault is locked', async () => {
    expect(extractWalletConnectUri(SAMPLE_WC_V2_URI)?.wcUri).toBe(SAMPLE_WC_V2_URI);
    expect(
      extractWalletConnectUri(
        `otakufinance://wc?uri=${encodeURIComponent(SAMPLE_WC_V2_URI)}&redirect=jupiter%3A%2F%2Fdone`
      )
    ).toEqual({
      wcUri: SAMPLE_WC_V2_URI,
      redirectUrl: 'jupiter://done',
      sessionTopic: undefined,
    });

    // Rejects legacy v1 URIs
    const v1Outcome = await walletConnectService.pairFromUrlOrUri(
      'wc:00e46b69-d0cc-4b3e-b6a2-cee442f97188@1?bridge=https%3A%2F%2Fbridge.walletconnect.org&key=91303dedf64285cbbaf9120f6e9d160a5c8aa3deb67017a3874cd272323f48ae'
    );

    expect(v1Outcome.paired).toBe(false);

    // Queues when vault is cold-locked, then pairs immediately upon unlock
    vaultLocked = true;
    const queued = await walletConnectService.pairFromUrlOrUri(SAMPLE_WC_V2_URI, 'deeplink');
    expect(queued.paired).toBe(true);
    expect(fakeKit.pairedUris).toHaveLength(0);

    vaultLocked = false;
    await walletConnectService.notifyVaultUnlocked();
    expect(fakeKit.pairedUris).toEqual([SAMPLE_WC_V2_URI]);

    // Immediate duplicate deep link for same topic is deduplicated
    await walletConnectService.pairFromUrlOrUri(SAMPLE_WC_V2_URI, 'deeplink');
    expect(fakeKit.pairedUris).toHaveLength(1);
  });

  it('auto-rejects scam session_proposal without prompting user and approves valid Solana session + SIWS solana_signMessage', async () => {
    const inboundRequests: DappRequest[] = [];

    const unsubscribe = dappRequestStore.subscribeInboundRequests((req) => {
      inboundRequests.push(req);

      if (req.method === 'connect') {
        dappRequestStore.resolve(req.id, 'connect', { publicKey: TEST_PUBKEY });

        return;
      }

      if (req.method === 'signMessage') {
        const msgArr = req.params.message;

        const msgBytes = Array.isArray(msgArr)
          ? Uint8Array.from(msgArr)
          : new TextEncoder().encode(msgArr ?? '');

        const sig = ed25519.sign(msgBytes, TEST_PRIVKEY);
        dappRequestStore.resolve(req.id, 'signMessage', {
          signature: bs58.encode(sig),
          publicKey: TEST_PUBKEY,
        });
      }
    });

    try {
      // 1. Scam proposal -> rejected automatically before modal even opens
      fakeKit.emit('session_proposal', {
        id: 101,
        params: {
          id: 101,
          pairingTopic: 'scam-topic',
          proposer: {
            publicKey: 'scam-pk',
            metadata: {
              name: 'Fake Jupiter',
              description: 'Claim drop',
              url: 'https://jup-scam.xyz',
              icons: [],
            },
          },
          requiredNamespaces: {
            solana: {
              chains: [SOLANA_MAINNET_CAIP2],
              methods: ['solana_signMessage'],
              events: [],
            },
          },
          optionalNamespaces: {},
        },
        verifyContext: {
          verified: {
            origin: 'https://jup-scam.xyz',
            validation: 'INVALID',
            verifyUrl: 'https://verify.walletconnect.org',
            isScam: true,
          },
        },
      });

      await new Promise((r) => setTimeout(r, 30));
      expect(fakeKit.rejectedProposals).toContain(101);
      expect(inboundRequests).toHaveLength(0);

      // 2. Pair via deeplink, approve valid Jupiter session while a SIWS solana_signMessage is queued
      await walletConnectService.pairFromUrlOrUri(
        `otakufinance://wc?uri=${encodeURIComponent(SAMPLE_WC_V2_URI)}&redirect=${encodeURIComponent('https://jup.ag/auth-callback')}`,
        'deeplink'
      );

      // Simulate queued SIWS login request on the session so redirect holds until signature completes
      // SAFETY: Minimal `PendingRequestTypes.Struct` fixture for redirect-hold verification.
      fakeKit.pendingRequests = [{ id: 202, topic: 'session-topic-jup' } as PendingRequestTypes.Struct];

      fakeKit.emit('session_proposal', {
        id: 201,
        params: {
          id: 201,
          pairingTopic: '7f6e504bfad60b485450578e05678ed3e8e8c4751d3c6160be17160d63ec90f9',
          proposer: {
            publicKey: 'jup-pk',
            metadata: {
              name: 'Jupiter',
              description: 'Jupiter Exchange',
              url: 'https://jup.ag',
              icons: ['https://jup.ag/favicon.ico'],
            },
          },
          requiredNamespaces: {
            solana: {
              chains: [SOLANA_MAINNET_CAIP2],
              methods: ['solana_signMessage', 'solana_signTransaction'],
              events: ['accountsChanged'],
            },
          },
          optionalNamespaces: {},
        },
        verifyContext: {
          verified: {
            origin: 'https://jup.ag',
            validation: 'VALID',
            verifyUrl: 'https://verify.walletconnect.org',
            isScam: false,
          },
        },
      });

      await new Promise((r) => setTimeout(r, 40));
      expect(fakeKit.approvedProposals).toHaveLength(1);
      // Redirect held because `solana_signMessage` (id 202) is pending!
      expect(redirectedUrls).toHaveLength(0);

      // Now deliver the SIWS `solana_signMessage` request
      fakeKit.pendingRequests = [];
      const siwsLoginMessage = `jup.ag wants you to sign in with your Solana account:\n${TEST_PUBKEY}\n\nSign in to Jupiter\n\nURI: https://jup.ag\nVersion: 1\nNonce: jup998877\nIssued At: 2026-12-12T10:00:00.000Z`;
      const siwsBytes = new TextEncoder().encode(siwsLoginMessage);

      fakeKit.emit('session_request', {
        id: 202,
        topic: 'session-topic-jup',
        params: {
          chainId: SOLANA_MAINNET_CAIP2,
          request: {
            method: 'solana_signMessage',
            params: {
              pubkey: TEST_PUBKEY,
              message: bs58.encode(siwsBytes),
            },
          },
        },
        verifyContext: {
          verified: {
            origin: 'https://jup.ag',
            validation: 'VALID',
            verifyUrl: 'https://verify.walletconnect.org',
            isScam: false,
          },
        },
      });

      await new Promise((r) => setTimeout(r, 40));
      expect(fakeKit.responses).toHaveLength(1);
      // SAFETY: First JSON-RPC response is `solana_signMessage` returning `{ signature }`.
      const rpcResult = fakeKit.responses[0]?.response.result as { signature: string };
      expect(
        ed25519.verify(bs58.decode(rpcResult.signature), siwsBytes, TEST_PUBKEY_BYTES)
      ).toBe(true);
      expect(redirectedUrls).toEqual(['https://jup.ag/auth-callback']);

      // Rejects unauthorized chain (4902)
      fakeKit.emit('session_request', {
        id: 203,
        topic: 'session-topic-jup',
        params: {
          chainId: 'eip155:1',
          request: {
            method: 'solana_getAccounts',
            params: {},
          },
        },
      });

      await new Promise((r) => setTimeout(r, 20));
      expect(fakeKit.responses[1]?.response.error?.code).toBe(4902);
    } finally {
      unsubscribe();
    }
  });

  it('completes One-Click CAIP-122 SIWS session_authenticate and emits cryptographically valid CACAO proof', async () => {
    const unsubscribe = dappRequestStore.subscribeInboundRequests((req) => {
      if (req.method === 'wcSessionAuthenticate') {
        const msgText = String(req.params.message ?? '');
        const msgBytes = new TextEncoder().encode(msgText);
        const sig = ed25519.sign(msgBytes, TEST_PRIVKEY);
        dappRequestStore.resolve(req.id, 'wcSessionAuthenticate', {
          signature: bs58.encode(sig),
          publicKey: TEST_PUBKEY,
        });
      }
    });

    try {
      fakeKit.emit('session_authenticate', {
        id: 301,
        topic: 'auth-pairing-topic-1',
        params: {
          requester: {
            publicKey: 'tensor-pk',
            metadata: {
              name: 'Tensor',
              description: 'Tensor Trade',
              url: 'https://tensor.trade',
              icons: [],
              redirect: { universal: 'https://tensor.trade/connected' },
            },
          },
          authPayload: {
            type: 'caip122',
            chains: [SOLANA_MAINNET_CAIP2],
            domain: 'tensor.trade',
            aud: 'https://tensor.trade/login',
            version: '1',
            nonce: 'tensorNonce777',
            iat: '2026-12-12T10:00:00.000Z',
            statement: 'One-click Sign In With Otaku on Tensor',
            resources: [],
          },
          expiryTimestamp: Math.floor(Date.now() / 1000) + 300,
        },
        verifyContext: {
          verified: {
            origin: 'https://tensor.trade',
            validation: 'VALID',
            verifyUrl: 'https://verify.walletconnect.org',
            isScam: false,
          },
        },
      });

      await new Promise((r) => setTimeout(r, 40));
      expect(fakeKit.approvedAuths).toHaveLength(1);

      const cacao = fakeKit.approvedAuths[0]!.auths[0]!;
      expect(cacao.h.t).toBe('caip122');
      expect(cacao.p.iss).toBe(`did:pkh:${SOLANA_MAINNET_CAIP2}:${TEST_PUBKEY}`);
      expect(cacao.p.domain).toBe('tensor.trade');
      expect(String(cacao.s.t)).toBe('caip122');

      const expectedText = formatMessage(cacao.p, cacao.p.iss);
      expect(
        ed25519.verify(
          bs58.decode(cacao.s.s),
          new TextEncoder().encode(expectedText),
          TEST_PUBKEY_BYTES
        )
      ).toBe(true);
    } finally {
      unsubscribe();
    }
  });

  it('surfaces user-visible error notifications on scam blocks and relay proposal_expire events (zero silent failures)', async () => {
    const surfacedErrors: Array<{ title: string; message: string }> = [];

    const unsubErrors = walletConnectService.subscribeErrors((title, message) => {
      surfacedErrors.push({ title, message });
    });

    const pendingModals: DappRequest[] = [];

    const unsubInbound = dappRequestStore.subscribeInboundRequests((req) => {
      pendingModals.push(req);
    });

    try {
      // 1. Scam block emits user-facing toast alert
      fakeKit.emit('session_proposal', {
        id: 501,
        params: {
          id: 501,
          pairingTopic: 'scam-501',
          proposer: {
            publicKey: 'pk',
            metadata: {
              name: 'Drainer',
              description: 'Drainer',
              url: 'https://drainer-solana.xyz',
              icons: [],
            },
          },
          requiredNamespaces: {},
          optionalNamespaces: {},
        },
        verifyContext: {
          verified: {
            origin: 'https://drainer-solana.xyz',
            validation: 'INVALID',
            verifyUrl: 'https://verify.walletconnect.org',
            isScam: true,
          },
        },
      });

      await new Promise((r) => setTimeout(r, 30));
      expect(surfacedErrors.some((e) => e.title === 'Phishing Site Blocked')).toBe(true);

      // 2. Relay `proposal_expire` cancels open approval prompt and notifies user
      fakeKit.emit('session_proposal', {
        id: 502,
        params: {
          id: 502,
          pairingTopic: 'valid-502',
          proposer: {
            publicKey: 'pk',
            metadata: {
              name: 'Magic Eden',
              description: 'Magic Eden',
              url: 'https://magiceden.io',
              icons: [],
            },
          },
          requiredNamespaces: {
            solana: {
              chains: [SOLANA_MAINNET_CAIP2],
              methods: ['solana_signMessage'],
              events: [],
            },
          },
          optionalNamespaces: {},
        },
      });

      await new Promise((r) => setTimeout(r, 30));
      expect(pendingModals).toHaveLength(1);
      expect(dappRequestStore.get(pendingModals[0]!.id)).not.toBeNull();

      fakeKit.emit('proposal_expire', { id: 502 });
      await new Promise((r) => setTimeout(r, 30));

      expect(dappRequestStore.get(pendingModals[0]!.id)).toBeNull();
      expect(surfacedErrors.some((e) => e.title === 'Request Expired')).toBe(true);
    } finally {
      unsubErrors();
      unsubInbound();
    }
  });
});
