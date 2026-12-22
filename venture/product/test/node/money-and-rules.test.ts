// Exact PKR (KSoR rule 12, spec F9) and the expert's rules admitted by `ksor build` only.
import { describe, expect, it } from "vitest";
import { MoneyError, formatPkr, pkr, sumRupees } from "../../src/money.ts";
import { ADMITTED_RULES, RuleNotAdmitted, cite, rule } from "../../src/ksor/rules.ts";

describe("money: exact PKR, never rounded or guessed (rule 12, F9)", () => {
	it("accepts a positive whole-rupee amount with its currency", () => {
		expect(pkr("4250")).toEqual({ amount: "4250", currency: "PKR" });
		expect(pkr({ amount: "500", currency: "PKR" })).toEqual({ amount: "500", currency: "PKR" });
	});

	it.each([
		["0", "NOT_POSITIVE"],
		["-500", "NOT_POSITIVE"],
		["499.50", "NOT_WHOLE_RUPEES"],
		["1e3", "NOT_A_NUMBER"],
		["about 500", "NOT_A_NUMBER"],
		["", "NOT_A_NUMBER"],
	])("refuses %j with %s", (input, code) => {
		expect(() => pkr(input)).toThrow(MoneyError);
		try {
			pkr(input);
		} catch (error) {
			expect((error as MoneyError).code).toBe(code);
		}
	});

	it("refuses another currency instead of converting it", () => {
		expect(() => pkr({ amount: "20", currency: "USD" })).toThrow(/PKR/);
	});

	it("adds exactly with integers, never floats", () => {
		// 0.1 + 0.2 style drift cannot happen: amounts are whole rupees held as bigint.
		expect(formatPkr(sumRupees(["9007199254740993", "2"]))).toBe("9007199254740995");
	});
});

describe("KSoR: only what `ksor build` admitted reaches the worker", () => {
	it("admits the approved rules and none of the drafts (4, 7, 14)", () => {
		const orders = ADMITTED_RULES.map((r) => r.order);
		for (const approved of [1, 2, 3, 5, 6, 11, 12, 18, 19]) expect(orders).toContain(approved);
		for (const draft of [4, 7, 14]) expect(orders).not.toContain(draft);
		for (const r of ADMITTED_RULES) expect(r.status).toBe("stable");
	});

	it("names every rule with its document and version", () => {
		const r = rule(6);
		expect(r.path).toMatch(/^rules\/06-/);
		expect(r.version).toMatch(/^[0-9a-f]{12}$/);
		expect(cite(6)).toBe(`${r.path}@${r.version}`);
	});

	it("refuses to use a draft rule as a control", () => {
		expect(() => rule(4)).toThrow(RuleNotAdmitted);
		expect(() => rule(14)).toThrow(RuleNotAdmitted);
	});
});
