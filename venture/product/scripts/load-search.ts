// Puts the approved rules, and the made-up documents for one made-up shop, into search (step 32). It embeds
// them from here, because the dev copy's five-minute sweep doesn't run (D15). Running it twice changes nothing.
// Made-up shops only: it refuses a shop whose owner's address isn't @example.com. The founder approves each run.
//   node --env-file=.dev.vars --import tsx scripts/load-search.ts <companyId>
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { Pool } from "@neondatabase/serverless";
import rules from "../src/ksor/admitted-texts.json" with { type: "json" };
import { tenantDb } from "../src/platform/tenant-db.ts";
import { formatsOnly, privacy } from "../src/privacy/index.ts";
import { neonSearch, workersAiEmbedder } from "../src/search/index.ts";

const shop = process.argv[2];
const url = process.env.DATABASE_URL;
if (!shop || !url) throw new Error("usage: load-search.ts <companyId>, with DATABASE_URL set");
const cf = fileURLToPath(new URL("../node_modules/cf/bin/cf", import.meta.url));
const pool = new Pool({ connectionString: url, max: 1 });
const conn = await pool.connect();
try {
	const db = tenantDb({
		query: async (text, params = []) => ({ rows: (await conn.query(text, params as unknown[])).rows as Record<string, unknown>[] }),
		exec: async (text) => void (await conn.query(text)),
	});
	const people = (await db.system((q) => q(`select u.email from member m join "user" u on u.id = m."userId" where m."organizationId" = $1`, [shop]))).rows;
	if (!people.length || people.some((p) => !/@example\.com$/.test(String(p.email)))) throw new Error("not a made-up test shop");
	const search = neonSearch(db, privacy(formatsOnly, db, Date.now), workersAiEmbedder({
		async run(model, input) {
			const { stdout } = await promisify(execFile)(process.execPath, [cf, "ai", "run", model, "--body", JSON.stringify(input)], { encoding: "utf8", maxBuffer: 50_000_000 });
			const body = JSON.parse(stdout.slice(stdout.indexOf("{"))) as { result?: unknown };
			return body.result ?? body;
		},
	}));
	console.log(`rules: ${await search.publishKnowledge(rules)} passages`);
	const made = JSON.parse(readFileSync(new URL("../evals/retrieval/documents.json", import.meta.url), "utf8")) as { a: { name: string; text: string }[] };
	for (const d of made.a) console.log(`${d.name}: ${(await search.add(shop, "made-up documents script", d, Date.now())).added ? "added" : "already there"}`);
	let n: number;
	while ((n = await search.embedWaiting())) console.log(`embedded ${n}`);
	for (const question of ["Can new customers be given udhaar?", "How do I get a helicopter licence?"]) console.log(question, "->", (await search.find(shop, question)).map((h) => `${h.document} ${h.lines} ${h.score}`));
} finally {
	conn.release();
	await pool.end();
}
