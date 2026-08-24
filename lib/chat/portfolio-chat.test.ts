import { describe, expect, it } from "vitest";
import portfolioFile from "@/content/portfolio.json";
import { PortfolioDocumentSchema } from "@/lib/portfolio/schema";
import { testPortfolio } from "@/lib/portfolio/test-fixture";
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
            arguments: JSON.stringify({ project_ids: ["alpha-ai-system"] }),
          },
        ],
      },
      {
        content:
          "Alpha is the strongest fictional AI example.",
        toolCalls: [],
      },
    ]);
    const chat = new PortfolioChatEngine(model);

    const response = await chat.respond(
      { message: "Show me the strongest AI systems work", history: [] },
      testPortfolio,
    );

    expect(response.message).toContain("Alpha AI System");
    expect(response.blocks).toEqual([
      {
        type: "projectGrid",
        projects: [expect.objectContaining({ id: "alpha-ai-system" })],
      },
    ]);
  });

  it("lets the model present the verified profile", async () => {
    const model = new ScriptedModelAdapter([
      {
        content: null,
        toolCalls: [
          {
            id: "call-profile",
            name: "show_profile",
            arguments: "{}",
          },
        ],
      },
      { content: null, toolCalls: [] },
    ]);

    const response = await new PortfolioChatEngine(model).respond(
      { message: "What is Victor's background?", history: [] },
      testPortfolio,
    );

    expect(response.blocks).toEqual([
      { type: "profileSummary", profile: testPortfolio.profile },
    ]);
  });

  it("accepts model-written follow-up questions with a project detail", async () => {
    const model = new ScriptedModelAdapter([
      {
        content: null,
        toolCalls: [
          {
            id: "call-detail",
            name: "show_project_detail",
            arguments: JSON.stringify({ project_id: "alpha-ai-system" }),
          },
          {
            id: "call-questions",
            name: "suggest_questions",
            arguments: JSON.stringify({
              questions: [
                "How does the Alpha architecture work?",
                "Which project is closest to Alpha?",
              ],
            }),
          },
        ],
      },
      { content: null, toolCalls: [] },
    ]);

    const response = await new PortfolioChatEngine(model).respond(
      { message: "Open the Alpha case study", history: [] },
      testPortfolio,
    );

    expect(response.blocks).toEqual([
      {
        type: "projectDetail",
        project: expect.objectContaining({ id: "alpha-ai-system" }),
      },
    ]);
    expect(response.suggestions).toEqual([
      "How does the Alpha architecture work?",
      "Which project is closest to Alpha?",
    ]);
  });

  it("requests model-written questions after the presentation when needed", async () => {
    const model = new ScriptedModelAdapter([
      {
        content: null,
        toolCalls: [
          {
            id: "call-projects",
            name: "show_projects",
            arguments: JSON.stringify({ project_ids: ["alpha-ai-system"] }),
          },
        ],
      },
      { content: null, toolCalls: [] },
      {
        content: null,
        toolCalls: [
          {
            id: "call-required-questions",
            name: "suggest_questions",
            arguments: JSON.stringify({
              questions: [
                "What does Alpha evaluate?",
                "How does Alpha limit model output?",
              ],
            }),
          },
        ],
      },
    ]);

    const response = await new PortfolioChatEngine(model).respond(
      { message: "Show Alpha", history: [] },
      testPortfolio,
    );

    expect(response.suggestions).toEqual([
      "What does Alpha evaluate?",
      "How does Alpha limit model output?",
    ]);
  });

  it("returns a grounded deterministic result when the model provider fails", async () => {
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);
    const chat = new PortfolioChatEngine(model);

    const response = await chat.respond(
      { message: "Show me the strongest AI systems work", history: [] },
      testPortfolio,
    );

    expect(response.source).toBe("fallback");
    expect(response.blocks[0]).toEqual({
      type: "projectGrid",
      projects: expect.arrayContaining([
        expect.objectContaining({ id: "alpha-ai-system" }),
      ]),
    });
  });

  it("returns the verified profile for background questions when the provider fails", async () => {
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);

    const response = await new PortfolioChatEngine(model).respond(
      { message: "What is Victor's UMD background and graduation date?", history: [] },
      testPortfolio,
    );

    expect(response.source).toBe("fallback");
    expect(response.blocks).toEqual([
      { type: "profileSummary", profile: testPortfolio.profile },
    ]);
  });

  it("opens one project detail for an explicit fallback case-study request", async () => {
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);

    const response = await new PortfolioChatEngine(model).respond(
      { message: "Tell me more about Alpha AI System", history: [] },
      testPortfolio,
    );

    expect(response.source).toBe("fallback");
    expect(response.blocks).toEqual([
      {
        type: "projectDetail",
        project: expect.objectContaining({ id: "alpha-ai-system" }),
      },
    ]);
  });

  it("does not open an arbitrary fallback detail for a generic architecture question", async () => {
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);
    const portfolio = {
      ...testPortfolio,
      projects: testPortfolio.projects.map((project, index) => index === 0
        ? { ...project, summary: `${project.summary} It uses common architecture patterns.` }
        : project),
    };

    const response = await new PortfolioChatEngine(model).respond(
      { message: "What architecture patterns does he use?", history: [] },
      portfolio,
    );

    expect(response.source).toBe("fallback");
    expect(response.blocks[0]?.type).toBe("projectGrid");
  });

  it("uses featured projects for broad deterministic recommendations", async () => {
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);
    const portfolio = {
      ...testPortfolio,
      projects: testPortfolio.projects.map((project) => ({
        ...project,
        featured: project.id === "beta-product",
      })),
    };

    const response = await new PortfolioChatEngine(model).respond(
      { message: "Give me a portfolio overview", history: [] },
      portfolio,
    );

    expect(response.blocks[0]).toEqual({
      type: "projectGrid",
      projects: [expect.objectContaining({ id: "beta-product" })],
    });
  });

  it("returns secondary proof when asked for independent projects", async () => {
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);
    const portfolio = {
      ...testPortfolio,
      projects: testPortfolio.projects.map((project) => ({
        ...project,
        featured: project.id === "alpha-ai-system",
      })),
    };

    const response = await new PortfolioChatEngine(model).respond(
      { message: "Show Victor's other independent projects", history: [] },
      portfolio,
    );

    expect(response.blocks[0]).toEqual({
      type: "projectGrid",
      projects: expect.arrayContaining([
        expect.objectContaining({ id: "beta-product" }),
      ]),
    });
  });

  it("falls back to repository order when no project is featured", async () => {
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);
    const portfolio = {
      ...testPortfolio,
      projects: testPortfolio.projects.map((project) => ({
        ...project,
        featured: false,
      })),
    };

    const response = await new PortfolioChatEngine(model).respond(
      { message: "Give me a portfolio overview", history: [] },
      portfolio,
    );

    expect(response.blocks[0]).toEqual({
      type: "projectGrid",
      projects: expect.arrayContaining([
        expect.objectContaining({ id: "alpha-ai-system" }),
      ]),
    });
  });

  it("does not mix unrelated featured projects into specific searches", async () => {
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);
    const portfolio = {
      ...testPortfolio,
      projects: testPortfolio.projects.map((project) => ({
        ...project,
        featured: project.id === "beta-product",
      })),
    };

    const response = await new PortfolioChatEngine(model).respond(
      { message: "Show me the Gamma security project", history: [] },
      portfolio,
    );

    expect(response.blocks[0]).toEqual({
      type: "projectGrid",
      projects: [expect.objectContaining({ id: "gamma-security" })],
    });
  });

  it("uses architecture facts from repository content for fallback search", async () => {
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);
    const portfolio = {
      ...testPortfolio,
      projects: testPortfolio.projects.map((project) => ({
        ...project,
        architecture:
          project.id === "alpha-ai-system"
            ? "A fictional event lattice coordinates bounded model calls."
            : project.architecture,
        featured: project.id === "beta-product",
      })),
    };

    const response = await new PortfolioChatEngine(model).respond(
      { message: "Which project uses an event lattice?", history: [] },
      portfolio,
    );

    expect(response.blocks[0]).toEqual({
      type: "projectGrid",
      projects: [expect.objectContaining({ id: "alpha-ai-system" })],
    });
  });

  it("does not treat AI as a substring inside technology names", async () => {
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);
    const portfolio = {
      ...testPortfolio,
      projects: testPortfolio.projects.map((project) =>
        project.id === "beta-product"
          ? {
              ...project,
              kicker: "Realtime product systems",
              summary: "A fictional multiplayer product.",
              problem: "Coordinate realtime participants.",
              solution: "Use a browser client and server.",
              architecture: "A realtime client-server system.",
              outcomes: ["Test realtime outcome"],
              tech: ["Tailwind"],
              featured: false,
            }
          : project,
      ),
    };

    const response = await new PortfolioChatEngine(model).respond(
      { message: "Show AI work", history: [] },
      portfolio,
    );

    expect(response.blocks[0]).toEqual({
      type: "projectGrid",
      projects: expect.not.arrayContaining([
        expect.objectContaining({ id: "beta-product" }),
      ]),
    });
  });

  it("does not match generic search terms inside unrelated words", async () => {
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);
    const portfolio = {
      ...testPortfolio,
      projects: testPortfolio.projects.map((project) => ({
        ...project,
        featured: project.id === "alpha-ai-system",
      })),
    };

    const response = await new PortfolioChatEngine(model).respond(
      { message: "Show tail work", history: [] },
      portfolio,
    );

    expect(response.blocks[0]).toEqual({
      type: "projectGrid",
      projects: [expect.objectContaining({ id: "alpha-ai-system" })],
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
            arguments: JSON.stringify({ project_ids: ["alpha-ai-system"] }),
          },
        ],
      },
      {
        content: "The owner grew Alpha to one million paying users.",
        toolCalls: [],
      },
    ]);

    const response = await new PortfolioChatEngine(model).respond(
      { message: "What proves the owner can build AI products?", history: [] },
      testPortfolio,
    );

    expect(response.message).not.toContain("one million");
    expect(response.message).toContain("Alpha AI System");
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
            presentedProjectIds: ["alpha-ai-system", "beta-product"],
          },
        ],
      },
      testPortfolio,
    );

    expect(response.blocks[0]).toEqual({
      type: "projectComparison",
      projects: [
        expect.objectContaining({ id: "alpha-ai-system" }),
        expect.objectContaining({ id: "beta-product" }),
      ],
    });
  });

  it("renders the predefined role-fit form when the provider is unavailable", async () => {
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);

    const response = await new PortfolioChatEngine(model).respond(
      { message: "Assess Victor for a role", history: [] },
      testPortfolio,
    );

    expect(response.source).toBe("fallback");
    expect(response.blocks).toEqual([{ type: "roleFitForm" }]);
  });

  it("returns a grounded assessment with featured evidence after the role-fit form is submitted", async () => {
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);
    const portfolio = {
      ...testPortfolio,
      projects: testPortfolio.projects.map((project) => ({
        ...project,
        featured: project.id === "alpha-ai-system",
      })),
    };

    const response = await new PortfolioChatEngine(model).respond(
      {
        message: "Assess Test Person's fit for a AI engineer role focused on reliable systems.",
        history: [],
      },
      portfolio,
    );

    expect(response.message).toContain("AI engineer");
    expect(response.message).toContain("reliable systems");
    expect(response.message).toContain("Alpha AI System");
    expect(response.blocks).toEqual([{
      type: "roleAssessment",
      role: "AI engineer",
      priority: "reliable systems",
      projects: [
        expect.objectContaining({ id: "alpha-ai-system" }),
        expect.objectContaining({ id: "beta-product" }),
        expect.objectContaining({ id: "gamma-security" }),
      ],
    }]);
  });

  it("turns model-selected evidence into a grounded role assessment", async () => {
    const model = new ScriptedModelAdapter([
      {
        content: "",
        toolCalls: [{ id: "show", name: "show_projects", arguments: JSON.stringify({ project_ids: ["alpha-ai-system", "beta-product"] }) }],
      },
      { content: "Model prose is not used as evidence.", toolCalls: [] },
      { content: "", toolCalls: [{ id: "questions", name: "suggest_questions", arguments: JSON.stringify({ questions: ["Compare the projects", "Show the strongest evidence"] }) }] },
    ]);
    const portfolio = {
      ...testPortfolio,
      projects: testPortfolio.projects.map((project) => ({
        ...project,
        featured: project.id === "alpha-ai-system",
      })),
    };

    const response = await new PortfolioChatEngine(model).respond(
      { message: "Assess Test Person's fit for a AI engineer role focused on reliable systems.", history: [] },
      portfolio,
    );

    expect(response.source).toBe("openrouter");
    expect(response.blocks).toEqual([{
      type: "roleAssessment",
      role: "AI engineer",
      priority: "reliable systems",
      projects: [
        expect.objectContaining({ id: "alpha-ai-system" }),
        expect.objectContaining({ id: "beta-product" }),
      ],
    }]);
    expect(response.suggestions).toEqual(["Compare the projects", "Show the strongest evidence"]);
  });

  it("removes an irrelevant project selected by the provider from a role assessment", async () => {
    const portfolio = PortfolioDocumentSchema.parse(portfolioFile);
    const model = new ScriptedModelAdapter([
      {
        content: "",
        toolCalls: [{
          id: "show",
          name: "show_projects",
          arguments: JSON.stringify({
            project_ids: [
              "saaf-ai-knowledge-platform",
              "enes100-autonomous-vehicle",
            ],
          }),
        }],
      },
      { content: "", toolCalls: [] },
      {
        content: "",
        toolCalls: [{
          id: "questions",
          name: "suggest_questions",
          arguments: JSON.stringify({
            questions: [
              "How did Victor build the knowledge platform?",
              "What developer workflow did Victor automate?",
            ],
          }),
        }],
      },
    ]);

    const response = await new PortfolioChatEngine(model).respond(
      {
        message: "Assess Victor Casado's fit for the AI engineering intern role, with an emphasis on developer tooling. Cite the case studies that support the assessment.",
        history: [],
      },
      portfolio,
    );

    expect(response.blocks).toEqual([{
      type: "roleAssessment",
      role: "AI engineering intern",
      priority: "developer tooling",
      projects: [
        expect.objectContaining({ id: "saaf-ai-knowledge-platform" }),
      ],
    }]);
    expect(response.message).toContain("Saaf AI Knowledge Platform");
    expect(response.message).not.toContain("ENES100 Autonomous Vehicle");
  });

  it("uses the same relevance filter for a deterministic role assessment", async () => {
    const portfolio = PortfolioDocumentSchema.parse(portfolioFile);
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);

    const response = await new PortfolioChatEngine(model).respond(
      {
        message: "Assess Victor Casado's fit for the AI engineering intern role, with an emphasis on developer tooling. Cite the case studies that support the assessment.",
        history: [],
      },
      portfolio,
    );

    expect(response.source).toBe("fallback");
    expect(response.blocks[0]).toEqual({
      type: "roleAssessment",
      role: "AI engineering intern",
      priority: "developer tooling",
      projects: [
        expect.objectContaining({ id: "saaf-ai-knowledge-platform" }),
        expect.objectContaining({ id: "saaf-loan-document-ai" }),
      ],
    });
    expect(response.blocks[0]).not.toEqual(expect.objectContaining({
      projects: expect.arrayContaining([
        expect.objectContaining({ id: "enes100-autonomous-vehicle" }),
      ]),
    }));
  });

  it("does not substitute unrelated evidence when nothing matches", async () => {
    const portfolio = {
      ...testPortfolio,
      projects: testPortfolio.projects.map((project) => ({
        ...project,
        title: "Unrelated cooking project",
        kicker: "Recipe planning",
        summary: "A project about planning meals.",
        problem: "Choose a recipe.",
        solution: "Write a shopping list.",
        architecture: "Recipes are grouped by meal.",
        outcomes: ["Documented a recipe"],
        tech: ["Kitchen tools"],
      })),
    };
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);

    const response = await new PortfolioChatEngine(model).respond(
      {
        message: "Assess Test Person's fit for a AI engineer role focused on reliable systems.",
        history: [],
      },
      portfolio,
    );

    expect(response.blocks).toEqual([]);
    expect(response.message).toBe(
      "No project in this repository directly supports Test Portfolio Owner's AI engineer assessment for reliable systems.",
    );
  });
});
