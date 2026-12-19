# Step 8 notes: The Founding Pair

**Done when:** `founders.md` clearly outlines each founder's responsibilities, the decision-making process, conflict-resolution approach, and individual time commitments. The `venture/ksor/` directory contains 20 guidelines, each with an anonymized example and a reference source; 17 of them I approved after checking each source myself (AI expert, verified against [source], or what Owner A told me, recalled, for the practice rules) and `ksor build` admits them, and the other three (4, 7, 14) stay drafts that each say what they wait on, to be finished by step 12. I have signed `review-contract.md`, and it names who must sign before a customer relies on it. Finally, NOTES.md includes a summary of completed work, evidence-based Gilsdorf evaluation, areas for improvement, and three personal reflection statements.

*Adjusted on 2026-12-19:* the first version said all 20 rules would be approved and admitted. I changed it to 17 because rule 4's source site would not load, rule 14 needs the riba sources and a lawyer, and rule 7 needs Owner A, whom I have not asked yet. See the decision log.

## What I did

- Wrote `venture/docs/founders.md` from my answers, one question at a time. I am a solo founder with an AI teammate; I own everything and decide everything. What I do best: talking to kirana owners myself, and I have seen the udhaar work done at a shop. I give about 10 hours a week; if that drops, the work goes slower. When the AI and I disagree, it writes its view with the evidence, both go in the decision log, and I decide; on big decisions (money, customers, personal data) I wait one day. Equity and agreements are for a lawyer.
- Chose Pakistan as the country the rules are written for.
- Had Claude play the domain expert first: it walked me through one made-up udhaar case and gave ten draft rules with sources, saying where it was only its judgment and where it wasn't sure.
- Created the record with `npx @panaversity/ksor@latest init ksor`. Removed ksor's five sample documents and the tool that had approved them, made `human:founder` the only approval and takedown authority, and wrote `instance.md` with the record's scope (udhaar for kirana shops with 1-3 outlets in Pakistan; not tax, not bookkeeping, not legal advice).
- Answered Claude's questions about what I saw at Owner A's shop. Three I couldn't answer (credit limits, udhaar for new customers, when customers pay) became questions for step 12. One I could: month-end totals were often wrong, which became rule 11.
- Chose the mixed route to twenty rules: law and rail rules now, practice rules corrected after step 12. Twenty draft rules, each with a made-up example and a source; `ksor build` admitted none of them while they were drafts.
- Approved 17 rules (1, 2, 3, 5, 6, 8, 9, 10, 11, 12, 13, 15, 16, 17, 18, 19, 20) after checking each source, one at a time; `ksor build` now admits 17. Rules 1, 3, 5 and 11 rest on what Owner A told me, recalled, not on a law. On rules 8 and 10 I checked only part of the sources, and the notes say which part is still unchecked. I narrowed rule 18's source to the decision log first. I did not approve rule 9 at first: the article number I gave was Claude's guess, not something I had read, so it stayed a draft with the guess marked. Later I read Article 52 myself on the Punjab Code PDF and approved it.
- Signed the founder's line of `venture/docs/review-contract.md`, version 1, which Claude drafted from the approved rules.
- Decided the step's main question: solo founder with the AI as domain expert, because I have not found an expert. After Claude argued that I hadn't looked and that five practice rules have no source, I added Owner A as a practice adviser (not yet asked).

## How the rules were approved

No human expert yet, so I am the only approval authority (`human:founder` in `venture/ksor/.ksor/governance.yaml`). Claude drafted all twenty rules as drafts and never approved one. For each rule I open its source myself; when it says what the rule says, I tell Claude in writing in the session, and Claude records my approval (`status: stable`, `ksor.approval` by `human:founder`) with a note naming what I checked.

