export type IncompleteRoleFitDetails = {
  role: string;
  priority: string;
};

/** "Is Victor a good fit for this role?" doesn't name a role. "The role of data analyst" does. */
export const UNNAMED_ROLE = /^(?:(?:for|in|into)\s+)?(?:(?:this|that)\s+(?:role|position|job)\s+and\b|(?:this|that|the)\s+(?:role|position|job)[^\p{L}\p{N}]*$)/iu;

/** The starter question gives no details, so its form opens without a model call. The model picks details out of any other question. */
export function incompleteRoleFitDetails(message: string): IncompleteRoleFitDetails | null {
  return /^does victor fit this role[^\p{L}\p{N}]*$/iu.test(message) ? { role: "", priority: "" } : null;
}
