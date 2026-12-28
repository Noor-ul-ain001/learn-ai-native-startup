# Deleting data (step 30)

## Two scripts

| Script | Deletes | Keeps |
| --- | --- | --- |
| `scripts/delete-company.ts <shop> <owner\|law>` | All rows of the shop, its keys, links and people (unless they also work for another shop) | The order, times and IDs of its history, with the words erased |
| `scripts/delete-conversation.ts <shop> <yyyy-mm> <who>` | One **closed** month's photos, readings and proposals | The confirmed entries, statements and totals |

Both only say what they would do until they are run with `--yes`. Each checks afterwards and writes one row to `erasures`: what went, how many rows, when, and at whose request (a role, never a name).

They were run on a local Postgres with made-up shops, and tried on the Neon dev branch on 2026-12-23 with two synthetic made-up shops created and deleted that day (nothing of the existing made-up shop was touched).

## What they can't reach

Printed on every run: drafts in Durable Objects (14 days), Neon's restore history, Workflow run records, logs, what people already have in Claude, ChatGPT or WhatsApp, and what a model provider kept.

So "deleted" to a customer means: gone from our database now, and from backups when the history window ends.

## Retention: my decisions

Proposals from `../../docs/data-permission.md`. A lawyer reads them first: rule 17 says to keep records while a debt can still be recovered.

| Data | Proposal | My decision |
| --- | --- | --- |
| Page photos and readings | Until the month is closed, plus 90 days | |
| Entries and statements | While the shop is a customer, then as the law asks | |
| Feedback | 12 months | |
| Usage | 24 months | |
| Neon's restore history | The free plan's window | |
