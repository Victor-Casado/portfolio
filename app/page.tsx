import { PortfolioHome } from "@/components/portfolio-home";
import { UnpublishedPortfolio } from "@/components/unpublished-portfolio";
import { getPortfolioContent } from "@/lib/portfolio/repo-content";
import { isCompletePortfolio } from "@/lib/portfolio/schema";

export default function HomePage() {
  const portfolio = getPortfolioContent();
  const unpublishedCopy = portfolio.experience.states.unpublished;
  if (!isCompletePortfolio(portfolio)) return <UnpublishedPortfolio copy={unpublishedCopy} />;

  return <PortfolioHome portfolio={portfolio} />;
}
