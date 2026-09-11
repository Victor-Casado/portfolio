import { describe, expect, it } from "vitest";
import { incompleteRoleFitDetails } from "./role-fit-intent";

describe("incompleteRoleFitDetails", () => {
  it("keeps words inside a role title out of the hiring priority", () => {
    expect(incompleteRoleFitDetails(
      "I'm considering Victor for an applied AI internship. Does he fit?",
    )).toEqual({ role: "applied AI internship", priority: "" });
  });

  it("allows a complete role and separately stated priority through", () => {
    expect(incompleteRoleFitDetails(
      "I'm hiring for a platform engineering intern, and I care most about reliable developer tooling. How does Victor fit?",
    )).toBeNull();
  });

  it("allows natural complete role-fit wording through", () => {
    expect(incompleteRoleFitDetails(
      "I am hiring a backend engineer, and I care most about reliability. Does Victor fit?",
    )).toBeNull();
    expect(incompleteRoleFitDetails(
      "Would Victor be a good candidate for a platform internship? Reliability matters most.",
    )).toBeNull();
    expect(incompleteRoleFitDetails(
      "Would Victor be a good fit for a platform internship? We prioritize reliability.",
    )).toBeNull();
    expect(incompleteRoleFitDetails(
      "I'm hiring a backend engineer and value reliability. Does Victor fit?",
    )).toBeNull();
  });

  it("allows the completed role-fit form contract through", () => {
    expect(incompleteRoleFitDetails(
      "Assess Victor Casado for applied AI internship. Hiring criterion to evaluate: shipping practical systems with a small team. This criterion is not evidence about Victor Casado.",
    )).toBeNull();
  });

  it("opens an empty form when the visitor asks for role fit without naming the role", () => {
    expect(incompleteRoleFitDetails("Does Victor fit this role?"))
      .toEqual({ role: "", priority: "" });
  });

  it("recognizes suitable-for wording and stops a role before a follow-up clause", () => {
    expect(incompleteRoleFitDetails(
      "Would Victor be suitable for a backend engineering internship?",
    )).toEqual({ role: "backend engineering internship", priority: "" });
    expect(incompleteRoleFitDetails(
      "I'm hiring for a backend engineering internship and want to know if Victor fits.",
    )).toEqual({ role: "backend engineering internship", priority: "" });
  });

  it("preserves the role in common fit-for and fit-a-role questions", () => {
    expect(incompleteRoleFitDetails(
      "Is Victor a good fit for a backend engineering internship?",
    )).toEqual({ role: "backend engineering internship", priority: "" });
    expect(incompleteRoleFitDetails(
      "Does Victor fit a backend engineering internship?",
    )).toEqual({ role: "backend engineering internship", priority: "" });
  });

  it("does not intercept general hiring or recruiting questions", () => {
    expect(incompleteRoleFitDetails("What are the tradeoffs when hiring for a startup?"))
      .toBeNull();
    expect(incompleteRoleFitDetails("Has Victor built software for recruiting?"))
      .toBeNull();
  });

  it("does not mistake questions about priorities or value for supplied criteria", () => {
    expect(incompleteRoleFitDetails(
      "Would Victor be a good fit for a platform internship? What value would he add?",
    )).toEqual({ role: "platform internship", priority: "" });
    expect(incompleteRoleFitDetails(
      "Does Victor fit a backend internship? What should we prioritize for this role?",
    )).toEqual({ role: "backend internship", priority: "" });
  });

  it("leaves ordinary questions to the model", () => {
    expect(incompleteRoleFitDetails("How does retrieval-augmented generation work?"))
      .toBeNull();
  });
});
