# Cost Model Specification

**Written by:** The founder  
**Date:** 2026-12-20

## What one job is

One job = one complete month of bookkeeping and account closing for one retail shop, including recording transactions, maintaining customer balances, reconciling totals, preparing a monthly statement and producing a final owner-reviewed report.

A typical customer: **1 outlet, 20-30 udhaar customers, approximately 200 entries per month (guessed).**

Source: INT-01 and INT-02 for outlet and customer figures. Monthly transaction volume has not yet been measured and is currently an estimate.

## The parts of a job

| Kind of work | Items per job | Model or plain code? | Tokens in per item | Tokens out per item | Model | Reviewed by a person? | Label |
|---|---:|---|---:|---:|---|---|---|
| Transaction entry and categorisation | 20 exception/unclear entries (guessed) | Model-assisted | 1,946.8 (measured) | 466 (measured) | nvidia/nemotron-3-ultra-550b-a55b:free (measured, Step 6 main set, Model A) | Yes, exceptions | Items guessed; tokens and model measured |
| Recording transactions and updating balances | 200 entries | Plain code | 0 | 0 | None | Exception checks | Guessed |
| Monthly reconciliation and total calculation | 1 monthly close | Plain code | 0 | 0 | None | Yes | Guessed |
| Preparing customer statements | 20-30 statements | Plain code | 0 | 0 | None | Spot-check | Guessed |
| Explaining unusual transactions and producing a closing summary | 1 report | Model-assisted | 2,000 | 500 | OpenRouter model (to be finalised) | Yes | Guessed |

**Important:** Transaction entry tokens and model come from the Step 6 eval report (main set, Model A, 2026-12-19): 38,936 input and 9,320 output tokens over 20 jobs, or 1,946.8 input and 466 output per item. The 20 exception items are still guessed. The closing-summary tokens (2,000 in / 500 out) and all item counts remain planning assumptions. The Step 6 tokens were measured on one bank line, not a month of shop books, so they are the closest proxy, not a measurement of this job.

## Other costs per job

- Runtime per job: 5 minutes of processing time (guessed).
- Review minutes per job: 30 minutes (guessed).
- Reviewer's hourly cost: PKR 500 (guessed).
- Human review cost: PKR 250 per job (30 ÷ 60 × 500).
- Model usage cost: PKR 100 per job (guessed placeholder).
- Runtime/infrastructure cost: PKR 50 per job (guessed placeholder).

**Estimated total operating cost: PKR 400 per job.**

Calculation: 250 + 100 + 50 = PKR 400.

This is a planning scenario, not a measured production cost. It excludes development, customer acquisition, taxes, support overhead and fixed monthly expenses.

## Prices

| Item | Price | Date read | Source |
|---|---:|---|---|
| First price to test (per closed month) | PKR 1,000 | 2026-12-20 | Founder decision after the step 13 buyer role-play; **guessed**; time-anchored to INT-03 (1-2 hours of month-end work at a guessed PKR 500/hour); not yet validated with paying customers |

The PKR 1,000 figure is the first price to test (label: **guessed**), not an established market rate or confirmed customer commitment. It is anchored on the owner's 1-2 hours of month-end work (`INT-03`) at a guessed PKR 500/hour. If review takes 2 hours in the pilot, this price fails; cut review time or raise the price only with owner evidence.

## The three tests I want

1. **A job's cost is the sum of its parts.**

   Given:
   - Human review: PKR 250
   - Model usage: PKR 100
   - Runtime: PKR 50

   The total must equal:

   PKR 250 + PKR 100 + PKR 50 = **PKR 400**.

2. **A price below cost shows a negative contribution.**

   At a price of PKR 300 and a cost of PKR 400:

   PKR 300 - PKR 400 = **-PKR 100**.

   The contribution must be negative.

   At the first price of PKR 1,000 and the estimated cost of PKR 400, the contribution is PKR 600 before excluded overheads.

3. **Changing one assumption changes only what it should.**

   If I increase human review time from 30 minutes to 60 minutes while keeping the hourly rate at PKR 500:

   - Human review cost changes from PKR 250 to PKR 500.
   - Total job cost increases from PKR 400 to PKR 650.
   - Model usage and runtime costs stay unchanged.
   - Token consumption stays unchanged.

## Out of scope

- Building a complete banking or payment-processing system.
- Automatically transferring money or collecting payments.
- Replacing a qualified accountant for statutory accounts, tax filings or legal compliance.
- Providing loans, credit facilities or overdraft services.
- Handling unrelated inventory, payroll or supplier-management workflows.
- Including one-time development costs and customer acquisition costs in the per-job operating cost.
- Assuming AI-generated figures are correct without validation and human approval.
