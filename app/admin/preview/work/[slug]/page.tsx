import { notFound } from "next/navigation";
import { ProjectCaseStudy } from "@/components/project-case-study";
import { requireAdmin } from "@/lib/auth/admin";
import { getPortfolioContent } from "@/lib/portfolio/get-content";
import { isPublishablePortfolio } from "@/lib/portfolio/schema";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export default async function AdminProjectPreviewPage({ params }: Props) {
  await requireAdmin();
  const { slug } = await params;
  const portfolio = await getPortfolioContent().readDraft();
  if (!isPublishablePortfolio(portfolio)) notFound();
  const project = portfolio.projects.find((item) => item.slug === slug);
  if (!project) notFound();

  return <ProjectCaseStudy name={portfolio.profile.name} project={project} backHref="/admin/preview#portfolio-chat" backLabel="Draft portfolio" draftPreview />;
}
