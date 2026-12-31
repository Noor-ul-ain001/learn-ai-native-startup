// The first deploy of ledger-desk-staging (step 26). The founder runs it once, in their own terminal:
//   node --env-file=.dev.vars --import tsx scripts/first-deploy-staging.ts
// 1. Makes an empty database, ledger_desk_staging, beside the dev one on the same Neon branch, and its tables.
//    Its own database, because each copy has its own secrets and the sign-in keys are encrypted with them.
// 2. Makes new random secrets. They pass through one temporary file, deleted at the end, and are never shown.
// 3. Deploys. After this, `npx cf deploy --mode staging` is enough: the secrets stay on the Worker.
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";

const WORKER = "ledger-desk-staging";
const DATABASE = "ledger_desk_staging";
const root = fileURLToPath(new URL("..", import.meta.url));
const cf = join(root, "node_modules", "cf", "bin", "cf");

const dev = process.env.DATABASE_URL;
if (!dev) throw new Error("DATABASE_URL is missing: run it with --env-file=.dev.vars");

// New secrets on a Worker that already has some would sign everyone out and lock its sign-in keys.
const found = spawnSync(process.execPath, [cf, "workers", "secrets", "list", "--worker", WORKER], { cwd: root, encoding: "utf8" });
if (!`${found.stdout}${found.stderr}`.includes('"code":10007')) {
	throw new Error(found.status === 0 ? `${WORKER} exists already: use  npx cf deploy --mode staging` : "Cloudflare did not answer. Check  npx cf auth whoami  and try again.");
}

const url = new URL(dev);
const devName = url.pathname.slice(1);
if (devName === DATABASE) throw new Error(".dev.vars already points at the staging database");
const there = await neon(dev).query("select 1 from pg_database where datname = $1", [DATABASE]);
if (!there.length) await neon(dev).query(`create database ${DATABASE}`);
console.log(`Database ${DATABASE}: ${there.length ? "already there" : "made"}. The dev database is not touched.`);
url.pathname = `/${DATABASE}`;

const random = () => randomBytes(32).toString("hex");
const secrets: Record<string, string> = {
	DATABASE_URL: url.href,
	...Object.fromEntries(["SESSION_SECRET", "LINK_SECRET", "WEBHOOK_SECRET", "BETTER_AUTH_SECRET", "PHONE_HASH_SECRET"].map((name) => [name, random()])),
	// Fillers until the founder sets the real ones. Without them page photos and WhatsApp don't work on staging.
	...Object.fromEntries(["OPENROUTER_API_KEY", "WHATSAPP_APP_SECRET", "WHATSAPP_VERIFY_TOKEN", "WHATSAPP_TOKEN"].map((name) => [name, `not-set-${random()}`])),
};
const env = { ...process.env, DATABASE_URL: secrets.DATABASE_URL, BETTER_AUTH_SECRET: secrets.BETTER_AUTH_SECRET };
for (const script of ["migrate-step20.ts", "migrate-platform.ts"]) execFileSync(process.execPath, ["--import", "tsx", join("scripts", script)], { cwd: root, env, stdio: "inherit" });

const folder = mkdtempSync(join(tmpdir(), "ledger-staging-"));
// The deploy must not see the dev values, or it could prefer them over the file's.
const { DATABASE_URL: _dev, BETTER_AUTH_SECRET: _devSecret, ...rest } = process.env;
try {
	const file = join(folder, "secrets.json");
	writeFileSync(file, JSON.stringify(secrets), { mode: 0o600 });
	execFileSync(process.execPath, [cf, "deploy", "--mode", "staging", "--secrets-file", file], { cwd: root, env: rest, stdio: "inherit" });
} finally {
	rmSync(folder, { recursive: true, force: true });
}
console.log(`\n${WORKER} is deployed. Tell your co-founder, who checks it from outside.`);
