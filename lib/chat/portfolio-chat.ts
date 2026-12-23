import { formatCopy } from "@/lib/portfolio/copy";
import type { PortfolioDocument } from "@/lib/portfolio/schema";
import { answerTool, parseAnswer } from "./answers";
import { ChatInputSchema, type ChatInput } from "./input";
import type { ModelAdapter, ModelMessage } from "./model";
import { compileAnswerSurface, compileRoleFitSurface } from "@/lib/a2ui/compile";
import { CONTACT_CARD_ID, type A2uiSurfacePayload } from "@/lib/a2ui/protocol";
import { incompleteRoleFitDetails } from "./role-fit-intent";

export type ChatResponse = {
  message: string;
  /** A2UI v0.9 messages for this answer's surface, or null for prose only. */
  surface: A2uiSurfacePayload | null;
  /** Evidence IDs of the cards rendered on the surface, in order. */
  cardIds: string[];
  hasRoleForm: boolean;
  openProjectId: string | null;
  /** Questions the visitor can send next with one tap. */
  followUps: string[];
  source: "openrouter" | "workflow";
};

export class PortfolioChatEngine {
  constructor(private readonly model: ModelAdapter) {}

  async respond(rawInput: ChatInput, portfolio: PortfolioDocument): Promise<ChatResponse> {
    const input = ChatInputSchema.parse(rawInput);
    const surfaceId = `answer-${crypto.randomUUID()}`;
    const agent = portfolio.copy.agent;
    const incompleteRoleFit = input.history.length === 0
      ? incompleteRoleFitDetails(input.message)
      : null;
    if (incompleteRoleFit) {
      return {
        message: portfolio.copy.chat.roleFit.requestMessage,
        surface: compileRoleFitSurface(surfaceId, incompleteRoleFit.role, incompleteRoleFit.priority),
        cardIds: [],
        hasRoleForm: true,
        openProjectId: null,
        followUps: [],
        source: "workflow",
      };
    }

    const system = [
      formatCopy(agent.system.role, { name: portfolio.profile.name }),
      `${agent.system.indexLabel} ${JSON.stringify({
        profile: portfolio.profile,
        projects: portfolio.projects.map((project) => ({
          id: project.id,
          title: project.title,
          kicker: project.kicker,
          summary: project.summary,
          problem: project.problem,
          solution: project.solution,
          architecture: project.architecture,
          outcomes: project.outcomes,
          tech: project.tech,
          ...(project.year ? { year: project.year } : {}),
          ...(project.repoUrl ? { repoUrl: project.repoUrl } : {}),
          ...(project.liveUrl ? { liveUrl: project.liveUrl } : {}),
        })),
        experience: portfolio.experience.map(({ projectIds, ...entry }) => ({
          ...entry,
          ...(projectIds.length ? { projectIds } : {}),
        })),
      })}`,
      ...agent.system.instructions,
    ].join("\n");
    const history = input.history.flatMap((message): ModelMessage[] => {
      if (message.role === "user") return [{ role: "user" as const, content: message.content }];
      return [
        { role: "assistant" as const, content: message.content },
        ...(message.presentedProjectIds?.length
          ? [{ role: "system" as const, content: `${agent.system.presentedIdsLabel} ${message.presentedProjectIds.join(", ")}` }]
          : []),
      ];
    });

    const request = () => this.model.complete({
      messages: [
        { role: "system", content: system },
        ...history,
        // A short reminder right before the question keeps answers brief when cards are shown.
        { role: "system", content: agent.system.lengthReminder },
        { role: "user", content: input.message },
      ],
      tools: [answerTool(agent.tools)],
      toolChoice: { type: "function", function: { name: "answer_question" } },
    });
    // A failed call or an incomplete tool call is retried once before giving up.
    const draft = await request().then(parseAnswer).catch((error: unknown) => {
      console.warn("[chat.first_failure]", error instanceof Error ? { message: error.message, cause: error.cause } : error);
      return null;
    }) ?? parseAnswer(await request());
    if (!draft) throw new Error("OpenRouter returned an invalid answer");

    if (draft.show_role_form) {
      return {
        message: portfolio.copy.chat.roleFit.requestMessage,
        surface: compileRoleFitSurface(surfaceId, draft.role_fit?.role ?? "", draft.role_fit?.priority ?? ""),
        cardIds: [],
        hasRoleForm: true,
        openProjectId: null,
        followUps: [],
        source: "openrouter",
      };
    }
    // Role-fit checks always end with the contact card, whatever the model lays out.
    const [ui, evidenceIds] = input.roleFit
      ? [[], [...draft.evidence_ids.filter((id) => id !== CONTACT_CARD_ID), CONTACT_CARD_ID]]
      : [draft.ui, draft.evidence_ids];
    const { surface, cardIds, projectIds } = compileAnswerSurface(surfaceId, ui, evidenceIds, portfolio);
    return {
      message: draft.message.replace(/\s*—\s*/g, ", "),
      surface,
      cardIds,
      hasRoleForm: false,
      openProjectId: draft.open_card_id && projectIds.includes(draft.open_card_id) ? draft.open_card_id : null,
      followUps: draft.follow_ups,
      source: "openrouter",
    };
  }
}
