"use client";

import { useEffect, useId, useRef } from "react";
import type { Project, SiteCopy } from "@/lib/portfolio/schema";
import { ArrowRight } from "./icons";
import { ProjectCaseStudyContent } from "./project-case-study";
import { useMoreBelow } from "./use-more-below";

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
  const scrollRef = useRef<HTMLDivElement>(null);
  const moreBelow = useMoreBelow(scrollRef, []);
  const poppedRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    // Start on the text, not Close, so Page Down and the arrow keys scroll it.
    scrollRef.current?.focus();
    // A history step of its own lets Back close the sheet instead of leaving the site.
    if (history.state?.caseStudy !== project.id) history.pushState({ caseStudy: project.id }, "");
    const onPopState = () => {
      poppedRef.current = true;
      dialog?.close();
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [project.id]);

  const closeDialog = () => dialogRef.current?.close();

  return (
    <dialog
      ref={dialogRef}
      className="case-study-sheet"
      aria-labelledby={titleId}
      onClose={() => {
        // Closed with the button, Escape or the backdrop: drop the sheet's history step.
        if (!poppedRef.current && history.state?.caseStudy === project.id) history.back();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) closeDialog();
      }}
    >
      <article className={moreBelow ? "cs-panel has-more-below" : "cs-panel"} style={{ "--project-accent": project.accent } as React.CSSProperties}>
        <p className="cs-bar-title" aria-hidden="true">{project.title}</p>
        <button className="cs-close" type="button" aria-label={copy.caseStudy.closeLabel} onClick={closeDialog}>
          <span aria-hidden="true">×</span>
        </button>
        <div ref={scrollRef} className="cs-scroll" tabIndex={-1}>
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
