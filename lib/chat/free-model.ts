export const DEFAULT_FREE_OPENROUTER_MODEL =
  "thinkingmachines/inkling-small:free";

const FREE_OPENROUTER_ROUTER = "openrouter/free";

export function resolveFreeOpenRouterModel(configuredModel?: string) {
  const model = configuredModel?.trim();
  if (model === FREE_OPENROUTER_ROUTER || model?.endsWith(":free")) {
    return model;
  }
  return DEFAULT_FREE_OPENROUTER_MODEL;
}
