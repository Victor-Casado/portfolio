import Link from "next/link";
import type { Project } from "@/lib/portfolio/schema";
import { formatProjectMeta } from "@/lib/portfolio/format";
import { ArrowRight } from "./icons";

export function ProjectCard({ project, compact = false, rank }: { project: Project; compact?: boolean; rank?: number }) {
  return (
    <article
      className={`project-card${compact ? " project-card-compact" : ""}`}
      style={{ "--project-accent": project.accent } as React.CSSProperties}
    >
      <div className="project-card-topline">
        <span className="project-glyph">{project.title.slice(0, 2).toUpperCase()}</span>
        <span><strong>{project.title}</strong><small>{formatProjectMeta(project.kicker, project.year)}</small></span>
        {rank && <span className="project-rank">#{rank}</span>}
      </div>
      <ul className="tech-list" aria-label="Technologies">
        {project.tech.slice(0, compact ? 3 : 5).map((item) => <li key={item}>{item}</li>)}
      </ul>
      <p className="project-why"><b>✦ why</b> {project.summary}</p>
      <Link className="project-link" href={`/work/${project.slug}`}>
        Open <ArrowRight />
      </Link>
    </article>
  );
}
