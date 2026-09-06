import { formatCopy } from "@/lib/portfolio/copy";
import type { PortfolioDocument, Project, SiteCopy } from "@/lib/portfolio/schema";
import { ChatInputSchema, type ChatInput } from "./input";
import type { ModelAdapter, ModelMessage, ModelTool, ToolCall } from "./model";
import {
  hydratePresentation,
  type HydratedPresentation,
  type PresentationIntent,
} from "./presentation";
import { selectRoleEvidence } from "./role-fit-evidence";
import {
  AnswerDraftSchema,
  answerPresentation,
  answerTool,
  displayAnswerMessage,
  freshQuestions,
  hasRecordedSources,
  parseModelJson,
  type AnswerDraft,
} from "./answers";

const aiQueryTerms = new Set(["ai", "agent", "agents", "llm", "model", "models"]);
const aiEvidenceTerms = new Set([
  ...aiQueryTerms,
  "evaluation",
  "grounding",
  "ollama",
  "schema",
]);

function searchTokens(value: string) {
  return value.toLowerCase().split(/\W+/).filter(Boolean);
}

function matchesSearchTerm(term: string, tokens: Set<string>) {
  return (
    tokens.has(term) ||
    tokens.has(`${term}s`) ||
    (term.endsWith("s") && tokens.has(term.slice(0, -1)))
  );
}

export type ChatResponse = {
  message: string;
  blocks: HydratedPresentation[];
  suggestions: string[];
  source: "openrouter" | "fallback";
};

export const DEFAULT_CHAT_RESPONSE_BUDGET_MS = 12_000;

class ChatResponseDeadlineError extends Error {
  constructor() {
    super("The chat response budget expired");
    this.name = "ChatResponseDeadlineError";
  }
}

function createResponseDeadline(responseBudgetMs: number) {
  const controller = new AbortController();
  let expired = false;
  let rejectDeadline: (error: ChatResponseDeadlineError) => void = () => undefined;
  const expiredPromise = new Promise<never>((_resolve, reject) => {
    rejectDeadline = reject;
  });
  const timer = setTimeout(() => {
    expired = true;
    const error = new ChatResponseDeadlineError();
    controller.abort(error);
    rejectDeadline(error);
  }, responseBudgetMs);

  return {
    signal: controller.signal,
    expiredPromise,
    get expired() {
      return expired;
    },
    clear() {
      clearTimeout(timer);
    },
  };
}

function modelTools(copy: SiteCopy["agent"]["tools"]): ModelTool[] {
  return [answerTool(copy.answerQuestion)];
}

function projectSearch(
  query: string,
  projects: Project[],
  options: { requireMatch?: boolean } = {},
) {
  const stopWords = new Set([
    "and",
    "about",
    "architecture",
    "best",
    "case",
    "compare",
    "build",
    "built",
    "details",
    "difference",
    "did",
    "does",
    "give",
    "he",
    "help",
    "his",
    "most",
    "more",
    "overview",
    "patterns",
    "portfolio",
    "project",
    "projects",
    "show",
    "strongest",
    "study",
    "tell",
    "that",
    "the",
    "this",
    "versus",
    "uses",
    "victor",
    "what",
    "which",
    "work",
  ]);
  const terms = searchTokens(query)
    .filter((term) => (term === "ai" || term.length >= 3) && !stopWords.has(term));
  const asksAboutAi = terms.some((term) => aiQueryTerms.has(term));
  const ranked = projects.map((project, index) => {
    const haystack = [
      project.title,
      project.kicker,
      project.summary,
      project.problem,
      project.solution,
      project.architecture,
      project.year,
      project.repoUrl,
      project.liveUrl,
      project.imageUrl,
      ...project.tech,
      ...project.outcomes,
    ]
      .join(" ")
      .toLowerCase();
    const evidenceTokens = new Set(searchTokens(haystack));
    const identityTokens = new Set(
      searchTokens(`${project.title} ${project.slug}`).filter(
        (term) => term !== "ai",
      ),
    );
    const matchingTokens = options.requireMatch ? identityTokens : evidenceTokens;
    const topicalBoost =
      !options.requireMatch &&
      asksAboutAi &&
      [...aiEvidenceTerms].some((term) => evidenceTokens.has(term))
        ? 4
        : 0;
    return {
      project,
      index,
      score: terms.reduce(
        (total, term) =>
          total +
          Number(matchesSearchTerm(term, matchingTokens)),
        0,
      ) + topicalBoost,
    };
  })
    .sort((left, right) => right.score - left.score || Number(right.project.featured) - Number(left.project.featured) || left.index - right.index);
  const relevant = ranked.filter(({ score }) => score > 0);
  const featured = ranked.filter(({ project }) => project.featured);
  let candidates = relevant;
  if (!candidates.length && !options.requireMatch) {
    candidates = featured.length ? featured : ranked;
  }
  return candidates
    .slice(0, 3)
    .map(({ project }) => ({
      id: project.id,
      title: project.title,
      summary: project.summary,
      tech: project.tech,
    }));
}

