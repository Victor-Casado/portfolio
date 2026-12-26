import { z } from "zod/v4";

const HttpUrlSchema = z.string().url().refine(
  (value) =>
    URL.canParse(value) && ["http:", "https:"].includes(new URL(value).protocol),
  "URL must use HTTP or HTTPS",
);
const OptionalHttpUrlSchema = HttpUrlSchema.or(z.literal(""));
const ROOT_PATH = /^\/(?!\/)[^\s\\]+$/;
const AssetUrlSchema = HttpUrlSchema.or(
  z.string().regex(ROOT_PATH, "URL must use HTTP, HTTPS, or a root-relative path"),
);
const OptionalAssetUrlSchema = AssetUrlSchema.or(z.literal(""));

export const ProfileSchema = z.object({
  name: z.string().min(1),
  headline: z.string().min(1),
  roleLine: z.string().min(1),
  intro: z.string().min(1),
  location: z.string().min(1),
  availability: z.string(),
  email: z.string().email().or(z.literal("")),
  phone: z.string().default(""),
  githubUrl: OptionalHttpUrlSchema,
  linkedinUrl: OptionalHttpUrlSchema,
  photoUrl: AssetUrlSchema,
  resumeUrl: OptionalAssetUrlSchema.default(""),
  facts: z.array(z.string().min(1)).min(1),
  skills: z.array(z.string().min(1)).default([]),
  languages: z.array(z.string().min(1)).default([]),
});

export const ExperienceSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  kind: z.enum(["work", "education", "leadership", "volunteer"]),
  title: z.string().min(1),
  organization: z.string().min(1),
  period: z.string().min(1),
  /** Year and month, used to order the timeline newest first. */
  start: z.string().regex(/^\d{4}-\d{2}$/),
  end: z.string().regex(/^(\d{4}-\d{2}|present)$/),
  location: z.string().default(""),
  summary: z.string().min(1),
  current: z.boolean().default(false),
  projectIds: z.array(z.string()).default([]),
  link: z.object({ label: z.string().min(1), url: HttpUrlSchema }).optional(),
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
  visibility: z.enum(["public", "private", "case-study"]),
  repoUrl: OptionalHttpUrlSchema,
  liveUrl: OptionalHttpUrlSchema,
  imageUrl: OptionalAssetUrlSchema,
  /** Describes the image for screen readers. */
  imageAlt: z.string(),
  /** Short label on the accent-color cover a chat card shows when the project has no image. */
  coverLabel: z.string().optional(),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  /** An interactive demo: a self-contained page in public/demos that the case study opens in a frame. It must be on
   * this site, so the sheet can pause it and hear Escape. */
  demo: z.object({ pageUrl: z.string().regex(ROOT_PATH, "A demo must be a root-relative path on this site") }).optional(),
});

const RequiredCopySchema = z.string().min(1);
const CopyListSchema = z.array(RequiredCopySchema).min(1);

function templateCopy(...requiredTokens: string[]) {
  return RequiredCopySchema.superRefine((value, context) => {
    const tokens = [...value.matchAll(/\{([a-zA-Z0-9]+)\}/g)].map((match) => match[1]);
    const allowedTokens = new Set(requiredTokens);
    for (const token of tokens) {
      if (!allowedTokens.has(token)) {
        context.addIssue({ code: "custom", message: `Unknown template token: {${token}}` });
      }
    }
    for (const token of requiredTokens) {
      if (!tokens.includes(token)) {
        context.addIssue({ code: "custom", message: `Missing template token: {${token}}` });
      }
    }
  });
}

const RoleFitCopySchema = z.object({
  roleLabel: RequiredCopySchema,
  priorityLabel: RequiredCopySchema,
  leadIn: RequiredCopySchema,
  connector: RequiredCopySchema,
  rolePlaceholder: RequiredCopySchema,
  priorityPlaceholder: RequiredCopySchema,
  submitLabel: RequiredCopySchema,
  requestMessage: RequiredCopySchema,
  promptTemplate: templateCopy("name", "role", "priority"),
});

