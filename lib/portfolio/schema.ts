import { z } from "zod";

const HttpUrlSchema = z.string().url().refine(
  (value) =>
    URL.canParse(value) && ["http:", "https:"].includes(new URL(value).protocol),
  "URL must use HTTP or HTTPS",
);
const OptionalHttpUrlSchema = HttpUrlSchema.or(z.literal(""));

export const ProfileSchema = z.object({
  name: z.string().min(1),
  headline: z.string().min(1),
  roleLine: z.string().min(1),
  intro: z.string().min(1),
  location: z.string().min(1),
  availability: z.string(),
  email: z.string().email().or(z.literal("")),
  githubUrl: OptionalHttpUrlSchema,
  linkedinUrl: OptionalHttpUrlSchema,
  resumeUrl: OptionalHttpUrlSchema.default(""),
});

export const ProjectSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1),
  kicker: z.string().min(1),
  summary: z.string().min(1),
  problem: z.string().min(1),
  solution: z.string().min(1),
  architecture: z.string().min(1),
  outcomes: z.array(z.string().min(1)).min(1),
  tech: z.array(z.string().min(1)).min(1),
  year: z.string().optional(),
  featured: z.boolean(),
  visibility: z.enum(["public", "private", "case-study"]),
  repoUrl: OptionalHttpUrlSchema,
  liveUrl: OptionalHttpUrlSchema,
  imageUrl: OptionalHttpUrlSchema,
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

const RequiredCopySchema = z.string().min(1);
const CopyListSchema = z.array(RequiredCopySchema).min(1);

export const ExperienceSchema = z.object({
  metadata: z.object({
    title: RequiredCopySchema,
    pageTitleTemplate: RequiredCopySchema,
    description: RequiredCopySchema,
  }),
  header: z.object({
    homeLabel: RequiredCopySchema,
    subtitle: RequiredCopySchema,
    note: RequiredCopySchema,
  }),
  home: z.object({
    eyebrow: RequiredCopySchema,
    title: RequiredCopySchema,
    summaryLabel: RequiredCopySchema,
    projectCountLabel: RequiredCopySchema,
    featuredCountLabel: RequiredCopySchema,
    locationLabel: RequiredCopySchema,
    aboutLabel: RequiredCopySchema,
    resumeLabel: RequiredCopySchema,
    socialLinksLabel: RequiredCopySchema,
    linkedinLabel: RequiredCopySchema,
    githubLabel: RequiredCopySchema,
  }),
  chat: z.object({
    title: RequiredCopySchema,
    status: RequiredCopySchema,
    resetLabel: RequiredCopySchema,
    suggestedQuestionsLabel: RequiredCopySchema,
    thinkingLabel: RequiredCopySchema,
    inputLabel: RequiredCopySchema,
    placeholder: RequiredCopySchema,
    sendLabel: RequiredCopySchema,
    documentedOutcomesLabel: RequiredCopySchema,
    technologiesLabel: RequiredCopySchema,
    projectPreviewLabel: RequiredCopySchema,
    openCaseStudyLabel: RequiredCopySchema,
    openFullCaseStudyLabel: RequiredCopySchema,
    askAboutLabel: RequiredCopySchema,
    askAboutPrompt: RequiredCopySchema,
    problemLabel: RequiredCopySchema,
    solutionLabel: RequiredCopySchema,
    architectureLabel: RequiredCopySchema,
    repositoryLabel: RequiredCopySchema,
    liveProductLabel: RequiredCopySchema,
    contact: z.object({
      emailLabel: RequiredCopySchema,
      emailMethodLabel: RequiredCopySchema,
      linkedinLabel: RequiredCopySchema,
      githubLabel: RequiredCopySchema,
    }),
    roleFit: z.object({
      roleLabel: RequiredCopySchema,
      priorityLabel: RequiredCopySchema,
      submitLabel: RequiredCopySchema,
      promptTemplate: RequiredCopySchema,
      roles: CopyListSchema,
      priorities: CopyListSchema,
    }),
    errorMessage: RequiredCopySchema,
    errorSuggestions: CopyListSchema,
    responses: z.object({
      contactSingle: RequiredCopySchema,
      contactMultiple: RequiredCopySchema,
      noContact: RequiredCopySchema,
      contactSuggestions: CopyListSchema,
      roleFit: RequiredCopySchema,
      roleFitSuggestions: CopyListSchema,
      comparison: RequiredCopySchema,
      comparisonSuggestions: CopyListSchema,
      matches: RequiredCopySchema,
      matchSuggestions: CopyListSchema,
      evidence: RequiredCopySchema,
      contactOptions: RequiredCopySchema,
      roleFitReady: RequiredCopySchema,
      overview: RequiredCopySchema,
      defaultSuggestions: CopyListSchema,
    }),
  }),
  caseStudy: z.object({
    backLabel: RequiredCopySchema,
    visibility: z.object({
      public: RequiredCopySchema,
      private: RequiredCopySchema,
      caseStudy: RequiredCopySchema,
    }),
    outcomesLabel: RequiredCopySchema,
    overviewLabel: RequiredCopySchema,
    stackLabel: RequiredCopySchema,
    stackHeading: RequiredCopySchema,
    challengeLabel: RequiredCopySchema,
    challengeHeading: RequiredCopySchema,
    buildLabel: RequiredCopySchema,
    buildHeading: RequiredCopySchema,
    systemLabel: RequiredCopySchema,
    systemHeading: RequiredCopySchema,
    evidenceLabel: RequiredCopySchema,
    evidenceHeading: RequiredCopySchema,
    repositoryLabel: RequiredCopySchema,
    liveProductLabel: RequiredCopySchema,
    ctaLabel: RequiredCopySchema,
    ctaHeading: RequiredCopySchema,
    ctaBody: RequiredCopySchema,
    ctaAction: RequiredCopySchema,
  }),
  states: z.object({
    unpublished: z.object({
      label: RequiredCopySchema,
      title: RequiredCopySchema,
      description: RequiredCopySchema,
    }),
    notFound: z.object({
      label: RequiredCopySchema,
      title: RequiredCopySchema,
      description: RequiredCopySchema,
      actionLabel: RequiredCopySchema,
    }),
  }),
  api: z.object({
    rateLimited: RequiredCopySchema,
    invalidRequest: RequiredCopySchema,
    incompleteContent: RequiredCopySchema,
  }),
  provider: z.object({ appName: RequiredCopySchema }),
});

