// The small jobs the five-minute sweep also does (steps 31 to 33, 37, 43 and 44). Each one stands alone:
// one that fails is logged and the others still run. All are safe to run twice.
import type { ProcessRuntime } from "./runtime.ts";
import { eachAlone } from "./each.ts";

/** True in the sweep that falls in the first five minutes of this hour (UTC). */
export function isAt(time: number, when: { hour: number; weekday?: number; day?: number }): boolean {
	const d = new Date(time);
	return d.getUTCHours() === when.hour && d.getUTCMinutes() < 5 && (when.weekday === undefined || d.getUTCDay() === when.weekday) && (when.day === undefined || d.getUTCDate() === when.day);
}

export async function upkeep(rt: Pick<ProcessRuntime, "platform" | "upkeep" | "shopOwners">, time: number, retention: boolean): Promise<void> {
	const p = rt.platform;
	if (!p) return;
	const forEachShop = async (work: (companyId: string) => Promise<unknown>) => {
		for (const s of await rt.shopOwners()) await work(s.companyId);
	};
	const jobs: [string, () => Promise<unknown>][] = [
		["forget_placeholders", async () => rt.upkeep?.forgetPlaceholders(time)],
		["embed_documents", async () => p.search?.embedWaiting()],
		["charge_closed_months", () => p.billing.chargeDue(time)],
	];
	if (isAt(time, { hour: 2 })) jobs.push(["settle_canaries", () => forEachShop((c) => p.learning.settleCanary(c, time))]);
	if (isAt(time, { hour: 2 }) && retention) jobs.push(["remove_expired", async () => rt.upkeep?.removeExpired(time)]);
	if (isAt(time, { hour: 3, weekday: 1 })) jobs.push(["dream", () => forEachShop((c) => p.learning.dream(c, time))]);
	if (isAt(time, { hour: 4, day: 1 })) jobs.push(["access_reviews", () => forEachShop((c) => p.activity.startReview(c, new Date(time).toISOString().slice(0, 7), time))]);
	if (isAt(time, { hour: 5, weekday: 1 })) jobs.push(["weekly_brief", async () => console.log(JSON.stringify({ event: "weekly_brief", text: await rt.upkeep?.brief(time) }))]);
	await eachAlone(jobs, ([, run]) => run().then(() => undefined), ([job], error) => console.error(JSON.stringify({ event: "upkeep_failed", job, kind: error instanceof Error ? error.name : "unknown" })));
}
