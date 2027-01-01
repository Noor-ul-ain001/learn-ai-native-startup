# Ten times the pilot (step 35)

**Run twice on 2026-12-31, with made-up shops: on my laptop, and on staging. The laptop run passed. Staging did not: 9 of 11 months were closed on Cloudflare's free plan.**

## On my laptop: no Cloudflare, no database

The pilot is planned for 10 shops, so this is 100, each with 20 credit customers, and every close started at the same moment. Run it again: `npx vp test --run --project node test/load`.

| Question | Answer |
| --- | --- |
| Did every month close? | 100 of 100, each customer's statement approved through a signed link |
| Did a shop see another shop's customer? | No. Each label carries its shop's ID, and each shop's statements hold only its own |
| Was the day's step budget enough? | Yes: 2,400 of 50,000 |
| Were locks left behind? | None |

## On staging: Cloudflare's free plan and the real database

`scripts/load-staging.ts` opens the shops through the site, starts every close at once and approves through the site as an owner would.

| Shops x customers | Months closed | Approvals carried by the site | Slowest close |
| --- | --- | --- | --- |
| 1 x 2 | 1 of 1 | 3 of 3 | 2 min 13 s |
| 10 x 8 | **8 of 10** | 89 of 90 | 9 min |
| 1 x 25 (at the same time) | **0 of 1** | 11 of 26 | Not finished |

No line was found in the wrong shop. Of the 8 closed months, the one I read in full had its totals right.

## What breaks first

**The free plan's 10 ms of processor time for each request.** Cloudflare stopped the server with "Worker exceeded CPU time limit" again and again, already at 8 customers a shop. Inside a close it tries again by itself, so those months closed, late. On the approval page nobody tries again: the owner sees an error page. With 25 customers the page failed nine times in a row, and the test gave up.

**It also uncovered a fault of ours.** In two shops the server stopped just after saving the owner's yes and before telling the close. The close went on waiting, a second press said "link used", and after 48 hours the close would have ended with a yes in the books. Now a second press wakes the close, and a close whose wait runs out reads the books first. Tests are in `test/node/handoff.test.ts`. **Deployed to staging the same day and checked there** with one made-up shop: a yes was saved without telling the close, for a statement and for the close itself. A second press woke it both times, the opposite answer was refused, and the month closed. The 48-hour case was tested only on my laptop.

**Slow even when nothing fails:** 2 customers took over 2 minutes, and drafting 25 statements took 2 min 32 s. I haven't measured why. One thing to try is running the Worker near the database (Cloudflare calls it placement).

**Next limits, from [Cloudflare's page](https://developers.cloudflare.com/workflows/reference/limits/) (read 2026-12-31):** a close takes 4 steps for each customer and 13 for itself. The free plan allows 3,000 steps a day for the whole account, so 100 shops with 20 customers (about 9,300 steps) can't close in one day. It also allows 1,024 steps in one run, about 250 customers.

## My choice

**Don't close a real month on the free plan.** Pay for the plan, or make each request do less. Decision (my co-founder, at my request, 2027-01-01; I can change it): **spend nothing until 3 of 10 owners pay.** Until then only made-up shops use it, and months are closed by hand. Then pay for the plan and run this test again.

Not done: 100 shops at once on staging, and what a close costs on the paid plan.

After the run all 13 made-up shops were deleted and checked (0 left), and the 3 unfinished closes were stopped.
