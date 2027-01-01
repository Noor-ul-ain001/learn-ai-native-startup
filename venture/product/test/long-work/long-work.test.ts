// Step 23: the close as long work in the chat. Raw JSON-RPC in the 2026-07-28 framing, as an app
// sends it, against the stateless server; made-up shops; the Workflow stand-in from step 19.
import { createMcpHandler } from "@modelcontextprotocol/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { decideBySignedLink } from "../../src/approvals-http.ts";
import { memoryEventFeed, deliverToFeed } from "../../src/mcp/events.ts";
import type { LongWork } from "../../src/mcp/long-work.ts";
import { resolveMcpTenant } from "../../src/mcp/caller.ts";
import { buildMcpServer } from "../../src/mcp/server.ts";
import { closeId, runMonthlyClose, startClose, workflowInstanceId, type CloseDeps } from "../../src/process/close-process.ts";
import { CoordinatorCore } from "../../src/process/coordinator.ts";
import { consumeOutboxEvent, relayOutbox } from "../../src/process/outbox.ts";
import { can } from "../../src/roles.ts";
import { CaseFile, memoryCaseStore, type PendingOutboxEvent } from "../../src/ssor/case-file.ts";
import { asAgent } from "../../src/tenant.ts";
import { FakeWorkflowBinding, FakeWorkflowRun, Suspended } from "../support/fake-workflow.ts";
import { BASE, MONTH, twoCompanies, type Person, type TwoCompanies } from "../tenant/support.ts";

afterEach(() => vi.useRealTimers());

const TASKS = { extensions: { "io.modelcontextprotocol/tasks": {} } };
const CAN_OPEN_PAGE = { elicitation: { url: {} } };
type Rpc = { result?: any; error?: { code: number; message: string; data?: any } };

