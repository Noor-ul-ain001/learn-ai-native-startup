Done when: my product's durable AI worker runs on Pi Durable with one Durable Object per conversation, its tools are defined once and reach customer records only through the governed door (DSoR) with native-neon and fake adapters passing one contract test suite, every side effect is replay-safe with a key saved before the call so a crash after posting never posts twice, approvals wait on a signed expiring link and handle approve, reject and expiry, a day's udhaar told in a message with its page photo is recorded through the door with the photo as evidence, and handles an unreadable line (it asks), a repeated photo or line (it flags) and the owner's approval (every day and statement waits for it), only rules `ksor build` admitted are used and each decision names its document and version, fifty made-up jobs are priced and compared with step 13 in `docs/cost-report.md`, I have checked the five mistakes of 33.8 myself and recorded what I found, this `NOTES.md` records my decision, grades and practice score, and the work is committed, tagged `step-18-done` and pushed.

# Step 18 notes: Build the Durable Worker

Synthetic data only, nothing deployed, nothing shown to an owner (decision log, 2026-12-22). I then asked for the outside pieces to be made real (decision log, second step 18 row): the native-neon suites also run on my Neon dev branch, photos go to R2, secrets come from Worker secrets, and a free image model reads photos.

## What I did

Built with Claude Code as my developer, on 2026-12-22, in `venture/product/`:

- **The durable worker** (`src/worker/ledger-worker.ts`): Pi Durable in a Durable Object, one object per conversation, named `company:<companyId>:conversation:<conversationId>` from the verified session (`src/index.ts`; a fixed test company until step 20). Instructions are a versioned file (`src/worker/instructions.ts`). The object's alarm follows Pi's `onWake`.
- **Tools defined once** (`src/tools/`): `submit_page_photo`, `get_day_check`, `confirm_day`, `mark_no_udhaar`, `get_month_summary`, `draft_statements`, `request_approval`, `close_month`, `ask_books`. Each has a name, a description for the model, a Zod input, MCP annotations and a role, ready for step 21. A static test checks that no tool file imports an adapter, a database client or R2.
- **The governed door** (`src/dsor/door.ts`, `operations.ts`): every command follows the DSoR v1.4.0 §21 order:
  1. authenticate, tenant, then authority, with the role re-checked in the shop's own records
  2. permission, denied by default
  3. validation, then the idempotency claim
  4. fresh state, then controls from admitted KSoR rules
  5. the decision recorded before any answer (refusals too), then an intent row before every side effect
  6. execute, then finalize as COMMITTED, FAILED or OUTCOME_UNKNOWN
  - An OUTCOME_UNKNOWN is settled only by a person (`reconcile`). The agent can never approve or reconcile.
  - Tests are named after DSoR requirement IDs. This does not claim full conformance: no delegations, masking or outbox.
- **One port, two adapters, one contract suite:** `fake` (in memory) and `native-neon` (Postgres with forced row-level security for every table, a non-owner app role, the company set per transaction, and an audit table the app cannot update or delete). Both pass `test/contract/` and the cross-tenant suite. Which adapter a company uses comes from settings, never from tool input.
- **Recording from a message with a page photo:**
  - The photo is kept as evidence. The model's reading is validated with a Zod schema and treated as data, never instructions.
  - An unclear line becomes a flag with a crop, which the owner must answer.
  - A repeated photo or a repeated line becomes a question.
  - Wrong amounts are refused: zero, negative, fractional, foreign currency, or "interest".
  - A late correction to a confirmed day is held, never applied.
  - Every day and every statement waits for the owner's approval.
