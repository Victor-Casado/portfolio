import { z } from "zod";

export const ChatInputSchema = z.object({
  message: z.string().trim().min(1).max(2_000),
  history: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().max(2_000),
    presentedProjectIds: z.array(z.string()).max(4).optional(),
  })).max(12).default([]),
});

export type ChatInput = z.infer<typeof ChatInputSchema>;
