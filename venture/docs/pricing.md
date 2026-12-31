# Ways to charge (step 37)

**My decision so far: PKR 1,000 for each month the owner approves** (`first-price.md`, 2026-12-20). My co-founder compares it with the others here and doesn't choose. No pilot has run, so this uses one invented shop: one owner, one month, 30 minutes of checking, cost PKR 400.

| Way | The example price (invented, except mine) | This shop pays | Left over | What goes wrong |
| --- | --- | ---: | ---: | --- |
| **Closed month (mine)** | PKR 1,000 | 1,000 | 600 | I've done the work if the owner never approves |
| Each person | PKR 500 a person | 500 | 100 | A shop has one or two people, so it hardly grows with the work |
| Each shop, big or small | PKR 1,000 an outlet | 1,000 | 600 | A busy shop costs more and pays the same |
| Subscription | PKR 1,000 a month, closed or not | 1,000 | 600 | The owner pays in a month with no result |
| Each page | PKR 40 a page, 26 pages | 1,040 | 640 | The owner saves money by sending fewer pages, and the book gets worse |

## What is built

- One charge for one approved month, however often it is reported (`src/platform/billing.ts`, `test/platform/owners-side.test.ts`).
- A shop that hasn't paid can read, and can't start new work. The first month is free and there are 14 days of grace. **Both are my co-founder's proposals, and this check is switched off (`PAID_CHECK`) until I decide.**
- A disputed charge isn't sent. If I accept the dispute, it comes off the bill.

**Not built:** a payment page and a real payment company, so an unpaid owner gets a clear message but no link to pay. The code has a place for one. In the pilot, owners pay cash.

## Mine to decide

| | |
| --- | --- |
| First month free, or money back if it doesn't work? `contract-of-success.md` says the owner pays nothing if it didn't work; the code gives the first month free | ____ |
| Days of grace | ____ |
| A limit on pages or minutes for PKR 1,000 | ____ |
| When the price changes, and how I tell owners | ____ |
