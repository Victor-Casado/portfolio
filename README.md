# Interactive AI portfolio

A chat-first portfolio with an authenticated content editor and OpenRouter-backed presentation agent.

## Local development

```bash
npm install
npm run dev
```

The public site is available at `http://localhost:3000`; the authenticated editor is at `/admin`.

The repository does not choose or configure a persistent storage provider. Until one is selected, local edits are held in memory and reset when the development server restarts. Runtime content starts empty and nothing is published automatically.

## Environment

Copy `.env.example` to `.env.local` and set:

- `ADMIN_PASSWORD`
- `SESSION_SECRET`
- `OPENROUTER_API_KEY`
- optionally `OPENROUTER_MODEL` and `NEXT_PUBLIC_SITE_URL`

No personal profile or project data is included in runtime defaults. Automated tests use isolated fictional fixtures.
