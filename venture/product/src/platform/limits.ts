// Limits per shop and caller (step 29): a counter per bucket and window, counted in one statement so
// two calls at once are both counted.
import { tenantTablesSql, type TenantDb } from "./tenant-db.ts";

export const LIMITS = {
	/** Calls through one API key, or by one member through the connector. */
	calls: { max: 60, windowMs: 60_000 },
	/** Pages read by a model for one shop. A shop has one page a day; the rest is retries. */
	pages: { max: 30, windowMs: 24 * 60 * 60_000 },
} as const;

export const limitsSql = tenantTablesSql(
	`create table if not exists rate_counters (company_id text not null, bucket text not null, since bigint not null, n int not null, primary key (company_id, bucket));`,
	{ rate_counters: "select, insert, update" },
);

export interface Limits {
	/** False once the bucket is full. */
	take(companyId: string, bucket: string, limit: { max: number; windowMs: number }, now: number): Promise<boolean>;
}

export const neonLimits = (db: TenantDb): Limits => ({
	take: (companyId, bucket, limit, now) =>
		db.in(companyId, async (q) => {
			const { rows } = await q(
				`insert into rate_counters (company_id, bucket, since, n) values ($1,$2,$3,1) on conflict (company_id, bucket) do update set
				   n = case when rate_counters.since <= $4 then 1 else rate_counters.n + 1 end,
				   since = case when rate_counters.since <= $4 then excluded.since else rate_counters.since end returning n`,
				[companyId, bucket, now, now - limit.windowMs],
			);
			return Number(rows[0]!.n) <= limit.max;
		}),
});
