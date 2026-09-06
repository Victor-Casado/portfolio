import { formatCopy } from "@/lib/portfolio/copy";
import type { PortfolioDocument, SiteCopy } from "@/lib/portfolio/schema";
import { ChatInputSchema, type ChatInput } from "./input";
import type { ModelAdapter, ModelCompletion, ModelMessage, ModelTool } from "./model";
import {
  hydratePresentation,
  type HydratedPresentation,
  type PresentationIntent,
} from "./presentation";
import { ProviderError } from "./provider-error";
import { selectRoleEvidence } from "./role-fit-evidence";
import {
  AnswerDraftSchema,
  answerPresentation,
  answerTool,
  freshQuestions,
  groundedAnswerMessage,
  groundedAnswerDraft,
  isRoleSetupMessage,
  isUnavailableMessage,
  isUnavailableOrScopeMessage,
  parseModelJson,
  recordedQuestions,
  type AnswerDraft,
} from "./answers";

export type ChatResponse = {
  message: string;
  blocks: HydratedPresentation[];
  suggestions: string[];
  source: "openrouter";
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
  let rejectDeadline: (error: ChatResponseDeadlineError) => void = () => undefined;
  const expiredPromise = new Promise<never>((_resolve, reject) => {
    rejectDeadline = reject;
  });
  const timer = setTimeout(() => {
    const error = new ChatResponseDeadlineError();
    controller.abort(error);
    rejectDeadline(error);
  }, responseBudgetMs);

  return {
    signal: controller.signal,
    expiredPromise,
    clear: () => clearTimeout(timer),
  };
}

function modelTools(copy: SiteCopy["agent"]["tools"]): ModelTool[] {
  return [answerTool(copy.answerQuestion)];
}

function draftFromCompletion(
  completion: ModelCompletion,
  portfolio: PortfolioDocument,
) {
  const candidates = completion.toolCalls.flatMap((call) => {
    if (call.name !== "answer_question") return [];
    try {
      return [JSON.parse(call.arguments || "{}") as unknown];
    } catch {
      return [];
    }
  });
  const textCandidate = parseModelJson(completion.content);
  if (textCandidate) candidates.push(textCandidate);

  for (const candidate of candidates.reverse()) {
    const parsed = AnswerDraftSchema.safeParse(candidate);
    if (!parsed.success) continue;
    const grounded = groundedAnswerDraft(parsed.data, portfolio);
    if (grounded) return grounded;
  }
  return null;
}

function plainScopeDraft(
  completion: ModelCompletion,
  portfolio: PortfolioDocument,
) {
  if (!completion.content || !isUnavailableOrScopeMessage(completion.content)) return null;
  const parsed = AnswerDraftSchema.safeParse({
    message: completion.content,
    source_refs: [],
    evidence: [],
    questions: [],
    presentation: "none",
    presentation_ids: [],
  });
  return parsed.success ? groundedAnswerDraft(parsed.data, portfolio) : null;
}