async function setup() {
	const t = await twoCompanies();
	const store = memoryCaseStore();
	const caseFile = new CaseFile(store, () => t.clock.now);
	const workflow = new FakeWorkflowBinding();
	const feed = memoryEventFeed();
	const stateSecret = `${crypto.randomUUID()}${crypto.randomUUID()}`;
	const coordinator = new CoordinatorCore({ dailyBudget: 1_000 });
	const workFor = (tenant: { companyId: string; userId: string }): LongWork => ({
		start: (month) => startClose({ workflow, caseFile, now: () => t.clock.now }, { companyId: tenant.companyId, month, ownerUserId: tenant.userId, source: { kind: "person", userId: tenant.userId, role: "shop_owner" } }),
		records: (month) => caseFile.records(tenant.companyId, closeId(tenant.companyId, month)),
		feed,
	});

	/** One stateless request, as one person, from an app with the given capabilities. */
	async function rpc(who: Person, method: string, params: Record<string, unknown>, capabilities: object = {}): Promise<Rpc> {
		const tenant = await resolveMcpTenant(t.auth, { sub: who.userId });
		const handler = createMcpHandler(() => buildMcpServer(tenant, { door: t.door, now: () => t.clock.now, log: () => undefined, baseUrl: BASE, work: workFor(tenant), stateSecret }));
		const headers: Record<string, string> = { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2026-07-28", "mcp-method": method };
		const name = method.startsWith("tasks/") ? params.taskId : params.name;
		if (typeof name === "string" && (method === "tools/call" || method.startsWith("tasks/"))) headers["mcp-name"] = name;
		const _meta = { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientInfo": { name: "test-app", version: "1" }, "io.modelcontextprotocol/clientCapabilities": capabilities };
		const res = await handler.fetch(new Request(`${BASE}/mcp`, { method: "POST", headers, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: { ...params, _meta } }) }));
		const body = await res.text();
		const line = body.split("\n").findLast((l) => l.startsWith("data:"));
		return JSON.parse(line ? line.slice(5) : body) as Rpc;
	}
	const call = (who: Person, name: string, args: object, capabilities?: object, extra: object = {}) => rpc(who, "tools/call", { name, arguments: args, ...extra }, capabilities);

	const closeDeps: CloseDeps = {
		usage: t.usage,
		door: t.door,
		caseFile,
		coordinator: {
			acquire: async (i) => coordinator.acquire({ ...i, now: t.clock.now }),
			charge: async (i) => coordinator.charge({ ...i, now: t.clock.now }),
			release: async (i) => coordinator.release(i),
		},
		agent: (companyId) => asAgent({ companyId, userId: t.ownerA.userId, sessionId: "workflow", principal: "human" }),
		owner: async () => t.ownerA.userId,
		linkSecret: t.linkSecret,
		mayContinue: async (companyId) => can(await t.adapter.membership({ companyId }, t.ownerA.userId), "start_close"),
		now: () => t.clock.now,
		reviewTimeout: "48 hours",
		daysTimeout: "7 days",
	};
	const run = new FakeWorkflowRun(t.clock);
	/** Runs shop A's Workflow until it waits or ends. */
	async function work() {
		try {
			return { outcome: await runMonthlyClose(run.step(), { companyId: t.companyA, month: MONTH, instanceId: closeId(t.companyA, MONTH) }, closeDeps) };
		} catch (e) {
			if (e instanceof Suspended) return { waiting: e.waitingFor };
			throw e;
		}
	}
	/** The Queue: relay the outbox, then consume each event once. */
	async function deliver() {
		const queue: PendingOutboxEvent[] = [];
		await relayOutbox(store, { send: async (m) => void queue.push(m) }, t.clock.now, 0);
		for (const m of [...queue, ...queue]) await consumeOutboxEvent({ store, now: () => t.clock.now, deliver: async (e) => void (await deliverToFeed(feed, e)) }, m);
		return queue;
	}
	const resolveDays = () => t.adapter.admin.resolveRestOfMonth(t.companyA, MONTH, ["2026-12-01"]);
	/** A person decides on the approval page: their own pass, through the page's route. */
	async function decideOnPage(proposalId: string, decision: "approve" | "reject", who: Person = t.ownerA) {
		const tenant = await resolveMcpTenant(t.auth, { sub: who.userId });
		const pass = await t.door.issuePass(tenant, proposalId);
		const res = await decideBySignedLink(t.door, pass!, { decision, reason: decision === "reject" ? "no" : undefined }, async (i) => {
			if (run.executed.length === 0) return false;
			run.send(`decision-${i.proposalId}`, { decision: i.decision, decisionId: i.decisionId });
			return true;
		});
		expect(res.status).toBe(200);
	}
	const waitingProposal = (waiting: string | undefined) => waiting!.replace("decision-", "");
	return { t, rpc, call, work, deliver, resolveDays, decideOnPage, waitingProposal, workflow, feed, run };
}

const closedInBooks = async (t: TwoCompanies) => (await t.adapter.readPeriod({ companyId: t.companyA }, MONTH)) !== null;

/** Everything approved except the close itself. */
async function readyToClose(s: Awaited<ReturnType<typeof setup>>) {
	await s.resolveDays();
	const { runTool, makeMemo } = await import("../../src/tools/runner.ts");
	const { getTool } = await import("../../src/tools/registry.ts");
	const { scriptedExtractor } = await import("../../src/extraction.ts");
	const drafted = await runTool(getTool("draft_statements"), { month: MONTH }, { tenant: s.t.agentA, door: s.t.door, now: () => s.t.clock.now, memo: makeMemo(), extractor: scriptedExtractor({ lines: [] }), approvals: { send: async () => undefined } });
	if (drafted.kind !== "result") throw new Error("draft");
	for (const st of drafted.output.statements as { statementId: string; version: number }[]) {
		const p = await s.t.door.run(s.t.agentA, "approve_statement", { statementId: st.statementId, version: st.version });
		if (p.status !== "REQUIRE_APPROVAL") throw new Error(p.status);
		await s.decideOnPage(p.proposalId, "approve");
	}
}

