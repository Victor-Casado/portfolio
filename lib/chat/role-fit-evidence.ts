import type { PortfolioDocument, Project } from "@/lib/portfolio/schema";

export type RoleAssessment = {
  role: string;
  priority: string;
};

type RelevanceRule = {
  selectedTerms: string[];
  evidenceTerms: string[];
};

const ignoredSelectionTerms = new Set([
  "and",
  "developer",
  "engineer",
  "engineering",
  "intern",
  "internship",
  "role",
  "software",
  "system",
  "systems",
  "the",
  "with",
]);

const relevanceRules: RelevanceRule[] = [
  {
    selectedTerms: ["ai", "llm", "model", "rag"],
    evidenceTerms: [
      "ai",
      "agent",
      "agents",
      "document ai",
      "information retrieval",
      "model",
      "models",
      "rag",
      "retrieval augmented generation",
    ],
  },
  {
    selectedTerms: ["developer", "tooling"],
    evidenceTerms: [
      "code review",
      "developer tooling",
      "mcp",
      "pull request",
      "slackbot",
      "specification",
      "ticket to spec",
    ],
  },
  {
    selectedTerms: ["backend", "data", "database"],
    evidenceTerms: [
      "backend",
      "client server",
      "database",
      "document processing",
      "indexing",
      "ingestion",
      "node js",
      "server",
      "sql",
      "storage",
      "structured extraction",
      "websockets",
    ],
  },
  {
    selectedTerms: ["first principles"],
    evidenceTerms: [
      "custom algorithm",
      "custom algorithms",
      "from scratch",
      "matrix",
      "movement algorithm",
      "movement algorithms",
      "rasterization",
      "underlying math",
      "vector",
      "without an existing",
      "without using an external",
    ],
  },
  {
    selectedTerms: ["reliable", "reliability"],
    evidenceTerms: [
      "bounded",
      "crypto",
      "evaluation",
      "reliable",
      "security",
      "validation",
    ],
  },
];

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

function assessmentEvidenceTerms(assessment: RoleAssessment) {
  const selection = normalizedText(`${assessment.role} ${assessment.priority}`);
  const directTerms = selection
    .trim()
    .split(" ")
    .filter((term) => term.length > 1 && !ignoredSelectionTerms.has(term));
  const expandedTerms = relevanceRules.flatMap((rule) =>
    rule.selectedTerms.some((term) => containsTerm(selection, term))
      ? rule.evidenceTerms
      : [],
  );

  return [...new Set([...directTerms, ...expandedTerms])];
}

export function projectSupportsRoleAssessment(
  project: Project,
  assessment: RoleAssessment,
) {
  const evidence = projectEvidence(project);
  return assessmentEvidenceTerms(assessment).some((term) =>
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
    return project && projectSupportsRoleAssessment(project, assessment)
      ? [project]
      : [];
  });
}
