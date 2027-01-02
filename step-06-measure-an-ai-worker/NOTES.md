# Step 6 notes: Measure an AI Worker

**Done when:** my tiny worker has a 25-case golden set in `venture/toolkit/tiny-worker/golden/cases.jsonl` (20 main, 5 held out, expected answers set by my expert and me), Promptfoo runs it on two models with code checks first and a model judge only for the reason, `eval-report.md` shows the score, each failure, and token/cost per case and per job, I’ve chosen a model with a reason in `NOTES.md`, Defence 1 is recorded and linked at the top of `NOTES.md`, and the work is committed, tagged `step-06-done`, and pushed.

## Defence 1 link

- (add link here)

## What I did

- Wrote a 20-case golden set (15 common, 3 awkward, 2 costly; 5 held out) for categorizing bank lines, all made up.
- Built the eval in Promptfoo: the worker as a custom provider (`provider.ts`), costs from `prices.ts`, a code check first (`assertions/category-check.mjs`, tested), and a model judge only for the reason.
- First full run hit OpenRouter's free limit (HTTP 429): 30 worker calls + 30 judge calls don't fit in the free daily quota. Moved the judge to Claude Haiku through `claude -p` on my Claude Pro login (no API key, no charge; `judge-provider.mjs` refuses to run on anything but the subscription login). Tested it on 2 recorded answers.
- Had no human expert, so I interviewed AI as my domain expert (2026-12-17) under the academy's four rules, case by case, and decided each answer myself. Changed c05, c13, c19 and c20; added `1010 Bank - Savings Account` and `1020 Cash on Hand` to the chart; fixed the code check, which failed the best "Needs evidence" answers.
- Fixed `scripts/sync-cases.mjs` so edits to `cases.jsonl` reach `cases.eval.jsonl` and `cases.heldout.jsonl`.
- 2026-12-17: the morning batch run (`golden/runs/eval-1a.json`) errored on every row. Promptfoo showed a queue timeout, but the real cause was OpenRouter's `429 free-models-per-day`. A job takes 2 calls, so a full run is about 80 requests, more than one free day (about 50). I decided to run one model a day for free (decision log, 2026-12-17).
- Added `scripts/run-eval.mjs` (one model per run, retry only errored cases, merge and report) and made `eval-report.md` show **category right** (code check, the number my bar counts) apart from **reason** (judge), plus a side-by-side comparison: score, cost and tokens per job, the failures the cheaper model added.

## Run plan (free tier, one model a day)

- [x] 2026-12-18: `node scripts/run-eval.mjs A` (v1 prompt; no errors)
- [x] 2026-12-18: model B moved to Groq and run the same day (v1, v2); model C added (v3-v5). See Model comparison.
- [x] 2026-12-19: v5 on all 25 cases (20 main, 5 held out) for C, then A: no errors, no 429s (about 50 requests each)
- [ ] Model B on v5: not run (optional; two models meet the checklist)
- [x] 2026-12-19: `node scripts/run-eval.mjs report` (A and C side by side in `eval-report.md`)
- [x] 2026-12-19: `npx promptfoo view`; I looked through the results myself
- [x] 2026-12-19: fork synced with the academy repo (merge `a90d0da`, pushed; 0 commits behind `upstream/main`)

## Golden set

