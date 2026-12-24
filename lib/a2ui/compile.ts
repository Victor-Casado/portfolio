import { z } from "zod/v4";
import type { A2uiMessage } from "@a2ui/web_core/v0_9";
import type { Experience, PortfolioDocument } from "@/lib/portfolio/schema";
import {
  A2UI_VERSION,
  MAX_TIMELINE_ROWS,
  ASSESS_ROLE_FIT_ACTION,
  MAX_CARDS,
  MAX_UI_COMPONENTS,
  CONTACT_CARD_ID,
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
  z.object({ id: ComponentId, component: z.literal("Timeline"), experienceIds: z.array(z.string().trim()).max(8) }),
  // Older drafts may still ask for single experience cards; they are merged into one Timeline.
  z.object({ id: ComponentId, component: z.literal("ExperienceCard"), experienceId: z.string().trim(), size: CardSize.optional() }),
  z.object({ id: ComponentId, component: z.literal("ProfileCard") }),
  z.object({ id: ComponentId, component: z.literal("SkillsCard") }),
  z.object({ id: ComponentId, component: z.literal("ContactCard") }),
]);

type DraftComponent = z.infer<typeof DraftComponentSchema>;
const CARD_COMPONENTS = ["ProjectCard", "ProfileCard", "SkillsCard", "ContactCard"];
type CardComponent = Extract<DraftComponent, { component: "ProjectCard" | "ProfileCard" | "SkillsCard" | "ContactCard" }>;
type Normalized = Exclude<DraftComponent, { component: "ExperienceCard" }>;

const isCard = (component: Normalized): component is CardComponent => CARD_COMPONENTS.includes(component.component);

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
        component("Timeline", { experienceIds: { type: "array", items: { type: "string" }, maxItems: 6 } }),
        component("ProfileCard"),
        component("SkillsCard"),
        component("ContactCard"),
      ],
    },
  };
}

const cleanProse = (text: string) => text.replace(/\s*—\s*/g, ", ");

