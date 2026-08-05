import { desc, eq } from "drizzle-orm";
import { portfolioVersions } from "@/lib/db/schema";
import type { PortfolioDatabase } from "@/lib/db/client";
import type { PortfolioContent } from "./content";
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
    const content = (await this.latest("draft")) ?? (await this.latest("published"));
    if (!content) throw new Error("Portfolio content is not initialized. Run npm run db:seed.");
    return content;
  }

  async readPublished() {
    const content = await this.latest("published");
    if (!content) throw new Error("No portfolio has been published. Run npm run db:seed.");
    return content;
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

  async publishDraft(content?: PortfolioDocument) {
    const draft = content
      ? PortfolioDocumentSchema.parse(content)
      : await this.readDraft();
    const now = new Date();
    await this.database.transaction(async (transaction) => {
      if (content) {
        const updated = await transaction
          .update(portfolioVersions)
          .set({ content: draft, updatedAt: now })
          .where(eq(portfolioVersions.status, "draft"))
          .returning({ id: portfolioVersions.id });
        if (!updated.length) {
          await transaction.insert(portfolioVersions).values({
            status: "draft",
            content: draft,
            createdAt: now,
            updatedAt: now,
          });
        }
      }
      await transaction.insert(portfolioVersions).values({
        status: "published",
        content: draft,
        createdAt: now,
        updatedAt: now,
        publishedAt: now,
      });
    });
    return structuredClone(draft);
  }

  async restorePublishedToDraft() {
    return this.saveDraft(await this.readPublished());
  }
}
