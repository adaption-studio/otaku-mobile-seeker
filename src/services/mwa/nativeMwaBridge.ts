export type MwaSignInPayloadDto = {
  domain?: string | null;
  address?: string | null;
  addressBase64?: string | null;
  statement?: string | null;
  uri?: string | null;
  version?: string | null;
  chainId?: string | null;
  nonce?: string | null;
  issuedAt?: string | null;
  expirationTime?: string | null;
  notBefore?: string | null;
  requestId?: string | null;
  resources?: readonly string[] | null;
};

export type MwaRejectReasonCode =
  | 'decline'
  | 'cluster_not_supported'
  | 'authorization_not_valid'
  | 'too_many_payloads'
  | 'invalid_payloads'
  | 'not_submitted'
  | 'internal_error';

export type MwaNativeRequestMethod =
  | 'authorize'
  | 'sign_transactions'
  | 'sign_messages'
  | 'sign_and_send_transactions';

export type MwaNativeRequestEvent = {
  requestId: string;
  sessionToken: string;
  method: MwaNativeRequestMethod;
  identityName?: string | null;
  identityUri?: string | null;
  iconRelativeUri?: string | null;
  chain?: string | null;
  cluster?: string | null;
  features?: string[] | null;
  addresses?: string[] | null;
  signInPayload?: MwaSignInPayloadDto | null;
  authorizationScope?: string | null;
  verifyValidation?: 'VALID' | 'INVALID' | 'UNKNOWN' | null;
  isLocallyVerifiedHttpsOrigin?: boolean | null;
  verifiedOriginUrl?: string | null;
  associationSource?: string | null;
  callingPackage?: string | null;
  addressesBase64?: string[] | null;
  authorizedAddressesBase64?: string[] | null;
  payloadsBase64?: string[] | null;
  minContextSlot?: number | null;
  commitment?: string | null;
  skipPreflight?: boolean | null;
  maxRetries?: number | null;
  waitForCommitmentToSendNextTransaction?: boolean | null;
};

export type MwaSessionTerminatedEvent = {
  sessionToken: string;
};

export type MwaErrorEvent = {
  title: string;
  message: string;
};

export type MwaSignInResultDto = {
  publicKeyBase64: string;
  signedMessageBase64: string;
  signatureBase64: string;
  signatureType: string;
};

export type MwaAuthorizedDappDto = {
  identityKey: string;
  name: string;
  uri: string;
  iconRelativeUri: string;
  chain: string;
  scope: string;
  issuedAt: number;
  expiresAt: number;
  displayAddress: string;
};

export type NativeMwaEventSubscription = {
  remove(): void;
};

export interface NativeMobileWalletAdapterBridge {
  consumePendingRequest(): Promise<MwaNativeRequestEvent | null>;
  resolveAuthorize(
    requestId: string,
    publicKeyBase64: string,
    displayAddress: string,
    accountLabel: string,
    chains: string[],
    features: string[],
    signInResult: MwaSignInResultDto | null
  ): Promise<boolean>;
  resolveSignPayloads(requestId: string, signedPayloadsBase64: string[]): Promise<boolean>;
  resolveSignAndSendTransactions(requestId: string, signaturesBase64: string[]): Promise<boolean>;
  rejectRequest(
    requestId: string,
    reasonCode: MwaRejectReasonCode,
    validMask: boolean[] | null,
    submittedSignaturesBase64: (string | null)[] | null,
    errorMessage: string | null
  ): Promise<boolean>;
  listAuthorizedDapps(): Promise<MwaAuthorizedDappDto[]>;
  revokeAuthorizedDapp(identityKey: string): Promise<boolean>;
  clearAllAuthorizations(): Promise<boolean>;
  setActiveWalletAddress?(addressBase58: string | null): Promise<boolean>;
  addListener<TPayload>(
    eventName: string,
    listener: (event: TPayload) => void
  ): NativeMwaEventSubscription;
}

type ExpoGlobalWithMwa = {
  expo?: {
    modules?: {
      NativeMobileWalletAdapter?: NativeMobileWalletAdapterBridge;
    };
  };
};

let bridgeOverride: NativeMobileWalletAdapterBridge | null = null;

function resolveBridge(): NativeMobileWalletAdapterBridge | null {
  if (bridgeOverride !== null) {
    return bridgeOverride;
  }

  // SAFETY: Expo Modules Core registers JSI Kotlin modules on `globalThis.expo.modules`.
  // Accessing via this narrow structural type avoids importing `expo-modules-core` inside pure Bun tests.
  const expoGlobal = globalThis as ExpoGlobalWithMwa;

  return expoGlobal.expo?.modules?.NativeMobileWalletAdapter ?? null;
}

