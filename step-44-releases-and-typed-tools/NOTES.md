Done when: a new release goes to one page in ten first and comes back by itself when it is worse, one repeated job is done by code, and the report shows measured numbers before and after.

# Step 44 notes: Releases and Typed Tools

**This step is not done.** Drafted by my co-founder on 2026-12-31, including the "Done when" sentence, waiting for my review.

## What is ready

- Releases that can't change, the one-in-ten trial, the way back, the limits, and `writtenAmount`, tested (2026-12-23).
- Added 2026-12-31: `docs/learning-report.md`, with nothing in it to report.

## What isn't, and what we found

- No page has been read for real, so there is no before and after.
- Added 2027-01-01, test-first: a release on trial is promoted only if it passes a privacy check, however well it does. It may hold the four fixed lessons and IDs, no other words, no phone, email or account number, and must be unchanged since it was made; otherwise it is taken back (`releaseIsClean` in `src/learning/store.ts`). This is a check of what a release can carry. It doesn't run the step 31 suite itself, which CI runs on every push. Deployed to the dev copy on 2027-01-01.

## Gilsdorf grades (my co-founder's proposal, 2027-01-01; not accepted by me yet)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 7.5/10 | A release is promoted only after a privacy check, with a test that failed first. |
| Completeness | 5/10 | Nothing real to compare before and after. |

## What I would do differently

Proposed by my co-founder, not agreed by me yet: put the privacy check in the first version of releases.

## Practice

Mine to do.

## Reflection

Mine to write.

## What only I can do

1. Approve the typed tool and the limits.
2. Check ten accepted pages by hand each month.
3. Main decision in the decision log, practice, grades, reflection, commit, tag `step-44-done`, push.
