import { describe, expect, it } from "vitest";
import { getPortfolioContent } from "./repo-content";
import { isCompletePortfolio, PortfolioSourceSchema } from "./schema";

describe("repository portfolio content", () => {
  it("loads the versioned source file without inventing portfolio data", () => {
    const content = getPortfolioContent();

    expect(PortfolioSourceSchema.safeParse(content).success).toBe(true);
    expect(isCompletePortfolio(content)).toBe(false);
    expect(content.profile.name).toBe("");
    expect(content.projects).toEqual([]);
  });
});
