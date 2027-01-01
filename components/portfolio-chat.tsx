"use client";

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import type { ActionPayload } from "@a2ui/web_core/v0_9";
import type { ChatResponse } from "@/lib/chat/portfolio-chat";
import { track } from "@/lib/analytics";
import { ASSESS_ROLE_FIT_ACTION, CONTACT_CARD_ID, OPEN_CASE_STUDY_ACTION } from "@/lib/a2ui/protocol";
import { formatCopy } from "@/lib/portfolio/copy";
import { phoneHref } from "@/lib/portfolio/format";
import type { ChatContent } from "@/lib/portfolio/repo-content";
import type { Project } from "@/lib/portfolio/schema";
import { CompactProjectCard } from "./compact-project-card";
import { ContactButton, openContactDialog } from "./contact-dialog";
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

type FailedRetry = {
  message: string;
  displayMessage: string;
};

type ChatEntry = {
  id: string;
  role: "user" | "assistant";
  content: string;
  surfaceId?: string;
  cardIds?: string[];
  hasRoleForm?: boolean;
  /** The answer is only a contact card, so its phone number should be in view. */
  showPhone?: boolean;
  failed?: FailedRetry;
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
function followAnswer(container: HTMLElement, entryId: string, showPhone = false, showForm = false) {
  const entry = container.querySelector<HTMLElement>(`[data-entry-id="${CSS.escape(entryId)}"]`);
  if (!entry) return;
  const question = entry.previousElementSibling?.classList.contains("chat-entry-user") ? entry.previousElementSibling : entry;
  let lastTarget = -1;
  const align = () => {
    const top = container.scrollTop - container.getBoundingClientRect().top;
    const questionTarget = question.getBoundingClientRect().top + top - 12;
    const clearHeight = container.clientHeight - parseFloat(getComputedStyle(container).scrollPaddingBottom);
    const answerTarget = entry.getBoundingClientRect().top + top - clearHeight / 2;
    const form = showForm ? entry.querySelector(".role-fit-form") : null;
    const firstField = form?.querySelector(".role-fit-mad-lib textarea") ?? form;
    const phone = showPhone ? entry.querySelector(".contact-card a[href^='tel:']") : null;
    const phoneTarget = phone ? phone.getBoundingClientRect().bottom + top - clearHeight + 28 : 0;
    const formBottom = form ? form.getBoundingClientRect().bottom + top - clearHeight + 28 : 0;
    const formMaxTop = firstField ? firstField.getBoundingClientRect().top + top - 12 : Number.POSITIVE_INFINITY;
    const formTarget = form ? Math.min(formBottom, formMaxTop) : 0;
    const target = Math.min(Math.max(questionTarget, answerTarget, phoneTarget, formTarget), container.scrollHeight - container.clientHeight);
    if (Math.abs(target - lastTarget) < 2) return;
    lastTarget = target;
    container.scrollTo({ top: target, behavior: "smooth" });
  };
  return observeScrollTarget(container, [entry], align);
}

/** Keeps the scroll position updated while cards render or re-expand, stopping as soon as the visitor interacts. */
function observeScrollTarget(container: HTMLElement, elements: Element[], align: () => void) {
  const interactions = ["wheel", "touchstart", "pointerdown", "keydown", "input"];
  align();
  const observer = new ResizeObserver(align);
  for (const el of elements) observer.observe(el);
  const stop = () => {
    observer.disconnect();
    clearTimeout(timeout);
    for (const type of interactions) container.removeEventListener(type, stop);
  };
  const timeout = setTimeout(stop, 4_000);
  for (const type of interactions) container.addEventListener(type, stop, { passive: true });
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

function questionTop(container: HTMLElement | null, entryId: string) {
  return container?.querySelector(`[data-entry-id="${CSS.escape(entryId)}"]`)?.getBoundingClientRect().top;
}

export function PortfolioChat({ portfolio, maxMessageLength }: PortfolioChatProps) {
  const ownerName = portfolio.profile.name;
  const { welcome } = portfolio.chat;
  const copy = portfolio.copy.chat;
  const inputTooLong = formatCopy(copy.inputTooLong, { limit: maxMessageLength.toLocaleString("en-US") });
  const [hasInput, setHasInput] = useState(false);
  const [isTooLong, setIsTooLong] = useState(false);
  const [retryRequest, setRetryRequest] = useState<string | null>(null);
  const [requestError, setRequestError] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>(() => initialMessages(welcome));
  const [sheet, setSheet] = useState<Sheet | null>(null);
  // After an ask, the sheet hides but stays mounted; the chip above the box brings it back where it was,
  // even after another project has been opened and closed.
  const [parked, setParked] = useState<Sheet | null>(null);
  const sheetIdRef = useRef(0);
  // A parked project comes back where it was, unless one view is asked for: ▶ on one parked at its text starts its demo,
  // and "Open case study" shows the text while a parked demo keeps its place behind the chip.
  function openProject(project: Project, view?: "demo" | "text") {
    const parkedCopy = parkedRef.current?.project.id === project.id ? parkedRef.current : null;
    const demoWaits = view === "text" && parkedCopy?.askedFromDemo;
    const comesBack = parkedCopy && !demoWaits && (parkedCopy.askedFromDemo || view !== "demo");
    const startInDemo = view === "demo";
    setSheet(comesBack ? { ...parkedCopy, startInDemo } : { id: ++sheetIdRef.current, project, startInDemo });
    if (parkedCopy && !demoWaits) setParked(null);
  }
  const demoWaitsFor = (entry: Sheet) => Boolean(parked?.askedFromDemo && entry !== parked && entry.project.id === parked.project.id);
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
  const contactDialogRef = useRef<HTMLDialogElement>(null);
  const requestRef = useRef<{ controller: AbortController; turnId: string; answered: boolean } | null>(null);
  const restoredDraftRef = useRef<string | null>(null);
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
    openDemo: (projectId) => {
      const project = projects.get(projectId);
      if (project) openProject(project, "demo");
    },
    openContact: () => openContactDialog(contactDialogRef.current),
  }), [projects, portfolio.experience, portfolio.profile, portfolio.copy.home, copy]);
  const moreBelow = useMoreBelow(messagesRef, [messages, loading]);

  useEffect(() => {
    let mounted = true;
    queueMicrotask(() => {
      if (!mounted) return;
      // Back navigation can restore the draft before hydration.
      const draft = composerRef.current?.value.trim() ?? "";
      setHasInput(Boolean(draft));
      setIsTooLong(draft.length > maxMessageLength);
      setInteractive(true);
    });
    // Closing or reloading the page skips the cleanup below.
    const onPageHide = () => {
      const request = requestRef.current;
      if (request && !request.answered) track("chat_cancelled", { turn_id: request.turnId }, true);
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      mounted = false;
      window.removeEventListener("pagehide", onPageHide);
      const request = requestRef.current;
      if (request && !request.answered) track("chat_cancelled", { turn_id: request.turnId });
      request?.controller.abort();
      requestRef.current = null;
    };
  }, [maxMessageLength]);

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
      if (project && !sheetShownRef.current) openProject(project, state?.demo && project.demo ? "demo" : "text");
    };
    queueMicrotask(reopen);
    window.addEventListener("popstate", reopen);
    return () => window.removeEventListener("popstate", reopen);
  }, [projects]);

  // Give focus back to the box when an answer ends (or focus a new role-fit form),
  // unless on touch, in a case study, or once focus is elsewhere.
  const wasLoadingRef = useRef(false);
  useEffect(() => {
    const finished = wasLoadingRef.current && !loading;
    wasLoadingRef.current = loading;
    if (!finished || sheet) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const isUnclaimedFocus = () => {
      const el = document.activeElement;
      // Clicking the log focuses it too, but only a keyboard user means to stay there.
      return el === document.body || el === composerRef.current
        || (el === messagesRef.current && !el?.matches(":focus-visible"));
    };
    if (!isUnclaimedFocus()) return;
    if (messages.at(-1)?.hasRoleForm) {
      if (!composerRef.current?.value.trim()) {
        const frame = requestAnimationFrame(() => {
          if (composerRef.current?.value.trim() || !isUnclaimedFocus()) return;
          const fields = Array.from(messagesRef.current?.querySelectorAll<HTMLTextAreaElement>(".role-fit-mad-lib textarea") ?? []);
          (fields.find((field) => !field.value.trim()) ?? fields[0])?.focus({ preventScroll: true });
        });
        return () => cancelAnimationFrame(frame);
      }
      return;
    }
    if (document.activeElement !== composerRef.current) {
      composerRef.current?.focus({ preventScroll: true });
    }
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
        if (project) openProject(project, "text");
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

  // A new answer removes the previous answer's cards above it. Scroll by the height they took up so the question doesn't jump.
  const answeredQuestionRef = useRef<{ id: string; top?: number } | null>(null);
  useLayoutEffect(() => {
    const answered = answeredQuestionRef.current;
    answeredQuestionRef.current = null;
    if (answered?.top === undefined) return;
    const top = questionTop(messagesRef.current, answered.id);
    if (top !== undefined) messagesRef.current?.scrollBy({ top: top - answered.top, behavior: "instant" });
  }, [messages]);

  useEffect(() => {
    if (messages.length === 1 && !loading) return;
    const container = messagesRef.current;
    if (!container) return;
    const last = messages.at(-1);
    if (!loading && last?.role === "assistant") return followAnswer(container, last.id, last.showPhone, last.hasRoleForm);
    if (!loading && last?.failed) {
      let lastHeight = -1;
      return observeScrollTarget(container, Array.from(container.children), () => {
        if (container.scrollHeight === lastHeight) return;
        lastHeight = container.scrollHeight;
        container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
      });
    }
    container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  // Keep the draft in the field so typing doesn't re-render the conversation.
  function setInput(value: string) {
    const textarea = composerRef.current;
    if (!textarea) return;
    if (textarea.value !== value) textarea.value = value;
    const length = value.trim().length;
    setHasInput(length > 0);
    setIsTooLong(length > maxMessageLength);
    if (!supportsFieldSizing) fitComposer(textarea);
  }

  /** `closedProjectId` is a case study the visitor just left; the answer won't reopen it over itself. */
  async function sendMessage(rawMessage: string, rawDisplayMessage = rawMessage, closedProjectId?: string, fromComposer = false, retryEntryId?: string) {
    const message = rawMessage.trim();
    const displayMessage = rawDisplayMessage.trim();
    if (!message || requestRef.current) return;
    if (message.length > maxMessageLength) return;

    const currentDraft = composerRef.current?.value.trim() ?? "";
    const hasMatchingRestored = restoredDraftRef.current !== null
      && currentDraft === restoredDraftRef.current.trim()
      && currentDraft === displayMessage;
    if (fromComposer || hasMatchingRestored) {
      setInput("");
      restoredDraftRef.current = null;
      setRetryRequest(null);
    }
    const controller = new AbortController();
    const turnId = crypto.randomUUID();
    requestRef.current = { controller, turnId, answered: false };
    const baseMessages = retryEntryId
      ? messages.filter((entry) => entry.id !== retryEntryId)
      : messages.filter((entry) => !(entry.failed && entry.content === displayMessage));
    setRequestError("");
    const userEntry: ChatEntry = { id: turnId, role: "user", content: displayMessage };
    track("chat_submitted", {
      turn_id: turnId,
      question: displayMessage,
      role_fit: message !== displayMessage,
      origin: retryEntryId || (fromComposer && hasMatchingRestored) ? "retry"
        : closedProjectId ? "project" : fromComposer ? "composer"
        : message !== displayMessage ? "role_fit" : messages.every((entry) => entry.id === "welcome" || entry.failed) ? "starter" : "follow_up",
      project_id: closedProjectId,
    });
    const history = baseMessages
      .filter(({ id, failed }) => id !== "welcome" && !failed)
      .slice(-10)
      .map(({ role, content, cardIds }) => ({
        role,
        content,
        presentedProjectIds: (cardIds ?? []).slice(0, 4),
      }));
    const turn = [...baseMessages, userEntry];
    setMessages(turn);
    setLoading(true);
    // Keep desktop focus in the box so Send/starter clicks don't drop it while loading; blur on touch so the keyboard clears for the answer.
    if (window.matchMedia("(pointer: fine)").matches) {
      if (!sheet) composerRef.current?.focus({ preventScroll: true });
    } else if (document.activeElement === composerRef.current) {
      composerRef.current?.blur();
    }

    let reply: ChatEntry | undefined;
    let status: number | undefined;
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
      status = response.status;
      if (!response.ok) throw new Error(`Chat request failed (${response.status})`);
      const result = (await response.json()) as ChatResponse;
      if (requestRef.current?.controller !== controller) return;
      requestRef.current.answered = true;
      track("chat_answered", {
        turn_id: turnId,
        answer: result.message,
        source: result.source,
        follow_ups: result.followUps,
        suggested_project_id: result.openProjectId,
      });
      reply = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: result.message,
        followUps: result.followUps,
      };
      answeredQuestionRef.current = { id: userEntry.id, top: questionTop(messagesRef.current, userEntry.id) };
      // Let visitors read the answer while the first set of cards loads.
      if (!result.surface || !runtime) setMessages([...turn, reply]);
      const loaded = result.surface && (runtime ?? await pendingRuntime);
      if (requestRef.current?.controller !== controller) return;

      const selectedProject = result.openProjectId && result.openProjectId !== closedProjectId ? projects.get(result.openProjectId) : undefined;
      // Opening it would interrupt a visitor typing their next question, or cover the case study they went back to. The card still links to it.
      if (selectedProject && !sheetShownRef.current && !composerRef.current?.value.trim()) openProject(selectedProject, "text");
      if (!result.surface) return;
      if (!loaded) {
        track("chat_cards_failed", { turn_id: turnId, reason: "download" });
        return;
      }

      if (!runtime) setRuntime(loaded);
      const target = processor ?? loaded.createPortfolioProcessor((action) => actionRef.current(action));
      if (!processor) setProcessor(target);
      target.process(result.surface.messages);
      if (!target.hasSurface(result.surface.surfaceId)) throw new Error("Missing chat surface");
      track("chat_cards_loaded", { turn_id: turnId, cards: result.cardIds, role_form: result.hasRoleForm });
      setMessages([...turn, {
        ...reply,
        surfaceId: result.surface.surfaceId,
        cardIds: result.cardIds,
        hasRoleForm: result.hasRoleForm,
        showPhone: message === displayMessage && result.cardIds.join() === CONTACT_CARD_ID,
      }]);
    } catch {
      if (controller.signal.aborted || requestRef.current?.controller !== controller) return;
      // A rendering error shouldn't discard a delivered answer or claim we showed its cards.
      if (reply) {
        track("chat_cards_failed", { turn_id: turnId, reason: "processing" });
        setMessages([...turn, reply]);
        return;
      }
      track("chat_failed", { turn_id: turnId, status, reason: !status ? "network" : status >= 400 ? "http" : "response" });
      // Put the question back in the box unless the visitor has a draft of their own there.
      const draft = composerRef.current?.value.trim() ?? "";
      const canRestore = !draft
        || (restoredDraftRef.current !== null && draft === restoredDraftRef.current.trim() && draft === displayMessage);
      if (canRestore) {
        setMessages(baseMessages);
        setInput(displayMessage);
        restoredDraftRef.current = displayMessage;
        setRetryRequest(message === displayMessage ? null : message);
      } else {
        setMessages([...baseMessages, { ...userEntry, failed: { message, displayMessage } }]);
      }
      setRequestError(copy.errorMessage);
    } finally {
      if (requestRef.current?.controller === controller) {
        requestRef.current = null;
        setLoading(false);
      }
    }
  }

  // The starters on the welcome screen, then the latest answer's follow-ups.
  const lastEntry = messages.filter((entry) => !entry.failed).at(-1);
  const suggestions = loading ? [] : lastEntry?.id === "welcome" ? portfolio.chat.starterPrompts : lastEntry?.followUps ?? [];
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
    track("chat_reset", { turn_id: requestRef.current?.turnId });
    requestRef.current?.controller.abort();
    requestRef.current = null;
    setLoading(false);
    setMessages(initialMessages(welcome));
    setProcessor(null);
    setSheet(null);
    setParked(null);
    restoredDraftRef.current = null;
    setInput("");
    setRetryRequest(null);
    setRequestError("");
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
      <div className="chat-log-wrap">
        <div
          ref={messagesRef}
          className="chat-messages"
          role="log"
          aria-label={copy.historyLabel}
          aria-live="polite"
          tabIndex={0}
        >
        {messages.map((entry, entryIndex) => {
          // An answer keeps its cards until the next one arrives, so a failed question never takes them away.
          const isLatestAnswer = messages.slice(entryIndex + 1).every((next) => next.role === "user");
          return (
          <div className={`chat-entry chat-entry-${entry.role}`} key={entry.id} data-entry-id={entry.id}>
            <div className="chat-bubble">{entry.role === "assistant" ? <ReplyText text={entry.content} phone={portfolio.profile.phone} /> : entry.content}</div>
            {entry.failed && !loading ? (
              <button
                type="button"
                className="chat-retry-button"
                onClick={() => void sendMessage(entry.failed!.message, entry.failed!.displayMessage, undefined, false, entry.id)}
              >
                {copy.retryLabel}
              </button>
            ) : null}
            {entry.id === "welcome" && isLatestAnswer && !loading ? (
              <section className="chat-featured" aria-labelledby="chat-featured-title">
                <h2 id="chat-featured-title" className="sr-only">{copy.featuredLabel}</h2>
                <div className="chat-featured-grid">
                  {portfolio.projects.map((project) => (
                    <CompactProjectCard key={project.id} project={project} openLabel={copy.openCaseStudyLabel} onOpen={() => openProject(project, "text")} picture />
                  ))}
                </div>
              </section>
            ) : null}
            {entry.surfaceId && runtime && processor && isLatestAnswer && !(entry.hasRoleForm && loading)
              ? <runtime.AnswerSurface processor={processor} surfaceId={entry.surfaceId} environment={environment} />
              : null}
          </div>
          );
        })}
        {loading && <div className="chat-entry chat-entry-assistant"><div className="chat-bubble chat-thinking" role="status"><span>{copy.thinkingLabel}</span><span className="chat-thinking-dots" aria-hidden="true"><i /><i /><i /></span></div></div>}
        </div>
      </div>
      <form className="chat-composer" onSubmit={(event) => {
        event.preventDefault();
        if (loading || isTooLong) return;
        const input = composerRef.current?.value ?? "";
        void sendMessage(retryRequest ?? input, input, undefined, true);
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
          onChange={(event) => {
            restoredDraftRef.current = null;
            setInput(event.target.value);
            setRetryRequest(null);
            if (!messages.some((entry) => entry.failed)) setRequestError("");
          }}
          aria-invalid={isTooLong}
          aria-describedby={(isTooLong || requestError) ? "chat-input-error" : undefined}
          placeholder={copy.placeholder}
          rows={1}
          disabled={!interactive}
          onKeyDown={(event) => {
            // While choosing a word in Japanese, Chinese or Korean, Enter only accepts it. Safari sends that Enter as 229.
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return;
            event.preventDefault();
            if (!loading && !isTooLong) event.currentTarget.form?.requestSubmit();
          }}
        />
        <button type="submit" disabled={!interactive || loading || !hasInput || isTooLong} aria-label={copy.sendLabel}><Send /></button>
      </form>
      {(isTooLong ? inputTooLong : requestError) ? <div id="chat-input-error" className="chat-input-error" role="alert">
        {(isTooLong ? inputTooLong : requestError).split("{contact}").map((part, index) => <Fragment key={index}>
          {index ? <ContactButton profile={portfolio.profile} copy={portfolio.copy.home} className="chat-error-contact">{copy.errorContactLabel}</ContactButton> : null}
          {part}
        </Fragment>)}
      </div> : null}
      <div className="chat-disclaimer">
        {copy.disclaimer} <ContactButton profile={portfolio.profile} copy={portfolio.copy.home} className="chat-disclaimer-contact" dialogRef={contactDialogRef} onClose={keepFocusInChat}>{copy.disclaimerContactLabel}</ContactButton>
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
        onResumeDemo={demoWaitsFor(entry) ? () => openProject(entry.project) : undefined}
        onAsk={(project, askedFromDemo) => {
          if (!demoWaitsFor(entry)) {
            setParked({ ...entry, askedFromDemo, startInDemo: false });
            setSheet(null);
          }
          const prompt = formatCopy(portfolio.copy.caseStudy.askPrompt, { project: project.title });
          void sendMessage(prompt, prompt, project.id);
          keepFocusInChat();
        }}
      />
    ))}
  </>;
}
