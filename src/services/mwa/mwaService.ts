import { getTransactionDecoder, type SignatureBytes, type Transaction } from '@solana/kit';
import type { SolanaSignInInput } from '@solana/wallet-standard-features';

import {
  assertNotDisguisedTransaction,
  type SerializedSiwsOutput,
  type VerifyValidationStatus,
} from '@/services/siws';
import {
  base58ToBytes,
  base64ToBytes,
  bytesToBase58,
  bytesToBase64,
} from '@/services/solana/codec';
import type {
  SendTransactionOptions,
  SignatureStatus,
  SolanaCommitment,
} from '@/services/solana/rpcClient';
import {
  dappRequestStore,
  type DappConnectResult,
  type DappRequestMethod,
  type DappSignAllMessagesResult,
  type DappSignMessageResult,
  type DappSignTransactionResult,
  type DappVerifyInfo,
} from '@/shared/dapp/dappRequestStore';

import { mwaAuthStorage } from './mwaAuthStorage';
import {
  nativeMwaBridge,
  type MwaAuthorizedDappDto,
  type MwaNativeRequestEvent,
  type MwaSignInPayloadDto,
  type NativeMwaEventSubscription,
} from './nativeMwaBridge';

const SOLANA_MAINNET_CHAIN = 'solana:mainnet';

const SOLANA_DEVNET_CHAIN = 'solana:devnet';

const SOLANA_TESTNET_CHAIN = 'solana:testnet';

const MWA_SUPPORTED_CHAINS = [
  SOLANA_MAINNET_CHAIN,
  SOLANA_DEVNET_CHAIN,
  SOLANA_TESTNET_CHAIN,
];

/**
 * Per MWA 2.0 Spec §authorize (`accounts[].features`) and §get_capabilities (`features`):
 * Mandatory features (`solana:signAndSendTransactions`, `solana:signMessages`) MUST NOT be
 * listed in `get_capabilities.features`, and `accounts[].features` MUST be a subset of
 * `get_capabilities.features` (or omitted/`[]`, granting access to all wallet features).
 */
const MWA_ACCOUNT_OPTIONAL_FEATURES = [
  'solana:signTransactions',
  'solana:signInWithSolana',
];

const COMMITMENT_POLL_ATTEMPTS = 15;

const COMMITMENT_POLL_DELAY_MS = 800;

export type ActiveMwaSessionSummary = {
  identityKey: string;
  name: string;
  hostname: string;
  uri: string;
  chain: string;
  scope: string;
  verifyValidation: VerifyValidationStatus;
  issuedAt: number;
  expiresAt: number;
  displayAddress: string;
};

export type MwaRuntimeDeps = {
  isVaultLocked: () => boolean;
  getActiveAddress: () => Promise<string | null>;
  getActiveAccountLabel: (address: string) => string;
  sendTransaction: (txBase64: string, options?: SendTransactionOptions) => Promise<string>;
  getSignatureStatuses: (signatures: readonly string[]) => Promise<(SignatureStatus | null)[]>;
};

let runtimeDepsOverride: MwaRuntimeDeps | null = null;

export function setMwaRuntimeDepsForTests(override: MwaRuntimeDeps | null): void {
  runtimeDepsOverride = override;
}

async function resolveRuntimeDeps(): Promise<MwaRuntimeDeps> {
  if (runtimeDepsOverride !== null) {
    return runtimeDepsOverride;
  }

  const [
    { vaultService },
    { walletAccountService },
    { getPrimaryPublicKey },
    { rpcClient },
  ] = await Promise.all([
    import('@/services/vault'),
    import('@/services/wallet/walletAccountService'),
    import('@/services/wallet/signingService'),
    import('@/services/solana/rpcClient'),
  ]);

  return {
    isVaultLocked: () => vaultService.isLocked(),
    getActiveAddress: async () =>
      walletAccountService.getActiveAddress() ?? (await getPrimaryPublicKey()),
    getActiveAccountLabel: (address) =>
      walletAccountService.getAccounts().find((acct) => acct.address === address)?.name ??
      'Otaku Wallet',
    sendTransaction: (txBase64, options) => rpcClient.sendTransaction(txBase64, options),
    getSignatureStatuses: (signatures) => rpcClient.getSignatureStatuses(signatures),
  };
}

type MwaStateListener = () => void;

type MwaErrorListener = (title: string, message: string) => void;

type ActiveModalMapping = {
  storeRequestId: number;
  method: DappRequestMethod;
  nativeRequestId: string;
};

type SignaturesMap = Record<string, SignatureBytes | null>;

function decodeRequiredSigners(transactionBase64: string): string[] {
  const tx: Transaction = getTransactionDecoder().decode(base64ToBytes(transactionBase64));
  // SAFETY: Runtime keys of `@solana/kit` `Transaction.signatures` are Base58 signer address strings.
  const sigs = tx.signatures as SignaturesMap;

  return Object.keys(sigs);
}

function buildIdentityKey(name: string | null | undefined, uri: string | null | undefined): string {
  return `${name ?? ''}|${uri ?? ''}`;
}

type ParsedOriginInfo = {
  hostname: string;
  originUrl: string;
};

