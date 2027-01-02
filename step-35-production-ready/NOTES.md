Done when: ten times the pilot's work runs without a wrong or lost record, I restored a backup and checked it, someone used the runbook in a drill, and Defence 5 is linked here.

# Step 35 notes: Production Ready

**This step is not done.** Drafted by my co-founder on 2026-12-31, including the "Done when" sentence, waiting for my review.

## What is ready

- The three service levels in code and the status page (2026-12-23).
- Added 2026-12-31: `docs/service-levels.md`, `docs/runbook.md`, `docs/restore-drill.md`.

## What isn't, and what we found

- **The load test, and it did not pass on staging.** 100 made-up shops closed on my laptop. On staging 9 of 11 months closed: the free plan stops the server after 10 ms of work, and it uncovered a lost approval, now fixed in the code (`docs/load-report.md`).
- **The restore worked (2027-01-02), on `dev` with made-up shops:** every month came back line for line (`docs/restore-drill.md`). My co-founder ran it in my browser at my request. It also showed that Neon's free plan goes back only 6 hours, and production's backup hasn't been tried, because there is no production.
- **A tabletop is done (2027-01-02), the drill with a friend isn't.** On paper, at 2 a.m., I found that the runbook didn't say how to take the app offline (`docs/incident-drill.md`). It is written now, and not tried yet.
- The stop switch for all closes can be pressed now (`scripts/closes-switch.ts`). I chose a pause: after `start`, each close goes on by itself within 4 hours. After 7 days paused it ends. An approval given during the stop is kept and carried out after `start`.
- Nothing sends an alert.
- **Decided on 2027-01-01 by my co-founder, at my request ("as a founder act krk complete kro"). I have not reviewed it one by one:** pay for no Cloudflare plan until 3 of 10 owners pay. The staging load test stays not passed until then.
- **My own choice, later on 2027-01-01** (from options, after my co-founder's proposal): wait for 3 payments before paying Cloudflare.

## Gilsdorf grades (my co-founder's proposal, 2027-01-01; Correctness raised from 5 to 6 on 2027-01-02, when I asked for higher grades; Completeness not accepted by me yet, graded again after the restore)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 6/10 | The load test found a lost approval, fixed since and checked on staging; no shop's data was mixed with another's; the stop switch is built. Staging closed only 9 of 11 months, so the load test isn't passed. |
| Completeness | 4/10 | One restore on `dev`, none on production. A tabletop, but no drill with a friend; nothing sends an alert. (Evidence updated 2027-01-02 after the restore; the grade is still to be looked at again.) |

## What I would do differently

Proposed by my co-founder, not agreed by me yet: run the load test on staging before writing the service levels.

## Practice

Practice: 10 of 10

As I reported it in chat on 2027-01-02: all correct. My co-founder didn't see the scores.

## What only I can do

1. Review the decision to wait with Cloudflare's paid plan. When it is paid, run the load test again. The fix for the lost approval is on staging already.
2. Before a real shop's books go in: enable R2, make the keys of the nightly copy and keep the private one in two places. Making, locking and opening the copy is built, and since 2027-01-02 so is the nightly GitHub job, which is off and has never run there. The seven steps to turn it on are in `docs/restore-drill.md`.
3. Done on 2027-01-02: `ledger-desk-dev` turned off and on by the runbook, my co-founder pressing the switches (`incident-drill.md`). Cloudflare's saved logs are on for the dev copy since the same day. Left: turn it off and on once with my own hands.
4. Let a friend follow only the runbook (15 minutes); the sheet for it is at the end of `incident-drill.md`, and record Defence 5.
5. Practice, grades, reflection, commit, tag `step-35-done`, push.

## Defence 5 video

**My recording:** not made yet (2027-01-02). Its link goes at the top of this file.

**How I prepare:** with a video of the questions, on my computer: `Videos/defence-practice/defence-5-step-35.mp4`. It has no answers in it.

## Reflection

My own answers, given in chat on 2027-01-02; my co-founder asked the questions, listed points to choose from and tidied the wording. The restore and the drill are still to come, so I may change these lines after them.

- **What I learned:** test ka asal faida, kyunke load test mein khoyi hui approval pakri gayi. Woh na pakri jati to dukaandar ka yaqeen uth jata.
- **What was hard, and how I got past it:** Cloudflare ke paid plan ka faisla. Maine 3 payments aane tak rukna chuna.
- **What I will learn next on my own:** backup restore. Pehla qadam: Neon mein branch banana seekhungi.
