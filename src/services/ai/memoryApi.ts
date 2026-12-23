import { z } from 'zod';

import { Endpoints, request } from '@/services/api';

const memoryRecordResponseSchema = z.object({
  count: z.number().optional(),
  memory: z.record(z.string(), z.string()).default({}),
});

const deleteMemoryResponseSchema = z.object({
  cleared: z.boolean().default(false),
});

export interface AiMemoryEntry {
  readonly key: string;
  readonly value: string;
}

export interface AiMemorySnapshot {
  readonly count: number;
  readonly entries: readonly AiMemoryEntry[];
}

function toSnapshot(body: string): AiMemorySnapshot {
  const parsed = memoryRecordResponseSchema.parse(JSON.parse(body));

  const entries: AiMemoryEntry[] = Object.entries(parsed.memory).map(([key, value]) => ({
    key,
    value,
  }));

  return {
    count: parsed.count ?? entries.length,
    entries,
  };
}

export async function fetchAiMemory(): Promise<AiMemorySnapshot> {
  return await request<AiMemorySnapshot>({
    method: 'GET',
    path: Endpoints.ai.memory,
    parse: toSnapshot,
  });
}

export async function putAiMemory(key: string, value: string): Promise<AiMemorySnapshot> {
  return await request<AiMemorySnapshot, { readonly key: string; readonly value: string }>({
    method: 'PUT',
    path: Endpoints.ai.memory,
    body: { key, value },
    parse: toSnapshot,
  });
}

export async function deleteAiMemory(key?: string): Promise<boolean> {
  const path = key
    ? `${Endpoints.ai.memory}?key=${encodeURIComponent(key)}`
    : Endpoints.ai.memory;

  return await request<boolean>({
    method: 'DELETE',
    path,
    parse: (body) => deleteMemoryResponseSchema.parse(JSON.parse(body)).cleared,
  });
}
