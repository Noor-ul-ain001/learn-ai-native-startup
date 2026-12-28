# What counts as working (step 25)

**Date: 2026-12-23. Accepted by me on 2026-12-28. No user has used Ledger Desk yet.** Drafted by my co-founder; the targets are mine now, accepted as recorded (decision log). I commit this file before any user arrives.

A shop **starts** with its first page or decision in Ledger Desk.

| Measure | What it means | Target | What a false positive looks like |
| --- | --- | --- | --- |
| **Activation** | The owner confirmed at least 5 pages in the shop's first 7 days | 6 of 10 shops | I sat in the shop and pressed the buttons. Or five old pages confirmed in one evening |
| **Day 7 retention** | At least 1 page confirmed in days 7 to 13 | 5 of 10 | The owner sent one because I messaged to ask |
| **Day 30 retention** | At least 1 page confirmed in days 30 to 36, after the first month-end | 4 of 10 | The owner sends pages but never opens the check, so approving is a habit and not a use |
| **Revenue** | PKR 1,000 in cash for one closed month | 3 of 10 new owners by 2027-01-31 | A friend, a relative or someone from Owner A's network pays. A promise. A discount |
| **Referral** | An owner brings another owner, who starts, without my asking | 1 of 10 | "I'll tell my brother." An owner who was asked for names |

**Retention counts only shops old enough to be judged.** Ten shops is a small group: one shop moves a number by 10 points, so I read these as signs, not proof.

## Numbers that protect the business

| Measure | Target | Why |
| --- | --- | --- |
| Pages accepted exactly as read | No target yet. The pilot sets the baseline | Accepting without looking also raises it. I compare it with mistakes found later |
| Review time for each closed month | Under 60 minutes, and never over 102 | At PKR 1,000 a month, 102 minutes is where the margin reaches zero ([first-price.md](first-price.md)) |
| Totals found wrong after approval | 0 | One wrong total can cost the owner a customer |

The revenue target is the stop line I set at the Idea gate: fewer than 3 of 10, and I park. The others are my co-founder's proposals, not taken from evidence.

## Where the numbers come from

- `scripts/weekly-report.ts` in `venture/product/`, from the usage rows. Definitions there and here must match.
- Revenue and referral are not in the product. I count them by hand each week.
- Review time runs from opening the review in the app to the decision. It includes time the owner spent serving a customer, and it is empty if the review was never opened there.
