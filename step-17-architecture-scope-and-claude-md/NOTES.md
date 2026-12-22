Done when: `venture/product/CLAUDE.md` (under 120 lines), `venture/product/spec.md` with at least eight failure cases, `venture/product/docs/architecture.md` mapped onto the four layers and the book's six layers with KSoR, SSoR and DSoR marked slice or later, `venture/product/docs/sessions/template.md` and `log.md`, `venture/docs/scope.md` with an evidence rule and at least five non-goals, one feature refused by the evidence rule in `venture/docs/decision-log.md`, `venture/docs/data-permission.md` with the data list and pending redacted permission replies, my slice decision in the decision log, and this `NOTES.md` with what I did, my Gilsdorf grades and evidence, what I would do differently, my practice score and the domains of any misses, and three reflection lines in my own words.

# Step 17 notes: Architecture, Scope and CLAUDE.md

## Three candidate slices and my choice

Written from my step 13-15 records in the step 17 session on 2026-12-22; my choice is in `venture/docs/decision-log.md`.

| Candidate | Outcome a customer pays for | What it leaves out |
| --- | --- | --- |
| **A. Nightly page check plus month-end close** (chosen) | One month of udhaar kept and closed for one copy-only kirana shop, one outlet: the owner photographs each day's page, corrects flags and confirms the day, then approves or rejects every customer's statement at month-end. | Sending anything to customers, automatic reminders, post-confirmation corrections and dispute accounting (rules 4 and 7 are drafts), multi-outlet, voice notes, a customer app, tax/payroll, bank matching. |
| **B. Month-end batch close from photographed pages** | One closed month from all of the month's pages photographed in one sitting at month-end: extraction, flags, owner corrections, customer totals and owner-approved statements. | The nightly habit and day-by-day confirmation; it batches many uncertain pages into one month-end review, which risks more review time and unresolved pages just before the deadline. |
| **C. Dispute proof pack for one customer** | A dated statement pack for one disputed customer, built from that customer's page entries and payments, confirmed by the owner and used to settle the dispute. | The whole-month close for every customer, the nightly habit, and a predictable monthly subscription; revenue would be per dispute and it does not deliver the month-end job the founder chose to sell. |

**My choice: A. Nightly page check plus month-end close.** Logged 2026-12-22 in `venture/docs/decision-log.md` with options A, B and C, who decided (Me) and what would change it.

## What I did

- Read the step 17 instructions, the Universal AI Application guide, the approved and draft KSoR rules, the Idea gate, solution concept, review contract, decision log, and step 16's product files. Checked `venture/ksor/knowledge/rules/`: 17 rules are `stable`; rules 4, 7 and 14 are `draft`.
- Grew `venture/product/CLAUDE.md` from step 16 (60 lines, under the 120-line limit) with the slice, one core with two faces, the three records, architecture decisions and their reasons, trade-offs accepted, dependencies to avoid, stack and commands, and a "never" list.
- Rewrote `venture/product/spec.md` for the chosen slice with the job, inputs, nine tools, approvals by signed link and by screen in Claude/ChatGPT, outputs, and 14 failure cases (F1-F14), all before any slice code. Step 16's close-answer worker remains throwaway learning code, not this slice.
- Wrote `venture/product/docs/architecture.md`: the sketch, channels, both faces, core tools and rules, trust checks, data/infrastructure accounts, a table onto the book's six layers, and the KSoR rules used, what one SSoR case file holds, and the DSoR port, pipeline, operations and adapters. Each part is marked **slice** or **later** with its step.
- Wrote `venture/docs/scope.md`: what the MVP does, seven tempting features it deliberately does not do and why each waits, an evidence rule for additions, one feature refused by that rule (automatic WhatsApp reminders), and open questions for the pilot.
- Added two rows to `venture/docs/decision-log.md` on 2026-12-22: the step 17 slice and scope choice, and the refusal of automatic WhatsApp reminders under the evidence rule, both marked as my decisions and with what would change them.
- Created `venture/product/docs/sessions/template.md` (what a session reads first, goal, done when, what it records) and an empty `venture/product/docs/sessions/log.md`.
- Drafted `venture/docs/data-permission.md`: each data category, why it is needed, where it is stored, who can see it, proposed retention pending the lawyer, processors, a permission request in English and Roman Urdu, and empty redacted reply rows `P-01` to `P-03`. No written permission has been collected yet and no request has been sent; no customer name is written anywhere.
- Fixed one pre-existing type error in step 16's economy-model eval (`venture/product/evals/provider.ts`): a settled run with `status: "done"` but no answer entry now returns an error before the entry is read. `npm test` passes 7 of 7 and `npm run typecheck` passes with no type errors.
- Not done on purpose: no slice code, no deployment, no new cloud resource, no real photo or customer data. The step 16 learning code and Neon project are unchanged otherwise.

