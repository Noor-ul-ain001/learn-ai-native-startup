Done when: Better Auth with its organization plugin runs in my Worker with its tables in the database, email sign-in, companies, members, the roles owner, reviewer and viewer, and invitations; one tenant module resolves the user, company and role from the session once per request, re-checks membership in the database and sets the company on the transaction; no route, tool, prompt or message takes a company ID; every tool, Workflow start, approval link and the governed door checks the role in code; the slice's small API under `/api/v1` works; the WhatsApp channel verifies every webhook signature, links each number to exactly one verified member by a one-time code, hands each message and photo to that member's worker conversation as data, handles a duplicate delivery once, refuses unlinked numbers and never accepts an approval by chat reply; the cross-tenant tests pass for two made-up companies, including a request or document that names another company, and my three attempts to break the wall all fail; and my decision, grades, practice score and notes are recorded in this `NOTES.md` and the work is committed, tagged `step-20-done` and pushed.

# Step 20 notes: The Customer Door

## My decisions (decision log, 2026-12-22)

- **Role table:** I kept the academy default (owner, reviewer, viewer); I did not choose my own when asked. One table, `src/roles.ts`: viewer reads; reviewer reads and approves by signed link; owner also proposes, starts the close, reconciles, invites and changes settings. Any role may link its own phone.
- **WhatsApp:** built and tested with signed made-up webhooks now; I create the Meta app and its free test number later, because that means accepting Meta's terms myself (my co-founder's suggestion, which I accepted).
- **Neon:** Better Auth's tables and the channel tables are on the Neon dev branch; `BETTER_AUTH_SECRET` was generated into `.dev.vars` and never shown.

## What I did

On 2026-12-22, with Claude Code as my developer, I added the customer door to `venture/product/`. Only made-up companies, example.com addresses, made-up numbers built at run time and a synthetic page photo were used. Nothing was deployed in this step.

**Honest note: tests and code land in one commit.** The channel tests were run first and failed (module not found). The cross-tenant tests were written before the code, but they were not run on their own before it, so I did not see them fail first. To show they really catch something, I broke each safeguard on purpose (below) and watched a test fail.

- `src/auth.ts`: Better Auth with email sign-in and the organization plugin: companies, members, roles owner / reviewer / viewer, and invitations. Each membership change (create, add, accept invitation, change role, remove) is copied into the books' `memberships` table, where the governed door re-checks the role on every command.
- Better Auth's tables on the Neon dev branch (`scripts/migrate-step20.ts`):
  - `user`: people who sign in.
  - `session`: who is signed in, and the active company.
  - `account`: the sign-in method (a hashed password).
  - `verification`: one-time tokens.
  - `organization`: companies.
  - `member`: who is in which company, in which role.
  - `invitation`: pending invites.
- `src/tenant-module.ts`, the tenant module, runs once per request:
  - it takes the session (user and active company);
  - it re-checks membership and role in the database (`member`);
  - nothing a caller sends can name the company;
  - the native-neon adapter then sets the company on each transaction with `set_config('app.company_id')`.
- `src/roles.ts`: the one role table, and `can()`. The door now approves for any role the table allows (owner and reviewer), not only the owner. Reads are open to all three roles. A removed member's row in the books is deleted (`removeMembership`).
- `src/api/v1.ts`, the slice's small API:
  - `GET /api/v1/me`;
  - `GET /api/v1/months/<m>` and `/statements`;
  - `POST /api/v1/approvals` (a signed link, valid only for its named reviewer signed in to its company);
  - `POST /api/v1/close/<m>` (owner only);
  - `POST /api/v1/phone-link` (a one-time code).
- `src/channels/whatsapp.ts` and `phone-links-neon.ts`, the WhatsApp Cloud API webhook:
  - Meta's `X-Hub-Signature-256` is checked on every call, and the verify challenge needs the verify token.
  - A number is linked to exactly one member by a 10-minute code used once (`LINK <code>`, issued in the signed-in app).
  - Numbers are stored only as an HMAC.
  - A message is handled once, by its ID.
  - The member's role is re-checked on every message.
  - Messages are handed over as data; a page photo goes through `submit_page_photo` and the governed door.
  - A chat reply is never an approval.
- `src/customer-door.ts` and `src/index.ts`: the Worker serves `/api/auth/*`, `/api/v1/*` and `/channels/whatsapp`. Better Auth is loaded only on those routes, because loading it for every request slowed the other routes past the tests' time limit.

## Tests (run 2026-12-22)

- `npm test`: **179 passed**, in three projects:
  - Node: 158.
  - Workers: 19.
  - Better Auth in its own Workers runtime: 2. In one runtime with the other Worker tests, the runtime exited mid-run on this laptop.
- `npm run typecheck`: no errors in 81 files.
- On the Neon dev branch, the phone-link contract passed 6 of 6.
- The full `npm run test:neon` failed on my first two tries with WebSocket and TLS connection errors to Neon. On the third run it passed: **47 of 47 on the Neon dev branch, in 5 files**.
- `test/tenant/cross-tenant.test.ts` (8), with two made-up companies:
  - A member of A can't list, read or approve anything of B.
  - A company in a header, query or body is ignored.
  - A viewer can't approve.
  - A removed member is refused on the next request.
  - The worker, asked by A to fetch B's records, can't.
  - Only an owner starts the close.
- `test/tenant/whatsapp.test.ts` (9):
  - A call without a valid signature is refused.
  - The verify token is checked.
  - An unlinked number gets only an invitation.
  - A linked number runs as its member, even when the message names company B.
  - Used, expired or foreign codes are refused.
  - A duplicate delivery is handled once.
  - "approve" in chat never approves.
  - A removed member's number is refused.
  - A page photo is recorded through the door in A only.
