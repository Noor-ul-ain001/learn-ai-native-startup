// The founder's Monday brief (step 42): last week's numbers, sent to the log by the sweep. Totals only:
// no shop's ID, no customer, no amount owed.
import { contribution, statementAsText, type Charge } from "../../reports/contribution.ts";
import { levelsAsText, serviceLevels } from "../../reports/service-levels.ts";
import type { TenantDb } from "./tenant-db.ts";
import type { StoredUsage } from "./usage.ts";
import { reportAsText, weeklyReport, weekOf } from "./weekly-report.ts";

const WEEK = 7 * 86_400_000;
export const allCharges = (db: TenantDb): Promise<Charge[]> =>
	db.system(async (q) => (await q("select c.company_id, c.charge_key, c.amount_pkr::text as amount, coalesce(d.outcome = 'upheld', false) as credited from charges c left join disputes d using (company_id, charge_key)")).rows.map((r) => ({ companyId: String(r.company_id), month: String(r.charge_key).replace("close:", ""), amountPkr: String(r.amount), credited: Boolean(r.credited) })));

export function weeklyBrief(rows: readonly StoredUsage[], charges: readonly Charge[], now: number): string {
	const week = weekOf(now - WEEK);
	const from = Date.parse(`${week}T00:00:00Z`);
	const lastMonth = new Date(Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
	return [reportAsText(weeklyReport(rows, week, now)), levelsAsText(serviceLevels(rows, from, from + WEEK)), statementAsText(contribution(rows, charges, lastMonth))].join("\n\n");
}