describe("the close as a task", () => {
	it("returns a handle at once, backed by one Workflow run with the shop from the sign-in", async () => {
		const s = await setup();
		const { result } = await s.call(s.t.ownerA, "start_close", { month: MONTH }, TASKS);
		const id = workflowInstanceId(s.t.companyA, MONTH);
		expect(result).toMatchObject({ resultType: "task", taskId: id, status: "working" });
		expect([...s.workflow.instances]).toEqual([[id, { companyId: s.t.companyA, month: MONTH, ownerUserId: s.t.ownerA.userId }]]);
		await s.call(s.t.ownerA, "start_close", { month: MONTH }, TASKS);
		expect(s.workflow.instances.size).toBe(1);
	});

	it("gives an app without Tasks an ordinary answer with a job ID, and both report the same status", async () => {
		const s = await setup();
		const { result } = await s.call(s.t.ownerA, "start_close", { month: MONTH });
		expect(result.resultType).toBe("complete");
		expect(result.content[0].text).toContain("get_job_status");
		const jobId = result.structuredContent.jobId as string;
		for (const _ of [1, 2]) {
			const plain = (await s.call(s.t.ownerA, "get_job_status", { jobId })).result.structuredContent;
			const task = (await s.rpc(s.t.ownerA, "tasks/get", { taskId: jobId }, TASKS)).result;
			expect(task.statusMessage).toBe(plain.message);
			expect(task.status).toBe("working");
			await s.work();
		}
		expect((await s.call(s.t.ownerA, "get_job_status", { jobId })).result.structuredContent.state).toBe("waiting_for_days");
	});

	it("runs to the end: days, each statement, then the close, each approved on the page", async () => {
		const s = await setup();
		await s.resolveDays();
		const { result } = await s.call(s.t.ownerA, "start_close", { month: MONTH }, TASKS);
		let step = await s.work();
		let last = "";
		while (step.waiting) {
			last = (await s.call(s.t.ownerA, "get_job_status", { jobId: result.taskId })).result.structuredContent.state;
			await s.decideOnPage(s.waitingProposal(step.waiting), "approve");
			step = await s.work();
		}
		expect(last).toBe("waiting_for_close");
		expect(step.outcome).toMatchObject({ state: "closed" });
		const done = (await s.rpc(s.t.ownerA, "tasks/get", { taskId: result.taskId }, TASKS)).result;
		expect(done).toMatchObject({ status: "completed", result: { structuredContent: { state: "closed", succeeded: true } } });
	});

	it("Tenant isolation: another company's handle does not exist, and a viewer can't start", async () => {
		const s = await setup();
		const { result } = await s.call(s.t.ownerA, "start_close", { month: MONTH }, TASKS);
		for (const method of ["tasks/get", "tasks/cancel", "tasks/update"]) {
			const r = await s.rpc(s.t.ownerB, method, { taskId: result.taskId, inputResponses: {} }, TASKS);
			expect(r.error).toMatchObject({ code: -32602, message: "Unknown task" });
		}
		expect((await s.call(s.t.ownerB, "get_job_status", { jobId: result.taskId })).result.structuredContent.code).toBe("NOT_FOUND");
		expect((await s.call(s.t.viewerA, "start_close", { month: MONTH })).result.structuredContent.code).toBe("PERMISSION_DENIED");
		expect((await s.call(s.t.ownerA, "start_close", { month: "2027-01" })).result.structuredContent.code).toBe("MONTH_NOT_STARTED");
	});

	it("stops before the next step when the person it acts for loses the role mid-run", async () => {
		const s = await setup();
		await s.resolveDays();
		await s.call(s.t.ownerA, "start_close", { month: MONTH });
		const waiting = await s.work();
		await s.decideOnPage(s.waitingProposal(waiting.waiting), "approve");
		await s.t.adapter.admin.addMembership(s.t.companyA, s.t.ownerA.userId, "viewer");
		expect((await s.work()).outcome).toEqual({ state: "not_authorized" });
		const audit = await s.t.adapter.admin.audit(s.t.companyA);
		expect(audit.filter((a) => a.operation === "approve_statement" && a.outcome === "COMMITTED")).toHaveLength(0);
	});

	it("a reviewer demoted after the link was sent can't approve with it", async () => {
		const s = await setup();
		await s.resolveDays();
		await s.call(s.t.ownerA, "start_close", { month: MONTH });
		const { waiting } = await s.work();
		const reviewer = await resolveMcpTenant(s.t.auth, { sub: s.t.reviewerA.userId });
		const pass = (await s.t.door.issuePass(reviewer, s.waitingProposal(waiting)))!;
		await s.t.adapter.admin.addMembership(s.t.companyA, s.t.reviewerA.userId, "viewer");
		const res = await decideBySignedLink(s.t.door, pass, { decision: "approve" });
		expect(res.status).toBe(409);
		expect(await res.json()).toMatchObject({ code: "PERMISSION_DENIED" });
		expect(await s.work()).toEqual({ waiting });
	});
});

