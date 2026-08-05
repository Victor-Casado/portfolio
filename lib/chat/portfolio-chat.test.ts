import { describe, expect, it } from "vitest";
import { demoPortfolio } from "@/lib/portfolio/demo-content";
import { PortfolioChatEngine } from "./portfolio-chat";
import { ScriptedModelAdapter } from "./scripted-model";

describe("PortfolioChat", () => {
  it("lets the model select a presentation while hydrating facts from portfolio content", async () => {
    const model = new ScriptedModelAdapter([
      {
        content: null,
        toolCalls: [
          {
            id: "call-1",
            name: "show_projects",
            arguments: JSON.stringify({ project_ids: ["decksmith"] }),
          },
        ],
      },
      {
        content:
          "Decksmith is the strongest example of bounded, evidence-backed AI work.",
        toolCalls: [],
      },
    ]);
    const chat = new PortfolioChatEngine(model);

    const response = await chat.respond(
      { message: "Show me the strongest AI systems work", history: [] },
      demoPortfolio,
    );

    expect(response.message).toContain("Decksmith");
    expect(response.blocks).toEqual([
      {
        type: "projectGrid",
        projects: [expect.objectContaining({ id: "decksmith" })],
      },
    ]);
  });

  it("returns a grounded deterministic result when the model provider fails", async () => {
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);
    const chat = new PortfolioChatEngine(model);

    const response = await chat.respond(
      { message: "Show me the strongest AI systems work", history: [] },
      demoPortfolio,
    );

    expect(response.source).toBe("fallback");
    expect(response.blocks[0]).toEqual({
      type: "projectGrid",
      projects: expect.arrayContaining([
        expect.objectContaining({ id: "decksmith" }),
      ]),
    });
    if (response.blocks[0]?.type === "projectGrid") {
      expect(response.blocks[0].projects[0]?.id).toBe("decksmith");
    }
  });

  it("labels authenticated draft-preview responses as draft content", async () => {
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);

    const response = await new PortfolioChatEngine(model).respond(
      { message: "Show me the strongest AI systems work", history: [] },
      demoPortfolio,
      "draft",
    );

    expect(response.message).toContain("work in the saved draft");
    expect(response.message).not.toContain("published work");
  });

  it("uses featured projects for broad deterministic recommendations", async () => {
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);
    const portfolio = {
      ...demoPortfolio,
      projects: demoPortfolio.projects.map((project) => ({
        ...project,
        featured: project.id === "train-poker",
      })),
    };

    const response = await new PortfolioChatEngine(model).respond(
      { message: "Give me a portfolio overview", history: [] },
      portfolio,
    );

    expect(response.blocks[0]).toEqual({
      type: "projectGrid",
      projects: [expect.objectContaining({ id: "train-poker" })],
    });
  });

  it("does not mix unrelated featured projects into specific searches", async () => {
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);
    const portfolio = {
      ...demoPortfolio,
      projects: demoPortfolio.projects.map((project) => ({
        ...project,
        featured: project.id === "train-poker",
      })),
    };

    const response = await new PortfolioChatEngine(model).respond(
      { message: "Show me the Droplet security project", history: [] },
      portfolio,
    );

    expect(response.blocks[0]).toEqual({
      type: "projectGrid",
      projects: [expect.objectContaining({ id: "droplet-2fa" })],
    });
  });

  it("never exposes unverified model prose as a portfolio fact", async () => {
    const model = new ScriptedModelAdapter([
      {
        content: null,
        toolCalls: [
          {
            id: "call-1",
            name: "show_projects",
            arguments: JSON.stringify({ project_ids: ["decksmith"] }),
          },
        ],
      },
      {
        content: "Victor grew Decksmith to one million paying users.",
        toolCalls: [],
      },
    ]);

    const response = await new PortfolioChatEngine(model).respond(
      { message: "What proves Victor can build AI products?", history: [] },
      demoPortfolio,
    );

    expect(response.message).not.toContain("one million");
    expect(response.message).toContain("Decksmith");
  });

  it("uses validated presentation context for deterministic follow-ups", async () => {
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);

    const response = await new PortfolioChatEngine(model).respond(
      {
        message: "Compare these projects",
        history: [
          {
            role: "assistant",
            content: "I pulled the relevant work.",
            presentedProjectIds: ["decksmith", "train-poker"],
          },
        ],
      },
      demoPortfolio,
    );

    expect(response.blocks[0]).toEqual({
      type: "projectComparison",
      projects: [
        expect.objectContaining({ id: "decksmith" }),
        expect.objectContaining({ id: "train-poker" }),
      ],
    });
  });

  it("renders the predefined role-fit form when the provider is unavailable", async () => {
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);

    const response = await new PortfolioChatEngine(model).respond(
      { message: "Is Victor a fit for an AI engineering internship?", history: [] },
      demoPortfolio,
    );

    expect(response.source).toBe("fallback");
    expect(response.blocks).toEqual([{ type: "roleFitForm" }]);
  });
});
