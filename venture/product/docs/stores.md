# Every store, and what keeps shops apart (step 30)

`test/cross-tenant/` checks each row on every push.

| Store | What it holds | What keeps shops apart | Deleted by |
| --- | --- | --- | --- |
| Neon: books, case file, events, usage, feedback, keys, webhooks, limits, worker status | Customers' labels, amounts, page photos, history | Forced row-level security, with the shop set for each transaction | The scripts |
| Neon: phone links and link codes | Hashes and IDs, no number | Found by hash, before any shop is known | The scripts |
| Neon: Better Auth | Names, emails, sessions of the shop's people | Membership, checked on each request | `delete-company.ts` |
| Durable Object `ReviewDrafts` | A half-finished review | Name `org:<shop>:user:<person>`, from the sign-in | Itself, 14 days after the last use |
| Durable Object `LedgerWorker` | One conversation, made-up shops only | One object for each conversation | **No path yet** |
| Durable Object `Coordinator` | Budget, locks, stop switch | One name for each worker, no customer data | Not needed |
| Workflow runs | Shop ID, month, steps | ID `company:<shop>:close:<month>` | Cloudflare's retention |
| R2 page photos | Photos | Key `companies/<shop>/pages/…` | **The bucket isn't in use: photos are in Neon.** When R2 is turned on, the script must delete there too |
| Queues | Event IDs and months | The shop is in the message, and the consumer checks fields | Consumed |
| Queue of WhatsApp pages to read | The sender's number, the photo's ID and whether words with it looked like an approval. Never the photo or the words | The shop is not in the message: it is looked up again from the number when the page is read | Dropped once read, or after the last of 4 tries. No dead letters |
| Logs | Shop ID, tool name, correlation ID | No contents | Cloudflare's retention |

## Each shop's own credentials

There is no outside connector yet. A shop's own credentials today are its API keys, its webhook addresses and the secrets derived for them. The tests show that a worker for shop A never uses shop B's.
