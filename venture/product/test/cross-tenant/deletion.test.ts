// Step 30: deleting one shop, or one closed month's papers, with proof, and nothing of the other shop.
import { describe, expect, it } from "vitest";
import { deleteCompany, deleteConversation, erasureAsText } from "../../src/platform/deletion.ts";
import { A, B, MONTH, NOW, WORD, fullShops } from "./support.ts";

const rowsOf = async (s: Awaited<ReturnType<typeof fullShops>>, shop: string) => {
	const out: Record<string, unknown[]> = {};
	for (const t of await s.companyTables()) out[t] = (await s.sql.query(`select x::text as row from ${t} x where company_id = $1 order by 1`, [shop])).rows;
	return out;
};

describe("deleting a shop", () => {
	it("leaves no word of it anywhere, keeps the shape of its history, and touches nothing of the other shop", async () => {
		const s = await fullShops();
		expect((await s.holding(WORD[A]!)).length).toBeGreaterThan(5);
		const other = await rowsOf(s, B);
		const history = async () => (await s.sql.query("select record_id, seq, kind, recorded_at from case_records where company_id = $1 order by seq", [A])).rows;
		const [historyBefore, auditBefore] = [await history(), (await s.sql.query("select seq, body->>'decisionId' as d from audit where company_id = $1 order by seq", [A])).rows];

		const done = await deleteCompany(s.atomically, A, "owner", NOW);
		expect(done.left).toEqual([]);
		expect(await s.holding(WORD[A]!)).toEqual([]);
		expect(await s.holding(`${A}@example.com`)).toEqual([]);
		expect(await s.phones.lookup(`phone-of-${A}`)).toBeNull();
		expect(await s.platform.keys.holder(s.keys[A]!)).toBeNull();

		expect(await history()).toEqual(historyBefore);
		expect((await s.sql.query("select seq, body->>'decisionId' as d from audit where company_id = $1 order by seq", [A])).rows).toEqual(auditBefore);
		expect((await s.sql.query("select scope, requested_by, lineage from erasures where company_id = $1", [A])).rows).toEqual([expect.objectContaining({ scope: "company", requested_by: "owner", lineage: expect.objectContaining({ left: [] }) })]);

		expect(await rowsOf(s, B)).toEqual(other);
		expect((await s.sql.query(`select id from "user"`)).rows).toEqual([{ id: `owner-of-${B}` }]);
		expect(erasureAsText(done)).toMatch(/Not deleted from here:/);
	});

	it("takes the shop's company sign-in and its secret, and leaves the other shop's", async () => {
		const s = await fullShops();
		await s.sql.exec(`create table "ssoProvider" (id text primary key, "organizationId" text, "oidcConfig" text)`);
		for (const shop of [A, B]) await s.sql.query(`insert into "ssoProvider" values ($1, $1, $2)`, [shop, `{"clientSecret":"made-up-of-${shop}"}`]);
		const done = await deleteCompany(s.atomically, A, "owner", NOW);
		expect(done.left).toEqual([]);
		expect(done.lineage).toMatchObject({ ssoProvider: 1 });
		expect((await s.sql.query(`select id from "ssoProvider"`)).rows).toEqual([{ id: B }]);
	});

	it("keeps the sign-in of a person who also works for another shop", async () => {
		const s = await fullShops();
		await s.sql.query(`insert into "member" (id, "organizationId", "userId", role, "createdAt") values ('both', $1, $2, 'viewer', now())`, [B, `owner-of-${A}`]);
		await deleteCompany(s.atomically, A, "owner", NOW);
		expect((await s.sql.query(`select "activeOrganizationId" as a from "session" where "userId" = $1`, [`owner-of-${A}`])).rows).toEqual([{ a: null }]);
		expect((await s.sql.query(`select "organizationId" as o from "member" where "userId" = $1`, [`owner-of-${A}`])).rows).toEqual([{ o: B }]);
	});
});

describe("deleting one closed month's papers", () => {
	it("takes the photos, readings and words, and keeps the books", async () => {
		const s = await fullShops();
		const other = await rowsOf(s, B);
		const books = JSON.stringify(await s.adapter.readMonth({ companyId: A }, MONTH));
		const done = await deleteConversation(s.atomically, A, MONTH, "retention", NOW);
		expect(done.left).toEqual([]);
		expect(done.lineage).toMatchObject({ page_photos: 1, day_checks: 1 });
		// The name stays in the shop's books and what the owner wrote as feedback, and nowhere else.
		expect(await s.holding(WORD[A]!)).toEqual(["accounts", "disputes", "entries", "feedback", "holds", "opening_balances", "passages", "statements"]);
		expect(JSON.stringify(await s.adapter.readMonth({ companyId: A }, MONTH))).toBe(books);
		expect(await rowsOf(s, B)).toEqual(other);
	});

	it("refuses a month that is still open", async () => {
		const s = await fullShops();
		await expect(deleteConversation(s.atomically, A, "2027-01", "owner", NOW)).rejects.toThrow(/not closed/);
	});
});

describe("history", () => {
	it("still can't be changed or deleted, by the app or under the erasure setting", async () => {
		const s = await fullShops();
		await expect(s.db.in(A, async (q) => (await q("select set_config('app.erasure', 'on', true)"), q("update case_records set summary = '[erased]', data = null, evidence = null")))).rejects.toThrow(/permission denied/);
		for (const sql of ["update case_records set summary = 'rewritten'", "update case_records set summary = '[erased]', data = null, evidence = null, recorded_at = 1", "delete from case_records", "delete from audit", `update audit set body = '{"erased": true}'::jsonb`]) {
			await expect(s.atomically([{ sql: "select set_config('app.erasure', 'on', true)" }, { sql }]), sql).rejects.toThrow(/append-only/);
		}
	});
});
