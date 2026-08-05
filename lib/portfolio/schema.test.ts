import { describe, expect, it } from "vitest";
import { demoPortfolio } from "./demo-content";
import { PortfolioDocumentSchema } from "./schema";

describe("PortfolioDocumentSchema", () => {
  it("rejects duplicate record identities", () => {
    const document = structuredClone(demoPortfolio);
    document.projects[1].id = document.projects[0].id;
    document.projects[1].slug = document.projects[0].slug;
    document.experience[1].id = document.experience[0].id;

    expect(PortfolioDocumentSchema.safeParse(document).success).toBe(false);
  });

  it("rejects executable URL protocols", () => {
    const document = structuredClone(demoPortfolio);
    document.profile.githubUrl = "javascript:alert(1)";
    document.projects[0].liveUrl = "data:text/html,unsafe";

    expect(PortfolioDocumentSchema.safeParse(document).success).toBe(false);
  });
});
