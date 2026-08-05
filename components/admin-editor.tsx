"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Experience, PortfolioDocument, Project, SkillGroup } from "@/lib/portfolio/schema";
import { ArrowUpRight, Database, Shield, Spark } from "./icons";

type Tab = "profile" | "projects" | "experience" | "skills" | "chat";

const emptyProject = (): Project => ({
  id: `project-${Date.now()}`,
  slug: `project-${Date.now()}`,
  title: "New project",
  kicker: "Project focus",
  summary: "What this project demonstrates.",
  problem: "The problem this project solves.",
  solution: "The approach and implementation.",
  architecture: "The important architecture and engineering decisions.",
  outcomes: ["Outcome or evidence"],
  tech: ["TypeScript"],
  year: String(new Date().getFullYear()),
  featured: false,
  visibility: "case-study",
  repoUrl: "",
  liveUrl: "",
  imageUrl: "",
  accent: "#9cffc8",
});

const emptyExperience = (): Experience => ({
  id: `experience-${Date.now()}`,
  role: "New role",
  organization: "Organization",
  period: "Year — year",
  summary: "What this experience demonstrates.",
  highlights: [],
  tech: ["TypeScript"],
});

const emptySkillGroup = (): SkillGroup => ({
  category: "New skill group",
  items: ["Skill"],
});

function TextField({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (value: string) => void; type?: string }) {
  return <label className="admin-field"><span>{label}</span><input type={type} value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}

function TextArea({ label, value, onChange, rows = 4 }: { label: string; value: string; onChange: (value: string) => void; rows?: number }) {
  return <label className="admin-field"><span>{label}</span><textarea rows={rows} value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}

