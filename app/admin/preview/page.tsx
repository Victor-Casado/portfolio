import { PortfolioHome } from "@/components/portfolio-home";
import { requireAdmin } from "@/lib/auth/admin";
import { getPortfolioContent } from "@/lib/portfolio/get-content";
import { isPublishablePortfolio } from "@/lib/portfolio/schema";

export const dynamic = "force-dynamic";

export default async function AdminPreviewPage() {
  await requireAdmin();
  const portfolio = await getPortfolioContent().readDraft();
  if (!isPublishablePortfolio(portfolio)) {
    return (
      <main className="unpublished-portfolio">
        <section>
          <span className="soft-label">Draft preview</span>
          <h1>The draft is still empty.</h1>
          <p>Complete the required portfolio fields before previewing the public experience.</p>
          <a className="soft-button primary" href="/admin">Return to admin</a>
        </section>
      </main>
    );
  }
  return (
    <PortfolioHome
      portfolio={portfolio}
      mode="draft-preview"
    />
  );
}
