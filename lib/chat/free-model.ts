export const DEFAULT_FREE_OPENROUTER_MODEL = "openrouter/free";

export function resolveFreeOpenRouterModel(configuredModel?: string) {
  const model = configuredModel?.trim();
  if (model === DEFAULT_FREE_OPENROUTER_MODEL || model?.endsWith(":free")) {
    return model;
  }
  return DEFAULT_FREE_OPENROUTER_MODEL;
}
