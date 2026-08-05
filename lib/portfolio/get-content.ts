import type { PortfolioContent } from "./content";
import { emptyPortfolio } from "./empty-content";
import { MemoryPortfolioContent } from "./memory-content";

declare global {
  var portfolioContent: PortfolioContent | undefined;
}

export function getPortfolioContent(): PortfolioContent {
  if (globalThis.portfolioContent) return globalThis.portfolioContent;

  globalThis.portfolioContent = new MemoryPortfolioContent(emptyPortfolio);

  return globalThis.portfolioContent;
}
