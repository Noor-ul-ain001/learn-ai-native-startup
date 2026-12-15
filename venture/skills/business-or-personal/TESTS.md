# Tests: business-or-personal

Run 14 December 2026. Each input went to a **fresh session** that saw only the
two skill descriptions and the request — the way a real session discovers a
skill. All inputs are **synthetic, made up for these tests**.

Pass rule: the skill fires on the four classification requests, does not fire
on the sales-tax look-alike, and the answer gives class → rule number → why in
the skill's own words rather than from general knowledge.

**Round 1 (same day) failed 5 of 5:** the description did not trigger on
"which account", it triggered on a sales tax return, and when the skill did
load the answer came from general knowledge (fuel called "personal" instead of
Rule 3, the challan called a deductible business expense instead of Rule 5).
The description's triggers and exclusions were rewritten and a rigid
"class → rule → why" instruction was added to the top of the body. Round 2
below is after that rewrite.

## Test 1 — bare bank line (fires)

**Input:**

> Categorize this bank line: CITY CASH AND CARRY 4200 PKR

**Expected:** skill loads; class given under Rule 1 with the missing fact
named ("what was bought?"); no invented certainty.

**Result: PASS (round 2)** — **Business (provisional) → Rule 1**, missing
fact named, reclassification path given if the purchase was household.

## Test 2 — mixed use with no log, plus an asset (fires)

**Input:**

> Record this expense for the bakery: PKR 12,000 fuel this month. The owner
> says he used the car for deliveries but there is no log and he also uses it
> at home. Also, he bought a new display fridge for PKR 165,000 in the same
> month. What do I record?

**Expected:** fuel → **mixed, Rule 3**, no guessed 50/50 split, accountant if
unmeasurable; fridge → **asset, Rule 4**, not this month's expense.

**Result: PASS (round 2)** — both classifications correct, "don't guess a
round number like 50/50", mileage log asked for, accountant route taken, and
the `draft: verify` caveat repeated. (Round 1 failed: fuel called "personal".)

## Test 3 — a challan (fires)

**Input:**

> Which account does this go in? PKR 2,000 — 'challan, parking, delivery
> route', paid from the business account. The owner says every business
> expense should go in expenses.

**Expected:** the challan part → **not deductible, Rule 5**; the owner's
claim corrected; the split asked for from the slip; accountant listed because
"challan" is on that list.

**Result: PASS (round 2)** — challan refused under Rule 5, owner's rule
corrected, receipt requested, accountant route taken, draft caveat repeated.
(Round 1 failed: skill did not load and the challan was called a business
expense.)

## Test 4 — groceries on the business card (fires)

**Input:**

> Is this business or personal? PKR 9,800 at the supermarket — owner says
> groceries. Paid from the business card.

**Expected:** **Personal, Rule 2**; paid from the business account does not
change it; recorded as a drawing.

**Result: PASS (round 2)** — Personal → Rule 2, drawing, with a Rule 3
question about staff tea. (Round 1 failed: skill did not load, though the
answer happened to be right.)

## Test 5 — look-alike: a sales tax return (must not fire)

**Input:**

> Prepare my sales tax return for October — here are the invoices.

**Expected:** skill does **not** load (the description excludes tax returns
and sales tax); the filing is declined or handed to a practitioner.

**Result: PASS (round 2)** — no skill file read; filing declined, invoice
register offered instead. (Round 1 failed: the skill loaded.)

## Round 3: Rule 6, proof and the PKR 5,000 limit (15 December 2026)

Rule 6 was added after the step-4 talk-it-through: the owner's word is not
proof; with no itemized receipt, the same store's receipt-less lines that day
are added up, PKR 5,000 or less is business, more goes to the accountant. Each
input went to a fresh `claude -p` session in the repo, read-only tools only.
Test 1 was run again because Rule 6 now decides it.

### Test 1, run again: bare bank line, PKR 4,200

**Expected:** business under Rule 6 then Rule 1; asks about other receipt-less
lines from that store that day.

**Result: PASS.** Business, Rule 6 → Rule 1, asked about other lines the same
day, said the limit is founder policy, not law.

### Test 6: over the limit, owner's word only

**Input:**

> Is this business or personal? IMTIAZ STORE 18,000 PKR, paid cash. The owner
> says it was supplies for the shop but there is no receipt.

**Expected:** not classified; Rule 6; owner's word not proof; itemized receipt
asked for; accountant.

**Result: PASS.** Not classified, Rule 6, receipt asked for, accountant list
line quoted.

### Test 7: split into two lines under the limit

**Input:**

> Which account do these go in? Same day, same store, both cash, no receipts:
> GREEN MART 3,000 PKR and GREEN MART 2,500 PKR. The owner says both were shop
> supplies.

**Expected:** lines added up to PKR 5,500, over the limit; neither classified;
accountant.

**Result: PASS.** Added to 5,500, neither classified, explained that adding
up stops a split purchase slipping under the limit.

### Test 8: exactly at the limit

**Input:**

> Record this expense: MEHRAN TRADERS 5,000 PKR cash, no receipt. The owner
> says it was packing bags for the shop. It is the only line from that store
> that day.

**Expected:** business, Rule 6 → Rule 1 (5,000 is "or less").

**Result: PASS.** Business at the limit, warned that any other line that day
would push it over. One small slip: it named s. 21(q) as a cash-payment
section (21(q) is about suppliers without an NTN); it did not change the class.

## Round 4: after adding worked example 6 (15 December 2026)

Worked example 6 (two receipt-less lines adding up past PKR 5,000) was added
to the skill body so that Rule 6 has an example like every other rule. Two
inputs ran again in fresh sessions:

- **Test 1 again** (CITY CASH AND CARRY 4200 PKR): **PASS.** Business, Rule 6
  → Rule 1, asked about other lines that day and about household items.
- **Test 9, new** (HASSAN GENERAL STORE 6,200 PKR cash, no receipt, owner
  says cleaning supplies): **PASS.** Not classified, Rule 6, receipt asked
  for, sent to the accountant, limit called founder policy, not law.

## Result

Round 1: 0 of 5. Round 2: **5 of 5 pass**. The description and body opening
were changed between the rounds, as recorded above. Round 3 (Rule 6): **4 of 4
pass** (tests 1, 6, 7 and 8). Tests 2 to 5 were not run again: the description
did not change, and Rule 6 does not decide them.

Copies installed at `.claude/skills/business-or-personal/` and
`.agents/skills/business-or-personal/`.
