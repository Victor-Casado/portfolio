import type { PortfolioDocument, Project } from "@/lib/portfolio/schema";
import { selectRoleEvidence } from "./role-fit-evidence";

export type PresentationIntent =
  | { type: "projectGrid"; projectIds: string[] }
  | { type: "projectDetail"; projectId: string }
  | { type: "profileSummary" }
  | { type: "contactActions" }
  | { type: "roleFitForm" }
  | { type: "roleAssessment"; role: string; priority: string; projectIds: string[] }
  | { type: "projectComparison"; projectIds: string[] };

export type HydratedPresentation =
  | { type: "projectGrid"; projects: Project[] }
  | { type: "projectDetail"; project: Project }
  | { type: "profileSummary"; profile: PortfolioDocument["profile"] }
  | { type: "contactActions"; profile: PortfolioDocument["profile"] }
  | { type: "roleFitForm" }
  | { type: "roleAssessment"; role: string; priority: string; projects: Project[] }
  | { type: "projectComparison"; projects: Project[] };

const unique = <T extends { id: string }>(items: T[]) =>
  Array.from(new Map(items.map((item) => [item.id, item])).values());

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function restoreProjects(value: unknown, portfolio: PortfolioDocument) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!isRecord(item) || typeof item.id !== "string") return [];
    const project = portfolio.projects.find((candidate) => candidate.id === item.id);
    return project ? [project] : [];
  });
}

export function restorePresentationBlock(
  value: unknown,
  portfolio: PortfolioDocument,
): HydratedPresentation | null {
  if (!isRecord(value) || typeof value.type !== "string") return null;
  switch (value.type) {
    case "projectGrid": {
      const projects = restoreProjects(value.projects, portfolio);
      return projects.length ? { type: "projectGrid", projects } : null;
    }
    case "projectComparison": {
      const projects = restoreProjects(value.projects, portfolio);
      return projects.length > 1 ? { type: "projectComparison", projects } : null;
    }
    case "projectDetail": {
      if (!isRecord(value.project) || typeof value.project.id !== "string") return null;
      const projectId = value.project.id;
      const project = portfolio.projects.find((candidate) => candidate.id === projectId);
      return project ? { type: "projectDetail", project } : null;
    }
    case "profileSummary":
      return { type: "profileSummary", profile: portfolio.profile };
    case "contactActions":
      return { type: "contactActions", profile: portfolio.profile };
    case "roleFitForm":
      return { type: "roleFitForm" };
    case "roleAssessment": {
      if (typeof value.role !== "string" || typeof value.priority !== "string") return null;
      const projects = selectRoleEvidence(
        { role: value.role, priority: value.priority },
        restoreProjects(value.projects, portfolio).map((project) => project.id),
        portfolio,
      );
      return projects.length ? { type: "roleAssessment", role: value.role, priority: value.priority, projects } : null;
    }
    default:
      return null;
  }
}

export function presentedProjectIds(blocks: HydratedPresentation[] | undefined) {
  return (blocks ?? []).flatMap((block) => {
    if (block.type === "projectGrid" || block.type === "projectComparison" || block.type === "roleAssessment") {
      return block.projects.map((project) => project.id);
    }
    return block.type === "projectDetail" ? [block.project.id] : [];
  }).slice(0, 4);
}

export function hydratePresentation(
  intents: PresentationIntent[],
  portfolio: PortfolioDocument,
): HydratedPresentation[] {
  return intents.flatMap<HydratedPresentation>((intent) => {
    switch (intent.type) {
      case "projectGrid": {
        const projects = unique(
          intent.projectIds
            .map((id) => portfolio.projects.find((project) => project.id === id))
            .filter((project): project is Project => Boolean(project)),
        );
        return projects.length ? [{ type: "projectGrid", projects }] : [];
      }
      case "projectDetail": {
        const project = portfolio.projects.find(
          (candidate) => candidate.id === intent.projectId,
        );
        return project ? [{ type: "projectDetail", project }] : [];
      }
      case "profileSummary":
        return [{ type: "profileSummary", profile: portfolio.profile }];
      case "contactActions":
        return [{ type: "contactActions", profile: portfolio.profile }];
      case "roleFitForm":
        return [{ type: "roleFitForm" }];
      case "roleAssessment": {
        const projects = selectRoleEvidence(
          { role: intent.role, priority: intent.priority },
          intent.projectIds,
          portfolio,
        );
        return projects.length
          ? [{ type: "roleAssessment", role: intent.role, priority: intent.priority, projects }]
          : [];
      }
      case "projectComparison": {
        const projects = unique(
          intent.projectIds
            .map((id) => portfolio.projects.find((project) => project.id === id))
            .filter((project): project is Project => Boolean(project)),
        );
        return projects.length > 1
          ? [{ type: "projectComparison", projects }]
          : [];
      }
    }
  });
}
