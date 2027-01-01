# Ledger Desk product

The one codebase the company runs. Read `../CLAUDE.md` first: its rules (no commits or pushes, no personal or customer data, no keys in files, no invented evidence) apply here too. Grown in the step 17 session on 2026-12-22; the founder's decisions are recorded in `../docs/decision-log.md`.

## Status and first slice (step 17)

**Learning code only.** Until at least 3 of 10 new owners pay PKR 1,000 for one closed month (decision log, 2026-12-20 and 2026-12-21), everything here uses made-up data and is never deployed for customers. Two copies are deployed with made-up shops only: `ledger-desk-dev` and `ledger-desk-staging` (`docs/deploy.md`). There is no production copy. Step 26's pilot runs by hand, outside this product (decision log, 2026-12-31). Step 16's close-answer worker is throwaway learning code, not this slice.

**First complete slice:** one month of udhaar kept and closed for one copy-only kirana shop, one outlet. The owner photographs each day's handwritten udhaar page; the worker extracts dated entries with crops, flags what it is unsure of (including a real duplicate question), the owner corrects flags and confirms the day; at month-end the worker computes each customer's total, drafts every statement, and the owner approves or rejects each statement. Nothing is sent to a customer in this slice. Full scope: `../docs/scope.md`; one-page spec: `spec.md`; architecture: `docs/architecture.md`.

## Architecture decisions (and why)

| Decision | Reason | Trade-off accepted |
| --- | --- | --- |
| One codebase, one Worker, one core with two thin faces: the standalone Pi Durable worker and the MCP server/apps | A rule or fix reaches both doors; the customer is not tied to one AI app | More wiring than one channel; both faces must be tested |
| One Durable Object per conversation, state in its SQLite storage | A killed or restarted conversation resumes without losing the day's check | One object per conversation; no shared in-memory state |
| One Cloudflare Workflow per business process: `MonthlyClose`, ID `company:<companyId>:close:<yyyy-mm>`, started by a Cron Trigger on the 1st and by the owner's message (the stable ID makes both safe). The nightly page check stays a conversation in the worker's Durable Object (step 19 decision) | Long waits for an owner's reply survive restarts; steps are retried safely; a second start finds the first | Workflow code and state add moving parts (step 19) |
| Statement approvals wait inside the Workflow (`waitForEvent`), sent by the signed link; the close itself is approved at the process level | The process owns the wait even when no conversation is open (lesson 34.6) | One wait per statement; a review that never comes must end in a clear state |
| An outbox in Neon, written in the same transaction as the case-file record; a Cloudflare Queue carries it; the consumer accepts each event once by ID; a Cron sweep re-sends stuck rows | No event without its change, no change without its event; delivery at least once, effect once | An inbox table and a relay; events can arrive late |
| One coordinator Durable Object per worker: budget, a lock per company and period, a stop switch | Runaway spend, two closes of one month and an emergency stop are handled in one place | One more object; every process step asks it first |
| Neon Postgres with forced row-level security for records; company from the signed-in user, never from tool input or a document | One place enforces tenant isolation; the database refuses another shop's rows | Every table needs company + RLS policies; slightly more code per query (steps 20, 30) |
| KSoR (`venture/ksor/`) is the only source of the expert's rules; only approved (`stable`) documents become controls | Drafts like rules 4, 7 and 14 never reach the worker; citations name the rule version | Rules cannot be changed in a prompt or in code; expert approval takes time (steps 8, 18) |
| SSoR case file per matter: one shop's one month, append-only in Neon, every claim carries an origin and every decision is recorded before action | The month can be resumed, shown and audited without chat history; belief is never mistaken for fact | More rows per matter; no editing history, only superseding (step 19) |
| DSoR port in `src/dsor/` is the only route to the shop's own records (entries, balances, statements, page documents, periods); adapters sit behind it | Identity, authority, rules, approval and evidence are checked in one place; a future system is a new adapter, not a rewrite | More boilerplate around every write; no direct database access from tools (steps 18, 45) |
| Side effects save their idempotency key with `api.memo()` and the store before any outside call; never blindly retry | A crash or repeated photo/approval must not post twice; `OUTCOME_UNKNOWN` is settled by reconciliation, never guessed | Extra key table and reconciliation path; some operations wait for a person |
| Money is exact decimal PKR; totals are computed in code and checked, never by the model | Rule 11 and rule 12: no guessed, rounded or model-added totals | Integer/large-decimal handling; no floats in money paths |
| Rules 4 (reversing entries), 7 (disputed entries) and 14 (no interest) are drafts, so the slice does not automate corrections, disputes or charges | A draft rule must not become a hidden product control; manual escalation is honest until the founder approves it | Corrections after confirmation need a manual hold; the product is less automated |
| A person approves: owner confirms each day and approves/rejects each statement by signed link or MCP App screen; the agent can never approve | Rules 6 and 19; money and customer-facing records need a human decision | The workflow pauses for people; approvals can be slow or missed |
| One model call layer for extraction and drafting, with Zod schemas; model output is untrusted data, never authority | The model reads handwriting and drafts words; code checks rules and totals; providers can change through AI Gateway later | Extraction errors still need flags and review; evals must be rerun on model changes |
| Memory may remember preferences later and never decides; KSoR and DSoR are the authorities | A wrong memory must not change a rule, total or permission | Later memory feature must be scoped carefully (step 43) |

