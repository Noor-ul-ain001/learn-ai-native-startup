# Scope: the first complete slice

Written 2026-12-22 for step 17. **Status: confirmed by the founder on 2026-12-22; recorded in `decision-log.md`.** It turns the founder's chosen job from step 13/14/15 into an MVP boundary. Nothing here is built until at least 3 of 10 new owners pay PKR 1,000 for one closed month by 31 Jan 2027 (decision log, 2026-12-20).

## The slice

**One month of udhaar kept and closed for one copy-only kirana shop, one outlet.**

The owner photographs the day's handwritten udhaar page each night; the worker shows dated entries with flags and crops, asks a real duplicate question when needed, and the owner corrects and confirms the day (or marks no udhaar). At month-end the worker computes each customer's total and drafts every statement; the owner approves or rejects each statement. The slice ends with approved drafts: **no statement or reminder is sent to a customer.**

The customer pays for **one closed month with every customer's agreed total and statement approved by the owner** (PKR 1,000 test price, labelled guessed in `first-price.md`).

## What the MVP does

1. Works for **one shop, one outlet, copy-only owner**; one month at a time, from the first photographed day to month-end close.
2. Accepts one **nightly page photo** on WhatsApp (face 1) or via the MCP App (face 2), stores it as evidence under the shop's key, and returns dated entries beside the full page.
3. Flags only what it cannot read or is unsure of, showing a **crop of that line inside each check**; asks a separate **duplicate question with both lines side by side**.
4. Lets the owner correct flags and **confirm the day**, or explicitly report **no udhaar today**. Never invents a missing day or entry.
5. Keeps customer balances from confirmed entries only; computes all totals in code in exact PKR and checks that opening + credits - payments = closing.
6. At month-end shows every customer's **total and statement draft** (opening balance, every credit, every payment, closing total) and takes the owner's **approval or rejection** by signed link or MCP App screen.
7. Records every decision and its reason in an append-only case file per shop-month; predicts and blocks a close while any day or statement is unresolved.
8. Answers read-only questions about the shop's own confirmed month from computed entries, declining everything else.
9. Lets the owner export/print an approved statement for their own use; it does not send it to the customer.

## What the MVP deliberately does not do (and why each waits)

| # | Tempting feature | Why it waits (evidence and rails) | What evidence would justify adding it |
| --- | --- | --- | --- |
| 1 | **Automatic sending of statements and payment reminders to customers on WhatsApp/SMS** | Rules 6 and 15 require owner approval and customer opt-in; no pilot customer has opted in, rules 15/16 and the review contract lack the lawyer's and practice expert's sign-off, and no paying owner has asked for automatic reminders. Sending is an outside side effect with real consequences. | Three separate pilot owners ask unprompted for automatic reminders, at least one has a real opt-in list, rules 15/16 and the review contract have the lawyer's and practice expert's sign-off, and a safe opt-in/approval path is tested. Until then owner hands over the printed/exported statement outside the product. |
| 2 | **Voice-note or counter-time capture instead of the nightly photo** | The founder rejected it in the step 13 buyer role-play: a phone at the counter is slower than the pen during a rush; no interview or prototype session asked for it (idea gate, 2026-12-20). It would replace the one habit the slice depends on. | Three separate pilot owners use voice notes for their udhaar unprompted, or the nightly photo test shows the photo habit failing while owners ask for another capture method; then re-test the habit. |
| 3 | **Multi-outlet consolidation (2-3 outlets)** | Beachhead is narrowed to one-outlet copy-only owners first; only one two-outlet interview mentions extra time, no paying multi-outlet close exists, and it doubles the per-day checks and permissions before one outlet is proven. | Three paying one-outlet shops are closed correctly and three separate multi-outlet owners ask unprompted; then price and review time are re-measured before adding it. |
| 4 | **A customer-facing khata app or self-service portal** | Copy-only owners do not want to run an app; free khata apps already exist; no customer has asked for a login, and it would collect more customer personal data and require its own sign-in/tenant work. | Three pilot owners ask for a customer view because their customers want it, with the data-permission and consent path signed; otherwise customers receive only the owner-approved statement. |
| 5 | **Inventory, supplier credit, payroll, tax/statutory books or bank reconciliation (the retailer monthly close)** | The founder parked the retailer monthly close on 2026-12-18; interviews show kirana udhaar pain, not demand for full accounting, and none of this work is part of one month of udhaar. | Three paying owners ask for the same accounting job and a qualified accountant/practice expert defines the rules and review; then a separate slice is scoped, not slipped into this one. |
| 6 | **Automatic dispute handling or post-confirmation corrections** | Rules 4 (reversing entry) and 7 (disputed entry) are drafts, not approved; no disputed entry was observed in the sessions; automating them would put a draft rule into a money decision. | The founder approves rules 4 and 7 with sources after expert/lawyer review, and three pilot closes include real correction/dispute cases with a defined manual fallback. |
| 7 | **Credit scoring, collection analytics, forecasts or lending offers** | No owner asked; it uses customers' personal data beyond their own statement (rule 10), needs lawyer review, and moves away from closing a month of udhaar. | Separate evidence of demand from paying owners and a signed data-protection/legal review; it is not an MVP feature. |

## Evidence rule

A new feature enters the MVP only when **all** of these hold:

1. **Three separate owners in the current pilot** (not the five unpaid prototype sessions P1-P5) ask for the same addition **unprompted**; a feature the founder or AI likes does not count.
2. **At least one of those owners has hit the need in a real close or nightly check**, shown by an anonymised record (ID, date, what happened), not a compliment or a guess.
3. The addition does not break a rail: owner approval before any customer message, tenant isolation, exact money, privacy/data permission, or an approved KSoR rule. If it needs a new or changed rule, the rule is approved in `venture/ksor/` **before** the feature is built.
4. The founder records the evidence, the expected effect on the PKR 1,000 price, contribution and review time, and the decision (including who decided and what would change it) in `venture/docs/decision-log.md`.

A **legal, safety or privacy requirement** (for example, a lawyer-required deletion or consent fix) is a rail, not a feature: it is done regardless and logged. A single owner's request goes into the questions-for-pilot list, not the build.

## Feature refused by the rule (logged 2026-12-22)

**Idea refused for the MVP: automatic WhatsApp reminders chasing unpaid udhaar.**

It is tempting: section 5 of `idea-gate.md` found shortfalls and owners chasing delayed payments by hand in four interviews (INT-01, 02, 03, 08), and a reminder sounds like quick value. But the rule is not met: there are **zero paying or paid-pilot owners**, zero requests for automated reminders, no customer opt-in records, rule 15/16 sign-off and the lawyer/practice expert are missing, and rule 7 (disputes) is still draft. It is refused for the MVP, not forever; revisit only when three separate pilot owners ask for it unprompted and the opt-in/approval/signature conditions are met. The refusal is in `decision-log.md`.

## Open questions for the pilot

- Will owners keep the nightly photo habit for seven nights? (P1-P5 photo-habit test counts nights with a photo out of 7.)
- What is the real time for one nightly check and one monthly close (reading photos, AI check, confirming flags, total)?
- Which words do owners use for a payment, a credit entry, and "no udhaar today"?
- Would an owner approve/reject statements from a signed link on WhatsApp, or only in person/on paper?
- Does any owner ask unprompted for sending, reminders, multi-outlet or another feature? Record as a question, not a build.

## Related

- Architecture: `../product/docs/architecture.md`
- Spec and failure cases: `../product/spec.md`
- Data and permissions: `data-permission.md`
- Evidence and gates: `idea-gate.md`, `solution-concept.md`, `review-contract.md`, `first-price.md`
