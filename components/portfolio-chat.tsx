"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import type { ChatResponse } from "@/lib/chat/portfolio-chat";
import { MAX_CHAT_MESSAGE_LENGTH } from "@/lib/chat/input";
import {
  ROLE_FIT_PRIORITY_MAX_LENGTH,
  ROLE_FIT_ROLE_MAX_LENGTH,
} from "@/lib/chat/role-fit";
import {
  presentedProjectIds,
  type HydratedPresentation,
} from "@/lib/chat/presentation";
import { formatCopy } from "@/lib/portfolio/copy";
import { formatProjectMeta } from "@/lib/portfolio/format";
import type { PortfolioDocument, Project, SiteCopy } from "@/lib/portfolio/schema";
import { ArrowRight, ArrowUpRight, Send } from "./icons";
import { ProjectCaseStudyDialog } from "./project-case-study-dialog";

type ChatEntry = {
  id: string;
  role: "user" | "assistant";
  content: string;
  blocks?: HydratedPresentation[];
};

type ChatProjectCardProps = {
  project: Project;
  copy: SiteCopy["chat"];
  openLabel: string;
  onOpen: (project: Project) => void;
  compact?: boolean;
};

function ChatProjectCard({
  project,
  copy,
  openLabel,
  onOpen,
  compact = false,
}: ChatProjectCardProps) {
  if (compact) return <article className="chat-project-card chat-project-compact" style={{ "--project-accent": project.accent } as React.CSSProperties}>
    <span>{project.kicker}</span>
    <button type="button" className="chat-card-primary-link" onClick={() => onOpen(project)} aria-label={`${openLabel}: ${project.title}`}>{project.title} <ArrowUpRight /></button>
  </article>;
  return <article className="chat-project-card" style={{ "--project-accent": project.accent } as React.CSSProperties}>
    <div className="chat-card-heading"><span>{formatProjectMeta(project.kicker, project.year)}</span></div>
    <h4>{project.title}</h4><p>{project.summary}</p>
    <ul className="chat-card-tech" aria-label={formatCopy(copy.technologiesLabel, { project: project.title })}>{project.tech.slice(0, 3).map((technology) => <li key={technology}>{technology}</li>)}</ul>
    <div className="chat-card-actions">
      <button type="button" className="chat-card-primary-link" onClick={() => onOpen(project)} aria-label={`${openLabel}: ${project.title}`}>{openLabel} <ArrowRight /></button>
    </div>
  </article>;
}

function ChatBlock({ block, onOpenProject, onRoleFitSubmit, ownerName, copy, compact = false }: { block: HydratedPresentation; onOpenProject: (project: Project) => void; onRoleFitSubmit: (prompt: string, displayMessage: string) => void; ownerName: string; copy: SiteCopy["chat"]; compact?: boolean }) {
  if (block.type === "roleFitForm") {
    return <RoleFitForm ownerName={ownerName} copy={copy.roleFit} initialRole={block.role} initialPriority={block.priority} onSubmit={onRoleFitSubmit} />;
  }
  return <div className="chat-project-grid">{block.projects.map((project) => (
    <ChatProjectCard key={project.id} project={project} copy={copy} openLabel={copy.openCaseStudyLabel} onOpen={onOpenProject} compact={compact} />
  ))}</div>;
}

