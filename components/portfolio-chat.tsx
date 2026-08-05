"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import type { ChatResponse } from "@/lib/chat/portfolio-chat";
import type { HydratedPresentation } from "@/lib/chat/presentation";
import { ArrowRight, ArrowUpRight, Close, Message, Send, Spark } from "./icons";

type ChatEntry = {
  id: string;
  role: "user" | "assistant";
  content: string;
  blocks?: HydratedPresentation[];
  suggestions?: string[];
};

function presentedProjectIds(blocks: HydratedPresentation[] | undefined) {
  return (blocks ?? []).flatMap((block) => {
    if (block.type === "projectGrid" || block.type === "projectComparison") {
      return block.projects.map((project) => project.id);
    }
    return block.type === "projectDetail" ? [block.project.id] : [];
  }).slice(0, 4);
}

function ChatBlock({ block, onPrompt }: { block: HydratedPresentation; onPrompt: (prompt: string) => void }) {
  switch (block.type) {
    case "projectGrid":
      return <div className="chat-project-grid">{block.projects.map((project) => (
        <article className="chat-project-card" style={{ "--project-accent": project.accent } as React.CSSProperties} key={project.id}>
          <span>{project.kicker}</span><h4>{project.title}</h4><p>{project.summary}</p>
          <div className="chat-card-actions">
            <Link href={`/work/${project.slug}`}>Case study <ArrowRight /></Link>
            <button onClick={() => onPrompt(`Tell me more about ${project.title}`)}>Ask about it</button>
          </div>
        </article>
      ))}</div>;
    case "projectDetail":
      return <article className="chat-detail-card" style={{ "--project-accent": block.project.accent } as React.CSSProperties}>
        <span>{block.project.kicker}</span><h4>{block.project.title}</h4><p>{block.project.solution}</p>
        <ul>{block.project.outcomes.map((outcome) => <li key={outcome}>{outcome}</li>)}</ul>
        <Link href={`/work/${block.project.slug}`}>Open full case study <ArrowRight /></Link>
      </article>;
    case "projectComparison":
      return <div className="chat-comparison">{block.projects.map((project) => (
        <article key={project.id}><span>{project.title}</span><p>{project.kicker}</p><strong>{project.tech.slice(0, 3).join(" · ")}</strong></article>
      ))}</div>;
    case "experienceList":
      return <div className="chat-experience">{block.experience.map((item) => (
        <article key={item.id}><span>{item.period}</span><h4>{item.role}</h4><p>{item.summary}</p></article>
      ))}</div>;
    case "profileSummary":
      return <article className="chat-detail-card"><span>{block.profile.location}</span><h4>{block.profile.name}</h4><p>{block.profile.intro}</p></article>;
    case "contactActions":
      return <div className="chat-contact-actions">
        <a href={`mailto:${block.profile.email}`}>Email Victor <ArrowUpRight /></a>
        <a href={block.profile.linkedinUrl} target="_blank" rel="noreferrer">LinkedIn <ArrowUpRight /></a>
        <a href={block.profile.githubUrl} target="_blank" rel="noreferrer">GitHub <ArrowUpRight /></a>
      </div>;
    case "roleFitForm":
      return <RoleFitForm onSubmit={onPrompt} />;
  }
}

function RoleFitForm({ onSubmit }: { onSubmit: (prompt: string) => void }) {
  const [role, setRole] = useState("AI engineer");
  const [priority, setPriority] = useState("reliable AI systems");
  const id = useId();
  const roleId = `${id}-role`;
  const priorityId = `${id}-priority`;
  return <form className="role-fit-form" onSubmit={(event) => { event.preventDefault(); onSubmit(`Assess Victor's fit for a ${role} role focused on ${priority}. Show supporting projects.`); }}>
    <div><label htmlFor={roleId}>Role</label><select id={roleId} value={role} onChange={(event) => setRole(event.target.value)}><option>AI engineer</option><option>Full-stack engineer</option><option>Backend engineer</option><option>Software engineering intern</option></select></div>
    <div><label htmlFor={priorityId}>Priority</label><select id={priorityId} value={priority} onChange={(event) => setPriority(event.target.value)}><option>reliable AI systems</option><option>production product work</option><option>data and backend systems</option><option>low-level engineering</option></select></div>
    <button type="submit">Assess role fit <ArrowRight /></button>
  </form>;
}

export function PortfolioChat({ welcome, prompts }: { welcome: string; prompts: string[] }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>([
    { id: "welcome", role: "assistant", content: welcome, suggestions: prompts },
  ]);
  const endRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const sendMessageRef = useRef<(prompt: string) => void>(() => undefined);

  useEffect(() => {
    sendMessageRef.current = (prompt) => void sendMessage(prompt);
  });

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const launcher = launcherRef.current;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;

      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      const first = focusable[0];
      const last = focusable.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      launcher?.focus();
    };
  }, [open]);

  useEffect(() => {
    function handlePortfolioPrompt(event: Event) {
      const prompt = (event as CustomEvent<{ prompt?: string }>).detail?.prompt?.trim();
      if (!prompt) return;
      setOpen(true);
      queueMicrotask(() => sendMessageRef.current(prompt));
    }
    window.addEventListener("portfolio:prompt", handlePortfolioPrompt);
    return () => window.removeEventListener("portfolio:prompt", handlePortfolioPrompt);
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
        content: "I couldn’t reach the portfolio guide. You can still explore the selected work or contact Victor directly.",
        suggestions: ["Show me selected work", "How can I contact Victor?"],
      }]);
    } finally {
      setLoading(false);
    }
  }

  return <>
    <button ref={launcherRef} className="chat-launcher" onClick={() => setOpen(true)} aria-label="Open portfolio guide" aria-expanded={open}>
      <Spark /><span>Ask the portfolio</span>
    </button>
    {open && <div className="chat-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
      <section ref={dialogRef} className="chat-drawer" role="dialog" aria-modal="true" aria-labelledby="chat-title">
        <header><div><span className="chat-agent-mark"><Message /></span><div><h2 id="chat-title">Portfolio guide</h2><p><span className="status-dot" /> Grounded in published work</p></div></div><button ref={closeButtonRef} onClick={() => setOpen(false)} aria-label="Close portfolio guide"><Close /></button></header>
        <div className="chat-messages" aria-live="polite">
          {messages.map((entry) => <div className={`chat-entry chat-entry-${entry.role}`} key={entry.id}>
            <div className="chat-bubble">{entry.content}</div>
            {entry.blocks?.map((block, index) => <ChatBlock key={`${entry.id}-${block.type}-${index}`} block={block} onPrompt={sendMessage} />)}
            {entry.suggestions && <div className="chat-suggestions">{entry.suggestions.map((suggestion) => <button onClick={() => sendMessage(suggestion)} key={suggestion}>{suggestion}</button>)}</div>}
          </div>)}
          {loading && <div className="chat-entry chat-entry-assistant"><div className="chat-bubble chat-thinking"><i /><i /><i /><span className="sr-only">Thinking</span></div></div>}
          <div ref={endRef} />
        </div>
        <form className="chat-composer" onSubmit={(event) => { event.preventDefault(); void sendMessage(input); }}>
          <label className="sr-only" htmlFor="portfolio-question">Ask about the portfolio</label>
          <textarea id="portfolio-question" value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask about AI systems, projects, or role fit…" rows={1} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void sendMessage(input); } }} />
          <button type="submit" disabled={loading || !input.trim()} aria-label="Send question"><Send /></button>
        </form>
      </section>
    </div>}
  </>;
}
