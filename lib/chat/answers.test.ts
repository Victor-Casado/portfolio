import { describe, expect, it } from "vitest";
import { testPortfolio } from "@/lib/portfolio/test-fixture";
import {
  AnswerDraftSchema,
  hasRecordedSources,
  recordedQuestions,
  type AnswerDraft,
} from "./answers";

function groundedDraft(overrides: Partial<AnswerDraft> = {}): AnswerDraft {
  const project = testPortfolio.projects[0];
  return AnswerDraftSchema.parse({
    message: project.architecture,
    source_refs: [project.id],
    evidence: [{ source_ref: project.id, quote: project.architecture }],
    questions: [{
      question: "How does Alpha use deterministic validation?",
      source_ref: project.id,
      evidence_quote: project.architecture,
    }],
    presentation: "none",
    presentation_ids: [],
    ...overrides,
  });
}

describe("grounded answer validation", () => {
  it("accepts a message made entirely from complete recorded fields", () => {
    expect(hasRecordedSources(groundedDraft(), testPortfolio)).toBe(true);
  });

  it("rejects a fabricated claim paired with unrelated real evidence", () => {
    const draft = groundedDraft({
      message: "Test Portfolio Owner generated one million dollars in revenue.",
    });

    expect(hasRecordedSources(draft, testPortfolio)).toBe(false);
  });

  it("rejects partial evidence snippets", () => {
    const project = testPortfolio.projects[0];
    const draft = groundedDraft({
      message: "deterministic validation",
      evidence: [{ source_ref: project.id, quote: "deterministic validation" }],
    });

    expect(hasRecordedSources(draft, testPortfolio)).toBe(false);
  });

  it("accepts a precise unavailable-information answer without evidence", () => {
    const draft = groundedDraft({
      message: "Salary information is not recorded.",
      source_refs: ["profile"],
      evidence: [],
      presentation: "none",
      presentation_ids: [],
    });

    expect(hasRecordedSources(draft, testPortfolio)).toBe(true);
  });

  it("accepts a model-generated role form instruction without a factual claim", () => {
    const draft = groundedDraft({
      message: "Select a role and priority.",
      source_refs: ["profile"],
      evidence: [],
      presentation: "role_fit_form",
      presentation_ids: [],
    });

    expect(hasRecordedSources(draft, testPortfolio)).toBe(true);
  });

  it("rejects an inferred current-employment status", () => {
    const draft = groundedDraft({
      message: "The owner is not currently employed.",
      source_refs: ["profile"],
      evidence: [],
    });

    expect(hasRecordedSources(draft, testPortfolio)).toBe(false);
  });

  it("keeps only recommended questions supported by their cited record", () => {
    const project = testPortfolio.projects[0];
    const draft = groundedDraft({
      questions: [
        {
          question: "How does Alpha use deterministic validation?",
          source_ref: project.id,
          evidence_quote: project.architecture,
        },
        {
          question: "What salary did the owner earn?",
          source_ref: project.id,
          evidence_quote: project.architecture,
        },
      ],
    });

    expect(recordedQuestions(draft, testPortfolio)).toEqual([
      "How does Alpha use deterministic validation?",
    ]);
  });
});
