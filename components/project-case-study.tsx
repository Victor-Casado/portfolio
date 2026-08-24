import Link from "next/link";
import type { Project } from "@/lib/portfolio/schema";
import { ArrowUpRight } from "./icons";
import { SiteHeader } from "./site-header";

const visibilityLabels: Record<Project["visibility"], string> = {
  public: "Public repository",
  private: "Private repository",
  "case-study": "Documented case study",
};

type ProjectCaseStudyProps = {
  name: string;
  project: Project;
  backHref: string;
  backLabel: string;
};

export function ProjectCaseStudy({ name, project, backHref, backLabel }: ProjectCaseStudyProps) {
  return (
    <>
      <SiteHeader name={name} />
      <main className="case-study shell" style={{ "--project-accent": project.accent } as React.CSSProperties}>
        <Link className="back-link" href={backHref}>← {backLabel}</Link>
        <header className="case-hero">
          <div className="case-hero-copy"><span className="eyebrow">{project.kicker}</span><h1>{project.title}</h1><p>{project.summary}</p><div className="case-meta">{project.year ? <span>{project.year}</span> : null}<span>{visibilityLabels[project.visibility]}</span><span>{project.outcomes.length} documented outcomes</span></div></div>
          <div className="case-system-map" aria-label={`${project.title} system overview`}>
            <div className="system-map-heading"><span>System view</span><strong>How the work connects</strong></div>
            <ol>{project.tech.slice(0, 4).map((technology, index) => <li key={technology}><span>{String(index + 1).padStart(2, "0")}</span><strong>{technology}</strong></li>)}</ol>
            <p>Challenge → implementation → evidence</p>
          </div>
        </header>
        <ul className="tech-list case-tech">{project.tech.map((tech) => <li key={tech}>{tech}</li>)}</ul>
        <div className="case-grid">
          <div className="case-main">
            <section><span className="case-section-number">01</span><div><span className="eyebrow">The challenge</span><h2>What the system needed to solve</h2><p>{project.problem}</p></div></section>
            <section><span className="case-section-number">02</span><div><span className="eyebrow">The build</span><h2>How Victor approached it</h2><p>{project.solution}</p></div></section>
            <section><span className="case-section-number">03</span><div><span className="eyebrow">System design</span><h2>How the pieces work together</h2><p>{project.architecture}</p></div></section>
          </div>
          <aside className="case-outcomes">
            <span className="eyebrow">Documented evidence</span><h2>What the project demonstrates</h2>
            <ul>{project.outcomes.map((outcome) => <li key={outcome}>{outcome}</li>)}</ul>
            {(project.repoUrl || project.liveUrl) && <div className="case-links">
              {project.repoUrl && <a href={project.repoUrl} target="_blank" rel="noreferrer">Repository <ArrowUpRight /></a>}
              {project.liveUrl && <a href={project.liveUrl} target="_blank" rel="noreferrer">Live product <ArrowUpRight /></a>}
            </div>}
          </aside>
        </div>
        <section className="case-conversation"><span className="soft-label">Keep exploring</span><h2>Put this project in context.</h2><p>Return to the portfolio conversation to compare this system with Victor&apos;s other work or assess it against a role.</p><Link className="soft-button primary" href={backHref}>Continue in chat <ArrowUpRight /></Link></section>
      </main>
    </>
  );
}
