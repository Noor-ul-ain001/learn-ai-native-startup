# Step 05 — NOTES

**Done when:** a billing alert is set before anything is deployed; my Worker
runs `/hello`, keeps a separate counter per company in a Durable Object, and
reads Neon rows with forced row-level security; three tests prove company A
sees only its own rows, sees nothing when it asks for B's, and a query with no
company sees nothing (each failed first); the connection string is never in
Git; and I deleted every resource myself, as `CLEANUP.md` records.

## What I did

- **Instruction 3, Worker and Durable Object (local only, 15 December 2026):**
  `venture/toolkit/cloud-afternoon/`, created with `cf init`, Worker
  `ledger-desk-toolkit`, compatibility date 2026-12-15. `/hello`, and
  `/count/<company>`, which increments the Durable Object named
  `company:<company>` (`CompanyCounter`, SQLite storage). Tests 4 of 4 pass;
  typecheck clean (`tsc --noEmit`). With `cf dev`: shop-a went 1, 2, 3 while
  shop-b went 1, 2, so the two counters stayed apart. Nothing deployed yet.
- **Install notes:** `npm install` needed `--legacy-peer-deps` (a false
  conflict on an optional `@types/node` peer); the `oxlint` Windows binary
  didn't install, so `npm run typecheck` fails before checking anything and I
  typecheck with `npx tsc --noEmit`. `npm audit`: one high advisory in
  `vite-plus` 1.4.0, a development tool from the template, not shipped in
  the Worker; the fix is 1.10.0, outside the template's pinned version.
  **Upgraded** (15 December 2026): `vite-plus` 1.10.0 with the versions it
  needs (`vite-plus-core` 8.4.2000, `vitest` 5.1.2). `npm audit`: 0
  vulnerabilities. Typecheck and tests still pass, and `npm run typecheck`
  now works too (the `oxlint` problem went away with the upgrade).
- **Neon project for this step (15 December 2026):** created with `neonctl`,
  name `ledger-desk-toolkit`, region `aws-us-west-2` (the default). Its owner
  connection string went straight into the git-ignored `.dev.vars`, never
  printed or pasted in chat; `.dev.vars.example` shows the shape with
  placeholders. To delete at the end of the step (`CLEANUP.md`).
- **Instruction 4, Neon with row-level security (15 December 2026):**
  `migrations/0001_notes.sql` (table `notes(company_id, body)`, RLS enabled
  and forced, policy `notes_company_isolation` USING and WITH CHECK on
  `current_setting('app.company_id', true)`, role `toolkit_worker` with
  SELECT and INSERT only) and `0002_seed.sql` (two made-up shops, two rows
  each, each written in its own transaction with the company set). Run by
  `node scripts/migrate.mjs`, which also gives `toolkit_worker` a random
  password and writes its connection string to `.dev.vars` (never printed).
  The `/rows` route sets `app.company_id` with `set_config(..., true)` from
  the `x-test-company` header and reads, in one transaction. Locally: shop-a
  saw only its 2 rows, shop-b only its 2, no header saw 0, an unknown company
  saw 0.
- **What I found:** Neon's project owner `neondb_owner` has
  `bypassrls=true`, so FORCE ROW LEVEL SECURITY does not stop it: the owner
  sees every company's rows. The Worker must use its own role;
  `toolkit_worker` has `bypassrls=false`, checked from `pg_roles` by the
  script, which stops if it is ever true. The owner also can't name
  NOBYPASSRLS in ALTER ROLE (only a superuser can), so the role relies on
  Postgres's defaults, and the check proves them.
- **Network:** from my connection, TLS to Neon's **us-west-2** servers stalls
  (first the WebSocket was reset, then HTTPS and port 5432 timed out), while
  us-east-2, Singapore and the Neon console all connect at once. My earlier
  Neon projects are all in us-east-2. So I made a new project,
  `ledger-desk-toolkit-east` (us-east-2), and re-ran the migrations there. The
  us-west-2 project `ledger-desk-toolkit`, holding only the 4 made-up rows,
  was deleted with the rest (`CLEANUP.md`). Local scripts and the
  database tests use `pg` on port 5432 (`scripts/db.mjs`); the Worker keeps
  Neon's HTTP driver, since deployed it connects from Cloudflare's network.
