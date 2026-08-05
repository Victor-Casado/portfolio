import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "@/components/icons";
import { PortfolioChat } from "@/components/portfolio-chat";
import { SiteHeader } from "@/components/site-header";
import { getPortfolioContent } from "@/lib/portfolio/get-content";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const portfolio = await getPortfolioContent().readPublished();
  const project = portfolio.projects.find((item) => item.slug === slug);
  return project ? { title: project.title, description: project.summary } : {};
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const portfolio = await getPortfolioContent().readPublished();
  const project = portfolio.projects.find((item) => item.slug === slug);
  if (!project) notFound();

  return (
    <>
      <SiteHeader name={portfolio.profile.name} availability={portfolio.profile.availability} />
      <main className="case-study shell" style={{ "--project-accent": project.accent } as React.CSSProperties}>
        <Link className="back-link" href="/#work">← Selected work</Link>
        <header className="case-hero">
          <div><span className="eyebrow">{project.kicker}</span><h1>{project.title}</h1><p>{project.summary}</p></div>
          <div className="case-meta"><span>{project.year}</span><span>{project.visibility} work</span></div>
        </header>
        <ul className="tech-list case-tech">{project.tech.map((tech) => <li key={tech}>{tech}</li>)}</ul>
        <div className="case-grid">
          <div className="case-main">
            <section><span className="eyebrow">The problem</span><h2>What needed to be true</h2><p>{project.problem}</p></section>
            <section><span className="eyebrow">The system</span><h2>How it works</h2><p>{project.solution}</p></section>
            <section><span className="eyebrow">Architecture</span><h2>Where the model stops</h2><p>{project.architecture}</p></section>
          </div>
          <aside className="case-outcomes">
            <span className="eyebrow">Evidence</span><h2>Engineering outcomes</h2>
            <ul>{project.outcomes.map((outcome) => <li key={outcome}>{outcome}</li>)}</ul>
            {(project.repoUrl || project.liveUrl) && <div className="case-links">
              {project.repoUrl && <a href={project.repoUrl} target="_blank" rel="noreferrer">Repository <ArrowUpRight /></a>}
              {project.liveUrl && <a href={project.liveUrl} target="_blank" rel="noreferrer">Live product <ArrowUpRight /></a>}
            </div>}
          </aside>
        </div>
      </main>
      <PortfolioChat welcome={portfolio.chat.welcome} prompts={[`Tell me more about ${project.title}`, "Compare this with another project", ...portfolio.chat.prompts.slice(0, 2)]} />
    </>
  );
}
