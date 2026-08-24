import type { PortfolioDocument, Project } from "@/lib/portfolio/schema";

export type RoleAssessment = {
  role: string;
  priority: string;
};

function normalizedText(value: string) {
  return ` ${value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
}

function containsTerm(haystack: string, term: string) {
  return haystack.includes(normalizedText(term));
}

function projectEvidence(project: Project) {
  return normalizedText([
    project.title,
    project.kicker,
    project.summary,
    project.problem,
    project.solution,
    project.architecture,
    ...project.outcomes,
    ...project.tech,
  ].join(" "));
}

function configuredEvidenceTerms(
  selection: string,
  portfolio: PortfolioDocument,
) {
  const evidenceTerms = portfolio.copy.chat.roleFit.evidenceTerms;
  return [...new Set(evidenceTerms[selection] ?? [])];
}

function projectMatchesTerms(project: Project, terms: string[]) {
  const evidence = projectEvidence(project);
  return terms.some((term) => containsTerm(evidence, term));
}

export function projectSupportsRoleAssessment(
  project: Project,
  assessment: RoleAssessment,
  portfolio: PortfolioDocument,
) {
  return projectMatchesTerms(
    project,
    configuredEvidenceTerms(assessment.priority, portfolio),
  );
}

export function selectRoleEvidence(
  assessment: RoleAssessment,
  projectIds: string[],
  portfolio: PortfolioDocument,
) {
  const projectsById = new Map(
    portfolio.projects.map((project) => [project.id, project]),
  );

  const roleTerms = configuredEvidenceTerms(assessment.role, portfolio);
  return [...new Set(projectIds)]
    .flatMap((projectId, index) => {
      const project = projectsById.get(projectId);
      return project && projectSupportsRoleAssessment(project, assessment, portfolio)
        ? [{ project, index, supportsRole: projectMatchesTerms(project, roleTerms) }]
        : [];
    })
    .sort((left, right) =>
      Number(right.supportsRole) - Number(left.supportsRole) ||
      Number(right.project.featured) - Number(left.project.featured) ||
      left.index - right.index,
    )
    .map(({ project }) => project);
}
