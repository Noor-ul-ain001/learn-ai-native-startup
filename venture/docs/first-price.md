# First price

**Status:** decided, 2026-12-20. **First price: PKR 1,000 per closed month**, anchored on the owner's 1–2 hours of month-end work ([INT-03](../evidence/interviews/INT-03.md)) at a guessed PKR 500/hour. The price anchor is still incomplete: none of the ten interviews asked what an owner pays in cash today; the only spend they name is time. The decision record, including the higher price that was rejected, is in [decision-log.md](decision-log.md).

## One job, one result

**One job:** one month of udhaar kept and closed for one small shop: entries recorded, customer balances kept, month-end totals checked, statements prepared, and one owner-reviewed closing summary.

**One result the customer pays for:** one closed month, with every customer's agreed total and statement approved by the owner.

## What the interviews say about spend today

I re-read [INT-01.md](../evidence/interviews/INT-01.md) to [INT-10.md](../evidence/interviews/INT-10.md). **No interview contains a rupee amount** for what an owner pays for bookkeeping, a munshi, an accountant, or any similar service. The money questions from [must-ask.md](discovery/must-ask.md) (Q10, Q11 and Q13) were not asked; both syntheses ([synthesis-1.md](../evidence/interviews/synthesis-1.md), [synthesis-2.md](../evidence/interviews/synthesis-2.md)) say so. [INT-01](../evidence/interviews/INT-01.md) and [INT-02](../evidence/interviews/INT-02.md) mention an overdraft fee but give no amount, and a bank fee is not a payment for bookkeeping.

The interviews do name **time**:

| Interview | What it says | Label | What it measures |
| --- | --- | --- | --- |
| **[INT-03](../evidence/interviews/INT-03.md)** | "Aik do ghante lag jate hain, customer zyada hon to aur waqt lagta hai." | **quoted** (by interviewee) | 1–2 hours for month-end totals |
| **[INT-05](../evidence/interviews/INT-05.md)** | "Thora waqt lagta hai kyun ke dono records jama karne parte hain." | **quoted** (by interviewee) | Extra time to combine two outlets |
| **[INT-07](../evidence/interviews/INT-07.md)** | "Har customer ki payment update karna aur purana record check karna." | **quoted** (by interviewee) | The most time-consuming work is updating each customer's payment and checking old records |

Disputes are described in [INT-01](../evidence/interviews/INT-01.md), [INT-02](../evidence/interviews/INT-02.md) and [INT-06](../evidence/interviews/INT-06.md), but none gives an amount lost or paid.

[market.md](market.md) adds a market fact, not an interview quote: the direct khata apps are free, and "nobody pays anything today" for software in this category.

### The anchor table

| Anchor | Amount per month | Label | Source |
| --- | ---: | --- | --- |
| Cash paid for software today | PKR 0 | **quoted** from competitor pages, not an interviewee | [market.md](market.md) section 1 |
| Cash paid for bookkeeping help today | **unknown** | **not measured**: not asked | [INT-01](../evidence/interviews/INT-01.md) to [INT-10](../evidence/interviews/INT-10.md); [must-ask.md](discovery/must-ask.md) Q10, Q11, Q13 |
| Owner time at month-end | 1–2 hours | **quoted** (by interviewee) | [INT-03](../evidence/interviews/INT-03.md) |
| Value of that time at PKR 500/hour | PKR 500–1,000 | **guessed** rate × **quoted** time | [INT-03](../evidence/interviews/INT-03.md) + founder's rate guess |
| Owner A's old loss range | PKR 1,200–2,500 | **not evidence**: dropped from [problem.md](problem.md) version 5 | [problem.md](problem.md) version 4 |

## First price

**The founder's decision (2026-12-20): PKR 1,000 per closed month.**

It is the top of the only range the interviews support: 1–2 hours of the owner's month-end time ([INT-03](../evidence/interviews/INT-03.md)) valued at a guessed PKR 500/hour. It is labelled **guessed** because the hourly rate is a guess and no owner has confirmed a cash amount. It is a first price to test with a buyer, not a validated price.