| Date | Rules | Checked against | Build after |
| --- | --- | --- | --- |
| 2026-12-19 | 6, 12, 19 (academy rails, not laws) | 6: decision log row of 2026-12-18 and `venture/CLAUDE.md`; 12: `AGENTS.md`, DSoR door (money as exact decimals with a currency); 19: `AGENTS.md`, Multi-tenancy | 20 documents, 3 admitted |
| 2026-12-19 | 18 (a Ledger Desk decision, not a law) | Decision log row of 2026-12-18 (sell the finished work). Source narrowed to it first; "asks instead of guessing" follows from it and is my own decision | 20 documents, 4 admitted |
| 2026-12-19 | 13 (AI expert, verified against a law) | Sale of Goods Act 1930, section 9, which I opened and read myself | 20 documents, 5 admitted |
| 2026-12-19 | 15 (AI expert, verified against a platform policy) | WhatsApp Business Messaging Policy, opt-in. Giving the statement at the counter after an opt-out is my own decision | 20 documents, 6 admitted |
| 2026-12-19 | 2 (AI expert, verified against a law) | Contract Act 1872, section 11 (who is competent to contract). Putting the entry on the household adult's account, with a note of who collected it, is my own decision | 20 documents, 7 admitted |
| 2026-12-19 | 16 (AI expert, verified against a law) | PECA 2016, section 20 (false information harming a person's dignity). That reminders never threaten or shame, even when true, is my own decision | 20 documents, 8 admitted |
| 2026-12-19 | 10 (AI expert, verified against a law) | PECA 2016, section 16 (unauthorised use of identity information). Using details only for the customer's own statement is my own decision. Not yet checked: whether a personal data protection law has passed. Still needs the lawyer's review | 20 documents, 9 admitted |
| 2026-12-19 | 8 (AI expert, verified against a law) | Limitation Act 1908, section 19 (acknowledgment in writing). Not yet checked: the Electronic Transactions Ordinance 2002, for whether a message counts as writing | 20 documents, 10 admitted |
| 2026-12-19 | 9 (AI expert, verified against a law) | Limitation Act 1908, First Schedule, Article 52 (three years from delivery), which I read on the Punjab Code PDF after Pakistan Code would not load. I also read Article 85 (open accounts, only where there are reciprocal demands); which one applies is a lawyer's question | 20 documents, 11 admitted |
| 2026-12-19 | 17 (AI expert, verified against a law) | Limitation Act 1908, sections 19 and 20 and Article 52, on the Punjab Code PDF. Claude found section 20 and read it out while I had it on screen. Its proviso means a cash payment with no acknowledgment in the customer's writing doesn't restart the period; I kept the rule as written, because keeping records longer is the safe side | 20 documents, 12 admitted |
| 2026-12-19 | 1, 3, 5, 11 (Owner A's account, not law) | What Owner A told me at the shop, recalled in answer to Claude's questions and recorded below under "What Owner A told me". I first recorded it as my own observation, then corrected the label, and the four rules were re-approved with the new note. I changed rule 1 to match it (promised payment date added, items optional). One shop only, not written down at the time: to be confirmed in step 12 | 20 documents, 16 admitted |
| 2026-12-19 | 20 (AI expert, verified against a law) | Electronic Transactions Ordinance 2002, section 6 (Requirement for retention), on the National CERT PDF after Pakistan Code would not load. I added clause (c), who made, sent or received each record, to the rule. I read (c) only in part at first; Claude then found the rest of (c) in the PDF (the date and time it was generated, sent or received) while I had it on screen, and I re-approved the rule with the note corrected | 20 documents, 17 admitted |

**Refusal test (2026-12-19):** a temporary copy of rule 1 marked `stable` with `approval` by `human:intruder` made `ksor build` refuse the whole build: `ksor-approver-unauthorised`, "`human:intruder` is not in the approval authority set ... (human:founder)", nothing written. With the test file deleted, the build went back to 20 documents, 7 admitted.

## Review contract

`venture/docs/review-contract.md`, version 1, drafted by Claude from the rules approved so far. I read it and signed the founder's line on 2026-12-19 (written in by Claude on my written instruction in the session). It names who must sign before any customer relies on it: a data-protection lawyer and a qualified udhaar practice expert, neither found yet.

## Practice questions

Practice: 8/10 (step 8, 2026-12-19)

Missed: Q7 and Q10, both Domain 4, Building Universal AI Applications (4.6 The Three Governed Records). Re-read: Key concepts (KSoR, Admitted).

## Gilsdorf grades

| Area | Round 1 (out of 10) | My grade after round 1 | Round 2 (out of 10) | Final (out of 10) | Evidence |
| --- | --- | --- | --- | --- | --- |
| Correctness | 4.5 | 5 | 6 | 7.5 | Met: `founders.md` has all three sections; `ksor build` admits nothing still in draft (20 documents, 0 admitted before any approval); the review contract is signed and names who must sign before a customer relies on it. `ksor build` refuses an approval by any role but `human:founder` (refusal test above). Not met: only 17 of 20 rules are approved and admitted, against the target of 20; rules 1, 3, 5 and 11 rest on what one owner told me, recalled, and rule 7 has no source yet |
| Safety, tenant isolation, privacy | 8 | 8 | 8.5 | 8.5 | The work-checker's `secrets` and `people` checks found no key, email or phone number in `venture/ksor/knowledge`, `venture/docs` or this folder (2026-12-19). Every example is made up ("Customer 17"); Owner A is named only by role. Only `human:founder` can approve; Claude never recorded an approval except on my written say-so, and rule 9 stayed a draft while the article was the AI's guess, until I read Article 52 myself. Rule 17's note says plainly that section 20's proviso makes the rule keep records longer than the law needs. Rule 19 carries tenant isolation into the record. No product yet, so no tenant test applies. Gap: rule 14 (interest) and the data-protection half of rule 10 are the riskiest and still need the lawyer, as does whether Article 52 or 85 applies to udhaar |
| Clarity | 7.5 | 7.5 | 7.5 | 8 | Each rule has the same parts (rule, why, a made-up example, a cited source, and a note saying who approved it against what, or what is still to check). `NOTES.md` has a table of every approval. Gaps: the decision-log row for the founding team is long; several rules say "section number to be checked", which a reader can't act on until I check them |

Round 1 graded by Claude on 2026-12-19, from the evidence named. Final grades given by me on 2026-12-19, after the refusal test; Correctness stays low until all twenty rules are approved. Round 2 graded by Claude on 2026-12-19, after rules 9 and 17 were approved (12 of 20); Final grades accepted by me on 2026-12-19, after the step was adjusted to 17 of 20 and the practice rules were relabelled as Owner A's account; Correctness is not higher because those answers are recalled from one shop and three rules are still drafts.

## What I would do differently

- Talk to Owner A before writing the practice rules. Five rules (1, 3, 5, 7, 11) are drafts because I had no answer to most of the questions about how the shop works; one conversation first would have given them a source.
- Open each law on Pakistan Code before asking the AI what it says, so that my check comes first and the AI's guess second. On rule 9 it went the other way round.
- Look for a human expert or adviser from the start of the step, instead of deciding to go solo before I had tried.

## Questions for step 12 (from the rules interview)

- Do owners set a credit limit for a customer, a most they will lend? If so, how do they decide it, and what happens when a customer reaches it? (I don't know yet.)
- Does a new customer the owner doesn't know get udhaar? If so, on what terms: someone vouching for them, buying for cash first, a known address? (I don't know yet.)
- When do customers pay their udhaar: all at month-end, in small amounts when they have money, or on payday? Are payments written in the same register? (I don't know yet.)

## Questions for Owner A (practice rules 1, 3, 5, 7, 11)

One question per rule. I answered them on 2026-12-19 from what Owner A had told me at the shop; rule 7 I could not answer. Owner A has not yet been asked to be a practice adviser or to check the rules.

1. **Rule 1:** When a customer takes goods on udhaar, do you write it down at that moment, or later in the day? What do you write: date, items, amount?
2. **Rule 3:** When a customer pays part of what they owe, how do you show it: a new line, or by crossing out or changing the old amount?
3. **Rule 5:** When a customer asks what they owe, what do you show them: only the total, or every entry and payment?
4. **Rule 7:** When a customer says "I never took this", what happens to that entry? Who decides, and is it written anywhere?
5. **Rule 11:** How do you add up a customer's total at month-end, and has it ever come out wrong? How did you find out?

### What Owner A told me (recalled on 2026-12-19)

What Owner A told me at the shop, in my words, recalled on 2026-12-19 and not written down at the time; one shop only.

1. **Rule 1:** the credit is written at the moment of sale: the customer's name, the date the goods were taken, the amount, and the date the customer promises to pay. Items are not written.
2. **Rule 3:** both happen: sometimes a payment is a new line under the old entry, sometimes the old amount is crossed out and the new balance written over it.
3. **Rule 5:** both happen: sometimes the customer is told only the total, sometimes shown the whole page.
4. **Rule 7:** I don't know; Owner A never told me and I have not seen a disputed entry. Open for Owner A.
5. **Rule 11:** a running balance is written after each payment, and the last number is the total. Totals have come out wrong.

## Reflection

- **What I learned (key takeaway):** KSoR creates a safety layer between expert knowledge and AI access. Rules cannot be used until they receive human approval, ensuring that only reviewed and authorized information becomes part of the system.
- **What was hard and how I got past it:** On rule 9 I wanted to approve the AI's guess (Article 52, three years from delivery) without opening the Limitation Act myself. I left it as a draft with the guess marked, because "verified" has to mean I read the source, not that the AI said so. Later I read Article 52 myself on the Punjab Code PDF and approved it.
- **What I will learn next on my own:** I want to understand how `ksor serve` exposes approved records through an MCP interface, allowing the worker in step 18 to reference specific rules along with their document IDs and versions.
