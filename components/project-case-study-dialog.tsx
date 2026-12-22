"use client";

import { useEffect, useId, useRef, useState } from "react";
import { formatCopy } from "@/lib/portfolio/copy";
import type { Project, SiteCopy } from "@/lib/portfolio/schema";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "./icons";
import { ProjectCaseStudyContent } from "./project-case-study";
import { useMoreBelow } from "./use-more-below";

type ProjectCaseStudyDialogProps = {
  project: Project;
  copy: Pick<SiteCopy, "caseStudy" | "chat">;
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
  const pressedOutsideRef = useRef(false);
  // The bar repeats the title only once the heading has scrolled away.
  const [headingVisible, setHeadingVisible] = useState(true);
  // The demo widens the sheet and covers the text, which stays mounted so its scroll position survives.
  const [demoOpen, setDemoOpen] = useState(false);

  useEffect(() => {
    const heading = document.getElementById(titleId);
    if (!heading || !scrollRef.current) return;
    const observer = new IntersectionObserver(([entry]) => setHeadingVisible(entry.isIntersecting), { root: scrollRef.current });
    observer.observe(heading);
    return () => observer.disconnect();
  }, [titleId]);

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
      onPointerDown={(event) => {
        pressedOutsideRef.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        // Only a fresh press outside the card closes it. A text selection released outside also lands here,
        // and so does the second click of the double-click that opened it.
        if (event.detail < 2 && pressedOutsideRef.current && event.target === event.currentTarget) closeDialog();
      }}
    >
      <article className={`cs-panel${moreBelow ? " has-more-below" : ""}${demoOpen ? " is-demo" : ""}`} style={{ "--project-accent": project.accent } as React.CSSProperties}>
        {demoOpen ? <button type="button" className="cs-demo-back" aria-label={copy.caseStudy.closeDemoLabel} onClick={() => setDemoOpen(false)}><ArrowLeft /></button>
          : <p className={headingVisible ? "cs-bar-title" : "cs-bar-title is-shown"} aria-hidden="true">{project.title}</p>}
        <button className="cs-close" type="button" aria-label={copy.caseStudy.closeLabel} onClick={closeDialog}>
          <span aria-hidden="true">×</span>
        </button>
        <div ref={scrollRef} className="cs-scroll" role="region" aria-labelledby={titleId} tabIndex={0}>
          <ProjectCaseStudyContent project={project} copy={copy} titleId={titleId} onTryDemo={() => setDemoOpen(true)} />
        </div>
        {demoOpen && project.demo ? <iframe className="cs-demo-frame" src={project.demo.pageUrl} title={formatCopy(copy.caseStudy.demoTitle, { project: project.title })} /> : null}
        {onAsk || project.repoUrl ? <footer className="cs-footer">
          {onAsk ? <button type="button" onClick={() => { closeDialog(); onAsk(project); }}>
            {copy.caseStudy.askLabel} <ArrowRight />
          </button> : null}
          {project.repoUrl ? <a href={project.repoUrl} target="_blank" rel="noreferrer">{copy.caseStudy.repositoryLabel} <ArrowUpRight /></a> : null}
        </footer> : null}
      </article>
    </dialog>
  );
}
