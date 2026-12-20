# Interview guide (step 11)

**Status:** Manual draft provided by the founder. Audited by Claude on 2026-12-20. Founder decision: **accepted all audit suggestions** (2026-12-20). Revised guide below is the version to use.

## What this guide tests

The three riskiest assumptions from `venture/docs/problem.md` (ranked by cost of being wrong):
1. Other owners in the bazaar have the same problem as the one observed shop.
2. Owners will pay a monthly price to have it done.
3. Owners will let an outside service hold their udhaar records.

## Manual draft (written by the founder, before audit)

### Assumption 1: Other owners in the bazaar have the same problem as the one observed shop

It passes if 6 of 10 owners have 20 or more customers on udhaar, and either spent an hour or more on last month's totals or had at least one disputed total last month.

1. Pichle mahine ke aakhir mein udhaar par kitne customers the?
   At the end of last month, how many customers were on udhaar?
2. (new) Kal udhaar ki kitni entries likhi thin? Pichle hafte koi din is se zyada ya kam tha?
   How many udhaar entries did you write yesterday? Was any day last week busier or quieter?
3. Pichle mahine ke aakhir mein hisaab jorne mein kitna waqt laga? Kis din kiya, aur kis ne kiya?
   How long did adding up last month's totals take? Which day, and who did it?
4. Pichle mahine kitne customers ke totals mein se kitne ghalat nikle? Kaise pata chala?
   Last month, how many totals came out wrong, out of how many? How did you find out?
5. Aakhri dafa jab total ghalat nikla, woh kaise ghalat hua? Kitne ka farq tha?
   The last time a total came out wrong, how did it happen? How big was the difference?
6. Pichle mahine kisi customer ne apne total par aitraaz kiya? Phir kya hua? Aakhir mein kitne par baat bani?
   Did a customer dispute their total last month? What happened? What amount did you settle on?
7. (new) Us waqt jo farq aap ne chhora, woh kyun chhora?
   The difference you gave up that time: why did you give it up? (This tests objection 4: was it lost money, or goodwill the owner chose to give?)
8. Pichle mahine kitne customers ne waqt par paise nahi diye? Kitni raqam abhi tak baqi hai, aur kab se?
   Last month, how many customers didn't pay on time? How much is still unpaid, and since when? (This tests whether late payment is the bigger pain.)
9. (new) Aakhri dafa hisaab jorte waqt kya istemal kiya: calculator, ghar ka koi fard, phone ki koi app, ya sirf copy?
   The last time you added up the totals, what did you use: a calculator, someone in the family, an app on your phone, or only the copy? (This tests objection 2, that free tools already solve it.)

### Assumption 2: Owners will pay a monthly price to have it done

It passes if 5 of 10 owners name a monthly price unprompted. Never ask "aap kitna denge?" (how much would you pay?). Ask these last in the interview.

10. Dukaan ke kis kaam ke liye aap is waqt har mahine kisi ko paisa dete hain? Kitna?
    What do you pay someone every month for the shop today? How much?
11. Aakhri dafa kisi naye kaam ke liye paisa dena kab shuru kiya? Kaise faisla hua?
    When did you last start paying for something new? How did you decide?
12. (new) Aakhri dafa kisi kaam ke liye paisa dena band kiya: kya tha, aur kyun band kiya?
    The last time you stopped paying for something, what was it, and why did you stop?
13. (new) Kabhi hisaab-kitaab ke kaam ke liye kisi ko paisa ya kuch diya, jaise munshi, accountant, ya koi rishtedaar? Aakhri dafa kab?
    Have you ever paid anyone for bookkeeping, such as a munshi, an accountant or a relative? When was the last time?
14. (new) Aakhri dafa kisi ne aap ko dukaan ke liye koi service bechne ki koshish ki: kya li, kya nahi li, aur kyun?
    The last time someone tried to sell you a service for the shop, what did you take, what did you turn down, and why?

### Assumption 3: Owners will let an outside service hold their udhaar records

It passes if 5 of 10 owners showed or gave their records to someone outside the family in the past year.

