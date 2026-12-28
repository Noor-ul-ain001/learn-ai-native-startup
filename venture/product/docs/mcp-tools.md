# MCP tools for Ledger Desk (step 21)

**Status: reviewed and accepted as written by me on 2026-12-24.** My co-founder drafted it at my request on 2026-12-22 ("tum hi bhar do mcp-tools.md"), and the server was built from it in one go (decision log, 2026-12-23); I reviewed it and accepted it as recorded on 2026-12-24 (decision log). The model reads these words to choose a tool, so they are product copy. Step 21 asks the founder to write them; I asked my co-founder to draft them instead, and this is recorded in the decision log. `confirm_day`'s input was simplified after the eval's run 4 (2026-12-23): a correction gives the line and only what changed.

Rules that are fixed (academy rails, not my choice):
- No tool takes a company ID or a user ID: the sign-in decides the company and the role.
- Tools come from the shared tool layer in `src/tools/`: one definition for the worker and the connector.
- A tool that changes or deletes something says so in its hints; approvals happen only by signed link or screen, never by the model.

Roles follow the one table in `src/roles.ts` (step 20): **viewer** reads; **reviewer** reads and approves by signed link; **owner** also sends pages, confirms days, drafts, asks for approvals and closes.

## Tools

### `submit_page_photo`

- **On the connector?** Yes. This is how a shop's day starts, so it must be reachable from Claude and ChatGPT too.
- **Use it when:** the owner sends or attaches a photo of one day's handwritten udhaar page and names the day (or says "today", "kal ka").
- **Don't use it when:** the owner only types entries without a photo (ask for the photo or use `confirm_day` after a check exists); or they send a receipt or any other document (not in this slice).
- **Inputs:** `day` (YYYY-MM-DD, required); `photo` with `sha256`, `contentType` (jpeg, png or webp) and `base64`. Where the AI app can't pass the file itself, the tool returns a signed upload link instead (an upload screen comes in step 22).
- **Output:** `status` (`check_ready`, `duplicate_photo`, `which_photo`, `extraction_failed`), the day, the photo reference, and the counts of entries, flags and repeated-line questions. Text summary: "Page for 3 Dec read: 12 entries, 2 flags to check."
- **Errors, and what to do next:** `DAY_ALREADY_CONFIRMED` (the day is closed; tell the owner, changes need a hold); `extraction_failed` (the photo is kept; ask for a clearer photo or for the lines read out). Nothing is recorded until the day is confirmed.
- **Hints:** read-only no · destructive no · idempotent yes (the same photo twice is one page)
- **Who may call it (role):** owner

### `get_day_check`

- **On the connector?** Yes.
- **Use it when:** someone asks what was read from a day's page, which lines are unsure, or whether a day is done.
- **Don't use it when:** they ask about the whole month (`get_month_summary`) or a customer's balance (`ask_books`).
- **Inputs:** `day` (YYYY-MM-DD, required).
- **Output:** the day's status (pending, confirmed, no udhaar, missing), the entries read, each flag with its line, and repeated-line questions.
- **Errors, and what to do next:** no page yet for that day: say so and ask whether to send one.
- **Hints:** read-only yes · destructive no · idempotent yes
- **Who may call it (role):** owner, reviewer, viewer

### `confirm_day`

- **On the connector?** Yes.
- **Use it when:** the owner has answered every flag and repeated-line question for a day and says the day is right.
- **Don't use it when:** any flag is still unanswered (ask the owner first, never guess); or the day had no udhaar (`mark_no_udhaar`).
- **Inputs:** `day` (required); `corrections`, one per line the owner changed, giving only what changed: `line` and any of `label`, `account`, `amount` (whole rupees as a decimal string, e.g. `"450"`), `direction` (`credit` or `payment`), `collectedBy`; the rest is kept from the page check. `duplicateAnswers`: pairs of line numbers and `keep_both` or `remove_second`.
- **Output:** the day, how many entries were proposed, and the signed-link approval status. The day is recorded only after the owner approves by the link.
- **Errors, and what to do next:** `NEEDS_ANSWERS` (lists the open lines: ask the owner about each); `INVALID_CORRECTION` (no such line, or not a credit or payment: interest and charges are never recorded); `NO_ENTRIES` (every line removed: use `mark_no_udhaar`); `DAY_ALREADY_CONFIRMED`; `NO_CHECK_TO_CONFIRM` (send the page first).
- **Hints:** read-only no · destructive no · idempotent yes
- **Who may call it (role):** owner

### `mark_no_udhaar`

- **On the connector?** Yes.
- **Use it when:** the owner says plainly that the shop gave no udhaar on a day.
- **Don't use it when:** a photo is simply missing or late: a missing page is never read as "no udhaar".
- **Inputs:** `day` (required).
- **Output:** the day and the link status; the owner confirms by signed link.
- **Errors, and what to do next:** `DAY_ALREADY_CONFIRMED`.
- **Hints:** read-only no · destructive no · idempotent yes
- **Who may call it (role):** owner

### `get_month_summary`

