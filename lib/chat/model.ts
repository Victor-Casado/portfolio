export type ToolCall = {
  id: string;
  name: string;
  arguments: string;
};

export type ModelMessage =
  | { role: "system" | "user"; content: string }
  | {
      role: "assistant";
      content: string | null;
      toolCalls?: ToolCall[];
    }
  | {
      role: "tool";
      content: string;
      toolCallId: string;
      name: string;
    };

export type ModelCompletion = {
  content: string | null;
  toolCalls: ToolCall[];
};

export type ModelTool = {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
};

export type ModelToolChoice =
  | "auto"
  | { type: "function"; function: { name: string } };

export interface ModelAdapter {
  complete(input: {
    messages: ModelMessage[];
    tools: ModelTool[];
    toolChoice?: ModelToolChoice;
    signal?: AbortSignal;
  }): Promise<ModelCompletion>;
}
