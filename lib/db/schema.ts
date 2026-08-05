import { jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { PortfolioDocument } from "@/lib/portfolio/schema";

export const portfolioVersions = pgTable("portfolio_versions", {
  id: uuid("id").defaultRandom().primaryKey(),
  status: text("status", { enum: ["draft", "published"] }).notNull(),
  content: jsonb("content").$type<PortfolioDocument>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  publishedAt: timestamp("published_at", { withTimezone: true }),
});
