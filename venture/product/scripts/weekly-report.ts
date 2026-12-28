// The weekly report (step 25).
//   npx tsx scripts/weekly-report.ts --made-up            fifty made-up jobs, on a local Postgres stand-in
//   node --env-file=.dev.vars --import tsx scripts/weekly-report.ts [YYYY-MM-DD]   the database's own rows
import { neon } from "@neondatabase/serverless";
import { PGlite } from "@electric-sql/pglite";
import { tenantDb } from "../src/platform/tenant-db.ts";
import { closeJob, neonUsage, pageJob, usageSql } from "../src/platform/usage.ts";
import { routingAsText, routingReport } from "../src/platform/routing-report.ts";
import { reportAsText, weeklyReport, weekOf } from "../src/platform/weekly-report.ts";

const DAY = 86_400_000;

async function madeUp(): Promise<void> {
	const db = new PGlite();
	const usage = neonUsage(tenantDb({ query: async (t, p = []) => ({ rows: (await db.query(t, p as unknown[])).rows as Record<string, unknown>[] }), exec: async (t) => void (await db.exec(t)) }));
	await db.exec(usageSql);
	// Invented numbers, the same every run: four shops, 48 pages and 2 closes. They only show that the report works.
	const shops = [{ start: "2026-11-02", days: 24 }, { start: "2026-11-02", days: 12 }, { start: "2026-11-23", days: 9 }, { start: "2026-11-30", days: 3 }];
	let n = 0;
	for (const [s, shop] of shops.entries()) {
		const company = `made-up-shop-${s + 1}`;
		for (let i = 0; i < shop.days; i++) {
			// The first shop's pages reach past day 30; the others are daily.
			const at = Date.parse(`${shop.start}T17:00:00Z`) + (s === 0 && i > 11 ? i + 11 : i) * DAY;
			const job = pageJob(new Date(at).toISOString().slice(0, 10));
			await usage.record(company, { job, kind: "page_read", key: `read:${job}`, at, model: "made-up-model", tokensIn: 1500, tokensOut: 400, costUsd: 0.0004, worker: "page-reader", dataClass: "public", fallbackFrom: n % 12 === 5 ? "made-up-first-model" : null });
			await usage.record(company, { job, kind: "page_decided", key: `decided:${job}`, at: at + 240_000, reviewMinutes: 2 + (n % 5), outcome: n % 3 === 0 ? "accepted" : "corrected" });
			n++;
		}
		if (s < 2) await usage.record(company, { job: closeJob("2026-11"), kind: "close_ended", key: "closed:2026-11", at: Date.parse("2026-12-01T09:00:00Z"), outcome: "accepted" });
	}
	const rows = await usage.all();
	console.log(`MADE-UP DATA: ${new Set(rows.map((r) => `${r.companyId}|${r.job}`)).size} jobs. Not a result.\n`);
	console.log(reportAsText(weeklyReport(rows, "2026-11-30", Date.parse("2026-12-10T00:00:00Z"))));
	console.log(`\n${routingAsText(routingReport(rows, "2026-11-30"))}`);
	await db.close();
}

async function real(): Promise<void> {
	const url = process.env.DATABASE_URL;
	if (!url) throw new Error("DATABASE_URL must be set in .dev.vars");
	const http = neon(url);
	const usage = neonUsage(tenantDb({ query: async (t, p = []) => ({ rows: (await http.query(t, p as unknown[])) as Record<string, unknown>[] }), exec: async () => { throw new Error("read only"); } }));
	const now = Date.now();
	const [rows, week] = [await usage.all(), process.argv[2] ?? weekOf(now)];
	console.log(`${reportAsText(weeklyReport(rows, week, now))}\n\n${routingAsText(routingReport(rows, week))}`);
}

await (process.argv.includes("--made-up") ? madeUp() : real());