- **Approvals:** a signed, expiring (48 h), single-use link, with the tool parked on a Pi signal so no code runs while it waits. Approve, reject and expiry are handled.
- **Admitted KSoR rules only** (`src/ksor/`, from `npm run ksor:rules`): drafts 4, 7 and 14 never load. Every decision's audit row names each rule as `rules/NN-….md@<version>`.
- **Cost:** fifty made-up jobs, priced in `docs/cost-report.md`.
- **Made real (second session, 2026-12-22):**
  - **Neon dev branch:** `npm run test:neon` runs the contract and cross-tenant suites on my real Neon dev branch, each adapter in its own throwaway schema, dropped afterwards. **31 of 31 passed** (6.8 minutes) on Postgres 18, as a non-superuser role, so forced row-level security was really enforced. Afterwards no test schema was left; the `ledger_app` role stays (it is needed and holds no data).
  - **R2 evidence** (`src/evidence.ts`): the worker puts each page photo in R2 at `companies/<companyId>/pages/<day>/<sha256>`, built from the signed-in company, never from input, and checked against the photo's hash. The door keeps only the `r2:` reference. A second shop cannot read it back. Bound as `PAGES` in `cloudflare.config.ts`.
  - **Secrets** (`src/worker/secrets.ts`): `SESSION_SECRET` and `LINK_SECRET` are Worker secrets. If one is missing or shorter than 32 characters the worker refuses to start. Random values are used only in the hermetic test runtime.
  - **TEST_HOOKS** is now `"off"` in `cloudflare.config.ts`; only `vitest.config.ts` turns it on, for tests.
  - **Live photo model** (`liveExtractor` in `src/extraction.ts`, through pi-ai): the worker uses it when `OPENROUTER_API_KEY` is bound. `scripts/extract-live.ts` runs it on step 14's synthetic page (`prototype/assets/day-page.svg`).

