"use client";

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import type { ActionPayload } from "@a2ui/web_core/v0_9";
import type { ChatResponse } from "@/lib/chat/portfolio-chat";
import { ASSESS_ROLE_FIT_ACTION, CONTACT_CARD_ID, OPEN_CASE_STUDY_ACTION } from "@/lib/a2ui/protocol";
import { formatCopy } from "@/lib/portfolio/copy";
import { phoneHref } from "@/lib/portfolio/format";
import type { ChatContent } from "@/lib/portfolio/repo-content";
import type { Project } from "@/lib/portfolio/schema";
import { CompactProjectCard } from "./compact-project-card";
import { ContactButton } from "./contact-dialog";
import { ArrowRight, Play, Reset, Send } from "./icons";
import { ProjectCaseStudyDialog } from "./project-case-study-dialog";
import type { PortfolioA2uiEnvironment } from "./a2ui/portfolio-catalog";
import type { PortfolioA2uiProcessor } from "./a2ui/runtime";
import { useMoreBelow } from "./use-more-below";

type A2uiRuntime = typeof import("./a2ui/runtime");
let runtimePromise: Promise<A2uiRuntime | null> | undefined;
function loadRuntime() {
  return runtimePromise ??= import("./a2ui/runtime").catch(() => {
    runtimePromise = undefined;
    return null;
  });
}

type ChatEntry = {
  id: string;
  role: "user" | "assistant";
  content: string;
  surfaceId?: string;
  cardIds?: string[];
  hasRoleForm?: boolean;
  /** The answer is only a contact card, so its phone number should be in view. */
  showPhone?: boolean;
  followUps?: string[];
};

/** An opened case study. Its id keys the dialog, so a sheet keeps its demo's place while it is parked. */
type Sheet = { id: number; project: Project; startInDemo: boolean; askedFromDemo?: boolean };

const COMPOSER_MAX_LINES = 6;
const supportsFieldSizing = typeof CSS !== "undefined" && CSS.supports("field-sizing: content");

function fitComposer(textarea: HTMLTextAreaElement) {
  const style = getComputedStyle(textarea);
  const lineHeight = parseFloat(style.lineHeight) || 22;
  const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
  const border = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
  let contentHeight: number;
  if (textarea.value) {
    textarea.style.height = "auto";
    contentHeight = textarea.scrollHeight - padding;
  } else {
    // Measure the placeholder in its own (smaller) font.
    const placeholder = getComputedStyle(textarea, "::placeholder");
    const mirror = document.createElement("div");
    Object.assign(mirror.style, {
      position: "absolute",
      visibility: "hidden",
      whiteSpace: "pre-wrap",
      overflowWrap: "break-word",
      width: `${textarea.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)}px`,
      font: placeholder.font || style.font,
      lineHeight: placeholder.lineHeight || style.lineHeight,
      letterSpacing: placeholder.letterSpacing,
    });
    mirror.textContent = textarea.placeholder;
    document.body.appendChild(mirror);
    contentHeight = Math.max(mirror.offsetHeight, lineHeight);
    mirror.remove();
  }
  // Short screens keep more room for the conversation.
  const maxHeight = lineHeight * (window.innerHeight < 700 ? 4 : COMPOSER_MAX_LINES);
  textarea.style.height = `${Math.ceil(Math.min(contentHeight, maxHeight) + padding + border)}px`;
  textarea.style.overflowY = contentHeight > maxHeight ? "auto" : "hidden";
}

/**
 * Keeps a new answer in view while its cards load and render. The question
 * above it is aligned with the top of the log, unless that would push the
 * answer below the middle of the part the suggested questions leave clear, or
 * the log is scrolled to the end if both are shorter than the space below. With
 * `showPhone`, it scrolls further if the contact card's phone number would be
 * cut off or under the suggested questions. Following stops after a few
 * seconds or as soon as the visitor scrolls.
 */
