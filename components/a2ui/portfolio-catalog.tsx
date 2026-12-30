"use client";

import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef } from "react";
import Image from "next/image";
import { z } from "zod";
import { Catalog, CommonSchemas } from "@a2ui/web_core/v0_9";
import { createComponentImplementation, type ReactComponentImplementation } from "@a2ui/react/v0_9";
import { PORTFOLIO_CATALOG_ID } from "@/lib/a2ui/protocol";
import { ROLE_FIT_PRIORITY_MAX_LENGTH, ROLE_FIT_ROLE_MAX_LENGTH } from "@/lib/chat/role-fit";
import { formatCopy } from "@/lib/portfolio/copy";
import type { ChatContent } from "@/lib/portfolio/repo-content";
import type { Project, SiteCopy } from "@/lib/portfolio/schema";
import { CompactProjectCard } from "../compact-project-card";
import { ContactDetails } from "../contact-dialog";
import { ArrowRight, ArrowUpRight, Play } from "../icons";

/**
 * The portfolio's A2UI catalog. The agent can only ask for these components;
 * project facts come from the checked-in records, never from the agent.
 */

export type PortfolioA2uiEnvironment = {
  projects: ReadonlyMap<string, Project>;
  experience: ReadonlyMap<string, ChatContent["experience"][number]>;
  profile: ChatContent["profile"];
  copy: SiteCopy["chat"];
  homeCopy: SiteCopy["home"];
  /** Opens a project's case study straight into its demo. */
  openDemo?: (projectId: string) => void;
  /** Opens the contact dialog outside the cards, so it stays open when a new answer removes them. */
  openContact: () => void;
};

export const PortfolioA2uiContext = createContext<PortfolioA2uiEnvironment | null>(null);

function useEnvironment() {
  const environment = useContext(PortfolioA2uiContext);
  if (!environment) throw new Error("Portfolio A2UI components need PortfolioA2uiContext");
  return environment;
}

function childKey(child: string | { id: string; basePath?: string }) {
  return typeof child === "string" ? child : `${child.id}:${child.basePath ?? ""}`;
}

const ColumnApi = { name: "Column", schema: z.object({ children: CommonSchemas.ChildList }) };
const RowApi = { name: "Row", schema: z.object({ children: CommonSchemas.ChildList }) };
const HeadingApi = { name: "Heading", schema: z.object({ text: CommonSchemas.DynamicString }) };
const TextApi = { name: "Text", schema: z.object({ text: CommonSchemas.DynamicString }) };
const ProjectCardApi = {
  name: "ProjectCard",
  schema: z.object({
    projectId: z.string(),
    size: z.enum(["full", "compact"]).optional(),
    action: CommonSchemas.Action,
  }),
};
const TimelineApi = {
  name: "Timeline",
  schema: z.object({
    entries: z.array(z.object({
      experienceId: z.string(),
      related: z.array(z.object({ projectId: z.string(), action: CommonSchemas.Action })).optional(),
    })),
  }),
};
const ProfileCardApi = { name: "ProfileCard", schema: z.object({}) };
const SkillsCardApi = { name: "SkillsCard", schema: z.object({}) };
const ContactCardApi = { name: "ContactCard", schema: z.object({}) };
const RoleFitFormApi = {
  name: "RoleFitForm",
  schema: z.object({
    role: CommonSchemas.DynamicString,
    priority: CommonSchemas.DynamicString,
    action: CommonSchemas.Action,
  }),
};

/**
 * Widens the first card of each odd run of project cards, so no row is left
 * half empty and the most relevant card gets the room for its summary.
 * Headings, timelines and other full-width items end a run.
 */
function widenOddCards(grid: HTMLElement | null) {
  if (!grid) return;
  let run: Element[] = [];
  const endRun = () => {
    if (run.length % 2) run[0].classList.add("a2ui-slot-wide");
    run = [];
  };
  for (const slot of grid.children) {
    if (slot.querySelector(":scope > * > article .chat-card-primary-link")) run.push(slot);
    else endRun();
  }
  endRun();
}

