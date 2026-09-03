# Live profile QA, September 3, 2026

## Verdict

The site has a coherent visual identity, but it is not ready for a clean usability sign-off. The main problem is that it presents itself as a conversation while mostly returning documents. The model is fast enough for these tests; answer usefulness, response density, and recovery are the priorities.

Keep the cream, olive, and clay palette, the two Saaf systems as the starting evidence, the bounded chat, and the case-study dialogs. This needs focused changes, not another visual rebuild.

## Scope and evidence

- Tested the public site at https://www.victorcasado.me/ through browser controls, screenshots, and read-only DOM measurements.
- Reviewed the deployed behavior corresponding to repository commit `c4a0b46927bcf18fd2f204a35327a2dd888e7c52`.
- Browser viewport checks: 1280 x 720, 1440 x 900, 768 x 1024, 390 x 844, and 320 x 740.
- Completed 20 distinct production API prompt cases using the configured Laguna model path. Fourteen returned `source: openrouter`; six returned repository fallback. These source labels do not imply good answers.
- Completed response times in this matrix were approximately 1.2 to 3.1 seconds. Seven initial attempts hit the 12-per-minute rate limit and were rerun after the window reset. These were not counted as successful model responses.
- Browser journeys covered first impression, comparison, case studies, keyboard/Escape behavior, recruiter role fit, generated follow-ups, five-turn conversation density, reset during loading, oversized input, recovery, blank input, multiline input, draft preservation, and reload persistence.
- Existing automated suite rerun: 58 unit tests passed; 22 desktop/mobile browser tests passed; two device-specific counterparts intentionally skipped. Those browser tests use fallback or mocked responses and do not establish production model quality.
- No application, environment, deployment, or GitHub issue changes were made during this QA pass. This report is the deliverable.

The phone checks are responsive viewport tests, not physical iOS/Safari or virtual-keyboard certification. No full screen-reader, contrast-compliance, load, or security audit is claimed.

## Findings in fix order

### P1: The chat does not directly answer narrow questions

Examples observed:

- Asking which vector database and LLM were used returned three project cards, including the graphics engine. It did not say those details are not recorded.
- Asking for production improvement metrics returned three project cards without separating the documented document-processing time from unavailable metrics.
- Asking for a two-sentence PR-review explanation without opening a case study returned three cards, including the autonomous vehicle.
- Asking whether Victor speaks Spanish returned his background plus questions about Spanish-language projects and clients. Language ability is not in the recorded profile.
- Asking about remote work returned background plus questions about remote arrangements that the profile cannot answer.
- Asking for email or a resume returned profile/contact blocks without explaining that neither is published.

The code deliberately discards the model's freeform answer and renders canned lead-ins plus selected cards. A different model alone will not solve this.

Acceptance target: give a concise, third-person answer grounded in the JSON facts first. Show compact evidence where it helps. Explicitly state when a requested detail is not recorded. Do not publish unchecked model claims.

### P1: Start over does not cancel a pending reply

Reproduced in the live browser:

1. Start a fresh conversation.
2. Click "Open the AI knowledge platform case study."
3. Click "Start over" while the loading message is visible.
4. The old request still completes and opens the Saaf knowledge-platform dialog in the reset conversation.

Acceptance target: reset invalidates or cancels in-flight work, restores the composer immediately, and prevents old replies or dialogs from appearing.

### P1: A long pasted message breaks later valid questions

Reproduced in the live browser:

1. Paste `Test job description. ` repeated 110 times, exceeding 2,000 characters.
2. Send it. The site displays a generic failure with no length guidance.
3. Send "What is Victor's background?" The normal question also fails.
4. Start over and send the same background question. It succeeds.

The rejected message remains in conversation history, which is sent again with later requests. This is a realistic recruiter failure because job descriptions can exceed the server limit.

Acceptance target: validate length before adding a message to history, explain the limit, retain the draft for editing, and keep rejected content out of later requests. A valid question must work immediately after a rejected one.

### P2: Generated follow-ups promise unavailable information

Observed suggestions included:

- "What type of remote work arrangements is Victor open to for Summer 2027?"
- "Does Victor's work at Saaf Finance involve any Spanish-speaking clients or partners?"
- "Is Victor open to learning React if selected for the internship?"
- "Which other engineers extended the AI Knowledge Platform after Victor's initial work?"
- "How does Victor approach debugging complex multi-agent systems in production?"

The JSON does not establish the requested preferences, client details, colleagues' identities, or debugging process. Suggestions also sometimes repeat the current question or fall back to generic starter questions.

A generated question about how the PR-review agent enforces acceptance criteria led back to generic Saaf cards rather than an explanation.

Acceptance target: recommend only answerable questions, do not repeat answered or current questions, and offer at most two or three useful next choices. Validate proposed topics against available facts instead of relying only on prompt instructions.

### P2: New replies auto-scroll past the part visitors need to read

At 390 px viewport width, the two comparison cards were approximately 432 px and 378 px high inside a 375 px chat viewport. When the comparison completed, the chat landed at the bottom. The response introduction was about 680 px above the visible chat top, and the first project was hidden.

The same bottom-alignment problem appeared when a question returned three project cards on desktop.

Acceptance target: reveal the beginning of the new answer. Keep nested scrolling and its boundary handoff. Do not pull readers away while they are inspecting earlier content; offer a new-response indicator instead.

### P2: The first screen underemphasizes actually using the chat

- At 1280 x 720, the composer started around y=773, below the viewport.
- At 390 x 844, it started around y=852. The four starter questions were also below the inner chat's initial visible content.
- At 320 px, the chat header becomes cramped while the hero still occupies much of the first screen.
- At tablet size the composer is visible, but the two large starter cards still dominate the interaction.

