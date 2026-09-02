export const DEFAULT_OPENROUTER_MODEL =
  "qwen/qwen3-30b-a3b-instruct-2507";

export function resolveOpenRouterModel(configuredModel?: string) {
  return configuredModel?.trim() || DEFAULT_OPENROUTER_MODEL;
}
