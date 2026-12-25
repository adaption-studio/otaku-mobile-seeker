import type { OtakuCard } from '@/features/chat/domain/structuredOutputSchema';
import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { ignoreResponse, parseJsonBody } from '@/services/api/json';

/** Agent contracts (mirror `agentController.ts` + `agentOrchestratorMapper.ts`). */
export type AgentDeploymentStatus = 'deploying' | 'active' | 'failed' | 'stopped';

export interface AgentSummary {
  id: string;
  name: string;
  walletAddress: string;
  status: AgentDeploymentStatus;
  createdAt: string;
  deploymentLabel?: string;
}

export interface AgentConfig {
  agentId: string;
  agentName: string;
  systemInstruction: string;
  walletAddress: string;
  watchWallets: string[];
  watchTwitter: string[];
  deploymentStatus?: AgentDeploymentStatus;
  deploymentLabel?: string;
}

export interface AgentAction {
  id: string;
  type: string;
  message: string | null;
  timestamp: string;
  txSignature?: string;
  card?: OtakuCard | null;
}

export interface WithdrawAgentInput {
  mint?: string;
  amountDecimal: string;
}

export interface WithdrawAgentResult {
  txSignature: string;
  recipient: string;
  mint: string;
  amountDecimal: string;
}

export interface CreateAgentInput {
  agentName: string;
  systemInstruction: string;
  watchWallets: string[];
  watchTwitter: string[];
  taskConfig?: Record<string, string>;
}

interface AgentSummaryDto {
  id: string;
  name: string;
  walletAddress: string;
  status: string;
  createdAt: string;
  deploymentUiLabel?: string;
}

interface ListAgentsEnvelope {
  success?: boolean;
  agents?: AgentSummaryDto[];
}

interface ConfigEnvelope {
  success?: boolean;
  agent_id?: string;
  agent_name?: string;
  system_instruction?: string;
  wallet_address?: string;
  watch_wallets?: string[];
  watch_twitter?: string[];
  deployment_status?: string;
  deployment_ui_label?: string;
}

interface ActionsEnvelope {
  success?: boolean;
  actions?: Array<{
    id?: string;
    type?: string;
    message?: string;
    timestamp?: string;
    txSignature?: string;
    card?: OtakuCard | null;
  }>;
}

interface CreateAgentEnvelope {
  success?: boolean;
  agent?: AgentSummaryDto;
}

function toDeploymentStatus(raw: string): AgentDeploymentStatus {
  if (raw === 'active' || raw === 'failed' || raw === 'stopped' || raw === 'deploying') {
    return raw;
  }

  return 'deploying';
}

function mapSummary(dto: AgentSummaryDto): AgentSummary {
  return {
    id: dto.id,
    name: dto.name,
    walletAddress: dto.walletAddress,
    status: toDeploymentStatus(dto.status),
    createdAt: dto.createdAt,
    deploymentLabel: dto.deploymentUiLabel,
  };
}

export async function listAgents(): Promise<AgentSummary[]> {
  const envelope = await apiClient.request<ListAgentsEnvelope, undefined>({
    method: 'GET',
    path: Endpoints.agents.base,
    auth: true,
    parse: parseJsonBody<ListAgentsEnvelope>,
  });

  return (envelope.agents ?? []).map(mapSummary);
}

export async function createAgent(input: CreateAgentInput): Promise<AgentSummary> {
  const envelope = await apiClient.request<CreateAgentEnvelope, CreateAgentInput>({
    method: 'POST',
    path: Endpoints.agents.create,
    body: input,
    auth: true,
    retry: false,
    timeoutMs: 60_000,
    parse: parseJsonBody<CreateAgentEnvelope>,
  });

  if (envelope.agent === undefined) {
    throw new Error('The agent service did not return the deployed agent.');
  }

  return mapSummary(envelope.agent);
}

export async function getAgentConfig(agentId: string): Promise<AgentConfig> {
  const envelope = await apiClient.request<ConfigEnvelope, undefined>({
    method: 'GET',
    path: `${Endpoints.agents.base}/${encodeURIComponent(agentId)}/config`,
    auth: true,
    parse: parseJsonBody<ConfigEnvelope>,
  });

  if (envelope.agent_id === undefined || envelope.wallet_address === undefined) {
    throw new Error('The agent config response was incomplete.');
  }

  return {
    agentId: envelope.agent_id,
    agentName: envelope.agent_name ?? '',
    systemInstruction: envelope.system_instruction ?? '',
    walletAddress: envelope.wallet_address,
    watchWallets: envelope.watch_wallets ?? [],
    watchTwitter: envelope.watch_twitter ?? [],
    deploymentStatus: envelope.deployment_status === undefined ? undefined : toDeploymentStatus(envelope.deployment_status),
    deploymentLabel: envelope.deployment_ui_label,
  };
}

export async function getAgentActions(agentId: string, limit = 50): Promise<AgentAction[]> {
  const envelope = await apiClient.request<ActionsEnvelope, undefined>({
    method: 'GET',
    path: `${Endpoints.agents.base}/${encodeURIComponent(agentId)}/actions`,
    query: { limit },
    auth: true,
    parse: parseJsonBody<ActionsEnvelope>,
  });

  return (envelope.actions ?? []).map((action, index) => ({
    id: action.id ?? `${agentId}-action-${index}`,
    type: action.type ?? 'thought',
    message: action.message ?? null,
    timestamp: action.timestamp ?? new Date().toISOString(),
    txSignature: action.txSignature,
    card: action.card ?? null,
  }));
}

export async function signalAgent(agentId: string, signal: { type: string; [key: string]: string }): Promise<void> {
  await apiClient.request<void, typeof signal>({
    method: 'POST',
    path: `${Endpoints.agents.base}/${encodeURIComponent(agentId)}/signal`,
    body: signal,
    auth: true,
    retry: false,
    parse: ignoreResponse,
  });
}

export async function deleteAgent(agentId: string): Promise<void> {
  await apiClient.request<void, undefined>({
    method: 'DELETE',
    path: `${Endpoints.agents.base}/${encodeURIComponent(agentId)}`,
    auth: true,
    retry: false,
    parse: ignoreResponse,
  });
}

interface WithdrawEnvelope {
  success?: boolean;
  txSignature?: string;
  recipient?: string;
  mint?: string;
  amountDecimal?: string;
}

export async function withdrawAgent(
  agentId: string,
  input: WithdrawAgentInput,
): Promise<WithdrawAgentResult> {
  const envelope = await apiClient.request<WithdrawEnvelope, WithdrawAgentInput>({
    method: 'POST',
    path: `${Endpoints.agents.base}/${encodeURIComponent(agentId)}/withdraw`,
    body: input,
    auth: true,
    retry: false,
    idempotencyKey: apiClient.newIdempotencyKey(),
    parse: parseJsonBody<WithdrawEnvelope>,
  });

  if (
    envelope.txSignature === undefined ||
    envelope.recipient === undefined ||
    envelope.mint === undefined ||
    envelope.amountDecimal === undefined
  ) {
    throw new Error('The agent withdraw response was incomplete.');
  }

  return {
    txSignature: envelope.txSignature,
    recipient: envelope.recipient,
    mint: envelope.mint,
    amountDecimal: envelope.amountDecimal,
  };
}
