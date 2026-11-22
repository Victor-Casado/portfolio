import { z } from "zod/v4";
import type { A2uiMessage } from "@a2ui/web_core/v0_9";
import type { PortfolioDocument } from "@/lib/portfolio/schema";
import {
  A2UI_VERSION,
  ASSESS_ROLE_FIT_ACTION,
  MAX_PROJECT_CARDS,
  MAX_UI_COMPONENTS,
  OPEN_CASE_STUDY_ACTION,
  PORTFOLIO_CATALOG_ID,
  ROLE_FIT_PRIORITY_PATH,
  ROLE_FIT_ROLE_PATH,
  type A2uiSurfacePayload,
} from "./protocol";

/**
 * The model drafts UI as flat A2UI v0.9 components from a small portfolio
 * catalog. Everything here is treated as untrusted: each component is validated
 * on its own, unknown project IDs are dropped, the tree is cut down to what is
 * reachable from a single root, and actions and data bindings are added by the
 * server rather than by the model.
 */

const ComponentId = z.string().trim().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/);
const ShortText = (max: number) => z.string().trim().min(1).max(max).regex(/[\p{L}\p{N}]/u);

const DraftComponentSchema = z.discriminatedUnion("component", [
  z.object({ id: ComponentId, component: z.literal("Column"), children: z.array(ComponentId).max(8) }),
  z.object({ id: ComponentId, component: z.literal("Row"), children: z.array(ComponentId).max(4) }),
  z.object({ id: ComponentId, component: z.literal("Heading"), text: ShortText(80) }),
  z.object({ id: ComponentId, component: z.literal("Text"), text: ShortText(240) }),
  z.object({
    id: ComponentId,
    component: z.literal("ProjectCard"),
    projectId: z.string().trim().min(1),
    size: z.enum(["full", "compact"]).default("full"),
  }),
]);

type DraftComponent = z.infer<typeof DraftComponentSchema>;

/** JSON Schema for the `ui` tool parameter, mirroring DraftComponentSchema. */
export function draftUiJsonSchema(description: string) {
  const id = { type: "string", maxLength: 40, pattern: "^[A-Za-z0-9_-]+$" };
  const component = (name: string, properties: Record<string, unknown>) => ({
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
        component("ProjectCard", {
          projectId: { type: "string" },
          size: { type: "string", enum: ["full", "compact"] },
        }),
      ],
    },
  };
}

const cleanProse = (text: string) => text.replace(/\s*—\s*/g, ", ");

function surfaceMessages(surfaceId: string, components: Record<string, unknown>[]): A2uiMessage[] {
  return [
    { version: A2UI_VERSION, createSurface: { surfaceId, catalogId: PORTFOLIO_CATALOG_ID } },
    { version: A2UI_VERSION, updateComponents: { surfaceId, components } },
  ] as A2uiMessage[];
}

export type CompiledAnswerSurface = {
  surface: A2uiSurfacePayload | null;
  projectIds: string[];
};

export function compileAnswerSurface(
  surfaceId: string,
  rawUi: unknown[],
  portfolio: PortfolioDocument,
): CompiledAnswerSurface {
  const knownProjects = new Set(portfolio.projects.map(({ id }) => id));
  const byId = new Map<string, DraftComponent>();
  for (const raw of rawUi.slice(0, MAX_UI_COMPONENTS * 2)) {
    const parsed = DraftComponentSchema.safeParse(raw);
    if (!parsed.success || byId.has(parsed.data.id)) continue;
    if (parsed.data.component === "ProjectCard" && !knownProjects.has(parsed.data.projectId)) continue;
    byId.set(parsed.data.id, parsed.data);
  }
  if (byId.size === 0) return { surface: null, projectIds: [] };

  // Pick a root: the model's "root" container, or a Column wrapping every
  // component that no container references.
  const referenced = new Set(
    [...byId.values()].flatMap((component) => "children" in component ? component.children : []),
  );
  let root = byId.get("root");
  if (root && root.component !== "Column" && root.component !== "Row") {
    byId.delete("root");
    byId.set("root-item", { ...root, id: "root-item" });
    root = undefined;
  }
  if (!root) {
    root = {
      id: "root",
      component: "Column",
      children: [...byId.keys()].filter((id) => !referenced.has(id)),
    };
    byId.set("root", root);
  }

  // Walk from the root so cycles, orphans and repeated references disappear,
  // and cap the number of rendered components and project cards.
  const output: Record<string, unknown>[] = [];
  const visited = new Set<string>();
  const projectIds: string[] = [];
  const visit = (id: string): boolean => {
    const component = byId.get(id);
    if (!component || visited.has(id) || visited.size >= MAX_UI_COMPONENTS) return false;
    if (component.component === "ProjectCard") {
      if (projectIds.length >= MAX_PROJECT_CARDS || projectIds.includes(component.projectId)) return false;
      projectIds.push(component.projectId);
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
        output.push({
          id,
          component: "ProjectCard",
          projectId: component.projectId,
          size: component.size,
          action: { event: { name: OPEN_CASE_STUDY_ACTION, context: { projectId: component.projectId } } },
        });
        return true;
    }
  };
  visit(root.id);

  if (projectIds.length === 0) return { surface: null, projectIds: [] };
  return { surface: { surfaceId, messages: surfaceMessages(surfaceId, output) }, projectIds };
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
