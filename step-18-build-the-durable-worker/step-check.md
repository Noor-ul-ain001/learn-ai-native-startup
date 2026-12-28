# Checker report: step check of step-18-build-the-durable-worker

Made by the work-checker skill (scripts/check.py). No AI: the same files always give the same report. Saved unedited; to change it, run the check again.

**Read:** `step-18-build-the-durable-worker\README.md` (its Submission checklist); the files in `step-18-build-the-durable-worker` and `venture/`; `venture/docs/decision-log.md`; git (tracked files, commits, tags, changes); `npm run typecheck` and `npm test` in venture/product

## Exceptions to look into (7)

- [ ] NOTES.md: no `Practice: N of M` line: record your score and the domain of each miss (the score is not graded)
- [ ] NOTES.md: the reflection line on what was hard and how you got past it is missing or empty
- [ ] Git: no lockfile committed: pin versions
- [ ] The product's stack and rails (AGENTS.md): a module-level collection is written to: `venture\product\scripts\admit-ksor-rules.mjs` line 13 (`rules`); `venture\product\scripts\extract-live.ts` line 25 (`results`); `venture\product\src\worker\ledger-worker.ts` line 79 (`BOOKS`) (check it is a constant, not data)
- [ ] The product's stack and rails (AGENTS.md): no FORCE ROW LEVEL SECURITY in venture/product's .sql files
- [ ] Typecheck and tests (--run): `npm typecheck` in `venture\product` exited with code 127. What it said: [WinError 2] The system cannot find the file specified
- [ ] Typecheck and tests (--run): `npm test` in `venture\product` exited with code 127. What it said: [WinError 2] The system cannot find the file specified

## What the code checked

**Files the checklist names**

| Check | Result |
| --- | --- |
| `cost-report.md` (found at `venture\product\docs\cost-report.md`) | yes |

**NOTES.md**

| Check | Result |
| --- | --- |
| NOTES.md starts with your "Done when" sentence | yes |
| Your Gilsdorf grades (out of 10) are recorded | yes |
| A practice record (`Practice: 8 of 11 (...)`) | **no**: no `Practice: N of M` line: record your score and the domain of each miss (the score is not graded) |
| Reflection: what you learned | yes |
| Reflection: what was hard and how you got past it | **no**: the reflection line on what was hard and how you got past it is missing or empty |
| Reflection: what you will learn next on your own | yes |

**The decision log**

| Check | Result |
| --- | --- |
| The decision log has step 18's main decision | yes |
| It says who decided, and the main decision is marked as yours | yes |

**Git**

| Check | Result |
| --- | --- |
| `.dev.vars` (local secrets) is not committed | yes |
| `.env` (local secrets) is not committed | yes |
| `node_modules/` is not committed | yes |
| `.wrangler/` is not committed | yes |
| `.cloudflare/` is not committed | yes |
| `dist/` (build output) is not committed | yes |
| A lockfile is committed beside `venture/ksor/package.json` | yes |
| A lockfile is committed beside `venture/ksor/system/site/package.json` | **no**: no lockfile committed: pin versions |
| A lockfile is committed beside `venture/product/package.json` | yes |
| A lockfile is committed beside `venture/toolkit/cloud-afternoon/package.json` | yes |
| A lockfile is committed beside `venture/toolkit/cost-model/package.json` | yes |
| A lockfile is committed beside `venture/toolkit/match-bank-line/package.json` | yes |
| A lockfile is committed beside `venture/toolkit/tiny-worker/package.json` | yes |
| The step's decision was logged before its product code | yes |
| Tag step-18-done | yes |
| Everything is committed | yes |

**Secrets**

| Check | Result |
| --- | --- |
| No key, token, password or connection string in the step folder or venture/ | yes |
| `venture\product\.dev.vars` holds a key, git-ignored and never committed, so it stays on your computer: the right place for it | yes |

**Real people's details**

| Check | Result |
| --- | --- |
| No email address or phone number in the step folder or venture/ | yes |

**The product's stack and rails (AGENTS.md)**

| Check | Result |
| --- | --- |
| `venture/product/` has its package.json | yes |
| No wrangler config: the Worker is configured in cloudflare.config.ts | yes |
| No wrangler dependency | yes |
| A typed cloudflare.config.ts | yes |
| `venture\product\cloudflare.config.ts` sets compatibilityDate | yes |
| `venture\product\cloudflare.config.ts` has no nodejs_compat flag | yes |
| Zod 4 | yes |
| A `test` script | yes |
| A `typecheck` script | yes |
| No data kept in the Worker's memory between requests | **no**: a module-level collection is written to: `venture\product\scripts\admit-ksor-rules.mjs` line 13 (`rules`); `venture\product\scripts\extract-live.ts` line 25 (`results`); `venture\product\src\worker\ledger-worker.ts` line 79 (`BOOKS`) (check it is a constant, not data) |
| No tool input takes a company or user ID | yes |
| Migrations force row-level security | **no**: no FORCE ROW LEVEL SECURITY in venture/product's .sql files |
| No role is given BYPASSRLS | yes |
| The company is set per transaction with set_config | yes |
| Side effects carry an idempotency key (api.memo or an idempotency key) | yes |
| Tests run from recorded model answers, with no key | yes |

**Typecheck and tests (--run)**

| Check | Result |
| --- | --- |
| `venture\product`: `npm run typecheck` passes | **no**: `npm typecheck` in `venture\product` exited with code 127. What it said: [WinError 2] The system cannot find the file specified |
| `venture\product`: `npm test` passes | **no**: `npm test` in `venture\product` exited with code 127. What it said: [WinError 2] The system cannot find the file specified |
| Evals (Promptfoo) and load tests | not checked: not run: they call a model and spend, so run them yourself and keep their reports |

**Exam rules**

| Check | Result |
| --- | --- |
| No Mock A or Mock B question copied into a file you wrote | yes |


Seal (lets `stepcheck` confirm this report is unedited): e5b9fdee960ba5de