function RoleFitForm({ ownerName, copy, initialRole, initialPriority, onSubmit }: { ownerName: string; copy: SiteCopy["chat"]["roleFit"]; initialRole: string; initialPriority: string; onSubmit: (prompt: string, displayMessage: string) => void }) {
  const [role, setRole] = useState(initialRole);
  const [priority, setPriority] = useState(initialPriority);
  const id = useId();
  const roleId = `${id}-role`;
  const priorityId = `${id}-priority`;
  const complete = Boolean(role.trim() && priority.trim());
  return <form className="role-fit-form" onSubmit={(event) => {
    event.preventDefault();
    if (!complete) return;
    const trimmedRole = role.trim();
    const trimmedPriority = priority.trim();
    onSubmit(
      formatCopy(copy.promptTemplate, { name: ownerName, role: trimmedRole, priority: trimmedPriority }),
      `${copy.leadIn} ${trimmedRole} ${copy.connector} ${trimmedPriority}.`,
    );
  }}>
    <p className="role-fit-mad-lib">
      <span>{copy.leadIn}</span>
      <label htmlFor={roleId}>
        <span className="sr-only">{copy.roleLabel}</span>
        <input id={roleId} value={role} onChange={(event) => setRole(event.target.value)} placeholder={copy.rolePlaceholder} autoComplete="off" maxLength={ROLE_FIT_ROLE_MAX_LENGTH} />
      </label>
      <span>{copy.connector}</span>
      <label htmlFor={priorityId}>
        <span className="sr-only">{copy.priorityLabel}</span>
        <input id={priorityId} value={priority} onChange={(event) => setPriority(event.target.value)} placeholder={copy.priorityPlaceholder} autoComplete="off" maxLength={ROLE_FIT_PRIORITY_MAX_LENGTH} />
      </label>
    </p>
    <button type="submit" disabled={!complete}>{copy.submitLabel} <ArrowRight /></button>
  </form>;
}

type PortfolioChatProps = {
  portfolio: PortfolioDocument;
};

function initialMessages(welcome: string): ChatEntry[] {
  return [{
    id: "welcome",
    role: "assistant",
    content: welcome,
  }];
}

