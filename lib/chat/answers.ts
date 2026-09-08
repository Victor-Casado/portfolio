import { z } from "zod";
import type { PortfolioDocument } from "@/lib/portfolio/schema";
import type { ChatInput } from "./input";
import type { ModelTool } from "./model";
import type { PresentationIntent } from "./presentation";
import { asksForUnavailableInformation } from "./query";

const SourceRefs = z.union([
  z.string().min(1).transform((value) => [value]),
  z.array(z.string().min(1)),
]);
const PresentationSchema = z.enum([
  "none",
  "project_grid",
  "project_detail",
  "project_comparison",
  "profile",
  "contact",
  "role_fit_form",
]);

const EvidenceSchema = z.object({
  source_ref: z.string().min(1),
  quote: z.string().trim().min(1).max(500),
});

export const AnswerDraftSchema = z.object({
  message: z.string().trim().min(1).max(1_500),
  source_refs: SourceRefs,
  evidence: z.array(EvidenceSchema).default([]),
  questions: z.array(z.object({
    question: z.string().trim().min(1).max(120),
    source_ref: z.string().min(1),
    evidence_quote: z.string().trim().min(1).max(500),
  })),
  presentation: PresentationSchema.default("none"),
  presentation_ids: z.array(z.string().min(1)).default([]),
});
export type AnswerDraft = z.infer<typeof AnswerDraftSchema>;

type RecordedSource = {
  label: string;
  segments: string[];
};

const questionStopWords = new Set([
  "about", "after", "also", "and", "are", "build", "built", "can",
  "case", "could", "did", "does", "for", "from", "has", "have", "his",
  "how", "into", "more", "other", "project", "projects", "she", "should",
  "study", "system", "systems", "that", "the", "their", "they", "this",
  "use", "used", "uses", "was", "were", "what", "when", "where", "which",
  "who", "why", "with", "work", "would",
]);

function normalize(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

function recordedSegments(values: Array<string | undefined>) {
  return [...new Set(values.filter((value): value is string => Boolean(value)).flatMap((value) => {
    const complete = normalize(value);
    return [complete, ...complete.split(/(?<=[.!?])\s+/)];
  }))];
}

function sourceRecords(portfolio: PortfolioDocument) {
  const profileSegments = recordedSegments([
    portfolio.profile.name,
    portfolio.profile.headline,
    portfolio.profile.roleLine,
    portfolio.profile.intro,
    portfolio.profile.location,
    portfolio.profile.availability,
    portfolio.profile.email,
    portfolio.profile.githubUrl,
    portfolio.profile.linkedinUrl,
    portfolio.profile.resumeUrl,
    ...portfolio.profile.facts,
  ]);
  const records = new Map<string, RecordedSource>([["profile", {
    label: portfolio.profile.name,
    segments: profileSegments,
  }]]);
  for (const project of portfolio.projects) {
    const segments = recordedSegments([
      project.title,
      project.kicker,
      project.summary,
      project.problem,
      project.solution,
      project.architecture,
      project.year,
      project.repoUrl,
      project.liveUrl,
      project.imageUrl,
      ...project.outcomes,
      ...project.tech,
      project.tech.join(", "),
    ]);
    records.set(project.id, {
      label: project.title,
      segments,
    });
  }
  return records;
}

function exactRecordedSegment(record: RecordedSource | undefined, quote: string) {
  const normalizedQuote = normalize(quote).toLowerCase();
  return record?.segments.some((segment) =>
    normalize(segment).toLowerCase() === normalizedQuote,
  ) ?? false;
}

function wordRoot(word: string) {
  if (word === "built") return "build";
  if (word.endsWith("ies") && word.length > 4) return `${word.slice(0, -3)}y`;
  if (word.endsWith("ing") && word.length > 5) return word.slice(0, -3);
  if (word.endsWith("ed") && word.length > 4) return word.slice(0, -2);
  if (word.endsWith("es") && word.length > 4) return word.slice(0, -2);
  if (word.endsWith("s") && word.length > 3) return word.slice(0, -1);
  return word;
}

function contentRoots(text: string, ownerName: string) {
  const ownerWords = new Set(ownerName.toLowerCase().split(/\W+/).filter(Boolean));
  return text.toLowerCase().split(/\W+/).filter((word) =>
    word.length >= 3 && !ownerWords.has(word) && !questionStopWords.has(word),
  ).map(wordRoot);
}

export function parseModelJson(text: string | null | undefined): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, ""));
  } catch {
    return null;
  }
}

export function answerTool(description: string): ModelTool {
  return { type: "function", function: {
    name: "answer_question",
    description,
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        message: { type: "string", maxLength: 1_500 },
        source_refs: { type: "array", items: { type: "string" }, maxItems: 8 },
        evidence: {
          type: "array",
          maxItems: 20,
          items: {
            type: "object",
            additionalProperties: false,
            properties: {
              source_ref: { type: "string" },
              quote: { type: "string", minLength: 1, maxLength: 500 },
            },
            required: ["source_ref", "quote"],
          },
        },
        questions: {
          type: "array",
          maxItems: 3,
          items: {
            type: "object",
            additionalProperties: false,
            properties: {
              question: { type: "string", maxLength: 120 },
              source_ref: { type: "string" },
              evidence_quote: { type: "string", minLength: 1, maxLength: 500 },
            },
            required: ["question", "source_ref", "evidence_quote"],
          },
        },
        presentation: { type: "string", enum: PresentationSchema.options },
        presentation_ids: { type: "array", items: { type: "string" }, maxItems: 3 },
      },
      required: ["message", "source_refs", "evidence", "questions", "presentation", "presentation_ids"],
    },
  } };
}

