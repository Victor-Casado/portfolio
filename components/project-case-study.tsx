import Image from "next/image";
import { formatCopy } from "@/lib/portfolio/copy";
import type { Project, SiteCopy } from "@/lib/portfolio/schema";
import { ArrowUpRight, Play } from "./icons";

type ProjectCaseStudyContentProps = {
  project: Project;
  copy: Pick<SiteCopy, "caseStudy" | "chat">;
  titleId?: string;
  /** Opens the project's demo over the sheet. */
  onTryDemo?: () => void;
};

const Check = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

export function ProjectCaseStudyContent({ project, copy, titleId, onTryDemo }: ProjectCaseStudyContentProps) {
  const labels = copy.caseStudy;
  const visibilityLabels: Record<Project["visibility"], string> = {
    public: labels.visibility.public,
    private: labels.visibility.private,
    "case-study": labels.visibility.caseStudy,
  };
  const story = [
    { heading: labels.challengeHeading, body: project.problem },
    { heading: labels.buildHeading, body: project.solution },
    { heading: labels.systemHeading, body: project.architecture },
  ];
  const startsDemo = Boolean(project.demo && onTryDemo);
  return <>
    <header className="cs-header">
      {/* A shortcut for the pointer; the button under the picture serves the keyboard and screen readers. */}
      {project.imageUrl ? <Image className={startsDemo ? "cs-image starts-demo" : "cs-image"} src={project.imageUrl} alt={project.imageAlt} width={800} height={450}
        onClick={startsDemo ? onTryDemo : undefined}
        sizes="(max-width: 600px) calc(100vw - 36px), (max-width: 700px) calc(100vw - 68px), 552px" /> : null}
      {startsDemo ? <div className="cs-links">
        <button type="button" className="cs-demo-button" onClick={onTryDemo}><Play />{labels.tryDemoLabel}</button>
      </div> : null}
      <p className="cs-meta">
        {project.year ? <span>{project.year}</span> : null}
        {/* Every project here is a case study, so only Public or Private says anything. */}
        {project.visibility !== "case-study" ? <span>{visibilityLabels[project.visibility]}</span> : null}
      </p>
      <h1 id={titleId}>{project.title}</h1>
      <p className="cs-summary">{project.summary}</p>
      {project.liveUrl ? <div className="cs-links">
        <a href={project.liveUrl} target="_blank" rel="noreferrer">{labels.liveProductLabel} <ArrowUpRight /></a>
      </div> : null}
    </header>
    <section className="cs-results" aria-labelledby={`${titleId}-results`}>
      <h2 id={`${titleId}-results`}>{labels.evidenceHeading}</h2>
      <ul>{project.outcomes.map((outcome) => <li key={outcome}><Check />{outcome}</li>)}</ul>
    </section>
    <div className="cs-story">
      {story.map(({ heading, body }) => <section key={heading}>
        <h2>{heading}</h2>
        <p>{body}</p>
      </section>)}
    </div>
    <ul className="cs-tech" aria-label={formatCopy(copy.chat.technologiesLabel, { project: project.title })}>
      {project.tech.map((tech) => <li key={tech}>{tech}</li>)}
    </ul>
  </>;
}
