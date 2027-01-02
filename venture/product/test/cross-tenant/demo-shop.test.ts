// Step 47: the demo shop is emptied and filled again each night. It can never touch a real shop's records.
import { describe, expect, it } from "vitest";
import { DEMO_TOTALS, demoMonth, resetDemoShop } from "../../src/platform/demo-shop.ts";
import { A, B, NOW, WORD, fullShops } from "./support.ts";

type Shops = Awaited<ReturnType<typeof fullShops>>;
const MONTH = demoMonth(NOW);
const reset = (s: Shops, shop = A) => resetDemoShop({ run: s.atomically, door: s.door, admin: s.adapter.admin }, shop, NOW);
const demo = async () => {
	const s = await fullShops();
	await s.sql.query(`update "organization" set slug = 'demo-shop-1' where id = $1`, [A]);
	return s;
};
const rowsOf = async (s: Shops, shop: string) => {
	const out: Record<string, unknown[]> = {};
	for (const t of await s.companyTables()) out[t] = (await s.sql.query(`select x::text as row from ${t} x where company_id = $1 order by 1`, [shop])).rows;
	return out;
};
const totals = async (s: Shops) => {
	const r = await s.sql.query("select label, sum(t)::text as total from (select label, amount as t from opening_balances where company_id = $1 and month = $2 union all select label, case direction when 'credit' then amount else -amount end from entries where company_id = $1) x group by label order by label", [A, MONTH]);
	return Object.fromEntries(r.rows.map((x) => [x.label, x.total]));
};

describe("the demo shop", () => {
	it("starts each day with the same made-up books, whatever was done in it", async () => {
		const s = await demo();
		await reset(s);
		expect(await totals(s)).toEqual(DEMO_TOTALS);
		// One account for each customer: the entries landed beside the opening balances.
		expect((await s.sql.query("select distinct account, label from entries where company_id = $1 except select account, label from opening_balances where company_id = $1", [A])).rows).toEqual([]);
		await s.sql.query("insert into holds (company_id, hold_id, idem_key, kind, subject, reason, detail) values ($1, 'h2', 'h2', 'day', 'left over', 'x', null)", [A]);
		await reset(s);
		expect(await totals(s)).toEqual(DEMO_TOTALS);
		expect(await s.holding("left over")).toEqual([]);
		expect(await s.holding(WORD[A]!)).toEqual([]);
	});

	it("leaves one day open, for the page shown in the demo", async () => {
		const s = await demo();
		await reset(s);
		const days = (await s.sql.query("select to_char(day, 'YYYY-MM-DD') as day from days where company_id = $1", [A])).rows.map((r) => r.day);
		const last = new Date(Date.UTC(Number(MONTH.slice(0, 4)), Number(MONTH.slice(5)), 0)).getUTCDate();
		expect(days).toHaveLength(last - 1);
		expect(days).not.toContain(`${MONTH}-${last}`);
	});

	it("keeps the person's sign-in and role, so the connector still works in the morning", async () => {
		const s = await demo();
		await reset(s);
		expect((await s.sql.query(`select id from "session" where "userId" = $1`, [`owner-of-${A}`])).rows).toHaveLength(1);
		expect((await s.sql.query(`select role from "member" where "organizationId" = $1`, [A])).rows).toEqual([{ role: "owner" }]);
		expect((await s.sql.query("select 1 as ok from memberships where company_id = $1", [A])).rows).toHaveLength(1);
	});

	it("changes nothing of another shop", async () => {
		const s = await demo();
		const other = await rowsOf(s, B);
		await reset(s);
		expect(await rowsOf(s, B)).toEqual(other);
	});

	it.each([
		["a shop that isn't marked as a demo", async () => {}],
		["a demo shop with a real address in it", async (s: Shops) => {
			await s.sql.query(`update "organization" set slug = 'demo-shop-2' where id = $1`, [B]);
			await s.sql.query(`update "user" set email = 'someone@shop.test' where id = $1`, [`owner-of-${B}`]);
		}],
		["a demo shop with no people", async (s: Shops) => {
			await s.sql.query(`update "organization" set slug = 'demo-shop-2' where id = $1`, [B]);
			await s.sql.query(`delete from "member" where "organizationId" = $1`, [B]);
		}],
	])("refuses %s, and deletes nothing", async (_what, prepare) => {
		const s = await demo();
		await prepare(s);
		const before = await rowsOf(s, B);
		await expect(reset(s, B)).rejects.toThrow(/not a demo shop/);
		expect(await rowsOf(s, B)).toEqual(before);
	});
	it("refuses a shop that doesn't exist", async () => {
		await expect(reset(await demo(), "nobody")).rejects.toThrow(/not a demo shop/);
	});
});
