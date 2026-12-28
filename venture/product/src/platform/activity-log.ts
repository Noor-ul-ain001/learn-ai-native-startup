// What the governed door doesn't see (step 33): sign-ins, role changes, keys, exports, deletions and
// settings. What was done to customers' records is the door's own audit: this is not a second copy.
import { tenantTablesSql, type TenantDb } from "./tenant-db.ts";

export type Activity = "sign_in" | "member_added" | "role_changed" | "member_removed" | "key_created" | "key_revoked" | "webhook_added" | "webhook_removed" | "worker_changed" | "document_added" | "document_removed" | "export" | "access_review_confirmed" | "skill_changed" | "plan_changed" | "administrator_action";
export interface ActivityRow { readonly at: number; readonly by: string; readonly what: Activity; readonly subject: string | null }

export const activitySql = tenantTablesSql(
	`create table if not exists activity_log (seq bigserial primary key, company_id text not null, at bigint not null, by_user text not null, what text not null, subject text);
create table if not exists access_reviews (company_id text not null, month text not null, roster jsonb not null, made_at bigint not null, confirmed_by text, confirmed_at bigint, primary key (company_id, month));`,
	{ activity_log: "select, insert", access_reviews: "select, insert, update" },
);

export interface AccessReview { readonly month: string; readonly roster: { userId: string; role: string }[]; readonly confirmedBy: string | null; readonly confirmedAt: number | null }
export interface ActivityLog {
	add(companyId: string, row: ActivityRow): Promise<void>;
	/** The same line in every shop the person belongs to: a sign-in is to all of them. */
	addForPerson(row: ActivityRow): Promise<void>;
	list(companyId: string, limit?: number): Promise<ActivityRow[]>;
	/** Monthly: writes down who has which role. Running it twice changes nothing. */
	startReview(companyId: string, month: string, at: number): Promise<void>;
	reviews(companyId: string): Promise<AccessReview[]>;
	confirmReview(companyId: string, month: string, by: string, at: number): Promise<boolean>;
}

export function neonActivityLog(db: TenantDb): ActivityLog {
	return {
		add: (companyId, r) => db.in(companyId, async (q) => void (await q("insert into activity_log (company_id, at, by_user, what, subject) values ($1,$2,$3,$4,$5)", [companyId, r.at, r.by, r.what, r.subject]))),
		async addForPerson(r) {
			const shops = await db.system(async (q) => (await q("select company_id from memberships where user_id = $1", [r.by])).rows);
			for (const s of shops) await this.add(String(s.company_id), r);
		},
		list: (companyId, limit = 200) => db.in(companyId, async (q) => (await q("select * from activity_log order by seq desc limit $1", [limit])).rows.map((r) => ({ at: Number(r.at), by: String(r.by_user), what: r.what as Activity, subject: (r.subject as string | null) ?? null }))),
		startReview: (companyId, month, at) =>
			db.in(companyId, async (q) => {
				const roster = (await q("select user_id, role from memberships order by role, user_id")).rows.map((r) => ({ userId: String(r.user_id), role: String(r.role) }));
				await q("insert into access_reviews (company_id, month, roster, made_at) values ($1,$2,$3::jsonb,$4) on conflict do nothing", [companyId, month, JSON.stringify(roster), at]);
			}),
		reviews: (companyId) =>
			db.in(companyId, async (q) => (await q("select * from access_reviews order by month desc")).rows.map((r) => ({ month: String(r.month), roster: r.roster as AccessReview["roster"], confirmedBy: (r.confirmed_by as string | null) ?? null, confirmedAt: r.confirmed_at == null ? null : Number(r.confirmed_at) }))),
		confirmReview: (companyId, month, by, at) => db.in(companyId, async (q) => (await q("update access_reviews set confirmed_by = $2, confirmed_at = $3 where month = $1 and confirmed_at is null returning 1", [month, by, at])).rows.length > 0),
	};
}
