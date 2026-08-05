import type { PortfolioDraft } from "./schema";

export const emptyPortfolio: PortfolioDraft = {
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
