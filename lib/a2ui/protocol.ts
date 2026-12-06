import type { A2uiMessage } from "@a2ui/web_core/v0_9";

export const A2UI_VERSION = "v0.9" as const;
export const PORTFOLIO_CATALOG_ID = "urn:victor-casado:portfolio:a2ui:catalog:v1";

export const OPEN_CASE_STUDY_ACTION = "open_case_study";
export const ASSESS_ROLE_FIT_ACTION = "assess_role_fit";

export const ROLE_FIT_ROLE_PATH = "/roleFit/role";
export const ROLE_FIT_PRIORITY_PATH = "/roleFit/priority";

export const MAX_UI_COMPONENTS = 12;
export const MAX_CARDS = 4;
export const MAX_TIMELINE_ROWS = 6;

/** Evidence IDs for the cards that are not tied to a project or experience entry. */
export const PROFILE_CARD_ID = "profile";
export const SKILLS_CARD_ID = "skills";
export const CONTACT_CARD_ID = "contact";

export type A2uiSurfacePayload = {
  surfaceId: string;
  messages: A2uiMessage[];
};