The living spec is [SPEC.md](../toolkit/cost-model/SPEC.md); it uses PKR 1,000, and [model.ts](../toolkit/cost-model/model.ts) holds the same price in `PRICES.proposedMonthlyPricePkr`.

| Price per closed month | Status | Label | Basis | Contribution I at 30 review minutes |
| ---: | --- | --- | --- | ---: |
| **PKR 1,000** | **first price to test** | **guessed**, time-anchored | 1–2 hours ([INT-03](../evidence/interviews/INT-03.md)) × PKR 500/hour (guessed) | **PKR 600** |

## Contribution I at the first price

One typical customer, one month, using [model.ts](../toolkit/cost-model/model.ts):

| Line | Amount | Label |
| --- | ---: | --- |
| Price per closed month | PKR 1,000 | guessed, time-anchored |
| Human review: 30 minutes × PKR 500/hour | PKR 250 | guessed |
| Model usage (flat placeholder) | PKR 100 | guessed |
| Runtime (flat placeholder) | PKR 50 | guessed |
| **Cost per job** | **PKR 400** | mostly guessed |
| **Contribution I** | **PKR 600** | arithmetic |
| Contribution margin | 60% | arithmetic |

The PKR 600 contribution depends on review staying near 30 minutes. That 30 minutes is guessed, not timed; the founder will time it in the pilot.

## Sensitivity: each assumption halved and doubled

Price held at the first price of **PKR 1,000** unless the row is the price itself. Base contribution is **PKR 600**.

| Assumption | Base | Half | Double | Contribution at half | Contribution at double | Change vs base (half / double) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Price per closed month | 1,000 | 500 | 2,000 | 100 | 1,600 | −500 / +1,000 |
| Review minutes per job | 30 | 15 | 60 | 725 | 350 | +125 / −250 |
| Reviewer hourly rate (PKR) | 500 | 250 | 1,000 | 725 | 350 | +125 / −250 |
| Model usage cost (PKR) | 100 | 50 | 200 | 650 | 500 | +50 / −100 |
| Runtime cost (PKR) | 50 | 25 | 100 | 625 | 550 | +25 / −50 |

### Assumptions that do not move contribution in the current model

The two tables together cover every numeric assumption in [model.ts](../toolkit/cost-model/model.ts).

| Assumption | Base | Half | Double | Why it does not move |
| --- | ---: | ---: | ---: | --- |
| Runtime minutes per job | 5 | 2.5 | 10 | Runtime cost is a flat PKR 50 placeholder, not minutes × a rate |
| Transaction entry items per job | 20 | 10 | 40 | Model usage is a flat PKR 100 placeholder, not tokens × a price |
| Transaction entry tokens in per item | 1,946.8 | 973.4 | 3,893.6 | Same flat placeholder |
| Transaction entry tokens out per item | 466 | 233 | 932 | Same flat placeholder |
| Closing summary items per job | 1 | 0.5 | 2 | Same flat placeholder |
| Closing summary tokens in per item | 2,000 | 1,000 | 4,000 | Same flat placeholder |
| Closing summary tokens out per item | 500 | 250 | 1,000 | Same flat placeholder |
| Recording entries items per job | 200 | 100 | 400 | Plain code, no model tokens |
| Monthly reconciliation items per job | 1 | 0.5 | 2 | Plain code, no model tokens |
| Preparing statements items per job | 25 | 12.5 | 50 | Plain code, no model tokens |
| Recording entries, reconciliation and statements: tokens per item | 0 | 0 | 0 | Plain code uses no model tokens; half and double of 0 remain 0 |

**Why this matters:** the current model cannot yet test the token and item lines, because `PRICES.modelUsageCostPkr` is a flat placeholder. That is a known limitation, not a finding that tokens are free.

### A token-priced sanity check

Using one job's tokens of 40,936 in and 9,820 out (the measured Step 6 categorisation tokens, 38,936 in and 9,320 out, plus the guessed closing summary, 2,000 in and 500 out) from [eval-report.md](../toolkit/tiny-worker/eval-report.md) and official Claude prices read on 2026-12-20 from the [Claude pricing page](https://platform.claude.com/docs/en/about-claude/pricing):

