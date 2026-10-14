import { isToolUIPart, type UIMessage } from 'ai';
import { parseJsonBody } from '@/services/api/json';

export function chatMessageText(message: UIMessage): string {
  return message.parts.flatMap((part) => part.type === 'text' ? [part.text] : []).join('');
}

/** Output.object() arrives as JSON text; expose only its user-facing content. */
export function chatDisplayText(raw: string): string {
  const text = raw.trim().replace(/^```json\s*/, '').replace(/\s*```$/, '');

  if (!text.startsWith('{')) return raw;

  // Decode complete and partial JSON string escapes without exposing the envelope.
  const content = text.match(/"content"\s*:\s*"((?:\\.|[^"\\])*)/);

  if (content) {
    let value = content[1].replace(/\\u[\da-fA-F]{0,3}$/, '');

    if (/[\uD800-\uDBFF]$/.test(value)) value = value.slice(0, -1);

    try {
      return parseJsonBody<string>(`"${value}"`);
    } catch {
      // A string escape may still be arriving; wait for the next chunk.
      return '';
    }
  }

  return '';
}

/** Mobile backend deliberately accepts text/file history, without replayed tools. */
export function prepareChatMessages(messages: UIMessage[]): UIMessage[] {
  return messages.flatMap((message, index) => {
    const parts: UIMessage['parts'] = message.parts.flatMap((part): UIMessage['parts'] => {
      if (part.type === 'text') return [{ type: 'text', text: part.text }];

      if (part.type !== 'file') return [];

      // Keep image bytes on the current turn only, like the old mobile app.
      if (index < messages.length - 1 || !/^(data:|https?:\/\/)/.test(part.url)) {
        return [{ type: 'text', text: `[Image: ${part.filename ?? 'image'}]` }];
      }

      return [part];
    });

    if (message.role === 'assistant' && !parts.some((part) => part.type === 'text' && part.text.trim())) {
      return [];
    }

    return [{ id: message.id, role: message.role, parts }];
  });
}

export function serializeChatMessage(message: UIMessage) {
  const parts: UIMessage['parts'] = message.parts.map((part) => part.type === 'file'
    ? { type: 'text', text: `[Image: ${part.filename ?? 'image'}]` }
    : part);

  return {
    local_id: message.id,
    role: message.role,
    content: { text: chatMessageText(message), parts },
    tool_calls: parts.filter(isToolUIPart),
  };
}
