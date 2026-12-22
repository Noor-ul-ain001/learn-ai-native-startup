// The worker entrypoint. Step 16's two learning workers stay exported (their failure tests still
// run); step 18's durable udhaar worker is LedgerWorker, one Durable Object per conversation.
// Learning code only: local, made-up data, never deployed for customers (decision log).
import { linkConversation } from "./approvals.ts";
import { startClose, workflowInstanceId, type CloseParams } from "./process/close-process.ts";
import { consumeOutboxEvent, relayOutbox } from "./process/outbox.ts";
import { processRuntime } from "./process/runtime.ts";
import { acceptPaymentEvent, verifyWebEvent } from "./process/web-events.ts";
import type { PendingOutboxEvent } from "./ssor/case-file.ts";
import { signSession, TenantError, verifySession } from "./tenant.ts";
import { webhookSecret, workerSecrets } from "./worker/secrets.ts";

export { PiWorker } from "./pi-worker.ts";
export { SdkWorker } from "./sdk-worker.ts";
export { LedgerWorker } from "./worker/ledger-worker.ts";
// Step 19: the month-end close as a Workflow, and the coordinator (budget, locks, stop switch).
export { MonthlyClose } from "./process/monthly-close-workflow.ts";
export { Coordinator } from "./process/coordinator-object.ts";

const CLOSE_CONVERSATION = /^close-(\d{4}-\d{2})$/;
const RESEND_AFTER_MS = 5 * 60_000;
/** Must match the schedule in cloudflare.config.ts. */
export const CLOSE_CRON = "0 1 1 * *";

/** The month before the given time's month, as YYYY-MM (the close runs on the 1st for last month). */
function previousMonth(now: number): string {
	const d = new Date(now);
	d.setUTCDate(1);
	d.setUTCMonth(d.getUTCMonth() - 1);
	return d.toISOString().slice(0, 7);
}

/** The owner's signed link for a close: the door records the person's decision, then the Workflow is woken. */
async function decideClose(env: Env, link: string, companyId: string, month: string, body: { decision?: unknown; reason?: unknown }): Promise<Response> {
	if (body.decision !== "approve" && body.decision !== "reject") return Response.json({ error: "decision must be approve or reject" }, { status: 400 });
	const rt = await processRuntime(env);
	try {
		const decided = await rt.door.decideByLink(link, { decision: body.decision, ...(typeof body.reason === "string" ? { reason: body.reason.slice(0, 500) } : {}) });
		if (decided.status !== "COMMITTED") return Response.json({ status: decided.status, code: "code" in decided ? decided.code : undefined }, { status: 409 });
		const proposalId = link.split(".")[2]!;
		// The event only wakes the process; it re-reads the decision in the books before acting.
		const instance = await env.MONTHLY_CLOSE.get(workflowInstanceId(companyId, month));
		await instance.sendEvent({ type: `decision-${proposalId}`, payload: { decision: body.decision, decisionId: decided.decisionId } });
		return Response.json({ status: "COMMITTED" });
	} finally {
		await rt.close();
	}
}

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
		// Step 20: Better Auth (/api/auth/*), the slice's API (/api/v1/*) and the WhatsApp channel.
		// Loaded only for these routes: Better Auth is large, and the other routes never need it.
		if (/^\/(api\/auth|api\/v1)\/|^\/channels\/whatsapp$/.test(url.pathname)) {
			const { customerDoor } = await import("./customer-door.ts");
			const door = await customerDoor(request, env);
			if (door) return door;
		}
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
			const close = CLOSE_CONVERSATION.exec(conversation);
			if (close) return decideClose(env, link as string, companyId, close[1]!, JSON.parse(body) as { decision?: unknown; reason?: unknown });
			const stub = env.LedgerWorker.get(env.LedgerWorker.idFromName(objectName(companyId, conversation)));
			return stub.fetch(new Request("https://ledger-worker/approvals", { method: "POST", headers: { "content-type": "application/json" }, body }));
		}

		// A payments provider's web event for one shop. The shop is the one whose secret signed it.
		const hook = /^\/webhooks\/payments\/([A-Za-z0-9_-]{1,64})$/.exec(url.pathname);
		if (hook && request.method === "POST") {
			const companyId = hook[1]!;
			const body = await request.text();
			const checked = await verifyWebEvent(webhookSecret(env), companyId, body, request.headers.get("x-ledger-signature"), Date.now());
			if (!checked.ok) return Response.json({ error: checked.reason }, { status: 401 });
			let parsed: unknown;
			try {
				parsed = JSON.parse(body);
			} catch {
				return Response.json({ error: "invalid body" }, { status: 400 });
			}
			const rt = await processRuntime(env);
			try {
				const result = await acceptPaymentEvent({ caseFile: rt.caseFile }, companyId, parsed);
				return Response.json(result, { status: result.duplicate ? 200 : 202 });
			} catch {
				return Response.json({ error: "invalid event" }, { status: 400 });
			} finally {
				await rt.close();
			}
		}

		// The owner asks for the month's close (until step 20, the test shop's session only).
		const closeStart = /^\/close\/(\d{4}-\d{2})$/.exec(url.pathname);
		if (closeStart && request.method === "POST") {
			const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
			let tenant;
			try {
				tenant = await verifySession(workerSecrets(env).session, token, Date.now());
			} catch (error) {
				if (error instanceof TenantError) return Response.json({ error: "sign in first" }, { status: 401 });
				throw error;
			}
			const rt = await processRuntime(env);
			try {
				const started = await startClose(
					{ workflow: env.MONTHLY_CLOSE as unknown as Parameters<typeof startClose>[0]["workflow"], caseFile: rt.caseFile, now: () => Date.now() },
					{ companyId: tenant.companyId, month: closeStart[1]!, ownerUserId: tenant.userId, source: { kind: "person", userId: tenant.userId, role: "shop_owner" } },
				);
				return Response.json(started, { status: started.created ? 201 : 200 });
			} finally {
				await rt.close();
			}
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

	/** Cron: on the 1st, start last month's close for each shop; every few minutes, re-send stuck outbox rows. */
	async scheduled(controller: ScheduledController, env: Env): Promise<void> {
		const rt = await processRuntime(env);
		try {
			if (controller.cron === CLOSE_CRON) {
				const month = previousMonth(controller.scheduledTime);
				for (const shop of await rt.shopOwners()) {
					await startClose(
						{ workflow: env.MONTHLY_CLOSE as unknown as Parameters<typeof startClose>[0]["workflow"], caseFile: rt.caseFile, now: () => Date.now() },
						{ companyId: shop.companyId, month, ownerUserId: shop.ownerUserId, source: { kind: "system", system: "cron" } },
					);
				}
			}
			await relayOutbox(rt.store, { send: async (m) => void (await env.OUTBOX.send(m)) }, Date.now(), RESEND_AFTER_MS);
		} finally {
			await rt.close();
		}
	},

	/** The outbox consumer: each event handled once by its ID. */
	async queue(batch: MessageBatch<PendingOutboxEvent>, env: Env): Promise<void> {
		const rt = await processRuntime(env);
		try {
			for (const message of batch.messages) {
				// No channel reaches the owner until step 20 (WhatsApp): delivery is logged by event ID only,
				// never with the link or the owner's ID.
				await consumeOutboxEvent({ store: rt.store, deliver: async (e) => console.log(`outbox deliver ${e.type} ${e.eventId}`), now: () => Date.now() }, message.body);
				message.ack();
			}
		} finally {
			await rt.close();
		}
	},
} satisfies ExportedHandler<Env, PendingOutboxEvent>;

export type { CloseParams };
