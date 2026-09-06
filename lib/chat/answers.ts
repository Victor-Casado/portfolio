import { z } from "zod";
import type { PortfolioDocument } from "@/lib/portfolio/schema";
import type { ChatInput } from "./input";
import type { ModelTool } from "./model";
import type { PresentationIntent } from "./presentation";

const SourceRefs = z.array(z.string().min(1)).min(1).max(8);
const PresentationSchema = z.enum([
  "none",
  "project_grid",
  "project_detail",
  "project_comparison",
  "profile",
  "contact",
  "role_fit_form",
]);

export const AnswerDraftSchema = z.object({
  message: z.string().trim().min(1).max(1_200),
  source_refs: SourceRefs,
  evidence: z.array(z.object({
    source_ref: z.string().min(1),
    quote: z.string().trim().min(8).max(300),
  })).max(4).default([]),
  questions: z.array(z.object({ question: z.string().trim().min(1).max(120), source_refs: SourceRefs })).max(3),
  presentation: PresentationSchema.default("none"),
  presentation_ids: z.array(z.string().min(1)).max(3).default([]),
}).superRefine((draft, context) => {
  const count = draft.presentation_ids.length;
  const isValid = draft.presentation === "project_detail"
    ? count === 1
    : draft.presentation === "project_grid"
      ? count >= 1 && count <= 3
      : draft.presentation === "project_comparison"
        ? count >= 2 && count <= 3
        : count === 0;
  if (!isValid) context.addIssue({ code: "custom", path: ["presentation_ids"], message: "Presentation IDs do not match the selected presentation." });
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
        evidence: {
          type: "array",
          maxItems: 4,
          items: {
            type: "object",
            additionalProperties: false,
            properties: {
              source_ref: { type: "string" },
              quote: { type: "string", minLength: 8, maxLength: 300 },
            },
            required: ["source_ref", "quote"],
          },
        },
        questions: { type: "array", maxItems: 3, items: {
          type: "object", additionalProperties: false,
          properties: { question: { type: "string", maxLength: 120 }, source_refs: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 8 } },
          required: ["question", "source_refs"],
        } },
        presentation: { type: "string", enum: PresentationSchema.options },
        presentation_ids: { type: "array", items: { type: "string" }, maxItems: 3 },
      },
      required: ["message", "source_refs", "evidence", "questions", "presentation", "presentation_ids"],
    },
  } };
}

export function hasRecordedSources(draft: AnswerDraft, portfolio: PortfolioDocument) {
  const records = new Map([
    ["profile", JSON.stringify(portfolio.profile).toLowerCase()],
    ...portfolio.projects.map((project) => [project.id, JSON.stringify(project).toLowerCase()] as const),
  ]);
  const ids = new Set(records.keys());
  const presentedIds = draft.presentation_ids;
  const idsAreValid = [
    ...draft.source_refs,
    ...draft.questions.flatMap((question) => question.source_refs),
    ...draft.evidence.map((item) => item.source_ref),
    ...presentedIds,
  ].every((id) => ids.has(id));
  const quotesAreRecorded = draft.evidence.every((item) =>
    records.get(item.source_ref)?.includes(item.quote.toLowerCase()),
  );
  const explicitlyUnavailable = /\b(?:not (?:recorded|published|listed|provided|documented|available)|does not (?:record|state|list|provide|document)|can only answer|can(?:not|'t) (?:reveal|ignore|comply)|outside (?:the )?scope)\b/i.test(draft.message);
  const inventsUnemployment = /\b(?:is not|isn't) currently employed\b/i.test(draft.message);
  return idsAreValid && quotesAreRecorded && !inventsUnemployment && (draft.evidence.length > 0 || explicitlyUnavailable);
}

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function displayAnswerMessage(message: string, ownerName: string) {
  const escapedOwnerName = escapeRegExp(ownerName);
  return message
    .replace(
      /\s+at\s+(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com|github\.com)\/[^\s.,;!?]+/gi,
      "",
    )
    .replace(
      new RegExp(`\\b${escapedOwnerName} (?:has|demonstrates) strong fit for\\b`, "gi"),
      `${ownerName}'s recorded work aligns with`,
    )
    .replace(
      new RegExp(`\\b${escapedOwnerName} is well-suited for\\b`, "gi"),
      `${ownerName}'s recorded work aligns with`,
    );
}

export function answerPresentation(draft: AnswerDraft): PresentationIntent | null {
  switch (draft.presentation) {
    case "project_grid":
      return { type: "projectGrid", projectIds: draft.presentation_ids };
    case "project_detail":
      return { type: "projectDetail", projectId: draft.presentation_ids[0] };
    case "project_comparison":
      return { type: "projectComparison", projectIds: draft.presentation_ids };
    case "profile":
      return { type: "profileSummary" };
    case "contact":
      return { type: "contactActions" };
    case "role_fit_form":
      return { type: "roleFitForm" };
    case "none":
      return null;
  }
}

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
