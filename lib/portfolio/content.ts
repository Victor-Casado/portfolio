import type { PortfolioDocument, PortfolioDraft } from "./schema";

export interface PortfolioContent {
  readDraft(): Promise<PortfolioDraft>;
  readPublished(): Promise<PortfolioDraft>;
  saveDraft(content: PortfolioDraft): Promise<PortfolioDraft>;
  publishDraft(content?: PortfolioDraft): Promise<PortfolioDocument>;
  restorePublishedToDraft(): Promise<PortfolioDraft>;
}
