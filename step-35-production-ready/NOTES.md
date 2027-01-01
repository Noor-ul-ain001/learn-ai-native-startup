Done when: ten times the pilot's work runs without a wrong or lost record, I restored a backup and checked it, someone used the runbook in a drill, and Defence 5 is linked here.

# Step 35 notes: Production Ready

**This step is not done.** Drafted by my co-founder on 2026-12-31, including the "Done when" sentence, waiting for my review.

## What is ready

- The three service levels in code and the status page (2026-12-23).
- Added 2026-12-31: `docs/service-levels.md`, `docs/runbook.md`, `docs/restore-drill.md`.

## What isn't, and what we found

- **The load test, and it did not pass on staging.** 100 made-up shops closed on my laptop. On staging 9 of 11 months closed: the free plan stops the server after 10 ms of work, and it uncovered a lost approval, now fixed in the code (`docs/load-report.md`).
- **No restore and no drill.**
- The stop switch for all closes can be pressed now (`scripts/closes-switch.ts`). I chose a pause: after `start`, each close goes on by itself within 4 hours. After 7 days paused it ends. An approval given during the stop is kept and carried out after `start`.
- Nothing sends an alert.
- **Decided on 2027-01-01 by my co-founder, at my request ("as a founder act krk complete kro"). I have not reviewed it one by one:** pay for no Cloudflare plan until 3 of 10 owners pay. The staging load test stays not passed until then.
- **My own choice, later on 2027-01-01** (from options, after my co-founder's proposal): wait for 3 payments before paying Cloudflare.

## Gilsdorf grades (my co-founder's proposal, 2027-01-01; not accepted by me yet)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 5/10 | The load test found a lost approval, fixed since; staging closed only 9 of 11 months. |
| Completeness | 4/10 | No restore, no drill, nothing sends an alert. |

## What I would do differently

Proposed by my co-founder, not agreed by me yet: run the load test on staging before writing the service levels.

## Practice

Mine to do.

## Reflection

Mine to write.

## What only I can do

1. Review the decision to wait with Cloudflare's paid plan. When it is paid, run the load test again. The fix for the lost approval is on staging already.
2. Restore a backup in Neon and fill in the table.
3. Do the 2 a.m. drill, and record Defence 5.
4. Main decision in the decision log, practice, grades, reflection, commit, tag `step-35-done`, push.
