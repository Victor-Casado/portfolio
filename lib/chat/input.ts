import { z } from "zod/v4";

export const MAX_CHAT_MESSAGE_LENGTH = 2_000;

export const ChatInputSchema = z.object({
  message: z.string().trim().min(1).max(MAX_CHAT_MESSAGE_LENGTH),
  history: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().max(MAX_CHAT_MESSAGE_LENGTH),
    presentedProjectIds: z.array(z.string()).max(4).optional(),
  })).max(12).default([]),
  /** Set when the message comes from the role-fit form. */
  roleFit: z.boolean().optional(),
});

export type ChatInput = z.infer<typeof ChatInputSchema>;
