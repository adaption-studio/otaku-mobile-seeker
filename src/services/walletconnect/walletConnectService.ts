import { WalletKit, type IWalletKit, type WalletKitTypes } from '@reown/walletkit';
import { Core } from '@walletconnect/core';
import type { AuthTypes, SessionTypes, Verify } from '@walletconnect/types';
import {
  buildApprovedNamespaces,
  buildAuthObject,
  getSdkError,
  parseUri,
  populateAuthPayload,
} from '@walletconnect/utils';
import bs58 from 'bs58';

import { Env } from '@/config/environment';
import { nativeVaultSecurity } from '@/services/security/nativeVaultSecurity';
import type { VerifyValidationStatus } from '@/services/siws';
import {
  dappRequestStore,
  type DappConnectResult,
  type DappRequestMethod,
  type DappSignMessageResult,
  type DappSignTransactionResult,
  type DappVerifyInfo,
} from '@/shared/dapp/dappRequestStore';

import {
  clearAllOriginProvenance,
  getOriginProvenance,
  removeOriginProvenance,
  stampOriginProvenance,
  type OriginProvenance,
} from './originProvenance';
import { wcSecureStorage } from './wcSecureStorage';

export const SOLANA_MAINNET_CAIP2 = 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp';

export const SOLANA_DEVNET_CAIP2 = 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1';

export const SOLANA_TESTNET_CAIP2 = 'solana:4uhcVJyU9pJkvQyS88uRDiswHXSCkY3z';

export const SUPPORTED_SOLANA_CHAINS = [
  SOLANA_MAINNET_CAIP2,
  SOLANA_DEVNET_CAIP2,
  SOLANA_TESTNET_CAIP2,
] as const;

export const SUPPORTED_SOLANA_METHODS = [
  'solana_signMessage',
  'solana_signTransaction',
  'solana_signAllTransactions',
  'solana_signAndSendTransaction',
  'solana_getAccounts',
  'solana_requestAccounts',
] as const;

export const SUPPORTED_SOLANA_EVENTS = ['accountsChanged', 'chainChanged'] as const;

const PROPOSAL_LOCK_TIMEOUT_MS = 60_000;

const SEEN_TOPIC_TTL_MS = 5_000;

const SESSION_RESTORE_STAGGER_MS = 200;

const MAX_ACTIVE_SESSIONS = 25;

const MAX_HANDLED_EVENT_IDS = 512;

const MAX_DEEPLINK_CONTEXTS = 64;

const MAX_PENDING_UNLOCK_QUEUE = 16;

const USER_REJECTED_JSONRPC_CODE = 5000;

const UNAUTHORIZED_CHAIN_JSONRPC_CODE = 4902;

const USER_REJECTED_MESSAGE_FRAGMENT = 'rejected';

const USER_DISMISSED_MESSAGE_FRAGMENT = 'dismissed';

const BLOCKED_URI_PREFIXES = [
  'otakufinance:',
  'wc:',
  'javascript:',
  'data:',
  'file:',
  'blob:',
  'vbscript:',
] as const;

const OTAKU_WC_METADATA: WalletKitTypes.Metadata = {
  name: 'Otaku Wallet',
  description: 'High-security non-custodial Solana Seeker wallet',
  url: 'https://otakufinance.trade',
  icons: ['https://otakufinance.trade/icon.png'],
  redirect: {
    native: 'otakufinance://wc',
  },
};

export type WcPairingSource = 'deeplink' | 'qr' | 'paste';

export type WalletKitLike = Pick<
  IWalletKit,
  | 'on'
  | 'off'
  | 'pair'
  | 'approveSession'
  | 'rejectSession'
  | 'formatAuthMessage'
  | 'approveSessionAuthenticate'
  | 'rejectSessionAuthenticate'
  | 'respondSessionRequest'
  | 'disconnectSession'
  | 'getActiveSessions'
  | 'getPendingSessionRequests'
>;

export type ActiveWcSessionSummary = {
  topic: string;
  pairingTopic: string;
  name: string;
  url: string;
  hostname: string;
  icon?: string;
  chains: string[];
  expiry: number;
  verifyValidation: VerifyValidationStatus;
  isScam: boolean;
};

export type ExtractedWcUri = {
  wcUri: string;
  redirectUrl?: string;
  sessionTopic?: string;
};

type DeeplinkSessionContext = {
  source: WcPairingSource;
  redirectUrl?: string;
};

type WcSessionListener = () => void;

type WcErrorListener = (title: string, message: string) => void;

type ExternalUrlOpener = (url: string) => Promise<void>;

export type WalletConnectRuntimeDeps = {
  isVaultLocked: () => boolean;
  getActiveAddress: () => string | null;
};

let externalUrlOpenerOverride: ExternalUrlOpener | null = null;

let runtimeDepsOverride: WalletConnectRuntimeDeps | null = null;

export function setExternalUrlOpenerForTests(opener: ExternalUrlOpener | null): void {
  externalUrlOpenerOverride = opener;
}

export function setWalletConnectRuntimeDepsForTests(
  override: WalletConnectRuntimeDeps | null
): void {
  runtimeDepsOverride = override;
}

async function resolveRuntimeDeps(): Promise<WalletConnectRuntimeDeps> {
  if (runtimeDepsOverride !== null) {
    return runtimeDepsOverride;
  }

  const [{ vaultService }, { walletAccountService }] = await Promise.all([
    import('@/services/vault'),
    import('@/services/wallet/walletAccountService'),
  ]);

  return {
    isVaultLocked: () => !walletAccountService.isSeekerConnectMode() && vaultService.isLocked(),
    getActiveAddress: () => walletAccountService.getActiveAddress(),
  };
}

