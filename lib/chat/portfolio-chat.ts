import { z } from "zod";
import type { PortfolioDocument, Project } from "@/lib/portfolio/schema";
import { ChatInputSchema, type ChatInput } from "./input";
import type { ModelAdapter, ModelMessage, ModelTool, ToolCall } from "./model";
import {
  hydratePresentation,
  type HydratedPresentation,
  type PresentationIntent,
} from "./presentation";

const ProjectIdsSchema = z.object({
  project_ids: z.array(z.string()).min(1).max(4),
});
const ProjectComparisonSchema = z.object({
  project_ids: z.array(z.string()).min(2).max(3),
});
const ProjectIdSchema = z.object({ project_id: z.string() });
const SearchSchema = z.object({ query: z.string().min(1).max(200) });

export type ChatResponse = {
  message: string;
  blocks: HydratedPresentation[];
  suggestions: string[];
  source: "openrouter" | "fallback";
};
export type ChatContentScope = "published" | "draft";

const tools: ModelTool[] = [
  {
    type: "function",
    function: {
      name: "search_portfolio",
      description:
        "Search the grounded portfolio snapshot for projects relevant to the visitor's question before deciding what to present.",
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
      description: "Render one to four relevant portfolio project cards.",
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
      description: "Render a focused case-study card for one portfolio project.",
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
      description: "Render a side-by-side comparison for two or three projects.",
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
      name: "show_contact",
      description: "Render trusted contact actions from the grounded profile.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "show_role_fit_form",
      description:
        "Render the predefined interactive role-fit form when the visitor wants to assess fit for a role.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
];

function portfolioIndex(portfolio: PortfolioDocument) {
  return {
    profile: {
      name: portfolio.profile.name,
      headline: portfolio.profile.headline,
      roleLine: portfolio.profile.roleLine,
      intro: portfolio.profile.intro,
      location: portfolio.profile.location,
      availability: portfolio.profile.availability,
    },
    projects: portfolio.projects.map((project) => ({
      id: project.id,
      title: project.title,
      kicker: project.kicker,
      summary: project.summary,
      tech: project.tech,
      outcomes: project.outcomes,
      featured: project.featured,
    })),
  };
}

function projectSearch(query: string, projects: Project[]) {
  const stopWords = new Set([
    "about",
    "best",
    "give",
    "help",
    "most",
    "overview",
    "portfolio",
    "show",
    "strongest",
    "tell",
    "that",
    "the",
    "this",
    "what",
    "work",
  ]);
  const terms = query
    .toLowerCase()
    .split(/\W+/)
    .filter((term) => (term === "ai" || term.length >= 3) && !stopWords.has(term));
  const asksAboutAi = terms.some((term) =>
    ["ai", "agent", "agents", "llm", "model", "models"].includes(term),
  );
  const ranked = projects.map((project, index) => {
      const haystack = [
        project.title,
        project.kicker,
        project.summary,
        project.solution,
        ...project.tech,
        ...project.outcomes,
      ]
        .join(" ")
        .toLowerCase();
      const topicalBoost =
        asksAboutAi &&
        /\b(ai|llm|model|ollama|evaluation|grounding|schema-constrained)\b/.test(
          haystack,
        )
          ? 4
          : 0;
      return {
        project,
        index,
        score: terms.reduce(
          (total, term) => total + (haystack.includes(term) ? 1 : 0),
          0,
        ) + topicalBoost,
      };
    })
    .sort((left, right) => right.score - left.score || Number(right.project.featured) - Number(left.project.featured) || left.index - right.index);
  const relevant = ranked.filter(({ score }) => score > 0);
  return (relevant.length ? relevant : ranked.filter(({ project }) => project.featured))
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
) {
  const args = parseArguments(call);
  switch (call.name) {
    case "search_portfolio": {
      const parsed = SearchSchema.safeParse(args);
      return parsed.success
        ? { matches: projectSearch(parsed.data.query, portfolio.projects) }
        : { error: "Invalid search query" };
    }
    case "show_projects": {
      const parsed = ProjectIdsSchema.safeParse(args);
      if (!parsed.success) return { error: "Invalid project selection" };
      intents.push({ type: "projectGrid", projectIds: parsed.data.project_ids });
      return { accepted_project_ids: parsed.data.project_ids };
    }
    case "show_project_detail": {
      const parsed = ProjectIdSchema.safeParse(args);
      if (!parsed.success) return { error: "Invalid project selection" };
      intents.push({ type: "projectDetail", projectId: parsed.data.project_id });
      return { accepted_project_id: parsed.data.project_id };
    }
    case "compare_projects": {
      const parsed = ProjectComparisonSchema.safeParse(args);
      if (!parsed.success) {
        return { error: "Choose at least two projects" };
      }
      intents.push({ type: "projectComparison", projectIds: parsed.data.project_ids });
      return { accepted_project_ids: parsed.data.project_ids };
    }
    case "show_contact":
      intents.push({ type: "contactActions" });
      return { accepted: true };
    case "show_role_fit_form":
      intents.push({ type: "roleFitForm" });
      return { accepted: true };
    default:
      return { error: "Unknown tool" };
  }
}

function fallbackResponse(
  message: string,
  portfolio: PortfolioDocument,
  history: ChatInput["history"],
  contentScope: ChatContentScope,
): ChatResponse {
  const lower = message.toLowerCase();
  const ownerName = portfolio.profile.name;
  const ownerNameLower = ownerName.toLowerCase();
  const sourceLabel = contentScope === "draft" ? "saved draft" : "published work";
  const relevantWorkLabel = contentScope === "draft" ? "work in the saved draft" : "published work";
  if (/contact|email|linkedin|reach/.test(lower)) {
    return {
      message: `The fastest way to reach ${portfolio.profile.name} is by email or LinkedIn.`,
      blocks: hydratePresentation([{ type: "contactActions" }], portfolio),
      suggestions: ["Show me the strongest AI project", `What is ${ownerName} building?`],
      source: "fallback",
    };
  }

  const isSubmittedRoleAssessment = lower.startsWith(`assess ${ownerNameLower}'s fit for `);
  if (
    !isSubmittedRoleAssessment &&
    /\b(role fit|fit for|hiring|hire|internship|candidate|recruit)\b/.test(lower)
  ) {
    return {
      message: `Choose the role and engineering priority you want to evaluate against ${ownerName}'s ${sourceLabel}.`,
      blocks: hydratePresentation([{ type: "roleFitForm" }], portfolio),
      suggestions: ["Show me the strongest AI systems work", `How can I contact ${ownerName}?`],
      source: "fallback",
    };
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
        message: `Here is a grounded comparison of the ${contentScope === "draft" ? "draft" : "published"} projects you were viewing.`,
        blocks: hydratePresentation(
          [{ type: "projectComparison", projectIds }],
          portfolio,
        ),
        suggestions: ["Tell me more about the first project", `How can I contact ${ownerName}?`],
        source: "fallback",
      };
    }
  }

  const matches = projectSearch(message, portfolio.projects);
  const projectIds = matches.length
    ? matches.map((project) => project.id)
    : portfolio.projects.filter((project) => project.featured).slice(0, 2).map((project) => project.id);
  return {
    message:
      `Here is the most relevant ${relevantWorkLabel}. The live model is temporarily unavailable, so this result was selected directly from ${contentScope === "draft" ? "the saved draft" : "the published portfolio"}.`,
    blocks: hydratePresentation([{ type: "projectGrid", projectIds }], portfolio),
    suggestions: ["Compare these projects", "How is model output evaluated?"],
    source: "fallback",
  };
}

