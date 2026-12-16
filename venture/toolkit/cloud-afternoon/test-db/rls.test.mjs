// The wall between companies, tested in the real Neon database.
// Run with:  npm run test:rls   (needs .dev.vars from scripts/migrate.mjs)
//
// Every test runs twice, once per role:
//   toolkit_worker  the Worker's role. Not the table's owner, so plain ENABLE ROW
//                   LEVEL SECURITY already applies to it; these fail if RLS is
//                   switched off.
//   toolkit_owner   owns the notes table, no BYPASSRLS. Owners skip RLS unless it
//                   is FORCED; these fail if FORCE ROW LEVEL SECURITY is removed.
// Data is synthetic: two made-up shops seeded by migrations/0002_seed.sql.
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { connect, loadDevVars, transaction, urlFor } from "../scripts/db.mjs";

loadDevVars();

const ROLES = [
	["toolkit_worker (the Worker)", "DATABASE_URL"],
	["toolkit_owner (owns the table)", "DATABASE_URL_TABLE_OWNER"],
];

const setCompany = (company) => ({
	text: "SELECT set_config('app.company_id', $1, true)",
	values: [company],
});

describe.each(ROLES)("as %s", (_label, key) => {
	let db;
	beforeAll(async () => {
		db = await connect(urlFor(key));
	});
	afterAll(async () => {
		await db?.end();
	});

	/** Sets the company for one transaction, runs the query, returns its rows. */
	const asCompany = async (company, query) => (await transaction(db, [setCompany(company), query]))[1];

	it("company A sees only its own rows", async () => {
		const rows = await asCompany("shop-a", "SELECT company_id, body FROM notes");
		expect(rows.length).toBe(2);
		expect(rows.every((r) => r.company_id === "shop-a")).toBe(true);
	});

	it("company A asking for company B's rows gets nothing", async () => {
		const rows = await asCompany("shop-a", "SELECT company_id, body FROM notes WHERE company_id = 'shop-b'");
		expect(rows).toEqual([]);
	});

	it("with no company set, a query sees nothing, not everything", async () => {
		const [rows] = await transaction(db, ["SELECT company_id, body FROM notes"]);
		expect(rows).toEqual([]);
	});

	it("company A can't write a row for company B", async () => {
		// The last statement always fails, so the transaction always rolls back and
		// no test row is ever kept. If the wall holds, the INSERT fails first, with
		// a row-level security error; if it doesn't, we see "division by zero".
		await expect(
			transaction(db, [
				setCompany("shop-a"),
				"INSERT INTO notes (company_id, body) VALUES ('shop-b', 'written by shop-a')",
				"SELECT 1 / 0",
			]),
		).rejects.toThrow(/row-level security/);
	});
});
