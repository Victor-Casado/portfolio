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
      expect(input.tools[0].function.description).toBe(portfolio.copy.agent.tools.answerQuestion);
      expect(JSON.stringify(input.tools[0].function.parameters)).toContain(portfolio.copy.agent.tools.message);
      const outcomeRule = portfolio.copy.agent.system.instructions.find((instruction) =>
        instruction.startsWith("Do not claim that work improved speed"),
      )!;
      expect(portfolio.copy.agent.tools.message).toContain(outcomeRule);
      const roleRule = portfolio.copy.agent.system.instructions.find((instruction) =>
        instruction.startsWith("For every question asking whether Victor fits a role"),
      )!;
      for (const sharedRule of [
        "both a specific role and a separate hiring priority",
        "A role title alone is not a priority.",
        "Words inside the role title do not count as a separate priority.",
      ]) {
        expect(roleRule).toContain(sharedRule);
        expect(portfolio.copy.agent.tools.showRoleForm).toContain(sharedRule);
      }
      const assessmentRule = portfolio.copy.agent.system.instructions.find((instruction) =>
        instruction.startsWith("Treat a hiring priority as an evaluation criterion"),
      )!;
      expect(assessmentRule).toContain("check every supplied profile fact and project");
      expect(assessmentRule).toContain("evaluate the visitor's named criterion only");
      expect(portfolio.copy.agent.tools.message).toContain(assessmentRule);
      expect(input.messages[0].content).not.toContain('"accent"');
      const systemPrompt = input.messages[0].content;
      const evidencePosition = systemPrompt.indexOf(portfolio.copy.agent.system.indexLabel);
      const finalInstruction = portfolio.copy.agent.system.instructions.at(-1)!;
      expect(evidencePosition).toBeGreaterThan(-1);
      expect(evidencePosition).toBeLessThan(systemPrompt.indexOf(finalInstruction));
      expect(systemPrompt.endsWith(finalInstruction)).toBe(true);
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
  it("opens the role-fit workflow before assessing an incomplete hiring request", async () => {
    const model: ModelAdapter = {
      async complete() {
        throw new Error("The model should not assess an incomplete role-fit request");
      },
    };

    const result = await new PortfolioChatEngine(model).respond({
      message: "I'm considering Victor for an applied AI internship. Does he fit?",
      history: [],
    }, portfolio);

    expect(result).toEqual({
      message: portfolio.copy.chat.roleFit.requestMessage,
      blocks: [{
        type: "roleFitForm",
        role: "applied AI internship",
        priority: "",
      }],
      openProjectId: null,
      source: "workflow",
    });
  });

  it("leaves role-fit follow-ups with conversation history to the model", async () => {
    let modelCalled = false;
    const model: ModelAdapter = {
      async complete() {
        modelCalled = true;
        return {
          content: null,
          toolCalls: [{
            id: "1",
            name: "answer_question",
            arguments: JSON.stringify({
              message: "Victor's recorded experience supports the stated criterion.",
              card_ids: [],
              show_role_form: false,
              open_card_id: null,
            }),
          }],
        };
      },
    };

    await new PortfolioChatEngine(model).respond({
      message: "Does Victor fit?",
      history: [
        { role: "user", content: "The role is platform engineering intern and reliability matters most." },
        { role: "assistant", content: "Understood." },
      ],
    }, portfolio);

    expect(modelCalled).toBe(true);
  });

  it("returns model prose and hydrates only recorded project IDs", async () => {
    const result = await new PortfolioChatEngine(modelWith({
      message: "Victor built internal AI systems — including retrieval tools — at Saaf.",
      card_ids: [portfolio.projects[0].id, "invented-project"],
      show_role_form: false,
      open_card_id: portfolio.projects[0].id,
    })).respond({ message: "Show relevant work", history: [] }, portfolio);

    expect(result.message).toBe("Victor built internal AI systems, including retrieval tools, at Saaf.");
    expect(result.blocks).toEqual([{ type: "projectGrid", projects: [portfolio.projects[0]] }]);
    expect(result).not.toHaveProperty("suggestions");
    expect(result.openProjectId).toBe(portfolio.projects[0].id);
    expect(result.source).toBe("openrouter");
  });

  it("can ask for role details without inventing a special card type", async () => {
    const result = await new PortfolioChatEngine(modelWith({
      message: "Choose a role and priority for the assessment.",
      card_ids: [portfolio.projects[0].id],
      show_role_form: true,
      role_fit: { role: "AI engineering intern", priority: "" },
      open_card_id: portfolio.projects[0].id,
    })).respond({ message: "Show relevant work", history: [] }, portfolio);

    expect(result.message).toBe(portfolio.copy.chat.roleFit.requestMessage);
    expect(result.blocks).toEqual([{
      type: "roleFitForm",
      role: "AI engineering intern",
      priority: "",
    }]);
    expect(result.openProjectId).toBeNull();
  });

  it("preserves both sides of the conversation for follow-up questions", async () => {
    let sentMessages: Parameters<ModelAdapter["complete"]>[0]["messages"] = [];
    const model: ModelAdapter = {
      async complete(input) {
        sentMessages = input.messages;
        return {
          content: null,
          toolCalls: [{
            id: "1",
            name: "answer_question",
            arguments: JSON.stringify({
              message: "Victor has not stated the team size.",
              card_ids: [],
              show_role_form: false,
              open_card_id: null,
            }),
          }],
        };
      },
    };

    await new PortfolioChatEngine(model).respond({
      message: "How large was that team?",
      history: [
        { role: "user", content: "What did Victor build at Saaf?" },
        {
          role: "assistant",
          content: "Victor built an internal RAG platform.",
          presentedProjectIds: [portfolio.projects[0].id],
        },
      ],
    }, portfolio);

    expect(sentMessages.slice(1)).toEqual([
      { role: "user", content: "What did Victor build at Saaf?" },
      { role: "assistant", content: "Victor built an internal RAG platform." },
      { role: "system", content: `${portfolio.copy.agent.system.presentedIdsLabel} ${portfolio.projects[0].id}` },
      { role: "user", content: "How large was that team?" },
    ]);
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

  it("rejects placeholder prose even when the model returns valid cards", async () => {
    await expect(new PortfolioChatEngine(modelWith({
      message: "...",
      card_ids: [portfolio.projects[0].id],
      show_role_form: false,
      open_card_id: null,
    })).respond({ message: "Show relevant work", history: [] }, portfolio))
      .rejects.toThrow("OpenRouter returned an invalid answer");
  });
});
