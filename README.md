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

The default model is `thinkingmachines/inkling-small:free`. The server also
accepts OpenRouter's `openrouter/free` router or another model ID ending in
`:free`; it ignores model overrides that could incur usage charges. OpenRouter
routes eligible Inkling requests by latency. The agent gets one eight-second
provider budget for its full response, including follow-up question generation.
When that budget expires, the server cancels the active provider request and
returns the repository-grounded fallback.

Inkling Small's free endpoint logs prompts and outputs and uses them to improve
Thinking Machines Lab's models, products, and services. OpenRouter says it
disassociates logged session data from the account and other persistent
identifiers before use. The deployment's OpenRouter account must allow free
endpoints that train on request data. Do not send confidential information or
personal data through this endpoint. Review the current policy on the
[OpenRouter model page](https://openrouter.ai/thinkingmachines/inkling-small%3Afree)
before deployment.

No personal profile or project data is included in runtime defaults. Automated
unit tests use isolated fictional fixtures that are never imported by the
runtime content loader.
