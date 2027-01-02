// Empties the demo shop and fills it with the same made-up books (step 47). .github/workflows/demo-shop.yml
// runs it every night on the dev copy; by hand:
//   node --env-file=.dev.vars --import tsx scripts/reset-demo-shop.ts <companyId>
// It refuses any shop not made with create-test-shop.ts --demo. It prints no address and no ID: the log is public.
import { Pool, types } from "@neondatabase/serverless";
import { createNativeNeonAdapter, type SqlClient } from "../src/dsor/adapters/native-neon.ts";
import { Door } from "../src/dsor/door.ts";
import { demoMonth, resetDemoShop } from "../src/platform/demo-shop.ts";
import { overHttps } from "./erase.ts";

const company = process.argv[2] ?? process.env.DEMO_COMPANY_ID;
if (!company || !process.env.DATABASE_URL) throw new Error("the demo shop's ID and DATABASE_URL are needed");
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
const conn = await pool.connect();
const typeConfig = { getTypeParser: (oid: number, format?: "text" | "binary") => (oid === 1082 ? (v: string) => v : types.getTypeParser(oid, format)) };
const sql: SqlClient = {
	query: async (text, params = []) => ({ rows: (await conn.query({ text, values: params as unknown[], types: typeConfig })).rows as Record<string, unknown>[] }),
	exec: async (text) => void (await conn.query(text)),
};
try {
	const now = Date.now();
	const adapter = await createNativeNeonAdapter(sql);
	// The links signed here are used and gone within this run; the Worker signs its own.
	const door = new Door({ adapters: { "native-neon": adapter }, settings: { adapterFor: async () => "native-neon" }, now: () => Date.now(), linkSecret: crypto.randomUUID() + crypto.randomUUID() });
	const done = await resetDemoShop({ run: overHttps(), door, admin: adapter.admin }, company, now);
	console.log(`The demo shop is ready for ${demoMonth(now)}. Rows taken away: ${Object.values(done.lineage).reduce((a, b) => a + b, 0)}.`);
} finally {
	conn.release();
	await pool.end();
}
