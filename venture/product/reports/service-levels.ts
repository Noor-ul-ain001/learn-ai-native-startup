// Three promises, measured from usage rows (step 35). The targets are proposals in docs/service-levels.md.
import type { StoredUsage } from "../src/platform/usage.ts";
import { monthOfJob } from "./contribution.ts";

const DAY = 86_400_000;
export const LEVELS = { pagesRead: 0.95, closesInTime: 0.9, closeWithinDays: 7, costPerPageUsd: 0.02 } as const;
export interface Level { readonly name: string; readonly met: number; readonly of: number; readonly target: number; readonly alert: boolean }
/** Too few to judge: one bad page of three is not an outage. */
const ENOUGH = 10;

export function serviceLevels(rows: readonly StoredUsage[], from: number, to: number): { levels: Level[]; costPerPageUsd: number | null; costAlert: boolean } {
	const now = rows.filter((r) => r.at >= from && r.at < to);
	const reads = now.filter((r) => r.kind === "page_read");
	const closes = now.filter((r) => r.kind === "close_ended" && monthOfJob(r.job));
	const endOf = (month: string) => { const [y, m] = month.split("-").map(Number); return Date.UTC(y!, m!, 1) - 5 * 3_600_000; }; // midnight in Pakistan
	const level = (name: string, met: number, of: number, target: number): Level => ({ name, met, of, target, alert: of >= ENOUGH && met / of < target });
	const priced = reads.filter((r) => r.costUsd !== null);
	const costPerPageUsd = priced.length ? priced.reduce((n, r) => n + r.costUsd!, 0) / priced.length : null;
	return {
		levels: [
			level("pages read without a failure", reads.filter((r) => r.outcome !== "failed").length, reads.length, LEVELS.pagesRead),
			level(`months closed within ${LEVELS.closeWithinDays} days of their end`, closes.filter((r) => r.outcome === "accepted" && r.at <= endOf(monthOfJob(r.job)!) + LEVELS.closeWithinDays * DAY).length, closes.length, LEVELS.closesInTime),
		],
		costPerPageUsd,
		costAlert: priced.length >= ENOUGH && costPerPageUsd! > LEVELS.costPerPageUsd,
	};
}
export const levelsAsText = (s: ReturnType<typeof serviceLevels>) =>
	[...s.levels.map((l) => `${l.alert ? "ALERT " : ""}${l.name}: ${l.of ? `${l.met} of ${l.of}` : "none yet"} (target ${Math.round(l.target * 100)}%)`), `${s.costAlert ? "ALERT " : ""}cost for each page: ${s.costPerPageUsd === null ? "not measured" : `$${s.costPerPageUsd.toFixed(5)}`} (limit $${LEVELS.costPerPageUsd})`].join("\n");
