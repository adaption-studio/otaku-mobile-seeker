import type { HttpChatTransportInitOptions, UIMessage } from 'ai';
import { fetch as expoFetch } from 'expo/fetch';

import { ApiError } from '@/services/api/apiError';
import { sessionStore } from '@/services/auth/sessionStore';
import { refreshSessionWithQueue } from '@/services/auth/sessionRefresh';

type SdkFetch = NonNullable<HttpChatTransportInitOptions<UIMessage>['fetch']>;

function checkAborted(signal?: AbortSignal | null) {
  if (!signal?.aborted) return;

  const cause = new Error('The response was stopped.');
  cause.name = 'AbortError';
  throw cause;
}

async function fetchChat(input: Parameters<SdkFetch>[0], init?: Parameters<SdkFetch>[1]) {
  await sessionStore.ensureLoaded();
  checkAborted(init?.signal);

  if (sessionStore.getAccessToken() === null) {
    throw new ApiError('Please unlock your wallet to continue chatting.', 'unauthorized', 401);
  }

  if (sessionStore.isAccessTokenExpired()) await refreshSessionWithQueue();

  const url = input instanceof Request ? input.url : String(input);

  const run = () => {
    checkAborted(init?.signal);
    const headers = new Headers(init?.headers);
    headers.set('Authorization', `Bearer ${sessionStore.getAccessToken()}`);

    return expoFetch(url, { ...init, headers, signal: init?.signal ?? undefined });
  };

  let response = await run();

  if (response.status === 401) {
    await response.body?.cancel();
    await refreshSessionWithQueue();
    response = await run();
  }

  return response;
}

// SAFETY: AI SDK uses only standard streaming fetch members supplied by Expo;
// Bun's ambient fetch preconnect/Response.textStream extensions are not used on Android.
// Expo documents this adapter: https://ai-sdk.dev/docs/getting-started/expo#wire-up-the-ui
// oxlint-disable-next-line anti-slop/no-chained-type-assertions -- Expo's fetch and Bun-augmented global fetch declarations differ.
export const authenticatedChatFetch = fetchChat as unknown as SdkFetch;
