import { describe, expect, it } from "vitest";
import { testPortfolio } from "./test-fixture";
import { PortfolioDocumentSchema, PortfolioDraftSchema } from "./schema";

describe("PortfolioDocumentSchema", () => {
  it("accepts an incomplete draft but rejects it for publication", () => {
    const draft = structuredClone(testPortfolio);
    draft.profile.name = "";
    draft.projects = [];
    draft.chat.prompts = [];

    expect(PortfolioDraftSchema.safeParse(draft).success).toBe(true);
    expect(PortfolioDocumentSchema.safeParse(draft).success).toBe(false);
  });

  it("rejects duplicate record identities", () => {
    const document = structuredClone(testPortfolio);
    document.projects[1].id = document.projects[0].id;
    document.projects[1].slug = document.projects[0].slug;
    expect(PortfolioDocumentSchema.safeParse(document).success).toBe(false);
  });

  it("rejects executable URL protocols", () => {
    const document = structuredClone(testPortfolio);
    document.profile.githubUrl = "javascript:alert(1)";
    document.projects[0].liveUrl = "data:text/html,unsafe";

    expect(PortfolioDocumentSchema.safeParse(document).success).toBe(false);
  });
});
