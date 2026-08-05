import { createDatabase } from "@/lib/db/client";
import type { PortfolioContent } from "./content";
import { demoPortfolio } from "./demo-content";
import { MemoryPortfolioContent } from "./memory-content";
import { PostgresPortfolioContent } from "./postgres-content";

declare global {
  var portfolioContent: PortfolioContent | undefined;
}

export function getPortfolioContent(): PortfolioContent {
  if (globalThis.portfolioContent) return globalThis.portfolioContent;

  if (process.env.DATABASE_URL) {
    globalThis.portfolioContent = new PostgresPortfolioContent(
      createDatabase(process.env.DATABASE_URL),
    );
    return globalThis.portfolioContent;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "DATABASE_URL is required in production.",
    );
  }

  globalThis.portfolioContent = new MemoryPortfolioContent(demoPortfolio);

  return globalThis.portfolioContent;
}
