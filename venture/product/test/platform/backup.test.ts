// Step 35: the nightly copy, on a local Postgres with made-up shops. Nothing leaves the laptop.
import { generateKeyPairSync } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { beforeAll, describe, expect, it } from "vitest";
import { lock, makeCopy, putBack, unlock, type Copy, type InOne } from "../../scripts/backup.ts";
import { migrateAll, PLATFORM_SCHEMAS } from "../../src/platform/schema.ts";

const pair = () => generateKeyPairSync("rsa", { modulusLength: 2048, publicKeyEncoding: { type: "spki", format: "pem" }, privateKeyEncoding: { type: "pkcs8", format: "pem" } });
const NOW = new Date("2027-01-02T20:30:00Z");
const overLocal = (pg: PGlite, role?: string): InOne => (work, readOnly) =>
	pg.transaction(async (tx) => {
		await tx.exec(`set transaction isolation level repeatable read${readOnly ? " read only" : ""}`);
		if (role) await tx.exec(`set local role ${role}`);
		const out: Record<string, unknown>[][] = [];
		for (const w of work) out.push((await tx.query<Record<string, unknown>>(w.sql, [...(w.params ?? [])])).rows);
		return out;
	});
let blank: Promise<PGlite> | undefined;
/** A new, migrated database: one is made, and each test gets a clone. */
const empty = async (): Promise<PGlite> => (await (await (blank ??= migrated())).clone()) as PGlite;
async function migrated(): Promise<PGlite> {
	const pg = new PGlite({ extensions: { vector } });
	await migrateAll(PLATFORM_SCHEMAS, async (all) => void (await pg.transaction(async (tx) => { for (const s of all) await tx.exec(s); })));
	await pg.exec("create table session (token text)");
	return pg;
}
/** Fills a table's required columns with made-up values of the right type, over the ones given. */
async function add(pg: PGlite, table: string, given: Record<string, unknown>): Promise<void> {
	const cols = (await pg.query<{ c: string; t: string }>("select column_name as c, data_type as t from information_schema.columns where table_schema='public' and table_name=$1 and is_nullable='NO' and column_default is null", [table])).rows;
	const made: Record<string, unknown> = {};
	for (const { c, t } of cols) made[c] = t === "date" ? "2026-12-05" : /int|numeric/.test(t) ? 1 : t === "jsonb" ? "{}" : t.startsWith("timestamp") ? NOW.toISOString() : t === "boolean" ? false : t === "ARRAY" ? "{}" : `${table}-${c}`;
	const row = { ...made, ...given };
	const names = Object.keys(row);
	await pg.query(`insert into ${table} (${names.map((n) => `"${n}"`).join(",")}) values (${names.map((_, i) => `$${i + 1}`).join(",")})`, Object.values(row));
}

describe("the nightly copy", () => {
	let live: PGlite;
	let copy: Copy;
	const keys = pair();
	beforeAll(async () => {
		live = await empty();
		for (const shop of ["shop-a", "shop-b"]) await add(live, "memberships", { company_id: shop, user_id: `owner-${shop}`, role: "shop_owner" });
		const entry = (id: string, shop: string, amount: string, label: string) => add(live, "entries", { entry_id: id, company_id: shop, amount, label, direction: "credit", currency: "PKR" });
		await entry("e1", "shop-a", "90071992547409", "Made-up گاہک \"one\"");
		await entry("e2", "shop-b", "5", "line\nbreak");
		// case_records points at matters and comes before it in the alphabet, so the order matters.
		await add(live, "matters", { company_id: "shop-a", matter_id: "company:shop-a:m1" });
		await add(live, "case_records", { company_id: "shop-a", matter_id: "company:shop-a:m1", kind: "episode", origin: "observed" });
		await live.exec("insert into session values ('a live sign-in')");
		copy = await makeCopy(overLocal(live), NOW);
	});

	it("comes back row for row, for every shop, from the locked file alone", async () => {
		const back = await empty();
		const done = await putBack(overLocal(back), unlock(lock(copy, keys.publicKey), keys.privateKey));
		expect(done.rows).toBe(6);
		const books = "select entry_id, company_id, amount::text, label from entries order by entry_id";
		expect((await back.query(books)).rows).toEqual((await live.query(books)).rows);
		// A new entry after the restore gets a number of its own.
		await add(back, "entries", { entry_id: "e3", company_id: "shop-a", amount: "1", direction: "credit", currency: "PKR" });
		expect((await back.query("select count(distinct seq)::int as n from entries")).rows).toEqual([{ n: 3 }]);
		// And it never goes over books that are there.
		await expect(putBack(overLocal(back), copy)).rejects.toThrow("isn't empty");
	});
	it("leaves sign-ins and keys out", () => {
		expect(Object.keys(copy.tables)).not.toContain("session");
		expect(Object.keys(copy.tables)).not.toContain("api_keys");
	});
	it("shows nothing without the key, and refuses a wrong key or a changed file", () => {
		const file = lock(copy, keys.publicKey);
		expect(file.includes(Buffer.from("shop-a"))).toBe(false);
		expect(() => unlock(file, pair().privateKey)).toThrow("didn't open");
		const changed = Buffer.from(file);
		changed[changed.length - 1]! ^= 1;
		expect(() => unlock(changed, keys.privateKey)).toThrow("didn't open");
		expect(() => unlock(file.subarray(0, 40), keys.privateKey)).toThrow("didn't open");
	});
	it("fails, and never makes a part of a copy, when its sign-in can't see every shop", async () => {
		await live.exec("grant usage on schema public to ledger_app; grant select on all tables in schema public to ledger_app");
		await expect(makeCopy(overLocal(live, "ledger_app"), NOW)).rejects.toThrow(/row-level security/);
	});
	it("fails on an empty database, so the night's job goes red", async () => {
		await expect(makeCopy(overLocal(await empty()), NOW)).rejects.toThrow("empty");
	});
	it("puts nothing back when one row can't go in", async () => {
		const back = await empty();
		const broken: Copy = { ...copy, tables: { ...copy.tables, entries: [...copy.tables.entries!, copy.tables.entries![0]!] } };
		await expect(putBack(overLocal(back), broken)).rejects.toThrow();
		expect((await back.query("select count(*)::int as n from memberships")).rows).toEqual([{ n: 0 }]);
	});
});