- **FORCE and who it protects:** FORCE only changes things for the table's
  owner. The Worker's role isn't the owner, so plain ENABLE already applies to
  it; and Neon's `neondb_owner` has BYPASSRLS, which skips RLS even when
  forced. So removing FORCE would not have made any test fail. I gave the
  table its own owner, `toolkit_owner` (no BYPASSRLS, never used by the
  Worker, `migrations/0003_table_owner.sql`), and the tests run as both
  roles (decision log, 15 December).
- **Instruction 5, proving the wall (`npm run test:rls`, `test-db/rls.test.mjs`):**
  four tests, each run as `toolkit_worker` and as `toolkit_owner`: A sees only
  its own rows; A asking for B's rows gets nothing; no company set sees
  nothing; A can't write a row for B (the transaction always rolls back, so
  no test row is kept). With `scripts/rls-switch.mjs`:
  - FORCE removed: the owner's 4 tests **failed** (as shop-a it saw 4 rows;
    asking for shop-b it got shop-b's two rows), the Worker's 4 passed.
  - RLS disabled: **all 8 failed**.
  - RLS enabled and forced again: **all 8 passed**. Status checked after:
    enabled=true, forced=true.
  Worker tests (`npm test`) 4 of 4 and `npm run typecheck` still pass.
- **Instruction 6, deployed (15 December 2026):** `ledger-desk-toolkit` at
  `https://ledger-desk-toolkit.learn-mcp-steps-11-15.workers.dev`, with the
  Durable Object class `CompanyCounter` and one secret, `DATABASE_URL` (the
  `toolkit_worker` role, never the owner). A new Worker can't have a secret set
  before it exists, so it went in with `cf deploy --secrets-file`: a temporary
  file outside the repo holding only that line, deleted straight after the
  deploy; the value was never printed or pasted in chat. Deployed checks:
  `/hello` answered; `/count/shop-a` and `/count/shop-b` each started at 1;
  `/rows` as shop-a returned only shop-a's 2 rows, as shop-b only shop-b's 2,
  and with no company 0 rows. The Worker reaches Neon us-east-2 from
  Cloudflare's network. `cloud.png` shows `/rows` as shop-a (its 2 rows) and
  with no company (`"rows":[]`).
- **Instruction 6, cleanup (`venture/toolkit/cloud-afternoon/CLEANUP.md`):** I
  deleted, myself and one at a time: the Worker `ledger-desk-toolkit` (its
  Durable Object went with it), both Neon projects, and `.dev.vars`. My
  co-founder checked each was gone and that the `learn-mcp-*` Workers and my
  other 14 Neon projects were untouched. I kept the 5 USD budget alert on
  purpose (decision log).
