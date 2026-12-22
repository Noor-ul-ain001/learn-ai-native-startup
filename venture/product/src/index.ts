// The worker entrypoint. Step 16's two learning workers stay exported (their failure tests still
// run); step 18's durable udhaar worker is LedgerWorker, one Durable Object per conversation.
// Learning code only: local, made-up data, never deployed for customers (decision log).
import { linkConversation } from "./approvals.ts";
import { signSession, TenantError, verifySession } from "./tenant.ts";
import { workerSecrets } from "./worker/secrets.ts";

export { PiWorker } from "./pi-worker.ts";
export { SdkWorker } from "./sdk-worker.ts";
export { LedgerWorker } from "./worker/ledger-worker.ts";

/** The one made-up shop the learning worker serves until step 20 brings sign-in. */
const TEST_COMPANY = "company-test-shop";
const TEST_OWNER = "user-test-owner";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const ID = /^[A-Za-z0-9_-]{1,64}$/;

/** The Durable Object's name comes only from the verified session's company and the conversation. */
const objectName = (companyId: string, conversation: string) => `company:${companyId}:conversation:${conversation}`;

async function forward(env: Env, companyId: string, userId: string, conversation: string, path: string, request: Request): Promise<Response> {
	const name = objectName(companyId, conversation);
	const stub = env.LedgerWorker.get(env.LedgerWorker.idFromName(name));
	const headers = new Headers({ "content-type": "application/json" });
	headers.set("x-ledger-company", companyId);
	headers.set("x-ledger-user", userId);
	headers.set("x-ledger-name", name);
	headers.set("x-ledger-conversation", conversation);
	const body = request.method === "GET" ? undefined : await request.text();
	return stub.fetch(new Request(`https://ledger-worker${path}`, { method: request.method, headers, body }));
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const url = new URL(request.url);
		if (url.pathname === "/health") return Response.json({ ok: true });
		// A string, not the config literal: the test runtime binds "on" (vitest.config.ts).
		const testHooks = (env.TEST_HOOKS as string) === "on";

		// The owner's signed link: the link alone is the proof; the door in the object verifies it.
		if (url.pathname === "/approvals" && request.method === "POST") {
			const body = await request.text();
			const link = (JSON.parse(body || "{}") as { link?: unknown }).link;
			const parts = typeof link === "string" ? link.split(".") : [];
			const conversation = typeof link === "string" ? linkConversation(link) : undefined;
			const companyId = parts[1] ?? "";
			if (!conversation || !ID.test(conversation) || !ID.test(companyId)) return Response.json({ error: "invalid link" }, { status: 403 });
			const stub = env.LedgerWorker.get(env.LedgerWorker.idFromName(objectName(companyId, conversation)));
			return stub.fetch(new Request("https://ledger-worker/approvals", { method: "POST", headers: { "content-type": "application/json" }, body }));
		}

		const match = /^\/conversations\/([^/]+)(\/.*)$/.exec(url.pathname);
		if (!match || !ID.test(match[1]!)) return new Response("Not found", { status: 404 });
		const [, conversation, path] = match as unknown as [string, string, string];

		if (path === "/test/start" && request.method === "POST") {
			if (!testHooks) return new Response("Not found", { status: 404 });
			const now = Date.now();
			const session = await signSession(workerSecrets(env).session, { companyId: TEST_COMPANY, userId: TEST_OWNER, sessionId: `s-${crypto.randomUUID()}`, exp: now + SESSION_TTL_MS });
			const started = await forward(env, TEST_COMPANY, TEST_OWNER, conversation, path, request);
			if (!started.ok) return started;
			return Response.json({ session });
		}
		if (path.startsWith("/test/") && !testHooks) return new Response("Not found", { status: 404 });

		const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
		let tenant;
		try {
			tenant = await verifySession(workerSecrets(env).session, token, Date.now());
		} catch (error) {
			if (error instanceof TenantError) return Response.json({ error: "sign in first" }, { status: 401 });
			throw error;
		}
		return forward(env, tenant.companyId, tenant.userId, conversation, path, request);
	},
} satisfies ExportedHandler<Env>;
