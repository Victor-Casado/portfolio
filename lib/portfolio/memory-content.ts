import type { PortfolioContent } from "./content";
import { emptyPortfolio } from "./empty-content";
import {
  PortfolioDocumentSchema,
  PortfolioDraftSchema,
  type PortfolioDraft,
} from "./schema";

const copy = <Content>(content: Content): Content => structuredClone(content);

export class MemoryPortfolioContent implements PortfolioContent {
  private draft: PortfolioDraft;
  private published: PortfolioDraft;

  constructor(initial: PortfolioDraft = emptyPortfolio) {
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

  async saveDraft(content: PortfolioDraft) {
    this.draft = copy(PortfolioDraftSchema.parse(content));
    return this.readDraft();
  }

  async publishDraft(content?: PortfolioDraft) {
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
