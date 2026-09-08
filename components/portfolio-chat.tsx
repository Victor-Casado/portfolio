"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { ChatResponse } from "@/lib/chat/portfolio-chat";
import { MAX_CHAT_MESSAGE_LENGTH } from "@/lib/chat/input";
import {
  presentedProjectIds,
  type HydratedPresentation,
} from "@/lib/chat/presentation";
import { formatCopy } from "@/lib/portfolio/copy";
import { formatProjectMeta } from "@/lib/portfolio/format";
import type { PortfolioDocument, Project, SiteCopy } from "@/lib/portfolio/schema";
import { ArrowRight, ArrowUpRight, Message, Send } from "./icons";
import { ProjectCaseStudyDialog } from "./project-case-study-dialog";

type ChatEntry = {
  id: string;
  role: "user" | "assistant";
  content: string;
  blocks?: HydratedPresentation[];
  suggestions?: string[];
};

type ChatProjectCardProps = {
  project: Project;
  copy: SiteCopy["chat"];
  openLabel: string;
  onOpen: (project: Project) => void;
  onPrompt?: (prompt: string) => void;
  compact?: boolean;
};

function ChatProjectCard({
  project,
  copy,
  openLabel,
  onOpen,
  onPrompt,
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
      {onPrompt ? <button type="button" onClick={() => onPrompt(formatCopy(copy.askAboutPrompt, { project: project.title }))}>{copy.askAboutLabel}</button> : null}
    </div>
  </article>;
}

function ChatBlock({ block, onOpenProject, onPrompt, ownerName, copy, compact = false }: { block: HydratedPresentation; onOpenProject: (project: Project) => void; onPrompt: (prompt: string) => void; ownerName: string; copy: SiteCopy["chat"]; compact?: boolean }) {
  if (block.type === "roleFitForm") {
    return <RoleFitForm ownerName={ownerName} copy={copy.roleFit} onSubmit={onPrompt} />;
  }
  return <div className="chat-project-grid">{block.projects.map((project) => (
    <ChatProjectCard key={project.id} project={project} copy={copy} openLabel={copy.openCaseStudyLabel} onOpen={onOpenProject} onPrompt={onPrompt} compact={compact} />
  ))}</div>;
}

function RoleFitForm({ ownerName, copy, onSubmit }: { ownerName: string; copy: SiteCopy["chat"]["roleFit"]; onSubmit: (prompt: string) => void }) {
  const [role, setRole] = useState(copy.roles[0]);
  const [priority, setPriority] = useState(copy.priorities[0]);
  const id = useId();
  const roleId = `${id}-role`;
  const priorityId = `${id}-priority`;
  return <form className="role-fit-form" onSubmit={(event) => { event.preventDefault(); onSubmit(formatCopy(copy.promptTemplate, { name: ownerName, role, priority })); }}>
    <div><label htmlFor={roleId}>{copy.roleLabel}</label><select id={roleId} value={role} onChange={(event) => setRole(event.target.value)}>{copy.roles.map((option) => <option key={option}>{option}</option>)}</select></div>
    <div><label htmlFor={priorityId}>{copy.priorityLabel}</label><select id={priorityId} value={priority} onChange={(event) => setPriority(event.target.value)}>{copy.priorities.map((option) => <option key={option}>{option}</option>)}</select></div>
    <button type="submit">{copy.submitLabel} <ArrowRight /></button>
  </form>;
}

type PortfolioChatProps = {
  portfolio: PortfolioDocument;
  starterProjects: Project[];
};

function initialMessages(welcome: string, prompts: string[], starterProjects: Project[]): ChatEntry[] {
  return [{
    id: "welcome",
    role: "assistant",
    content: welcome,
    blocks: starterProjects.length ? [{ type: "projectGrid", projects: starterProjects }] : undefined,
    suggestions: prompts,
  }];
}

export function PortfolioChat({
  portfolio,
  starterProjects,
}: PortfolioChatProps) {
  const ownerName = portfolio.profile.name;
  const { welcome, prompts } = portfolio.chat;
  const copy = portfolio.copy.chat;
  const [input, setInput] = useState("");
  const [inputError, setInputError] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>(() => initialMessages(welcome, prompts, starterProjects));
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => requestRef.current?.abort();
  }, []);

  useEffect(() => {
    if (messages.length === 1 && !loading) return;
    const container = messagesRef.current;
    container?.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  async function sendMessage(rawMessage: string, options: { openReturnedProject?: boolean } = {}) {
    const { openReturnedProject = true } = options;
    const message = rawMessage.trim();
    if (!message || requestRef.current) return;
    if (message.length > MAX_CHAT_MESSAGE_LENGTH) {
      setInputError(formatCopy(copy.inputTooLong, { limit: MAX_CHAT_MESSAGE_LENGTH.toLocaleString("en-US") }));
      return;
    }
    setInputError("");
    const controller = new AbortController();
    requestRef.current = controller;
    const userEntry: ChatEntry = { id: crypto.randomUUID(), role: "user", content: message };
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
        setInput(message);
        const retryAfter = Number(response.headers.get("Retry-After"));
        setInputError(response.status === 429
          ? formatCopy(copy.retryAfter, { seconds: Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter) : 60 })
          : formatCopy(copy.errorMessage, { name: ownerName }));
        return;
      }
      const result = (await response.json()) as ChatResponse;
      if (requestRef.current !== controller) return;
      const selectedProject = result.blocks.flatMap((block) => block.type === "projectGrid" ? block.projects : [])[0];
      const explicitlyOpened = /\b(open|view|read|show)\b/i.test(message) && !/\b(no|not|don.t|without)\b.*\b(open|popup|pop.up|dialog|case study)\b/i.test(message);
      if (openReturnedProject && explicitlyOpened && selectedProject) {
        setActiveProject(selectedProject);
      }
      setMessages((current) => [...current, {
        id: crypto.randomUUID(),
        role: "assistant",
        content: result.message,
        blocks: result.blocks,
        suggestions: result.suggestions,
      }]);
    } catch {
      if (controller.signal.aborted || requestRef.current !== controller) return;
      setMessages((current) => [...current, {
        id: crypto.randomUUID(),
        role: "assistant",
        content: formatCopy(copy.errorMessage, { name: ownerName }),
        suggestions: copy.errorSuggestions,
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
    setMessages(initialMessages(welcome, prompts, starterProjects));
    setActiveProject(null);
    setInput("");
    setInputError("");
    messagesRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }

  return <>
    <section id="portfolio-chat" className="portfolio-chat-panel" aria-labelledby="chat-title" aria-busy={loading}>
      <header>
        <div>
          <span className="chat-agent-mark"><Message /></span>
          <div>
            <h2 id="chat-title">{copy.title}</h2>
            <p><span className="status-dot" /> {copy.status}</p>
          </div>
        </div>
        {messages.length > 1 ? <button className="chat-reset" type="button" onClick={resetConversation}>{copy.resetLabel}</button> : null}
      </header>
      <div ref={messagesRef} className="chat-messages" role="log" aria-label={copy.historyLabel} aria-live="polite" tabIndex={0}>
        {messages.map((entry, entryIndex) => (
          <div className={`chat-entry chat-entry-${entry.role}`} key={entry.id}>
            <div className="chat-bubble">{entry.content}</div>
            {entry.id === "welcome" && entryIndex === messages.length - 1 && entry.suggestions && !loading && (
              <div className="chat-suggestions" role="group" aria-label={copy.suggestedQuestionsLabel}>
                {entry.suggestions.map((suggestion) => (
                  <button onClick={() => sendMessage(suggestion)} key={suggestion}>{suggestion}</button>
                ))}
              </div>
            )}
            {entry.blocks?.length ? entryIndex < messages.length - 1 ? (
              <details className="chat-earlier-evidence"><summary>{copy.previousEvidence}</summary>
                {entry.blocks.map((block, index) => block.type === "roleFitForm" ? null : <ChatBlock key={`${entry.id}-${index}`} block={block} onOpenProject={setActiveProject} onPrompt={sendMessage} ownerName={ownerName} copy={copy} compact />)}
              </details>
            ) : entry.blocks.map((block, index) => <ChatBlock key={`${entry.id}-${block.type}-${index}`} block={block} onOpenProject={setActiveProject} onPrompt={sendMessage} ownerName={ownerName} copy={copy} compact={entry.id === "welcome"} />) : null}
            {entry.id !== "welcome" && entryIndex === messages.length - 1 && entry.suggestions?.length && !loading ? <div className="chat-suggestions" role="group" aria-label={copy.suggestedQuestionsLabel}>
              {entry.suggestions.slice(0, 3).map((suggestion) => <button onClick={() => sendMessage(suggestion)} key={suggestion}>{suggestion}</button>)}
            </div> : null}
          </div>
        ))}
        {loading && <div className="chat-entry chat-entry-assistant"><div className="chat-bubble chat-thinking" role="status"><span>{copy.thinkingLabel}</span><span className="chat-thinking-dots" aria-hidden="true"><i /><i /><i /></span></div></div>}
      </div>
      <form className="chat-composer" onSubmit={(event) => { event.preventDefault(); void sendMessage(input); }}>
        <label className="sr-only" htmlFor="portfolio-question">{copy.inputLabel}</label>
        <textarea id="portfolio-question" value={input} onChange={(event) => { setInput(event.target.value); setInputError(""); }} aria-invalid={Boolean(inputError)} aria-describedby={inputError ? "chat-input-error" : undefined} placeholder={copy.placeholder} rows={1} disabled={loading} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void sendMessage(input); } }} />
        <button type="submit" disabled={loading || !input.trim()} aria-label={copy.sendLabel}><Send /></button>
      </form>
      {inputError ? <p id="chat-input-error" className="chat-input-error" role="alert">{inputError}</p> : null}
      <p className="chat-data-disclosure">{copy.dataDisclosure}</p>
    </section>
    {activeProject ? (
      <ProjectCaseStudyDialog
        key={activeProject.id}
        project={activeProject}
        copy={portfolio.copy}
        busy={loading}
        onClose={() => setActiveProject(null)}
        onAsk={() => sendMessage(formatCopy(portfolio.copy.caseStudy.ctaPrompt, { project: activeProject.title }), { openReturnedProject: false })}
      />
    ) : null}
  </>;
}
