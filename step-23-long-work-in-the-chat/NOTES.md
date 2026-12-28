Done when: the month-end close runs as an MCP Task backed by my step 19 Workflow, with a status tool for apps without Tasks; two events reach only the same shop through the Queue and say nothing from a record; closing a month asks a person first, with a sealed state that can't be replayed, and works in two calls where the app can't ask; a person demoted mid-way stops the work; the tests prove it; and `claude.png`, `chatgpt.png`, my decisions, grades, practice score and reflection are here and the work is tagged `step-23-done`.

# Step 23 notes: Long Work in the Chat

**Written by my co-founder on 2026-12-23. The code and its tests are done. On 2026-12-28 I reviewed and accepted `docs/long-work.md` and its three answers (decision log): the day-one notice for open days stands, no reminder before 48 hours, and no webhook before the pilot. The step is not done yet: see "Not done yet".**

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

From the client matrix read on 2026-12-23, not from a live try: no listed app supports Tasks, so Claude and ChatGPT both use `get_job_status`. Events by poll are listed for Claude Code only.

## Gilsdorf grades (my co-founder's grading; accepted by me on 2026-12-28)

| Round | Grade | Why |
| --- | --- | --- |
| Correctness | 7/10 | 14 tests pass, including the full close. The event table is now on the Neon dev branch and the dev Worker is deployed. No live app yet. |
| Safety | 9/10 | The role is re-read before each step, the state is sealed, and the app can't answer for the person. |
| Clarity | 7/10 | One page says what is long, what is heard and what can't be undone. I haven't reviewed it. |

## Practice

Mine to do.

## Reflection

Mine to write.

## Not done yet

- `claude.png` and `chatgpt.png`, and the real list of fallbacks from trying it.
- Four new tools and four screen tools are not in the tool-selection eval (not covered by the 2026-12-28 acceptance; the paid Groq eval is a separate spending decision).
- What I would do differently, in my own words.
- Practice score and reflection, in my own words.
- Commit, tag `step-23-done`, push.