const Column = createComponentImplementation(ColumnApi, ({ props, buildChild }) => (
  <div ref={widenOddCards} className="a2ui-column">
    {(props.children ?? []).map((child) => (
      <div key={childKey(child)} className="a2ui-slot">
        {typeof child === "string" ? buildChild(child) : buildChild(child.id, child.basePath)}
      </div>
    ))}
  </div>
));

const Row = createComponentImplementation(RowApi, ({ props, buildChild }) => (
  <div ref={widenOddCards} className="chat-project-grid a2ui-row">
    {(props.children ?? []).map((child) => (
      <div key={childKey(child)} className="a2ui-slot">
        {typeof child === "string" ? buildChild(child) : buildChild(child.id, child.basePath)}
      </div>
    ))}
  </div>
));

const Heading = createComponentImplementation(HeadingApi, ({ props }) => (
  <h2 className="a2ui-heading">{props.text}</h2>
));

const Text = createComponentImplementation(TextApi, ({ props }) => (
  <p className="a2ui-text">{props.text}</p>
));

const ProjectCard = createComponentImplementation(ProjectCardApi, ({ props }) => {
  const { projects, copy, openDemo } = useEnvironment();
  const project = projects.get(props.projectId);
  if (!project) return null;
  const accent = { "--project-accent": project.accent } as React.CSSProperties;
  const open = () => void props.action?.();
  const label = `${copy.openCaseStudyLabel}: ${project.title}`;
  if (props.size === "compact") {
    return <CompactProjectCard project={project} openLabel={copy.openCaseStudyLabel} onOpen={open} />;
  }
  return <article className="chat-project-card chat-picture-card" style={accent}>
    {project.imageUrl
      ? <Image className="chat-card-media" src={project.imageUrl} alt={project.imageAlt} width={640} height={360} sizes="(max-width: 600px) 100vw, (max-width: 720px) 50vw, 450px" />
      : <div className="chat-card-media chat-card-cover" aria-hidden="true">{project.coverLabel || project.tech[0]}</div>}
    <div className="chat-card-body">
      <h2>{project.title}</h2>
      {project.demo && openDemo ? <p><button type="button" className="chat-card-demo-tag" aria-label={`${copy.demoLabel}: ${project.title}`} onClick={() => openDemo(project.id)}><Play />{copy.demoLabel}</button></p> : null}
      <p className="chat-card-summary">{project.summary}</p>
      <div className="chat-card-actions">
        <button type="button" className="chat-card-primary-link" onClick={open} aria-label={label}>{copy.openCaseStudyLabel} <ArrowRight /></button>
        {project.repoUrl ? <a href={project.repoUrl} target="_blank" rel="noreferrer" aria-label={`${copy.repositoryLabel}: ${project.title}`}>{copy.repositoryLabel} <ArrowUpRight /></a> : null}
      </div>
    </div>
  </article>;
});

const Timeline = createComponentImplementation(TimelineApi, ({ props }) => {
  const { experience, projects, copy } = useEnvironment();
  const rows = (props.entries ?? []).flatMap(({ experienceId, related }) => {
    const entry = experience.get(experienceId);
    if (!entry) return [];
    const links = (related ?? []).flatMap(({ projectId, action }) => {
      const project = projects.get(projectId);
      return project ? [{ project, open: () => void action?.() }] : [];
    });
    return [{ entry, links }];
  });
  if (!rows.length) return null;
  return <article className="chat-project-card timeline-card">
    <ol className="timeline">
      {rows.map(({ entry, links }) => (
        <li key={entry.id} className={entry.current ? "timeline-row is-current" : "timeline-row"}>
          <span className="timeline-dot" aria-hidden="true" />
          <p className="timeline-period">{entry.period.split(" · ").map((range) => <span key={range}>{range}</span>)}</p>
          <div className="timeline-body">
            <h2>{entry.title}</h2>
            <p className="timeline-org">
              {entry.organization}
              {entry.kind !== "work" ? <>{" "}<span className={`timeline-kind timeline-kind-${entry.kind}`}>{copy.cards.kinds[entry.kind]}</span></> : null}
            </p>
          {links.length || entry.link ? <div className="timeline-links">
            {links.map(({ project, open }) => (
              <button key={project.id} type="button" onClick={open} aria-label={`${copy.openCaseStudyLabel}: ${project.title}`}>
                {project.title} <ArrowRight />
              </button>
            ))}
            {entry.link ? <a href={entry.link.url} target="_blank" rel="noreferrer">{entry.link.label} <ArrowUpRight /></a> : null}
          </div> : null}
          </div>
        </li>
      ))}
    </ol>
  </article>;
});

