Done when: I have held at least ten real interviews with owners from my target profile, kept anonymized notes with a same-day debrief for each, written a synthesis after every five with evidence for and against my riskiest assumptions, kept the tracker in sync, and revised my problem statement to fit the evidence.

# Step 12 notes: Talk to Real People

## What I did

- Ran ten real in-person interviews with shop owners on 2026-12-20 (`venture/evidence/interviews/INT-01.md` to `INT-10.md`): 7 copy-only owners with no app and 3 basic khata app users, each with 1-2 outlets and 10-70 udhaar customers. Each file holds anonymized notes, short quotes as written, and a same-day debrief (confirmed, challenged, surprised, ask next time). No names, shop names, phone numbers or customer data are in the repo; raw notes and consent stay outside the repo.
- Updated `venture/evidence/discovery-tracker.csv` after each interview: 10 rows matching the 10 files, with segment, size band, channel, status `done` and date.
- Wrote `synthesis-1.md` (INT-01 to INT-05) and `synthesis-2.md` (INT-06 to INT-10): evidence for and against each of the three riskiest assumptions, linked to interview IDs, patterns by segment, and Claude's check on the balance. The check found the evidence for assumption 1 was longer partly because most questions were broad bookkeeping questions; the price/spending and sharing questions were not asked, so assumptions 2 and 3 remain untested.
- Updated `venture/docs/problem.md` to Version 5 using only what the interviews support, removing Owner A's unmeasured counts and losses as facts about the bazaar and marking the untested parts plainly.
- Recorded the evidence decisions in `venture/docs/decision-log.md`.

## Evidence status after 10 interviews

- **Assumption 1 (other owners have the problem): partly supported, thin on time/loss.** 8 of 10 owners carried 20 or more udhaar customers (5 of 7 copy-only). Copy-only owners described manual registers, missed entries in a rush, extra month-end adding (INT-03: 1-2 hours; INT-05: 2 outlets add work) and disputes settled from old copy entries. Against: INT-06 (10-15 customers) said the diary is enough and checks cash daily; app users still kept paper (INT-04, INT-07, INT-10); only INT-03 gave an hour or more, and no interview measured last month's wrong-total count, disputes or money lost.
- **Assumption 2 (will pay a monthly price): untested.** The must-ask money questions (Q10, Q11, Q13) were not asked in these interviews.
- **Assumption 3 (will share records): untested.** The sharing questions (Q15, Q18) were not asked; only weak caution signals (INT-07 keeps the app to self; INT-10 worries about backup).
- **Next evidence needed before step 13/15:** ask the must-ask money and sharing questions, plus last-month counts for time, wrong totals and disputes, in follow-up or new interviews.

## Dr. Gilsdorf rounds

Round 1 (2026-12-20): 7/10. Evidence: 10 real anonymized interview files with same-day debriefs, matching tracker, two syntheses with links to INT IDs and Claude's balance check, and problem.md Version 5. Deductions: the interview questions were not the agreed `must-ask.md` set, so the price and sharing assumptions were never tested; countable last-month loss and time data are missing; consent is recorded as founder-confirmed rather than separately documented.

Round 2 (2026-12-20): 8.5/10. Evidence: `synthesis-1.md` and `synthesis-2.md` flag the imbalance and name exactly what was not asked; `problem.md` Version 5 removes unmeasured numbers and states assumptions 2 and 3 as untested; decision log updated. Remaining gap is evidence, not writing: the money and sharing questions still must be asked before step 13/15. (Pre-existing checker exception: no lockfile committed beside `venture/ksor/system/site/package.json`; not part of this step.)

## Lessons for future improvements

- Use the `must-ask.md` questions in every interview, especially the money and sharing questions, instead of replacing them with broad bookkeeping questions.
- Ask for last month's concrete numbers (hours, wrong totals out of total, disputes, rupees lost) and write the answer as said.
- Record consent as yes/no before taking notes, and keep raw notes outside the repo.
- Do not treat general descriptions of the problem as proof of frequency or loss.

## Practice questions

Practice: 10/10 (step 12, answered by the founder one at a time; Q4 counted as C after the founder said B was a slip and the reasoning matched C)

## Reflection

- What I learned: Asking owners what they actually did with udhaar in the last month gave stronger evidence than general opinions, and it also showed me where my evidence stops: the copy/register problem looks real for many owners, but I did not ask the price or record-sharing questions, so those assumptions are still untested.
- What was hard, and how I got past it: Keeping the interviews focused on past events and countable details (hours, wrong totals, disputes, rupees) was hard; I got past it by comparing my notes with the must-ask questions, writing both the evidence for and against, and marking the gaps honestly instead of filling them with guesses.
- What I will learn next on my own: How to ask owners the money and record-sharing questions, and how to take a clear "no" or rejection without pushing, so the next interviews actually test assumptions 2 and 3 before step 13 and the Idea gate.