export function PortfolioChat({ portfolio }: PortfolioChatProps) {
  const ownerName = portfolio.profile.name;
  const { welcome } = portfolio.chat;
  const copy = portfolio.copy.chat;
  const [input, setInput] = useState("");
  const [retryRequest, setRetryRequest] = useState<string | null>(null);
  const [inputError, setInputError] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>(() => initialMessages(welcome));
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [interactive, setInteractive] = useState(false);
  const messagesRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let mounted = true;
    queueMicrotask(() => mounted && setInteractive(true));
    return () => {
      mounted = false;
      requestRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (messages.length === 1 && !loading) return;
    const container = messagesRef.current;
    container?.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  async function sendMessage(rawMessage: string, rawDisplayMessage = rawMessage) {
    const message = rawMessage.trim();
    const displayMessage = rawDisplayMessage.trim();
    if (!message || requestRef.current) return;
    if (message.length > MAX_CHAT_MESSAGE_LENGTH) {
      setInputError(formatCopy(copy.inputTooLong, { limit: MAX_CHAT_MESSAGE_LENGTH.toLocaleString("en-US") }));
      return;
    }
    setInputError("");
    setRetryRequest(null);
    const controller = new AbortController();
    requestRef.current = controller;
    const userEntry: ChatEntry = { id: crypto.randomUUID(), role: "user", content: displayMessage };
    const history = messages.filter(({ id }) => id !== "welcome").slice(-10).map(({ role, content, blocks }) => ({
      role,
      content,
      presentedProjectIds: presentedProjectIds(blocks),
    }));
    setMessages((current) => [...current, userEntry]);
    setInput("");
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, history }),
        signal: controller.signal,
      });
      if (!response.ok) {
        if (requestRef.current !== controller) return;
        setMessages((current) => current.filter((entry) => entry.id !== userEntry.id));
        setInput(displayMessage);
        setRetryRequest(message === displayMessage ? null : message);
        setInputError(formatCopy(copy.errorMessage, { name: ownerName }));
        return;
      }
      const result = (await response.json()) as ChatResponse;
      if (requestRef.current !== controller) return;
      const selectedProject = result.blocks
        .flatMap((block) => block.type === "projectGrid" ? block.projects : [])
        .find(({ id }) => id === result.openProjectId);
      if (selectedProject) {
        setActiveProject(selectedProject);
      }
      setMessages((current) => [...current, {
        id: crypto.randomUUID(),
        role: "assistant",
        content: result.message,
        blocks: result.blocks,
      }]);
    } catch {
      if (controller.signal.aborted || requestRef.current !== controller) return;
      setMessages((current) => [...current, {
        id: crypto.randomUUID(),
        role: "assistant",
        content: formatCopy(copy.errorMessage, { name: ownerName }),
      }]);
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setLoading(false);
      }
    }
  }

  function resetConversation() {
    requestRef.current?.abort();
    requestRef.current = null;
    setLoading(false);
    setMessages(initialMessages(welcome));
    setActiveProject(null);
    setInput("");
    setRetryRequest(null);
    setInputError("");
    messagesRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }

  return <>
    <section id="portfolio-chat" className="portfolio-chat-panel" aria-labelledby="chat-title" aria-busy={loading}>
      <header>
        <div>
          <Image className="chat-profile-photo" src={portfolio.profile.photoUrl} alt="" width={42} height={42} priority />
          <div>
            <h2 id="chat-title">{copy.title}</h2>
            <p><span className="status-dot" /> {copy.status}</p>
          </div>
        </div>
        {messages.length > 1 ? <button className="chat-reset" type="button" onClick={resetConversation}>{copy.resetLabel}</button> : null}
      </header>
      <div
        ref={messagesRef}
        className="chat-messages"
        role="log"
        aria-label={copy.historyLabel}
        aria-live="polite"
        tabIndex={0}
        onWheel={(event) => {
          const container = event.currentTarget;
          const atTop = container.scrollTop <= 0;
          const atBottom = Math.ceil(container.scrollTop + container.clientHeight) >= container.scrollHeight;
          if ((event.deltaY < 0 && atTop) || (event.deltaY > 0 && atBottom)) {
            event.preventDefault();
            window.scrollBy({ top: event.deltaY, behavior: "auto" });
          }
        }}
      >
        {messages.map((entry, entryIndex) => (
          <div className={`chat-entry chat-entry-${entry.role}`} key={entry.id}>
            <div className="chat-bubble">{entry.content}</div>
            {entry.id === "welcome" && messages.length === 1 ? (
              <div className="chat-starter-prompts">
                {portfolio.chat.starterPrompts.map((prompt) => (
                  <button key={prompt} type="button" onClick={() => void sendMessage(prompt)}>{prompt}</button>
                ))}
              </div>
            ) : null}
            {entry.blocks?.length && (entry.id !== "welcome" || entryIndex === messages.length - 1) ? entryIndex < messages.length - 1 ? (
              <details className="chat-earlier-evidence"><summary>{copy.previousEvidence}</summary>
                {entry.blocks.map((block, index) => block.type === "roleFitForm" ? null : <ChatBlock key={`${entry.id}-${index}`} block={block} onOpenProject={setActiveProject} onRoleFitSubmit={sendMessage} ownerName={ownerName} copy={copy} compact />)}
              </details>
            ) : entry.blocks.map((block, index) => <ChatBlock key={`${entry.id}-${block.type}-${index}`} block={block} onOpenProject={setActiveProject} onRoleFitSubmit={sendMessage} ownerName={ownerName} copy={copy} compact={entry.id === "welcome"} />) : null}
          </div>
        ))}
        {loading && <div className="chat-entry chat-entry-assistant"><div className="chat-bubble chat-thinking" role="status"><span>{copy.thinkingLabel}</span><span className="chat-thinking-dots" aria-hidden="true"><i /><i /><i /></span></div></div>}
      </div>
      <form className="chat-composer" onSubmit={(event) => { event.preventDefault(); void sendMessage(retryRequest ?? input, input); }}>
        <label className="sr-only" htmlFor="portfolio-question">{copy.inputLabel}</label>
        <textarea id="portfolio-question" value={input} onChange={(event) => { setInput(event.target.value); setRetryRequest(null); setInputError(""); }} aria-invalid={Boolean(inputError)} aria-describedby={inputError ? "chat-input-error" : undefined} placeholder={copy.placeholder} rows={1} disabled={!interactive || loading} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void sendMessage(retryRequest ?? input, input); } }} />
        <button type="submit" disabled={!interactive || loading || !input.trim()} aria-label={copy.sendLabel}><Send /></button>
      </form>
      {inputError ? <p id="chat-input-error" className="chat-input-error" role="alert">{inputError}</p> : null}
    </section>
    {activeProject ? (
      <ProjectCaseStudyDialog
        key={activeProject.id}
        project={activeProject}
        copy={portfolio.copy}
        onClose={() => setActiveProject(null)}
      />
    ) : null}
  </>;
}
