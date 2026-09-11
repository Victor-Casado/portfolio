# Victor Casado

A chat-first profile built from one checked-in JSON document. The assistant can
handle general questions while using Victor's LinkedIn-backed experience when
it is relevant. Visitors can inspect model-selected project cards, open case
studies, and run a structured role-fit prompt.

## Local development

```bash
npm install
npm run dev
```

Set `OPENROUTER_API_KEY` in `.env.local`. `OPENROUTER_MODEL` is optional and
defaults to `openai/gpt-4.1-mini`. `NEXT_PUBLIC_SITE_URL` is also
optional.

All public facts, projects, links, and interface copy live in
`content/portfolio.json`. The current facts came from Victor's LinkedIn review.
There is no database, admin page, login, mutable content API, or direct
case-study route.

Chat requests go to OpenRouter at request time, except for an explicit,
incomplete first-turn role-fit request that opens the role-details form locally.
The app does not cache responses, persist conversations, or substitute a
scripted answer when the provider fails. The model returns a concise message,
optional project IDs, an optional role-form flag, and an optional case study to
open. Project IDs are resolved against the checked-in records before the UI
renders cards.

## Checks

```bash
npm test
npm run typecheck
npm run lint
npm run build
npm run test:e2e
```
