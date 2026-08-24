import { describe, expect, it } from "vitest";
import portfolioFile from "@/content/portfolio.json";
import { PortfolioDocumentSchema } from "@/lib/portfolio/schema";
import { selectRoleEvidence } from "./role-fit-evidence";

const portfolio = PortfolioDocumentSchema.parse(portfolioFile);

describe("role-fit evidence relevance", () => {
  it.each([
    [
      "AI infrastructure and RAG",
      ["saaf-ai-knowledge-platform", "saaf-loan-document-ai"],
    ],
    ["developer tooling", ["saaf-ai-knowledge-platform"]],
    [
      "backend and data systems",
      [
        "saaf-ai-knowledge-platform",
        "saaf-loan-document-ai",
        "devoroyale-multiplayer-game",
      ],
    ],
    [
      "first-principles engineering",
      ["enes100-autonomous-vehicle", "rasterization-graphics-engine"],
    ],
  ])("maps %s to documented project evidence", (priority, expectedIds) => {
    const projects = selectRoleEvidence(
      { role: "intern", priority },
      portfolio.projects.map((project) => project.id),
      portfolio,
    );

    expect(projects.map((project) => project.id)).toEqual(expectedIds);
  });

  it("does not pad a limited selection with an unrelated project", () => {
    const projects = selectRoleEvidence(
      { role: "Developer infrastructure intern", priority: "developer tooling" },
      ["saaf-ai-knowledge-platform", "enes100-autonomous-vehicle"],
      portfolio,
    );

    expect(projects.map((project) => project.id)).toEqual([
      "saaf-ai-knowledge-platform",
    ]);
  });
});
