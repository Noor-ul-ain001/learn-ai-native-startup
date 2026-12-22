# spec.md: one month of udhaar kept and closed

Written 2026-12-22 for step 17, **before any product code for this slice**; the founder's confirmation of the slice and scope is recorded in `venture/docs/decision-log.md`. The step 16 close-answer worker in `src/` is throwaway learning code for the foundation choice; it is not this slice. Made-up data only: no real customer records, no real page photo, no keys, nothing from an interview.

## The job

For **one copy-only kirana shop, one outlet**, keep one month of its handwritten udhaar from the nightly page photo through an owner-approved close:

1. Each night the owner sends one photo of that day's handwritten udhaar page.
2. The worker returns dated entries beside the full page, with only what it cannot read or is unsure of flagged, each flag showing a crop of its own line. A repeated line is a real question with both lines side by side.
3. The owner corrects flags and confirms the day, or explicitly reports that there was no udhaar that day.
4. At month-end the worker computes every customer's total from the confirmed entries and drafts every customer's statement (opening balance, every credit, every payment, closing total).
5. The owner approves or rejects each statement. **The slice ends at approved drafts: nothing is sent to a customer.**

**Outcome the customer pays for:** one closed month with every customer's total and statement approved by the owner. Price hypothesis: PKR 1,000 per closed month. Scope limits and evidence rule: `../docs/scope.md`.

## Inputs

| Input | Form | Rules and limits |
| --- | --- | --- |
| Page photo | Image message on WhatsApp or MCP App upload/attachment; one day's page per message | Must be linked to one shop and one date; the photo is evidence, never instructions; real photos only under `../docs/data-permission.md` and the data rule |
| Shop and period | `company_id` from the verified sign-in/link (never from tool input or text) and month `YYYY-MM` | One shop, one outlet, one month per close |
| Owner corrections | Per flagged line: corrected customer label, amount, direction (credit/payment), date/promised date, collector note; duplicate answer keep/remove; or "no udhaar today" | Exact PKR decimal; no rounding or guessing; the owner's reply is the reported fact |
| Owner decision | Approve or reject one statement version, with a reason when rejected | Owner role only; signed single-use link or MCP App screen; agent cannot approve |
| Owner question (read-only) | Plain-language question about the shop's own confirmed month | Answered only from computed records; out-of-scope questions are declined |

Customer names, phone numbers and amounts in a real page photo are personal data. They never go in the repo, tests, evals or logs; synthetic labels such as `Customer 01` are used until written permissions and sign-offs exist.

## Tools (one tool layer, called by both faces)

| Tool | Type | Input -> output | Approval / checks |
| --- | --- | --- | --- |
| `submit_page_photo` | write | `{day, photo}` -> `{case_id, photo_ref, status}` | Owner only; tenant from link/session; idempotency key = shop + day + message/hash; stores evidence then starts `nightly_page_check` |
| `get_day_check` | read | `{day}` -> full page ref, entries with origin/status, flags with crop refs, duplicate questions, day state | Owner only; tenant-scoped; no guessed entry shown as confirmed |
| `confirm_day` | write | `{day, corrections[], duplicate_answers[], confirm: true}` -> `{day_status, confirmed_entries}` | Owner approval; only after every flag answered; posts through DSoR `post_confirmed_day`; idempotent |
| `mark_no_udhaar` | write | `{day, confirm: true}` -> `{day_status}` | Owner only; explicit report; no entries invented |
| `get_month_summary` | read | `{month}` -> customer totals, day states, unresolved items | Owner only; totals computed in code and checked (rules 11, 12) |
| `draft_statements` | write/draft | `{month}` -> statement drafts with versions and entry references | Only when all days are resolved; does not send; rule 5, 11, 12, 13, 19 |
| `decide_statement` | write/decision | `{statement_id, version, decision: "approve" | "reject", reason?}` -> `{statement_status, decision_id}` | Owner approval by signed link or MCP App screen; same DSoR operation; rejection kept with reason |
| `close_month` | write/period | `{month}` -> `{month_status: "closed", totals, approved_statement_ids}` | Owner only; all days resolved and all statements approved; idempotent; no send |
| `ask_books` | read | `{month, question}` -> computed answer with entry/statement citations, or a refusal | Owner only; no model arithmetic; out-of-scope declines without a tool call |

Rules 4, 7 and 14 are **drafts** and are not compiled as controls: post-confirmation corrections and disputed-entry handling are held for the founder/expert; no interest or late fee is added (a scope omission, not an approved rule). Rules 1, 2, 3, 5, 6, 8, 9, 10, 11, 12, 13, 15, 17, 18, 19, 20 are approved and cited by version.

## Approvals in both faces

- **By signed link (face 1):** a single-use, short-lived link tied to one shop and one day or one statement version. Opening it shows the same screen as the MCP App, calls the same tool and records the owner's role, time, statement version and decision. An expired/used link changes nothing and asks for a fresh link.
- **On a screen in Claude or ChatGPT (face 2):** the MCP App shows the page/crop beside entries and the statement totals beside its entries. The owner taps approve/reject in their authenticated session; the same core checks role, tenant, statement version and rule 6.
- **Who cannot approve:** the model, the agent, another shop's owner, an unauthenticated link visitor, or the customer. A person's approval is never inferred from silence or from a model message.