15. Aakhri dafa apna udhaar ka hisaab ghar se bahar kisi ko kab dikhaya ya diya? Kis ko, aur kyun?
    When did you last show or give your udhaar record to someone outside the family? To whom, and why?
16. Aakhri dafa kisi ne hisaab maanga aur aap ko sochna para ke dikhana hai ya nahi: kya hua?
    The last time someone asked to see your accounts and you had to think about whether to show them, what happened?
17. (new) Udhaar ki copy abhi kahan rakhi hoti hai, aur kaun kaun us mein likhta ya dekhta hai?
    Where is the udhaar copy kept now, and who writes in it or looks at it?
18. (new) Aakhri dafa wholesaler ke saath hisaab milaya: kaise kiya, kis ne kis ka record dekha?
    The last time you reconciled with your wholesaler, how did you do it, and who looked at whose records?
19. (new) Aakhri dafa dukaan ka koi bill, hisaab ya copy ke page ki photo WhatsApp par kisi ko bheji: kis ko, aur kyun?
    The last time you sent a bill, an account or a photo of a copy page to someone on WhatsApp, who was it and why?

## Claude audit (2026-12-20)

Audit rules: leading, future-facing, too broad, or likely to get a socially desirable answer. Also checks assumption coverage and that nothing pitches the idea.

| # | Question (short) | Leading? | Future? | Too broad? | Socially desirable risk? | Suggested rewrite (about the last time) | Accept / Reject |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Customers on udhaar at end of last month | No | No | No | Low | Good as-is. Keep the time anchor ("last month-end"). | Accept |
| 2 | Entries yesterday / busier day last week | No | No | Slightly (two parts) | Low | Split: ask yesterday first; probe for busiest/quieter day last week. | Accept |
| 3 | How long adding up took, which day, who | No | No | Slightly (3 parts) | Low (may round down) | Keep. Ask one part at a time. | Accept |
| 4 | How many totals wrong out of how many; how found out | No | No | No | Medium (may under-report mistakes) | Add "kis ko pata chala pehle — aap ko ya customer ko?" | Accept |
| 5 | Last wrong total: how, how big difference | No | No | No | Low | Strong past question. Keep. | Accept |
| 6 | Dispute last month: what happened, settled amount | No | No | Slightly (3 parts) | Medium (may defend fairness) | Keep sequence; let them tell the story. | Accept |
| 7 | Why gave up the difference | Slightly (assumes gave up) | No | No | High (may justify as generosity) | Reframe: "Aakhri dafa jab farq nikla, aap ne kaise faisla kiya ke kitna lena hai?" | Accept |
| 8 | How many didn't pay on time; how much unpaid; since when | No | No | Slightly (3 parts) | Medium (sensitive) | Keep. Ask one part at a time. | Accept |
| 9 | Last time adding totals: calculator/family/app/only copy | Slightly (menu nudges) | No | No | Low | Open first: "Aakhri dafa hisaab jorte waqt kya kya istemal kiya?" Offer examples only if unclear. | Accept |
| 10 | What you pay someone monthly for the shop; how much | No | No | No | Medium (money/privacy) | Keep. Non-judgmental tone. | Accept |
| 11 | Last time started paying for something new; how decided | No | No | No | Low | Keep. | Accept |
| 12 | Last time stopped paying for something; why | No | No | No | Low | Keep. | Accept |
| 13 | Ever paid anyone for bookkeeping (examples) | Slightly (examples can lead) | No | No | Medium (may feel judged) | Open first: "Aakhri dafa dukaan ke hisaab-kitaab mein kisi ki madad li to kis ki, aur kya diya/liya?" Then clarify if paid. | Accept |
| 14 | Last time someone tried to sell you a service | No | No (past) | Slightly (3 parts) | Low | Reframe to avoid pitch feel: "Aakhri dafa kisi ne dukaan ke kaam ke liye koi madad ya service pesh ki? Kya liya, kya mana kiya, kyun?" | Accept |
| 15 | Last time showed/gave udhaar record outside family | No | No | No | Medium (trust) | Keep. | Accept |
| 16 | Last time asked to see accounts and had to decide | No | No | No | High (may claim openness) | Keep. | Accept |
| 17 | Where copy kept now; who writes/looks | No | No (current) | Slightly (2 parts) | Medium | Make concrete/past: "Aaj ya kal udhaar ki copy kahan rakhi thi, aur aakhri dafa kis ne us mein likha ya dekha?" | Accept |
| 18 | Last time reconciled with wholesaler | No | No | No | Low | Keep. | Accept |
| 19 | Last time sent bill/account/copy photo on WhatsApp | No | No | No | Low | Keep. | Accept |