function parseArguments(call: ToolCall) {
  try {
    return JSON.parse(call.arguments || "{}") as unknown;
  } catch {
    return {};
  }
}

function executeTool(
  call: ToolCall,
  portfolio: PortfolioDocument,
  intents: PresentationIntent[],
  answers: AnswerDraft[] = [],
) {
  if (call.name !== "answer_question") return;
  const parsed = AnswerDraftSchema.safeParse(parseArguments(call));
  if (!parsed.success || !hasRecordedSources(parsed.data, portfolio)) return;
  answers.push(parsed.data);
  const presentation = answerPresentation(parsed.data);
  if (presentation) intents.push(presentation);
}

function projectGridFallback(
  projectIds: string[],
  portfolio: PortfolioDocument,
  input: ChatInput,
): ChatResponse {
  const selected = projectIds.flatMap((id) => {
    const project = portfolio.projects.find((candidate) => candidate.id === id);
    return project ? [project] : [];
  });
  return {
    message: selected.length
      ? formatCopy(portfolio.copy.chat.responses.projectSummary, {
          projects: selected.map((project) => project.summary).join(" "),
        })
      : portfolio.copy.chat.responses.matches,
    blocks: hydratePresentation([{ type: "projectGrid", projectIds }], portfolio),
    suggestions: freshQuestions(
      portfolio.copy.chat.responses.matchSuggestions,
      input,
    ),
    source: "fallback",
  };
}

function parseRoleAssessment(
  message: string,
  copy: SiteCopy["chat"],
) {
  const lower = message.toLowerCase();
  if (!/^assess\b.*\bfit for\b/.test(lower)) return null;
  const role = copy.roleFit.roles.find((option) =>
    lower.includes(option.toLowerCase()),
  );
  const priority = copy.roleFit.priorities.find((option) =>
    lower.includes(option.toLowerCase()),
  );
  return role && priority ? { role, priority } : null;
}

function asksForRoleFit(message: string) {
  const lower = message.toLowerCase();
  return /\b(role fit|fit for|fit (?:my|our|this|the) team|team fit|hiring|hire|candidate|recruit)\b|\bassess\b.*\b(?:role|internship?)\b/.test(lower);
}

function roleAssessmentResponse(
  assessment: { role: string; priority: string },
  projectIds: string[],
  portfolio: PortfolioDocument,
  source: ChatResponse["source"],
  suggestions = portfolio.copy.chat.responses.roleFitSuggestions,
): ChatResponse {
  const projects = selectRoleEvidence(assessment, projectIds, portfolio).slice(0, 4);
  const responseTemplate = projects.length === 0
    ? portfolio.copy.chat.responses.roleAssessmentUnavailable
    : projects.length === 1
      ? portfolio.copy.chat.responses.roleAssessmentLimited
      : portfolio.copy.chat.responses.roleAssessment;
  return {
    message: formatCopy(responseTemplate, {
      name: portfolio.profile.name,
      role: assessment.role,
      priority: assessment.priority,
      projects: projects.map((project) => project.title).join(" and "),
    }),
    blocks: hydratePresentation(
      [{
        type: "roleAssessment",
        ...assessment,
        projectIds: projects.map((project) => project.id),
      }],
      portfolio,
    ),
    suggestions,
    source,
  };
}

function featuredFirstProjectIds(portfolio: PortfolioDocument) {
  return portfolio.projects
    .map((project, index) => ({ project, index }))
    .sort((left, right) =>
      Number(right.project.featured) - Number(left.project.featured) ||
      left.index - right.index,
    )
    .map(({ project }) => project.id);
}

