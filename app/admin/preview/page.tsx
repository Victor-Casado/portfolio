import { ProjectCard } from "@/components/project-card";
import { requireAdmin } from "@/lib/auth/admin";
import { getPortfolioContent } from "@/lib/portfolio/get-content";

export const dynamic = "force-dynamic";

export default async function AdminPreviewPage() {
  await requireAdmin();
  const portfolio = await getPortfolioContent().readDraft();
  return <main className="draft-preview shell">
    <div className="preview-banner"><strong>Draft preview</strong><a href="/admin">Return to admin</a></div>
    <section className="preview-hero"><span className="eyebrow">{portfolio.profile.location}</span><h1>{portfolio.profile.headline}</h1><p>{portfolio.profile.intro}</p></section>
    <div className="project-grid">{portfolio.projects.filter((project) => project.featured).map((project) => <ProjectCard project={project} key={project.id} />)}</div>
  </main>;
}
