// Step 47: company sign-in. Real Better Auth and its SSO plugin against a made-up identity provider for each
// shop, answered in the test: nothing leaves the machine. The rule under test: a person from one company's
// provider can only ever join that company.
import { memoryAdapter } from "better-auth/adapters/memory";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { authMemoryTables, createAuth, type LedgerAuth } from "../../src/auth.ts";
import { companySignIn } from "../../src/sso.ts";

const BASE = "https://ledger.test";
let auth: LedgerAuth;
let books: Map<string, string>;
let keys: Awaited<ReturnType<typeof generateKeyPair>>;
let claims: Record<string, unknown>;
type Shop = { id: string; provider: string; domain: string; owner: Headers; ownerId: string };
let a: Shop, b: Shop;

const cookies = (res: Response) => res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
const post = (path: string, body: unknown, headers = new Headers()) => {
	const h = new Headers(headers);
	h.set("content-type", "application/json");
	h.set("origin", BASE);
	return auth.handler(new Request(`${BASE}/api/auth${path}`, { method: "POST", headers: h, body: JSON.stringify(body) }));
};
async function signUp(email: string) {
	const res = await post("/sign-up/email", { email, name: "Made up", password: `pw-${crypto.randomUUID()}` });
	expect(res.status).toBe(200);
	return { headers: new Headers({ cookie: cookies(res) }), id: ((await res.json()) as { user: { id: string } }).user.id };
}
const register = (who: Headers, organizationId: string | undefined, providerId: string, domain: string) =>
	post("/sso/register", { providerId, issuer: `https://${providerId}.example.com`, domain, ...(organizationId ? { organizationId } : {}), oidcConfig: { clientId: "ledger", clientSecret: "made-up", skipDiscovery: true, pkce: true, authorizationEndpoint: `https://${providerId}.example.com/authorize`, tokenEndpoint: `https://${providerId}.example.com/token`, jwksEndpoint: `https://${providerId}.example.com/jwks` } }, who);
/** Stands in for the DNS record the company would add. */
const domainProved = async (providerId: string) => void (await (await auth.$context).adapter.update({ model: "ssoProvider", where: [{ field: "providerId", value: providerId }], update: { domainVerified: true } }));
async function shop(name: string): Promise<Shop> {
	const owner = await signUp(`owner@${name}.example`);
	const org = (await auth.api.createOrganization({ body: { name, slug: name }, headers: owner.headers }))!;
	expect((await register(owner.headers, org.id, `idp-${name}`, `${name}.example`)).status).toBe(200);
	await domainProved(`idp-${name}`);
	return { id: org.id, provider: `idp-${name}`, domain: `${name}.example`, owner: owner.headers, ownerId: owner.id };
}
/** One whole sign-in through a provider that says who the person is. Returns the browser's session, if it got one. */
async function signIn(providerId: string, email: string) {
	const start = await post("/sign-in/sso", { providerId, callbackURL: "/done" });
	if (start.status !== 200) return { status: start.status, userId: null };
	const state = new URL(((await start.json()) as { url: string }).url).searchParams.get("state")!;
	claims = { iss: `https://${providerId}.example.com`, sub: `sub-${email}`, email, email_verified: true, name: "Made up" };
	const back = await auth.handler(new Request(`${BASE}/api/auth/sso/callback/${providerId}?code=c&state=${state}`, { headers: { cookie: cookies(start) } }));
	const session = await auth.api.getSession({ headers: new Headers({ cookie: cookies(back) }) });
	return { status: back.status, userId: session?.user.id ?? null };
}
const companiesOf = (userId: string) => [...books].filter(([k]) => k.endsWith(`/${userId}`)).map(([k, role]) => [k.split("/")[0], role]);

