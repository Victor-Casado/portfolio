import type { PortfolioContent } from "./content";
import { emptyPortfolio } from "./empty-content";
import { PortfolioDocumentSchema, PortfolioDraftSchema, type PortfolioDocument } from "./schema";

const copy = (content: PortfolioDocument) => structuredClone(content);

export class MemoryPortfolioContent implements PortfolioContent {
  private draft: PortfolioDocument;
  private published: PortfolioDocument;

  constructor(initial: PortfolioDocument = emptyPortfolio) {
    const valid = PortfolioDraftSchema.parse(initial);
    this.draft = copy(valid);
    this.published = copy(valid);
  }

  async readDraft() {
    return copy(this.draft);
  }

  async readPublished() {
    return copy(this.published);
  }

  async saveDraft(content: PortfolioDocument) {
    this.draft = copy(PortfolioDraftSchema.parse(content));
    return this.readDraft();
  }

  async publishDraft(content?: PortfolioDocument) {
    if (content) {
      this.draft = copy(PortfolioDraftSchema.parse(content));
    }
    this.published = copy(PortfolioDocumentSchema.parse(this.draft));
    return this.readPublished();
  }

  async restorePublishedToDraft() {
    this.draft = copy(this.published);
    return this.readDraft();
  }
}
