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
  hasRecordedSources,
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
    if (parsed.success && hasRecordedSources(parsed.data, portfolio)) {
      return parsed.data;
    }
  }
  return null;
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
      ...input.history.map((message) => ({
        role: message.role,
        content: message.presentedProjectIds?.length
          ? `${message.content}\n${agentCopy.system.presentedIdsLabel} ${message.presentedProjectIds.join(", ")}`
          : message.content,
      } as ModelMessage)),
      { role: "user", content: input.message },
    ];
    const deadline = createResponseDeadline(this.responseBudgetMs);
    const tools = modelTools(agentCopy.tools);

    try {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const attemptMessages = attempt === 0
          ? messages
          : [...messages, { role: "system" as const, content: agentCopy.system.retryInstruction }];
        const completion = await Promise.race([
          this.model.complete({
            messages: attemptMessages,
            tools,
            toolChoice: "auto",
            signal: deadline.signal,
          }),
          deadline.expiredPromise,
        ]);
        const draft = draftFromCompletion(completion, portfolio);
        if (!draft) continue;
        return {
          message: groundedAnswerMessage(draft),
          blocks: presentationForDraft(draft, input, portfolio),
          suggestions: freshQuestions(recordedQuestions(draft, portfolio), input),
          source: "openrouter",
        };
      }
      throw new ProviderError("invalid_response");
    } finally {
      deadline.clear();
    }
  }
}
