// Tests for the tool on its own: it checks the model's arguments instead of trusting them.
import { describe, expect, it } from "vitest";
import { lookupCategories } from "../src/tool.js";

describe("lookupCategories", () => {
  it("returns only accounts of the type asked for", () => {
    const out = lookupCategories('{"type":"expense"}');
    expect(out.ok).toBe(true);
    const accounts = JSON.parse(out.result) as { type: string; name: string }[];
    expect(accounts.length).toBeGreaterThan(0);
    expect(accounts.every((a) => a.type === "expense")).toBe(true);
    expect(accounts.map((a) => a.name)).toContain("Flour and Ingredients");
  });

  // Founder decision 2026-12-16: the chart gains the three accounts the golden set needs
  // (customer deposits before delivery, owner's personal spending, refunds to customers).
  it.each([
    ["liability", "2100", "Customer Advances"],
    ["equity", "3100", "Owner's Drawings"],
    ["income", "4090", "Sales Returns and Refunds"],
    // Founder decision 2026-12-17 (expert interview, c17 and c18): moving money between the
    // bakery's own accounts, or into petty cash, needs an asset account, not an expense.
    ["asset", "1010", "Bank - Savings Account"],
    ["asset", "1020", "Cash on Hand"],
  ])("lists the %s account %s %s", (type, code, name) => {
    const out = lookupCategories(JSON.stringify({ type }));
    expect(out.ok).toBe(true);
    const accounts = JSON.parse(out.result) as { code: string; name: string }[];
    expect(accounts).toContainEqual(expect.objectContaining({ code, name }));
  });

  it("keeps every account code unique", () => {
    const all = ["income", "expense", "asset", "liability", "equity"].flatMap(
      (type) => JSON.parse(lookupCategories(JSON.stringify({ type })).result) as { code: string }[],
    );
    expect(new Set(all.map((a) => a.code)).size).toBe(all.length);
  });

  it("answers a typo with an error the model can act on, not a crash", () => {
    const out = lookupCategories('{"type":"expenses"}');
    expect(out).toEqual({ ok: false, result: '"type" must be one of: all, income, expense, asset, liability, equity.' });
  });

  it("answers arguments that aren't JSON with an error, not a crash", () => {
    expect(lookupCategories("not json")).toEqual({ ok: false, result: "Arguments were not valid JSON." });
  });

  // Founder decision 2026-12-18 (step 6): with one type per call, the model looked up one type and then
  // said 3100, 4090 and 2100 didn't exist (c19, c20). The whole chart is 18 accounts, so list it all.
  it.each([["all", '{"type":"all"}'], ["no type", "{}"]])("lists every account for %s", (_label, args) => {
    const out = lookupCategories(args);
    expect(out.ok).toBe(true);
    const codes = (JSON.parse(out.result) as { code: string }[]).map((a) => a.code);
    expect(codes).toHaveLength(17);
    expect(codes).toEqual(expect.arrayContaining(["3100", "4090", "2100", "1010", "1020", "5000"]));
  });

  it("tells the model to list all accounts unless it is sure of the type", async () => {
    const { lookupCategoriesTool } = await import("../src/tool.js");
    expect(lookupCategoriesTool.function.parameters.required).not.toContain("type");
    expect(lookupCategoriesTool.function.parameters.properties.type.enum).toContain("all");
    expect(lookupCategoriesTool.function.description).toMatch(/all/i);
  });

  // Founder decision 2026-12-18 (step 6, AI as domain expert, to verify): the descriptions say when a line
  // can't be booked from the bank line alone, so the worker asks instead of booking straight away.
  const describe_ = (code: string) =>
    (JSON.parse(lookupCategories("{}").result) as { code: string; description: string }[]).find((a) => a.code === code)!.description;

  it("1010 says a bank line alone doesn't show whose savings account it is", () => {
    expect(describe_("1010")).toMatch(/owner/i);
    expect(describe_("1010")).toMatch(/confirm|ask/i);
  });

  it("4090 points to 2100 for an order never delivered, and says to ask which", () => {
    expect(describe_("4090")).toMatch(/2100/);
    expect(describe_("4090")).toMatch(/ask/i);
    expect(describe_("4090")).toMatch(/not an expense/i);
  });

  it("2100 says a returned deposit reduces it, not sales", () => {
    expect(describe_("2100")).toMatch(/refund|return/i);
    expect(describe_("2100")).toMatch(/not (sales|4090)/i);
  });
});
