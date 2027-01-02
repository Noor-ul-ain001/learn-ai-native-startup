Done when: every store is listed with what keeps shops apart; a test attacks each one from another shop, in CI; one shop or one month can be deleted with proof; I chose how long each kind of data is kept; and my decisions, grades, practice score and reflection are here and the work is tagged `step-30-done`.

# Step 30 notes: Tenant Walls and Deletion

**Written by my co-founder on 2026-12-23. I tagged it on 2027-01-01.** I accepted its grades and decided to tag it; I haven't said that I reviewed every line. Run on a local Postgres with made-up shops. Nothing was deleted from Neon.

## What was built

- `docs/stores.md` and `docs/deletion.md`.
- `test/cross-tenant/`: in every table, shop A tries to read, change, delete and add shop B's rows. A new table that isn't on the deletion list fails the tests.
- A page that orders the worker to act on another shop. The words arrive as data, and nothing of the other shop changes or shows.
- `scripts/delete-company.ts` and `scripts/delete-conversation.ts`.

## A design choice to check

History is append-only, and a person may ask to be deleted. So an erasure blanks the words and keeps the order, times and IDs. The database allows only that one change, only to its owner, never to the app.

## Added on 2027-01-01: when a shop leaves

- **My decision:** the owner gets a copy, and 90 days later the data is deleted. Before this, `delete-company.ts` deleted at once, although the pilot terms promise a copy.
- Built by my co-founder: `scripts/copy-company.ts`, and a deletion that refuses with no copy, before 90 days, or when the books changed after the copy.
- `test/cross-tenant/leaving.test.ts`, 7 tests. The four refusals failed before the rule was in the code.
- Not run on Neon: the new table `departures` needs the migration first. The lawyer should read the 90 days with the rest.

## Known gaps

- Conversations in the `LedgerWorker` Durable Object have no deletion path. Only made-up shops use it.
- When photos move to R2, the scripts must delete there too.

## Tried on the Neon dev branch (2026-12-23)

Two synthetic made-up shops were inserted into the Neon dev database that day, then deleted with `scripts/delete-company.ts <company> owner --yes`:

- The first (an organisation, owner, membership, session, account, customer and one entry): erasure `86e6d32b-fd3d-4313-a9d9-a797a79eea13` — 1 each of accounts, entries, memberships, session, account, member, organization, user removed; "Checked afterwards: nothing left in the database that should have gone."
- The second (with a matter, a case record carrying data and evidence, an audit row with a detail and evidence, a usage row, an event and a proposal): erasure `dc84eb31-9ca7-4bb7-a210-b80e3171b857` — all of those removed or erased. Verified afterwards: the matter stayed, the case record's summary is `[erased]` with `data` and `evidence` null and only the source kind left, the audit body is `{"what":"delete-test","erased":true}`, and the erasure row is recorded.
- The existing made-up shop Test Shop A was not touched. Both synthetic shops are gone from `organization`; only Test Shop A remains.

## Gilsdorf grades (proposed by my co-founder, accepted by me on 2027-01-01)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 7.5/10 | Every company table is attacked from another shop, in CI, and a new table that isn't on the deletion list fails. Deletion was tried on Neon with two made-up shops. Chat worker conversations have no deletion path. |
| Safety | 8/10 | Row-level security is forced, each shop's own credentials are tested, and the page that gives orders about another shop fails. |
| Clarity | 7/10 | `deletion.md` says what it can't reach. My periods are in the table, but no lawyer has read it. |

## What I would do differently

Proposed by my co-founder; I agreed on 2027-01-01: write the rule first (a copy for the owner, then 90 days) and only then have the deletion built. The first version deleted at once, with no copy.

## Practice

Practice: 11 of 11 (no misses)

Done on the academy's practice page on 2027-01-01. The score is my own report; my co-founder has not seen the letters.

## Reflection

Drafted by my co-founder at my request, from what happened in this step; I read it and agreed with it on 2027-01-01.

- **What I learned:** one test that attacks every table from another shop is worth more than a promise that shops are kept apart, and a new table has to be on the list or the tests fail.
- **What was hard:** history must never change, but a person may ask to be deleted. The way through was to blank the words and keep the order, times and IDs.
- **What I will learn next:** what the law where my shops are says about how long records may be kept, before the lawyer reads my periods.

## What only I can do

- Have a lawyer read the retention table. My periods are in it since 2027-01-01.
- Commit, tag `step-30-done`, push.
