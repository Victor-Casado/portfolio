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

The default model is `openai/gpt-oss-safeguard-20b`, the requested paid model.
It is a 21B-parameter safety reasoning model with tool-call support on OpenRouter;
deployments must verify its behavior on the site's chat flows. `OPENROUTER_MODEL`
overrides this default, including paid model IDs. Requests use the lowest-latency
eligible provider, require support for the requested tools, and cap provider
prices at $0.15 per million input tokens and $0.60 per million output tokens,
with no per-request fee. These are unit-price limits, not a monthly spending cap;
set a credit limit on the OpenRouter API key for a total spending limit.

The agent gets one eight-second
provider budget for its full response, including follow-up question generation.
When that budget expires, the server cancels the active provider request and
returns the repository-grounded fallback.

Provider routing uses `data_collection: "deny"`. The public disclosure remains
in the JSON content. OpenRouter account-level logging preferences are separate.
Do not send confidential information or personal data through this endpoint.
See [OpenRouter provider routing](https://openrouter.ai/docs/guides/routing/provider-selection).

Provider failures emit `[chat.provider_failure]` in server logs with the model,
a fixed reason code, and an HTTP status when available. Keys, prompts, provider
response bodies, and stack traces are not logged or returned to visitors.
An HTTP 200 from `/api/chat` can still be a fallback; deployment smoke checks
must assert `source === "openrouter"` to verify the real provider path.
Sensitive Vercel variables cannot be verified by reading an exported env file.

No personal profile or project data is included in runtime defaults. Automated
unit tests use isolated fictional fixtures that are never imported by the
runtime content loader.