describe("events", () => {
	it("tell a company once that its close waits, with no record contents", async () => {
		const s = await setup();
		const names = (await s.rpc(s.t.ownerA, "events/list", {})).result.events;
		expect(names.map((e: any) => [e.name, e.delivery])).toEqual([["close.waiting_for_you", ["poll"]], ["close.ready_to_approve", ["poll"]]]);
		const start = (await s.rpc(s.t.ownerA, "events/poll", { name: "close.waiting_for_you", arguments: {}, cursor: null })).result;
		expect(start.events).toEqual([]);
		await s.call(s.t.ownerA, "start_close", { month: MONTH });
		await s.work();
		await s.deliver();
		const got = (await s.rpc(s.t.ownerA, "events/poll", { name: "close.waiting_for_you", arguments: {}, cursor: start.cursor })).result;
		expect(got.events).toHaveLength(1);
		expect(got.events[0].data).toEqual({ month: MONTH, waitingFor: "days" });
		expect(JSON.stringify(got)).not.toMatch(/Customer|Rs |500|company|link/i);
		const again = (await s.rpc(s.t.ownerA, "events/poll", { name: "close.waiting_for_you", arguments: {}, cursor: got.cursor })).result;
		expect(again.events).toEqual([]);
	});

	it("Tenant isolation: another company's subscriber sees nothing, even with an old cursor", async () => {
		const s = await setup();
		await s.call(s.t.ownerA, "start_close", { month: MONTH });
		await s.work();
		await s.deliver();
		const b = (await s.rpc(s.t.ownerB, "events/poll", { name: "close.waiting_for_you", arguments: {}, cursor: "0" })).result;
		expect(b.events).toEqual([]);
		expect((await s.rpc(s.t.ownerB, "events/poll", { name: "approval_link", arguments: {}, cursor: "0" })).error?.code).toBe(-32602);
	});

	it("carry only allowed fields: anything else in a queue message is dropped or refused", async () => {
		const feed = memoryEventFeed();
		expect(await deliverToFeed(feed, { companyId: "c", eventId: "1", type: "approval_link", payload: { link: "x" }, createdAt: 1 })).toBe(false);
		expect(await deliverToFeed(feed, { companyId: "c", eventId: "2", type: "close.ready_to_approve", payload: { month: MONTH, waitingFor: "close", customer: "Customer 01" }, createdAt: 1 })).toBe(true);
		expect((await feed.read("c", "close.ready_to_approve", 0, 9))[0]!.data).toEqual({ month: MONTH, waitingFor: "close" });
	});
});

