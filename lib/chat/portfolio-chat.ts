import { z } from "zod";
import type { PortfolioDocument, Project } from "@/lib/portfolio/schema";
import type { ModelAdapter, ModelMessage, ModelTool, ToolCall } from "./model";
import {
  hydratePresentation,
  type HydratedPresentation,
  type PresentationIntent,
} from "./presentation";

const ChatInputSchema = z.object({
  message: z.string().trim().min(1).max(2_000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(2_000),
      }),
    )
    .max(12),
});

const ProjectIdsSchema = z.object({
  project_ids: z.array(z.string()).min(1).max(4),
});
const ProjectIdSchema = z.object({ project_id: z.string() });
const ExperienceIdsSchema = z.object({
  experience_ids: z.array(z.string()).min(1).max(4),
});
const SearchSchema = z.object({ query: z.string().min(1).max(200) });

export type ChatInput = z.infer<typeof ChatInputSchema>;
export type ChatResponse = {
  message: string;
  blocks: HydratedPresentation[];
  suggestions: string[];
  source: "openrouter" | "fallback";
};

const tools: ModelTool[] = [
  {
    type: "function",
    function: {
      name: "search_portfolio",
      description:
        "Search the published portfolio for projects relevant to the visitor's question before deciding what to present.",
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
      name: "show_experience",
      description: "Render relevant experience records.",
      parameters: {
        type: "object",
        properties: {
          experience_ids: { type: "array", items: { type: "string" }, maxItems: 4 },
        },
        required: ["experience_ids"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "show_contact",
      description: "Render trusted contact actions from the published profile.",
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
    })),
    experience: portfolio.experience.map((item) => ({
      id: item.id,
      role: item.role,
      organization: item.organization,
      summary: item.summary,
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
    .filter((term) => term.length >= 2 && !stopWords.has(term));
  const asksAboutAi = terms.some((term) =>
    ["ai", "agent", "agents", "llm", "model", "models"].includes(term),
  );
  return projects
    .map((project, index) => {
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
    .sort((left, right) => right.score - left.score || left.index - right.index)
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
      const parsed = ProjectIdsSchema.safeParse(args);
      if (!parsed.success || parsed.data.project_ids.length < 2) {
        return { error: "Choose at least two projects" };
      }
      intents.push({ type: "projectComparison", projectIds: parsed.data.project_ids });
      return { accepted_project_ids: parsed.data.project_ids };
    }
    case "show_experience": {
      const parsed = ExperienceIdsSchema.safeParse(args);
      if (!parsed.success) return { error: "Invalid experience selection" };
      intents.push({
        type: "experienceList",
        experienceIds: parsed.data.experience_ids,
      });
      return { accepted_experience_ids: parsed.data.experience_ids };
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
): ChatResponse {
  const lower = message.toLowerCase();
  if (/contact|email|linkedin|reach/.test(lower)) {
    return {
      message: `The fastest way to reach ${portfolio.profile.name} is by email or LinkedIn.`,
      blocks: hydratePresentation([{ type: "contactActions" }], portfolio),
      suggestions: ["Show me the strongest AI project", "What is Victor building?"],
      source: "fallback",
    };
  }

  const matches = projectSearch(message, portfolio.projects);
  const projectIds = matches.length
    ? matches.map((project) => project.id)
    : portfolio.projects.filter((project) => project.featured).slice(0, 2).map((project) => project.id);
  return {
    message:
      "Here is the most relevant published work. The live model is temporarily unavailable, so this result was selected directly from the portfolio database.",
    blocks: hydratePresentation([{ type: "projectGrid", projectIds }], portfolio),
    suggestions: ["Compare these projects", "How is model output evaluated?"],
    source: "fallback",
  };
}

export class PortfolioChatEngine {
  constructor(private readonly model: ModelAdapter) {}

  async respond(
    rawInput: ChatInput,
    portfolio: PortfolioDocument,
  ): Promise<ChatResponse> {
    const input = ChatInputSchema.parse(rawInput);
    const system = [
      `You are the portfolio guide for ${portfolio.profile.name}.`,
      "Answer concisely and only from the published portfolio index below.",
      "Use tools whenever a card, comparison, experience list, contact action, or role-fit form would help.",
      "Never invent project facts, record ids, links, metrics, employers, or credentials.",
      "Search first when the relevant project is not obvious.",
      `Published portfolio index: ${JSON.stringify(portfolioIndex(portfolio))}`,
    ].join("\n");
    const messages: ModelMessage[] = [
      { role: "system", content: system },
      ...input.history.map((message) => ({
        role: message.role,
        content: message.content,
      })),
      { role: "user", content: input.message },
    ];
    const intents: PresentationIntent[] = [];

    try {
      let finalMessage = "";
      for (let turn = 0; turn < 4; turn += 1) {
        const completion = await this.model.complete({ messages, tools });
        messages.push({
          role: "assistant",
          content: completion.content,
          toolCalls: completion.toolCalls,
        });

        if (!completion.toolCalls.length) {
          finalMessage = completion.content?.trim() ?? "";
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

      return {
        message:
          finalMessage || "Here is the most relevant evidence from the portfolio.",
        blocks: hydratePresentation(intents, portfolio),
        suggestions: [
          "Show me the strongest AI systems work",
          "Compare the featured projects",
          "How can I contact Victor?",
        ],
        source: "openrouter",
      };
    } catch {
      return fallbackResponse(input.message, portfolio);
    }
  }
}
