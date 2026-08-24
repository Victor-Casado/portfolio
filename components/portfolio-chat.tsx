"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { ChatResponse } from "@/lib/chat/portfolio-chat";
import type { HydratedPresentation } from "@/lib/chat/presentation";
import { formatCopy } from "@/lib/portfolio/copy";
import { formatProjectMeta } from "@/lib/portfolio/format";
import type { Experience, PortfolioDocument, Project } from "@/lib/portfolio/schema";
import { ArrowRight, ArrowUpRight, Message, Send } from "./icons";

const CHAT_STORAGE_KEY = "victor-portfolio-chat-v1";
const MAX_PERSISTED_MESSAGES = 12;

type ChatEntry = {
  id: string;
  role: "user" | "assistant";
  content: string;
  blocks?: HydratedPresentation[];
  suggestions?: string[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function restoreProjects(value: unknown, portfolio: PortfolioDocument) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!isRecord(item) || typeof item.id !== "string") return [];
    const project = portfolio.projects.find((candidate) => candidate.id === item.id);
    return project ? [project] : [];
  });
}

function restoreBlock(value: unknown, portfolio: PortfolioDocument): HydratedPresentation | null {
  if (!isRecord(value) || typeof value.type !== "string") return null;
  switch (value.type) {
    case "projectGrid": {
      const projects = restoreProjects(value.projects, portfolio);
      return projects.length ? { type: "projectGrid", projects } : null;
    }
    case "projectComparison": {
      const projects = restoreProjects(value.projects, portfolio);
      return projects.length > 1 ? { type: "projectComparison", projects } : null;
    }
    case "projectDetail": {
      if (!isRecord(value.project) || typeof value.project.id !== "string") return null;
      const projectId = value.project.id;
      const project = portfolio.projects.find((candidate) => candidate.id === projectId);
      return project ? { type: "projectDetail", project } : null;
    }
    case "profileSummary":
      return { type: "profileSummary", profile: portfolio.profile };
    case "contactActions":
      return { type: "contactActions", profile: portfolio.profile };
    case "roleFitForm":
      return { type: "roleFitForm" };
    default:
      return null;
  }
}

function restoreEntry(value: unknown, portfolio: PortfolioDocument): ChatEntry | null {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    (value.role !== "user" && value.role !== "assistant") ||
    typeof value.content !== "string"
  ) return null;

  const blocks = Array.isArray(value.blocks)
    ? value.blocks.map((block) => restoreBlock(block, portfolio)).filter((block): block is HydratedPresentation => block !== null)
    : undefined;
  const suggestions = Array.isArray(value.suggestions) && value.suggestions.every((suggestion) => typeof suggestion === "string")
    ? value.suggestions.slice(0, 6) as string[]
    : undefined;
  return { id: value.id, role: value.role, content: value.content, blocks, suggestions };
}

function presentedProjectIds(blocks: HydratedPresentation[] | undefined) {
  return (blocks ?? []).flatMap((block) => {
    if (block.type === "projectGrid" || block.type === "projectComparison") {
      return block.projects.map((project) => project.id);
    }
    return block.type === "projectDetail" ? [block.project.id] : [];
  }).slice(0, 4);
}