export const SiteCopySchema = z.object({
  metadata: z.object({
    title: RequiredCopySchema,
    pageTitleTemplate: RequiredCopySchema.includes("%s"),
    description: RequiredCopySchema,
    /** schema.org Person fields that have no visible copy elsewhere. */
    person: z.object({
      jobTitle: RequiredCopySchema,
      affiliation: RequiredCopySchema,
      alumniOf: CopyListSchema,
      /** Profile pages other than LinkedIn and GitHub, which come from the profile. */
      sameAs: z.array(HttpUrlSchema),
    }),
  }),
  home: z.object({
    resumeLabel: RequiredCopySchema,
    socialLinksLabel: RequiredCopySchema,
    linkedinLabel: RequiredCopySchema,
    githubLabel: RequiredCopySchema,
    contactLabel: RequiredCopySchema,
    contactTitle: RequiredCopySchema,
    emailLabel: RequiredCopySchema,
    phoneLabel: RequiredCopySchema,
    copyLabel: RequiredCopySchema,
    copiedLabel: RequiredCopySchema,
    closeLabel: RequiredCopySchema,
  }),
  chat: z.object({
    title: RequiredCopySchema,
    resetLabel: RequiredCopySchema,
    historyLabel: RequiredCopySchema,
    thinkingLabel: RequiredCopySchema,
    inputLabel: RequiredCopySchema,
    placeholder: RequiredCopySchema,
    disclaimer: RequiredCopySchema,
    disclaimerContactLabel: RequiredCopySchema,
    sendLabel: RequiredCopySchema,
    inputTooLong: templateCopy("limit"),
    previousEvidence: templateCopy("count"),
    hidePreviousEvidence: templateCopy("count"),
    followUpsLabel: RequiredCopySchema,
    featuredLabel: RequiredCopySchema,
    technologiesLabel: templateCopy("project"),
    openCaseStudyLabel: RequiredCopySchema,
    repositoryLabel: RequiredCopySchema,
    demoLabel: RequiredCopySchema,
    reopenLabel: RequiredCopySchema,
    dismissReopenLabel: RequiredCopySchema,
    roleFit: RoleFitCopySchema,
    cards: z.object({
      kinds: z.object({
        work: RequiredCopySchema,
        education: RequiredCopySchema,
        leadership: RequiredCopySchema,
        volunteer: RequiredCopySchema,
      }),
      skillsHeading: RequiredCopySchema,
      languagesHeading: RequiredCopySchema,
      linksLabel: RequiredCopySchema,
    }),
    errorMessage: templateCopy("contact"),
    errorContactLabel: RequiredCopySchema,
    retryLabel: RequiredCopySchema,
  }),
  agent: z.object({
    tools: z.object({
      answerQuestion: RequiredCopySchema,
      message: RequiredCopySchema,
      ui: RequiredCopySchema,
      showRoleForm: RequiredCopySchema,
      roleFitDetails: RequiredCopySchema,
      evidenceIds: RequiredCopySchema,
      openCardId: RequiredCopySchema,
      followUps: RequiredCopySchema,
    }),
    system: z.object({
      role: templateCopy("name"),
      instructions: CopyListSchema,
      indexLabel: RequiredCopySchema,
      presentedIdsLabel: RequiredCopySchema,
      lengthReminder: RequiredCopySchema,
    }),
  }),
  caseStudy: z.object({
    closeLabel: RequiredCopySchema,
    visibility: z.object({
      public: RequiredCopySchema,
      private: RequiredCopySchema,
      caseStudy: RequiredCopySchema,
    }),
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
    tryDemoLabel: RequiredCopySchema,
    closeDemoLabel: RequiredCopySchema,
    demoTitle: templateCopy("project"),
    askLabel: RequiredCopySchema,
    askPrompt: templateCopy("project"),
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
    invalidRequest: RequiredCopySchema,
    incompleteContent: RequiredCopySchema,
    providerUnavailable: RequiredCopySchema,
  }),
  provider: z.object({ appName: RequiredCopySchema }),
});

export const PortfolioDocumentSchema = z.object({
  profile: ProfileSchema,
  projects: z.array(ProjectSchema).min(1),
  experience: z.array(ExperienceSchema).default([]),
  chat: z.object({
    welcome: z.string().min(1),
    starterPrompts: z.array(z.string().min(1)).min(2).max(4),
  }),
  copy: SiteCopySchema,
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
  unique(
    [...document.projects.map((project) => project.id), ...document.experience.map((entry) => entry.id)],
    ["experience"],
    "Project and experience IDs",
  );
  const projectIds = new Set(document.projects.map((project) => project.id));
  document.experience.forEach((entry, index) => {
    for (const id of entry.projectIds) {
      if (!projectIds.has(id)) {
        context.addIssue({ code: "custom", path: ["experience", index, "projectIds"], message: `Unknown project ID: ${id}` });
      }
    }
  });
});

const DraftUrlSchema = z.string().refine(
  (value) => value === "" || (URL.canParse(value) && ["http:", "https:"].includes(new URL(value).protocol)),
  "URL must be empty or use HTTP or HTTPS",
);

export const PortfolioSourceSchema = PortfolioDocumentSchema.extend({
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
    photoUrl: z.string(),
    resumeUrl: z.string(),
    facts: z.array(z.string()),
    skills: z.array(z.string()).default([]),
    languages: z.array(z.string()).default([]),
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
    starterPrompts: z.array(z.string()),
  }),
  copy: SiteCopySchema,
});

export function isCompletePortfolio(
  content: PortfolioSource,
): content is PortfolioDocument {
  return PortfolioDocumentSchema.safeParse(content).success;
}

export type Profile = z.infer<typeof ProfileSchema>;
export type Project = z.infer<typeof ProjectSchema>;
export type Experience = z.infer<typeof ExperienceSchema>;
export type SiteCopy = z.infer<typeof SiteCopySchema>;
export type PortfolioDocument = z.infer<typeof PortfolioDocumentSchema>;
export type PortfolioSource = z.infer<typeof PortfolioSourceSchema>;