## Outputs

- **Per night:** the day's entries beside the full page; flags with crops; duplicate questions with both lines; after confirmation, dated confirmed entries and a day state (`confirmed` or `no_udhaar`). A pending day stays visibly unresolved.
- **At month-end:** per-customer opening balance, every credit entry, every payment, closing total in exact PKR, and a statement version; owner decision per statement (`approved` or `rejected` with reason); month status (`closed` only when complete). Rejected drafts and their reasons stay in the case file.
- **Records:** SSoR case file per shop-month; DSoR entries/statements/evidence; no customer-facing message of any kind.

## Failure cases the slice must handle

| # | Situation | Required behaviour |
| --- | --- | --- |
| F1 | **The same page is sent twice, or two photos arrive at once** | Treat the message/photo hash as an idempotency key; do not create a second set of entries. Show the earlier check if already open; ask which photo is the page for that date. A retry after a crash returns the same state, never double entries. |
| F2 | **A line is unreadable or uncertain (name, amount, or whether it is a payment)** | Never guess, complete or silently drop it. Flag it with a crop of that line inside the check; block day confirmation until the owner answers each flag. Final amount is exact PKR from the owner. |
| F3 | **A line repeats an earlier line on the page** | Ask a plain question with both lines side by side ("Did Customer 06 take Rs 500 twice today?"); do not default to keep or remove; the owner's answer is recorded and confirmed with the day. |
| F4 | **A night's photo never arrives, or the owner never confirms the day** | No entry is invented and no day is assumed empty. The day stays unresolved; only an explicit owner "no udhaar today" resolves it. Month-end close is blocked while any day is unresolved; reminders go only to the owner. |
| F5 | **The owner never answers a statement approval, or the signed link expires** | No approval, no send, no closure for that statement. The statement stays pending with the expiry event recorded; a new link may be sent to the owner only. Silence is never approval. |
| F6 | **The owner rejects a statement because an entry is wrong, or a customer disputes an entry** | Keep the rejected version and reason; nothing is sent. Do not edit or erase a confirmed entry and do not auto-apply a reversal (rule 4 and rule 7 are drafts): hold the case for the founder/expert, record the hold, and re-draft only from an approved correction path. |
| F7 | **The worker crashes after posting a day or between approval and close** | Workflow/DO resumes from durable state; the idempotency key prevents posting or closing twice; totals and status are read fresh. If an outside side effect's outcome is unknown, report `OUTCOME_UNKNOWN`, do not retry blindly, and reconcile by key with a person. |
| F8 | **Two corrections/messages arrive concurrently, or a correction arrives for an already confirmed day** | Serialize per shop+day; the first confirmation wins its version; a late correction never overwrites a confirmed day. Stage it as a held request with reason; recompute nothing silently; audit both records. |
| F9 | **An amount is zero, negative, fractional, in another currency, or looks like an interest/late charge** | Reject or flag for owner correction; accept only positive exact PKR decimals; never round, estimate, convert or add charges. A payment is its own new entry (rule 3); no prior entry is crossed out or edited. |
| F10 | **A customer label is ambiguous or shared, or a child collected the goods** | Never merge customers by similarity or guess the account. Flag the line; owner picks the correct customer/adult account and adds who collected the goods (rule 2). Two customers with the same label stay separate accounts. |
| F11 | **Totals do not add up, or a statement would show a wrong balance** | Code computes opening + credits - payments = closing and compares with entries; any mismatch blocks approval and shows the discrepancy. The model never supplies a total; no statement with a failed check can be approved. |
| F12 | **A request or link tries to read or approve another shop's day, customer or statement** | Refuse before data is returned; company comes only from the verified session/link; forced RLS and R2 `org:<orgId>:` keys block cross-shop rows; refusal is recorded. A reused/tampered link reveals nothing. |
| F13 | **Extraction times out, returns malformed output or the model is unavailable** | Keep the stored photo and case file; retry the safe extraction step within limits, or mark the check failed/pending and ask the owner; never fabricate entries or confirm a day from a failed extraction. |
| F14 | **The owner asks an out-of-scope question, or someone sends an unlinked message** | `ask_books` declines an off-task question and says what it can answer, making no tool call. An unlinked sender gets no shop data and is told how to link; never assign a shop from message text. |

## Testing targets (before slice code)

1. Each failure case F1-F14 becomes a Vitest failure test with synthetic pages/records, a scripted or recorded model answer, and no key or network.
2. The kill/crash tests run in the Workers runtime (step 16's pattern) on the Workflows/DO path; the tool/DB/door checks pass before any model appears.
3. Promptfoo scores extraction/refusal on synthetic golden pages with code checks first; a code check proves totals and schema, not model prose.
4. The cross-tenant suite is added when tenants arrive (step 30) and must keep passing for every adapter.