function ChatBlock({ block, onPrompt, ownerName, copy }: { block: HydratedPresentation; onPrompt: (prompt: string) => void; ownerName: string; copy: Experience["chat"] }) {
  switch (block.type) {
    case "projectGrid":
      return <div className="chat-project-grid">{block.projects.map((project) => (
        <article className="chat-project-card" style={{ "--project-accent": project.accent } as React.CSSProperties} key={project.id}>
          <div className="chat-card-heading"><span>{formatProjectMeta(project.kicker, project.year)}</span><strong>{formatCopy(copy.documentedOutcomesLabel, { count: project.outcomes.length })}</strong></div>
          <h4>{project.title}</h4><p>{project.summary}</p>
          <ul className="chat-card-tech" aria-label={formatCopy(copy.technologiesLabel, { project: project.title })}>{project.tech.slice(0, 3).map((technology) => <li key={technology}>{technology}</li>)}</ul>
          <div className="chat-card-actions">
            <Link href={`/work/${project.slug}`} aria-label={`${copy.openCaseStudyLabel}: ${project.title}`}>{copy.openCaseStudyLabel} <ArrowRight /></Link>
            <button onClick={() => onPrompt(formatCopy(copy.askAboutPrompt, { project: project.title }))}>{copy.askAboutLabel}</button>
          </div>
        </article>
      ))}</div>;
    case "projectDetail":
      return <article className="chat-detail-card" style={{ "--project-accent": block.project.accent } as React.CSSProperties}>
        <span>{formatProjectMeta(block.project.kicker, block.project.year)}</span><h4>{block.project.title}</h4><p>{block.project.summary}</p>
        {block.project.imageUrl ? (
          <div
            className="chat-detail-image"
            role="img"
            aria-label={formatCopy(copy.projectPreviewLabel, { project: block.project.title })}
            style={{ backgroundImage: `url(${JSON.stringify(block.project.imageUrl)})` }}
          />
        ) : null}
        <div className="chat-detail-facts">
          <p><b>{copy.problemLabel}</b>{block.project.problem}</p>
          <p><b>{copy.solutionLabel}</b>{block.project.solution}</p>
          <p><b>{copy.architectureLabel}</b>{block.project.architecture}</p>
        </div>
        <ul>{block.project.outcomes.map((outcome) => <li key={outcome}>{outcome}</li>)}</ul>
        <div className="chat-card-actions">
          <Link href={`/work/${block.project.slug}`} aria-label={`${copy.openFullCaseStudyLabel}: ${block.project.title}`}>{copy.openFullCaseStudyLabel} <ArrowRight /></Link>
          {block.project.repoUrl ? <a href={block.project.repoUrl} target="_blank" rel="noreferrer">{copy.repositoryLabel} <ArrowUpRight /></a> : null}
          {block.project.liveUrl ? <a href={block.project.liveUrl} target="_blank" rel="noreferrer">{copy.liveProductLabel} <ArrowUpRight /></a> : null}
        </div>
      </article>;
    case "projectComparison":
      return <div className="chat-comparison">{block.projects.map((project) => (
        <article key={project.id}><span>{formatProjectMeta(project.title, project.year)}</span><p>{project.kicker}</p><strong>{project.tech.slice(0, 3).join(" · ")}</strong></article>
      ))}</div>;
    case "profileSummary":
      return <article className="chat-detail-card"><span>{block.profile.location}</span><h4>{block.profile.name}</h4><p>{block.profile.intro}</p></article>;
    case "contactActions":
      return <div className="chat-contact-actions">
        {block.profile.email ? <a href={`mailto:${block.profile.email}`}>{formatCopy(copy.contact.emailLabel, { name: block.profile.name })} <ArrowUpRight /></a> : null}
        {block.profile.linkedinUrl ? <a href={block.profile.linkedinUrl} target="_blank" rel="noreferrer">{copy.contact.linkedinLabel} <ArrowUpRight /></a> : null}
        {block.profile.githubUrl ? <a href={block.profile.githubUrl} target="_blank" rel="noreferrer">{copy.contact.githubLabel} <ArrowUpRight /></a> : null}
      </div>;
    case "roleFitForm":
      return <RoleFitForm ownerName={ownerName} copy={copy.roleFit} onSubmit={onPrompt} />;
  }
}

