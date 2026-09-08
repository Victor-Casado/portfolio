import { z } from "zod";
import type { ModelCompletion, ModelTool } from "./model";

export const AnswerDraftSchema = z.object({
  message: z.string().trim().min(1).max(1_500),
  card_ids: z.array(z.string().min(1)).max(3).default([]),
  questions: z.union([
    z.string().trim().min(1).max(120).transform((question) => [question]),
    z.array(z.string().trim().min(1).max(120)).max(2),
  ]).default([]),
  show_role_form: z.boolean().default(false),
  open_card_id: z.string().trim().min(1).nullable().default(null),
});

export type AnswerDraft = z.infer<typeof AnswerDraftSchema>;

function parseJson(text: string | null | undefined) {
  if (!text) return null;
  try {
    return JSON.parse(text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, ""));
  } catch {
    return null;
  }
}

export function parseAnswer(completion: ModelCompletion) {
  const call = completion.toolCalls.find(({ name }) => name === "answer_question");
  const parsed = AnswerDraftSchema.safeParse(parseJson(call?.arguments));
  return parsed.success ? parsed.data : null;
}

export function answerTool(description: string): ModelTool {
  return {
    type: "function",
    function: {
      name: "answer_question",
      description,
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          message: {
            type: "string",
            maxLength: 1_500,
            description: "A concise third-person answer about the profile owner using only recorded facts. For missing facts, say they are not recorded. Use no em dashes, hype, filler, canned lead-ins, or first-person language.",
          },
          card_ids: {
            type: "array",
            description: "Up to three exact project IDs from the index. Keep empty unless a card directly supports the answer. Put a requested case study first.",
            items: { type: "string" },
            maxItems: 3,
          },
          questions: {
            type: "array",
            description: "Two short factual questions that can be answered completely from the index. Never ask about preferences, undocumented implementation details, impact not in the index, or the visitor. Return an empty array for unavailable or unrelated requests.",
            items: { type: "string", maxLength: 120 },
            maxItems: 2,
          },
          show_role_form: {
            type: "boolean",
            description: "True when a role assessment is requested without both a listed role and a listed priority. When true, ask for those selections and return no cards. Otherwise false.",
          },
          open_card_id: {
            type: ["string", "null"],
            description: "The exact ID of a selected card to open as a case study when the visitor explicitly asks to open, view, or read it. Otherwise null.",
          },
        },
        required: ["message", "card_ids", "questions", "show_role_form", "open_card_id"],
      },
    },
  };
}
