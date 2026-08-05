import { PortfolioHome } from "@/components/portfolio-home";
import { UnpublishedPortfolio } from "@/components/unpublished-portfolio";
import { getPortfolioContent } from "@/lib/portfolio/repo-content";
import { isCompletePortfolio } from "@/lib/portfolio/schema";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const portfolio = getPortfolioContent();
  if (!isCompletePortfolio(portfolio)) return <UnpublishedPortfolio />;

  return <PortfolioHome portfolio={portfolio} />;
}