const ProfileCard = createComponentImplementation(ProfileCardApi, () => {
  const { profile, homeCopy, copy, openContact } = useEnvironment();
  const links = [
    profile.linkedinUrl ? { label: homeCopy.linkedinLabel, href: profile.linkedinUrl } : null,
    profile.githubUrl ? { label: homeCopy.githubLabel, href: profile.githubUrl } : null,
    profile.resumeUrl ? { label: homeCopy.resumeLabel, href: profile.resumeUrl } : null,
  ].filter((link): link is { label: string; href: string } => link !== null);
  return <article className="chat-project-card profile-card">
    <div className="profile-card-identity">
      <Image src={profile.photoUrl} alt="" width={56} height={56} />
      <div>
        <h2>{profile.name}</h2>
        <p className="profile-meta">{profile.location}</p>
      </div>
    </div>
    <p>{profile.headline}</p>
    {profile.availability ? <p className="profile-availability">{profile.availability}</p> : null}
    {links.length ? <nav className="profile-links" aria-label={copy.cards.linksLabel}>
      {links.map((link) => <a key={link.label} href={link.href} target="_blank" rel="noreferrer">{link.label} <ArrowUpRight /></a>)}
      {profile.email ? <button type="button" onClick={openContact}>{homeCopy.contactLabel}</button> : null}
    </nav> : null}
  </article>;
});

const SkillsCard = createComponentImplementation(SkillsCardApi, () => {
  const { profile, copy } = useEnvironment();
  return <article className="chat-project-card skills-card">
    {profile.skills.length ? <section>
      <h2>{copy.cards.skillsHeading}</h2>
      <ul className="chat-card-tech">{profile.skills.map((skill) => <li key={skill}>{skill}</li>)}</ul>
    </section> : null}
    {profile.languages.length ? <section>
      <h2>{copy.cards.languagesHeading}</h2>
      <ul className="chat-card-tech">{profile.languages.map((language) => <li key={language}>{language}</li>)}</ul>
    </section> : null}
  </article>;
});

const ContactCard = createComponentImplementation(ContactCardApi, () => {
  const { profile, homeCopy } = useEnvironment();
  if (!profile.email) return null;
  return <article className="chat-project-card contact-card">
    <h2>{homeCopy.contactTitle}</h2>
    <ContactDetails profile={profile} copy={homeCopy} />
  </article>;
});

/** Lines a field shows before it scrolls. Text within the limits fits, even on narrow phones. */
const FIELD_MAX_LINES = 8;

/** Grows a one-row textarea to fit its text, and scrolls inside only once that would fill the visible chat or bury the message under it. */
function fitField(field: HTMLTextAreaElement | null) {
  if (!field) return;
  // Measuring resets the scroll position, which would hide what's being typed at the end of a long paste.
  const { scrollTop } = field;
  field.style.height = "auto";
  const log = field.closest<HTMLElement>(".chat-messages");
  // Leaves room for the 28 px fade and the space around the field.
  const maxHeight = Math.min(log ? log.clientHeight - 56 : Infinity, parseFloat(getComputedStyle(field).lineHeight) * FIELD_MAX_LINES);
  const fullHeight = field.scrollHeight + field.offsetHeight - field.clientHeight;
  field.style.height = `${Math.min(fullHeight, maxHeight)}px`;
  field.style.overflowY = fullHeight > maxHeight ? "auto" : "hidden";
  field.scrollTop = scrollTop;
}

