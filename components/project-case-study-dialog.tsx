"use client";

import { useEffect, useId, useRef, useState } from "react";
import { formatCopy } from "@/lib/portfolio/copy";
import type { Project, SiteCopy } from "@/lib/portfolio/schema";
import { ArrowLeft, ArrowRight, ArrowUpRight, Message, Play } from "./icons";
import { ProjectCaseStudyContent } from "./project-case-study";
import { useMoreBelow } from "./use-more-below";

type ProjectCaseStudyDialogProps = {
  project: Project;
  copy: Pick<SiteCopy, "caseStudy" | "chat">;
  onClose: () => void;
  /** Hides the sheet and asks the chat a follow-up about this project. The sheet stays mounted, so the demo keeps its place. */
  onAsk?: (project: Project, fromDemo: boolean) => void;
  /** Hidden after an ask, until the visitor brings it back. */
  parked?: boolean;
  /** An earlier answer is still loading. The chat takes one question at a time, so Ask waits. */
  answering?: boolean;
  /** Opens straight into the demo, as the ▶ on a chat card does. */
  startInDemo?: boolean;
  /** Set on the text while this project's demo waits behind the chip: brings that demo back instead of starting another. */
  onResumeDemo?: () => void;
};

export function ProjectCaseStudyDialog({ project, copy, onClose, onAsk, parked = false, answering = false, startInDemo = false, onResumeDemo }: ProjectCaseStudyDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const scrollRef = useRef<HTMLDivElement>(null);
  const moreBelow = useMoreBelow(scrollRef, []);
  const poppedRef = useRef(false);
  const pressedOutsideRef = useRef(false);
  const parkingRef = useRef(false);
  const leavingRef = useRef(false);
  const demoRef = useRef<HTMLIFrameElement>(null);
  // The panel holds the keyboard until the demo has loaded: Escape pressed in a frame that is still empty would do nothing.
  const panelRef = useRef<HTMLElement>(null);
  const demoLoadedRef = useRef(false);
  // Firefox scrolls everything in a hidden frame back to the top, so an ask notes how far down each part of the demo was.
  const demoScrollRef = useRef<[Element, number][]>([]);
  // The bar repeats the title, and the way into the demo, only while the title is out of view.
  const [headingVisible, setHeadingVisible] = useState(true);
  // The demo widens the sheet and covers the text, which stays mounted so its scroll position survives.
  const [demoOpen, setDemoOpen] = useState(startInDemo && Boolean(project.demo));
  const demoOpenRef = useRef(demoOpen);
  const onResumeDemoRef = useRef(onResumeDemo);
  useEffect(() => {
    demoOpenRef.current = demoOpen;
    onResumeDemoRef.current = onResumeDemo;
  });
  // Opened straight into the demo from a chat card: one history step, so Back returns to the chat.
  // A reload reopens the sheet on its own history step, so it keeps whichever kind that step was.
  const directRef = useRef(demoOpen && (history.state?.caseStudy !== project.id || Boolean(history.state.direct)));

  useEffect(() => {
    const heading = document.getElementById(titleId);
    if (!heading || !scrollRef.current) return;
    const observer = new IntersectionObserver(([entry]) => setHeadingVisible(entry.isIntersecting), { root: scrollRef.current });
    observer.observe(heading);
    return () => observer.disconnect();
  }, [titleId]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (parked) return;
    poppedRef.current = false;
    leavingRef.current = false;
    if (dialog && !dialog.open) dialog.showModal();
    for (const [element, top] of demoScrollRef.current) element.scrollTop = top;
    // Back from an ask: the renderer's shape and the DeveloperRoyale match play on after "demo:resume"; the robot's run waits for Play.
    demoRef.current?.contentWindow?.postMessage("demo:resume", location.origin);
    // Start on the text, not Close, so Page Down and the arrow keys scroll it; a demo gets the keys itself.
    if (demoOpenRef.current) (demoLoadedRef.current ? demoRef : panelRef).current?.focus();
    else scrollRef.current?.focus();
    // A parked demo reopened by a card's ▶ goes back to the chat too, however it was first opened.
    if (startInDemo && history.state?.caseStudy !== project.id) directRef.current = true;
    // Brought back from its own text, or by the browser's Forward: that step says which kind it is.
    if (history.state?.caseStudy === project.id) directRef.current = Boolean(history.state.direct);
    // History steps of their own let Back leave the demo, then close the sheet, instead of leaving the site.
    if (directRef.current && demoOpenRef.current) {
      if (history.state?.caseStudy !== project.id) history.pushState({ caseStudy: project.id, demo: true, direct: true }, "");
    } else {
      if (history.state?.caseStudy !== project.id) history.pushState({ caseStudy: project.id }, "");
      if (demoOpenRef.current && !history.state?.demo) history.pushState({ caseStudy: project.id, demo: true }, "");
    }
    const onPopState = () => {
      leavingRef.current = false;
      if (history.state?.caseStudy === project.id) {
        if (history.state.demo && onResumeDemoRef.current) onResumeDemoRef.current();
        else setDemoOpen(Boolean(history.state.demo));
        return;
      }
      poppedRef.current = true;
      dialog?.close();
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [project.id, parked, startInDemo]);

  // Keyboard focus follows the view: into the demo when it opens, back to its button (the bar's, while the title is out of view) when it closes.
  const demoShownRef = useRef(demoOpen);
  useEffect(() => {
    if (demoShownRef.current === demoOpen) return;
    demoShownRef.current = demoOpen;
    if (demoOpen) (demoLoadedRef.current ? demoRef : panelRef).current?.focus();
    else {
      demoLoadedRef.current = false;
      const title = document.getElementById(titleId)?.getBoundingClientRect(), text = scrollRef.current?.getBoundingClientRect();
      const titleInView = title && text && title.bottom > text.top && title.top < text.bottom;
      const barButton = titleInView ? null : dialogRef.current?.querySelector<HTMLElement>(".cs-bar-demo");
      (barButton ?? dialogRef.current?.querySelector<HTMLElement>(".cs-demo-button"))?.focus({ preventScroll: true });
    }
  }, [demoOpen, titleId]);

  const closeDialog = () => dialogRef.current?.close();
  const openDemo = () => {
    if (onResumeDemo) return onResumeDemo();
    history.pushState({ caseStudy: project.id, demo: true }, "");
    setDemoOpen(true);
  };
  // Escape leaves the demo the way the browser's Back does. One step at a time: a second press before the first lands,
  // or while the sheet is on its way out, would go back twice.
  const leaveDemo = () => {
    if (leavingRef.current || poppedRef.current) return;
    leavingRef.current = true;
    history.back();
  };
  // The bar's back arrow always shows the case study, even when the visitor came straight to the demo.
  const showCaseStudy = () => {
    if (!directRef.current) return leaveDemo();
    directRef.current = false;
    history.replaceState({ caseStudy: project.id }, "");
    setDemoOpen(false);
  };
  const ask = () => {
    if (leavingRef.current) return; // Escape is still on its way out of the demo
    parkingRef.current = !onResumeDemo; // with its demo already waiting, the text just closes
    // A replay would keep running while hidden; the demo pauses itself on this message.
    demoRef.current?.contentWindow?.postMessage("demo:pause", location.origin);
    demoScrollRef.current = [...demoRef.current?.contentDocument?.querySelectorAll("*") ?? []].filter((element) => element.scrollTop).map((element) => [element, element.scrollTop]);
    closeDialog();
    onAsk?.(project, demoOpen);
  };

  return (
    <dialog
      ref={dialogRef}
      className="case-study-sheet"
      aria-labelledby={titleId}
      onCancel={(event) => {
        // Escape inside the demo leaves it the way Back does: to the text, or to the chat when a card opened the demo.
        if (!demoOpen) return;
        event.preventDefault();
        leaveDemo();
      }}
      onClose={() => {
        // Chrome closes the sheet on a second quick Escape, whatever onCancel says. The first is still on its way back, so wait for it.
        if (leavingRef.current && !parkingRef.current) {
          dialogRef.current?.showModal();
          return;
        }
        // Closed with the button, Escape or the backdrop: drop the sheet's history steps.
        if (!poppedRef.current && history.state?.caseStudy === project.id) history.go(history.state.demo && !history.state.direct ? -2 : -1);
        if (parkingRef.current) parkingRef.current = false;
        else onClose();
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
      <article ref={panelRef} tabIndex={-1} className={`cs-panel${moreBelow ? " has-more-below" : ""}${demoOpen ? " is-demo" : ""}`} style={{ "--project-accent": project.accent } as React.CSSProperties}>
        {demoOpen ? <button type="button" className="cs-demo-back" aria-label={copy.caseStudy.closeDemoLabel} onClick={showCaseStudy}><ArrowLeft /></button> : null}
        <p className={headingVisible && !demoOpen ? "cs-bar-title" : "cs-bar-title is-shown"} aria-hidden="true">{project.title}</p>
        {demoOpen && onAsk ? <button type="button" className="cs-demo-ask" disabled={answering} onClick={ask}><Message />{copy.caseStudy.askLabel}</button> : null}
        {!demoOpen && !headingVisible && project.demo ? <button type="button" className="cs-bar-demo" aria-label={copy.caseStudy.tryDemoLabel} onClick={openDemo}><Play /></button> : null}
        <button className="cs-close" type="button" aria-label={copy.caseStudy.closeLabel} onClick={closeDialog}>
          <span aria-hidden="true">×</span>
        </button>
        <div ref={scrollRef} className="cs-scroll" role="region" aria-labelledby={titleId} tabIndex={0}>
          <ProjectCaseStudyContent project={project} copy={copy} titleId={titleId} onTryDemo={openDemo} />
        </div>
        {demoOpen && project.demo ? <iframe
          ref={demoRef}
          className="cs-demo-frame"
          src={project.demo.pageUrl}
          title={formatCopy(copy.caseStudy.demoTitle, { project: project.title })}
          // The project picture holds the space until the demo draws its first frame.
          style={project.imageUrl ? { backgroundImage: `url("${project.imageUrl}")` } : undefined}
          // Out of reach until it can hear Escape, which never gets from inside the demo to the sheet.
          inert
          onLoad={(event) => {
            const frame = event.currentTarget;
            if (!frame.contentDocument) return; // the browser's own error page
            frame.inert = false;
            demoLoadedRef.current = true;
            if (parked) frame.contentWindow?.postMessage("demo:pause", location.origin); // asked before it could hear the first one
            else if (document.activeElement === panelRef.current) frame.focus();
            // The demo is same-origin, so listen there too, unless the demo used Escape itself (Atreides closes its rules with it).
            frame.contentWindow?.addEventListener("keydown", (key) => {
              if (key.key !== "Escape" || key.defaultPrevented) return;
              panelRef.current?.focus(); // the next press belongs to the page: Safari's engine can crash on a key in a frame being removed
              leaveDemo();
            });
            // "Try again" inside a demo loads it over.
            frame.contentWindow?.addEventListener("pagehide", () => {
              if (!frame.isConnected) return;
              frame.inert = true;
              demoLoadedRef.current = false;
              if (document.activeElement === frame || document.activeElement === document.body) panelRef.current?.focus();
            });
          }}
        /> : null}
        {onAsk || project.repoUrl ? <footer className="cs-footer">
          {onAsk ? <button type="button" disabled={answering} onClick={ask}>
            {copy.caseStudy.askLabel} <ArrowRight />
          </button> : null}
          {project.repoUrl ? <a href={project.repoUrl} target="_blank" rel="noreferrer">{copy.caseStudy.repositoryLabel} <ArrowUpRight /></a> : null}
        </footer> : null}
      </article>
    </dialog>
  );
}
