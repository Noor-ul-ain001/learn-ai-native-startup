// Step 18's fifty jobs: fifty made-up shop-months, each run end to end through the one tool layer and
// the door, on the native-neon adapter over PGlite (the local stand-in for the Neon dev branch; decision
// log 2026-12-22). A job is one closed month, the unit the PKR 1,000 price is for.
//
// What this measures is the design's own work per job (pages read, owner decisions, door commands,
// audit rows, rows written, model calls the conversation makes). It cannot measure model tokens: the
// model answers are recorded, not live. Tokens are priced from labelled assumptions, never presented as
// measured. Every customer, page and amount here is generated: no real person or shop.
//
// Run: npm run cost:run   (writes docs/cost-run-results.json)
import { photoSha256 } from "../src/evidence.ts";
import { PGlite } from "@electric-sql/pglite";
import { writeFileSync } from "node:fs";
import { z } from "zod";
import { createNativeNeonAdapter, type SqlClient } from "../src/dsor/adapters/native-neon.ts";
import { Door } from "../src/dsor/door.ts";
import { scriptedExtractor, type RecordedExtraction } from "../src/extraction.ts";
import type { TenantContext } from "../src/tenant.ts";
import { getTool, TOOLS } from "../src/tools/registry.ts";
import { makeMemo, runTool, type ToolContext, type ToolRun } from "../src/tools/runner.ts";
import { INSTRUCTIONS } from "../src/worker/instructions.ts";

const JOBS = 50;
const MONTH = "2026-12";
const DAYS = 31;

/** A seeded generator, so the fifty jobs are the same every run. */
function prng(seed: number) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

interface JobCounts {
	job: number;
	customers: number;
	pageDays: number;
	noUdhaarDays: number;
	lines: number;
	flaggedLines: number;
	duplicateQuestions: number;
	ownerMessages: number;
	ownerDecisions: number;
	statements: number;
	extractionCalls: number;
	conversationModelCalls: number;
	toolCalls: number;
	auditRows: number;
	rowsWritten: number;
	localMs: number;
	closed: boolean;
	checks: { totalsMatch: boolean };
}