export const PortfolioDocumentSchema = z.object({
  profile: ProfileSchema,
  projects: z.array(ProjectSchema).min(1),
  chat: z.object({
    welcome: z.string().min(1),
    prompts: z.array(z.string().min(1)).min(1),
  }),
  experience: ExperienceSchema,
}).superRefine((document, context) => {
  const unique = (
    values: string[],
    path: (string | number)[],
    label: string,
  ) => {
    if (new Set(values).size !== values.length) {
      context.addIssue({
        code: "custom",
        path,
        message: `${label} must be unique`,
      });
    }
  };

  unique(document.projects.map((project) => project.id), ["projects"], "Project IDs");
  unique(document.projects.map((project) => project.slug), ["projects"], "Project slugs");
});

const DraftUrlSchema = z.string().refine(
  (value) => value === "" || (URL.canParse(value) && ["http:", "https:"].includes(new URL(value).protocol)),
  "URL must be empty or use HTTP or HTTPS",
);

export const PortfolioSourceSchema = PortfolioDocumentSchema.safeExtend({
  profile: ProfileSchema.extend({
    name: z.string(),
    headline: z.string(),
    roleLine: z.string(),
    intro: z.string(),
    location: z.string(),
    availability: z.string(),
    email: z.string().refine((value) => value === "" || z.string().email().safeParse(value).success, "Email must be empty or valid"),
    githubUrl: DraftUrlSchema,
    linkedinUrl: DraftUrlSchema,
    resumeUrl: DraftUrlSchema,
  }),
  projects: z.array(ProjectSchema.extend({
    title: z.string(),
    kicker: z.string(),
    summary: z.string(),
    problem: z.string(),
    solution: z.string(),
    architecture: z.string(),
    outcomes: z.array(z.string()),
    tech: z.array(z.string()),
    year: z.string().optional(),
  })),
  chat: z.object({
    welcome: z.string(),
    prompts: z.array(z.string()),
  }),
  experience: ExperienceSchema,
});

export function isCompletePortfolio(
  content: PortfolioSource,
): content is PortfolioDocument {
  return PortfolioDocumentSchema.safeParse(content).success;
}

export type Profile = z.infer<typeof ProfileSchema>;
export type Project = z.infer<typeof ProjectSchema>;
export type Experience = z.infer<typeof ExperienceSchema>;
export type PortfolioDocument = z.infer<typeof PortfolioDocumentSchema>;
export type PortfolioSource = z.infer<typeof PortfolioSourceSchema>;
