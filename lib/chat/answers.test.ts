import { describe, expect, it } from "vitest";
import { testPortfolio } from "@/lib/portfolio/test-fixture";
import {
  AnswerDraftSchema,
  groundedAnswerMessage,
  groundedAnswerDraft,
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
  it("normalizes a scalar source reference from a model", () => {
    const draft = AnswerDraftSchema.parse({
      ...groundedDraft(),
      source_refs: testPortfolio.projects[0].id,
    });

    expect(draft.source_refs).toEqual([testPortfolio.projects[0].id]);
  });

  it("accepts a message made entirely from complete recorded fields", () => {
    expect(hasRecordedSources(groundedDraft(), testPortfolio)).toBe(true);
  });

  it("displays recorded evidence instead of an unsupported model paraphrase", () => {
    const draft = groundedDraft({
      message: "Test Portfolio Owner generated one million dollars in revenue.",
    });

    expect(hasRecordedSources(draft, testPortfolio)).toBe(true);
    expect(groundedAnswerMessage(draft)).toBe(testPortfolio.projects[0].architecture);
  });

  it("rejects partial evidence snippets", () => {
    const project = testPortfolio.projects[0];
    const draft = groundedDraft({
      message: "deterministic validation",
      evidence: [{ source_ref: project.id, quote: "deterministic validation" }],
    });

    expect(hasRecordedSources(draft, testPortfolio)).toBe(false);
  });

  it("drops an invalid evidence item when recorded evidence remains", () => {
    const project = testPortfolio.projects[0];
    const draft = groundedDraft({
      evidence: [
        { source_ref: project.id, quote: project.architecture },
        { source_ref: project.id, quote: "Invented revenue claim" },
      ],
    });

    expect(groundedAnswerDraft(draft, testPortfolio)?.evidence).toEqual([
      { source_ref: project.id, quote: project.architecture },
    ]);
  });

  it("accepts a complete sentence from a multi-sentence recorded field", () => {
    const portfolio = structuredClone(testPortfolio);
    const project = portfolio.projects[0];
    project.architecture = "Alpha indexes recorded facts. It validates every selected record.";
    const sentence = "Alpha indexes recorded facts.";
    const draft = groundedDraft({
      message: sentence,
      evidence: [{ source_ref: project.id, quote: sentence }],
    });

    expect(hasRecordedSources(draft, portfolio)).toBe(true);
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

  it("rejects an invented claim attached to an unavailable-information sentence", () => {
    const draft = groundedDraft({
      message: "The owner earns 500000 dollars; salary information is not recorded.",
      source_refs: [],
      evidence: [],
      questions: [],
    });

    expect(hasRecordedSources(draft, testPortfolio)).toBe(false);
  });

  it("accepts a model-generated role form instruction without a factual claim", () => {
    const draft = AnswerDraftSchema.parse({
      message: "Select a role and priority.",
      source_refs: [],
      evidence: [],
      questions: [],
      presentation: "role_fit_form",
      presentation_ids: [],
    });

    expect(hasRecordedSources(draft, testPortfolio)).toBe(true);
  });

  it("ignores an invalid optional question source without rejecting the answer", () => {
    const draft = groundedDraft({
      questions: [{
        question: "What salary did the owner earn?",
        source_ref: "projects",
        evidence_quote: "No recorded answer",
      }],
    });

    expect(hasRecordedSources(draft, testPortfolio)).toBe(true);
    expect(recordedQuestions(draft, testPortfolio)).toEqual([]);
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

  it("drops a recommendation that adds a known-unavailable claim", () => {
    const project = testPortfolio.projects[0];
    const draft = groundedDraft({
      questions: [{
        question: "How did deterministic validation improve revenue?",
        source_ref: project.id,
        evidence_quote: project.architecture,
      }],
    });

    expect(recordedQuestions(draft, testPortfolio)).toEqual([]);
  });
});
