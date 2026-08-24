import { describe, expect, it } from "vitest";
import { getPortfolioContent } from "./repo-content";
import { isCompletePortfolio, PortfolioSourceSchema } from "./schema";

describe("repository portfolio content", () => {
  it("loads the versioned source file through the source schema", () => {
    const content = getPortfolioContent();

    expect(PortfolioSourceSchema.safeParse(content).success).toBe(true);
    if (isCompletePortfolio(content)) {
      expect(content.projects.length).toBeGreaterThan(0);
    }
  });
});
