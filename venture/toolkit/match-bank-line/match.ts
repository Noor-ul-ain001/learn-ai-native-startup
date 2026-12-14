// matchBankLine: match one bank line to the transaction already recorded for it, or say there is no match.
// Written by the AI to the founder's SPEC.md and tests. Rule numbers below are the spec's.

// Direction and currency are plain strings here, not "DR" | "CR": the founder's tests pass plain objects,
// which TypeScript reads as strings, and the tests must not be changed. See REVIEW.md.
export type BankLine = {
  date: string; // YYYY-MM-DD
  amount: number; // in cents
  direction: string; // "DR" or "CR"
  currency: string;
  payee: string;
  reference?: string;
};
export type Transaction = BankLine & { id: string };
export type MatchStatus = "matched" | "several_possible" | "no_match";
export type MatchResult = { status: MatchStatus; transactionIds: string[] };

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DAYS = 3;

// Rule 4: the number of calendar days between two YYYY-MM-DD dates.
function daysApart(a: string, b: string): number {
  return Math.abs(Date.parse(a) - Date.parse(b)) / DAY_MS;
}

// Rules 5 and 6 compare text ignoring case; rule 5 also ignores spaces at the ends.
const samePayee = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const sameReference = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

// Does this transaction fit the bank line? It must pass every rule from 1 to 6.
function fits(line: BankLine, tx: Transaction): boolean {
  if (tx.amount !== line.amount) return false; // rule 1
  if (tx.direction !== line.direction) return false; // rule 2
  if (tx.currency !== line.currency) return false; // rule 3
  if (!(daysApart(tx.date, line.date) <= MAX_DAYS)) return false; // rule 4, 3 days included
  if (!samePayee(tx.payee, line.payee)) return false; // rule 5
  if (line.reference !== undefined && tx.reference !== undefined && !sameReference(tx.reference, line.reference)) {
    return false; // rule 6: only when both have a reference
  }
  return true;
}

export function matchBankLine(line: BankLine, transactions: Transaction[]): MatchResult {
  // Keep every transaction that fits, in the order of the list.
  const candidates = transactions.filter((tx) => fits(line, tx));

  if (candidates.length === 0) return { status: "no_match", transactionIds: [] };
  if (candidates.length === 1) return { status: "matched", transactionIds: [candidates[0]!.id] };

  // Rule 7: among several fits, the only one whose reference matches the bank line's wins.
  // (Any candidate that has a reference already matches it, because of rule 6.)
  const withReference = candidates.filter((tx) => line.reference !== undefined && tx.reference !== undefined);
  if (withReference.length === 1) return { status: "matched", transactionIds: [withReference[0]!.id] };

  return { status: "several_possible", transactionIds: candidates.map((tx) => tx.id) };
}
