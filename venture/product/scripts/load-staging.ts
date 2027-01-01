// Step 35, the half of the load test that needs staging. Made-up shops only; it deletes the ones it made.
//   node --env-file=.dev.vars --import tsx scripts/load-staging.ts https://<staging address> 1x2 1x15 10x8
// Each round is <shops>x<customers>: the shops are opened through the site, their books are filled through the
// door, every close starts at the same moment, and each owner approves through the site as a person would.
// Cloudflare's free plan gives an account 3,000 Workflow steps a day, so it refuses to plan more than 1,500.
import { appendFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { neon, Pool, types } from "@neondatabase/serverless";
import { createNativeNeonAdapter } from "../src/dsor/adapters/native-neon.ts";
import { Door } from "../src/dsor/door.ts";
import { deleteCompany, type Atomically } from "../src/platform/deletion.ts";
import { workflowInstanceId } from "../src/process/close-process.ts";
import { asAgent, type TenantContext } from "../src/tenant.ts";

const MONTH = "2026-11";
const DATABASE = "ledger_desk_staging";
// One step alone can take minutes for a large shop, so silence has to last this long to count as stuck.
const QUIET_MS = 300_000;
const [origin = "", ...plan] = process.argv.slice(2);
if (!/^https:\/\/ledger-desk-staging\.[a-z0-9.-]+$/.test(origin)) throw new Error("only the staging address");
const rounds = plan.map((p) => /^(\d+)x(\d+)$/.exec(p)).map((m) => ({ shops: Number(m?.[1]), customers: Number(m?.[2]) }));
const planned = rounds.reduce((n, r) => n + r.shops * (13 + 4 * r.customers), 0);
if (!rounds.length || !(planned <= 1_500)) throw new Error(`give rounds as <shops>x<customers>; ${planned} steps planned, at most 1500`);
const url = new URL(process.env.DATABASE_URL ?? "");
url.pathname = `/${DATABASE}`;
const http = neon(url.href);
const run: Atomically = async (work) => (await http.transaction(work.map((w) => http.query(w.sql, [...(w.params ?? [])])))).map((rows) => ({ rows: rows as Record<string, unknown>[] }));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Shop { readonly id: string; readonly user: string; readonly cookie: string }
const made = join(mkdtempSync(join(tmpdir(), "ledger-load-")), "shops.txt");
const shops: string[] = [];
const failures: Record<string, number> = {};

async function call(path: string, cookie: string, body: unknown) {
	for (let tries = 0; ; tries++) {
		const res = await fetch(`${origin}${path}`, { method: "POST", signal: AbortSignal.timeout(60_000), headers: { origin, "content-type": "application/json", ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) });
		const text = await res.text();
		if (res.status < 300) return { json: JSON.parse(text || "{}") as Record<string, unknown>, cookies: res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") };
		const key = `${path.replace(/[A-Za-z0-9]{20,}/g, "*")} ${res.status}${text.includes("1102") ? " (1102, CPU)" : ""}`;
		failures[key] = (failures[key] ?? 0) + 1;
		// 429: the sign-up limit, 3 in 10 seconds from one address. 5xx: counted, then tried again as a person would.
		if ((res.status !== 429 && res.status < 500) || tries >= 8) throw new Error(`${key}: ${text.slice(0, 120)}`);
		await wait(res.status === 429 ? 10_000 : 2_000);
	}
}

async function open(customers: number): Promise<Shop> {
	const tag = crypto.randomUUID().slice(0, 8);
	const up = await call("/api/auth/sign-up/email", "", { email: `load-${tag}@example.com`, password: `pw-${crypto.randomUUID()}`, name: `Load ${tag}` });
	const id = String((await call("/api/auth/organization/create", up.cookies, { name: `Load ${tag}`, slug: `load-${tag}` })).json.id);
	shops.push(id);
	appendFileSync(made, `${id}\n`);
	await call("/api/auth/organization/set-active", up.cookies, { organizationId: id });
	const user = String((up.json.user as { id: string }).id);
	const pool = new Pool({ connectionString: url.href, max: 1 });
	const db = await pool.connect();
	try {
		const typed = { getTypeParser: (oid: number, f?: "text" | "binary") => (oid === 1082 ? (v: string) => v : types.getTypeParser(oid, f)) };
		const adapter = await createNativeNeonAdapter({ query: async (text, params = []) => ({ rows: (await db.query({ text, values: [...params], types: typed })).rows }), exec: async (text) => void (await db.query(text)) });
		const door = new Door({ adapters: { "native-neon": adapter }, settings: { adapterFor: async () => "native-neon" }, now: () => Date.now(), linkSecret: crypto.randomUUID() + crypto.randomUUID() });
		const owner: TenantContext = { companyId: id, userId: user, sessionId: "load", principal: "human" };
		const entries = Array.from({ length: customers }, (_, i) => ({ account: `C${i + 1}`, label: `Customer ${i + 1} of ${id}`, amount: { amount: "100", currency: "PKR" }, direction: "credit", sourceLine: i + 1 }));
		const asked = await door.run(asAgent(owner), "post_confirmed_day", { day: `${MONTH}-03`, entries } as never);
		if (asked.status !== "REQUIRE_APPROVAL") throw new Error(`filling the books: ${asked.status}`);
		await door.decide(owner, { proposalId: asked.proposalId, payloadHash: asked.payloadHash, decision: "approve" });
		const posted = await door.execute(asAgent(owner), asked.proposalId);
		if (posted.status !== "COMMITTED") throw new Error(`filling the books: ${posted.status}`);
		await adapter.admin.resolveRestOfMonth(id, MONTH, [`${MONTH}-03`]);
	} finally {
		db.release();
		await pool.end();
	}
	return { id, user, cookie: up.cookies };
}

async function round(count: number, customers: number): Promise<boolean> {
	const all: Shop[] = [];
	for (let i = 0; i < count; i += 3) all.push(...(await Promise.all(Array.from({ length: Math.min(3, count - i) }, () => open(customers)))));
	const ids = all.map((s) => s.id);
	const started = Date.now();
	await Promise.all(all.map((s) => call(`/api/v1/close/${MONTH}`, s.cookie, {})));
	const answering = new Set<string>();
	const problems: string[] = [];
	const ended = new Map<string, { state: string; seconds: number }>();
	let [answered, last] = [0, Date.now()];
	while (ended.size < count && Date.now() - last < QUIET_MS) {
		const [pending, claims] = await Promise.all([
			http.query("select company_id, proposal_id from proposals where company_id = any($1) and status = 'pending'", [ids]),
			http.query("select company_id, data->>'state' as state from case_records where company_id = any($1) and data ? 'outcome'", [ids]),
		]);
		for (const c of claims) if (!ended.has(String(c.company_id))) (ended.set(String(c.company_id), { state: String(c.state), seconds: Math.round((Date.now() - started) / 1000) }), (last = Date.now()));
		for (const p of pending) {
			const id = String(p.proposal_id);
			if (answering.has(id)) continue;
			answering.add(id);
			const shop = all.find((s) => s.id === p.company_id)!;
			void (async () => {
				const page = await call("/api/v1/approvals/open", shop.cookie, { proposalId: id });
				await call("/approvals", "", { link: page.json.pass ?? page.json.link, decision: "approve" });
				answered++;
				last = Date.now();
			})().catch((e: unknown) => problems.push(e instanceof Error ? e.message : "failed"));
		}
		await wait(1_000);
	}
	const states = [...ended.values()];
	const text = JSON.stringify(await http.query("select company_id, label from statements where company_id = any($1)", [ids]));
	const mixed = (JSON.parse(text) as { company_id: string; label: string }[]).filter((s) => !s.label.endsWith(` of ${s.company_id}`)).length;
	const closed = await http.query("select count(*)::int as n from periods where company_id = any($1)", [ids]);
	console.log(JSON.stringify({ round: `${count}x${customers}`, closed: Number(closed[0]!.n), endedAs: states.reduce<Record<string, number>>((o, s) => ({ ...o, [s.state]: (o[s.state] ?? 0) + 1 }), {}), answered, of: count * (customers + 1), slowestSeconds: Math.max(0, ...states.map((s) => s.seconds)), linesInTheWrongShop: mixed, problems: [...new Set(problems)].slice(0, 3) }));
	for (const s of all) if (!ended.has(s.id)) console.log(`not ended: ${workflowInstanceId(s.id, MONTH)}`);
	return Number(closed[0]!.n) === count && mixed === 0;
}

console.log(`${planned} steps planned. Shops made are listed in ${made}`);
let ok = true;
try {
	for (const r of rounds) if (!(ok = await round(r.shops, r.customers))) break;
} catch (error) {
	ok = false;
	console.log(`stopped: ${error instanceof Error ? error.message : "error"}`);
} finally {
	console.log(`answers that weren't a success: ${JSON.stringify(failures)}`);
	if (!ok) console.log("Nothing was deleted, so the failure can be looked at. Delete with scripts/delete-company.ts.");
	else for (const id of shops) if ((await deleteCompany(run, id, "made-up shop", Date.now())).left.length) (console.log(`NOT PROVED: ${id}`), (ok = false));
	if (ok) console.log(`${shops.length} made-up shops deleted, checked.`);
	process.exitCode = ok ? 0 : 1;
}
