Done when: the month-end close runs as an MCP Task backed by my step 19 Workflow, with a status tool for apps without Tasks; two events reach only the same shop through the Queue and say nothing from a record; closing a month asks a person first, with a sealed state that can't be replayed, and works in two calls where the app can't ask; a person demoted mid-way stops the work; the tests prove it; and `claude.png`, `chatgpt.png`, my decisions, grades, practice score and reflection are here and the work is tagged `step-23-done`.

# Step 23 notes: Long Work in the Chat

**Written by my co-founder on 2026-12-23. The code and its tests are done. On 2026-12-28 I reviewed and accepted `docs/long-work.md` and its three answers (decision log): the day-one notice for open days stands, no reminder before 48 hours, and no webhook before the pilot. On 2026-12-30 I ran it live in Claude and ChatGPT and saved `claude.png` and `chatgpt.png`.**

## What was built

- `docs/long-work.md`: the long tool, the two events, what can't be undone, and the fallback for each app. A co-founder draft; the step asks me to write it.
- `src/mcp/long-work.ts`: `start_close`, `get_job_status`, `tasks/get`, `tasks/update`, `tasks/cancel`, `events/list`, `events/poll`, and `close_month` with a confirmation.
- `src/mcp/events.ts`: each shop's event feed, under forced row-level security.
- `src/process/close-process.ts`: the close now reads the person's current role before each step and again before each approval is carried out.
- Deployed `ledger-desk-dev` on 2026-12-23 and ran `scripts/migrate-platform.ts` on the Neon dev branch: `mcp_events` is ready with forced row-level security and its `tenant` policy. `GET /mcp` returns 401 without a token. The triggers update still stopped at the account's Free plan limit of 5 cron triggers.

**One change from the step's wording.** The step says "ask for confirmation". My rule is that a person approves only by signed link. So the confirmation opens the signed-in approval page (MCP's URL elicitation), and the app's "accepted" is never taken as a yes.

## Tests

`test/long-work/long-work.test.ts`, 14 tests, all pass (the whole suite passed: 419 tests in 44 files; typecheck found no type errors in 194 files): the handle and the shop on the Workflow; the same status from both routes; the whole close to the end; another shop's handle; a person demoted mid-way; a reviewer demoted after the link was sent; events, their contents and another shop's subscriber; the confirmation; the sealed state replayed by another person, another shop, changed, for another month, and after expiry; the two-call way; a rejected close asked again.

**What the tests found.** After a person approved or rejected the close, `close_month` kept saying "waiting". The door replays its first answer to the same request, so a decided proposal came back. A rejected close could never have been asked again. Fixed; the test covers reject, reject, approve.

**Not test first.** The code and its tests were written together, so I did not see them fail first.

## Fallbacks each app needs

From the client matrix read on 2026-12-23: no listed app supports Tasks, so Claude and ChatGPT both use `get_job_status`. Events by poll are listed for Claude Code only.

**What the live try on 2026-12-30 showed (Claude and ChatGPT, Test Shop A).** Both apps took `start_close` as an ordinary tool answer with a job ID, not an MCP Task, and followed the job with `get_job_status` (for December 2026 the status was `waiting_for_days`). For `close_month` on the ready month (November 2026, 2 customers, Rs 1,550 outstanding) both apps used the two-call fallback: the tool returned a link to the signed approval page, the person decides there, then calls `close_month` again. Neither app opened the approval page itself. `claude.png` shows the start and the confirmation link; `chatgpt.png` shows the started job (with its Job ID) and the "Awaiting your confirmation" summary with the approval page link.

To have a month that was ready to close, I seeded November 2026 for Test Shop A (all days resolved, both statements approved) through the door before the try. The screenshots were taken at the confirmation step; the approval itself was not clicked then, so the confirmation stayed on screen.

## Gilsdorf grades (my co-founder's grading; accepted by me on 2026-12-28)

| Round | Grade | Why |
| --- | --- | --- |
| Correctness | 7/10 | 14 tests pass, including the full close. The event table is now on the Neon dev branch and the dev Worker is deployed. The live try in Claude and ChatGPT on 2026-12-30 reached the started job and the confirmation link. |
| Safety | 9/10 | The role is re-read before each step, the state is sealed, and the app can't answer for the person. |
| Clarity | 7/10 | One page says what is long, what is heard and what can't be undone. I haven't reviewed it. |

## Practice

Practice: 10 of 10 (step 23), answered on 2026-12-30.
Missed: none.

## What I would do differently

I would write the failing tests before the code. My co-founder wrote the code and its tests together, so I did not see them fail first, and the bug in `close_month` after a decision (it kept saying "waiting") was found by a test written alongside the fix. I would also sketch `docs/long-work.md` myself before the co-founder drafted it, and try `start_close` and the confirmation in Claude and ChatGPT earlier, so the real client fallbacks shape the design from the start.

## Reflection

- **What I learned:** Long work in a chat is mostly about state the server can read back. The job is read from the case file, so a stateless server can report it with `get_job_status`; the confirmation is sealed with `requestState`, bound to the person, the company, the tool and its arguments, and expires; and the person's "yes" is read from the books, never from what the app reports back. Where an app can't open the page, the two-call fallback keeps the same rule: a link to the signed approval page, then call again.
- **What was hard and how I got past it:** The door replays its first answer for the same request, so after a person decided, `close_month` kept saying "waiting", and a rejected close could never have been asked again. The reject, reject, approve test exposed it; the fix gives the retry a new idempotency key so a fresh proposal is made and the decision is still read from the books. Trying it live also showed that Claude and ChatGPT both use the status tool and the two-call link, not MCP Tasks or URL elicitation yet.
- **What I will learn next on my own:** I will read the MCP Tasks and Events specifications more closely and try a host that supports Tasks when one is available, keeping `get_job_status` and the two-call link as the fallbacks. I will also add the new tools to the tool-selection eval when I decide to spend on the paid run.

## Not done yet

- Four new tools and four screen tools are not in the tool-selection eval (not covered by the 2026-12-28 acceptance; the paid Groq eval is a separate spending decision).
- Commit, tag `step-23-done`, push.
