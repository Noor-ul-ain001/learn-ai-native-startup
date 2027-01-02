// Deleting a shop, or one closed month's working papers, from Postgres (step 30). Append-only history is
// never rewritten: what a person wrote or a page said is erased from it, and its order, decisions and
// IDs stay. Every deletion leaves one record of what went, when and at whose request.
import { mayDelete } from "./leaving.ts";
import { tenantTablesSql } from "./tenant-db.ts";

export interface Statement { readonly sql: string; readonly params?: readonly unknown[] }
/** Runs all of them as the database owner in one transaction, or none. */
export type Atomically = (work: readonly Statement[]) => Promise<{ rows: Record<string, unknown>[] }[]>;

/** Rows deleted with the shop. A test compares this list and KEPT with the real database, so a new table can't be missed. */
export const DELETED_TABLES = [
	"assignments", "accounts", "page_photos", "day_checks", "days", "entries", "statements", "holds", "periods", "opening_balances", "idempotency", "proposals", "memberships",
	"inbox", "outbox", "mcp_events", "usage", "feedback", "worker_status", "rate_counters", "api_keys", "webhook_deliveries", "webhooks", "privacy_placeholders", "passages", "documents", "activity_log", "access_reviews", "disputes", "subscriptions", "company_skills", "connect_rules", "experience", "dreams", "candidates", "releases", "release_state", "departures", "phone_links", "phone_link_codes",
] as const;
/** Rows that stay, with what they said erased. */
export const KEPT_TABLES = ["audit", "case_records", "matters", "erasures", "charges"] as const;
/** Tables found by a member who belongs to no other shop. */
const PERSON_TABLES = ["session", "account", "oauthAccessToken", "oauthRefreshToken", "oauthConsent"] as const;

/** What a script can't reach, said every time. See docs/deletion.md. */
export const NOT_DELETED = [
	"Half-finished reviews in Durable Objects: each deletes itself 14 days after it was last used",
	"Neon's history: the old rows can be restored until the project's history window has passed",
	"Workflow run records at Cloudflare: IDs and months, no customer, until Cloudflare's retention ends",
	"Logs at Cloudflare: company IDs and tool names, no record contents, until retention ends",
	"What the shop's people already have in Claude, ChatGPT or WhatsApp",
	"What a model provider kept of the page photos it read",
] as const;

export const erasuresSql = tenantTablesSql(
	`create table if not exists erasures (company_id text not null, erasure_id text not null, scope text not null, requested_by text not null, at bigint not null, lineage jsonb not null, not_deleted jsonb not null, primary key (company_id, erasure_id));`,
	{ erasures: "select, insert" },
);

export interface Erasure {
	readonly erasureId: string;
	readonly scope: string;
	/** Rows deleted or erased, by table. */
	readonly lineage: Record<string, number>;
	readonly notDeleted: readonly string[];
	/** Tables that still hold something they shouldn't. Empty when the deletion is proved. */
	readonly left: string[];
}

const n = (r: { rows: Record<string, unknown>[] } | undefined) => Number(r?.rows[0]?.n ?? 0);
const counted = (table: string, sql: string, params: readonly unknown[]) => ({ table, sql: `with gone as (${sql} returning 1) select count(*)::int as n from gone`, params });
const eraseCase = (where: string, params: readonly unknown[]) => counted("case_records", `update case_records set summary = '[erased]', data = null, evidence = null, source = jsonb_build_object('kind', source->'kind') where ${where} and summary <> '[erased]'`, params);

const eraseAudit = (companyId: string) => counted("audit", "update audit set body = (body - 'detail' - 'evidence' - 'payloadHash' - 'idempotencyKey') || '{\"erased\": true}'::jsonb where company_id = $1 and not body ? 'erased'", [companyId]);

async function carryOut(run: Atomically, companyId: string, scope: string, requestedBy: string, at: number, work: { table: string; sql: string; params: readonly unknown[] }[], check: Statement & { tables: string[] }): Promise<Erasure> {
	const erasureId = crypto.randomUUID();
	const done = await run([{ sql: "select set_config('app.erasure', 'on', true)" }, ...work.map(({ sql, params }) => ({ sql, params }))]);
	const lineage: Record<string, number> = {};
	work.forEach((w, i) => (lineage[w.table] = (lineage[w.table] ?? 0) + n(done[i + 1])));
	const [left] = await run([check]);
	const still = check.tables.filter((t) => Number(left!.rows[0]![t]) > 0);
	await run([{ sql: "insert into erasures (company_id, erasure_id, scope, requested_by, at, lineage, not_deleted) values ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb)", params: [companyId, erasureId, scope, requestedBy, at, JSON.stringify({ rows: lineage, left: still }), JSON.stringify(NOT_DELETED)] }]);
	return { erasureId, scope, lineage, notDeleted: NOT_DELETED, left: still };
}

