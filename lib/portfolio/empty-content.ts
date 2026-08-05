import type { PortfolioDocument } from "./schema";

export const emptyPortfolio: PortfolioDocument = {
  profile: {
    name: "",
    headline: "",
    roleLine: "",
    intro: "",
    location: "",
    availability: "",
    email: "",
    githubUrl: "",
    linkedinUrl: "",
    resumeUrl: "",
  },
  projects: [],
  chat: {
    welcome: "",
    prompts: [],
  },
};
