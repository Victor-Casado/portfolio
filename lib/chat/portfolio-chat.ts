import { z } from "zod";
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
import { AnswerDraftSchema, answerTool, checkAnswer, freshQuestions, hasRecordedSources, parseModelJson, type AnswerDraft } from "./answers";

const ProjectIdsSchema = z.object({
  project_ids: z.array(z.string()).min(1).max(4),
});
const ProjectComparisonSchema = z.object({
  project_ids: z.array(z.string()).min(2).max(3),
});
const ProjectIdSchema = z.object({ project_id: z.string() });
const SearchSchema = z.object({ query: z.string().min(1).max(200) });
const SuggestedQuestionsSchema = z.object({
  questions: z.array(z.string().trim().min(1).max(120)).min(2).max(4),
});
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

export const DEFAULT_CHAT_RESPONSE_BUDGET_MS = 8_000;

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
  return [
    answerTool(copy.answerQuestion),
    {
      type: "function",
      function: {
        name: "search_portfolio",
        description: copy.search,
        parameters: {
          type: "object",
          properties: { query: { type: "string" } },
          required: ["query"],
          additionalProperties: false,
        },
      },
    },
    {
      type: "function",
      function: {
        name: "show_projects",
        description: copy.showProjects,
        parameters: {
          type: "object",
          properties: {
            project_ids: { type: "array", items: { type: "string" }, maxItems: 4 },
          },
          required: ["project_ids"],
          additionalProperties: false,
        },
      },
    },
    {
      type: "function",
      function: {
        name: "show_project_detail",
        description: copy.showProjectDetail,
        parameters: {
          type: "object",
          properties: { project_id: { type: "string" } },
          required: ["project_id"],
          additionalProperties: false,
        },
      },
    },
    {
      type: "function",
      function: {
        name: "compare_projects",
        description: copy.compareProjects,
        parameters: {
          type: "object",
          properties: {
            project_ids: {
              type: "array",
              items: { type: "string" },
              minItems: 2,
              maxItems: 3,
            },
          },
          required: ["project_ids"],
          additionalProperties: false,
        },
      },
    },
    {
      type: "function",
      function: {
        name: "show_profile",
        description: copy.showProfile,
        parameters: { type: "object", properties: {}, additionalProperties: false },
      },
    },
    {
      type: "function",
      function: {
        name: "show_contact",
        description: copy.showContact,
        parameters: { type: "object", properties: {}, additionalProperties: false },
      },
    },
    {
      type: "function",
      function: {
        name: "show_role_fit_form",
        description: copy.showRoleFit,
        parameters: { type: "object", properties: {}, additionalProperties: false },
      },
    },
    {
      type: "function",
      function: {
        name: "suggest_questions",
        description: copy.suggestQuestions,
        parameters: {
          type: "object",
          properties: {
            questions: {
              type: "array",
              items: { type: "string", maxLength: 120 },
              minItems: 2,
              maxItems: 4,
            },
          },
          required: ["questions"],
          additionalProperties: false,
        },
      },
    },
  ];
}

