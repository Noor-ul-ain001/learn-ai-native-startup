// The Neon dev branch as the native-neon adapter's database, for `npm run test:neon` only.
// Each adapter gets its own throwaway Postgres schema on the dev branch, dropped when the test file
// ends, so runs never see each other's rows and the branch is left as it was. Synthetic rows only.
// The connection string comes from the git-ignored .dev.vars (DATABASE_URL); it is never printed.
import { Pool, types } from "@neondatabase/serverless";
import { afterAll } from "vitest";
import type { SqlClient } from "../../src/dsor/adapters/native-neon.ts";

const DATE_OID = 1082;
const open: { drop: () => Promise<void> }[] = [];

export function useNeonDev(): boolean {
	return process.env.LEDGER_PG === "neon-dev";
}

export async function neonDevClient(): Promise<{ client: SqlClient; schema: string }> {
	const url = process.env.DATABASE_URL;
	if (!url) throw new Error("DATABASE_URL (the Neon dev branch) is not set in .dev.vars");
	const pool = new Pool({ connectionString: url, max: 1 });
	const conn = await pool.connect();
	// Keep dates as 'YYYY-MM-DD' text, as the adapter expects (the driver would make JS Dates).
	const typeConfig = { getTypeParser: (oid: number, format?: "text" | "binary") => (oid === DATE_OID ? (v: string) => v : types.getTypeParser(oid, format)) };
	const schema = `t_${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`;
	await conn.query(`create schema ${schema}`);
	await conn.query(`set search_path to ${schema}`);
	open.push({
		async drop() {
			try {
				await conn.query("rollback").catch(() => undefined);
				await conn.query("reset role");
				await conn.query(`drop schema if exists ${schema} cascade`);
			} finally {
				conn.release();
				await pool.end();
			}
		},
	});
	return {
		schema,
		client: {
			async query(text, params = []) {
				const result = await conn.query({ text, values: params as unknown[], types: typeConfig });
				return { rows: result.rows as Record<string, unknown>[] };
			},
			async exec(text) {
				await conn.query(text);
			},
		},
	};
}

afterAll(async () => {
	const all = open.splice(0);
	await Promise.all(all.map((c) => c.drop()));
});
