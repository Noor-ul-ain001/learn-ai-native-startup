// Steps 35, 36, 42 and 49: the numbers the founder decides with, on made-up rows.
import { describe, expect, it } from "vitest";
import { contribution, reconcile, statementAsText, type Charge } from "../../reports/contribution.ts";
import { breakEvenShops, project, round, runsOutIn, SCENARIOS, type Plan } from "../../reports/financial-model.ts";
import { BASE, breakEvenMinutes, leaves, priceFloor, sensitivity, unitEconomics } from "../../reports/sensitivity.ts";
import { levelsAsText, serviceLevels } from "../../reports/service-levels.ts";
import { weeklyBrief } from "../../src/platform/brief.ts";
import { closeJob, memoryUsage, pageJob, type NewUsage } from "../../src/platform/usage.ts";
import { statusPage } from "../../src/pages/status-page.ts";

const at = Date.parse("2026-12-10T10:00:00Z");
async function rowsOf(list: [string, Partial<NewUsage> & Pick<NewUsage, "job" | "kind">][]) {
	const usage = memoryUsage();
	for (const [i, [shop, r]] of list.entries()) await usage.record(shop, { key: `k${i}`, at, ...r });
	return usage.all();
}
const charge = (companyId: string, amountPkr: string, credited = false): Charge => ({ companyId, month: "2026-11", amountPkr, credited });

describe("the contribution statement", () => {
	it("adds up one shop's month by hand, and names no shop", async () => {
		const rows = await rowsOf([
			["shop-secret-id", { job: pageJob("2026-11-30"), kind: "page_read", costUsd: 0.1, worker: "page-reader" }],
			["shop-secret-id", { job: pageJob("2026-11-30"), kind: "page_decided", reviewMinutes: 30, outcome: "accepted" }],
			["shop-secret-id", { job: closeJob("2026-11"), kind: "close_ended", outcome: "accepted" }],
			["shop-secret-id", { job: pageJob("2026-12-01"), kind: "page_read", costUsd: 5 }], // another month
		]);
		const s = contribution(rows, [charge("shop-secret-id", "1000")], "2026-11");
		// 1,000 − 0.1 × 280 − 50 − half an hour at 500
		expect(s.shops[0]).toMatchObject({ shop: "Shop 1", revenue: 1000, model: 28, runtime: 50, review: 250, contribution: 672 });
		expect(s.workers).toEqual([{ worker: "page-reader", calls: 1, model: 28 }]);
		expect(statementAsText(s)).not.toContain("shop-secret-id");
	});
	it("a credited month earns nothing, and one shop's costs never land on another", async () => {
		const rows = await rowsOf([["a", { job: pageJob("2026-11-02"), kind: "page_read", costUsd: 1 }]]);
		const s = contribution(rows, [charge("a", "1000", true), charge("b", "1000")], "2026-11");
		expect(s.shops.map((x) => x.contribution)).toEqual([1000, -280]);
	});
	it("says when a cost was never measured", async () => {
		const s = contribution(await rowsOf([["a", { job: pageJob("2026-11-02"), kind: "page_read" }], ["a", { job: pageJob("2026-11-02"), kind: "page_decided", outcome: "accepted" }]]), [], "2026-11");
		expect(s).toMatchObject({ callsWithoutCost: 1, decisionsWithoutTime: 1 });
		expect(statementAsText(s)).toMatch(/the model line is a minimum[\s\S]*the review line is a minimum/);
	});
	it("asks for a reason only when a bill is more than five percent away", () => {
		expect(reconcile([{ provider: "x", billedUsd: 100, expectedUsd: 95 }, { provider: "y", billedUsd: 100, expectedUsd: 94 }, { provider: "z", billedUsd: 0, expectedUsd: 0 }]).map((r) => r.needsReason)).toEqual([false, true, false]);
	});
});

describe("prices and sensitivity", () => {
	it("agrees with first-price.md", () => {
		expect(leaves(BASE)).toBe(600);
		expect(breakEvenMinutes(BASE)).toBe(102);
		expect(sensitivity().find((s) => s.assumption === "reviewMinutes")).toEqual({ assumption: "reviewMinutes", half: 725, base: 600, double: 350 });
		expect([priceFloor(BASE, 0.5), priceFloor(BASE, 0.7)]).toEqual([800, 1334]);
	});
	it("gives no cost to win a customer when nobody was won", () => {
		expect(unitEconomics({ outreachPkr: 5000, customersWon: 0, contributionPerMonth: 600, monthsStayed: 6 })).toMatchObject({ cac: null, paybackMonths: null });
		expect(unitEconomics({ outreachPkr: 6000, customersWon: 2, contributionPerMonth: 600, monthsStayed: 10 })).toEqual({ cac: 3000, ltv: 6000, paybackMonths: 5, ltvToCac: 2 });
	});
});

