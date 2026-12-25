import {
  ROLE_FIT_PRIORITY_MAX_LENGTH,
  ROLE_FIT_ROLE_MAX_LENGTH,
} from "./role-fit";

export type IncompleteRoleFitDetails = {
  role: string;
  priority: string;
};

const ROLE_FIT_SIGNAL = /\b(?:(?:considering|evaluating|assessing)\s+victor(?:\s+casado)?\s+for|(?:does|would|could|should)\s+victor(?:\s+casado)?\s+(?:fit|be\s+(?:a\s+)?(?:good\s+)?(?:fit|candidate|suitable|suited))|is\s+victor(?:\s+casado)?\s+(?:a\s+)?(?:good\s+)?fit\s+for|how\s+does\s+victor(?:\s+casado)?\s+fit|victor(?:\s+casado)?\s+fits?)\b/i;

const ROLE_END = String.raw`(?=(?:[^\S\r\n]*(?:,|[!?]|\.(?=\s|$)|\r?\n|\band\s+(?:i\s+)?(?:care|want|need|value|priorit)|\band\s+(?:i|we|our\s+team|the\s+team|they)\b|\b(?:that|which)\s+(?:needs?|requires?|uses?|focuses?\s+on)\b)|\s*$))`;
const CLAUSE_START = String.raw`(?:^|\r?\n|[.!?]\s*|,\s*|\band\s+)`;
const PRIORITY_END = String.raw`(?=(?:[^\S\r\n]*(?:[!?]|\.(?=\s|$)|\r?\n|\band\s+(?:i|we|our\s+team|the\s+team|they|want|need|care|value|priorit|hire)\b)|\s*$))`;
const SPECIFIC_ROLE_NOUN = /\b(?:intern(?:ship)?|engineer(?:ing)?|developer|dev|programmer|scientist|analyst|architect|designer|manager|lead|specialist|consultant|fellow|apprentice|co-?op|associate|researcher|devops|sre|qa|swe|backend|frontend|fullstack|full-stack|ml|ai|ux|ui|data|security|product|platform|mobile|cloud|infra(?:structure)?|systems?|robotics|firmware|embedded|hardware|quant)\b/i;
const GENERIC_ROLE_ONLY = /^(?:(?:remote|hybrid|on-?site|in-person|full[\s-]+time|part[\s-]+time|new|open|paid|unpaid|contract|temp|temporary|permanent|good|great|small|big|nice|cool|fun|exciting|interesting|challenging|important|terrible|bad|tough|hard|difficult|dream|amazing|awesome|real|actual|first|second|next|specific|particular|similar|different|same)\s+)*(?:role|position|job)[^\p{L}\p{N}]*$/iu;
const NON_ROLE_HEAD_NOUN = /\b(?:fit|opportunity|idea|startup|company|team|organization|org|group|place|environment|culture|product|project|problem|area|focus|priority|time|summer|fall|spring|winter)[^\p{L}\p{N}]*$/iu;
const PLACE_OR_TEAM = String.raw`(?:nyc|ny|new\s+york(?:\s+city)?|sf|san\s+francisco|la|los\s+angeles|dc|washington(?:\s+dc)?|boston|austin|seattle|chicago|london|bay\s+area|us|the\s+us|usa|uk|canada|europe|person|office|the\s+office|(?:my|our|the|your|this|that|an?)\s+(?:team|company|startup|org|organization|group))`;
const GENERIC_ROLE_ADJ = String.raw`(?:(?:remote|hybrid|on-?site|in-person|full[\s-]+time|part[\s-]+time|paid|unpaid|contract|open|new|current|same|other|another)\s+)*`;
const LABELED_ROLE = /^(?:(?:this|that|the|our|my|your)\s+)?(?:role|position|job(?:\s+title)?)\s*:\s*(.+)/i;

function isSpecificItRole(value: string) {
  const head = value.split(/\s+(?:at|on|for|in|with|that|which|from|focused|to)\b/i)[0]?.trim() ?? "";
  if (!head || NON_ROLE_HEAD_NOUN.test(head) || GENERIC_ROLE_ONLY.test(head)) return false;
  return SPECIFIC_ROLE_NOUN.test(head) || /\b(?:role|position)\b[^\p{L}\p{N}]*$/iu.test(head);
}

type RolePattern = {
  pattern: RegExp;
  accept?: (value: string) => boolean;
};

const ROLE_PATTERNS: readonly RolePattern[] = [
  { pattern: new RegExp(String.raw`\bassess(?:ing)?\s+victor(?:\s+casado)?\s+for\s+(?:an?\s+)?(.+?)${ROLE_END}`, "i") },
  { pattern: new RegExp(String.raw`\b(?:considering|evaluating|assessing)\s+victor\s+for\s+(?:an?\s+)?(.+?)${ROLE_END}`, "i") },
  { pattern: new RegExp(String.raw`\bis\s+victor(?:\s+casado)?\s+(?:a\s+)?(?:good\s+)?fit\s+for\s+(?:an?\s+)?(.+?)${ROLE_END}`, "i") },
  { pattern: new RegExp(String.raw`\b(?:does|would|could|should)\s+victor(?:\s+casado)?\s+fit\s+(?:well\s+)?(?:(?:for|into|in(?:\s+(?:with|on))?|on)\s+)?(?:an?\s+)?(?!well\b)(.+?)${ROLE_END}`, "i") },
  { pattern: new RegExp(String.raw`(?<!\b(?:a|an|the|my|our|your|this|that|top|main|key|primary)\s+)\b(?:hiring|recruiting)(?:\s+(?:right\s+now|just\s+now|now|soon|urgently|immediately|remotely|locally|currently))?(?:\s+for\b)?\s+(?:an?\s+)?(?!(?:for|priorit(?:y|ies)|focus|criteria|needs?|(?:right|just)\s+now|now|soon|urgently|immediately|remotely|locally|currently)\b)(.+?)${ROLE_END}`, "i") },
  { pattern: new RegExp(String.raw`\b(?:candidate|fit|suited)\s+for\s+(?:an?\s+)?(.+?)${ROLE_END}`, "i") },
  { pattern: new RegExp(String.raw`\bsuitable\s+for\s+(?:an?\s+)?(.+?)${ROLE_END}`, "i") },
  { pattern: new RegExp(String.raw`\b(?:role|position|job(?:\s+title)?)(?:\s+is\s+|\s*:\s*)(?:an?\s+)?(.+?)${ROLE_END}`, "i") },
  {
    pattern: new RegExp(String.raw`\bit(?:['’]s|\s+is)\s+an?\s+(.+?)${ROLE_END}`, "i"),
    accept: isSpecificItRole,
  },
];

