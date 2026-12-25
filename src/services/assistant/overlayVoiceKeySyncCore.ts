import { z } from 'zod';

export const OVERLAY_VOICE_KEY_REFRESH_BUFFER_MS = 14 * 24 * 60 * 60 * 1000;

const DEFAULT_KEY_TTL_MS = 90 * 24 * 60 * 60 * 1000;

const overlayKeyMetadataSchema = z.object({
  walletAddress: z.string().min(1),
  expiresAtMs: z.number().finite(),
});

type OverlayKeyMetadata = z.infer<typeof overlayKeyMetadataSchema>;

export interface IssueVoiceKeyResponse {
  readonly success?: boolean;
  readonly apiKey?: string;
  readonly expiresAt?: string;
}

export interface OverlayVoiceKeySyncDeps {
  readonly isAndroid: () => boolean;
  readonly isNativeAssistantAvailable: () => boolean;
  readonly nowMs: () => number;
  readonly getMetadataRaw: () => string | undefined;
  readonly setMetadataRaw: (value: string) => void;
  readonly removeMetadataRaw: () => void;
  readonly ensureSessionLoaded: () => Promise<void>;
  readonly getAccessToken: () => string | null;
  readonly requestVoiceKey: () => Promise<IssueVoiceKeyResponse>;
  readonly sealCredential: (apiBaseUrl: string, apiKey: string) => Promise<boolean>;
  readonly clearSealedCredential: () => Promise<void>;
  readonly apiBaseUrl: string;
}

function readMetadata(deps: OverlayVoiceKeySyncDeps): OverlayKeyMetadata | null {
  try {
    const raw = deps.getMetadataRaw();

    if (!raw) {
      return null;
    }

    const parsed = overlayKeyMetadataSchema.safeParse(JSON.parse(raw));

    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * Pure, dependency-injected core for invisible AndroidKeyStore Voice API key
 * provisioning, rotation, and wipe on logout.
 */
export async function runOverlayVoiceKeyProvision(
  walletAddress: string,
  deps: OverlayVoiceKeySyncDeps,
): Promise<void> {
  if (!deps.isAndroid() || !deps.isNativeAssistantAvailable()) {
    return;
  }

  const trimmedAddress = walletAddress.trim();

  if (trimmedAddress.length === 0) {
    return;
  }

  const existing = readMetadata(deps);

  if (
    existing !== null &&
    existing.walletAddress === trimmedAddress &&
    existing.expiresAtMs - deps.nowMs() > OVERLAY_VOICE_KEY_REFRESH_BUFFER_MS
  ) {
    return;
  }

  await deps.ensureSessionLoaded();

  if (deps.getAccessToken() === null) {
    return;
  }

  try {
    const response = await deps.requestVoiceKey();
    const apiKey = response.apiKey?.trim();

    if (!apiKey || !apiKey.startsWith('otkv1_')) {
      return;
    }

    const sealed = await deps.sealCredential(deps.apiBaseUrl, apiKey);

    if (!sealed) {
      return;
    }

    const parsedExpiry = response.expiresAt ? Date.parse(response.expiresAt) : Number.NaN;

    const expiresAtMs = Number.isFinite(parsedExpiry)
      ? parsedExpiry
      : deps.nowMs() + DEFAULT_KEY_TTL_MS;

    deps.setMetadataRaw(JSON.stringify({ walletAddress: trimmedAddress, expiresAtMs }));
  } catch (cause: unknown) {
    // Non-fatal background provisioning; retries automatically on next app open.
    console.warn('[OverlayVoiceKeySync] Silent voice key provisioning skipped:', cause);
  }
}

export async function runClearLocalOverlayVoiceKey(deps: OverlayVoiceKeySyncDeps): Promise<void> {
  deps.removeMetadataRaw();
  await deps.clearSealedCredential();
}

