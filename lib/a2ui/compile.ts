import { z } from "zod/v4";
import type { A2uiMessage } from "@a2ui/web_core/v0_9";
import type { PortfolioDocument } from "@/lib/portfolio/schema";
import {
  A2UI_VERSION,
  ASSESS_ROLE_FIT_ACTION,
  MAX_CARDS,
  MAX_UI_COMPONENTS,
  OPEN_CASE_STUDY_ACTION,
  PORTFOLIO_CATALOG_ID,
  PROFILE_CARD_ID,
  ROLE_FIT_PRIORITY_PATH,
  ROLE_FIT_ROLE_PATH,
  SKILLS_CARD_ID,
  type A2uiSurfacePayload,
} from "./protocol";

/**
 * The model drafts UI as flat A2UI v0.9 components from a small portfolio
 * catalog, and separately lists the IDs of the evidence behind its answer.
 * Everything here is treated as untrusted: each component is validated on its
 * own, unknown IDs are dropped, the tree is cut down to what is reachable from
 * a single root, and actions are added by the server rather than by the model.
 * When the model gives evidence IDs but no usable layout, the server lays the
 * cards out itself.
 */

const ComponentId = z.string().trim().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/);
const ShortText = (max: number) => z.string().trim().min(1).max(max).regex(/[\p{L}\p{N}]/u);
const CardSize = z.enum(["full", "compact"]).catch("full");

const DraftComponentSchema = z.discriminatedUnion("component", [
  z.object({ id: ComponentId, component: z.literal("Column"), children: z.array(ComponentId).max(8) }),
  z.object({ id: ComponentId, component: z.literal("Row"), children: z.array(ComponentId).max(4) }),
  z.object({ id: ComponentId, component: z.literal("Heading"), text: ShortText(80) }),
  z.object({ id: ComponentId, component: z.literal("Text"), text: ShortText(240) }),
  z.object({ id: ComponentId, component: z.literal("ProjectCard"), projectId: z.string().trim(), size: CardSize }),
  z.object({ id: ComponentId, component: z.literal("ExperienceCard"), experienceId: z.string().trim(), size: CardSize }),
  z.object({ id: ComponentId, component: z.literal("ProfileCard") }),
  z.object({ id: ComponentId, component: z.literal("SkillsCard") }),
]);

type DraftComponent = z.infer<typeof DraftComponentSchema>;
type CardComponent = Extract<DraftComponent, { component: "ProjectCard" | "ExperienceCard" | "ProfileCard" | "SkillsCard" }>;

const isCard = (component: DraftComponent): component is CardComponent => component.component.endsWith("Card");

/** JSON Schema for the `ui` tool parameter, mirroring DraftComponentSchema. */
export function draftUiJsonSchema(description: string) {
  const id = { type: "string", maxLength: 40, pattern: "^[A-Za-z0-9_-]+$" };
  const size = { type: "string", enum: ["full", "compact"] };
  const component = (name: string, properties: Record<string, unknown> = {}) => ({
    type: "object",
    additionalProperties: false,
    properties: { id, component: { type: "string", const: name }, ...properties },
    required: ["id", "component", ...Object.keys(properties)],
  });
  return {
    type: "array",
    description,
    maxItems: MAX_UI_COMPONENTS,
    items: {
      anyOf: [
        component("Column", { children: { type: "array", items: id, maxItems: 8 } }),
        component("Row", { children: { type: "array", items: id, maxItems: 4 } }),
        component("Heading", { text: { type: "string", maxLength: 80 } }),
        component("Text", { text: { type: "string", maxLength: 240 } }),
        component("ProjectCard", { projectId: { type: "string" }, size }),
        component("ExperienceCard", { experienceId: { type: "string" }, size }),
        component("ProfileCard"),
        component("SkillsCard"),
      ],
    },
  };
}

const cleanProse = (text: string) => text.replace(/\s*—\s*/g, ", ");

/** The stable evidence ID a card stands for, used for history and dedupe. */
function cardEvidenceId(card: CardComponent) {
  switch (card.component) {
    case "ProjectCard": return card.projectId;
    case "ExperienceCard": return card.experienceId;
    case "ProfileCard": return PROFILE_CARD_ID;
    case "SkillsCard": return SKILLS_CARD_ID;
  }
}

function openCaseStudy(projectId: string) {
  return { event: { name: OPEN_CASE_STUDY_ACTION, context: { projectId } } };
}

function surfaceMessages(surfaceId: string, components: Record<string, unknown>[]): A2uiMessage[] {
  return [
    { version: A2UI_VERSION, createSurface: { surfaceId, catalogId: PORTFOLIO_CATALOG_ID } },
    { version: A2UI_VERSION, updateComponents: { surfaceId, components } },
  ] as A2uiMessage[];
}

export type CompiledAnswerSurface = {
  surface: A2uiSurfacePayload | null;
  /** Evidence IDs of the rendered cards, in order. */
  cardIds: string[];
  /** Project IDs among them, for opening case studies. */
  projectIds: string[];
};

const EMPTY: CompiledAnswerSurface = { surface: null, cardIds: [], projectIds: [] };

