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

- `npm test`: 7 passed.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm run build`: passed.
- `npm run test:e2e`: 21 passed and 3 engine-specific wheel checks skipped
  across desktop/mobile Chromium and WebKit.

The browser suite covers first-screen focus, responsive overflow, model prose,
generated questions, model-selected cards, case-study dialogs, the role-fit
form, reset, loading, provider failure recovery, bounded scroll handoff, and
removed routes.

## Preview checks

- Compared Laguna XS 2.1, GPT-OSS 20B and 120B, Gemini 2.5 Flash Lite,
  Ministral 8B and 14B, and Mistral Small 3.2 against the same nine profile
  questions. GPT-OSS 120B was the only low-cost candidate that consistently
  followed the message, card, question, and role-form contract.
- Verified the deployed API against Saaf work, current roles, languages,
  ownership boundaries, project comparison, role setup, a completed role
  assessment, explicit case-study opening, and an unrelated request. All nine
  returned valid structured answers on the final preview.
- Verified in the deployed browser that model-selected cards open the popup,
  the role form submits, generated questions continue the chat, and reset
  restores the first screen.

Production deployment and live-model browser checks are recorded after merge.
