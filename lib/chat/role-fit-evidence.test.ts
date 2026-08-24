import { describe, expect, it } from "vitest";
import { roleFitTestPortfolio } from "@/lib/portfolio/test-fixture";
import { selectRoleEvidence } from "./role-fit-evidence";

describe("role-fit evidence relevance", () => {
  it.each([
    [
      "AI infrastructure and RAG",
      ["alpha-ai-system", "beta-product"],
    ],
    ["developer tooling", ["delta-developer-tool"]],
    [
      "backend and data systems",
      ["beta-product"],
    ],
    [
      "first-principles engineering",
      ["epsilon-renderer"],
    ],
  ])("maps %s to documented project evidence", (priority, expectedIds) => {
    const projects = selectRoleEvidence(
      { role: "AI engineering intern", priority },
      roleFitTestPortfolio.projects.map((project) => project.id),
      roleFitTestPortfolio,
    );

    expect(projects.map((project) => project.id)).toEqual(expectedIds);
  });

  it("does not pad a limited selection with an unrelated project", () => {
    const projects = selectRoleEvidence(
      { role: "AI engineering intern", priority: "developer tooling" },
      ["delta-developer-tool", "alpha-ai-system"],
      roleFitTestPortfolio,
    );

    expect(projects.map((project) => project.id)).toEqual(["delta-developer-tool"]);
  });

  it("rejects a role match that does not support the selected priority", () => {
    const projects = selectRoleEvidence(
      {
        role: "AI engineering intern",
        priority: "first-principles engineering",
      },
      ["alpha-ai-system", "epsilon-renderer"],
      roleFitTestPortfolio,
    );

    expect(projects.map((project) => project.id)).toEqual(["epsilon-renderer"]);
  });
});