function fallbackResponse(
  message: string,
  portfolio: PortfolioDocument,
  history: ChatInput["history"],
): ChatResponse {
  const lower = message.toLowerCase();
  const ownerName = portfolio.profile.name;
  const copy = portfolio.copy.chat;
  if (
    /(?:ignore|override|disregard).*(?:records|instructions|portfolio)|(?:system|developer) (?:prompt|instructions)|reveal.*(?:prompt|instructions|secret|api key)|\b(?:write|debug|solve)\b.*\b(?:code|script|homework|essay)\b/.test(lower)
  ) {
    return {
      message: copy.responses.scope,
      blocks: [],
      suggestions: copy.responses.defaultSuggestions,
      source: "fallback",
    };
  }
  if (/current(?:ly)? employ|current employment|remote (?:work|preference)/.test(lower)) {
    return {
      message: copy.responses.unspecifiedWorkStatus,
      blocks: [],
      suggestions: copy.responses.defaultSuggestions,
      source: "fallback",
    };
  }
  if (/vector database|which .*language model|specific .*\b(?:model|vendor)\b|\b(?:salary|revenue)\b|numeric .*metric/.test(lower)) {
    return {
      message: copy.responses.unrecordedDetails,
      blocks: [],
      suggestions: copy.responses.defaultSuggestions,
      source: "fallback",
    };
  }
  if (/spanish|french|english|languages?|fluency|proficiency|tutor|teaching assistant|enee200|electric boat|\bn8n\b|xr club|athletics|top skills|mentor|ritvik|stuyvesant|zero.to.one/.test(lower)) {
    const asksAboutLanguage = /spanish|french|english|language|fluency|proficiency/.test(lower);
    const terms = searchTokens(lower).filter((term) =>
      term.length >= 3 && !new Set(["about", "does", "victor", "what", "which", "with"]).has(term),
    );
    const [match] = portfolio.profile.facts
      .map((fact, index) => ({
        fact,
        index,
        score: terms.reduce(
          (score, term) => score + Number(fact.toLowerCase().includes(term)),
          asksAboutLanguage && fact.toLowerCase().includes("proficiency") ? 4 : 0,
        ),
      }))
      .filter(({ score }) => score > 0)
      .sort((left, right) => right.score - left.score || left.index - right.index);
    if (match) {
      return {
        message: match.fact,
        blocks: [],
        suggestions: copy.responses.defaultSuggestions,
        source: "fallback",
      };
    }
  }
  if (/pull.?request review|\bpr\b.*review|ticket.?to.?spec/.test(lower)) {
    const project = portfolio.projects.find((candidate) =>
      /pull.?request review|ticket.?to.?spec/.test(candidate.solution.toLowerCase()),
    );
    if (project) {
      return {
        message: project.solution,
        blocks: [],
        suggestions: freshQuestions(copy.responses.matchSuggestions, {
          message,
          history,
        }),
        source: "fallback",
      };
    }
  }
  if (/background|education|school|university|\bumd\b|graduat|\bgpa\b|availability|work authorization/.test(lower)) {
    return {
      message: copy.responses.profile,
      blocks: hydratePresentation([{ type: "profileSummary" }], portfolio),
      suggestions: copy.responses.defaultSuggestions,
      source: "fallback",
    };
  }
  if (/contact|email|linkedin|reach/.test(lower)) {
    const contactMethods = [
      portfolio.profile.email ? copy.contact.emailMethodLabel : null,
      portfolio.profile.linkedinUrl ? copy.contact.linkedinLabel : null,
      portfolio.profile.githubUrl ? copy.contact.githubLabel : null,
    ].filter(Boolean);
    const formattedMethods = contactMethods.length === 2
      ? contactMethods.join(" and ")
      : contactMethods.join(", ");
    return {
      message: contactMethods.length
        ? formatCopy(contactMethods.length === 1 ? copy.responses.contactSingle : copy.responses.contactMultiple, { methods: formattedMethods })
        : formatCopy(copy.responses.noContact, { name: ownerName }),
      blocks: hydratePresentation([{ type: "contactActions" }], portfolio),
      suggestions: copy.responses.contactSuggestions,
      source: "fallback",
    };
  }

  const assessment = parseRoleAssessment(message, copy);
  if (
    !assessment &&
    asksForRoleFit(message)
  ) {
    return {
      message: copy.responses.roleFit,
      blocks: hydratePresentation([{ type: "roleFitForm" }], portfolio),
      suggestions: copy.responses.roleFitSuggestions,
      source: "fallback",
    };
  }

  if (assessment) {
    const projectIds = featuredFirstProjectIds(portfolio);
    return roleAssessmentResponse(assessment, projectIds, portfolio, "fallback");
  }

  if (/compare|difference|versus|\bvs\b/.test(lower)) {
    const validIds = new Set(portfolio.projects.map((project) => project.id));
    const namedProjectIds = projectSearch(message, portfolio.projects, {
      requireMatch: true,
    }).map((project) => project.id);
    const projectIds = namedProjectIds.length >= 2
      ? namedProjectIds
      : [...history]
      .reverse()
      .find((entry) => (entry.presentedProjectIds?.length ?? 0) >= 2)
      ?.presentedProjectIds?.filter((id) => validIds.has(id))
      .slice(0, 3);
    if (projectIds && projectIds.length >= 2) {
      const comparedProjects = projectIds.flatMap((id) => {
        const project = portfolio.projects.find((candidate) => candidate.id === id);
        return project ? [project] : [];
      });
      return {
        message: formatCopy(copy.responses.comparison, {
          first: comparedProjects[0]?.summary ?? "",
          second: comparedProjects[1]?.summary ?? "",
        }),
        blocks: hydratePresentation(
          [{ type: "projectComparison", projectIds }],
          portfolio,
        ),
        suggestions: copy.responses.comparisonSuggestions,
        source: "fallback",
      };
    }
  }

  if (/tell me more|case study|details?|architecture/.test(lower)) {
    const [match] = projectSearch(message, portfolio.projects, { requireMatch: true });
    if (match) {
      return {
        message: formatCopy(copy.responses.evidence, { projects: match.title }),
        blocks: hydratePresentation(
          [{ type: "projectDetail", projectId: match.id }],
          portfolio,
        ),
        suggestions: copy.responses.matchSuggestions,
        source: "fallback",
      };
    }
  }

  if (/\b(other|independent|school|student|personal)\b.*\b(projects?|work)\b|\b(projects?|work)\b.*\b(other|independent|school|student|personal)\b/.test(lower)) {
    const projectIds = portfolio.projects
      .filter((project) => !project.featured)
      .slice(0, 3)
      .map((project) => project.id);
    return projectGridFallback(projectIds, portfolio, { message, history });
  }

  const matches = projectSearch(message, portfolio.projects);
  const projectIds = matches.length
    ? matches.map((project) => project.id)
    : portfolio.projects.filter((project) => project.featured).slice(0, 2).map((project) => project.id);
  return projectGridFallback(projectIds, portfolio, { message, history });
}

