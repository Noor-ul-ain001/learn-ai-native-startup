Done when: `metrics.md` has my targets and what a false positive looks like for each, committed before any user; every job writes usage rows with one correlation ID through the worker, the Workflow, the connector and the logs, with tests; the weekly report runs on fifty made-up jobs; the survey is ready; and my predictions, grades, practice score and reflection are here and the work is tagged `step-25-done`.

# Step 25 notes: Measure Before Launch

**Written by my co-founder on 2026-12-23. The code and drafts are done. On 2026-12-28 I accepted the targets in `metrics.md` as recorded (decision log), to be committed on their own before any user. My predictions, practice score and reflection are not done.**

## What was built

- **Usage rows** (`src/platform/usage.ts`). One for each model call, one when a review is opened, one when a page is decided, one when a close ends. No customer, amount or photo in any of them.
- **One ID for each job.** It is worked out from the shop and the job (a day's page or a month's close), so a replay or another process always gets the same one.
- **Accepted or corrected.** A page counts as accepted only when the owner confirmed exactly what the worker read. Any changed or filled-in line makes it corrected.
- **The weekly report** (`scripts/weekly-report.ts`).

## The made-up baseline

Fifty invented jobs in four invented shops, on a Postgres stand-in on my laptop, not the Neon dev branch. It shows that the report works and says nothing about owners.

| Week of 2026-11-30 | Made up |
| --- | --- |
| Active shops | 3 |
| Jobs | 14 |
| Model cost for each job | $0.00034 |
| Pages accepted exactly as read | 3 of 12 |
| Median review time | 4 minutes |

The real baseline starts with the first pilot.

## Tests

`test/platform/usage.test.ts`: one row for each model call, failed calls included; one ID in the read, the review, the decision and the logs; a shop reads only its own rows; rows can't be changed or deleted; the report against numbers worked out by hand. The tests came after the code.

Targeted run on 2026-12-23 (`test/platform`, including `usage.test.ts`): part of 160 passing tests in 21 files.

## On the Neon dev branch

`scripts/migrate-platform.ts` ran on 2026-12-23 and created the `usage` table (forced row-level security). `node --env-file=.dev.vars --import tsx scripts/weekly-report.ts` then ran against the dev branch: **Week of 2026-12-21, 0 active shops, 0 jobs, 0 model calls, cost $0.0000** — an honest empty report before the first pilot, not a result. The report works on the dev branch and reads only.

## Gilsdorf grades (my co-founder's grading; accepted by me on 2026-12-28)

| Round | Grade | Why |
| --- | --- | --- |
| Correctness | 8/10 | Definitions, code and tests agree. The report now runs on the Neon dev branch (0 rows before the first pilot). |
| Honesty of the numbers | 8/10 | Unknown costs stay empty instead of zero. Review time includes interruptions. |
| Clarity | 8/10 | One table for the targets, one command for the report. |

## My predictions, before any data

Mine to write: activation, Day 7, Day 30, revenue, referral.

## Practice

Mine to do.

## Reflection

Mine to write.

## Not done yet

- Commit `metrics.md` on its own before any user arrives.
- What I would do differently, practice score and reflection, in my own words.
- The standalone worker keeps its rows in memory, like its books.
- Commit, tag `step-25-done`, push.
