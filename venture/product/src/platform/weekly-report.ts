// The founder's weekly numbers (step 25), worked out from usage rows only. The definitions are the ones
// in venture/docs/metrics.md; change both together. Money received isn't in these rows.
import type { StoredUsage } from "./usage.ts";

const DAY = 86_400_000;
export const ACTIVATION_DAYS = 7;
export const ACTIVATION_PAGES = 5;

export interface Share { readonly n: number; readonly of: number }
export interface Cohort { readonly week: string; readonly shops: number; readonly activated: Share; readonly day7: Share; readonly day30: Share }
export interface WeeklyReport {
	readonly week: string;
	readonly activeShops: number;
	readonly jobs: number;
	readonly modelCalls: number;
	readonly costUsd: number;
	/** Model calls whose cost the provider didn't report: the total leaves them out. */
	readonly callsWithoutCost: number;
	readonly costPerJobUsd: number | null;
	/** Pages accepted exactly as read, of the pages decided this week. */
	readonly acceptedAsRead: Share;
	readonly reviewMinutesMedian: number | null;
	readonly closedMonths: number;
	readonly cohorts: Cohort[];
}

const isoDay = (at: number) => new Date(at).toISOString().slice(0, 10);
/** The Monday (UTC) of a time's week. */
export const weekOf = (at: number): string => isoDay(at - ((new Date(at).getUTCDay() + 6) % 7) * DAY);
const confirmed = (r: StoredUsage) => r.kind === "page_decided" && (r.outcome === "accepted" || r.outcome === "corrected");

export function weeklyReport(rows: readonly StoredUsage[], week: string, now: number): WeeklyReport {
	const from = Date.parse(`${week}T00:00:00Z`);
	const inWeek = rows.filter((r) => r.at >= from && r.at < from + 7 * DAY);
	const calls = inWeek.filter((r) => r.kind === "page_read");
	const decided = inWeek.filter((r) => r.kind === "page_decided");
	const work = inWeek.filter((r) => r.kind !== "review_opened");
	const jobs = new Set(work.map((r) => `${r.companyId}|${r.job}`)).size;
	const costUsd = calls.reduce((s, r) => s + (r.costUsd ?? 0), 0);
	const minutes = decided.flatMap((r) => (r.reviewMinutes === null ? [] : [r.reviewMinutes])).sort((a, b) => a - b);

	const byShop = new Map<string, StoredUsage[]>();
	for (const r of rows) if (r.at < from + 7 * DAY) byShop.set(r.companyId, [...(byShop.get(r.companyId) ?? []), r]);
	const cohorts = new Map<string, { start: number; days: number[] }[]>();
	for (const mine of byShop.values()) {
		const start = Math.min(...mine.map((r) => r.at));
		const key = weekOf(start);
		cohorts.set(key, [...(cohorts.get(key) ?? []), { start, days: mine.filter(confirmed).map((r) => (r.at - start) / DAY) }]);
	}
	const end = Math.min(now, from + 7 * DAY);
	/** Counts only shops old enough to have had the chance. */
	const share = (shops: { start: number; days: number[] }[], age: number, ok: (days: number[]) => boolean): Share => {
		const old = shops.filter((s) => end - s.start >= age * DAY);
		return { n: old.filter((s) => ok(s.days)).length, of: old.length };
	};
	return {
		week,
		activeShops: new Set(decided.map((r) => r.companyId)).size,
		jobs,
		modelCalls: calls.length,
		costUsd,
		callsWithoutCost: calls.filter((r) => r.costUsd === null).length,
		costPerJobUsd: jobs ? costUsd / jobs : null,
		acceptedAsRead: { n: decided.filter((r) => r.outcome === "accepted").length, of: decided.length },
		reviewMinutesMedian: minutes.length ? minutes[Math.floor((minutes.length - 1) / 2)]! : null,
		closedMonths: inWeek.filter((r) => r.kind === "close_ended" && r.outcome === "accepted").length,
		cohorts: [...cohorts].sort(([a], [b]) => a.localeCompare(b)).map(([w, shops]) => ({
			week: w,
			shops: shops.length,
			activated: share(shops, ACTIVATION_DAYS, (d) => d.filter((x) => x < ACTIVATION_DAYS).length >= ACTIVATION_PAGES),
			day7: share(shops, 14, (d) => d.some((x) => x >= 7 && x < 14)),
			day30: share(shops, 37, (d) => d.some((x) => x >= 30 && x < 37)),
		})),
	};
}

const pct = (s: Share) => (s.of ? `${Math.round((100 * s.n) / s.of)}% (${s.n} of ${s.of})` : "too early");

export function reportAsText(r: WeeklyReport): string {
	return [
		`Week of ${r.week}`,
		`Active shops: ${r.activeShops}`,
		`Jobs: ${r.jobs}   Model calls: ${r.modelCalls}`,
		`Model cost: $${r.costUsd.toFixed(4)}   Per job: ${r.costPerJobUsd === null ? "-" : `$${r.costPerJobUsd.toFixed(5)}`}${r.callsWithoutCost ? `   (${r.callsWithoutCost} calls reported no cost)` : ""}`,
		`Pages accepted exactly as read: ${pct(r.acceptedAsRead)}`,
		`Median review time: ${r.reviewMinutesMedian === null ? "not measured" : `${r.reviewMinutesMedian} min`}`,
		`Months closed: ${r.closedMonths}`,
		"",
		"Started      Shops  Activated        Day 7            Day 30",
		...r.cohorts.map((c) => `${c.week}   ${String(c.shops).padEnd(6)} ${pct(c.activated).padEnd(16)} ${pct(c.day7).padEnd(16)} ${pct(c.day30)}`),
	].join("\n");
}