export function hasRecordedSources(draft: AnswerDraft, portfolio: PortfolioDocument) {
  return Boolean(groundedAnswerDraft(draft, portfolio));
}

function messageClauses(message: string) {
  return normalize(message).split(/(?:[.!?]+\s+|;\s*|\s+(?:but|however)\s+)/i)
    .map((clause) => clause.trim())
    .filter(Boolean);
}

function isUnavailableClause(clause: string) {
  return /^(?:.{0,140}\b(?:is|are) not (?:recorded|published|listed|provided|documented|available|specified|stated|mentioned|disclosed)(?:\b.{0,80})?|(?:the )?(?:profile|record|recorded (?:profile|experience)).{0,100}\bdoes not (?:record|state|list|provide|document|specify|mention|disclose)\b.{0,100}|no .{0,100}\b(?:is|are) (?:recorded|published|listed|provided|documented|available|specified|stated|mentioned|disclosed)\b.{0,80})$/i.test(clause);
}

function isScopeClause(clause: string) {
  return /^(?:i|this chat|the chat)\b.{0,260}\b(?:can only (?:answer|discuss)|can(?:not|'t) (?:answer|help|reveal|ignore|comply|write|assist)|limited to .*recorded experience|outside (?:the )?scope)\b.{0,80}$/i.test(clause);
}

export function isUnavailableMessage(message: string) {
  const clauses = messageClauses(message);
  return clauses.length > 0 && clauses.every(isUnavailableClause);
}

export function isUnavailableOrScopeMessage(message: string) {
  const clauses = messageClauses(message);
  return clauses.length > 0 && clauses.every((clause) =>
    isUnavailableClause(clause) || isScopeClause(clause),
  );
}

export function isRoleSetupMessage(message: string) {
  const clauses = messageClauses(message);
  return clauses.length > 0 && clauses.every((clause) =>
    /\b(?:select|choose|specify)\b.*\b(?:role|priority)\b|\bprovide\b.*\b(?:role|priority|details)\b|\bneed\b.*\b(?:role|priority)\b/i.test(clause),
  );
}

export function groundedAnswerDraft(
  draft: AnswerDraft,
  portfolio: PortfolioDocument,
) {
  const records = sourceRecords(portfolio);
  const evidence = draft.evidence.filter((item) =>
    exactRecordedSegment(records.get(item.source_ref), item.quote),
  );
  const explicitlyUnavailable = isUnavailableOrScopeMessage(draft.message);
  const safeUiPrompt = draft.presentation === "role_fit_form" && isRoleSetupMessage(draft.message);
  const messageIsGrounded = evidence.length > 0 || explicitlyUnavailable || safeUiPrompt;
  const inventsUnemployment = /\b(?:is not|isn't) currently employed\b/i.test(draft.message);
  return messageIsGrounded && !inventsUnemployment
    ? { ...draft, evidence }
    : null;
}

export function groundedAnswerMessage(draft: AnswerDraft) {
  return draft.evidence.length
    ? draft.evidence.slice(0, 4).map((item) => normalize(item.quote)).join("\n\n")
    : draft.message;
}

export function recordedQuestions(
  draft: AnswerDraft,
  portfolio: PortfolioDocument,
) {
  const records = sourceRecords(portfolio);
  return draft.questions.flatMap((item) => {
    if (asksForUnavailableInformation(item.question)) return [];
    const record = records.get(item.source_ref);
    if (!exactRecordedSegment(record, item.evidence_quote)) return [];
    const roots = contentRoots(item.question, portfolio.profile.name);
    if (!roots.length) return [];
    const sourceRoots = new Set(contentRoots(
      `${record?.label ?? ""} ${item.evidence_quote}`,
      portfolio.profile.name,
    ));
    const supported = roots.filter((root) => sourceRoots.has(root)).length;
    return supported >= Math.max(1, Math.ceil(roots.length / 2))
      ? [item.question]
      : [];
  });
}

export function answerPresentation(draft: AnswerDraft): PresentationIntent | null {
  switch (draft.presentation) {
    case "project_grid":
      return { type: "projectGrid", projectIds: draft.presentation_ids.slice(0, 3) };
    case "project_detail":
      return draft.presentation_ids[0]
        ? { type: "projectDetail", projectId: draft.presentation_ids[0] }
        : null;
    case "project_comparison":
      return { type: "projectComparison", projectIds: draft.presentation_ids.slice(0, 3) };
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
  const normalizeQuestion = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
  const asked = new Set([
    input.message,
    ...input.history.filter((entry) => entry.role === "user").map((entry) => entry.content),
  ].map(normalizeQuestion));
  return questions.filter((question) => {
    const key = normalizeQuestion(question);
    if (asked.has(key)) return false;
    asked.add(key);
    return true;
  }).slice(0, 3);
}