| Model | Official price (input / output per MTok) | Cost for one job (USD) | Cost in PKR at a guessed 280 PKR/USD |
| --- | ---: | ---: | ---: |
| Claude Haiku 5.5 | $0.10 / $0.50 | $0.0090 | PKR 2.52 |
| Claude Haiku 4.5 | $1 / $5 | $0.0900 | PKR 25.21 |
| Claude Sonnet 5 | $2 / $10 | $0.1801 | PKR 50.42 |
| Claude Opus 5.5 | $4 / $20 | $0.3601 | PKR 100.84 |

The PKR 100 placeholder is conservative for Haiku and Sonnet, and about right for Opus. The model line is not the main cost at these token counts. Caveat: the Step 6 tokens were measured on a different task (one bank line), so this is a sanity check, not the full job's measured cost.

## The line that matters most

**Overall, the price moves contribution most:** at the first price of PKR 1,000, halving it removes PKR 500 and doubling it adds PKR 1,000. But the price is now decided as a first test; it is not a cost the founder controls.

**Among the costs, review is the line that matters most.** Review minutes and the reviewer's hourly rate each move contribution by up to PKR 250 at half and double, five times the model line (PKR 50) and ten times runtime (PKR 25). Review is PKR 250 of the PKR 400 cost, or 62.5%.

Review is the line that decides whether PKR 1,000 works. At PKR 1,000:

| Review minutes | Cost | Contribution at PKR 1,000 |
| ---: | ---: | ---: |
| 15 | PKR 275 | PKR 725 |
| 30 | PKR 400 | PKR 600 |
| 60 | PKR 650 | PKR 350 |
| 90 | PKR 900 | PKR 100 |
| 102 | PKR 1,000 | PKR 0 |
| 120 | PKR 1,150 | −PKR 150 |

**Break-even review time at PKR 1,000 is about 102 minutes.** If the owner still spends 1–2 hours checking the month, the contribution is between PKR 350 and −PKR 150. The product has to cut review time, not only the owner's adding time, for PKR 1,000 to work.

A higher price would hide the review problem; PKR 1,000 exposes it. That is why the founder will not defend a margin built on a higher price.

**How I will test the review line:**

1. Ask the review-time question in the next interview (below) and record the answer as said, with a short quote.
2. Time the human review step on the step 14 prototype and in the first pilot, replacing the guessed 30 minutes.
3. Use the rule: if review goes above about 102 minutes at PKR 1,000, the contribution is zero or negative. Cut review time, or raise the price only with owner evidence, and record the change in [decision-log.md](decision-log.md).

## The question for the next interview

**Ask the price question first.** The first price is PKR 1,000, but no owner has confirmed a cash amount; the money questions are still the missing evidence behind [problem.md](problem.md) assumption 2:

> "Aap is waqt dukaan ke hisaab-kitaab ke kaam ke liye har mahine kisi ko kitna paisa dete hain, aur aakhri dafa kab diya?"
>
> (What do you pay each month for bookkeeping help, and when did you last pay it?)

If the answer is "nothing", follow with:

> "Aakhri dafa kisi naye kaam ke liye paisa dena kab shuru kiya, aur kyun?"
>
> (When did you last start paying for something new for the shop, and why?)

**Then ask the review-time question**, which tests the line that matters most in the cost model:

> "Pichle mahine ke aakhir mein totals aur statements check karne mein kitna waqt laga, aur kaun check karta tha?"
>
> (At last month-end, how long did checking the totals and statements take, and who checked them?)

Record the answer as said, with a short quote, and do not suggest a price before the owner answers. A price counts only if the owner names it unprompted ([vertical-decision.md](vertical-decision.md) section 5).

## Every assumption and its label

