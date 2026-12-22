# Architecture: one core, two faces, three records

Written 2026-12-22 for step 17. The decisions and their one-line reasons live in `../CLAUDE.md`; the scope is in `../../docs/scope.md`; the one-page spec is in `../spec.md`. This file maps the product onto the four layers of the Universal AI Application architecture (`docs/universal-ai-application.md`) and onto the book's six layers, and names the three records.

**Slice in one line:** one month of udhaar kept and closed for one copy-only kirana shop, one outlet: nightly photographed page -> owner-confirmed entries -> month-end customer totals and statements -> owner approves or rejects each statement. Nothing is sent to a customer in this slice.

## The sketch

```text
CHANNELS (host-owned)                         CHANNELS (founder-owned)
Claude / ChatGPT  --- MCP ---+                WhatsApp Cloud API ---+
                             |                signed approval link --+
                             |                monthly close trigger -+
-----------------------------|--------------------------------------|------- ownership line
LAYER 1: FACES               v                                      v
  Face 2: stateless MCP server /mcp + MCP App screens     Face 1: standalone AI Worker
  tools, resources, review/approval screens               Pi Durable, one DO per conversation
  (same tool schemas, same role checks)                   Workflows: nightly_page_check, monthly_close
          \                                                   /
           +------------------ calls only ------------------+
                              v
LAYER 2: PRODUCT CORE
  one tool layer (src/tools/)  |  role contract + approvals (signed link or screen)
  KSoR knows  -> approved rules from venture/ksor/, cited by version
  SSoR tracks -> append-only case file per shop-month in Neon
  DSoR acts   -> one port src/dsor/ -> native-neon adapter (+ fake for tests)
                  customer's records: customers, entries, statements, periods, page documents
  memory later: remembers where to look, never decides
                              |
LAYER 3: TRUST              v
  Better Auth sign-in/company/role (step 20) | one-time WhatsApp link | tenant module
  forced row-level security in Neon | signed single-use approval links | audit/evidence
  security review (step 24), evals in CI (step 34), cross-tenant suite (step 30)
                              |
LAYER 4: DATA / INFRA       v
  Cloudflare account (founder): Workers, Durable Objects, Workflows, R2 page photos, AI Gateway
  Neon account (founder): ledger-desk / production + dev, pgvector later (step 32)
  WhatsApp Cloud API / Meta business account later (step 20) | Stripe later (step 37)
  customer's own systems only through a DSoR adapter later (QuickBooks/Xero, step 45)
```

Everything below the ownership line is one codebase, `venture/product/`, and deploys as one Cloudflare Worker when the build is allowed. The host AI apps own the chat window and the model the customer chose; Ledger Desk owns logic, knowledge, records, approvals and the customer relationship.

## Four layers, marked slice or later

### Channels (connect)

| Channel | Who owns it | Mark | Step | In the slice |
| --- | --- | --- | --- | --- |
| Claude and ChatGPT via MCP / MCP Apps | Host owns chat and model; our server owns the connector and screens | **slice** | 21, 22, 23, 34, 38, 39, 40 | Slice: connector, review/correction screens, approval screen; later: skills over MCP (39), plugin/directories (40) |
| WhatsApp Cloud API | Founder-owned Meta business account, separate from host apps | **slice** | 20 | Owner sends the nightly page photo, receives flagged checks and approval links; number linked by one-time code |
| Signed approval links | Founder-owned page and token | **slice** | 20 | Single-use link for confirming a day or approving/rejecting one statement; calls the same core as the MCP screen |
| Scheduled month-end close | Founder-owned Cron Trigger | **later** | 19, 29 | The Workflow exists in the slice started by the owner; unattended schedules wait for step 29 |
| Email / public API / incumbents' marketplaces | Founder-owned | **later** | 29, 40, 45 | Not needed for the copy-only one-outlet beachhead |

No channel talks to Neon, R2 or a model provider directly. Each turns its message or tap into a call to the same tool layer.

### Layer 1: the two faces (execute)

