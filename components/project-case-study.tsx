import Link from "next/link";
import { formatCopy } from "@/lib/portfolio/copy";
import type { Project, SiteCopy } from "@/lib/portfolio/schema";
import { ArrowUpRight } from "./icons";

type ProjectCaseStudyProps = {
  project: Project;
  copy: SiteCopy;
  backHref: string;
};

type ProjectCaseStudyContentProps = {
  project: Project;
  copy: SiteCopy;
  titleId?: string;
};

export function ProjectCaseStudyContent({ project, copy, titleId }: ProjectCaseStudyContentProps) {
  const labels = copy.caseStudy;
  const visibilityLabels: Record<Project["visibility"], string> = {
    public: labels.visibility.public,
    private: labels.visibility.private,
    "case-study": labels.visibility.caseStudy,
  };
  const outcomesLabel = formatCopy(labels.outcomesLabel, { count: project.outcomes.length });
  return (
    <>
        <header className="case-hero">
          <div className="case-hero-copy"><span className="eyebrow">{project.kicker}</span><h1 id={titleId}>{project.title}</h1><p>{project.summary}</p><div className="case-meta">{project.year ? <span>{project.year}</span> : null}<span>{visibilityLabels[project.visibility]}</span><span>{outcomesLabel}</span></div></div>
          <div className="case-system-map" aria-label={formatCopy(labels.overviewLabel, { project: project.title })}>
            <div className="system-map-heading"><span>{labels.stackLabel}</span><strong>{labels.stackHeading}</strong></div>
            <ul>{project.tech.slice(0, 4).map((technology) => <li key={technology}><span aria-hidden="true">•</span><strong>{technology}</strong></li>)}</ul>
            <p>{outcomesLabel}</p>
          </div>
        </header>
        <ul className="tech-list">{project.tech.map((tech) => <li key={tech}>{tech}</li>)}</ul>
        <div className="case-grid">
          <div className="case-main">
            <section><span className="case-section-number">01</span><div><span className="eyebrow">{labels.challengeLabel}</span><h2>{labels.challengeHeading}</h2><p>{project.problem}</p></div></section>
            <section><span className="case-section-number">02</span><div><span className="eyebrow">{labels.buildLabel}</span><h2>{labels.buildHeading}</h2><p>{project.solution}</p></div></section>
            <section><span className="case-section-number">03</span><div><span className="eyebrow">{labels.systemLabel}</span><h2>{labels.systemHeading}</h2><p>{project.architecture}</p></div></section>
          </div>
          <aside className="case-outcomes">
            <span className="eyebrow">{labels.evidenceLabel}</span><h2>{labels.evidenceHeading}</h2>
            <ul>{project.outcomes.map((outcome) => <li key={outcome}>{outcome}</li>)}</ul>
            {(project.repoUrl || project.liveUrl) && <div className="case-links">
              {project.repoUrl && <a href={project.repoUrl} target="_blank" rel="noreferrer">{labels.repositoryLabel} <ArrowUpRight /></a>}
              {project.liveUrl && <a href={project.liveUrl} target="_blank" rel="noreferrer">{labels.liveProductLabel} <ArrowUpRight /></a>}
            </div>}
          </aside>
        </div>
    </>
  );
}

export function ProjectCaseStudy({ project, copy, backHref }: ProjectCaseStudyProps) {
  const labels = copy.caseStudy;
  return (
    <main className="case-study shell" style={{ "--project-accent": project.accent } as React.CSSProperties}>
        <Link className="back-link" href={backHref}>← {labels.backLabel}</Link>
        <ProjectCaseStudyContent project={project} copy={copy} />
        <section className="case-conversation"><span className="soft-label">{labels.ctaLabel}</span><h2>{labels.ctaHeading}</h2><p>{labels.ctaBody}</p><Link className="soft-button primary" href={backHref}>{labels.ctaAction} <ArrowUpRight /></Link></section>
    </main>
  );
}
