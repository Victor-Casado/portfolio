import "server-only";
import portfolioFile from "@/content/portfolio.json";
import { PortfolioSourceSchema, type PortfolioDocument, type PortfolioSource } from "./schema";

const portfolioContent = PortfolioSourceSchema.parse(portfolioFile);

export function getPortfolioContent(): PortfolioSource {
  return portfolioContent;
}

/** Keep the agent instructions and background facts out of the page payload. */
export function getChatContent({ profile, projects, experience, chat, copy }: PortfolioDocument) {
  const {
    name, headline, roleLine, location, availability, email, phone,
    githubUrl, linkedinUrl, photoUrl, resumeUrl, skills, languages,
  } = profile;
  return {
    profile: {
      name, headline, roleLine, location, availability, email, phone,
      githubUrl, linkedinUrl, photoUrl, resumeUrl, skills, languages,
    },
    projects,
    experience: experience.map(({ id, kind, title, organization, period, current, link }) => ({
      id, kind, title, organization, period, current, link,
    })),
    chat,
    copy: { home: copy.home, chat: copy.chat, caseStudy: copy.caseStudy },
  };
}

export type ChatContent = ReturnType<typeof getChatContent>;
