# Checker report: step check of step-21-your-product-as-an-mcp-connector

Made by the work-checker skill (scripts/check.py). No AI: the same files always give the same report. Saved unedited; to change it, run the check again.

**Read:** `step-21-your-product-as-an-mcp-connector\README.md` (its Submission checklist); the files in `step-21-your-product-as-an-mcp-connector` and `venture/`; `venture/docs/decision-log.md`; git (tracked files, commits, tags, changes); `npm run typecheck` and `npm test` in venture/product; the deployed MCP connector, called without signing in

## Exceptions to look into (9)

- [ ] Git: no lockfile committed: pin versions
- [ ] Secrets: looks like a secret assigned in code or config: if it is real and was ever committed, rotate it, then remove it
- [ ] Real people's details: has an email address: if it belongs to a real person, replace it with their role (docs/privacy-and-evidence.md)
- [ ] The product's stack and rails (AGENTS.md): a module-level collection is written to: `venture\product\evals\tool-selection.ts` line 64 (`results`); `venture\product\evals\privacy\run.ts` line 13 (`model`); `venture\product\scripts\admit-ksor-rules.mjs` line 14 (`rules`) (check it is a constant, not data)
- [ ] The product's stack and rails (AGENTS.md): no FORCE ROW LEVEL SECURITY in venture/product's .sql files
- [ ] Typecheck and tests (--run): `npm typecheck` in `venture\product` exited with code 127. What it said: [WinError 2] The system cannot find the file specified
- [ ] Typecheck and tests (--run): `npm test` in `venture\product` exited with code 127. What it said: [WinError 2] The system cannot find the file specified
- [ ] The live connector (--live): it answered HTTP 403, not 401: clients only start sign-in on a 401
- [ ] The live connector (--live): no `resource_metadata="…"` in the WWW-Authenticate header

## What the code checked

**Files the checklist names**

| Check | Result |
| --- | --- |
| `claude.png` | yes |
| `chatgpt.png` | yes |

**NOTES.md**

| Check | Result |
| --- | --- |
| NOTES.md starts with your "Done when" sentence | yes |
| Your Gilsdorf grades (out of 10) are recorded | yes |
| A practice record (`Practice: 8 of 11 (...)`) | yes |
| Reflection: what you learned | yes |
| Reflection: what was hard and how you got past it | yes |
| Reflection: what you will learn next on your own | yes |

**The decision log**

| Check | Result |
| --- | --- |
| The decision log has step 21's main decision | yes |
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
| Tag step-21-done | not checked: not tagged yet: tag the commit in GitHub Desktop once the step is complete (a gate step only once its evidence from real people is in) |
| Everything is committed | not checked: 125 changed or new file(s) in the step folder or venture/ not committed yet (review them in GitHub Desktop) |

**Secrets**

| Check | Result |
| --- | --- |
| `venture\product\.dev.vars.example` line 14 | **no**: looks like a secret assigned in code or config: if it is real and was ever committed, rotate it, then remove it |
| `venture\product\.dev.vars` holds a key, git-ignored and never committed, so it stays on your computer: the right place for it | yes |

**Real people's details**

| Check | Result |
| --- | --- |
| `step-21-your-product-as-an-mcp-connector\README.md` line 222 | **no**: has an email address: if it belongs to a real person, replace it with their role (docs/privacy-and-evidence.md) |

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
| MCP SDK v2 (@modelcontextprotocol/server), not v1 | yes |
| No deprecated McpAgent class | yes |
| The connector uses createMcpHandler | yes |
| No data kept in the Worker's memory between requests | **no**: a module-level collection is written to: `venture\product\evals\tool-selection.ts` line 64 (`results`); `venture\product\evals\privacy\run.ts` line 13 (`model`); `venture\product\scripts\admit-ksor-rules.mjs` line 14 (`rules`) (check it is a constant, not data) |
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

**The live connector (--live)**

| Check | Result |
| --- | --- |
| The connector refuses a call without sign-in | yes |
| It answers 401 without a token | **no**: it answered HTTP 403, not 401: clients only start sign-in on a 401 |
| The 401 names its resource metadata (WWW-Authenticate) | **no**: no `resource_metadata="…"` in the WWW-Authenticate header |
| It refuses a made-up token | yes |
| Anything behind sign-in | not checked: the checker never signs in, so each company's data, approvals and screens are yours to test, signed in as two different companies (your screenshots and NOTES.md) |

**Saved checker reports**

| Check | Result |
| --- | --- |
| `step-21-your-product-as-an-mcp-connector\step-check.md` is unedited | yes |


Seal (lets `stepcheck` confirm this report is unedited): 47aa192676e02637
