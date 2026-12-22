Done when: my month-end udhaar close runs as a Cloudflare Workflow with the stable ID `company:<companyId>:close:<yyyy-mm>`, started by the worker from a signed web event or a Cron schedule, with an outbox written in the same transaction and a consumer that accepts each event once; each matter has an append-only SSoR case file with server-assigned origins, two times, superseding corrections and decisions recorded before their actions; a review waits inside the Workflow and the close has its own process-level approval; a coordinator Durable Object holds the budget, company-period locks and a stop switch; the handoff tests prove that a restart between "started" and "written down" never starts the process twice, a duplicate event is accepted once, a bad signature is refused, the stop switch halts new work while a running step finishes, and a review that never comes ends in a clear state; one full demo run for a made-up company is captured in `workflow.png`; tenant checks cover the process ID, locks and events; and this `NOTES.md` records my decisions, grades, practice score and reflection, with the work committed, tagged `step-19-done` and pushed.

# Step 19 notes: Workers Delegate, Workflows Execute

## My decisions (in `venture/docs/decision-log.md`, 2026-12-22)

- **Statement approvals wait inside the Workflow** (`waitForEvent`, woken by the signed link), and the close itself has a second, process-level approval: my decision.
- **How the close starts, the outbox and the nightly check:** I asked my co-founder to choose ("jo thik ho woh kro" / "do by yourself"), so these are recorded as its suggestions that I accepted without choosing myself: Cron on the 1st plus the owner's message (stable ID makes both safe), an outbox in Neon carried by a Cloudflare Queue with an accept-once consumer and a 5-minute Cron sweep, and the nightly page check kept in the worker's Durable Object.

## What I did

On 2026-12-22, with Claude Code as my developer, I built the month-end close as a Cloudflare Workflow with a case file, a transaction outbox, signed web events and a coordinator, wrote the handoff tests first, and with my approval deployed the dev Worker for one demo close on a made-up shop. No real shop's data was used and no owner saw it; the demo deployment is recorded in `venture/docs/decision-log.md`. The sections below give the details, the tests, the run and the gaps. The demo screenshot is `workflow.png` in this folder.

**Honest note: tests and process code land in one commit.** The handoff tests were written and run first and failed as expected (module not found) before any process code existed. I am committing the tests and the process code together, so the commit history alone does not prove the tests came first. This note does.

### What was built (learning code, made-up shops only)

- `src/process/close-process.ts`: the close's fixed steps, as plain code over a `step` interface: open the matter, take the company-month lock, wait for unresolved days (7 days), draft statements, then for each statement record a decision (with its KSoR rule versions), propose through the door, send the signed link through the outbox and wait (48 hours). After each wait it **re-reads the decision in the books** before acting; the event only wakes it. Then a process-level `approve_close`, the close, and a final state. Every way it can end (closed, stopped, budget used up, review timed out, statement rejected, not approved in the books, days unresolved) is written to the case file as a clear state.
- `src/process/monthly-close-workflow.ts`: the `MonthlyClose` Workflow class (a thin adapter). Cloudflare only allows `[a-zA-Z0-9_-]` in instance IDs, so the process ID `company:<id>:close:<yyyy-mm>` maps one-to-one to the instance ID `company_<id>_close_<yyyy-mm>`, and the Workflow refuses params naming another shop.
- `src/ssor/case-file.ts` and `neon-case-store.ts`: the SSoR case file. Matters, append-only `case_records` (a trigger refuses update and delete), an `inbox` and an `outbox`, all with forced row-level security as the app role. Origins are assigned by the server from the source (system = observed, owner = confirmed, other person or message = reported, model = inferred). Each record has two times. Corrections supersede (once). A decision without KSoR versions is refused. The record, its inbox claim and its outbox events are written in one transaction.
- `src/process/web-events.ts`: signed payment events (`t=…,v1=HMAC`, 5-minute window). Each shop's secret is derived from the root `WEBHOOK_SECRET`, so the shop comes from the signature and never from the body. A payment is recorded as an observed case-file episode, accepted once by event ID, and **never posted to the books** (rule 18).
- `src/process/outbox.ts`: the relay (at least once; the sweep re-sends) and the consumer (handled once by event ID). Until step 20 there is no channel to the owner, so delivery only logs the event type and ID.
- `src/process/coordinator.ts` and `coordinator-object.ts`: one coordinator Durable Object per worker, with a daily step budget, a lock per company and month, and a stop switch that refuses new steps but never cuts off a running one.
- `src/dsor/operations.ts`: a new door operation `approve_close` (owner only, approval required). `src/tools/months.ts`: the close-readiness check, shared by the tool and the Workflow.
- `src/index.ts` and `cloudflare.config.ts`: the Workflow, Queue (with a dead-letter queue), coordinator and `WEBHOOK_SECRET` bindings; two Cron schedules; `POST /webhooks/payments/<shop>`, `POST /close/<yyyy-mm>` (signed-in owner), and `/approvals` routing `close-<month>` links to the Workflow.