function groundedMessage(blocks: HydratedPresentation[], contentScope: ChatContentScope, ownerName: string) {
  const sourceLabel = contentScope === "draft" ? "saved draft" : "published portfolio";
  const projectNames = blocks.flatMap((block) => {
    if (block.type === "projectGrid" || block.type === "projectComparison") {
      return block.projects.map((project) => project.title);
    }
    return block.type === "projectDetail" ? [block.project.title] : [];
  });
  if (projectNames.length) {
    return `I pulled the most relevant evidence from the ${sourceLabel}: ${[...new Set(projectNames)].join(", ")}.`;
  }
  if (blocks.some((block) => block.type === "contactActions")) {
    return `Here are ${ownerName}'s ${contentScope === "draft" ? "draft" : "published"} contact options.`;
  }
  if (blocks.some((block) => block.type === "roleFitForm")) {
    return `Choose a role and priority to assess fit against ${contentScope === "draft" ? "the saved draft" : "published work"}.`;
  }
  return `I can help you explore ${ownerName}'s ${contentScope === "draft" ? "draft" : "published"} projects and contact information.`;
}

export class PortfolioChatEngine {
  constructor(private readonly model: ModelAdapter) {}

  async respond(
    rawInput: ChatInput,
    portfolio: PortfolioDocument,
    contentScope: ChatContentScope = "published",
  ): Promise<ChatResponse> {
    const input = ChatInputSchema.parse(rawInput);
    const system = [
      `You are the portfolio guide for ${portfolio.profile.name}.`,
      `Answer concisely and only from the ${contentScope === "draft" ? "saved draft" : "published portfolio"} index below.`,
      "Prefer projects marked featured for broad or default recommendations; use relevance for specific questions.",
      "Use tools whenever a project card, comparison, contact action, or role-fit form would help.",
      "Your freeform prose is not shown to visitors. Always call at least one presentation tool that supports the answer.",
      "Never invent project facts, record ids, links, metrics, employers, or credentials.",
      "Search first when the relevant project is not obvious.",
      `${contentScope === "draft" ? "Saved draft" : "Published portfolio"} index: ${JSON.stringify(portfolioIndex(portfolio))}`,
    ].join("\n");
    const messages: ModelMessage[] = [
      { role: "system", content: system },
      ...input.history.map((message) => {
        const validIds = new Set(portfolio.projects.map((project) => project.id));
        const presented = message.presentedProjectIds?.filter((id) => validIds.has(id));
        return {
          role: message.role,
          content: presented?.length
            ? `${message.content}\n${contentScope === "draft" ? "Draft" : "Published"} project IDs shown with that response: ${presented.join(", ")}`
            : message.content,
        };
      }),
      { role: "user", content: input.message },
    ];
    const intents: PresentationIntent[] = [];

    try {
      for (let turn = 0; turn < 4; turn += 1) {
        const completion = await this.model.complete({ messages, tools });
        messages.push({
          role: "assistant",
          content: completion.content,
          toolCalls: completion.toolCalls,
        });

        if (!completion.toolCalls.length) {
          break;
        }

        for (const call of completion.toolCalls) {
          const result = executeTool(call, portfolio, intents);
          messages.push({
            role: "tool",
            toolCallId: call.id,
            name: call.name,
            content: JSON.stringify(result),
  });
}
      }

      const blocks = hydratePresentation(
        intents.length ? intents : [{ type: "profileSummary" }],
        portfolio,
      );
      return {
        message: groundedMessage(blocks, contentScope, portfolio.profile.name),
        blocks,
        suggestions: [
          "Show me the strongest AI systems work",
          "Compare the featured projects",
          `How can I contact ${portfolio.profile.name}?`,
        ],
        source: "openrouter",
      };
    } catch {
      return fallbackResponse(input.message, portfolio, input.history, contentScope);
    }
  }
}
