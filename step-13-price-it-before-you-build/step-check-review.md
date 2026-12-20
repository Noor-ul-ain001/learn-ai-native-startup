# Check of step 13 before commit

Checked on 2026-12-20 with the work-checker skill. Pass and fail come from the code's report, [`step-check.md`](step-check.md) (no AI in it, saved unedited). The leads below are the AI's reading: check each one yourself before you commit.

## 1. Tests and checks run

- `npm test` in `venture/toolkit/cost-model/`: **4 passed of 4** (`model.test.ts`, 2026-12-20).
- `npm run typecheck` (`tsc --noEmit`): clean.
- `first-price.md` relative links: **63 checked, all resolve**.
- Official Claude prices on the linked pricing page: checked on 2026-12-20 (Haiku 5.5 $0.10/$0.50; Haiku 4.5 $1/$5; Sonnet 5 $2/$10; Opus 5.5 $4/$20; Haiku 5.5 standard tier is for prompts up to 100,000 tokens, and each job here is about 50,756 tokens).
- Work-checker `stepcheck 13`: one exception, the pre-existing `venture/ksor/system/site/package.json` lockfile warning outside this step.

## 2. Submission checklist, item by item

- [x] **No secrets, no real person's details, no customer data.** The checker found none in the step folder or `venture/`; the notes use `INT-01` to `INT-10` and "Owner A" only.
- [x] **`venture/toolkit/cost-model/` has `SPEC.md`, `model.ts` and passing tests.** All three are present; 4 of 4 tests pass and typecheck is clean. `SPEC.md` and the code both use the PKR 1,000 first price.
- [x] **Every assumption is labelled measured, quoted or guessed.** `first-price.md` labels every assumption; `model.ts` labels every numeric input; `model.test.ts` checks the labels; the measured step 6 tokens (1,946.8 in, 466 out per item) are separated from guessed values.
- [x] **The line that matters most is named, with how you will test it.** Review time is named (PKR 250 of PKR 400, 62.5%); break-even is about 102 minutes at PKR 1,000; the document gives the interview question, the prototype/pilot timing test and the rule if review passes 102 minutes.
- [x] **`NOTES.md` starts with the "Done when" sentence and records what was done, the Gilsdorf grades with evidence, and what to do differently.** Present (`NOTES.md`).
- [x] **Practice questions: score and missed domains in `NOTES.md`.** `Practice: 9/11`; misses Q3, Q5 and Q9, all Domain 7, with the section to re-read (Key concepts).
- [x] **Decision log: main decision, options weighed, who decided.** Both step 13 rows are in `venture/docs/decision-log.md`, marked `Me` (the founder); PKR 15,000 is recorded only as the killed hypothesis that failed owner evidence.
- [x] **Reflection: three lines in `NOTES.md`.** What I learned, what was hard and how I got past it, what I will learn next.
- [ ] **`first-price.md` sets a price from what interviewees spend today, with interview IDs.** The price uses `INT-03`'s quoted 1–2 hours of month-end work (`INT-03`, `INT-05`, `INT-07` are cited). No interview contains a cash spend amount because Q10, Q11 and Q13 were not asked; this is stated plainly and the PKR 1,000 price is labelled **guessed**, not presented as quoted evidence. **Evidence gap, not a writing failure:** closed only by asking the money questions in real interviews.
- [ ] **Work committed in `venture/`, tag `step-13-done`, pushed.** Not done by the AI (never commits or pushes). The founder commits, tags and pushes in GitHub Desktop.
- [ ] **Fork synced with the academy repo.** Not verifiable from the files; check "Sync fork" in GitHub Desktop.
- [x] **Tests pass.** 4 of 4, plus clean typecheck.

## 3. Grades

- **Round 1 (before edits):** correctness **8.5/10**, safety/privacy/tenant isolation **10/10**, clarity **8/10**.
  - Correctness evidence: 4/4 tests pass, typecheck clean; model matches the spec (PKR 400 cost, PKR 600 contribution at PKR 1,000, PKR 650 cost at 60 review minutes); quotes and arithmetic match `INT-03`, `INT-05`, `INT-07`. Deductions: citations were plain paths, not links; three zero-token assumptions were missing from the sensitivity tables; review-test plan was spread across sections.
  - Safety/privacy evidence: no keys or tokens; no names, emails, phone numbers, customer records or company data; local calculation only, no tenant surface or side effect. No way across companies exists in this step.
  - Clarity evidence: main structure was good, but evidence was not linked, the test plan was split up, and `NOTES.md` was incomplete.
- **Round 2 (after edits):** correctness **9.5/10**, safety/privacy/tenant isolation **10/10**, clarity **9.5/10**.
  - Correctness evidence: all 63 relative links resolve; all numeric assumptions appear in the two sensitivity tables; `first-price.md`, `SPEC.md`, `model.ts` and `model.test.ts` all say PKR 1,000; measured step 6 tokens and guessed values are clearly separated; official prices checked on 2026-12-20.
  - Safety/privacy evidence: unchanged pass from round 1; checker confirms no secrets, personal details or customer data.
  - Clarity evidence: evidence is linked, labels are explicit, the review test rule is in one place, and `NOTES.md` has the Done when sentence, grades, gaps, practice record and three reflections.
- **Why it is not a 10 on correctness:** the price has no cash anchor (no owner was asked what they pay), the review minutes are not timed yet, and model/runtime cost remain flat placeholders. Those gaps can only close with real interviews, the step 14 prototype and later measurements; they are written in `NOTES.md` and `first-price.md`.

## 4. What is still open or could not be verified

- **No cash spend evidence:** `first-price.md` price anchor is time (`INT-03`) at a guessed PKR 500/hour. Ask Q10, Q11 and Q13 in the next real interview.
- **Review minutes guessed:** time a real human review on the step 14 prototype or in the pilot; if above about 102 minutes, PKR 1,000 gives zero or negative contribution.
- **Flat placeholders:** model usage (PKR 100) and runtime (PKR 50) do not depend on tokens, items or runtime minutes; token and item sensitivity is zero until the model is priced by token/rate.
- **Step 15 stop line:** 0 of 10 owners have named a monthly price unprompted and there is no signed LOI or paid pilot yet; this is an evidence gap for the Idea gate, not something step 13 can invent.
- **Spec committed before building:** `SPEC.md` was not committed on its own before the tests and model were built; founder recorded this in `NOTES.md` as a gap.
- **Pre-existing lockfile warning:** no lockfile beside `venture/ksor/system/site/package.json` (earlier step, not this step).
- **Not verifiable from the repo:** whether the fork is synced; whether practice answers were answered unaided; the real interviews' consent and raw notes (kept outside Git).
- **Commit, tag and push:** still to do by the founder.
