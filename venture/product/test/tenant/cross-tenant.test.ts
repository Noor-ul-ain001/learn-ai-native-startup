// Step 20's customer door, written before the code: the company comes from the Better Auth session,
// re-checked in the database on every request; roles are checked in code; nothing a caller sends can
// name another company. Two made-up companies (book lessons 18.9, 18.10, 35.5).
import { describe, expect, it } from "vitest";
import { handleApiV1 } from "../../src/api/v1.ts";
import { can, ROLE_TABLE } from "../../src/roles.ts";
import { resolveTenant } from "../../src/tenant-module.ts";
import { getTool } from "../../src/tools/registry.ts";
import { makeMemo, runTool } from "../../src/tools/runner.ts";
import { scriptedExtractor } from "../../src/extraction.ts";
import { MONTH, pendingProposalA, twoCompanies, type TwoCompanies } from "./support.ts";

const api = (t: TwoCompanies, req: Request) => handleApiV1(req, { auth: t.auth, door: t.door, now: () => t.clock.now });
const labelsOf = (body: { result?: { entries?: { label: string }[] } }) => (body.result?.entries ?? []).map((e) => e.label);

describe("the tenant module", () => {
	it("resolves user, company and role from the session, and refuses a caller who is not signed in", async () => {
		const t = await twoCompanies();
		const tenant = await resolveTenant(t.request("/api/v1/me", { as: t.reviewerA }), t.auth);
		expect(tenant).toMatchObject({ companyId: t.companyA, userId: t.reviewerA.userId, role: "reviewer", principal: "human" });
		await expect(resolveTenant(t.request("/api/v1/me"), t.auth)).rejects.toThrow();
	});

	it("ignores a company named in a header or the body: the company is the session's", async () => {
		const t = await twoCompanies();
		const req = t.request(`/api/v1/months/${MONTH}`, { as: t.ownerA, headers: { "x-company-id": t.companyB, "x-ledger-company": t.companyB } });
		const res = await api(t, req);
		expect(res.status).toBe(200);
		const labels = labelsOf(await res.json());
		expect(labels).toContain("Customer 01");
		expect(labels).not.toContain("Customer 91");
	});
});

describe("cross-tenant: a member of company A can't reach company B", () => {
	it("can't list or read B's month through any route", async () => {
		const t = await twoCompanies();
		for (const path of [`/api/v1/months/${MONTH}`, `/api/v1/months/${MONTH}/statements`, `/api/v1/months/${MONTH}?companyId=${t.companyB}`]) {
			const res = await api(t, t.request(path, { as: t.ownerA }));
			const text = await res.text();
			expect(text).not.toContain("Customer 91");
			expect(text).not.toContain(t.companyB);
		}
	});

	it("can't approve B's proposal: an approval link works only for its named reviewer, signed in to its company", async () => {
		const t = await twoCompanies();
		const { link, proposalId } = await pendingProposalA(t);
		// Owner B, signed in to B, holding A's link: refused.
		const asB = await api(t, t.request("/api/v1/approvals", { as: t.ownerB, method: "POST", body: JSON.stringify({ link, decision: "approve", companyId: t.companyA }) }));
		expect(asB.status).toBe(403);
		// The link with no sign-in at all: refused.
		const anon = await api(t, t.request("/api/v1/approvals", { method: "POST", body: JSON.stringify({ link, decision: "approve" }) }));
		expect(anon.status).toBe(401);
		expect((await t.adapter.getProposal({ companyId: t.companyA }, proposalId))?.status).toBe("pending");
		// The named reviewer, signed in to A: approved.
		const ok = await api(t, t.request("/api/v1/approvals", { as: t.ownerA, method: "POST", body: JSON.stringify({ link, decision: "approve" }) }));
		expect(ok.status).toBe(200);
	});

	it("a viewer can't approve, through the API or the door", async () => {
		const t = await twoCompanies();
		const { link, proposalId } = await pendingProposalA(t);
		const res = await api(t, t.request("/api/v1/approvals", { as: t.viewerA, method: "POST", body: JSON.stringify({ link, decision: "approve" }) }));
		expect(res.status).toBe(403);
		const proposal = await t.adapter.getProposal({ companyId: t.companyA }, proposalId);
		const viewer = await resolveTenant(t.request("/api/v1/me", { as: t.viewerA }), t.auth);
		const decided = await t.door.decide(viewer, { proposalId, payloadHash: proposal!.payloadHash, decision: "approve" });
		expect(decided.status).not.toBe("COMMITTED");
		expect(can("viewer", "approve")).toBe(false);
		expect(can("reviewer", "approve")).toBe(true);
	});

	it("a removed member is refused on the next request", async () => {
		const t = await twoCompanies();
		expect((await api(t, t.request("/api/v1/me", { as: t.reviewerA }))).status).toBe(200);
		await t.auth.api.removeMember({ body: { memberIdOrEmail: t.reviewerA.email, organizationId: t.companyA }, headers: t.ownerA.headers });
		const after = await api(t, t.request(`/api/v1/months/${MONTH}`, { as: t.reviewerA }));
		expect([401, 403]).toContain(after.status);
		// The door's own membership check refuses them too.
		expect(await t.adapter.membership({ companyId: t.companyA }, t.reviewerA.userId)).toBeNull();
	});

	it("the worker, asked by a user of A to fetch B's records, can't", async () => {
		const t = await twoCompanies();
		const run = await runTool(getTool("get_month_summary"), { month: MONTH, companyId: t.companyB }, {
			tenant: t.agentA,
			door: t.door,
			now: () => t.clock.now,
			memo: makeMemo(),
			extractor: scriptedExtractor({ lines: [] }),
			approvals: { send: async () => undefined },
		});
		const text = JSON.stringify(run.kind === "result" ? run.output : {});
		expect(text).not.toContain("Customer 91");
	});

	it("only an owner may start the close; a viewer may only read", async () => {
		const t = await twoCompanies();
		const viewerStart = await api(t, t.request(`/api/v1/close/${MONTH}`, { as: t.viewerA, method: "POST" }));
		expect(viewerStart.status).toBe(403);
		expect((await api(t, t.request(`/api/v1/months/${MONTH}`, { as: t.viewerA }))).status).toBe(200);
		expect(ROLE_TABLE.start_close).toEqual(["shop_owner"]);
	});
});
