import { z } from "zod/v4";
import { draftUiJsonSchema } from "@/lib/a2ui/compile";
import type { SiteCopy } from "@/lib/portfolio/schema";
import type { ModelCompletion, ModelTool } from "./model";
import {
  ROLE_FIT_PRIORITY_MAX_LENGTH,
  ROLE_FIT_ROLE_MAX_LENGTH,
} from "./role-fit";

export const AnswerDraftSchema = z.object({
  message: z.string().trim().min(1).max(1_500).regex(/[\p{L}\p{N}]/u, "Message must contain words"),
  // Everything else is forgiving: a malformed or missing field falls back to
  // its default instead of rejecting the whole answer.
  ui: z.array(z.unknown()).max(24).catch([]).default([]),
  evidence_ids: z.array(z.unknown()).catch([]).default([])
    .transform((ids) => ids.filter((id): id is string => typeof id === "string").map((id) => id.trim()).filter(Boolean).slice(0, 8)),
  show_role_form: z.boolean().catch(false).default(false),
  role_fit: z.object({
    role: z.string().trim().max(ROLE_FIT_ROLE_MAX_LENGTH),
    priority: z.string().trim().max(ROLE_FIT_PRIORITY_MAX_LENGTH),
  }).nullable().catch(null).default(null),
  open_card_id: z.string().trim().min(1).nullable().catch(null).default(null),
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

export function answerTool(descriptions: SiteCopy["agent"]["tools"]): ModelTool {
  return {
    type: "function",
    function: {
      name: "answer_question",
      description: descriptions.answerQuestion,
      parameters: {
        type: "object",
        additionalProperties: false,
        // Field order matters: the model decides on the form and cards before it
        // writes the message, and the optional layout comes last because models
        // sometimes stop early on it (the server then lays out evidence_ids).
        properties: {
          show_role_form: {
            type: "boolean",
            description: descriptions.showRoleForm,
          },
          role_fit: {
            type: ["object", "null"],
            description: descriptions.roleFitDetails,
            additionalProperties: false,
            properties: {
              role: { type: "string", maxLength: ROLE_FIT_ROLE_MAX_LENGTH },
              priority: { type: "string", maxLength: ROLE_FIT_PRIORITY_MAX_LENGTH },
            },
            required: ["role", "priority"],
          },
          evidence_ids: {
            type: "array",
            description: descriptions.evidenceIds,
            items: { type: "string" },
            maxItems: 4,
          },
          open_card_id: {
            type: ["string", "null"],
            description: descriptions.openCardId,
          },
          message: {
            type: "string",
            maxLength: 1_500,
            description: descriptions.message,
          },
          ui: draftUiJsonSchema(descriptions.ui),
        },
        required: ["show_role_form", "role_fit", "evidence_ids", "open_card_id", "message", "ui"],
      },
    },
  };
}
