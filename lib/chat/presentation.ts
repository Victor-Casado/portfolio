import type { Experience, PortfolioDocument, Project } from "@/lib/portfolio/schema";

export type PresentationIntent =
  | { type: "projectGrid"; projectIds: string[] }
  | { type: "projectDetail"; projectId: string }
  | { type: "experienceList"; experienceIds: string[] }
  | { type: "profileSummary" }
  | { type: "contactActions" }
  | { type: "roleFitForm" }
  | { type: "projectComparison"; projectIds: string[] };

export type HydratedPresentation =
  | { type: "projectGrid"; projects: Project[] }
  | { type: "projectDetail"; project: Project }
  | { type: "experienceList"; experience: Experience[] }
  | { type: "profileSummary"; profile: PortfolioDocument["profile"] }
  | { type: "contactActions"; profile: PortfolioDocument["profile"] }
  | { type: "roleFitForm" }
  | { type: "projectComparison"; projects: Project[] };

const unique = <T extends { id: string }>(items: T[]) =>
  Array.from(new Map(items.map((item) => [item.id, item])).values());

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
      case "experienceList": {
        const experience = unique(
          intent.experienceIds
            .map((id) => portfolio.experience.find((item) => item.id === id))
            .filter((item): item is Experience => Boolean(item)),
        );
        return experience.length ? [{ type: "experienceList", experience }] : [];
      }
      case "profileSummary":
        return [{ type: "profileSummary", profile: portfolio.profile }];
      case "contactActions":
        return [{ type: "contactActions", profile: portfolio.profile }];
      case "roleFitForm":
        return [{ type: "roleFitForm" }];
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
