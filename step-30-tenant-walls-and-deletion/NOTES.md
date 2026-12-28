Done when: every store is listed with what keeps shops apart; a test attacks each one from another shop, in CI; one shop or one month can be deleted with proof; I chose how long each kind of data is kept; and my decisions, grades, practice score and reflection are here and the work is tagged `step-30-done`.

# Step 30 notes: Tenant Walls and Deletion

**Written by my co-founder on 2026-12-23, waiting for my review.** Run on a local Postgres with made-up shops. Nothing was deleted from Neon.

## What was built

- `docs/stores.md` and `docs/deletion.md`.
- `test/cross-tenant/`: in every table, shop A tries to read, change, delete and add shop B's rows. A new table that isn't on the deletion list fails the tests.
- A page that orders the worker to act on another shop. The words arrive as data, and nothing of the other shop changes or shows.
- `scripts/delete-company.ts` and `scripts/delete-conversation.ts`.

## A design choice to check

History is append-only, and a person may ask to be deleted. So an erasure blanks the words and keeps the order, times and IDs. The database allows only that one change, only to its owner, never to the app.

## Known gaps

- Conversations in the `LedgerWorker` Durable Object have no deletion path. Only made-up shops use it.
- When photos move to R2, the scripts must delete there too.

## Tried on the Neon dev branch (2026-12-23)

Two synthetic made-up shops were inserted into the Neon dev database that day, then deleted with `scripts/delete-company.ts <company> owner --yes`:

- The first (an organisation, owner, membership, session, account, customer and one entry): erasure `86e6d32b-fd3d-4313-a9d9-a797a79eea13` — 1 each of accounts, entries, memberships, session, account, member, organization, user removed; "Checked afterwards: nothing left in the database that should have gone."
- The second (with a matter, a case record carrying data and evidence, an audit row with a detail and evidence, a usage row, an event and a proposal): erasure `dc84eb31-9ca7-4bb7-a210-b80e3171b857` — all of those removed or erased. Verified afterwards: the matter stayed, the case record's summary is `[erased]` with `data` and `evidence` null and only the source kind left, the audit body is `{"what":"delete-test","erased":true}`, and the erasure row is recorded.
- The existing made-up shop Test Shop A was not touched. Both synthetic shops are gone from `organization`; only Test Shop A remains.

## Practice

Mine to do.

## Reflection

Mine to write.

## What only I can do

- Fill in the retention table, after a lawyer has read it.
- Commit, tag `step-30-done`, push.
