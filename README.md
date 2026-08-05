# Victor Casado — AI engineering portfolio

A curated portfolio with two deliberate surfaces: a public, database-backed body of work and an interactive portfolio guide. The guide uses OpenRouter tool calling to decide when a structured project card, comparison, contact action, or role-fit form will answer a visitor better than prose alone.

## Local setup

Requirements: Node.js 20+ and, for persistent content, PostgreSQL.

```bash
npm install
cp .env.example .env.local
npm run dev
```

The site is available at `http://localhost:3000`; the editor is at `/admin`. In development, the app can run against seeded in-memory content so the complete experience can be reviewed immediately. Production requires `DATABASE_URL`.

## Environment

```dotenv
DATABASE_URL=postgres://...
OPENROUTER_API_KEY=...
OPENROUTER_MODEL=openrouter/auto
NEXT_PUBLIC_SITE_URL=http://localhost:3000
TRUSTED_CLIENT_IP_HEADER=
```

`OPENROUTER_API_KEY` enables the live guide; without it, a deterministic database search provides grounded project cards instead. Keep it out of `NEXT_PUBLIC_*` variables. The product intentionally has no accounts, sessions, or login screen; `/admin` opens directly.

Leave `TRUSTED_CLIENT_IP_HEADER` empty when Next.js is directly reachable. Set it only to a header that your deployment edge strips and rewrites (for example, `x-real-ip` behind a controlled reverse proxy); Vercel deployments use `x-vercel-forwarded-for` automatically.

## Database

```bash
npm run db:migrate
npm run db:seed
```

Content is stored as versioned JSONB snapshots. Editors work on a draft, preview it from the CMS, and publish the complete snapshot atomically. Public portfolio pages and chat read only the published version.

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
- Admin mutations validate request origin and the complete content schema. The editor has no login or session layer by product design.
- The chat API validates input, limits request history, rate-limits callers, applies a provider timeout, and falls back to local published-data search.
- The included rate limiters are bounded process-local safeguards. Use deployment-shared rate-limit storage when horizontally scaling or exposing the admin publicly.

The model can choose the presentation. The database remains the source of truth.