async function main() {
	const db = new PGlite();
	const sql: SqlClient = {
		async query(text, params = []) {
			const r = await db.query(text, params as unknown[]);
			return { rows: r.rows as Record<string, unknown>[] };
		},
		async exec(text) {
			await db.exec(text);
		},
	};
	const adapter = await createNativeNeonAdapter(sql);
	await adapter.admin.migrate();
	const rand = crypto.getRandomValues(new Uint8Array(32));
	const linkSecret = [...rand].map((b) => b.toString(16).padStart(2, "0")).join("");
	let now = Date.UTC(2026, 11, 1, 20);
	const door = new Door({ adapters: { "native-neon": adapter }, settings: { adapterFor: async () => "native-neon" }, now: () => now, linkSecret });

	const results: JobCounts[] = [];
	for (let job = 1; job <= JOBS; job++) {
		const started = performance.now();
		const r = prng(job * 7919);
		const companyId = `company-cost-${String(job).padStart(2, "0")}`;
		const userId = `user-cost-owner-${job}`;
		await adapter.admin.addMembership(companyId, userId, "shop_owner");
		const agent: TenantContext = { companyId, userId, sessionId: `cost-${job}`, principal: "agent" };
		const outbox: string[] = [];
		let extractionCalls = 0;
		let toolCalls = 0;
		let conversationModelCalls = 0;
		let ownerMessages = 0;
		let ownerDecisions = 0;
		const ctx = (extraction?: RecordedExtraction): ToolContext => {
			const extractor = scriptedExtractor(extraction ?? { lines: [] });
			return {
				tenant: agent,
				door,
				now: () => now,
				memo: makeMemo(),
				extractor: {
					async extract(photo) {
						extractionCalls++;
						return extractor.extract(photo);
					},
				},
				approvals: { send: async (_to, _c, link) => void outbox.push(link) },
			};
		};
		/** One model turn chooses the tool, then the tool runs. */
		const tool = async (name: string, input: unknown, extraction?: RecordedExtraction) => {
			conversationModelCalls++;
			toolCalls++;
			return runTool(getTool(name), input, ctx(extraction));
		};
		const ownerApproves = async (run: ToolRun): Promise<ToolRun> => {
			if (run.kind !== "parked") return run;
			ownerDecisions++;
			const decided = await door.decideByLink(outbox.at(-1)!, { decision: "approve" });
			if (decided.status !== "COMMITTED") throw new Error(`job ${job}: decision refused ${decided.code}`);
			return run.deliver(decided.result.signal);
		};

		const customers = 12 + Math.floor(r() * 19); // 12 to 30 accounts
		const label = (n: number) => `Customer ${String(n).padStart(2, "0")}`;
		let pageDays = 0;
		let noUdhaarDays = 0;
		let lines = 0;
		let flaggedLines = 0;
		let duplicateQuestions = 0;
		const truth = new Map<string, bigint>(); // what the page really says, per customer label

		for (let d = 1; d <= DAYS; d++) {
			const day = `${MONTH}-${String(d).padStart(2, "0")}`;
			now = Date.UTC(2026, 11, d, 20);
			ownerMessages++; // the owner's nightly message: a page photo, or "no udhaar today"
			if (r() < 0.1) {
				noUdhaarDays++;
				const done = await ownerApproves(await tool("mark_no_udhaar", { day }));
				conversationModelCalls++; // the answer
				if (done.kind !== "result" || done.output.dayStatus !== "no_udhaar") throw new Error(`job ${job}: ${day} not resolved`);
				continue;
			}
			pageDays++;
			const n = 3 + Math.floor(r() * 10);
			const page: RecordedExtraction["lines"] = [];
			const corrections: unknown[] = [];
			for (let i = 1; i <= n; i++) {
				const who = label(1 + Math.floor(r() * customers));
				const amount = String(10 * (5 + Math.floor(r() * 296)));
				const direction = r() < 0.75 ? "credit" : "payment";
				const unsure = r() < 0.08;
				page.push(unsure ? { line: i, customer: who, amount: null, direction, confidence: "unsure", note: "amount smudged" } : { line: i, customer: who, amount, direction, confidence: "sure" });
				if (unsure) {
					flaggedLines++;
					corrections.push({ line: i, label: who, amount: { amount, currency: "PKR" }, direction });
				}
				truth.set(who, (truth.get(who) ?? 0n) + (direction === "credit" ? 1n : -1n) * BigInt(amount));
			}
			// Some nights the same line is written twice: half are a real double write, half two real sales.
			let planted: { lines: [number, number]; answer: "keep_both" | "remove_second" } | undefined;
			if (r() < 0.06) {
				const first = page.find((l) => l.confidence === "sure");
				if (first) {
					const lineNo = page.length + 1;
					page.push({ ...first, line: lineNo });
					const real = r() < 0.5;
					planted = { lines: [first.line, lineNo], answer: real ? "keep_both" : "remove_second" };
					if (real) truth.set(first.customer!, (truth.get(first.customer!) ?? 0n) + (first.direction === "credit" ? 1n : -1n) * BigInt(first.amount!));
				}
			}
			lines += page.length;
			const bytes = Buffer.from(`synthetic page job ${job} day ${day}`).toString("base64");
			const submitted = await tool("submit_page_photo", { day, photo: { sha256: (await photoSha256(bytes))!, contentType: "image/jpeg", base64: bytes } }, { lines: page });
			const duplicateAnswers: unknown[] = [];
			if (submitted.kind === "result" && ((submitted.output.flags as number) > 0 || (submitted.output.duplicates as number) > 0)) {
				// The worker shows the check and asks; the owner answers every question in one reply.
				const check = await tool("get_day_check", { day });
				conversationModelCalls++; // the question to the owner
				ownerMessages++;
				for (const dup of (check.kind === "result" ? check.output.duplicates : []) as { lines: [number, number] }[]) {
					duplicateQuestions++;
					// The planted repeat is answered as planted; a chance repeat is two real sales, already counted twice.
					const isPlanted = planted && dup.lines[0] === planted.lines[0] && dup.lines[1] === planted.lines[1];
					duplicateAnswers.push({ lines: dup.lines, answer: isPlanted ? planted!.answer : "keep_both" });
				}
			}
			const done = await ownerApproves(await tool("confirm_day", { day, corrections, duplicateAnswers }));
			conversationModelCalls++; // the answer
			if (done.kind !== "result" || done.output.dayStatus !== "confirmed") throw new Error(`job ${job}: ${day} not confirmed: ${JSON.stringify(done)}`);
		}

		// Month-end: one owner message, then statements, one approval each, then the close.
		now = Date.UTC(2027, 0, 1, 9);
		ownerMessages++;
		const drafted = await tool("draft_statements", { month: MONTH });
		if (drafted.kind !== "result" || drafted.isError) throw new Error(`job ${job}: drafting failed ${JSON.stringify(drafted)}`);
		const statements = drafted.output.statements as { statementId: string; version: number; account: string; label: string; closing: string }[];
		let totalsMatch = true;
		for (const s of statements) if (BigInt(s.closing) !== (truth.get(s.label) ?? 0n)) totalsMatch = false;
		for (const s of statements) await ownerApproves(await tool("request_approval", { statementId: s.statementId, version: s.version }));
		const closed = await tool("close_month", { month: MONTH });
		conversationModelCalls++; // the month-end answer
		const audit = await adapter.admin.audit(companyId);
		let rowsWritten = 0;
		for (const table of ["page_photos", "day_checks", "days", "entries", "accounts", "statements", "holds", "periods", "idempotency", "proposals", "audit"]) {
			const c = await db.query<{ n: number }>(`select count(*)::int as n from ${table} where company_id = $1`, [companyId]);
			rowsWritten += c.rows[0]?.n ?? 0;
		}
		results.push({
			job,
			customers,
			pageDays,
			noUdhaarDays,
			lines,
			flaggedLines,
			duplicateQuestions,
			ownerMessages,
			ownerDecisions,
			statements: statements.length,
			extractionCalls,
			conversationModelCalls,
			toolCalls,
			auditRows: audit.length,
			rowsWritten,
			localMs: Math.round(performance.now() - started),
			closed: closed.kind === "result" && closed.output.monthStatus === "closed",
			checks: { totalsMatch },
		});
		process.stdout.write(`job ${job}: ${statements.length} statements, ${lines} lines, closed=${results.at(-1)!.closed}, totals ${totalsMatch ? "match" : "DIFFER"}\n`);
	}

	// The fixed part of every conversation model call: the instructions and the tools' schemas, as characters.
	const toolSchemaChars = TOOLS.reduce((sum, t) => sum + t.name.length + t.description.length + JSON.stringify(z.toJSONSchema(t.input)).length, 0);
	const out = {
		note: "Fifty made-up jobs (one closed shop-month each) on the native-neon adapter over PGlite, recorded model answers. Counts are measured on these made-up jobs; tokens are not.",
		ranOn: new Date().toISOString(),
		jobs: results,
		fixedPromptChars: { instructions: INSTRUCTIONS.length, toolSchemas: toolSchemaChars },
	};
	writeFileSync(new URL("../docs/cost-run-results.json", import.meta.url), `${JSON.stringify(out, null, "\t")}\n`);
	const sum = (k: keyof JobCounts) => results.reduce((s, j) => s + (j[k] as number), 0);
	const avg = (k: keyof JobCounts) => (sum(k) / results.length).toFixed(1);
	console.log(
		JSON.stringify(
			{
				jobs: results.length,
				allClosed: results.every((j) => j.closed),
				allTotalsMatch: results.every((j) => j.checks.totalsMatch),
				avg: Object.fromEntries(
					(["customers", "pageDays", "noUdhaarDays", "lines", "flaggedLines", "duplicateQuestions", "ownerMessages", "ownerDecisions", "statements", "extractionCalls", "conversationModelCalls", "toolCalls", "auditRows", "rowsWritten", "localMs"] as const).map((k) => [k, avg(k)]),
				),
				fixedPromptChars: out.fixedPromptChars,
			},
			null,
			2,
		),
	);
}

await main();
