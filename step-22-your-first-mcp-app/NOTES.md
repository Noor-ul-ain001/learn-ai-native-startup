Done when: the day's review opens as a screen inside the chat, built with the standard MCP Apps API; every click is a tool call checked again on the server; the same review works in text alone; the same React component renders the approval page; customer data never runs as code and the payload stays in budget; another shop can't load it; and `claude.png`, `chatgpt.png`, `text.png`, my decisions, grades, practice score and reflection are here and the work is tagged `step-22-done`.

# Step 22 notes: Your First MCP App

**Written by my co-founder on 2026-12-23. The code and its tests are done. On 2026-12-28 I reviewed and accepted `docs/screens.md` and its two answers (decision log): a reviewer may approve a day, and the pass lasts 30 minutes. On 2026-12-30 I checked the review screen in Claude and ChatGPT and the same review as text alone, using made-up data for 5 December 2026 in a test shop: see `claude.png`, `chatgpt.png` and `text.png`.**

## What was built

- `docs/screens.md`: the one decision the screen helps with, the roles, and what each button calls. A co-founder draft; the step asks me to sketch it.
- `src/screens/app/`: one React component. `mcp-entry.tsx` runs it in the chat; `page-entry.tsx` runs it on `/approve`.
- `src/mcp/screens.ts`: `review_open_questions` for the model, and three screen-only tools (`save_review_draft`, `submit_review`, `decide_approval`).
- `/approve`: the person signs in and decides. The signed pass lasts 30 minutes and works once.
- Deployed `ledger-desk-dev` on 2026-12-23: the `ReviewDrafts` object was created, `GET /approve` serves the page, and `GET /mcp` returns 401 without a token. The triggers update still stopped at the account's Free plan limit of 5 cron triggers.
- `src/screens/drafts-object.ts`: a half-finished review, one Durable Object per person per shop, deleted after 14 days.

**Hidden is not protected.** The model can call a screen-only tool by name. So every tool checks the role again, and approving needs a pass that the server puts only in the result's `_meta`, outside the model's context.

## Tests

- `test/screens/review-tools.test.ts` (13), `approve-page.test.ts` (6, including the whole sign-in, one-shop and open-approval path), `ui/review-screen.test.tsx` (7), and one more in `test/worker/customer-door.test.ts`. All pass.
- The whole suite passed after the changes: 419 tests in 44 files. Typecheck found no type errors in 194 files.
- I looked at the screen rendered at 760 px (light) and 500 px (dark). At 320 x 640 px in Chrome, using the approval page with made-up data (review and waiting states): no horizontal overflow, Reject 75 x 44 px, Approve 288 x 44 px, the focus ring is 3 px, and the dark theme applies. Not yet checked in a real host.

**Not test first.** My co-founder wrote this step's code before its tests. The step wants the reverse.

## Gilsdorf grades (my co-founder's grading; accepted by me on 2026-12-28)

| Round | Grade | Why |
| --- | --- | --- |
| Correctness | 7/10 | The tests pass, but no real app has shown the screen. |
| Safety | 8/10 | Role checked on every call, pass kept from the model, strict page policy. The code was written before its tests. |
| Clarity | 7/10 | `screens.md` explains each button. English only, and not reviewed by me. |

## Practice

Practice: 9 of 10 (step 22), answered on 2026-12-28.
Missed: Domain 4, Building Universal AI Applications (4.9 MCP Apps and Generative UI) — question 9 (use the standard MCP Apps API only, with no client-specific calls).

## What I would do differently

Next time I would write the screen's sketch in `docs/screens.md` myself and the failing tests before any code was written. In this step my co-founder wrote the screen and its tests in the same pass, so I did not see the tests fail first. I would also try the screen in Claude and ChatGPT earlier, so what the hosts actually support shapes the design before the rest is finished.

## Reflection

- **What I learned:** An MCP App is only an interface onto my server. Every click must be checked again on the server as the signed-in person; a tool hidden from the model is not protected; and the signed pass must stay outside the model's context. The same tool also needs a complete text answer, and the screen must use only the standard MCP Apps API so it works in Claude, ChatGPT and the approval page.
- **What was hard and how I got past it:** The hardest idea was why a hidden tool still needs a signed pass — the model can call it by name. Reading how the pass lives in `_meta` and is checked by the door made it click. I got 9 of 10 practice questions right; question 9 reminded me why client-specific calls would break the other app.
- **What I will learn next on my own:** I will read the MCP Apps security and host docs, try the review screen in both hosts, and practise writing failing tests before building the next screen.

## Evidence checked on 2026-12-30

- `claude.png`: in Claude, asking "Use the Ledger Desk connector and review 5 December 2026" opened the interactive review screen for a made-up day in a test shop (3 things need an answer: lines 2 and 5 unclear, lines 3 and 4 repeat).
- `chatgpt.png`: the same request in ChatGPT, with the Ledger Desk connector enabled, opened the same review screen.
- `text.png`: a text-only MCP Inspector CLI call to `review_open_questions` for `2026-12-05` returned the same review as text (no screen rendered).

## Not done yet

- Commit, tag `step-22-done`, push.
