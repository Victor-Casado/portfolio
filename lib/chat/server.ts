import "server-only";
import { ChatInputSchema } from "./input";
import type { ModelAdapter } from "./model";
import { OpenRouterModelAdapter } from "./openrouter-model";

export const ChatRequestSchema = ChatInputSchema;

export function createPortfolioModelAdapter(appName: string): ModelAdapter {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return { complete: async () => { throw new Error("OPENROUTER_API_KEY is not configured"); } };
  }
  return new OpenRouterModelAdapter({
    apiKey,
    model: process.env.OPENROUTER_MODEL ?? "openrouter/auto",
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
    appName,
  });
}
