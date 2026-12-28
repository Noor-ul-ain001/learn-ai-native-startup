# Check of step 18 after commit

Checked on 2026-12-22 with the work-checker skill, after the commit `f81d630` tagged `step-18-done` and pushed. Pass and fail come from the code's report, [`step-check.md`](step-check.md) (no AI in it, saved unedited). The leads in part 2 are your AI's reading: check each quote yourself before you act on it.

**Where it ran:** Claude Code in your fork, with `--run`. **Caution:** the checker's own self-test passed 47 of 51 on this Windows machine. The four failures are the venture/CLAUDE.md check, the git-ignored `.dev.vars` check, finding a checklist file inside `venture/`, and `--run` reporting a passing typecheck. So trust the code half less than usual here, especially its `--run` rows.

## 1. What the code found

7 exceptions. For each one, in the code's own words, then the likely cause:

- [ ] **"no `Practice: N of M` line"**. Likely the wording: NOTES.md says "Practice: 10 correct out of 11 (step 18)…" (`step-18-build-the-durable-worker/NOTES.md`, line 91). The checker expects `Practice: 10 of 11 (...)`. Line 93 also still says "its domain: _to fill in myself_".
- [ ] **"the reflection line on what was hard and how you got past it is missing or empty"**. Likely the label. The reflection says "What was challenging and how I handled it" (line 106), and the checker looks for "What was hard". The content is there.
- [ ] **"no lockfile committed: pin versions"**. This is about `venture/ksor/system/site/package.json`, the KSoR tool's site, not the product. `venture/product/package-lock.json` is committed.
- [ ] **"a module-level collection is written to"**:
  - `scripts/admit-ksor-rules.mjs` and `scripts/extract-live.ts` are local scripts, not the Worker.
  - `BOOKS` in `src/worker/ledger-worker.ts` line 79 is the test-only stand-in for the books, already named in your 33.8 check ("Caveat: `BOOKS` lives in process memory…"). It is a real lead for the pilot: Neon replaces it before any customer.
- [ ] **"no FORCE ROW LEVEL SECURITY in venture/product's .sql files"**. There are no `.sql` files: the schema is SQL inside `src/dsor/adapters/native-neon.ts` (`alter table ${t} force row level security`), and the 31-of-31 Neon dev-branch run checked it. Consider whether a grader should see it as a migration file.
- [ ] **"`npm typecheck` … exited with code 127 … [WinError 2]"** and **"`npm test` … exited with code 127"**. The checker could not start `npm` on Windows (it needs `npm.cmd`); the commands did not fail. Your AI ran them directly on the same code on 2026-12-22: `npm test` 120 passed in 10 files, `npm run typecheck` no errors in 52 files. That is the AI's run, not the code report's.

## 2. Your AI's review: leads to check yourself

- [ ] **The commit message names the wrong step.** It says "step-19:worker and reflection updated" (`f81d630`), but it holds step 18's work, and the tag `step-18-done` is on it. Don't rewrite pushed history. A later step-18 note or the next commit message can say so if a grader asks.
- [ ] **The reflection claims "an actual bug".** It says "searching for module-level `let` declarations helped me uncover an actual bug" (line 102). Name the bug and the file, or reword it. A defence may ask.
- [ ] **No live page has been read.** "No page has been read live yet" (NOTES.md, gaps). The checklist item on "a day's udhaar told in a message with its page photo" is met with recorded answers, not a live model.
- [ ] **Tenant isolation:** the cross-tenant suite passes on fake, PGlite and the Neon dev branch (31/31), and the R2 key comes from the signed-in company (`src/evidence.ts`, `pagePhotoKey`). No lead found.

## 3. Not checked

- The deployed secrets: nothing is deployed.
- The R2 bucket, which is not created: R2 is not enabled on the account.
- Real people: none is involved in this step.
- Evals and load tests: not run.

## 4. Your decisions

- [ ] Fill in the domain of the practice question you missed. Choose whether to reword the Practice line and the reflection label so the checker reads them.
- [ ] Whether to keep the free photo model after the failed tries (decision log, step 18 rows).
