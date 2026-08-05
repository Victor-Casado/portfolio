import Link from "next/link";
import type { Project } from "@/lib/portfolio/schema";
import { ArrowRight } from "./icons";

export function ProjectCard({ project, compact = false }: { project: Project; compact?: boolean }) {
  return (
    <article
      className={`project-card${compact ? " project-card-compact" : ""}`}
      style={{ "--project-accent": project.accent } as React.CSSProperties}
    >
      <div className="project-card-topline">
        <span>{project.kicker}</span>
        <span>{project.year}</span>
      </div>
      <h3>{project.title}</h3>
      <p>{project.summary}</p>
      <ul className="tech-list" aria-label="Technologies">
        {project.tech.slice(0, compact ? 3 : 5).map((item) => <li key={item}>{item}</li>)}
      </ul>
      <Link className="project-link" href={`/work/${project.slug}`}>
        View case study <ArrowRight />
      </Link>
    </article>
  );
}
