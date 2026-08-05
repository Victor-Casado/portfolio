import { PortfolioHome } from "@/components/portfolio-home";
import { getPortfolioContent } from "@/lib/portfolio/get-content";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const portfolio = await getPortfolioContent().readPublished();

  return <PortfolioHome portfolio={portfolio} />;
}
