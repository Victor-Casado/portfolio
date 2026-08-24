"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { ChatResponse } from "@/lib/chat/portfolio-chat";
import type { HydratedPresentation } from "@/lib/chat/presentation";
import { formatCopy } from "@/lib/portfolio/copy";
import { formatProjectMeta } from "@/lib/portfolio/format";
import type { PortfolioDocument, Project, SiteCopy } from "@/lib/portfolio/schema";
import { ArrowRight, ArrowUpRight, Message, Send } from "./icons";
import { ProjectCaseStudyDialog } from "./project-case-study-dialog";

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
    case "roleAssessment": {
      if (typeof value.role !== "string" || typeof value.priority !== "string") return null;
      const projects = restoreProjects(value.projects, portfolio);
      return projects.length ? { type: "roleAssessment", role: value.role, priority: value.priority, projects } : null;
    }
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
    if (block.type === "projectGrid" || block.type === "projectComparison" || block.type === "roleAssessment") {
      return block.projects.map((project) => project.id);
    }
    return block.type === "projectDetail" ? [block.project.id] : [];
  }).slice(0, 4);
}

type ChatProjectCardProps = {
  project: Project;
  copy: SiteCopy["chat"];
  openLabel: string;
  onOpen: (project: Project) => void;
  onPrompt?: (prompt: string) => void;
  showExternalLinks?: boolean;
  selectedByModel?: boolean;
};

function ChatProjectCard({
  project,
  copy,
  openLabel,
  onOpen,
  onPrompt,
  showExternalLinks = false,
  selectedByModel = false,
}: ChatProjectCardProps) {
  return <article className={`chat-project-card${selectedByModel ? " chat-model-selected-card" : ""}`} style={{ "--project-accent": project.accent } as React.CSSProperties}>
    <div className="chat-card-heading"><span>{formatProjectMeta(project.kicker, project.year)}</span><strong>{formatCopy(copy.documentedOutcomesLabel, { count: project.outcomes.length })}</strong></div>
    <h4>{project.title}</h4><p>{project.summary}</p>
    <ul className="chat-card-tech" aria-label={formatCopy(copy.technologiesLabel, { project: project.title })}>{project.tech.slice(0, 3).map((technology) => <li key={technology}>{technology}</li>)}</ul>
    <div className="chat-card-actions">
      <button type="button" className="chat-card-primary-link" onClick={() => onOpen(project)} aria-label={`${openLabel}: ${project.title}`}>{openLabel} <ArrowRight /></button>
      {onPrompt ? <button type="button" onClick={() => onPrompt(formatCopy(copy.askAboutPrompt, { project: project.title }))}>{copy.askAboutLabel}</button> : null}
      {showExternalLinks && project.repoUrl ? <a href={project.repoUrl} target="_blank" rel="noreferrer">{copy.repositoryLabel} <ArrowUpRight /></a> : null}
      {showExternalLinks && project.liveUrl ? <a href={project.liveUrl} target="_blank" rel="noreferrer">{copy.liveProductLabel} <ArrowUpRight /></a> : null}
    </div>
  </article>;
}

