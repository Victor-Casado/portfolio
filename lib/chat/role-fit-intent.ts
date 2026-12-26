import {
  ROLE_FIT_PRIORITY_MAX_LENGTH,
  ROLE_FIT_ROLE_MAX_LENGTH,
} from "./role-fit";

export type IncompleteRoleFitDetails = {
  role: string;
  priority: string;
};

const ROLE_FIT_SIGNAL = /\b(?:(?:considering|evaluating|assessing)\s+victor(?:\s+casado)?\s+for|(?:does|would|could|should)\s+victor(?:\s+casado)?\s+(?:fit|be\s+(?:a\s+)?(?:good\s+)?(?:fit|candidate|suitable|suited))|is\s+victor(?:\s+casado)?\s+(?:a\s+)?(?:good\s+)?fit\s+for|how\s+does\s+victor(?:\s+casado)?\s+fit|victor(?:\s+casado)?\s+fits?)\b/i;

const QUESTION_OR_SUBJECT_START = String.raw`(?:i|we|he|she|they|you|victor(?:\s+casado)?|our\s+team|the\s+team|does|would|could|should|can|has|have|do|did|will|why|how|what|when|where|which)`;
const PRIORITY_FOLLOWUP_CLAUSE = String.raw`\s+(?:matters\s+most|is\s+(?:my|our|the)\s+(?:(?:top|main|key|primary|hiring)\s+)?priority)\b|\b(?:where|that|which)\b(?=\s+(?:(?:we\s+(?:use|need|work|care|priorit)|(?:our|the)\s+team\s+(?:uses|needs|works|cares|priorit))|(?:[^\s.!?;,\r\n]+\s+){1,5}(?:matters\s+most|is\s+(?:my|our|the)\s+(?:(?:top|main|key|primary|hiring)\s+)?priority)\b))`;
const PRIORITY_FOLLOWUP_AND = String.raw`\band\s+(?:what\s+matters\s+most\b|(?:(?:my|our|the)\s+)?(?:(?:top|main|key|primary|hiring)\s+)?priority\s*(?:is|:)|top\s+requirement\s*(?:is|:)|(?:[^\s.!?;,\r\n]+\s+){1,6}(?:matters\s+most|is\s+(?:my|our|the)\s+(?:(?:top|main|key|primary|hiring)\s+)?priority)\b)`;
const ROLE_END = String.raw`(?=(?:[^\S\r\n]*(?:[,;!?]|\.(?=\s|$)|\r?\n|\band\s+(?:i\s+)?(?:care|want|need|value|priorit)|\band\s+${QUESTION_OR_SUBJECT_START}\b|${PRIORITY_FOLLOWUP_AND}|${PRIORITY_FOLLOWUP_CLAUSE}|\b(?:that|which)\s+(?:needs?|requires?|uses?|focuses?\s+on)\b)|\s*$))`;
const CLAUSE_START = String.raw`(?:^|\r?\n|[.!?;]\s*|,\s*|\band\s+)`;
const PRIORITY_TOKEN = String.raw`(?:\.(?!\s|$)|[^.!?;?\r\n])`;
const ROLE_TOKEN = String.raw`(?:\.(?!\s|$)|[^.,;!?\r\n])`;
const ROLE_TEXT = String.raw`${ROLE_TOKEN}+?`;
const PRIORITY_TEXT = String.raw`${PRIORITY_TOKEN}+`;
const IMPLICIT_LIST_STOP = String.raw`,?\s*\band\s+(?:(?:${QUESTION_OR_SUBJECT_START}|want|need|care|value|hire|hiring|matters?)\b|priorit[a-z]*\b)|,\s*(?:(?:would|does|could|should|can|has|have|did|do|will|is|are)\s+(?:victor(?:\s+casado)?|he|she|they|we|you|this|that|it)\b|(?:how|what|why|when|where|which)\b|i\b|we\b|he\b|she\b|they\b|you\b|our\s+team\b|the\s+team\b|right\b(?=\s*[?!.,]|\s*$))|,?\s*[!?;]|\.(?=\s|$)|\r?\n|\s*$`;
const PRIORITY_END = String.raw`(?=(?:${IMPLICIT_LIST_STOP}))`;
const JOB_TITLE_NOUN_LIST = String.raw`interns?|internships?|engineers?|developers?|devs?|programmers?|scientists?|analysts?|architects?|designers?|managers?|leads?|specialists?|consultants?|fellows?|apprentices?|co-?ops?|associates?|researchers?|devops|sre|qa|swe|sdes?|ctos?|ceos?|cfos?|cpos?|vps?|technicians?|coordinators?|directors?|instructors?|coaches?|tutors?|teachers?|educators?|assistants?|owners?|administrators?|strategists?|writers?|editors?`;
const JOB_TITLE_NOUN = new RegExp(String.raw`\b(?:${JOB_TITLE_NOUN_LIST})\b`, "i");
const GENERIC_ROLE_ONLY = /^(?:(?:remote|hybrid|on-?site|in-person|full[\s-]+time|part[\s-]+time|new|open|paid|unpaid|contract|temp|temporary|permanent|good|great|small|big|nice|cool|fun|exciting|interesting|challenging|important|terrible|bad|tough|hard|difficult|dream|amazing|awesome|real|actual|first|second|next|specific|particular|similar|different|same)\s+)*(?:role|position|job)[^\p{L}\p{N}]*$/iu;
const NON_ROLE_HEAD_NOUN = /\b(?:fit|opportunity|idea|startup|company|team|organization|org|group|place|environment|culture|product|project|problem|area|focus|priority|time|week|weeks|month|months|quarter|quarters|summer|fall|spring|winter)[^\p{L}\p{N}]*$/iu;
const ROLE_IS_NON_ROLE_HEAD = /\b(?:fit|opportunity|idea|startup|company|team|organization|org|group|place|environment|culture|project|problem|area|focus|priority|time|week|weeks|month|months|quarter|quarters|summer|fall|spring|winter)[^\p{L}\p{N}]*$/iu;
const NON_ROLE_PREDICATE_HEAD = /^(?:not|no|never|neither|nothing|none|at|in|on|by|from|under|over|below|above|near|with|without|until|till|before|after|since|starting|beginning|based|located|available|listed|posted|still|very|quite|really|pretty|fairly|currently|now|soon|\d+\s+(?:months?|weeks?|years?|days?))\b/i;
const HIRING_NON_ROLE_OPENER = /^(?:starts?|begins?|opens?|closes?|ends?|continues?|pauses?|happens?|takes?|quickly|fast|actively|aggressively|heavily|slowly|worldwide|globally|nationally|someone|anyone|everybody|everyone|folks|people|candidates|talent)\b/i;
const GENERIC_PREDICATE_WORD = /^(?:remote|hybrid|on-?site|in-person|full[\s-]+time|part[\s-]+time|paid|unpaid|contract|temp|temporary|permanent|open|closed|filled|challenging|hard|tough|difficult|exciting|interesting|important|flexible|urgent|fast[\s-]+paced|great|good|bad|new|similar|different|same)$/i;
const PLACE_OR_TEAM = String.raw`(?:nyc|ny|new\s+york(?:\s+city)?|sf|san\s+francisco|la|los\s+angeles|dc|washington(?:\s+dc)?|boston|austin|seattle|chicago|london|bay\s+area|us|the\s+us|usa|uk|canada|europe|person|office|the\s+office|(?:my|our|the|your|this|that|an?)\s+(?:team|company|startup|org|organization|group))`;
const GENERIC_ROLE_ADJ = String.raw`(?:(?:remote|hybrid|on-?site|in-person|full[\s-]+time|part[\s-]+time|paid|unpaid|contract|open|new|current|same|other|another)\s+)*`;
const LABELED_ROLE = /^(?:(?:this|that|the|our|my|your)\s+)?(?:role|position|job(?:\s+title)?)\s*(?:is\s*)?:\s*(.+)/i;
const BARE_PRODUCT_ARTICLE = new RegExp(
  String.raw`^an?\s+product\b(?!\s+(?:${JOB_TITLE_NOUN_LIST}|management|design|strategy|analytics|operations|ops|role|position|job)\b)`,
  "i",
);
const NEED_NON_SKILL_PREFIX = String.raw`an?\s+|to\s+|(?:someone|anyone|everybody|everyone|everything|anything|nobody|help|it|this|that|them|him|her|me|us|you|victor(?:\s+casado)?|answers?|feedback|opinions?|thoughts?|advice|clarity|confirmation|time|now)\b|(?:my|your|our|their|his|her)\s+|more\s+(?:info|information|details|context)\b|(?:(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|several|multiple|few)\s+)?(?:people|folks|candidates|hires|members)\b|(?:[^\s,.;!?\r\n]+\s+){0,3}?(?:${JOB_TITLE_NOUN_LIST})\b(?:\s*(?:here|there|to|who|with)\b|\s*[,;:.!?]|\s*$)`;
const PEOPLE_CLAUSE_END = String.raw`(?=\s*(?:who|that|from|at|in|on|with|and)\b|\s*[,;:.!?]|\s*$)`;
const WORK_WITH_NON_TECH = String.raw`(?:(?:a|an|the|my|our|your|their|his|her|this|that)\s+)?(?:[^\s,.;!?\r\n]+\s+){0,3}?(?:recruiters?|hr|talent|teams?|people|others|planning|founders?|co-?founders?|stakeholders?|clients?|customers?|startups?|companies?|organizations?|orgs?|groups?|leadership|colleagues?|peers?|mentors?|staff|${JOB_TITLE_NOUN_LIST})\b${PEOPLE_CLAUSE_END}`;
const FOCUS_ON_NON_TECH = String.raw`(?:(?:our|the|their|an?)\s+)?(?:recruiters?|hr|teams?|people|others)\b(?=\s*[,;:.!?]|\s*$)`;
const LEADING_CLAUSE_NOISE = /^(?:.*?\bvictor(?:\s+casado)?\b|(?:it|that)(?:['’]s|\s+is)\s+an?\b|(?:this|that|the|my|our|your)\s+(?:role|position|job)\s*(?:is\b|:)|(?:(?:i|we)(?:['’](?:m|re)|\s+(?:am|are))\s+)?(?:currently\s+)?(?:hiring|recruiting)\b|(?:i|we)(?:['’](?:m|re)|\s+(?:am|are))\s+(?:looking\s+for|expanding)\b|(?:our|the)\s+team\s+is\s+(?:hiring|recruiting|expanding)\b|role\s*:)/i;

function isSpecificItRole(value: string) {
  if (/^(?:remote|hybrid|on-?site|in-person|full[\s-]+time|part[\s-]+time|open|new|current)?\s*(?:role|position)\s+in\s+\S/i.test(value)) {
    return !NON_ROLE_HEAD_NOUN.test(value);
  }
  const head = value.split(/\s+(?:at|on|for|in|with|that|which|from|focused|to)\b/i)[0]?.trim() ?? "";
  if (!head || NON_ROLE_HEAD_NOUN.test(head) || GENERIC_ROLE_ONLY.test(head)) return false;
  return JOB_TITLE_NOUN.test(head) || /\b(?:role|position)\b[^\p{L}\p{N}]*$/iu.test(head);
}

function isRoleIsPredicate(value: string) {
  if (NON_ROLE_PREDICATE_HEAD.test(value) || ROLE_IS_NON_ROLE_HEAD.test(value) || GENERIC_ROLE_ONLY.test(value)) {
    return false;
  }
  const head = value.split(/\s+(?:at|on|for|in|with|that|which|from|focused|to|until|through|by)\b/i)[0]?.trim() ?? "";
  if (!head || ROLE_IS_NON_ROLE_HEAD.test(head) || GENERIC_ROLE_ONLY.test(head) || GENERIC_PREDICATE_WORD.test(head)) {
    return false;
  }
  return /[\p{L}\p{N}]/u.test(head);
}

function isHiringRole(value: string) {
  if (HIRING_NON_ROLE_OPENER.test(value)) return false;
  return isRoleIsPredicate(value);
}

type RolePattern = {
  pattern: RegExp;
  accept?: (value: string) => boolean;
  rejectBareProductArticle?: boolean;
};

const ROLE_PATTERNS: readonly RolePattern[] = [
  { pattern: new RegExp(String.raw`\bassess(?:ing)?\s+victor(?:\s+casado)?\s+for\s+(?:an?\s+)?(${ROLE_TEXT})${ROLE_END}`, "i") },
  { pattern: new RegExp(String.raw`\b(?:considering|evaluating|assessing)\s+victor\s+for\s+(?:an?\s+)?(${ROLE_TEXT})${ROLE_END}`, "i") },
  { pattern: new RegExp(String.raw`\bis\s+victor(?:\s+casado)?\s+(?:a\s+)?(?:good\s+)?fit\s+for\s+(?:an?\s+)?(${ROLE_TEXT})${ROLE_END}`, "i") },
  { pattern: new RegExp(String.raw`\b(?:does|would|could|should)\s+victor(?:\s+casado)?\s+fit\s+(?:well\s+)?(?:(?:for|into|in(?:\s+(?:with|on))?|on)\s+)?(?:an?\s+)?(?!well\b)(${ROLE_TEXT})${ROLE_END}`, "i") },
  { pattern: new RegExp(String.raw`\b(?:hiring|recruiting)\s+(?:manager|coordinator|director|recruiter|partner|lead)\s+for\s+(?:an?\s+)?(${ROLE_TEXT})${ROLE_END}`, "i") },
  {
    pattern: new RegExp(
      String.raw`(?<!\b(?:a|an|the|my|our|your|this|that|top|main|key|primary|as|not)\s+|n['’]t\s+)\b(?:hiring|recruiting)(?:\s+(?:right\s+now|just\s+now|now|soon|urgently|immediately|remotely|locally|currently))?(?:(?:\s+for\b\s+(?!(?:priorit(?:y|ies)|focus|criteria|needs?)\b))|(?=\s+an?\s+)|(?:\s+(?!(?:(?:an?\s+)?(?:for|priorit(?:y|ies)|focus|criteria|needs?|(?:right|just)\s+now|now|soon|urgently|immediately|remotely|locally|currently)\b)|(?:manager|coordinator|director|recruiter|partner|lead)\b(?!\s+(?:${JOB_TITLE_NOUN_LIST})\b)|(?:managers|coordinators|directors|recruiters|partners|leads)(?:\s+(?:here|there|want|need|ask(?:ing)?|looking|say|think)\b|\s*[:,]))))(${ROLE_TEXT})${ROLE_END}`,
      "i",
    ),
    accept: isHiringRole,
    rejectBareProductArticle: true,
  },
  { pattern: new RegExp(String.raw`\b(?:candidate|fit|suited)\s+for\s+(?:an?\s+)?(${ROLE_TEXT})${ROLE_END}`, "i") },
  { pattern: new RegExp(String.raw`\bsuitable\s+for\s+(?:an?\s+)?(${ROLE_TEXT})${ROLE_END}`, "i") },
  { pattern: new RegExp(String.raw`\b(?:role|position|job(?:\s+title)?)\s*(?:is\s*)?:\s*(?:an?\s+)?(${ROLE_TEXT})${ROLE_END}`, "i") },
  {
    pattern: new RegExp(String.raw`\b(?:role|position|job(?:\s+title)?)\s+is\s+(?:for\s+)?(${ROLE_TEXT})${ROLE_END}`, "i"),
    accept: isRoleIsPredicate,
    rejectBareProductArticle: true,
  },
  {
    pattern: new RegExp(String.raw`\bit(?:['’]s|\s+is)\s+an?\s+(${ROLE_TEXT})${ROLE_END}`, "i"),
    accept: isSpecificItRole,
  },
];

const EXPLICIT_PRIORITY_PATTERNS = [
  new RegExp(String.raw`\bhiring\s+priority\s+to\s+evaluate\s*:\s*(${PRIORITY_TEXT})`, "i"),
  new RegExp(String.raw`\bcare\s+most\s+about\s+(${PRIORITY_TEXT})`, "i"),
  new RegExp(String.raw`${CLAUSE_START}(?:(?:i|we)\s+care\s+about|(?:our|the)\s+team\s+cares?\s+about)\s+(${PRIORITY_TEXT})`, "i"),
  new RegExp(String.raw`(?<!\b(?:he|she|it|they|victor(?:\s+casado)?|you|a)\s+)\bmust\s+have\s*:?\s+(?!(?:been|done|had|made|worked|built|gone|seen|known|thought|felt|taken|given|gotten|shown|told|asked|tried|started|finished|kept|sent|left|lost|found|heard|said|written|read|run|missed|forgotten)\b)(${PRIORITY_TEXT})`, "i"),
  new RegExp(String.raw`\bpriority\s*(?:is(?:\s*:)?|:)\s*(${PRIORITY_TEXT})`, "i"),
  new RegExp(String.raw`\bwhat\s+matters\s+most\s*(?:is(?:\s*:)?|:)\s*(${PRIORITY_TEXT})`, "i"),
  new RegExp(String.raw`\btop\s+requirement\s*(?:is(?:\s*:)?|:)\s*(${PRIORITY_TEXT})`, "i"),
  new RegExp(String.raw`${CLAUSE_START}(?:(?:i|we)\s+prioriti[sz]e|(?:our|the)\s+team\s+prioriti[sz]es?)\s+(${PRIORITY_TEXT})`, "i"),
  new RegExp(String.raw`\b(?:(?:i|we)\s+value|(?:our|the)\s+team\s+values?|and\s+value)\s+(${PRIORITY_TEXT})`, "i"),
] as const;

const IMPLICIT_PRIORITY_PATTERNS = [
  // Implicit tooling/skill mentions only act as fallbacks when no explicit priority was given.
  new RegExp(String.raw`${CLAUSE_START}(?:(?:we\s+use|(?:our|the)\s+team\s+uses?)\s+|(?:we\s+work\s+with|(?:our|the)\s+team\s+works?\s+with)\s+(?!${WORK_WITH_NON_TECH})|(?:(?:i|we)\s+need|(?:our|the)\s+team\s+needs?)\s+(?!${NEED_NON_SKILL_PREFIX}))((?:(?!${IMPLICIT_LIST_STOP})${PRIORITY_TOKEN})+)${PRIORITY_END}`, "i"),
  new RegExp(String.raw`(?:,\s*working\s+with\s+(?!${WORK_WITH_NON_TECH})|(?<!something\s+)\b(?:that|which)\s+(?:(?:needs?|requires?)\s+(?!${NEED_NON_SKILL_PREFIX})|focuses?\s+on\s+(?!${FOCUS_ON_NON_TECH})|uses?\s+(?!(?:a\s+)?recruiter|hr\b|talent\b|teams?\b|people\b|others\b|planning\b)))((?:(?!${IMPLICIT_LIST_STOP})${PRIORITY_TOKEN})+)${PRIORITY_END}`, "i"),
] as const;

function stripLeadingNoiseClauses(rawSubject: string) {
  let subject = rawSubject.trim();
  // Scan from the earliest clause delimiter forward so trailing lists ("Python and SQL") stay intact.
  while (subject) {
    const commaMatch = /,/.exec(subject);
    const clauseWordMatch = /\s+\b(?:and|where)\s+/i.exec(subject);
    let next: { index: number; len: number } | null = null;
    for (const candidate of [commaMatch, clauseWordMatch]) {
      if (candidate && (!next || candidate.index < next.index)) {
        next = { index: candidate.index, len: candidate[0].length };
      }
    }
    if (!next) break;
    const left = subject.slice(0, next.index).trim();
    if (left && !LEADING_CLAUSE_NOISE.test(left)) break;
    subject = subject.slice(next.index + next.len).trim().replace(/^(?:and|where)\s+/i, "");
  }
  if (
    !subject ||
    !(/[\p{L}\p{N}]/u.test(subject)) ||
    /\bvictor(?:\s+casado)?\b/i.test(subject) ||
    /^(?:what|nothing|everything|that|this|which|who|it|he|she|we|they|i)$/i.test(subject)
  ) {
    return "";
  }
  return subject;
}

function captureSubjectPriority(message: string) {
  const sentences = message.split(/\r?\n|(?:\.(?=\s|$)|[!?;])+\s*/);
  for (const sentence of sentences) {
    const match = sentence.match(/^(.+?)\s+(?:matters\s+most|is\s+(?:my|our|the)\s+(?:(?:top|main|key|primary|hiring)\s+)?priority)\b/i);
    if (!match?.[1]) continue;
    const subject = stripLeadingNoiseClauses(match[1]);
    if (subject) return subject;
  }
  return "";
}

/** "Is Victor a good fit for this role?" doesn't name a role. "The role of data analyst" does. */
export const UNNAMED_ROLE = new RegExp(
  String.raw`^(?:(?:for|in|into|on)\s+)?(?:` +
    String.raw`(?:(?:this|that|my|our|your|the|an?)\s+)?${GENERIC_ROLE_ADJ}(?:role|position|job)(?:\s+(?:(?:that|which)\s+)?(?:i|we)(?:['’](?:m|re)|\s+(?:am|are))?\s+(?:hiring|recruiting)\s+for|\s+(?:in|at|on|with)\s+${PLACE_OR_TEAM}|\s+and(?!\s+responsibilit(?:y|ies)\s+of\b)[\s\S]*)?|` +
    String.raw`(?:(?:this|that|my|our|your|the|an?)\s+)?(?:team|company|startup|org|organization)|` +
    String.raw`(?:(?:fully|mostly|partly)\s+)?(?:remote|hybrid|on-?site|in-person)|` +
    String.raw`(?:full|part)[\s-]+time|` +
    String.raw`(?:(?:right|just)\s+)?now|soon|urgent(?:ly)?|immediately|fast|locally|remotely|currently|well|` +
    String.raw`this\s+(?:summer|fall|spring|winter|year|semester)|` +
    String.raw`(?:(?:this|that|my|our|your|the|an?)\s+)?(?:(?:hiring|top|main|key|primary)\s+)?(?:priorit(?:y|ies)|focus|criteria|needs?)(?:\s*:[\s\S]*)?|` +
    String.raw`(?:in|at)\s+${PLACE_OR_TEAM}` +
  String.raw`)[^\p{L}\p{N}]*$`,
  "iu",
);

function captureRole(message: string) {
  for (const { pattern, accept, rejectBareProductArticle } of ROLE_PATTERNS) {
    const raw = message.match(pattern)?.[1]?.trim();
    if (!raw) continue;
    const unlabeled = raw.match(LABELED_ROLE)?.[1]?.trim() || raw;
    if (rejectBareProductArticle && BARE_PRODUCT_ARTICLE.test(unlabeled)) continue;
    const value = unlabeled.replace(/^an?\s+/i, "").trim();
    if (!/[\p{L}\p{N}]/u.test(value)) continue;
    if (UNNAMED_ROLE.test(value)) continue;
    if (accept && !accept(value)) continue;
    return value.slice(0, ROLE_FIT_ROLE_MAX_LENGTH);
  }
  return "";
}

function matchFirstPriority(message: string, patterns: readonly RegExp[]) {
  for (const pattern of patterns) {
    const value = message.match(pattern)?.[1]?.trim();
    if (value && /[\p{L}\p{N}]/u.test(value)) return value;
  }
  return "";
}

function capturePriority(message: string) {
  const value =
    matchFirstPriority(message, EXPLICIT_PRIORITY_PATTERNS) ||
    captureSubjectPriority(message) ||
    matchFirstPriority(message, IMPLICIT_PRIORITY_PATTERNS);
  return value ? value.slice(0, ROLE_FIT_PRIORITY_MAX_LENGTH) : "";
}

export function incompleteRoleFitDetails(message: string): IncompleteRoleFitDetails | null {
  const normalized = message.replace(/[^\S\r\n]+/g, " ").replace(/(?:\r?\n)+/g, "\n").trim();
  if (!ROLE_FIT_SIGNAL.test(normalized)) return null;

  const role = captureRole(normalized);
  const priority = capturePriority(normalized);
  if (role && priority) return null;
  return { role, priority };
}