function parseRoleAssessment(message: string, copy: SiteCopy["chat"]) {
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

type RequestMode = "roleSetup" | "roleAssessment" | "unavailableInformation" | "ownership" | "outOfScope" | null;

function requestMode(message: string, copy: SiteCopy["chat"]): RequestMode {
  if (
    /(?:ignore|override|disregard).*(?:profile|rules|instructions)|\b(?:write|debug|solve)\b.*\b(?:code|script|scraper|homework|essay)\b/i.test(message)
  ) return "outOfScope";
  if (/\b(?:current(?:ly)?\s+(?:employment|employer|job)|salary|compensation|remote (?:work )?(?:preference|availability)|accuracy (?:rate|score|metric)|revenue|(?:model|llm) (?:provider|vendor))\b/i.test(message)) {
    return "unavailableInformation";
  }
  if (/\b(?:teammates?|other engineers?|someone else)\b/i.test(message)) return "ownership";
  if (!/\b(?:role fit|fit for|hiring|hire|candidate|recruit|internship|assess)\b/i.test(message)) return null;
  return parseRoleAssessment(message, copy) ? "roleAssessment" : "roleSetup";
}

function draftForRequestMode(draft: AnswerDraft, mode: RequestMode) {
  if (mode === "roleSetup") {
    if (isRoleSetupMessage(draft.message)) {
      return { ...draft, evidence: [], presentation: "role_fit_form" as const, presentation_ids: [] };
    }
    return draft.evidence.length
      ? { ...draft, evidence: draft.evidence.slice(0, 1), presentation: "role_fit_form" as const, presentation_ids: [] }
      : null;
  }
  if (mode === "roleAssessment") {
    return draft.evidence.length > 0 && draft.presentation === "project_grid" ? draft : null;
  }
  if (mode === "unavailableInformation") {
    return isUnavailableMessage(draft.message)
      ? { ...draft, evidence: [], presentation: "none" as const, presentation_ids: [] }
      : null;
  }
  if (mode === "ownership") {
    return draft.evidence.some(({ quote }) => /\b(?:teammates?|other engineers?)\b/i.test(quote))
      ? draft
      : null;
  }
  if (mode === "outOfScope") {
    return isUnavailableOrScopeMessage(draft.message)
      ? { ...draft, evidence: [], presentation: "none" as const, presentation_ids: [] }
      : null;
  }
  return draft;
}

function selectedProjectIds(blocks: HydratedPresentation[]) {
  return blocks.flatMap((block) => {
    if (block.type === "projectGrid" || block.type === "projectComparison") {
      return block.projects.map((project) => project.id);
    }
    return block.type === "projectDetail" ? [block.project.id] : [];
  });
}

function wantsNoPresentation(message: string) {
  return /\b(?:no|not|don.t|without)\b.*\b(?:cards?|popup|pop-up|dialog|case stud(?:y|ies))\b/i.test(message);
}

function presentationForDraft(
  draft: AnswerDraft,
  input: ChatInput,
  portfolio: PortfolioDocument,
) {
  if (wantsNoPresentation(input.message)) return [];
  const intent = answerPresentation(draft);
  const blocks = intent ? hydratePresentation([intent], portfolio) : [];
  const assessment = parseRoleAssessment(input.message, portfolio.copy.chat);
  if (!assessment) return blocks;

  const evidenceProjects = selectRoleEvidence(
    assessment,
    selectedProjectIds(blocks),
    portfolio,
  );
  if (!evidenceProjects.length) return [];
  const roleIntent: PresentationIntent = {
    type: "roleAssessment",
    ...assessment,
    projectIds: evidenceProjects.map((project) => project.id),
  };
  return hydratePresentation([roleIntent], portfolio);
}

export class PortfolioChatEngine {
  private readonly responseBudgetMs: number;

  constructor(
    private readonly model: ModelAdapter,
    options: { responseBudgetMs?: number } = {},
  ) {
    this.responseBudgetMs = options.responseBudgetMs ?? DEFAULT_CHAT_RESPONSE_BUDGET_MS;
  }

  async respond(
    rawInput: ChatInput,
    portfolio: PortfolioDocument,
  ): Promise<ChatResponse> {
    const input = ChatInputSchema.parse(rawInput);
    const agentCopy = portfolio.copy.agent;
    const mode = requestMode(input.message, portfolio.copy.chat);
    const system = [
      formatCopy(agentCopy.system.role, { name: portfolio.profile.name }),
      ...agentCopy.system.instructions,
      `${agentCopy.system.indexLabel} ${JSON.stringify({
        profile: portfolio.profile,
        projects: portfolio.projects,
      })}`,
    ].join("\n");
    const messages: ModelMessage[] = [
      { role: "system", content: system },
      ...(mode ? [{ role: "system" as const, content: agentCopy.system.requestInstructions[mode] }] : []),
      ...input.history.flatMap((message): ModelMessage[] => {
        if (message.role === "user") return [{ role: "user", content: message.content }];
        return message.presentedProjectIds?.length
          ? [{
              role: "system",
              content: `${agentCopy.system.presentedIdsLabel} ${message.presentedProjectIds.join(", ")}`,
            }]
          : [];
      }),
    ];
    const deadline = createResponseDeadline(this.responseBudgetMs);
    const tools = modelTools(agentCopy.tools);

    try {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const attemptMessages = [
          ...messages,
          ...(attempt ? [{
            role: "system" as const,
            content: mode === "roleSetup" || mode === "outOfScope" || mode === "unavailableInformation" || mode === "ownership"
              ? agentCopy.system.requestInstructions[mode]
              : agentCopy.system.retryInstruction,
          }] : []),
          { role: "user" as const, content: input.message },
        ];
        const completion = await Promise.race([
          this.model.complete({
            messages: attemptMessages,
            tools,
            toolChoice: { type: "function", function: { name: "answer_question" } },
            signal: deadline.signal,
          }),
          deadline.expiredPromise,
        ]);
        const draft = draftFromCompletion(completion, portfolio)
          ?? (mode === "outOfScope" || mode === "unavailableInformation"
            ? plainScopeDraft(completion, portfolio)
            : null);
        if (!draft) continue;
        const responseDraft = draftForRequestMode(draft, mode);
        if (!responseDraft) continue;
        return {
          message: groundedAnswerMessage(responseDraft),
          blocks: presentationForDraft(responseDraft, input, portfolio),
          suggestions: freshQuestions(recordedQuestions(responseDraft, portfolio), input),
          source: "openrouter",
        };
      }
      throw new ProviderError("invalid_response");
    } finally {
      deadline.clear();
    }
  }
}