- **Instruction 7, talk-it-through (15 December 2026):** where each piece ran
  (Worker and Durable Object on Cloudflare, Neon in AWS us-east-2, the secret
  in Cloudflare's store). Rough cost, assuming 500 requests per customer a
  day: 10 customers, $0 on the free plans; 1,000 customers, about $25 to $30
  a month (Workers Paid $5, Neon about $20 of compute). What breaks first
  isn't scale: the company came from a header the caller writes, so anyone
  could ask for shop-b's rows and RLS would hand them over. From step 20 the
  company comes from the sign-in. I said a request naming another company
  should get an error; my co-founder added that the safer design leaves the
  company out of the input entirely, so there is nothing to check. That
  choice is for step 20. I explained USING (reading: other companies' rows
  are hidden, the answer is empty) correctly, but said writing a row for
  another company also gives an empty answer; it's WITH CHECK, and it gives
  an **error** ("new row violates row-level security policy"), which is what
  test 4 expects. No new decision for the log.

## Billing notification and plan limits

- Cloudflare billing alert: set on 15 December 2026, before anything was
  deployed. Notification policy `academy-budget-5usd`, type
  `billing_budget_alert`, threshold 5 USD of usage-based spend for the whole
  account, emailed to my account address. Checked with a dry-run first. I
  chose the budget alert instead of `billing_usage_alert` because it
  measures dollars, not one product's requests (decision log, 15 December).
  It only sends an email and does not stop usage. My step 0 plan said to set
  every limit and alert to 0 USD in steps 2 and 5; a budget alert's threshold
  must be greater than zero (the CLI's own help says so), so I chose 5 USD.
- Neon plan limits: Free plan. From Neon's plans page (checked 15 December
  2026): up to 100 projects, 100 compute-unit hours per project per month,
  1 GB of storage per project (20 GB in all), 5 GB of egress per project
  per month (https://neon.com/docs/introduction/plans). This step uses one
  project with one small table, far inside these limits.

## Gilsdorf grades (Claude, 15 December 2026, two rounds)

Final Gilsdorf grades (out of 10): Correctness 9.5/10, Safety/tenant isolation/privacy 9.5/10, Clarity 9.5/10.

What each area means: **Correctness**: the code does what the step's spec
says, and every claim in these notes matches what happened. **Safety, tenant
isolation and privacy**: no secrets, personal details or customer data, and
no way across companies. **Clarity**: a reader can tell what was built, why,
and how to run it.

| Area | Round 1 | Round 2 | Evidence |
| --- | --- | --- | --- |
| Correctness | 9.5 | 9.5 | `npm test` 4 of 4, `npm run typecheck` clean, `npm audit` 0, run before commit. `npm run test:rls` 8 of 8 with the fail-first runs (FORCE off: owner's 4 failed; RLS off: all 8 failed) on 15 December, before the cleanup; it can't be re-run now, because the database was deleted on purpose. Deployed routes checked, `cloud.png` |
| Safety, isolation, privacy | 9.5 | 9.5 | No connection string, key or email address in the 21 files to be committed (scanned); `.dev.vars` never committed and now deleted; secrets never printed or pasted in chat; the Worker only ever used `toolkit_worker` (no BYPASSRLS, SELECT and INSERT only). Known and accepted: the toolkit takes the company from a header any caller can set, as the step allows; from step 20 it comes from the sign-in |
| Clarity | 9 | 9.5 | Round 1: nothing in the toolkit folder told a new reader what it was or how to run it. Round 2: added `venture/toolkit/cloud-afternoon/README.md` (routes, the three roles, the migrations, every command) |

Checks (pass or fail): Worker tests pass; typecheck passes; RLS tests passed
before the cleanup and failed when the wall was removed; no secrets or
personal details in the diff; every resource this step made is deleted or
kept on purpose (`CLEANUP.md`). The academy's work-checker failed its own
self-test (47 of 51) on this machine, so its report wasn't used; the checks
above were run directly. No second AI review: step 5 is not a milestone.

## Practice questions (15 December 2026)

Answered on my own, without AI, then checked against the answers.

Practice: 10 of 10

Missed: none

## Resources already in my Cloudflare account (not from this step)

Before building, I listed what was already there: 5 Workers
(`learn-mcp-step-11` to `-15`), 5 KV namespaces (`-settings`) and 5 D1
databases (`-auth`), all from my Learn MCP bootcamp on 10 December 2026. I
kept them all: a grader may still call the connector URL I submitted, and on
the free tier they cost nothing while idle. `CLEANUP.md` for this step covers
only what this step creates, never `learn-mcp-*`. To do: delete them once
the Learn MCP result is in.

## What I would do differently

- Check each role's `rolbypassrls` before writing RLS tests, because FORCE
  ROW LEVEL SECURITY does not restrict a role with BYPASSRLS.
- Choose the Neon region myself (us-east-2, where my other projects are)
  instead of taking the default, and check that my connection reaches it
  before running migrations.
- Type the Worker's handler with `ExportedHandler<Env>` from the start, so the
  secret on `env` is typed instead of `unknown`.

## Reflection

- **What I learned:** A successful deploy is not the end. Tenant security has
  to be proven with a restricted database role, because FORCE RLS cannot
  override BYPASSRLS.
- **What was hard, and how I got past it:** Neon's owner role has BYPASSRLS,
  so removing FORCE made no test fail and proved nothing. I gave the table its
  own owner role without BYPASSRLS (`toolkit_owner`), kept the Worker on
  `toolkit_worker`, and ran 4 tests as both roles. With FORCE off the owner's
  tests failed, with RLS off all 8 failed, and with both on all 8 passed.
- **What I will learn next on my own:** How to measure an AI worker: accuracy,
  response time and cost, while keeping API keys out of tests.
