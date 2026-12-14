# SPEC: matchBankLine

<!-- My spec: every rule and case below is my decision (2026-12-14). The AI typed in my decisions and checked the spec; it decided nothing. All data is made up. -->

Match one bank line to the transaction already recorded for it in the books, or say there is no match.

## What it takes
- **One bank line:** date, amount, direction (DR or CR), currency, payee, and an optional reference.
- **A list of transactions** already recorded in the books: id, date, amount, direction (DR or CR), currency, payee, and an optional reference.
- Amounts are in **cents** (whole numbers), so 4,250.00 is `425000`.

## What it returns
`{ status, transactionIds }`, where `status` is one of:
- `matched`: exactly one transaction fits; `transactionIds` holds its id.
- `several_possible`: more than one fits; `transactionIds` holds all their ids, in the same order as in the transaction list.
- `no_match`: none fits; `transactionIds` is empty `[]`.

## Rules
A transaction fits the bank line only if all of these hold:
1. **Amount** matches exactly in cents.
2. **Direction** (DR/CR) matches. A refund (CR) never matches a payment (DR).
3. **Currency** matches.
4. **Date** is up to 3 calendar days before or after the bank line's date, **including exactly 3 days**.
5. **Payee** matches after trimming spaces and ignoring uppercase/lowercase differences.
6. **Reference:** if both the bank line and the transaction have a reference, they must match exactly, ignoring letter case. An empty reference (`""`) or one of only spaces counts as no reference, here and in rule 7, because it represents a missing value (decision log, 2026-12-14).
7. **Reference wins:** if more than one transaction fits and exactly one of them has a reference that matches the bank line's, that one is `matched`.
8. **Bad dates stop the function:** if the date of the bank line or of any transaction is not in `YYYY-MM-DD` form, or is a date that doesn't exist (such as `2026-02-30`), the function throws an error instead of returning a result, so wrong information doesn't spread (decision log, 2026-12-14).

Out of scope for this function (A1): transactions already matched to another bank line are handled outside it.

## Cases

