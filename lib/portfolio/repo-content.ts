import "server-only";
import portfolioFile from "@/content/portfolio.json";
import { PortfolioSourceSchema, type PortfolioSource } from "./schema";

const portfolioContent = PortfolioSourceSchema.parse(portfolioFile);

export function getPortfolioContent(): PortfolioSource {
  return portfolioContent;
}