## Dr. Gilsdorf grades (out of 10) with evidence

Graded from this step's documents on 2026-12-22. Not reviewed by a second AI (step 17 is not a milestone step). **Round 1: 8/10 correctness, 9/10 safety, 8/10 clarity. Final: 9/10 correctness, 9/10 safety, 9/10 clarity (average 9/10).**

| Area | Round 1 | Final | Evidence |
| --- | --- | --- | --- |
| Correctness | 8 | 9 | Step 17 deliverables are present: `CLAUDE.md` is 60 lines (limit 120), `spec.md` has 14 failure cases (target at least 8), `scope.md` has 7 non-goals (target at least 5) and an evidence rule, `architecture.md` covers the four layers, the six-layer table and all three records with **slice**/**later** marks and step numbers. The slice, non-goals and refused feature are in `decision-log.md` as my decisions. Round 1 counted "17 approved rules used" when the slice table listed 16 (rule 16 waits because nothing is sent); fixed in `architecture.md`. Also flagged the conflict between `review-contract.md`'s rejection paragraph (rule 4, draft) and the slice's hold-for-expert path. Open: KSoR rules were approved by the founder, not yet signed by a data-protection lawyer or udhaar practice expert; written pilot permissions are pending and the request has not been sent |
| Safety, tenant isolation, privacy | 9 | 9 | No real personal details, customer names, real page photos or keys in the changed files; tests/fixtures are synthetic (`Customer 01`, `Rs 500`). `data-permission.md` states no permission or request has been sent, keeps reply rows pending, forbids customer names, requires lawyer review before sending, and keeps the 2026-12-20 data rule (no real photo in repo; no close until work stays on owner's phone or lawyer permits photos). `CLAUDE.md` and `architecture.md` require company from the verified sign-in/link, forced RLS, R2 `org:<orgId>:` keys and the DSoR pipeline; drafts 4, 7 and 14 are not compiled as controls. No cross-tenant code exists yet (slice design only) |
| Clarity | 8 | 9 | `CLAUDE.md` uses a decision/reason/trade-off table and links to longer docs instead of growing past 120 lines. `architecture.md` has a text sketch, two layer mappings, and separate KSoR/SSoR/DSoR sections. `scope.md` gives each tempting feature its evidence trigger. `spec.md` numbers each failure case and required behaviour. Round 1 did not mark the pending founder review clearly in `CLAUDE.md`, `spec.md` and `architecture.md`; added explicit decision status lines and a legal-review gate before sending the permission request |

## What I would do differently

- Write the three candidate slices and my choice in the decision log before asking the co-founder to draft the architecture, so the main choice is clearly mine before any file exists.
- Ask a pilot owner and the data-protection lawyer about the written permission and retention wording earlier, so the permission request is not still waiting to be sent when the step's documents are ready.
- Count the approved KSoR rules from the files as a check, because I first wrote "17 approved rules used" when the slice used 16; rule 16 waits until anything is sent to a customer.

## Practice questions

Practice: 11/11 (step 17; recorded on my instruction with the co-founder, not an unaided sitting)

Missed: none

## Decision log

Recorded in `venture/docs/decision-log.md` on 2026-12-22: (1) Step 17's first complete slice is one month of udhaar kept and closed for one copy-only kirana shop, one outlet, with seven non-goals and the evidence rule; options A (nightly page check plus month-end close, chosen), B (month-end batch close), C (dispute proof pack); who decided: Me (founder), on my instruction to complete the drafts; why, evidence and what would change it. (2) Step 17 refuses automatic WhatsApp statements and payment reminders for the MVP under the evidence rule; who decided: Me (founder), after the co-founder's scope challenge; reason, evidence and what would change it.

## Reflection

Written on my instruction with the co-founder's help on 2026-12-22.

- What I learned: A first slice is defined by what it leaves out; the nightly page check and month-end close need one core shared by both faces, with KSoR, SSoR and DSoR keeping rules, history and access separate.
- What was hard, and how I got past it: Keeping the documents tied to the real kirana udhaar venture instead of the academy's monthly-close example was hard, especially where draft rules 4 and 7 touched the review contract; I got past it by naming the draft rules, holding those cases for a person, and marking every part slice or later.
- What I will learn next on my own: How to turn the spec's failure cases into tests and wire the Pi Durable conversation, the Workflow and the Neon records behind the governed door, after the payment test passes.