function collectChainsFromAccounts(accounts: readonly string[] | undefined): string[] {
  if (!accounts) {
    return [];
  }

  const seen = new Set<string>();

  for (const acc of accounts) {
    const parts = acc.split(':');

    if (parts.length >= 2 && parts[0] && parts[1]) {
      seen.add(`${parts[0]}:${parts[1]}`);
    }
  }

  return Array.from(seen);
}

function addBoundedId(set: Set<number>, id: number, maxEntries = MAX_HANDLED_EVENT_IDS): void {
  if (set.size >= maxEntries) {
    const oldest = set.values().next().value;

    if (oldest !== undefined) {
      set.delete(oldest);
    }
  }

  set.add(id);
}

function setBoundedMapEntry<K, V>(map: Map<K, V>, key: K, value: V, maxEntries: number): void {
  if (!map.has(key) && map.size >= maxEntries) {
    const oldestKey = map.keys().next().value;

    if (oldestKey !== undefined) {
      map.delete(oldestKey);
    }
  }

  map.set(key, value);
}

function isUserIntentRejectionMessage(message: string): boolean {
  const lower = message.toLowerCase();

  return (
    lower.includes(USER_REJECTED_MESSAGE_FRAGMENT) ||
    lower.includes(USER_DISMISSED_MESSAGE_FRAGMENT)
  );
}

async function openExternalRedirectUrl(url: string): Promise<void> {
  if (externalUrlOpenerOverride !== null) {
    await externalUrlOpenerOverride(url);

    return;
  }

  const expoLinking = await import('expo-linking');
  await expoLinking.openURL(url);
}

type SolanaRpcParams = {
  pubkey?: string;
  message?: string;
  transaction?: string;
  transactions?: string[];
  sendOptions?: {
    skipPreflight?: boolean;
    maxRetries?: number;
  };
};

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isBlockedInternalOrUnsafeUrl(rawUrl: string): boolean {
  const lower = rawUrl.trim().toLowerCase();

  return BLOCKED_URI_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

function parseHttpOrHttpsUrl(rawUrl: string): URL | null {
  const trimmed = rawUrl.trim();

  if (!trimmed || !trimmed.includes('://') || isBlockedInternalOrUnsafeUrl(trimmed)) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();

    if (protocol !== 'https:' && protocol !== 'http:') {
      return null;
    }

    return parsed;
  } catch (err: unknown) {
    console.warn(
      '[WalletConnectService] Rejected malformed dApp HTTP(S) URL:',
      err instanceof Error ? err.message : String(err)
    );

    return null;
  }
}

function isSafeExternalRedirectUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();

  if (!trimmed || !trimmed.includes(':') || isBlockedInternalOrUnsafeUrl(trimmed)) {
    return false;
  }

  try {
    const parsed = new URL(trimmed);

    return parsed.protocol.length > 1;
  } catch (err: unknown) {
    console.warn(
      '[WalletConnectService] Blocked malformed external redirect URL:',
      err instanceof Error ? err.message : String(err)
    );

    return false;
  }
}

type VerifyDetails = OriginProvenance['verify'];

function extractVerifyDetails(verifyContext?: Verify.Context): VerifyDetails {
  const verified = verifyContext?.verified;

  if (!verified) {
    return {
      validation: 'UNKNOWN',
      isScam: false,
    };
  }

  const validation: VerifyValidationStatus =
    verified.validation === 'VALID' || verified.validation === 'INVALID'
      ? verified.validation
      : 'UNKNOWN';

  return {
    validation,
    verifiedOrigin: verified.origin || undefined,
    isScam: verified.isScam === true,
  };
}

/**
 * Extracts a `wc:` v2 pairing or wake-up URI from raw QR codes, `wc://` links,
 * `otakufinance://wc?uri=...` deep links, or universal links.
 */
export function extractWalletConnectUri(rawInput: string): ExtractedWcUri | null {
  const trimmed = rawInput.trim();

  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith('wc://')) {
    return { wcUri: `wc:${trimmed.slice('wc://'.length)}` };
  }

  if (trimmed.startsWith('wc:')) {
    return { wcUri: trimmed };
  }

  if (!trimmed.includes('://')) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    const uriParam = parsed.searchParams.get('uri');
    const redirectParam = parsed.searchParams.get('redirect') ?? undefined;
    const sessionTopic = parsed.searchParams.get('sessionTopic') ?? undefined;

    if (uriParam) {
      const decoded = decodeURIComponent(uriParam).trim();

      const normalized = decoded.startsWith('wc://')
        ? `wc:${decoded.slice('wc://'.length)}`
        : decoded;

      if (normalized.startsWith('wc:')) {
        return {
          wcUri: normalized,
          redirectUrl: redirectParam,
          sessionTopic,
        };
      }
    }

    if (sessionTopic) {
      return {
        wcUri: '',
        redirectUrl: redirectParam,
        sessionTopic,
      };
    }
  } catch (err: unknown) {
    console.warn(
      '[WalletConnectService] Failed to parse deep-link wrapper URI:',
      err instanceof Error ? err.message : String(err)
    );

    return null;
  }

  return null;
}

class WalletConnectService {
  private walletKit: WalletKitLike | null = null;

  private initPromise: Promise<WalletKitLike | null> | null = null;

  private proposalLock: Promise<void> = Promise.resolve();

  private readonly seenTopics = new Set<string>();

  private readonly seenTopicTimers = new Map<string, ReturnType<typeof setTimeout>>();

  private readonly handledProposalIds = new Set<number>();

  private readonly handledAuthIds = new Set<number>();

  private readonly deeplinkSessions = new Map<string, DeeplinkSessionContext>();

  private readonly activeStoreRequestsByWcId = new Map<
    number,
    { storeRequestId: number; method: DappRequestMethod }
  >();

  private readonly listeners = new Set<WcSessionListener>();

  private readonly errorListeners = new Set<WcErrorListener>();

  private readonly pendingUnlockedQueue: Array<() => Promise<void>> = [];

