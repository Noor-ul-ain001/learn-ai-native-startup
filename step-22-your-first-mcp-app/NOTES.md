Done when: the day's review opens as a screen inside the chat, built with the standard MCP Apps API; every click is a tool call checked again on the server; the same review works in text alone; the same React component renders the approval page; customer data never runs as code and the payload stays in budget; another shop can't load it; and `claude.png`, `chatgpt.png`, `text.png`, my decisions, grades, practice score and reflection are here and the work is tagged `step-22-done`.

# Step 22 notes: Your First MCP App

**Written by my co-founder on 2026-12-23. The code and its tests are done. On 2026-12-28 I reviewed and accepted `docs/screens.md` and its two answers (decision log): a reviewer may approve a day, and the pass lasts 30 minutes. The step is not done yet: see "Not done yet".**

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

Mine to do: score out of the step's questions, and the domains I missed.

## Reflection

Mine to write: what I learned, what was hard, what I learn next.

## Not done yet

- `claude.png`, `chatgpt.png`, `text.png` in Claude, ChatGPT and a text-only app (needs my sign-in).
- What I would do differently, in my own words.
- Practice score and reflection, in my own words.
- Commit, tag `step-22-done`, push.
