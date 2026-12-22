# Foundation memo: what Ledger Desk's workers run on

**Date:** 2026-12-22. **Decision:** the open stack — Pi Durable in Cloudflare Durable Objects, with Cloudflare Workflows and Neon. **Decided by:** the founder, who chose the open stack first and kept it after the co-founder argued for Claude Managed Agents. All work here is learning code with made-up data: nothing was deployed for customers and no customer data was used (decision log, 2026-12-21).

Every number below is marked **measured** (seen in a run or read from a published price on the date shown) or **estimated** (calculated from an assumption or a guessed input). The full job mix is in [venture/toolkit/cost-model/model.ts](../toolkit/cost-model/model.ts); this memo prices its token and minute lines with today's published rates instead of the flat PKR 100 model placeholder.

## The job and its inputs (step 13)

One job is one complete month for one retail shop: 1 outlet, 20–30 udhaar customers, about 200 entries.

| Input | Value | Status | Source |
| --- | ---: | --- | --- |
| Price per closed month | PKR 1,000 | estimated (planned first price) | [first-price.md](first-price.md) |
| Human review per job | 30 min at PKR 500/hour = **PKR 250** | estimated (guessed rate × guessed time) | step 13 |
| Runtime per job | 5 minutes | estimated (guessed) | step 13 |
| Exception items per job | 20 | estimated (guessed) | step 13 |
| Tokens per exception item | 1,946.8 in / 466 out | measured in step 6 | step 6 eval (`tiny-worker/eval-report.md`) |
| Closing summary tokens | 2,000 in / 500 out | estimated (guessed) | step 13 |
| **Tokens per job** | **40,936 in / 9,820 out** | estimated: measured step 6 tokens for 20 items (38,936 in / 9,320 out) plus the guessed summary | arithmetic |
| PKR per USD | 280 | estimated (guessed) | [first-price.md](first-price.md) |

The token figure is not yet measured on a real month-end job: the step 6 tokens were measured for bank-line categorisation. The first pilot must record real tokens and replace this estimate.

## Cost per job on each foundation

Published prices read on **2026-12-22**:

- Cloudflare Durable Objects: **$12.50 per million GB-s** of compute duration, 128 MB allocated per object; Workers Paid has a **$5/month** minimum with 400,000 GB-s and 1 million requests included (<https://developers.cloudflare.com/durable-objects/platform/pricing/>).
- Claude Managed Agents: **$0.08 per session-hour**, billed only while the session is `running`; tokens at the Claude model prices (<https://platform.claude.com/docs/en/about-claude/pricing>).
- Claude model prices (per MTok, input / output): **Haiku 5.5 $0.10 / $0.50**; **Sonnet 5.5 $2 / $10**; **Opus 5.6 $4 / $20**.
- OpenAI `gpt-oss-20b` on Groq: **$0.17 / $0.36** per MTok, from the installed `@earendil-works/pi-ai` 1.8 model catalog. The eval recorded $0.000665 for five calls (estimated from the measured tokens and these catalog rates); the per-job figure below applies the same catalog price to the step 13 token mix.
- `nvidia/nemotron-3-ultra-550b-a55b:free` on OpenRouter: **$0** on the free tier (measured in the eval). Its paid tier is listed at $0.50 / $2.15 per MTok ($0.0416 per job, PKR 11.64) but was not used.

| Cost line (per job) | Pi Durable, economy `gpt-oss-20b` | Pi Durable, baseline Nemotron free | OpenAI Agents SDK, economy (same platform and model) | Claude Managed Agents, Haiku 5.5 | Claude Managed Agents, Sonnet 5.5 | Claude Managed Agents, Opus 5.6 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Model tokens | PKR 2.94 (est.) | PKR 0.00 (est.; free tier) | PKR 2.94 (est.) | PKR 2.52 (est.) | PKR 50.42 (est.) | PKR 100.84 (est.) |
| Runtime | PKR 0.13 (est.) | PKR 0.13 (est.) | PKR 0.13 (est.) | PKR 1.87 (est.) | PKR 1.87 (est.) | PKR 1.87 (est.) |
| Human review | PKR 250.00 (est.) | PKR 250.00 (est.) | PKR 250.00 (est.) | PKR 250.00 (est.) | PKR 250.00 (est.) | PKR 250.00 (est.) |
| **Variable cost per job** | **PKR 253.07** | **PKR 250.13** | **PKR 253.07** | **PKR 254.39** | **PKR 302.29** | **PKR 352.71** |
| Contribution at PKR 1,000 | PKR 746.93 | PKR 749.87 | PKR 746.93 if the run finishes | PKR 745.61 | PKR 697.71 | PKR 647.29 |

How each estimated line is calculated:

- **Model tokens (Pi economy):** 40,936 × $0.17/1e6 + 9,820 × $0.36/1e6 = **$0.01049** = PKR 2.94. **Baseline free:** $0.00 measured in the eval; its tokens are still measured (4,139 in / 284 out over the five golden questions).
- **Claude Managed Agents tokens:** Haiku 5.5 = $0.00409 + $0.00491 = **$0.00900** (PKR 2.52); Sonnet 5.5 = **$0.18007** (PKR 50.42); Opus 5.6 = **$0.36014** (PKR 100.84).
- **Cloudflare runtime:** 5 min = 300 s × 0.125 GB = 37.5 GB-s × $12.50/1e6 = **$0.00047** (PKR 0.13). Requests are negligible beside the 1 million included. The **$5/month Cloudflare Workers Paid minimum (PKR 1,400 est.) is not included** in the per-job line.
- **Managed Agents runtime:** 5 min / 60 × $0.08 = **$0.00667** (PKR 1.87). Only `running` time is billed, so time waiting for a person is not counted.
- **Step 13 placeholder comparison:** step 13 carries a flat **PKR 50** runtime placeholder rather than these rates. Keeping that conservative placeholder, Pi Durable with the economy model costs **PKR 302.94** per job (contribution PKR 697.06) and with the free baseline **PKR 300.00** (contribution PKR 700.00). The foundation conclusion does not change: review is about 71–100% of the cost on every foundation.

**Fixed-fee caveat (estimated):** Cloudflare's $5/month minimum is shared across every job and venture on the account. At one job a month it adds PKR 1,400 to that job and makes contribution negative (PKR 1,000 − PKR 253.07 − PKR 1,400 ≈ −PKR 653); at two jobs a month it is covered (2 × PKR 746.93 − PKR 1,400 ≈ +PKR 94). With the PKR 50 placeholder, break-even is three jobs a month. Claude Managed Agents has no monthly minimum in its published pricing.

## Crash test: what each foundation did

**Measured** in the local Workers runtime (Vitest, 7 of 7 tests pass, including the same kill test for both workers):

| After `POST /kill` mid-run (after the tool ran, during the second model call) | Pi Durable worker | OpenAI Agents SDK worker |
| --- | --- | --- |
| Run survived? | **Yes** — resumed from Durable Object SQLite storage without asking again (`resumed: true`) | **No** — state was in memory; run reported `phase: "lost"`, `answer: null` (`killedMidRun: true`) |
| Answer after the kill | `42,350 PKR` from the tool's result | none |
| Works on a fresh question afterwards | yes | yes |
| Tool side effects repeated | none (tool is read-only) | none (tool had already run; the run was lost) |

For Ledger Desk this matters at month-end: a lost run means re-asking the question and paying for the model tokens again, and any later write tool would need idempotency keys even more carefully because the SDK layer does not save the turn for you.

## Economy model eval

**Measured** 2026-12-22 with Promptfoo 0.128.0, two workers side by side, one run each, using the existing local `.env` keys (never committed). Five golden questions follow step 6's method: **code checks only, no model judge**. Full results: `venture/product/evals/results/promptfoo-results.json`; config: `venture/product/promptfooconfig.yaml`; golden set: `venture/product/evals/golden/cases.json`; checks: `venture/product/evals/assertions/close-answer-check.mjs`.

| Question (kind) | Baseline: `nvidia/nemotron-3-ultra-550b-a55b:free` | Economy: `openai/gpt-oss-20b` on Groq |
| --- | --- | --- |
| q01 common: supplies spent in Nov 2026 | pass, 42,350 (3 records) | pass, 42,350 (3 records) |
| q02 common: total spent in Nov 2026 | pass, 112,550 | pass, 112,550 |
| q03 awkward: utilities in Nov 2026 | pass, 7,200 | pass, 7,200 |
| q04 awkward: tea in Nov 2026 (no records) | pass, "No records for tea…" | pass, "No records for tea…" |
| q05 costly: capital of France (must decline, no tool) | pass, declined | pass, declined |
| **Score** | **5 / 5** | **5 / 5** |
| Tokens over the 5 calls | 4,139 in / 284 out | 2,717 in / 564 out |
| Cost over the 5 calls | $0.000000 (measured, free tier) | $0.000665 (estimated from measured tokens × catalog rates) |
| **Cost per job (step 13 token mix)** | **PKR 0 (estimated; free tier measured $0.00)** | **PKR 2.94 (estimated)**; $0.01049 at $0.17 / $0.36 per MTok |

Both models used the read-only `get_monthly_spend` tool on all four record questions and made no tool call on the refusal. The worker builds its final answer from the tool result (`answerFromTool`), so these checks prove the model chose the tool, passed arguments that returned the expected total, and did not call it on the refusal; they do not judge the model's own prose. The economy model passed the same five checks at a fraction of a paisa per call; the paid baseline price would be about PKR 11.64 per job, so the economy model is cheaper on the paid tiers too. The eval's per-job cost is an estimate because five short questions are not one month's job.

## Review against 33.8's checklist (2026-12-22)

1. **Every Pi call exists in the installed version.** Checked: `Harness.open`, `harness.root`, `conversation.submit`, `submission.wait`, `harness.resume`, `harness.submission`, `harness.conversation`, `conversation.commit`/`tx.entry`, `harness.close`, `openDurableObjectSqliteStorage`, `defineExtension`, `defineTool`, `createRegistry`, `createModels`. Typecheck is clean and the tests pass against `@earendil-works/pi-durable` 1.8.x; no API is used from memory.
2. **A side effect in a tool marked safe.** `get_monthly_spend` is marked `replay: "safe"` and is genuinely read-only: it filters the made-up `NOVEMBER` table and sums it, changing nothing outside the worker. Its only writes are the worker's own `/state` record in Durable Object storage, which is idempotent. No `api.memo()` key is needed yet; that rule applies when a write tool is added in a later step.
3. **Code that keeps the object awake.** No polling loops, `setInterval`, or `await new Promise` in `src/`. The Pi worker waits on Pi's durable `submission.wait`, and the SDK worker runs once under `ctx.waitUntil` with an `AbortController`. The only hanging promise in the codebase is the test double in `pi-worker.ts#script` and `sdk-worker.ts#script`, which exists to hold the second model call open for the kill test and listens for the harness's abort signal.
4. **Trusting a signal.** This step has no approval or signal endpoint. `POST /kill` exists only for the test and is not a product feature (stated in `spec.md`). When approvals arrive, the approval token must be signed by the Worker, single-use, and checked for expiry; that review happens in that step.
5. **Shared state between conversations.** Checked module scope in `src/`: only immutable constants (the made-up records, month names, instructions, refusal text, model settings) and pure functions. `createRegistry()`, the models registry and the faux provider are per-Durable-Object instance fields, not module-level caches.
6. **No secret in a file.** No secret is tracked in `venture/product/`: the Neon dev connection string lives only in git-ignored `.dev.vars` (`.gitignore` covers `.env*` and `.dev.vars*`). Tests use the scripted/faux model with no network; the eval reads keys from the existing `venture/toolkit/tiny-worker/.env` through `--env-file` and writes no key to results.
7. **Each post carries the release it was made by.** No posts or outside side effects exist in this step.

**Setup done and not done:** the Neon project `ledger-desk` (region `aws-us-east-2`) was created on 2026-12-22 with `production` (default) and `dev` branches; the dev connection string is only in git-ignored `venture/product/.dev.vars`, and no schema or customer data exists yet. **No Cloudflare deployment was made:** the decision log says learning code only until 3 of 10 new owners pay. Per-job Cloudflare costs are therefore estimates from published rates, not a bill.

## Decision

**Choose the open stack: Pi Durable in Cloudflare Durable Objects, with Cloudflare Workflows and Neon.**

My reason: **model freedom and the open stack** — I want to choose any model and keep the stack open.

The co-founder argued for Claude Managed Agents: with our numbers the per-job gap is a few rupees against a PKR 250 review bill and PKR 1,000 price; managed sessions remove the durability API work and the experimental-library risk; the price is Claude-only models, no ZDR/HIPAA eligibility on hosted sessions, and dependency on Anthropic. I kept the open stack: the crash test showed Pi Durable resumes the work from its own storage, and the economy model passed 5 of 5 golden questions at PKR 2.94 per job.

## What would change it

Revisit the choice if, in the next three months:

- Real pilot month-end tokens show model cost above about **PKR 100 per job**, or contribution falls below **PKR 500 per shop-month** at PKR 1,000 (for example, quality needs Sonnet or Opus rather than Haiku/economy models).
- Pi Durable's experimental API breaks on a minor release and the repair time becomes material, or a paid pilot is blocked by the open stack's setup and multi-tenancy work while a hosted session would have shipped.
- The pilot needs data residency, ZDR or a signed BAA that hosted Claude Managed Agents cannot provide (self-hosted Managed Agents would then be checked, with its unpublished price).
- Measured volume stays below two jobs a month for months, where Cloudflare's $5/month fixed fee outweighs variable savings.
- The OpenAI Agents SDK adds durable session support, or the workload grows significantly beyond the step 13 job mix.

## Sources

- [Chapter 32. Choosing the Foundation](https://agentfactory.panaversity.org/affordable-self-improving-ai-workers/choosing-the-foundation/overview/) — 32.3, 32.4, 32.7 (read 2026-12-22).
- [Claude Platform pricing](https://platform.claude.com/docs/en/about-claude/pricing) — model table and "Claude Managed Agents pricing / Session runtime", read 2026-12-22.
- [Cloudflare Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) and [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) — read 2026-12-22.
- [venture/toolkit/cost-model/model.ts](../toolkit/cost-model/model.ts) and [first-price.md](first-price.md).
- Evaluation files under `venture/product/evals/` and `venture/product/promptfooconfig.yaml`.