Cases 15 to 18 were added after `step-03-done` by the AI, from rules 4 to 7 as already written: no new decisions. All data is made up.
| # | Case | Bank line | Transactions | Expected result | Why |
|---|---|---|---|---|---|
| 1 | Exact match | 2026-12-10, 425000, DR, USD, METRO FLOUR SUPPLY | T-101: 2026-12-10, 425000, DR, USD, Metro Flour Supply | matched [T-101] | Amount, date, direction, currency and payee all match. |
| 2 | Match within 2 days | 2026-12-12, 180000, DR, USD, SUNRISE PACKAGING | T-102: 2026-12-10, 180000, DR, USD, Sunrise Packaging | matched [T-102] | Date within 3 days (rule 4). |
| 3 | No matching transaction | 2026-12-14, 95000, DR, USD, CITY POWER CO | T-103: 2026-12-13, 60000, DR, USD, Metro Flour Supply | no_match [] | Amount and payee don't match. |
| 4 | Same payee but different amount | 2026-12-15, 310000, DR, USD, SUNRISE PACKAGING | T-104: 2026-12-14, 290000, DR, USD, Sunrise Packaging | no_match [] | Amount doesn't match (rule 1). |
| 5 | Two possible matches | 2026-12-16, 120000, DR, USD, METRO FLOUR SUPPLY | T-105: 2026-12-15, 120000, DR, USD, Metro Flour Supply; T-106: 2026-12-17, 120000, DR, USD, Metro Flour Supply | several_possible [T-105, T-106] | Both fit all rules. |
| 6 | Reference identifies the correct transaction | 2026-12-18, 250000, DR, USD, SUNRISE PACKAGING, INV-2041 | T-107: 2026-12-17, 250000, DR, USD, Sunrise Packaging, inv-2041; T-108: 2026-12-19, 250000, DR, USD, Sunrise Packaging | matched [T-107] | Reference matches, ignoring case (rules 6 and 7). |
| 7 | Refund (CR) must not match a payment (DR) | 2026-12-20, 150000, CR, USD, METRO FLOUR SUPPLY | T-109: 2026-12-20, 150000, DR, USD, Metro Flour Supply | no_match [] | Direction doesn't match (rule 2). |
| 8a | Three-day boundary: exactly 3 days matches | 2026-12-21, 80000, DR, USD, SUNRISE PACKAGING | T-110: 2026-12-18, 80000, DR, USD, Sunrise Packaging | matched [T-110] | Exactly 3 days is included (rule 4). |
| 8b | Three-day boundary: 4 days does not match | 2026-12-21, 80000, DR, USD, SUNRISE PACKAGING | T-111: 2026-12-17, 80000, DR, USD, Sunrise Packaging | no_match [] | 4 days is outside the window (rule 4). |
| 9 | Reference mismatch | 2026-12-22, 300000, DR, USD, METRO FLOUR SUPPLY, INV-3001 | T-112: 2026-12-22, 300000, DR, USD, Metro Flour Supply, INV-3002 | no_match [] | Reference doesn't match (rule 6). |
| 10 | Empty transaction list | 2026-12-23, 50000, DR, USD, CITY POWER CO | (none) | no_match [] | No transactions to match. |
| 11 | Different currency | 2026-12-24, 70000, DR, USD, SUNRISE PACKAGING | T-113: 2026-12-24, 70000, DR, EUR, Sunrise Packaging | no_match [] | Currency doesn't match (rule 3). |
| 12 | Different payee | 2026-12-25, 110000, DR, USD, CITY POWER CO | T-114: 2026-12-25, 110000, DR, USD, Metro Flour Supply | no_match [] | Payee doesn't match (rule 5). |
| 13a | Date that doesn't exist | 2026-03-02, 80000, DR, USD, SUNRISE PACKAGING | T-115: 2026-02-30, 80000, DR, USD, SUNRISE PACKAGING | error | 30 February doesn't exist (rule 8). |
| 13b | Date in the wrong form | 2026-12-21, 80000, DR, USD, SUNRISE PACKAGING | T-116: 12/18/2026, 80000, DR, USD, SUNRISE PACKAGING | error | Not `YYYY-MM-DD` (rule 8). |
| 14 | Empty reference is no reference | 2026-12-26, 90000, DR, USD, METRO FLOUR SUPPLY, "" (empty) | T-117: 2026-12-26, 90000, DR, USD, Metro Flour Supply, "" (empty); T-118: 2026-12-26, 90000, DR, USD, Metro Flour Supply | several_possible [T-117, T-118] | An empty reference is no reference, so it can't make T-117 win (rules 6 and 7). |
| 15 | Payee with spaces at the ends | 2026-12-10, 60000, DR, USD, SUNRISE PACKAGING | T-119: 2026-12-10, 60000, DR, USD, "  Sunrise Packaging  " | matched [T-119] | Spaces at the ends are trimmed (rule 5). |
| 16a | Exactly 3 days after matches | 2026-12-10, 60000, DR, USD, SUNRISE PACKAGING | T-120: 2026-12-13, same | matched [T-120] | The window works both ways (rule 4). |
| 16b | 4 days after does not match | 2026-12-10, 60000, DR, USD, SUNRISE PACKAGING | T-121: 2026-12-14, same | no_match [] | Outside the window (rule 4). |
| 17 | Two references both match | 2026-12-10, 60000, DR, USD, SUNRISE PACKAGING, INV-5001 | T-122: 2026-12-10, INV-5001; T-123: 2026-12-11, inv-5001 | several_possible [T-122, T-123] | Rule 7 needs exactly one matching reference. |
| 18 | Reference of only spaces | 2026-12-10, 60000, DR, USD, SUNRISE PACKAGING, "   " | T-124: 2026-12-10, "   "; T-125: 2026-12-10, none | several_possible [T-124, T-125] | Only spaces counts as no reference (rule 6). |