function parseOriginInfo(
  identityUri: string | null | undefined,
  identityName: string | null | undefined,
  callingPackage: string | null | undefined
): ParsedOriginInfo {
  if (identityUri) {
    try {
      const parsed = new URL(identityUri);

      if (parsed.hostname.length > 0) {
        return {
          hostname: parsed.hostname.toLowerCase(),
          originUrl: parsed.origin,
        };
      }
    } catch (err: unknown) {
      console.warn(
        '[MwaService] Malformed dApp identityUri:',
        identityUri,
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  if (callingPackage && callingPackage.length > 0) {
    return {
      hostname: callingPackage,
      originUrl: `android-app://${callingPackage}`,
    };
  }

  const fallbackLabel = identityName?.trim() || 'local-dapp';

  return {
    hostname: fallbackLabel,
    originUrl: `solana-wallet://${encodeURIComponent(fallbackLabel)}`,
  };
}

function resolveDappIconUrl(
  identityUri: string | null | undefined,
  iconRelativeUri: string | null | undefined
): string | undefined {
  if (!identityUri || !iconRelativeUri) {
    return undefined;
  }

  try {
    return new URL(iconRelativeUri, identityUri).toString();
  } catch (err: unknown) {
    console.warn(
      '[MwaService] Failed resolving relative dApp icon URI:',
      err instanceof Error ? err.message : String(err)
    );

    return undefined;
  }
}

function normalizeCommitment(raw: string | null | undefined): SolanaCommitment | undefined {
  if (raw === 'processed' || raw === 'confirmed' || raw === 'finalized') {
    return raw;
  }

  return undefined;
}

function toSignInInput(dto: MwaSignInPayloadDto): SolanaSignInInput {
  const resolvedAddress =
    dto.address ??
    (dto.addressBase64 ? bytesToBase58(base64ToBytes(dto.addressBase64)) : undefined);

  return {
    domain: dto.domain ?? undefined,
    address: resolvedAddress,
    statement: dto.statement ?? undefined,
    uri: dto.uri ?? undefined,
    version: dto.version ?? undefined,
    chainId: dto.chainId ?? undefined,
    nonce: dto.nonce ?? undefined,
    issuedAt: dto.issuedAt ?? undefined,
    expirationTime: dto.expirationTime ?? undefined,
    notBefore: dto.notBefore ?? undefined,
    requestId: dto.requestId ?? undefined,
    resources: dto.resources ? [...dto.resources] : undefined,
  };
}

function isUserRejectionMessage(message: string): boolean {
  const normalized = message.toLowerCase();

  return (
    normalized.includes('rejected') ||
    normalized.includes('dismissed') ||
    normalized.includes('declined') ||
    normalized.includes('locked before approval')
  );
}

function appendSignaturesToMessage(
  messageBytes: Uint8Array,
  signatureList: readonly Uint8Array[]
): Uint8Array {
  let totalSigLen = 0;

  for (const sig of signatureList) {
    totalSigLen += sig.length;
  }

  const combined = new Uint8Array(messageBytes.length + totalSigLen);
  combined.set(messageBytes, 0);
  let offset = messageBytes.length;

  for (const sig of signatureList) {
    combined.set(sig, offset);
    offset += sig.length;
  }

  return combined;
}

function computeTransactionValidityMask(
  payloadsBase64: string[],
  signerAddress: string
): boolean[] {
  return payloadsBase64.map((txBase64) => {
    try {
      const requiredSigners = decodeRequiredSigners(txBase64);

      return requiredSigners.includes(signerAddress);
    } catch (err: unknown) {
      console.warn(
        '[MwaService] Invalid Solana transaction wire payload in MWA request:',
        err instanceof Error ? err.message : String(err)
      );

      return false;
    }
  });
}

async function waitForSignatureCommitment(
  deps: MwaRuntimeDeps,
  signatureBase58: string,
  targetCommitment: SolanaCommitment
): Promise<void> {
  for (let attempt = 0; attempt < COMMITMENT_POLL_ATTEMPTS; attempt += 1) {
    try {
      const statuses = await deps.getSignatureStatuses([signatureBase58]);
      const status = statuses[0];

      if (status !== null && status !== undefined) {
        if (status.err !== null) {
          throw new Error(`On-chain execution failed for transaction ${signatureBase58}.`);
        }

        const level = status.confirmationStatus;

        const satisfied =
          targetCommitment === 'processed'
            ? level === 'processed' || level === 'confirmed' || level === 'finalized'
            : targetCommitment === 'confirmed'
              ? level === 'confirmed' || level === 'finalized'
              : level === 'finalized';

        if (satisfied) {
          return;
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message.startsWith('On-chain execution failed')) {
        throw err;
      }

      console.warn(
        '[MwaService] Transient error polling transaction confirmation:',
        err instanceof Error ? err.message : String(err)
      );
    }

    await new Promise<void>((resolve) => {
      setTimeout(resolve, COMMITMENT_POLL_DELAY_MS);
    });
  }
}

/**
 * Official Solana Mobile Wallet Adapter 2.0 (`solana-wallet://`) TypeScript coordinator.
 *
 * Bridges native `walletlib` 2.1.1 encrypted WebSocket scenarios into Otaku's unified
 * `ConnectWalletModal` & `SignRequestModal` pipeline with Digital Asset Links client trust,
 * MWA 2.0 1-tap Sign-In With Solana (`sign_in_payload` -> `SignInResult`), disguised-transaction
 * smuggling protection, RPC transaction simulation, and hardware biometric/PIN enforcement.
 */
class MwaService {
  #initialized = false;

  #subscriptions: NativeMwaEventSubscription[] = [];

  #queuedLockedRequests: MwaNativeRequestEvent[] = [];

  #activeSessionModalMap = new Map<string, ActiveModalMapping>();

  #authorizedSummaries: ActiveMwaSessionSummary[] = [];

  #listeners = new Set<MwaStateListener>();

  #errorListeners = new Set<MwaErrorListener>();

  isAvailable(): boolean {
    return nativeMwaBridge.isAvailable();
  }

  subscribe(listener: MwaStateListener): () => void {
    this.#listeners.add(listener);

    return () => {
      this.#listeners.delete(listener);
    };
  }

  subscribeErrors(listener: MwaErrorListener): () => void {
    this.#errorListeners.add(listener);

    return () => {
      this.#errorListeners.delete(listener);
    };
  }

  getActiveSessionSummaries(): ActiveMwaSessionSummary[] {
    return [...this.#authorizedSummaries];
  }

  async init(): Promise<void> {
    if (!nativeMwaBridge.isAvailable()) {
      return;
    }

    if (!this.#initialized) {
      this.#initialized = true;

      const reqSub = nativeMwaBridge.addRequestListener((event) => {
        void this.#onInboundRequest(event);
      });

      const termSub = nativeMwaBridge.addSessionTerminatedListener((event) => {
        this.#onSessionTerminated(event.sessionToken);
      });

      const errSub = nativeMwaBridge.addErrorListener((event) => {
        this.#emitError(event.title, event.message);
      });

      const changedSub = nativeMwaBridge.addSessionsChangedListener(() => {
        void this.refreshAuthorizedDapps();
      });

      for (const sub of [reqSub, termSub, errSub, changedSub]) {
        if (sub !== null) {
          this.#subscriptions.push(sub);
        }
      }
    }

    const deps = await resolveRuntimeDeps();

    if (!deps.isVaultLocked()) {
      const addr = await deps.getActiveAddress();
      await nativeMwaBridge.setActiveWalletAddress(addr);
    }

    await this.refreshAuthorizedDapps();

    const pendingColdStart = await nativeMwaBridge.consumePendingRequest();

    if (pendingColdStart !== null) {
      await this.#onInboundRequest(pendingColdStart);
    }
  }

  async notifyVaultUnlocked(): Promise<void> {
    const deps = await resolveRuntimeDeps();

    if (deps.isVaultLocked()) {
      return;
    }

    const activeAddress = await deps.getActiveAddress();
    await nativeMwaBridge.setActiveWalletAddress(activeAddress);

    await this.refreshAuthorizedDapps();

    const queued = [...this.#queuedLockedRequests];
    this.#queuedLockedRequests.length = 0;

    for (const event of queued) {
      await this.#processRequest(event);
    }
  }

  async refreshAuthorizedDapps(): Promise<ActiveMwaSessionSummary[]> {
    if (!nativeMwaBridge.isAvailable()) {
      this.#authorizedSummaries = [];
      this.#emitChange();

      return [];
    }

    try {
      const rawList: MwaAuthorizedDappDto[] = await nativeMwaBridge.listAuthorizedDapps();

      const summaries: ActiveMwaSessionSummary[] = rawList.map((entry) => {
        const { hostname } = parseOriginInfo(entry.uri || null, entry.name || null, null);

        const validation: VerifyValidationStatus = entry.scope.startsWith('app,')
          ? 'VALID'
          : 'UNKNOWN';

        return {
          identityKey: entry.identityKey,
          name: entry.name || hostname,
          hostname,
          uri: entry.uri,
          chain: entry.chain,
          scope: entry.scope,
          verifyValidation: validation,
          issuedAt: entry.issuedAt,
          expiresAt: entry.expiresAt,
          displayAddress: entry.displayAddress,
        };
      });

      this.#authorizedSummaries = summaries;
      this.#emitChange();

      return summaries;
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed reading authorized Mobile Wallet Adapter apps.';

      console.error('[MwaService] refreshAuthorizedDapps failed:', message);
      this.#emitError('Mobile Wallet Adapter', message);

      return this.#authorizedSummaries;
    }
  }

  async revokeDapp(identityKey: string): Promise<void> {
    try {
      const deps = await resolveRuntimeDeps();
      await nativeMwaBridge.revokeAuthorizedDapp(identityKey);

      if (!deps.isVaultLocked()) {
        await mwaAuthStorage.removeProvenance(identityKey);
      }

      await this.refreshAuthorizedDapps();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed revoking dApp authorization.';
      console.error('[MwaService] revokeDapp failed:', message);
      this.#emitError('Mobile Wallet Adapter', message);
    }
  }

  async clearAllAuthorizations(): Promise<void> {
    this.#queuedLockedRequests.length = 0;
    this.#activeSessionModalMap.clear();
    mwaAuthStorage.clearAll();

    try {
      await nativeMwaBridge.clearAllAuthorizations();
    } catch (err: unknown) {
      console.error(
        '[MwaService] Failed clearing native MWA auth database:',
        err instanceof Error ? err.message : String(err)
      );
    }

    this.#authorizedSummaries = [];
    this.#emitChange();
  }

  teardownForTests(): void {
    for (const sub of this.#subscriptions) {
      sub.remove();
    }

    this.#subscriptions.length = 0;
    this.#queuedLockedRequests.length = 0;
    this.#activeSessionModalMap.clear();
    this.#authorizedSummaries = [];
    this.#initialized = false;
  }

  #emitChange(): void {
    for (const listener of this.#listeners) {
      try {
        listener();
      } catch (err: unknown) {
        console.error('[MwaService] State listener error:', err);
      }
    }
  }

  #emitError(title: string, message: string): void {
    for (const listener of this.#errorListeners) {
      try {
        listener(title, message);
      } catch (err: unknown) {
        console.error('[MwaService] Error listener failure:', err);
      }
    }
  }

  #onSessionTerminated(sessionToken: string): void {
    this.#queuedLockedRequests = this.#queuedLockedRequests.filter(
      (queued) => queued.sessionToken !== sessionToken
    );

    const activeModal = this.#activeSessionModalMap.get(sessionToken);

    if (activeModal) {
      this.#activeSessionModalMap.delete(sessionToken);

      if (dappRequestStore.get(activeModal.storeRequestId) !== null) {
        dappRequestStore.reject(
          activeModal.storeRequestId,
          activeModal.method,
          'The external dApp closed the Mobile Wallet Adapter session.'
        );
      }
    }
  }

  async #onInboundRequest(event: MwaNativeRequestEvent): Promise<void> {
    const deps = await resolveRuntimeDeps();

    if (deps.isVaultLocked()) {
      this.#queuedLockedRequests = this.#queuedLockedRequests.filter(
        (existing) => existing.sessionToken !== event.sessionToken
      );
      this.#queuedLockedRequests.push(event);

      return;
    }

    await this.#processRequest(event);
  }

  #buildVerifyInfo(event: MwaNativeRequestEvent, originUrl: string): DappVerifyInfo {
    const verifyValidation: VerifyValidationStatus =
      event.verifyValidation === 'VALID' ||
      event.verifyValidation === 'INVALID' ||
      event.verifyValidation === 'UNKNOWN'
        ? event.verifyValidation
        : 'UNKNOWN';

    return {
      isLocallyVerifiedHttpsOrigin: event.isLocallyVerifiedHttpsOrigin === true,
      claimedOriginUrl: event.identityUri ?? originUrl,
      verifyValidation,
      verifiedOriginUrl: event.verifiedOriginUrl ?? undefined,
      dappName: event.identityName ?? undefined,
      dappIcon: resolveDappIconUrl(event.identityUri, event.iconRelativeUri),
      chains: event.chain ? [event.chain] : [SOLANA_MAINNET_CHAIN],
      callingPackage: event.callingPackage ?? undefined,
      associationSource: event.associationSource ?? undefined,
    };
  }

  async #processRequest(event: MwaNativeRequestEvent): Promise<void> {
    switch (event.method) {
      case 'authorize':
        await this.#handleAuthorize(event);

        return;
      case 'sign_messages':
        await this.#handleSignMessages(event);

        return;
      case 'sign_transactions':
        await this.#handleSignTransactions(event);

        return;
      case 'sign_and_send_transactions':
        await this.#handleSignAndSendTransactions(event);

        return;
    }
  }

  async #handleAuthorize(event: MwaNativeRequestEvent): Promise<void> {
    const deps = await resolveRuntimeDeps();

    const { hostname, originUrl } = parseOriginInfo(
      event.identityUri,
      event.identityName,
      event.callingPackage
    );

    const verifyInfo = this.#buildVerifyInfo(event, originUrl);
    const activeAddress = await deps.getActiveAddress();

    if (!activeAddress) {
      await nativeMwaBridge.rejectRequest({
        requestId: event.requestId,
        reasonCode: 'decline',
      });
      this.#emitError('Mobile Wallet Adapter', 'No active Solana wallet account is available.');

      return;
    }

    await nativeMwaBridge.setActiveWalletAddress(activeAddress);

    if (dappRequestStore.hasPendingRequests()) {
      await nativeMwaBridge.rejectRequest({
        requestId: event.requestId,
        reasonCode: 'decline',
      });
      this.#emitError(
        'Mobile Wallet Adapter',
        'Complete or dismiss the open wallet approval prompt before starting a new connection.'
      );

      return;
    }

    const activeLabel = deps.getActiveAccountLabel(activeAddress);
    const storeRequestId = dappRequestStore.nextRequestId();
    const isSiwsAuthorize = event.signInPayload !== null && event.signInPayload !== undefined;
    const modalMethod: DappRequestMethod = isSiwsAuthorize ? 'signIn' : 'connect';

    this.#activeSessionModalMap.set(event.sessionToken, {
      storeRequestId,
      method: modalMethod,
      nativeRequestId: event.requestId,
    });

    try {
      if (isSiwsAuthorize && event.signInPayload) {
        const signInInput = toSignInInput(event.signInPayload);

        const result = await dappRequestStore.requestAndWait({
          id: storeRequestId,
          origin: hostname,
          originUrl,
          transport: 'mwa',
          verifyInfo,
          method: 'signIn',
          params: { signInInput },
        });

        // SAFETY: `method: 'signIn'` resolves `SerializedSiwsOutput` from `useDappSignRequest`.
        const siwsOutput = result as SerializedSiwsOutput;

        const siwsPubKeyBase64 = bytesToBase64(
          base58ToBytes(siwsOutput.account.publicKeyBase58)
        );

        const siwsSignatureBase64 = bytesToBase64(
          base58ToBytes(siwsOutput.signatureBase58)
        );

        await nativeMwaBridge.resolveAuthorize({
          requestId: event.requestId,
          publicKeyBase64: siwsPubKeyBase64,
          displayAddress: siwsOutput.account.address,
          accountLabel: activeLabel,
          chains: MWA_SUPPORTED_CHAINS,
          features: MWA_ACCOUNT_OPTIONAL_FEATURES,
          signInResult: {
            publicKeyBase64: siwsPubKeyBase64,
            signedMessageBase64: siwsOutput.signedMessageBase64,
            signatureBase64: siwsSignatureBase64,
            signatureType: siwsOutput.signatureType,
          },
        });

        await this.#persistSealedProvenance(
          event,
          hostname,
          verifyInfo,
          siwsOutput.account.address
        );

        return;
      }

      const connectResult = await dappRequestStore.requestAndWait({
        id: storeRequestId,
        origin: hostname,
        originUrl,
        transport: 'mwa',
        verifyInfo,
        method: 'connect',
        params: {},
      });

      // SAFETY: `method: 'connect'` resolves `DappConnectResult` from `ConnectWalletModal`.
      const approved = connectResult as DappConnectResult;
      const pubKeyBytes = base58ToBytes(approved.publicKey);

      await nativeMwaBridge.resolveAuthorize({
        requestId: event.requestId,
        publicKeyBase64: bytesToBase64(pubKeyBytes),
        displayAddress: approved.publicKey,
        accountLabel: activeLabel,
        chains: MWA_SUPPORTED_CHAINS,
        features: MWA_ACCOUNT_OPTIONAL_FEATURES,
        signInResult: null,
      });

      await this.#persistSealedProvenance(event, hostname, verifyInfo, approved.publicKey);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Authorization declined.';
      await nativeMwaBridge.rejectRequest({
        requestId: event.requestId,
        reasonCode: 'decline',
      });

      if (!isUserRejectionMessage(message)) {
        console.error('[MwaService] Authorize failed:', message);
        this.#emitError('Sign-In / Connect Blocked', message);
      }
    } finally {
      this.#activeSessionModalMap.delete(event.sessionToken);
      void this.refreshAuthorizedDapps();
    }
  }

  async #handleSignMessages(event: MwaNativeRequestEvent): Promise<void> {
    const deps = await resolveRuntimeDeps();
    const payloadsBase64 = event.payloadsBase64 ?? [];

    if (payloadsBase64.length === 0) {
      await nativeMwaBridge.rejectRequest({
        requestId: event.requestId,
        reasonCode: 'invalid_payloads',
        validMask: [],
      });

      return;
    }

    const activeAddress = await deps.getActiveAddress();

    if (!activeAddress) {
      await nativeMwaBridge.rejectRequest({
        requestId: event.requestId,
        reasonCode: 'authorization_not_valid',
      });

      return;
    }

    const authorizedBase64 = event.authorizedAddressesBase64 ?? [];
    const activePubKeyBase64Check = bytesToBase64(base58ToBytes(activeAddress));
    const requestedAddressesBase64 = event.addressesBase64 ?? [activePubKeyBase64Check];

    const everyRequestedAddressIsActive =
      requestedAddressesBase64.length > 0 &&
      requestedAddressesBase64.every((addr) => addr === activePubKeyBase64Check);

    if (
      !everyRequestedAddressIsActive ||
      (authorizedBase64.length > 0 && !authorizedBase64.includes(activePubKeyBase64Check))
    ) {
      await nativeMwaBridge.rejectRequest({
        requestId: event.requestId,
        reasonCode: 'authorization_not_valid',
      });
      this.#emitError(
        'Mobile Wallet Adapter',
        'Requested signer address is not authorized for the active wallet account. Reconnect in the dApp.'
      );

      return;
    }

    const decodedPayloads: Uint8Array[] = [];
    const validityMask: boolean[] = [];
    let smugglingReason: string | null = null;

    for (const encoded of payloadsBase64) {
      try {
        const bytes = base64ToBytes(encoded);
        assertNotDisguisedTransaction(bytes, activeAddress);
        decodedPayloads.push(bytes);
        validityMask.push(true);
      } catch (err: unknown) {
        decodedPayloads.push(new Uint8Array(0));
        validityMask.push(false);
        smugglingReason =
          err instanceof Error
            ? err.message
            : 'Blocked disguised Solana transaction inside message signing request.';
      }
    }

      if (validityMask.some((valid) => !valid)) {
      await nativeMwaBridge.rejectRequest({
        requestId: event.requestId,
        reasonCode: 'invalid_payloads',
        validMask: validityMask,
      });
      this.#emitError(
        'Security Alert — Disguised Transaction Blocked',
        smugglingReason ?? 'Blocked disguised Solana transaction inside MWA sign_messages.'
      );

      return;
    }

    if (dappRequestStore.hasPendingRequests()) {
      await nativeMwaBridge.rejectRequest({
        requestId: event.requestId,
        reasonCode: 'decline',
      });
      this.#emitError(
        'Mobile Wallet Adapter',
        'Complete or dismiss the open wallet approval prompt first.'
      );

      return;
    }

    const { hostname, originUrl } = parseOriginInfo(
      event.identityUri,
      event.identityName,
      event.callingPackage
    );

    const verifyInfo = this.#buildVerifyInfo(event, originUrl);
    const storeRequestId = dappRequestStore.nextRequestId();

    this.#activeSessionModalMap.set(event.sessionToken, {
      storeRequestId,
      method: 'signMessage',
      nativeRequestId: event.requestId,
    });

    try {
      const signedPayloadsBase64: string[] = [];

      if (decodedPayloads.length === 1) {
        const singleResult = await dappRequestStore.requestAndWait({
          id: storeRequestId,
          origin: hostname,
          originUrl,
          transport: 'mwa',
          verifyInfo,
          method: 'signMessage',
          params: { message: Array.from(decodedPayloads[0]) },
        });

        // SAFETY: Single-message `signMessage` resolves `DappSignMessageResult`.
        const signed = singleResult as DappSignMessageResult;
        const sigBytes = base58ToBytes(signed.signature);
        const perAddressSigs = requestedAddressesBase64.map(() => sigBytes);
        const combined = appendSignaturesToMessage(decodedPayloads[0], perAddressSigs);
        signedPayloadsBase64.push(bytesToBase64(combined));
      } else {
        const batchResult = await dappRequestStore.requestAndWait({
          id: storeRequestId,
          origin: hostname,
          originUrl,
          transport: 'mwa',
          verifyInfo,
          method: 'signMessage',
          params: { messages: decodedPayloads.map((bytes) => Array.from(bytes)) },
        });

        // SAFETY: Batch `signMessage` with `params.messages` resolves `DappSignAllMessagesResult`.
        const signedBatch = batchResult as DappSignAllMessagesResult;

        for (let i = 0; i < decodedPayloads.length; i += 1) {
          const sigBytes = base58ToBytes(signedBatch.signatures[i]);
          const perAddressSigs = requestedAddressesBase64.map(() => sigBytes);
          const combined = appendSignaturesToMessage(decodedPayloads[i], perAddressSigs);
          signedPayloadsBase64.push(bytesToBase64(combined));
        }
      }

      await nativeMwaBridge.resolveSignPayloads(event.requestId, signedPayloadsBase64);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Message signing declined.';
      await nativeMwaBridge.rejectRequest({
        requestId: event.requestId,
        reasonCode: 'decline',
      });

      if (!isUserRejectionMessage(message)) {
        console.error('[MwaService] sign_messages failed:', message);
        this.#emitError('Message Signing Blocked', message);
      }
    } finally {
      this.#activeSessionModalMap.delete(event.sessionToken);
    }
  }

  async #handleSignTransactions(event: MwaNativeRequestEvent): Promise<void> {
    const deps = await resolveRuntimeDeps();
    const payloadsBase64 = event.payloadsBase64 ?? [];
    const activeAddress = await deps.getActiveAddress();

    if (!activeAddress) {
      await nativeMwaBridge.rejectRequest({
        requestId: event.requestId,
        reasonCode: 'authorization_not_valid',
      });

      return;
    }

    const authorizedBase64 = event.authorizedAddressesBase64 ?? [];
    const activePubKeyBase64Check = bytesToBase64(base58ToBytes(activeAddress));
    const requestedAddressesBase64 = event.addressesBase64 ?? [activePubKeyBase64Check];

    const everyRequestedAddressIsActive =
      requestedAddressesBase64.length > 0 &&
      requestedAddressesBase64.every((addr) => addr === activePubKeyBase64Check);

    if (
      !everyRequestedAddressIsActive ||
      (authorizedBase64.length > 0 && !authorizedBase64.includes(activePubKeyBase64Check))
    ) {
      await nativeMwaBridge.rejectRequest({
        requestId: event.requestId,
        reasonCode: 'authorization_not_valid',
      });
      this.#emitError(
        'Mobile Wallet Adapter',
        'Requested signer address is not authorized for the active wallet account. Reconnect in the dApp.'
      );

      return;
    }

    const validityMask = computeTransactionValidityMask(payloadsBase64, activeAddress);

    if (payloadsBase64.length === 0 || validityMask.some((valid) => !valid)) {
      await nativeMwaBridge.rejectRequest({
        requestId: event.requestId,
        reasonCode: 'invalid_payloads',
        validMask: validityMask,
      });
      this.#emitError(
        'Invalid Transaction Request',
        'One or more transactions could not be decoded or did not list your wallet as a signer.'
      );

      return;
    }

    if (dappRequestStore.hasPendingRequests()) {
      await nativeMwaBridge.rejectRequest({
        requestId: event.requestId,
        reasonCode: 'decline',
      });
      this.#emitError(
        'Mobile Wallet Adapter',
        'Complete or dismiss the open wallet approval prompt first.'
      );

      return;
    }

    const { hostname, originUrl } = parseOriginInfo(
      event.identityUri,
      event.identityName,
      event.callingPackage
    );

    const verifyInfo = this.#buildVerifyInfo(event, originUrl);
    const storeRequestId = dappRequestStore.nextRequestId();
    const isBatch = payloadsBase64.length > 1;
    const modalMethod: DappRequestMethod = isBatch ? 'signAllTransactions' : 'signTransaction';

    this.#activeSessionModalMap.set(event.sessionToken, {
      storeRequestId,
      method: modalMethod,
      nativeRequestId: event.requestId,
    });

    try {
      if (isBatch) {
        const result = await dappRequestStore.requestAndWait({
          id: storeRequestId,
          origin: hostname,
          originUrl,
          transport: 'mwa',
          verifyInfo,
          method: 'signAllTransactions',
          params: { transactions: payloadsBase64 },
        });

        // SAFETY: `signAllTransactions` resolves `string[]` of Base64 signed transactions.
        const signedBatch = result as string[];
        await nativeMwaBridge.resolveSignPayloads(event.requestId, signedBatch);

        return;
      }

      const single = await dappRequestStore.requestAndWait({
        id: storeRequestId,
        origin: hostname,
        originUrl,
        transport: 'mwa',
        verifyInfo,
        method: 'signTransaction',
        params: { transaction: payloadsBase64[0] },
      });

      // SAFETY: `signTransaction` resolves `DappSignTransactionResult`.
      const signedSingle = single as DappSignTransactionResult;
      await nativeMwaBridge.resolveSignPayloads(event.requestId, [
        signedSingle.signedTransactionBase64,
      ]);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Transaction signing declined.';
      await nativeMwaBridge.rejectRequest({
        requestId: event.requestId,
        reasonCode: 'decline',
      });

      if (!isUserRejectionMessage(message)) {
        console.error('[MwaService] sign_transactions failed:', message);
        this.#emitError('Transaction Signing Failed', message);
      }
    } finally {
      this.#activeSessionModalMap.delete(event.sessionToken);
    }
  }

  async #handleSignAndSendTransactions(event: MwaNativeRequestEvent): Promise<void> {
    const deps = await resolveRuntimeDeps();
    const payloadsBase64 = event.payloadsBase64 ?? [];
    const activeAddress = await deps.getActiveAddress();

    if (!activeAddress) {
      await nativeMwaBridge.rejectRequest({
        requestId: event.requestId,
        reasonCode: 'authorization_not_valid',
      });

      return;
    }

    const authorizedBase64 = event.authorizedAddressesBase64 ?? [];
    const activePubKeyBase64Check = bytesToBase64(base58ToBytes(activeAddress));
    const requestedAddressesBase64 = event.addressesBase64 ?? [activePubKeyBase64Check];

    const everyRequestedAddressIsActive =
      requestedAddressesBase64.length > 0 &&
      requestedAddressesBase64.every((addr) => addr === activePubKeyBase64Check);

    if (
      !everyRequestedAddressIsActive ||
      (authorizedBase64.length > 0 && !authorizedBase64.includes(activePubKeyBase64Check))
    ) {
      await nativeMwaBridge.rejectRequest({
        requestId: event.requestId,
        reasonCode: 'authorization_not_valid',
      });
      this.#emitError(
        'Mobile Wallet Adapter',
        'Requested signer address is not authorized for the active wallet account. Reconnect in the dApp.'
      );

      return;
    }

    const validityMask = computeTransactionValidityMask(payloadsBase64, activeAddress);

    if (payloadsBase64.length === 0 || validityMask.some((valid) => !valid)) {
      await nativeMwaBridge.rejectRequest({
        requestId: event.requestId,
        reasonCode: 'invalid_payloads',
        validMask: validityMask,
      });
      this.#emitError(
        'Invalid Transaction Request',
        'One or more transactions could not be decoded or did not list your wallet as a signer.'
      );

      return;
    }

    if (dappRequestStore.hasPendingRequests()) {
      await nativeMwaBridge.rejectRequest({
        requestId: event.requestId,
        reasonCode: 'decline',
      });
      this.#emitError(
        'Mobile Wallet Adapter',
        'Complete or dismiss the open wallet approval prompt first.'
      );

      return;
    }

    const { hostname, originUrl } = parseOriginInfo(
      event.identityUri,
      event.identityName,
      event.callingPackage
    );

    const verifyInfo = this.#buildVerifyInfo(event, originUrl);
    const storeRequestId = dappRequestStore.nextRequestId();
    const commitment = normalizeCommitment(event.commitment);

    const sendOptions = {
      skipPreflight: event.skipPreflight ?? undefined,
      maxRetries: event.maxRetries ?? undefined,
      minContextSlot: event.minContextSlot ?? undefined,
      commitment,
    };

    const isBatch = payloadsBase64.length > 1;

    const modalMethod: DappRequestMethod = isBatch
      ? 'signAllTransactions'
      : 'signAndSendTransaction';

    this.#activeSessionModalMap.set(event.sessionToken, {
      storeRequestId,
      method: modalMethod,
      nativeRequestId: event.requestId,
    });

    try {
      if (!isBatch) {
        const singleSigResult = await dappRequestStore.requestAndWait({
          id: storeRequestId,
          origin: hostname,
          originUrl,
          transport: 'mwa',
          verifyInfo,
          method: 'signAndSendTransaction',
          params: {
            transaction: payloadsBase64[0],
            options: sendOptions,
          },
        });

        // SAFETY: `signAndSendTransaction` resolves the Base58 transaction signature `string`.
        const signatureBase58 = singleSigResult as string;
        const signatureBase64 = bytesToBase64(base58ToBytes(signatureBase58));
        await nativeMwaBridge.resolveSignAndSendTransactions(event.requestId, [signatureBase64]);

        return;
      }

      const signedBatchResult = await dappRequestStore.requestAndWait({
        id: storeRequestId,
        origin: hostname,
        originUrl,
        transport: 'mwa',
        verifyInfo,
        method: 'signAllTransactions',
        params: { transactions: payloadsBase64 },
      });

      // SAFETY: `signAllTransactions` resolves `string[]` of Base64 signed transactions.
      const signedBatch = signedBatchResult as string[];

      const submittedSignaturesBase64: (string | null)[] = Array.from(
        { length: signedBatch.length },
        () => null
      );

      try {
        for (let idx = 0; idx < signedBatch.length; idx += 1) {
          const sigBase58 = await deps.sendTransaction(signedBatch[idx], {
            skipPreflight: sendOptions.skipPreflight,
            maxRetries: sendOptions.maxRetries,
            minContextSlot: sendOptions.minContextSlot,
            preflightCommitment: sendOptions.commitment,
          });

          submittedSignaturesBase64[idx] = bytesToBase64(base58ToBytes(sigBase58));

          if (
            event.waitForCommitmentToSendNextTransaction === true &&
            idx < signedBatch.length - 1
          ) {
            await waitForSignatureCommitment(
              deps,
              sigBase58,
              sendOptions.commitment ?? 'confirmed'
            );
          }
        }
      } catch (broadcastErr: unknown) {
        const reason =
          broadcastErr instanceof Error
            ? broadcastErr.message
            : 'Failed submitting one or more signed transactions to Solana RPC.';

        console.error('[MwaService] Partial/failed RPC submission in sign_and_send:', reason);
        await nativeMwaBridge.rejectRequest({
          requestId: event.requestId,
          reasonCode: 'not_submitted',
          submittedSignaturesBase64,
        });
        this.#emitError('Transaction Broadcast Failed', reason);

        return;
      }

      const finalizedSigs: string[] = [];

      for (const sig of submittedSignaturesBase64) {
        if (sig !== null) {
          finalizedSigs.push(sig);
        }
      }

      await nativeMwaBridge.resolveSignAndSendTransactions(event.requestId, finalizedSigs);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Transaction signing declined.';
      await nativeMwaBridge.rejectRequest({
        requestId: event.requestId,
        reasonCode: 'decline',
      });

      if (!isUserRejectionMessage(message)) {
        console.error('[MwaService] sign_and_send_transactions failed:', message);
        this.#emitError('Transaction Failed', message);
      }
    } finally {
      this.#activeSessionModalMap.delete(event.sessionToken);
    }
  }

  async #persistSealedProvenance(
    event: MwaNativeRequestEvent,
    hostname: string,
    verifyInfo: DappVerifyInfo,
    publicKey: string
  ): Promise<void> {
    if (!nativeMwaBridge.isAvailable()) {
      return;
    }

    try {
      await mwaAuthStorage.recordAuthorization({
        identityKey: buildIdentityKey(event.identityName, event.identityUri),
        name: event.identityName ?? hostname,
        uri: event.identityUri ?? '',
        hostname,
        callingPackage: event.callingPackage ?? null,
        associationSource: event.associationSource ?? 'local-browser',
        verifyValidation: verifyInfo.verifyValidation ?? 'UNKNOWN',
        isLocallyVerifiedHttpsOrigin: verifyInfo.isLocallyVerifiedHttpsOrigin,
        publicKey,
        authorizedAt: Date.now(),
      });
    } catch (err: unknown) {
      console.error(
        '[MwaService] Failed sealing MWA provenance record:',
        err instanceof Error ? err.message : String(err)
      );
    }
  }
}

export const mwaService = new MwaService();
