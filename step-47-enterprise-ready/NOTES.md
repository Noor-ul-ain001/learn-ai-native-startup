Done when: three kinds of bigger buyer have their questions answered or listed as gaps, people from one company can only join that company, and there is a demo that can't touch real data.

# Step 47 notes: Enterprise Ready

**Status: I tagged this step on 2027-01-02, with parts of it still open.** They are under "What isn't" below. Drafted by my co-founder on 2026-12-31, including the "Done when" sentence. I accepted its grades and decided to tag it; I haven't said that I reviewed every line.

## What is ready

- Added 2026-12-31: `venture/docs/enterprise/` and `venture/docs/product/`.

## What isn't, and what we found

- Company sign-in (SSO) is built, tested and **off** (`venture/docs/enterprise/company-sign-in.md`). No real provider was tried, and there is no page to set it up.
- **The nightly demo shop** was built on 2027-01-02 (`src/platform/demo-shop.ts`, 8 tests). It runs from GitHub, because Cloudflare's five free schedules are used. Switched on the same day: I made the shop, and my co-founder set the secret and the variable on GitHub at my request. First run on GitHub: 80 seconds, the four customers' totals right, the other shops' 12 entries unchanged (`venture/docs/enterprise/demo.md`).
- I have talked to no bigger buyer.
- **Decided on 2027-01-01 by my co-founder, at my request ("as a founder act krk complete kro"). I have not reviewed it one by one:** nothing for bigger buyers now. New people from a company sign-in start as viewers, which the code already did.
- **My own choice, later on 2027-01-01** (from options, after my co-founder's proposal): nothing more for bigger companies until one asks. On 2027-01-02 I made one exception, the demo shop, because I can show it to N03 too. New people starting as viewers is still not reviewed.

## Gilsdorf grades (proposed by my co-founder, accepted by me on 2027-01-02)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 7/10 | The demo shop ran on GitHub with the right totals and left the other shops alone. Company sign-in is tested and off. |
| Completeness | 6/10 | The demo shop is there. No real sign-in provider was tried, and no bigger buyer was talked to. |

## What I would do differently

Proposed by my co-founder, agreed by me on 2027-01-02: talk to one bigger buyer before building the sign-in.

## Practice

Practice: 10 of 10

As I reported it in chat on 2027-01-02: all correct.

## Reflection

My own answers, given in chat on 2027-01-02; my co-founder asked the questions, listed points to choose from and tidied the wording.

- **What I learned:** ek cheez do kaam kar sakti hai. Demo dukaan banana theek tha, kyunke N03 ko bhi dikha sakungi.
- **What was hard, and how I got past it:** koi bara khareedar nahi mila, kisi asli se baat nahi hui. Yeh abhi hal nahi hui.
- **What I will learn next on my own:** demo dikhana. Pehla qadam: kal (2027-01-03) N03 ko dikhane se pehle khud chala kar dekhungi.

## What only I can do

1. Review the decision to wait. My own evidence is about small shops.
2. If a buyer asks: turn the sign-in on and try it with a real provider.
3. Practice, commit, tag `step-47-done`, push.
