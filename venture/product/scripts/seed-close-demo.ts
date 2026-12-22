// Prepares the Neon dev branch for one demo run of the MonthlyClose Workflow (step 19's
// workflow.png): creates the tables (the door's and the case file's, in the public schema) and one
// made-up shop's November, every day resolved and one confirmed day of synthetic udhaar, posted
// through the door with the owner's approval as the product would. Made-up IDs and labels only.
// Run: node --env-file=.dev.vars --import tsx scripts/seed-close-demo.ts [yyyy-mm]   (DATABASE_URL is never printed)
import { Pool, types } from "@neondatabase/serverless";
import { createNativeNeonAdapter, type SqlClient } from "../src/dsor/adapters/native-neon.ts";
import { Door } from "../src/dsor/door.ts";
import { createNeonCaseStore } from "../src/ssor/neon-case-store.ts";
import { asAgent, type TenantContext } from "../src/tenant.ts";

export const DEMO_SHOP = "company-demo-shop";
export const DEMO_OWNER = "user-demo-owner";
// The month to seed (default 2026-11): a Workflow instance ID can't be reused, so a new demo run needs a new month.
export const DEMO_MONTH = /^\d{4}-\d{2}$/.test(process.argv[2] ?? "") ? process.argv[2]! : "2026-11";
const DAY = `${DEMO_MONTH}-03`;

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set (.dev.vars)");
const pool = new Pool({ connectionString: url, max: 1 });
const conn = await pool.connect();
const typeConfig = { getTypeParser: (oid: number, format?: "text" | "binary") => (oid === 1082 ? (v: string) => v : types.getTypeParser(oid, format)) };
const sql: SqlClient = {
	async query(text, params = []) {
		const r = await conn.query({ text, values: params as unknown[], types: typeConfig });
		return { rows: r.rows as Record<string, unknown>[] };
	},
	async exec(text) {
		await conn.query(text);
	},
};

try {
	const adapter = await createNativeNeonAdapter(sql);
	await adapter.admin.migrate();
	const cases = await createNeonCaseStore(sql);
	await cases.migrate();
	console.log("tables ready");

	{
		if ((await adapter.admin.entryCount(DEMO_SHOP)) === 0) await adapter.admin.addMembership(DEMO_SHOP, DEMO_OWNER, "shop_owner");
		// Only to sign links during seeding; the deployed Worker signs its own with LINK_SECRET.
		const door = new Door({ adapters: { "native-neon": adapter }, settings: { adapterFor: async () => "native-neon" }, now: () => Date.now(), linkSecret: crypto.randomUUID() + crypto.randomUUID() });
		const owner: TenantContext = { companyId: DEMO_SHOP, userId: DEMO_OWNER, sessionId: "seed", principal: "human" };
		const agent = asAgent(owner);
		const entries = [
			{ account: "C01", label: "Customer 01", amount: { amount: "500", currency: "PKR" }, direction: "credit", sourceLine: 1 },
			{ account: "C02", label: "Customer 02", amount: { amount: "1250", currency: "PKR" }, direction: "credit", sourceLine: 2 },
			{ account: "C01", label: "Customer 01", amount: { amount: "200", currency: "PKR" }, direction: "payment", sourceLine: 3 },
		];
		const proposed = await door.run(agent, "post_confirmed_day", { day: DAY, entries }, { idempotencyKey: `demo-seed-${DEMO_MONTH}` });
		if (proposed.status !== "REQUIRE_APPROVAL") throw new Error(`unexpected: ${proposed.status}`);
		const decided = await door.decide(owner, { proposalId: proposed.proposalId, payloadHash: proposed.payloadHash, decision: "approve" });
		if (decided.status !== "COMMITTED") throw new Error(`owner decision: ${decided.status}`);
		const posted = await door.execute(agent, proposed.proposalId);
		if (posted.status !== "COMMITTED") throw new Error(`post: ${posted.status}`);
		await adapter.admin.resolveRestOfMonth(DEMO_SHOP, DEMO_MONTH, [DAY]);
		console.log(`seeded ${DEMO_SHOP} ${DEMO_MONTH}: ${await adapter.admin.entryCount(DEMO_SHOP)} entries, every day resolved`);
	}
} finally {
	conn.release();
	await pool.end();
}
