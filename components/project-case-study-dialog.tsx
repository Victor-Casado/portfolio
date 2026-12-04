"use client";

import { useEffect, useId, useRef } from "react";
import type { Project, SiteCopy } from "@/lib/portfolio/schema";
import { ArrowRight } from "./icons";
import { ProjectCaseStudyContent } from "./project-case-study";

type ProjectCaseStudyDialogProps = {
  project: Project;
  copy: SiteCopy;
  onClose: () => void;
  /** Closes the sheet and asks the chat a follow-up about this project. */
  onAsk?: (project: Project) => void;
};

export function ProjectCaseStudyDialog({ project, copy, onClose, onAsk }: ProjectCaseStudyDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const closeDialog = () => dialogRef.current?.close();

  return (
    <dialog
      ref={dialogRef}
      className="case-study-sheet"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) closeDialog();
      }}
    >
      <article className="cs-panel" style={{ "--project-accent": project.accent } as React.CSSProperties}>
        <p className="cs-bar-title" aria-hidden="true">{project.title}</p>
        <button className="cs-close" type="button" aria-label={copy.caseStudy.closeLabel} onClick={closeDialog}>
          <span aria-hidden="true">×</span>
        </button>
        <div className="cs-scroll">
          <ProjectCaseStudyContent project={project} copy={copy} titleId={titleId} />
        </div>
        {onAsk ? <footer className="cs-footer">
          <button type="button" onClick={() => { closeDialog(); onAsk(project); }}>
            {copy.caseStudy.askLabel} <ArrowRight />
          </button>
        </footer> : null}
      </article>
    </dialog>
  );
}
