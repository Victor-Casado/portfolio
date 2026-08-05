import { AdminEditor } from "@/components/admin-editor";
import { getPortfolioContent } from "@/lib/portfolio/get-content";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const content = getPortfolioContent();
  const [draft, published] = await Promise.all([content.readDraft(), content.readPublished()]);
  return <AdminEditor initialDraft={draft} initialPublished={published} databaseConnected={Boolean(process.env.DATABASE_URL)} />;
}