/**
 * Dependency-injection hook for E2E unit tests without `mock.module`.
 */
export function setNativeMwaBridgeForTests(
  override: NativeMobileWalletAdapterBridge | null
): void {
  bridgeOverride = override;
}

export const nativeMwaBridge = {
  isAvailable(): boolean {
    return resolveBridge() !== null;
  },

  async consumePendingRequest(): Promise<MwaNativeRequestEvent | null> {
    const bridge = resolveBridge();

    if (bridge === null) {
      return null;
    }

    return bridge.consumePendingRequest();
  },

  async resolveAuthorize(params: {
    requestId: string;
    publicKeyBase64: string;
    displayAddress: string;
    accountLabel: string;
    chains: string[];
    features: string[];
    signInResult: MwaSignInResultDto | null;
  }): Promise<boolean> {
    const bridge = resolveBridge();

    if (bridge === null) {
      throw new Error('[NativeMobileWalletAdapter] Native MWA module is unavailable');
    }

    return bridge.resolveAuthorize(
      params.requestId,
      params.publicKeyBase64,
      params.displayAddress,
      params.accountLabel,
      params.chains,
      params.features,
      params.signInResult
    );
  },

  async resolveSignPayloads(
    requestId: string,
    signedPayloadsBase64: string[]
  ): Promise<boolean> {
    const bridge = resolveBridge();

    if (bridge === null) {
      throw new Error('[NativeMobileWalletAdapter] Native MWA module is unavailable');
    }

    return bridge.resolveSignPayloads(requestId, signedPayloadsBase64);
  },

  async resolveSignAndSendTransactions(
    requestId: string,
    signaturesBase64: string[]
  ): Promise<boolean> {
    const bridge = resolveBridge();

    if (bridge === null) {
      throw new Error('[NativeMobileWalletAdapter] Native MWA module is unavailable');
    }

    return bridge.resolveSignAndSendTransactions(requestId, signaturesBase64);
  },

  async rejectRequest(params: {
    requestId: string;
    reasonCode: MwaRejectReasonCode;
    validMask?: boolean[] | null;
    submittedSignaturesBase64?: (string | null)[] | null;
    errorMessage?: string | null;
  }): Promise<boolean> {
    const bridge = resolveBridge();

    if (bridge === null) {
      return false;
    }

    return bridge.rejectRequest(
      params.requestId,
      params.reasonCode,
      params.validMask ?? null,
      params.submittedSignaturesBase64 ?? null,
      params.errorMessage ?? null
    );
  },

  async listAuthorizedDapps(): Promise<MwaAuthorizedDappDto[]> {
    const bridge = resolveBridge();

    if (bridge === null) {
      return [];
    }

    return bridge.listAuthorizedDapps();
  },

  async revokeAuthorizedDapp(identityKey: string): Promise<boolean> {
    const bridge = resolveBridge();

    if (bridge === null) {
      return false;
    }

    return bridge.revokeAuthorizedDapp(identityKey);
  },

  async clearAllAuthorizations(): Promise<boolean> {
    const bridge = resolveBridge();

    if (bridge === null) {
      return false;
    }

    return bridge.clearAllAuthorizations();
  },

  async setActiveWalletAddress(addressBase58: string | null): Promise<boolean> {
    const bridge = resolveBridge();

    if (bridge === null || !bridge.setActiveWalletAddress) {
      return false;
    }

    return bridge.setActiveWalletAddress(addressBase58);
  },

  addRequestListener(
    listener: (event: MwaNativeRequestEvent) => void
  ): NativeMwaEventSubscription | null {
    const bridge = resolveBridge();

    return bridge ? bridge.addListener('onMwaRequest', listener) : null;
  },

  addSessionTerminatedListener(
    listener: (event: MwaSessionTerminatedEvent) => void
  ): NativeMwaEventSubscription | null {
    const bridge = resolveBridge();

    return bridge ? bridge.addListener('onMwaSessionTerminated', listener) : null;
  },

  addErrorListener(
    listener: (event: MwaErrorEvent) => void
  ): NativeMwaEventSubscription | null {
    const bridge = resolveBridge();

    return bridge ? bridge.addListener('onMwaError', listener) : null;
  },

  addSessionsChangedListener(
    listener: () => void
  ): NativeMwaEventSubscription | null {
    const bridge = resolveBridge();

    return bridge ? bridge.addListener('onMwaSessionsChanged', listener) : null;
  },
};
