import { afterEach, describe, expect, it, vi } from "vitest";
import { testPortfolio } from "@/lib/portfolio/test-fixture";
import { PortfolioChatEngine } from "./portfolio-chat";
import { createPortfolioModelAdapter } from "./server";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("production provider diagnostics", () => {
  it("reports the HTTP failure without logging secrets or provider bodies", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "private-test-key");
    vi.stubEnv("OPENROUTER_MODEL", "thinkingmachines/inkling-small:free");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ error: { message: "private provider response" } }),
      { status: 403 },
    )));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    const response = new PortfolioChatEngine(
      createPortfolioModelAdapter("Test app"),
    ).respond({ message: "Show the profile", history: [] }, testPortfolio);

    await expect(response).rejects.toMatchObject({ reason: "http_error", status: 403 });
    expect(warn).toHaveBeenCalledExactlyOnceWith("[chat.provider_failure]", {
      model: "thinkingmachines/inkling-small:free",
      reason: "http_error",
      status: 403,
    });
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/private/);
  });

  it("distinguishes a missing runtime key from a provider rejection", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    await expect(new PortfolioChatEngine(createPortfolioModelAdapter("Test app"))
      .respond({ message: "Show the profile", history: [] }, testPortfolio))
      .rejects.toMatchObject({ reason: "missing_api_key" });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith("[chat.provider_failure]", expect.objectContaining({
      reason: "missing_api_key",
    }));
  });
});