/** Keeps the role-fit form and its submit button above the 28 px fade without pushing the active field off the top. */
function keepFormInView(field: HTMLTextAreaElement) {
  const form = field.form;
  const log = form?.closest<HTMLElement>(".chat-messages");
  if (!form || !log) return;
  const formRect = form.getBoundingClientRect();
  const logRect = log.getBoundingClientRect();
  const fieldRect = field.getBoundingClientRect();
  const desired = formRect.bottom - (logRect.bottom - 28);
  const needForField = fieldRect.bottom - (logRect.bottom - 28);
  const headroom = Math.max(0, fieldRect.top - logRect.top - 12);
  const delta = Math.min(Math.max(desired, needForField), headroom);
  if (delta > 0) log.scrollBy({ top: delta });
}

/** Enter submits the form, as it would in a one-line field. */
function submitOnEnter(event: React.KeyboardEvent<HTMLTextAreaElement>) {
  // Safari confirms an IME word with a 229 keydown after composition ends.
  if (event.key !== "Enter" || event.nativeEvent.isComposing || event.keyCode === 229) return;
  event.preventDefault();
  event.currentTarget.form?.requestSubmit();
}

function RoleFitField({ label, placeholder, limit, value, onChange }: {
  label: string;
  placeholder: string;
  limit: number;
  value: string;
  onChange: (value: string) => void;
}) {
  const { copy } = useEnvironment();
  const id = useId();
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const isTooLong = value.trim().length > limit;
  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    fitField(field);
    // The message under a long text is already there, so it's kept in view too.
    if (document.activeElement === field) keepFormInView(field);
  }, [value]);
  return <span className="role-fit-field">
    <label className="sr-only" htmlFor={id}>{label}</label>
    <textarea ref={fieldRef} id={id} rows={1} value={value} onChange={(event) => onChange(event.target.value)} onKeyDown={submitOnEnter} placeholder={placeholder} autoComplete="off" aria-invalid={isTooLong} aria-describedby={isTooLong ? `${id}-error` : undefined} />
    {isTooLong ? <span id={`${id}-error`} className="role-fit-error" role="alert">{formatCopy(copy.roleFit.fieldTooLong, { limit })}</span> : null}
  </span>;
}

const RoleFitForm = createComponentImplementation(RoleFitFormApi, ({ props }) => {
  const { copy: chatCopy } = useEnvironment();
  const copy = chatCopy.roleFit;
  const formRef = useRef<HTMLFormElement>(null);
  const role = props.role ?? "";
  const priority = props.priority ?? "";
  const fits = (text: string, limit: number) => Boolean(text.trim()) && text.trim().length <= limit;
  const ready = fits(role, ROLE_FIT_ROLE_MAX_LENGTH) && fits(priority, ROLE_FIT_PRIORITY_MAX_LENGTH);
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    let lastWidth = -1;
    const observer = new ResizeObserver(() => {
      const width = form.clientWidth;
      if (Math.abs(width - lastWidth) < 1) return;
      lastWidth = width;
      form.querySelectorAll<HTMLTextAreaElement>(".role-fit-mad-lib textarea").forEach(fitField);
    });
    observer.observe(form);
    return () => observer.disconnect();
  }, []);
  return <form ref={formRef} className="role-fit-form" onSubmit={(event) => {
    event.preventDefault();
    if (ready) void props.action?.();
  }}>
    <p className="role-fit-mad-lib">
      <span>{copy.leadIn}</span>
      <RoleFitField label={copy.roleLabel} placeholder={copy.rolePlaceholder} limit={ROLE_FIT_ROLE_MAX_LENGTH} value={role} onChange={props.setRole} />
      <span>{copy.connector}</span>
      <RoleFitField label={copy.priorityLabel} placeholder={copy.priorityPlaceholder} limit={ROLE_FIT_PRIORITY_MAX_LENGTH} value={priority} onChange={props.setPriority} />
    </p>
    <button type="submit" disabled={!ready}>{copy.submitLabel} <ArrowRight /></button>
  </form>;
});

export const portfolioCatalog = new Catalog<ReactComponentImplementation>(
  PORTFOLIO_CATALOG_ID,
  "v0.9",
  [Column, Row, Heading, Text, ProjectCard, Timeline, ProfileCard, SkillsCard, ContactCard, RoleFitForm],
);
