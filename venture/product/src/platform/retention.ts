// How long each kind of data stays (step 33), and the job that removes what is older. The periods are
// proposals until the founder has decided them with a lawyer (docs/deletion.md), so the job runs only
// where RETENTION_JOB is "on".
import type { TenantDb } from "./tenant-db.ts";

const DAY = 86_400_000;
export interface Kept { readonly what: string; readonly days: number; readonly sql: string }
/** `$1` is the time before which a row has expired. */
export const RETENTION: readonly Kept[] = [
	{ what: "page photos of closed months", days: 90, sql: "delete from page_photos p using periods c where c.company_id = p.company_id and c.month = to_char(p.day, 'YYYY-MM') and extract(epoch from c.closed_at) * 1000 < $1" },
	{ what: "feedback", days: 365, sql: "delete from feedback where at < $1" },
	{ what: "usage", days: 730, sql: "delete from usage where at < $1" },
	{ what: "notices for AI apps", days: 90, sql: "delete from mcp_events where at < $1" },
	{ what: "webhook deliveries that ended", days: 30, sql: "delete from webhook_deliveries where at < $1 and next_at is null" },
	{ what: "activity log", days: 730, sql: "delete from activity_log where at < $1" },
];

/** Removes what has expired, in every shop, as the database owner. Gives the rows removed by kind. */
export async function removeExpired(db: TenantDb, now: number): Promise<Record<string, number>> {
	const out: Record<string, number> = {};
	for (const k of RETENTION) out[k.what] = await db.system(async (q) => Number((await q(`with gone as (${k.sql} returning 1) select count(*)::int as n from gone`, [now - k.days * DAY])).rows[0]!.n));
	return out;
}
