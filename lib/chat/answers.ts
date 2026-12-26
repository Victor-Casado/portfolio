import { z } from "zod/v4";
import { draftUiJsonSchema } from "@/lib/a2ui/compile";
import type { SiteCopy } from "@/lib/portfolio/schema";
import type { ModelCompletion, ModelTool } from "./model";
import {
  ROLE_FIT_PRIORITY_MAX_LENGTH,
  ROLE_FIT_ROLE_MAX_LENGTH,
} from "./role-fit";

/** Six covers one follow-up per project when a broad answer asks which one to see. */
const MAX_FOLLOW_UPS = 6;

export const AnswerDraftSchema = z.object({
  message: z.string().trim().min(1).max(1_500).regex(/[\p{L}\p{N}]/u, "Message must contain words"),
  // Everything else is forgiving: a malformed or missing field falls back to
  // its default instead of rejecting the whole answer.
  ui: z.array(z.unknown()).max(24).catch([]).default([]),
  evidence_ids: z.array(z.unknown()).catch([]).default([])
    .transform((ids) => ids.filter((id): id is string => typeof id === "string").map((id) => id.trim()).filter(Boolean).slice(0, 8)),
  show_role_form: z.boolean().catch(false).default(false),
  role_fit: z.object({
    role: z.string().catch("").transform((text) => text.trim().slice(0, ROLE_FIT_ROLE_MAX_LENGTH)),
    priority: z.string().catch("").transform((text) => text.trim().slice(0, ROLE_FIT_PRIORITY_MAX_LENGTH)),
  }).nullable().catch(null).default(null),
  open_card_id: z.string().trim().min(1).nullable().catch(null).default(null),
  follow_ups: z.array(z.unknown()).catch([]).default([])
    .transform((items) => items.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter((item) => item && item.length <= 80).slice(0, MAX_FOLLOW_UPS)),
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
        // The message comes first: with this model, fields after a long list are
        // sometimes skipped when the tool call ends early. The optional layout
        // comes last because the server can lay out evidence_ids without it.
        properties: {
          message: {
            type: "string",
            maxLength: 1_500,
            description: descriptions.message,
          },
          evidence_ids: {
            type: "array",
            description: descriptions.evidenceIds,
            items: { type: "string" },
            maxItems: 4,
          },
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
          open_card_id: {
            type: ["string", "null"],
            description: descriptions.openCardId,
          },
          follow_ups: {
            type: "array",
            description: descriptions.followUps,
            items: { type: "string", maxLength: 80 },
            maxItems: MAX_FOLLOW_UPS,
          },
          ui: draftUiJsonSchema(descriptions.ui),
        },
        required: ["message", "evidence_ids", "show_role_form", "role_fit", "open_card_id", "follow_ups", "ui"],
      },
    },
  };
}
