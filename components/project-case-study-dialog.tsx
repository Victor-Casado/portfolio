"use client";

import { useEffect, useId, useRef } from "react";
import type { Project, SiteCopy } from "@/lib/portfolio/schema";
import { ProjectCaseStudyContent } from "./project-case-study";

type ProjectCaseStudyDialogProps = {
  project: Project;
  copy: SiteCopy;
  onClose: () => void;
};

export function ProjectCaseStudyDialog({
  project,
  copy,
  onClose,
}: ProjectCaseStudyDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  function closeDialog() {
    dialogRef.current?.close();
  }

  return (
    <dialog
      ref={dialogRef}
      className="case-study-modal"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) closeDialog();
      }}
    >
      <div className="case-study-modal-shell">
        <button
          className="case-study-modal-close"
          type="button"
          aria-label={copy.caseStudy.closeLabel}
          onClick={closeDialog}
        >
          <span aria-hidden="true">×</span>
        </button>
        <article
          className="case-study case-study-modal-content"
          style={{ "--project-accent": project.accent } as React.CSSProperties}
        >
          <ProjectCaseStudyContent project={project} copy={copy} titleId={titleId} />
        </article>
      </div>
    </dialog>
  );
}
