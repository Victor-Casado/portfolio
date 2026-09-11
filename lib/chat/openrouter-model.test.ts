import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_OPENROUTER_MODEL, OpenRouterModelAdapter } from "./openrouter-model";

afterEach(() => vi.unstubAllGlobals());

describe("OpenRouterModelAdapter", () => {
  it("uses the selected budget model by default", () => {
    expect(DEFAULT_OPENROUTER_MODEL).toBe("openai/gpt-4.1-mini");
  });

  it("sends uncached requests and returns tool calls", async () => {
    const fetchMock = vi.fn(async (...request: [string | URL | Request, RequestInit?]) => {
      expect(request[0]).toBe("https://openrouter.ai/api/v1/chat/completions");
      return Response.json({ choices: [{
        finish_reason: "tool_calls",
        message: { content: null, tool_calls: [{
          id: "1",
          function: { name: "answer_question", arguments: "{}" },
        }] },
      }] });
    });
    vi.stubGlobal("fetch", fetchMock);
    const model = new OpenRouterModelAdapter({
      apiKey: "test-key",
      model: "openai/gpt-oss-120b",
      siteUrl: "https://example.com",
      appName: "Test profile",
    });

    const result = await model.complete({
      messages: [{ role: "user", content: "Show the profile" }],
      tools: [],
    });

    expect(result.toolCalls[0].name).toBe("answer_question");
    expect(fetchMock.mock.calls[0][1]?.headers).toMatchObject({ "X-OpenRouter-Cache": "false" });
    expect(JSON.parse(fetchMock.mock.calls[0][1]?.body as string)).toMatchObject({
      model: "openai/gpt-oss-120b",
      messages: [{ role: "user", content: "Show the profile" }],
      temperature: 0,
      max_tokens: 600,
      provider: { data_collection: "deny", sort: "latency", require_parameters: true },
    });
  });
});
