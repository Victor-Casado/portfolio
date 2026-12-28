import type {
  ModelAdapter,
  ModelCompletion,
  ModelMessage,
  ModelTool,
  ModelToolChoice,
} from "./model";

export const DEFAULT_OPENROUTER_MODEL = "openrouter/free";

/** Create one per question: its calls share a deadline, so a retry never adds to the longest wait. */
export class OpenRouterModelAdapter implements ModelAdapter {
  private readonly signal: AbortSignal;
  /** Temporary: the model that really answered, for checking the free router. */
  answeredBy = "none";

  constructor(
    private readonly options: {
      apiKey: string;
      model: string;
      siteUrl: string;
      appName: string;
      timeoutMs?: number;
    },
  ) {
    this.signal = AbortSignal.timeout(options.timeoutMs ?? 20_000);
  }

  async complete(input: {
    messages: ModelMessage[];
    tools: ModelTool[];
    toolChoice?: ModelToolChoice;
  }): Promise<ModelCompletion> {
    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.options.apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": this.options.siteUrl,
          "X-OpenRouter-Title": this.options.appName,
          "X-OpenRouter-Cache": "false",
        },
        body: JSON.stringify({
          model: this.options.model,
          messages: input.messages,
          tools: input.tools,
          tool_choice: input.toolChoice ?? "auto",
          temperature: 0,
          max_tokens: 1_000,
          provider: { data_collection: "deny", sort: "latency", require_parameters: true },
        }),
        signal: this.signal,
      },
    );

    if (!response.ok) {
      const failure = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      throw new Error(`OpenRouter request failed (${response.status}): ${failure?.error?.message ?? "no reason given"}`);
    }

    const payload = (await response.json()) as {
      model?: string;
      choices?: Array<{
        finish_reason?: string;
        error?: { message?: string };
        message?: {
          content?: string | null;
          tool_calls?: Array<{
            id: string;
            function: { name: string; arguments: string };
          }>;
        };
      }>;
    };
    this.answeredBy = payload.model ?? "unknown";
    const choice = payload.choices?.[0];
    if (!choice?.message || choice.finish_reason === "error") {
      throw new Error("OpenRouter returned an invalid response");
    }

    return {
      content: choice.message.content ?? null,
      toolCalls: (choice.message.tool_calls ?? []).map((call) => ({
        id: call.id,
        name: call.function.name,
        arguments: call.function.arguments,
      })),
    };
  }
}
