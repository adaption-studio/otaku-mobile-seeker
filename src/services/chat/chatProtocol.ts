import { isToolUIPart, type UIMessage } from 'ai';

export function chatMessageText(message: UIMessage): string {
  const segments: string[] = [];

  for (const part of message.parts) {
    if (part.type === 'text' && part.text.length > 0) {
      segments.push(part.text);
    }
  }

  if (segments.length <= 1) {
    return segments[0] ?? '';
  }

  let joined = segments[0] ?? '';

  for (let idx = 1; idx < segments.length; idx += 1) {
    const next = segments[idx] ?? '';
    const separator = joined.endsWith('\n') || next.startsWith('\n') ? '' : '\n\n';
    joined += `${separator}${next}`;
  }

  return joined;
}

const CONTENT_KEY_REGEX = /"content"\s*:\s*"/u;

/**
 * Matches a legacy `Output.object({ content, card })` JSON envelope either at the start
 * of a message (including early partial `{"con...` chunks) or embedded after Step 1
 * prose inside/outside a ```json fence.
 */
const EMBEDDED_ENVELOPE_START_REGEX =
  /(?:```(?:json)?\s*)?\{\s*"(?:content|type)"\s*:/iu;

const TRAILING_PARTIAL_ENVELOPE_STUB_REGEX =
  /\s*```(?:json)?\s*(?:\{\s*(?:"[a-z]*"?)?)?$/iu;

/**
 * Tolerant character-by-character JSON string decoder for partial legacy `Output.object()` streams.
 * Stops cleanly before any incomplete escape (`\` or `\uXX`) so streaming Markdown never
 * flashes empty or exposes raw JSON braces.
 */
export function readPartialJsonString(source: string, startIdx: number): string {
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

export interface EmbeddedEnvelopeSlice {
  readonly leadingProse: string;
  readonly jsonSlice: string;
}

/**
 * Locates a legacy `{ "content": ..., "card": ... }` (or v1 `{ "type": ..., "content": ... }`)
 * JSON envelope at the start of `raw` OR embedded after Step 1 introductory prose.
 * Returns `null` for pure AI SDK Markdown responses (even when Markdown contains `{` in code).
 */
export function locateLegacyStructuredEnvelope(raw: string): EmbeddedEnvelopeSlice | null {
  const match = EMBEDDED_ENVELOPE_START_REGEX.exec(raw);

  if (match !== null) {
    const leadingProse = raw.slice(0, match.index).trim();
    const matchedBody = raw.slice(match.index);
    const braceOffset = matchedBody.indexOf('{');

    if (braceOffset !== -1) {
      const jsonSlice = matchedBody
        .slice(braceOffset)
        .replace(/\s*```\s*$/u, '')
        .trim();

      return { leadingProse, jsonSlice };
    }
  }

  const trimmed = raw.trim();

  // Early partial JSON stream at index 0 before `"content":` finishes arriving (e.g. `{"con` or ````json\n{`).
  if (
    trimmed.startsWith('{')
    || /^```(?:json)?(?:\s*\{[\s\S]*)?$/iu.test(trimmed)
  ) {
    const unfenced = trimmed
      .replace(/^```(?:json)?\s*/iu, '')
      .replace(/\s*```$/u, '')
      .trim();

    return { leadingProse: '', jsonSlice: unfenced };
  }

  return null;
}

/**
 * Streams pure AI SDK Markdown text directly, while transparently unwrapping any legacy
 * or multi-step embedded `{ "content": "...", "card": ... }` JSON envelopes without
 * ever leaking raw JSON braces, ```json fences, or literal `\n\n` escapes.
 */
export function chatDisplayText(raw: string): string {
  if (raw.trim().length === 0) {
    return '';
  }

  const located = locateLegacyStructuredEnvelope(raw);

  if (located === null) {
    // Strip a trailing half-streamed ```json{ stub after Step 1 prose before `"content":` arrives.
    if (TRAILING_PARTIAL_ENVELOPE_STUB_REGEX.test(raw)) {
      return raw.replace(TRAILING_PARTIAL_ENVELOPE_STUB_REGEX, '').trim();
    }

    return raw;
  }

  const keyMatch = CONTENT_KEY_REGEX.exec(located.jsonSlice);

  if (keyMatch === null) {
    return located.leadingProse;
  }

  const valueStart = keyMatch.index + keyMatch[0].length;
  const decodedContent = readPartialJsonString(located.jsonSlice, valueStart);

  if (located.leadingProse.length > 0 && decodedContent.length > 0) {
    return `${located.leadingProse}\n\n${decodedContent}`;
  }

  return decodedContent.length > 0 ? decodedContent : located.leadingProse;
}

function formatHistoricalFilePlaceholder(mediaType: string, filename: string | undefined): string {
  const lower = mediaType.toLowerCase();

  if (lower.startsWith('video/')) {
    return `[Video: ${filename ?? 'video'}]`;
  }

  if (lower.startsWith('image/')) {
    return `[Image: ${filename ?? 'image'}]`;
  }

  return `[Document: ${filename ?? 'document'}]`;
}

/** Mobile backend deliberately accepts clean text/file history, without replayed tools or raw JSON envelopes. */
export function prepareChatMessages(messages: UIMessage[]): UIMessage[] {
  return messages.flatMap((message, index) => {
    const parts: UIMessage['parts'] = message.parts.flatMap((part): UIMessage['parts'] => {
      if (part.type === 'text') {
        const cleanText = message.role === 'assistant' ? chatDisplayText(part.text) : part.text;

        return [{ type: 'text', text: cleanText }];
      }

      if (part.type !== 'file') return [];

      // Keep inline attachment bytes on the current turn only so history stays lean.
      if (index < messages.length - 1 || !/^(data:|https?:\/\/)/.test(part.url)) {
        return [{ type: 'text', text: formatHistoricalFilePlaceholder(part.mediaType, part.filename) }];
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

const MAX_SYNC_TEXT_CHARS = 30_000;

const MAX_SYNC_PARTS = 64;

export function serializeChatMessage(message: UIMessage) {
  const parts: UIMessage['parts'] = [];

  for (const part of message.parts) {
    if (parts.length >= MAX_SYNC_PARTS) {
      break;
    }

    if (part.type === 'file') {
      parts.push({ type: 'text', text: formatHistoricalFilePlaceholder(part.mediaType, part.filename) });
      continue;
    }

    if (part.type === 'text') {
      const text =
        message.role === 'assistant'
          ? chatDisplayText(part.text).slice(0, MAX_SYNC_TEXT_CHARS)
          : part.text.slice(0, MAX_SYNC_TEXT_CHARS);

      if (text.length > 0) {
        parts.push({ type: 'text', text });
      }

      continue;
    }

    // Persist rendered interactive cards (`data-otaku-card`), but drop transient loading/proposal
    // events and huge raw `tool-*` output blobs (which otherwise exceed the sync payload cap).
    if (part.type === 'data-otaku-card') {
      parts.push(part);
    }
  }

  const rawCleanText =
    message.role === 'assistant'
      ? chatDisplayText(chatMessageText(message))
      : chatMessageText(message);

  const cleanText = rawCleanText.slice(0, MAX_SYNC_TEXT_CHARS);

  // Preserve lightweight tool-call summaries (name + state only, never giant raw outputs).
  const toolSummaries = message.parts
    .filter(isToolUIPart)
    .slice(0, 16)
    .map((part) => ({
      type: part.type,
      toolCallId: part.toolCallId,
      state: part.state,
    }));

  return {
    local_id: message.id,
    role: message.role,
    content: { text: cleanText, parts },
    tool_calls: toolSummaries,
  };
}