/** Turns evidence IDs into card components when the model gave no layout. */
function defaultLayout(evidenceIds: string[], portfolio: PortfolioDocument): DraftComponent[] {
  const projects = new Set(portfolio.projects.map(({ id }) => id));
  const experience = new Set(portfolio.experience.map(({ id }) => id));
  const cards: DraftComponent[] = [];
  for (const id of evidenceIds) {
    const cardId = `card-${cards.length + 1}`;
    if (projects.has(id)) cards.push({ id: cardId, component: "ProjectCard", projectId: id, size: "full" });
    else if (experience.has(id)) cards.push({ id: cardId, component: "ExperienceCard", experienceId: id, size: "full" });
    else if (id === PROFILE_CARD_ID) cards.push({ id: cardId, component: "ProfileCard" });
    else if (id === SKILLS_CARD_ID) cards.push({ id: cardId, component: "SkillsCard" });
  }
  if (cards.length === 0) return [];
  return [{ id: "root", component: "Column", children: cards.map(({ id }) => id) }, ...cards];
}

export function compileAnswerSurface(
  surfaceId: string,
  rawUi: unknown[],
  evidenceIds: string[],
  portfolio: PortfolioDocument,
): CompiledAnswerSurface {
  const fromModel = compileLayout(surfaceId, rawUi, portfolio);
  if (fromModel.surface) return fromModel;
  return compileLayout(surfaceId, defaultLayout([...new Set(evidenceIds)], portfolio), portfolio);
}

function compileLayout(surfaceId: string, rawUi: unknown[], portfolio: PortfolioDocument): CompiledAnswerSurface {
  const projects = new Map(portfolio.projects.map((project) => [project.id, project]));
  const experience = new Map(portfolio.experience.map((entry) => [entry.id, entry]));
  const byId = new Map<string, DraftComponent>();
  for (const raw of rawUi.slice(0, MAX_UI_COMPONENTS * 2)) {
    const parsed = DraftComponentSchema.safeParse(raw);
    if (!parsed.success || byId.has(parsed.data.id)) continue;
    const component = parsed.data;
    if (component.component === "ProjectCard" && !projects.has(component.projectId)) continue;
    if (component.component === "ExperienceCard" && !experience.has(component.experienceId)) continue;
    byId.set(component.id, component);
  }
  if (byId.size === 0) return EMPTY;

  // Pick a root: the model's "root" container, or a Column wrapping every
  // component that no container references.
  let root = byId.get("root");
  if (root && root.component !== "Column" && root.component !== "Row") {
    byId.delete("root");
    byId.set("root-item", { ...root, id: "root-item" });
    root = undefined;
  }
  if (!root) {
    const referenced = new Set(
      [...byId.values()].flatMap((component) => "children" in component ? component.children : []),
    );
    root = { id: "root", component: "Column", children: [...byId.keys()].filter((id) => !referenced.has(id)) };
    byId.set("root", root);
  }

  // Walk from the root so cycles, orphans and repeated references disappear,
  // and cap the number of rendered components and cards.
  const output: Record<string, unknown>[] = [];
  const visited = new Set<string>();
  const cardIds: string[] = [];
  const visit = (id: string): boolean => {
    const component = byId.get(id);
    if (!component || visited.has(id) || visited.size >= MAX_UI_COMPONENTS) return false;
    if (isCard(component)) {
      const evidenceId = cardEvidenceId(component);
      if (cardIds.length >= MAX_CARDS || cardIds.includes(evidenceId)) return false;
      cardIds.push(evidenceId);
    }
    visited.add(id);
    switch (component.component) {
      case "Column":
      case "Row": {
        const entry: Record<string, unknown> = { id, component: component.component, children: [] };
        output.push(entry);
        entry.children = component.children.filter(visit);
        return true;
      }
      case "Heading":
      case "Text":
        output.push({ id, component: component.component, text: cleanProse(component.text) });
        return true;
      case "ProjectCard":
        output.push({ ...component, action: openCaseStudy(component.projectId) });
        return true;
      case "ExperienceCard":
        output.push({
          ...component,
          related: experience.get(component.experienceId)!.projectIds
            .filter((projectId) => projects.has(projectId))
            .map((projectId) => ({ projectId, action: openCaseStudy(projectId) })),
        });
        return true;
      case "ProfileCard":
      case "SkillsCard":
        output.push({ id, component: component.component });
        return true;
    }
  };
  visit(root.id);

  if (cardIds.length === 0) return EMPTY;
  return {
    surface: { surfaceId, messages: surfaceMessages(surfaceId, output) },
    cardIds,
    projectIds: cardIds.filter((id) => projects.has(id)),
  };
}

export function compileRoleFitSurface(surfaceId: string, role: string, priority: string): A2uiSurfacePayload {
  const messages = surfaceMessages(surfaceId, [{
    id: "root",
    component: "RoleFitForm",
    role: { path: ROLE_FIT_ROLE_PATH },
    priority: { path: ROLE_FIT_PRIORITY_PATH },
    action: {
      event: {
        name: ASSESS_ROLE_FIT_ACTION,
        context: { role: { path: ROLE_FIT_ROLE_PATH }, priority: { path: ROLE_FIT_PRIORITY_PATH } },
      },
    },
  }]);
  messages.push({
    version: A2UI_VERSION,
    updateDataModel: { surfaceId, path: "/roleFit", value: { role, priority } },
  } as A2uiMessage);
  return { surfaceId, messages };
}
