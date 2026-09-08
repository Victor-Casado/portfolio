import { formatCopy } from "@/lib/portfolio/copy";
import type { PortfolioDocument } from "@/lib/portfolio/schema";
import { answerTool, parseAnswer } from "./answers";
import { ChatInputSchema, type ChatInput } from "./input";
import type { ModelAdapter, ModelMessage } from "./model";
import { hydrateProjects, type HydratedPresentation } from "./presentation";
import { ProviderError } from "./provider-error";

export type ChatResponse = {
  message: string;
  blocks: HydratedPresentation[];
  suggestions: string[];
  source: "openrouter";
};

function freshQuestions(questions: string[], input: ChatInput) {
  const seen = new Set([input.message, ...input.history.map(({ content }) => content)]
    .map((value) => value.toLowerCase().replace(/\W/g, "")));
  return questions.filter((question) => {
    const key = question.toLowerCase().replace(/\W/g, "");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export class PortfolioChatEngine {
  constructor(private readonly model: ModelAdapter) {}

  async respond(rawInput: ChatInput, portfolio: PortfolioDocument): Promise<ChatResponse> {
    const input = ChatInputSchema.parse(rawInput);
    const agent = portfolio.copy.agent;
    const system = [
      formatCopy(agent.system.role, { name: portfolio.profile.name }),
      ...agent.system.instructions,
      `${agent.system.indexLabel} ${JSON.stringify({
        profile: portfolio.profile,
        projects: portfolio.projects,
        roleOptions: portfolio.copy.chat.roleFit.roles,
        priorityOptions: portfolio.copy.chat.roleFit.priorities,
      })}`,
    ].join("\n");
    const history = input.history.flatMap((message): ModelMessage[] => {
      if (message.role === "user") return [{ role: "user" as const, content: message.content }];
      return message.presentedProjectIds?.length
        ? [{ role: "system" as const, content: `${agent.system.presentedIdsLabel} ${message.presentedProjectIds.join(", ")}` }]
        : [];
    });

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const completion = await this.model.complete({
        messages: [
          { role: "system", content: system },
          ...history,
          ...(attempt ? [{ role: "system" as const, content: "Return the answer_question structure now." }] : []),
          { role: "user", content: input.message },
        ],
        tools: [answerTool(agent.tools.answerQuestion)],
        toolChoice: "auto",
      });
      const draft = parseAnswer(completion);
      if (!draft) continue;

      const projects = hydrateProjects(draft.card_ids, portfolio);
      return {
        message: draft.message,
        blocks: [
          ...(projects.length ? [{ type: "projectGrid" as const, projects }] : []),
          ...(draft.show_role_form ? [{ type: "roleFitForm" as const }] : []),
        ],
        suggestions: freshQuestions(draft.questions, input),
        source: "openrouter",
      };
    }
    throw new ProviderError("invalid_response");
  }
}
