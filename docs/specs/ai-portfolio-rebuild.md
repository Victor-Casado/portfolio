# AI Portfolio Rebuild

## Objective

Replace the existing portfolio with a database-backed, curated AI engineering portfolio consisting of:

- a public portfolio homepage and project case-study routes;
- an admin panel for editing, previewing, publishing, and rolling back portfolio content;
- an OpenRouter-backed conversational interface that can choose validated, preformatted UI cards, buttons, and forms based on published database records.

## Product constraints

- Preserve the visual language of `feat/softclay-homepage-rewrite`: warm beige Soft Clay palette, Bricolage/Hanken typography, neumorphic raised/inset surfaces, sticky pill navigation, profile-first hero, and responsive behavior. Do not carry over unrelated product surfaces.
- There are no public user accounts. `/admin`, its draft preview, and its mutation API require a single-password admin session; no user database is maintained.
- The database is the single source of truth.
- Draft content must never be exposed to public pages or the chat agent.
- The agent may choose from an allowlist of presentation blocks but may not generate HTML, URLs, or portfolio facts.
- All model-selected record identifiers are validated and hydrated from the published portfolio snapshot on the server.
- The public portfolio and chat read the same published snapshot.
- The admin is a focused portfolio CMS, not a generic database editor.
- OpenRouter is the production model provider.

## Public experience

- `/` presents a concise profile, selected work, and contact actions.
- `/work/[slug]` presents a complete project case study.
- The public information architecture is intentionally limited to the homepage, project case studies, and the AI chat; it has no separate Work, Assistant, Experience, or Skills index pages.
- A global chat launcher opens an interactive chat drawer.
- Chat responses can include project collections, project details, contact actions, suggested prompts, comparisons, and predefined forms.

## Admin experience

- `/admin` edits profile, projects, links, resume metadata, and chat guidance.
- `/admin/login` creates a time-limited, HTTP-only admin session and the CMS provides a sign-out action.
- Admin can save drafts, preview the draft, publish it, and restore published content into a new draft.

## Acceptance criteria

- Saving a draft does not change the published portfolio.
- Publishing a draft updates both public pages and chat grounding.
- The model cannot invent records, unsupported block types, links, or form fields.
- Chat degrades to a useful deterministic response if OpenRouter is unavailable.
- Public routes contain no login or account flow; unauthenticated admin requests are rejected or redirected to `/admin/login`.
- Portfolio, case-study, admin, and chat flows work on desktop and mobile.
- Keyboard navigation, semantic HTML, reduced motion, and accessible contrast are supported.
- Unit tests cover the PortfolioContent, PortfolioChat, and ChatPresentation interfaces.
- End-to-end tests cover the admin authentication boundary, draft editing, publishing, public rendering, and chat card rendering.
