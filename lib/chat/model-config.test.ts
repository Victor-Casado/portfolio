import { describe, expect, it } from "vitest";
import {
  DEFAULT_OPENROUTER_MODEL,
  resolveOpenRouterModel,
} from "./model-config";

describe("resolveOpenRouterModel", () => {
  it("uses the low-cost Qwen 30B instruct model by default", () => {
    expect(resolveOpenRouterModel()).toBe(DEFAULT_OPENROUTER_MODEL);
    expect(DEFAULT_OPENROUTER_MODEL).toBe(
      "qwen/qwen3-30b-a3b-instruct-2507",
    );
  });

  it("allows a pinned free model", () => {
    expect(resolveOpenRouterModel(" thinkingmachines/inkling-small:free ")).toBe(
      "thinkingmachines/inkling-small:free",
    );
  });

  it("honors a paid model override instead of silently replacing it with Inkling", () => {
    expect(resolveOpenRouterModel(" qwen/qwen3-30b-a3b-instruct-2507 ")).toBe(
      "qwen/qwen3-30b-a3b-instruct-2507",
    );
  });

  it("uses the default for an empty override", () => {
    expect(resolveOpenRouterModel("  ")).toBe(DEFAULT_OPENROUTER_MODEL);
  });
});