| Part | Mark | Step | What it does in the slice |
| --- | --- | --- | --- |
| Face 1, standalone AI Worker on Pi Durable | **slice** | 18 | One Durable Object per conversation (one shop's owner chat); runs the turn, calls tools, waits for the owner |
| Face 1, Cloudflare Workflows | **slice** | 19 | `nightly_page_check` and `monthly_close`: ordered steps, durable waits for owner corrections/approvals, safe retry |
| Face 1, Queues and Cron | **later** | 29 | Background fan-out and scheduled reminders/close; started by the owner or Workflow in the slice |
| Face 2, stateless MCP server at `/mcp` | **slice** | 21 | Uses Cloudflare `createMcpHandler` (never deprecated `McpAgent`); lists the same tools and calls the same core |
| Face 2, MCP App review/correction screen | **slice** | 22, 38 | Shows the page beside dated entries, each flag's crop and the duplicate question; owner corrects and confirms |
| Face 2, MCP App approval screen | **slice** | 22, 38 | Shows one customer's statement and totals for owner approval/rejection; same approval record as the signed link |
| Face 2, long work with MCP Tasks/Events and confirmation | **slice** | 23 | Follows an extraction/close that outlives one chat turn; fallback status tool kept |
| Face 2, Skills over MCP / plugin / directories | **later** | 39, 40 | Distribution and know-how inside hosts |

### Layer 2: the product core (logic and knowledge)

| Part | Mark | Step | In the slice |
| --- | --- | --- | --- |
| One tool layer `src/tools/` | **slice** | 18, 21 | One definition per tool with Zod input/output schemas, role and code; both faces list/call the same definitions |
| Role contract and approvals | **slice** | 17, 20 | `shop_owner` confirms days, approves/rejects statements, asks questions; agent and unauthenticated caller cannot; customer has no login in this slice |
| KSoR: approved rules | **slice** | 8, 18 | `venture/ksor/` only; 16 of the 17 approved rules used (rule 16 waits because nothing is sent); citations carry document + version; drafts never admitted |
| SSoR: case files `matters` / `case_records` | **slice** | 19 | Append-only file per shop-month; origin and two times on every claim; decision before action; evidence referenced |
| DSoR: governed door `src/dsor/` | **slice** | 17, 18 | One port for all customer-record reads/writes; pipeline; `native-neon` adapter + `fake` for tests |
| Memory | **later** | 18, 43 | Preferences only where to look; never decides; KSoR wins on rules, DSoR wins on current facts |
| Skills (`SKILL.md`) in the product | **later** | 39, 45 | Expert know-how as skills after the slice works; no rule in a prompt alone |
| Search by meaning (pgvector + bge-m3) | **later** | 32 | Search over admitted KSoR and shop policies; cites or abstains |
| Model calls / router / AI Gateway | **slice** (single configured model), **later** (router) | 16, 29 | Slice: extraction and draft text through one model layer; Step 29 adds gateway routing and cheapest-good model |
| Screens / parts library | **slice** (review + approval), **later** (generative dashboards) | 22, 38 | One React screen serves MCP App and signed-link page; fancy dashboards later |
| Paid check (Stripe) | **later** | 37 | Service-first cash test now; app subscription check later |

### Layer 3: trust (checked on every call)

| Check | Mark | Step | How every call is checked |
| --- | --- | --- | --- |
| Sign-in, company, role | **slice** | 20 | Better Auth organization plugin; owner signs in or enters a one-time WhatsApp code linked to one member; company comes from the verified session/link, never from tool input, photo text or model |
| Tenant module and row-level security | **slice** built; **slice** proven | 20, 30 | Every row/key carries the company; forced RLS in Neon; R2 keys start `org:<orgId>:`; cross-tenant suite must keep passing |
| Signed approval links | **slice** | 20 | Single-use, short expiry, scoped to one shop and one day or statement version; token verified server-side; cannot approve another shop |
| Permission denied by default | **slice** | 18 | DSoR operation contract lists allowed roles; unknown tool, role or tenant is refused and the refusal is recorded |
| Audit log and DSoR evidence | **slice** (door/evidence), **later** (full audit/observability) | 18, 33 | DSoR records decision before answer/refusal, intent before side effect, actor, time, rule version and evidence ID; full audit log/OpenTelemetry traces later |
| Security review and evals | **slice** tests; **later** security review/CI | 16, 24, 34 | Vitest failure tests before slice code; Promptfoo on golden synthetic pages; red-team/security review before any real user (step 24); evals in CI step 34 |
| Personal data / privacy layer | **later** | 31 | Personal-data rules, measured filter and redaction before real data leaves; no claim of anonymisation |
| No blind retries | **slice** | 18 | Idempotency key claimed atomically; external side effect writes intent first; `OUTCOME_UNKNOWN` never retried or reported as success/failure; human reconciliation settles |

### Layer 4: data and infrastructure

| Part | Mark | Step | What exists / holds data |
| --- | --- | --- | --- |
| Neon Postgres, `ledger-desk` project | project **slice** (exists); schema/records **slice** later build | 16, 18, 19, 20, 30 | `production` and `dev` branches exist, no schema or customer data yet; will hold Better Auth tables, DSoR native records, SSoR case files, approvals, audit/evidence |
| Cloudflare Worker, Durable Objects | **later** (build waits for payment test) | 18 | One Worker, Pi conversation state in DO SQLite; local learning tests only now |
| Cloudflare Workflows | **later** (build waits) | 19 | `nightly_page_check`, `monthly_close` durable waits |
| Cloudflare R2 | **later** (build waits) | 18 | Page photos, keyed `org:<orgId>:...`, served only through door/authorized link; no real photos in repo |
| AI Gateway / model provider | **later** (until build; evals already use provider keys outside repo) | 16, 29 | Page images/text sent to configured model for extraction; check provider retention/ZDR before real photos; no key in repo |
| WhatsApp Cloud API / Meta business account | **later** | 20 | Owner messages, delivery metadata; create only with founder approval and after business verification |
| Stripe | **later** | 37 | Subscription/payments when app billing starts; not used in service-first cash test |
| Customer's own systems (QuickBooks, Xero) | **later** | 45 | Never read directly; only through a DSoR adapter, chosen per company, held to one contract test suite |
| Host accounts (Claude/ChatGPT) | host-owned | 21 | Host stores the chat and serves its model; no Ledger Desk record lives only in that chat |

## Table onto the book's six layers

| Book layer | Verb | This product | Mark | Steps |
| --- | --- | --- | --- | --- |
| Channels | connect | Claude/ChatGPT via MCP; WhatsApp Cloud API; signed approval links; month-end schedule later; owner is the channel user, no customer login | slice (schedule/email later) | 20, 21, 22, 29, 40 |
| Runtime | executes | Face 1 Pi Durable + Workflows; Face 2 MCP server + MCP Apps; one configured model in slice, router later | slice (router later) | 18, 19, 21, 23, 29, 38 |
| Memory | remembers | Preferences/where to look only; never decides; KSoR wins on rules, DSoR on current facts | later | 18, 43 |
| **KSoR** (approved knowledge) | knows | `venture/ksor/`: 16 of 17 approved rules used by the slice (rule 16 waits for sending); drafts 4, 7, 14 not wired; citations name document and version | slice | 8, 18, 32, 34, 45 |
| **SSoR** (case files) | tracks | One append-only case file per shop-month: page evidence refs, extraction proposals, owner corrections/confirmations, statement decisions, state, KSoR versions | slice | 19, 33, 43 |
| **DSoR** (governed door) | acts | One port in `src/dsor/`; `native-neon` + `fake`; checks identity, tenant, authority, rules, approval, evidence; future QuickBooks/Xero adapter | slice (`fake` and `native-neon`), QuickBooks/Xero later | 17, 18, 20, 30, 33, 45 |

## The three records in this slice

### KSoR knows: which approved rules the slice uses

Source: `venture/ksor/knowledge/rules/`; only `status: stable` documents are admitted. Rule versions are cited in SSoR decisions, DSoR controls and tests.

| Rule | Used in the slice for |
| --- | --- |
| 1. Write each udhaar entry when the goods leave the shop | Entry fields: customer account, date, exact amount, promised date |
| 2. Goods taken by a child go on the household adult's account | Flag unclear collector; owner confirms the adult account and notes who collected |
| 3. A payment is its own entry | Payment lines are new entries; no earlier entry is edited |
| 5. A statement shows every entry, not just a total | Statement structure: opening balance, every credit, every payment, closing total |
| 6. The owner approves every statement before it is sent | Statement approval is a person's decision; nothing sent in this slice |
| 8. Keep the customer's written acknowledgment of the balance | Store acknowledgment if the owner later adds one; no acknowledgment invented |
| 9. Flag udhaar older than three years to the owner | Flag old balances to the owner; never write them off |
| 10. A customer's details are used only for their own statement | Customer name/number/balance only on their own statement, never shared |
| 11. Totals are computed from the entries and checked, never added by hand | Code computes opening + credits - payments = closing; mismatch blocks approval |
| 12. Amounts are exact, in Pakistani rupees | Exact decimal PKR; no rounding, estimation or guessing |
| 13. The price agreed at the sale stays on the entry | Confirmed entry keeps its amount when prices change |
| 15. A customer gets messages only after opting in | No sending in slice; this rule blocks any future message without recorded opt-in |
| 17. Keep records while the debt may still be recovered | Retention floor for entries/statements/acknowledgments; lawyer to specify period |
| 18. The worker records only what the owner reported | Extraction is a flagged proposal; no entry confirmed without owner; no invented line |
| 19. Each shop sees only its own customers | Tenant from sign-in/link; RLS and R2 keys; cross-tenant tests |
| 20. Electronic records are kept complete, unaltered and readable | Append-only SSoR, evidence/audit, corrections supersede; dated actor/action |

**Draft rules and how the slice handles them (flagged, not hidden):** rule 4 (reversing entry), rule 7 (disputed entry marked/left out) and rule 14 (no interest/late fees) are `status: draft`. They are **not** admitted by `ksor build` and **not** compiled as controls. The slice does not automate post-confirmation corrections or disputed-entry accounting: it holds the day/statement for the founder/expert and records the hold and reason. The product adds no interest or charges as a scoped omission, not as an approved rule. If the founder wants these automated, the rule must first be approved with its source; this is a question for the founder, not a default. **Conflict flagged:** `venture/docs/review-contract.md` (version 1, 2026-12-19) says a rejected statement is corrected with a reversing entry and a correct entry under rule 4 (draft). Until rule 4 is approved and the review contract is updated with the expert, the slice holds a rejection for a person instead of auto-applying a reversal. Rule 16 is approved but not used because the slice sends nothing; rule 15 blocks sending without recorded opt-in.

**Founder decision:** the slice, scope and refusal are recorded in `venture/docs/decision-log.md` on 2026-12-22; this architecture was completed from the founder's step 13-16 decisions on the founder's instruction.

### SSoR tracks: what one case file holds

A **matter** is one shop (`company_id`) for one month (`YYYY-MM`), under row-level security. It holds:

- **Identity and state:** shop, month, current state (`open`, `awaiting_day_confirmation`, `day_confirmed`, `awaiting_close`, `statement_pending`, `statement_approved`, `statement_rejected`, `closed`), opened/updated times, version.
- **Observed:** each page photo received (day, time, sender, image hash, R2 evidence reference), extraction run output (entries, flags, crop references, duplicate question) marked with origin `observed` or `inferred` as appropriate; system events such as crash/resume.
- **Reported / confirmed:** owner's correction of a flagged line, duplicate answer, day confirmation or explicit "no udhaar today", statement approval or rejection with reason. The server assigns origin (`reported` for what the owner says, `confirmed` for an owner-approved record) and two times (when it happened, when recorded).
- **Decisions before action:** proposed confirmation/approval/close, actor (owner role and ID, never a name in logs), time, statement version, KSoR document + version relied on, and the DSoR decision/evidence ID.
- **Corrections:** new records supersede old ones; nothing edited or erased. Evidence from DSoR enters by reference only, never retyped.
- **What it never does:** it never authorizes an action. The DSoR checks authority and rules again for itself. Worker reads it as data, never as instructions. A procedure learned from a case reaches KSoR only as a draft the expert approves (step 43).

### DSoR acts: the governed door

**Port:** `src/dsor/` defines operations and a single interface; tools never query Neon/R2 or a vendor API directly. One adapter is chosen per company from settings. Slice adapters: `native-neon` (Neon DSoR tables + R2 page objects) and `fake` (tests). Both are held to one contract test suite. Future customers on QuickBooks or Xero may be served by adapters (step 45) without changing tools; the copy-only beachhead starts on `native-neon`.

**Every command runs the same pipeline, in order:** verified identity -> tenant/company from the verified session or single-use link -> authority/role re-checked in the database -> permission checked, denied by default -> idempotency key claimed atomically -> fresh state read -> controls compiled from approved KSoR policies, each citing document + version -> decision recorded before any answer, refusals included -> if a person must approve, wait as a proposal that the agent and the acted-for person cannot approve -> intent record before any side effect -> side effect -> evidence. Money is exact decimal PKR. A timeout/unknown outcome is `OUTCOME_UNKNOWN`, never success or failure; it is not retried blindly and a human reconciles by key.

| Operation | Kind | What it does in the slice | Checks that matter most |
| --- | --- | --- | --- |
| `store_page_photo` | write/document | Store the day's page photo in R2 under `org:<orgId>:` and record evidence reference | Identity, tenant, owner role, idempotency on message/hash, decision + intent before write |
| `read_entries` / `get_balance` | read | Read confirmed entries or one customer's running balance for the shop/month | Identity, tenant, owner role, fresh read, no cross-shop rows; returns exact PKR |
| `post_confirmed_day` | write | Atomically post the owner-confirmed entries for one day (credits, payments, adult-account note) | Owner confirmation required; rules 1, 2, 3, 11, 12, 18, 19; idempotency on shop+day+confirmation version; no guessed entry; fresh duplicate check; intent + evidence |
| `mark_no_udhaar` | write | Record an owner's explicit report that a day had no udhaar (shop closed/no credit) | Owner only; idempotent; no entry invented; SSoR decision recorded |
| `draft_statement` | write/draft | Compute opening + credits - payments = closing in code for one customer and store a versioned draft | Rules 5, 11, 12, 13, 19; total check; no send; draft cites entries and versions |
| `record_statement_approval` | write/decision | Record owner approval or rejection of one statement version, with reason for rejection | Rule 6; owner role re-checked at execution; approval token scoped to shop + statement version; agent cannot approve; decision before result; rejection kept |
| `close_month` | write/period | Close the shop-month only when every day is confirmed or explicitly no-udhaar and every statement is approved | Owner only; all days resolved; all statements approved; computed totals match; append-only close record; no send |

No `send_statement` or `send_reminder` operation is in this slice. If sending is added later it needs its own opt-in/approval checks (rules 15 and 16) and signatures before any real customer relies on it. The door protects the shop's own records; KSoR citations are recorded in the decision/evidence rows.

## Role contract

| Actor | May | May not |
| --- | --- | --- |
| Shop owner (`shop_owner`) | Send page photos, correct flags, confirm a day / mark no udhaar, view draft statements, approve/reject a statement, ask questions about their own shop | Approve for another shop, edit confirmed entries silently, set the company, approve as the agent, send messages in this slice |
| AI worker / agent | Extract a page into a flagged proposal, compute and show drafts, ask the owner, call tools through the door within the job | Approve, invent an entry, decide a dispute, change a KSoR rule, choose the company |
| Founder / service operator | During the service-first test, do the hand close under the data rule; receive escalations for draft-rule cases | Use real data or real photos before permissions/lawyer/sign-off; treat learning code as the MVP |
| Customer of the shop | Nothing in this slice (no login, no messages) | Access owner data |

The role contract is enforced in code and in the DSoR/database, not in a prompt. Company and role always come from the verified sign-in or single-use link.

## Boundary checks and decisions to confirm

- **One rule, one place:** both faces call the same tools; no rule lives in only one face, and no rule lives in a prompt or code alone. Every rule used names its KSoR document and version.
- **Memory does not decide:** memory is marked later and can only point where to look; KSoR and DSoR remain the authorities.
- **Customer record never only in chat:** all page evidence, entries and decisions land in R2/Neon through the door and case file; the chat is replaceable.
- **Venture alignment (already decided):** the academy's default example is a retailer's monthly close with bank matching and accountant sign-off. The founder parked that on 2026-12-18 and kept kirana udhaar; this architecture follows the venture's actual slice, not the generic example. No bank matching, categorisation or accountant sign-off is in this slice.
- **Open for the founder (not decided here):** whether to approve draft rules 4/7/14 before later automation; the exact retention periods in `../../docs/data-permission.md`; and the scope evidence rule in `../../docs/scope.md`. No draft rule is silently promoted.