- **On the connector?** Yes.
- **Use it when:** someone asks how the month is going, which days are done or missing, or whether the month can be closed.
- **Don't use it when:** they ask for a number from the books, like one customer's balance or the month's total (`ask_books`).
- **Inputs:** `month` (YYYY-MM, required).
- **Output:** each day's status, the count of entries, and the unresolved days. An unresolved day is never treated as empty.
- **Errors, and what to do next:** `NOT_AVAILABLE` (the books can't be reached: try again later).
- **Hints:** read-only yes · destructive no · idempotent yes
- **Who may call it (role):** owner, reviewer, viewer

### `draft_statements`

- **On the connector?** Yes.
- **Use it when:** every day of the month is resolved and the owner asks for the customers' statements.
- **Don't use it when:** days are still unresolved (show them with `get_month_summary`); or the owner wants to send statements to customers (nothing is ever sent in this slice).
- **Inputs:** `month` (required).
- **Output:** one draft statement per customer account, with opening, credits, payments and closing computed in code.
- **Errors, and what to do next:** `DAYS_UNRESOLVED` (lists the days: resolve them first).
- **Hints:** read-only no · destructive no · idempotent no (each run makes a new version)
- **Who may call it (role):** owner

### `request_approval`

- **On the connector?** Yes.
- **Use it when:** a statement is drafted and the owner should approve or reject it.
- **Don't use it when:** the user says "approve" in the chat: the model never approves; this only sends the signed link.
- **Inputs:** `statementId` (required), `version` (required).
- **Output:** the totals checked again, and the link status (sent, waiting, approved, rejected, expired).
- **Errors, and what to do next:** totals no longer match the entries: draft again.
- **Hints:** read-only no · destructive no · idempotent yes
- **Who may call it (role):** owner (the approval itself, by the signed link: owner or reviewer)

### `close_month`

- **On the connector?** Yes.
- **Use it when:** every day is resolved and every customer's latest statement is approved, and the owner asks to close the month.
- **Don't use it when:** anything is still open: show what's open with `get_month_summary`.
- **Inputs:** `month` (required).
- **Output:** the month, `closed`, the final totals per customer, and whether it was already closed.
- **Errors, and what to do next:** `DAYS_UNRESOLVED`, a statement not approved: name what is missing.
- **Hints:** read-only no · **destructive yes** (a closed month can't be reopened in this slice, so the app should ask before calling it) · idempotent yes (closing twice changes nothing)
- **Who may call it (role):** owner

### `ask_books`

- **On the connector?** Yes.
- **Use it when:** someone asks for a number from the books for one month: one customer's balance, the month's totals, or the unresolved days.
- **Don't use it when:** the question is anything else (profit, advice, other shops, predictions): say Ledger Desk can't answer it, and never estimate.
- **Inputs:** `month` (required); `query`, one of `customer_balance` (with the customer's `account`), `month_totals` or `unresolved_days`.
- **Output:** the answer computed in code, the entries it used, and the time it is true as of; it says when the month is not closed yet.
- **Errors, and what to do next:** `NOT_AVAILABLE`; an unknown account: ask which customer.
- **Hints:** read-only yes · destructive no · idempotent yes
- **Who may call it (role):** owner, reviewer, viewer

## New tools (if any)

None in step 21. The step's list (`record_expense`, `get_close_status` and others) is for the default bookkeeping venture; the kirana udhaar slice covers the same jobs with the tools above.

Steps 22 and 23 added these (co-founder drafts, 2026-12-23; reviewed and accepted by me on 2026-12-24 as part of this file):

| Tool | Use it when | Who may call it | Hints |
| --- | --- | --- | --- |
| `review_open_questions` | The owner wants to check a day's page on a screen, or in text | owner, reviewer, viewer | read-only |
| `start_close` | The owner wants the whole month-end close run; it can take days and closes nothing without a person | owner | idempotent |
| `get_job_status` | Someone asks how the close is going | owner, reviewer, viewer | read-only |
| `close_month` (changed) | Everything is resolved and approved; a person now confirms on a page first | owner | destructive |

Screen only, hidden from the model but checked the same way: `save_review_draft` and `submit_review` (owner), `decide_approval` (owner, reviewer, with a signed pass the model never sees).

## Resources (data the model may read)

| Resource | What it holds | Who may read it |
| --- | --- | --- |
| `ledger://month/{month}/summary` | The month's day statuses and entry count, as `get_month_summary` returns it | owner, reviewer, viewer |
| `ledger://customers` | The shop's customer accounts (account code and the owner's label), no balances | owner, reviewer, viewer |
| `ledger://rules` | The approved KSoR rules the worker follows, with versions (rules only, no shop data) | owner, reviewer, viewer |

Every resource is scoped to the signed-in company; none takes a company ID.

## Prompt (a job the user picks from a menu)

- **Name:** "Is mahine ka close tayyar karo" (Prepare this month's close).
- **What it does, step by step:** show the month's summary; list unresolved days and ask the owner about each; when all are resolved, draft the statements; ask the owner to approve each by its signed link; when all are approved, ask before closing the month.
- **Which tools it uses:** `get_month_summary`, `get_day_check`, `draft_statements`, `request_approval`, `close_month`.
