import Image from "next/image";
import { formatProjectMeta } from "@/lib/portfolio/format";
import type { Project } from "@/lib/portfolio/schema";
import { ArrowRight } from "./icons";

type CompactProjectCardProps = {
  project: Project;
  openLabel: string;
  onOpen: () => void;
  /** Shows the project picture beside the title. */
  picture?: boolean;
};

export function CompactProjectCard({ project, openLabel, onOpen, picture = false }: CompactProjectCardProps) {
  const showPicture = picture && Boolean(project.imageUrl);
  return <article className={showPicture ? "chat-project-card chat-project-compact has-picture" : "chat-project-card chat-project-compact"} style={{ "--project-accent": project.accent } as React.CSSProperties}>
    {showPicture ? <Image src={project.imageUrl} alt={project.imageAlt} width={160} height={90} sizes="88px" /> : null}
    <span>{formatProjectMeta(project.kicker, project.year)}</span>
    <button type="button" className="chat-card-primary-link" onClick={onOpen} aria-label={`${openLabel}: ${project.title}`}>{project.title} <ArrowRight /></button>
  </article>;
}
