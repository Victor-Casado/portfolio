import { afterEach, describe, expect, it, vi } from "vitest";
import { OpenRouterModelAdapter } from "./openrouter-model";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("OpenRouterModelAdapter", () => {
  it("cancels the provider fetch when the caller aborts", async () => {
    let providerSignal: AbortSignal | null = null;
    const fetchMock = vi.fn(
      (_url: string | URL | Request, init?: RequestInit) => {
        providerSignal = init?.signal as AbortSignal;
        return new Promise<Response>((_resolve, reject) => {
          providerSignal?.addEventListener(
            "abort",
            () => reject(providerSignal?.reason),
            { once: true },
          );
        });
      },
    );
    vi.stubGlobal("fetch", fetchMock);
    const controller = new AbortController();
    const model = new OpenRouterModelAdapter({
      apiKey: "test-key",
      model: "poolside/laguna-xs-2.1",
      siteUrl: "https://example.com",
      appName: "Test portfolio",
    });
    const completion = model.complete({
      messages: [{ role: "user", content: "Show the profile" }],
      tools: [],
      signal: controller.signal,
    });

    controller.abort(new Error("response budget expired"));

    await expect(completion).rejects.toThrow("response budget expired");
    expect((providerSignal as AbortSignal | null)?.aborted).toBe(true);
    expect(JSON.parse(fetchMock.mock.calls[0][1]?.body as string)).toMatchObject({
      model: "poolside/laguna-xs-2.1",
      max_tokens: 800,
      reasoning: { enabled: false },
      provider: {
        data_collection: "deny",
        sort: "latency",
        require_parameters: true,
        max_price: { prompt: 0.15, completion: 0.6, request: 0 },
      },
    });
    expect(fetchMock.mock.calls[0][1]?.headers).toMatchObject({
      "X-OpenRouter-Cache": "false",
    });
  });
});
