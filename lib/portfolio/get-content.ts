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

  const memoryAllowed =
    process.env.NODE_ENV !== "production" ||
    process.env.PORTFOLIO_USE_MEMORY === "true";
  if (!memoryAllowed) {
    throw new Error(
      "DATABASE_URL is required in production. Set PORTFOLIO_USE_MEMORY=true only for an intentional ephemeral review deployment.",
    );
  }

  globalThis.portfolioContent = new MemoryPortfolioContent(demoPortfolio);

  return globalThis.portfolioContent;
}
