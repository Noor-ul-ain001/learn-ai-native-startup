Done when: a new release goes to one page in ten first and comes back by itself when it is worse, one repeated job is done by code, and the report shows measured numbers before and after.

# Step 44 notes: Releases and Typed Tools

**Status: I tagged this step on 2027-01-02, with parts of it still open.** They are under "What isn't" below. Drafted by my co-founder on 2026-12-31, including the "Done when" sentence. I accepted its grades and decided to tag it; I haven't said that I reviewed every line.

## What is ready

- Releases that can't change, the one-in-ten trial, the way back, the limits, and `writtenAmount`, tested (2026-12-23).
- Added 2026-12-31: `docs/learning-report.md`, with nothing in it to report.
- Added 2027-01-02: the spec of the typed tool, `docs/typed-tools/written-amount.md`, which was missing. The step asks for the spec before the code; here the code came first. I decided what it does with an unclear amount and approved it.

## What isn't, and what we found

- No page has been read for real, so there is no before and after.
- Added 2027-01-01, test-first: a release on trial is promoted only if it passes a privacy check, however well it does. It may hold the four fixed lessons and IDs, no other words, no phone, email or account number, and must be unchanged since it was made; otherwise it is taken back (`releaseIsClean` in `src/learning/store.ts`). This is a check of what a release can carry. It doesn't run the step 31 suite itself, which CI runs on every push. Deployed to the dev copy on 2027-01-01.

## Gilsdorf grades (proposed by my co-founder, accepted by me on 2027-01-02)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 7.5/10 | A release is promoted only after a privacy check, with a test that failed first. |
| Completeness | 6/10 | The typed tool's missing spec is written and approved. Nothing real to compare before and after. |

## What I would do differently

Proposed by my co-founder, agreed by me on 2027-01-02: put the privacy check in the first version of releases.

## Practice

Practice: 10 of 10

As I reported it in chat on 2027-01-02: all correct.

## Reflection

My own answers, given in chat on 2027-01-02; my co-founder asked the questions, listed points to choose from and tidied the wording.

- **What I learned:** poochna andaze se behtar hai, kyunke ghalat raqam se bharosa toot'ta hai.
- **What was hard, and how I got past it:** report khali hai: abhi koi asli page nahi parha gaya, to pehle aur baad ke number nahi hain. Yeh abhi hal nahi hui.
- **What I will learn next on my own:** dukaandar raqam kis kis tarah likhte hain. Pehla qadam: kal (2027-01-03) N03 ka register dekh kar, us ki dukaan par hi.

## What only I can do

1. Review the limits (`docs/learning-rules.md`): my co-founder kept them at my request. The typed tool is approved.
2. Check ten accepted pages by hand each month.
