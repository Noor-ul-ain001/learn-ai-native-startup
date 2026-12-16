// Local database access for scripts and the row-level security tests.
//
// Why pg and not Neon's HTTP driver here: on my network, HTTPS to Neon's SQL API
// stalls in the TLS handshake, while a direct Postgres connection on port 5432
// works. The Worker itself keeps the HTTP driver: deployed, it connects from
// Cloudflare's network, not mine. Development only; pg is not in the Worker.
import { existsSync } from "node:fs";
import pg from "pg";

export function loadDevVars() {
	if (!existsSync(".dev.vars")) {
		throw new Error("No .dev.vars: copy .dev.vars.example and fill in DATABASE_URL_OWNER.");
	}
	process.loadEnvFile(".dev.vars");
}

export function urlFor(key) {
	const value = process.env[key];
	if (!value) throw new Error(`${key} is missing from .dev.vars.`);
	return value;
}

/** Opens a client for a connection string. The caller must end() it. */
export async function connect(connectionString) {
	const url = new URL(connectionString);
	// pg treats sslmode=require as full verification already; say so explicitly.
	url.searchParams.set("sslmode", "verify-full");
	url.searchParams.delete("channel_binding");
	const client = new pg.Client({ connectionString: url.toString(), connectionTimeoutMillis: 20000 });
	await client.connect();
	return client;
}

/** Runs statements in one transaction: all of them, or none. Returns each result's rows. */
export async function transaction(client, statements) {
	await client.query("BEGIN");
	try {
		const results = [];
		for (const s of statements) {
			const { text, values } = typeof s === "string" ? { text: s, values: [] } : s;
			results.push((await client.query(text, values)).rows);
		}
		await client.query("COMMIT");
		return results;
	} catch (error) {
		await client.query("ROLLBACK");
		throw error;
	}
}
