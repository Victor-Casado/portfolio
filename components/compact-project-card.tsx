import { formatProjectMeta } from "@/lib/portfolio/format";
import type { Project } from "@/lib/portfolio/schema";
import { ArrowRight } from "./icons";

type CompactProjectCardProps = {
  project: Project;
  openLabel: string;
  onOpen: () => void;
};

export function CompactProjectCard({ project, openLabel, onOpen }: CompactProjectCardProps) {
  return <article className="chat-project-card chat-project-compact" style={{ "--project-accent": project.accent } as React.CSSProperties}>
    <span>{formatProjectMeta(project.kicker, project.year)}</span>
    <button type="button" className="chat-card-primary-link" onClick={onOpen} aria-label={`${openLabel}: ${project.title}`}>{project.title} <ArrowRight /></button>
  </article>;
}
