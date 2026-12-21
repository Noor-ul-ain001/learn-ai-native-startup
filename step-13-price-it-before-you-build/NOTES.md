Done when: one job's cost model is written in TypeScript with passing tests, every assumption is labelled measured, quoted or guessed, and first-price.md sets a PKR 1,000 first price per closed month with Contribution I and a half/double sensitivity table, with the decision recorded in the decision log.

# Step 13 notes: Price It Before You Build

## What I did

- Broke one job into its parts: one month of udhaar kept and closed for one small shop (entries recorded, balances kept, month-end totals checked, statements prepared, one owner-reviewed closing summary).
- Wrote `venture/toolkit/cost-model/SPEC.md` with the parts of a job, other costs, prices and the three tests I want.
- Claude wrote `model.test.ts` from the spec, then `model.ts` until the tests passed: 4 of 4 pass (`npm test`, 2026-12-20). Prices sit in one object with the date read, and every input is labelled measured, quoted or guessed. The categorisation tokens (1,946.8 in, 466 out per item) are measured, from the step 6 eval report (main set, Model A).
- Played the buyer role-play with my co-founder as a copy-only owner and accepted the owner's workflow for the first pilot: pen and copy all day, one photo of the day's page at night (decision log, 2026-12-20).
- Set the first price in `venture/docs/first-price.md`: **PKR 1,000 per closed month**, anchored on INT-03's 1–2 hours of month-end work at a guessed PKR 500/hour. I killed PKR 15,000 as a hypothesis with no owner evidence (decision log, 2026-12-20).
- Worked out Contribution I: cost PKR 400, contribution PKR 600 (60%). Ran the sensitivity table at half and double for every assumption.
- Named the line that matters most: **review time**. It is PKR 250 of the PKR 400 cost. At PKR 1,000, review must stay under about 102 minutes to break even.
- Wrote the next interview's questions: what owners pay today for bookkeeping help, and how long last month-end's checking took.

## Gaps I know about

- No interview gives a rupee amount for what owners pay today. The money questions (Q10, Q11, Q13) were not asked in step 12, so the price is **guessed**, not quoted.
- Review minutes (30) and the reviewer's rate (PKR 500/hour) are guessed. They will be timed in the pilot.
- Model and runtime cost are flat placeholders (PKR 100 and PKR 50), not tokens × price, so the token and item lines can't move the result yet.
- The step 6 tokens were measured on one bank line, not a month of shop books: they are a proxy.
- `SPEC.md` was not committed on its own before the model was built, as instruction 3 asks; spec, model and tests will be committed together in one commit.

## Dr. Gilsdorf rounds

Round 1 (2026-12-20): 7.5/10. Evidence: `SPEC.md`, `model.ts` and `model.test.ts` with 4 passing tests; `first-price.md` with interview IDs, Contribution I, the sensitivity table, the line that matters and every assumption labelled; decision log rows for the role-play and the first price. Deductions: `first-price.md` called the job's tokens "measured" when 2,000 in and 500 out were the guessed closing summary (fixed: now split into measured and guessed); the price has no cash anchor from an owner; model and runtime costs are placeholders; the spec was not committed before the build.

Round 2 (2026-12-20, end-of-step review): overall **9.5/10** — correctness **9.5/10**, safety and privacy **10/10**, clarity **9.5/10**. Evidence: 4 of 4 tests pass and `tsc --noEmit` is clean; every numeric assumption in `model.ts` and `first-price.md` has a measured, quoted or guessed label; `first-price.md` now links every claim (63 relative links, all checked), includes the zero-token sensitivity row and an explicit "How I will test the review line" list; `SPEC.md`, `model.ts`, `model.test.ts` and `first-price.md` all say PKR 1,000; the decision log records both step 13 decisions as mine. Remaining gaps are evidence: no cash spend in the interviews and review minutes not yet timed. (The commit, `step-13-done` tag and push were done in GitHub Desktop.) Separate, outside this step: the pre-existing `venture/ksor/system/site/package.json` lockfile warning.

## What I would do differently

- Ask the money questions in every interview, so the price can be quoted, not guessed.
- Commit the spec before asking Claude to build, so the tests come from a fixed spec.
- Price the model line as tokens × the model's price per token, not a flat placeholder.

## Practice questions

Practice: 8/11 (step 13, answered on my own before opening the answers)
Missed: Q3 (Domain 7, 7.1 Pricing per Result and Getting Paid; re-read Key concepts), Q5 (Domain 7, 7.2 Unit Economics; re-read Key concepts), Q9 (Domain 7, 7.1 Pricing per Result and Getting Paid; re-read Key concepts)

## Reflection

- What I learned: A cost model works like a testing framework where every input, such as token usage, execution time, and review effort, can be treated as an assumption and checked. The three tests confirm that the calculations are working correctly. I also learned that token usage can affect the overall cost significantly, even with relatively small changes.
- What was hard, and how I got past it: I struggled to choose realistic model pricing and reviewer hourly rates without actual API usage data. I addressed this by referring to the publicly available prices mentioned in the step's learning material and clearly identifying these figures as assumptions in my grades.
- What I will learn next on my own: I want to measure actual token consumption through API calls, understand reviewer costs using shop-owner interviews, and examine how changes in these estimates affect the contribution margin.