beforeEach(async () => {
	books = new Map();
	keys = await generateKeyPair("RS256");
	vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
		const url = String(input instanceof Request ? input.url : input);
		if (!/^https:\/\/idp-[a-z-]+\.example\.com\//.test(url)) throw new Error(`the test reaches nothing outside: ${url}`);
		if (url.endsWith("/jwks")) return Response.json({ keys: [{ ...(await exportJWK(keys.publicKey)), kid: "k", alg: "RS256", use: "sig" }] });
		const idToken = await new SignJWT(claims).setProtectedHeader({ alg: "RS256", kid: "k" }).setAudience("ledger").setIssuedAt().setExpirationTime("5m").sign(keys.privateKey);
		return Response.json({ access_token: "made-up", id_token: idToken, token_type: "Bearer", expires_in: 300 });
	});
	auth = createAuth({
		database: memoryAdapter({ ...authMemoryTables(), ssoProvider: [], rateLimit: [] }),
		secret: crypto.randomUUID() + crypto.randomUUID(),
		baseURL: BASE,
		sso: companySignIn,
		memberships: { set: async (c, u, r) => void books.set(`${c}/${u}`, r), remove: async (c, u) => void books.delete(`${c}/${u}`) },
	});
	a = await shop("shop-a");
	b = await shop("shop-b");
});
afterEach(() => vi.unstubAllGlobals());

it("a new person joins their own company only, as a viewer, in the books too", async () => {
	const first = await signIn(a.provider, `clerk@${a.domain}`);
	expect(first.userId).toBeTruthy();
	expect(companiesOf(first.userId!)).toEqual([[a.id, "viewer"]]);
	const again = await signIn(a.provider, `clerk@${a.domain}`);
	expect(again.userId).toBe(first.userId);
	expect(companiesOf(first.userId!)).toEqual([[a.id, "viewer"]]);
});
it("a role the owner raised is kept at the next sign-in", async () => {
	const { userId } = await signIn(a.provider, `clerk@${a.domain}`);
	const members = (await auth.api.listMembers({ query: { organizationId: a.id }, headers: a.owner })).members;
	await auth.api.updateMemberRole({ body: { memberId: members.find((m) => m.userId === userId)!.id, role: "reviewer", organizationId: a.id }, headers: a.owner });
	await signIn(a.provider, `clerk@${a.domain}`);
	expect(companiesOf(userId!)).toEqual([[a.id, "reviewer"]]);
});
it("shop A's provider can't sign anyone in with shop B's address, new or known", async () => {
	for (const email of [`new@${b.domain}`, `owner@${b.domain}`]) expect((await signIn(a.provider, email)).userId, email).toBeNull();
	expect(companiesOf(b.ownerId)).toEqual([[b.id, "shop_owner"]]);
	expect([...books.keys()].filter((k) => k.startsWith(a.id))).toEqual([`${a.id}/${a.ownerId}`]);
});
it("shop A's provider can't open an account that also works in shop B", async () => {
	const both = await signUp(`both@${a.domain}`);
	await auth.api.addMember({ body: { userId: both.id, role: "reviewer", organizationId: b.id } });
	// Proved to be theirs, so Better Auth would link the two: only our own check is left to refuse.
	await (await auth.$context).adapter.update({ model: "user", where: [{ field: "id", value: both.id }], update: { emailVerified: true } });
	expect(await signIn(a.provider, `both@${a.domain}`)).toEqual({ status: 403, userId: null });
	expect(companiesOf(both.id)).toEqual([[b.id, "reviewer"]]);
});
it("no one signs in before the domain is proved, or through a provider with no company", async () => {
	expect((await register(a.owner, a.id, "idp-second", "second.example")).status).toBe(200);
	expect((await signIn("idp-second", "x@second.example")).status).toBe(401);
	expect((await register(a.owner, undefined, "idp-loose", "loose.example")).status).toBe(200);
	await domainProved("idp-loose");
	expect(await signIn("idp-loose", "x@loose.example")).toEqual({ status: 403, userId: null });
});
it("only the owner sets up sign-in, and only for their own shop", async () => {
	const clerk = await signUp("clerk2@elsewhere.example");
	await auth.api.addMember({ body: { userId: clerk.id, role: "reviewer", organizationId: a.id } });
	expect((await register(clerk.headers, a.id, "idp-clerk", "elsewhere.example")).status).toBe(403);
	expect((await register(b.owner, a.id, "idp-steal", b.domain)).status).toBe(400);
});
