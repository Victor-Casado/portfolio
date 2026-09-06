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
