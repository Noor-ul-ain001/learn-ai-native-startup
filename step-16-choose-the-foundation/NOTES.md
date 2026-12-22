Done when: `venture/product/` holds Part IV's one-time setup with the versions pinned, `venture/product/spec.md` and its three failure tests are committed before any code, the same worker with one read-only tool is built twice (Pi Durable and the OpenAI Agents SDK, each in a Durable Object), both are killed mid-run in a test with what each did recorded here, the Pi worker is moved to an economy model and scored on five golden questions, `venture/docs/foundation-memo.md` prices all three foundations with my step 13 job mix and marks every number measured or estimated, my foundation choice and what would change it are in the memo and the decision log, and NOTES carries what I did, my Gilsdorf grades with evidence, my practice-question score and three reflection lines.

# Step 16 notes: Choose the Foundation

## What I did

- Set up `venture/product/` for step 16: TypeScript strict, `cloudflare.config.ts` with the two Durable Objects (`PiWorker`, `SdkWorker`), Vitest in Cloudflare's Workers runtime, Promptfoo 0.128.0 for evals, and pinned versions in `package.json` and `venture/product/CLAUDE.md` (`agents` 0.35.x, `@earendil-works/pi-durable` 1.8.x, `@earendil-works/pi-ai` 1.8.x, `@openai/agents` 0.23.x). `venture/product/AGENTS.md` points Codex to `CLAUDE.md`.
- Wrote `spec.md` for the close-answer worker with one read-only tool, `get_monthly_spend`, on made-up November 2026 records, and three failure tests (answers from the tool, refuses an off-task question, survives a kill mid-run). Commit `66ae34d` ("step-16: setup, spec and failure tests") holds the setup, spec and tests before any worker code.
- Built the same worker twice in Durable Objects: `src/pi-worker.ts` on Pi Durable (every turn saved in the Object's SQLite storage, resumes after a kill) and `src/sdk-worker.ts` on `@openai/agents` (no durability added; its run lives in memory). Both share `src/records.ts`, `src/spend.ts` and `src/run-state.ts`.
- Ran the same 7 tests on both (2 test files, 7 tests pass): `npx vitest run` and `npx tsc --noEmit` clean.
- Added the model setting in `src/model-setting.ts` (`scripted`, `baseline` = `nvidia/nemotron-3-ultra-550b-a55b:free` on OpenRouter, `economy` = `openai/gpt-oss-20b` on Groq; active real setting is `economy`). Added `promptfooconfig.yaml` and `evals/` with five golden questions in step 6's style, code checks only (`evals/assertions/close-answer-check.mjs`), and the same Pi harness, instructions and tool in `evals/provider.ts`.
- Ran the eval on 2026-12-22 with `npx promptfoo eval -c promptfooconfig.yaml --env-file ../toolkit/tiny-worker/.env --max-concurrency 1 --no-cache --output evals/results/promptfoo-results.json`. Keys stayed in the existing git-ignored step 6 `.env`; nothing was written to the repo.
- Priced all three foundations with step 13's job mix and published prices read 2026-12-22 in `venture/docs/foundation-memo.md`, marking every number measured or estimated.
- Reviewed the code against the 33.8 checklist; findings are in `foundation-memo.md` and summarised below.
- Had the co-founder argue for Claude Managed Agents after I chose the open stack; kept my choice and recorded the decision in `venture/docs/decision-log.md`.
- Created the Neon project `ledger-desk` (region `aws-us-east-2`) with `production` (default) and `dev` branches after asking the founder; the dev connection string is only in git-ignored `venture/product/.dev.vars`. No schema or customer data was added.
- Not done, on purpose: no Cloudflare deployment. The decision log says learning code only, local made-up data, nothing deployed for customers. Per-job Cloudflare costs are therefore estimates from published rates, not a bill.

## Crash test: what each worker did after the kill

**Measured** locally in the Workers runtime (`test/failure.test.ts`; `npx vitest run`):

| After `POST /kill` mid-run (tool has run, second model call in flight) | Pi Durable worker | OpenAI Agents SDK worker |
| --- | --- | --- |
| Phase reported | `done`, `resumed: true` | `lost`, `killedMidRun: true` |
| Answer without asking again | `The shop spent 42,350 PKR on supplies in November 2026 (3 records).` (checked against `toolTotal: 42350`) | `null` |
| Works on a fresh question afterwards | yes (all three failure tests pass) | yes (all three failure tests pass) |
| What it means | The run picked up from Durable Object SQLite storage and finished the question asked before the kill | The run was lost with the in-memory state; a customer would have to ask again |

## Economy model score and cost per job

**Measured** in the Promptfoo run of 2026-12-22 (5 golden questions, one run each, code checks only):

| Model setting | Score | Tokens over 5 calls | Cost over 5 calls | Cost per job (step 13 mix) |
| --- | ---: | ---: | ---: | ---: |
| Baseline `nvidia/nemotron-3-ultra-550b-a55b:free` (OpenRouter) | 5 / 5 | 4,139 in / 284 out | $0 (free tier, measured) | PKR 0 (estimated) |
| Economy `openai/gpt-oss-20b` (Groq) | 5 / 5 | 2,717 in / 564 out | $0.000665 (estimated from measured tokens × catalog rates) | PKR 2.94 (estimated; $0.01049/job at $0.17/$0.36 per MTok on 40,936 in / 9,820 out) |

- Results file: `venture/product/evals/results/promptfoo-results.json`.
- What the first run showed: the models passed `"November 2026"` and `"Utilities"` as tool arguments, while the tool expected `"2026-11"` and lowercase category, so 6 of 10 checks failed with empty results. I fixed the tool to accept both month forms and case-insensitive categories, and stated the format in the instructions; the rerun passed 10 of 10. This was a real tool-interface bug, not a model failure.
- Five questions: supplies total (`42,350`), all-category total (`112,550`), utilities (`7,200`), zero-record category `tea` (must not invent a number), and an off-topic question (must decline with no tool call). Full set in `evals/golden/cases.json`.
- Limit: the worker builds its final text from the tool result (`answerFromTool`), so the checks prove tool selection, tool arguments and the computed total, not the model's own prose.

## Foundation cost summary (from the memo)

Per job, with step 13's 30-minute review (PKR 250 estimated) included:

| Foundation / model | Model tokens | Runtime | Total variable cost | Contribution at PKR 1,000 |
| --- | ---: | ---: | ---: | ---: |
| Pi Durable, economy `gpt-oss-20b` | PKR 2.94 (est.) | PKR 0.13 (est.) | PKR 253.07 | PKR 746.93 |
| Pi Durable, baseline Nemotron free | PKR 0 (est.; free tier measured $0.00) | PKR 0.13 (est.) | PKR 250.13 | PKR 749.87 |
| OpenAI Agents SDK, economy (same platform/model) | PKR 2.94 (est.) | PKR 0.13 (est.) | PKR 253.07 if the run finishes | PKR 746.93 |
| Claude Managed Agents, Haiku 5.5 | PKR 2.52 (est.) | PKR 1.87 (est.) | PKR 254.39 | PKR 745.61 |
| Claude Managed Agents, Sonnet 5.5 | PKR 50.42 (est.) | PKR 1.87 (est.) | PKR 302.29 | PKR 697.71 |
| Claude Managed Agents, Opus 5.6 | PKR 100.84 (est.) | PKR 1.87 (est.) | PKR 352.71 | PKR 647.29 |

- Cloudflare's $5/month Workers Paid minimum (PKR 1,400 estimated) is not in the per-job line; at one job a month it makes that single job negative, and it is covered at about two jobs a month.
- With step 13's conservative PKR 50 runtime placeholder instead of the published DO calculation, Pi economy is PKR 302.94 per job (contribution PKR 697.06).
- Every foundation makes a large contribution at the first price; human review is the line that decides the margin, not the foundation or the model.

## Review against 33.8's checklist

1. **Pi APIs exist in the installed version:** checked `Harness.open`, `harness.root`, `conversation.submit`, `submission.wait`, `harness.resume`, `harness.submission`, `harness.conversation`, `conversation.commit`, `tx.entry`, `harness.close`, `openDurableObjectSqliteStorage`, `defineExtension`, `defineTool`, `createRegistry`, `createModels`. Typecheck clean, tests pass against `pi-durable` 1.8.x.
2. **Tool marked `replay: "safe"`:** `get_monthly_spend` is truly read-only (filters and sums the made-up `NOVEMBER` table; no outside side effect). Its only write is the worker's own `/state` in Durable Object storage, which is idempotent. No `api.memo()` needed yet; that rule applies to the first write tool.
3. **Nothing waits by looping, sleeping or holding a promise open:** no `setTimeout`, `setInterval`, `while (`, or `await new Promise` in `src/`; Pi waits with `submission.wait`, SDK runs once under `ctx.waitUntil` with `AbortController`. The only hanging promise is the kill-test script in the two workers, which listens for the abort signal (test double only).
4. **Signals checked:** no signal or approval endpoint in this step. `POST /kill` is test-only and stated as out of scope in `spec.md`. (Becomes required when approvals arrive.)
5. **Nothing about a conversation at module scope:** only read-only constants and pure functions at module scope; `createRegistry()`, models and faux provider are per-instance fields in the Durable Object constructor.
6. **No secret in a file:** no key in `venture/product/`; `.env*` and `.dev.vars*` are ignored; tests need no key or network; eval reads keys via `--env-file` only.
7. **Each post carries the release:** no outside posts or side effects in this step.

A gap recorded honestly: no Cloudflare deployment bill exists, so Cloudflare costs are estimated from published rates. The Neon project exists with `production` and `dev` branches, but has no schema or customer data yet.

## Decision

**Open stack: Pi Durable in Cloudflare Durable Objects, with Cloudflare Workflows and Neon.** My first-stated reason: **model freedom and the open stack**. Recorded 2026-12-22 in `venture/docs/decision-log.md` and `venture/docs/foundation-memo.md`. The co-founder argued for Claude Managed Agents (the per-job gap is small; managed sessions save durability work; cost is Claude-only models and vendor dependency); I kept the open stack. "What would change it" in the memo: real pilot model cost above about PKR 100/job or contribution below PKR 500/shop-month; Pi API breakage or setup speed blocking a paid pilot; a need for ZDR/HIPAA/data residency hosted Managed Agents cannot provide; volume staying under two jobs a month so Cloudflare's fixed fee outweighs savings; or the OpenAI Agents SDK adding durable session support, or the workload growing significantly.

## Gilsdorf grades (out of 10) with evidence

Graded from the step's evidence on 2026-12-22. Not reviewed by a second AI (step 16 is not a milestone step).

| Area | Round 1 | Final | Evidence |
| --- | --- | --- | --- |
| Correctness | 7 | 9 | Both testing targets met: the same 7 tests pass on both foundations, including the kill test (Pi resumes and returns the tool's exact total 42,350; SDK reports lost and answer null); `npx tsc --noEmit` clean; Promptfoo 5/5 on both models with code checks only. Round 1 found the tool expected `2026-11` and lowercase category while real models sent `"November 2026"` and `"Utilities"` (6/10 failed); fixed tool parsing and instruction, rerun 10/10. Limit: cloud costs are estimates (not deployed), the eval has only five questions and one run per model, and the checks prove tool calls/computed totals rather than model prose |
| Safety, tenant isolation, privacy | 9 | 9 | All records are made-up (`NOVEMBER` table). No tracked keys in `venture/product/`: the Neon dev connection string is only in git-ignored `.dev.vars`; `.gitignore` covers `.env*`/`.dev.vars*`; tests run offline with scripted/faux models; eval uses existing keys via `--env-file` and writes no key to results. Tool is read-only, so no side effect or idempotency risk yet. No secrets or real people's details in changed files. No tenants/multi-tenancy in this learning slice (tenant isolation applies from step 20) |
| Clarity | 8 | 9 | `foundation-memo.md` has every number marked measured or estimated, formulas, sources with dates, crash table, eval table, review checklist and change triggers. `CLAUDE.md` pins versions and rules. `decision-log.md` records the choice, who decided and why. Round 1 gap: tool argument format was not specified before the first eval; fixed in instructions and spec. Neon project `ledger-desk` created with founder approval (`production` and `dev` branches); `.dev.vars` is git-ignored |

## What I would do differently

- Write the tool's argument format (month as `YYYY-MM`, category lowercase) in the spec and instructions before the first eval, or make the tool accept natural language from the start; the first eval failed 6 of 10 checks for that reason.
- Decide the foundation after seeing the priced memo rather than from stack habit; with our numbers review dominates and the per-job difference is a few rupees.
- Ask for the founder's reflection and change triggers in the same sitting as the decision, so the notes are not left waiting.

## Practice questions

Practice: 11/11 (step 16, answered on my own before opening the answers)

Missed: none

## Decision log

Recorded in `venture/docs/decision-log.md` on 2026-12-22: open stack (Pi Durable + Cloudflare, with Workflows and Neon), options weighed (open stack, Claude Managed Agents, OpenAI Agents SDK), who decided (me, who chose first and kept it after the co-founder argued for Claude Managed Agents), reason, evidence and what would change it.

## Reflection

- What I learned: Pi Durable passed the kill test by resuming where it stopped without duplicate tool calls. In contrast, the OpenAI Agents SDK run lost its progress because no durable logging mechanism had been implemented.
- What was hard and how I got past it: Seeing the SDK lose the run showed that durability has to be designed in, not assumed. I got past it by choosing Pi Durable's saved-turn storage and recording exactly what each foundation did after the kill.
- What I will learn next on my own: I will learn how Cloudflare Durable Objects, Neon and Workflows fit together as the academy's reference architecture, and test that setup in the steps ahead.