/** The stable evidence ID a card stands for, used for history and dedupe. */
function cardEvidenceId(card: CardComponent) {
  switch (card.component) {
    case "ProjectCard": return card.projectId;
    case "ProfileCard": return PROFILE_CARD_ID;
    case "SkillsCard": return SKILLS_CARD_ID;
    case "ContactCard": return CONTACT_CARD_ID;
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
  const items: DraftComponent[] = [];
  const experienceIds = evidenceIds.filter((id) => experience.has(id));
  for (const id of evidenceIds) {
    const itemId = `item-${items.length + 1}`;
    if (projects.has(id)) items.push({ id: itemId, component: "ProjectCard", projectId: id, size: "full" });
    else if (id === experienceIds[0]) items.push({ id: itemId, component: "Timeline", experienceIds });
    else if (id === PROFILE_CARD_ID) items.push({ id: itemId, component: "ProfileCard" });
    else if (id === SKILLS_CARD_ID) items.push({ id: itemId, component: "SkillsCard" });
    else if (id === CONTACT_CARD_ID) items.push({ id: itemId, component: "ContactCard" });
  }
  if (items.length === 0) return [];
  return [{ id: "root", component: "Column", children: items.map(({ id }) => id) }, ...items];
}

/**
 * Merges experience references into a single Timeline at the position of the
 * first one, so roles read as one chronological list instead of cards that
 * repeat the answer.
 */
function mergeExperience(components: Map<string, DraftComponent>, experience: ReadonlyMap<string, Experience>) {
  const ids: string[] = [];
  let timelineId: string | null = null;
  for (const component of components.values()) {
    if (component.component !== "Timeline" && component.component !== "ExperienceCard") continue;
    const refs = component.component === "Timeline" ? component.experienceIds : [component.experienceId];
    for (const id of refs) if (experience.has(id) && !ids.includes(id)) ids.push(id);
    if (timelineId === null) timelineId = component.id;
    else components.delete(component.id);
  }
  if (timelineId === null) return;
  if (ids.length === 0) components.delete(timelineId);
  else {
    const sorted = chronological(ids.map((id) => experience.get(id)!)).map(({ id }) => id);
    components.set(timelineId, { id: timelineId, component: "Timeline", experienceIds: sorted.slice(0, MAX_TIMELINE_ROWS) });
  }
}

/**
 * Newest first: ongoing entries (ending "present" or in the future) lead,
 * then by end date, then by start date.
 */
export function chronological(entries: Experience[], today = new Date()) {
  const now = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const ongoing = (entry: Experience) => entry.end === "present" || entry.end >= now;
  return [...entries].sort((a, b) => {
    if (ongoing(a) !== ongoing(b)) return ongoing(a) ? -1 : 1;
    if (!ongoing(a) && a.end !== b.end) return b.end.localeCompare(a.end);
    return b.start.localeCompare(a.start);
  });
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

/** Role-fit answers always end with the contact card, after at most three others. */
export function compileRoleFitAnswer(surfaceId: string, evidenceIds: string[], portfolio: PortfolioDocument): CompiledAnswerSurface {
  const ids = [...new Set(evidenceIds)].filter((id) => id !== CONTACT_CARD_ID);
  const [, ...cards] = defaultLayout(ids, portfolio);
  // Later profile and skills cards would be tidied away, so they don't get to use up a place.
  const kept = cards.filter(({ component }, index) => index === 0 || (component !== "ProfileCard" && component !== "SkillsCard"));
  return compileLayout(surfaceId, [...kept.slice(0, MAX_CARDS - 1), { id: "contact", component: "ContactCard" }], portfolio);
}

function compileLayout(surfaceId: string, rawUi: unknown[], portfolio: PortfolioDocument): CompiledAnswerSurface {
  const projects = new Map(portfolio.projects.map((project) => [project.id, project]));
  const experience = new Map(portfolio.experience.map((entry) => [entry.id, entry]));
  const draft = new Map<string, DraftComponent>();
  for (const raw of rawUi.slice(0, MAX_UI_COMPONENTS * 2)) {
    const parsed = DraftComponentSchema.safeParse(raw);
    if (!parsed.success || draft.has(parsed.data.id)) continue;
    const component = parsed.data;
    if (component.component === "ProjectCard" && !projects.has(component.projectId)) continue;
    draft.set(component.id, component);
  }
  mergeExperience(draft, experience);
  const byId = draft as Map<string, Normalized>;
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
  let items = 0;
  const visit = (id: string): boolean => {
    const component = byId.get(id);
    if (!component || visited.has(id) || visited.size >= MAX_UI_COMPONENTS) return false;
    if (isCard(component) || component.component === "Timeline") {
      if (items >= MAX_CARDS) return false;
      if (isCard(component)) {
        const evidenceId = cardEvidenceId(component);
        if (cardIds.includes(evidenceId)) return false;
        cardIds.push(evidenceId);
      } else {
        cardIds.push(...component.experienceIds);
      }
      items += 1;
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
      case "Timeline":
        output.push({
          id,
          component: "Timeline",
          entries: component.experienceIds.map((experienceId) => ({
            experienceId,
            related: experience.get(experienceId)!.projectIds
              .filter((projectId) => projects.has(projectId))
              .map((projectId) => ({ projectId, action: openCaseStudy(projectId) })),
          })),
        });
        return true;
      case "ProfileCard":
      case "SkillsCard":
      case "ContactCard":
        output.push({ id, component: component.component });
        return true;
    }
  };
  visit(root.id);

  if (items === 0) return EMPTY;
  tidy(output, portfolio);
  // Evidence IDs in render order, after tidying.
  const rendered = output.flatMap((component): string[] => {
    switch (component.component) {
      case "ProjectCard": return [component.projectId as string];
      case "Timeline": return (component.entries as { experienceId: string }[]).map(({ experienceId }) => experienceId);
      case "ProfileCard": return [PROFILE_CARD_ID];
      case "SkillsCard": return [SKILLS_CARD_ID];
      case "ContactCard": return [CONTACT_CARD_ID];
      default: return [];
    }
  });
  return {
    surface: { surfaceId, messages: surfaceMessages(surfaceId, output) },
    cardIds: rendered,
    projectIds: rendered.filter((id) => projects.has(id)),
  };
}

/**
 * Layout clean-up after the walk:
 * - profile and skills cards only lead an answer; trailing ones are filler,
 *   while a contact card may close one;
 * - headings and captions need at least two items to organize, and a heading
 *   that repeats a card's title is dropped.
 */
function tidy(output: Record<string, unknown>[], portfolio: PortfolioDocument) {
  const items = output.filter(({ component }) => [...CARD_COMPONENTS, "Timeline"].includes(component as string));
  const removed = new Set<string>();
  items.forEach((item, index) => {
    if (index > 0 && (item.component === "ProfileCard" || item.component === "SkillsCard")) removed.add(item.id as string);
  });
  const remaining = items.length - removed.size;
  const titles = new Set(portfolio.projects.map(({ title }) => title.toLowerCase()));
  for (const component of output) {
    if (component.component !== "Heading" && component.component !== "Text") continue;
    if (remaining < 2 || titles.has(String(component.text).toLowerCase())) removed.add(component.id as string);
  }
  if (!removed.size) return;
  for (let index = output.length - 1; index >= 0; index -= 1) {
    const component = output[index];
    if (removed.has(component.id as string)) output.splice(index, 1);
    else if (Array.isArray(component.children)) component.children = component.children.filter((child: string) => !removed.has(child));
  }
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
