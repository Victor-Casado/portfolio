import {
  ROLE_FIT_PRIORITY_MAX_LENGTH,
  ROLE_FIT_ROLE_MAX_LENGTH,
} from "./role-fit";

export type IncompleteRoleFitDetails = {
  role: string;
  priority: string;
};

const ROLE_FIT_SIGNAL = /\b(?:(?:considering|evaluating|assessing)\s+victor(?:\s+casado)?\s+for|(?:does|would|could|should)\s+victor(?:\s+casado)?\s+(?:fit|be\s+(?:a\s+)?(?:good\s+)?(?:fit|candidate|suitable|suited))|is\s+victor(?:\s+casado)?\s+(?:a\s+)?(?:good\s+)?fit\s+for|how\s+does\s+victor(?:\s+casado)?\s+fit|victor(?:\s+casado)?\s+fits?)\b/i;

const ROLE_END = String.raw`(?=\s*(?:,|[.!?]|and\s+(?:i\s+)?(?:care|want|need|value|priorit)|$))`;

const ROLE_PATTERNS = [
  /\bassess(?:ing)?\s+victor(?:\s+casado)?\s+for\s+(?:an?\s+)?([^,.!?]+)/i,
  /\b(?:considering|evaluating|assessing)\s+victor\s+for\s+(?:an?\s+)?([^,.!?]+)/i,
  /\bis\s+victor(?:\s+casado)?\s+(?:a\s+)?(?:good\s+)?fit\s+for\s+(?:an?\s+)?([^,.!?]+)/i,
  /\b(?:does|would|could|should)\s+victor(?:\s+casado)?\s+fit\s+(?:for\s+)?(?:an?\s+)?(?!this\s+role\b)([^,.!?]+)/i,
  new RegExp(String.raw`\b(?:hiring|recruiting)(?:\s+for)?\s+(?:an?\s+)?(?!priorit(?:y|ies)(?:\s*:|\s+(?:is|are|to)\b))(.+?)${ROLE_END}`, "i"),
  /\b(?:candidate|fit|suited)\s+for\s+(?:an?\s+)?([^,.!?]+)/i,
  /\bsuitable\s+for\s+(?:an?\s+)?([^,.!?]+)/i,
  /\b(?:role|position)\s+(?:is|:)\s*([^,.!?]+)/i,
] as const;

const PRIORITY_PATTERNS = [
  /\bhiring\s+priority\s+to\s+evaluate\s*:\s*([^.!?]+)/i,
  /\bcare\s+most\s+about\s+([^.!?]+)/i,
  /\bpriority\s*(?:is|:)\s*([^.!?]+)/i,
  /\bwhat\s+matters\s+most\s*(?:is|:)\s*([^.!?]+)/i,
  /\btop\s+requirement\s*(?:is|:)\s*([^.!?]+)/i,
  /(?:^|[.!?]\s*|,\s*|\band\s+)(?:i|we|our\s+team|the\s+team)\s+prioriti[sz]e\s+([^.!?]+)/i,
  /\b(?:(?:i|we|our\s+team|the\s+team)\s+|and\s+)value\s+([^.!?]+)/i,
  /(?:^|[.!?]\s*)([^.!?]+?)\s+matters\s+most\b/i,
  /(?:^|[.!?]\s*)([^.!?]+?)\s+is\s+(?:my|our|the)\s+(?:top\s+)?priority\b/i,
] as const;

/** "Is Victor a good fit for this role?" doesn't name a role. "The role of data analyst" does. */
export const UNNAMED_ROLE = /^(?:(?:for|in|into)\s+)?(?:this|that|the)\s+(?:role|position|job)(?=\s+and\b|$)/i;

function firstCapture(message: string, patterns: readonly RegExp[], maxLength: number, ignore?: RegExp) {
  for (const pattern of patterns) {
    const value = message.match(pattern)?.[1]?.trim();
    if (value && !ignore?.test(value)) return value.slice(0, maxLength);
  }
  return "";
}

export function incompleteRoleFitDetails(message: string): IncompleteRoleFitDetails | null {
  if (!ROLE_FIT_SIGNAL.test(message)) return null;

  const role = firstCapture(message, ROLE_PATTERNS, ROLE_FIT_ROLE_MAX_LENGTH, UNNAMED_ROLE);
  const priority = firstCapture(message, PRIORITY_PATTERNS, ROLE_FIT_PRIORITY_MAX_LENGTH);
  return role && priority ? null : { role, priority };
}
