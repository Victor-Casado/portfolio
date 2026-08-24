import "server-only";
import { resolveFreeOpenRouterModel } from "./free-model";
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
    model: resolveFreeOpenRouterModel(process.env.OPENROUTER_MODEL),
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
    appName,
  });
}
