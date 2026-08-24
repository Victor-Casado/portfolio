import { describe, expect, it } from "vitest";
import portfolioFile from "@/content/portfolio.json";
import { PortfolioDocumentSchema } from "@/lib/portfolio/schema";
import { testPortfolio } from "@/lib/portfolio/test-fixture";
import { hydratePresentation, presentedProjectIds, restorePresentationBlock } from "./presentation";

describe("ChatPresentation", () => {
  it("hydrates agent-selected project ids from repository content", () => {
    const result = hydratePresentation(
      [{ type: "projectGrid", projectIds: ["alpha-ai-system"] }],
      testPortfolio,
    );

    expect(result).toEqual([
      {
        type: "projectGrid",
        projects: [
          expect.objectContaining({
            id: "alpha-ai-system",
            problem: testPortfolio.projects[0].problem,
            architecture: testPortfolio.projects[0].architecture,
            year: testPortfolio.projects[0].year,
          }),
        ],
      },
    ]);
  });

  it("drops unknown records instead of allowing invented cards", () => {
    const result = hydratePresentation(
      [{ type: "projectGrid", projectIds: ["invented-project"] }],
      testPortfolio,
    );

    expect(result).toEqual([]);
  });

  it("hydrates a role assessment only from repository projects", () => {
    const result = hydratePresentation(
      [{ type: "roleAssessment", role: "AI engineer", priority: "reliable systems", projectIds: ["alpha-ai-system", "invented-project"] }],
      testPortfolio,
    );

    expect(result).toEqual([{
      type: "roleAssessment",
      role: "AI engineer",
      priority: "reliable systems",
      projects: [expect.objectContaining({ id: "alpha-ai-system" })],
    }]);
  });

  it("restores repository-backed assessment blocks and extracts their project ids", () => {
    const restored = restorePresentationBlock({
      type: "roleAssessment",
      role: "AI engineer",
      priority: "reliable systems",
      projects: [{ id: "alpha-ai-system" }, { id: "invented-project" }],
    }, testPortfolio);

    expect(restored).toEqual({
      type: "roleAssessment",
      role: "AI engineer",
      priority: "reliable systems",
      projects: [expect.objectContaining({ id: "alpha-ai-system" })],
    });
    expect(presentedProjectIds(restored ? [restored] : [])).toEqual(["alpha-ai-system"]);
  });

  it("drops repository projects that do not support the assessment", () => {
    const portfolio = PortfolioDocumentSchema.parse(portfolioFile);
    const result = hydratePresentation(
      [{
        type: "roleAssessment",
        role: "AI engineering intern",
        priority: "developer tooling",
        projectIds: [
          "saaf-ai-knowledge-platform",
          "enes100-autonomous-vehicle",
        ],
      }],
      portfolio,
    );

    expect(result).toEqual([{
      type: "roleAssessment",
      role: "AI engineering intern",
      priority: "developer tooling",
      projects: [
        expect.objectContaining({ id: "saaf-ai-knowledge-platform" }),
      ],
    }]);
  });
});
