// Step 25: usage rows and the weekly report. Made-up shops and pages; recorded model answers.
import { describe, expect, it } from "vitest";
import { resolveMcpTenant } from "../../src/mcp/caller.ts";
import { buildMcpServer, type McpCallLog } from "../../src/mcp/server.ts";
import { scriptedExtractor, type RecordedExtraction } from "../../src/extraction.ts";
import { closeId, runMonthlyClose } from "../../src/process/close-process.ts";
import { PLATFORM_SCHEMAS, statements } from "../../src/platform/schema.ts";
import { tenantDb } from "../../src/platform/tenant-db.ts";
import { correlationId, memoryUsage, neonUsage, type NewUsage, type StoredUsage, type UsageLog } from "../../src/platform/usage.ts";
import { weeklyReport, weekOf } from "../../src/platform/weekly-report.ts";
import { CaseFile, memoryCaseStore } from "../../src/ssor/case-file.ts";
import { asAgent } from "../../src/tenant.ts";
import { getTool } from "../../src/tools/registry.ts";
import { makeMemo, runTool } from "../../src/tools/runner.ts";
import { fakePhoto } from "../support/fake-photo.ts";
import { FakeWorkflowRun } from "../support/fake-workflow.ts";
import { pgliteClient } from "../support/app.ts";
import { ANSWERS, DAY, data, openClient, PAGE, passOf, seedPage } from "../screens/support.ts";
import { MONTH, twoCompanies } from "../tenant/support.ts";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";

const CLEAN: RecordedExtraction = { lines: [{ line: 1, customer: "Customer 01", amount: "500", direction: "credit", confidence: "sure" }] };

describe("one row per model call", () => {
	it("counts a read page once, a page sent twice once, and a failed call too", async () => {
		const t = await twoCompanies();
		const send = (day: string, answer: Parameters<typeof scriptedExtractor>[0]) =>
			runTool(getTool("submit_page_photo"), { day, photo: fakePhoto(day) }, { tenant: t.agentA, door: t.door, usage: t.usage, now: () => t.clock.now, memo: makeMemo(), extractor: scriptedExtractor(answer), approvals: { send: async () => undefined } });
		await send("2026-12-06", CLEAN);
		await send("2026-12-06", CLEAN);
		await send("2026-12-07", "timeout");
		const rows = await t.usage.list(t.companyA);
		expect(rows.filter((r) => r.kind === "page_read").map((r) => [r.job, r.model, r.tokensIn, r.costUsd, r.outcome])).toEqual([
			["page:2026-12-06", "recorded-answer", 0, 0, null],
			["page:2026-12-07", "unknown", null, null, "failed"],
		]);
		expect(JSON.stringify(rows)).not.toContain("Customer 01");
	});
});

