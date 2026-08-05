# Victor Casado — AI engineering portfolio

A curated portfolio with two deliberate surfaces: a public, database-backed body of work and an interactive portfolio guide. The guide uses OpenRouter tool calling to decide when a structured project card, comparison, contact action, or role-fit form will answer a visitor better than prose alone.

## Local setup

Requirements: Node.js 20+ and, for persistent content, PostgreSQL.

```bash
npm install
cp .env.example .env.local
npm run dev
```

The site is available at `http://localhost:3000`; the editor is at `/admin`. In development, the app can run against seeded in-memory content so the complete experience can be reviewed immediately. Production requires `DATABASE_URL` unless `PORTFOLIO_USE_MEMORY=true` is explicitly set for an ephemeral review deployment.

## Environment

```dotenv
DATABASE_URL=postgres://...
PORTFOLIO_USE_MEMORY=false
ADMIN_PASSWORD=choose-a-strong-password
SESSION_SECRET=at-least-32-random-characters
OPENROUTER_API_KEY=...
OPENROUTER_MODEL=openrouter/auto
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

`ADMIN_PASSWORD` and `SESSION_SECRET` are required for the admin panel. `OPENROUTER_API_KEY` enables the live guide; without it, a deterministic database search provides grounded project cards instead. Keep all three server secrets out of `NEXT_PUBLIC_*` variables.

## Database

```bash
npm run db:migrate
npm run db:seed
```

Content is stored as versioned JSONB snapshots. Editors work on a private draft, preview it behind the admin session, and publish the complete snapshot atomically. Public pages and chat read only the published version.

## Quality checks

```bash
npm test
npm run test:e2e
npm run typecheck
npm run lint
npm run build
```

## Architecture and safety

- `PortfolioContent` isolates persistence and publish semantics from the UI.
- `PortfolioChatEngine` owns the bounded model/tool loop.
- `ChatPresentation` accepts an allowlisted set of UI intents, then hydrates their facts and links from published content. Model-generated HTML, URLs, IDs, and arbitrary form definitions are never rendered.
- Admin sessions are signed, HTTP-only, same-site cookies. Mutation routes validate the session, request origin, and complete content schema.
- The chat API validates input, limits request history, rate-limits callers, applies a provider timeout, and falls back to local published-data search.
- The included rate limiters are bounded process-local safeguards. Use deployment-shared rate-limit storage when horizontally scaling or exposing the admin publicly.

The model can choose the presentation. The database remains the source of truth.
