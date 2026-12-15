import type { UIMessage } from 'ai';

type HistoryApi = {
  createChat: () => Promise<{ id: string }>;
  syncChatMessages: (chatId: string, messages: UIMessage[]) => Promise<number | { syncedCount: number; title?: string }>;
};

/** One writer per conversation; retains unsaved turns for an idempotent retry. */
export class ChatHistorySync {
  chatId: string | undefined;
  #api: HistoryApi;
  #onTitleUpdated?: (title: string) => void;
  #pending = new Map<string, UIMessage>();
  #saved = new Set<string>();
  #tail: Promise<void> = Promise.resolve();

  constructor(api: HistoryApi, chatId?: string, onTitleUpdated?: (title: string) => void) {
    this.#api = api;
    this.chatId = chatId;
    this.#onTitleUpdated = onTitleUpdated;
  }

  save(messages: UIMessage[]): Promise<void> {
    for (const message of messages) {
      if (!this.#saved.has(message.id)) this.#pending.set(message.id, message);
    }

    const task = this.#tail.then(async () => {
      if (this.#pending.size === 0) return;

      if (this.chatId === undefined) {
        this.chatId = (await this.#api.createChat()).id;
      }

      while (this.#pending.size > 0) {
        const pending = [...this.#pending.values()].slice(0, 100);
        const result = await this.#api.syncChatMessages(this.chatId, pending);

        if (typeof result === 'object' && result.title) {
          this.#onTitleUpdated?.(result.title);
        }

        for (const message of pending) {
          if (this.#pending.get(message.id) === message) {
            this.#pending.delete(message.id);
            this.#saved.add(message.id);
          }
        }
      }
    });

    // Recover the queue, while leaving the task's error observable by its caller.
    this.#tail = task.then(() => undefined, () => undefined);

    return task;
  }
}
