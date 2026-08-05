import type { PortfolioDocument } from "./schema";

export interface PortfolioContent {
  readDraft(): Promise<PortfolioDocument>;
  readPublished(): Promise<PortfolioDocument>;
  saveDraft(content: PortfolioDocument): Promise<PortfolioDocument>;
  publishDraft(content?: PortfolioDocument): Promise<PortfolioDocument>;
  restorePublishedToDraft(): Promise<PortfolioDocument>;
}
