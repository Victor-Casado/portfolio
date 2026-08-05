import "server-only";
import { z } from "zod";
import type { ModelAdapter } from "./model";
import { OpenRouterModelAdapter } from "./openrouter-model";

export const ChatRequestSchema = z.object({
  message: z.string().trim().min(1).max(2_000),
  history: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().max(2_000),
    presentedProjectIds: z.array(z.string()).max(4).optional(),
  })).max(12).default([]),
});

export function createPortfolioModelAdapter(): ModelAdapter {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return { complete: async () => { throw new Error("OPENROUTER_API_KEY is not configured"); } };
  }
  return new OpenRouterModelAdapter({
    apiKey,
    model: process.env.OPENROUTER_MODEL ?? "openrouter/auto",
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  });
}
