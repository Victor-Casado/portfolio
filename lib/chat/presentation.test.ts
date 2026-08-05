import { describe, expect, it } from "vitest";
import { demoPortfolio } from "@/lib/portfolio/demo-content";
import { hydratePresentation } from "./presentation";

describe("ChatPresentation", () => {
  it("hydrates agent-selected project ids from published content", () => {
    const result = hydratePresentation(
      [{ type: "projectGrid", projectIds: ["decksmith"] }],
      demoPortfolio,
    );

    expect(result).toEqual([
      {
        type: "projectGrid",
        projects: [expect.objectContaining({ id: "decksmith" })],
      },
    ]);
  });

  it("drops unknown records instead of allowing invented cards", () => {
    const result = hydratePresentation(
      [{ type: "projectGrid", projectIds: ["invented-project"] }],
      demoPortfolio,
    );

    expect(result).toEqual([]);
  });
});