/** Everything one shop has. `requestedBy` is a role, never a name. Only a legal order or a made-up test shop skips the copy and the 90 days. */
export async function deleteCompany(run: Atomically, companyId: string, requestedBy: "owner" | "law" | "made-up shop", at: number): Promise<Erasure> {
	if (requestedBy === "owner") await mayDelete(run, companyId, at);
	// People who belong to this shop only. Someone who also works for another shop keeps their sign-in.
	const [people] = await run([{ sql: `select m."userId" as id from "member" m where m."organizationId" = $1 and not exists (select 1 from "member" o where o."userId" = m."userId" and o."organizationId" <> $1)`, params: [companyId] }]);
	const ids = people!.rows.map((r) => String(r.id));
	// Company sign-in (step 47) holds the customer's client secret. Its table is made only when that is turned on.
	const [signIn] = await run([{ sql: `select to_regclass('"ssoProvider"') is not null as made` }]);
	const sso = signIn!.rows[0]?.made === true;
	const work = [
		...(sso ? [counted("ssoProvider", `delete from "ssoProvider" where "organizationId" = $1`, [companyId])] : []),
		counted("phone_link_tries", "delete from phone_link_tries where phone_hash in (select phone_hash from phone_links where company_id = $1)", [companyId]),
		...DELETED_TABLES.map((t) => counted(t, `delete from ${t} where company_id = $1`, [companyId])),
		eraseCase("company_id = $1", [companyId]),
		eraseAudit(companyId),
		...PERSON_TABLES.map((t) => counted(t, `delete from "${t}" where "userId" = any($1::text[])`, [ids])),
		counted("session", `update "session" set "activeOrganizationId" = null where "activeOrganizationId" = $1`, [companyId]),
		counted("invitation", `delete from "invitation" where "organizationId" = $1`, [companyId]),
		counted("member", `delete from "member" where "organizationId" = $1`, [companyId]),
		counted("organization", `delete from "organization" where id = $1`, [companyId]),
		counted("user", `delete from "user" where id = any($1::text[])`, [ids]),
	];
	const count = (t: string, where: string) => `(select count(*)::int from ${t} where ${where}) as ${t}`;
	return carryOut(run, companyId, "company", requestedBy, at, work, {
		tables: [...DELETED_TABLES, "case_records", "audit", "member", "organization", ...(sso ? ["sso"] : [])],
		sql: `select ${[...DELETED_TABLES.map((t) => count(t, "company_id = $1")), count("case_records", "company_id = $1 and summary <> '[erased]'"), count("audit", "company_id = $1 and not body ? 'erased'"), count("member", `"organizationId" = $1`), count("organization", "id = $1"), ...(sso ? [`(select count(*)::int from "ssoProvider" where "organizationId" = $1) as sso`] : [])].join(", ")}`,
		params: [companyId],
	});
}

/** A demo shop's records, all of them (step 47). Its people, their roles and its plan stay. Only demo-shop.ts calls this, after its own checks. */
export async function emptyShop(run: Atomically, companyId: string, at: number): Promise<Erasure> {
	const tables = DELETED_TABLES.filter((t) => t !== "memberships" && t !== "subscriptions");
	return carryOut(run, companyId, "demo reset", "made-up shop", at, [
		counted("phone_link_tries", "delete from phone_link_tries where phone_hash in (select phone_hash from phone_links where company_id = $1)", [companyId]),
		...tables.map((t) => counted(t, `delete from ${t} where company_id = $1`, [companyId])),
		eraseCase("company_id = $1", [companyId]),
		eraseAudit(companyId),
	], {
		tables: [...tables, "case_records", "audit"],
		sql: `select ${[...tables.map((t) => `(select count(*)::int from ${t} where company_id = $1) as ${t}`), "(select count(*)::int from case_records where company_id = $1 and summary <> '[erased]') as case_records", "(select count(*)::int from audit where company_id = $1 and not body ? 'erased') as audit"].join(", ")}`,
		params: [companyId],
	});
}

/**
 * One closed month's conversation: the page photos, what was read from them, the proposals' contents and
 * the case file's words. The confirmed entries, statements and totals stay: they are the shop's books.
 */
export async function deleteConversation(run: Atomically, companyId: string, month: string, requestedBy: string, at: number): Promise<Erasure> {
	if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error("month must be yyyy-mm");
	const [closed] = await run([{ sql: "select 1 as ok from periods where company_id = $1 and month = $2", params: [companyId, month] }]);
	if (!closed!.rows.length) throw new Error(`${month} is not closed: its pages are still needed`);
	const inMonth = "company_id = $1 and to_char(day, 'YYYY-MM') = $2";
	const proposals = "company_id = $1 and (payload->>'month' = $2 or left(payload->>'day', 7) = $2 or payload->>'statementId' like '%-' || $2 || '-%')";
	const p = [companyId, month];
	return carryOut(run, companyId, `month ${month}`, requestedBy, at, [
		counted("page_photos", `delete from page_photos where ${inMonth}`, p),
		counted("day_checks", `delete from day_checks where ${inMonth}`, p),
		counted("proposals", `update proposals set payload = '{"erased": true}'::jsonb where ${proposals}`, p),
		eraseCase("company_id = $1 and matter_id in (select matter_id from matters where company_id = $1 and period = $2)", p),
	], {
		tables: ["page_photos", "day_checks", "proposals", "case_records"],
		sql: `select (select count(*)::int from page_photos where ${inMonth}) as page_photos, (select count(*)::int from day_checks where ${inMonth}) as day_checks, (select count(*)::int from proposals where ${proposals}) as proposals,
			(select count(*)::int from case_records where company_id = $1 and summary <> '[erased]' and matter_id in (select matter_id from matters where company_id = $1 and period = $2)) as case_records`,
		params: p,
	});
}

export function erasureAsText(e: Erasure): string {
	return [
		`Erasure ${e.erasureId}: ${e.scope}`,
		...Object.entries(e.lineage).filter(([, rows]) => rows > 0).map(([t, rows]) => `  ${t}: ${rows} rows`),
		e.left.length ? `NOT PROVED. Something is left in: ${e.left.join(", ")}` : "Checked afterwards: nothing left in the database that should have gone.",
		"Not deleted from here:",
		...e.notDeleted.map((x) => `  - ${x}`),
	].join("\n");
}
