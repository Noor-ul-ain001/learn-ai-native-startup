# Restoring a backup (step 35)

**Not done yet.** I run it; my co-founder checks the counts. Production doesn't exist, so the first drill uses the `dev` branch and a made-up shop.

1. In the Neon console, open the project, then **Branches**, and make a new branch from `dev` **at a time**: yesterday, same hour. Name it `restore-drill`. The live branch isn't touched.
2. Make a file `venture/product/.dev.vars.restore` (git-ignored) with one line: `RESTORED_DATABASE_URL=` and the new branch's connection string. Never in a chat.
3. From `venture/product`, run `node --env-file=.dev.vars --env-file=.dev.vars.restore --import tsx scripts/compare-restore.ts`. It only reads. It compares the rows in `entries`, `statements`, `audit` and `usage`, and every shop's month line for line. A line that starts with `LOOK` needs a person. It can't tell if an old line changed in a month that also has newer entries.
4. Delete the branch, and the file `.dev.vars.restore`.

| Date | Point restored | Minutes from start to checked | Counts matched | Month matched | What went wrong |
| --- | --- | --- | --- | --- | --- |
| | | | | | |

How far back can we go? Neon's plan decides: ____ (read it in the console).