function RoleFitForm({ ownerName, copy, onSubmit }: { ownerName: string; copy: Experience["chat"]["roleFit"]; onSubmit: (prompt: string) => void }) {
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

function handOffBoundaryScroll(event: WheelEvent, container: HTMLDivElement) {
  const atTop = container.scrollTop <= 0;
  const atBottom = Math.ceil(container.scrollTop + container.clientHeight) >= container.scrollHeight;
  if ((event.deltaY < 0 && atTop) || (event.deltaY > 0 && atBottom)) {
    event.preventDefault();
    const distance = event.deltaMode === WheelEvent.DOM_DELTA_LINE
      ? event.deltaY * 16
      : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
        ? event.deltaY * window.innerHeight
        : event.deltaY;
    const page = document.scrollingElement ?? document.documentElement;
    page.scrollTop += distance;
  }
}

export function PortfolioChat({
  portfolio,
  starterProjects,
}: PortfolioChatProps) {
  const ownerName = portfolio.profile.name;
  const { welcome, prompts } = portfolio.chat;
  const copy = portfolio.experience.chat;
  const contentSignature = useMemo(() => JSON.stringify(portfolio), [portfolio]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>(() => initialMessages(welcome, prompts, starterProjects));
  const [storageReady, setStorageReady] = useState(false);
  const messagesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const saved = sessionStorage.getItem(CHAT_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as unknown;
          if (isRecord(parsed) && parsed.contentSignature === contentSignature && Array.isArray(parsed.messages)) {
            const restored = parsed.messages
              .map((entry) => restoreEntry(entry, portfolio))
              .filter((entry): entry is ChatEntry => entry !== null)
              .slice(-MAX_PERSISTED_MESSAGES);
            if (restored.length) setMessages(restored);
          }
        }
      } catch {
        sessionStorage.removeItem(CHAT_STORAGE_KEY);
      }
      setStorageReady(true);
    });
    return () => { cancelled = true; };
  }, [contentSignature, portfolio]);

  useEffect(() => {
    if (!storageReady) return;
    sessionStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify({
      contentSignature,
      messages: messages.slice(-MAX_PERSISTED_MESSAGES),
    }));
  }, [contentSignature, messages, storageReady]);

  useEffect(() => {
    if (!storageReady || (messages.length === 1 && !loading)) return;
    const container = messagesRef.current;
    if (container) container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
  }, [messages, loading, storageReady]);

  useEffect(() => {
    const container = messagesRef.current;
    if (!container) return;
    const handleWheel = (event: WheelEvent) => handOffBoundaryScroll(event, container);
    container.addEventListener("wheel", handleWheel, { passive: false });
    return () => container.removeEventListener("wheel", handleWheel);
  }, []);

  async function sendMessage(rawMessage: string) {
    const message = rawMessage.trim();
    if (!message || loading) return;
    const userEntry: ChatEntry = { id: crypto.randomUUID(), role: "user", content: message };
    const history = messages.slice(-10).map(({ role, content, blocks }) => ({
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
      });
      if (!response.ok) throw new Error("Chat request failed");
      const result = (await response.json()) as ChatResponse;
      setMessages((current) => [...current, {
        id: crypto.randomUUID(),
        role: "assistant",
        content: result.message,
        blocks: result.blocks,
        suggestions: result.suggestions,
      }]);
    } catch {
      setMessages((current) => [...current, {
        id: crypto.randomUUID(),
        role: "assistant",
        content: formatCopy(copy.errorMessage, { name: ownerName }),
        suggestions: copy.errorSuggestions,
      }]);
    } finally {
      setLoading(false);
    }
  }

  function resetConversation() {
    sessionStorage.removeItem(CHAT_STORAGE_KEY);
    setMessages(initialMessages(welcome, prompts, starterProjects));
    setInput("");
    messagesRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <section id="portfolio-chat" className="portfolio-chat-panel" aria-labelledby="chat-title">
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
      <div ref={messagesRef} className="chat-messages" aria-live="polite">
        {messages.map((entry) => (
          <div className={`chat-entry chat-entry-${entry.role}`} key={entry.id}>
            <div className="chat-bubble">{entry.content}</div>
            {entry.blocks?.map((block, index) => <ChatBlock key={`${entry.id}-${block.type}-${index}`} block={block} onPrompt={sendMessage} ownerName={ownerName} copy={copy} />)}
            {entry.suggestions && (
              <div className="chat-suggestions" aria-label={copy.suggestedQuestionsLabel}>
                {entry.suggestions.map((suggestion) => (
                  <button onClick={() => sendMessage(suggestion)} key={suggestion}>{suggestion}</button>
                ))}
              </div>
            )}
          </div>
        ))}
        {loading && <div className="chat-entry chat-entry-assistant"><div className="chat-bubble chat-thinking"><i /><i /><i /><span className="sr-only">{copy.thinkingLabel}</span></div></div>}
      </div>
      <form className="chat-composer" onSubmit={(event) => { event.preventDefault(); void sendMessage(input); }}>
        <label className="sr-only" htmlFor="portfolio-question">{copy.inputLabel}</label>
        <textarea id="portfolio-question" value={input} onChange={(event) => setInput(event.target.value)} placeholder={copy.placeholder} rows={1} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void sendMessage(input); } }} />
        <button type="submit" disabled={loading || !input.trim()} aria-label={copy.sendLabel}><Send /></button>
      </form>
    </section>
  );
}