| Assumption | Value | Label | Source |
| --- | ---: | --- | --- |
| First price to test | PKR 1,000 | **guessed** (time-anchored) | [INT-03](../evidence/interviews/INT-03.md) 1–2 hours × PKR 500/hour (guessed); founder decision 2026-12-20 |
| Review minutes per job | 30 | **guessed**; to be timed in the pilot | [SPEC.md](../toolkit/cost-model/SPEC.md) |
| Reviewer hourly rate | PKR 500 | **guessed** | [SPEC.md](../toolkit/cost-model/SPEC.md) |
| Model usage cost | PKR 100 | **guessed** | [SPEC.md](../toolkit/cost-model/SPEC.md) placeholder |
| Runtime cost | PKR 50 | **guessed** | [SPEC.md](../toolkit/cost-model/SPEC.md) placeholder |
| Runtime minutes per job | 5 | **guessed** | [SPEC.md](../toolkit/cost-model/SPEC.md) |
| Transaction entry items per job | 20 exception/unclear entries | **guessed** | [SPEC.md](../toolkit/cost-model/SPEC.md) |
| Recording entries items per job | 200 | **guessed** | [SPEC.md](../toolkit/cost-model/SPEC.md) |
| Monthly reconciliation items per job | 1 | **guessed** | [SPEC.md](../toolkit/cost-model/SPEC.md) |
| Customer statements per job | 25 (midpoint of 20–30) | **guessed** | [SPEC.md](../toolkit/cost-model/SPEC.md) |
| Closing summary items per job | 1 | **guessed** | [SPEC.md](../toolkit/cost-model/SPEC.md) |
| Transaction entry tokens in per item | 1,946.8 | **measured** | [eval-report.md](../toolkit/tiny-worker/eval-report.md), main set, Model A: 38,936 input tokens over 20 jobs |
| Transaction entry tokens out per item | 466 | **measured** | [eval-report.md](../toolkit/tiny-worker/eval-report.md), main set, Model A: 9,320 output tokens over 20 jobs |
| Closing summary tokens in per item | 2,000 | **guessed** | [SPEC.md](../toolkit/cost-model/SPEC.md) |
| Closing summary tokens out per item | 500 | **guessed** | [SPEC.md](../toolkit/cost-model/SPEC.md) |
| Exchange rate for the sanity check | PKR 280/USD | **guessed** | Founder's planning rate, 2026-12-20 |
| Official Claude prices | See table above | **quoted** | [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing), read 2026-12-20 |

[model.ts](../toolkit/cost-model/model.ts) carries the same labels, and [model.test.ts](../toolkit/cost-model/model.test.ts) checks that every numeric assumption has one of `measured`, `quoted` or `guessed`.

**Caveat on the measured tokens:** Step 6 measured one bank line, not one month of a shop's books. The token count is the closest measured proxy available, not a measurement of this job. Replacing it with real job tokens is a step 16 or step 18 task.

## What would change this price

1. **A rupee quote from an owner** (Q10, Q11 or Q13): replace the guessed PKR 1,000 with what the owner actually pays or last paid. If owners name less, the price drops; if they name more, a higher price can be tested with their evidence.
2. **A timed review on the prototype** (step 14): replace the 30-minute guess. If review takes 2 hours, PKR 1,000 fails; the founder must cut review time or raise the price only with owner evidence.
3. **Real token counts for the full job** (step 16 or 18): replace the Step 6 proxy and the PKR 100 placeholder with tokens × the model's price.
4. **A paid pilot or letter of intent** (step 13/15): the first real evidence that an owner will pay PKR 1,000, not only say the work is useful.

## Sources

- [INT-01.md](../evidence/interviews/INT-01.md) to [INT-10.md](../evidence/interviews/INT-10.md)
- [synthesis-1.md](../evidence/interviews/synthesis-1.md) and [synthesis-2.md](../evidence/interviews/synthesis-2.md)
- [problem.md](problem.md) version 5
- [market.md](market.md)
- [vertical-decision.md](vertical-decision.md) section 5
- [decision-log.md](decision-log.md), 2026-12-20 (buyer role-play and first-price decision)
- [SPEC.md](../toolkit/cost-model/SPEC.md), [model.ts](../toolkit/cost-model/model.ts), [model.test.ts](../toolkit/cost-model/model.test.ts)
- [eval-report.md](../toolkit/tiny-worker/eval-report.md)
- [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing), read 2026-12-20
