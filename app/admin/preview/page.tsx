import { PortfolioHome } from "@/components/portfolio-home";
import { requireAdmin } from "@/lib/auth/admin";
import { getPortfolioContent } from "@/lib/portfolio/get-content";

export const dynamic = "force-dynamic";

export default async function AdminPreviewPage() {
  await requireAdmin();
  const portfolio = await getPortfolioContent().readDraft();
  return (
    <PortfolioHome
      portfolio={portfolio}
      chatEndpoint="/api/admin/preview-chat"
      caseStudyBasePath="/admin/preview/work"
      chatStatusLabel="Grounded in saved draft"
      draftPreview
    />
  );
}