describe("accepted or corrected, with one correlation ID", () => {
	it("a corrected page: the ID is the same in the read, the review, the decision and the logs", async () => {
		const t = await twoCompanies();
		const logs: McpCallLog[] = [];
		const tenant = await resolveMcpTenant(t.auth, { sub: t.ownerA.userId });
		const { memoryDrafts } = await import("../../src/screens/drafts.ts");
		const server = buildMcpServer(tenant, { door: t.door, usage: t.usage, now: () => t.clock.now, log: (e) => logs.push(e), drafts: memoryDrafts(), baseUrl: "https://ledger.test", extractor: scriptedExtractor(PAGE) });
		const [a, b] = InMemoryTransport.createLinkedPair();
		await server.connect(b);
		const client = new Client({ name: "test-host", version: "1" });
		await client.connect(a);
		await client.callTool({ name: "submit_page_photo", arguments: { day: DAY, photo: fakePhoto("c") } });
		await client.callTool({ name: "review_open_questions", arguments: { day: DAY } });
		const sent = await client.callTool({ name: "submit_review", arguments: { day: DAY, ...ANSWERS } });
		t.clock.now += 4 * 60_000;
		const decided = await client.callTool({ name: "decide_approval", arguments: { pass: passOf(sent)!, decision: "approve" } });
		expect(data(decided)).toEqual({ decided: "in_the_books" });

		const id = await correlationId(t.companyA, `page:${DAY}`);
		const rows = await t.usage.forJob(t.companyA, `page:${DAY}`);
		expect(rows.map((r) => [r.kind, r.outcome, r.reviewMinutes])).toEqual([["page_read", null, null], ["review_opened", null, null], ["page_decided", "corrected", 4]]);
		expect(new Set(rows.map((r) => r.correlationId))).toEqual(new Set([id]));
		expect(logs.filter((l) => l.tool !== "decide_approval").map((l) => l.correlationId)).toEqual([id, id, id]);
		expect(id).not.toBe(await correlationId(t.companyB, `page:${DAY}`));
	});

	it("a page confirmed exactly as read is accepted; a rejected one is rejected", async () => {
		const t = await twoCompanies();
		await seedPage(t, "A", CLEAN);
		await seedPage(t, "A", CLEAN, "2026-12-08");
		const client = await openClient(t, t.ownerA);
		for (const [day, decision] of [[DAY, "approve"], ["2026-12-08", "reject"]] as const) {
			const sent = await client.callTool({ name: "submit_review", arguments: { day, corrections: [], repeats: [] } });
			await client.callTool({ name: "decide_approval", arguments: { pass: passOf(sent)!, decision } });
		}
		const outcome = async (day: string) => (await t.usage.forJob(t.companyA, `page:${day}`)).filter((r) => r.kind === "page_decided").map((r) => r.outcome);
		expect(await outcome(DAY)).toEqual(["accepted"]);
		expect(await outcome("2026-12-08")).toEqual(["rejected"]);
	});

	it("a failure to count never undoes what the owner approved", async () => {
		const t = await twoCompanies();
		await seedPage(t, "A", CLEAN);
		const client = await openClient(t, t.ownerA);
		const sent = await client.callTool({ name: "submit_review", arguments: { day: DAY, corrections: [], repeats: [] } });
		t.usage.record = async () => {
			throw new Error("the usage table is down");
		};
		const r = await client.callTool({ name: "decide_approval", arguments: { pass: passOf(sent)!, decision: "approve" } });
		expect(data(r)).toEqual({ decided: "in_the_books" });
	});
});

describe("the Workflow", () => {
	it("records how a close ended, once, under the close's own ID", async () => {
		const t = await twoCompanies();
		const caseFile = new CaseFile(memoryCaseStore(), () => t.clock.now);
		const run = new FakeWorkflowRun(t.clock);
		const params = { companyId: t.companyA, month: MONTH, instanceId: closeId(t.companyA, MONTH) };
		const outcome = await runMonthlyClose(run.step(), params, {
				door: t.door, caseFile, usage: t.usage, linkSecret: t.linkSecret, now: () => t.clock.now, reviewTimeout: "48 hours", daysTimeout: "7 days",
				coordinator: { acquire: async () => ({ ok: true }), charge: async () => ({ ok: true }), release: async () => undefined },
				agent: (companyId) => asAgent({ companyId, userId: t.ownerA.userId, sessionId: "w", principal: "human" }),
				owner: async () => t.ownerA.userId,
				mayContinue: async () => false,
			});
		expect(outcome).toEqual({ state: "not_authorized" });
		const rows = await t.usage.forJob(t.companyA, `close:${MONTH}`);
		expect(rows.map((r) => [r.job, r.kind, r.outcome, r.correlationId])).toEqual([[`close:${MONTH}`, "close_ended", "failed", await correlationId(t.companyA, `close:${MONTH}`)]]);
	});
});

