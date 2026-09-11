import type { PortfolioDocument, Project } from "@/lib/portfolio/schema";

export type HydratedPresentation =
  | { type: "projectGrid"; projects: Project[] }
  | { type: "roleFitForm"; role: string; priority: string };

export function presentedProjectIds(blocks: HydratedPresentation[] | undefined) {
  return (blocks ?? []).flatMap((block) =>
    block.type === "projectGrid" ? block.projects.map((project) => project.id) : [],
  ).slice(0, 3);
}


export function hydrateProjects(ids: string[], portfolio: PortfolioDocument) {
  const projects = ids.flatMap((id) => {
    const project = portfolio.projects.find((candidate) => candidate.id === id);
    return project ? [project] : [];
  });
  return Array.from(new Map(projects.map((project) => [project.id, project])).values());
}
