import { DefaultChatTransport, type HttpChatTransportInitOptions, type UIMessage } from 'ai';

import { prepareChatMessages } from './chatProtocol';

export function createChatTransport(options: HttpChatTransportInitOptions<UIMessage>) {
  return new DefaultChatTransport({
    ...options,
    prepareSendMessagesRequest: ({ id, messages, messageId }) => ({
      body: {
        id,
        messages: prepareChatMessages(messages),
        // The mobile backend accepts submit-message for retries as well.
        trigger: 'submit-message',
        messageId,
      },
    }),
  });
}