## Tests (run 2026-12-22)

- Written first and shown failing (module not found) before any process code; then `npm test`: **156 passed in 14 files** (the last 2 added for the connection bug the deploy found). `npm run typecheck`: no errors in 65 files. `npm run test:neon`: **41 of 41 on the Neon dev branch**, the case-file contract included.
- The handoff tests (`test/node/handoff.test.ts`):
  - A restart between "Workflow started" and "start recorded" never starts twice.
  - A duplicate web event is accepted once.
  - A bad signature, an old timestamp or another shop's secret is refused.
  - The stop switch stops new work but lets the running draft step finish, and releases the lock.
  - A review that never comes expires the proposal and ends `review_timed_out`.
  - A forged "approve" event cannot approve.
  - A rejected statement ends with the owner's reason.
  - A full run with a replay every round repeats no step.
  - A new worker with no chat history resumes from the case file.
  - Text from an email is stored as reported data and not followed.
  - Tenant checks on process IDs, matters, locks and links.
- `test/worker/monthly-close.test.ts` uses the real local Workflow binding:
  - A second start with the same ID finds the first.
  - An instance named for one shop refuses another shop's params.
  - The coordinator DO's lock and stop switch work.
  - The webhook route refuses unsigned and forged events.
- **A bug the tests found:** the email test failed at first. The case file took a matter's state from the latest claim of *any* origin, so an email claim saying "closed" changed what a fresh worker would read. Now only observed claims set the state.

## The deployed demo run (2026-12-22)

- **Deployed with my approval:** the dev Worker `ledger-desk-dev`, with the `ledger-desk-dev-monthly-close` Workflow, the `ledger-desk-dev-outbox` Queue and its dead-letter queue, and the coordinator Durable Object. The secrets went in from a temporary file deleted right after the deploy (decision log). `PAGES` (R2) is off because R2 isn't enabled.
- **Data:** the tables were created on the Neon dev branch (`scripts/seed-close-demo.ts`), and one made-up shop, `company-demo-shop`, was seeded through the door with synthetic udhaar.
- **The run that worked:** instance `company_company-demo-shop_close_2026-09`, started with `cf workflows instances create`. All 21 steps succeeded:
  - two statements, each with an owner wait;
  - one process-level close approval;
  - final state `closed`, totals C01 Rs 300 and C02 Rs 1,250 (500 − 200 and 1,250, checked by hand).
  I approved the three waits myself as the demo owner, with `scripts/demo-approve.ts`, which posts the signed links to the deployed `/approvals` route.
- **`workflow.png`:** the Cloudflare dashboard page for that instance, captured by my co-founder in my signed-in browser on 2026-12-22. It shows status Completed, 21 steps, the input params, the output (`closed`, C01 300, C02 1250) and the first 8 rows of the step history, including a `wait for event` step. The page was zoomed out to 50% to fit. The screenshot tool draws the mouse pointer onto the image, so the pointer's small patch was covered with the blank white strip beside it, at my request; nothing else in the image was changed.
- **What the deploy found, before that run:**
  1. **First start refused (`wrong_company`).** The CLI sent the params as a JSON string, not an object, and the Workflow's tenant check refused them, as it should. The deleted ID could not be reused, so I moved to another month.
  2. **A real bug in October's run.** The Workflow held one database connection through the owner's wait; it died while waiting, and every retry of the next step failed on the dead client ("not queryable"). Fixed with a test first (`test/node/step-connection.test.ts`): each step now opens its own connection and releases it. Redeployed; the September run is on the fix.

## Not done yet (honest gaps)

- **A failed close keeps its lock.** October's errored instance still holds the coordinator lock for `company-demo-shop` 2026-10, so October can't be closed again until the lock is released by hand. Locks need an expiry, or a release when an instance errors. Its C01 statement was approved in the books but never carried out.
- **No Cron on the deployed Worker.** The account has reached the Workers Free limit of 5 cron triggers, so neither the 1st-of-month start nor the outbox sweep runs there. The demo was started by hand, and its outbox rows were read straight from the database. Fix: free a cron trigger from an old Worker, or upgrade the plan (my decision).
- No migration step at deploy time: the tables were created by the seed script.
- The owner gets no link: no channel until step 20 (WhatsApp).
- One owner per shop is assumed for the Cron start; step 20 brings real sign-in and roles.

