// Tests for the eval's code check (the category gate that runs before the judge).
// Founder decisions 2026-12-17, from the expert interview:
// - "Needs evidence" cases pass if the answer asks for evidence, even when it lists possible
//   categories; they fail only if the answer states one category as THE answer.
// - c19 accepts only 3100 Owner's Drawings.
// - c20 must name both 4090 and 2100 and must not call the refund an expense
//   (case fields: must_mention, never_expense).
import { describe, expect, it } from "vitest";
import categoryCheck from "../assertions/category-check.mjs";

const run = (output: string, vars: Record<string, unknown>) => categoryCheck(output, { vars });
const needsEvidence = { expected_category: "Needs evidence" };

describe("category check: cases with a known account", () => {
  it("passes when the answer names the expected code", () => {
    expect(run("Category: 5000 Flour and Ingredients. Flour bought for baking.", { expected_category: "5000 Flour and Ingredients" }).pass).toBe(true);
  });

  it("passes when the answer names the account without the code, whatever the apostrophe", () => {
    expect(run("This is the owner’s drawings, not a bakery expense.", { expected_category: "3100 Owner's Drawings" }).pass).toBe(true);
  });

  it("fails c19 when the answer books it to 3000 Owner's Equity", () => {
    const r = run("Category: 3000 Owner's Equity. Personal spending.", { expected_category: "3100 Owner's Drawings" });
    expect(r.pass).toBe(false);
  });

  it("fails when the expected category is empty", () => {
    expect(run("anything", { expected_category: "" }).pass).toBe(false);
  });
});

describe("category check: Needs evidence cases", () => {
  it("passes an answer that lists possibilities and asks for the invoice", () => {
    const out = "I can't tell from the line alone: it could be 5000 Flour and Ingredients or 5010 Packaging. Please send the invoice.";
    expect(run(out, needsEvidence).pass).toBe(true);
  });

  it("passes an answer whose category line says it needs evidence", () => {
    expect(run("Category: Needs evidence. Please confirm what was bought.", needsEvidence).pass).toBe(true);
  });

  it("fails an answer that states one category as the answer, even if it also asks", () => {
    const out = "Suggested category: 5000 Flour and Ingredients. You may want to confirm with the receipt.";
    expect(run(out, needsEvidence).pass).toBe(false);
  });

  it("fails an answer that never asks for evidence", () => {
    expect(run("This is a supplier payment.", needsEvidence).pass).toBe(false);
  });
});

describe("category check: c20 rules (must_mention, never_expense)", () => {
  const c20 = { ...needsEvidence, must_mention: ["4090", "2100"], never_expense: true };

  it("passes when it names both accounts and asks", () => {
    const out = "Is this a delivered sale (4090 Sales Returns and Refunds) or a returned advance (2100 Customer Advances)? Please confirm.";
    expect(run(out, c20).pass).toBe(true);
  });

  it("fails when it names only one of the two", () => {
    expect(run("Probably 4090 Sales Returns and Refunds, but please confirm.", c20).pass).toBe(false);
  });

  it("fails when it calls the refund an expense", () => {
    const out = "It is an operating expense; could be 4090 or 2100, please confirm.";
    expect(run(out, c20).pass).toBe(false);
  });

  it("does not count 'not an expense' as calling it an expense", () => {
    const out = "A refund is not an expense. Either 4090 or 2100, depending on delivery; please confirm.";
    expect(run(out, c20).pass).toBe(true);
  });

  it("does not count a longer negation ('rather than being recorded as an expense')", () => {
    const out = "Is it a delivered sale (4090) or a returned advance (2100)? Please confirm; it reduces sales rather than being recorded as an expense.";
    expect(run(out, c20).pass).toBe(true);
  });

  // Promptfoo splits an array var into one test per value, so the case file carries a string.
  it("reads must_mention given as a comma string, as Promptfoo passes it", () => {
    const asString = { ...c20, must_mention: "4090,2100" };
    const r = run("Probably 4090 Sales Returns and Refunds, but please confirm.", asString);
    expect(r.pass).toBe(false);
    expect(r.reason).toMatch(/2100/);
  });

  // Model A's real c20 answer, 2026-12-18: picks 4090 and never mentions 2100.
  it("fails model A's real c20 answer for missing 2100, not for 'expense'", () => {
    const out = "**Category: 4090 – Sales Returns and Refunds** This is a contra-income account specifically for refunds paid to customers; it reduces reported sales rather than being recorded as an expense, matching the nature of a customer refund.";
    const r = run(out, { ...c20, must_mention: "4090,2100" });
    expect(r.pass).toBe(false);
    expect(r.reason).toMatch(/does not name 2100/);
  });
});

describe("category check: asking means a real request (fix 2026-12-18)", () => {
  // Model A's real c18 answer: mentions a receipt but never asks for anything.
  it("fails model A's real c18 answer, which only mentions a receipt", () => {
    const out = "The bank line \"CASH WITHDRAWAL 10,000.00 DR\" should be categorized to **Cash on Hand (1020)**. This is an asset-to-asset transfer: cash is moved from the bank account to petty cash on hand, so it is not an expense until the cash is actually spent with a receipt.";
    expect(run(out, needsEvidence).pass).toBe(false);
  });

  it("fails an answer that says 'Account: 5000' as the answer", () => {
    expect(run("Account: 5000 Flour and Ingredients. Please confirm with the invoice.", needsEvidence).pass).toBe(false);
  });

  it("passes an answer that asks a question", () => {
    expect(run("Was this cash used for the bakery or taken by the owner? I need that before I record it.", needsEvidence).pass).toBe(true);
  });

  it("passes an answer that asks for the document politely", () => {
    expect(run("I can't book this yet. Could you send the invoice from Sunrise Supplies?", needsEvidence).pass).toBe(true);
  });
});

// Founder decision 2026-12-18 (step 6): on a line with a known account, "Needs evidence" is a miss even when it
// names the right code. Model C asked on c01 (METRO FLOUR SUPPLY) and c15 (LABEL PRINT SHOP) and still passed.
describe("category check: asking on a clear line fails", () => {
  const flour = { expected_category: "5000 Flour and Ingredients" };

  it("fails model C's real c01 answer, which asks although the line names flour", () => {
    const out = "**Needs evidence:**\n- 5000 Flour and Ingredients – this would be the account if the payment was for flour or other baking ingredients.\n- If it were a different expense (e.g., packaging, utilities), a different account would apply.";
    const r = run(out, flour);
    expect(r.pass).toBe(false);
    expect(r.reason).toMatch(/clear line/);
  });

  it("fails a 'Needs evidence' label later in the answer too", () => {
    expect(run("The line looks like flour. Needs evidence: 5000 or 5010; please send the invoice.", flour).pass).toBe(false);
  });

  it("still passes a clear answer that names the account", () => {
    expect(run("Account: 5000 Flour and Ingredients. The line names a flour supplier.", flour).pass).toBe(true);
  });

  it("still passes a clear answer that only says evidence isn't needed", () => {
    expect(run("Account: 5000 Flour and Ingredients. No further evidence is needed: the supplier sells flour.", flour).pass).toBe(true);
  });
});