function ChatBlock({ block, onOpenProject, onPrompt, ownerName, copy }: { block: HydratedPresentation; onOpenProject: (project: Project) => void; onPrompt: (prompt: string) => void; ownerName: string; copy: SiteCopy["chat"] }) {
  switch (block.type) {
    case "projectGrid":
      return <div className="chat-project-grid">{block.projects.map((project) => (
        <ChatProjectCard key={project.id} project={project} copy={copy} openLabel={copy.openCaseStudyLabel} onOpen={onOpenProject} onPrompt={onPrompt} />
      ))}</div>;
    case "projectDetail":
      return <ChatProjectCard project={block.project} copy={copy} openLabel={copy.openFullCaseStudyLabel} onOpen={onOpenProject} showExternalLinks selectedByModel />;
    case "projectComparison":
      return <div className="chat-comparison">{block.projects.map((project) => (
        <button className="chat-comparison-card" type="button" onClick={() => onOpenProject(project)} aria-label={`${copy.openCaseStudyLabel}: ${project.title}`} key={project.id}>
          <span>{formatProjectMeta(project.title, project.year)}</span>
          <p className="chat-comparison-kicker">{project.kicker}</p>
          <dl>
            <div><dt>{copy.problemLabel}</dt><dd>{project.problem}</dd></div>
            <div><dt>{copy.architectureLabel}</dt><dd>{project.architecture}</dd></div>
            <div><dt>{formatCopy(copy.documentedOutcomesLabel, { count: project.outcomes.length })}</dt><dd>{project.outcomes.join(" · ")}</dd></div>
            <div><dt>{formatCopy(copy.technologiesLabel, { project: project.title })}</dt><dd>{project.tech.join(" · ")}</dd></div>
          </dl>
          <strong>{copy.openCaseStudyLabel} <ArrowRight /></strong>
        </button>
      ))}</div>;
    case "profileSummary":
      return <article className="chat-detail-card chat-profile-card">
        <span>{block.profile.location}</span>
        <h4>{block.profile.name}</h4>
        <strong>{block.profile.roleLine}</strong>
        <p>{block.profile.intro}</p>
        {block.profile.availability ? <p className="chat-profile-availability">{block.profile.availability}</p> : null}
      </article>;
    case "contactActions":
      return <div className="chat-contact-actions">
        {block.profile.email ? <a href={`mailto:${block.profile.email}`}>{formatCopy(copy.contact.emailLabel, { name: block.profile.name })} <ArrowUpRight /></a> : null}
        {block.profile.linkedinUrl ? <a href={block.profile.linkedinUrl} target="_blank" rel="noreferrer">{copy.contact.linkedinLabel} <ArrowUpRight /></a> : null}
        {block.profile.githubUrl ? <a href={block.profile.githubUrl} target="_blank" rel="noreferrer">{copy.contact.githubLabel} <ArrowUpRight /></a> : null}
      </div>;
    case "roleFitForm":
      return <RoleFitForm ownerName={ownerName} copy={copy.roleFit} onSubmit={onPrompt} />;
    case "roleAssessment":
      return <article className="role-assessment">
        <span>{copy.roleFit.assessmentLabel}</span>
        <h4>{block.role}</h4>
        <p className="role-assessment-priority">{copy.roleFit.priorityLabel}: <strong>{block.priority}</strong></p>
        <h5>{copy.roleFit.evidenceHeading}</h5>
        <div className="role-assessment-evidence">{block.projects.map((project) => (
          <button type="button" onClick={() => onOpenProject(project)} key={project.id}>
            <strong>{project.title}</strong>
            <span>{project.summary}</span>
            <small>{project.outcomes[0]}</small>
          </button>
        ))}</div>
        <div className="role-assessment-scope"><h5>{copy.roleFit.limitationsHeading}</h5><p>{copy.roleFit.limitationsBody}</p></div>
      </article>;
  }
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
  const contentSignature = useMemo(() => JSON.stringify(portfolio), [portfolio]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>(() => initialMessages(welcome, prompts, starterProjects));
  const [activeProject, setActiveProject] = useState<Project | null>(null);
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

  async function sendMessage(rawMessage: string, options: { openReturnedProject?: boolean } = {}) {
    const { openReturnedProject = true } = options;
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
      const selectedDetail = result.blocks.find((block) => block.type === "projectDetail");
      if (openReturnedProject && selectedDetail?.type === "projectDetail") {
        setActiveProject(selectedDetail.project);
      }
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
    setActiveProject(null);
    setInput("");
    messagesRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }

  return <>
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
            {entry.blocks?.map((block, index) => <ChatBlock key={`${entry.id}-${block.type}-${index}`} block={block} onOpenProject={setActiveProject} onPrompt={sendMessage} ownerName={ownerName} copy={copy} />)}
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
    {activeProject ? (
      <ProjectCaseStudyDialog
        key={activeProject.id}
        project={activeProject}
        copy={portfolio.copy}
        onClose={() => setActiveProject(null)}
        onAsk={() => sendMessage(formatCopy(portfolio.copy.caseStudy.ctaPrompt, { project: activeProject.title }), { openReturnedProject: false })}
      />
    ) : null}
  </>;
}