describe("the financial model", () => {
	const n = (value: number) => ({ value, label: "guessed" as const, source: "test" });
	const plan: Plan = { startCash: n(1000), newShopsPerMonth: n(2), churn: n(0.5), contributionPerShop: n(100), freeMonths: n(1), freeMonthCost: n(40), fixedPerMonth: n(300) };
	it("matches three months worked out by hand", () => {
		// Month 1: 2 free, −80 −300. Month 2: 2 pay, 2 free, 200 −80 −300. Month 3: 1 + 2 pay, 300 −80 −300.
		expect(project(plan, 3).map((r) => [r.payingShops, r.net, r.cash])).toEqual([[0, -380, 620], [2, -180, 440], [3, -80, 360]]);
	});
	it("finds break-even and the month the money ends", () => {
		expect(breakEvenShops(plan)).toBe(3);
		expect(breakEvenShops({ ...plan, contributionPerShop: n(0) })).toBeNull();
		expect(runsOutIn(project({ ...plan, startCash: n(500) }))).toBe(2);
		for (const s of Object.values(SCENARIOS)) for (const rate of Object.values(s)) expect(rate.label).toBe("guessed");
	});
	it("a round's shares always add up to one, and later rounds dilute earlier investors too", () => {
		const one = round({ founder: 1 }, { preMoney: 4, raised: 1, poolAfter: 0.1 });
		expect(one).toEqual({ founder: expect.closeTo(0.7), "investors 1": 0.2, pool: 0.1 });
		const two = round(one, { preMoney: 9, raised: 1, poolAfter: 0.1 });
		expect(Object.values(two).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
		expect(two["investors 1"]).toBeLessThan(0.2);
		expect(() => round({ founder: 1 }, { preMoney: 1, raised: 9, poolAfter: 0.2 })).toThrow();
	});
});

describe("service levels", () => {
	const week = [Date.parse("2026-12-07T00:00:00Z"), Date.parse("2026-12-14T00:00:00Z")] as const;
	it("alerts when pages fail or cost jumps, and not on three pages", async () => {
		const pages = (count: number, failed: number, costUsd: number) => rowsOf(Array.from({ length: count }, (_, i) => ["a", { job: pageJob("2026-12-09"), kind: "page_read" as const, costUsd, ...(i < failed ? { outcome: "failed" as const } : {}) }]));
		expect(serviceLevels(await pages(20, 2, 0.001), ...week).levels[0]).toMatchObject({ met: 18, of: 20, alert: true });
		expect(serviceLevels(await pages(3, 2, 0.001), ...week).levels[0]!.alert).toBe(false);
		expect(levelsAsText(serviceLevels(await pages(20, 0, 0.5), ...week))).toContain("ALERT cost for each page");
	});
	it("counts a close as late after seven days in Pakistan time", async () => {
		const close = async (time: string) => serviceLevels(await rowsOf([["a", { job: closeJob("2026-11"), kind: "close_ended", outcome: "accepted", at: Date.parse(time) }]]), 0, Date.parse("2027-01-01")).levels[1]!.met;
		expect(await close("2026-12-07T18:59:00Z")).toBe(1);
		expect(await close("2026-12-07T19:01:00Z")).toBe(0);
	});
});

it("the Monday brief holds totals and never a shop's ID", async () => {
	const text = weeklyBrief(await rowsOf([["shop-secret-id", { job: pageJob("2026-12-09"), kind: "page_read", costUsd: 0.01 }]]), [charge("shop-secret-id", "1000")], Date.parse("2026-12-14T05:00:00Z"));
	expect(text).toContain("Week of 2026-12-07");
	expect(text).toContain("Contribution for 2026-11");
	expect(text).not.toContain("shop-secret-id");
});

it("the status page tells the truth when the books can't be reached, and says no more than that", async () => {
	const up = await statusPage(async () => 1);
	expect([up.status, await up.text()]).toEqual([200, expect.stringContaining("Working.")]);
	const down = await statusPage(async () => { throw new Error("password for host-x refused"); }, [{ day: "2026-12-01", what: "<b>Slow</b> pages", state: "fixed" }]);
	const said = await down.text();
	expect(down.status).toBe(503);
	expect(said).toContain("Nothing is lost");
	expect(said).not.toMatch(/host-x|<b>/);
});
