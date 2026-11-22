"use client";

import { createContext, useContext, useId } from "react";
import { z } from "zod";
import { Catalog, CommonSchemas } from "@a2ui/web_core/v0_9";
import { createComponentImplementation, type ReactComponentImplementation } from "@a2ui/react/v0_9";
import { PORTFOLIO_CATALOG_ID } from "@/lib/a2ui/protocol";
import { ROLE_FIT_PRIORITY_MAX_LENGTH, ROLE_FIT_ROLE_MAX_LENGTH } from "@/lib/chat/role-fit";
import { formatCopy } from "@/lib/portfolio/copy";
import { formatProjectMeta } from "@/lib/portfolio/format";
import type { Project, SiteCopy } from "@/lib/portfolio/schema";
import { ArrowRight, ArrowUpRight } from "../icons";

/**
 * The portfolio's A2UI catalog. The agent can only ask for these components;
 * project facts come from the checked-in records, never from the agent.
 */

export type PortfolioA2uiEnvironment = {
  projects: ReadonlyMap<string, Project>;
  copy: SiteCopy["chat"];
  /** Earlier answers render their cards in the compact style. */
  compact: boolean;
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
const RoleFitFormApi = {
  name: "RoleFitForm",
  schema: z.object({
    role: CommonSchemas.DynamicString,
    priority: CommonSchemas.DynamicString,
    action: CommonSchemas.Action,
  }),
};

const Column = createComponentImplementation(ColumnApi, ({ props, buildChild }) => (
  <div className="a2ui-column">
    {(props.children ?? []).map((child) => (
      <div key={childKey(child)} className="a2ui-slot">
        {typeof child === "string" ? buildChild(child) : buildChild(child.id, child.basePath)}
      </div>
    ))}
  </div>
));

const Row = createComponentImplementation(RowApi, ({ props, buildChild }) => (
  <div className="chat-project-grid a2ui-row">
    {(props.children ?? []).map((child) => (
      <div key={childKey(child)} className="a2ui-slot">
        {typeof child === "string" ? buildChild(child) : buildChild(child.id, child.basePath)}
      </div>
    ))}
  </div>
));

const Heading = createComponentImplementation(HeadingApi, ({ props }) => (
  <h4 className="a2ui-heading">{props.text}</h4>
));

const Text = createComponentImplementation(TextApi, ({ props }) => (
  <p className="a2ui-text">{props.text}</p>
));

const ProjectCard = createComponentImplementation(ProjectCardApi, ({ props }) => {
  const { projects, copy, compact } = useEnvironment();
  const project = projects.get(props.projectId);
  if (!project) return null;
  const accent = { "--project-accent": project.accent } as React.CSSProperties;
  const open = () => void props.action?.();
  const label = `${copy.openCaseStudyLabel}: ${project.title}`;
  if (compact || props.size === "compact") {
    return <article className="chat-project-card chat-project-compact" style={accent}>
      <span>{project.kicker}</span>
      <button type="button" className="chat-card-primary-link" onClick={open} aria-label={label}>{project.title} <ArrowUpRight /></button>
    </article>;
  }
  return <article className="chat-project-card" style={accent}>
    <div className="chat-card-heading"><span>{formatProjectMeta(project.kicker, project.year)}</span></div>
    <h4>{project.title}</h4>
    <p>{project.summary}</p>
    <ul className="chat-card-tech" aria-label={formatCopy(copy.technologiesLabel, { project: project.title })}>
      {project.tech.slice(0, 3).map((technology) => <li key={technology}>{technology}</li>)}
    </ul>
    <div className="chat-card-actions">
      <button type="button" className="chat-card-primary-link" onClick={open} aria-label={label}>{copy.openCaseStudyLabel} <ArrowRight /></button>
    </div>
  </article>;
});

const RoleFitForm = createComponentImplementation(RoleFitFormApi, ({ props }) => {
  const { copy: chatCopy } = useEnvironment();
  const copy = chatCopy.roleFit;
  const id = useId();
  const role = props.role ?? "";
  const priority = props.priority ?? "";
  const complete = Boolean(role.trim() && priority.trim());
  return <form className="role-fit-form" onSubmit={(event) => {
    event.preventDefault();
    if (complete) void props.action?.();
  }}>
    <p className="role-fit-mad-lib">
      <span>{copy.leadIn}</span>
      <label htmlFor={`${id}-role`}>
        <span className="sr-only">{copy.roleLabel}</span>
        <input id={`${id}-role`} value={role} onChange={(event) => props.setRole(event.target.value)} placeholder={copy.rolePlaceholder} autoComplete="off" maxLength={ROLE_FIT_ROLE_MAX_LENGTH} />
      </label>
      <span>{copy.connector}</span>
      <label htmlFor={`${id}-priority`}>
        <span className="sr-only">{copy.priorityLabel}</span>
        <input id={`${id}-priority`} value={priority} onChange={(event) => props.setPriority(event.target.value)} placeholder={copy.priorityPlaceholder} autoComplete="off" maxLength={ROLE_FIT_PRIORITY_MAX_LENGTH} />
      </label>
    </p>
    <button type="submit" disabled={!complete}>{copy.submitLabel} <ArrowRight /></button>
  </form>;
});

export const portfolioCatalog = new Catalog<ReactComponentImplementation>(
  PORTFOLIO_CATALOG_ID,
  "v0.9",
  [Column, Row, Heading, Text, ProjectCard, RoleFitForm],
);
