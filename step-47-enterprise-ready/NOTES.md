Done when: three kinds of bigger buyer have their questions answered or listed as gaps, people from one company can only join that company, and there is a demo that can't touch real data.

# Step 47 notes: Enterprise Ready

**This step is not done.** Drafted by my co-founder on 2026-12-31, including the "Done when" sentence, waiting for my review.

## What is ready

- Added 2026-12-31: `venture/docs/enterprise/` and `venture/docs/product/`.

## What isn't, and what we found

- Company sign-in (SSO) is built, tested and **off** (`venture/docs/enterprise/company-sign-in.md`). No real provider was tried, and there is no page to set it up.
- **The nightly demo shop** was built on 2027-01-02 (`src/platform/demo-shop.ts`, 8 tests). It runs from GitHub, because Cloudflare's five free schedules are used. It isn't switched on: that needs a shop, a secret and a variable from me (`venture/docs/enterprise/demo.md`).
- I have talked to no bigger buyer.
- **Decided on 2027-01-01 by my co-founder, at my request ("as a founder act krk complete kro"). I have not reviewed it one by one:** nothing for bigger buyers now. New people from a company sign-in start as viewers, which the code already did.
- **My own choice, later on 2027-01-01** (from options, after my co-founder's proposal): nothing more for bigger companies until one asks. On 2027-01-02 I made one exception, the demo shop, because I can show it to N03 too. New people starting as viewers is still not reviewed.

## Gilsdorf grades (my co-founder's proposal, 2027-01-01; not accepted by me yet)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 6.5/10 | Company sign-in is tested and off. |
| Completeness | 4/10 | No real provider, no demo shop, no bigger buyer. |

## What I would do differently

Proposed by my co-founder, not agreed by me yet: talk to one bigger buyer before building the sign-in.

## Practice

Mine to do.

## Reflection

Mine to write.

## What only I can do

1. Review the decision to wait. My own evidence is about small shops.
2. Switch the demo shop on (`venture/docs/enterprise/demo.md`).
3. If a buyer asks: turn the sign-in on and try it with a real provider.
4. Practice, commit, tag `step-47-done`, push.
