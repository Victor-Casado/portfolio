import { PortfolioHome } from "@/components/portfolio-home";
import { UnpublishedPortfolio } from "@/components/unpublished-portfolio";
import { getPortfolioContent } from "@/lib/portfolio/get-content";
import { isPublishablePortfolio } from "@/lib/portfolio/schema";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const portfolio = await getPortfolioContent().readPublished();
  if (!isPublishablePortfolio(portfolio)) return <UnpublishedPortfolio />;

  return <PortfolioHome portfolio={portfolio} />;
}
