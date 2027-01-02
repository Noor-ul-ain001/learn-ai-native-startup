# Deleting data (step 30)

## When a shop leaves

Decided on 2027-01-01: the shop gets a copy, and its data is deleted 90 days later.

1. `scripts/copy-company.ts <shop> <folder>` writes the entries, statements, opening balances and months as CSV, and the page photos. It refuses a folder inside this repo.
2. I give the owner the files, then run it again with `--given`. The 90 days start then. I delete my folder.
3. After 90 days I run `scripts/delete-company.ts <shop> owner --yes`. Nothing runs it by itself.

It refuses with no copy given, before the 90 days are over, or when the books changed after the copy. `--stays` cancels it. A legal order (`law`) doesn't wait.

The copy leaves out feedback, documents, the case file's words and usage. The shop can still sign in during the 90 days.

## Two deletion scripts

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
| Page photos and readings | Until the month is closed, plus 90 days | 90 days (2027-01-01) |
| Entries and statements | While the shop is a customer, then as the law asks | 6 years while the shop is a customer; 90 days after the copy when it leaves (both 2027-01-01). Nothing removes entries older than 6 years yet |
| Feedback | 12 months | 12 months (2027-01-01) |
| Usage | 24 months | 24 months (2027-01-01) |
| Neon's restore history | The free plan's window, 6 hours (read 2027-01-02) | |
