# Focused profile implementation and verification

Review the finished experience in isolation. The user explicitly rejected a comparison against the previous branch as the review boundary.

The acceptance checklist is the findings and visitor journeys in `2026-09-03-live-profile-review.md`. A passing build or mocked chat test does not prove model usefulness.

## Completed implementation slices

- `8a84884`: reset aborts the pending request, immediately restores the composer, and ignores stale responses. Browser regression failed before the fix and passed afterward.
- `84dfded`: oversized drafts are rejected before entering history, retained for editing, and explained with the 2,000-character limit. HTTP rate limits preserve the draft and report Retry-After. The long-paste regression failed before the fix and passed afterward.
- `d758077`: shorter hero, compact starting cards, starter questions above evidence, 16px composer. First-screen tests pass at 1280x720, 390x844 and 320x740. Desktop and mobile screenshots inspected through browser controls.
- `30efdc3`: latest suggestions only, collapsible earlier evidence, old forms removed, new-answer positioning, reading-history indicator, compact comparisons, larger reading text, simplified popup without duplicate technology panels. Desktop and mobile browser suites passed at this stage, including boundary scroll handoff. Popup screenshots inspected at desktop and 390px width.

## Still in progress

Direct model answers and source checking are not signed off. The experimental implementation accepts a structured answer or plain text, then checks support against the recorded facts in a separate model context. It validates record IDs and rejects unchecked answers. Model-written questions are checked for answerability.

The first preview returned only generic fallbacks because Laguna returned plain text rather than answer tool calls. Routing plain text through the checker produced a useful two-sentence PR-review explanation with no cards, and explicitly identified missing vendor and contact information. Some checker calls still failed to return the requested structure. A subsequent preview tests required tool choice with an auto-mode compatibility fallback. Do not merge or call this complete until the full live prompt matrix passes.

Known work remaining:

- Verify reliable direct answers, generated follow-ups, ownership, unknown facts, role fit, and adversarial input with the actual configured model.
- Remove all temporary `[DEBUG-focused-chat]` diagnostics.
- Update legacy tests that expected generic cards when prose was discarded. Preserve safety checks and actual visitor behavior assertions.
- Audit response density, keyboard/focus, long conversations, reset and input recovery against the final deployed build.
- Run typecheck, lint, full unit suite and full browser suite after final edits.
- Independent Standards and Spec reviews must inspect final state in isolation, per user instruction.
- Commit, push, merge and verify production only after the implementation and preview checks are complete.

Production has not changed during this work. The configured model remains `poolside/laguna-xs-2.1` and the existing Vercel API key has not been replaced or exposed.
