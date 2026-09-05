import { z } from "zod";
import type { PortfolioDocument } from "@/lib/portfolio/schema";
import type { ChatInput } from "./input";
import type { ModelTool } from "./model";
import type { PresentationIntent } from "./presentation";

const SourceRefs = z.array(z.string().min(1)).min(1).max(8);
const PresentationSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("none") }),
  z.object({
    type: z.literal("project_grid"),
    project_ids: z.array(z.string().min(1)).min(1).max(2),
  }),
  z.object({
    type: z.literal("project_detail"),
    project_id: z.string().min(1),
  }),
  z.object({
    type: z.literal("project_comparison"),
    project_ids: z.array(z.string().min(1)).min(2).max(3),
  }),
  z.object({ type: z.literal("profile") }),
  z.object({ type: z.literal("contact") }),
  z.object({ type: z.literal("role_fit_form") }),
]);

export const AnswerDraftSchema = z.object({
  message: z.string().trim().min(1).max(1_200),
  source_refs: SourceRefs,
  evidence: z.array(z.object({
    source_ref: z.string().min(1),
    quote: z.string().trim().min(8).max(300),
  })).max(4).default([]),
  questions: z.array(z.object({ question: z.string().trim().min(1).max(120), source_refs: SourceRefs })).max(3),
  presentation: PresentationSchema.default({ type: "none" }),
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
        presentation: {
          oneOf: [
            { type: "object", additionalProperties: false, properties: { type: { const: "none" } }, required: ["type"] },
            {
              type: "object",
              additionalProperties: false,
              properties: {
                type: { const: "project_grid" },
                project_ids: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 2 },
              },
              required: ["type", "project_ids"],
            },
            {
              type: "object",
              additionalProperties: false,
              properties: { type: { const: "project_detail" }, project_id: { type: "string" } },
              required: ["type", "project_id"],
            },
            {
              type: "object",
              additionalProperties: false,
              properties: {
                type: { const: "project_comparison" },
                project_ids: { type: "array", items: { type: "string" }, minItems: 2, maxItems: 3 },
              },
              required: ["type", "project_ids"],
            },
            { type: "object", additionalProperties: false, properties: { type: { const: "profile" } }, required: ["type"] },
            { type: "object", additionalProperties: false, properties: { type: { const: "contact" } }, required: ["type"] },
            { type: "object", additionalProperties: false, properties: { type: { const: "role_fit_form" } }, required: ["type"] },
          ],
        },
      },
      required: ["message", "source_refs", "evidence", "questions", "presentation"],
    },
  } };
}

export function hasRecordedSources(draft: AnswerDraft, portfolio: PortfolioDocument) {
  const records = new Map([
    ["profile", JSON.stringify(portfolio.profile).toLowerCase()],
    ...portfolio.projects.map((project) => [project.id, JSON.stringify(project).toLowerCase()] as const),
  ]);
  const ids = new Set(records.keys());
  const presentedIds = draft.presentation.type === "project_grid" || draft.presentation.type === "project_comparison"
    ? draft.presentation.project_ids
    : draft.presentation.type === "project_detail"
      ? [draft.presentation.project_id]
      : [];
  const idsAreValid = [
    ...draft.source_refs,
    ...draft.questions.flatMap((question) => question.source_refs),
    ...draft.evidence.map((item) => item.source_ref),
    ...presentedIds,
  ].every((id) => ids.has(id));
  const quotesAreRecorded = draft.evidence.every((item) =>
    records.get(item.source_ref)?.includes(item.quote.toLowerCase()),
  );
  const explicitlyUnavailable = /\b(?:not (?:recorded|published|listed|provided|documented|available)|does not (?:record|state|list|provide|document)|can only answer)\b/i.test(draft.message);
  return idsAreValid && quotesAreRecorded && (draft.evidence.length > 0 || explicitlyUnavailable);
}

export function answerPresentation(draft: AnswerDraft): PresentationIntent | null {
  switch (draft.presentation.type) {
    case "project_grid":
      return { type: "projectGrid", projectIds: draft.presentation.project_ids };
    case "project_detail":
      return { type: "projectDetail", projectId: draft.presentation.project_id };
    case "project_comparison":
      return { type: "projectComparison", projectIds: draft.presentation.project_ids };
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
