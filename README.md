# Interactive AI portfolio

A chat-first portfolio grounded in versioned repository content, with an
OpenRouter-backed presentation agent.

## Local development

```bash
npm install
npm run dev
```

The public site is available at `http://localhost:3000`. There is no admin page,
login, database, mutable content API, or publish workflow.

Runtime content comes only from `content/portfolio.json`. The file intentionally
starts empty. Portfolio facts supplied in chat can be added there and committed;
the same validated snapshot feeds public pages, OpenRouter grounding, project
cards, comparisons, forms, contact actions, and case studies.

## Environment

Copy `.env.example` to `.env.local` and set:

- `OPENROUTER_API_KEY`
- optionally `OPENROUTER_MODEL` and `NEXT_PUBLIC_SITE_URL`

The default model is OpenRouter's `openrouter/free` router. It selects a
currently available free model that supports the request's tools. Set
`OPENROUTER_MODEL=thinkingmachines/inkling-small:free` to pin Inkling Small
while that free endpoint remains available. The server ignores model overrides
that are not `openrouter/free` or a model ID ending in `:free`.

No personal profile or project data is included in runtime defaults. Automated
unit tests use isolated fictional fixtures that are never imported by the
runtime content loader.
