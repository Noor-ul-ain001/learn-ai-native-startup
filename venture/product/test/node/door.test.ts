// The governed door (DSoR v1.4.0, specs/dsor/03-execution.md). Each test is named after the
// requirement it checks. This checks the slice's door against those requirements; it is not a
// claim of full DSoR conformance (no delegations, masking, outbox or decision bundles yet).
import { beforeEach, describe, expect, it } from "vitest";
import { OutcomeUnknownError } from "../../src/dsor/adapter.ts";
import { DAY_1, confirmedEntries } from "../support/fixtures.ts";
import { HOUR, OWNER_A, SHOP_A, makeApp, type TestApp } from "../support/app.ts";

let app: TestApp;
beforeEach(async () => {
	app = await makeApp("fake");
});

const auditOf = (companyId = SHOP_A) => app.adapter.admin.audit(companyId);

describe("DSoR pipeline order and evidence", () => {
	it("DSOR-EXE-01a: a command passes identity, tenant, authority, permission, idempotency, state, controls, decision, intent, execute, finalize in order", async () => {
		const result = await app.door.run(app.ownerA, "store_page_photo", { day: DAY_1, sha256: "a".repeat(64), contentType: "image/jpeg", bytes: "AAAA" });
		expect(result.status).toBe("COMMITTED");
		expect(result.trace).toEqual([
			"authenticate",
			"resolve_tenant",
			"authority",
			"authorize",
			"validate",
			"idempotency_claim",
			"read_state",
			"controls",
			"record_decision",
			"write_intent",
			"execute",
			"finalize",
		]);
	});

	it("DSOR-EXE-02: the decision is recorded before the answer, a refusal included", async () => {
		const refused = await app.door.run(app.helperA, "store_page_photo", { day: DAY_1, sha256: "b".repeat(64), contentType: "image/jpeg", bytes: "AAAA" });
		expect(refused.status).toBe("DENIED");
		const audit = await auditOf();
		const decision = audit.find((row) => row.kind === "decision" && row.decisionId === refused.decisionId);
		expect(decision).toMatchObject({ outcome: "DENY", code: "PERMISSION_DENIED", operation: "store_page_photo" });
	});

	it("DSOR-EXE-03a: an intent record is written before the side effect", async () => {
		const result = await app.door.run(app.ownerA, "store_page_photo", { day: DAY_1, sha256: "c".repeat(64), contentType: "image/jpeg", bytes: "AAAA" });
		const audit = await auditOf();
		const kinds = audit.filter((row) => row.idempotencyKey === result.idempotencyKey).map((row) => row.kind);
		expect(kinds).toEqual(["decision", "intent", "outcome"]);
		const intent = audit.find((row) => row.kind === "intent" && row.idempotencyKey === result.idempotencyKey);
		expect(intent?.payloadHash).toMatch(/^[0-9a-f]{64}$/);
		expect(intent?.adapter).toBe("fake");
	});

	it("DSOR-EXE-04b: an intent with no final outcome is treated as OUTCOME_UNKNOWN", async () => {
		app.adapter.admin.failNext("store_page_photo", new OutcomeUnknownError("connection lost after write"));
		const first = await app.door.run(app.ownerA, "store_page_photo", { day: DAY_1, sha256: "d".repeat(64), contentType: "image/jpeg", bytes: "AAAA" });
		expect(first.status).toBe("OUTCOME_UNKNOWN");
	});

	it("DSOR-AUD-01 and the slice rule: the app cannot update or delete the audit records", async () => {
		await app.door.run(app.ownerA, "store_page_photo", { day: DAY_1, sha256: "e".repeat(64), contentType: "image/jpeg", bytes: "AAAA" });
		await expect(app.adapter.admin.tryRewriteAudit(SHOP_A)).rejects.toThrow(/append-only|permission denied/i);
	});

	it("decisions name the KSoR rule documents and versions they relied on", async () => {
		const result = await app.door.run(app.ownerA, "store_page_photo", { day: DAY_1, sha256: "f".repeat(64), contentType: "image/jpeg", bytes: "AAAA" });
		const decision = (await auditOf()).find((row) => row.decisionId === result.decisionId);
		expect(decision?.rules.length).toBeGreaterThan(0);
		for (const citation of decision?.rules ?? []) expect(citation).toMatch(/^rules\/\d{2}-.+\.md@[0-9a-f]{12}$/);
	});
});