function projectSearch(
  query: string,
  projects: Project[],
  options: { requireMatch?: boolean } = {},
) {
  const stopWords = new Set([
    "about",
    "architecture",
    "best",
    "case",
    "build",
    "built",
    "details",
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
  suggestions: string[],
  answers: AnswerDraft[] = [],
) {
  const args = parseArguments(call);
  const errors = portfolio.copy.agent.errors;
  switch (call.name) {
    case "answer_question": {
      const parsed = AnswerDraftSchema.safeParse(args);
      if (!parsed.success || !hasRecordedSources(parsed.data, portfolio)) return { error: errors.invalidSelection };
      answers.push(parsed.data);
      return { accepted: true };
    }
    case "search_portfolio": {
      const parsed = SearchSchema.safeParse(args);
      return parsed.success
        ? { matches: projectSearch(parsed.data.query, portfolio.projects) }
        : { error: errors.invalidSearch };
    }
    case "show_projects": {
      const parsed = ProjectIdsSchema.safeParse(args);
      if (!parsed.success) return { error: errors.invalidSelection };
      intents.push({ type: "projectGrid", projectIds: parsed.data.project_ids });
      return { accepted_project_ids: parsed.data.project_ids };
    }
    case "show_project_detail": {
      const parsed = ProjectIdSchema.safeParse(args);
      if (!parsed.success) return { error: errors.invalidSelection };
      intents.push({ type: "projectDetail", projectId: parsed.data.project_id });
      return { accepted_project_id: parsed.data.project_id };
    }
    case "compare_projects": {
      const parsed = ProjectComparisonSchema.safeParse(args);
      if (!parsed.success) {
        return { error: errors.chooseTwoProjects };
      }
      intents.push({ type: "projectComparison", projectIds: parsed.data.project_ids });
      return { accepted_project_ids: parsed.data.project_ids };
    }
    case "show_profile":
      intents.push({ type: "profileSummary" });
      return { accepted: true };
    case "show_contact":
      intents.push({ type: "contactActions" });
      return { accepted: true };
    case "show_role_fit_form":
      intents.push({ type: "roleFitForm" });
      return { accepted: true };
    case "suggest_questions": {
      const parsed = SuggestedQuestionsSchema.safeParse(args);
      if (!parsed.success) return { error: errors.invalidSuggestions };
      suggestions.push(...parsed.data.questions);
      return { accepted_questions: parsed.data.questions };
    }
    default:
      return { error: errors.unknownTool };
  }
}

function projectGridFallback(
  projectIds: string[],
  portfolio: PortfolioDocument,
): ChatResponse {
  return {
    message: portfolio.copy.chat.responses.matches,
    blocks: hydratePresentation([{ type: "projectGrid", projectIds }], portfolio),
    suggestions: portfolio.copy.chat.responses.matchSuggestions,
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
    return {
      message: contactMethods.length
        ? formatCopy(contactMethods.length === 1 ? copy.responses.contactSingle : copy.responses.contactMultiple, { methods: contactMethods.join(", ") })
        : formatCopy(copy.responses.noContact, { name: ownerName }),
      blocks: hydratePresentation([{ type: "contactActions" }], portfolio),
      suggestions: copy.responses.contactSuggestions,
      source: "fallback",
    };
  }

  const assessment = parseRoleAssessment(message, copy);
  if (
    !assessment &&
    (/\b(role fit|fit for|hiring|hire|internship|candidate|recruit)\b/.test(lower) ||
      /\bassess\b.*\brole\b/.test(lower))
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
    const projectIds = [...history]
      .reverse()
      .find((entry) => (entry.presentedProjectIds?.length ?? 0) >= 2)
      ?.presentedProjectIds?.filter((id) => validIds.has(id))
      .slice(0, 3);
    if (projectIds && projectIds.length >= 2) {
      return {
        message: copy.responses.comparison,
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
    return projectGridFallback(projectIds, portfolio);
  }

  const matches = projectSearch(message, portfolio.projects);
  const projectIds = matches.length
    ? matches.map((project) => project.id)
    : portfolio.projects.filter((project) => project.featured).slice(0, 2).map((project) => project.id);
  return projectGridFallback(projectIds, portfolio);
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
    const suggestedQuestions: string[] = [];
    const answers: AnswerDraft[] = [];
    let proseDraft: AnswerDraft | undefined;
    const tools = modelTools(agentCopy.tools);
    const deadline = createResponseDeadline(this.responseBudgetMs);
    const completeWithinDeadline = (
      modelInput: Parameters<ModelAdapter["complete"]>[0],
    ) => Promise.race([
      this.model.complete({ ...modelInput, signal: deadline.signal }),
      deadline.expiredPromise,
    ]);

    try {
      for (let turn = 0; turn < 4; turn += 1) {
        const completion = await completeWithinDeadline({ messages, tools });
        messages.push({
          role: "assistant",
          content: completion.content,
          toolCalls: completion.toolCalls,
        });

        if (!completion.toolCalls.length) {
          const text = completion.content?.trim();
          const structured = AnswerDraftSchema.safeParse(parseModelJson(text));
          if (structured.success && hasRecordedSources(structured.data, portfolio)) answers.push(structured.data);
          else if (text && text.length <= 1_200 && !/^[{[]|```|source_refs|^\s*[-*#]|\*\*/m.test(text)) proseDraft = {
            message: text,
            source_refs: ["profile", ...portfolio.projects.map((project) => project.id)],
            questions: [],
          };
          break;
        }

        for (const call of completion.toolCalls) {
          const result = executeTool(call, portfolio, intents, suggestedQuestions, answers);
          messages.push({
            role: "tool",
            toolCallId: call.id,
            name: call.name,
            content: JSON.stringify(result),
          });
        }
        if (answers.length) break;
      }

      if (!answers.length && !proseDraft && !suggestedQuestions.length) {
        const suggestionTool = tools.find(
          (tool) => tool.function.name === "suggest_questions",
        );
        if (suggestionTool) {
          try {
            const completion = await completeWithinDeadline({
              messages: [
                ...messages,
                { role: "system", content: agentCopy.system.suggestionInstruction },
              ],
              tools: [suggestionTool],
              toolChoice: "auto",
            });
            for (const call of completion.toolCalls) {
              executeTool(call, portfolio, intents, suggestedQuestions);
            }
          } catch (error) {
            if (deadline.expired) throw error;
            // Static repository questions remain available if the provider fails.
          }
        }
      }

      const uniqueIntents = [...new Map(
        intents.map((intent) => [JSON.stringify(intent), intent]),
      ).values()];
      const blocks = hydratePresentation(uniqueIntents, portfolio);
      const draft = answers.at(-1) ?? proseDraft;
      const checked = await checkAnswer(draft, draft?.questions.length ? draft.questions.map((item) => item.question) : suggestedQuestions, input, portfolio, completeWithinDeadline);
      const suggestions = checked.suggestions.length ? checked.suggestions : freshQuestions(portfolio.copy.chat.responses.defaultSuggestions, input);
      if ((answers.length > 0 && !checked.message) || (proseDraft && !checked.message && !blocks.length)) return {
        message: portfolio.copy.chat.responses.unverifiedAnswer,
        blocks: [], suggestions, source: "fallback",
      };
      if (checked.message && !requestedAssessment) return { message: checked.message, blocks: blocks.slice(0, 2), suggestions, source: "openrouter" };
      if (!blocks.length) {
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
        return { ...assessmentResponse, message: checked.message ?? assessmentResponse.message };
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
