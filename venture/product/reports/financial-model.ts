// Twelve months of customers, contribution and cash (step 49). Every input says whether it was measured,
// quoted or guessed. Today almost all are guessed: no shop has paid yet.
import type { Rate } from "./contribution.ts";
import { BASE, leaves } from "./sensitivity.ts";

export interface Plan {
	readonly startCash: Rate;
	readonly newShopsPerMonth: Rate;
	/** Share of paying shops that leave each month, 0 to 1. */
	readonly churn: Rate;
	readonly contributionPerShop: Rate;
	readonly freeMonths: Rate;
	/** What a shop's free month costs us: nothing is charged, but the review and the model are paid. */
	readonly freeMonthCost: Rate;
	readonly fixedPerMonth: Rate;
}
export interface MonthRow { readonly month: number; readonly payingShops: number; readonly freeShops: number; readonly contribution: number; readonly fixed: number; readonly net: number; readonly cash: number }

export function project(p: Plan, months = 12): MonthRow[] {
	const out: MonthRow[] = [];
	let paying = 0;
	let cash = p.startCash.value;
	const waiting: number[] = [];
	for (let month = 1; month <= months; month++) {
		// Those whose free months have ended start to pay; then the month's leavers go.
		waiting.push(p.newShopsPerMonth.value);
		const joins = waiting.length > p.freeMonths.value ? waiting.shift()! : 0;
		paying = paying * (1 - p.churn.value) + joins;
		const free = waiting.reduce((a, b) => a + b, 0);
		const contribution = paying * p.contributionPerShop.value - free * p.freeMonthCost.value;
		const net = contribution - p.fixedPerMonth.value;
		cash += net;
		out.push({ month, payingShops: Math.round(paying * 10) / 10, freeShops: free, contribution: Math.round(contribution), fixed: p.fixedPerMonth.value, net: Math.round(net), cash: Math.round(cash) });
	}
	return out;
}
/** The first month that ends with no money left; null when it doesn't happen in the period. */
export const runsOutIn = (rows: readonly MonthRow[]) => rows.find((r) => r.cash < 0)?.month ?? null;
/** Paying shops needed to cover the fixed costs. Null when a shop leaves nothing. */
export const breakEvenShops = (p: Plan) => (p.contributionPerShop.value > 0 ? Math.ceil(p.fixedPerMonth.value / p.contributionPerShop.value) : null);

const guess = (value: number, source: string): Rate => ({ value, label: "guessed", source });
const shared = {
	// Not known: the founder fills in the real figure. With 0, "runs out" means "needs money from month one".
	startCash: guess(0, "the founder's to fill in"),
	freeMonths: guess(1, "a proposal, PLAN.freeMonths in billing.ts"),
	freeMonthCost: guess(BASE.price - leaves(BASE), "first-price.md, cost of one job"),
	// 60 hours a month of the founder's time at the same guessed PKR 500 an hour; hosting is on free plans.
	fixedPerMonth: guess(30_000, "60 founder hours at PKR 500"),
};
export const SCENARIOS: Record<"slow" | "expected" | "fast", Plan> = {
	slow: { ...shared, newShopsPerMonth: guess(1, "no evidence yet"), churn: guess(0.1, "no evidence yet"), contributionPerShop: guess(leaves({ ...BASE, reviewMinutes: 60 }), "first-price.md with 60 review minutes") },
	expected: { ...shared, newShopsPerMonth: guess(3, "the stop line: 3 of 10 owners pay"), churn: guess(0.05, "no evidence yet"), contributionPerShop: guess(leaves(BASE), "first-price.md") },
	fast: { ...shared, newShopsPerMonth: guess(8, "no evidence yet"), churn: guess(0.03, "no evidence yet"), contributionPerShop: guess(leaves({ ...BASE, reviewMinutes: 15 }), "first-price.md with 15 review minutes") },
};

/** One funding round: who owns what after it. The option pool comes out of the owners' side, before the money. */
export function round(owners: Record<string, number>, r: { preMoney: number; raised: number; poolAfter: number }): Record<string, number> {
	const investor = r.raised / (r.preMoney + r.raised);
	const left = 1 - investor - r.poolAfter;
	if (left <= 0) throw new Error("nothing is left for the owners");
	const { pool: _old, ...rest } = owners;
	const before = Object.values(rest).reduce((a, b) => a + b, 0);
	const out: Record<string, number> = {};
	for (const [who, share] of Object.entries(rest)) out[who] = (share / before) * left;
	const name = `investors ${Object.keys(rest).filter((k) => k.startsWith("investors")).length + 1}`;
	return { ...out, [name]: investor, pool: r.poolAfter };
}

export function planAsText(name: string, p: Plan): string {
	const rows = project(p);
	return [`## ${name}`, "", "| Month | Paying shops | Free shops | Contribution | Fixed | Net | Cash |", "| ---: | ---: | ---: | ---: | ---: | ---: | ---: |", ...rows.map((r) => `| ${r.month} | ${r.payingShops} | ${r.freeShops} | ${r.contribution} | ${r.fixed} | ${r.net} | ${r.cash} |`), "", `Break-even: ${breakEvenShops(p) ?? "never"} paying shops. Money needed over the year, from zero: PKR ${Math.max(0, -Math.min(...rows.map((r) => r.cash)))}.`].join("\n");
}