describe("DSoR authority and permission", () => {
	it("DSOR-EXE-01b: a role is re-checked in the database on every command, not trusted from the token", async () => {
		await app.adapter.admin.setRole(SHOP_A, OWNER_A, "viewer");
		// Step 20: a viewer may read, so the demoted owner is refused a write instead.
		const result = await app.door.run(app.ownerA, "store_page_photo", { day: DAY_1, sha256: "c".repeat(64), contentType: "image/jpeg", bytes: "AAAA" });
		expect(result).toMatchObject({ status: "DENIED", code: "PERMISSION_DENIED" });
	});

	it("permission is denied by default: an unknown operation is refused and recorded", async () => {
		const result = await app.door.run(app.ownerA, "delete_everything" as never, {});
		expect(result).toMatchObject({ status: "DENIED", code: "UNKNOWN_OPERATION" });
		expect((await auditOf()).some((row) => row.decisionId === result.decisionId)).toBe(true);
	});

	it("DSOR-ERR-01b: a refusal does not reveal whether another shop's record exists", async () => {
		const other = await app.door.run(app.ownerB, "read_day", { day: DAY_1 });
		const missing = await app.door.run(app.ownerB, "read_day", { day: "2026-12-29" });
		expect(other.status).toBe(missing.status);
		expect(JSON.stringify(other.status === "COMMITTED" ? other.result : other)).not.toContain(SHOP_A);
	});
});

describe("DSoR idempotency", () => {
	it("DSOR-IDM-01c: the same key and payload returns the recorded result without running again", async () => {
		const input = { day: DAY_1, sha256: "1".repeat(64), contentType: "image/jpeg", bytes: "AAAA" } as const;
		const first = await app.door.run(app.ownerA, "store_page_photo", input, { idempotencyKey: "photo-1" });
		const again = await app.door.run(app.ownerA, "store_page_photo", input, { idempotencyKey: "photo-1" });
		expect(again.status).toBe("COMMITTED");
		expect(again.replayed).toBe(true);
		expect(again.status === "COMMITTED" && first.status === "COMMITTED" && again.result).toEqual(first.status === "COMMITTED" && first.result);
		expect(app.adapter.admin.calls("store_page_photo")).toBe(1);
	});

	it("DSOR-IDM-01d: the same key with a different payload is refused with IDEMPOTENCY_CONFLICT", async () => {
		await app.door.run(app.ownerA, "store_page_photo", { day: DAY_1, sha256: "2".repeat(64), contentType: "image/jpeg", bytes: "AAAA" }, { idempotencyKey: "photo-2" });
		const other = await app.door.run(app.ownerA, "store_page_photo", { day: DAY_1, sha256: "3".repeat(64), contentType: "image/jpeg", bytes: "AAAA" }, { idempotencyKey: "photo-2" });
		expect(other).toMatchObject({ status: "DENIED", code: "IDEMPOTENCY_CONFLICT" });
	});

	it("DSOR-IDM-04: an approved proposal executes at most once; the proposal id is its key", async () => {
		const proposed = await app.door.run(app.agentA, "post_confirmed_day", { day: DAY_1, entries: confirmedEntries() });
		expect(proposed.status).toBe("REQUIRE_APPROVAL");
		const proposalId = proposed.status === "REQUIRE_APPROVAL" ? proposed.proposalId : "";
		await app.door.decide(app.ownerA, { proposalId, payloadHash: proposed.payloadHash, decision: "approve" });
		const first = await app.door.execute(app.agentA, proposalId);
		const second = await app.door.execute(app.agentA, proposalId);
		expect(first.status).toBe("COMMITTED");
		expect(second).toMatchObject({ status: "COMMITTED", replayed: true });
		expect(app.adapter.admin.calls("post_confirmed_day")).toBe(1);
		expect(await app.adapter.admin.entryCount(SHOP_A)).toBe(confirmedEntries().length);
	});
});

