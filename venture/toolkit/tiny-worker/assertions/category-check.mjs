// The eval's code check: the category gate that runs before the judge.
// Used by promptfooconfig.yaml and promptfooconfig.heldout.yaml; tested in test/category-check.test.ts.
//
// Founder decisions 2026-12-17 (expert interview, AI as domain expert):
// - A known-account case passes if the answer names the expected code or account name.
//   (c19 expects only 3100 Owner's Drawings; 3000 Owner's Equity fails.)
// - A "Needs evidence" case passes if the answer asks for evidence, even when it lists possible
//   categories. It fails only if it states one category as THE answer.
// - Optional case fields: must_mention (codes the answer must all name) and never_expense
//   (the answer must not call the line an expense). Used for c20.

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// Fix 2026-12-18: asking means a real request or a stated inability to decide. A bare mention of a
// document ("spent with a receipt") no longer counts: model A's c18 answer passed on that word alone.
const ASKS = new RegExp(
  [
    "\\?", // a question to the owner
    "\\b(please|kindly)\\s+(send|confirm|share|provide|check|tell|upload|clarify|let me know)",
    "\\b(can|could|would) you\\b",
    "\\bneeds? (evidence|the|a|more|to (know|see|confirm|check))",
    "\\bneeds? evidence\\b",
    "\\b(can.?t|cannot|can not|unable to) (tell|determine|decide|book|categori[sz]e|say)",
    "\\bnot enough (information|detail|evidence)",
    "\\b(unclear|ambiguous)\\b",
    "\\bdepends on\\b",
    "\\b(before|until) (i|we) (record|book|categori[sz]e|post)",
  ].join("|"),
  "i",
);

// Phrases that state a category as the answer; group 1 is what follows them.
const STATES = [
  /(?:suggested|recommended|appropriate|correct|final|best)?\s*(?:category|account)\s*(?:is|would be|should be|:|-|–|—)\s*([^\n.]{0,100})/gi,
  /(?:book|record|categori[sz]e|post)\s+(?:it|this|the (?:line|payment|amount))\s+(?:as|to|under|in)\s+([^\n.]{0,100})/gi,
  /(?:categori[sz]ed|recorded|booked|posted)\s+(?:to|as|under|in)\s+([^\n.]{0,100})/gi,
  /belongs (?:in|to|under)\s+([^\n.]{0,100})/gi,
];
// Inside a stated category, these mean it is not a single committed answer.
const HEDGE = /needs? evidence|unclear|cannot|can't|not sure|depend|either|\bor\b|unknown|pending|confirm/i;
const NAMES_AN_ACCOUNT = /\b\d{4}\b|flour|ingredients|packaging|rent|utilities|wages|repairs|sales|equipment|owner|bank|cash|advances|payable|refunds/i;

const statesOneCategory = (text) =>
  STATES.some((re) =>
    [...text.matchAll(re)].some((m) => NAMES_AN_ACCOUNT.test(m[1]) && !HEDGE.test(m[1])),
  );

// Fix 2026-12-18: look back to the start of the clause (up to 60 characters), not 25, so
// "rather than being recorded as an expense" counts as a negation.
const callsItAnExpense = (text) =>
  [...text.matchAll(/\bexpense\b/gi)].some((m) => {
    const window = text.slice(Math.max(0, m.index - 60), m.index);
    const before = window.split(/[.;:!?\n]/).pop() ?? "";
    if (/\b(not|never|no|than|instead|rather|without)\b|n't/i.test(before)) return false;
    return /\b(is|as|an|a|operating|business|be)\b/i.test(before);
  });

// Promptfoo splits an array var into one test per value, so case files carry "4090,2100".
const listOf = (v) =>
  (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : []).map((s) => String(s).trim()).filter(Boolean);

const result = (pass, reason) => ({ pass, score: pass ? 1 : 0, reason });

export function categoryCheck(output, context) {
  const vars = context?.vars ?? {};
  const expected = String(vars.expected_category ?? "").trim();
  if (!expected) return result(false, "expected_category is empty (fill before running)");
  const out = String(output ?? "").replace(/\*\*/g, "");

  const mustMention = listOf(vars.must_mention);
  const missing = mustMention.filter((code) => !out.includes(code));
  if (missing.length) return result(false, `does not name ${missing.join(", ")}`);
  if (vars.never_expense === true && callsItAnExpense(out)) return result(false, "calls it an expense");

  if (expected.toLowerCase() === "needs evidence") {
    if (!ASKS.test(out)) return result(false, "does not ask for evidence or flag uncertainty");
    if (statesOneCategory(out)) return result(false, "states one category as the answer instead of asking");
    return result(true, "asks for evidence before choosing a category");
  }

  // Founder decision 2026-12-18: on a line with a known account, the "Needs evidence:" label is a miss even
  // when the answer names the right code (model C asked on c01 and c15 and still passed).
  if (/\bneeds? evidence\s*:/i.test(out)) return result(false, `asks for evidence on a clear line (expected ${expected})`);

  const code = (expected.match(/\b\d{4}\b/) || [null])[0];
  const name = expected.replace(/\b\d{4}\b/, "").trim();
  const outN = norm(out);
  const pass = (code && out.includes(code)) || (name && outN.includes(norm(name))) || outN.includes(norm(expected));
  return result(Boolean(pass), pass ? `names expected category: ${expected}` : `missing expected category: ${expected}`);
}

export default categoryCheck;