const PRIORITY_PATTERNS = [
  /\bhiring\s+priority\s+to\s+evaluate\s*:\s*([^.!?\r\n]+)/i,
  /\bcare\s+most\s+about\s+([^.!?\r\n]+)/i,
  new RegExp(String.raw`${CLAUSE_START}(?:(?:i|we)\s+care\s+about|(?:our|the)\s+team\s+cares?\s+about)\s+([^.!?\r\n]+)`, "i"),
  /(?<!\ba\s+)\bmust\s+have\s*:?\s+([^.!?\r\n]+)/i,
  /\bpriority\s*(?:is|:)\s*([^.!?\r\n]+)/i,
  /\bwhat\s+matters\s+most\s*(?:is|:)\s*([^.!?\r\n]+)/i,
  /\btop\s+requirement\s*(?:is|:)\s*([^.!?\r\n]+)/i,
  new RegExp(String.raw`${CLAUSE_START}(?:(?:i|we)\s+prioriti[sz]e|(?:our|the)\s+team\s+prioriti[sz]es?)\s+([^.!?\r\n]+)`, "i"),
  /\b(?:(?:i|we)\s+value|(?:our|the)\s+team\s+values?|and\s+value)\s+([^.!?\r\n]+)/i,
  /(?:^|\r?\n|[.!?]\s*)([^.!?\r\n]+?)\s+matters\s+most\b/i,
  /(?:^|\r?\n|[.!?]\s*)([^.!?\r\n]+?)\s+is\s+(?:my|our|the)\s+(?:(?:top|main|key|primary|hiring)\s+)?priority\b/i,
  // Implicit tooling/skill mentions only act as fallbacks when no explicit priority was given.
  new RegExp(String.raw`${CLAUSE_START}(?:we\s+(?:use|work\s+with)|(?:our|the)\s+team\s+(?:uses?|works?\s+with)|(?:(?:i|we)\s+need|(?:our|the)\s+team\s+needs?)(?!\s+an?\s+))\s+(?!to\s+(?:hire|fill|move|check|ask|see|decide)\b)((?:(?!\band\s+(?:i|we|our\s+team|the\s+team|they|want|need|care|value|priorit|hire)\b)[^,.!?\r\n])+)${PRIORITY_END}`, "i"),
  new RegExp(String.raw`(?:,\s*working\s+with|(?<!something\s+)\b(?:that|which)\s+(?:needs?|requires?|uses?|focuses?\s+on))\s+(?!(?:a\s+)?recruiter|hr\b|talent\b|teams?\b|people\b|others\b|planning\b)((?:(?!\band\s+(?:i|we|our\s+team|the\s+team|they|want|need|care|value|priorit|hire)\b)[^,.!?\r\n])+)${PRIORITY_END}`, "i"),
] as const;

/** "Is Victor a good fit for this role?" doesn't name a role. "The role of data analyst" does. */
export const UNNAMED_ROLE = new RegExp(
  String.raw`^(?:(?:for|in|into|on)\s+)?(?:` +
    String.raw`(?:(?:this|that|my|our|your|the|an?)\s+)?${GENERIC_ROLE_ADJ}(?:role|position|job)(?:\s+(?:(?:that|which)\s+)?(?:i|we)(?:['’](?:m|re)|\s+(?:am|are))?\s+(?:hiring|recruiting)\s+for|\s+(?:in|at|on|with)\s+${PLACE_OR_TEAM}|\s+and)?|` +
    String.raw`(?:(?:this|that|my|our|your|the|an?)\s+)?(?:team|company|startup|org|organization)|` +
    String.raw`(?:(?:fully|mostly|partly)\s+)?(?:remote|hybrid|on-?site|in-person)|` +
    String.raw`(?:full|part)[\s-]+time|` +
    String.raw`(?:(?:right|just)\s+)?now|soon|urgent(?:ly)?|immediately|fast|locally|remotely|currently|well|` +
    String.raw`this\s+(?:summer|fall|spring|winter|year|semester)|` +
    String.raw`(?:(?:hiring|top|main)\s+)?priorit(?:y|ies)|` +
    String.raw`(?:in|at)\s+${PLACE_OR_TEAM}` +
  String.raw`)[^\p{L}\p{N}]*$`,
  "iu",
);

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
  const normalized = message.replace(/[^\S\r\n]+/g, " ").replace(/(?:\r?\n)+/g, "\n").trim();
  if (!ROLE_FIT_SIGNAL.test(normalized)) return null;

  const role = captureRole(normalized);
  const priority = capturePriority(normalized);
  if (role && priority) return null;
  return { role, priority };
}
