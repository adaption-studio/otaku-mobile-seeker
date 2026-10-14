import { APICallError } from 'ai';

import { ApiError } from '@/services/api/apiError';

export function chatResponseErrorMessage(cause: Error): string {
  const status = cause instanceof ApiError ? cause.status
    : APICallError.isInstance(cause) ? cause.statusCode : undefined;

  switch (status) {
    case 401:
    case 403:
      return 'Please unlock your wallet to continue chatting.';
    case 429:
      return 'The assistant is receiving too many requests. Please wait a moment and try again.';
    case 413:
      return 'This message is too large. Please try a smaller image.';
    default:
      return 'The response could not be completed. Please try again.';
  }
}
