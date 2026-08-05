import type { PortfolioContent } from "./content";
import { emptyPortfolio } from "./empty-content";
import { MemoryPortfolioContent } from "./memory-content";
import { testPortfolio } from "./test-fixture";

declare global {
  var portfolioContent: PortfolioContent | undefined;
}

export function getPortfolioContent(): PortfolioContent {
  if (globalThis.portfolioContent) return globalThis.portfolioContent;

  globalThis.portfolioContent = new MemoryPortfolioContent(
    process.env.PORTFOLIO_TEST_FIXTURE === "true" ? testPortfolio : emptyPortfolio,
  );

  return globalThis.portfolioContent;
}
