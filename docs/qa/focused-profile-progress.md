# Release verification

Reviewed as a standalone product on September 8, 2026.

## Current experience

- Short identity statement, bounded chat, four starter questions, two compact
  Saaf cards, and LinkedIn/GitHub links.
- Live OpenRouter prose, generated follow-up questions, allowlisted project
  cards, a role-fit form, and popup case studies.
- One checked-in JSON source for all personal facts and project content.
- No database, admin page, login, direct case-study route, navbar, or favicon.
- No response cache, browser persistence, or scripted answer fallback.

## Local checks

- `npm test`: 4 passed.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm run build`: passed.
- `npm run test:e2e`: 21 passed and 3 engine-specific wheel checks skipped
  across desktop/mobile Chromium and WebKit.

The browser suite covers first-screen focus, responsive overflow, model prose,
generated questions, model-selected cards, case-study dialogs, the role-fit
form, reset, loading, provider failure recovery, bounded scroll handoff, and
removed routes.

Production deployment and live-model browser checks are recorded after merge.
