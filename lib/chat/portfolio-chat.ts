import { formatCopy } from "@/lib/portfolio/copy";
import type { PortfolioDocument } from "@/lib/portfolio/schema";
import { answerTool, parseAnswer } from "./answers";
import { ChatInputSchema, type ChatInput } from "./input";
import type { ModelAdapter, ModelMessage } from "./model";
import { hydrateProjects, type HydratedPresentation } from "./presentation";
import { incompleteRoleFitDetails } from "./role-fit-intent";

export type ChatResponse = {
  message: string;
  blocks: HydratedPresentation[];
  openProjectId: string | null;
  source: "openrouter" | "workflow";
};

export class PortfolioChatEngine {
  constructor(private readonly model: ModelAdapter) {}

  async respond(rawInput: ChatInput, portfolio: PortfolioDocument): Promise<ChatResponse> {
    const input = ChatInputSchema.parse(rawInput);
    const agent = portfolio.copy.agent;
    const incompleteRoleFit = input.history.length === 0
      ? incompleteRoleFitDetails(input.message)
      : null;
    if (incompleteRoleFit) {
      return {
        message: portfolio.copy.chat.roleFit.requestMessage,
        blocks: [{ type: "roleFitForm", ...incompleteRoleFit }],
        openProjectId: null,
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

    const completion = await this.model.complete({
      messages: [
        { role: "system", content: system },
        ...history,
        { role: "user", content: input.message },
      ],
      tools: [answerTool(agent.tools)],
      toolChoice: { type: "function", function: { name: "answer_question" } },
    });
    const draft = parseAnswer(completion);
    if (!draft) throw new Error("OpenRouter returned an invalid answer");

    const projects = draft.show_role_form ? [] : hydrateProjects(draft.card_ids, portfolio);
    return {
      message: draft.show_role_form
        ? portfolio.copy.chat.roleFit.requestMessage
        : draft.message.replace(/\s*—\s*/g, ", "),
      blocks: [
        ...(projects.length ? [{ type: "projectGrid" as const, projects }] : []),
        ...(draft.show_role_form ? [{
          type: "roleFitForm" as const,
          role: draft.role_fit?.role ?? "",
          priority: draft.role_fit?.priority ?? "",
        }] : []),
      ],
      openProjectId: projects.some(({ id }) => id === draft.open_card_id) ? draft.open_card_id : null,
      source: "openrouter",
    };
  }
}
