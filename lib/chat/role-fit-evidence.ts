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

function assessmentEvidenceTerms(
  assessment: RoleAssessment,
  portfolio: PortfolioDocument,
) {
  const evidenceTerms = portfolio.copy.chat.roleFit.evidenceTerms;
  return [...new Set([
    ...(evidenceTerms[assessment.role] ?? []),
    ...(evidenceTerms[assessment.priority] ?? []),
  ])];
}

export function projectSupportsRoleAssessment(
  project: Project,
  assessment: RoleAssessment,
  portfolio: PortfolioDocument,
) {
  const evidence = projectEvidence(project);
  return assessmentEvidenceTerms(assessment, portfolio).some((term) =>
    containsTerm(evidence, term),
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

  return [...new Set(projectIds)].flatMap((projectId) => {
    const project = projectsById.get(projectId);
    return project && projectSupportsRoleAssessment(project, assessment, portfolio)
      ? [project]
      : [];
  });
}
