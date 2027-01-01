// A shop that leaves (step 30, decided 2027-01-01): it gets a copy, and its data is deleted 90 days after.
import { describe, expect, it } from "vitest";
import { deleteCompany } from "../../src/platform/deletion.ts";
import { LEAVING_DAYS, copyGiven, copyOf, stays } from "../../src/platform/leaving.ts";
import { A, B, MONTH, NOW, WORD, fullShops } from "./support.ts";

const LATER = NOW + LEAVING_DAYS * 86_400_000;
const fresh = async () => {
	const s = await fullShops();
	await s.sql.exec("delete from departures");
	return s;
};
const still = async (s: Awaited<ReturnType<typeof fullShops>>) => (await s.sql.query("select count(*)::int as n from entries where company_id = $1", [A])).rows[0]!.n;

describe("the copy a leaving shop gets", () => {
	it("Tenant isolation: holds its books and pages, and nothing of the other shop", async () => {
		const s = await fresh();
		const copy = await copyOf(s.atomically, A);
		const all = copy.files.map((f) => (typeof f.body === "string" ? f.body : "")).join("\n");
		expect(copy.files.map((f) => f.name)).toEqual(["entries.csv", "statements.csv", "opening-balances.csv", "months.csv", `pages/${MONTH}-01-1.jpg`]);
		expect(all).toContain(WORD[A]!);
		expect(all).toContain("1400");
		expect(JSON.stringify(copy)).not.toContain(WORD[B]!);
	});
	it("keeps a name that starts like a formula from running in a spreadsheet, and keeps its quotes", async () => {
		const s = await fresh();
		await s.sql.query(`update entries set label = '=HYPERLINK("x"),1' where company_id = $1`, [A]);
		expect((await copyOf(s.atomically, A)).files[0]!.body).toContain(`"'=HYPERLINK(""x""),1"`);
	});
});

describe("deleting a shop that leaves", () => {
	it("is refused with no copy given, and deletes nothing", async () => {
		const s = await fresh();
		await expect(deleteCompany(s.atomically, A, "owner", LATER)).rejects.toThrow(/no copy/);
		expect(await still(s)).toBe(1);
	});
	it("is refused a moment before 90 days, and done at 90 days", async () => {
		const s = await fresh();
		await copyGiven(s.atomically, A, (await copyOf(s.atomically, A)).fingerprint, NOW);
		await expect(deleteCompany(s.atomically, A, "owner", LATER - 1)).rejects.toThrow(/not before 2027-04-02/);
		expect(await still(s)).toBe(1);
		expect((await deleteCompany(s.atomically, A, "owner", LATER)).left).toEqual([]);
		expect(await still(s)).toBe(0);
	});
	it("is refused when the books changed after the copy", async () => {
		const s = await fresh();
		const { fingerprint } = await copyOf(s.atomically, A);
		await copyGiven(s.atomically, A, fingerprint, NOW);
		await s.sql.query("update entries set amount = 501 where company_id = $1", [A]);
		await expect(deleteCompany(s.atomically, A, "owner", LATER)).rejects.toThrow(/changed since the copy/);
		await expect(copyGiven(s.atomically, A, fingerprint, NOW)).rejects.toThrow(/changed since the copy/);
	});
	it("another shop's copy doesn't count, and a shop that stays isn't deleted", async () => {
		const s = await fresh();
		await copyGiven(s.atomically, B, (await copyOf(s.atomically, B)).fingerprint, NOW);
		await expect(deleteCompany(s.atomically, A, "owner", LATER)).rejects.toThrow(/no copy/);
		await stays(s.atomically, B);
		await expect(deleteCompany(s.atomically, B, "owner", LATER)).rejects.toThrow(/no copy/);
	});
	it("the law doesn't wait", async () => {
		const s = await fresh();
		expect((await deleteCompany(s.atomically, A, "law", NOW)).left).toEqual([]);
	});
});
