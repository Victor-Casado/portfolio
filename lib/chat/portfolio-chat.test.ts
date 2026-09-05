import { afterEach, describe, expect, it, vi } from "vitest";
import { roleFitTestPortfolio, testPortfolio } from "@/lib/portfolio/test-fixture";
import { PortfolioChatEngine } from "./portfolio-chat";
import type { ModelAdapter } from "./model";
import { ScriptedModelAdapter } from "./scripted-model";

const checkedQuestions = { content: null, toolCalls: [{ id: "checked", name: "check_answer", arguments: JSON.stringify({ supported: false, supported_question_indexes: [0, 1] }) }] };

afterEach(() => {
  vi.useRealTimers();
});

describe("PortfolioChat", () => {
  it("returns the grounded fallback when a provider never resolves", async () => {
    vi.useFakeTimers();
    const model: ModelAdapter = {
      complete: () => new Promise(() => undefined),
    };
    const responsePromise = new PortfolioChatEngine(model, {
      responseBudgetMs: 1_000,
    }).respond(
      { message: "Show me the strongest AI systems work", history: [] },
      testPortfolio,
    );

    await vi.advanceTimersByTimeAsync(1_000);

    await expect(responsePromise).resolves.toMatchObject({
      source: "fallback",
      blocks: [
        {
          type: "projectGrid",
          projects: expect.arrayContaining([
            expect.objectContaining({ id: "alpha-ai-system" }),
          ]),
        },
      ],
    });
  });

  it("cancels a slow provider when the response budget expires", async () => {
    vi.useFakeTimers();
    let providerWasCancelled = false;
    const model: ModelAdapter = {
      complete: ({ signal }) =>
        new Promise((resolve, reject) => {
          const timer = setTimeout(
            () => resolve({ content: null, toolCalls: [] }),
            5_000,
          );
          signal?.addEventListener(
            "abort",
            () => {
              providerWasCancelled = true;
              clearTimeout(timer);
              reject(signal.reason);
            },
            { once: true },
          );
        }),
    };
    const responsePromise = new PortfolioChatEngine(model, {
      responseBudgetMs: 1_000,
    }).respond(
      { message: "What is Victor's background?", history: [] },
      testPortfolio,
    );

    await vi.advanceTimersByTimeAsync(1_000);
    const response = await responsePromise;

    expect(providerWasCancelled).toBe(true);
    expect(response.source).toBe("fallback");
    expect(response.blocks).toEqual([
      { type: "profileSummary", profile: testPortfolio.profile },
    ]);
  });

  it("uses the same response budget for follow-up suggestion generation", async () => {
    vi.useFakeTimers();
    let callCount = 0;
    const model: ModelAdapter = {
      complete: ({ signal }) => {
        callCount += 1;
        if (callCount === 1) {
          return Promise.resolve({ content: null, toolCalls: [] });
        }
        return new Promise((resolve, reject) => {
          const timer = setTimeout(
            () => resolve({ content: null, toolCalls: [] }),
            5_000,
          );
          signal?.addEventListener(
            "abort",
            () => {
              clearTimeout(timer);
              reject(signal.reason);
            },
            { once: true },
          );
        });
      },
    };
    const responsePromise = new PortfolioChatEngine(model, {
      responseBudgetMs: 1_000,
    }).respond(
      { message: "Show me the strongest AI systems work", history: [] },
      testPortfolio,
    );

    await vi.advanceTimersByTimeAsync(1_000);
    const response = await responsePromise;

    expect(callCount).toBe(2);
    expect(response.source).toBe("fallback");
  });

  it("keeps a normal provider response inside the response budget", async () => {
    const model = new ScriptedModelAdapter([
      {
        content: null,
        toolCalls: [
          {
            id: "call-normal",
            name: "show_profile",
            arguments: "{}",
          },
          {
            id: "call-normal-questions",
            name: "suggest_questions",
            arguments: JSON.stringify({
              questions: ["What did Victor build?", "How can I contact Victor?"],
            }),
          },
        ],
      },
      { content: null, toolCalls: [] },
    ]);

    const response = await new PortfolioChatEngine(model, {
      responseBudgetMs: 1_000,
    }).respond(
      { message: "What is Victor's background?", history: [] },
      testPortfolio,
    );

    expect(response.source).toBe("openrouter");
    expect(response.blocks).toEqual([
      { type: "profileSummary", profile: testPortfolio.profile },
    ]);
  });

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
      checkedQuestions,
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
      checkedQuestions,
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

  it("gets follow-up questions from providers that support auto tool choice only", async () => {
    const questions = ["What does Alpha evaluate?", "How does Alpha limit model output?"];
    let calls = 0;
    const model: ModelAdapter = {
      complete: async ({ tools, toolChoice }) => {
        calls += 1;
        if (calls === 1) {
          return {
            content: null,
            toolCalls: [{ id: "profile", name: "show_profile", arguments: "{}" }],
          };
        }
        if (calls === 2) return { content: null, toolCalls: [] };
        if (tools.some((tool) => tool.function.name === "check_answer")) return checkedQuestions;
        if (toolChoice !== "auto") throw new Error("Unsupported forced tool choice");
        expect(tools.map((tool) => tool.function.name)).toEqual(["suggest_questions"]);
        return {
          content: null,
          toolCalls: [{ id: "questions", name: "suggest_questions", arguments: JSON.stringify({ questions }) }],
        };
      },
    };

    const response = await new PortfolioChatEngine(model).respond(
      { message: "Show the background", history: [] },
      testPortfolio,
    );

    expect(response.source).toBe("openrouter");
    expect(response.suggestions).toEqual(questions);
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

  it("renders a repeated model-selected detail only once", async () => {
    const model = new ScriptedModelAdapter([
      {
        content: null,
        toolCalls: ["first", "second"].map((id) => ({
          id,
          name: "show_project_detail",
          arguments: JSON.stringify({ project_id: "alpha-ai-system" }),
        })),
      },
      { content: null, toolCalls: [] },
    ]);

    const response = await new PortfolioChatEngine(model).respond(
      { message: "Open Alpha", history: [] },
      testPortfolio,
    );

    expect(response.blocks).toEqual([{
      type: "projectDetail",
      project: expect.objectContaining({ id: "alpha-ai-system" }),
    }]);
  });

  it("withholds prose when the provider does not return a valid factual check", async () => {
    const model = new ScriptedModelAdapter([
      { content: "Here is how the system works.", toolCalls: [] },
      {
        content: null,
        toolCalls: [{
          id: "questions",
          name: "suggest_questions",
          arguments: JSON.stringify({ questions: ["How does Alpha work?", "What does Alpha evaluate?"] }),
        }],
      },
    ]);

    const response = await new PortfolioChatEngine(model).respond(
      {
        message: "How does Alpha work?",
        history: [{ role: "assistant", content: "Alpha AI System", presentedProjectIds: ["alpha-ai-system"] }],
      },
      testPortfolio,
    );

    expect(response.source).toBe("fallback");
    expect(response.blocks).toEqual([]);
    expect(response.message).toBe(testPortfolio.copy.chat.responses.unverifiedAnswer);
    expect(response.message).not.toContain("Here is how the system works");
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
        expect.objectContaining({ id: "gamma-security" }),
      ],
    }]);
  });

  it("turns model-selected evidence into a grounded role assessment", async () => {
    const model = new ScriptedModelAdapter([
      {
        content: "",
        toolCalls: [
          { id: "show", name: "show_projects", arguments: JSON.stringify({ project_ids: ["alpha-ai-system", "beta-product"] }) },
          { id: "questions", name: "suggest_questions", arguments: JSON.stringify({ questions: ["Compare the projects", "Show the strongest evidence"] }) },
        ],
      },
      { content: "Model prose is not used as evidence.", toolCalls: [] },
      checkedQuestions,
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
      ],
    }]);
    expect(response.suggestions).toEqual(["Compare the projects", "Show the strongest evidence"]);
  });

  it("removes an irrelevant project selected by the provider from a role assessment", async () => {
    const model = new ScriptedModelAdapter([
      {
        content: "",
        toolCalls: [{
          id: "show",
          name: "show_projects",
          arguments: JSON.stringify({
            project_ids: [
              "delta-developer-tool",
              "alpha-ai-system",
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
              "How does the fictional developer tool work?",
              "What test workflow does it automate?",
            ],
          }),
        }],
      },
    ]);

    const response = await new PortfolioChatEngine(model).respond(
      {
        message: "Assess Test Portfolio Owner's fit for the AI engineering intern role, with an emphasis on developer tooling. Cite the case studies that support the assessment.",
        history: [],
      },
      roleFitTestPortfolio,
    );

    expect(response.blocks).toEqual([{
      type: "roleAssessment",
      role: "AI engineering intern",
      priority: "developer tooling",
      projects: [
        expect.objectContaining({ id: "delta-developer-tool" }),
      ],
    }]);
    expect(response.message).toContain("Delta Developer Tool");
    expect(response.message).not.toContain("Alpha AI System");
  });

  it("uses the same relevance filter for a deterministic role assessment", async () => {
    const model = new ScriptedModelAdapter([new Error("provider unavailable")]);

    const response = await new PortfolioChatEngine(model).respond(
      {
        message: "Assess Test Portfolio Owner's fit for the AI engineering intern role, with an emphasis on developer tooling. Cite the case studies that support the assessment.",
        history: [],
      },
      roleFitTestPortfolio,
    );

    expect(response.source).toBe("fallback");
    expect(response.blocks[0]).toEqual({
      type: "roleAssessment",
      role: "AI engineering intern",
      priority: "developer tooling",
      projects: [
        expect.objectContaining({ id: "delta-developer-tool" }),
      ],
    });
    expect(response.blocks[0]).not.toEqual(expect.objectContaining({
      projects: expect.arrayContaining([
        expect.objectContaining({ id: "alpha-ai-system" }),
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
