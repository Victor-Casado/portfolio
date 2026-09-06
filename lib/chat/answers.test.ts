import { describe, expect, it } from "vitest";
import { PortfolioChatEngine } from "./portfolio-chat";
import { ScriptedModelAdapter } from "./scripted-model";
import type { ModelAdapter } from "./model";
import { testPortfolio } from "@/lib/portfolio/test-fixture";

describe("visitor answers", () => {
  it("returns the answer, checked follow-ups, and selected evidence from one model call", async () => {
    let callCount = 0;
    const model: ModelAdapter = {
      complete: async () => {
        callCount += 1;
        return {
          content: null,
          toolCalls: [{
            id: "answer",
            name: "answer_question",
            arguments: JSON.stringify({
              message: "Alpha uses deterministic validation.",
              source_refs: ["alpha-ai-system"],
              evidence: [{
                source_ref: "alpha-ai-system",
                quote: "deterministic validation",
              }],
              questions: [{
                question: "What does Alpha evaluate?",
                source_refs: ["alpha-ai-system"],
              }],
              presentation: "project_grid",
              presentation_ids: ["alpha-ai-system"],
            }),
          }],
        };
      },
    };

    const result = await new PortfolioChatEngine(model).respond(
      { message: "What is Alpha?", history: [] },
      testPortfolio,
    );

    expect(callCount).toBe(1);
    expect(result.message).toBe("Alpha uses deterministic validation.");
    expect(result.suggestions).toEqual(["What does Alpha evaluate?"]);
    expect(result.blocks).toEqual([{
      type: "projectGrid",
      projects: [expect.objectContaining({ id: "alpha-ai-system" })],
    }]);
  });

  it("reads a structured answer returned as JSON text without exposing its source IDs", async () => {
    const model = new ScriptedModelAdapter([
      { content: JSON.stringify({
        message: "Alpha uses deterministic validation.",
        source_refs: ["alpha-ai-system"],
        evidence: [{ source_ref: "alpha-ai-system", quote: "deterministic validation" }],
        questions: [],
        presentation: "none",
        presentation_ids: [],
      }), toolCalls: [] },
    ]);
    const result = await new PortfolioChatEngine(model).respond({ message: "How does Alpha validate results?", history: [] }, testPortfolio);
    expect(result.message).toBe("Alpha uses deterministic validation.");
    expect(result.message).not.toContain("source_refs");
  });
  it("does not display provider prose that bypasses the grounded response schema", async () => {
    const model = new ScriptedModelAdapter([
      { content: "Alpha uses deterministic validation.", toolCalls: [] },
    ]);
    const result = await new PortfolioChatEngine(model).respond({ message: "How does Alpha validate results?", history: [] }, testPortfolio);
    expect(result.message).not.toBe("Alpha uses deterministic validation.");
    expect(result.source).toBe("fallback");
  });
  it("answers a narrow question directly after checking it against recorded facts", async () => {
    const model = new ScriptedModelAdapter([
      { content: null, toolCalls: [{ id: "answer", name: "answer_question", arguments: JSON.stringify({
        message: "Alpha uses deterministic validation and bounded model output.",
        source_refs: ["alpha-ai-system"],
        evidence: [{ source_ref: "alpha-ai-system", quote: "deterministic validation" }],
        questions: [{ question: "What does Alpha evaluate?", source_refs: ["alpha-ai-system"] }],
        presentation: "none",
        presentation_ids: [],
      }) }] },
    ]);
    const result = await new PortfolioChatEngine(model).respond({ message: "How does Alpha keep model output bounded? Answer briefly, without cards.", history: [] }, testPortfolio);
    expect(result.message).toBe("Alpha uses deterministic validation and bounded model output.");
    expect(result.blocks).toEqual([]);
    expect(result.suggestions).toEqual(["What does Alpha evaluate?"]);
    expect(result.source).toBe("openrouter");
  });

  it("withholds an answer whose evidence quote is not present in the cited record", async () => {
    const model = new ScriptedModelAdapter([
      { content: null, toolCalls: [{ id: "answer", name: "answer_question", arguments: JSON.stringify({
        message: "The owner speaks Spanish and earned $1 million with Alpha.", source_refs: ["profile"],
        evidence: [{ source_ref: "profile", quote: "earned $1 million" }],
        questions: [
          { question: "Which Spanish clients did the owner work with?", source_refs: ["profile"] },
          { question: "How does Alpha validate model output?", source_refs: ["alpha-ai-system"] },
        ],
        presentation: "none",
        presentation_ids: [],
      }) }] },
    ]);
    const result = await new PortfolioChatEngine(model).respond({ message: "Does the owner speak Spanish?", history: [] }, testPortfolio);
    expect(result.message).not.toMatch(/speaks Spanish|million/);
    expect(result.source).toBe("fallback");
  });

  it("states missing information directly without opening unrelated cards", async () => {
    const model = new ScriptedModelAdapter([
      { content: null, toolCalls: [{ id: "answer", name: "answer_question", arguments: JSON.stringify({
        message: "A résumé is not published in the recorded profile.", source_refs: ["profile"], questions: [],
        evidence: [],
        presentation: "none",
        presentation_ids: [],
      }) }] },
    ]);
    const result = await new PortfolioChatEngine(model).respond({ message: "Download the résumé", history: [] }, testPortfolio);
    expect(result.message).toBe("A résumé is not published in the recorded profile.");
    expect(result.blocks).toEqual([]);
  });

  it("keeps contact URLs in the action card instead of repeating them in prose", async () => {
    const model = new ScriptedModelAdapter([
      { content: null, toolCalls: [{ id: "answer", name: "answer_question", arguments: JSON.stringify({
        message: "The owner can be contacted through LinkedIn at linkedin.com/example or GitHub at github.com/example. An email is not published.",
        source_refs: ["profile"],
        evidence: [{ source_ref: "profile", quote: "https://example.com/linkedin" }],
        questions: [],
        presentation: "contact",
        presentation_ids: [],
      }) }] },
    ]);

    const result = await new PortfolioChatEngine(model).respond(
      { message: "How can I contact the owner?", history: [] },
      testPortfolio,
    );

    expect(result.message).toBe(
      "The owner can be contacted through LinkedIn or GitHub. An email is not published.",
    );
    expect(result.blocks).toEqual([{
      type: "contactActions",
      profile: testPortfolio.profile,
    }]);
  });

  it("keeps role-fit prose evidence-led instead of promotional", async () => {
    const model = new ScriptedModelAdapter([
      { content: null, toolCalls: [{ id: "answer", name: "answer_question", arguments: JSON.stringify({
        message: `${testPortfolio.profile.name} has strong fit for the test role because Alpha uses deterministic validation.`,
        source_refs: ["alpha-ai-system"],
        evidence: [{ source_ref: "alpha-ai-system", quote: "deterministic validation" }],
        questions: [],
        presentation: "project_grid",
        presentation_ids: ["alpha-ai-system"],
      }) }] },
    ]);

    const result = await new PortfolioChatEngine(model).respond(
      { message: "Assess the documented fit", history: [] },
      testPortfolio,
    );

    expect(result.message).toBe(
      `${testPortfolio.profile.name}'s recorded work aligns with the test role because Alpha uses deterministic validation.`,
    );
  });

  it("never publishes a positive draft without recorded evidence", async () => {
    const model = new ScriptedModelAdapter([
      { content: null, toolCalls: [{ id: "answer", name: "answer_question", arguments: JSON.stringify({
        message: "Unreviewed response.", source_refs: ["profile"], questions: [],
        evidence: [],
        presentation: "none",
        presentation_ids: [],
      }) }] },
    ]);
    const result = await new PortfolioChatEngine(model).respond({ message: "Tell me about the owner", history: [] }, testPortfolio);
    expect(result.message).not.toContain("Unreviewed");
    expect(result.source).toBe("fallback");
  });

  it("rejects an inferred current-employment status", async () => {
    const model = new ScriptedModelAdapter([
      { content: null, toolCalls: [{ id: "answer", name: "answer_question", arguments: JSON.stringify({
        message: "The owner is not currently employed and is seeking an internship.",
        source_refs: ["profile"],
        evidence: [{ source_ref: "profile", quote: "Test availability" }],
        questions: [],
        presentation: "none",
        presentation_ids: [],
      }) }] },
    ]);

    const result = await new PortfolioChatEngine(model).respond(
      { message: "Is the owner currently employed or looking for remote work?", history: [] },
      testPortfolio,
    );

    expect(result.message).toBe(testPortfolio.copy.chat.responses.unspecifiedWorkStatus);
  });

  it("grounds language answers in the profile facts without upgrading use to fluency", async () => {
    const portfolio = structuredClone(testPortfolio);
    portfolio.profile.facts = [
      "Victor taught chess in Spanish. The profile does not state a formal Spanish proficiency level.",
    ];
    let callCount = 0;
    const model: ModelAdapter = {
      complete: async ({ messages }) => {
        callCount += 1;
        if (callCount === 1) {
          expect(messages[0]?.content).toContain(portfolio.profile.facts[0]);
          return {
            content: null,
            toolCalls: [{
              id: "answer",
              name: "answer_question",
              arguments: JSON.stringify({
                message: "Victor has taught chess in Spanish, but his profile does not state a formal proficiency level.",
                source_refs: ["profile"],
                evidence: [{
                  source_ref: "profile",
                  quote: "Victor taught chess in Spanish",
                }],
                questions: [],
                presentation: "none",
                presentation_ids: [],
              }),
            }],
          };
        }
        throw new Error("The engine made an unexpected second model call");
      },
    };

    const result = await new PortfolioChatEngine(model).respond(
      { message: "Does Victor speak Spanish?", history: [] },
      portfolio,
    );

    expect(result.message).toBe(
      "Victor has taught chess in Spanish, but his profile does not state a formal proficiency level.",
    );
  });
});
