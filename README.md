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

Chat requests go to OpenRouter at request time, except for the "Does Victor fit
this role?" starter question, which opens the role-details form locally.
The chat server does not store conversations, cache responses or substitute
a scripted answer when the provider fails. Optional analytics stores chat
content separately in PostHog.

## PostHog

Leave `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` empty to disable analytics. To enable
it, set the public project token and `NEXT_PUBLIC_POSTHOG_HOST` (US by default,
`https://eu.i.posthog.com` for EU) before building. Enable Session Replay in
the same project and remove minimum duration and trigger filters to include
short visits. Set each recording group to 100% too. Groups can apply their
own sampling rules independently of the client's 100% sample rate.

**Before enabling**, account for visitor notice, consent and who has access.
Replay includes unsent drafts and role-fit fields. Submitted questions and
answers are also searchable as `chat_submitted` and `chat_answered` events.
Match them by `turn_id` and open the session replay for context. Chat failures
and resets, contact opens, case studies, demo opens and interactions are
tracked separately. Filter by `project_id` to follow a specific demo.
Open events count each time a view becomes visible, including returns via Back
or the chat. While replay runs, embedded demos capture up to four frames per
second. Demo errors and load failures are captured. Replay starts a moment
after the chat box is usable, so text typed and deleted before then is lost.
Network timings are enabled. Request bodies, headers and console logs are
unnecessary for replay and are left to project settings.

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