describe("DSoR approvals", () => {
	it("DSOR-APR-05a / 05b: an agent cannot approve; relayed input is not approval", async () => {
		const proposed = await app.door.run(app.agentA, "post_confirmed_day", { day: DAY_1, entries: confirmedEntries() });
		const proposalId = proposed.status === "REQUIRE_APPROVAL" ? proposed.proposalId : "";
		const byAgent = await app.door.decide(app.agentA, { proposalId, payloadHash: proposed.payloadHash, decision: "approve" });
		expect(byAgent).toMatchObject({ status: "DENIED", code: "AGENT_CANNOT_APPROVE" });
		const run = await app.door.execute(app.agentA, proposalId);
		expect(run).toMatchObject({ status: "DENIED", code: "APPROVAL_REQUIRED" });
		expect(await app.adapter.admin.entryCount(SHOP_A)).toBe(0);
	});

	it("DSOR-APR-09: approval with a payload hash that is not the stored one is refused", async () => {
		const proposed = await app.door.run(app.agentA, "post_confirmed_day", { day: DAY_1, entries: confirmedEntries() });
		const proposalId = proposed.status === "REQUIRE_APPROVAL" ? proposed.proposalId : "";
		const wrong = await app.door.decide(app.ownerA, { proposalId, payloadHash: "0".repeat(64), decision: "approve" });
		expect(wrong).toMatchObject({ status: "DENIED", code: "APPROVAL_MISMATCH" });
	});

	it("DSOR-APR-01c: a rejected proposal stays rejected and changes nothing", async () => {
		const proposed = await app.door.run(app.agentA, "post_confirmed_day", { day: DAY_1, entries: confirmedEntries() });
		const proposalId = proposed.status === "REQUIRE_APPROVAL" ? proposed.proposalId : "";
		await app.door.decide(app.ownerA, { proposalId, payloadHash: proposed.payloadHash, decision: "reject", reason: "Customer 02's amount is wrong" });
		expect(await app.door.execute(app.agentA, proposalId)).toMatchObject({ status: "DENIED", code: "PROPOSAL_REJECTED" });
		expect(await app.door.decide(app.ownerA, { proposalId, payloadHash: proposed.payloadHash, decision: "approve" })).toMatchObject({ status: "DENIED", code: "PROPOSAL_TERMINAL" });
		expect(await app.adapter.admin.entryCount(SHOP_A)).toBe(0);
	});

	it("DSOR-APR-04a: an approval past its expiry is refused and the expiry is recorded", async () => {
		const proposed = await app.door.run(app.agentA, "post_confirmed_day", { day: DAY_1, entries: confirmedEntries() });
		const proposalId = proposed.status === "REQUIRE_APPROVAL" ? proposed.proposalId : "";
		app.clock.now += 49 * HOUR;
		const late = await app.door.decide(app.ownerA, { proposalId, payloadHash: proposed.payloadHash, decision: "approve" });
		expect(late).toMatchObject({ status: "DENIED", code: "PROPOSAL_EXPIRED" });
		expect((await auditOf()).some((row) => row.kind === "approval" && row.outcome === "EXPIRED" && row.proposalId === proposalId)).toBe(true);
	});

	it("DSOR-EXC-01: a second proposal for the same day while one is in flight is refused with CONFLICT", async () => {
		const first = await app.door.run(app.agentA, "post_confirmed_day", { day: DAY_1, entries: confirmedEntries() });
		const second = await app.door.run(app.agentA, "post_confirmed_day", { day: DAY_1, entries: confirmedEntries().slice(0, 1) });
		expect(second).toMatchObject({ status: "DENIED", code: "CONFLICT" });
		expect(second.status === "DENIED" && second.detail).toContain(first.status === "REQUIRE_APPROVAL" ? first.proposalId : "?");
	});
});

describe("DSoR unknown outcomes", () => {
	async function unknownPosting() {
		const proposed = await app.door.run(app.agentA, "post_confirmed_day", { day: DAY_1, entries: confirmedEntries() });
		const proposalId = proposed.status === "REQUIRE_APPROVAL" ? proposed.proposalId : "";
		await app.door.decide(app.ownerA, { proposalId, payloadHash: proposed.payloadHash, decision: "approve" });
		app.adapter.admin.failNext("post_confirmed_day", new OutcomeUnknownError("timeout after commit was sent"));
		return { proposalId, result: await app.door.execute(app.agentA, proposalId) };
	}

	it("DSOR-UNK-01b: an unknown outcome is reported as OUTCOME_UNKNOWN, never as success or failure", async () => {
		const { result } = await unknownPosting();
		expect(result.status).toBe("OUTCOME_UNKNOWN");
	});

	it("DSOR-UNK-02: a replay while OUTCOME_UNKNOWN returns the status without running again", async () => {
		const { proposalId } = await unknownPosting();
		const calls = app.adapter.admin.calls("post_confirmed_day");
		expect((await app.door.execute(app.agentA, proposalId)).status).toBe("OUTCOME_UNKNOWN");
		expect(app.adapter.admin.calls("post_confirmed_day")).toBe(calls);
	});

	it("DSOR-UNK-04d: the agent cannot settle an unknown outcome; a person reconciles it by key with evidence", async () => {
		const { proposalId } = await unknownPosting();
		expect(await app.door.reconcile(app.agentA, { proposalId, outcome: "COMMITTED", evidence: "looked" })).toMatchObject({ status: "DENIED", code: "AGENT_CANNOT_RECONCILE" });
		const settled = await app.door.reconcile(app.ownerA, { proposalId, outcome: "FAILED", evidence: "No entries for day 1 in the books (checked by key)" });
		expect(settled.status).toBe("COMMITTED");
		expect((await auditOf()).some((row) => row.kind === "outcome" && row.proposalId === proposalId && row.outcome === "FAILED" && row.principal === "human")).toBe(true);
		void OWNER_A;
	});
});