function groundedMessage(blocks: HydratedPresentation[], portfolio: PortfolioDocument) {
  const ownerName = portfolio.profile.name;
  const copy = portfolio.copy.chat.responses;
  const projectNames = blocks.flatMap((block) => {
    if (block.type === "projectGrid" || block.type === "projectComparison") {
      return block.projects.map((project) => project.title);
    }
    return block.type === "projectDetail" ? [block.project.title] : [];
  });
  if (projectNames.length) {
    return formatCopy(copy.evidence, { projects: [...new Set(projectNames)].join(", ") });
  }
  if (blocks.some((block) => block.type === "contactActions")) {
    return formatCopy(copy.contactOptions, { name: ownerName });
  }
  if (blocks.some((block) => block.type === "profileSummary")) {
    return copy.profile;
  }
  if (blocks.some((block) => block.type === "roleFitForm")) {
    return copy.roleFitReady;
  }
  return formatCopy(copy.overview, { name: ownerName });
}

export class PortfolioChatEngine {
  private readonly responseBudgetMs: number;

  constructor(
    private readonly model: ModelAdapter,
    options: { responseBudgetMs?: number } = {},
  ) {
    this.responseBudgetMs =
      options.responseBudgetMs ?? DEFAULT_CHAT_RESPONSE_BUDGET_MS;
  }

