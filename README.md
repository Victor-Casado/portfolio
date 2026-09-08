# Victor Casado

A chat-first profile built from one checked-in JSON document. Visitors can ask
about Victor's work, inspect model-selected project cards, open case studies,
and run a structured role-fit prompt.

## Local development

```bash
npm install
npm run dev
```

Set `OPENROUTER_API_KEY` in `.env.local`. `OPENROUTER_MODEL` is optional and
defaults to `poolside/laguna-xs-2.1`. `NEXT_PUBLIC_SITE_URL` is also optional.

All public facts, projects, prompts, links, and interface copy live in
`content/portfolio.json`. The current facts came from Victor's LinkedIn review.
There is no database, admin page, login, mutable content API, or direct
case-study route.

Each chat request goes to OpenRouter at request time. The app does not cache
responses, persist conversations, or substitute a scripted answer when the
provider fails. The model returns a concise message, follow-up questions,
optional project IDs, and an optional role-form flag. Project IDs are resolved
against the checked-in records before the UI renders cards.

## Checks

```bash
npm test
npm run typecheck
npm run lint
npm run build
npm run test:e2e
```
