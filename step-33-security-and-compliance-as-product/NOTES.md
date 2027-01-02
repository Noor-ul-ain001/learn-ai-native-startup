Done when: the product is mapped to one named framework with honest gaps, owners can see who did what in their own shop, old data is removed on a schedule I chose, and each security claim has its evidence.

# Step 33 notes: Security and Compliance as Product Work

**Status: I tagged this step on 2027-01-01, with parts of it still open.** They are under "What isn't" below. Drafted by my co-founder on 2026-12-31, including the "Done when" sentence. I accepted its grades and decided to tag it; I haven't said that I reviewed every line.

## What is ready

- The activity log, the monthly access review and the removal job, from 2026-12-23, with tests.
- Added 2026-12-31: `venture/docs/security/` (framework, security page, who handles data, questionnaire).

## What isn't, and what we found

- The removal job is switched off until a lawyer has seen the periods I chose.
- Direct access to the database isn't recorded anywhere. That is a gap in the questionnaire.
- No owner has asked for SOC 2.
- **Decided on 2027-01-01 by my co-founder, at my request ("as a founder act krk complete kro"). I have not reviewed it one by one:** SOC 2 stays as our own checklist, and the gaps are ranked in `questionnaire.md`. The periods were my own decisions, the same day (step 30).
- **My own choice, later on 2027-01-01** (after my co-founder's proposal): SOC 2 as our own checklist, no certificate. The ranking of the gaps is still not reviewed.

## Gilsdorf grades (proposed by my co-founder, accepted by me on 2027-01-01)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 7/10 | The log, the access review and the removal job are tested. |
| Completeness | 5/10 | The removal job is off, no lawyer has read the periods, and direct database access isn't recorded. |

## What I would do differently

Proposed by my co-founder; I agreed on 2027-01-01: record direct access to the database from the first day.

## Practice

Practice: 11 of 11 (no misses)

Reported by me on 2027-01-01. The score is my own report; my co-founder has not seen the letters.

## Reflection

Drafted by my co-founder at my request, from what happened in this step; I read it and agreed with it on 2027-01-01.

- **What I learned:** a security page may only say what the product really does. Following SOC 2 as a checklist is not the same as having the certificate, and the page has to say so.
- **What was hard:** the job that removes old data is built and tested, but I keep it off, because no lawyer has read how long the records must be kept.
- **What I will learn next:** how to record every time a person opens the database directly, which nothing does today.

## What only I can do

1. Check SOC 2's own text. I chose it on 2027-01-01.
2. Show a lawyer the periods in `venture/product/docs/deletion.md` before the removal job is switched on.
3. Review the ranking of the gaps.
4. Commit, tag `step-33-done`, push.