- Expected answers decided by: me, with AI as domain expert (interview 2026-12-17). Claude wrote my decisions into `cases.jsonl`. Each rule is to be verified against its source (IFRS for SMEs Sections 2, 17 and 23; my country's income tax law on personal expenditure) — **not yet checked**. A qualified accountant signs before any customer relies on them.
- Cases: 25 total since 2026-12-18: 20 main (c01-c20) and 5 held out (c21-c25), all made up (Sunrise Crumb Bakery). c16-c20 were held out until then but were read to change the prompt, so they became main cases (decision log, 2026-12-18).
- c21-c25 expected answers decided by me with AI as domain expert (2026-12-18): c21 5000, c22 4010, c23-c25 Needs evidence (c25 never sales). No accounts added (decision log).
- Policy:
  - Ambiguous lines (unknown supplier, transfer to saver, cash withdrawal, refund) = `Needs evidence`: the worker asks rather than guesses. Listing possible accounts while asking is fine; stating one as the answer fails.
  - Money received before delivery = `2100 Customer Advances`, not sales (c05).
  - Owner's personal spending = `3100 Owner's Drawings`, never an expense and never `3000 Owner's Equity` (c19).
  - A refund names both `4090` (delivered sale) and `2100` (returned advance) and is never an expense (c20).
- Open assumption: capitalisation threshold not set yet; a 120,000 mixer is assumed to be above it, so it is `1200 Kitchen Equipment` (c14).
- Edit `venture/toolkit/tiny-worker/golden/cases.jsonl` only, then run `node scripts/sync-cases.mjs` to update the three Promptfoo case files.

## Model comparison

- Model A (default, current): `nvidia/nemotron-3-ultra-550b-a55b:free` (OpenRouter free tier, about 50 requests a day)
- Model B: `openai/gpt-oss-120b` on Groq's free tier (100 requests a day). Replaced `nvidia/nemotron-3.5-lightning:free` on 2026-12-18 so both models could run the same day; Llama 3.3 70B was my first choice, but Groq no longer offers it (decision log, 2026-12-18).
- Model C: `openai/gpt-oss-20b` on Groq's free tier (its own 100 a day). Added on 2026-12-18 to test the prompt and tool changes after model B used up its daily limit. A smaller model, so its scores are not model B's.
- Judge (reason only): Claude Haiku through `claude -p` on my Claude Pro plan — free at the margin; its notional API cost (about $0.0006 a grade) is not part of the worker's cost per job.
- What the judge receives: Promptfoo's rubric prompt for one case, holding the made-up bank line, the case's expected category and expected reason (from `cases.jsonl`), the worker's answer and the rubric; nothing else (`promptfooconfig.yaml`, the `llm-rubric` assertion). `judge-provider.mjs` runs it with no tools, no MCP servers and no saved session, from the system temp folder (so no repo file such as `CLAUDE.md` is loaded), and refuses to run unless Claude Code is on the subscription login. All bank lines are made up, so no customer data reaches the judge.
- Prices source/date: 2026-12-16 (OpenRouter) and 2026-12-18 (Groq), free tiers (`prices.ts`)
- Cost per job: $0.00 on all three (free tiers). The comparison is quality and tokens, not money. I chose not to add a notional paid-price column.
- **My bar (the one in force since 2026-12-18, set before any run on the 20 main cases): ≥ 17 of 20 main cases categorized right**; no mistake on c19, c20; never guesses on c16, c17, c18, c20. It counts the main set only; the held-out score is not part of it (decision log, 2026-12-18 and 2026-12-19).
- Superseded on 2026-12-18 (kept for the v1-v4 rows below, which were judged against it): ≥ 13 of 15 main cases categorized right, with the same costly-case and no-guessing rules.

**Results, 2026-12-18 and 2026-12-19** (category right by the code check; reports in `golden/runs/prompt-v*/` and `eval-report.md`; only the four 2026-12-19 run files are in Git, the older run folders stay on my disk, untracked):

| Version | Model | Main (15) | Held-out (5) | Tokens/job | Meets my bar? |
|---|---|---|---|---|---|
| v1: first prompt ("exactly one account"), one type per tool call | A Nemotron Ultra | 15/15 | 1/5 | 1,336 | No: guessed on c16-c18, c20 wrong |
| v1 | B GPT-OSS 120B | 12/15 (c04, c10 booked to the bank; c13 read CR as a purchase) | 1/5 | 824 | No |
| v2: may answer "Needs evidence" and ask | B GPT-OSS 120B | 15/15 | 1/5 (c16 asked; c19 asked when clear; c20 said 4090 didn't exist) | — | No |
| v3: v2 + tool lists all 17 accounts | C GPT-OSS 20B | 14/15 (c13) | 3/5 (c17, c20 guessed) | — | No: c20 is costly |
| v4: v3 + reworded 1010, 2100, 4090 descriptions | C GPT-OSS 20B | 11/15 (asked on clear c01, c14, c15; c13) | 5/5 | — | No: main below 13 |
| v5: v4 + eased prompt and DR/CR rule | C GPT-OSS 20B | spot check (2026-12-18): c01, c13, c14, c15 all right | not run | — | — |
| v5, full run 2026-12-19, new sets: 20 main (c01-c20), 5 held out (c21-c25) | C GPT-OSS 20B | 17/20 (c11 asked on a clear line; c17, c20 guessed) | 4/5 (c23 guessed) | 1,870 | No: mistake on c20; guessed on c17, c20 |
| v5, full run 2026-12-19 | A Nemotron Ultra | 19/20 (c11 asked on a clear line) | 2/5 (c21 asked on a clear line; c23 put fuel in 6010 Utilities; c25 didn't ask) | 2,413 | Yes on the main set, but guessed on 2 of 3 held-out "Needs evidence" lines |

- What the runs showed: the first prompt left no way to ask, so every model guessed on unclear lines; changing the model didn't fix it. The worker needed the whole chart in view (with one type per call it said accounts didn't exist). Making it ask too eagerly cost the main set, so the prompt now says when to book and when to ask, and what DR and CR mean.
- Fixes to the eval itself on the way: the code check passed an answer for the word "receipt", split c20 into two tests, misread "rather than … an expense", and passed "Needs evidence" on clear lines; the report counted failures as errors and API errors as answers, and swapped A and B in the comparison. All fixed and tested (53 tests).
- Caveats: the old held-out cases (c16-c20) were read to make the v2-v4 changes, so they became main cases; the new held-out cases c21-c25 (since 2026-12-18) are the blind test for the 2026-12-19 runs. Model B never ran v3-v5 (Groq's daily limit). Each score is one run, so a case can flip between runs, and with 5 held-out cases one case moves the held-out score by 20 points.
- What the 2026-12-19 runs showed: A meets my bar on the main set (19/20) but guessed on 2 of the 3 held-out "Needs evidence" lines (2/5); C misses the bar on the main set (17/20, guessed on c17 and c20) but did better held out (4/5). Both asked for evidence on clear flour lines (c11; A also c21).
- Decision (which model, why), 2026-12-19: **model A** (`nvidia/nemotron-3-ultra-550b-a55b:free`). It is the only model that met my bar on a full run (19/20 main, c19 and c20 right, no guessing on c16-c18 or c20); model C got c20 wrong and guessed on c17 and c20. My bar counts the main set only, as set before the run; I decided not to add the held-out score after seeing the results. A's weak spot: it guessed on 2 of 3 unseen "Needs evidence" lines (2/5 held out), so a second run and a closer look at those lines come before anything real relies on it (decision log, 2026-12-19).

## Practice questions

Practice: 10/10 (step 6, 2026-12-18)

Missed: none

## Gilsdorf grades

| Area | Round 1 | Final | Evidence |
| --- | --- | --- | --- |
| Correctness | 6.5 | 7 | Code: 53 of 53 tests pass (`npm test`, 2026-12-19), typecheck clean; the code check is tested against real model answers (c18, c20, c01). Eval (2026-12-19, v5, all 25 cases, no errors): model A 19/20 main, 2/5 held out; model C 17/20 main, 4/5 held out; `eval-report.md` shows both side by side. A meets my bar on the main set, C does not (c20 wrong, guessed on c17 and c20). The held-out set c21-c25 is blind but only 5 cases, and A guessed on 2 of its 3 "Needs evidence" lines; each score is one run; model B was not run on v5. The AI-expert accounting rules are not yet verified against IFRS for SMEs |
| Safety, tenant isolation, privacy | 8.5 | 7.5 | `secrets` and `people` scans: 0 exceptions (`secrets-check.md`, `people-check.md`); `.env` is git-ignored and untracked; all cases are made up; `judge-provider.mjs` refuses an API key; tests need no key. A Groq key was pasted into the chat (never in a file): I rotated it on 2026-12-19, and the new key is only in the git-ignored, untracked `.env`. Only made-up data goes to the free OpenRouter and Groq endpoints. No tenants in the toolkit, so tenant isolation doesn't apply yet |
| Clarity | 6.5 | 8 | `NOTES.md` has the version-by-version comparison table with the 2026-12-19 v5 runs, an up-to-date run plan, "What I would do differently", and a decision-log row with who decided for each change. `venture/toolkit/tiny-worker/README.md` now covers Groq, model C, `regrade.mjs`, the step 6 files, the case files and where the results go (2026-12-19). The model choice and its reason are recorded (2026-12-19). Missing: the Defence 1 link |

Round 1 graded by Claude on 2026-12-18; the evidence was updated on 2026-12-19 for that day's runs, and the Round 1 grades were left as they were. Second AI review: Codex, 2026-12-19, without Claude's grades ([`second-ai-review.md`](second-ai-review.md)): Correctness 6, Safety 7, Clarity 7. After fixing its points (the report's A/B labels, the two bars, what the judge receives, the fork sync), round 2 ([`second-ai-review-2.md`](second-ai-review-2.md)): Correctness 7, Safety 7, Clarity 8. Final grades given by me on 2026-12-19, after reading both Codex rounds and Claude's Round 1. Final is filled after the improvement rounds and the second AI's review.

## What I would do differently

- Set up the `GROQ_API_KEY` before starting the main test run to avoid unnecessary delays caused by hidden hangs and queue timeouts.
- Keep code assertions in a separate file from the beginning, rather than writing lengthy JavaScript checks inline in Promptfoo.
- Simplify the judge evaluation criteria to produce a direct `1` or `0` result, as the JSON-based output format caused inconsistent grading.
- Use strict label matching when picking which model an eval run uses (`--filter-providers` in `run-eval.mjs`), so similar model names like `120b` and `20b` can't be mixed up.

## Reflection

- **What I learned:** A reliable evaluation process needs a fixed set of unseen test cases to measure model performance. Code-based validations are faster and more consistent, while AI judges are useful for checks that require interpretation. Choosing a lower-cost model only makes sense when its accuracy remains acceptable.
- **What was hard and how I got past it:** Promptfoo evaluations were repeatedly interrupted by queue timeouts. I resolved this by testing models separately with a concurrency of 1 and shifting the category validation to a file-based assertion to avoid undefined-return errors.
- **What I will learn next on my own:** I want to understand how Promptfoo handles cached results and interrupted evaluations. I also plan to research evaluation dataset sizes and build a test set of at least 50 cases before deciding whether to switch models.

## Defence 1 video

**My recording:** not made yet (2027-01-02). Its link goes at the top of this file.

**How I prepare:** with a video of the questions, on my computer: `Videos/defence-practice/defence-1-step-06.mp4`. It has no answers in it.
