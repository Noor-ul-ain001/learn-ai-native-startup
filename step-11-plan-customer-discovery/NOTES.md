Done when: I have a written discovery plan (target profile, hand-written-then-audited interview guide, outreach plan, consent script, and an anonymized tracker) that is ready to use in step 12 without exposing any real person's details.

Route: On my own
Hours: in class 0 · at home 2 · with real people 0 · total 2

# Step 11 notes: Plan Customer Discovery

## What I did

- Created `venture/docs/discovery/target-profile.md` from `venture/docs/vertical-decision.md`, `venture/docs/problem.md`, and `venture/docs/market.md`. It defines the primary persona (kirana owner-operator, 1-3 outlets, copy-only udhaar, beachhead in one bazaar/neighbourhood), where to reach them in person and online/by phone, and a priority order for who to reach first with reasons. It also includes a secondary influencer persona (family helper who assists with the phone) marked optional and not counted toward the 10-owner stop line. No real person or company names are included.
- Created `venture/docs/discovery/interview-guide.md`. It includes a manual draft (written before audit) of 10 questions mapped to the three riskiest assumptions in `venture/docs/problem.md`, a Claude audit table (flagging leading/future/broad/socially-desirable issues and suggesting rewrites), and a revised v2 guide with documented changes plus two probes. The guide contains no pitch, no product name, and no future-facing "would you use/pay" questions. On 2026-12-20 I accepted all of the audit's suggestions, so the revised guide is the version in use.
- Created `venture/docs/discovery/outreach.md` with short channel-specific messages (in-person, WhatsApp/phone after introduction, local shopkeeper WhatsApp group via introduction, wholesaler/distributor referral) asking for 20 minutes to learn how udhaar is handled today (not to sell). It includes a follow-up cadence of at most two follow-ups and a rule that real contact details stay outside the repo.
- Created `venture/docs/discovery/consent.md` with a consent script to say before every interview (who I am, why, 20 minutes, notes/recording only with permission, anonymization, can skip/stop anytime).
- Created `venture/evidence/discovery-tracker.csv` with the required columns only: `interview_id,role,segment,company_size_band,channel,status,date`. No rows and no personal-data columns (no name, email, phone, company name, address).

## Dr. Gilsdorf rounds

Round 1 (self, 2026-12-20): 7.5/10. The required discovery files exist and the tracker is anonymized, but the interview guide's audit revisions were still pending founder confirmation and the guide had not yet been rehearsed. Evidence: `venture/docs/discovery/target-profile.md`, `interview-guide.md` (manual draft + audit table + revised v2), `outreach.md`, `consent.md`, `venture/evidence/discovery-tracker.csv` (headers only).

Round 2 (self, 2026-12-20): 8.5/10. Founder accepted all audit suggestions; the guide now records the manual draft, audit findings, and applied revisions. One rehearsal done (see "Interview rehearsal" below): no future or pitch questions were asked, but three follow-ups were leading or forced-choice, only 9 of the guide's 19 questions fit in about 20 minutes, and the last question (Q10) got no answer. Those gaps were closed the same day: step 11's main decision is in `venture/docs/decision-log.md`, the missed practice question's number and domain are in "Practice" below, and the commit, `step-11-done` tag and push are done in GitHub Desktop. Evidence: `venture/docs/discovery/interview-guide.md` (accepted/revised), the rehearsal section below.

## Interview rehearsal (2026-12-20)

A rehearsal, not an interview: nothing in it is evidence about real owners. I played a busy, polite, not-very-interested kirana owner (1 shop, udhaar in a copy, customers coming in), and Claude asked the questions as the interviewer, so the questions reviewed here are Claude's. (The step's prompt has it the other way round, with me asking.) It stopped after 9 questions when the "owner" said customers were coming.

**What was asked, mapped to the revised guide's numbering:**

| # | Guide question | Asked as | Past or future? | Problem |
| --- | --- | --- | --- | --- |
| 1 | Q1 | Customers on udhaar at end of last month | Past | None. Answer was an estimate ("25, 30 honge") |
| 2 | Q3 | Time to add up last month, which day, who | Past | None |
| 3 | Q4 | "Us shaam ... kisi customer ka total ghalat nikla ya do dafa jorna para?" | Past | Yes/no that suggests the answer. Better: "Us shaam jorte waqt kya kya hua?" then "kitne customers ke saath?" |
| 4 | Q5 | The one remembered best: how big the difference, where the mistake was | Past | None |
| 5 | Q6 | Did a customer object last month, what happened | Past | None |
| 6 | Q7 | "Copy mein kuch saaf nahi tha, ya ... rishta bachane ke liye chhor diye?" | Past | Forced choice that offers a flattering reason ("rishta bachane"). The guide's open Q7 is better: "Copy kholi to kya nikla? Phir kaise faisla kiya ke kitna lena hai?" |
| 7 | Not in the guide | How the customer knew, on the day of the sale, what was written | Past | Lists options (told, shown, wrote himself). Ask open first: "Us din customer ko kaise pata chala ke kitna likha gaya?" |
| 8 | Q19 | Last photo of a copy page sent on WhatsApp, to whom, why | Past | None |
| 9 | Q10 | What do you pay someone for monthly, how much | Present | Gave examples (helper, electrician, mobile package) before the owner answered, against the guide's "examples only if unclear". No answer: the rehearsal ended |

**Not asked:** Q2a, Q2b, Q8, Q9, Q11 to Q18. Assumption 2 got one question (Q10) and no answer; assumption 3 got only Q19, and its answer (a page sent to a brother) is family, which doesn't count toward the threshold.

**Opinion or future questions:** none.

**What the rehearsal suggests for the guide (to test, not evidence):**
- About 20 minutes with customers coming in fits about 9 questions, not 19. Decide which questions are a must for each assumption, and ask Q10 to Q14 early enough that they get answered.
- The rehearsed dispute was about an entry the customer didn't accept ("yeh wali cheez maine itni nahi li"), not about adding. Question 7 above, about how a customer learns what was written, isn't in the guide yet; adding it is my decision.

## What I would do differently

- Write the interview guide on paper first, then audit it immediately while the assumptions are fresh; this catches "future/pitch" wording early.
- Keep the contact list in a private place from day one and use interview IDs everywhere in repo files to avoid accidental personal-data leaks.
- Rehearse the guide out loud before real interviews; vague answers need probes, and the hardest part is staying quiet instead of pitching.

## Practice

Practice: 9/10 (step 11, answered by the founder before opening the answers)
Missed: Q7 (which kinds of question an audit of the interview guide should flag); Domain 2, Idea Validation and Customer Discovery (2.4 Customer Discovery and Prototypes)

## Reflection

- What I learned: A good discovery plan is not a sales script. The useful questions ask about the last time something happened (time, wrong totals, disputes, records shown), because stories give evidence and polite opinions do not.
- What was hard, and how I got past it: It was hard to avoid slipping into solution/pitch language and to keep questions specific but not leading. I got past it by drafting the guide manually, auditing each question against leading/future/broad/socially-desirable risks, and rewriting the weak ones around past events.
- What I will learn next on my own: How to run the first real interviews calmly, use probes without pushing, and record evidence in anonymized notes right after each conversation.