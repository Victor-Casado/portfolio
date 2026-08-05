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
  availability: z.string().min(1),
  email: z.string().email(),
  githubUrl: HttpUrlSchema,
  linkedinUrl: HttpUrlSchema,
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
  year: z.string().min(1),
  featured: z.boolean(),
  visibility: z.enum(["public", "private", "case-study"]),
  repoUrl: OptionalHttpUrlSchema,
  liveUrl: OptionalHttpUrlSchema,
  imageUrl: OptionalHttpUrlSchema,
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

export const ExperienceSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  role: z.string().min(1),
  organization: z.string().min(1),
  period: z.string().min(1),
  summary: z.string().min(1),
  highlights: z.array(z.string().min(1)),
  tech: z.array(z.string().min(1)),
});

export const SkillGroupSchema = z.object({
  category: z.string().min(1),
  items: z.array(z.string().min(1)).min(1),
});

export const PortfolioDocumentSchema = z.object({
  profile: ProfileSchema,
  projects: z.array(ProjectSchema),
  experience: z.array(ExperienceSchema),
  skills: z.array(SkillGroupSchema),
  chat: z.object({
    welcome: z.string().min(1),
    prompts: z.array(z.string().min(1)).min(1),
  }),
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
  unique(document.experience.map((item) => item.id), ["experience"], "Experience IDs");
});

export type Profile = z.infer<typeof ProfileSchema>;
export type Project = z.infer<typeof ProjectSchema>;
export type Experience = z.infer<typeof ExperienceSchema>;
export type SkillGroup = z.infer<typeof SkillGroupSchema>;
export type PortfolioDocument = z.infer<typeof PortfolioDocumentSchema>;
