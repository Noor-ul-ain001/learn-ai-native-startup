// Step 20 tables on the Neon dev branch: Better Auth's own (user, session, account, verification,
// organization, member, invitation), the phone links and channel inbox, and the books' new grant
// (a removed member's row is deleted). Run by the founder's co-founder with approval:
//   node --env-file=.dev.vars --import tsx scripts/migrate-step20.ts
// Step 21 adds the OAuth tables (jwks, oauthClient, oauthAccessToken, …). The script talks to Neon
// over HTTPS only (one statement per request), because WebSocket and TCP to Neon were blocked from
// the founder's machine on 2026-12-23. The Worker itself keeps its usual connection.
// Prints table names only; never a value from .dev.vars.
import { neon } from "@neondatabase/serverless";
import { PostgresAdapter, PostgresIntrospector, PostgresQueryCompiler, type DatabaseConnection, type Dialect, type Driver, type Kysely } from "kysely";
import { getMigrations } from "better-auth/db/migration";
import { createAuth } from "../src/auth.ts";
import { companySignIn } from "../src/sso.ts";
import { createNeonPhoneLinks } from "../src/channels/phone-links-neon.ts";
import type { SqlClient } from "../src/dsor/adapters/native-neon.ts";

const url = process.env.DATABASE_URL;
const secret = process.env.BETTER_AUTH_SECRET;
if (!url || !secret) throw new Error("DATABASE_URL and BETTER_AUTH_SECRET must be set in .dev.vars");

const http = neon(url);

/** A Kysely dialect over Neon's HTTPS endpoint: enough for Better Auth's migrations, no transactions. */
const connection: DatabaseConnection = {
	async executeQuery(query) {
		const rows = (await http.query(query.sql, query.parameters as unknown[])) as Record<string, unknown>[];
		return { rows: rows as never[] };
	},
	async *streamQuery() {
		throw new Error("streaming is not supported over HTTPS");
	},
};
const driver: Driver = {
	async init() {},
	async acquireConnection() {
		return connection;
	},
	async beginTransaction() {},
	async commitTransaction() {},
	async rollbackTransaction() {},
	async releaseConnection() {},
	async destroy() {},
};
const dialect: Dialect = {
	createAdapter: () => new PostgresAdapter(),
	createDriver: () => driver,
	createIntrospector: (db: Kysely<unknown>) => new PostgresIntrospector(db),
	createQueryCompiler: () => new PostgresQueryCompiler(),
};

// --sso also makes the table for company sign-in (step 47), needed before COMPANY_SIGN_IN is turned on.
const auth = createAuth({ ...(process.argv.includes("--sso") ? { sso: companySignIn } : {}), database: { dialect, type: "postgres" }, secret, baseURL: "http://localhost:8787", mcpResource: "http://localhost:8787/mcp", memberships: { set: async () => undefined, remove: async () => undefined } });
const { toBeCreated, toBeAdded, runMigrations } = await getMigrations(auth.options);
console.log("Better Auth tables to create:", toBeCreated.map((t) => t.table).join(", ") || "none");
console.log("Better Auth tables to extend:", toBeAdded.map((t) => t.table).join(", ") || "none");
await runMigrations();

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
