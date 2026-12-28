// Step 22: the approval page's server side. A signed link shows and decides one proposal; the address
// in the text answer needs the person's own sign-in.
import { describe, expect, it } from "vitest";
import { decideBySignedLink, viewSignedLink, type OpenedApproval } from "../../src/approvals-http.ts";
import { handleApiV1 } from "../../src/api/v1.ts";
import { approvePage } from "../../src/pages/approve-page.ts";
import { signInPage } from "../../src/pages/oauth-pages.ts";
import { BASE, pendingProposalA, twoCompanies, type Person, type TwoCompanies } from "../tenant/support.ts";

const openAs = (t: TwoCompanies, who: Person | undefined, proposalId: string) =>
	handleApiV1(t.request("/api/v1/approvals/open", { method: "POST", body: JSON.stringify({ proposalId }), ...(who ? { as: who } : {}) }), { auth: t.auth, door: t.door, now: () => t.clock.now } as never);

describe("the approval page", () => {
	it("loads only its own script, and no site can frame it", async () => {
		const res = approvePage();
		const csp = res.headers.get("content-security-policy")!;
		expect(csp).toMatch(/default-src 'none'/);
		expect(csp).toMatch(/frame-ancestors 'none'/);
		expect(csp).not.toMatch(/unsafe-inline|https?:/);
		expect(res.headers.get("referrer-policy")).toBe("no-referrer");
		expect(await res.text()).not.toMatch(/<script[^>]+src=/);
	});

	it("shows the proposal behind a signed link and records the decision once", async () => {
		const t = await twoCompanies();
		const { link } = await pendingProposalA(t);
		const seen = (await (await viewSignedLink(t.door, link)).json()) as OpenedApproval;
		expect(seen.review).toMatchObject({ day: "2026-12-02", state: "waiting_for_approval", lines: [{ label: "Customer 02", amount: "250" }] });
		expect(await (await decideBySignedLink(t.door, link, { decision: "approve" })).json()).toMatchObject({ state: "in_the_books" });
		expect((await decideBySignedLink(t.door, link, { decision: "approve" })).status).toBe(409);
		const after = (await (await viewSignedLink(t.door, link)).json()) as OpenedApproval;
		expect(after.approval).toMatchObject({ status: "approved" });
	});

	it("refuses a changed or expired link, and an unknown decision", async () => {
		const t = await twoCompanies();
		const { link } = await pendingProposalA(t);
		expect((await viewSignedLink(t.door, `${link}x`)).status).toBe(403);
		expect((await viewSignedLink(t.door, 7)).status).toBe(403);
		expect((await decideBySignedLink(t.door, link, { decision: "maybe" })).status).toBe(400);
		t.clock.now += 49 * 60 * 60 * 1000;
		expect((await viewSignedLink(t.door, link)).status).toBe(410);
		expect((await decideBySignedLink(t.door, link, { decision: "approve" })).status).toBe(410);
	});

	it("Tenant isolation: opening by address needs sign-in, and only this company's proposal exists", async () => {
		const t = await twoCompanies();
		const { proposalId } = await pendingProposalA(t);
		expect((await openAs(t, undefined, proposalId)).status).toBe(401);
		expect((await openAs(t, t.ownerB, proposalId)).status).toBe(404);
		const viewer = (await (await openAs(t, t.viewerA, proposalId)).json()) as OpenedApproval;
		expect(viewer.pass).toBeNull();
		const owner = (await (await openAs(t, t.ownerA, proposalId)).json()) as OpenedApproval;
		expect(await (await decideBySignedLink(t.door, owner.pass!, { decision: "reject", reason: "wrong amount" })).json()).toMatchObject({ state: "rejected" });
	});

	it("sign-in goes on only to the approval page, never to another address", async () => {
		expect(await signInPage("/approve?p=abc-1").text()).toContain('location.assign("/approve?p=abc-1")');
		for (const bad of ["https://evil.example/approve?p=1", "//evil.example", "/approve?p=1&x=</script>", "/api/auth/sign-out"]) {
			expect(await signInPage(bad).text()).not.toContain(bad);
		}
	});

	it("a person opening the approval address signs in to their one shop, and the page opens the proposal", async () => {
		const t = await twoCompanies();
		const { proposalId } = await pendingProposalA(t);
		expect(await signInPage(`/approve?p=${proposalId}`).text()).toContain(`location.assign("/approve?p=${proposalId}")`);
		// The requests plainSignIn's script makes: sign in, list the person's shops, choose the one shop.
		const signIn = await t.auth.handler(
			new Request(`${BASE}/api/auth/sign-in/email`, { method: "POST", headers: { "content-type": "application/json", origin: BASE }, body: JSON.stringify({ email: t.ownerA.email, password: t.ownerA.password }) }),
		);
		expect(signIn.status).toBe(200);
		const cookie = (signIn.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
		const list = await t.auth.handler(new Request(`${BASE}/api/auth/organization/list`, { headers: { cookie } }));
		expect(list.status).toBe(200);
		const shops = (await list.json()) as { id: string }[];
		expect(shops.map((s) => s.id)).toEqual([t.companyA]);
		const active = await t.auth.handler(
			new Request(`${BASE}/api/auth/organization/set-active`, { method: "POST", headers: { "content-type": "application/json", cookie, origin: BASE }, body: JSON.stringify({ organizationId: shops[0]!.id }) }),
		);
		expect(active.status).toBe(200);
		const open = await handleApiV1(t.request("/api/v1/approvals/open", { method: "POST", headers: { cookie }, body: JSON.stringify({ proposalId }) }), { auth: t.auth, door: t.door, now: () => t.clock.now } as never);
		expect(open.status).toBe(200);
		const opened = (await open.json()) as OpenedApproval;
		expect(opened.pass).toBeTruthy();
		expect(opened.review).toMatchObject({ state: "waiting_for_approval" });
	});
});
