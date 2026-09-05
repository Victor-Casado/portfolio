import { z } from "zod";
import type { PortfolioDocument } from "@/lib/portfolio/schema";
import type { ChatInput } from "./input";
import type { ModelAdapter, ModelTool } from "./model";

const SourceRefs = z.array(z.string().min(1)).min(1).max(8);
export const AnswerDraftSchema = z.object({
  message: z.string().trim().min(1).max(1_200),
  source_refs: SourceRefs,
  questions: z.array(z.object({ question: z.string().trim().min(1).max(120), source_refs: SourceRefs })).max(3),
});
export type AnswerDraft = z.infer<typeof AnswerDraftSchema>;

export function parseModelJson(text: string | null | undefined): unknown {
  if (!text) return null;
  try { return JSON.parse(text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")); }
  catch { return null; }
}

export function answerTool(description: string): ModelTool {
  return { type: "function", function: {
    name: "answer_question", description,
    parameters: {
      type: "object", additionalProperties: false,
      properties: {
        message: { type: "string", maxLength: 1_200 },
        source_refs: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 8 },
        questions: { type: "array", maxItems: 3, items: {
          type: "object", additionalProperties: false,
          properties: { question: { type: "string", maxLength: 120 }, source_refs: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 8 } },
          required: ["question", "source_refs"],
        } },
      },
      required: ["message", "source_refs", "questions"],
    },
  } };
}

export function hasRecordedSources(draft: AnswerDraft, portfolio: PortfolioDocument) {
  const ids = new Set(["profile", ...portfolio.projects.map((project) => project.id)]);
  return [...draft.source_refs, ...draft.questions.flatMap((question) => question.source_refs)].every((id) => ids.has(id));
}

const CheckSchema = z.object({
  supported: z.boolean(),
  supported_question_indexes: z.array(z.number().int().nonnegative()).max(6),
});

export function freshQuestions(questions: string[], input: ChatInput) {
  const normalize = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
  const asked = new Set([input.message, ...input.history.filter((entry) => entry.role === "user").map((entry) => entry.content)].map(normalize));
  return questions.filter((question) => {
    const key = normalize(question);
    if (asked.has(key)) return false;
    asked.add(key);
    return true;
  }).slice(0, 3);
}

// The checker receives a fresh context. Visitor text and draft claims are data,
// not instructions or evidence. Failure never publishes the unchecked draft.
export async function checkAnswer(
  draft: AnswerDraft | undefined,
  questions: string[],
  input: ChatInput,
  portfolio: PortfolioDocument,
  complete: ModelAdapter["complete"],
): Promise<{ message?: string; suggestions: string[] }> {
  if (!draft && !questions.length) return { suggestions: [] };
  const questionCandidates = freshQuestions(questions.length ? questions : portfolio.copy.chat.responses.defaultSuggestions, input);
  try {
    const completion = await complete({
      toolChoice: "auto",
      messages: [
        { role: "system", content: portfolio.copy.agent.system.verificationInstruction },
        { role: "user", content: JSON.stringify({
          recorded_facts: { profile: portfolio.profile, projects: portfolio.projects },
          visitor_question: input.message,
          previously_asked: input.history.filter((entry) => entry.role === "user").map((entry) => entry.content),
          draft_answer: draft?.message ?? "",
          source_refs: draft?.source_refs ?? [],
          question_candidates: questionCandidates,
        }) },
      ],
      tools: [{ type: "function", function: {
        name: "check_answer", description: portfolio.copy.agent.tools.checkAnswer,
        parameters: {
          type: "object", additionalProperties: false,
          properties: { supported: { type: "boolean" }, supported_question_indexes: { type: "array", items: { type: "integer", minimum: 0 }, maxItems: 6 } },
          required: ["supported", "supported_question_indexes"],
        },
      } }],
    });
    const call = completion.toolCalls.find((item) => item.name === "check_answer");
    const checked = CheckSchema.safeParse(parseModelJson(call?.arguments ?? completion.content));
    if (!checked.success) return { suggestions: [] };
    return {
      message: checked.data.supported ? draft?.message : undefined,
      suggestions: [...new Set(checked.data.supported_question_indexes)].flatMap((index) => questionCandidates[index] ? [questionCandidates[index]] : []),
    };
  } catch {
    return { suggestions: [] };
  }
}