function followAnswer(container: HTMLElement, entryId: string, showPhone = false) {
  const entry = container.querySelector<HTMLElement>(`[data-entry-id="${CSS.escape(entryId)}"]`);
  if (!entry) return;
  const question = entry.previousElementSibling?.classList.contains("chat-entry-user") ? entry.previousElementSibling : entry;
  let lastTarget = -1;
  const align = () => {
    const top = container.scrollTop - container.getBoundingClientRect().top;
    const questionTarget = question.getBoundingClientRect().top + top - 12;
    const clearHeight = container.clientHeight - parseFloat(getComputedStyle(container).scrollPaddingBottom);
    const answerTarget = entry.getBoundingClientRect().top + top - clearHeight / 2;
    const phone = showPhone ? entry.querySelector(".contact-card a[href^='tel:']") : null;
    const phoneTarget = phone ? phone.getBoundingClientRect().bottom + top - clearHeight + 28 : 0;
    const target = Math.min(Math.max(questionTarget, answerTarget, phoneTarget), container.scrollHeight - container.clientHeight);
    if (Math.abs(target - lastTarget) < 2) return;
    lastTarget = target;
    container.scrollTo({ top: target, behavior: "smooth" });
  };
  align();
  const observer = new ResizeObserver(align);
  observer.observe(entry);
  const stop = () => {
    observer.disconnect();
    clearTimeout(timeout);
    container.removeEventListener("wheel", stop);
    container.removeEventListener("touchstart", stop);
  };
  const timeout = setTimeout(stop, 4_000);
  container.addEventListener("wheel", stop, { passive: true });
  container.addEventListener("touchstart", stop, { passive: true });
  return stop;
}

/** Shows email addresses and Victor's number in a reply as links, however the model punctuates the number. */
function ReplyText({ text, phone }: { text: string; phone: string }) {
  // The lettered ending leaves out package versions like next@16.0.1, and the colon check leaves out git@github.com:user.
  const patterns = ["[A-Za-z0-9][\\w.+-]*@(?:[A-Za-z0-9-]+\\.)+[A-Za-z]{2,}(?![A-Za-z0-9]|:\\w)"];
  const digits = phone.replace(/\D/g, "").slice(-10);
  if (digits.length === 10) {
    const area = digits.slice(0, 3);
    const gap = "[ \\u00a0\\u202f.\\u2010-\\u2015-]*";
    patterns.push(`(?:\\+1${gap}|\\b1[ .\\u00a0\\u202f\\u2010-\\u2015-]?|\\b|(?=\\())(?:\\(${area}\\)|${area})${gap}${digits.slice(3, 6)}${gap}${digits.slice(6)}\\b`);
  }
  // The capture group keeps each match in the list, at the odd positions.
  return text.split(new RegExp(`(${patterns.join("|")})`)).map((part, index) => index % 2
    ? <a key={index} href={part.includes("@") ? `mailto:${part}` : phoneHref(phone)}>{part}</a>
    : part);
}

type PortfolioChatProps = {
  portfolio: ChatContent;
  maxMessageLength: number;
};

function initialMessages(welcome: string): ChatEntry[] {
  return [{
    id: "welcome",
    role: "assistant",
    content: welcome,
  }];
}

function EarlierEvidence({ copy, count, children }: {
  copy: ChatContent["copy"]["chat"];
  count: number;
  children: React.ReactNode;
}) {
  // Mount the compact cards only when someone expands this answer.
  const [hasOpened, setHasOpened] = useState(false);
  return <details className="chat-earlier-evidence" onToggle={() => setHasOpened(true)}>
    <summary>
      <span className="evidence-show">{formatCopy(copy.previousEvidence, { count })}</span>
      <span className="evidence-hide">{formatCopy(copy.hidePreviousEvidence, { count })}</span>
    </summary>
    {hasOpened && children}
  </details>;
}

