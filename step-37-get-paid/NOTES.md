Done when: an approved month is charged once in a test account, an unpaid shop can read and not start work, no payment happens in a chat, and a lawyer has the terms.

# Step 37 notes: Get Paid

Drafted by my co-founder on 2026-12-31, including the "Done when" sentence.

**Status: on 2027-01-02 I decided to submit this step with parts of it open.** Not done yet:

- **No test payment has been made.** The code is tested with a stand-in only, because the Safepay test keys aren't in place.
- **No lawyer has read the terms.**
- **The paid check is off** on the dev copy, and there is no production copy.

When these are closed, the new tag will be `step-37-done-v2`.

## What is ready

- One charge for one approved month, disputes, and the paid check for new work, tested (2026-12-23).
- Added 2026-12-31: `pricing.md`, `order-form.md`, `terms.md`, `renewal.md`, `payments-from-abroad.md`.

## What isn't, and what we found

- **Since 2027-01-02:** I opened a Safepay test account. My co-founder built the payment link and the handling of Safepay's signed message, tested with a stand-in only. No test payment has been made yet (`venture/product/docs/payment-sandbox.md`).
- **No payment company is connected** (until the keys are in place), so an unpaid owner sees a message with no link. Tested through the connector on 2026-12-31: new work waits, reading goes on. Starting a close used to give the wrong reason ("turn it on in the settings"); it now says a payment is needed.
- The code gave the first month free, against the contract, and stopped new work on the day of the first paid charge, with no days of grace. Both fixed test-first on 2027-01-01. A charge in dispute no longer stops a shop that hasn't paid yet. Deployed to the dev copy the same day; the paid check is still off.
- **Decided on 2027-01-01 by my co-founder, at my request ("as a founder act krk complete kro"). I have not reviewed it one by one:** no free month, nothing to pay if the month isn't closed and approved, 14 days to pay from the charge, no page limit in the test.
- **My own choice, later on 2027-01-01** (from options, after my co-founder's proposal): no free month, pay only for a closed and approved month, 14 days. The missing page limit is still not reviewed.

## Gilsdorf grades (my co-founder's proposal, 2027-01-01; not accepted by me yet)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 7/10 | Charges, disputes and 14 days of grace are tested; two mistakes against the contract were found late. |
| Completeness | 4/10 | No payment company is connected and no lawyer has read the terms. |

## What I would do differently

Proposed by my co-founder, not agreed by me yet: write the contract's promises as tests before the billing code.

## Practice

Practice: 10 of 10

As I reported it in chat on 2027-01-02: all correct. My co-founder didn't see the scores.

## What only I can do

1. Review those four choices.
2. Put the two Safepay test keys in `.dev.vars`, and pay once with a test card.
3. Send the terms to a lawyer.
4. Main decision in the decision log, practice, grades, reflection, commit, tag `step-37-done`, push.

## Reflection

Mine to write.
