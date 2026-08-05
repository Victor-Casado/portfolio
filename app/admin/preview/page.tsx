import { PortfolioHome } from "@/components/portfolio-home";
import { PortfolioEmptyState } from "@/components/unpublished-portfolio";
import { requireAdmin } from "@/lib/auth/admin";
import { getPortfolioContent } from "@/lib/portfolio/get-content";
import { isPublishablePortfolio } from "@/lib/portfolio/schema";

export const dynamic = "force-dynamic";

export default async function AdminPreviewPage() {
  await requireAdmin();
  const portfolio = await getPortfolioContent().readDraft();
  if (!isPublishablePortfolio(portfolio)) {
    return (
      <PortfolioEmptyState
        label="Draft preview"
        title="The draft is still empty."
        description="Complete the required portfolio fields before previewing the public experience."
        action={{ href: "/admin", label: "Return to admin" }}
      />
    );
  }
  return (
    <PortfolioHome
      portfolio={portfolio}
      mode="draft-preview"
    />
  );
}
