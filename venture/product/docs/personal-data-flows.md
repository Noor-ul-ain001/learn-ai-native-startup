# Where customer text goes (step 31)

Drafted by the co-founder from the code on 2026-12-31. **The action column is the founder's; an empty row is not decided yet.** For each flow write one of *pass, mask, mask and restore, route, refuse*, and one line on why.

| # | Flow | Where in the code | Personal data it can carry | What the destination does with it | Action (founder) | Why (founder) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Page photo to the reading model | `src/extraction.ts`, `src/platform/models.ts` | Customers' names and what they owe, in a photo. A text filter can't mask a photo | A model provider reads it. The router allows the one free model `public` (made-up) pages only, so a real page is refused today | refuse real pages; pass made-up ones | My decision A6: no real page goes to a model until I choose one (confirmed 2027-01-01) |
| 2 | Page photo stored | Neon `page_photos` | The same | Our database, under row-level security. The job that deletes old photos is still off (`RETENTION_JOB`) | pass, kept until 90 days after the month closes | My retention decision (confirmed 2027-01-01) |
| 3 | Entries, statements and case file stored | Neon books and case file | Customers' labels as written, amounts, notes | Our database; the work needs them | pass, kept 6 years | My retention decision; the books need the names (confirmed 2027-01-01) |
| 4 | Tool answers to the AI app (Claude, ChatGPT) | `src/mcp/server.ts`, `src/tools/` | Customers' labels, balances, statement text | Leaves for the owner's own AI app, under the owner's agreement with that company | pass | The owner asked for it themselves (2027-01-01) |
| 5 | A document's text into the search index | `src/search/index.ts` `add` | Names, phones, emails, account numbers | Stored in Neon, then sent to the embedding model. The document's own name is stored as typed and not sent there | mask, rules only | The filter misses names anyway (2027-01-01). **Names and addresses pass** |
| 6 | A search question | `src/search/index.ts` `find` | A name or number the person typed | Sent to the embedding model | mask, rules only | The same as flow 5, so a question and a document match |
| 7 | WhatsApp message coming in | `src/customer-door.ts` | Sender's number, message text, photo | Meta carries it. We keep a hash of the number. Since 2027-01-01 a photo message waits in a Cloudflare queue with the number in clear, without the words written with it, until it is read or its 4 tries are used. Written messages get a fixed reply outside tests | pass; words written with a photo stay out of the queue | No reason of mine recorded (2027-01-01) |
| 8 | WhatsApp reply going out | `src/customer-door.ts` `send` | The member's number, our reply | Meta delivers it | pass | No reason of mine recorded (2027-01-01) |
| 9 | Chat turn to the standalone worker's model | `src/worker/ledger-worker.ts` | Anything the person types | Recorded answers only today; no live model. The turn is stored in the Durable Object, which has no deletion path yet | mask and restore, rules only | Amounts must not go wrong (2027-01-01). **Names reach the model** |
| 10 | Feedback text | `src/platform/feedback.ts` | Free text, so a name or number can be in it | Stored in Neon. A text with an email or a long number is sent back to be reworded; **a name is stored as typed** | pass | The filter misses names anyway (2027-01-01). Emails and long numbers are still refused |
| 11 | Worker logs | `console.log` and `console.error` in `src/` | Shop ID, tool name, event, error class; `weekly_brief` logs totals and our own income, no shop or customer | Cloudflare keeps them for its own period | pass, in this form only | No customer's data goes there. Anything new needs my decision first (2027-01-01) |
| 12 | Notices and webhooks | `src/platform/webhooks.ts`, `mcp_events` | IDs and months by design | Leaves for the address the shop set | pass, in this form only | No customer's data goes there. Anything new needs my decision first (2027-01-01) |
| 13 | AI Gateway logs | `AI_GATEWAY_URL` (the dev copy only, made-up pages; still switched off) | Calls, tokens, cost and errors. Each request says not to keep the page or the answer | Cloudflare keeps the log until it is deleted or full | pass, in this form only | No customer's data goes there. Anything new needs my decision first (2027-01-01) |
| 14 | Eval sets and recorded answers | `evals/`, `test/` | Made-up people only | In Git, so public if the fork is | pass, in this form only | No customer's data goes there. Anything new needs my decision first (2027-01-01) |
| 15 | Placeholder mapping | Neon `privacy_placeholders` | The real values that were masked: personal data itself | Our database, deleted after 24 hours | keep 24 hours | An evening talk still works in the morning (2027-01-01) |

**Placeholder retention (founder, 2027-01-01):** 24 hours, so a talk from the evening still works in the morning. After that the code never uses them. The five-minute schedule deletes them, and the deployed dev copy has no schedule yet (D15).

## What the code does today

All of these are the founder's choices of 2027-01-01, in `FLOWS` in `src/privacy/index.ts`.

| Name in the code | Action | Wired into the product? |
| --- | --- | --- |
| `search_index`, `search_question` | mask phones, emails and account numbers by rules; the filter is not asked | Yes (flows 5 and 6) |
| `chat_turn` | mask and restore phones, emails and account numbers by rules; the filter is not asked | No, only in tests (flow 9 has no live model) |
| `support`, `experience`, `public_report` | closed: nothing goes out, and the filter is not asked | No, not built yet |

**No flow asks the filter today.** Its path stays in the code and is tested, for the day a closed flow opens: when the filter can't answer, such a flow refuses.
