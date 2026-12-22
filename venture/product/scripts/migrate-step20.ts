// Step 20 tables on the Neon dev branch: Better Auth's own (user, session, account, verification,
// organization, member, invitation), the phone links and channel inbox, and the books' new grant
// (a removed member's row is deleted). Run by the founder's co-founder with approval:
//   node --env-file=.dev.vars --import tsx scripts/migrate-step20.ts
// Prints table names only; never a value from .dev.vars.
import { neon, Pool } from "@neondatabase/serverless";
import { getMigrations } from "better-auth/db/migration";
import { createAuth } from "../src/auth.ts";
import { createNeonPhoneLinks } from "../src/channels/phone-links-neon.ts";
import type { SqlClient } from "../src/dsor/adapters/native-neon.ts";

const url = process.env.DATABASE_URL;
const secret = process.env.BETTER_AUTH_SECRET;
if (!url || !secret) throw new Error("DATABASE_URL and BETTER_AUTH_SECRET must be set in .dev.vars");

const pool = new Pool({ connectionString: url, max: 1 });
const auth = createAuth({ database: pool, secret, baseURL: "http://localhost:8787", memberships: { set: async () => undefined, remove: async () => undefined } });
const { toBeCreated, toBeAdded, runMigrations } = await getMigrations(auth.options);
console.log("Better Auth tables to create:", toBeCreated.map((t) => t.table).join(", ") || "none");
console.log("Better Auth tables to extend:", toBeAdded.map((t) => t.table).join(", ") || "none");
await runMigrations();

const http = neon(url);
const sql: SqlClient = {
	async query(text, params = []) {
		return { rows: (await http.query(text, params as unknown[])) as Record<string, unknown>[] };
	},
	async exec(text) {
		for (const statement of text.split(";").map((s) => s.trim()).filter(Boolean)) await http.query(statement);
	},
};
await createNeonPhoneLinks(sql).migrate();
console.log("phone_links, phone_link_codes, channel_inbox: ready");
await pool.end();
