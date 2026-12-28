// What both deletion scripts share: the database over HTTPS, one transaction at a time.
import { neon } from "@neondatabase/serverless";
import type { Atomically } from "../src/platform/deletion.ts";

export function overHttps(): Atomically {
	const url = process.env.DATABASE_URL;
	if (!url) throw new Error("DATABASE_URL must be set");
	const http = neon(url);
	return async (work) => (await http.transaction(work.map((w) => http.query(w.sql, [...(w.params ?? [])])))).map((rows) => ({ rows: rows as Record<string, unknown>[] }));
}
/** Without --yes the script only says what it would do. */
export function confirmed(what: string): boolean {
	const host = new URL(process.env.DATABASE_URL ?? "postgres://none").hostname.split(".")[0];
	if (process.argv.includes("--yes")) return true;
	console.log(`This would delete ${what} from the database ${host}. It can't be undone. Run it again with --yes.`);
	return false;
}
