import {
  ROLE_FIT_PRIORITY_MAX_LENGTH,
  ROLE_FIT_ROLE_MAX_LENGTH,
} from "./role-fit";

export type IncompleteRoleFitDetails = {
  role: string;
  priority: string;
};

const ROLE_FIT_SIGNAL = /\b(?:(?:considering|evaluating|assessing)\s+victor(?:\s+casado)?\s+for|(?:does|would|could|should)\s+victor(?:\s+casado)?\s+(?:fit|be\s+(?:a\s+)?(?:good\s+)?(?:fit|candidate|suitable|suited))|is\s+victor(?:\s+casado)?\s+(?:a\s+)?(?:good\s+)?fit\s+for|how\s+does\s+victor(?:\s+casado)?\s+fit|victor(?:\s+casado)?\s+fits?)\b/i;

const ROLE_END = String.raw`(?=(?:[^\S\r\n]*(?:,|[.!?]|\r?\n|\band\s+(?:i\s+)?(?:care|want|need|value|priorit)|\band\s+(?:i|we|our\s+team|the\s+team|they)\b|\b(?:that|which)\s+(?:needs?|requires?|uses?|focuses?\s+on)\b)|\s*$))`;

const ROLE_TITLE_WORD = String.raw`\b(?:role|position|job|intern(?:ship)?|engineer(?:ing)?|developer|dev|programmer|scientist|analyst|architect|designer|manager|lead|specialist|consultant|fellow|apprentice|co-?op|associate)\b`;

const ROLE_PATTERNS = [
  new RegExp(String.raw`\bassess(?:ing)?\s+victor(?:\s+casado)?\s+for\s+(?:an?\s+)?(.+?)${ROLE_END}`, "i"),
  new RegExp(String.raw`\b(?:considering|evaluating|assessing)\s+victor\s+for\s+(?:an?\s+)?(.+?)${ROLE_END}`, "i"),
  new RegExp(String.raw`\bis\s+victor(?:\s+casado)?\s+(?:a\s+)?(?:good\s+)?fit\s+for\s+(?:an?\s+)?(.+?)${ROLE_END}`, "i"),
  new RegExp(String.raw`\b(?:does|would|could|should)\s+victor(?:\s+casado)?\s+fit\s+(?:for\s+)?(?:an?\s+)?(?!this\s+role\b)(.+?)${ROLE_END}`, "i"),
  new RegExp(String.raw`\b(?:hiring|recruiting)(?:\s+for)?\s+(?:an?\s+)?(.+?)${ROLE_END}`, "i"),
  new RegExp(String.raw`\b(?:candidate|fit|suited)\s+for\s+(?:an?\s+)?(.+?)${ROLE_END}`, "i"),
  new RegExp(String.raw`\bsuitable\s+for\s+(?:an?\s+)?(.+?)${ROLE_END}`, "i"),
  new RegExp(String.raw`\b(?:role|position)\s+(?:is|:)\s*(?:an?\s+)?(.+?)${ROLE_END}`, "i"),
  new RegExp(String.raw`\bit(?:['’]s|\s+is)\s+an?\s+(?!(?:(?:good|great|strong|bad|poor)\s+)?fit\b)(?=[^,.!?\r\n]*${ROLE_TITLE_WORD})(.+?)${ROLE_END}`, "i"),
] as const;

const PRIORITY_PATTERNS = [
  /\bhiring\s+priority\s+to\s+evaluate\s*:\s*([^.!?\r\n]+)/i,
  /\bcare\s+most\s+about\s+([^.!?\r\n]+)/i,
  /(?:^|[.!?]\s*|,\s*|\band\s+)(?:i|we|our\s+team|the\s+team)\s+care\s+about\s+([^.!?\r\n]+)/i,
  /\bmust\s+have\s+([^.!?\r\n]+)/i,
  /\bpriority\s*(?:is|:)\s*([^.!?\r\n]+)/i,
  /\bwhat\s+matters\s+most\s*(?:is|:)\s*([^.!?\r\n]+)/i,
  /\btop\s+requirement\s*(?:is|:)\s*([^.!?\r\n]+)/i,
  /(?:^|[.!?]\s*|,\s*|\band\s+)(?:i|we|our\s+team|the\s+team)\s+prioriti[sz]e\s+([^.!?\r\n]+)/i,
  /\b(?:(?:i|we|our\s+team|the\s+team)\s+|and\s+)value\s+([^.!?\r\n]+)/i,
  /(?:^|[.!?]\s*)([^.!?\r\n]+?)\s+matters\s+most\b/i,
  /(?:^|[.!?]\s*)([^.!?\r\n]+?)\s+is\s+(?:my|our|the)\s+(?:(?:top|main|key|primary|hiring)\s+)?priority\b/i,
  // Implicit tooling/skill mentions only act as fallbacks when no explicit priority was given.
  /(?:^|[.!?]\s*|,\s*|\band\s+)(?:we\s+(?:use|work\s+with)|(?:our|the)\s+team\s+(?:uses?|works?\s+with))\s+([^.!?\r\n]+)/i,
  /\b(?:that|which)\s+(?:needs?|requires?|uses?|focuses?\s+on)\s+([^.!?\r\n]+)/i,
] as const;

/** "Is Victor a good fit for this role?" doesn't name a role. "The role of data analyst" does. */
export const UNNAMED_ROLE = /^(?:(?:for|in|into|on)\s+)?(?:(?:(?:this|that|my|our|your|the|a|an)\s+)?(?:role|position|job)\b(?!\s+(?:and\s+responsibilities\s+of|of|as)\b)|(?:our|my|the|your|this|that)\s+team[^\p{L}\p{N}]*$|(?:remote|hybrid|on-?site|in-person|full-?time|part-?time|now|soon|urgent|urgently|immediately|fast|locally|remotely|priority)[^\p{L}\p{N}]*$)/iu;

function firstCapture(message: string, patterns: readonly RegExp[], maxLength: number, ignore?: RegExp) {
  for (const pattern of patterns) {
    const value = message.match(pattern)?.[1]?.trim();
    if (value && (!ignore || !ignore.test(value))) return value.slice(0, maxLength);
  }
  return "";
}

export function incompleteRoleFitDetails(message: string): IncompleteRoleFitDetails | null {
  if (!ROLE_FIT_SIGNAL.test(message)) return null;

  const role = firstCapture(message, ROLE_PATTERNS, ROLE_FIT_ROLE_MAX_LENGTH, UNNAMED_ROLE);
  const priority = firstCapture(message, PRIORITY_PATTERNS, ROLE_FIT_PRIORITY_MAX_LENGTH);
  if (role && priority) return null;
  return { role, priority };
}
