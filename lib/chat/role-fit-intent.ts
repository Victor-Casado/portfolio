import {
  ROLE_FIT_PRIORITY_MAX_LENGTH,
  ROLE_FIT_ROLE_MAX_LENGTH,
} from "./role-fit";

export type IncompleteRoleFitDetails = {
  role: string;
  priority: string;
};

const ROLE_FIT_SIGNAL = /\b(?:hiring|recruiting|candidate\s+for|fit\s+for|fit\s+this\s+role|role\s+fit|suited\s+for|considering\s+victor\s+for|assess(?:ing)?\s+victor(?:\s+casado)?\s+for|does\s+(?:victor|he)\s+fit|would\s+(?:victor|he)\s+be\s+(?:a\s+)?(?:good\s+)?candidate)\b/i;

const ROLE_PATTERNS = [
  /\bassess(?:ing)?\s+victor(?:\s+casado)?\s+for\s+(?:an?\s+)?([^,.!?]+)/i,
  /\b(?:considering|evaluating|assessing)\s+victor\s+for\s+(?:an?\s+)?([^,.!?]+)/i,
  /\b(?:hiring|recruiting)\s+for\s+(?:an?\s+)?([^,.!?]+)/i,
  /\b(?:candidate|fit|suited)\s+for\s+(?:an?\s+)?([^,.!?]+)/i,
  /\b(?:role|position)\s+(?:is|:)\s*([^,.!?]+)/i,
] as const;

const PRIORITY_PATTERNS = [
  /\bhiring\s+criterion\s+to\s+evaluate\s*:\s*([^.!?]+)/i,
  /\bcare\s+most\s+about\s+([^.!?]+)/i,
  /\bpriority\s*(?:is|:)\s*([^.!?]+)/i,
  /\bwhat\s+matters\s+most\s*(?:is|:)\s*([^.!?]+)/i,
  /\btop\s+requirement\s*(?:is|:)\s*([^.!?]+)/i,
] as const;

function firstCapture(message: string, patterns: readonly RegExp[], maxLength: number) {
  for (const pattern of patterns) {
    const value = message.match(pattern)?.[1]?.trim();
    if (value) return value.slice(0, maxLength);
  }
  return "";
}

export function incompleteRoleFitDetails(message: string): IncompleteRoleFitDetails | null {
  if (!ROLE_FIT_SIGNAL.test(message)) return null;

  const role = firstCapture(message, ROLE_PATTERNS, ROLE_FIT_ROLE_MAX_LENGTH);
  const priority = firstCapture(message, PRIORITY_PATTERNS, ROLE_FIT_PRIORITY_MAX_LENGTH);
  return role && priority ? null : { role, priority };
}
