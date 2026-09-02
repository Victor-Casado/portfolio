export const DEFAULT_OPENROUTER_MODEL =
  "poolside/laguna-xs-2.1";

export function resolveOpenRouterModel(configuredModel?: string) {
  return configuredModel?.trim() || DEFAULT_OPENROUTER_MODEL;
}
