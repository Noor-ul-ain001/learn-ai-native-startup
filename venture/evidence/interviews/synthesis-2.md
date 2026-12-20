# Synthesis 2 (INT-06 to INT-10)

Written from `INT-06.md` to `INT-10.md` and `venture/docs/problem.md` (2026-12-20), with INT-01 to INT-05 kept in view. Every point links to the interviews it comes from. Quotes are short phrases from the notes.

## Assumption 1: other owners in the bazaar have the problem

### Evidence for

- **Larger ledgers make manual lookup slow** — INT-09 (copy-only, 60-70 customers): "Exact total ke liye register dekhna parta hai"; INT-07 (app, 50-60): "Busy din me entries reh jati hain".
- **Missed entries in busy times recur** — INT-08: "Kabhi kabhi rush me late entry ho jati hai"; INT-07: "Busy din me entries reh jati hain".
- **Disputes over payment history happen** — INT-06: customers "kehte hain pehle payment kar chuke hain"; owner relies on the diary for dates.
- **Cash-flow pressure is tied to supplier payments** — INT-08: "Jab supplier ko payment deni hoti hai"; also INT-04 (synthesis 1).
- **App users still want paper backup and a single place for records** — INT-10: "Copy backup ke liye rakhta hoon"; "Sab record aik jagah ho to asaani hogi".

### Evidence against

- **Small shop below threshold with little pain** — INT-06 has 10-15 udhaar customers, checks cash daily ("Raat ko dukaan band karne se pehle"), and says the diary is enough.
- **App users may be satisfied enough** — INT-07 uses an app and shares it with no one ("zyada tar main hi use karta hoon"); INT-10 already has app + copy backup.
- **Time/loss still not measured** — no interview in these five asked how long month-end totals took, how many totals were wrong out of how many, or how much money was lost.

## Assumption 2: owners will pay a monthly price to have it done

### Evidence for

- **None directly.** No interview asked what the owner pays for shop work or last started paying for. Threshold (5 of 10 naming a monthly price unprompted) cannot be assessed.
- Indirect context only: INT-10 wants entries and payments in "aik jagah properly manage"; INT-08 faces supplier payment pressure — neither is evidence of willingness to pay.

### Evidence against

- **None directly** — the price/spending questions were not asked.

## Assumption 3: owners will let an outside service hold their records

### Evidence for

- **None directly.** No interview asked whether the owner showed or gave udhaar records to someone outside the family in the past year.

### Evidence against

- **Signals of keeping control** — INT-07: app is not shared with an employee ("Nahi, zyada tar main hi use karta hoon"); INT-10 worries about phone change/backup ("warna problem hogi"). These are not direct answers about an outside service, but they lean cautious.

## Patterns by segment

- **Copy-only owners (INT-06, 08, 09):** registers/diaries, individual customer pages, manual checking; bigger ledger (INT-09) makes exact totals slower; smaller shop (INT-06) finds paper enough. Disputes are over what was paid and when.
- **App users (INT-07, 10):** app used alongside paper backup; delayed entry in busy times (INT-07); concern about data recovery if phone changes (INT-10).
- **Size pattern across all 10:** owners with 50+ customers (INT-07, 09) report retrieval/update difficulty; the smallest shop (INT-06, 10-15) does not.

## Claude's check on the balance

- **Again the "for" list is longer, and most of it is still assumption 1.** The pattern comes partly from the data (several owners describe manual lookup and late entries) but also from **the questions asked**: all five interviews explored general bookkeeping practices, not the must-ask last-month metrics, and none touched paying for the work (assumption 2) or sharing records with outsiders (assumption 3). The lists for assumptions 2 and 3 are empty because the questions were not asked, not because owners said no.
- **What to ask differently (needed for a fair check):** these five also did not use `venture/docs/discovery/must-ask.md`. Before treating assumption 1 as supported, ask the missing threshold questions to the same owners (or new ones): customers last month, month-end hours + who, one disputed total last month + how settled, late/unpaid amount, what they pay monthly / last new paid service / last accounts help, and whether they showed/gave records outside family (or to wholesaler). Also ask all three assumptions in the same interview, not just general recordkeeping.

## Overall picture after 10 interviews (INT-01 to INT-10)

- **Assumption 1 (others have the problem):** leaning toward supported on customer counts (8 of 10 at 20+ udhaar customers; 5 of 7 copy-only owners at 20+). Time/loss threshold is **thin**: only INT-03 says "Aik do ghante" for month-end totals; disputes are described generally (INT-01, 02, 06), not as a counted last-month event. Task for step 12/13: get the last-month counts.
- **Assumption 2 (will pay):** **no evidence yet**, because the price/spending questions were never asked. Not "false" — just untested. This is the costliest assumption to get wrong (`problem.md`).
- **Assumption 3 (will share records):** **no direct evidence yet**; two weak signals of caution (INT-07 keeps app to self; INT-10 worries about backup).
- **Key gaps for the founder to close:** run the must-ask money and sharing questions, collect concrete last-month numbers, and record verbatim short quotes. Until then, do not update `venture/docs/problem.md` as proven, and do not treat the interviews as enough for step 13/15.
