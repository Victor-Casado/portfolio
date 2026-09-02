export const DEFAULT_OPENROUTER_MODEL =
  "openai/gpt-oss-safeguard-20b";

export function resolveOpenRouterModel(configuredModel?: string) {
  return configuredModel?.trim() || DEFAULT_OPENROUTER_MODEL;
}