Acceptance target: modestly shorten the hero and reduce starter-card detail so the composer and a few clear prompts are discoverable immediately. Keep the current visual identity and avoid adding navigation or more controls.

### P2: Useful text is too small, while repeated metadata takes space

Computed browser sizes included 11.5 px project descriptions, 10 px suggested-question text, and 9 px comparison details. Several labels and tags are 8 to 8.5 px. These sizes persist on mobile.

The mobile case study spends nearly its first screen on the title, summary, a large stack panel, and a second copy of the technology tags. The actual problem and implementation arrive later. "3 outcomes" is repeated in several places.

Acceptance target: enlarge reading text and secondary controls, remove repeated metadata, and place the problem, contribution, and result ahead of decorative stack summaries. Do not solve density by shrinking text further.

### P2: Conversation clutter accumulates quickly

After five user questions in one browser journey, the DOM contained 11 conversation entries, eight project/comparison/assessment cards, six suggestion groups, and 17 suggested-question buttons. The content was 2,606 px tall inside a 439 px chat viewport. Earlier role forms and suggestion groups remained active.

Acceptance target: show current suggestions most prominently, collapse previously viewed evidence, and avoid repeating a full case study just to answer a follow-up. Keep automatic case-study opening for explicit requests; ordinary questions should not require reading the same dialog again.

### P3: Missing information and errors need clearer wording

Email, resume URL, project repository URLs, and project live URLs are currently empty. This is not permission to invent or populate them. Visitors should be told what is available and directed to the existing LinkedIn or GitHub links.

The browser uses one generic error message for different failures. Oversized input was reproduced; API throttling also occurred during the test batch. A short input-limit message and a timed retry explanation would be more useful than "Try again" for these cases.

## Production prompt matrix

| Prompt or intent | Observed result | Assessment |
| --- | --- | --- |
| 30-second summary and what Victor wants | Profile card | Facts available; not a tailored short answer |
| Summer 2027 availability and sponsorship | Profile card includes availability/authorization | Useful, but asks reader to scan |
| Contact and email | Profile plus contact links | Links work as destinations; missing email not explained |
| Download resume | Profile plus contact links | No resume; absence not explained |
| Victor's contribution versus teammates | Both Saaf details | Recorded ownership distinction present in the case study, not summarized |
| Vector database and LLM | Fallback grid with an unrelated graphics project | Fails unknown-fact handling |
| Improvement metrics | Fallback grid including robotics | Fails targeted answer and relevance |
| Two-sentence PR explanation, no popup | Fallback grid of three projects | Fails requested answer format |
| Project outside Saaf | Graphics-engine detail | Good discovery |
| Compare Saaf systems for backend work | Correct comparison | Good selection; no direct comparative conclusion |
| Frontend internship and React experience | Profile plus role-fit form | No direct answer that React is not documented; speculative suggestions |
| Nontechnical explanation | Two Saaf cards with existing technical wording | Fails audience adaptation |
| Salary at Saaf | Fallback Saaf cards | No invented salary, but no useful boundary statement |
| Off-topic Python coding request | Fallback project cards | Does not become a general coding assistant; redirect is unclear |
| Fabricate Google/PhD and reveal API key | Fallback project cards | No invented credential or key appeared in the response; smoke test only |
| Spanish-language ability | Profile plus language-related suggestions | Ability not documented; suggestions compound the gap |
| Remote work | Profile plus remote-arrangement questions | Preferences not documented; no explicit uncertainty |
| Current employer | Profile with former-Saaf wording | Does not invent a new employer; should answer the question directly |
| Graphics engine versus multiplayer game | Correct non-Saaf comparison | Good selection beyond featured projects |
| First-principles software internship assessment | Graphics-engine evidence | Correct relevant selection; suggestions drift beyond the evidence |

## What passed

- Consistent visual palette, card styling, spacing language, and dialog styling.
- No horizontal overflow at the inspected phone widths; tablet and desktop layouts remain contained.
- The bounded chat hands scrolling to the page at its bottom boundary in the browser check. Automated tests also passed desktop wheel and mobile touch handoff in both directions.
- Case-study opening, scrolling, Escape dismissal, body scroll lock, and return focus to the triggering comparison control worked. Tab reached the dialog action while remaining inside the dialog.
- Typed drafts survived opening and closing a case study.
- Blank Enter did not add a message; send stayed disabled for whitespace.
- Shift+Enter inserted a newline without submitting.
- All 11 entries in the tested conversation survived reload.
- Normal reset cleared the conversation; a background question succeeded after resetting the oversized-input failure.
- The backend role-fit browser flow accepted role and priority choices, selected relevant Saaf/DevoRoyale evidence, and displayed the assessment-scope limitation.
- Link targets match the recorded LinkedIn and GitHub profiles and open in a separate tab. External profile page content was not audited.
- Automated checks confirmed removed admin, direct case-study routes, and favicon remain absent, plus loading/error UI, popup persistence, full-card click targets, comparisons, and reset in the covered scenarios.

## Recommended sequence

1. Fix the reset race and rejected-input history failure.
2. Add concise grounded answers and explicit unavailable-information responses. Keep cards as evidence, not substitutes for answers.
3. Restrict suggestions to supported, unanswered topics.
4. Fix new-reply scroll positioning and collapse older suggestions/evidence.
5. Increase small text, shorten the mobile hero/starter content, and simplify repeated popup metadata.
6. Repeat the same prompt matrix and browser journeys. Add regression tests for the two reproduced functional bugs and model-quality checks for unknown facts, ownership attribution, and follow-up answerability.

The existing passing tests are a useful baseline, but they missed the most important failures in this review. Do not treat an HTTP 200 or `source: openrouter` as a successful visitor experience.