## Extra checks

- **Assumption 1 (others have the problem):** Tested by Q1-Q9. Strong coverage (count, frequency, time, wrong totals, disputes, loss/goodwill, late payment, current tools). OK.
- **Assumption 2 (will pay):** Tested by Q10-Q14. Real past spending behavior; no "would you pay / kitna denge?". OK.
- **Assumption 3 (will share records):** Tested by Q15-Q19. Real record-sharing behavior (showed/gave, hesitation, access, wholesaler reconciliation, WhatsApp sharing). OK.
- **Pitches the idea?** No product name, no "Ledger Desk", no app, no AI, no price offer, no solution described. OK.
- **Future-facing questions?** None. OK.
- **Length note:** 19 questions is long for 20 minutes. Core 10: Q1,3,4,5,6,8,10,11,15,16. Use the rest as follow-ups as time allows.

## Two probes for moments people deflect (added)

1. **Vague/deflecting answer ("bas theek hai", "koi masla nahi"):** "Mujhe pichli dafa ka waqia sunayen — kab hua, kya hua, phir aap ne kya kiya?"  
   (Tell me about the last time — when was it, what happened, what did you do then?)
2. **Jumps to a solution or general opinion ("app chahiye", "sab aise hi karte hain"):** "Aap ne yeh masla hal karne ke liye ab tak kya try kiya? Us ka kya hua?"  
   (What have you tried so far to handle this? What happened?)

## Revisions after audit (applied)

**Founder decision:** Accepted all audit suggestions on 2026-12-20. The revised guide below applies them.

Changes applied:
- **Q2:** split into Q2a/Q2b (yesterday first; busiest/quieter day last week as follow-up).
- **Q4:** added who noticed first (owner or customer).
- **Q7:** reframed to remove assumption that difference was "given up" and reduce justification; now asks how they decided what amount to accept.
- **Q9:** made open-first; examples only if unclear.
- **Q13:** made open-first (who helped with bookkeeping and what was given/taken), then clarify if paid.
- **Q14:** reframed to remove "sell you a service" phrasing; asks about help/service offered.
- **Q17:** made concrete/past ("today or yesterday, where was the copy kept; last time who wrote/looked").
- **Q3, Q6, Q8:** kept but noted to ask one part at a time.
- **Probes:** added the two deflection probes.

## Revised guide (confirmed, after audit)

Ask in a calm, non-judgmental tone. Ask one part at a time. Do not pitch. Ask money questions (10-14) last.

### Assumption 1: Other owners in the bazaar have the same problem as the one observed shop

1. Pichle mahine ke aakhir mein udhaar par kitne customers the?
   (At the end of last month, how many customers were on udhaar?)
2a. Kal udhaar ki kitni entries likhi thin?
   (How many udhaar entries did you write yesterday?)
2b. Pichle hafte sab se busy din kaunsa tha — us din kitni entries thin?
   (Which day last week was busiest — how many entries that day?)
