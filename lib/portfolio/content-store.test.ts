import { describe, expect, it } from "vitest";
import { testPortfolio } from "./test-fixture";
import { MemoryPortfolioContent } from "./memory-content";

describe("PortfolioContent", () => {
  it("starts empty and allows incomplete drafts without publishing them", async () => {
    const content = new MemoryPortfolioContent();
    const draft = await content.readDraft();

    expect(draft.profile.name).toBe("");
    expect(draft.projects).toEqual([]);
    await content.saveDraft({
      ...draft,
      profile: { ...draft.profile, name: "Incomplete test draft" },
    });
    await expect(content.publishDraft()).rejects.toThrow();
    expect((await content.readPublished()).profile.name).toBe("");
  });

  it("keeps draft changes private until they are published", async () => {
    const content = new MemoryPortfolioContent(testPortfolio);
    const draft = await content.readDraft();

    await content.saveDraft({
      ...draft,
      profile: { ...draft.profile, headline: "Draft-only headline" },
    });

    expect((await content.readPublished()).profile.headline).toBe(
      testPortfolio.profile.headline,
    );

    await content.publishDraft();

    expect((await content.readPublished()).profile.headline).toBe(
      "Draft-only headline",
    );
  });

  it("restores published content into a new editable draft", async () => {
    const content = new MemoryPortfolioContent(testPortfolio);
    const draft = await content.readDraft();
    await content.saveDraft({
      ...draft,
      profile: { ...draft.profile, headline: "Unpublished change" },
    });

    await content.restorePublishedToDraft();

    expect((await content.readDraft()).profile.headline).toBe(
      testPortfolio.profile.headline,
    );
  });
});