export function PortfolioChat({ portfolio, maxMessageLength }: PortfolioChatProps) {
  const ownerName = portfolio.profile.name;
  const { welcome } = portfolio.chat;
  const copy = portfolio.copy.chat;
  const inputTooLong = formatCopy(copy.inputTooLong, { limit: maxMessageLength.toLocaleString("en-US") });
  const [hasInput, setHasInput] = useState(false);
  const [retryRequest, setRetryRequest] = useState<string | null>(null);
  const [inputError, setInputError] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>(() => initialMessages(welcome));
  const [sheet, setSheet] = useState<Sheet | null>(null);
  // After an ask, the sheet hides but stays mounted; the chip above the box brings it back where it was,
  // even after another project has been opened and closed.
  const [parked, setParked] = useState<Sheet | null>(null);
  const sheetIdRef = useRef(0);
  function openProject(project: Project, startInDemo = false) {
    const parkedCopy = parkedRef.current?.project.id === project.id ? parkedRef.current : null;
    // A parked project comes back where it was, from the chip, a card or an answer. Only ▶ on one parked at its text starts its demo.
    const comesBack = parkedCopy && (parkedCopy.askedFromDemo || !startInDemo);
    setSheet(comesBack ? { ...parkedCopy, startInDemo } : { id: ++sheetIdRef.current, project, startInDemo });
    if (parkedCopy) setParked(null);
  }
  // A sheet in view: an answer that arrives late doesn't replace the one the visitor went back to.
  const sheetShownRef = useRef(false);
  const parkedRef = useRef<Sheet | null>(null);
  useEffect(() => {
    sheetShownRef.current = Boolean(sheet);
    parkedRef.current = parked;
  });
  // The second press of a double-click lands on whatever the first one uncovered, like Start over behind Ask.
  // It counts only on the control that got the first.
  useEffect(() => {
    let pressed: Element | null = null;
    const onClick = (event: MouseEvent) => {
      const target = event.target as Element;
      const control = target.closest("button, a, summary") ?? target;
      if (event.detail < 2) pressed = control;
      else if (control !== pressed) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, []);
  const [interactive, setInteractive] = useState(false);
  const messagesRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const requestRef = useRef<AbortController | null>(null);
  const projects = useMemo(() => new Map(portfolio.projects.map((project) => [project.id, project])), [portfolio.projects]);
  // A2UI actions from rendered surfaces arrive here. The ref lets the
  // long-lived processor call the latest handler.
  const actionRef = useRef<(action: ActionPayload) => void>(() => {});
  const [runtime, setRuntime] = useState<A2uiRuntime | null>(null);
  const [processor, setProcessor] = useState<PortfolioA2uiProcessor | null>(null);
  const environment = useMemo<PortfolioA2uiEnvironment>(() => ({
    projects,
    experience: new Map(portfolio.experience.map((entry) => [entry.id, entry])),
    profile: portfolio.profile,
    copy,
    homeCopy: portfolio.copy.home,
    compact: false,
    openDemo: (projectId) => {
      const project = projects.get(projectId);
      if (project) openProject(project, true);
    },
  }), [projects, portfolio.experience, portfolio.profile, portfolio.copy.home, copy]);
  const moreBelow = useMoreBelow(messagesRef, [messages, loading]);
  const earlierEnvironment = useMemo<PortfolioA2uiEnvironment>(() => ({ ...environment, compact: true }), [environment]);

  useEffect(() => {
    let mounted = true;
    queueMicrotask(() => {
      if (!mounted) return;
      // Back navigation can restore the draft before hydration.
      const draft = composerRef.current?.value.trim() ?? "";
      setHasInput(Boolean(draft));
      if (draft.length > maxMessageLength) setInputError(inputTooLong);
      setInteractive(true);
    });
    return () => {
      mounted = false;
      requestRef.current?.abort();
      requestRef.current = null;
    };
  }, [inputTooLong, maxMessageLength]);

  useEffect(() => {
    // Touchscreens can't start loading the role-fit form by hovering over a prompt.
    if (!interactive || window.matchMedia("(hover: hover)").matches) return;
    if (window.requestIdleCallback) {
      const id = window.requestIdleCallback(loadRuntime, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(loadRuntime, 1000);
    return () => window.clearTimeout(id);
  }, [interactive]);

  useEffect(() => () => processor?.dispose(), [processor]);

  // A reload inside a case study, or the browser's Forward, lands on one of its history steps. Reopen it there,
  // so Back leaves it instead of stepping through them unseen.
  useEffect(() => {
    const reopen = () => {
      const state = history.state as { caseStudy?: string; demo?: boolean } | null;
      const project = state?.caseStudy ? projects.get(state.caseStudy) : undefined;
      if (project && !sheetShownRef.current) openProject(project, Boolean(state?.demo && project.demo));
    };
    queueMicrotask(reopen);
    window.addEventListener("popstate", reopen);
    return () => window.removeEventListener("popstate", reopen);
  }, [projects]);

  // The composer is disabled while a request runs, which drops focus. Give it
  // back when the request ends so the next question can be typed right away,
  // except on touch screens (it would pop the keyboard over the answer), while
  // a case study is open, or when the answer asks for the role-fit form.
  const wasLoadingRef = useRef(false);
  useEffect(() => {
    const finished = wasLoadingRef.current && !loading;
    wasLoadingRef.current = loading;
    if (!finished || sheet || messages.at(-1)?.hasRoleForm) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    composerRef.current?.focus({ preventScroll: true });
  }, [loading, sheet, messages]);

  // Older browsers need help fitting the text and placeholder when the width changes.
  useEffect(() => {
    const textarea = composerRef.current;
    if (!textarea || supportsFieldSizing) return;
    const resize = () => fitComposer(textarea);
    const observer = new ResizeObserver(resize);
    observer.observe(textarea.parentElement ?? textarea);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    actionRef.current = (action) => {
      if (action.name === OPEN_CASE_STUDY_ACTION) {
        const project = projects.get(String(action.context.projectId ?? ""));
        if (project) openProject(project);
        return;
      }
      if (action.name === ASSESS_ROLE_FIT_ACTION) {
        const role = String(action.context.role ?? "").trim();
        const priority = String(action.context.priority ?? "").trim();
        if (!role || !priority) return;
        void sendMessage(
          formatCopy(copy.roleFit.promptTemplate, { name: ownerName, role, priority }),
          `${copy.roleFit.leadIn} ${role} ${copy.roleFit.connector} ${priority}.`,
        );
      }
    };
  });

  useEffect(() => {
    if (messages.length === 1 && !loading) return;
    const container = messagesRef.current;
    if (!container) return;
    const last = messages.at(-1);
    if (!loading && last?.role === "assistant") return followAnswer(container, last.id, last.showPhone);
    container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  // Keep the draft in the field so typing doesn't re-render the conversation.
  function setInput(value: string) {
    const textarea = composerRef.current;
    if (!textarea) return;
    if (textarea.value !== value) textarea.value = value;
    setHasInput(Boolean(value.trim()));
    if (!supportsFieldSizing) fitComposer(textarea);
  }

  /** `closedProjectId` is a case study the visitor just left; the answer won't reopen it over itself. */
  async function sendMessage(rawMessage: string, rawDisplayMessage = rawMessage, closedProjectId?: string) {
    const message = rawMessage.trim();
    const displayMessage = rawDisplayMessage.trim();
    if (!message || requestRef.current) return;
    if (message.length > maxMessageLength) {
      setInputError(inputTooLong);
      return;
    }
    setInputError("");
    setRetryRequest(null);
    const controller = new AbortController();
    requestRef.current = controller;
    const userEntry: ChatEntry = { id: crypto.randomUUID(), role: "user", content: displayMessage };
    const history = messages.slice(-10).filter(({ id }) => id !== "welcome").map(({ role, content, cardIds }) => ({
      role,
      content,
      presentedProjectIds: (cardIds ?? []).slice(0, 4),
    }));
    const turn = [...messages, userEntry];
    setMessages(turn);
    setInput("");
    setLoading(true);

    let reply: ChatEntry | undefined;
    try {
      // Overlap the renderer download with the request. Plain replies work even if it fails.
      const pendingRuntime = loadRuntime();
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Only role-fit checks, and retries of them, show different text than they send.
        body: JSON.stringify({ message, history, roleFit: message !== displayMessage }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`Chat request failed (${response.status})`);
      const result = (await response.json()) as ChatResponse;
      if (requestRef.current !== controller) return;
      reply = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: result.message,
        followUps: result.followUps,
      };
      // Let visitors read the answer while the first set of cards loads.
      if (!result.surface || !runtime) setMessages([...turn, reply]);
      const loaded = result.surface && (runtime ?? await pendingRuntime);
      if (requestRef.current !== controller) return;

      const selectedProject = result.openProjectId && result.openProjectId !== closedProjectId ? projects.get(result.openProjectId) : undefined;
      if (selectedProject && !sheetShownRef.current) openProject(selectedProject);
      if (!result.surface || !loaded) return;

      if (!runtime) setRuntime(loaded);
      const target = processor ?? loaded.createPortfolioProcessor((action) => actionRef.current(action));
      if (!processor) setProcessor(target);
      target.process(result.surface.messages);
      setMessages([...turn, {
        ...reply,
        surfaceId: result.surface.surfaceId,
        cardIds: result.cardIds,
        hasRoleForm: result.hasRoleForm,
        showPhone: message === displayMessage && result.cardIds.join() === CONTACT_CARD_ID,
      }]);
    } catch {
      if (controller.signal.aborted || requestRef.current !== controller) return;
      // A rendering error shouldn't discard a delivered answer or claim we showed its cards.
      if (reply) {
        setMessages([...turn, reply]);
        return;
      }
      // Put the question back in the box so Enter retries it.
      setMessages(messages);
      setInput(displayMessage);
      setRetryRequest(message === displayMessage ? null : message);
      setInputError(copy.errorMessage);
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setLoading(false);
      }
    }
  }

  // The starters on the welcome screen, then the latest answer's follow-ups.
  const lastEntry = messages.at(-1);
  const suggestions = messages.length === 1 && lastEntry?.id === "welcome" ? portfolio.chat.starterPrompts
    : !loading && lastEntry?.role === "assistant" ? lastEntry.followUps ?? [] : [];
  const hasSuggestions = suggestions.length > 0;
  const suggestionsRef = useRef<HTMLDivElement>(null);
  // The row floats over the conversation, so the log grows by its height and the last message can scroll clear of it.
  // A layout effect, so the log has grown before followAnswer works out how far to scroll.
  useLayoutEffect(() => {
    const row = suggestionsRef.current, log = messagesRef.current;
    if (!row || !log) return;
    const makeRoom = () => log.style.setProperty("--suggestions-height", `${row.offsetHeight}px`);
    makeRoom();
    const observer = new ResizeObserver(makeRoom);
    observer.observe(row);
    return () => {
      observer.disconnect();
      log.style.removeProperty("--suggestions-height");
    };
  }, [hasSuggestions]);

  function resetConversation() {
    requestRef.current?.abort();
    requestRef.current = null;
    setLoading(false);
    setMessages(initialMessages(welcome));
    setProcessor(null);
    setSheet(null);
    setParked(null);
    setInput("");
    setRetryRequest(null);
    setInputError("");
    messagesRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    keepFocusInChat();
  }

  // Start over disappears when pressed, and a case study the chat opened has no card to return focus to.
  // Touch screens get the log instead of the box so the keyboard doesn't cover the conversation.
  function keepFocusInChat() {
    requestAnimationFrame(() => {
      // A click in the log while the answer loads leaves focus there, so only a card or button keeps it.
      if (document.activeElement !== document.body && document.activeElement !== messagesRef.current) return;
      const target = window.matchMedia("(pointer: fine)").matches ? composerRef.current : messagesRef.current;
      target?.focus({ preventScroll: true });
    });
  }

  return <>
    <section id="portfolio-chat" className={moreBelow ? "portfolio-chat-panel has-more-below" : "portfolio-chat-panel"} aria-labelledby="chat-name" aria-busy={loading}>
      <header>
        <div>
          <Image className="chat-profile-photo" src={portfolio.profile.photoUrl} alt="" width={42} height={42} preload />
          <div>
            <h1 id="chat-name">{copy.title}</h1>
            <p className="chat-role-line">{portfolio.profile.roleLine}</p>
          </div>
        </div>
        {messages.length > 1 ? <button className="chat-reset" type="button" onClick={resetConversation}><Reset /><span>{copy.resetLabel}</span></button> : null}
      </header>
      <div
        ref={messagesRef}
        className="chat-messages"
        role="log"
        aria-label={copy.historyLabel}
        aria-live="polite"
        tabIndex={0}
      >
        {messages.map((entry, entryIndex) => (
          <div className={`chat-entry chat-entry-${entry.role}`} key={entry.id} data-entry-id={entry.id}>
            <div className="chat-bubble">{entry.role === "assistant" ? <ReplyText text={entry.content} phone={portfolio.profile.phone} /> : entry.content}</div>
            {entry.id === "welcome" && messages.length === 1 ? (
              <section className="chat-featured" aria-labelledby="chat-featured-title">
                <h2 id="chat-featured-title" className="sr-only">{copy.featuredLabel}</h2>
                <div className="chat-featured-grid">
                  {portfolio.projects.map((project) => (
                    <CompactProjectCard key={project.id} project={project} openLabel={copy.openCaseStudyLabel} onOpen={() => openProject(project)} picture />
                  ))}
                </div>
              </section>
            ) : null}
            {entry.surfaceId && runtime && processor ? entryIndex < messages.length - 1 ? entry.hasRoleForm ? null : (
              <EarlierEvidence copy={copy} count={entry.cardIds?.length ?? 0}>
                <runtime.AnswerSurface processor={processor} surfaceId={entry.surfaceId} environment={earlierEnvironment} />
              </EarlierEvidence>
            ) : <runtime.AnswerSurface processor={processor} surfaceId={entry.surfaceId} environment={environment} /> : null}
          </div>
        ))}
        {loading && <div className="chat-entry chat-entry-assistant"><div className="chat-bubble chat-thinking" role="status"><span>{copy.thinkingLabel}</span><span className="chat-thinking-dots" aria-hidden="true"><i /><i /><i /></span></div></div>}
      </div>
      <form className="chat-composer" onSubmit={(event) => {
        event.preventDefault();
        const input = composerRef.current?.value ?? "";
        void sendMessage(retryRequest ?? input, input);
      }}>
        {/* Suggested questions ride on the composer, over the end of the conversation, so they stay in view. */}
        {suggestions.length ? (
          <div ref={suggestionsRef} className="chat-suggestions" role="group" aria-label={copy.followUpsLabel} onPointerEnter={loadRuntime} onFocus={loadRuntime}>
            {suggestions.map((question) => (
              <button key={question} type="button" onClick={() => void sendMessage(question)}>{question}</button>
            ))}
          </div>
        ) : null}
        {parked ? <div className="chat-dock">
          <button type="button" className="chat-dock-open" onClick={() => openProject(parked.project)} aria-label={`${copy.reopenLabel}: ${parked.project.title}`}>
            <span className="chat-dock-picture">
              {parked.project.imageUrl ? <Image src={parked.project.imageUrl} alt="" width={1280} height={720} sizes="64px" /> : null}
              {parked.askedFromDemo ? <Play /> : null}
            </span>
            <span className="chat-dock-title">{parked.project.title}</span>
            <ArrowRight />
          </button>
          <button type="button" className="chat-dock-close" aria-label={copy.dismissReopenLabel} onClick={() => { setParked(null); keepFocusInChat(); }}><span aria-hidden="true">×</span></button>
        </div> : null}
        <label className="sr-only" htmlFor="portfolio-question">{copy.inputLabel}</label>
        <textarea
          ref={composerRef}
          id="portfolio-question"
          onFocus={loadRuntime}
          onChange={(event) => { setInput(event.target.value); setRetryRequest(null); setInputError(event.target.value.trim().length > maxMessageLength ? inputTooLong : ""); }}
          aria-invalid={Boolean(inputError)}
          aria-describedby={inputError ? "chat-input-error" : undefined}
          placeholder={copy.placeholder}
          rows={1}
          disabled={!interactive || loading}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey) return;
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }}
        />
        <button type="submit" disabled={!interactive || loading || !hasInput} aria-label={copy.sendLabel}><Send /></button>
      </form>
      {inputError ? <div id="chat-input-error" className="chat-input-error" role="alert">
        {inputError.split("{contact}").map((part, index) => <Fragment key={index}>
          {index ? <ContactButton profile={portfolio.profile} copy={portfolio.copy.home} className="chat-error-contact">{copy.errorContactLabel}</ContactButton> : null}
          {part}
        </Fragment>)}
      </div> : null}
      <div className="chat-disclaimer">
        {copy.disclaimer} <ContactButton profile={portfolio.profile} copy={portfolio.copy.home} className="chat-disclaimer-contact">{copy.disclaimerContactLabel}</ContactButton>
      </div>
    </section>
    {/* Oldest first, so parking or reopening a sheet never moves its demo frame, which would reload it. */}
    {[sheet, parked].filter((entry) => entry !== null).sort((a, b) => a.id - b.id).map((entry) => (
      <ProjectCaseStudyDialog
        key={entry.id}
        project={entry.project}
        copy={portfolio.copy}
        onClose={() => { setSheet(null); keepFocusInChat(); }}
        parked={entry === parked}
        answering={loading}
        startInDemo={entry.startInDemo}
        onAsk={(project, askedFromDemo) => {
          setParked({ ...entry, askedFromDemo, startInDemo: false });
          setSheet(null);
          const prompt = formatCopy(portfolio.copy.caseStudy.askPrompt, { project: project.title });
          void sendMessage(prompt, prompt, project.id);
        }}
      />
    ))}
  </>;
}
