import { describe, expect, it } from "vitest";
import portfolioFile from "@/content/portfolio.json";
import { PortfolioDocumentSchema } from "@/lib/portfolio/schema";
import type { ModelAdapter, ModelCompletion } from "./model";
import { PortfolioChatEngine } from "./portfolio-chat";

const portfolio = PortfolioDocumentSchema.parse(portfolioFile);

function modelWith(result: object): ModelAdapter {
  return {
    async complete(input): Promise<ModelCompletion> {
      expect(input.tools[0].function.name).toBe("answer_question");
      expect(input.toolChoice).toEqual({ type: "function", function: { name: "answer_question" } });
      expect(input.messages.at(-1)).toEqual({ role: "user", content: "Show relevant work" });
      return {
        content: null,
        toolCalls: [{ id: "1", name: "answer_question", arguments: JSON.stringify(result) }],
      };
    },
  };
}

describe("PortfolioChatEngine", () => {
  it("returns model prose and hydrates only recorded project IDs", async () => {
    const result = await new PortfolioChatEngine(modelWith({
      message: "Victor built internal AI systems at Saaf.",
      card_ids: [portfolio.projects[0].id, "invented-project"],
      questions: ["How did the knowledge platform work?"],
      show_role_form: false,
      open_card_id: portfolio.projects[0].id,
    })).respond({ message: "Show relevant work", history: [] }, portfolio);

    expect(result.message).toBe("Victor built internal AI systems at Saaf.");
    expect(result.blocks).toEqual([{ type: "projectGrid", projects: [portfolio.projects[0]] }]);
    expect(result.suggestions).toEqual(["How did the knowledge platform work?"]);
    expect(result.openProjectId).toBe(portfolio.projects[0].id);
    expect(result.source).toBe("openrouter");
  });

  it("can ask for role details without inventing a special card type", async () => {
    const result = await new PortfolioChatEngine(modelWith({
      message: "Choose a role and priority for the assessment.",
      card_ids: [portfolio.projects[0].id],
      questions: [],
      show_role_form: true,
      open_card_id: portfolio.projects[0].id,
    })).respond({ message: "Show relevant work", history: [] }, portfolio);

    expect(result.blocks).toEqual([{ type: "roleFitForm" }]);
    expect(result.openProjectId).toBeNull();
  });

  it("normalizes a single generated question", async () => {
    const result = await new PortfolioChatEngine(modelWith({
      message: "Victor's documented work centers on applied AI.",
      card_ids: [],
      questions: "What did Victor build at Saaf?",
      show_role_form: false,
    })).respond({ message: "Show relevant work", history: [] }, portfolio);

    expect(result.suggestions).toEqual(["What did Victor build at Saaf?"]);
  });

  it("drops generated questions that ask the visitor for personal context", async () => {
    const result = await new PortfolioChatEngine(modelWith({
      message: "Victor's documented work centers on applied AI.",
      card_ids: [],
      questions: ["Which project matches your interests?"],
      show_role_form: false,
    })).respond({ message: "Show relevant work", history: [] }, portfolio);

    expect(result.suggestions).toEqual([]);
  });

  it("rejects prose that bypasses the required answer tool", async () => {
    const model: ModelAdapter = {
      async complete() {
        return { content: "Unstructured prose", toolCalls: [] };
      },
    };

    await expect(new PortfolioChatEngine(model).respond({ message: "Show relevant work", history: [] }, portfolio))
      .rejects.toThrow("OpenRouter returned an invalid answer");
  });
});
