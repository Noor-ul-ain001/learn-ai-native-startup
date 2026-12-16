// Runs the migrations as the Neon project owner, then gives each login role a
// fresh random password and writes its connection string to .dev.vars:
//   toolkit_worker -> DATABASE_URL              (the Worker; read and add rows only)
//   toolkit_owner  -> DATABASE_URL_TABLE_OWNER  (owns notes; tests only, never the Worker)
// No secret is ever printed.
//
// Each file is split into transactions and statements at marker lines (see TX
// and STMT below); each transaction runs all-or-nothing. Never write a marker
// inside a comment.
//
// Usage, from venture/toolkit/cloud-afternoon:  node scripts/migrate.mjs
import { randomBytes } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { connect, loadDevVars, transaction, urlFor } from "./db.mjs";

loadDevVars();
const ownerUrl = urlFor("DATABASE_URL_OWNER");
const db = await connect(ownerUrl);

const TX = "--> transaction-breakpoint";
const STMT = "--> statement-breakpoint";
const split = (text, marker) =>
	text
		.split(marker)
		.map((part) => part.trim())
		.filter((part) => part.replace(/--.*$/gm, "").trim() !== "");

try {
	for (const file of readdirSync("migrations").filter((f) => f.endsWith(".sql")).sort()) {
		const text = readFileSync(join("migrations", file), "utf8");
		for (const tx of split(text, TX)) await transaction(db, split(tx, STMT));
		console.log(`applied ${file}`);
	}

	// Hex only, so the password is safe inside the quoted literal.
	const LOGINS = [
		["toolkit_worker", "DATABASE_URL"],
		["toolkit_owner", "DATABASE_URL_TABLE_OWNER"],
	];
	let lines = readFileSync(".dev.vars", "utf8")
		.split(/\r?\n/)
		.filter((line) => line !== "");
	for (const [role, key] of LOGINS) {
		const password = randomBytes(24).toString("hex");
		await db.query(`ALTER ROLE ${role} WITH LOGIN PASSWORD '${password}'`);
		const url = new URL(ownerUrl);
		url.username = role;
		url.password = password;
		lines = lines.filter((line) => !line.startsWith(`${key}=`));
		lines.push(`${key}=${url.toString()}`);
		console.log(`wrote ${key} for ${role} to .dev.vars (not printed)`);
	}
	writeFileSync(".dev.vars", lines.join("\n") + "\n");

	// Report the roles' attributes, so we can see who can bypass row-level security.
	const { rows: roles } = await db.query(
		`SELECT rolname, rolbypassrls, rolsuper FROM pg_roles
		 WHERE rolname IN ('toolkit_worker', 'toolkit_owner', current_user) ORDER BY rolname`,
	);
	for (const r of roles) console.log(`role ${r.rolname}: bypassrls=${r.rolbypassrls} superuser=${r.rolsuper}`);
	for (const [role] of LOGINS) {
		const r = roles.find((x) => x.rolname === role);
		if (!r || r.rolbypassrls || r.rolsuper) {
			throw new Error(`${role} can bypass row-level security: stop and fix before using it.`);
		}
	}
	const {
		rows: [rls],
	} = await db.query(
		`SELECT c.relrowsecurity, c.relforcerowsecurity, pg_get_userbyid(c.relowner) AS owner
		 FROM pg_class c WHERE c.oid = 'public.notes'::regclass`,
	);
	console.log(`notes: owner=${rls.owner} rls enabled=${rls.relrowsecurity} forced=${rls.relforcerowsecurity}`);
} finally {
	await db.end();
}