3. Pichle mahine ke aakhir mein hisaab jorne mein kitna waqt laga? Kis din kiya, aur kis ne kiya?
   (How long did adding up last month's totals take? Which day, and who did it?)
4. Pichle mahine kitne customers ke totals mein se kitne ghalat nikle? Kaise pata chala — aap ko pehle ya customer ko?
   (Last month, how many totals came out wrong, out of how many? How did you find out — did you notice first, or the customer?)
5. Aakhri dafa jab total ghalat nikla, woh kaise ghalat hua? Kitne ka farq tha?
   (The last time a total came out wrong, how did it happen? How big was the difference?)
6. Pichle mahine kisi customer ne apne total par aitraaz kiya? Phir kya hua? Aakhir mein kitne par baat bani?
   (Did a customer dispute their total last month? What happened? What amount did you settle on?)
7. Aakhri dafa jab farq nikla, aap ne kaise faisla kiya ke kitna lena hai?
   (The last time there was a difference, how did you decide what amount to accept?)
8. Pichle mahine kitne customers ne waqt par paise nahi diye? Kitni raqam abhi tak baqi hai, aur kab se?
   (Last month, how many customers didn't pay on time? How much is still unpaid, and since when?)
9. Aakhri dafa hisaab jorte waqt kya kya istemal kiya?
   (The last time you added up the totals, what did you use?) *(If unclear: calculator, someone in the family, an app on your phone, or only the copy?)*

### Assumption 2: Owners will pay a monthly price to have it done

10. Dukaan ke kis kaam ke liye aap is waqt har mahine kisi ko paisa dete hain? Kitna?
    (What do you pay someone every month for the shop today? How much?)
11. Aakhri dafa kisi naye kaam ke liye paisa dena kab shuru kiya? Kaise faisla hua?
    (When did you last start paying for something new? How did you decide?)
12. Aakhri dafa kisi kaam ke liye paisa dena band kiya: kya tha, aur kyun band kiya?
    (The last time you stopped paying for something, what was it, and why did you stop?)
13. Aakhri dafa dukaan ke hisaab-kitaab mein kisi ki madad li to kis ki, aur kya diya/liya? (Agar paisa diya to kitna, kab?)
    (The last time you got help with the shop's accounts, who helped and what was given/taken? If you paid, how much and when?)
14. Aakhri dafa kisi ne dukaan ke kaam ke liye koi madad ya service pesh ki? Kya liya, kya mana kiya, aur kyun?
    (The last time someone offered help or a service for the shop's work, what did you take, what did you turn down, and why?)

### Assumption 3: Owners will let an outside service hold their udhaar records

15. Aakhri dafa apna udhaar ka hisaab ghar se bahar kisi ko kab dikhaya ya diya? Kis ko, aur kyun?
    (When did you last show or give your udhaar record to someone outside the family? To whom, and why?)
16. Aakhri dafa kisi ne hisaab maanga aur aap ko sochna para ke dikhana hai ya nahi: kya hua?
    (The last time someone asked to see your accounts and you had to think about whether to show them, what happened?)
17. Aaj ya kal udhaar ki copy kahan rakhi thi, aur aakhri dafa kis ne us mein likha ya dekha?
    (Today or yesterday, where was the udhaar copy kept, and who last wrote in it or looked at it?)
18. Aakhri dafa wholesaler ke saath hisaab milaya: kaise kiya, kis ne kis ka record dekha?
    (The last time you reconciled with your wholesaler, how did you do it, and who looked at whose records?)
19. Aakhri dafa dukaan ka koi bill, hisaab ya copy ke page ki photo WhatsApp par kisi ko bheji: kis ko, aur kyun?
    (The last time you sent a bill, an account or a photo of a copy page to someone on WhatsApp, who was it and why?)

### Probes (use when needed)

- **Vague/deflecting ("bas theek hai", "koi masla nahi"):** "Mujhe pichli dafa ka waqia sunayen — kab hua, kya hua, phir aap ne kya kiya?" (Tell me about the last time — when was it, what happened, what did you do then?)
- **Jumps to a solution/opinion ("app chahiye", "sab aise hi karte hain"):** "Aap ne yeh masla hal karne ke liye ab tak kya try kiya? Us ka kya hua?" (What have you tried so far to handle this? What happened?)

### Assumption coverage (final)

- **Assumption 1:** Q1, Q2a, Q2b, Q3, Q4, Q5, Q6, Q7, Q8, Q9.
- **Assumption 2:** Q10, Q11, Q12, Q13, Q14.
- **Assumption 3:** Q15, Q16, Q17, Q18, Q19.