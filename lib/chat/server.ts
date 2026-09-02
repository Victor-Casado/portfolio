import "server-only";
import { resolveFreeOpenRouterModel } from "./free-model";
import { ChatInputSchema } from "./input";
import type { ModelAdapter } from "./model";
import { OpenRouterModelAdapter } from "./openrouter-model";
import { ProviderError, providerFailureInfo } from "./provider-error";

export const ChatRequestSchema = ChatInputSchema;

export function createPortfolioModelAdapter(appName: string): ModelAdapter {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const model = resolveFreeOpenRouterModel(process.env.OPENROUTER_MODEL);
  const adapter = apiKey ? new OpenRouterModelAdapter({
    apiKey,
    model,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
    appName,
  }) : null;
  return {
    async complete(input) {
      try {
        if (!adapter) throw new ProviderError("missing_api_key");
        return await adapter.complete(input);
      } catch (error) {
        console.warn("[chat.provider_failure]", { model, ...providerFailureInfo(error) });
        throw error;
      }
    },
  };
}
