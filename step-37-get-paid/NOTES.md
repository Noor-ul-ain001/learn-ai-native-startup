Done when: an approved month is charged once in a test account, an unpaid shop can read and not start work, no payment happens in a chat, and a lawyer has the terms.

# Step 37 notes: Get Paid

Drafted by my co-founder on 2026-12-31, including the "Done when" sentence.

**Status: on 2027-01-02 I decided to submit this step with parts of it open.** Not done yet:

- **The test payment went through Paddle's sandbox, not Safepay's** (2027-01-02, below). Safepay, which takes rupees, has only been tested with a stand-in: my account there isn't active.
- **No lawyer has read the terms.**
- **The paid check is off** on the dev copy, and there is no production copy.

When these are closed, the new tag will be `step-37-done-v2`.

## What is ready

- One charge for one approved month, disputes, and the paid check for new work, tested (2026-12-23).
- Added 2026-12-31: `pricing.md`, `order-form.md`, `terms.md`, `renewal.md`, `payments-from-abroad.md`.

## What isn't, and what we found

- **Since 2027-01-02:** I opened a Safepay test account. My co-founder built the payment link and the handling of Safepay's signed message, tested with a stand-in only. The sandbox then said my account isn't active, so I asked for another company and we used Paddle's sandbox (`venture/product/docs/payment-sandbox.md`).
- **First test payment, 2027-01-02, in Paddle's sandbox:** one made-up month was charged PKR 1,000 and new work stopped. A declined test card changed nothing (`paddle-sandbox-declined.jpg`). A working test card paid it: PKR 0 due, new work allowed, and a second payment refused. Paddle has no rupees, so $10.00 stood for PKR 1,000. My co-founder built it and typed Paddle's published test cards in my browser, at my request; I opened the account. No real money, no real shop.
- **No payment company is connected to the running product** (the Paddle test ran on my computer only), so an unpaid owner sees a message with no link. Tested through the connector on 2026-12-31: new work waits, reading goes on. Starting a close used to give the wrong reason ("turn it on in the settings"); it now says a payment is needed.
- The code gave the first month free, against the contract, and stopped new work on the day of the first paid charge, with no days of grace. Both fixed test-first on 2027-01-01. A charge in dispute no longer stops a shop that hasn't paid yet. Deployed to the dev copy the same day; the paid check is still off.
- **Decided on 2027-01-01 by my co-founder, at my request ("as a founder act krk complete kro"). I have not reviewed it one by one:** no free month, nothing to pay if the month isn't closed and approved, 14 days to pay from the charge, no page limit in the test.
- **My own choice, later on 2027-01-01** (from options, after my co-founder's proposal): no free month, pay only for a closed and approved month, 14 days. The missing page limit is still not reviewed.

## Gilsdorf grades (proposed by my co-founder, accepted by me on 2027-01-02)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 7/10 | Charges, disputes and 14 days of grace are tested; two mistakes against the contract were found late. |
| Completeness | 5/10 | One test payment worked in a sandbox, in dollars. The running product has no payment company, and no lawyer has read the terms. |

## What I would do differently

Proposed by my co-founder, agreed by me on 2027-01-02: write the contract's promises as tests before the billing code.

## Practice

Practice: 10 of 10

As I reported it in chat on 2027-01-02: all correct. My co-founder didn't see the scores.

## What only I can do

1. Review those four choices.
2. Ask Safepay's support to activate my test account. The Paddle test key, which was pasted in a chat, is revoked: I said so on 2027-01-02.
3. Send the terms to a lawyer.
4. Commit, tag `step-37-done`, push.

## Reflection

My own answers, given in chat; my co-founder asks the questions and tidies the spelling.

- **What I learned:** Jab bank ka message aa jaye tab udhaar kaatungi, sirf gaahak ke kehne par nahi. (2027-01-02, after the test payment, when my co-founder asked when I would clear a customer's udhaar)
- **What was hard, and how I got past it:** keys wali jagah par ruk gayi, samajh nahi aaya. Yeh abhi hal nahi hui. (2027-01-02)
- **What I will learn next on my own:** Agli dafa keys khud sahi jagah lagana seekhna chahti hoon. (2027-01-02)
