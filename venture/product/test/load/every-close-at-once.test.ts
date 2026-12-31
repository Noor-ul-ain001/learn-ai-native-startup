// Step 35, the part that needs no deploy: ten times the planned pilot (10 shops, so 100), every close
// started at the same moment, each owner approving through a signed link. The books are in memory and the
// Workflow is the test one, so this measures the work and the limits it meets, not Cloudflare's speed.
import { expect, it, vi } from "vitest";
import { createFakeAdapter } from "../../src/dsor/adapters/fake.ts";
import { Door } from "../../src/dsor/door.ts";
import { closeId, runMonthlyClose, type CloseDeps } from "../../src/process/close-process.ts";
import { CoordinatorCore } from "../../src/process/coordinator.ts";
import { CaseFile, memoryCaseStore } from "../../src/ssor/case-file.ts";
import { asAgent, type TenantContext } from "../../src/tenant.ts";
import { FakeWorkflowRun, Suspended } from "../support/fake-workflow.ts";

const MONTH = "2026-11";
/** Cloudflare Workflows, free plan (read 2026-12-31): steps in one run. A paid plan has 10,000. */
const FREE_STEPS = 1024;
const DAILY_BUDGET = 50_000; // coordinator-object.ts

async function closeAll(shops: number, customers: number) {
	const clock = { now: Date.parse("2026-12-01T01:00:00Z") };
	const adapter = createFakeAdapter();
	const linkSecret = crypto.randomUUID() + crypto.randomUUID();
	const door = new Door({ adapters: { fake: adapter }, settings: { adapterFor: async () => "fake" }, now: () => clock.now, linkSecret });
	const coordinator = new CoordinatorCore({ dailyBudget: DAILY_BUDGET });
	const store = memoryCaseStore();
	const human = (n: number): TenantContext => ({ companyId: `company-load-${n}`, userId: `user-load-${n}`, sessionId: "load", principal: "human" });
	const all = Array.from({ length: shops }, (_, n) => human(n));
	for (const owner of all) {
		await adapter.admin.addMembership(owner.companyId, owner.userId, "shop_owner");
		// The label carries the shop's own ID, so a line that reaches another shop can be seen.
		const entries = Array.from({ length: customers }, (_, i) => ({ account: `C${i + 1}`, label: `Customer ${i + 1} of ${owner.companyId}`, amount: { amount: "100", currency: "PKR" }, direction: "credit", sourceLine: i + 1 }));
		const asked = await door.run(asAgent(owner), "post_confirmed_day", { day: `${MONTH}-03`, entries });
		if (asked.status !== "REQUIRE_APPROVAL") throw new Error(`seed: ${asked.status}`);
		await door.decide(owner, { proposalId: asked.proposalId, payloadHash: asked.payloadHash, decision: "approve" });
		await door.execute(asAgent(owner), asked.proposalId);
		await adapter.admin.resolveRestOfMonth(owner.companyId, MONTH, [`${MONTH}-03`]);
	}
	const quiet = vi.spyOn(console, "log").mockImplementation(() => undefined);
	const started = performance.now();
	const runs = await Promise.all(all.map(async (owner) => {
		const run = new FakeWorkflowRun(clock);
		const lock = (i: { companyId: string; period: string; holder: string }) => ({ ...i, now: clock.now });
		const deps: CloseDeps = { door, caseFile: new CaseFile(store, () => clock.now), coordinator: { acquire: async (i) => coordinator.acquire(lock(i)), charge: async (i) => coordinator.charge({ ...i, now: clock.now }), release: async (i) => coordinator.release(i) }, agent: () => asAgent(owner), owner: async () => owner.userId, linkSecret, now: () => clock.now, reviewTimeout: "48 hours", daysTimeout: "7 days" };
		let waits = 0;
		for (;;) {
			try {
				const outcome = await runMonthlyClose(run.step(), { companyId: owner.companyId, month: MONTH, instanceId: closeId(owner.companyId, MONTH) }, deps);
				return { owner, outcome, steps: run.executed.length + waits };
			} catch (error) {
				if (!(error instanceof Suspended)) throw error;
				waits++;
				const proposalId = error.waitingFor.replace("decision-", "");
				const link = await door.issueLink(asAgent(owner), proposalId);
				const decided = await door.decideByLink(link!, { decision: "approve" });
				run.send(error.waitingFor, { decision: "approve", decisionId: decided.decisionId });
			}
		}
	}));
	quiet.mockRestore();
	return { door, runs, coordinator, ms: Math.round(performance.now() - started) };
}

it("100 shops with 20 customers each all close, inside the day's budget, and no shop sees another's line", async () => {
	const { door, runs, coordinator, ms } = await closeAll(100, 20);
	expect(runs.map((r) => r.outcome.state).filter((s) => s !== "closed")).toEqual([]);
	expect(coordinator.state.locks).toEqual({});
	expect(coordinator.state.budget.used).toBeLessThan(DAILY_BUDGET);
	for (const { owner } of runs) {
		const listed = await door.run(asAgent(owner), "list_statements", { month: MONTH });
		const text = JSON.stringify(listed);
		expect(text).toContain(`"Customer 1 of ${owner.companyId}"`);
		expect([...text.matchAll(/of (company-load-\d+)"/g)].every((m) => m[1] === owner.companyId)).toBe(true);
	}
	console.log(`100 shops x 20 customers: ${runs[0]!.steps} steps each, ${coordinator.state.budget.used} of ${DAILY_BUDGET} units, ${ms} ms`);
}, 240_000);

it("what breaks first: a shop with too many customers for one Workflow run", async () => {
	const [few, more] = [await closeAll(1, 10), await closeAll(1, 20)];
	const each = (more.runs[0]!.steps - few.runs[0]!.steps) / 10;
	const fixed = few.runs[0]!.steps - 10 * each;
	const largest = Math.floor((FREE_STEPS - fixed) / each);
	const units = (more.coordinator.state.budget.used - few.coordinator.state.budget.used) / 10;
	console.log(`${each} steps for each customer and ${fixed} for the close: ${largest} customers fit the free plan. ${units} budget units for each customer.`);
	expect(largest).toBeGreaterThanOrEqual(200);
}, 120_000);
