# Step 9 notes: A Problem You Can Test

**Done when:** `problem.md` contains a clear, measurable problem definition covering the target users, frequency of the issue, its impact, and how it is currently handled. It also documents the changes made during each refinement round, identifies the three biggest assumptions with corresponding interview questions and criteria for rejecting them, and includes Claude's critical counterargument challenging the proposed problem. NOTES.md captures the work completed, Gilsdorf's evidence-supported assessment, possible improvements for next time, and three personal reflection points.

## What I did

- Wrote version 1 of the problem statement by hand, in Roman Urdu, before asking Claude anything (Claude reminded me of what I had already told it in steps 7 and 8, without writing the statement).
- Sharpened it in four rounds in `venture/docs/problem.md`, from 4/10 to 8.5/10. Each round added numbers I gave from what Owner A had told me and what I saw at the shop: 30 to 40 credit customers, 15 to 20 entries a day, 8 to 10 wrong totals a month, 4 to 5 disputes, Rs 300 to 500 given up in each. Claude corrected my loss estimate from Rs 1,500 to 2,500 to Rs 1,200 to 2,500, and I chose "one bazaar" as the place.
- Picked the three riskiest assumptions from ten Claude listed: owners will pay, other owners have the problem, owners will share their records. I first picked "owners won't run an app" and replaced it with "other owners have the problem" after Claude argued that the app assumption only changes the business model. Each has a threshold, interview questions about last month, and an action if false; I accepted Claude's proposed thresholds for 1 and 3, and assumption 2 uses my step 7 stop line.
- Heard Claude's case against the problem. I added a step 12 question on late and unpaid udhaar, which Owner A's shop also has, and left the other objections for step 12 and step 10 to test, saying why.
- Talked it through: ranked the assumptions by the cost of being wrong (pay, then other owners, then records), and named the owner I find hardest to ask. Recorded both decisions in `venture/docs/decision-log.md`.

- Fixed a gap from step 8 that the work-checker found: `venture/ksor/` had a `package.json` but no lockfile. Claude ran `npm install --package-lock-only --ignore-scripts` with my permission, which wrote `venture/ksor/package-lock.json` without installing anything. `system/site/` is an npm workspace of `venture/ksor/`, so this one lockfile pins it too; the checker still asks for a lockfile beside `system/site/package.json`, because it doesn't know about workspaces.

## Gilsdorf grades

| Area | Round 1 (out of 10) | Final (out of 10) | Evidence |
| --- | --- | --- | --- |
| Correctness | 7.5 | 8 | Met: the statement names who, how often, how badly (hours, wrong totals, disputes, rupees) and what they do now; four versions with what changed; three assumptions, each with a threshold, questions about the last time, and an action if false; the case against with what changed and what didn't. Not met: every number is from one shop, recalled, not written down at the time |
| Safety, tenant isolation, privacy | 9 | 9 | No real person's name or details: Owner A by role, the hardest owner to ask by type only. No numbers invented: each came from me, and Claude corrected my sum rather than keeping it. No product yet |
| Clarity | 8 | 8.5 | Version history and tables make each change easy to follow. Gaps: the final statement is five long sentences, not four, and the file mixes Roman Urdu quotes with English |

Round 1 graded by Claude on 2026-12-19, from the evidence named. Final grades given by me on 2026-12-19.

## Practice questions

Practice: 7/10 (step 9, 2026-12-19)
Missed: Q5, Q6, Q9, all Domain 2, Idea Validation and Customer Discovery (2.3 Problem Hypotheses and Markets); re-read Key concepts and The trap to avoid.

## What I would do differently

- Sit down with Owner A and note the numbers before writing version 1, instead of relying on what I remembered.
- Define the interview sample size from step 11 before setting kill criteria. Thresholds such as "half of the owners" need a fixed number of participants to make the results measurable and meaningful.

## Reflection

- **What I learned (key learning):** A strong problem statement needs measurable rejection criteria. Defining a clear kill threshold helps determine whether the problem is serious enough to pursue or whether the idea should be reconsidered.
- **What was hard and how I got past it:** The hardest objection was that the loss I measured is small and the bigger pain may be customers who pay late or never pay. I didn't have numbers for that, so instead of adding it as a fact I added a step 12 question about late and unpaid udhaar, and I will rewrite the statement if it turns out to be the bigger pain.
- **What I will learn next on my own:** I plan to understand how step 11 establishes the interview sample size so that percentage-based kill criteria have a defined participant count. I also want to learn how step 12 distinguishes total working hours from time spent on corrections and follow-ups.
