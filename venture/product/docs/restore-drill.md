# Restoring a backup (step 35)

**Done once, on 2027-01-02, on the `dev` branch with made-up shops.** At my request my co-founder ran it in my browser after I signed in; I haven't done one with my own hands yet. Production doesn't exist, so its backup has never been tried.

1. In the Neon console, open the project, then **Branches**, and make a new branch from `dev` **at a time** within the last 6 hours (older times are refused, see below). Name it `restore-drill`. The live branch isn't touched.
2. Make a file `venture/product/.dev.vars.restore` (git-ignored) with one line: `RESTORED_DATABASE_URL=` and the new branch's connection string. Never in a chat.
3. From `venture/product`, run `node --env-file=.dev.vars --env-file=.dev.vars.restore --import tsx scripts/compare-restore.ts`. It only reads. It compares the rows in `entries`, `statements`, `audit` and `usage`, and every shop's month line for line. A line that starts with `LOOK` needs a person. It can't tell if an old line changed in a month that also has newer entries.
4. Delete the branch, and the file `.dev.vars.restore`.

**Without the address:** steps 2 and 3 can be replaced by running the two queries of `compare-restore.ts` in Neon's SQL Editor, on both branches, database `neondb`, and comparing by eye. That is how the first drill was done, so the script itself hasn't run against a restored branch yet.

| Date | Point restored | Minutes from start to checked | Counts matched | Month matched | What went wrong |
| --- | --- | --- | --- | --- | --- |
| 2027-01-02 | `dev` at 08:00 the same day, 4 h 53 min earlier | About 16, most of it finding the way. Neon made the branch in 0.55 s | Yes: `statements` 6 and `usage` 12 the same. `entries` 12 then, 23 now, and the 11 new ones are all in one shop's 2026-12, which didn't exist at 08:00. `audit` 187 then, 262 now: a log that only grows | Yes: all 4 shop months then, the same line for line (same fingerprint) | Yesterday was refused: the time was outside the window |

How far back can we go? **6 hours** on the free plan (read in the console, Backup & Restore, 2027-01-02). There are no snapshots and no schedule, and Neon makes snapshots only of root branches, so not of `dev`.

**What that means:** a mistake found the next morning can't be undone from here. **My decision (2027-01-02):** before a real shop's books go in, a separate copy is made every night by itself, and I get a message when it isn't.

**Built on 2027-01-02, on my laptop only:** making, locking and opening the copy (`scripts/backup.ts`, `scripts/nightly-copy.ts`, 6 tests in `test/platform/backup.test.ts`). Tried on the `dev` branch's made-up shops: 57 tables and 817 rows were copied and locked (295 KB). 43 of the tables, 719 rows, went into an empty local database and read back the same. The other 14 are the sign-in and phone-link tables, which that local database doesn't have, so putting those back is not tried. The test copy and its key were deleted.

**Not built:** the place it is kept, the nightly job and the email.

**When a copy is put back:** it goes only into an empty database, never over live books. Shops deleted after the copy was made must be deleted again (`deletion.md`). Sessions, tokens and API keys are not in the copy, so everyone signs in again and shops make new API keys. Page photos and people's emails are in it, which is why it is locked.

**How (my co-founder's suggestion, at my request, 2027-01-02):**

- **Where:** a private Cloudflare R2 bucket. R2 isn't enabled on my account yet.
- **Locked first:** the copy is encrypted before it leaves the job. The key that opens it is kept by me, in two places, never in Cloudflare, GitHub or this repository. If I lose it, no copy can be opened.
- **For 30 days,** then deleted. So a shop that asks to be deleted is gone from the copies within 30 days, and I must tell it so.
- **Made by** a nightly GitHub job, with a database sign-in that can only read. It fails when the copy is missing or empty, and GitHub emails me. To check before trusting it: make it fail once on purpose and see that the email comes. GitHub also turns such jobs off after 60 days without activity in a public repository.
- **Then a real test:** restore from one of these copies, not only from Neon.
