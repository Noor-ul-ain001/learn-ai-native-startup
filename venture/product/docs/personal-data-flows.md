# Where customer text goes (step 31)

Drafted by the co-founder from the code on 2026-12-31. **The action column is the founder's and is empty on purpose.** For each flow write one of *pass, mask, mask and restore, route, refuse*, and one line on why.

| # | Flow | Where in the code | Personal data it can carry | What the destination does with it | Action (founder) | Why (founder) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Page photo to the reading model | `src/extraction.ts`, `src/platform/models.ts` | Customers' names and what they owe, in a photo. A text filter can't mask a photo | A model provider reads it. The router allows the one free model `public` (made-up) pages only, so a real page is refused today | | |
| 2 | Page photo stored | Neon `page_photos` | The same | Our database, under row-level security. Proposed retention is 90 days after the month closes; the job is off until decided | | |
| 3 | Entries, statements and case file stored | Neon books and case file | Customers' labels as written, amounts, notes | Our database; the work needs them | | |
| 4 | Tool answers to the AI app (Claude, ChatGPT) | `src/mcp/server.ts`, `src/tools/` | Customers' labels, balances, statement text | Leaves for the owner's own AI app, under the owner's agreement with that company | | |
| 5 | A document's text into the search index | `src/search/index.ts` `add` | Names, phones, emails, account numbers | Stored in Neon, then sent to the embedding model | | |
| 6 | A search question | `src/search/index.ts` `find` | A name or number the person typed | Sent to the embedding model | | |
| 7 | WhatsApp message coming in | `src/customer-door.ts` | Sender's number, message text, photo | Meta carries it. We keep a hash of the number. Written messages get a fixed reply outside tests | | |
| 8 | WhatsApp reply going out | `src/customer-door.ts` `send` | The member's number, our reply | Meta delivers it | | |
| 9 | Chat turn to the standalone worker's model | `src/worker/ledger-worker.ts` | Anything the person types | Recorded answers only today; no live model. The turn is stored in the Durable Object, which has no deletion path yet | | |
| 10 | Feedback text | `src/platform/feedback.ts` | Free text, so a name or number can be in it | Stored in Neon **as typed: no filter is wired here** | | |
| 11 | Worker logs | `console.log` and `console.error` in `src/` | Shop ID, tool name, event, error class; `weekly_brief` logs its text | Cloudflare keeps them for its own period | | |
| 12 | Notices and webhooks | `src/platform/webhooks.ts`, `mcp_events` | IDs and months by design | Leaves for the address the shop set | | |
| 13 | AI Gateway logs | `AI_GATEWAY_URL` (empty, so off) | Whole requests and answers, if turned on | Cloudflare stores them unless payload logging is off | | |
| 14 | Eval sets and recorded answers | `evals/`, `test/` | Made-up people only | In Git, so public if the fork is | | |
| 15 | Placeholder mapping | Neon `privacy_placeholders` | The real values that were masked: personal data itself | Our database, deleted after 24 hours (a co-founder default) | | |

**Placeholder retention (founder):** _not chosen yet._

## What the code does today

These are co-founder defaults from 2026-12-23, not the founder's choices. `FLOWS` in `src/privacy/index.ts` changes when the table above is filled.

| Name in the code | Default | Wired into the product? |
| --- | --- | --- |
| `search_index`, `search_question` | mask, 0.5 | Yes (flows 5 and 6) |
| `chat_turn` | mask and restore, 0.5 | No, only in tests (flow 9 has no live model) |
| `support`, `experience` | mask, 0.5 | No, only in tests |
| `public_report` | refuse, 0.3 | No, only in tests |

When the filter can't answer, every one of them refuses: nothing is sent or stored.