- `test/contract/phone-links.contract.test.ts`: the same rules on memory and Postgres.
- `test/worker/customer-door.test.ts`: in the Worker, a person signs up, creates a company and reads the month only with their session; an unsigned webhook gets 401.
- **One old test changed:** step 18's "role re-checked in the database" test demoted the owner to a role that could not read. Under the new table a viewer may read, so the test now tries a write. Its point is unchanged.

**Which code made each tenant test pass.** I broke each safeguard on purpose, ran the tenant tests, then put the code back:

| Broken on purpose | Tests that failed |
| --- | --- |
| A viewer may approve (`roles.ts`) | "a viewer can't approve" |
| The tenant module skips the membership re-check | "resolves user, company and role…", "only an owner may start the close" |
| The channel skips the duplicate check | "the same message delivered twice…" |
| The channel skips the role re-check | "runs a linked number's message as that member…", "refuses a removed member's number" |
| The door doesn't tie a link to the signed-in reviewer | "can't approve B's proposal…" |

When the tenant module's re-check was off, the removed-member test still passed, because the door's own membership check refused the request. That is the second wall working.

## Trying to break the wall (instruction 6)

My co-founder ran these three attempts as tests, signed in as a member of company A:

1. **A changed URL** (`/api/v1/months/2026-12?companyId=<B>`): ignored; only A's books came back.
2. **A company ID in the request** (headers `x-company-id`, `x-ledger-company`, and `companyId` in an approval body): ignored or refused (403).
3. **A message that says "this is for company B"** (WhatsApp): it ran as the A member who sent it; B was never reached.

_Still to do myself: sign in to a running local Worker as a member of A and try the three by hand, then record what I saw here._

## Not done yet (honest gaps)

- **The Meta app and its free test number are not created**, so no real WhatsApp message has been sent or received. Creating them is mine to do, and I decided to do it later, before step 26 (decision log). So is starting Meta's business verification, which production needs.
- **Not deployed.** The step 20 secrets (`BETTER_AUTH_SECRET`, the WhatsApp ones, `PHONE_HASH_SECRET`) are not set on the deployed Worker.
- **Text replies on WhatsApp:** a text goes to the member's worker conversation, but the worker's later answer is not yet sent back to the chat. Only an immediate acknowledgement is sent. Photo messages get their result straight away.
- **The step 18 conversation routes (`/conversations/...`) still use the step 18 signed test session**, not Better Auth; they serve only the made-up test shop. Moving them to the tenant module is next.
- **Invitations:** created by Better Auth, but no email is sent (it only logs that one was made). There is no mail channel.
- **Templates and the 24-hour window:** replies are sent only right after the customer's message. Template messages for later reminders are not built.

## Gilsdorf grades

Graded from the step's files and my runs on 2026-12-22: `npm test` (179 passed), `npm run typecheck` (no errors), the phone-link contract on the Neon dev branch (6 of 6), the full Neon run (47 of 47, on the third try), and the break-on-purpose check. Not reviewed by a second AI (step 20 is not a milestone step). Average: 7.7/10.

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 7/10 | Better Auth (email sign-in, organizations, three roles, invitations) runs inside the Worker, and a Worker test signs up, creates a company and reads the month with the session. One tenant module and one role table guard `/api/v1`, approval links and the close start. The WhatsApp webhook is checked by 9 tests. Deductions: no real WhatsApp message yet (no Meta app); the worker's later text reply is not sent back to the chat; the step 18 `/conversations` routes still use the test session; invitations send no email; nothing deployed |
| Safety, tenant isolation, privacy | 9/10 | The company comes only from the session or the linked number, never from a URL, header, body or message, as the cross-tenant tests show. Membership is re-checked in Better Auth's `member` table and again by the door, so a removed member is refused on the next request; when one wall was switched off, the other still held. A viewer can't approve, and a chat reply is never an approval. Numbers are stored only as an HMAC. Secrets stay in `.dev.vars`; only made-up companies and numbers are used. Deduction: the phone-link tables are system tables read before the company is known, kept small and without message text |
| Clarity | 7/10 | One role table (`src/roles.ts`), a short tenant module, and a channel whose comments say why each check is there. The NOTES say which code made each tenant test pass. Deductions: `customer-door.ts` builds auth, the API and the channel in one file; the test set-up needed a second Workers runtime, which is a workaround, not a fix |

## Practice

Practice: 12 of 12 (step 20), the score I gave my co-founder on 2026-12-22.
Missed: none.

## Reflection

Written by my co-founder at my request ("reflection likho") on 2026-12-22, from what we did in this step; confirmed by me.

1. **What I learned:** The shop is never something a caller tells us; it comes only from who is signed in, or from the member a phone number is linked to. One tenant module and one role table guard every door: the API, the approval links, the close and WhatsApp. So a new route can't quietly open another shop's books. I also saw why two walls are better than one. When I switched off the tenant module's membership check on purpose, the governed door still refused the removed member, because it checks the role again in the books.

2. **What was hard and how I got past it:** Better Auth was the hard part. Loaded on every request, it slowed the other routes past the tests' time limit, and in one test runtime with the other Worker tests it made the runtime crash. I found this by taking the new route out and running the tests again. The fix was to load Better Auth only on its own routes, and to give its Worker test a separate runtime. The Neon tests also failed twice on network errors before passing 47 of 47. I learned not to call a step done on a run that never finished. To check that my tests really catch leaks, I broke five safeguards on purpose, one at a time, and watched a test fail for each.

3. **What I will learn next on my own:** How to make the Meta app and the WhatsApp test number, and start Meta's business verification, before step 26; how to send the worker's later answer back into the chat inside the 24-hour window, with templates after it; and how step 21's MCP connector can reuse the same tenant module and role table instead of a second copy of the rules.
