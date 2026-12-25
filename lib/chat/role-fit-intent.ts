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
const CLAUSE_START = String.raw`(?:^|\r?\n|[.!?]\s*|,\s*|\band\s+)`;
const SPECIFIC_ROLE_NOUN = /\b(?:intern(?:ship)?|engineer(?:ing)?|developer|dev|programmer|scientist|analyst|architect|designer|manager|lead|specialist|consultant|fellow|apprentice|co-?op|associate)\b/i;
const NON_ROLE_DESCRIPTIVE = /\b(?:fit|opportunity|idea|startup|company|team)\b/i;
const LABELED_ROLE = /^(?:(?:this|that|the)\s+)?(?:role|position|job)\s*:\s*(.+)/i;

type RolePattern = {
  pattern: RegExp;
  accept?: (value: string) => boolean;
};

const ROLE_PATTERNS: readonly RolePattern[] = [
  { pattern: new RegExp(String.raw`\bassess(?:ing)?\s+victor(?:\s+casado)?\s+for\s+(?:an?\s+)?(.+?)${ROLE_END}`, "i") },
  { pattern: new RegExp(String.raw`\b(?:considering|evaluating|assessing)\s+victor\s+for\s+(?:an?\s+)?(.+?)${ROLE_END}`, "i") },
  { pattern: new RegExp(String.raw`\bis\s+victor(?:\s+casado)?\s+(?:a\s+)?(?:good\s+)?fit\s+for\s+(?:an?\s+)?(.+?)${ROLE_END}`, "i") },
  { pattern: new RegExp(String.raw`\b(?:does|would|could|should)\s+victor(?:\s+casado)?\s+fit\s+(?:for\s+)?(?:an?\s+)?(?!(?:this\s+role|(?:in(?:\s+with)?|into|on)\b))(.+?)${ROLE_END}`, "i") },
  { pattern: new RegExp(String.raw`(?<!\b(?:a|an|the|my|our|your|this|that)\s+)\b(?:hiring|recruiting)(?:\s+for\b)?\s+(?:an?\s+)?(?!for\b)(.+?)${ROLE_END}`, "i") },
  { pattern: new RegExp(String.raw`\b(?:candidate|fit|suited)\s+for\s+(?:an?\s+)?(.+?)${ROLE_END}`, "i") },
  { pattern: new RegExp(String.raw`\bsuitable\s+for\s+(?:an?\s+)?(.+?)${ROLE_END}`, "i") },
  { pattern: new RegExp(String.raw`\b(?:role|position)(?:\s+is\s+|\s*:\s*)(?:an?\s+)?(.+?)${ROLE_END}`, "i") },
  {
    pattern: new RegExp(String.raw`\bit(?:['’]s|\s+is)\s+an?\s+(.+?)${ROLE_END}`, "i"),
    accept: (value) => SPECIFIC_ROLE_NOUN.test(value) && !NON_ROLE_DESCRIPTIVE.test(value),
  },
];

const PRIORITY_PATTERNS = [
  /\bhiring\s+priority\s+to\s+evaluate\s*:\s*([^.!?\r\n]+)/i,
  /\bcare\s+most\s+about\s+([^.!?\r\n]+)/i,
  new RegExp(String.raw`${CLAUSE_START}(?:(?:i|we)\s+care\s+about|(?:our|the)\s+team\s+cares?\s+about)\s+([^.!?\r\n]+)`, "i"),
  /\bmust\s+have\s*:?\s+([^.!?\r\n]+)/i,
  /\bpriority\s*(?:is|:)\s*([^.!?\r\n]+)/i,
  /\bwhat\s+matters\s+most\s*(?:is|:)\s*([^.!?\r\n]+)/i,
  /\btop\s+requirement\s*(?:is|:)\s*([^.!?\r\n]+)/i,
  new RegExp(String.raw`${CLAUSE_START}(?:(?:i|we)\s+prioriti[sz]e|(?:our|the)\s+team\s+prioriti[sz]es?)\s+([^.!?\r\n]+)`, "i"),
  /\b(?:(?:i|we)\s+value|(?:our|the)\s+team\s+values?|and\s+value)\s+([^.!?\r\n]+)/i,
  /(?:^|\r?\n|[.!?]\s*)([^.!?\r\n]+?)\s+matters\s+most\b/i,
  /(?:^|\r?\n|[.!?]\s*)([^.!?\r\n]+?)\s+is\s+(?:my|our|the)\s+(?:(?:top|main|key|primary|hiring)\s+)?priority\b/i,
  // Implicit tooling/skill mentions only act as fallbacks when no explicit priority was given.
  new RegExp(String.raw`${CLAUSE_START}(?:we\s+(?:use|work\s+with)|(?:our|the)\s+team\s+(?:uses?|works?\s+with))\s+([^.!?\r\n]+)`, "i"),
  /\b(?:working\s+with|(?:that|which)\s+(?:needs?|requires?|uses?|focuses?\s+on))\s+([^.!?\r\n]+)/i,
] as const;

/** "Is Victor a good fit for this role?" doesn't name a role. "The role of data analyst" does. */
export const UNNAMED_ROLE = /^(?:(?:for|in|into|on)\s+)?(?:(?:this|that|my|our|your)\s+(?:role|position|job)(?!\s+(?:and\s+responsibilities\s+of|of|as)\b)|(?:the|a|an)\s+(?:role|position|job)(?:\s+(?:i|we)(?:['’]m|\s+am|\s+are)?\s+hiring\s+for)?[^\p{L}\p{N}]*$|(?:role|position|job)(?:\s+(?:in|at)\s+(?:nyc|ny|sf|la|dc|us|usa|uk|person|office)\b|[^\p{L}\p{N}]*$)|(?:our|my|the|your|this|that)\s+team[^\p{L}\p{N}]*$|(?:(?:right|just)\s+)?now[^\p{L}\p{N}]*$|(?:remote|hybrid|on-?site|in-person|full-?time|part-?time|soon|urgent|urgently|immediately|fast|locally|remotely|priority)[^\p{L}\p{N}]*$)/iu;

function captureRole(message: string) {
  for (const { pattern, accept } of ROLE_PATTERNS) {
    const raw = message.match(pattern)?.[1]?.trim();
    if (!raw) continue;
    const value = raw.match(LABELED_ROLE)?.[1]?.trim() || raw;
    if (UNNAMED_ROLE.test(value)) continue;
    if (accept && !accept(value)) continue;
    return value.slice(0, ROLE_FIT_ROLE_MAX_LENGTH);
  }
  return "";
}

function capturePriority(message: string) {
  for (const pattern of PRIORITY_PATTERNS) {
    const value = message.match(pattern)?.[1]?.trim();
    if (value) return value.slice(0, ROLE_FIT_PRIORITY_MAX_LENGTH);
  }
  return "";
}

export function incompleteRoleFitDetails(message: string): IncompleteRoleFitDetails | null {
  if (!ROLE_FIT_SIGNAL.test(message)) return null;

  const role = captureRole(message);
  const priority = capturePriority(message);
  if (role && priority) return null;
  return { role, priority };
}
