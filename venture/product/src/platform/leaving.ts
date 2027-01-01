// A shop that leaves (step 30, the founder's decision of 2027-01-01): it gets a copy of its books and
// pages, and 90 days after the copy was given its data is deleted. The fingerprint covers the books, so
// an entry made after the copy stops the deletion instead of being lost. It leaves the photos out,
// because the retention job may remove an old photo in between.
import type { Atomically } from "./deletion.ts";
import { tenantTablesSql } from "./tenant-db.ts";

export const LEAVING_DAYS = 90;
const DAY = 86_400_000;

export const departuresSql = tenantTablesSql(
	"create table if not exists departures (company_id text primary key, fingerprint text not null, copy_given_at bigint not null, delete_after bigint not null);",
	{ departures: "select" },
);

const BOOKS = [
	{ name: "entries.csv", head: ["date", "customer", "account", "type", "amount_pkr", "collected_by"], sql: "select day::text, label, account, direction, amount::text, collected_by from entries where company_id = $1 order by seq" },
	{ name: "statements.csv", head: ["month", "customer", "account", "version", "opening_pkr", "credits_pkr", "payments_pkr", "closing_pkr", "status"], sql: "select month, label, account, version::text, opening::text, credits::text, payments::text, closing::text, status from statements where company_id = $1 order by month, account, version" },
	{ name: "opening-balances.csv", head: ["month", "customer", "account", "amount_pkr"], sql: "select month, label, account, amount::text from opening_balances where company_id = $1 order by account" },
	{ name: "months.csv", head: ["month", "status"], sql: "select month, status from periods where company_id = $1 order by month" },
] as const;

/** Quoted, and a name that starts like a formula is kept as text. */
const cell = (v: unknown) => {
	const text = v === null || v === undefined ? "" : String(v);
	return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
};

export interface Copy {
	readonly files: readonly { readonly name: string; readonly body: string | Uint8Array }[];
	readonly fingerprint: string;
}

async function books(run: Atomically, companyId: string) {
	const found = await run(BOOKS.map((b) => ({ sql: b.sql, params: [companyId] })));
	// The byte order mark lets Excel show Urdu names.
	const files = BOOKS.map((b, i) => ({ name: b.name as string, body: `\uFEFF${[b.head.map(cell).join(","), ...found[i]!.rows.map((r) => Object.values(r).map(cell).join(","))].join("\r\n")}\r\n` }));
	const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(files.map((f) => f.body).join("\0")));
	return { files, fingerprint: Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("") };
}

export async function copyOf(run: Atomically, companyId: string): Promise<Copy> {
	const { files, fingerprint } = await books(run, companyId);
	const [photos] = await run([{ sql: "select day::text as day, content_type, bytes, row_number() over (partition by day order by sha256) as n from page_photos where company_id = $1 order by day, sha256", params: [companyId] }]);
	const ending: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
	const pages = photos!.rows.map((p) => ({ name: `pages/${String(p.day)}-${String(p.n)}.${ending[String(p.content_type)] ?? "bin"}`, body: Uint8Array.from(atob(String(p.bytes)), (c) => c.charCodeAt(0)) }));
	return { files: [...files, ...pages], fingerprint };
}

const CHANGED = "the books have changed since the copy was made: make and give a new copy";

/** The owner has the copy. The 90 days start now; a new copy starts them again. Gives the day deletion may start. */
export async function copyGiven(run: Atomically, companyId: string, fingerprint: string, now: number): Promise<number> {
	if ((await books(run, companyId)).fingerprint !== fingerprint) throw new Error(CHANGED);
	const after = now + LEAVING_DAYS * DAY;
	await run([{ sql: "insert into departures (company_id, fingerprint, copy_given_at, delete_after) values ($1,$2,$3,$4) on conflict (company_id) do update set fingerprint = excluded.fingerprint, copy_given_at = excluded.copy_given_at, delete_after = excluded.delete_after", params: [companyId, fingerprint, now, after] }]);
	return after;
}

/** The shop changed its mind. */
export async function stays(run: Atomically, companyId: string): Promise<void> {
	await run([{ sql: "delete from departures where company_id = $1", params: [companyId] }]);
}

/** Throws unless the shop has had its copy for 90 days and the books are still the ones in it. */
export async function mayDelete(run: Atomically, companyId: string, now: number): Promise<void> {
	const [found] = await run([{ sql: "select fingerprint, delete_after from departures where company_id = $1", params: [companyId] }]);
	const leaving = found!.rows[0];
	if (!leaving) throw new Error("no copy has been given to this shop: run copy-company.ts first");
	if (now < Number(leaving.delete_after)) throw new Error(`not before ${new Date(Number(leaving.delete_after)).toISOString().slice(0, 10)}: the shop has ${LEAVING_DAYS} days from its copy`);
	if ((await books(run, companyId)).fingerprint !== leaving.fingerprint) throw new Error(CHANGED);
}
