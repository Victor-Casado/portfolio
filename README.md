# Victor Casado

A chat-first profile built from one checked-in JSON document. The assistant can
handle general questions while using Victor's LinkedIn-backed experience when
it is relevant. Visitors can inspect model-selected project cards, open case
studies, and run a structured role-fit prompt.

## Local development

```bash
git submodule update --init
npm install
npm run dev
```

`npm run dev` and `npm run build` first build the Atreides demo from the bot's
repo in `vendor/atreides`.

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
scripted answer when the provider fails.

## A2UI

Rich chat content is rendered with [A2UI](https://a2ui.org) v0.9. The model
returns a concise message plus an optional flat list of components from the
portfolio catalog (`Column`, `Row`, `Heading`, `Text`, `ProjectCard`).
`lib/a2ui/compile.ts` treats that list as untrusted: it drops unknown
components and project IDs, cuts the tree to what is reachable from one root,
caps its size, and adds the actions and data bindings itself. The result is a
standard A2UI message stream (`createSurface`, `updateComponents`,
`updateDataModel`) returned with the answer.

In the browser, `components/a2ui/` holds the catalog implementations and a
lazily loaded `MessageProcessor` from `@a2ui/web_core`, rendered with
`@a2ui/react`. Project cards read their facts from `content/portfolio.json`,
not from the model. Opening a case study and submitting the role-fit form
(`RoleFitForm`, server-only) are A2UI actions handled by the chat.

## Checks

```bash
npm run typecheck
npm run lint
npm run build
```
