import Link from "next/link";
import type { Project } from "@/lib/portfolio/schema";
import { ArrowUpRight } from "./icons";
import { SiteHeader } from "./site-header";

const visibilityLabels: Record<Project["visibility"], string> = {
  public: "Public repository",
  private: "Private repository",
  "case-study": "Case study only",
};

type ProjectCaseStudyProps = {
  name: string;
  project: Project;
  backHref: string;
  backLabel: string;
  draftPreview?: boolean;
};

export function ProjectCaseStudy({ name, project, backHref, backLabel, draftPreview = false }: ProjectCaseStudyProps) {
  return (
    <>
      <SiteHeader name={name} homeHref={draftPreview ? "/admin/preview" : "/"} />
      <main className="case-study shell" style={{ "--project-accent": project.accent } as React.CSSProperties}>
        {draftPreview && (
          <div className="preview-banner case-preview-banner">
            <strong>Draft preview</strong>
            <span>This case study uses the saved draft.</span>
            <Link href="/admin">Return to admin</Link>
          </div>
        )}
        <Link className="back-link" href={backHref}>← {backLabel}</Link>
        <header className="case-hero">
          <div><span className="eyebrow">{project.kicker}</span><h1>{project.title}</h1><p>{project.summary}</p></div>
          <div className="case-meta"><span>{project.year}</span><span>{visibilityLabels[project.visibility]}</span></div>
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
    </>
  );
}
