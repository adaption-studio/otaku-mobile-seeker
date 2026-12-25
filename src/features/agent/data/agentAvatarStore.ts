import { z } from 'zod';

import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage } from '@/services/storage/nonSecretStorage';
import { walletAccountService } from '@/services/wallet/walletAccountService';
import {
  AGENT_MARK_COLORS,
  RACCOON_FORMS,
  type RaccoonForm,
} from './agentStrategies';

export interface AgentAvatarAppearance {
  readonly form: RaccoonForm;
  readonly color: string;
}

const appearanceSchema = z.object({
  form: z.enum(['squircle', 'boxy', 'roundy', 'wide', 'cloud']),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/u),
});

const appearanceStoreSchema = z.object({
  walletAddress: z.string(),
  byAgentId: z.record(z.string(), appearanceSchema),
});

function deterministicAppearance(seed: string): AgentAvatarAppearance {
  let hash = 0;

  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }

  const formEntry = RACCOON_FORMS[hash % RACCOON_FORMS.length] ?? RACCOON_FORMS[0];

  const colorEntry =
    AGENT_MARK_COLORS[(hash >>> 3) % AGENT_MARK_COLORS.length] ?? AGENT_MARK_COLORS[3];

  return {
    form: formEntry.id,
    color: colorEntry.value,
  };
}

function readMap(): Record<string, AgentAvatarAppearance> {
  const activeAddress = walletAccountService.getActiveAddress();

  if (activeAddress === null || activeAddress.length === 0) {
    return {};
  }

  const raw = nonSecretStorage.getString(StorageKeys.agentAvatarPreferences);

  if (raw === undefined || raw.length === 0) {
    return {};
  }

  try {
    const parsed = appearanceStoreSchema.safeParse(JSON.parse(raw));

    if (!parsed.success || parsed.data.walletAddress !== activeAddress) {
      return {};
    }

    return parsed.data.byAgentId;
  } catch {
    return {};
  }
}

export function getAgentAvatarAppearance(agentId: string): AgentAvatarAppearance {
  const stored = readMap()[agentId];

  if (stored !== undefined) {
    return stored;
  }

  return deterministicAppearance(agentId || 'otaku-agent');
}

export function saveAgentAvatarAppearance(
  agentId: string,
  appearance: AgentAvatarAppearance,
): void {
  const activeAddress = walletAccountService.getActiveAddress();

  if (activeAddress === null || activeAddress.length === 0 || agentId.length === 0) {
    return;
  }

  const current = readMap();

  const next = {
    ...current,
    [agentId]: appearance,
  };

  nonSecretStorage.setString(
    StorageKeys.agentAvatarPreferences,
    JSON.stringify({
      walletAddress: activeAddress,
      byAgentId: next,
    }),
  );
}
