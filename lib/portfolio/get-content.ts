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

  globalThis.portfolioContent = process.env.DATABASE_URL
    ? new PostgresPortfolioContent(createDatabase(process.env.DATABASE_URL))
    : new MemoryPortfolioContent(demoPortfolio);

  return globalThis.portfolioContent;
}
