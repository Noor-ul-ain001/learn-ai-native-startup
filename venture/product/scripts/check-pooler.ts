// Step 28, D10: do the shops' walls hold through Neon's pooler? Reads only, and prints no address.
//   node --env-file=.dev.vars --import tsx scripts/check-pooler.ts
import { Pool } from "@neondatabase/serverless";
import { pooled } from "../src/pooled.ts";

const direct = process.env.DATABASE_URL;
if (!direct) throw new Error("DATABASE_URL must be set in .dev.vars");
if (pooled(direct) === direct) throw new Error("this address can't be changed to a pooled one, or already is one");
const AT_ONCE = 6; // more at once and a slow home line fails before the database does
const askAs = async (shop: string) => {
	const pool = new Pool({ connectionString: pooled(direct), max: 1 });
	pool.on("error", () => undefined);
	const c = await pool.connect();
	try {
		const before = (await c.query("select current_user as u, current_setting('app.company_id', true) as s")).rows[0] as { u: string; s: string | null };
		await c.query("begin; set local role ledger_app;");
		await c.query("select set_config('app.company_id', $1, true)", [shop]);
		await c.query("select pg_sleep(0.3)");
		const inside = (await c.query("select current_user as u, current_setting('app.company_id', true) as s, pg_backend_pid() as pid")).rows[0] as { u: string; s: string; pid: number };
		const others = Number(((await c.query("select count(*)::int as n from entries where company_id <> $1", [shop])).rows[0] as { n: number }).n);
		await c.query("commit");
		return { ok: before.u !== "ledger_app" && !before.s && inside.u === "ledger_app" && inside.s === shop && others === 0, pid: inside.pid };
	} finally {
		c.release(true);
		await pool.end();
	}
};
const results = [];
for (let round = 0; round < 3; round++) results.push(...(await Promise.all(Array.from({ length: AT_ONCE }, (_, i) => askAs(`probe-${round}-${i}`)))));
const good = results.filter((r) => r.ok).length;
console.log(`${good} of ${results.length} requests kept to their own shop, over ${new Set(results.map((r) => r.pid)).size} database connections`);
if (good !== results.length) process.exitCode = 1;
