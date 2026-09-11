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

  it("allows the completed role-fit form contract through", () => {
    expect(incompleteRoleFitDetails(
      "Assess Victor Casado for applied AI internship. Hiring criterion to evaluate: shipping practical systems with a small team. This criterion is not evidence about Victor Casado.",
    )).toBeNull();
  });

  it("opens an empty form when the visitor asks for role fit without naming the role", () => {
    expect(incompleteRoleFitDetails("Does Victor fit this role?"))
      .toEqual({ role: "", priority: "" });
  });

  it("leaves ordinary questions to the model", () => {
    expect(incompleteRoleFitDetails("How does retrieval-augmented generation work?"))
      .toBeNull();
  });
});