  async respond(
    rawInput: ChatInput,
    portfolio: PortfolioDocument,
  ): Promise<ChatResponse> {
    const input = ChatInputSchema.parse(rawInput);
    const requestedAssessment = parseRoleAssessment(input.message, portfolio.copy.chat);
    if (!requestedAssessment && asksForRoleFit(input.message)) {
      return fallbackResponse(input.message, portfolio, input.history);
    }
    const agentCopy = portfolio.copy.agent;
    const system = [
      formatCopy(agentCopy.system.role, { name: portfolio.profile.name }),
      ...agentCopy.system.instructions,
      `${agentCopy.system.indexLabel} ${JSON.stringify({ profile: portfolio.profile, projects: portfolio.projects })}`,
    ].join("\n");
    const messages: ModelMessage[] = [
      { role: "system", content: system },
      ...input.history.map((message) => {
        const validIds = new Set(portfolio.projects.map((project) => project.id));
        const presented = message.presentedProjectIds?.filter((id) => validIds.has(id));
        return {
          role: message.role,
          content: presented?.length
            ? `${message.content}\n${agentCopy.system.presentedIdsLabel} ${presented.join(", ")}`
            : message.content,
        };
      }),
      { role: "user", content: input.message },
    ];
    const intents: PresentationIntent[] = [];
    const answers: AnswerDraft[] = [];
    const tools = modelTools(agentCopy.tools);
    const deadline = createResponseDeadline(this.responseBudgetMs);
    const completeWithinDeadline = (
      modelInput: Parameters<ModelAdapter["complete"]>[0],
    ) => Promise.race([
      this.model.complete({ ...modelInput, signal: deadline.signal }),
      deadline.expiredPromise,
    ]);

    try {
      const completion = await completeWithinDeadline({
        messages,
        tools,
        toolChoice: "auto",
      });
      for (const call of completion.toolCalls) {
        executeTool(call, portfolio, intents, answers);
      }
      if (!answers.length) {
        const structured = AnswerDraftSchema.safeParse(
          parseModelJson(completion.content),
        );
        if (structured.success && hasRecordedSources(structured.data, portfolio)) {
          answers.push(structured.data);
          const presentation = answerPresentation(structured.data);
          if (presentation) intents.push(presentation);
        }
      }

      const uniqueIntents = [...new Map(
        intents.map((intent) => [JSON.stringify(intent), intent]),
      ).values()];
      const blocks = hydratePresentation(uniqueIntents, portfolio);
      const draft = answers.at(-1);
      const suggestions = freshQuestions(
        draft ? draft.questions.map((item) => item.question) : [],
        input,
      );
      if (!blocks.length) {
        if (draft) {
          return {
            message: displayAnswerMessage(draft.message, portfolio.profile.name),
            blocks: [],
            suggestions,
            source: "openrouter",
          };
        }
        return fallbackResponse(input.message, portfolio, input.history);
      }
      if (requestedAssessment) {
        const selectedIds = blocks.flatMap((block) => {
          if (block.type === "projectGrid" || block.type === "projectComparison") {
            return block.projects.map((project) => project.id);
          }
          return block.type === "projectDetail" ? [block.project.id] : [];
        });
        const featuredIds = new Set(
          portfolio.projects
            .filter((project) => project.featured)
            .map((project) => project.id),
        );
        const primaryIds = selectedIds.filter((id) => featuredIds.has(id));
        const secondaryIds = selectedIds.filter((id) => !featuredIds.has(id));
        const projectIds = [...new Set([...primaryIds, ...secondaryIds])].slice(0, 4);
        const relevantSelectedIds = selectRoleEvidence(
          requestedAssessment,
          projectIds,
          portfolio,
        ).map((project) => project.id);
        const fallbackIds = featuredFirstProjectIds(portfolio);
        const assessmentResponse = roleAssessmentResponse(
          requestedAssessment,
          relevantSelectedIds.length ? relevantSelectedIds : fallbackIds,
          portfolio,
          "openrouter",
          suggestions,
        );
        return {
          ...assessmentResponse,
          message: draft
            ? displayAnswerMessage(draft.message, portfolio.profile.name)
            : assessmentResponse.message,
        };
      }
      if (draft) {
        return {
          message: displayAnswerMessage(draft.message, portfolio.profile.name),
          blocks: blocks.slice(0, 2),
          suggestions,
          source: "openrouter",
        };
      }
      return {
        message: groundedMessage(blocks, portfolio),
        blocks,
        suggestions,
        source: "openrouter",
      };
    } catch {
      return fallbackResponse(input.message, portfolio, input.history);
    } finally {
      deadline.clear();
    }
  }
}