  private walletKitOverrideForTests: WalletKitLike | null = null;

  isConfigured(): boolean {
    return this.walletKitOverrideForTests !== null || Env.walletConnectProjectId.trim().length > 0;
  }

  setWalletKitForTests(kit: WalletKitLike | null): void {
    this.detachEvents(this.walletKit);
    this.walletKitOverrideForTests = kit;
    this.walletKit = kit;
    this.initPromise = kit ? Promise.resolve(kit) : null;
    this.seenTopics.clear();
    this.handledProposalIds.clear();
    this.handledAuthIds.clear();
    this.deeplinkSessions.clear();
    this.activeStoreRequestsByWcId.clear();
    this.pendingUnlockedQueue.length = 0;

    if (kit) {
      this.attachEvents(kit);
    }

    this.notifyListeners();
  }

  subscribe(listener: WcSessionListener): () => void {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  subscribeErrors(listener: WcErrorListener): () => void {
    this.errorListeners.add(listener);

    return () => {
      this.errorListeners.delete(listener);
    };
  }

  async init(): Promise<WalletKitLike | null> {
    if (this.walletKit !== null) {
      return this.walletKit;
    }

    if (!this.isConfigured()) {
      return null;
    }

    if (this.initPromise !== null) {
      return this.initPromise;
    }

    this.initPromise = this.performInit();

    return this.initPromise;
  }

  async notifyVaultUnlocked(): Promise<void> {
    const deps = await resolveRuntimeDeps();

    if (deps.isVaultLocked()) {
      return;
    }

    while (this.pendingUnlockedQueue.length > 0 && !deps.isVaultLocked()) {
      const nextTask = this.pendingUnlockedQueue.shift();

      if (nextTask) {
        try {
          await nextTask();
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          console.error('[WalletConnectService] Deferred post-unlock task failed:', message);
          this.emitError('WalletConnect Error', message);
        }
      }
    }
  }

  getActiveSessionSummaries(): ActiveWcSessionSummary[] {
    if (!this.walletKit) {
      return [];
    }

    const active = Object.values(this.walletKit.getActiveSessions() ?? {});

    return active.map((session) => {
      const provenance = getOriginProvenance(session.topic) ?? getOriginProvenance(session.pairingTopic);
      const url = session.peer.metadata.url ?? '';
      const parsed = parseHttpOrHttpsUrl(url);
      const solanaNs = session.namespaces?.solana;

      const chains = solanaNs?.chains ?? collectChainsFromAccounts(solanaNs?.accounts);

      return {
        topic: session.topic,
        pairingTopic: session.pairingTopic,
        name: session.peer.metadata.name || parsed?.hostname || 'Connected dApp',
        url,
        hostname: parsed?.host ?? url,
        icon: session.peer.metadata.icons?.[0],
        chains,
        expiry: session.expiry,
        verifyValidation: provenance?.verify.validation ?? 'UNKNOWN',
        isScam: provenance?.verify.isScam ?? false,
      };
    });
  }

  async pairFromUrlOrUri(
    rawInput: string,
    source: WcPairingSource = 'deeplink'
  ): Promise<{ paired: boolean; reason?: string }> {
    const extracted = extractWalletConnectUri(rawInput);

    if (!extracted) {
      return { paired: false, reason: 'Not a valid WalletConnect v2 URI.' };
    }

    if (!this.isConfigured()) {
      return {
        paired: false,
        reason: 'Set EXPO_PUBLIC_WALLETCONNECT_PROJECT_ID in .env to enable WalletConnect relay.',
      };
    }

    const deps = await resolveRuntimeDeps();

    if (deps.isVaultLocked()) {
      this.enqueueUnlockedTask(async () => {
        const outcome = await this.pairFromUrlOrUri(rawInput, source);

        if (!outcome.paired && outcome.reason) {
          this.emitError('WalletConnect', outcome.reason);
        }
      });

      return { paired: true, reason: 'Queued until wallet is unlocked.' };
    }

    const kit = await this.init();

    if (!kit) {
      return { paired: false, reason: 'WalletConnect engine failed to initialize.' };
    }

    if (extracted.sessionTopic && !extracted.wcUri) {
      if (source === 'deeplink') {
        setBoundedMapEntry(
          this.deeplinkSessions,
          extracted.sessionTopic,
          { source, redirectUrl: extracted.redirectUrl },
          MAX_DEEPLINK_CONTEXTS
        );
      }

      return { paired: true };
    }

    const parsed = parseUri(extracted.wcUri);

    if (parsed.version === 1) {
      return { paired: false, reason: 'Legacy WalletConnect v1 URIs are unsupported.' };
    }

    if (parsed.version !== 2 || !parsed.topic || !parsed.symKey) {
      return { paired: false, reason: 'Malformed WalletConnect v2 pairing URI.' };
    }

    const existingSession = Object.values(kit.getActiveSessions() ?? {}).find(
      (s) => s.topic === parsed.topic || s.pairingTopic === parsed.topic
    );

    if (existingSession) {
      if (source === 'deeplink') {
        setBoundedMapEntry(
          this.deeplinkSessions,
          existingSession.topic,
          { source, redirectUrl: extracted.redirectUrl },
          MAX_DEEPLINK_CONTEXTS
        );
      }

      return { paired: true };
    }

    if (this.seenTopics.has(parsed.topic)) {
      return { paired: true, reason: 'Duplicate pairing topic ignored.' };
    }

    this.markTopicSeen(parsed.topic);

    if (source === 'deeplink') {
      setBoundedMapEntry(
        this.deeplinkSessions,
        parsed.topic,
        { source, redirectUrl: extracted.redirectUrl },
        MAX_DEEPLINK_CONTEXTS
      );
    }

    await kit.pair({ uri: extracted.wcUri });

    return { paired: true };
  }

  async disconnectSession(topic: string): Promise<void> {
    const kit = await this.init();

    if (!kit) {
      return;
    }

    const session = kit.getActiveSessions()?.[topic];

    await kit.disconnectSession({
      topic,
      reason: getSdkError('USER_DISCONNECTED'),
    });

    removeOriginProvenance(topic);

    if (session?.pairingTopic) {
      removeOriginProvenance(session.pairingTopic);
      this.deeplinkSessions.delete(session.pairingTopic);
    }

    this.deeplinkSessions.delete(topic);
    this.notifyListeners();
  }

  async resetAll(): Promise<void> {
    if (this.walletKit) {
      const sessions = Object.values(this.walletKit.getActiveSessions() ?? {});

      for (const session of sessions) {
        try {
          await this.walletKit.disconnectSession({
            topic: session.topic,
            reason: getSdkError('USER_DISCONNECTED'),
          });
        } catch (err: unknown) {
          console.warn('[WalletConnectService] Session disconnect during reset failed:', err);
        }
      }
    }

    for (const timer of this.seenTopicTimers.values()) {
      clearTimeout(timer);
    }

    this.seenTopicTimers.clear();
    this.seenTopics.clear();
    this.handledProposalIds.clear();
    this.handledAuthIds.clear();
    this.deeplinkSessions.clear();
    this.activeStoreRequestsByWcId.clear();
    this.pendingUnlockedQueue.length = 0;
    clearAllOriginProvenance();
    await wcSecureStorage.clearAll();
    this.notifyListeners();
  }

  private enqueueUnlockedTask(task: () => Promise<void>): void {
    if (this.pendingUnlockedQueue.length >= MAX_PENDING_UNLOCK_QUEUE) {
      this.pendingUnlockedQueue.shift();
    }

    this.pendingUnlockedQueue.push(task);
  }

  private async performInit(): Promise<WalletKitLike | null> {
    try {
      const projectId = Env.walletConnectProjectId.trim();

      if (!projectId) {
        return null;
      }

      const core = new Core({
        projectId,
        // SAFETY: `wcSecureStorage` implements the exact 5-method `IKeyValueStorage` interface.
        storage: wcSecureStorage as never,
        logger: 'error',
      });

      let kit: WalletKitLike;

      try {
        kit = await WalletKit.init({
          core,
          metadata: OTAKU_WC_METADATA,
        });
      } catch (firstErr: unknown) {
        console.warn('[WalletConnectService] Retrying WalletKit.init after transient error:', firstErr);
        kit = await WalletKit.init({
          core,
          metadata: OTAKU_WC_METADATA,
        });
      }

      this.walletKit = kit;
      this.attachEvents(kit);
      await this.restoreExistingSessions(kit);
      this.notifyListeners();

      return kit;
    } catch (err: unknown) {
      this.initPromise = null;
      const message = err instanceof Error ? err.message : String(err);
      console.error('[WalletConnectService] Initialization failed:', message);
      this.emitError('WalletConnect Init Failed', message);

      return null;
    }
  }

  private attachEvents(kit: WalletKitLike): void {
    kit.on('session_proposal', this.handleSessionProposalBound);
    kit.on('session_authenticate', this.handleSessionAuthenticateBound);
    kit.on('session_request', this.handleSessionRequestBound);
    kit.on('session_delete', this.handleSessionDeleteBound);
    kit.on('proposal_expire', this.handleProposalExpireBound);
    kit.on('session_request_expire', this.handleRequestExpireBound);
  }

  private detachEvents(kit: WalletKitLike | null): void {
    if (!kit) {
      return;
    }

    kit.off('session_proposal', this.handleSessionProposalBound);
    kit.off('session_authenticate', this.handleSessionAuthenticateBound);
    kit.off('session_request', this.handleSessionRequestBound);
    kit.off('session_delete', this.handleSessionDeleteBound);
    kit.off('proposal_expire', this.handleProposalExpireBound);
    kit.off('session_request_expire', this.handleRequestExpireBound);
  }

  private readonly handleSessionProposalBound = (proposal: WalletKitTypes.SessionProposal): void => {
    void this.enqueueSerialized(() => this.onSessionProposal(proposal));
  };

  private readonly handleSessionAuthenticateBound = (
    event: WalletKitTypes.SessionAuthenticate
  ): void => {
    void this.enqueueSerialized(() => this.onSessionAuthenticate(event));
  };

  private readonly handleSessionRequestBound = (event: WalletKitTypes.SessionRequest): void => {
    void this.onSessionRequest(event);
  };

  private readonly handleSessionDeleteBound = (event: WalletKitTypes.SessionDelete): void => {
    removeOriginProvenance(event.topic);
    this.deeplinkSessions.delete(event.topic);
    this.notifyListeners();
  };

  private readonly handleProposalExpireBound = (event: WalletKitTypes.ProposalExpire): void => {
    const active = this.activeStoreRequestsByWcId.get(event.id);

    if (active) {
      this.activeStoreRequestsByWcId.delete(event.id);
      dappRequestStore.reject(active.storeRequestId, active.method, 'Connection request expired on relay.');
      this.emitError('Request Expired', 'The WalletConnect connection proposal expired.');
    }
  };

  private readonly handleRequestExpireBound = (event: WalletKitTypes.SessionRequestExpire): void => {
    const active = this.activeStoreRequestsByWcId.get(event.id);

    if (active) {
      this.activeStoreRequestsByWcId.delete(event.id);
      dappRequestStore.reject(active.storeRequestId, active.method, 'Signing request expired on relay.');
      this.emitError('Request Expired', 'The WalletConnect signing request expired.');
    }
  };

  private enqueueSerialized(work: () => Promise<void>): Promise<void> {
    const guarded = async () => {
      let timeoutHandle: ReturnType<typeof setTimeout> | null = null;

      try {
        await Promise.race([
          work(),
          new Promise<void>((resolve) => {
            timeoutHandle = setTimeout(() => {
              console.warn('[WalletConnectService] Proposal serialization lock timed out after 60s.');
              resolve();
            }, PROPOSAL_LOCK_TIMEOUT_MS);
          }),
        ]);
      } finally {
        if (timeoutHandle !== null) {
          clearTimeout(timeoutHandle);
        }
      }
    };

    this.proposalLock = this.proposalLock.then(guarded, guarded);

    return this.proposalLock;
  }

  private async restoreExistingSessions(kit: WalletKitLike): Promise<void> {
    const sessions = Object.values(kit.getActiveSessions() ?? {});

    for (const session of sessions) {
      const parsed = parseHttpOrHttpsUrl(session.peer.metadata.url ?? '');

      if (!parsed) {
        continue;
      }

      stampOriginProvenance({
        connectionId: session.topic,
        selfReported: {
          url: session.peer.metadata.url,
          name: session.peer.metadata.name,
          icon: session.peer.metadata.icons?.[0],
          redirectNative: session.peer.metadata.redirect?.native,
          redirectUniversal: session.peer.metadata.redirect?.universal,
        },
      });

      await delay(SESSION_RESTORE_STAGGER_MS);
    }
  }

  private markTopicSeen(topic: string): void {
    this.seenTopics.add(topic);
    const existing = this.seenTopicTimers.get(topic);

    if (existing) {
      clearTimeout(existing);
    }

    const timer = setTimeout(() => {
      this.seenTopics.delete(topic);
      this.seenTopicTimers.delete(topic);
    }, SEEN_TOPIC_TTL_MS);

    this.seenTopicTimers.set(topic, timer);
  }

  private buildVerifyInfo(
    connectionId: string,
    metadata: {
      url?: string;
      name?: string;
      icons?: string[];
      redirect?: { native?: string; universal?: string };
    },
    verifyContext?: Verify.Context,
    chains?: string[]
  ): DappVerifyInfo {
    const verify = extractVerifyDetails(verifyContext);

    stampOriginProvenance({
      connectionId,
      selfReported: {
        url: metadata.url,
        name: metadata.name,
        icon: metadata.icons?.[0],
        redirectNative: metadata.redirect?.native,
        redirectUniversal: metadata.redirect?.universal,
      },
      verify,
    });

    return {
      isLocallyVerifiedHttpsOrigin: false,
      claimedOriginUrl: metadata.url,
      verifyValidation: verify.validation,
      verifiedOriginUrl: verify.verifiedOrigin,
      isScam: verify.isScam,
      connectionId,
      dappName: metadata.name,
      dappIcon: metadata.icons?.[0],
      chains,
    };
  }

  private async onSessionProposal(proposal: WalletKitTypes.SessionProposal): Promise<void> {
    const kit = this.walletKit;

    if (!kit) {
      return;
    }

    const deps = await resolveRuntimeDeps();

    if (deps.isVaultLocked()) {
      this.enqueueUnlockedTask(() => this.onSessionProposal(proposal));

      return;
    }

    if (this.handledProposalIds.has(proposal.id)) {
      return;
    }

    addBoundedId(this.handledProposalIds, proposal.id);

    const metadata = proposal.params.proposer.metadata;
    const parsedUrl = parseHttpOrHttpsUrl(metadata.url ?? '');

    if (!parsedUrl) {
      console.warn('[WalletConnectService] Rejected session_proposal with invalid URL:', metadata.url);
      this.emitError('Connection Blocked', 'Rejected WalletConnect proposal with an invalid dApp URL.');
      await kit.rejectSession({
        id: proposal.id,
        reason: getSdkError('USER_REJECTED'),
      });

      return;
    }

    const activeAddress = deps.getActiveAddress();

    if (!activeAddress) {
      console.warn('[WalletConnectService] Rejected session_proposal because no active Solana account exists.');
      this.emitError('Wallet Unavailable', 'No active Solana wallet account found.');
      await kit.rejectSession({
        id: proposal.id,
        reason: getSdkError('USER_REJECTED'),
      });

      return;
    }

    const pairingTopic = proposal.params.pairingTopic;

    const requestedChains = [
      ...(proposal.params.requiredNamespaces?.solana?.chains ?? []),
      ...(proposal.params.optionalNamespaces?.solana?.chains ?? []),
    ];

    const verifyInfo = this.buildVerifyInfo(
      pairingTopic,
      metadata,
      proposal.verifyContext,
      requestedChains
    );

    if (verifyInfo.isScam) {
      console.error('[WalletConnectService] Blocked scam session_proposal:', metadata.url);
      this.emitError(
        'Phishing Site Blocked',
        `Blocked known scam domain "${parsedUrl.host}" from connecting to your wallet.`
      );
      await kit.rejectSession({
        id: proposal.id,
        reason: getSdkError('USER_REJECTED'),
      });

      return;
    }

    const storeRequestId = dappRequestStore.nextRequestId();
    this.activeStoreRequestsByWcId.set(proposal.id, { storeRequestId, method: 'connect' });

    let activeSession: SessionTypes.Struct;

    try {
      const approval = await dappRequestStore.requestAndWait({
        id: storeRequestId,
        origin: parsedUrl.host,
        originUrl: parsedUrl.toString(),
        transport: 'walletconnect',
        verifyInfo,
        method: 'connect',
        params: {},
      });

      // SAFETY: `'connect'` modal resolves strictly with `{ publicKey: string }`.
      const connectedAddress = (approval as DappConnectResult).publicKey || activeAddress;

      const approvedNamespaces = buildApprovedNamespaces({
        proposal: proposal.params,
        supportedNamespaces: {
          solana: {
            chains: [...SUPPORTED_SOLANA_CHAINS],
            methods: [...SUPPORTED_SOLANA_METHODS],
            events: [...SUPPORTED_SOLANA_EVENTS],
            accounts: SUPPORTED_SOLANA_CHAINS.map((chain) => `${chain}:${connectedAddress}`),
          },
        },
      });

      activeSession = await kit.approveSession({
        id: proposal.id,
        namespaces: approvedNamespaces,
      });
    } catch (err: unknown) {
      this.activeStoreRequestsByWcId.delete(proposal.id);
      const message = err instanceof Error ? err.message : String(err);

      if (!isUserIntentRejectionMessage(message)) {
        console.error('[WalletConnectService] Session proposal approval failed:', message);
        this.emitError('Connection Failed', message);
      }

      await kit.rejectSession({
        id: proposal.id,
        reason: getSdkError('USER_REJECTED'),
      });

      return;
    }

    this.activeStoreRequestsByWcId.delete(proposal.id);

    // Post-establishment housekeeping (never retroactively calls rejectSession on an established session)
    try {
      this.buildVerifyInfo(activeSession.topic, metadata, proposal.verifyContext, requestedChains);
      const deeplinkCtx = this.deeplinkSessions.get(pairingTopic);

      if (deeplinkCtx) {
        setBoundedMapEntry(
          this.deeplinkSessions,
          activeSession.topic,
          deeplinkCtx,
          MAX_DEEPLINK_CONTEXTS
        );
      }

      await this.enforceSessionLimit(kit);
      this.notifyListeners();

      if (!this.hasQueuedSignRequest(kit, activeSession.topic)) {
        await this.maybeRedirectToDapp(activeSession.topic, metadata.redirect);
      }
    } catch (postErr: unknown) {
      console.warn('[WalletConnectService] Post-approval session housekeeping warning:', postErr);
    }
  }

  private async onSessionAuthenticate(event: WalletKitTypes.SessionAuthenticate): Promise<void> {
    const kit = this.walletKit;

    if (!kit) {
      return;
    }

    const deps = await resolveRuntimeDeps();

    if (deps.isVaultLocked()) {
      this.enqueueUnlockedTask(() => this.onSessionAuthenticate(event));

      return;
    }

    if (this.handledAuthIds.has(event.id)) {
      return;
    }

    addBoundedId(this.handledAuthIds, event.id);

    const metadata = event.params.requester.metadata;
    const parsedUrl = parseHttpOrHttpsUrl(metadata.url ?? '');
    const activeAddress = deps.getActiveAddress();

    if (!parsedUrl || !activeAddress) {
      console.warn('[WalletConnectService] Rejected session_authenticate due to invalid origin or missing account.');
      this.emitError('Sign-In Blocked', 'Invalid dApp URL or no active Solana wallet account.');
      await kit.rejectSessionAuthenticate({
        id: event.id,
        reason: getSdkError('USER_REJECTED'),
      });

      return;
    }

    let populatedPayload: AuthTypes.PayloadParams;

    try {
      populatedPayload = populateAuthPayload({
        authPayload: event.params.authPayload,
        chains: [...SUPPORTED_SOLANA_CHAINS],
        methods: [...SUPPORTED_SOLANA_METHODS],
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn('[WalletConnectService] Unsupported chains/methods in session_authenticate:', message);
      this.emitError('Unsupported Network', 'This dApp requested a non-Solana network for Sign-In.');
      await kit.rejectSessionAuthenticate({
        id: event.id,
        reason: getSdkError('UNSUPPORTED_CHAINS'),
      });

      return;
    }

    const solanaChains = populatedPayload.chains.filter((chain) =>
      SUPPORTED_SOLANA_CHAINS.some((supported) => supported === chain)
    );

    if (solanaChains.length === 0) {
      console.warn('[WalletConnectService] No Solana CAIP-2 chains present in session_authenticate.');
      this.emitError('Unsupported Network', 'Sign-In With Otaku requires a Solana network.');
      await kit.rejectSessionAuthenticate({
        id: event.id,
        reason: getSdkError('UNSUPPORTED_CHAINS'),
      });

      return;
    }

    const verifyInfo = this.buildVerifyInfo(
      event.topic,
      metadata,
      event.verifyContext,
      solanaChains
    );

    if (verifyInfo.isScam) {
      console.error('[WalletConnectService] Blocked scam session_authenticate:', metadata.url);
      this.emitError(
        'Phishing Site Blocked',
        `Blocked known scam domain "${parsedUrl.host}" from requesting Sign-In.`
      );
      await kit.rejectSessionAuthenticate({
        id: event.id,
        reason: getSdkError('USER_REJECTED'),
      });

      return;
    }

    const primaryChain = solanaChains[0]!;
    const iss = `did:pkh:${primaryChain}:${activeAddress}`;

    const formattedMessage = kit.formatAuthMessage({
      request: populatedPayload,
      iss,
    });

    const storeRequestId = dappRequestStore.nextRequestId();
    this.activeStoreRequestsByWcId.set(event.id, {
      storeRequestId,
      method: 'wcSessionAuthenticate',
    });

    let establishedSession: SessionTypes.Struct | undefined;

    try {
      const result = await dappRequestStore.requestAndWait({
        id: storeRequestId,
        origin: parsedUrl.host,
        originUrl: parsedUrl.toString(),
        transport: 'walletconnect',
        verifyInfo,
        method: 'wcSessionAuthenticate',
        params: {
          message: formattedMessage,
        },
      });

      // SAFETY: `'wcSessionAuthenticate'` resolves with `DappSignMessageResult` (`{ signature, publicKey }`).
      const signed = result as DappSignMessageResult;

      const authCacao = buildAuthObject(
        populatedPayload,
        {
          // SAFETY: CAIP-122 Solana Ed25519 CACAO signature scheme per Reown WalletKit Solana spec.
          t: 'caip122' as AuthTypes.CacaoSignature['t'],
          s: signed.signature,
        },
        iss
      );

      const approved = await kit.approveSessionAuthenticate({
        id: event.id,
        auths: [authCacao],
      });

      establishedSession = approved.session;
    } catch (err: unknown) {
      this.activeStoreRequestsByWcId.delete(event.id);
      const message = err instanceof Error ? err.message : String(err);

      if (!isUserIntentRejectionMessage(message)) {
        console.error('[WalletConnectService] session_authenticate failed:', message);
        this.emitError('Sign-In Failed', message);
      }

      await kit.rejectSessionAuthenticate({
        id: event.id,
        reason: getSdkError('USER_REJECTED'),
      });

      return;
    }

    this.activeStoreRequestsByWcId.delete(event.id);

    try {
      if (establishedSession) {
        this.buildVerifyInfo(establishedSession.topic, metadata, event.verifyContext, solanaChains);
        const deeplinkCtx = this.deeplinkSessions.get(event.topic);

        if (deeplinkCtx) {
          setBoundedMapEntry(
            this.deeplinkSessions,
            establishedSession.topic,
            deeplinkCtx,
            MAX_DEEPLINK_CONTEXTS
          );
        }
      }

      await this.enforceSessionLimit(kit);
      this.notifyListeners();
      await this.maybeRedirectToDapp(establishedSession?.topic ?? event.topic, metadata.redirect);
    } catch (postErr: unknown) {
      console.warn('[WalletConnectService] Post-authenticate housekeeping warning:', postErr);
    }
  }

  private async onSessionRequest(event: WalletKitTypes.SessionRequest): Promise<void> {
    const kit = this.walletKit;

    if (!kit) {
      return;
    }

    const deps = await resolveRuntimeDeps();

    if (deps.isVaultLocked()) {
      this.enqueueUnlockedTask(() => this.onSessionRequest(event));

      return;
    }

    const session = kit.getActiveSessions()?.[event.topic];

    if (!session) {
      await kit.respondSessionRequest({
        topic: event.topic,
        response: {
          id: event.id,
          jsonrpc: '2.0',
          error: { code: USER_REJECTED_JSONRPC_CODE, message: 'Unknown or expired WalletConnect session.' },
        },
      });

      return;
    }

    const metadata = session.peer.metadata;
    const parsedUrl = parseHttpOrHttpsUrl(metadata.url ?? '');

    if (!parsedUrl) {
      await kit.respondSessionRequest({
        topic: event.topic,
        response: {
          id: event.id,
          jsonrpc: '2.0',
          error: { code: USER_REJECTED_JSONRPC_CODE, message: 'Invalid session peer origin.' },
        },
      });

      return;
    }

    const permittedChains = this.extractPermittedSolanaChains(session);

    if (!permittedChains.includes(event.params.chainId)) {
      await kit.respondSessionRequest({
        topic: event.topic,
        response: {
          id: event.id,
          jsonrpc: '2.0',
          error: {
            code: UNAUTHORIZED_CHAIN_JSONRPC_CODE,
            message: `Chain ${event.params.chainId} is not permitted for this session.`,
          },
        },
      });

      return;
    }

    const activeAddress = deps.getActiveAddress();

    if (!activeAddress) {
      await kit.respondSessionRequest({
        topic: event.topic,
        response: {
          id: event.id,
          jsonrpc: '2.0',
          error: { code: USER_REJECTED_JSONRPC_CODE, message: 'No active Solana account.' },
        },
      });

      return;
    }

    const method = event.params.request.method;
    // SAFETY: Solana WalletConnect JSON-RPC params conform to `SolanaRpcParams`.
    const rpcParams = (event.params.request.params ?? {}) as SolanaRpcParams;

    if (method === 'solana_getAccounts' || method === 'solana_requestAccounts') {
      await kit.respondSessionRequest({
        topic: event.topic,
        response: {
          id: event.id,
          jsonrpc: '2.0',
          result: [{ pubkey: activeAddress }],
        },
      });

      return;
    }

    const verifyInfo = this.buildVerifyInfo(
      event.topic,
      metadata,
      event.verifyContext,
      [event.params.chainId]
    );

    const storeRequestId = dappRequestStore.nextRequestId();

    try {
      const rpcResult = await this.dispatchSolanaSigningMethod(
        event.id,
        storeRequestId,
        method,
        rpcParams,
        activeAddress,
        parsedUrl,
        verifyInfo
      );

      this.activeStoreRequestsByWcId.delete(event.id);

      await kit.respondSessionRequest({
        topic: event.topic,
        response: {
          id: event.id,
          jsonrpc: '2.0',
          result: rpcResult,
        },
      });

      if (!this.hasQueuedSignRequest(kit, event.topic)) {
        await this.maybeRedirectToDapp(event.topic, metadata.redirect);
      }
    } catch (err: unknown) {
      this.activeStoreRequestsByWcId.delete(event.id);
      const message = err instanceof Error ? err.message : 'User rejected request.';

      if (!isUserIntentRejectionMessage(message)) {
        console.error('[WalletConnectService] Session request failed:', message);
        this.emitError('Request Blocked', message);
      }

      await kit.respondSessionRequest({
        topic: event.topic,
        response: {
          id: event.id,
          jsonrpc: '2.0',
          error: {
            code: USER_REJECTED_JSONRPC_CODE,
            message,
          },
        },
      });

      if (!this.hasQueuedSignRequest(kit, event.topic)) {
        await this.maybeRedirectToDapp(event.topic, metadata.redirect);
      }
    }
  }

  private async dispatchSolanaSigningMethod(
    wcRequestId: number,
    storeRequestId: number,
    method: string,
    rpcParams: SolanaRpcParams,
    activeAddress: string,
    parsedUrl: URL,
    verifyInfo: DappVerifyInfo
  ): Promise<
    | { signature: string }
    | { signature: string; transaction: string }
    | { transactions: string[] }
  > {
    if (method === 'solana_signMessage') {
      if (rpcParams.pubkey && rpcParams.pubkey !== activeAddress) {
        throw new Error('Requested signer pubkey does not match active wallet account.');
      }

      if (!rpcParams.message) {
        throw new Error('solana_signMessage requires a Base58-encoded message.');
      }

      const decodedBytes = bs58.decode(rpcParams.message);
      this.activeStoreRequestsByWcId.set(wcRequestId, { storeRequestId, method: 'signMessage' });

      const approval = await dappRequestStore.requestAndWait({
        id: storeRequestId,
        origin: parsedUrl.host,
        originUrl: parsedUrl.toString(),
        transport: 'walletconnect',
        verifyInfo,
        method: 'signMessage',
        params: {
          message: Array.from(decodedBytes),
        },
      });

      // SAFETY: `'signMessage'` resolves strictly with `DappSignMessageResult`.
      const signed = approval as DappSignMessageResult;

      return { signature: signed.signature };
    }

    if (method === 'solana_signTransaction') {
      if (!rpcParams.transaction) {
        throw new Error('solana_signTransaction requires a Base64-encoded transaction.');
      }

      this.activeStoreRequestsByWcId.set(wcRequestId, { storeRequestId, method: 'signTransaction' });

      const approval = await dappRequestStore.requestAndWait({
        id: storeRequestId,
        origin: parsedUrl.host,
        originUrl: parsedUrl.toString(),
        transport: 'walletconnect',
        verifyInfo,
        method: 'signTransaction',
        params: {
          transaction: rpcParams.transaction,
        },
      });

      // SAFETY: `'signTransaction'` resolves strictly with `DappSignTransactionResult`.
      const signedTx = approval as DappSignTransactionResult;

      return {
        signature: signedTx.signature,
        transaction: signedTx.signedTransactionBase64,
      };
    }

    if (method === 'solana_signAllTransactions') {
      if (!Array.isArray(rpcParams.transactions) || rpcParams.transactions.length === 0) {
        throw new Error('solana_signAllTransactions requires a non-empty transactions array.');
      }

      this.activeStoreRequestsByWcId.set(wcRequestId, {
        storeRequestId,
        method: 'signAllTransactions',
      });

      const approval = await dappRequestStore.requestAndWait({
        id: storeRequestId,
        origin: parsedUrl.host,
        originUrl: parsedUrl.toString(),
        transport: 'walletconnect',
        verifyInfo,
        method: 'signAllTransactions',
        params: {
          transactions: rpcParams.transactions,
        },
      });

      // SAFETY: `'signAllTransactions'` resolves strictly with `string[]`.
      return { transactions: approval as string[] };
    }

    if (method === 'solana_signAndSendTransaction') {
      if (!rpcParams.transaction) {
        throw new Error('solana_signAndSendTransaction requires a Base64-encoded transaction.');
      }

      this.activeStoreRequestsByWcId.set(wcRequestId, {
        storeRequestId,
        method: 'signAndSendTransaction',
      });

      const approval = await dappRequestStore.requestAndWait({
        id: storeRequestId,
        origin: parsedUrl.host,
        originUrl: parsedUrl.toString(),
        transport: 'walletconnect',
        verifyInfo,
        method: 'signAndSendTransaction',
        params: {
          transaction: rpcParams.transaction,
          options: rpcParams.sendOptions,
        },
      });

      // SAFETY: `'signAndSendTransaction'` resolves strictly with Base58 signature `string`.
      return { signature: approval as string };
    }

    throw new Error(`Unsupported Solana WalletConnect method: ${method}`);
  }

  private extractPermittedSolanaChains(session: SessionTypes.Struct): string[] {
    const solanaNs = session.namespaces?.solana;

    if (!solanaNs) {
      return [];
    }

    const fromChains = solanaNs.chains ?? [];
    const fromAccounts = collectChainsFromAccounts(solanaNs.accounts);

    return Array.from(new Set([...fromChains, ...fromAccounts]));
  }

  private hasQueuedSignRequest(kit: WalletKitLike, topic: string): boolean {
    const pending = kit.getPendingSessionRequests() ?? [];

    return pending.some((req) => req.topic === topic);
  }

  private async enforceSessionLimit(kit: WalletKitLike): Promise<void> {
    const sessions = Object.values(kit.getActiveSessions() ?? {});

    if (sessions.length <= MAX_ACTIVE_SESSIONS) {
      return;
    }

    const oldest = sessions.reduce((prev, curr) => (curr.expiry < prev.expiry ? curr : prev));
    await this.disconnectSession(oldest.topic);
  }

  private async maybeRedirectToDapp(
    topic: string,
    peerRedirect?: { native?: string; universal?: string }
  ): Promise<void> {
    const deeplinkCtx = this.deeplinkSessions.get(topic);

    if (!deeplinkCtx || deeplinkCtx.source !== 'deeplink') {
      return;
    }

    const candidateUrl =
      deeplinkCtx.redirectUrl || peerRedirect?.native || peerRedirect?.universal;

    if (candidateUrl && isSafeExternalRedirectUrl(candidateUrl)) {
      try {
        await openExternalRedirectUrl(candidateUrl);

        return;
      } catch (err: unknown) {
        console.warn('[WalletConnectService] Failed to open redirect URL, falling back to minimize:', err);
      }
    }

    await nativeVaultSecurity.minimizeApp();
  }

  private notifyListeners(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch (err: unknown) {
        console.error('[WalletConnectService] Listener error:', err);
      }
    }
  }

  private emitError(title: string, message: string): void {
    for (const listener of this.errorListeners) {
      try {
        listener(title, message);
      } catch (err: unknown) {
        console.error('[WalletConnectService] Error listener failure:', err);
      }
    }
  }
}

export const walletConnectService = new WalletConnectService();
