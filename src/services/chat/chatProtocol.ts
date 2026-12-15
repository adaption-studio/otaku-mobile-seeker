import { isToolUIPart, type UIMessage } from 'ai';

export function chatMessageText(message: UIMessage): string {
  return message.parts.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('');
}

const CONTENT_KEY_REGEX = /"content"\s*:\s*"/u;

/**
 * Tolerant character-by-character JSON string decoder for partial AI SDK `Output.object()` streams.
 * Stops cleanly before any incomplete escape (`\` or `\uXX`) so streaming Markdown never
 * flashes empty or exposes raw JSON braces.
 */
function readPartialJsonString(source: string, startIdx: number): string {
  let out = '';
  let i = startIdx;

  while (i < source.length) {
    const ch = source.charAt(i);

    if (ch === '"') {
      break;
    }

    if (ch !== '\\') {
      out += ch;
      i += 1;
      continue;
    }

    if (i + 1 >= source.length) {
      break;
    }

    const esc = source.charAt(i + 1);

    if (esc === 'u') {
      if (i + 6 > source.length) {
        break;
      }

      const hex = source.slice(i + 2, i + 6);
      const code = Number.parseInt(hex, 16);

      if (/^[\da-fA-F]{4}$/u.test(hex) && !Number.isNaN(code)) {
        // Avoid emitting a dangling high surrogate until its pair arrives.
        if (code >= 0xd800 && code <= 0xdbff && i + 12 > source.length) {
          break;
        }

        out += String.fromCharCode(code);
        i += 6;
        continue;
      }

      break;
    }

    if (esc === 'n') {
      out += '\n';
    } else if (esc === 'r') {
      out += '\r';
    } else if (esc === 't') {
      out += '\t';
    } else if (esc === 'b') {
      out += '\b';
    } else if (esc === 'f') {
      out += '\f';
    } else {
      out += esc;
    }

    i += 2;
  }

  return out;
}

/** Output.object() arrives as JSON text; stream only its decoded `content` field cleanly. */
export function chatDisplayText(raw: string): string {
  const trimmed = raw.trim();

  if (trimmed.length === 0) {
    return '';
  }

  const unfenced = trimmed
    .replace(/^```json\s*/iu, '')
    .replace(/\s*```$/u, '')
    .trim();

  const braceIdx = unfenced.indexOf('{');

  if (braceIdx === -1) {
    if (trimmed.startsWith('```') && !trimmed.includes('\n')) {
      return '';
    }

    return raw;
  }

  if (braceIdx > 0) {
    const leadingProse = unfenced.slice(0, braceIdx).trim();

    if (leadingProse.length > 0) {
      return leadingProse;
    }
  }

  const keyMatch = CONTENT_KEY_REGEX.exec(unfenced);

  if (keyMatch === null) {
    return '';
  }

  const valueStart = keyMatch.index + keyMatch[0].length;

  return readPartialJsonString(unfenced, valueStart);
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

    if (
      message.role === 'assistant' &&
      !parts.some((part) => part.type === 'text' && part.text.trim())
    ) {
      return [];
    }

    return [{ id: message.id, role: message.role, parts }];
  });
}

export function serializeChatMessage(message: UIMessage) {
  const parts: UIMessage['parts'] = message.parts.map((part) =>
    part.type === 'file' ? { type: 'text', text: `[Image: ${part.filename ?? 'image'}]` } : part,
  );

  return {
    local_id: message.id,
    role: message.role,
    content: { text: chatMessageText(message), parts },
    tool_calls: parts.filter(isToolUIPart),
  };
}