const stores: [string, () => Promise<UsageLog>][] = [
	["memory", async () => memoryUsage()],
	["Postgres", async () => {
		const sql = await pgliteClient();
		// Exactly as the migration script sends them: one statement at a time, twice.
		for (let i = 0; i < 2; i++) for (const schema of Object.values(PLATFORM_SCHEMAS)) for (const s of statements(schema)) await sql.query(s);
		return neonUsage(tenantDb(sql));
	}],
];
for (const [name, make] of stores) {
	it(`usage in ${name}: a company reads only its own rows, and a replay adds none`, async () => {
		const usage = await make();
		const row: NewUsage = { job: "page:2026-12-01", kind: "page_read", key: "k1", at: 5, model: "m", tokensIn: 3, tokensOut: 2, costUsd: 0.00012 };
		await usage.record("shop-a", row);
		await usage.record("shop-a", row);
		await usage.record("shop-b", { ...row, tokensIn: 9 });
		expect((await usage.list("shop-a")).map((r) => [r.companyId, r.tokensIn, r.costUsd])).toEqual([["shop-a", 3, 0.00012]]);
		expect((await usage.forJob("shop-b", row.job)).map((r) => r.tokensIn)).toEqual([9]);
		expect(await usage.all()).toHaveLength(2);
	});
}

it("usage rows can't be changed or read without the company set, even by a bad query", async () => {
	const sql = await pgliteClient();
	await sql.exec(PLATFORM_SCHEMAS.usage!);
	const db = tenantDb(sql);
	await neonUsage(db).record("shop-a", { job: "page:2026-12-01", kind: "page_read", key: "k", at: 1 });
	expect((await db.in("shop-b", (q) => q("select * from usage"))).rows).toEqual([]);
	await expect(db.in("shop-b", (q) => q("insert into usage (company_id, job, correlation_id, kind, row_key, at) values ('shop-a','j','c','page_read','x',1)"))).rejects.toThrow(/row-level security/);
	await expect(db.in("shop-a", (q) => q("update usage set cost_usd = 0"))).rejects.toThrow(/permission denied/);
	await expect(db.in("shop-a", (q) => q("delete from usage"))).rejects.toThrow(/permission denied/);
});

describe("the weekly report", () => {
	const D = 86_400_000;
	const start = Date.parse("2026-11-02T17:00:00Z");
	const row = (companyId: string, day: number, over: Partial<StoredUsage>): StoredUsage => ({
		companyId, job: `page:${day}`, correlationId: "c", kind: "page_decided", key: `${day}`, at: start + day * D, model: null, tokensIn: null, tokensOut: null, costUsd: null, reviewMinutes: 3, outcome: "accepted", worker: null, dataClass: null, fallbackFrom: null, ...over,
	});

	it("counts by hand-checked numbers, and leaves out shops too new to judge", () => {
		const rows = [
			...[0, 1, 2, 3, 4, 8, 31].map((d) => row("a", d, { outcome: d === 31 ? "corrected" : "accepted" })), // activated, back in week 2 and after a month
			...[0, 1].map((d) => row("b", d, {})), // started and stopped
			row("c", 29, {}), // three days old at the end of the week
			row("a", 31, { kind: "page_read", key: "r1", costUsd: 0.02, outcome: null }),
			row("a", 31, { kind: "page_read", key: "r2", costUsd: null, outcome: "failed" }),
		];
		const r = weeklyReport(rows, "2026-11-30", Date.parse("2026-12-20T00:00:00Z"));
		expect(r).toMatchObject({ activeShops: 2, jobs: 2, modelCalls: 2, costUsd: 0.02, callsWithoutCost: 1, costPerJobUsd: 0.01, acceptedAsRead: { n: 1, of: 2 }, reviewMinutesMedian: 3 });
		expect(r.cohorts).toEqual([
			// Day 30 needs 37 days of age; on 7 December these two are 34 days old, so nobody is judged yet.
			{ week: "2026-11-02", shops: 2, activated: { n: 1, of: 2 }, day7: { n: 1, of: 2 }, day30: { n: 0, of: 0 } },
			{ week: "2026-11-30", shops: 1, activated: { n: 0, of: 0 }, day7: { n: 0, of: 0 }, day30: { n: 0, of: 0 } },
		]);
		expect(weeklyReport(rows, "2026-12-07", Date.parse("2026-12-20T00:00:00Z")).cohorts[0]!.day30).toEqual({ n: 1, of: 2 });
		expect(weekOf(Date.parse("2026-12-06T23:59:00Z"))).toBe("2026-11-30");
	});
});
