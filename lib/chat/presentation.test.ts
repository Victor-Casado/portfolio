import { describe, expect, it } from "vitest";
import { roleFitTestPortfolio, testPortfolio } from "@/lib/portfolio/test-fixture";
import { hydratePresentation, presentedProjectIds } from "./presentation";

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

  it("extracts repository project ids from hydrated blocks", () => {
    const blocks = hydratePresentation(
      [{ type: "projectDetail", projectId: "alpha-ai-system" }],
      testPortfolio,
    );

    expect(presentedProjectIds(blocks)).toEqual(["alpha-ai-system"]);
  });

  it("drops repository projects that do not support the assessment", () => {
    const result = hydratePresentation(
      [{
        type: "roleAssessment",
        role: "AI engineering intern",
        priority: "developer tooling",
        projectIds: [
          "delta-developer-tool",
          "alpha-ai-system",
        ],
      }],
      roleFitTestPortfolio,
    );

    expect(result).toEqual([{
      type: "roleAssessment",
      role: "AI engineering intern",
      priority: "developer tooling",
      projects: [
        expect.objectContaining({ id: "delta-developer-tool" }),
      ],
    }]);
  });
});
