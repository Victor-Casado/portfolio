import type { PortfolioContent } from "./content";
import { PortfolioDocumentSchema, type PortfolioDocument } from "./schema";

const copy = (content: PortfolioDocument) => structuredClone(content);

export class MemoryPortfolioContent implements PortfolioContent {
  private draft: PortfolioDocument;
  private published: PortfolioDocument;

  constructor(initial: PortfolioDocument) {
    const valid = PortfolioDocumentSchema.parse(initial);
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
    this.draft = copy(PortfolioDocumentSchema.parse(content));
    return this.readDraft();
  }

  async publishDraft(content?: PortfolioDocument) {
    if (content) {
      this.draft = copy(PortfolioDocumentSchema.parse(content));
    }
    this.published = copy(this.draft);
    return this.readPublished();
  }

  async restorePublishedToDraft() {
    this.draft = copy(this.published);
    return this.readDraft();
  }
}
