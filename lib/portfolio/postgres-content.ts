import { desc, eq } from "drizzle-orm";
import { portfolioVersions } from "@/lib/db/schema";
import type { PortfolioDatabase } from "@/lib/db/client";
import type { PortfolioContent } from "./content";
import { demoPortfolio } from "./demo-content";
import { PortfolioDocumentSchema, type PortfolioDocument } from "./schema";

export class PostgresPortfolioContent implements PortfolioContent {
  constructor(private readonly database: PortfolioDatabase) {}

  private async latest(status: "draft" | "published") {
    const [row] = await this.database
      .select()
      .from(portfolioVersions)
      .where(eq(portfolioVersions.status, status))
      .orderBy(desc(portfolioVersions.updatedAt))
      .limit(1);
    return row ? PortfolioDocumentSchema.parse(row.content) : null;
  }

  async readDraft() {
    return (
      (await this.latest("draft")) ??
      (await this.latest("published")) ??
      structuredClone(demoPortfolio)
    );
  }

  async readPublished() {
    return (await this.latest("published")) ?? structuredClone(demoPortfolio);
  }

  async saveDraft(content: PortfolioDocument) {
    const validated = PortfolioDocumentSchema.parse(content);
    const [existing] = await this.database
      .select({ id: portfolioVersions.id })
      .from(portfolioVersions)
      .where(eq(portfolioVersions.status, "draft"))
      .orderBy(desc(portfolioVersions.updatedAt))
      .limit(1);

    if (existing) {
      await this.database
        .update(portfolioVersions)
        .set({ content: validated, updatedAt: new Date() })
        .where(eq(portfolioVersions.id, existing.id));
    } else {
      await this.database.insert(portfolioVersions).values({
        status: "draft",
        content: validated,
      });
    }

    return structuredClone(validated);
  }

  async publishDraft() {
    const draft = await this.readDraft();
    const now = new Date();
    await this.database.insert(portfolioVersions).values({
      status: "published",
      content: draft,
      createdAt: now,
      updatedAt: now,
      publishedAt: now,
    });
    return structuredClone(draft);
  }

  async restorePublishedToDraft() {
    return this.saveDraft(await this.readPublished());
  }
}
