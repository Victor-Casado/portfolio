type ProviderFailureReason = "missing_api_key" | "http_error" | "invalid_response";

export class ProviderError extends Error {
  constructor(
    readonly reason: ProviderFailureReason,
    readonly status?: number,
  ) {
    super(`OpenRouter ${reason}`);
    this.name = "ProviderError";
  }
}

// Only fixed categories and status codes may reach logs, never upstream bodies.
export function providerFailureInfo(error: unknown) {
  if (error instanceof ProviderError) {
    return { reason: error.reason, status: error.status };
  }
  const aborted = error instanceof Error &&
    ["AbortError", "TimeoutError", "ChatResponseDeadlineError"].includes(error.name);
  return { reason: aborted ? "aborted" : "request_failed" };
}
