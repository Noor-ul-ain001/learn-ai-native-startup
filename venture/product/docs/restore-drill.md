# Restoring a backup (step 35)

**Not done yet.** I run it; my co-founder checks the counts. Production doesn't exist, so the first drill uses the `dev` branch and a made-up shop.

1. In the Neon console, open the project, then **Branches**, and make a new branch from `dev` **at a time**: yesterday, same hour. Name it `restore-drill`. The live branch isn't touched.
2. Put its connection string in a git-ignored env file. Never in a chat.
3. Compare the two: rows in `entries`, `statements`, `audit` and `usage`, and one made-up shop's month, total for total. Yesterday's must be the same or smaller, and the month equal if nobody touched it.
4. Delete the branch.

| Date | Point restored | Minutes from start to checked | Counts matched | Month matched | What went wrong |
| --- | --- | --- | --- | --- | --- |
| | | | | | |

How far back can we go? Neon's plan decides: ____ (read it in the console).
