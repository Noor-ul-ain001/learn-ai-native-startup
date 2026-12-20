# Solution concept

Version 2, decided by the founder on 2026-12-20 after the five step 14 prototype sessions ([prototype-sessions.md](../evidence/prototype-sessions.md)). Version 1 was confirmed the same day, before the sessions; what changed and why is in [Changes from Version 1](#changes-from-version-1). The core interaction follows the workflow the founder already chose in `decision-log.md` on 2026-12-20 (pen and copy all day, one photo of the day's page at night).

## The solution in one paragraph

For kirana owners with 1 to 3 outlets in one bazaar who keep udhaar by hand in a copy or register and use no app, Ledger Desk does the udhaar work for them instead of giving them another app to run. Each night the owner photographs the day's handwritten udhaar page. Ledger Desk turns the page into dated customer entries, keeps each customer's running total, and flags only what it cannot read or is unsure of for the owner to correct. At month-end the owner gets every customer's total and a statement to review and approve before anything is sent to a customer. The system records only what appears on the photographed page; it cannot detect an entry the owner never wrote. Pricing is still a hypothesis: PKR 1,000 per closed month is the founder's first price to test, labelled **guessed** in [first-price.md](first-price.md).

## The one core interaction

**The nightly page check:** at the end of the day, the owner takes one photo of that day's udhaar page; the page returns as dated entries beside the photo, with uncertain entries flagged; the owner corrects the flagged entries and confirms the day.

Two rules for every check, added in Version 2 from what owners did:

1. **The source is inside the check.** Each flagged check shows a crop of its own line from the photo, so the owner answers while looking at what was written, without going back to search the whole page. The full page photo stays available beside the entries ([vertical-decision.md](vertical-decision.md), test 6).
2. **A possible duplicate is a real question.** When a line repeats an earlier one, the check shows both lines side by side and asks in plain words, for example: "Did Customer 06 take Rs 500 twice today?" Keeping or removing the repeat is a comparison the owner makes, not a default they click through.

**How long it takes is not yet known.** No prototype session was timed, so "about a minute a day" is no longer stated as a target. The guessed 30 review minutes a month in [first-price.md](first-price.md) remains a guess. Time will be noted in the next sessions, and only then will a target be set.

## Why this is the riskiest interaction

1. **It is the new habit the whole service depends on.** The owner already writes udhaar in the copy and already has free khata apps available. The step 13 role-play rejected asking for voice notes at the counter because a phone is slower than the pen during a rush; the one remaining place where Ledger Desk can enter the workflow is the nightly photo. If the nightly check is confusing, slow, or asks too many questions, the owner keeps paper and nothing else in the solution matters.
2. **Review is the cost line that decides whether PKR 1,000 works.** At PKR 1,000, contribution is PKR 600 if review takes the guessed 30 minutes a month, but the break-even is about 102 minutes; at 2 hours, contribution is negative PKR 150. If the prop makes the owner answer many unclear entries every night, review time rises above that line.
3. **Trust depends on seeing what was recorded.** An owner who cannot quickly check what the photo turned into will not approve statements built on those entries. The prop tests whether owners can read the result, spot the flagged entries, and correct them without help.
4. **The other candidates are downstream or already rejected.**
   - **Month-end "three questions about unclear entries"** (the step 14 example) tests only the final review; it hides the harder step of turning a messy handwritten page into entries at all. I would challenge that as not the riskiest choice unless the nightly step is already assumed to work.
   - **Month-end statement approval or a customer dispute conversation** tests the value at the end, but only after entries are captured accurately and the owner already trusts the totals.
   - **Voice-note capture at the counter** was already rejected by the founder's step 13 buyer role-play.

## What the prop leaves out on purpose

The prop is a prop, not the MVP. It must not include:

- **Sign-in, accounts, a database, or any deploy.** One local page or artifact only.
- **Real customer data or real shop photos.** Synthetic data only: a made-up one-outlet shop with synthetic page(s) and made-up customer labels such as `Customer 01`, shaped around the evidence (20+ udhaar customers and a day's page; the exact entry count and page layout are synthetic, not measured).
- **Production AI or OCR accuracy claims.** A fixed or scripted extraction result on synthetic pages is enough to test whether the owner understands the exchange and can correct the flagged entries. Real extraction accuracy is for later steps.
- **Month-end totals, statements, customer messages, or dispute conversations.** The prop stops after one day's entries are confirmed. It leaves out automatic sending: no message reaches a customer without the owner's approval.
- **Pricing, onboarding, payments, multi-outlet consolidation, notifications, WhatsApp/SMS integration, or an app store release.**
- **Any promise that it finds entries never written.** The prop and its README must state plainly: "Only entries visible on the photographed page are recorded."

## What the prop sessions should show

A target owner should be able to:

1. Open the prop and understand what it is asking without a demo.
2. Give it a synthetic day's page.
3. Find and correct the flagged entries.
4. Confirm the day's entries and say what they think was recorded.

Record what each person **did** (hesitations, missed flags, corrections, attempts to do something the prop does not support), kept apart from what they said. Those observations, not opinions, decide what changes in Version 2 of this concept.

## Evidence used

- [problem.md](problem.md) version 5: copy-only owners' manual udhaar, month-end adding time, missed entries in a rush, disputes, and the untested price/sharing gaps.
- [synthesis-1.md](../evidence/interviews/synthesis-1.md) and [synthesis-2.md](../evidence/interviews/synthesis-2.md): what the ten interviews support and what they do not.
- [vertical-decision.md](vertical-decision.md) sections 1, 4, 5 and 6: sell the finished work, the counter-capture question, and the step 14 prototype test.
- [decision-log.md](decision-log.md), 2026-12-20 rows: the first-pilot workflow (pen and copy all day, one nightly photo) and the limited promise about never-written entries.
- [first-price.md](first-price.md): the guessed review-time line and the PKR 1,000 first price.
- [market.md](market.md) sections 1 and 3: free khata apps exist, so Ledger Desk has to be work done, not another app to run.

## Changes from Version 1

What five owners did with the prop, and what changed because of it. Full records and limits in [prototype-sessions.md](../evidence/prototype-sessions.md) section 8.

| Change in Version 2 | What owners did | Version 1 said |
| --- | --- | --- |
| Each flagged check shows a crop of its own line from the photo | Line 4 was genuinely unclear: P1 chose Rs 120, the other four chose Rs 180. P1 answered the checks before opening the page photo (the only owner whose first action was recorded) | "The prop should show the photographed page beside each extracted entry" (the whole page, beside the list, opened separately) |
| A possible duplicate becomes a plain question with both lines side by side | 5 of 5 kept line 12, a repeat of line 6, as a separate entry; no record shows anyone compared the two lines first | The duplicate was one of three checks with "Keep as a separate entry" or "Remove duplicate" |
| "About a minute a day" is no longer a target | No session was timed | "The target is that this takes about a minute a day" |

**What did not change:** the nightly page check stays the one core interaction. All five owners answered the three checks and confirmed the day, and none was recorded as stuck or asking for a feature the prop lacked. Three of five asked questions about the prototype, but what they asked was not recorded, so it can't yet change anything.

## The founder's decisions

- **Version 1 (2026-12-20, before the sessions):** the founder confirmed **the nightly page check** as the one core interaction for the step 14 prop.
- **Version 2 (2026-12-20, after the sessions):** the founder chose to show each flagged line's crop inside its check, and to make the duplicate check a real question with both lines side by side. The founder did not yet choose to set a time target, because no session was timed.

Both are recorded in `venture/docs/decision-log.md`.