## The three records

- **KSoR knows:** `venture/ksor/knowledge/rules/`; the slice uses approved rules 1, 2, 3, 5, 6, 8, 9, 10, 11, 12, 13, 15, 17, 18, 19, 20. Drafts 4, 7 and 14 are not controls. `ksor build` admits only approved documents.
- **SSoR tracks:** one case file per shop-month: observed page images and extraction proposals, owner corrections and confirmations, statement decisions, DSoR evidence references, state and KSoR rule versions; append-only, correct by superseding.
- **DSoR acts:** one port, operations with fixed checks (identity, tenant, authority, permission, idempotency, fresh read, controls, decision first, approval, intent, evidence). Slice adapter: `native-neon` (Neon + R2 under the company's key) and `fake` for tests. Later: QuickBooks/Xero only if a paying owner uses them (step 45).

## Dependencies to avoid (and why)

- No direct database query from a tool or face: it would bypass the tenant module, RLS and the DSoR pipeline.
- No extra auth, ORM, vector database or agent framework without the founder's decision: one stack (Better Auth, Neon, Pi Durable, `createMcpHandler`); avoid deprecated `McpAgent` and `wrangler.jsonc`.
- No provider SDK called straight from a tool: models go through one layer (AI Gateway/router, step 29) so cost, logs and switching stay controlled.
- No OCR claim as fact: extraction output is a proposal flagged for the owner; never promise it finds unwritten entries.
- No message-sending SDK in this slice: sending statements or reminders to customers is out of scope; opt-in and lawyer/practice sign-off are missing.
- No `api.memo()`-free write or blind retry; no secrets in files; no customer data in tests or the repo.

## Stack and commands

- TypeScript strict, Node 24, Vitest in Cloudflare's Workers pool, Promptfoo for evals.
- `agents` 0.35.x with `@earendil-works/pi-durable` 1.8.x and `@earendil-works/pi-ai` 1.8.x; `@openai/agents` 0.23.x only for the step 16 comparison; Zod 4 for every tool schema. Never move Pi versions with stored conversations without a dev-branch test.
- Read `node_modules/@earendil-works/pi-durable/README.md` before using a Pi API. Never guess an API.
- `npm test` (Vitest in the Workers runtime) · `npm run typecheck` · `npm run dev` · `npx promptfoo eval -c promptfooconfig.yaml` (with keys from the git-ignored env file, never in the repo).
- Ask the founder before creating or deploying any cloud resource; deploy only with approval. Keys stay out of files and chat; local values in `.dev.vars`.

## Rules from the debt work (step 28, agreed 2027-01-01)

Each one closed a real finding in `docs/debt-audit.md`, or keeps one from coming back.

- Days and months are Pakistan time, from `src/pakistan-time.ts` only.
- Work over many shops goes through `eachAlone`.
- No model key means an error, never an empty reading.
- Every company table is listed in `src/platform/schema.ts`.
- Models are called through `src/platform/models.ts` only.

## Never

- Never commit or push; never invent an entry, total, approval, customer, quote or evidence.
- Never let the model approve, set the company, change a rule, or make a total; never write a customer's record only inside a chat.
- Never put a real person's name, phone number, customer data or real page photo in the repo or tests.
- Never send anything to a customer, or use real pilot data, before written permissions, the data-protection lawyer's review and the qualified udhaar expert's sign-off (where required).
- Never quietly change a recorded founder decision; ask, then log it.

Read next: `spec.md`, `docs/architecture.md`, `docs/sessions/template.md`, `../docs/scope.md`, `../docs/data-permission.md`, `../ksor/knowledge/rules/index.md`.
