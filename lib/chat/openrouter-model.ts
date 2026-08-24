import type {
  ModelAdapter,
  ModelCompletion,
  ModelMessage,
  ModelTool,
  ModelToolChoice,
} from "./model";

type OpenRouterMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: Array<{
    id: string;
    type: "function";
    function: { name: string; arguments: string };
  }>;
  tool_call_id?: string;
  name?: string;
};

function toOpenRouterMessage(message: ModelMessage): OpenRouterMessage {
  if (message.role === "assistant") {
    return {
      role: "assistant",
      content: message.content,
      tool_calls: message.toolCalls?.map((call) => ({
        id: call.id,
        type: "function",
        function: { name: call.name, arguments: call.arguments },
      })),
    };
  }

  if (message.role === "tool") {
    return {
      role: "tool",
      content: message.content,
      tool_call_id: message.toolCallId,
      name: message.name,
    };
  }

  return message;
}

export class OpenRouterModelAdapter implements ModelAdapter {
  constructor(
    private readonly options: {
      apiKey: string;
      model: string;
      siteUrl: string;
      appName: string;
      timeoutMs?: number;
    },
  ) {}

  async complete(input: {
    messages: ModelMessage[];
    tools: ModelTool[];
    toolChoice?: ModelToolChoice;
    signal?: AbortSignal;
  }): Promise<ModelCompletion> {
    const providerTimeout = AbortSignal.timeout(
      this.options.timeoutMs ?? 20_000,
    );
    const signal = input.signal
      ? AbortSignal.any([input.signal, providerTimeout])
      : providerTimeout;
    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.options.apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": this.options.siteUrl,
          "X-OpenRouter-Title": this.options.appName,
        },
        body: JSON.stringify({
          model: this.options.model,
          messages: input.messages.map(toOpenRouterMessage),
          tools: input.tools,
          tool_choice: input.toolChoice ?? "auto",
          parallel_tool_calls: true,
          temperature: 0.2,
          max_completion_tokens: 700,
          provider: {
            data_collection: "allow",
            sort: "latency",
          },
        }),
        signal,
      },
    );

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(
        `OpenRouter request failed (${response.status}): ${errorBody.slice(0, 240)}`,
      );
    }

    const payload = (await response.json()) as {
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
    const choice = payload.choices?.[0];
    if (!choice?.message || choice.finish_reason === "error") {
      throw new Error(choice?.error?.message ?? "OpenRouter returned no message");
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
