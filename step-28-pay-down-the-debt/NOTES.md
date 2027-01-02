Done when: the audit names each weakness with its file and its effect at ten times the volume; my plan sorts them with dates; the worst are fixed with a test that failed first; CI runs types, tests, the shop walls and the tool-choice check on every push and blocks a merge; and my decisions, grades, practice score and reflection are here and the work is tagged `step-28-done`.

# Step 28 notes: Pay Down the Debt

**Written by my co-founder on 2026-12-23. I tagged it on 2027-01-01.** I accepted its grades and decided to tag it; I haven't said that I reviewed every line. Updated by my co-founder on 2027-01-01.

## What was built

- `venture/product/docs/debt-audit.md`: 17 findings. Thirteen are fixed.
- `debt-plan.md`: the order, proposed dates, and how to make CI block a merge.
- `.github/workflows/product.yml`.

**One change to step 20:** a written WhatsApp message now gets "I can't answer written messages yet". Before, it said it was working on it, and it wasn't.

## Added on 2027-01-01

- **D9:** a WhatsApp photo now waits in its own queue, and the webhook answers at once. It is tried 4 times; the last failure is told to the person. The page keeps the day it arrived, even if it is read after midnight.
- **D17, a new finding:** a page stored but not read when the server stopped was called a duplicate on the next try, and never read. Now it is read.
- **D14:** the migration is one transaction, so a failed run leaves nothing half made.
- **D10:** a request still opens up to two connections, but through Neon's pooler, which shares a few among many requests. `scripts/check-pooler.ts` on the Neon dev branch, reads only: 18 of 18 requests, 6 at a time, kept to their own shop over 6 database connections. 30 at once failed from my laptop, before any result, so more than 6 is not shown.
- **D16:** the status in `venture/product/CLAUDE.md` is corrected.
- **D13, better but still open:** the 20 questions score 18, my target. That recording is from 2026-12-23; these notes wrongly still said 14. On the connector's 48 questions the free model got 42 right: 39 of the first 42 (34 before), and 3 of 6 held-out ones. Asked to start a close, it picks `close_month`. That does no harm, because the server refuses a month that isn't ready, and the refusal now names `start_close` (the test failed first). No live model was seen following that hint yet. The six held-out questions have now been read, so the next try needs new ones.
- **My main decision:** D10, D13, D15 and D16 before a shop comes into the app; D11 and D12 later. D13 moved up after my co-founder argued the other side: a wrong answer breaks the owner's trust (decision log).
- Nothing was deployed, and the migration was not run on Neon.

## Tests

- `test/platform/debt.test.ts`: 4 tests. All four failed before the fixes and pass now.
- `test/platform/recorded-tool-choice.test.ts`: the recorded score is 18 of 20, my target, and the check holds the line there. `recorded-connector-choice.test.ts` holds the connector at 42 of 48.
- Run on 2026-12-23: `debt.test.ts`, `recorded-tool-choice.test.ts`, `control-plane.test.ts` and `test/cross-tenant/deletion.test.ts` together: 37 tests in 4 files passed. The wider targeted run that day: 160 tests in 21 files passed. `npm run typecheck`: no type errors in 194 files.
- 2027-01-01: `test/platform/debt-load.test.ts`, 10 tests. The first eight failed before the code: the page called a duplicate failed on the bug itself, the others because the new functions didn't exist yet. The two for D10 came after the code, and so did one in `test/worker/customer-door.test.ts`.
- 2027-01-01: all 483 tests and the typecheck pass on my laptop. The first run had timeouts because too much ran at once; those parts passed when run again with less beside them.
- 2027-01-01, again after the D13 changes: all 483 tests in 54 files and the typecheck pass on my laptop, one project at a time.
- **CI has run on GitHub.** It failed on every push until 2026-12-31, then all five checks passed on `8015e92`, and again on `a4a54f3` (2027-01-01). Since 2027-01-01 a pull request can't merge into `main` until all five pass. I can still push straight to `main` as the owner. No failing pull request has been tried against the rule.

## Gilsdorf grades (proposed by my co-founder, accepted by me on 2027-01-01)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 7.5/10 | 13 of 17 findings fixed, most with a test. D13 is partly fixed, D11, D12 and D15 are open, and the work of 2027-01-01 is on the dev copy only. |
| Safety | 8/10 | The shop walls run in CI on every push. CI blocks a pull request that fails, but not my own direct push. |
| Clarity | 8/10 | Each finding has its file, effect and state. The old score of 14 stood here for nine days after it was wrong. |

## What could be done differently

Proposed by my co-founder: record the tool-choice answers again each time a tool is added, so the score never gets old, and run the full tests on GitHub first instead of on the laptop. None of the 17 findings was rejected.

## Practice

Started 2027-01-01, question by question in the chat, answered by me before seeing each answer.

| Question | My answer | Key |
| --- | --- | --- |
| 1 | A | D (Domain 4) |
| 2 | A, B | B, C (Domain 4) |
| 3 | A | A |
| 4 | A | D (Domain 4) |
| 5 | A | A |
| 6 | A | C (Domain 4) |
| 7 | A | B (Domain 1) |
| 8 | A | A |
| 9 | A | D (Domain 4) |
| 10 | B | B |

Practice: 4 of 10 (first try)

Missed: Domain 4 (five), Domain 1 (one)

I answered question 10 later the same day, after my own recheck; my co-founder had not told me its answer. I say I tapped A by mistake.

Second try, 2027-01-01: 9 of 10 by my own check, with only question 3 wrong. It came after my co-founder had told me the answers to six of the questions, and my co-founder has not seen my second answers.

## Reflection

Drafted by my co-founder from what happened in this step; I read it and agreed with it on 2027-01-01.

- **What I learned:** debt is sorted by risk, not by what is quick, and debt I keep needs a reason and a date.
- **What was hard:** the full tests timed out on my laptop with 8 GB of memory. They were run in parts there, and the clean full run came from GitHub.
- **What I will learn next:** how to write the test before the fix (question 7).

## What only I can do

- D15: see in the Cloudflare dashboard which Workers hold the five schedules, then free one or pay. The command line doesn't list them.
- Commit, tag `step-28-done`, push.
