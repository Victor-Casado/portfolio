import { describe, expect, it } from "vitest";
import {
  DEFAULT_FREE_OPENROUTER_MODEL,
  resolveFreeOpenRouterModel,
} from "./free-model";

describe("resolveFreeOpenRouterModel", () => {
  it("uses the free router when no model is configured", () => {
    expect(resolveFreeOpenRouterModel()).toBe(DEFAULT_FREE_OPENROUTER_MODEL);
  });

  it("allows a pinned free model", () => {
    expect(resolveFreeOpenRouterModel(" thinkingmachines/inkling-small:free ")).toBe(
      "thinkingmachines/inkling-small:free",
    );
  });

  it("rejects a model that could incur charges", () => {
    expect(resolveFreeOpenRouterModel("openrouter/auto")).toBe(
      DEFAULT_FREE_OPENROUTER_MODEL,
    );
  });
});
