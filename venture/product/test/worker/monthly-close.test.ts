// Step 19 in the Workers runtime, with the real Workflow binding (miniflare's local Workflows), the
// coordinator Durable Object and the HTTP routes. Hermetic: no database (in-memory books and case
// file), no model, made-up shop only.
import { env, introspectWorkflowInstance, SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { closeId, startClose, workflowInstanceId } from "../../src/process/close-process.ts";
import { COORDINATOR_NAME } from "../../src/process/coordinator-object.ts";
import { CaseFile, memoryCaseStore } from "../../src/ssor/case-file.ts";
import { signWebEvent } from "../../src/process/web-events.ts";

const SHOP = "company-test-shop";
const MONTH = "2026-11";

describe("the MonthlyClose Workflow (real binding)", () => {
	it("a second start with the same ID finds the first instance and records the start once", async () => {
		const id = workflowInstanceId(SHOP, MONTH);
		await using instance = await introspectWorkflowInstance(env.MONTHLY_CLOSE, id);
		// Hold the run at its first step: this test is about starting, not running.
		await instance.modify(async (m) => {
			await m.disableSleeps();
			await m.mockStepError({ name: "open the matter" }, new Error("held by the test"), 100);
		});
		const caseFile = new CaseFile(memoryCaseStore(), () => Date.now());
		const deps = { workflow: env.MONTHLY_CLOSE as never, caseFile, now: () => Date.now() };
		const first = await startClose(deps, { companyId: SHOP, month: MONTH, ownerUserId: "user-test-owner", source: { kind: "system", system: "cron" } });
		const second = await startClose(deps, { companyId: SHOP, month: MONTH, ownerUserId: "user-test-owner", source: { kind: "person", userId: "user-test-owner", role: "shop_owner" } });
		expect(first).toEqual({ id: closeId(SHOP, MONTH), created: true });
		expect(second).toEqual({ id: closeId(SHOP, MONTH), created: false });
		const starts = (await caseFile.records(SHOP, closeId(SHOP, MONTH))).filter((r) => r.data?.event === "close_started");
		expect(starts).toHaveLength(1);
	});

	it("a Workflow instance named for one shop refuses params for another", async () => {
		const id = workflowInstanceId("company-shop-a", MONTH);
		await using instance = await introspectWorkflowInstance(env.MONTHLY_CLOSE, id);
		await env.MONTHLY_CLOSE.create({ id, params: { companyId: "company-shop-b", month: MONTH, ownerUserId: "user-b" } });
		await expect(instance.waitForStatus("complete")).resolves.not.toThrow();
		expect(await instance.getOutput()).toEqual({ state: "wrong_company" });
	});

	it("the stop switch pauses the real Workflow, and it goes on by itself afterwards", async () => {
		const id = workflowInstanceId("company-shop-paused", MONTH);
		await using instance = await introspectWorkflowInstance(env.MONTHLY_CLOSE, id);
		await instance.modify(async (m) => {
			await m.disableSleeps();
			// On at the first look, off at the second.
			await m.mockStepResult({ name: "take the lock" }, { ok: false, reason: "stopped" });
		});
		await env.MONTHLY_CLOSE.create({ id, params: { companyId: "company-shop-paused", month: MONTH, ownerUserId: "user-paused" } });
		expect(await instance.waitForStepResult({ name: "take the lock (check 2)" })).toEqual({ ok: true });
		expect(await instance.waitForStepResult({ name: "claim: resumed at take the lock" })).toBe(true);
		await expect(instance.waitForStatus("complete")).resolves.not.toThrow();
		// This runtime has no such member, so the next check ends it: a pause skips no check.
		expect(await instance.getOutput()).toEqual({ state: "not_authorized" });
	});
});

describe("the coordinator Durable Object", () => {
	it("holds one lock per shop and month, and its stop switch refuses new work", async () => {
		const ns = env.Coordinator as unknown as DurableObjectNamespace<import("../../src/process/coordinator-object.ts").Coordinator>;
		const stub = ns.get(ns.idFromName(`${COORDINATOR_NAME}:test`));
		expect(await stub.acquire({ companyId: SHOP, period: MONTH, holder: closeId(SHOP, MONTH) })).toEqual({ ok: true });
		expect(await stub.acquire({ companyId: SHOP, period: MONTH, holder: `${closeId(SHOP, MONTH)}:other` })).toMatchObject({ ok: false, reason: "locked" });
		await stub.stop("founder");
		expect(await stub.charge({ units: 1 })).toMatchObject({ ok: false, reason: "stopped" });
		await stub.start("founder");
		expect(await stub.charge({ units: 1 })).toEqual({ ok: true });
		// The founder's press is kept in storage, in the order it was made.
		expect(await stub.press("stop", "founder", 2)).toBe(true);
		expect(await stub.press("start", "founder", 1)).toBe(false);
		expect(await stub.status()).toMatchObject({ stopped: true, switchedAt: 2 });
	});

	it("the founder's switch has no address while OPERATOR_SECRET isn't set", async () => {
		expect((await SELF.fetch("https://worker.test/operator/closes/stop", { method: "POST" })).status).toBe(404);
	});
});

describe("the payments web event route", () => {
	const body = JSON.stringify({ eventId: "evt-w-1", type: "payment.received", amount: "300", currency: "PKR", reference: "Customer 03", occurredAt: "2026-11-20T10:00:00Z" });

	it("refuses an unsigned or wrongly signed event before reading it", async () => {
		const unsigned = await SELF.fetch(`https://worker.test/webhooks/payments/${SHOP}`, { method: "POST", body });
		expect(unsigned.status).toBe(401);
		const forged = await SELF.fetch(`https://worker.test/webhooks/payments/${SHOP}`, { method: "POST", body, headers: { "x-ledger-signature": `t=${Date.now()},v1=${"0".repeat(64)}` } });
		expect(forged.status).toBe(401);
		// Signed for another shop with a made-up root secret: refused too.
		const other = await signWebEvent("not-the-worker-secret-not-the-worker-secret", SHOP, body, Date.now());
		expect((await SELF.fetch(`https://worker.test/webhooks/payments/${SHOP}`, { method: "POST", body, headers: { "x-ledger-signature": other } })).status).toBe(401);
	});

	it("an approval link for a close that is not real is refused", async () => {
		const res = await SELF.fetch("https://worker.test/approvals", { method: "POST", body: JSON.stringify({ link: `v1.${SHOP}.p-1.close-${MONTH}.0.bad`, decision: "approve" }) });
		expect(res.status).toBeGreaterThanOrEqual(400);
	});
});
