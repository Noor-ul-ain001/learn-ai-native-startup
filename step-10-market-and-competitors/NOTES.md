# Step 10 notes: Market and Competitors

**Done when:** `venture/docs/market.md` provides a structured competitive analysis covering four competitor categories, highlighting the strongest advantage of each. It includes publicly available customer complaints with supporting links, a bottom-up market sizing calculation with sources for every assumption, an overview of key decision-makers, and three relevant market trends, and a road to scale that works back from my target valuation to the customers it needs and compares them with my SAM. NOTES.md documents the completed activities, Gilsdorf's evidence-based evaluation, improvements for future work, and three reflection statements.

## Road to scale: my guess, before the AI's prompt

Written by me on 2026-12-19, before instruction 6's prompt. Items 2 and 3 are as I wrote them. For item 1 I first didn't know, then chose from four sizes offered in the session (Rs 50 crore, Rs 5-10 crore, Rs 500 crore or my own). My item 3 still uses the Rs 50 crore example, because I wrote it before choosing.

1. **Target valuation:** "Mujhe 7-10 saal me 70,000 dukaanen nahi chahiye, mujhe ek mazboot, munafa dene wala karobar chahiye. 500-1,000 dukaanen, Rs 5-10 crore valuation, ye mera asli nishana hai. Main bara venture-scale jhoot nahi bolna chahti, main chhota lekin chalney wala kaam banana chahti hoon." In English: a strong, profitable business with 500 to 1,000 shops and a Rs 5-10 crore valuation in 7 to 10 years, not a venture-scale story.
2. **Revenue multiple:** 3 times revenue. "Ye SaaS nahi hai, ye haath se ki hui service hai. Is me koi tech moat nahi hai, owner chhor kar ja sakta hai, is liye 10x ya 15x jaisa software wala multiple nahi milega. Service business ko 2x-4x hi milta hai." In English: it is a service, with no tech moat and owners who can leave, so software multiples don't apply.
3. **Can the market carry it?** "Nahi, is model se nahi." At Rs 50 crore: Rs 16.6 crore a year, about 6,900 shops at Rs 2,000 a month; my bazaar has 20 shops, so I would need 100+ bazaars, a higher price or a different model.

## What I did

- Mapped competitors in four tiers in `venture/docs/market.md`: five khata apps (Rupin, formerly Udhaar Book; DigiKhata; Easy Khata; Ok Khata; Khatabook), the copy and doing nothing, possible acquirers and B2B ordering apps that could move in. Each with who it serves, how it charges and a link; anything without a source is marked unconfirmed.
- Heard each competitor's strongest case from its best salesperson. The strongest is the copy itself, and free apps mean Ledger Desk can't win as another free app.
- Grouped complaints from App Store reviews (reliability, trust, control) without copying any reviewer's name. Google Play was not checked, so these are leads.
- Sized the market bottom-up with seven stated, sourced and challenged assumptions. Headline: SOM of about 6 shops in my bazaar. The weakest assumptions are 800,000 kiryana stores, one shop's Rs 1,200 loss and half of owners paying.
- Wrote who decides (the owner alone, as far as one shop shows) and three trends: no data-protection law yet (headwind), Raast QR payments (mostly headwind), mobile broadband (tailwind).
- Wrote my road-to-scale guess here before the prompt, then section 6: Rs 5-10 crore, 3 times revenue, about 700 to 1,400 shops, 116 to 232 bazaars, growth by referral. Verdict: a strong, profitable company in a smaller market.
- Talked it through in a role-play of Rupin, and narrowed my beachhead to owners who keep a copy and use no app. Recorded two decisions in `venture/docs/decision-log.md`.

## Gilsdorf grades

| Area | Round 1 (out of 10) | Round 2 (out of 10) | Final (out of 10) | Evidence |
| --- | --- | --- | --- | --- |
| Correctness | 7 | 7.5 | 8 | Every number and competitor claim in `market.md` has a link, and each link was opened before it went in. Weak spots are named, not hidden: the 800,000 kiryana figure is a 2020 essay, the loss is one shop's recalled number, reviews are US App Store only, and my "free apps aren't used" is marked as a belief |
| Safety, tenant isolation, privacy | 9 | 9 | 9 | No reviewer's name or developer contact copied; Owner A is anonymized; no customer data. Search queries never named me, my bazaar or Owner A |
| Clarity | 8 | 8 | 8.5 | Six sections, each in tables, with "what this means" lines and my verdict in my own words. Long; section 3's SOM is changed by the later beachhead note, which a reader has to find at the end |

Round 1 graded on 2026-12-19, from the evidence named. Round 2 on 2026-12-19, after the narrower beachhead was carried into `vertical-decision.md` and `venture/CLAUDE.md`, so every file now names the same beachhead.

In short, round 2: Correctness 7.5/10, Safety 9/10, Clarity 8/10. Final grades given by me on 2026-12-19: Correctness 8/10, Safety 9/10, Clarity 8.5/10.

## What I would do differently

- **Check both app stores before writing the complaint section.** I grouped complaints from the US App Store only and left Google Play unchecked, so the complaint pattern is a lead, not a finding. Next time I would pull reviews from both stores, and from the Pakistani listings, before grouping anything.
- **Look for a second source for every market number.** The 800,000 kiryana stores figure comes from one 2020 essay, and the Rs 1,200 monthly loss is one shop's recalled number. I would look for a government, association or wholesaler source for the store count, and measure the loss in step 12 instead of quoting a single recollection.
- **Fix the road-to-scale guess before writing section 6.** My item 3 still worked from the Rs 50 crore example after I had chosen Rs 5-10 crore, so the file had to be read to the end to see which size won. I would write the target first, then the arithmetic that follows from it.
- **Write the beachhead down before sizing the market.** The SOM in section 3 was overtaken by the narrower beachhead I chose later in the same step. Sizing a market I then narrow wastes the work; deciding who I serve first, then sizing that, would have saved a round.
- **Ask a competitor's salesperson what they would do against me, earlier.** The Rupin role-play only became useful once I let it argue hard for free apps. Doing that before I wrote my positioning would have changed the positioning the first time.

## Practice questions

Practice: 10/12 (step 10, 2026-12-19)

Missed: Q4 and Q8, both Domain 2, Idea Validation and Customer Discovery (2.3 Problem Hypotheses and Markets); re-read Key concepts (indirect competitors, and trends as tailwind or headwind).

## Reflection

- **What I learned (key learning):** Tracking udhaar is already free in Pakistan, and the strongest competitor isn't an app but the owner's own copy. So I will serve only owners who keep a copy and use no app.
- **What was hard and how I got past it:** The hardest part was the Rupin role-play: against a free app and QR payments, a Rs 2,000 service looked weak. Instead of keeping the beachhead broad, I narrowed it, without waiting for step 12.
- **What I will learn next on my own:** In step 12, test how many of the bazaar's 20 shops keep only a copy, and why owners who tried an app stopped using it.
