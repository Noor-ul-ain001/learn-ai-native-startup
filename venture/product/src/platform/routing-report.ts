// The weekly routing report (step 29): model calls and cost by worker, model, activity and data class,
// and every fallback. Made from usage rows only.
import type { StoredUsage } from "./usage.ts";

export interface RoutingLine { worker: string; model: string; activity: string; dataClass: string; calls: number; failed: number; costUsd: number }
export function routingReport(rows: readonly StoredUsage[], week: string): { week: string; lines: RoutingLine[]; fallbacks: { from: string; to: string; times: number }[] } {
	const from = Date.parse(`${week}T00:00:00Z`);
	const calls = rows.filter((r) => r.kind === "page_read" && r.at >= from && r.at < from + 7 * 86_400_000);
	const lines = new Map<string, RoutingLine>();
	const fallbacks = new Map<string, { from: string; to: string; times: number }>();
	for (const r of calls) {
		const name = { worker: r.worker ?? "not recorded", model: r.model ?? "none", activity: "read_page", dataClass: r.dataClass ?? "not recorded" };
		const key = Object.values(name).join("|");
		const line = lines.get(key) ?? { ...name, calls: 0, failed: 0, costUsd: 0 };
		line.calls++;
		if (r.outcome === "failed") line.failed++;
		line.costUsd += r.costUsd ?? 0;
		lines.set(key, line);
		if (r.fallbackFrom) {
			const k = `${r.fallbackFrom}|${name.model}`;
			const f = fallbacks.get(k) ?? { from: r.fallbackFrom, to: name.model, times: 0 };
			f.times++;
			fallbacks.set(k, f);
		}
	}
	return { week, lines: [...lines.values()].sort((a, b) => b.costUsd - a.costUsd || b.calls - a.calls), fallbacks: [...fallbacks.values()] };
}
export function routingAsText(r: ReturnType<typeof routingReport>): string {
	return [
		`Model calls, week of ${r.week}`,
		...(r.lines.length ? r.lines.map((l) => `${l.worker} | ${l.model} | ${l.activity} | ${l.dataClass}: ${l.calls} calls, ${l.failed} failed, $${l.costUsd.toFixed(4)}`) : ["No model calls."]),
		r.fallbacks.length ? `Fallbacks: ${r.fallbacks.map((f) => `${f.from} -> ${f.to}, ${f.times} times`).join("; ")}` : "Fallbacks: none",
	].join("\n");
}
