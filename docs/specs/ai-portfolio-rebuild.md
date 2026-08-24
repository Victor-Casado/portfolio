# AI Portfolio Rebuild

## Objective

Provide a curated, chat-first AI engineering portfolio whose public pages,
OpenRouter agent, interactive cards, buttons, comparisons, and forms are all
grounded in one versioned repository file.

## Content model

- `content/portfolio.json` is the only runtime source of portfolio facts.
- Content is added only from information the owner supplies in conversation or
  deliberately places in repository files.
- The repository contains no personal information by default.
- An incomplete content file renders a neutral empty state and does not expose
  the chat endpoint.
- There is no admin page, authentication layer, database, mutation API, draft,
  preview, publish, or rollback workflow.

## Public experience

- `/` is a chat-focused portfolio experience once the content file is complete.
- `/work/[slug]` renders case studies from the same content file.
- The model can choose allowlisted presentation blocks, but record identifiers,
  links, and portfolio facts are validated and hydrated from repository content.
- OpenRouter is the production model provider, with deterministic grounded
  fallback behavior when it is unavailable.
- The visual language remains the warm Soft Clay experience from the earlier
  branch, with a bounded, scrollable chat as the first-class interface.

## Acceptance criteria

- `/admin` and `/api/admin/*` resolve as missing routes.
- No admin credentials, session code, editor components, or admin-only styles
  remain.
- Public pages and chat use the same validated repository snapshot.
- The model cannot invent records, unsupported block types, links, or form
  fields.
- Desktop and mobile checks cover the empty content state and removed admin
  surface; unit tests cover the populated chat and card flows with fictional
  fixtures.
