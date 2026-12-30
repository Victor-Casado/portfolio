import Image from "next/image";
import { formatProjectMeta } from "@/lib/portfolio/format";
import type { Project } from "@/lib/portfolio/schema";
import { ArrowRight } from "./icons";

type CompactProjectCardProps = {
  project: Project;
  openLabel: string;
  onOpen: () => void;
  /** Shows the project picture above the title, in place of the kicker line. */
  picture?: boolean;
};

export function CompactProjectCard({ project, openLabel, onOpen, picture = false }: CompactProjectCardProps) {
  const showPicture = picture && Boolean(project.imageUrl);
  return <article className={showPicture ? "chat-project-card chat-project-compact has-picture" : "chat-project-card chat-project-compact"} style={{ "--project-accent": project.accent } as React.CSSProperties} data-project={project.id}>
    {showPicture ? <Image src={project.imageUrl} alt={project.imageAlt} width={1280} height={720} sizes="(max-width: 600px) 46vw, 300px" loading="eager" />
      : <span>{formatProjectMeta(project.kicker, project.year)}</span>}
    <button type="button" className="chat-card-primary-link" onClick={onOpen} aria-label={`${openLabel}: ${project.title}`}>{project.title} <ArrowRight /></button>
  </article>;
}
