import { z } from 'zod';

import { Endpoints, request } from '@/services/api';

const pluginAuthModeSchema = z.enum(['none', 'bearer', 'api_key_header']);

const pluginSignInMethodSchema = z.enum(['api_key', 'oauth']);

const pluginCategorySchema = z.enum(['payments', 'analytics', 'productivity', 'custom']);

const pluginStatusSchema = z.enum(['active', 'drift_detected', 'error']);

const pluginCatalogItemSchema = z.object({
  slug: z.string(),
  displayName: z.string(),
  provider: z.string(),
  category: pluginCategorySchema,
  description: z.string(),
  defaultMcpUrl: z.string(),
  authMode: pluginAuthModeSchema,
  authHeaderName: z.string().optional(),
  signInMethods: z.array(pluginSignInMethodSchema),
  credentialHint: z.string().optional(),
  iconUrl: z.string(),
  iconDarkUrl: z.string(),
  docsUrl: z.string(),
});

const connectedPluginToolSchema = z.object({
  id: z.string(),
  remoteToolName: z.string(),
  namespacedName: z.string(),
  description: z.string(),
  requiresApproval: z.boolean(),
  enabled: z.boolean(),
});

const connectedPluginSchema = z.object({
  id: z.string(),
  slug: z.string(),
  displayName: z.string(),
  mcpUrl: z.string(),
  allowedHost: z.string(),
  authMode: pluginAuthModeSchema,
  gatewayMode: z.enum(['t3n', 'direct_https']),
  status: pluginStatusSchema,
  enabled: z.boolean(),
  tools: z.array(connectedPluginToolSchema),
});

const catalogResponseSchema = z.object({
  plugins: z.array(pluginCatalogItemSchema).default([]),
});

const connectedListResponseSchema = z.object({
  plugins: z.array(connectedPluginSchema).default([]),
});

const startOAuthResponseSchema = z.object({
  authorizeUrl: z.string(),
  state: z.string(),
  expiresInSeconds: z.number(),
});

const singlePluginResponseSchema = z.object({
  plugin: connectedPluginSchema,
});

const syncPluginResponseSchema = z.object({
  plugin: connectedPluginSchema,
  driftDetected: z.boolean(),
});

const disconnectResponseSchema = z.object({
  deleted: z.boolean().default(false),
});

export type PluginAuthMode = z.infer<typeof pluginAuthModeSchema>;

export type PluginSignInMethod = z.infer<typeof pluginSignInMethodSchema>;

export type PluginCategory = z.infer<typeof pluginCategorySchema>;

export type PluginStatus = z.infer<typeof pluginStatusSchema>;

export type PluginCatalogItem = z.infer<typeof pluginCatalogItemSchema>;

export type ConnectedPluginTool = z.infer<typeof connectedPluginToolSchema>;

export type ConnectedPlugin = z.infer<typeof connectedPluginSchema>;

export type StartOAuthResult = z.infer<typeof startOAuthResponseSchema>;

export interface ConnectPluginPayload {
  readonly slug: string;
  readonly displayName: string;
  readonly mcpUrl: string;
  readonly authMode: PluginAuthMode;
  readonly authHeaderName?: string;
  readonly credential?: string;
}

export async function fetchPluginCatalog(): Promise<readonly PluginCatalogItem[]> {
  return await request<readonly PluginCatalogItem[]>({
    method: 'GET',
    path: Endpoints.plugins.catalog,
    parse: (body) => catalogResponseSchema.parse(JSON.parse(body)).plugins,
  });
}

export async function fetchConnectedPlugins(): Promise<readonly ConnectedPlugin[]> {
  return await request<readonly ConnectedPlugin[]>({
    method: 'GET',
    path: Endpoints.plugins.list,
    parse: (body) => connectedListResponseSchema.parse(JSON.parse(body)).plugins,
  });
}

export async function startPluginOAuth(
  slug: string,
  returnUri = 'otakufinance://plugins/oauth-callback',
): Promise<StartOAuthResult> {
  return await request<StartOAuthResult, { slug: string; returnUri: string }>({
    method: 'POST',
    path: Endpoints.plugins.oauthStart,
    body: { slug, returnUri },
    parse: (body) => startOAuthResponseSchema.parse(JSON.parse(body)),
  });
}

export async function connectPluginWithCredential(
  payload: ConnectPluginPayload,
): Promise<ConnectedPlugin> {
  return await request<ConnectedPlugin, ConnectPluginPayload>({
    method: 'POST',
    path: Endpoints.plugins.connect,
    body: payload,
    parse: (body) => singlePluginResponseSchema.parse(JSON.parse(body)).plugin,
  });
}

export async function syncConnectedPlugin(
  pluginId: string,
): Promise<{ readonly plugin: ConnectedPlugin; readonly driftDetected: boolean }> {
  return await request<{ readonly plugin: ConnectedPlugin; readonly driftDetected: boolean }>({
    method: 'POST',
    path: Endpoints.plugins.sync(pluginId),
    parse: (body) => syncPluginResponseSchema.parse(JSON.parse(body)),
  });
}

export async function updateConnectedPlugin(
  pluginId: string,
  patch: { readonly enabled?: boolean; readonly approveDrift?: boolean },
): Promise<ConnectedPlugin> {
  return await request<
    ConnectedPlugin,
    { readonly enabled?: boolean; readonly approveDrift?: boolean }
  >({
    method: 'PATCH',
    path: Endpoints.plugins.update(pluginId),
    body: patch,
    parse: (body) => singlePluginResponseSchema.parse(JSON.parse(body)).plugin,
  });
}

export async function disconnectConnectedPlugin(pluginId: string): Promise<boolean> {
  return await request<boolean>({
    method: 'DELETE',
    path: Endpoints.plugins.disconnect(pluginId),
    parse: (body) => disconnectResponseSchema.parse(JSON.parse(body)).deleted,
  });
}