**Tests:** `npm test` gives **120 passed in 10 files** (108 from the first session, plus 12 for R2 evidence, secrets and the live model's answer), and `npm run test:neon` gives 31 of 31 on the Neon dev branch, on 2026-12-22. `npm run typecheck` passes. The Workers-runtime tests include a crash right after the posting (it resumes and never posts twice), two messages at once (answered one after the other), the same message twice (answered once), a rejection, and an expired link (refused with 410, expiry recorded). The node project holds the door, the contract and cross-tenant suites on both adapters, and the spec's failure cases F1-F14.

**Honest notes:**

- **Tests first, one commit.** The failure tests were written and run first and failed as expected: 7 of 9 files failed for missing modules before any product code existed. I am committing the tests and the worker together, so the commit history alone does not prove the tests came first. This note does.
- **The test timeout is not an assertion change.** The node test project's timeout was raised to 30 s because each native-neon test starts a fresh PGlite database. No assertion was changed to make a test pass.
- **No approval threshold.** No approved KSoR rule sets one, so none was invented. The cost run shows what this costs the owner: about 53 approvals a month.

**Gaps, before any pilot:**

- **No page has been read live yet.** The free models failed every try on 2026-12-22. Nemotron 3.5 Super VL failed 4 of 4 with a 503 from the provider ("content safety screening is temporarily unavailable"), so I switched to Gemma 4 31B. Gemma failed 4 of 4 with a 429 (rate-limited upstream). The failures are recorded in `venture/product/docs/extraction-live-results*.json`, and no tokens were measured. The worker then asks the owner to read the lines out. Rerun `scripts/extract-live.ts` later, or move to a paid model or my own provider key.
- **R2 is not enabled on my Cloudflare account** (the API answered "Please enable R2 through the Cloudflare Dashboard"). The bucket `ledger-desk-dev-pages` is not created yet. Local runs and tests use the simulated R2.
- **Tests still use synthetic books.** The Durable Object hard tests use the fake adapter and recorded answers on purpose: no test touches Neon or a model, and no test needs a key. The worker has no live conversation model, and no real sign-in until step 20 (a fixed test company until then).
- **My local secrets are not set yet:** `SESSION_SECRET`, `LINK_SECRET` and `OPENROUTER_API_KEY` in `.dev.vars` (see `.dev.vars.example`). I set them myself, outside the chat.
- Free model tiers may log prompts, so no real shop's page goes through one before the data-protection lawyer's review.

## My design choice

**Choice: every day and every customer statement waits for my approval; no approval threshold is invented while no admitted KSoR rule sets one.** I chose this before my co-founder argued for a threshold and kept it after.

- **Options I weighed:** keep every day and statement owner-approved (chosen); invent a small-value threshold so the worker confirms small days alone; wait for an expert-approved threshold rule before building approvals.
- **Why:** only rules `ksor build` admitted compile as controls (rule 18 says the worker records only what the owner reported; rule 6 says the owner approves every statement before it is sent), and none sets a threshold. A guessed threshold could confirm a wrong line in a real shop's books. The cost is real: in the 50-job run the owner makes about 53 approvals a month (28 days and 22 statements).
- **My co-founder's best argument against it:** 53 approvals a month may make a busy shop owner stop answering, and an unanswered day blocks the close; a small-value threshold could remove most of them. I kept approval for every day and statement because cutting that burden needs an admitted rule and pilot evidence, not a guess in code.
- **What would change my mind:** the practice expert and I approve a KSoR threshold rule with a cap, and a paid pilot shows owners dropping off because of the approvals.

Recorded in `venture/docs/decision-log.md` on 2026-12-22.

## The five mistakes of 33.8 (checked by me, not Claude)

Checked against the installed `@earendil-works/pi-durable` 1.8 files and `venture/product/src/` on 2026-12-22. What I found, including the weak spots:

1. **A Pi API that does not exist — none found, one risk.** Every Pi call in `src/worker/ledger-worker.ts` is defined in the installed package: `Harness.open/root/resume/close/wake`, `submit` with `requestId`, `submission.wait`, `conversation.commit`, `harness.signal`, `defineExtension`, `defineTool`, `defineSignal`, and `api.memo`, `api.wake`, `api.checkpoint`, `api.readSignal`, `api.taskId`. Risk: the tool definitions are cast `as never` and the worker uses its own `PiToolApi` interface, so a later Pi upgrade could change a signature without the typecheck noticing; the package is pinned to `~1.8.0`, and I will re-check this list on every upgrade.
2. **A side effect in a tool marked safe — no double posting, one at-least-once notification.** Every write tool's side effect goes through the door, with its key saved with `api.memo()` (or a fixed key per month or proposal) before the call; the crash-after-post test passes. Found: `proposeAndWait` sends the approval link before it saves `link-sent`, so a crash between sending and memoizing can send the same link twice. With the test outbox that is harmless (the same single-use proposal link); a real sender must deduplicate by proposal id or accept a duplicate notification. Extraction is memoized after the model call, so a crash can pay for reading a page again but cannot record anything twice.
3. **Code that keeps the object awake — none.** No `setInterval`, polling loop, `while`, or awaited person-promise exists in `src/`. A tool that needs the owner returns `{ kind: "sleep", signals, until }`; the object arms an alarm for the wake time with `onWake` and waits. The only unsettled `new Promise` is the test-only `#crashAfterPost` hook, and the 60-second alarm heartbeat runs only while work is active. `TEST_HOOKS` must be off before any deploy. The "costs nothing while waiting" claim comes from the platform design and step 16's pricing, not from a live Workers measurement here.
4. **Trusting a signal — verified, one step-20 gap.** `POST /approvals` takes only `link`, `decision` and optional `reason`; the reviewer comes from the HMAC-signed link claims, never from the body. `decideByLink` checks the signature, expiry (48 hours), the named reviewer's role in the database, the proposal's pending state and its payload hash, and a second click is refused as `PROPOSAL_TERMINAL`. The worker calls `harness.signal` only after the door returns COMMITTED, with the schema-checked `ApprovalSignal`. A chat message cannot approve. Gap: until step 20 adds Better Auth, the link alone proves the reviewer, and signing secrets are made per process, so a restart invalidates old links (the safe direction).
5. **Shared state between conversations — none in conversation state, one test stand-in to replace.** `#state`, `#harness`, `#registry` and `#door` are fields of one Durable Object, so each `company:<companyId>:conversation:<conversationId>` object has its own state. The module-level `BOOKS` map in `ledger-worker.ts` is keyed by that full object name and holds the synthetic fake adapter so a simulated kill does not erase the books; it is a stand-in for the outside system of record, not conversation data. `workerSecrets()` is a process-wide signing secret shared on purpose, not chat state. Caveat: `BOOKS` lives in process memory and would vanish on a real Workers restart; Neon and R2 replace it before any pilot.

Also checked: no secret is in a file (`worker/secrets.ts` makes random secrets at runtime; `.dev.vars` stays git-ignored); nothing was deployed, so there is no post or release header to check yet.

## Gilsdorf grades

Graded from the step's files and my runs on 2026-12-22: `npm test` (120 passed in 10 files), `npm run test:neon` (31 of 31 on the Neon dev branch) and `npm run typecheck` (52 files, no errors). Not reviewed by a second AI (step 18 is not a milestone step). Average: 8.7/10.

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 8/10 | Nine tools defined once in `src/tools/`; the governed door runs the DSoR §21 order with decisions before answers (refusals included), intents before side effects, `OUTCOME_UNKNOWN` settled only by a person, and exact integer rupees; the fake and native-neon adapters pass one contract suite and the cross-tenant suite; the Workers-runtime tests cover crash after posting (never posts twice), two messages at once, a duplicate message, a rejection and an expired link; all 14 failure cases have tests; 50 made-up jobs are priced in `docs/cost-report.md` with measured, quoted and guessed labels. Deductions: native-neon is proven on PGlite only, photos sit in the adapter rather than R2, extraction uses recorded or scripted answers with no live image model, and the cost run measures design work, not live tokens or Workers time |
| Safety, tenant isolation, privacy | 9/10 | The door takes the company only from the verified session; forced row-level security and a non-owner app role are on every table; the audit table cannot be updated or deleted by the app; the agent can never approve or reconcile; links are signed, expire in 48 hours and are single-use; drafts 4, 7 and 14 never load; tests use synthetic customers, pages and amounts only; no key is in a file. Deductions: the worker runs on the fake adapter; the link is not yet tied to Better Auth sign-in (step 20); signing secrets are per process; `TEST_HOOKS` is still on in local config and must be off before any deploy |
| Clarity | 9/10 | `docs/cost-report.md` separates measured, quoted and guessed numbers and explains each gap from step 13; the honest notes list what was not done and where R2, a live model and the threshold wait; tests are named after the DSoR requirements they check; code comments say why each safe replay and park works. Deduction: `as never` casts and the custom `PiToolApi` interface hide some type safety, and `ledger-worker.ts` is long enough to be hard to review in one pass |

## Practice questions

Practice: 10 correct out of 11 (step 18), answered on my own without AI before opening the answers, as I told my co-founder on 2026-12-22.

Missed: one question; its domain: _to fill in myself_.

## What I would do differently

- Commit the failing tests in their own commit before any worker code, so the history itself proves tests-first instead of a note.
- Settle the image-capable extraction model and R2 photo storage with the expert before building the page path, so the worker can read a real photo and the cost report can use measured tokens instead of guesses.
- Reuse one migrated PGlite database per test file instead of starting a fresh one for every test, which should remove the need for the 30-second timeout.
- Ask the practice expert early for an approval threshold rule, so the 53 approvals a month is designed with evidence instead of staying an open burden.

## Reflection

Drafted on my instruction with my co-founder's help on 2026-12-22; I will confirm and edit it in my own words before commit.

1. **What I learned:** A side effect is only replay-safe if its key is saved before the outside call. In the worker, `api.memo()` stores the key before the door runs, and the kill-and-replay test proves a crash after posting never posts twice. I also learned to read the book's five mistakes of 33.8 as a practical checklist rather than a slogan: checking module-level state and every Pi call against the installed package made me look at the places a crash or a second conversation could leak, and it showed me that the module-level `BOOKS` map is a synthetic test stand-in that Neon and R2 must replace before any pilot.

2. **What was hard and how I got past it:** Getting `api.memo` right against the installed Pi Durable types took care because its signature is `memo(name, candidate, context)`, not the two-argument form I first expected. Rather than trusting the docs, I checked the installed types and proved the behaviour with a kill-and-replay test in the Workers runtime. Keeping the tests hermetic while still proving real Postgres row-level security was the other hard part: I used recorded model answers and synthetic pages in the Workers tests, and ran the contract suite on the fake adapter, PGlite and my Neon dev branch without ever using a real shop's data.

3. **What I will learn next on my own:** How Better Auth's verified token becomes `TenantContext` in step 20, and how Neon row-level security enforces tenant isolation in the database itself, not only in application code. I also want to understand how to pick an image-capable extraction model from measured tokens per page before a real page is ever read.
