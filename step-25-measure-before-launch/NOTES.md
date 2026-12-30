Done when: `metrics.md` has my targets and what a false positive looks like for each, committed before any user; every job writes usage rows with one correlation ID through the worker, the Workflow, the connector and the logs, with tests; the weekly report runs on fifty made-up jobs; the survey is ready; and my predictions, grades, practice score and reflection are here and the work is tagged `step-25-done`.

# Step 25 notes: Measure Before Launch

**Written by my co-founder on 2026-12-23. The code and drafts are done. On 2026-12-28 I accepted the targets in `metrics.md` as recorded (decision log), to be committed on their own before any user. On 2026-12-30 my co-founder added my predictions, the practice result I gave (11 of 11), what I would do differently and a reflection draft, at my request, for my review before commit.**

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

Written on 2026-12-30, before any pilot data. These are my guesses, separate from the targets in `metrics.md`:

| Measure | My prediction | Target |
| --- | --- | --- |
| Activation | 5 of 10 shops | 6 of 10 |
| Day 7 retention | 4 of 10 | 5 of 10 |
| Day 30 retention | 3 of 10 | 4 of 10 |
| Revenue | 2 of 10 new owners by 2027-01-31 | 3 of 10 |
| Referral | 0 of 10 | 1 of 10 |

I expect the pilot to fall a little short of at least one target. Which one falls short (activation or revenue) decides whether I fix the first-use work or park the vertical.

## Practice

Practice: 11 of 11 (step 25), answered on 2026-12-30.
Missed: none.

## What I would do differently

I would write the targets and predictions before my co-founder built the usage rows and report, so the definitions came from my own reading of the evidence and not from code already built. I would also commit `metrics.md` on the day I accepted it instead of leaving it uncommitted across later steps.

## Reflection

- **What I learned:** Targets written before the first user can't be bent afterwards, and a target only checks me if I also write what a fake version of it would look like: sign-ups without activation, revenue from a friend. Usage rows with one correlation ID make cost and accepted-without-correction measurable without keeping customer details.
- **What was hard and how I got past it:** Deciding what activation and Day 30 mean for a shop that still keeps a paper book. I had to choose a concrete, checkable action (five pages confirmed in the first seven days; a page confirmed in days 30 to 36 after month-end), not a feeling. The empty dev-branch report felt like a failure at first, but it is the honest baseline before a pilot.
- **What I will learn next on my own:** I will learn how to read cohort retention and a Sean Ellis survey on a small sample without overclaiming, and compare my predictions with the first pilot's real numbers and write down what would change my mind.

## Not done yet

- Commit `metrics.md` on its own before any user arrives.
- The standalone worker keeps its rows in memory, like its books.
- Commit, tag `step-25-done`, push.
