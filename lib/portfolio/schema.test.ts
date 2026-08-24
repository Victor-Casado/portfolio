import { describe, expect, it } from "vitest";
import { testPortfolio } from "./test-fixture";
import { PortfolioDocumentSchema, PortfolioSourceSchema } from "./schema";

describe("PortfolioDocumentSchema", () => {
  it("accepts an incomplete source file but rejects it as complete content", () => {
    const source = structuredClone(testPortfolio);
    source.profile.name = "";
    source.projects = [];
    source.chat.prompts = [];

    expect(PortfolioSourceSchema.safeParse(source).success).toBe(true);
    expect(PortfolioDocumentSchema.safeParse(source).success).toBe(false);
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

  it("accepts source-limited profiles and projects without private or redacted facts", () => {
    const document = structuredClone(testPortfolio);
    document.profile.availability = "";
    delete (document.projects[0] as { year?: string }).year;

    expect(PortfolioDocumentSchema.safeParse(document).success).toBe(true);
  });

  it("requires the visitor-facing copy to come from repository content", () => {
    const document = structuredClone(testPortfolio);
    delete (document.copy.chat as Partial<typeof document.copy.chat>).inputLabel;

    expect(PortfolioDocumentSchema.safeParse(document).success).toBe(false);
  });

  it("rejects missing and unknown copy-template tokens", () => {
    const document = structuredClone(testPortfolio);
    document.copy.chat.errorMessage = "The guide could not answer for {owner}.";

    expect(PortfolioDocumentSchema.safeParse(document).success).toBe(false);
  });

  it("requires the page-title replacement token", () => {
    const document = structuredClone(testPortfolio);
    document.copy.metadata.pageTitleTemplate = "Test Engineer";

    expect(PortfolioDocumentSchema.safeParse(document).success).toBe(false);
  });
});
