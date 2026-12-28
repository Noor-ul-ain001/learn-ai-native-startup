// Two made-up companies for step 20's tenant tests: real Better Auth (organization plugin) on its
// in-memory database, the fake DSoR adapter behind the governed door, and the membership sync
// between them. Emails are example.com placeholders; passwords and secrets are made at run time.
// No real person, phone number or customer.
import { memoryAdapter } from "better-auth/adapters/memory";
import { createFakeAdapter } from "../../src/dsor/adapters/fake.ts";
import { Door } from "../../src/dsor/door.ts";
import { authMemoryTables, createAuth, type AuthConfig, type LedgerAuth } from "../../src/auth.ts";
import { memoryUsage, settledToUsage, type UsageLog } from "../../src/platform/usage.ts";
import { asAgent, type TenantContext } from "../../src/tenant.ts";

export const MONTH = "2026-12";
const DAY_1 = "2026-12-01";
export const DAY_2 = "2026-12-02";

export interface Person {
	readonly userId: string;
	readonly email: string;
	readonly headers: Headers;
	/** Made up at run time for this test only, never stored or printed. */
	readonly password: string;
}

export interface TwoCompanies {
	auth: LedgerAuth;
	door: Door;
	adapter: ReturnType<typeof createFakeAdapter>;
	clock: { now: number };
	linkSecret: string;
	usage: UsageLog;
	companyA: string;
	companyB: string;
	ownerA: Person;
	reviewerA: Person;
	viewerA: Person;
	ownerB: Person;
	/** The worker acting for owner A. */
	agentA: TenantContext;
	request(path: string, init?: RequestInit & { as?: Person }): Request;
}

export const BASE = "https://ledger.test";

export const memoryTables = authMemoryTables;

async function signUp(auth: LedgerAuth, email: string, name: string): Promise<Person> {
	const password = `pw-${crypto.randomUUID()}`;
	const res = await auth.api.signUpEmail({ body: { email, name, password }, asResponse: true });
	if (!res.ok) throw new Error(`sign up failed: ${res.status}`);
	const cookie = (res.headers.getSetCookie?.() ?? [res.headers.get("set-cookie") ?? ""]).map((c) => c.split(";")[0]).join("; ");
	const body = (await res.json()) as { user: { id: string } };
	return { userId: body.user.id, email, headers: new Headers({ cookie }), password };
}

export async function twoCompanies(activity?: AuthConfig["activity"]): Promise<TwoCompanies> {
	const clock = { now: Date.parse("2026-12-20T10:00:00Z") };
	const adapter = createFakeAdapter();
	const linkSecret = crypto.randomUUID() + crypto.randomUUID();
	const usage = memoryUsage();
	const door = new Door({ settled: settledToUsage(usage, () => clock.now), adapters: { fake: adapter }, settings: { adapterFor: async () => "fake" }, now: () => clock.now, linkSecret });
	const auth = createAuth({
		// Every model Better Auth's plugins ask for (OAuth clients, tokens, JWKS…) gets an empty table.
		database: memoryAdapter(memoryTables()),
		mcpResource: `${BASE}/mcp`,
		secret: crypto.randomUUID() + crypto.randomUUID(),
		baseURL: BASE,
		...(activity ? { activity } : {}),
		memberships: {
			set: (companyId, userId, role) => adapter.admin.addMembership(companyId, userId, role),
			remove: (companyId, userId) => adapter.admin.removeMembership(companyId, userId),
		},
	});

	const ownerA = await signUp(auth, "owner-a@example.com", "Owner A");
	const reviewerA = await signUp(auth, "reviewer-a@example.com", "Reviewer A");
	const viewerA = await signUp(auth, "viewer-a@example.com", "Viewer A");
	const ownerB = await signUp(auth, "owner-b@example.com", "Owner B");

	const orgA = (await auth.api.createOrganization({ body: { name: "Shop A", slug: `shop-a-${crypto.randomUUID().slice(0, 8)}` }, headers: ownerA.headers }))!;
	const orgB = (await auth.api.createOrganization({ body: { name: "Shop B", slug: `shop-b-${crypto.randomUUID().slice(0, 8)}` }, headers: ownerB.headers }))!;
	await auth.api.addMember({ body: { userId: reviewerA.userId, role: "reviewer", organizationId: orgA.id } });
	await auth.api.addMember({ body: { userId: viewerA.userId, role: "viewer", organizationId: orgA.id } });
	for (const [p, org] of [[ownerA, orgA], [reviewerA, orgA], [viewerA, orgA], [ownerB, orgB]] as const) {
		await auth.api.setActiveOrganization({ body: { organizationId: org.id }, headers: p.headers });
	}

	// One confirmed day of synthetic udhaar in each shop, posted through the door with the owner's approval.
	for (const [owner, company, label] of [[ownerA, orgA.id, "Customer 01"], [ownerB, orgB.id, "Customer 91"]] as const) {
		const human: TenantContext = { companyId: company, userId: owner.userId, sessionId: "seed", principal: "human" };
		const proposed = await door.run(asAgent(human), "post_confirmed_day", {
			day: DAY_1,
			entries: [{ account: "C01", label, amount: { amount: "500", currency: "PKR" }, direction: "credit", sourceLine: 1 }],
		});
		if (proposed.status !== "REQUIRE_APPROVAL") throw new Error(`seed: ${proposed.status}`);
		await door.decide(human, { proposalId: proposed.proposalId, payloadHash: proposed.payloadHash, decision: "approve" });
		await door.execute(asAgent(human), proposed.proposalId);
	}

	return {
		auth,
		door,
		adapter,
		clock,
		linkSecret,
		usage,
		companyA: orgA.id,
		companyB: orgB.id,
		ownerA,
		reviewerA,
		viewerA,
		ownerB,
		agentA: asAgent({ companyId: orgA.id, userId: ownerA.userId, sessionId: "agent", principal: "human" }),
		request(path, init = {}) {
			const headers = new Headers(init.headers);
			const cookie = init.as?.headers.get("cookie");
			if (cookie) headers.set("cookie", cookie);
			if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
			return new Request(`${BASE}${path}`, { ...init, headers });
		},
	};
}

/** A pending proposal in company A (day 2), proposed by the worker for owner A. */
export async function pendingProposalA(t: TwoCompanies): Promise<{ proposalId: string; link: string }> {
	const proposed = await t.door.run(t.agentA, "post_confirmed_day", {
		day: DAY_2,
		entries: [{ account: "C02", label: "Customer 02", amount: { amount: "250", currency: "PKR" }, direction: "credit", sourceLine: 1 }],
	});
	if (proposed.status !== "REQUIRE_APPROVAL") throw new Error(`proposal: ${proposed.status}`);
	const link = await t.door.issueLink(t.agentA, proposed.proposalId);
	if (!link) throw new Error("no link");
	return { proposalId: proposed.proposalId, link };
}
