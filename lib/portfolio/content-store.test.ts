import { describe, expect, it } from "vitest";
import { demoPortfolio } from "./demo-content";
import { MemoryPortfolioContent } from "./memory-content";

describe("PortfolioContent", () => {
  it("keeps draft changes private until they are published", async () => {
    const content = new MemoryPortfolioContent(demoPortfolio);
    const draft = await content.readDraft();

    await content.saveDraft({
      ...draft,
      profile: { ...draft.profile, headline: "Draft-only headline" },
    });

    expect((await content.readPublished()).profile.headline).toBe(
      demoPortfolio.profile.headline,
    );

    await content.publishDraft();

    expect((await content.readPublished()).profile.headline).toBe(
      "Draft-only headline",
    );
  });

  it("restores published content into a new editable draft", async () => {
    const content = new MemoryPortfolioContent(demoPortfolio);
    const draft = await content.readDraft();
    await content.saveDraft({
      ...draft,
      profile: { ...draft.profile, headline: "Unpublished change" },
    });

    await content.restorePublishedToDraft();

    expect((await content.readDraft()).profile.headline).toBe(
      demoPortfolio.profile.headline,
    );
  });
});
