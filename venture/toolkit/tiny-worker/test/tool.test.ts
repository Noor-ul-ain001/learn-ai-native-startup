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

  it("answers a typo with an error the model can act on, not a crash", () => {
    const out = lookupCategories('{"type":"expenses"}');
    expect(out).toEqual({ ok: false, result: '"type" must be one of: income, expense, asset, liability, equity.' });
  });

  it("answers arguments that aren't JSON with an error, not a crash", () => {
    expect(lookupCategories("not json")).toEqual({ ok: false, result: "Arguments were not valid JSON." });
  });
});