export function AdminEditor({ initialDraft, initialPublished, databaseConnected }: { initialDraft: PortfolioDocument; initialPublished: PortfolioDocument; databaseConnected: boolean }) {
  const [draft, setDraft] = useState(initialDraft);
  const [savedDraft, setSavedDraft] = useState(initialDraft);
  const [published, setPublished] = useState(initialPublished);
  const [tab, setTab] = useState<Tab>("profile");
  const [selectedProject, setSelectedProject] = useState(initialDraft.projects[0]?.id ?? "");
  const [status, setStatus] = useState("Draft loaded");
  const [busy, setBusy] = useState(false);
  const project = draft.projects.find((item) => item.id === selectedProject) ?? draft.projects[0];
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(savedDraft), [draft, savedDraft]);

  function updateProfile(key: keyof PortfolioDocument["profile"], value: string) {
    setDraft((current) => ({ ...current, profile: { ...current.profile, [key]: value } }));
  }

  function updateProject(key: keyof Project, value: Project[keyof Project]) {
    if (!project) return;
    setDraft((current) => ({ ...current, projects: current.projects.map((item) => item.id === project.id ? { ...item, [key]: value } : item) }));
  }

  async function mutate(action: "save" | "publish" | "restore") {
    if (action === "restore" && !confirm("Discard the saved draft and restore the currently published portfolio?")) return;
    setBusy(true); setStatus(action === "publish" ? "Publishing…" : "Saving…");
    try {
      const response = await fetch("/api/admin/content", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action === "restore" ? { action } : { action, content: draft }) });
      const result = await response.json() as { content?: PortfolioDocument; message?: string; error?: string };
      if (!response.ok || !result.content) throw new Error(result.error ?? "Request failed");
      setDraft(result.content); setSavedDraft(result.content); if (action === "publish") setPublished(result.content); setStatus(result.message ?? "Saved");
    } catch (error) { setStatus(error instanceof Error ? error.message : "Could not save"); }
    finally { setBusy(false); }
  }

  function addProject() { const next = emptyProject(); setDraft((current) => ({ ...current, projects: [...current.projects, next] })); setSelectedProject(next.id); setTab("projects"); }
  function deleteProject() { if (!project || !confirm(`Remove ${project.title} from this draft?`)) return; setDraft((current) => ({ ...current, projects: current.projects.filter((item) => item.id !== project.id) })); setSelectedProject(draft.projects.find((item) => item.id !== project.id)?.id ?? ""); }

  return <main className="admin-shell">
    <aside className="admin-sidebar">
      <Link className="brand" href="/"><span className="brand-mark">VC</span><span>Portfolio CMS</span></Link>
      <nav aria-label="Admin sections">{(["profile", "projects", "experience", "skills", "chat"] as Tab[]).map((item) => <button className={tab === item ? "active" : ""} onClick={() => setTab(item)} key={item}>{item}</button>)}</nav>
      <div className="admin-sidebar-footer"><span className={databaseConnected ? "connected" : "local"}><Database /> {databaseConnected ? "Postgres connected" : "Local memory mode"}</span><form method="post" action="/api/admin/logout"><button type="submit">Sign out</button></form></div>
    </aside>
    <section className="admin-workspace">
      <header><div><span className="eyebrow">Content workspace</span><h1>{tab === "profile" ? "Profile and links" : tab === "projects" ? "Case studies" : tab}</h1></div><div className="admin-actions"><span>{status}{dirty ? " · unsaved changes" : ""}</span><a href="/admin/preview" target="_blank">Preview <ArrowUpRight /></a><button disabled={busy} onClick={() => void mutate("save")}>Save draft</button><button className="publish" disabled={busy} onClick={() => void mutate("publish")}><Spark /> Publish</button></div></header>
      <div className="admin-content">
        {tab === "profile" && <div className="admin-form-grid">
          <TextField label="Name" value={draft.profile.name} onChange={(value) => updateProfile("name", value)} />
          <TextField label="Location" value={draft.profile.location} onChange={(value) => updateProfile("location", value)} />
          <TextField label="Role line" value={draft.profile.roleLine} onChange={(value) => updateProfile("roleLine", value)} />
          <TextArea label="Headline" value={draft.profile.headline} onChange={(value) => updateProfile("headline", value)} rows={2} />
          <TextArea label="Introduction" value={draft.profile.intro} onChange={(value) => updateProfile("intro", value)} />
          <TextField label="Availability / current status" value={draft.profile.availability} onChange={(value) => updateProfile("availability", value)} />
          <TextField label="Email" type="email" value={draft.profile.email} onChange={(value) => updateProfile("email", value)} />
          <TextField label="GitHub URL" type="url" value={draft.profile.githubUrl} onChange={(value) => updateProfile("githubUrl", value)} />
          <TextField label="LinkedIn URL" type="url" value={draft.profile.linkedinUrl} onChange={(value) => updateProfile("linkedinUrl", value)} />
          <TextField label="Résumé URL" value={draft.profile.resumeUrl} onChange={(value) => updateProfile("resumeUrl", value)} />
        </div>}
        {tab === "projects" && <div className="project-editor-layout">
          <aside className="project-editor-list"><button className="add-project" onClick={addProject}>+ New project</button>{draft.projects.map((item) => <button className={project?.id === item.id ? "active" : ""} onClick={() => setSelectedProject(item.id)} key={item.id}><span style={{ background: item.accent }} /><div><strong>{item.title}</strong><small>{item.featured ? "Featured" : "Hidden from home"}</small></div></button>)}</aside>
          {project && <div className="project-editor-form">
            <div className="admin-form-grid two"><TextField label="Title" value={project.title} onChange={(value) => updateProject("title", value)} /><TextField label="Slug" value={project.slug} onChange={(value) => updateProject("slug", value)} /><TextField label="Internal ID" value={project.id} onChange={(value) => { updateProject("id", value); setSelectedProject(value); }} /><TextField label="Year" value={project.year} onChange={(value) => updateProject("year", value)} /></div>
            <TextField label="Kicker" value={project.kicker} onChange={(value) => updateProject("kicker", value)} />
            <TextArea label="Summary" value={project.summary} onChange={(value) => updateProject("summary", value)} />
            <TextArea label="Problem" value={project.problem} onChange={(value) => updateProject("problem", value)} />
            <TextArea label="Solution" value={project.solution} onChange={(value) => updateProject("solution", value)} />
            <TextArea label="Architecture" value={project.architecture} onChange={(value) => updateProject("architecture", value)} />
            <div className="admin-form-grid two"><TextField label="Technologies (comma separated)" value={project.tech.join(", ")} onChange={(value) => updateProject("tech", value.split(",").map((item) => item.trim()).filter(Boolean))} /><TextField label="Outcomes (one per line)" value={project.outcomes.join(" | ")} onChange={(value) => updateProject("outcomes", value.split("|").map((item) => item.trim()).filter(Boolean))} /></div>
            <div className="admin-form-grid two"><TextField label="Repository URL" type="url" value={project.repoUrl} onChange={(value) => updateProject("repoUrl", value)} /><TextField label="Live URL" type="url" value={project.liveUrl} onChange={(value) => updateProject("liveUrl", value)} /><TextField label="Image URL" value={project.imageUrl} onChange={(value) => updateProject("imageUrl", value)} /><TextField label="Accent color" type="color" value={project.accent} onChange={(value) => updateProject("accent", value)} /></div>
            <div className="admin-inline-controls"><label><input type="checkbox" checked={project.featured} onChange={(event) => updateProject("featured", event.target.checked)} /> Featured on homepage</label><label>Visibility<select value={project.visibility} onChange={(event) => updateProject("visibility", event.target.value as Project["visibility"])}><option value="public">Public repository</option><option value="private">Private repository</option><option value="case-study">Case study only</option></select></label><button className="danger" onClick={deleteProject}>Delete project</button></div>
          </div>}
        </div>}
        {tab === "experience" && <div className="stack-editor">
          <button className="stack-add" onClick={() => setDraft((current) => ({ ...current, experience: [...current.experience, emptyExperience()] }))}>+ New experience</button>
          {draft.experience.map((item, index) => <article key={item.id}>
            <div className="admin-form-grid two"><TextField label="Role" value={item.role} onChange={(value) => setDraft((current) => ({ ...current, experience: current.experience.map((entry, i) => i === index ? { ...entry, role: value } : entry) }))} /><TextField label="Organization" value={item.organization} onChange={(value) => setDraft((current) => ({ ...current, experience: current.experience.map((entry, i) => i === index ? { ...entry, organization: value } : entry) }))} /><TextField label="Period" value={item.period} onChange={(value) => setDraft((current) => ({ ...current, experience: current.experience.map((entry, i) => i === index ? { ...entry, period: value } : entry) }))} /></div>
            <TextArea label="Summary" value={item.summary} onChange={(value) => setDraft((current) => ({ ...current, experience: current.experience.map((entry, i) => i === index ? { ...entry, summary: value } : entry) }))} />
            <TextArea label="Highlights (one per line)" value={item.highlights.join("\n")} onChange={(value) => setDraft((current) => ({ ...current, experience: current.experience.map((entry, i) => i === index ? { ...entry, highlights: value.split("\n").map((part) => part.trim()).filter(Boolean) } : entry) }))} />
            <TextField label="Technologies (comma separated)" value={item.tech.join(", ")} onChange={(value) => setDraft((current) => ({ ...current, experience: current.experience.map((entry, i) => i === index ? { ...entry, tech: value.split(",").map((part) => part.trim()).filter(Boolean) } : entry) }))} />
            <button className="stack-delete" onClick={() => setDraft((current) => ({ ...current, experience: current.experience.filter((_, i) => i !== index) }))}>Delete experience</button>
          </article>)}
        </div>}
        {tab === "skills" && <div className="stack-editor">
          <button className="stack-add" onClick={() => setDraft((current) => ({ ...current, skills: [...current.skills, emptySkillGroup()] }))}>+ New skill group</button>
          {draft.skills.map((group, index) => <article key={`${group.category}-${index}`}><TextField label="Category" value={group.category} onChange={(value) => setDraft((current) => ({ ...current, skills: current.skills.map((entry, i) => i === index ? { ...entry, category: value } : entry) }))} /><TextArea label="Skills (comma separated)" value={group.items.join(", ")} onChange={(value) => setDraft((current) => ({ ...current, skills: current.skills.map((entry, i) => i === index ? { ...entry, items: value.split(",").map((item) => item.trim()).filter(Boolean) } : entry) }))} rows={2} /><button className="stack-delete" onClick={() => setDraft((current) => ({ ...current, skills: current.skills.filter((_, i) => i !== index) }))}>Delete skill group</button></article>)}
        </div>}
        {tab === "chat" && <div className="admin-form-grid"><TextArea label="Welcome message" value={draft.chat.welcome} onChange={(value) => setDraft((current) => ({ ...current, chat: { ...current.chat, welcome: value } }))} /><TextArea label="Suggested prompts (one per line)" value={draft.chat.prompts.join("\n")} onChange={(value) => setDraft((current) => ({ ...current, chat: { ...current.chat, prompts: value.split("\n").map((item) => item.trim()).filter(Boolean) } }))} /><div className="admin-info"><Shield /><div><strong>Safe presentation</strong><p>The model may select published IDs and predefined cards, but cannot create links, HTML, projects, or form fields.</p></div></div></div>}
      </div>
      <footer><button disabled={busy} onClick={() => void mutate("restore")}>Discard draft and restore published content</button><span>Published headline: {published.profile.headline}</span></footer>
    </section>
  </main>;
}
