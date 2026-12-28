// The monthly contribution statement (step 36), per shop and per worker, from usage rows and charges.
// Contribution I: what a shop's month leaves after model, runtime and review. Contribution II: after the
// platform's fixed bills. These are management figures in rupees and paisa, never a shop's books.
import type { StoredUsage } from "../src/platform/usage.ts";

export interface Rate { readonly value: number; readonly label: "measured" | "quoted" | "guessed"; readonly source: string }
/** From venture/docs/first-price.md. A guessed rate stays guessed in every report made from it. */
export const RATES = {
	pkrPerUsd: { value: 280, label: "guessed", source: "founder's planning rate, 2026-12-20" },
	reviewerPkrPerHour: { value: 500, label: "guessed", source: "first-price.md" },
	runtimePkrPerClose: { value: 50, label: "guessed", source: "first-price.md, a flat placeholder" },
	platformPkrPerMonth: { value: 0, label: "quoted", source: "every service is on its free plan" },
} as const satisfies Record<string, Rate>;
export type Rates = { readonly [K in keyof typeof RATES]: Rate };

export interface Charge { readonly companyId: string; readonly month: string; readonly amountPkr: string; readonly credited: boolean }
export interface ShopLine {
	/** "Shop 1", in order of revenue. The report never holds a shop's ID or name. */
	readonly shop: string;
	readonly revenue: number; readonly model: number; readonly runtime: number; readonly review: number; readonly contribution: number;
	/** What the rows don't say. A cost that wasn't measured makes the contribution look better than it is. */
	readonly callsWithoutCost: number; readonly decisionsWithoutTime: number;
}
export interface Statement {
	readonly month: string; readonly shops: readonly ShopLine[];
	readonly workers: readonly { worker: string; calls: number; model: number }[];
	readonly contributionI: number; readonly platform: number; readonly contributionII: number;
	readonly callsWithoutCost: number; readonly decisionsWithoutTime: number;
}

const round = (n: number) => Math.round(n * 100) / 100;
const total = <T>(rows: readonly T[], of: (r: T) => number) => round(rows.reduce((n, r) => n + of(r), 0));
/** The month a job belongs to: a page read on the 1st for the 31st belongs to the old month. */
export const monthOfJob = (job: string) => /^(?:page|close):(\d{4}-\d{2})/.exec(job)?.[1] ?? null;

export function contribution(rows: readonly StoredUsage[], charges: readonly Charge[], month: string, rates: Rates = RATES): Statement {
	const mine = rows.filter((r) => monthOfJob(r.job) === month);
	const billed = charges.filter((c) => c.month === month);
	const lines = [...new Set([...mine.map((r) => r.companyId), ...billed.map((c) => c.companyId)])].map((id) => {
		const own = mine.filter((r) => r.companyId === id);
		const decided = own.filter((r) => r.kind === "page_decided");
		const revenue = total(billed.filter((c) => c.companyId === id && !c.credited), (c) => Number(c.amountPkr));
		const model = round(own.reduce((n, r) => n + (r.costUsd ?? 0), 0) * rates.pkrPerUsd.value);
		const runtime = round(own.filter((r) => r.kind === "close_ended").length * rates.runtimePkrPerClose.value);
		const review = round((decided.reduce((n, r) => n + (r.reviewMinutes ?? 0), 0) / 60) * rates.reviewerPkrPerHour.value);
		return { revenue, model, runtime, review, contribution: round(revenue - model - runtime - review), callsWithoutCost: own.filter((r) => r.kind === "page_read" && r.costUsd === null).length, decisionsWithoutTime: decided.filter((r) => r.reviewMinutes === null).length };
	});
	const shops = lines.sort((a, b) => b.revenue - a.revenue || b.contribution - a.contribution).map((l, i) => ({ shop: `Shop ${i + 1}`, ...l }));
	const calls = mine.filter((r) => r.kind === "page_read");
	const workers = [...new Set(calls.map((r) => r.worker ?? "not recorded"))].map((worker) => {
		const own = calls.filter((r) => (r.worker ?? "not recorded") === worker);
		return { worker, calls: own.length, model: round(own.reduce((n, r) => n + (r.costUsd ?? 0), 0) * rates.pkrPerUsd.value) };
	});
	const contributionI = total(shops, (s) => s.contribution);
	const platform = rates.platformPkrPerMonth.value;
	return { month, shops, workers, contributionI, platform, contributionII: round(contributionI - platform), callsWithoutCost: total(shops, (s) => s.callsWithoutCost), decisionsWithoutTime: total(shops, (s) => s.decisionsWithoutTime) };
}

export interface Bill { readonly provider: string; readonly billedUsd: number; readonly expectedUsd: number }
/** Our own count against a provider's bill. Over five percent apart needs a written reason. */
export function reconcile(bills: readonly Bill[]) {
	return bills.map((b) => {
		const difference = round(b.billedUsd - b.expectedUsd);
		const share = b.billedUsd === 0 && b.expectedUsd === 0 ? 0 : Math.abs(difference) / Math.max(b.billedUsd, b.expectedUsd);
		return { ...b, difference, needsReason: share > 0.05 };
	});
}

export function statementAsText(s: Statement): string {
	return [
		`Contribution for ${s.month}, in PKR`,
		"| Shop | Revenue | Model | Runtime | Review | Contribution I |",
		"| --- | ---: | ---: | ---: | ---: | ---: |",
		...s.shops.map((l) => `| ${l.shop} | ${l.revenue} | ${l.model} | ${l.runtime} | ${l.review} | ${l.contribution} |`),
		"",
		...s.workers.map((w) => `Worker ${w.worker}: ${w.calls} model calls, PKR ${w.model}`),
		`Contribution I: ${s.contributionI}   Platform: ${s.platform}   Contribution II: ${s.contributionII}`,
		...(s.callsWithoutCost ? [`${s.callsWithoutCost} model calls reported no cost, so the model line is a minimum.`] : []),
		...(s.decisionsWithoutTime ? [`${s.decisionsWithoutTime} pages have no review time, so the review line is a minimum.`] : []),
	].join("\n");
}
