import { z } from 'zod';

const storedContentSchema = z.union([
  z.string().transform((text) => ({ text, parts: undefined })),
  z.object({ text: z.string().optional(), parts: z.array(z.unknown()).optional() }),
]);

export const chatHistorySchema = z.object({
  success: z.boolean().optional(),
  chat_id: z.string().optional(),
  title: z.string().nullable().optional(),
  is_pinned: z.boolean().optional(),
  created_at: z.string().nullable().optional(),
  updated_at: z.string().nullable().optional(),
  messages: z.array(z.object({
    id: z.string(),
    role: z.enum(['user', 'assistant', 'system']),
    content: storedContentSchema,
    created_at: z.string().nullable().optional(),
  })).default([]),
  next_cursor: z.string().nullable().optional(),
  has_more: z.boolean().optional(),
});
