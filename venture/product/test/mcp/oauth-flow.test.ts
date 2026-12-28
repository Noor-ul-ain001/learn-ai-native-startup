// The whole sign-in an MCP client (Claude, ChatGPT, the Inspector) goes through, in memory, with a
// made-up client and made-up people: register, authorize, the sign-in page, the consent page, the
// token, then /mcp. The pages' own requests are made here as their script makes them.
import { describe, expect, it } from "vitest";
import { handleMcp } from "../../src/mcp/route.ts";
import { consentPage, signInPage } from "../../src/pages/oauth-pages.ts";
import { BASE, twoCompanies, type Person, type TwoCompanies } from "../tenant/support.ts";

const REDIRECT = "http://localhost:6274/oauth/callback";

async function pkce() {
	const verifier = `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, "");
	const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
	const challenge = btoa(String.fromCharCode(...digest)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
	return { verifier, challenge };
}

const cookieOf = (res: Response) => (res.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");

async function register(t: TwoCompanies): Promise<string> {
	const res = await t.auth.handler(
		new Request(`${BASE}/api/auth/oauth2/register`, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ client_name: "Test MCP client", redirect_uris: [REDIRECT], token_endpoint_auth_method: "none", grant_types: ["authorization_code", "refresh_token"], response_types: ["code"] }),
		}),
	);
	expect(res.status, await res.clone().text()).toBeLessThan(300);
	return ((await res.json()) as { client_id: string }).client_id;
}

/** Runs the flow up to the consent page and returns what the consent page needs. */
async function toConsent(t: TwoCompanies, who: Person) {
	const clientId = await register(t);
	const { verifier, challenge } = await pkce();
	const q = new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: REDIRECT, scope: "openid", state: "s-1", code_challenge: challenge, code_challenge_method: "S256", resource: `${BASE}/mcp` });
	const authorize = await t.auth.handler(new Request(`${BASE}/api/auth/oauth2/authorize?${q}`, { headers: { accept: "text/html" } }));
	const toSignIn = new URL(authorize.headers.get("location") ?? "", BASE);
	expect(toSignIn.pathname).toBe("/sign-in");

	// What the sign-in page's script sends: the person's email and password, and the signed query.
	const signIn = await t.auth.handler(
		new Request(`${BASE}/api/auth/sign-in/email`, {
			method: "POST",
			headers: { "content-type": "application/json", origin: BASE },
			body: JSON.stringify({ email: who.email, password: who.password, oauth_query: toSignIn.search.slice(1) }),
		}),
	);
	expect(signIn.status, await signIn.clone().text()).toBe(200);
	const cookie = cookieOf(signIn);
	const next = new URL(((await signIn.json()) as { url: string }).url, BASE);
	return { clientId, verifier, cookie, next };
}

async function consent(t: TwoCompanies, cookie: string, next: URL, accept: boolean) {
	const res = await t.auth.handler(
		new Request(`${BASE}/api/auth/oauth2/consent`, { method: "POST", headers: { "content-type": "application/json", cookie, origin: BASE }, body: JSON.stringify({ accept, oauth_query: next.search.slice(1) }) }),
	);
	expect(res.status, await res.clone().text()).toBe(200);
	return new URL(((await res.json()) as { url: string }).url);
}

describe("signing in to the connector", () => {
	it("goes register → sign in → consent → token, and the token opens /mcp for that member's shop", async () => {
		const t = await twoCompanies();
		const { clientId, verifier, cookie, next } = await toConsent(t, t.ownerA);
		expect(next.pathname).toBe("/consent");
		const back = await consent(t, cookie, next, true);
		expect(back.origin + back.pathname).toBe(REDIRECT);
		expect(back.searchParams.get("state")).toBe("s-1");
		const code = back.searchParams.get("code")!;

		const token = await t.auth.handler(
			new Request(`${BASE}/api/auth/oauth2/token`, {
				method: "POST",
				headers: { "content-type": "application/x-www-form-urlencoded" },
				body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: REDIRECT, client_id: clientId, code_verifier: verifier, resource: `${BASE}/mcp` }),
			}),
		);
		expect(token.status, await token.clone().text()).toBe(200);
		const { access_token } = (await token.json()) as { access_token: string };

		const mcp = await handleMcp(
			new Request(`${BASE}/mcp`, {
				method: "POST",
				headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${access_token}` },
				body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
			}),
			{ auth: t.auth, door: t.door, now: () => t.clock.now, resource: `${BASE}/mcp` },
		);
		const body = await mcp.text();
		expect(mcp.status, body).toBe(200);
		expect(body).toContain("close_month");
	});

	it("a member who says no sends the client back with access_denied and no code", async () => {
		const t = await twoCompanies();
		const { cookie, next } = await toConsent(t, t.ownerA);
		const back = await consent(t, cookie, next, false);
		expect(back.searchParams.get("error")).toBe("access_denied");
		expect(back.searchParams.get("code")).toBeNull();
	});

	it("refuses a wrong password, and a tampered signed query", async () => {
		const t = await twoCompanies();
		const clientId = await register(t);
		const { challenge } = await pkce();
		const q = new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: REDIRECT, scope: "openid", state: "s", code_challenge: challenge, code_challenge_method: "S256", resource: `${BASE}/mcp` });
		const authorize = await t.auth.handler(new Request(`${BASE}/api/auth/oauth2/authorize?${q}`, { headers: { accept: "text/html" } }));
		const signed = new URL(authorize.headers.get("location") ?? "", BASE).search.slice(1);
		const post = (password: string, oauth_query: string) =>
			t.auth.handler(new Request(`${BASE}/api/auth/sign-in/email`, { method: "POST", headers: { "content-type": "application/json", origin: BASE }, body: JSON.stringify({ email: t.ownerA.email, password, oauth_query }) }));
		expect((await post(`wrong-${crypto.randomUUID()}`, signed)).status).toBe(401);
		expect((await post(t.ownerA.password, signed.replace(/redirect_uri=[^&]+/, `redirect_uri=${encodeURIComponent("https://attacker.example/cb")}`))).status).toBe(400);
	});
});

describe("the two pages", () => {
	for (const [name, page] of [["sign-in", signInPage], ["consent", consentPage]] as const) {
		it(`${name}: plain HTML with a strict content security policy, no third-party script, never framed`, async () => {
			const res = page();
			expect(res.headers.get("content-type")).toMatch(/text\/html/);
			const csp = res.headers.get("content-security-policy") ?? "";
			expect(csp).toMatch(/default-src 'none'/);
			expect(csp).toMatch(/frame-ancestors 'none'/);
			const nonce = /script-src 'nonce-([^']+)'/.exec(csp)?.[1];
			expect(nonce).toBeTruthy();
			const html = await res.text();
			expect(html).toContain(`<script nonce="${nonce}">`);
			expect(html).not.toMatch(/<script[^>]+src=/);
			expect(res.headers.get("cache-control")).toMatch(/no-store/);
		});
	}

	it("a fresh nonce on every page", async () => {
		const a = signInPage().headers.get("content-security-policy");
		const b = signInPage().headers.get("content-security-policy");
		expect(a).not.toBe(b);
	});
});