## Gilsdorf grades

Graded from the step's files and my runs on 2026-12-22: `npm test` (156 passed in 14 files), `npm run test:neon` (41 of 41 on the Neon dev branch), `npm run typecheck` (no errors) and the deployed demo run (`workflow.png`). Not reviewed by a second AI (step 19 is not a milestone step). Average: 8.3/10.

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 8/10 | The close runs as a Workflow with a stable ID, and a second start finds the first, tested in Node and on the real local Workflow binding. Owner waits happen inside the Workflow at two levels, and after each wait the decision is re-read in the books, so a forged event cannot approve. Every ending is a clear case-file state. The handoff tests cover a restart, a duplicate event, bad signatures, the stop switch, a review that never comes and a resume from the case file alone. The deployed run closed a made-up month with hand-checked totals. Deductions: a failed instance keeps its company-month lock (October is stuck); Cron does not run on the deployed Worker (free-plan limit); the October run needed a fix found only by deploying; tables are created by a seed script, not a deploy step |
| Safety, tenant isolation, privacy | 9/10 | The company comes from the signed-in session, the signed link or the webhook signature, never from a body or params. The instance ID and params must name the same shop. The case file, inbox and outbox have forced row-level security and are append-only; origins are assigned by the server. An email's text cannot move a matter's state (a real bug, found by a test and fixed). Payments are recorded, never posted. Secrets went in through a deleted temporary file and are in no repo file. Made-up shop and synthetic udhaar only. Deductions: the relay's outbox read and the Cron's shop list are cross-shop system reads as the database owner; the three demo secrets are values nobody knows until I rotate them |
| Clarity | 8/10 | The logic sits in plain code (`close-process.ts`) behind a thin Workflow adapter, so it is tested without Cloudflare. Comments say why each step is safe to replay. The tests are named after the step's handoff gaps. The notes separate what was built, tested, deployed and still missing, including both bugs the deploy found. Deductions: `close-process.ts` is long, with `askAndWait` doing several jobs; `src/index.ts` now holds routes, the cron and the queue in one file |

## Practice

Practice: 12 of 12 (step 19), the score I gave my co-founder on 2026-12-22.
Missed: none.

## What I would do differently

- Commit the failing handoff tests in their own commit before any process code, so the history itself proves tests-first instead of a note.
- Settle the image model and R2 photo storage before building on them: R2 not being enabled forced me to deploy step 19 with `PAGES` turned off.
- Reuse one migrated PGlite test database per test file, instead of starting a fresh one for every case-file and adapter test.
- Ask the practice expert early for an approval threshold rule: the close asks the owner once per statement and once more for the close, and that burden should be designed with evidence, not left open.

## Reflection

Reworded by my co-founder and confirmed by me on 2026-12-22, at my request ("confirm kro words change krdo").

1. **What I learned:** A chat and a business process need to survive restarts in different ways. The nightly page check is a conversation, so it lives in the worker's Durable Object. The month-end close is a fixed set of steps, so it runs as a Workflow whose ID is built from the shop and the month, which means starting it twice still gives one close. While the owner thinks it over, the Workflow simply waits for an event and runs no code. The case file is what lets any new worker pick up the month with no chat history: records are only ever added, the server decides where each one came from, and every decision is written down before it is acted on.

2. **What was hard and how I got past it:** The risky part is the hand-over between the worker, the Workflow and the database, because a restart there can do the same work twice or lose it. I wrote tests for those gaps before any code and made every process ID, lock and event carry the shop. Running it on Cloudflare taught me more than the tests did. The first start was refused because the CLI sent the params as text, and my shop check was right to refuse it. Then the October run broke because it kept one database connection open while waiting for the owner, and the connection died. I wrote a failing test, gave each step its own connection, redeployed, and the September close finished. A test also showed that an email saying "closed" could change the month's state, so now only what the system itself observed can do that.

3. **What I will learn next on my own:** How to free a shop-month lock when a close fails, so one bad run cannot block that month for good; how to run the close for many shops on a schedule within Cloudflare's free-plan limits; and how step 20's sign-in and roles replace my one-owner-per-shop shortcut with a real customer door.
