import type { VerifyValidationStatus } from '@/services/siws';

export const RemoteTransport = {
  WalletConnect: 'walletconnect',
} as const;

export type RemoteTransportType = (typeof RemoteTransport)[keyof typeof RemoteTransport];

/**
 * Remote connection provenance contract (strictly isolating Otaku Mobile's
 * cryptographic `connectionId` and enriched with WalletConnect's Verify API).
 *
 * Strictly separates:
 * - `connectionId`: unspoofable cryptographic session/pairing topic (the ONLY identifier
 *   permitted for session permissions, chain authorizations, and routing).
 * - `selfReported`: untrusted metadata supplied by the remote dApp (display-only).
 * - `verify`: cryptographic domain attestation from WalletConnect's Verify API (`VALID`,
 *   `INVALID`, `UNKNOWN`, `isScam`).
 */
export type OriginProvenance = {
  connectionId: string;
  transport: RemoteTransportType;
  isLocallyVerified: false;
  selfReported: {
    url?: string;
    name?: string;
    icon?: string;
    redirectNative?: string;
    redirectUniversal?: string;
  };
  verify: {
    validation: VerifyValidationStatus;
    verifiedOrigin?: string;
    isScam: boolean;
  };
};

const provenanceByConnectionId = new Map<string, OriginProvenance>();

export function stampOriginProvenance(params: {
  connectionId: string;
  transport?: RemoteTransportType;
  selfReported: OriginProvenance['selfReported'];
  verify?: Partial<OriginProvenance['verify']>;
}): OriginProvenance {
  const provenance: OriginProvenance = {
    connectionId: params.connectionId,
    transport: params.transport ?? RemoteTransport.WalletConnect,
    isLocallyVerified: false,
    selfReported: params.selfReported,
    verify: {
      validation: params.verify?.validation ?? 'UNKNOWN',
      verifiedOrigin: params.verify?.verifiedOrigin,
      isScam: params.verify?.isScam === true,
    },
  };

  provenanceByConnectionId.set(params.connectionId, provenance);

  return provenance;
}

export function getOriginProvenance(connectionId: string): OriginProvenance | undefined {
  return provenanceByConnectionId.get(connectionId);
}

export function removeOriginProvenance(connectionId: string): void {
  provenanceByConnectionId.delete(connectionId);
}

export function clearAllOriginProvenance(): void {
  provenanceByConnectionId.clear();
}
