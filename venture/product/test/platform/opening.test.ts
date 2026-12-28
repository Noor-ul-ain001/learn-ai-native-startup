// Step 26: what customers already owed when the shop started, and what they owe when the next month
// starts. Made-up shops and customers.
import { describe, expect, it } from "vitest";
import { decideBySignedLink } from "../../src/approvals-http.ts";
import { handleApiV1 } from "../../src/api/v1.ts";
import { parseOpeningCsv } from "../../src/opening-balances.ts";
import { getTool } from "../../src/tools/registry.ts";
import { makeMemo, runTool } from "../../src/tools/runner.ts";
import { scriptedExtractor } from "../../src/extraction.ts";
import { MONTH, twoCompanies, type Person, type TwoCompanies } from "../tenant/support.ts";

const send = (t: TwoCompanies, as: Person, body: unknown) => handleApiV1(t.request("/api/v1/opening-balances", { method: "POST", as, body: JSON.stringify(body) }), { auth: t.auth, door: t.door, now: () => t.clock.now });
const LIST = "label,amount\nCustomer 01,3200\nCustomer 17,900\n";

async function approve(t: TwoCompanies, proposalId: string) {
	const owner = { companyId: t.companyA, userId: t.ownerA.userId, sessionId: "s", principal: "human" as const };
	const res = await decideBySignedLink(t.door, (await t.door.issuePass(owner, proposalId))!, { decision: "approve" });
	expect(res.status).toBe(200);
}
async function tool(t: TwoCompanies, name: string, input: unknown) {
	const run = await runTool(getTool(name), input, { tenant: t.agentA, door: t.door, now: () => t.clock.now, memo: makeMemo(), extractor: scriptedExtractor({ lines: [] }), approvals: { send: async () => undefined } });
	if (run.kind !== "result") throw new Error("parked");
	return run.output as Record<string, any>;
}
async function closeMonth(t: TwoCompanies, month: string, resolved: string[]) {
	await t.adapter.admin.resolveRestOfMonth(t.companyA, month, resolved);
	const { statements } = await tool(t, "draft_statements", { month });
	for (const s of statements) {
		const asked = await t.door.run(t.agentA, "approve_statement", { statementId: s.statementId, version: s.version });
		if (asked.status !== "REQUIRE_APPROVAL") throw new Error(JSON.stringify(asked));
		await approve(t, asked.proposalId);
	}
	const closed = await tool(t, "close_month", { month });
	return { statements, closed };
}

describe("bringing in existing udhaar", () => {
	it.each([
		["no heading", "Customer 01,500", /first line/],
		["a comma inside the amount", "label,amount\nCustomer 01,1,250", /1250, not 1,250/],
		["a decimal", "label,amount\nCustomer 01,12.50", /whole rupees/],
		["a formula", "label,amount\nCustomer 01,=1+1", /whole rupees/],
		["the same customer twice", "label,amount\nCustomer 01,500\nCustomer 01,700", /twice/],
		["no label", "label,amount\n,500", /label/],
		["nothing", "label,amount\n", /empty/],
	])("refuses the whole list for %s", async (_name, csv, problem) => {
		const t = await twoCompanies();
		const res = await send(t, t.ownerA, { month: MONTH, csv: `${csv}` });
		expect(res.status).toBe(422);
		expect(JSON.stringify(await res.json())).toMatch(problem);
		expect(await t.adapter.openingFor({ companyId: t.companyA }, MONTH)).toEqual({ state: "known", balances: [] });
	});

	it("names every wrong line at once", () => {
		expect(parseOpeningCsv("label,amount\nA,1\nB,x\n,3\n")).toMatchObject({ ok: false, problems: [{ line: 3 }, { line: 4 }] });
	});

	it("records nothing until the owner approves, goes to the signed-in shop only, and only once", async () => {
		const t = await twoCompanies();
		expect((await send(t, t.reviewerA, { month: MONTH, csv: LIST })).status).toBe(403);
		const res = await send(t, t.ownerA, { month: MONTH, csv: LIST, companyId: t.companyB });
		expect(res.status).toBe(202);
		const { approveAt } = (await res.json()) as { approveAt: string };
		const A = { companyId: t.companyA };
		expect(await t.adapter.openingFor(A, MONTH)).toEqual({ state: "known", balances: [] });
		await approve(t, new URL(approveAt).searchParams.get("p")!);
		expect(await t.adapter.openingFor(A, MONTH)).toMatchObject({ balances: [{ label: "Customer 01", amount: "3200" }, { label: "Customer 17", amount: "900" }] });
		expect(await t.adapter.openingFor({ companyId: t.companyB }, MONTH)).toEqual({ state: "known", balances: [] });
		const again = await send(t, t.ownerA, { month: MONTH, csv: "label,amount\nCustomer 20,5\n" });
		expect(await again.json()).toMatchObject({ code: "OPENING_ALREADY_SET" });
	});
});

describe("the balance carries over", () => {
	it("two months: brought in, then closed, then carried, with a customer who bought nothing", async () => {
		const t = await twoCompanies();
		const { approveAt } = (await (await send(t, t.ownerA, { month: MONTH, csv: LIST })).json()) as { approveAt: string };
		await approve(t, new URL(approveAt).searchParams.get("p")!);

		// Customer 01 took 500 on the 1st (the made-up shop's seed); Customer 17 took nothing.
		const december = await closeMonth(t, MONTH, ["2026-12-01"]);
		expect(december.statements.map((s: any) => [s.label, s.opening, s.credits, s.closing])).toEqual([["Customer 01", "3200", "500", "3700"], ["Customer 17", "900", "0", "900"]]);
		expect(december.closed.monthStatus).toBe("closed");

		t.clock.now = Date.parse("2027-02-01T10:00:00Z");
		expect(await tool(t, "ask_books", { month: "2027-01", query: { kind: "customer_balance", account: "C01" } })).toMatchObject({ balance: { amount: "3700" } });
		const january = await closeMonth(t, "2027-01", []);
		expect(january.statements.map((s: any) => [s.label, s.opening, s.closing])).toEqual([["Customer 01", "3700", "3700"], ["Customer 17", "900", "900"]]);
	});

	it("gives no balance and drafts nothing while an earlier month is open", async () => {
		const t = await twoCompanies();
		await t.adapter.admin.resolveRestOfMonth(t.companyA, "2027-01", []);
		for (const [name, input] of [["draft_statements", { month: "2027-01" }], ["ask_books", { month: "2027-01", query: { kind: "month_totals" } }]] as const) {
			expect(await tool(t, name, input)).toMatchObject({ code: "EARLIER_MONTH_OPEN", month: MONTH });
		}
	});
});