describe("closing asks first", () => {
	it("opens the approval page, does nothing until the person approves there, then says so", async () => {
		const s = await setup();
		await readyToClose(s);
		const asked = (await s.call(s.t.ownerA, "close_month", { month: MONTH }, CAN_OPEN_PAGE)).result;
		expect(asked.resultType).toBe("input_required");
		expect(asked.inputRequests.confirm.params).toMatchObject({ mode: "url", url: expect.stringContaining("/approve?p=") });
		const proposalId = new URL(asked.inputRequests.confirm.params.url).searchParams.get("p")!;
		const retry = () => s.call(s.t.ownerA, "close_month", { month: MONTH }, CAN_OPEN_PAGE, { requestState: asked.requestState, inputResponses: { confirm: { action: "accept" } } });
		// The app says "accepted" but nobody approved on the page: still open.
		expect((await retry()).result.structuredContent).toMatchObject({ monthStatus: "open", confirmed: false });
		expect(await closedInBooks(s.t)).toBe(false);
		await s.decideOnPage(proposalId, "approve");
		expect((await retry()).result.structuredContent).toMatchObject({ monthStatus: "closed", confirmed: true });
		expect(await closedInBooks(s.t)).toBe(true);
	});

	it("refuses a sealed state replayed by another person or company, changed, for other arguments, or late", async () => {
		const s = await setup();
		await readyToClose(s);
		const { requestState } = (await s.call(s.t.ownerA, "close_month", { month: MONTH }, CAN_OPEN_PAGE)).result;
		const replay = (who: Person, month: string, state: string) => s.call(who, "close_month", { month }, CAN_OPEN_PAGE, { requestState: state, inputResponses: { confirm: { action: "accept" } } });
		const refused = { code: -32602, message: "Invalid or expired requestState" };
		expect((await replay(s.t.reviewerA, MONTH, requestState)).error).toMatchObject(refused);
		expect((await replay(s.t.ownerB, MONTH, requestState)).error).toMatchObject(refused);
		expect((await replay(s.t.ownerA, MONTH, `${requestState.slice(0, -2)}xx`)).error).toMatchObject(refused);
		expect((await replay(s.t.ownerA, "2026-11", requestState)).result.structuredContent.code).toBe("CONFIRMATION_MISMATCH");
		vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 11 * 60 * 1000 });
		expect((await replay(s.t.ownerA, MONTH, requestState)).error).toMatchObject(refused);
	});

	it("works in two calls for an app that can't open the page", async () => {
		const s = await setup();
		await readyToClose(s);
		const first = (await s.call(s.t.ownerA, "close_month", { month: MONTH })).result;
		expect(first.structuredContent).toMatchObject({ monthStatus: "waiting_for_confirmation", confirmed: false });
		// Calling again without the person changes nothing: the model can't confirm by repeating itself.
		expect((await s.call(s.t.ownerA, "close_month", { month: MONTH })).result.structuredContent.monthStatus).toBe("waiting_for_confirmation");
		await s.decideOnPage(new URL(first.structuredContent.approveAt).searchParams.get("p")!, "approve");
		const again = (await s.call(s.t.ownerA, "close_month", { month: MONTH })).result;
		expect(again.isError ?? false).toBe(false);
		expect(again.structuredContent).toMatchObject({ monthStatus: "closed" });
	});

	it("a rejected close changes nothing and can be asked again, with a new proposal", async () => {
		const s = await setup();
		await readyToClose(s);
		const idIn = (r: Rpc) => new URL(r.result.structuredContent.approveAt).searchParams.get("p")!;
		const ids: string[] = [];
		for (const decision of ["reject", "reject", "approve"] as const) {
			const asked = await s.call(s.t.ownerA, "close_month", { month: MONTH });
			expect(asked.result.structuredContent.monthStatus).toBe("waiting_for_confirmation");
			ids.push(idIn(asked));
			await s.decideOnPage(idIn(asked), decision);
		}
		expect(new Set(ids).size).toBe(3);
		expect((await s.call(s.t.ownerA, "close_month", { month: MONTH })).result.structuredContent.monthStatus).toBe("closed");
	});

	it("says why a month can't close yet, and refuses a viewer", async () => {
		const s = await setup();
		const early = (await s.call(s.t.ownerA, "close_month", { month: MONTH })).result;
		expect(early.structuredContent.code).toBe("DAYS_UNRESOLVED");
		// A model that picked this tool for "start the close" is told which one starts it.
		expect(JSON.stringify(early.content)).toContain("start_close");
		expect((await s.call(s.t.viewerA, "close_month", { month: MONTH })).result.structuredContent.code).toBe("PERMISSION_DENIED");
	});
});
